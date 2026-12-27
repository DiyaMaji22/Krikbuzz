export const bucketLabels = ["0-5", "6-10", "11+"] as const;
export const bucketOf = (runs: number): number => (runs <= 5 ? 0 : runs <= 10 ? 1 : 2);
export const pointsFor = (predicted: number, actual: number): number =>
  [10, 3][Math.abs(predicted - actual)] ?? 0;

export const teamNames = ["Mumbai Meteors", "Punjab Panthers"] as const;
export const MAX_LEGAL_BALLS = 120;
export const MAX_WICKETS = 10;

export interface InningsState { totalRuns: number; totalWickets: number; totalLegal: number; target: number | null }

export const isInningsOver = ({ totalRuns, totalWickets, totalLegal, target }: InningsState): boolean =>
  totalLegal === MAX_LEGAL_BALLS || totalWickets === MAX_WICKETS || (target !== null && totalRuns >= target);

const count = (value: number, noun: string) => `${value} ${noun}${value === 1 ? "" : "s"}`;

export function chaseStatus(state: InningsState, teams: readonly [string, string] = teamNames): string | null {
  const { totalRuns, totalWickets, totalLegal, target } = state;
  if (target === null) return null;
  const [defending, chasing] = teams;
  if (totalRuns >= target) return `${chasing} won by ${count(MAX_WICKETS - totalWickets, "wicket")}`;
  if (!isInningsOver(state)) {
    return `${chasing} need ${count(target - totalRuns, "run")} from ${count(MAX_LEGAL_BALLS - totalLegal, "ball")}`;
  }
  return totalRuns === target - 1 ? "Match tied" : `${defending} won by ${count(target - 1 - totalRuns, "run")}`;
}
