"use client";

/**
 * The frequency chart.
 *
 * A hand-drawn SVG rather than a charting library: the chart has to
 * show a few dozen series updating every second, and a library would
 * be a great deal of bundle for a line chart. The whole thing is
 * four `polyline`s and a set of gridlines.
 *
 * The scale
 * ---------
 * Every series in a chart shares one vertical axis, and the axis is
 * in hertz — so a CPU at 2.4 GHz and a GPU at 612 MHz can be on the
 * same chart without one of them being wrong by a thousand. The
 * charts are grouped by kind anyway, so in practice a chart holds
 * the CPU cores, or the GPU, or the memory controller.
 */

import { useMemo } from "react";

import { chartScale, formatHz, toHz, type FreqNode } from "@/lib/tools/freq";

export interface FrequencyChartProps {
  /** The nodes in this chart. */
  nodes: FreqNode[];
  /** The samples, oldest first. */
  samples: { time: number; values: Record<string, number> }[];
  /** The height of the chart in pixels. */
  height?: number;
  /** The label for the accessible name. */
  label: string;
  /** The colour each series gets. */
  colourFor?: (index: number, node: FreqNode) => string;
}

/** The palette, in order. */
const PALETTE = [
  "#5b9dff",
  "#4ade9b",
  "#fbb85c",
  "#ff7a70",
  "#b48ef0",
  "#48c9d8",
  "#f58ec2",
  "#9ece6a",
];

/** The colour for the nth series. */
export function seriesColour(index: number): string {
  return PALETTE[index % PALETTE.length];
}

/**
 * The chart.
 *
 * The path is built by hand rather than by a library so that the
 * drawing matches the macOS look of the rest of the section: thin
 * lines, a soft grid, no chart junk.
 */
export function FrequencyChart({
  nodes,
  samples,
  height = 200,
  label,
  colourFor = seriesColour,
}: FrequencyChartProps) {
  // The viewBox is fixed and the SVG scales to its container, so the
  // chart is sharp on any screen without a resize observer.
  const width = 900;
  const padding = { top: 14, right: 14, bottom: 24, left: 58 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  const series = useMemo(
    () =>
      nodes.map((node, index) => {
        const points: { x: number; y: number; value: number }[] = [];
        let max = 0;
        for (const sample of samples) {
          const raw = sample.values[node.id];
          if (raw === undefined) continue;
          const hz = toHz(raw, node.unit);
          if (hz > max) max = hz;
          points.push({ x: 0, y: 0, value: hz });
        }
        return { node, index, points, max };
      }),
    [nodes, samples],
  );

  if (samples.length === 0 || series.length === 0) {
    return (
      <div className="tk-chart is-empty" style={{ height }}>
        <span>—</span>
      </div>
    );
  }

  // The vertical scale, shared with the tests.
  const { low, high } = chartScale(
    series.flatMap((s) => s.points.map((p) => p.value)),
  );

  const xAt = (index: number): number =>
    padding.left +
    (samples.length === 1 ? plotWidth / 2 : (index / (samples.length - 1)) * plotWidth);
  const yAt = (value: number): number =>
    padding.top +
    plotHeight -
    ((value - low) / (high - low || 1)) * plotHeight;

  // Four gridlines.
  const gridlines = [0, 1, 2, 3].map((i) => {
    const value = low + ((high - low) * i) / 3;
    return { y: yAt(value), label: formatHz(value) };
  });

  return (
    <figure className="tk-chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={label}
        preserveAspectRatio="none"
        className="tk-chart-svg"
      >
        {gridlines.map((line) => (
          <g key={line.y}>
            <line
              x1={padding.left}
              x2={width - padding.right}
              y1={line.y}
              y2={line.y}
              className="tk-chart-grid"
            />
            <text
              x={padding.left - 8}
              y={line.y + 3.5}
              className="tk-chart-axis-label"
              textAnchor="end"
            >
              {line.label}
            </text>
          </g>
        ))}

        {series.map((s) => {
          if (s.points.length === 0) return null;
          const path = s.points
            .map(
              (point, index) =>
                `${index === 0 ? "M" : "L"}${xAt(index).toFixed(1)},${yAt(point.value).toFixed(1)}`,
            )
            .join(" ");
          const last = s.points[s.points.length - 1];
          return (
            <g key={s.node.id}>
              <path
                d={path}
                fill="none"
                stroke={colourFor(s.index, s.node)}
                strokeWidth={1.6}
                strokeLinejoin="round"
                strokeLinecap="round"
                className="tk-chart-line"
              />
              <circle
                cx={xAt(s.points.length - 1)}
                cy={yAt(last.value)}
                r={2.6}
                fill={colourFor(s.index, s.node)}
              />
            </g>
          );
        })}
      </svg>

      <figcaption className="tk-chart-legend">
        {series.map((s) => {
          const last = s.points[s.points.length - 1];
          return (
            <span className="tk-chart-key" key={s.node.id}>
              <span
                className="tk-chart-swatch"
                style={{ background: colourFor(s.index, s.node) }}
                aria-hidden="true"
              />
              {s.node.label}
              <span className="tk-chart-now">
                {last ? formatHz(last.value) : "—"}
              </span>
            </span>
          );
        })}
      </figcaption>
    </figure>
  );
}
