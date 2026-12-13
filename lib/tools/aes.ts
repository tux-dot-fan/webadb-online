/**
 * AES-256-CBC decryption without padding removal.
 *
 * Why this exists
 * ---------------
 * SQLCipher encrypts each database page as a raw sequence of AES blocks.
 * There is no PKCS#7 padding: the page size is a multiple of the block
 * size by construction, and the last block's final byte is arbitrary
 * page content, not a length.
 *
 * WebCrypto cannot do this. Its AES-CBC `decrypt` always removes PKCS#7
 * padding and throws `OperationError` when the trailing bytes are not
 * valid padding — which for raw ciphertext is the normal case. So
 * WebCrypto is usable for the key derivation (PBKDF2) but not for the
 * page cipher itself.
 *
 * Hence this: a small, self-contained AES-256 decryptor whose only job
 * is to be *correct*, since a subtle bug here would produce plausible
 * but wrong plaintext rather than an error.
 *
 * It is verified against Node's `crypto` on random keys and random
 * ciphertexts in `lib/tools/aes.test.ts`.
 */

/** The AES forward S-box. */
const SBOX = new Uint8Array([
  0x63, 0x7c, 0x77, 0x7b, 0xf2, 0x6b, 0x6f, 0xc5, 0x30, 0x01, 0x67, 0x2b, 0xfe, 0xd7, 0xab, 0x76,
  0xca, 0x82, 0xc9, 0x7d, 0xfa, 0x59, 0x47, 0xf0, 0xad, 0xd4, 0xa2, 0xaf, 0x9c, 0xa4, 0x72, 0xc0,
  0xb7, 0xfd, 0x93, 0x26, 0x36, 0x3f, 0xf7, 0xcc, 0x34, 0xa5, 0xe5, 0xf1, 0x71, 0xd8, 0x31, 0x15,
  0x04, 0xc7, 0x23, 0xc3, 0x18, 0x96, 0x05, 0x9a, 0x07, 0x12, 0x80, 0xe2, 0xeb, 0x27, 0xb2, 0x75,
  0x09, 0x83, 0x2c, 0x1a, 0x1b, 0x6e, 0x5a, 0xa0, 0x52, 0x3b, 0xd6, 0xb3, 0x29, 0xe3, 0x2f, 0x84,
  0x53, 0xd1, 0x00, 0xed, 0x20, 0xfc, 0xb1, 0x5b, 0x6a, 0xcb, 0xbe, 0x39, 0x4a, 0x4c, 0x58, 0xcf,
  0xd0, 0xef, 0xaa, 0xfb, 0x43, 0x4d, 0x33, 0x85, 0x45, 0xf9, 0x02, 0x7f, 0x50, 0x3c, 0x9f, 0xa8,
  0x51, 0xa3, 0x40, 0x8f, 0x92, 0x9d, 0x38, 0xf5, 0xbc, 0xb6, 0xda, 0x21, 0x10, 0xff, 0xf3, 0xd2,
  0xcd, 0x0c, 0x13, 0xec, 0x5f, 0x97, 0x44, 0x17, 0xc4, 0xa7, 0x7e, 0x3d, 0x64, 0x5d, 0x19, 0x73,
  0x60, 0x81, 0x4f, 0xdc, 0x22, 0x2a, 0x90, 0x88, 0x46, 0xee, 0xb8, 0x14, 0xde, 0x5e, 0x0b, 0xdb,
  0xe0, 0x32, 0x3a, 0x0a, 0x49, 0x06, 0x24, 0x5c, 0xc2, 0xd3, 0xac, 0x62, 0x91, 0x95, 0xe4, 0x79,
  0xe7, 0xc8, 0x37, 0x6d, 0x8d, 0xd5, 0x4e, 0xa9, 0x6c, 0x56, 0xf4, 0xea, 0x65, 0x7a, 0xae, 0x08,
  0xba, 0x78, 0x25, 0x2e, 0x1c, 0xa6, 0xb4, 0xc6, 0xe8, 0xdd, 0x74, 0x1f, 0x4b, 0xbd, 0x8b, 0x8a,
  0x70, 0x3e, 0xb5, 0x66, 0x48, 0x03, 0xf6, 0x0e, 0x61, 0x35, 0x57, 0xb9, 0x86, 0xc1, 0x1d, 0x9e,
  0xe1, 0xf8, 0x98, 0x11, 0x69, 0xd9, 0x8e, 0x94, 0x9b, 0x1e, 0x87, 0xe9, 0xce, 0x55, 0x28, 0xdf,
  0x8c, 0xa1, 0x89, 0x0d, 0xbf, 0xe6, 0x42, 0x68, 0x41, 0x99, 0x2d, 0x0f, 0xb0, 0x54, 0xbb, 0x16,
]);

