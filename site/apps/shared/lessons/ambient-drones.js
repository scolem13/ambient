// ambient-drones.js — more drones for the Ambient Generator: tanpura (plucked, or held as a wavetable), temple bell (held), organ, throat singing, sub. Used by ambient-kit.js for the
// drone (dtype) and by ambient-layers.js for the added layers (d<n>type). Load before both. Detuned saws and the wavetable pad stay in those two files.
//   AmbientDrones.make(c, type, o) -> { out, os, tick(t, pos), harm(), stop() }      one voice of the drone, to go through the voice's own filter
//     o = { hz, j (which voice), ph, q(p), at() -> [its place now, how many], keep(n, h), bank() -> promise of the band's sounds } ; q gives ddet / move / harm / age.
//     os = [{ o, dt }]: each o has .frequency, .detune (AudioParams) and stop(), like an oscillator, so glides, detuning and LFOs reach every kind alike.
//   The knobs mean: pos = organ registration / sub warmth / tanpura buzz / height of the sung whistle / which bell, Korean to Japanese;
//     move = registration drift / breathing / how fast the strings are plucked / how far the whistle wanders.  T[type] holds names and levels.
// The organ is the band's own tonewheel organ (band/sounds.js, ORGAN.md): its tonebars, chorus, tube drive and a slow Leslie, one cabinet a voice, no key click.
// The held bell is not made of waves: a bell's partials are not whole-number multiples of its note, and one cycle of a wave can only hold those. It is a bank of sine
// pairs, two close lines a partial (their beating is the bell's own), stopped at one moment of the strike: `age`, in the real bell's seconds. Its numbers are the struck
// bells' (TEMPLE in ambient-kit.js, handed over with D.bells), at the pitch they were measured at, so every note has the same colour, as a sampler would give it.
// Between the two bells each partial slides to its partner; the ones with no partner fade. The partners are this site's choice.
// The tanpura's string is ../tanpura.js. The singer is a buzzy low tone with one harmonic at a time picked out by a narrow filter: by rule, not measured (unverified).
(function () {
  "use strict";
  var D = window.AmbientDrones = {}, LIST = [4, 5, 6, 8, 9, 10, 12, 16];
  function arr(a) { var x = new Float32Array(49); a.forEach(function (v, i) { x[i + 1] = v; }); return x; }
  function fn(f) { var x = new Float32Array(49); for (var n = 1; n <= 48; n++) x[n] = f(n); return x; }
  function pct(v) { return Math.round(v * 100) + "%"; }
  // the held tanpura's wavetable: the buzzing string of ../tanpura.js stopped at seven moments of its slide, the band of strong harmonics low to high
  var BAND = [3, 5, 7.5, 10.5, 14, 18.5, 24].map(function (m) { return ["", fn(function (n) { var z = (n - m) / (2 + .17 * m); return n > 40 ? 0 : .35 * Math.abs(Math.sin(Math.PI * n * .21)) / Math.pow(n, 1.1) * (n === 1 ? .6 : 1) + .6 / Math.pow(n, .2) * Math.exp(-z * z); })]; });
  var T = D.T = {
    organ: { name: "Organ", g: 14.5, base: 1400, drift: true, pos: ["Registration", function (v) { return "tonebars " + D.bars(v).replace(/^(..)(....)/, "$1 $2 "); }], move: ["Registration drifts", function (v) { return v < .01 ? "still" : pct(v); }],
      one: "the tonebars from 8′ up, as they are now (16′ and 5⅓′ sound below and are not drawn)" },
    tanpura: { name: "Tanpura (plucked)", g: 2.7, base: 2600, pos: ["Buzz", function (v) { return v < .1 ? "none" : v < 1 ? "a little" : v < 2.2 ? "clear" : "strong"; }], move: ["Plucking speed", function (v) { return "a string every " + D.every(v).toFixed(1) + " s"; }], one: "a plucked string, at its start" },
    jawari: { name: "Tanpura (held, no pluck)", g: 1, base: 2600, table: BAND, pos: ["Buzz", function (v) { return (v < .6 ? "dark" : v < 1.5 ? "warm" : v < 2.4 ? "bright" : "thin and high") + " " + v.toFixed(2); }], move: ["Shimmer", function (v) { return v < .01 ? "still" : pct(v); }],
      frames: [0, 2, 4, 6].map(function (i, k) { return [["dark", "warm", "bright", "high"][k], BAND[i][1]]; }) },
    bell: { name: "Temple bell (held): Korean to Japanese", g: 1, base: 2600, pos: ["Bell", function (v) { return v < .02 ? "Korean" : v > 2.98 ? "Japanese" : Math.abs(v - 1.5) < .01 ? "halfway between the two" : v < 1.5 ? "Korean, " + pct(v / 3) + " towards Japanese" : "Japanese, " + pct(1 - v / 3) + " towards Korean"; }], move: ["Shimmer", function (v) { return v < .01 ? "only the bell's own beating" : pct(v); }],
      frames: [["Korean"], ["⅓"], ["⅔"], ["Japanese"]] },
    throat: { name: "Throat singing", g: 1.6, base: 1400, pos: ["Whistle height", function (v) { return "around harmonic " + LIST[Math.round(v / 3 * 7)]; }], move: ["Whistle wanders", function (v) { return v < .05 ? "stays on one" : pct(v); }], one: "the voice before the mouth shapes it" },
    sub: { name: "Sub (a plain low tone)", g: 1, base: 1400, pos: ["Warmth", function (v) { return v < .05 ? "a pure sine" : pct(v / 3); }], move: ["Breathing", function (v) { return v < .01 ? "still" : pct(v); }],
      frames: [["pure", arr([1])], ["round", arr([1, .25])], ["warm", arr([1, .45, .2])], ["full", arr([1, .6, .4, .25, .15])]] }
  };
  // pos 0..3 -> nine tonebars, in whole steps between four settings (this site's choice): one bar, three bars, some top, all out
  var REG = ["008000000", "888000000", "888600004", "888888888"];
  D.bars = function (v) { var k = Math.min(2, Math.floor(v)), f = v - k; return REG[k].split("").map(function (x, i) { return Math.round(+x + (REG[k + 1][i] - x) * f); }).join(""); };
  D.OPTS = [["saw", "Detuned saws"], ["pad", "Wavetable pad (scanning)"]].concat(Object.keys(T).map(function (k) { return [k, T[k].name]; }));
  D.VOICINGS = { organ: [[0, 0, .45], [7, 0, .25], [12, 0, .3], [19, 0, .15], [24, 0, .1]], tanpura: [[7, 0, .35], [12, 0, .3], [12, 3, .3], [0, 0, .5]], jawari: [[0, 0, .45], [7, 0, .2], [12, 0, .28], [12, 3, .28]], bell: [[0, 0, .55], [12, 0, .25]], throat: [[0, 0, .55], [0, 7, .2], [-12, 0, .2], [7, 0, .12]], sub: [[-12, 0, .7]] };
  D.every = function (move) { return 2.4 - 1.5 * move; };   // seconds between strings
  // ---- the held bell. pairs = [Korean row, Japanese row], as numbered in TEMPLE; -1 = no partner
  var BELLS = null, hit = null, PAIRS = [[0, 1], [1, 2], [2, 4], [3, 7], [4, 9], [5, 10], [6, -1], [-1, 0], [-1, 3], [-1, 5], [-1, 6], [-1, 8]];
  D.bells = function (table, contact) { BELLS = table; hit = contact; };
  D.AGE = { label: "Moment held", min: 0, max: 30, step: .1, value: 2, fmt: function (v) { return v < .05 ? "the strike itself" : v.toFixed(1) + " s after the strike"; } };
  // the partials at a place between the bells (0..3) and a moment (s): [{ r: times the note, a: level, sp: distance of its two lines, times the note }], one per pair, a = 0 when it is not there
  D.partials = function (pos, age) {
    var u = Math.max(0, Math.min(1, pos / 3)), K = BELLS.korean, J = BELLS.japanese; function row(B, i) { return i < 0 ? null : { r: B.rows[i][0], a: B.rows[i][1] * hit(B.rows[i][0] * B.ref, .01), T: B.rows[i][2], sp: B.rows[i][3] / B.ref }; }
    function geo(x, y) { return x * Math.pow(y / x, u); }
    return PAIRS.map(function (p) { var k = row(K, p[0]), j = row(J, p[1]), a = (k ? k.a : 0) * (1 - u) + (j ? j.a : 0) * u; k = k || j; j = j || k; return { r: geo(k.r, j.r), a: a * Math.pow(10, -3 * age / geo(k.T, j.T)), sp: k.sp + (j.sp - k.sp) * u }; });
  };
  function bell(c, o, S) {
    var P = pitch(c, o.hz), pairs = {}, first = true; S.os.push({ o: P.o, dt: 0 }); S.pairs = pairs;
    function line() { var x = c.createOscillator(), r = c.createGain(), g = c.createGain(); x.frequency.value = 0; g.gain.value = 0; P.f.connect(r); r.connect(x.frequency); P.d.connect(x.detune); x.connect(g); g.connect(S.out); return { x: x, r: r.gain, g: g.gain, end: function () { P.f.disconnect(r); P.d.disconnect(x.detune); g.disconnect(); try { x.stop(); } catch (e) {} } }; }
    S.tick = function (t, pos) {
      var ps = D.partials(pos, o.q("age")), h = o.q("harm"), dd = o.q("ddet"), two = .6 * Math.min(1, dd / .15), m = o.q("move"), sum = 0;   // the second line is weaker, as in the struck bell; with no spread there is one line
      ps.forEach(function (p, i) { p.a *= o.keep(p.r, h) * (1 + .55 * m * Math.sin(t * (.23 + .067 * i) + o.ph * (i + 1))); sum += p.a * p.a * (1 + two * two); }); sum = Math.sqrt(sum) || 1;   // as loud at every moment and at every place: the drone does not die away
      ps.forEach(function (p, i) { var a = p.a / sum, q = pairs[i], isNew = !q; if (a < .001) { if (q) { q.forEach(function (l) { l.g.setTargetAtTime(0, t, .12); }); if (!q.off) q.off = t; else if (t - q.off > 1.5) { q.forEach(function (l) { l.end(); }); delete pairs[i]; } } return; }   // a partial that has died away costs nothing
        if (isNew) { q = pairs[i] = [line(), line()]; } q.off = 0;
        q.forEach(function (l, k) { var r = p.r + (k ? .5 : -.5) * p.sp * dd, v = a * (k ? two : 1); if (isNew) { l.r.value = r; l.x.start(); } else l.r.setTargetAtTime(r, t, .12); if (first) l.g.value = v; else l.g.setTargetAtTime(v, t, .12); }); }); first = false; };
    S.stop = function () { [P.f, P.d].forEach(function (n) { try { n.stop(); } catch (e) {} }); Object.keys(pairs).forEach(function (i) { pairs[i].forEach(function (l) { l.end(); }); delete pairs[i]; }); S.tick = function () {}; }; P.o.stop = function () { S.stop(); }; return S;
  }
  // ---- names of the two knobs that change their meaning with the type. get() = the type now; c = { pos, move } controls, old = { pos: [label, fmt], move: .. }
  D.fmt = function (get, p, old) { return function (v) { var t = T[get()]; return t ? t[p][1](v) : old(v); }; };
  D.labels = function (get, c, old) { var was = "saw"; if (c.age) c.age.el.style.display = "none"; setInterval(function () { var k = get(); if (k === was) return; was = k; if (c.age) c.age.el.style.display = k === "bell" ? "" : "none"; ["pos", "move"].forEach(function (p) { var e = c[p].el, l = e.querySelector(".sk-cl"), o = e.querySelector("output"), x = T[k] ? T[k][p] : old[p]; if (l) l.textContent = x[0]; c[p].input.setAttribute("aria-label", x[0]); if (o) o.textContent = x[1](c[p].value); }); }, 250); };

  // a sine wave's RMS (0.707) for every frame, whatever its harmonics: the browser scales a wave's peak to 1
  function evened(a) { var pk = 0, e = 0, N = 512; for (var i = 0; i < N; i++) { var y = 0; for (var n = 1; n < a.length; n++) if (a[n]) y += a[n] * Math.sin(2 * Math.PI * n * i / N); pk = Math.max(pk, Math.abs(y)); e += y * y; } return Math.min(4, .7071 / (Math.sqrt(e / N) / (pk || 1) || 1)); }
  function kept(a, h, keep) { var x = new Float32Array(a.length); for (var n = 1; n < a.length; n++) x[n] = a[n] * keep(n, h); return x; }
  function wave(c, a) { return c.createPeriodicWave(new Float32Array(a.length), a); }
  var VOICE = fn(function (n) { return Math.pow(n, -.7); });
  D.frames = function (type, pos) { var t = T[type]; if (type === "organ") return [["", fn(function (n) { var j = [0, 0, 1, 2, 3, 4, 5, 6, 8].indexOf(n), b = +D.bars(pos)[j]; return j < 0 || !b ? 0 : Math.pow(10, -3 * (8 - b) / 20); })]]; return t.frames || [[t.one, type === "tanpura" ? fn(function (n) { return Math.abs(Math.sin(Math.PI * n * .21)) / Math.pow(n, .6); }) : VOICE]]; };

  // pitch as a signal: one number (Hz) and one in cents, which can feed any number of oscillators, players and filters at their own ratio
  function pitch(c, hz) { var f = c.createConstantSource(), d = c.createConstantSource(); f.offset.value = hz; d.offset.value = 0; f.start(); d.start(); return { f: f, d: d, o: { frequency: f.offset, detune: d.offset } }; }

  // one key of the band's organ, held. Its three oscillators (the octaves, the fifths, the third) follow one pitch
  function organ(c, o, S) {
    var lp = c.createBiquadFilter(), note = null, bank = null, over = false, reg = "", at = [.5, 1.49882353, 5.040941178], hz = o.hz, cents = 0; lp.type = "lowpass"; lp.Q.value = .3; lp.connect(S.out);
    function all(f) { if (note) note.os.forEach(f); }
    function param(put, get) { return { setTargetAtTime: function (v, t, tc) { put(v); all(function (x, i) { get(x, i).setTargetAtTime(get === F ? v * at[i] : v, t, tc); }); }, cancelScheduledValues: function (t) { all(function (x, i) { get(x, i).cancelScheduledValues(t); }); }, get value() { return put(); } }; }
    function F(x) { return x.frequency; } function C(x) { return x.detune; }
    S.os.push({ o: { frequency: param(function (v) { if (v != null) hz = v; return hz; }, F), detune: param(function (v) { if (v != null) cents = v; return cents; }, C), stop: function () { S.stop(); } }, dt: 0 });
    function set(b) { if (b === reg || !bank) return; reg = b; bank.setDest(lp, { bars: b, leslie: "slow", swell: .85, click: 0 }); thirds();
      var p = b.split("").reduce(function (s, x) { return s + (+x ? Math.pow(10, -.3 * (8 - x)) : 0); }, 0); S.out.gain.setTargetAtTime(Math.pow(3 / p, .35), c.currentTime, .3); }   // more bars are louder, but less so than on the organ
    function thirds() { if (!note) return; var t = c.currentTime; note.os.forEach(function (x, i) { x.frequency.cancelScheduledValues(t); x.frequency.setValueAtTime(hz * at[i], t); }); }   // changing the bars puts the third back to the key's own pitch
    S.harm = function () { var h = o.q("harm"); lp.frequency.setTargetAtTime(h > 47 ? 18000 : Math.min(18000, hz * h * 1.2), c.currentTime, .05); }; lp.frequency.value = 18000; S.harm();
    var want = "888000000"; S.tick = function (t, pos) { want = D.bars(pos); set(want); };
    o.bank().then(function (b) { if (over || c.state === "closed") return; bank = b; set(want);
      var midi = 69 + 12 * Math.log2(hz / 440), p = BandSounds.tonewheelParts(midi, [8, 8, 8, 8, 8, 8, 8, 8, 8]); at[2] *= Math.pow(2, p.C.shift); note = b.play("hammond", { midi: midi, vel: .8, dur: 1e6, release: .1 }, c.currentTime + .02, lp); if (note) { note.g.gain.cancelScheduledValues(0); note.g.gain.setValueAtTime(0, c.currentTime); note.g.gain.setTargetAtTime(.11, c.currentTime + .02, .4); all(function (x) { x.detune.value = cents; }); } S.note = note; }).catch(function () {});
    S.stop = function () { if (over) return; over = true; all(function (x) { try { x.stop(); } catch (e) {} }); if (bank) bank.setDest(lp, null); lp.disconnect(); }; return S;
  }

  D.make = function (c, type, o) {
    var out = c.createGain(), os = [], t0 = T[type], S = { out: out, os: os, tick: function () {}, harm: function () {}, stop: function () { os.forEach(function (x) { try { x.o.stop(); } catch (e) {} }); } };
    if (type === "organ") return organ(c, o, S); if (type === "bell") return bell(c, o, S);
    if (t0.frames) {   // sub, held tanpura: a table of waves, cross-faded along pos
      var TB = t0.table || t0.frames, up = (TB.length - 1) / 3, even = TB.map(function (f) { return evened(f[1]); }), gs = TB.map(function (f, k) { var x = c.createOscillator(), g = c.createGain(), dt = 0; x.frequency.value = o.hz; g.gain.value = 0; x.connect(g); g.connect(out); x.start(); os.push({ o: x, dt: dt }); return g; }), first = true;
      S.harm = function () { os.forEach(function (x, k) { x.o.setPeriodicWave(wave(c, kept(TB[k][1], o.q("harm"), o.keep))); }); }; S.harm();
      S.tick = function (t, pos) {
        if (type === "jawari") { var m = o.q("move"); pos = S.pos = Math.max(0, Math.min(3, pos + m * (.8 * Math.sin(t * (.71 + .09 * (o.j % 5)) + o.ph) + .3 * Math.sin(t * .23 + o.ph * 2)))); }   // each voice swells up and down the table in its own time, seven to nine seconds
        gs.forEach(function (g, k) { var v = Math.max(0, 1 - Math.abs(pos * up - k)) * even[k]; if (first) g.gain.value = v; else g.gain.setTargetAtTime(v, t, type === "sub" ? .3 : .12); }); first = false; if (type === "sub") out.gain.setTargetAtTime(1 - .3 * o.q("move") * (.5 + .5 * Math.sin(t * .35 + o.ph)), t, .3); };
      return S;
    }
    var P = pitch(c, o.hz); os.push({ o: P.o, dt: 0 });
    if (type === "throat") {
      var x = c.createOscillator(), body = c.createBiquadFilter(), bg = c.createGain(), N = c.createGain(), b1 = c.createBiquadFilter(), b2 = c.createBiquadFilter(), w = c.createGain(), now = null, step = 0, next = 0, set = function (n, tc) { var t = c.currentTime; N.gain.setTargetAtTime(n, t, tc); w.gain.setTargetAtTime(3.4 * Math.pow(n / 8, .7), t, tc); };
      x.frequency.value = 0; P.f.connect(x.frequency); P.d.connect(x.detune); S.harm = function () { x.setPeriodicWave(wave(c, kept(VOICE, o.q("harm"), o.keep))); }; S.harm();
      body.type = "lowpass"; body.frequency.value = 420; body.Q.value = 1; bg.gain.value = 1.3; x.connect(body); body.connect(bg); bg.connect(out);
      N.gain.value = 8; P.f.connect(N); [b1, b2].forEach(function (b) { b.type = "bandpass"; b.frequency.value = 0; b.Q.value = 14; N.connect(b.frequency); P.d.connect(b.detune); }); x.connect(b1); b1.connect(b2); b2.connect(w); w.gain.value = 3; w.connect(out); x.start();
      S.tick = function (t, pos) { if (t >= next) { next = t + 1.1 + Math.random() * 3; var far = o.q("move") * 3; step = Math.max(-far, Math.min(far, step + Math.round((Math.random() * 2 - 1) * 2.4))); }
        var i = Math.round(Math.max(0, Math.min(7, pos / 3 * 7 + step))); while (i > 0 && P.f.offset.value * LIST[i] > 5000) i--; if (LIST[i] !== now) { set(LIST[i], now == null ? .001 : .09); now = LIST[i]; } S.harmonic = now; };
      S.stop = function () { [x, P.f, P.d].forEach(function (n) { try { n.stop(); } catch (e) {} }); }; P.o.stop = S.stop; return S;
    }
    // tanpura: the voices are its strings, plucked in turn, then a rest as long as one string
    var rate = c.createGain(), live = null, last = -1; rate.gain.value = 1 / Tanpura.BASE; P.f.connect(rate); S.plucks = [];
    S.tick = function (t, pos) {
      var at = o.at(), iv = D.every(o.q("move")), per = iv * (at[1] + 1), when; if (at[0] < 0) return; when = (Math.ceil((t + .03) / per - at[0] / (at[1] + 1)) + at[0] / (at[1] + 1)) * per; if (when > t + .25 || when - last < iv * .6) return; last = when; S.plucks.push(when); if (S.plucks.length > 20) S.plucks.shift();
      var B = Tanpura.buffers(c, { harm: o.q("harm"), keep: o.keep }), bz = Math.max(0, Math.min(1, pos / 3)), v = .85 + Math.random() * .3, g = c.createGain(), hit = when + Math.random() * .025, old = live; g.gain.value = v; g.connect(out);
      var ns = B.map(function (b, k) { var s = c.createBufferSource(), m = c.createGain(); s.buffer = b; s.playbackRate.value = 0; rate.connect(s.playbackRate); P.d.connect(s.detune); m.gain.value = k ? Math.sin(bz * Math.PI / 2) : Math.cos(bz * Math.PI / 2); s.connect(m); m.connect(g); s.start(hit); return s; });
      if (old) { old.g.gain.setTargetAtTime(0, hit, .05); old.ns.forEach(function (s) { try { s.stop(hit + .4); } catch (e) {} }); } live = { g: g, ns: ns }; ns[0].onended = function () { rate.disconnect(ns[0].playbackRate); rate.disconnect(ns[1].playbackRate); P.d.disconnect(ns[0].detune); P.d.disconnect(ns[1].detune); g.disconnect(); }; };
    S.stop = function () { (live ? live.ns : []).concat([P.f, P.d]).forEach(function (n) { try { n.stop(); } catch (e) {} }); }; P.o.stop = S.stop; return S;
  };
})();
