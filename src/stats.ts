import { Ball, db, lastBall, scoreAt } from "./db";
import { Intent, writeLine } from "./llm";

const inningsFilter = "matchId=? AND cycle=? AND innings=?";
const keyOf = (ball: Ball) => [ball.matchId, ball.cycle, ball.innings];
const columns = { batter: "batterRuns", bowler: "wicket" } as const;
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const lastSummarySeq = new Map<string, number>();

function leader(ball: Ball, role: keyof typeof columns): string {
  const rows = db.prepare(`SELECT ${role} player, SUM(${columns[role]}) total FROM balls WHERE ${inningsFilter}
    GROUP BY ${role} HAVING total>0 ORDER BY total DESC`).all(...keyOf(ball)) as unknown as { player: string; total: number }[];
  if (!rows.length) return "";
  const names = rows.filter((r) => r.total === rows[0].total).map((r) => r.player).join(" and ");
  const total = rows[0].total;
  const unit = role === "bowler" ? "wicket" : "run";
  return `${names} with ${total} ${unit}${total === 1 ? "" : "s"}`;
}

function overRuns(ball: Ball, overNo: number): number {
  const row = db.prepare(`SELECT SUM(runs) runs FROM balls WHERE ${inningsFilter} AND overNo=?`)
    .get(...keyOf(ball), overNo) as unknown as { runs: number | null };
  return row.runs ?? 0;
}

function playerFigures(ball: Ball, question: string): string | null {
  const rows = db.prepare(`SELECT batter, bowler, batterRuns, runs, wicket, extra FROM balls WHERE ${inningsFilter}`)
    .all(...keyOf(ball)) as unknown as Ball[];
  const named = [...new Set(rows.flatMap((r) => [r.batter, r.bowler]))]
    .filter((name) => new RegExp(`\\b${escapeRegExp(name)}\\b`, "i").test(question));
  if (named.length !== 1) return null;
  const [name] = named;
  const faced = rows.filter((r) => r.batter === name);
  const bowled = rows.filter((r) => r.bowler === name);
  const total = (list: Ball[], field: "batterRuns" | "runs" | "wicket") => list.reduce((sum, r) => sum + r[field], 0);
  return faced.length
    ? `${name}: ${total(faced, "batterRuns")} runs from ${faced.filter((r) => r.extra !== "wide").length} balls.`
    : `${name}: ${total(bowled, "wicket")} wickets for ${total(bowled, "runs")} runs.`;
}

function partnership(ball: Ball): number {
  const fall = db.prepare(`SELECT totalRuns FROM balls WHERE ${inningsFilter} AND wicket=1 ORDER BY seq DESC LIMIT 1`)
    .get(...keyOf(ball)) as unknown as { totalRuns: number } | undefined;
  return ball.totalRuns - (fall?.totalRuns ?? 0);
}

export function currentPlayers(matchId: string): string[] {
  const latest = lastBall(matchId);
  if (!latest) return [];
  const rows = db.prepare(`SELECT batter, bowler FROM balls WHERE ${inningsFilter}`)
    .all(...keyOf(latest)) as unknown as { batter: string; bowler: string }[];
  return [...new Set(rows.flatMap((r) => [r.batter, r.bowler]))];
}

export function answer(matchId: string, intent: Intent, question: string, teamLabels?: readonly [string, string]): string {
  const refusal = "I can't answer that from the current innings data.";
  const latest = lastBall(matchId);
  if (!latest || intent === "unknown") return refusal;
  switch (intent) {
    case "score": {
      const score = scoreAt(latest, teamLabels);
      return `${score.runs}/${score.wickets} after ${score.overs} overs, run rate ${score.runRate}.${score.status ? ` ${score.status}.` : ""}`;
    }
    case "run_rate":
      return `The current run rate is ${scoreAt(latest).runRate}.`;
    case "partnership":
      return `The current partnership is worth ${partnership(latest)} runs.`;
    case "player":
      return playerFigures(latest, question) ?? refusal;
    case "top_scorer": {
      const top = leader(latest, "batter");
      return top ? `Top scorer this innings: ${top}.` : "No batter has scored yet.";
    }
    case "top_wicket_taker": {
      const top = leader(latest, "bowler");
      return top ? `Most wickets this innings: ${top}.` : "No wickets yet this innings.";
    }
    case "last_over": {
      const completed = Math.floor(latest.totalLegal / 6);
      return completed ? `Over ${completed} went for ${overRuns(latest, completed)} runs.` : "No over is complete yet.";
    }
  }
}

export function latestSummary(matchId: string) {
  const row = db.prepare("SELECT data FROM summaries WHERE matchId=?").get(matchId) as unknown as { data: string } | undefined;
  return row && (JSON.parse(row.data) as { type: string; headline: string; highlights: string[] });
}

export async function summarize(last: Ball, useLlm = true, teamLabels?: readonly [string, string]): Promise<{ headline: string; highlights: string[]; applied: boolean }> {
  const best = db.prepare(`SELECT overNo, SUM(runs) runs FROM balls WHERE ${inningsFilter}
    GROUP BY overNo ORDER BY runs DESC, overNo ASC LIMIT 1`).get(...keyOf(last)) as unknown as { overNo: number; runs: number };
  const highlights = [
    `Top scorer: ${leader(last, "batter") || "none"}`,
    `Most wickets: ${leader(last, "bowler") || "none"}`,
    `Biggest over: over ${best.overNo}, ${best.runs} runs`,
  ];
  const fallbackHeadline = `Innings ${last.innings} complete: ${last.totalRuns}/${last.totalWickets}`;
  const isStale = () => last.seq <= (lastSummarySeq.get(last.matchId) ?? -1);
  const line = useLlm && !isStale()
    ? await writeLine("Write one short headline for this cricket innings. No digits or numbers.",
      highlights.join("; "), fallbackHeadline)
    : fallbackHeadline;
  const { status } = scoreAt(last, teamLabels);
  const headline = status ? `${status}. ${line}` : line;
  if (isStale()) return { headline, highlights, applied: false };
  lastSummarySeq.set(last.matchId, last.seq);
  db.prepare("INSERT OR REPLACE INTO summaries VALUES(?,?)")
    .run(last.matchId, JSON.stringify({ type: "summary", headline, highlights }));
  return { headline, highlights, applied: true };
}
