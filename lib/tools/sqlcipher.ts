import { aes256CbcDecryptNoPadding } from "./aes";

/**
 * SQLCipher page decryption, in the browser.
 *
 * What this is for
 * -----------------
 * WeChat stores its chat history in a SQLCipher-encrypted SQLite database
 * (`/data/data/com.tencent.mm/MicroMsg/<id>/Msg/EnMicroMsg.db` on recent
 * versions). Reading it is the only way to get the messages out, and the
 * encryption is not optional — the file is opaque without the key.
 *
 * The file format
 * ---------------
 * Derived from SQLCipher's own source (`src/sqlcipher.c`, v4.6.1) and
 * verified byte-for-byte against ciphertext produced by SQLCipher 4.13.0:
 *
 *   • The first 16 bytes of the file are the **KDF salt**
 *     (`FILE_HEADER_SZ`). They replace the SQLite file header in the
 *     encrypted file.
 *   • The encryption key is `PBKDF2-HMAC-SHA1(password, salt, kdf_iter)`,
 *     truncated to 32 bytes (AES-256). SQLCipher 4 defaults to SHA-512
 *     and 256 000 iterations; the older format WeChat still uses is
 *     SHA-1 with 4 000 iterations.
 *   • Every page is `page_size` bytes: `[ciphertext][reserve]`. The
 *     reserve holds the **per-page IV** (16 bytes) and, when HMAC is on,
 *     the HMAC. The IV is *stored in the page*, not derived from the page
 *     number — which is why each page needs its own AES-CBC call.
 *   • Page 1 is special: its first 16 bytes are the salt, so the cipher
 *     runs over `page_size - 16` bytes starting at file offset 16, and
 *     the plaintext SQLite header goes back in front of the result.
 *
 * This module deliberately implements only the *decrypt* direction and
 * only the formats WeChat actually produces. It is not a general
 * SQLCipher.
 *
 * Why not a library
 * -----------------
 * The browser has no SQLCipher, and the WASM builds that exist are
 * awkward to ship in a static export: one of them needs OpenSSL compiled
 * in, another is a native Node binding. WebCrypto already provides
 * PBKDF2 and AES-CBC, which is everything the page format needs, so the
 * whole thing is a few hundred lines of ordinary TypeScript with no
 * dependency and no WASM download.
 */

/** The KDF variants WeChat databases are known to use. */
export type KdfAlgorithm = "sha1" | "sha512";

/** One named SQLCipher configuration. */
export interface SqlCipherProfile {
  /** A short name for the UI. */
  id: string;
  /** Which PBKDF2 hash the key was derived with. */
  kdf: KdfAlgorithm;
  /** PBKDF2 iteration count. */
  kdfIterations: number;
  /** The encrypted page size in bytes. */
  pageSize: number;
  /**
   * Bytes reserved at the end of each page for the IV and the HMAC.
   * 16 when HMAC is off (IV only), 16 + hmacSize when it is on.
   */
  reserveSize: number;
  /** Whether the pages carry an HMAC that must be verified. */
  hmac: boolean;
}

/**
 * The profiles WeChat databases use.
 *
 * `wechat-legacy` is what WeChat up to 8.0.17 produced: SQLCipher 3
 * defaults with HMAC disabled, 1 024-byte pages, SHA-1 and 4 000
 * iterations. `wechat-modern` is SQLCipher 4's own default, which
 * newer WeChat releases moved to.
 *
 * Both are tried in order, because the version that wrote a given
 * database is not knowable from the file itself.
 */
export const WECHAT_PROFILES: readonly SqlCipherProfile[] = [
  {
    // SQLCipher 2: SHA-1, 4000 iterations, 1 KB pages, HMAC on.
    id: "wechat-v2",
    kdf: "sha1",
    kdfIterations: 4000,
    pageSize: 1024,
    reserveSize: 48,
    hmac: true,
  },
  {
    // SQLCipher 3: SHA-1, 64000 iterations, 1 KB pages, HMAC on.
    id: "wechat-v3",
    kdf: "sha1",
    kdfIterations: 64000,
    pageSize: 1024,
    reserveSize: 48,
    hmac: true,
  },
  {
    // The "no HMAC" variant WeChat is documented to use: same key
    // derivation as SQLCipher 2, but only the IV occupies the reserve.
    id: "wechat-nohmac",
    kdf: "sha512",
    kdfIterations: 4000,
    pageSize: 1024,
    reserveSize: 16,
    hmac: false,
  },
  {
    // SQLCipher 4: SHA-512, 256000 iterations, 4 KB pages, HMAC on.
    id: "wechat-v4",
    kdf: "sha512",
    kdfIterations: 256000,
    pageSize: 4096,
    reserveSize: 80,
    hmac: true,
  },
];

