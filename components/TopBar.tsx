"use client";

/**
 * macOS-style top menu bar. Replaces the previous left-hand sidebar.
 *
 * Layout:
 *
 *   ┌────────────────────────────────────────────────────────────────────┐
 *   │  🧊 WebADB ▼   current app title (focused window)         🔋 🔌 ⚙ │
 *   └────────────────────────────────────────────────────────────────────┘
 *
 *   • Left: app menu (WebADB ▼). Drops down a list with Connect,
 *     Switch, Disconnect, Open Settings, About. Mirrors the macOS
 *     application menu: one menu, always the active app's name.
 *   • Middle: focused app title (e.g. "Terminal"). Hidden when no
 *     window is focused, or when the desktop is empty.
 *   • Right: status indicators — connection pill, device serial, theme
 *     toggle, settings button.
 *
 * The bar is fixed at the top of the viewport with a subtle bottom
 * border so it acts as a visual anchor without dominating the page.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAdbState, useAdbSession, useAdbSupported } from "@/lib/use-adb";
import { useConnectActions } from "@/lib/use-connect-actions";
import { useRootCapability } from "@/lib/use-root-capability";
import { useRootMode } from "@/lib/use-root-mode";
import { getAdbClient } from "@/lib/adb-client";
import { useI18n } from "@/lib/i18n/provider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { AccountMenu } from "@/components/AccountMenu";

interface TopBarProps {
  /** When non-null, shown as the middle title (focused app). */
  focusedTitle?: string;
  /** When non-null, shown as the focused app icon next to the title. */
  focusedIcon?: ReactNode;
  /**
   * When the focused window is maximized, the topbar mirrors its titlebar
   * controls so the window's own titlebar can collapse and the window
   * content can flow directly under the topbar. When undefined (no
   * focused window, or the focused window is *not* maximized), no
   * controls are rendered. The topbar still always shows the focused
   * title text, but for non-maximized windows the titlebar of the
   * window itself is what hosts the close/max buttons.
   */
  windowControls?: {
    isMaximized: boolean;
    onMinimize: () => void;
    onMaximize: () => void;
    onClose: () => void;
    /** Shell-only: show/hide the terminal sidebar from the mirrored chrome. */
    onToggleSidebar?: () => void;
    /** Shell-only: open the terminal colour-scheme picker. */
    onOpenColorScheme?: () => void;
  };
  /** Called when the user picks "Open Settings" from the menu. */
  onOpenSettings: () => void;
  /** Called when the user picks "Show Apps launcher" from the menu. */
  onOpenApps: () => void;
  /** Called when the user picks "Show Search" from the menu. */
  onOpenSearch: () => void;
  /**
   * Build metadata for the "About" menu item. We accept it via prop so
   * the topbar stays decoupled from app/build-info (which is generated
   * at build time).
   */
  buildVersion: string;
  buildGitHash: string;
}

