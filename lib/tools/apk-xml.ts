/**
 * The binary XML parser for Android manifests.
 *
 * An APK's `AndroidManifest.xml` is not text. It is Android's binary
 * XML format, which is what `aapt` compiles the source manifest into:
 * a string pool, a resource map, and a tree of typed elements.
 *
 * The format is small and completely specified by the chunk headers,
 * so it is worth parsing rather than shelling out to a tool: the whole
 * point of this tool is that the APK never leaves the browser.
 *
 * The layout, from the top:
 *
 *   header          type 0x0003, header size 8, total size
 *   string pool     type 0x0001 — every name in the document
 *   resource map    type 0x0180 — resource ids, parallel to the pool
 *   namespace       type 0x0100 — a prefix bound to a URI
 *   element         type 0x0102 — a start tag
 *                   type 0x0103 — an end tag
 *   cdata           type 0x0104
 *
 * Every chunk is a header (type, header size, size) followed by its
 * body, and the sizes are what make the format walkable: nothing has
 * to be guessed from the content.
 */

/** The chunk types this parser knows about. */
const RES_STRING_POOL_TYPE = 0x0001;
const RES_XML_START_NAMESPACE = 0x0100;
const RES_XML_END_NAMESPACE = 0x0101;
const RES_XML_START_ELEMENT = 0x0102;
const RES_XML_END_ELEMENT = 0x0103;
const RES_XML_CDATA = 0x0104;

/** The value types a typed value can have. */
export const TYPE_REFERENCE = 0x01;
export const TYPE_STRING = 0x03;
export const TYPE_INT_DEC = 0x10;
export const TYPE_INT_HEX = 0x11;
export const TYPE_INT_BOOLEAN = 0x12;

/** The namespace every framework attribute lives in. */
export const ANDROID_NS = "http://schemas.android.com/apk/res/android";

/** One attribute of an element. */
export interface AxmlAttribute {
  /** The namespace URI, empty for a plain attribute. */
  ns: string;
  /** The attribute name, without the prefix. */
  name: string;
  /** The value, when it is a string. */
  value?: string;
  /** The value's type, from the typed value. */
  type: number;
  /** The raw value, for the numeric types. */
  data: number;
  /** The attribute as `prefix:name`, for display. */
  qualified: string;
}

/** One element of the tree. */
export interface AxmlElement {
  /** The element name, without the prefix. */
  name: string;
  /** The namespace URI, empty for a plain element. */
  ns: string;
  /** The attributes. */
  attributes: AxmlAttribute[];
  /** The child elements. */
  children: AxmlElement[];
  /** The element's depth, counting from the root's children. */
  depth: number;
}

/** The parsed document. */
export interface AxmlDocument {
  /** The root element — always `manifest`. */
  root: AxmlElement;
  /** Every string in the document's string pool. */
  strings: string[];
}

