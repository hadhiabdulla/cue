/* Cue test suite. Run: node tests.js */
"use strict";

const assert = require("assert");
const Text = require("./core/text.js");
const Keyphrases = require("./core/keyphrases.js");
const Cards = require("./core/cards.js");
const Srs = require("./core/srs.js");
const Stats = require("./core/stats.js");

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("PASS  " + name); }
  catch (err) { failed++; console.log("FAIL  " + name + "  ->  " + err.message); }
}

const TODAY = "2026-12-10";
const NOTES = "Spaced repetition schedules reviews right before you would forget something. "
  + "The SM-2 algorithm adjusts an ease factor after every review based on how well you recalled the answer. "
  + "Operating systems use scheduling algorithms such as round robin to share the CPU between processes. "
  + "A page fault happens when a program asks for a page that is not currently in physical memory. "
  + "Thrashing is when the system spends more time paging than executing processes.";

// ---------------------------------------------------------------- text
test("splitSentences splits on sentence punctuation", () => {
  const s = Text.splitSentences("The first sentence sits here. A second sentence follows it! Does a third one ask a question?");
  assert.strictEqual(s.length, 3);
});
test("splitSentences keeps short fragments out", () => {
  assert.deepStrictEqual(Text.splitSentences("Too short. Ok."), []);
});
test("splitSentences splits on newlines", () => {
  const s = Text.splitSentences("Operating systems schedule processes fairly.\nA page fault loads a page from disk.");
  assert.strictEqual(s.length, 2);
});
test("tokenize drops stopwords and short words", () => {
  const t = Text.tokenize("The page fault is in a memory");
  assert.deepStrictEqual(t, ["page", "fault", "memory"]);
});
test("foldPlural folds simple plurals", () => {
  assert.strictEqual(Text.foldPlural("cards"), "card");
  assert.strictEqual(Text.foldPlural("policies"), "policy");
  assert.strictEqual(Text.foldPlural("class"), "class");
  assert.strictEqual(Text.foldPlural("process"), "process");
});
test("contentWords folds plurals", () => {
  assert.deepStrictEqual(Text.contentWords("Page faults and processes"), ["page", "fault", "process"]);
});
test("isStopword", () => {
  assert.strictEqual(Text.isStopword("the"), true);
  assert.strictEqual(Text.isStopword("paging"), false);
});

// ---------------------------------------------------------------- keyphrases
test("bigrams join adjacent content words only", () => {
  const b = Keyphrases.bigrams("adjusts an ease factor");
  assert.ok(b.indexOf("ease factor") !== -1);
  assert.ok(b.indexOf("adjust ease") === -1);
});
test("idf is lower for terms in every sentence", () => {
  const sents = ["page fault here", "page fault again", "thrashing problem"];
  const map = Keyphrases.idf(sents);
  assert.ok(map["page"] < map["thrashing"]);
});
test("extract ranks frequent topical phrases above filler", () => {
  const ranked = Keyphrases.extract(Text.splitSentences(NOTES));
  const phrases = ranked.map(r => r.phrase);
  assert.ok(phrases.indexOf("page fault") !== -1);
  assert.ok(ranked[0].score >= ranked[ranked.length - 1].score);
});
test("extract respects the limit", () => {
  assert.strictEqual(Keyphrases.extract(Text.splitSentences(NOTES), 5).length, 5);
});
test("occursIn matches whole words only", () => {
  assert.strictEqual(Keyphrases.occursIn("page", "A page fault happens"), true);
  assert.strictEqual(Keyphrases.occursIn("page", "Paging is different"), false);
});

