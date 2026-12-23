// shared.js — what the five classroom options have in common (each main.js loads it first, through Teach.load's caller at its top):
//   Teach.option({ id, title, label, build(box, S) })   a button beside Play that opens a full screen, and the way out again.
//       build fills box. S = { w, every(ms, fn), frame(fn), onKey(fn), leave(fn), keep() }: timers stop by themselves when the screen closes.
//       The sound the person had is put back on the way out, unless S.keep() was called. An open screen comes back after a reload (sessionStorage).
//   Teach.sound({...})      complete settings: everything silent and neutral, then what is named. voices: [[semitones, cents, level]], eq: name or ten numbers
//   Teach.play(v)           load settings and start, from silence       Teach.loops(list), Teach.seek(s)   own loops on the real engine
//   Teach.lcm(a, b) (BigInt), Teach.when(seconds) -> words, Teach.copy(text, button)
(function () {
  "use strict";
  if (window.Teach) return;
  var w = SynthKit.widgets.find(function (x) { return x.kind === "ambient"; }), T = window.Teach = { w: w }, open = null;
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function btn(box, txt, fn, cls) { var b = el("button", "tc-b " + (cls || ""), txt); b.type = "button"; b.onclick = fn; if (box) box.appendChild(b); return b; }
  T.el = el; T.btn = btn;
  T.add = function (box) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) box.appendChild(arguments[i]); return box; };

  // ---- the five parts of a piece: one name, one colour and one picture each, the same on every screen
  T.PARTS = {
    drone: { name: "Drone", say: "One long sound that does not stop.", col: "#8a4b12", svg: '<path d="M3 15h34M3 20h34M3 25h34" stroke-width="3"/>' },
    loops: { name: "Loops", say: "Single piano notes. Each one comes back after some time.", col: "#0f6b5f", svg: '<circle cx="20" cy="20" r="14" stroke-width="2"/><circle cx="20" cy="6" r="4.5" fill="currentColor"/><circle cx="31" cy="28" r="3.5" fill="currentColor"/>' },
    cell: { name: "Melody", say: "A very short flute tune. It is always the same.", col: "#8a2f5f", svg: '<path d="M4 29h7v-8h7v-8h8v6h10" stroke-width="3" stroke-linejoin="round"/>' },
    noise: { name: "Noise", say: "Wind or rain. It has no note.", col: "#37557d", svg: '<path d="M4 12l5 5 5-9 5 12 5-9 5 8 7-7M4 28l5 4 5-8 5 9 5-8 5 7 7-6" stroke-width="2" stroke-linejoin="round"/>' },
    space: { name: "Room", say: "The echo of a very big room around the other sounds.", col: "#5a4a9c", svg: '<circle cx="9" cy="20" r="3.5" fill="currentColor"/><path d="M17 12a11 11 0 010 16M23 7a18 18 0 010 26M29 3a24 24 0 010 34" stroke-width="2.4"/>' }
  };
  T.icon = function (k, size) { var s = el("span", "tc-ic"); s.style.color = T.PARTS[k].col; s.innerHTML = '<svg viewBox="0 0 40 40" width="' + (size || 40) + '" height="' + (size || 40) + '" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">' + T.PARTS[k].svg + "</svg>"; return s; };

  // ---- settings
  T.sound = function (o) {
    var v = w.fullSettings(w.zeroSettings()); ["cellOctP", "cellOctN", "cellRub", "cellOrd", "cellDrop", "cellAug", "cellTmp", "cellFrag", "cellTrn", "cellInv", "cellGapV", "cellVel"].forEach(function (k) { v[k] = 0; }); v.cellProb = 1; v.cellSrc = "written"; v.cellEucN = 0;
    Object.keys(o).forEach(function (k) { if (k !== "voices" && k !== "eq") v[k] = o[k]; });
    if (o.voices) o.voices.forEach(function (x, j) { ["st", "ct", "lvl"].forEach(function (f, i) { v["voice:" + (j + 1) + ":" + f] = x[i]; }); });
    if (o.eq) T.eq(o.eq).forEach(function (x, i) { v["eq:" + i] = x; });
    for (var i = 1; i < 10; i++) if (!(("loop:" + i + ":lvl") in o)) v["loop:" + i + ":lvl"] = 1;
    return v;
  };
  T.eq = function (e) { return typeof e === "string" ? w.names.NOISE.filter(function (p) { return p.name === e; })[0].eq : e; };
  T.play = function (v) { w.hardStop(); w.loadSettings(v); w.start(); };
  T.stop = function () { w.hardStop(); };
  // the generator's own loops replaced by these: [{ len, notes: [{ at, m, v }] }]; from = seconds already gone, wait = seconds before it starts
  T.loops = function (list, wait) {
    var D = w.run().deck(), z = function () { return 0; }; D.loops = list.map(function (L) { return { len: L.len, ord: null, ev: L.notes.map(function (n) { return { at: n.at || 0, r: 0, q: 0, m: n.m, v: n.v || .7 }; }) }; });
    D.t0 = w.run().ctx.currentTime + (wait == null ? .2 : wait); D.next = D.loops.map(z); D.cyc = D.loops.map(z); D.n = D.loops.map(z); return D; };
  T.seek = function (s) { var c = w.run().ctx.currentTime, D = w.run().deck(); D.t0 = c - s; D.loops.forEach(function (L, i) { var k = Math.max(0, Math.floor(s / L.len)), n = 0; while (k * L.len + L.ev[n].at < s - 1e-6) { n++; if (n >= L.ev.length) { n = 0; k++; } } D.cyc[i] = k; D.next[i] = n; }); };
  T.time = function () { var r = w.run(); return r ? r.ctx.currentTime - r.deck().t0 : 0; };

  // ---- arithmetic, with whole numbers of any size
  T.gcd = function (a, b) { while (b) { var t = a % b; a = b; b = t; } return a; };
  T.lcm = function (a, b) { a = BigInt(a); b = BigInt(b); return a / T.gcd(a, b) * b; };
  T.when = function (s) { var y = 31557600; s = Number(s);
    function n(x, u) { var t = x >= 1e15 ? x.toExponential(1).replace(/e\+?(\d+)/, " × 10^$1") : x >= 1e12 ? (x / 1e12).toPrecision(3) + " trillion" : x >= 1e9 ? (x / 1e9).toPrecision(3) + " billion" : x >= 1e6 ? (x / 1e6).toPrecision(3) + " million" : x >= 100 ? Math.round(x).toLocaleString("en") : String(+x.toFixed(1)); return t + " " + u + (t === "1" ? "" : "s"); }
    return s < 120 ? n(s, "second") : s < 7200 ? n(s / 60, "minute") : s < 172800 ? n(s / 3600, "hour") : s < y ? n(s / 86400, "day") : n(s / y, "year"); };
  T.clock = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + s % 60; };
  T.copy = function (text, b) { var was = b.textContent; function done(t) { b.textContent = t; setTimeout(function () { b.textContent = was; }, 1800); }
    function old() { var a = el("textarea"); a.value = text; (document.querySelector(".tc") || document.body).appendChild(a); a.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} a.remove(); done(ok ? "Copied ✓" : "Could not copy"); }
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { done("Copied ✓"); }, old); else old(); };
  T.get = function (k, d) { try { var x = JSON.parse(sessionStorage.getItem("teach:" + k)); return x == null ? d : x; } catch (e) { return d; } };
  T.set = function (k, x) { try { x == null ? sessionStorage.removeItem("teach:" + k) : sessionStorage.setItem("teach:" + k, JSON.stringify(x)); } catch (e) {} };

  // While a screen is open the cells kept on the cell board stay silent, and changes act at once. Returns the way back.
  T.borrow = function () {
    var was = T.was = w.settings(), cue = w.P.cue, begin = w.clips && w.clips.begin; w.cancelCue(); if (w.program) w.program.stop(); if (w.morphStop) w.morphStop(); if (w.tape && w.tape.on) w.tape.mic(false); w.hardStop(); w.P.cue = "now";
    if (begin) w.clips.begin = function () { return { tick: function () {}, bank: function () {} }; };
    return function (keep) { if (w.morphStop) w.morphStop(); if (!keep) w.hardStop(); if (begin) w.clips.begin = begin; if (!keep) w.loadSettings(was); w.P.cue = cue; }; };
  // the samples are fetched before the first note is needed (until they are there the generator plays a synth bell)
  function warm() { var v = T.sound({ loops: 3, inst: "piano", "loop:2:inst": "flute", "loop:3:inst": "rhodes", loopsLvl: 0 }); w.loadSettings(v); w.start(); setTimeout(function () { if (open && open.warming) { open.warming = false; w.hardStop(); } }, 60); }

  T.option = function (o) {
    var b = SynthKit.kit.button(w.tools, o.label, function () { show(); }, "btn-primary tc-open"); w.tools.insertBefore(b, w.tools.firstChild); b.setAttribute("aria-haspopup", "dialog");
    function show() {
      if (open) return; var back = T.borrow(), dlg = el("div", "tc tc-" + o.id), head = el("header", "tc-h"), box = el("div", "tc-box"), ivs = [], rafs = true, leave = [], keys = [], kept = false, from = document.activeElement;
      dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-label", o.title); head.appendChild(el("h1", "", o.title));
      var x = btn(head, "Close ✕", function () { close(); }, "tc-x"); dlg.appendChild(head); dlg.appendChild(box); document.body.appendChild(dlg); document.documentElement.classList.add("tc-on");
      var hid = [].filter.call(document.body.children, function (c) { return c !== dlg && !/^(SCRIPT|STYLE)$/.test(c.tagName) && !c.inert; }); hid.forEach(function (c) { c.inert = true; });
      var S = { w: w, box: box, dlg: dlg, every: function (ms, f) { var i = setInterval(f, ms); ivs.push(i); return i; }, frame: function (f) { (function go() { if (!rafs) return; f(); requestAnimationFrame(go); })(); }, onKey: function (f) { keys.push(f); }, leave: function (f) { leave.push(f); }, keep: function () { kept = true; }, warming: function () { return !!(open && open.warming); }, close: function () { close(); } };
      function close() { rafs = false; ivs.forEach(clearInterval); leave.forEach(function (f) { f(); }); open = null; T.set("open", null); hid.forEach(function (c) { c.inert = false; }); dlg.remove(); document.documentElement.classList.remove("tc-on"); back(kept); if (w.view) w.view.dirty = true; (from && from.isConnected && from !== document.body ? from : b).focus(); }
      // the page underneath plays notes from the letter keys: not from in here
      dlg.addEventListener("keydown", function (e) { e.stopPropagation(); var typing = /^(TEXTAREA|SELECT)$/.test(e.target.tagName) || (e.target.tagName === "INPUT" && !/range|checkbox|radio/.test(e.target.type)); if (e.key === "Escape") { e.preventDefault(); close(); return; } if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey) keys.forEach(function (f) { f(e); }); });
      open = { id: o.id, S: S, warming: true }; T.set("open", o.id); warm(); o.build(box, S); x.focus({ preventScroll: true }); T.now = S;
    }
    T.show = show; if (T.get("open") === o.id) show();
  };
  // first use of the sound after warming: make sure the warm-up is over
  T.ready = function () { if (open && open.warming) { open.warming = false; w.hardStop(); } };

  var s = document.createElement("style");
  s.textContent = "html.tc-on{overflow:hidden}.tc{position:fixed;inset:0;z-index:1600;overflow:auto;background:#f7f4ef;color:#1e1c18;font:18px/1.5 system-ui,-apple-system,sans-serif;-webkit-overflow-scrolling:touch}" +
    ".tc-h{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:1rem;background:#1d1f21;color:#f0ede4;padding:.45rem max(1rem,calc((100vw - 1080px)/2))}.tc-h h1{flex:1;margin:0;font:600 1.2rem/1.2 var(--font-display)}.tc-box{max-width:1080px;margin:0 auto;padding:1.2rem 1rem 4rem}" +
    ".tc h2{font:600 1.7rem/1.2 var(--font-display);margin:0 0 .4rem}.tc h3{font:600 1.15rem/1.25 var(--font-display);margin:0 0 .3rem}.tc p{margin:.3rem 0 .8rem;max-width:42rem}.tc-small{font-size:.9rem;color:#5c5246}" +
    ".tc-b{font:500 1rem/1.25 system-ui,sans-serif;min-height:44px;padding:.5rem 1rem;border:1.5px solid #b9ae9c;border-radius:8px;background:#fff;color:#1e1c18;cursor:pointer;touch-action:manipulation}.tc-b:hover:not(:disabled){border-color:#1e1c18}.tc-b:disabled{opacity:.45;cursor:default}.tc-b:focus-visible,.tc input:focus-visible,.tc textarea:focus-visible,.tc select:focus-visible{outline:3px solid #2b9c90;outline-offset:2px}" +
    ".tc-go{background:#0f6b5f;border-color:#0f6b5f;color:#fff;font-weight:600}.tc-go:hover:not(:disabled){background:#0a4f47}.tc-on1{background:#1e1c18;border-color:#1e1c18;color:#fff}.tc-x{background:none;color:#f0ede4;border-color:#6a7075}.tc-x:hover:not(:disabled){border-color:#fff}.tc-row{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}" +
    ".tc select,.tc input[type=text],.tc input[type=number],.tc textarea{font:inherit;min-height:44px;border:1.5px solid #b9ae9c;border-radius:8px;background:#fff;color:inherit;padding:.4rem .6rem;max-width:100%}.tc textarea{width:100%;display:block;resize:vertical}.tc input[type=range]{accent-color:#0f6b5f;min-height:32px}.tc-ic{display:inline-grid;place-items:center;flex:none;line-height:0}" +
    ".tc-tabs{display:flex;gap:.4rem;margin:0 0 1.2rem;border-bottom:2px solid #d8cfc0}.tc-tabs button{font:600 1.05rem/1 var(--font-display);padding:.8rem 1rem;border:0;background:none;color:#5c5246;cursor:pointer;border-bottom:4px solid transparent;margin-bottom:-2px;min-height:44px}.tc-tabs button[aria-selected=true]{color:#1e1c18;border-bottom-color:#0f6b5f}.tc-tabs button:focus-visible{outline:3px solid #2b9c90}.sk-tools .tc-open{background:#0f6b5f;color:#fff;border-color:#0f6b5f}" +
    "@media(max-width:600px){.tc{font-size:17px}.tc-box{padding:.9rem .8rem 4rem}.tc h2{font-size:1.4rem}}@media print{html,body{background:#fff!important}body>*:not(.tc):not(.tc-print){display:none!important}html.tc-on{overflow:visible}.tc{position:static;overflow:visible;background:#fff}.tc-h,.tc-noprint{display:none!important}}";
  document.head.appendChild(s);
})();
