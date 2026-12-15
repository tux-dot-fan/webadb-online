"use client";

/**
 * The frequency lab.
 *
 * Four things happen here, and they are the four things the tool is
 * for:
 *
 *   1. **Discover** — find every frequency-controlled part the phone
 *      has: the CPU cores, the GPU, the memory controller, the NPU.
 *      The paths are enumerated rather than guessed, because the
 *      drivers differ per manufacturer.
 *   2. **Watch** — sample the frequencies on a timer and draw them.
 *      One shell call per sample, not one per node.
 *   3. **Lock** — pin a node to a frequency by writing its two limit
 *      files. This needs root, and the original values are kept so
 *      that unlocking puts the phone back exactly as it was.
 *   4. **Export** — the samples, as CSV or JSON.
 *
 * The write order
 * ---------------
 * Writing a minimum above the current maximum fails, and so does
 * writing a maximum below the current minimum. So which file is
 * written first depends on which way the frequency is moving, and
 * the order is worked out before anything is written.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  getAdbClient,
  NoDeviceSelectedError,
  type ConnectionState,
} from "@/lib/adb-client";
import { RootModeToggle } from "@/components/tools/RootModeToggle";
import { FrequencyChart, seriesColour } from "@/components/tools/FrequencyChart";
import { interpolate, type ToolsMessages } from "@/lib/tools/messages";
import { trackToolEvent } from "@/lib/tools/posthog";
import {
  DISCOVER_COMMAND,
  SAMPLE_COMMAND,
  buildCsv,
  buildJson,
  buildNodes,
  findClusters,
  formatHz,
  formatNodeValue,
  limitWriteOrder,
  parseDiscover,
  parseSample,
  toHz,
  type FrequencySample,
  type FreqKind,
  type FreqNode,
} from "@/lib/tools/freq";

export interface FrequencyLabProps {
  messages: ToolsMessages["freq"];
  /** The shared messages, for the root-mode switch. */
  common: ToolsMessages["common"];
}

/** How many samples are kept. At one a second, that is five minutes. */
const MAX_SAMPLES = 300;

/** The kinds, in the order they are shown. */
const KIND_ORDER: FreqKind[] = ["cpu", "gpu", "dram", "npu", "other"];

/** The original limits of a node, so it can be put back. */
interface OriginalLimits {
  min?: number;
  max?: number;
}

