/* Cue - card generation: pick the sentences worth remembering and blank
 * out the concept each one turns on. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./text.js"), require("./keyphrases.js"));
  else root.CueCards = factory(root.CueText, root.CueKeyphrases);
}(typeof self !== "undefined" ? self : this, function (Text, Keyphrases) {
  "use strict";

  var MIN_LEN = 40;
  var MAX_LEN = 230;
  var BLANK = "____";

  /* Score a sentence as flashcard material: keyphrase mass per word,
   * with a mild penalty for very long or very short sentences. */
  function sentenceScore(sentence, keyphrases) {
    var words = Text.contentWords(sentence);
    if (words.length < 5) return 0;
    var mass = 0;
    for (var i = 0; i < keyphrases.length; i++) {
      if (Keyphrases.occursIn(keyphrases[i].phrase, sentence)) mass += keyphrases[i].score;
    }
    if (mass === 0) return 0;
    var lengthPenalty = 1;
    if (sentence.length > MAX_LEN) lengthPenalty = 0.6;
    if (sentence.length < MIN_LEN) lengthPenalty = 0.5;
    return (mass / Math.sqrt(words.length)) * lengthPenalty;
  }

  /* Jaccard overlap on content words, used to skip near-duplicate cards. */
  function similarity(a, b) {
    var wa = Text.contentWords(a), wb = Text.contentWords(b);
    var setA = {}, setB = {}, i;
    for (i = 0; i < wa.length; i++) setA[wa[i]] = true;
    for (i = 0; i < wb.length; i++) setB[wb[i]] = true;
    var inter = 0, union = 0;
    for (var k in setA) if (Object.prototype.hasOwnProperty.call(setA, k)) { union++; if (setB[k]) inter++; }
    for (var j in setB) if (Object.prototype.hasOwnProperty.call(setB, j)) if (!setA[j]) union++;
    return union === 0 ? 0 : inter / union;
  }

  /* The answer for a card: the highest scoring keyphrase that actually
   * appears in the sentence, preferring 2-word phrases when close, and
   * never reusing an answer already taken by another card. */
  function answerFor(sentence, keyphrases, used) {
    var best = null;
    for (var i = 0; i < keyphrases.length; i++) {
      var kp = keyphrases[i];
      if (!Keyphrases.occursIn(kp.phrase, sentence)) continue;
      if (used && used[kp.phrase]) continue;
      if (!best) { best = kp; continue; }
      var isPair = kp.phrase.indexOf(" ") !== -1;
      var bestPair = best.phrase.indexOf(" ") !== -1;
      if (isPair && !bestPair && kp.score >= best.score * 0.6) best = kp;
      else if (isPair === bestPair && kp.score > best.score) best = kp;
    }
    return best ? best.phrase : null;
  }

  /* Replace the answer in the sentence with a blank. */
  function blankOut(sentence, answer) {
    if (!answer) return null;
    var escaped = answer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    var re = new RegExp("\\b" + escaped + "\\b", "i");
    if (!re.test(sentence)) return null;
    return sentence.replace(re, BLANK);
  }

  /* Distractors: other keyphrases of a similar shape that are not part of
   * the answer and not already visible on the card front, so the choices
   * test recall instead of word matching. The pool is rotated by a seed so
   * two cards from the same notes do not show identical options. */
  function distractors(answer, keyphrases, count, opts) {
    var want = count || 3;
    var seed = (opts && opts.seed) || 0;
    var front = (opts && opts.front) || "";
    var answerWords = answer.split(" ").length;

    function usable(kp) {
      var p = kp.phrase;
      if (p === answer) return false;
      if (p.indexOf(answer) !== -1 || answer.indexOf(p) !== -1) return false;
      if (front && Keyphrases.occursIn(p, front)) return false;
      return true;
    }

    var floor = (opts && opts.minScore) || 0;
    var strong = keyphrases.filter(function (kp) { return usable(kp) && kp.score >= floor; });
    var near = strong.filter(function (kp) {
      return Math.abs(kp.phrase.split(" ").length - answerWords) <= 1;
    });
    var pool = near.length >= want ? near : (strong.length >= want ? strong : keyphrases.filter(usable));
    if (pool.length === 0) return [];

    var offset = seed % pool.length;
    var rotated = pool.slice(offset).concat(pool.slice(0, offset));
    var out = [];
    for (var i = 0; i < rotated.length && out.length < want; i++) {
      if (out.indexOf(rotated[i].phrase) === -1) out.push(rotated[i].phrase);
    }
    return out;
  }

  /* Build a deck from raw notes. */
  function buildDeck(notes, options) {
    var opts = options || {};
    var maxCards = opts.maxCards || 20;
    var sentences = Text.splitSentences(notes);
    if (sentences.length === 0) return [];
    var keyphrases = Keyphrases.extract(sentences);

    var scored = sentences.map(function (s) {
      return { sentence: s, score: sentenceScore(s, keyphrases) };
    }).filter(function (x) { return x.score > 0; });

    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.sentence.localeCompare(b.sentence);
    });

    var deck = [];
    var usedAnswers = {};
    for (var i = 0; i < scored.length && deck.length < maxCards; i++) {
      var cand = scored[i];
      var duplicate = deck.some(function (card) {
        return similarity(card.source, cand.sentence) > 0.7;
      });
      if (duplicate) continue;
      var answer = answerFor(cand.sentence, keyphrases, usedAnswers);
      if (!answer) continue;
      var answerScore = 0;
      for (var q = 0; q < keyphrases.length; q++) {
        if (keyphrases[q].phrase === answer) { answerScore = keyphrases[q].score; break; }
      }
      var front = blankOut(cand.sentence, answer);
      if (!front) continue;
      usedAnswers[answer] = true;
      deck.push({
        id: "card-" + (deck.length + 1),
        front: front,
        back: answer,
        options: distractors(answer, keyphrases, 3, {
          seed: deck.length, front: front, minScore: 0.4 * answerScore
        }),
        source: cand.sentence,
        score: Math.round(cand.score * 1000) / 1000
      });
    }
    return deck;
  }

  return {
    BLANK: BLANK,
    sentenceScore: sentenceScore,
    similarity: similarity,
    answerFor: answerFor,
    blankOut: blankOut,
    distractors: distractors,
    buildDeck: buildDeck
  };
}));
