// ambient-cell.js — the Ambient Generator's cell: a very short melody, played again and again and varied by chance. Load before ambient-kit.js.
//   w.P.cellNotes = [{ st, d }]   st = semitones from the loops' root (w.loopRoot()) or null for a rest, d = length in eighth notes, g = 1: a grace note.
//   Saved as "cell:notes" = "0:2 4:1 r:1 7:4" ("0g:0.2" = a grace note, {C} in ABC; AmbientCell.parse / .format). Controls: every key starting with "cell" (scope "cell").
//   AmbientCell.read(abc, fifths) -> { notes: [{ m, d }] } or { error }; L:1/8; pitches go through AmbientNotes.read.
//   AmbientCell.vary(cell, P, rnd, pcs) -> { items: [{ st, d, at, len, v }], total, did: ["..."] }: at / len in eighths, after rubato. P = the chances.
//   AmbientCell.engine(api) -> { tick(now), ask(plain), last }: api = { P(), V(k), play(st, t, dur, v), pcs() }
(function () {
  "use strict";
  var AC = window.AmbientCell = {}, MAX = 32, GR = .2;   // GR: a grace note's length, taken from the note after it
  AC.parse = function (t) { var out = []; String(t == null ? "" : t).split(/\s+/).forEach(function (x) { var m = /^(r|-?\d+)(g?):(\d+(?:\.\d+)?)$/.exec(x); if (!m || out.length >= MAX) return; var s = m[1] === "r" ? null : +m[1], d = +m[3]; if ((s == null || Math.abs(s) <= 48) && d > 0 && d <= 32) out.push(m[2] && s != null ? { st: s, d: Math.min(d, .5), g: 1 } : { st: s, d: d }); }); return out; };
  AC.format = function (a) { return a.map(function (x) { return (x.st == null ? "r" : x.st) + (x.g ? "g" : "") + ":" + +x.d.toFixed(4); }).join(" "); };
  AC.read = function (text, f) {
    var re = /((?:\^\^|\^|__|_|=)?[A-Ga-g][,']*|[zx])(\d*)(\/*)(\d*)|([\s|:]+)|(.)/g, m, ns = [], pit = [], k = 0, gr = false;
    while ((m = re.exec(String(text)))) { if (m[6] === "{" || m[6] === "}") { gr = m[6] === "{"; continue; } if (m[6]) return { error: "“" + m[6] + "” can't be used here. Write single notes and rests: C D E … c d e, z for a rest, ^ sharp, _ flat, , and ' for octaves, then a length in eighth notes (C2 is a quarter, C/ a sixteenth); {C} is a grace note." }; if (!m[1]) continue;
      var d = (m[2] ? +m[2] : 1) / (m[4] ? +m[4] * (m[3].length > 1 ? Math.pow(2, m[3].length - 1) : 1) : Math.pow(2, m[3].length)); if (!(d > 0 && d <= 32)) return { error: "The length of “" + m[0] + "” has to be more than 0 and at most 32 eighths." };
      var rest = /^[zx]$/.test(m[1]); ns.push(gr && !rest ? { m: 0, d: GR, g: 1 } : { m: rest ? null : 0, d: d }); if (!rest) pit.push(m[1]); }
    if (ns.length > MAX) return { error: "A cell has at most " + MAX + " notes and rests." };
    var r = window.AmbientNotes ? AmbientNotes.read(pit.join(" "), f) : { error: "ambient-notes.js is missing" }; if (r.error) return r;
    ns.forEach(function (n) { if (n.m != null) n.m = r.notes[k++]; }); return { notes: ns };
  };
  function len(d) { if (Math.abs(d - 1) < 1e-6) return ""; for (var i = 0, D = [1, 2, 4, 8, 3, 6, 16]; i < D.length; i++) if (Math.abs(d * D[i] - Math.round(d * D[i])) < 1e-4) return Math.round(d * D[i]) + (D[i] > 1 ? "/" + D[i] : ""); return String(Math.max(1, Math.round(d))); }
  AC.write = function (items, root, f) { var n = AmbientNotes.write(items.filter(function (x) { return x.st != null; }).map(function (x) { return root + x.st; }), f), k = 0; return items.map(function (x) { return x.g && x.st != null ? "{" + n[k++] + "}" : (x.st == null ? "z" : n[k++]) + len(x.d); }).join(" "); };

  AC.vary = function (cell, P, R, pcs) {
    var a = cell.map(function (x, n) { var b = cell[n - 1]; return { st: x.st, d: b && b.g && !x.g ? Math.max(.1, x.d - b.d) : x.d, g: x.g }; }), did = [], i, t;
    function hit(k) { return R() < P[k]; }
    function pick(n) { return Math.floor(R() * n); }
    function notes() { return a.filter(function (x) { return x.st != null; }); }
    // steps in the scale: a note outside it keeps its distance above the scale note below it
    function deg(st) { var o = Math.floor(st / 12), p = st - 12 * o, j = 0; pcs.forEach(function (q, n) { if (q <= p) j = n; }); return { n: o * pcs.length + j, up: p - pcs[j] }; }
    function at(n, up) { var o = Math.floor(n / pcs.length); return 12 * o + pcs[n - o * pcs.length] + up; }
    if (notes().length > 2 && hit("cellFrag")) { var N = a.length, keep = Math.max(2, Math.round(N * (.4 + R() * .4))); if (keep < N) { if (R() < .5) { a = a.slice(0, keep); did.push("only the beginning"); } else { a = a.slice(N - keep); did.push("only the end"); } } }
    var ns = notes(), p = ns.map(function (x) { return x.st; });
    if (ns.length > 1 && hit("cellOrd")) { var kind = P.cellOrdK === "any" ? ["swap", "rotate", "back", "shuffle"][pick(4)] : P.cellOrdK, q = p.slice();
      if (kind === "rotate") { var r = 1 + pick(q.length - 1); q = q.slice(r).concat(q.slice(0, r)); did.push("starting from note " + (r + 1)); } else if (kind === "back") { q.reverse(); did.push("backwards"); }
      else if (kind === "shuffle") { for (i = q.length - 1; i > 0; i--) { var j = pick(i + 1); t = q[i]; q[i] = q[j]; q[j] = t; } did.push("notes shuffled"); } else { i = pick(q.length - 1); t = q[i]; q[i] = q[i + 1]; q[i + 1] = t; did.push("notes " + (i + 1) + " and " + (i + 2) + " swapped"); }
      ns.forEach(function (x, n) { x.st = q[n]; }); }
    if (ns.length > 1 && hit("cellInv")) { var c = deg(ns[0].st).n; ns.forEach(function (x) { var d = deg(x.st); x.st = at(2 * c - d.n, d.up); }); did.push("upside down"); }
    if (ns.length && hit("cellTrn")) { var s = (1 + pick(Math.max(1, Math.round(P.cellTrnA)))) * (R() < .5 ? -1 : 1); ns.forEach(function (x) { var d = deg(x.st); x.st = at(d.n + s, d.up); }); did.push("moved " + Math.abs(s) + (Math.abs(s) === 1 ? " step " : " steps ") + (s > 0 ? "up" : "down")); }
    function oct() { return 12 * (1 + pick(Math.max(1, Math.round(P.cellOctR)))) * (P.cellOctD === "up" ? 1 : P.cellOctD === "down" ? -1 : R() < .5 ? -1 : 1); }
    if (ns.length && hit("cellOctP")) { t = oct(); ns.forEach(function (x) { x.st += t; }); did.push("all " + Math.abs(t / 12) + " oct " + (t > 0 ? "up" : "down")); }
    var moved = 0; ns.forEach(function (x) { if (hit("cellOctN")) { x.st += oct(); moved++; } }); if (moved) did.push(moved + (moved === 1 ? " note" : " notes") + " in another octave");
    if (ns.length > 1 && P.cellDrop > 0) { var cut = ns.filter(function () { return hit("cellDrop"); }); if (cut.length === ns.length) cut.splice(pick(cut.length), 1); cut.forEach(function (x) { x.st = null; }); if (cut.length) did.push(cut.length + (cut.length === 1 ? " note" : " notes") + " left out"); }
    if (hit("cellAug")) { t = R() < .5 ? 2 : .5; a.forEach(function (x) { x.d *= t; }); did.push(t > 1 ? "twice as long" : "twice as fast"); }
    // timing. Rubato: the pulse leans (a little slow at one end, quick at the other), each note strays a little, and the last one is held
    var T = a.reduce(function (z, x) { return z + x.d; }, 0), on = [], x0 = 0; a.forEach(function (x) { on.push(x0); x0 += x.d; }); on.push(T);
    var A = P.cellRubA, rub = a.length > 1 && A > 0 && hit("cellRub"), sc = 1, lean = (R() < .5 ? -1 : 1) * (.35 + .65 * R()); if (rub) did.push("rubato");
    if (P.cellTmpA > 0 && hit("cellTmp")) { sc = Math.pow(2, (R() * 2 - 1) * P.cellTmpA); did.push(sc > 1 ? "slower" : "faster"); }
    var w = rub ? on.map(function (o, n) { if (!n) return 0; var x = o / T, z = T * (x + lean * A * .13 * Math.sin(2 * Math.PI * x)); return n === a.length ? T * (1 + A * .3) : z + (R() * 2 - 1) * A * .32 * Math.min(a[n - 1].d, a[n].d); }) : on.slice();
    for (i = 1; i < w.length; i++) w[i] = Math.max(w[i], w[i - 1] + .12 * a[i - 1].d);
    var items = a.map(function (x, n) { return { st: x.st, d: x.d, g: x.g, at: w[n] * sc, len: (w[n + 1] - w[n]) * sc, v: Math.max(.08, .72 * (1 - P.cellVel * .75 * R())) }; });
    return { items: items, total: w[w.length - 1] * sc, did: did };
  };
  AC.CH = ["cellFrag", "cellOrd", "cellInv", "cellTrn", "cellOctP", "cellOctN", "cellDrop", "cellAug", "cellRub", "cellTmp"];   // the chances
  // ---- other sources for the notes (2026-12-01): "turing" a shift register (sequencers.js's own, loaded on demand), "pink" 1/f noise by the
  // Voss-McCartney method, and a Euclidean rhythm (cellEucK hits in cellEucN eighths; 0 steps = off) for any source. One state per engine.
  AC.SRC = ["cellSrc", "cellLen", "cellLock", "cellRange", "cellEucK", "cellEucN", "cellEucR"];
  var asked = false;
  AC.logic = function () { if (window.SeqPage && SeqPage.logic) return SeqPage.logic; if (!asked) { asked = true; var s = document.createElement("script"); s.src = "/apps/shared/sequencers.js"; document.head.appendChild(s); } return null; };
  AC.voss = function (rnd) { var v = [], n = 0; for (var k = 0; k < 5; k++) v.push(rnd()); return function () { n++; for (var k = 0; k < 5; k++) if (n % (1 << k) === 0) v[k] = rnd(); return v.reduce(function (a, b) { return a + b; }, 0) / 5; }; };
  AC.source = function (rnd) {
    var reg = null, pink = null, S = { on: function (P) { return (P.cellSrc && P.cellSrc !== "written") || P.cellEucN >= 1; } };
    // the notes of one pass: the written cell itself, unless a source or a Euclidean rhythm is on
    S.next = function (cell, P, pcs) {
      if (!S.on(P)) return cell; var G = AC.logic(), n = Math.max(1, Math.min(16, Math.round(P.cellLen))), N = Math.min(16, Math.round(P.cellEucN || 0)), K = Math.min(N, Math.max(1, Math.round(P.cellEucK))), R = Math.round(P.cellEucR || 0), out = [], i = 0, w = 0;
      if (!G) return cell; var mine = cell.filter(function (x) { return x.st != null; });
      function deg(d) { var o = Math.floor(d / pcs.length); return 12 * o + pcs[d - o * pcs.length]; }
      function pitch() {
        if (P.cellSrc === "turing") { if (!reg) { reg = []; for (var j = 0; j < 16; j++) reg.push(rnd() < .5 ? 1 : 0); } G.shift(reg, n, (1 - P.cellLock) / 2, rnd); return deg(Math.round(G.frac(reg, n) * P.cellRange)); }
        if (P.cellSrc === "pink") { pink = pink || AC.voss(rnd); return deg(Math.max(0, Math.min(Math.round(P.cellRange), Math.round((.5 + (pink() - .5) * 1.6) * P.cellRange)))); }
        return mine.length ? mine[w++ % mine.length].st : null;
      }
      if (N) for (i = 0; i < N; i++) out.push({ st: G.euclid(i, K, N, R) ? pitch() : null, d: 1 }); else for (i = 0; i < n; i++) out.push({ st: pitch(), d: 1 });
      return out;
    };
    S.reg = function () { return reg; };
    return S;
  };
  AC.engine = function (api) {
    var q = [], next = null, want = null, E = { last: null }, src = E.src = AC.source(function () { return Math.random(); });
    E.ask = function (plain) { want = { plain: plain }; };
    E.clear = function () { q = []; next = null; E.last = null; };
    E.tick = function (now) {
      var cell = api.cell(), on = api.V("cell") > .003, can = cell.some(function (x) { return x.st != null; }); if (!can && (on || want)) can = src.on(api.P()) && api.P().cellSrc !== "written" && !!AC.logic();
      if (want) { q = []; next = now + .06; }
      if (next == null) next = now + 1.5;
      if (now + .2 >= next && can && (on || want)) {
        var W = want; want = null; var P = api.P(), beat = 30 / P.cellTempo, v; if (W && W.plain) { AC.CH.forEach(function (k) { P[k] = 0; }); P.cellVel = 0; } var pc = api.pcs(); v = AC.vary(src.next(cell, P, pc), P, Math.random, pc);
        var t0 = Math.max(next, now + .02), silent = !W && Math.random() >= P.cellProb, gap = P.cellGap * (1 + (Math.random() * 2 - 1) * P.cellGapV);
        if (!silent) { v.items.forEach(function (x) { x.t = t0 + x.at * beat; if (x.st != null) q.push({ x: x, dur: Math.max(.08, x.len * beat * P.cellLeg) }); }); E.last = { v: v, t: t0, end: t0 + v.total * beat }; }
        E.rested = silent; next = t0 + v.total * beat + gap;
      } else if (!on && !want && now > next) next = now + .5;
      q = q.filter(function (n) { if (n.x.t > now + .2) return true; if (n.x.t > now - .3) api.play(n.x.st, Math.max(now + .005, n.x.t), n.dur, n.x.v); return false; });
    };
    return E;
  };

  // ---- the controls (made early, so presets, LFOs and transitions know them)
  AC.controls = function (w, box, insts) {
    var pct = function (v) { return v < .005 ? "never" : v > .995 ? "always" : Math.round(v * 100) + "%"; }, s1 = function (v) { return v.toFixed(1) + " s"; };
    var d = {}, el = SynthKit.kit.el; function grp(n, t) { d[n] = el("div", "sk-ctls amb-cellg"); d[n].appendChild(el("strong", "amb-cellh", t)); box.appendChild(d[n]); return d[n]; }
    function num(g, k, label, lo, hi, step, v, fmt) { w.num(k, { label: label, min: lo, max: hi, step: step, value: v, fmt: fmt }, d[g]); }
    grp("play", "How it plays"); w.pick("cellInst", "Sound", insts.filter(function (x) { return x[0] !== "same"; }), "piano", d.play);
    num("play", "cell", "Cell level", 0, 1.5, .01, 0, function (v) { return v < .01 ? "off" : Math.round(v * 100) + "%"; }); num("play", "cellTempo", "Tempo", 15, 200, 1, 60, function (v) { return "♩ = " + Math.round(v); }); num("play", "cellBase", "Octave", -3, 3, 1, 0, function (v) { return v ? (v > 0 ? "+" : "") + v : "as written"; }); num("play", "cellLeg", "Note length", .1, 4, .05, 1, function (v) { return "x" + v.toFixed(2); });
    num("play", "cellProb", "Plays when its turn comes", 0, 1, .01, 1, pct); num("play", "cellGap", "Silence after it", 0, 60, .1, 6, s1); num("play", "cellGapV", "Silence varies by", 0, 1, .01, .3, function (v) { return "±" + Math.round(v * 100) + "%"; }); num("play", "cellVel", "Loudness varies", 0, 1, .01, .3, function (v) { return Math.round(v * 100) + "%"; });
    grp("oct", "Octaves"); num("oct", "cellOctP", "Whole cell displaced", 0, 1, .01, .2, pct); num("oct", "cellOctN", "Each note displaced", 0, 1, .01, .1, pct); num("oct", "cellOctR", "By up to", 1, 3, 1, 1, function (v) { return v + (v === 1 ? " octave" : " octaves"); }); w.pick("cellOctD", "Direction", [["both", "Up or down"], ["up", "Up"], ["down", "Down"]], "both", d.oct);
    grp("time", "Time"); num("time", "cellRub", "Rubato", 0, 1, .01, .6, pct); num("time", "cellRubA", "How much rubato", 0, 1, .01, .4, function (v) { return v < .02 ? "strict" : v < .35 ? "a little" : v < .7 ? "free" : "very free"; }); num("time", "cellTmp", "Another tempo", 0, 1, .01, 0, pct); num("time", "cellTmpA", "Tempo moves by up to", 0, 1, .01, .3, function (v) { return "x" + Math.pow(2, v).toFixed(2); }); num("time", "cellAug", "Twice as long or fast", 0, 1, .01, 0, pct);
    grp("ord", "Order and notes"); w.pick("cellOrdK", "New order", [["swap", "Two neighbours swap"], ["rotate", "Start from another note"], ["back", "Backwards"], ["shuffle", "Shuffled"], ["any", "Any of these"]], "swap", d.ord); num("ord", "cellOrd", "Different order", 0, 1, .01, .25, pct); num("ord", "cellDrop", "Each note left out", 0, 1, .01, 0, pct); num("ord", "cellFrag", "Only part of it", 0, 1, .01, 0, pct); num("ord", "cellTrn", "Moved along the scale", 0, 1, .01, 0, pct); num("ord", "cellTrnA", "By up to", 1, 7, 1, 2, function (v) { return v + (v === 1 ? " step" : " steps"); }); num("ord", "cellInv", "Upside down", 0, 1, .01, 0, pct);
    grp("src", "Where the notes come from"); w.pick("cellSrc", "Notes", [["written", "As written above"], ["turing", "Déjà vu (shift register)"], ["pink", "1/f noise"]], "written", d.src, function (v) { if (v !== "written") AC.logic(); });
    num("src", "cellLen", "Length", 1, 16, 1, 8, function (v) { return v + (v === 1 ? " step" : " steps"); }); num("src", "cellLock", "Lock", 0, 1, .01, .8, function (v) { return v < .01 ? "all new" : v > .995 ? "locked" : Math.round(v * 100) + "%"; }); num("src", "cellRange", "Range", 1, 14, 1, 7, function (v) { return v + (v === 1 ? " scale step" : " scale steps"); });
    w.num("cellEucN", { label: "Euclid steps", min: 0, max: 16, step: 1, value: 0, fmt: function (v) { return v ? v + " steps" : "off"; }, on: function (v) { if (v) AC.logic(); } }, d.src); num("src", "cellEucK", "Euclid hits", 1, 16, 1, 3, String); num("src", "cellEucR", "Euclid turned by", 0, 15, 1, 0, String);
    w.P.cellNotes = AC.parse("0:2 4:1 7:3 5:2 4:4");
  };
  AC.KEYS = ["cell", "cellTempo", "cellBase", "cellLeg", "cellProb", "cellGap", "cellGapV", "cellVel", "cellOctP", "cellOctN", "cellOctR", "cellOctD", "cellRub", "cellRubA", "cellTmp", "cellTmpA", "cellAug", "cellOrdK", "cellOrd", "cellDrop", "cellFrag", "cellTrn", "cellTrnA", "cellInv", "cellInst"].concat(AC.SRC);

  // ---- the editor: ABC, a piano that adds notes, and the last version played
  AC.attach = function (w, parts) {
    var box = parts.boxes.cell; if (!box) return; var el = SynthKit.kit.el, button = SynthKit.kit.button, top = el("div", "amb-celled"); box.insertBefore(top, box.children[1] || null);
    var NN = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"], K = { "-7": "Cb", "-6": "Gb", "-5": "Db", "-4": "Ab", "-3": "Eb", "-2": "Bb", "-1": "F", 0: "C", 1: "G", 2: "D", 3: "A", 4: "E", 5: "B", 6: "F#", 7: "C#" };
    function F() { return AmbientNotes.fifths(w.P.key, w.P.mode); }
    var lb = el("label", "amb-cellab", "Cell (ABC, eighth notes) "), inp = el("input", "amb-abc"); inp.type = "text"; inp.spellcheck = false; inp.autocomplete = "off"; lb.appendChild(inp); top.appendChild(lb); var err = el("div", "amb-nerr"); err.setAttribute("role", "alert"); top.appendChild(err);
    var st = el("div", "amb-staff"); top.appendChild(st);
    var tools = el("div", "amb-nh"), L = 1, LB = []; top.appendChild(tools); tools.appendChild(el("span", "", "Length"));
    [[.5, "♬", "sixteenth"], [1, "♪", "eighth"], [1.5, "♪.", "dotted eighth"], [2, "♩", "quarter"], [3, "♩.", "dotted quarter"], [4, "half", "half"], [8, "whole", "whole"]].forEach(function (x) { var b = button(tools, x[1], function () { L = x[0]; LB.forEach(function (y) { y[0].classList.toggle("sk-on", y[1] === L); y[0].setAttribute("aria-pressed", y[1] === L); }); }); b.setAttribute("aria-label", x[2] + " note"); b.setAttribute("aria-pressed", x[0] === L); b.classList.toggle("sk-on", x[0] === L); LB.push([b, x[0]]); });
    button(tools, "Rest", function () { add(null); }); button(tools, "⌫ Last note", function () { set(w.P.cellNotes.slice(0, -1)); }); button(tools, "Clear", function () { set([]); });
    var kb = el("div", "amb-kb amb-cellkb"); kb.setAttribute("role", "group"); kb.setAttribute("aria-label", "Add a note to the cell"); top.appendChild(kb);
    for (var m0 = 48; m0 <= 84; m0++) (function (m) { var b = el("button", "amb-k" + ([1, 3, 6, 8, 10].indexOf(m % 12) >= 0 ? " amb-kb-b" : "")); b.type = "button"; b.setAttribute("aria-label", NN[m % 12] + (Math.floor(m / 12) - 1)); if (m % 12 === 0) b.textContent = "C" + (m / 12 - 1); b.onclick = function () { add(m); }; kb.appendChild(b); })(m0);
    var off = el("div", "amb-nh amb-celloff"), offT = el("span", "", ""), offB = button(off, "Turn it up", function () { w.c.cell.set(1); silent(); }, "btn-outline-primary"); off.insertBefore(offT, offB); off.setAttribute("role", "status"); off.hidden = true; top.appendChild(off);
    function silent() { var has = w.P.cellSrc !== "written" || w.P.cellNotes.some(function (x) { return x.st != null; }), t = !has ? "" : w.c.cell.value < .01 ? "Cell level is off, so this cell makes no sound." : w.P.cellProb < .01 ? "“Plays when its turn comes” is at never, so this cell makes no sound." : ""; if (offT.textContent !== t) offT.textContent = t; off.hidden = !t; offB.hidden = w.c.cell.value >= .01; }
    var go = el("div", "amb-nh"); top.appendChild(go); button(go, "▶ Play a variation", function () { ask(false); }, "btn-outline-primary"); button(go, "▶ Play as written", function () { ask(true); }); button(go, "All changes to never", function () { AC.CH.forEach(function (k) { w.c[k].set(0); }); });
    var say = el("div", "amb-cue-n amb-cellsay"); say.setAttribute("aria-live", "off"); top.appendChild(say); var st2 = el("div", "amb-staff"); st2.hidden = true; top.appendChild(st2);
    function ask(plain) { if (w.P.cellSrc === "written" && !w.P.cellNotes.some(function (x) { return x.st != null; })) { err.textContent = "Write a note first."; return; } if (w.c.cell.value < .01) w.c.cell.set(1); if (!w.running) w.start(); var n = 0, iv = setInterval(function () { var r = w.run(); if (r) r.cell.ask(plain); if (r || ++n > 40) clearInterval(iv); }, 100); }
    function add(m) { if (w.P.cellNotes.length >= MAX) { err.textContent = "A cell has at most " + MAX + " notes and rests."; return; } set(w.P.cellNotes.concat([{ st: m == null ? null : m - w.loopRoot(), d: L }])); }
    function set(a) { w.P.cellNotes = a; err.textContent = ""; draw(); } w.setCell = set;
    function text() { return AC.write(w.P.cellNotes, w.loopRoot(), F()); }
    function eng(box, items) { if (!window.ABCJS) return; var z = window.ABC_ZOOM || 1, n = items.filter(function (x) { return x.st != null; }), mean = n.reduce(function (s, x) { return s + x.st; }, 0) / (n.length || 1) + w.loopRoot(); ABCJS.renderAbc(box, "X:1\nL:1/8\nM:none\nK:" + K[F()] + (mean < 57 ? " clef=bass" : " clef=treble") + "\n" + (items.length ? AC.write(items, w.loopRoot(), F()) : "x4") + " |]\n", { staffwidth: 110 + items.length * 36, scale: .9 * z, add_classes: true, paddingtop: 2, paddingbottom: 2, paddingleft: 4, paddingright: 4 }); }
    function draw() { if (document.activeElement !== inp) inp.value = text(); eng(st, w.P.cellNotes); } w.drawCell = draw;
    inp.onchange = function () { var r = AC.read(inp.value, F()); if (r.error) { err.textContent = r.error; return; } var bad = r.notes.filter(function (n) { return n.m != null && Math.abs(n.m - w.loopRoot()) > 48; })[0]; if (bad) { err.textContent = "That is too far from the key note (four octaves at most)."; return; }
      set(r.notes.map(function (n) { return { st: n.m == null ? null : n.m - w.loopRoot(), d: n.d, g: n.g }; })); inp.value = text(); };
    var dn = w.drawNotes; if (dn) w.drawNotes = function () { dn(); draw(); }; ["key", "mode"].forEach(function (k) { w.c[k].el.addEventListener("change", draw); });
    var seen = null, root = null; setInterval(function () { if (!box.clientWidth) return; silent(); var r = w.run(), E = r && r.cell, l = E && E.last, sig = w.loopRoot() + "," + F(); if (sig !== root) { if (root != null) draw(); root = sig; }
      if (l && l !== seen) { seen = l; st2.hidden = false; eng(st2, l.v.items); } if (E) { say.textContent = l ? (r.ctx.currentTime < l.end ? "Now: " : E.rested ? "Its turn passed in silence. Before that: " : "Last: ") + (l.v.did.join(", ") || "as written") : ""; }
      if (l) { var k = 0, n = [].filter.call(st2.querySelectorAll(".abcjs-note"), function (x) { return !x.classList.contains("abcjs-rest"); }); l.v.items.forEach(function (x, i) { if (x.st == null || x.g) return; var e = n[k++], nx = l.v.items[i + 1]; if (e) e.classList.toggle("amb-celllit", r.ctx.currentTime >= x.t && r.ctx.currentTime < (nx ? nx.t : l.end)); }); } }, 60);
    draw();
  };
  // a cell's notes on a staff (the Cell panel's drawing, for the board too): items [{ st (semitones from root) | null, d (eighths) }]
  var KN = { "-7": "Cb", "-6": "Gb", "-5": "Db", "-4": "Ab", "-3": "Eb", "-2": "Bb", "-1": "F", 0: "C", 1: "G", 2: "D", 3: "A", 4: "E", 5: "B", 6: "F#", 7: "C#" };
  window.AmbientCell.staff = function (box, items, root, f) { if (!window.ABCJS) return false; var n = items.filter(function (x) { return x.st != null; }), mean = n.reduce(function (s, x) { return s + x.st; }, 0) / (n.length || 1) + root;
    ABCJS.renderAbc(box, "X:1\nL:1/8\nM:none\nK:" + KN[f] + (mean < 57 ? " clef=bass" : " clef=treble") + "\n" + (items.length ? window.AmbientCell.write(items, root, f) : "x4") + " |]\n", { staffwidth: 110 + items.length * 36, scale: .9 * (window.ABC_ZOOM || 1), add_classes: true, paddingtop: 2, paddingbottom: 2, paddingleft: 4, paddingright: 4 }); return true; };
  var s = document.createElement("style");
  s.textContent = ".amb-cellg{border-top:1px solid var(--site-border);padding-top:.35rem;margin-top:.5rem;display:flex;flex-wrap:wrap;gap:.5rem .6rem}.amb-cellh{flex:1 0 100%;font-size:.85rem}.amb-cellab{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;font-size:.85rem}.amb-cellab .amb-abc{flex:1 1 14rem;min-width:8rem;font-family:var(--font-mono);padding:.15rem .4rem}.amb-cellkb{max-width:38rem;margin:.4rem 0}.amb-celloff:not([hidden]){display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;border-left:3px solid #b3261e;padding:.35rem .6rem;margin:.4rem 0}.amb-cellsay{min-height:1.5em;margin-top:.3rem}.amb-celllit{fill:#b3261e;color:#b3261e}.amb-panel .amb-cell .sk-c:not(.sk-s){width:5.4rem;text-align:center;align-items:center}.amb-panel .amb-cell .sk-c .sk-cl{text-transform:none;letter-spacing:0;line-height:1.15}.amb-panel .amb-cell .sk-c output{font-size:.7rem}.amb-syn .amb-cell>summary{display:none}" +
    ".amb-syn .sk-body .amb-cellg{display:flex}.amb-tabs .amb-panel .amb-cellg{display:block}.amb-tabs .amb-panel .amb-cell .sk-c:not(.sk-s),.amb-tabs .amb-panel .amb-cell .sk-s{display:grid;grid-template-columns:minmax(0,1fr) auto;width:100%;text-align:left;margin:0 0 .5rem;gap:0 .6rem;align-items:center}.amb-tabs .amb-cell .sk-c output{grid-column:2;grid-row:1;text-align:right}.amb-tabs .amb-cell .sk-c input[type=range]{width:100%;height:36px;grid-column:1/-1;touch-action:pan-y;margin:0}.amb-tabs .amb-cell .sk-s{grid-template-columns:7rem minmax(0,1fr)}.amb-tabs .amb-cellkb .amb-k{flex:1 0 26px}.amb-tabs .amb-cellkb .amb-k.amb-kb-b{flex:0 0 20px;margin:0 -10px}";
  document.head.appendChild(s);
})();
