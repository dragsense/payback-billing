import { useEffect, useMemo, useRef, useState } from "react";

export type RevenueTrendPoint = {
  /** `YYYY-MM-DD` or `YYYY-MM`. */
  period: string;
  total: number;
  paid: number;
};

export type RevenueTrendChartProps = {
  points: RevenueTrendPoint[];
  granularity: "day" | "month";
  locale: string;
  billedLabel: string;
  collectedLabel: string;
  formatValue: (value: number) => string;
  formatAxis: (value: number) => string;
};

const HEIGHT = 260;
const PAD = { top: 12, right: 12, bottom: 28, left: 56 };
const SERIES = [
  { key: "total", color: "var(--viz-billed)" },
  { key: "paid", color: "var(--viz-collected)" },
] as const;

/** A round axis maximum just above `max`, split into four even steps. */
function niceMax(max: number): number {
  if (max <= 0) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 4, 5, 8, 10].find((m) => m * magnitude >= max) ?? 10;
  return step * magnitude;
}

function periodLabel(period: string, locale: string, long = false): string {
  const isDay = period.length === 10;
  const date = new Date(`${isDay ? period : `${period}-01`}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return period;
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    month: "short",
    ...(isDay ? { day: "numeric" } : { year: "2-digit" }),
    ...(long ? { year: "numeric" } : {}),
  }).format(date);
}

/**
 * Billed vs collected over time. Hand-rolled SVG — the client ships no chart
 * library — sized from its container so strokes and text never stretch.
 * Series colours come from the `--viz-*` variables the dashboard root sets.
 */
export function RevenueTrendChart({
  points,
  granularity,
  locale,
  billedLabel,
  collectedLabel,
  formatValue,
  formatAxis,
}: RevenueTrendChartProps) {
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

  const labels = { total: billedLabel, paid: collectedLabel };
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const yMax = useMemo(
    () => niceMax(Math.max(0, ...points.map((p) => Math.max(p.total, p.paid)))),
    [points],
  );
  const x = (i: number) =>
    PAD.left +
    (points.length > 1 ? (i / (points.length - 1)) * plotW : plotW / 2);
  const y = (value: number) => PAD.top + plotH - (value / yMax) * plotH;
  const path = (key: "total" | "paid") =>
    points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p[key])}`).join("");

  // About six x labels, always including both ends.
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));
  const showLabel = (i: number) =>
    i === points.length - 1 ||
    (i % labelEvery === 0 && points.length - 1 - i >= labelEvery / 2);

  const activePoint = active != null ? points[active] : undefined;

  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {SERIES.map((series) => (
          <li key={series.key} className="flex items-center gap-1.5">
            <span
              className="h-0.5 w-4 rounded-full"
              style={{ backgroundColor: series.color }}
            />
            {labels[series.key]}
          </li>
        ))}
      </ul>

      {/* Time runs left to right in every language. */}
      <div ref={wrapRef} dir="ltr" className="relative" style={{ height: HEIGHT }}>
        {width > 0 ? (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={`${billedLabel} / ${collectedLabel}`}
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
                    {formatAxis(value)}
                  </text>
                </g>
              );
            })}

            {points.map((point, i) =>
              showLabel(i) ? (
                <text
                  key={point.period}
                  x={x(i)}
                  y={HEIGHT - 8}
                  textAnchor={
                    points.length === 1
                      ? "middle"
                      : i === 0
                        ? "start"
                        : i === points.length - 1
                          ? "end"
                          : "middle"
                  }
                  className="fill-muted-foreground text-[11px]"
                >
                  {periodLabel(point.period, locale)}
                </text>
              ) : null,
            )}

            {activePoint ? (
              <line
                x1={x(active!)}
                x2={x(active!)}
                y1={PAD.top}
                y2={PAD.top + plotH}
                className="stroke-muted-foreground/50"
              />
            ) : null}

            {SERIES.map((series) => (
              <g key={series.key}>
                {points.length > 1 ? (
                  <path
                    d={path(series.key)}
                    fill="none"
                    stroke={series.color}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                ) : null}
                {points.map((point, i) =>
                  points.length === 1 || i === active ? (
                    <circle
                      key={point.period}
                      cx={x(i)}
                      cy={y(point[series.key])}
                      r={4.5}
                      fill={series.color}
                      className="stroke-card"
                      strokeWidth={2}
                    />
                  ) : null,
                )}
              </g>
            ))}
          </svg>
        ) : null}

        {activePoint ? (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-36 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md"
            style={
              x(active!) > width / 2
                ? { right: width - x(active!) + 12 }
                : { left: x(active!) + 12 }
            }
          >
            <p className="mb-1 font-medium">
              {periodLabel(activePoint.period, locale, granularity === "day")}
            </p>
            {SERIES.map((series) => (
              <p
                key={series.key}
                className="flex items-center justify-between gap-4"
              >
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: series.color }}
                  />
                  {labels[series.key]}
                </span>
                <span className="font-medium tabular-nums">
                  {formatValue(activePoint[series.key])}
                </span>
              </p>
            ))}
          </div>
        ) : null}
      </div>

      {/* The same numbers as a table, for screen readers. */}
      <table className="sr-only">
        <thead>
          <tr>
            <th scope="col" />
            <th scope="col">{billedLabel}</th>
            <th scope="col">{collectedLabel}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.period}>
              <th scope="row">{periodLabel(point.period, locale, true)}</th>
              <td>{formatValue(point.total)}</td>
              <td>{formatValue(point.paid)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
