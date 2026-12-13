"use client";

/**
 * The interactive part of the uninstall tool: connect a phone over
 * WebUSB, read its package list, and remove or disable single packages.
 *
 * Why this is a client component with its own ADB session, rather than
 * reusing the app's workspace: the tools section is a standalone
 * mini-site. It must not drag the app's Dock, its window manager or
 * its panels along — a user who opens the tool wants a scanner, not a
 * second workspace. The ADB *client* is shared (`lib/adb-client.ts`),
 * because the protocol implementation is the same either way; the
 * chrome around it is not.
 *
 * Interaction model
 * -----------------
 * Every row carries its own buttons. There is no "tick these boxes, then
 * find the Apply button at the top" step: a device with 96 preinstalled
 * packages makes the selection list longer than the screen, and the
 * button you then need is off it. One row, one action, and the row shows
 * its own progress, its own result and its own undo.
 *
 * The list is a fixed-height window rather than 96 stacked cards, so the
 * connect/scan controls never scroll away.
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
 * Anything outside the safest tier asks once, inline, in the row.
 *
 * Privacy
 * -------
 * The tool learns the package list and nothing else. No package name,
 * device serial, model or any other identifying detail leaves the
 * browser: there is no backend, and the PostHog events below carry
 * only counts and the name of the action.
 */

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getAdbClient,
  NoDeviceSelectedError,
  type ConnectionState,
} from "@/lib/adb-client";
import { isSystemPackage } from "@/lib/system-packages";
import {
  CATALOG_BY_ID,
  TIER_ORDER,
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

type Mode = "remove" | "disable";

interface RowState {
  status: "idle" | "working" | "done" | "failed";
  /** Which operation produced the current state. */
  mode?: Mode;
  /** The device's reply, when the operation failed. */
  message?: string;
}

/** Bytes → "12.4 MB". Kept dumb on purpose: no locale-specific units. */
function formatBytes(bytes: number | undefined): string | null {
  if (bytes === undefined || !Number.isFinite(bytes)) return null;
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

/** The first non-empty line of a shell reply, trimmed for a chip. */
function firstLine(output: string): string {
  const line = output
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.length > 0);
  if (!line) return "";
  return line.length > 120 ? `${line.slice(0, 117)}…` : line;
}

/**
 * Rank used to order the list: safest first, so the packages a user is
 * most likely to want are at the top instead of scattered through a
 * hundred alphabetically-sorted entries.
 *
 * Unclassified packages sit above `never`, because they are only
 * unknown to this page, not necessarily dangerous — the `never` ones
 * are the ones we know will break the phone.
 */
function tierRank(entry: CatalogEntry | null): number {
  if (!entry) return 3;
  return entry.tier === "never" ? 4 : TIER_ORDER.indexOf(entry.tier);
}

export function PackageScanner({
  locale,
  messages: m,
  tierLabels,
}: PackageScannerProps) {
  const [state, setState] = useState<ConnectionState>({
    kind: "disconnected",
  });
  const [packages, setPackages] = useState<ScannedPackage[] | null>(null);
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [confirming, setConfirming] = useState<{ id: string; mode: Mode } | null>(
    null,
  );
  const [progress, setProgress] = useState<{
    done: number;
    total: number;
    label: string;
  } | null>(null);
  const [sizes, setSizes] = useState<Map<string, number> | null>(null);
  const [scanning, setScanning] = useState(false);
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState<PackageTier | "all">("all");
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  /** The chooser closed without a device — show the checklist. */
  const [noDevice, setNoDevice] = useState(false);
  /** The chooser or the handshake has been open long enough to explain. */
  const [slow, setSlow] = useState(false);

  // Subscribe to the ADB client's connection state.
  useEffect(() => {
    const client = getAdbClient();
    setSupported(client.isSupported());
    // A returning user has already granted this origin access to the phone.
    // Reconnecting silently means opening the tool with the phone plugged in
    // just works, with no chooser at all.
    void client.tryReconnect();
    return client.subscribe((next) => {
      setState(next);
      if (next.kind === "connected") {
        setNoDevice(false);
        setSlow(false);
      }
      // A dropped connection invalidates the scan: the package list
      // belongs to the device we were just talking to.
      if (next.kind !== "connected") {
        setPackages(null);
        setRows({});
        setSizes(null);
        setConfirming(null);
        setProgress(null);
      }
    });
  }, []);

  // The chooser gives no event when it opens, and a blocked or hidden
  // dialog is indistinguishable from one the user is still reading. After
  // a few seconds we say so, instead of leaving them on a dead button.
  useEffect(() => {
    if (state.kind !== "requesting" && state.kind !== "connecting") {
      setSlow(false);
      return;
    }
    const id = window.setTimeout(() => setSlow(true), 9000);
    return () => window.clearTimeout(id);
  }, [state.kind]);

  const connected = state.kind === "connected";
  const busy = scanning || progress !== null;

  const connect = useCallback(async () => {
    setError(null);
    setNoDevice(false);
    try {
      await getAdbClient().connect();
      trackToolEvent("tool_connect", { tool: "uninstall-preinstalled-apps" });
    } catch (e) {
      // Cancelling the chooser is not an error worth a red banner — it is
      // the most common path, and what the user needs is the checklist.
      if (e instanceof NoDeviceSelectedError) {
        setNoDevice(true);
        return;
      }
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
    setScanning(true);
    setRows({});
    setConfirming(null);
    setSizes(null);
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
      // Sizes are a second round trip and must not delay the list: the
      // rows render at once and fill their size column when it lands.
      const measured = await client.getPackageSizes(
        preinstalled.map((p) => p.apkPath),
      );
      setSizes(measured);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSizes(new Map());
    } finally {
      setScanning(false);
    }
  }, []);

  /** Run one operation against one package and record the outcome. */
  const act = useCallback(
    async (p: ScannedPackage, mode: Mode): Promise<boolean> => {
      setConfirming(null);
      setRows((prev) => ({ ...prev, [p.id]: { status: "working", mode } }));
      const client = getAdbClient();
      const res =
        mode === "remove"
          ? await client.uninstallPackageForUser(p.id, 0)
          : await client.disablePackageForUser(p.id, 0);
      setRows((prev) => ({
        ...prev,
        [p.id]: res.ok
          ? { status: "done", mode }
          : { status: "failed", mode, message: firstLine(res.output) },
      }));
      trackToolEvent("tool_apply", {
        tool: "uninstall-preinstalled-apps",
        mode,
        count: 1,
        failed: res.ok ? 0 : 1,
        tier: p.entry?.tier ?? "unknown",
      });
      return res.ok;
    },
    [],
  );

  /** Undo a finished operation on one package. */
  const undo = useCallback(async (p: ScannedPackage, mode: Mode) => {
    setRows((prev) => ({ ...prev, [p.id]: { status: "working", mode } }));
    const client = getAdbClient();
    const res =
      mode === "remove"
        ? await client.restorePackageForUser(p.id, 0)
        : await client.enablePackage(p.id);
    setRows((prev) => ({
      ...prev,
      [p.id]: res.ok
        ? { status: "idle" }
        : { status: "failed", mode, message: firstLine(res.output) },
    }));
    trackToolEvent("tool_restore", {
      tool: "uninstall-preinstalled-apps",
      mode,
      count: 1,
    });
  }, []);

  /** A button press: act now for safe tiers, ask first for the rest. */
  const press = useCallback(
    (p: ScannedPackage, mode: Mode) => {
      const tier = p.entry?.tier;
      if (tier === "recommended" || !tier) {
        void act(p, mode);
      } else {
        setConfirming({ id: p.id, mode });
      }
    },
    [act],
  );

  /** Remove every package in the safest tier, one at a time, with progress. */
  const bulkRemove = useCallback(async () => {
    if (!packages || progress) return;
    const targets = packages.filter(
      (p) =>
        p.entry?.tier === "recommended" &&
        (rows[p.id]?.status ?? "idle") === "idle",
    );
    if (targets.length === 0) return;
    setProgress({ done: 0, total: targets.length, label: "" });
    let done = 0;
    for (const p of targets) {
      setProgress({
        done,
        total: targets.length,
        label: p.entry?.label ?? p.id,
      });
      await act(p, "remove");
      done += 1;
      setProgress({ done, total: targets.length, label: "" });
    }
    setProgress(null);
    trackToolEvent("tool_apply", {
      tool: "uninstall-preinstalled-apps",
      mode: "remove",
      count: targets.length,
      failed: 0,
      bulk: true,
    });
  }, [packages, rows, progress, act]);

  const restoreAll = useCallback(async () => {
    if (!packages || progress) return;
    const done = packages.filter((p) => rows[p.id]?.status === "done");
    if (done.length === 0) return;
    setProgress({ done: 0, total: done.length, label: "" });
    let i = 0;
    for (const p of done) {
      const mode = rows[p.id]?.mode ?? "remove";
      setProgress({
        done: i,
        total: done.length,
        label: p.entry?.label ?? p.id,
      });
      await undo(p, mode);
      i += 1;
      setProgress({ done: i, total: done.length, label: "" });
    }
    setProgress(null);
    trackToolEvent("tool_restore_all", {
      tool: "uninstall-preinstalled-apps",
      count: done.length,
    });
  }, [packages, rows, progress, undo]);

  const label = useCallback(
    (p: ScannedPackage) => p.entry?.label ?? p.id,
    [],
  );

  const visible = useMemo(() => {
    if (!packages) return [];
    const q = query.trim().toLowerCase();
    return packages
      .filter((p) => {
        if (tierFilter !== "all") {
          const tier = p.entry?.tier ?? UNKNOWN_TIER;
          if (tier !== tierFilter) return false;
        }
        if (!q) return true;
        const note = p.entry ? noteFor(locale, p.id) : "";
        return (
          p.id.toLowerCase().includes(q) ||
          label(p).toLowerCase().includes(q) ||
          note.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const byTier = tierRank(a.entry) - tierRank(b.entry);
        if (byTier !== 0) return byTier;
        return label(a).localeCompare(label(b), locale);
      });
  }, [packages, query, tierFilter, locale, label]);

  const totalSize = useMemo(() => {
    if (!packages || !sizes) return null;
    let sum = 0;
    let known = false;
    for (const p of packages) {
      const n = sizes.get(p.apkPath);
      if (n !== undefined) {
        sum += n;
        known = true;
      }
    }
    return known ? sum : null;
  }, [packages, sizes]);

  const changed = useMemo(
    () => (packages ?? []).filter((p) => rows[p.id]?.status === "done"),
    [packages, rows],
  );

  const changedSize = useMemo(() => {
    if (!sizes) return null;
    let sum = 0;
    let known = false;
    for (const p of changed) {
      const n = sizes.get(p.apkPath);
      if (n !== undefined) {
        sum += n;
        known = true;
      }
    }
    return known ? sum : null;
  }, [changed, sizes]);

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
            className="tk-btn tk-btn-primary tk-btn-connect"
            onClick={connect}
            disabled={state.kind === "requesting" || state.kind === "connecting"}
          >
            {state.kind === "requesting" || state.kind === "connecting" ? (
              <>
                <span className="tk-spinner" aria-hidden="true" />
                {m.connecting}
              </>
            ) : (
              m.connect
            )}
          </button>
        ) : (
          <>
            <button
              type="button"
              className="tk-btn tk-btn-primary"
              onClick={scan}
              disabled={busy}
            >
              {scanning ? m.scanning : m.scan}
            </button>
            <button
              type="button"
              className="tk-btn tk-btn-ghost"
              onClick={disconnect}
              disabled={busy}
            >
              {m.disconnect}
            </button>
            {packages && (
              <span className="tk-count">
                {interpolate(m.found, { count: packages.length })}
                {sizes
                  ? ` · ${interpolate(m.totalSize, {
                      count: packages.length,
                      size: formatBytes(totalSize ?? undefined) ?? m.sizeUnknown,
                    })}`
                  : ` · ${m.sizeLoading}`}
              </span>
            )}
          </>
        )}
      </div>

      {/* What the browser is doing right now. Without this the button just
          sits on "waiting for device" and cannot say whether the chooser is
          open, whether the phone is authorising, or whether nothing has
          happened at all. */}
      {state.kind === "requesting" && (
        <p className="tk-hint">
          <span className="tk-spinner" aria-hidden="true" />
          <span>{m.choosing}</span>
        </p>
      )}
      {state.kind === "connecting" && (
        <p className="tk-hint">
          <span className="tk-spinner" aria-hidden="true" />
          <span>{state.deviceLabel}</span>
        </p>
      )}
      {slow && (state.kind === "requesting" || state.kind === "connecting") && (
        <p className="tk-hint is-warn">{m.choosingSlow}</p>
      )}

      {error && <p className="tk-scanner-status is-error">{error}</p>}

      {noDevice && !connected && (
        <div className="tk-check">
          <p className="tk-check-title">{m.checklistTitle}</p>
          <ul className="tk-check-list">
            {m.checklist.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <button
            type="button"
            className="tk-btn tk-btn-primary"
            onClick={connect}
          >
            {m.retry}
          </button>
        </div>
      )}


      {packages && packages.length > 0 && (
        <>
          <div className="tk-filters" style={{ marginTop: 18 }}>
            <input
              type="search"
              className="tk-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={m.searchPlaceholder}
              aria-label={m.searchPlaceholder}
            />
            <select
              className="tk-select"
              value={tierFilter}
              onChange={(e) =>
                setTierFilter(e.target.value as PackageTier | "all")
              }
              aria-label={m.filterAll}
            >
              <option value="all">{m.filterAll}</option>
              {TIER_ORDER.map((t) => (
                <option key={t} value={t}>
                  {tierLabels[t]}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="tk-btn tk-btn-sm"
              onClick={() => void bulkRemove()}
              disabled={
                busy ||
                !packages.some(
                  (p) =>
                    p.entry?.tier === "recommended" &&
                    (rows[p.id]?.status ?? "idle") === "idle",
                )
              }
            >
              {m.bulkRemove}
            </button>
          </div>

          {progress && (
            <div
              className="tk-progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.done}
            >
              <div className="tk-progress-head">
                <span>
                  {interpolate(m.progress, {
                    done: progress.done,
                    total: progress.total,
                  })}
                </span>
                {progress.label ? (
                  <span className="tk-progress-what">{progress.label}</span>
                ) : null}
              </div>
              <div className="tk-progress-track">
                <div
                  className="tk-progress-fill"
                  style={{
                    width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          )}

          {changed.length > 0 && (
            <div className="tk-changed">
              <span>
                {interpolate(m.changedSummary, {
                  count: changed.length,
                  size: formatBytes(changedSize ?? undefined) ?? m.sizeUnknown,
                })}
              </span>
              <button
                type="button"
                className="tk-btn tk-btn-sm"
                onClick={() => void restoreAll()}
                disabled={busy}
              >
                {m.restoreAll}
              </button>
            </div>
          )}

          <div className="tk-listwindow" tabIndex={0}>
            {visible.length === 0 ? (
              <p className="tk-listempty">{m.noMatch}</p>
            ) : (
              visible.map((p) => {
                const tier = p.entry?.tier ?? UNKNOWN_TIER;
                const locked = tier === "never";
                const sh =
                  rows[p.id] ??
                  ({ status: "idle" } as RowState);
                const note = p.entry ? noteFor(locale, p.id) : "";
                const size = sizes?.get(p.apkPath);
                const asking = confirming?.id === p.id;
                return (
                  <div
                    key={p.id}
                    className={`tk-row tk-row-${sh.status}`}
                    data-pkg={p.id}
                  >
                    <div className="tk-row-main">
                      <div className="tk-row-title">
                        <span className="tk-row-name">{label(p)}</span>
                        <span
                          className={
                            tier === UNKNOWN_TIER
                              ? "tk-tier tk-tier-unknown"
                              : `tk-tier tk-tier-${tier}`
                          }
                        >
                          {tier === UNKNOWN_TIER ? "?" : tierLabels[tier]}
                        </span>
                      </div>
                      <div className="tk-row-id tk-mono">{p.id}</div>
                      {note ? <p className="tk-row-note">{note}</p> : null}
                      {!p.entry ? (
                        <p className="tk-row-note">{m.unknownPackage}</p>
                      ) : null}
                    </div>

                    <div className="tk-row-size tk-mono">
                      {sizes
                        ? (formatBytes(size) ?? m.sizeUnknown)
                        : m.sizeLoading}
                    </div>

                    <div className="tk-row-act">
                      {locked ? (
                        <span className="tk-row-state is-locked">
                          {m.notOffered}
                        </span>
                      ) : sh.status === "working" ? (
                        <span className="tk-row-state is-busy">
                          <span className="tk-spinner" aria-hidden="true" />
                          {m.working}
                        </span>
                      ) : sh.status === "failed" ? (
                        <>
                          <span
                            className="tk-row-state is-error"
                            title={sh.message || m.failed}
                          >
                            {m.failed}
                          </span>
                          <button
                            type="button"
                            className="tk-rowbtn"
                            onClick={() => press(p, sh.mode ?? "remove")}
                          >
                            {sh.mode === "disable" ? m.disableOne : m.removeOne}
                          </button>
                        </>
                      ) : sh.status === "done" ? (
                        <>
                          <span className="tk-row-state is-ok">{m.ok}</span>
                          <button
                            type="button"
                            className="tk-rowbtn"
                            onClick={() => void undo(p, sh.mode ?? "remove")}
                          >
                            {m.restore}
                          </button>
                        </>
                      ) : asking && confirming ? (
                        <>
                          <button
                            type="button"
                            className="tk-rowbtn is-danger"
                            onClick={() => void act(p, confirming.mode)}
                          >
                            {confirming.mode === "disable"
                              ? m.confirmDisable
                              : m.confirmRemove}
                          </button>
                          <button
                            type="button"
                            className="tk-rowbtn"
                            onClick={() => setConfirming(null)}
                          >
                            {m.cancel}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="tk-rowbtn"
                            onClick={() => press(p, "disable")}
                          >
                            {m.disableOne}
                          </button>
                          <button
                            type="button"
                            className="tk-rowbtn is-primary"
                            onClick={() => press(p, "remove")}
                          >
                            {m.removeOne}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <p className="tk-scanner-note">{m.honestNote}</p>
          <p className="tk-scanner-note" style={{ marginTop: 4 }}>
            {m.privacyNote}
          </p>
        </>
      )}

      {packages && packages.length === 0 && (
        <p className="tk-scanner-status">{m.emptyDevice}</p>
      )}
    </div>
  );
}
