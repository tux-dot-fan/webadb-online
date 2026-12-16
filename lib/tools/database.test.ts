// The database viewer's parsing.
//
// Everything the tool shows the user comes out of a file the phone
// wrote, so the parsing is the tool. These are the shapes that matter:
//
//   * the flags line of `dumpsys package`, which decides whether the
//     app's data is reachable at all;
//   * a SharedPreferences XML file, with all five value types;
//   * the file names in an app's data directory;
//   * the SQL statement filter.
//
// Run: npx tsx lib/tools/database.test.ts

import {
  accessMode,
  classifyDataFile,
  decodeBase64,
  encodeBase64,
  groupDataFiles,
  isDebuggablePackage,
  isReadOnlySql,
  parseSharedPrefs,
  readBytesCommand,
  serialiseSharedPrefs,
  stripSqlLiterals,
  writeBytesCommand,
} from "./database";

let failures = 0;

function ok(cond: boolean, name: string, detail = "") {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${detail ? " — " + detail : ""}`);
  }
}

console.log("the access mode");

{
  ok(accessMode(true, false) === "root", "root wins over run-as");
  ok(accessMode(false, true) === "run-as", "a debuggable app is reachable with run-as");
  ok(accessMode(false, false) === "none", "a release build is out of reach");
  ok(
    accessMode(true, true) === "root" && accessMode(false, false) === "none",
    "the mode is one of the three",
  );
}

console.log("the debuggable flag");

{
  const dumpsys = [
    "Packages:",
    "  Package [com.example.debuggable] (a1b2c3):",
    "    userId=10123",
    "    pkgFlags=[ DEBUGGABLE HAS_CODE ALLOW_CLEAR_USER_DATA ]",
    "    versionCode=42 minSdk=23 targetSdk=34",
    "  Package [com.example.plain] (d4e5f6):",
    "    userId=10124",
    "    pkgFlags=[ HAS_CODE ALLOW_CLEAR_USER_DATA ]",
    "    versionCode=1 minSdk=21 targetSdk=34",
  ].join("\n");

  ok(isDebuggablePackage(dumpsys), "a debuggable package is found");
  ok(
    !isDebuggablePackage("pkgFlags=[ HAS_CODE ]"),
    "a package without the flag is not debuggable",
  );
  ok(
    !isDebuggablePackage("Package [com.example.debuggable] (a1b2c3):\n  userId=10123"),
    "the package name alone does not make it debuggable",
  );
}

console.log("the base64 round trip");

{
  const bytes = new Uint8Array([0x00, 0x01, 0xfe, 0xff, 0x53, 0x51, 0x4c]);
  const encoded = encodeBase64(bytes);
  const decoded = decodeBase64(encoded);
  ok(
    decoded.length === bytes.length &&
      decoded.every((byte, i) => byte === bytes[i]),
    "bytes survive the round trip",
    encoded,
  );
  ok(
    decodeBase64("AAEC\nAwQF").length === 6,
    "the line breaks toybox adds are ignored",
  );
  ok(decodeBase64("").length === 0, "an empty file decodes to nothing");
}

console.log("the SharedPreferences file");

{
  const xml = `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map>
    <string name="greeting">hello &amp; goodbye</string>
    <boolean name="enabled" value="true" />
    <int name="count" value="42" />
    <long name="id" value="9000000000" />
    <float name="ratio" value="0.5" />
    <set name="tags">
        <string>one</string>
        <string>two</string>
    </set>
</map>
`;

  const entries = parseSharedPrefs(xml);
  const byKey = new Map(entries.map((e) => [e.key, e]));

  ok(entries.length === 6, "every entry is read", String(entries.length));
  ok(byKey.get("greeting")?.type === "string", "a string keeps its type");
  ok(
    byKey.get("greeting")?.value === "hello & goodbye",
    "the XML entities are decoded",
    byKey.get("greeting")?.value,
  );
  ok(byKey.get("enabled")?.type === "boolean", "a boolean keeps its type");
  ok(byKey.get("enabled")?.value === "true", "a boolean keeps its value");
  ok(byKey.get("count")?.type === "int", "an int keeps its type");
  ok(byKey.get("count")?.value === "42", "an int keeps its value");
  ok(byKey.get("id")?.type === "long", "a long keeps its type");
  ok(byKey.get("id")?.value === "9000000000", "a long keeps its value");
  ok(byKey.get("ratio")?.type === "float", "a float keeps its type");
  ok(byKey.get("tags")?.type === "set", "a set keeps its type");
  ok(
    byKey.get("tags")?.value === "one\ntwo",
    "a set keeps its members",
    byKey.get("tags")?.value,
  );

  // The round trip: what is written has to be what is read back.
  const written = serialiseSharedPrefs(entries);
  const reread = parseSharedPrefs(written);
  ok(reread.length === entries.length, "the written file has every entry");
  const rereadByKey = new Map(reread.map((e) => [e.key, e]));
  ok(
    rereadByKey.get("greeting")?.value === "hello & goodbye",
    "a value with an ampersand survives the round trip",
  );
  ok(
    rereadByKey.get("count")?.type === "int",
    "a type survives the round trip",
    rereadByKey.get("count")?.type,
  );
  ok(
    rereadByKey.get("tags")?.value === "one\ntwo",
    "a set survives the round trip",
  );
  ok(
    !written.includes("&amp;amp;"),
    "the ampersand is escaped exactly once",
  );
}

console.log("the files in the data directory");

{
  ok(
    classifyDataFile("databases/main.db") === "database",
    "a file in databases/ is a database",
  );
  ok(
    classifyDataFile("databases/main.db-journal") === "database",
    "a journal file is a database too",
  );
  ok(
    classifyDataFile("shared_prefs/settings.xml") === "prefs",
    "a file in shared_prefs/ is a preferences file",
  );
  ok(
    classifyDataFile("app_webview/Default/Cookies") === "webview",
    "the WebView's cookie database is a webview file",
  );
  ok(
    classifyDataFile("app_webview/Default/Local Storage") === "other",
    "the LevelDB directory is not a database",
  );
  ok(
    classifyDataFile("files/notes.txt") === "other",
    "anything else is an ordinary file",
  );

  const grouped = groupDataFiles([
    "databases/main.db",
    "shared_prefs/settings.xml",
    "app_webview/Default/Cookies",
    "files/notes.txt",
  ]);
  ok(grouped.databases.length === 1, "the databases are grouped");
  ok(grouped.prefs.length === 1, "the preferences are grouped");
  ok(grouped.webview.length === 1, "the WebView files are grouped");
  ok(grouped.other.length === 1, "the rest is grouped");
}

console.log("the SQL filter");

{
  ok(isReadOnlySql("SELECT * FROM messages"), "a SELECT is allowed");
  ok(
    isReadOnlySql("select name from sqlite_master where type='table'"),
    "a lowercase SELECT is allowed",
  );
  ok(
    isReadOnlySql("  SELECT 1;  "),
    "a trailing semicolon is allowed",
  );
  ok(isReadOnlySql("WITH x AS (SELECT 1) SELECT * FROM x"), "a CTE is allowed");
  ok(isReadOnlySql("EXPLAIN QUERY PLAN SELECT 1"), "an EXPLAIN is allowed");

  ok(!isReadOnlySql("DELETE FROM messages"), "a DELETE is refused");
  ok(!isReadOnlySql("DROP TABLE messages"), "a DROP is refused");
  ok(!isReadOnlySql("UPDATE messages SET body='x'"), "an UPDATE is refused");
  ok(!isReadOnlySql("INSERT INTO messages VALUES (1)"), "an INSERT is refused");
  ok(!isReadOnlySql("PRAGMA journal_mode=WAL"), "a writing PRAGMA is refused");
  ok(
    !isReadOnlySql("SELECT 1; DELETE FROM messages"),
    "a second statement smuggled in is refused",
  );
  ok(!isReadOnlySql(""), "an empty statement is refused");
  ok(!isReadOnlySql("   "), "a blank statement is refused");

  // A table whose name contains a write keyword must still be readable.
  ok(
    isReadOnlySql("SELECT * FROM deleted_items"),
    "a table named after a keyword is still readable",
  );
  ok(
    isReadOnlySql("SELECT note FROM notes WHERE note = 'please delete me'"),
    "a string that contains a keyword is still readable",
  );
  ok(
    stripSqlLiterals("SELECT 'delete' FROM t").indexOf("delete") === -1,
    "the literals are stripped before the check",
  );
}

console.log("the file commands");

{
  const root = readBytesCommand("com.example.foo", "/data/data/com.example.foo/databases/main.db", "root");
  ok(
    root.join(" ").includes("base64"),
    "the read command asks for base64",
    root.join(" "),
  );
  ok(
    root.join(" ").includes("cat"),
    "the read command cats the file",
  );

  const runAs = readBytesCommand("com.example.foo", "/data/data/com.example.foo/databases/main.db", "run-as");
  ok(
    runAs.join(" ").startsWith("sh -c run-as com.example.foo"),
    "the run-as read runs as the app",
    runAs.join(" "),
  );

  const write = writeBytesCommand(
    "com.example.foo",
    "/data/data/com.example.foo/shared_prefs/settings.xml",
    "PGh0bWw+",
    "run-as",
  );
  ok(
    write.join(" ").includes("base64 -d"),
    "the write decodes the payload",
    write.join(" "),
  );
  ok(
    write.join(" ").includes("shared_prefs/settings.xml"),
    "the write names the file",
  );
  ok(
    !write.join(" ").includes("/data/data/com.example.foo/shared_prefs"),
    "the run-as write uses a path relative to the app's directory",
    write.join(" "),
  );
}

if (failures > 0) {
  console.error(`\n${failures} database check(s) failed`);
  process.exit(1);
}
console.log("\nAll database checks passed.");
