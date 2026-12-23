// slow-players — one to six players who each hold a long note, breathe and choose another: rubbed glass, a wordless choir, or bowed strings, all modelled.
// Glass: a nearly pure tone with a wobble (the finger going round) and a little rubbing noise through a narrow filter at the note. Choir: three singers to a
// part, each a band-limited buzz with a vibrato of its own, through five vowel formants (approximate figures from the usual synthesis tables, from memory).
// Strings: a digital waveguide with a friction curve at the bow (the bowed-string model of Smith, and Cook and Scavone's STK), retuned here by measurement.
(function () {
  "use strict";
  /*DSP*/
  function code() {
    const VOW = [   // u, o, a: frequency, bandwidth, level of five formants
      [[330, 700, 2400, 2700, 3300], [50, 70, 110, 130, 150], [1, .3, .035, .03, .012]],
      [[440, 800, 2500, 2800, 3400], [60, 80, 110, 130, 150], [1, .42, .06, .05, .02]],
      [[700, 1120, 2700, 3100, 3700], [80, 90, 120, 140, 170], [1, .55, .14, .11, .04]]];
    class AmbPlayers extends AudioWorkletProcessor {
      constructor() {
        super(); this.alive = true; this.vowel = .4; this.air = .4; this.vw = .4; this.p = []; this.n = 0;
        this.port.onmessage = e => { const m = e.data; if (m.kill) { this.alive = false; return; } if (m.vowel != null) this.vowel = m.vowel; if (m.air != null) this.air = m.air; if (m.note) this.note(m.note); if (m.cut) this.p.forEach(p => { if (p.st < 3) { p.st = 3; p.rel = m.cut; } }); };
      }
      // a note { i, kind, hz, att, hold, rel, vel, pan }. The same player's last note goes on fading under it
      note(m) {
        this.p.forEach(p => { if (p.i === m.i && p.st < 3) { p.st = 3; p.rel = Math.min(p.rel, 1.5); } }); if (this.p.length > 14) this.p.shift(); const R = Math.random, sr = sampleRate;
        const p = { i: m.i, kind: m.kind, hz: m.hz, att: m.att, hold: m.hold, rel: m.rel, v: m.vel, l: Math.cos(m.pan * 1.57), r: Math.sin(m.pan * 1.57), e: 0, t: 0, st: 1, dr: 0, drT: 0, ph: 0, wob: R(), wr: 1.5 + R() * 1.1, y1: 0, y2: 0, age: 0 };
        if (m.kind === "choir") { p.s = [0, 1, 2].map(k => ({ ph: R(), v: R(), vr: 4.9 + 1.1 * R(), det: (k - 1) * 7 + (R() - .5) * 6, d: 0, dT: 0 })); p.f = [0, 1, 2, 3, 4].map(() => ({ a: 0, b: 0 })); p.lp = p.lp2 = 0; p.q = []; p.size = m.hz < 180 ? .96 : m.hz < 330 ? 1.04 : 1.14; }
        if (m.kind === "string") { const N = 4096; p.nk = new Float32Array(N); p.br = new Float32Array(N); p.w = 0; p.sf = 0; p.vib = R(); p.vr = 4.6 + .9 * R(); p.bd = [[280, 12], [460, 10], [720, 9], [1250, 6]].map(x => { const w = 2 * Math.PI * x[0] / sr, q = Math.sin(w) / (2 * x[1] / 4), a0 = 1 + q; return { b: q / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - q) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; }); p.hp = 0; p.hx = 0; p.out = 0; }
        this.p.push(p);
      }
      process(ins, outs) {
        if (!this.alive) return false; const L = outs[0][0], Rr = outs[0][1], n = L.length, sr = sampleRate, R = Math.random, dt = 1 / sr; L.fill(0); Rr.fill(0); this.vw += (this.vowel - this.vw) * .004;
        for (let j = this.p.length - 1; j >= 0; j--) { const p = this.p[j]; p.age += n * dt;
          if ((p.drT -= n * dt) < 0) { p.drT = .3 + R(); p.dG = (R() - .5) * 6; } p.dr += ((p.dG || 0) - p.dr) * .004;
          // how far the note has swelled: a cosine up, held, a cosine down from wherever it is
          if (p.st === 1) { p.t += n * dt; if (p.t >= p.att) { p.st = 2; p.t = 0; } } else if (p.st === 2) { p.t += n * dt; if (p.t >= p.hold) p.st = 3; } if (p.st === 3) { if (p.t !== -1) { p.t = -1; p.from = p.e; p.rt = 0; } p.rt += n * dt; }
          const goal = p.st === 1 ? .5 - .5 * Math.cos(Math.PI * Math.min(1, p.t / p.att)) : p.st === 2 ? 1 : p.from * (.5 + .5 * Math.cos(Math.PI * Math.min(1, p.rt / p.rel))), de = (goal - p.e) / n;
          if (p.st === 3 && p.rt >= p.rel && p.e < 1e-4) { this.p.splice(j, 1); continue; }
          const cent = p.dr + (p.kind === "glass" ? -9 * Math.exp(-p.age / .5) : -18 * Math.exp(-p.age / .25)), hz = p.hz * Math.pow(2, cent / 1200);
          if (p.kind === "glass") {
            const w = 2 * Math.PI * hz / sr, r = Math.exp(-Math.PI * hz / 55 / sr), c1 = 2 * r * Math.cos(w), c2 = -r * r, g = (1 - r) * 5, h = Math.min(1, 500 / hz), lv = .22 * Math.pow(Math.min(1.6, 520 / hz), .35);
            for (let i = 0; i < n; i++) { p.e += de; p.ph += w; if (p.ph > 6.2832) p.ph -= 6.283185307; p.wob += p.wr * dt * (1 + .2 * p.dr / 6); const wb = 1 - .16 * (1 - Math.cos(6.283185307 * p.wob)), ns = R() * 2 - 1, y0 = g * ns + c1 * p.y1 + c2 * p.y2; p.y2 = p.y1; p.y1 = y0; const s = Math.sin(p.ph), y = (s + .09 * h * Math.sin(2 * p.ph + .4) + .03 * h * Math.sin(3 * p.ph)) * wb + y0 * this.air * 1.1 + ns * this.air * .006, o = y * p.e * p.v * lv; L[i] += o * p.l; Rr[i] += o * p.r; }
          } else if (p.kind === "choir") {
            const x = Math.max(0, Math.min(1.999, this.vw * 2 + .25 * Math.sin(p.age * .31 + p.i * 2))), a = Math.floor(x), f = x - a, V = VOW[a], U = VOW[Math.min(2, a + 1)], co = p.f.map((q, k) => { let fr = (V[0][k] + (U[0][k] - V[0][k]) * f) * p.size; if (k === 0) fr = Math.max(fr, hz * 1.02); if (k === 1) fr = Math.max(fr, hz * 1.9); const bw = V[1][k] + (U[1][k] - V[1][k]) * f + (k ? 0 : 25), gn = V[2][k] + (U[2][k] - V[2][k]) * f, w = 2 * Math.PI * Math.min(fr, sr * .45) / sr, q0 = Math.sin(w) * bw / fr / 2, a0 = 1 + q0; return [q0 / a0 * gn, -2 * Math.cos(w) / a0, (1 - q0) / a0]; }), tilt = 1 - Math.exp(-2 * Math.PI * (500 + 2 * hz) / sr), vib = Math.min(1, Math.max(0, (p.age - .9) / 1.4)), F1 = Math.max((V[0][0] + (U[0][0] - V[0][0]) * f) * p.size, hz * 1.02), lv = .78 / (.25 + 1 / Math.hypot(1, (F1 / hz - hz / F1) * F1 / 115)), air = this.air * .05;
            const st = p.s.map(q => { if ((q.dT -= n * dt) < 0) { q.dT = .08 + .2 * R(); q.dG = (R() - .5) * 9; } q.d += (q.dG - q.d) * .03; q.v += q.vr * n * dt; return hz * Math.pow(2, (q.det + q.d + vib * 22 * Math.sin(6.2832 * q.v)) / 1200) * dt; });
            for (let i = 0; i < n; i++) { p.e += de; let y = 0; for (let k = 0; k < 3; k++) { const q = p.s[k], d = st[k]; q.ph += d; if (q.ph >= 1) q.ph -= 1; let s = 2 * q.ph - 1; if (q.ph < d) { const u = q.ph / d; s -= u + u - u * u - 1; } else if (q.ph > 1 - d) { const u = (q.ph - 1) / d; s -= u * u + u + u + 1; } y += s; } p.lp += tilt * (y * .33 + (R() * 2 - 1) * air - p.lp); const x0 = p.lp; let o = 0; for (let k = 0; k < 5; k++) { const q = p.f[k], c = co[k], b = c[0] * x0, yy = b + q.a; q.a = q.b - c[1] * yy; q.b = -b - c[2] * yy; o += k & 1 ? -yy : yy; } o *= p.e * p.v * lv; L[i] += o * p.l; Rr[i] += o * p.r; }
          } else {
            // the bow: the string's velocity comes back from the bridge and the nut, the friction curve turns the difference from the bow's into a push
            const M = 4095, vib = Math.min(1, Math.max(0, (p.age - 1.2) / 1.5)), beta = .13, lv = .28;
            for (let i = 0; i < n; i++) { p.e += de; if ((i & 31) === 0) { p.vib += p.vr * 32 * dt; p.D = sr / (hz * Math.pow(2, vib * 11 * Math.sin(6.2832 * p.vib) / 1200)) - 2.53; }
              const rd = (b, d) => { const q = p.w - d, k = Math.floor(q), f = q - k; return b[k & M] * (1 - f) + b[(k + 1) & M] * f; }, vb = .03 + .13 * Math.sqrt(Math.max(0, p.e)), on = Math.min(1, p.e * 12);
              p.sf += .62 * (rd(p.br, p.D * beta) - p.sf); const br = -p.sf * .985, nr = -rd(p.nk, p.D * (1 - beta)) * .995, dv = vb * p.v * 1.2 - (br + nr); let t = Math.abs(dv * 3.2) + .75; t = t * t; t = 1 / (t * t); if (t > .98) t = .98; const nv = dv * t * on * (1 + this.air * .1 * (R() * 2 - 1));
              p.w = (p.w + 1) & M; p.nk[p.w] = br + nv; p.br[p.w] = nr + nv; const x0 = p.sf; let y = x0 * .45; for (const b of p.bd) { const z = b.b * (x0 - b.x2) - b.a1 * b.y1 - b.a2 * b.y2; b.x2 = b.x1; b.x1 = x0; b.y2 = b.y1; b.y1 = z; y += z * .9; } p.hp += (y - p.hp) * .0042; y -= p.hp; const o = y * lv * Math.min(1, p.e * 1.6); L[i] += o * p.l; Rr[i] += o * p.r; }
          } }
        for (let i = 0; i < n; i++) { L[i] = Math.tanh(L[i]); Rr[i] = Math.tanh(Rr[i]); }
        if (++this.n >= 17) { this.n = 0; this.port.postMessage(this.p.map(p => [p.i, p.e, p.hz])); }
        return true;
      }
    }
    registerProcessor("amb-players", AmbPlayers);
  }
  /*END*/

  var COL = ["#57c9ba", "#e0a44a", "#e07bb0", "#8fb4f0", "#b7d36b", "#c9a2ea"], PLACE = [0, 7, -7, 12, 4, -12], KINDS = ["glass", "choir", "string"];
  // how well two notes sit together, by semitones apart inside an octave
  var FIT = [.5, -3, -.4, 1, 1, 1.1, -1.4, 1.2, .8, 1, .2, -1.6];
  function start() {
    var A = window.AmbAdd, w = A.gen(), K = SynthKit.kit, el = K.el, pct = A.pct, notes = [], E = null;
    var P = A.panel(w, { id: "pl", title: "Slow players", tab: "Players", on: ["Off", "On"], start: 1, about: "Up to six players. Each holds a long note, takes a breath, listens to the others and chooses another note of the scale that fits. Each line below is one player: the thicker, the louder." });
    var row = el("div", "sk-presets"); P.body.insertBefore(row, P.ctls); row.appendChild(el("span", "sk-cl", "Start from"));
    [["Two glasses", { plKind: "glass", plN: 2, plLen: 14, plRest: 6, plReg: 0, plAir: .35 }], ["Quiet choir", { plKind: "choir", plN: 4, plLen: 10, plRest: 4, plReg: 0, plVowel: .3, plAir: .4 }], ["Bowed strings", { plKind: "string", plN: 4, plLen: 18, plRest: 3, plReg: 0, plAir: .2 }], ["Low and slow", { plKind: "string", plN: 2, plLen: 34, plRest: 8, plReg: -1, plAir: .3 }], ["One of each", { plKind: "mixed", plN: 3, plLen: 16, plRest: 6, plReg: 0, plVowel: .4, plAir: .35 }]].forEach(function (s) {
      K.button(row, s[0], function () { Object.keys(s[1]).forEach(function (k) { w.c[k].set(s[1][k]); }); w.c.plOn.set(1); if (!w.running) w.start(); if (E) E.again(); }); });
    var cv = A.canvas(P.body, "The players' notes over the last 40 seconds: height is pitch, thickness is loudness", 220, draw); P.body.insertBefore(cv, P.ctls);
    var B = P.ctls, n = function (k, label, lo, hi, step, v, fmt, log) { w.num(k, { label: label, min: lo, max: hi, step: step, value: v, fmt: fmt, log: log }, B); }, sec = function (v) { return (v < 10 ? v.toFixed(1) : Math.round(v)) + " s"; };
    n("plLvl", "Level", 0, 1, .01, .6, pct); n("plN", "Players", 1, 6, 1, 4, String); n("plLen", "Note length", 4, 45, 0, 12, sec, true); n("plRest", "Breath between", .5, 30, 0, 4, sec, true); n("plReg", "Octave", -2, 2, 1, 0, function (v) { return v ? (v > 0 ? "+" : "") + v : "middle"; });
    n("plAir", "Breath and bow noise", 0, 1, .01, .35, pct); n("plVowel", "Choir sings", 0, 1, .01, .35, function (v) { return v < .2 ? "oo" : v < .45 ? "oo to oh" : v < .7 ? "oh" : v < .88 ? "oh to ah" : "ah"; });
    w.pick("plKind", "Who plays", [["glass", "Rubbed glass"], ["choir", "Wordless choir"], ["string", "Bowed strings"], ["mixed", "One of each in turn"]], "choir", B);
    var d = el("details", "amb-addd"), ds = el("div", "amb-mc"); d.appendChild(el("summary", "", "Where it goes")); d.appendChild(ds); P.body.appendChild(d); A.sends(w, "Pla", ds, { D: .8, R: 1, E: .2, F: 0 });

    // the next note for player i: in the scale (or in the chord, when Harmony that moves is on), near its last one, agreeing with what is sounding
    function choose(i, S) {
      var root = w.loopRoot(), pcs = (w.movingHarmony && w.movingHarmony.pcs && w.movingHarmony.pcs()) || w.scalePcs().map(function (x) { return (x + root) % 12; }), home = root + PLACE[i] + 12 * w.P.plReg + (S[i].kind === "glass" ? 12 : S[i].kind === "string" ? -5 : 0), last = S[i].m, others = S.filter(function (x, j) { return j !== i && x.on; }).map(function (x) { return x.m; }), best = null, top = -1e9;
      for (var m = Math.round(home) - 9; m <= home + 9; m++) { if (m < 33 || m > 88 || pcs.indexOf(((m % 12) + 12) % 12) < 0) continue;
        var s = Math.random() * 1.6 - Math.abs(m - home) * .07; if (last != null) { var j = Math.abs(m - last); s += j === 0 ? -1.6 : j < 3 ? .8 : j < 6 ? .3 : -.12 * j; }
        others.forEach(function (o) { var x = Math.abs(m - o); s += x === 0 ? -2 : x < 3 && m < 52 ? -2.5 : FIT[x % 12] * (x > 12 ? .6 : 1); }); if (s > top) { top = s; best = m; } }
      return best == null ? Math.round(home) : best;
    }
    w.players = { choose: choose, notes: notes };
    A.part(w, { id: "Pla", label: "Slow players", proc: "amb-players", code: code, make: function (api) {
      var N = null, quiet = false, S = [0, 1, 2, 3, 4, 5].map(function () { return { next: 0, on: false, m: null, kind: "" }; }), c = api.c, lv = -1, was = "", off = 0; api.out.gain.value = 0;
      function again() { var t = c.currentTime; S.forEach(function (s, i) { s.next = t + .1 + i * .9 + Math.random() * .6; s.on = false; }); if (N) N.port.postMessage({ cut: 1.2 }); }
      again(); E = { again: again, state: S };
      api.node().then(function (x) { N = x; N.connect(api.out); N.port.onmessage = function (e) { if (!Array.isArray(e.data)) return; var t = performance.now() / 1000; e.data.forEach(function (q) { var z = null; for (var j = notes.length - 1; j >= 0; j--) if (notes[j].i === q[0] && Math.abs(notes[j].hz - q[2]) < .01) { z = notes[j]; break; } if (z) z.p.push([t, q[1]]); }); while (notes.length && notes[0].t < t - 100) notes.shift(); }; }).catch(function (e) { if (!api.dead()) console.warn("Slow players need AudioWorklet. " + e.message); });
      return { tick: function (now) {
        if (w.P.plLvl !== lv) { lv = w.P.plLvl; api.out.gain.setTargetAtTime(lv * .32, now, .08); } if (!N) return; var sg = [w.P.plVowel, w.P.plAir].join(); if (sg !== was) { was = sg; N.port.postMessage({ vowel: w.P.plVowel, air: w.P.plAir }); }
        if (!w.P.plOn || quiet) { if (off !== 1) { off = 1; N.port.postMessage({ cut: 2 }); S.forEach(function (s) { s.on = false; }); } return; } if (off === 1) { off = 0; again(); }
        S.forEach(function (s, i) {
          if (s.on && now >= s.end) s.on = false; if (i >= w.P.plN || now < s.next) return;
          var L = w.P.plLen * (.75 + .5 * Math.random()), R = w.P.plRest * (.6 + .8 * Math.random()), kind = w.P.plKind === "mixed" ? KINDS[i % 3] : w.P.plKind, at = Math.min(L * .4, kind === "glass" ? 2.6 : kind === "choir" ? 1.5 : 2.2), rl = Math.min(L * .4, kind === "glass" ? 4 : 2.6); s.kind = kind; s.m = choose(i, S); s.on = true; s.end = now + L; s.next = now + L + R;
          var hz = A.mtof(s.m), z = { i: i, hz: hz, m: s.m, t: performance.now() / 1000, p: [], kind: kind }; notes.push(z); N.port.postMessage({ note: { i: i, kind: kind, hz: hz, att: at, hold: Math.max(.5, L - at - rl), rel: rl, vel: .6 + .3 * Math.random(), pan: [.35, .66, .2, .8, .5, .1][i] } }); });
      }, wind: function (m) { if (m === "ring") quiet = true; } }; } });

    var y0 = 48, y1 = 74;
    function draw(g, W, H, t) {
      var span = W < 500 ? 20 : 40, X = function (u) { return W - 14 - (t - u) / span * (W - 50); }, lo = 200, hi = 0, vis = notes.filter(function (z) { return X(z.p.length ? z.p[z.p.length - 1][0] : z.t) > 0; }); vis.forEach(function (z) { lo = Math.min(lo, z.m); hi = Math.max(hi, z.m); }); if (vis.length) { if (hi - lo < 14) { var md = (hi + lo) / 2; lo = md - 7; hi = md + 7; } y0 += (lo - 3 - y0) * .05; y1 += (hi + 3 - y1) * .05; }
      var Y = function (m) { return H - 12 - (m - y0) / (y1 - y0) * (H - 24); }; g.fillStyle = "#17191b"; g.fillRect(0, 0, W, H); g.font = "11px ui-monospace,monospace"; var root = w.loopRoot() % 12;
      for (var m = Math.ceil(y0); m <= y1; m++) if (((m - root) % 12 + 12) % 12 === 0) { g.strokeStyle = "#3d4246"; g.beginPath(); g.moveTo(30, Y(m)); g.lineTo(W, Y(m)); g.stroke(); g.fillStyle = "#b7b5ac"; g.fillText(A.name(m, 1), 4, Y(m) + 4); }
      vis.forEach(function (z) { if (z.p.length < 2) return; var pts = z.p.filter(function (q) { return X(q[0]) > 28; }), y = Y(z.m); if (pts.length < 2) return; g.fillStyle = COL[z.i]; g.globalAlpha = .85; g.beginPath(); pts.forEach(function (q, k) { var v = .6 + q[1] * 8; k ? g.lineTo(X(q[0]), y - v) : g.moveTo(X(q[0]), y - v); }); for (var k = pts.length - 1; k >= 0; k--) g.lineTo(X(pts[k][0]), y + .6 + pts[k][1] * 8); g.fill(); g.globalAlpha = 1; var lx = Math.max(32, X(pts[0][0]) + 4); g.fillStyle = "#f0ede4"; g.fillText(A.name(z.m, 1), lx, y - 12); });
      if (!vis.length || !w.running) { g.fillStyle = "#f0ede4"; g.font = "14px system-ui,sans-serif"; g.textAlign = "center"; g.fillText(!w.P.plOn ? "The players are off" : w.running ? "Listening…" : "Press Play to hear them", W / 2, H / 2); g.textAlign = "left"; }
    }
  }
  if (window.AmbAdd) start(); else { var s = document.createElement("script"); s.src = window.AMB_OPTION + "/../_add/add.js"; s.onload = start; document.head.appendChild(s); }
})();
