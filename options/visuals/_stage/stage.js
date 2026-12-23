// stage.js: what the full-screen pictures share. AmbStage.add({ id, title, button, say, fps, build(s) }) puts a button above the generator and returns the stage.
//   build(s) -> { draw(s, dt), resize(s), open(s), close(s), idle(s) }, called once, the first time the picture is opened (or at once with eager: true)
//   s.now     audio time that is being heard (the audio clock less the output delay)     s.run   the live graph or null
//   s.level   { drone, noise, verb, loops, master } 0.. smoothed RMS, measured            s.band(hz)  level of the drone near a frequency, 0..1, measured
//   s.calm    true = little movement (the device asks for it, or the Less movement button)  s.ms    mean milliseconds of script per picture
// Notes: AmbStage.notes = [{ t, m, v, src: "loop" | "cell" | "long", i, k }], every note that really sounds, caught where the app plays it:
//   AmbientTech.engine's worn() is called for each loop note that is loud enough, and answers null when a worn tape drops it; AmbientCell.engine and
//   AmbientTech.engine are given the function that plays their notes. t can be up to 0.2 s ahead. In the app these would be one call in ambient-kit.js sound().
(function start() {
  "use strict"; if (document.readyState === "loading") return document.addEventListener("DOMContentLoaded", start);   // the generator is made when the page has loaded
  if (window.AmbStage) return;
  var w = SynthKit.widgets.filter(function (x) { return x.kind === "ambient"; })[0], A = window.AmbStage = { notes: [], started: 0, stages: [] }, MAX = 12000, seenRun = null, decks = [];
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function val(k, d) { var t = w.modTargets.some(function (x) { return x.k === k; }); return t ? w.modValue(k) : w.c[k] ? w.c[k].value : w.P[k] != null ? w.P[k] : d; }
  function note(n) { if (!(n.v > .004)) return; A.notes.push(n); if (A.notes.length > MAX) A.notes.splice(0, 2000); A.stages.forEach(function (s) { if (s.pic && s.pic.note) s.pic.note(n); }); }
  function root(x) { return x && isFinite(x) ? x : 0; }
  function fresh(r) { if (r && r !== seenRun) { seenRun = r; decks = []; } }
  var cell0 = AmbientCell.engine; AmbientCell.engine = function (o) { var p = o.play; return cell0.call(this, Object.assign({}, o, { play: function (st, t, d, v) { p.apply(this, arguments); note({ t: t, m: w.loopRoot() + st + 12 * (w.P.cellBase || 0), v: v * Math.max(.3, Math.min(1, val("cell", 1))), src: "cell", i: 9, k: 0, d: d }); } })); };
  var tech0 = AmbientTech.engine; AmbientTech.engine = function (o) {
    A.notes = []; A.started = o.c.currentTime; A.gen = (A.gen || 0) + 1;       // a new start of the generator: a new record
    var p = o.play, E = tech0.call(this, Object.assign({}, o, { play: function (i, m, t, v) { p.apply(this, arguments); note({ t: t, m: m, v: v * Math.min(1, val("jumpLvl", 1)), src: "long", i: 10, k: i }); } })), worn = E.worn;
    E.worn = function (dest, t, pass) { var to = worn.apply(this, arguments); if (to) loopNote(dest, t, pass); return to; }; return E; };
  function loopNote(dest, t, pass) {
    var r = w.run(); fresh(r); if (r) { var d = r.deck(); if (decks.indexOf(d) < 0) decks = decks.slice(-3).concat([d]); }
    decks.forEach(function (D) { D.B.forEach(function (b, i) { if (b.g !== dest || !D.loops[i]) return; var L = D.loops[i], S = D.S || w.P;
      L.ev.forEach(function (e, j) { if (e.lit !== t) return; var m = (L.ord ? L.ord[e.litQ] : e.m) + 12 * ((S.oct || 0) + (S.loopOct[i] || 0)), lv = S.loopVel[i], q = lv && lv[e.litQ] != null ? lv[e.litQ] : 1;
        note({ t: t, m: m, v: Math.min(1, e.v * q) * Math.min(1, root(val("lg" + i, 1))) * Math.min(1, val("loopsLvl", 1)), src: "loop", i: i, j: j, k: pass }); }); }); });
  }
  // ---- the shell
  var bar = el("div", "vz-in"); w.host.parentNode.insertBefore(bar, w.host);
  var q = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } }
  var AUTO = "amb-watch-auto";
  A.add = function (o) {
    var s = { o: o, ms: 0, frames: 0, calm: q.matches, level: { drone: 0, noise: 0, verb: 0, loops: 0, master: 0 }, notes: function () { return A.notes; }, val: val, open: false, el: el, w: w, now: 0, run: null };
    var b = el("button", "vz-go"); b.type = "button"; b.innerHTML = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M2 7V2h5M13 2h5v5M18 13v5h-5M7 18H2v-5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>'; b.appendChild(el("strong", "", o.button)); b.appendChild(el("span", "", o.say)); bar.appendChild(b);
    var box = el("div", "vz"); box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", o.title); box.tabIndex = -1; box.dataset.id = o.id;
    var cv = s.cv = el("canvas"); cv.setAttribute("role", "img"); cv.setAttribute("aria-label", o.say); box.appendChild(cv); s.box = box;
    var x = el("button", "vz-x", "✕ Close"); x.type = "button"; box.appendChild(x);
    var ui = s.ui = el("div", "vz-ui"); box.appendChild(ui); var play = btn("▶ Play", function () { w.isPlaying() ? w.stop() : w.run() ? w.stop() : w.start(); lab(); }); play.classList.add("vz-p");
    function btn(t, f) { var e = el("button", "", t); e.type = "button"; e.onclick = f; ui.appendChild(e); return e; } s.btn = btn;
    s.pick = function (label, list, v, f) { var l = el("label"), c = el("select"); l.appendChild(el("span", "", label)); s.fill = s.fill || {}; function fill(L, val0) { c.textContent = ""; L.forEach(function (y) { var op = el("option", "", y[1]); op.value = y[0]; c.appendChild(op); }); c.value = val0; } fill(list, v); c.onchange = function () { f(c.value); s.dirty = true; box.focus({ preventScroll: true }); }; l.appendChild(c); ui.appendChild(l); return { fill: fill, el: c }; };
    function toggle(t, on, f) { var e = btn(t, function () { var y = e.getAttribute("aria-pressed") !== "true"; e.setAttribute("aria-pressed", y); f(y); s.dirty = true; }); e.setAttribute("aria-pressed", on); return e; } s.toggle = toggle;
    document.body.appendChild(box);
    function lab() { var r = w.run(); play.textContent = !r ? "▶ Play" : r.stopping ? "■ Stop now" : "■ Stop"; }
    // ---- what is measured, only while open
    var an = {}, anRun = null, buf = new Float32Array(2048), spec = null, TAP = { "Drone": "drone", "Noise bed": "noise", "Reverb return": "verb", "Loop notes": "loops", "Master (as heard)": "master" };
    function tapOff() { Object.keys(an).forEach(function (k) { try { an[k].n.disconnect(an[k].a); } catch (e) {} }); an = {}; anRun = null; }
    function tap() { var r = w.run(); if (r === anRun) return; tapOff(); anRun = r; if (!r) return; r.taps().forEach(function (t) { var k = TAP[t[0]]; if (!k) return; var a = r.ctx.createAnalyser(); a.fftSize = k === "drone" ? 8192 : 2048; a.smoothingTimeConstant = .5; t[1].connect(a); an[k] = { a: a, n: t[1] }; }); spec = new Float32Array(4096); }
    function measure(dt) { var r = w.run(); Object.keys(s.level).forEach(function (k) { var y = 0; if (an[k] && r) { an[k].a.getFloatTimeDomainData(buf); for (var i = 0; i < 2048; i += 2) y += buf[i] * buf[i]; y = Math.sqrt(y / 1024); } s.level[k] += (y - s.level[k]) * Math.min(1, dt / (k === "drone" ? .18 : .35)); }); if (an.drone) an.drone.a.getFloatFrequencyData(spec); s.bin = r ? r.ctx.sampleRate / 8192 : 0; }
    s.band = function (hz) { if (!an.drone || !s.bin) return 0; var c = Math.round(hz / s.bin), m = -200; for (var i = Math.max(1, c - 1); i <= c + 1 && i < 4096; i++) m = Math.max(m, spec[i]); return Math.max(0, Math.min(1, Math.pow(10, (m + 24) / 20))); };
    s.measure = measure; s.tap = tap; s.tapOff = tapOff;
    function size() { var d = Math.min(o.dpr || 2, window.devicePixelRatio || 1), W = box.clientWidth, H = box.clientHeight; s.W = W; s.H = H; s.d = d; if (!o.gl) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); s.g = cv.getContext("2d"); s.g.setTransform(d, 0, 0, d, 0, 0); } if (s.pic && s.pic.resize) s.pic.resize(s); s.dirty = true; }
    var raf = 0, last = 0, gap = 1000 / (o.fps || 30);
    function frame(t) {
      raf = 0; if (!s.open || document.hidden) return; raf = requestAnimationFrame(frame); var g = s.calm ? Math.max(gap, 240) : gap; if (!s.dirty && t - last < g - 2) return; var dt = Math.min(1, (t - last) / 1000) || .03; last = t; s.dirty = false;
      var t0 = performance.now(); tap(); s.run = w.run(); s.now = s.run ? s.run.ctx.currentTime - (s.run.ctx.outputLatency || 0) : s.now; measure(dt); s.pic.draw(s, dt); var ms = performance.now() - t0; s.frames++; s.ms = s.frames < 5 ? ms : s.ms * .97 + ms * .03; s.worst = s.frames < 5 ? 0 : Math.max(s.worst || 0, ms); s.lastDraw = performance.now();
    }
    function go() { if (!raf && s.open && !document.hidden) { last = performance.now() - gap; raf = requestAnimationFrame(frame); } } s.go = go;
    // ---- hide the buttons when left alone
    var idle = 0, lock = null; function wake(e) { if (!s.open) return; box.classList.remove("vz-alone"); clearTimeout(idle); idle = setTimeout(function () { if (document.activeElement && document.activeElement.tagName === "SELECT" && ui.contains(document.activeElement)) return wake(); box.classList.add("vz-alone"); if (box.contains(document.activeElement)) box.focus({ preventScroll: true }); }, 4000); }
    ["pointermove", "pointerdown", "keydown", "focusin"].forEach(function (k) { box.addEventListener(k, function (e) { if (k === "focusin" && e.target === box) return; wake(); }); });
    function awake() { if (!navigator.wakeLock || !s.open || document.hidden) return; navigator.wakeLock.request("screen").then(function (l) { if (!s.open) l.release(); else lock = l; }).catch(function () {}); }
    s.show = function (full) {
      if (s.open) return; A.stages.forEach(function (y) { if (y !== s) y.shut(); }); s.from = document.activeElement; s.open = true; box.hidden = false; document.documentElement.classList.add("vz-on"); if (!s.pic) s.pic = o.build(s); size(); if (s.pic.open) s.pic.open(s); lab(); if (full && box.requestFullscreen) box.requestFullscreen().catch(function () {}); box.focus({ preventScroll: true }); wake(); awake(); go(); };
    s.shut = function () { if (!s.open) return; s.open = false; box.hidden = true; document.documentElement.classList.remove("vz-on"); cancelAnimationFrame(raf); raf = 0; clearTimeout(idle); tapOff(); if (lock) { lock.release().catch(function () {}); lock = null; } if (s.pic.close) s.pic.close(s); if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); if (s.from && s.from.focus) s.from.focus({ preventScroll: true }); else b.focus(); };
    b.onclick = function () { s.show(true); }; x.onclick = s.shut;
    window.addEventListener("keydown", function (e) { if (s.open && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); s.shut(); } else if (s.open && e.key === "Tab") { var f = [x].concat([].slice.call(ui.querySelectorAll("button,select"))), i = f.indexOf(document.activeElement); e.preventDefault(); wake(); f[(i + (e.shiftKey ? f.length - 1 : 1) + (i < 0 && e.shiftKey ? 1 : 0)) % f.length].focus(); } }, true);
    document.addEventListener("fullscreenchange", function () { if (document.fullscreenElement === box) s.wasFull = true; else if (s.wasFull) { s.wasFull = false; s.shut(); } });
    document.addEventListener("visibilitychange", function () { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; tapOff(); } else { go(); awake(); } });
    window.addEventListener("resize", function () { if (s.open) { size(); go(); } });
    setInterval(function () { if (s.open) lab(); }, 400);
    var isAuto = store(AUTO) === o.id, was = false; setInterval(function () { var p = w.isPlaying(); if (p && !was && store(AUTO) === o.id) s.show(false); was = p; }, 300);
    s.last = function () { var m = toggle("Less movement", s.calm, function (y) { s.calm = y; }); var a = toggle("Open with Play", isAuto, function (y) { store(AUTO, y ? o.id : null); }); a.title = "Next time, this picture opens by itself when the music starts"; return m; };
    A.stages.push(s); if (o.eager) s.pic = o.build(s); return s;
  };
  var css = el("style"); css.textContent = ".vz-in{display:flex;flex-wrap:wrap;gap:.6rem;margin:.6rem 0}.vz-go{display:flex;flex-wrap:wrap;align-items:center;gap:.2rem .7rem;width:100%;text-align:left;background:#17191b;color:#f0ede4;border:0;border-radius:6px;padding:.7rem 1rem;min-height:48px;font:400 .95rem 'Roboto Flex',system-ui,sans-serif;cursor:pointer}.vz-go strong{font-weight:650}.vz-go span{color:#b9b4a7}.vz-go:hover{background:#26292c}.vz-go:focus-visible{outline:3px solid var(--site-accent);outline-offset:2px}" +
    ".vz-on,.vz-on body{overflow:hidden}.vz{position:fixed;inset:0;z-index:3000;background:#000;outline:0;font:400 .95rem 'Roboto Flex',system-ui,sans-serif;overflow:hidden}.vz[hidden]{display:none}.vz canvas{position:absolute;inset:0;width:100%;height:100%;display:block}.vz-x,.vz-ui{position:absolute;transition:opacity .5s}.vz-x{top:max(12px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right))}.vz-ui{left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));display:flex;flex-wrap:wrap;gap:8px;justify-content:center;pointer-events:none}" +
    ".vz button,.vz-ui label{pointer-events:auto;min-height:44px;padding:0 14px;border-radius:22px;border:1px solid var(--vz-line,#ffffff30);background:var(--vz-bg,#101214d9);color:var(--vz-ink,#e9e4d8);font:inherit;display:inline-flex;align-items:center;gap:8px;cursor:pointer}.vz select{font:inherit;font-size:16px;color:inherit;background:transparent;border:0;min-height:42px;max-width:11rem}.vz option{color:#111;background:#fff}.vz button[aria-pressed=true]{background:var(--vz-on,#e9e4d8);color:var(--vz-onink,#111)}.vz :is(button,select):focus-visible{outline:3px solid var(--vz-focus,#ffcf7a);outline-offset:2px}" +
    ".vz-alone{cursor:none}.vz-alone .vz-x,.vz-alone .vz-ui{opacity:0;visibility:hidden;transition:opacity 1.2s,visibility 0s 1.2s}@media(max-width:600px){.vz button,.vz-ui label{padding:0 11px;font-size:.86rem}.vz-ui{gap:6px}}@media(prefers-reduced-motion:reduce){.vz-x,.vz-ui{transition:none!important}}"; document.head.appendChild(css);
})();
