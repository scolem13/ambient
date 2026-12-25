// ambient-program.js — transitions between presets, sub-presets and the Program of the Ambient Generator (ambient-kit.js calls
// AmbientProgram.attach(w, parts)). Needs ambient-panels.js (w.settings / w.loadSettings: the flat preset keys).
//   w.morph(v, T, { scopes, slide })   glide to the flat settings v over T seconds. Numbers glide (smoothstep, 100 ms steps, the controls
//       move); a change to the loops starts a second deck of loops and cross-fades; the reverb length and the noise colour cross-fade; drone
//       voices both chords share stay, the rest cross-fade or (slide) slide. Menus change at the start. Every key glides on its own, so
//       several morphs on different sections run at once, and a later one takes over the keys it names.
//   Sections ("scopes"): SCOPES, scopeOf(key). A sub-preset is the keys of one section: localStorage "amb-sub" = { scope: [{ name, v }] }.
//   Program: lanes, each { scope: "all" | section, end: "loop" | "stay" | "stop", steps: [{ p, trans, hold }] }, times in seconds; trans is the
//       transition INTO the step. p = "f:" factory preset, "m:" one of Mine, "s:" saved sub-preset, "n:" noise preset, "e:" (Cell board) rows the
//       board performs in order, "e:Rows 1 to 5": the region's length is the players' time for them (ambient-clips.js, w.clips.perform). A section with its own
//       lane is left alone by the "all" lane. localStorage "amb-program" (the one on screen), "amb-programs" (saved ones).
(function () {
  "use strict";
  var AP = window.AmbientProgram = {}, SUB = "amb-sub", NOW = "amb-program", SAVED = "amb-programs";
  var SCOPES = [["key", "Key and scale"], ["drone", "Drone"], ["loops", "Loops"], ["cell", "Cell"], ["voice", "Drone voice"], ["noise", "Noise"], ["space", "Space and tone"], ["bell", "Struck bell"], ["chimes", "Wind chimes"], ["cymbals", "Cymbal swells"], ["tape", "Tape delay"], ["wear", "Wear"], ["jump", "Long piece"], ["lfo", "LFOs"], ["energy", "Energy"], ["board", "Cell board"]];
  function scopeOf(k) {
    return /^(key|mode)$/.test(k) ? "key" : /^(voice:|dl:|drone\d$|d\d(type|ddet|pos|move|age|harm|cut)$|dtype$|drone$|ddet$|jiHz$|wt[A-Z])/.test(k) ? "drone" : /^cell/.test(k) ? "cell" : /^ta[A-Z]/.test(k) ? "tape" : /^wear/.test(k) ? "wear" : /^jump/.test(k) ? "jump" : /^(loop:|inst$|btype$|oct$|loops$|loopsLvl$|spread$|density$|pace$)/.test(k) ? "loops" : /^dv[A-Z]/.test(k) ? "voice" :
      k === "lv" ? "levels" : /^(noise\d?|room|color|swell|rate|n\d(color|swell|rate))$|^(eq|nl):/.test(k) ? "noise" : /^(verb|decay|echo|fb|drive|bright|shim|shim[IT]|f2\w*|sd[A-Z]\w+)$/.test(k) ? "space" : /^sb[A-Z]/.test(k) ? "bell" : /^(chimes$|ch[A-Z])/.test(k) ? "chimes" : /^(cymbals$|cy[A-Z]|cym:)/.test(k) ? "cymbals" :
        /^(l\d[srpu]|lfoAmt)$|^lfo:/.test(k) ? "lfo" : /^(energy$|en:)/.test(k) ? "energy" : "";
  }
  AP.SCOPES = SCOPES; AP.scopeOf = scopeOf;
  // the cell board in the program: off by default (the board stays outside presets and programs). On, a "Cell board" lane's regions are board
  // scenes: which cells are on. Entering one starts those cells and stops the others (they finish their phrase); the move time is not used.
  AP.boardOn = function () { return localStorage.getItem("amb-prog-board") === "1"; };
  AP.setBoard = function (on) { localStorage.setItem("amb-prog-board", on ? "1" : "0"); };
  function read(k, d) { try { var x = JSON.parse(localStorage.getItem(k)); return x == null ? d : x; } catch (e) { return d; } }
  function write(k, x) { try { localStorage.setItem(k, JSON.stringify(x)); return true; } catch (e) { return false; } }
  // "90", "1:30", "1:02:03", "2m", "90s" -> seconds, or null
  AP.parseTime = function (t) { t = String(t).trim().toLowerCase(); var m; if (/^\d+(\.\d+)?\s*s?$/.test(t)) return parseFloat(t); if (/^\d+(\.\d+)?\s*(m|min)$/.test(t)) return parseFloat(t) * 60; if ((m = /^(?:(\d+):)?(\d+):(\d{1,2}(?:\.\d+)?)$/.exec(t))) return (+m[1] || 0) * 3600 + m[2] * 60 + +m[3]; return null; };
  AP.fmtTime = function (s) { s = Math.round(s * 10) / 10; var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), q = Math.round((s % 60) * 10) / 10, z = (q < 10 ? "0" : "") + q; return h ? h + ":" + (m < 10 ? "0" : "") + m + ":" + z : m + ":" + z; };

  AP.attach = function (w, parts) { if (!w.settings) return; morphs(w, parts); subs(w); program(w, parts); if (window.AmbientArrange) AmbientArrange.attach(w); };

  // ---- transitions
  function morphs(w, parts) {
    var LOG = /^(bright|taTone|wtHarm|wtCut|shimT|dvA|dvR|dvCut|l\dr|d\d(harm|cut))$/, STEP = /^(loops|spread|density|pace|decay|oct|chLow|sbNote|sbEvery|cellBase|cellOctR|cellTrnA|cellLen|cellRange|cellEuc[KNR]|jumpN|jumpOct|jumpEvery)$/, NOT = /^(stopMode|stopT|trans|cue|view)$/, g = {}, iv = 0;
    var base = w.settings();
    // a preset as the complete flat settings: what a file leaves out is the generator's starting value
    w.fullSettings = function (v) { v = AmbientPanels.upgrade(v, base); var o = {}; Object.keys(base).forEach(function (k) { if (!NOT.test(k) && !/^(voice:|lfo:)/.test(k)) o[k] = base[k]; });
      Object.keys(v).forEach(function (k) { if (!NOT.test(k)) o[k] = v[k]; });
      if (!Object.keys(v).some(function (k) { return /^voice:/.test(k); })) (w.names.VOICINGS[o.dtype] || w.names.VOICINGS.saw).forEach(function (x, j) { ["st", "ct", "lvl"].forEach(function (f, i) { o["voice:" + (j + 1) + ":" + f] = x[i]; }); });
      if (!("lfoAmt" in v) && !Object.keys(v).some(function (k) { return /^lfo:/.test(k); })) Object.keys(base).forEach(function (k) { if (/^lfo:/.test(k)) o[k] = base[k]; });
      return o; };
    w.factorySettings = function (p) { if (p.saved && window.AMB_DEFAULT) { var ds = w.fullSettings(AMB_DEFAULT.v); return ds; } if (p.zero) { var zs = w.fullSettings(w.zeroSettings()); delete zs["cell:notes"]; return zs; } var v = { lv: 2 }; Object.keys(p.set).forEach(function (k) { v[k] = p.set[k]; }); if (p.color) v.color = p.color; v.swell = p.swell != null ? p.swell : .3; if (p.eq) p.eq.forEach(function (x, i) { v["eq:" + i] = x; });
      if (p.voices) p.voices.forEach(function (x, j) { ["st", "ct", "lvl"].forEach(function (f, i) { v["voice:" + (j + 1) + ":" + f] = x[i]; }); });
      ["density", "pace", "noise", "echo", "fb", "drive", "bright", "chimes", "cymbals", "drone", "verb"].forEach(function (k) { v["en:" + k + ":from"] = k in v ? v[k] : base[k]; }); var fs = w.fullSettings(v); delete fs["cell:notes"]; return fs; };
    function quiet(fn) { w.inMorph = true; try { fn(); } finally { w.inMorph = false; } }
    function route(l, k) { return w.P.routes.filter(function (r) { return r.l === l && r.k === k; })[0]; }
    function put(k, x) {
      var m; if ((m = /^eq:(\d)$/.exec(k))) { w.setEqBand(+m[1], Math.round(x * 10) / 10); }
      else if ((m = /^loop:(\d):lvl$/.exec(k))) { w.P.loopLvl[m[1] - 1] = x; w.pushLoop(m[1] - 1); }
      else if ((m = /^lfo:(\d)>(\w+)$/.exec(k))) { var r = route(m[1] - 1, m[2]); if (r) r.d = x; else w.P.routes.push({ l: m[1] - 1, k: m[2], d: x }); }
      else if (w.c[k]) w.c[k].set(x);
    }
    w.setEqBand = function (i, x) { var a = w.P.eq.slice(); a[i] = x; var e = w.eqIn[i]; e.r.value = x; e.o.textContent = (x > 0 ? "+" : "") + x; w.P.eq[i] = x; var run = w.run(); if (run && run.bed.eq) run.bed.eq.set(i, x); };
    function tick() {
      if (!w.isPlaying()) { finish(); return; }
      var now = performance.now(), ks = Object.keys(g);
      quiet(function () { ks.forEach(function (k) { var q = g[k], f = Math.min(1, (now - q.t0) / q.T), e = f * f * (3 - 2 * f), x = f >= 1 ? q.b : q.log ? q.a * Math.pow(q.b / q.a, e) : q.a + (q.b - q.a) * e; put(k, x); if (f >= 1) delete g[k]; }); });
      if (!Object.keys(g).length) finish();
    }
    function finish() { clearInterval(iv); iv = 0; g = {}; w.P.routes = w.P.routes.filter(function (r) { return Math.abs(r.d) > 1e-5; }); w.energy.hold = false; w.renderLoops(); w.renderRoutes(); w.onNotes(); if (w.sentence) w.sentence.sync(true); }
    w.morphing = function () { return Object.keys(g).length; };
    w.morphStop = function () { if (iv) finish(); };
    function fin(x) { return typeof x === "number" && isFinite(x); }
    // the target for some sections only: those keys from v, everything else as it is
    function mine(scopes) { return function (k) { return !NOT.test(k) && (!scopes || scopes.indexOf(scopeOf(k)) >= 0); }; }
    w.mergeSettings = function (v, scopes) { var o = w.settings(), m = mine(scopes), f = w.fullSettings(v); Object.keys(o).forEach(function (k) { if (m(k)) delete o[k]; }); Object.keys(f).forEach(function (k) { if (m(k)) o[k] = f[k]; }); return o; };
    w.morph = function (v, T, opt) {
      opt = opt || {}; var scopes = opt.scopes || null, m = mine(scopes);
      if (!w.isPlaying()) { var st = w.P.stopT; w.loadSettings(w.mergeSettings(v, scopes)); w.c.stopT.set(st); return; }
      T = Math.max(.05, T); w.cancelCue(); w.cutGlide();
      var run = w.run(), b = w.fullSettings(v); if (w.layers) quiet(function () { w.layers.prepare(b, m, T); }); var a = w.settings(), now = performance.now(), snap = run.snap(), ch = {}, cross = false;
      Object.keys(g).forEach(function (k) { if (m(k)) delete g[k]; });   // these keys have a new destination
      Object.keys(b).forEach(function (k) { if (m(k) && b[k] !== a[k]) ch[k] = b[k]; });
      Object.keys(a).forEach(function (k) { if (m(k) && /^lfo:/.test(k) && !(k in b)) ch[k] = 0; });
      var N = b.loops; Object.keys(ch).forEach(function (k) { var q = /^loop:(\d):(inst|oct|set|ord)$/.exec(k); if (/^(key|mode|inst|btype|oct|loops|spread|density|pace)$/.test(k) || (q && +q[1] <= Math.max(w.P.loops, N || 0))) cross = true; });
      var droneCh = Object.keys(ch).some(function (k) { return /^(key|dtype|voice:)/.test(k); }) || (m("dtype") && Object.keys(a).some(function (k) { return /^voice:/.test(k) && !(k in b); }));
      w.energy.hold = true;
      quiet(function () {
        Object.keys(ch).forEach(function (k) {
          var x = ch[k], q, c = w.c[k];
          if ((q = /^loop:(\d):(\w+)$/.exec(k))) { var i = q[1] - 1;
            if (q[2] === "lvl") { if (!fin(x)) return; x = Math.max(0, Math.min(2, x)); if (cross) w.P.loopLvl[i] = x; else g[k] = { a: a[k], b: x }; }
            else if (q[2] === "set") w.P.loopSet[i] = AmbientPanels.parseSet(x); else if (q[2] === "vel") w.P.loopVel[i] = AmbientPanels.parseVel(x); else if (q[2] === "ord") w.P.loopOrd[i] = x === "written" ? "written" : "random";
            else if (q[2] === "oct" && fin(x)) w.P.loopOct[i] = Math.max(-2, Math.min(2, Math.round(x))); else if (q[2] === "inst" && w.names.INSTS.some(function (o) { return o[0] === x; })) w.P.loopInst[i] = x; return; }
          if (/^[nd]l:/.test(k)) return; if (k === "cell:notes") { if (w.setCell) w.setCell(AmbientCell.parse(x)); return; }
          if (/^eq:\d$/.test(k)) { if (fin(x)) g[k] = { a: a[k], b: Math.max(-18, Math.min(18, x)) }; return; }
          if ((q = /^lfo:([1-8])>(\w+)$/.exec(k))) { if (fin(x) && w.modTargets.some(function (t) { return t.k === q[2]; })) g[k] = { a: a[k] || 0, b: Math.max(-3, Math.min(3, x)) }; return; }
          if ((q = /^en:(\w+):(on|from|to)$/.exec(k))) { var r = w.energy.rows[q[1]]; if (r) { if (q[2] === "on") r.on.checked = !!x; else if (fin(x)) r[q[2]].value = +x.toFixed(3); } return; }
          if (!c || !w.okSetting(k, x)) return;
          if (typeof x === "number" && !STEP.test(k)) g[k] = { a: a[k], b: LOG.test(k) ? x : Math.max(+c.input.min, Math.min(+c.input.max, x)), log: LOG.test(k) && a[k] > 0 && x > 0 };
          else if (k === "color") { w.c.color.set(x); run.bed.recolor && run.bed.recolor(x, T); }
          else c.set(k === "decay" || STEP.test(k) ? Math.max(+c.input.min, Math.min(+c.input.max, x)) : x);
        });
        if (m("cym:")) { var cy = w.host.querySelectorAll(".amb-cymck input"); cy.forEach(function (x) { if (("cym:" + x.value) in b) x.checked = !!b["cym:" + x.value]; }); if (cy.length) cy[0].dispatchEvent(new Event("change")); }
        if (m("voice:")) { var vs = []; for (var j = 1; j <= 12; j++) { var s = b["voice:" + j + ":st"], ct = b["voice:" + j + ":ct"], l = b["voice:" + j + ":lvl"]; if (fin(s)) vs.push({ st: Math.max(-24, Math.min(36, Math.round(s))), ct: fin(ct) ? Math.max(-100, Math.min(100, Math.round(ct))) : 0, lvl: fin(l) ? Math.max(0, Math.min(1, l)) : .25 }); if (window.AmbientTech && fin(s)) AmbientPanels.voiceMore(vs[vs.length - 1], b, j); } if (droneCh && vs.length) w.P.voices = vs; }
        w.renderVoices(); w.renderLoops(); if (droneCh) run.morphVoices(T, opt.slide); if ("key" in ch && run.layers) run.layers.retune(T);
        if (cross) run.crossLoops(T, snap); if ("decay" in ch) run.crossReverb(w.P.decay, T); w.onNotes();
      });
      Object.keys(g).forEach(function (k) { if (g[k].t0 == null) { g[k].t0 = now; g[k].T = T * 1000; } });
      if (!iv) iv = setInterval(tick, 100); if (!Object.keys(g).length) finish();
    };
  }

  // ---- sub-presets: one section of the generator at a time
  function subs(w) {
    var el = SynthKit.kit.el, button = SynthKit.kit.button, pickers = [];
    function all() { var x = read(SUB, {}); return x && typeof x === "object" && !Array.isArray(x) ? x : {}; }
    function saved(sc) { var a = all()[sc]; return (Array.isArray(a) ? a : []).filter(function (p) { return p && typeof p.name === "string" && p.v; }); }
    function putSub(sc, name, v) { var o = all(), a = saved(sc).filter(function (p) { return p.name !== name; }); a.push({ name: name, v: v }); o[sc] = a; var r = write(SUB, o); refresh(); return r; }
    function delSub(sc, name) { var o = all(); o[sc] = saved(sc).filter(function (p) { return p.name !== name; }); write(SUB, o); refresh(); }
    w.sectionSettings = function (sc) { var v = w.settings(), o = { lv: 2 }; Object.keys(v).forEach(function (k) { if (scopeOf(k) === sc) o[k] = v[k]; }); return o; };
    // a reference ("f:Night", "m:My preset", "s:Deep drone", "n:Surf") -> flat settings, or null when it is not there any more
    w.resolvePreset = function (ref, sc) { var n = ref.slice(2), p, t = ref[0], by = function (x) { return x.name === n; };
      if (sc === "board" && t === "e") { p = /(\d+)(?:\D+(\d+))?\s*$/.exec(n); if (p && !p[2]) p[2] = p[1]; return p && w.clips && w.clips.span() ? { perf: { a: Math.min(p[1], p[2]) - 1, b: Math.max(p[1], p[2]) - 1 } } : null; }
      if (sc === "board") { p = t === "s" ? saved("board").filter(by)[0] : null; return p ? { board: (p.v && p.v.cells) || [] } : null; }
      if (t === "f") { p = w.presetList.filter(by)[0]; return p ? w.factorySettings(p) : null; }
      if (t === "m") { p = w.myPresets.list().filter(by)[0]; return p ? w.fullSettings(p.v || {}) : null; }
      if (t === "s") { p = saved(sc).filter(by)[0]; return p ? w.fullSettings(p.v) : null; }
      if (t === "n") { p = w.names.NOISE.filter(by)[0]; if (!p) return null; var v = { lv: 2, color: p.color, swell: p.swell != null ? p.swell : .3, noise: Math.max(w.P.noise, .2) }; if (p.rate) v.rate = p.rate; p.eq.forEach(function (x, i) { v["eq:" + i] = x; }); return w.fullSettings(v); } return null; };
    // the choices for a section ("all" = whole presets) put into a select
    w.presetOptions = function (s, sc, first) { var was = s.value; s.innerHTML = ""; if (first) { var o0 = el("option", "", first); o0.value = ""; s.appendChild(o0); }
      function group(lab, a, pre) { if (!a.length) return; var g = el("optgroup"); g.label = lab; a.forEach(function (p) { var o = el("option", "", p.name); o.value = pre + p.name; g.appendChild(o); }); s.appendChild(g); }
      if (sc === "board") { var z = w.clips && w.clips.span(), W = z && w.clips.perf().word, refs = z ? w.clips.sections().map(function (x) { return x.ref; }) : [], whole = z && (z.a === z.b ? refs[0] : "e:" + W + " " + (z.a + 1) + " to " + (z.b + 1)); if (z && refs.indexOf(whole) < 0) refs.unshift(whole);
        if (w.program) w.program.live().lanes.forEach(function (l) { if (l.scope === "board") l.steps.forEach(function (q) { if (q.p[0] === "e" && refs.indexOf(q.p) < 0) refs.push(q.p); }); });
        group("Perform the rows in order", refs.map(function (x) { return { name: x.slice(2) }; }), "e:"); group("Board scenes", saved("board"), "s:"); s.value = was; if (s.selectedIndex < 0) s.selectedIndex = 0; return; }
      if (sc !== "all") group("Saved for this section", saved(sc), "s:"); if (sc === "noise") group("Noise", w.names.NOISE, "n:");
      group(sc === "all" ? "Mine" : "This section of mine", w.myPresets.list(), "m:"); group(sc === "all" ? "Built in" : "This section of", w.presetList, "f:"); s.value = was; if (s.selectedIndex < 0) s.selectedIndex = 0; };
    // a board scene: the cells in it start, every other cell that is on stops (finishing its phrase)
    w.boardCells = function () { var o = []; if (!w.clips) return o; w.clips.get().lanes.forEach(function (l) { l.slots.forEach(function (c) { if (c) o.push(c); }); }); return o; };
    w.applyBoard = function (ids) { if (!w.clips) return; w.clips.quit(); var all = w.boardCells(), on = all.filter(function (c) { return ids.indexOf(c.id) >= 0; }).map(function (c) { return c.id; }), off = all.filter(function (c) { return c.on && ids.indexOf(c.id) < 0; }).map(function (c) { return c.id; });
      if (off.length) w.clips.play(off, false); if (on.length) w.clips.play(on, true); };
    w.loadSub = function (sc, ref, T) { var v = w.resolvePreset(ref, sc); if (!v) return false; if (sc === "board") { if (v.perf) return w.clips.perform({ a: v.perf.a, b: v.perf.b, secs: w.clips.perf().secs }); w.applyBoard(v.board); return true; } if (w.layers && (sc === "noise" || sc === "drone")) v = w.layers.into(sc, v, ref); w.morph(v, T == null ? w.subGlide || 2 : T, { scopes: [sc] }); return true; };
    w.saveSub = function (sc, name) { return putSub(sc, name, sc === "board" ? { cells: w.boardCells().filter(function (c) { return c.on; }).map(function (c) { return c.id; }) } : w.sectionSettings(sc)); };
    w.subPicker = function (box, sc) {
      var d = el("span", "amb-sub"), s = el("select"), nm = SCOPES.filter(function (x) { return x[0] === sc; })[0][1]; s.setAttribute("aria-label", nm + " sub-preset"); d.appendChild(s);
      var fill = function () { w.presetOptions(s, sc, "Sub-preset…"); del.disabled = s.value.slice(0, 2) !== "s:"; };
      s.onchange = function () { if (s.value) w.loadSub(sc, s.value); del.disabled = s.value.slice(0, 2) !== "s:"; };
      var sv = button(d, "Save", function () { AmbientAsk.name(sv, { label: "Name for this " + nm + " sub-preset:", value: s.value.slice(0, 2) === "s:" ? s.value.slice(2) : "", exists: function (n) { return saved(sc).some(function (p) { return p.name === n; }); },
          ok: function (n) { if (!w.saveSub(sc, n)) { sv.title = "This browser would not keep it."; return; } s.value = "s:" + n; del.disabled = false; } }); }),
        del = button(d, "✕", function () { var n = s.value.slice(2); AmbientAsk.yes(del, { text: "Delete the sub-preset “" + n + "”?", yes: "Delete", ok: function () { delSub(sc, n); } }); });
      sv.setAttribute("aria-label", "Save this " + nm + " section as a sub-preset"); del.setAttribute("aria-label", "Delete this " + nm + " sub-preset"); pickers.push(fill); fill(); box.appendChild(d); return d;
    };
    function refresh() { pickers.forEach(function (f) { f(); }); if (w.drawProgram) w.drawProgram(); }
    w.onPresets = refresh; w.subList = saved; w.putSub = putSub;
  }

  // ---- the program
  function program(w, parts) {
    var el = SynthKit.kit.el, button = SynthKit.kit.button, fmt = AP.fmtTime;
    function scName(sc) { return sc === "all" ? "Whole presets" : (SCOPES.filter(function (x) { return x[0] === sc; })[0] || ["", sc])[1]; }
    function clean(P) {   // whatever came out of storage or a file -> a program that cannot break anything
      P = P && typeof P === "object" ? P : {}; var seen = {}, num = function (x, d) { x = +x; return isFinite(x) && x >= 0 ? Math.min(86400, x) : d; };
      var L = (Array.isArray(P.lanes) ? P.lanes : []).filter(function (l) { var k = l && (l.scope === "all" || SCOPES.some(function (s) { return s[0] === l.scope; })) && !seen[l.scope]; if (k) seen[l.scope] = 1; return k; })
        .map(function (l) { return { scope: l.scope, end: /^(loop|stay|stop)$/.test(l.end) ? l.end : "loop", steps: (Array.isArray(l.steps) ? l.steps : []).filter(function (s) { return s && /^[fmsnbe]:/.test(s.p); }).slice(0, 200).map(function (s) { return { p: String(s.p), trans: num(s.trans, 20), hold: num(s.hold, 60) }; }) }; });
      if (!seen.all) L.unshift({ scope: "all", end: "loop", steps: [] });
      return { name: String(P.name || "").slice(0, 80), slide: !!P.slide, lanes: L, mix: window.AmbientArrange ? AmbientArrange.cleanMix(P.mix) : {} };
    }
    var start = { name: "Example", lanes: [{ scope: "all", end: "loop", steps: [{ p: "f:Airport (tape loops)", trans: 10, hold: 120 }, { p: "f:Drone and fifths", trans: 45, hold: 90 }, { p: "f:Night", trans: 60, hold: 120 }] }] };
    var P = clean(read(NOW, start)), st = null, iv = 0, ui = [];
    var box = el("details", "amb-nb amb-prog"); box.open = true; box.appendChild(el("summary", "", "Program: presets in order, with a time to hold each and a time to move between them"));
    parts.boxes.program = box; parts.row.parentNode.insertBefore(box, parts.row.nextSibling ? parts.row.nextSibling.nextSibling : null);
    var bar = el("div", "amb-cue"), lanesBox = el("div"), foot = el("div", "amb-cue"), msg = el("span", "amb-cue-n", ""); [bar, lanesBox, foot].forEach(function (x) { box.appendChild(x); });
    msg.setAttribute("aria-live", "polite");
    var runB = button(bar, "▶ Run program", function () { st ? stopProg(true) : start_(0); }, "btn-primary"), pauseB = button(bar, "Stay here", function () { if (st) { st.paused = !st.paused; paint(); } });
    function save() { write(NOW, P); if (w.program && w.program.onchange) w.program.onchange(); }
    function total(l) { return l.steps.reduce(function (s, x) { return s + x.trans + Math.max(1, x.hold); }, 0); }
    function scopesFor(l) { if (l.scope !== "all") return [l.scope]; var own = P.lanes.filter(function (x) { return x.scope !== "all" && x.steps.length; }).map(function (x) { return x.scope; }); return SCOPES.map(function (s) { return s[0]; }).filter(function (s) { return own.indexOf(s) < 0; }); }
    // ---- running: each lane has its own place { i, ph: "trans" | "hold", t0, dur }
    function enter(l, i, T, at, into) {
      var s = l.steps[i], v = s && w.resolvePreset(s.p, l.scope), q = { l: l, s: s, ph: "trans", t0: at, dur: T * 1000 }; st.at.set(l, q);
      if (!v) { msg.textContent = "“" + (s ? s.p.slice(2) : "") + "” is missing: skipped."; q.ph = "hold"; q.dur = 1000; return; }
      if (v.perf) { q.len = secs(s); w.clips.perform({ a: v.perf.a, b: v.perf.b, secs: q.len, into: into, before: into || i ? before(l, i) : [] }); return; }
      if (l.scope === "board") { w.applyBoard(v.board); return; }
      w.morph(v, T, { scopes: scopesFor(l), slide: P.slide });
    }
    // the board performing: a region's whole length, and the regions before step i that lead up to it without a gap (so that starting in the middle finds the players where they would be)
    function secs(s) { return s.trans + Math.max(1, s.hold); }
    function before(l, i) { var o = [], next = w.resolvePreset(l.steps[i].p, "board").perf.a; for (var j = i - 1; j >= 0; j--) { var v = w.resolvePreset(l.steps[j].p, "board"); if (!v || !v.perf || v.perf.b !== next - 1) break; o.unshift({ a: v.perf.a, b: v.perf.b, secs: secs(l.steps[j]) }); next = v.perf.a; } return o; }
    // where a lane is off seconds in: { i, into } (a lane that loops wraps; one that stays or stops sits on its last step)
    function placeAt(l, off) { var L = total(l); if (!L) return { i: 0, into: 0 }; if (off >= L) off = l.end === "loop" ? off % L : L - .001; var b = 0;
      for (var i = 0; i < l.steps.length; i++) { var d = l.steps[i].trans + Math.max(1, l.steps[i].hold); if (off < b + d) return { i: i, into: off - b }; b += d; } return { i: l.steps.length - 1, into: 0 }; }
    // enter lane l as if it had been running off seconds: the rest of a move, or a quick move then the rest of the hold
    function begin(l, off, t) { if (!off) { enter(l, 0, l.steps[0].trans, t); return l.steps[0].trans; }
      var p = placeAt(l, off), s = l.steps[p.i]; if (p.into < s.trans) { enter(l, p.i, s.trans - p.into, t, p.into); return s.trans - p.into; }
      enter(l, p.i, 1, t, p.into); var q = st.at.get(l); if (q && q.ph === "trans") q.t0 = t - (p.into - s.trans) * 1000; return 1; }
    function start_(off) {
      off = Math.max(0, +off || 0); var ls = P.lanes.filter(function (l) { return l.steps.length && (l.scope !== "board" || AP.boardOn()); }); if (!ls.length) { msg.textContent = "Add a step first."; return; }
      st = { at: new Map(), paused: false, last: performance.now(), t0: performance.now(), off: off }; msg.textContent = ""; var fresh = !w.isPlaying(), t = performance.now();
      ls.sort(function (a, b) { return (a.scope === "all" ? 0 : 1) - (b.scope === "all" ? 0 : 1); });
      if (fresh) { if (w.running) w.hardStop(); var f = 0; ls.forEach(function (l) { var T = begin(l, off, t); if (l.scope === "all" || ls.length === 1) f = T; }); w.start(); if (!w.run()) { st = null; return; } w.run().fadeIn(f); }
      else ls.forEach(function (l) { begin(l, off, t); });
      clearInterval(iv); iv = setInterval(tick, 200); paint();
    }
    function stopProg(say) { st = null; clearInterval(iv); w.morphStop(); if (say) msg.textContent = "Program stopped. The sound stays as it is."; paint(); }
    function tick() {
      if (!st) return; if (!w.isPlaying()) { stopProg(false); return; } var now = performance.now(), dt = now - st.last; st.last = now; var ended = false;
      st.at.forEach(function (q, l) {
        if (q.done) return; var i = l.steps.indexOf(q.s);
        if (q.len && w.clips) { w.clips.hold(st.paused); if (i >= 0 && secs(q.s) !== q.len) { var gone = (now - q.t0) / 1000 + (q.ph === "hold" ? q.s.trans : 0); q.len = secs(q.s); w.clips.retime(Math.max(1, q.len - gone)); } }
        if (q.ph === "trans" && now - q.t0 >= q.dur) { q.t0 += q.dur; q.ph = "hold"; }
        if (q.ph !== "hold") return; if (st.paused) { q.t0 += dt; return; }
        q.dur = q.s && i >= 0 ? Math.max(1, q.s.hold) * 1000 : 0;
        if (now - q.t0 < q.dur) return; var at = now - q.t0 - q.dur > 2000 ? now : q.t0 + q.dur, n = i + 1;
        if (!l.steps.length) { q.done = true; return; }
        if (n >= l.steps.length) { if (l.end === "stay") { q.done = true; return; } if (l.end === "stop") { if (l.scope === "all") ended = true; q.done = true; return; } n = 0; if (l.steps.length === 1) { q.t0 = at; return; } }
        enter(l, n, l.steps[n].trans, at);
      });
      if (ended) { var T = w.P.stopT; stopProg(false); w.run().windDown("fade", T); msg.textContent = "The end: winding down over " + fmt(T) + "."; return; }
      var live = false; st.at.forEach(function (q) { if (!q.done) live = true; }); if (!live) { st = null; clearInterval(iv); msg.textContent = "The program has ended. The sound stays as it is."; }
      paint();
    }
    function jump(l, i) { if (!st) { var v = w.resolvePreset(l.steps[i].p, l.scope); if (v && v.perf) { w.clips.perform({ a: v.perf.a, b: v.perf.b, secs: secs(l.steps[i]), before: before(l, i) }); if (!w.running) w.start(); return; } if (v && l.scope === "board") { w.applyBoard(v.board); return; } if (v) w.morph(v, w.subGlide || 2, { scopes: scopesFor(l), slide: P.slide }); else msg.textContent = "That preset is missing."; return; } enter(l, i, l.steps[i].trans, performance.now()); paint(); }
    w.program = { box: box, list: lanesBox, bar: bar, scName: scName, total: total, live: function () { return P; }, changed: function () { save(); draw(); }, get: function () { return JSON.parse(JSON.stringify(P)); }, set: function (x) { stopProg(false); P = clean(x); save(); draw(); }, run: function () { start_(0); }, runAt: function (t) { if (st) { st = null; clearInterval(iv); } start_(t); }, offset: function () { return st ? st.off : 0; }, placeAt: placeAt, stop: stopProg, jump: function (li, i) { jump(P.lanes[li], i); },
      started: function () { return st ? st.t0 : null; }, paused: function () { return !!(st && st.paused); }, state: function () { if (!st) return null; var o = []; P.lanes.forEach(function (l) { var q = st.at.get(l); if (q) o.push({ scope: l.scope, step: l.steps.indexOf(q.s), phase: q.done ? "done" : q.ph, at: (performance.now() - q.t0) / 1000 }); }); return o; } };
    // ---- the timeline and the steps
    function paint() {
      runB.textContent = st ? "■ Stop program" : "▶ Run program"; pauseB.disabled = !st; pauseB.textContent = st && st.paused ? "Carry on" : "Stay here"; pauseB.classList.toggle("sk-on", !!(st && st.paused));
      ui.forEach(function (u) { var q = st && st.at.get(u.l), i = q ? u.l.steps.indexOf(q.s) : -1;
        u.rows.forEach(function (r, j) { r.classList.toggle("amb-now", j === i && !q.done); }); u.head.style.display = q && i >= 0 && !q.done ? "" : "none"; if (!q || i < 0) { u.txt.textContent = ""; return; }
        var b = 0; for (var j = 0; j < i; j++) b += u.l.steps[j].trans + Math.max(1, u.l.steps[j].hold); var s = u.l.steps[i], e = Math.min(Math.max(0, (performance.now() - q.t0) / 1000), q.dur / 1000), x = q.ph === "trans" ? (q.dur ? e / (q.dur / 1000) : 1) * s.trans : s.trans + e;
        u.head.style.left = Math.min(100, (b + x) / (total(u.l) || 1) * 100) + "%"; u.txt.textContent = q.done ? "ended" : (q.ph === "trans" ? "moving to " : "holding ") + s.p.slice(2) + ", " + fmt(Math.max(0, Math.ceil(q.dur / 1000 - e))) + " left"; });
    }
    function timeIn(box, lab, get, set) { var x = el("input", "amb-time"); x.type = "text"; x.inputMode = "numeric"; x.value = fmt(get()); x.setAttribute("aria-label", lab); x.title = "Minutes:seconds (1:30), or seconds (90)"; x.onchange = function () { var v = AP.parseTime(x.value); if (v != null && v <= 86400) { set(v); save(); draw(); } else x.value = fmt(get()); }; box.appendChild(x); }
    function cell(tr, x) { var td = el("td"); td.appendChild(x); tr.appendChild(td); return td; }
    function draw() {
      lanesBox.innerHTML = ""; ui = [];
      P.lanes.forEach(function (l) {
        var d = el("div", "amb-lane"), top = el("div", "amb-cue"), line = el("div", "amb-tl"), head = el("i", "amb-ph"), u = { l: l, rows: [], head: head, txt: el("span", "amb-cue-n", "") }; ui.push(u);
        top.appendChild(el("strong", "", scName(l.scope))); var es = el("select"); es.setAttribute("aria-label", "When this lane ends"); [["loop", "then start again"], ["stay", "then stay on the last"]].concat(l.scope === "all" ? [["stop", "then wind down and stop"]] : []).forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; es.appendChild(x); });
        es.value = l.end; es.onchange = function () { l.end = es.value; save(); }; top.appendChild(es); top.appendChild(el("span", "amb-cue-n", l.steps.length ? "once through: " + fmt(total(l)) : "")); top.appendChild(u.txt);
        if (l.scope !== "all") button(top, "Remove lane", function () { P.lanes.splice(P.lanes.indexOf(l), 1); if (st) st.at.delete(l); save(); draw(); });
        var tt = total(l) || 1; l.steps.forEach(function (s, i) { var a = el("button", "amb-seg amb-seg-t"), b = el("button", "amb-seg", (i + 1) + " " + s.p.slice(2)); a.type = b.type = "button"; a.style.width = s.trans / tt * 100 + "%"; b.style.width = Math.max(1, s.hold) / tt * 100 + "%"; a.tabIndex = -1; a.title = "Moving to " + s.p.slice(2) + ", " + fmt(s.trans); b.title = s.p.slice(2) + ", " + fmt(s.hold) + ": go there now"; a.onclick = b.onclick = function () { jump(l, i); }; a.setAttribute("aria-hidden", "true"); line.appendChild(a); line.appendChild(b); });
        line.appendChild(head); d.appendChild(top); if (l.steps.length) d.appendChild(line);
        var tb = el("table", "amb-steps"), hr = el("tr"); ["", "Preset", "Move there over", "Hold for", ""].forEach(function (h) { hr.appendChild(el("th", "", h)); }); tb.appendChild(hr);
        l.steps.forEach(function (s, i) {
          var tr = el("tr"), sel = el("select"), nm = "Step " + (i + 1); u.rows.push(tr); tr.appendChild(el("td", "", "" + (i + 1))); sel.setAttribute("aria-label", nm + " preset"); w.presetOptions(sel, l.scope); sel.value = s.p; if (sel.value !== s.p) { var o = el("option", "", s.p.slice(2) + " (missing)"); o.value = s.p; sel.appendChild(o); sel.value = s.p; }
          sel.onchange = function () { s.p = sel.value; save(); draw(); }; cell(tr, sel);
          timeIn(cell(tr, el("span")), nm + " transition", function () { return s.trans; }, function (v) { s.trans = v; }); timeIn(cell(tr, el("span")), nm + " hold", function () { return s.hold; }, function (v) { s.hold = v; });
          var bt = el("span", "btn-group btn-group-sm"), act = function (t, lab, f, dis) { var b = button(bt, t, f); b.setAttribute("aria-label", lab + " step " + (i + 1)); b.title = lab; b.disabled = !!dis; };
          act("▶", "Go to", function () { jump(l, i); }); act("↑", "Move up", function () { l.steps.splice(i - 1, 0, l.steps.splice(i, 1)[0]); save(); draw(); }, !i); act("↓", "Move down", function () { l.steps.splice(i + 1, 0, l.steps.splice(i, 1)[0]); save(); draw(); }, i === l.steps.length - 1);
          act("⧉", "Copy", function () { l.steps.splice(i + 1, 0, { p: s.p, trans: s.trans, hold: s.hold }); save(); draw(); }); act("✕", "Delete", function () { l.steps.splice(i, 1); save(); draw(); }); cell(tr, bt); tb.appendChild(tr);
        });
        if (l.steps.length) d.appendChild(tb); var ad = el("div", "amb-cue"), pick = el("select"); pick.setAttribute("aria-label", "Add a step to " + scName(l.scope)); w.presetOptions(pick, l.scope, "+ Add a step…");
        function add(ref) { var z = l.steps[l.steps.length - 1]; l.steps.push({ p: ref, trans: z ? z.trans : 20, hold: z ? z.hold : 60 }); save(); draw(); }
        pick.onchange = function () { if (pick.value) add(pick.value); }; ad.appendChild(pick);
        var nowB = button(ad, "+ The sound as it is now", function () { AmbientAsk.name(nowB, { label: "Save it as:", value: (l.scope === "all" ? "Scene " : scName(l.scope) + " ") + (l.steps.length + 1), exists: function (n) { return (l.scope === "all" ? w.myPresets.list() : w.subList(l.scope)).some(function (p) { return p.name === n; }); },
          ok: function (n) { if (l.scope === "all" ? w.myPresets.put(n, w.settings()) : w.saveSub(l.scope, n)) add((l.scope === "all" ? "m:" : "s:") + n); } }); }, "btn-outline-primary");
        d.appendChild(ad); lanesBox.appendChild(d);
      });
      var left = SCOPES.filter(function (s) { return (window.AMB_SHOW || !/^(energy|cymbals)$/.test(s[0])) && (s[0] !== "board" || AP.boardOn()) && !P.lanes.some(function (l) { return l.scope === s[0]; }); }), s = laneS; s.innerHTML = ""; [["", "+ Add a lane for one section…"]].concat(left).forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; s.appendChild(x); });
      sl.checked = P.slide; var sv = saved(); pick2.innerHTML = ""; [{ name: "" }].concat(sv).forEach(function (p) { var x = el("option", "", p.name || "Saved programs…"); x.value = p.name; pick2.appendChild(x); }); paint();
    }
    var laneS = el("select"); laneS.setAttribute("aria-label", "Add a lane for one section"); laneS.onchange = function () { if (laneS.value) { P.lanes.push({ scope: laneS.value, end: "loop", steps: [] }); save(); draw(); } }; foot.appendChild(laneS);
    var lb = el("label", "amb-ckl"), sl = el("input"); sl.type = "checkbox"; lb.appendChild(sl); lb.appendChild(document.createTextNode(" Drone notes slide to the next chord (off: they cross-fade)")); sl.onchange = function () { P.slide = sl.checked; save(); }; foot.appendChild(lb);
    function saved() { var a = read(SAVED, []); return (Array.isArray(a) ? a : []).filter(function (p) { return p && p.name; }); }
    var foot2 = el("div", "amb-cue"); box.appendChild(foot2); var pick2 = el("select"); pick2.setAttribute("aria-label", "Saved programs"); foot2.appendChild(pick2);
    pick2.onchange = function () { var x = saved().filter(function (p) { return p.name === pick2.value; })[0]; if (x) { w.program.set(x); msg.textContent = "Loaded “" + x.name + "”."; } };
    var spB = button(foot2, "Save program…", function () { AmbientAsk.name(spB, { label: "Name for this program:", value: P.name, exists: function (n) { return saved().some(function (p) { return p.name === n; }); },
      ok: function (n) { P.name = n; var a = saved().filter(function (p) { return p.name !== P.name; }); a.push(w.program.get()); msg.textContent = write(SAVED, a) ? "Saved “" + P.name + "”." : "This browser would not keep it. Use Export."; save(); draw(); } }); });
    var dpB = button(foot2, "Delete program…", function () { var n = P.name; if (!saved().some(function (p) { return p.name === n; })) { msg.textContent = "“" + n + "” is not saved."; return; } AmbientAsk.yes(dpB, { text: "Delete the saved program “" + n + "”? Its steps stay on screen.", yes: "Delete", ok: function () { write(SAVED, saved().filter(function (p) { return p.name !== n; })); draw(); } }); });
    var nwB = button(foot2, "New", function () { AmbientAsk.yes(nwB, { text: "Clear the steps on screen?", yes: "Clear", ok: function () { w.program.set({}); } }); });
    // keep the program under a name of its own (never over another); one that is saved already, or has no steps, is not saved again
    w.program.keep = function (n) { var p = w.program.get(), a = saved(), j = JSON.stringify(p.lanes), k = 2, m = n; if (!p.lanes.some(function (l) { return l.steps.length; })) return ""; var ex = a.filter(function (x) { return JSON.stringify(x.lanes) === j; })[0]; if (ex) return ex.name; while (a.some(function (x) { return x.name === m; })) m = n + " (" + k++ + ")"; p.name = m; a.push(p); return write(SAVED, a) ? m : ""; };
    // a file carries the saved presets and sub-presets its steps use
    w.program.file = function () { var o = { kind: "ambient-program", version: 1, program: w.program.get(), presets: [], subs: {} }; P.lanes.forEach(function (l) { l.steps.forEach(function (s) { var n = s.p.slice(2), add = function (a, src) { var p = src.filter(function (x) { return x.name === n; })[0]; if (p && !a.some(function (x) { return x.name === n; })) a.push(p); }; if (s.p[0] === "m") add(o.presets, w.myPresets.list()); if (s.p[0] === "s") add(o.subs[l.scope] = o.subs[l.scope] || [], w.subList(l.scope)); }); }); return o; };
    w.program.importText = function (t) { var d; try { d = JSON.parse(t); } catch (e) { d = null; } if (!d || d.kind !== "ambient-program" || !d.program) { msg.textContent = "That file has no program in it."; return false; }
      var prog = clean(d.program);
      function bring(list, have, put, pre, lanes) { (Array.isArray(list) ? list : []).forEach(function (p) { if (!p || typeof p.name !== "string" || !p.v || typeof p.v !== "object") return; var n = p.name, k = 2, same = function (x) { return x.name === n; }, ex;
        while ((ex = have().filter(same)[0]) && JSON.stringify(ex.v) !== JSON.stringify(p.v)) n = p.name + " (" + k++ + ")";   // never over one of yours
        if (!ex) put(n, p.v); if (n !== p.name) lanes.forEach(function (l) { l.steps.forEach(function (s) { if (!s.seen && s.p === pre + p.name) { s.p = pre + n; s.seen = 1; } }); }); }); }
      bring(d.presets, w.myPresets.list, w.myPresets.put, "m:", prog.lanes); SCOPES.forEach(function (sc) { bring(d.subs && d.subs[sc[0]], function () { return w.subList(sc[0]); }, function (n, v) { w.putSub(sc[0], n, v); }, "s:", prog.lanes.filter(function (l) { return l.scope === sc[0]; })); });
      w.program.set(prog); msg.textContent = "Imported the program."; return true; };
    button(foot2, "⤓ Export", function () { var u = URL.createObjectURL(new Blob([JSON.stringify(w.program.file(), null, 1)], { type: "application/json" })), a = el("a"); a.href = u; a.download = "ambient-program.json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); });
    var fi = el("input"); fi.type = "file"; fi.accept = ".json,application/json"; fi.hidden = true; foot2.appendChild(fi); button(foot2, "⤒ Import…", function () { fi.click(); }); fi.onchange = function () { var f = fi.files[0]; if (f) f.text().then(function (t) { w.program.importText(t); fi.value = ""; }); };
    foot2.appendChild(msg); w.drawProgram = draw; draw();
  }
  var s = document.createElement("style");
  s.textContent = ".amb-prog summary{cursor:pointer}.amb-lane{border-top:1px solid var(--site-border);padding:.4rem 0}.amb-tl{position:relative;display:flex;height:30px;border:1px solid var(--site-border);border-radius:4px;overflow:hidden;margin:.3rem 0}" +
    ".amb-seg{border:0;border-right:1px solid var(--site-surface);padding:0 4px;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:.75rem;text-align:left;background:color-mix(in srgb,var(--site-accent) 45%,var(--site-surface));color:var(--site-ink)}.amb-seg-t{padding:0;background:linear-gradient(to top right,color-mix(in srgb,var(--site-accent) 45%,var(--site-surface)) 50%,transparent 50.5%)}" +
    ".amb-ph{position:absolute;top:0;bottom:0;width:3px;margin-left:-1px;background:#d9382b;pointer-events:none}.amb-steps{border-collapse:collapse;font-size:.85rem}.amb-steps th,.amb-steps td{padding:2px 8px 2px 0;font-weight:400;text-align:left}.amb-steps th{font-size:.75rem;color:var(--site-ink-2)}.amb-steps tr.amb-now td:first-child{box-shadow:inset 4px 0 #d9382b;padding-left:8px}" +
    ".amb-time{width:4.6rem;font-family:var(--font-mono);font-size:.82rem;border:1px solid var(--site-border);border-radius:3px;background:var(--site-surface);color:var(--site-ink)}.amb-prog select,.amb-sub select,.amb-nt select{font-size:.82rem;max-width:15rem;border:1px solid var(--site-border);border-radius:3px;background:var(--site-surface);color:var(--site-ink)}.amb-ckl{font-size:.85rem;margin:0}.amb-sub{display:inline-flex;gap:.25rem;align-items:center}.amb-sub select{max-width:9rem}.amb-sub .btn{padding:0 .35rem;font-size:.72rem}";
  document.head.appendChild(s);
})();
