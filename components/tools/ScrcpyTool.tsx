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

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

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
  STICK_CENTER_CODE,
  attachKeymapForwarding,
  gamepadButtonLabel,
  keyLabel,
  loadKeymapKits,
  isGamepadCode,
  loadKeyMappings,
  mappingsFromKit,
  saveKeymapKits,
  saveKeyMappings,
  type KeyMapping,
  type KeymapKit,
} from "@/lib/scrcpy/keymap";
import {
  GAMEPAD_PRESETS,
  KEYMAP_PRESETS,
  buildGamepadPresetMappings,
  buildPresetMappings,
  withDefaultMouseButtons,
} from "@/lib/scrcpy/keymap-presets";
import {
  buildKeymapExport,
  parseKeymapExport,
} from "@/lib/scrcpy/keymap-export";
import { interpolate } from "@/lib/tools/messages";
import {
  MOUSE_LOOK_CODE,
  attachMouseButtons,
  attachMouseLook,
  mouseButtonCode,
  mouseButtonLabel,
} from "@/lib/scrcpy/mouselook";
import {
  attachGamepadForwarding,
  listGamepads,
  type ConnectedGamepad,
} from "@/lib/scrcpy/gamepad";
import {
  applyScreenSize,
  clearStoredOverride,
  loadStoredOverride,
  readWmSize,
  resetScreenSize,
  restoreScreenSize,
  saveStoredOverride,
  type StoredOverride,
  type WmSizePoint,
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

/**
 * Resolution tiers are the short edge in pixels (the "720p / 1080p" people
 * know); the aspect ratio picks the long edge. Landscape orientation.
 */
const RES_TIERS = [540, 720, 900, 1080, 1200, 1440, 2160] as const;

const RATIO_OPTIONS: { key: string; label: string; w: number; h: number }[] = [
  { key: "16:9", label: "16:9", w: 16, h: 9 },
  { key: "16:10", label: "16:10", w: 16, h: 10 },
  { key: "3:2", label: "3:2", w: 3, h: 2 },
  { key: "4:3", label: "4:3", w: 4, h: 3 },
  { key: "18:9", label: "18:9", w: 18, h: 9 },
  { key: "19.5:9", label: "19.5:9", w: 39, h: 18 },
  { key: "20:9", label: "20:9", w: 20, h: 9 },
  { key: "21:9", label: "21:9", w: 21, h: 9 },
  { key: "32:9", label: "32:9", w: 32, h: 9 },
];

/** Landscape dimensions for the phone's own display (portrait → landscape). */
function landscapeDims(size: WmSizePoint | null): WmSizePoint | null {
  if (!size) return null;
  return size.width >= size.height
    ? { width: size.width, height: size.height }
    : { width: size.height, height: size.width };
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** "20:9" style label for a display's landscape dimensions. */
function ratioLabel(width: number, height: number): string {
  const g = gcd(width, height) || 1;
  return `${Math.round(width / g)}:${Math.round(height / g)}`;
}

function evenRound(value: number): number {
  return Math.max(2, Math.round(value / 2) * 2);
}

/** Nearest offered tier (short edge) for a display size. */
function nearestTier(size: WmSizePoint | null, fallback: number): number {
  if (!size) return fallback;
  const short = Math.min(size.width, size.height);
  return RES_TIERS.reduce((best, tier) =>
    Math.abs(tier - short) < Math.abs(best - short) ? tier : best,
  );
}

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
  const [resTier, setResTier] = useState<number>(720);
  const [resRatio, setResRatio] = useState("original");
  const [customWidth, setCustomWidth] = useState(GAME_DEFAULT_WIDTH);
  const [customHeight, setCustomHeight] = useState(GAME_DEFAULT_HEIGHT);
  const [gameDpi, setGameDpi] = useState(GAME_DEFAULT_DPI);
  const [deviceScreen, setDeviceScreen] = useState<WmSizePoint | null>(null);
  const [monitorSize, setMonitorSize] = useState<WmSizePoint | null>(null);
  const [sizeDialogOpen, setSizeDialogOpen] = useState(false);
  const [keyMapOn, setKeyMapOn] = useState(false);
  const [padMapOn, setPadMapOn] = useState(false);
  const [panelSection, setPanelSection] = useState<
    "display" | "sound" | "phone" | "gamepad" | "keymouse" | null
  >(null);
  const [showMarkers, setShowMarkers] = useState(false);
  const [mouseSensitivity, setMouseSensitivity] = useState(1.2);
  const [sensitivityMin, setSensitivityMin] = useState(0.1);
  const [sensitivityMax, setSensitivityMax] = useState(3);
  const [mappingPanelPos, setMappingPanelPos] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [ballPos, setBallPos] = useState({ x: 0.04, y: 0.62 });
  const [keyMappings, setKeyMappings] = useState<KeyMapping[]>([]);
  const [keyMapCapturing, setKeyMapCapturing] = useState(false);
  const [comboCapture, setComboCapture] = useState(false);
  const [captureMouseButton, setCaptureMouseButton] = useState<number | null>(
    null,
  );
  const [importNotice, setImportNotice] = useState("");
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [mouseLookOn, setMouseLookOn] = useState(false);
  const [mouseLocked, setMouseLocked] = useState(false);
  const [activeRings, setActiveRings] = useState<
    { code: string; x: number; y: number; label: string }[]
  >([]);
  const [kitList, setKitList] = useState<KeymapKit[]>([]);
  const [selectedKitId, setSelectedKitId] = useState("");
  const [savingKit, setSavingKit] = useState(false);
  const [kitName, setKitName] = useState("");
  const [selectedMappingId, setSelectedMappingId] = useState<string | null>(null);
  const [contentRect, setContentRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const keyMappingsRef = useRef<KeyMapping[]>([]);
  const keyMapPausedRef = useRef(true);
  const dragRef = useRef<{ id: string; pointerId: number } | null>(null);
  const [storedOverride, setStoredOverride] = useState<StoredOverride | null>(
    null,
  );
  const [gamepadOn, setGamepadOn] = useState(false);
  const [gamepads, setGamepads] = useState<ConnectedGamepad[]>([]);
  const [gamepadIndex, setGamepadIndex] = useState<number | null>(null);
  const [padTest, setPadTest] = useState<{
    code: string;
    label: string;
  } | null>(null);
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

  // The computer display, for the "follow computer display" preset. The
  // Screen API reports CSS pixels; devicePixelRatio turns them into the
  // display's physical pixels (on scaled modes this is the display's backing
  // resolution, which is what the browser renders the window at).
  useEffect(() => {
    const read = () => {
      if (typeof window === "undefined" || !window.screen) return;
      const dpr = window.devicePixelRatio || 1;
      const width = Math.round(window.screen.width * dpr);
      const height = Math.round(window.screen.height * dpr);
      if (width > 0 && height > 0) setMonitorSize({ width, height });
    };
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);

  // Close the size dialog with Escape.
  useEffect(() => {
    if (!sizeDialogOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setSizeDialogOpen(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [sizeDialogOpen]);

  // The phone's own display, in landscape, used as the "native" ratio.
  const nativeLandscape = landscapeDims(deviceScreen);
  // Effective resolution for the stream. `null` means "leave the physical
  // display alone" (only offered when not using a virtual display).
  const resDims: WmSizePoint | null = (() => {
    if (resRatio === "original" && !advancedMode) return null;
    if (resRatio === "custom") {
      return {
        width: clampResolution(customWidth, 320, 3840, GAME_DEFAULT_WIDTH),
        height: clampResolution(customHeight, 240, 2160, GAME_DEFAULT_HEIGHT),
      };
    }
    let ratioW = 16;
    let ratioH = 9;
    if (resRatio === "native") {
      ratioW = nativeLandscape?.width ?? 16;
      ratioH = nativeLandscape?.height ?? 9;
    } else if (resRatio === "monitor") {
      ratioW = monitorSize?.width ?? 16;
      ratioH = monitorSize?.height ?? 9;
    } else {
      const option =
        RATIO_OPTIONS.find((item) => item.key === resRatio) ?? RATIO_OPTIONS[0];
      ratioW = option.w;
      ratioH = option.h;
    }
    const width = evenRound((resTier * ratioW) / ratioH);
    return {
      width: clampResolution(width, 320, 3840, GAME_DEFAULT_WIDTH),
      height: clampResolution(resTier, 240, 2160, GAME_DEFAULT_HEIGHT),
    };
  })();
  const resWidth = resDims?.width ?? GAME_DEFAULT_WIDTH;
  const resHeight = resDims?.height ?? GAME_DEFAULT_HEIGHT;

  const mouseButtonMappings = keyMappings.filter(
    (item) => item.code.startsWith("mouse:") && item.code !== MOUSE_LOOK_CODE,
  );
  const lookMapping = keyMappings.find((item) => item.code === MOUSE_LOOK_CODE);
  const keyboardMappings = keyMappings.filter(
    (item) =>
      !isGamepadCode(item.code) &&
      !item.code.startsWith("mouse:") &&
      item.code !== STICK_CENTER_CODE,
  );
  const stickCenterMapping =
    keyMappings.find((item) => item.code === STICK_CENTER_CODE) ?? null;
  const gamepadMappings = keyMappings.filter((item) =>
    isGamepadCode(item.code),
  );

  const removeMapping = (id: string) => {
    setKeyMappings((list) => list.filter((item) => item.id !== id));
    if (selectedMappingId === id) setSelectedMappingId(null);
  };

  const addStickCenter = () => {
    const id = `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    setKeyMappings((list) => [
      ...list.filter((item) => item.code !== STICK_CENTER_CODE),
      { id, code: STICK_CENTER_CODE, label: "◎", x: 0.15, y: 0.7 },
    ]);
    setSelectedMappingId(id);
  };

  const addLookMapping = () => {
    const id = `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    setKeyMappings((list) => [
      ...list,
      { id, code: MOUSE_LOOK_CODE, label: "Look", x: 0.62, y: 0.45 },
    ]);
    setSelectedMappingId(id);
  };

  const openMappingPanel = (kind: "keymouse" | "gamepad") => {
    if (kind === "keymouse") {
      setKeyboardPassthrough(false);
      setKeyMapOn(true);
    } else {
      setGamepadOn(false);
      setPadMapOn(true);
    }
    setPanelSection(kind);
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Snapshot of the game picture with the current markers baked in, saved next
  // to the JSON config so someone importing it can see the layout it encodes.
  const buildConfigScreenshot = (): Promise<Blob | null> => {
    const video = canvasRef.current;
    if (!video) return Promise.resolve(null);
    const w =
      video.width ||
      stageSize?.width ||
      handleRef.current?.width ||
      1280;
    const h =
      video.height ||
      stageSize?.height ||
      handleRef.current?.height ||
      720;
    if (!w || !h) return Promise.resolve(null);
    const shot = document.createElement("canvas");
    shot.width = w;
    shot.height = h;
    const ctx = shot.getContext("2d");
    if (!ctx) return Promise.resolve(null);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    try {
      ctx.drawImage(video, 0, 0, w, h);
    } catch {
      /* tainted or not ready: keep the black background */
    }
    const scale = Math.max(1, w / 1280);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const mapping of keyMappings) {
      const x = mapping.x * w;
      const y = mapping.y * h;
      ctx.font = `600 ${Math.round(13 * scale)}px system-ui, -apple-system, sans-serif`;
      const textWidth = ctx.measureText(mapping.label).width;
      const bh = 34 * scale;
      const bw = Math.max(36 * scale, textWidth + 20 * scale);
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, bh / 2);
      } else {
        ctx.rect(x - bw / 2, y - bh / 2, bw, bh);
      }
      ctx.fillStyle = "rgba(20, 120, 255, 0.55)";
      ctx.fill();
      ctx.lineWidth = 2 * scale;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.fillText(mapping.label, x, y);
    }
    return new Promise((resolve) => {
      shot.toBlob((blob) => resolve(blob), "image/png");
    });
  };

  const exportKeymapConfig = async () => {
    const resolution = stageSize
      ? `${stageSize.width}x${stageSize.height}`
      : handleRef.current
      ? `${handleRef.current.width}x${handleRef.current.height}`
      : null;
    const base = `game-mirror-keymap-${resolution ?? "config"}`;
    const data = buildKeymapExport(keyMappings, {
      resolution,
      sensitivity: mouseSensitivity,
    });
    downloadBlob(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      `${base}.json`,
    );
    const shot = await buildConfigScreenshot();
    if (shot) downloadBlob(shot, `${base}.png`);
  };

  const importKeymapConfig = async (file: File) => {
    try {
      const parsed = parseKeymapExport(await file.text());
      setKeyMappings(parsed.mappings);
      setSelectedMappingId(null);
      if (
        parsed.mouseSensitivity !== null &&
        parsed.mouseSensitivity > 0 &&
        parsed.mouseSensitivity <= 20
      ) {
        setMouseSensitivity(parsed.mouseSensitivity);
      }
      setImportNotice(
        interpolate(m.keyMapImportDone, {
          n: parsed.mappings.length,
          res: parsed.resolution ?? "-",
        }),
      );
    } catch {
      setImportNotice(m.keyMapImportError);
    }
  };

  // Drag a floating overlay (ball or panel) while keeping it inside the video.
  const dragWithinVideo = (
    e: React.PointerEvent,
    onMove: (px: number, py: number, dx: number, dy: number) => void,
    allowFromButton = false,
  ) => {
    if (!contentRect) return;
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    // Controls inside a draggable surface shouldn't start a drag.
    const target = e.target as HTMLElement;
    if (
      !allowFromButton &&
      target.closest("button, input, select, textarea")
    ) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const move = (ev: PointerEvent) => {
      onMove(ev.clientX - rect.left, ev.clientY - rect.top, ev.clientX - startX, ev.clientY - startY);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const onPanelDragStart = (e: React.PointerEvent) => {
    if (!contentRect) return;
    const panel = e.currentTarget.parentElement;
    const width = panel?.offsetWidth ?? 0;
    const height = panel?.offsetHeight ?? 0;
    const startLeft =
      mappingPanelPos?.x ??
      contentRect.left + Math.max(0, (contentRect.width - width) / 2);
    const startTop =
      mappingPanelPos?.y ??
      contentRect.top + Math.max(0, (contentRect.height - height) / 2);
    dragWithinVideo(e, (_px, _py, dx, dy) => {
      const maxX = contentRect.left + Math.max(0, contentRect.width - width);
      const maxY = contentRect.top + Math.max(0, contentRect.height - height);
      setMappingPanelPos({
        x: Math.min(maxX, Math.max(contentRect.left, startLeft + dx)),
        y: Math.min(maxY, Math.max(contentRect.top, startTop + dy)),
      });
    });
  };

  const ballDragRef = useRef<{ moved: boolean } | null>(null);
  const onBallPointerDown = (e: React.PointerEvent) => {
    const wrap = wrapRef.current;
    const rect = wrap?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const start = ballPos;
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (Math.abs(dx) + Math.abs(dy) > 4) {
        if (ballDragRef.current) ballDragRef.current.moved = true;
      }
      setBallPos({
        x: Math.min(0.97, Math.max(0.03, start.x + dx / rect.width)),
        y: Math.min(0.95, Math.max(0.05, start.y + dy / rect.height)),
      });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const restoreScreenSizeOverride = useCallback(() => {
    const previous = screenSizePrevRef.current;
    if (!previous) return;
    screenSizePrevRef.current = null;
    clearStoredOverride();
    setStoredOverride(null);
    const s = getAdbClient().getSession();
    if (!s) return;
    // `wm size reset` always returns the panel to its physical resolution,
    // so it is the safest automatic restore.
    void resetScreenSize(s).catch(() => {
      /* device gone; next session can reset wm size manually */
    });
  }, []);

  // Offer restore when an earlier visit changed the size and did not get to
  // undo it (tab crash, closed browser, disconnection).
  useEffect(() => {
    setStoredOverride(loadStoredOverride());
  }, []);

  // Read the phone's own resolution for the ratio picker and the "current
  // display" reference line.
  useEffect(() => {
    if (!session || !isGame) return;
    let cancelled = false;
    void readWmSize(session)
      .then((state) => {
        if (cancelled) return;
        setDeviceScreen(state.physical);
      })
      .catch(() => {
        /* very old Android or no shell */
      });
    return () => {
      cancelled = true;
    };
  }, [isGame, session, status]);

  const restoreStoredSize = useCallback(
    (mode: "recorded" | "reset") => {
      const stored = storedOverride;
      const s = getAdbClient().getSession();
      if (!stored || !s) return;
      setStoredOverride(null);
      clearStoredOverride();
      const run =
        mode === "reset"
          ? resetScreenSize(s)
          : restoreScreenSize(s, stored.prev);
      void run.catch(() => {
        setStoredOverride(stored);
        saveStoredOverride(stored);
      });
    },
    [storedOverride],
  );

  const saveCurrentAsKit = () => {
    const name = kitName.trim();
    if (!name) return;
    const kit: KeymapKit = {
      id: `kit${Date.now().toString(36)}`,
      name,
      mappings: keyMappings.map((item) => ({ ...item })),
    };
    const next = [...kitList, kit];
    setKitList(next);
    saveKeymapKits(next);
    setSelectedKitId(kit.id);
    setSavingKit(false);
    setKitName("");
  };

  const deleteSelectedKit = () => {
    if (!selectedKitId) return;
    const next = kitList.filter((item) => item.id !== selectedKitId);
    setKitList(next);
    saveKeymapKits(next);
    setSelectedKitId("");
  };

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
    setActiveRings([]);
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
    const resDpi = clampResolution(gameDpi, 120, 640, GAME_DEFAULT_DPI);
    let failed = false;

    try {
      // Physical screen at a custom aspect ratio: wm size changes the logical
      // display resolution (and thus the aspect ratio scrcpy captures). The
      // override is persistent, so stop() restores the previous state.
      if (isGame && !advancedMode && resDims) {
        const { previous, applied } = await applyScreenSize(
          sessionNow,
          resWidth,
          resHeight,
        );
        screenSizePrevRef.current = previous;
        const record: StoredOverride = {
          prev: previous,
          applied,
        };
        saveStoredOverride(record);
        setStoredOverride(record);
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
          ? advancedMode || resDims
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
          { mouseAsTouch: isGame },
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
    customHeight,
    customWidth,
    gameDpi,
    isControl,
    isGame,
    muted,
    volume,
    qualityKey,
    restoreScreenSizeOverride,
    resDims,
    resHeight,
    resWidth,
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
    if (isGame && advancedMode && resRatio === "original") {
      setResRatio("16:9");
    }
  }, [advancedMode, isGame, resRatio]);

  // Live button readout while the gamepad panel is open (also catches
  // Bluetooth pads that only become visible after their first button press).
  useEffect(() => {
    if (!isGame || panelSection !== "gamepad" || status !== "running") {
      setPadTest(null);
      return;
    }
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last >= 50) {
        last = now;
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const pad =
          (gamepadIndex != null && pads[gamepadIndex]?.connected
            ? pads[gamepadIndex]
            : null) ??
          Array.from(pads).find((item) => item && item.connected) ??
          null;
        let found: { code: string; label: string } | null = null;
        if (pad) {
          for (let i = 0; i < pad.buttons.length && i < 18; i++) {
            const button = pad.buttons[i];
            if (button && (button.pressed || button.value > 0.5)) {
              found = { code: `pad:${i}`, label: gamepadButtonLabel(i) };
              break;
            }
          }
          if (!found) {
            const x = pad.axes[0] ?? 0;
            const y = pad.axes[1] ?? 0;
            if (y < -0.7) found = { code: "stick:up", label: "L↑" };
            else if (y > 0.7) found = { code: "stick:down", label: "L↓" };
            else if (x < -0.7) found = { code: "stick:left", label: "L←" };
            else if (x > 0.7) found = { code: "stick:right", label: "L→" };
          }
        }
        setPadTest((prev) =>
          prev?.code === found?.code && prev?.label === found?.label
            ? prev
            : found,
        );
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [gamepadIndex, isGame, panelSection, status]);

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
      // Buttons / stick directions bound in the touch key map are injected
      // by the keymap module instead of as key events.
      isCodeConsumed: (code) =>
        padMapOn && keyMappingsRef.current.some((item) => item.code === code),
    });
  }, [gamepadIndex, gamepadOn, isGame, padMapOn, status]);

  // Key mapping: persisted list, live refs for the window listeners.
  useEffect(() => {
    setKeyMappings(loadKeyMappings());
    setKitList(loadKeymapKits());
    try {
      const saved = Number(localStorage.getItem("webadb.online:mouse-sensitivity"));
      const savedMin = Number(
        localStorage.getItem("webadb.online:mouse-sensitivity-min"),
      );
      const savedMax = Number(
        localStorage.getItem("webadb.online:mouse-sensitivity-max"),
      );
      const min =
        Number.isFinite(savedMin) && savedMin > 0 && savedMin < 20
          ? savedMin
          : 0.1;
      const max =
        Number.isFinite(savedMax) && savedMax > min && savedMax <= 20
          ? savedMax
          : 3;
      setSensitivityMin(min);
      setSensitivityMax(max);
      if (Number.isFinite(saved) && saved > 0 && saved <= 20) {
        setMouseSensitivity(Math.min(max, Math.max(min, saved)));
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "webadb.online:mouse-sensitivity",
        String(mouseSensitivity),
      );
      localStorage.setItem(
        "webadb.online:mouse-sensitivity-min",
        String(sensitivityMin),
      );
      localStorage.setItem(
        "webadb.online:mouse-sensitivity-max",
        String(sensitivityMax),
      );
    } catch {
      /* ignore */
    }
  }, [mouseSensitivity, sensitivityMin, sensitivityMax]);

  useEffect(() => {
    setMappingPanelPos(null);
    setImportNotice("");
    // Never leave key capture armed after the dialog goes away: an armed
    // capture pauses both keyboard and gamepad mapping.
    setKeyMapCapturing(false);
  }, [panelSection]);

  useEffect(() => {
    if (!keyMapCapturing) setCaptureMouseButton(null);
  }, [keyMapCapturing]);

  useEffect(() => {
    keyMappingsRef.current = keyMappings;
    saveKeyMappings(keyMappings);
  }, [keyMappings]);

  // Only pause while waiting for the key that will be bound (otherwise the
  // press would also fire a touch) — editing markers must not stop play.
  useEffect(() => {
    keyMapPausedRef.current =
      !keyMapOn || keyMapCapturing || status !== "running";
  });

  // Key capture: while "Add key" is waiting, the next keyboard key, gamepad
  // button or stick direction becomes a new mapping in the middle of the
  // screen (then the user drags it).
  useEffect(() => {
    if (!keyMapCapturing) return;
    let done = false;
    let frame = 0;
    let last = 0;
    const pendingKeys: string[] = [];
    const add = (code: string, label: string, codes?: string[]) => {
      if (done) return;
      done = true;
      const id = `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const mapping: KeyMapping = {
        id,
        code,
        label,
        x: 0.5,
        y: 0.5,
        ...(codes ? { codes } : {}),
      };
      setKeyMappings((list) => [
        ...list.filter((item) => item.code !== mapping.code),
        mapping,
      ]);
      setSelectedMappingId(id);
      setKeyMapCapturing(false);
      setComboCapture(false);
    };

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          ["input", "textarea", "select"].includes(
            target.tagName.toLowerCase(),
          ))
      ) {
        if (e.key === "Escape") setKeyMapCapturing(false);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (e.key === "Escape" || e.code === "Escape") {
        setKeyMapCapturing(false);
        setComboCapture(false);
        return;
      }
      if (!e.code) return;
      if (comboCapture) {
        if (!e.repeat && !pendingKeys.includes(e.code)) {
          pendingKeys.push(e.code);
        }
        return;
      }
      add(e.code, keyLabel(e.code));
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (!comboCapture || done) return;
      if (!pendingKeys.includes(e.code)) return;
      if (pendingKeys.length >= 2) {
        const codes = [...pendingKeys];
        add(
          codes.join("+"),
          codes.map((code) => keyLabel(code)).join("+"),
          codes,
        );
      } else {
        add(e.code, keyLabel(e.code));
      }
    };
    const onKeyUpPlain = (e: KeyboardEvent) => {
      if (!comboCapture) onKeyUp(e);
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKeyUpPlain, true);

    const poll = (now: number) => {
      if (done) return;
      if (now - last >= 16) {
        last = now;
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const pad =
          (gamepadIndex != null ? pads[gamepadIndex] : null) ??
          Array.from(pads).find((item) => item && item.connected) ??
          null;
        if (pad) {
          for (let i = 0; i < pad.buttons.length && i < 18; i++) {
            const button = pad.buttons[i];
            if (button && (button.pressed || button.value > 0.5)) {
              add(`pad:${i}`, gamepadButtonLabel(i));
              return;
            }
          }
          const x = pad.axes[0] ?? 0;
          const y = pad.axes[1] ?? 0;
          if (y < -0.7) add("stick:up", "↑");
          else if (y > 0.7) add("stick:down", "↓");
          else if (x < -0.7) add("stick:left", "←");
          else if (x > 0.7) add("stick:right", "→");
          if (done) return;
        }
      }
      frame = requestAnimationFrame(poll);
    };
    frame = requestAnimationFrame(poll);

    // Mouse buttons in the picture area also create a mapping.
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Element | null;
      const canvas = canvasRef.current;
      if (!target || !canvas || target !== canvas) return;
      if (captureMouseButton !== null && e.button !== captureMouseButton) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      add(mouseButtonCode(e.button), mouseButtonLabel(e.button));
    };
    window.addEventListener("mousedown", onMouseDown, true);

    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKeyUpPlain, true);
      window.removeEventListener("mousedown", onMouseDown, true);
      cancelAnimationFrame(frame);
    };
  }, [captureMouseButton, comboCapture, gamepadIndex, keyMapCapturing]);

  // Visual feedback: a ring at the touch point while a mapped key, gamepad
  // button or mouse button is held.
  const onKeyTouch = useCallback(
    (code: string, mapping: KeyMapping, down: boolean) => {
      setActiveRings((list) =>
        down
          ? [
              ...list.filter((item) => item.code !== code),
              { code, x: mapping.x, y: mapping.y, label: mapping.label },
            ]
          : list.filter((item) => item.code !== code),
      );
    },
    [],
  );

  useEffect(() => {
    if (!isGame || (!keyMapOn && !padMapOn) || status !== "running") return;
    const controller = handleRef.current?.controller;
    if (!controller) return;
    return attachKeymapForwarding(controller, {
      getMappings: () => keyMappingsRef.current,
      getSize: () => ({
        width: handleRef.current?.width ?? 0,
        height: handleRef.current?.height ?? 0,
      }),
      isPaused: () => keyMapPausedRef.current,
      isPadPaused: () =>
        !padMapOn || keyMapCapturing || status !== "running",
      getPadIndex: () => gamepadIndex,
      onTouch: onKeyTouch,
      onToggleLook: keyMapOn ? () => setMouseLookOn((on) => !on) : undefined,
    });
  }, [gamepadIndex, isGame, keyMapCapturing, keyMapOn, onKeyTouch, padMapOn, status]);

  useEffect(() => {
    if (!isGame || !keyMapOn || !mouseLookOn || status !== "running") return;
    const canvas = canvasRef.current;
    const controller = handleRef.current?.controller;
    if (!canvas || !controller) return;
    return attachMouseLook(controller, {
      element: canvas,
      getMappings: () => keyMappingsRef.current,
      getSize: () => ({
        width: handleRef.current?.width ?? 0,
        height: handleRef.current?.height ?? 0,
      }),
      isPaused: () => keyMapCapturing || status !== "running",
      // Internal travel per pixel is scaled down; the slider value is the
      // user-facing scale (range defaults to 0.1-3.0).
      sensitivity: mouseSensitivity * 0.5,
      onLockChange: setMouseLocked,
      onTouch: onKeyTouch,
    });
  }, [
    isGame,
    keyMapCapturing,
    keyMapOn,
    mouseLookOn,
    mouseSensitivity,
    onKeyTouch,
    status,
  ]);

  useEffect(() => {
    if (!isGame || !keyMapOn || status !== "running") return;
    const canvas = canvasRef.current;
    const controller = handleRef.current?.controller;
    if (!canvas || !controller) return;
    return attachMouseButtons(controller, {
      element: canvas,
      getMappings: () => keyMappingsRef.current,
      getSize: () => ({
        width: handleRef.current?.width ?? 0,
        height: handleRef.current?.height ?? 0,
      }),
      isPaused: () => keyMapCapturing || status !== "running",
      onTouch: onKeyTouch,
    });
  }, [isGame, keyMapCapturing, keyMapOn, mouseLookOn, onKeyTouch, status]);

  // Where the video picture actually is inside the stage (the canvas uses
  // object-fit: contain, so the element box can be letterboxed). Markers are
  // positioned against this rect so they sit on the game picture.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || !isGame) return;
    const update = () => {
      const r = wrap.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      // Before the stream reports its size (e.g. right after start), fall back
      // to the whole stage so the ball/panel/markers still have a box.
      if (!stageSize) {
        setContentRect({ left: 0, top: 0, width: r.width, height: r.height });
        return;
      }
      const ar = stageSize.width / stageSize.height;
      let w = r.width;
      let h = w / ar;
      if (h > r.height) {
        h = r.height;
        w = h * ar;
      }
      setContentRect({
        left: (r.width - w) / 2,
        top: (r.height - h) / 2,
        width: w,
        height: h,
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(wrap);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [isFill, isFull, isGame, stageSize, status]);

  const onMarkerPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    id: string,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    dragRef.current = { id, pointerId: e.pointerId };
    setSelectedMappingId(id);
  };

  const onMarkerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !contentRect) return;
    const wrap = wrapRef.current;
    if (!wrap) return;
    const r = wrap.getBoundingClientRect();
    const x = (e.clientX - r.left - contentRect.left) / contentRect.width;
    const y = (e.clientY - r.top - contentRect.top) / contentRect.height;
    const nx = Math.min(1, Math.max(0, x));
    const ny = Math.min(1, Math.max(0, y));
    setKeyMappings((list) =>
      list.map((item) =>
        item.id === drag.id ? { ...item, x: nx, y: ny } : item,
      ),
    );
  };

  const onMarkerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) dragRef.current = null;
  };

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

  // Pointer lock can swallow a pointerup; lift any pointer the canvas input
  // still thinks is down so the next normal click is never ignored.
  useEffect(() => {
    if (!isGame) return;
    inputRef.current?.reset();
  }, [isGame, mouseLocked, mouseLookOn]);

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
    if (isGame && mouseLookOn && document.pointerLockElement === e.currentTarget) {
      return;
    }
    e.preventDefault();
    e.currentTarget.focus();
    inputRef.current?.pointerDown(pointerLike(e));
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isGame && mouseLookOn && document.pointerLockElement === e.currentTarget) {
      return;
    }
    if (isControl) inputRef.current?.pointerMove(pointerLike(e));
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isGame && mouseLookOn && document.pointerLockElement === e.currentTarget) {
      return;
    }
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

  const soundControls = status === "running" ? (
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
    </>
  ) : null;

  const displayControls = status === "running" ? (
    <>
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
            {stageSize && (
              <span className="tk-scrcpy-note">
                {stageSize.width}×{stageSize.height}
              </span>
            )}
    </>
  ) : null;

  const phoneControls = status === "running" ? (
    <>
            <button
              type="button"
              className="tk-btn tk-btn-sm"
              onClick={toggleScreenPower}
              title={screenOn ? m.screenOffHint : m.screenOnHint}
            >
              {screenOn ? m.screenOff : m.screenOn}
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
    </>
  ) : null;

  const gamepadControls = status === "running" ? (
    <>
            {isGame && (
              <button
                type="button"
                className="tk-btn tk-btn-sm"
                onClick={() => {
                  setPadMapOn((on) => {
                    const next = !on;
                    if (next) {
                      setGamepadOn(false);
                      setPanelSection("gamepad");
                    } else {
                      setKeyMapCapturing(false);
                      if (panelSection === "gamepad") setPanelSection(null);
                    }
                    return next;
                  });
                }}
                aria-pressed={padMapOn}
                title={m.gamepadMapHint}
              >
                {m.gamepadMap}
              </button>
            )}
            {isGame && padMapOn && (
              <button
                type="button"
                className="tk-btn tk-btn-sm"
                onClick={() => setPanelSection("gamepad")}
                title={m.gamepadMap}
              >
                {m.keyMapSettings}
              </button>
            )}
            {isGame && (
              <button
                type="button"
                className="tk-btn tk-btn-sm"
                onClick={() => {
                  setGamepadOn((on) => {
                    const next = !on;
                    if (next) setPadMapOn(false);
                    else if (panelSection === "gamepad") setPanelSection(null);
                    setKeyMapCapturing(false);
                    return next;
                  });
                }}
                aria-pressed={gamepadOn}
                title={m.gamepadHint}
              >
                {m.gamepadPassthrough}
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
    </>
  ) : null;

  const keymouseControls = status === "running" ? (
    <>
            <button
              type="button"
              className="tk-btn tk-btn-sm"
              onClick={() => {
                setKeyboardPassthrough((on) => {
                  const next = !on;
                  if (next) setKeyMapOn(false);
                  else if (panelSection === "keymouse") setPanelSection(null);
                  setKeyMapCapturing(false);
                  return next;
                });
              }}
              aria-pressed={keyboardPassthrough}
              title={m.keyboardPassthroughHint}
            >
              {m.keyboardPassthrough}
            </button>
            {isGame && (
              <button
                type="button"
                className="tk-btn tk-btn-sm"
                onClick={() => {
                  setKeyMapOn((on) => {
                    const next = !on;
                    if (next) {
                      setKeyboardPassthrough(false);
                      setPanelSection("keymouse");
                    } else {
                      setKeyMapCapturing(false);
                      if (panelSection === "keymouse") setPanelSection(null);
                    }
                    return next;
                  });
                }}
                aria-pressed={keyMapOn}
                title={m.keyMapHint}
              >
                {m.keyMap}
              </button>
            )}
            {isGame && keyMapOn && (
              <button
                type="button"
                className="tk-btn tk-btn-sm"
                onClick={() => setPanelSection("keymouse")}
                title={m.keyMapSettings}
              >
                {m.keyMapSettings}
              </button>
            )}
            {isGame && mouseLookOn && keyMapOn && status === "running" && (
              <span className="tk-scrcpy-note">
                {mouseLocked ? m.mouseLookLocked : m.mouseLookClick}
              </span>
            )}
    </>
  ) : null;

  const errorControls = status === "running" ? (
    <>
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
    </>
  ) : null;

  const runningControls = status === "running" ? (
    <>
      {soundControls}
      {phoneControls}
      {keymouseControls}
      {gamepadControls}
      {displayControls}
      {errorControls}
    </>
  ) : null;

  const screenRunningControls =
    status === "running" && !isGame ? (
      <div className="tk-scrcpy-toolbar">
        <div className="tk-scrcpy-group" role="group" aria-label={m.displaySettings}>
          {pip.supported && (
            <IconBtn
              label={pip.active ? m.exitPip : m.pip}
              onClick={() => void pip.toggle()}
              active={pip.active}
            >
              {ICON.pip}
            </IconBtn>
          )}
          <IconBtn
            label={isFill ? m.exitFill : m.fillBrowser}
            onClick={() => void toggleFill()}
            active={isFill}
          >
            {ICON.fill}
          </IconBtn>
          <IconBtn
            label={isFull ? m.exitFullscreen : m.fullscreen}
            onClick={() => void toggleFullscreen()}
            active={isFull}
          >
            {ICON.fullscreen}
          </IconBtn>
        </div>

        <div className="tk-scrcpy-group" role="group" aria-label={m.phoneControl}>
          <IconBtn
            label={screenOn ? m.screenOff : m.screenOn}
            title={screenOn ? m.screenOffHint : m.screenOnHint}
            onClick={toggleScreenPower}
          >
            {ICON.screen}
          </IconBtn>
          {isControl && (
            <>
              <IconBtn label={m.back} onClick={sendBack}>{ICON.back}</IconBtn>
              <IconBtn label={m.home} onClick={sendHome}>{ICON.home}</IconBtn>
              <IconBtn label={m.recents} onClick={sendRecents}>{ICON.recents}</IconBtn>
              <IconBtn label={m.rotate} onClick={rotate}>{ICON.rotate}</IconBtn>
            </>
          )}
        </div>

        <div className="tk-scrcpy-group tk-scrcpy-audio" role="group" aria-label={m.soundSettings}>
          <IconBtn
            label={muted ? m.unmute : m.mute}
            onClick={toggleMute}
            active={muted}
          >
            {muted ? ICON.mute : ICON.sound}
          </IconBtn>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(volume * 100)}
            onChange={(e) => changeVolume(Number(e.target.value) / 100)}
            aria-label={m.volume}
            title={`${m.volume} ${Math.round(volume * 100)}%`}
          />
        </div>

        <div className="tk-scrcpy-group" role="group" aria-label={m.keyboardPassthrough}>
          <IconBtn
            label={m.keyboardPassthrough}
            title={m.keyboardPassthroughHint}
            onClick={() => {
              setKeyboardPassthrough((on) => {
                const next = !on;
                if (next) setKeyMapOn(false);
                setKeyMapCapturing(false);
                return next;
              });
            }}
            active={keyboardPassthrough}
          >
            {ICON.keyboard}
          </IconBtn>
        </div>

        {stageSize && (
          <span className="tk-scrcpy-note tk-scrcpy-stage-size">
            {stageSize.width}×{stageSize.height}
          </span>
        )}
        {errorControls}
      </div>
    ) : null;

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
          <>
            <button
              type="button"
              className="tk-btn tk-btn-sm"
              onClick={() => setSizeDialogOpen(true)}
              title={m.gameResolutionHint}
            >
              {m.gameResolution}:{" "}
              {resDims
                ? `${resDims.width}×${resDims.height}`
                : m.screenSizeOriginal}
            </button>
            <span className="tk-scrcpy-note">{m.gameRealtime}</span>
          </>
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
        {session &&
          (status === "starting" || (status === "running" && !isGame)) && (
            <button
              type="button"
              className="tk-btn tk-btn-sm"
              onClick={stop}
            >
              {m.stop}
            </button>
          )}
        {isGame && status === "running" && (
          <>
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
          </>
        )}
        {status === "starting" && <span className="tk-scrcpy-note">{m.starting}</span>}
        {!isGame && screenRunningControls}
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

        {isGame && status === "running" && panelSection === null && (
          <>
            <button
              type="button"
              className="tk-mapping-ball"
              style={{
                left: `${ballPos.x * 100}%`,
                top: `${ballPos.y * 100}%`,
              }}
              title={m.keyMapSettings}
              aria-label={m.keyMapSettings}
              aria-expanded={panelSection !== null}
              onPointerDown={(e) => {
                ballDragRef.current = { moved: false };
                onBallPointerDown(e);
              }}
              onClick={() => {
                if (ballDragRef.current?.moved) {
                  ballDragRef.current = null;
                  return;
                }
                ballDragRef.current = null;
                setPanelSection("display");
              }}
            >
              {m.mappingBallLabel}
            </button>
          </>
        )}

      {panelSection !== null &&
        isGame &&
        status === "running" &&
        contentRect &&
        (() => {
          const panelW = Math.min(
            Math.max(380, contentRect.width * 0.9),
            880,
          );
          const panelH = Math.min(
            Math.max(240, contentRect.height * 0.86),
            520,
          );
          const sectionLabel =
            panelSection === "display"
              ? m.displaySettings
              : panelSection === "sound"
                ? m.soundSettings
                : panelSection === "phone"
                  ? m.phoneControl
                  : panelSection === "gamepad"
                    ? m.gamepadMap
                    : m.keyMap;
          const px =
            mappingPanelPos?.x ??
            contentRect.left + Math.max(0, (contentRect.width - panelW) / 2);
          const py =
            mappingPanelPos?.y ??
            contentRect.top + Math.max(0, (contentRect.height - panelH) / 2);
          return (
        <div
          className="tk-mapping-panel"
          role="dialog"
          aria-label={sectionLabel}
          style={{ left: px, top: py, width: panelW, height: panelH }}
        >
            <div
              className="tk-mapping-panel-head"
              onPointerDown={onPanelDragStart}
            >
              <strong>{sectionLabel}</strong>
              <button
                type="button"
                className="tk-btn tk-btn-sm"
                onClick={() => setPanelSection(null)}
                aria-label={m.close}
              >
                ✕
              </button>
            </div>
            <div className="tk-panel-main">
            <nav className="tk-ball-nav">
              {(
                [
                  ["display", m.displaySettings],
                  ["sound", m.soundSettings],
                  ["phone", m.phoneControl],
                  ["gamepad", m.gamepadMap],
                  ["keymouse", m.keyMap],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`tk-ball-nav-item${
                    panelSection === key ? " is-active" : ""
                  }`}
                  onClick={() => setPanelSection(key)}
                >
                  {label}
                </button>
              ))}
              <span className="tk-scrcpy-divider" aria-hidden="true" />
              <button
                type="button"
                className="tk-ball-nav-item tk-ball-stop"
                onClick={stop}
              >
                {m.stop}
              </button>
            </nav>
            <div className="tk-mapping-panel-body">
            {panelSection === "display" && <>{displayControls}</>}
            {panelSection === "sound" && <>{soundControls}</>}
            {panelSection === "phone" && <>{phoneControls}</>}
            {panelSection === "gamepad" && (
              <label className="tk-mapping-row tk-ball-check">
                <input
                  type="checkbox"
                  checked={padMapOn}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setPadMapOn(next);
                    if (next) setGamepadOn(false);
                    else setKeyMapCapturing(false);
                  }}
                />
                <span>{m.gamepadMap}</span>
              </label>
            )}
            {panelSection === "keymouse" && (
              <label className="tk-mapping-row tk-ball-check">
                <input
                  type="checkbox"
                  checked={keyMapOn}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setKeyMapOn(next);
                    if (next) {
                      setKeyboardPassthrough(false);
                    } else {
                      setKeyMapCapturing(false);
                      setMouseLookOn(false);
                    }
                  }}
                />
                <span>{m.keyMap}</span>
              </label>
            )}
            {panelSection === "keymouse" && (
              <>
                <p className="tk-scrcpy-note">{m.keyMapDialogHint}</p>
                <div className="tk-mapping-row">
                  <button
                    type="button"
                    className="tk-btn tk-btn-sm"
                    onClick={() => setMouseLookOn((on) => !on)}
                    aria-pressed={mouseLookOn}
                  >
                    {m.mouseLook}
                  </button>
                  <span className="tk-scrcpy-note">{m.mouseLookHint}</span>
                </div>
                <label className="tk-mapping-row tk-mapping-slider">
                  <span>{m.mouseSensitivity}</span>
                  <input
                    type="range"
                    min={sensitivityMin}
                    max={sensitivityMax}
                    step={0.05}
                    value={mouseSensitivity}
                    onChange={(e) =>
                      setMouseSensitivity(Number(e.target.value))
                    }
                    aria-label={m.mouseSensitivity}
                  />
                  <input
                    type="number"
                    className="tk-mapping-number"
                    min={sensitivityMin}
                    max={sensitivityMax}
                    step={0.05}
                    value={mouseSensitivity}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (!Number.isFinite(v)) return;
                      setMouseSensitivity(
                        Math.min(sensitivityMax, Math.max(sensitivityMin, v)),
                      );
                    }}
                    aria-label={m.mouseSensitivity}
                  />
                </label>
                <div className="tk-mapping-row tk-mapping-range">
                  <label>
                    <span>{m.mouseSensitivityMin}</span>
                    <input
                      type="number"
                      className="tk-mapping-number"
                      min={0.01}
                      max={19}
                      step={0.05}
                      value={sensitivityMin}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (!Number.isFinite(v) || v <= 0) return;
                        const next = Math.min(19, Math.max(0.01, v));
                        setSensitivityMin(next);
                        if (sensitivityMax <= next) {
                          setSensitivityMax(Number((next + 0.1).toFixed(2)));
                        }
                        setMouseSensitivity((cur) =>
                          Math.min(
                            Math.max(cur, next),
                            Math.max(next, sensitivityMax),
                          ),
                        );
                      }}
                      aria-label={m.mouseSensitivityMin}
                    />
                  </label>
                  <label>
                    <span>{m.mouseSensitivityMax}</span>
                    <input
                      type="number"
                      className="tk-mapping-number"
                      min={0.02}
                      max={20}
                      step={0.05}
                      value={sensitivityMax}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (!Number.isFinite(v) || v <= sensitivityMin) return;
                        const next = Math.min(20, v);
                        setSensitivityMax(next);
                        setMouseSensitivity((cur) => Math.min(cur, next));
                      }}
                      aria-label={m.mouseSensitivityMax}
                    />
                  </label>
                </div>
                <div className="tk-mapping-row">
                  <span>{m.joystickCenter}</span>
                  {stickCenterMapping ? (
                    <button
                      type="button"
                      className="tk-btn tk-btn-sm"
                      onClick={() => removeMapping(stickCenterMapping.id)}
                    >
                      ◎ ×
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="tk-btn tk-btn-sm"
                      onClick={addStickCenter}
                    >
                      {m.keyMapAdd}
                    </button>
                  )}
                  <span className="tk-scrcpy-note">{m.joystickCenterHint}</span>
                </div>
                <div className="tk-mapping-section">
                  <div className="tk-mapping-head">
                    <strong>{m.mappingMouseButtons}</strong>
                    <button
                      type="button"
                      className="tk-btn tk-btn-sm"
                      onClick={addLookMapping}
                      disabled={!!lookMapping}
                    >
                      {m.keyMapAddLook}
                    </button>
                  </div>
                  {[0, 1, 2].map((button) => {
                    const mapping = mouseButtonMappings.find(
                      (item) => item.code === mouseButtonCode(button),
                    );
                    return (
                      <div key={button} className="tk-mapping-row">
                        <span>
                          {button === 0
                            ? m.mouseLeft
                            : button === 1
                            ? m.mouseMiddle
                            : m.mouseRight}
                        </span>
                        {mapping ? (
                          <button
                            type="button"
                            className="tk-btn tk-btn-sm"
                            onClick={() => removeMapping(mapping.id)}
                          >
                            {mapping.label} ×
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="tk-btn tk-btn-sm"
                            onClick={() => {
                              setComboCapture(false);
                              setCaptureMouseButton(button);
                              setKeyMapCapturing(true);
                            }}
                            disabled={keyMapCapturing}
                          >
                            {keyMapCapturing && captureMouseButton === button
                              ? m.keyMapCapturing
                              : m.keyMapAdd}
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <p className="tk-scrcpy-note">{m.mouseButtonHint}</p>
                </div>
                <div className="tk-mapping-section">
                  <div className="tk-mapping-head">
                    <strong>{m.mappingKeys}</strong>
                    <button
                      type="button"
                      className="tk-btn tk-btn-sm"
                      onClick={() => {
                        setCaptureMouseButton(null);
                        setComboCapture(false);
                        setKeyMapCapturing(true);
                      }}
                      disabled={keyMapCapturing}
                    >
                      {keyMapCapturing && !comboCapture
                        ? m.keyMapCapturing
                        : m.keyMapAdd}
                    </button>
                    <button
                      type="button"
                      className="tk-btn tk-btn-sm"
                      onClick={() => {
                        setCaptureMouseButton(null);
                        setComboCapture(true);
                        setKeyMapCapturing(true);
                      }}
                      disabled={keyMapCapturing}
                      title={m.keyMapComboHint}
                    >
                      {keyMapCapturing && comboCapture
                        ? m.keyMapCapturingCombo
                        : m.keyMapAddCombo}
                    </button>
                  </div>
                  <div className="tk-mapping-chips">
                    {keyboardMappings.length === 0 && (
                      <span className="tk-scrcpy-note">{m.keyMapEmptyHint}</span>
                    )}
                    {keyboardMappings.map((mapping) => (
                      <button
                        key={mapping.id}
                        type="button"
                        className="tk-btn tk-btn-sm"
                        onClick={() => removeMapping(mapping.id)}
                      >
                        {mapping.label} ×
                      </button>
                    ))}
                  </div>
                </div>
                <div className="tk-mapping-section">
                  <div className="tk-mapping-head">
                    <strong>{m.mappingPresets}</strong>
                  </div>
                  <div className="tk-mapping-row">
                    <select
                      value=""
                      onChange={(e) => {
                        if (!e.target.value) return;
                        setKeyMappings(buildPresetMappings(e.target.value));
                        setSelectedMappingId(null);
                      }}
                      aria-label={m.keyMapPreset}
                    >
                      <option value="">{m.keyMapPreset}</option>
                      {KEYMAP_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {m[preset.nameKey]}
                        </option>
                      ))}
                    </select>
                    {kitList.length > 0 && (
                      <select
                        value={selectedKitId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setSelectedKitId(id);
                          const kit = kitList.find((item) => item.id === id);
                          if (kit) {
                            setKeyMappings(
                              withDefaultMouseButtons(
                                mappingsFromKit(kit),
                                (index) =>
                                  `k${Date.now().toString(36)}${index.toString(36)}${Math.random().toString(36).slice(2, 5)}`,
                              ),
                            );
                            setSelectedMappingId(null);
                          }
                        }}
                        aria-label={m.keyMapKits}
                      >
                        <option value="">{m.keyMapKits}</option>
                        {kitList.map((kit) => (
                          <option key={kit.id} value={kit.id}>
                            {kit.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="tk-mapping-row">
                    {savingKit ? (
                      <>
                        <input
                          type="text"
                          value={kitName}
                          onChange={(e) => setKitName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveCurrentAsKit();
                            if (e.key === "Escape") setSavingKit(false);
                          }}
                          placeholder={m.keyMapKitName}
                          aria-label={m.keyMapKitName}
                        />
                        <button
                          type="button"
                          className="tk-btn tk-btn-sm"
                          onClick={saveCurrentAsKit}
                          disabled={!kitName.trim()}
                        >
                          {m.keyMapSave}
                        </button>
                        <button
                          type="button"
                          className="tk-btn tk-btn-sm"
                          onClick={() => {
                            setSavingKit(false);
                            setKitName("");
                          }}
                        >
                          {m.keyMapCancel}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="tk-btn tk-btn-sm"
                          onClick={() => setSavingKit(true)}
                          disabled={keyMappings.length === 0}
                        >
                          {m.keyMapSaveKit}
                        </button>
                        {selectedKitId && (
                          <button
                            type="button"
                            className="tk-btn tk-btn-sm"
                            onClick={deleteSelectedKit}
                          >
                            {m.keyMapKitDelete}
                          </button>
                        )}
                        <button
                          type="button"
                          className="tk-btn tk-btn-sm"
                          onClick={() => {
                            setKeyMappings([]);
                            setSelectedMappingId(null);
                          }}
                        >
                          {m.keyMapClear}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
            {panelSection === "gamepad" && (
              <>
                <p className="tk-scrcpy-note">{m.gamepadMapHint}</p>
                <div className="tk-mapping-row tk-pad-test">
                  <span>
                    {padTest
                      ? `${m.gamepadNowPressed}: ${padTest.label} (${padTest.code})`
                      : gamepads.length === 0
                        ? m.gamepadPressToWake
                        : `${m.gamepadReady}: ${gamepads[0]?.id.slice(0, 28) ?? ""}`}
                  </span>
                </div>
                <div className="tk-mapping-row">
                  <select
                    value=""
                    onChange={(e) => {
                      const preset = GAMEPAD_PRESETS.find(
                        (item) => item.id === e.target.value,
                      );
                      if (!preset) return;
                      setKeyMappings((list) => [
                        ...list.filter((item) => !isGamepadCode(item.code)),
                        ...buildGamepadPresetMappings(
                          preset,
                          (index) =>
                            `k${Date.now().toString(36)}${index.toString(36)}${Math.random().toString(36).slice(2, 5)}`,
                        ),
                      ]);
                      setSelectedMappingId(null);
                    }}
                    aria-label={m.gamepadPreset}
                  >
                    <option value="">{m.gamepadPreset}</option>
                    {GAMEPAD_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="tk-mapping-section">
                  <div className="tk-mapping-head">
                    <strong>{m.mappingGamepad}</strong>
                    <button
                      type="button"
                      className="tk-btn tk-btn-sm"
                      onClick={() => setKeyMapCapturing(true)}
                      disabled={keyMapCapturing}
                    >
                      {keyMapCapturing ? m.keyMapCapturing : m.keyMapAdd}
                    </button>
                  </div>
                  <p className="tk-scrcpy-note">{m.gamepadAddHint}</p>
                  <div className="tk-mapping-chips">
                    {gamepadMappings.length === 0 && (
                      <span className="tk-scrcpy-note">{m.keyMapEmptyHint}</span>
                    )}
                    {gamepadMappings.map((mapping) => (
                      <button
                        key={mapping.id}
                        type="button"
                        className={`tk-btn tk-btn-sm${
                          padTest?.code === mapping.code ? " is-active" : ""
                        }`}
                        onClick={() => removeMapping(mapping.id)}
                      >
                        {mapping.label} ×
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
            <label className="tk-mapping-row">
              <input
                type="checkbox"
                checked={showMarkers}
                onChange={(e) => setShowMarkers(e.target.checked)}
              />
              <span>{m.keyMapEdit}</span>
            </label>
            <div className="tk-mapping-section tk-mapping-io">
              <div className="tk-mapping-row">
                <button
                  type="button"
                  className="tk-btn tk-btn-sm"
                  onClick={() => void exportKeymapConfig()}
                  disabled={keyMappings.length === 0}
                >
                  {m.keyMapExport}
                </button>
                <button
                  type="button"
                  className="tk-btn tk-btn-sm"
                  onClick={() => importInputRef.current?.click()}
                >
                  {m.keyMapImport}
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void importKeymapConfig(file);
                  }}
                />
              </div>
              {importNotice && (
                <span className="tk-scrcpy-note">{importNotice}</span>
              )}
            </div>
            </div>
            </div>
            <div className="tk-scrcpy-modal-foot">
              <button
                type="button"
                className="tk-btn tk-btn-primary tk-btn-sm"
                onClick={() => setPanelSection(null)}
              >
                {m.done}
              </button>
            </div>
        </div>
          );
        })()}

        {isGame && status === "running" && contentRect && activeRings.length > 0 && (
          <div className="tk-keymap-rings" aria-hidden="true">
            {activeRings.map((ring) => (
              <span
                key={ring.code}
                className="tk-keymap-ring"
                style={{
                  left: contentRect.left + ring.x * contentRect.width,
                  top: contentRect.top + ring.y * contentRect.height,
                }}
              >
                {ring.label}
              </span>
            ))}
          </div>
        )}

        {isGame &&
          (panelSection !== null || showMarkers) &&
          status === "running" &&
          contentRect && (
          <div className="tk-keymap-layer">
            {keyMappings.map((mapping) => (
              <div
                key={mapping.id}
                className={`tk-keymap-marker${
                  selectedMappingId === mapping.id ? " is-selected" : ""
                }`}
                style={{
                  left: contentRect.left + mapping.x * contentRect.width,
                  top: contentRect.top + mapping.y * contentRect.height,
                }}
                onPointerDown={(e) => onMarkerPointerDown(e, mapping.id)}
                onPointerMove={onMarkerPointerMove}
                onPointerUp={onMarkerPointerUp}
                onPointerCancel={onMarkerPointerUp}
              >
                <span>{mapping.label}</span>
                {selectedMappingId === mapping.id && (
                  <button
                    type="button"
                    className="tk-keymap-delete"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => {
                      setKeyMappings((list) =>
                        list.filter((item) => item.id !== mapping.id),
                      );
                      setSelectedMappingId(null);
                    }}
                    aria-label={m.keyMapDelete}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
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
      {sizeDialogOpen && isGame && (
        <div
          className="tk-scrcpy-modal-backdrop"
          onClick={() => setSizeDialogOpen(false)}
        >
          <div
            className="tk-scrcpy-modal"
            role="dialog"
            aria-modal="true"
            aria-label={m.gameResolution}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tk-scrcpy-modal-head">
              <strong>{m.gameResolution}</strong>
              <button
                type="button"
                className="tk-btn tk-btn-sm"
                onClick={() => setSizeDialogOpen(false)}
                aria-label={m.close}
              >
                ✕
              </button>
            </div>
            <p className="tk-scrcpy-note">{m.gameResolutionHint}</p>
            <div className="tk-scrcpy-ref">
              {nativeLandscape && (
                <span>
                  {m.screenSizeCurrent}: {nativeLandscape.width}×
                  {nativeLandscape.height} ·{" "}
                  {ratioLabel(nativeLandscape.width, nativeLandscape.height)}
                </span>
              )}
              {monitorSize && (
                <span>
                  {m.computerScreen}: {ratioLabel(monitorSize.width, monitorSize.height)}{" "}
                  ({monitorSize.width}×{monitorSize.height})
                </span>
              )}
            </div>
            <div className="tk-scrcpy-modal-row">
              <label className="tk-scrcpy-quality">
                <span>{m.gameAspectRatio}</span>
                <select
                  value={resRatio}
                  onChange={(e) => {
                    const value = e.target.value;
                    setResRatio(value);
                    if (value === "native") {
                      setResTier(nearestTier(nativeLandscape, resTier));
                    } else if (value === "monitor") {
                      setResTier(nearestTier(monitorSize, resTier));
                    }
                  }}
                  aria-label={m.gameAspectRatio}
                >
                  {!advancedMode && (
                    <option value="original">{m.screenSizeOriginal}</option>
                  )}
                  <option value="native">
                    {m.ratioNative}
                    {nativeLandscape
                      ? ` ${ratioLabel(nativeLandscape.width, nativeLandscape.height)}`
                      : ""}
                  </option>
                  <option value="monitor">
                    {m.ratioMonitor}
                    {monitorSize
                      ? ` ${ratioLabel(monitorSize.width, monitorSize.height)}`
                      : ""}
                  </option>
                  {RATIO_OPTIONS.map((option) => (
                    <option key={option.key} value={option.key}>
                      {option.label}
                    </option>
                  ))}
                  <option value="custom">{m.screenSizeCustom}</option>
                </select>
              </label>
              {resRatio !== "custom" && (
                <label className="tk-scrcpy-quality">
                  <span>{m.gameResolutionTier}</span>
                  <select
                    value={resTier}
                    onChange={(e) => {
                      setResTier(Number(e.target.value));
                      if (resRatio === "original") setResRatio("native");
                    }}
                    aria-label={m.gameResolutionTier}
                  >
                    {RES_TIERS.map((tier) => (
                      <option key={tier} value={tier}>
                        {tier}p
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {advancedMode && (
                <label className="tk-scrcpy-quality">
                  <span>{m.gameDpiLabel}</span>
                  <input
                    type="number"
                    min={120}
                    max={640}
                    step={10}
                    value={gameDpi}
                    onChange={(e) => setGameDpi(Number(e.target.value))}
                    aria-label={m.gameDpiLabel}
                  />
                </label>
              )}
            </div>
            {resRatio === "custom" ? (
              <div className="tk-scrcpy-modal-row">
                <label className="tk-scrcpy-quality">
                  <span>{m.gameResolution}</span>
                  <input
                    type="number"
                    min={320}
                    max={3840}
                    step={10}
                    value={customWidth}
                    onChange={(e) => setCustomWidth(Number(e.target.value))}
                    aria-label={m.gameWidth}
                  />
                  <span aria-hidden="true">×</span>
                  <input
                    type="number"
                    min={240}
                    max={2160}
                    step={10}
                    value={customHeight}
                    onChange={(e) => setCustomHeight(Number(e.target.value))}
                    aria-label={m.gameHeight}
                  />
                </label>
              </div>
            ) : (
              resDims && (
                <div className="tk-scrcpy-modal-result">
                  {resDims.width}×{resDims.height}
                </div>
              )
            )}
            {storedOverride && status !== "starting" && status !== "running" && (
              <div className="tk-scrcpy-modal-row">
                <button
                  type="button"
                  className="tk-btn tk-btn-sm"
                  onClick={() => restoreStoredSize("recorded")}
                  title={m.screenSizeRestoreHint}
                >
                  {m.screenSizeRestore}
                </button>
                <button
                  type="button"
                  className="tk-btn tk-btn-sm"
                  onClick={() => restoreStoredSize("reset")}
                  title={m.screenSizeResetHint}
                >
                  {m.screenSizeReset}
                </button>
              </div>
            )}
            <div className="tk-scrcpy-modal-foot">
              <button
                type="button"
                className="tk-btn tk-btn-primary tk-btn-sm"
                onClick={() => setSizeDialogOpen(false)}
              >
                {m.done}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}


const ICON: Record<
  "pip" | "fill" | "fullscreen" | "screen" | "back" | "home" | "recents" | "rotate" | "sound" | "mute" | "keyboard",
  ReactNode
> = {
  pip: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.5" y="4" width="15" height="12" rx="2" />
      <rect x="10.5" y="10" width="5" height="3.5" rx="1" fill="currentColor" stroke="none" />
    </svg>
  ),
  fill: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3v5H3M12 3v5h5M8 17v-5H3M12 17v-5h5" />
    </svg>
  ),
  fullscreen: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5" />
    </svg>
  ),
  screen: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="2.5" width="10" height="15" rx="2" />
      <path d="M3.5 3.5l13 13" />
    </svg>
  ),
  back: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 4L5 10l6 6M5 10h11" />
    </svg>
  ),
  home: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10l7-6 7 6M5 9v7h4v-4h2v4h4V9" />
    </svg>
  ),
  recents: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="6" width="11" height="11" rx="1.5" />
      <path d="M6.5 6V4.5A1.5 1.5 0 018 3h7.5A1.5 1.5 0 0117 4.5V12a1.5 1.5 0 01-1.5 1.5H14" />
    </svg>
  ),
  rotate: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15.5 8A6 6 0 105 14" />
      <path d="M15.8 3.5V8h-4.5" />
    </svg>
  ),
  sound: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 8h3l4-3v10l-4-3H3z" />
      <path d="M13 7.5a3.5 3.5 0 010 5M15 5a6.5 6.5 0 010 10" />
    </svg>
  ),
  mute: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 8h3l4-3v10l-4-3H3z" />
      <path d="M13 7l4 6M17 7l-4 6" />
    </svg>
  ),
  keyboard: (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="16" height="10" rx="2" />
      <path d="M5 8h1M8 8h1M11 8h1M14 8h1M5 11h1M8 11h4M14 11h1" />
    </svg>
  ),
};

function IconBtn({
  label,
  title,
  onClick,
  active,
  disabled,
  children,
}: {
  label: string;
  title?: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={"tk-tool-icon" + (active ? " is-active" : "")}
      aria-label={label}
      title={title ?? label}
      aria-pressed={active === undefined ? undefined : active}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
