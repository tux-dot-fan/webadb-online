"use client";

// ── DashApp ─────────────────────────────────────────────────────────────────
//
// Universal search ("Spotlight"-style). Press ⌘K (or Ctrl+K) anywhere to open.
// Searches across:
//   • REGISTERED_APPS    — open via Enter / click
//   • File paths         — pre-populated from localStorage (File Manager's
//                          pinned paths + recently-visited dirs)
//
// Each result kind has its own section in the dropdown. Empty query → show
// a "Start typing…" hint plus a quick-launch row of all enabled apps.
//
// Open with: openAppWindow("dash")

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  REGISTERED_APPS,
  loadEnabled,
  saveEnabled,
  type AppDefinition,
} from "@/lib/app-registry";
import { useI18n } from "@/lib/i18n/provider";
import { Trans } from "@/lib/i18n/trans";

interface DashAppProps {
  /** Launch another app from a search result. Optional for type compat. */
  onLaunchApp?: (appId: string) => void;
}

interface AppResult {
  kind: "app";
  id: string;
  title: string;
  icon: ReactNode;
  desc: string;
  /** Whether this app is currently enabled. Disabled apps still
   *  appear in search results so users can find and re-enable them;
   *  clicking a disabled result also re-enables the app before
   *  launching it. */
  enabled: boolean;
}

interface PathResult {
  kind: "path";
  path: string;
}

type Result = AppResult | PathResult;

const PINNED_KEY = "webadb.fm.pinned";
const RECENT_KEY = "webadb.fm.recent";

function loadStoredPaths(): string[] {
  try {
    const pinned = JSON.parse(localStorage.getItem(PINNED_KEY) ?? "[]") as string[];
    const recent = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as string[];
    return Array.from(new Set([...pinned, ...recent]));
  } catch {
    return [];
  }
}

function fuzzy(haystack: string, needle: string): boolean {
  if (!needle) return true;
  const h = haystack.toLowerCase();
  const n = needle.toLowerCase();
  // Subsequence match: every char of needle appears in haystack in order.
  let i = 0;
  for (const c of h) {
    if (c === n[i]) i++;
    if (i === n.length) return true;
  }
  return i === n.length;
}

export function DashApp({
  onLaunchApp = () => {},
}: DashAppProps): React.JSX.Element {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0); // keyboard navigation index
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus on mount; re-focus on each query change to keep caret at end.
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Refresh enabled set + cached paths whenever storage changes.
  const [enabledIds, setEnabledIds] = useState(
    () => new Set<string>(REGISTERED_APPS.map((a) => a.id)),
  );
  const [paths, setPaths] = useState<string[]>([]);

  useEffect(() => {
    setEnabledIds(loadEnabled(REGISTERED_APPS));
    setPaths(loadStoredPaths());

    const refresh = () => {
      setEnabledIds(loadEnabled(REGISTERED_APPS));
      setPaths(loadStoredPaths());
    };
    // StorageEvent doesn't fire in the same window, so poll lightly.
    const id = window.setInterval(refresh, 1500);
    window.addEventListener("storage", refresh);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  // Build result set. We search ALL registered apps (not just enabled
  // ones) so the user can find and re-enable apps they've disabled
  // from the Settings panel — particularly new apps that we ship
  // after they set up their preferences. Disabled apps still match
  // and still launch: clicking one both re-enables it and opens a
  // window.
  const results: Result[] = useMemo(() => {
    const apps: AppResult[] = REGISTERED_APPS
      .filter((a) =>
        fuzzy(
          `${a.title} ${a.description ?? ""} ${t(a.title)} ${t(a.description ?? "")}`,
          query,
        ),
      )
      .map((a) => ({
        kind: "app",
        id: a.id,
        title: t(a.title),
        icon: a.icon,
        desc: t(a.description ?? ""),
        enabled: a.alwaysEnabled === true || enabledIds.has(a.id),
      }));

    const pathResults: PathResult[] = paths
      .filter((p) => fuzzy(p, query))
      .map((p) => ({ kind: "path", path: p }));

    return [...apps, ...pathResults];
  }, [query, enabledIds, paths]);

  // Keep `active` in bounds as results shrink.
  useEffect(() => {
    if (active >= results.length) setActive(0);
  }, [results.length, active]);

  const choose = (r: Result) => {
    if (r.kind === "app") {
      // If the user clicked a disabled app, re-enable it first.
      // This is the recovery path for "I disabled something and now
      // I can't find it in the Dock" — search is the only way back.
      if (!r.enabled) {
        const next = new Set(enabledIds);
        next.add(r.id);
        saveEnabled(next);
        // saveEnabled fires a custom event that Workspace listens to
        // and will refresh the Dock from, so the icon appears within
        // a tick of the click landing.
      }
      onLaunchApp(r.id);
    }
    // For path results we just open File Manager — the path itself isn't
    // navigable from here yet; the FM can render a future "open to path" hook.
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (results.length === 0 ? 0 : (i + 1) % results.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) =>
        results.length === 0 ? 0 : (i - 1 + results.length) % results.length,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const r = results[active];
      if (r) choose(r);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setQuery("");
    }
  };

  return (
    <div className="dash-app">
      <div className="dash-input-wrap">
        <span className="dash-input-icon" aria-hidden>🔎</span>
        <input
          ref={inputRef}
          type="text"
          className="dash-input"
          placeholder={t("Search apps, paths…")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          spellCheck={false}
        />
      </div>

      <div className="dash-results" role="listbox">
        {results.length === 0 ? (
          <div className="dash-empty">{t("No matches.")}</div>
        ) : (
          results.map((r, i) => {
            const disabled =
              r.kind === "app" && !r.enabled;
            return (
              <button
                key={`${r.kind}:${r.kind === "app" ? r.id : r.path}`}
                type="button"
                role="option"
                aria-selected={i === active}
                className={`dash-result${i === active ? " is-active" : ""}${
                  disabled ? " is-disabled" : ""
                }`}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(r)}
              >
                <span className="dash-result-icon" aria-hidden>
                  {r.kind === "app" ? r.icon : "📂"}
                </span>
                <span className="dash-result-text">
                  <strong>
                    {r.kind === "app" ? r.title : r.path}
                  </strong>
                  {r.kind === "app" && r.desc && (
                    <span className="dash-result-desc">{r.desc}</span>
                  )}
                </span>
                <span className="dash-result-kind">
                  {(disabled ? t("Disabled — click to enable") : (r.kind === "app" ? t("App") : t("Path")))}
                </span>
              </button>
            );
          })
        )}
      </div>

      <footer className="dash-footer">
        <Trans id="{0}{1} navigate {2} open {3} clear" values={{ 0: <kbd>↑</kbd>, 1: <kbd>↓</kbd>, 2: <kbd>↵</kbd>, 3: <kbd>esc</kbd> }} /></footer>
    </div>
  );
}