export function TopBar({
  focusedTitle,
  focusedIcon,
  windowControls,
  onOpenSettings,
  onOpenApps,
  onOpenSearch,
  buildVersion,
  buildGitHash,
}: TopBarProps) {
  const { t, locale } = useI18n();
  const state = useAdbState();
  const session = useAdbSession();
  const supported = useAdbSupported();
  const { busy, connect, disconnect, switchDevice } = useConnectActions();

  const [menuOpen, setMenuOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [rootFlow, setRootFlow] = useState<RootFlow | null>(null);
  const menuRootRef = useRef<HTMLDivElement>(null);

  /**
   * Whether adbd can be restarted with root permissions on this device.
   * The button is only rendered when the device says yes — a production
   * build refuses the request outright, so offering it there would be
   * a button that cannot work.
   */
  const rootState = useRootCapability(session);
  /** Whether the whole session is already going through root. */
  const rootMode = useRootMode();

  const capability =
    rootState.status === "ready" ? rootState.capability : null;

  /**
   * Root is worth offering when the device can grant it one way or the
   * other: either adbd can be restarted (userdebug/eng builds) or there
   * is a `su` binary to borrow (the Magisk case, which is most rooted
   * phones).
   */
  const canOfferRoot =
    capability !== null &&
    (capability.kind !== "impossible" || capability.hasSu);

  /**
   * adbd being root means the shell already is — mark the mode on so the
   * badge and the menu agree with reality instead of claiming root is
   * off on a device where everything is uid 0.
   */
  useEffect(() => {
    if (!session || rootMode.active) return;
    if (capability?.kind !== "already-root") return;
    void getAdbClient().enableRootMode();
  }, [session, capability, rootMode.active]);

  // Close the menu on outside-click or Escape. We do this at the topbar
  // level (not in a sub-component) because both the app menu and the
  // about dialog need it.
  useEffect(() => {
    if (!menuOpen && !aboutOpen) return;
    const onClick = (e: MouseEvent) => {
      if (!menuRootRef.current) return;
      if (menuRootRef.current.contains(e.target as Node)) return;
      setMenuOpen(false);
      setAboutOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setAboutOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen, aboutOpen]);

  const connected = state.kind === "connected" && !!session;

  /**
   * `adb root`, end to end.
   *
   * adbd answers the request with one line and then restarts itself as
   * root, which drops the USB connection. The device then re-enumerates,
   * and we pick it up again with `getDevices()` (already granted, so no
   * chooser and no user gesture needed) and check whether we really
   * ended up as root.
   */
  /**
   * One button for root, whatever door this device has.
   *
   * `enableRootMode()` borrows `su` when it can — that works on any
   * rooted phone, including the production builds where adbd refuses.
   * If there is no `su` but the build *is* debuggable, fall back to
   * restarting adbd, which is a better root anyway (the sync service
   * becomes root natively).
   */
  const startRootMode = async () => {
    setRootFlow({ stage: "requesting" });
    let result: { ok: boolean; message: string };
    try {
      result = await getAdbClient().enableRootMode();
    } catch (e) {
      setRootFlow({
        stage: "failed",
        message: e instanceof Error ? e.message : String(e),
      });
      return;
    }
    if (result.ok) {
      setRootFlow({ stage: "root-mode", message: result.message });
      return;
    }
    if (capability?.kind === "possible") {
      // The su route failed, but adbd can restart itself as root.
      void startRootFlow();
      return;
    }
    setRootFlow({ stage: "refused", message: result.message });
  };

  const startRootFlow = async () => {
    const client = getAdbClient();
    setRootFlow({ stage: "requesting" });
    let reply = "";
    try {
      reply = await client.requestAdbdRoot();
    } catch (e) {
      setRootFlow({
        stage: "failed",
        message: e instanceof Error ? e.message : String(e),
      });
      return;
    }
    if (/already running as root/i.test(reply)) {
      setRootFlow({ stage: "already-root", message: reply });
      return;
    }
    if (/cannot run as root/i.test(reply)) {
      setRootFlow({ stage: "refused", message: reply });
      return;
    }

    setRootFlow({ stage: "restarting", message: reply });
    // Give adbd a moment to actually go down before we start looking
    // for the device again.
    await new Promise((r) => setTimeout(r, 800));
    let reconnected = false;
    try {
      reconnected = await client.reconnectGrantedDevice();
    } catch {
      reconnected = false;
    }
    if (!reconnected) {
      setRootFlow({
        stage: "reconnect-failed",
        message:
          reply || "adbd is restarting as root, but the device did not come back.",
      });
      return;
    }
    // Verify — never claim root we did not get.
    try {
      const capability = await client.getRootCapability();
      if (capability.kind === "already-root") {
        setRootFlow({ stage: "root", message: "" });
      } else {
        setRootFlow({
          stage: "not-root",
          message:
            "Reconnected, but the shell is still not root. The device may have refused the request.",
        });
      }
    } catch (e) {
      setRootFlow({
        stage: "not-root",
        message: e instanceof Error ? e.message : String(e),
      });
    }
  };

  return (
    <>
      <header className="topbar" ref={menuRootRef}>
        {/* ── Left: app menu ───────────────────────────────────────── */}
        <div className="topbar-left">
          <button
            type="button"
            className={`topbar-appmenu${menuOpen ? " active" : ""}`}
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <span className="topbar-appmenu-icon">🧊</span>
            <span className="topbar-appmenu-name">{t("WebADB")}</span>
            {rootMode.active && (
              <span
                className="topbar-root-chip"
                title={
                  (rootMode.via === "su" ? t("Running everything through su") : t("adbd is running as root"))
                }
              >
                root
              </span>
            )}
            <span className="topbar-appmenu-caret" aria-hidden="true">▾</span>
          </button>

          {menuOpen && (
            <div className="topbar-menu" role="menu">
              <MenuItem
                icon="🚀"
                label={t("Apps")}
                hint={t("Show all apps")}
                onClick={() => {
                  setMenuOpen(false);
                  onOpenApps();
                }}
              />
              <MenuItem
                icon="🔎"
                label={t("Search")}
                hint={t("Find apps, files, commands")}
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSearch();
                }}
              />
              <MenuItem
                icon="🧰"
                label={t("Browser tools")}
                hint={t("Android tools in the browser")}
                onClick={() => {
                  setMenuOpen(false);
                  window.location.href =
                    locale === "en" ? "/tools/" : `/tools/${locale}/`;
                }}
              />
              <MenuSep />
              <MenuItem
                icon={connected ? "🔌" : "🔗"}
                label={(connected ? t("Disconnect") : t("Connect device"))}
                disabled={busy || (!connected && !supported)}
                onClick={() => {
                  setMenuOpen(false);
                  if (connected) void disconnect();
                  else void connect();
                }}
              />
              <MenuItem
                icon="🔁"
                label={t("Switch device")}
                disabled={busy || !connected}
                onClick={() => {
                  setMenuOpen(false);
                  void switchDevice();
                }}
              />
              {/* Only rendered when the device can actually grant root —
                  a production build refuses, so there is nothing to
                  offer there. */}
              {/* Root: one switch for the whole session, not a
                  per-panel option. While it is on, every command, the
                  terminal and the file operations go through `su`. */}
              {rootMode.active ? (
                <>
                  <MenuItem
                    icon="🛡"
                    label={`Root mode: on (${rootMode.via === "su" ? "su" : "adbd"})`}
                    hint="everything"
                    disabled
                    onClick={() => {}}
                  />
                  <MenuItem
                    icon="🛡"
                    label={t("Turn off root mode")}
                    hint={t("back to shell")}
                    disabled={busy || !connected}
                    onClick={() => {
                      setMenuOpen(false);
                      getAdbClient().disableRootMode();
                    }}
                  />
                </>
              ) : canOfferRoot ? (
                <MenuItem
                  icon="🛡"
                  label={t("Run everything as root")}
                  hint={(capability?.kind === "possible" ? t("adb root") : "su")}
                  disabled={busy || !connected}
                  onClick={() => {
                    setMenuOpen(false);
                    void startRootMode();
                  }}
                />
              ) : (
                /* Say why it is not offered. A missing item is
                   indistinguishable from "nobody looked", and a rooted
                   phone with a stock build is exactly the case that
                   needs the explanation. */
                <MenuItem
                  icon="🛡"
                  label={t("Root not available")}
                  hint={
                    capability?.kind === "impossible"
                      ? capability.hasSu
                        ? `${capability.reason} · su present`
                        : capability.reason
                      : "checking…"
                  }
                  disabled
                  onClick={() => {}}
                />
              )}
              <MenuSep />
              <MenuItem
                icon="⚙"
                label={t("Settings…")}
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSettings();
                }}
              />
              <MenuItem
                icon="ℹ"
                label={t("About WebADB")}
                onClick={() => {
                  setMenuOpen(false);
                  setAboutOpen(true);
                }}
              />
            </div>
          )}
        </div>

        {/* ── Middle: focused app title (macOS convention) ─────────── */}
        <div className="topbar-center">
          {focusedTitle ? (
            <span className="topbar-title">
              {focusedIcon && (
                <span className="topbar-title-icon" aria-hidden="true">
                  {focusedIcon}
                </span>
              )}
              {focusedTitle}
            </span>
          ) : null}
        </div>

        {/* ── Right: window controls when maximized (flush right) ─────── */}
        <div className="topbar-right">
          <div
            className="topbar-window-actions"
            id="topbar-window-actions-slot"
          />
          <AccountMenu />
          <LanguageSwitcher />
          {windowControls?.isMaximized && (
            <div className="topbar-window-controls" aria-label={t("Window controls")}>
              {windowControls.onToggleSidebar && (
                <button
                  type="button"
                  className="topbar-ctrl topbar-ctrl-sidebar"
                  onClick={windowControls.onToggleSidebar}
                  title={t("Toggle sidebar")}
                  aria-label={t("Toggle sidebar")}
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
                    <path d="M9 4v16" fill="none" stroke="currentColor" strokeWidth="1.7" />
                  </svg>
                </button>
              )}
              {windowControls.onOpenColorScheme && (
                <button
                  type="button"
                  className="topbar-ctrl topbar-ctrl-sidebar"
                  onClick={windowControls.onOpenColorScheme}
                  title={t("Color Scheme")}
                  aria-label={t("Color Scheme")}
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <path d="M12 3a9 9 0 1 0 0 18c1.15 0 1.8-.95 1.8-1.85 0-.5-.2-.9-.5-1.25-.3-.33-.5-.72-.5-1.2 0-1 .82-1.8 1.8-1.8H16a5 5 0 0 0 5-5c0-4.1-4-6.9-9-6.9Z" />
                    <circle cx="7.5" cy="11.5" r="1" fill="currentColor" stroke="none" />
                    <circle cx="10" cy="7.5" r="1" fill="currentColor" stroke="none" />
                    <circle cx="14.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
                    <circle cx="17" cy="11" r="1" fill="currentColor" stroke="none" />
                  </svg>
                </button>
              )}
              <button
                type="button"
                className="topbar-ctrl topbar-ctrl-minimize"
                onClick={windowControls.onMinimize}
                title={t("Minimize")}
                aria-label={t("Minimize window")}
              >
                <svg width="10" height="1" viewBox="0 0 10 1"><rect width="10" height="1" fill="currentColor" /></svg>
              </button>
              <button
                type="button"
                className="topbar-ctrl topbar-ctrl-maximize"
                onClick={windowControls.onMaximize}
                title={t("Restore")}
                aria-label={t("Restore window")}
              >
                <svg width="10" height="10" viewBox="0 0 10 10">
                  <rect x="2" y="0" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="1" />
                  <rect x="0" y="2" width="8" height="8" fill="var(--bg-elev)" stroke="currentColor" strokeWidth="1" />
                </svg>
              </button>
              <button
                type="button"
                className="topbar-ctrl topbar-ctrl-close"
                onClick={windowControls.onClose}
                title={t("Close")}
                aria-label={t("Close window")}
              >
                <svg width="10" height="10" viewBox="0 0 10 10">
                  <line x1="0" y1="0" x2="10" y2="10" stroke="currentColor" strokeWidth="1.2" />
                  <line x1="10" y1="0" x2="0" y2="10" stroke="currentColor" strokeWidth="1.2" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* AboutDialog is rendered outside <header> so its `position: fixed`
          backdrop isn't clipped by the topbar's stacking context
          (backdrop-filter creates a new one). */}
      {rootFlow && <RootDialog flow={rootFlow} onClose={() => setRootFlow(null)} />}
      {aboutOpen && (
        <AboutDialog
          onClose={() => setAboutOpen(false)}
          version={buildVersion}
          gitHash={buildGitHash}
        />
      )}
    </>
  );
}

