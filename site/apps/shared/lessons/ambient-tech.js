// ambient-tech.js — four ambient techniques for the Ambient Generator (load before ambient-kit.js, which works without it). Research and
// sources: research_notes/ambient-related-techniques.md, scripts/sources/ambient-techniques.py.
//   ta*    Tape delay system: one AudioWorklet, a stereo line of 3-30 s with feedback, made when it is first needed. What goes in: taCell,
//          taLoops, taDrone, taChimes, taBell, taJump, and the microphone (w.tape.mic(true): never saved, off at Stop). In the loop: feedback
//          (at most .97), a low-pass, a little wow, tanh, so it cannot run away. taHold "on": the line plays round bit for bit, nothing goes in.
//   ji     Drone voices by ratio: w.P.voices[j].r = "3/2" (over the drone's key note, instead of .st) and .h (-1..1), its place in the spread:
//          hz = key note x r x cents + h x jiHz. Saved as "voice:n:r" / "voice:n:h". AmbientTech.hz(root, v, jiHz).
//   wear   w.wornAt 0..1 grows by dt / life (wear 0 = off). Each loop takes its darkness at the start of a pass; notes drop out more and more.
//          With wear at 0 a note goes straight to its loop: no node is in the way. w.renew().
//   jump*  Long piece: one fixed score of 20 minutes read by up to five pointers, each at its own speed and pitch; every jumpEvery seconds each
//          pointer starts again a fixed distance on. A pure function of the time passed. AmbientTech.meets(n, every) = seconds until it all repeats.
// Every default here is the sound as it was before (AT.DEF): taMix, wear, jumpLvl 0; jiHz 0; no ratios.
(function () {
  "use strict";
  var AT = window.AmbientTech = {};
  AT.DEF = { taMix: 0, taTime: 5, taFb: .8, taTone: 3500, taWow: .2, taHold: "off", taVerb: .2, taCell: 1, taLoops: 1, taDrone: 0, taChimes: 0, taBell: 0, taJump: 1, taMic: 1, jiHz: 0, wear: 0, wearDark: .8, wearDrop: .8, jumpLvl: 0, jumpN: 5, jumpEvery: 90, jumpFrom: "play", jumpInst: "bell", jumpOct: 0 };
  AT.CELL = { cellSrc: "written", cellLen: 8, cellLock: .8, cellRange: 7, cellEucN: 0, cellEucK: 3, cellEucR: 0 };
  // ---- the tape
  function code() {
    class AmbTape extends AudioWorkletProcessor {
      constructor() {
        super(); this.N = Math.ceil(sampleRate * 31); this.L = new Float32Array(this.N); this.R = new Float32Array(this.N); this.w = 0; this.t = this.T = 5; this.fb = this.f = 0; this.a = this.tone = 3500; this.wow = this.ww = 0; this.hold = false; this.z = 0; this.fr = 0; this.lL = this.lR = this.hL = this.hR = this.cL = this.cR = 0; this.ph = 0; this.alive = true; this.first = true; this.pk = 0; this.k = 0;
        this.port.onmessage = e => { const m = e.data; if (m.kill) { this.alive = false; return; } this.T = Math.max(.5, Math.min(30, m.time)); this.f = Math.max(0, Math.min(.97, m.fb)); this.tone = m.tone; this.ww = m.wow; this.hold = !!m.hold; if (this.first) { this.t = this.T; this.fb = this.f; this.first = false; } };
      }
      rd(b, d) { let p = this.w - d; while (p < 0) p += this.N; const i = p | 0, f = p - i; return f === 0 ? b[i] : b[i] + (b[(i + 1) % this.N] - b[i]) * f; }
      process(ins, outs) {
        if (!this.alive) return false; const I = ins[0], O = outs[0], n = O[0].length, x = I[0], y = I[1] || x, sr = sampleRate, c = 1 - Math.exp(-2 * Math.PI * Math.min(this.tone, sr * .4) / sr), h = 1 - Math.exp(-2 * Math.PI * 30 / sr);
        for (let s = 0; s < n; s++) {
          if (!this.hold || this.z < .0001) { if (this.fr) { this.t = this.fr / sr; this.fr = 0; } this.t += Math.max(-.5 / sr, Math.min(.5 / sr, (this.T - this.t) * 3 / sr)); }   // the heads move slowly: a tape glide
          this.fb += (this.f - this.fb) * 20 / sr; this.wow += (this.ww - this.wow) * 4 / sr; this.ph += 1 / sr; if (this.ph > 1e4) this.ph = 0;
          if (this.hold && !this.fr) this.fr = Math.round(this.t * sr); this.z += ((this.hold ? 1 : 0) - this.z) * 40 / sr; if (this.hold && this.z > .9999) this.z = 1; if (!this.hold && this.z < .0001) this.z = 0;
          let a, b; if (this.z === 1) { a = this.rd(this.L, this.fr); b = this.rd(this.R, this.fr); this.L[this.w] = a; this.R[this.w] = b; this.lL = a; this.lR = b; }
          else {
            const D = this.t * sr + this.wow * sr * .0025 * (Math.sin(2.7 * this.ph) + .4 * Math.sin(38 * this.ph) * .1) * (1 - this.z); let u = this.rd(this.L, D), v = this.rd(this.R, D); a = u; b = v;
            this.lL += (u - this.lL) * c; this.lR += (v - this.lR) * c; this.hL += (this.lL - this.hL) * h; this.hR += (this.lR - this.hR) * h;   // darker, and no rumble
            const X = x ? x[s] : 0, Y = y ? y[s] : 0, p = Math.tanh(X + (this.lL - this.hL) * this.fb), q = Math.tanh(Y + (this.lR - this.hR) * this.fb), z = this.z;
            this.L[this.w] = z ? p + (u - p) * z : p; this.R[this.w] = z ? q + (v - q) * z : q;
          }
          this.w = (this.w + 1) % this.N; O[0][s] = a; if (O[1]) O[1][s] = b; const m = Math.abs(a); if (m > this.pk) this.pk = m;
        }
        if (++this.k >= 64) { this.port.postMessage({ pk: this.pk, t: this.fr ? this.fr / sr : this.t }); this.pk *= .6; this.k = 0; }
        return true;
      }
    }
    registerProcessor("amb-tape", AmbTape);
  }
  var loaded = new WeakMap();
  AT.load = function (c) { if (!loaded.has(c)) { var u = URL.createObjectURL(new Blob(["(" + code + ")()"], { type: "application/javascript" })); loaded.set(c, c.audioWorklet ? c.audioWorklet.addModule(u) : Promise.reject(new Error("no AudioWorklet"))); } return loaded.get(c); };
  AT.node = function (c) { return new AudioWorkletNode(c, "amb-tape", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: "explicit" }); };

  // ---- ratios
  AT.ratio = function (t) { t = String(t == null ? "" : t).trim(); var m = /^(\d{1,4})\s*[\/:]\s*(\d{1,4})$/.exec(t), x; if (m && +m[2]) { x = m[1] / m[2]; return x >= .25 && x <= 8 ? { x: x, t: +m[1] + "/" + +m[2], n: +m[1], d: +m[2] } : null; } if (/^\d+(\.\d{1,5})?$/.test(t)) { x = +t; return x >= .25 && x <= 8 ? { x: x, t: t } : null; } return null; };
  AT.hz = function (root, v, jiHz) { var q = v.r && AT.ratio(v.r), f = 440 * Math.pow(2, (root - 69 + (q ? 0 : v.st)) / 12) * (q ? q.x : 1) * Math.pow(2, v.ct / 1200); return Math.max(8, f + (v.h || 0) * (jiHz || 0)); };
  AT.setRatio = function (v, t) { var q = AT.ratio(t); if (!q) { delete v.r; return false; } v.r = q.t; v.ct = 0; v.st = Math.max(-24, Math.min(36, Math.round(12 * Math.log2(q.x)))); return true; };
  // what two voices do to each other: beats between them or between two of their harmonics (harmonic a of one, b of the other), difference tones
  AT.pairs = function (hz) {
    var beats = [], diffs = []; for (var i = 0; i < hz.length; i++) for (var j = i + 1; j < hz.length; j++) {
      var f = Math.min(hz[i], hz[j]), g = Math.max(hz[i], hz[j]), best = null; for (var a = 1; a <= 8; a++) for (var b = 1; b <= a; b++) { var d = Math.abs(a * f - b * g); if (d < 12 && Math.max(a * f, b * g) < 6000 && (!best || a < best.a)) best = { i: hz[i] <= hz[j] ? i : j, j: hz[i] <= hz[j] ? j : i, a: a, b: b, hz: d }; }
      if (best) beats.push(best); if (g - f >= 30) diffs.push({ i: i, j: j, hz: g - f }); } return { beats: beats.sort(function (p, q) { return p.a - q.a; }), diffs: diffs.sort(function (p, q) { return p.hz - q.hz; }) };
  };

  // ---- the long piece. Its score, speeds and increments are this site's own (the idea is Longplayer's). Times in whole milliseconds of the score.
  var LEN = 1200000, PTR = [{ n: 1, d: 1, st: 0, inc: 61003 }, { n: 1, d: 2, st: -12, inc: 7019 }, { n: 4, d: 3, st: 5, inc: 211007 }, { n: 2, d: 3, st: -7, inc: 33013 }, { n: 3, d: 2, st: 7, inc: 487009 }];
  AT.PTR = PTR; AT.EPOCH = Date.UTC(2026, 11, 1) / 1000;
  AT.score = (function () { var s = 20261201, o = [], t = 0, d = 5; function R() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; } while (t < LEN) { d = Math.max(0, Math.min(12, d + Math.round((R() - .5) * 8))); o.push({ t: Math.round(t), d: d, v: .35 + .4 * R() }); t += 2500 + 9500 * R() * R(); } return o; })();
  // pointer i, jump number n: where it starts, in ms of its own (stretched) score
  AT.len = function (p) { return LEN * p.d / p.n; };
  AT.start = function (i, n) { var p = PTR[i], L = AT.len(p); return Number((BigInt(n) * BigInt(p.inc)) % BigInt(L)); };
  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  AT.meets = function (n, every) { for (var i = 0, m = 1; i < n; i++) { var L = AT.len(PTR[i]), o = L / gcd(L, PTR[i].inc); m = m / gcd(m, o) * o; } return m * every; };
  // the notes of pointer i between times a and b (seconds passed): [{ t, d, v, st }]
  AT.notes = function (i, a, b, every) {
    var p = PTR[i], L = AT.len(p), k = p.d / p.n, out = []; if (a < 0) a = 0;
    for (var n = Math.floor(a / every); n * every < b; n++) { var t0 = n * every, x = Math.max(a, t0), y = Math.min(b, t0 + every), s = AT.start(i, n), from = (s + (x - t0) * 1000) % L, span = (y - x) * 1000;
      for (var w = 0; w < 2; w++) { var lo = from - w * L, hi = lo + span; if (hi <= 0) continue; var l = 0, h = AT.score.length; while (l < h) { var m = (l + h) >> 1; if (AT.score[m].t * k < lo) l = m + 1; else h = m; } for (; l < AT.score.length && AT.score[l].t * k < hi; l++) { var e = AT.score[l]; out.push({ t: x + (e.t * k - lo) / 1000, d: e.d, v: e.v, st: p.st }); } } }
    return out.sort(function (u, v) { return u.t - v.t; });
  };

  // ---- the controls (made early, like the cell's)
  AT.controls = function (w, insts) {
    var K = SynthKit.kit, el = K.el, D = AT.DEF, pct = function (v) { return Math.round(v * 100) + "%"; }, off = function (v) { return v < .005 ? "off" : pct(v); }, B = {};
    function box(id, t) { var d = el("details", "amb-nb amb-tech amb-t-" + id); d.appendChild(el("summary", "", t)); d.open = true; w.body.appendChild(d); B[id] = d; return d; }
    function grp(d, h) { var g = el("div", "sk-ctls amb-techg"); if (h) g.appendChild(el("strong", "amb-cellh", h)); d.appendChild(g); return g; }
    function num(g, k, label, lo, hi, step, fmt, log) { w.num(k, { label: label, min: lo, max: hi, step: step, value: D[k], fmt: fmt, log: log }, g); }
    var d = box("tape", "Tape delay system: a long echo that feeds back into itself"), g = grp(d);
    num(g, "taMix", "Tape level", 0, 1.2, .01, off); num(g, "taTime", "Time round the tape", 3, 30, .1, function (v) { return v.toFixed(1) + " s"; }); num(g, "taFb", "Feedback", 0, .97, .01, pct); num(g, "taTone", "Tone", 400, 12000, 0, K.fmtHz, true); num(g, "taWow", "Wobble", 0, 1, .01, off); num(g, "taVerb", "Into the reverb", 0, 1, .01, off);
    w.pick("taHold", "Hold", [["off", "Off"], ["on", "Freeze (loop for ever)"]], "off", g);
    g = grp(d, "What goes in"); [["taCell", "Cells"], ["taLoops", "Loops"], ["taDrone", "Drone"], ["taChimes", "Wind chimes"], ["taBell", "Struck bell"], ["taJump", "Long piece"], ["taMic", "Microphone"]].forEach(function (x) { num(g, x[0], x[1], 0, 1.5, .01, off); });
    d = box("wear", "Wear: the tapes get old"); g = grp(d); num(g, "wear", "Wears out", 0, 1, .01, function (v) { return v < .005 ? "never" : "in " + AT.mins(AT.life(v)); }); num(g, "wearDark", "Gets darker", 0, 1, .01, off); num(g, "wearDrop", "Drops out", 0, 1, .01, off);
    d = box("jump", "Long piece: pointers that jump"); g = grp(d); num(g, "jumpLvl", "Long piece level", 0, 1.5, .01, off); w.pick("jumpInst", "Sound", insts.filter(function (x) { return x[0] !== "same"; }), D.jumpInst, g); num(g, "jumpN", "Pointers", 1, 5, 1, String); num(g, "jumpEvery", "Jump every", 10, 300, 5, function (v) { return Math.round(v) + " s"; }); num(g, "jumpOct", "Octave", -3, 3, 1, function (v) { return v ? (v > 0 ? "+" : "") + v : "as written"; }); w.pick("jumpFrom", "Counts from", [["play", "when you press Play"], ["clock", "1 December 2026 (the same for everyone)"]], "play", g);
    w.wornAt = 0; w.renew = function () { w.wornAt = 0; w.wearGen = (w.wearGen || 0) + 1; var r = w.run && w.run(); if (r && r.tech) r.tech.renew(); };
    return B;
  };
  AT.life = function (v) { return 3600 * Math.pow(1 / 60, v); };   // seconds: an hour down to a minute
  AT.mins = function (s) { return s < 90 ? Math.round(s) + " s" : (s / 60 < 10 ? (s / 60).toFixed(1) : Math.round(s / 60)) + " min"; };

  // ---- the sound. api = { c, hubs, out, revIn, V, w, root(), notes(), pcs(), play(i, m, t, v), jumpOut, solo() }
  AT.engine = function (a) {
    var c = a.c, w = a.w, V = a.V, dead = false, T = null, made = false, ins = {}, stopping = false, capped = false, chains = new Map(), last = c.currentTime, t0 = c.currentTime + .5, upto = null, mic = null, N = {};
    function to(p, v) { p.setTargetAtTime(v, c.currentTime, .1); }
    function send() { if (T) T.port.postMessage({ time: V("taTime"), fb: capped ? Math.min(.55, V("taFb")) : V("taFb"), tone: Math.max(200, V("taTone")), wow: w.P.taWow, hold: w.P.taHold === "on" && !stopping }); }
    function level() { if (N.out && !stopping) { to(N.out.gain, a.solo() ? 0 : V("taMix")); to(N.rev.gain, a.solo() ? 0 : V("taMix") * w.P.taVerb); } }
    function need() {
      if (made || dead || V("taMix") < .003) return; made = true;
      N.in = c.createGain(); N.out = c.createGain(); N.rev = c.createGain(); N.out.gain.value = N.rev.gain.value = 0; N.ready = AT.load(c).then(function () {
        if (dead) return; T = AT.node(c); T.port.onmessage = function (e) { N.meter = e.data; }; send(); N.in.connect(T); T.connect(N.out); T.connect(N.rev); N.out.connect(a.out); N.rev.connect(a.revIn);
        [["taCell", "Cell"], ["taLoops", "Loops"], ["taDrone", "Drone"], ["taChimes", "Chimes"], ["taBell", "Bell"], ["taJump", "Jump"]].forEach(function (x) { if (!a.hubs[x[1]]) return; var g = c.createGain(); g.gain.value = w.P[x[0]]; a.hubs[x[1]].connect(g); g.connect(N.in); ins[x[0]] = g; }); ins.taMic = c.createGain(); ins.taMic.gain.value = w.P.taMic; ins.taMic.connect(N.in); if (mic) mic.connect(ins.taMic); level();
      }).catch(function (e) { console.warn("Ambient Generator: the tape delay needs AudioWorklet. " + e.message); });
    }
    // wear: a chain (filter and holes) for each place notes go, made only once something has worn
    function worn(dest, t, pass) {
      if (w.P.wear < .005 && w.wornAt <= 0) return dest; var q = chains.get(dest);
      if (!q) { q = { g: c.createGain(), lp: c.createBiquadFilter(), pass: -1, x: 0 }; q.lp.type = "lowpass"; q.lp.Q.value = -3; q.lp.frequency.value = 18000; q.g.connect(q.lp); q.lp.connect(dest); chains.set(dest, q); }
      if (q.pass !== pass) { q.pass = pass; q.x = w.wornAt; q.lp.frequency.setTargetAtTime(18000 * Math.pow(250 / 18000, Math.pow(q.x, 1.4) * w.P.wearDark), Math.max(c.currentTime, t - .1), .05); }
      var p = Math.pow(q.x, 2) * w.P.wearDrop; if (Math.random() < p * .92) return null;   // slow at first, quicker near the end
      if (Math.random() < p) { var h = t + .1 + Math.random() * 1.5, l = .05 + Math.random() * .5 * (1 + q.x); q.g.gain.setTargetAtTime(.02, h, .01); q.g.gain.setTargetAtTime(1, h + l, .04); }
      return q.g;
    }
    function elapsed(now) { return w.P.jumpFrom === "clock" ? Date.now() / 1000 - AT.EPOCH : now - t0; }
    function tickJump(now) {
      var el = elapsed(now), key = w.P.jumpFrom + w.P.jumpEvery + "," + w.P.jumpN; if (V("jumpLvl") < .003) { upto = null; return; } if (!upto || upto.key !== key || Math.abs(upto.t - el) > 2) upto = { key: key, t: Math.max(0, el) };
      var b = el + .2; if (b <= upto.t) return; for (var i = 0; i < w.P.jumpN; i++) AT.notes(i, upto.t, b, w.P.jumpEvery).forEach(function (e) { var n = a.notes(), P = a.pcs(), d = Math.min(e.d, n.length - 1), m = n[d] + e.st, k = 0; while (P.indexOf((((m - a.root()) % 12) + 12) % 12) < 0 && k++ < 12) m--; m += 12 * w.P.jumpOct; if (m >= 12 && m <= 120) a.play(i, m, now + Math.max(.005, e.t - el), e.v, e.st < -4 ? 9 : 6); }); upto.t = b;
    }
    var E = { worn: worn, nodes: N, tape: function () { return T; }, chains: chains, elapsed: elapsed,
      tick: function (now) { var dt = Math.max(0, Math.min(1, now - last)); last = now; need(); if (w.P.wear >= .005) w.wornAt = Math.min(1, w.wornAt + dt / AT.life(w.P.wear)); tickJump(now); if (mic && mic.mediaStream && !mic.mediaStream.active) E.mic(null); },
      push: function (k) { if (k === "taMix") { need(); level(); } else if (k === "taVerb") level(); else if (ins[k]) to(ins[k].gain, w.P[k]); else if (/^ta/.test(k)) send(); },
      solo: level, renew: function () { chains.forEach(function (q) { q.pass = -1; q.x = 0; q.g.gain.cancelScheduledValues(c.currentTime); q.g.gain.setTargetAtTime(1, c.currentTime, .05); q.lp.frequency.setTargetAtTime(18000, c.currentTime, .1); }); },
      drop: function (dest) { var q = chains.get(dest); if (q) { chains.delete(dest); setTimeout(function () { try { q.lp.disconnect(); } catch (e) {} }, 12000); } },
      hasMic: function () { return !!mic; },
      mic: function (n) { if (mic) try { mic.disconnect(); } catch (e) {} mic = n; if (mic && ins.taMic) mic.connect(ins.taMic); },
      // gentle stops: nothing new goes in, a frozen loop lets go, and the tape fades. Returns the seconds it needs
      windDown: function (mode, secs) { if (!T) return 0; var now = c.currentTime, L = mode === "fade" ? secs : Math.min(60, Math.max(8, 4 * V("taTime"))); capped = true; stopping = true; send(); N.in.gain.setTargetAtTime(0, now, .3); [N.out, N.rev].forEach(function (g) { var v = g.gain.value; g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(v, now); g.gain.linearRampToValueAtTime(0, now + L); }); return L; },
      stop: function () { dead = true; E.mic(null); if (T) { T.port.postMessage({ kill: 1 }); T.port.onmessage = null; try { T.disconnect(); N.in.disconnect(); } catch (e) {} } Object.keys(ins).forEach(function (k) { try { ins[k].disconnect(); } catch (e) {} }); chains.forEach(function (q) { var l = q.lp; setTimeout(function () { try { l.disconnect(); } catch (e) {} }, 8000); }); chains.clear(); } };
    need(); return E;
  };

  // ---- one drone voice's ratio, and what the voices do together
  AT.voiceRow = function (w, row, v, i, changed) {
    var el = SynthKit.kit.el, l = el("label", "amb-jr"), x = el("input"); x.type = "text"; x.value = v.r || ""; x.placeholder = "e.g. 3/2"; x.setAttribute("aria-label", "Drone voice " + (i + 1) + " ratio to the key note"); x.autocomplete = "off"; l.appendChild(el("span", "", "Ratio")); l.appendChild(x); row.appendChild(l);
    x.onchange = function () { var t = x.value.trim(); if (!t) delete v.r; else if (!AT.ratio(t)) { w.techSay("“" + t + "” is not a ratio this can play. Write two whole numbers such as 3/2 or 7:4; it has to lie between 1/4 and 8."); x.value = v.r || ""; return; } else AT.setRatio(v, t); w.techSay(""); w.renderVoices(); changed(); };
    var h = el("output", "amb-jh", ""); row.appendChild(h); h.setAttribute("data-v", i);
  };
  AT.tunings = [["Pure fifths", ["1/1", "3/2", "2/1", "3/1"]], ["Pure major chord", ["1/1", "5/4", "3/2", "2/1"]], ["Harmonics 4 to 8", ["1/1", "5/4", "3/2", "7/4", "2/1"]], ["Primes 2, 3, 7, 11", ["1/1", "2/1", "3/2", "7/4", "11/8"]]];
  AT.drone = function (w, parts, changed) {
    var K = SynthKit.kit, el = K.el, d = el("div", "amb-ji"), b = el("div", "sk-presets"), g = el("div", "sk-ctls"), msg = el("div", "amb-nerr"), out = el("div", "amb-jo"); msg.setAttribute("role", "alert"); [b, g, msg, out].forEach(function (x) { d.appendChild(x); }); parts.appendChild(d);
    w.techSay = function (t) { msg.textContent = t; };
    b.appendChild(el("span", "sk-cl", "Pure ratios")); AT.tunings.forEach(function (T) { K.button(b, T[0], function () { w.setVoices(T[1].map(function (r, i) { var v = {}; AT.setRatio(Object.assign(v, { st: 0, ct: 0 }), r); return [v.st, 0, [.5, .3, .25, .2, .18][i], v.r]; })); w.c.ddet.set(0); }); });
    K.button(b, "Keyboard tuning", function () { w.P.voices.forEach(function (v) { delete v.r; }); w.renderVoices(); changed(); });
    K.button(b, "Spread into close copies", function () { w.spreadVoices(); }, "btn-outline-primary"); K.button(b, "Take the copies away", function () { w.P.voices = w.P.voices.filter(function (v) { return !v.h; }); w.c.jiHz.set(0); w.renderVoices(); changed(); });
    w.spreadVoices = function () {   // fills the table (twelve voices) with copies of the notes there, unevenly placed, the levels evened out
      var P = [-1, .62, -.41, .87, .23, -.74, .5, -.17, .95, -.56, .36], a = w.P.voices.filter(function (v) { return !v.h; }), n = a.length; if (!n || n > 6) { w.techSay(n ? "Spread needs six voices or fewer to copy." : "Add a voice first."); return; } var cap = w.layers ? w.layers.room(1) : 12, each = Math.floor(cap / n), o = []; if (each < 2) { w.techSay("The other drone layers leave no room for copies."); return; } a.forEach(function (v) { for (var k = 0; k < each; k++) o.push([v.st, v.ct, Math.min(1, v.lvl / Math.sqrt(each)), v.r, k ? P[k - 1] : 0]); }); w.setVoices(o); w.c.ddet.set(0); if (w.c.jiHz.value < .05) w.c.jiHz.set(1); w.techSay(""); };
    w.num("jiHz", { label: "Spread of the copies", min: 0, max: 8, step: .01, value: 0, fmt: function (v) { return v < .03 ? "none" : "±" + v.toFixed(2) + " Hz"; } }, g);
    var sig = ""; w.jiText = function () { var r = w.rootNow(), hz = w.P.voices.map(function (v) { return AT.hz(r, v, w.P.jiHz); }), p = AT.pairs(hz); return { hz: hz, beats: p.beats, diffs: p.diffs }; };
    var NN = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"]; function nm(f) { var x = 69 + 12 * Math.log2(f / 440), m = Math.round(x), c = Math.round((x - m) * 100); return NN[(m % 12 + 12) % 12] + (Math.floor(m / 12) - 1) + (c ? " " + (c > 0 ? "+" : "−") + Math.abs(c) + "¢" : ""); }
    function draw() {
      var s = w.rootNow() + "|" + w.P.jiHz + "|" + w.P.voices.map(function (v) { return [v.st, v.ct, v.r, v.h, v.lvl > 0]; }).join(); if (s === sig && d.querySelector("p")) return; sig = s; var x = w.jiText(); [].forEach.call(d.parentNode.querySelectorAll(".amb-jh"), function (o) { var f = x.hz[o.getAttribute("data-v")]; if (f) o.textContent = f.toFixed(2) + " Hz"; }); out.innerHTML = "";
      var b1 = x.beats.filter(function (y) { return y.hz > .004; }).slice(0, 8), p0 = x.beats.filter(function (y) { return y.hz <= .004; }).length;
      var p = el("p", "", ""); p.appendChild(el("strong", "", "Beats: ")); p.appendChild(document.createTextNode(b1.length ? b1.map(function (y) { return "voices " + (y.i + 1) + " and " + (y.j + 1) + (y.a > 1 ? " (harmonic " + y.a + " against harmonic " + y.b + ")" : "") + " " + y.hz.toFixed(2) + " a second" + (y.hz < .5 ? ", one every " + (1 / y.hz).toFixed(1) + " s" : ""); }).join("; ") + (x.beats.length - p0 > b1.length ? "; and " + (x.beats.length - p0 - b1.length) + " more." : ".") : "none.")); if (p0) p.appendChild(document.createTextNode(" " + p0 + (p0 === 1 ? " pair is" : " pairs are") + " exactly in tune: no beats at all.")); out.appendChild(p);
      p = el("p", "", ""); p.appendChild(el("strong", "", "Difference tones: ")); p.appendChild(document.createTextNode(x.diffs.length ? x.diffs.slice(0, 6).map(function (y) { return (y.i + 1) + " and " + (y.j + 1) + " → " + y.hz.toFixed(1) + " Hz (" + nm(y.hz) + ")"; }).join("; ") + ". You may hear them in your ear when two plain tones are loud: the generator does not play them." : "none (no two voices are 30 Hz or more apart).")); out.appendChild(p);
    }
    setInterval(function () { if (d.clientWidth) draw(); }, 300); w.drawJi = function () { sig = ""; draw(); };
  };

  // ---- the parts on screen that are not controls
  AT.attach = function (w, parts) {
    var B = parts.boxes; if (!B.tape) return; var K = SynthKit.kit, el = K.el, top = el("div", "amb-cue"), m = el("span", "amb-cue-n", ""); B.tape.insertBefore(top, B.tape.children[1]);
    K.button(top, "Freeze / let go", function () { w.c.taHold.set(w.P.taHold === "on" ? "off" : "on"); }, "btn-outline-primary"); var mb = K.button(top, "🎤 Microphone into the tape", function () { w.tape.mic(!w.tape.on); }); mb.setAttribute("aria-pressed", "false"); top.appendChild(m);
    var ring = el("div", "amb-tp"), bar = el("i"); ring.appendChild(bar); B.tape.insertBefore(ring, B.tape.children[2]);
    w.tape = { on: false, mic: function (y) { if (!y) { w.tape.on = false; var r0 = w.run(); if (r0 && r0.tech) r0.tech.mic(null); show(); SynthKit.micOff(); return; } if (w.P.taMix < .01) w.c.taMix.set(.8); if (!w.running) w.start(); m.textContent = "Opening the microphone… use headphones.";
      return SynthKit.mic().then(function (n) { var r = w.run(); if (!r || !r.tech) { n.disconnect(); SynthKit.micOff(); return; } w.tape.on = true; r.tech.mic(n); show(); }, function (e) { m.textContent = "Microphone: " + (e.message || e.name); }); } };
    function show() { mb.classList.toggle("sk-on", w.tape.on); mb.setAttribute("aria-pressed", String(w.tape.on)); m.textContent = w.tape.on ? "The microphone goes into the tape only. Use headphones." : ""; }
    var wb = el("div", "amb-cue"), wm = el("div", "amb-tp"), wi = el("i"), wt = el("span", "amb-cue-n", ""); wm.appendChild(wi); B.wear.insertBefore(wb, B.wear.children[1]); K.button(wb, "Renew the tapes", function () { w.renew(); }, "btn-outline-primary"); wb.appendChild(wt); B.wear.appendChild(wm);
    var jl = el("div", "amb-jp"), jt = el("div", "amb-cue-n", ""), rows = []; B.jump.appendChild(jl); B.jump.appendChild(jt); AT.PTR.forEach(function (p) { var r = el("div", "amb-jpr"), i = el("i"), o = el("i", "amb-jpn"); r.appendChild(i); r.appendChild(o); r.title = "Speed ×" + p.n + "/" + p.d + ", " + (p.st ? (p.st > 0 ? "+" : "") + p.st + " semitones" : "at pitch"); jl.appendChild(r); rows.push([r, i, o]); });
    function clock(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
    setInterval(function () {
      var r = w.run(), t = r && r.tech; if (w.tape.on && !(t && t.hasMic())) { w.tape.on = false; show(); }
      if (B.tape.clientWidth) { var M = t && t.nodes.meter; bar.style.width = M ? Math.min(100, Math.max(0, 100 + 100 * Math.log10(M.pk + 1e-4) / 3)) + "%" : "0"; ring.title = M ? "Level on the tape; " + M.t.toFixed(1) + " s round" : ""; }
      if (B.wear.clientWidth) { wi.style.width = w.wornAt * 100 + "%"; wt.textContent = w.P.wear < .005 ? (w.wornAt ? "Worn " + Math.round(w.wornAt * 100) + "%, and staying there." : "The tapes do not wear.") : w.wornAt >= 1 ? "Worn out." : "Worn " + Math.round(w.wornAt * 100) + "%" + (r ? ", " + AT.mins((1 - w.wornAt) * AT.life(w.P.wear)) + " left." : "."); }
      if (B.jump.clientWidth) { var e = w.P.jumpFrom === "clock" ? Date.now() / 1000 - AT.EPOCH : t ? Math.max(0, t.elapsed(r.ctx.currentTime)) : 0, n = Math.floor(Math.max(0, e) / w.P.jumpEvery), y = AT.meets(w.P.jumpN, w.P.jumpEvery); rows.forEach(function (q, i) { var L = AT.len(AT.PTR[i]), s = AT.start(i, n), p = (s + (e - n * w.P.jumpEvery) * 1000) % L; q[0].style.opacity = i < w.P.jumpN ? 1 : .25; q[1].style.left = p / L * 100 + "%"; q[2].style.left = AT.start(i, n + 1) / L * 100 + "%"; });
        jt.textContent = "Jump " + n.toLocaleString() + ", the next in " + clock((n + 1) * w.P.jumpEvery - e) + ". Dots: now; rings: where each pointer starts next. The same combination comes round again after " + AmbientMod.dur(y) + "."; }
    }, 200);
  };
  var s = document.createElement("style");
  s.textContent = ".amb-techg{display:flex;flex-wrap:wrap;gap:.5rem .6rem;padding-top:.3rem}.amb-jr{display:inline-flex;gap:.3rem;align-items:center;margin:0;font-size:.8rem}.amb-jr input{width:5rem;font-family:var(--font-mono);font-size:.8rem;border:1px solid var(--site-border);background:var(--site-surface);color:var(--site-ink)}.amb-jh{font-family:var(--font-mono);font-size:.75rem;color:var(--site-ink-2)}.amb-ji{border-top:1px solid var(--site-border);margin-top:.4rem;padding-top:.3rem}.amb-jo p{font-size:.85rem;margin:.25rem 0}.amb-tp{position:relative;height:8px;border:1px solid var(--site-border);border-radius:4px;overflow:hidden;margin:.4rem 0;max-width:38rem}.amb-tp i{display:block;height:100%;width:0;background:var(--site-accent)}" +
    ".amb-jp{margin:.4rem 0;max-width:38rem}.amb-jpr{position:relative;height:14px;border-bottom:1px solid var(--site-border);margin-bottom:4px}.amb-jpr i{position:absolute;bottom:-4px;width:9px;height:9px;margin-left:-4px;border-radius:50%;background:var(--site-accent)}.amb-jpr i.amb-jpn{background:none;border:2px solid var(--site-ink-2)}.amb-syn .amb-tech>summary{display:none}.amb-panel .amb-tech .sk-c:not(.sk-s){width:5.4rem;text-align:center;align-items:center}.amb-panel .amb-tech .sk-c .sk-cl{text-transform:none;letter-spacing:0;line-height:1.15}.amb-panel .amb-tech .sk-c output{font-size:.7rem}" +
    ".amb-tabs .amb-panel .amb-techg{display:block}.amb-tabs .amb-panel .amb-tech .sk-c{display:grid;grid-template-columns:minmax(0,1fr) auto;width:100%!important;text-align:left!important;margin:0 0 .5rem;gap:0 .6rem}.amb-tabs .amb-tech .sk-c output{grid-column:2;grid-row:1;text-align:right}.amb-tabs .amb-tech .sk-c input[type=range]{width:100%;height:36px;grid-column:1/-1;touch-action:pan-y;margin:0}.amb-tabs .amb-panel .amb-tech .sk-s{grid-template-columns:7rem minmax(0,1fr)}.amb-tabs .amb-tech select{min-width:0;width:100%}";
  document.head.appendChild(s);
})();
