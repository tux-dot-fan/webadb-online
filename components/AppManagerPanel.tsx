"use client";

// ── AppManagerPanel ─────────────────────────────────────────────────────────
//
// Comprehensive installed-app manager. Lists every package on the device
// (system + third-party), shows a generated avatar tile with label and
// package name, and lets the user:
//
//   • filter by All / System / Third-party / Disabled
//   • search by label or package name
//   • sort by label / size / install date
//   • launch, disable, enable, clear data, uninstall
//   • inspect permissions and grant/revoke runtime permissions
//
// Icons: the row list shows a colored-letter avatar (zero-cost, instant
// render for 200+ rows). When the user selects a row, the detail pane
// mounts a single <DetailIcon> that fetches the real launcher icon via
// `adb shell unzip -Z1 <apk> | grep ic_launcher` + `unzip -p <apk> <res>`.
// The module-level promise cache keyed by APK path means re-selecting a
// package is instant. Falls back to the colored-letter avatar on failure.

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { SplitHandle, useSplitWidth } from "@/components/SplitHandle";
import {
  getAdbClient,
  type AdbSession,
  type AppComponent,
  type PackageInfo,
  type PackageMeta,
  type PackageDetails,
} from "@/lib/adb-client";
import { useI18n } from "@/lib/i18n/provider";
import { isSystemPackage } from "@/lib/system-packages";
import { ApkInspector } from "@/components/ApkInspector";

interface Props {
  session: AdbSession;
}

type FilterMode = "all" | "system" | "user" | "disabled";
type SortMode = "label" | "size" | "install";

interface Row {
  pkg: PackageInfo;
  meta: PackageMeta | null;
  /** Total APK size in bytes, lazily fetched. */
  size: number | null;
  /** Per-app dumpsys details, lazily fetched. */
  details: PackageDetails | null;
  /** True once both async fields are populated (or have failed). */
  ready: boolean;
}

// ── Avatar / colour helpers ─────────────────────────────────────────────────

/**
 * Pick a deterministic background colour for a package. Hue comes from a
 * hash of the name so the same app always gets the same colour; sat/light
 * are fixed in the pleasant range.
 */
function avatarColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const hue = h % 360;
  return `hsl(${hue}, 55%, 55%)`;
}

/** First letter for an avatar. Falls back to "?" for empty labels. */
function avatarLetter(label: string, pkg: string): string {
  const trimmed = label.trim();
  if (trimmed.length > 0) {
    // Use the first grapheme (so emoji and CJK render as a single tile).
    const cp = trimmed.codePointAt(0);
    if (cp !== undefined) return String.fromCodePoint(cp).toUpperCase();
  }
  // Fallback to the package's first letter (e.g. "c" for com.example.app).
  const seg = pkg.split(".").filter(Boolean);
  const last = seg[seg.length - 1] ?? pkg;
  return (last[0] ?? "?").toUpperCase();
}

