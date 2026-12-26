import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  MessageSquare,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { cn } from "../lib/utils";
import type { NavSection } from "../types";

export interface QuickActionsCardProps {
  onSelectSection: (section: NavSection) => void;
}

const ACTION_TILES: readonly {
  id: NavSection;
  label: string;
  sub: string;
  icon: typeof Target;
  iconHover: string;
}[] = [
  {
    id: "predict",
    label: "Predict",
    sub: "Next over",
    icon: Target,
    iconHover:
      "group-hover:border-focus/45 group-hover:bg-focus-soft group-hover:text-focus-text",
  },
  {
    id: "ask",
    label: "Ask AI",
    sub: "Live SQL",
    icon: Sparkles,
    iconHover:
      "group-hover:border-brand/45 group-hover:bg-brand-soft group-hover:text-brand",
  },
  {
    id: "chat",
    label: "Fan Chat",
    sub: "Crowd room",
    icon: MessageSquare,
    iconHover:
      "group-hover:border-complement/45 group-hover:bg-complement-soft group-hover:text-complement-bright",
  },
  {
    id: "standings",
    label: "Standings",
    sub: "Top fans",
    icon: Trophy,
    iconHover:
      "group-hover:border-extra/45 group-hover:bg-extra-soft group-hover:text-extra",
  },
];

export function QuickActionsCard({ onSelectSection }: QuickActionsCardProps) {
  const reducedMotion = useReducedMotion();

  return (
    <section
      aria-label="Quick actions"
      className="flex h-full flex-col justify-between rounded-3xl border border-line bg-surface/85 p-5 shadow-card backdrop-blur-xl"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-dim">
          Quick actions
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
          Jump to
        </span>
      </div>

      <div className="mt-4 grid flex-1 grid-cols-2 gap-2.5">
        {ACTION_TILES.map((tile) => {
          const Icon = tile.icon;
          return (
            <motion.button
              key={tile.id}
              type="button"
              onClick={() => onSelectSection(tile.id)}
              whileHover={reducedMotion ? undefined : { y: -2 }}
              whileTap={reducedMotion ? undefined : { scale: 0.98 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              className={cn(
                "group flex flex-col justify-between gap-3 rounded-2xl border border-line bg-surface-inset/75 p-3.5 text-left transition-colors",
                "hover:border-line-strong hover:bg-surface-strong/90",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
              )}
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span
                  className={cn(
                    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface/90 text-ink-muted transition-colors",
                    tile.iconHover,
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 translate-y-0.5 text-ink-dim opacity-0 transition-all group-hover:translate-y-0 group-hover:text-ink-muted group-hover:opacity-100"
                />
              </div>

              <div className="min-w-0">
                <div className="truncate text-sm font-semibold tracking-tight text-ink">
                  {tile.label}
                </div>
                <div className="truncate text-[11px] text-ink-dim">
                  {tile.sub}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
