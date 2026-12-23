// The Mixer: one channel for every sound (each drone layer, noise layer and loop, the cell, chimes, long piece), then the effects and the volume.
// Faders are the app's own settings, shown in dB. Mute and solo are the mixer's: they never change a setting or a preset (a layer's M is the layer's own, so it agrees with its panel).
// How a channel is silenced: loops get a gain after their panner (put in again whenever the loops are swapped), layers use w.layers.mute / .solo, everything else the gain of its hub (run.nodes()).
(function () {
  "use strict";
  var sc = document.createElement("script"); sc.src = window.AMB_OPTION + "/../shared.js"; sc.onload = go; document.head.appendChild(sc);
  function go() {
    var M = MixKit, w = M.w, el = M.el, btn = M.btn, L = w.layers, mute = {}, solo = {}, gates = [], bank = "all", NS = /^(drone|noise)(\d)$/;
    var vol = document.querySelector("#sk-bar input[type=range]");
    // fader position 0..1 <-> dB, finer near 0 dB as on a desk; the bottom is off
    function toDb(p) { return p >= .5 ? p * 40 - 30 : p >= .25 ? p * 80 - 50 : p >= .0625 ? p * 160 - 70 : p * 480 - 90; }
    function toPos(v) { if (v < 3.2e-5) return 0; var d = 20 * Math.log10(v); return Math.max(0, Math.min(1, d >= -10 ? (d + 30) / 40 : d >= -30 ? (d + 50) / 80 : d >= -60 ? (d + 70) / 160 : (d + 90) / 480)); }
    function toAmp(p) { return p < .004 ? 0 : Math.pow(10, toDb(p) / 20); }
    function dbText(v) { if (v < 3.2e-5) return "off"; var d = 20 * Math.log10(v); return (d > .05 ? "+" : "") + (Math.abs(d) < .05 ? "0" : d.toFixed(1)); }
    function optText(k) { var s = w.c[k].el.querySelector("select"), o = s && s.selectedOptions[0]; return o ? o.textContent.replace(/ \(.*$/, "") : ""; }
    function ctl(k, hi) { return { get: function () { return w.c[k].value; }, set: function (v) { w.c[k].set(Math.min(v, hi)); }, max: hi }; }
    function instName(i) { var x = w.P.loopInst[i]; if (!x || x === "same") x = w.P.inst; var o = w.names.INSTS.filter(function (q) { return q[0] === x; })[0]; return o ? o[1] : x; }
    var DN = { saw: "Saws", pad: "Wavetable" }, CN = { white: "White", pink: "Pink", brown: "Brown" };

    // ---- the channels there are now
    function channels() {
      var a = [];
      L.list("drone").forEach(function (n) { a.push({ id: "drone" + n, bank: "drone", name: "Drone" + (n > 1 || L.list("drone").length > 1 ? " " + n : ""), sub: DN[n === 1 ? w.P.dtype : w.P["d" + n + "type"]], f: ctl(n === 1 ? "drone" : "drone" + n, 1) }); });
      L.list("noise").forEach(function (n) { a.push({ id: "noise" + n, bank: "noise", name: "Noise" + (n > 1 || L.list("noise").length > 1 ? " " + n : ""), sub: CN[n === 1 ? w.P.color : w.P["n" + n + "color"]], f: ctl(n === 1 ? "noise" : "noise" + n, 1) }); });
      for (var i = 0; i < w.P.loops; i++) (function (i) { a.push({ id: "loop" + i, bank: "loops", name: "Loop " + (i + 1), sub: instName(i), f: { max: 2, get: function () { return w.P.loopLvl[i] == null ? 1 : w.P.loopLvl[i]; }, set: function (v) { w.P.loopLvl[i] = Math.min(2, v); w.pushLoop(i); }, done: function () { w.renderLoops(); } } }); })(i);
      a.push({ id: "Loops", bank: "loops", name: "All loops", sub: "group", group: 1, f: ctl("loopsLvl", 1.5) });
      if (w.c.cell) a.push({ id: "Cell", bank: "more", name: "Cells", sub: w.P.cell < .003 ? "at 0" : optText("cellInst"), f: ctl("cell", +w.c.cell.input.max) });
      a.push({ id: "Chimes", bank: "more", name: "Chimes", sub: w.P.chimes < .02 ? "at 0" : "tubes", f: ctl("chLevel", 2) });
      if (w.c.jumpLvl) a.push({ id: "Jump", bank: "more", name: "Long piece", sub: w.P.jumpLvl < .003 ? "at 0" : optText("jumpInst"), f: ctl("jumpLvl", +w.c.jumpLvl.input.max) });
      [["R", "Reverb", "verb"], ["E", "Tape echo", "echo"], ["F", "Fancy delay", "f2mix"], ["T", "Tape delay", "taMix"]].forEach(function (x) { if (w.c[x[2]]) a.push({ id: x[0], bank: "fx", fx: 1, noMute: x[0] === "T", noMeter: x[0] === "T", name: x[1], sub: x[0] === "F" && w.P.f2 === "off" ? "is off" : "return", f: ctl(x[2], +w.c[x[2]].input.max) }); });
      a.push({ id: "main", bank: "main", name: "Volume", sub: "all", noMute: 1, f: { max: 1, get: function () { return +vol.value; }, set: function (v) { vol.value = Math.min(1, v); vol.dispatchEvent(new Event("input", { bubbles: true })); } } });
      return a;
    }
    function group(id) { return /^drone/.test(id) ? "Drone" : /^noise/.test(id) ? "Noise" : /^loop\d/.test(id) ? "Loops" : id; }
    function isMuted(id) { var m = NS.exec(id); return m ? !!layerMute[id] : !!mute[id]; }
    function solos() { return Object.keys(solo); }
    function heard(id) {   // does this channel sound now?
      if (id === "main") return true; if (isMuted(id)) return false; if (/^[REFT]$/.test(id)) return true; var g = group(id), S = solos(); if (/^loop\d/.test(id) && mute.Loops) return false;
      var m = NS.exec(id); if (m && !S.length && !L.gate(m[1], +m[2])) return false;   // another layer is soloed in the panel
      return !S.length || !!solo[id] || (g === "Loops" && (id === "Loops" ? S.some(function (x) { return /^loop\d/.test(x); }) : !!solo.Loops && !S.some(function (x) { return /^loop\d/.test(x); }))); }
    // the layers' own mutes and solos, kept in step with their panels
    var layerMute = {}, inside = false, lm = L.mute, ls = L.solo;
    L.mute = function (kind, n, x) { lm(kind, n, x); readMutes(); };
    function readMutes() { layerMute = {}; var v = L.save(); ["noise", "drone"].forEach(function (k) { String(v[k[0] + "l:mute"] || "").split(" ").forEach(function (n) { if (n) layerMute[k + n] = 1; }); }); }
    L.solo = function (kind, n, x) { if (!inside && solos().length) { x ? solo[kind + n] = 1 : delete solo[kind + n]; apply(); return; } ls(kind, n, x); };
    readMutes();

    // ---- the sound
    function run() { return w.run(); }
    function ramp(p, v) { p.setTargetAtTime(v, SynthKit.ac().currentTime, .02); }
    function loopGates(r) {   // a gain after each loop's panner
      var D = r.deck(); if (gates.some(function (g) { return g.D === D; })) return; var A = D.B.map(function (b, i) { var g = r.ctx.createGain(); g.gain.value = heard("loop" + i) ? 1 : 0; b.p.disconnect(); b.p.connect(g); g.connect(D.x.input); return g; }); gates.push({ D: D, A: A }); if (gates.length > 3) gates.shift(); }
    function apply() {
      inside = true; try { ["drone", "noise"].forEach(function (k) { var any = solos().some(function (x) { return x.indexOf(k) === 0; }); L.list(k).forEach(function (n) { ls(k, n, any && !!solo[k + n]); }); }); } finally { inside = false; }
      var r = run(); if (r) { loopGates(r); var N = r.nodes(), S = solos();
        gates.forEach(function (G) { G.A.forEach(function (g, i) { ramp(g.gain, heard("loop" + i) ? 1 : 0); }); });
        ["Drone", "Noise", "Loops", "Cell", "Chimes", "Jump", "Cym"].forEach(function (h) { if (N[h]) ramp(N[h].gain, (h === "Drone" || h === "Noise" ? !S.length || S.some(function (x) { return group(x) === h; }) : h === "Cym" ? !S.length : heard(h)) ? 1 : 0); });
        ["R", "E"].forEach(function (h) { if (N[h] && N[h].gain) ramp(N[h].gain, mute[h] ? 0 : 1); }); fancy(r); }
      title();
    }
    function fancy(r) { Object.keys(r.sends).forEach(function (k) { if (/F$/.test(k)) ramp(r.sends[k].gain, mute.F ? 0 : w.P[k] == null ? 1 : w.P[k]); }); }
    function title() { var n = solos().length, m = Object.keys(mute).length + Object.keys(layerMute).length, t = "Mixer" + (n ? " · " + n + " solo" : m ? " · " + m + " muted" : ""); if (sheet && sheet.button.textContent !== t) sheet.button.textContent = t; }
    var start = w.onStart; w.onStart = function (c, out) {
      var halt = start(c, out), r = run(), cross = r.crossLoops, push = r.push; gates = [];
      r.crossLoops = function (T, s) { cross(T, s); if (run() === r) { loopGates(r); } };
      r.push = function (k) { push(k); if (mute.F && /^sd\w+F$/.test(k)) fancy(r); };
      apply(); return function () { gates = []; taps = null; halt(); }; };

    // ---- meters: peak level of each channel, read while the mixer is open
    var taps = null, lev = {};
    function tapFor(r, id) { var m = NS.exec(id), T = {}; r.taps().forEach(function (x) { T[x[0]] = x[1]; }); if (m) { var n = +m[2]; if (n === 1) return m[1] === "drone" ? r.droneG : r.noiseG; var s = r.layers && r.layers.live[m[1]][n]; return s && s.l; }
      if (/^loop\d/.test(id)) return r.deck().B[+id.slice(4)].p; return id === "R" ? r.wet : id === "E" ? r.nodes().E : id === "F" ? r.nodes().F : id === "main" ? w.out : { Loops: T["Loop notes"], Cell: T.Cell, Chimes: T["Wind chimes"], Jump: T["Long piece"] }[id]; }
    function readMeters(ids) {
      var r = run(); if (!r) { lev = {}; taps = null; return; } if (!taps || taps.r !== r) taps = { r: r, A: {} };
      ids.forEach(function (id) { var n = tapFor(r, id), t = taps.A[id]; if (!n) { lev[id] = 0; return; } if (!t || t.n !== n) { if (t) off(t); var a = r.ctx.createAnalyser(); a.fftSize = 2048; n.connect(a); t = taps.A[id] = { n: n, a: a }; }
        t.a.getFloatTimeDomainData(buf); var p = 0; for (var i = 0; i < 2048; i++) { var x = Math.abs(buf[i]); if (x > p) p = x; } if (id === "main") p *= +vol.value; lev[id] = Math.max(p, (lev[id] || 0) * .9); }); }
    var buf = new Float32Array(2048); function off(t) { try { t.n.disconnect(t.a); } catch (e) {} }
    function tapsOff() { if (taps) Object.keys(taps.A).forEach(function (k) { off(taps.A[k]); }); taps = null; lev = {}; }
    function mpos(v) { return v < 1e-3 ? 0 : Math.max(0, Math.min(1, 1 + Math.log10(v) / 3)); }   // -60 .. 0 dB

    // ---- the desk
    var BANKS = [["all", "All"], ["drone", "Drones"], ["noise", "Noise"], ["loops", "Loops"], ["more", "Cells, chimes"], ["fx", "Effects"]], COL = { drone: "#e0a44a", noise: "#9fb4c8", loops: "#57c9ba", more: "#c79be0", fx: "#e07bb0", main: "#f0ede4" }, WHERE = { drone: "Drone", noise: "Noise", loops: "Tape loops", Cell: "Cell", Chimes: "Wind chimes", Jump: "Long piece", R: "Space and tone", E: "Space and tone", F: "Fancy delay", T: "Tape delay system" };
    var sheet = M.sheet({ id: "mixer", title: "Mixer", about: "Every sound on its own fader. Mute and solo are not saved in presets.", build: function (body, S) {
      var bar = el("div", "mx-bar"), desk = el("div", "mx-desk"), B = {}, st = {}, sig = ""; body.classList.add("mx"); body.appendChild(bar); body.appendChild(desk);
      var bk = el("div", "mx-banks"); bk.setAttribute("role", "group"); bk.setAttribute("aria-label", "Show"); bar.appendChild(bk); BANKS.forEach(function (x) { B[x[0]] = btn(bk, x[1], function () { bank = x[0]; build(); }); });
      var clr = btn(bar, "Clear solo", function () { solo = {}; apply(); paint(); }), un = btn(bar, "Unmute all", function () { mute = {}; Object.keys(layerMute).forEach(function (k) { var m = NS.exec(k); L.mute(m[1], +m[2], false); }); apply(); paint(); });
      var comp = el("span", "mx-comp"); comp.title = "How much the compressor and limiter on the whole mix are turning it down now"; bar.appendChild(comp);
      function jump(ch) { var n = WHERE[ch.id] || WHERE[ch.bank], m = NS.exec(ch.id); if (m) L.select(m[1], +m[2]); if (innerWidth <= 700) S.close(); var tab = [].filter.call(document.querySelectorAll(".amb-dock [role=tab]"), function (t) { return t.textContent === ({ "Tape loops": "Loops", "Wind chimes": "Bells", "Long piece": "Loops", "Space and tone": "Space", "Fancy delay": "Space", "Tape delay system": "Space" }[n] || n); })[0]; if (tab) tab.click(); var p = document.querySelector('.amb-m[aria-label="' + n + '"]'); if (p) { p.scrollIntoView({ block: "start", behavior: "smooth" }); p.classList.add("mx-flash"); setTimeout(function () { p.classList.remove("mx-flash"); }, 1600); } }
      function strip(ch) {
        var s = el("div", "mx-ch mx-" + ch.bank + (ch.group ? " mx-group" : "")), q = { ch: ch, s: s }; s.style.setProperty("--c", COL[ch.bank]); s.setAttribute("role", "group"); s.setAttribute("aria-label", ch.name);
        var n = ch.bank === "main" ? el("div", "mx-n") : btn(null, "", function () { jump(ch); }, "mx-n"); n.appendChild(el("b", "", ch.name)); q.sub = el("small"); n.appendChild(q.sub); if (ch.bank !== "main") { n.title = "Show the " + ch.name + " controls"; n.setAttribute("aria-label", "Show the controls of " + ch.name); } s.appendChild(n);
        var ms = el("div", "mx-ms"); if (!ch.noMute) { q.m = btn(ms, "M", function () { var m = NS.exec(ch.id); if (m) L.mute(m[1], +m[2], !layerMute[ch.id]); else if (mute[ch.id]) delete mute[ch.id]; else mute[ch.id] = 1; apply(); paint(); }, "mx-m"); q.m.setAttribute("aria-label", "Mute " + ch.name); }
        if (!ch.fx && ch.bank !== "main") { q.so = btn(ms, "S", function (e) { var on = solo[ch.id]; if (on) delete solo[ch.id]; else solo[ch.id] = 1; apply(); paint(); }, "mx-s"); q.so.setAttribute("aria-label", "Solo " + ch.name); } s.appendChild(ms);
        var mid = el("div", "mx-mid"), f = q.f = el("input"), mt = el("div", "mx-mt"); q.bar = el("i"); mt.appendChild(q.bar); f.type = "range"; f.min = 0; f.max = 1; f.step = .002; f.setAttribute("aria-label", ch.name + " level"); f.style.setProperty("--stop", (1 - toPos(ch.f.max)) * 100 + "%");
        f.oninput = function () { var v = Math.min(ch.f.max, toAmp(+f.value)); ch.f.set(v); if (toPos(ch.f.max) < +f.value) f.value = toPos(ch.f.max); q.held = 1; paintOne(q); }; f.onchange = function () { q.held = 0; if (ch.f.done) ch.f.done(); }; f.ondblclick = function () { if (ch.bank === "main") return; ch.f.set(1 > ch.f.max ? ch.f.max : 1); if (ch.f.done) ch.f.done(); paintOne(q); }; f.title = "Double-click for 0 dB";
        f.onkeydown = function (e) { var d = { ArrowUp: .5, ArrowDown: -.5, PageUp: 3, PageDown: -3 }[e.key]; if (!d) return; e.preventDefault(); var v = ch.f.get(), db = v < 3.2e-5 ? (d > 0 ? -60 : -99) : 20 * Math.log10(v) + d; ch.f.set(db < -80 ? 0 : Math.min(ch.f.max, Math.pow(10, db / 20))); if (ch.f.done) ch.f.done(); paintOne(q); };
        if (!ch.noMeter) mid.appendChild(mt); mid.appendChild(f); s.appendChild(mid); q.o = el("output", "mx-o"); s.appendChild(q.o); st[ch.id] = q; return s; }
      function build() {
        var fo = document.activeElement, sx = desk.scrollLeft; st = {}; desk.innerHTML = ""; var A = channels(), last = ""; sig = sign(A); BANKS.forEach(function (x) { B[x[0]].classList.toggle("on", x[0] === bank); B[x[0]].setAttribute("aria-pressed", String(x[0] === bank)); });
        BANKS.slice(1).concat([["main", "Main"]]).forEach(function (bn) { if (bank !== "all" && bn[0] !== bank && bn[0] !== "main") return; var g = el("div", "mx-g mx-g-" + bn[0]), row = el("div", "mx-row"); g.style.setProperty("--c", COL[bn[0]]); g.appendChild(el("h3", "", bn[1])); g.appendChild(row); A.forEach(function (c) { if (c.bank === bn[0]) row.appendChild(strip(c)); });
          if ((bn[0] === "drone" || bn[0] === "noise") && L.list(bn[0]).length < L.MAX[bn[0]]) { var a = btn(row, "＋", function () { if (!L.add(bn[0])) M.say(S, "All twelve drone voices are in use, so there is no room for another drone layer."); else apply(); build(); }, "mx-add"); a.setAttribute("aria-label", "Add a " + bn[0] + " layer"); a.title = a.getAttribute("aria-label"); } desk.appendChild(g); });
        desk.scrollLeft = sx; paint(); }
      function sign(A) { return A.map(function (c) { return c.id; }).join(); }
      function paintOne(q) { var v = q.ch.f.get(), p = toPos(v); if (!q.held) { if (Math.abs(q.f.value - p) > .002) q.f.value = p; } var t = dbText(v); if (q.o.textContent !== t) q.o.textContent = t; q.f.setAttribute("aria-valuetext", t + (t === "off" ? "" : " dB")); }
      function paint() {
        var A = channels(); if (sign(A) !== sig) return build(); var any = solos().length;
        A.forEach(function (c) { var q = st[c.id]; if (!q) return; if (q.sub.textContent !== c.sub) q.sub.textContent = c.sub; paintOne(q); var h = heard(c.id); q.s.classList.toggle("mx-quiet", !h); if (q.m) { var m = isMuted(c.id); q.m.classList.toggle("on", m); q.m.setAttribute("aria-pressed", String(m)); } if (q.so) { q.so.classList.toggle("on", !!solo[c.id]); q.so.setAttribute("aria-pressed", String(!!solo[c.id])); } });
        clr.disabled = !any; clr.classList.toggle("mx-lit", !!any); un.disabled = !Object.keys(mute).length && !Object.keys(layerMute).length;
        M.say(S, any ? "You hear only " + A.filter(function (c) { return solo[c.id]; }).map(function (c) { return c.name; }).join(", ") + ", with its effects." : ""); }
      S.frame(function () { var ids = Object.keys(st); readMeters(ids); ids.forEach(function (id) { var q = st[id], p = mpos(lev[id] || 0); q.bar.style.clipPath = "inset(" + ((1 - p) * 100).toFixed(1) + "% 0 0 0)"; }); var r = run(); if (r) { var d = r.reduction(), x = d[0] + d[1], t = x > -.3 ? "Compressor: resting" : "Compressor: " + x.toFixed(0).replace("-", "−") + " dB"; if (comp.textContent !== t) comp.textContent = t; } else comp.textContent = ""; });
      S.every(300, function () { readMutes(); title(); paint(); }); S.leave(tapsOff); build();
    } });
    title(); w.mixer = { channels: channels, heard: heard, mute: function (id, x) { var m = NS.exec(id); if (m) L.mute(m[1], +m[2], x); else if (x) mute[id] = 1; else delete mute[id]; apply(); }, solo: function (id, x) { x ? solo[id] = 1 : delete solo[id]; apply(); }, toPos: toPos, toAmp: toAmp, levels: function () { return lev; }, sheet: sheet };
    if (w.isPlaying()) { w.stop(true); w.start(); }
    setInterval(function () { if (sheet.isOpen()) return; var n = Object.keys(layerMute).length; readMutes(); if (n !== Object.keys(layerMute).length) title(); }, 1000);
    var s = document.createElement("style");
    s.textContent = ".mx{display:flex;flex-direction:column;gap:.6rem}.mx-bar{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center}.mx-banks{display:flex;flex-wrap:wrap;gap:.25rem;margin-right:.6rem}.mx-comp{font:500 .78rem var(--font-mono);color:#b7b5ac;margin-left:auto}.mk-b.mx-lit{background:#e0b04a;border-color:#e0b04a;color:#17191b}" +
      ".mx-desk{display:flex;gap:.7rem;overflow-x:auto;padding-bottom:.4rem;flex:1;min-height:0}.mx-g{flex:0 0 auto;display:flex;flex-direction:column}.mx-g h3{color:var(--c);border-bottom:2px solid var(--c);padding-bottom:.2rem;margin-bottom:.35rem}.mx-row{display:flex;gap:3px;flex:1}.mx-g-main{margin-left:auto;position:sticky;right:0;background:#1d1f21;padding-left:.5rem;box-shadow:-10px 0 12px -6px #1d1f21}" +
      ".mx-ch{width:58px;display:flex;flex-direction:column;align-items:stretch;gap:.35rem;background:#26292c;border-radius:3px;padding:.3rem .25rem .4rem}.mx-group{background:#31363a}.mx-ch .mx-n{display:block;background:none;border:0;padding:.1rem 0;min-height:0;text-align:center;width:100%;line-height:1.15;overflow:hidden}.mx-n b{display:block;font:600 .7rem var(--font-mono);line-height:1.1;letter-spacing:-.03em;height:2.2em;display:flex;align-items:center;justify-content:center}.mx-n small{display:block;font:400 .65rem system-ui,sans-serif;color:#b7b5ac;height:1.3em;white-space:nowrap;overflow:hidden}button.mx-n:hover b{text-decoration:underline}" +
      ".mx-ms{display:flex;gap:3px;justify-content:center;min-height:28px}.mx-ms .mk-b{flex:1;padding:0;min-height:28px;font-size:.75rem}.mk-b.mx-m.on{background:#b03a26;border-color:#e98a75;color:#fff}.mk-b.mx-s.on{background:#e0b04a;border-color:#f3d48d;color:#17191b}" +
      ".mx-mid{display:flex;justify-content:center;gap:3px;height:clamp(120px,24vh,230px);flex:1 0 auto}.mx-mid input{writing-mode:vertical-lr;direction:rtl;width:30px;height:auto;min-height:0;align-self:stretch;accent-color:var(--c);margin:0;touch-action:none;cursor:pointer;background:linear-gradient(to bottom,transparent calc(25% - 1px),#8a8f94 calc(25% - 1px),#8a8f94 calc(25% + 1px),transparent calc(25% + 1px))}.mx-mt{width:7px;background:#0f1112;border-radius:2px;overflow:hidden}.mx-mt i{display:block;width:100%;height:100%;background:linear-gradient(to top,#2c8479 0,#57c9ba 70%,#e0b04a 80%,#e0553a 96%);clip-path:inset(100% 0 0 0)}.mx-o{font:500 .72rem var(--font-mono);text-align:center;display:block}" +
      ".mx-quiet .mx-mt,.mx-quiet .mx-o,.mx-quiet .mx-n{opacity:.38}.mk-b.mx-add{align-self:stretch;width:34px;padding:0;background:none;border-style:dashed;font-size:1.1rem}.mx-main{background:#34383c}.mx-flash{outline:3px solid #57c9ba}" +
      "@media(max-width:700px){.mx-banks{margin:0;flex-wrap:nowrap;overflow-x:auto;max-width:100%}.mx-banks .mk-b{white-space:nowrap}.mx-comp{margin-left:0}.mx-ch{width:62px}.mx-ms .mk-b{min-height:42px}.mx-ms{min-height:42px}.mx-mid input{width:36px}.mx{overflow:hidden!important}.mx-mid{flex:1 1 0;height:0;min-height:110px}}";
    document.head.appendChild(s);
  }
})();