function MenuItem(props: {
  icon: string;
  label: string;
  hint?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      className="topbar-menu-item"
      disabled={props.disabled}
      onClick={props.onClick}
    >
      <span className="topbar-menu-icon" aria-hidden="true">
        {props.icon}
      </span>
      <span className="topbar-menu-label">{props.label}</span>
      {props.hint && <span className="topbar-menu-hint">{props.hint}</span>}
    </button>
  );
}

function MenuSep() {
  return <div className="topbar-menu-sep" role="separator" />;
}

/**
 * The stages of the `adb root` flow. `root` is the only one that means
 * success — every other stage is reported as what it is.
 */
type RootFlow =
  | { stage: "requesting" }
  | { stage: "restarting"; message: string }
  | { stage: "root"; message: string }
  | { stage: "root-mode"; message: string }
  | { stage: "already-root"; message: string }
  | { stage: "refused"; message: string }
  | { stage: "not-root"; message: string }
  | { stage: "reconnect-failed"; message: string }
  | { stage: "failed"; message: string };

function RootDialog({ flow, onClose }: { flow: RootFlow; onClose: () => void }) {
  const { t } = useI18n();
  const busy =
    flow.stage === "requesting" || flow.stage === "restarting";
  const ok = flow.stage === "root" || flow.stage === "already-root";

  const title = (() => {
    switch (flow.stage) {
      case "requesting":
        return "Asking the device…";
      case "restarting":
        return "Restarting ADB as root";
      case "root":
        return "Connected as root";
      case "root-mode":
        return "Root mode is on";
      case "already-root":
        return "Already running as root";
      case "refused":
        return "The device refused";
      case "not-root":
        return "Not root";
      case "reconnect-failed":
        return "Reconnect needed";
      default:
        return "Failed";
    }
  })();

  const body = (() => {
    switch (flow.stage) {
      case "requesting":
        return "Sending the request to adbd…";
      case "restarting":
        return "adbd is restarting with root permissions. The USB connection drops and comes back a moment later — this can take a few seconds.";
      case "root":
        return "The shell is now uid 0. Everything this app does runs as root.";
      case "root-mode":
        return flow.message;
      case "already-root":
        return flow.message || "adbd is already running as root.";
      case "refused":
        return flow.message || "adbd cannot run as root on this build.";
      case "not-root":
        return flow.message;
      case "reconnect-failed":
        return `${flow.message} Reconnect the device from the menu to continue — it will come back as root if the request was accepted.`;
      default:
        return flow.message;
    }
  })();

  return (
    <div
      className="topbar-about-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="topbar-about" role="dialog" aria-label={t("Restart ADB as root")}>
        <div className="topbar-about-icon">{ok ? "🛡" : busy ? "⏳" : "⚠️"}</div>
        <h2 className="topbar-about-name">{title}</h2>
        <p className="topbar-about-blurb">{body}</p>
        {!busy && (
          <button
            type="button"
            className="topbar-about-ok"
            onClick={onClose}
            autoFocus
          >
            OK
          </button>
        )}
      </div>
    </div>
  );
}

function AboutDialog({
  onClose,
  version,
  gitHash,
}: {
  onClose: () => void;
  version: string;
  gitHash: string;
}) {
  const { t } = useI18n();
  return (
    <div
      className="topbar-about-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="topbar-about" role="dialog" aria-label={t("About WebADB")}>
        <div className="topbar-about-icon">🧊</div>
        <h2 className="topbar-about-name">{t("WebADB")}</h2>
        <div className="topbar-about-ver">
          Version {version}
          {gitHash !== "dev" && (
            <>
              {" "}
              <span className="topbar-about-hash">
                {gitHash.slice(0, 7)}
              </span>
            </>
          )}
        </div>
        <p className="topbar-about-blurb">
          {t("Run ADB on your Android device entirely from your browser.")}</p>
        <button
          type="button"
          className="topbar-about-ok"
          onClick={onClose}
          autoFocus
        >
          OK
        </button>
      </div>
    </div>
  );
}