/** Read a little-endian uint16. */
function u16(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

/** Read a little-endian uint32. */
function u32(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

/**
 * Read a UTF-16 string from the pool.
 *
 * The length is a uint16 in UTF-16 code units, followed by the string
 * and a two-byte terminator.
 */
function readUtf16(bytes: Uint8Array, offset: number): string {
  const length = u16(bytes, offset);
  if (length === 0xffff) return "";
  const start = offset + 2;
  const end = Math.min(start + length * 2, bytes.length);
  return new TextDecoder("utf-16le").decode(bytes.subarray(start, end));
}

/**
 * Read a UTF-8 string from the pool.
 *
 * The encoding stores two lengths: one in UTF-16 code units and one in
 * UTF-8 bytes. Both are one byte normally; when the high bit is set,
 * each length is two bytes and the string data starts four bytes in.
 */
function readUtf8(bytes: Uint8Array, offset: number): string {
  const first = bytes[offset];
  const second = bytes[offset + 1];
  if (first === undefined || second === undefined) return "";

  let utf8Length = second;
  let dataStart = offset + 2;
  if (first & 0x80) {
    utf8Length = ((second & 0x7f) << 8) | bytes[offset + 3];
    dataStart = offset + 4;
  }
  const end = Math.min(dataStart + utf8Length, bytes.length);
  return new TextDecoder("utf-8").decode(bytes.subarray(dataStart, end));
}

/**
 * Parse the string pool.
 *
 * The pool holds every name in the document — element names,
 * attribute names, namespace URIs and the string values — which is
 * why the parser keeps it around for the whole walk.
 */
function parseStringPool(
  bytes: Uint8Array,
  offset: number,
): { strings: string[]; size: number } {
  const headerSize = u16(bytes, offset + 2);
  const chunkSize = u32(bytes, offset + 4);
  const stringCount = u32(bytes, offset + 8);
  const flags = u32(bytes, offset + 16);
  const stringsStart = u32(bytes, offset + 20);
  const isUtf8 = (flags & 0x100) !== 0;

  const strings: string[] = [];
  for (let i = 0; i < stringCount; i++) {
    const stringOffset = u32(bytes, offset + headerSize + i * 4);
    const at = offset + stringsStart + stringOffset;
    if (at >= bytes.length) {
      strings.push("");
      continue;
    }
    strings.push(isUtf8 ? readUtf8(bytes, at) : readUtf16(bytes, at));
  }
  return { strings, size: chunkSize };
}

/**
 * Parse a binary XML document.
 *
 * @throws when the bytes are not a binary XML document at all.
 */
export function parseAxml(bytes: Uint8Array): AxmlDocument {
  if (bytes.length < 8) throw new Error("The manifest is too short to be a binary XML file.");
  const type = u16(bytes, 0);
  if (type !== 0x0003) {
    throw new Error(
      `This is not a binary Android manifest (chunk type 0x${type.toString(16)}).`,
    );
  }

  let strings: string[] = [];
  const stack: AxmlElement[] = [];
  let root: AxmlElement | null = null;

  let offset = u16(bytes, 2);
  const end = Math.min(u32(bytes, 4), bytes.length);

  while (offset + 8 <= end) {
    const chunkType = u16(bytes, offset);
    const chunkSize = u32(bytes, offset + 4);
    if (chunkSize === 0) break;

    switch (chunkType) {
      case RES_STRING_POOL_TYPE: {
        const pool = parseStringPool(bytes, offset);
        strings = pool.strings;
        break;
      }

      case RES_XML_START_NAMESPACE:
      case RES_XML_END_NAMESPACE:
      case RES_XML_CDATA:
        break;

      case RES_XML_START_ELEMENT: {
        const nsIndex = u32(bytes, offset + 16);
        const nameIndex = u32(bytes, offset + 20);
        const attributeStart = u16(bytes, offset + 24);
        const attributeSize = u16(bytes, offset + 26);
        const attributeCount = u16(bytes, offset + 28);

        const attributes: AxmlAttribute[] = [];
        // The attributes start after the chunk header (8), the node
        // header (8) and the attribute extension (attributeStart).
        const base = offset + 16 + attributeStart;
        for (let i = 0; i < attributeCount; i++) {
          const at = base + i * attributeSize;
          if (at + 20 > bytes.length) break;
          const attrNs = strings[u32(bytes, at)] ?? "";
          const attrName = strings[u32(bytes, at + 4)] ?? "";
          const rawValue = u32(bytes, at + 8);
          const valueType = bytes[at + 15];
          const valueData = u32(bytes, at + 16);

          const value =
            valueType === TYPE_STRING
              ? (strings[valueData] ?? (rawValue !== 0xffffffff ? (strings[rawValue] ?? "") : ""))
              : undefined;

          // The prefix of a namespaced attribute comes from the
          // namespace bindings, but the qualified name is what the
          // framework uses: `android:name`.
          const prefix = attrNs === ANDROID_NS ? "android" : "";
          attributes.push({
            ns: attrNs,
            name: attrName,
            value,
            type: valueType,
            data: valueData,
            qualified: prefix ? `${prefix}:${attrName}` : attrName,
          });
        }

        const element: AxmlElement = {
          name: strings[nameIndex] ?? "",
          ns: strings[nsIndex] ?? "",
          attributes,
          children: [],
          depth: stack.length,
        };

        if (stack.length === 0) {
          root = element;
        } else {
          stack[stack.length - 1].children.push(element);
        }
        stack.push(element);
        break;
      }

      case RES_XML_END_ELEMENT:
        stack.pop();
        break;

      default:
        // An unknown chunk: the size tells us where to go next.
        break;
    }

    offset += chunkSize;
  }

  if (!root) throw new Error("The manifest has no root element.");
  return { root, strings };
}

/** The value of one attribute, by qualified name. */
export function attributeValue(
  element: AxmlElement,
  qualified: string,
): string | undefined {
  const attribute = element.attributes.find((a) => a.qualified === qualified);
  if (!attribute) return undefined;
  if (attribute.value !== undefined) return attribute.value;
  switch (attribute.type) {
    case TYPE_INT_BOOLEAN:
      return attribute.data !== 0 ? "true" : "false";
    case TYPE_INT_HEX:
      return `0x${attribute.data.toString(16)}`;
    case TYPE_INT_DEC:
      return String(attribute.data);
    case TYPE_REFERENCE:
      return `@${attribute.data.toString(16)}`;
    default:
      return undefined;
  }
}

/** Every element in the tree with this name, at any depth. */
export function findElements(
  element: AxmlElement,
  name: string,
): AxmlElement[] {
  const found: AxmlElement[] = [];
  if (element.name === name) found.push(element);
  for (const child of element.children) {
    found.push(...findElements(child, name));
  }
  return found;
}

/** The first element with this name, at any depth. */
export function findElement(
  element: AxmlElement,
  name: string,
): AxmlElement | undefined {
  if (element.name === name) return element;
  for (const child of element.children) {
    const found = findElement(child, name);
    if (found) return found;
  }
  return undefined;
}
