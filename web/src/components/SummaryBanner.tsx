import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Trophy } from "lucide-react";
import type { SummaryMessage } from "../types";

export interface SummaryBannerProps {
  summary: SummaryMessage | null;
}

export function SummaryBanner({ summary }: SummaryBannerProps) {
  const reducedMotion = useReducedMotion();

  return (
    <AnimatePresence mode="wait">
      {summary && (
        <motion.section
          key={summary.headline}
          aria-label="Match summary"
          initial={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: -14, scale: 0.985 }
          }
          animate={
            reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }
          }
          exit={
            reducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: -10, scale: 0.985 }
          }
          transition={{ type: "spring", stiffness: 360, damping: 28 }}
          className="relative overflow-hidden rounded-3xl border border-complement/40 bg-complement-soft px-4 py-3.5 shadow-card backdrop-blur-xl sm:px-5 sm:py-4"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-complement to-transparent opacity-80"
          />

          <div className="flex items-start gap-3 sm:items-center sm:gap-4">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-complement text-complement-ink shadow-glow-complement"
            >
              <Trophy className="h-5 w-5" />
            </span>

            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-complement-bright">
                Match Summary
              </div>
              <p className="mt-0.5 text-sm font-bold leading-snug text-ink sm:text-base">
                {summary.headline}
              </p>

              {summary.highlights.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Highlights">
                  {summary.highlights.map((item, idx) => (
                    <li
                      key={`${idx}-${item}`}
                      className="rounded-full border border-complement/30 bg-surface/85 px-2.5 py-0.5 text-[11px] font-medium text-ink"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
