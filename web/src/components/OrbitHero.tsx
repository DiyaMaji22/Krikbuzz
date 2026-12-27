import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  ArrowUp,
  ArrowUpRight,
  ChevronRight,
  Gauge,
  Play,
  ShieldCheck,
  Sparkles,
  Target,
  Zap,
} from "lucide-react";
import { cn, legalBallsFromOvers, outcomeChipClass, outcomeOf } from "../lib/utils";
import type { BallMessage, ConnectionState, Over, Score } from "../types";
import { Button } from "./ui/primitives";

export interface OrbitHeroProps {
  loading: boolean;
  score: Score | null;
  overNo: number;
  overRuns: number;
  legalInOver: number;
  nextOver: Over | null;
  connection: ConnectionState;
  lastBall: BallMessage | null;
  teams?: [string, string];
  venue?: string;
  onPredictClick: () => void;
  onAskClick: () => void;
}

function shortTeamLabel(team: string): string {
  return team
    .replace(/\s+(?:XI|A|Meteors|Panthers|Bolts|Chargers|Knights|Hurricanes|Dynamos|Royals|Aces|Legends|Patriots|Giants|Kings|Strikers|Spartans|Superstars|Mariners|Lions)$/i, "")
    .trim();
}

const CONNECTION_LABELS: Record<ConnectionState, { label: string; dot: string }> = {
  live: { label: "LIVE", dot: "bg-success" },
  reconnecting: { label: "SYNCING", dot: "bg-extra" },
  offline: { label: "OFFLINE", dot: "bg-wicket ring-1 ring-line-strong" },
  connecting: { label: "CONNECTING", dot: "bg-ink-dim" },
};

const MICRO_FEATURES = [
  {
    icon: Zap,
    title: "Sub-1s Sync",
    subtitle: "Replay-safe WS",
  },
  {
    icon: Target,
    title: "Predictions",
    subtitle: "+10 exact pick",
  },
  {
    icon: ShieldCheck,
    title: "Grounded AI",
    subtitle: "SQL-verified",
  },
] as const;

