"use client";

/**
 * A browser-side scrcpy session for the tools section.
 *
 * Two pages share this panel:
 *   • mirror  — watch the phone, with sound and full-screen; no input sent.
 *   • control — watch the phone and send pointer, wheel and keyboard input.
 *
 * The browser talks to the device through the same ADB session as the rest
 * of the tools. The official scrcpy server is fetched from /scrcpy/, pushed
 * over ADB, started with adb reverse (or forward as fallback), and then
 * consumed as WebCodecs video + Opus audio.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import {
  getAdbClient,
  NoDeviceSelectedError,
  type ConnectionState,
} from "@/lib/adb-client";
import type { Locale } from "@/lib/i18n/locales";
import type {
  ControlMessages,
  MirrorMessages,
  ScrcpyPanelMessages,
} from "@/lib/tools/messages/types";
import {
  startScrcpy,
  type ScrcpyHandle,
  type ScrcpyProgressKind,
} from "@/lib/scrcpy/pipeline";
import {
  AndroidKeyCode,
  AndroidKeyEventAction,
  ScrcpyCanvasInput,
  injectKeyTap,
  keyCodeForKeyboardKey,
} from "@/lib/scrcpy/input";
import { useWakeLock } from "@/lib/use-wake-lock";
import { useCanvasPip } from "@/lib/use-canvas-pip";
import { attachKeyboardPassthrough } from "@/lib/scrcpy/keyboard-passthrough";
import {
  attachGamepadForwarding,
  listGamepads,
  type ConnectedGamepad,
} from "@/lib/scrcpy/gamepad";
import {
  applyScreenSize,
  restoreScreenSize,
  type WmSizeState,
} from "@/lib/scrcpy/display-size";
import { listInstalledPackages } from "@/lib/screencast/apps";
import {
  DEFAULT_SCRCPY_QUALITY,
  SCRCPY_QUALITY,
  SCRCPY_QUALITY_KEYS,
  qualityOptionLabel,
  type ScrcpyQualityKey,
} from "@/lib/scrcpy/quality";

type ScrcpyToolMode = "mirror" | "control" | "game";

const GAME_DEFAULT_WIDTH = 1280;
const GAME_DEFAULT_HEIGHT = 720;
const GAME_DEFAULT_DPI = 240;
/** Game mode caps the frame rate so input-to-pixel latency stays low. */
const GAME_MAX_FPS = 60;
const GAME_VIDEO_BITRATE = 8_000_000;

/** Common aspect ratios offered for the mirrored picture, landscape pixels. */
const SCREEN_PRESETS: { key: string; ratio: string; width: number; height: number }[] = [
  { key: "16:9", ratio: "16:9", width: 1280, height: 720 },
  { key: "16:9fhd", ratio: "16:9", width: 1920, height: 1080 },
  { key: "18:9", ratio: "18:9", width: 2160, height: 1080 },
  { key: "19.5:9", ratio: "19.5:9", width: 2340, height: 1080 },
  { key: "20:9", ratio: "20:9", width: 2400, height: 1080 },
  { key: "21:9", ratio: "21:9", width: 2560, height: 1080 },
  { key: "21:9qhd", ratio: "21:9", width: 3440, height: 1440 },
  { key: "32:9", ratio: "32:9", width: 3840, height: 1080 },
  { key: "16:10", ratio: "16:10", width: 1920, height: 1200 },
  { key: "3:2", ratio: "3:2", width: 2160, height: 1440 },
  { key: "4:3", ratio: "4:3", width: 1440, height: 1080 },
];

function clampResolution(value: number, min: number, max: number, fallback: number) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}
type ScrcpyToolMessages = MirrorMessages | ControlMessages;

export interface ScrcpyToolProps {
  mode: ScrcpyToolMode;
  locale: Locale;
  messages: ScrcpyToolMessages;
}

const STEP_ORDER: ScrcpyProgressKind[] = [
  "fetching-server",
  "pushing-server",
  "starting-server",
  "video-config",
  "first-frame",
  "playing",
];

function stepKey(kind: ScrcpyProgressKind): keyof ScrcpyPanelMessages["steps"] {
  switch (kind) {
    case "fetching-server":
      return "fetching";
    case "pushing-server":
      return "pushing";
    case "starting-server":
      return "starting";
    case "video-config":
      return "config";
    case "first-frame":
      return "firstFrame";
    case "playing":
      return "playing";
  }
}

