"use client";

// ── SettingsApp ─────────────────────────────────────────────────────────────
//
// The global Settings surface. It is a two-pane modal:
//
//   ┌──────────────┬────────────────────────────────┐
//   │ Appearance  │ ▾ Appearance                   │
//   │ Apps        │   Light and dark theme follow…  │
//   │ About       │   [🎨 Theme            ( ● )]  │
//   │             │                                │
//   │ ──────────  │ ▸ Apps            (collapsed)   │
//   │ Expand all  │ ▸ About           (collapsed)   │
//   │ Collapse all│                                │
//   └──────────────┴────────────────────────────────┘
//
// The left rail is an index of the sections and doubles as the expand /
// collapse control: clicking a name toggles that section, and the two
// buttons at the bottom open or close everything at once.
//
// The right pane is the content. A collapsed section shows only its title
// and the one-line hint, so the pane never turns into a wall of switches
// before the user asked for it — every section starts folded.
//
// All writes go through the `saveEnabled` / `saveOverrides` helpers in
// `@/lib/app-registry`, which persist to localStorage and dispatch a
// `webadb:prefs-changed` event so the rest of the app re-reads.
//
// Open with: openAppWindow("settings")

import { useEffect, useState } from "react";
import {
  REGISTERED_APPS,
  loadEnabled,
  loadOverrides,
  saveEnabled,
  saveOverrides,
  onPrefsChanged,
  type AppDefinition,
} from "@/lib/app-registry";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { BUILD_GIT_HASH, BUILD_TIMESTAMP, BUILD_VERSION } from "@/app/build-info";
import { loadDockAutoHide, saveDockAutoHide } from "@/lib/desktop-prefs";
import { useI18n } from "@/lib/i18n/provider";

interface AppOverride {
  showInDock?: boolean;
  launchOnStartup?: boolean;
}

function useAppPrefs() {
  const [enabled, setEnabled] = useState<Set<string>>(
    () => new Set(REGISTERED_APPS.map((a) => a.id)),
  );
  const [overrides, setOverrides] = useState<Record<string, AppOverride>>({});

  useEffect(() => {
    setEnabled(loadEnabled(REGISTERED_APPS));
    setOverrides(loadOverrides());

    // Re-read whenever any other component writes prefs (including other
    // SettingsApp windows opened simultaneously).
    return onPrefsChanged(() => {
      setEnabled(loadEnabled(REGISTERED_APPS));
      setOverrides(loadOverrides());
    });
  }, []);

  const toggleEnabled = (id: string) => {
    // Always-enabled apps can't be disabled (Settings itself, Apps, Search).
    const app = REGISTERED_APPS.find((a) => a.id === id);
    if (app?.alwaysEnabled) return;
    setEnabled((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveEnabled(next);
      return next;
    });
  };

  const toggleOverride = (id: string, key: keyof AppOverride) => {
    const app = REGISTERED_APPS.find((a) => a.id === id);
    if (!app) return;
    setOverrides((prev) => {
      const def = app[key] !== false;
      const current = prev[id]?.[key];
      const next: AppOverride = { ...prev[id] };
      // Default state (e.g. showInDock defaults to true): if currently
      // equal to default OR not set, flipping goes to !default; otherwise
      // flipping the explicit override. When result equals the default,
      // delete the override so registry default is authoritative.
      const effective = current ?? def;
      next[key] = !effective;
      if (next[key] === def) delete next[key];

      const merged = { ...prev, [id]: next };
      if (Object.keys(next).length === 0) delete merged[id];
      saveOverrides(merged);
      return merged;
    });
  };

  /** Effective registry + override field for an app. */
  const effective = (app: AppDefinition, key: keyof AppOverride): boolean => {
    const def = app[key] !== false;
    return overrides[app.id]?.[key] ?? def;
  };

  return { enabled, toggleEnabled, toggleOverride, effective };
}

// ── Sections ────────────────────────────────────────────────────────────────

type SectionId = "appearance" | "apps" | "about";

