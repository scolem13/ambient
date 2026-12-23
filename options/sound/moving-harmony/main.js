// moving-harmony — the drone's chord changes by itself, slowly, every voice going to the nearest note it can.
// It moves the drone voices that are there (w.P.voices, run.morphVoices) and gives the loops the notes of the new chord (w.P.loopSet, run.repitch), so the sound
// is the generator's own. Off puts back the voices and loop notes it found.
//   Chords: from the key (triads, sevenths, sus, add9), from the parallel major or minor as well, or by thirds (chords that share two notes, in any key).
//   Voicing: every way of sending each voice to a chord note at most four semitones off is tried; the cheapest complete one wins (see lead()).
(function () {
  "use strict";
  var TYPES = { maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10], dom7: [0, 4, 7, 10], sus2: [0, 2, 7], sus4: [0, 5, 7], add9: [0, 2, 4, 7], madd9: [0, 2, 3, 7] };
  var SUF = { maj: "", min: "m", dim: "°", maj7: "maj7", min7: "m7", dom7: "7", sus2: "sus2", sus4: "sus4", add9: "add9", madd9: "m(add9)" }, RN = ["I", "♭II", "II", "♭III", "III", "IV", "♯IV", "V", "♭VI", "VI", "♭VII", "VII"];
  var MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
  function md(x) { return ((x % 12) + 12) % 12; }
  var H = window.MovingHarmony = {
    name: function (c) { return window.AmbAdd.name(c.r) + SUF[c.t]; },
    roman: function (c, key) { var r = RN[md(c.r - key)], low = /^(min|dim|madd)/.test(c.t); if (low) r = r.toLowerCase(); return r + { maj: "", min: "", dim: "°", maj7: "maj7", min7: "7", dom7: "7", sus2: "sus2", sus4: "sus4", add9: "add9", madd9: "add9" }[c.t]; },
    pcs: function (c) { return TYPES[c.t].map(function (x) { return md(c.r + x); }); },
    // every chord whose notes are all in the set pcs
    inSet: function (pcs, types) { var o = []; for (var r = 0; r < 12; r++) types.forEach(function (t) { if (TYPES[t].every(function (x) { return pcs.indexOf(md(r + x)) >= 0; })) o.push({ r: r, t: t }); }); return o; },
    // now = the voices' notes, low to high; home = where they began, which pulls them back. -> { to: [notes], cost, moved } or null. fixed = the lowest voice stays where it is (a pedal)
    lead: function (now, c, fixed, home) {
      var P = H.pcs(c), need = P.slice(), n = now.length, best = null, cur = [], third = md(c.r + (/^(min|dim|madd)/.test(c.t) ? 3 : 4));
      var opts = now.map(function (m, i) { if (fixed && i === 0) return [m]; var o = []; for (var d = 0; d <= 4; d++) { if (P.indexOf(md(m + d)) >= 0) o.push(m + d); if (d && P.indexOf(md(m - d)) >= 0) o.push(m - d); } return o.slice(0, 4); });
      (function go(i, cost) {
        if (best && cost >= best.cost) return;
        if (i === n) {
          var have = cur.map(md), miss = need.filter(function (p) { return have.indexOf(p) < 0; }).length; cost += Math.max(0, miss - Math.max(0, need.length - n)) * 9; if (!/^sus/.test(c.t) && have.indexOf(third) < 0) cost += 6; cost += have.filter(function (p) { return p === third; }).length > 1 ? 2 : 0;
          if (!fixed && md(cur[0]) !== c.r) cost += md(cur[0]) === third ? 2 : md(cur[0]) === md(c.r + 7) ? 4 : 5;
          // two voices moving the same way and staying a fifth or an octave apart
          for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) { var da = cur[a] - now[a], db = cur[b] - now[b], iv = md(cur[b] - cur[a]); if (da && da * db > 0 && iv === md(now[b] - now[a]) && (iv === 7 || iv === 0)) cost += iv ? 1.2 : 1.8; }
          if (!best || cost < best.cost) best = { to: cur.slice(), cost: cost, moved: cur.filter(function (m, j) { return m !== now[j]; }).length }; return; }
        opts[i].forEach(function (m) { var k = Math.abs(m - now[i]), x = k + (k > 2 ? (k - 2) * 1.5 : 0); if (home) x += .3 * Math.max(0, Math.abs(m - home[i]) - 4); if (i && m <= cur[i - 1]) x += m === cur[i - 1] ? (now[i] === now[i - 1] ? 0 : 5) : 8; else if (i && m - cur[i - 1] < (cur[i - 1] < 43 ? 7 : 3) && m < 53) x += 2.5; cur.push(m); go(i + 1, cost + x); cur.pop(); });
      })(0, 0);
      return best;
    }
  };

  function start() {
    var A = window.AmbAdd, w = A.gen(), K = SynthKit.kit, el = K.el, S = null, log = [], rnd = Math.random;
    // S = while it is on: { home: voices, sets, ords, mine (the array it last wrote), chord, next, from, T }
    if (w.P.drone < .07) w.c.drone.set(.15);   // the starting preset's drone is too quiet to follow
    var P = A.panel(w, { id: "mh", title: "Harmony that moves", tab: "Harmony", on: ["Off", "On"], start: 1, change: function (x) { if (!x) letGo(); }, about: "The drone changes chord by itself, and each voice goes to the nearest note it can. The loops follow. Each line is one voice; a chord name stands where it changed." });
    var big = el("div", "mh-now"), bn = el("strong", "", "…"), bt = el("span", "", ""); big.appendChild(bn); big.appendChild(bt); P.body.insertBefore(big, P.ctls); big.setAttribute("aria-live", "off");
    var cv = A.canvas(P.body, "The drone's voices over time: each line is one voice", 230, draw); P.body.insertBefore(cv, P.ctls);
    var row = el("div", "sk-presets"); P.body.insertBefore(row, P.ctls); K.button(row, "Next chord now", function () { ready(function () { move(); }); }, "btn-outline-primary"); var hold = K.button(row, "Stay on this one", function () { w.c.mhHold.set(w.P.mhHold ? 0 : 1); }); K.button(row, "Go home", function () { ready(function () { move(home()); }); });
    A.flag(w, "mhHold", hold, 0, ["Stay on this one", "Staying (let it move)"], function (x) { if (!x && S) S.next = now() + w.P.mhEvery * .3; }); var up = K.button(row, "Bring the drone up", function () { w.c.drone.set(.2); }); up.hidden = true;
    var B = P.ctls, T = function (v) { return v < 90 ? Math.round(v) + " s" : (v / 60).toFixed(1).replace(".0", "") + " min"; };
    w.num("mhEvery", { label: "A new chord every", min: 8, max: 600, log: true, value: 30, fmt: T, on: function (v) { if (S && S.next - now() > v * 1.3) S.next = now() + v; } }, B); w.num("mhVary", { label: "Give or take", min: 0, max: .8, step: .01, value: .25, fmt: function (v) { return "±" + Math.round(v * 100) + "%"; } }, B); w.num("mhTake", { label: "Each change takes", min: 1, max: 60, log: true, value: 7, fmt: T }, B);
    w.num("mhCol", { label: "Richness", min: 0, max: 1, step: .01, value: .5, fmt: function (v) { return v < .2 ? "plain chords" : v < .6 ? "some sevenths" : "sevenths, ninths, sus"; } }, B);
    w.pick("mhWay", "Where it goes", [["key", "Stays in the key"], ["borrow", "Borrows from major and minor"], ["thirds", "Wanders by thirds (any key)"]], "key", B); w.pick("mhBass", "Lowest note", [["pedal", "Holds the key note"], ["move", "Moves with the chord"]], "move", B);
    w.pick("mhHow", "Voices", [["fade", "Fade from note to note"], ["slide", "Slide"]], "fade", B); w.pick("mhLoops", "Loops", [["yes", "Follow the chord"], ["no", "Stay in the scale"]], "yes", B, function () { if (S) loops(); });

    function now() { var r = w.run(); return r ? r.ctx.currentTime : 0; } function root() { return w.rootNow(); }
    function keyPcs() { return w.scalePcs().map(function (x) { return md(x + root()); }); }
    function minor() { return w.scalePcs().indexOf(3) >= 0 && w.scalePcs().indexOf(4) < 0; }
    function scale() { var s = w.scalePcs(); if (s.length < 7) s = minor() ? MIN : MAJ; return s.map(function (x) { return md(x + root()); }); }
    function home() { return { r: md(root()), t: minor() ? "min" : w.P.mode === "quartal" ? "sus4" : "maj" }; }
    function ready(f) { w.c.mhOn.set(1); if (!w.running) w.start(); var n = 0, iv = setInterval(function () { tick(); if (S || ++n > 40) { clearInterval(iv); if (S) f(); } }, 60); }
    function notes() { return w.P.voices.map(function (v) { return root() + v.st; }); }
    function take() {   // what is there now is home, and what Off goes back to
      S = { key: root(), home: w.P.voices.map(function (v) { return Object.assign({}, v); }), sets: w.P.loopSet.slice(), ords: w.P.loopOrd.slice(), mine: w.P.voices, chord: home(), mode: w.P.mode, next: now() + Math.min(w.P.mhEvery * .5, 12), recent: [], wrote: [] }; note();
    }
    function note() { log.push({ t: performance.now() / 1000, m: notes(), T: log.length ? w.P.mhTake : 0, name: H.name(S.chord), rn: H.roman(S.chord, root()), v: w.P.voices.map(function (v) { return v.lvl; }) }); if (log.length > 60) log.shift(); }
    function letGo() {
      if (!S) return; var s = S; S = null; if (w.P.voices === s.mine && s.key === root()) { w.P.voices = s.home; show(6); } if (w.P.loopSet.length || s.wrote.length) { s.wrote.forEach(function (x, i) { if (x && w.P.loopSet[i] === x) { w.P.loopSet[i] = s.sets[i]; } }); var r = w.run(); if (r) r.repitch(); } w.onNotes();
    }
    function show(T) { var r = w.run(); w.renderVoices(); if (r && !r.stopping) r.morphVoices(T, w.P.mhHow === "slide"); w.onNotes(); }
    // the loops: chord notes, and scale notes that are not a semitone above one. Loops given notes of their own in the Notes panel keep them
    function loops() {
      var r = w.run(), lr = w.loopRoot(), C = H.pcs(S.chord), set = [], ok = scale().filter(function (p) { return C.indexOf(p) >= 0 || (C.indexOf(md(p - 1)) < 0 && C.indexOf(md(p + 1)) < 0); }).concat(C);
      if (w.P.mhLoops === "yes") for (var x = 0; x <= 26; x++) if (ok.indexOf(md(lr + x)) >= 0) set.push(x);
      for (var i = 0; i < 9; i++) { var own = S.sets[i] && S.sets[i].length && !S.wrote[i]; if (own || (w.P.loopSet[i] && w.P.loopSet[i].length && w.P.loopSet[i] !== S.wrote[i])) continue; w.P.loopSet[i] = S.wrote[i] = set.length ? set.slice() : null; } if (r && !w.inMorph) r.repitch(); w.onNotes();
    }
    function options() {
      var c = S.chord, rich = w.P.mhCol, ty = ["maj", "min"]; if (rich > .15) ty = ty.concat("maj7", "min7"); if (rich > .55) ty = ty.concat("add9", "madd9", "sus2", "sus4", "dom7"); var o = [];
      if (w.P.mhWay === "thirds") { var m = /^(min|dim|madd)/.test(c.t), t = m ? [[-4, "maj"], [0, "maj"], [3, "maj"], [5, "maj"], [1, "maj"]] : [[4, "min"], [0, "min"], [-3, "min"], [5, "min"], [-1, "min"], [4, "maj"], [-4, "maj"]]; t.forEach(function (x) { var q = x[1]; o.push({ r: md(c.r + x[0]), t: q, f: 0 }); if (rich > .3) o.push({ r: md(c.r + x[0]), t: q === "maj" ? "maj7" : "min7", f: .6 }); if (rich > .6) o.push({ r: md(c.r + x[0]), t: q === "maj" ? "add9" : "madd9", f: .6 }); }); return o; }
      o = H.inSet(scale(), ty).map(function (x) { x.f = 0; return x; }); if (w.P.mhWay === "borrow") { H.inSet((minor() ? MAJ : MIN).map(function (x) { return md(x + root()); }), ty).forEach(function (x) { if (!o.some(function (y) { return y.r === x.r && y.t === x.t; })) { x.f = 1; o.push(x); } }); } return o;
    }
    function pick() {   // near but not nearest: what costs about one step a voice, and has not been heard lately
      var N = order(), fixed = w.P.mhBass === "pedal", best = null, top = -1e9, tr = minor(); options().forEach(function (c) { if (c.r === S.chord.r && TYPES[c.t].length <= TYPES[S.chord.t].length) return; var L = H.lead(N.m, c, fixed, N.h); if (!L) return; if (fixed && H.pcs(c).indexOf(md(N.m[0])) < 0 && w.P.mhWay !== "thirds") L.cost += 4;
        var id = c.r + c.t, seen = S.recent.lastIndexOf(id), d = md(c.r - root()), s = -Math.abs(L.cost / N.m.length - .9) * 2.2 + rnd() * 2.4 - (seen >= 0 ? 4 - (S.recent.length - seen) * .5 : 0) - (c.r === S.chord.r ? 2 : 0) - c.f * .5 + (S.recent.length > 4 && d === 0 && (/^(min|madd)/.test(c.t) === tr) ? 1.6 : 0); if (L.moved === 0) s -= 5; if (s > top) { top = s; best = c; } }); return best; }
    function order() { var a = notes().map(function (m, i) { return { m: m, i: i }; }).sort(function (x, y) { return x.m - y.m || x.i - y.i; }); return { m: a.map(function (x) { return x.m; }), i: a.map(function (x) { return x.i; }), h: a.map(function (x) { return S.home[x.i] ? root() + S.home[x.i].st : x.m; }) }; }
    function move(c) {
      if (!S || w.inMorph || !w.P.voices.length) return false; c = c || pick(); if (!c) return false; var N = order(), L = H.lead(N.m, c, w.P.mhBass === "pedal", N.h), V = []; if (!L) return false;
      L.to.forEach(function (m, k) { var j = N.i[k], v = w.P.voices[j], o = { st: Math.max(-24, Math.min(36, m - root())), ct: v.ct, lvl: v.lvl }; if (v.h) o.h = v.h; V[j] = o.st === v.st ? v : o; });
      S.recent.push(c.r + c.t); if (S.recent.length > 8) S.recent.shift(); S.chord = { r: c.r, t: c.t }; w.P.voices = S.mine = V; S.next = now() + w.P.mhEvery * (1 + (rnd() * 2 - 1) * w.P.mhVary); show(w.P.mhTake); note(); clearTimeout(S.lt); var s = S; S.lt = setTimeout(function () { if (S === s) loops(); }, w.P.mhTake * 400); return true;
    }
    function tick() {
      var r = w.run(), d = w.P.drone < .07 && w.P.mhOn; if (up.hidden === !!d) up.hidden = !d; if (!r || r.stopping) return; if (!w.P.mhOn) return; if (w.inMorph || w.morphing && w.morphing()) return; if (!S) { if (w.P.voices.length) take(); return; }
      if (w.P.voices !== S.mine || root() !== S.key || w.P.mode !== S.mode) { var kept = S; S = null; take(); kept.wrote.forEach(function (x, i) { if (x && w.P.loopSet[i] === x) { w.P.loopSet[i] = kept.sets[i]; S.sets[i] = kept.sets[i]; } }); loops(); return; }   // a preset or the Drone panel changed the voices: start again from there
      if (!w.P.mhHold && now() >= S.next) move();
    }
    w.movingHarmony = { state: function () { return S; }, move: move, home: home, log: log, options: options, pcs: function () { return S && w.P.mhOn && w.P.mhLoops === "yes" ? H.pcs(S.chord) : null; } };
    setInterval(tick, 250); function before() { if (S) { var s = S; clearTimeout(s.lt); } }
    // Stop puts the voices back too, so Play always starts from home
    var halt = w.onStart; w.onStart = function (c, out) { var h = halt.call(w, c, out); return function () { before(); var r = S; h(); if (r) { S = null; if (w.P.voices === r.mine) { w.P.voices = r.home; w.renderVoices(); } r.wrote.forEach(function (x, i) { if (x && w.P.loopSet[i] === x) w.P.loopSet[i] = r.sets[i]; }); w.onNotes(); } }; };

    setInterval(function () {
      if (!big.clientWidth) return; var a = "", b = ""; if (!w.P.mhOn) { a = "Off"; b = "The drone and the loops are as you set them."; } else if (!S || !w.running) { a = H.name(home()); b = "Press Play: it starts from here."; } else { a = H.name(S.chord); var n = Math.max(0, S.next - now()); b = H.roman(S.chord, root()) + " in " + A.name(root()) + (minor() ? " minor" : " major") + " · " + (w.P.mhHold ? "staying here" : "next in " + T(n)); if (w.P.drone < .07) b += " · the drone is very quiet"; } if (bn.textContent !== a) bn.textContent = a; if (bt.textContent !== b) bt.textContent = b;
    }, 200);
    var COL = ["#57c9ba", "#e0a44a", "#e07bb0", "#8fb4f0", "#b7d36b", "#c9a2ea", "#f0d27a", "#8ad0e8", "#e89a8a", "#a5c8a0", "#d0b0c8", "#c8c8c8"], z0 = null, z1 = null;
    function draw(g, W, Hh, t) {
      g.fillStyle = "#17191b"; g.fillRect(0, 0, W, Hh); if (!log.length) { g.fillStyle = "#f0ede4"; g.font = "14px system-ui,sans-serif"; g.textAlign = "center"; g.fillText(w.P.mhOn ? "Press Play to hear it" : "Off", W / 2, Hh / 2); g.textAlign = "left"; return; }
      var ev = Math.max(20, Math.min(w.P.mhEvery * (W < 500 ? 3 : 6), (t - log[0].t) * 1.08)), X = function (u) { return W - 46 - (t - u) / ev * (W - 80); }, L = log.filter(function (q, i) { return i === log.length - 1 || X(log[i + 1].t) > 0; }), lo = 999, hi = 0; L.forEach(function (q) { q.m.forEach(function (m) { lo = Math.min(lo, m); hi = Math.max(hi, m); }); }); if (z0 == null) { z0 = lo; z1 = hi; } z0 += (lo - z0) * .06; z1 += (hi - z1) * .06;
      var Y = function (m) { return Hh - 18 - (m - z0) / Math.max(12, z1 - z0) * (Hh - 62); }; g.font = "11px ui-monospace,monospace"; var lastX = -99;
      L.forEach(function (q, k) { var x = Math.max(8, X(q.t)); g.strokeStyle = "#3d4246"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, 30); g.lineTo(x, Hh); g.stroke(); if (x - lastX > 52 || k === L.length - 1) { g.fillStyle = "#f0ede4"; g.font = "600 13px system-ui,sans-serif"; g.fillText(q.name, Math.min(x + 4, W - 70), 14); g.fillStyle = "#b7b5ac"; g.font = "11px system-ui,sans-serif"; g.fillText(q.rn, Math.min(x + 4, W - 70), 28); lastX = x; } });
      var n = L[L.length - 1].m.length; for (var j = 0; j < n; j++) { g.strokeStyle = COL[j % 12]; g.lineCap = "round"; L.forEach(function (q, k) { if (q.m[j] == null) return; var nx = L[k + 1], x0 = Math.max(4, X(q.t)), p = L[k - 1], y = Y(q.m[j]), off = 0; for (var a = 0; a < j; a++) if (q.m[a] === q.m[j]) off += 3; g.lineWidth = 1.6 + 5 * (q.v[j] || .2); var T0 = Math.min(q.T, t - q.t), xa = x0; if (p && p.m[j] != null && p.m[j] !== q.m[j]) { var xb = X(q.t + T0); g.beginPath(); g.moveTo(x0, Y(p.m[j]) + off); var f = q.T ? T0 / q.T : 1, ye = Y(p.m[j]) + (y - Y(p.m[j])) * f; g.bezierCurveTo((x0 + xb) / 2, Y(p.m[j]) + off, (x0 + xb) / 2, ye + off, xb, ye + off); g.stroke(); xa = xb; if (f < 1) return; } g.beginPath(); g.moveTo(xa, y + off); g.lineTo(nx && nx.m[j] != null ? X(nx.t) : X(t), y + off); g.stroke(); }); }
      var last = L[L.length - 1], used = []; last.m.slice().sort(function (a, b) { return a - b; }).forEach(function (m) { var y = Y(m) + 4; if (used.some(function (u) { return Math.abs(u - y) < 11; })) return; used.push(y); g.fillStyle = "#f0ede4"; g.font = "11px ui-monospace,monospace"; g.fillText(A.name(m, 1), W - 38, y); });
    }
    var st1 = el("style"); st1.textContent = ".mh-now{display:flex;flex-wrap:wrap;align-items:baseline;gap:.2rem .9rem;margin:.1rem 0 .3rem}.mh-now strong{font-family:var(--font-display);font-size:1.9rem;line-height:1.1;min-width:4.5rem}.mh-now span{color:var(--site-ink-2);font-size:.92rem}"; document.head.appendChild(st1);
  }
  if (window.AmbAdd) start(); else { var s = document.createElement("script"); s.src = window.AMB_OPTION + "/../_add/add.js"; s.onload = start; document.head.appendChild(s); }
})();
