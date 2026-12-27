import assert from "node:assert/strict";
import { test } from "node:test";
import { createRateLimiter } from "../src/rateLimit";
import { bucketOf, chaseStatus, isInningsOver, pointsFor } from "../src/scoring";

test("bucket boundaries and points", () => {
  assert.deepEqual([0, 5, 6, 10, 11].map(bucketOf), [0, 0, 1, 1, 2]);
  assert.deepEqual([0, 1, 2].map((guess) => pointsFor(guess, 0)), [10, 3, 0]);
});

test("rate limit window slides", () => {
  let time = 0;
  const allow = createRateLimiter(5, 10_000, () => time);
  for (let i = 0; i < 5; i++) assert.equal(allow("fan"), true);
  assert.equal(allow("fan"), false);
  time = 10_000;
  assert.equal(allow("fan"), true);
});

test("chaseStatus and isInningsOver cover endings and singular units", () => {
  assert.equal(isInningsOver({ totalRuns: 10, totalWickets: 2, totalLegal: 6, target: null }), false);
  assert.equal(chaseStatus({ totalRuns: 10, totalWickets: 2, totalLegal: 6, target: null }), null);
  assert.equal(isInningsOver({ totalRuns: 150, totalWickets: 3, totalLegal: 120, target: null }), true);
  assert.equal(isInningsOver({ totalRuns: 50, totalWickets: 10, totalLegal: 40, target: null }), true);

  assert.equal(isInningsOver({ totalRuns: 102, totalWickets: 4, totalLegal: 119, target: 103 }), false);
  assert.equal(chaseStatus({ totalRuns: 102, totalWickets: 4, totalLegal: 119, target: 103 }), "Punjab Panthers need 1 run from 1 ball");
  assert.equal(chaseStatus({ totalRuns: 100, totalWickets: 4, totalLegal: 118, target: 103 }), "Punjab Panthers need 3 runs from 2 balls");

  assert.equal(isInningsOver({ totalRuns: 103, totalWickets: 9, totalLegal: 100, target: 103 }), true);
  assert.equal(chaseStatus({ totalRuns: 103, totalWickets: 9, totalLegal: 100, target: 103 }), "Punjab Panthers won by 1 wicket");
  assert.equal(chaseStatus({ totalRuns: 103, totalWickets: 7, totalLegal: 100, target: 103 }), "Punjab Panthers won by 3 wickets");

  assert.equal(isInningsOver({ totalRuns: 102, totalWickets: 4, totalLegal: 120, target: 103 }), true);
  assert.equal(chaseStatus({ totalRuns: 102, totalWickets: 4, totalLegal: 120, target: 103 }), "Match tied");

  assert.equal(chaseStatus({ totalRuns: 101, totalWickets: 5, totalLegal: 120, target: 103 }), "Mumbai Meteors won by 1 run");
  assert.equal(isInningsOver({ totalRuns: 80, totalWickets: 10, totalLegal: 90, target: 100 }), true);
  assert.equal(chaseStatus({ totalRuns: 80, totalWickets: 10, totalLegal: 90, target: 100 }), "Mumbai Meteors won by 19 runs");
});

