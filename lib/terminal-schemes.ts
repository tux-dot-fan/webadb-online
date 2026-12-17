import type { ITheme } from "@xterm/xterm";

/**
 * Colour schemes for the terminal.
 *
 * "default" follows the app's light/dark theme (what the terminal always
 * did); the rest are fixed palettes that look the same regardless of the
 * page theme, which is what people expect when they pick "Dracula" or
 * "Solarized".
 */
export type TerminalSchemeId =
  | "default"
  | "solarized-dark"
  | "solarized-light"
  | "dracula"
  | "nord"
  | "gruvbox-dark"
  | "one-dark";

export interface TerminalScheme {
  id: TerminalSchemeId;
  /** Proper name used in the menu; "Default" is localised by the caller. */
  label: string;
  /** Undefined for "default", which resolves from the page theme. */
  theme?: ITheme;
  /** Terminal surface colour, mirrored onto .xterm-container. */
  background?: string;
}

const PAGE_LIGHT_THEME: ITheme = {
  background: "#ffffff",
  foreground: "#1c2433",
  cursor: "#1c2433",
  selectionBackground: "rgba(37, 99, 235, 0.2)",
  black: "#1c2433",
  red: "#dc2626",
  green: "#15803d",
  yellow: "#b45309",
  blue: "#2563eb",
  magenta: "#7c3aed",
  cyan: "#0891b2",
  white: "#e6ebf5",
  brightBlack: "#5a657a",
  brightRed: "#ef4444",
  brightGreen: "#22c55e",
  brightYellow: "#f59e0b",
  brightBlue: "#3b82f6",
  brightMagenta: "#8b5cf6",
  brightCyan: "#06b6d4",
  brightWhite: "#ffffff",
};

const PAGE_DARK_THEME: ITheme = {
  background: "#0d1117",
  foreground: "#e6edf3",
  cursor: "#e6edf3",
  selectionBackground: "rgba(78, 161, 255, 0.25)",
  black: "#0d1117",
  red: "#ff7b72",
  green: "#3fb950",
  yellow: "#d29922",
  blue: "#58a6ff",
  magenta: "#bc8cff",
  cyan: "#39c5cf",
  white: "#e6edf3",
  brightBlack: "#484f58",
  brightRed: "#ffa198",
  brightGreen: "#56d364",
  brightYellow: "#e3b341",
  brightBlue: "#79c0ff",
  brightMagenta: "#d2a8ff",
  brightCyan: "#56d4dd",
  brightWhite: "#ffffff",
};

