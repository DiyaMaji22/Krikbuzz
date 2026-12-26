import { Ball, db, lastBall } from "./db";
import { bucketLabels, bucketOf, isInningsOver, MAX_LEGAL_BALLS, pointsFor } from "./scoring";

const overFilter = "matchId=? AND cycle=? AND innings=? AND overNo=?";

export function settleOver({ matchId, cycle, innings, overNo }: Ball): void {
  const key = [matchId, cycle, innings, overNo];
  const { runs } = db.prepare(`SELECT SUM(runs) runs FROM balls WHERE ${overFilter}`).get(...key) as unknown as { runs: number };
  const update = db.prepare(`UPDATE predictions SET points=? WHERE bucket=? AND ${overFilter}`);
  bucketLabels.forEach((_label, bucket) => update.run(pointsFor(bucket, bucketOf(runs)), bucket, ...key));
}

export function clearUnsettledAfter(matchId: string, cycle: number, innings: number, overNo: number): void {
  db.prepare("DELETE FROM predictions WHERE matchId=? AND cycle=? AND innings=? AND overNo>? AND points IS NULL")
    .run(matchId, cycle, innings, overNo);
}

export function clearPriorCycles(matchId: string, newCycle: number): void {
  db.prepare("DELETE FROM predictions WHERE matchId=? AND cycle<? AND points IS NULL")
    .run(matchId, newCycle);
}

// Derived from stored balls so every instance agrees on what is locked
export function nextOver(matchId: string): { cycle: number; innings: number; over: number } | null {
  const last = lastBall(matchId);
  if (!last) return { cycle: 1, innings: 1, over: 1 };
  if (isInningsOver(last)) {
    return { cycle: last.innings === 2 ? last.cycle + 1 : last.cycle, innings: 3 - last.innings, over: 1 };
  }
  const next = last.overNo + 1;
  return next > MAX_LEGAL_BALLS / 6 ? null : { cycle: last.cycle, innings: last.innings, over: next };
}

export const predictionsBy = (userId: number, matchId: string) => db.prepare(`SELECT cycle, innings, overNo AS "over", bucket, points
  FROM predictions WHERE userId=? AND matchId=? ORDER BY cycle DESC, innings DESC, overNo DESC LIMIT 5`)
  .all(userId, matchId).map((row) => ({ ...row, bucket: bucketLabels[Number(row.bucket)] }));

export const leaderboard = (matchId: string) => db.prepare(`SELECT u.name, SUM(p.points) points
  FROM predictions p JOIN users u ON u.id=p.userId WHERE p.matchId=? AND p.points IS NOT NULL
  GROUP BY u.id ORDER BY points DESC, u.name LIMIT 20`).all(matchId);
