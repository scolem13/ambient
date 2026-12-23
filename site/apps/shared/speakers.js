// speakers.js: what the person is listening on (the navbar's Speakers button), and the sound fitted to it. A plain global, loaded in
// the head of every page (_includes/head.html), so any sound source can ask before it builds its output.
//
// The choice is one site-wide setting (localStorage "speakers"), like the notation size. It changes nothing by itself: a tool that
// wants to fit its sound puts Speakers.fit(ctx) in its output, and a page can warn with Speakers.canHear(hz).
//
//   Speakers.get() -> { kind, label, lowHz, measured, help }   lowHz = the lowest pitch that comes out (0 = all of it); measured = from
//        the hearing check, not the kind's estimate; help 0..1 = how much Bass help (Speakers panel; 0 = sound left alone)
//   Speakers.set({ kind?, lowHz?, measured?, help? })          saves and tells every listener (and other tabs)
//   Speakers.onChange(fn)                                       fn(state) after each change
//   Speakers.canHear(hz) -> bool                                false when hz is below what the speakers play
//   Speakers.fit(ctx) -> { input, output, update(), dispose() }  put between a tool's mix and its limiter: input -> ... -> output.
//        Below lowHz: the sound is high-passed (the speaker can't play it, and pushing it only makes the cone buzz and eats loudness),
//        and a copy of the low part is put through a curve that makes its harmonics (2, 3, 4 x the pitch), which the speaker CAN play;
//        the ear hears the missing fundamental from them (the "missing fundamental": the trick phone and laptop makers use). With
//        lowHz 0 or help 0 it passes the sound unchanged. Follows changes live.
//   Speakers.KINDS, Speakers.MODELS                             the choices; add classroom models to MODELS: { id, label, lowHz, note }
//   Speakers.buildPanel(host)                                   the panel (choices, the hearing check, Bass help); practice-widgets.js
//
// The lowHz figures for kinds are rough estimates of typical devices, not measurements of any model; the hearing check replaces them.
(function (global) {
  "use strict";
  var KEY = "speakers";
  var KINDS = [
    { id: "", label: "Not set", lowHz: 0, note: "Sound is left as it is." },
    { id: "headphones", label: "Headphones", lowHz: 0, note: "Over-ear or sealed in-ear: they play nearly everything." },
    { id: "earbuds", label: "Earbuds (loose)", lowHz: 90, note: "Buds that sit loosely lose the lowest notes." },
    { id: "laptop", label: "Laptop or Chromebook speakers", lowHz: 180, note: "Little or nothing below about 180 Hz (the G below middle C)." },
    { id: "tablet", label: "Tablet speakers", lowHz: 220, note: "Little below about 220 Hz." },
    { id: "phone", label: "Phone speaker", lowHz: 320, note: "Little below about 320 Hz: no bass at all." },
    { id: "bluetooth", label: "Small Bluetooth speaker", lowHz: 110, note: "Some bass, little below about 110 Hz." },
    { id: "room", label: "Classroom or hi-fi speakers", lowHz: 55, note: "Most of the bass; the lowest octave may be weak." },
    { id: "full", label: "Studio monitors / subwoofer", lowHz: 0, note: "Everything." }
  ];
  var MODELS = [];   // classroom models go here: { id: "m:...", label, lowHz, note }
  var subs = [], fits = [];
  function all() { return KINDS.concat(MODELS); }
  function kindOf(id) { var l = all(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return KINDS[0]; }
  function load() {
    var s = null; try { s = JSON.parse(global.localStorage.getItem(KEY) || "null"); } catch (e) {}
    s = s && typeof s === "object" ? s : {};
    var k = kindOf(s.kind || "");
    return { kind: k.id, label: k.label, lowHz: s.measured ? +s.lowHz || 0 : k.lowHz, measured: !!s.measured, help: s.help == null ? 1 : Math.max(0, Math.min(1, +s.help)) };
  }
  var state = load();
  function get() { return Object.assign({}, state); }
  function tell() { fits = fits.filter(function (f) { return f.ctx.state !== "closed"; }); fits.forEach(function (f) { f.update(); }); subs.slice().forEach(function (f) { try { f(get()); } catch (e) {} }); }
  function set(o) {
    o = o || {};
    var n = Object.assign({}, state, o);
    if (o.kind != null && o.measured == null) { n.measured = false; }
    var k = kindOf(n.kind); n.label = k.label; if (!n.measured) n.lowHz = k.lowHz;
    state = n;
    try { global.localStorage.setItem(KEY, JSON.stringify({ kind: n.kind, lowHz: n.lowHz, measured: n.measured, help: n.help })); } catch (e) {}
    tell();
  }
  function onChange(f) { subs.push(f); }
  function canHear(hz) { return !state.lowHz || hz >= state.lowHz * 0.85; }
  if (global.addEventListener) global.addEventListener("storage", function (e) { if (e.key === KEY) { state = load(); tell(); } });

  // ---- the fitting chain ----
  var CURVE = null;
  function curve() {   // a half-wave rectifier: harmonics 2, 4, 6 x the pitch (and the pitch itself, high-passed away after), in proportion to the level, so quiet bass stays quiet
    if (CURVE) return CURVE;
    var n = 4097, a = new Float32Array(n);
    for (var i = 0; i < n; i++) { var x = i / (n - 1) * 2 - 1; a[i] = Math.max(0, x); }
    return (CURVE = a);
  }
  function fit(ctx) {
    var input = ctx.createGain(), output = ctx.createGain();
    var hp1 = ctx.createBiquadFilter(), hp2 = ctx.createBiquadFilter();
    var lo1 = ctx.createBiquadFilter(), lo2 = ctx.createBiquadFilter(), drive = ctx.createGain(), tilt = ctx.createBiquadFilter(), ws = ctx.createWaveShaper();
    var hh1 = ctx.createBiquadFilter(), hh2 = ctx.createBiquadFilter(), top = ctx.createBiquadFilter(), amt = ctx.createGain();
    [hp1, hp2, hh1, hh2].forEach(function (f) { f.type = "highpass"; f.Q.value = .707; });
    [lo1, lo2, top].forEach(function (f) { f.type = "lowpass"; f.Q.value = .707; });
    tilt.type = "lowshelf"; tilt.gain.value = 15; ws.curve = curve(); ws.oversample = "2x"; drive.gain.value = 1;
    input.connect(hp1); hp1.connect(hp2); hp2.connect(output);
    input.connect(lo1); lo1.connect(lo2); lo2.connect(tilt); tilt.connect(drive); drive.connect(ws); ws.connect(hh1); hh1.connect(hh2); hh2.connect(top); top.connect(amt); amt.connect(output);
    var f = {
      input: input, output: output, ctx: ctx,
      update: function () {
        var lo = state.lowHz, h = state.help, on = lo > 0 && h > 0, t = ctx.currentTime;
        hp1.frequency.setTargetAtTime(on ? lo * .5 : 10, t, .05); hp2.frequency.setTargetAtTime(on ? lo * .5 : 10, t, .05);
        lo1.frequency.setTargetAtTime(on ? lo * .65 : 100, t, .05); lo2.frequency.setTargetAtTime(on ? lo * .65 : 100, t, .05);
        hh1.frequency.setTargetAtTime(on ? lo : 100, t, .05); hh2.frequency.setTargetAtTime(on ? lo : 100, t, .05);
        tilt.frequency.setTargetAtTime(on ? lo * .45 : 50, t, .05);   // the lowest notes lose most: they get more
        top.frequency.setTargetAtTime(on ? Math.min(lo * 5, 4000) : 400, t, .05);
        amt.gain.setTargetAtTime(on ? 1.8 * h : 0, t, .05);
      },
      dispose: function () { fits = fits.filter(function (x) { return x !== f; }); try { input.disconnect(); output.disconnect(); } catch (e) {} }
    };
    f.update(); fits.push(f);
    return f;
  }

  // ---- the panel ----
  var TONES = [40, 55, 80, 110, 160, 220, 320];
  var NOTE = { 40: "E1, a bass guitar's low E", 55: "A1", 80: "E2, a guitar's low E", 110: "A2", 160: "E3", 220: "A3", 320: "E4" };
  var tctx = null;
  function tone(hz) {
    var A = global.AudioContext || global.webkitAudioContext; if (!A) return;
    if (!tctx || tctx.state === "closed") { tctx = new A(); if (global.AudioTap) global.AudioTap.register(tctx, tctx.destination, "Speakers check"); }
    if (tctx.state === "suspended") tctx.resume();
    var o = tctx.createOscillator(), g = tctx.createGain(), t = tctx.currentTime + .03;
    o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + .15); g.gain.setValueAtTime(.35, t + 1.6); g.gain.linearRampToValueAtTime(0, t + 1.8);
    o.connect(g); g.connect(tctx.destination); o.start(t); o.stop(t + 1.9);
  }
  function buildPanel(host) {
    host.innerHTML = "";
    var d = document, wrap = d.createElement("div"); wrap.className = "spk-panel";
    wrap.innerHTML =
      '<p class="pw-note" style="margin-top:0">What are you listening on? The site fits its sound to it: small speakers can’t play low notes, so the Backing Track and the Ambient Generator move the bass up to where they can be heard. Every page and tab uses the same choice.</p>' +
      '<label class="pw-note" style="display:block;margin:0 0 .2rem">Listening on</label><select class="form-select form-select-sm spk-kind" aria-label="Listening on"></select>' +
      '<p class="pw-note spk-what" aria-live="polite"></p>' +
      '<details class="spk-check"><summary>Check by ear (20 seconds)</summary>' +
      '<p class="pw-note">Set the volume where you’ll use it. Play each tone, starting from the top, and tick the ones you can hear. The lowest ticked is used.</p><div class="spk-tones"></div></details>' +
      '<label class="pw-note" style="display:block;margin:.6rem 0 .1rem">Bass help <output class="spk-hv"></output></label>' +
      '<input type="range" class="spk-help" min="0" max="1" step=".05" aria-label="Bass help" style="width:100%">' +
      '<p class="pw-note" style="margin-bottom:0">Turn Bass help off for lessons about the sound itself, where you want to hear what the speakers really do.</p>';
    host.appendChild(wrap);
    var sel = wrap.querySelector(".spk-kind"), what = wrap.querySelector(".spk-what"), help = wrap.querySelector(".spk-help"), hv = wrap.querySelector(".spk-hv"), tones = wrap.querySelector(".spk-tones");
    function opts() {
      sel.innerHTML = ""; all().forEach(function (k) { var o = d.createElement("option"); o.value = k.id; o.textContent = k.label; sel.appendChild(o); });
      var m = d.createElement("option"); m.value = "__measured"; m.textContent = "Checked by ear"; sel.appendChild(m);
    }
    var ticks = {};
    TONES.slice().reverse().forEach(function (hz) {
      var row = d.createElement("div"); row.className = "spk-tone";
      var b = d.createElement("button"); b.type = "button"; b.className = "btn btn-sm btn-outline-secondary"; b.textContent = "▶ " + hz + " Hz";
      b.addEventListener("click", function () { tone(hz); });
      var l = d.createElement("label"); l.className = "pw-check"; var c = d.createElement("input"); c.type = "checkbox"; ticks[hz] = c;
      l.appendChild(c); l.appendChild(d.createTextNode(" I hear it (" + NOTE[hz] + ")"));
      c.addEventListener("change", function () {
        var low = 0; TONES.forEach(function (t) { if (!low && ticks[t].checked) low = t; });
        if (low) set({ kind: state.kind, lowHz: low === 40 ? 0 : low, measured: true });
      });
      row.appendChild(b); row.appendChild(l); tones.appendChild(row);
    });
    function show() {
      var s = get(); sel.value = s.measured ? "__measured" : s.kind;
      what.textContent = (s.measured ? "Checked by ear: " : (kindOf(s.kind).note + " ")) + (s.lowHz ? "lowest pitch about " + s.lowHz + " Hz" + (s.measured ? "." : " (an estimate for this kind of speaker).") : s.measured ? "you hear the lowest tone, so nothing is changed." : "");
      help.value = s.help; hv.textContent = Math.round(s.help * 100) + "%";
    }
    opts(); show();
    sel.addEventListener("change", function () { if (sel.value === "__measured") { wrap.querySelector(".spk-check").open = true; return; } set({ kind: sel.value }); });
    help.addEventListener("input", function () { set({ help: +help.value }); });
    onChange(show);
  }

  global.Speakers = { get: get, set: set, onChange: onChange, canHear: canHear, fit: fit, KINDS: KINDS, MODELS: MODELS, buildPanel: buildPanel };
})(typeof window !== "undefined" ? window : globalThis);
