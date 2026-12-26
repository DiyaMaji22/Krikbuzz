import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Radio, Sparkles, TrendingUp } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { cn } from "../lib/utils";
import type { MomentumPoint, Score } from "../types";

export interface MatchValueCardProps {
  score: Score | null;
  overRuns: number;
  momentum: MomentumPoint[];
  onAskClick: () => void;
}

type RangeKey = "6B" | "12B" | "ALL";

const RANGE_OPTIONS: readonly { key: RangeKey; count: number | null }[] = [
  { key: "6B", count: 6 },
  { key: "12B", count: 12 },
  { key: "ALL", count: null },
];

interface ChartGeometry {
  linePath: string;
  areaPath: string;
  endX: number;
  endY: number;
  windowRuns: number;
  pointCount: number;
}

function buildCurve(points: readonly MomentumPoint[]): ChartGeometry {
  const width = 260;
  const height = 84;
  const padX = 8;
  const padTop = 12;
  const padBottom = 10;
  const usableW = width - padX * 2;
  const usableH = height - padTop - padBottom;
  const baseY = height - padBottom;

  if (points.length === 0) {
    const linePath = `M ${padX} ${baseY} L ${width - padX} ${baseY}`;
    return {
      linePath,
      areaPath: `${linePath} L ${width - padX} ${baseY} L ${padX} ${baseY} Z`,
      endX: width - padX,
      endY: baseY,
      windowRuns: 0,
      pointCount: 0,
    };
  }

  let running = 0;
  const values: number[] = [0];
  for (const pt of points) {
    running += Math.max(0, pt.runs);
    values.push(running);
  }

  const maxVal = Math.max(4, running);
  const coords = values.map((val, idx) => {
    const ratioX = values.length > 1 ? idx / (values.length - 1) : 1;
    const x = padX + ratioX * usableW;
    const y = baseY - (val / maxVal) * usableH;
    return { x, y };
  });

  const first = coords[0] ?? { x: padX, y: baseY };
  const last = coords[coords.length - 1] ?? { x: width - padX, y: baseY };

  // Smooth monotone horizontal-tangent cubic segments (never overshoots baseline)
  let linePath = `M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i += 1) {
    const prev = coords[i - 1];
    const curr = coords[i];
    if (!prev || !curr) continue;
    const cx = (prev.x + curr.x) / 2;
    linePath += ` C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }

  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${baseY.toFixed(1)} L ${first.x.toFixed(1)} ${baseY.toFixed(1)} Z`;

  return {
    linePath,
    areaPath,
    endX: last.x,
    endY: last.y,
    windowRuns: running,
    pointCount: points.length,
  };
}

export function MatchValueCard({
  score,
  overRuns,
  momentum,
  onAskClick,
}: MatchValueCardProps) {
  const reducedMotion = useReducedMotion();
  const [range, setRange] = useState<RangeKey>("ALL");
  const uid = useId().replace(/:/g, "");
  const areaGradId = `mvc-area-${uid}`;
  const lineGradId = `mvc-line-${uid}`;

  const slicedPoints = useMemo(() => {
    const opt = RANGE_OPTIONS.find((item) => item.key === range);
    if (!opt || opt.count === null) return momentum;
    return momentum.slice(-opt.count);
  }, [momentum, range]);

  const curve = useMemo(() => buildCurve(slicedPoints), [slicedPoints]);

  const crr = score ? score.runRate.toFixed(2) : "0.00";

  return (
    <div className="flex h-full min-w-0 flex-col gap-3.5">
      {/* Top card: Current Score + cumulative run curve */}
      <section
        aria-label="Current score trend"
        className="relative flex flex-1 flex-col justify-between overflow-hidden rounded-3xl border border-line bg-surface/85 p-5 shadow-card backdrop-blur-xl"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-36 w-36 rounded-full bg-focus/10 blur-3xl"
        />

        <div className="relative z-10">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-dim">
              Current score
            </span>
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface-inset/80 text-focus-text"
            >
              <Radio className="h-3.5 w-3.5" />
            </span>
          </div>

          <div className="mt-2.5 flex flex-col gap-1.5">
            <div className="text-[2.15rem] font-black leading-none tracking-[-0.04em] text-ink tabular">
              {score ? `${score.runs}/${score.wickets}` : "—/—"}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-focus-text tabular">
              <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                +{overRuns} run{overRuns === 1 ? "" : "s"} ov
              </span>
              <span aria-hidden="true" className="text-ink-dim">
                ·
              </span>
              <span>{crr} CRR</span>
            </div>
          </div>
        </div>

        {/* SVG cumulative runs area curve */}
        <div className="relative z-10 mt-4">
          <svg
            viewBox="0 0 260 84"
            role="img"
            aria-label={
              curve.pointCount > 0
                ? `Cumulative run curve: ${curve.windowRuns} runs across last ${curve.pointCount} deliveries`
                : "No delivery trend data yet"
            }
            className="h-[88px] w-full overflow-visible"
          >
            <defs>
              <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--t-focus)"
                  stopOpacity="0.28"
                />
                <stop
                  offset="100%"
                  stopColor="var(--t-focus)"
                  stopOpacity="0"
                />
              </linearGradient>
              <linearGradient id={lineGradId} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="var(--t-brand)" />
                <stop offset="100%" stopColor="var(--t-focus)" />
              </linearGradient>
            </defs>

            {/* Hairline grid guides */}
            <line
              x1="8"
              y1="26"
              x2="252"
              y2="26"
              stroke="var(--t-line)"
              strokeDasharray="3 4"
            />
            <line
              x1="8"
              y1="50"
              x2="252"
              y2="50"
              stroke="var(--t-line)"
              strokeDasharray="3 4"
            />
            <line
              x1="8"
              y1="74"
              x2="252"
              y2="74"
              stroke="var(--t-line)"
              strokeWidth="1"
            />

            {curve.pointCount > 0 && (
              <>
                <path d={curve.areaPath} fill={`url(#${areaGradId})`} />
                <path
                  d={curve.linePath}
                  fill="none"
                  stroke={`url(#${lineGradId})`}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={curve.endX}
                  cy={curve.endY}
                  r="8"
                  fill="var(--t-focus)"
                  opacity="0.2"
                />
                <circle
                  cx={curve.endX}
                  cy={curve.endY}
                  r="3.8"
                  fill="var(--t-focus)"
                  stroke="var(--t-surface-strong)"
                  strokeWidth="1.8"
                />
              </>
            )}
          </svg>

          {curve.pointCount === 0 && (
            <p className="pointer-events-none -mt-12 mb-6 text-center text-[11px] font-medium text-ink-dim">
              Awaiting deliveries
            </p>
          )}

          {/* Timeframe pills + window total */}
          <div className="mt-2 flex items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Chart delivery range"
              className="inline-flex items-center gap-0.5 rounded-full border border-line bg-surface-inset/80 p-0.5"
            >
              {RANGE_OPTIONS.map((opt) => {
                const active = range === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRange(opt.key)}
                    className={cn(
                      "relative rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[0.08em] transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                      active ? "text-ink" : "text-ink-dim hover:text-ink-muted",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="score-chart-range"
                        aria-hidden="true"
                        transition={
                          reducedMotion
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 460, damping: 32 }
                        }
                        className="absolute inset-0 rounded-full border border-line-strong bg-surface-strong"
                      />
                    )}
                    <span className="relative z-10">{opt.key}</span>
                  </button>
                );
              })}
            </div>

            {curve.pointCount > 0 && (
              <span className="text-[10px] font-semibold text-ink-dim tabular">
                +{curve.windowRuns} in {curve.pointCount}b
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Bottom card: AI Match Oracle */}
      <motion.button
        type="button"
        onClick={onAskClick}
        whileHover={reducedMotion ? undefined : { y: -2 }}
        whileTap={reducedMotion ? undefined : { scale: 0.985 }}
        transition={{ type: "spring", stiffness: 420, damping: 30 }}
        className={cn(
          "group relative flex min-h-[138px] items-center justify-between gap-3 overflow-hidden rounded-3xl border border-line bg-surface/85 p-5 text-left shadow-card backdrop-blur-xl transition-colors",
          "hover:border-line-strong hover:bg-surface-strong/90",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
        )}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 -right-10 h-36 w-36 rounded-full bg-brand/12 blur-2xl"
        />

        {/* Subtle orbital SVG rings */}
        <svg
          viewBox="0 0 120 120"
          aria-hidden="true"
          className="pointer-events-none absolute -right-5 top-1/2 h-32 w-32 -translate-y-1/2 opacity-80"
        >
          <g
            className={cn(
              "origin-center",
              !reducedMotion && "animate-[spin_22s_linear_infinite]",
            )}
            style={{ transformOrigin: "60px 60px" }}
          >
            <circle
              cx="60"
              cy="60"
              r="48"
              fill="none"
              stroke="var(--t-brand)"
              strokeOpacity="0.24"
              strokeWidth="1"
              strokeDasharray="6 10"
            />
            <circle cx="60" cy="12" r="2.6" fill="var(--t-focus)" />
          </g>
          <g
            className={cn(
              "origin-center",
              !reducedMotion && "animate-[spin_16s_linear_infinite_reverse]",
            )}
            style={{ transformOrigin: "60px 60px" }}
          >
            <circle
              cx="60"
              cy="60"
              r="34"
              fill="none"
              stroke="var(--t-focus)"
              strokeOpacity="0.28"
              strokeWidth="1"
            />
            <circle cx="94" cy="60" r="2.2" fill="var(--t-brand)" />
          </g>
          <circle
            cx="60"
            cy="60"
            r="20"
            fill="var(--t-brand-soft)"
            stroke="var(--t-line-strong)"
            strokeWidth="1"
          />
        </svg>

        <div className="relative z-10 flex min-w-0 flex-1 flex-col justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink">
                AI Match Oracle
              </span>
              <span className="rounded-full border border-focus/35 bg-focus-soft px-2 py-0.5 text-[9px] font-extrabold tracking-[0.14em] text-focus-text">
                SQL
              </span>
            </div>
            <p className="mt-1.5 max-w-[19ch] text-xs leading-relaxed text-ink-muted">
              Grounded answers from live ball data.
            </p>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-semibold text-ink-muted transition-colors group-hover:text-ink">
            <Sparkles
              className="h-3.5 w-3.5 text-focus-text"
              aria-hidden="true"
            />
            <span>Ask oracle</span>
          </div>
        </div>

        <span
          aria-hidden="true"
          className="relative z-10 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface-strong/95 text-ink shadow-card transition-all group-hover:translate-x-0.5 group-hover:border-focus/50 group-hover:text-focus-text"
        >
          <ArrowRight className="h-4 w-4" />
        </span>
      </motion.button>
    </div>
  );
}
