// ambient-ensemble.js — many players, one set of short patterns in order, one pulse: the rules of Terry Riley's In C, for any cell board (AmbientEnsemble).
//   The rules are the music site's lessons/in-c.js; new here: the patterns come from the board, a player may leave rows out, and the time is planned
//   (a program region says "rows 1 to 5 in four minutes", and the group gets through them in that time).
//   AmbientEnsemble.Engine({ seed, players, pat, spread, octaves, unison, lead }) -> E   no sound, no clock: E.tick() plays the next eighth note and returns
//       its notes [{ t, d (eighths), st, v, g (grace: just before t), p (player), r (row), i }]. The same options give the same performance.
//       pat(player, row) -> { len, notes: [[st, start, d, grace]], lo, hi (MIDI) } or null (that player leaves the row out). Rows count from 0.
//     E.go(a, b, eighths, final)  the group plays rows a..b in that time. A later go(b + 1, ...) carries on. final = wait for everyone on the last row,
//       three swells, then the players stop one by one.      E.retime(eighths left)   E.hold (true: nobody moves on)   E.stop() (they finish the pattern)
//   AmbientEnsemble.pattern(cell notes, root) -> such a pattern        AmbientEnsemble.plan(lengths, eighths) -> how long the group spends on each row
(function (global) {
  "use strict";
  var AE = global.AmbientEnsemble = {}, EPS = 1e-9;
  AE.rng = function (seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  AE.pattern = function (cell, root) {
    var x = 0, notes = [], lo = 999, hi = -999, sum = 0, n = 0;
    cell.forEach(function (c) { if (c.st != null) { notes.push([c.st, x, c.d, c.g ? 1 : 0]); lo = Math.min(lo, root + c.st); hi = Math.max(hi, root + c.st); if (!c.g) { sum += c.d; n++; } } if (!c.g) x += c.d; });
    return n && x > 0 ? { len: x, notes: notes, lo: lo, hi: hi, long: sum / n >= 3 } : null;
  };
  // every row gets the same time, except that a long pattern gets at least one and a half times round
  AE.plan = function (lens, total) {
    var need = lens.map(function (l) { return l * 1.5; }), sum = function (c) { return need.reduce(function (s, x) { return s + Math.max(x, c); }, 0); }, lo = 0, hi = total;
    for (var i = 0; i < 40; i++) { var m = (lo + hi) / 2; if (sum(m) > total) hi = m; else lo = m; } return need.map(function (x) { return Math.max(x, lo); });
  };
  AE.ending = function (total) { return Math.max(48, Math.min(350, total * .12)); };   // eighths kept for the end: everyone on the last row

  AE.Engine = function (o) {
    var N = o.players, pat = o.pat, spread = o.spread || 3, lead = o.lead == null ? 8 : o.lead, g = AE.rng(o.seed * 7919 + 17), E = { now: 0, phase: "lead", done: false, hold: false };
    var a = 0, b = -1, first = true, due = {}, regEnd = 0, final = false, end = null, uni = null, unis = [], ph1 = g() * 6.283, ph2 = g() * 6.283, per1 = 220 + g() * 120, per2 = 90 + g() * 60;
    var P = []; for (var k = 0; k < N; k++) { var r = AE.rng(o.seed * 104729 + k * 7907 + 1); P.push({ k: k, r: r, row: -1, oct: 0, start: null, len: 0, notes: null, free: 0, passes: 0, rest: false, out: false, lean: r() * 2 - 1 }); }
    function up(t) { return Math.ceil(t - EPS); }
    function nextRow(p, from) { for (var n = from; n <= b; n++) if (pat(p.k, n)) return n; return null; }
    // how far a player has come: rows it leaves out count as behind it
    function at(p) { var n = nextRow(p, p.row + 1); return n == null ? b : n - 1; }
    function limit(p) { var m = 1e9; P.forEach(function (q) { if (q !== p && !q.out) m = Math.min(m, at(q)); }); var l = m === 1e9 ? b : Math.min(b, Math.max(m, a) + spread); if (uni) l = Math.min(l, uni.n); else if (unis.length) l = Math.min(l, unis[0]); return l; }
    function front() { return Math.max.apply(null, P.map(function (q) { return q.row; })); }
    function rowLen(n) { var l = 0; P.forEach(function (p) { var q = pat(p.k, n); if (q) l = Math.max(l, q.len); }); return l; }
    // when a player goes on: the group's time for the row, a little early or late (its own habit, and chance)
    function moves(p, n) { var d = due[n]; if (d == null) return Infinity; if (n === a) return d; var wd = Math.max(8, (due[n + 1] == null ? regEnd : due[n + 1]) - d), x = (p.lean * .6 + (p.r() * 2 - 1) * .4) * Math.min(1.2, spread * .4) * wd; return Math.max(d - wd, Math.min(d + x, regEnd - 1.5 * rowLen(n))); }
    function fits(q, oc) { return q.lo + oc >= 36 && q.hi + oc <= 98; }
    function octave(p, q) { if (o.octaves === false) return 0; var x = p.r(), want = q.long ? (x < .2 ? 12 : x < .45 ? -12 : 0) : x < .22 ? 12 : 0; return fits(q, want) ? want : 0; }
    function move(p, n, t) { p.row = n; p.passes = 0; p.when = null; p.oct = octave(p, pat(p.k, n)); }
    function begin(p, t) { var q = pat(p.k, p.row); if (!q) { p.start = null; p.free = t + 1; return; } p.start = t; p.len = q.len; p.notes = q.notes; p.free = t + q.len; p.oc = p.oct; p.passes++; p.rest = false; p.mark = 0; }
    function swell(t) { if (end) { var x = (t - end.at) / end.len; return x >= 3 ? .45 : .1 + .9 * (.5 - .5 * Math.cos(6.283 * x)); } return .5 + .28 * Math.sin(6.283 * t / per1 + ph1) + .2 * Math.sin(6.283 * t / per2 + ph2); }
    E.swell = function () { return swell(E.now); };

    E.go = function (a1, b1, len, fin) {
      if (first) { a = a1; P.forEach(function (p) { p.row = a1 - 1; p.free = lead + (p.k ? Math.floor(p.r() * 24) : 0); }); }
      var t = first ? lead : E.now, room = Math.max(8, len - (first ? lead : 0) - (fin ? Math.min(len * .6, AE.ending(E.now + len)) : 0)), rows = [], lens = []; b = b1; final = !!fin; end = null;
      for (var n = a1; n <= b1; n++) { var l = rowLen(n); if (l) { rows.push(n); lens.push(l); } }
      // two meeting points, on short patterns that everybody has, about a quarter and three quarters of the way through
      if (first && o.unison !== false && N > 1) { var R = o.rows || b1 + 1; [[.15, .38], [.57, .89]].forEach(function (z) { var c = []; for (var n = Math.max(a1 + 1, Math.round(R * z[0])); n <= R * z[1]; n++) { var q = pat(0, n); if (q && q.len >= 2 && q.len <= 8 && q.len % 1 === 0 && P.every(function (p) { var y = pat(p.k, n); return y && y.len === q.len; })) c.push(n); } var h = g(); if (c.length) unis.push(c[Math.floor(h * c.length)]); }); }
      var W = AE.plan(lens, room); rows.forEach(function (n, i) { due[n] = t; t += W[i]; }); regEnd = t; E.end = (first ? 0 : E.now) + len; first = false; P.forEach(function (p) { p.when = null; });
    };
    E.retime = function (left) { if (end) return; var old = E.end - E.now; if (!(old > 0) || !(left > 0)) return; var k = left / old, f = function (x) { return x > E.now ? E.now + (x - E.now) * k : x; }; Object.keys(due).forEach(function (n) { due[n] = f(due[n]); }); regEnd = f(regEnd); E.end = E.now + left; P.forEach(function (p) { p.when = null; }); };
    E.stop = function () { E.stopping = true; P.forEach(function (p) { if (p.start == null) p.out = true; }); };

    // what a player does when its pattern is over (time t, in this eighth)
    function decide(p, t) {
      p.start = null; if (p.out) return; if (E.stopping || (end && t >= p.drop)) { p.out = true; return; }
      var r1 = p.r(), r2 = p.r(), r3 = p.r(), has = p.row >= a && !!pat(p.k, p.row), n = nextRow(p, p.row + 1);
      if (end) { if (!has) { p.out = true; return; } begin(p, p.rest ? up(t) : t); return; }
      if (uni && p.row === uni.n) {                                                                // gathering: play on until everyone is here, then together
        if (uni.at == null) {
          if (P.every(function (q) { return q.out || q.row === uni.n; })) { uni.at = up(Math.max.apply(null, P.filter(function (q) { return !q.out; }).map(function (q) { return q.free; }).concat(t))); uni.till = uni.at + Math.max(3, Math.ceil(24 / p.len)) * p.len; }
          else { begin(p, p.rest ? up(t) : t); return; } }
        if (t < uni.at) { p.free = uni.at; return; }
        if (t < uni.till) { p.oct = 0; begin(p, t); return; }
        if (P.every(function (q) { return q.out || q.free >= uni.till; })) { if (unis[0] === uni.n) unis.shift(); uni = null; }
      }
      if (has && p.rest) { begin(p, up(t)); return; }                                              // back in after a rest
      if (n != null) { if (p.when == null) p.when = moves(p, n);
        if (!E.hold && t >= p.when && (p.passes > 0 || !has) && n <= limit(p)) { move(p, n, t); if (unis.length && n === unis[0] && !uni) uni = { n: n, at: null };
          begin(p, up(t) + (uni || !has ? 0 : Math.floor(r2 * 3))); return; } }                    // on the pulse, sometimes a little later
      if (!has) { p.free = up(t) + 1; return; }                                                    // its first row has not come yet
      var playing = P.filter(function (q) { return q !== p && !q.rest && !q.out && q.start != null; }).length;
      if (!uni && p.passes > 1 && playing > Math.max(0, N * .4) && r3 < .04 * Math.max(1, Math.min(6, p.len))) { p.rest = true; p.free = up(t) + 8 + Math.floor(r2 * 24); return; }   // drop out and listen
      var same = P.filter(function (q) { return q !== p && q.row === p.row && q.start != null && Math.abs((q.start - t) % p.len) < 1e-6; }).length;
      if (!uni && same >= 2 && r3 > .5) { begin(p, up(t) + 1 + (r2 < .4 ? 1 : 0)); return; }       // too much in step: shift by an eighth or a quarter
      begin(p, t);
    }
    function emit(p, t, out) { var s = p.start, L = p.notes;
      for (var i = p.mark; i < L.length; i++) { var x = L[i], z = x[1] + s; if (z >= t + 1 - EPS) break; p.mark = i + 1; if (z < t - EPS) continue; var v = Math.max(.12, Math.min(1, .34 + .5 * swell(z) + (x[1] === 0 && !x[3] ? .05 : 0)));
        out.push({ t: z, d: x[2], st: x[0] + p.oc, v: x[3] ? v * .7 : v, g: x[3], p: p.k, r: p.row, i: i }); } }
    E.tick = function () {
      var t = E.now, out = []; if (E.done) return out;
      if (E.hold && !end) { Object.keys(due).forEach(function (n) { if (due[n] > t) due[n]++; }); regEnd++; E.end++; P.forEach(function (p) { if (p.when != null) p.when++; }); }
      if (final && !end && !E.hold && !E.stopping && t >= regEnd - EPS && P.every(function (p) { return p.out || nextRow(p, p.row + 1) == null; })) {
        var left = Math.max(48, E.end - t); end = { at: t, len: left * .2 };                       // three large swells, then one after another
        P.map(function (p) { return { p: p, x: p.r() }; }).sort(function (x, y) { return x.x - y.x; }).forEach(function (q, i) { q.p.drop = t + left * (.62 + .33 * (N > 1 ? i / (N - 1) : 1)); if (q.p.rest) q.p.free = Math.min(q.p.free, t + 4); }); }
      if (end && E.hold) { end.at++; P.forEach(function (p) { p.drop++; }); }
      P.forEach(function (p) { var guard = 0;
        while (!p.out && p.free < t + 1 - EPS && guard++ < 24) { if (p.start != null) emit(p, t, out); decide(p, Math.max(p.free, t)); }
        if (p.start != null && !p.out) emit(p, t, out); });
      E.phase = t < lead ? "lead" : E.stopping ? "stopping" : end ? "end" : uni && uni.at != null && t >= uni.at ? "unison" : uni ? "gather" : "play"; E.now = t + 1;
      if (P.every(function (p) { return p.out; })) { E.done = true; E.phase = "done"; }
      return out;
    };
    E.unison = function () { return uni && uni.n; }; E.last = function () { return b; };
    E.state = function () { return P.map(function (p) { return { row: p.row, playing: p.start != null && !p.out && p.start < E.now, rest: p.rest, out: p.out, oct: p.oct, start: p.start, len: p.len }; }); };
    return E;
  };
})(typeof window !== "undefined" ? window : globalThis);