/** The inverse S-box, derived from the forward one at load time. */
const INV_SBOX = (() => {
  const inv = new Uint8Array(256);
  for (let i = 0; i < 256; i++) inv[SBOX[i]] = i;
  return inv;
})();

/** Multiplication tables for the inverse mix-columns step. */
const MUL = (() => {
  const mul = (a: number, b: number): number => {
    let result = 0;
    let x = a & 0xff;
    let y = b;
    while (y) {
      if (y & 1) result ^= x;
      // Shift-and-reduce, keeping the value inside 8 bits. Leaving the
      // high bits of the reduction polynomial in place would corrupt
      // every product whose multiplicand reaches 0x80.
      x = ((x << 1) & 0xff) ^ (x & 0x80 ? 0x1b : 0);
      y >>= 1;
    }
    return result & 0xff;
  };
  const t9 = new Uint8Array(256);
  const t11 = new Uint8Array(256);
  const t13 = new Uint8Array(256);
  const t14 = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    t9[i] = mul(i, 9);
    t11[i] = mul(i, 11);
    t13[i] = mul(i, 13);
    t14[i] = mul(i, 14);
  }
  return { t9, t11, t13, t14 };
})();

/** The AES round constants. */
const RCON = new Uint8Array([
  0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36, 0x6c, 0xd8, 0xab, 0x4d,
]);

/**
 * Expand a 256-bit AES key into the round-key words.
 *
 * The words are stored as big-endian 32-bit values, which is how the
 * specification writes them.
 */
function expandKey(key: Uint8Array): Uint32Array {
  const Nk = 8; // key words for AES-256
  const Nr = 14; // rounds for AES-256
  const w = new Uint32Array(4 * (Nr + 1));

  for (let i = 0; i < Nk; i++) {
    w[i] =
      ((key[4 * i] << 24) | (key[4 * i + 1] << 16) | (key[4 * i + 2] << 8) | key[4 * i + 3]) >>>
      0;
  }

  for (let i = Nk; i < 4 * (Nr + 1); i++) {
    let temp = w[i - 1];
    if (i % Nk === 0) {
      temp = ((temp << 8) | (temp >>> 24)) >>> 0; // RotWord
      // SubWord uses the FORWARD S-box even in a decryption schedule:
      // the key schedule is identical for both directions.
      temp =
        ((SBOX[(temp >>> 24) & 0xff] << 24) |
          (SBOX[(temp >>> 16) & 0xff] << 16) |
          (SBOX[(temp >>> 8) & 0xff] << 8) |
          SBOX[temp & 0xff]) >>>
        0;
      temp = (temp ^ (RCON[i / Nk - 1] << 24)) >>> 0;
    } else if (i % Nk === 4) {
      temp =
        ((SBOX[(temp >>> 24) & 0xff] << 24) |
          (SBOX[(temp >>> 16) & 0xff] << 16) |
          (SBOX[(temp >>> 8) & 0xff] << 8) |
          SBOX[temp & 0xff]) >>>
        0;
    }
    w[i] = (w[i - Nk] ^ temp) >>> 0;
  }
  return w;
}

/** The AES round keys, as the specification numbers them. */
interface RoundKeys {
  /** `w[round]` words, big-endian. */
  w: Uint32Array;
  /** Number of rounds (14 for AES-256). */
  rounds: number;
}

