"use client";

import { useState, useEffect, useRef, useCallback, useMemo, type ChangeEvent, Fragment } from "react";
import type { AdbSession } from "@/lib/adb-client";
import { SplitHandle, useSplitWidth } from "@/components/SplitHandle";
import { pushFileToDevice, shellMkdirP, shellMovePath, shellRemovePath, shellTouch } from "@/lib/adb-client";
import { childPath, normalizeDir, planMove, remapPins } from "@/lib/file-move";
import { useRootMode } from "@/lib/use-root-mode";
import { LinuxFileType } from "@yume-chan/adb";
import { useI18n } from "@/lib/i18n/provider";

interface Props {
  session: AdbSession;
  /** Called when the user chooses "Open Terminal Here". Receives the directory path. */
  onOpenShell?: (path: string) => void;
  /** Opens another app window — used to hand a file to the text editor. */
  onLaunchApp?: (appId: string, opts?: { initialPath?: string }) => void;
}

interface Entry {
  name: string;
  mode: number;
  size: number;
  mtime: number;
  type: LinuxFileType;
}

// ── Pinned paths (localStorage) ─────────────────────────────────────────────

const PINNED_STORAGE_KEY = "webadb.fmgr.pins";
const PINS_SEEDED_KEY = "webadb.fmgr.pins.seeded"; // tracks first-run default seeding
const SELECTED_STORAGE_KEY = "webadb.fmgr.selected"; // optional persistence

/**
 * The MIME type carrying our own drag payload. A drag that does not
 * offer it is some other page's drag, not a move we understand.
 */
const MOVE_MIME = "application/x-webadb-move";

// Reasonable Android default locations — shown as pins on first run so the
// user has somewhere to start without having to navigate from / every time.
const DEFAULT_PINS: string[] = [
  "/sdcard",
  "/sdcard/DCIM",
  "/sdcard/Download",
  "/sdcard/Pictures",
  "/sdcard/Movies",
  "/sdcard/Music",
  "/sdcard/Documents",
  "/storage/emulated/0/Android/data",
];

function loadPins(): string[] {
  try {
    const raw = localStorage.getItem(PINNED_STORAGE_KEY);
    if (raw !== null) {
      // User already has pins (even if empty) — don't override their choices.
      return JSON.parse(raw);
    }
  } catch { /* ignore */ }
  // First-ever load — seed sensible Android defaults so the user can start
  // browsing common folders without having to navigate from / first.
  try {
    localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(DEFAULT_PINS));
    localStorage.setItem(PINS_SEEDED_KEY, "1");
  } catch { /* ignore */ }
  return DEFAULT_PINS;
}

function savePins(pins: string[]) {
  try {
    localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(pins));
  } catch { /* ignore */ }
}

// ── Preview kind detection ────────────────────────────────────────────────────

const PREVIEWABLE_TEXT = [
  ".txt", ".log", ".json", ".xml", ".html", ".htm",
  ".css", ".js", ".mjs", ".ts", ".tsx", ".jsx", ".c", ".cpp",
  ".h", ".hpp", ".py", ".sh", ".bash", ".zsh", ".yaml", ".yml",
  ".toml", ".ini", ".cfg", ".conf", ".properties", ".md", ".rst",
  ".gradle", ".kt", ".java", ".smali", ".prop", ".rc", ".gitignore",
  ".env", ".csv", ".tsv", ".sql", ".go", ".rs", ".rb", ".php",
];
const PREVIEWABLE_IMAGE = [
  ".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".ico", ".svg", ".avif",
];
const PREVIEWABLE_VIDEO = [
  ".mp4", ".mkv", ".webm", ".avi", ".mov", ".3gp", ".flv", ".wmv", ".m4v",
];
const PREVIEWABLE_AUDIO = [
  ".mp3", ".ogg", ".opus", ".wav", ".flac", ".aac", ".m4a", ".wma", ".ape", ".ac3",
];

function previewKind(name: string): "text" | "image" | "video" | "audio" | "binary" {
  const ext = name.toLowerCase().match(/\.[^.]+$/)?.[0] ?? "";
  if (PREVIEWABLE_TEXT.includes(ext))  return "text";
  if (PREVIEWABLE_IMAGE.includes(ext)) return "image";
  if (PREVIEWABLE_VIDEO.includes(ext)) return "video";
  if (PREVIEWABLE_AUDIO.includes(ext)) return "audio";
  return "binary";
}

// ── View mode (list / grid) ───────────────────────────────────────────────

const VIEW_STORAGE_KEY = "webadb.fmgr.view";

/** Max thumbnails kept in memory for the grid view at once. */
const THUMB_CACHE_LIMIT = 120;

type ViewMode = "list" | "grid";

// ── Settings (hidden files, thumbnails) ────────────────────────────────────

const SETTINGS_STORAGE_KEY = "webadb.fmgr.settings";

type ThumbSize = "sm" | "md" | "lg";

interface FmSettings {
  /** Show dotfiles (`.nomedia`, `.git`, …). Default: hidden. */
  showHidden: boolean;
  /** Load real image thumbnails in the icon view. Default: on. */
  showThumbnails: boolean;
  /** Icon-view thumbnail size. */
  thumbSize: ThumbSize;
  /** Show the size line under each icon. */
  showSizes: boolean;
}

const DEFAULT_SETTINGS: FmSettings = {
  showHidden: false,
  showThumbnails: true,
  thumbSize: "md",
  showSizes: true,
};

/** Pixel size of the thumbnail we decode, per icon-view size setting. */
const THUMB_PX: Record<ThumbSize, number> = { sm: 96, md: 160, lg: 256 };

function loadSettings(): FmSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FmSettings>;
      return {
        showHidden: parsed.showHidden === true,
        showThumbnails: parsed.showThumbnails !== false,
        thumbSize:
          parsed.thumbSize === "sm" || parsed.thumbSize === "lg"
            ? parsed.thumbSize
            : "md",
        showSizes: parsed.showSizes !== false,
      };
    }
  } catch { /* ignore */ }
  return DEFAULT_SETTINGS;
}

function saveSettings(s: FmSettings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(s));
  } catch { /* ignore */ }
}

/**
 * Read the saved view mode.
 *
 * Icon view is the default — the grid is what people actually want for
 * browsing photos and folders. A stored preference still wins, so anyone
 * who explicitly switched to the list keeps it.
 */
function loadViewMode(): ViewMode {
  try {
    const raw = localStorage.getItem(VIEW_STORAGE_KEY);
    if (raw === "grid" || raw === "list") return raw;
  } catch { /* ignore */ }
  return "grid";
}

function saveViewMode(mode: ViewMode) {
  try {
    localStorage.setItem(VIEW_STORAGE_KEY, mode);
  } catch { /* ignore */ }
}

/**
 * Whether the tick-a-checkbox multi-select mode is offered.
 *
 * Dragging a rectangle over the files is how people actually pick
 * several of them here, so the checkbox mode is switched off — but its
 * code is all still in place, because it was a way of selecting that
 * someone may want back. Flip this to `true` and the toggle reappears.
 */
const CHECKBOX_SELECT = false;

/**
 * A pending deletion. `isDir` decides whether we pass `rm -r`, and the
 * confirmation dialog spells out the consequence ("and everything inside
 * it") so a recursive delete is never a surprise.
 */
interface DeleteTarget {
  name: string;
  path: string;
  isDir: boolean;
}

/** Big glyph for the grid (icon) view, chosen by file type. */
function iconForEntry(e: Entry): string {
  if (e.type === LinuxFileType.Directory) return "📁";
  if (e.type === LinuxFileType.Link) return "🔗";
  const ext = e.name.toLowerCase().match(/\.[^.]+$/)?.[0] ?? "";
  if (PREVIEWABLE_IMAGE.includes(ext)) return "🖼️";
  if (PREVIEWABLE_VIDEO.includes(ext)) return "🎬";
  if (PREVIEWABLE_AUDIO.includes(ext)) return "🎵";
  if ([".zip", ".tar", ".gz", ".bz2", ".xz", ".rar", ".7z"].includes(ext)) return "🗜️";
  if (ext === ".apk") return "📦";
  if (ext === ".pdf") return "📕";
  return "📄";
}

/**
 * Downscale an image blob to a small thumbnail.
 *
 * A grid of photos would otherwise hold dozens of multi-megabyte blobs in
 * memory at once. We decode once, draw into a small canvas and re-encode,
 * so each cached thumbnail is a few tens of KB instead of a few MB.
 * Falls back to the original blob when the browser can't decode it (SVG
 * without intrinsic size, exotic formats, …).
 */
async function makeThumbnail(blob: Blob, size = 160): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(size / bitmap.width, size / bitmap.height, 1);
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return blob;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const out = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    return out ?? blob;
  } catch {
    return blob;
  }
}

/**
 * Lazily-loaded thumbnail for one grid tile.
 *
 * Only image files get a real thumbnail — everything else renders the
 * type glyph. The blob is fetched over ADB sync, which is a full
 * round-trip per file, so this waits until the tile is actually
 * visible (IntersectionObserver) before pulling anything.
 *
 * `cache` maps absolute path → object URL and is owned by the parent,
 * which revokes the URLs when the panel unmounts.
 */
