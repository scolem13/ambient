// outside — rain made of single drops, crickets, frogs and birds, all by synthesis, and a night that passes by itself.
// A drop on water rings like a bubble: a sine that dies away and rises a little (the model in van den Doel, "Physically based models for liquid sounds",
// 2005; the damping numbers here are from memory). Crickets chirp by temperature (Dolbear's law: °C = chirps a minute / 7 + 3). The birds are made up.
(function () {
  "use strict";
  /*DSP*/
  function code() {
    class AmbOutside extends AudioWorkletProcessor {
      constructor() {
        super(); this.q = { rain: 0, on: 0, surface: "pond", crickets: 0, temp: 20, frogs: 0, birds: 0 }; this.s = { rain: 0, crickets: 0, frogs: 0, birds: 0 }; this.tune = null; this.v = []; this.ev = []; this.n = 0; this.alive = true;
        const R = Math.random, pan = i => { const p = (i + .3 + .4 * R()); return p - Math.floor(p); };
        this.cr = [0, 1, 2, 3, 4, 5].map(i => ({ p: [.18, .8, .4, .95, .05, .62][i], d: [.8, .5, .33, .25, .4, .18][i], f: 4200 + 850 * R() + i * 40, rate: .94 + .12 * R(), t: R() * .4, ph: 0, k: 0, bout: R() < .7, left: 8 + 25 * R(), g: 0, on: false }));
        this.fr = [0, 1, 2, 3, 4, 5, 6].map(i => ({ p: [.3, .7, .12, .88, .5, .22, .6][i], d: [.6, .45, .3, .5, .22, .28, .16][i], low: i === 3 || i === 6, f: i === 3 ? 390 : i === 6 ? 330 : 2550 + 620 * R(), next: .5 + 4 * R(), t: -1, ph: 0, g: 0, a: 0 }));
        this.bi = [0, 1, 2, 3].map(i => ({ p: [.35, .78, .1, .55][i], d: [.7, .45, .35, .25][i], next: 1 + 6 * R(), song: this.song(i), k: -1, t: 0, ph: 0, vp: 0, g: 0 }));
        this.port.onmessage = e => { const m = e.data; if (m.kill) { this.alive = false; return; } if ("tune" in m) this.tune = m.tune; Object.keys(this.q).forEach(k => { if (k in m) this.q[k] = m[k]; }); if (m.cut) this.cut = true; };
      }
      // a bird's own phrase: 3 to 7 notes it keeps, each a whistle, a slide, a trill or a warble
      song(i) { const R = Math.random, c = [3100, 4300, 2300, 5000][i], o = []; for (let k = 3 + Math.floor(R() * 4); k > 0; k--) { const f = c * Math.pow(2, (R() - .5) * .9), y = R(); o.push(y < .35 ? { f0: f, f1: f * (.97 + .06 * R()), d: .12 + .25 * R(), w: 0 } : y < .65 ? { f0: f, f1: f * (R() < .5 ? .7 : 1.35), d: .07 + .12 * R(), w: 0 } : y < .85 ? { f0: f, f1: f, d: .035, w: 0, rep: 4 + Math.floor(R() * 6) } : { f0: f, f1: f * .92, d: .25 + .25 * R(), w: .06, wr: 22 + 16 * R() }); o[o.length - 1].gap = .04 + .1 * R() * (k === 2 ? 2 : 1); } return o; }
      drop(delay) {
        const R = Math.random, sr = sampleRate, S = this.q.surface, pan = R(), l = Math.cos(pan * 1.57), r = Math.sin(pan * 1.57), far = .25 + .75 * R() * R(), V = this.v; if (V.length > 160) return;
        const add = (f, dk, a, rise, n, nd, bp, att) => V.push({ d: delay, ph: 0, w: 2 * Math.PI * f / sr, up: 2 * Math.PI * f / sr * rise / sr, a: 0, A: a, at: 1 - Math.exp(-1 / (sr * (att || .0007))), e: 1, k: Math.exp(-dk / sr), n: n, nk: Math.exp(-nd / sr), c: Math.min(1.2, 2 * Math.sin(Math.PI * Math.min(bp, sr / 7) / sr)), lo: 0, b: 0, l, r });
        const near = (f, list) => { let b = f, x = 9; list.forEach(h => { let y = h; while (y < f / 1.41) y *= 2; while (y > f * 1.41) y /= 2; const z = Math.abs(Math.log(y / f)); if (z < x) { x = z; b = y; } }); return b; };
        let show = far;
        if (S === "pond") { const mm = .9 * Math.pow(6.5, Math.pow(R(), 1.6)); let f = 3200 / mm, rr = mm / 1000, dk = .13 / rr + .0072 * Math.pow(rr, -1.5), rise = .1 * dk; if (this.tune) { f = near(f, this.tune); dk = Math.min(dk * .5, 26); rise = .01 * dk; } const a = (this.tune ? .2 : .34) * far * Math.pow(mm / 5.9, .6); add(f, dk, a, rise, .05 * far, 900, 5200); show = far * mm / 5; }
        else if (S === "leaves") { const a = far * (.5 + .5 * R()); add(150 + 260 * R(), 130, .10 * a, 0, .42 * a, 170 + 260 * R(), 1500 + 4200 * R()); if (this.tune && R() < .3) add(near(700 + 900 * R(), this.tune), 30, .11 * a, .2, 0, 999, 2000); }
        else if (S === "tin") { const a = far * (.4 + .6 * R()); let f = 520 + 900 * R(); if (this.tune) f = near(f, this.tune); add(f, 26, .13 * a, 0, .16 * a, 420, 4200); add(f * 2.32, 42, .075 * a, 0, 0, 999, 2000); add(f * 4.25, 75, .05 * a, 0, 0, 999, 2000); }
        else { let f = 360 + 900 * R() * R(); if (this.tune) f = near(f, this.tune); add(f, 11, .30 * far, this.tune ? .08 : .9, 0, 999, 2000, .0015); add(f * 2.76, 34, .05 * far, 0, .07 * far, 900, 3800); }
        if (this.ev.length < 12) this.ev.push(["d", pan, show, far]);
      }
      process(ins, outs) {
        if (!this.alive) return false; const O = outs[0], L = O[0], Rr = O[1], n = L.length, sr = sampleRate, q = this.q, s = this.s, R = Math.random, dt = n / sr;
        const slow = 1 - Math.exp(-dt / .4); ["rain", "crickets", "frogs", "birds"].forEach(k => { s[k] += ((q.on && !this.cut ? q[k] : 0) - s[k]) * slow; if (s[k] < 1e-4) s[k] = 0; });
        L.fill(0); Rr.fill(0);
        // rain: drops at random moments (a Poisson process), from one every few seconds to a couple of hundred a second
        const rate = q.surface === "cave" ? s.rain * s.rain * 6 + s.rain * .5 : s.rain * s.rain * (q.surface === "leaves" ? 190 : q.surface === "tin" ? 80 : 150) + s.rain * 2; if (s.rain > .004) { this.acc = (this.acc == null ? Math.min(1.5, -Math.log(1 - R()) / rate) : this.acc); let t = this.acc; while (t < dt) { this.drop(Math.floor(t * sr)); t += -Math.log(1 - R()) / rate; } this.acc = t - dt; if (this.acc > 4 / rate) this.acc = 4 / rate; } else this.acc = null;
        for (let j = this.v.length - 1; j >= 0; j--) { const v = this.v[j]; let i = 0; if (v.d) { const x = Math.min(v.d, n); v.d -= x; i = x; }
          for (; i < n; i++) { v.a += (1 - v.a) * v.at; v.e *= v.k; v.ph += v.w; v.w += v.up; let y = Math.sin(v.ph) * v.e * v.A; if (v.n > 1e-5) { const x = (R() * 2 - 1) * v.n; v.lo += v.c * v.b; v.b += v.c * (x - v.lo - .8 * v.b); y += v.b; v.n *= v.nk; } y *= v.a; L[i] += y * v.l; Rr[i] += y * v.r; }
          if (v.e * v.A < 2e-5 && v.n < 2e-5) { this.v[j] = this.v[this.v.length - 1]; this.v.pop(); } }
        // crickets: three to five short pulses make a chirp; chirps a minute = 7 x (°C - 3); each one sings a while and rests a while
        const perMin = Math.max(6, 7 * (q.temp - 3)), chirp = 60 / perMin, pulse = Math.min(.05, .032 * 20 / Math.max(8, q.temp) ), want = s.crickets * 6;
        this.cr.forEach((c, i) => { c.left -= dt; if (c.left < 0) { c.bout = !c.bout; c.left = c.bout ? 15 + 45 * R() : 3 + 14 * R(); } const goal = c.bout ? Math.max(0, Math.min(1, want - i)) : 0; c.g += (goal - c.g) * (1 - Math.exp(-dt / .7)); if (c.g < .002) return;
          const per = chirp * c.rate, l = Math.cos(c.p * 1.57) * .055 * c.d, r = Math.sin(c.p * 1.57) * .055 * c.d, np = c.np || 3;
          for (let k = 0; k < n; k++) { c.t += 1 / sr; if (c.t >= per) { c.t -= per; c.np = Math.max(1, Math.min(R() < .25 ? 4 : 3, Math.floor(per * .8 / pulse))); c.jit = 1 + (R() - .5) * .006; if (this.ev.length < 14) this.ev.push(["c", i, c.g]); } const z = Math.floor(c.t / pulse), u = c.t / pulse - z; c.ph += 2 * Math.PI * c.f * (c.jit || 1) * (1 - .035 * u) / sr; if (c.ph > 6.2832) c.ph -= 6.283185307; if (z < np && u < .62) { const e = Math.sin(Math.PI * u / .62), y = Math.sin(c.ph) * e * e * (.6 + .4 * z / np) * c.g; L[k] += y * l; Rr[k] += y * r; } } });
        // frogs: small ones peep one rising note 15 to 25 times a minute and wait for each other; two low ones croak now and then
        const calling = this.fr.some(f => !f.low && f.t >= 0 && f.t < .13);
        this.fr.forEach((f, i) => { const goal = Math.max(0, Math.min(1, s.frogs * 7 - [0, 1, 3, 2, 4, 5, 6][i])); f.g += (goal - f.g) * (1 - Math.exp(-dt / .7)); f.next -= dt; const len = f.low ? .55 : .13;
          if (f.t < 0 && f.next <= 0) { if (f.g < .03) f.next = .5 + R(); else if (!f.low && calling && R() < .8) f.next = .09 + .12 * R(); else { f.t = 0; f.ph = 0; f.fr = 1 + (R() - .5) * .02; if (this.ev.length < 14) this.ev.push(["f", i, f.g]); } }
          if (f.t < 0) return; const l = Math.cos(f.p * 1.57) * f.d * f.g, r = Math.sin(f.p * 1.57) * f.d * f.g;
          for (let k = 0; k < n && f.t < len; k++) { const u = f.t / len; let y; if (f.low) { const rep = f.t * 34 % 1, e = Math.sin(Math.PI * Math.min(1, u)); f.ph += 2 * Math.PI * f.f * (1 - .06 * u) / sr; y = .16 * Math.sqrt(e) * e * Math.exp(-rep * 3.2) * Math.min(1, rep * 14) * (Math.sin(f.ph) + .45 * Math.sin(f.ph * 2.6) + .2 * Math.sin(f.ph * 4.1)); } else { f.ph += 2 * Math.PI * f.f * f.fr * (1 + .09 * u) / sr; const e = Math.min(1, u * 7) * Math.min(1, (1 - u) * 3.2); y = .075 * e * e * (3 - 2 * e) * Math.sin(f.ph); } L[k] += y * l; Rr[k] += y * r; f.t += 1 / sr; }
          if (f.t >= len) { f.t = -1; f.next = f.low ? 5 + 14 * R() : 60 / (15 + 10 * R()) - len; } });
        // birds: each keeps its own phrase, waits, and now and then changes one note of it
        this.bi.forEach((b, i) => { const goal = Math.max(0, Math.min(1, s.birds * 4 - i)); b.g += (goal - b.g) * (1 - Math.exp(-dt / .7)); b.next -= dt;
          if (b.k < 0) { if (b.next > 0) return; if (b.g < .03) { b.next = 1 + R(); return; } b.k = 0; b.t = 0; b.r = 0; b.tr = 1 + (R() - .5) * .02; if (R() < .35) { const z = this.song(i); b.song[Math.floor(R() * b.song.length)] = z[0]; } if (this.ev.length < 14) this.ev.push(["b", i, b.g, b.song.map(x => [x.f0, x.f1, x.d, x.rep || 1])]); }
          const l = Math.cos(b.p * 1.57) * b.d * b.g * .085, r = Math.sin(b.p * 1.57) * b.d * b.g * .085;
          for (let k = 0; k < n; k++) { const x = b.song[b.k]; if (b.t < x.d) { const u = b.t / x.d, e = Math.sin(Math.PI * Math.pow(u, .7)); b.vp += x.w ? x.wr / sr : 0; const f = x.f0 * Math.pow(x.f1 / x.f0, u) * b.tr * (1 + x.w * Math.sin(2 * Math.PI * b.vp)); b.ph += 2 * Math.PI * f / sr; if (b.ph > 6.2832) b.ph -= 6.283185307; const y = (Math.sin(b.ph) + .06 * Math.sin(2 * b.ph)) * e * e * (3 - 2 * e) * .9; L[k] += y * l; Rr[k] += y * r; }
            b.t += 1 / sr; const gap = x.rep && b.r < x.rep - 1 ? .03 : x.gap; if (b.t >= x.d + gap) { b.t = 0; if (x.rep && b.r < x.rep - 1) b.r++; else { b.r = 0; b.k++; if (b.k >= b.song.length) { b.k = -1; b.next = 3 + 9 * R(); break; } } } } });
        for (let i = 0; i < n; i++) { L[i] = Math.tanh(L[i]); Rr[i] = Math.tanh(Rr[i]); }
        if (++this.n >= 14) { this.n = 0; if (this.ev.length) { this.port.postMessage(this.ev); this.ev = []; } }
        return true;
      }
    }
    registerProcessor("amb-outside", AmbOutside);
  }
  /*END*/

  var SCENES = [
    ["Night by a pond", { ouRain: .1, ouSurface: "pond", ouTune: "off", ouCr: .55, ouTemp: 19, ouFr: .45, ouBi: 0 }, .42],
    ["Dawn", { ouRain: 0, ouSurface: "leaves", ouTune: "off", ouCr: .1, ouTemp: 12, ouFr: 0, ouBi: .8 }, .93],
    ["Rain on leaves", { ouRain: .5, ouSurface: "leaves", ouTune: "off", ouCr: 0, ouTemp: 16, ouFr: 0, ouBi: .12 }, .7],
    ["Under a tin roof", { ouRain: .55, ouSurface: "tin", ouTune: "off", ouCr: 0, ouTemp: 16, ouFr: .15, ouBi: 0 }, .55],
    ["Cave", { ouRain: .5, ouSurface: "cave", ouTune: "key", ouCr: 0, ouTemp: 10, ouFr: 0, ouBi: 0 }, .5],
    ["Rain in the key", { ouRain: .35, ouSurface: "pond", ouTune: "key", ouCr: 0, ouTemp: 16, ouFr: 0, ouBi: 0 }, .3]
  ];
  // one night, x = 0 dusk .. 1 morning: how much of each slider's amount is there
  function bump(x, a, b, c, d) { var s = function (u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }; return s((x - a) / (b - a)) * (1 - s((x - c) / (d - c))); }
  function night(x) { return { cr: bump(x, 0, .12, .62, .8), fr: bump(x, .1, .25, .5, .62), rain: bump(x, .45, .56, .66, .78), bi: Math.max(.35 * bump(x, -.2, -.1, .02, .09), bump(x, .76, .9, 1.2, 1.3)) }; }
  var NAMES = [[.1, "dusk"], [.28, "dark, the frogs start"], [.46, "deep night"], [.7, "a shower passes"], [.82, "the last crickets"], [2, "first light"]];

  function start() {
    var A = window.AmbAdd, w = A.gen(), K = SynthKit.kit, el = K.el, pct = A.pct, t0 = null, held = .42, ev = [], lit = { c: [], f: [], b: [] };
    var P = A.panel(w, { id: "ou", title: "Outside", tab: "Outside", on: ["Off", "On"], start: 1, about: "Rain made of single drops, crickets, frogs and birds. None of it is recorded. Choose a place to start from, then change how much there is of each." });
    var row = el("div", "sk-presets"); P.body.insertBefore(row, P.ctls); row.appendChild(el("span", "sk-cl", "Places"));
    SCENES.forEach(function (s) { K.button(row, s[0], function () { Object.keys(s[1]).forEach(function (k) { w.c[k].set(s[1][k]); }); held = s[2]; w.c.ouOn.set(1); if (!w.running) w.start(); mark(); }); });
    function mark() { [].forEach.call(row.querySelectorAll("button"), function (b, i) { var y = Object.keys(SCENES[i][1]).every(function (k) { var a = w.P[k], z = SCENES[i][1][k]; return typeof z === "number" ? Math.abs(a - z) < .006 : a === z; }); b.classList.toggle("sk-on", y); b.setAttribute("aria-pressed", String(y)); }); }
    var cv = A.canvas(P.body, "A picture of what is sounding: ripples are drops, and each cricket, frog and bird lights up as it calls", 210, draw); P.body.insertBefore(cv, P.ctls);
    var say = el("div", "amb-addsay"); P.body.insertBefore(say, P.ctls);
    var B = P.ctls, n = function (k, label, v, fmt, lo, hi, step) { w.num(k, { label: label, min: lo || 0, max: hi || 1, step: step || .01, value: v, fmt: fmt || pct, on: function () { mark(); } }, B); };
    n("ouLvl", "Level", .7); n("ouRain", "Rain", .1, function (v) { return v < .005 ? "dry" : v < .2 ? "a few drops" : v < .45 ? "light" : v < .75 ? "steady" : "heavy"; });
    w.pick("ouSurface", "Falls on", [["pond", "A pond"], ["leaves", "Leaves"], ["tin", "A tin roof"], ["cave", "A pool in a cave"]], "pond", B, mark); w.pick("ouTune", "Pitch of the drops", [["off", "As they fall"], ["key", "Tuned to the key"]], "off", B, mark);
    n("ouCr", "Crickets", .55); n("ouTemp", "Temperature", 19, function (v) { return Math.round(v) + " °C"; }, 6, 34, 1); n("ouFr", "Frogs", .45); n("ouBi", "Birds", 0);
    w.pick("ouNight", "Time", [["0", "Stays as it is"], ["600", "A night in 10 minutes"], ["1800", "A night in 30 minutes"], ["3600", "A night in an hour"]], "0", B, function () { t0 = null; });
    var d = el("details", "amb-addd"), ds = el("div", "amb-mc"); d.appendChild(el("summary", "", "Where it goes")); d.appendChild(ds); P.body.appendChild(d); A.sends(w, "Out", ds, { D: 1, R: .35, E: .12, F: 0 });
    function phase() { var T = +w.P.ouNight, r = w.run(); if (!T) return held; if (!r || t0 == null) return 0; return (r.ctx.currentTime - t0) / T % 1; }
    w.outside = { at: phase, jump: function (x) { var r = w.run(); if (r) t0 = r.ctx.currentTime - x * (+w.P.ouNight); }, events: ev, night: night };

    A.part(w, { id: "Out", label: "Outside", proc: "amb-outside", code: code, make: function (api) {
      var N = null, last = "", quiet = false, g = 0; api.out.gain.value = 0; if (+w.P.ouNight) t0 = null;
      api.node().then(function (x) { N = x; N.port.onmessage = function (e) { if (Array.isArray(e.data)) { var t = performance.now() / 1000; e.data.forEach(function (q) { if (ev.length > 160) ev.shift(); ev.push({ k: q[0], a: q[1], b: q[2], c: q[3], t: t, x: Math.random() }); if (lit[q[0]]) lit[q[0]][q[1]] = { t: t, g: q[2], s: q[3] }; }); } }; N.connect(api.out); }).catch(function (e) { if (!api.dead()) { say.textContent = "This browser cannot make these sounds: " + e.message; console.warn(e); } });
      return { tick: function (now) {
        if (+w.P.ouNight && t0 == null) t0 = now; var x = +w.P.ouNight ? night(phase()) : { cr: 1, fr: 1, rain: 1, bi: 1 }; if (w.P.ouLvl !== g) { g = w.P.ouLvl; api.out.gain.setTargetAtTime(g * 1.25, now, .08); }
        if (!N) return; var tune = null; if (w.P.ouTune === "key") { var root = w.loopRoot() + 12, o = []; w.scalePcs().forEach(function (p) { o.push(+A.mtof(root + p).toFixed(2)); }); tune = o; }
        var m = { on: w.P.ouOn && !quiet ? 1 : 0, rain: +(w.P.ouRain * x.rain).toFixed(3), surface: w.P.ouSurface, crickets: +(w.P.ouCr * x.cr).toFixed(3), temp: w.P.ouTemp - (+w.P.ouNight ? 6 * phase() : 0), frogs: +(w.P.ouFr * x.fr).toFixed(3), birds: +(w.P.ouBi * x.bi).toFixed(3), tune: tune }; m.temp = +m.temp.toFixed(1);
        var s = JSON.stringify(m); if (s !== last) { last = s; N.port.postMessage(m); }
      }, wind: function (mode) { if (mode === "ring") quiet = true; }, stop: function () { if (N) N.port.postMessage({ cut: 1 }); } }; } });

    setInterval(function () {
      if (!say.clientWidth) return; var T = +w.P.ouNight, r = w.run(), x = phase(), cpm = 7 * (w.P.ouTemp - 3), s = []; if (T && r) { var nm = NAMES.filter(function (q) { return x < q[0]; })[0][1]; s.push(Math.floor(x * T / 60) + " of " + T / 60 + " minutes: " + nm + "."); if (!w.P.ouBi || !w.P.ouFr) s.push("The sliders are the most of each there will be: raise Birds and Frogs to hear them arrive."); }
      else if (w.P.ouCr > .01) s.push("At " + Math.round(w.P.ouTemp) + " °C a cricket chirps about " + Math.round(Math.max(6, cpm)) + " times a minute."); var t = s.join(" "); if (say.textContent !== t) say.textContent = t;
    }, 400);

    // ---- the picture
    function mix(a, b, f) { return "rgb(" + a.map(function (x, i) { return Math.round(x + (b[i] - x) * f); }).join(",") + ")"; }
    function draw(g, W, H, t) {
      var x = phase(), cave = w.P.ouSurface === "cave", tin = w.P.ouSurface === "tin", leaf = w.P.ouSurface === "leaves", day = cave ? 0 : Math.max(bump(x, .78, .98, 1.2, 1.4), .45 * (1 - Math.min(1, x / .12))), sh = H * .56, on = w.P.ouOn && w.running, now = t, i;
      var sk = g.createLinearGradient(0, 0, 0, sh); sk.addColorStop(0, mix(cave ? [14, 15, 18] : [13, 20, 38], [104, 138, 160], day)); sk.addColorStop(1, mix(cave ? [26, 27, 30] : [32, 50, 70], [236, 190, 150], day)); g.fillStyle = sk; g.fillRect(0, 0, W, sh);
      if (!cave) { for (i = 0; i < 40; i++) { g.globalAlpha = (1 - day) * (.25 + .5 * ((i * 37) % 10) / 10); g.fillStyle = "#fff"; g.fillRect((i * 7919) % W, (i * 4217) % (sh * .7), 1.4, 1.4); } g.globalAlpha = 1 - day * .6; g.fillStyle = "#f3ead0"; var mx = W * (.12 + .76 * x), my = sh * (.2 + 1.1 * Math.pow(x - .5, 2)); g.beginPath(); g.arc(mx, my, 10, 0, 7); g.fill(); g.globalAlpha = 1; }
      g.fillStyle = cave ? "#101113" : mix([14, 24, 30], [62, 78, 74], day); g.beginPath(); g.moveTo(0, sh); for (i = 0; i <= 40; i++) { var u = i / 40, y = cave ? 0 : sh - H * .1 - H * .07 * Math.sin(u * 5.2 + .6) - H * .03 * Math.sin(u * 13); if (cave) { y = H * .05 + H * .17 * Math.pow(Math.abs(Math.sin(u * 19)), 6) * (1 + Math.sin(u * 7)); } g.lineTo(u * W, y); } if (cave) { g.lineTo(W, 0); g.lineTo(0, 0); } else g.lineTo(W, sh); g.fill();
      var wt = g.createLinearGradient(0, sh, 0, H); wt.addColorStop(0, mix([24, 40, 54], [170, 160, 146], day)); wt.addColorStop(1, mix([10, 17, 26], [66, 92, 104], day)); g.fillStyle = tin ? "#3c4145" : leaf ? mix([16, 34, 24], [60, 92, 58], day) : wt; g.fillRect(0, sh, W, H - sh);
      if (tin) { g.strokeStyle = "#555c61"; g.lineWidth = 2; for (i = -20; i < 40; i++) { g.beginPath(); g.moveTo(W / 2 + (i - 10) * W / 26, sh); g.lineTo(W / 2 + (i - 10) * W / 13, H); g.stroke(); } }
      if (leaf) { for (i = 0; i < 26; i++) { g.save(); g.translate((i * 1987) % W, sh + 12 + ((i * 733) % Math.round(H - sh - 16))); g.rotate(((i * 31) % 7 - 3) * .22); g.fillStyle = mix([26, 54, 36], [96, 136, 78], Math.min(1, day + ((i * 13) % 5) * .09)); g.beginPath(); g.ellipse(0, 0, 30, 10, 0, 0, 7); g.fill(); g.strokeStyle = "rgba(255,255,255,.14)"; g.lineWidth = 1; g.beginPath(); g.moveTo(-28, 0); g.lineTo(28, 0); g.stroke(); g.restore(); } }
      var amount = +w.P.ouNight ? night(x) : { cr: 1, fr: 1, bi: 1 };
      function glow(X, Y, col, l, r) { var a = l ? Math.max(0, 1 - (now - l.t) / .45) : 0; if (a > 0 && on) { var q = g.createRadialGradient(X, Y, 1, X, Y, r); q.addColorStop(0, col); q.addColorStop(1, "rgba(0,0,0,0)"); g.globalAlpha = a * .85; g.fillStyle = q; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); g.globalAlpha = 1; } return a; }
      if (!cave) {   // grass with crickets, frogs on the shore, birds on a wire
        g.strokeStyle = mix([40, 66, 52], [92, 112, 72], day); g.lineWidth = 1.5; for (i = 0; i < W / 9; i++) { var gx = i * 9 + (i * 5) % 7, gh = 7 + (i * 11) % 13; g.beginPath(); g.moveTo(gx, sh + 2); g.quadraticCurveTo(gx + 1, sh - gh * .5, gx + ((i * 3) % 7 - 3), sh - gh); g.stroke(); }
        [.18, .8, .4, .95, .05, .62].forEach(function (p, j) { var v = w.P.ouCr * amount.cr * 6 - j; if (v <= .02) return; var X = Math.max(10, Math.min(W - 10, p * W)), Y = sh - 9 - (j * 5) % 9; glow(X, Y, "#f5e27a", lit.c[j], 20); g.fillStyle = "#f2e08a"; g.beginPath(); g.ellipse(X, Y, 4, 2, -.2, 0, 7); g.fill(); });
        [.3, .7, .12, .88, .5, .22, .6].forEach(function (p, j) { var v = w.P.ouFr * amount.fr * 7 - [0, 1, 3, 2, 4, 5, 6][j]; if (v <= .02) return; var X = Math.max(14, Math.min(W - 14, p * W + 12)), Y = sh + 9 + (j * 7) % 12, big = j === 3 || j === 6 ? 1.5 : 1, a = glow(X, Y, "#9be07c", lit.f[j], 24); g.fillStyle = "#8cc46e"; g.beginPath(); g.ellipse(X, Y, 7 * big, 4.5 * big, 0, 0, 7); g.fill(); g.beginPath(); g.arc(X - 3 * big, Y - 4 * big, 1.8 * big, 0, 7); g.arc(X + 3 * big, Y - 4 * big, 1.8 * big, 0, 7); g.fill(); if (a) { g.fillStyle = "#d8f0c4"; g.beginPath(); g.arc(X, Y + 2.5 * big, 4 * big * a, 0, 7); g.fill(); } });
        if (w.P.ouBi > .01) { var wy = H * .2; g.strokeStyle = "rgba(20,24,28,.75)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, wy); g.quadraticCurveTo(W / 2, wy + 14, W, wy - 4); g.stroke();
          [.35, .78, .1, .55].forEach(function (p, j) { var v = w.P.ouBi * amount.bi * 4 - j; if (v <= .02) return; var X = p * W, Y = wy + 14 * 2 * p * (1 - p) - 4 * p * p - 5, l = lit.b[j]; g.fillStyle = "#14181c"; g.beginPath(); g.ellipse(X, Y, 7, 5, -.35, 0, 7); g.fill(); g.beginPath(); g.arc(X + 5, Y - 5, 3.4, 0, 7); g.fill(); g.beginPath(); g.moveTo(X + 8, Y - 6); g.lineTo(X + 12, Y - 5); g.lineTo(X + 8, Y - 4); g.fill(); g.beginPath(); g.moveTo(X - 5, Y + 1); g.lineTo(X - 14, Y + 6); g.lineTo(X - 5, Y + 4); g.fill();
            if (l && on && l.s) { var ag = now - l.t, xo = X + 18; if (ag < 3.2) { g.globalAlpha = Math.max(0, 1 - Math.max(0, ag - 1.6) / 1.6); g.strokeStyle = mix([245, 222, 150], [60, 30, 20], day); g.lineWidth = 2; l.s.forEach(function (z) { for (var q = 0; q < z[3]; q++) { var y0 = Y - 8 - 9 * Math.log2(z[0] / 2500), y1 = Y - 8 - 9 * Math.log2(z[1] / 2500), wd = Math.max(2.5, z[2] * 55); if (xo < W - wd) { g.beginPath(); g.moveTo(xo, y0); g.lineTo(xo + wd, y1); g.stroke(); } xo += wd + 2.5; } xo += 3; }); g.globalAlpha = 1; } } }); } }
      ev.forEach(function (e) { if (e.k !== "d") return; var a = now - e.t, life = tin || leaf ? .35 : 1.3; if (a > life || a < 0) return; var X = e.a * W, f = e.x, Y = sh + 10 + f * (H - sh - 18), sc = .5 + f * .9; g.globalAlpha = (1 - a / life) * (.35 + .6 * e.c); g.strokeStyle = "#dff1f5"; g.lineWidth = 1.2; if (tin || leaf) { for (var q = -1; q <= 1; q++) { g.beginPath(); g.moveTo(X + q * 3, Y - 2); g.lineTo(X + q * (4 + a * 22) * sc, Y - 3 - (a * 34 - a * a * 70) * sc); g.stroke(); } } else { var r = (3 + a * 24 * (.5 + e.b)) * sc; g.beginPath(); g.ellipse(X, Y, r, r * .34, 0, 0, 7); g.stroke(); if (a > .18) { g.beginPath(); g.ellipse(X, Y, r * .55, r * .19, 0, 0, 7); g.stroke(); } } g.globalAlpha = 1; });
      if (!on) { g.fillStyle = "rgba(15,17,19,.55)"; g.fillRect(0, 0, W, H); g.fillStyle = "#f0ede4"; g.font = "14px system-ui,sans-serif"; g.textAlign = "center"; g.fillText(w.P.ouOn ? "Press Play to hear it" : "Outside is off", W / 2, H / 2); g.textAlign = "left"; }
    }
    mark();
  }
  if (window.AmbAdd) start(); else { var s = document.createElement("script"); s.src = window.AMB_OPTION + "/../_add/add.js"; s.onload = start; document.head.appendChild(s); }
})();
