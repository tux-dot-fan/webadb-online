/**
 * Message export: turning a device's stored messages into files.
 *
 * Scope and honesty
 * -----------------
 * This module covers the messages the *shell user* can already read
 * without root, because the platform grants the shell these permissions
 * outright (AOSP `packages/Shell/AndroidManifest.xml`):
 *
 *   READ_SMS, WRITE_SMS, READ_CALL_LOG, WRITE_CALL_LOG, READ_CONTACTS
 *
 * That is what makes the following possible with nothing but `adb shell`:
 *
 *   • SMS / MMS bodies and their timestamps  — `content://sms`
 *   • the call log                            — `content://call_log`
 *   • contacts                                — `content://contacts`
 *   • putting SMS back into the phone         — `content insert`
 *
 * It deliberately does NOT touch WeChat. WeChat keeps its chat history in
 * `/data/data/com.tencent.mm/`, which only the app itself and root can
 * read, and the database is encrypted with SQLCipher under a key that
 * WeChat derives from the device's IMEI and the account's UIN. Reading
 * it needs a rooted phone plus a key that only exists on that phone.
 * Pretending otherwise would be a lie in the UI, so the WeChat path is
 * handled by `lib/tools/wechat.ts`, which says plainly when it cannot
 * proceed.
 *
 * The output formats
 * ------------------
 * Three, because people want different things:
 *
 *   • JSON — lossless, re-importable, for scripts and for the restore
 *     side of this tool.
 *   • CSV  — opens in any spreadsheet.
 *   • TXT  — a readable transcript, one message per line.
 *
 * A fourth, HTML, is deliberately NOT produced here: an HTML transcript
 * that embeds message bodies is a phishing-shaped artefact, and the
 * transcript people actually want to read is the chat app itself.
 */

import {
  WECHAT_MESSAGE_TYPES,
  type WeChatMessage,
} from "./wechat";

/** One exported message, in the shape the device stores it. */
export interface SmsMessage {
  /** The provider's row id. Not stable across devices — kept for display. */
  id: number;
  /** The other party: a phone number for SMS, an address for MMS. */
  address: string;
  /** The message body. */
  body: string;
  /** Unix milliseconds. */
  date: number;
  /** 1 = inbox, 2 = sent, 3 = draft, 4 = outbox, 5 = failed, 6 = queued. */
  type: number;
  /** 1 = read, 0 = unread. */
  read: number;
  /** The thread this message belongs to. */
  threadId: number;
}

/** One exported call-log entry. */
export interface CallLogEntry {
  id: number;
  /** The other party. */
  number: string;
  /** Unix milliseconds. */
  date: number;
  /** 1 = incoming, 2 = outgoing, 3 = missed, 4 = rejected, 5 = blocked. */
  type: number;
  /** Call duration in seconds. */
  duration: number;
}

export type ExportFormat = "json" | "csv" | "txt";

export interface ExportOptions {
  /** Which format to write. */
  format: ExportFormat;
  /**
   * Only include messages at or after this Unix-millisecond timestamp.
   * `undefined` means "everything".
   */
  since?: number;
  /**
   * Only include messages whose body or address contains this text
   * (case-insensitive). `undefined` means "no filter".
   */
  search?: string;
}

/**
 * Parse the output of `content query --uri content://sms`.
 *
 * The `content` command prints one line per row:
 *
 *   Row: 0 _id=1, address=+15551234567, body=Hello there, date=1700000000000, type=1, read=1, thread_id=3
 *
 * The awkward part is the body: it is printed raw, so a message that
 * contains a comma or a newline breaks naive comma-splitting. The
 * parser therefore anchors on the *known column names* and takes
 * everything up to the next known column as the value — so a body full
 * of commas survives, and a body containing a newline survives too
 * because rows are split on the `Row: N ` prefix rather than on
 * newlines.
 */
export function parseContentRows(stdout: string): Record<string, string>[] {
  const rows: Record<string, string>[] = [];
  // `Row: <n> ` starts a record. Everything until the next such prefix
  // belongs to this record — including any newline inside a body.
  const parts = stdout.split(/(?=^Row: \d+ )/m);
  for (const part of parts) {
    if (!/^Row: \d+ /.test(part)) continue;
    const body = part.replace(/^Row: \d+ /, "");
    if (!body.trim()) continue;
    rows.push(parseKeyedValues(body));
  }
  return rows;
}

