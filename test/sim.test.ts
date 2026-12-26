import assert from "node:assert/strict";
import { test } from "node:test";

process.env.DB_PATH = ":memory:";
delete process.env.LLM_API_KEY;

test("strike, innings rollover, chase, refusals and LLM outage", async () => {
  const { createSimulator } = await import("../src/sim.js");
  const { scoreAt } = await import("../src/db.js");
  const { answer } = await import("../src/stats.js");
  const { commentate, fallbackLine } = await import("../src/llm.js");
  const outcome = { dot: 0, single: 3, wicket: 13 };
  let pick = outcome.single;
  const bowl = createSimulator("demo", () => {}, () => false, () => (pick + 0.5) / 16);

  const first = bowl(), second = bowl();
  assert.notEqual(first.batter, second.batter);
  pick = outcome.dot;
  const rest = [bowl(), bowl(), bowl(), bowl()];
  assert.notEqual(bowl().batter, rest[3].batter);

  pick = outcome.wicket;
  let last = bowl();
  while (last.totalWickets < 10) last = bowl();
  assert.equal(last.innings, 1);
  const opener = bowl();
  assert.equal(opener.innings, 2);
  assert.equal(opener.target, 3);
  pick = outcome.single;
  bowl();
  bowl();
  assert.equal(scoreAt(bowl()).status, "Punjab Panthers won by 9 wickets");
  assert.equal(bowl().innings, 1);

  const refusal = "I can't answer that from the current innings data.";
  assert.equal(answer("demo", "unknown", "who wins?"), refusal);
  assert.equal(answer("demo", "player", "how is Sachin doing?"), refusal);
  assert.equal(await commentate(first), fallbackLine(first));
});
