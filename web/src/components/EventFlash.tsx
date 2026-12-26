import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "../lib/utils";
import type { FlashEvent } from "../types";

export interface EventFlashProps {
  flash: FlashEvent | null;
}

const FLASH_STYLES: Record<
  FlashEvent["kind"],
  {
    pill: string;
    ring: string;
    sublabel: string;
    badge: string;
  }
> = {
  four: {
    pill: "border-brand-ink/15 bg-brand text-brand-ink shadow-glow-brand",
    ring: "border-brand",
    sublabel: "BOUNDARY",
    badge: "4",
  },
  six: {
    pill: "border-complement-ink/15 bg-complement text-complement-ink shadow-glow-complement",
    ring: "border-complement",
    sublabel: "MAXIMUM",
    badge: "6",
  },
  wicket: {
    pill: "border-white/25 bg-wicket text-white shadow-glow-wicket",
    ring: "border-wicket",
    sublabel: "BIG BLOW",
    badge: "W",
  },
};

export function EventFlash({ flash }: EventFlashProps) {
  const reducedMotion = useReducedMotion();
  const style = flash ? FLASH_STYLES[flash.kind] : null;

  return (
    <div
      aria-live={flash?.kind === "wicket" ? "assertive" : "polite"}
      aria-atomic="true"
      className="pointer-events-none fixed top-28 right-3 z-50 md:top-[5.25rem] md:left-1/2 md:right-auto md:-translate-x-1/2"
    >
      <AnimatePresence mode="wait">
        {flash && style && (
          <motion.div
            key={flash.id}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.48, y: -12 }
            }
            animate={
              reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.86, y: -8 }
            }
            transition={{ type: "spring", stiffness: 460, damping: 22 }}
            className="relative flex items-center justify-center"
          >
            {/* Expanding radial shockwave rings */}
            {!reducedMotion && (
              <>
                <motion.span
                  aria-hidden="true"
                  initial={{ opacity: 0.85, scale: 0.55 }}
                  animate={{ opacity: 0, scale: 2.15 }}
                  transition={{ duration: 0.85, ease: "easeOut" }}
                  className={cn(
                    "absolute inset-0 rounded-full border-2",
                    style.ring,
                  )}
                />
                <motion.span
                  aria-hidden="true"
                  initial={{ opacity: 0.55, scale: 0.7 }}
                  animate={{ opacity: 0, scale: 2.55 }}
                  transition={{ duration: 1.05, delay: 0.08, ease: "easeOut" }}
                  className={cn(
                    "absolute inset-0 rounded-full border",
                    style.ring,
                  )}
                />
              </>
            )}

            {/* Main broadcast impact pill */}
            <div
              className={cn(
                "relative flex items-center gap-2.5 overflow-hidden rounded-full border px-4 py-2 backdrop-blur-md sm:px-6 sm:py-2.5",
                style.pill,
              )}
            >
              {!reducedMotion && (
                <motion.span
                  aria-hidden="true"
                  initial={{ x: "-130%" }}
                  animate={{ x: "220%" }}
                  transition={{ duration: 0.7, ease: "easeOut" }}
                  className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-white/30 blur-sm"
                />
              )}
              <span
                aria-hidden="true"
                className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-current/15 text-xs font-black tabular sm:h-7 sm:w-7 sm:text-sm"
              >
                {style.badge}
              </span>
              <span className="relative flex flex-col leading-none">
                <span
                  aria-hidden="true"
                  className="text-[9px] font-bold tracking-[0.2em] opacity-80 sm:text-[10px]"
                >
                  {style.sublabel}
                </span>
                <span className="text-base font-black tracking-tight sm:text-xl">
                  {flash.label}
                </span>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
