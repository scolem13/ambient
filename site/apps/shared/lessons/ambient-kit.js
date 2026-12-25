// ambient-kit.js — two widgets for the ambient lessons, added to synth-kit.js (load after it, and after noise.js):
//   <div class="sk" data-w="noiseeq">   noise (white / pink / brown, from noise.js: it never repeats) through a 10-band graphic EQ,
//                                        with a slow swell; presets for rain, surf, wind, air, rumble
//   <div class="sk" data-w="ambient">   the Ambient Generator: a drone, tape loops of unequal length (Eno's Music for Airports
//                                        method), a noise bed shaped by the same 10-band EQ, long reverb and tape delay
// Everything is the site's own parts: SK.fx("reverb") and SK.fx("delay") from synth-kit, the band's samples (BandSounds) for
// the loop notes, SiteNoise.stream / SiteNoise.eq from noise.js. The loops run on the audio clock, looked ahead 0.2 s every 50 ms.
// The ambient kind needs ambient-mod.js (LFOs) loaded before this file; ambient-panels.js (sentence, saved presets) is optional.
// ambient-tech.js (tape delay system, ratios, wear, long piece) is optional too.
// Optional, loaded before this file: ambient-program.js (transitions, sub-presets, the program), ambient-notes.js (notes as ABC with levels),
// ambient-synth.js (the panel view).
// data-preset="Name" on either widget starts it on that preset.
(function () {
  "use strict";
  var SK = window.SynthKit || window.SK; if (!SK || !SK.kit) return;
  var K = SK.kit, el = K.el, button = K.button, mtof = K.mtof, fmtHz = K.fmtHz;
  var BANDS = (window.SiteNoise && SiteNoise.FREQS) || [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  function bandName(f) { return f >= 1000 ? f / 1000 + "k" : String(f); }
  function fmtPct(v) { return Math.round(v * 100) + "%"; }
  function fmtS(v) { return (v < 10 ? v.toFixed(1) : Math.round(v)) + " s"; }

  // ---- the 10-band EQ: sliders in a row, the curve drawn on the spectrum ----
  var NOISE_PRESETS = [
    { name: "Flat", eq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { name: "Rain on a roof", color: "pink", eq: [-18, -12, -6, -2, 0, 2, 4, 5, 3, -2], swell: .1, rate: .05 },
    { name: "Distant surf", color: "pink", eq: [-6, 2, 5, 4, 1, -3, -7, -10, -14, -18], swell: .8, rate: .09 },
    { name: "Wind", color: "pink", eq: [-18, -10, -2, 4, 8, 4, -4, -10, -16, -18], swell: .6, rate: .05 },
    { name: "Air (high hiss)", color: "white", eq: [-18, -18, -18, -14, -10, -6, -2, 2, 4, 2], swell: 0 },
    { name: "Rumble", color: "brown", eq: [6, 8, 4, 0, -4, -8, -12, -16, -18, -18], swell: .3, rate: .03 },
    { name: "Tape hiss", color: "white", eq: [-18, -18, -12, -8, -6, -4, 0, 3, 3, 0], swell: 0 },
    { name: "Rain (recorded)", color: "rain-light", eq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], swell: 0 },
    { name: "Wind (recorded)", color: "wind-leaves", eq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], swell: .2, rate: .04 },
    { name: "Thunderstorm (recorded)", color: "storm", eq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], swell: 0 },
    { name: "Birdsong at dawn (recorded)", color: "birds-farm", eq: [-6, -3, 0, 0, 0, 0, 0, 0, 0, 0], swell: 0 }
  ];
  function eqPanel(w, box, onBand) {
    var row = el("div", "amb-eq"); box.appendChild(row); w.eqIn = [];
    BANDS.forEach(function (f, i) {
      var col = el("label", "amb-band"), out = el("output", "", "0"), r = document.createElement("input");
      r.type = "range"; r.min = -18; r.max = 18; r.step = 1; r.value = 0; r.setAttribute("aria-label", bandName(f) + " Hz band, dB");
      r.addEventListener("input", function () { out.textContent = (+r.value > 0 ? "+" : "") + r.value; w.P.eq[i] = +r.value; onBand(i, +r.value); if (w.view) w.view.dirty = true; });
      col.appendChild(out); col.appendChild(r); col.appendChild(el("span", "amb-bf", bandName(f))); row.appendChild(col); w.eqIn.push({ r: r, o: out });
    });
    w.P.eq = BANDS.map(function () { return 0; });
    w.setEq = function (a) { a.forEach(function (v, i) { var x = w.eqIn[i]; x.r.value = v; x.o.textContent = (v > 0 ? "+" : "") + v; w.P.eq[i] = v; onBand(i, v); }); if (w.view) w.view.dirty = true; };
  }
  function curveOverlay(w) {
    var N = 200, fr = new Float32Array(N); for (var i = 0; i < N; i++) fr[i] = 20 * Math.pow(1000, i / (N - 1));
    return function (g, X, W, H, C) {
      if (!window.SiteNoise) return; var tot = SiteNoise.response(fr, w.P.eq), Y = function (db) { return Math.max(14, Math.min(H, H * (.5 - db / 48))); };
      g.strokeStyle = C.hot; g.globalAlpha = .3; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      g.lineWidth = 2; g.beginPath(); for (var i = 0; i < N; i++) i ? g.lineTo(X(fr[i]), Y(tot[i])) : g.moveTo(X(fr[i]), Y(tot[i])); g.stroke(); g.lineWidth = 1;
      g.fillStyle = C.hot; g.fillText("EQ curve (±24 dB)", W - 110, 11);
    };
  }
  // equal-power fades: up() once and down() once, on two gains in a row so that one may start while the other is still running
  var XUP = new Float32Array(65), XDN = new Float32Array(65); for (var xi = 0; xi < 65; xi++) { XUP[xi] = Math.sin(xi / 64 * Math.PI / 2); XDN[xi] = Math.cos(xi / 64 * Math.PI / 2); } XDN[64] = 0;
  function XF(c) { var a = c.createGain(), b = c.createGain(); a.connect(b);
    return { input: a, output: b, up: function (T) { a.gain.setValueCurveAtTime(XUP, c.currentTime, Math.max(.05, T)); }, down: function (T) { b.gain.setValueCurveAtTime(XDN, c.currentTime, Math.max(.05, T)); } }; }
  // LEVELS (2026-12-01; settings carry lv: 2). Drone and Noise at 100% measure about the same (K-weighted, stock voices, EQ flat).
  // AMB.drone = gain by drone type; AMB.frame = the wavetable's frames evened out; AMB.spread = what detuning costs three saws, given
  // back; AMB.trim = noise colours; AMB.old = the stock voicings before. Older files are converted: AmbientPanels.upgrade.
  var AMB = window.AmbientLevels = { drone: { saw: 1.53, pad: 2.6 }, frame: [1, 1.22, 2.57, 2.82], trim: { white: .28, pink: .5, brown: .56 },
    spread: function (d) { return 1 + (Math.sqrt(3) - 1) * Math.min(1, Math.max(0, d) / .15); },
    old: { saw: [[0, 0, .5], [7, 0, .3], [12, 0, .2]], pad: [[0, 0, .5], [7, 0, .3], [12, 0, .2], [19, 0, .08]] },
    // how much louder a drone of these settings is than the same drone was
    boost: function (v) { if (v.dtype !== "pad") return AMB.drone.saw * AMB.spread(v.ddet == null ? 1 : v.ddet);
      var p = v.wtPos == null ? 1.5 : v.wtPos, mv = (v.wtMove == null ? 1 : v.wtMove) * 1.5, s = 0, n = 0; for (var i = 0; i < 24; i++) for (var j = 0; j < 24; j++) { var x = Math.max(0, Math.min(3, p + mv * Math.sin(i / 24 * 2 * Math.PI) * Math.cos(j / 24 * 2 * Math.PI))), k = Math.min(2, Math.floor(x)), f = x - k, q = (1 - f) / AMB.frame[k] + f / AMB.frame[k + 1]; s += q * q; n++; } return AMB.drone.pad * Math.sqrt(n / s); } };
  // noise -> EQ -> swell (a slow LFO on the level) -> out; returns { stop, eq, level }
  function noiseBed(c, out, P, trim) {
    function feed(k, x) { if (!trim) { s.output.connect(x.input); return; } var g = c.createGain(); g.gain.value = trim[k] || 1; s.output.connect(g); g.connect(x.input); }
    function src(k) { return window.AmbientNature && AmbientNature.has(k) ? AmbientNature.stream(c, k) : SiteNoise.stream(c, k); }
    var s = window.SiteNoise ? src(P.color) : null; if (!s) return { stop: function () {}, eq: null, level: null, swell: null };
    var eq = SiteNoise.eq(c, P.eq), lvl = c.createGain(), sw = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    lvl.gain.value = P.level; sw.gain.value = 1 - P.swell / 2; lfo.frequency.value = P.rate; lg.gain.value = P.swell / 2; lfo.connect(lg); lg.connect(sw.gain); lfo.start(c.currentTime + (P.wait || 0));
    var xf = XF(c), fading = []; feed(P.color, xf); xf.output.connect(eq.input); eq.output.connect(sw); sw.connect(lvl); lvl.connect(out);
    return { eq: eq, level: lvl.gain, swell: function (d, r) { var t = c.currentTime; sw.gain.setTargetAtTime(1 - d / 2, t, .1); lg.gain.setTargetAtTime(d / 2, t, .1); lfo.frequency.setTargetAtTime(r, t, .1); },
      recolor: function (k, T) {
        var o = s, x = xf; s = src(k); if (!T) { o.stop(); feed(k, xf); return; }
        xf = XF(c); feed(k, xf); xf.output.connect(eq.input); xf.up(T); x.down(T); fading.push(o);
        setTimeout(function () { o.stop(); x.output.disconnect(); fading.splice(fading.indexOf(o), 1); }, T * 1000 + 300); },
      stop: function () { s.stop(); fading.forEach(function (o) { o.stop(); }); try { lfo.stop(); } catch (e) {} } };
  }

  function NoiseEq(host) {
    var w = K.Base(host, "Noise through a 10-band EQ"), bed = null;
    w.pick("color", "Noise", (window.AmbientNature ? AmbientNature.OPTS : [["white", "White"], ["pink", "Pink"], ["brown", "Brown"]]), "pink", null, function (v) { if (bed && bed.recolor) bed.recolor(v); });
    w.num("level", { label: "Level", min: 0, max: 1.5, step: .01, value: .8, fmt: fmtPct });
    w.num("swell", { label: "Swell (slow rise and fall)", min: 0, max: 1, step: .01, value: 0, fmt: fmtPct });
    w.num("rate", { label: "Swell speed", min: .02, max: .5, step: .01, value: .08, fmt: function (v) { return "one every " + fmtS(1 / v); } });
    var pr = el("div", "sk-presets"); pr.appendChild(el("span", "sk-cl", "Presets"));
    NOISE_PRESETS.forEach(function (p) { button(pr, p.name, function () { w.preset(p); }); });
    w.body.insertBefore(pr, w.ctls);
    eqPanel(w, w.body, function (i, v) { if (bed && bed.eq) bed.eq.set(i, v); });
    button(w.body, "Flat", function () { w.setEq(NOISE_PRESETS[0].eq); });
    w.preset = function (p) { if (p.color) w.c.color.set(p.color); if (p.swell != null) w.c.swell.set(p.swell); if (p.rate != null) w.c.rate.set(p.rate); w.setEq(p.eq); };
    w.presetList = NOISE_PRESETS;
    w.view = K.viewer(w.body, { ms: 20, overlay: curveOverlay(w) });
    w.apply = function (k, v) { if (!bed) return; if (k === "level" && bed.level) bed.level.setTargetAtTime(v, SK.ac().currentTime, .05); if ((k === "swell" || k === "rate") && bed.swell) bed.swell(w.P.swell, w.P.rate); };
    w.onStart = function (c, out) { bed = noiseBed(c, out, w.P); return function () { bed.stop(); bed = null; }; };
    return w;
  }

  // ---- the Ambient Generator ----
  // The cymbal swells and the Energy knob are put away (2026-12-01, the owner's wish); ?amb=all in the address shows them again.
  var SHOW = /[?&]amb=all/.test(location.search); window.AMB_SHOW = SHOW;
  var MODES = { lydian: [0, 2, 4, 6, 7, 9, 11], major: [0, 2, 4, 5, 7, 9, 11], pent: [0, 2, 4, 7, 9], dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], minpent: [0, 3, 5, 7, 10], quartal: [0, 5, 10, 15, 20, 25] };   // quartal: perfect fourths stacked on the key note, not repeated at the octave
  var KEYS = [["0", "C"], ["2", "D"], ["3", "E♭"], ["4", "E"], ["5", "F"], ["7", "G"], ["8", "A♭"], ["9", "A"], ["10", "B♭"]];
  // drone voicings: [semitones above the key's drone note, cents, level]; a stock voicing per drone type, as before the table existed
  var VOICINGS = {
    saw: [[0, 0, .5], [0, 8, .3], [7, 0, .3], [12, 0, .3], [12, -6, .2], [19, 0, .2], [24, 0, .15]],
    pad: [[0, 0, .5], [0, 8, .3], [7, 0, .3], [12, 0, .3], [12, -6, .2], [19, 0, .2], [24, 0, .15], [31, 0, .08]],   // only root, fifth and octave: any scale fits over them
    quartal: [[0, 0, .5], [5, 0, .3], [10, 0, .25], [15, 0, .18]]
  }, MAXV = 12, DR = window.AmbientDrones || null; if (DR) Object.assign(VOICINGS, DR.VOICINGS);   // four more kinds of drone (ambient-drones.js)
  function mkVoices(a) { return a.map(function (x) { var v = { st: x[0], ct: x[1], lvl: x[2] }; if (x[3]) v.r = x[3]; if (x[4]) v.h = x[4]; return v; }); }
  function sameVoices(vs, a) { return vs.length === a.length && vs.every(function (v, i) { return v.st === a[i][0] && !v.r && !v.h && v.ct === a[i][1] && Math.abs(v.lvl - a[i][2]) < .001; }); }
  var AMB_PRESETS = [
    { name: "Gentle storm", saved: true },   // the default: its settings are in ambient-default.js (AMB_DEFAULT.v)
    { name: "Airport (tape loops)", set: { dtype: "saw", chimes: 0, inst: "piano", mode: "major", key: "5", loops: 7, spread: 1, drone: 0.041, noise: 0.1, verb: .5, decay: 6, echo: .25, density: .9 }, color: "pink", eq: [-18, -12, -6, -3, 0, 0, 0, -2, -6, -12] },
    { name: "Drone and fifths", set: { dtype: "pad", chimes: 0, inst: "bell", mode: "lydian", key: "2", loops: 3, spread: .6, drone: 0.29, noise: 0.118, verb: .6, decay: 8, echo: .1, density: .5 }, color: "brown", eq: [4, 6, 3, 0, -3, -6, -9, -12, -15, -18] },
    { name: "Rain room", set: { dtype: "saw", chimes: 0, inst: "rhodes", mode: "dorian", key: "9", loops: 5, spread: .8, drone: 0.082, noise: 1, verb: .45, decay: 4, echo: .35, density: .7 }, color: "pink", eq: [-18, -12, -6, -2, 0, 2, 4, 5, 3, -2] },
    { name: "Shoreline", set: { dtype: "pad", chimes: .35, inst: "flute", mode: "pent", key: "7", loops: 4, spread: 1, drone: 0.083, noise: 1, verb: .55, decay: 7, echo: .2, density: .6 }, color: "pink", eq: [-6, 2, 5, 4, 1, -3, -7, -10, -14, -18], swell: .8 },
    { name: "Night", set: { dtype: "pad", chimes: .15, inst: "mbar", mode: "aeolian", key: "4", loops: 6, spread: .9, drone: 0.7, noise: 0.28, verb: .7, decay: 10, echo: .4, density: .4 }, color: "brown", eq: [0, 3, 2, 0, -3, -6, -9, -12, -15, -18] },
    { name: "Chime garden", set: { dtype: "pad", chimes: .7, inst: "chime", mode: "pent", key: "2", loops: 4, spread: 1, drone: 0.062, noise: 0.7, verb: .6, decay: 7, echo: .15, density: .5 }, color: "pink", eq: [-18, -10, -2, 4, 8, 4, -4, -10, -16, -18], swell: .6 },
    { name: "Glass and metal", set: { dtype: "pad", chimes: .25, inst: "wbar", mode: "lydian", key: "7", loops: 6, spread: 1, drone: 0.072, noise: 0.2, verb: .7, decay: 9, echo: .3, density: .5 }, color: "pink", eq: [-18, -12, -6, -3, 0, 0, 0, -2, -6, -12] },
    { name: "Shimmer", set: { dtype: "pad", chimes: 0, inst: "piano", mode: "lydian", key: "2", loops: 5, spread: 1, drone: 0.072, noise: 0.08, verb: .75, decay: 9, echo: .15, density: .6, shim: .6, f2: "cloud", f2mix: .2 }, color: "pink", eq: [-18, -12, -6, -3, 0, 0, 0, -2, -6, -12] },
    { name: "Quartal", set: { dtype: "pad", chimes: 0, inst: "rhodes", mode: "quartal", key: "2", loops: 6, spread: 1, drone: 0.36, noise: 0.15, verb: .6, decay: 8, echo: .25, density: .7 }, voices: VOICINGS.quartal, color: "pink", eq: [-18, -12, -6, -3, 0, 0, 0, -2, -6, -12] },
    { name: "Two tape machines (Discreet)", set: { dtype: "pad", chimes: 0, inst: "flute", mode: "pent", key: "7", loops: 2, spread: .35, density: 1.6, pace: 1.4, drone: 0.025, noise: 0.06, verb: .5, decay: 6, echo: .1, taMix: .9, taTime: 6, taFb: .86, taTone: 2600, taWow: .3, taVerb: .25 }, color: "pink", eq: [-18, -12, -6, -3, 0, 0, 0, -2, -6, -12] },
    { name: "Frippertronics (play along)", set: { dtype: "pad", chimes: 0, inst: "flute", mode: "dorian", key: "9", loops: 2, spread: 1, density: .5, pace: 1, drone: 0, noise: 0, verb: .35, decay: 5, echo: 0, taMix: 1, taTime: 4, taFb: .92, taTone: 4500, taWow: .2, taVerb: .2 }, color: "pink", eq: [-18, -12, -6, -3, 0, 0, 0, -2, -6, -12] },
    { name: "In C (a clear room)", set: { dtype: "pad", chimes: 0, inst: "piano", mode: "major", key: "0", loops: 2, loopsLvl: 0, drone: 0, noise: 0, verb: .3, decay: 2.5, echo: 0, density: .5 }, color: "pink", eq: [-18, -12, -6, -3, 0, 0, 0, -2, -6, -12] },   // for the board performing In C: everything else is silent
    { name: "In C, ambient (a wide room)", set: { dtype: "pad", chimes: 0, inst: "piano", mode: "major", key: "0", loops: 2, loopsLvl: 0, drone: .12, noise: 0, verb: .75, decay: 10, echo: .15, density: .5, shim: .2 }, color: "pink", eq: [-18, -12, -6, -3, 0, 0, 0, -2, -6, -12] },
    { name: "Zero (blank)", zero: true, set: {} }
  ];
  function loadBank(c) {
    var have = window.BandSounds ? Promise.resolve() : new Promise(function (res, rej) {
      var sc = document.querySelector('script[src^="/apps/shared/band/sounds.js"]');
      if (!sc) { sc = document.createElement("script"); sc.src = "/apps/shared/band/sounds.js?v=23"; document.head.appendChild(sc); }
      sc.addEventListener("load", res); sc.addEventListener("error", rej); });
    return have.then(function () { if (!loadBank.b || loadBank.c !== c) { loadBank.b = BandSounds.create(c); loadBank.c = c; } return loadBank.b; });
  }
  // ---- modelled chimes and bars (2026-11-28; no recordings). Additive modal synthesis: one sine per partial, each with its own level and
  // ring time (T60). Numbers from published measurements where they exist, else estimates (both listed in the sources and in
  // research_notes/bell-chime-samples/MODELS.md). Wind-chime tube: free-free ratios 1, 2.756, 5.404, 8.933, 13.34 (Hite, Compendium
  // p. 56); the fundamental carries the sustain, the 1st overtone about 2 s at 272 Hz, the next fades fast (p. 57); long tubes barely
  // radiate their fundamental (a C2 chime sounds about like C5, pp. 15-16: modelled as weak radiation below 250 Hz, an estimate).
  // Bars: carved 1 : 4 : 10 (Rossing, Yoo and Morrison 2004); wood 2 s at C3 falling to 1/50 s at C7, metal 30 s low to 6 s high
  // (US 4,411,187); overtones ring 1/2 and 1/7 of the fundamental's time (Bork and Meyer, via McCarthy 1994); a resonator adds up to
  // 10 dB to the fundamental and builds up slowly in low notes (McCarthy). Mallet / striker contact time tc damps partials above about
  // 2/tc (Kirkby, lecture 14). The bell model is not here yet: it needs more work.
  function contact(f, tc) { var x = f * tc / 2; return 1 / (1 + x * x * x * x); }
  function partial(c, out, f, a, T60, t, att) {
    if (f > c.sampleRate * .45 || a < 1e-4) return; var g = c.createGain(), o = c.createOscillator(); att = att || .003;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + att); g.gain.setTargetAtTime(0, t + att, T60 / 6.9);
    o.frequency.value = f; o.connect(g); g.connect(out); o.start(t); o.stop(t + att + T60 * 1.2 + .05); o.onended = function () { g.disconnect(); }; return o;
  }
  var MODAL = {
    chime: function (c, out, f1, t, v, hard, ring) {
      var tc = .004 - .003 * (hard == null ? .35 : hard), T1 = 20 * Math.pow(220 / f1, .5) * (ring || 1);
      [1, 2.756, 5.404, 8.933, 13.34].forEach(function (r, k) { var fr = f1 * r, rad = Math.min(1, Math.pow(fr / 250, 1.5));
        var T = k === 0 ? T1 : k === 1 ? Math.min(T1, 2 * Math.pow(272 / f1, .5) * (ring || 1)) : T1 * Math.pow(1 / r, 1.4);
        partial(c, out, fr, v * .3 * [1, .55, .35, .22, .12][k] * rad * contact(fr, tc), T, t); });
    },
    bar: function (c, out, f0, t, v, metal, hard, ring) {
      var tc = .008 - .006 * (hard == null ? .3 : hard), T = metal ? Math.min(40, 30 * Math.pow(175 / f0, .77)) * .8 : (f0 > 131 ? 2 * Math.pow(131 / f0, 1.66) : 2 * Math.pow(131 / f0, .6)) * 1.3;
      T *= ring || 1; var att = f0 < 200 ? .25 : .06;
      [1, 4, 10, 17.5].forEach(function (r, k) { partial(c, out, f0 * r, v * .35 * [2.5, .5, .25, .1][k] * contact(f0 * r, tc), T * [1, .5, 1 / 7, 1 / 12][k], t, k ? .003 : att); });
    }
  };
  // church bell (work in progress: it needs more work, the owner says). Partial ratios to the prime as measured on the Westminster Abbey
  // tenor (Hibbert); tierce often loudest, quint very quiet (Hibbert); a C3 carillon bell's low modes ring about 100 s (Rau et al.,
  // DAFx-19); clapper contact 1-1.4 ms; doublets about 1.2 cents apart (Hibbert). The other levels and the 1/frequency ring-time
  // scaling are estimates. The note played is the strike note: the prime is an octave below it.
  var BELLP = [[.501, .7, 1.7], [1, .6, 1], [1.187, 1, .84], [1.499, .15, .67], [2, .85, .5], [2.49, .12, .4], [2.54, .1, .39], [2.58, .1, .39], [2.79, .08, .36], [2.998, .35, .33], [4.13, .3, .24], [5.36, .2, .19], [6.69, .12, .15], [8.05, .08, .12], [9.53, .05, .1]];
  // temple bells (research_notes/bell-chime-samples/BELLS-RESEARCH.md). Struck from outside by a wooden log: a soft, long contact
  // (5-15 ms: an estimate, nothing measured) that still excites modes up to about 800 Hz (Kim and Kim 1997). Rows: [ratio to the lowest
  // mode, level, T60 at the reference pitch (s), doublet split at the reference pitch (Hz)]. Korean: the Divine Bell of King Seongdeok,
  // hum pair 64.06 / 64.38-64.50 Hz split 0.32-0.37 Hz (Kim and Lee 2025; Kim and Kim 1997), 168.3-168.75 Hz split 0.08-0.13 (the
  // sources differ), then 190.1 (1.26), 228.3 (0.32), 282.6 (0.66) and a cluster at 346-350 Hz (Cho et al. 2023, Table 1, as read);
  // after about 10 s only the hum is left (1997), the 168 Hz tone lasts about 20 s (2025). Japanese: the Mii-dera bonsho, 109, 216, 253,
  // 320 / 323, 350, 409, 466 / 477, 567 Hz, and a weak 47 Hz mode heard inside the bell; at 13 s only 109 and 216 Hz remain (Sakurai
  // et al. 2020). Every level, every T60 and the Japanese splits are estimates. Vietnamese: nothing measured; their shape is near-
  // cylindrical like Chinese and Japanese bells (Vietnam National Museum of History), so it starts from the Japanese table until the
  // owner's recording of a Vietnamese temple bell sets it.
  var TEMPLE = {
    korean: { ref: 64.35, rows: [[1, 1, 75, .34], [2.62, .8, 28, .1], [2.95, .6, 12, 1.26], [3.55, .55, 10, .32], [4.39, .45, 8, .66], [5.4, .35, 6, .5], [5.43, .3, 6, .4]] },
    japanese: { ref: 109, rows: [[.43, .15, 60, .05], [1, 1, 45, .2], [1.98, .8, 35, .25], [2.32, .45, 10, .3], [2.95, .35, 8, .2], [2.96, .3, 8, .2], [3.21, .3, 7, .3], [3.75, .25, 6, .3], [4.28, .2, 5, .3], [4.38, .18, 5, .3], [5.2, .14, 4, .3]] },
    // singing bowl, struck. Measured: the frequencies, 314, 836, 1519, 2360, 3341, 4462 and 5696 Hz, modes (2,0) to (8,0) of a bowl 152 mm across weighing 563 g
    // (Inacio, Henrique and Antunes, The Physics of Tibetan Singing Bowls, part 1, Table 1, bowl 2). The ring times are T60 = 6.9 / (2 pi f z) with z rising from
    // .01 to .015 %, a choice inside their measured .002-.015 % (higher modes lose more; a hand or cushion costs up to ten times as much). Estimates: the levels, tc (contact
    // time = tc[0] - tc[1] x hardness, a light padded mallet) and the splits (Terwagne and Bush 2011 saw "several Hz" in one small bowl; these are slower).
    bowl: { ref: 314, tc: [.0024, .0018], rows: [[1, 1, 35, .8], [836 / 314, .6, 11, 1.3], [1519 / 314, .35, 5.2, 1.9], [2360 / 314, .2, 3.1, 2.4], [3341 / 314, .12, 2.2, 3], [4462 / 314, .07, 1.6, 3.6], [5696 / 314, .04, 1.3, 4.2]] }
  };
  if (window.AmbientDrones) AmbientDrones.bells(TEMPLE, contact);   // the held bell drone uses the same numbers
  // Western bell types: hum, prime, tierce, quint, nominal as ratios to the prime, worked out from the tables of hum-relative ratios
  // in Hibbert, "Basic Principles of Bell Tuning" (Taylor 1980s, Mears 1859) and Lehr's Tables II and V on Hibbert's site (Thomas Both
  // 1591, van den Ghein 1615, Bourlet 1679, Eijsbouts 1955); `up` replaces upper partials where those tables give them (van den Ghein
  // I-5 3.15 and I-6 4.37 of nominal/2; Eijsbouts I-5 2.99, I-6 4.15, I-7 5.40, I-8 6.78); the rest are Westminster's, scaled with
  // the nominal. Old bells: "the hum is often a tone or more sharp ... the prime often a tone or more flat" (Hibbert).
  var WBELL = {
    westminster: { r: [.501, 1, 1.187, 1.499, 2], label: "Westminster Abbey tenor (tuned)" },
    taylor: { r: [.5, 1, 1.185, 1.505, 2], label: "Taylor, 1980s (true-harmonic)" },
    eijsbouts: { r: [.5, 1, 1.2, 1.5, 2], up: { 9: 2.99, 10: 4.15, 11: 5.4, 12: 6.78 }, label: "Eijsbouts carillon bell, 1955" },
    both: { r: [.568, 1, 1.352, 1.705, 2.278], label: "Thomas Both, 1591" },
    ghein: { r: [.49, 1, 1.176, 1.392, 1.961], up: { 9: 3.088, 10: 4.284 }, label: "van den Ghein, 1615" },
    bourlet: { r: [.485, 1, 1.267, 1.535, 1.98], label: "Bourlet, 1679" },
    mears: { r: [.613, 1, 1.331, 1.767, 2.196], label: "Mears, 1859 (old style: sharp hum, flat prime)" }
  };
  function bellRows(kind) {
    var W = WBELL[kind] || WBELL.westminster, k = W.r[4] / 2;
    return BELLP.map(function (p, i) { var r = i < 5 ? W.r[i] : (W.up && W.up[i]) || p[0] * k; return [r, p[1], p[2]]; });
  }
  function myBell() { try { return window.BellEditor ? BellEditor.rows() : null; } catch (e) { return null; } }   // the bell shaped in the bell editor (bell-editor.js), kept in this browser; without one, the Korean bell
  function myUp() { try { return window.BellEditor && BellEditor.state().base === "bowl" ? 24 : 0; } catch (e) { return 0; } }   // a bowl sounds two octaves above the big bells
  MODAL.bell = function (c, out, nom, t, v, hard, warble, type, beat) {
    var h = hard == null ? .55 : hard, depth = beat == null ? .5 : beat;
    if (type === "korean" || type === "japanese" || type === "vietnamese" || type === "bowl" || type === "mine") {
      var mine = type === "mine" && myBell(), B = mine || TEMPLE[type === "vietnamese" ? "japanese" : type] || TEMPLE.korean, os = [], f1 = nom, sc = f1 / B.ref, tc = B.tc ? B.tc[0] - B.tc[1] * h : .015 - .01 * h;
      B.rows.forEach(function (r) { var f = f1 * r[0], a = v * .2 * r[1] * contact(f, tc), T = Math.min(240, r[2] / Math.pow(sc, .8)), sp = r[3] * sc;
        os.push(partial(c, out, f - sp / 2, a, T, t, .006), partial(c, out, f + sp / 2, a * (1 - .8 * depth), T, t, .006)); });   // unequal lines: the beat is stronger in some directions (Kim and Lee 2025)
      if (type === "bowl" || (mine && mine.tc)) return os;   // no log, no thud
      var n = Math.round(c.sampleRate * .08), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4);
      var s0 = c.createBufferSource(), lp = c.createBiquadFilter(), g0 = c.createGain(); s0.buffer = b; lp.type = "lowpass"; lp.frequency.value = 500 + 900 * h; g0.gain.value = v * .12 * (.4 + h); s0.connect(lp); lp.connect(g0); g0.connect(out); s0.start(t);   // the log's thud
      return os;
    }
    var rows = bellRows(type && type.indexOf("w-") === 0 ? type.slice(2) : "westminster"), f0 = nom / rows[4][0], tc2 = .0034 - .0022 * h, T0 = 100 * (129 / f0), cents = warble == null ? 1.2 : warble, ws = [];
    rows.forEach(function (p) { var f = f0 * p[0], a = v * .16 * p[1] * contact(f, tc2) * (f > 1500 && f < 3000 ? 1 + .6 * h : 1), sp = f * cents * Math.LN2 / 1200 * (.6 + .8 * Math.random());
      ws.push(partial(c, out, f - sp / 2, a, Math.min(240, T0 * p[2]), t), partial(c, out, f + sp / 2, a, Math.min(240, T0 * p[2]), t)); }); return ws;
  };
  window.AmbientBells = { temple: TEMPLE, church: bellRows, contact: contact };   // for the bell editor (bell-editor.js)
  var VOICES = { mybell: { get oct() { return myUp() - 24; }, play: function (c, o, m, t, v) { MODAL.bell(c, o, mtof(m), t, v, .5, null, "mine"); } },
     kbell: { oct: -24, play: function (c, o, m, t, v) { MODAL.bell(c, o, mtof(m), t, v, .5, null, "korean"); } },
    jbell: { oct: -24, play: function (c, o, m, t, v) { MODAL.bell(c, o, mtof(m), t, v, .5, null, "japanese"); } },
    sbowl: { oct: 0, play: function (c, o, m, t, v) { MODAL.bell(c, o, mtof(m), t, v, .5, null, "bowl"); } },
    cbell: { oct: -12, play: function (c, o, m, t, v, P) { MODAL.bell(c, o, mtof(m), t, v, .55, null, "w-" + (P && P.btype || "westminster")); } }, mbar: { oct: -12, play: function (c, o, m, t, v) { MODAL.bar(c, o, mtof(m), t, v, true); } },
    softly: { oct: 0, play: function (c, o, m, t, v, P, dur) { swelling(c, o, mtof(m), t, v * .085, dur, [1, .32, .14, .07, .03], [-4, 4]); } }, glass: { oct: 0, play: function (c, o, m, t, v, P, dur) { swelling(c, o, mtof(m), t, v * .085, dur, [1, 0, .05, .1], [0, 2.5]); } },
    woodbar: { oct: 0, play: function (c, o, m, t, v) { MODAL.bar(c, o, mtof(m), t, v * .55, false); } }, metalbar: { oct: 0, play: function (c, o, m, t, v) { MODAL.bar(c, o, mtof(m), t, v * .2, true); } },   // levelled with the piano samples (measured)
    wbar: { oct: -12, play: function (c, o, m, t, v) { MODAL.bar(c, o, mtof(m), t, v, false); } },
    chime: { oct: -12, play: function (c, o, m, t, v) { MODAL.chime(c, o, mtof(m), t, v); } } };
  // a note with no attack: it rises over half its length (at most 1.6 s) and fades slowly after it. hs = the levels of its harmonics, dets = cents of its copies
  var SWW = new WeakMap();
  function swelling(c, out, f, t, v, dur, hs, dets) {
    var W = SWW.get(c), k = hs.join(), g = c.createGain(), d = Math.max(.25, dur || 4), A = Math.max(.12, Math.min(1.6, d * .5)), R = Math.min(1.1, .35 + d * .2), end = t + d + R * 6; if (!W) SWW.set(c, W = {});
    if (!W[k]) { var im = new Float32Array(hs.length + 1); hs.forEach(function (x, i) { im[i + 1] = x; }); W[k] = c.createPeriodicWave(new Float32Array(im.length), im, { disableNormalization: true }); }
    g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(v / dets.length, t, A / 3); g.gain.setTargetAtTime(0, t + d, R); g.connect(out);
    dets.forEach(function (ct, i) { var o = c.createOscillator(); o.setPeriodicWave(W[k]); o.frequency.value = f; o.detune.value = ct; o.connect(g); o.start(t); o.stop(end); if (!i) o.onended = function () { g.disconnect(); }; });
  }
  // a soft bell, for when there are no samples (or "Synth bell" is chosen): two sines a fifth and two octaves up, slow fade
  function bell(c, out, m, t, v, dur) {
    var g = c.createGain(), f = mtof(m); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .25, t + .04); g.gain.exponentialRampToValueAtTime(.0005, t + dur); g.connect(out);
    [[1, 1], [3, .12], [4.01, .06]].forEach(function (p) { var o = c.createOscillator(), og = c.createGain(); o.frequency.value = f * p[0]; og.gain.value = p[1]; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + .05); });
  }
  // ---- Energy: one knob that moves many settings, after the MODX Super Knob (each assigned parameter has its own From and To; the
  // knob sweeps every one of them at once, and the controls themselves move so you can see what it is doing). From = where the
  // setting was when Energy was last at 0 (move a control with Energy at 0 to change it); To is typed in the table.
  var ENERGY = [   // key, To at full energy
    ["density", 2.6], ["pace", 4], ["noise", 1], ["echo", .7], ["fb", .9], ["drive", .85], ["bright", 9000],
    ["chimes", .9], ["cymbals", .8], ["drone", .22], ["verb", .8]
  ];
  function energyPanel(w) {
    var box = el("details", "amb-en"); box.open = true; box.appendChild(el("summary", "", "Energy: one knob, many settings (like the MODX Super Knob)"));
    var top = el("div", "sk-ctls"); box.appendChild(top); w.body.appendChild(box);
    var tbl = el("table", "amb-en-t"), head = el("tr"); ["On", "Setting", "From", "To", "Now"].forEach(function (h) { head.appendChild(el("th", "", h)); }); tbl.appendChild(head); box.appendChild(tbl);
    var rows = {}, driving = false;
    w.energy = { rows: rows, map: ENERGY };
    ENERGY.forEach(function (e) {
      var k = e[0], c = w.c[k], tr = el("tr"), on = el("input"), fr = el("input"), to = el("input"), bar = el("span", "amb-en-bar"), fill = el("span");
      on.type = "checkbox"; on.checked = true; [fr, to].forEach(function (x) { x.type = "number"; x.step = "any"; x.className = "amb-en-n"; });
      var o = c.input, lo = k === "bright" ? 600 : +o.min, hi = k === "bright" ? 18000 : +o.max;
      fr.value = round(c.value); to.value = e[1]; bar.appendChild(fill);
      [on, el("span", "", c.el.querySelector(".sk-cl").textContent), fr, to, bar].forEach(function (x) { var td = el("td"); td.appendChild(x); tr.appendChild(td); });
      tbl.appendChild(tr); rows[k] = { on: on, from: fr, to: to, fill: fill, lo: lo, hi: hi };
      // a control moved by hand while Energy is at 0 becomes the new From
      c.input.addEventListener("input", function () { if (!driving && w.P.energy < .005) fr.value = round(c.value); paint(k); });
      [on, fr, to].forEach(function (x) { x.addEventListener("change", function () { sweep(w.P.energy); }); });
    });
    function round(v) { return Math.round(v * 1000) / 1000; }
    function paint(k) { var r = rows[k], v = w.c[k].value, f = k === "bright" ? Math.log(v / r.lo) / Math.log(r.hi / r.lo) : (v - r.lo) / (r.hi - r.lo); r.fill.style.width = Math.max(0, Math.min(100, f * 100)) + "%"; }
    function sweep(E) {
      if (!SHOW || w.energy.hold) return;   // a transition between presets moves every control itself
      driving = true;
      ENERGY.forEach(function (e) { var k = e[0], r = rows[k]; if (!r.on.checked) return; var a = +r.from.value, b = +r.to.value;
        var v = k === "bright" ? a * Math.pow(b / a, E) : a + (b - a) * E;   // brightness sweeps in octaves, the rest in a straight line
        w.c[k].set(v); paint(k); });
      driving = false;
    }
    w.num("energy", { label: "Energy", min: 0, max: 1, step: .005, value: 0, fmt: function (v) { return v < .02 ? "calm" : v < .35 ? "stirring" : v < .7 ? "busy" : v < .9 ? "loud" : "noise"; }, on: sweep }, top);
    w.c.energy.el.classList.add("amb-en-knob");
    w.energy.resetFrom = function () { ENERGY.forEach(function (e) { rows[e[0]].from.value = round(w.c[e[0]].value); paint(e[0]); }); };
    setTimeout(function () { ENERGY.forEach(function (e) { paint(e[0]); }); }, 0);
  }
  // ---- Record take -> Open in DAW (2026-11-28). While a take records, every loop note, chime gust, cymbal swell and settings change
  // is logged, and eight stems (master as heard, loop notes, chimes, cymbals, drone, noise, reverb and echo returns) are captured
  // by one AudioWorklet at half the sample rate, mono, so five minutes is about 90 MB. "Open in DAW" writes the stems into the
  // DAW's own recordings store (IndexedDB "mini-daw" / "takes", the schema mini-daw.js's putTake uses), and hands the DAW page a
  // project (localStorage "mdaw:handoff-project", read by MiniDaw's takeHandoff): 60 bpm so one beat is one second, a note track
  // per tape loop, an audio track per stem (all but Master muted: Master is what you heard; solo a stem to hear it alone), and a
  // muted "setting" track per changed setting whose volume line draws the setting (0 dB = top of its range, -40 dB = bottom).
  var TAKE_MAX = 300, REC_WORKLET = "registerProcessor('amb-take',class extends AudioWorkletProcessor{constructor(o){super();this.n=o.numberOfInputs;this.b=[];this.k=0;this.on=true;for(var i=0;i<this.n;i++)this.b.push(new Float32Array(8192));this.port.onmessage=e=>{if(e.data==='stop'){this.flush();this.on=false;}};}" +
    "flush(){if(!this.k)return;this.port.postMessage(this.b.map(a=>a.slice(0,this.k)));this.k=0;}" +
    "process(ins){for(var i=0;i<this.n;i++){var ch=ins[i],a=this.b[i],L=ch&&ch[0],R=ch&&ch[1]||L;if(!L){for(var j=0;j<64;j++)a[this.k+j]=0;continue;}for(var j=0;j<64;j++)a[this.k+j]=(L[2*j]+R[2*j]+L[2*j+1]+R[2*j+1])/4;}this.k+=64;if(this.k>=8192)this.flush();return this.on;}});";
  function idbPut(id, data, rate) {
    return new Promise(function (res, rej) { var r = indexedDB.open("mini-daw", 1); r.onupgradeneeded = function () { r.result.createObjectStore("takes"); };
      r.onsuccess = function () { var t = r.result.transaction("takes", "readwrite"); t.objectStore("takes").put({ data: data, rate: rate }, id); t.oncomplete = res; t.onerror = function () { rej(t.error); }; }; r.onerror = function () { rej(r.error); }; });
  }
  var DAW_INST = { piano: "piano", rhodes: "rhodes", flute: "syn-sub" };
  function takeUI(w, getRun) {
    var ex = window.AmbientTakeExport, box = el("div", "amb-take"); w.body.insertBefore(box, w.ctls);   // ex = { label, hint, save(w, say) }: a page without the DAW beside it says what happens to a take
    var recB = button(box, "● Record take", function () { w.take && w.take.on ? w.take.finish() : w.recordTake(); }, "btn-outline-danger"),
      dawB = button(box, ex ? ex.label : "Open in DAW ↗", function () { if (ex) ex.save(w, function (t) { msg.textContent = t; }); else w.openTake(); }, "btn-outline-primary"), msg = el("span", "amb-take-n", ""); box.appendChild(msg);
    dawB.disabled = true;
    w.recordTake = function () {
      var run = getRun(); if (!run) { w.start(); setTimeout(w.recordTake, 400); return; }
      var c = run.ctx, T = run.taps(), url = URL.createObjectURL(new Blob([REC_WORKLET], { type: "application/javascript" }));
      var tk = w.take = { on: true, t0: c.currentTime, rate: c.sampleRate / 2, names: T.map(function (x) { return x[0]; }), chunks: T.map(function () { return []; }), notes: [], events: [], changes: [],
        start: {}, loops: run.loopsNow().map(function (L) { return L.len; }), inst: w.P.inst, node: null };
      Object.keys(w.P).forEach(function (k) { if (typeof w.P[k] === "number") tk.start[k] = w.P[k]; });
      tk.note = function (li, m, v, t, inst) { tk.notes.push({ li: li, m: m, v: v, t: Math.max(0, t - tk.t0), inst: inst }); };
      tk.event = function (kind, name, s, pn) { tk.events.push({ t: c.currentTime - tk.t0, kind: kind, name: name, rate: s.playbackRate.value, pan: pn.pan.value }); };
      tk.change = function (k, v) { if (typeof v !== "number") { tk.changes.push({ t: c.currentTime - tk.t0, k: k, v: v }); return; } var last = null; for (var i = tk.changes.length - 1; i >= 0; i--) if (tk.changes[i].k === k) { last = tk.changes[i]; break; }
        var t = c.currentTime - tk.t0; if (last && t - last.t < .25 && i === tk.changes.length - 1) { last.v = v; return; } tk.changes.push({ t: t, k: k, v: v }); };
      tk.finish = function () { if (!tk.on) return; tk.on = false; tk.dur = c.currentTime - tk.t0; clearInterval(tk.iv); if (tk.node) { tk.node.port.postMessage("stop"); setTimeout(function () { try { tk.node.disconnect(); } catch (e) {} }, 300); }
        recB.textContent = "● Record take"; dawB.disabled = false; setTimeout(function () { msg.textContent = "Take: " + fmtS(tk.dur) + ", " + tk.notes.length + " notes, " + tk.events.length + " chimes and swells, " + tk.changes.length + " setting changes. " + (ex ? ex.hint : "Open it in the DAW."); }, 350); };
      c.audioWorklet.addModule(url).then(function () {
        if (!tk.on) return; var n = new AudioWorkletNode(c, "amb-take", { numberOfInputs: T.length, numberOfOutputs: 0, channelCount: 2, channelCountMode: "explicit" });
        tk.node = n; T.forEach(function (x, i) { x[1].connect(n, 0, i); }); tk.t0 = c.currentTime;
        n.port.onmessage = function (e) { e.data.forEach(function (a, i) { tk.chunks[i].push(a); }); };
      }).catch(function (e) { msg.textContent = "This browser cannot record a take: " + e.message; tk.on = false; });
      recB.textContent = "■ Stop take"; dawB.disabled = true;
      tk.iv = setInterval(function () { var d = c.currentTime - tk.t0; msg.textContent = "Recording " + fmtS(d) + " of at most " + fmtS(TAKE_MAX) + " · " + tk.notes.length + " notes"; if (d >= TAKE_MAX) tk.finish(); }, 500);
    };
    w.takeProject = function () {   // -> { project, stems: [{ id, data, rate }] }
      var tk = w.take; if (!tk || tk.on) return null; var beats = Math.ceil(tk.dur), bars = Math.max(1, Math.ceil(beats / 4)), id0 = "amb" + Date.now().toString(36), tracks = [], stems = [];
      var loopsUsed = {}; tk.notes.forEach(function (n) { (loopsUsed[n.li] = loopsUsed[n.li] || []).push(n); });
      Object.keys(loopsUsed).sort(function (a, b) { return a - b; }).forEach(function (li) { var ns = loopsUsed[li], inst = DAW_INST[ns[0].inst] || "syn-fm";
        tracks.push({ name: (+li >= 40 ? "Long piece " + (li - 39) : +li > 9 ? "Cells, " + (w.clips ? w.clips.laneName(li - 10) : "") : +li === 9 ? "Cell" : "Loop " + (+li + 1)) + (tk.loops[li] ? " (" + tk.loops[li].toFixed(1) + " s)" : "") + " · " + ns[0].inst, inst: inst, vol: -6, pan: 0, mute: true, solo: false,
          clips: [{ start: 0, len: bars * 4, notes: ns.map(function (n) { return { t: n.t, d: Math.min(4, bars * 4 - n.t), m: n.m, v: n.v }; }) }] }); });
      tk.names.forEach(function (nm, i) {
        var parts = tk.chunks[i], len = parts.reduce(function (a, p) { return a + p.length; }, 0), data = new Float32Array(len), o = 0; parts.forEach(function (p) { data.set(p, o); o += p.length; });
        var pk = 0; for (var j = 0; j < data.length; j++) if (Math.abs(data[j]) > pk) pk = Math.abs(data[j]); if (i > 0 && pk < 1e-4) return;   // a stem that stayed silent is left out
        var tid = id0 + "-" + i; stems.push({ id: tid, data: data, rate: tk.rate });
        tracks.push({ name: nm, inst: "audio", vol: 0, pan: 0, mute: i > 0, solo: false, clips: [{ start: 0, len: len / tk.rate, take: tid, off: 0, gain: 0, nudge: 0, notes: [] }] });
      });
      var by = {}; tk.changes.forEach(function (ch) { if (typeof ch.v === "number") (by[ch.k] = by[ch.k] || []).push(ch); });
      Object.keys(by).forEach(function (k) { var c0 = w.c[k], inp = c0 && c0.input; if (!inp) return; var lo = k === "bright" ? 600 : +inp.min, hi = k === "bright" ? 18000 : +inp.max;
        var f = function (v) { return Math.max(0, Math.min(1, k === "bright" ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo || 1))); };
        var label = c0.el.querySelector(".sk-cl") ? c0.el.querySelector(".sk-cl").textContent : k, pts = [{ t: 0, v: -40 * (1 - f(tk.start[k] != null ? tk.start[k] : by[k][0].v)) }];
        by[k].forEach(function (ch) { pts.push({ t: Math.min(beats, ch.t), v: -40 * (1 - f(ch.v)) }); });
        tracks.push({ name: "⚙ " + label + " (a setting: its line, not a sound)", inst: "audio", vol: 0, pan: 0, mute: true, solo: false, clips: [], auto: { vol: pts } }); });
      var marks = tk.changes.filter(function (ch) { return typeof ch.v !== "number"; }).map(function (ch) { return fmtS(ch.t) + " " + ch.k + " → " + ch.v; });
      return { project: { tempo: 60, bars: bars, ts: [4, 4], loop: { on: false, from: 0, to: 4 }, click: false, tracks: tracks, notes: "Ambient Generator take, " + new Date().toLocaleString() + ". " + tk.events.length + " chime gusts and cymbal swells. " + (marks.length ? "Switched: " + marks.join("; ") : "") }, stems: stems };
    };
    w.openTake = function () {
      var r = w.takeProject(); if (!r) return; msg.textContent = "Saving the take for the DAW…";
      Promise.all(r.stems.map(function (s) { return idbPut(s.id, s.data, s.rate); })).then(function () {
        try { localStorage.setItem("mdaw:handoff-project", JSON.stringify({ at: Date.now(), name: "Ambient take " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), project: r.project })); } catch (e) { throw new Error("the browser would not keep the project (" + e.message + ")"); }
        msg.textContent = "Opened in the DAW (a new tab)."; window.open("/tools/daw.html", "_blank");
      }).catch(function (e) { msg.textContent = "Could not hand the take to the DAW: " + e.message; });
    };
  }
  function Ambient(host) {
    var w = K.Base(host, "Ambient Generator"), run = null;
    w.knobView && w.knobView();
    var pr = el("div", "sk-presets"); pr.appendChild(el("span", "sk-cl", "Presets"));
    AMB_PRESETS.forEach(function (p) { button(pr, p.name, function () { w.preset(p); }); });
    w.body.insertBefore(pr, w.ctls);
    w.pick("key", "Key", KEYS, "5", null, function () { if (run && !w.inMorph && w.P.cue !== "cued") run.retune(); });
    w.pick("mode", "Scale", [["major", "Major"], ["lydian", "Lydian (♯4: floating)"], ["pent", "Major pentatonic"], ["dorian", "Dorian"], ["aeolian", "Natural minor"], ["minpent", "Minor pentatonic"], ["quartal", "Quartal (stacked fourths)"]], "major", null, function () { if (run && !w.inMorph && w.P.cue !== "cued") run.retune(); });
    w.pick("inst", "Loop notes on", [["piano", "Piano (samples)"], ["rhodes", "Electric piano (samples)"], ["flute", "Flute (samples)"], ["cbell", "Church bells (model, in progress)"], ["kbell", "Korean temple bells (model)"], ["jbell", "Japanese temple bells (model)"], ["sbowl", "Singing bowls (model)"], ["mybell", "My bell (from the bell editor)"], ["mbar", "Bass metal bars (model)"], ["wbar", "Bass wooden bars (model)"], ["chime", "Chime tubes (model)"], ["bell", "Synth bell"]], "piano", null, function () { if (run && !w.inMorph && w.P.cue !== "cued") run.inst(); });
    w.pick("btype", "Church bell type", [["westminster", "Westminster Abbey tenor (tuned)"], ["taylor", "Taylor, 1980s"], ["eijsbouts", "Eijsbouts carillon, 1955"], ["both", "Thomas Both, 1591"], ["ghein", "van den Ghein, 1615"], ["bourlet", "Bourlet, 1679"], ["mears", "Mears, 1859 (old style)"]], "westminster");
    w.num("oct", { label: "Loop octave", min: -3, max: 2, step: 1, value: 0, fmt: function (v) { return v === 0 ? "as written (F3 up)" : (v > 0 ? "+" : "") + v + (Math.abs(v) === 1 ? " octave" : " octaves"); } });
    w.num("loops", { label: "Tape loops", min: 1, max: 9, step: 1, value: 7, fmt: function (v) { return v + (v === 1 ? " loop" : " loops"); }, on: function () { if (w.renderLoops) w.renderLoops(); if (run && !w.inMorph && w.P.cue !== "cued") run.rebuild(); } });
    w.num("spread", { label: "Loop lengths", min: 0, max: 1, step: .01, value: 1, fmt: function (v) { return v < .05 ? "all equal (a pulse)" : v < .5 ? "close" : "far apart (never lines up)"; }, on: function () { if (run && !w.inMorph && w.P.cue !== "cued") run.rebuild(); } });
    w.num("density", { label: "Notes per loop", min: .2, max: 3, step: .01, value: .9, fmt: fmtPct, on: function () { if (run && !w.inMorph && w.P.cue !== "cued") run.rebuildSoon(); } });
    w.num("pace", { label: "Loop speed", min: 1, max: 6, step: .01, value: 1, fmt: function (v) { return v < 1.05 ? "as recorded" : "x" + v.toFixed(1); }, on: function () { if (run && !w.inMorph && w.P.cue !== "cued") run.rebuildSoon(); } });
    w.num("loopsLvl", { label: "All loops level", min: 0, max: 1.5, step: .01, value: 1, fmt: fmtPct });
    w.pick("dtype", "Drone", DR ? DR.OPTS : [["saw", "Detuned saws"], ["pad", "Wavetable pad (scanning)"]], "saw", null, function () { if (w.restock) w.restock(); if (run && !w.inMorph && w.P.cue !== "cued") run.retune(); });
    w.num("chimes", { label: "Wind chimes", min: 0, max: 1, step: .01, value: 0, fmt: function (v) { return v < .02 ? "off" : v < .4 ? "now and then" : v < .75 ? "often" : "a windy day"; } });
    w.num("drone", { label: "Drone level", min: 0, max: 1, step: .002, value: .04, fmt: fmtPct });
    w.num("noise", { label: "Noise bed", min: 0, max: 1, step: .002, value: .1, fmt: fmtPct });
    w.num("room", { label: "Room for the drone", min: 0, max: 1, step: .01, value: .5, fmt: function (v) { return v < .01 ? "off" : "-" + Math.round(v * 12) + " dB"; } });   // cuts the noise where the drone is, as far as the drone is up
    w.num("verb", { label: "Reverb", min: 0, max: 1, step: .01, value: .5, fmt: fmtPct });
    w.num("decay", { label: "Reverb length", min: 1, max: 10, step: .1, value: 6, fmt: fmtS });
    w.num("echo", { label: "Tape echo", min: 0, max: .8, step: .01, value: .25, fmt: fmtPct });
    w.num("fb", { label: "Echo feedback", min: .2, max: .97, step: .01, value: .4, fmt: fmtPct });
    w.num("drive", { label: "Drive", min: 0, max: 1, step: .01, value: 0, fmt: function (v) { return v < .02 ? "clean" : fmtPct(v); } });
    w.num("bright", { label: "Brightness", min: 600, max: 18000, log: true, value: 18000, fmt: fmtHz });
    if (window.AmbientFx) {
      w.num("shim", { label: "Shimmer", min: 0, max: 1, step: .01, value: 0, fmt: function (v) { return v < .005 ? "off" : fmtPct(v); } });
      w.pick("shimI", "Shimmer adds", [["12", "Octave up"], ["7", "Fifth up"], ["5", "Fourth up"], ["19", "Octave + fifth up"], ["24", "Two octaves up"], ["-12", "Octave down"]], "12");
      w.num("shimT", { label: "Shimmer tone", min: 600, max: 12000, log: true, value: 5000, fmt: fmtHz });
      w.pick("f2", "Fancy delay", [["off", "Off"], ["rise", "Climbing (each repeat shifted)"], ["reverse", "Reverse"], ["taps", "Six uneven taps"], ["blur", "Blurred"], ["cloud", "Grain cloud"]], "off");
      w.num("f2mix", { label: "Fancy delay level", min: 0, max: 1, step: .01, value: .4, fmt: fmtPct });
      w.num("f2time", { label: "Fancy delay time", min: .05, max: 8, step: .01, value: 1.2, fmt: function (v) { return v.toFixed(2) + " s"; } });
      w.num("f2fb", { label: "Fancy delay feedback", min: 0, max: 1, step: .01, value: .5, fmt: fmtPct });
      w.pick("f2int", "Each repeat / some grains", [["12", "Octave up"], ["7", "Fifth up"], ["5", "Fourth up"], ["2", "Tone up"], ["-5", "Fourth down"], ["-12", "Octave down"]], "7");
    }
    w.num("cymbals", { label: "Cymbal swells", min: 0, max: 1, step: .01, value: 0, fmt: function (v) { return v < .02 ? "off" : fmtPct(v); } });
    // the chime and cymbal menus: the chimes are modelled tubes (their tuning, size and striker); the cymbals are the Drum Kits' recordings
    function soundMenu(title, cls, key, names, on, rows) {
      var d = el("details", "amb-nb " + cls); d.appendChild(el("summary", "", title)); w.body.appendChild(d);
      var ck = el("div", "amb-ck " + cls + "ck"); d.appendChild(ck); if (!names) { var ctl0 = el("div", "sk-ctls"); d.appendChild(ctl0); rows.forEach(function (r) { r[2] ? w.pick(r[0], r[1].label, r[2], r[1].value, ctl0) : w.num(r[0], r[1], ctl0); }); return; }
      w.P[key] = names.filter(function (n, i) { return on[i]; }).map(function (n) { return n[0]; });
      names.forEach(function (n, i) { var lb = el("label"), x = el("input"); x.type = "checkbox"; x.checked = !!on[i]; x.value = n[0];
        x.addEventListener("change", function () { w.P[key] = [].slice.call(ck.querySelectorAll("input:checked")).map(function (y) { return y.value; }); });
        lb.appendChild(x); lb.appendChild(document.createTextNode(" " + n[1])); ck.appendChild(lb); });
      var ctl = el("div", "sk-ctls"); d.appendChild(ctl); rows.forEach(function (r) { w.num(r[0], r[1], ctl); });
    }
    soundMenu("Wind chimes: a set of modelled tubes, their tuning, size and striker", "amb-chm", "chimeSet", null, null, [
        ["chTune", { label: "Tubes tuned to", value: "0,2,4,7,9" }, [["0,2,4,7,9", "Major pentatonic"], ["0,3,5,7,10", "Minor pentatonic"], ["0,7,12,16,19", "Open fifths"], ["0,2,7,9,14", "Sus (no third)"]]],
        ["chLow", { label: "Longest tube", min: 36, max: 64, step: 1, value: 45, fmt: function (v) { return ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"][v % 12] + (Math.floor(v / 12) - 1) + (v < 48 ? " (bass)" : v < 55 ? " (baritone)" : " (tenor)"); } }],
        ["chHard", { label: "Striker", min: 0, max: 1, step: .01, value: .35, fmt: function (v) { return v < .3 ? "soft (wood)" : v < .7 ? "medium" : "hard (metal)"; } }],
        ["chRing", { label: "Ring length", min: .3, max: 2.5, step: .01, value: 1, fmt: function (v) { return "x" + v.toFixed(2); } }],
        ["chLevel", { label: "Level", min: 0, max: 2, step: .01, value: 1, fmt: fmtPct }],
        ["chWidth", { label: "Stereo width", min: 0, max: 1, step: .01, value: .8, fmt: fmtPct }]]);
    // the struck bell: one bell that tolls by itself or is struck by hand, over everything else (run.strike below)
    var NOTEN = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"], OWN = { kbell: TEMPLE.korean.ref, jbell: TEMPLE.japanese.ref, cbell: 258, sbowl: TEMPLE.bowl.ref };   // cbell: the prime the bell editor gives it
    // the note it sounds (its lowest long tone; a church bell's strike note) as a MIDI number, not always whole
    w.bellNote = function () { var k = w.P.sbKind, my = k === "mybell" && myBell(); if (w.P.sbPitch === "own") return 69 + 12 * Math.log2((my ? my.ref : OWN[k] || OWN.kbell) / 440) + (w.P.sbNote || 0); return 41 + ((+w.P.key - 5 + 12) % 12) + (w.P.sbNote || 0) + (k === "sbowl" ? 24 : k === "mybell" ? myUp() : 0); };
    function noteFmt(v) { if (!w.c.sbNote) return ""; var n = w.bellNote() - (w.P.sbNote || 0) + v, r = Math.round(n); return NOTEN[(r % 12 + 12) % 12] + (Math.floor(r / 12) - 1) + (Math.abs(n - r) > .05 ? " or so" : "") + (v ? " (" + (v > 0 ? "+" : "−") + Math.abs(v) + ")" : ""); }
    function bellLook() { var o = w.c.sbNote && w.c.sbNote.el.querySelector("output"); if (o) o.textContent = noteFmt(w.P.sbNote); }
    soundMenu("Struck bell: one bell that tolls, or that you strike", "amb-sbm", "sb", null, null, [
        ["sbLvl", { label: "Bell level", min: 0, max: 2, step: .01, value: 1, fmt: fmtPct }],
        ["sbKind", { label: "Bell", value: "kbell" }, [["kbell", "Korean temple bell"], ["jbell", "Japanese temple bell"], ["cbell", "Church bell"], ["sbowl", "Singing bowl"], ["mybell", "My bell (from the bell editor)"]]],
        ["sbPitch", { label: "Pitch", value: "key" }, [["key", "In the key"], ["own", "The bell's own"]]],
        ["sbNote", { label: "Note", min: -12, max: 24, step: 1, value: 0, fmt: noteFmt }],
        ["sbEvery", { label: "Tolls", min: 0, max: 120, step: 1, value: 0, fmt: function (v) { return v < 3 ? "only by hand" : "every " + fmtS(v); } }],
        ["sbVary", { label: "Unevenly", min: 0, max: 1, step: .01, value: .2, fmt: function (v) { return v < .01 ? "like a clock" : "±" + Math.round(v * 60) + "%"; } }],
        ["sbHard", { label: "Striker", min: 0, max: 1, step: .01, value: .5, fmt: function (v) { return v < .3 ? "soft" : v < .7 ? "medium" : "hard"; } }]]);
    (function () { var box = w.host.querySelector(".amb-sbmck"), b = button(box, "Strike", function () { w.strikeBell(); }, "btn-primary amb-strike"); b.title = "Strike the bell now. Starts the generator if it is not playing.";
      ["sbKind", "sbPitch", "key"].forEach(function (k) { w.c[k].el.addEventListener("change", bellLook); }); setInterval(function () { if (w.c.sbNote.el.clientWidth) bellLook(); }, 500); })();   // the key and the edited bell can also change from elsewhere
    w.strikeBell = function () { if (run) { run.strike(); return; } var n = 0, iv = setInterval(function () { if (run || ++n > 100) clearInterval(iv); if (run) run.strike(); }, 50); w.start(); };
    soundMenu("Cymbal swells: which cymbals, backwards or forwards, level, speed, width", "amb-cym", "cymSet",
      [["crash16-edge", "16\" crash"], ["crash13-edge", "13\" crash"], ["hat-open", "Open hi-hat"], ["china", "China"], ["ride20-bow", "20\" ride (bow)"], ["ride20-bell", "20\" ride (bell)"], ["ride17-bow", "17\" ride"]],
      [1, 1, 1, 1, 0, 0, 0], [
        ["cyLevel", { label: "Level", min: 0, max: 2, step: .01, value: 1, fmt: fmtPct }],
        ["cyRev", { label: "Backwards", min: 0, max: 1, step: .01, value: .7, fmt: function (v) { return Math.round(v * 100) + "% of them"; } }],
        ["cySpeed", { label: "Speed (pitch)", min: .3, max: 1.5, step: .01, value: .85, fmt: function (v) { return "x" + v.toFixed(2); } }],
        ["cyVary", { label: "Speed varies by", min: 0, max: .5, step: .01, value: .25, fmt: function (v) { return "±" + Math.round(v * 100) + "%"; } }],
        ["cyWidth", { label: "Stereo width", min: 0, max: 1, step: .01, value: .7, fmt: fmtPct }]]);
    // ---- per-loop instruments and octaves; the drone voice; slow LFOs (after Vital: several at once, each with a target and an amount)
    var INSTS = [["same", "(as Loop notes on)"], ["dvoice", "Drone voice"], ["piano", "Piano"], ["rhodes", "Electric piano"], ["flute", "Flute"], ["cbell", "Church bell"], ["kbell", "Korean temple bell"], ["jbell", "Japanese temple bell"], ["sbowl", "Singing bowl"], ["mybell", "My bell (from the bell editor)"], ["hammond", "Organ"], ["softly", "Soft swell"], ["glass", "Bowed glass"], ["woodbar", "Wooden bars (marimba range)"], ["metalbar", "Metal bars (vibraphone range)"], ["mbar", "Bass metal bar"], ["wbar", "Bass wooden bar"], ["chime", "Chime tube"], ["bell", "Synth bell"]];
    w.P.loopVel = [];   // loopVel[i][j] = level 0..1.5 of note j of loop i's set, unset = 1
    w.P.loopSet = []; w.P.loopOrd = [];   // loopSet[i] = semitones from the loops' root, in written order, or unset (the scale); loopOrd[i] "written" | "random"
    w.P.loopInst = []; w.P.loopOct = []; w.P.loopLvl = [];   // loopLvl 0..2, unset = 1
    var lt = el("details", "amb-nb amb-lt"); lt.appendChild(el("summary", "", "Loops: volume, instrument and octave of each loop")); w.body.appendChild(lt);
    var ltBox = el("div", "amb-ltb"); lt.appendChild(ltBox);
    function loopLvl(i) { return w.P.loopLvl[i] == null ? 1 : w.P.loopLvl[i]; }
    function slider(box, name, lo, hi, v, fmt, on) {
      var lb = el("label", "amb-sl"), r = document.createElement("input"), o = el("output", "", fmt(v)); r.type = "range"; r.min = lo; r.max = hi; r.step = 1; r.value = v; r.setAttribute("aria-label", name);
      function go(x) { r.value = x; o.textContent = fmt(+r.value); on(+r.value); }
      r.addEventListener("input", function () { go(+r.value); }); r.numEdit = { get: function () { return +r.value; }, set: go };
      lb.appendChild(r); lb.appendChild(o); box.appendChild(lb); return lb;
    }
    w.renderLoops = function () {
      ltBox.innerHTML = ""; var n = w.P.loops;
      for (var i = 0; i < n; i++) (function (i) {
        var row = el("div", "amb-ltr"), si = document.createElement("select"), so = document.createElement("select");
        row.appendChild(el("span", "amb-ltn", "Loop " + (i + 1)));
        INSTS.forEach(function (o) { var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; si.appendChild(op); }); si.value = w.P.loopInst[i] || "same";
        [-2, -1, 0, 1, 2].forEach(function (o) { var op = document.createElement("option"); op.value = o; op.textContent = o === 0 ? "same octave" : (o > 0 ? "+" : "") + o + " oct"; so.appendChild(op); }); so.value = w.P.loopOct[i] || 0;
        si.setAttribute("aria-label", "Loop " + (i + 1) + " instrument"); so.setAttribute("aria-label", "Loop " + (i + 1) + " octave");
        si.onchange = function () { w.P.loopInst[i] = si.value; if (run) run.inst(); }; so.onchange = function () { w.P.loopOct[i] = +so.value; };
        var lv = slider(row, "Loop " + (i + 1) + " volume", 0, 200, Math.round(loopLvl(i) * 100), function (x) { return x + "%"; }, function (x) { w.P.loopLvl[i] = x / 100; if (run) run.push("lg" + i); });
        lv.className += " amb-lvl"; row.appendChild(si); row.appendChild(so); ltBox.appendChild(row);
      })(i);
    };
    // the cell (ambient-cell.js) and the sends (ambient-route.js)
    var cellBox = el("details", "amb-nb amb-cell"), routeBox = el("details", "amb-nb amb-route"); cellBox.open = routeBox.open = true; cellBox.appendChild(el("summary", "", "Cell: a very short melody, varied by chance")); routeBox.appendChild(el("summary", "", "Routing: where each sound goes"));
    if (window.AmbientCell) { w.body.appendChild(cellBox); AmbientCell.controls(w, cellBox, INSTS); }
    if (window.AmbientRoute) { w.body.appendChild(routeBox); }
    var techB = window.AmbientTech ? AmbientTech.controls(w, INSTS) : {}, TK_ = window.AmbientTech ? AmbientTech.DEF : {};   // tape delay, wear, long piece, ratios
    var sdBox = el("div", "sk-ctls"), SDK = []; sdBox.hidden = true; sdBox.style.display = "none"; w.body.appendChild(sdBox);   // the routing table has its own sliders for these
    function sd(k, label) { SDK.push(k); w.num(k, { label: label, min: 0, max: 1.5, step: .01, value: 1, fmt: fmtPct }, sdBox); }
    if (window.AmbientRoute) { AmbientRoute.SRC.forEach(function (s) { AmbientRoute.DST.forEach(function (d) { if (d[0] !== "F" || w.c.shim) sd("sd" + s[0] + d[0], s[1] + " to " + d[1]); }); }); sd("sdEchoR", "Tape echo to Reverb"); if (w.c.shim) sd("sdFancyR", "Fancy delay to Reverb"); }
    w.sendKeys = SDK;
    w.setLoop = function (i, inst, oct) { w.P.loopInst[i] = inst; if (oct != null) w.P.loopOct[i] = oct; w.renderLoops(); if (run) run.inst(); };
    // ---- the drone's own voices: a pitch, a detune in cents and a level each (they act at once, also while Changes = Cued)
    var dn = el("details", "amb-nb amb-dn"); dn.open = true; dn.appendChild(el("summary", "", "Drone voices: the pitch, detune and level of each")); w.body.appendChild(dn);
    var dnBtn = el("div", "sk-presets"), dnBox = el("div", "amb-ltb"), dnC = el("div", "sk-ctls"); [dnBtn, dnBox, dnC].forEach(function (x) { dn.appendChild(x); });
    var NN = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"], IV = ["root", "♭2", "2", "♭3", "3", "4", "♯4", "5", "♭6", "6", "♭7", "7"];
    function rootNow() { return 41 + ((+w.P.key - 5 + 12) % 12); }
    function maxV() { return w.layers ? w.layers.room(1) : MAXV; }   // the drone's layers share the twelve voices
    function fitV(a) { return w.layers ? AmbientLayers.loudest(a, maxV(), function (x) { return x[2]; }) : a.slice(0, MAXV); }
    function changed() { if (run && !w.inMorph) run.voices(); if (w.onNotes) w.onNotes(); }
    function dupe(v, ct) { if (w.P.voices.length >= maxV()) return; w.P.voices.splice(w.P.voices.indexOf(v) + 1, 0, { st: v.st, ct: Math.max(-100, Math.min(100, v.ct + ct)), lvl: v.lvl, r: v.r, h: v.h }); w.renderVoices(); changed(); }
    var paintedRoot = null; w.rootNow = rootNow; w.voicesChanged = changed;
    w.renderVoices = function () {
      dnBox.innerHTML = ""; var root = paintedRoot = rootNow(), full = w.P.voices.length >= maxV();
      w.P.voices.forEach(function (v, i) {
        var row = el("div", "amb-ltr"), s = document.createElement("select"), nm = "Drone voice " + (i + 1); row.appendChild(el("span", "amb-ltn", "Voice " + (i + 1)));
        for (var st = 36; st >= -24; st--) { var op = document.createElement("option"), m = root + st; op.value = st; op.textContent = NN[m % 12] + (Math.floor(m / 12) - 1) + " (" + IV[(st + 24) % 12] + ")"; s.appendChild(op); }
        s.value = v.st; s.setAttribute("aria-label", nm + " pitch"); s.onchange = function () { v.st = +s.value; if (v.r) { delete v.r; w.renderVoices(); } changed(); }; row.appendChild(s);
        slider(row, nm + " detune in cents", -100, 100, v.ct, function (x) { return (x > 0 ? "+" : "") + x + " cents"; }, function (x) { v.ct = x; changed(); });
        slider(row, nm + " level", 0, 100, Math.round(v.lvl * 100), function (x) { return x + "%"; }, function (x) { v.lvl = x / 100; changed(); });
        if (w.c.jiHz) AmbientTech.voiceRow(w, row, v, i, changed);
        var cp = button(row, "＋ copy", function () { dupe(v, v.ct > 92 ? -8 : 8); }), rm = button(row, "✕", function () { w.P.voices.splice(i, 1); w.renderVoices(); changed(); });
        cp.disabled = full; rm.setAttribute("aria-label", "Remove drone voice " + (i + 1)); dnBox.appendChild(row);
      });
      addB.disabled = detB.disabled = full; if (w.layers && w.layers.boxes) w.layers.draw();
    };
    w.setVoices = function (a) { w.P.voices = mkVoices(fitV(a)); w.renderVoices(); changed(); };
    w.stockVoices = function () { w.setVoices(VOICINGS[w.P.dtype] || VOICINGS.saw); };
    w.restock = function () { if (w.inMorph || (run && w.P.cue === "cued")) return; if (Object.keys(VOICINGS).some(function (o) { return o !== "quartal" && o !== w.P.dtype && sameVoices(w.P.voices, VOICINGS[o]); })) { w.P.voices = mkVoices(fitV(VOICINGS[w.P.dtype])); w.renderVoices(); } };   // untouched voices follow the drone type
    dnBtn.appendChild(el("span", "sk-cl", "Set to"));
    button(dnBtn, "Fifths", function () { w.stockVoices(); }); button(dnBtn, "Quartal (stacked fourths)", function () { w.setVoices(VOICINGS.quartal); });
    var addB = button(dnBtn, "＋ Voice", function () { if (w.P.voices.length < maxV()) { w.P.voices.push({ st: 0, ct: 0, lvl: .25 }); w.renderVoices(); changed(); } }, "btn-outline-primary"),
      detB = button(dnBtn, "＋ Detuned copy of every voice", function () { w.P.voices.slice().forEach(function (v) { dupe(v, v.ct > 92 ? -8 : 8); }); }, "btn-outline-primary");
    var dKnobs = {}; function dNum(k, o, box) { dKnobs[k] = Object.assign({}, o); w.num(k, o, box); }   // the added layers (ambient-layers.js) have the same knobs
    dNum("ddet", { label: "Spread inside each voice", min: 0, max: 5, step: .05, value: 1, fmt: function (v) { return v < .03 ? "none (no beating)" : "x" + v.toFixed(2); } }, dnC);
    if (window.AmbientTech) { w.P.voices = []; AmbientTech.drone(w, dn, changed); }
    // the drone's wave (pictured by ambient-wave.js). The starting values are the sound as it always was
    var wvB = el("div", "amb-wave"), wvC = el("div", "sk-ctls"); wvB.appendChild(wvC); dn.appendChild(wvB);
    dNum("wtPos", { label: "Scan position", min: 0, max: 3, step: .01, value: 1.5, fmt: function (v) { return DR && DR.T[w.P.dtype] ? DR.T[w.P.dtype].pos[1](v) : ["sine", "triangle", "pulse", "hollow"][Math.round(v)] + " " + v.toFixed(2); } }, wvC);
    dNum("wtMove", { label: "Scan movement", min: 0, max: 1, step: .01, value: 1, fmt: function (v) { return DR && DR.T[w.P.dtype] ? DR.T[w.P.dtype].move[1](v) : v < .01 ? "still" : Math.round(v * 100) + "%"; } }, wvC);
    if (DR) { var dKind = function () { return w.P.dtype; }, dOld = { pos: ["Scan position", dKnobs.wtPos.fmt], move: ["Scan movement", dKnobs.wtMove.fmt] };   // two knobs change their meaning with the kind
      dNum("wtAge", DR.AGE, wvC); DR.labels(dKind, { pos: w.c.wtPos, move: w.c.wtMove, age: w.c.wtAge }, dOld); }
    dNum("wtHarm", { label: "Harmonics kept", min: 1, max: 48, log: true, value: 48, fmt: function (v) { return v > 47 ? "all" : "to about " + Math.round(v); } }, wvC);
    dNum("wtCut", { label: "Drone filter", min: .1, max: 8, log: true, value: 3, fmt: function (v) { return "x" + v.toFixed(2); } }, wvC);
    w.P.voices = mkVoices(VOICINGS[w.P.dtype]); w.renderVoices();
    w.c.key.el.addEventListener("change", function () { w.renderVoices(); });
    var dv = el("details", "amb-nb"); dv.appendChild(el("summary", "", "Drone voice: a drone-like note with its own envelope, for loops set to it")); w.body.appendChild(dv);
    var dvc = el("div", "sk-ctls"); dv.appendChild(dvc);
    w.pick("dvWave", "Wave", [["saw", "Detuned saws"], ["pad", "Wavetable (scanned)"]], "pad", dvc);
    w.num("dvA", { label: "Attack", min: .05, max: 20, log: true, value: 3, fmt: fmtS }, dvc);
    w.num("dvH", { label: "Hold", min: 0, max: 30, step: .1, value: 4, fmt: fmtS }, dvc);
    w.num("dvR", { label: "Release", min: .3, max: 40, log: true, value: 8, fmt: fmtS }, dvc);
    w.num("dvCut", { label: "Filter", min: 150, max: 8000, log: true, value: 1200, fmt: fmtHz }, dvc);
    w.num("dvLvl", { label: "Level", min: 0, max: 2, step: .01, value: 1, fmt: fmtPct }, dvc);
    // the LFOs (ambient-mod.js): w.P.routes = [{ l, k, d }]; the targets are listed once every control exists (modTargets below)
    w.P.routes = [{ l: 0, k: "cutoff", d: .5 }, { l: 1, k: "scan", d: .6 }];
    var lf = el("details", "amb-nb amb-lfo"); lf.appendChild(el("summary", "", "LFOs: eight slow movements, each on as many settings as you like")); w.body.appendChild(lf);
    energyPanel(w);
    // the noise bed's own controls (same 10-band EQ as the Noise widget)
    var nb = el("details", "amb-nb"), sum = el("summary", "", "Noise bed: colour, swell and the 10-band EQ"); nb.appendChild(sum); w.body.appendChild(nb);
    var nctl = el("div", "sk-ctls"); nb.appendChild(nctl);
    w.pick("color", "Noise", (window.AmbientNature ? AmbientNature.OPTS : [["white", "White"], ["pink", "Pink"], ["brown", "Brown"]]), "pink", nctl, function (v) { if (run && !w.inMorph && run.bed.recolor) run.bed.recolor(v); });
    w.num("swell", { label: "Swell", min: 0, max: 1, step: .01, value: .3, fmt: fmtPct }, nctl);
    w.num("rate", { label: "Swell speed", min: .02, max: .5, step: .01, value: .07, fmt: function (v) { return "one every " + fmtS(1 / v); } }, nctl);
    eqPanel(w, nb, function (i, v) { if (run && run.bed.eq && !(eng && eng.mod["eq" + i])) run.bed.eq.set(i, v); });
    if (window.AmbientLayers) { AmbientLayers.attach(w, { VOICINGS: VOICINGS, mkVoices: mkVoices, NOISE: NOISE_PRESETS, NN: NN, IV: IV, slider: slider, fmtS: fmtS, knobs: dKnobs, logs: { harm: [1, 48], cut: [.1, 8] }, wave: wvB }); w.layers.controls(nb, dn); }
    w.P.level = 1;
    var TG = [], TK = {}, eng = null, modCost = null, pushed = {};
    function target(g, k, label, span, o) { var t = Object.assign({ g: g, k: k, label: label, span: span }, o || {}); TG.push(t); TK[k] = t; }
    function fromCtl(g, ks) { ks.forEach(function (k) { var c = w.c[k], R = { shimT: [600, 12000], bright: [600, 18000], taTone: [400, 12000], dvA: [.05, 20], dvR: [.3, 40], dvCut: [150, 8000] }[k], lo = R ? R[0] : +c.input.min, hi = R ? R[1] : +c.input.max;
      target(g, k, (g === "Struck bell" || g === "Wind chimes" || g === "Cymbal swells" || g === "Drone voice" ? g + ": " : "") + c.el.querySelector(".sk-cl").textContent, R ? Math.log2(hi / lo) / 2 : (hi - lo) / 2, { lo: lo, hi: hi, log: !!R }); }); }
    target("Drone and filters", "cutoff", "Drone filters", 2.5, { virt: 1 }); target("Drone and filters", "scan", "Wavetable scan", 1.5, { virt: 1 }); target("Drone and filters", "pan", "Drone-voice pan", 1, { virt: 1 });
    if (w.c.wtAge) { fromCtl("Drone and filters", ["wtAge"]); TK.wtAge.hide = function () { return w.P.dtype !== "bell"; }; }   // the held bell's moment
    fromCtl("Levels and effects", ["drone", "noise", "verb", "echo", "fb", "drive", "bright", "swell", "rate"]);
    if (w.layers) ["noise2", "noise3", "noise4", "drone2", "drone3"].forEach(function (k) { fromCtl("Levels and effects", [k]); TK[k].hide = function () { return w.layers.absent(k); }; });
    if (w.c.shim) fromCtl("Levels and effects", ["shim", "shimT", "f2mix", "f2time", "f2fb"]);
    if (w.c.cell) fromCtl("Cell", ["cell", "cellTempo", "cellGap", "cellLeg", "cellProb", "cellVel", "cellRubA", "cellTmpA", "cellLock"].concat(AmbientCell.CH));
    fromCtl("Struck bell", ["sbLvl", "sbEvery", "sbHard"]); fromCtl("Wind chimes", ["chimes", "chHard", "chRing", "chLevel", "chWidth"]); fromCtl("Cymbal swells", ["cymbals", "cyLevel", "cyRev", "cySpeed", "cyVary", "cyWidth"]); fromCtl("Drone voice", ["dvA", "dvH", "dvR", "dvCut", "dvLvl"]);
    if (w.c.taMix) { fromCtl("Tape delay and long piece", ["taMix", "taTime", "taFb", "taTone", "jumpLvl"]); fromCtl("Drone and filters", ["jiHz"]); TK.taMix.label = "Tape delay level"; TK.taTime.label = "Tape delay: time"; TK.taFb.label = "Tape delay: feedback"; TK.taTone.label = "Tape delay: tone"; }
    if (!SHOW) TG.forEach(function (t) { if (t.g === "Cymbal swells") t.hide = function () { return true; }; });
    ["cellTrn", "cellOctP", "cellOctN"].forEach(function (k) { if (TK[k]) TK[k].label = "Cell: " + TK[k].label; });
    TK.chimes.label = "Wind chimes: how often"; TK.cymbals.label = "Cymbal swells: how often"; TK.rate.label = "Noise swell speed"; TK.swell.label = "Noise swell";
    [0, 1, 2, 3, 4, 5, 6, 7, 8].forEach(function (i) { target("Each loop", "lg" + i, "Loop " + (i + 1) + " level", 1, { virt: 1, base: 1, lo: 0, hi: 2 }); });
    [0, 1, 2, 3, 4, 5, 6, 7, 8].forEach(function (i) { target("Each loop", "lp" + i, "Loop " + (i + 1) + " pan", 1, { virt: 1, lo: -1, hi: 1 }); });
    // single notes: each drone voice (level, pitch, pan, filter), each pitch class in the loops, each note of a loop's own set (its level as it is struck)
    w.noteTargets = []; function nt(g, k, label, span, o) { target(g, k, label, span, Object.assign({ virt: 1 }, o)); w.noteTargets.push(k); }
    for (var ni = 0; ni < MAXV; ni++) (function (i) { var hide = function () { return i >= w.P.voices.length; };
      nt("Drone notes", "dn" + i, "level", .5, { lo: 0, hi: 1, hide: hide, voice: i }); nt("Drone notes", "dc" + i, "pitch (cents)", 100, { lo: -300, hi: 300, hide: hide, voice: i });
      nt("Drone notes", "dp" + i, "pan", 1, { lo: -1, hi: 1, hide: hide, voice: i }); nt("Drone notes", "df" + i, "filter", 2.5, { hide: hide, voice: i }); })(ni);
    for (ni = 0; ni < 12; ni++) nt("Loop notes by name", "pc" + ni, "Every " + NN[ni] + " in the loops", .5, { base: 1, lo: 0, hi: 1.5 });
    for (ni = 0; ni < 9; ni++) for (var nj = 0; nj < 12; nj++) (function (i, j) { nt("Notes of each loop's own set", "ln" + i + "_" + j, "note " + (j + 1), .75, { lo: 0, hi: 1.5, loop: i, note: j, hide: function () { return i >= w.P.loops || !(w.P.loopSet[i] && j < w.P.loopSet[i].length); } }); })(ni, nj);
    w.relabel = function () { TG.forEach(function (t) {
      if (t.voice != null) { var v = w.P.voices[t.voice], m = v && rootNow() + v.st; if (!t.kind) t.kind = t.label; t.label = "Drone " + (t.voice + 1) + (v ? " (" + NN[m % 12] + (Math.floor(m / 12) - 1) + ")" : "") + " " + t.kind; }
      if (t.loop != null) { var a = w.P.loopSet[t.loop], x = a && a[t.note]; t.label = "Loop " + (t.loop + 1) + " note " + (t.note + 1) + (x != null ? " (" + NN[(loopRoot() + x + 48) % 12] + (Math.floor((loopRoot() + x) / 12) - 1) + ")" : "") + " level"; } }); };
    BANDS.forEach(function (f, i) { target("Noise EQ", "eq" + i, "EQ " + bandName(f) + " Hz", 18, { virt: 1, eq: i, lo: -18, hi: 18 }); });
    [0, 1, 2, 3, 4, 5, 6, 7].forEach(function (i) { target("The LFOs themselves", "spd" + i, "Speed of LFO " + (i + 1), 2, { virt: 1 }); });
    function modCfg() { var L = []; for (var i = 0; i < 8; i++) L.push({ s: w.P["l" + i + "s"], r: w.P["l" + i + "r"], p: w.P["l" + i + "p"], uni: w.P["l" + i + "u"] === "up" }); return { lfos: L, routes: w.P.routes, amt: w.P.lfoAmt }; }
    function base(t) { if (/^lg\d/.test(t.k)) return loopLvl(+t.k.slice(2)); if (/^dn/.test(t.k)) { var dv0 = w.P.voices[t.voice]; return dv0 ? dv0.lvl : 0; } if (t.loop != null) { var lv0 = w.P.loopVel[t.loop], x0 = lv0 && lv0[t.note]; return x0 != null ? x0 : 1; } return t.eq != null ? w.P.eq[t.eq] : t.virt ? t.base || 0 : w.P[t.k]; }
    // a setting's value right now: its control plus whatever the LFOs add, kept inside the control's range
    function V(k) { var t = TK[k], b = base(t), m = eng && eng.mod[k]; if (!m) return b; var v = t.log ? b * Math.pow(2, m * t.span) : b + m * t.span; return t.lo == null ? v : Math.max(t.lo, Math.min(t.hi, v)); }
    w.modValue = V; w.modTargets = TG;
    AmbientMod.panel(w, lf, { targets: TG, cfg: modCfg, live: function () { return run ? eng : null; }, cost: function () { return run ? modCost : null; },
      limits: function (k) { var t = TK[k]; if (t.lo == null) return []; var b = base(t); return (t.log ? [Math.log2(t.hi / b), Math.log2(t.lo / b)] : [t.hi - b, t.lo - b]).map(function (x) { return x / t.span; }); } });
    w.relabel();
    var ring = el("canvas", "sk-plot amb-rings"); ring.setAttribute("aria-label", "The tape loops: each ring is one loop, a dot is a note, the hand is the playhead"); w.body.appendChild(ring);
    w.view = K.viewer(w.body, { ms: 20, overlay: curveOverlay(w) });
    w.preset = function (p) {
      if (p.zero) { w.loadSettings(w.zeroSettings()); w.zeroed = true; return; }
      if (p.saved) { if (window.AMB_DEFAULT && w.loadSettings) w.loadSettings(AMB_DEFAULT.v); return; }
      if (w.layers) w.layers.clear(); if (w.c.energy) w.c.energy.set(0);
      ["pace", "fb", "drive", "bright", "cymbals", "sbEvery", "shim", "f2", "wtPos", "wtMove", "wtAge", "wtHarm", "wtCut"].forEach(function (k) { if (!(k in p.set) && w.c[k]) w.c[k].set({ wtPos: 1.5, wtMove: 1, wtAge: 2, wtHarm: 48, wtCut: 3, shim: 0, f2: "off", pace: 1, fb: .4, drive: 0, bright: 18000, cymbals: 0, sbEvery: 0 }[k]); });
      SDK.forEach(function (k) { w.c[k].set(1); }); w.c.loopsLvl.set(1); w.c.room.set(.5); if (w.c.cell) w.c.cell.set(0); if (w.renew) w.renew();
      Object.keys(TK_).forEach(function (k) { if (w.c[k] && !(k in p.set)) w.c[k].set(TK_[k]); });
      for (var k in p.set) if (w.c[k]) w.c[k].set(p.set[k]);
      if (w.zeroed) { w.zeroed = false; w.P.loopLvl = []; w.c.ddet.set(1); ["f2mix"].forEach(function (k) { if (!(k in p.set)) w.c[k].set(w.startSettings[k]); }); w.P.routes = []; Object.keys(w.startSettings).forEach(function (k) { var m = /^lfo:(\d)>(\w+)$/.exec(k); if (m) w.P.routes.push({ l: m[1] - 1, k: m[2], d: w.startSettings[k] }); }); w.renderRoutes(); w.renderLoops(); for (var q = 0; q < 9; q++) w.pushLoop(q); }
      w.P.loopSet = []; w.P.loopOrd = []; w.P.loopVel = []; if (p.voices) w.setVoices(p.voices); else w.stockVoices();
      if (p.color) w.c.color.set(p.color); w.c.swell.set(p.swell != null ? p.swell : .3); if (p.eq) w.setEq(p.eq);
      if (w.energy) w.energy.resetFrom(); if (run) run.rebuild();
    };
    // Zero: every level down and every setting neutral. Raise Drone and it is one sine on the key note; raise loop 1's fader and it is one loop
    w.zeroSettings = function () {
      var v = {}, keep = /^(stopMode|stopT|trans|voice:|cell:|lfo:|en:\w+:from)/; Object.keys(w.startSettings).forEach(function (k) { if (!keep.test(k)) v[k] = w.startSettings[k]; });
      ["drone", "noise", "verb", "room", "echo", "fb", "chimes", "cymbals", "sbEvery", "drive", "shim", "f2mix", "cell", "ddet", "wtPos", "wtMove", "swell", "energy", "spread"].forEach(function (k) { v[k] = 0; });
      v.fb = Math.max(0, +w.c.fb.input.min || 0); v.key = "0"; v.mode = "major"; v.dtype = "pad"; v.loops = 1; v.density = 1; v.pace = 1; v.bright = 18000; v.f2 = "off"; v.wtCut = 1; v["voice:1:st"] = 0; v["voice:1:ct"] = 0; v["voice:1:lvl"] = .5;
      for (var i = 0; i < 10; i++) v["eq:" + i] = 0; for (i = 1; i < 10; i++) v["loop:" + i + ":lvl"] = 0;
      Object.keys(v).forEach(function (k) { var m = /^en:(\w+):on$/.exec(k); if (m) v["en:" + m[1] + ":from"] = v[m[1]]; }); return v; };
    w.presetList = AMB_PRESETS;
    takeUI(w, function () { return run; }); w.renderLoops();
    w.pushLoop = function (i) { if (run) run.push("lg" + i); };
    w.rebuildNow = function () { if (run) { run.recolor(); run.retune(); run.inst(); } }; w.isPlaying = function () { return !!run && !run.stopping; }; w.names = { NOISE: NOISE_PRESETS, KEYS: KEYS, VOICINGS: VOICINGS, INSTS: INSTS };
    w.scalePcs = function () { var o = []; MODES[w.P.mode].forEach(function (x) { if (o.indexOf(x % 12) < 0) o.push(x % 12); }); return o.sort(function (a, b) { return a - b; }); };
    w.scaleNotes = scaleNotes; w.loopRoot = loopRoot; w.run = function () { return run; };
    w.setLoopNotes = function (i, set, ord, vel) { if (vel) w.P.loopVel[i] = vel; if (set !== undefined) w.P.loopSet[i] = set && set.length ? set.slice(0, 32) : null; if (ord) w.P.loopOrd[i] = ord; if (run && !w.inMorph) run.repitch(); if (w.onNotes) w.onNotes(); };
    w.droneFrames = function () { var fr = SK.wtFrames(); return [0, 1, 4, 6].map(function (i) { return fr[Math.min(i, fr.length - 1)]; }); };
    w.harmGain = function (n, h) { return h > 47 ? 1 : 1 / (1 + Math.pow(n / h, 4)); };
    if (window.AmbientPanels) AmbientPanels.attach(w, pr); 
    var relT = 0; w.onNotes = function () { w.relabel(); if (w.drawNotes) w.drawNotes(); clearTimeout(relT); relT = setTimeout(function () { if (!lf.contains(document.activeElement) && !w.inMorph) w.renderRoutes(); }, 300); };
    setTimeout(function () { w.onNotes(); }, 0);
    // ---- cued changes: with Changes = Cued, moving a control while it plays only marks it (the slider shows the new value, the
    // sound keeps the old); Go glides every cued setting there over the Transition time. Keys that rebuild the loops or swap
    // sounds (scale, key, instrument, drone type, loop count / lengths / notes / speed) change at the start of the glide.
    // Not cued: the noise EQ bands and colour, and the chime and cymbal checkboxes (they act at once).
    var live = {}, cued = {}, gliding = false, glideT = 0, STEP = ["key", "mode", "inst", "dtype", "loops", "spread", "density", "pace", "decay"];
    var cueBox = el("div", "amb-cue"); w.body.insertBefore(cueBox, w.ctls);
    w.pick("cue", "Changes", [["now", "Immediate"], ["cued", "Cued (press Go)"]], "now", cueBox, function (v) { if (v === "now") w.go(); });
    w.num("trans", { label: "Transition", min: 0, max: 120, step: .5, value: 8, fmt: fmtS }, cueBox);
    var stopBox = el("div", "amb-cue"); w.body.insertBefore(stopBox, w.ctls);
    w.pick("stopMode", "Stop", [["hard", "Hard stop"], ["fade", "Gradual stop"], ["ring", "Stop and ring"]], "hard", stopBox);
    w.num("stopT", { label: "Wind-down", min: 1, max: 180, log: true, value: 20, fmt: fmtS }, stopBox);
    var hardStop = w.stop;
    // Hard stop: everything at once. Gradual: everything winds down to silence over Wind-down, then the reverb and the rings run out
    // before it really stops. Stop and ring: no new sounds at once (the drone and noise fade in 2 s), the rings and the reverb play out.
    // Pressing ■ again while it winds down stops it at once.
    w.stop = function (force) { if (force === true || !run || run.stopping || w.P.stopMode === "hard") return hardStop.call(w); run.windDown(w.P.stopMode, w.P.stopT); };
    w.hardStop = function () { return hardStop.call(w); };
    var goB = button(cueBox, "Go", function () { w.go(); }, "btn-primary amb-go"), cancelB = button(cueBox, "Cancel", function () { w.cancelCue(); }, "btn-outline-secondary"), cueN = el("span", "amb-cue-n", ""); cueBox.appendChild(cueN);
    function label(k) { var c = w.c[k], l = c && c.el && c.el.querySelector(".sk-cl"); return l ? l.textContent : k; }
    function showCue() { var ks = Object.keys(cued), n = ks.length; cueN.textContent = gliding ? "moving…" : n ? n + (n === 1 ? " change" : " changes") + " cued: " + ks.map(label).join(", ") : ""; goB.disabled = !n; cancelB.disabled = !n; }
    showCue();
    w.cutGlide = function () { clearInterval(glideT); gliding = false; showCue(); };
    w.cued = function () { return Object.assign({}, cued); };
    w.gliding = function () { return gliding; };
    w.go = function () {
      var ks = Object.keys(cued); if (!ks.length) return; var T = w.P.trans, from = {}, to = cued; cued = {};
      ks.forEach(function (k) { from[k] = live[k]; if (STEP.indexOf(k) >= 0 || typeof to[k] !== "number") { w.P[k] = live[k] = to[k]; realApply(k, to[k]); stepKey(k); } });
      var nums = ks.filter(function (k) { return STEP.indexOf(k) < 0 && typeof to[k] === "number"; });
      if (!nums.length || T <= 0) { nums.forEach(function (k) { w.P[k] = live[k] = to[k]; realApply(k, to[k]); }); showCue(); return; }
      var t0 = performance.now(); gliding = true; showCue(); clearInterval(glideT);
      glideT = setInterval(function () {
        var f = Math.min(1, (performance.now() - t0) / (T * 1000)), e = f * f * (3 - 2 * f);   // ease in and out
        nums.forEach(function (k) { var a = from[k], b = to[k], v = k === "bright" ? a * Math.pow(b / a, e) : a + (b - a) * e; w.P[k] = live[k] = v; realApply(k, v); });
        if (f >= 1) { clearInterval(glideT); gliding = false; showCue(); }
      }, 100);
    };
    w.cancelCue = function () { var ks = Object.keys(cued); cued = {}; ks.forEach(function (k) { var c = w.c[k]; if (c && c.set) c.set(live[k]); w.P[k] = live[k]; }); showCue(); };
    function stepKey(k) { if (k === "dtype") w.restock(); if (k === "key") w.renderVoices(); if (!run || (w.layers && w.layers.re.test(k))) return; if (k === "key" || k === "mode" || k === "dtype") run.retune(); else if (k === "inst") run.inst(); else run.rebuildSoon(); }
    w.apply = function (k, v) {
      if (k === "cue" || k === "trans" || k === "stopMode" || k === "stopT" || /^(l\d[srpu]|lfoAmt|dv\w+|oct|btype)$/.test(k)) return;
      if (w.P.cue === "cued" && run && !w.inMorph && !gliding && k in live) { cued[k] = v; w.P[k] = live[k]; showCue(); return; }
      live[k] = v; realApply(k, v);
    };
    var realApply = function (k, v) {
      if (!run) return; if (w.take && w.take.on) w.take.change(k, v); var t = SK.ac().currentTime;
      run.push(k); if (k === "wtHarm") run.harm(); if (k === "cellInst") run.inst(); if (k === "ddet") { if (w.inMorph) run.detune(); else run.voices(); } if (k === "decay" && !w.inMorph) run.rev.set({ decay: v });
    };
    function loopRoot() { return 53 + ((+w.P.key - 5 + 12) % 12); }
    w.c.mode.el.addEventListener("change", function () { if (w.onNotes) w.onNotes(); });
    function scaleNotes() {   // the notes the loops choose from: two octaves of the scale from the key's F3–E4 octave up
      var root = loopRoot(), m = MODES[w.P.mode], out = [];
      for (var o = 0; o < 3; o++) m.forEach(function (s) { out.push(root + 12 * o + s); });
      return out.filter(function (x) { return x <= root + 26; });
    }
    function rnd(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
    // Each loop: a length in seconds and the notes at their times on it. Lengths 17–32 s, spread apart by "Loop lengths"
    // (the Music for Airports 2/1 loops were long and unequal for the same reason: they drift in and out of phase).
    function makeLoops() {
      var notes = scaleNotes(), R = rnd(+w.P.key * 31 + w.P.mode.length * 7 + 1), L = [], base = 19;
      for (var i = 0; i < w.P.loops; i++) {
        var len = (base + w.P.spread * (i * 2.37 + R() * 1.9) * (i % 2 ? 1.3 : 1)) / (w.P.pace || 1), n = Math.max(1, Math.round(w.P.density * (1 + R() * 1.6))), ev = [];
        var own = w.P.loopSet[i], pool = own && own.length ? own.map(function (x) { return loopRoot() + x; }) : notes;   // a loop's own pitch set, else the scale
        for (var j = 0; j < n; j++) ev.push({ at: (j + R() * .6) * len / n, r: R(), q: 0, m: 0, v: .45 + R() * .35 });
        ev.forEach(function (e) { e.q = Math.floor(e.r * pool.length); e.m = pool[e.q]; });
        L.push({ len: len, ev: ev, ord: w.P.loopOrd[i] === "written" && own && own.length ? pool : null });
      }
      return L;
    }
    w.onStart = function (c, out) {
      live = {}; Object.keys(w.P).forEach(function (k) { if (typeof w.P[k] !== "object") live[k] = w.P[k]; }); cued = {}; setTimeout(showCue, 0);
      var bus = c.createGain(), dry = c.createGain(), wet = c.createGain(), echoG = c.createGain(), droneG = c.createGain(), noiseG = c.createGain(), comp = c.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = .05; comp.release.value = .5; 
      // energy's parts: drive (tanh, harder as it rises, level kept roughly even), a master low-pass (Brightness) and a limiter, so
      // high feedback and drive can pile up without running away
      // four copies of the mix, each through its own Drive: straight out, reverb, tape echo, fancy delay. With every send at 100% they are the same.
      var mix4 = ["D", "R", "E", "F"].map(function () { var m = { src: c.createGain(), drv: c.createWaveShaper(), dmk: c.createGain() }; m.src.connect(m.drv); m.drv.connect(m.dmk); return m; }), mlp = c.createBiquadFilter(), lim = c.createDynamicsCompressor();
      mlp.type = "lowpass"; mlp.Q.value = -3; mlp.frequency.value = w.P.bright; lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .003; lim.release.value = .25;
      var spk = window.Speakers ? Speakers.fit(c) : null; comp.connect(mlp); if (spk) { mlp.connect(spk.input); spk.output.connect(lim); } else mlp.connect(lim); lim.connect(out);   // fitted to the listener's speakers (speakers.js)
      var drvNow = -1; function setDrive(v) { if (Math.abs(v - drvNow) < .004 && v) return; drvNow = v; var k = 1 + v * 14, n = 2049, a = new Float32Array(n); for (var i = 0; i < n; i++) { var x = i / (n - 1) * 2 - 1; a[i] = v < .01 ? x : Math.tanh(k * x) / Math.tanh(k); } mix4.forEach(function (m) { m.drv.curve = a; if (m.drv.oversample !== "4x") m.drv.oversample = "4x"; m.dmk.gain.setTargetAtTime(1 / (1 + v * 2.2), c.currentTime, .1); }); }
      var notesB = c.createGain(), chimeB = c.createGain(), cymB = c.createGain(), bellB = c.createGain(), cellB = c.createGain(), sends = {}, hubs = {};
      notesB.gain.value = w.P.loopsLvl; cellB.gain.value = w.c.cell ? w.P.cell : 0;
      function hub(n, id) { var h = c.createGain(); hubs[id] = h; n.connect(h); mix4.forEach(function (m, i) { var g = c.createGain(), k = "sd" + id + "DREF"[i]; g.gain.value = w.c[k] ? w.P[k] : 1; h.connect(g); g.connect(m.src); sends[k] = g; }); }
      hub(notesB, "Loops"); hub(chimeB, "Chimes"); hub(cymB, "Cym"); hub(bellB, "Bell"); var cellOut = c.createGain(); cellB.connect(cellOut); hub(cellOut, "Cell");   // the Cell panel’s cell and the cell board together
      var roomF = c.createBiquadFilter(); roomF.type = "peaking"; roomF.Q.value = .5;
      function pushRoom(now) { var up = Math.min(1, (w.layers ? w.layers.droneUp(V) : V("drone")) / .25); (now ? function (p, v) { p.value = v; } : to)(roomF.gain, -12 * w.P.room * up, .3); (now ? function (p, v) { p.value = v; } : to)(roomF.frequency, mtof(41 + ((+w.P.key - 5 + 12) % 12)) * 4, .3); }
      var gate1 = { noise: c.createGain(), drone: c.createGain() }, droneSum = c.createGain(); if (w.layers) ["noise", "drone"].forEach(function (k) { gate1[k].gain.value = w.layers.gate(k, 1); });   // gate1 = mute / solo of layer 1
      noiseG.connect(gate1.noise); gate1.noise.connect(roomF); droneG.connect(gate1.drone); gate1.drone.connect(droneSum); hub(droneSum, "Drone"); hub(roomF, "Noise"); var jumpB = w.c.jumpLvl ? c.createGain() : null, tech = null; if (jumpB) { jumpB.gain.value = w.P.jumpLvl; hub(jumpB, "Jump"); }
      setDrive(w.P.drive);
      // a deck = one set of loops with its own buses. A transition fades the old deck out and a new one in, so two can sound at once;
      // the old one keeps its instruments and octaves (S). loopB = the current deck's buses.
      function mkDeck(up) {
        var x = XF(c), L = makeLoops(), z = function () { return 0; }; x.output.connect(notesB); if (up != null) x.up(up);
        return { x: x, loops: L, t0: c.currentTime + .3, next: L.map(z), cyc: L.map(z), n: L.map(z), S: null, B: mkBuses(x.input) };
      }
      function mkBuses(to) { return [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { var g = c.createGain(), p = c.createStereoPanner(); g.gain.value = loopLvl(i); g.channelCount = 2; g.channelCountMode = "explicit"; g.connect(p); p.connect(to); return { g: g, p: p }; }); }   // stereo in, so a centred panner changes nothing
      mix4[0].dmk.connect(bus);
      var rev = SK.fx("reverb", c, { decay: w.P.decay, pre: 40, damp: 5000, early: .2, size: 1 }), dP = { time: 1700, fb: w.P.fb, tone: 1800, wow: .5, pp: "1" }, dly = SK.fx("delay", c, dP), ehp = c.createBiquadFilter();
      ehp.type = "highpass"; ehp.frequency.value = 150;   // long, dark echoes (Frippertronics-like); the right line repeats later (2.3 s) so they blur rather than tick
      if (dly.n && dly.n.lines[1]) dly.n.lines[1].d.delayTime.value = 2.3;
      bus.connect(dry); dry.connect(comp); var revIn = c.createGain(), revSum = c.createGain(), revX = XF(c), oldRevs = []; mix4[1].dmk.connect(revIn); revIn.connect(rev.input); rev.output.connect(revX.input); revX.output.connect(revSum); revSum.connect(wet); wet.connect(comp); mix4[2].dmk.connect(ehp); ehp.connect(echoG); echoG.connect(dly.input); var dlyRev = c.createGain(), fdRev = c.createGain(); dlyRev.gain.value = w.c.sdEchoR ? w.P.sdEchoR : 1; fdRev.gain.value = w.c.sdFancyR ? w.P.sdFancyR : 1; dly.output.connect(dlyRev); dlyRev.connect(revIn); fdRev.connect(revIn); dly.output.connect(comp);
      dry.gain.value = 1 - w.P.verb * .6; wet.gain.value = w.P.verb * 1.4; echoG.gain.value = w.P.echo; droneG.gain.value = w.P.drone * .5; noiseG.gain.value = w.P.noise;
      function setFb(v) { dly.set({ fb: v }); } // the noise bed goes through Drive too (Energy turns it into grit)
      pushRoom(true); var bed = noiseBed(c, noiseG, w.P, AMB.trim), bank = null, dead = false, deck = mkDeck(), olds = [], loopB = deck.B, drone = [];
      // the drone: one sound per row of the Drone voices table (w.P.voices). Each is three detuned saws through a slowly opening and
      // closing low-pass, or the wavetable pad: four frames of the site's wavetable (Vital's idea: a wave that slowly turns into
      // another), cross-faded by the scheduler tick along a slow position that never quite repeats
      function organBank() { return loadBank(c).then(function (b) { return b.load(["hammond"]).then(function () { return b; }); }); }   // the band's organ, for that kind of drone
      var pad = false, kind = "saw", scanOff = 0, padWaves = null;
      function droneRoot() { return 41 + ((+w.P.key - 5 + 12) % 12); }
      function voiceHz(v) { return v.r || v.h ? AmbientTech.hz(droneRoot(), v, V("jiHz")) : mtof(droneRoot() + v.st + v.ct / 100); }
      function spread() { drone.forEach(function (d) { if (!d.v.h) return; d.hz = voiceHz(d.v); d.os.forEach(function (x) { to(x.o.frequency, d.hz, .06); }); }); }
      function voiceGain(v) { return v.lvl * (DR && DR.T[kind] ? .16 * AMB.drone.pad * DR.T[kind].g : pad ? .16 * AMB.drone.pad : .12 * AMB.drone.saw * AMB.spread(w.P.ddet)); }
      function dropVoice(d) { d.g.gain.setTargetAtTime(0, c.currentTime, d.fade); setTimeout(function () { d.stop(); }, d.fade * 4000); }
      function addVoice(v, j, tc) {
        var g = c.createGain(), lp = c.createBiquadFilter(), os = [], extra = [], d = { v: v, g: g, lp: lp, base: DR && DR.T[kind] ? DR.T[kind].base : pad ? 1400 : 500, fade: tc > 1 ? 1.5 : .3, os: os, hz: voiceHz(v), lvl: v.lvl };
        function osc(dt) { var o = c.createOscillator(); o.frequency.value = d.hz; o.detune.value = dt * w.P.ddet; os.push({ o: o, dt: dt }); return o; }
        lp.type = "lowpass"; lp.frequency.value = d.f0 = Math.max(30, Math.min(18000, d.base * w.P.wtCut));
        if (DR && DR.T[kind]) {
          lp.Q.value = .3; d.ph = j * 1.7; d.kind = kind; d.src = DR.make(c, kind, { hz: d.hz, j: j, ph: d.ph, keep: w.harmGain, bank: organBank, q: function (p) { return p === "ddet" ? w.P.ddet : p === "move" ? w.P.wtMove : p === "age" ? V("wtAge") : w.P.wtHarm; }, at: function () { return [drone.indexOf(d), drone.length]; } });
          d.os = os = d.src.os; d.src.out.connect(lp); d.src.tick(c.currentTime, d.pos = Math.max(0, Math.min(3, w.P.wtPos)));
        } else if (pad) {
          lp.Q.value = .3; d.ph = j * 1.7; d.gs = [];
          padWaves.forEach(function (wv, k) { var o = osc((k - 1.5) * 4 + j % 4), og = c.createGain(); o.setPeriodicWave(wv); og.gain.value = k ? 0 : AMB.frame[0]; o.connect(og); og.connect(lp); o.start(); d.gs.push(og); });
        } else {
          var lfo = c.createOscillator(), lg = c.createGain(); lp.Q.value = .5; lfo.frequency.value = .03 + j * .017; lg.gain.value = 350; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(); extra.push(lfo);
          [-9, 0, 8].forEach(function (dt) { var o = osc(dt); sawOsc(o); o.connect(lp); o.start(); });
        }
        g.gain.setValueAtTime(0, c.currentTime); g.gain.setTargetAtTime(voiceGain(v), c.currentTime, tc); lp.connect(g); d.mg = c.createGain(); d.pn = c.createStereoPanner(); d.mg.channelCount = 2; d.mg.channelCountMode = "explicit"; d.mc = 0; d.ml = 1; d.mp = 0; g.connect(d.mg); d.mg.connect(d.pn); d.pn.connect(droneG);
        d.stop = function () { if (d.gone) return; d.gone = true; os.map(function (x) { return x.o; }).concat(extra).forEach(function (o) { try { o.stop(); } catch (e) {} }); d.pn.disconnect(); };
        drone.push(d);
      }
      // the harmonics kept: a smooth slope down past harmonic h, not an edge (an edge rings)
      function mkWave(x) { var h = w.P.wtHarm, a = new Float32Array(x.length); for (var n = 1; n < a.length; n++) a[n] = x[n] * w.harmGain(n, h); return c.createPeriodicWave(new Float32Array(a.length), a); }
      var sawWave = null, harmWas = 48;
      function loadPad() { padWaves = w.droneFrames().map(function (f) { return mkWave(f[1]); }); }
      function sawOsc(o) { if (w.P.wtHarm > 47 || !SK.wtFrames) { if (o.type !== "sawtooth") o.type = "sawtooth"; } else o.setPeriodicWave(sawWave || (sawWave = mkWave(SK.wtFrames()[2][1]))); }
      function harm() { if (harmWas === w.P.wtHarm) return; harmWas = w.P.wtHarm; sawWave = null; padWaves = null; if (pad) loadPad(); drone.concat(dying).forEach(function (d) { if (d.src) { if (!d.gone) d.src.harm(); return; } d.os.forEach(function (x, k) { if (!d.gs) sawOsc(x.o); else { if (!padWaves) loadPad(); x.o.setPeriodicWave(padWaves[k]); } }); }); }
      var soloed = false; function solo(x) { if (x === soloed) return; soloed = x; [[notesB, "Loops"], [chimeB, "Chimes"], [cymB, "Cym"], [bellB, "Bell"], [roomF, "Noise"], [cellOut, "Cell"]].concat(jumpB ? [[jumpB, "Jump"]] : []).forEach(function (n) { if (x) n[0].disconnect(hubs[n[1]]); else n[0].connect(hubs[n[1]]); }); if (x) dly.output.disconnect(comp); else dly.output.connect(comp); wet.gain.setTargetAtTime(x ? 0 : V("verb") * 1.4, c.currentTime, .05); echoG.gain.setTargetAtTime(x ? 0 : V("echo"), c.currentTime, .05); dry.gain.setTargetAtTime(1 - (x ? 0 : V("verb") * .6), c.currentTime, .05); if (fx2) pushFx(); if (tech) tech.solo(); }
      function droneOn() {
        drone.forEach(dropVoice); drone = []; kind = w.P.dtype; pad = kind === "pad" && !!SK.wtFrames;
        if (pad && !padWaves) loadPad();
        w.P.voices.forEach(function (v, j) { addVoice(v, j, pad ? 3 : 2); });
      }
      // the table changed while it plays: glide the pitches and levels, fade in new voices, fade out removed ones
      function syncVoices() {
        var now = c.currentTime;
        drone = drone.filter(function (d) { if (w.P.voices.indexOf(d.v) >= 0) return true; dropVoice(d); return false; });
        w.P.voices.forEach(function (v, j) {
          var d = drone.filter(function (x) { return x.v === v; })[0]; if (!d) return addVoice(v, j, .5);
          d.hz = voiceHz(v); if (d.lvl !== v.lvl) { d.lvl = v.lvl; d.g.gain.setTargetAtTime(voiceGain(v), now, .15); }
          d.os.forEach(function (x) { x.o.frequency.setTargetAtTime(d.hz, now, .06); x.o.detune.setTargetAtTime(x.dt * w.P.ddet + d.mc, now, .06); });
        });
      }
      // a transition to other voices: a voice both have (same pitch, same kind) stays; the others fade, or slide to the nearest new pitch
      function morphVoices(T, slide) {
        var now = c.currentTime, was = kind, old = drone, tc = Math.max(.05, T / 3); kind = w.P.dtype; pad = kind === "pad" && !!SK.wtFrames; drone = [];
        if (pad && !padWaves) loadPad(); var same = was === kind, left = old.slice(), todo = [];
        function keep(d, v) { left.splice(left.indexOf(d), 1); d.v = v; d.hz = voiceHz(v); d.lvl = v.lvl; d.g.gain.setTargetAtTime(voiceGain(v), now, tc); d.os.forEach(function (x) { x.o.frequency.setTargetAtTime(d.hz, now, tc); }); drone.push(d); }
        w.P.voices.forEach(function (v, j) { var hz = voiceHz(v), d = same && left.filter(function (x) { return Math.abs(x.hz / hz - 1) < 1e-4; })[0]; if (d) keep(d, v); else todo.push([v, j]); });
        todo.forEach(function (x) { var hz = voiceHz(x[0]), d = same && slide && left.slice().sort(function (a, b) { return Math.abs(Math.log(a.hz / hz)) - Math.abs(Math.log(b.hz / hz)); })[0]; if (d) keep(d, x[0]); else addVoice(x[0], x[1], tc); });
        left.forEach(function (d) { d.g.gain.setTargetAtTime(0, now, tc); setTimeout(function () { d.stop(); }, tc * 7000); dying.push(d); });
        dying = dying.filter(function (d) { return !d.gone; });
      }
      var dying = [];
      function padScan(now) {
        drone.concat(dying).forEach(function (d) { if (d.gone) return; if (d.src && !DR.T[d.kind].drift) { d.pos = Math.max(0, Math.min(3, w.P.wtPos + scanOff)); d.src.tick(now, d.pos); if (d.src.pos != null) d.pos = d.src.pos; return; } if (!d.gs && !d.src) return;
          var pos = Math.max(0, Math.min(3, w.P.wtPos + w.P.wtMove * 1.5 * Math.sin(now * .021 + d.ph) * Math.cos(now * .0067 + d.ph * .5) + scanOff)); d.pos = pos;   // 0..3 across the four frames; the LFOs aimed at the scan add scanOff
          if (d.src) return d.src.tick(now, pos);
          d.gs.forEach(function (g, k) { g.gain.setTargetAtTime(Math.max(0, 1 - Math.abs(pos - k)) * AMB.frame[k], now, .3); }); });
      }
      droneOn();
      var lay = w.layers ? w.layers.engine({ c: c, V: V, hz: voiceHz, noiseOut: roomF, droneOut: droneSum, noiseBed: noiseBed, XF: XF, AMB: AMB, frames: w.droneFrames, bank: organBank, gate1: function (k, x) { gate1[k].gain.setTargetAtTime(x, c.currentTime, .05); }, room: function () { pushRoom(); } }) : null;
      var SAMPLED = { piano: 1, rhodes: 1, flute: 1, hammond: 1 };   // the organ is the band's, built from tonebars (no recording)
      function instOf(li, D) { var S = D && D.S || w.P, x = S.loopInst[li]; return x && x !== "same" ? x : S.inst; }
      function useBank() { var want = []; for (var i = 0; i < 9; i++) { var x = instOf(i); if (SAMPLED[x] && want.indexOf(x) < 0) want.push(x); } if (w.c.cell && SAMPLED[w.P.cellInst] && want.indexOf(w.P.cellInst) < 0) want.push(w.P.cellInst); if (jumpB && w.P.jumpLvl > .003 && SAMPLED[w.P.jumpInst] && want.indexOf(w.P.jumpInst) < 0) want.push(w.P.jumpInst); if (w.clips) w.clips.insts().forEach(function (x) { if (SAMPLED[x] && want.indexOf(x) < 0) want.push(x); }); if (!want.length) return;
        loadBank(c).then(function (b) { return b.load(want).then(function () { if (!dead) bank = b; }); }).catch(function () {}); }
      useBank();
      function noteLvl(D, li, q) { var x = (D.S || w.P).loopVel[li], l = x && x[q] != null ? x[q] : 1; return D.S || q > 11 ? l : V("ln" + li + "_" + q); }
      function play(e, t, li, D) {
        var S = D.S || w.P, L = D.loops[li], inst = instOf(li, D), lb = D.B[li].g, q = L.ord ? D.n[li]++ % L.ord.length : e.q, p0 = L.ord ? L.ord[q] : e.m, m = p0 + 12 * ((S.oct || 0) + (S.loopOct[li] || 0)), e0 = e; e0.lit = t; e0.litQ = q;
        e = { m: e.m, v: Math.min(1, e.v * noteLvl(D, li, q) * V("pc" + (p0 % 12 + 12) % 12)) }; if (e.v < .004) return; if (tech) { lb = tech.worn(lb, t, D.cyc[li]); if (!lb) return; } if (w.take && w.take.on) w.take.note(li, m, e.v, t, inst); if (w.onNote) w.onNote(li, m, e.v, t);
        sound(inst, m, t, e.v, lb, S, inst === "flute" ? 3 : 4); }
      function sound(inst, m, t, v, lb, S, dur) {
        if (inst === "dvoice") return droneVoice(m, t, v, lb);
        if (VOICES[inst]) { var VO = VOICES[inst]; return VO.play(c, lb, m + VO.oct, t, v, S, dur); }
        if (SAMPLED[inst] && bank && bank.has(inst)) return bank.play(inst, { midi: m, vel: v, dur: dur }, t, lb);
        bell(c, lb, m, t, v, 7); }
      // the cell: one melody, varied each time (ambient-cell.js). Its own notes sound through its own level and sends
      var cellE = w.c.cell ? AmbientCell.engine({ V: V, cell: function () { return w.P.cellNotes; }, pcs: function () { return w.scalePcs(); },
        P: function () { var o = {}; AmbientCell.KEYS.forEach(function (k) { o[k] = TK[k] ? V(k) : w.P[k]; }); return o; },
        play: function (st, t, dur, v) { var m = loopRoot() + st + 12 * w.P.cellBase; if (m < 12 || m > 120) return; var cb = tech ? tech.worn(cellB, t, Math.floor(t / 10)) : cellB; if (!cb) return; if (w.take && w.take.on) w.take.note(9, m, v, t, w.P.cellInst); if (w.onNote) w.onNote(9, m, v, t); sound(w.P.cellInst, m, t, v, cb, w.P, dur); } }) : { tick: function () {}, ask: function () {}, last: null };
      // the cell board (ambient-clips.js): cells of their own, outside the presets
      var clipE = w.clips ? w.clips.begin({ ctx: c, out: cellOut, load: function () { if (!dead) useBank(); }, pcs: function () { return w.scalePcs(); },
        play: function (S, st, t, dur, v, g, li) { var m = loopRoot() + st + 12 * S.cellBase; if (m < 12 || m > 120) return; if (tech) { g = tech.worn(g, t, Math.floor(t / 10)); if (!g) return; } if (w.take && w.take.on) w.take.note(li, m, v, t, S.cellInst); if (w.onNote && li !== 26) w.onNote(li, m, v, t); sound(S.cellInst, m, t, v, g, w.P, dur); } }) : { tick: function () {} };
      // the drone voice: the drone's sound (detuned saws, or the scanned wavetable) as a note with its own attack, hold and release,
      // through a low-pass the LFOs can move; panned by the LFO aimed at "Drone-voice pan"
      var dvs = [], dvWaves = null;
      function droneVoice(m, t, v, to) {
        var A = V("dvA"), H = V("dvH"), R = V("dvR"), g = c.createGain(), lp = c.createBiquadFilter(), pn = c.createStereoPanner(), os = [], f = mtof(m), lvl = v * .09 * V("dvLvl");
        lp.type = "lowpass"; lp.Q.value = .4; lp.frequency.value = Math.min(20000, V("dvCut")); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + A); g.gain.setValueAtTime(lvl, t + A + H); g.gain.setTargetAtTime(0, t + A + H, R / 4.6);
        if (w.P.dvWave === "pad" && SK.wtFrames) { if (!dvWaves) { var fr = SK.wtFrames(); dvWaves = [1, 4].map(function (i) { var x = fr[Math.min(i, fr.length - 1)][1]; return c.createPeriodicWave(new Float32Array(x.length), x); }); }
          dvWaves.forEach(function (wv, k) { var o = c.createOscillator(); o.setPeriodicWave(wv); o.frequency.value = f; o.detune.value = k ? 5 : -5; o.connect(lp); os.push(o); }); }
        else [-8, 0, 7].forEach(function (dt) { var o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = dt; o.connect(lp); os.push(o); });
        lp.connect(g); g.connect(pn); pn.connect(to); var end = t + A + H + R * 1.5 + .1; os.forEach(function (o) { o.start(t); o.stop(end); });
        var d = { lp: lp, pn: pn, end: end }; dvs.push(d); os[0].onended = function () { dvs.splice(dvs.indexOf(d), 1); try { pn.disconnect(); } catch (x) {} };
      }
      // ---- the LFOs (ambient-mod.js), worked out every scheduler tick (50 ms); push(k) sends one setting's value now to the sound
      eng = AmbientMod.Engine(modCfg, w.lfoSim && w.lfoSim().ph); var lastT = c.currentTime;
      function to(p, v, tc) { p.setTargetAtTime(v, c.currentTime, tc); }
      function pushFx() { if (fx2) fx2.set({ shim: soloed ? 0 : V("shim"), shimI: +w.P.shimI, shimT: V("shimT"), f2: w.P.f2, f2mix: soloed ? 0 : V("f2mix"), f2time: V("f2time"), f2fb: V("f2fb"), f2int: +w.P.f2int }); }
      var fx2 = w.c.shim ? AmbientFx.attach(c, { revOut: revSum, revIn: revIn, bus: mix4[3].dmk, out: comp, fdRev: fdRev }) : null; pushFx();
      function push(k) {
        if (lay && lay.push(k)) return; var t = TK[k], v = t ? V(k) : 0, i; if (k === "room") return pushRoom(); if (k === "drone") pushRoom(); if (/^(shim|f2)/.test(k)) return pushFx(); if (k === "sdEchoR") return to(dlyRev.gain, w.P[k], .1); if (k === "sdFancyR") return to(fdRev.gain, w.P[k], .1); if (sends[k]) return to(sends[k].gain, w.P[k], .1); if (k === "loopsLvl") return to(notesB.gain, w.P[k], .1); if (k === "cell") return to(cellB.gain, V("cell"), .1); if (tech && /^ta[A-Z]/.test(k)) return tech.push(k); if (k === "jiHz") { if (lay) lay.spread(); return spread(); } if (jumpB && k === "jumpLvl") { useBank(); return to(jumpB.gain, V("jumpLvl"), .1); } if (k === "jumpInst") return useBank(); if (!t) return;
        if (k === "drone") { if (!run || !run.stopping) to(droneG.gain, v * .5, .2); } else if (k === "noise") { if (!run || !run.stopping) to(noiseG.gain, v, .2); }
        else if (soloed && /^(verb|echo)$/.test(k)) return; else if (k === "verb") { to(wet.gain, v * 1.4, .2); to(dry.gain, 1 - v * .6, .2); } else if (k === "echo") to(echoG.gain, v, .2);
        else if (k === "fb") setFb(v); else if (k === "drive") setDrive(v); else if (k === "bright") to(mlp.frequency, v, .15);
        else if (k === "swell" || k === "rate") { if (bed.swell) bed.swell(V("swell"), V("rate")); }
        else if (t.eq != null) { if (bed.eq) bed.eq.set(t.eq, v); }
        else if (/^lg/.test(k)) to(loopB[+k.slice(2)].g.gain, v, .1); else if (/^lp/.test(k)) to(loopB[+k.slice(2)].p.pan, v, .1);
      }
      if (jumpB) tech = AmbientTech.engine({ c: c, w: w, V: V, hubs: hubs, out: comp, revIn: revIn, root: loopRoot, notes: scaleNotes, pcs: function () { return w.scalePcs(); }, solo: function () { return soloed; },
        play: function (i, m, t, v, dur) { if (w.take && w.take.on) w.take.note(40 + i, m, v, t, w.P.jumpInst); if (w.onNote) w.onNote(40 + i, m, v, t); sound(w.P.jumpInst, m, t, v, jumpB, w.P, dur); } });
      var LIVE = { taMix: 1, taTime: 1, taFb: 1, taTone: 1, jumpLvl: 1, jiHz: 1, cell: 1, drone: 1, noise: 1, verb: 1, echo: 1, fb: 1, drive: 1, bright: 1, swell: 1, rate: 1, shim: 1, shimT: 1, f2mix: 1, f2time: 1, f2fb: 1 }; pushed = {};
      function lfos(now) {
        var t0m = performance.now(); eng.step(Math.max(0, now - lastT)); lastT = now; var m = eng.mod, k;
        for (k in m) if (LIVE[k] || /^(lg|lp|eq|noise|drone)\d/.test(k)) { var v = V(k), t = TK[k], res = t.log ? v * .002 : t.span * .001; if (pushed[k] == null || Math.abs(v - pushed[k]) > res) { pushed[k] = v; push(k); } }
        for (k in pushed) if (!(k in m)) { delete pushed[k]; push(k); }   // an LFO taken off: back to the control's own value
        scanOff = (m.scan || 0) * 1.5; var cf = Math.pow(2, 2.5 * Math.max(-3, Math.min(3, m.cutoff || 0))), dc = V("dvCut") * cf;
        drone.forEach(function (d) { var j = w.P.voices.indexOf(d.v), f = Math.max(30, Math.min(18000, d.base * w.P.wtCut * cf * Math.pow(2, 2.5 * (m["df" + j] || 0))));
          if (j >= 0) { var ml = m["dn" + j] && d.v.lvl > .001 ? V("dn" + j) / d.v.lvl : 1, mc = m["dc" + j] ? V("dc" + j) : 0, mp = m["dp" + j] ? V("dp" + j) : 0;
            if (Math.abs(ml - d.ml) > .002) { d.ml = ml; to(d.mg.gain, ml, .1); } if (Math.abs(mp - d.mp) > .002) { d.mp = mp; to(d.pn.pan, mp, .1); }
            if (Math.abs(mc - d.mc) > .05) { d.mc = mc; d.os.forEach(function (x) { to(x.o.detune, x.dt * w.P.ddet + mc, .08); }); } }
          if (d.lp && Math.abs(f - (d.f || d.f0)) > f * .002) { d.f = f; to(d.lp.frequency, f, .2); } });
        dvs.forEach(function (d) { to(d.lp.frequency, Math.max(30, Math.min(18000, dc)), .2); to(d.pn.pan, Math.max(-1, Math.min(1, m.pan || 0)), .3); });
        var ms = performance.now() - t0m; modCost = modCost == null ? ms : modCost * .95 + ms * .05;
      }
      // the scheduler: each loop's next note time is worked out from t0 and the loop's own length
      // wind chimes: now and then a gust sets the modelled tubes ringing, a handful of strikes over a few seconds; how often follows the slider.
      // The tubes are tuned to the key: the longest tube is the key's note nearest "Longest tube".
      var nextGust = c.currentTime + 4;
      function gust(now) {
        if (V("chimes") < .02) { nextGust = now + 2; return; } if (now < nextGust) return;
        nextGust = now + (8 + Math.random() * 30) * (1.15 - V("chimes"));
        var set = String(w.P.chTune || "0,2,4,7,9").split(",").map(Number), key = (+w.P.key - 5 + 12) % 12, low = w.P.chLow - ((w.P.chLow - key) % 12 + 12) % 12;
        var tt = now + .05, end = now + 2 + Math.random() * 5 * (.5 + V("chimes")), lvl = (.25 + .35 * V("chimes")) * V("chLevel");
        while (tt < end) { var m = low + set[Math.floor(Math.random() * set.length)], pn = c.createStereoPanner(); pn.pan.value = (Math.random() * 2 - 1) * V("chWidth"); pn.connect(chimeB);
          MODAL.chime(c, pn, mtof(m), tt, lvl * (.35 + .65 * Math.random()), V("chHard"), V("chRing")); (function (p, d) { setTimeout(function () { try { p.disconnect(); } catch (x) {} }, d); })(pn, (tt - now + 60) * 1000);
          if (w.onNote) w.onNote("chime", m, lvl, tt); if (w.take && w.take.on) w.take.event("chime", "tube " + m, { playbackRate: { value: 1 } }, pn); tt += (.15 + Math.random() * 1.1) / (.4 + V("chimes")); }
      }
      // the struck bell. Strikes add up, as on a real bell, but only the last five ring on (.4: a church bell's many partials peak far higher than a temple bell's): a deep bell rings for over a minute, and each strike is a dozen oscillators or more
      var nextToll = c.currentTime + 1.5, tollEvery = 0, rings = [];
      function strikeBell(t, v) {
        var k = w.P.sbKind, n = w.bellNote(), f = mtof(n), g = c.createGain(), west = k === "cbell" || (k === "mybell" && window.BellEditor && BellEditor.state().base === "church"), lv = v * V("sbLvl") * (west ? .4 : 1); if (lv < .004) return; g.connect(bellB);
        var os = (k === "cbell" ? MODAL.bell(c, g, f * bellRows(w.P.btype || "westminster")[4][0], t, lv, V("sbHard"), null, "w-" + (w.P.btype || "westminster")) : MODAL.bell(c, g, f, t, lv, V("sbHard"), null, { jbell: "japanese", sbowl: "bowl", mybell: "mine" }[k] || "korean")).filter(Boolean), r = { g: g, os: os, left: os.length };
        os.forEach(function (o) { var e = o.onended; o.onended = function () { e(); if (!--r.left) { g.disconnect(); rings = rings.filter(function (x) { return x !== r; }); } }; });
        rings.push(r); if (rings.length > 5) { var old = rings.shift(); old.g.gain.setTargetAtTime(0, t, .8); old.os.forEach(function (o) { try { o.stop(t + 6); } catch (e) {} }); }
        if (w.onNote) w.onNote("bell", n, lv, t); if (w.take && w.take.on) w.take.event("bell", k + " " + Math.round(n), { playbackRate: { value: 1 } }, { pan: { value: 0 } });
      }
      function toll(now) {
        var ev = V("sbEvery"); if (ev < 3) { tollEvery = 0; return; } if (!tollEvery || Math.abs(ev - tollEvery) > .5) nextToll = tollEvery ? Math.min(nextToll, now + ev) : now + .3; tollEvery = ev; if (now + .1 < nextToll) return;
        var t = Math.max(now + .02, nextToll); strikeBell(t, .75 + .25 * Math.random()); nextToll = t + ev * (1 + (Math.random() * 2 - 1) * .6 * w.P.sbVary);
      }
      // cymbal swells: a recorded crash played backwards (it rises into the hit) or forwards, now and then; from the Drum Kits' recordings
      var nextCym = c.currentTime + 3, cymRev = {};
      function cymbal(now) {
        if (!SHOW || V("cymbals") < .02 || now < nextCym) return; nextCym = now + (5 + Math.random() * 18) * (1.1 - V("cymbals"));
        var set = w.P.cymSet && w.P.cymSet.length ? w.P.cymSet : null; if (!set) return;
        var name = set[Math.floor(Math.random() * set.length)] + "-" + (1 + Math.floor(Math.random() * 3));
        var get = cymRev[name] || (cymRev[name] = fetch("/apps/shared/lessons/cymbal-samples/" + name + ".m4a").then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
          .then(function (a) { return new Promise(function (res, rej) { c.decodeAudioData(a, res, rej); }); })
          .then(function (b) { var r2 = c.createBuffer(b.numberOfChannels, b.length, b.sampleRate); for (var ch = 0; ch < b.numberOfChannels; ch++) { var d = b.getChannelData(ch), o = r2.getChannelData(ch); for (var i = 0; i < d.length; i++) o[i] = d[d.length - 1 - i]; } return [b, r2]; }));
        get.then(function (pair) { if (dead) return; var s = c.createBufferSource(), g = c.createGain(), pn = c.createStereoPanner();
          s.buffer = pair[Math.random() < V("cyRev") ? 1 : 0]; s.playbackRate.value = Math.max(.1, V("cySpeed") * (1 + (Math.random() * 2 - 1) * V("cyVary"))); pn.pan.value = (Math.random() * 2 - 1) * V("cyWidth"); g.gain.value = (.2 + .4 * V("cymbals")) * V("cyLevel");
          s.connect(g); g.connect(pn); pn.connect(cymB); s.start(); if (w.take && w.take.on) w.take.event(s.buffer === pair[1] ? "cymbal (backwards)" : "cymbal", name, s, pn); s.onended = function () { pn.disconnect(); }; }).catch(function () {});
      }
      function tick() {
        if (dead) return; var now = c.currentTime; lfos(now); padScan(now); if (lay) lay.tick(now); if (quiet) return; gust(now); toll(now); cymbal(now); if (tech) tech.tick(now); cellE.tick(now); clipE.tick(now);
        olds = olds.filter(function (D) { if (now < D.end) return true; setTimeout(function () { D.x.output.disconnect(); }, 500); if (tech) D.B.forEach(function (b) { tech.drop(b.g); }); return false; });
        olds.concat([deck]).forEach(function (D) { D.loops.forEach(function (L, i) {
          for (;;) { var e = L.ev[D.next[i]], t = D.t0 + D.cyc[i] * L.len + e.at; if (t > now + .2) break; if (t >= now - .05) play(e, t, i, D); D.next[i]++; if (D.next[i] >= L.ev.length) { D.next[i] = 0; D.cyc[i]++; } }
        }); });
      }
      var iv = setInterval(tick, 50); tick();
      var rbT = 0;
      function rebuild() { var z = function () { return 0; }; deck.loops = makeLoops(); deck.t0 = c.currentTime + .1; deck.next = deck.loops.map(z); deck.cyc = deck.loops.map(z); deck.n = deck.loops.map(z); }
      // new pitches for the loops that are running: the tape does not jump
      function repitch() { var N = makeLoops(); if (N.length !== deck.loops.length) return; deck.loops.forEach(function (L, i) { if (!!N[i].ord !== !!L.ord) deck.n[i] = 0; L.ord = N[i].ord; if (N[i].ev.length === L.ev.length) L.ev.forEach(function (e, j) { e.m = N[i].ev[j].m; e.q = N[i].ev[j].q; }); }); }
      // ---- for transitions between presets (ambient-program.js): snap() before the settings change, crossLoops after
      function snap() { return { inst: w.P.inst, oct: w.P.oct, btype: w.P.btype, loopInst: w.P.loopInst.slice(), loopOct: w.P.loopOct.slice(), loopVel: w.P.loopVel.slice() }; }
      function crossLoops(T, S) { T = Math.max(.05, T); clearTimeout(rbT); deck.S = S; deck.end = c.currentTime + T; deck.x.down(T); olds.push(deck); deck = mkDeck(T); loopB = deck.B; pushed = {}; useBank(); }
      function crossReverb(decay, T) { T = Math.max(.05, T); var o = rev, x = revX; rev = SK.fx("reverb", c, { decay: decay, pre: 40, damp: 5000, early: .2, size: 1 }); revX = XF(c); revIn.connect(rev.input); rev.output.connect(revX.input); revX.output.connect(revSum); revX.up(T); x.down(T); oldRevs.push(o);
        setTimeout(function () { try { revIn.disconnect(o.input); x.output.disconnect(); o.stop(); } catch (e) {} oldRevs.splice(oldRevs.indexOf(o), 1); }, T * 1000 + 300); }
      function fadeIn(T) { mix4.forEach(function (m) { m.src.gain.setValueAtTime(0, c.currentTime); m.src.gain.linearRampToValueAtTime(1, c.currentTime + Math.max(.05, T)); }); }
      // the rings
      var raf = 0;
      function draw() {
        if (dead) return; raf = requestAnimationFrame(draw);
        var r = window.devicePixelRatio || 1, W = ring.clientWidth, H = ring.clientHeight; if (!W) return;
        if (ring.width !== W * r) { ring.width = W * r; ring.height = H * r; }
        var g = ring.getContext("2d"), cs = getComputedStyle(document.body), ink = cs.getPropertyValue("--site-ink-2") || "#777", acc = cs.getPropertyValue("--site-accent") || "#3fc2b4";
        g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H);
        var cx = W / 2, cy = H / 2, maxR = Math.min(W, H) / 2 - 6, now = c.currentTime, loops = deck.loops, t0 = deck.t0;
        loops.forEach(function (L, i) {
          var rad = maxR * (.25 + .75 * (i + 1) / loops.length), ph = ((now - t0) / L.len) % 1; if (ph < 0) ph += 1;
          g.strokeStyle = ink; g.globalAlpha = .35; g.beginPath(); g.arc(cx, cy, rad, 0, 2 * Math.PI); g.stroke(); g.globalAlpha = 1;
          L.ev.forEach(function (e) { var a = e.at / L.len * 2 * Math.PI - Math.PI / 2, glow = e.lit != null ? Math.max(0, 1 - (now - e.lit) / 2) : 0;
            g.fillStyle = glow > 0 ? acc : ink; g.beginPath(); g.arc(cx + rad * Math.cos(a), cy + rad * Math.sin(a), 3 + glow * 4, 0, 2 * Math.PI); g.fill(); });
          var a2 = ph * 2 * Math.PI - Math.PI / 2; g.strokeStyle = acc; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + (rad - 5) * Math.cos(a2), cy + (rad - 5) * Math.sin(a2)); g.lineTo(cx + (rad + 5) * Math.cos(a2), cy + (rad + 5) * Math.sin(a2)); g.stroke(); g.lineWidth = 1;
        });
        g.fillStyle = ink; g.font = "11px sans-serif"; g.fillText(loops.map(function (L) { return L.len.toFixed(1); }).join(" · ") + " s", 6, H - 6);
      }
      draw();
      // ---- stopping gently
      var quiet = false, an2 = c.createAnalyser(); an2.fftSize = 2048; lim.connect(an2);
      function windDown(mode, T) {
        run.stopping = mode; var now = c.currentTime, tl = tech ? tech.windDown(mode, T) : 0; w.playBtn.textContent = mode === "fade" ? "■ Winding down… (stop now)" : "■ Ringing out… (stop now)";
        if (mode === "fade") { mix4.forEach(function (m) { var g = m.src.gain, g0 = g.value; g.cancelScheduledValues(now); g.setValueAtTime(g0, now); g.linearRampToValueAtTime(0, now + T); }); setTimeout(function () { quiet = true; waitSilence(); }, T * 1000); }
        else { quiet = true; if (lay) lay.ringOut(2); [droneG, noiseG].forEach(function (g) { g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + 2); }); setTimeout(waitSilence, Math.max(2200, tl * 1000)); }
      }
      function waitSilence() {   // the reverb and the rings run out: stop when the output has stayed below -80 dB for a second (at most 5 minutes)
        var buf = new Float32Array(an2.fftSize), calm = 0, t0w = Date.now(), iv2 = setInterval(function () {
          if (dead) return clearInterval(iv2); an2.getFloatTimeDomainData(buf); var sq = 0; for (var i = 0; i < buf.length; i++) sq += buf[i] * buf[i];
          calm = Math.sqrt(sq / buf.length) < 1e-4 ? calm + 1 : 0; if (calm >= 4 || Date.now() - t0w > 300000) { clearInterval(iv2); w.hardStop(); } }, 250);
      }
      var take = null;
      function taps() { return [["Master (as heard)", lim], ["Loop notes", notesB], ["Wind chimes", chimeB], ["Cymbal swells", cymB], ["Struck bell", bellB], ["Drone", droneSum], ["Noise bed", roomF], ["Reverb return", revSum], ["Echo return", dly.output], ["Cell", cellOut]].concat(jumpB ? [["Long piece", jumpB]] : []); }
      run = { strike: function () { strikeBell(c.currentTime + .02, 1); }, bellRings: function () { return rings; }, layers: lay, tech: tech, cell: cellE, sends: sends, nodes: function () { return Object.assign({}, hubs, { D: dry, R: revSum, E: dly.output, F: fx2 && fx2.delayOut(), S: fx2 && fx2.shimmerOut, comp: comp, lim: lim }); }, reduction: function () { return [comp.reduction, lim.reduction]; }, push: push, harm: harm, solo: solo, drone: function () { return drone; }, voices: syncVoices, recolor: function () { if (bed.recolor) bed.recolor(w.P.color); }, windDown: windDown, stopping: false, taps: taps, setTake: function (t) { take = t; }, loopsNow: function () { return deck.loops; }, deck: function () { return deck; }, decks: function () { return 1 + olds.length; }, repitch: repitch, snap: snap, crossLoops: crossLoops, crossReverb: crossReverb, morphVoices: morphVoices, fadeIn: fadeIn,
        detune: function () { drone.forEach(function (d) { d.g.gain.setTargetAtTime(voiceGain(d.v), c.currentTime, .1); d.os.forEach(function (x) { x.o.detune.setTargetAtTime(x.dt * w.P.ddet + d.mc, c.currentTime, .06); }); }); }, ctx: c, bed: bed, dry: dry, wet: wet, echoG: echoG, droneG: droneG, noiseG: noiseG, rev: { set: function (o) { rev.set(o); } },
        rebuild: rebuild, rebuildSoon: function () { clearTimeout(rbT); rbT = setTimeout(function () { if (!dead) rebuild(); }, 400); }, setFb: setFb, setDrive: setDrive, mlp: mlp, retune: function () { pushRoom(); if (paintedRoot !== rootNow()) w.renderVoices(); droneOn(); if (lay) lay.retune(.5); rebuild(); }, inst: useBank };
      return function () {
        if (w.take && w.take.on) w.take.finish();
        dead = true; eng = null; if (tech) tech.stop(); if (w.tape && w.tape.on) w.tape.mic(false);  var all = olds.concat([deck]); setTimeout(function () { all.forEach(function (D) { D.x.output.disconnect(); }); }, 8000); clearInterval(iv); cancelAnimationFrame(raf); run = null; bed.stop(); if (lay) lay.stop(); drone.concat(dying).forEach(function (d) { d.stop(); }); if (bank && bank.stopAll) bank.stopAll();
        setTimeout(function () { if (fx2) fx2.stop(); rev.stop(); oldRevs.forEach(function (o) { try { o.stop(); } catch (e) {} }); dly.stop(); try { comp.disconnect(); } catch (e) {} }, 300);
      };
    };
    if (!SHOW) { [".amb-en", ".amb-cym"].forEach(function (q) { var x = w.host.querySelector(q); if (x) x.hidden = true; }); w.c.cymbals.el.hidden = true; w.c.cymbals.el.style.display = "none"; }
    w.startSettings = w.settings ? w.settings() : {};
    var parts = { presets: AMB_PRESETS, row: pr, boxes: { nstrip: w.layers && w.layers.boxes.nstrip, npane: w.layers && w.layers.boxes.npane, dstrip: w.layers && w.layers.boxes.dstrip, dpane: w.layers && w.layers.boxes.dpane, loops: lt, drone: dn, wave: wvB, tape: techB.tape, wear: techB.wear, jump: techB.jump, cell: window.AmbientCell ? cellBox : null, route: window.AmbientRoute ? routeBox : null, voice: dv, lfo: lf, noise: nb, rings: ring, cue: cueBox, stop: stopBox } };
    [window.AmbientWave, window.AmbientProgram, window.AmbientNotes, window.AmbientScore, window.AmbientCell, window.AmbientClips, window.AmbientTech, window.AmbientRoute, window.AmbientPanel].forEach(function (x) { if (x) x.attach(w, parts); });   // each optional
    if (window.AMB_DEFAULT && w.loadSettings && !/[?&]plain\b/.test(location.search)) setTimeout(function () { try { w.loadSettings(AMB_DEFAULT.v); } catch (e) { console.warn("default preset", e); } }, 0);   // open on Gentle storm (?plain: the controls' own values)
    return w;
  }

  // ---- the models on their own: <div class="sk" data-w="modal"> strike a church bell, a chime tube or a bass bar, or let it play
  // (bell: tolls; chimes: gusts on a pentatonic set; bars: a bass ostinato)
  function Modal(host) {
    var w = K.Base(host, "Bells, chimes and bass bars (models)"), out = null, iv = 0;
    w.knobView && w.knobView();
    w.pick("model", "Instrument", [["bell", "Church bell (in progress)"], ["kbell", "Korean temple bell"], ["jbell", "Japanese temple bell"], ["vbell", "Vietnamese temple bell (for now, the Japanese model)"], ["sbowl", "Singing bowl (struck)"], ["chime", "Chime tube"], ["mbar", "Bass metal bar"], ["wbar", "Bass wooden bar"]], "chime");
    w.num("note", { label: "Note", min: 24, max: 72, step: 1, value: 45, fmt: function (v) { return ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"][v % 12] + (Math.floor(v / 12) - 1) + " (" + Math.round(mtof(v)) + " Hz)"; } });
    w.num("hard", { label: "Strike", min: 0, max: 1, step: .01, value: .4, fmt: function (v) { return v < .3 ? "soft" : v < .7 ? "medium" : "hard"; } });
    w.num("ring", { label: "Ring length", min: .3, max: 2.5, step: .01, value: 1, fmt: function (v) { return "x" + v.toFixed(2); } });
    w.pick("btype", "Church bell type", [["westminster", "Westminster Abbey tenor (tuned)"], ["taylor", "Taylor, 1980s"], ["eijsbouts", "Eijsbouts carillon, 1955"], ["both", "Thomas Both, 1591"], ["ghein", "van den Ghein, 1615"], ["bourlet", "Bourlet, 1679"], ["mears", "Mears, 1859 (old style)"]], "westminster");
    w.num("beat", { label: "Temple-bell beat", min: 0, max: 1, step: .01, value: .5, fmt: function (v) { return v < .2 ? "faint (listener in line with the strike)" : v < .7 ? "clear" : "deep"; } });
    w.P.level = 1;
    function strike(c, o, m, t, v) { var f = mtof(m), P = w.P;
      var BT = { bell: "w-" + (w.P.btype || "westminster"), kbell: "korean", jbell: "japanese", vbell: "vietnamese", sbowl: "bowl" };
      if (BT[P.model]) MODAL.bell(c, o, f, t, v, P.hard, null, BT[P.model], P.beat); else if (P.model === "chime") MODAL.chime(c, o, f, t, v, P.hard, P.ring); else MODAL.bar(c, o, f, t, v, P.model === "mbar", P.hard, P.ring); }
    button(w.tools, "Strike", function () { if (!w.running) w.start(); setTimeout(function () { if (out) strike(SK.ac(), out, w.P.note, SK.ac().currentTime + .02, 1); }, 60); }, "btn-outline-primary");
    w.view = K.viewer(w.body, { ms: 20 });
    w.onStart = function (c, o) {
      out = c.createGain(); out.gain.value = .9; out.connect(o); var next = c.currentTime + .1, i = 0;
      iv = setInterval(function () { var now = c.currentTime, P = w.P; if (now + .3 < next) return;
        if (/bell|sbowl/.test(P.model)) { strike(c, out, P.note, next, .8 + .2 * Math.random()); next += P.model === "bell" ? 3.2 : 12; }
        else if (P.model === "chime") { var set = [0, 2, 4, 7, 9]; strike(c, out, P.note + set[Math.floor(Math.random() * 5)], next, .35 + .65 * Math.random()); next += .15 + Math.random() * 1.2; }
        else { var seq = [0, 7, 12, 7, 0, 5, 10, 5]; strike(c, out, P.note - 12 + seq[i++ % 8], next, i % 4 === 1 ? 1 : .75); next += .6; } }, 50);
      return function () { clearInterval(iv); var g = out; out = null; setTimeout(function () { try { g.disconnect(); } catch (e) {} }, 8000); };
    };
    return w;
  }

  var css = document.createElement("style");
  css.textContent = ".amb-eq{display:grid;grid-template-columns:repeat(10,minmax(2.2rem,1fr));gap:2px;max-width:560px;margin:.4rem 0}" +
    ".amb-band{display:flex;flex-direction:column;align-items:center;font-family:var(--font-mono);font-size:.7rem;margin:0}" +
    ".amb-band input{writing-mode:vertical-lr;direction:rtl;height:120px;width:22px;accent-color:var(--site-accent-dk)}" +
    ".amb-band .amb-bf{color:var(--site-ink-2)}.amb-nb{margin:.4rem 0}.amb-nb summary{cursor:pointer;font-family:var(--font-display)}" +
    ".sk-plot.amb-rings{height:260px;max-width:420px}" +
    ".amb-ltb{display:grid;gap:.25rem;margin:.3rem 0}.amb-ltr{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;font-size:.85rem}.amb-ltn{font-family:var(--font-mono);font-size:.8rem;min-width:4.5rem}" +
    ".amb-sl{display:inline-flex;gap:.35rem;align-items:center;margin:0}.amb-sl input{width:7rem;accent-color:var(--site-accent-dk)}.amb-sl output{font-family:var(--font-mono);font-size:.78rem;min-width:4.8rem}.amb-ltr select{max-width:100%}" +
    ".amb-lfor{align-items:center;border-top:1px solid var(--site-rule,#ddd);padding-top:.3rem}.amb-mt{display:flex;flex-wrap:wrap;gap:.25rem;margin:.4rem 0}.amb-mtab{border:1px solid var(--site-border);border-bottom:4px solid var(--lc);border-radius:4px;background:var(--site-surface);color:var(--site-ink);font-family:var(--font-mono);font-size:.78rem;padding:.25rem .5rem}.amb-mtab.sk-on{background:var(--lc);color:#fff}.amb-lfor[hidden]{display:none}" +
    ".amb-mw{overflow-x:auto}.amb-mtx{border-collapse:collapse;font-size:.82rem;margin:.3rem 0}.amb-mtx th{padding:1px 6px 1px 0;text-align:left;font-weight:500;white-space:nowrap}.amb-mtx td{padding:1px}.amb-mtx input{width:3.9rem;font-family:var(--font-mono);font-size:.78rem;border:1px solid var(--site-border);border-bottom-width:3px;background:var(--site-surface);color:var(--site-ink)}.amb-madd{max-width:100%;font-size:.85rem;margin:.2rem 0 .8rem}" +
    ".amb-mf{margin:.8rem 0;max-width:720px}.amb-mf figcaption{font-size:.85rem;color:var(--site-ink-2)}" +
    ".amb-take{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin:.3rem 0}.amb-take-n{font-size:.82rem;color:var(--site-ink-2)}" +
    ".amb-cue{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin:.3rem 0}.amb-cue .sk-c{min-width:12rem}.amb-cue-n{font-size:.82rem;color:var(--site-ink-2)}" +
    ".amb-ck{display:flex;flex-wrap:wrap;gap:.2rem 1rem;font-size:.85rem;margin:.3rem 0}" +
    ".amb-en{margin:.5rem 0}.amb-en summary{cursor:pointer;font-family:var(--font-display)}.amb-en-knob .sk-cl{font-weight:700}" +
    ".amb-en-t{border-collapse:collapse;font-size:.82rem;margin:.3rem 0}.amb-en-t th,.amb-en-t td{padding:2px 6px;text-align:left}" +
    ".amb-en-n{width:5.5em;font-family:var(--font-mono);font-size:.8rem}" +
    ".amb-en-bar{display:inline-block;width:90px;height:8px;border:1px solid var(--site-ink-2);border-radius:4px;overflow:hidden;vertical-align:middle}" +
    ".amb-en-bar span{display:block;height:100%;background:var(--site-accent);transition:width .1s}";
  document.head.appendChild(css);
  SK.kinds.noiseeq = NoiseEq; SK.kinds.ambient = Ambient; SK.kinds.modal = Modal;
})();
