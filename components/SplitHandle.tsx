"use client";

/**
 * A draggable divider between a sidebar and the rest of a panel.
 *
 * The handle is *not* a flex/grid child: it is absolutely positioned over
 * the boundary, so dragging it never reflows the layout it is measuring.
 * Its position comes from the sidebar's real edge (measured), not from
 * the width we asked for — otherwise a responsive clamp or a `max-width`
 * would leave the handle detached from the boundary it is supposed to
 * grab.
 *
 * Keyboard: ← / → nudge by 16px, Home resets to the default width.
 * Double-click resets too — that is the shortcut people reach for.
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useI18n } from "@/lib/i18n/provider";

export interface SplitHandleProps {
  /**
   * The element whose right edge the divider sits on (the sidebar).
   * Measured live so the handle stays glued to the real boundary.
   */
  anchorRef?: RefObject<HTMLElement | null>;
  /** Fallback position (px from the container's left edge) when there is no anchor. */
  left?: number;
  /** Called once when a drag starts, so the panel can note its base width. */
  onDragStart?: () => void;
  /** Called on every move with the total distance since the drag started. */
  onDrag?: (deltaX: number) => void;
  /** Called by the arrow keys: nudge by a fixed step from the current width. */
  onNudge?: (deltaX: number) => void;
  /** Called when the drag ends (pointer up or cancel). */
  onDragEnd?: () => void;
  /** Double-click / Home: back to the default width. */
  onReset?: () => void;
  /** Accessible name. */
  label: string;
}

const NUDGE = 16;

export function SplitHandle({
  anchorRef,
  left,
  onDragStart,
  onDrag,
  onNudge,
  onDragEnd,
  onReset,
  label,
}: SplitHandleProps) {
  const { t } = useI18n();
  const startX = useRef(0);
  const dragging = useRef(false);
  const [measured, setMeasured] = useState<number | null>(null);

  // Track the sidebar's right edge.
  useEffect(() => {
    const anchor = anchorRef?.current;
    const container = anchor?.offsetParent as HTMLElement | null;
    if (!anchor || !container) return;

    const measure = () => {
      const x = anchor.offsetLeft + anchor.offsetWidth;
      setMeasured((prev) => (prev === null || Math.abs(prev - x) > 0.5 ? x : prev));
    };
    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(anchor);
    ro.observe(container);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [anchorRef]);

  const position = measured ?? left ?? 0;

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      // Only the primary button drags; a right-click should still open a
      // context menu on whatever is underneath.
      if (e.button !== 0) return;
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Some browsers refuse capture for synthetic pointers.
      }
      startX.current = e.clientX;
      dragging.current = true;
      onDragStart?.();
    },
    [onDragStart],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging.current) return;
      onDrag?.(e.clientX - startX.current);
    },
    [onDrag],
  );

  const end = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging.current) return;
      dragging.current = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // already released
      }
      onDragEnd?.();
    },
    [onDragEnd],
  );

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        onNudge?.(-NUDGE);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        onNudge?.(NUDGE);
      } else if (e.key === "Home" || e.key === "Enter") {
        e.preventDefault();
        onReset?.();
      }
    },
    [onNudge, onReset],
  );

  return (
    <div
      className="split-handle"
      style={{ left: position }}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      tabIndex={0}
      title={t("Drag to resize · double-click to reset")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={onReset}
      onKeyDown={onKeyDown}
    >
      <span className="split-handle-grip" aria-hidden="true" />
    </div>
  );
}

/**
 * Sidebar width with drag-to-resize, remembered between sessions.
 *
 * The width lives in `localStorage` under `webadb.split.<key>`, so a
 * panel you widened stays widened after a reload — the same promise the
 * file manager's pinned paths make.
 */
export function useSplitWidth(opts: {
  /** Storage key suffix — one per panel. */
  key: string;
  /** Width used before the user ever drags. */
  initial: number;
  min: number;
  max: number;
  /**
   * The width the column actually has right now. CSS can clamp a
   * requested width (a narrow window, a `max-width`), and a drag that
   * started from the *requested* width would then jump. This returns
   * the rendered width so the drag begins where the column really is.
   */
  getBaseWidth?: () => number;
}) {
  const { key, initial, min, max } = opts;
  const getBaseWidthRef = useRef(opts.getBaseWidth);
  getBaseWidthRef.current = opts.getBaseWidth;

  const clamp = (n: number) => Math.min(max, Math.max(min, n));

  /*
   * The stored width is applied *after* mount, not in the state
   * initializer: the server has no localStorage, so reading it there
   * would make the server's markup and the first client render
   * disagree, and React would hydrate the wrong column width.
   */
  const [width, setWidth] = useState(initial);
  const widthRef = useRef(width);
  widthRef.current = width;
  const baseRef = useRef(width);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(`webadb.split.${key}`);
      if (raw === null) return;
      const n = Number.parseInt(raw, 10);
      if (!Number.isFinite(n)) return;
      setWidth(clamp(n));
    } catch {
      // Private mode, quota, whatever — the default is fine.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const onDragStart = useCallback(() => {
    const actual = getBaseWidthRef.current?.();
    baseRef.current = typeof actual === "number" && actual > 0 ? actual : widthRef.current;
  }, []);

  const onDrag = useCallback(
    (deltaX: number) => {
      const next = clamp(baseRef.current + deltaX);
      widthRef.current = next;
      setWidth(next);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setWidth, min, max],
  );

  // The arrow keys step away from wherever the column is *now*, not
  // from wherever the last drag started.
  const onNudge = useCallback(
    (deltaX: number) => {
      const next = clamp(widthRef.current + deltaX);
      widthRef.current = next;
      setWidth(next);
      try {
        window.localStorage.setItem(`webadb.split.${key}`, String(next));
      } catch {
        // ignore
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setWidth, min, max, key],
  );

  const onDragEnd = useCallback(() => {
    try {
      window.localStorage.setItem(`webadb.split.${key}`, String(widthRef.current));
    } catch {
      // Not being able to remember is not a reason to fail the drag.
    }
  }, [key]);

  const onReset = useCallback(() => {
    const next = clamp(initial);
    widthRef.current = next;
    setWidth(next);
    try {
      window.localStorage.setItem(`webadb.split.${key}`, String(next));
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setWidth, initial, min, max, key]);

  return { width, setWidth, onDragStart, onDrag, onNudge, onDragEnd, onReset };
}
