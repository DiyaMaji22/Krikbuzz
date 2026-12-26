import {
  AnimatePresence,
  motion,
  useAnimate,
  useReducedMotion,
} from "framer-motion";
import { ArrowDown, ArrowRight, Radio, Target, Trophy } from "lucide-react";
import {
  Component,
  Suspense,
  lazy,
  useEffect,
  type ReactNode,
} from "react";
import { TOTAL_INNINGS_BALLS, cn, legalBallsFromOvers } from "../lib/utils";
import type { FlashEvent, OutcomeKind, Score, ThemeId } from "../types";
import { Button } from "./ui/primitives";

const CricketScene3D = lazy(() => import("./CricketScene3D"));

export interface ScoreHeroProps {
  loading: boolean;
  score: Score | null;
  theme: ThemeId;
  flash: FlashEvent | null;
  lastBallKind?: OutcomeKind;
  onPredictClick: () => void;
  onAskClick: () => void;
}

interface BoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function SceneBackdropFallback() {
  return (
    <div aria-hidden="true" className="relative h-full w-full overflow-hidden">
      <div className="hero-pitch-grid absolute inset-0 opacity-35 [mask-image:radial-gradient(ellipse_78%_78%_at_68%_48%,black_16%,transparent_100%)]" />
      <div className="absolute right-[8%] top-[16%] h-64 w-64 rounded-full bg-brand/16 blur-3xl" />
      <div className="absolute bottom-[8%] right-[22%] h-52 w-52 rounded-full bg-focus/12 blur-3xl" />
    </div>
  );
}

