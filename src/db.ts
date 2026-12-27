import { DatabaseSync } from "node:sqlite";
import { chaseStatus } from "./scoring";

export const db = new DatabaseSync(process.env.DB_PATH ?? "krikbuzz.db");
db.exec("PRAGMA busy_timeout = 5000;");
db.exec(`
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, name TEXT, hash TEXT, role TEXT);
CREATE TABLE IF NOT EXISTS balls(seq INTEGER PRIMARY KEY AUTOINCREMENT, matchId TEXT, cycle INT, innings INT, overNo INT,
  ballNo INT, batter TEXT, bowler TEXT, batterRuns INT, runs INT, extra TEXT, wicket INT,
  totalRuns INT, totalWickets INT, totalLegal INT, target INT, commentary TEXT);
CREATE INDEX IF NOT EXISTS ballsByOver ON balls(matchId,cycle,innings,overNo);
CREATE TABLE IF NOT EXISTS predictions(userId INT, matchId TEXT, cycle INT, innings INT, overNo INT, bucket INT, points INT,
  PRIMARY KEY(userId,matchId,cycle,innings,overNo));
CREATE INDEX IF NOT EXISTS predictionsByOver ON predictions(matchId,cycle,innings,overNo);
CREATE TABLE IF NOT EXISTS summaries(matchId TEXT PRIMARY KEY, data TEXT);
CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY, matchId TEXT, name TEXT, text TEXT);
`);

export interface Ball {
  seq: number; matchId: string; cycle: number; innings: number; overNo: number; over: number; ballNo: number;
  batter: string; bowler: string; batterRuns: number; runs: number; extra: "wide" | "noball" | null;
  wicket: 0 | 1; totalRuns: number; totalWickets: number; totalLegal: number; target: number | null; commentary: string | null;
}

export function transaction<T>(fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try { db.exec("ROLLBACK"); } catch {}
    throw error;
  }
}

const select = `SELECT *, overNo AS "over" FROM balls WHERE matchId=?`;
export const ballsSince = (matchId: string, since: number, limit?: number) =>
  (limit === undefined
    ? db.prepare(`${select} AND seq>? ORDER BY seq`).all(matchId, since)
    : db.prepare(`${select} AND seq>? ORDER BY seq LIMIT ?`).all(matchId, since, limit)) as unknown as Ball[];
export const lastBall = (matchId: string) =>
  db.prepare(`${select} ORDER BY seq DESC LIMIT 1`).get(matchId) as unknown as Ball | undefined;

export const scoreAt = (ball: Ball, teams?: readonly [string, string]) => ({
  innings: ball.innings, target: ball.target, status: chaseStatus(ball, teams), runs: ball.totalRuns, wickets: ball.totalWickets,
  overs: `${Math.floor(ball.totalLegal / 6)}.${ball.totalLegal % 6}`,
  runRate: ball.totalLegal ? Number(((ball.totalRuns * 6) / ball.totalLegal).toFixed(2)) : 0,
});
