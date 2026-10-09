import { useEffect, useRef, useState } from "react";

export type AreaChartPoint = {
  key: string;
  /** Short label for the x axis. */
  label: string;
  /** Full label for the tooltip. */
  title: string;
  /** The plotted value (a running total). */
  value: number;
  /** What this period added to it. */
  added: number;
};

const HEIGHT = 200;
const PAD = { top: 12, right: 12, bottom: 26, left: 32 };

/** A round axis maximum at or above `max`, divisible into four whole steps. */
function niceMax(max: number): number {
  if (max <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 4, 8, 10].find((m) => m * magnitude >= max) ?? 10;
  return step * magnitude;
}

/**
 * A running total over time: one line with a soft fill beneath it, a value
 * axis, and a crosshair with a tooltip for the hovered period. Hand-rolled SVG
 * sized from its container; the colour is the dashboard's `--viz-billed`.
 */
export function AreaChart({
  points,
  totalLabel,
  addedLabel,
}: {
  points: AreaChartPoint[];
  /** Tooltip label for the running total. */
  totalLabel: string;
  /** Tooltip label for what the period added. */
  addedLabel: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const yMax = niceMax(Math.max(0, ...points.map((p) => p.value)));
  const x = (i: number) =>
    PAD.left +
    (points.length > 1 ? (i / (points.length - 1)) * plotW : plotW / 2);
  const y = (value: number) => PAD.top + plotH - (value / yMax) * plotH;
  const line = points
    .map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`)
    .join("");
  const baseline = PAD.top + plotH;
  const area =
    points.length > 1
      ? `${line}L${x(points.length - 1)},${baseline}L${x(0)},${baseline}Z`
      : "";
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));
  const activePoint = active != null ? points[active] : undefined;

  return (
    // Time runs left to right in every language.
    <div ref={wrapRef} dir="ltr" className="relative" style={{ height: HEIGHT }}>
      {width > 0 ? (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={totalLabel}
          className="block touch-none"
          onPointerMove={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const ratio =
              plotW > 0 ? (event.clientX - rect.left - PAD.left) / plotW : 0;
            const index = Math.round(ratio * (points.length - 1));
            setActive(Math.min(points.length - 1, Math.max(0, index)));
          }}
          onPointerLeave={() => setActive(null)}
        >
          {[0, 1, 2, 3, 4].map((step) => {
            const value = (yMax / 4) * step;
            return (
              <g key={step}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y(value)}
                  y2={y(value)}
                  className="stroke-border"
                  strokeDasharray={step === 0 ? undefined : "3 4"}
                />
                <text
                  x={PAD.left - 8}
                  y={y(value)}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-muted-foreground text-[11px]"
                >
                  {value}
                </text>
              </g>
            );
          })}

          {points.map((point, i) =>
            i % labelEvery === 0 ? (
              <text
                key={point.key}
                x={x(i)}
                y={HEIGHT - 8}
                textAnchor={i === 0 && points.length > 1 ? "start" : "middle"}
                className="fill-muted-foreground text-[11px]"
              >
                {point.label}
              </text>
            ) : null,
          )}

          {area ? (
            <path d={area} fill="var(--viz-billed)" opacity={0.12} />
          ) : null}
          {points.length > 1 ? (
            <path
              d={line}
              fill="none"
              stroke="var(--viz-billed)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ) : null}

          {activePoint && active != null ? (
            <line
              x1={x(active)}
              x2={x(active)}
              y1={PAD.top}
              y2={baseline}
              className="stroke-muted-foreground/50"
            />
          ) : null}
          {points.map((point, i) =>
            points.length === 1 || i === active ? (
              <circle
                key={point.key}
                cx={x(i)}
                cy={y(point.value)}
                r={4.5}
                fill="var(--viz-billed)"
                className="stroke-card"
                strokeWidth={2}
              />
            ) : null,
          )}
        </svg>
      ) : null}

      {activePoint && active != null ? (
        <div
          className="pointer-events-none absolute top-2 z-10 min-w-36 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md"
          style={
            x(active) > width / 2
              ? { right: width - x(active) + 12 }
              : { left: x(active) + 12 }
          }
        >
          <p className="mb-1 font-medium">{activePoint.title}</p>
          <p className="flex items-center justify-between gap-4">
            <span className="text-muted-foreground">{addedLabel}</span>
            <span className="font-medium tabular-nums">
              +{activePoint.added}
            </span>
          </p>
          <p className="flex items-center justify-between gap-4">
            <span className="text-muted-foreground">{totalLabel}</span>
            <span className="font-medium tabular-nums">
              {activePoint.value}
            </span>
          </p>
        </div>
      ) : null}
    </div>
  );
}
