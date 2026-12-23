// ambient-fx.js — the Ambient Generator's shimmer and fancy delays: one AudioWorklet processor, stereo, used twice.
//   AmbientFx.load(ctx) -> Promise; AmbientFx.node(ctx) -> AudioWorkletNode with port messages { mode, time, fb, ratio, on, kill }
// Modes: shift (two-grain pitch shifter, nothing fed back: the shimmer, which the kit puts in the reverb's feedback path), rise (a delay whose
// every repeat is shifted again), reverse (each repeat plays backwards), taps (six taps at uneven times, panned), blur (an all-pass chain in
// the feedback), cloud (grains of the last seconds, some an octave up or down). Feedback goes through tanh, so it cannot run away. Switched
// off (on: false) it fades out and then returns silence without computing.
(function () {
  "use strict";
  function code() {
    class AmbFx extends AudioWorkletProcessor {
      constructor() {
        super(); this.N = 1 << 19; this.L = new Float32Array(this.N); this.R = new Float32Array(this.N); this.w = 0; this.mode = "shift"; this.want = "shift"; this.t = .5; this.time = .5; this.fb = 0; this.f = 0; this.ratio = 2; this.r = 2; this.on = false; this.g = 0; this.ph = 0; this.lpL = this.lpR = 0; this.alive = true;
        this.ap = [1051, 1723, 2689, 3907].map(n => ({ n, l: new Float32Array(n), r: new Float32Array(n), i: 0 })); this.gr = []; this.next = 0;
        this.port.onmessage = e => { const m = e.data; if (m.mode) this.want = m.mode; if (m.time != null) this.time = Math.max(.02, Math.min(8, m.time)); if (m.fb != null) this.f = Math.max(0, Math.min(1.05, m.fb)); if (m.ratio) this.ratio = m.ratio; if (m.on != null) this.on = m.on; if (m.kill) this.alive = false; };
      }
      rd(b, d) { let p = this.w - d; while (p < 0) p += this.N; const i = p | 0, f = p - i, M = this.N - 1; return b[i & M] + (b[(i + 1) & M] - b[i & M]) * f; }
      // two overlapped grains (sin windows: their powers add to 1, so noise holds steady; sin² made it swing 3 dB. Measured 2026-12-01) whose delay ramps: a pitch shift of ratio r starting d samples back
      sh(b, d, W, k) { let y = 0; for (let j = 0; j < 2; j++) { const p = (this.ph + j / 2) % 1, v = Math.sin(Math.PI * p); y += this.rd(b, d + 2 + (k > 1 ? 1 - p : p) * W) * v; } return y * .8; }
      process(ins, outs) {
        const I = ins[0], O = outs[0], n = O[0].length, oL = O[0], oR = O[1] || O[0], iL = I[0], iR = I[1] || I[0], sr = sampleRate, M = this.N - 1;
        if (!this.on && this.g < 1e-4 && this.mode === this.want) { if (!this.off) { this.L.fill(0); this.R.fill(0); this.gr = []; this.off = true; } return this.alive; } this.off = false;
        const W = sr * .12;
        for (let s = 0; s < n; s++) {
          const goal = this.on && this.mode === this.want ? 1 : 0; this.g += (goal - this.g) * 8 / sr * (goal ? 1 : 1.5);
          if (this.mode !== this.want && this.g < .003) { this.mode = this.want; this.ph = 0; this.gr = []; }
          this.t += (this.time - this.t) * 6 / sr; this.fb += (this.f - this.fb) * 20 / sr; this.r = this.ratio;
          const D = Math.min(this.N - W * 2 - 8, this.t * sr), x = iL ? iL[s] : 0, y = iR ? iR[s] : 0; let a = 0, b = 0, m = this.mode;
          if (m === "shift" || m === "rise") { const k = this.r; a = this.sh(this.L, m === "rise" ? D : 1, W, k); b = this.sh(this.R, m === "rise" ? D : 1, W, k); this.ph += Math.abs(k - 1) / W; if (this.ph >= 1) this.ph -= 1; if (k === 1) this.ph = .5; }
          else if (m === "reverse") { const T = Math.max(400, D); this.ph += 1 / T; if (this.ph >= 1) this.ph -= 1; const z = this.N - 4; for (let j = 0; j < 2; j++) { const p = (this.ph + j / 2) % 1, g = Math.sin(Math.PI * p) * .85; a += this.rd(this.L, Math.min(z, 2 + 2 * p * T)) * g; b += this.rd(this.R, Math.min(z, 2 + 2 * p * T)) * g; } }
          else if (m === "taps") { const T = [.21, .34, .47, .63, .81, 1], G = [.35, .45, .4, .5, .45, .6]; for (let j = 0; j < 6; j++) { const l = j % 2 ? .3 : 1, d = D * T[j]; a += this.rd(this.L, d + 2) * G[j] * l; b += this.rd(this.R, d + 2) * G[j] * (1.3 - l); } }
          else if (m === "blur") { a = this.rd(this.L, D + 2); b = this.rd(this.R, D * .93 + 2); for (const p of this.ap) { const u = p.l[p.i], v = p.r[p.i], xl = a + u * .6, xr = b + v * .6; a = u - xl * .6; b = v - xr * .6; p.l[p.i] = xl; p.r[p.i] = xr; p.i = (p.i + 1) % p.n; } }
          else if (m === "cloud") { if (--this.next <= 0 && this.gr.length < 40) { this.next = sr * (.012 + Math.random() * .006); const k = [1, 1, 1, 2, 2, .5, this.r][Math.random() * 7 | 0], len = sr * (.25 + Math.random() * .4), pan = Math.random(); this.gr.push({ d: 4 + Math.max(0, (k - 1) * len) + Math.random() * D, k, len, i: 0, l: Math.cos(pan * 1.57), r: Math.sin(pan * 1.57) }); }
            for (let j = this.gr.length - 1; j >= 0; j--) { const g = this.gr[j], u = Math.sin(Math.PI * g.i / g.len), d = Math.min(this.N - 4, Math.max(2, g.d + g.i * (1 - g.k))); a += this.rd(this.L, d) * u * u * g.l * .2; b += this.rd(this.R, d) * u * u * g.r * .2; if (++g.i >= g.len) this.gr.splice(j, 1); } }
          const c = m === "shift" ? 0 : m === "cloud" ? this.fb * .3 : this.fb; this.lpL += (a - this.lpL) * .35; this.lpR += (b - this.lpR) * .35;
          const cross = m === "taps" || m === "cloud" ? .5 : 1; this.L[this.w] = x + Math.tanh((this.lpL * cross + this.lpR * (1 - cross)) * c * (m === "taps" ? .55 : 1)); this.R[this.w] = y + Math.tanh((this.lpR * cross + this.lpL * (1 - cross)) * c * (m === "taps" ? .55 : 1));
          this.w = (this.w + 1) & M; oL[s] = a * this.g; if (oR !== oL) oR[s] = b * this.g;
        }
        return this.alive;
      }
    }
    registerProcessor("amb-fx", AmbFx);
  }
  var AF = window.AmbientFx = {}, loaded = new WeakMap();
  AF.load = function (c) { if (!loaded.has(c)) { var u = URL.createObjectURL(new Blob(["(" + code + ")()"], { type: "application/javascript" })); loaded.set(c, c.audioWorklet ? c.audioWorklet.addModule(u) : Promise.reject(new Error("no AudioWorklet"))); } return loaded.get(c); };
  AF.node = function (c) { return new AudioWorkletNode(c, "amb-fx", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: "explicit" }); };
  // dry-free send effects for the kit: shimmer from revOut back into revIn; the fancy delay from bus to comp and the reverb
  AF.attach = function (c, n) {
    var sh, fd, dead = false, shG = c.createGain(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), dl = c.createDelay(.1), lim = c.createWaveShaper(), send = c.createGain(), last = {}, A = new Float32Array(1025);
    for (var i = 0; i < 1025; i++) { var x = i / 512 - 1; A[i] = Math.tanh(x * 1.5) / 1.5; } lim.curve = A; hp.type = "highpass"; hp.frequency.value = 220; hp.Q.value = -3; lp.type = "lowpass"; lp.Q.value = -3; dl.delayTime.value = .02; shG.gain.value = 0; send.gain.value = 0;
    function set(v) {   // v = { shim, shimI, shimT, f2, f2mix, f2time, f2fb, f2int }
      var t = c.currentTime; last = v; shG.gain.setTargetAtTime(v.shim * 1.1, t, .15); lp.frequency.setTargetAtTime(v.shimT, t, .15); send.gain.setTargetAtTime(v.f2 === "off" ? 0 : v.f2mix, t, .15); if (!sh) return;
      sh.port.postMessage({ ratio: Math.pow(2, v.shimI / 12), on: v.shim > .005 }); fd.port.postMessage({ mode: v.f2 === "off" ? null : v.f2, on: v.f2 !== "off" && v.f2mix > .003, time: v.f2time, fb: v.f2fb, ratio: Math.pow(2, v.f2int / 12) });
    }
    AF.load(c).then(function () { if (dead) return; sh = AF.node(c); fd = AF.node(c); n.revOut.connect(sh); sh.connect(hp); hp.connect(lp); lp.connect(lim); lim.connect(shG); shG.connect(dl); dl.connect(n.revIn); n.bus.connect(send); send.connect(fd); fd.connect(n.out); fd.connect(n.fdRev || n.revIn); set(last); }).catch(function (e) { console.warn("Ambient Generator: shimmer and fancy delays need AudioWorklet. " + e.message); });
    return { set: set, shimmerOut: shG, delayOut: function () { return fd; }, stop: function () { dead = true; [sh, fd].forEach(function (x) { if (x) { x.port.postMessage({ kill: 1 }); x.disconnect(); } }); dl.disconnect(); send.disconnect(); } };
  };
})();