interface SectionDef {
  id: SectionId;
  title: string;
  icon: string;
  /** One-liner shown under the title; also the collapsed summary. */
  hint: string;
}

const SECTIONS: SectionDef[] = [
  {
    id: "appearance",
    title: "Appearance",
    icon: "🎨",
    hint: "Light and dark theme follow your system by default. Toggle here to override.",
  },
  {
    id: "apps",
    title: "Apps",
    icon: "🧩",
    hint: "Enable or disable features. Disabled apps leave the Dock and their windows close. Changes save automatically.",
  },
  {
    id: "about",
    title: "About",
    icon: "ℹ",
    hint: "Which build of WebADB this is.",
  },
];

export function SettingsApp(): React.JSX.Element {
  const { t } = useI18n();
  const { enabled, toggleEnabled, toggleOverride, effective } = useAppPrefs();
  const [dockAutoHide, setDockAutoHide] = useState(true);

  useEffect(() => {
    setDockAutoHide(loadDockAutoHide());
    return onPrefsChanged(() => setDockAutoHide(loadDockAutoHide()));
  }, []);

  // Every section starts folded — the pane shows the index and nothing
  // else until the user opens what they came for.
  const [expanded, setExpanded] = useState<Set<SectionId>>(() => new Set());

  const toggleSection = (id: SectionId) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const expandAll = () =>
    setExpanded(new Set(SECTIONS.map((s) => s.id)));

  const collapseAll = () => setExpanded(new Set());

  return (
    <div className="settings-app">
      <div className="settings-layout">
        {/* ── Left rail: the section index ─────────────────────────── */}
        <nav className="settings-nav" aria-label={t("Settings sections")}>
          <div className="settings-nav-head">{t("Sections")}</div>
          <ul className="settings-nav-list">
            {SECTIONS.map((s) => {
              const open = expanded.has(s.id);
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    className={`settings-nav-item${open ? " is-open" : ""}`}
                    aria-expanded={open}
                    aria-controls={`settings-section-${s.id}`}
                    onClick={() => toggleSection(s.id)}
                  >
                    <span className="settings-nav-chevron" aria-hidden="true">
                      {open ? "▾" : "▸"}
                    </span>
                    <span className="settings-nav-icon" aria-hidden="true">
                      {s.icon}
                    </span>
                    <span className="settings-nav-label">{t(s.title)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="settings-nav-actions">
            <button type="button" onClick={expandAll} title={t("Open every section")}>
              {t("Expand all")}</button>
            <button type="button" onClick={collapseAll} title={t("Close every section")}>
              {t("Collapse all")}</button>
          </div>
        </nav>

        {/* ── Right pane: the section bodies ───────────────────────── */}
        <div className="settings-content">
          {SECTIONS.map((s) => {
            const open = expanded.has(s.id);
            return (
              <section
                key={s.id}
                id={`settings-section-${s.id}`}
                className={`settings-section${open ? " is-open" : ""}`}
              >
                <button
                  type="button"
                  className="settings-section-head"
                  aria-expanded={open}
                  onClick={() => toggleSection(s.id)}
                >
                  <span className="settings-section-chevron" aria-hidden="true">
                    {open ? "▾" : "▸"}
                  </span>
                  <span className="settings-section-title">{t(s.title)}</span>
                </button>
                <p className="settings-section-hint">{t(s.hint)}</p>

                {open && (
                  <div className="settings-section-body">
                    {s.id === "appearance" && (
                      <div className="settings-row settings-row--appearance">
                        <div className="settings-row-main">
                          <span className="settings-row-icon" aria-hidden>
                            🎨
                          </span>
                          <div className="settings-row-text">
                            <strong>{t("Theme")}</strong>
                            <span className="settings-row-desc">
                              {t("Switch between light and dark interface colours.")}</span>
                          </div>
                          <ThemeToggle />
                        </div>
                      </div>
                    )}

                    {s.id === "appearance" && (
                      <div className="settings-row settings-row--appearance">
                        <div className="settings-row-main">
                          <span className="settings-row-icon" aria-hidden>
                            🌐
                          </span>
                          <div className="settings-row-text">
                            <strong>{t("Language")}</strong>
                            <span className="settings-row-desc">
                              {t("Choose the language of the interface.")}
                            </span>
                          </div>
                          <LanguageSwitcher />
                        </div>
                      </div>
                    )}

                    {s.id === "appearance" && (
                      <div className="settings-row settings-row--appearance">
                        <div className="settings-row-main">
                          <span className="settings-row-icon" aria-hidden>
                            🪟
                          </span>
                          <div className="settings-row-text">
                            <strong>{t("Auto-hide Dock")}</strong>
                            <span className="settings-row-desc">
                              {t("Hide the Dock while a window overlaps it.")}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="toggle"
                            role="switch"
                            aria-checked={dockAutoHide}
                            aria-label={t("Auto-hide Dock")}
                            onClick={() => {
                              const next = !dockAutoHide;
                              setDockAutoHide(next);
                              saveDockAutoHide(next);
                            }}
                          >
                            <span className="toggle-knob" />
                          </button>
                        </div>
                      </div>
                    )}

                    {s.id === "apps" && (
                      <ul className="settings-list">
                        {REGISTERED_APPS.map((app) => {
                          const isEnabled = enabled.has(app.id);
                          const showInDock = effective(app, "showInDock");
                          const launchOnStartup = effective(app, "launchOnStartup");
                          return (
                            <li
                              key={app.id}
                              className={`settings-row${isEnabled ? "" : " is-disabled"}`}
                            >
                              <div className="settings-row-main">
                                <span className="settings-row-icon" aria-hidden>
                                  {app.icon}
                                </span>
                                <div className="settings-row-text">
                                  <strong>{t(app.title)}</strong>
                                  {app.description && (
                                    <span className="settings-row-desc">
                                      {t(app.description)}
                                    </span>
                                  )}
                                </div>
                                {app.alwaysEnabled ? (
                                  // Always-on apps (Apps grid, Search, Settings)
                                  // don't expose a toggle — disabling them would
                                  // lock the user out of the very panel they need
                                  // to re-enable things.
                                  <span
                                    className="settings-always-on"
                                    title={t("This app is always available.")}
                                  >
                                    {t("always on")}</span>
                                ) : (
                                  <button
                                    type="button"
                                    className="toggle"
                                    role="switch"
                                    aria-checked={isEnabled}
                                    aria-label={`${t("Enable")} ${t(app.title)}`}
                                    onClick={() => toggleEnabled(app.id)}
                                  >
                                    <span className="toggle-knob" />
                                  </button>
                                )}
                              </div>

                              {isEnabled && (
                                <div className="settings-row-overrides">
                                  <label className="checkbox">
                                    <input
                                      type="checkbox"
                                      checked={showInDock}
                                      onChange={() =>
                                        toggleOverride(app.id, "showInDock")
                                      }
                                    />
                                    {t("Show in Dock")}</label>
                                  <label className="checkbox">
                                    <input
                                      type="checkbox"
                                      checked={launchOnStartup}
                                      onChange={() =>
                                        toggleOverride(app.id, "launchOnStartup")
                                      }
                                    />
                                    {t("Launch on startup")}</label>
                                  {!app.allowMultipleWindows && (
                                    <span className="settings-row-note">
                                      {t("single window only")}</span>
                                  )}
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {s.id === "about" && (
                      <dl className="settings-about">
                        <div className="settings-about-row">
                          <dt>{t("Version")}</dt>
                          <dd>{BUILD_VERSION}</dd>
                        </div>
                        <div className="settings-about-row">
                          <dt>{t("Build")}</dt>
                          <dd>
                            <code>{BUILD_GIT_HASH.slice(0, 7)}</code>
                          </dd>
                        </div>
                        <div className="settings-about-row">
                          <dt>{t("Built")}</dt>
                          {/* Fixed UTC format: toLocaleString() would render
                              differently on the server and in the browser
                              and trip React's hydration check. */}
                          <dd>{BUILD_TIMESTAMP.replace("T", " ").slice(0, 16)} UTC</dd>
                        </div>
                      </dl>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