/** Format a byte count as a short human string ("12.4 MB"). */
function formatBytes(n: number | null): string {
  if (n === null) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

/**
 * Detect the MIME type from the first few bytes of an icon payload, so the
 * browser tags the Blob correctly and `<img>` decodes without sniffing.
 */
function iconMime(bytes: Uint8Array): string {
  if (bytes.length >= 4 &&
      bytes[0] === 0x89 && bytes[1] === 0x50 &&
      bytes[2] === 0x4E && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return "image/jpeg";
  if (bytes.length >= 12 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  return "application/octet-stream";
}

/**
 * Module-level icon cache. Keyed by APK path so the detail pane and any
 * future detail surfaces (search results, deep-link previews) for the same
 * package share one ADB round-trip.
 *
 * Value is the promise (not the bytes) so concurrent callers all await the
 * same `unzip -p` invocation instead of fanning out N requests.
 *
 * We deliberately do NOT use this for the row list — see {@link RowAvatar}
 * below for why.
 */
const iconFetchCache = new Map<string, Promise<Uint8Array | null>>();

// Limit concurrent device-side icon extractions. The list can contain 200+
// rows; without a queue, scrolling past them would spawn hundreds of
// `unzip -Z1` / `unzip -p` shell commands at once.
const ICON_CONCURRENCY = 4;
let iconActive = 0;
const iconWaiters: Array<() => void> = [];

function acquireIconSlot(): Promise<() => void> {
  return new Promise((resolve) => {
    const grant = () => {
      iconActive++;
      let released = false;
      resolve(() => {
        if (released) return;
        released = true;
        iconActive--;
        const next = iconWaiters.shift();
        if (next) next();
      });
    };
    if (iconActive < ICON_CONCURRENCY) grant();
    else iconWaiters.push(grant);
  });
}

// Icons resolved by the on-device PackageManager helper are requested in
// short bursts: visible rows mount together, and one helper invocation can
// return all of them. A per-row app_process call would add ~0.5–1s each.
const helperIconCache = new Map<string, Uint8Array | null>();
const helperIconWaiters = new Map<
  string,
  Array<(bytes: Uint8Array | null) => void>
>();
let helperIconTimer: ReturnType<typeof setTimeout> | null = null;
const HELPER_ICON_BATCH = 24;

function fetchHelperIcon(packageName: string): Promise<Uint8Array | null> {
  if (helperIconCache.has(packageName)) {
    return Promise.resolve(helperIconCache.get(packageName) ?? null);
  }
  return new Promise((resolve) => {
    const list = helperIconWaiters.get(packageName) ?? [];
    list.push(resolve);
    helperIconWaiters.set(packageName, list);
    if (helperIconTimer !== null) return;
    helperIconTimer = setTimeout(() => {
      helperIconTimer = null;
      void flushHelperIcons();
    }, 30);
  });
}

async function flushHelperIcons() {
  const all = [...helperIconWaiters.entries()];
  helperIconWaiters.clear();
  for (let offset = 0; offset < all.length; offset += HELPER_ICON_BATCH) {
    const chunk = all.slice(offset, offset + HELPER_ICON_BATCH);
    const names = chunk.map(([pkg]) => pkg);
    let results: Record<string, Uint8Array> = {};
    try {
      results = await getAdbClient().getPackageIconsFromAppIndex(names);
    } catch {
      results = {};
    }
    for (const [pkg, waiters] of chunk) {
      const bytes = results[pkg] ?? null;
      helperIconCache.set(pkg, bytes);
      for (const resolve of waiters) resolve(bytes);
    }
  }
}

function fetchIcon(packageName: string, apkPath: string): Promise<Uint8Array | null> {
  const key = `${packageName}|${apkPath}`;
  let p = iconFetchCache.get(key);
  if (!p) {
    p = acquireIconSlot()
      .then(async (release) => {
        try {
          // Preferred: PackageManager helper — resolves adaptive icons too.
          const viaHelper = await fetchHelperIcon(packageName);
          if (viaHelper) return viaHelper;
          return await getAdbClient().getPackageIcon(apkPath);
        } catch (err) {
          // Keep the failure visible in DevTools: missing `unzip`,
          // adaptive-only XML icons, or a bad APK path all look alike here.
          // eslint-disable-next-line no-console
          console.warn(`[AppIcon] failed for ${packageName} (${apkPath})`, err);
          return null;
        } finally {
          release();
        }
      });
    iconFetchCache.set(key, p);
  }
  return p;
}

/**
 * App icon: shows the coloured-letter placeholder immediately, then swaps
 * in the real launcher raster once the row scrolls near the viewport.
 * The IntersectionObserver + promise cache keep a 200-app list lazy.
 */
function AppIcon({
  packageName,
  apkPath,
  colour,
  letter,
  large = false,
}: {
  packageName: string;
  apkPath: string;
  colour: string;
  letter: string;
  large?: boolean;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (visible) return;
    const el = wrapRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "240px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let url: string | null = null;
    fetchIcon(packageName, apkPath)
      .then((bytes) => {
        if (cancelled || !bytes) return;
        // Copy into a fresh ArrayBuffer so BlobPart gets a concrete
        // ArrayBuffer (TS 5.x's BlobPart rejects a SharedArrayBuffer view).
        const ab = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(ab).set(bytes);
        const blob = new Blob([ab], { type: iconMime(bytes) });
        url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch((err) => {
        // eslint-disable-next-line no-console
        console.warn(`[AppIcon] failed for ${apkPath}`, err);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [visible, packageName, apkPath]);

  return (
    <span
      ref={wrapRef}
      className={`apps-avatar${large ? " apps-avatar-lg" : ""}`}
      style={{ background: colour }}
      aria-hidden
    >
      {src ? <img src={src} alt="" draggable={false} /> : letter}
    </span>
  );
}

/** Format an ISO timestamp as a short date. */
function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toISOString().slice(0, 10);
}

// ── Component ───────────────────────────────────────────────────────────────

export function AppManagerPanel({ session: _session }: Props) {
  const { t } = useI18n();
  const [apps, setApps] = useState<PackageInfo[] | null>(null);
  const [rowMeta, setRowMeta] = useState<Record<string, PackageMeta | null>>({});
  const [rowSize, setRowSize] = useState<Record<string, number | null>>({});
  const [rowDetails, setRowDetails] = useState<Record<string, PackageDetails | null>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const [filter, setFilter] = useState<FilterMode>("user");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortMode>("label");
  const [selected, setSelected] = useState<string | null>(null);

  // The package list / detail split can be dragged either way.
  const split = useSplitWidth({
    key: "appmanager",
    initial: 380,
    min: 220,
    max: 720,
    getBaseWidth: () => listRef.current?.offsetWidth ?? 0,
  });
  const listRef = useRef<HTMLDivElement>(null);

  // ── Initial load ────────────────────────────────────────────────────────
  const refresh = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const client = getAdbClient();
      const [list, helperMeta] = await Promise.all([
        client.listInstalledPackages(),
        client.getInstalledAppMeta(),
      ]);
      setApps(list);
      // Labels/versions/icons come from the on-device PackageManager helper
      // in one shot; aapt2 is only a fallback for packages it missed.
      setRowMeta(helperMeta);
      setRowSize({});
      setRowDetails({});
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // ── Lazy per-row enrichment ─────────────────────────────────────────────
  // For each visible row we fetch aapt2 metadata, size, and dumpsys
  // details in parallel. Each is cached so re-renders don't re-fetch.
  const inflight = useRef<Set<string>>(new Set());

  const ensureRowEnriched = useCallback(async (pkg: string, apkPath: string) => {
    if (inflight.current.has(pkg)) return;
    inflight.current.add(pkg);

    // Fire all three in parallel; each updates its own cache slice.
    const promises: Promise<void>[] = [];

    if (!(pkg in rowMeta)) {
      promises.push(
        getAdbClient()
          .getPackageMeta(apkPath)
          .then((m) => setRowMeta((p) => ({ ...p, [pkg]: m })))
          .catch(() => setRowMeta((p) => ({ ...p, [pkg]: null }))),
      );
    }
    if (!(pkg in rowSize)) {
      promises.push(
        getAdbClient()
          .getPackageSize(apkPath)
          .then((s) => setRowSize((p) => ({ ...p, [pkg]: s })))
          .catch(() => setRowSize((p) => ({ ...p, [pkg]: null }))),
      );
    }
    if (!(pkg in rowDetails)) {
      promises.push(
        getAdbClient()
          .getPackageDetails(pkg)
          .then((d) => setRowDetails((p) => ({ ...p, [pkg]: d })))
          .catch(() => setRowDetails((p) => ({ ...p, [pkg]: null }))),
      );
    }

    if (promises.length === 0) {
      inflight.current.delete(pkg);
      return;
    }
    await Promise.all(promises);
    inflight.current.delete(pkg);
  }, [rowMeta, rowSize, rowDetails]);

  // ── Filtering + sorting ─────────────────────────────────────────────────
  const visibleRows = useMemo<Row[]>(() => {
    if (!apps) return [];
    const needle = search.trim().toLowerCase();
    const rows: Row[] = [];
    for (const pkg of apps) {
      const meta = rowMeta[pkg.packageName] ?? null;
      const details = rowDetails[pkg.packageName] ?? null;
      const label = meta?.label || pkg.packageName;
      if (needle && !label.toLowerCase().includes(needle)
          && !pkg.packageName.toLowerCase().includes(needle)) {
        continue;
      }
      const isSystem = isSystemPackage(pkg.apkPath);
      const isDisabled = details ? !details.enabled : false;
      if (filter === "system" && !isSystem) continue;
      if (filter === "user" && isSystem) continue;
      if (filter === "disabled" && !isDisabled) continue;
      rows.push({
        pkg,
        meta,
        size: rowSize[pkg.packageName] ?? null,
        details,
        ready: pkg.packageName in rowMeta
            && pkg.packageName in rowSize
            && pkg.packageName in rowDetails,
      });
    }
    rows.sort((a, b) => {
      if (sort === "size") {
        return (b.size ?? -1) - (a.size ?? -1);
      }
      if (sort === "install") {
        const ad = a.details?.firstInstallTime ?? "";
        const bd = b.details?.firstInstallTime ?? "";
        return bd.localeCompare(ad);
      }
      // label
      const al = (a.meta?.label || a.pkg.packageName).toLowerCase();
      const bl = (b.meta?.label || b.pkg.packageName).toLowerCase();
      return al.localeCompare(bl);
    });
    return rows;
  }, [apps, rowMeta, rowSize, rowDetails, search, filter, sort]);

  // Auto-enrich visible rows once they're rendered, up to a concurrency
  // limit so we don't DDoS the device with 200 simultaneous aapt2 calls.
  useEffect(() => {
    let cancelled = false;
    const queue: { pkg: string; apkPath: string }[] = [];
    for (const r of visibleRows) {
      if (!r.ready) queue.push({ pkg: r.pkg.packageName, apkPath: r.pkg.apkPath });
    }
    const CONCURRENCY = 6;
    let cursor = 0;
    const workers = Array.from({ length: CONCURRENCY }, () => (async () => {
      while (!cancelled) {
        const next = queue[cursor++];
        if (!next) return;
        await ensureRowEnriched(next.pkg, next.apkPath);
      }
    })());
    void Promise.all(workers);
    return () => { cancelled = true; };
  }, [visibleRows, ensureRowEnriched]);

  // ── Selected row ────────────────────────────────────────────────────────
  const selectedRow = useMemo<Row | null>(() => {
    if (!selected || !apps) return null;
    const inVisible = visibleRows.find((r) => r.pkg.packageName === selected);
    if (inVisible) return inVisible;
    const pkgInfo = apps.find((p) => p.packageName === selected);
    if (!pkgInfo) return null;
    return {
      pkg: pkgInfo,
      meta: rowMeta[selected] ?? null,
      size: rowSize[selected] ?? null,
      details: rowDetails[selected] ?? null,
      ready: selected in rowMeta && selected in rowSize && selected in rowDetails,
    };
  }, [selected, visibleRows, apps, rowMeta, rowSize, rowDetails]);

  // Ensure selected is always enriched (so the detail panel has data).
  useEffect(() => {
    if (!selectedRow) return;
    void ensureRowEnriched(selectedRow.pkg.packageName, selectedRow.pkg.apkPath);
  }, [selectedRow, ensureRowEnriched]);

  // ── Action handlers ─────────────────────────────────────────────────────
  const [pending, setPending] = useState<string | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{
    pkg: string;
    x: number;
    y: number;
  } | null>(null);

  const action = useCallback(
    async (kind: "launch" | "launchActivity" | "disable" | "enable" | "clear" | "uninstall", pkg: string, extra?: { className?: string }) => {
      setPending(`${kind}:${pkg}`);
      setError(null);
      try {
        const client = getAdbClient();
        switch (kind) {
          case "launch":
            await client.launchPackage(pkg);
            setStatus(t("Launched {0}", { 0: pkg }));
            break;
          case "launchActivity": {
            if (!extra?.className) throw new Error("launchActivity needs a className");
            await client.launchActivity(pkg, extra.className);
            setStatus(t("Started {0}", { 0: extra.className }));
            break;
          }
          case "disable": {
            const ok = await client.setPackageEnabled(pkg, false);
            if (!ok) throw new Error("pm disable failed");
            setStatus(t("Disabled {0}", { 0: pkg }));
            // Invalidate cached details so the row reflects the change.
            setRowDetails((d) => ({ ...d, [pkg]: null }));
            break;
          }
          case "enable": {
            const ok = await client.setPackageEnabled(pkg, true);
            if (!ok) throw new Error("pm enable failed");
            setStatus(t("Enabled {0}", { 0: pkg }));
            setRowDetails((d) => ({ ...d, [pkg]: null }));
            break;
          }
          case "clear": {
            const ok = await client.clearAppData(pkg);
            if (!ok) throw new Error("pm clear failed");
            setStatus(t("Cleared data for {0}", { 0: pkg }));
            break;
          }
          case "uninstall": {
            const ok = await client.uninstallPackage(pkg);
            if (!ok) throw new Error("pm uninstall failed");
            setStatus(t("Uninstalled {0}", { 0: pkg }));
            // Drop from the package list.
            setApps((prev) => prev?.filter((p) => p.packageName !== pkg) ?? null);
            if (selected === pkg) setSelected(null);
            break;
          }
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setPending(null);
      }
    },
    [selected],
  );

  // ── Permission toggle (called from the detail panel) ────────────────────
  const togglePermission = useCallback(
    async (pkg: string, perm: string, grant: boolean) => {
      setPending(`perm:${pkg}:${perm}`);
      setError(null);
      try {
        const ok = await getAdbClient().setPermission(pkg, perm, grant);
        if (!ok) throw new Error(`pm ${grant ? "grant" : "revoke"} failed`);
        setStatus(grant ? t("Granted {0}", { 0: perm }) : t("Revoked {0}", { 0: perm }));
        // Refetch details so the granted set stays in sync.
        setRowDetails((d) => ({ ...d, [pkg]: null }));
        await getAdbClient().getPackageDetails(pkg).then((fresh) => {
          if (fresh) setRowDetails((d) => ({ ...d, [pkg]: fresh }));
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setPending(null);
      }
    },
    [],
  );

  // ── Context menu outside-click dismissal ────────────────────────────────
  useEffect(() => {
    if (!ctxMenu) return;
    const close = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el?.closest(".apps-ctx-menu")) setCtxMenu(null);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [ctxMenu]);

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="apps-manager">
      {/* ── Toolbar ───────────────────────────────────────────────── */}
      <header className="apps-toolbar">
        <div className="apps-filter-chips">
          {(["all", "user", "system", "disabled"] as FilterMode[]).map((m) => (
            <button
              key={m}
              type="button"
              className={`apps-chip${filter === m ? " is-active" : ""}`}
              onClick={() => setFilter(m)}
            >
              {(m === "all" ? t("All") : (m === "user" ? t("Third-party") : (m === "system" ? t("System") : t("Disabled"))))}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="apps-search"
          placeholder={t("Search apps…")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="apps-sort"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortMode)}
          aria-label={t("Sort")}
        >
          <option value="label">{t("Sort by name")}</option>
          <option value="size">{t("Sort by size")}</option>
          <option value="install">{t("Sort by install date")}</option>
        </select>
        <button
          type="button"
          className="apps-refresh"
          onClick={() => void refresh()}
          disabled={busy}
          title={t("Reload package list")}
        >
          {busy ? "…" : "↻"}
        </button>
      </header>

      {status && (
        <div className="banner info" style={{ margin: "0 0 8px" }}>
          {status}
        </div>
      )}
      {error && (
        <div className="banner error" style={{ margin: "0 0 8px" }}>
          {error}
        </div>
      )}

      <div className="apps-body">
        {/* ── Left: list ──────────────────────────────────────────── */}
        <div
          className="apps-list"
          ref={listRef}
          style={{ flex: `0 0 ${split.width}px` }}
        >
          {!apps && !error && (
            <div className="muted" style={{ padding: "14px 12px" }}>
              {t("Loading package list…")}</div>
          )}
          {apps && visibleRows.length === 0 && (
            <div className="muted" style={{ padding: "14px 12px" }}>
              {t("No apps match your filter.")}</div>
          )}
          {visibleRows.map((r) => {
            const isSelected = r.pkg.packageName === selected;
            const letter = avatarLetter(r.meta?.label ?? "", r.pkg.packageName);
            const colour = avatarColor(r.pkg.packageName);
            const label = r.meta?.label || r.pkg.packageName;
            const isSystem = isSystemPackage(r.pkg.apkPath);
            const isDisabled = r.details ? !r.details.enabled : false;
            return (
              <button
                key={r.pkg.packageName}
                type="button"
                className={`apps-row${isSelected ? " is-selected" : ""}`}
                onClick={() => setSelected(r.pkg.packageName)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setSelected(r.pkg.packageName);
                  setCtxMenu({ pkg: r.pkg.packageName, x: e.clientX, y: e.clientY });
                }}
              >
                <AppIcon packageName={r.pkg.packageName} apkPath={r.pkg.apkPath} colour={colour} letter={letter} />
                <span className="apps-row-text">
                  <span className="apps-row-label">{label}</span>
                  <span className="apps-row-pkg">{r.pkg.packageName}</span>
                </span>
                <span className="apps-row-meta">
                  {isSystem && <span className="apps-badge apps-badge-system">sys</span>}
                  {isDisabled && <span className="apps-badge apps-badge-disabled">off</span>}
                  <span className="apps-row-size">{formatBytes(r.size)}</span>
                </span>
              </button>
            );
          })}
        </div>

        <SplitHandle
          anchorRef={listRef}
          onDragStart={split.onDragStart}
          onDrag={split.onDrag}
          onNudge={split.onNudge}
          onDragEnd={split.onDragEnd}
          onReset={split.onReset}
          label={t("Resize the app list column")}
        />

        {/* ── Right: detail ───────────────────────────────────────── */}
        {selectedRow ? (
          <AppDetail
            key={selectedRow.pkg.packageName}
            row={selectedRow}
            pending={pending}
            onLaunch={() => void action("launch", selectedRow.pkg.packageName)}
            onLaunchActivity={(className) => void action(
              "launchActivity",
              selectedRow.pkg.packageName,
              { className },
            )}
            onToggle={() => void action(
              selectedRow.details?.enabled ? "disable" : "enable",
              selectedRow.pkg.packageName,
            )}
            onClear={() => void action("clear", selectedRow.pkg.packageName)}
            onUninstall={() => void action("uninstall", selectedRow.pkg.packageName)}
            onTogglePermission={(perm, grant) => void togglePermission(
              selectedRow.pkg.packageName, perm, grant,
            )}
          />
        ) : (
          <div className="apps-detail apps-detail-empty">
            <div className="apps-empty-icon">📱</div>
            <p>{t("Select an app to view its details.")}</p>
          </div>
        )}
      </div>

      {/* ── Right-click context menu ──────────────────────────────── */}
      {ctxMenu && (
        <div
          className="apps-ctx-menu"
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          role="menu"
        >
          <ContextItem
            onClick={() => {
              void action("launch", ctxMenu.pkg);
              setCtxMenu(null);
            }}
          >
            {t("▶ Launch")}</ContextItem>
          {(() => {
            const r = visibleRows.find((x) => x.pkg.packageName === ctxMenu.pkg);
            const enabled = r?.details?.enabled ?? true;
            return (
              <ContextItem
                onClick={() => {
                  void action(enabled ? "disable" : "enable", ctxMenu.pkg);
                  setCtxMenu(null);
                }}
              >
                {(enabled ? t("⊘ Disable") : t("✓ Enable"))}
              </ContextItem>
            );
          })()}
          <ContextItem
            onClick={() => {
              void action("clear", ctxMenu.pkg);
              setCtxMenu(null);
            }}
          >
            {t("🧹 Clear data")}</ContextItem>
          <div className="apps-ctx-sep" />
          <ContextItem
            danger
            onClick={() => {
              if (confirm(t("Uninstall {0}? This cannot be undone.", { 0: ctxMenu.pkg }))) {
                void action("uninstall", ctxMenu.pkg);
              }
              setCtxMenu(null);
            }}
          >
            {t("🗑 Uninstall")}</ContextItem>
        </div>
      )}
    </div>
  );
}

// ── Detail panel ────────────────────────────────────────────────────────────

interface AppDetailProps {
  row: Row;
  pending: string | null;
  onLaunch: () => void;
  /**
   * Launch a specific Activity (deep-link). The className comes from
   * dumpsys and is already in `<pkg>/<class>` form, so we pass it
   * straight to `am start -n`. We don't surface a similar hook for
   * services / receivers / providers because Android doesn't have a
   * simple CLI to start a service or send a broadcast targeted at a
   * specific component — surfacing broken-looking buttons would be
   * worse than not surfacing them.
   */
  onLaunchActivity: (className: string) => void;
  onToggle: () => void;
  onClear: () => void;
  onUninstall: () => void;
  onTogglePermission: (perm: string, grant: boolean) => void;
}

function AppDetail({
  row, pending,
  onLaunch, onLaunchActivity, onToggle, onClear, onUninstall,
  onTogglePermission,
}: AppDetailProps) {
  const { t } = useI18n();
  const label = row.meta?.label || row.pkg.packageName;
  const letter = avatarLetter(label, row.pkg.packageName);
  const colour = avatarColor(row.pkg.packageName);
  const isSystem = isSystemPackage(row.pkg.apkPath);
  const isEnabled = row.details?.enabled ?? true;
  const requested = row.details?.requestedPermissions ?? [];
  const granted = row.details?.grantedPermissions ?? [];
  const grantedSet = new Set(granted);
  const components = {
    activity: row.details?.activities ?? [],
    service: row.details?.services ?? [],
    receiver: row.details?.receivers ?? [],
    provider: row.details?.providers ?? [],
  };
  const totalComponents =
    components.activity.length
    + components.service.length
    + components.receiver.length
    + components.provider.length;

  const busy = (suffix: string) => pending === `${suffix}:${row.pkg.packageName}`;

  return (
    <div className="apps-detail">
      <header className="apps-detail-header">
        <AppIcon
          packageName={row.pkg.packageName}
          apkPath={row.pkg.apkPath}
          colour={colour}
          letter={letter}
          large
        />
        <div className="apps-detail-titles">
          <h3 className="apps-detail-label">{label}</h3>
          <p className="apps-detail-pkg">{row.pkg.packageName}</p>
          {isSystem && <span className="apps-badge apps-badge-system">{t("System app")}</span>}
          {!isEnabled && <span className="apps-badge apps-badge-disabled">{t("Disabled")}</span>}
          {row.meta?.debuggable && <span className="apps-badge apps-badge-debug">debuggable</span>}
        </div>
      </header>

      <div className="apps-detail-actions">
        <button type="button" onClick={onLaunch} disabled={pending !== null || !isEnabled}
          title={(isEnabled ? t("Launch this app") : t("App is disabled"))}>
          {t("▶ Launch")}</button>
        <button type="button" onClick={onToggle}
          disabled={pending !== null || isSystem}
          title={isSystem ? "System apps can't be disabled" : ((isEnabled ? t("Disable") : t("Enable")))}>
          {(isEnabled ? t("⊘ Disable") : t("✓ Enable"))}
        </button>
        <button type="button" onClick={onClear}
          disabled={pending !== null || !isEnabled}
          title={t("Wipe app data (pm clear)")}>
          {t("🧹 Clear data")}</button>
        <button
          type="button"
          className="apps-danger-btn"
          onClick={() => {
            if (confirm(t("Uninstall {0}? This cannot be undone.", { 0: row.pkg.packageName }))) onUninstall();
          }}
          disabled={busy("uninstall") || isSystem}
          title={(isSystem ? t("System apps can't be uninstalled") : t("Uninstall"))}
        >
          {t("🗑 Uninstall")}</button>
      </div>

      <ApkInspector
        apkPath={row.pkg.apkPath}
        packageName={row.pkg.packageName}
        versionName={row.meta?.versionName ?? null}
        apkSize={row.size}
      />

      <dl className="apps-detail-meta">
        <dt>{t("Version")}</dt>
        <dd>
          {row.meta?.versionName ?? "—"}
          {row.meta?.versionCode !== null && row.meta?.versionCode !== undefined
            ? <span className="muted"> ({row.meta.versionCode})</span>
            : null}
        </dd>
        <dt>{t("Size")}</dt>
        <dd>{formatBytes(row.size)}</dd>
        <dt>{t("Target SDK")}</dt>
        <dd>{row.meta?.targetSdk ?? "—"}</dd>
        <dt>{t("Min SDK")}</dt>
        <dd>{row.meta?.minSdk ?? "—"}</dd>
        <dt>ABI</dt>
        <dd>{row.details?.primaryCpuAbi ?? "—"}</dd>
        <dt>{t("Installed")}</dt>
        <dd>{formatDate(row.details?.firstInstallTime ?? null)}</dd>
        <dt>{t("Updated")}</dt>
        <dd>{formatDate(row.details?.lastUpdateTime ?? null)}</dd>
        <dt>{t("APK path")}</dt>
        <dd className="apps-meta-path">{row.pkg.apkPath}</dd>
      </dl>

      {/*
        Components section — Activities / Services / Receivers / Providers
        declared by this package in its manifest. We surface them so a
        developer can answer "what can this app actually expose to
        other apps / to my testing harness?" without leaving the
        browser.

        UX:
          • 4 tabs at the top with counts; default "All".
          • Each row: className, optional "permission" badge if gated,
            "exported" / "not exported" pill, intent action chips.
          • Activity rows are clickable — they fire `am start -n`,
            which is the standard developer way to deep-link to a
            sub-screen (e.g. jump straight to
            Settings → ConfigureNotificationSettingsActivity).
          • Service / Receiver / Provider rows are NOT clickable.
            Android has no clean CLI to invoke a service directly or
            target a broadcast at a specific component, so we'd have
            to fake it with `am startservice` / `am broadcast` and a
            hand-rolled intent. Showing broken-looking buttons is
            worse than not showing any — keep these as read-only.
      */}
      <section className="apps-components">
        <h4>{t("Components ({0})", { 0: totalComponents })}</h4>
        {totalComponents === 0 ? (
          <p className="muted">{t("No components declared.")}</p>
        ) : (
          <ComponentsList
            components={components}
            busyActivityClass={busy("launchActivity")}
            onLaunchActivity={(cls) => onLaunchActivity(cls)}
          />
        )}
      </section>

      <section className="apps-perms">
        <h4>{t("Permissions ({0})", { 0: requested.length })}</h4>
        {requested.length === 0 ? (
          <p className="muted">{t("No permissions declared.")}</p>
        ) : (
          <ul className="apps-perms-list">
            {requested.map((perm) => {
              const isGranted = grantedSet.has(perm);
              const id = `perm-${row.pkg.packageName}-${perm}`;
              return (
                <li key={perm} className={`apps-perm${isGranted ? " is-granted" : ""}`}>
                  <label htmlFor={id} className="apps-perm-label" title={perm}>
                    {perm}
                  </label>
                  <span className="toggle apps-perm-toggle">
                    <input
                      id={id}
                      type="checkbox"
                      checked={isGranted}
                      onChange={(e) => onTogglePermission(perm, e.target.checked)}
                      disabled={pending === `perm:${row.pkg.packageName}:${perm}`}
                    />
                    <span className="toggle-knob" />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

// ── Components list (Activities / Services / Receivers / Providers) ─────────

type ComponentKind = "activity" | "service" | "receiver" | "provider";

const KIND_LABEL: Record<ComponentKind, string> = {
  activity: "Activity",
  service: "Service",
  receiver: "Receiver",
  provider: "Provider",
};

const KIND_ICON: Record<ComponentKind, string> = {
  activity: "▶",
  service: "⚙",
  receiver: "📡",
  provider: "🗄",
};

interface ComponentsListProps {
  components: Record<ComponentKind, AppComponent[]>;
  busyActivityClass: boolean;
  onLaunchActivity: (className: string) => void;
}

function ComponentsList({
  components, busyActivityClass, onLaunchActivity,
}: ComponentsListProps) {
  const [activeTab, setActiveTab] = useState<ComponentKind | "all">("all");

  const tabs: Array<{ key: ComponentKind | "all"; label: string; count: number }> = [
    { key: "all", label: "All", count:
      components.activity.length + components.service.length +
      components.receiver.length + components.provider.length },
    { key: "activity", label: "Activities", count: components.activity.length },
    { key: "service", label: "Services", count: components.service.length },
    { key: "receiver", label: "Receivers", count: components.receiver.length },
    { key: "provider", label: "Providers", count: components.provider.length },
  ];

  const visible: Array<{ kind: ComponentKind; c: AppComponent }> = activeTab === "all"
    ? [
        ...components.activity.map((c) => ({ kind: "activity" as const, c })),
        ...components.service.map((c) => ({ kind: "service" as const, c })),
        ...components.receiver.map((c) => ({ kind: "receiver" as const, c })),
        ...components.provider.map((c) => ({ kind: "provider" as const, c })),
      ]
    : components[activeTab].map((c) => ({ kind: activeTab, c }));

  return (
    <div className="apps-components-list">
      <div className="apps-components-tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={activeTab === t.key}
            className={`apps-components-tab${activeTab === t.key ? " is-active" : ""}`}
            onClick={() => setActiveTab(t.key)}
          >
            {t.label} <span className="apps-components-tab-count">{t.count}</span>
          </button>
        ))}
      </div>

      <ul className="apps-components-rows">
        {visible.map(({ kind, c }) => (
          <ComponentRow
            key={`${kind}:${c.className}`}
            kind={kind}
            component={c}
            // Activity rows are launchable; the others are read-only.
            // We pass `undefined` for non-launchable rows so the row
            // renders as a plain <li> instead of a <button>, and the
            // visual hint is "this is informational, not actionable".
            onLaunch={kind === "activity"
              ? () => onLaunchActivity(c.className)
              : undefined}
            busy={kind === "activity" && busyActivityClass}
          />
        ))}
      </ul>
    </div>
  );
}

interface ComponentRowProps {
  kind: ComponentKind;
  component: AppComponent;
  onLaunch?: () => void;
  busy: boolean;
}

function ComponentRow({ kind, component, onLaunch, busy }: ComponentRowProps) {
  const inner = (
    <>
      <span className="apps-component-kind" aria-hidden="true">
        {KIND_ICON[kind]}
      </span>
      <span className="apps-component-body">
        <span className="apps-component-name" title={component.className}>
          {component.className}
        </span>
        {component.intentActions.length > 0 && (
          <span className="apps-component-actions">
            {component.intentActions.slice(0, 3).map((a) => (
              <span key={a} className="apps-component-action" title={a}>
                {shortenAction(a)}
              </span>
            ))}
            {component.intentActions.length > 3 && (
              <span className="apps-component-action apps-component-action-more">
                +{component.intentActions.length - 3}
              </span>
            )}
          </span>
        )}
      </span>
      <span className="apps-component-meta">
        {component.permission && (
          <span
            className="apps-component-perm"
            title={component.permission}
          >
            🔒 {shortenPermission(component.permission)}
          </span>
        )}
        <span
          className={`apps-component-exported${component.exported ? "" : " is-private"}`}
          title={component.exported
            ? component.permission
              ? `Exported, gated by ${component.permission}`
              : "Exported, callable by anyone"
            : "Not exported"}
        >
          {component.exported ? "exported" : "private"}
        </span>
      </span>
    </>
  );

  if (!onLaunch) {
    return <li className="apps-component-row apps-component-row--readonly">{inner}</li>;
  }
  return (
    <li className="apps-component-row apps-component-row--launchable">
      <button
        type="button"
        className="apps-component-launch"
        onClick={onLaunch}
        disabled={busy}
        title={`Launch ${component.className}`}
      >
        {inner}
      </button>
    </li>
  );
}

/**
 * Trim a fully-qualified intent action down to its last segment so
 * chips like "android.intent.action.MAIN" become "MAIN" and fit on
 * one line. We keep the full string in the `title` attribute for
 * hover-tooltips.
 */
function shortenAction(action: string): string {
  const i = action.lastIndexOf(".");
  return i >= 0 ? action.slice(i + 1) : action;
}

/** Same idea for permission names: "android.permission.READ_CONTACTS" → "READ_CONTACTS". */
function shortenPermission(perm: string): string {
  return shortenAction(perm);
}

function ContextItem({
  onClick, danger, children,
}: {
  onClick: () => void;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`apps-ctx-item${danger ? " apps-ctx-item-danger" : ""}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}