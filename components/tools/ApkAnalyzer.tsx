"use client";

/**
 * The APK analyzer.
 *
 * The file is read with the File API and parsed in the browser. There
 * is no upload, no fetch and no network code in this component at
 * all — that is the whole point of the tool, and it is why the page
 * says so at the top.
 *
 * The drop zone is the primary way in: an APK is a file you already
 * have on your desktop, and picking it from a file dialog means
 * finding it first.
 */

import { useCallback, useRef, useState } from "react";

import { interpolate, type ToolsMessages } from "@/lib/tools/messages";
import { trackToolEvent } from "@/lib/tools/posthog";
import type { ApkReport } from "@/lib/tools/apk";

export interface ApkAnalyzerProps {
  messages: ToolsMessages["apk"];
}

/** Format a byte count the way a person would read it. */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} kB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ApkAnalyzer({ messages: m }: ApkAnalyzerProps) {
  const [report, setReport] = useState<ApkReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const analyze = useCallback(
    async (file: File) => {
      setError(null);
      setBusy(true);
      setReport(null);
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const { analyzeApk } = await import("@/lib/tools/apk");
        const result = await analyzeApk(file.name, bytes);
        setReport(result);
        trackToolEvent("tool_apk_analyze", {
          tool: "apk-analyzer",
          dangerous: result.permissions.filter((p) => p.dangerous).length,
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const onDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragging(false);
      const file = event.dataTransfer.files?.[0];
      if (file) void analyze(file);
    },
    [analyze],
  );

  const dangerous = report?.permissions.filter((p) => p.dangerous) ?? [];

  return (
    <>
      <section className="tk-panel">
        <h2 className="tk-panel-title">{m.drop.heading}</h2>
        <p className="tk-panel-lead">{m.drop.lead}</p>

        <div
          className={`tk-drop${dragging ? " is-dragging" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
        >
          <span className="tk-drop-icon" aria-hidden="true">
            ⬓
          </span>
          <span className="tk-drop-title">
            {busy ? m.drop.reading : m.drop.dropHere}
          </span>
          <span className="tk-drop-hint">{m.drop.orBrowse}</span>
          <input
            ref={inputRef}
            type="file"
            accept=".apk,application/vnd.android.package-archive"
            className="tk-drop-input"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void analyze(file);
              event.target.value = "";
            }}
          />
        </div>

        <p className="tk-hint">{m.drop.privacy}</p>
        {error && <p className="tk-error">{error}</p>}
      </section>

      {report && (
        <>
          {/* ── What it is ─────────────────────────────────────────── */}
          <section className="tk-panel">
            <h2 className="tk-panel-title">{m.identity.heading}</h2>
            <div className="tk-facts">
              <div className="tk-fact">
                <span className="tk-fact-label">{m.identity.package}</span>
                <span className="tk-fact-value">{report.packageName || "—"}</span>
              </div>
              <div className="tk-fact">
                <span className="tk-fact-label">{m.identity.version}</span>
                <span className="tk-fact-value">
                  {report.versionName ?? "—"}
                  {report.versionCode ? ` (${report.versionCode})` : ""}
                </span>
              </div>
              <div className="tk-fact">
                <span className="tk-fact-label">{m.identity.sdk}</span>
                <span className="tk-fact-value">
                  {report.minSdkVersion ?? "?"} → {report.targetSdkVersion ?? "?"}
                </span>
              </div>
              <div className="tk-fact">
                <span className="tk-fact-label">{m.identity.size}</span>
                <span className="tk-fact-value">{formatBytes(report.fileSize)}</span>
              </div>
              <div className="tk-fact">
                <span className="tk-fact-label">{m.identity.files}</span>
                <span className="tk-fact-value">{report.fileCount}</span>
              </div>
              {report.debuggable !== undefined && (
                <div className="tk-fact">
                  <span className="tk-fact-label">{m.identity.debuggable}</span>
                  <span className="tk-fact-value">
                    {report.debuggable ? m.identity.yes : m.identity.no}
                  </span>
                </div>
              )}
              {report.allowBackup !== undefined && (
                <div className="tk-fact">
                  <span className="tk-fact-label">{m.identity.allowBackup}</span>
                  <span className="tk-fact-value">
                    {report.allowBackup ? m.identity.yes : m.identity.no}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* ── The permissions ────────────────────────────────────── */}
          <section className="tk-panel">
            <h2 className="tk-panel-title">
              {m.permissions.heading}
              <span className="tk-count-inline">
                {interpolate(m.permissions.count, {
                  total: String(report.permissions.length),
                  dangerous: String(dangerous.length),
                })}
              </span>
            </h2>
            {report.permissions.length === 0 ? (
              <p className="tk-hint">{m.permissions.none}</p>
            ) : (
              <div className="tk-listwindow">
                <table className="tk-table">
                  <thead>
                    <tr>
                      <th>{m.permissions.permission}</th>
                      <th>{m.permissions.group}</th>
                      <th>{m.permissions.kind}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.permissions.map((permission) => (
                      <tr
                        key={permission.name}
                        className={permission.dangerous ? "is-danger" : undefined}
                      >
                        <td>
                          <code>{permission.name}</code>
                        </td>
                        <td>{permission.group ?? "—"}</td>
                        <td>
                          <span
                            className={`tk-pill ${
                              permission.dangerous
                                ? "tk-pill-danger"
                                : "tk-pill-safe"
                            }`}
                          >
                            {permission.dangerous
                              ? m.permissions.dangerous
                              : m.permissions.normal}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* ── The components ─────────────────────────────────────── */}
          <section className="tk-panel">
            <h2 className="tk-panel-title">{m.components.heading}</h2>
            <div className="tk-ops">
              {(
                [
                  ["activities", m.components.activities],
                  ["services", m.components.services],
                  ["receivers", m.components.receivers],
                  ["providers", m.components.providers],
                ] as const
              ).map(([key, label]) => (
                <div className="tk-op" key={key}>
                  <div className="tk-op-head">
                    <h3 className="tk-h3">{label}</h3>
                    <span className="tk-count-inline">
                      {report.components[key].length}
                    </span>
                  </div>
                  {report.components[key].length === 0 ? (
                    <p className="tk-body">{m.components.none}</p>
                  ) : (
                    <ul className="tk-plain-list">
                      {report.components[key].slice(0, 40).map((name) => (
                        <li key={name}>
                          <code>{name}</code>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* ── The code and the assets ────────────────────────────── */}
          <section className="tk-panel">
            <h2 className="tk-panel-title">{m.code.heading}</h2>
            <div className="tk-facts">
              <div className="tk-fact">
                <span className="tk-fact-label">{m.code.architectures}</span>
                <span className="tk-fact-value">
                  {report.architectures.length > 0
                    ? report.architectures.join(", ")
                    : m.code.noNative}
                </span>
              </div>
              <div className="tk-fact">
                <span className="tk-fact-label">{m.code.libraries}</span>
                <span className="tk-fact-value">
                  {report.nativeLibraries.length}
                </span>
              </div>
            </div>
            {report.nativeLibraries.length > 0 && (
              <ul className="tk-plain-list">
                {report.nativeLibraries.slice(0, 30).map((library) => (
                  <li key={library.path}>
                    <code>{library.path}</code> — {library.abi}
                    {library.machine ? ` / ${library.machine}` : ""} ·{" "}
                    {formatBytes(library.size)}
                  </li>
                ))}
              </ul>
            )}

            <h3 className="tk-h3 tk-subheading">{m.code.assets}</h3>
            {report.assets.length === 0 ? (
              <p className="tk-hint">{m.code.noAssets}</p>
            ) : (
              <ul className="tk-plain-list">
                {report.assets.slice(0, 40).map((asset) => (
                  <li key={asset}>
                    <code>{asset}</code>
                  </li>
                ))}
              </ul>
            )}

            <h3 className="tk-h3 tk-subheading">{m.code.resources}</h3>
            <ul className="tk-plain-list tk-inline-list">
              {report.resources.map((resource) => (
                <li key={resource.type}>
                  <code>{resource.type}</code> × {resource.count}
                </li>
              ))}
            </ul>
          </section>

          {/* ── The signature ──────────────────────────────────────── */}
          <section className="tk-panel">
            <h2 className="tk-panel-title">{m.signature.heading}</h2>
            {report.signature.schemes.length === 0 ? (
              <p className="tk-hint tk-hint-warn">{m.signature.none}</p>
            ) : (
              <>
                <div className="tk-facts">
                  <div className="tk-fact">
                    <span className="tk-fact-label">{m.signature.schemes}</span>
                    <span className="tk-fact-value">
                      {report.signature.schemes.join(", ")}
                    </span>
                  </div>
                </div>
                {report.signature.certificate && (
                  <div className="tk-facts">
                    <div className="tk-fact">
                      <span className="tk-fact-label">
                        {m.signature.subject}
                      </span>
                      <span className="tk-fact-value">
                        {report.signature.certificate.subject}
                      </span>
                    </div>
                    <div className="tk-fact">
                      <span className="tk-fact-label">
                        {m.signature.issuer}
                      </span>
                      <span className="tk-fact-value">
                        {report.signature.certificate.issuer}
                      </span>
                    </div>
                    <div className="tk-fact">
                      <span className="tk-fact-label">
                        {m.signature.validity}
                      </span>
                      <span className="tk-fact-value">
                        {report.signature.certificate.notBefore} →{" "}
                        {report.signature.certificate.notAfter}
                      </span>
                    </div>
                    <div className="tk-fact">
                      <span className="tk-fact-label">SHA-256</span>
                      <span className="tk-fact-value tk-fingerprint">
                        {report.signature.certificate.sha256}
                      </span>
                    </div>
                    <div className="tk-fact">
                      <span className="tk-fact-label">SHA-1</span>
                      <span className="tk-fact-value tk-fingerprint">
                        {report.signature.certificate.sha1}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
            {report.warnings.map((warning) => (
              <p className="tk-hint tk-hint-warn" key={warning}>
                {warning}
              </p>
            ))}
          </section>
        </>
      )}
    </>
  );
}
