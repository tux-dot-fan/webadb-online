/**
 * The Terminal sidebar's "quick commands" — the one-click palette of
 * shell snippets stored in `localStorage`.
 *
 * Kept in its own module so both the sidebar list and the editor
 * dialog can share the type, the defaults and the persistence helpers
 * without importing each other.
 */

export interface SavedCommand {
  /** Stable id so we can reorder/delete without breaking keys. */
  id: string;
  label: string;
  command: string;
}

export const SAVED_COMMANDS_KEY = "webadb.shell.savedCommands";

/**
 * Built-in command palette. Editable: the user can add, rename, edit and
 * remove entries in the palette editor dialog, and the changes persist to
 * localStorage.
 *
 * Kept short on purpose — these are meant as one-click shortcuts, not a
 * replacement for typing into the PTY.
 */
export const DEFAULT_COMMANDS: SavedCommand[] = [
  { id: "c-pm-list",    label: "3rd-party packages",  command: "pm list packages -3" },
  { id: "c-pm-system",  label: "System packages",      command: "pm list packages -s | head -n 30" },
  { id: "c-df",         label: "Disk free",            command: "df -h /data /system" },
  { id: "c-free",       label: "Memory",               command: "free -h" },
  { id: "c-uptime",     label: "Uptime",               command: "uptime" },
  { id: "c-battery",    label: "Battery",              command: "dumpsys battery | head -n 30" },
  { id: "c-wm",         label: "Window state",         command: "dumpsys window | head -n 40" },
  { id: "c-thermal",       label: "Sensor temperatures",  command: "dumpsys thermalservice | head -n 60" },
  { id: "c-thermal-raw",   label: "Thermal zones (raw mC)", command: "for z in /sys/class/thermal/thermal_zone*; do n=$(basename \"$z\"); t=$(cat \"$z/temp\" 2>/dev/null); echo \"$n $t mC\"; done" },
  { id: "c-top",        label: "Top (3 ticks)",        command: "top -b -n 3 -d 1 | tail -n 20" },
  { id: "c-env",        label: "Env (PATH)",           command: "echo \"PATH=$PATH\"" },
  { id: "c-getprop",    label: "Device props",         command: "getprop ro.product.model ro.build.version.release ro.product.cpu.abi" },
  { id: "c-pmflags",    label: "pm install flags",      command: "pm install --help 2>&1 | head -n 40" },
  { id: "c-tmplist",    label: "Staged APKs in /tmp",   command: "ls -l /data/local/tmp/*.apk 2>&1" },
  { id: "c-tmpstaged",  label: "Check staged APK size",  command: "ls -l /data/local/tmp/xiuxin-app-v0.5.0-glide-optimized.apk 2>&1; stat -c %s /data/local/tmp/xiuxin-app-v0.5.0-glide-optimized.apk 2>&1" },
  { id: "c-checkapp",   label: "Is app installed?",     command: "pm list packages | grep -i xiuxin" },
];

/** Read the palette from localStorage, falling back to the defaults. */
export function loadSavedCommands(): SavedCommand[] {
  try {
    const raw = localStorage.getItem(SAVED_COMMANDS_KEY);
    if (!raw) return DEFAULT_COMMANDS;
    const arr = JSON.parse(raw) as SavedCommand[];
    if (!Array.isArray(arr) || arr.length === 0) return DEFAULT_COMMANDS;
    return arr;
  } catch {
    return DEFAULT_COMMANDS;
  }
}

/** Persist the palette. Storage failures (private mode) are ignored. */
export function saveSavedCommands(list: SavedCommand[]): void {
  try {
    localStorage.setItem(SAVED_COMMANDS_KEY, JSON.stringify(list));
  } catch { /* ignore */ }
}

/** Mint an id for a newly created command. */
export function newCommandId(): string {
  return `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}