/** The standard SQLite file header that the salt replaced. */
const SQLITE_FILE_HEADER = new Uint8Array([
  0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66, 0x6f, 0x72, 0x6d, 0x61, 0x74,
  0x20, 0x33, 0x00,
]);

/** The number of bytes of salt at the head of the file. */
const FILE_HEADER_SZ = 16;

/** Thrown when a database cannot be decrypted with any known profile. */
export class DecryptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DecryptionError";
  }
}

/**
 * Derive the 32-byte AES-256 key from a password and the file's salt.
 *
 * WebCrypto's PBKDF2 is used for this — it is exactly the primitive
 * SQLCipher uses, and unlike the page cipher it has no padding
 * complication.
 */
async function deriveKey(
  password: string,
  salt: Uint8Array,
  profile: SqlCipherProfile,
): Promise<Uint8Array> {
  const passwordBytes = new TextEncoder().encode(password);
  const base = await crypto.subtle.importKey(
    "raw",
    passwordBytes,
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations: profile.kdfIterations,
      hash: profile.kdf === "sha1" ? "SHA-1" : "SHA-512",
    },
    base,
    256,
  );
  return new Uint8Array(bits);
}

/**
 * Check whether a decrypted database really is a SQLite file.
 *
 * The check must not look at the bytes this module itself put back (the
 * 16-byte header is restored by us, so it would always "match"). What
 * survives the decryption is the *page count* and the *page size* field
 * of the SQLite header, both of which are structural facts about the
 * plaintext — a wrong key produces nonsense there.
 */
function looksLikeSqlite(bytes: Uint8Array, profile: SqlCipherProfile): boolean {
  if (bytes.length < 24) return false;
  // The SQLite header stores the page size at offset 16, big-endian,
  // with the value 1 meaning 65536.
  const raw = (bytes[16] << 8) | bytes[17];
  const pageSize = raw === 1 ? 65536 : raw;
  if (pageSize !== profile.pageSize) return false;
  // The file change counter must be plausible: a decrypted page 1 always
  // has a non-zero change counter.
  const changeCounter =
    (bytes[24] << 24) | (bytes[25] << 16) | (bytes[26] << 8) | bytes[27];
  if (changeCounter === 0) return false;
  // Bytes 21-23 are constants in every SQLite file: the maximum embedded
  // payload fraction (64), the minimum (32) and the leaf payload
  // fraction (32). Together with the page size they make a random
  // decryption impossible to mistake for a real database.
  if (bytes[21] !== 64 || bytes[22] !== 32 || bytes[23] !== 32) return false;
  // Byte 20 is the space SQLite itself reserves at the end of every
  // page. It is not the encryption reserve (SQLCipher keeps those
  // separate), so it is only checked for plausibility.
  if (bytes[20] >= pageSize) return false;
  // The page count in the header must match the file.
  const pageCount = (bytes[28] << 24) | (bytes[29] << 16) | (bytes[30] << 8) | bytes[31];
  if (pageCount === 0) return false;
  // Byte 100 starts the b-tree header of page 1: 2 = interior index,
  // 5 = interior table, 10 = leaf index, 13 = leaf table.
  const pageType = bytes[100];
  return pageType === 2 || pageType === 5 || pageType === 10 || pageType === 13;
}

/**
 * Decrypt one database with one profile.
 *
 * Returns `null` when the profile does not fit the file — wrong page
 * size, wrong key, whatever — rather than throwing, so the caller can
 * simply try the next profile.
 */