function RollingValue({
  value,
  reducedMotion,
}: {
  value: number;
  reducedMotion: boolean | null;
}) {
  return (
    <span className="relative -my-2 inline-flex overflow-hidden px-0.5 py-2">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={
            reducedMotion
              ? { opacity: 0 }
              : { y: "58%", opacity: 0, scale: 0.94 }
          }
          animate={
            reducedMotion ? { opacity: 1 } : { y: 0, opacity: 1, scale: 1 }
          }
          exit={
            reducedMotion
              ? { opacity: 0 }
              : { y: "-58%", opacity: 0, scale: 0.94 }
          }
          transition={{
            type: "spring",
            stiffness: 380,
            damping: 26,
          }}
          className="score-gradient inline-block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function ScoreHero({
  loading,
  score,
  theme,
  flash,
  lastBallKind,
  onPredictClick,
  onAskClick,
}: ScoreHeroProps) {
  const reducedMotion = useReducedMotion();
  const [shakeScope, animateShake] = useAnimate<HTMLDivElement>();

  useEffect(() => {
    if (reducedMotion || !flash || flash.kind !== "wicket") return;
    if (!shakeScope.current) return;
    void animateShake(
      shakeScope.current,
      { x: [0, -7, 7, -4.5, 4.5, -2, 1, 0] },
      { duration: 0.48, ease: "easeOut" },
    );
  }, [flash, reducedMotion, animateShake, shakeScope]);

  if (loading && !score) {
    return (
      <section
        aria-label="Live score loading"
        className="relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-[28px] border border-line bg-surface/85 p-6 shadow-card backdrop-blur-xl sm:min-h-[430px] sm:p-8 lg:min-h-[470px] lg:p-10"
      >
        <SceneBackdropFallback />
        <div className="relative z-10 flex flex-1 flex-col justify-between animate-pulse motion-reduce:animate-none">
          <div className="h-6 w-56 rounded-full bg-line" />
          <div className="my-auto flex flex-col gap-3 py-8">
            <div className="h-6 w-44 rounded-lg bg-line/70" />
            <div className="h-16 w-48 rounded-2xl bg-line sm:h-20 sm:w-60" />
            <div className="h-4 w-56 rounded-full bg-line/60" />
          </div>
          <div className="flex flex-col gap-4">
            <div className="h-2 w-full max-w-sm rounded-full bg-line/70" />
            <div className="flex items-center gap-3">
              <div className="h-10 w-28 rounded-full bg-line" />
              <div className="h-10 w-28 rounded-full bg-line/65" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  const legalBalls = score ? legalBallsFromOvers(score.overs) : 0;
  const progressRatio = Math.max(
    0,
    Math.min(1, legalBalls / TOTAL_INNINGS_BALLS),
  );
  const progressPct = Math.round(progressRatio * 100);
  const isResultStatus =
    score?.status !== null &&
    score?.status !== undefined &&
    /\b(won|tied)\b/i.test(score.status);

  const rimClass =
    flash?.kind === "wicket"
      ? "border-wicket/65"
      : flash?.kind === "six"
        ? "border-complement/65"
        : flash?.kind === "four"
          ? "border-brand/65"
          : "border-line";

  return (
    <div ref={shakeScope} className="h-full">
      <section
        aria-label="Live scoreboard"
        className={cn(
          "relative flex h-full min-h-[380px] flex-col justify-between overflow-hidden rounded-[28px] border bg-surface/85 shadow-card backdrop-blur-xl transition-colors duration-300 sm:min-h-[430px] lg:min-h-[470px]",
          rimClass,
        )}
      >
        {/* Top specular hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-px bg-gradient-to-r from-transparent via-line-strong to-transparent"
        />

        {/* Full-bleed 3D WebGL stage, framed right of editorial copy with soft left fade */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden sm:left-[14%] sm:[mask-image:linear-gradient(to_right,transparent_0%,black_20%,black_100%)] lg:left-[20%]"
        >
          <SceneErrorBoundary fallback={<SceneBackdropFallback />}>
            <Suspense fallback={<SceneBackdropFallback />}>
              <CricketScene3D
                theme={theme}
                flash={flash}
                lastBallKind={lastBallKind}
                className="h-full w-full"
              />
            </Suspense>
          </SceneErrorBoundary>
        </div>

        {/* Readable editorial scrim gradients */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-canvas-elevated/95 via-canvas-elevated/70 to-transparent sm:via-canvas-elevated/45 sm:via-38% sm:to-transparent sm:to-65%"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-canvas-elevated/88 via-transparent to-canvas-elevated/25 sm:to-transparent"
        />

        {/* Subtle flash glow bloom */}
        <AnimatePresence>
          {flash && (
            <motion.div
              key={flash.id}
              aria-hidden="true"
              initial={{ opacity: 0.45 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: "easeOut" }}
              className={cn(
                "pointer-events-none absolute inset-0",
                flash.kind === "wicket"
                  ? "bg-wicket/18"
                  : flash.kind === "six"
                    ? "bg-complement/14"
                    : "bg-brand/14",
              )}
            />
          )}
        </AnimatePresence>

        {/* Left foreground editorial copy */}
        <div className="relative z-10 flex max-w-[34rem] flex-1 flex-col justify-between gap-6 p-6 sm:p-8 lg:p-10">
          {/* Eyebrow capsule */}
          <div className="inline-flex w-fit max-w-full items-center gap-2 rounded-full border border-line-strong bg-surface/75 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted backdrop-blur-md">
            <span className="truncate">
              {score
                ? `Innings ${score.innings} · Mumbai vs Punjab`
                : "Pre-match · Mumbai vs Punjab"}
            </span>
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-focus shadow-glow-focus"
            />
          </div>

          {/* Display headline + rolling score */}
          {!score ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2 text-brand">
                <Radio className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-bold uppercase tracking-[0.16em]">
                  Signal locked
                </span>
              </div>
              <h1
                className="font-black leading-[1.02] tracking-[-0.04em] text-ink"
                style={{ fontSize: "clamp(2.25rem, 4.5vw, 3.4rem)" }}
              >
                Waiting for the{" "}
                <span className="score-gradient">first ball.</span>
              </h1>
              <p className="max-w-sm text-sm leading-relaxed text-ink-muted">
                Live scores, ball-by-ball commentary, and momentum trends stream
                in automatically once play begins.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <p className="text-lg font-medium tracking-[-0.02em] text-ink-muted sm:text-2xl">
                Live cricket{" "}
                <span className="text-ink-dim">in every</span>
              </p>

              <h1
                aria-label={`Score ${score.runs} for ${score.wickets}`}
                className="inline-flex items-baseline font-black leading-[0.94] tracking-[-0.045em] tabular"
                style={{ fontSize: "clamp(3.25rem, 6.2vw, 4.9rem)" }}
              >
                <RollingValue
                  value={score.runs}
                  reducedMotion={reducedMotion}
                />
                <span
                  aria-hidden="true"
                  className="mx-1 font-extrabold text-ink-dim/70"
                >
                  /
                </span>
                <RollingValue
                  value={score.wickets}
                  reducedMotion={reducedMotion}
                />
              </h1>

              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-ink-muted tabular sm:text-[15px]">
                <span>Overs {score.overs}</span>
                <span aria-hidden="true" className="text-ink-dim">
                  ·
                </span>
                <span>CRR {score.runRate.toFixed(2)}</span>
                {score.target !== null && (
                  <>
                    <span aria-hidden="true" className="text-ink-dim">
                      ·
                    </span>
                    <span className="text-complement-bright">
                      Target {score.target}
                    </span>
                  </>
                )}
              </p>

              <AnimatePresence mode="wait">
                {score.status && (
                  <motion.div
                    key={score.status}
                    initial={
                      reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }
                    }
                    animate={
                      reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }
                    }
                    exit={
                      reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }
                    }
                    transition={{ type: "spring", stiffness: 360, damping: 28 }}
                    className="mt-1 flex w-fit max-w-full items-center gap-2 rounded-full border border-focus/35 bg-focus-soft px-3 py-1 text-xs font-semibold text-ink backdrop-blur-md"
                  >
                    {isResultStatus ? (
                      <Trophy
                        className="h-3.5 w-3.5 shrink-0 text-focus-text"
                        aria-hidden="true"
                      />
                    ) : (
                      <Target
                        className="h-3.5 w-3.5 shrink-0 text-focus-text"
                        aria-hidden="true"
                      />
                    )}
                    <span className="min-w-0 break-words leading-snug">
                      {score.status}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Bottom progress bar + signature pill CTAs */}
          <div className="flex flex-col gap-4">
            <div className="w-full max-w-sm space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-dim">
                <span>Innings progress</span>
                <span className="text-ink-muted tabular">
                  {legalBalls} / {TOTAL_INNINGS_BALLS} ({progressPct}%)
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Innings progress"
                aria-valuemin={0}
                aria-valuemax={TOTAL_INNINGS_BALLS}
                aria-valuenow={legalBalls}
                className="relative h-1.5 w-full overflow-hidden rounded-full bg-surface-inset/90 ring-1 ring-inset ring-line"
              >
                <motion.div
                  initial={false}
                  animate={{ scaleX: progressRatio }}
                  style={{ transformOrigin: "left" }}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 120, damping: 22 }
                  }
                  className="h-full w-full rounded-full bg-gradient-to-r from-brand via-complement to-focus"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <Button
                variant="complement"
                shape="pill"
                onClick={onPredictClick}
                className="px-5"
              >
                Predict
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                shape="pill"
                onClick={onAskClick}
                className="px-5 backdrop-blur-md"
              >
                Ask AI
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