// ---------------------------------------------------------------- cards
test("answerFor picks a phrase that is in the sentence", () => {
  const kps = Keyphrases.extract(Text.splitSentences(NOTES));
  const a = Cards.answerFor("A page fault happens when a program asks for a page that is not currently in physical memory.", kps);
  assert.ok(a && a.length > 0);
  assert.ok(Keyphrases.occursIn(a, "A page fault happens when a program asks for a page"));
});
test("answerFor skips answers already used by another card", () => {
  const kps = Keyphrases.extract(Text.splitSentences(NOTES));
  const sentence = "A page fault happens when a program asks for a page that is not currently in physical memory.";
  const first = Cards.answerFor(sentence, kps);
  const second = Cards.answerFor(sentence, kps, (() => { const u = {}; u[first] = true; return u; })());
  assert.ok(second !== first);
});
test("blankOut replaces the answer with a blank", () => {
  const front = Cards.blankOut("A page fault happens when memory is full.", "page fault");
  assert.strictEqual(front, "A ____ happens when memory is full.");
});
test("blankOut is case insensitive", () => {
  const front = Cards.blankOut("Thrashing hurts performance badly.", "Thrashing");
  assert.strictEqual(front, "____ hurts performance badly.");
});
test("blankOut returns null when the answer is absent", () => {
  assert.strictEqual(Cards.blankOut("Nothing relevant here at all.", "page fault"), null);
});
test("similarity detects near duplicates", () => {
  const a = "Operating systems use scheduling algorithms to share the CPU between processes";
  const b = "Operating systems use scheduling algorithms to share the CPU among processes";
  const c = "A page fault loads a page that is not in memory";
  assert.ok(Cards.similarity(a, b) > 0.7);
  assert.ok(Cards.similarity(a, c) < 0.3);
});
test("distractors never repeat the answer or appear on the front", () => {
  const kps = Keyphrases.extract(Text.splitSentences(NOTES));
  const front = "A ____ happens when a program asks for a page that is not in physical memory.";
  const d = Cards.distractors("page fault", kps, 3, { seed: 0, front });
  assert.ok(d.indexOf("page fault") === -1);
  d.forEach(x => assert.strictEqual(front.indexOf(x), -1));
});
test("distractors rotate so cards do not share identical options", () => {
  const kps = Keyphrases.extract(Text.splitSentences(NOTES));
  const a = Cards.distractors("page fault", kps, 3, { seed: 0 });
  const b = Cards.distractors("page fault", kps, 3, { seed: 2 });
  assert.notDeepStrictEqual(a, b);
});
test("buildDeck produces cards with front, back and options", () => {
  const deck = Cards.buildDeck(NOTES, { maxCards: 5 });
  assert.ok(deck.length >= 4);
  deck.forEach(card => {
    assert.ok(card.front.indexOf(Cards.BLANK) !== -1);
    assert.ok(card.back.length > 0);
    assert.ok(card.options.length >= 1);
    assert.ok(card.options.indexOf(card.back) === -1);
  });
});
test("buildDeck never repeats an answer across cards", () => {
  const deck = Cards.buildDeck(NOTES, { maxCards: 10 });
  const answers = deck.map(c => c.back);
  assert.strictEqual(new Set(answers).size, answers.length);
});
test("buildDeck respects maxCards", () => {
  assert.ok(Cards.buildDeck(NOTES, { maxCards: 2 }).length <= 2);
});
test("buildDeck returns nothing for empty notes", () => {
  assert.deepStrictEqual(Cards.buildDeck(""), []);
  assert.deepStrictEqual(Cards.buildDeck("short."), []);
});
test("buildDeck skips near-duplicate sentences", () => {
  const notes = "Operating systems use scheduling algorithms to share the CPU between processes. "
    + "Operating systems use scheduling algorithms to share the CPU among processes.";
  const deck = Cards.buildDeck(notes, { maxCards: 5 });
  assert.strictEqual(deck.length, 1);
});