/**
 * Split one `content query` record into its columns.
 *
 * `content` prints `key=value` pairs separated by `, `, but a value may
 * itself contain `, `. So we walk the string and only treat a comma as
 * a separator when what follows looks like `known_key=`.
 */
export function parseKeyedValues(body: string): Record<string, string> {
  // A column name is a word followed by `=`. The set of column names is
  // not known in advance, so we use the structural rule: a separator is
  // a comma followed by an identifier followed by `=`.
  const out: Record<string, string> = {};
  const re = /(?:^|, )([A-Za-z_][A-Za-z0-9_]*)=/g;
  const marks: { key: string; valueStart: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    marks.push({ key: m[1], valueStart: m.index + m[0].length });
  }
  for (let i = 0; i < marks.length; i++) {
    const { key, valueStart } = marks[i];
    // The next column's match begins with the ", " separator, so the
    // separator's own position is where this value ends. The match text
    // is ", " + key + "=", which is `key.length + 3` characters.
    const end =
      i + 1 < marks.length
        ? marks[i + 1].valueStart - marks[i + 1].key.length - 3
        : body.length;
    out[key] = body.slice(valueStart, end).trim();
  }
  return out;
}

/** Turn parsed rows into messages, dropping anything unusable. */
export function toSmsMessages(rows: Record<string, string>[]): SmsMessage[] {
  const out: SmsMessage[] = [];
  for (const row of rows) {
    const id = Number.parseInt(row._id ?? "", 10);
    if (!Number.isFinite(id)) continue;
    out.push({
      id,
      address: row.address ?? "",
      body: row.body ?? "",
      date: Number.parseInt(row.date ?? "0", 10) || 0,
      type: Number.parseInt(row.type ?? "1", 10) || 1,
      read: Number.parseInt(row.read ?? "0", 10) || 0,
      threadId: Number.parseInt(row.thread_id ?? "0", 10) || 0,
    });
  }
  return out;
}

/** Turn parsed rows into call-log entries. */
export function toCallLogEntries(rows: Record<string, string>[]): CallLogEntry[] {
  const out: CallLogEntry[] = [];
  for (const row of rows) {
    const id = Number.parseInt(row._id ?? "", 10);
    if (!Number.isFinite(id)) continue;
    out.push({
      id,
      number: row.number ?? "",
      date: Number.parseInt(row.date ?? "0", 10) || 0,
      type: Number.parseInt(row.type ?? "0", 10) || 0,
      duration: Number.parseInt(row.duration ?? "0", 10) || 0,
    });
  }
  return out;
}

/** Apply the date and text filters. */
export function filterMessages(
  messages: SmsMessage[],
  options: { since?: number; search?: string },
): SmsMessage[] {
  const search = options.search?.trim().toLowerCase();
  return messages.filter((m) => {
    if (options.since !== undefined && m.date < options.since) return false;
    if (!search) return true;
    return (
      m.body.toLowerCase().includes(search) ||
      m.address.toLowerCase().includes(search)
    );
  });
}

/** Apply the date and text filters to call-log entries. */
export function filterCallLog(
  entries: CallLogEntry[],
  options: { since?: number; search?: string },
): CallLogEntry[] {
  const search = options.search?.trim().toLowerCase();
  return entries.filter((e) => {
    if (options.since !== undefined && e.date < options.since) return false;
    if (!search) return true;
    return e.number.toLowerCase().includes(search);
  });
}

/** Quote a value for CSV, escaping quotes and wrapping when needed. */
export function csvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Render messages as CSV.
 *
 * The columns are the ones a spreadsheet user expects, in a stable
 * order, with the timestamp as an ISO string in UTC so the file sorts
 * correctly outside the phone's own timezone.
 */
export function messagesToCsv(messages: SmsMessage[]): string {
  const lines = ["date,type,read,address,body"];
  for (const m of messages) {
    lines.push(
      [
        csvCell(new Date(m.date).toISOString()),
        csvCell(String(m.type)),
        csvCell(m.read ? "read" : "unread"),
        csvCell(m.address),
        csvCell(m.body),
      ].join(","),
    );
  }
  return lines.join("\n") + "\n";
}

/** Render messages as a JSON document. */
export function messagesToJson(messages: SmsMessage[]): string {
  return (
    JSON.stringify(
      {
        format: "webadb-sms-export",
        version: 1,
        exportedAt: new Date().toISOString(),
        count: messages.length,
        messages,
      },
      null,
      2,
    ) + "\n"
  );
}