test("stats.answer covers all intents, refusals, regex escaping, and summary guards", async () => {
  process.env.DB_PATH = ":memory:";
  const { db } = await import("../src/db.js");
  const { answer, latestSummary, summarize } = await import("../src/stats.js");
  type InsertedBall = import("../src/db.js").Ball;

  const insert = db.prepare(`INSERT INTO balls(matchId,cycle,innings,overNo,ballNo,batter,bowler,batterRuns,runs,extra,wicket,
    totalRuns,totalWickets,totalLegal,target) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const rows: [number, number, string, string, number, number, string | null, number, number, number, number][] = [
    [1, 1, "Arjun", "Ravi", 1, 1, null, 0, 1, 0, 1],
    [1, 2, "Dev", "Ravi", 4, 4, null, 0, 5, 0, 2],
    [1, 3, "Dev", "Ravi", 0, 0, null, 1, 5, 1, 3],
    [1, 4, "A.B", "Ravi", 0, 0, null, 0, 5, 1, 4],
    [1, 5, "A.B", "Ravi", 1, 1, null, 0, 6, 1, 5],
    [1, 6, "Arjun", "Ravi", 0, 0, null, 0, 6, 1, 6],
    [2, 1, "Arjun", "Karan", 6, 6, null, 0, 12, 1, 7],
    [2, 2, "Arjun", "Karan", 0, 0, null, 0, 12, 1, 8],
  ];
  for (const row of rows) insert.run("demo", 1, 1, ...row, null);
  const all = db.prepare(`SELECT *, overNo AS "over" FROM balls WHERE matchId='demo' ORDER BY seq`).all() as unknown as InsertedBall[];
  const latest = all.at(-1)!;
  const refusal = "I can't answer that from the current innings data.";

  assert.equal(answer("demo", "score", "score?"), "12/1 after 1.2 overs, run rate 9.");
  assert.equal(answer("demo", "run_rate", "run rate?"), "The current run rate is 9.");
  assert.equal(answer("demo", "partnership", "partnership?"), "The current partnership is worth 7 runs.");
  assert.equal(answer("demo", "player", "How is Arjun doing?"), "Arjun: 7 runs from 4 balls.");
  assert.equal(answer("demo", "player", "How is Karan doing?"), "Karan: 0 wickets for 6 runs.");
  assert.equal(answer("demo", "player", "How is A.B doing?"), "A.B: 1 runs from 2 balls.");
  assert.equal(answer("demo", "player", "How is AXB doing?"), refusal);
  assert.equal(answer("demo", "player", "How is Sachin doing?"), refusal);
  assert.equal(answer("demo", "top_scorer", "top scorer?"), "Top scorer this innings: Arjun with 7 runs.");
  assert.equal(answer("demo", "top_wicket_taker", "most wickets?"), "Most wickets this innings: Ravi with 1 wicket.");
  assert.equal(answer("demo", "last_over", "last over?"), "Over 1 went for 6 runs.");
  assert.equal(answer("demo", "unknown", "who wins?"), refusal);

  const summary = await summarize(latest, false);
  assert.equal(summary.applied, true);
  assert.equal(summary.headline, "Innings 1 complete: 12/1");
  assert.deepEqual(summary.highlights, [
    "Top scorer: Arjun with 7 runs",
    "Most wickets: Ravi with 1 wicket",
    "Biggest over: over 1, 6 runs",
  ]);
  const stale = await summarize(all[0], false);
  assert.equal(stale.applied, false);
  assert.equal(latestSummary("demo")?.headline, "Innings 1 complete: 12/1");
});

test("local moderation blocks abuse/obfuscation and allows normal cricket chat", async () => {
  const { isLocallyBlocked, isAllowed } = await import("../src/llm.js");
  const prevKey = process.env.LLM_API_KEY;
  delete process.env.LLM_API_KEY;
  try {
    for (const bad of [
      "fuck you",
      "f.u.c.k off",
      "f u c k",
      "fuuuuuck",
      "b1tch",
      "you are a chutiya",
      "bhenchod",
      "mc",
      "bc",
      "kill yourself",
      "send nudes",
    ]) {
      assert.equal(isLocallyBlocked(bad), true, `expected blocked: ${bad}`);
      assert.equal(await isAllowed(bad), false, `expected disallowed: ${bad}`);
    }
    for (const ok of [
      "hi",
      "What a classic shot!",
      "Pass the ball to Ravi",
      "Great assessment by the umpire",
      "Nice six off the last ball!",
    ]) {
      assert.equal(isLocallyBlocked(ok), false, `expected allowed: ${ok}`);
      assert.equal(await isAllowed(ok), true, `expected allowed: ${ok}`);
    }
  } finally {
    if (prevKey !== undefined) process.env.LLM_API_KEY = prevKey;
  }
});

test("localClassify maps questions to grounded intents and refuses out-of-scope", async () => {
  const { localClassify, classify } = await import("../src/llm.js");
  const prevKey = process.env.LLM_API_KEY;
  delete process.env.LLM_API_KEY;
  try {
    const players = ["Arjun", "Ravi", "Karan"];
    assert.equal(localClassify("What is the current score?", players), "score");
    assert.equal(localClassify("What is the run rate?", players), "run_rate");
    assert.equal(localClassify("Who is the top scorer?", players), "top_scorer");
    assert.equal(localClassify("Who has the most wickets?", players), "top_wicket_taker");
    assert.equal(localClassify("What is the current partnership?", players), "partnership");
    assert.equal(localClassify("How many runs in the last over?", players), "last_over");
    assert.equal(localClassify("How is Arjun doing?", players), "player");
    assert.equal(localClassify("Ravi stats", players), "player");
    assert.equal(localClassify("How is Sachin doing?", players), "player");
    assert.equal(await classify("Who will win tomorrow?", players), "unknown");
    assert.equal(await classify("Predict next over", players), "unknown");
    assert.equal(await classify("What was India's score?", players), "unknown");
  } finally {
    if (prevKey !== undefined) process.env.LLM_API_KEY = prevKey;
  }
});

test("AI commentary toggle defaults off and only enables when LLM is configured", async () => {
  const {
    commentate,
    fallbackLine,
    getAiCommentaryState,
    setAiCommentaryEnabled,
  } = await import("../src/llm.js");
  const prevUrl = process.env.LLM_URL;
  const prevKey = process.env.LLM_API_KEY;
  const prevModel = process.env.LLM_MODEL;

  try {
    delete process.env.LLM_API_KEY;
    assert.deepEqual(getAiCommentaryState(), {
      enabled: false,
      available: false,
      expiresAt: null,
    });
    assert.deepEqual(setAiCommentaryEnabled(true), {
      enabled: false,
      available: false,
      expiresAt: null,
    });

    process.env.LLM_URL = "http://127.0.0.1:9/chat";
    process.env.LLM_API_KEY = "test-key";
    process.env.LLM_MODEL = "test-model";
    assert.equal(getAiCommentaryState().enabled, false);
    assert.equal(getAiCommentaryState().available, true);

    const sampleBall = {
      seq: 1,
      cycle: 1,
      innings: 1,
      over: 1,
      overNo: 1,
      ballNo: 1,
      batter: "Arjun",
      bowler: "Ravi",
      batterRuns: 4,
      runs: 4,
      extra: null,
      wicket: 0 as const,
      totalRuns: 4,
      totalWickets: 0,
      totalLegal: 1,
      target: null,
      commentary: null,
      matchId: "demo",
    };
    assert.equal(await commentate(sampleBall), fallbackLine(sampleBall));

    const enabled = setAiCommentaryEnabled(true);
    assert.equal(enabled.enabled, true);
    assert.equal(enabled.available, true);
    assert.ok(typeof enabled.expiresAt === "number" && enabled.expiresAt > Date.now());

    const disabled = setAiCommentaryEnabled(false);
    assert.equal(disabled.enabled, false);
    assert.equal(disabled.expiresAt, null);
  } finally {
    if (prevUrl === undefined) delete process.env.LLM_URL;
    else process.env.LLM_URL = prevUrl;
    if (prevKey === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = prevKey;
    if (prevModel === undefined) delete process.env.LLM_MODEL;
    else process.env.LLM_MODEL = prevModel;
  }
});
