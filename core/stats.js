/* Cue - study statistics: retention, streak and deck health. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./srs.js"));
  else root.CueStats = factory(root.CueSrs);
}(typeof self !== "undefined" ? self : this, function (Srs) {
  "use strict";

  function retention(cards) {
    var recalled = 0, total = 0;
    for (var i = 0; i < cards.length; i++) {
      var h = cards[i].history || [];
      for (var j = 0; j < h.length; j++) {
        total++;
        if (h[j].grade !== "again") recalled++;
      }
    }
    return total === 0 ? null : recalled / total;
  }

  function streak(cards, today) {
    var days = {};
    for (var i = 0; i < cards.length; i++) {
      var h = cards[i].history || [];
      for (var j = 0; j < h.length; j++) if (h[j].date) days[h[j].date] = true;
    }
    var n = Srs.dayNumber(today);
    if (isNaN(n)) return 0;
    if (!days[today]) {
      var yesterday = Srs.dateFromDay(n - 1);
      if (!days[yesterday]) return 0;
      n = n - 1;
    }
    var count = 0;
    while (days[Srs.dateFromDay(n)]) { count++; n--; }
    return count;
  }

  function reviewsOn(cards, date) {
    var count = 0;
    for (var i = 0; i < cards.length; i++) {
      var h = cards[i].history || [];
      for (var j = 0; j < h.length; j++) if (h[j].date === date) count++;
    }
    return count;
  }

  function summary(cards, today) {
    var due = Srs.dueQueue(cards, today).length;
    var mastered = cards.filter(function (c) { return c.interval >= 21; }).length;
    var learning = cards.filter(function (c) { return c.interval > 0 && c.interval < 21; }).length;
    var fresh = cards.filter(function (c) { return c.reps === 0; }).length;
    var r = retention(cards);
    return {
      total: cards.length,
      due: due,
      new: fresh,
      learning: learning,
      mastered: mastered,
      retention: r,
      retentionPct: r === null ? null : Math.round(r * 100),
      streak: streak(cards, today),
      reviewsToday: reviewsOn(cards, today)
    };
  }

  return {
    retention: retention,
    streak: streak,
    reviewsOn: reviewsOn,
    summary: summary
  };
}));