export function FrequencyLab({ messages: m, common }: FrequencyLabProps) {
  const [state, setState] = useState<ConnectionState>({ kind: "disconnected" });
  const [nodes, setNodes] = useState<FreqNode[]>([]);
  const [samples, setSamples] = useState<FrequencySample[]>([]);
  const [watching, setWatching] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [discovered, setDiscovered] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noDevice, setNoDevice] = useState(false);
  const [locks, setLocks] = useState<Record<string, OriginalLimits>>({});
  const [lockTarget, setLockTarget] = useState<Record<string, string>>({});
  const [lockMessage, setLockMessage] = useState<Record<string, string>>({});
  const [intervalMs, setIntervalMs] = useState(1000);

  const samplesRef = useRef<FrequencySample[]>([]);
  const nodesRef = useRef<FreqNode[]>([]);

  useEffect(() => {
    const client = getAdbClient();
    void client.tryReconnect();
    return client.subscribe((next) => {
      setState(next);
      if (next.kind !== "connected") {
        setNodes([]);
        setSamples([]);
        setWatching(false);
        setLocks({});
      }
    });
  }, []);

  const connected = state.kind === "connected";

  /** Read every node's configuration. */
  const discover = useCallback(async () => {
    setError(null);
    setBusy("discover");
    try {
      const client = getAdbClient();
      const output = await client.shellExec(["sh", "-c", DISCOVER_COMMAND]);
      const found = buildNodes(parseDiscover(output));
      setNodes(found);
      setDiscovered(true);
      nodesRef.current = found;
      trackToolEvent("tool_freq_discover", {
        tool: "frequency-lab",
        nodes: found.length,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, []);

  /** Take one sample of every node. */
  const sample = useCallback(async () => {
    try {
      const client = getAdbClient();
      const output = await client.shellExec(["sh", "-c", SAMPLE_COMMAND]);
      const values = parseSample(output);
      const entry: FrequencySample = { time: Date.now(), values };

      setSamples((current) => {
        const next = [...current, entry];
        const trimmed = next.slice(-MAX_SAMPLES);
        samplesRef.current = trimmed;
        return trimmed;
      });

      // The live value on each row.
      setNodes((current) =>
        current.map((node) =>
          values[node.id] === undefined
            ? node
            : { ...node, current: values[node.id] },
        ),
      );
    } catch {
      // A dropped sample is not worth an error message; the next one
      // will come.
    }
  }, []);

  // The sampler.
  useEffect(() => {
    if (!watching || !connected) return;
    let cancelled = false;
    const tick = async () => {
      if (cancelled) return;
      await sample();
    };
    void tick();
    const handle = window.setInterval(tick, intervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(handle);
    };
  }, [watching, connected, intervalMs, sample]);

  /**
   * Pin a node to a frequency.
   *
   * The original limits are kept first, so the unlock button puts the
   * phone back the way it was rather than guessing.
   */
  const lock = useCallback(
    async (node: FreqNode, target: number) => {
      setError(null);
      setBusy(`lock:${node.id}`);
      try {
        const client = getAdbClient();
        // The files the driver actually uses. A phone that does not
        // have them cannot be locked, and the tool says so rather
        // than writing to a path that does not exist.
        const minPath = node.minPath;
        const maxPath = node.maxPath;
        if (!minPath || !maxPath) {
          setLockMessage((current) => ({
            ...current,
            [node.id]: m.lock.noLimits,
          }));
          setBusy(null);
          return;
        }

        // Remember the limits before the first write.
        setLocks((current) => {
          if (current[node.id]) return current;
          const next = { ...current };
          next[node.id] = { min: node.min, max: node.max };
          return next;
        });

        const order = limitWriteOrder(target, node.min, node.max);
        const paths = order.first === "max"
          ? { first: maxPath, second: minPath }
          : { first: minPath, second: maxPath };

        await client.shellExec(["sh", "-c", `echo ${target} > ${paths.first}`]);
        await client.shellExec(["sh", "-c", `echo ${target} > ${paths.second}`]);

        // Read the limits back: a lock that did not take is not a lock.
        const min = await client
          .shellExec(["sh", "-c", `cat ${minPath} 2>/dev/null`])
          .then((v) => Number(v.trim()))
          .catch(() => 0);
        const max = await client
          .shellExec(["sh", "-c", `cat ${maxPath} 2>/dev/null`])
          .then((v) => Number(v.trim()))
          .catch(() => 0);

        const locked = min === target && max === target;
        setLockMessage((current) => ({
          ...current,
          [node.id]: locked
            ? m.lock.locked
            : interpolate(m.lock.notLocked, {
                min: formatNodeValue(min, node.unit),
                max: formatNodeValue(max, node.unit),
              }),
        }));
        setNodes((current) =>
          current.map((n) =>
            n.id === node.id ? { ...n, min, max } : n,
          ),
        );
        trackToolEvent("tool_freq_lock", {
          tool: "frequency-lab",
          kind: node.kind,
          ok: locked,
        });
      } catch (e) {
        setLockMessage((current) => ({
          ...current,
          [node.id]: e instanceof Error ? e.message : String(e),
        }));
      } finally {
        setBusy(null);
      }
    },
    [m.lock],
  );

  /** Put a node's limits back the way they were. */
  const unlock = useCallback(
    async (node: FreqNode) => {
      setError(null);
      setBusy(`unlock:${node.id}`);
      try {
        const client = getAdbClient();
        const original = locks[node.id];
        const minPath = node.minPath;
        const maxPath = node.maxPath;
        if (!minPath || !maxPath) {
          setLockMessage((current) => ({
            ...current,
            [node.id]: m.lock.noLimits,
          }));
          setBusy(null);
          return;
        }
        const min = original?.min ?? node.hardwareMin;
        const max = original?.max ?? node.hardwareMax;

        if (max !== undefined) {
          await client.shellExec(["sh", "-c", `echo ${max} > ${maxPath}`]);
        }
        if (min !== undefined) {
          await client.shellExec(["sh", "-c", `echo ${min} > ${minPath}`]);
        }
        setLockMessage((current) => ({
          ...current,
          [node.id]: m.lock.unlocked,
        }));
        setLocks((current) => {
          const next = { ...current };
          delete next[node.id];
          return next;
        });
        trackToolEvent("tool_freq_unlock", { tool: "frequency-lab" });
      } catch (e) {
        setLockMessage((current) => ({
          ...current,
          [node.id]: e instanceof Error ? e.message : String(e),
        }));
      } finally {
        setBusy(null);
      }
    },
    [locks, m.lock],
  );

  /** Download the samples. */
  const exportData = useCallback(
    (format: "csv" | "json") => {
      const text =
        format === "csv"
          ? buildCsv(samplesRef.current, nodesRef.current)
          : buildJson(samplesRef.current, nodesRef.current);
      const blob = new Blob([text], {
        type: format === "csv" ? "text/csv" : "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `frequencies.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      trackToolEvent("tool_freq_export", { tool: "frequency-lab", format });
    },
    [],
  );

  const connect = useCallback(async () => {
    setError(null);
    setNoDevice(false);
    try {
      await getAdbClient().connect();
      trackToolEvent("tool_connect", { tool: "frequency-lab" });
    } catch (e) {
      if (e instanceof NoDeviceSelectedError) {
        setNoDevice(true);
        return;
      }
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const clusters = useMemo(() => findClusters(nodes), [nodes]);
  const grouped = useMemo(() => {
    const groups = new Map<FreqKind, FreqNode[]>();
    for (const kind of KIND_ORDER) groups.set(kind, []);
    for (const node of nodes) groups.get(node.kind)?.push(node);
    return groups;
  }, [nodes]);

  const coreCount = nodes.filter((n) => n.kind === "cpu").length;

  return (
    <>
      <section className="tk-panel">
        <h2 className="tk-panel-title">{m.overview.heading}</h2>
        <p className="tk-panel-lead">{m.overview.lead}</p>

        {!connected ? (
          <div className="tk-connect">
            <button
              className="tk-btn tk-btn-primary tk-btn-connect"
              onClick={connect}
            >
              {m.overview.connect}
            </button>
            <p className="tk-hint">{m.overview.connectHint}</p>
            {noDevice && (
              <p className="tk-hint tk-hint-warn">{m.overview.connectHint}</p>
            )}
          </div>
        ) : (
          <div className="tk-row tk-editor-actions">
            <button
              className="tk-btn"
              disabled={busy !== null}
              onClick={discover}
            >
              {busy === "discover" ? m.overview.discovering : m.overview.discover}
            </button>
            <button
              className="tk-btn tk-btn-primary"
              disabled={nodes.length === 0}
              onClick={() => setWatching((w) => !w)}
            >
              {watching ? m.overview.stop : m.overview.start}
            </button>
            <RootModeToggle messages={common.root} />
          </div>
        )}

        {nodes.length > 0 && (
          <>
            <div className="tk-facts">
              <div className="tk-fact">
                <span className="tk-fact-label">{m.overview.cores}</span>
                <span className="tk-fact-value">
                  {coreCount} {m.overview.coresUnit}
                </span>
              </div>
              <div className="tk-fact">
                <span className="tk-fact-label">{m.overview.clusters}</span>
                <span className="tk-fact-value">{clusters.length}</span>
              </div>
              <div className="tk-fact">
                <span className="tk-fact-label">{m.overview.nodes}</span>
                <span className="tk-fact-value">{nodes.length}</span>
              </div>
              <div className="tk-fact">
                <span className="tk-fact-label">{m.overview.samples}</span>
                <span className="tk-fact-value">{samples.length}</span>
              </div>
            </div>

            {clusters.length > 0 && (
              <div className="tk-clusters">
                {clusters.map((cluster, index) => (
                  <span className="tk-pill tk-pill-kind" key={index}>
                    {cluster.cores.length} ×{" "}
                    {formatHz(toHz(cluster.max ?? 0, "kHz"))}
                  </span>
                ))}
              </div>
            )}
          </>
        )}
        {error && <p className="tk-error">{error}</p>}
        {discovered && nodes.length === 0 && (
          <p className="tk-hint tk-hint-warn">{m.overview.nothingFound}</p>
        )}
      </section>

      {nodes.length > 0 && (
        <>
          {/* ── The charts ────────────────────────────────────────── */}
          {KIND_ORDER.filter((kind) => (grouped.get(kind) ?? []).length > 0).map(
            (kind) => {
              const group = grouped.get(kind) ?? [];
              return (
                <section className="tk-panel" key={kind}>
                  <h2 className="tk-panel-title">
                    {m.groups[kind]}
                    <span className="tk-count-inline">{group.length}</span>
                  </h2>
                  <FrequencyChartForKind
                    nodes={group}
                    samples={samples}
                    label={m.groups[kind]}
                  />
                </section>
              );
            },
          )}

          {/* ── The controls ──────────────────────────────────────── */}
          {KIND_ORDER.filter((kind) => (grouped.get(kind) ?? []).length > 0).map(
            (kind) => {
              const group = grouped.get(kind) ?? [];
              return (
                <section className="tk-panel" key={`lock-${kind}`}>
                  <h2 className="tk-panel-title">{m.lock.heading}</h2>
                  <p className="tk-panel-lead">{m.lock.lead}</p>
                  <div className="tk-listwindow">
                    <table className="tk-table">
                      <thead>
                        <tr>
                          <th>{m.lock.nodeColumn}</th>
                          <th>{m.lock.nowColumn}</th>
                          <th>{m.lock.rangeColumn}</th>
                          <th>{m.lock.availableColumn}</th>
                          <th>{m.lock.actionColumn}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.map((node) => {
                          const available = node.available ?? [];
                          const target = lockTarget[node.id] ?? "";
                          const message = lockMessage[node.id];
                          const isLocked = locks[node.id] !== undefined;
                          return (
                            <tr key={node.id}>
                              <td>
                                <div className="tk-node-name">{node.label}</div>
                                <div className="tk-node-note">
                                  {node.governor ?? node.source}
                                </div>
                                <div className="tk-node-note">{node.base}</div>
                              </td>
                              <td className="tk-node-now">
                                {formatNodeValue(node.current, node.unit)}
                              </td>
                              <td className="tk-node-range">
                                {formatNodeValue(node.min, node.unit)} →{" "}
                                {formatNodeValue(node.max, node.unit)}
                                {node.hardwareMax !== undefined && (
                                  <span className="tk-node-note">
                                    {interpolate(m.lock.hardware, {
                                      min: formatNodeValue(node.hardwareMin, node.unit),
                                      max: formatNodeValue(node.hardwareMax, node.unit),
                                    })}
                                  </span>
                                )}
                              </td>
                              <td>
                                {available.length > 0 ? (
                                  <select
                                    className="tk-select"
                                    value={target}
                                    onChange={(event) =>
                                      setLockTarget((current) => ({
                                        ...current,
                                        [node.id]: event.target.value,
                                      }))
                                    }
                                  >
                                    <option value="">{m.lock.pick}</option>
                                    {available.map((value) => (
                                      <option key={value} value={value}>
                                        {formatHz(toHz(value, node.unit))}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <span className="tk-node-note">
                                    {m.lock.noList}
                                  </span>
                                )}
                              </td>
                              <td>
                                <div className="tk-node-actions">
                                  <button
                                    className="tk-btn tk-btn-mini tk-btn-primary"
                                    disabled={
                                      busy !== null ||
                                      !target ||
                                      !node.minPath ||
                                      !node.maxPath ||
                                      target === String(node.min)
                                    }
                                    onClick={() =>
                                      void lock(node, Number(target))
                                    }
                                  >
                                    {busy === `lock:${node.id}`
                                      ? m.lock.locking
                                      : m.lock.lock}
                                  </button>
                                  {isLocked && (
                                    <button
                                      className="tk-btn tk-btn-mini"
                                      disabled={busy !== null}
                                      onClick={() => void unlock(node)}
                                    >
                                      {busy === `unlock:${node.id}`
                                        ? m.lock.unlocking
                                        : m.lock.unlock}
                                    </button>
                                  )}
                                </div>
                                {message && (
                                  <div className="tk-node-message">{message}</div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="tk-hint">{m.lock.needsRoot}</p>
                </section>
              );
            },
          )}

          {/* ── The export ────────────────────────────────────────── */}
          <section className="tk-panel">
            <h2 className="tk-panel-title">{m.export.heading}</h2>
            <p className="tk-panel-lead">{m.export.lead}</p>
            <div className="tk-row tk-editor-actions">
              <button
                className="tk-btn"
                disabled={samples.length === 0}
                onClick={() => exportData("csv")}
              >
                {m.export.csv}
              </button>
              <button
                className="tk-btn"
                disabled={samples.length === 0}
                onClick={() => exportData("json")}
              >
                {m.export.json}
              </button>
              <select
                className="tk-select"
                value={intervalMs}
                onChange={(event) => setIntervalMs(Number(event.target.value))}
              >
                <option value={250}>{m.export.fast}</option>
                <option value={1000}>{m.export.normal}</option>
                <option value={2000}>{m.export.slow}</option>
                <option value={5000}>{m.export.slowest}</option>
              </select>
            </div>
            <p className="tk-hint">{m.export.hint}</p>
          </section>
        </>
      )}
    </>
  );
}

/**
 * The chart for one group of nodes.
 *
 * The colours restart for each group, so the CPU cores are the same
 * colours on every chart rather than a continuation of the last.
 */
function FrequencyChartForKind({
  nodes,
  samples,
  label,
}: {
  nodes: FreqNode[];
  samples: FrequencySample[];
  label: string;
}) {
  return (
    <FrequencyChart
      nodes={nodes}
      samples={samples}
      label={label}
      colourFor={(index) => seriesColour(index)}
    />
  );
}
