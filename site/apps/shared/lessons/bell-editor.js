// bell-editor.js — reshape a bell and hear it: <div class="sk" data-w="belled"> (global BellEditor). A cross-section with handles, sliders for the
// same things, the partials with where they started. Load after ambient-kit.js, which lends its partial tables (window.AmbientBells).
//   BellEditor.rows() -> { ref, rows: [[ratio, level, T60 at ref, doublet split at ref]] }: the edited bell in the shape of ambient-kit.js's TEMPLE
//     tables, which the generator plays as "My bell" (mybell, ambient-kit.js), read again at every strike. Church bell and bowl add tc, as TEMPLE.bowl has it: contact time = tc[0] - tc[1] x hardness (s).
//   BellEditor.model(base, P) -> the partials now and at the start;  BellEditor.state() -> { base, v }, kept in localStorage bell-editor-v1.
// THE MODEL is an approximation, not a finite-element one. It starts from the partial table and moves each partial by simple rules:
//   frequency ~ thickness / diameter^2 * sqrt(E / density), the law for bending a ring or a thin shell. Every length doubled = an octave down, exactly.
//   How much of the thickness (lip or wall) and of the width (mouth, waist, shoulder) each partial feels comes from its mode numbers in sens():
//   (m, n) = 2m nodes round the rim and n nodal circles. The church bell's first five are the textbook ones; the rest and the temple bells' are
//   GUESSES, and so are all the weights in sens() and shape(). A singing bowl's modes are measured, all (m, 0), and the rule fits real bowls: Terwagne and Bush 2011
//   (Table 1) give frequency, radius and rim thickness of four, and frequency x radius^2 / thickness agrees within 4 %. Unchanged settings multiply everything by 1, so the starting bell is its table exactly.
(function () {
  "use strict";
  var KEY = "bell-editor-v1", NS = "http://www.w3.org/2000/svg", NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"], last = null;
  // sizes in metres, D = across the mouth, H = body without the hanging loop. Korean: 2.27 m across, 3.75 m high with its loop, walls 11-25 cm, 18.9 t
  // (Wikipedia; Visit Korea); its body height and the wall between are chosen to weigh about that. Church: height 3/4 of the mouth, shoulder 1/2 of it (US patent 10,777,182). Everything else here is an estimate, all of
  // the Japanese bell's sizes too. Bowl: 152 mm across and 563 g are measured (Inacio, Henrique and Antunes, bowl 2); its height and walls are chosen to weigh that. at = where it is struck (0 lip .. 1 top), w / s = waist and shoulder against the mouth, bow = the curve above the lip.
  var BASES = {
    korean: { name: "Korean temple bell", D: 2.27, H: 2.9, lip: .2, wall: .1, w: 1.02, s: .76, xs: .9, bow: .6, at: .22, how: "log", tc: [.015, .01], lx: .03, pw: .2, gap: 12, modes: [[2, 0], [3, 0], [2, 1], [3, 1], [4, 0], [4, 1], [5, 0]] },
    japanese: { name: "Japanese temple bell", D: 1.23, H: 1.55, lip: .11, wall: .055, w: .92, s: .82, xs: .88, bow: .7, at: .22, how: "log", tc: [.015, .01], lx: .03, pw: .2, gap: 12, modes: [[2, 0], [2, 0], [3, 0], [2, 1], [3, 1], [3, 1], [4, 0], [4, 1], [5, 0], [5, 0], [5, 1]] },
    church: { name: "Western church bell", D: 1.75, H: 1.35, lip: .135, wall: .05, w: .58, s: .5, xs: .88, bow: .3, at: .08, how: "clapper", tc: [.0034, .0022], lx: .08, pw: .16, gap: 4, modes: [[2, 0], [2, 1], [3, 1], [3, 1], [4, 1], [4, 1], [2, 2], [3, 2], [4, 2], [5, 1], [6, 1], [7, 1], [8, 1], [9, 1], [10, 1]] },
    bowl: { name: "Singing bowl", D: .152, H: .068, lip: .0034, wall: .0016, w: .97, s: .7, xs: .82, bow: .6, at: .1, how: "mallet", tc: [.0024, .0018], lx: .04, pw: .2, gap: 12, up: true, modes: [[2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [8, 0]],
      names: { mouth: "Rim", waist: "Middle", shoulder: "Base", lip: "Rim thickness" } }
  };
  // E (GPa) and density (kg/m3): rounded handbook values, from memory. ring = ring time against bronze: guesses (bronze loses little inside; a light metal gives its sound to the air sooner)
  var MATS = { bronze: ["Bell bronze", 100, 8600, 1, "#b98a4a"], steel: ["Steel", 205, 7850, .8, "#8b98a5"], iron: ["Cast iron", 110, 7200, .15, "#5f6468"], alu: ["Aluminium", 70, 2700, .35, "#c3ccd3"], glass: ["Glass", 70, 2500, .2, "#8fc7c0"], lead: ["Lead", 16, 11340, .02, "#77788a"] };
  var DEF = { size: 1, tall: 1, mouth: 1, waist: 1, shoulder: 1, lip: 1, wall: 1, mat: "bronze", asym: 1, ring: 1, hard: .5, weight: 1, at: null, rub: .3 };
  var LIM = { size: [.2, 2], tall: [.6, 1.6], mouth: [.7, 1.4], waist: [.7, 1.4], shoulder: [.6, 1.5], lip: [.4, 2.2], wall: [.4, 2.2], asym: [0, 5], ring: [.2, 3], hard: [0, 1], weight: [.25, 4], at: [0, .85], rub: [.1, 1.2] };
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function fin(x) { return typeof x === "number" && isFinite(x); }
  function table(base) {   // the starting partials. Church: the generator's own rule (100 s at 129 Hz, ring time falling as 1/f, pairs 1.2 cents apart) for a prime of 258 Hz
    var A = window.AmbientBells; if (base !== "church") return A.temple[base];
    return { ref: 258, rows: A.church("westminster").map(function (r) { return [r[0], r[1], 50 * r[2], 258 * r[0] * 1.2 * Math.LN2 / 1200]; }) };
  }
  // how the settings reach one mode (estimates). lip + wall = 1; radii + tall = 2: together the 1 / size law
  function sens(m, n) { var lip = clamp((n ? .3 : .6) + .1 * (m - 2), .2, .9), tall = clamp((n ? .5 : .15) / (m - 1), 0, .5), q = 2 - tall; return { lip: lip, wall: 1 - lip, tall: tall, mouth: q * lip, waist: q * (1 - lip) * .7, shoulder: q * (1 - lip) * .3 }; }
  // how far one mode moves at height x (0 lip .. 1 top), an estimate: biggest at the lip, still at its nodal circles
  function shape(m, n, x) { return .06 + .94 * Math.abs(Math.pow(1 - x, .3 * m) * (n ? Math.cos(Math.PI * x * (n === 1 ? 1.4 : 2.5)) : 1)); }
  function tcOf(B, h) { return B.tc[0] - B.tc[1] * h; }   // contact time by hardness, as in ambient-kit.js
  function clean(v, base) { var o = {}, B = BASES[base]; v = v || {}; Object.keys(DEF).forEach(function (k) { o[k] = k === "mat" ? (MATS[v[k]] ? v[k] : "bronze") : fin(v[k]) ? clamp(v[k], LIM[k][0], LIM[k][1]) : k === "at" ? B.at : DEF[k]; }); return o; }
  function model(base, v) {
    var B = BASES[base], T = table(base), P = clean(v, base), M = MATS[P.mat], cc = window.AmbientBells.contact, c0 = Math.sqrt(MATS.bronze[1] / MATS.bronze[2]), mk = Math.sqrt(M[1] / M[2]) / c0;
    var tc0 = tcOf(B, .5), tc = tcOf(B, P.hard) * Math.pow(P.weight, .4);   // Hertz: contact lasts as (striker's mass)^(2/5)
    return { ref: T.ref, tc0: tc0, tc: tc, ps: T.rows.map(function (r, i) {
      var q = B.modes[i], s = sens(q[0], q[1]), k = mk / P.size; ["lip", "wall"].forEach(function (x) { k *= Math.pow(P[x], s[x]); }); ["mouth", "waist", "shoulder", "tall"].forEach(function (x) { k *= Math.pow(P[x], -s[x]); });
      var f0 = T.ref * r[0], f = f0 * k, lv = r[1] * clamp(shape(q[0], q[1], P.at) / shape(q[0], q[1], B.at), 0, 4) * Math.sqrt(P.weight);
      return { f0: f0, f: f, l0: r[1], l: lv, a0: r[1] * cc(f0, tc0), a: lv * cc(f, tc), T0: r[2], T: Math.min(240, r[2] * Math.pow(k, -.8) * M[3] * P.ring), s0: r[3], s: r[3] * k * P.asym }; }) };   // ring time ~ f^-0.8, as in ambient-kit.js
  }
  function load() { var s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} var b = s && BASES[s.base] ? s.base : "korean"; return { base: b, v: clean(s && s.v, b) }; }
  function state() { return last || (last = load()); }
  function rows() {
    var S = state(), R = model(S.base, S.v), B = BASES[S.base], cc = window.AmbientBells.contact, i1 = 0; table(S.base).rows.forEach(function (r, i) { if (r[0] === 1) i1 = i; });
    var ref = R.ps[i1].f, o = { ref: ref, rows: R.ps.map(function (p) { return [p.f / ref, p.a / Math.max(1e-9, cc(p.f, R.tc0)), p.T, p.s]; }) }; if (B.how !== "log") o.tc = B.tc; return o;   // the striker is folded into the levels: the player applies its own contact()
  }
  function note(f) { var m = 69 + 12 * Math.log2(f / 440), n = Math.round(m), c = Math.round((m - n) * 100); return NAMES[(n % 12 + 12) % 12] + (Math.floor(n / 12) - 1) + (c ? (c > 0 ? " +" : " −") + Math.abs(c) : ""); }

  // the outline: [radius, height] from the lip to the top of the crown, outside and inside, in metres
  function outline(base, P) {
    var B = BASES[base], R = B.D / 2 * P.size, H = B.H * P.size * P.tall, M = R * P.mouth, W = R * B.w * P.waist, S = R * B.s * P.shoulder, lip = B.lip * P.size * P.lip, wall = B.wall * P.size * P.wall;
    var X = [0, .18, .45, .68, B.xs], Y = [M, W + (M - W) * B.bow, W, W + (S - W) * .4, S], T, out = [], i;
    if (B.how === "clapper") X[1] = .16;
    T = X.map(function (x, i) { var a = Math.max(0, i - 1), b = Math.min(4, i + 1); return (Y[b] - Y[a]) / (X[b] - X[a]); });
    function rad(x) { var i = 0; while (i < 3 && x > X[i + 1]) i++; var h = X[i + 1] - X[i], u = (x - X[i]) / h, a = u * u * (3 - 2 * u); return Y[i] * (1 - a) + Y[i + 1] * a + h * (T[i] * u * (1 - u) * (1 - u) - T[i + 1] * u * u * (1 - u)); }
    function thick(x) { var c = B.lx; return (wall + (lip - wall) * Math.exp(-Math.pow((x - c) / .13, 2))) * (B.how === "clapper" && x < c ? .45 + .55 * x / c : 1); }
    for (i = 0; i <= 44; i++) out.push([rad(B.xs * i / 44), H * B.xs * i / 44, thick(B.xs * i / 44)]);
    if (B.up) { var cx = Math.max(.3 * S, S + T[4] * (1 - B.xs)); for (i = 1; i <= 16; i++) { var u = i / 16; out.push([S * (1 - u) * (1 - u) + 2 * cx * u * (1 - u), H * (B.xs + (1 - B.xs) * (2 * u - u * u)), wall]); } }   // a bowl: the wall runs on smoothly into the base
    else for (i = 1; i <= 16; i++) { var a = i / 16 * Math.PI / 2; out.push([S * Math.cos(a), H * (B.xs + (1 - B.xs) * Math.sin(a)), wall]); }
    var inn = out.map(function (p, j) { var a = out[Math.max(0, j - 1)], b = out[Math.min(out.length - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return j ? [Math.max(0, p[0] - dy / l * p[2]), Math.max(0, p[1] + Math.min(0, dx / l * p[2]))] : [Math.max(0, p[0] - p[2]), 0]; }), vol = 0;
    for (i = 1; i < out.length; i++) vol += Math.PI * (out[i][0] + inn[i][0]) * (out[i][2] + out[i - 1][2]) / 2 * Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]);
    return { out: out, inn: inn, H: H, W: W, M: M, S: S, xs: B.xs, lip: lip, wall: wall, at: function (x) { return rad(Math.min(x, B.xs)); }, thick: thick, kg: vol * MATS[P.mat][2] };
  }

  function Editor(host) {
    var K = SynthKit.kit, el = K.el, button = K.button, w = K.Base(host, "Bell editor"), B, quiet = true, out = null, ring = null, iv = 0, tolls = true, auto = true, sayT = 0, drag = null, dots = [], rub = null, scale = 0, S0 = load(), rowEls = [];
    w.P.base = S0.base; B = BASES[S0.base]; last = S0;
    function sv(tag, at, box) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); if (box) box.appendChild(e); return e; }
    function len(m) { return m < .01 ? (m * 1000).toFixed(1) + " mm" : m >= 1 ? m.toFixed(2) + " m" : (m * 100).toFixed(m < .1 ? 1 : 0) + " cm"; }
    function P() { var o = {}; Object.keys(DEF).forEach(function (k) { o[k] = w.P[k]; }); return o; }
    // ---- the controls
    var top = el("div", "sk-presets"); top.appendChild(el("span", "sk-cl", "Start from")); w.body.insertBefore(top, w.ctls);
    var tabs = {}; Object.keys(BASES).forEach(function (b) { tabs[b] = button(top, BASES[b].name, function () { begin(b, null); hit(); }); tabs[b].title = "Go back to this bell as it was measured"; });
    w.ctls.remove(); var grid = el("div", "bed-grid"), left = el("div", "bed-pic"), right = el("div", "bed-ctls"); w.body.appendChild(grid); grid.appendChild(left); grid.appendChild(right);
    var svg = sv("svg", { "class": "bed-svg", role: "img", "aria-label": "The bell cut down the middle. Tap it to strike it; drag the dots to change its shape. The sliders do the same." }, left);
    var key = el("div", "bed-key"); key.innerHTML = '<span><i style="background:#2b9c90"></i>shape</span><span><i style="background:#d9822b"></i>thickness</span><span><i style="background:#7a5bc7"></i>where it is struck</span><span><i class="bed-dash"></i>the bell you started from</span>'; left.appendChild(key);
    var facts = el("p", "sk-info bed-facts"); left.appendChild(facts);
    var FMT = {
      size: function (v) { return "x" + v.toFixed(2); }, tall: function (v) { return len(B.H * v * w.P.size); }, mouth: function (v) { return len(B.D * v * w.P.size) + " across"; }, waist: function (v) { return len(B.D * B.w * v * w.P.size) + " across"; }, shoulder: function (v) { return len(B.D * B.s * v * w.P.size) + " across"; },
      lip: function (v) { return len(B.lip * v * w.P.size); }, wall: function (v) { return len(B.wall * v * w.P.size); }, asym: function (v) { return v < .02 ? "perfectly round: no beat" : "x" + v.toFixed(2); }, ring: function (v) { return "x" + v.toFixed(2); },
      hard: function (v) { return v < .3 ? "soft" : v < .7 ? "medium" : "hard"; }, weight: function (v) { return "x" + v.toFixed(2); }, at: function (v) { return v < .03 ? "at the " + (B.up ? "rim" : "lip") : Math.round(v * 100) + "% of the way " + (B.up ? "down" : "up"); }, rub: function (v) { return "a turn every " + (1 / v).toFixed(1) + " s"; } };
    var LAB = { size: "Size of everything", tall: "Height", mouth: "Mouth", waist: "Waist", shoulder: "Shoulder", lip: "Lip thickness", wall: "Wall thickness", asym: "Unevenness", ring: "Ring time", at: "Struck", hard: "Striker hardness", weight: "Striker weight", rub: "Rubbing speed" };
    function name(k) { return B.names && B.names[k] || LAB[k]; }
    function group(t) { var g = el("div", "sk-ctls"); g.appendChild(el("div", "sk-group sk-gl", t)); right.appendChild(g); return g; }
    function num(k, label, box, log) { w.num(k, { label: label, min: LIM[k][0], max: LIM[k][1], step: .01, log: log, value: S0.v[k], fmt: function (v) { return FMT[k](v); }, on: function () { changed(k); } }, box); }
    w.P.size = S0.v.size;
    var g = group("Size and shape"); num("size", LAB["size"], g, true); num("tall", LAB["tall"], g); num("mouth", LAB["mouth"], g); num("waist", LAB["waist"], g); num("shoulder", LAB["shoulder"], g);
    g = group("Metal"); num("lip", LAB["lip"], g); num("wall", LAB["wall"], g); w.pick("mat", "Material", Object.keys(MATS).map(function (m) { return [m, MATS[m][0]]; }), S0.v.mat, g, function () { changed("mat"); }); num("asym", LAB["asym"], g); num("ring", LAB["ring"], g);
    g = group("Strike"); num("at", LAB["at"], g); num("hard", LAB["hard"], g); num("weight", LAB["weight"], g, true); num("rub", LAB["rub"], g);
    // ---- buttons
    w.playLabel = "▶ Toll"; w.playBtn.textContent = w.playLabel;
    var sb = button(w.tools, "Strike", function () { hit(); }, "btn-outline-primary"); w.tools.insertBefore(sb, w.playBtn);
    w.tools.insertBefore(button(w.tools, "Strike the starting bell", function () { hit(true); }), w.playBtn);
    var rb = button(w.tools, "Rub the rim", function () { rubbing(!rub); }, "btn-outline-primary"); w.tools.insertBefore(rb, sb.nextSibling);
    var al = el("label", "bed-auto"), ab = el("input"); ab.type = "checkbox"; ab.checked = auto; ab.onchange = function () { auto = ab.checked; }; al.appendChild(ab); al.appendChild(document.createTextNode(" Strike after every change")); w.tools.insertBefore(al, w.playBtn);
    // ---- the partials
    var pc = sv("svg", { "class": "bed-plot", role: "img", "aria-label": "The bell's partials: frequency across, level up. Grey is the bell you started from. The table below has the numbers." }, w.body);
    var wrap = el("div", "bed-tw"), tb = el("table", "bed-t"), body = el("tbody"); tb.innerHTML = "<thead><tr><th>Partial</th><th>Note</th><th>Moved</th><th>Level</th><th>Rings</th><th>Beats</th></tr></thead>"; tb.appendChild(body); wrap.appendChild(tb); w.body.appendChild(wrap);
    w.body.appendChild(el("p", "sk-info", "Press a partial to hear it alone. Note: the nearest key, and how many cents above or below it. Moved: against the bell you started from. Level: as struck, against the loudest."));

    // ---- the sound: the same sum of decaying pairs of sines as the generator's bells
    function silence(tc) { if (!ring) return; var r = ring, c = SynthKit.ac(); ring = null; r.g.gain.setTargetAtTime(0, c.currentTime, tc); r.os.forEach(function (o) { try { o.stop(c.currentTime + tc * 8); } catch (e) {} }); }
    function strike(c, t, start, only) {
      silence(.04); var m = model(w.P.base, start ? {} : P()), pw = B.pw, g = c.createGain(), os = []; g.connect(out); ring = { g: g, os: os };
      function sine(f, a, T) { if (f > c.sampleRate * .45 || a < 1e-4) return; var o = c.createOscillator(), e = c.createGain(), at = B.how === "log" ? .006 : .003; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a, t + at); e.gain.setTargetAtTime(0, t + at, T / 6.9); o.frequency.value = f; o.connect(e); e.connect(g); o.start(t); o.stop(t + at + T * 1.2 + .05); o.onended = function () { e.disconnect(); }; os.push(o); }
      m.ps.forEach(function (p, i) { if (only != null && only !== i) return; var a = pw * (only != null ? .5 : p.a); sine(p.f - p.s / 2, a, p.T); sine(p.f + p.s / 2, a * .6, p.T); });
      if (B.how === "log" && only == null) { var h = start ? .5 : w.P.hard, n = Math.round(c.sampleRate * .08), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), s = c.createBufferSource(), lp = c.createBiquadFilter(), tg = c.createGain(); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4); s.buffer = b; lp.type = "lowpass"; lp.frequency.value = 500 + 900 * h; tg.gain.value = .12 * (.4 + h); s.connect(lp); lp.connect(tg); tg.connect(g); s.start(t); }   // the log's thud
      w.strikes = (w.strikes || 0) + 1; w.heard = m; svg.classList.remove("bed-hit"); void svg.getBoundingClientRect(); svg.classList.add("bed-hit");
    }
    function hit(start, only) { clearTimeout(sayT); sayT = 0; if (!w.running) { tolls = false; w.start(); tolls = true; } if (out) strike(SynthKit.ac(), SynthKit.ac().currentTime + .02, start, only); }
    // rubbing. Measured or simulated by Inacio, Henrique and Antunes (part 2): nearly all of it is mode (2, 0), it takes some 5-8 s to build up, and as the wave follows the stick round, a
    // listener hears it swell four times a turn. Terwagne and Bush 2011: exact harmonics of that mode join in. The levels, the depth of the swell and how speed changes the build-up are estimates.
    function hold(p, t) { var v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); }
    function rubbing(on) {
      var c = SynthKit.ac(), t; if (on === !!rub) return; if (!on) { var r = rub, T = r.T; rub = null; t = c.currentTime; hold(r.g.gain, t); r.g.gain.setTargetAtTime(0, t, T / 6.9); r.os.forEach(function (o) { o.stop(t + Math.min(T * 1.2, 60) + .1); }); r.ringing = true; w.rubbed = r; rubLook(); return; }
      if (!B.up) return; if (!w.running) { tolls = false; w.start(); tolls = true; } if (!out) return; silence(.3); hush(); t = c.currentTime;
      var g = c.createGain(), sw = c.createGain(), lfo = c.createOscillator(), dp = c.createGain(), R = { g: g, lfo: lfo, os: [lfo], ps: [] }; g.gain.value = 0; sw.gain.value = .7; dp.gain.value = .3; lfo.connect(dp); dp.connect(sw.gain); sw.connect(g); g.connect(out); lfo.start(t);
      [[0, 1, .3], [0, 2, .035], [0, 3, .018], [1, 1, .012]].forEach(function (x) { var o = c.createOscillator(), a = c.createGain(); a.gain.value = x[2]; o.connect(a); a.connect(sw); o.start(t); R.os.push(o); R.ps.push([o, x[0], x[1]]); }); R.os[1].onended = function () { g.disconnect(); };
      rub = R; tuneRub(true); g.gain.setValueAtTime(R.a * .01, t); g.gain.exponentialRampToValueAtTime(R.a * .8, R.up = t + 3.5 + 5 * w.P.rub); g.gain.setTargetAtTime(R.a, R.up, .5);   // it grows exponentially, then levels off (their figure 2)
      w.rubs = (w.rubs || 0) + 1; rubLook();
    }
    function tuneRub(first) { var c = SynthKit.ac(), t = c.currentTime, m = model(w.P.base, P()); rub.T = Math.max(.05, m.ps[0].T); var a = clamp(rub.T / 6, .02, 1); rub.ps.forEach(function (x) { var f = Math.min(c.sampleRate * .45, m.ps[x[1]].f * x[2]); if (first) x[0].frequency.value = f; else x[0].frequency.setTargetAtTime(f, t, .05); }); if (first) rub.lfo.frequency.value = 4 * w.P.rub; else rub.lfo.frequency.setTargetAtTime(4 * w.P.rub, t, .1); if (!first && a !== rub.a) { hold(rub.g.gain, t); rub.g.gain.setTargetAtTime(a, t, 1.5); } rub.a = a; }   // a dead metal hardly sings
    function hush() { var r = w.rubbed; w.rubbed = null; if (r) { var t = SynthKit.ac().currentTime; hold(r.g.gain, t); r.g.gain.setTargetAtTime(0, t, .1); r.os.forEach(function (o) { try { o.stop(t + 1); } catch (e) {} }); } }   // the last rubbing, still ringing
    function rubLook() { rb.hidden = !B.up; w.c.rub.el.style.display = B.up ? "" : "none"; rb.textContent = rub ? "Stop rubbing" : "Rub the rim"; rb.classList.toggle("sk-on", !!rub); rb.setAttribute("aria-pressed", String(!!rub)); }
    w.rubbing = rubbing; w.rubNow = function () { return rub; };
    w.strike = hit;
    w.onStart = function (c, o) { out = c.createGain(); out.gain.value = .9; out.connect(o); var T = tolls, next = c.currentTime + .1; if (T) iv = setInterval(function () { if (c.currentTime + .15 < next) return; strike(c, Math.max(next, c.currentTime + .01)); next = c.currentTime + B.gap; }, 50); return function () { clearTimeout(sayT); sayT = 0; clearInterval(iv); silence(.03); if (rub) rubbing(false); hush(); out = null; }; };
    // a change: draw now, save soon, and strike when the hand pauses, or at least every 0.45 s while it moves
    var sayAt = 0; function changed(k) { if (quiet) return; last = { base: w.P.base, v: P() }; draw(); clearTimeout(w.saveT); w.saveT = setTimeout(save, 200); if (rub) return tuneRub(); if (!auto || k === "rub") return; var now = Date.now(); if (!sayT) sayAt = now; clearTimeout(sayT); sayT = setTimeout(function () { hit(); }, Math.max(0, Math.min(110, sayAt + 450 - now))); }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(last)); } catch (e) {} }
    addEventListener("pagehide", function () { if (last) save(); });
    function begin(b, v) { clearTimeout(sayT); sayT = 0; if (rub) rubbing(false); hush(); quiet = true; w.P.base = b; B = BASES[b]; v = clean(v, b); w.P.size = v.size; Object.keys(DEF).forEach(function (k) { w.c[k].set(v[k]); w.P[k] = v[k]; }); quiet = false; Object.keys(LAB).forEach(function (k) { w.c[k].el.querySelector(".sk-cl").textContent = name(k); }); rubLook(); last = { base: b, v: P() }; scale = 0; draw(); save(); }
    w.begin = begin;

    // ---- the picture
    function path(pts, m, top) { return pts.map(function (p, i) { return (i ? "L" : "M") + (m.x + p[0] * m.s).toFixed(1) + " " + (m.y - (B.up ? top - p[1] : p[1]) * m.s).toFixed(1); }).join(""); }
    function both(a) { return a.map(function (p) { return [-p[0], p[1]]; }).concat(a.slice().reverse()); }
    function draw() {
      Object.keys(FMT).forEach(function (k) { var o = w.c[k].el.querySelector("output"); if (o) o.textContent = FMT[k](w.P[k]); });
      Object.keys(tabs).forEach(function (b) { tabs[b].classList.toggle("sk-on", b === w.P.base); tabs[b].setAttribute("aria-pressed", String(b === w.P.base)); });
      drawBell(); drawPartials();
    }
    function drawBell() {
      var W = svg.clientWidth, Ht = svg.clientHeight; if (!W) return; svg.setAttribute("viewBox", "0 0 " + W + " " + Ht);
      var o = outline(w.P.base, P()), o0 = outline(w.P.base, clean({}, w.P.base)), wide = Math.max(o.M, o.W, o.S) * 2; if (!drag || !scale) scale = Math.min((Ht - 78) / o.H, W * .6 / wide);   // the scale waits until a drag is over
      var s = scale, m = { x: W * .5, y: Ht - 26, s: s }, YY = function (h) { return m.y - (B.up ? o.H - h : h) * s; }, mat = MATS[w.P.mat], held = drag && drag.k; Array.prototype.slice.call(svg.childNodes).forEach(function (n) { if (!drag || n !== drag.el) svg.removeChild(n); });   // the dot under the finger stays in the page: a phone may lose the touch otherwise
      sv("line", { x1: 0, x2: W, y1: m.y + 10, y2: m.y + 10, "class": "bed-floor" }, svg);
      var px = Math.min(W - 24, m.x + wide / 2 * s + 60), ph = 1.7 * s; if (ph < Ht * 1.1) { var u = ph / 17, pg = sv("g", { "class": "bed-man", transform: "translate(" + px.toFixed(1) + " " + (m.y + 10) + ") scale(" + u.toFixed(3) + ")" }, svg); sv("circle", { cx: 0, cy: -15.8, r: 1.2 }, pg); sv("path", { d: "M-2 -14Q0 -14.8 2 -14L2.2 -8L1.4 -8L1.2 0L.2 0L0 -7L-.2 0L-1.2 0L-1.4 -8L-2.2 -8Z" }, pg); }
      sv("path", { d: path(both(o0.out), m, o0.H) + "Z", "class": "bed-ghost" }, svg);
      var hang = sv("g", { "class": "bed-hang" }, svg), ty = m.y - o.H * s; if (B.up) sv("rect", { x: m.x - o.S * s * .9, y: m.y - 1, width: o.S * s * 1.8, height: 11, rx: 5, "class": "bed-cush" }, svg); else sv("path", { d: "M" + (m.x - 9) + " " + (ty + 1) + "v-9a9 9 0 0 1 18 0v9" }, hang); if (w.P.base === "korean") sv("rect", { x: m.x + 14, y: ty - 16, width: 9, height: 19 }, hang);
      var tap = sv("g", { "class": "bed-bell" }, svg); sv("path", { d: path(both(o.out), m, o.H) + "Z", fill: mat[4], "fill-opacity": .22 }, tap); sv("path", { d: path(both(o.out), m, o.H) + path(both(o.inn), m, o.H) + "Z", fill: mat[4], "fill-rule": "evenodd", "class": "bed-wall" }, tap); tap.addEventListener("click", function () { hit(); }); sv("title", {}, tap).textContent = "Tap to strike";
      var rg = rub && sv("ellipse", { cx: m.x, cy: ty, rx: o.M * s + 7, ry: 7, "class": "bed-rub" }, svg); if (rg) rg.style.animationDuration = (1 / w.P.rub) + "s";
      // the striker: a log outside, or a clapper inside
      var ax = Math.min(w.P.at, 1), ay = YY(ax * o.H), ar = o.at(ax) * s, r = clamp(9 * Math.pow(w.P.weight, .33), 6, 16), hx;
      if (B.how === "log") { hx = m.x - ar - 5; sv("rect", { x: hx - 54, y: ay - r, width: 54, height: r * 2, rx: 4, "class": "bed-log" }, svg); sv("path", { d: "M" + (hx - 14) + " " + (ay - r) + "V8M" + (hx - 42) + " " + (ay - r) + "V8", "class": "bed-rope" }, svg); hx -= 8; }
      else if (B.up) { r = clamp(11 * Math.pow(w.P.weight, .33), 7, 17); hx = m.x - ar - r - 2; sv("path", { d: "M" + hx + " " + ay + "l-52 -46", "class": "bed-rod" }, svg); sv("circle", { cx: hx, cy: ay, r: r, "class": "bed-log" }, svg); }
      else { hx = m.x + ar - o.thick(ax) * s - r - 1; sv("path", { d: "M" + m.x + " " + (ty + o.wall * s) + "L" + hx + " " + ay, "class": "bed-rod" }, svg); sv("circle", { cx: hx, cy: ay, r: r, "class": "bed-log" }, svg); }
      // the handles. val(x, y in metres from the middle of the mouth) -> the setting
      dots = []; function dot(k, X, Y, cls, val) { var g = sv("g", { "class": "bed-h " + cls + (held === k ? " bed-on" : ""), "data-k": k }, svg); sv("circle", { cx: X, cy: Y, r: 20, "class": "bed-grab" }, g); sv("circle", { cx: X, cy: Y, r: 7 }, g); sv("title", {}, g).textContent = name(k);
        dots.push({ k: k, X: X, Y: Y, g: g, val: val, m: m }); if (held === k) sv("text", { x: clamp(X, 60, W - 60), y: Math.max(16, Y - 16), "class": "bed-say", "text-anchor": "middle" }, svg).textContent = name(k) + ": " + FMT[k](w.P[k]); }
      var R = B.D / 2 * w.P.size;
      dot("mouth", m.x + o.M * s, YY(0), "bed-s", function (x) { return x / R; }); dot("waist", m.x + o.W * s, YY(.45 * o.H), "bed-s", function (x) { return x / R / B.w; }); dot("shoulder", m.x + o.S * s, YY(o.xs * o.H), "bed-s", function (x) { return x / R / B.s; }); dot("tall", m.x, ty, "bed-s", function (x, y) { return y / (B.H * w.P.size); });
      var lx = B.lx, lr = o.at(lx), wr = o.at(.56), side = -1;   // on the left wall, away from the shape dots
      dot("lip", m.x + side * (lr - o.lip) * s, YY(lx * o.H), "bed-w", function (x) { return (lr - Math.abs(x)) / (B.lip * w.P.size); }); dot("wall", m.x + side * (wr - o.wall) * s, YY(.56 * o.H), "bed-w", function (x) { return (wr - Math.abs(x)) / (B.wall * w.P.size); });
      dot("at", hx, ay, "bed-a", function (x, y) { return (B.up ? o.H - y : y) / o.H; });
      var bar = [5, 2, 1, .5, .2, .1, .05, .02, .01].filter(function (x) { return x * s < 90; })[0] || .005; sv("path", { d: "M10 " + (Ht - 5) + "v-5h" + bar * s + "v5", "class": "bed-bar" }, svg); sv("text", { x: 14 + bar * s, y: Ht - 5, "class": "bed-num" }, svg).textContent = len(bar);
      var kg = o.kg; facts.textContent = "About " + (kg >= 1e4 ? Math.round(kg / 1000) + " tonnes" : kg >= 1000 ? (kg / 1000).toFixed(1) + " tonnes" : kg >= 10 ? Math.round(kg) + " kg" : kg >= 1 ? kg.toFixed(1) + " kg" : Math.round(kg * 1000) + " g") + " of " + mat[0].toLowerCase() + "." + (ph < Ht * 1.1 ? " The figure is 1.7 m tall." : ""); w.kg = kg;
    }
    svg.addEventListener("pointerdown", function (e) {   // on a small screen the dots' reach overlaps: the nearest one is meant
      if (!e.target.closest(".bed-h")) return; e.preventDefault(); var b = svg.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, n = dots.slice().sort(function (p, q) { return Math.hypot(p.X - x, p.Y - y) - Math.hypot(q.X - x, q.Y - y); })[0];
      drag = { k: n.k, el: e.target.closest(".bed-h"), id: e.pointerId, dx: n.X - x, dy: n.Y - y, val: n.val, m: n.m }; svg.setPointerCapture(e.pointerId); drag.el.style.opacity = 0; drawBell(); });
    svg.addEventListener("pointermove", function (e) { if (!drag || e.pointerId !== drag.id) return; var b = svg.getBoundingClientRect(), k = drag.k, x = (e.clientX - b.left + drag.dx - drag.m.x) / drag.m.s, y = (drag.m.y - (e.clientY - b.top + drag.dy)) / drag.m.s, v = clamp(drag.val(x, y), LIM[k][0], LIM[k][1]); w.c[k].set(Math.round(v * 100) / 100); });
    svg.addEventListener("touchmove", function (e) { if (drag) e.preventDefault(); }, { passive: false });
    function drop() { if (!drag) return; drag = null; drawBell(); } svg.addEventListener("pointerup", drop); svg.addEventListener("pointercancel", drop);
    // ---- the partials: a picture and a table
    function drawPartials() {
      var R = model(w.P.base, P()), W = pc.clientWidth, H = pc.clientHeight, mx = 1e-9, m0 = 1e-9; w.now = R; R.ps.forEach(function (p) { mx = Math.max(mx, p.a); m0 = Math.max(m0, p.a0); }); function db(a) { return 20 * Math.log10(Math.max(1e-6, a)); }
      if (W) { pc.setAttribute("viewBox", "0 0 " + W + " " + H); pc.textContent = ""; var lo = Math.log(20), hi = Math.log(8000), X = function (f) { return 12 + (W - 24) * clamp((Math.log(f) - lo) / (hi - lo), 0, 1); }, Y = function (d) { return 20 + (H - 42) * clamp(-d / 60, 0, 1); }, base = H - 22;
        [50, 100, 200, 500, 1000, 2000, 5000].forEach(function (f) { sv("line", { x1: X(f), x2: X(f), y1: 8, y2: base, "class": "bed-tick" }, pc); sv("text", { x: X(f), y: H - 7, "class": "bed-num", "text-anchor": "middle" }, pc).textContent = f < 1000 ? f : f / 1000 + "k"; }); sv("text", { x: 14, y: H - 7, "class": "bed-num" }, pc).textContent = "Hz";
        R.ps.forEach(function (p) { var x0 = X(p.f0), y0 = Y(db(p.a0 / m0)); if (y0 >= base) return; sv("line", { x1: x0, x2: x0, y1: base, y2: y0, "class": "bed-p0" }, pc); sv("circle", { cx: x0, cy: y0, r: 3.5, "class": "bed-p0" }, pc); });
        R.ps.forEach(function (p) { var x = X(p.f), y = Y(db(p.a / mx)); if (y >= base) return; sv("line", { x1: x, x2: x, y1: base, y2: y, "class": "bed-p1" }, pc); sv("circle", { cx: x, cy: y, r: 4, "class": "bed-p1" }, pc); }); }
      if (rowEls.length !== R.ps.length) { body.textContent = ""; rowEls = R.ps.map(function (p, i) { var tr = el("tr"), td = [0, 1, 2, 3, 4, 5].map(function () { return tr.appendChild(el("td")); }), b = button(td[0], "", function () { hit(false, i); }, "btn-outline-secondary"); body.appendChild(tr); return { b: b, td: td }; }); }
      R.ps.forEach(function (p, i) { var e = rowEls[i], c = Math.round(1200 * Math.log2(p.f / p.f0)), d = db(p.a / mx); e.b.textContent = (p.f < 100 ? p.f.toFixed(1) : Math.round(p.f)) + " Hz"; e.b.setAttribute("aria-label", "Hear the partial at " + e.b.textContent); e.td[1].textContent = note(p.f); e.td[2].textContent = c ? (c > 0 ? "+" : "−") + Math.abs(c) + " cents" : "–"; e.td[3].textContent = d > -.05 ? "loudest" : d < -60 ? "silent" : "−" + Math.abs(d).toFixed(0) + " dB"; e.td[4].textContent = (p.T < 10 ? p.T.toFixed(1) : Math.round(p.T)) + " s"; e.td[5].textContent = p.s < .005 ? "no" : p.s < 1 ? "every " + (1 / p.s).toFixed(1) + " s" : p.s.toFixed(1) + " a second"; });
    }
    if (window.ResizeObserver) new ResizeObserver(function () { drawBell(); drawPartials(); }).observe(svg);
    begin(S0.base, S0.v); return w;
  }

  var css = document.createElement("style");
  css.textContent = ".bed-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:.4rem 1.2rem}@media(max-width:700px){.bed-grid{grid-template-columns:minmax(0,1fr)}}" +
    ".bed-svg{display:block;width:100%;height:430px;border:1px solid var(--site-border);border-radius:6px;background:var(--site-bg)}@media(max-width:700px){.bed-svg{height:340px}}" +
    ".bed-ctls .sk-ctls{grid-template-columns:repeat(auto-fill,minmax(8.5rem,1fr))}.bed-ctls .sk-group:first-child{border-top:0;padding-top:0}.bed-facts{margin:.2rem 0}" +
    ".bed-key{display:flex;flex-wrap:wrap;gap:.1rem .9rem;font-size:.8rem;color:var(--site-ink-2);margin-top:.3rem}.bed-key i{display:inline-block;width:.65rem;height:.65rem;border-radius:50%;margin-right:.3rem}.bed-key .bed-dash{width:1.1rem;height:0;border-radius:0;border-top:2px dashed var(--site-ink-3);vertical-align:middle}" +
    ".bed-floor,.bed-bar,.bed-rope{stroke:var(--site-ink-3);fill:none}.bed-rope{stroke-opacity:.5}.bed-man{fill:var(--site-border)}.bed-ghost{fill:none;stroke:var(--site-ink-3);stroke-width:1.5;stroke-dasharray:5 4}.bed-hang{fill:none;stroke:var(--site-ink-2);stroke-width:3}" +
    ".bed-bell{cursor:pointer;-webkit-tap-highlight-color:transparent}.bed-wall{stroke:var(--site-ink-2);stroke-width:1.2;stroke-linejoin:round}.bed-hit .bed-wall{animation:bed-hit .5s}@keyframes bed-hit{0%{stroke:var(--site-accent);stroke-width:4}}@media(prefers-reduced-motion:reduce){.bed-hit .bed-wall{animation:none}}" +
    ".bed-log{fill:#a98f6d;stroke:#6b5638}.bed-cush{fill:#9c4a3c}.bed-rub{fill:none;stroke:#7a5bc7;stroke-width:3;stroke-dasharray:26 14;animation:bed-rub 3s linear infinite}@keyframes bed-rub{to{stroke-dashoffset:-400}}@media(prefers-reduced-motion:reduce){.bed-rub{animation:none}}.bed-rod{stroke:#6b5638;stroke-width:3}.bed-h{cursor:grab;touch-action:none}.bed-h circle{stroke:#fff;stroke-width:2;touch-action:none}.bed-h .bed-grab{fill:transparent;stroke:none}.bed-s{fill:#2b9c90}.bed-w{fill:#d9822b}.bed-a{fill:#7a5bc7}.bed-on circle:last-of-type,.bed-h:hover circle:last-of-type{stroke:var(--site-ink)}" +
    ".bed-say{font:600 13px var(--font-mono);fill:var(--site-ink);paint-order:stroke;stroke:var(--site-bg);stroke-width:5px}.bed-num{font:11px var(--font-mono);fill:var(--site-ink-2)}" +
    ".bed-plot{display:block;width:100%;height:170px;border:1px solid var(--site-border);border-radius:6px;background:var(--site-bg);margin:.6rem 0 .4rem}.bed-tick{stroke:var(--site-border)}.bed-p0{stroke:var(--site-ink-3);fill:var(--site-bg);stroke-width:1.5}.bed-p1{stroke:#2b9c90;fill:#2b9c90;stroke-width:2.5}" +
    ".bed-tw{overflow-x:auto}.bed-t{border-collapse:collapse;font-size:.82rem;width:100%}.bed-t th{text-align:left;font-weight:500;color:var(--site-ink-2)}.bed-t th,.bed-t td{padding:2px 8px 2px 0;white-space:nowrap;border-bottom:1px solid var(--site-border-soft)}.bed-t td{font-family:var(--font-mono);font-size:.78rem}.bed-t .btn{min-width:5rem;text-align:left;padding:.05rem .4rem}.bed-auto{font-size:.82rem;display:inline-flex;gap:.3rem;align-items:center}" +
    "#bell-editor{max-width:64rem}#bell-editor>p{max-width:46rem}";
  document.head.appendChild(css);
  window.BellEditor = { rows: rows, model: model, state: state, table: table, outline: outline, BASES: BASES, MATS: MATS };
  if (window.SynthKit) SynthKit.kinds.belled = Editor;
})();