function GridThumbnail({
  entry,
  cwd,
  session,
  cache,
  enabled = true,
  px = 160,
}: {
  entry: Entry;
  cwd: string;
  session: AdbSession;
  cache: Map<string, string>;
  /** When false the type glyph is used and nothing is fetched over ADB. */
  enabled?: boolean;
  /** Decoded thumbnail size in pixels. */
  px?: number;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const isImage =
    enabled &&
    entry.type === LinuxFileType.File &&
    PREVIEWABLE_IMAGE.includes(entry.name.toLowerCase().match(/\.[^.]+$/)?.[0] ?? "");

  useEffect(() => {
    if (!isImage) return;
    const el = ref.current;
    if (!el) return;

    let cancelled = false;

    const load = async () => {
      const path = fullPath(cwd, entry.name);
      const hit = cache.get(path);
      if (hit) {
        if (!cancelled) setUrl(hit);
        return;
      }
      try {
        const stream = session.adb.sync.read(path) as unknown as ReadableStream<Uint8Array>;
        const blob = await streamToBlob(stream);
        const thumb = await makeThumbnail(blob, px);
        if (cancelled) return;
        const objectUrl = URL.createObjectURL(thumb);
        // Bound the cache: evict the oldest entry once we exceed the cap.
        // The evicted thumbnail may be the one a visible tile is showing,
        // so that tile falls back to the glyph via the img onError handler.
        if (cache.size >= THUMB_CACHE_LIMIT) {
          const oldest = cache.keys().next().value;
          if (oldest !== undefined) {
            const stale = cache.get(oldest);
            cache.delete(oldest);
            if (stale) URL.revokeObjectURL(stale);
          }
        }
        cache.set(path, objectUrl);
        setUrl(objectUrl);
      } catch {
        // No thumbnail — the glyph stays.
      }
    };

    if (typeof IntersectionObserver === "undefined") {
      void load();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const obs of entries) {
          if (!obs.isIntersecting) continue;
          void load();
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [isImage, cwd, entry.name, session, cache, px]);

  if (!isImage) {
    return <div className="fm-grid-icon" ref={ref}>{iconForEntry(entry)}</div>;
  }
  return (
    <div className="fm-grid-icon" ref={ref}>
      {url
        ? (
          <img
            src={url}
            alt=""
            draggable={false}
            onError={() => setUrl(null)}
          />
        )
        : <span className="fm-grid-icon-fallback">{iconForEntry(entry)}</span>}
    </div>
  );
}

/**
 * Single preview state. Holds the active preview plus the list of
 * sibling files of the same kind in the current directory — used by
 * the image viewer to support prev/next navigation and the macOS-style
 * thumbnail strip.
 */
interface PreviewState {
  url: string;
  name: string;
  kind: "text" | "image" | "video" | "audio" | "binary";
  content?: string;
  /** All entries in the same directory of the same previewable kind. */
  siblings: Entry[];
  /** Index of the current file inside `siblings`. */
  index: number;
}

// ── Utilities ────────────────────────────────────────────────────────────────

function fullPath(cwd: string, name: string) {
  return cwd === "/" ? `/${name}` : `${cwd}/${name}`;
}

function parentPath(cwd: string): string {
  if (cwd === "/") return "/";
  const parts = cwd.split("/").filter(Boolean);
  parts.pop();
  return "/" + parts.join("/");
}

function pathSegments(p: string): string[] {
  return ["/", ...p.split("/").filter(Boolean)];
}

function formatSize(n: number): string {
  if (n < 1024)        return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function formatMode(mode: number): string {
  const r = (mode >> 6) & 7;
  const w = (mode >> 3) & 7;
  const x =  mode       & 7;
  const t = (n: number) =>
    (n & 4 ? "r" : "-") + (n & 2 ? "w" : "-") + (n & 1 ? "x" : "-");
  return t(r) + t(w) + t(x);
}

async function streamToBlob(stream: ReadableStream<Uint8Array>): Promise<Blob> {
  const parts: BlobPart[] = [];
  const reader = stream.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) parts.push(value as BlobPart);
  }
  return new Blob(parts);
}

// ── Context menu ────────────────────────────────────────────────────────────

interface ContextMenu {
  x: number; // screen clientX
  y: number; // screen clientY
  entry: Entry;
  isDir: boolean;
  path: string;
  isPinned: boolean;
}

function ContextMenuUI({
  menu,
  onClose,
  onOpen,
  onPreview,
  onEdit,
  onOpenTerminalHere,
  onPin,
  onUnpin,
  onCopyName,
  onCopyPath,
  onDownload,
  onDelete,
}: {
  menu: ContextMenu;
  onClose: () => void;
  onOpen: () => void;
  onPreview: () => void;
  onEdit: () => void;
  onOpenTerminalHere: () => void;
  onPin: () => void;
  onUnpin: () => void;
  onCopyName: () => void;
  onCopyPath: () => void;
  onDownload: () => void;
  onDelete: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", handler, true);
    document.addEventListener("keydown", keyHandler);
    return () => {
      document.removeEventListener("mousedown", handler, true);
      document.removeEventListener("keydown", keyHandler);
    };
  }, [onClose]);

  // Adjust so menu stays in viewport
  const style: React.CSSProperties = {
    position: "fixed",
    top: menu.y,
    left: menu.x,
    zIndex: 9999,
  };

  const item = (label: string, icon: string, action: () => void, danger?: boolean) => (
    <button
      className={`ctx-item${danger ? " danger" : ""}`}
      onClick={() => { action(); onClose(); }}
    >
      <span aria-hidden="true">{icon}</span>
      {label}
    </button>
  );

  const sep = () => <div className="ctx-sep" key={Math.random()} />;

  return (
    <div ref={ref} className="ctx-menu" style={style} role="menu">
      {/* Open */}
      {item("Open", menu.isDir ? "📂" : "📄", onOpen)}

      {/* Preview — only for files (not dirs) */}
      {!menu.isDir && item("Preview", "👁", onPreview)}

      {/* Edit — text files only: the editor is a textarea, not a viewer. */}
      {!menu.isDir && previewKind(menu.entry.name) === "text" &&
        item("Edit in Text Editor", "✏️", onEdit)}

      {sep()}

      {/* Open Terminal Here — only for directories */}
      {menu.isDir && item("Open Terminal Here", "🐚", onOpenTerminalHere)}

      {/* Pin / Unpin — only for directories */}
      {menu.isDir && menu.isPinned && item("Unpin from Sidebar", "☆", onUnpin)}
      {menu.isDir && !menu.isPinned && item("Pin to Sidebar", "📌", onPin)}

      {sep()}

      {/* Copy */}
      {item("Copy Name", "📋", onCopyName)}
      {item("Copy Path", "🔗", onCopyPath)}

      {/* Download — only for files */}
      {!menu.isDir && item("Download", "⬇", onDownload)}

      {sep()}

      {/* Delete — destructive, so it lives at the bottom in danger red */}
      {item("Delete", "🗑", onDelete, true)}
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────────────

export function FileManagerPanel({ session, onOpenShell, onLaunchApp }: Props) {
  const { t } = useI18n();
  const [cwd, setCwd] = useState("/sdcard");
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [pinned, setPinned] = useState<string[]>(loadPins);
  const [contextMenu, setContextMenu] = useState<ContextMenu | null>(null);

  // The pinned-paths column can be dragged wider or narrower; the width
  // is remembered so the panel looks the same next time.
  const split = useSplitWidth({
    key: "filemanager",
    initial: 180,
    min: 120,
    max: 420,
    getBaseWidth: () => sidebarRef.current?.offsetWidth ?? 0,
  });
  const sidebarRef = useRef<HTMLElement>(null);

  // ── View mode (list / grid) ─────────────────────────────────────────────
  //
  // The initial state is the default, NOT the stored preference. The server
  // has no localStorage, so reading it in a useState initializer makes the
  // server render and the first client render disagree — React hydrates the
  // server's markup and the ☰/▦ toggle ends up highlighting the wrong
  // button. Start from the default (identical on both sides) and apply the
  // stored preference right after mount.
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  useEffect(() => {
    setViewMode(loadViewMode());
  }, []);
  const switchView = (mode: ViewMode) => {
    setViewMode(mode);
    saveViewMode(mode);
  };

  // ── Delete confirmation ─────────────────────────────────────────────────
  const [deleteTargets, setDeleteTargets] = useState<DeleteTarget[] | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Thumbnail object URLs for the grid view. Owned here so they can be
  // revoked on unmount; the map is stable so it can be a useEffect dep.
  const thumbCache = useRef(new Map<string, string>());
  useEffect(() => {
    const cache = thumbCache.current;
    return () => {
      for (const url of cache.values()) URL.revokeObjectURL(url);
      cache.clear();
    };
  }, []);

  // ── Settings (hidden files, thumbnails) ─────────────────────────────────
  // Same hydration rule as the view mode: start from the defaults (the
  // server has no localStorage) and apply the stored preferences after
  // mount, so the first render matches on both sides.
  const [settings, setSettings] = useState<FmSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    setSettings(loadSettings());
  }, []);
  const updateSettings = (patch: Partial<FmSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  // ── New folder / new file ────────────────────────────────────────────────
  /**
   * Where the "new item" popup is, in viewport coordinates. `null` means
   * it is closed. It doubles as the picker and the anchor for whatever it
   * opens, so opening the name dialog keeps the popup's position.
   */
  const [newMenu, setNewMenu] = useState<{ x: number; y: number } | null>(null);
  /** The name dialog, once a kind has been picked. */
  const [newKind, setNewKind] = useState<"folder" | "file" | null>(null);

  /** Strip anything a single path segment cannot contain. */
  function validateName(raw: string): string | null {
    const name = raw.trim();
    if (!name) return t("Give it a name.");
    if (name.includes("/")) return t("A name cannot contain “/”.");
    if (name === "." || name === "..") return t("That name is reserved.");
    if (entries?.some((e) => e.name === name)) {
      return t("“{0}” is already in this folder.", { 0: name });
    }
    return null;
  }

  /**
   * Create the item on the device, then reload the folder and select it.
   *
   * Throws on failure — the dialog shows the device's own message (a
   * read-only mount, no permission, a file where a folder was expected)
   * rather than guessing at one.
   */
  async function createItem(kind: "folder" | "file", rawName: string) {
    const name = rawName.trim();
    const invalid = validateName(name);
    if (invalid) throw new Error(invalid);

    const base = cwd === "/" ? "" : cwd.replace(/\/+$/, "");
    const target = `${base}/${name}`;
    if (kind === "folder") await shellMkdirP(session.adb, target);
    else await shellTouch(session.adb, target);

    await list(cwd);
    setSelected(new Set([name]));
    setLastSelected(name);
    setNotice(kind === "folder" ? t("Created folder “{0}”", { 0: name }) : t("Created “{0}”", { 0: name }));
  }

  // ── Multi-select ─────────────────────────────────────────────────────────
  // The mode can only be on when the feature is offered at all.
  const [selectModeRequested, setSelectMode] = useState(false);
  const selectMode = CHECKBOX_SELECT && selectModeRequested;
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [lastSelected, setLastSelected] = useState<string | null>(null);

  function clearSelection() { setSelected(new Set()); setLastSelected(null); }
  function exitSelectMode() { setSelectMode(false); clearSelection(); }

  // ── Rubber-band (marquee) selection ───────────────────────────────────────
  // Both views can be multi-selected by dragging a rectangle over the
  // items, the way Finder does. The drag is tracked on the window, so it
  // keeps working when the pointer leaves the panel, and the rectangle is
  // measured against the item elements — the same code path serves the
  // list rows and the grid tiles.
  const itemsRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [marquee, setMarquee] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
    /** True once the pointer moved far enough to be a drag, not a click. */
    active: boolean;
    /** Ctrl/Shift held at mousedown — add to the selection, don't replace it. */
    additive: boolean;
    /** The selection as it was when the drag started. */
    base: Set<string>;
  } | null>(null);
  /** Set when a marquee ends, so the click right after it is ignored. */
  const marqueeEndRef = useRef(0);
  /** Set when a drag ends, so the click right after it is ignored. */
  const dragEndRef = useRef(0);
  /** The folder under the pointer during a drag, drawn as a drop target. */
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  /** True if a marquee just ended — the click that follows must be ignored. */
  const justMarqueed = () => Date.now() - marqueeEndRef.current < 250;
  /** True if a drag just ended — the click that follows must be ignored. */
  const justDragged = () => Date.now() - dragEndRef.current < 250;

  const onItemsMouseDown = (e: React.MouseEvent) => {
    // Only the left button draws a rectangle; the right one opens the
    // context menu.
    if (e.button !== 0) return;
    // Controls keep their own behaviour (the checkbox, buttons, links),
    // and the toolbar and the action bar are not part of the item area.
    if (
      (e.target as HTMLElement).closest(
        "input, button, a, select, textarea, [role='button'], .fm-toolbar, .fm-sel-bar, .fm-drag-source",
      )
    ) {
      return;
    }
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      currentX: e.clientX,
      currentY: e.clientY,
      active: false,
      additive: e.ctrlKey || e.metaKey || e.shiftKey,
      base: new Set(selected),
    };
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      drag.currentX = e.clientX;
      drag.currentY = e.clientY;
      const dx = drag.currentX - drag.startX;
      const dy = drag.currentY - drag.startY;
      // A couple of pixels of movement is still a click, not a drag.
      if (!drag.active) {
        if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
        drag.active = true;
      }
      e.preventDefault();

      const left = Math.min(drag.startX, drag.currentX);
      const top = Math.min(drag.startY, drag.currentY);
      const width = Math.abs(dx);
      const height = Math.abs(dy);

      // Which items does the rectangle cover? A row counts as covered when
      // the rectangle overlaps it at all.
      const hits = new Set<string>();
      itemsRef.current
        ?.querySelectorAll<HTMLElement>("[data-fm-name]")
        .forEach((node) => {
          const name = node.getAttribute("data-fm-name");
          if (!name) return;
          const r = node.getBoundingClientRect();
          if (
            r.right > left &&
            r.left < left + width &&
            r.bottom > top &&
            r.top < top + height
          ) {
            hits.add(name);
          }
        });
      setSelected(drag.additive ? new Set([...drag.base, ...hits]) : hits);

      // Draw the rectangle in the scroll container's own coordinates, so
      // it scrolls with the content.
      const main = mainRef.current;
      if (main) {
        const m = main.getBoundingClientRect();
        setMarquee({
          left: left - m.left + main.scrollLeft,
          top: top - m.top + main.scrollTop,
          width,
          height,
        });
      }
    };

    const onUp = () => {
      const drag = dragRef.current;
      dragRef.current = null;
      setMarquee(null);
      if (drag?.active) {
        // The click that ends the drag lands on an item too — ignore it,
        // the rectangle already decided the selection.
        marqueeEndRef.current = Date.now();
        setLastSelected(null);
        // Note: the rectangle does NOT switch on the checkbox mode. The
        // two are separate ways of selecting — dragging a range is a
        // gesture on its own, the checkboxes are an explicit mode you
        // turn on from the toolbar.
      }
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  const list = useCallback(async (path: string) => {
    setBusy(true);
    setError(null);
    try {
      const raw = await session.adb.sync.readdir(path);
      const out: Entry[] = raw.map((e) => ({
        name: e.name,
        mode: e.mode,
        size: Number(e.size),
        mtime: Number(e.mtime),
        type: e.type,
      }));
      out.sort((a, b) => {
        const ad = a.type === LinuxFileType.Directory;
        const bd = b.type === LinuxFileType.Directory;
        if (ad !== bd) return ad ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      setEntries(out);
      setCwd(path);
      exitSelectMode();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setEntries(null);
    } finally {
      setBusy(false);
    }
  }, [session]);

  // Initial load
  useEffect(() => { void list("/sdcard"); }, [list]);

  // ── Drag to move ──────────────────────────────────────────────────────────

  /**
   * Start dragging an entry.
   *
   * The payload travels in the dataTransfer rather than in component
   * state: a re-render in the middle of a drag would otherwise leave the
   * drop acting on the wrong entry.
   */
  const onEntryDragStart = (e: React.DragEvent, entry: Entry) => {
    // Dragging an entry that is part of a selection drags the whole
    // selection — the rule Finder uses.
    const names =
      selected.has(entry.name) && selected.size > 1 ? [...selected] : [entry.name];
    const items = names
      .filter((n) => n !== "." && n !== "..")
      .map((n) => ({
        name: n,
        isDirectory:
          entries?.some((x) => x.name === n && x.type === LinuxFileType.Directory) ??
          false,
      }));
    if (items.length === 0) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData(MOVE_MIME, JSON.stringify({ dir: cwd, items }));
    e.dataTransfer.effectAllowed = "move";
  };

  /** Hover text that advertises the drag gesture on a draggable entry. */
  const dragHint = t("drag onto a folder to move");

  const onEntryDragEnd = () => {
    // The drop ends the drag; the click that follows it must be ignored.
    dragEndRef.current = Date.now();
    setDropTarget(null);
  };

  /** A folder is hovering the pointer — show it as a target. */
  const onDropOver = (e: React.DragEvent, path: string) => {
    if (!e.dataTransfer.types.includes(MOVE_MIME)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDropTarget(path);
  };

  const onDropLeave = (e: React.DragEvent, path: string) => {
    // Moving between the children of the target is not leaving it.
    const next = e.relatedTarget as Node | null;
    if (next && (e.currentTarget as HTMLElement).contains(next)) return;
    setDropTarget((cur) => (cur === path ? null : cur));
  };

  /** Move the dragged entries into `destDir`. */
  const moveEntries = async (
    payload: { dir: string; items: { name: string; isDirectory: boolean }[] },
    destDir: string,
  ) => {
    const dest = normalizeDir(destDir);
    setBusy(true);
    setError(null);
    try {
      // Probe the destination before committing: `mv` overwrites whatever
      // is already there, and a file is not a folder.
      let destNames: string[];
      try {
        const raw = await session.adb.sync.readdir(dest);
        destNames = raw
          .map((x) => x.name)
          .filter((n) => n !== "." && n !== "..");
      } catch {
        throw new Error(t("That is not a folder."));
      }
      const candidates = payload.items.map((it) => ({
        path: childPath(payload.dir, it.name),
        name: it.name,
        isDirectory: it.isDirectory,
      }));
      const plan = planMove(candidates, dest, destNames);
      if (!plan.ok) {
        if (plan.refusal === "name-conflict") {
          throw new Error(
            t("“{0}” already exists in that folder.", { 0: plan.conflictName ?? "" }),
          );
        }
        if (plan.refusal === "into-itself") {
          throw new Error(t("A folder cannot be moved into itself."));
        }
        throw new Error(
          t("“{0}” is already in that folder.", { 0: candidates[0].name }),
        );
      }
      for (const c of candidates) {
        await shellMovePath(session.adb, c.path, dest);
      }
      // A moved directory has a new absolute path — the pins that point
      // at it (or into it) move with it.
      let nextPins = pinned;
      for (const c of candidates) {
        if (!c.isDirectory) continue;
        nextPins = remapPins(nextPins, c.path, childPath(dest, c.name));
      }
      if (nextPins.some((p, i) => p !== pinned[i]) || nextPins.length !== pinned.length) {
        setPinned(nextPins);
        savePins(nextPins);
      }
      clearSelection();
      await list(cwd);
      setNotice(
        candidates.length === 1
          ? t("Moved “{0}” to “{1}”", { 0: candidates[0].name, 1: dest })
          : t("Moved {0} items to “{1}”", { 0: candidates.length, 1: dest }),
      );
    } catch (e) {
      setError(t("Move failed: {0}", { 0: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(false);
    }
  };

  /** Handle a drop on a folder. */
  const onDrop = (e: React.DragEvent, destDir: string, isDirectory = true) => {
    // A file is not a destination. The dragover already refused it, but a
    // drop event can still arrive — ignore it instead of reporting a
    // failure the user never asked for.
    if (!isDirectory) return;
    e.preventDefault();
    e.stopPropagation();
    setDropTarget(null);
    const raw = e.dataTransfer.getData(MOVE_MIME);
    if (!raw) return;
    let payload: { dir: string; items: { name: string; isDirectory: boolean }[] };
    try {
      payload = JSON.parse(raw);
    } catch {
      return;
    }
    void moveEntries(payload, destDir);
  };

  /**
   * Root mode changes what the device will show us — a folder that was
   * denied (or half-visible) becomes readable — so re-read whatever is
   * on screen. Skipped on the first render: the mount already listed.
   */
  const rootMode = useRootMode();
  const rootModeSeen = useRef(rootMode.active);
  useEffect(() => {
    if (rootMode.active === rootModeSeen.current) return;
    rootModeSeen.current = rootMode.active;
    void list(cwd);
    // `cwd`/`list` are read at the moment root flips, deliberately not
    // as dependencies: re-listing on every navigation is what the rest
    // of the panel already does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootMode.active]);

  // ── Path editing (double-click breadcrumb) ───────────────────────────────
  const [pathEditing, setPathEditing] = useState(false);
  const pathInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (pathEditing && pathInputRef.current) {
      pathInputRef.current.focus();
      pathInputRef.current.select();
    }
  }, [pathEditing]);

  // ── Pin management ───────────────────────────────────────────────────────

  const pinCurrent = () => {
    const next = pinned.includes(cwd)
      ? pinned.filter((p) => p !== cwd)
      : [...pinned, cwd];
    setPinned(next);
    savePins(next);
  };

  const unpin = (path: string) => {
    const next = pinned.filter((p) => p !== path);
    setPinned(next);
    savePins(next);
  };

  // ── Preview / Download ────────────────────────────────────────────────────

  /**
   * Build the list of previewable siblings for a given file (used by the
   * image viewer for prev/next navigation). Only files of the same kind
   * are included — i.e. when viewing an image we list other images only.
   */
  function siblingsOf(entry: Entry): Entry[] {
    if (!entries) return [entry];
    const kind = previewKind(entry.name);
    if (kind === "binary") return [entry];
    return entries.filter(
      (e) => e.type === LinuxFileType.File && previewKind(e.name) === kind,
    );
  }

  async function openPreview(entry: Entry) {
    if (entry.type !== LinuxFileType.File) return;
    const remote = fullPath(cwd, entry.name);
    const kind = previewKind(entry.name);
    const sibs = siblingsOf(entry);
    const idx = Math.max(0, sibs.findIndex((e) => e.name === entry.name));

    // Revoke any prior blob URL so we don't leak memory between previews.
    if (preview?.url) URL.revokeObjectURL(preview.url);

    try {
      const stream = session.adb.sync.read(remote) as unknown as ReadableStream<Uint8Array>;

      if (kind === "text") {
        if (entry.size > 512 * 1024) {
          setError(t("Text file too large ({0}). Download it to view.", { 0: formatSize(entry.size) })); return;
        }
        const blob = await streamToBlob(stream);
        setPreview({ url: "", name: entry.name, kind: "text", content: await blob.text(),
          siblings: sibs, index: idx });
      } else if (kind === "image") {
        if (entry.size > 100 * 1024 * 1024) {
          setError(t("Image too large ({0}). Download it to view.", { 0: formatSize(entry.size) })); return;
        }
        const blob = await streamToBlob(stream);
        setPreview({ url: URL.createObjectURL(blob), name: entry.name, kind: "image",
          siblings: sibs, index: idx });
      } else if (kind === "video") {
        if (entry.size > 500 * 1024 * 1024) {
          setError(t("Video too large ({0}). Download it to view.", { 0: formatSize(entry.size) })); return;
        }
        const blob = await streamToBlob(stream);
        setPreview({ url: URL.createObjectURL(blob), name: entry.name, kind: "video",
          siblings: sibs, index: idx });
      } else if (kind === "audio") {
        if (entry.size > 100 * 1024 * 1024) {
          setError(t("Audio too large ({0}). Download to listen.", { 0: formatSize(entry.size) })); return;
        }
        const blob = await streamToBlob(stream);
        setPreview({ url: URL.createObjectURL(blob), name: entry.name, kind: "audio",
          siblings: sibs, index: idx });
      } else {
        setPreview({ url: "", name: entry.name, kind: "binary",
          siblings: sibs, index: idx });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  /**
   * Jump to a different sibling (called by ← / → in the image viewer or
   * by clicking a thumbnail). Looks up the next file's path, fetches it,
   * and replaces the preview state in place. Same blob-URL hygiene as
   * openPreview.
   */
  async function jumpToSibling(newIndex: number) {
    if (!preview) return;
    const sib = preview.siblings[newIndex];
    if (!sib) return;
    const remote = fullPath(cwd, sib.name);
    const kind = previewKind(sib.name);
    try {
      const stream = session.adb.sync.read(remote) as unknown as ReadableStream<Uint8Array>;
      if (kind === "image" || kind === "video" || kind === "audio") {
        if (sib.size > 500 * 1024 * 1024) {
          setError(t("File too large to preview ({0}).", { 0: formatSize(sib.size) })); return;
        }
        const blob = await streamToBlob(stream);
        if (preview.url) URL.revokeObjectURL(preview.url);
        setPreview({
          url: URL.createObjectURL(blob),
          name: sib.name,
          kind,
          siblings: preview.siblings,
          index: newIndex,
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function download(entry: Entry) {
    if (entry.type !== LinuxFileType.File) return;
    const remote = fullPath(cwd, entry.name);
    try {
      const stream = session.adb.sync.read(remote) as unknown as ReadableStream<Uint8Array>;
      const blob = await streamToBlob(stream);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = entry.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  function closePreview() {
    if (preview?.url) URL.revokeObjectURL(preview.url);
    setPreview(null);
  }

  // ── Context menu actions ─────────────────────────────────────────────────

  const handleContextMenu = (e: React.MouseEvent, entry: Entry) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      entry,
      isDir: entry.type === LinuxFileType.Directory,
      path: fullPath(cwd, entry.name),
      isPinned: pinned.includes(fullPath(cwd, entry.name)),
    });
  };

  /**
   * Hand a file to the text editor window.
   *
   * The editor is a separate app, so this goes through the same launcher
   * callback the Dock uses, with the absolute path attached. Only text
   * files are offered it — opening a JPEG in a textarea shows bytes, not
   * a picture, and that is not a useful thing to do.
   */
  const ctxEdit = (entry: Entry) => {
    if (!onLaunchApp) return;
    onLaunchApp("editor", { initialPath: fullPath(cwd, entry.name) });
  };

  const ctxOpen = (entry: Entry) => {
    if (entry.type === LinuxFileType.Directory) {
      void list(fullPath(cwd, entry.name));
    } else {
      void openPreview(entry);
    }
  };

  const ctxOpenTerminalHere = (path: string) => {
    onOpenShell?.(path);
  };

  const ctxPin = (path: string) => {
    if (!pinned.includes(path)) setPinned((prev) => [...prev, path]);
  };

  const ctxUnpin = (path: string) => {
    setPinned((prev) => prev.filter((p) => p !== path));
  };

  const ctxPreview = (entry: Entry) => {
    void openPreview(entry);
  };

  const ctxCopyName = (name: string) => {
    void navigator.clipboard.writeText(name);
  };

  const ctxCopyPath = (path: string) => {
    void navigator.clipboard.writeText(path);
  };

  // ── Delete ───────────────────────────────────────────────────────────────

  /** Open the confirmation dialog for one entry (right-click → Delete). */
  const ctxDelete = (entry: Entry) => {
    setDeleteTargets([
      {
        name: entry.name,
        path: fullPath(cwd, entry.name),
        isDir: entry.type === LinuxFileType.Directory,
      },
    ]);
  };

  /**
   * Delete everything in the current multi-selection. Only files and
   * directories can be selected, so every path here is real.
   */
  const deleteSelected = () => {
    if (!entries || selected.size === 0) return;
    const targets: DeleteTarget[] = [];
    for (const name of selected) {
      const entry = entries.find((e) => e.name === name);
      if (!entry) continue;
      targets.push({
        name: entry.name,
        path: fullPath(cwd, entry.name),
        isDir: entry.type === LinuxFileType.Directory,
      });
    }
    if (targets.length === 0) return;
    setDeleteTargets(targets);
  };

  /** Actually run the deletions. Called by the confirm dialog. */
  const confirmDelete = async () => {
    if (!deleteTargets || deleteTargets.length === 0) return;
    const targets = deleteTargets;
    setDeleteTargets(null);
    setDeleting(true);
    setError(null);
    try {
      for (const t of targets) {
        // `rm -r` for directories; without it `rm` refuses with "Is a
        // directory" and nothing is deleted.
        await shellRemovePath(session.adb, t.path, { recursive: t.isDir });
      }
      // A deleted directory may have been pinned — drop stale pins.
      const deleted = new Set(targets.map((t) => t.path));
      const nextPins = pinned.filter((p) => !deleted.has(p));
      if (nextPins.length !== pinned.length) {
        setPinned(nextPins);
        savePins(nextPins);
      }
      clearSelection();
      await list(cwd);
      setNotice(
        targets.length === 1
          ? t("Deleted {0}", { 0: targets[0].name })
          : t("Deleted {0} items", { 0: targets.length }),
      );
    } catch (e) {
      setError(t("Delete failed: {0}", { 0: e instanceof Error ? e.message : String(e) }));
    } finally {
      setDeleting(false);
    }
  };

  // ── Upload ────────────────────────────────────────────────────────────────

  /**
   * The upload in flight, with enough state to draw a progress bar.
   * A gigabyte over USB takes a while, so the user needs to see that
   * something is happening — and be able to stop it.
   */
  const [upload, setUpload] = useState<{
    name: string;
    /** Position in a multi-file drop: 2 of 7. 1 of 1 for a single file. */
    index: number;
    count: number;
    sent: number;
    total: number;
    startedAt: number;
    remote: string;
  } | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);

  /**
   * Upload everything the picker returned, one file at a time.
   *
   * The picker is `multiple`, so this is a queue, not a single transfer:
   * files go up sequentially because the transport is one USB pipe and
   * interleaving would only make the progress bar lie. Cancel stops the
   * queue — the file in flight is removed from the device, the rest are
   * not started.
   */
  async function onUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    setUploading(true);
    setError(null);
    setNotice(null);

    const controller = new AbortController();
    uploadAbortRef.current = controller;
    const donePaths: string[] = [];
    const failures: string[] = [];
    let cancelledMidFile = false;

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const safeName = f.name.replace(/[^A-Za-z0-9._-]/g, "_");
      const remotePath = fullPath(cwd, safeName);
      setUpload({
        name: f.name,
        index: i + 1,
        count: files.length,
        sent: 0,
        total: f.size,
        startedAt: Date.now(),
        remote: remotePath,
      });

      try {
        // The file is streamed to the device in slices — it is never held
        // in memory, so its size does not matter.
        const sent = await pushFileToDevice(session.adb, remotePath, f, {
          signal: controller.signal,
          onProgress: (written, total) =>
            setUpload((prev) =>
              prev ? { ...prev, sent: written, total } : prev,
            ),
        });
        if (sent < f.size) {
          // Stopped early: the device has a half-written file, take it
          // away and stop the queue.
          await shellRemovePath(session.adb, remotePath, { recursive: false });
          cancelledMidFile = true;
          break;
        }
        donePaths.push(remotePath);
      } catch (err) {
        // A failed push can leave a partial file behind too.
        try {
          await shellRemovePath(session.adb, remotePath, { recursive: false });
        } catch {
          // best effort
        }
        if (controller.signal.aborted) {
          cancelledMidFile = true;
          break;
        }
        failures.push(
          `${f.name}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }

      if (controller.signal.aborted) {
        cancelledMidFile = true;
        break;
      }
    }

    uploadAbortRef.current = null;
    setUpload(null);
    setUploading(false);
    if (donePaths.length > 0) await list(cwd);

    if (cancelledMidFile) {
      setNotice(
        donePaths.length > 0
          ? t("Upload cancelled — {0} file(s) already uploaded", { 0: donePaths.length })
          : t("Upload cancelled — nothing was written"),
      );
      return;
    }
    if (failures.length > 0) {
      setError(
        failures.length === 1
          ? failures[0]
          : t("{0} files failed — {1}", { 0: failures.length, 1: failures.join("; ") }),
      );
      if (donePaths.length > 0) {
        setNotice(t("Uploaded {0} of {1} files", { 0: donePaths.length, 1: files.length }));
      }
      return;
    }
    setNotice(
      donePaths.length === 1
        ? t("Uploaded → {0}", { 0: donePaths[0] })
        : t("Uploaded {0} files → {1}", { 0: donePaths.length, 1: cwd }),
    );
  }

  function cancelUpload() {
    uploadAbortRef.current?.abort();
  }

  // ── Render ───────────────────────────────────────────────────────────────

  const segments = pathSegments(cwd);

  /**
   * What we actually draw. Dotfiles are hidden by default — Android apps
   * drop a lot of `.nomedia`, `.thumbnails`, `.git` noise in shared
   * storage, and none of it is what a person browsing their photos wants
   * to see. The settings dialog can turn them back on.
   */
  const visibleEntries = useMemo(
    () =>
      (entries ?? []).filter(
        (e) => settings.showHidden || !e.name.startsWith("."),
      ),
    [entries, settings.showHidden],
  );
  const hiddenCount = (entries?.length ?? 0) - visibleEntries.length;
  const isPinned = pinned.includes(cwd);

  return (
    <div className="fm-two-col">
      {/* ── Left sidebar: pinned paths ───────────────────────────────── */}
      <aside className="fm-sidebar" ref={sidebarRef} style={{ width: split.width }}>
        <div className="fm-sidebar-head">
          <span className="fm-sidebar-title">{t("📌 Pinned")}</span>
          <button
            className="fm-pin-btn"
            onClick={pinCurrent}
            title={(isPinned ? t("Unpin current path") : t("Pin current path"))}
            aria-label={(isPinned ? t("Unpin current path") : t("Pin current path"))}
          >
            {isPinned ? "★" : "☆"}
          </button>
        </div>

        <div className="fm-pin-list" role="list">
          {pinned.length === 0 && (
            <p className="fm-pin-empty">
              {t("Click ☆ to pin a folder.")}</p>
          )}
          {pinned.map((p) => (
            <div key={p} className="fm-pin-item" role="listitem">
              <button
                className={`fm-pin-path${p === cwd ? " active" : ""}${
                  dropTarget === p ? " fm-drop-target" : ""
                }`}
                onClick={() => void list(p)}
                title={p}
                onDragOver={(evt) => onDropOver(evt, p)}
                onDragLeave={(evt) => onDropLeave(evt, p)}
                onDrop={(evt) => onDrop(evt, p)}
              >
                📁
                <span className="fm-pin-label">
                  {p === "/" ? "/ (root)" : p.split("/").pop()}
                </span>
              </button>
              <button
                className="fm-pin-remove"
                onClick={() => unpin(p)}
                title={t("Remove pin")}
                aria-label={`Remove pin ${p}`}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </aside>

      <SplitHandle
        anchorRef={sidebarRef}
        onDragStart={split.onDragStart}
        onDrag={split.onDrag}
        onNudge={split.onNudge}
        onDragEnd={split.onDragEnd}
        onReset={split.onReset}
        label={t("Resize the pinned paths column")}
      />

      {/* ── Main area ─────────────────────────────────────────────── */}
      <main
        className="fm-main"
        ref={mainRef}
        onMouseDown={onItemsMouseDown}
        onContextMenu={(ev) => {
          // Only the empty part of the folder: the items have their own
          // menu, and every control in the toolbar keeps the browser's.
          // In list view the space below the last row belongs to this
          // element rather than to the list, so it has to be caught here.
          const el = ev.target as HTMLElement;
          const onBackground =
            el === ev.currentTarget ||
            el === itemsRef.current ||
            el.classList.contains("fm-grid") ||
            el.classList.contains("file-list");
          if (!onBackground) return;
          ev.preventDefault();
          clearSelection();
          setNewMenu({ x: ev.clientX, y: ev.clientY });
        }}
      >
        <section className="panel" style={{ margin: 0, padding: "10px 14px" }}>
          {/* ── Toolbar ── */}
          <div className="fm-toolbar">
            <div className="fm-toolbar-nav">
              <button
                className="fm-icon-btn"
                onClick={() => void list(parentPath(cwd))}
                disabled={busy || cwd === "/"}
                title={t("Parent folder")}
                aria-label={t("Go to parent folder")}
              ><FmIcon name="up" size={17} /></button>
              <button
                className="fm-icon-btn"
                onClick={() => void list(cwd)}
                disabled={busy}
                title={t("Refresh")}
                aria-label={t("Refresh")}
              ><FmIcon name="refresh" size={16} /></button>
            </div>

            {/* Breadcrumb (double-click to edit path) */}
            <div
              className="fm-breadcrumb"
              role="navigation"
              aria-label={t("Path")}
              onDoubleClick={() => setPathEditing(true)}
              title={t("Double-click to edit path")}
            >
              {pathEditing ? (
                <input
                  ref={pathInputRef}
                  className="fm-breadcrumb-input"
                  defaultValue={cwd}
                  onKeyDown={(ev) => {
                    if (ev.key === "Enter") {
                      const v = (ev.currentTarget.value || "").trim();
                      if (v) void list(v.startsWith("/") ? v : "/" + v);
                      setPathEditing(false);
                    } else if (ev.key === "Escape") {
                      setPathEditing(false);
                    }
                  }}
                  onBlur={() => setPathEditing(false)}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  aria-label={t("Edit path")}
                />
              ) : (
                segments.map((seg, i) => (
                  <span key={i} className="fm-breadcrumb-item">
                    {i > 0 && <span className="fm-breadcrumb-sep">/</span>}
                    <button
                      className="fm-breadcrumb-btn"
                      onClick={() => {
                        const target = seg === "/"
                          ? "/"
                          : "/" + segments.slice(1, i + 1).join("/");
                        void list(target);
                      }}
                      title={seg === "/" ? "Root" : seg}
                    >
                      {seg === "/" ? <FmIcon name="folder" size={14} /> : seg}
                    </button>
                  </span>
                ))
              )}
            </div>

            {/* Right: new + view toggle + upload + select-mode toggle */}
            <div className="fm-toolbar-right">
              {/* New folder / new text document. The menu is anchored to
                  the button, and opens at the cursor when the empty part
                  of the folder is right-clicked. */}
              <button
                className="fm-icon-btn"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setNewMenu({ x: r.left, y: r.bottom + 6 });
                }}
                title={t("New folder or text document")}
                aria-label={t("New folder or text document")}
                aria-haspopup="menu"
                aria-expanded={newMenu !== null}
              >
                <FmIcon name="plus" size={16} />
              </button>
              {/* List ⇄ Grid view switch */}
              <div className="fm-view-toggle" role="group" aria-label={t("View mode")}>
                <button
                  className={`fm-view-btn${viewMode === "list" ? " active" : ""}`}
                  onClick={() => switchView("list")}
                  title={t("List view")}
                  aria-pressed={viewMode === "list"}
                >
                  <FmIcon name="list" size={15} />
                </button>
                <button
                  className={`fm-view-btn${viewMode === "grid" ? " active" : ""}`}
                  onClick={() => switchView("grid")}
                  title={t("Icon view")}
                  aria-pressed={viewMode === "grid"}
                >
                  <FmIcon name="grid" size={15} />
                </button>
              </div>
              {CHECKBOX_SELECT && (
                <button
                  className={`fm-icon-btn${selectMode ? " active" : ""}`}
                  onClick={() => {
                    if (selectMode) exitSelectMode();
                    else setSelectMode(true);
                  }}
                  title={
                    (selectMode ? t("Hide the checkboxes") : t("Show checkboxes to tick files one by one"))
                  }
                  aria-pressed={selectMode}
                >
                  <FmIcon name="check" size={16} />
                </button>
              )}
              <button
                className="fm-icon-btn"
                onClick={() => setSettingsOpen(true)}
                title={t("File Manager settings")}
                aria-label={t("File Manager settings")}
              >
                <FmIcon name="gear" size={17} />
              </button>
              <label className="fm-upload-btn" title={(uploading ? t("Uploading…") : t("Upload files here"))}>
                {uploading ? <span className="fm-uploading-dot">⬤</span> : (<><FmIcon name="upload" size={13} /><span>{t("Upload")}</span></>)}
                <input
                  type="file"
                  multiple
                  onChange={(e) => void onUpload(e)}
                  disabled={uploading}
                  style={{ display: "none" }}
                />
              </label>
            </div>
          </div>

          {/* ── Status banners ── */}
          {notice && <div className="banner info" style={{ margin: "8px 0 0" }}>{notice}</div>}
          {error && <div className="banner error" style={{ margin: "8px 0 0" }}>{error}</div>}

          {/* ── File list / icon grid ── */}
          {entries !== null && (
            <>
              {/* ── Selection action bar ── */}
              {/* Hidden while a marquee is being drawn: the bar takes up
                  a line and would shift the rows out from under the
                  rectangle. */}
              {selected.size > 0 && !marquee && (
                <div className="fm-sel-bar" style={{ marginTop: 6 }}>
                  <span className="fm-sel-count">{t("{0} selected", { 0: selected.size })}</span>
                  {!selectMode && (
                    // Marquee and checkboxes are two separate ways of
                    // selecting — say so, otherwise the ticked boxes and
                    // a dragged-out range look like the same mode.
                    <span className="muted fm-sel-hint">
                      {t("drag to select a range")}</span>
                  )}
                  <button className="fm-sel-btn" onClick={() => void navigator.clipboard.writeText([...selected].map((n) => `"${n}"`).join(" "))}>{t("📋 Copy Names")}</button>
                  <button className="fm-sel-btn" onClick={() => void navigator.clipboard.writeText(selected.has("..") ? "" : [...selected].map((n) => fullPath(cwd, n)).join("\n"))}>{t("🔗 Copy Paths")}</button>
                  <button className="fm-sel-btn danger" onClick={deleteSelected}>{t("🗑 Delete")}</button>
                  <button className="fm-sel-btn danger" onClick={clearSelection}>{t("✕ Clear")}</button>
                </div>
              )}

              <div className="fm-items" ref={itemsRef}>
              {viewMode === "grid" ? (
                <div className="fm-grid" data-thumb={settings.thumbSize} style={{ marginTop: selected.size > 0 ? 6 : 6 }}>
                  {visibleEntries.length === 0 && (
                    <div className="fm-grid-empty muted">
                      {hiddenCount > 0
                        ? `(no visible files — ${hiddenCount} hidden)`
                        : "(empty directory)"}
                    </div>
                  )}
                  {visibleEntries.map((e) => {
                    const isSelected = selected.has(e.name);
                    return (
                      <div
                        key={e.name}
                        className={`fm-grid-item fm-drag-source${isSelected ? " selected" : ""}${
                          dropTarget === fullPath(cwd, e.name) ? " fm-drop-target" : ""
                        }`}
                        data-fm-name={e.name}
                        draggable
                        onDragStart={(evt) => onEntryDragStart(evt, e)}
                        onDragEnd={onEntryDragEnd}
                        onDragOver={(evt) => {
                          // Only a folder can take the drop.
                          if (e.type !== LinuxFileType.Directory) return;
                          onDropOver(evt, fullPath(cwd, e.name));
                        }}
                        onDragLeave={(evt) => onDropLeave(evt, fullPath(cwd, e.name))}
                        onDrop={(evt) =>
                          onDrop(evt, fullPath(cwd, e.name), e.type === LinuxFileType.Directory)
                        }
                        onClick={(evt) => {
                          // A click that ends a marquee drag must not toggle.
                          if (justMarqueed()) return;
                          // A click that ends a drop must not open the file
                          // that was just moved.
                          if (justDragged()) return;
                          if (selectMode) {
                            setSelected((prev) => {
                              const next = new Set(prev);
                              if (next.has(e.name)) next.delete(e.name);
                              else next.add(e.name);
                              return next;
                            });
                            setLastSelected(e.name);
                          } else {
                            clearSelection();
                            ctxOpen(e);
                          }
                        }}
                        onContextMenu={(ev) => {
                          if (!selectMode) {
                            setSelected(new Set([e.name]));
                            setLastSelected(e.name);
                          }
                          handleContextMenu(ev, e);
                        }}
                        title={`${e.name} \u00b7 ${dragHint}`}
                        aria-selected={selectMode ? isSelected : undefined}
                      >
                        {selectMode && (
                          <span
                            className={`fm-grid-check${isSelected ? " on" : ""}`}
                            aria-hidden="true"
                          >
                            ✓
                          </span>
                        )}
                        <GridThumbnail
                          entry={e}
                          cwd={cwd}
                          session={session}
                          cache={thumbCache.current}
                          enabled={settings.showThumbnails}
                          px={THUMB_PX[settings.thumbSize]}
                        />
                        <div className="fm-grid-name">{e.name}</div>
                        {settings.showSizes && (
                          <div className="fm-grid-size muted">
                            {e.type === LinuxFileType.Directory ? "Folder" : formatSize(e.size)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
            <div className="file-list" style={{ marginTop: 6 }}>
              <div className="row header">
                {/* 4px gutter when selectMode off; 28px checkbox when on */}
                <div style={{ width: selectMode ? 28 : 4, flexShrink: 0, transition: "width 0.15s" }} />
                <div>{t("Name")}</div>
                <div>{t("Size")}</div>
                <div>{t("Mode")}</div>
              </div>
              {visibleEntries.length === 0 && (
                <div className="row">
                  <div style={{ width: selectMode ? 28 : 4, flexShrink: 0 }} />
                  <div className="row-name muted">
                    {hiddenCount > 0
                      ? `(no visible files — ${hiddenCount} hidden)`
                      : "(empty directory)"}
                  </div><div></div><div></div>
                </div>
              )}
              {visibleEntries.map((e) => {
                const isSelected = selected.has(e.name);
                return (
                <div
                  key={e.name}
                  className={`row fm-drag-source${isSelected ? " selected" : ""}${
                    selectMode ? " sel-row" : " clickable"
                  }${dropTarget === fullPath(cwd, e.name) ? " fm-drop-target" : ""}`}
                  data-fm-name={e.name}
                  draggable
                  onDragStart={(evt) => onEntryDragStart(evt, e)}
                  onDragEnd={onEntryDragEnd}
                  onDragOver={(evt) => {
                    // Only a folder can take the drop.
                    if (e.type !== LinuxFileType.Directory) return;
                    onDropOver(evt, fullPath(cwd, e.name));
                  }}
                  onDragLeave={(evt) => onDropLeave(evt, fullPath(cwd, e.name))}
                  onDrop={(evt) =>
                    onDrop(evt, fullPath(cwd, e.name), e.type === LinuxFileType.Directory)
                  }
                  onClick={(evt) => {
                    // A click that ends a marquee drag must not toggle.
                    if (justMarqueed()) return;
                    // A click that ends a drop must not open the file that
                    // was just moved.
                    if (justDragged()) return;
                    if (selectMode) {
                      // Toggle selection on checkbox click area or row click
                      setSelected((prev) => {
                        const next = new Set(prev);
                        if (next.has(e.name)) next.delete(e.name);
                        else next.add(e.name);
                        return next;
                      });
                      setLastSelected(e.name);
                    } else {
                      // Normal mode: click = open/preview
                      clearSelection();
                      ctxOpen(e);
                    }
                  }}
                  onContextMenu={(ev) => {
                    if (!selectMode) {
                      // In normal mode, select the item before showing ctx menu
                      setSelected(new Set([e.name]));
                      setLastSelected(e.name);
                    }
                    handleContextMenu(ev, e);
                  }}
                  title={
                    (e.type === LinuxFileType.Directory ? t("Click to open") : t("Click to preview")) +
                    ` \u00b7 ${dragHint}`
                  }
                >
                  {/* 4px gutter when selectMode off; full checkbox when on */}
                  <div
                    style={{
                      width: selectMode ? 28 : 4,
                      flexShrink: 0,
                      transition: "width 0.15s",
                      overflow: "hidden",
                      cursor: selectMode ? "pointer" : "default",
                    }}
                  >
                    {selectMode && (
                      <input
                        type="checkbox"
                        aria-label={`Select ${e.name}`}
                        checked={isSelected}
                        onChange={() => {
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (next.has(e.name)) next.delete(e.name);
                            else next.add(e.name);
                            return next;
                          });
                          setLastSelected(e.name);
                        }}
                        onClick={(evt) => evt.stopPropagation()}
                      />
                    )}
                  </div>
                  <div className="row-name">
                    {e.type === LinuxFileType.Link ? "↪ " :
                     e.type === LinuxFileType.Directory ? "📁 " : "📄 "}
                    {e.name}
                  </div>
                  <div className="muted">
                    {e.type === LinuxFileType.Directory ? "—" : formatSize(e.size)}
                  </div>
                  <div className="muted">{formatMode(e.mode)}</div>
                </div>
              );})}
            </div>
              )}
              </div>
            </>
          )}

          {/* The rubber-band rectangle, in the scroll container's own
              coordinates so it scrolls with the content. */}
          {marquee && (
            <div
              className="fm-marquee"
              style={{
                left: marquee.left,
                top: marquee.top,
                width: marquee.width,
                height: marquee.height,
              }}
            />
          )}

          {entries === null && !error && !busy && (
            <div className="muted" style={{ padding: "12px 0" }}>
              {t("Navigate to a folder to browse its contents.")}</div>
          )}
        </section>
      </main>

      {/* ── Context menu ──────────────────────────────────────────── */}
      {contextMenu && (
        <ContextMenuUI
          menu={contextMenu}
          onClose={() => setContextMenu(null)}
          onOpen={() => ctxOpen(contextMenu.entry)}
          onPreview={() => ctxPreview(contextMenu.entry)}
          onEdit={() => ctxEdit(contextMenu.entry)}
          onOpenTerminalHere={() => ctxOpenTerminalHere(contextMenu.path)}
          onPin={() => ctxPin(contextMenu.path)}
          onUnpin={() => ctxUnpin(contextMenu.path)}
          onCopyName={() => ctxCopyName(contextMenu.entry.name)}
          onCopyPath={() => ctxCopyPath(contextMenu.path)}
          onDownload={() => void download(contextMenu.entry)}
          onDelete={() => ctxDelete(contextMenu.entry)}
        />
      )}

      {/* ── Delete confirmation ───────────────────────────────────── */}
      {deleteTargets && (
        <DeleteConfirmDialog
          targets={deleteTargets}
          busy={deleting}
          onCancel={() => setDeleteTargets(null)}
          onConfirm={() => void confirmDelete()}
        />
      )}

      {/* ── New item ──────────────────────────────────────────────── */}
      {newMenu && !newKind && (
        <NewItemMenu
          x={newMenu.x}
          y={newMenu.y}
          onPick={(kind) => {
            setNewMenu(null);
            setNewKind(kind);
          }}
          onClose={() => setNewMenu(null)}
        />
      )}
      {newKind && (
        <NewItemDialog
          kind={newKind}
          cwd={cwd}
          validate={validateName}
          onCreate={(name) => createItem(newKind, name)}
          onClose={() => setNewKind(null)}
        />
      )}

      {/* ── Settings ──────────────────────────────────────────────── */}
      {settingsOpen && (
        <SettingsDialog
          settings={settings}
          onChange={updateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* ── Upload progress ───────────────────────────────────────── */}
      {upload && (
        <UploadProgress
          name={upload.name}
          index={upload.index}
          count={upload.count}
          sent={upload.sent}
          total={upload.total}
          startedAt={upload.startedAt}
          onCancel={cancelUpload}
        />
      )}

      {/* ── Preview modal ──────────────────────────────────────────── */}
      {preview && (
        <PreviewModal
          preview={preview}
          cwd={cwd}
          session={session}
          onClose={closePreview}
          onPrev={() => void jumpToSibling(Math.max(0, preview.index - 1))}
          onNext={() => void jumpToSibling(Math.min(preview.siblings.length - 1, preview.index + 1))}
          onJump={(i) => void jumpToSibling(i)}
          onDownload={() => void download({
            name: preview.name,
            type: LinuxFileType.File, mode: 0, size: 0, mtime: 0,
          } as Entry)}
        />
      )}
    </div>
  );
}

// ── Toolbar icons ───────────────────────────────────────────────────────────
//
// These used to be unicode characters (▲ ↺ ☰ ▦ ✓ ⚙). That looked fine for
// the arrows, but ⚙ falls back to an emoji glyph on most platforms: it
// renders as a tiny grey pictogram floating in the middle of the button,
// because emoji glyphs carry their own padding inside the em box. SVG
// scales to the box it is given and inherits `currentColor`, so the icon
// fills the button and follows the theme automatically.

type FmIconName =
  | "up"
  | "refresh"
  | "list"
  | "grid"
  | "check"
  | "gear"
  | "upload"
  | "folder"
  | "plus"
  | "file";

function FmIcon({ name, size = 16 }: { name: FmIconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ display: "block" }}
    >
      {name === "up" && <path d="M12 19V5M5 12l7-7 7 7" />}
      {name === "refresh" && (
        <>
          <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
          <path d="M21 3v5h-5" />
        </>
      )}
      {name === "list" && (
        <>
          <path d="M8 6h13M8 12h13M8 18h13" />
          <path d="M3 6h.01M3 12h.01M3 18h.01" />
        </>
      )}
      {name === "grid" && (
        <>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
        </>
      )}
      {name === "check" && <path d="M20 6 9 17l-5-5" />}
      {name === "gear" && (
        // Filled, not stroked: an outlined gear at 17px turns into a thin
        // spider that reads as half the size of the solid one.
        <path
          fill="currentColor"
          stroke="none"
          d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54A.49.49 0 0 0 14 2h-4a.49.49 0 0 0-.48.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.31-.08.63-.08.94s.02.63.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.04.24.24.41.48.41h4c.24 0 .44-.17.48-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58zM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2z"
        />
      )}
      {name === "upload" && (
        <>
          <path d="M12 16V4" />
          <path d="m7 9 5-5 5 5" />
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        </>
      )}
      {name === "folder" && (
        <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      )}
      {name === "plus" && <path d="M12 5v14M5 12h14" />}
      {name === "file" && (
        <>
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5" />
        </>
      )}
    </svg>
  );
}

// ── New item: the popup and the name sheet ──────────────────────────────────
//
// Two ways in, one flow: the toolbar's ＋ button and a right-click on the
// empty part of the folder both open the same little menu, which then
// asks for a name. Creating something without asking what to call it
// leaves a folder called "untitled folder" on the device, which nobody
// wants.

interface NewMenuProps {
  x: number;
  y: number;
  onPick: (kind: "folder" | "file") => void;
  onClose: () => void;
}

function NewItemMenu({ x, y, onPick, onClose }: NewMenuProps) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const down = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", down, true);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down, true);
      document.removeEventListener("keydown", key);
    };
  }, [onClose]);

  // Keep the menu on screen when the click lands near the bottom edge.
  const style: React.CSSProperties = {
    position: "fixed",
    top: Math.min(y, Math.max(8, window.innerHeight - 130)),
    left: Math.min(x, Math.max(8, window.innerWidth - 210)),
    zIndex: 9999,
  };

  return (
    <div ref={ref} className="ctx-menu" style={style} role="menu">
      <button className="ctx-item" role="menuitem" onClick={() => onPick("folder")}>
        <FmIcon name="folder" size={14} />
        {t("New Folder")}</button>
      <button className="ctx-item" role="menuitem" onClick={() => onPick("file")}>
        <FmIcon name="file" size={14} />
        {t("New Text Document")}</button>
    </div>
  );
}

interface NewItemDialogProps {
  kind: "folder" | "file";
  cwd: string;
  validate: (name: string) => string | null;
  onCreate: (name: string) => Promise<void>;
  onClose: () => void;
}

function NewItemDialog({ kind, cwd, validate, onCreate, onClose }: NewItemDialogProps) {
  const { t } = useI18n();
  const isFolder = kind === "folder";
  const [name, setName] = useState(isFolder ? "untitled folder" : "untitled.txt");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    // Select the whole default name, so typing replaces it — the same
    // thing Finder does.
    inputRef.current?.select();
  }, []);

  // Escape closes from anywhere in the sheet, not only while the input
  // has focus — the pointer may have wandered to the buttons.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  async function submit() {
    if (busy) return;
    const invalid = validate(name);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onCreate(name.trim());
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <div
      className="fm-confirm-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        className="fm-confirm fm-new"
        role="dialog"
        aria-modal="true"
        aria-label={(isFolder ? t("New folder") : t("New text document"))}
      >
        <div className="fm-confirm-icon" aria-hidden="true">
          {isFolder ? "📁" : "📄"}
        </div>
        <div className="fm-confirm-title">
          {(isFolder ? t("New Folder") : t("New Text Document"))}
        </div>
        <div className="fm-confirm-path" title={cwd}>
          {t("in {0}", { 0: cwd })}
        </div>

        <input
          ref={inputRef}
          className="fm-new-input"
          value={name}
          spellCheck={false}
          autoComplete="off"
          disabled={busy}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void submit();
            }
          }}
        />

        {error && <div className="fm-new-error">{error}</div>}

        <div className="fm-confirm-actions">
          <button className="ghost" onClick={onClose} disabled={busy}>
            {t("Cancel")}</button>
          <button className="primary" onClick={() => void submit()} disabled={busy || !name.trim()}>
            {(busy ? t("Creating…") : t("Create"))}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── SettingsDialog ──────────────────────────────────────────────────────────
//
// macOS System-Settings style sheet. Changes apply immediately (they are
// just preferences), so there is no OK/Cancel pair — only "Done".

interface SettingsDialogProps {
  settings: FmSettings;
  onChange: (patch: Partial<FmSettings>) => void;
  onClose: () => void;
}

function SettingsDialog({ settings, onChange, onClose }: SettingsDialogProps) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const Toggle = ({
    label,
    hint,
    checked,
    onToggle,
  }: {
    label: string;
    hint: string;
    checked: boolean;
    onToggle: (next: boolean) => void;
  }) => (
    <label className="fm-set-row">
      <span className="fm-set-text">
        <span className="fm-set-label">{label}</span>
        <span className="fm-set-hint">{hint}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`fm-switch${checked ? " on" : ""}`}
        onClick={() => onToggle(!checked)}
      >
        <span className="fm-switch-knob" />
      </button>
    </label>
  );

  return (
    <div
      className="fm-confirm-backdrop"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="fm-settings" role="dialog" aria-modal="true" aria-label={t("File Manager settings")}>
        <div className="fm-settings-head">
          <span className="fm-settings-icon" aria-hidden="true"><FmIcon name="gear" size={16} /></span>
          <span className="fm-settings-title">{t("File Manager Settings")}</span>
          <button className="fm-settings-close" onClick={onClose} aria-label={t("Close settings")}>✕</button>
        </div>

        <div className="fm-settings-body">
          <div className="fm-set-group">
            <div className="fm-set-group-title">{t("Files")}</div>
            <Toggle
              label={t("Show hidden files")}
              hint={t("Files and folders whose name starts with a dot, like .nomedia or .git")}
              checked={settings.showHidden}
              onToggle={(v) => onChange({ showHidden: v })}
            />
          </div>

          <div className="fm-set-group">
            <div className="fm-set-group-title">{t("Icon view")}</div>
            <Toggle
              label={t("Show image thumbnails")}
              hint={t("Load a preview of each image. Turn off to browse faster — nothing is downloaded from the device")}
              checked={settings.showThumbnails}
              onToggle={(v) => onChange({ showThumbnails: v })}
            />
            <Toggle
              label={t("Show file size")}
              hint={t("Display the size under each icon")}
              checked={settings.showSizes}
              onToggle={(v) => onChange({ showSizes: v })}
            />
            <div className="fm-set-row fm-set-row-static">
              <span className="fm-set-text">
                <span className="fm-set-label">{t("Thumbnail size")}</span>
                <span className="fm-set-hint">{t("How large thumbnails are decoded and drawn")}</span>
              </span>
              <div className="fm-set-seg" role="group" aria-label={t("Thumbnail size")}>
                {(["sm", "md", "lg"] as ThumbSize[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`fm-set-seg-btn${settings.thumbSize === s ? " active" : ""}`}
                    onClick={() => onChange({ thumbSize: s })}
                    aria-pressed={settings.thumbSize === s}
                    title={(s === "sm" ? t("Small") : (s === "md" ? t("Medium") : t("Large")))}
                  >
                    {(s === "sm" ? t("S") : (s === "md" ? t("M") : t("L")))}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="fm-settings-foot">
          <button className="primary" onClick={onClose}>{t("Done")}</button>
        </div>
      </div>
    </div>
  );
}

// ── DeleteConfirmDialog ─────────────────────────────────────────────────────
//
// macOS-style confirmation sheet. Deletion is irreversible on the device
// (no trash), so we always ask first and spell out the consequence —
// especially for directories, where the contents go too.

interface DeleteConfirmDialogProps {
  targets: DeleteTarget[];
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

function DeleteConfirmDialog({
  targets, busy, onCancel, onConfirm,
}: DeleteConfirmDialogProps) {
  const { t } = useI18n();
  const single = targets.length === 1;
  const hasDir = targets.some((t) => t.isDir);
  const name = single ? targets[0].name : `${targets.length} items`;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
      else if (e.key === "Enter") onConfirm();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel, onConfirm]);

  return (
    <div
      className="fm-confirm-backdrop"
      onClick={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}
    >
      <div className="fm-confirm" role="alertdialog" aria-modal="true" aria-label={t("Confirm delete")}>
        <div className="fm-confirm-icon" aria-hidden="true">🗑</div>
        <div className="fm-confirm-title">
          {single ? `Delete “${name}”?` : `Delete ${name}?`}
        </div>
        <div className="fm-confirm-body">
          {(single && targets[0].isDir ? t("This folder and everything inside it will be permanently removed from the device.") : (hasDir ? t("This permanently removes the selected items from the device, including the contents of any folders.") : t("This permanently removes the item from the device. It cannot be undone.")))}
        </div>
        {!single && (
          <ul className="fm-confirm-list">
            {targets.slice(0, 8).map((t) => (
              <li key={t.path}>
                {t.isDir ? "📁" : "📄"} {t.name}
              </li>
            ))}
            {targets.length > 8 && (
              <li className="muted">…and {targets.length - 8} more</li>
            )}
          </ul>
        )}
        <div className="fm-confirm-actions">
          <button className="ghost" onClick={onCancel} disabled={busy}>{t("Cancel")}</button>
          <button className="danger" onClick={onConfirm} disabled={busy}>
            {(busy ? t("Deleting…") : t("Delete"))}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── PreviewModal ────────────────────────────────────────────────────────────
//
// Modal overlay that hosts the preview UI. For images it adds keyboard
// ←/→ navigation between siblings and a macOS-style thumbnail strip at
// the bottom. Each thumbnail is lazy-loaded on first paint and cached.

interface PreviewModalProps {
  preview: PreviewState;
  cwd: string;
  session: AdbSession;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onJump: (index: number) => void;
  onDownload: () => void;
}

function PreviewModal({
  preview, cwd, session, onClose, onPrev, onNext, onJump, onDownload,
}: PreviewModalProps) {
  const { t } = useI18n();
  const isImage = preview.kind === "image";
  const hasSiblings = preview.siblings.length > 1;

  // Keyboard navigation for the image viewer.
  useEffect(() => {
    if (!isImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); onPrev(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); onNext(); }
      else if (e.key === "Escape") { e.preventDefault(); onClose(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isImage, onPrev, onNext, onClose]);

  return (
    <div
      className="preview-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="preview-modal">
        <div className="preview-header">
          <span className="preview-title">
            {preview.name}
            {hasSiblings && (
              <span className="preview-count"> ({preview.index + 1} / {preview.siblings.length})</span>
            )}
          </span>
          <div className="preview-actions">
            {isImage && hasSiblings && (
              <>
                <button
                  type="button"
                  className="preview-nav-btn"
                  onClick={onPrev}
                  disabled={preview.index <= 0}
                  title={t("Previous image (←)")}
                  aria-label={t("Previous image")}
                >‹</button>
                <button
                  type="button"
                  className="preview-nav-btn"
                  onClick={onNext}
                  disabled={preview.index >= preview.siblings.length - 1}
                  title={t("Next image (→)")}
                  aria-label={t("Next image")}
                >›</button>
              </>
            )}
            <button onClick={onDownload} className="primary">{t("⬇ Download")}</button>
            <button onClick={onClose} aria-label={t("Close preview")}>✕</button>
          </div>
        </div>

        <div className="preview-body">
          {preview.kind === "text" && preview.content !== undefined && (
            <pre className="preview-text">
              {preview.content}
            </pre>
          )}
          {preview.kind === "image" && preview.url && (
            <img
              src={preview.url}
              alt={preview.name}
              className="preview-image"
              draggable={false}
            />
          )}
          {preview.kind === "video" && preview.url && (
            <video
              controls autoPlay src={preview.url}
              className="preview-video"
            >
              {t("Your browser does not support this video format.")}</video>
          )}
          {preview.kind === "audio" && preview.url && (
            <div className="preview-audio">
              <div className="preview-audio-icon">🎵</div>
              <p className="preview-audio-name">{preview.name}</p>
              <audio controls autoPlay src={preview.url} style={{ width: "100%", maxWidth: 480 }}>
                {t("Your browser does not support audio playback.")}</audio>
            </div>
          )}
          {preview.kind === "binary" && (
            <div className="preview-binary">
              <div className="preview-binary-icon">📄</div>
              <p>{t("No preview available for this file type.")}</p>
              <button onClick={onDownload} className="primary">{t("⬇ Download")}</button>
            </div>
          )}
        </div>

        {/* ── Thumbnail strip — only for image viewer ──────────────── */}
        {isImage && hasSiblings && (
          <ThumbnailStrip
            siblings={preview.siblings}
            cwd={cwd}
            session={session}
            currentIndex={preview.index}
            onJump={onJump}
          />
        )}
      </div>
    </div>
  );
}

// ── ThumbnailStrip ──────────────────────────────────────────────────────────

interface ThumbnailStripProps {
  siblings: Entry[];
  cwd: string;
  session: AdbSession;
  currentIndex: number;
  onJump: (index: number) => void;
}

function ThumbnailStrip({
  siblings, cwd, session, currentIndex, onJump,
}: ThumbnailStripProps) {
  // Lazy-load thumbnails: we fetch each sibling's blob on first viewport
  // intersection. The current image is fetched eagerly so the strip
  // doesn't pop in after navigation. Cached by entry.name.
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Cancel flag so a later unmount doesn't set state from a stale fetch.
    let cancelled = false;
    const ensure = async (entry: Entry) => {
      if (thumbs[entry.name]) return;
      try {
        const remote = cwd.replace(/\/$/, "") + "/" + entry.name;
        const stream: ReadableStream<Uint8Array> =
          session.adb.sync.read(remote) as unknown as ReadableStream<Uint8Array>;
        const blob = await streamToBlob(stream);
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        setThumbs((prev) => ({ ...prev, [entry.name]: url }));
      } catch { /* ignore — failed thumb shows placeholder */ }
    };
    // Eagerly load the current item + its immediate neighbours so the
    // user sees thumbnails for adjacent images right away.
    const eager = new Set<number>([currentIndex]);
    if (currentIndex + 1 < siblings.length) eager.add(currentIndex + 1);
    if (currentIndex - 1 >= 0) eager.add(currentIndex - 1);
    for (const i of eager) void ensure(siblings[i]);

    // IntersectionObserver lazily loads the rest as the strip scrolls.
    const strip = stripRef.current;
    if (!strip || typeof IntersectionObserver === "undefined") return;
    const tiles = Array.from(strip.querySelectorAll<HTMLElement>("[data-thumb-idx]"));
    const io = new IntersectionObserver((entries) => {
      for (const obs of entries) {
        if (!obs.isIntersecting) continue;
        const target = obs.target as HTMLElement;
        const i = Number.parseInt(target.dataset.thumbIdx ?? "-1", 10);
        if (i >= 0) void ensure(siblings[i]);
      }
    }, { root: strip, rootMargin: "100px" });
    for (const t of tiles) io.observe(t);
    return () => {
      cancelled = true;
      io.disconnect();
    };
    // We intentionally depend on `cwd` + the index set so the strip
    // re-evaluates whenever the user navigates to a new directory.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cwd, siblings, currentIndex]);

  // Revoke object URLs on unmount to avoid leaking thumbnails.
  useEffect(() => {
    return () => {
      for (const url of Object.values(thumbs)) URL.revokeObjectURL(url);
    };
  }, [thumbs]);

  return (
    <div className="preview-thumbs" ref={stripRef}>
      {siblings.map((s, i) => {
        const url = thumbs[s.name];
        const active = i === currentIndex;
        return (
          <button
            key={s.name}
            type="button"
            className={`preview-thumb${active ? " is-active" : ""}`}
            data-thumb-idx={i}
            onClick={() => onJump(i)}
            title={s.name}
          >
            {url
              ? <img src={url} alt="" draggable={false} />
              : <span className="preview-thumb-placeholder">{s.name[0]?.toUpperCase() ?? "?"}</span>
            }
          </button>
        );
      })}
    </div>
  );
}

// ── Upload progress ──────────────────────────────────────────────────────────

/**
 * The little card that shows an upload going on.
 *
 * A gigabyte over USB takes a while, and a spinner that says nothing is
 * how people end up thinking the app has hung. This shows the bytes
 * sent, the rate, the time left, and offers a way out.
 */
function UploadProgress({
  name,
  index,
  count,
  sent,
  total,
  startedAt,
  onCancel,
}: {
  name: string;
  index: number;
  count: number;
  sent: number;
  total: number;
  startedAt: number;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const pct = total > 0 ? Math.min(100, (sent / total) * 100) : 0;
  const elapsed = Math.max(0.001, (Date.now() - startedAt) / 1000);
  const rate = sent / elapsed;
  const left = rate > 0 ? (total - sent) / rate : 0;
  return (
    <div className="fm-upload-progress" role="status" aria-live="polite">
      <div className="fm-upload-progress-head">
        <span className="fm-upload-progress-name" title={name}>
          {name}
        </span>
        {count > 1 && (
          <span className="fm-upload-progress-count">
            {t("{0} of {1}", { 0: index, 1: count })}
          </span>
        )}
        <button
          type="button"
          className="fm-upload-progress-cancel"
          onClick={onCancel}
          title={t("Cancel the upload")}
        >
          {t("Cancel")}</button>
      </div>
      <div className="fm-upload-progress-bar">
        <div
          className="fm-upload-progress-fill"
          style={{ width: `${pct.toFixed(1)}%` }}
        />
      </div>
      <div className="fm-upload-progress-meta">
        {formatSize(sent)} / {formatSize(total)} ({pct.toFixed(0)}%)
        {" · "}
        {formatSize(rate)}/s
        {left > 0 && left < 3600 && ` · ${Math.ceil(left)}s left`}
      </div>
    </div>
  );
}
