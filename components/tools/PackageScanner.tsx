"use client";

/**
 * The interactive part of the uninstall tool: connect a phone over
 * WebUSB, read its package list, and remove the packages the user
 * picked.
 *
 * Why this is a client component with its own ADB session, rather than
 * reusing the app's workspace: the tools section is a standalone
 * mini-site. It must not drag the app's Dock, its window manager or
 * its panels along — a user who opens the tool wants a scanner, not a
 * second workspace. The ADB *client* is shared (`lib/adb-client.ts`),
 * because the protocol implementation is the same either way; the
 * chrome around it is not.
 *
 * Safety model
 * ------------
 * Two operations are offered, both of which are reversible and both of
 * which leave the read-only system partition untouched:
 *
 *   • `pm uninstall --user 0 <pkg>` — removes the app for the current
 *     user profile. The APK stays in /system, so
 *     `pm install-existing --user 0 <pkg>` brings it back.
 *   • `pm disable-user --user 0 <pkg>` — stops the app from running
 *     and hides it, keeping its data. `pm enable <pkg>` undoes it.
 *
 * The catalogued packages with the `never` tier are **not offered** at
 * all — the tool refuses to remove them, because they are what the
 * phone needs to boot and to make calls.
 *
 * Privacy
 * -------
 * The tool learns the package list and nothing else. No package name,
 * device serial, model or any other identifying detail leaves the
 * browser: there is no backend, and the PostHog events below carry
 * only counts and the name of the action.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getAdbClient, type ConnectionState } from "@/lib/adb-client";
import { isSystemPackage } from "@/lib/system-packages";
import {
  CATALOG_BY_ID,
  type CatalogEntry,
  type PackageTier,
} from "@/lib/tools/catalog";
import { noteFor } from "@/lib/tools/notes";
import type { Locale } from "@/lib/i18n/locales";
import { interpolate, type ToolsMessages } from "@/lib/tools/messages";
import { trackToolEvent } from "@/lib/tools/posthog";

export interface ScannedPackage {
  /** The Android package id, e.g. `com.facebook.system`. */
  id: string;
  /** Where the APK lives on the device. */
  apkPath: string;
  /** The catalog entry, when the package is a known one. */
  entry: CatalogEntry | null;
}

export interface PackageScannerProps {
  locale: Locale;
  messages: ToolsMessages["uninstall"]["scanner"];
  /** The tier labels, so the badge text is translated. */
  tierLabels: Record<PackageTier, string>;
}

/** The tier shown for a package that is not in the catalogue. */
const UNKNOWN_TIER = "unknown" as const;

