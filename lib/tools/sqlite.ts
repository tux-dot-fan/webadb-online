/**
 * Reading a decrypted SQLite database in the browser.
 *
 * Why a real SQLite and not a hand-written parser
 * ----------------------------------------------
 * The WeChat database is a normal SQLite file, and it uses every part of
 * SQLite that makes hand-writing a parser a bad idea: overflow pages for
 * long message bodies, interior B-tree pages, freelist pages, and an
 * index on every column that matters. `sql.js` is SQLite compiled to
 * WebAssembly, so the browser gets the same engine that reads the file
 * on the phone — including the exact same reading of a row whose body
 * spills onto an overflow page.
 *
 * The WebAssembly module is only fetched when a database is actually
 * opened, so a visitor who never touches a WeChat export never
 * downloads it.
 *
 * Nothing leaves the browser
 * --------------------------
 * The database is decrypted and queried here, on the page. The message
 * bodies, the contact names and the file indexes never go to a server,
 * never go to an analytics service, and never leave the machine.
 */

/** The shape of a row: column name → value. */
export type SqlRow = Record<string, string | number | null>;

/** The subset of `sql.js` this module uses. */
interface SqlJsStatement {
  bind(values: unknown[]): boolean;
  step(): boolean;
  get(): Record<string, SqlValue>;
  getColumnNames(): string[];
  free(): void;
  reset(): void;
}

type SqlValue = string | number | null | Uint8Array;

interface SqlJsDatabase {
  exec(sql: string, params?: unknown[]): SqlJsStatement[] | undefined;
  close(): void;
}

interface SqlJsStatic {
  Database: new (data?: Uint8Array) => SqlJsDatabase;
}

/**
 * Load `sql.js` once.
 *
 * The WebAssembly binary is served from `/sqlite/sql-wasm.wasm`, copied
 * out of the npm package at build time (see `scripts/copy-sqlite.ts`).
 * It is a separate file on purpose: a static export has no server to
 * stream a module from, and a 700 KB binary must not sit inside the
 * JavaScript bundle.
 */
let sqlJsPromise: Promise<SqlJsStatic> | null = null;

export function loadSqlJs(): Promise<SqlJsStatic> {
  if (sqlJsPromise) return sqlJsPromise;
  sqlJsPromise = (async () => {
    // The emscripten glue is a plain script, so it is loaded the way a
    // browser loads a script: by injecting a tag and waiting for it.
    const script = document.createElement("script");
    script.src = "/sqlite/sql-wasm.js";
    script.async = true;
    const loaded = new Promise<void>((resolve, reject) => {
      script.onload = () => resolve();
      script.onerror = () =>
        reject(new Error("Could not load the SQLite engine (sql.js)."));
    });
    document.head.appendChild(script);
    await loaded;

    const init = (globalThis as unknown as { initSqlJs?: unknown }).initSqlJs;
    if (typeof init !== "function") {
      throw new Error("The SQLite engine loaded but did not initialise.");
    }
    const factory = init as (config: {
      locateFile: (file: string) => string;
    }) => Promise<SqlJsStatic>;
    return factory({ locateFile: (file) => `/sqlite/${file}` });
  })();
  return sqlJsPromise;
}

/**
 * Open a database and run one query.
 *
 * The database is closed when the query finishes, whatever happens — a
 * failed query must not leave a megabyte of decrypted messages in
 * memory.
 */
export async function queryDatabase(
  data: Uint8Array,
  sql: string,
  params: unknown[] = [],
): Promise<SqlRow[]> {
  const SQL = await loadSqlJs();
  const db = new SQL.Database(data);
  try {
    const statement = db.exec(sql, params)?.[0];
    if (!statement) return [];
    const rows: SqlRow[] = [];
    while (statement.step()) {
      const row = statement.get();
      const out: SqlRow = {};
      for (const [key, value] of Object.entries(row)) {
        out[key] =
          value instanceof Uint8Array ? new TextDecoder().decode(value) : value;
      }
      rows.push(out);
    }
    statement.free();
    return rows;
  } finally {
    db.close();
  }
}

/**
 * The columns of a table.
 *
 * `PRAGMA table_info(...)` is the only way to ask: WeChat's schema
 * differs between releases, so the tool asks the database rather than
 * assuming a column list.
 */
export async function tableColumns(
  data: Uint8Array,
  table: string,
): Promise<string[]> {
  const rows = await queryDatabase(data, `PRAGMA table_info(${table})`);
  return rows.map((row) => String(row.name)).filter(Boolean);
}

/**
 * List the tables in a database.
 *
 * `sqlite_master` is the schema table every SQLite file has, and its
 * `type` column distinguishes tables from indexes and views.
 */
export async function listTables(data: Uint8Array): Promise<string[]> {
  const rows = await queryDatabase(
    data,
    "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
  );
  return rows.map((row) => String(row.name)).filter(Boolean);
}
