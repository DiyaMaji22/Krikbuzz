import { motion, useReducedMotion } from "framer-motion";
import { MOMENTUM_SLOTS } from "../lib/utils";
import type { MomentumPoint, OutcomeKind } from "../types";

export interface MomentumChartProps {
  points: MomentumPoint[];
}

const BAR_WIDTH = 7;
const GAP = 3;
const VIEWBOX_WIDTH = MOMENTUM_SLOTS * (BAR_WIDTH + GAP);
const START_X = 1.5;
const BASELINE_Y = 48;

const FILL_BY_KIND: Record<OutcomeKind, string> = {
  wicket: "var(--t-wicket)",
  six: "var(--t-six)",
  four: "var(--t-four)",
  extra: "var(--t-extra)",
  run: "var(--t-run)",
  dot: "var(--t-dot)",
};

const LABEL_BY_KIND: Record<OutcomeKind, string> = {
  wicket: "Wicket",
  six: "Six",
  four: "Four",
  extra: "Extra",
  run: "Run",
  dot: "Dot ball",
};

function barHeightFor(point: MomentumPoint): number {
  if (point.kind === "wicket") return 40;
  if (point.kind === "dot") return 6;
  if (point.kind === "six") return 42;
  if (point.kind === "four") return 32;
  if (point.kind === "extra") return Math.max(12, Math.min(40, 10 + point.runs * 5));
  return Math.max(11, Math.min(36, 9 + point.runs * 5));
}

export function MomentumChart({ points }: MomentumChartProps) {
  const reducedMotion = useReducedMotion();
  const visible = points.slice(-MOMENTUM_SLOTS);
  const totalRuns = visible.reduce((sum, p) => sum + p.runs, 0);
  const totalWickets = visible.reduce(
    (sum, p) => sum + (p.kind === "wicket" ? 1 : 0),
    0,
  );

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-dim">
          Momentum
        </span>
        {visible.length > 0 ? (
          <span className="text-[11px] font-medium text-ink-muted tabular">
            Last {visible.length} · {totalRuns}r
            {totalWickets > 0 ? ` · ${totalWickets}w` : ""}
          </span>
        ) : (
          <span className="text-[11px] font-medium text-ink-dim">
            Last {MOMENTUM_SLOTS} balls
          </span>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="flex h-[52px] items-center justify-center rounded-lg border border-dashed border-line bg-surface/30 px-3 text-center text-[11px] text-ink-dim">
          Momentum bars appear as deliveries land
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${VIEWBOX_WIDTH} 52`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Scoring momentum across last ${visible.length} deliveries: ${totalRuns} run${totalRuns === 1 ? "" : "s"} and ${totalWickets} wicket${totalWickets === 1 ? "" : "s"}`}
          className="h-[52px] w-full overflow-visible"
        >
          {/* Subtle telemetry guide lines */}
          <line
            x1="0"
            x2={VIEWBOX_WIDTH}
            y1="8"
            y2="8"
            stroke="var(--t-line)"
            strokeWidth="0.75"
            strokeDasharray="2 3"
          />
          <line
            x1="0"
            x2={VIEWBOX_WIDTH}
            y1="28"
            y2="28"
            stroke="var(--t-line)"
            strokeWidth="0.75"
            strokeDasharray="2 3"
          />
          <line
            x1="0"
            x2={VIEWBOX_WIDTH}
            y1={BASELINE_Y}
            y2={BASELINE_Y}
            stroke="var(--t-line-strong)"
            strokeWidth="1"
          />

          {/* Subtle unfilled slot ticks */}
          {Array.from({ length: MOMENTUM_SLOTS }).map((_, slotIdx) => {
            if (slotIdx < visible.length) return null;
            const x = START_X + slotIdx * (BAR_WIDTH + GAP);
            return (
              <rect
                key={`slot-${slotIdx}`}
                x={x}
                y={BASELINE_Y - 3}
                width={BAR_WIDTH}
                height={2}
                rx={1}
                fill="var(--t-line)"
                aria-hidden="true"
              />
            );
          })}

          {/* Delivery bars springing up from baseline */}
          {visible.map((point, index) => {
            const x = START_X + index * (BAR_WIDTH + GAP);
            const height = barHeightFor(point);
            const y = BASELINE_Y - height;
            const fill = FILL_BY_KIND[point.kind];

            return (
              <g key={point.seq}>
                <title>
                  {`${LABEL_BY_KIND[point.kind]} (${point.runs} run${point.runs === 1 ? "" : "s"})`}
                </title>
                <motion.rect
                  x={x}
                  y={y}
                  width={BAR_WIDTH}
                  height={height}
                  rx={2.5}
                  fill={fill}
                  initial={reducedMotion ? false : { scaleY: 0, opacity: 0.4 }}
                  animate={{ scaleY: 1, opacity: 1 }}
                  transition={{
                    type: "spring",
                    stiffness: 340,
                    damping: 22,
                    delay: reducedMotion ? 0 : Math.min(index * 0.012, 0.18),
                  }}
                  style={{
                    transformBox: "fill-box",
                    transformOrigin: "50% 100%",
                  }}
                />
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
