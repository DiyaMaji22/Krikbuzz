import { Gauge, Target, TrendingUp, Trophy } from "lucide-react";
import type { ReactNode } from "react";
import {
  TOTAL_INNINGS_BALLS,
  cn,
  legalBallsFromOvers,
  outcomeChipClass,
  outcomeOf,
} from "../lib/utils";
import type {
  BallMessage,
  FeedEntry,
  LeaderboardEntry,
  MomentumPoint,
  Over,
  Score,
} from "../types";

export interface OrbitRightPanelsProps {
  score: Score | null;
  overRuns: number;
  nextOver: Over | null;
  momentum: MomentumPoint[];
  leaderboard: LeaderboardEntry[];
  feed: FeedEntry[];
  onViewFeed: () => void;
  onViewStandings: () => void;
  onViewPredict: () => void;
  aiToggle?: ReactNode;
}

const SPARK_W = 54;
const SPARK_H = 22;

function buildMomentumPolyline(points: MomentumPoint[]): string {
  if (points.length < 2) return "";
  const cumulative: number[] = [];
  let running = 0;
  for (const pt of points) {
    running += pt.runs;
    cumulative.push(running);
  }
  const min = Math.min(...cumulative);
  const max = Math.max(...cumulative);
  const span = Math.max(1, max - min);
  return cumulative
    .map((val, idx) => {
      const x = (idx / (cumulative.length - 1)) * (SPARK_W - 4) + 2;
      const y = SPARK_H - 3 - ((val - min) / span) * (SPARK_H - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function buildLeaderboardPolyline(entries: LeaderboardEntry[]): string {
  const sample = entries.slice(0, 5);
  if (sample.length < 2) return "";
  const values = sample.map((e) => e.points).reverse();
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  return values
    .map((val, idx) => {
      const x = (idx / (values.length - 1)) * (SPARK_W - 4) + 2;
      const y = SPARK_H - 3 - ((val - min) / span) * (SPARK_H - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function MiniSparkline({
  points,
  strokeVar,
  fallbackFlat = true,
}: {
  points: string;
  strokeVar: string;
  fallbackFlat?: boolean;
}) {
  return (
    <svg
      width={SPARK_W}
      height={SPARK_H}
      viewBox={`0 0 ${SPARK_W} ${SPARK_H}`}
      fill="none"
      aria-hidden="true"
      className="hidden shrink-0 sm:block"
    >
      {points ? (
        <polyline
          points={points}
          stroke={strokeVar}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : fallbackFlat ? (
        <line
          x1={2}
          y1={SPARK_H / 2}
          x2={SPARK_W - 2}
          y2={SPARK_H / 2}
          stroke="var(--t-line-strong)"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeDasharray="2 3"
        />
      ) : null}
    </svg>
  );
}

function ProgressSparkline({ ratio }: { ratio: number }) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const endX = 2 + clamped * (SPARK_W - 4);
  return (
    <svg
      width={SPARK_W}
      height={SPARK_H}
      viewBox={`0 0 ${SPARK_W} ${SPARK_H}`}
      fill="none"
      aria-hidden="true"
      className="hidden shrink-0 sm:block"
    >
      <line
        x1={2}
        y1={SPARK_H / 2}
        x2={SPARK_W - 2}
        y2={SPARK_H / 2}
        stroke="var(--t-line-strong)"
        strokeWidth={2}
        strokeLinecap="round"
      />
      <line
        x1={2}
        y1={SPARK_H / 2}
        x2={endX}
        y2={SPARK_H / 2}
        stroke="var(--t-brand)"
        strokeWidth={2}
        strokeLinecap="round"
      />
      <circle cx={endX} cy={SPARK_H / 2} r={2.5} fill="var(--t-focus)" />
    </svg>
  );
}

function SignalSparkline({ open }: { open: boolean }) {
  return (
    <svg
      width={SPARK_W}
      height={SPARK_H}
      viewBox={`0 0 ${SPARK_W} ${SPARK_H}`}
      fill="none"
      aria-hidden="true"
      className="hidden shrink-0 sm:block"
    >
      {open ? (
        <>
          <polyline
            points="2,14 14,14 19,6 25,17 31,9 37,13 52,13"
            stroke="var(--t-success)"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx={52} cy={13} r={2.2} fill="var(--t-focus)" />
        </>
      ) : (
        <line
          x1={2}
          y1={SPARK_H / 2}
          x2={SPARK_W - 2}
          y2={SPARK_H / 2}
          stroke="var(--t-ink-dim)"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeDasharray="3 3"
        />
      )}
    </svg>
  );
}

function deltaMeta(ball: BallMessage): {
  primary: string;
  secondary: string;
  toneClass: string;
} {
  if (ball.wicket) {
    return {
      primary: "OUT",
      secondary: "Wicket",
      toneClass: "text-ink",
    };
  }
  if (ball.extra === "wide") {
    return {
      primary: "Wd",
      secondary: `+${ball.runs}r`,
      toneClass: "text-ink-muted",
    };
  }
  if (ball.extra === "noball") {
    return {
      primary: "Nb",
      secondary: `+${ball.runs}r`,
      toneClass: "text-ink-muted",
    };
  }
  if (ball.runs === 6) {
    return {
      primary: "+6",
      secondary: "Six",
      toneClass: "text-success",
    };
  }
  if (ball.runs === 4) {
    return {
      primary: "+4",
      secondary: "Four",
      toneClass: "text-success",
    };
  }
  if (ball.runs === 0) {
    return {
      primary: "•",
      secondary: "Dot ball",
      toneClass: "text-ink-dim",
    };
  }
  return {
    primary: `+${ball.runs}`,
    secondary: ball.runs === 1 ? "1 run" : `${ball.runs} runs`,
    toneClass: "text-ink",
  };
}

export function OrbitRightPanels({
  score,
  overRuns,
  nextOver,
  momentum,
  leaderboard,
  feed,
  onViewFeed,
  onViewStandings,
  onViewPredict,
  aiToggle,
}: OrbitRightPanelsProps) {
  const legalBalls = score ? legalBallsFromOvers(score.overs) : 0;
  const progressRatio = Math.max(
    0,
    Math.min(1, legalBalls / TOTAL_INNINGS_BALLS),
  );
  const progressPct = Math.round(progressRatio * 100);
  const momentumSum = momentum.reduce((sum, p) => sum + p.runs, 0);
  const momentumPoints = buildMomentumPolyline(momentum);
  const leaderboardPoints = buildLeaderboardPolyline(leaderboard);
  const topPredictor = leaderboard[0];

  const recentBalls = feed
    .filter(
      (entry): entry is Extract<FeedEntry, { kind: "ball" }> =>
        entry.kind === "ball",
    )
    .slice(0, 5);

  return (
    <aside
      aria-label="Match telemetry and recent deliveries"
      className="flex w-full flex-col gap-4"
    >
      {/* Top Panel: MATCH TELEMETRY */}
      <section className="relative overflow-hidden rounded-3xl border border-line bg-surface/65 p-4 shadow-card backdrop-blur-xl sm:p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-line-strong/80 to-transparent"
        />

        <header className="mb-3 flex items-center justify-between gap-2 px-1">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Match telemetry
          </h2>
          <button
            type="button"
            onClick={onViewStandings}
            className="rounded-full px-1.5 py-0.5 text-[11px] font-medium text-ink-dim transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            View all
          </button>
        </header>

        <div className="flex flex-col divide-y divide-line/60">
          {/* 1. Innings Progress */}
          <button
            type="button"
            onClick={onViewStandings}
            className="flex w-full items-center justify-between gap-2.5 rounded-2xl px-1.5 py-2.5 text-left transition-colors hover:bg-surface-strong/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-brand/30 bg-brand-soft text-brand"
              >
                <Gauge className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium leading-tight text-ink">
                  Innings Progress
                </p>
                <p className="truncate text-[11px] leading-tight text-ink-dim tabular">
                  {legalBalls} / {TOTAL_INNINGS_BALLS} balls
                </p>
              </div>
            </div>
            <ProgressSparkline ratio={progressRatio} />
            <div className="shrink-0 text-right tabular">
              <p className="text-[13px] font-semibold leading-tight text-ink">
                {progressPct}%
              </p>
              <p className="text-[10px] leading-tight text-ink-dim">
                {score ? `Inn ${score.innings}` : "Pre-match"}
              </p>
            </div>
          </button>

          {/* 2. Ball Momentum */}
          <button
            type="button"
            onClick={onViewFeed}
            className="flex w-full items-center justify-between gap-2.5 rounded-2xl px-1.5 py-2.5 text-left transition-colors hover:bg-surface-strong/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-focus/30 bg-focus-soft text-focus-text"
              >
                <TrendingUp className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium leading-tight text-ink">
                  Ball Momentum
                </p>
                <p className="truncate text-[11px] leading-tight text-ink-dim tabular">
                  Last {momentum.length} ball{momentum.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            <MiniSparkline
              points={momentumPoints}
              strokeVar="var(--t-success)"
            />
            <div className="shrink-0 text-right tabular">
              <p className="text-[13px] font-semibold leading-tight text-ink">
                +{momentumSum}r
              </p>
              <p className="text-[10px] leading-tight text-ink-dim">
                {overRuns}r this ov
              </p>
            </div>
          </button>

          {/* 3. Top Predictor */}
          <button
            type="button"
            onClick={onViewStandings}
            className="flex w-full items-center justify-between gap-2.5 rounded-2xl px-1.5 py-2.5 text-left transition-colors hover:bg-surface-strong/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-complement/30 bg-complement-soft text-ink"
              >
                <Trophy className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium leading-tight text-ink">
                  Top Predictor
                </p>
                <p className="truncate text-[11px] leading-tight text-ink-dim">
                  {topPredictor?.name ?? "Unclaimed"}
                </p>
              </div>
            </div>
            <MiniSparkline
              points={leaderboardPoints}
              strokeVar="var(--t-brand)"
            />
            <div className="shrink-0 text-right tabular">
              <p className="text-[13px] font-semibold leading-tight text-ink">
                {topPredictor ? `${topPredictor.points} pts` : "0 pts"}
              </p>
              <p className="text-[10px] leading-tight text-ink-dim">
                {leaderboard.length > 0
                  ? `${leaderboard.length} ranked`
                  : "Open race"}
              </p>
            </div>
          </button>

          {/* 4. Next Over */}
          <button
            type="button"
            onClick={onViewPredict}
            className="flex w-full items-center justify-between gap-2.5 rounded-2xl px-1.5 py-2.5 text-left transition-colors hover:bg-surface-strong/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-extra/35 bg-extra-soft text-ink"
              >
                <Target className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium leading-tight text-ink">
                  Next Over
                </p>
                <p className="truncate text-[11px] leading-tight text-ink-dim">
                  {nextOver ? "Open now" : "Closed"}
                </p>
              </div>
            </div>
            <SignalSparkline open={nextOver !== null} />
            <div className="shrink-0 text-right tabular">
              <p className="text-[13px] font-semibold leading-tight text-ink">
                {nextOver ? `Over ${nextOver.over}` : "Inn end"}
              </p>
              <p className="text-[10px] leading-tight text-ink-dim">
                {nextOver ? "+10 pts" : "Locked"}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Bottom Panel: RECENT BALLS */}
      <section className="relative overflow-hidden rounded-3xl border border-line bg-surface/65 p-4 shadow-card backdrop-blur-xl sm:p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-line-strong/80 to-transparent"
        />

        <header className="mb-3 flex items-center justify-between gap-2 px-1">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Recent balls
          </h2>
          <div className="flex items-center gap-1.5">
            {aiToggle}
            <button
              type="button"
              onClick={onViewFeed}
              className="rounded-full px-1.5 py-0.5 text-[11px] font-medium text-ink-dim transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              View all
            </button>
          </div>
        </header>

        {recentBalls.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface-inset/50 px-4 py-6 text-center text-xs text-ink-dim">
            No deliveries bowled yet. Live balls appear here instantly.
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-line/60">
            {recentBalls.map(({ ball }) => {
              const outcome = outcomeOf(ball);
              const delta = deltaMeta(ball);
              return (
                <li key={ball.seq}>
                  <button
                    type="button"
                    onClick={onViewFeed}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl px-1.5 py-2.5 text-left transition-colors hover:bg-surface-strong/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-extrabold leading-none tabular select-none",
                          outcomeChipClass(outcome.kind),
                        )}
                      >
                        {outcome.label}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium leading-tight text-ink">
                          {ball.bowler} → {ball.batter}
                        </p>
                        <p className="truncate text-[11px] leading-tight text-ink-dim tabular">
                          Over {ball.over}.{ball.ballNo}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right tabular">
                      <p
                        className={cn(
                          "text-[13px] font-semibold leading-tight",
                          delta.toneClass,
                        )}
                      >
                        {delta.primary}
                      </p>
                      <p className="text-[10px] leading-tight text-ink-dim">
                        {delta.secondary}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </aside>
  );
}
