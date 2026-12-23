// touch-notes: a full-screen surface of notes that always fit the key and scale. What you play goes the way the Cell goes (reverb, echo, fancy delay and the
// tape delay system), so it comes back; the pads light again, dimmer, each time the tape brings a note round.
// How it gets the app's own instruments: w.clips.begin(api) is called at every start with api.play(values, semitones, time, length, loudness, gainNode, n); this
// wraps it and keeps api. Nothing else in the app is touched. window.AmbTouch = { open, close, hit, lift, list, notes } for tests.
(function () {
  "use strict";
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();   // the generator is made at DOMContentLoaded
  function go() {
  var SK = window.SynthKit, w = SK && SK.widgets.filter(function (x) { return x.kind === "ambient"; })[0]; if (!w || !w.clips) return;
  var el = SK.kit.el, NN = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"], DEG = ["1", "♭2", "2", "♭3", "3", "4", "♯4", "5", "♭6", "6", "♭7", "7"];
  var SND = [["held", "Held tone (as long as you touch)"], ["piano", "Piano"], ["rhodes", "Electric piano"], ["flute", "Flute"], ["bell", "Synth bell"], ["chime", "Chime tube"], ["kbell", "Temple bell"], ["mbar", "Metal bar"], ["wbar", "Wooden bar"], ["dvoice", "Drone voice (slow)"]];
  var ROWS = ["1234567890", "qwertyuiop", "asdfghjkl;", "zxcvbnm,./"], STEP = 3, LANE = 99;
  var S = { snd: "held", oct: 0, lvl: .8 }, api = null, gain = null, gainRun = null, open = false, pads = [], held = {}, phrase = [], ghosts = [], raf = 0, lastKey = "", lastTape = "", kept = 0, used = false;
  try { var sv = JSON.parse(localStorage.getItem("amb-touch")); if (sv) { if (SND.some(function (x) { return x[0] === sv.snd; })) S.snd = sv.snd; if (Math.abs(sv.oct) <= 2) S.oct = Math.round(sv.oct); if (sv.lvl >= 0 && sv.lvl <= 1.5) S.lvl = sv.lvl; } } catch (e) {}
  function save() { try { localStorage.setItem("amb-touch", JSON.stringify(S)); } catch (e) {} }

  // ---- the app's instruments
  var begin = w.clips.begin, insts = w.clips.insts, lane = w.clips.laneName;
  w.clips.begin = function (a) { api = a; return begin(a); };
  w.clips.insts = function () { var r = insts(); return (open || used) && S.snd !== "held" ? r.concat(S.snd) : r; };
  w.clips.laneName = function (i) { return i === LANE - 10 ? "touch" : lane(i); };
  function out() { if (!api) return null; if (gainRun !== api) { gainRun = api; gain = api.ctx.createGain(); gain.gain.value = S.lvl; gain.connect(api.out); } return gain; }

  // a held tone: two soft waves and a low-pass that opens the higher up the pad you are
  function heldTone(m, v, bright) {
    var c = api.ctx, t = c.currentTime, g = c.createGain(), lp = c.createBiquadFilter(), f = 440 * Math.pow(2, (m - 69) / 12), os = [["triangle", 4, .5], ["sawtooth", -5, .22], ["sine", 0, .35]].map(function (x) { var o = c.createOscillator(), og = c.createGain(); o.type = x[0]; o.frequency.value = f; o.detune.value = x[1]; og.gain.value = x[2]; o.connect(og); og.connect(lp); o.start(); return o; });
    lp.type = "lowpass"; lp.Q.value = .4; function cut(b) { return Math.min(9000, f * (1.5 + 5 * b) + 200); } lp.frequency.value = cut(bright); lp.connect(g); g.connect(out()); g.gain.value = 0; g.gain.setTargetAtTime(v * .3, t, .09);
    if (w.take && w.take.on) w.take.note(LANE, m, v, t, "held");
    return { bright: function (b) { lp.frequency.setTargetAtTime(cut(b), c.currentTime, .06); }, off: function () { var n = c.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, .35); os.forEach(function (o) { o.stop(n + 2.5); }); os[0].onended = function () { try { g.disconnect(); } catch (e) {} }; } };
  }
  function sound(m, v, bright) {
    if (!w.isPlaying()) { w.start(); if (!api) return null; }
    out(); if (S.snd === "held") return heldTone(m, v, bright);
    api.play({ cellBase: 0, cellInst: S.snd }, m - w.loopRoot(), api.ctx.currentTime + .005, S.snd === "flute" ? 2.5 : 6, v, gain, LANE); return null;
  }

  // ---- notes: scale steps from the loops' root
  function noteAt(step) { var P = w.scalePcs(), n = P.length, o = Math.floor(step / n); return w.loopRoot() - 12 + 12 * S.oct + 12 * o + P[step - n * o]; }
  function shape() { var W = innerWidth, H = innerHeight; return W < 620 ? { c: 5, r: H > 700 ? 7 : 5 } : H < 480 ? { c: 10, r: 3 } : { c: 10, r: 4 }; }

  // ---- the screen
  var ov = el("div", "tn"); ov.hidden = true; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Touch notes"); document.body.appendChild(ov);
  var top = el("div", "tn-top"), ttl = el("strong", "tn-t", "Touch notes"), say = el("span", "tn-say", ""), x = btn("✕ Close", close, "tn-x"); say.setAttribute("role", "status"); [ttl, say, x].forEach(function (e) { top.appendChild(e); }); ov.appendChild(top);
  var grid = el("div", "tn-grid"); ov.appendChild(grid); var foot = el("div", "tn-foot"); ov.appendChild(foot);
  function btn(t, f, c) { var b = el("button", "tn-b " + (c || ""), t); b.type = "button"; b.onclick = f; return b; }
  function grp(h, kids) { var g = el("div", "tn-g"); g.appendChild(el("span", "tn-h", h)); var r = el("div", "tn-r"); kids.forEach(function (k) { r.appendChild(k); }); g.appendChild(r); foot.appendChild(g); return g; }
  function range(lo, hi, st, name, f) { var r = el("input"); r.type = "range"; r.min = lo; r.max = hi; r.step = st; r.setAttribute("aria-label", name); r.oninput = function () { f(+r.value); }; return r; }
  var sel = el("select"); sel.setAttribute("aria-label", "Sound"); SND.forEach(function (o) { var p = el("option", "", o[1]); p.value = o[0]; sel.appendChild(p); }); sel.onchange = function () { S.snd = sel.value; save(); if (api) api.load(); sel.blur(); };
  var octT = el("span", "tn-n", ""), oD = btn("−", function () { oct(-1); }), oU = btn("+", function () { oct(1); }); oD.setAttribute("aria-label", "An octave lower"); oU.setAttribute("aria-label", "An octave higher");
  function oct(d) { S.oct = Math.max(-2, Math.min(2, S.oct + d)); save(); build(); }
  var lvl = range(0, 1.5, .01, "How loud your notes are", function (v) { S.lvl = v; save(); if (gain) gain.gain.setTargetAtTime(v, api.ctx.currentTime, .05); });
  var tape = btn("Tape loop", function () { var on = w.P.taMix > .01; if (on) w.c.taMix.set(0); else { w.c.taMix.set(.9); if (w.P.taCell < .5) w.c.taCell.set(1); if (w.P.taFb < .85) w.c.taFb.set(.9); } sync(true); });
  var tT = el("span", "tn-n", ""), tm = range(3, 15, .1, "Seconds before your notes come round again", function (v) { w.c.taTime.set(v); sync(true); });
  var frz = btn("Freeze", function () { w.c.taHold.set(w.P.taHold === "on" ? "off" : "on"); sync(true); }), keep = btn("Keep my last phrase", keepPhrase, "tn-go");
  grp("Sound", [sel]).className += " tn-wide"; grp("Octave", [oD, octT, oU]); grp("Loudness", [lvl]).className += " tn-loud"; grp("Comes round every", [tape, tm, tT, frz]).className += " tn-tape"; grp("Cell board", [keep]);
  function build() {
    var q = shape(), root = w.loopRoot() % 12; grid.innerHTML = ""; pads = []; grid.style.gridTemplateColumns = "repeat(" + q.c + ",1fr)"; lastKey = w.P.key + w.P.mode + q.c + q.r; octT.textContent = S.oct ? (S.oct > 0 ? "+" : "") + S.oct : "0";
    for (var r = q.r - 1; r >= 0; r--) for (var c = 0; c < q.c; c++) (function (r, c) {
      var m = noteAt(r * STEP + c), iv = ((m - root) % 12 + 12) % 12, p = el("div", "tn-p" + (iv === 0 ? " tn-root" : iv === 7 ? " tn-fif" : "")), glow = el("i"), k = q.c === 10 ? ROWS[ROWS.length - 1 - r] : "";
      p.appendChild(glow); p.appendChild(el("b", "", NN[m % 12])); p.appendChild(el("small", "", DEG[iv])); if (k) p.appendChild(el("kbd", "", k[c].toUpperCase())); p.setAttribute("aria-label", NN[m % 12] + (Math.floor(m / 12) - 1)); grid.appendChild(p); pads.push({ e: p, g: glow, m: m, key: k ? k[c] : "", l: 0 });
    })(r, c);
    ttl.textContent = "Touch notes in " + NN[root] + " " + w.c.mode.input.selectedOptions[0].textContent.replace(/ \(.*/, "").replace(/^(Major|Minor|Natural|Quartal)/, function (z) { return z.toLowerCase(); });
  }
  function sync(force) {
    var on = w.P.taMix > .01, t = [on, w.P.taTime, w.P.taHold].join(); if (t === lastTape && !force) return; lastTape = t; tape.setAttribute("aria-pressed", String(on)); tape.textContent = on ? "Tape on" : "Tape off"; tm.disabled = frz.disabled = !on; if (document.activeElement !== tm) tm.value = w.P.taTime; tT.textContent = w.P.taTime.toFixed(1) + " s"; frz.setAttribute("aria-pressed", String(w.P.taHold === "on")); frz.textContent = w.P.taHold === "on" ? "Frozen" : "Freeze";
  }
  // ---- playing. id = a finger, a key or a MIDI note
  function light(m, v) { var t = performance.now(); pads.forEach(function (p) { if (p.m === m) p.l = Math.max(p.l, v); });
    if (w.P.taMix > .01 && w.P.taHold !== "on") for (var i = 1, a = v * .75; i <= 12 && a > .1; i++, a *= w.P.taFb * .95) ghosts.push({ m: m, t: t + i * w.P.taTime * 1000, v: a }); if (ghosts.length > 400) ghosts.splice(0, ghosts.length - 400); }
  function hit(id, m, v, bright) { lift(id); v = Math.max(.15, Math.min(1, v)); var n = sound(m, v, bright == null ? .5 : bright), t = performance.now(); held[id] = { m: m, n: n, t: t }; if (phrase.length && t - phrase[phrase.length - 1].t > 5000) phrase = []; phrase.push({ m: m, t: t, e: null }); if (phrase.length > 24) phrase.shift(); held[id].ph = phrase[phrase.length - 1]; keep.disabled = false; say.textContent = NN[m % 12] + (Math.floor(m / 12) - 1); light(m, .55 + .45 * v); }
  function lift(id) { var h = held[id]; if (!h) return; delete held[id]; h.ph.e = performance.now(); if (h.n) h.n.off(); }
  function liftAll() { Object.keys(held).forEach(lift); }
  function padAt(e) { var r = grid.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return null; for (var i = 0; i < pads.length; i++) { var b = pads[i].e.getBoundingClientRect(); if (e.clientX >= b.left - 3 && e.clientX <= b.right + 3 && e.clientY >= b.top - 3 && e.clientY <= b.bottom + 3) return { p: pads[i], y: Math.max(0, Math.min(1, 1 - (e.clientY - b.top) / b.height)) }; } return null; }
  grid.addEventListener("pointerdown", function (e) { e.preventDefault(); var q = padAt(e); if (!q) return; try { grid.setPointerCapture(e.pointerId); } catch (x) {} if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); hit("p" + e.pointerId, q.p.m, e.pointerType === "pen" && e.pressure ? .3 + .7 * e.pressure : .4 + .6 * q.y, q.y); held["p" + e.pointerId].pad = q.p; });
  grid.addEventListener("pointermove", function (e) { var h = held["p" + e.pointerId]; if (!h) return; var q = padAt(e); if (!q) return; if (q.p !== h.pad) { hit("p" + e.pointerId, q.p.m, .4 + .6 * q.y, q.y); held["p" + e.pointerId].pad = q.p; } else if (h.n) h.n.bright(q.y); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (n) { grid.addEventListener(n, function (e) { lift("p" + e.pointerId); }); });
  grid.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  // the computer keyboard: each key is the pad it is drawn on. Caught before the app's own piano keys see it
  document.addEventListener("keydown", function (e) {
    if (!open || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; } if (e.target.tagName === "SELECT") return;
    if (e.key === "Tab") { var f = [].filter.call(ov.querySelectorAll("button,select,input"), function (z) { return !z.disabled; }), i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1 || i < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } return; }
    var k = e.key.toLowerCase(), p = pads.filter(function (q) { return q.key === k; })[0]; e.stopPropagation(); if (!p) return; e.preventDefault(); if (!e.repeat) hit("k" + k, p.m, .75);
  }, true);
  document.addEventListener("keyup", function (e) { var k = "k" + e.key.toLowerCase(); if (held[k]) { e.stopPropagation(); lift(k); } }, true);
  addEventListener("blur", liftAll);
  // a MIDI keyboard, through the MIDI button the app already has at the foot of the page. Notes outside the scale go to the nearest one in it. It also plays with this screen closed, while the generator runs
  var was = w.noteOn; w.noteOn = function (m, v) { if (!open && !w.isPlaying()) { if (was) was(m, v); return; } if (!open && !used) { used = true; api.load(); } var P = w.scalePcs(), root = w.loopRoot() % 12, d = 0; while (d < 7 && P.indexOf(((m + d - root) % 12 + 12) % 12) < 0) d = d > 0 ? -d : 1 - d; hit("m" + m, m + d, v == null ? .8 : v); }; w.noteOff = function (m) { lift("m" + m); };

  // ---- your phrase becomes a cell: the generator goes on playing it, changed a little each time
  function keepPhrase() {
    if (!phrase.length) return; var T = w.startSettings.cellTempo, e8 = 30000 / T, k = 0, N = [], i, tot;
    for (i = 0; i < phrase.length; i++) N.push({ st: phrase[i].m - w.loopRoot(), ms: i + 1 < phrase.length ? phrase[i + 1].t - phrase[i].t : Math.max(600, Math.min(4000, (phrase[i].e || performance.now()) - phrase[i].t)) });
    var md = N.map(function (n) { return n.ms; }).sort(function (a, b) { return a - b; })[Math.floor(N.length / 4)]; T = Math.max(15, Math.min(200, Math.round(30000 / Math.max(150, md)))); e8 = 30000 / T;   // a short note of yours becomes an eighth
    var notes = N.map(function (n) { return n.st + ":" + Math.max(.5, Math.min(32, Math.round(n.ms / e8 * 2) / 2)); }).join(" "), v = {}; AmbientCell.KEYS.forEach(function (q) { v[q] = w.startSettings[q]; }); v.cellTempo = T; v.cellInst = S.snd === "held" ? "dvoice" : S.snd; v.cellBase = 0;
    var B = w.clips.get(), c = { id: "ctouch" + Date.now().toString(36), name: "Touched " + (++kept), notes: notes, v: v, lvl: 1, dev: 1, plays: 0, away: 0, on: true }, done = null;
    for (i = 0; i < B.lanes.length && !done; i++) for (var r = 0; r < B.lanes[i].slots.length; r++) if (!B.lanes[i].slots[r]) { B.lanes[i].slots[r] = c; done = B.lanes[i].name; break; }
    if (!done) { say.textContent = "The cell board is full. Remove a cell first."; return; }
    w.clips.set(B); if (api) api.load(); phrase = []; keep.disabled = true; say.textContent = "Kept " + N.length + (N.length === 1 ? " note" : " notes") + " as “" + c.name + "” on the cell board. It plays on by itself."; return c;
  }
  // ---- drawing: the glow of each pad
  function frame() {
    if (!open) return; raf = requestAnimationFrame(frame); var t = performance.now(), on = {}; Object.keys(held).forEach(function (k) { on[held[k].m] = 1; }); if (ghosts.length) ghosts = ghosts.filter(function (g) { if (g.t > t) return true; pads.forEach(function (p) { if (p.m === g.m) p.l = Math.max(p.l, g.v); }); return false; });
    pads.forEach(function (p) { var l = on[p.m] ? Math.max(p.l, .7) : p.l; if (l !== p.was) { p.g.style.opacity = p.was = l < .01 ? 0 : l; p.e.classList.toggle("tn-lit", l > .45); } p.l *= on[p.m] ? .995 : .955; if (p.l < .01) p.l = 0; });
    var q = shape(); if (lastKey !== w.P.key + w.P.mode + q.c + q.r) { liftAll(); build(); } sync(); if (!w.isPlaying()) ghosts = [];
  }
  function show() { if (open) return; open = true; ghosts = []; ov.hidden = false; document.documentElement.classList.add("tn-lock"); sel.value = S.snd; lvl.value = S.lvl; keep.disabled = !phrase.length; build(); sync(true); if (api) api.load(); say.textContent = w.isPlaying() ? "Touch, slide, or use the letters on the pads." : "Touch a note: the generator starts with it."; x.focus(); frame(); }
  function close() { if (!open) return; liftAll(); open = false; cancelAnimationFrame(raf); ghosts = []; ov.hidden = true; document.documentElement.classList.remove("tn-lock"); way.focus(); }
  var way = SK.kit.button(w.tools, "Touch notes", show, "btn-outline-primary"); w.tools.insertBefore(way, w.playBtn);
  window.AmbTouch = { open: show, close: close, hit: hit, lift: lift, pads: function () { return pads; }, held: function () { return held; }, keep: keepPhrase, S: S, ghosts: function () { return ghosts; }, gain: function () { return gain; } };
  var s = document.createElement("style"); s.textContent = "html.tn-lock{overflow:hidden}.tn{position:fixed;inset:0;z-index:1500;background:#17191b;color:#f0ede4;display:flex;flex-direction:column;gap:.5rem;padding:max(.5rem,env(safe-area-inset-top)) .6rem max(.5rem,env(safe-area-inset-bottom));font-family:var(--font-mono);user-select:none;-webkit-user-select:none}" +
    ".tn-top{display:flex;align-items:center;gap:.4rem 1rem;flex-wrap:wrap}.tn-t{font-family:var(--font-display);font-size:1.15rem;font-weight:600}.tn-say{flex:1;font-size:.85rem;color:#b7b5ac;min-width:0}.tn-x{order:2}" +
    ".tn-grid{flex:1;min-height:0;display:grid;gap:6px;touch-action:none;grid-auto-rows:1fr;cursor:pointer}.tn-p{position:relative;border-radius:8px;background:#2b2e31;border:1px solid #3d4246;overflow:hidden;display:flex;align-items:center;justify-content:center;min-height:0}.tn-p b{position:relative;font-family:var(--font-display);font-size:clamp(1.1rem,2.6vw,2rem);font-weight:500}.tn-p small{position:absolute;left:.5rem;top:.35rem;font-size:.75rem;color:#b7b5ac}.tn-p kbd{position:absolute;right:.5rem;bottom:.3rem;font:500 .75rem var(--font-mono);color:#8f8d86}" +
    ".tn-p i{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,#9ff0e4,#46b8aa 55%,#2c8479);opacity:0}.tn-root{background:#1c5149;border-color:#57c9ba}.tn-fif{background:#263d3b;border-color:#3f6b65}.tn-p.tn-lit b,.tn-p.tn-lit small,.tn-p.tn-lit kbd{color:#0c1413}.tn-root small,.tn-fif small{color:#cfe9e5}" +
    ".tn-foot{display:flex;flex-wrap:wrap;gap:.5rem 1.4rem;align-items:flex-end}.tn-h{display:block;font-size:.72rem;color:#b7b5ac;margin-bottom:.15rem}.tn-r{display:flex;align-items:center;gap:.4rem}.tn-n{font-size:.85rem;min-width:2.6rem;text-align:center}" +
    ".tn-b{min-height:44px;min-width:44px;padding:0 .8rem;border-radius:6px;border:1px solid #50555a;background:#2b2e31;color:#f0ede4;font:500 .85rem var(--font-mono);cursor:pointer}.tn-b[aria-pressed=true],.tn-go{background:#1c6b61;border-color:#57c9ba}.tn-b:disabled{opacity:.45;cursor:default}.tn select{min-height:44px;background:#2b2e31;color:#f0ede4;border:1px solid #50555a;border-radius:6px;font:500 16px var(--font-mono);max-width:100%;width:100%}.tn input[type=range]{width:8rem;height:44px;accent-color:#57c9ba}.tn :focus-visible{outline:2px solid #9ff0e4;outline-offset:2px}.tn-x:focus:not(:focus-visible){outline:0}" +
    "@media(max-width:619px){.tn-wide select{font-size:16px}.tn-foot{gap:.35rem .8rem}.tn-wide{flex:1 1 9rem;min-width:0}.tn-say{order:3;flex:1 0 100%;min-height:1.2em}.tn-x{margin-left:auto}.tn-g input[type=range]{width:6rem}.tn-loud{flex:1 1 8rem}.tn-loud input[type=range]{width:100%}.tn-tape{flex:1 1 100%}.tn-tape input[type=range]{flex:1;min-width:0}.tn-b{padding:0 .6rem}}@media(max-height:480px){.tn-foot .tn-h{display:none}.tn-say{font-size:.75rem}}";
  document.head.appendChild(s);
  }
})();