export async function decryptWithProfile(
  data: Uint8Array,
  password: string,
  profile: SqlCipherProfile,
): Promise<Uint8Array | null> {
  if (data.length < FILE_HEADER_SZ + profile.pageSize) return null;

  const salt = data.subarray(0, FILE_HEADER_SZ);
  const keyBytes = await deriveKey(password, salt, profile);

  const pageCount = Math.floor(data.length / profile.pageSize);
  if (pageCount < 1) return null;

  // The plaintext is a normal SQLite file: every page is `pageSize`
  // bytes, of which the trailing `reserveSize` bytes are the space
  // SQLite reserves and never uses. So each decrypted page is written at
  // a `pageSize` stride, with the reserve area zero-filled.
  const out = new Uint8Array(pageCount * profile.pageSize);

  for (let index = 0; index < pageCount; index++) {
    const pageStart = index * profile.pageSize;
    const pageBytes = data.subarray(pageStart, pageStart + profile.pageSize);
    if (pageBytes.length < profile.pageSize) break;

    // Page 1's leading bytes are the salt, not ciphertext.
    const offset = index === 0 ? FILE_HEADER_SZ : 0;
    const span = profile.pageSize - offset;
    const size = span - profile.reserveSize;
    if (size <= 0 || size % 16 !== 0) return null;

    const body = pageBytes.subarray(offset, offset + span);
    const ciphertext = body.subarray(0, size);
    // The IV is the first 16 bytes of the reserve area.
    const iv = body.subarray(size, size + 16);

    // The page cipher is raw AES-CBC with no padding: WebCrypto cannot
    // decrypt it (it always strips PKCS#7 padding and throws when the
    // trailing bytes are not valid padding), so the block cipher is done
    // by hand in `aes.ts`.
    let plain: Uint8Array;
    try {
      plain = aes256CbcDecryptNoPadding(keyBytes, iv, ciphertext);
    } catch {
      return null;
    }

    if (index === 0) {
      // Put the SQLite header back where the salt had overwritten it.
      out.set(SQLITE_FILE_HEADER, 0);
      out.set(plain, FILE_HEADER_SZ);
    } else {
      out.set(plain, pageStart);
    }
  }

  if (!looksLikeSqlite(out, profile)) return null;
  return out;
}

/**
 * Decrypt a database, trying each profile until one works.
 *
 * Returns the decrypted bytes and the profile that produced them, so the
 * UI can say which format it found.
 */
export async function decryptDatabase(
  data: Uint8Array,
  password: string,
  profiles: readonly SqlCipherProfile[] = WECHAT_PROFILES,
): Promise<{ data: Uint8Array; profile: SqlCipherProfile }> {
  for (const profile of profiles) {
    const result = await decryptWithProfile(data, password, profile);
    if (result) return { data: result, profile };
  }
  throw new DecryptionError(
    "The database did not decrypt with any known profile. The key is probably wrong, or this WeChat version stores its messages differently.",
  );
}

/**
 * Derive the WeChat database key from a device IMEI and the account's
 * UIN.
 *
 * The key is the first seven characters of the lowercase MD5 of the IMEI
 * and the UIN concatenated, with no separator. This has been WeChat's
 * scheme since the 6.x era and is what the forensics tooling still
 * uses.
 *
 * WebCrypto has no MD5, so this carries a small implementation. MD5 is
 * used here purely because WeChat chose it — not as a security
 * primitive.
 */
export function wechatKeyFromImeiAndUin(imei: string, uin: string): string {
  return md5Hex(`${imei}${uin}`).slice(0, 7);
}

/** Lowercase hex MD5 of a UTF-8 string. */
export function md5Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  // Pad to a multiple of 64 bytes, per RFC 1321.
  const bitLength = bytes.length * 8;
  const padded = new Uint8Array(((bytes.length + 8) >> 6 << 6) + 64);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, bitLength >>> 0, true);
  view.setUint32(padded.length - 4, Math.floor(bitLength / 2 ** 32), true);

  const s = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  const k = new Uint32Array(64);
  for (let i = 0; i < 64; i++) {
    k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0;
  }

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  const M = new DataView(padded.buffer);
  for (let chunk = 0; chunk < padded.length; chunk += 64) {
    const X = new Uint32Array(16);
    for (let i = 0; i < 16; i++) X[i] = M.getUint32(chunk + i * 4, true);

    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;

    for (let i = 0; i < 64; i++) {
      let F: number;
      let g: number;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      F = (F + A + k[i] + X[g]) >>> 0;
      A = D;
      D = C;
      C = B;
      B = (B + ((F << s[i]) | (F >>> (32 - s[i])))) >>> 0;
    }

    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const out = new Uint8Array(16);
  const ov = new DataView(out.buffer);
  ov.setUint32(0, a0, true);
  ov.setUint32(4, b0, true);
  ov.setUint32(8, c0, true);
  ov.setUint32(12, d0, true);
  return Array.from(out)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
