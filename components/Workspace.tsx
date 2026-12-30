"use client";

import { Fragment, useState, useCallback, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import {
  useAdbSession,
  useAdbState,
  useAdbSupported,
} from "@/lib/use-adb";
import { TopBar } from "@/components/TopBar";
import { LandingHero } from "@/components/LandingHero";
import { LauncherApp } from "@/components/LauncherApp";
import { DashApp } from "@/components/DashApp";
import { SettingsApp } from "@/components/SettingsApp";
import { ShellPanel, type ShellPanelHandle } from "@/components/ShellPanel";
import { useDesktopContextMenu } from "@/lib/use-desktop-context-menu";
import type { AdbSession } from "@/lib/adb-client";
import { loadDockAutoHide } from "@/lib/desktop-prefs";
import {
  REGISTERED_APPS, getApp,
  loadEnabled, loadOverrides,
  onPrefsChanged,
  type AppDefinition,
} from "@/lib/app-registry";
import { WindowChromeContext } from "@/lib/window-chrome";
import { useI18n } from "@/lib/i18n/provider";

interface AppOverrides { showInDock?: boolean; launchOnStartup?: boolean }

// ── Window state ─────────────────────────────────────────────────────────────

type WindowId = string;

interface WinState {
  id: WindowId;
  appId: string; // registry id (was AppType, now string)
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  minimized: boolean;
  maximized: boolean;
  _savedW?: number; _savedH?: number; _savedX?: number; _savedY?: number;
  // Shell-only: initial command to run on PTY start
  shellCmd?: string;
  // Editor-only: the file this window was opened to edit
  initialPath?: string;
}

const MIN_WIN_SIZE = { width: 320, height: 200 };
const WIN_OFFSET = 24;
const DEFAULT_WIN_SIZE = { width: 640, height: 420 };

// ── Workspace ────────────────────────────────────────────────────────────────

interface WorkspaceProps {
  buildVersion: string;
  buildGitHash: string;
  buildTimestamp: string;
}

export function Workspace({ buildVersion, buildGitHash, buildTimestamp }: WorkspaceProps) {
  const { t } = useI18n();
  const session = useAdbSession();

  // ── Enabled apps + per-app overrides (Settings → localStorage) ─────────
  // Workspace keeps a reactive copy of these settings so it can:
  //   • filter the Dock
  //   • close windows of apps that just got disabled
  //   • re-seed launchOnStartup windows
  // Writes happen in SettingsApp; this view re-reads via onPrefsChanged().
  const [enabledApps, setEnabledApps] = useState<Set<string>>(() =>
    typeof window === "undefined"
      ? new Set(REGISTERED_APPS.map((a) => a.id))
      : loadEnabled(REGISTERED_APPS)
  );
  const [appOverrides, setAppOverrides] = useState<AppOverrides>(() =>
    typeof window === "undefined" ? {} : loadOverrides()
  );
  const [dockAutoHide, setDockAutoHide] = useState<boolean>(() =>
    typeof window === "undefined" ? true : loadDockAutoHide()
  );
  const desktopAreaRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLElement | null>(null);
  const [dockCovered, setDockCovered] = useState(false);
  const [dockRevealed, setDockRevealed] = useState(false);

  useEffect(() => {
    return onPrefsChanged(() => {
      setDockAutoHide(loadDockAutoHide());
      const next = loadEnabled(REGISTERED_APPS);
      setEnabledApps((prev) => {
        // Close any windows of apps that just got disabled.
        const newlyDisabled = [...prev].filter((id) => !next.has(id));
        if (newlyDisabled.length > 0) {
          setWindows((wins) => {
            const m = new Map(wins);
            for (const [wid, w] of m) {
              if (newlyDisabled.includes(w.appId)) m.delete(wid);
            }
            return m;
          });
          setActiveApps((active) => {
            const s = new Set(active);
            for (const id of newlyDisabled) s.delete(id);
            return s;
          });
        }
        return next;
      });
      setAppOverrides(loadOverrides());
    });
  }, []);

  /** Effective showInDock: registry default overridden by user setting. */
  function isInDock(app: AppDefinition): boolean {
    if (appOverrides.showInDock !== undefined) return appOverrides.showInDock;
    return app.showInDock !== false;
  }
  function isOnStartup(app: AppDefinition): boolean {
    if (appOverrides.launchOnStartup !== undefined) return appOverrides.launchOnStartup;
    return app.launchOnStartup === true;
  }

  // ── Windows state ────────────────────────────────────────────────────────
  const [windows, setWindows] = useState<Map<WindowId, WinState>>(() => {
    const m = new Map<WindowId, WinState>();
    // Seed with apps that should launch on startup. Cascade offset by index.
    const startups = REGISTERED_APPS.filter(isOnStartup);
    startups.forEach((app, i) => {
      const id = `${app.id}-1`;
      const w = app.defaultSize ?? DEFAULT_WIN_SIZE;
      m.set(id, {
        id,
        appId: app.id,
        x: 30 + i * WIN_OFFSET,
        y: 30 + i * WIN_OFFSET,
        width: w.width,
        height: w.height,
        zIndex: i + 1,
        minimized: false,
        maximized: false,
      });
    });
    return m;
  });

  const idCounterRef = useRef<Record<string, number>>({});
  // Initialize counters to 1 for each registered app (seeded window already uses 1)
  useEffect(() => {
    REGISTERED_APPS.forEach((a) => {
      if (idCounterRef.current[a.id] === undefined) idCounterRef.current[a.id] = 1;
    });
  }, []);

  // Monotonic z-order counter. Kept in a ref (not React state) so
  // bringToFront() can compute the next value synchronously and update
  // windows with a pure updater — StrictMode no longer double-runs a
  // nested setWindows from inside a setTopZ updater.
  const topZRef = useRef(
    Math.max(1, REGISTERED_APPS.filter(isOnStartup).length),
  );

  // ── Overlay state (Apps / Search / Settings) ─────────────────────────
  // These three apps render as floating overlays above all windows rather
  // than as draggable windows with a title bar. Each is a single boolean:
  // when true, the overlay is visible; clicking an item inside the
  // overlay (e.g. a launcher tile) closes it and opens / focuses the
  // target app.

  const [launcherOpen, setLauncherOpen] = useState(false);
  const [dashOpen, setDashOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  /**
   * "Landing mode" is the in-between state where the user hasn't connected
   * yet and no app windows are open. In this mode the page behaves like a
   * regular web page — `document` scrolls naturally and the dock is hidden.
   * The moment the user connects a device or opens any window/overlay, we
   * flip into "desktop mode": `document.body` is locked at the viewport
   * height and the macOS-style chrome (dock, draggable windows, etc.) takes
   * over. This keeps the marketing page pleasant to read while preserving
   * the desktop metaphor once the user starts working.
   */
  const isLandingMode =
    session === null &&
    windows.size === 0 &&
    !launcherOpen &&
    !dashOpen &&
    !settingsOpen;

  // Mirror landing/desktop mode into <body>'s dataset so the CSS can decide
  // whether to lock `document` scrolling. Done via an effect (not a JSX
  // prop) so the rest of the page tree doesn't re-render on toggle.
  useEffect(() => {
    if (isLandingMode) {
      document.body.dataset.mode = "landing";
    } else {
      document.body.dataset.mode = "desktop";
    }
    return () => {
      // Reset on unmount so we don't leave the body class dangling if the
      // component is ever torn down (e.g. hot-reload during dev).
      delete document.body.dataset.mode;
    };
  }, [isLandingMode]);

  // Detect whether any visible window overlaps the Dock, so the Dock can
  // slide out of the way. Measure the Dock's resting rect from the desktop
  // area + its own size (not getBoundingClientRect): while hidden, its
  // transform moves it off-screen and measuring that would make it pop
  // right back. Windows are measured live so drag transforms count.
  const updateDockOverlap = useCallback(() => {
    const area = desktopAreaRef.current;
    const dock = dockRef.current;
    if (!area || !dock || !dockAutoHide || isLandingMode) {
      setDockCovered(false);
      return;
    }
    const width = dock.offsetWidth;
    const height = dock.offsetHeight;
    if (!width || !height) {
      setDockCovered(false);
      return;
    }
    const areaRect = area.getBoundingClientRect();
    const dockLeft = areaRect.left + areaRect.width / 2 - width / 2;
    const dockRight = dockLeft + width;
    const dockBottom = areaRect.bottom - 16; // matches .dock { bottom: 16px }
    const dockTop = dockBottom - height;
    let covered = false;
    for (const el of area.querySelectorAll<HTMLElement>(".desktop-window")) {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (
        rect.left < dockRight &&
        rect.right > dockLeft &&
        rect.top < dockBottom &&
        rect.bottom > dockTop
      ) {
        covered = true;
        break;
      }
    }
    setDockCovered((prev) => (prev === covered ? prev : covered));
  }, [dockAutoHide, isLandingMode]);

  const updateDockOverlapRef = useRef(updateDockOverlap);
  updateDockOverlapRef.current = updateDockOverlap;

  // While hidden, reveal the Dock again when the pointer reaches the bottom
  // edge of the desktop area (macOS auto-hide behaviour). Without this a
  // maximized window would cover the Dock and make it unreachable.
  useEffect(() => {
    if (!dockCovered) {
      setDockRevealed(false);
      return;
    }
    if (!dockAutoHide) {
      setDockRevealed(false);
      return;
    }
    const onMove = (e: MouseEvent) => {
      const area = desktopAreaRef.current;
      if (!area) return;
      const rect = area.getBoundingClientRect();
      const dockHeight = dockRef.current?.offsetHeight ?? 64;
      const nearBottom = e.clientY >= rect.bottom - 10;
      const inRevealZone = e.clientY >= rect.bottom - dockHeight - 24;
      setDockRevealed((was) => {
        if (!was) return nearBottom;
        return inRevealZone;
      });
    };
    document.addEventListener("mousemove", onMove);
    return () => document.removeEventListener("mousemove", onMove);
  }, [dockCovered, dockAutoHide]);

  useEffect(() => {
    updateDockOverlap();
    // Window opening animates scale from 0.96 over 150 ms; re-check after.
    const settle = setTimeout(updateDockOverlap, 180);
    window.addEventListener("resize", updateDockOverlap);
    const ro = new ResizeObserver(() => updateDockOverlap());
    if (dockRef.current) ro.observe(dockRef.current);
    if (desktopAreaRef.current) ro.observe(desktopAreaRef.current);
    return () => {
      clearTimeout(settle);
      window.removeEventListener("resize", updateDockOverlap);
      ro.disconnect();
    };
  }, [
    updateDockOverlap,
    windows,
    enabledApps,
    launcherOpen,
    dashOpen,
    settingsOpen,
  ]);

  // The browser's own right-click menu is suppressed in desktop mode —
  // each window provides its own menu instead.
  useDesktopContextMenu(!isLandingMode);

  /**
   * Open or focus one of the overlay apps. If the overlay is already
   * visible this is a no-op (the overlay manages its own dismissal). If
   * it's hidden, we show it and bring it to the front of the overlay
   * stack by closing the others — only one overlay is visible at a time.
   */
  const toggleOverlay = useCallback((id: "launcher" | "dash" | "settings") => {
    if (id === "launcher") {
      setLauncherOpen((v) => {
        const next = !v;
        if (next) { setDashOpen(false); setSettingsOpen(false); }
        return next;
      });
    } else if (id === "dash") {
      setDashOpen((v) => {
        const next = !v;
        if (next) { setLauncherOpen(false); setSettingsOpen(false); }
        return next;
      });
    } else {
      setSettingsOpen((v) => {
        const next = !v;
        if (next) { setLauncherOpen(false); setDashOpen(false); }
        return next;
      });
    }
  }, []);

  const closeOverlay = useCallback((id: "launcher" | "dash" | "settings") => {
    if (id === "launcher") setLauncherOpen(false);
    else if (id === "dash") setDashOpen(false);
    else setSettingsOpen(false);
  }, []);

  // Track which apps have at least one open window (for Dock dot indicator)
  const [activeApps, setActiveApps] = useState<Set<string>>(() => {
    const s = new Set<string>();
    REGISTERED_APPS.filter(isOnStartup).forEach((a) => s.add(a.id));
    return s;
  });

  // ── Helpers ──────────────────────────────────────────────────────────────

  function nextId(appId: string): WindowId {
    const cur = idCounterRef.current;
    cur[appId] = (cur[appId] ?? 0) + 1;
    return `${appId}-${cur[appId]}`;
  }

  // ── Window lifecycle ─────────────────────────────────────────────────────

  const openWindow = useCallback((
    appId: string,
    opts?: {
      shellCmd?: string;
      initialPath?: string;
      minimizeIfOpen?: boolean;
      autoMaximize?: boolean;
    },
  ) => {
    const app = getApp(appId);
    if (!app) return;
    if (!enabledApps.has(appId)) return;

    // Overlay apps (Apps / Search / Settings) don't use the windows map —
    // they're floating fullscreen / modal layers rendered above windows.
    if (app.isOverlay) {
      toggleOverlay(appId as "launcher" | "dash" | "settings");
      return;
    }

    // Single-window apps: focus the existing window instead of opening a new one.
    if (app.allowMultipleWindows === false) {
      const existing = [...windows.entries()].find(([, w]) => w.appId === appId);
      if (existing) {
        // When invoked from the launcher (minimizeIfOpen), minimize the
        // existing window instead of bringing it forward. The launcher
        // contract is "click an already-running app → minimize it".
        if (opts?.minimizeIfOpen) {
          setWindows((prev) => {
            const next = new Map(prev);
            next.set(existing[0], { ...existing[1], minimized: true });
            return next;
          });
          return;
        }
        setWindows((prev) => {
          const next = new Map(prev);
          const w = { ...existing[1], minimized: false };
          next.set(existing[0], w);
          return next;
        });
        bringToFrontRef.current?.(existing[0]);
        // If the caller asked to auto-maximize an existing single-window
        // app (e.g. re-connect path), honour it — flip maximized on.
        if (opts?.autoMaximize) {
          setWindows((prev) => {
            const win = prev.get(existing[0]);
            if (!win || win.maximized) return prev;
            return new Map(prev).set(existing[0], {
              ...win,
              maximized: true,
              _savedW: win.width,
              _savedH: win.height,
              _savedX: win.x,
              _savedY: win.y,
            });
          });
        }
        return;
      }
    }

    setActiveApps((prev) => new Set(prev).add(appId));

    // Compute the new id and target zIndex OUTSIDE the state updaters.
    // React 18 StrictMode runs updater functions twice in development
    // to surface impure updates; doing `nextId(appId)` (which mutates
    // idCounterRef) and `setWindows(...)` (which schedules a render)
    // inside the setTopZ updater used to create two windows for one
    // logical "open". Hoisting side effects out makes the updaters
    // pure so StrictMode's re-run is idempotent.
    const newId = nextId(appId);
    const zIndex = ++topZRef.current;
    setWindows((prev) => {
      if (prev.has(newId)) return prev;
      const count = prev.size;
      const def = app.defaultSize ?? DEFAULT_WIN_SIZE;
      // autoMaximize: open the window already in maximized state so
      // its content flows under the topbar (macOS merge). We save the
      // user-requested geometry so "Restore" puts the window back at
      // its natural position. The flag is consumed inside this single
      // setWindows call so it never leaks to subsequent windows.
      const wantsMaximize = opts?.autoMaximize === true;
      const w: WinState = wantsMaximize
        ? {
            id: newId,
            appId,
            x: 0,
            y: 0,
            width: 100,
            height: 100,
            zIndex,
            minimized: false,
            maximized: true,
            _savedW: def.width,
            _savedH: def.height,
            _savedX: 30 + (count % 6) * WIN_OFFSET,
            _savedY: 30 + (count % 6) * WIN_OFFSET,
            shellCmd: opts?.shellCmd,
            initialPath: opts?.initialPath,
          }
        : {
            id: newId,
            appId,
            x: 30 + (count % 6) * WIN_OFFSET,
            y: 30 + (count % 6) * WIN_OFFSET,
            width: def.width,
            height: def.height,
            zIndex,
            minimized: false,
            maximized: false,
            shellCmd: opts?.shellCmd,
            initialPath: opts?.initialPath,
          };
      return new Map(prev).set(newId, w);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabledApps, windows]);

  /**
   * Auto-open a Terminal whenever a fresh ADB session arrives.
   *
   * Opens at its normal floating size (not maximized): a maximized terminal
   * covers the Dock, and the Dock is the primary way to reach other apps.
   * Minimized/covered windows can be brought back from the Dock instead.
   *
   * Edge cases:
   *  • User explicitly disabled the shell app in Settings — respected
   *    by `openWindow` (it returns early if the app id isn't in
   *    `enabledApps`).
   *  • User is mid-disconnect and the session object momentarily lingers
   *    before clearing — we use a ref to compare against the last seen
   *    session so the rising edge only fires on real connect events.
   */
  const lastSessionRef = useRef<typeof session>(null);
  useEffect(() => {
    const prev = lastSessionRef.current;
    lastSessionRef.current = session;
    // Fire only on the rising edge: null → non-null.
    if (prev === null && session !== null) {
      openWindow("shell");
    }
  }, [session, openWindow]);

  // bringToFront needs to be referenced inside openWindow. We use a ref
  // so we can update it without making openWindow's deps circular.
  const bringToFrontRef = useRef<((id: WindowId) => void) | null>(null);

  const closeWindow = useCallback((id: WindowId) => {
    setWindows((prev) => {
      const next = new Map(prev);
      const win = next.get(id);
      next.delete(id);
      if (win && ![...next.values()].some((w) => w.appId === win.appId)) {
        setActiveApps((active) => {
          const next2 = new Set(active);
          next2.delete(win.appId);
          return next2;
        });
      }
      return next;
    });
  }, []);

  const toggleMinimize = useCallback((id: WindowId) => {
    setWindows((prev) => {
      const win = prev.get(id);
      if (!win) return prev;
      return new Map(prev).set(id, { ...win, minimized: !win.minimized });
    });
  }, []);

  const toggleMaximizeWithSave = useCallback((id: WindowId) => {
    setWindows((prev) => {
      const win = prev.get(id);
      if (!win) return prev;
      if (win.maximized) {
        const w: WinState = {
          ...win,
          maximized: false,
          x: win._savedX ?? win.x,
          y: win._savedY ?? win.y,
          width: win._savedW ?? win.width,
          height: win._savedH ?? win.height,
        };
        return new Map(prev).set(id, w);
      } else {
        const w: WinState = {
          ...win,
          maximized: true,
          _savedW: win.width,
          _savedH: win.height,
          _savedX: win.x,
          _savedY: win.y,
          x: 0, y: 0,
          width: 100, height: 100,
        };
        return new Map(prev).set(id, w);
      }
    });
  }, []);

  const bringToFront = useCallback((id: WindowId) => {
    const zIndex = ++topZRef.current;
    setWindows((prev) => {
      const win = prev.get(id);
      if (!win) return prev;
      return new Map(prev).set(id, {
        ...win,
        minimized: false,
        zIndex,
      });
    });
  }, []);
  bringToFrontRef.current = bringToFront;

  /** Focus the top-most window of an app (or the top-most minimized one). */
  const focusAppWindow = useCallback(
    (appId: string): boolean => {
      const list = [...windows.entries()].filter(([, w]) => w.appId === appId);
      if (list.length === 0) return false;
      const visible = list.filter(([, w]) => !w.minimized);
      const pool = visible.length > 0 ? visible : list;
      const target = pool.reduce((best, cur) =>
        cur[1].zIndex > best[1].zIndex ? cur : best,
      );
      bringToFront(target[0]);
      return true;
    },
    [windows, bringToFront],
  );

  const minimizeAppWindows = useCallback((appId: string) => {
    setWindows((prev) => {
      let changed = false;
      const next = new Map(prev);
      for (const [id, w] of next) {
        if (w.appId === appId && !w.minimized) {
          next.set(id, { ...w, minimized: true });
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const restoreAppWindows = useCallback(
    (appId: string) => {
      const minimized = [...windows.entries()].filter(
        ([, w]) => w.appId === appId && w.minimized,
      );
      if (minimized.length === 0) {
        focusAppWindow(appId);
        return;
      }
      const target = minimized.reduce((best, cur) =>
        cur[1].zIndex > best[1].zIndex ? cur : best,
      )[0];
      const zIndex = ++topZRef.current;
      setWindows((prev) => {
        const next = new Map(prev);
        for (const [id, w] of next) {
          if (w.appId === appId && w.minimized) {
            next.set(id, {
              ...w,
              minimized: false,
              ...(id === target ? { zIndex } : {}),
            });
          }
        }
        return next;
      });
    },
    [windows, focusAppWindow],
  );

  const closeAppWindows = useCallback((appId: string) => {
    setWindows((prev) => {
      const next = new Map(prev);
      let changed = false;
      for (const [id, w] of next) {
        if (w.appId === appId) {
          next.delete(id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    setActiveApps((prev) => {
      if (!prev.has(appId)) return prev;
      const next = new Set(prev);
      next.delete(appId);
      return next;
    });
  }, []);

  // ── Drag state ───────────────────────────────────────────────────────────

  const [drag, setDrag] = useState<{
    id: WindowId; startX: number; startY: number;
    startWinX: number; startWinY: number;
  } | null>(null);

  /**
   * While dragging we move the window with a CSS transform on the element
   * instead of updating its `x`/`y` in state on every mousemove. Updating
   * state re-renders Workspace and every window's panel on each mouse
   * event; with two terminals mounted that is enough React work to make
   * the drag stutter. The final position is committed once on mouseup.
   */
  const dragElRef = useRef<HTMLDivElement | null>(null);
  const dragDeltaRef = useRef({ dx: 0, dy: 0 });

  const [resize, setResize] = useState<{
    id: WindowId; startX: number; startY: number;
    startW: number; startH: number;
    startWinX: number; startWinY: number;
  } | null>(null);

  useEffect(() => {
    if (!drag && !resize) return;

    const onMove = (e: MouseEvent) => {
      if (drag) {
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;
        dragDeltaRef.current = { dx, dy };
        const el = dragElRef.current;
        if (el) el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
        // Dragging only updates a CSS transform (no React state), so
        // re-check Dock overlap here rather than waiting for mouseup.
        updateDockOverlapRef.current();
      }
      if (resize) {
        const dx = e.clientX - resize.startX;
        const dy = e.clientY - resize.startY;
        setWindows((prev) => {
          const win = prev.get(resize.id);
          if (!win) return prev;
          return new Map(prev).set(resize.id, {
            ...win,
            width: Math.max(MIN_WIN_SIZE.width, resize.startW + dx),
            height: Math.max(MIN_WIN_SIZE.height, resize.startH + dy),
            x: resize.startWinX,
            y: resize.startWinY,
          });
        });
      }
    };

    const onUp = () => {
      if (drag) {
        const { dx, dy } = dragDeltaRef.current;
        if (dx !== 0 || dy !== 0) {
          setWindows((prev) => {
            const win = prev.get(drag.id);
            if (!win) return prev;
            return new Map(prev).set(drag.id, {
              ...win,
              x: drag.startWinX + dx,
              y: drag.startWinY + dy,
            });
          });
        }
      }
      setDrag(null);
      setResize(null);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [drag, resize]);

  /**
   * The drag transform has to come off after React has committed the new
   * top/left, not before — otherwise the window flashes back to its old
   * position for a frame. A layout effect runs between DOM mutation and
   * paint, which is exactly the gap we need.
   */
  useLayoutEffect(() => {
    if (drag || resize) return;
    const el = dragElRef.current;
    if (el) {
      el.style.transform = "";
      dragElRef.current = null;
    }
  }, [drag, resize]);

  // ── Shell initial command state ──────────────────────────────────────────

  const [shellInitialCmd, setShellInitialCmd] = useState<string | null>(null);

  // Refs to live ShellPanel instances, keyed by window id. Used so
  // `openShellWindow` (below) can call `runCommand` after the new
  // window mounts and the PTY has actually started.
  const shellHandlesRef = useRef<Map<WindowId, ShellPanelHandle>>(new Map());

  const openShellWindow = useCallback((cwd?: string, command?: string) => {
    if (cwd) {
      const cmd = command ? `cd "${cwd}" && ${command}` : `cd "${cwd}" && pwd`;
      setShellInitialCmd(cmd);
      openWindow("shell", { shellCmd: cmd });
    } else {
      openWindow("shell");
    }
  }, [openWindow]);

  /**
   * Re-inject the pending initial command into a freshly-mounted shell
   * window. Called by DesktopWindow once the ShellPanel reports its
   * imperative handle (so the PTY writer is ready).
   */
  const registerShellHandle = useCallback((id: WindowId, handle: ShellPanelHandle | null) => {
    if (handle) {
      shellHandlesRef.current.set(id, handle);
      // If this window was opened with a pending initial command, run it
      // now — the first PTY handshake is complete by the time the handle
      // is exposed. `shellInitialCmd` is read once and cleared so a
      // future window (opened with no command) doesn't get a stale one.
      const pending = shellInitialCmd;
      if (pending && windows.get(id)?.shellCmd === pending) {
        handle.runCommand(pending);
        setShellInitialCmd(null);
      } else {
        handle.focus();
      }
    } else {
      shellHandlesRef.current.delete(id);
    }
  }, [shellInitialCmd, windows]);

  // ── Keyboard shortcuts ───────────────────────────────────────────────────
  //
  // Cmd+K / Ctrl+K → open the Search app (Dash). Re-focuses if already open
  // since Dash is `allowMultipleWindows: false`.

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ignore when typing in an input/textarea/contenteditable — otherwise
      // every keystroke in the terminal or file input would summon Dash.
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" ||
          target.isContentEditable
        ) return;
      }
      // Cmd+K on macOS, Ctrl+K elsewhere.
      const isMod = e.metaKey || e.ctrlKey;
      if (isMod && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        openWindow("dash");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openWindow]);

  // ── Derived state for render ─────────────────────────────────────────────

  const enabledAppsList = REGISTERED_APPS.filter((a) => enabledApps.has(a.id));
  const dockAppsList = enabledAppsList.filter(isInDock);

  const topWinId = (() => {
    let top = 0;
    let topId: WindowId | null = null;
    windows.forEach((w, id) => {
      if (!w.minimized && w.zIndex >= top) {
        top = w.zIndex;
        topId = id;
      }
    });
    return topId;
  })();
  const topWin = topWinId ? windows.get(topWinId) : null;

  return (
    <div className="app-shell">
      {/* ── Top menu bar (macOS-style) ─────────────────────────────── */}
      <TopBar
        focusedTitle={topWin ? getApp(topWin.appId)?.title : undefined}
        focusedIcon={topWin ? getApp(topWin.appId)?.icon : undefined}
        // When the focused window is maximized we mirror its titlebar's
        // three control buttons (min / max / close) into the topbar so
        // the window's own titlebar can disappear and the window content
        // flows directly under the global topbar. The button group is
        // rendered only when there's a focused window — without one,
        // there's nothing to control.
        windowControls={
          topWin
            ? {
                isMaximized: topWin.maximized,
                onMinimize: () => toggleMinimize(topWin.id),
                onMaximize: () => toggleMaximizeWithSave(topWin.id),
                onClose: () => closeWindow(topWin.id),
                onToggleSidebar:
                  topWin.appId === "shell"
                    ? () => shellHandlesRef.current.get(topWin.id)?.toggleSidebar()
                    : undefined,
                onOpenColorScheme:
                  topWin.appId === "shell"
                    ? () => shellHandlesRef.current.get(topWin.id)?.openColorSchemePicker()
                    : undefined,
              }
            : undefined
        }
        buildVersion={buildVersion}
        buildGitHash={buildGitHash}
        onOpenApps={() => setLauncherOpen(true)}
        onOpenSearch={() => setDashOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* ── Desktop area ────────────────────────────────────────────── */}
      <div className="desktop-area" ref={desktopAreaRef}>
        {/* LandingHero is shown only in true landing mode — i.e. before
            the user has connected a device AND no app windows are open
            AND no overlay is active. Once connected, even with zero
            windows open, the user is in "desktop mode" and sees the
            dock against a clean desktop rather than the marketing
            page. The `isLandingMode` derivation already factors in
            `session === null`, so we just reuse it. */}
        {isLandingMode && <LandingHero />}

        <div className="windows-layer">
          {[...windows.values()].map((win) => {
            const def = getApp(win.appId);
            if (!def) return null; // app was unregistered — skip
            const isTop = topWinId === win.id;
            const isDragging = drag?.id === win.id;
            const isResizing = resize?.id === win.id;
            const Panel = def.Component;

            return (
              <DesktopWindow
                key={win.id}
                win={win}
                def={def}
                Panel={Panel}
                session={session}
                focused={isTop}
                dragging={isDragging}
                resizing={isResizing}
                onFocus={() => bringToFront(win.id)}
                onClose={() => closeWindow(win.id)}
                onMinimize={() => toggleMinimize(win.id)}
                onMaximize={() => toggleMaximizeWithSave(win.id)}
                onTitlebarMouseDown={(e) => {
                  if (win.maximized) return;
                  e.preventDefault();
                  bringToFront(win.id);
                  dragElRef.current = e.currentTarget.closest(
                    ".desktop-window",
                  ) as HTMLDivElement | null;
                  dragDeltaRef.current = { dx: 0, dy: 0 };
                  setDrag({
                    id: win.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    startWinX: win.x,
                    startWinY: win.y,
                  });
                }}
                onResizeMouseDown={(e) => {
                  if (win.maximized) return;
                  e.preventDefault();
                  e.stopPropagation();
                  bringToFront(win.id);
                  setResize({
                    id: win.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    startW: win.width,
                    startH: win.height,
                    startWinX: win.x,
                    startWinY: win.y,
                  });
                }}
                shellInitialCmd={shellInitialCmd}
                onShellOpen={openShellWindow}
                onLaunchApp={openWindow}
                onShellHandle={(handle) => registerShellHandle(win.id, handle)}
              />
            );
          })}
        </div>

        {/* ── Overlays (Apps / Search / Settings) ────────────────────────
            Rendered above all windows. launcher = fullscreen, dash +
            settings = centered modals. They each get a "minimize on
            outside click" or "click tile to open" handler. */}
        {launcherOpen && (
          <LauncherOverlay
            onClose={() => setLauncherOpen(false)}
            onLaunch={(id) => {
              // Hide the launcher and open the target app. minimizeIfOpen
              // ensures that clicking an already-running app minimizes
              // its window instead of bringing it back to focus.
              setLauncherOpen(false);
              openWindow(id, { minimizeIfOpen: true });
            }}
          />
        )}
        {dashOpen && (
          <DashOverlay
            onClose={() => setDashOpen(false)}
            onLaunch={(id) => {
              setDashOpen(false);
              openWindow(id);
            }}
          />
        )}
        {settingsOpen && (
          <SettingsOverlay onClose={() => setSettingsOpen(false)} />
        )}

        {/* ── Dock (anchored to bottom of desktop area, above content) ─
            Hidden in landing mode — the marketing page doesn't need it and
            the user should be reading top-to-bottom without chrome in the
            way. As soon as a device is connected or any window/overlay is
            open, the dock fades in. */}
        {!isLandingMode && (
        <nav
          ref={dockRef}
          className={[
            "dock",
            dockCovered ? "dock-covered" : "",
            dockCovered && dockRevealed ? "dock-revealed" : "",
          ].filter(Boolean).join(" ")}
          role="navigation"
          aria-label={t("Applications")}
          aria-hidden={(dockCovered && !dockRevealed) || undefined}
        >
        {dockAppsList.map((app, i) => {
          // For overlay apps (Apps / Search / Settings), "active" means
          // the overlay is currently visible. For regular apps it means
          // a window is open. Either way, the dot on the dock icon tells
          // the user the app is "running".
          const isActive = app.isOverlay
            ? (app.id === "launcher" ? launcherOpen
              : app.id === "dash" ? dashOpen
              : settingsOpen)
            : activeApps.has(app.id);
          const isTopApp = topWin?.appId === app.id;
          // Visual separator between the system navigation trio
          // (Apps / Search) and the user-facing apps below. macOS
          // uses a faint vertical line in the dock for the same
          // visual grouping.
          const prevApp = dockAppsList[i - 1];
          const showSep =
            prevApp &&
            prevApp.alwaysEnabled === true &&
            app.alwaysEnabled !== true;

          const appWindows = [...windows.entries()].filter(
            ([, w]) => w.appId === app.id,
          );
          const visibleWindows = appWindows.filter(([, w]) => !w.minimized);
          const minimizedWindows = appWindows.filter(([, w]) => w.minimized);
          const topVisible = visibleWindows.length
            ? visibleWindows.reduce((best, cur) =>
                cur[1].zIndex > best[1].zIndex ? cur : best,
              )
            : null;
          const menuItems: DockMenuItem[] = [];
          if (app.isOverlay) {
            menuItems.push({
              label: isActive ? t("Close") : t("Open"),
              onSelect: () =>
                toggleOverlay(app.id as "launcher" | "dash" | "settings"),
            });
          } else if (appWindows.length === 0) {
            menuItems.push({
              label: t("Open"),
              onSelect: () => openWindow(app.id),
            });
          } else {
            menuItems.push({
              label: t("Bring to Front"),
              onSelect: () => focusAppWindow(app.id),
            });
            if (app.allowMultipleWindows !== false) {
              menuItems.push({
                label: t("🪟 New Window"),
                onSelect: () => openWindow(app.id),
              });
            }
            if (visibleWindows.length > 0) {
              menuItems.push({
                label: t("Minimize"),
                onSelect: () => minimizeAppWindows(app.id),
              });
            }
            if (minimizedWindows.length > 0) {
              menuItems.push({
                label: t("Show"),
                onSelect: () => restoreAppWindows(app.id),
              });
            }
            if (topVisible) {
              const [topId, topWinState] = topVisible;
              menuItems.push({
                label: topWinState.maximized ? t("Restore") : t("Maximize"),
                onSelect: () => {
                  bringToFront(topId);
                  toggleMaximizeWithSave(topId);
                },
              });
            }
            menuItems.push({
              label:
                appWindows.length > 1
                  ? t("Close All Windows")
                  : t("Close window"),
              danger: true,
              separatorBefore: true,
              onSelect: () => closeAppWindows(app.id),
            });
          }

          return (
            <Fragment key={app.id}>
              {showSep && <span className="dock-sep" aria-hidden="true" />}
              <DockItem
                key={app.id}
                app={app}
                active={isActive}
                focused={isTopApp}
                menuItems={menuItems}
                onClick={() => {
                  if (app.isOverlay) {
                    // Overlay apps toggle their floating layer.
                    toggleOverlay(app.id as "launcher" | "dash" | "settings");
                    return;
                  }
                  if (!focusAppWindow(app.id)) openWindow(app.id);
                }}
              />
            </Fragment>
          );
        })}
      </nav>
        )}
      </div>
    </div>
  );
}

// ── DesktopWindow ─────────────────────────────────────────────────────────────

interface DesktopWindowProps {
  win: WinState;
  def: AppDefinition;
  Panel: AppDefinition["Component"];
  focused: boolean;
  dragging: boolean;
  resizing: boolean;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onMaximize: () => void;
  onTitlebarMouseDown: (e: React.MouseEvent) => void;
  onResizeMouseDown: (e: React.MouseEvent) => void;
  session: ReturnType<typeof useAdbSession>;
  shellInitialCmd?: string | null;
  onShellOpen?: (cwd?: string, command?: string) => void;
  onLaunchApp?: (appId: string) => void;
  /**
   * Called once with the live ShellPanel handle when this window is a
   * shell and once more with `null` on unmount. Non-shell windows never
   * call this. Lets Workspace inject a pending initial command into the
   * PTY after the handshake completes.
   */
  onShellHandle?: (handle: ShellPanelHandle | null) => void;
}

function DesktopWindow({
  win, def, Panel, focused, dragging, resizing,
  onFocus, onClose, onMinimize, onMaximize,
  onTitlebarMouseDown, onResizeMouseDown, session,
  shellInitialCmd, onShellOpen, onLaunchApp, onShellHandle,
}: DesktopWindowProps) {
  const { t } = useI18n();
  const shellRef = useRef<ShellPanelHandle | null>(null);
  // Apps that don't need an ADB session (Launcher / Dash / Settings) render
  // even before a device is connected. Everything else gates on session.
  if (def.requiresSession !== false && !session) return null;

  // From here on, every panel receives `session` in its prop types — even
  // apps that don't need ADB. For those we pass a sentinel object; the
  // panel must ignore it (Launcher / Dash / Settings do).
  const safeSession: ReturnType<typeof useAdbSession> = session ?? ({} as ReturnType<typeof useAdbSession>);

  const isMaximized = win.maximized;

  const style: React.CSSProperties = isMaximized
    ? { top: 0, left: 0, width: "100%", height: "100%", zIndex: win.zIndex }
    : { top: win.y, left: win.x, width: win.width, height: win.height, zIndex: win.zIndex };
  if (win.minimized) {
    // Keep the panel mounted while minimized so live sessions (screen
    // mirroring, shell PTY, logcat) survive and resume without a reconnect.
    // `visibility: hidden` (rather than display: none) keeps the canvas
    // box measurable so decoder/chart resize observers do not collapse.
    style.visibility = "hidden";
    style.pointerEvents = "none";
  }

  // The Shell panel is the only app that uses forwardRef +
  // useImperativeHandle — Workspace needs to call runCommand() once the
  // PTY is ready (so commands from File Manager's "Open shell here" or
  // the sidebar don't race the first handshake). We branch here on
  // the app id rather than passing the ref via the generic Panel
  // component, because every other registered app ignores refs.
  //
  // Tech debt note: the "right" registry-native fix is to lift the
  // imperative-handle contract into AppDefinition (e.g. a
  // `imperativeHandle?: boolean` flag plus an `AppProps.ref` field), so
  // DesktopWindow can render all apps through the same branch. Skipped
  // here to keep this commit small — any new component that wants
  // ref-forwarding will need the same wrapper until the registry grows
  // that flag.
  const isShell = win.appId === "shell";

  const panelNode = isShell ? (
    <ShellPanel
      ref={(h) => {
        shellRef.current = h;
        onShellHandle?.(h);
      }}
      session={safeSession as AdbSession}
      initialCommand={shellInitialCmd ?? win.shellCmd ?? undefined}
    />
  ) : (
    <Panel
      session={safeSession as never}
      onOpenShell={onShellOpen ? (cwd) => onShellOpen(cwd) : undefined}
      onLaunchApp={onLaunchApp}
      initialPath={win.initialPath}
    />
  );

  // Capture phase on purpose: xterm.js swallows mousedown inside the
  // terminal, so a bubble-phase handler never sees the click and the old
  // window keeps focus. Capture runs before any child can stop propagation.
  return (
    <div
      className={[
        "desktop-window",
        focused ? "focused" : "",
        dragging ? "dragging" : "",
        resizing ? "resizing" : "",
        isMaximized ? "maximized" : "",
      ].join(" ")}
      style={style}
      onMouseDownCapture={onFocus}
    >
      <div
        className="window-titlebar"
        onMouseDown={onTitlebarMouseDown}
        onDoubleClick={onMaximize}
      >
        <span className="window-title-icon">{def.icon}</span>
        <span className="window-title-text">{t(def.title)}</span>
        <div
          className="window-titlebar-actions"
          id={`window-titlebar-actions-${win.id}`}
        />
        {isShell && (
          <button
            type="button"
            className="window-title-action"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              shellRef.current?.toggleSidebar();
            }}
            title={t("Toggle sidebar")}
            aria-label={t("Toggle sidebar")}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
              <path d="M9 4v16" fill="none" stroke="currentColor" strokeWidth="1.7" />
            </svg>
          </button>
        )}
        {isShell && (
          <button
            type="button"
            className="window-title-action"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              shellRef.current?.openAiDialog();
            }}
            title={t("AI command (⌘/Ctrl+Shift+K)")}
            aria-label={t("AI command")}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3.5 13.8 8l4.5 1.8-4.5 1.8L12 16l-1.8-4.4L5.7 9.8 10.2 8 12 3.5Z" />
              <path d="M18.5 14.5 19.4 17l2.5.9-2.5.9-.9 2.5-.9-2.5-2.5-.9 2.5-.9.9-2.5Z" />
            </svg>
          </button>
        )}
        {isShell && (
          <button
            type="button"
            className="window-title-action"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              shellRef.current?.openColorSchemePicker();
            }}
            title={t("Color Scheme")}
            aria-label={t("Color Scheme")}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M12 3a9 9 0 1 0 0 18c1.15 0 1.8-.95 1.8-1.85 0-.5-.2-.9-.5-1.25-.3-.33-.5-.72-.5-1.2 0-1 .82-1.8 1.8-1.8H16a5 5 0 0 0 5-5c0-4.1-4-6.9-9-6.9Z" />
              <circle cx="7.5" cy="11.5" r="1" fill="currentColor" stroke="none" />
              <circle cx="10" cy="7.5" r="1" fill="currentColor" stroke="none" />
              <circle cx="14.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
              <circle cx="17" cy="11" r="1" fill="currentColor" stroke="none" />
            </svg>
          </button>
        )}
        <div className="window-controls">
          <button
            className="window-ctrl window-ctrl-minimize"
            onClick={(e) => { e.stopPropagation(); onMinimize(); }}
            title={t("Minimize")}
            aria-label={t("Minimize window")}
          >
            <svg width="10" height="1" viewBox="0 0 10 1"><rect width="10" height="1" fill="currentColor"/></svg>
          </button>
          <button
            className="window-ctrl window-ctrl-maximize"
            onClick={(e) => { e.stopPropagation(); onMaximize(); }}
            title={(isMaximized ? t("Restore") : t("Maximize"))}
            aria-label={(isMaximized ? t("Restore window") : t("Maximize window"))}
          >
            {isMaximized
              ? <svg width="10" height="10" viewBox="0 0 10 10"><rect x="2" y="0" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="1"/><rect x="0" y="2" width="8" height="8" fill="var(--bg-elev)" stroke="currentColor" strokeWidth="1"/></svg>
              : <svg width="10" height="10" viewBox="0 0 10 10"><rect width="10" height="10" fill="none" stroke="currentColor" strokeWidth="1"/></svg>
            }
          </button>
          <button
            className="window-ctrl window-ctrl-close"
            onClick={(e) => { e.stopPropagation(); onClose(); }}
            title={t("Close")}
            aria-label={t("Close window")}
          >
            <svg width="10" height="10" viewBox="0 0 10 10">
              <line x1="0" y1="0" x2="10" y2="10" stroke="currentColor" strokeWidth="1.2"/>
              <line x1="10" y1="0" x2="0" y2="10" stroke="currentColor" strokeWidth="1.2"/>
            </svg>
          </button>
        </div>
      </div>

      <div className="window-content">
        <WindowChromeContext.Provider
          value={{ windowId: win.id, focused, maximized: isMaximized }}
        >
          {panelNode}
        </WindowChromeContext.Provider>
      </div>

      {!isMaximized && (
        <div
          className="window-resize-handle"
          onMouseDown={onResizeMouseDown}
          title={t("Drag to resize")}
          aria-label={t("Resize window")}
        />
      )}
    </div>
  );
}

// ── Dock item ────────────────────────────────────────────────────────────────

interface DockMenuItem {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  separatorBefore?: boolean;
}

interface DockItemProps {
  app: AppDefinition;
  active: boolean;
  focused: boolean;
  menuItems: DockMenuItem[];
  onClick: () => void;
}

function DockItem({ app, active, focused, menuItems, onClick }: DockItemProps) {
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ x: 0, y: 0 });
  const menuRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (wrapRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handler);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", handler);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  function handleContextMenu(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const rect = btnRef.current?.getBoundingClientRect();
    // Keep the menu inside the viewport: open above the dock icon, but
    // nudge it left when the icon is close to the right edge.
    const menuWidth = 190;
    const x = Math.min(
      Math.max(8, rect ? rect.left : e.clientX),
      Math.max(8, window.innerWidth - menuWidth - 8),
    );
    setMenuPos({ x, y: rect ? rect.top - 8 : e.clientY - 48 });
    setMenuOpen(true);
  }

  return (
    <div className="dock-item-wrap" ref={wrapRef}>
      <button
        className={[
          "dock-item",
          active ? "active" : "",
          focused ? "focused" : "",
        ].join(" ")}
        ref={btnRef}
        onClick={onClick}
        onContextMenu={handleContextMenu}
        title={`${t(app.title)}\n${t("Right-click for options")}`}
        aria-label={`${t("Open")} ${t(app.title)}`}
      >
        <span className="dock-icon">{app.icon}</span>
        {active && <span className="dock-dot" />}
      </button>

      {/* Portalled to <body>: .dock has a transform, which would otherwise
          make a position:fixed child anchor to the dock instead of the
          viewport and land the menu off-screen. */}
      {menuOpen && createPortal(
        <div
          ref={menuRef}
          className="dock-ctx-menu"
          style={{ left: menuPos.x, top: menuPos.y }}
          role="menu"
        >
          {menuItems.map((item, i) => (
            <Fragment key={`${item.label}-${i}`}>
              {item.separatorBefore && (
                <div className="dock-ctx-sep" role="separator" />
              )}
              <button
                type="button"
                className={`dock-ctx-item${item.danger ? " dock-ctx-item-danger" : ""}`}
                onClick={() => {
                  setMenuOpen(false);
                  item.onSelect();
                }}
                role="menuitem"
              >
                {item.label}
              </button>
            </Fragment>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}

// ── Overlay apps (Apps / Search / Settings) ────────────────────────────────
//
// These three apps render as floating overlays above all windows rather
// than as regular draggable windows. Each overlay is independent of the
// `windows` map and renders inside `.desktop-area` so it stays clear of
// the sidebar and dock.

interface LauncherOverlayProps {
  onClose: () => void;
  onLaunch: (appId: string) => void;
}

function LauncherOverlay({ onClose, onLaunch }: LauncherOverlayProps) {
  // Esc closes the overlay.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Click on the dim background (but not on the launcher itself) closes.
  return (
    <div className="overlay overlay-fullscreen" onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}>
      <LauncherApp onLaunchApp={onLaunch} />
    </div>
  );
}

interface DashOverlayProps {
  onClose: () => void;
  onLaunch: (appId: string) => void;
}

function DashOverlay({ onClose, onLaunch }: DashOverlayProps) {
  // Esc closes the overlay (Dash handles its own input).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="overlay overlay-modal" onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}>
      <div className="overlay-dash">
        <DashApp onLaunchApp={onLaunch} />
      </div>
    </div>
  );
}

interface SettingsOverlayProps {
  onClose: () => void;
}

function SettingsOverlay({ onClose }: SettingsOverlayProps) {
  const { t } = useI18n();
  // Esc closes the overlay.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="overlay overlay-modal overlay-modal-settings" onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}>
      <div className="overlay-settings" role="dialog" aria-label={t("Settings")}>
        <header className="overlay-settings-head">
          <h2 className="overlay-settings-title">{t("Settings")}</h2>
          <button
            type="button"
            className="overlay-settings-close"
            onClick={onClose}
            aria-label={t("Close settings")}
            title={t("Close")}
          >
            ✕
          </button>
        </header>
        <SettingsApp />
      </div>
    </div>
  );
}