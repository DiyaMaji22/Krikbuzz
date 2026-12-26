import { motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  House,
  MessageSquare,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { cn } from "../lib/utils";
import type { ConnectionState, NavSection, Score } from "../types";

export interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  score: Score | null;
  connection: ConnectionState;
}

const SIDEBAR_ITEMS: readonly {
  id: NavSection;
  label: string;
  icon: typeof House;
}[] = [
  { id: "home", label: "Home", icon: House },
  { id: "feed", label: "Ball by ball", icon: Activity },
  { id: "predict", label: "Predict", icon: Target },
  { id: "ask", label: "Ask AI", icon: Sparkles },
  { id: "chat", label: "Fan chat", icon: MessageSquare },
  { id: "standings", label: "Leaderboard", icon: Trophy },
];

const PASS_STATUS: Record<ConnectionState, { label: string; badge: string; dot: string }> = {
  live: {
    label: "LIVE",
    badge: "border-focus/40 bg-focus-soft text-focus-text",
    dot: "bg-focus",
  },
  reconnecting: {
    label: "SYNC",
    badge: "border-extra/40 bg-extra-soft text-extra",
    dot: "bg-extra",
  },
  offline: {
    label: "OFF",
    badge: "border-wicket/40 bg-wicket-soft text-wicket",
    dot: "bg-wicket",
  },
  connecting: {
    label: "INIT",
    badge: "border-line bg-surface-inset text-ink-dim",
    dot: "bg-ink-dim",
  },
};

export function Sidebar({
  activeSection,
  onSelectSection,
  score,
  connection,
}: SidebarProps) {
  const reducedMotion = useReducedMotion();
  const status = PASS_STATUS[connection];

  return (
    <aside
      aria-label="Cockpit navigation"
      className="sticky top-20 hidden h-[calc(100vh-6.25rem)] max-h-[760px] w-[200px] shrink-0 flex-col justify-between rounded-3xl border border-line bg-surface/80 p-3 shadow-card backdrop-blur-xl xl:flex"
    >
      {/* Top navigation group */}
      <div className="flex flex-col gap-2">
        <span className="px-2.5 pt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-ink-dim">
          Cockpit
        </span>
        <nav aria-label="Section links" className="flex flex-col gap-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;

            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onSelectSection(item.id)}
                className={cn(
                  "group relative flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-[13px] font-medium transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                  active
                    ? "text-ink"
                    : "text-ink-muted hover:bg-surface-inset/70 hover:text-ink",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-nav-pill"
                    aria-hidden="true"
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-0 rounded-xl border border-line-strong bg-surface-strong/95 shadow-card"
                  />
                )}
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "relative z-10 h-4 w-4 shrink-0 transition-colors",
                    active
                      ? "text-focus-text"
                      : "text-ink-dim group-hover:text-ink-muted",
                  )}
                />
                <span className="relative z-10 min-w-0 flex-1 truncate">
                  {item.label}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="relative z-10 h-1.5 w-1.5 shrink-0 rounded-full bg-focus shadow-glow-focus"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Match Pass card */}
      <button
        type="button"
        onClick={() => onSelectSection("home")}
        className={cn(
          "group relative overflow-hidden rounded-2xl border border-line bg-surface-inset/85 p-3 text-left transition-colors",
          "hover:border-line-strong hover:bg-surface-strong/90",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold tracking-tight text-ink">
            Krikbuzz Pass
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-extrabold tracking-[0.12em]",
              status.badge,
            )}
          >
            <span
              aria-hidden="true"
              className={cn("h-1.5 w-1.5 rounded-full", status.dot)}
            />
            {status.label}
          </span>
        </div>

        <p className="mt-1 truncate text-[11px] text-ink-muted">
          Mumbai vs Punjab
        </p>
        <p className="mt-0.5 text-[10px] font-semibold text-ink-dim tabular">
          {score
            ? `${score.runs}/${score.wickets} · ${score.overs} ov`
            : "Awaiting toss"}
        </p>

        {/* Mini tilted metallic pass graphic */}
        <div
          aria-hidden="true"
          className="relative mt-3 h-16 overflow-hidden rounded-xl border border-line-strong bg-gradient-to-br from-canvas-elevated via-surface-strong to-brand-soft p-2.5 shadow-card transition-transform duration-300 -rotate-3 translate-y-0.5 group-hover:-rotate-1 group-hover:translate-y-0"
        >
          <svg
            viewBox="0 0 160 64"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
            fill="none"
          >
            <path
              d="M-8 54 C 36 18, 92 60, 168 10"
              stroke="var(--t-brand)"
              strokeWidth="1.2"
            />
            <path
              d="M-12 62 C 44 28, 108 66, 172 22"
              stroke="var(--t-focus)"
              strokeWidth="0.9"
              strokeOpacity="0.6"
            />
          </svg>

          <div className="relative z-10 flex h-full flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="h-3.5 w-5 rounded-[3px] border border-brand/45 bg-brand-soft" />
              <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-ink-dim">
                T20
              </span>
            </div>
            <div className="flex items-end justify-between">
              <span className="text-[10px] font-black tracking-[0.16em] text-ink">
                KB
              </span>
              <span className="text-[9px] font-semibold tracking-[0.08em] text-focus-text tabular">
                {score ? `INN ${score.innings}` : "PASS"}
              </span>
            </div>
          </div>
        </div>
      </button>
    </aside>
  );
}
