/**
 * Reading WeChat's chat history out of a rooted phone.
 *
 * What is actually on the device
 * ------------------------------
 * WeChat keeps everything in its private directory:
 *
 *   /data/data/com.tencent.mm/MicroMsg/<account-hash>/
 *     ├── EnMicroMsg.db     — the main database (messages, contacts)
 *     ├── Msg/              — older versions put the databases here
 *     ├── WxFileIndex.db    — the index of every file that was sent
 *     └── … media folders   — voice2/, image2/, video/, sfs/, avatar/
 *
 * Only the app itself and root can read that directory, so this path
 * needs a rooted phone. There is no way around it and the UI says so
 * plainly rather than failing with a cryptic permission error.
 *
 * The key
 * -------
 * The database is SQLCipher-encrypted. Older WeChat releases derive the
 * key from the device's IMEI and the account's UIN:
 *
 *   key = first seven characters of MD5(IMEI + UIN), lowercase
 *
 * The account's UIN lives in
 * `/data/data/com.tencent.mm/shared_prefs/auth_info_key_prefs.xml`
 * under `_auth_uin`, and the IMEI is readable from the modem. Newer
 * WeChat releases changed this, so the key is also accepted as something
 * the user can type in — the two paths are complementary, not exclusive.
 *
 * What this module is responsible for
 * -----------------------------------
 * Locating the files, deriving or accepting the key, decrypting the
 * database and turning its rows into messages. Everything happens in
 * the browser; the device is only ever read from.
 */

/** A WeChat message, in the shape this tool exports. */
export interface WeChatMessage {
  /** The message's own id in the database. */
  localId: number;
  /** The server id, or 0 when the message never left the phone. */
  serverId: number;
  /** Unix milliseconds. */
  createTime: number;
  /** 1 = sent by the account owner, 0 = received. */
  isSender: number;
  /** WeChat's message type. See `WECHAT_MESSAGE_TYPES`. */
  type: number;
  /** The raw content column, which is XML for anything but text. */
  raw: string;
  /** The message body as text, with the XML reduced to something readable. */
  text: string;
  /** The conversation: a wxid, a room id, or a contact's username. */
  talker: string;
}

/** A contact, used to label a conversation. */
export interface WeChatContact {
  /** The wxid. */
  username: string;
  /** The name the account owner gave this contact. */
  remark: string;
  /** The nickname inside WeChat. */
  nickname: string;
  /** The alias, if any. */
  alias: string;
}

/**
 * WeChat's message types, with the meaning this tool can show.
 *
 * The number is the `Type` column in the `message` table. Only the
 * common ones are named; the rest are grouped by what the tool can do
 * with them.
 */
export const WECHAT_MESSAGE_TYPES: Record<number, string> = {
  1: "text",
  3: "image",
  34: "voice",
  42: "contact card",
  43: "video",
  47: "sticker",
  48: "location",
  49: "link or app message",
  50: "voice call",
  62: "short video",
  64: "voice call",
  70: "session history",
  99: "system",
  10000: "system",
  10002: "recall notice",
};

/** Where the WeChat databases live, relative to the package directory. */
export const WECHAT_PACKAGE = "com.tencent.mm";

/** The account folders, one per logged-in account. */
export const WECHAT_MICROMSG = `/data/data/${WECHAT_PACKAGE}/MicroMsg`;

/** The file that holds the account's UIN. */
export const WECHAT_AUTH_PREFS = `/data/data/${WECHAT_PACKAGE}/shared_prefs/auth_info_key_prefs.xml`;

/**
 * The database files worth reading, in the order they should be tried.
 *
 * `EnMicroMsg.db` is where current versions keep the messages. Older
 * versions split them across `Msg/MSG*.db`. Both are listed so the tool
 * can pick whatever the phone actually has.
 */
export const WECHAT_DATABASE_NAMES = [
  "EnMicroMsg.db",
  "Msg/MSG0.db",
  "Msg/MSG1.db",
  "Msg/MSG2.db",
];

