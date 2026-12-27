import { Ball, db, lastBall, transaction } from "./db";
import { commentate, fallbackLine, isAiCommentaryEnabled } from "./llm";
import { clearPriorCycles, clearUnsettledAfter, settleOver } from "./predictions";
import { isInningsOver } from "./scoring";
import { summarize } from "./stats";

// Roughly two hours of replay, so history stays bounded
const KEEP_CYCLES = 12;
const teams: [string[], string[]] = [
  ["Arjun", "Dev", "Kabir", "Ishan", "Rohan", "Vivaan", "Aarav", "Neel", "Yash", "Zaid", "Om"],
  ["Farhan", "Gurpreet", "Harsh", "Imran", "Jai", "Karan", "Lakshya", "Manav", "Nikhil", "Parth", "Ravi"],
];
const outcomes = [0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 4, 4, 6, "W", "wide", "noball"] as const;

export type SimEvent =
  | { type: "ball" | "commentary"; ball: Ball }
  | { type: "summary"; headline: string; highlights: string[] };

export function createSimulator(matchId: string, publish: (event: SimEvent) => void,
  hasViewers: () => boolean = () => true, random: () => number = Math.random,
  rosters: [string[], string[]] = teams, teamLabels?: readonly [string, string]) {
  // A restart opens a new cycle, so in-memory batting state never needs recovery
  let cycle = transaction(() => {
    const next = (lastBall(matchId)?.cycle ?? 0) + 1;
    clearPriorCycles(matchId, next);
    return next;
  });
  let innings = 1, runs = 0, legal = 0, wickets = 0, striker = 0, partner = 1;
  let target: number | null = null;

  function bowl(): Ball {
    const batting = rosters[innings - 1], bowling = rosters[2 - innings];
    const outcome = outcomes[Math.floor(random() * outcomes.length)];
    const extra = outcome === "wide" || outcome === "noball" ? outcome : null;
    const batterRuns = typeof outcome === "number" ? outcome : 0;
    const conceded = extra ? 1 : batterRuns;
    const wicket = outcome === "W" ? 1 : 0;
    const overNo = Math.floor(legal / 6) + 1;
    const ballNo = (legal % 6) + 1;
    const batter = batting[striker], bowler = bowling[10 - ((overNo - 1) % 5)];

    const nextRuns = runs + conceded;
    const nextWickets = wickets + wicket;
    const nextLegal = extra ? legal : legal + 1;
    const overComplete = !extra && nextLegal % 6 === 0;
    const { ball, inningsComplete } = transaction(() => {
      const inserted = db.prepare(`INSERT INTO balls(matchId,cycle,innings,overNo,ballNo,batter,bowler,batterRuns,runs,extra,wicket,
        totalRuns,totalWickets,totalLegal,target) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(matchId, cycle, innings, overNo, ballNo, batter, bowler, batterRuns, conceded, extra, wicket, nextRuns, nextWickets, nextLegal, target);
      const row = db.prepare(`SELECT *, overNo AS "over" FROM balls WHERE seq=?`).get(inserted.lastInsertRowid) as unknown as Ball | undefined;
      if (!row) throw new Error("Ball was not stored");
      const done = isInningsOver(row);
      if (overComplete || done) settleOver(row);
      if (done) {
        clearUnsettledAfter(matchId, row.cycle, row.innings, row.overNo);
        if (innings === 2) {
          db.prepare("DELETE FROM balls WHERE matchId=? AND cycle<=?").run(matchId, cycle + 1 - KEEP_CYCLES);
        }
      }
      return { ball: row, inningsComplete: done };
    });

    runs = nextRuns;
    wickets = nextWickets;
    legal = nextLegal;
    if (wicket) striker = Math.min(wickets + 1, 10);
    if (batterRuns % 2) [striker, partner] = [partner, striker];
    if (overComplete) [striker, partner] = [partner, striker];
    if (inningsComplete) {
      const nextTarget = innings === 1 ? runs + 1 : null;
      if (innings === 2) cycle++;
      innings = 3 - innings;
      target = nextTarget;
      runs = 0; legal = 0; wickets = 0; striker = 0; partner = 1;
    }

    publish({ type: "ball", ball });
    // No audience, no LLM quota spent
    void (hasViewers() ? commentate(ball) : Promise.resolve(fallbackLine(ball))).then((commentary) => {
      if (db.prepare("UPDATE balls SET commentary=? WHERE seq=?").run(commentary, ball.seq).changes > 0) {
        publish({ type: "commentary", ball: { ...ball, commentary } });
      }
    }).catch((error: unknown) => console.error("commentary publish:", error));
    if (inningsComplete) {
      void summarize(ball, hasViewers() && isAiCommentaryEnabled(), teamLabels)
        .then((summary) => {
          if (summary.applied) {
            publish({ type: "summary", headline: summary.headline, highlights: summary.highlights });
          }
        })
        .catch((error: unknown) => console.error("summary:", error));
    }
    return ball;
  }

  return bowl;
}
