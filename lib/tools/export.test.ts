// The message-export pipeline, end to end.
//
// The pipeline is: decrypt a WeChat database → open it with SQLite →
// read the message and contact tables → format them for export. Every
// step has been broken at least once while writing it, so the whole
// chain is pinned here against a real SQLCipher file.
//
// The fixture was produced by SQLCipher 4.13.0 itself and its plaintext
// is read back by SQLite afterwards, so this is not a mock: it is the
// actual file format, with a row big enough to spill onto an overflow
// page.
//
// Run: npx tsx lib/tools/export.test.ts

import { readFileSync } from "node:fs";
import { join } from "node:path";
import initSqlJs from "sql.js";

import {
  buildInsertSmsCommand,
  filterMessages,
  formatCallLog,
  formatMessages,
  formatWeChatMessages,
  parseContentRows,
  parseKeyedValues,
  parseMessagesJson,
  toCallLogEntries,
  toSmsMessages,
} from "./export";
import { decryptWithProfile, WECHAT_PROFILES } from "./sqlcipher";
import {
  buildContactQuery,
  buildMessageQuery,
  describeWeChatContent,
  labelFor,
  parseImei,
  parseUin,
  toWeChatContacts,
  toWeChatMessages,
  type WeChatContact,
} from "./wechat";

const fixtures = join(__dirname, "fixtures");

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