/**
 * Read the account's UIN out of WeChat's preferences XML.
 *
 * The file looks like:
 *
 *   <map>
 *     <string name="_auth_uin">-1881034049</string>
 *     …
 *   </map>
 *
 * The value can be a number or a string, and the entity may be absent
 * altogether on a phone where WeChat has never been signed in.
 */
export function parseUin(xml: string): string | null {
  const match = xml.match(/name\s*=\s*"_auth_uin"\s*>\s*(-?\d+)\s*</);
  if (match) return match[1];
  const loose = xml.match(/_auth_uin[^\d-]{0,20}(-?\d{4,})/);
  return loose ? loose[1] : null;
}

/**
 * Pull the IMEI out of the output of `dumpsys iphonesubinfo`.
 *
 * The line looks like:
 *
 *   Device ID = 357725678854269
 *
 * Android 10 and later redact the IMEI unless the app holds
 * `READ_PRIVILEGED_PHONE_STATE`, so this can legitimately come back
 * empty — which is why the key can also be typed in.
 */
export function parseImei(dumpsys: string): string | null {
  const patterns = [
    /Device ID\s*=\s*(\d{14,17})/i,
    /imei\s*[:=]\s*(\d{14,17})/i,
    /getDeviceId\(\)\s*=\s*(\d{14,17})/,
  ];
  for (const pattern of patterns) {
    const match = dumpsys.match(pattern);
    if (match) return match[1];
  }
  return null;
}

/**
 * Reduce WeChat's XML content column to readable text.
 *
 * A text message stores its body directly. Everything else — a picture,
 * a voice note, a shared link, a location — stores an XML document, and
 * the interesting part is in different attributes depending on the type.
 *
 * The point of this function is to make the export *readable*, not to
 * reproduce the app: the raw XML is always kept alongside it, so nothing
 * is lost.
 */
export function describeWeChatContent(
  type: number,
  raw: string,
): string {
  const text = raw.trim();
  if (type === 1) return text;
  // Only real XML is worth parsing. A body that merely starts with a
  // "<" — a truncated message, a stray angle bracket — is left alone.
  // The test is a matching open and close of the same tag, which is
  // what a real WeChat payload looks like.
  if (!/^<([a-zA-Z][\w.-]*)[^>]*>[\s\S]*<\/\1>/.test(text)) return text;

  /** The value of an attribute, if the element has it. */
  function attr(tag: string, name: string): string | null {
    const match = text.match(
      new RegExp(`<${tag}[^>]*\\b${name}=["']([^"']*)["']`),
    );
    return match ? match[1] : null;
  }

  /**
   * The text of a child element, e.g. `<title>A link</title>`.
   *
   * WeChat's app messages carry their title and description as child
   * elements rather than as attributes, so both forms are needed.
   */
  function child(tag: string): string | null {
    const match = text.match(new RegExp(`<${tag}>([^<]*)</${tag}>`));
    if (!match) return null;
    const value = match[1].trim();
    return value || null;
  }

  const described = describeTyped(type, text, attr, child);
  // When the XML says nothing this function understands, the raw text is
  // more useful than a generic label: it is the only thing there is.
  return described || text;
}

/** Describe the content by type, or return null when nothing matches. */
function describeTyped(
  type: number,
  text: string,
  attr: (tag: string, name: string) => string | null,
  child: (tag: string) => string | null,
): string | null {
  switch (type) {
    case 3: {
      const length = attr("img", "length");
      return length ? `image (${length} bytes)` : "image";
    }
    case 34: {
      const length = attr("voicemsg", "length");
      return length ? `voice message (${length} bytes)` : "voice message";
    }
    case 43:
    case 62:
      return "video";
    case 47:
      return "sticker";
    case 42:
      return "contact card";
    case 48: {
      const place = child("desc") || attr("location", "desc");
      const label = child("label");
      if (place) return `location: ${place}`;
      if (label) return `location: ${label}`;
      return "location";
    }
    case 49: {
      const title = child("title") || attr("appmsg", "title");
      const desc = child("des") || attr("appmsg", "des");
      if (title && desc) return `${title} — ${desc}`;
      return title || desc || "link or app message";
    }
    case 50:
    case 64:
      return "voice call";
    case 70:
      return "session history";
    case 99:
    case 10000:
      return "system message";
    case 10002:
      return "recall notice";
    default:
      return null;
  }
}

