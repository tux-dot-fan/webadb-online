/**
 * The type declarations for `sql.js`.
 *
 * The package ships no types of its own, and the ones on npm are for
 * an older and slightly different API. Only the small part this project
 * uses is declared here: initialising the engine, opening a database
 * and running a query.
 *
 * The WebAssembly module itself is loaded at runtime from
 * `/sqlite/sql-wasm.js` (see `lib/tools/sqlite.ts`), so this declaration
 * only covers the Node-side import that the tests use.
 */
declare module "sql.js" {
  /** A value SQLite can return. */
  export type SqlValue = string | number | null | Uint8Array;

  /** One result set. */
  export interface QueryResult {
    columns: string[];
    values: SqlValue[][];
  }

  /** The database handle. */
  export interface Database {
    exec(sql: string, params?: unknown[]): QueryResult[];
    run(sql: string, params?: unknown[]): void;
    close(): void;
  }

  /** The engine's options. */
  export interface SqlJsConfig {
    /**
     * Where to find the `.wasm` file. The browser build needs this
     * because the binary is served from the site's own `/sqlite/`
     * directory rather than next to the script.
     */
    locateFile?: (filename: string) => string;
  }

  /** Initialise the engine and return its factory. */
  export default function initSqlJs(
    config?: SqlJsConfig,
  ): Promise<{ Database: new (data?: Uint8Array) => Database }>;
}
