/**
 * Local, browser-only conversation memory for the Terminal AI dialog.
 * Safe to read/write while the dialog is unmounted (e.g. when the user
 * closes it immediately after sending a command and output arrives later).
 */

export interface AiConversationTurn {
  id: string;
  prompt: string;
  command: string;
  output?: string;
  createdAt: number;
}

export interface AiConversationState {
  continuous: boolean;
  includeOutput: boolean;
  turns: AiConversationTurn[];
}

const STORAGE_KEY = "webadb.online:shell-ai-conversation";
const MAX_TURNS = 12;

const DEFAULT_STATE: AiConversationState = {
  continuous: false,
  includeOutput: false,
  turns: [],
};

export function loadAiConversation(): AiConversationState {
  if (typeof localStorage === "undefined") return DEFAULT_STATE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<AiConversationState>;
    const turns = Array.isArray(parsed.turns)
      ? parsed.turns
          .filter((turn): turn is AiConversationTurn => Boolean(turn && typeof turn.id === "string"))
          .map((turn) => ({
            id: turn.id,
            prompt: typeof turn.prompt === "string" ? turn.prompt : "",
            command: typeof turn.command === "string" ? turn.command : "",
            output: typeof turn.output === "string" ? turn.output : undefined,
            createdAt: typeof turn.createdAt === "number" ? turn.createdAt : Date.now(),
          }))
          .slice(-MAX_TURNS)
      : [];
    return {
      continuous: Boolean(parsed.continuous),
      includeOutput: Boolean(parsed.includeOutput),
      turns,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveAiConversation(state: AiConversationState): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...state, turns: state.turns.slice(-MAX_TURNS) }),
    );
  } catch {
    // Ignore storage failures in private modes.
  }
}

export function appendAiTurn(turn: AiConversationTurn): AiConversationState {
  const state = loadAiConversation();
  const next: AiConversationState = {
    ...state,
    turns: [...state.turns, turn].slice(-MAX_TURNS),
  };
  saveAiConversation(next);
  return next;
}

export function updateAiTurnOutput(id: string, output: string): AiConversationState {
  const state = loadAiConversation();
  const next: AiConversationState = {
    ...state,
    turns: state.turns.map((turn) => (turn.id === id ? { ...turn, output } : turn)),
  };
  saveAiConversation(next);
  return next;
}

export function clearAiConversation(): AiConversationState {
  const state = loadAiConversation();
  const next: AiConversationState = { ...state, turns: [] };
  saveAiConversation(next);
  return next;
}
