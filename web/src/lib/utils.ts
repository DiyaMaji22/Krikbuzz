import type { BallMessage, OutcomeKind, ThemeId } from "../types";

export const MATCH_ID = "demo";
export const TOTAL_INNINGS_BALLS = 120;
export const MOMENTUM_SLOTS = 24;
export const THEME_ORDER: readonly ThemeId[] = [
  "obsidian-silver",
  "alabaster-silver",
  "sky-daylight",
];
export const THEME_LABELS: Record<ThemeId, string> = {
  "obsidian-silver": "Obsidian",
  "alabaster-silver": "Silver",
  "sky-daylight": "Daylight",
};

const AVATAR_CLASSES = [
  "bg-brand text-brand-ink",
  "bg-complement text-complement-ink",
  "bg-focus text-focus-ink",
  "bg-brand-deep text-brand-ink",
  "bg-extra text-complement-ink",
] as const;

const OUTCOME_CHIP_CLASSES: Record<OutcomeKind, string> = {
  dot: "border-line bg-dot text-ink-muted",
  run: "border-run/35 bg-brand-soft text-ink",
  four: "border-four/60 bg-four text-brand-ink shadow-glow-brand",
  six: "border-six/60 bg-six text-complement-ink shadow-glow-complement",
  wicket: "border-wicket/70 bg-wicket text-white",
  extra: "border-extra/60 bg-extra text-complement-ink",
};

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

export function initials(name: string): string {
  const clean = name.trim();
  if (!clean) return "?";
  const parts = clean.split(/\s+/);
  const first = parts[0]?.[0] ?? "?";
  const second = parts[1]?.[0] ?? "";
  return (first + second).toUpperCase();
}

export function avatarBgClass(name: string): string {
  let sum = 0;
  for (let i = 0; i < name.length; i += 1) {
    sum += name.charCodeAt(i);
  }
  return AVATAR_CLASSES[Math.abs(sum) % AVATAR_CLASSES.length] ?? AVATAR_CLASSES[0];
}

export function outcomeOf(
  ball: Pick<BallMessage, "wicket" | "extra" | "runs">,
): { label: string; kind: OutcomeKind } {
  if (ball.wicket) return { label: "W", kind: "wicket" };
  if (ball.extra === "wide") return { label: "Wd", kind: "extra" };
  if (ball.extra === "noball") return { label: "Nb", kind: "extra" };
  if (ball.runs === 6) return { label: "6", kind: "six" };
  if (ball.runs === 4) return { label: "4", kind: "four" };
  if (ball.runs === 0) return { label: "•", kind: "dot" };
  return { label: String(ball.runs), kind: "run" };
}

export function outcomeChipClass(kind: OutcomeKind): string {
  return OUTCOME_CHIP_CLASSES[kind];
}

export function legalBallsFromOvers(overs: string): number {
  const [completed = "0", balls = "0"] = overs.split(".");
  const o = Number(completed);
  const b = Number(balls);
  if (!Number.isFinite(o) || !Number.isFinite(b)) return 0;
  return Math.max(0, Math.min(TOTAL_INNINGS_BALLS, Math.trunc(o) * 6 + Math.trunc(b)));
}

export function formatFallbackCommentary(ball: BallMessage): string {
  if (ball.wicket) return `${ball.bowler} to ${ball.batter}, OUT!`;
  if (ball.extra === "wide") return `${ball.bowler} to ${ball.batter}, wide`;
  if (ball.extra === "noball") return `${ball.bowler} to ${ball.batter}, no ball`;
  return `${ball.bowler} to ${ball.batter}, ${ball.runs} run${ball.runs === 1 ? "" : "s"}`;
}
