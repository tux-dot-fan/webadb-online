/**
 * Reading the signature out of an APK.
 *
 * An APK can be signed three ways, and a modern build usually uses
 * more than one:
 *
 *   - **v1** — the old JAR signing: a `META-INF/<name>.RSA` file
 *     holding a PKCS#7 structure, plus a `.SF` and a `.MF`.
 *   - **v2** — an APK Signing Block entry, id `0x7109871a`, sitting
 *     between the entries and the central directory.
 *   - **v3** — the same, id `0xf05368c0`, adding key rotation.
 *
 * Both v2 and v3 carry the same X.509 certificate, so the goal is the
 * same in each case: get the certificate out and say who signed it.
 *
 * The certificate itself is DER, which is a tree of tag-length-value
 * records. Everything here is a walk over that tree — no ASN.1 library,
 * because the browser has no use for one and the shapes needed here
 * are fixed.
 */

/** One DER record. */
interface Tlv {
  /** The tag byte. */
  tag: number;
  /** Where the content starts. */
  contentStart: number;
  /** Where the content ends. */
  contentEnd: number;
  /** Where the next record starts. */
  next: number;
}

/** DER tags this file uses. */
const TAG_INTEGER = 0x02;
const TAG_BIT_STRING = 0x03;
const TAG_OCTET_STRING = 0x04;
const TAG_OID = 0x06;
const TAG_SEQUENCE = 0x30;
const TAG_SET = 0x31;
const TAG_UTC_TIME = 0x17;
const TAG_GENERALIZED_TIME = 0x18;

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

/** Read a little-endian uint64, as a number. */
function u64(bytes: Uint8Array, offset: number): number {
  const low = u32(bytes, offset);
  const high = u32(bytes, offset + 4);
  return high * 0x100000000 + low;
}

/**
 * Read one DER record.
 *
 * The length is either one byte, or the first byte says how many
 * bytes the length itself takes.
 */
function readTlv(bytes: Uint8Array, offset: number): Tlv | null {
  if (offset + 2 > bytes.length) return null;
  const tag = bytes[offset];
  let cursor = offset + 1;
  let length = bytes[cursor];
  cursor += 1;
  if (length & 0x80) {
    const count = length & 0x7f;
    if (count === 0 || count > 4) return null;
    if (cursor + count > bytes.length) return null;
    length = 0;
    for (let i = 0; i < count; i++) {
      length = (length << 8) | bytes[cursor + i];
    }
    cursor += count;
  }
  const contentStart = cursor;
  const contentEnd = contentStart + length;
  if (contentEnd > bytes.length) return null;
  return { tag, contentStart, contentEnd, next: contentEnd };
}

/** The children of a constructed record. */
function children(bytes: Uint8Array, record: Tlv): Tlv[] {
  const result: Tlv[] = [];
  let offset = record.contentStart;
  while (offset < record.contentEnd) {
    const child = readTlv(bytes, offset);
    if (!child) break;
    result.push(child);
    offset = child.next;
  }
  return result;
}

/**
 * The name of the attribute types a certificate uses.
 *
 * Only the ones a person reads are listed. The numbers are the
 * object identifiers from X.520.
 */
const ATTRIBUTE_NAMES: Record<string, string> = {
  "2.5.4.3": "CN",
  "2.5.4.4": "SN",
  "2.5.4.5": "serialNumber",
  "2.5.4.6": "C",
  "2.5.4.7": "L",
  "2.5.4.8": "ST",
  "2.5.4.9": "STREET",
  "2.5.4.10": "O",
  "2.5.4.11": "OU",
  "2.5.4.12": "title",
  "2.5.4.42": "GN",
  "1.2.840.113549.1.9.1": "emailAddress",
};

/** Decode an object identifier into its dotted form. */
function decodeOid(bytes: Uint8Array, record: Tlv): string {
  const content = bytes.subarray(record.contentStart, record.contentEnd);
  if (content.length === 0) return "";
  const parts: number[] = [];
  const first = content[0];
  parts.push(Math.floor(first / 40), first % 40);
  let value = 0;
  for (let i = 1; i < content.length; i++) {
    value = (value << 7) | (content[i] & 0x7f);
    if (!(content[i] & 0x80)) {
      parts.push(value);
      value = 0;
    }
  }
  return parts.join(".");
}

