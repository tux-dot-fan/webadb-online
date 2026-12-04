/**
 * Desktop-mode context menu policy.
 *
 * In desktop mode the right-click belongs to the app, not to the browser:
 * every window provides its own menu (Terminal has copy/paste/theme, the
 * File Manager has its file actions, …). Leaving the browser's native menu
 * in place makes the app feel like a web page with a window manager bolted
 * on, so we suppress it document-wide.
 *
 * Editable fields keep the native menu — a textarea is the one place where
 * the browser's Cut/Copy/Paste is genuinely the right answer. The same
 * exception covers xterm.js' hidden helper textarea, except that the
 * terminal has its own menu, so it is excluded explicitly.
 */

/** Elements that keep the browser's own context menu. */
export const NATIVE_MENU_SELECTOR =
  "input, textarea, [contenteditable='true'], .allow-native-context-menu";

/**
 * Decide whether the browser's native context menu should be suppressed
 * for an event that landed on `target`.
 *
 * `target` may be any element of the event path — the check walks up from
 * it, so a click on a child of a textarea still counts as editable.
 */
export function shouldSuppressNativeContextMenu(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.closest !== "function") return true;
  const editable = el.closest(NATIVE_MENU_SELECTOR);
  if (!editable) return true;
  // xterm.js keeps a hidden textarea for keyboard input and moves it
  // under the cursor on right-click — it is not an editable field for
  // the user, and the terminal provides its own menu.
  if (editable.closest(".xterm-container")) return true;
  return false;
}
