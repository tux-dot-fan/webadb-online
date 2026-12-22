"use client";

// ── ResourceChart ────────────────────────────────────────────────────────────
//
// Stacked area charts for the System Monitor, modelled on GNOME 47's
// Resources app (GNOME System Monitor): every resource gets its own
// chart, and the CPU chart stacks one coloured band per logical core.
//
// Two details that matter for the look:
//
//   * The curves are monotone-cubic interpolated (Fritsch–Carlson), not
//     straight segments. A plain spline overshoots, so a core that pinned
//     at 80% would draw a peak above 80% — which reads as a bug in a
//     resource meter. Monotone cubic cannot overshoot.
//   * The per-core stack is scaled by the core count, so the top of the
//     stack is the *average* load across the cores (0-100%), exactly like
//     GNOME. Without that, eight cores at 50% would draw a stack 400%
//     tall and the axis would have to run to 800%.

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";

/**
 * GNOME Resources' per-core palette, sampled pixel-for-pixel from the
 * legend swatches in the app's own screenshot (Adwaita hues). Twelve
 * distinct colours that stay apart from each other; the four extra
 * entries cover unusually big machines before the palette cycles.
 */
export const CORE_PALETTE = [
  "#e01b24", // red
  "#ff7800", // orange
  "#f6d32d", // yellow
  "#33d17a", // green
  "#26a269", // dark green
  "#62a0ea", // light blue
  "#1c71d8", // blue
  "#613583", // dark purple
  "#9141ac", // purple
  "#c061cb", // magenta
  "#ffbe6f", // light orange
  "#f9f06b", // light yellow
  "#1a5fb4", // deep blue
  "#c64600", // burnt orange
  "#0997b3", // cyan
  "#7a5c2e", // brown
];

/** Colour for core `i` — cycles once the palette runs out. */
export function coreColor(i: number): string {
  return CORE_PALETTE[i % CORE_PALETTE.length];
}

// ── Geometry helpers ────────────────────────────────────────────────────────

interface Pt {
  x: number;
  y: number;
}

/**
 * Fritsch–Carlson monotone cubic interpolation.
 *
 * Returns the `C …` segments only; the caller supplies the `M` (start)
 * and, for closed areas, the `L` back to the baseline.
 */
function monotoneCurves(pts: Pt[]): string {
  const n = pts.length;
  if (n < 2) return "";
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x || 1e-6;
    slope[i] = (pts[i + 1].y - pts[i].y) / dx[i];
  }
  // Tangents.
  const m: number[] = new Array(n);
  m[0] = slope[0];
  m[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      m[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
    }
  }
  let d = "";
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d +=
      ` C ${fmt(pts[i].x + h)} ${fmt(pts[i].y + m[i] * h)}` +
      ` ${fmt(pts[i + 1].x - h)} ${fmt(pts[i + 1].y - m[i + 1] * h)}` +
      ` ${fmt(pts[i + 1].x)} ${fmt(pts[i + 1].y)}`;
  }
  return d;
}

/** `M x y` + the monotone curves. */
function monotonePath(pts: Pt[]): string {
  if (!pts.length) return "";
  return `M ${fmt(pts[0].x)} ${fmt(pts[0].y)}${monotoneCurves(pts)}`;
}

function fmt(n: number): string {
  return (Math.round(n * 100) / 100).toString();
}

// ── StackedAreaChart ─────────────────────────────────────────────────────────

export interface ChartSeries {
  key: string;
  label: string;
  color: string;
  /** One value per sample, oldest first. */
  values: number[];
}

