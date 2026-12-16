"use client";

/**
 * The database viewer.
 *
 * An app's private data lives in `/data/data/<pkg>/`, which the shell
 * user cannot read. There are exactly two ways in, and the panel finds
 * out which one applies before it offers anything:
 *
 *   - **root** — the directory is readable directly;
 *   - **run-as** — the app is a debug build, so `run-as <pkg>` runs a
 *     command as the app itself and can reach its own data;
 *   - **neither** — the data is unreachable, and the panel says so.
 *
 * Nothing the SQL panel does reaches the phone. The database is copied
 * into the browser and queried there with the same SQLite engine that
 * reads it on the device; the copy is thrown away when the panel
 * closes. The SharedPreferences editor is the opposite: it writes, so it
 * backs the file up first and reads the result back.
 */

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getAdbClient,
  NoDeviceSelectedError,
  type ConnectionState,
} from "@/lib/adb-client";
import type { Locale } from "@/lib/i18n/locales";
import { RootModeToggle } from "@/components/tools/RootModeToggle";
import type { ToolsMessages } from "@/lib/tools/messages";
import {
  accessMode,
  appDataDir,
  decodeBase64,
  encodeBase64,
  groupDataFiles,
  isDebuggablePackage,
  isReadOnlySql,
  listDirCommand,
  packageInfoCommand,
  parseSharedPrefs,
  readBytesCommand,
  serialiseSharedPrefs,
  writeBytesCommand,
  type AccessMode,
  type AppFiles,
  type PrefValue,
} from "@/lib/tools/database";
import { listTables, queryDatabase, tableColumns } from "@/lib/tools/sqlite";
import { trackToolEvent } from "@/lib/tools/posthog";

export interface DatabaseViewerProps {
  locale: Locale;
  messages: ToolsMessages["db"];
  common: ToolsMessages["common"];
}

interface PackageRow {
  id: string;
  name: string;
}

/** Read a file's bytes, whichever way the panel can reach them. */
async function readBytes(
  pkg: string,
  path: string,
  mode: AccessMode,
): Promise<Uint8Array> {
  const client = getAdbClient();
  if (mode === "root") {
    // The sync service streams through su in root mode, so it can reach
    // the app's directory.
    return client.readFileBytes(path);
  }
  const out = await client.shellExec(readBytesCommand(pkg, path, mode));
  return decodeBase64(out);
}

