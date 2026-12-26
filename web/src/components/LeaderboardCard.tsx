import { Trophy } from "lucide-react";
import type { LeaderboardEntry } from "../types";
import { cn } from "../lib/utils";
import { Avatar, Card, EmptyState, SectionHeader, StatusNote } from "./ui/primitives";

export interface LeaderboardCardProps {
  entries: LeaderboardEntry[];
  error: string | null;
}

const PODIUM_STYLES = new Map<number, string>([
  [1, "bg-focus-soft border-focus/40"],
  [2, "bg-brand-soft border-brand/30"],
  [3, "bg-complement-soft border-complement/30"],
]);

const RANK_TEXT_STYLES = new Map<number, string>([
  [1, "text-focus-text"],
  [2, "text-brand"],
  [3, "text-complement-bright"],
]);

export function LeaderboardCard({ entries, error }: LeaderboardCardProps) {
  return (
    <Card className="p-4 sm:p-5">
      <SectionHeader
        icon={<Trophy className="h-4 w-4" aria-hidden="true" />}
        title="Leaderboard"
        meta="Top 20 fans"
      />

      {error && (
        <StatusNote
          tone="error"
          message={error}
          className={entries.length > 0 ? "mb-3" : undefined}
        />
      )}

      {entries.length === 0 ? (
        !error && (
          <EmptyState
            icon={<Trophy className="h-5 w-5" aria-hidden="true" />}
            text="No scores settled yet — lock an over prediction to climb the board."
          />
        )
      ) : (
        <ol className="flex max-h-[320px] flex-col gap-1.5 overflow-y-auto pr-1 thin-scroll">
          {entries.map((entry, index) => {
            const rank = index + 1;
            const podium = PODIUM_STYLES.get(rank);
            const rankColor = RANK_TEXT_STYLES.get(rank) ?? "text-ink-dim";

            return (
              <li
                key={`${rank}-${entry.name}`}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-3 py-2 transition-colors",
                  podium ?? "border-line/70 bg-surface-inset",
                )}
              >
                <span className={cn("w-7 shrink-0 text-xs font-bold tabular", rankColor)}>
                  #{rank}
                </span>
                <Avatar name={entry.name} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                  {entry.name}
                </span>
                <span className="shrink-0 text-sm font-bold text-ink tabular">
                  {entry.points}{" "}
                  <span className="text-xs font-medium text-ink-muted">pts</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