async function main() {
  console.log("content query parsing");

  ok(
    parseKeyedValues("address=+15550000, body=hello, date=123").address ===
      "+15550000",
    "a plain row parses into columns",
  );
  ok(
    parseKeyedValues("body=Hi, there, friend, date=1").body ===
      "Hi, there, friend",
    "a body containing a comma survives",
  );
  ok(
    parseKeyedValues("body=line one\nline two, date=1").body ===
      "line one\nline two",
    "a body containing a newline survives",
  );

  {
    const stdout = [
      "Row: 0 _id=1, address=+15550000, body=Hello there, date=1700000000000, type=1, read=1, thread_id=3",
      "Row: 1 _id=2, address=+15550001, body=Reply, with comma, date=1700000001000, type=2, read=0, thread_id=4",
    ].join("\n");
    const rows = parseContentRows(stdout);
    ok(rows.length === 2, "both rows are parsed", String(rows.length));
    ok(rows[0].body === "Hello there", "the first body is right", rows[0].body);
    ok(
      rows[1].body === "Reply, with comma",
      "a body with a comma is not split",
      rows[1].body,
    );
  }

  console.log("sms messages");
  {
    const rows = parseContentRows(
      "Row: 0 _id=1, address=+15550000, body=Hello, date=1700000000000, type=1, read=1, thread_id=3",
    );
    const messages = toSmsMessages(rows);
    ok(messages.length === 1, "one message is read");
    ok(messages[0].address === "+15550000", "the address is read");
    ok(messages[0].date === 1700000000000, "the date is read");
    ok(messages[0].threadId === 3, "the thread id is read");
  }

  console.log("filters");
  {
    const base = toSmsMessages(
      parseContentRows(
        [
          "Row: 0 _id=1, address=+1555, body=older, date=1000, type=1, read=1, thread_id=1",
          "Row: 1 _id=2, address=+1666, body=needle here, date=5000, type=1, read=1, thread_id=2",
        ].join("\n"),
      ),
    );
    ok(filterMessages(base, { since: 2000 }).length === 1, "a date filter drops the old one");
    ok(filterMessages(base, { search: "needle" }).length === 1, "a search finds the message");
    ok(filterMessages(base, { search: "NEEDLE" }).length === 1, "the search ignores case");
    ok(filterMessages(base, {}).length === 2, "no filter keeps everything");
  }

  console.log("call log");
  {
    const entries = toCallLogEntries(
      parseContentRows(
        "Row: 0 _id=1, number=+1555, date=1700000000000, duration=65, type=2",
      ),
    );
    ok(entries.length === 1, "one call is read");
    ok(entries[0].duration === 65, "the duration is read");
    ok(entries[0].type === 2, "the call type is read");
    const txt = formatCallLog(entries, "txt");
    ok(txt.includes("+1555"), "the transcript has the number");
    ok(txt.includes("1:05"), "the transcript formats the duration");
  }

  console.log("formats");
  {
    const messages = toSmsMessages(
      parseContentRows(
        "Row: 0 _id=1, address=+1555, body=He said \"hi\", then left, date=1700000000000, type=1, read=1, thread_id=1",
      ),
    );
    const csv = formatMessages(messages, "csv");
    ok(csv.includes('"He said ""hi"", then left"'), "the CSV quotes and doubles the quotes", csv);
    const json = formatMessages(messages, "json");
    const back = parseMessagesJson(json);
    ok(back !== null, "the JSON export can be read back");
    ok(back?.[0].body === 'He said "hi", then left', "the body survives the round trip");
    ok(
      parseMessagesJson('{"format":"something-else"}') === null,
      "a foreign JSON file is rejected",
    );
  }

  console.log("the import command");
  {
    const command = buildInsertSmsCommand({
      id: 1,
      address: "+15550000",
      body: "it's here",
      date: 1700000000000,
      type: 1,
      read: 1,
      threadId: 3,
    });
    ok(command.includes("content insert"), "it is a content insert");
    ok(command.includes("--uri content://sms"), "it targets the SMS provider");
    ok(
      command.includes("'it'\\''s here'"),
      "a body with an apostrophe is quoted correctly",
      command,
    );
    ok(command.includes("date:l:1700000000000"), "the original timestamp is kept");
  }

  console.log("wechat key material");
  {
    const xml = `<map><string name="_auth_uin">-1881034049</string><string name="x">1</string></map>`;
    ok(parseUin(xml) === "-1881034049", "the UIN is read from the preferences XML");
    ok(parseUin("<map></map>") === null, "a missing UIN is reported as missing");
    ok(
      parseImei("Device ID = 357725678854269") === "357725678854269",
      "the IMEI is read from dumpsys",
    );
    ok(parseImei("nothing here") === null, "a missing IMEI is reported as missing");
  }

  console.log("wechat content");
  {
    ok(describeWeChatContent(1, "hello") === "hello", "a text message is its own text");
    ok(
      describeWeChatContent(3, '<msg><img aeskey="x" length="1234" /></msg>').includes(
        "1234",
      ),
      "an image reports its size",
    );
    ok(
      describeWeChatContent(49, '<msg><appmsg><title>A link</title><des>Some text</des></appmsg></msg>') ===
        "A link — Some text",
      "a link message has its title and description",
    );
    ok(
      describeWeChatContent(49, "<not xml") === "<not xml",
      "content that is not XML is left alone",
    );
  }

  console.log("the wechat pipeline");
  {
    // Decrypt the fixture with the page's own decoder.
    const encrypted = new Uint8Array(
      readFileSync(join(fixtures, "sqlcipher-overflow.enc.db")),
    );
    const plain = await decryptWithProfile(
      encrypted,
      "4bc36a0",
      WECHAT_PROFILES.find((p) => p.id === "wechat-v2")!,
    );
    ok(plain !== null, "the WeChat database decrypts");
    if (!plain) return;

    // Open it with the same engine the browser uses.
    const SQL = await initSqlJs({
      locateFile: (file: string) =>
        join(__dirname, "..", "..", "node_modules", "sql.js", "dist", file),
    });
    const db = new SQL.Database(plain);
    const tables = db
      .exec("SELECT name FROM sqlite_master WHERE type='table'")
      .flatMap((r) => r.values.map((v) => String(v[0])));
    ok(tables.includes("message"), "the database has a message table", tables.join(","));
    ok(tables.includes("contact"), "the database has a contact table", tables.join(","));

    const messageQuery = buildMessageQuery(
      db
        .exec("PRAGMA table_info(message)")
        .flatMap((r) => r.values.map((v) => String(v[1]))),
    );
    ok(messageQuery.includes("AS localId"), "the query adapts to the table", messageQuery);
    const messageRows = db
      .exec(messageQuery)
      .flatMap((r) => r.values);
    const messages = toWeChatMessages(
      messageRows.map((v) => ({
        localId: v[0],
        MsgSvrID: v[1],
        CreateTime: v[2],
        IsSender: v[3],
        Type: v[4],
        StrContent: v[5],
        Talker: v[6],
      })),
    );
    ok(messages.length === 4, "every message is read", String(messages.length));
    ok(messages[0].text === "hello world", "the first message is right", messages[0].text);
    ok(messages[0].talker === "wxid_alpha", "the talker is right", messages[0].talker);
    ok(
      messages[2].text.length === 3000,
      "the long row survived the overflow pages",
      String(messages[2].text.length),
    );

    const contactQuery = buildContactQuery(
      db
        .exec("PRAGMA table_info(contact)")
        .flatMap((r) => r.values.map((v) => String(v[1]))),
    );
    const contactRows = db
      .exec(contactQuery)
      .flatMap((r) => r.values);
    const contacts = toWeChatContacts(
      contactRows.map((v) => ({
        username: v[0],
        remark: v[1],
        nickname: v[2],
        alias: v[3],
      })),
    );
    ok(contacts.length === 2, "both contacts are read", String(contacts.length));

    const byUsername = new Map(contacts.map((c) => [c.username, c] as const));
    const labels = new Map(
      contacts.map((c) => [c.username, labelFor(c.username, byUsername)]),
    );
    ok(
      labels.get("wxid_alpha") === "Alice",
      "a contact is labelled with its name",
      labels.get("wxid_alpha") ?? "",
    );

    // And the export formats.
    const json = formatWeChatMessages(messages, "json", labels);
    ok(json.includes('"format": "webadb-wechat-export"'), "the JSON is tagged");
    ok(json.includes("Alice"), "the JSON carries the contact name");
    const csv = formatWeChatMessages(messages, "csv", labels);
    // The export ends with a newline, so the last line is empty and
    // must not be counted as a row.
    const csvLines = csv.replace(/\n$/, "").split("\n");
    ok(
      csvLines[0] === "time,conversation,direction,type,message",
      "the CSV has a header",
      csvLines[0],
    );
    ok(csvLines.length === 5, "the CSV has a row per message", String(csvLines.length));
    ok(
      csvLines[1] === "1970-01-20T16:13:20.000Z,Alice,received,text,hello world",
      "the first CSV row is right",
      csvLines[1],
    );
    const txt = formatWeChatMessages(messages, "txt", labels);
    ok(txt.includes("=== Alice (wxid_alpha) ==="), "the transcript groups by conversation");
    ok(txt.includes("hello world"), "the transcript has the message");

    db.close();
  }

  console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURES`);
  process.exit(failures === 0 ? 0 : 1);
}

main();
