// SQLCipher decryption, in the browser.
//
// The format is not guesswork: every fixture in `fixtures/` was produced
// by SQLCipher 4.13.0 itself, and the plaintext fixture was read back
// by SQLite afterwards. If any of this drifts, the WeChat export would
// silently produce garbage — so it is pinned by tests.
//
// Run: npx tsx lib/tools/sqlcipher.test.ts

import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  DecryptionError,
  WECHAT_PROFILES,
  decryptDatabase,
  decryptWithProfile,
  md5Hex,
  wechatKeyFromImeiAndUin,
} from "./sqlcipher";
import { aes256CbcDecryptNoPadding } from "./aes";

const fixtures = join(__dirname, "fixtures");
const PASSWORD = "4bc36a0";

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

function fixture(name: string): Uint8Array {
  return new Uint8Array(readFileSync(join(fixtures, name)));
}

async function main() {
  console.log("md5 (RFC 1321 vectors)");
  for (const [input, expected] of [
    ["", "d41d8cd98f00b204e9800998ecf8427e"],
    ["a", "0cc175b9c0f1b6a831c399e269772661"],
    ["abc", "900150983cd24fb0d6963f7d28e17f72"],
    ["message digest", "f96b697d7cb7938d525a2f31aaf161d0"],
    ["abcdefghijklmnopqrstuvwxyz", "c3fcd3d76192e4007dfb496cca67e13b"],
    ["ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", "d174ab98d277d9f5a5611c2c9f419d9f"],
    [
      "12345678901234567890123456789012345678901234567890123456789012345678901234567890",
      "57edf4a22be3c955ac49da2e2107b67a",
    ],
  ] as [string, string][]) {
    ok(md5Hex(input) === expected, `md5 of ${JSON.stringify(input.slice(0, 20))}`);
  }

  console.log("wechat key derivation");
  const key = wechatKeyFromImeiAndUin("357725678854269", "-1881034049");
  ok(key === PASSWORD, "the key is the first seven characters of MD5(IMEI+uin)", key);
  ok(key.length === 7 && /^[0-9a-f]{7}$/.test(key), "the key is seven lowercase hex digits", key);

  console.log("aes-256-cbc (raw, no padding)");
  {
    // FIPS-197 appendix C.3 (AES-256).
    const key = new Uint8Array([
      0x60, 0x3d, 0xeb, 0x10, 0x15, 0xca, 0x71, 0xbe, 0x2b, 0x73, 0xae, 0xf0, 0x85, 0x7d,
      0x77, 0x81, 0x1f, 0x35, 0x2c, 0x07, 0x3b, 0x61, 0x08, 0xd7, 0x2d, 0x98, 0x10, 0xa3,
      0x09, 0x14, 0xdf, 0xf4,
    ]);
    // The NIST block vector is an ECB vector, so the IV is all zeroes.
    const iv = new Uint8Array(16);
    const cipher = new Uint8Array([
      0xf3, 0xee, 0xd1, 0xbd, 0xb5, 0xd2, 0xa0, 0x3c, 0x06, 0x4b, 0x5a, 0x7e, 0x3d, 0xb1,
      0x81, 0xf8,
    ]);
    const plain = new Uint8Array([
      0x6b, 0xc1, 0xbe, 0xe2, 0x2e, 0x40, 0x9f, 0x96, 0xe9, 0x3d, 0x7e, 0x11, 0x73, 0x93,
      0x17, 0x2a,
    ]);
    const out = aes256CbcDecryptNoPadding(key, iv, cipher);
    ok(
      out.length === 16 && out.every((b, i) => b === plain[i]),
      "the FIPS-197 vector decrypts to the expected plaintext",
    );
  }

  console.log("sqlcipher page decryption");
  const vectors: [string, string][] = [
    ["sqlcipher-v2.enc.db", "wechat-v2"],
    ["sqlcipher-v3.enc.db", "wechat-v3"],
    ["sqlcipher-nohmac.enc.db", "wechat-nohmac"],
    ["sqlcipher-v4.enc.db", "wechat-v4"],
    ["sqlcipher-overflow.enc.db", "wechat-v2"],
  ];
  for (const [file, profileId] of vectors) {
    const profile = WECHAT_PROFILES.find((p) => p.id === profileId);
    ok(!!profile, `${profileId} is a known profile`);
    if (!profile) continue;
    const out = await decryptWithProfile(fixture(file), PASSWORD, profile);
    ok(out !== null, `${file} decrypts with ${profileId}`);
    if (!out) continue;
    const text = Buffer.from(out).toString("latin1");
    ok(text.includes("hello world"), `${file} contains the first message`);
    ok(text.includes("wxid_"), `${file} contains the talker id`);
    ok(text.includes("Alice"), `${file} contains the contact name`);
    // The header must describe a real SQLite file.
    const head = Buffer.from(out);
    const pageSize = head.readUInt16BE(16);
    ok(pageSize === profile.pageSize, `${file} reports its page size`, String(pageSize));
    ok(head[21] === 64 && head[22] === 32 && head[23] === 32, `${file} has SQLite's payload fractions`);
  }

  console.log("overflow pages");
  {
    const out = await decryptWithProfile(fixture("sqlcipher-overflow.enc.db"), PASSWORD, WECHAT_PROFILES[0]);
    ok(out !== null, "the database with a 3000-byte row decrypts");
    if (out) {
      const plain = Buffer.from(readFileSync(join(fixtures, "sqlcipher-overflow.plain.db")));
      ok(
        Buffer.compare(Buffer.from(out), plain) === 0,
        "the decrypted bytes match the plaintext SQLite reads",
      );
    }
  }

  console.log("wrong key");
  {
    let produced = false;
    for (const profile of WECHAT_PROFILES) {
      if (await decryptWithProfile(fixture("sqlcipher-v2.enc.db"), "not-the-password", profile)) {
        produced = true;
      }
    }
    ok(!produced, "a wrong password never produces a plausible plaintext");
    let threw = false;
    try {
      await decryptDatabase(fixture("sqlcipher-v2.enc.db"), "not-the-password");
    } catch (error) {
      threw = error instanceof DecryptionError;
    }
    ok(threw, "decryptDatabase reports a decryption error for a wrong password");
  }

  console.log("profile detection");
  {
    const found = await decryptDatabase(fixture("sqlcipher-v4.enc.db"), PASSWORD);
    ok(found.profile.id === "wechat-v4", "the SQLCipher 4 profile is detected on its own", found.profile.id);
    const found2 = await decryptDatabase(fixture("sqlcipher-v2.enc.db"), PASSWORD);
    ok(found2.profile.id === "wechat-v2", "the SQLCipher 2 profile is detected on its own", found2.profile.id);
  }

  console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURES`);
  process.exit(failures === 0 ? 0 : 1);
}

main();