export const TERMINAL_SCHEMES: TerminalScheme[] = [
  { id: "default", label: "Default" },
  {
    id: "solarized-dark",
    label: "Solarized Dark",
    background: "#002b36",
    theme: {
      background: "#002b36",
      foreground: "#839496",
      cursor: "#93a1a1",
      selectionBackground: "rgba(147, 161, 161, 0.30)",
      black: "#073642",
      red: "#dc322f",
      green: "#859900",
      yellow: "#b58900",
      blue: "#268bd2",
      magenta: "#d33682",
      cyan: "#2aa198",
      white: "#eee8d5",
      brightBlack: "#002b36",
      brightRed: "#cb4b16",
      brightGreen: "#586e75",
      brightYellow: "#657b83",
      brightBlue: "#839496",
      brightMagenta: "#6c71c4",
      brightCyan: "#93a1a1",
      brightWhite: "#fdf6e3",
    },
  },
  {
    id: "solarized-light",
    label: "Solarized Light",
    background: "#fdf6e3",
    theme: {
      background: "#fdf6e3",
      foreground: "#657b83",
      cursor: "#586e75",
      selectionBackground: "rgba(88, 110, 117, 0.25)",
      black: "#073642",
      red: "#dc322f",
      green: "#859900",
      yellow: "#b58900",
      blue: "#268bd2",
      magenta: "#d33682",
      cyan: "#2aa198",
      white: "#eee8d5",
      brightBlack: "#002b36",
      brightRed: "#cb4b16",
      brightGreen: "#586e75",
      brightYellow: "#657b83",
      brightBlue: "#839496",
      brightMagenta: "#6c71c4",
      brightCyan: "#93a1a1",
      brightWhite: "#fdf6e3",
    },
  },
  {
    id: "dracula",
    label: "Dracula",
    background: "#282a36",
    theme: {
      background: "#282a36",
      foreground: "#f8f8f2",
      cursor: "#f8f8f2",
      selectionBackground: "rgba(68, 71, 90, 0.9)",
      black: "#21222c",
      red: "#ff5555",
      green: "#50fa7b",
      yellow: "#f1fa8c",
      blue: "#bd93f9",
      magenta: "#ff79c6",
      cyan: "#8be9fd",
      white: "#f8f8f2",
      brightBlack: "#6272a4",
      brightRed: "#ff6e6e",
      brightGreen: "#69ff94",
      brightYellow: "#ffffa5",
      brightBlue: "#d6acff",
      brightMagenta: "#ff92df",
      brightCyan: "#a4ffff",
      brightWhite: "#ffffff",
    },
  },
  {
    id: "nord",
    label: "Nord",
    background: "#2e3440",
    theme: {
      background: "#2e3440",
      foreground: "#d8dee9",
      cursor: "#d8dee9",
      selectionBackground: "rgba(136, 192, 208, 0.25)",
      black: "#3b4252",
      red: "#bf616a",
      green: "#a3be8c",
      yellow: "#ebcb8b",
      blue: "#81a1c1",
      magenta: "#b48ead",
      cyan: "#88c0d0",
      white: "#e5e9f0",
      brightBlack: "#4c566a",
      brightRed: "#bf616a",
      brightGreen: "#a3be8c",
      brightYellow: "#ebcb8b",
      brightBlue: "#81a1c1",
      brightMagenta: "#b48ead",
      brightCyan: "#8fbcbb",
      brightWhite: "#eceff4",
    },
  },
  {
    id: "gruvbox-dark",
    label: "Gruvbox Dark",
    background: "#282828",
    theme: {
      background: "#282828",
      foreground: "#ebdbb2",
      cursor: "#ebdbb2",
      selectionBackground: "rgba(146, 131, 116, 0.35)",
      black: "#282828",
      red: "#cc241d",
      green: "#98971a",
      yellow: "#d79921",
      blue: "#458588",
      magenta: "#b16286",
      cyan: "#689d6a",
      white: "#a89984",
      brightBlack: "#928374",
      brightRed: "#fb4934",
      brightGreen: "#b8bb26",
      brightYellow: "#fabd2f",
      brightBlue: "#83a598",
      brightMagenta: "#d3869b",
      brightCyan: "#8ec07c",
      brightWhite: "#ebdbb2",
    },
  },
  {
    id: "one-dark",
    label: "One Dark",
    background: "#282c34",
    theme: {
      background: "#282c34",
      foreground: "#abb2bf",
      cursor: "#528bff",
      selectionBackground: "rgba(97, 175, 239, 0.30)",
      black: "#282c34",
      red: "#e06c75",
      green: "#98c379",
      yellow: "#e5c07b",
      blue: "#61afef",
      magenta: "#c678dd",
      cyan: "#56b6c2",
      white: "#abb2bf",
      brightBlack: "#5c6370",
      brightRed: "#e06c75",
      brightGreen: "#98c379",
      brightYellow: "#e5c07b",
      brightBlue: "#61afef",
      brightMagenta: "#c678dd",
      brightCyan: "#56b6c2",
      brightWhite: "#ffffff",
    },
  },
];

const STORAGE_KEY = "webadb.shell.colorScheme";
const CHANGE_EVENT = "webadb:terminal-scheme";

function isSchemeId(value: unknown): value is TerminalSchemeId {
  return TERMINAL_SCHEMES.some((s) => s.id === value);
}

export function loadTerminalScheme(): TerminalSchemeId {
  if (typeof window === "undefined") return "default";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isSchemeId(saved) ? saved : "default";
  } catch {
    return "default";
  }
}

export function saveTerminalScheme(id: TerminalSchemeId): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Storage can be blocked; the in-memory state still applies.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function onTerminalSchemeChanged(handler: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

export function resolveTerminalTheme(
  id: TerminalSchemeId,
  pageTheme: "light" | "dark",
): { theme: ITheme; background: string } {
  const scheme = TERMINAL_SCHEMES.find((s) => s.id === id);
  if (scheme?.theme && scheme.background) {
    return { theme: scheme.theme, background: scheme.background };
  }
  if (pageTheme === "dark") {
    return { theme: PAGE_DARK_THEME, background: "#0d1117" };
  }
  return { theme: PAGE_LIGHT_THEME, background: "#ffffff" };
}
