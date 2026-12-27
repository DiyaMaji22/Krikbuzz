import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  MapPin,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useMemo, useState, type MouseEvent } from "react";
import {
  THEME_LABELS,
  THEME_ORDER,
  TOTAL_INNINGS_BALLS,
  cn,
  legalBallsFromOvers,
} from "../lib/utils";
import type { Match, MatchCategory, ThemeId } from "../types";
import { Button } from "./ui/primitives";

export interface MatchSelectorProps {
  matches: Match[];
  loading: boolean;
  selectedIds: string[];
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  onToggleSelect: (matchId: string) => void;
  onSelectAll: (ids: string[]) => void;
  onClearSelection: () => void;
  onEnterMatches: (primaryMatchId?: string) => void;
}

type FilterId = "All" | MatchCategory | "Chasing";

const FILTER_OPTIONS: readonly FilterId[] = [
  "All",
  "Franchise",
  "International",
  "Legends",
  "Chasing",
];

const THEME_ICONS: Record<ThemeId, typeof Sun> = {
  "obsidian-silver": Moon,
  "alabaster-silver": Sparkles,
  "sky-daylight": Sun,
};

function getMatchTeams(match: Match): [string, string] {
  if (match.teams && match.teams[0].trim()) {
    return [match.teams[0].trim(), match.teams[1].trim()];
  }
  const parts = match.title.split(/\s+(?:v|vs\.?)\s+/i);
  const first = parts[0]?.trim();
  const second = parts[1]?.trim();
  if (first && second) return [first, second];
  return [match.title, ""];
}

function isMatchChasing(match: Match): boolean {
  return (
    match.score !== null &&
    (match.score.innings === 2 || match.score.target !== null)
  );
}

function getChaseLabel(match: Match): string | null {
  const { score } = match;
  if (!score) return null;
  if (score.target !== null) {
    if (score.status) return score.status;
    const needed = Math.max(0, score.target - score.runs);
    const ballsLeft = Math.max(
      0,
      TOTAL_INNINGS_BALLS - legalBallsFromOvers(score.overs),
    );
    if (needed === 0) return `Target ${score.target} reached`;
    return `Need ${needed} off ${ballsLeft} · T ${score.target}`;
  }
  if (score.innings === 2) {
    return score.status ?? "Chasing";
  }
  return null;
}

function SkeletonCard() {
  return (
    <div
      aria-hidden="true"
      className="flex h-[228px] flex-col rounded-3xl border border-line bg-surface/55 p-5 shadow-card backdrop-blur-xl animate-pulse motion-reduce:animate-none"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-5 w-20 rounded-full bg-surface-inset" />
          <div className="h-5 w-14 rounded-full bg-surface-inset" />
        </div>
        <div className="h-5 w-5 rounded-md bg-surface-inset" />
      </div>
      <div className="mt-3 h-3 w-36 rounded-full bg-surface-inset" />
      <div className="mt-4 space-y-2">
        <div className="h-5 w-44 rounded-lg bg-surface-inset" />
        <div className="h-4 w-36 rounded-lg bg-surface-inset" />
      </div>
      <div className="mt-auto flex items-end justify-between border-t border-line/70 pt-4">
        <div className="space-y-1.5">
          <div className="h-7 w-24 rounded-lg bg-surface-inset" />
          <div className="h-3 w-28 rounded-full bg-surface-inset" />
        </div>
        <div className="h-8 w-22 rounded-full bg-surface-inset" />
      </div>
    </div>
  );
}

