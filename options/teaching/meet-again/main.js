// When do they meet again? Two or three loops on the generator's own tape-loop engine, with lengths in whole seconds. Guess when they all start together, then hear it.
// The answer is the lowest common multiple of the lengths, worked out here, never typed in. For the check: Teach.meet.
(function () { var s = document.createElement("script"); s.src = "/options/teaching/shared.js"; s.onload = main; document.head.appendChild(s);
function main() {
  "use strict";
  var T = Teach, w = T.w, el = T.el, btn = T.btn, COL = ["#8a4b12", "#0f6b5f", "#8a2f5f"], NAME = ["A", "B", "C"], NOTE = [53, 60, 69], LO = 2, HI = 12;   // F3, C4, A4: an F major chord when they meet
  var len = [4, 6], mode = "free", guess = null, shown = false, done = false, score = [], task = null, met = 0;
  function answer(a) { return Number(a.reduce(function (x, y) { return T.lcm(x, y); }, 1n)); }
  function pairs(f) { var o = []; for (var a = LO; a <= HI; a++) for (var b = a + 1; b <= HI; b++) if (f(a, b, answer([a, b]))) o.push([a, b]); return o; }
  var TASKS = [
    { t: "Find two different lengths that meet again after exactly 12 seconds.", ok: function (a, m) { return a[0] !== a[1] && m === 12; }, tip: "Both lengths must go into 12 with nothing left over." },
    { t: "Find the two lengths that stay apart for the longest time.", ok: function (a, m) { return m === Math.max.apply(null, pairs(function () { return true; }).map(answer)); }, tip: "Try two long lengths with nothing in common. 12 and 6 have a lot in common." },
    { t: "Find two different lengths where loop B never starts without loop A.", ok: function (a, m) { return a[0] !== a[1] && a[1] % a[0] === 0; }, tip: "Loop A must come back more often than B. Look at the marks: every mark of B needs a mark of A above it." },
    { t: "Find two lengths that are only 1 second apart, but meet again in less than 25 seconds.", ok: function (a, m) { return Math.abs(a[0] - a[1]) === 1 && m < 25; }, tip: "Try short lengths." }
  ];
  function settings() { return T.sound({ key: "5", mode: "major", inst: "piano", loops: len.length, spread: 0, loopsLvl: 1.2, verb: .4, decay: 4, dtype: "pad", drone: .08, wtPos: 1, voices: [[0, 0, .5], [7, 0, .25]] }); }
  function list() { return len.map(function (L, i) { return { len: L, notes: [{ at: 0, m: NOTE[i], v: .85 }] }; }); }
  var mineLen = null;

  T.option({ id: "meet-again", title: "When do they meet again?", label: "⭕ Two loops: when do they meet?", build: function (box, S) {
    // the loop lengths of the person's own piece, read from the real engine once
    T.ready(); var D = null; try { w.loadSettings(T.was); w.start(); D = w.run().deck().loops.map(function (L) { return L.len; }); w.hardStop(); } catch (e) {} mineLen = D;
    var MB = el("div", "tc-row ma-modes"), mb = {}; box.appendChild(MB); [["free", "Try and guess"], ["quiz", "Questions"], ["task", "Puzzles"]].forEach(function (m) { mb[m[0]] = btn(MB, m[1], function () { setMode(m[0]); }); });
    var h = el("h2"), p = el("p"); T.add(box, h, p);
    var ctl = el("div", "ma-ctl"), ST = []; box.appendChild(ctl);
    [0, 1, 2].forEach(function (i) { var c = el("div", "ma-len"), v = el("output"), m, q; c.style.setProperty("--c", COL[i]); c.appendChild(el("span", "ma-n", "Loop " + NAME[i])); m = btn(c, "−", function () { step(i, -1); }); c.appendChild(v); q = btn(c, "＋", function () { step(i, 1); }); m.setAttribute("aria-label", "Loop " + NAME[i] + " shorter"); q.setAttribute("aria-label", "Loop " + NAME[i] + " longer"); v.setAttribute("aria-live", "polite"); ctl.appendChild(c); ST.push({ c: c, v: v, m: m, q: q }); });
    var third = btn(ctl, "＋ Third loop", function () { if (len.length === 2) len.push(5); else len.pop(); change(); }, "ma-third");
    var gr = el("form", "tc-row ma-guess"), gl = el("label", "", "They all start together again after "), gi = el("input"), gb = btn(null, "That is my guess", null, "tc-go"); gi.type = "number"; gi.min = 1; gi.max = 9999; gi.inputMode = "numeric"; gi.setAttribute("aria-label", "Your guess in seconds"); gl.appendChild(gi); gl.appendChild(document.createTextNode(" seconds")); gb.type = "submit"; T.add(gr, gl, gb); box.appendChild(gr);
    gr.onsubmit = function (e) { e.preventDefault(); var n = Math.round(+gi.value); if (!(n > 0)) { gi.focus(); return; } guess = n; judge(); };
    var fb = el("div", "ma-fb"); fb.setAttribute("role", "status"); box.appendChild(fb);
    var pl = el("div", "tc-row ma-play"), pb = btn(pl, "▶ Play the loops", toggle, "tc-go"), sk = btn(pl, "Jump to just before they meet", function () { if (!w.isPlaying()) play(); T.seek(Math.max(0, answer(len) - 4)); met = 0; draw(); }), ck = el("span", "ma-clock"); pl.appendChild(ck); box.appendChild(pl);
    var cv = el("canvas", "ma-cv"); cv.setAttribute("role", "img"); box.appendChild(cv);
    var own = el("section", "ma-own"); box.appendChild(own); drawOwn();

    function setMode(m) { mode = m; T.stop(); task = null; if (m === "quiz") return newQ(); if (m === "task") return newTask(0); len = [4, 6]; change(); }
    function newQ() { var P = pairs(function (a, b, x) { return x <= 60; }), q; do { q = P[Math.floor(Math.random() * P.length)]; if (Math.random() < .5) q = [q[1], q[0]]; } while (q[0] === len[0] && q[1] === len[1]); len = q; change(); }
    function newTask(i) { task = i; len = [5, 10]; if (TASKS[i].ok(len, answer(len))) len = [4, 10]; change(); }
    function step(i, d) { len[i] = Math.max(LO, Math.min(HI, len[i] + d)); change(); }
    function change() { guess = null; done = shown = false; met = 0; gi.value = ""; if (w.isPlaying()) play(); draw(); }
    function play() { T.ready(); T.play(settings()); T.loops(list(), .6); met = 0; }
    function toggle() { if (w.isPlaying()) T.stop(); else play(); draw(); }
    function judge() { if (done) return; done = shown = true; var m = answer(len), ok = guess === m; score.push({ len: len.slice(), g: guess, m: m, ok: ok }); draw(); }
    function explain(box) { var m = answer(len), ul = el("div", "ma-mult"); len.forEach(function (L, i) { var r = el("div"), a = []; for (var k = 1; k * L <= m; k++) a.push(k * L); r.style.color = COL[i]; r.appendChild(el("b", "", NAME[i] + " starts at ")); var txt = a.length > 14 ? a.slice(0, 8).concat("…", a.slice(-3)) : a; txt.forEach(function (x, j) { var s = el(x === m ? "mark" : "span", "", String(x)); if (j) r.appendChild(document.createTextNode(", ")); r.appendChild(s); }); ul.appendChild(r); }); box.appendChild(ul); box.appendChild(el("p", "tc-small", m + " is the first number that is in " + (len.length > 2 ? "all three lists" : "both lists") + ". In mathematics it is called the lowest common multiple.")); }
    function draw() {
      var m = answer(len), y = w.isPlaying(); Object.keys(mb).forEach(function (k) { mb[k].classList.toggle("tc-on1", k === mode); mb[k].setAttribute("aria-pressed", String(k === mode)); });
      h.textContent = mode === "task" ? TASKS[task].t : mode === "quiz" ? "Loop A is " + len[0] + " seconds long. Loop B is " + len[1] + " seconds long." : "Each loop plays one note, again and again.";
      p.textContent = mode === "task" ? "Change the lengths. Then check your answer." : mode === "quiz" ? "They start together. When do they start together again?" : "Choose how long each loop is. They start together. When do they start together again?";
      ST.forEach(function (s, i) { s.c.hidden = i >= len.length; s.v.textContent = len[i] + " s"; s.m.disabled = mode === "quiz" || len[i] <= LO; s.q.disabled = mode === "quiz" || len[i] >= HI; }); third.hidden = mode !== "free"; third.textContent = len.length > 2 ? "− Third loop" : "＋ Third loop";
      gr.hidden = mode === "task" || done; pb.textContent = y ? "■ Stop" : "▶ Play the loops"; fb.innerHTML = ""; fb.className = "ma-fb"; sk.disabled = m <= 5 || !shown; sk.hidden = !shown;
      if (mode === "task") { var r = el("div", "tc-row"); if (!done) btn(r, "Check my answer", function () { done = shown = true; score.push({ task: task, len: len.slice(), m: m, ok: TASKS[task].ok(len, m) }); draw(); }, "tc-go"); else { var ok = TASKS[task].ok(len, m); fb.className = "ma-fb " + (ok ? "ma-yes" : "ma-no"); fb.appendChild(el("h3", "", ok ? "Yes! " + len[0] + " and " + len[1] + " meet again after " + m + " seconds." : "Not yet. " + len[0] + " and " + len[1] + " meet again after " + m + " seconds.")); if (!ok) fb.appendChild(el("p", "", TASKS[task].tip)); explain(fb); }
        if (done && ok || task != null) btn(r, "Another puzzle →", function () { T.stop(); newTask((task + 1) % TASKS.length); }, done && ok ? "tc-go" : ""); fb.appendChild(r); }
      else if (done) { var good = guess === m; fb.className = "ma-fb " + (good ? "ma-yes" : "ma-no"); fb.appendChild(el("h3", "", good ? "Yes, after " + m + " seconds." : "Not this time. You said " + guess + ". The answer is " + m + " seconds."));
        if (!good) { var all = len.every(function (L) { return guess % L === 0; }), some = len.filter(function (L) { return guess % L === 0; }); fb.appendChild(el("p", "", all ? "They do meet at " + guess + " seconds, but they met before that." : some.length ? "At " + guess + " seconds " + len.map(function (L, i) { return guess % L === 0 ? "loop " + NAME[i] + " starts" : "loop " + NAME[i] + " does not"; }).join(", ") + "." : "At " + guess + " seconds no loop starts.")); }
        explain(fb); var r2 = el("div", "tc-row"); if (mode === "quiz") btn(r2, "Next question →", newQ, "tc-go"); else r2.appendChild(el("span", "tc-small", "Change a length to try again.")); var qs = score.filter(function (s) { return s.task == null; }); if (qs.length > 1) r2.appendChild(el("span", "tc-small", qs.filter(function (s) { return s.ok; }).length + " right out of " + qs.length)); fb.appendChild(r2); }
      picture();
    }
    // the time line: a mark for every start; the playhead; the place where all meet, once it is known
    function picture() {
      var r = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; if (!W) return; if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); } var g = cv.getContext("2d"); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H);
      var y = w.isPlaying(), t = y ? T.time() : 0, m = answer(len), span = W < 500 ? 16 : 30, t0 = Math.max(0, t - span * .35), X = function (s) { return 46 + (s - t0) / span * (W - 70); }, n = len.length, top = 26, rh = (H - top - 34) / n;
      if (shown) for (var k = Math.max(1, Math.floor(t0 / m)); k * m <= t0 + span; k++) { if (k * m < t0) continue; g.fillStyle = "#fbe9b8"; g.fillRect(X(k * m) - 14, 4, 28, H - 30); g.fillStyle = "#1e1c18"; g.font = "600 13px system-ui"; g.textAlign = "center"; g.fillText("together", Math.min(W - 32, X(k * m)), 17); }
      len.forEach(function (L, i) { var cy = top + rh * (i + .5); g.strokeStyle = COL[i]; g.globalAlpha = .4; g.lineWidth = 2; g.beginPath(); g.moveTo(46, cy); g.lineTo(W - 10, cy); g.stroke(); g.globalAlpha = 1; g.fillStyle = COL[i]; g.font = "600 20px system-ui"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(NAME[i], 12, cy);
        for (var k = Math.ceil(t0 / L - 1e-9); k * L <= t0 + span; k++) { var d = t - k * L, hot = y && d >= 0 && d < 1.2, R = (hot ? 12 + 8 * (1 - d / 1.2) : 11); g.beginPath(); g.arc(X(k * L), cy, Math.min(R, rh / 2 - 2), 0, 7); g.fillStyle = COL[i]; if (y && k * L < t && !hot) g.globalAlpha = .35; g.fill(); g.globalAlpha = 1; } });
      g.textBaseline = "alphabetic"; g.fillStyle = "#5c5246"; g.font = "13px system-ui"; g.textAlign = "center"; for (var s = Math.ceil(t0 / 2) * 2; s <= t0 + span; s += 2) g.fillText(s, X(s), H - 8); g.fillText("s", 24, H - 8);
      if (y && t >= 0) { g.strokeStyle = "#1e1c18"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(X(t), 20); g.lineTo(X(t), H - 24); g.stroke(); }
      cv.setAttribute("aria-label", "Time line with a mark for each time a loop starts. " + len.map(function (L, i) { return "Loop " + NAME[i] + " every " + L + " seconds"; }).join(", ") + ".");
      var near = y && t > m - .1 && t % m < 2; ck.textContent = y ? Math.max(0, Math.floor(t)) + " s" + (near ? "  Together!" : "") : ""; if (near && !shown) { shown = true; if (!done && mode !== "task") { done = true; fb.className = "ma-fb"; fb.innerHTML = ""; fb.appendChild(el("h3", "", "You heard it: they met again after " + m + " seconds.")); explain(fb); gr.hidden = true; if (mode === "quiz") btn(fb, "Next question →", newQ, "tc-go"); } sk.hidden = false; sk.disabled = m <= 5; }
    }
    function drawOwn() {
      own.innerHTML = ""; if (!mineLen) return; var t = mineLen.map(function (x) { return Math.round(x * 10); }), acc = [], x = 1n; t.forEach(function (L) { x = T.lcm(x, L); acc.push(x); });
      own.appendChild(el("h2", "", "And in your own piece?")); own.appendChild(el("p", "", t.length < 2 ? "The generator has only one loop now. Close this page, add more tape loops, and come back." : "The generator has " + t.length + " tape loops now. This table adds them one at a time."));
      if (t.length < 2) return; var tb = el("table", "ma-t"), hr = el("tr"); ["Loops", "Newest loop", "All start together again after"].forEach(function (q) { hr.appendChild(el("th", "", q)); }); tb.appendChild(hr);
      t.forEach(function (L, i) { if (!i) return; var r = el("tr"), big = el("td"); r.appendChild(el("td", "", "1 to " + (i + 1))); r.appendChild(el("td", "", (L / 10).toFixed(1) + " s")); big.appendChild(el("b", "", T.when(Number(acc[i]) / 10))); r.appendChild(big); tb.appendChild(r); }); own.appendChild(tb);
      own.appendChild(el("p", "tc-small", "Loop 1 is " + (t[0] / 10).toFixed(1) + " seconds long. Each length is rounded to a tenth of a second, and the times are worked out from that. With even smaller fractions it would take longer still."));
    }
    Teach.meet = { answer: answer, set: function (a) { len = a.slice(); change(); }, guess: function (n) { gi.value = n; gr.requestSubmit(); }, len: function () { return len; }, TASKS: TASKS, pairs: pairs, mode: setMode, task: newTask, play: play, mine: function () { return mineLen; }, score: score };
    S.onKey(function (e) { if (e.key === " " && !/^BUTTON$/.test(e.target.tagName)) { e.preventDefault(); toggle(); } }); setMode("free"); S.frame(picture); var was = null; S.every(250, function () { var y = w.isPlaying(); if (y !== was) { was = y; pb.textContent = y ? "■ Stop" : "▶ Play the loops"; } });
  } });
  var s = document.createElement("style");
  s.textContent = ".ma-modes{margin-bottom:1.1rem}.ma-ctl{display:flex;flex-wrap:wrap;gap:.8rem;margin:1rem 0}.ma-len{display:grid;grid-template-columns:44px 6rem 44px;align-items:center;text-align:center;gap:.2rem .5rem;border:2px solid var(--c);border-radius:10px;background:#fff;padding:.5rem .8rem .7rem}.ma-n{grid-column:1/-1;color:var(--c);font:600 1.1rem/1.2 var(--font-display)}.ma-len output{font:600 2rem/1 var(--font-display)}.ma-len .tc-b{padding:0;font-size:1.4rem}.ma-third{align-self:center}" +
    ".ma-guess{font-size:1.1rem;margin:.4rem 0}.ma-guess input{width:5.5rem;font-weight:600;text-align:center}.ma-fb{margin:.6rem 0}.ma-fb.ma-yes,.ma-fb.ma-no{border-left:6px solid #1a6b44;background:#fff;padding:.8rem 1rem}.ma-fb.ma-no{border-color:#b5251c}.ma-mult{font-variant-numeric:tabular-nums;line-height:1.7}.ma-mult mark{background:#fbe9b8;color:inherit;font-weight:700;padding:0 .3em;border-radius:4px}.ma-clock{font:600 1.5rem/1 var(--font-display);font-variant-numeric:tabular-nums}" +
    ".ma-cv{width:100%;height:230px;display:block;background:#fff;border:1px solid #d8cfc0;border-radius:8px;margin:.8rem 0 2.4rem}.ma-play{margin-top:1rem}.ma-t{border-collapse:collapse;margin:.4rem 0}.ma-t th,.ma-t td{text-align:left;padding:.4rem 1.4rem .4rem 0;border-bottom:1px solid #d8cfc0}.ma-t th{font-size:.9rem;color:#5c5246;font-weight:600}.ma-own{border-top:2px solid #1e1c18;padding-top:1.2rem}@media(max-width:600px){.ma-len{flex:1 1 9rem;grid-template-columns:44px 1fr 44px;padding:.5rem}.ma-len output{font-size:1.6rem}.ma-cv{height:200px}}";
  document.head.appendChild(s);
} })();
