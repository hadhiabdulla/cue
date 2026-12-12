/* Cue - spaced repetition scheduling. SM-2 with four grades, calendar-day
 * arithmetic in UTC so intervals never depend on the clock time. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CueSrs = factory();
}(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DAY_MS = 86400000;
  var MIN_EASE = 1.3;
  var GRADES = ["again", "hard", "good", "easy"];
  var QUALITY = { again: 1, hard: 3, good: 4, easy: 5 };

  function dayNumber(dateStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || "")) return NaN;
    var p = dateStr.split("-");
    return Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / DAY_MS);
  }

  function dateFromDay(n) {
    return new Date(n * DAY_MS).toISOString().slice(0, 10);
  }

  function addDays(dateStr, days) {
    var n = dayNumber(dateStr);
    if (isNaN(n)) return dateStr;
    return dateFromDay(n + days);
  }

  function daysBetween(a, b) {
    var na = dayNumber(a), nb = dayNumber(b);
    if (isNaN(na) || isNaN(nb)) return NaN;
    return nb - na;
  }

  function newCard(fields, today) {
    return {
      id: fields.id,
      front: fields.front,
      back: fields.back,
      options: fields.options || [],
      ease: 2.5,
      interval: 0,
      reps: 0,
      lapses: 0,
      due: today,
      history: []
    };
  }

  function grade(card, gradeName, today) {
    if (GRADES.indexOf(gradeName) === -1) throw new Error("unknown grade: " + gradeName);
    var q = QUALITY[gradeName];
    var next = JSON.parse(JSON.stringify(card));
    next.reps = card.reps + 1;
    next.history = card.history.concat([{ date: today, grade: gradeName }]);

    if (q < 3) {
      next.lapses = card.lapses + 1;
      next.interval = 1;
      next.ease = Math.max(MIN_EASE, round2(card.ease - 0.2));
    } else {
      var interval;
      if (card.reps === 0) interval = 1;
      else if (card.reps === 1) interval = gradeName === "hard" ? 2 : 3;
      else {
        var factor = card.ease;
        if (gradeName === "hard") factor = Math.max(MIN_EASE, card.ease - 0.15);
        if (gradeName === "easy") factor = card.ease + 0.15;
        interval = Math.max(1, Math.round(card.interval * factor));
      }
      next.interval = interval;
      var delta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
      next.ease = Math.max(MIN_EASE, round2(card.ease + delta));
    }
    next.due = addDays(today, next.interval);
    return next;
  }

  function round2(n) { return Math.round(n * 100) / 100; }

  function dueQueue(cards, today) {
    var t = dayNumber(today);
    return cards.filter(function (c) {
      var d = dayNumber(c.due);
      return !isNaN(d) && d <= t;
    }).sort(function (a, b) {
      if (a.due !== b.due) return a.due < b.due ? -1 : 1;
      if (a.ease !== b.ease) return a.ease - b.ease;
      return a.id.localeCompare(b.id);
    });
  }

  function forecast(cards, today, days) {
    var start = dayNumber(today);
    var out = [];
    for (var i = 0; i < (days || 7); i++) {
      var day = dateFromDay(start + i);
      var count = cards.filter(function (c) {
        var d = dayNumber(c.due);
        if (isNaN(d)) return false;
        return i === 0 ? d <= start : d === start + i;
      }).length;
      out.push({ date: day, count: count });
    }
    return out;
  }

  return {
    GRADES: GRADES,
    QUALITY: QUALITY,
    dayNumber: dayNumber,
    dateFromDay: dateFromDay,
    addDays: addDays,
    daysBetween: daysBetween,
    newCard: newCard,
    grade: grade,
    dueQueue: dueQueue,
    forecast: forecast
  };
}));