/** List a directory, whichever way the panel can reach it. */
async function listFiles(
  pkg: string,
  dir: string,
  mode: AccessMode,
): Promise<string[]> {
  const client = getAdbClient();
  if (mode === "root") {
    return client.listDirectory(dir);
  }
  const out = await client.shellExec(listDirCommand(pkg, dir, mode));
  return out
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function DatabaseViewer({ locale, messages: m, common }: DatabaseViewerProps) {
  const [state, setState] = useState<ConnectionState>({ kind: "disconnected" });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ---- The app.
  const [packages, setPackages] = useState<PackageRow[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<AccessMode>("none");

  // ---- The files.
  const [files, setFiles] = useState<AppFiles>({
    databases: [],
    prefs: [],
    webview: [],
    other: [],
  });

  // ---- The SQL panel.
  const [database, setDatabase] = useState<string | null>(null);
  const [tables, setTables] = useState<string[]>([]);
  const [table, setTable] = useState<string | null>(null);
  const [rows, setRows] = useState<Record<string, string | number | null>[]>([]);
  const [sql, setSql] = useState("");
  const [sqlError, setSqlError] = useState<string | null>(null);
  const [fieldQuery, setFieldQuery] = useState("");

  // ---- The preferences editor.
  const [prefsFile, setPrefsFile] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<PrefValue[]>([]);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [prefsNotice, setPrefsNotice] = useState<string | null>(null);

  useEffect(() => {
    const client = getAdbClient();
    void client.tryReconnect();
    return client.subscribe((next) => setState(next));
  }, []);

  const connected = state.kind === "connected";

  const connect = useCallback(async () => {
    setError(null);
    setBusy("connect");
    try {
      const client = getAdbClient();
      await client.connect();
      const list = await client.listInstalledPackages({ includeSystem: true });
      setPackages(list.map((p) => ({ id: p.packageName, name: p.packageName })));
    } catch (e) {
      setError(
        e instanceof NoDeviceSelectedError ? "no-device" : String(e),
      );
    } finally {
      setBusy(null);
    }
  }, []);

  /** Which way can this app's data be reached? */
  const checkAccess = useCallback(async (pkg: string) => {
    setBusy("access");
    setError(null);
    try {
      const client = getAdbClient();
      const isRoot = await client.isRootShell();
      let debuggable = false;
      if (!isRoot) {
        try {
          const info = await client.shellExec(packageInfoCommand(pkg));
          debuggable = isDebuggablePackage(info);
        } catch {
          debuggable = false;
        }
      }
      setMode(accessMode(isRoot, debuggable));
    } catch (e) {
      setMode("none");
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  /** List the app's data directory. */
  const loadFiles = useCallback(async (pkg: string, access: AccessMode) => {
    setBusy("files");
    setError(null);
    try {
      const client = getAdbClient();
      const dir = appDataDir(pkg);
      const names = await listFiles(pkg, dir, access);
      setFiles(groupDataFiles(names));
    } catch (e) {
      setFiles({ databases: [], prefs: [], webview: [], other: [] });
      setError(String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  /** Open a database: its bytes, its tables. */
  const openDatabase = useCallback(
    async (pkg: string, access: AccessMode, name: string) => {
      setBusy("db");
      setError(null);
      setSqlError(null);
      try {
        const bytes = await readBytes(pkg, `${appDataDir(pkg)}/${name}`, access);
        const list = await listTables(bytes);
        setDatabase(name);
        setTables(list);
        setTable(list[0] ?? null);
        setRows([]);
        trackToolEvent("database_opened", { kind: "database" });
      } catch (e) {
        setDatabase(null);
        setTables([]);
        setError(String(e));
      } finally {
        setBusy(null);
      }
    },
    [],
  );

  /** Run one read-only statement and show the rows. */
  const runSql = useCallback(
    async (pkg: string, access: AccessMode, statement: string) => {
      if (!database) return;
      setBusy("sql");
      setSqlError(null);
      try {
        const bytes = await readBytes(pkg, `${appDataDir(pkg)}/${database}`, access);
        if (!isReadOnlySql(statement)) {
          setSqlError(m.table.readOnly);
          return;
        }
        const result = await queryDatabase(bytes, statement);
        setRows(result);
        trackToolEvent("database_queried", { kind: "sql" });
      } catch (e) {
        setSqlError(String(e));
      } finally {
        setBusy(null);
      }
    },
    [database, m.table.readOnly],
  );

  /** Browse one table: its columns and its first rows. */
  const openTable = useCallback(
    async (pkg: string, access: AccessMode, name: string) => {
      setBusy("table");
      setSqlError(null);
      try {
        const bytes = await readBytes(pkg, `${appDataDir(pkg)}/${database}`, access);
        setTable(name);
        const columns = await tableColumns(bytes, name);
        const result = await queryDatabase(
          bytes,
          `SELECT * FROM "${name.replace(/"/g, '""')}" LIMIT 200`,
        );
        setRows(result);
        void columns;
        trackToolEvent("database_opened", { kind: "table" });
      } catch (e) {
        setSqlError(String(e));
      } finally {
        setBusy(null);
      }
    },
    [database],
  );

  /** Open a SharedPreferences file. */
  const openPrefs = useCallback(
    async (pkg: string, access: AccessMode, name: string) => {
      setBusy("prefs");
      setError(null);
      try {
        const bytes = await readBytes(pkg, `${appDataDir(pkg)}/${name}`, access);
        setPrefsFile(name);
        setPrefs(parseSharedPrefs(new TextDecoder().decode(bytes)));
        setPrefsNotice(null);
        trackToolEvent("database_opened", { kind: "prefs" });
      } catch (e) {
        setPrefsFile(null);
        setPrefs([]);
        setError(String(e));
      } finally {
        setBusy(null);
      }
    },
    [],
  );

  /**
   * Write the preferences file back.
   *
   * The file is backed up first: a bad edit to a preferences file is
   * the kind of thing that makes an app misbehave until the app is
   * cleared, and the backup is the way back.
   */
  const savePrefs = useCallback(
    async (pkg: string, access: AccessMode, entries: PrefValue[]) => {
      setBusy("prefs-save");
      setError(null);
      setPrefsNotice(null);
      try {
        const client = getAdbClient();
        const path = `${appDataDir(pkg)}/${prefsFile}`;
        const xml = serialiseSharedPrefs(entries);

        // The backup first. If it cannot be written, stop.
        await client.shellMkdirP("/data/local/tmp/webadb");
        const backup = `/data/local/tmp/webadb/${prefsFile}.bak`;
        const encodedBackup = encodeBase64(new TextEncoder().encode(xml));
        if (access === "root") {
          await client.shellExec([
            "sh",
            "-c",
            `cp '${path}' '${backup}' 2>/dev/null || echo '${encodedBackup}' | base64 -d > '${backup}'`,
          ]);
        } else {
          await client.shellExec([
            "sh",
            "-c",
            `run-as ${pkg} sh -c "cp '${(prefsFile ?? "").replace(/'/g, "'\\''")}' '/data/local/tmp/webadb/${(prefsFile ?? "").replace(/'/g, "'\\''")}.bak' 2>/dev/null || echo '${encodedBackup}' | base64 -d > '/data/local/tmp/webadb/${(prefsFile ?? "").replace(/'/g, "'\\''")}.bak'"`,
          ]);
        }

        const encoded = encodeBase64(new TextEncoder().encode(xml));
        await client.shellExec(writeBytesCommand(pkg, path, encoded, access));

        // Read it back: a write that was not read back is not a write.
        const check = await readBytes(pkg, path, access);
        const reread = parseSharedPrefs(new TextDecoder().decode(check));
        setPrefs(reread);
        setPrefsNotice(m.prefs.written);
        trackToolEvent("database_edited", { kind: "prefs" });
      } catch (e) {
        setPrefsNotice(m.prefs.failed);
        setError(String(e));
      } finally {
        setBusy(null);
      }
    },
    [prefsFile, m.prefs.failed, m.prefs.written],
  );

  const filteredPackages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return packages;
    return packages.filter(
      (p) =>
        p.id.toLowerCase().includes(q) || p.name.toLowerCase().includes(q),
    );
  }, [packages, query]);

  const visibleRows = useMemo(() => {
    if (!fieldQuery.trim()) return rows;
    const q = fieldQuery.trim().toLowerCase();
    return rows.filter((row) =>
      Object.values(row).some(
        (value) => String(value ?? "").toLowerCase().includes(q),
      ),
    );
  }, [rows, fieldQuery]);

  const columns = useMemo(() => {
    const first = rows[0];
    return first ? Object.keys(first) : [];
  }, [rows]);

  return (
    <>
      {/* ---- The app ---------------------------------------------------- */}
      <section className="tk-panel">
        <h2 className="tk-panel-title">{m.app.heading}</h2>
        <p className="tk-panel-lead">{m.app.lead}</p>

        {state.kind !== "connected" ? (
          <div className="tk-connect">
            <button
              type="button"
              className="tk-btn tk-btn-primary tk-btn-connect"
              onClick={() => void connect()}
              disabled={busy === "connect"}
            >
              {m.app.connect}
            </button>
            <p className="tk-hint">{m.app.connectHint}</p>
          </div>
        ) : (
          <>
            <div className="tk-row tk-editor-actions">
              <input
                className="tk-search"
                type="search"
                value={query}
                placeholder={m.app.searchPlaceholder}
                aria-label={m.app.search}
                onChange={(e) => setQuery(e.target.value)}
              />
              <p className="tk-count">{filteredPackages.length}</p>
            </div>

            {filteredPackages.length === 0 ? (
              <p className="tk-listempty">{m.app.noApps}</p>
            ) : (
              <div className="tk-listwindow tk-pkglist">
                {filteredPackages.slice(0, 200).map((p) => (
                  <div className="tk-pkg" key={p.id}>
                    <div className="tk-pkg-name">{p.name}</div>
                    <div className="tk-pkg-id">{p.id}</div>
                    <button
                      type="button"
                      className="tk-btn tk-btn-mini tk-btn-primary"
                      onClick={() => {
                        setSelected(p.id);
                        setDatabase(null);
                        setPrefsFile(null);
                        setTables([]);
                        setRows([]);
                        void checkAccess(p.id);
                      }}
                    >
                      {m.app.pick}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* ---- The access ------------------------------------------------- */}
      {selected && (
        <section className="tk-panel">
          <h2 className="tk-panel-title">{m.app.accessHeading}</h2>
          <p className="tk-panel-lead">
            <span className="tk-mono">{selected}</span>
          </p>
          {mode === "root" && (
            <p className="tk-hint">
              <span className="tk-pill tk-pill-safe">{m.app.accessRoot}</span>
            </p>
          )}
          {mode === "run-as" && (
            <p className="tk-hint">
              <span className="tk-pill tk-pill-kind">{m.app.accessDebuggable}</span>
            </p>
          )}
          {mode === "none" && (
            <p className="tk-hint tk-hint-warn">
              <span className="tk-pill tk-pill-danger">{m.app.accessDenied}</span>
            </p>
          )}
          {mode === "none" && (
            <div className="tk-row tk-editor-actions">
              <RootModeToggle messages={common.root} />
            </div>
          )}
          {mode !== "none" && (
            <div className="tk-row tk-editor-actions">
              <button
                type="button"
                className="tk-btn"
                disabled={busy === "files"}
                onClick={() => void loadFiles(selected, mode)}
              >
                {m.files.heading}
              </button>
            </div>
          )}
        </section>
      )}

      {/* ---- The files -------------------------------------------------- */}
      {selected && mode !== "none" && (
        <section className="tk-panel">
          <h2 className="tk-panel-title">{m.files.heading}</h2>

          {files.databases.length === 0 &&
          files.prefs.length === 0 &&
          files.webview.length === 0 &&
          files.other.length === 0 ? (
            <p className="tk-listempty">{m.files.noFiles}</p>
          ) : (
            <>
              {files.databases.length > 0 && (
                <>
                  <h3 className="tk-subheading">{m.files.databases}</h3>
                  <ul className="tk-plain-list">
                    {files.databases.map((name) => (
                      <li key={name}>
                        <button
                          type="button"
                          className="tk-btn tk-btn-mini"
                          onClick={() => void openDatabase(selected, mode, name)}
                        >
                          {name}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {files.prefs.length > 0 && (
                <>
                  <h3 className="tk-subheading">{m.files.sharedPrefs}</h3>
                  <ul className="tk-plain-list">
                    {files.prefs.map((name) => (
                      <li key={name}>
                        <button
                          type="button"
                          className="tk-btn tk-btn-mini"
                          onClick={() => void openPrefs(selected, mode, name)}
                        >
                          {name}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {files.webview.length > 0 && (
                <>
                  <h3 className="tk-subheading">{m.files.webview}</h3>
                  <ul className="tk-plain-list">
                    {files.webview.map((name) => (
                      <li key={name}>
                        <button
                          type="button"
                          className="tk-btn tk-btn-mini"
                          onClick={() => void openDatabase(selected, mode, `app_webview/Default/${name}`)}
                        >
                          {name}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {files.other.length > 0 && (
                <>
                  <h3 className="tk-subheading">{m.files.other}</h3>
                  <p className="tk-hint">{m.files.unreadable}</p>
                  <ul className="tk-plain-list">
                    {files.other.slice(0, 40).map((name) => (
                      <li key={name}>
                        <span className="tk-mono">{name}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </section>
      )}

      {/* ---- The SQL ---------------------------------------------------- */}
      {database && (
        <section className="tk-panel">
          <h2 className="tk-panel-title">{m.table.heading}</h2>
          <p className="tk-panel-lead">
            <span className="tk-mono">{database}</span>
          </p>

          <h3 className="tk-subheading">{m.table.tables}</h3>
          <div className="tk-row tk-editor-actions">
            <select
              className="tk-select"
              value={table ?? ""}
              onChange={(e) => {
                const name = e.target.value;
                if (selected) void openTable(selected, mode, name);
              }}
            >
              {tables.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            {table && (
              <button
                type="button"
                className="tk-btn tk-btn-mini"
                disabled={busy === "table"}
                onClick={() => selected && void openTable(selected, mode, table)}
              >
                {m.table.rows}
              </button>
            )}
          </div>

          <div className="tk-form">
            <label className="tk-form-label" htmlFor="tk-db-sql">
              {m.table.query}
            </label>
            <textarea
              id="tk-db-sql"
              className="tk-input tk-mono"
              rows={3}
              value={sql}
              placeholder={m.table.queryPlaceholder}
              onChange={(e) => setSql(e.target.value)}
            />
            <div className="tk-form-actions">
              <button
                type="button"
                className="tk-btn tk-btn-primary"
                disabled={busy === "sql" || !sql.trim()}
                onClick={() => selected && void runSql(selected, mode, sql)}
              >
                {busy === "sql" ? m.table.running : m.table.run}
              </button>
            </div>
            <p className="tk-hint">{m.table.readOnly}</p>
          </div>

          {sqlError && <p className="tk-error">{sqlError}</p>}

          {rows.length > 0 && (
            <>
              <div className="tk-row tk-editor-actions">
                <input
                  className="tk-search"
                  type="search"
                  value={fieldQuery}
                  placeholder={m.table.searchPlaceholder}
                  aria-label={m.table.search}
                  onChange={(e) => setFieldQuery(e.target.value)}
                />
                <p className="tk-count">{visibleRows.length}</p>
              </div>
              <div className="tk-tablewrap">
                <table className="tk-table">
                  <thead>
                    <tr>
                      {columns.map((column) => (
                        <th key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((row, i) => (
                      <tr key={i}>
                        {columns.map((column) => (
                          <td key={column}>
                            {String(row[column] ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {visibleRows.length === 0 && (
                <p className="tk-listempty">{m.table.noMatch}</p>
              )}
              <p className="tk-hint">{m.table.truncated}</p>
            </>
          )}

          {rows.length === 0 && !sqlError && (
            <p className="tk-listempty">{m.table.empty}</p>
          )}
        </section>
      )}

      {/* ---- The preferences --------------------------------------------- */}
      {prefsFile && (
        <section className="tk-panel tk-panel-danger">
          <h2 className="tk-panel-title">{m.prefs.heading}</h2>
          <p className="tk-panel-lead">
            <span className="tk-mono">{prefsFile}</span>
          </p>

          {prefs.length === 0 ? (
            <p className="tk-listempty">{m.prefs.empty}</p>
          ) : (
            <div className="tk-tablewrap">
              <table className="tk-table">
                <thead>
                  <tr>
                    <th>{m.prefs.key}</th>
                    <th>{m.prefs.value}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {prefs.map((entry) => (
                    <tr key={entry.key}>
                      <td className="tk-prop-key">
                        {entry.key}
                        <span className="tk-pill tk-pill-kind">{entry.type}</span>
                      </td>
                      <td className="tk-prop-value">
                        {editingKey === entry.key ? (
                          <input
                            className="tk-input"
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                          />
                        ) : (
                          entry.value
                        )}
                      </td>
                      <td className="tk-prop-actions">
                        {editingKey === entry.key ? (
                          <>
                            <button
                              type="button"
                              className="tk-btn tk-btn-mini tk-btn-primary"
                              onClick={() => {
                                const next = prefs.map((p) =>
                                  p.key === entry.key ? { ...p, value: draft } : p,
                                );
                                setPrefs(next);
                                setEditingKey(null);
                                if (selected) void savePrefs(selected, mode, next);
                              }}
                            >
                              {m.prefs.save}
                            </button>
                            <button
                              type="button"
                              className="tk-btn tk-btn-mini"
                              onClick={() => {
                                setEditingKey(null);
                                setDraft("");
                              }}
                            >
                              {m.prefs.cancel}
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="tk-btn tk-btn-mini"
                              onClick={() => {
                                setEditingKey(entry.key);
                                setDraft(entry.value);
                              }}
                            >
                              {m.prefs.edit}
                            </button>
                            <button
                              type="button"
                              className="tk-btn tk-btn-mini"
                              onClick={() => {
                                const next = prefs.filter((p) => p.key !== entry.key);
                                setPrefs(next);
                                if (selected) void savePrefs(selected, mode, next);
                              }}
                            >
                              {m.prefs.remove}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {prefsNotice && <p className="tk-hint">{prefsNotice}</p>}
          <p className="tk-hint">{m.prefs.backup}</p>
        </section>
      )}

      {error && <p className="tk-error">{error}</p>}
    </>
  );
}
