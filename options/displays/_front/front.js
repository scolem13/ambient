// front.js: what the front screens share. Front.make({ id, name, css, build(root, F), paint(F), slow(F), closed() }) puts a screen in place of the app's own page.
//   F.w the generator      F.set(key, v)  moves one real control now, also in the middle of a glide, and whatever "Changes: Cued" says (keys: any control, "eq:3", "loop:2:lvl")
//   F.scene(ref, secs)     goes to a whole preset ("f:Night", "m:mine")      F.where()  -> { ref, name, same } the preset the settings are nearest to
//   F.more(names, title)   opens the panel's OWN modules in a drawer (moved there, and put back on closing)
//   F.level(id)            how loud a part is now, 0..1 over 60 dB (ids: Drone Loops Cell Noise Chimes Jump R E F lim, noise2.. drone3)
//   paint runs about 30 times a second, slow 3 times a second, both only while the screen is open.
// The only copies of the settings are the generator's. Everything here reads w.P each time it draws.
(function () {
  "use strict";
  if (window.Front) return; var Front = window.Front = {};
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  Front.el = el;
  Front.btn = function (box, text, on, cls, label) { var b = el("button", cls || "", text); b.type = "button"; b.addEventListener("click", on); if (label) b.setAttribute("aria-label", label); if (box) box.appendChild(b); return b; };
  var clamp = Front.clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  Front.NOTE = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
  Front.MODE = { lydian: "Lydian", major: "major", pent: "major pentatonic", dorian: "Dorian", aeolian: "minor", minpent: "minor pentatonic", quartal: "stacked fourths" };
  Front.INST = { piano: "piano", rhodes: "electric piano", flute: "flute", cbell: "church bells", kbell: "Korean temple bells", jbell: "Japanese temple bells", sbowl: "singing bowls", mybell: "a bell of my own", hammond: "organ", softly: "soft swells", glass: "bowed glass", woodbar: "wooden bars", metalbar: "metal bars", mbar: "metal bars", wbar: "wooden bars", chime: "chime tubes", bell: "synth bells", dvoice: "the drone's voice" };
  Front.secs = function (s) { s = Math.round(s); return s < 60 ? s + " s" : Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); };
  // a slider that shows a value it does not own: get() is read whenever it is not being dragged
  Front.slider = function (o) {
    var r = el("input"), held = false; r.type = "range"; r.min = 0; r.max = 1; r.step = .005; r.setAttribute("aria-label", o.label); r.className = "fr-range " + (o.cls || "");
    function fill() { r.style.setProperty("--v", r.value * 100 + "%"); if (o.text) r.setAttribute("aria-valuetext", o.text(+r.value)); }
    r.addEventListener("pointerdown", function () { held = true; if (o.start) o.start(); });
    function up() { if (!held) return; held = false; if (o.done) o.done(); } r.addEventListener("pointerup", up); r.addEventListener("pointercancel", up);
    r.addEventListener("input", function () { if (!held && o.start) o.start(); o.set(+r.value); fill(); r._t = performance.now(); if (!held && o.done) { clearTimeout(r._d); r._d = setTimeout(o.done, 350); } });
    r.sync = function () { if (held || performance.now() - (r._t || -9999) < 500) return; var v = clamp(o.get(), 0, 1); if (Math.abs(r.value - v) > .004) { r.value = v; } fill(); };
    r.value = clamp(o.get(), 0, 1); fill(); return r;
  };
  Front.make = function (S) {
    var w = SynthKit.widgets.filter(function (x) { return x.kind === "ambient"; })[0], main = document.querySelector("main"), root = el("div", "fr fr-" + S.id), top = el("header", "fr-top"), body = el("div", "fr-body"), open = false, y0 = 0, raf = 0, iv = 0, lastP = 0;
    var F = { w: w, root: root, body: body, top: top, el: el };
    var css = el("style"); css.textContent = BASE + (S.css || ""); document.head.appendChild(css);
    // ---- in and out
    F.open = function () { if (open) return; open = true; y0 = scrollY; main.hidden = true; root.hidden = false; document.body.classList.add("fr-on"); scrollTo(0, 0); iv = setInterval(slow, 330); slow(); raf = requestAnimationFrame(frame); };
    F.close = function () { if (!open) return; F.shut(); open = false; clearInterval(iv); cancelAnimationFrame(raf); drop(); if (S.closed) S.closed(F); root.hidden = true; main.hidden = false; document.body.classList.remove("fr-on"); scrollTo(0, y0); w.view.dirty = true; window.dispatchEvent(new Event("resize")); };
    F.isOpen = function () { return open; };
    var back = SynthKit.kit.button(w.tools, "◧ " + S.name, function () { F.open(); play.focus(); }, "btn-outline-primary fr-back"); w.tools.insertBefore(back, w.tools.firstChild);
    var left = el("div", "fr-tl"), right = el("div", "fr-tr"); top.appendChild(left); top.appendChild(right); F.left = left; F.right = right;
    var volIn = function () { return document.querySelector("#sk-bar input[type=range]"); };
    var vol = Front.slider({ label: "Volume", cls: "fr-vol", get: function () { var x = volIn(); return x ? +x.value : .5; }, set: function (v) { var x = volIn(); if (x) { x.value = v; x.dispatchEvent(new Event("input")); } } }), vl = el("label", "fr-voll"); vl.appendChild(el("span", "", "Volume")); vl.appendChild(vol); right.appendChild(vl);
    var play = Front.btn(right, "", function () { w.playBtn.click(); label(); }, "fr-play"); F.play = play;
    Front.btn(right, "Full panel", function () { F.close(); back.focus(); }, "fr-full");
    function label() { var r = w.run(), t = !w.running ? "▶ Play" : r && r.stopping ? "■ Stop now" : "■ Stop"; if (play.textContent !== t) play.textContent = t; play.classList.toggle("on", !!w.running); }
    root.appendChild(top); root.appendChild(body); document.body.insertBefore(root, main);
    // ---- moving the real controls
    var goal = null, gEnd = 0, gT = 0;
    function put(k, v) { var m; if ((m = /^eq:(\d)$/.exec(k))) w.setEqBand(+m[1], v); else if ((m = /^loop:(\d):lvl$/.exec(k))) { w.P.loopLvl[m[1] - 1] = v; w.pushLoop(m[1] - 1); } else if (w.c[k]) w.c[k].set(v); }
    function reglide() { gT = 0; var left = (gEnd - performance.now()) / 1000; if (goal && left > .05 && w.isPlaying()) w.morph(goal, left); else goal = null; }
    F.set = function (k, v) {
      var was = w.inMorph; w.inMorph = true; try { put(k, v); } finally { w.inMorph = was; }
      if (goal && w.morphing && w.morphing()) { goal[k] = v; if (!gT) { reglide(); gT = setTimeout(reglide, 130); } } else goal = null;
    };
    F.morph = function (v, T) { goal = w.isPlaying() ? Object.assign({}, v) : null; gEnd = performance.now() + T * 1000; w.morph(v, T); };
    F.scene = function (ref, T) { var v = w.resolvePreset(ref, "all"); if (!v) return false; F.last = ref; F.morph(v, T == null ? 6 : T); sig = ""; return true; };
    F.gliding = function () { return goal && performance.now() < gEnd ? (gEnd - performance.now()) / 1000 : 0; };
    F.goal = function () { return F.gliding() ? goal : null; };
    F.loopsChanged = function () { var r = w.run(); if (r && !r.stopping) r.crossLoops(2, r.snap()); };     // new loops fade in over the old ones
    F.decayChanged = function () { var r = w.run(); if (r && !r.stopping) r.crossReverb(w.P.decay, 1.5); };
    F.retune = function (k, v) { var o = { lv: 2 }; var all = Object.assign({}, F.goal() || w.settings()); all[k] = v; F.morph(all, Math.max(3, F.gliding())); };    // key and scale: cross-fade to them
    // ---- which preset is this
    var sig = "", at = null, full = {};
    F.refs = function () { return w.presetList.filter(function (p) { return !p.zero; }).map(function (p) { return { ref: "f:" + p.name, name: p.name }; }).concat(w.myPresets.list().map(function (p) { return { ref: "m:" + p.name, name: p.name, mine: true }; })); };
    F.full = function (ref) { return ref[0] === "f" ? full[ref] || (full[ref] = w.resolvePreset(ref, "all")) : w.resolvePreset(ref, "all"); };
    function off(v, s) { var n = 0; Object.keys(v).forEach(function (k) { if (/^(en:|energy|cym|cue|view|l\d|lfo|cell:|stop|trans|lv$)/.test(k)) return; var a = v[k], b = s[k]; if (typeof a === "number" && typeof b === "number") { if (Math.abs(a - b) > Math.max(.006, Math.abs(a) * .006)) n++; } else if (a !== b && !(a === "" && b == null)) n++; });
      Object.keys(s).forEach(function (k) { if (/^(voice:\d+:st|[nd]l:\d)/.test(k) && !(k in v)) n++; }); return n; }
    F.off = off;
    F.where = function () {
      if (F.gliding() && F.last) return { ref: F.last, name: F.last.slice(2), same: true, going: true };
      var s = w.settings(), j = JSON.stringify(s) + w.myPresets.list().length; if (j === sig) return at; sig = j; var best = null; F.refs().forEach(function (r) { var n = off(F.full(r.ref), s); if (r.ref === F.last && n) n = Math.max(1, n - 25); if (!best || n < best.n) best = { ref: r.ref, name: r.name, n: n }; });
      return at = { ref: best.ref, name: best.name, same: best.n === 0, n: best.n };
    };
    // ---- levels, measured on the running graph
    var an = {}, anRun = null, buf = new Float32Array(1024);
    function drop() { Object.keys(an).forEach(function (k) { try { an[k].n.disconnect(an[k].a); } catch (e) {} }); an = {}; anRun = null; }
    function node(id) { var r = w.run(), m = /^(noise|drone)(\d)$/.exec(id); if (m) { if (m[2] === "1") return r[m[1] + "G"]; var s = r.layers && r.layers.live[m[1]][m[2]]; return s && s.g; } return r.nodes()[id]; }
    F.rms = function (id) { var r = w.run(); if (!r) { if (anRun) drop(); return 0; } if (anRun !== r) { drop(); anRun = r; } var nd = node(id), q = an[id]; if (!nd) return 0; if (!q || q.n !== nd) { if (q) try { q.n.disconnect(q.a); } catch (e) {} q = an[id] = { n: nd, a: r.ctx.createAnalyser(), t: -1, v: 0 }; q.a.fftSize = 1024; nd.connect(q.a); }
      var t = r.ctx.currentTime; if (t - q.t < .025) return q.v; q.t = t; q.a.getFloatTimeDomainData(buf); var x = 0; for (var i = 0; i < 1024; i++) x += buf[i] * buf[i]; return q.v = Math.sqrt(x / 1024); };
    F.level = function (id) { var v = F.rms(id); return v < 1e-5 ? 0 : clamp(1 + Math.log10(v) / 3, 0, 1); };
    F.taps = function () { return Object.keys(an).length; };
    // ---- the panel's own modules in a drawer
    var dlg = el("dialog", "fr-sheet"), held = null; root.appendChild(dlg);
    dlg.addEventListener("close", back2); dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    function back2() { if (!held) return; held.mods.forEach(function (m) { m[1].parentNode.replaceChild(m[0], m[1]); if (m[2]) m[0].classList.add("amb-off"); }); if (held.list) w.panelView(false); held = null; dlg.innerHTML = ""; w.view.dirty = true; if (S.sheetShut) S.sheetShut(F); }
    F.shut = function () { if (dlg.open) dlg.close(); back2(); };
    F.more = function (names, title) {
      F.shut(); var list = !w.host.classList.contains("amb-syn"); if (list) w.panelView(true); var tabs = w.host.classList.contains("amb-tabs");
      var h = el("div", "fr-sh"), hold = el("div", "sk-w amb-syn " + (tabs ? "amb-tabs" : "sk-knobs")), pn = el("div", "amb-panel"); h.appendChild(el("strong", "", title || names[0])); h.appendChild(el("span", "", "The panel's own controls")); Front.btn(h, "Done", function () { F.shut(); }, "fr-full"); hold.appendChild(pn); dlg.appendChild(h); dlg.appendChild(hold);
      held = { list: list, mods: [] }; names.forEach(function (n) { var m = w.host.querySelector('.amb-m[aria-label="' + n + '"]'); if (!m) return; var c = document.createComment("front"), o = m.classList.contains("amb-off"); m.parentNode.replaceChild(c, m); m.classList.remove("amb-off"); [].forEach.call(m.children, function (d) { if (d.tagName === "DETAILS") d.open = true; }); pn.appendChild(m); held.mods.push([m, c, o]); });
      dlg.showModal(); dlg.scrollTop = 0; w.view.dirty = true; if (w.drawCell) w.drawCell(); if (w.drawNotes) w.drawNotes(); window.dispatchEvent(new Event("resize"));
    };
    function slow() { label(); vol.sync(); if (S.slow) S.slow(F); }
    function frame(t) { if (!open) return; raf = requestAnimationFrame(frame); if (t - lastP < 30) return; lastP = t; if (S.paint) S.paint(F, t / 1000); }
    S.build(body, F); F.open(); return F;
  };
  // a canvas at the screen's own resolution: returns the drawing context, or null while it has no size
  Front.ctx = function (cv) { var r = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return null; if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); } var g = cv.getContext("2d"); g.setTransform(r, 0, 0, r, 0, 0); g.W = W; g.H = H; return g; };
  // ---- big musical moves over several controls: each is a place 0..1 worked out from the real settings, so the panel moves it too.
  // from(x0) remembers where its controls were; to(x) slides all of them along their own ranges, keeping their differences until one end is reached.
  var tilt = function (e) { var a = 0; for (var i = 0; i < 10; i++) a += (i < 5 ? -1 : 1) * e[i] / 5; return a; };
  Front.MOVES = {
    busy: [["density", .2, 2.8, 1], ["pace", 1, 3, 1]],
    far: [["verb", 0, 1], ["decay", 1, 10], ["echo", 0, .7]],
    bright: [["bright", 700, 18000, 1], ["wtCut", .2, 6, 1], ["tilt", -20, 20]]
  };
  Front.move = function (F, id) {
    var M = Front.MOVES[id], w = F.w, a0 = null, x0 = 0;
    function val(k, s) { return k === "tilt" ? tilt(s ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { return s["eq:" + i]; }) : w.P.eq) : s ? s[k] : w.P[k]; }
    function norm(m, v) { return clamp(m[3] ? Math.log(v / m[1]) / Math.log(m[2] / m[1]) : (v - m[1]) / (m[2] - m[1]), 0, 1); }
    function get(s) { return M.reduce(function (t, m) { return t + norm(m, val(m[0], s)); }, 0) / M.length; }
    function setTilt(v, eq) { var lo = -12, hi = 12, out = eq; for (var n = 0; n < 24; n++) { var s = (lo + hi) / 2; out = eq.map(function (e, i) { return clamp(Math.round((e + (i - 4.5) * s) * 10) / 10, -18, 18); }); if (tilt(out) < v) lo = s; else hi = s; } out.forEach(function (e, i) { if (Math.abs(e - w.P.eq[i]) > .04) F.set("eq:" + i, e); }); }
    return { get: get, from: function () { x0 = get(); a0 = { u: M.map(function (m) { return norm(m, val(m[0])); }), eq: w.P.eq.slice() }; },
      to: function (x) { if (!a0) this.from(); M.forEach(function (m, i) { var u = a0.u[i], z = x >= x0 ? (x0 > .999 ? u : u + (1 - u) * (x - x0) / (1 - x0)) : u * x / x0, v = m[3] ? m[1] * Math.pow(m[2] / m[1], z) : m[1] + (m[2] - m[1]) * z; if (m[0] === "tilt") setTilt(v, a0.eq); else F.set(m[0], v); }); },
      done: function () { var r = w.run(); if (id === "busy") F.loopsChanged(); if (id === "far") F.decayChanged(); a0 = null; } };
  };
  Front.tilt = tilt;
  var BASE = "body.fr-on,.fr{--fb:#f4efe2;--fi:#22201b;--fd:#6f6450;--fl:#d9cfb8;--fs:#fffdf7;--fa:#1c6b61;--fai:#fff}body.fr-on{background:var(--fb)}body.fr-on #sk-bar{display:none}body.fr-on.sk-has-bar{padding-bottom:0}.fr{min-height:100vh;min-height:100svh;background:var(--fb);color:var(--fi);font:16px/1.45 'Roboto Flex',system-ui,sans-serif}.fr button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}.fr button:focus-visible,.fr input:focus-visible,.fr select:focus-visible,.fr [tabindex]:focus-visible{outline:3px solid var(--fa);outline-offset:2px}" +
    ".fr-top{display:flex;align-items:center;justify-content:space-between;gap:.6rem 1.2rem;max-width:1240px;margin:0 auto;padding:.9rem 1.4rem .5rem}.fr-tl{min-width:0;flex:1}.fr-tr{display:flex;align-items:center;gap:.6rem}.fr-body{max-width:1240px;margin:0 auto;padding:0 1.4rem 2rem}.fr-voll{display:flex;align-items:center;gap:.5rem;font-size:.85rem;color:var(--fd)}.fr .fr-vol{width:6.5rem}" +
    ".fr-play{background:var(--fa);color:var(--fai)!important;border:0;border-radius:99px;min-height:44px;padding:0 1.4rem;font-weight:650!important;min-width:7rem;white-space:nowrap}.fr-play.on{background:transparent;color:var(--fi)!important;box-shadow:inset 0 0 0 2px var(--fa)}.fr-full{background:none;border:1px solid var(--fl);border-radius:99px;min-height:44px;padding:0 1.1rem;white-space:nowrap}.fr-full:hover{border-color:var(--fd)}" +
    ".fr-range{-webkit-appearance:none;appearance:none;width:100%;height:32px;margin:0;background:none;cursor:pointer;--v:0%;touch-action:pan-y}.fr-range::-webkit-slider-runnable-track{height:6px;border-radius:6px;background:linear-gradient(90deg,var(--fc,var(--fa)) var(--v),var(--fl) var(--v))}.fr-range::-moz-range-track{height:6px;border-radius:6px;background:linear-gradient(90deg,var(--fc,var(--fa)) var(--v),var(--fl) var(--v))}.fr-range::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;margin-top:-9px;border-radius:50%;background:var(--fs);border:2px solid var(--fc,var(--fa));box-shadow:0 1px 3px rgba(0,0,0,.2)}.fr-range::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:var(--fs);border:2px solid var(--fc,var(--fa))}" +
    ".fr-sheet{border:0;padding:0;margin:0 0 0 auto;width:min(760px,100vw);max-width:100vw;height:100dvh;max-height:100dvh;background:#1d1f21;color:#f0ede4;overflow-x:hidden}.fr-sheet::backdrop{background:rgba(10,12,14,.45)}.fr-sh{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:.8rem;padding:.6rem 1rem;background:#1d1f21;border-bottom:1px solid #3d4246}.fr-sh strong{font-size:1.15rem}.fr-sh span{flex:1;font-size:.85rem;color:#b7b5ac}.fr-sh .fr-full{border-color:#6a7075}.fr-sheet .sk-w{border:0;margin:0;padding:0;background:none;border-radius:0}.fr-sheet .amb-panel{border:0;border-radius:0;margin:0;min-height:0!important}" +
    "@media(max-width:700px){.fr-top{padding:.6rem .9rem .3rem;flex-wrap:wrap}.fr-body{padding:0 .9rem 6rem}.fr-tr{position:fixed;left:0;right:0;bottom:0;z-index:30;background:var(--fb);border-top:1px solid var(--fl);padding:.5rem .9rem calc(.5rem + env(safe-area-inset-bottom));justify-content:space-between}.fr-voll span{position:absolute;clip-path:inset(50%)}.fr .fr-voll{flex:1}.fr .fr-vol{width:100%;min-width:3rem}.fr-play{padding:0 1.1rem;min-width:6.4rem}.fr-full{padding:0 .8rem}.fr-sh span{display:none}.fr-sh{justify-content:space-between}}" +
    "@media(prefers-reduced-motion:reduce){.fr *{transition:none!important;animation:none!important}}";
})();