// ---------------------------------------------------------------- srs
test("newCard is due today with a default ease", () => {
  const c = Srs.newCard({ id: "c1", front: "f", back: "b" }, TODAY);
  assert.strictEqual(c.due, TODAY);
  assert.strictEqual(c.ease, 2.5);
  assert.strictEqual(c.reps, 0);
});
test("first good review schedules the card for tomorrow", () => {
  const c = Srs.newCard({ id: "c1", front: "f", back: "b" }, TODAY);
  const g = Srs.grade(c, "good", TODAY);
  assert.strictEqual(g.interval, 1);
  assert.strictEqual(g.due, "2026-12-11");
  assert.strictEqual(g.reps, 1);
});
test("second good review jumps to three days", () => {
  let c = Srs.newCard({ id: "c1", front: "f", back: "b" }, TODAY);
  c = Srs.grade(c, "good", TODAY);
  c = Srs.grade(c, "good", "2026-12-11");
  assert.strictEqual(c.interval, 3);
  assert.strictEqual(c.due, "2026-12-14");
});
test("later reviews multiply by the ease factor", () => {
  let c = Srs.newCard({ id: "c1", front: "f", back: "b" }, TODAY);
  c = Srs.grade(c, "good", TODAY);
  c = Srs.grade(c, "good", "2026-12-11");
  const before = c.interval;
  const g = Srs.grade(c, "good", "2026-12-14");
  assert.ok(g.interval > before);
  assert.strictEqual(g.interval, Math.round(before * c.ease));
});
test("again resets the interval and counts a lapse", () => {
  let c = Srs.newCard({ id: "c1", front: "f", back: "b" }, TODAY);
  c = Srs.grade(c, "good", TODAY);
  c = Srs.grade(c, "good", "2026-12-11");
  const g = Srs.grade(c, "again", "2026-12-14");
  assert.strictEqual(g.interval, 1);
  assert.strictEqual(g.lapses, 1);
  assert.ok(g.ease < c.ease);
});
test("easy raises ease, hard lowers it", () => {
  const c = Srs.newCard({ id: "c1", front: "f", back: "b" }, TODAY);
  assert.ok(Srs.grade(c, "easy", TODAY).ease > c.ease);
  assert.ok(Srs.grade(c, "hard", TODAY).ease < c.ease);
});
test("ease never drops below 1.3", () => {
  let c = Srs.newCard({ id: "c1", front: "f", back: "b" }, TODAY);
  for (let i = 0; i < 12; i++) c = Srs.grade(c, "again", TODAY);
  assert.ok(c.ease >= 1.3);
});
test("grade does not mutate the input card", () => {
  const c = Srs.newCard({ id: "c1", front: "f", back: "b" }, TODAY);
  Srs.grade(c, "good", TODAY);
  assert.strictEqual(c.reps, 0);
  assert.strictEqual(c.due, TODAY);
});
test("grade rejects an unknown grade", () => {
  const c = Srs.newCard({ id: "c1", front: "f", back: "b" }, TODAY);
  assert.throws(() => Srs.grade(c, "perfect", TODAY));
});
test("addDays and daysBetween cross month boundaries", () => {
  assert.strictEqual(Srs.addDays("2026-12-30", 3), "2027-01-02");
  assert.strictEqual(Srs.daysBetween("2026-12-30", "2027-01-02"), 3);
});
test("dueQueue returns due cards hardest first", () => {
  const a = Srs.newCard({ id: "a", front: "f", back: "b" }, TODAY);
  const b = Object.assign(Srs.newCard({ id: "b", front: "f", back: "b" }, TODAY), { ease: 1.4 });
  const future = Object.assign(Srs.newCard({ id: "c", front: "f", back: "b" }, TODAY), { due: "2026-12-20" });
  const q = Srs.dueQueue([a, b, future], TODAY);
  assert.deepStrictEqual(q.map(c => c.id), ["b", "a"]);
});
test("forecast counts today's backlog plus each future day", () => {
  const overdue = Object.assign(Srs.newCard({ id: "a", front: "f", back: "b" }, TODAY), { due: "2026-12-01" });
  const tomorrow = Object.assign(Srs.newCard({ id: "b", front: "f", back: "b" }, TODAY), { due: "2026-12-11" });
  const f = Srs.forecast([overdue, tomorrow], TODAY, 3);
  assert.strictEqual(f[0].count, 1);
  assert.strictEqual(f[1].count, 1);
  assert.strictEqual(f[2].count, 0);
});

// ---------------------------------------------------------------- stats
test("retention is null before any review", () => {
  assert.strictEqual(Stats.retention([]), null);
});
test("retention counts non-again reviews as recalled", () => {
  const cards = [
    { history: [{ date: TODAY, grade: "good" }, { date: TODAY, grade: "again" }] },
    { history: [{ date: TODAY, grade: "easy" }] }
  ];
  assert.ok(Math.abs(Stats.retention(cards) - 2 / 3) < 1e-9);
});
test("streak counts consecutive study days ending today", () => {
  const cards = [
    { history: [{ date: "2026-12-08", grade: "good" }, { date: "2026-12-09", grade: "good" }, { date: TODAY, grade: "good" }] }
  ];
  assert.strictEqual(Stats.streak(cards, TODAY), 3);
});
test("streak survives until the day's first review", () => {
  const cards = [{ history: [{ date: "2026-12-09", grade: "good" }] }];
  assert.strictEqual(Stats.streak(cards, TODAY), 1);
});
test("streak is zero after a missed day", () => {
  const cards = [{ history: [{ date: "2026-12-07", grade: "good" }] }];
  assert.strictEqual(Stats.streak(cards, TODAY), 0);
});
test("summary reports deck health", () => {
  const fresh = Srs.newCard({ id: "a", front: "f", back: "b" }, TODAY);
  const mastered = Object.assign(Srs.newCard({ id: "b", front: "f", back: "b" }, TODAY), { interval: 30, reps: 5, due: "2027-01-09" });
  const s = Stats.summary([fresh, mastered], TODAY);
  assert.strictEqual(s.total, 2);
  assert.strictEqual(s.due, 1);
  assert.strictEqual(s.mastered, 1);
  assert.strictEqual(s.new, 1);
  assert.strictEqual(s.retention, null);
});

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed === 0 ? 0 : 1);
