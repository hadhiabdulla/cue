/* Cue - keyphrase extraction. TF-IDF over sentences plus phrase bonuses.
 * Classic information retrieval, not a language model. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./text.js"));
  else root.CueKeyphrases = factory(root.CueText);
}(typeof self !== "undefined" ? self : this, function (Text) {
  "use strict";

  function termCounts(sentence) {
    var counts = {};
    var words = Text.contentWords(sentence);
    for (var i = 0; i < words.length; i++) counts[words[i]] = (counts[words[i]] || 0) + 1;
    return counts;
  }

  /* Inverse document frequency over the sentences of one document. */
  function idf(sentences) {
    var df = {};
    for (var i = 0; i < sentences.length; i++) {
      var seen = {};
      var words = Text.contentWords(sentences[i]);
      for (var j = 0; j < words.length; j++) {
        if (!seen[words[j]]) { seen[words[j]] = true; df[words[j]] = (df[words[j]] || 0) + 1; }
      }
    }
    var n = Math.max(sentences.length, 1);
    var out = {};
    for (var term in df) {
      if (Object.prototype.hasOwnProperty.call(df, term)) {
        out[term] = Math.log(1 + n / df[term]);
      }
    }
    return out;
  }

  /* Adjacent content-word pairs taken from the original word order, so
   * "ease factor" or "page fault" can rank as one keyphrase. Pairs that
   * straddle a stopword ("adjust an ease") are not built. */
  function bigrams(sentence) {
    var raw = sentence.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/[\s-]+/).filter(function (w) { return w.length > 0; });
    var out = [];
    for (var i = 0; i < raw.length - 1; i++) {
      var a = raw[i], b = raw[i + 1];
      if (a.length < 2 || b.length < 2) continue;
      if (Text.isStopword(a) || Text.isStopword(b)) continue;
      /* skip singular+verb-s shapes ("fault happens", "program asks"):
       * they read as clauses, not concepts */
      if (/s$/.test(b) && !/s$/.test(a)) continue;
      out.push(Text.foldPlural(a) + " " + Text.foldPlural(b));
    }
    return out;
  }

  /* Rank keyphrases for a document. */
  function extract(sentences, limit) {
    var scores = {};
    var original = {};
    var idfMap = idf(sentences);

    function add(phrase, weight, originalText) {
      scores[phrase] = (scores[phrase] || 0) + weight;
      if (!original[phrase] && originalText) original[phrase] = originalText;
    }

    for (var i = 0; i < sentences.length; i++) {
      var s = sentences[i];
      var counts = termCounts(s);
      for (var term in counts) {
        if (!Object.prototype.hasOwnProperty.call(counts, term)) continue;
        var w = counts[term] * (idfMap[term] || 1);
        var capBonus = 1;
        var midCap = new RegExp("(?<![.!?]\\s)\\b" + term.charAt(0).toUpperCase() + term.slice(1) + "\\b");
        if (term.length > 3 && midCap.test(s)) capBonus = 1.25;
        add(term, w * capBonus, term);
      }
      var pairs = bigrams(s);
      for (var k = 0; k < pairs.length; k++) {
        var parts = pairs[k].split(" ");
        var pairIdf = ((idfMap[parts[0]] || 1) + (idfMap[parts[1]] || 1)) / 2;
        add(pairs[k], 1.6 * pairIdf, pairs[k]);
      }
    }

    var ranked = Object.keys(scores).map(function (p) {
      return { phrase: p, score: scores[p] };
    }).sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.phrase.localeCompare(b.phrase);
    });

    return typeof limit === "number" ? ranked.slice(0, limit) : ranked;
  }

  /* Does the phrase occur in the sentence, as whole words? */
  function occursIn(phrase, sentence) {
    var hay = " " + sentence.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ") + " ";
    var needle = " " + phrase.toLowerCase() + " ";
    return hay.indexOf(needle) !== -1;
  }

  return { extract: extract, occursIn: occursIn, idf: idf, bigrams: bigrams };
}));