/** Format a DER time as something a person can read. */
function decodeTime(
  bytes: Uint8Array,
  record: Tlv,
): string {
  const text = new TextDecoder("ascii").decode(
    bytes.subarray(record.contentStart, record.contentEnd),
  );
  if (record.tag === TAG_UTC_TIME) {
    // YYMMDDHHMMSSZ — the year pivots at 50, as it has since 1950.
    if (text.length < 11) return text;
    const yy = Number(text.slice(0, 2));
    const year = yy < 50 ? 2000 + yy : 1900 + yy;
    return `${year}-${text.slice(2, 4)}-${text.slice(4, 6)} ${text.slice(6, 8)}:${text.slice(8, 10)}:${text.slice(10, 12)} UTC`;
  }
  if (record.tag === TAG_GENERALIZED_TIME) {
    if (text.length < 13) return text;
    return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)} ${text.slice(8, 10)}:${text.slice(10, 12)}:${text.slice(12, 14)} UTC`;
  }
  return text;
}

/** Format a distinguished name such as `CN=Example, O=Example Ltd`. */
function decodeName(bytes: Uint8Array, record: Tlv): string {
  const parts: string[] = [];
  for (const rdn of children(bytes, record)) {
    if (rdn.tag !== TAG_SET) continue;
    for (const pair of children(bytes, rdn)) {
      const attributes = children(bytes, pair);
      if (attributes.length < 2) continue;
      const oid = decodeOid(bytes, attributes[0]);
      const value = new TextDecoder("utf-8").decode(
        bytes.subarray(
          attributes[1].contentStart,
          attributes[1].contentEnd,
        ),
      );
      parts.push(`${ATTRIBUTE_NAMES[oid] ?? oid}=${value}`);
    }
  }
  return parts.join(", ");
}

/** What a certificate says about itself. */
export interface CertificateInfo {
  /** The issuer, as `CN=…, O=…`. */
  issuer: string;
  /** The subject, as `CN=…, O=…`. */
  subject: string;
  /** When it starts being valid. */
  notBefore: string;
  /** When it stops being valid. */
  notAfter: string;
  /** The serial number, in hexadecimal. */
  serial: string;
  /** The SHA-256 fingerprint, in the colon-separated form. */
  sha256: string;
  /** The SHA-1 fingerprint, in the colon-separated form. */
  sha1: string;
}

/**
 * Find the X.509 certificate inside a DER blob.
 *
 * The blob may be a bare certificate (the v2/v3 case) or a PKCS#7
 * SignedData structure (the v1 case). Rather than encode both
 * structures exactly, this walks the tree and looks for the shape of
 * a certificate: a sequence whose first child is a sequence starting
 * with a serial number and followed by the issuer and the validity.
 */
function findCertificate(bytes: Uint8Array): Tlv | null {
  const root = readTlv(bytes, 0);
  if (!root) return null;

  const isTbs = (node: Tlv): boolean => {
    const kids = children(bytes, node);
    // The version tag is optional, so the serial number is either the
    // first or the second child.
    let index = 0;
    if (kids[index]?.tag === 0xa0) index = 1;
    if (kids[index]?.tag !== TAG_INTEGER) return false;
    // The signature, the issuer, the validity and the subject follow.
    const following = kids.slice(index + 1, index + 5);
    return (
      following.length >= 3 &&
      following[0].tag === TAG_SEQUENCE &&
      following[1].tag === TAG_SEQUENCE &&
      following[2].tag === TAG_SEQUENCE
    );
  };

  const walk = (node: Tlv): Tlv | null => {
    if (node.tag === TAG_SEQUENCE) {
      const kids = children(bytes, node);
      if (kids.length >= 2 && isTbs(kids[0])) {
        // This sequence holds the tbs certificate, the signature
        // algorithm and the signature value: it is the certificate.
        const hasSignature =
          kids.some((k) => k.tag === TAG_BIT_STRING) &&
          kids.some((k) => k.tag === TAG_SEQUENCE);
        if (hasSignature) return node;
      }
      for (const kid of kids) {
        const found = walk(kid);
        if (found) return found;
      }
    }
    return null;
  };

  return walk(root);
}

/** The bytes of a record, contents only. */
function contents(bytes: Uint8Array, record: Tlv): Uint8Array {
  return bytes.subarray(record.contentStart, record.contentEnd);
}

/**
 * Read a certificate out of a DER blob.
 *
 * @param der the certificate itself, or a PKCS#7 structure holding one.
 */
export async function readCertificate(der: Uint8Array): Promise<CertificateInfo | null> {
  const certificate = findCertificate(der);
  if (!certificate) return null;

  const kids = children(der, certificate);
  const tbs = kids[0];
  const tbsKids = children(der, tbs);

  let index = 0;
  if (tbsKids[index]?.tag === 0xa0) index = 1;
  const serial = tbsKids[index];
  const issuer = tbsKids[index + 2];
  const validity = tbsKids[index + 3];
  const subject = tbsKids[index + 4];

  const serialText = serial
    ? Array.from(contents(der, serial))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
    : "";

  let notBefore = "";
  let notAfter = "";
  if (validity) {
    const times = children(der, validity);
    if (times[0]) notBefore = decodeTime(der, times[0]);
    if (times[1]) notAfter = decodeTime(der, times[1]);
  }

  const certBytes = contents(der, certificate);
  const [sha256, sha1] = await Promise.all([
    digestHex(certBytes, "SHA-256"),
    digestHex(certBytes, "SHA-1"),
  ]);

  return {
    issuer: issuer ? decodeName(der, issuer) : "",
    subject: subject ? decodeName(der, subject) : "",
    notBefore,
    notAfter,
    serial: serialText,
    sha256,
    sha1,
  };
}

/** The hex digest of some bytes, in the colon-separated form. */
async function digestHex(
  bytes: Uint8Array,
  algorithm: "SHA-256" | "SHA-1",
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return "";
  const buffer = await subtle.digest(algorithm, bytes as unknown as BufferSource);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join(":");
}

/** The APK Signing Block's magic, at the end of the block. */
const APK_SIG_BLOCK_MAGIC = "APK Sig Block 42";

/** The block ids of the signature schemes. */
export const APK_SIG_V2_ID = 0x7109871a;
export const APK_SIG_V3_ID = 0xf05368c0;

/** What the signing block says. */
export interface SigningBlockInfo {
  /** The schemes found, by name: "v2", "v3". */
  schemes: string[];
  /** The certificate from the v2/v3 block, when there is one. */
  certificate: CertificateInfo | null;
}

/**
 * Find the APK Signing Block and read the signature out of it.
 *
 * The block sits between the last entry and the central directory.
 * The end of central directory record points at the directory, so the
 * block is found by walking back from it: the magic is 16 bytes
 * before the directory, and the block's own size is 8 bytes before
 * that.
 */
export async function readSigningBlock(
  bytes: Uint8Array,
): Promise<SigningBlockInfo | null> {
  // Find the end of central directory record.
  let eocd = -1;
  for (let i = bytes.length - 22; i >= 0; i--) {
    if (u32(bytes, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;

  const directoryOffset = u32(bytes, eocd + 16);
  if (directoryOffset < 32 || directoryOffset > bytes.length) return null;

  // The magic is the last 16 bytes of the block.
  const magicStart = directoryOffset - 16;
  if (magicStart < 0) return null;
  const magic = new TextDecoder("ascii").decode(
    bytes.subarray(magicStart, directoryOffset),
  );
  if (magic !== APK_SIG_BLOCK_MAGIC) return null;

  // The block size is repeated at the start and at the end. It covers
  // the pairs *and* the second size field *and* the magic, but not
  // the first size field.
  //
  // So the layout, from the central directory backwards, is:
  //
  //   magic (16) | size (8) | pairs | size (8)
  //
  // and the pairs start at `centralDirectory - size`.
  const blockSize = u64(bytes, directoryOffset - 24);
  const pairsStart = directoryOffset - blockSize;
  if (pairsStart < 0 || blockSize <= 0) return null;

  const schemes: string[] = [];
  let certificate: CertificateInfo | null = null;

  let offset = pairsStart;
  const pairsEnd = directoryOffset - 24;
  while (offset + 12 <= pairsEnd) {
    const pairSize = u64(bytes, offset);
    if (pairSize < 4 || offset + 8 + pairSize > pairsEnd) break;
    const id = u32(bytes, offset + 8);
    const valueStart = offset + 12;
    const valueEnd = offset + 8 + pairSize;

    if (id === APK_SIG_V2_ID) {
      schemes.push("v2");
      if (!certificate) {
        certificate = await readV2Certificate(bytes, valueStart, valueEnd);
      }
    } else if (id === APK_SIG_V3_ID) {
      schemes.push("v3");
      if (!certificate) {
        certificate = await readV2Certificate(bytes, valueStart, valueEnd);
      }
    }

    offset += 8 + pairSize;
  }

  if (schemes.length === 0) return null;
  return { schemes, certificate };
}

/**
 * Read the certificate out of a v2 or v3 signing block.
 *
 * The block holds a sequence of signers, each with its signed data,
 * its signatures and its public key. The signed data holds the
 * digests, the certificates and the additional attributes, and every
 * one of those is a length-prefixed block.
 *
 * The exact convention for those lengths changed between the versions
 * of apksig that produced the block — whether the length counts its
 * own four bytes is not the same everywhere — so rather than guess,
 * this looks for the certificate itself: a DER SEQUENCE whose length
 * fits and whose contents are a certificate. The first one that
 * parses is the signer.
 */
async function readV2Certificate(
  bytes: Uint8Array,
  start: number,
  end: number,
): Promise<CertificateInfo | null> {
  for (let offset = start; offset + 4 <= end; offset++) {
    // A DER SEQUENCE with a long-form length: 30 82 xxxx.
    if (bytes[offset] !== 0x30 || bytes[offset + 1] !== 0x82) continue;
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (length < 64 || offset + 4 + length > end) continue;

    // The length-prefixed block around it: a uint32 that counts the
    // certificate, one way or the other.
    const before = offset - 4;
    if (before >= start) {
      const declared = u32(bytes, before);
      if (declared === length || declared === length + 4) {
        const certificate = await readCertificate(
          bytes.subarray(offset, offset + 4 + length),
        );
        if (certificate && certificate.subject) return certificate;
      }
    }

    const certificate = await readCertificate(
      bytes.subarray(offset, offset + 4 + length),
    );
    if (certificate && certificate.subject) return certificate;
  }
  return null;
}
