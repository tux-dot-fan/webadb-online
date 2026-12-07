/**
 * The rules behind drag-to-move.
 *
 * None of this talks to a device. These are the decisions that have to
 * be right *before* a command is sent — whether the move is legal at
 * all, where the entry ends up, what happens to the pinned paths — and
 * they are the part a unit test can check without a phone attached.
 */

/** One entry the user is about to move. */
export interface MoveCandidate {
  /** Absolute path of the entry on the device. */
  path: string;
  /** The entry's name inside its directory. */
  name: string;
  /** True when the entry is a directory. */
  isDirectory: boolean;
}

/** Why a move was refused. */
export type MoveRefusal =
  /** The entry already lives in the target directory. */
  | "already-there"
  /** A directory cannot be moved into itself or into its own subtree. */
  | "into-itself"
  /** The target already holds an entry with the same name. */
  | "name-conflict";

export interface MovePlan {
  ok: boolean;
  /** Set when the move was refused. */
  refusal?: MoveRefusal;
  /** The clashing entry name, for "name-conflict". */
  conflictName?: string;
}

/** Strip a trailing slash, but keep the root as "/". */
export function normalizeDir(path: string): string {
  const p = path.replace(/\/+$/, "");
  return p === "" ? "/" : p;
}

/** The directory an absolute path lives in. */
export function parentOf(path: string): string {
  const p = normalizeDir(path);
  const i = p.lastIndexOf("/");
  if (i <= 0) return "/";
  return p.slice(0, i);
}

/**
 * True when `child` is `parent` itself or sits somewhere below it.
 *
 * The separator matters: "/sdcard/ab" is *not* below "/sdcard/a".
 */
export function isUnder(parent: string, child: string): boolean {
  const p = normalizeDir(parent);
  const c = normalizeDir(child);
  if (p === c) return true;
  if (p === "/") return c.startsWith("/");
  return c.startsWith(p + "/");
}

/** Join a directory and an entry name into an absolute path. */
export function childPath(dir: string, name: string): string {
  const d = normalizeDir(dir);
  return d === "/" ? `/${name}` : `${d}/${name}`;
}

/**
 * Decide whether a move may go ahead.
 *
 * `targetNames` is the listing of the target directory, read on the
 * device just before the move: `mv` overwrites an existing entry
 * without asking, so a name that is already taken has to be refused
 * here rather than discovered as data loss afterwards.
 */
export function planMove(
  candidates: readonly MoveCandidate[],
  targetDir: string,
  targetNames: readonly string[],
): MovePlan {
  const target = normalizeDir(targetDir);
  for (const c of candidates) {
    // Dropping a file back into the folder it is already in does
    // nothing — say so instead of sending a pointless command.
    if (parentOf(c.path) === target) {
      return { ok: false, refusal: "already-there" };
    }
    // A directory cannot be moved into itself or into its own subtree:
    // the device would either fail with a message the user cannot act
    // on, or produce a tree nobody wants.
    if (c.isDirectory && isUnder(c.path, target)) {
      return { ok: false, refusal: "into-itself" };
    }
    if (targetNames.includes(c.name)) {
      return { ok: false, refusal: "name-conflict", conflictName: c.name };
    }
  }
  return { ok: true };
}

/**
 * Rewrite the pinned paths after a directory moved.
 *
 * A pin is an absolute path, so a directory that changes its path
 * invalidates every pin that pointed at it or into it. Dropping the
 * pin would lose a bookmark the user still wants; rewriting it keeps
 * the bookmark pointing at the same folder.
 */
export function remapPins(
  pins: readonly string[],
  oldPath: string,
  newPath: string,
): string[] {
  const from = normalizeDir(oldPath);
  const to = normalizeDir(newPath);
  // The root cannot move, so there is nothing to rewrite.
  if (from === "/") return [...pins];
  const out: string[] = [];
  for (const pin of pins) {
    if (pin === from) out.push(to);
    else if (isUnder(from, pin)) out.push(to + pin.slice(from.length));
    else out.push(pin);
  }
  return out;
}
