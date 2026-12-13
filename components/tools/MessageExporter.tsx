"use client";

/**
 * The interactive part of the message-export tool: connect a phone over
 * WebUSB, read the messages it holds, and save them as a file.
 *
 * Three sources, three very different sets of rules
 * -------------------------------------------------
 *   • **SMS** — read through `content query --uri content://sms`. The
 *     platform grants the shell user `READ_SMS` outright, so this needs
 *     nothing but USB debugging.
 *   • **Call log** — the same, through `content://call_log`.
 *   • **WeChat** — the database lives in the app's private folder, so it
 *     needs root, and it is encrypted with a key derived from the
 *     phone's IMEI and the account's UIN. The key can be derived on the
 *     device or typed in by hand.
 *
 * Nothing leaves the browser
 * --------------------------
 * The phone is read over USB, the WeChat database is decrypted *here*,
 * and the file is written by the browser. No message body, contact name
 * or file index is uploaded anywhere, and the analytics events below
 * carry counts only — never content, never a contact, never a device
 * identifier.
 *
 * The one write
 * -------------
 * Importing SMS puts messages back on the phone. That is the only
 * operation here that changes the device, it happens only when the user
 * picks a file and presses the button, and it is what makes an export
 * useful as a backup rather than a dead end.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import {
  getAdbClient,
  NoDeviceSelectedError,
  type ConnectionState,
} from "@/lib/adb-client";
import type { Locale } from "@/lib/i18n/locales";
import { interpolate, type ToolsMessages } from "@/lib/tools/messages";
import {
  buildInsertSmsCommand,
  filterMessages,
  formatMessages,
  formatCallLog,
  formatWeChatMessages,
  parseContentRows,
  parseMessagesJson,
  toCallLogEntries,
  toSmsMessages,
  type CallLogEntry,
  type ExportFormat,
  type SmsMessage,
} from "@/lib/tools/export";
import { listTables, queryDatabase, tableColumns } from "@/lib/tools/sqlite";
import { decryptDatabase, wechatKeyFromImeiAndUin } from "@/lib/tools/sqlcipher";
import {
  buildContactQuery,
  buildMessageQuery,
  labelFor,
  parseImei,
  parseUin,
  toWeChatContacts,
  toWeChatMessages,
  WECHAT_AUTH_PREFS,
  WECHAT_DATABASE_NAMES,
  WECHAT_MICROMSG,
  type WeChatMessage,
} from "@/lib/tools/wechat";
import { trackToolEvent } from "@/lib/tools/posthog";

export interface MessageExporterProps {
  locale: Locale;
  messages: ToolsMessages["export"];
}

/** Which source the panel is showing. */
type Source = "sms" | "calls" | "wechat";

/** The result of reading one source. */
interface ReadResult<T> {
  /** The rows that were read. */
  rows: T[];
  /** A message for the user, when something went wrong. */
  error?: string;
}