function RollingNumber({
  value,
  reducedMotion,
}: {
  value: number;
  reducedMotion: boolean | null;
}) {
  return (
    <span className="relative -my-1.5 inline-flex overflow-hidden py-1.5">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={
            reducedMotion
              ? { opacity: 0 }
              : { y: "54%", opacity: 0, scale: 0.94 }
          }
          animate={
            reducedMotion ? { opacity: 1 } : { y: 0, opacity: 1, scale: 1 }
          }
          exit={
            reducedMotion
              ? { opacity: 0 }
              : { y: "-54%", opacity: 0, scale: 0.94 }
          }
          transition={{ type: "spring", stiffness: 360, damping: 28 }}
          className="inline-block text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.75)]"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function HeroSkeleton() {
  return (
    <section
      aria-label="Live match centre loading"
      className="relative flex flex-col justify-between gap-10 py-3 sm:py-6 lg:grid lg:min-h-[calc(100vh-7rem)] lg:max-h-[820px] lg:grid-cols-[minmax(0,1fr)_minmax(290px,1.05fr)] lg:items-center lg:gap-8"
    >
      <div className="flex flex-col gap-6 animate-pulse motion-reduce:animate-none">
        <div className="h-7 w-56 rounded-full border border-line bg-surface/50" />
        <div className="space-y-3">
          <div className="h-14 w-64 rounded-2xl bg-surface/55 sm:h-16 sm:w-80" />
          <div className="h-14 w-48 rounded-2xl bg-surface/40 sm:h-16 sm:w-64" />
        </div>
        <div className="space-y-2">
          <div className="h-4 w-full max-w-sm rounded-full bg-surface/45" />
          <div className="h-4 w-3/4 max-w-xs rounded-full bg-surface/35" />
        </div>
        <div className="flex items-center gap-3">
          <div className="h-11 w-32 rounded-full bg-surface/60" />
          <div className="h-11 w-28 rounded-full bg-surface/40" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="h-10 rounded-xl bg-surface/35" />
          <div className="h-10 rounded-xl bg-surface/35" />
          <div className="h-10 rounded-xl bg-surface/35" />
        </div>
        <div className="h-24 w-full rounded-3xl border border-line bg-surface/40" />
      </div>

      <div className="flex flex-col items-center justify-center gap-6 animate-pulse motion-reduce:animate-none">
        <div className="h-[216px] w-[216px] rounded-full border border-line bg-surface/35 backdrop-blur-md sm:h-[248px] sm:w-[248px]" />
        <div className="h-14 w-full max-w-[290px] rounded-full border border-line bg-surface/45" />
      </div>
    </section>
  );
}

export function OrbitHero({
  loading,
  score,
  overNo,
  overRuns,
  legalInOver,
  nextOver,
  connection,
  lastBall,
  teams,
  venue,
  onPredictClick,
  onAskClick,
}: OrbitHeroProps) {
  const reducedMotion = useReducedMotion();

  if (loading && !score) {
    return <HeroSkeleton />;
  }

  const conn = CONNECTION_LABELS[connection];
  const legalBalls = score ? legalBallsFromOvers(score.overs) : 0;
  const crrText = score ? score.runRate.toFixed(2) : "0.00";
  const lastOutcome = lastBall ? outcomeOf(lastBall) : null;
  const isResult =
    score?.status !== null &&
    score?.status !== undefined &&
    /\b(won|tied)\b/i.test(score.status);

  const floatAnim = (offset: number, duration: number) =>
    reducedMotion
      ? undefined
      : {
          y: [0, offset, 0],
          transition: {
            duration,
            repeat: Number.POSITIVE_INFINITY,
            ease: "easeInOut" as const,
          },
        };

  const homeTeam = shortTeamLabel(teams?.[0] ?? "Mumbai Meteors");
  const awayTeam = shortTeamLabel(teams?.[1] ?? "Punjab Panthers");

  return (
    <section
      aria-label="Live match centre"
      className="relative flex flex-col justify-between gap-10 py-2 sm:py-4 lg:grid lg:min-h-[calc(100vh-7rem)] lg:max-h-[820px] lg:grid-cols-[minmax(0,1fr)_minmax(290px,1.06fr)] lg:items-center lg:gap-6 xl:gap-10"
    >
      {/* Left editorial column — sits cleanly over the transparent WebGL scene */}
      <div className="relative z-10 flex flex-col justify-center gap-6 sm:gap-7">
        {/* Eyebrow capsule */}
        <div className="inline-flex w-fit max-w-full items-center gap-2 rounded-full border border-line bg-surface/55 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-muted shadow-card backdrop-blur-xl">
          <Sparkles
            className="h-3 w-3 shrink-0 text-focus-text"
            aria-hidden="true"
          />
          <span className="truncate tabular">
            {venue ? `${venue} · ` : `${conn.label} Match Centre · `}Innings {score?.innings ?? 1}
          </span>
          <span
            aria-hidden="true"
            className={cn("h-1.5 w-1.5 shrink-0 rounded-full", conn.dot)}
          />
        </div>

        {/* Monumental editorial headline */}
        <div className="flex flex-col gap-4">
          <h1
            className="font-normal leading-[1.06] tracking-[-0.035em]"
            style={{ fontSize: "clamp(2.8rem, 5.1vw, 4.65rem)" }}
          >
            <span className="block text-ink">{homeTeam} vs</span>
            <span className="score-gradient -mb-1.5 block pb-1.5">{awayTeam}.</span>
          </h1>

          <p className="max-w-[27rem] text-[14px] leading-[1.6] text-ink-muted sm:text-[15px]">
            Ball-by-ball updates in under a second with replay-safe sync, over
            predictions, and SQL-grounded AI commentary.
          </p>
        </div>

        {/* Signature side-by-side pill CTAs */}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="complement"
            shape="pill"
            onClick={onPredictClick}
            className="h-11 px-6 text-[13px] font-semibold"
          >
            Predict
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            shape="pill"
            onClick={onAskClick}
            className="h-11 bg-surface/45 px-6 text-[13px] font-semibold backdrop-blur-xl"
          >
            Ask AI
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        {/* 3-item micro-feature row */}
        <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3 sm:gap-4">
          {MICRO_FEATURES.map(({ icon: Icon, title, subtitle }) => (
            <div key={title} className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface/50 text-ink shadow-card backdrop-blur-xl"
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12px] font-semibold leading-tight text-ink">
                  {title}
                </p>
                <p className="truncate text-[11px] leading-tight text-ink-dim">
                  {subtitle}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* 4-column frosted glass stats strip */}
        <div className="relative overflow-hidden rounded-2xl border border-line bg-surface/45 px-4 py-4 shadow-card backdrop-blur-xl sm:rounded-3xl sm:px-5 sm:py-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-line-strong/80 to-transparent"
          />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4 sm:gap-x-3">
            <div className="min-w-0">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                Overs
              </dt>
              <dd className="mt-1 text-[22px] font-normal leading-none tracking-[-0.03em] text-ink tabular sm:text-[24px]">
                {score ? score.overs : "0.0"}
              </dd>
              <p className="mt-1.5 text-[11px] text-ink-muted tabular">
                {legalBalls} balls
              </p>
            </div>

            <div className="min-w-0">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                Run rate
              </dt>
              <dd className="mt-1 text-[22px] font-normal leading-none tracking-[-0.03em] text-ink tabular sm:text-[24px]">
                {crrText}
              </dd>
              <p className="mt-1.5 text-[11px] text-ink-muted">live CRR</p>
            </div>

            <div className="min-w-0">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                Target
              </dt>
              <dd className="mt-1 text-[22px] font-normal leading-none tracking-[-0.03em] text-ink tabular sm:text-[24px]">
                {score?.target ?? "1st"}
              </dd>
              <p className="mt-1.5 text-[11px] text-ink-muted">
                {score?.target ? "chase" : "innings"}
              </p>
            </div>

            <div className="min-w-0">
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                This over
              </dt>
              <dd className="mt-1 text-[22px] font-normal leading-none tracking-[-0.03em] text-ink tabular sm:text-[24px]">
                {overRuns}r
              </dd>
              <p className="mt-1.5 text-[11px] text-ink-muted tabular">
                {legalInOver}/6 legal
              </p>
            </div>
          </dl>
        </div>

        {score?.status && (
          <div className="inline-flex w-fit max-w-full items-center gap-2 rounded-full border border-line-strong bg-surface/55 px-3 py-1 text-[11px] font-medium text-ink-muted shadow-card backdrop-blur-xl">
            <span
              aria-hidden="true"
              className={cn(
                "h-1.5 w-1.5 shrink-0 rounded-full",
                isResult ? "bg-focus" : "bg-brand",
              )}
            />
            <span className="truncate">{score.status}</span>
          </div>
        )}
      </div>

      {/* Center floating score orb & orbital chips */}
      <div className="relative z-10 flex flex-col items-center justify-center gap-6 lg:h-full lg:justify-center lg:gap-7">
        <div className="relative flex w-full max-w-[460px] flex-col items-center justify-center gap-5 sm:aspect-square sm:gap-0 lg:max-w-[500px]">
          {/* Subtle glass orbital halo */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden sm:absolute sm:inset-[14%] sm:block sm:rounded-full sm:border sm:border-line/35"
          />

          {/* Center smoked-glass orb */}
          <div
            aria-label={
              score
                ? `Live score ${score.runs} for ${score.wickets}`
                : "Awaiting first ball"
            }
            className="relative z-10 flex h-[210px] w-[210px] flex-col items-center justify-center rounded-full border border-line-strong bg-[radial-gradient(circle,rgba(0,0,0,0.54)_0%,rgba(0,0,0,0.32)_62%,rgba(0,0,0,0.14)_100%)] px-4 text-center shadow-card backdrop-blur-[2px] sm:h-[248px] sm:w-[248px]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[3px] rounded-full border border-white/15"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-2 h-10 rounded-full bg-gradient-to-b from-white/18 to-transparent blur-md"
            />

            <span className="relative z-10 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/80 drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)]">
              {isResult ? "Final score" : score ? "Live score" : "Pre-match"}
            </span>

            <div
              className="relative z-10 mt-1.5 inline-flex items-baseline font-black leading-[1.02] tracking-[-0.045em] tabular"
              style={{ fontSize: "clamp(2.8rem, 4.4vw, 3.85rem)" }}
            >
              {score ? (
                <>
                  <RollingNumber
                    value={score.runs}
                    reducedMotion={reducedMotion}
                  />
                  <span
                    aria-hidden="true"
                    className="mx-0.5 font-semibold text-white/60 drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
                  >
                    /
                  </span>
                  <RollingNumber
                    value={score.wickets}
                    reducedMotion={reducedMotion}
                  />
                </>
              ) : (
                <span className="text-white">—</span>
              )}
            </div>

            <p className="relative z-10 mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-white/85 drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)] tabular">
              {score ? (
                <>
                  <ArrowUp
                    className="h-3 w-3 shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <span>
                    {crrText} CRR · {score.overs} ov
                  </span>
                </>
              ) : (
                <span>Awaiting first ball</span>
              )}
            </p>
          </div>

          {/* 4 Floating orbital glass chips — positioned around orb on sm+, 2x2 grid below orb on <640px */}
          <div className="grid w-full grid-cols-2 gap-2.5 sm:contents">
            {/* Top-left: LAST OVER */}
            <motion.div
              animate={floatAnim(-5, 5.8)}
              className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface/60 px-3 py-2.5 shadow-card backdrop-blur-xl sm:absolute sm:left-0 sm:top-[6%] sm:z-20 sm:max-w-[164px]"
            >
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-inset/80 text-ink"
              >
                <Activity className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-dim">
                  Last over
                </p>
                <p className="truncate text-[13px] font-semibold text-ink tabular">
                  +{overRuns} runs
                </p>
                <p className="truncate text-[10px] text-ink-muted tabular">
                  Over {overNo}
                </p>
              </div>
            </motion.div>

            {/* Top-right: NEXT OVER (interactive) */}
            <motion.button
              type="button"
              onClick={onPredictClick}
              animate={floatAnim(5, 6.4)}
              aria-label={
                nextOver
                  ? `Predict Over ${nextOver.over}`
                  : "Predictions closed"
              }
              className={cn(
                "flex items-center gap-2.5 rounded-2xl border border-line bg-surface/60 px-3 py-2.5 text-left shadow-card backdrop-blur-xl transition-colors",
                "hover:border-line-strong hover:bg-surface-strong/80",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                "sm:absolute sm:right-0 sm:top-[8%] sm:z-20 sm:max-w-[172px]",
              )}
            >
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-brand/35 bg-brand-soft text-brand"
              >
                <Target className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-dim">
                  Next over
                </p>
                <p className="truncate text-[13px] font-semibold text-ink tabular">
                  {nextOver ? `Over ${nextOver.over}` : "Closed"}
                </p>
                <p className="truncate text-[10px] text-ink-muted">
                  {nextOver ? "Pick runs" : "Inn ended"}
                </p>
              </div>
            </motion.button>

            {/* Bottom-left: RUN RATE */}
            <motion.div
              animate={floatAnim(4, 6.8)}
              className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface/60 px-3 py-2.5 shadow-card backdrop-blur-xl sm:absolute sm:bottom-[9%] sm:left-0 sm:z-20 sm:max-w-[164px]"
            >
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-inset/80 text-focus-text"
              >
                <Gauge className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-dim">
                  Run rate
                </p>
                <p className="truncate text-[13px] font-semibold text-ink tabular">
                  {crrText} CRR
                </p>
                <p className="truncate text-[10px] text-ink-muted tabular">
                  {score ? `${legalBalls}/120 b` : "Pre-match"}
                </p>
              </div>
            </motion.div>

            {/* Bottom-right: LAST BALL */}
            <motion.div
              animate={floatAnim(-4, 6.1)}
              className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface/60 px-3 py-2.5 shadow-card backdrop-blur-xl sm:absolute sm:bottom-[6%] sm:right-0 sm:z-20 sm:max-w-[176px]"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-extrabold leading-none tabular select-none",
                  lastOutcome
                    ? outcomeChipClass(lastOutcome.kind)
                    : "border-line bg-surface-inset/80 text-ink-dim",
                )}
              >
                {lastOutcome ? lastOutcome.label : "•"}
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-dim">
                  Last ball
                </p>
                <p className="truncate text-[13px] font-semibold text-ink">
                  {lastBall ? lastBall.batter : "Waiting"}
                </p>
                <p className="truncate text-[10px] text-ink-muted tabular">
                  {lastBall ? `Over ${lastBall.over}.${lastBall.ballNo}` : "Ready"}
                </p>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Bottom center compact pill CTA */}
        <button
          type="button"
          onClick={onAskClick}
          className={cn(
            "group inline-flex w-full max-w-[300px] items-center gap-3 rounded-full border border-line bg-surface/60 py-2 pl-2.5 pr-2 text-left shadow-card backdrop-blur-xl transition-colors",
            "hover:border-line-strong hover:bg-surface-strong/75",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
          )}
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface-inset/80 text-focus-text"
          >
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold leading-tight text-ink">
              Ask the match?
            </span>
            <span className="block truncate text-[11px] leading-tight text-ink-dim">
              SQL stats or voice query
            </span>
          </span>
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-complement text-complement-ink shadow-glow-complement transition-transform group-hover:translate-x-0.5"
          >
            <ChevronRight className="h-4 w-4" />
          </span>
        </button>
      </div>
    </section>
  );
}