/** The human-readable name of a message direction. */
export function smsTypeName(type: number): string {
  switch (type) {
    case 1:
      return "received";
    case 2:
      return "sent";
    case 3:
      return "draft";
    case 4:
      return "outbox";
    case 5:
      return "failed";
    case 6:
      return "queued";
    default:
      return "unknown";
  }
}

/** Render messages as a plain-text transcript. */
export function messagesToTxt(messages: SmsMessage[]): string {
  const lines: string[] = [];
  let lastDay = "";
  for (const m of messages) {
    const d = new Date(m.date);
    const day = d.toISOString().slice(0, 10);
    if (day !== lastDay) {
      lines.push("");
      lines.push(`— ${day} —`);
      lastDay = day;
    }
    const time = d.toISOString().slice(11, 16);
    const dir = smsTypeName(m.type);
    lines.push(`[${time}] ${dir} ${m.address}: ${m.body}`);
  }
  return lines.join("\n").replace(/^\n/, "") + "\n";
}

/** Render messages in the requested format. */
export function formatMessages(
  messages: SmsMessage[],
  format: ExportFormat,
): string {
  switch (format) {
    case "json":
      return messagesToJson(messages);
    case "csv":
      return messagesToCsv(messages);
    case "txt":
      return messagesToTxt(messages);
  }
}

/** Render call-log entries as CSV. */
export function callLogToCsv(entries: CallLogEntry[]): string {
  const lines = ["date,type,duration_seconds,number"];
  for (const e of entries) {
    lines.push(
      [
        csvCell(new Date(e.date).toISOString()),
        csvCell(callTypeName(e.type)),
        csvCell(String(e.duration)),
        csvCell(e.number),
      ].join(","),
    );
  }
  return lines.join("\n") + "\n";
}

/** Render call-log entries as JSON. */
export function callLogToJson(entries: CallLogEntry[]): string {
  return (
    JSON.stringify(
      {
        format: "webadb-call-log-export",
        version: 1,
        exportedAt: new Date().toISOString(),
        count: entries.length,
        calls: entries,
      },
      null,
      2,
    ) + "\n"
  );
}

/** The human-readable name of a call direction. */
export function callTypeName(type: number): string {
  switch (type) {
    case 1:
      return "incoming";
    case 2:
      return "outgoing";
    case 3:
      return "missed";
    case 4:
      return "rejected";
    case 5:
      return "blocked";
    default:
      return "unknown";
  }
}