interface StackedAreaChartProps {
  series: ChartSeries[];
  /** Y-axis maximum, in the same unit as the series values. */
  max: number;
  /**
   * Divide every band by this before stacking. GNOME stacks per-core CPU
   * usage and scales by the core count so the top of the stack is the
   * average load (0-100%) rather than "800%".
   */
  scale?: number;
  height?: number;
  /** Y ticks; defaults to 0/25/50/75/100 % of `max`. */
  ticks?: number[];
  formatTick?: (v: number) => string;
  /** Labels under the x axis, oldest → newest. */
  xLabels?: string[];
  emptyLabel?: string;
  /**
   * The time window the x axis spans, in seconds.
   *
   * With this (and `sampleSec`) the axis is *fixed*: the samples are
   * placed in the rightmost slots of the window, so a chart that has not
   * been running for the whole window yet draws its curve starting
   * where the data actually starts, instead of stretching a short
   * history across the whole width and claiming a time span it does not
   * cover.
   */
  windowSec?: number;
  /** The seconds between two samples. */
  sampleSec?: number;
  /** Seconds between x-axis ticks/grid lines. Defaults to 5 s with windowSec. */
  xTickSec?: number;
  /**
   * Stack the series (the default) or draw them as independent lines.
   *
   * Stacking is right for anything that adds up — per-core CPU load,
   * memory, network. It is wrong for a set of readings of the same
   * quantity: eight cores each at 1.8 GHz would stack to "14 GHz". With
   * `stacked: false` each band is drawn as a stroked line at its own
   * value, with no fill, so the lines stay readable where they cross.
   */
  stacked?: boolean;
}

const Y_LABEL_W = 42;
const X_LABEL_H = 16;

