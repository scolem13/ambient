// tanpura.js — one plucked tanpura string (global Tanpura). Used by the Ambient Generator's drone (lessons/ambient-drones.js) and the Drone in the
// navbar (practice-widgets.js, sound "jawari").
//   Tanpura.buffers(ctx, { harm, keep }) -> [plain, buzzing] AudioBuffers of one pluck at Tanpura.BASE Hz (kept; harm 48 = all harmonics,
//     keep(n, harm) -> gain of harmonic n). Other notes: play it at playbackRate = Hz / Tanpura.BASE.
//   Tanpura.render(sampleRate, buzz 0 | 1, harm, keep) -> Float32Array
// What makes the sound: the string grazes a curved bridge (jawari), so the strong harmonics are not fixed. A band of them starts high and slides down while
// the note rings, with the fundamental weak under it. Here each harmonic is a sine with its own loudness over time, the band drawn by rule:
// its centre goes from about the 26th harmonic towards the 3rd, coming up a moment after the finger leaves. Every harmonic also wavers slowly, as a real
// string's do. Every number is this site's choice by rule, NOT measured from an instrument (unverified).
(function () {
  "use strict";
  var T = window.Tanpura = { BASE: 110, SECS: 8 }, N = 40, kept = {};
  T.render = function (sr, buzz, harm, keep) {
    var len = Math.round(sr * T.SECS), y = new Float32Array(len), BL = 128, h = harm == null ? 48 : harm, i, k, p = 0;
    for (var n = 1; n <= N; n++) {
      var w = 2 * Math.PI * n * T.BASE / sr, cw = 2 * Math.cos(w), ph = n * n * .7, s1 = Math.sin(ph - w), s2 = Math.sin(ph - 2 * w), q = keep ? keep(n, h) : 1, was = 0;
      var a0 = Math.abs(Math.sin(Math.PI * n * .21)) / Math.pow(n, 1.1) * (n === 1 ? .6 : 1) * q, b0 = buzz ? .6 / Math.pow(n, .2) * q : 0, tau = 3.2 / (1 + .05 * n), wv = 2 * Math.PI * (.17 + .61 * ((n * .618) % 1));
      for (i = 0; i < len; i += BL) { var t = (i + BL) / sr, m = 3 + 23 * Math.exp(-t / 1.15), z = (n - m) / (2 + .17 * m),
          amp = (a0 * Math.exp(-t / tau) + b0 * Math.exp(-z * z) * (1 - Math.exp(-t / .09)) * Math.exp(-t / 2.6)) * (1 + .28 * Math.sin(wv * t + ph)) * Math.min(1, t / .005) * Math.max(0, Math.min(1, (T.SECS - t) / 1)), st = (amp - was) / BL, e = Math.min(len, i + BL);
        for (k = i; k < e; k++) { var s = cw * s1 - s2; s2 = s1; s1 = s; was += st; y[k] += s * was; } was = amp; }
    }
    var L = Math.min(len, sr * 3); for (i = 0; i < L; i++) p += y[i] * y[i]; p = .22 / Math.sqrt(p / L); for (i = 0; i < len; i++) y[i] *= p;   // both the same loudness over the first three seconds
    return y;
  };
  T.buffers = function (c, o) {
    o = o || {}; var h = o.harm == null || o.harm > 47 ? 48 : Math.max(1, Math.round(o.harm)), id = c.sampleRate + ":" + h; if (kept[id]) return kept[id]; if (Object.keys(kept).length > 5) kept = {};
    return (kept[id] = [0, 1].map(function (bz) { var y = T.render(c.sampleRate, bz, h, o.keep), b = c.createBuffer(1, y.length, c.sampleRate); b.copyToChannel(y, 0); return b; }));
  };
})();