export function ScrcpyTool({ mode, locale, messages }: ScrcpyToolProps) {
  const m = messages.panel;
  const isControl = mode !== "mirror";
  const isGame = mode === "game";
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handleRef = useRef<ScrcpyHandle | null>(null);
  const inputRef = useRef<ScrcpyCanvasInput | null>(null);

  const [conn, setConn] = useState<ConnectionState>({ kind: "disconnected" });
  const [status, setStatus] = useState<
    "idle" | "starting" | "running" | "error"
  >("idle");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<{
    step: ScrcpyProgressKind;
    detail?: string;
    elapsedMs: number;
  } | null>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number } | null>(
    null,
  );

  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isFull, setIsFull] = useState(false);
  const [isFill, setIsFill] = useState(false);
  const [qualityKey, setQualityKey] =
    useState<ScrcpyQualityKey>(DEFAULT_SCRCPY_QUALITY);
  const [screenOn, setScreenOn] = useState(true);
  const [keyboardPassthrough, setKeyboardPassthrough] = useState(false);
  const [advancedMode, setAdvancedMode] = useState(false);
  const [gameApp, setGameApp] = useState("");
  const [gameApps, setGameApps] = useState<string[]>([]);
  const [gameAppsLoading, setGameAppsLoading] = useState(false);
  const [gameLaunching, setGameLaunching] = useState(false);
  const [gameError, setGameError] = useState("");
  const [gameWidth, setGameWidth] = useState(GAME_DEFAULT_WIDTH);
  const [gameHeight, setGameHeight] = useState(GAME_DEFAULT_HEIGHT);
  const [gameDpi, setGameDpi] = useState(GAME_DEFAULT_DPI);
  const [sizePreset, setSizePreset] = useState("original");
  const [gamepadOn, setGamepadOn] = useState(false);
  const [gamepads, setGamepads] = useState<ConnectedGamepad[]>([]);
  const [gamepadIndex, setGamepadIndex] = useState<number | null>(null);
  const screenSizePrevRef = useRef<WmSizeState | null>(null);

  // Keep the local display awake for the whole mirror session, including
  // full-screen / fill-browser presentation. The API releases itself when
  // the tab is hidden and the hook re-acquires on return.
  useWakeLock(status === "running");
  const pip = useCanvasPip(
    canvasRef,
    status === "running",
    isGame ? GAME_MAX_FPS : Math.max(30, SCRCPY_QUALITY[qualityKey].maxFps),
  );

  const session = conn.kind === "connected" ? getAdbClient().getSession() : null;
  const sessionKey = conn.kind === "connected" ? conn.serial : null;

  useEffect(() => {
    const client = getAdbClient();
    void client.tryReconnect();
    return client.subscribe((next) => setConn(next));
  }, []);

  const restoreScreenSizeOverride = useCallback(() => {
    const previous = screenSizePrevRef.current;
    if (!previous) return;
    screenSizePrevRef.current = null;
    const s = getAdbClient().getSession();
    if (!s) return;
    void restoreScreenSize(s, previous).catch(() => {
      /* device gone; next session can reset wm size manually */
    });
  }, []);

  const stop = useCallback(() => {
    const handle = handleRef.current;
    handleRef.current = null;
    inputRef.current = null;
    if (handle) void handle.stop();
    setStatus("idle");
    setProgress(null);
    setStageSize(null);
    setIsFill(false);
    setScreenOn(true);
    setKeyboardPassthrough(false);
    setGameLaunching(false);
    setGameError("");
    restoreScreenSizeOverride();
  }, [restoreScreenSizeOverride]);

  // Stop when the device goes away or the page unmounts. Keeping the server
  // alive after a disconnect leaves an orphaned app_process on the phone.
  useEffect(() => {
    return () => {
      const handle = handleRef.current;
      handleRef.current = null;
      inputRef.current = null;
      if (handle) void handle.stop();
    };
  }, [sessionKey]);

  useEffect(() => {
    if (conn.kind !== "connected" && handleRef.current) stop();
  }, [conn.kind, stop]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const onChange = () => {
      setIsFull(!!wrap && document.fullscreenElement === wrap);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // "Fill browser" is an in-page presentation mode, not the Fullscreen API.
  // It covers the site chrome and uses the whole tab viewport (below the
  // browser's own address bar) while keeping Esc as a way out.
  useEffect(() => {
    if (!isFill) return;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setIsFill(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, [isFill]);

  const connect = useCallback(async () => {
    setError("");
    try {
      await getAdbClient().connect();
    } catch (e) {
      setError(
        e instanceof NoDeviceSelectedError
          ? `${m.connectFailed}. ${m.hint}`
          : `${m.connectFailed}: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }, [m.connectFailed]);

  const disconnect = useCallback(async () => {
    stop();
    try {
      await getAdbClient().disconnect();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [stop]);

  const start = useCallback(async () => {
    const sessionNow = getAdbClient().getSession();
    const canvas = canvasRef.current;
    if (!sessionNow || !canvas || handleRef.current) return;

    setStatus("starting");
    setError("");
    setScreenOn(true);
    setKeyboardPassthrough(false);
    setGameLaunching(false);
    setGameError("");
    setProgress({ step: "fetching-server", elapsedMs: 0 });
    const startedAt = performance.now();
    const quality = SCRCPY_QUALITY[qualityKey];
    const resWidth = clampResolution(gameWidth, 320, 3840, GAME_DEFAULT_WIDTH);
    const resHeight = clampResolution(gameHeight, 240, 2160, GAME_DEFAULT_HEIGHT);
    const resDpi = clampResolution(gameDpi, 120, 640, GAME_DEFAULT_DPI);
    let failed = false;

    try {
      // Physical screen at a custom aspect ratio: wm size changes the logical
      // display resolution (and thus the aspect ratio scrcpy captures). The
      // override is persistent, so stop() restores the previous state.
      if (isGame && !advancedMode && sizePreset !== "original") {
        screenSizePrevRef.current = await applyScreenSize(
          sessionNow,
          resWidth,
          resHeight,
        );
        // Give the display a moment to relayout before capture starts.
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
      const handle = await startScrcpy(sessionNow, {
        canvas,
        audioMuted: muted,
        audioVolume: volume,
        // Game mode: use the chosen resolution as the cap, hold 60 fps and a
        // high bitrate so motion stays smooth, and switch on the realtime
        // profile (1 s keyframes, hardware decode, 20 ms audio lead).
        maxSize: isGame
          ? advancedMode || sizePreset !== "original"
            ? Math.max(resWidth, resHeight)
            : 0
          : quality.maxSize,
        videoBitRate: isGame
          ? Math.max(GAME_VIDEO_BITRATE, quality.videoBitRate)
          : quality.videoBitRate,
        maxFps: isGame ? GAME_MAX_FPS : quality.maxFps,
        lowLatency: isGame,
        newDisplay:
          isGame && advancedMode
            ? `${resWidth}x${resHeight}/${resDpi}`
            : undefined,
        vdSystemDecorations: false,
        onProgress: (kind, detail) => {
          setProgress({
            step: kind,
            detail,
            elapsedMs: performance.now() - startedAt,
          });
        },
        onError: (msg) => {
          failed = true;
          const current = handleRef.current;
          handleRef.current = null;
          inputRef.current = null;
          if (current) void current.stop();
          setStatus("error");
          setError(msg);
          setProgress(null);
        },
        onReady: () => {
          setStatus("running");
          setProgress(null);
        },
        onSize: (width, height) => setStageSize({ width, height }),
      });
      if (failed) {
        void handle.stop();
        return;
      }
      // Apply any audio change made while the server was still starting.
      handle.setAudioMuted(muted);
      handle.setAudioVolume(volume);
      handleRef.current = handle;
      if (isControl) {
        inputRef.current = new ScrcpyCanvasInput(
          handle.controller,
          canvas,
          () => ({ width: handle.width, height: handle.height }),
        );
      }
      setStatus("running");
      setProgress(null);
    } catch (e) {
      restoreScreenSizeOverride();
      setStatus("error");
      setError(e instanceof Error ? e.message : String(e));
      setProgress(null);
    }
  }, [
    advancedMode,
    gameDpi,
    gameHeight,
    gameWidth,
    isControl,
    isGame,
    muted,
    volume,
    qualityKey,
    restoreScreenSizeOverride,
    sizePreset,
  ]);

  const toggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    handleRef.current?.setAudioMuted(next);
  }, [muted]);

  const changeVolume = useCallback((next: number) => {
    setVolume(next);
    if (next > 0 && muted) {
      setMuted(false);
      handleRef.current?.setAudioMuted(false);
    }
    handleRef.current?.setAudioVolume(next);
  }, [muted]);

  const toggleFill = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        /* browser may already have left fullscreen */
      }
    }
    setIsFill((value) => !value);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    try {
      if (document.fullscreenElement === wrap) {
        await document.exitFullscreen();
      } else {
        await wrap.requestFullscreen();
        // Fullscreen and fill are two ways to present the same stage;
        // don't leave the in-page overlay underneath the Fullscreen API.
        setIsFill(false);
      }
    } catch {
      setError(m.fullscreenUnavailable);
    }
  }, [m.fullscreenUnavailable]);

  const sendBack = useCallback(() => {
    const controller = handleRef.current?.controller;
    if (!controller) return;
    void controller
      .backOrScreenOn(AndroidKeyEventAction.Down)
      .then(() => controller.backOrScreenOn(AndroidKeyEventAction.Up))
      .catch(() => {});
  }, []);

  const sendHome = useCallback(() => {
    const controller = handleRef.current?.controller;
    if (!controller) return;
    void injectKeyTap(controller, AndroidKeyCode.AndroidHome);
  }, []);

  const sendRecents = useCallback(() => {
    const controller = handleRef.current?.controller;
    if (!controller) return;
    void injectKeyTap(controller, AndroidKeyCode.AndroidAppSwitch);
  }, []);

  const rotate = useCallback(() => {
    void handleRef.current?.controller.rotateDevice().catch(() => {});
  }, []);

  useEffect(() => {
    if (!keyboardPassthrough || status !== "running") return;
    const controller = handleRef.current?.controller;
    if (!controller) return;
    return attachKeyboardPassthrough(controller, {
      onEscape: () => setKeyboardPassthrough(false),
    });
  }, [keyboardPassthrough, status]);

  // A virtual display starts from the 16:9 default; "original" only makes
  // sense for the phone's own screen (leave it alone).
  useEffect(() => {
    if (isGame && advancedMode && sizePreset === "original") {
      setSizePreset("16:9");
    }
  }, [advancedMode, isGame, sizePreset]);

  // Detect gamepads attached to the computer. Browsers only expose a pad
  // after its first button press, so poll while the tool is in use.
  useEffect(() => {
    if (!isGame) return;
    const refresh = () => {
      const list = listGamepads();
      setGamepads(list);
      setGamepadIndex((current) => {
        if (current != null && list.some((pad) => pad.index === current)) {
          return current;
        }
        return list.length > 0 ? list[0].index : null;
      });
    };
    refresh();
    window.addEventListener("gamepadconnected", refresh);
    window.addEventListener("gamepaddisconnected", refresh);
    const timer = window.setInterval(refresh, 1000);
    return () => {
      window.removeEventListener("gamepadconnected", refresh);
      window.removeEventListener("gamepaddisconnected", refresh);
      window.clearInterval(timer);
    };
  }, [isGame]);

  useEffect(() => {
    if (!isGame || !gamepadOn || status !== "running") return;
    const controller = handleRef.current?.controller;
    if (!controller) return;
    return attachGamepadForwarding(controller, {
      getIndex: () => gamepadIndex,
    });
  }, [gamepadIndex, gamepadOn, isGame, status]);

  useEffect(() => {
    if (!isGame || !advancedMode || !session) return;
    let cancelled = false;
    setGameAppsLoading(true);
    void listInstalledPackages(session, { includeSystem: false })
      .then((packages) => {
        if (!cancelled) setGameApps(packages);
      })
      .catch(() => {
        /* app list is optional */
      })
      .finally(() => {
        if (!cancelled) setGameAppsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [advancedMode, isGame, session]);

  const launchGame = useCallback(async () => {
    const controller = handleRef.current?.controller;
    const name = gameApp.trim();
    if (!controller || !name) return;
    setGameError("");
    setGameLaunching(true);
    try {
      await controller.startApp(name, { forceStop: true });
    } catch (e) {
      setGameError(
        `${m.gameLaunchFailed}: ${e instanceof Error ? e.message : String(e)}`,
      );
    } finally {
      setGameLaunching(false);
    }
  }, [gameApp, m.gameLaunchFailed]);

  const toggleScreenPower = useCallback(() => {
    const controller = handleRef.current?.controller;
    if (!controller) return;
    const next = !screenOn;
    setScreenOn(next);
    void controller.setDisplayPower(next).catch(() => {
      setScreenOn(!next);
    });
  }, [screenOn]);

  // ── input handlers (control mode only) ─────────────────────────────────
  const pointerLike = (e: React.PointerEvent) => ({
    pointerId: e.pointerId,
    pointerType: e.pointerType,
    pressure: e.pressure,
    buttons: e.buttons,
    button: e.button,
    clientX: e.clientX,
    clientY: e.clientY,
  });

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isControl) return;
    e.preventDefault();
    e.currentTarget.focus();
    inputRef.current?.pointerDown(pointerLike(e));
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isControl) inputRef.current?.pointerMove(pointerLike(e));
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isControl) inputRef.current?.pointerUp(pointerLike(e));
  };

  const onPointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isControl) inputRef.current?.pointerCancel(pointerLike(e));
  };

  const onWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (!isControl) return;
    e.preventDefault();
    inputRef.current?.wheel({
      clientX: e.clientX,
      clientY: e.clientY,
      deltaX: e.deltaX,
      deltaY: e.deltaY,
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (!isControl || keyboardPassthrough) return;
    const handle = handleRef.current;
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
      void handle.controller.injectText(e.key).catch(() => {});
    }
  };

  const progressOrder = progress ? STEP_ORDER.indexOf(progress.step) : -1;

  return (
    <section className={`tk-panel tk-scrcpy tk-scrcpy-${mode}`} lang={locale}>
      <div className="tk-scrcpy-head">
        <div className="tk-scrcpy-copy">
          <h2 className="tk-panel-title">{messages.title}</h2>
          <p className="tk-panel-lead">{m.hint}</p>
        </div>
        <div className="tk-scrcpy-connection">
          {session ? (
            <>
              <span className="tk-scrcpy-status is-on">
                <span className="tk-scrcpy-dot" aria-hidden="true" />
                {m.connected}
              </span>
              <button
                type="button"
                className="tk-btn tk-btn-sm"
                onClick={() => void disconnect()}
              >
                {m.disconnect}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="tk-btn tk-btn-primary tk-btn-sm"
              onClick={() => void connect()}
              disabled={conn.kind === "requesting" || conn.kind === "connecting"}
            >
              {conn.kind === "requesting" || conn.kind === "connecting"
                ? m.connecting
                : m.connect}
            </button>
          )}
        </div>
      </div>

      <div className="tk-scrcpy-bar">
        {session && status !== "running" && status !== "starting" && !isGame && (
          <label className="tk-scrcpy-quality">
            <span>{m.quality}</span>
            <select
              value={qualityKey}
              onChange={(e) =>
                setQualityKey(e.target.value as ScrcpyQualityKey)
              }
              title={m.qualityHint}
              aria-label={m.quality}
            >
              {SCRCPY_QUALITY_KEYS.map((key) => (
                <option key={key} value={key}>
                  {qualityOptionLabel(key, m.qualityNative)}
                </option>
              ))}
            </select>
          </label>
        )}
        {session && status !== "running" && status !== "starting" && isGame && (
          <label className="tk-scrcpy-quality" title={m.gameResolutionHint}>
            <span>{m.gameResolution}</span>
            <select
              value={sizePreset}
              onChange={(e) => {
                const key = e.target.value;
                setSizePreset(key);
                const preset = SCREEN_PRESETS.find((item) => item.key === key);
                if (preset) {
                  setGameWidth(preset.width);
                  setGameHeight(preset.height);
                }
              }}
              aria-label={m.gameResolution}
            >
              {!advancedMode && (
                <option value="original">{m.screenSizeOriginal}</option>
              )}
              {SCREEN_PRESETS.map((preset) => (
                <option key={preset.key} value={preset.key}>
                  {preset.ratio} · {preset.width}×{preset.height}
                </option>
              ))}
              <option value="custom">{m.screenSizeCustom}</option>
            </select>
            <input
              type="number"
              min={320}
              max={3840}
              step={10}
              value={gameWidth}
              disabled={!advancedMode && sizePreset === "original"}
              onChange={(e) => {
                setGameWidth(Number(e.target.value));
                setSizePreset("custom");
              }}
              aria-label={m.gameWidth}
            />
            <span aria-hidden="true">×</span>
            <input
              type="number"
              min={240}
              max={2160}
              step={10}
              value={gameHeight}
              disabled={!advancedMode && sizePreset === "original"}
              onChange={(e) => {
                setGameHeight(Number(e.target.value));
                setSizePreset("custom");
              }}
              aria-label={m.gameHeight}
            />
            {advancedMode && (
              <>
                <span>{m.gameDpi}</span>
                <input
                  type="number"
                  min={120}
                  max={640}
                  step={10}
                  value={gameDpi}
                  onChange={(e) => setGameDpi(Number(e.target.value))}
                  aria-label={m.gameDpiLabel}
                />
              </>
            )}
            <span className="tk-scrcpy-note">{m.gameRealtime}</span>
          </label>
        )}
        {session && status !== "running" && status !== "starting" && isGame && (
          <button
            type="button"
            className="tk-btn tk-btn-sm"
            onClick={() => setAdvancedMode((on) => !on)}
            aria-pressed={advancedMode}
            title={m.gameAdvancedHint}
          >
            {m.gameAdvanced}
          </button>
        )}
        {session && status !== "running" && status !== "starting" && (
          <button
            type="button"
            className="tk-btn tk-btn-primary tk-btn-sm"
            onClick={() => void start()}
          >
            {m.start}
          </button>
        )}
        {session && (status === "starting" || status === "running") && (
          <button
            type="button"
            className="tk-btn tk-btn-sm"
            onClick={stop}
          >
            {m.stop}
          </button>
        )}
        {status === "starting" && <span className="tk-scrcpy-note">{m.starting}</span>}
        {status === "running" && (
          <>
            <button
              type="button"
              className="tk-btn tk-btn-sm"
              onClick={toggleMute}
              title={muted ? m.unmute : m.mute}
              aria-label={muted ? m.unmute : m.mute}
            >
              {muted ? m.unmute : m.mute}
            </button>
            <label className="tk-scrcpy-volume">
              <span>{m.volume}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(volume * 100)}
                onChange={(e) => changeVolume(Number(e.target.value) / 100)}
                aria-label={m.volume}
              />
            </label>
            <button
              type="button"
              className="tk-btn tk-btn-sm"
              onClick={toggleScreenPower}
              title={screenOn ? m.screenOffHint : m.screenOnHint}
            >
              {screenOn ? m.screenOff : m.screenOn}
            </button>
            <button
              type="button"
              className="tk-btn tk-btn-sm"
              onClick={() => setKeyboardPassthrough((on) => !on)}
              aria-pressed={keyboardPassthrough}
              title={m.keyboardPassthroughHint}
            >
              {m.keyboardPassthrough}
            </button>
            {isGame && (
              <button
                type="button"
                className="tk-btn tk-btn-sm"
                onClick={() => setGamepadOn((on) => !on)}
                aria-pressed={gamepadOn}
                title={m.gamepadHint}
              >
                {m.gamepad}
              </button>
            )}
            {isGame && gamepadOn && gamepads.length === 0 && (
              <span className="tk-scrcpy-note">{m.gamepadNone}</span>
            )}
            {isGame && gamepadOn && gamepads.length > 1 && (
              <select
                className="tk-scrcpy-gamepad-select"
                value={gamepadIndex ?? ""}
                onChange={(e) => setGamepadIndex(Number(e.target.value))}
                aria-label={m.gamepad}
                title={m.gamepad}
              >
                {gamepads.map((pad) => (
                  <option key={pad.index} value={pad.index}>
                    {pad.id.slice(0, 28)}
                  </option>
                ))}
              </select>
            )}
            {isGame && gamepadOn && gamepads.length === 1 && (
              <span className="tk-scrcpy-note" title={gamepads[0].id}>
                {m.gamepadConnected}: {gamepads[0].id.slice(0, 24)}
              </span>
            )}
            {pip.supported && (
              <button
                type="button"
                className="tk-btn tk-btn-sm"
                onClick={() => void pip.toggle()}
                aria-pressed={pip.active}
                title={m.pip}
              >
                {pip.active ? m.exitPip : m.pip}
              </button>
            )}
            <button
              type="button"
              className="tk-btn tk-btn-sm"
              onClick={() => void toggleFill()}
              aria-pressed={isFill}
            >
              {isFill ? m.exitFill : m.fillBrowser}
            </button>
            <button
              type="button"
              className="tk-btn tk-btn-sm"
              onClick={() => void toggleFullscreen()}
            >
              {isFull ? m.exitFullscreen : m.fullscreen}
            </button>
            {isControl && (
              <>
                <span className="tk-scrcpy-divider" aria-hidden="true" />
                <button type="button" className="tk-btn tk-btn-sm" onClick={sendBack}>
                  {m.back}
                </button>
                <button type="button" className="tk-btn tk-btn-sm" onClick={sendHome}>
                  {m.home}
                </button>
                <button type="button" className="tk-btn tk-btn-sm" onClick={sendRecents}>
                  {m.recents}
                </button>
                <button type="button" className="tk-btn tk-btn-sm" onClick={rotate}>
                  {m.rotate}
                </button>
              </>
            )}
            {isGame && advancedMode && (
              <label className="tk-scrcpy-game-app">
                <span>{m.gameApp}</span>
                <input
                  list="tk-scrcpy-game-apps"
                  value={gameApp}
                  onChange={(e) => setGameApp(e.target.value)}
                  placeholder={m.gameAppPlaceholder}
                  title={m.gameAppHint}
                  aria-label={m.gameApp}
                  disabled={gameLaunching}
                  spellCheck={false}
                  autoComplete="off"
                />
                <datalist id="tk-scrcpy-game-apps">
                  {gameApps.map((pkg) => (
                    <option key={pkg} value={pkg} />
                  ))}
                </datalist>
                <button
                  type="button"
                  className="tk-btn tk-btn-primary tk-btn-sm"
                  onClick={() => void launchGame()}
                  disabled={!gameApp.trim() || gameLaunching}
                >
                  {gameLaunching ? m.gameLaunching : m.gameLaunch}
                </button>
                {isGame && advancedMode && (
                  <span className="tk-scrcpy-note">{m.gameVirtualDisplay}</span>
                )}
              </label>
            )}
            {isGame && advancedMode && gameAppsLoading && (
              <span className="tk-scrcpy-note">{m.gameAppsLoading}</span>
            )}
            {isGame && advancedMode && !gameAppsLoading && gameApps.length === 0 && (
              <span className="tk-scrcpy-note">{m.gameAppsEmpty}</span>
            )}
            {gameError && (
              <span
                className="tk-scrcpy-note tk-scrcpy-pip-error"
                role="alert"
              >
                ⚠ {gameError}
              </span>
            )}
            {pip.error && (
              <span className="tk-scrcpy-note tk-scrcpy-pip-error">
                {pip.error}
              </span>
            )}
            {stageSize && (
              <span className="tk-scrcpy-note">
                {stageSize.width}×{stageSize.height}
              </span>
            )}
          </>
        )}
      </div>

      {error && (
        <div className="tk-error tk-scrcpy-error" role="alert">
          {error}
        </div>
      )}

      <div
        ref={wrapRef}
        className={`tk-scrcpy-stage${status === "running" ? " is-running" : ""}${isFill ? " is-fill" : ""}`}
      >
        <canvas
          ref={canvasRef}
          className="tk-scrcpy-canvas"
          tabIndex={isControl ? 0 : -1}
          aria-label={messages.title}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onWheel={onWheel}
          onKeyDown={onKeyDown}
          onContextMenu={(e) => e.preventDefault()}
        />

        {!session && (
          <div className="tk-scrcpy-empty">
            <p>{m.notConnected}</p>
          </div>
        )}

        {isFill && (
          <button
            type="button"
            className="tk-scrcpy-fill-exit"
            onClick={() => setIsFill(false)}
          >
            {m.exitFill}
          </button>
        )}

        {status === "starting" && progress && (
          <div className="tk-scrcpy-overlay tk-scrcpy-progress">
            <div className="tk-scrcpy-progress-title">{m.starting}</div>
            <ol className="tk-scrcpy-progress-list">
              {STEP_ORDER.map((kind, index) => {
                const state =
                  index < progressOrder
                    ? "done"
                    : index === progressOrder
                    ? "active"
                    : "todo";
                return (
                  <li key={kind} className={`tk-scrcpy-step is-${state}`}>
                    <span className="tk-scrcpy-bullet" aria-hidden="true">
                      {state === "done" ? "✓" : state === "active" ? "•" : " "}
                    </span>
                    <span>{m.steps[stepKey(kind)]}</span>
                    {state === "active" && progress.detail && (
                      <span className="tk-scrcpy-detail">{progress.detail}</span>
                    )}
                  </li>
                );
              })}
            </ol>
            <div className="tk-scrcpy-elapsed">
              {(progress.elapsedMs / 1000).toFixed(1)} s
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
