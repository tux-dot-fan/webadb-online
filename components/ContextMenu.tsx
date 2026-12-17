"use client";

/**
 * A small, generic right-click menu.
 *
 * Every window in desktop mode gets its own menu — the browser's native
 * menu is suppressed on the desktop (see `Workspace`), so the app has to
 * provide the affordances the user expects: copy, paste, and the
 * window-specific commands.
 *
 * The styling reuses the `.ctx-menu` / `.ctx-item` classes the File
 * Manager already uses, so all menus in the app look the same.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface ContextMenuItem {
  /** Text shown in the menu. Empty for a separator. */
  label?: string;
  /** Emoji or glyph shown before the label. */
  icon?: string;
  /** Click handler. Omitted for separators. */
  onSelect?: () => void;
  /** Rendered greyed out and non-interactive. */
  disabled?: boolean;
  /** Destructive item — rendered in the danger colour. */
  danger?: boolean;
  /** Shows a checkmark on the left (for radio-style items). */
  checked?: boolean;
  /** A thin horizontal rule between groups of items. */
  separator?: boolean;
  /** Non-interactive group label, e.g. "Color Scheme". */
  heading?: string;
  /** Right-aligned hint, e.g. a keyboard shortcut. */
  hint?: string;
}

export interface ContextMenuProps {
  /** Viewport coordinates of the click. */
  x: number;
  y: number;
  items: ContextMenuItem[];
  /** Called when the menu should close (item chosen, click outside, Escape). */
  onClose: () => void;
}

const MENU_MARGIN = 8;

export function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  // Keep the menu inside the viewport. The menu is measured after it is
  // in the DOM, then nudged back in if it would overflow.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let left = x;
    let top = y;
    if (left + r.width > window.innerWidth - MENU_MARGIN) {
      left = Math.max(MENU_MARGIN, window.innerWidth - r.width - MENU_MARGIN);
    }
    if (top + r.height > window.innerHeight - MENU_MARGIN) {
      top = Math.max(MENU_MARGIN, window.innerHeight - r.height - MENU_MARGIN);
    }
    setPos((prev) =>
      prev.left === left && prev.top === top ? prev : { left, top },
    );
  }, [x, y, items]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDown, true);
    // Capture phase: xterm.js handles keydown on its hidden textarea in
    // the capture phase and stops the event there, so a bubbling
    // listener would never see Escape while the terminal has focus.
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [onClose]);

  // Portal to <body>: desktop windows are transformed (translate +
  // scale), and a `position: fixed` child of a transformed element is
  // positioned against that element instead of the viewport — the menu
  // would drift away from the cursor.
  return createPortal(
    <div
      ref={ref}
      className="ctx-menu"
      style={{ position: "fixed", left: pos.left, top: pos.top, zIndex: 9999 }}
      role="menu"
    >
      {items.map((item, i) => {
        if (item.separator) {
          return <div className="ctx-sep" key={`sep-${i}`} />;
        }
        if (item.heading) {
          return (
            <div className="ctx-heading" key={`head-${i}`}>
              {item.heading}
            </div>
          );
        }
        return (
          <button
            key={item.label ?? i}
            className={`ctx-item${item.danger ? " danger" : ""}`}
            role="menuitem"
            disabled={item.disabled}
            style={item.disabled ? { opacity: 0.45, cursor: "default" } : undefined}
            onClick={() => {
              if (item.disabled) return;
              item.onSelect?.();
              onClose();
            }}
          >
            {item.checked ? (
              <span aria-hidden="true">✓</span>
            ) : (
              item.icon && <span aria-hidden="true">{item.icon}</span>
            )}
            <span style={{ flex: 1 }}>{item.label}</span>
            {item.hint && (
              <span className="ctx-hint" aria-hidden="true">
                {item.hint}
              </span>
            )}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}
