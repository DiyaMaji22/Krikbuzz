import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Activity, ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn, formatFallbackCommentary, outcomeOf } from "../lib/utils";
import type { BallMessage, FeedEntry, OutcomeKind } from "../types";
import { BallChip, Card, EmptyState, SectionHeader } from "./ui/primitives";

export interface BallFeedProps {
  feed: FeedEntry[];
  compact?: boolean;
  onSeeAll?: () => void;
  aiToggle?: ReactNode;
}

const ACCENT_STYLES: Partial<Record<OutcomeKind, string>> = {
  wicket: "bg-wicket-soft border-wicket/35",
  six: "bg-complement-soft border-complement/35",
  four: "bg-brand-soft border-brand/35",
};

function compactDelta(
  ball: BallMessage,
  kind: OutcomeKind,
): { text: string; tone: string } {
  if (kind === "wicket") return { text: "W", tone: "text-wicket" };
  if (ball.extra === "wide") {
    return {
      text: ball.runs > 1 ? `Wd+${ball.runs - 1}` : "Wd",
      tone: "text-extra",
    };
  }
  if (ball.extra === "noball") {
    return {
      text: ball.runs > 1 ? `Nb+${ball.runs - 1}` : "Nb",
      tone: "text-extra",
    };
  }
  if (ball.runs === 6) return { text: "+6", tone: "text-six" };
  if (ball.runs === 4) return { text: "+4", tone: "text-four" };
  if (ball.runs === 0) return { text: "•", tone: "text-ink-dim" };
  return { text: `+${ball.runs}`, tone: "text-ink-muted" };
}

export function BallFeed({ feed, compact = false, onSeeAll, aiToggle }: BallFeedProps) {
  const reducedMotion = useReducedMotion();

  if (compact) {
    const recentBalls = feed
      .filter(
        (entry): entry is Extract<FeedEntry, { kind: "ball" }> =>
          entry.kind === "ball",
      )
      .slice(0, 5);

    return (
      <Card className="flex h-full flex-col justify-between rounded-3xl p-5">
        <div>
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-dim">
              Recent balls
            </span>
            {onSeeAll && (
              <button
                type="button"
                onClick={onSeeAll}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-ink-muted transition-colors",
                  "hover:bg-surface-strong hover:text-ink",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                )}
              >
                See all
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>

          {recentBalls.length === 0 ? (
            <EmptyState
              icon={<Activity className="h-4 w-4" aria-hidden="true" />}
              text="Awaiting the first delivery."
            />
          ) : (
            <ol aria-label="Recent deliveries" className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {recentBalls.map(({ ball }) => {
                  const { label, kind } = outcomeOf(ball);
                  const delta = compactDelta(ball, kind);
                  return (
                    <motion.li
                      key={`compact-ball-${ball.seq}`}
                      initial={
                        reducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, y: -8 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="flex items-center gap-2.5 rounded-2xl border border-line/70 bg-surface-inset/75 px-3 py-2"
                    >
                      <BallChip label={label} kind={kind} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-ink">
                          {ball.bowler}{" "}
                          <span className="text-ink-dim">→</span>{" "}
                          {ball.batter}
                        </div>
                        <div className="text-[10px] font-medium text-ink-dim tabular">
                          Over {ball.over - 1}.{ball.ballNo}
                        </div>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 text-xs font-extrabold tabular",
                          delta.tone,
                        )}
                      >
                        {delta.text}
                      </span>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ol>
          )}
        </div>
      </Card>
    );
  }

  return (
    <Card className="rounded-3xl p-4 sm:p-5">
      <SectionHeader
        icon={<Activity className="h-4 w-4" aria-hidden="true" />}
        title="Ball by ball"
        meta={aiToggle ?? "Live stream"}
      />

      {feed.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" aria-hidden="true" />}
          text="Waiting for the first ball — live commentary will stream in right here."
        />
      ) : (
        <ol
          aria-label="Ball by ball commentary"
          className="flex max-h-[580px] flex-col gap-2 overflow-y-auto pr-1 thin-scroll"
        >
          <AnimatePresence initial={false}>
            {feed.map((entry) => {
              if (entry.kind === "divider") {
                return (
                  <motion.li
                    key={entry.id}
                    initial={
                      reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="my-1.5"
                  >
                    <div
                      role="separator"
                      aria-label={`Innings ${entry.innings}`}
                      className="flex items-center gap-3 px-1 text-[11px] font-bold uppercase tracking-widest text-ink-dim"
                    >
                      <span
                        className="h-px flex-1 bg-line-strong"
                        aria-hidden="true"
                      />
                      <span>Innings {entry.innings}</span>
                      <span
                        className="h-px flex-1 bg-line-strong"
                        aria-hidden="true"
                      />
                    </div>
                  </motion.li>
                );
              }

              const { ball } = entry;
              const { label, kind } = outcomeOf(ball);
              const accent = ACCENT_STYLES[kind];
              const commentary =
                ball.commentary ?? formatFallbackCommentary(ball);

              return (
                <motion.li
                  key={`ball-${ball.seq}`}
                  initial={
                    reducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: -12, scale: 0.985 }
                  }
                  animate={
                    reducedMotion
                      ? { opacity: 1 }
                      : { opacity: 1, y: 0, scale: 1 }
                  }
                  exit={
                    reducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.97 }
                  }
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className={cn(
                    "flex items-start gap-3 rounded-2xl border px-3.5 py-2.5 transition-colors",
                    accent ?? "border-line/75 bg-surface-inset",
                  )}
                >
                  <span className="mt-1.5 w-9 shrink-0 text-xs font-semibold text-ink-dim tabular">
                    {ball.over - 1}.{ball.ballNo}
                  </span>
                  <span className="mt-0.5 shrink-0">
                    <BallChip label={label} kind={kind} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-ink-muted">
                      {ball.bowler} <span className="text-ink-dim">→</span>{" "}
                      {ball.batter}
                    </div>
                    <p className="mt-0.5 text-sm leading-snug text-ink">
                      {commentary}
                    </p>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}
    </Card>
  );
}
