"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAdbClient } from "@/lib/adb-client";
import { useI18n } from "@/lib/i18n/provider";
import { downloadBytes } from "@/lib/download";
import {
  classBytecodeFor,
  elfFormatLabel,
  findDexForClass,
  inspectApk,
  type ApkInspection,
  type NativeLibraryInfo,
} from "@/lib/apk/inspect";
import {
  disassembleMethod,
  type DexClassInfo,
  type ParsedDex,
} from "@/lib/apk/dex";

interface Props {
  apkPath: string;
  packageName: string;
  versionName?: string | null;
  /** APK size on disk, when the row already knows it. */
  apkSize?: number | null;
}

type Phase = "export" | "reading" | "parsing" | null;

function formatBytes(n: number | null): string {
  if (n === null) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function safePart(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "") || "app";
}

function classKey(cls: DexClassInfo): string {
  return `${cls.dexIndex}:${cls.descriptor}`;
}

export function ApkInspector({
  apkPath,
  packageName,
  versionName,
  apkSize,
}: Props) {
  const { t } = useI18n();
  const [phase, setPhase] = useState<Phase>(null);
  const [bytesRead, setBytesRead] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [inspection, setInspection] = useState<ApkInspection | null>(null);

  const bytesRef = useRef<Uint8Array | null>(null);
  const promiseRef = useRef<Promise<Uint8Array> | null>(null);
  const mountedRef = useRef(true);
  const lastProgressRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const loadBytes = useCallback((): Promise<Uint8Array> => {
    if (bytesRef.current) return Promise.resolve(bytesRef.current);
    if (promiseRef.current) return promiseRef.current;
    setBytesRead(0);
    lastProgressRef.current = 0;
    const p = getAdbClient()
      .pullBytes(apkPath, {
        onProgress: (received) => {
          if (!mountedRef.current) return;
          const now = performance.now();
          if (now - lastProgressRef.current >= 120) {
            lastProgressRef.current = now;
            setBytesRead(received);
          }
        },
      })
      .then((bytes) => {
        bytesRef.current = bytes;
        if (mountedRef.current) setBytesRead(bytes.length);
        return bytes;
      })
      .finally(() => {
        promiseRef.current = null;
      });
    promiseRef.current = p;
    return p;
  }, [apkPath]);

  async function exportApk() {
    if (phase) return;
    setPhase("export");
    setError(null);
    setNotice(null);
    try {
      const bytes = await loadBytes();
      const name = `${safePart(packageName)}${versionName ? `-${safePart(versionName)}` : ""}.apk`;
      downloadBytes(bytes, name, "application/vnd.android.package-archive");
      if (mountedRef.current) setNotice(t("Saved {0}", { 0: name }));
    } catch (e) {
      if (mountedRef.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (mountedRef.current) setPhase(null);
    }
  }

  async function inspect() {
    if (phase || inspection) return;
    setPhase("reading");
    setError(null);
    setNotice(null);
    setBytesRead(0);
    try {
      const bytes = await loadBytes();
      if (!mountedRef.current) return;
      setPhase("parsing");
      // Let the parsing label paint before the synchronous unzip/DEX walk.
      await new Promise((resolve) => setTimeout(resolve, 40));
      if (!mountedRef.current) return;
      const result = inspectApk(bytes);
      if (mountedRef.current) setInspection(result);
    } catch (e) {
      if (mountedRef.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (mountedRef.current) setPhase(null);
    }
  }

  function downloadClass(cls: DexClassInfo) {
    if (!inspection) return;
    const text = classBytecodeFor(inspection, cls);
    const bytes = new TextEncoder().encode(text);
    const name = `${safePart(packageName)}.${safePart(cls.name)}.bytecode.txt`;
    downloadBytes(bytes, name, "text/plain;charset=utf-8");
  }

  function downloadLibrary(lib: NativeLibraryInfo) {
    downloadBytes(
      lib.bytes,
      `${safePart(packageName)}.${safePart(lib.abi)}.${safePart(lib.fileName)}`,
      "application/octet-stream",
    );
  }

  const canInspect = !phase && !inspection;
  const progressLabel = phase === "parsing"
    ? t("Parsing APK contents…")
    : phase === "export"
      ? t("Reading APK…")
      : phase === "reading"
        ? t("Reading APK…")
        : null;

  return (
    <section className="apps-apk">
      <div className="apps-apk-head">
        <h4>{t("APK tools")}</h4>
        <div className="apps-apk-actions">
          <button type="button" onClick={() => void exportApk()} disabled={phase !== null}>
            {t("⬇ Export APK")}
          </button>
          <button
            type="button"
            onClick={() => void inspect()}
            disabled={!canInspect}
            title={inspection ? t("APK analyzed") : undefined}
          >
            {inspection ? t("✓ Inspected") : t("🔬 Inspect APK")}
          </button>
        </div>
      </div>

      {progressLabel && (
        <div className="apps-apk-progress" role="status">
          <span>{progressLabel}</span>
          <span className="apps-apk-progress-num">
            {bytesRead > 0
              ? `${formatBytes(bytesRead)}${apkSize ? ` / ${formatBytes(apkSize)}` : ""}`
              : ""}
          </span>
        </div>
      )}

      {notice && <div className="apps-apk-notice">{notice}</div>}
      {error && <div className="banner error apps-apk-error">{error}</div>}

      {inspection && (
        <ApkContents
          inspection={inspection}
          onDownloadClass={downloadClass}
          onDownloadLibrary={downloadLibrary}
        />
      )}
    </section>
  );
}

// ── Parsed APK contents ───────────────────────────────────────────────────

function ApkContents({
  inspection,
  onDownloadClass,
  onDownloadLibrary,
}: {
  inspection: ApkInspection;
  onDownloadClass: (cls: DexClassInfo) => void;
  onDownloadLibrary: (lib: NativeLibraryInfo) => void;
}) {
  const { t } = useI18n();
  const [tab, setTab] = useState<"classes" | "libs">(
    inspection.nativeLibraries.length > 0 && inspection.classes.length === 0 ? "libs" : "classes",
  );
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<DexClassInfo | null>(null);
  const [limit, setLimit] = useState(100);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return inspection.classes;
    return inspection.classes.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.descriptor.toLowerCase().includes(q) ||
        (c.sourceFile ?? "").toLowerCase().includes(q),
    );
  }, [inspection.classes, query]);

  const visible = filtered.slice(0, limit);

  return (
    <div className="apps-apk-contents">
      <div className="apps-apk-summary">
        <span>{t("{0} classes", { 0: inspection.classCount })}</span>
        <span>·</span>
        <span>{t("{0} methods", { 0: inspection.methodCount })}</span>
        <span>·</span>
        <span>{t("{0} DEX files", { 0: inspection.dexFiles.length })}</span>
        <span>·</span>
        <span>{t("{0} native libs", { 0: inspection.nativeLibraries.length })}</span>
      </div>
      {inspection.warnings.length > 0 && (
        <details className="apps-apk-warnings">
          <summary>{t("Parser warnings ({0})", { 0: inspection.warnings.length })}</summary>
          <ul>
            {inspection.warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </details>
      )}

      <div className="apps-apk-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "classes"}
          className={`apps-apk-tab${tab === "classes" ? " is-active" : ""}`}
          onClick={() => setTab("classes")}
        >
          {t("Classes ({0})", { 0: inspection.classCount })}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "libs"}
          className={`apps-apk-tab${tab === "libs" ? " is-active" : ""}`}
          onClick={() => setTab("libs")}
        >
          {t("Native libs ({0})", { 0: inspection.nativeLibraries.length })}
        </button>
      </div>

      {tab === "classes" && (
        <div className="apps-apk-classes">
          <input
            type="search"
            className="apps-apk-search"
            placeholder={t("Search classes…")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(100);
              setSelected(null);
            }}
          />
          {filtered.length === 0 ? (
            <p className="muted">{t("No classes match.")}</p>
          ) : (
            <div className="apps-apk-class-list">
              {visible.map((cls) => {
                const open = selected !== null && classKey(selected) === classKey(cls);
                const dex = findDexForClass(inspection, cls);
                return (
                  <div className="apps-apk-class" key={classKey(cls)}>
                    <div className="apps-apk-class-head">
                      <button
                        type="button"
                        className="apps-apk-class-toggle"
                        onClick={() => setSelected(open ? null : cls)}
                        title={cls.descriptor}
                      >
                        <span className="apps-apk-caret">{open ? "▾" : "▸"}</span>
                        <span className="apps-apk-class-text">
                          <span className="apps-apk-class-name">{cls.name}</span>
                          <span className="apps-apk-class-meta">
                            {t("{0} methods", { 0: cls.methods.length })}
                            {cls.sourceFile ? ` · ${cls.sourceFile}` : ""}
                            {` · ${cls.dexName}`}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="apps-apk-download"
                        onClick={() => onDownloadClass(cls)}
                        title={t("Download class bytecode")}
                        aria-label={t("Download class bytecode")}
                      >
                        ⬇
                      </button>
                    </div>
                    {open && dex && (
                      <ClassDetail dex={dex} cls={cls} onDownload={() => onDownloadClass(cls)} />
                    )}
                  </div>
                );
              })}
              {filtered.length > visible.length && (
                <button
                  type="button"
                  className="apps-apk-more"
                  onClick={() => setLimit((n) => n + 100)}
                >
                  {t("Show more ({0} remaining)", { 0: filtered.length - visible.length })}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "libs" && (
        <div className="apps-apk-libs">
          {inspection.nativeLibraries.length === 0 ? (
            <p className="muted">{t("No native libraries in this APK.")}</p>
          ) : (
            inspection.nativeLibraries.map((lib) => (
              <NativeLibraryRow
                key={lib.path}
                lib={lib}
                onDownload={() => onDownloadLibrary(lib)}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

function ClassDetail({
  dex,
  cls,
  onDownload,
}: {
  dex: ParsedDex;
  cls: DexClassInfo;
  onDownload: () => void;
}) {
  const { t } = useI18n();
  const [openMethod, setOpenMethod] = useState<number | null>(null);
  const methods = cls.methods;
  const code = useMemo(() => {
    if (openMethod === null) return [];
    const m = methods[openMethod];
    if (!m?.code) return [];
    return disassembleMethod(dex, m);
  }, [dex, methods, openMethod]);

  return (
    <div className="apps-apk-class-detail">
      <div className="apps-apk-class-detail-head">
        <span className="apps-apk-desc">{cls.descriptor}</span>
        <button type="button" className="apps-apk-download-text" onClick={onDownload}>
          {t("⬇ Download bytecode")}
        </button>
      </div>
      <div className="apps-apk-class-facts">
        {cls.superName && <span>{t("extends {0}", { 0: cls.superName })}</span>}
        {cls.interfaces.length > 0 && (
          <span>{t("implements {0}", { 0: cls.interfaces.join(", ") })}</span>
        )}
        {cls.sourceFile && <span>{t("source: {0}", { 0: cls.sourceFile })}</span>}
      </div>
      {cls.fields.length > 0 && (
        <div className="apps-apk-fields">
          {cls.fields.slice(0, 40).map((f) => (
            <span key={`${f.name}:${f.type}`} className="apps-apk-field" title={f.access}>
              {f.type} {f.name}
            </span>
          ))}
          {cls.fields.length > 40 && (
            <span className="muted">+{cls.fields.length - 40}</span>
          )}
        </div>
      )}
      {methods.length === 0 ? (
        <p className="muted">{t("No methods in this class.")}</p>
      ) : (
        <div className="apps-apk-methods">
          {methods.map((m, i) => (
            <div className="apps-apk-method" key={`${m.name}:${i}`}>
              <button
                type="button"
                className="apps-apk-method-head"
                onClick={() => setOpenMethod(openMethod === i ? null : i)}
              >
                <span className="apps-apk-caret">{openMethod === i ? "▾" : "▸"}</span>
                <span className="apps-apk-method-sig">
                  {m.returnType} {m.name}({m.parameters.join(", ")})
                </span>
                <span className="apps-apk-method-access">{m.access}</span>
              </button>
              {openMethod === i && (
                <pre className="apps-apk-bytecode">
                  {m.code ? code.join("\n") : `// ${t("No bytecode (abstract or native)")}`}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NativeLibraryRow({
  lib,
  onDownload,
}: {
  lib: NativeLibraryInfo;
  onDownload: () => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [symbolLimit, setSymbolLimit] = useState(120);
  const elf = lib.elf;

  return (
    <div className="apps-apk-lib">
      <div className="apps-apk-lib-head">
        <button
          type="button"
          className="apps-apk-lib-toggle"
          onClick={() => setOpen((o) => !o)}
          title={lib.path}
        >
          <span className="apps-apk-caret">{open ? "▾" : "▸"}</span>
          <span className="apps-apk-lib-name">{lib.fileName}</span>
          <span className="apps-apk-badge">{lib.abi}</span>
        </button>
        <button
          type="button"
          className="apps-apk-download"
          onClick={onDownload}
          title={t("Download this .so")}
          aria-label={t("Download this .so")}
        >
          ⬇
        </button>
      </div>
      <div className="apps-apk-lib-meta">
        {formatBytes(lib.size)} · {elfFormatLabel(elf)}
        {elf.soname ? ` · SONAME ${elf.soname}` : ""}
      </div>

      {open && (
        <div className="apps-apk-lib-detail">
          {!elf.isElf ? (
            <p className="muted">{t("Not a readable ELF file.")}</p>
          ) : (
            <>
              <dl className="apps-apk-elf-meta">
                <dt>{t("Format")}</dt><dd>{elfFormatLabel(elf)}</dd>
                <dt>{t("Size")}</dt><dd>{formatBytes(lib.size)}</dd>
                <dt>SONAME</dt><dd>{elf.soname ?? "—"}</dd>
                <dt>{t("Needed")}</dt>
                <dd>
                  {elf.needed.length > 0 ? elf.needed.join(", ") : "—"}
                </dd>
                <dt>{t("Symbols")}</dt>
                <dd>
                  {elf.symbolTables.length === 0
                    ? t("No symbol tables")
                    : elf.symbolTables
                        .map((s) => `${s.name} (${s.symbols.length})`)
                        .join(" · ")}
                  {elf.stripped ? ` · ${t("stripped")}` : ""}
                </dd>
              </dl>

              <details className="apps-apk-sections">
                <summary>{t("Sections ({0})", { 0: elf.sections.length })}</summary>
                <div className="apps-apk-scroll">
                  <table className="apps-apk-table">
                    <thead>
                      <tr><th>{t("Name")}</th><th>{t("Type")}</th><th>{t("Size")}</th></tr>
                    </thead>
                    <tbody>
                      {elf.sections.map((s, i) => (
                        <tr key={`${s.name}:${i}`}>
                          <td className="mono">{s.name || "(null)"}</td>
                          <td>{s.type}</td>
                          <td className="num">{formatBytes(s.size)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>

              {elf.symbolTables.map((st) => (
                <div className="apps-apk-symtable" key={st.name}>
                  <div className="apps-apk-symhead">
                    <strong>{st.name}</strong>
                    <span>{t("{0} symbols", { 0: st.symbols.length })}</span>
                  </div>
                  {st.symbols.length === 0 ? (
                    <p className="muted">{t("No symbols in this table.")}</p>
                  ) : (
                    <>
                      <div className="apps-apk-scroll">
                        <table className="apps-apk-table">
                          <thead>
                            <tr>
                              <th>{t("Symbol")}</th>
                              <th>{t("Type")}</th>
                              <th>{t("Value")}</th>
                              <th>{t("Size")}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {st.symbols.slice(0, symbolLimit).map((sym, i) => (
                              <tr key={`${sym.name}:${sym.value}:${i}`}>
                                <td className="mono">{sym.name || "(anonymous)"}</td>
                                <td>{sym.type}{sym.bind !== "LOCAL" ? ` · ${sym.bind}` : ""}</td>
                                <td className="mono">0x{sym.value.toString(16)}</td>
                                <td className="num">{sym.size}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {st.symbols.length > symbolLimit && (
                        <button
                          type="button"
                          className="apps-apk-more"
                          onClick={() => setSymbolLimit((n) => n + 200)}
                        >
                          {t("Show more symbols ({0} remaining)", {
                            0: st.symbols.length - symbolLimit,
                          })}
                        </button>
                      )}
                    </>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