/** A row of the `message` table, as SQLite returns it. */
interface RawMessageRow {
  localId?: number | null;
  MsgSvrID?: number | null;
  CreateTime?: number | null;
  IsSender?: number | null;
  Type?: number | null;
  StrContent?: string | null;
  Talker?: string | null;
}

/** Turn the `message` table into messages. */
export function toWeChatMessages(rows: Record<string, unknown>[]): WeChatMessage[] {
  const out: WeChatMessage[] = [];
  for (const row of rows) {
    const r = row as RawMessageRow;
    const type = Number(r.Type ?? 1);
    const raw = String(r.StrContent ?? "");
    out.push({
      localId: Number(r.localId ?? 0),
      serverId: Number(r.MsgSvrID ?? 0),
      createTime: Number(r.CreateTime ?? 0),
      isSender: Number(r.IsSender ?? 0),
      type,
      raw,
      text: describeWeChatContent(type, raw),
      talker: String(r.Talker ?? ""),
    });
  }
  return out;
}

/** Turn the `contact` table into contacts. */
export function toWeChatContacts(rows: Record<string, unknown>[]): WeChatContact[] {
  const out: WeChatContact[] = [];
  for (const row of rows) {
    const r = row as {
      username?: string | null;
      remark?: string | null;
      nickname?: string | null;
      alias?: string | null;
    };
    const username = String(r.username ?? "");
    if (!username) continue;
    out.push({
      username,
      remark: String(r.remark ?? ""),
      nickname: String(r.nickname ?? ""),
      alias: String(r.alias ?? ""),
    });
  }
  return out;
}

/**
 * The best name to show for a conversation.
 *
 * A conversation is identified by a wxid, but the person behind it has a
 * remark, a nickname and an alias, and the user picks one of those and
 * renames it. The remark wins, because that is what the phone's own
 * chat list shows.
 */
export function labelFor(
  talker: string,
  contacts: Map<string, WeChatContact>,
): string {
  const contact = contacts.get(talker);
  if (!contact) return talker;
  return contact.remark || contact.nickname || contact.alias || talker;
}

/**
 * Build the `SELECT` that reads the message table.
 *
 * WeChat's schema has changed across releases: the primary key is
 * `localId` in some versions and `MsgSvrID` in others, and the column
 * names differ in case. So the columns are looked up in the actual
 * table and only the ones that exist are selected — a query that names
 * a missing column fails outright, and a tool that fails on the
 * phone's version is worse than useless.
 */
export function buildMessageQuery(columns: string[]): string {
  const wanted = [
    ["localid", "localId"],
    ["msgsvrid", "MsgSvrID"],
    ["createtime", "CreateTime"],
    ["issender", "IsSender"],
    ["type", "Type"],
    ["strcontent", "StrContent"],
    ["talker", "Talker"],
  ] as const;

  const selected: string[] = [];
  for (const [needle, alias] of wanted) {
    const match = columns.find((c) => c.toLowerCase() === needle);
    if (match) selected.push(`${match} AS ${alias}`);
  }
  if (!selected.some((s) => s.endsWith("AS StrContent"))) return "";
  if (!selected.some((s) => s.endsWith("AS CreateTime"))) return "";
  return `SELECT ${selected.join(", ")} FROM message ORDER BY CreateTime ASC`;
}

/**
 * Build the `SELECT` that reads the contact table.
 *
 * The same story: `remark` and `alias` are not in every version.
 */
export function buildContactQuery(columns: string[]): string {
  const wanted = [
    ["username", "username"],
    ["remark", "remark"],
    ["nickname", "nickname"],
    ["alias", "alias"],
  ] as const;

  const selected: string[] = [];
  for (const [needle, alias] of wanted) {
    const match = columns.find((c) => c.toLowerCase() === needle);
    if (match) selected.push(`${match} AS ${alias}`);
  }
  if (!selected.some((s) => s.endsWith("AS username"))) return "";
  return `SELECT ${selected.join(", ")} FROM contact`;
}
