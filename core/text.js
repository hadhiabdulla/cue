/* Cue - text utilities. Pure functions, no DOM, no dependencies. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CueText = factory();
}(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var STOPWORDS = {};
  ("a about above after again against all am an and any are as at be because been before being below "
   + "between both but by can cannot could did do does doing down during each few for from further had has "
   + "have having he her here hers herself him himself his how i if in into is it its itself just me more "
   + "most my myself no nor not now of off on once only or other our ours ourselves out over own same she "
   + "should so some such than that the their theirs them themselves then there these they this those "
   + "through to too under until up very was we were what when where which while who whom why will with "
   + "would you your yours yourself yourselves also may might must shall upon within without using used "
   + "use e.g i.e etc via per").split(" ").forEach(function (w) { STOPWORDS[w] = true; });

  function isStopword(word) {
    return STOPWORDS[String(word).toLowerCase()] === true;
  }

  /* Split text into sentences. Handles ., !, ? and line breaks; keeps
   * abbreviations like "e.g." from splitting by requiring a following
   * capital letter or line break. */
  function splitSentences(text) {
    if (!text || typeof text !== "string") return [];
    var cleaned = text.replace(/\r/g, "").replace(/[ \t]+/g, " ");
    var parts = cleaned.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(\[])|(?:\n+)/);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var s = parts[i].trim().replace(/^[-*\u2022\d.)\s]+/, "").trim();
      if (s.length >= 20) out.push(s);
    }
    return out;
  }

  /* Lowercase word tokens, punctuation stripped. */
  function tokenize(text) {
    if (!text || typeof text !== "string") return [];
    var raw = text.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/[\s-]+/);
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var w = raw[i];
      if (w.length < 2) continue;
      if (STOPWORDS[w]) continue;
      out.push(w);
    }
    return out;
  }

  /* Very light plural fold so "cards"/"card" and "students"/"student"
   * count as the same term. Deliberately not a stemmer. */
  function foldPlural(word) {
    var w = String(word).toLowerCase();
    if (w.length <= 3) return w;
    if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + "y";
    if (/(ses|xes|zes|ches|shes)$/.test(w)) return w.slice(0, -2);
    if (/ss$/.test(w)) return w;
    if (/s$/.test(w)) return w.slice(0, -1);
    return w;
  }

  function contentWords(text) {
    return tokenize(text).map(foldPlural);
  }

  return {
    STOPWORDS: STOPWORDS,
    isStopword: isStopword,
    splitSentences: splitSentences,
    tokenize: tokenize,
    foldPlural: foldPlural,
    contentWords: contentWords
  };
}));