function schedule(key: Uint8Array): RoundKeys {
  return { w: expandKey(key), rounds: 14 };
}

function addRoundKey(state: Uint8Array, roundKeys: Uint32Array, round: number): void {
  for (let col = 0; col < 4; col++) {
    const kw = roundKeys[round * 4 + col];
    state[col * 4 + 0] ^= (kw >>> 24) & 0xff;
    state[col * 4 + 1] ^= (kw >>> 16) & 0xff;
    state[col * 4 + 2] ^= (kw >>> 8) & 0xff;
    state[col * 4 + 3] ^= kw & 0xff;
  }
}

/**
 * The inverse shift-rows step: row r is cyclically shifted right by r.
 *
 * The state is column-major — `state[col * 4 + row]` — so row r of
 * column c moves to column (c + r) mod 4.
 */
function invShiftRows(state: Uint8Array): void {
  const before = state.slice();
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      // Rotate RIGHT by `row`, i.e. the inverse of the forward step.
      const src = ((col - row) % 4 + 4) % 4;
      state[col * 4 + row] = before[src * 4 + row];
    }
  }
}

function invSubBytes(state: Uint8Array): void {
  for (let i = 0; i < 16; i++) state[i] = INV_SBOX[state[i]];
}

function invMixColumns(state: Uint8Array): void {
  for (let col = 0; col < 4; col++) {
    const o = col * 4;
    const a0 = state[o];
    const a1 = state[o + 1];
    const a2 = state[o + 2];
    const a3 = state[o + 3];
    state[o] = MUL.t14[a0] ^ MUL.t11[a1] ^ MUL.t13[a2] ^ MUL.t9[a3];
    state[o + 1] = MUL.t9[a0] ^ MUL.t14[a1] ^ MUL.t11[a2] ^ MUL.t13[a3];
    state[o + 2] = MUL.t13[a0] ^ MUL.t9[a1] ^ MUL.t14[a2] ^ MUL.t11[a3];
    state[o + 3] = MUL.t11[a0] ^ MUL.t13[a1] ^ MUL.t9[a2] ^ MUL.t14[a3];
  }
}

/**
 * Decrypt a single 16-byte block in place.
 *
 * This is the *straightforward* inverse cipher (FIPS-197 §5.3.4): it
 * consumes the round keys in the same order as encryption, which is one
 * fewer thing to get wrong than the "equivalent inverse cipher", where
 * the round keys must also be reversed within each round.
 */
function decryptBlock(state: Uint8Array, rk: RoundKeys): void {
  // The last round key goes on first, then the middle rounds in reverse
  // order, then the first round key last.
  addRoundKey(state, rk.w, rk.rounds);
  for (let round = rk.rounds - 1; round >= 1; round--) {
    invShiftRows(state);
    invSubBytes(state);
    addRoundKey(state, rk.w, round);
    invMixColumns(state);
  }
  invShiftRows(state);
  invSubBytes(state);
  addRoundKey(state, rk.w, 0);
}

/**
 * Decrypt AES-256-CBC ciphertext **without removing padding**.
 *
 * `data.length` must be a multiple of 16. The output is the same length
 * as the input.
 */
export function aes256CbcDecryptNoPadding(
  key: Uint8Array,
  iv: Uint8Array,
  data: Uint8Array,
): Uint8Array {
  if (key.length !== 32) throw new Error("AES-256 needs a 32-byte key");
  if (iv.length !== 16) throw new Error("AES-CBC needs a 16-byte IV");
  if (data.length % 16 !== 0) {
    throw new Error("AES-CBC ciphertext must be a multiple of 16 bytes");
  }
  const rk = schedule(key);
  const out = new Uint8Array(data.length);
  const block = new Uint8Array(16);
  let prev = iv;

  for (let offset = 0; offset < data.length; offset += 16) {
    const ct = data.subarray(offset, offset + 16);
    block.set(ct);
    decryptBlock(block, rk);
    for (let i = 0; i < 16; i++) out[offset + i] = block[i] ^ prev[i];
    prev = ct;
  }
  return out;
}
