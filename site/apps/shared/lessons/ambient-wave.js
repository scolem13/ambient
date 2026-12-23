// ambient-wave.js — the Ambient Generator's wavetable picture, after Vital's 3D view (ambient-kit.js calls AmbientWave.attach(w, parts)):
// the drone's frames one behind another with the wave sounding now, its harmonics before and after the drone filter, the real spectrum of
// the drone while it plays, and "Drone alone". Dragging moves Scan position. Display only: the sound is in ambient-kit.js (wtPos, wtMove,
// wtHarm, wtCut; w.droneFrames, w.harmGain).
(function () {
  "use strict";
  window.AmbientWave = { attach: function (w, parts) {
    var K = SynthKit.kit, el = K.el, box = parts.boxes.wave, P = 160, ROWS = 25, H = 48, an = null, anOn = null, solo = false, key = "", rows = [];
    if (!box || !SynthKit.wtFrames) return;
    var bar = el("div", "amb-cue"), b = K.button(bar, "Drone alone", function () { solo = !solo; b.setAttribute("aria-pressed", String(solo)); b.classList.toggle("sk-on", solo); if (solo && !w.running) w.start(); apply(); }), info = el("span", "amb-cue-n", ""); b.setAttribute("aria-pressed", "false"); bar.appendChild(info);
    var cv = el("canvas", "amb-wv"), sp = el("canvas", "amb-wvs"); cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "The drone's wavetable: its waves one behind another, the one sounding now drawn bright. Drag up or down to scan."); sp.setAttribute("role", "img"); sp.setAttribute("aria-label", "The harmonics of the drone's wave, before and after the drone filter");
    [bar, cv, sp].forEach(function (x) { box.appendChild(x); });
    function apply() { var r = w.run(); if (r) r.solo(solo); }
    // one cycle (and its harmonic amplitudes) of each frame, peak 1 as the browser plays it
    function shape(a) { var h = w.P.wtHarm, amp = new Float32Array(H + 1), o = new Float32Array(P + 1), pk = 0, i, n; for (n = 1; n <= H; n++) amp[n] = (a[n] || 0) * w.harmGain(n, h); for (i = 0; i <= P; i++) { var x = 0; for (n = 1; n <= H; n++) if (amp[n]) x += amp[n] * Math.sin(2 * Math.PI * n * i / P); o[i] = x; pk = Math.max(pk, Math.abs(x)); } pk = pk || 1; return { y: o.map(function (x) { return x / pk; }), h: amp.map(function (x) { return x / pk; }) }; }
    function T() { return window.AmbientDrones && AmbientDrones.T[w.P.dtype] || null; } function scans() { return w.P.dtype === "pad" || !!(T() && T().frames); }   // the kinds with four waves
    function organPos() { var r = w.run(), d = r && r.drone()[0]; return d && d.pos != null ? d.pos : w.P.wtPos; }
    function frames() { var k = w.P.dtype + w.P.wtHarm + (w.P.dtype === "organ" ? ":" + AmbientDrones.bars(organPos()) : ""); if (k !== key) { key = k; rows = (T() ? AmbientDrones.frames(w.P.dtype, organPos()) : w.P.dtype === "pad" ? w.droneFrames() : [SynthKit.wtFrames()[2]]).map(function (f) { return shape(f[1]); }); } return rows; }
    function mix(F, p, f) { var out = new Float32Array(F[0][f].length); F.forEach(function (x, k) { var g = F.length < 2 ? 1 : Math.max(0, 1 - Math.abs(p - k)); if (g) for (var i = 0; i < out.length; i++) out[i] += x[f][i] * g; }); return out; }
    function ctx(c) { var r = window.devicePixelRatio || 1, W = c.clientWidth, h = c.clientHeight; if (!W) return null; if (c.width !== Math.round(W * r) || c.height !== Math.round(h * r)) { c.width = Math.round(W * r); c.height = Math.round(h * r); } var g = c.getContext("2d"); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, h); g.font = "11px sans-serif"; return { g: g, W: W, H: h }; }
    function posOf(d) { return d && d.pos != null ? d.pos : w.P.wtPos; }
    function draw() {
      var F = frames(), pad = F.length > 1, run = w.run(), ds = run ? run.drone() : [], lead = ds[0], pos = pad ? posOf(lead) : 0, q = ctx(cv), g, i, k;
      if (q) { g = q.g; var n = pad ? ROWS : 1, sx = Math.min(q.W * .22, 150), ww = q.W - sx - 28, dy = q.H - 120, X = function (z) { return 14 + sx * z; }, Y = function (z) { return q.H - 58 - dy * z; };   // z 0 front .. 1 back
        var line = function (y, z, col, lw, fill) { g.beginPath(); for (var i = 0; i <= P; i++) { var x = X(z) + ww * i / P, v = Y(z) - y[i] * 40; i ? g.lineTo(x, v) : g.moveTo(x, v); } if (fill) { g.save(); g.lineTo(X(z) + ww, Y(z) + 44); g.lineTo(X(z), Y(z) + 44); g.fillStyle = fill; g.fill(); g.restore(); g.beginPath(); for (i = 0; i <= P; i++) g.lineTo(X(z) + ww * i / P, Y(z) - y[i] * 40); } g.strokeStyle = col; g.lineWidth = lw; g.stroke(); };
        for (k = n - 1; k >= 0; k--) { var z = n > 1 ? k / (n - 1) : 0, near = pad ? Math.max(0, 1 - Math.abs(z * 3 - pos) * 1.6) : 0; line(mix(F, z * 3, "y"), z, "hsla(" + (172 - 40 * z) + ",55%," + (44 + near * 22) + "%," + (.28 + near * .5) + ")", 1, "rgba(12,13,18,.35)"); }
        if (pad) ds.slice(1).forEach(function (d) { var z = posOf(d) / 3; g.globalAlpha = .35 + .3 * Math.min(1, d.lvl * 2); line(mix(F, z * 3, "y"), z, "#b58cff", 1.2); g.globalAlpha = 1; });
        line(mix(F, pos, "y"), pad ? pos / 3 : 0, "#eafff9", 2.4);
        if (pad) { [0, 1, 2, 3].forEach(function (j) { g.fillStyle = "#8f959c"; g.textAlign = "right"; g.fillText(T() ? T().frames[j][0] : ["sine", "triangle", "pulse", "hollow"][j], q.W - 4, Y(j / 3) - 44 + (j ? 0 : 4)); g.textAlign = "left"; });
          (ds.length ? ds : [null]).forEach(function (d, j) { var z = posOf(d) / 3; g.fillStyle = j ? "#b58cff" : "#eafff9"; g.beginPath(); g.arc(X(z) - 6, Y(z), j ? 3 : 5, 0, 7); g.fill(); }); }
        g.fillStyle = "#c9c6bb"; g.fillText(pad ? "voice 1 now" + (ds.length > 1 ? " (violet: the other voices)" : "") : T() ? T().one : "sawtooth", 8, 14); }
      var hz = (window.AmbientTech && w.P.voices[0] ? AmbientTech.hz(w.rootNow(), w.P.voices[0], w.P.jiHz) : 440 * Math.pow(2, (w.rootNow() + (w.P.voices[0] ? w.P.voices[0].st + w.P.voices[0].ct / 100 : 0) - 69) / 12)), amp = mix(F, pos, "h"), fc = lead && lead.lp ? lead.lp.frequency.value : Math.max(30, Math.min(18000, (T() ? T().base : pad ? 1400 : 500) * w.P.wtCut)), hi = 0, tot = 0, hiC = 0, totC = 0;
      var Q = Math.pow(10, (pad || T() ? .3 : .5) / 20), lpG = function (f) { var x = f / fc; return 1 / Math.sqrt(Math.pow(1 - x * x, 2) + x * x / (Q * Q)); }, db = function (x) { return Math.max(0, 1 + 20 * Math.log10(Math.max(1e-6, x)) / 72); };
      for (i = 1; i <= H; i++) { var e0 = amp[i] * amp[i], eF = e0 * Math.pow(lpG(i * hz), 2); tot += e0; totC += eF; if (i >= 8) { hi += e0; hiC += eF; } }
      w.waveStats = { hi: hiC / (totC || 1), raw: hi / (tot || 1) };
      if ((q = ctx(sp))) { g = q.g; var bw = (q.W - 16) / H, B = q.H - 18, top = 18;
        for (i = 1; i <= H; i++) { var x0 = 8 + (i - 1) * bw, a = Math.abs(amp[i]), h0 = db(a) * (B - top), h1 = db(a * lpG(i * hz)) * (B - top); g.strokeStyle = "#5d646b"; g.lineWidth = 1; if (h0 > .5) g.strokeRect(x0 + 1.5, B - h0, Math.max(1, bw - 3), h0); g.fillStyle = i < 8 ? "#46b8aa" : "#e0913f"; g.fillRect(x0 + 1, B - h1, Math.max(1, bw - 2), h1); if (i === 1 || i % 8 === 0) { g.fillStyle = "#a9adb0"; g.fillText(i, x0, q.H - 5); } }
        g.strokeStyle = "#f0e6a8"; g.lineWidth = 1.2; g.beginPath(); for (i = 0; i <= 120; i++) { var f = (.5 + i / 120 * H) * hz, y = B - Math.min(1.1, db(lpG(f))) * (B - top); g[i ? "lineTo" : "moveTo"](8 + i / 120 * (q.W - 16), y); } g.stroke();
        if (run && run.droneG) { if (anOn !== run) { anOn = run; an = run.ctx.createAnalyser(); an.fftSize = 8192; an.smoothingTimeConstant = .7; run.droneG.connect(an); } var d = new Float32Array(an.frequencyBinCount), mx = -200; an.getFloatFrequencyData(d); var bin = run.ctx.sampleRate / 8192; for (i = 2; i < Math.min(d.length, H * hz / bin); i++) mx = Math.max(mx, d[i]);
          if (mx > -120) { g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1; g.beginPath(); for (i = 0; i < q.W - 16; i++) { var fa = (.5 + i / (q.W - 16) * H) * hz, v = d[Math.round(fa / bin)] - mx; g.lineTo(8 + i, B - Math.max(0, 1 + v / 72) * (B - top)); } g.stroke(); } }
        g.fillStyle = "#c9c6bb"; g.fillText("harmonics of voice 1" + (w.run() ? " · white: the whole drone, measured" : "") , 8, 12); }
      var t = "Harmonics 8 and up: " + (hiC / (totC || 1) < 1e-6 ? "none" : Math.round(10 * Math.log10(hiC / totC)) + " dB") + " after the filter (" + (hi / (tot || 1) < 1e-6 ? "none" : Math.round(10 * Math.log10(hi / tot)) + " dB") + " before). Filter " + Math.round(fc) + " Hz."; if (info.textContent !== t) info.textContent = t;
    }
    // drag: the pointer's height is the place in the table
    function drag(e) { if (!scans()) return; var r = cv.getBoundingClientRect(), y = e.clientY - r.top, z = (r.height - 58 - y) / (r.height - 120); w.c.wtPos.set(Math.round(Math.max(0, Math.min(1, z)) * 300) / 100); }
    cv.addEventListener("pointerdown", function (e) { if (!scans()) return; cv.setPointerCapture(e.pointerId); drag(e); }); cv.addEventListener("pointermove", function (e) { if (cv.hasPointerCapture(e.pointerId)) drag(e); });
    var last = 0, was = null; (function loop(t) { requestAnimationFrame(loop); var r = w.run(); if (r !== was) { was = r; if (r && solo) apply(); } if (!t || t - last < 40 || !cv.clientWidth) return; var q = box.getBoundingClientRect(); if (q.bottom < 0 || q.top > innerHeight) return; last = t; draw(); })();
    var s = el("style"); s.textContent = ".amb-wv,.amb-wvs,.amb-panel .amb-wv,.amb-panel .amb-wvs{display:block;width:100%;background:#0c0d12;border-radius:4px;margin-top:.4rem}.amb-wv{height:320px;touch-action:none;cursor:ns-resize}.amb-wvs{height:170px}.amb-wave .amb-cue{align-items:center}.amb-wave .amb-cue-n{max-width:100%}@media(max-width:700px){.amb-wv{height:270px}}"; document.head.appendChild(s);
  } };
})();