export function PackageScanner({
  locale,
  messages: m,
  tierLabels,
}: PackageScannerProps) {
  const [state, setState] = useState<ConnectionState>({
    kind: "disconnected",
  });
  const [packages, setPackages] = useState<ScannedPackage[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<"remove" | "disable">("remove");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<
    { id: string; ok: boolean; output: string }[]
  >([]);
  const [changed, setChanged] = useState<
    { id: string; mode: "remove" | "disable" }[]
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const restoredRef = useRef(false);

  // Subscribe to the ADB client's connection state.
  useEffect(() => {
    const client = getAdbClient();
    setSupported(client.isSupported());
    return client.subscribe((next) => {
      setState(next);
      // A dropped connection invalidates the scan: the package list
      // belongs to the device we were just talking to.
      if (next.kind !== "connected") {
        setPackages(null);
        setSelected(new Set());
        setResults([]);
      }
    });
  }, []);

  const connected = state.kind === "connected";

  const connect = useCallback(async () => {
    setError(null);
    try {
      await getAdbClient().connect();
      trackToolEvent("tool_connect", { tool: "uninstall-preinstalled-apps" });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await getAdbClient().disconnect();
    } catch {
      /* the state subscription updates regardless */
    }
  }, []);

  const scan = useCallback(async () => {
    setError(null);
    setBusy(true);
    setResults([]);
    try {
      const client = getAdbClient();
      const all = await client.listInstalledPackages();
      // Keep only the packages that ship with the system image — the
      // ones this tool is about. A user-installed app is not
      // "preinstalled" and is not this tool's business.
      const preinstalled = all.filter((p) => isSystemPackage(p.apkPath));
      setPackages(
        preinstalled.map((p) => ({
          id: p.packageName,
          apkPath: p.apkPath,
          entry: CATALOG_BY_ID.get(p.packageName) ?? null,
        })),
      );
      trackToolEvent("tool_scan", {
        tool: "uninstall-preinstalled-apps",
        packages: preinstalled.length,
        catalogued: preinstalled.filter((p) =>
          CATALOG_BY_ID.has(p.packageName),
        ).length,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectSafe = useCallback(() => {
    if (!packages) return;
    setSelected(
      new Set(
        packages
          .filter((p) => p.entry?.tier === "recommended")
          .map((p) => p.id),
      ),
    );
  }, [packages]);

  const apply = useCallback(async () => {
    if (!packages || selected.size === 0) return;
    setError(null);
    setBusy(true);
    const client = getAdbClient();
    const out: { id: string; ok: boolean; output: string }[] = [];
    const touched: { id: string; mode: "remove" | "disable" }[] = [];

    for (const p of packages) {
      if (!selected.has(p.id)) continue;
      // The `never` tier is refused even if it somehow got selected.
      if (p.entry?.tier === "never") continue;
      const res =
        mode === "remove"
          ? await client.uninstallPackageForUser(p.id, 0)
          : await client.disablePackageForUser(p.id, 0);
      out.push({ id: p.id, ok: res.ok, output: res.output });
      if (res.ok) touched.push({ id: p.id, mode });
    }

    setResults(out);
    setChanged((prev) => [...prev, ...touched]);
    setSelected(new Set());
    trackToolEvent("tool_apply", {
      tool: "uninstall-preinstalled-apps",
      mode,
      count: out.length,
      failed: out.filter((r) => !r.ok).length,
    });
    setBusy(false);
  }, [packages, selected, mode]);

  const restore = useCallback(
    async (id: string, restoreMode: "remove" | "disable") => {
      setBusy(true);
      const client = getAdbClient();
      const res =
        restoreMode === "remove"
          ? await client.restorePackageForUser(id, 0)
          : await client.enablePackage(id);
      setResults((prev) => [...prev, { id, ok: res.ok, output: res.output }]);
      if (res.ok) {
        setChanged((prev) => prev.filter((c) => c.id !== id));
      }
      trackToolEvent("tool_restore", {
        tool: "uninstall-preinstalled-apps",
        mode: restoreMode,
        count: 1,
      });
      setBusy(false);
    },
    [],
  );

  const restoreAll = useCallback(async () => {
    if (changed.length === 0) return;
    setBusy(true);
    const client = getAdbClient();
    const out: { id: string; ok: boolean; output: string }[] = [];
    const left = [...changed];
    for (const c of left) {
      const res =
        c.mode === "remove"
          ? await client.restorePackageForUser(c.id, 0)
          : await client.enablePackage(c.id);
      out.push({ id: c.id, ok: res.ok, output: res.output });
    }
    setResults((prev) => [...prev, ...out]);
    setChanged((prev) => prev.filter((c) => !out.some((o) => o.id === c.id && o.ok)));
    trackToolEvent("tool_restore_all", {
      tool: "uninstall-preinstalled-apps",
      count: out.length,
    });
    setBusy(false);
  }, [changed]);

  const label = useCallback(
    (id: string) => CATALOG_BY_ID.get(id)?.label ?? id,
    [],
  );

  const tierOf = useCallback(
    (p: ScannedPackage): PackageTier | typeof UNKNOWN_TIER =>
      p.entry?.tier ?? UNKNOWN_TIER,
    [],
  );

  const selectableCount = useMemo(
    () =>
      packages?.filter((p) => p.entry?.tier !== "never").length ?? 0,
    [packages],
  );

  if (!supported) {
    return (
      <div className="tk-scanner">
        <h2 className="tk-h3">{m.heading}</h2>
        <p className="tk-scanner-status is-error">{m.unsupported}</p>
      </div>
    );
  }

  return (
    <div className="tk-scanner">
      <h2 className="tk-h3">{m.heading}</h2>
      <p className="tk-body" style={{ marginTop: 6 }}>
        {m.lead}
      </p>

      <div className="tk-scanner-bar">
        {!connected ? (
          <button
            type="button"
            className="tk-btn tk-btn-primary"
            onClick={connect}
            disabled={state.kind === "requesting" || state.kind === "connecting"}
          >
            {state.kind === "requesting" || state.kind === "connecting"
              ? m.connecting
              : m.connect}
          </button>
        ) : (
          <>
            <button
              type="button"
              className="tk-btn tk-btn-primary"
              onClick={scan}
              disabled={busy}
            >
              {busy && !packages ? m.scanning : m.scan}
            </button>
            <button
              type="button"
              className="tk-btn tk-btn-ghost"
              onClick={disconnect}
              disabled={busy}
            >
              {m.disconnect}
            </button>
          </>
        )}
      </div>

      {error && <p className="tk-scanner-status is-error">{error}</p>}
      {state.kind === "error" && !error && (
        <p className="tk-scanner-status is-error">{m.connectFailed}</p>
      )}

      {packages && packages.length > 0 && (
        <>
          <div className="tk-modes" role="group" aria-label={m.modeLabel}>
            <button
              type="button"
              className={
                mode === "remove" ? "tk-mode is-active" : "tk-mode"
              }
              onClick={() => setMode("remove")}
            >
              {m.modeRemove}
            </button>
            <button
              type="button"
              className={
                mode === "disable" ? "tk-mode is-active" : "tk-mode"
              }
              onClick={() => setMode("disable")}
            >
              {m.modeDisable}
            </button>
          </div>
          <p className="tk-mode-hint">{m.modeHint}</p>

          <div className="tk-scanner-bar">
            <button
              type="button"
              className="tk-btn tk-btn-primary"
              onClick={apply}
              disabled={busy || selected.size === 0}
            >
              {m.apply}
            </button>
            <button
              type="button"
              className="tk-btn"
              onClick={selectSafe}
              disabled={busy || !packages.some((p) => p.entry?.tier === "recommended")}
            >
              {m.selectSafe}
            </button>
            <button
              type="button"
              className="tk-btn tk-btn-ghost"
              onClick={() => setSelected(new Set())}
              disabled={busy || selected.size === 0}
            >
              {m.clear}
            </button>
            <span className="tk-count">
              {interpolate(m.selected, { count: selected.size })}
            </span>
          </div>

          <h3 className="tk-h3" style={{ marginTop: 26 }}>
            {m.listHeading}
          </h3>
          <p className="tk-count" style={{ marginTop: 4 }}>
            {interpolate(m.found, { count: packages.length })}
          </p>

          <div className="tk-pkglist">
            {packages.map((p) => {
              const tier = tierOf(p);
              const locked = tier === "never";
              const isSelected = selected.has(p.id);
              const note = p.entry ? noteFor(locale, p.id) : "";
              return (
                <div
                  key={p.id}
                  className={
                    isSelected
                      ? "tk-pkg is-selected"
                      : locked
                        ? "tk-pkg is-locked"
                        : "tk-pkg"
                  }
                >
                  <input
                    type="checkbox"
                    className="tk-pkg-check"
                    checked={isSelected}
                    disabled={locked || busy}
                    onChange={() => toggle(p.id)}
                    aria-label={label(p.id)}
                  />
                  <div>
                    <div className="tk-pkg-name">{label(p.id)}</div>
                    <div className="tk-pkg-id tk-mono">{p.id}</div>
                    {note ? <p className="tk-pkg-note">{note}</p> : null}
                    {!p.entry ? (
                      <p className="tk-pkg-note">{m.unknownPackage}</p>
                    ) : null}
                  </div>
                  <span
                    className={
                      tier === UNKNOWN_TIER
                        ? "tk-tier tk-tier-unknown"
                        : `tk-tier tk-tier-${tier}`
                    }
                  >
                    {tier === UNKNOWN_TIER
                      ? "?"
                      : tierLabels[tier as PackageTier]}
                    {locked ? ` · ${m.notOffered}` : ""}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="tk-scanner-note">{m.privacyNote}</p>
        </>
      )}

      {packages && packages.length === 0 && (
        <p className="tk-scanner-status">{m.emptyDevice}</p>
      )}

      {results.length > 0 && (
        <>
          <h3 className="tk-h3" style={{ marginTop: 26 }}>
            {m.resultsHeading}
          </h3>
          <div className="tk-pkglist">
            {results.map((r, i) => (
              <div key={`${r.id}-${i}`} className="tk-pkg">
                <span
                  className={
                    r.ok ? "tk-tier tk-tier-recommended" : "tk-tier tk-tier-expert"
                  }
                >
                  {r.ok ? m.ok : m.failed}
                </span>
                <div>
                  <div className="tk-pkg-name">{r.id}</div>
                  {r.output ? (
                    <div className="tk-pkg-id tk-mono">{r.output}</div>
                  ) : null}
                </div>
                <span />
              </div>
            ))}
          </div>
        </>
      )}

      {changed.length > 0 && (
        <>
          <h3 className="tk-h3" style={{ marginTop: 26 }}>
            {m.undoHeading}
          </h3>
          <div className="tk-pkglist">
            {changed.map((c) => (
              <div key={c.id} className="tk-pkg">
                <span />
                <div>
                  <div className="tk-pkg-name">{c.id}</div>
                </div>
                <button
                  type="button"
                  className="tk-btn tk-btn-sm"
                  disabled={busy}
                  onClick={() => restore(c.id, c.mode)}
                >
                  {m.restore}
                </button>
              </div>
            ))}
          </div>
          <div className="tk-scanner-bar">
            <button
              type="button"
              className="tk-btn tk-btn-sm"
              disabled={busy}
              onClick={restoreAll}
            >
              {m.restoreAll}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