export function MatchSelector({
  matches,
  loading,
  selectedIds,
  theme,
  onThemeChange,
  onToggleSelect,
  onSelectAll,
  onClearSelection,
  onEnterMatches,
}: MatchSelectorProps) {
  const reducedMotion = useReducedMotion();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterId>("All");

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const filterCounts = useMemo(() => {
    const counts: Record<FilterId, number> = {
      All: matches.length,
      Franchise: 0,
      International: 0,
      Legends: 0,
      Chasing: 0,
    };
    for (const match of matches) {
      if (match.category) counts[match.category] += 1;
      if (isMatchChasing(match)) counts.Chasing += 1;
    }
    return counts;
  }, [matches]);

  const filteredMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((match) => {
      if (filter === "Chasing") {
        if (!isMatchChasing(match)) return false;
      } else if (filter !== "All") {
        if (match.category !== filter) return false;
      }

      if (!q) return true;
      const [teamA, teamB] = getMatchTeams(match);
      const haystack = [
        match.id,
        match.title,
        teamA,
        teamB,
        match.venue ?? "",
        match.category ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [matches, filter, query]);

  const visibleIds = useMemo(
    () => filteredMatches.map((m) => m.id),
    [filteredMatches],
  );
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));
  const liveCount = useMemo(
    () => matches.filter((m) => m.status.toLowerCase() === "live").length,
    [matches],
  );
  const hasActiveFilter = query.trim().length > 0 || filter !== "All";

  const handleCardClick = (
    event: MouseEvent<HTMLElement>,
    matchId: string,
  ) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest("[data-card-action]")) return;
    onToggleSelect(matchId);
  };

  const handleResetFilters = () => {
    setQuery("");
    setFilter("All");
  };

  const springTransition = reducedMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 420, damping: 32 };

  return (
    <div className="relative flex min-h-screen w-full flex-col text-ink">
      {/* Minimal frosted top header */}
      <header className="sticky top-0 z-30">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-canvas/70 via-canvas/25 to-transparent"
        />
        <div className="relative mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <img
              src="/icon.svg"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 rounded-full ring-1 ring-line-strong"
            />
            <span className="text-[12px] font-bold uppercase tracking-[0.22em] text-ink select-none sm:text-[13px]">
              Krikbuzz
            </span>
            <span
              role="status"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface/65 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted shadow-card backdrop-blur-xl tabular"
            >
              <span className="relative flex h-1.5 w-1.5 shrink-0 items-center justify-center">
                <span
                  aria-hidden="true"
                  className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success/75 motion-reduce:animate-none"
                />
                <span
                  aria-hidden="true"
                  className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success"
                />
              </span>
              {loading && matches.length === 0
                ? "SYNCING"
                : `${liveCount || matches.length} LIVE`}
            </span>
          </div>

          {/* Theme switcher */}
          <div
            role="radiogroup"
            aria-label="Theme switcher"
            className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-line bg-surface/65 p-1 shadow-card backdrop-blur-xl"
          >
            {THEME_ORDER.map((id) => {
              const active = theme === id;
              const Icon = THEME_ICONS[id];
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={`${THEME_LABELS[id]} theme`}
                  onClick={() => onThemeChange(id)}
                  className={cn(
                    "relative inline-flex h-7 items-center justify-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium tracking-tight transition-colors sm:px-3",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                    active ? "text-ink" : "text-ink-muted hover:text-ink",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="selector-theme-pill"
                      aria-hidden="true"
                      transition={springTransition}
                      className="absolute inset-0 rounded-full border border-line-strong bg-surface-strong/90 shadow-card"
                    />
                  )}
                  <Icon
                    className="relative z-10 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="relative z-10 hidden sm:inline">
                    {THEME_LABELS[id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main arena selector content */}
      <main
        className={cn(
          "relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 pt-6 sm:px-6 sm:pt-10 lg:px-8",
          selectedIds.length > 0 ? "pb-32" : "pb-16",
        )}
      >
        {/* Editorial hero heading */}
        <motion.section
          aria-labelledby="match-selector-heading"
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 280, damping: 28 }
          }
          className="max-w-3xl"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-ink-dim">
            Live Match Centres
          </p>
          <h1
            id="match-selector-heading"
            className="mt-2.5 text-4xl font-semibold tracking-tight text-ink sm:text-5xl lg:text-[58px] lg:leading-[1.06]"
          >
            Choose your match.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
            Search 15 live T20 centres or check multiple fixtures to jump
            between them instantaneously.
          </p>
        </motion.section>

        {/* Search + category filter pills */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 280, damping: 28, delay: 0.05 }
          }
          className="mt-8 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="relative w-full lg:max-w-md">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-dim"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search team, venue, or ID…"
              aria-label="Search live matches"
              className={cn(
                "h-11 w-full rounded-full border border-line bg-surface/65 pl-11 pr-10 text-sm text-ink placeholder:text-ink-dim shadow-card backdrop-blur-xl transition-colors",
                "hover:border-line-strong focus-visible:border-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/50",
              )}
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-inset hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Filter matches"
            className="flex flex-wrap items-center gap-1 rounded-2xl border border-line bg-surface/60 p-1 shadow-card backdrop-blur-xl sm:rounded-full"
          >
            {FILTER_OPTIONS.map((option) => {
              const active = filter === option;
              const count = filterCounts[option];
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(option)}
                  className={cn(
                    "relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium tracking-tight transition-colors sm:px-3.5",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                    active ? "text-ink" : "text-ink-muted hover:text-ink",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="match-filter-pill"
                      aria-hidden="true"
                      transition={springTransition}
                      className="absolute inset-0 rounded-full border border-line-strong bg-surface-strong/90 shadow-card"
                    />
                  )}
                  <span className="relative z-10">{option}</span>
                  <span
                    className={cn(
                      "relative z-10 text-[10px] tabular",
                      active ? "text-ink-muted" : "text-ink-dim",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Helper row: count + batch select actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <p role="status" aria-live="polite" className="tabular">
            <span className="font-semibold text-ink">
              {filteredMatches.length}
            </span>{" "}
            {filteredMatches.length === 1 ? "fixture" : "fixtures"}
            {hasActiveFilter && matches.length > 0 && (
              <span className="text-ink-dim"> of {matches.length}</span>
            )}
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={visibleIds.length === 0 || allVisibleSelected}
              onClick={() => onSelectAll(visibleIds)}
              className="font-medium text-ink-muted transition-colors hover:text-ink disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded-md px-1"
            >
              Select visible
            </button>
            <span aria-hidden="true" className="text-line-strong">
              ·
            </span>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={onClearSelection}
              className="font-medium text-ink-muted transition-colors hover:text-ink disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded-md px-1"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Responsive 3-column bento grid */}
        {loading && matches.length === 0 ? (
          <section
            aria-label="Loading fixtures"
            className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {Array.from({ length: 6 }, (_, index) => (
              <SkeletonCard key={index} />
            ))}
          </section>
        ) : filteredMatches.length === 0 ? (
          <motion.section
            aria-label="No matching fixtures"
            initial={reducedMotion ? false : { opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={springTransition}
            className="mt-6 flex flex-col items-center justify-center rounded-3xl border border-dashed border-line-strong bg-surface/55 px-6 py-16 text-center shadow-card backdrop-blur-xl"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-surface-inset text-ink-muted">
              <Search className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold tracking-tight text-ink">
              No fixtures match your filter
            </h2>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-ink-muted">
              Try searching for a different franchise, venue, or match ID, or
              reset filters to see every live centre.
            </p>
            {hasActiveFilter && (
              <Button
                variant="outline"
                shape="pill"
                size="sm"
                className="mt-5"
                onClick={handleResetFilters}
              >
                Clear search
              </Button>
            )}
          </motion.section>
        ) : (
          <section
            aria-label="Available live matches"
            className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {filteredMatches.map((match) => {
                const selected = selectedSet.has(match.id);
                const [teamA, teamB] = getMatchTeams(match);
                const chaseLabel = getChaseLabel(match);
                const isLive = match.status.toLowerCase() === "live";
                const inningsLabel = match.score
                  ? match.score.innings === 2
                    ? "2nd Inn"
                    : "1st Inn"
                  : null;

                return (
                  <motion.article
                    key={match.id}
                    layout={!reducedMotion}
                    initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                    transition={springTransition}
                    onClick={(event) => handleCardClick(event, match.id)}
                    className={cn(
                      "group relative flex cursor-pointer flex-col rounded-3xl border bg-surface/65 p-5 shadow-card backdrop-blur-xl transition-colors",
                      selected
                        ? "border-line-strong bg-surface-strong/75 ring-1 ring-focus/40"
                        : "border-line hover:border-line-strong hover:bg-surface/80",
                    )}
                  >
                    {/* Top row: status/category/innings + accessible checkbox */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-inset/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                          <span className="relative flex h-1.5 w-1.5 shrink-0 items-center justify-center">
                            {isLive && (
                              <span
                                aria-hidden="true"
                                className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success/75 motion-reduce:animate-none"
                              />
                            )}
                            <span
                              aria-hidden="true"
                              className={cn(
                                "relative inline-flex h-1.5 w-1.5 rounded-full",
                                isLive ? "bg-success" : "bg-ink-dim",
                              )}
                            />
                          </span>
                          {match.category ?? (isLive ? "Live" : match.status)}
                        </span>

                        {inningsLabel && (
                          <span className="inline-flex items-center rounded-full border border-line bg-surface-inset/50 px-2 py-0.5 text-[10px] font-medium tracking-wide text-ink-dim">
                            {inningsLabel}
                          </span>
                        )}
                      </div>

                      <label
                        data-card-action="select"
                        className="relative inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center"
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => onToggleSelect(match.id)}
                          aria-label={`Select ${teamB ? `${teamA} versus ${teamB}` : teamA}`}
                          className="peer sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={cn(
                            "inline-flex h-5 w-5 items-center justify-center rounded-md border transition-colors",
                            "peer-focus-visible:ring-2 peer-focus-visible:ring-focus peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-canvas",
                            selected
                              ? "border-focus bg-focus text-focus-ink shadow-glow-focus"
                              : "border-line-strong bg-surface-inset/70 text-transparent group-hover:border-ink-muted",
                          )}
                        >
                          <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                        </span>
                      </label>
                    </div>

                    {/* Venue micro-label */}
                    <p className="mt-3 flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-ink-dim">
                      <MapPin
                        className="h-3 w-3 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {match.venue ?? match.id.toUpperCase()}
                      </span>
                    </p>

                    {/* Matchup heading */}
                    <div className="mt-2.5 space-y-0.5">
                      <h2 className="truncate text-lg font-semibold tracking-tight text-ink">
                        {teamA}
                      </h2>
                      {teamB && (
                        <p className="truncate text-sm font-medium text-ink-muted">
                          <span className="mr-1.5 text-[11px] font-normal uppercase tracking-wider text-ink-dim">
                            vs
                          </span>
                          {teamB}
                        </p>
                      )}
                    </div>

                    {/* Chase pill when in 2nd innings / target set */}
                    {chaseLabel && (
                      <div className="mt-3">
                        <span className="inline-flex max-w-full items-center truncate rounded-full border border-focus/30 bg-focus-soft px-2.5 py-0.5 text-[11px] font-semibold tracking-tight text-focus-text tabular">
                          {chaseLabel}
                        </span>
                      </div>
                    )}

                    {/* Score & quick watch action */}
                    <div className="mt-auto flex items-end justify-between gap-3 border-t border-line/70 pt-4">
                      {match.score ? (
                        <div className="min-w-0">
                          <p className="text-2xl font-bold leading-none tracking-tight text-ink tabular">
                            {match.score.runs}/{match.score.wickets}
                          </p>
                          <p className="mt-1.5 flex items-center gap-2 text-[11px] font-medium text-ink-muted tabular">
                            <span>{match.score.overs} ov</span>
                            <span aria-hidden="true" className="text-ink-dim">
                              ·
                            </span>
                            <span>
                              CRR {match.score.runRate.toFixed(2)}
                            </span>
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs font-medium text-ink-dim">
                          Awaiting first ball
                        </p>
                      )}

                      <button
                        type="button"
                        data-card-action="watch"
                        onClick={(event) => {
                          event.stopPropagation();
                          if (!selected) {
                            onToggleSelect(match.id);
                          }
                          onEnterMatches(match.id);
                        }}
                        aria-label={`Watch ${teamB ? `${teamA} versus ${teamB}` : teamA}`}
                        className={cn(
                          "inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-semibold tracking-tight transition-colors",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                          selected
                            ? "border-transparent bg-complement text-complement-ink shadow-glow-complement hover:bg-complement-bright"
                            : "border-line-strong bg-surface-inset/80 text-ink hover:border-ink-muted hover:bg-surface-strong",
                        )}
                      >
                        <span>Watch</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </section>
        )}
      </main>

      {/* Floating bottom multi-select dock */}
      <AnimatePresence>
        {selectedIds.length > 0 && (
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.96 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.96 }}
            transition={
              reducedMotion
                ? { duration: 0.15 }
                : { type: "spring", stiffness: 420, damping: 30 }
            }
            className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4"
          >
            <div
              role="region"
              aria-label="Selected matches action dock"
              aria-live="polite"
              className="pointer-events-auto flex items-center gap-3 rounded-full border border-line-strong bg-surface-strong/92 py-2 pl-5 pr-2 shadow-card backdrop-blur-2xl sm:gap-5 sm:pl-6"
            >
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-focus shadow-glow-focus"
                />
                <span className="text-xs font-semibold tracking-tight text-ink tabular sm:text-sm">
                  {selectedIds.length}{" "}
                  {selectedIds.length === 1 ? "match" : "matches"} selected
                </span>
              </div>

              <button
                type="button"
                onClick={onClearSelection}
                className="rounded-full px-2 py-1 text-xs font-medium text-ink-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                Clear
              </button>

              <Button
                variant="complement"
                shape="pill"
                size="md"
                onClick={() => onEnterMatches()}
                className="h-9 px-4 text-xs sm:h-10 sm:px-5 sm:text-sm"
              >
                <span>Enter Arena</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
