// Save a long piece: a sound file of any length, made faster than it plays.
// How: the same page opens again in a hidden frame. There the generator builds its own sound graph (w.onStart) on an OfflineAudioContext, and its timers
// (setInterval / setTimeout / Date.now) run on that context's clock: the render stops every 0.1 s, the timers that are due run, and it goes on. Nothing in the generator is changed.
// Memory: an offline context holds its whole result, so the piece is made in parts of 3 minutes. Each part starts early (a run-up that is thrown away, so reverb and drone
// are already there), its loops are put where they would be by then, and it cross-fades with the part before over 10 s.
(function () {
  "use strict";
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", boot); } else boot();   // the widgets are made then
  function boot() {
  var FRAME = "amb-render", STEP = .1, PART = 180, JOIN = 10, END = 15, RATE = 44100;
  var w = SynthKit.widgets.find(function (x) { return x.kind === "ambient"; });

  // ======== in the hidden frame
  if (window.name === FRAME) {
    window.Speakers = null;   // the file is not fitted to this device's speakers
    var real = { st: window.setTimeout.bind(window), si: window.setInterval.bind(window), ct: window.clearTimeout.bind(window), ci: window.clearInterval.bind(window) }, jobs = [], ids = 1e9, now = 0, G = 0, realNow = Date.now, waits = [];
    var clock = function (on) {
      if (!on) { window.setTimeout = real.st; window.setInterval = real.si; window.clearTimeout = real.ct; window.clearInterval = real.ci; Date.now = realNow; return; }
      var add = function (f, ms, every) { var a = [].slice.call(arguments, 3); jobs.push({ id: ++ids, f: function () { f.apply(null, a); }, t: now + (+ms || 0) / 1000, every: every }); return ids; };
      window.setTimeout = function (f, ms) { return add(f, ms, 0); }; window.setInterval = function (f, ms) { return add(f, ms, ms / 1000); };
      window.clearTimeout = window.clearInterval = function (id) { if (id < 1e9) { real.ct(id); return; } jobs = jobs.filter(function (j) { return j.id !== id; }); };
    };
    var due = function () { jobs.filter(function (j) { return j.t <= now + 1e-6; }).forEach(function (j) { if (jobs.indexOf(j) < 0) return; if (j.every) j.t = now + j.every; else jobs.splice(jobs.indexOf(j), 1); try { j.f(); } catch (e) { console.warn("save-long: " + e.message); } }); };
    var script = function (src) { return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = function () { no(new Error("The samples did not load.")); }; document.head.appendChild(s); }); };
    window.AmbRender = {
      w: w,
      // part n of the piece -> { L, R } from its run-up on; lead = seconds to throw away
      part: async function (n, secs, worn, tell) {
        if (!window.BandSounds) await script("/apps/shared/band/sounds.js");
        if (!BandSounds.create.waits) { var mk = BandSounds.create; BandSounds.create = function (c) { var b = mk(c), ld = b.load; b.load = function (x) { var p = ld.call(b, x); waits.push(p); return p; }; return b; }; BandSounds.create.waits = true; }
        var lead = n ? (w.P.taMix > .01 ? 60 : 25) : 0, len = lead + secs, oc = new OfflineAudioContext(2, Math.ceil(len * RATE), RATE), out = oc.createGain(), lim = oc.createDynamicsCompressor(), from = w.P.jumpFrom;
        if (!oc.suspend) throw new Error("This browser cannot render in steps.");
        lim.threshold.value = -4; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .1; out.connect(lim); lim.connect(oc.destination);   // as synth-kit.js ends
        var add = oc.audioWorklet && oc.audioWorklet.addModule; if (add) oc.audioWorklet.addModule = function (u) { var p = add.call(oc.audioWorklet, u); waits.push(p); return p; };
        G = n * PART - lead; now = 0; jobs = []; waits = []; w.wornAt = worn;
        var sim = w.lfoSim && w.lfoSim(); if (sim) sim.ph = sim.ph.map(function (x, i) { return G / Math.max(.5, w.P["l" + i + "r"]); });
        var t0 = AmbientTech.EPOCH * 1000, start = from === "clock" ? realNow() : t0; Date.now = function () { return start + (G + now) * 1000; };
        if (from !== "clock") w.P.jumpFrom = "clock";   // the long piece reads its place from the clock, so the next part goes on from there
        window.requestAnimationFrame = function () { return 0; };
        clock(true); var halt;
        try {
          halt = w.onStart(oc, out); var D = w.run().deck(); D.t0 = .3 - G;
          D.loops.forEach(function (L, i) { if (!G) return; var c = Math.floor((0 - D.t0) / L.len), k = 0; while (k < L.ev.length && D.t0 + c * L.len + L.ev[k].at < 0) k++; if (k >= L.ev.length) { k = 0; c++; } D.cyc[i] = c; D.next[i] = k; D.n[i] = c * L.ev.length + k; });
          for (var q = 0; q < 3; q++) { await Promise.all(waits).catch(function () {}); await new Promise(function (r) { real.st(r, 0); }); }
          var wornNext = worn, N = Math.floor(len / STEP), bad = null;
          for (var i = 1; i < N; i++) (function (i) { oc.suspend(i * STEP).then(function () { now = i * STEP; if (window.AmbRender.off) return; due(); if (Math.abs(now - (PART - (n ? 0 : 25))) < STEP / 2) wornNext = w.wornAt; if (i % 20 === 0) tell(Math.max(0, now - lead)); oc.resume(); }, function (e) { bad = e; }); })(i);
          var b = await oc.startRendering(); if (bad) throw bad;
          return { L: b.getChannelData(0), R: b.getChannelData(1), lead: lead, worn: wornNext, voices: w.run().drone().length };
        } finally { if (halt) halt(); clock(false); w.P.jumpFrom = from; jobs = []; }
      }
    };
    return;
  }

  // ======== in the app
  var el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, btn = function (box, t, f, c) { var b = el("button", c || "sl-b", t); b.type = "button"; b.onclick = f; box.appendChild(b); return b; };
  var mmss = function (s) { s = Math.round(s); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), q = s % 60; return (h ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" + (q < 10 ? "0" : "") + q; };
  var words = function (s) { return s < 100 ? Math.max(1, Math.round(s)) + " s" : (s < 300 ? +(s / 60).toFixed(1) : Math.round(s / 60)) + " min"; }, mb = function (b) { return (b / 1e6 < 10 ? (b / 1e6).toFixed(1) : Math.round(b / 1e6)) + " MB"; };
  var KIND = { aac: { label: "AAC, small", ext: "aac", mime: "audio/aac", bps: 160000 / 8 }, wav: { label: "WAV, exact", ext: "wav", mime: "audio/wav", bps: RATE * 4 } };
  var mins = 30, kind = "wav", job = null, done = null, speed = 0; try { speed = +localStorage.getItem("amb-render-speed") || 0; } catch (e) {}
  var AAC = { codec: "mp4a.40.2", sampleRate: RATE, numberOfChannels: 2, bitrate: 160000, aac: { format: "adts" } };

  // the whole job -> { blob, secs, took, peaks }
  async function make(secs, kd, tell, J) {
    var t0 = performance.now(), fr = el("iframe"); fr.name = FRAME; fr.hidden = true; fr.setAttribute("aria-hidden", "true"); fr.title = "Making the file"; J.kill = function () { J.off = true; try { fr.contentWindow.AmbRender.off = true; } catch (e) {} fr.remove(); };
    var gone = new Promise(function (_, no) { J.stop = function () { J.kill(); no(new Error("cancelled")); }; }); gone.catch(function () {});
    var run = async function () {
      var loaded = new Promise(function (r) { fr.onload = r; }); fr.src = location.pathname; document.body.appendChild(fr); await loaded; var A = fr.contentWindow.AmbRender; if (!A) throw new Error("The hidden copy of the page did not open.");
      A.w.loadSettings(w.settings()); await new Promise(function (r) { setTimeout(r, 450); });   // it redraws its lists once
      var parts = [], peaks = [], pkAt = 0, pk = 0, enc = null, encErr = null, at = 0, tail = null, worn = w.wornAt || 0;
      if (kd === "aac") { enc = new AudioEncoder({ output: function (c) { var b = new Uint8Array(c.byteLength); c.copyTo(b); parts.push(b); }, error: function (e) { encErr = e; } }); enc.configure(AAC); }
      function emit(L, R) {   // planar floats in, file bytes out; the first 2 s rise and the last END seconds fall
        var n = L.length, i, total = secs * RATE; for (i = 0; i < n; i++) { var t = (at + i) / RATE, g = Math.min(1, t / 2) * Math.min(1, Math.max(0, secs - t) / END); g = g * g * (3 - 2 * g); L[i] *= g; R[i] *= g; var a = Math.abs(L[i]); if (a > pk) pk = a; if (++pkAt >= RATE) { peaks.push(pk); pk = 0; pkAt = 0; } }
        if (enc) for (i = 0; i < n; i += RATE) { var m = Math.min(RATE, n - i), f = new Float32Array(m * 2); f.set(L.subarray(i, i + m), 0); f.set(R.subarray(i, i + m), m); var d = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: m, numberOfChannels: 2, timestamp: Math.round((at + i) / RATE * 1e6), data: f }); enc.encode(d); d.close(); }
        else { var o = new Int16Array(n * 2); for (i = 0; i < n; i++) { o[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; o[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; } parts.push(new Blob([o])); }
        at += n; }
      var N = Math.max(1, Math.ceil((secs - JOIN) / PART)), j = JOIN * RATE;
      for (var n = 0; n < N; n++) {
        var last = n === N - 1, body = last ? secs - n * PART : PART + JOIN, r = await A.part(n, body, worn, function (s) { var made = n * PART + s; tell(made, (performance.now() - t0) / 1000, peaks); }); if (J.off) throw new Error("cancelled");
        var a = Math.round(r.lead * RATE), L = r.L.slice(a), R = r.R.slice(a); worn = r.worn; r = null;
        if (tail) for (var i = 0; i < j; i++) { var u = Math.pow(i / j, .7), v = Math.pow(1 - i / j, .7); L[i] = L[i] * u + tail[0][i] * v; R[i] = R[i] * u + tail[1][i] * v; }   // between equal gain (the loops' notes are the same in both parts) and equal power (noise and drone are not): at most +1.8 / -1.2 dB
        if (last) emit(L, R); else { tail = [L.slice(L.length - j), R.slice(R.length - j)]; emit(L.subarray(0, L.length - j), R.subarray(0, R.length - j)); }
        if (enc) { await enc.flush(); if (encErr) throw encErr; parts = [new Blob(parts)]; }
        tell(at / RATE, (performance.now() - t0) / 1000, peaks);
      }
      if (enc) { await enc.flush(); enc.close(); if (encErr) throw encErr; } else { var h = new DataView(new ArrayBuffer(44)), z = at * 4, s = function (o, t) { for (var i = 0; i < t.length; i++) h.setUint8(o + i, t.charCodeAt(i)); };
        s(0, "RIFF"); h.setUint32(4, 36 + z, true); s(8, "WAVEfmt "); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 2, true); h.setUint32(24, RATE, true); h.setUint32(28, RATE * 4, true); h.setUint16(32, 4, true); h.setUint16(34, 16, true); s(36, "data"); h.setUint32(40, z, true); parts.unshift(h.buffer); }
      return { blob: new Blob(parts, { type: KIND[kd].mime }), secs: at / RATE, took: (performance.now() - t0) / 1000, peaks: peaks, parts: N };
    };
    try { return await Promise.race([run(), gone]); } finally { J.kill(); }
  }
  async function canAac() { try { return !!window.AudioEncoder && (await AudioEncoder.isConfigSupported(AAC)).supported; } catch (e) { return false; } }
  var canStep = !!(window.OfflineAudioContext && OfflineAudioContext.prototype.suspend);

  // ---- the screen
  var dlg = el("dialog", "sl"), box = el("div", "sl-in"), head = el("div", "sl-h"); dlg.setAttribute("aria-labelledby", "sl-t"); dlg.appendChild(box); box.appendChild(head); var h2 = el("h2", "", "Save a long piece"); h2.id = "sl-t"; head.appendChild(h2); btn(head, "Close", function () { dlg.close(); });
  box.appendChild(el("p", "sl-lead", "Makes a sound file from the settings you have now, faster than it plays. Use it where the app cannot run: a music player, a speaker, a hall."));
  function seg(label, list, get, set) { var f = el("fieldset", "sl-seg"), all = []; f.appendChild(el("legend", "", label)); list.forEach(function (o) { var l = el("label"), r = el("input"); r.type = "radio"; r.name = "sl-" + label; r.value = o[0]; r.onchange = function () { set(o[0]); paint(); }; l.appendChild(r); l.appendChild(el("span", "", o[1])); if (o[2]) l.lastChild.appendChild(el("small", "", o[2])); f.appendChild(l); all.push([r, o[0]]); }); f.paint = function () { all.forEach(function (x) { x[0].checked = x[1] === get(); }); f.disabled = !!job; }; box.appendChild(f); return f; }
  var fl = seg("How long", [[5, "5 min"], [10, "10 min"], [30, "30 min"], [60, "1 hour"]], function () { return mins; }, function (v) { mins = v; }), fk = seg("File", [["aac", "Small", "AAC, for phones and players"], ["wav", "Exact", "WAV, for editing"]], function () { return kind; }, function (v) { kind = v; });
  var facts = el("p", "sl-facts"), cv = el("canvas", "sl-wave"), say = el("p", "sl-say"), row = el("div", "sl-row"), au = el("audio"); say.setAttribute("role", "status"); cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "The piece as it is made"); au.controls = true; [facts, cv, say, au, row].forEach(function (x) { box.appendChild(x); });
  var go = btn(row, "Make the file", function () { start(); }, "sl-b sl-go"), save = btn(row, "Save the file", function () { var a = el("a"); a.href = done.url; a.download = done.name; document.body.appendChild(a); a.click(); a.remove(); }, "sl-b sl-go"), cancel = btn(row, "Cancel", function () { if (job) job.stop(); }), again = btn(row, "Make another", function () { drop(); paint(); });
  function drop() { if (done) { au.removeAttribute("src"); au.load(); URL.revokeObjectURL(done.url); done = null; } say.textContent = ""; }
  function wave(peaks, secs, made) { var r = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; if (!W) return; cv.width = W * r; cv.height = H * r; var g = cv.getContext("2d"); g.scale(r, r); g.fillStyle = "#3d4246"; g.fillRect(0, H / 2, W, 1); g.fillStyle = "#57c9ba"; var n = Math.ceil(secs), mx = peaks.reduce(function (a, b) { return Math.max(a, b); }, .05);
    for (var x = 0; x < W; x += 3) { var a = Math.floor(x / W * n), b = Math.max(a + 1, Math.floor((x + 3) / W * n)), p = 0; if (a >= peaks.length) break; for (var i = a; i < b && i < peaks.length; i++) p = Math.max(p, peaks[i]); var h = p / mx * (H - 8); g.fillRect(x, (H - h) / 2, 2, Math.max(1, h)); }
    if (made != null) { g.fillStyle = "#f0ede4"; g.fillRect(Math.min(W - 2, made / secs * W), 0, 2, H); } }
  function paint() {
    fl.paint(); fk.paint(); var s = mins * 60; facts.textContent = ""; var a = el("span"), b = el("span"); a.appendChild(el("strong", "", "about " + mb(s * KIND[kind].bps))); a.appendChild(document.createTextNode(" on this device")); b.appendChild(el("strong", "", speed ? "about " + words(s / speed) : "time not known yet")); b.appendChild(document.createTextNode(speed ? " to make, going by last time" : " until the first one is made")); facts.appendChild(a); facts.appendChild(b);
    facts.hidden = !!(job || done); cv.hidden = !(job || done); go.hidden = !!(job || done); cancel.hidden = !job; save.hidden = again.hidden = au.hidden = !done; fl.hidden = fk.hidden = !!done; if (done) { save.textContent = "Save the file (" + mb(done.blob.size) + ")"; wave(done.peaks, done.secs); }
    if (!canStep) { go.disabled = true; say.textContent = "This browser cannot do it (Firefox cannot yet). Chrome, Edge and Safari can. “Record take” under Master still works."; }
  }
  async function start(secs) {
    if (job) return; drop(); var J = job = {}; secs = secs || mins * 60; say.textContent = "Getting ready…"; paint(); wave([], secs, 0);
    try {
      var r = await make(secs, kind, function (made, t, peaks) { wave(peaks, secs, made); var left = made > 5 ? (secs - made) * t / made : 0; say.textContent = mmss(made) + " of " + mmss(secs) + " made in " + words(t) + (left ? ", about " + words(left) + " left" : ""); }, J);
      speed = r.secs / r.took; try { localStorage.setItem("amb-render-speed", speed.toFixed(2)); } catch (e) {}
      r.url = URL.createObjectURL(r.blob); r.name = "ambient-" + new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-") + "." + KIND[kind].ext; done = r; au.src = r.url; job = null;
      say.textContent = mmss(r.secs) + " of sound, made in " + words(r.took) + " (" + (speed < 10 ? speed.toFixed(1) : Math.round(speed)) + " times faster than playing it). Closing this screen keeps it; reloading the page loses it.";
    } catch (e) { say.textContent = e.message === "cancelled" ? "Cancelled. Nothing was kept." : "It did not work: " + e.message; }
    job = null; paint(); return done;
  }
  var KEEP = "amb-save-open", put = function (v) { try { v ? sessionStorage.setItem(KEEP, "1") : sessionStorage.removeItem(KEEP); } catch (e) {} };
  function open() { if (dlg.open) return; dlg.showModal(); put(1); paint(); }
  dlg.addEventListener("close", function () { if (dlg.open) return; put(0); au.pause(); });
  document.body.appendChild(dlg); addEventListener("resize", function () { if (dlg.open && done) wave(done.peaks, done.secs); });
  var opener = SynthKit.kit.button(w.tools, "Save a long piece", open, "btn-outline-secondary"); w.tools.insertBefore(opener, w.playBtn);
  var st = el("style"); st.textContent = "dialog.sl{border:0;padding:0;margin:auto;width:min(36rem,100vw);max-width:none;max-height:100dvh;background:#1d1f21;color:#f0ede4;border-radius:10px;box-shadow:0 12px 50px rgba(0,0,0,.5);font:16px/1.5 system-ui,-apple-system,sans-serif}dialog.sl::backdrop{background:rgba(10,11,12,.6)}" +
    ".sl-in{padding:1.4rem 1.5rem 1.6rem;display:flex;flex-direction:column;gap:1.15rem}.sl-h{display:flex;align-items:center;justify-content:space-between}.sl h2{margin:0;font-size:1.5rem;line-height:1.2}.sl p{margin:0}.sl-lead{color:#c9c6bb;max-width:33rem}" +
    ".sl-b{min-height:44px;padding:.4rem 1rem;border:1px solid #6a7075;border-radius:6px;background:transparent;color:#f0ede4;font:inherit;cursor:pointer}.sl-go{background:#1c6b61;border-color:#57c9ba;font-weight:600;flex:1}.sl-b:focus-visible,.sl-seg input:focus-visible+span{outline:3px solid #f0ede4;outline-offset:2px}.sl-b:disabled{opacity:.45;cursor:default}" +
    ".sl-seg{border:0;padding:0;margin:0;display:flex;gap:.4rem}.sl-seg legend{padding:0 0 .4rem;font-weight:600}.sl-seg label{flex:1;position:relative}.sl-seg input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}.sl-seg span{display:flex;flex-direction:column;justify-content:center;text-align:center;height:100%;min-height:48px;padding:.4rem .3rem;border:1px solid #50555a;border-radius:6px;line-height:1.25}.sl-seg small{color:#b7b5ac;font-size:.8rem}.sl-seg input:checked+span{background:#f0ede4;color:#1d1f21;border-color:#f0ede4}.sl-seg input:checked+span small{color:#4a4d50}.sl-seg:disabled{opacity:.5}" +
    ".sl-facts{display:flex;flex-wrap:wrap;gap:.2rem 1.6rem;color:#b7b5ac}.sl-facts strong{color:#f0ede4}.sl-wave{display:block;width:100%;height:96px;background:#26292c;border-radius:6px}.sl-say:empty{display:none}.sl audio{width:100%}.sl-row{display:flex;flex-wrap:wrap;gap:.6rem}.sl [hidden]{display:none!important}" +
    "@media(max-width:600px){dialog.sl{width:100vw;height:100dvh;border-radius:0}.sl-in{min-height:100dvh;padding:max(1rem,env(safe-area-inset-top)) 1.1rem max(1.2rem,env(safe-area-inset-bottom))}.sl-row{margin-top:auto}.sl-row .sl-b{min-height:54px}}"; document.head.appendChild(st);
  canAac().then(function (y) { if (y) kind = "aac"; else { fk.querySelector("input[value=aac]").disabled = true; fk.querySelector("small").textContent = "not in this browser"; } paint(); });
  window.AmbSave = { open: open, start: start, done: function () { return done; }, canAac: canAac, setKind: function (k) { kind = k; paint(); }, make: make };
  try { if (sessionStorage.getItem(KEEP)) open(); } catch (e) {}
  }
})();
