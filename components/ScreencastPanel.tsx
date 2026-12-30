// ── Screencast Panel ─────────────────────────────────────────────────────────
//
// The 12th dock app. Streams the connected Android device's live screen
// to a <video> element inside the workspace, with pointer / wheel / drag
// events forwarded back to the device via `adb shell input` commands.
//
// Two modes:
//
//   - Quick Capture (default): straight screenrecord, captures whatever
//     is currently on screen. One click to start.
//
//   - Pick an app: launcher-style grid with a search box. User types
//     the app name, sees matching installed packages, clicks one, and
//     `am start <pkg>` runs on the device before screenrecord kicks in
//     so the user lands directly inside the chosen app.
//
// Both modes report their progress through a multi-step overlay:
//   1. spawning        adb shell screenrecord --size WxH --bit-rate R
//   2. first-chunk     device is sending H.264 bytes
//   3. config-parsed   SPS/PPS extracted, codec known (e.g. avc1.640028)
//   4. init-sent       ftyp+moov appended to SourceBuffer
//   5. first-frame     first moof+mdat appended
//   6. playing         first frame painted on screen
//
// If anything stalls, the user sees which step it's stuck on.

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useCallback,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { useWindowChrome } from "@/lib/window-chrome";
import type { AppProps } from "@/lib/app-registry";
import {
  startScreencast,
  injectInput,
  getDeviceScreenSize,
  type PipelineHandle,
} from "@/lib/screencast/pipeline";
import type { ProgressKind } from "@/lib/screencast/types";
import {
  startScrcpy,
  type ScrcpyHandle,
  type ScrcpyProgressKind,
} from "@/lib/scrcpy/pipeline";
import {
  ScrcpyCanvasInput,
  injectKeyTap,
  keyCodeForKeyboardKey,
  AndroidKeyCode,
  AndroidKeyEventAction,
} from "@/lib/scrcpy/input";
import { listInstalledPackages, launchPackage } from "@/lib/screencast/apps";
import { useI18n } from "@/lib/i18n/provider";
import { Trans } from "@/lib/i18n/trans";
import { useWakeLock } from "@/lib/use-wake-lock";
import { useCanvasPip } from "@/lib/use-canvas-pip";
import { attachKeyboardPassthrough } from "@/lib/scrcpy/keyboard-passthrough";
import {
  DEFAULT_SCRCPY_QUALITY,
  SCRCPY_QUALITY,
  SCRCPY_QUALITY_KEYS,
  qualityOptionLabel,
  type ScrcpyQualityKey,
} from "@/lib/scrcpy/quality";

/** Keycodes used by the panel. Full table in Android's KeyEvent.java. */
const KEYCODE_HOME = 3;
const KEYCODE_BACK = 4;

type CaptureMode = "scrcpy" | "legacy";
type PanelProgressKind = ProgressKind | ScrcpyProgressKind;

function approxPpi(): number {
  return 440;
}

/** Human-readable label for each progress step. */
const PROGRESS_LABELS: Record<PanelProgressKind, string> = {
  spawning: "Spawning screenrecord on the device",
  "screenrecord-started": "Device screenrecord started",
  "first-chunk": "Receiving H.264 bytes",
  "config-parsed": "Parsed codec config",
  "init-sent": "Init segment appended to decoder",
  "init": "Init segment appended to decoder",
  "first-frame": "First frame decoded",
  playing: "Playing",
  "fetching-server": "Fetching scrcpy server",
  "pushing-server": "Pushing server to the device",
  "starting-server": "Starting scrcpy server",
  "video-config": "Received video configuration",
};

const LEGACY_STEPS: ProgressKind[] = [
  "spawning",
  "screenrecord-started",
  "first-chunk",
  "config-parsed",
  "init-sent",
  "init",
  "first-frame",
  "playing",
];

const SCRCPY_STEPS: ScrcpyProgressKind[] = [
  "fetching-server",
  "pushing-server",
  "starting-server",
  "video-config",
  "first-frame",
  "playing",
];