/** Render call-log entries as a plain-text transcript. */
export function callLogToTxt(entries: CallLogEntry[]): string {
  const lines: string[] = [];
  for (const e of entries) {
    const d = new Date(e.date);
    const when = `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
    const mins = Math.floor(e.duration / 60);
    const secs = e.duration % 60;
    const len = e.duration > 0 ? ` (${mins}:${String(secs).padStart(2, "0")})` : "";
    lines.push(`${when} ${callTypeName(e.type)} ${e.number}${len}`);
  }
  return lines.join("\n") + "\n";
}

/** Render call-log entries in the requested format. */
export function formatCallLog(
  entries: CallLogEntry[],
  format: ExportFormat,
): string {
  switch (format) {
    case "json":
      return callLogToJson(entries);
    case "csv":
      return callLogToCsv(entries);
    case "txt":
      return callLogToTxt(entries);
  }
}

/**
 * Quote a value for a `content insert --bind` argument.
 *
 * The `content` command's `--bind` takes `key:type:value`, and the value
 * runs to the end of the shell word — so a body containing spaces must be
 * quoted at the shell level, and one containing a single quote must be
 * escaped. This is the same escaping `adb shell` itself uses.
 */
export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

/**
 * Build the `content insert` command that writes one SMS back.
 *
 * `type` is written as 1 (inbox) because a restored message is history,
 * not a message the phone claims to have sent. `date` is the original
 * timestamp, so the message lands in its original place in the thread
 * rather than at the bottom as "now".
 */
export function buildInsertSmsCommand(message: SmsMessage): string {
  return [
    "content insert",
    "--uri content://sms",
    `--bind address:s:${shellQuote(message.address)}`,
    `--bind body:s:${shellQuote(message.body)}`,
    `--bind date:l:${message.date}`,
    "--bind type:i:1",
    `--bind read:i:${message.read ? 1 : 0}`,
    `--bind thread_id:i:${message.threadId}`,
  ].join(" ");
}

/**
 * Parse a JSON export back into messages.
 *
 * Used by the restore side of the tool, and by the tests. Returns `null`
 * when the file is not one of our exports, so the UI can say "this is
 * not an export file" rather than silently doing nothing.
 */
export function parseMessagesJson(text: string): SmsMessage[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const obj = data as Record<string, unknown>;
  if (obj.format !== "webadb-sms-export") return null;
  if (!Array.isArray(obj.messages)) return null;
  const out: SmsMessage[] = [];
  for (const raw of obj.messages) {
    if (typeof raw !== "object" || raw === null) continue;
    const m = raw as Record<string, unknown>;
    const address = typeof m.address === "string" ? m.address : "";
    const body = typeof m.body === "string" ? m.body : "";
    const date = typeof m.date === "number" ? m.date : 0;
    out.push({
      id: typeof m.id === "number" ? m.id : 0,
      address,
      body,
      date,
      type: typeof m.type === "number" ? m.type : 1,
      read: typeof m.read === "number" ? m.read : 0,
      threadId: typeof m.threadId === "number" ? m.threadId : 0,
    });
  }
  return out;
}

/* ── WeChat transcripts ──────────────────────────────────────────────── */

/**
 * Render WeChat messages in the requested format.
 *
 * The same three formats as the SMS export, so a user who exports both
 * ends up with files that look alike — but the WeChat transcript is
 * grouped by conversation and carries the contact's name, which is what
 * makes a chat history readable.
 */
export function formatWeChatMessages(
  messages: WeChatMessage[],
  format: ExportFormat,
  labels?: Map<string, string>,
): string {
  switch (format) {
    case "json":
      return weChatMessagesToJson(messages, labels);
    case "csv":
      return weChatMessagesToCsv(messages, labels);
    case "txt":
      return weChatMessagesToTxt(messages, labels);
  }
}

/** A WeChat message as JSON, in the shape the tool exports. */
export interface WeChatExportMessage {
  localId: number;
  serverId: number;
  createTime: number;
  isSender: number;
  type: number;
  typeName: string;
  text: string;
  raw: string;
  talker: string;
  label: string;
}

/** WeChat messages as JSON. */
export function weChatMessagesToJson(
  messages: WeChatMessage[],
  labels?: Map<string, string>,
): string {
  const rows: WeChatExportMessage[] = messages.map((m) => ({
    localId: m.localId,
    serverId: m.serverId,
    createTime: m.createTime,
    isSender: m.isSender,
    type: m.type,
    typeName: WECHAT_MESSAGE_TYPES[m.type] ?? "other",
    text: m.text,
    raw: m.raw,
    talker: m.talker,
    label: labels?.get(m.talker) ?? m.talker,
  }));
  return (
    JSON.stringify(
      {
        format: "webadb-wechat-export",
        exportedAt: new Date().toISOString(),
        messages: rows,
      },
      null,
      2,
    ) + "\n"
  );
}

/** WeChat messages as CSV. */
export function weChatMessagesToCsv(
  messages: WeChatMessage[],
  labels?: Map<string, string>,
): string {
  const header = ["time", "conversation", "direction", "type", "message"];
  const rows = messages.map((m) =>
    [
      new Date(m.createTime).toISOString(),
      labels?.get(m.talker) ?? m.talker,
      m.isSender ? "sent" : "received",
      WECHAT_MESSAGE_TYPES[m.type] ?? "other",
      m.text,
    ]
      .map(csvCell)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n") + "\n";
}

/** WeChat messages as a readable transcript, grouped by conversation. */
export function weChatMessagesToTxt(
  messages: WeChatMessage[],
  labels?: Map<string, string>,
): string {
  // Group by conversation, keeping the conversations in the order they
  // first appear so the transcript reads chronologically.
  const groups = new Map<string, WeChatMessage[]>();
  for (const message of messages) {
    const list = groups.get(message.talker);
    if (list) list.push(message);
    else groups.set(message.talker, [message]);
  }

  const blocks: string[] = [];
  for (const [talker, list] of groups) {
    const label = labels?.get(talker) ?? talker;
    const lines = [`=== ${label} (${talker}) ===`];
    for (const message of list) {
      const when = new Date(message.createTime)
        .toISOString()
        .replace("T", " ")
        .slice(0, 16);
      const who = message.isSender ? "me" : "them";
      lines.push(`${when} ${who}: ${message.text}`);
    }
    blocks.push(lines.join("\n"));
  }
  return blocks.join("\n\n") + "\n";
}