export function MessageExporter({ locale, messages: m }: MessageExporterProps) {
  const [state, setState] = useState<ConnectionState>({ kind: "disconnected" });
  const [source, setSource] = useState<Source>("sms");
  const [sms, setSms] = useState<SmsMessage[] | null>(null);
  const [calls, setCalls] = useState<CallLogEntry[] | null>(null);
  const [wechat, setWechat] = useState<WeChatMessage[] | null>(null);
  const [wechatLabels, setWechatLabels] = useState<Map<string, string>>(
    new Map(),
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noDevice, setNoDevice] = useState(false);
  const [format, setFormat] = useState<ExportFormat>("json");

  // The WeChat tab's own state.
  const [rootEnabled, setRootEnabled] = useState(false);
  const [key, setKey] = useState("");
  const [keyMode, setKeyMode] = useState<"auto" | "manual">("auto");

  // The import side.
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const client = getAdbClient();
    void client.tryReconnect();
    return client.subscribe((next) => {
      setState(next);
      setRootEnabled(client.getRootMode().active);
      if (next.kind !== "connected") {
        // Everything read belongs to the phone we were just talking to.
        setSms(null);
        setCalls(null);
        setWechat(null);
        setWechatLabels(new Map());
      }
    });
  }, []);

  const connected = state.kind === "connected";

  const connect = useCallback(async () => {
    setError(null);
    setNoDevice(false);
    try {
      await getAdbClient().connect();
      trackToolEvent("tool_connect", { tool: "export-messages" });
    } catch (e) {
      if (e instanceof NoDeviceSelectedError) {
        setNoDevice(true);
        return;
      }
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await getAdbClient().disconnect();
    } catch {
      /* the subscription updates the state either way */
    }
  }, []);

  /* ── SMS ────────────────────────────────────────────────────────── */

  const readSms = useCallback(async () => {
    setError(null);
    setBusy("sms");
    try {
      const client = getAdbClient();
      const stdout = await client.contentQuery("content://sms");
      const rows = parseContentRows(stdout);
      const messages = toSmsMessages(rows);
      setSms(messages);
      trackToolEvent("tool_export_read", {
        tool: "export-messages",
        source: "sms",
        count: messages.length,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSms([]);
    } finally {
      setBusy(null);
    }
  }, []);

  /* ── Call log ───────────────────────────────────────────────────── */

  const readCalls = useCallback(async () => {
    setError(null);
    setBusy("calls");
    try {
      const client = getAdbClient();
      const stdout = await client.contentQuery("content://call_log");
      const rows = parseContentRows(stdout);
      const entries = toCallLogEntries(rows);
      setCalls(entries);
      trackToolEvent("tool_export_read", {
        tool: "export-messages",
        source: "calls",
        count: entries.length,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setCalls([]);
    } finally {
      setBusy(null);
    }
  }, []);

  /* ── WeChat ─────────────────────────────────────────────────────── */

  const enableRoot = useCallback(async () => {
    setError(null);
    setBusy("root");
    try {
      const result = await getAdbClient().enableRootMode();
      setRootEnabled(result.ok);
      if (!result.ok) setError(result.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  /**
   * Derive the WeChat key from the phone.
   *
   * The UIN comes from WeChat's own preferences file, which needs root.
   * The IMEI comes from the modem, which does not — but Android 10 and
   * later redact it, so this can legitimately come back empty.
   */
  const deriveKey = useCallback(async () => {
    setError(null);
    setBusy("key");
    try {
      const client = getAdbClient();
      const uinXml = await client.readFileBytes(WECHAT_AUTH_PREFS).catch(
        () => null,
      );
      const uin = uinXml ? parseUin(new TextDecoder().decode(uinXml)) : null;
      // The IMEI lives in the telephony service, which `dumpsys` can
      // read. Android 10 and later redact it unless the caller holds a
      // privileged permission, so this can legitimately be empty — hence
      // the manual-key path.
      const dumpsys = await client
        .shellExec(["dumpsys", "iphonesubinfo"])
        .catch(() => "");
      const imei = parseImei(dumpsys);
      if (!uin || !imei) {
        setKey("");
        setError(m.panel.wechat.keyFailed);
        return;
      }
      setKey(wechatKeyFromImeiAndUin(imei, uin));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  /** Pull the WeChat database, decrypt it, and read the messages. */
  const readWeChat = useCallback(async () => {
    setError(null);
    setBusy("wechat");
    try {
      const client = getAdbClient();

      // Find the account folder and the database inside it.
      const accounts = await client.listDirectory(WECHAT_MICROMSG);
      let database: Uint8Array | null = null;
      for (const account of accounts) {
        for (const name of WECHAT_DATABASE_NAMES) {
          const path = `${WECHAT_MICROMSG}/${account}/${name}`;
          try {
            database = await client.readFileBytes(path);
            break;
          } catch {
            /* try the next one */
          }
        }
        if (database) break;
      }
      if (!database) {
        setError(m.panel.wechat.noDatabase);
        setWechat([]);
        return;
      }

      if (!key) {
        setError(m.panel.wechat.keyFailed);
        return;
      }

      const decrypted = await decryptDatabase(database, key);
      const plain = decrypted.data;

      // Some WeChat versions keep the messages in a different table.
      const tables = await listTables(plain);
      if (!tables.includes("message")) {
        setError(m.panel.wechat.noDatabase);
        setWechat([]);
        return;
      }

      // The schema differs between WeChat releases, so the queries are
      // built from the columns this database actually has.
      const messageQuery = buildMessageQuery(await tableColumns(plain, "message"));
      if (!messageQuery) {
        setError(m.panel.wechat.noDatabase);
        setWechat([]);
        return;
      }
      const rows = await queryDatabase(plain, messageQuery);
      const messages = toWeChatMessages(rows);

      // The contact table gives the conversations their names. A missing
      // table is not a failure — the messages are still worth exporting.
      let labels = new Map<string, string>();
      try {
        const contactQuery = buildContactQuery(
          await tableColumns(plain, "contact"),
        );
        const contactRows = contactQuery
          ? await queryDatabase(plain, contactQuery)
          : [];
        const contacts = toWeChatContacts(contactRows);
        const byUsername = new Map(
          contacts.map((c) => [c.username, c] as const),
        );
        labels = new Map(
          contacts.map((c) => [c.username, labelFor(c.username, byUsername)]),
        );
      } catch {
        /* no contact table: fall back to the raw wxids */
      }

      setWechat(messages);
      setWechatLabels(labels);
      trackToolEvent("tool_export_read", {
        tool: "export-messages",
        source: "wechat",
        count: messages.length,
        conversations: new Set(messages.map((x) => x.talker)).size,
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(
        message.toLowerCase().includes("permission") ||
          message.toLowerCase().includes("denied")
          ? m.panel.wechat.notRooted
          : m.panel.wechat.decryptFailed,
      );
      setWechat([]);
    } finally {
      setBusy(null);
    }
  }, [key]);

  /* ── Import ─────────────────────────────────────────────────────── */

  const importSms = useCallback(async () => {
    const file = fileInput.current?.files?.[0];
    if (!file) return;
    setError(null);
    setImporting(true);
    setImportResult(null);
    try {
      const text = await file.text();
      const messages = parseMessagesJson(text);
      if (!messages) {
        setImportResult(m.panel.sms.importNotOurFile);
        return;
      }
      const client = getAdbClient();
      let done = 0;
      let lastError: string | null = null;
      for (const message of messages) {
        // `buildInsertSmsCommand` produces one shell command with every
        // value quoted, so a body containing spaces, quotes or a newline
        // cannot break the command.
        const command = buildInsertSmsCommand(message);
        try {
          await client.shellExec(["sh", "-c", command]);
          done += 1;
        } catch (e) {
          lastError = e instanceof Error ? e.message : String(e);
        }
      }
      setImportResult(
        lastError
          ? interpolate(m.panel.sms.importFailed, { error: lastError })
          : interpolate(m.panel.sms.importDone, { count: done }),
      );
    } catch (e) {
      setImportResult(
        interpolate(m.panel.sms.importFailed, {
          error: e instanceof Error ? e.message : String(e),
        }),
      );
    } finally {
      setImporting(false);
    }
  }, [m.panel.sms]);

  /* ── Download ───────────────────────────────────────────────────── */

  const download = useCallback(() => {
    let text = "";
    let name = "";
    if (source === "sms" && sms) {
      text = formatMessages(filterMessages(sms, {}), format);
      name = "sms";
    } else if (source === "calls" && calls) {
      text = formatCallLog(calls, format);
      name = "call-log";
    } else if (source === "wechat" && wechat) {
      text = formatWeChatMessages(wechat, format, wechatLabels);
      name = "wechat";
    } else {
      return;
    }

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name}.${format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    trackToolEvent("tool_export_save", { tool: "export-messages", source, format });
  }, [source, sms, calls, wechat, wechatLabels, format]);

  const hasRows =
    (source === "sms" && sms !== null) ||
    (source === "calls" && calls !== null) ||
    (source === "wechat" && wechat !== null);

  return (
    <section className="tk-panel">
      <h2 className="tk-panel-title">{m.panel.heading}</h2>
      <p className="tk-panel-lead">{m.panel.lead}</p>

      {/* ── connect ── */}
      {!connected ? (
        <div className="tk-connect">
          <button className="tk-btn tk-btn-primary tk-btn-connect" onClick={connect}>
            {m.panel.connect}
          </button>
          <p className="tk-hint">{m.panel.connectHint}</p>
          {noDevice && (
            <p className="tk-hint tk-hint-warn">
              {state.kind === "connecting" ? m.panel.connect : m.panel.connectHint}
            </p>
          )}
        </div>
      ) : (
        <div className="tk-connect">
          <span className="tk-pill tk-pill-ok">●</span>
          <button className="tk-btn" onClick={disconnect}>
            {m.panel.connect}
          </button>
        </div>
      )}

      {/* ── tabs ── */}
      <div className="tk-tabs" role="tablist">
        {(["sms", "calls", "wechat"] as Source[]).map((tab) => (
          <button
            key={tab}
            role="tab"
            aria-selected={source === tab}
            className={`tk-tab${source === tab ? " is-active" : ""}`}
            onClick={() => setSource(tab)}
          >
            {m.panel.tabs[tab]}
          </button>
        ))}
      </div>

      {/* ── SMS ── */}
      {source === "sms" && (
        <div className="tk-tabpanel" role="tabpanel">
          <h3>{m.panel.sms.heading}</h3>
          <p className="tk-hint">{m.panel.sms.lead}</p>
          <button
            className="tk-btn tk-btn-primary"
            disabled={!connected || busy !== null}
            onClick={readSms}
          >
            {busy === "sms" ? m.panel.sms.reading : m.panel.sms.read}
          </button>
          {sms !== null && (
            <p className="tk-count">
              {sms.length === 0
                ? m.panel.sms.empty
                : interpolate(m.panel.sms.count, { count: sms.length })}
            </p>
          )}

          <div className="tk-subpanel">
            <h4>{m.panel.sms.importHeading}</h4>
            <p className="tk-hint">{m.panel.sms.importLead}</p>
            <input
              ref={fileInput}
              type="file"
              accept=".json,application/json"
              className="tk-file"
              onChange={() => setImportResult(null)}
            />
            <button
              className="tk-btn"
              disabled={!connected || importing}
              onClick={importSms}
            >
              {importing ? m.panel.sms.importRunning : m.panel.sms.importRun}
            </button>
            {importResult && <p className="tk-hint">{importResult}</p>}
          </div>
        </div>
      )}

      {/* ── call log ── */}
      {source === "calls" && (
        <div className="tk-tabpanel" role="tabpanel">
          <h3>{m.panel.calls.heading}</h3>
          <p className="tk-hint">{m.panel.calls.lead}</p>
          <button
            className="tk-btn tk-btn-primary"
            disabled={!connected || busy !== null}
            onClick={readCalls}
          >
            {busy === "calls" ? m.panel.calls.reading : m.panel.calls.read}
          </button>
          {calls !== null && (
            <p className="tk-count">
              {calls.length === 0
                ? m.panel.calls.empty
                : interpolate(m.panel.calls.count, { count: calls.length })}
            </p>
          )}
        </div>
      )}

      {/* ── WeChat ── */}
      {source === "wechat" && (
        <div className="tk-tabpanel" role="tabpanel">
          <h3>{m.panel.wechat.heading}</h3>
          <p className="tk-hint">{m.panel.wechat.lead}</p>

          <div className="tk-subpanel">
            <h4>{m.panel.wechat.rootHeading}</h4>
            <p className="tk-hint">{m.panel.wechat.rootBody}</p>
            {rootEnabled ? (
              <span className="tk-pill tk-pill-ok">{m.panel.wechat.rootEnabled}</span>
            ) : (
              <button
                className="tk-btn"
                disabled={!connected || busy !== null}
                onClick={enableRoot}
              >
                {m.panel.wechat.rootEnable}
              </button>
            )}
          </div>

          <div className="tk-subpanel">
            <h4>{m.panel.wechat.keyHeading}</h4>
            <p className="tk-hint">{m.panel.wechat.keyBody}</p>
            <div className="tk-row">
              <button
                className="tk-btn tk-btn-primary"
                disabled={!connected || busy !== null}
                onClick={deriveKey}
              >
                {m.panel.wechat.keyAuto}
              </button>
              <button
                className="tk-btn"
                onClick={() => setKeyMode(keyMode === "auto" ? "manual" : "auto")}
              >
                {m.panel.wechat.keyManual}
              </button>
            </div>
            {keyMode === "manual" && (
              <label className="tk-field">
                <span>{m.panel.wechat.keyLabel}</span>
                <input
                  type="text"
                  value={key}
                  placeholder={m.panel.wechat.keyPlaceholder}
                  onChange={(e) => setKey(e.target.value.trim())}
                />
              </label>
            )}
            {key && <p className="tk-count">{m.panel.wechat.keyDerived}</p>}
          </div>

          <button
            className="tk-btn tk-btn-primary"
            disabled={!connected || busy !== null || !key}
            onClick={readWeChat}
          >
            {busy === "wechat" ? m.panel.wechat.reading : m.panel.wechat.read}
          </button>
          {wechat !== null && (
            <p className="tk-count">
              {wechat.length === 0
                ? m.panel.wechat.empty
                : interpolate(m.panel.wechat.count, { count: wechat.length })}
            </p>
          )}
        </div>
      )}

      {error && <p className="tk-error">{error}</p>}

      {/* ── download ── */}
      {hasRows && (
        <div className="tk-download">
          <label className="tk-field">
            <span>{m.panel.download.format}</span>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as ExportFormat)}
            >
              <option value="json">{m.panel.download.formats.json}</option>
              <option value="csv">{m.panel.download.formats.csv}</option>
              <option value="txt">{m.panel.download.formats.txt}</option>
            </select>
          </label>
          <button className="tk-btn tk-btn-primary" onClick={download}>
            {m.panel.download.button}
          </button>
        </div>
      )}

      <p className="tk-privacy">{m.panel.privacy}</p>
      <span hidden>{locale}</span>
    </section>
  );
}