export function ScreencastPanel({ session, embedded }: AppProps & { embedded?: boolean }) {
  const { t } = useI18n();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pipelineRef = useRef<PipelineHandle | null>(null);
  const scrcpyRef = useRef<ScrcpyHandle | null>(null);
  const scrcpyInputRef = useRef<ScrcpyCanvasInput | null>(null);
  const screenSizeRef = useRef<{ width: number; height: number } | null>(null);
  /** Skip the ResizeObserver's stop/restart during the fullscreen transition. */
  const suppressResizeUntilRef = useRef(0);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
    button: number;
  } | null>(null);

  const [status, setStatus] = useState<
    "idle" | "starting" | "running" | "stopped" | "error"
  >("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [isImmersive, setIsImmersive] = useState(false);
  const [immersiveError, setImmersiveError] = useState<string | null>(null);
  const [stats, setStats] = useState<{
    bitrate?: number;
    width: number;
    height: number;
    fps?: number;
  } | null>(null);
  const [progress, setProgress] = useState<{
    step: PanelProgressKind;
    detail?: string;
    /** ms since the user clicked Start. Lets the user see "stuck
     *  for 4 s" without having to count. */
    elapsedMs: number;
  } | null>(null);
  /** Pre-stream mode: app picker vs. quick capture. */
  const [pickMode, setPickMode] = useState<"none" | "picker">("none");
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerResults, setPickerResults] = useState<string[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerLaunching, setPickerLaunching] = useState<string | null>(null);
  /** User-selected capture engine; scrcpy is the default. */
  const [captureMode, setCaptureMode] = useState<CaptureMode>("scrcpy");
  const [qualityKey, setQualityKey] =
    useState<ScrcpyQualityKey>(DEFAULT_SCRCPY_QUALITY);
  /** Engine actually running (or last run). */
  const [activeMode, setActiveMode] = useState<CaptureMode>("scrcpy");
  const [logs, setLogs] = useState<string[]>([]);
  const [showLogs, setShowLogs] = useState(false);
  const [screenOn, setScreenOn] = useState(true);
  const [keyboardPassthrough, setKeyboardPassthrough] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);
  const [audioVolume, setAudioVolume] = useState(1);
  const audioSilent = audioMuted || audioVolume <= 0;

  // Mirroring is often watched full-screen or while playing something on
  // the phone. Hold a Screen Wake Lock for the duration of the stream so
  // the browser's display doesn't sleep under the user.
  useWakeLock(status === "running");
  const pip = useCanvasPip(
    canvasRef,
    status === "running" && activeMode === "scrcpy",
    Math.max(30, SCRCPY_QUALITY[qualityKey].maxFps),
  );

  /** Enter true browser fullscreen on the canvas wrapper: only the device
   *  screen (and progress/error overlays) remain, with no titlebar, toolbar,
   *  stats, logs, or desktop chrome. Esc exits natively. */
  const toggleImmersive = useCallback(async () => {
    const wrap = containerRef.current;
    if (!wrap) return;
    const active = document.fullscreenElement === wrap;
    if (!active && status !== "running") return;
    setImmersiveError(null);
    // Both entering and leaving resize the wrap; suppress the ResizeObserver
    // restart in that window so switching modes doesn't drop the stream.
    suppressResizeUntilRef.current = performance.now() + 1500;
    try {
      if (active) await document.exitFullscreen();
      else await wrap.requestFullscreen();
    } catch (e) {
      suppressResizeUntilRef.current = 0;
      // eslint-disable-next-line no-console
      console.warn("[screencast] fullscreen failed", e);
      setImmersiveError(t("Fullscreen is not available in this browser."));
    }
  }, [status, t]);

  useEffect(() => {
    const onChange = () => {
      const active = document.fullscreenElement === containerRef.current;
      suppressResizeUntilRef.current = performance.now() + 1500;
      setIsImmersive(active);
      if (active) setImmersiveError(null);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // F11 toggles immersive for the screencast window the user is hovering or
  // focused in; when this panel is already fullscreen it always handles F11.
  // Other windows keep the browser's normal F11 behaviour.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "F11") return;
      const wrap = containerRef.current;
      const panel = panelRef.current;
      if (!wrap || !panel) return;
      const full = document.fullscreenElement === wrap;
      const involved =
        full ||
        panel.contains(document.activeElement) ||
        panel.matches(":hover") ||
        panel.closest(".desktop-window.focused") !== null;
      if (!involved) return;
      if (!full && status !== "running") return;
      e.preventDefault();
      e.stopPropagation();
      void toggleImmersive();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [status, toggleImmersive]);

  // Browsers without WebCodecs can still use the legacy screenrecord path.
  useEffect(() => {
    if (typeof VideoDecoder === "undefined") {
      setCaptureMode("legacy");
    }
  }, []);

  // ── Legacy pipeline (screenrecord + MSE, no WebCodecs needed) ───────────
  const startLegacyStreaming = useCallback(async () => {
    if (pipelineRef.current) return;
    if (!session) return;
    const video = videoRef.current;
    const container = containerRef.current;
    if (!video || !container) return;

    setActiveMode("legacy");
    setStatus("starting");
    setErrorMsg("");
    setLogs([]);
    setShowLogs(false);
    setProgress({ step: "spawning", elapsedMs: 0 });
    const startTime = performance.now();

    if (!screenSizeRef.current) {
      try {
        const sz = await getDeviceScreenSize(session);
        if (sz) screenSizeRef.current = sz;
      } catch {
        /* non-fatal */
      }
    }
    const deviceSize = screenSizeRef.current ?? { width: 1080, height: 2400 };

    const rect = container.getBoundingClientRect();
    const cssWidth = Math.max(360, Math.round(rect.width));
    const cssHeight = Math.max(240, Math.round(rect.height));

    try {
      const handle = await startScreencast(session, {
        videoEl: video,
        panelWidth: cssWidth,
        panelHeight: cssHeight,
        devicePixelRatio: window.devicePixelRatio || 1,
        devicePhysical: deviceSize,
        devicePpi: approxPpi(),
        onError: (msg) => {
          setStatus("error");
          setErrorMsg(msg);
          setProgress(null);
        },
        onReady: () => {
          setStatus("running");
        },
        onProgress: (kind, detail) => {
          setProgress({
            step: kind,
            detail,
            elapsedMs: performance.now() - startTime,
          });
        },
      });
      pipelineRef.current = handle;
      setStats({
        bitrate: handle.bitrate,
        width: handle.encodedWidth,
        height: handle.encodedHeight,
      });
      // Clear progress once we're playing; the stats line in the
      // toolbar takes over as the live readout.
      setProgress(null);
    } catch (e) {
      setStatus("error");
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setProgress(null);
    }
  }, [session]);

  // ── Scrcpy pipeline (low latency, WebCodecs) ────────────────────────────
  const startScrcpyStreaming = useCallback(async () => {
    if (scrcpyRef.current) return;
    if (!session) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    setActiveMode("scrcpy");
    setStatus("starting");
    setErrorMsg("");
    setLogs([]);
    setShowLogs(false);
    setScreenOn(true);
    setKeyboardPassthrough(false);
    setStats(null);
    setProgress({ step: "fetching-server", elapsedMs: 0 });
    const startTime = performance.now();
    const quality = SCRCPY_QUALITY[qualityKey];
    let failed = false;

    try {
      const handle = await startScrcpy(session, {
        canvas,
        audioMuted,
        audioVolume,
        maxSize: quality.maxSize,
        videoBitRate: quality.videoBitRate,
        maxFps: quality.maxFps,
        onProgress: (kind, detail) => {
          setProgress({
            step: kind,
            detail,
            elapsedMs: performance.now() - startTime,
          });
        },
        onLog: (line) => {
          setLogs((prev) => [...prev.slice(-199), line]);
        },
        onError: (msg) => {
          failed = true;
          // If the stream dies after the handle was installed, stop it and
          // clear the ref so Quick Capture is usable again. Without this the
          // panel shows the error overlay but startStreaming() returns early
          // because scrcpyRef.current is still set.
          const current = scrcpyRef.current;
          if (current) {
            scrcpyRef.current = null;
            scrcpyInputRef.current = null;
            void current.stop();
          }
          setStatus("error");
          setErrorMsg(msg);
          setProgress(null);
        },
        onReady: () => {
          setStatus("running");
          setProgress(null);
        },
        onSize: (width, height) => {
          setStats((prev) => ({
            bitrate: quality.videoBitRate,
            ...prev,
            width,
            height,
          }));
        },
      });
      if (failed) {
        void handle.stop();
        return;
      }
      scrcpyRef.current = handle;
      scrcpyInputRef.current = new ScrcpyCanvasInput(
        handle.controller,
        canvas,
        () => ({ width: handle.width, height: handle.height }),
      );
      setStats((prev) => ({
        bitrate: quality.videoBitRate,
        ...prev,
        width: handle.width || prev?.width || 0,
        height: handle.height || prev?.height || 0,
      }));
    } catch (e) {
      setStatus("error");
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setProgress(null);
    }
  }, [session, audioMuted, audioVolume, qualityKey]);

  // ── Start the selected pipeline (no app pre-launch) ─────────────────────
  const startStreaming = useCallback(async () => {
    if (pipelineRef.current || scrcpyRef.current) return;
    if (!session) return;
    const useScrcpy =
      captureMode === "scrcpy" && typeof VideoDecoder !== "undefined";
    if (useScrcpy) {
      await startScrcpyStreaming();
    } else {
      await startLegacyStreaming();
    }
  }, [session, captureMode, startScrcpyStreaming, startLegacyStreaming]);

  // ── Start the pipeline after launching a specific app ──────────────────
  const startAfterLaunch = useCallback(
    async (packageName: string) => {
      if (!session) return;
      setPickerLaunching(packageName);
      try {
        await launchPackage(session, packageName);
        // Give the app a moment to render its first frame before
        // screenrecord starts. 800 ms is enough for most apps to
        // finish their splash screen; slower apps will just show the
        // splash in the captured video, which is the right behavior.
        await new Promise((r) => setTimeout(r, 800));
      } catch (e) {
        setErrorMsg(
          `Couldn't launch ${packageName}: ${
            e instanceof Error ? e.message : String(e)
          }`,
        );
        setPickerLaunching(null);
        return;
      }
      setPickerLaunching(null);
      setPickMode("none");
      setPickerQuery("");
      void startStreaming();
    },
    [session, startStreaming],
  );

  // ── Open the picker (prefetch installed packages) ──────────────────────
  const openPicker = useCallback(async () => {
    if (!session) return;
    setPickMode("picker");
    setPickerQuery("");
    setPickerLoading(true);
    try {
      const pkgs = await listInstalledPackages(session, { includeSystem: false });
      // Sort alphabetically; the search box will narrow this.
      setPickerResults(pkgs.sort((a, b) => a.localeCompare(b)));
    } catch (e) {
      setErrorMsg(
        `Couldn't list packages: ${
          e instanceof Error ? e.message : String(e)
        }`,
      );
    } finally {
      setPickerLoading(false);
    }
  }, [session]);

  const stop = useCallback(() => {
    const sc = scrcpyRef.current;
    if (sc) {
      scrcpyRef.current = null;
      scrcpyInputRef.current = null;
      void sc.stop();
    }
    pipelineRef.current?.stop();
    pipelineRef.current = null;
    setStatus("stopped");
    setStats(null);
    setProgress(null);
    setScreenOn(true);
    setKeyboardPassthrough(false);
  }, []);

  // ── Fuzzy-filter the picker as the user types ──────────────────────────
  useEffect(() => {
    if (pickMode !== "picker") return;
    if (pickerQuery.trim() === "") {
      // Show first 80 by default to keep the grid cheap.
      setPickerResults((cur) => cur.slice(0, 80));
      return;
    }
    // Already loaded all in openPicker; we filter the cached list.
    // (We don't re-fetch on every keystroke.)
  }, [pickerQuery, pickMode]);

  // ── Pointer / wheel / drag → adb shell input ───────────────────────────
  const sendTap = useCallback(
    (x: number, y: number) => {
      const deviceSize = screenSizeRef.current;
      if (!deviceSize) return;
      const video = videoRef.current;
      if (!video) return;
      const dx = Math.round((x / video.clientWidth) * deviceSize.width);
      const dy = Math.round((y / video.clientHeight) * deviceSize.height);
      void injectInput(session, { kind: "tap", x: dx, y: dy });
    },
    [session],
  );

  const sendSwipe = useCallback(
    (x1: number, y1: number, x2: number, y2: number, durationMs = 200) => {
      const deviceSize = screenSizeRef.current;
      if (!deviceSize) return;
      const video = videoRef.current;
      if (!video) return;
      const dx1 = Math.round((x1 / video.clientWidth) * deviceSize.width);
      const dy1 = Math.round((y1 / video.clientHeight) * deviceSize.height);
      const dx2 = Math.round((x2 / video.clientWidth) * deviceSize.width);
      const dy2 = Math.round((y2 / video.clientHeight) * deviceSize.height);
      void injectInput(session, {
        kind: "swipe",
        x1: dx1,
        y1: dy1,
        x2: dx2,
        y2: dy2,
        durationMs,
      });
    },
    [session],
  );

  useEffect(() => {
    if (!containerRef.current) return;
    let lastW = 0;
    let lastH = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = entry.contentRect.width | 0;
      const h = entry.contentRect.height | 0;
      // ResizeObserver fires once on attach with the initial size;
      // ignore that initial call so we don't bounce-stop the just-
      // started pipeline.
      if (lastW === 0 && lastH === 0) {
        lastW = w;
        lastH = h;
        return;
      }
      // Entering/leaving immersive fullscreen resizes the wrap. Do not treat
      // that as a window resize (which would drop and rebuild the stream).
      if (performance.now() < suppressResizeUntilRef.current) {
        lastW = w;
        lastH = h;
        return;
      }
      // Only restart if the size actually changed by more than 2px.
      if (Math.abs(w - lastW) < 2 && Math.abs(h - lastH) < 2) return;
      lastW = w;
      lastH = h;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (status === "running" && pipelineRef.current) {
          stop();
          void startStreaming();
        }
      }, 250);
    });
    ro.observe(containerRef.current);
    return () => {
      ro.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [status, startStreaming, stop]);

  useEffect(() => {
    return () => {
      pipelineRef.current?.stop();
      pipelineRef.current = null;
      const sc = scrcpyRef.current;
      scrcpyRef.current = null;
      scrcpyInputRef.current = null;
      if (sc) void sc.stop();
    };
  }, [session]);

  // Live FPS readout for scrcpy (decoder counters are cumulative).
  useEffect(() => {
    if (status !== "running" || activeMode !== "scrcpy") return;
    const count = () => {
      const h = scrcpyRef.current;
      if (!h) return 0;
      return h.framesDisplayed || h.framesDecoded;
    };
    let last = count();
    const id = setInterval(() => {
      const cur = count();
      const fps = Math.max(0, cur - last);
      last = cur;
      setStats((prev) => (prev ? { ...prev, fps } : prev));
    }, 1000);
    return () => clearInterval(id);
  }, [status, activeMode]);

  const onPointerDown = (e: React.PointerEvent<HTMLVideoElement>) => {
    e.preventDefault();
    (e.target as HTMLVideoElement).setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    dragRef.current = {
      active: true,
      startX: x,
      startY: y,
      currentX: x,
      currentY: y,
      button: e.button,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLVideoElement>) => {
    if (!dragRef.current?.active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current.currentX = e.clientX - rect.left;
    dragRef.current.currentY = e.clientY - rect.top;
  };

  const onPointerUp = (e: React.PointerEvent<HTMLVideoElement>) => {
    const drag = dragRef.current;
    if (!drag?.active) return;
    dragRef.current = null;
    try {
      (e.target as HTMLVideoElement).releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }

    if (e.button === 1) {
      void injectInput(session, { kind: "keyevent", code: KEYCODE_HOME });
      return;
    }
    if (e.button === 2) {
      void injectInput(session, { kind: "keyevent", code: KEYCODE_BACK });
      return;
    }

    const dx = Math.abs(drag.currentX - drag.startX);
    const dy = Math.abs(drag.currentY - drag.startY);
    if (dx < 4 && dy < 4) {
      sendTap(drag.startX, drag.startY);
    } else {
      sendSwipe(
        drag.startX,
        drag.startY,
        drag.currentX,
        drag.currentY,
        200,
      );
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLVideoElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const delta = e.deltaY > 0 ? 1 : -1;
    for (let i = 0; i < 2; i++) {
      sendSwipe(x, y, x, y + delta * 50, 100);
    }
  };

  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  // ── Scrcpy pointer / wheel / keyboard ──────────────────────────────────
  const scrcpyPointer = (e: React.PointerEvent) => ({
    pointerId: e.pointerId,
    pointerType: e.pointerType,
    pressure: e.pressure,
    buttons: e.buttons,
    button: e.button,
    clientX: e.clientX,
    clientY: e.clientY,
  });

  const onScrcpyPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.focus();
    scrcpyInputRef.current?.pointerDown(scrcpyPointer(e));
  };

  const onScrcpyPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    scrcpyInputRef.current?.pointerMove(scrcpyPointer(e));
  };

  const onScrcpyPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    scrcpyInputRef.current?.pointerUp(scrcpyPointer(e));
  };

  const onScrcpyPointerCancel = (
    e: React.PointerEvent<HTMLCanvasElement>,
  ) => {
    scrcpyInputRef.current?.pointerCancel(scrcpyPointer(e));
  };

  const onScrcpyWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    scrcpyInputRef.current?.wheel({
      clientX: e.clientX,
      clientY: e.clientY,
      deltaX: e.deltaX,
      deltaY: e.deltaY,
    });
  };

  const onScrcpyKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (keyboardPassthrough) return;
    const handle = scrcpyRef.current;
    if (!handle) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const keyCode = keyCodeForKeyboardKey(e.key);
    if (keyCode !== null) {
      e.preventDefault();
      void injectKeyTap(handle.controller, keyCode);
      return;
    }
    if (e.key.length === 1) {
      e.preventDefault();
      void handle.controller.injectText(e.key).catch(() => {
        /* control stream closed */
      });
    }
  };

  useEffect(() => {
    if (!keyboardPassthrough || status !== "running" || activeMode !== "scrcpy") {
      return;
    }
    const controller = scrcpyRef.current?.controller;
    if (!controller) return;
    return attachKeyboardPassthrough(controller, {
      onEscape: () => setKeyboardPassthrough(false),
    });
  }, [keyboardPassthrough, status, activeMode]);

  const sendBack = () => {
    const controller = scrcpyRef.current?.controller;
    if (!controller) return;
    void controller
      .backOrScreenOn(AndroidKeyEventAction.Down)
      .then(() => controller.backOrScreenOn(AndroidKeyEventAction.Up))
      .catch(() => {
        /* ignore */
      });
  };

  const sendHome = () => {
    const controller = scrcpyRef.current?.controller;
    if (!controller) return;
    void injectKeyTap(controller, AndroidKeyCode.AndroidHome);
  };

  const sendAppSwitch = () => {
    const controller = scrcpyRef.current?.controller;
    if (!controller) return;
    void injectKeyTap(controller, AndroidKeyCode.AndroidAppSwitch);
  };

  const rotateDevice = () => {
    void scrcpyRef.current?.controller.rotateDevice().catch(() => {
      /* ignore */
    });
  };

  const toggleScreenPower = () => {
    const controller = scrcpyRef.current?.controller;
    if (!controller) return;
    const next = !screenOn;
    setScreenOn(next);
    void controller.setDisplayPower(next).catch(() => {
      setScreenOn(!next);
    });
  };

  const toggleAudio = () => {
    if (audioSilent) {
      // Unmute; if the slider was dragged to zero, restore a usable level.
      const nextVolume = audioVolume > 0 ? audioVolume : 1;
      setAudioVolume(nextVolume);
      setAudioMuted(false);
      scrcpyRef.current?.setAudioVolume(nextVolume);
      scrcpyRef.current?.setAudioMuted(false);
    } else {
      setAudioMuted(true);
      scrcpyRef.current?.setAudioMuted(true);
    }
  };

  const changeAudioVolume = (value: number) => {
    setAudioVolume(value);
    scrcpyRef.current?.setAudioVolume(value);
    if (value > 0 && audioMuted) {
      setAudioMuted(false);
      scrcpyRef.current?.setAudioMuted(false);
    }
  };

  // ── Filtered picker results (lazy fuzzy) ───────────────────────────────
  const filteredPicker = pickerQuery.trim() === ""
    ? pickerResults.slice(0, 80)
    : pickerResults
        .filter((p) =>
          p.toLowerCase().includes(pickerQuery.trim().toLowerCase()),
        )
        .slice(0, 80);

  const progressSteps: PanelProgressKind[] =
    activeMode === "scrcpy" ? SCRCPY_STEPS : LEGACY_STEPS;

  const chrome = useWindowChrome();
  const chromeEnabled = embedded ? null : chrome;
  const [titlebarTarget, setTitlebarTarget] = useState<HTMLElement | null>(null);
  const [compactToolbar, setCompactToolbar] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerPinned, setDrawerPinned] = useState(false);
  const [drawerPos, setDrawerPos] = useState({ left: 16, top: 60 });
  const titlebarMountRef = useRef<HTMLDivElement>(null);
  const toolbarMeasureRef = useRef<HTMLDivElement>(null);
  const overflowBtnRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const drawerDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    left: number;
    top: number;
  } | null>(null);

  useEffect(() => {
    if (!chromeEnabled) {
      setTitlebarTarget(null);
      return;
    }
    const id =
      chromeEnabled.maximized && chromeEnabled.focused
        ? "topbar-window-actions-slot"
        : `window-titlebar-actions-${chromeEnabled.windowId}`;
    setTitlebarTarget(document.getElementById(id));
  }, [chromeEnabled, chromeEnabled?.windowId, chromeEnabled?.focused, chromeEnabled?.maximized]);

  useLayoutEffect(() => {
    const mount = titlebarMountRef.current;
    const measure = toolbarMeasureRef.current;
    if (!mount || !measure) return;
    const inner = measure.firstElementChild as HTMLElement | null;
    const update = () => {
      const available = mount.clientWidth;
      const needed = inner ? inner.scrollWidth : measure.scrollWidth;
      setCompactToolbar(needed > available + 1);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(mount);
    if (inner) ro.observe(inner);
    return () => ro.disconnect();
  }, [
    status,
    activeMode,
    logs.length,
    pip.supported,
    audioSilent,
    isImmersive,
    keyboardPassthrough,
    screenOn,
    captureMode,
    qualityKey,
    pickerLoading,
    titlebarTarget,
  ]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !drawerPinned) setDrawerOpen(false);
    };
    const onResize = () => {
      if (!drawerPinned) {
        setDrawerOpen(false);
        return;
      }
      setDrawerPos((pos) => {
        const el = drawerRef.current;
        const width = el?.offsetWidth ?? 340;
        const height = el?.offsetHeight ?? 240;
        return {
          left: Math.max(8, Math.min(pos.left, window.innerWidth - width - 8)),
          top: Math.max(8, Math.min(pos.top, window.innerHeight - Math.min(height, 48) - 8)),
        };
      });
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onResize);
    };
  }, [drawerOpen, drawerPinned]);

  const toolbarError =
    status === "error" ? errorMsg : immersiveError || pip.error || "";

  const toolbarControls = (
    <>
        {status === "running" ? (
          <>
            <button
              type="button"
              className="screencast-btn screencast-btn-stop"
              onClick={stop}
            >
              {t("⏹ Stop")}
            </button>

            <div className="screencast-group" role="group">
              <button
                type="button"
                className="screencast-icon-btn"
                onClick={sendBack}
                title={t("Android Back")}
                aria-label={t("◀ Back")}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 5l-7 7 7 7" />
                </svg>
              </button>
              <button
                type="button"
                className="screencast-icon-btn"
                onClick={sendHome}
                title={t("Android Home")}
                aria-label={t("Home")}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3.5 11.5L12 4l8.5 7.5" />
                  <path d="M6 10v10h12V10" />
                </svg>
              </button>
              <button
                type="button"
                className="screencast-icon-btn"
                onClick={sendAppSwitch}
                title={t("Recent apps")}
                aria-label={t("Recents")}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                  <rect x="7" y="3.5" width="13" height="13" rx="2" />
                  <path d="M4 7v12a2 2 0 0 0 2 2h10" />
                </svg>
              </button>
            </div>

            <div className="screencast-group" role="group">
              <button
                type="button"
                className="screencast-icon-btn"
                onClick={rotateDevice}
                title={t("Rotate the device screen")}
                aria-label={t("Rotate")}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 11a8 8 0 1 0-2.4 6.2" />
                  <path d="M20 5v6h-6" />
                </svg>
              </button>
              <button
                type="button"
                className="screencast-icon-btn"
                onClick={toggleScreenPower}
                title={screenOn ? t("Screen off") : t("Screen on")}
                aria-label={t("Turn the device screen off or on")}
                aria-pressed={!screenOn}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 3v9" />
                  <path d="M6.4 6.6a8 8 0 1 0 11.2 0" />
                </svg>
              </button>
            </div>

            {activeMode === "scrcpy" && (
              <>
                <div className="screencast-group screencast-audio-group">
                  <button
                    type="button"
                    className="screencast-icon-btn"
                    onClick={toggleAudio}
                    title={audioSilent ? t("Unmute audio") : t("Mute audio")}
                    aria-label={audioSilent ? t("Unmute audio") : t("Mute audio")}
                    aria-pressed={!audioSilent}
                  >
                    {audioSilent ? (
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M4 9.5h3l4-3.5v12l-4-3.5H4z" />
                        <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M4 9.5h3l4-3.5v12l-4-3.5H4z" />
                        <path d="M15 9a4 4 0 0 1 0 6M17.8 6.5a7.5 7.5 0 0 1 0 11" />
                      </svg>
                    )}
                  </button>
                  <input
                    type="range"
                    className="screencast-volume"
                    min={0}
                    max={100}
                    step={1}
                    value={Math.round(audioVolume * 100)}
                    onChange={(e) => changeAudioVolume(Number(e.target.value) / 100)}
                    title={t("Browser volume")}
                    aria-label={t("Browser volume")}
                  />
                </div>

                <div className="screencast-group" role="group">
                  <button
                    type="button"
                    className="screencast-icon-btn"
                    onClick={() => setKeyboardPassthrough((on) => !on)}
                    aria-pressed={keyboardPassthrough}
                    title={t("Send every key except Esc directly to the phone. Browser shortcuts are suppressed. Press Esc to leave.")}
                    aria-label={t("Keyboard passthrough")}
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="2.5" y="6" width="19" height="12" rx="2" />
                      <path d="M6.5 10h.01M10.2 10h.01M13.9 10h.01M17.6 10h.01M7.5 14h9" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="screencast-icon-btn"
                    onClick={() => void toggleImmersive()}
                    title={t("⛶ Immersive")}
                    aria-label={t("Immersive mode (F11)")}
                    aria-pressed={isImmersive}
                  >
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                    </svg>
                  </button>
                  {pip.supported && (
                    <button
                      type="button"
                      className="screencast-icon-btn"
                      onClick={() => void pip.toggle()}
                      aria-pressed={pip.active}
                      title={t("Float the phone in a resizable always-on-top window")}
                      aria-label={pip.active ? t("Exit picture in picture") : t("Picture in picture")}
                    >
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="5" width="18" height="14" rx="2" />
                        <rect x="12" y="11" width="7" height="5" rx="1" fill="currentColor" stroke="none" />
                      </svg>
                    </button>
                  )}
                  {logs.length > 0 && (
                    <button
                      type="button"
                      className="screencast-icon-btn"
                      onClick={() => setShowLogs((v) => !v)}
                      title={showLogs ? t("Hide logs") : t("Logs")}
                      aria-label={showLogs ? t("Hide logs") : t("Logs")}
                      aria-pressed={showLogs}
                    >
                      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 7l4.5 4.5L5 16M12 17h7" />
                      </svg>
                    </button>
                  )}
                </div>
              </>
            )}

            {activeMode !== "scrcpy" && (
              <div className="screencast-group" role="group">
                <button
                  type="button"
                  className="screencast-icon-btn"
                  onClick={() => void toggleImmersive()}
                  title={t("⛶ Immersive")}
                  aria-label={t("Immersive mode (F11)")}
                  aria-pressed={isImmersive}
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                  </svg>
                </button>
              </div>
            )}

            <span className="screencast-spacer" />
            {stats && (
              <span className="screencast-stats">
                {stats.width}×{stats.height}
                {stats.fps !== undefined
                  ? ` · ${stats.fps} fps`
                  : stats.bitrate
                  ? ` · ${(stats.bitrate / 1_000).toFixed(0)} kbps`
                  : ""}
              </span>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              className="screencast-btn screencast-btn-start"
              onClick={startStreaming}
              disabled={status === "starting" || pickerLoading !== false}
              title={t("Capture whatever is currently on the device screen.")}
            >
              {t("▶ Quick Capture")}
            </button>
            <button
              type="button"
              className="screencast-btn screencast-btn-pick"
              onClick={openPicker}
              disabled={status === "starting" || pickMode === "picker"}
              title={t("Pick an installed app to launch first, then capture.")}
            >
              {t("🔎 Pick an app")}
            </button>
            <span className="screencast-spacer" />
            {status !== "starting" && captureMode === "scrcpy" && (
              <label className="screencast-quality">
                <span>{t("Quality")}</span>
                <select
                  value={qualityKey}
                  onChange={(e) =>
                    setQualityKey(e.target.value as ScrcpyQualityKey)
                  }
                  title={t(
                    "Lower quality uses less bandwidth and keeps audio and video in sync.",
                  )}
                  aria-label={t("Video quality")}
                >
                  {SCRCPY_QUALITY_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {qualityOptionLabel(key, t("Original"))}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {status !== "starting" && (
              <button
                type="button"
                className="screencast-btn screencast-btn-mode"
                onClick={() =>
                  setCaptureMode((mode) =>
                    mode === "scrcpy" ? "legacy" : "scrcpy",
                  )
                }
                disabled={pickerLoading !== false}
                title={t("Switch capture engine")}
              >
                {captureMode === "scrcpy"
                  ? t("Engine: Scrcpy")
                  : t("Engine: Compatibility")}
              </button>
            )}
          </>
        )}
        {status === "error" && (
          <span className="screencast-error">⚠ {errorMsg}</span>
        )}
        {immersiveError && (
          <span className="screencast-error">⚠ {immersiveError}</span>
        )}
        {pip.error && (
          <span className="screencast-error">⚠ {pip.error}</span>
        )}
    </>
  );

  const openDrawer = () => {
    const rect = overflowBtnRef.current?.getBoundingClientRect();
    if (!drawerPinned && rect) {
      const width = Math.min(340, window.innerWidth - 24);
      setDrawerPos({
        left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)),
        top: Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - 120)),
      });
    }
    setDrawerOpen(true);
  };

  const startDrawerDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drawerPinned) return;
    if ((e.target as HTMLElement).closest("button")) return;
    const el = drawerRef.current;
    if (!el) return;
    e.preventDefault();
    drawerDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      left: drawerPos.left,
      top: drawerPos.top,
    };
    const target = e.currentTarget;
    target.setPointerCapture?.(e.pointerId);
    const onMove = (ev: PointerEvent) => {
      const drag = drawerDragRef.current;
      if (!drag || ev.pointerId !== drag.pointerId) return;
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      const nextLeft = Math.max(
        8,
        Math.min(drag.left + ev.clientX - drag.startX, window.innerWidth - width - 8),
      );
      const nextTop = Math.max(
        8,
        Math.min(drag.top + ev.clientY - drag.startY, window.innerHeight - Math.min(height, 48) - 8),
      );
      setDrawerPos({ left: nextLeft, top: nextTop });
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== drawerDragRef.current?.pointerId) return;
      drawerDragRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const compactPrimary =
    status === "running" ? (
      <button
        type="button"
        className="screencast-btn screencast-btn-stop"
        onClick={stop}
      >
        {t("⏹ Stop")}
      </button>
    ) : (
      <button
        type="button"
        className="screencast-btn screencast-btn-start"
        onClick={startStreaming}
        disabled={status === "starting" || pickerLoading !== false}
        title={t("Capture whatever is currently on the device screen.")}
      >
        {t("▶ Quick Capture")}
      </button>
    );

  const titlebarMount = (
    <div className="screencast-titlebar-mount" ref={titlebarMountRef}>
      <div
        className="screencast-measure"
        ref={toolbarMeasureRef}
        aria-hidden="true"
      >
        <div className="screencast-toolbar">{toolbarControls}</div>
      </div>
      {compactToolbar ? (
        <div className="screencast-toolbar screencast-toolbar-compact">
          {compactPrimary}
          {toolbarError && (
            <span className="screencast-error-badge" title={toolbarError}>
              ⚠
            </span>
          )}
          <button
            type="button"
            ref={overflowBtnRef}
            className="screencast-icon-btn screencast-overflow-btn"
            onClick={() => {
              if (drawerOpen) setDrawerOpen(false);
              else openDrawer();
            }}
            title={t("More")}
            aria-label={t("More")}
            aria-haspopup="menu"
            aria-expanded={drawerOpen}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="1.7" />
              <circle cx="12" cy="12" r="1.7" />
              <circle cx="19" cy="12" r="1.7" />
            </svg>
          </button>
        </div>
      ) : (
        <div className="screencast-toolbar">{toolbarControls}</div>
      )}
    </div>
  );

  return (
    <div
      ref={panelRef}
      className={`screencast-panel${isImmersive ? " is-immersive" : ""}`}
    >
      {chromeEnabled ? (
        titlebarTarget
          ? createPortal(titlebarMount, titlebarTarget)
          : null
      ) : (
        <div className="screencast-toolbar">{toolbarControls}</div>
      )}
      {drawerOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            {!drawerPinned && (
              <div
                className="screencast-drawer-backdrop"
                onMouseDown={() => setDrawerOpen(false)}
              />
            )}
            <div
              ref={drawerRef}
              className={
                "screencast-drawer" + (drawerPinned ? " is-pinned" : "")
              }
              role="menu"
              style={{ left: drawerPos.left, top: drawerPos.top }}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                const btn = (e.target as HTMLElement).closest("button");
                if (
                  !drawerPinned &&
                  btn &&
                  !btn.classList.contains("screencast-drawer-lock")
                ) {
                  setDrawerOpen(false);
                }
              }}
            >
              <div
                className="screencast-drawer-head"
                onPointerDown={startDrawerDrag}
              >
                {drawerPinned && (
                  <span className="screencast-drawer-grip" aria-hidden="true">
                    <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
                      <circle cx="5" cy="4" r="1.3" />
                      <circle cx="11" cy="4" r="1.3" />
                      <circle cx="5" cy="8" r="1.3" />
                      <circle cx="11" cy="8" r="1.3" />
                      <circle cx="5" cy="12" r="1.3" />
                      <circle cx="11" cy="12" r="1.3" />
                    </svg>
                  </span>
                )}
                <span className="screencast-drawer-spacer" />
                <button
                  type="button"
                  className={
                    "screencast-icon-btn screencast-drawer-lock" +
                    (drawerPinned ? " is-pinned" : "")
                  }
                  onClick={() => setDrawerPinned((v) => !v)}
                  aria-pressed={drawerPinned}
                  title={drawerPinned ? t("Unlock") : t("Lock")}
                  aria-label={drawerPinned ? t("Unlock") : t("Lock")}
                >
                  {drawerPinned ? (
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="5" y="11" width="14" height="9" rx="2" />
                      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="5" y="11" width="14" height="9" rx="2" />
                      <path d="M8 11V8a4 4 0 0 1 7.7-1.5" />
                    </svg>
                  )}
                </button>
                <button
                  type="button"
                  className="screencast-icon-btn screencast-drawer-close"
                  onClick={() => setDrawerOpen(false)}
                  title={t("Close")}
                  aria-label={t("Close")}
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
              <div className="screencast-toolbar screencast-drawer-toolbar">
                {toolbarControls}
              </div>
            </div>
          </>,
          document.body,
        )}

      {showLogs && activeMode === "scrcpy" && (
        <div className="screencast-logs" aria-label={t("Scrcpy logs")}>
          {logs.length === 0 ? (
            <span className="screencast-logs-empty">{t("No logs yet.")}</span>
          ) : (
            logs.map((line, i) => (
              <div key={i} className="screencast-log-line">
                {line}
              </div>
            ))
          )}
        </div>
      )}

      <div ref={containerRef} className="screencast-canvas-wrap">
        <canvas
          ref={canvasRef}
          className="screencast-canvas"
          tabIndex={0}
          aria-label={t("Device screen")}
          style={{ display: activeMode === "scrcpy" ? undefined : "none" }}
          onPointerDown={onScrcpyPointerDown}
          onPointerMove={onScrcpyPointerMove}
          onPointerUp={onScrcpyPointerUp}
          onPointerCancel={onScrcpyPointerCancel}
          onWheel={onScrcpyWheel}
          onKeyDown={onScrcpyKeyDown}
          onContextMenu={onContextMenu}
        />
        <video
          ref={videoRef}
          className="screencast-canvas"
          style={{ display: activeMode === "legacy" ? undefined : "none" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
          onContextMenu={onContextMenu}
        />

        {/* ── Multi-step progress overlay (visible while starting) ── */}
        {status === "starting" && progress && (
          <div className="screencast-overlay screencast-progress">
            <div className="screencast-progress-title">
              {t("Starting…")}</div>
            <ol className="screencast-progress-list">
              {progressSteps.map((k, index) => {
                const currentOrder = progressSteps.indexOf(progress.step);
                const state =
                  index < currentOrder
                    ? "done"
                    : index === currentOrder
                    ? "active"
                    : "todo";
                return (
                  <li key={k} className={`screencast-progress-step is-${state}`}>
                    <span className="screencast-progress-bullet">
                      {state === "done" ? "✓" : state === "active" ? "•" : " "}
                    </span>
                    <span className="screencast-progress-label">
                      {t(PROGRESS_LABELS[k])}
                    </span>
                    {state === "active" && progress.detail && (
                      <span className="screencast-progress-detail">
                        {progress.detail}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
            <div className="screencast-progress-elapsed">
              {(progress.elapsedMs / 1000).toFixed(1)} s
            </div>
          </div>
        )}

        {/* ── Pre-stream app picker ── */}
        {pickMode === "picker" && (
          <div className="screencast-overlay screencast-picker">
            <div className="screencast-picker-header">
              <input
                type="text"
                className="screencast-picker-input"
                placeholder={t("Search installed apps…")}
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                autoFocus
              />
              <button
                type="button"
                className="screencast-btn screencast-btn-cancel"
                onClick={() => {
                  setPickMode("none");
                  setPickerQuery("");
                }}
              >
                {t("Cancel")}</button>
            </div>
            {pickerLoading ? (
              <div className="screencast-picker-loading">
                {t("Listing installed apps…")}</div>
            ) : (
              <>
                <div className="screencast-picker-hint">
                  {filteredPicker.length} apps{pickerQuery && ` matching "${pickerQuery}"`}
                </div>
                <div className="screencast-picker-grid">
                  {filteredPicker.map((pkg) => (
                    <button
                      key={pkg}
                      type="button"
                      className={`screencast-picker-item${
                        pickerLaunching === pkg ? " is-launching" : ""
                      }`}
                      onClick={() => void startAfterLaunch(pkg)}
                      disabled={pickerLaunching !== null}
                      title={pkg}
                    >
                      <span className="screencast-picker-icon" aria-hidden>
                        📦
                      </span>
                      <span className="screencast-picker-name">
                        {pkg.split(".").pop()}
                      </span>
                      <span className="screencast-picker-pkg">{pkg}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* ── Idle / stopped / error overlay ── */}
        {status !== "running" && status !== "starting" && pickMode !== "picker" && (
          <div className="screencast-overlay">
            {status === "idle" && (
              <div className="screencast-overlay-text">
                <Trans id="Press {0} to stream whatever is on the device screen, or {1} to choose an installed app to launch first. Click and drag on the stream to control the device." values={{ 0: <kbd>{t("▶ Quick Capture")}</kbd>, 1: <kbd>{t("🔎 Pick an app")}</kbd> }} /></div>
            )}
            {status === "stopped" && (
              <div className="screencast-overlay-text">{t("Stopped.")}</div>
            )}
            {status === "error" && (
              <div className="screencast-overlay-text screencast-overlay-error">
                {errorMsg}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}