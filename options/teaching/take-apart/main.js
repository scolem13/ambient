// Take it apart: hear a piece one part at a time, then say which part was added, taken away or changed. Answers are drawn at random, every one equally likely.
// For the check: Teach.lab = { ask(level, want), answer(k), play(0|1), q, SOUND, apply(state) }.
(function () { var s = document.createElement("script"); s.src = "/options/teaching/shared.js"; s.onload = main; document.head.appendChild(s);
function main() {
  "use strict";
  var T = Teach, w = T.w, el = T.el, btn = T.btn, KS = ["drone", "loops", "cell", "noise", "space"];
  // three pieces, balanced so that every part is clearly heard when it comes or goes (take-apart/check.cjs measures it)
  var PIECES = [
    { name: "Morning", set: { key: "5", mode: "pent", dtype: "pad", wtPos: 1.2, wtCut: 2, inst: "piano", loops: 7, spread: 1, density: 2, pace: 2.6, oct: 0, color: "pink", swell: .25, rate: .12, decay: 6, room: 0, cellInst: "flute", cellTempo: 84, cellGap: 1.2, cellBase: 0, "cell:notes": "12:1 14:1 16:2 14:1 7:3" }, voices: [[0, 0, .5], [7, 0, .35], [12, 0, .25]], eq: "Wind", lv: { drone: .34, loops: .9, cell: 1.3, noise: .34, space: .62 } },
    { name: "Rain at night", set: { key: "9", mode: "minpent", dtype: "saw", ddet: 1, wtCut: 1.4, inst: "piano", loops: 7, spread: 1, density: 1.8, pace: 2.4, oct: 0, color: "pink", swell: .1, rate: .05, decay: 7, room: 0, cellInst: "flute", cellTempo: 66, cellGap: 1.2, cellBase: 1, "cell:notes": "12:2 10:1 7:1 3:2 5:3" }, voices: [[0, 0, .5], [7, 0, .3]], eq: "Rain on a roof", lv: { drone: .34, loops: .9, cell: 1.3, noise: .5, space: .62 } },
    { name: "High places", set: { key: "7", mode: "lydian", dtype: "pad", wtPos: 2.2, wtCut: 2.4, inst: "piano", loops: 7, spread: 1, density: 2, pace: 2.6, oct: 0, color: "pink", swell: .4, rate: .1, decay: 8, room: 0, cellInst: "flute", cellTempo: 92, cellGap: 1, cellBase: 1, "cell:notes": "12:1 16:1 18:1 19:3 14:2" }, voices: [[0, 0, .5], [7, 0, .35], [14, 0, .2]], eq: "Wind", lv: { drone: .34, loops: .9, cell: 1.3, noise: .34, space: .62 } }
  ];
  var CTL = { drone: "drone", loops: "loopsLvl", cell: "cell", noise: "noise", space: "verb" };
  // what can change in a part (third kind of question): { k, say, on(), off() }
  function voicesUp(d) { w.setVoices(piece.voices.map(function (v) { return [v[0] + d, v[1], v[2]]; })); }
  var CHANGES = [
    { k: "drone", say: "The drone is one octave higher.", on: function () { voicesUp(12); }, off: function () { voicesUp(0); } },
    { k: "drone", say: "The drone has another note. It moved up by four semitones.", on: function () { voicesUp(4); }, off: function () { voicesUp(0); } },
    { k: "loops", say: "The loop notes are one octave higher.", on: function () { w.c.oct.set(1); }, off: function () { w.c.oct.set(0); } },
    { k: "loops", say: "The loop notes are played by chime tubes, not by a piano.", on: function () { w.c.inst.set("chime"); }, off: function () { w.c.inst.set("piano"); } },
    { k: "cell", say: "The melody is twice as fast.", on: function () { w.c.cellTempo.set(piece.set.cellTempo * 2); }, off: function () { w.c.cellTempo.set(piece.set.cellTempo); } },
    { k: "cell", say: "The melody is one octave lower.", on: function () { w.c.cellBase.set(piece.set.cellBase - 1); }, off: function () { w.c.cellBase.set(piece.set.cellBase); } },
    { k: "noise", say: "The noise is deeper, like a rumble.", on: function () { w.c.color.set("brown"); w.setEq(T.eq("Rumble")); w.c.noise.set(.8); }, off: function () { w.c.color.set("pink"); w.setEq(T.eq(piece.eq)); w.c.noise.set(piece.lv.noise); } },
    { k: "noise", say: "The noise is much louder.", on: function () { w.c.noise.set(piece.lv.noise * 2.2); }, off: function () { w.c.noise.set(piece.lv.noise); } },
    { k: "space", say: "The room is much smaller. The notes are dry and close.", on: function () { w.c.verb.set(.06); }, off: function () { w.c.verb.set(piece.lv.space); } },
    { k: null, say: "Nothing changed. Both were the same.", on: function () {}, off: function () {} }
  ];
  var KINDS = [["added", "What is new?", "The second one has one more part. Which part?"], ["gone", "What is missing?", "The second one has lost one part. Which part?"], ["changed", "What is different?", "One part may have changed in the second one. Which part?"]];
  var piece = PIECES[0], on = {}, tab = "listen", hist = {}, marks = [], nodes = {}, kind = "added", q = null, score = [], auto = 0;
  function apply(st) { KS.forEach(function (k) { on[k] = !!st[k]; var x = st[k] ? piece.lv[k] : 0; if (Math.abs(w.P[CTL[k]] - x) > 1e-6) w.c[CTL[k]].set(x); }); }
  function settings(st) { var o = Object.assign({}, piece.set, { voices: piece.voices, eq: piece.eq }); KS.forEach(function (k) { o[CTL[k]] = st[k] ? piece.lv[k] : 0; on[k] = !!st[k]; }); return T.sound(o); }
  function start(st) { T.ready(); T.play(settings(st)); hist = {}; KS.forEach(function (k) { hist[k] = []; }); marks = []; wire(); }
  // a meter on each part, so that the picture shows the real sound
  function wire() { var r = w.run(), c = r.ctx, N = r.nodes(), src = { drone: N.Drone, loops: N.Loops, cell: N.Cell, noise: N.Noise, space: r.wet }; nodes = {}; KS.forEach(function (k) { var a = c.createAnalyser(); a.fftSize = 2048; src[k].connect(a); nodes[k] = a; }); nodes.run = r; }
  function level(k) { var a = nodes[k]; if (!a || nodes.run !== w.run()) return 0; var d = level.d || (level.d = new Float32Array(2048)), s = 0; a.getFloatTimeDomainData(d); for (var i = 0; i < d.length; i++) s += d[i] * d[i]; return Math.sqrt(s / d.length); }

  T.option({ id: "take-apart", title: "Take it apart", label: "🔍 Take it apart", build: function (box, S) {
    var tabs = el("div", "tc-tabs"), A = el("section"), B = el("section"), tb = {}; tabs.setAttribute("role", "tablist");
    [["listen", "1  Listen"], ["guess", "2  Guess"]].forEach(function (t) { var b = el("button", "", t[1]); b.type = "button"; b.setAttribute("role", "tab"); b.onclick = function () { go(t[0]); }; tabs.appendChild(b); tb[t[0]] = b; });
    T.add(box, tabs, A, B);
    function go(t) { if (t !== tab) { T.stop(); clearTimeout(auto); } tab = t; T.set("lab", t); A.hidden = t !== "listen"; B.hidden = t !== "guess"; Object.keys(tb).forEach(function (k) { tb[k].setAttribute("aria-selected", String(k === t)); }); draw(); }

    // ---- 1 Listen
    A.appendChild(el("h2", "", "Hear one part at a time")); A.appendChild(el("p", "", "This piece has five parts. Press Play, then turn parts off and on. Which part do you notice first? Which one is easy to forget?"));
    var top = el("div", "tc-row"), pk = el("select"), lp = btn(null, "▶ Play", function () { if (w.isPlaying()) T.stop(); else start(all()); draw(); }, "tc-go"), bu = btn(null, "Build it up for me", build); pk.setAttribute("aria-label", "Piece");
    PIECES.forEach(function (p, i) { var o = el("option", "", p.name); o.value = i; pk.appendChild(o); }); pk.onchange = function () { piece = PIECES[+pk.value]; var y = w.isPlaying(); clearTimeout(auto); if (y) start(on); draw(); };
    T.add(top, lp, bu, pk); A.appendChild(top); var say = el("p", "tc-small tl-say"); say.setAttribute("role", "status"); A.appendChild(say); var rows = el("div", "tl-rows"), R = {}; A.appendChild(rows);
    function all() { var o = {}; KS.forEach(function (k) { o[k] = 1; }); return o; }
    KS.forEach(function (k) {
      var P = T.PARTS[k], r = el("div", "tl-part"), h = el("div", "tl-name"), cv = el("canvas", "tl-cv"), bs = el("div", "tc-row tl-bs"); r.style.setProperty("--c", P.col); h.appendChild(T.icon(k, 44)); var tx = el("div"); tx.appendChild(el("h3", "", P.name)); tx.appendChild(el("div", "tc-small", P.say)); h.appendChild(tx);
      var t = btn(bs, "On", function () { if (!w.isPlaying()) { var o = {}; o[k] = 1; start(o); } else { var n = Object.assign({}, on); n[k] = !n[k]; clearTimeout(auto); apply(n); } say.textContent = ""; draw(); }), only = k === "space" ? el("span", "tc-small tl-no", "needs another sound") : btn(bs, "Only this", function () { var o = {}; o[k] = 1; clearTimeout(auto); if (w.isPlaying()) apply(o); else start(o); say.textContent = "Only the " + P.name.toLowerCase() + ", with no room around it."; draw(); });
      if (k === "space") bs.appendChild(only); cv.setAttribute("aria-hidden", "true"); T.add(r, h, cv, bs); rows.appendChild(r); R[k] = { r: r, cv: cv, t: t };
    });
    function build() { var i = 0, o = {}; clearTimeout(auto); (function next() { if (tab !== "listen" || (i && !w.isPlaying())) return; var k = KS[i]; o[k] = 1; if (!i) start(o); else apply(o); say.textContent = (i ? "Now also: " : "First: ") + T.PARTS[k].name + ". " + T.PARTS[k].say; draw(); if (++i < KS.length) auto = setTimeout(next, 9000); })(); }

    // ---- 2 Guess
    var kinds = el("div", "tc-row tq-kinds"), KB = {}; kinds.setAttribute("role", "group"); kinds.setAttribute("aria-label", "Kind of question"); B.appendChild(kinds);
    KINDS.forEach(function (k) { KB[k[0]] = btn(kinds, k[1], function () { kind = k[0]; ask(); }); });
    var ti = el("h2"), AB = el("div", "tq-ab"), tiles = [0, 1].map(function (i) { var b = btn(AB, "", function () { play(i, true); }, "tq-tile"); b.appendChild(el("span", "tq-t", i ? "Second" : "First")); b.appendChild(el("span", "tq-s")); var f = el("i"); b.appendChild(f); return b; });
    var opts = el("div", "tq-opts"), OB = {}, fb = el("div", "tq-fb"), tally = el("p", "tc-small"), nx = btn(null, "Next question →", function () { ask(); play(0); }, "tc-go"); fb.setAttribute("role", "status"); opts.setAttribute("role", "group"); opts.setAttribute("aria-label", "Your answer");
    KS.concat("none").forEach(function (k) { var b = btn(opts, "", function () { answer(k); }, "tq-o"); if (k !== "none") b.appendChild(T.icon(k, 34)); b.appendChild(el("span", "", k === "none" ? "Nothing changed" : T.PARTS[k].name)); OB[k] = b; });
    var pic = el("canvas", "tq-pic"); pic.setAttribute("role", "img"); T.add(B, ti, AB, opts, fb, pic, tally);
    // a fair question: the answer is drawn first, every possible answer equally likely; the rest of the question is drawn round it
    function rnd(n) { return Math.floor(Math.random() * n); }
    function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function ask(want) {
      clearTimeout(auto); T.stop(); piece = PIECES[rnd(PIECES.length)]; var A0 = {}, B0 = {}, ch = null, ans;
      if (kind === "changed") { var can = KS.concat("none"); ans = want || can[rnd(can.length)]; var cs = CHANGES.filter(function (c) { return (c.k || "none") === ans; }); ch = cs[rnd(cs.length)]; KS.forEach(function (k) { A0[k] = B0[k] = 1; }); }
      else { ans = want || KS[rnd(KS.length)]; var others = shuffle(KS.filter(function (k) { return k !== ans; })), n = kind === "added" ? 2 : 4;
        if (n === 2 && others.slice(0, 2).every(function (k) { return k === "noise" || k === "space"; })) others = others.slice(2).concat(others.slice(0, 2)).sort(function (a, b) { return (a === "noise" || a === "space") - (b === "noise" || b === "space"); });   // a room with only wind in it says little
        if (ans === "space") others = others.sort(function (a, b) { return (b === "loops") - (a === "loops"); });   // a room is heard on short notes
        others.slice(0, n).forEach(function (k) { A0[k] = B0[k] = 1; }); (kind === "added" ? B0 : A0)[ans] = 1; }
      q = { kind: kind, ans: ans, st: [A0, B0], ch: ch, heard: [0, 0], now: -1, done: null }; Teach.lab.q = q; draw(); return q;
    }
    function play(i, hand) { if (!q) return; clearTimeout(auto); if (!w.isPlaying()) start(q.st[i]); else apply(q.st[i]); if (q.ch) q.ch[i ? "on" : "off"](); if (q.now !== i) marks.push({ t: w.run().ctx.currentTime, i: i }); q.now = i; q.since = performance.now();
      if (!i && !q.heard[1]) auto = setTimeout(function () { if (tab === "guess" && w.isPlaying()) play(1); }, 9000); draw(); }
    function answer(k) {
      if (!q || q.done || !ready()) return; clearTimeout(auto); q.done = k; var ok = k === q.ans, n = k === "none" ? "nothing" : T.PARTS[k].name.toLowerCase(), a = q.ans === "none" ? "" : T.PARTS[q.ans].name.toLowerCase(); score.push({ kind: q.kind, ans: q.ans, said: k, ok: ok });
      fb.innerHTML = ""; fb.className = "tq-fb " + (ok ? "tq-yes" : "tq-not"); fb.appendChild(el("h3", "", ok ? "Yes, that is right." : "Not this time."));
      var there = !ok && q.kind === "added" && q.st[0][k] ? " The " + n + " was already there in the first one." : !ok && q.kind === "gone" && q.st[1][k] ? " The " + n + " is still there in the second one." : !ok && q.kind === "added" ? " There is no " + n + " in either of them." : "";
      fb.appendChild(el("p", "", (q.ch ? q.ch.say : "The " + a + (q.kind === "added" ? " is new in the second one." : " is missing in the second one.")) + there));
      var r = el("div", "tc-row"); fb.appendChild(r); r.appendChild(nx); if (q.ans !== "none" && q.ans !== "space") btn(r, "Hear only the " + a, function () { var o = {}; o[q.ans] = 1; if (!w.isPlaying()) start(o); else apply(o); q.now = -1; draw(); }); btn(r, "First", function () { play(0, true); }); btn(r, "Second", function () { play(1, true); });
      if (w.isPlaying()) q.end = w.run().ctx.currentTime; draw(); nx.focus({ preventScroll: true });
    }
    function ready() { return q && q.heard[0] > 2500 && q.heard[1] > 2500; }
    var last = performance.now(); S.every(100, function () { var n = performance.now(), d = n - last; last = n; if (tab === "guess" && q && q.now >= 0 && w.isPlaying()) { var was = ready(); q.heard[q.now] += d; if (ready() !== was) draw(); tiles[q.now].querySelector("i").style.width = Math.min(100, q.heard[q.now] / 90) + "%"; } });
    S.every(80, function () { if (!w.isPlaying() || !nodes.run) return; var t = nodes.run.ctx.currentTime; KS.forEach(function (k) { var h = hist[k]; h.push([t, level(k)]); if (h.length > 900) h.shift(); }); });
    S.onKey(function (e) { if (tab === "guess" && q && (e.key === "1" || e.key === "2")) play(+e.key - 1, true); });

    // ---- pictures: loudness of each part over time
    function strip(g, k, x0, wd, y, h, t0, t1, alpha) { var H = hist[k] || []; g.save(); g.beginPath(); g.rect(x0, y, wd, h); g.clip(); g.fillStyle = T.PARTS[k].col; g.globalAlpha = alpha == null ? 1 : alpha; H.forEach(function (p) { if (p[0] < t0 || p[0] > t1) return; var v = Math.max(0, Math.min(1, (20 * Math.log10(p[1] + 1e-6) + 62) / 46)), a = v * h / 2, x = x0 + (p[0] - t0) / (t1 - t0) * wd; if (a > .3) g.fillRect(x, y + h / 2 - a, Math.max(1.5, .09 / (t1 - t0) * wd), 2 * a); }); g.restore(); }
    function fit(cv) { var r = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); } var g = cv.getContext("2d"); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); return { g: g, W: W, H: H }; }
    S.frame(function () { if (tab !== "listen") return; var t = nodes.run && w.isPlaying() ? nodes.run.ctx.currentTime : (hist.drone && hist.drone.length ? hist.drone[hist.drone.length - 1][0] : 0); KS.forEach(function (k) { var f = fit(R[k].cv); f.g.fillStyle = "#d8cfc0"; f.g.fillRect(0, f.H / 2 - .5, f.W, 1); strip(f.g, k, 0, f.W, 0, f.H, t - 14, t); }); });
    function picture() { pic.hidden = !(q && q.done); if (pic.hidden) return; var f = fit(pic), g = f.g, NW = 84, h = (f.H - 26) / 5, seg = [0, 1].map(function (i) { var m = marks.filter(function (x) { return x.i === i; }).slice(-1)[0], j = marks.indexOf(m), e = marks[j + 1] ? marks[j + 1].t : q.end; return m ? [m.t + .6, Math.min(e, m.t + 9.6)] : null; }), W2 = (f.W - NW - 10) / 2;
      g.font = "600 13px system-ui"; g.textBaseline = "middle"; ["First", "Second"].forEach(function (t, i) { g.fillStyle = "#1e1c18"; g.fillText(t, NW + i * (W2 + 10), 11); });
      KS.forEach(function (k, j) { var y = 24 + j * h; if (k === q.ans) { g.fillStyle = "#fbe9b8"; g.fillRect(0, y, f.W, h); } g.fillStyle = T.PARTS[k].col; g.font = "600 13px system-ui"; g.fillText(T.PARTS[k].name, 6, y + h / 2); seg.forEach(function (s, i) { var x = NW + i * (W2 + 10); g.strokeStyle = "#d8cfc0"; g.strokeRect(x + .5, y + 2.5, W2 - 1, h - 5); if (s) strip(g, k, x + 1, W2 - 2, y + 3, h - 6, s[0], Math.max(s[0] + 4, s[1])); }); });
      pic.setAttribute("aria-label", "How loud each part was, first and second. " + (q.ch ? q.ch.say : "The difference is the " + (q.ans === "none" ? "" : T.PARTS[q.ans].name.toLowerCase()) + ".")); }
    function draw() {
      var y = w.isPlaying(); lp.textContent = y ? "■ Stop" : "▶ Play"; KS.forEach(function (k) { var o = y && on[k]; R[k].r.classList.toggle("tl-off", !o); R[k].t.textContent = o ? "On" : "Off"; R[k].t.classList.toggle("tc-on1", !!o); R[k].t.setAttribute("aria-pressed", String(!!o)); R[k].t.setAttribute("aria-label", T.PARTS[k].name); });
      Object.keys(KB).forEach(function (k) { KB[k].classList.toggle("tc-on1", k === kind); KB[k].setAttribute("aria-pressed", String(k === kind)); });
      var K = KINDS.filter(function (k) { return k[0] === kind; })[0]; ti.textContent = K[2]; if (!q) return; var rd = ready();
      tiles.forEach(function (b, i) { var now = y && q.now === i; b.classList.toggle("tq-now", now); b.querySelector(".tq-s").textContent = now ? "playing" : "▶ play"; b.querySelector("i").style.width = Math.min(100, q.heard[i] / 90) + "%"; b.setAttribute("aria-pressed", String(now)); });
      OB.none.hidden = kind !== "changed"; KS.concat("none").forEach(function (k) { OB[k].disabled = !rd || !!q.done; OB[k].classList.toggle("tq-ans", !!q.done && k === q.ans); OB[k].classList.toggle("tq-bad", !!q.done && k === q.done && k !== q.ans); });
      if (!q.done) { fb.className = "tq-fb"; fb.textContent = rd ? "What do you think? You can play both again before you answer." : q.heard[0] ? "Listen to both of them first." : "Press First. The second one follows by itself."; }
      picture(); var n = score.length, ok = score.filter(function (s) { return s.ok; }).length; tally.innerHTML = ""; if (n) { tally.appendChild(document.createTextNode(ok + " right out of " + n + ". "));
        var miss = KS.concat("none").map(function (k) { return [k, score.filter(function (s) { return s.ans === k && !s.ok; }).length]; }).filter(function (x) { return x[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; }); if (miss.length && miss[0][0] !== "none") tally.appendChild(document.createTextNode("Missed most: " + T.PARTS[miss[0][0]].name.toLowerCase() + ". Listen for it in part 1. "));
        var c = btn(tally, "Copy my results", function () { T.copy("Take it apart: " + ok + " right out of " + n + "\n" + KINDS.map(function (K) { var a = score.filter(function (s) { return s.kind === K[0]; }); return a.length ? K[1] + " " + a.filter(function (s) { return s.ok; }).length + "/" + a.length : ""; }).filter(Boolean).join("\n") + "\n" + score.map(function (s, i) { var N = function (k) { return k === "none" ? "Nothing changed" : T.PARTS[k].name; }; return (i + 1) + ". " + (s.ok ? "right: " + N(s.ans) : "said " + N(s.said) + ", it was " + N(s.ans)); }).join("\n"), c); }); }
    }
    Teach.lab = { ask: function (k, want) { kind = k; return ask(want); }, answer: answer, play: play, apply: apply, start: start, KS: KS, PIECES: PIECES, CHANGES: CHANGES, setPiece: function (i) { piece = PIECES[i]; }, score: score, level: level, ready: ready };
    S.leave(function () { clearTimeout(auto); }); ask(); go(T.get("lab", "listen")); S.every(400, function () { if (tab === "listen" && w.isPlaying() && nodes.run !== w.run() && !S.warming()) { start(all()); draw(); } if (tab === "listen" && (lp.textContent === "■ Stop") !== w.isPlaying()) draw(); }); addEventListener("resize", picture); S.leave(function () { removeEventListener("resize", picture); });
  } });
  var s = document.createElement("style");
  s.textContent = ".tl-rows{border-top:2px solid #1e1c18}.tl-part{display:grid;grid-template-columns:19rem minmax(0,1fr) 13rem;gap:1rem;align-items:center;padding:.55rem 0;border-bottom:1px solid #d8cfc0}.tl-name{display:flex;gap:.8rem;align-items:center;line-height:1.3}.tl-name h3{margin:0;color:var(--c)}.tl-cv{width:100%;height:64px;display:block}.tl-off .tl-name{opacity:.62}.tl-bs{justify-content:flex-end;flex-wrap:nowrap}.tl-bs .tc-b{white-space:nowrap}.tl-bs .tc-b:first-child{min-width:4.2rem}.tl-no{line-height:1.2}.tl-say{min-height:1.5em;margin:.6rem 0 .4rem;font-size:1rem}" +
    ".tq-kinds{margin-bottom:1.1rem}.tq-ab{display:grid;grid-template-columns:1fr 1fr;gap:.8rem;margin:.8rem 0}.tq-tile{position:relative;overflow:hidden;display:flex;justify-content:space-between;align-items:center;min-height:84px;padding:.6rem 1.2rem .9rem;border-width:2px}.tq-t{font:600 1.5rem/1 var(--font-display)}.tq-tile i{position:absolute;left:0;bottom:0;height:7px;background:#0f6b5f}.tq-now{background:#1e1c18;color:#fff;border-color:#1e1c18}.tq-now i{background:#57c9ba}" +
    ".tq-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(9.5rem,1fr));gap:.6rem;margin:1rem 0}.tq-o{display:flex;gap:.6rem;align-items:center;min-height:60px;text-align:left;font-weight:600}.tq-o.tq-ans{opacity:1;border:3px solid #1a6b44;background:#e7f3ea}.tq-o.tq-bad{opacity:1;border:3px dashed #b5251c}.tq-fb{min-height:3.2rem;padding:.2rem 0}.tq-fb.tq-yes,.tq-fb.tq-not{padding:.8rem 1rem;border-left:6px solid #1a6b44;background:#fff;margin-bottom:.8rem}.tq-fb.tq-not{border-color:#b5251c}.tq-pic{width:100%;height:250px;display:block;margin:.4rem 0 1rem}" +
    "@media(max-width:760px){.tl-part{grid-template-columns:1fr auto;gap:.3rem .6rem}.tl-cv{grid-column:1/-1;height:40px;order:3}.tl-bs{flex-direction:column;align-items:stretch}.tl-bs .tc-b{padding:.4rem .7rem}.tl-no{max-width:6rem;text-align:center}.tq-opts{grid-template-columns:1fr 1fr}.tq-tile{flex-direction:column;align-items:flex-start;justify-content:center;gap:.3rem;padding:.6rem .9rem .9rem}.tc-tabs button{flex:1}}";
  document.head.appendChild(s);
} })();