export function StackedAreaChart({
  series,
  max,
  scale = 1,
  height = 150,
  ticks,
  formatTick,
  xLabels,
  emptyLabel = "Collecting data…",
  windowSec,
  sampleSec,
  xTickSec = 5,
  stacked = true,
}: StackedAreaChartProps) {
  const { t } = useI18n();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  /** Sample index under the pointer; drives the guide, dots and tooltip. */
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const rawSamples = series.length
    ? Math.max(...series.map((s) => s.values.length))
    : 0;

  // The x axis is a fixed window of time. The samples sit in the
  // rightmost slots of it, so the curve starts where the data starts
  // rather than being stretched over the whole width.
  const slots =
    windowSec && sampleSec
      ? Math.max(2, Math.round(windowSec / sampleSec))
      : rawSamples;
  const samples = Math.min(rawSamples, slots);
  const used =
    samples < rawSamples
      ? series.map((s) => ({ ...s, values: s.values.slice(-samples) }))
      : series;
  /** The slot the oldest sample sits in; the rest follow to the right. */
  const firstSlot = slots - samples;

  const plotW = Math.max(0, width - Y_LABEL_W);
  const plotH = Math.max(0, height - X_LABEL_H);

  const xAt = (i: number) => {
    if (samples <= 1) return plotW;
    return ((firstSlot + i) / (slots - 1)) * plotW;
  };
  const yAt = (v: number) => plotH - (Math.max(0, Math.min(max, v)) / max) * plotH;

  // X-axis ticks are anchored to the fixed window: one line every xTickSec,
  // from the oldest edge to "now". Labels thin out when the plot is narrow,
  // but the grid lines themselves stay at the requested interval.
  const xTicks: { x: number; agoSec: number; index: number }[] = [];
  if (windowSec && xTickSec > 0) {
    const steps = Math.max(1, Math.round(windowSec / xTickSec));
    for (let k = 0; k <= steps; k++) {
      const frac = k / steps;
      xTicks.push({
        x: frac * plotW,
        agoSec: (1 - frac) * windowSec,
        index: k,
      });
    }
  }
  const xLabelStride =
    xTicks.length > 0 && plotW / xTicks.length < 22
      ? plotW / xTicks.length < 11
        ? 4
        : 2
      : 1;

  const hover =
    hoverIndex !== null && hoverIndex >= 0 && hoverIndex < samples
      ? hoverIndex
      : null;

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const wrap = wrapRef.current;
    if (!wrap || samples === 0 || plotW <= 0) return;
    const rect = wrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < 0 || x > plotW) {
      setHoverIndex(null);
      return;
    }
    // Invert xAt(): sample i sits at (firstSlot + i) / (slots - 1).
    const slotPos =
      (x / plotW) * Math.max(1, slots - 1) - firstSlot;
    if (slotPos < -0.5 || slotPos > samples - 1 + 0.5) {
      setHoverIndex(null);
      return;
    }
    setHoverIndex(Math.max(0, Math.min(samples - 1, Math.round(slotPos))));
  }

  // Cumulative stack: cum[k][i] is the top edge of series k at sample i.
  // Non-stacked, each entry is simply that series' own value.
  const cum: number[][] = [];
  const running = new Array<number>(samples).fill(0);
  for (const s of used) {
    const top = new Array<number>(samples);
    for (let i = 0; i < samples; i++) {
      if (stacked) {
        running[i] += (s.values[i] ?? 0) / scale;
        top[i] = running[i];
      } else {
        top[i] = (s.values[i] ?? 0) / scale;
      }
    }
    cum.push(top);
  }

  const baseline: Pt[] = Array.from({ length: samples }, (_, i) => ({
    x: xAt(i),
    y: plotH,
  }));

  const tickValues = ticks ?? [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const fmtTick = formatTick ?? ((v: number) => `${Math.round(v)}%`);

  return (
    <div
      className="rc-wrap"
      ref={wrapRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setHoverIndex(null)}
    >
      {width > 0 && (
        <svg
          className="rc-svg"
          width={width}
          height={height}
          role="img"
          aria-label={`${(stacked ? t("Stacked area") : t("Line"))} chart, ${used.length} series`}
        >
          {/* Gridlines + y labels (GNOME puts the scale on the right). */}
          {tickValues.map((t) => (
            <g key={t}>
              <line
                className="rc-grid"
                x1={0}
                x2={plotW}
                y1={yAt(t)}
                y2={yAt(t)}
              />
              <text className="rc-ylabel" x={plotW + 6} y={yAt(t) + 3.5}>
                {fmtTick(t)}
              </text>
            </g>
          ))}

          {/* Vertical x grid at every xTickSec; labels are drawn below. */}
          {xTicks.map((tk) => (
            <g key={`xgrid-${tk.index}`}>
              <line
                className="rc-xgrid"
                x1={tk.x}
                x2={tk.x}
                y1={0}
                y2={plotH}
              />
              <line
                className="rc-xtick"
                x1={tk.x}
                x2={tk.x}
                y1={plotH}
                y2={plotH + 3}
              />
            </g>
          ))}

          {/* Plot frame */}
          <rect
            className="rc-frame"
            x={0.5}
            y={0.5}
            width={Math.max(0, plotW - 1)}
            height={Math.max(0, plotH - 1)}
          />

          {/* Bands, bottom-most first so the stack reads in legend order. */}
          {used.map((s, k) => {
            if (samples === 0) return null;
            const topPts: Pt[] = Array.from({ length: samples }, (_, i) => ({
              x: xAt(i),
              y: yAt(cum[k][i]),
            }));
            const bottomPts: Pt[] =
              k === 0
                ? baseline
                : Array.from({ length: samples }, (_, i) => ({
                    x: xAt(i),
                    y: yAt(cum[k - 1][i]),
                  }));
            const reversed = [...bottomPts].reverse();
            const area =
              `${monotonePath(topPts)} L ${fmt(reversed[0].x)} ${fmt(reversed[0].y)}` +
              `${monotoneCurves(reversed)} Z`;
            // Independent lines get no fill: a filled area per series
            // would hide the ones drawn before it.
            if (!stacked) {
              return (
                <path
                  key={s.key}
                  className="rc-line"
                  d={monotonePath(topPts)}
                  stroke={s.color}
                />
              );
            }
            return (
              <g key={s.key}>
                <path className="rc-area" d={area} fill={s.color} />
                <path className="rc-line" d={monotonePath(topPts)} stroke={s.color} />
              </g>
            );
          })}

          {/* Hover guide + dots at the nearest real sample. */}
          {hover !== null && (
            <g className="rc-hover-layer" pointerEvents="none">
              <line
                className="rc-hover-line"
                x1={xAt(hover)}
                x2={xAt(hover)}
                y1={0}
                y2={plotH}
              />
              {used.map((s, k) => (
                <circle
                  key={`hover-dot-${s.key}`}
                  className="rc-hover-dot"
                  cx={xAt(hover)}
                  cy={yAt(cum[k][hover])}
                  r={3.2}
                  fill={s.color}
                />
              ))}
            </g>
          )}

          {/* X labels — generated from the fixed window at xTickSec, with
              compact labels so every tick fits when there is room. */}
          {xTicks.length > 0
            ? xTicks.map((tk) => {
                const isLast = tk.index === xTicks.length - 1;
                if (tk.index % xLabelStride !== 0 && !isLast) return null;
                const anchor =
                  tk.index === 0 ? "start" : isLast ? "end" : "middle";
                return (
                  <text
                    key={`xlabel-${tk.index}`}
                    className="rc-xlabel"
                    style={{ textAnchor: anchor }}
                    x={tk.x}
                    y={height - 4}
                  >
                    {tk.agoSec <= 0 ? t("now") : `-${Math.round(tk.agoSec)}s`}
                  </text>
                );
              })
            : xLabels?.map((label, i) => {
                const last = xLabels.length - 1;
                const anchor =
                  i === 0 ? "start" : i === last ? "end" : "middle";
                return (
                  <text
                    key={label + i}
                    className="rc-xlabel"
                    style={{ textAnchor: anchor }}
                    x={(i / (last || 1)) * plotW}
                    y={height - 4}
                  >
                    {label}
                  </text>
                );
              })}
        </svg>
      )}
      {hover !== null && width > 0 && (
        <div
          className={"rc-tooltip" + (used.length > 6 ? " is-many" : "")}
          style={{
            left: Math.min(
              Math.max(xAt(hover) + 10, 6),
              Math.max(6, width - (used.length > 6 ? 250 : 190)),
            ),
            top: 8,
          }}
          role="status"
        >
          <div className="rc-tooltip-head">
            {sampleSec
              ? hover === samples - 1
                ? t("now")
                : t("{0}s ago", { 0: Math.round((samples - 1 - hover) * sampleSec) })
              : t("Sample {0}", { 0: hover + 1 })}
          </div>
          <div className="rc-tooltip-rows">
            {used.map((s) => (
              <div className="rc-tooltip-row" key={s.key}>
                <span
                  className="rc-swatch"
                  style={{ background: s.color, borderColor: s.color }}
                />
                <span className="rc-tooltip-name">{s.label}</span>
                <span className="rc-tooltip-val">
                  {fmtTick(s.values[hover] ?? 0)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      {samples === 0 && <div className="rc-empty muted">{emptyLabel}</div>}
    </div>
  );
}

// ── ChartLegend ──────────────────────────────────────────────────────────────

export interface LegendItem {
  label: string;
  color: string;
  value: string;
  /** Highlighted — this is the core the chart is zoomed into. */
  active?: boolean;
  /** Hidden — the series is switched off in the chart. */
  hidden?: boolean;
}

interface ChartLegendProps {
  items: LegendItem[];
  /**
   * When given, the legend becomes clickable and calls back with the
   * index of the clicked entry. GNOME lets you click a processor in the
   * legend to look at that core on its own.
   */
  onSelect?: (index: number) => void;
  /**
   * When given, each legend entry is a switch for its own series:
   * clicking hides the series and clicking again brings it back. Hidden
   * entries stay in the legend (dimmed) so they can be turned back on.
   */
  onToggle?: (index: number) => void;
}

/**
 * GNOME's legend: a coloured swatch, the name, and the current value,
 * laid out column-first (CPU1, CPU2, CPU3 down the first column).
 */
export function ChartLegend({ items, onSelect, onToggle }: ChartLegendProps) {
  const { t } = useI18n();
  if (!items.length) return null;
  const cols = Math.min(4, items.length);
  const rows = Math.ceil(items.length / cols);
  return (
    <div
      className="rc-legend"
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, auto)`,
      }}
    >
      {items.map((it, i) => (
        <button
          type="button"
          className={`rc-legend-item${it.active ? " is-active" : ""}${
            it.hidden ? " is-hidden" : ""
          }`}
          key={it.label}
          onClick={
            onToggle
              ? () => onToggle(i)
              : onSelect
                ? () => onSelect(i)
                : undefined
          }
          disabled={!onToggle && !onSelect}
          aria-pressed={onToggle ? !it.hidden : undefined}
          title={
            onToggle
              ? it.hidden
                ? t("Show {0}", { 0: it.label })
                : t("Hide {0}", { 0: it.label })
              : onSelect
                ? `Show only ${it.label}`
                : undefined
          }
        >
          <span
            className="rc-swatch"
            style={{
              background: it.hidden ? "transparent" : it.color,
              borderColor: it.color,
            }}
          />
          <span className="rc-legend-label">{it.label}</span>
          <span className="rc-legend-value">{it.value}</span>
        </button>
      ))}
    </div>
  );
}
