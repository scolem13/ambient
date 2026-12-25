// ambient-panels.js — two panels for the Ambient Generator (ambient-kit.js calls AmbientPanels.attach(w, presetsRow)):
//   the Sentence   the settings written as one sentence; drag an underlined word up or down (or use the arrow keys) to change it.
//                  Changed words are dotted and wait; the full stop applies them (gliding over Transition) or starts the sound.
//                  Words follow the controls: each shows the choice nearest to where its setting is. w.sentence = { words(), set(id, i), commit(), pending() }
//   Presets        saved in this browser the way the instruments' panels do it (faithful-panel.js): localStorage
//                  "fp-presets:ambient" = [{ name, v }], so Instrument Presets lists them too; Export / Import use the same JSON file
//                  ({ kind: "instrument-presets", version: 1, presets: { ambient: [...] } }). w.settings() -> v, w.loadSettings(v).
// v is flat: every control by its key; "eq:0".."eq:9"; "cym:<name>" 0/1; "loop:<n>:inst" / "loop:<n>:oct"; "en:<key>:on|from|to";
// "loop:<n>:lvl"; "loop:<n>:set" (the loop's own pitches as semitones, "" = the scale) / "loop:<n>:ord" random | written / "loop:<n>:vel" (levels 0..1.5 of those notes); "voice:<n>:st|ct|lvl" (drone voices; also r a ratio and h a place in the spread, when set: ambient-tech.js);
// "lfo:<n>><target>" = depth (n from 1). A file without voices gets the stock ones (older files have none). A key that is missing or not valid leaves its setting alone.
(function () {
  "use strict";
  var AP = window.AmbientPanels = {}, KEY = "fp-presets:ambient", SKIP = { view: 1, cue: 1 };
  AP.attach = function (w, presetRow) { settings(w); presets(w, presetRow); sentence(w); };

  // "0 4 7" -> [0, 4, 7] (semitones from the loops' root), or null
  AP.parseSet = function (t) { var a = String(t == null ? "" : t).split(/\s+/).filter(Boolean).map(Number).filter(function (x) { return isFinite(x) && Math.abs(x) <= 48; }).map(Math.round).slice(0, 32); return a.length ? a : null; };
  AP.parseVel = function (t) { return String(t == null ? "" : t).split(/\s+/).filter(Boolean).slice(0, 32).map(function (x) { return isFinite(+x) ? Math.max(0, Math.min(1.5, +x)) : 1; }); };
  AP.voiceMore = function (o, v, j) { var q = window.AmbientTech && AmbientTech.ratio(v["voice:" + j + ":r"]), h = v["voice:" + j + ":h"]; if (q) o.r = q.t; if (typeof h === "number" && isFinite(h) && h) o.h = Math.max(-1, Math.min(1, h)); return o; };
  // files from before the levels were matched (no lv: 2): the same loudness and the same sound on the new scale (AmbientLevels in
  // ambient-kit.js). Noise that was louder than 100% is now stops at 100%. now = the settings to lean on where a part leaves them out
  AP.upgrade = function (v, now) {
    var A = window.AmbientLevels; if (!A || !v || v.lv === 2) return v || {}; var o = {}, s = {}; Object.keys(v).forEach(function (k) { o[k] = v[k]; }); o.lv = 2;
    ["dtype", "ddet", "wtPos", "wtMove", "color"].forEach(function (k) { s[k] = k in v ? v[k] : "drone" in v && k !== "color" ? undefined : now && now[k]; });
    var f = { drone: 1 / A.boost(s), noise: 1 / (A.trim[s.color] || A.trim.pink) };
    function num(k, m, hi) { if (typeof o[k] === "number" && isFinite(o[k])) o[k] = +(Math.max(-hi, Math.min(hi, o[k] * m))).toPrecision(4); }
    ["drone", "noise"].forEach(function (k) { num(k, f[k], 1); num("en:" + k + ":from", f[k], 1); num("en:" + k + ":to", f[k], 1); for (var l = 1; l < 9; l++) num("lfo:" + l + ">" + k, f[k], 3); });
    if ("drone" in v) { [["wtCut", 1], ["wtPos", 1.5], ["wtMove", 1], ["wtHarm", 48]].forEach(function (d) { if (!(d[0] in v)) o[d[0]] = d[1]; });
      if (!Object.keys(v).some(function (k) { return /^voice:/.test(k); })) (A.old[v.dtype] || A.old.saw).forEach(function (x, j) { ["st", "ct", "lvl"].forEach(function (q, i) { o["voice:" + (j + 1) + ":" + q] = x[i]; }); }); }
    if ("noise" in v && !("room" in v)) o.room = 0;
    return o; };
  // ---- everything the generator is set to, as one flat object
  function settings(w) {
    w.settings = function () {
      var v = { lv: 2 }, cued = w.cued();
      Object.keys(w.c).forEach(function (k) { if (SKIP[k] || (w.layers && w.layers.absent(k))) return; var x = k in cued ? cued[k] : w.P[k]; if (typeof x === "number") v[k] = +x.toPrecision(6); else if (typeof x === "string") v[k] = x; });
      w.P.eq.forEach(function (x, i) { v["eq:" + i] = x; });
      w.host.querySelectorAll(".amb-cymck input").forEach(function (x) { v["cym:" + x.value] = x.checked ? 1 : 0; });
      for (var i = 0; i < 9; i++) { v["loop:" + (i + 1) + ":inst"] = w.P.loopInst[i] || "same"; v["loop:" + (i + 1) + ":oct"] = w.P.loopOct[i] || 0; v["loop:" + (i + 1) + ":lvl"] = w.P.loopLvl[i] == null ? 1 : w.P.loopLvl[i];
        v["loop:" + (i + 1) + ":set"] = (w.P.loopSet[i] || []).join(" "); v["loop:" + (i + 1) + ":ord"] = w.P.loopOrd[i] || "random"; v["loop:" + (i + 1) + ":vel"] = (w.P.loopVel[i] || []).map(function (x) { return +(x == null ? 1 : x).toFixed(3); }).join(" "); }
      if (w.P.cellNotes) v["cell:notes"] = AmbientCell.format(w.P.cellNotes);
      w.P.voices.forEach(function (x, j) { ["st", "ct", "lvl"].forEach(function (f) { v["voice:" + (j + 1) + ":" + f] = x[f]; }); if (x.r) v["voice:" + (j + 1) + ":r"] = x.r; if (x.h) v["voice:" + (j + 1) + ":h"] = x.h; });
      Object.keys(w.energy.rows).forEach(function (k) { var r = w.energy.rows[k]; v["en:" + k + ":on"] = r.on.checked ? 1 : 0; v["en:" + k + ":from"] = +r.from.value; v["en:" + k + ":to"] = +r.to.value; });
      if (w.layers) Object.assign(v, w.layers.save());
      w.P.routes.forEach(function (r) { v["lfo:" + (r.l + 1) + ">" + r.k] = +r.d.toFixed(4); });
      return v;
    };
    function ok(k, x) { var c = w.c[k], s; if (SKIP[k] || !c) return false; s = c.el && c.el.querySelector("select"); if (s) return [].some.call(s.options, function (o) { return o.value === String(x); }); return typeof x === "number" && isFinite(x); }
    function fin(x) { return typeof x === "number" && isFinite(x); }
    w.okSetting = ok;
    w.loadSettings = function (v) {
      v = AP.upgrade(v, w.P); w.cancelCue(); var was = w.P.cue, hasR = Object.keys(v).some(function (k) { return /^lfo:/.test(k); }), n = 0; w.P.cue = "now"; w.c.energy.set(0);
      function ctls() { Object.keys(v).forEach(function (k) { if (k !== "energy" && ok(k, v[k])) { var c = w.c[k], x = v[k]; if (fin(x) && c.input && c.input.type === "range" && !/^(bright|taTone|wtHarm|wtCut|shimT|dvA|dvR|dvCut|stopT|l\dr|d\d(harm|cut))$/.test(k)) x = Math.max(+c.input.min, Math.min(+c.input.max, x)); c.set(x); n++; } }); }
      if (fin(v.drone)) [["wtPos", 1.5], ["wtMove", 1], ["wtAge", 2], ["sbEvery", 0], ["wtHarm", 48], ["wtCut", 1]].forEach(function (d) { if (!fin(v[d[0]]) && w.c[d[0]]) w.c[d[0]].set(d[1]); });   // files from before the wave controls
      if (fin(v.drone)) { w.sendKeys.concat("loopsLvl").forEach(function (k) { if (!fin(v[k])) w.c[k].set(1); }); if (w.c.cell && !fin(v.cell)) w.c.cell.set(0); }
      if (window.AmbientTech) [[AmbientTech.DEF, fin(v.drone)], [AmbientTech.CELL, fin(v.cell) || fin(v.drone)]].forEach(function (d) { if (d[1]) Object.keys(d[0]).forEach(function (k) { if (w.c[k] && !(k in v)) w.c[k].set(d[0][k]); }); });   // files from before the techniques
      if (w.setCell && typeof v["cell:notes"] === "string") w.setCell(AmbientCell.parse(v["cell:notes"]));
      if (w.layers) w.layers.load(v); ctls();
      w.setEq(w.P.eq.map(function (o, i) { var x = v["eq:" + i]; return fin(x) ? Math.max(-18, Math.min(18, x)) : o; }));
      var cy = w.host.querySelectorAll(".amb-cymck input"); cy.forEach(function (x) { if (("cym:" + x.value) in v) x.checked = !!v["cym:" + x.value]; }); if (cy.length) cy[0].dispatchEvent(new Event("change"));
      var insts = [].map.call(w.c.inst.el.querySelectorAll("option"), function (o) { return o.value; }).concat(["same", "dvoice"]);
      for (var i = 0; i < 9; i++) { var a = v["loop:" + (i + 1) + ":inst"], o = v["loop:" + (i + 1) + ":oct"]; if (insts.indexOf(a) >= 0) w.P.loopInst[i] = a; if (fin(o)) w.P.loopOct[i] = Math.max(-2, Math.min(2, Math.round(o))); var lv = v["loop:" + (i + 1) + ":lvl"]; w.P.loopLvl[i] = fin(lv) ? Math.max(0, Math.min(2, lv)) : 1; w.P.loopSet[i] = AP.parseSet(v["loop:" + (i + 1) + ":set"]); w.P.loopOrd[i] = v["loop:" + (i + 1) + ":ord"] === "written" ? "written" : "random"; w.P.loopVel[i] = AP.parseVel(v["loop:" + (i + 1) + ":vel"]); } w.renderLoops();
      var vs = []; for (var j = 1; j <= 12; j++) { var S = v["voice:" + j + ":st"], C = v["voice:" + j + ":ct"], Lv = v["voice:" + j + ":lvl"]; if (fin(S)) vs.push([Math.max(-24, Math.min(36, Math.round(S))), fin(C) ? Math.max(-100, Math.min(100, Math.round(C))) : 0, fin(Lv) ? Math.max(0, Math.min(1, Lv)) : .25].concat((function (m) { return [m.r, m.h]; })(AP.voiceMore({}, v, j)))); }
      if (vs.length) w.setVoices(vs); else w.stockVoices();
      Object.keys(w.energy.rows).forEach(function (k) { var r = w.energy.rows[k], p = "en:" + k; if ((p + ":on") in v) r.on.checked = !!v[p + ":on"]; if (fin(v[p + ":from"])) r.from.value = v[p + ":from"]; else r.from.value = +w.c[k].value.toFixed(3); if (fin(v[p + ":to"])) r.to.value = v[p + ":to"]; });
      if (hasR || "lfoAmt" in v) { w.P.routes = []; Object.keys(v).forEach(function (k) { var m = /^lfo:([1-8])>(\w+)$/.exec(k); if (m && fin(v[k]) && w.modTargets.some(function (t) { return t.k === m[2]; })) w.P.routes.push({ l: m[1] - 1, k: m[2], d: Math.max(-3, Math.min(3, v[k])) }); }); }
      w.renderRoutes();
      if (window.AMB_SHOW && fin(v.energy) && v.energy > 0) { w.c.energy.set(Math.min(1, v.energy)); ["density", "pace", "noise", "echo", "fb", "drive", "bright", "chimes", "cymbals", "drone", "verb"].forEach(function (k) { if (ok(k, v[k])) w.c[k].set(v[k]); }); }
      w.P.cue = was; for (var q = 0; q < 9; q++) w.pushLoop(q); w.rebuildNow(); if (w.sentence) w.sentence.sync(true); return n;
    };
  }

  // ---- saved presets, export, import
  function presets(w, row) {
    var el = SynthKit.kit.el, button = SynthKit.kit.button, box = el("div", "sk-presets amb-my"), listBox = el("span", "amb-myl"), msg = el("span", "amb-cue-n", ""); row.parentNode.insertBefore(box, row.nextSibling);
    function list() { try { var a = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(a) ? a.filter(Boolean) : []; } catch (e) { return []; } }
    function store(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); localStorage.setItem("fp-presets-meta:ambient", JSON.stringify({ name: "Ambient Generator", page: "/tools/ambient.html", t: Date.now() })); return true; } catch (e) { msg.textContent = "This browser would not keep it: " + e.message + ". Use Export instead."; return false; } }
    function put(name, v) { var a = list(), i = a.findIndex(function (p) { return p.name === name; }); if (i >= 0) a[i] = { name: name, v: v }; else a.push({ name: name, v: v }); return store(a); }
    function save(name) { if (put(name, w.settings())) { msg.textContent = "Saved “" + name + "”."; draw(); } }
    function download(a, file) { var u = URL.createObjectURL(new Blob([JSON.stringify({ kind: "instrument-presets", version: 1, saved: new Date().toISOString(), presets: { ambient: a } }, null, 1)], { type: "application/json" })), x = el("a"); x.href = u; x.download = file; document.body.appendChild(x); x.click(); x.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); }
    function draw() { if (w.onPresets) w.onPresets(); listBox.innerHTML = ""; var a = list(); if (!a.length) { listBox.appendChild(el("span", "amb-cue-n", "none saved yet")); return; }
      a.forEach(function (p) { var g = el("span", "btn-group btn-group-sm amb-myp"); button(g, p.name, function () { w.loadSettings(p.v || {}); msg.textContent = "Loaded “" + p.name + "”."; });
        var o = button(g, "⟳", function () { AmbientAsk.yes(o, { text: "Overwrite “" + p.name + "” with the settings as they are now?", yes: "Overwrite", ok: function () { save(p.name); } }); }, "btn-outline-secondary"), d = button(g, "✕", function () { AmbientAsk.yes(d, { text: "Delete the preset “" + p.name + "”?", yes: "Delete", ok: function () { store(list().filter(function (q) { return q.name !== p.name; })); msg.textContent = ""; draw(); } }); }, "btn-outline-secondary");
        o.title = "Overwrite with the settings as they are now"; o.setAttribute("aria-label", "Overwrite " + p.name); d.title = "Delete"; d.setAttribute("aria-label", "Delete " + p.name); listBox.appendChild(g); }); }
    function importText(t, file) {
      var d; try { d = JSON.parse(t); } catch (e) { msg.textContent = "That file is not JSON."; return 0; }
      var a = d && d.kind === "instrument-presets" && d.presets && d.presets.ambient; a = (Array.isArray(a) ? a : []).filter(function (p) { return p && typeof p.name === "string" && p.v && typeof p.v === "object"; });
      if (!a.length) { msg.textContent = (file || "That file") + " has no Ambient Generator settings in it."; return 0; }
      a.forEach(function (p) { put(p.name, p.v); }); draw(); w.loadSettings(a[0].v); msg.textContent = "Imported " + a.map(function (p) { return "“" + p.name + "”"; }).join(", ") + (a.length > 1 ? "; loaded the first." : " and loaded it."); return a.length;
    }
    box.appendChild(el("span", "sk-cl", "Mine")); box.appendChild(listBox);
    var saveB = button(box, "＋ Save…", function () { AmbientAsk.name(saveB, { label: "Name for this preset:", value: "Ambient " + (list().length + 1), exists: function (n) { return list().some(function (q) { return q.name === n; }); }, ok: function (n) { save(n); } }); }, "btn-outline-primary");
    button(box, "⤓ Export settings", function () { var n = "Ambient " + new Date().toISOString().slice(0, 16).replace("T", " "); download([{ name: n, v: w.settings() }], n.replace(/[^\w-]+/g, "_") + ".json"); msg.textContent = "Exported the settings as they are now."; });
    button(box, "⤓ Export all mine", function () { var a = list(); if (a.length) download(a, "ambient-presets.json"); else msg.textContent = "Nothing saved yet."; });
    var fi = el("input"); fi.type = "file"; fi.accept = ".json,application/json"; fi.hidden = true; box.appendChild(fi);
    button(box, "⤒ Import…", function () { fi.click(); }); fi.onchange = function () { var f = fi.files[0]; if (f) f.text().then(function (t) { importText(t, f.name); fi.value = ""; }); };
    box.appendChild(msg); draw(); window.addEventListener("storage", function (e) { if (e.key === KEY) draw(); });
    w.myPresets = { list: list, save: save, importText: importText, put: function (n, v) { var r = put(n, v); draw(); return r; } };
  }

  // ---- the sentence
  function sentence(w) {
    var el = SynthKit.kit.el, MODES = ["major", "lydian", "pent", "dorian", "aeolian", "minpent", "quartal"];
    function lv(k) { var r = w.energy.rows[k]; return r && w.P.energy > .005 && r.on.checked ? +r.from.value : w.c[k].value; }   // Energy moves the control: the word is where it started
    function near(k, vals) { return function () { var x = lv(k), b = 0; vals.forEach(function (v, i) { if (Math.abs(v - x) < Math.abs(vals[b] - x)) b = i; }); return b; }; }
    function one(words, k, vals) { return { o: words, get: near(k, vals), set: function (i) { w.c[k].set(vals[i]); } }; }
    function pick(words, k, vals) { return { o: words, get: function () { return Math.max(0, vals.indexOf(String(w.c[k].value))); }, set: function (i) { w.c[k].set(vals[i]); } }; }
    var NZ = ["", "Tape hiss", "Rain on a roof", "Wind", "Distant surf", "Rumble"];
    function nz(i) { return w.names.NOISE.filter(function (p) { return p.name === NZ[i]; })[0]; }
    var W = {
      loops: one(["One loop", "Two loops", "Three loops", "Four loops", "Five loops", "Six loops", "Seven loops", "Eight loops", "Nine loops"], "loops", [1, 2, 3, 4, 5, 6, 7, 8, 9]),
      snd: pick(["piano", "electric piano", "flute", "synth bell", "chime tubes", "wooden bars", "metal bars", "Japanese temple bells", "singing bowls", "my own bell", "Korean temple bells", "church bells"], "inst", ["piano", "rhodes", "flute", "bell", "chime", "wbar", "mbar", "jbell", "sbowl", "mybell", "kbell", "cbell"]),
      key: pick(w.names.KEYS.map(function (k) { return k[1]; }), "key", w.names.KEYS.map(function (k) { return k[0]; })),
      mode: pick(["major", "Lydian", "major pentatonic", "Dorian", "minor", "minor pentatonic", "quartal"], "mode", MODES),
      many: one(["hardly a note", "a few notes", "some notes", "many notes", "a crowd of notes"], "density", [.3, .6, .9, 1.6, 2.6]),
      pace: one(["drifting", "wandering", "walking", "hurrying", "racing"], "pace", [1, 1.6, 2.5, 4, 6]),
      apart: one(["all together", "side by side", "far apart"], "spread", [0, .4, 1]),
      drone: one(["no", "a faint", "a steady", "a strong", "a huge"], "drone", [0, .04, .1, .2, .45]),
      noise: { o: ["silence", "tape hiss", "rain", "wind", "distant surf", "a rumble"], get: function () { if (lv("noise") < .02) return 0; var b = 1, bd = 1e9; for (var i = 1; i < 6; i++) { var d = nz(i).eq.reduce(function (s, x, j) { return s + Math.abs(x - w.P.eq[j]); }, 0); if (d < bd) { bd = d; b = i; } } return b; },
        set: function (i) { var p = nz(i); if (!p) { w.c.noise.set(0); return; } w.c.color.set(p.color); w.setEq(p.eq); w.c.swell.set(p.swell); if (p.rate) w.c.rate.set(p.rate); if (lv("noise") < .02) w.c.noise.set(.2); } },
      verb: { o: ["a cupboard", "a room", "a hall", "a cathedral", "a canyon"], get: near("decay", [1, 2, 3.5, 6, 9]), set: function (i) { w.c.decay.set([1, 2, 3.5, 6, 9][i]); w.c.verb.set([.12, .28, .42, .55, .75][i]); } },
      echo: { o: ["never", "once", "now and then", "again and again", "without end"], get: function () { return lv("echo") < .04 ? 0 : 1 + near("fb", [.2, .4, .65, .9])(); }, set: function (i) { w.c.echo.set([0, .25, .25, .4, .5][i]); if (i) w.c.fb.set([.2, .4, .65, .9][i - 1]); } },
      chimes: one(["no", "a few", "many"], "chimes", [0, .25, .75]),
      cym: one(["no", "rare", "frequent"], "cymbals", [0, .2, .7]),
      move: one(["holds still", "breathes", "sways", "swims"], "lfoAmt", [0, .5, 1, 2]),
      mood: one(["calm", "stirring", "busy", "loud", "noise"], "energy", [0, .25, .5, .8, 1])
    };
    var SEQ = ["@loops", "of", "@snd", "in", "@key", "@mode", "play", "@many", ",", "@pace", "@apart", ", over", "@drone", "drone and", "@noise", ", with", "@chimes", "chimes"].concat(window.AMB_SHOW ? ["and", "@cym", "cymbals"] : []).concat([", in", "@verb", "that answers", "@echo", ". Everything", "@move"]).concat(window.AMB_SHOW ? ["and the air is", "@mood"] : []);
    var P = {}, box = el("div", "amb-sen"), B = {}, drag = null; box.setAttribute("role", "group"); box.setAttribute("aria-label", "The generator as a sentence. Drag a word up or down, or use the arrow keys; the full stop applies the changes.");
    w.body.insertBefore(box, w.body.firstChild);
    SEQ.forEach(function (t) {
      if (t[0] !== "@") { if (/^[,.]/.test(t)) box.appendChild(document.createTextNode(t + " ")); else box.appendChild(document.createTextNode(" " + t + " ")); return; }
      var id = t.slice(1), b = el("span", "amb-word"); B[id] = b; b.tabIndex = 0; b.setAttribute("role", "spinbutton"); b.setAttribute("aria-valuemin", 1); b.setAttribute("aria-valuemax", W[id].o.length);
      b.addEventListener("pointerdown", function (e) { e.preventDefault(); b.focus(); b.setPointerCapture(e.pointerId); drag = { id: id, y: e.clientY, i: cur(id) }; });
      b.addEventListener("pointermove", function (e) { if (drag && drag.id === id) set(id, drag.i + Math.round((drag.y - e.clientY) / 24)); });
      ["pointerup", "pointercancel"].forEach(function (n) { b.addEventListener(n, function () { drag = null; }); });
      b.addEventListener("keydown", function (e) { var s = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, Home: -99, End: 99 }[e.key]; if (s) { e.preventDefault(); e.stopPropagation(); set(id, cur(id) + s); } else if (e.key === "Enter") { e.preventDefault(); commit(); } else if (e.key === "Escape") { P = {}; paint(); } });
      var prev = box.lastChild; if (prev && prev.nodeType === 1) box.appendChild(document.createTextNode(" ")); box.appendChild(b);
    });
    var dot = el("button", "amb-dot"); dot.type = "button"; dot.onclick = function () { commit(); }; box.appendChild(dot);
    function cur(id) { return id in P ? P[id] : W[id].get(); }
    function set(id, i) { i = Math.max(0, Math.min(W[id].o.length - 1, i)); if (i === W[id].get()) delete P[id]; else P[id] = i; paint(); }
    function paint() {
      Object.keys(B).forEach(function (id) { var i = cur(id), f = i / (W[id].o.length - 1), b = B[id], t = W[id].o[i]; if (b.textContent !== t) b.textContent = t;
        b.setAttribute("aria-valuenow", i + 1); b.setAttribute("aria-valuetext", t); b.setAttribute("aria-label", id in P ? "waiting for the full stop" : "word");
        var flat = id === "key" || id === "mode" || id === "snd"; b.style.fontVariationSettings = '"wght" ' + (flat ? 500 : Math.round(200 + f * 750)) + ', "wdth" ' + (flat ? 100 : Math.round(60 + f * 80)); b.classList.toggle("amb-wait", id in P); });
      var n = Object.keys(P).length, on = w.isPlaying(); box.style.background = ["#a9cbb0", "#c2d08f", "#e0cf6a", "#eeb054", "#f08a5a"][W.mood.get()];
      dot.classList.toggle("amb-wait", !!n); dot.classList.toggle("amb-play", !on && !n); var l = n ? "Full stop: make the " + n + " changed word" + (n > 1 ? "s" : "") + " happen" : on ? "Full stop: nothing is waiting" : "Full stop: start the sound"; dot.setAttribute("aria-label", l); dot.title = l;
    }
    function commit() {
      var ids = Object.keys(P), on = w.isPlaying(), q = P, was = w.P.cue; P = {}; if (!ids.length) { if (!w.running) w.start(); paint(); return; }
      if (on) w.P.cue = "cued";
      var E = "mood" in q ? W.mood.o && [0, .25, .5, .8, 1][q.mood] : w.c.energy.value;   // Energy's starting points first, then Energy itself
      if (w.c.energy.value > 0) w.c.energy.set(0);
      ids.forEach(function (id) { if (id !== "mood") W[id].set(q[id]); }); w.energy.resetFrom(); if (E > 0) w.c.energy.set(E);
      if (on) { w.go(); w.P.cue = was; } else if (!w.running) w.start();
      paint();
    }
    w.sentence = { words: function () { var o = {}; Object.keys(W).forEach(function (id) { o[id] = W[id].o[cur(id)]; }); return o; }, set: set, commit: commit, pending: function () { return Object.keys(P); }, sync: function (drop) { if (drop) P = {}; paint(); } };
    setInterval(function () { if (!drag && box.clientWidth) paint(); }, 500); setTimeout(paint, 0);
  }
  if (!window.AMB_LOCAL_FONTS) { var f = document.createElement("link"); f.rel = "stylesheet"; f.href = "https://fonts.googleapis.com/css2?family=Roboto+Flex:wdth,wght@25..151,100..1000&display=swap"; document.head.appendChild(f); }
  var s = document.createElement("style");
  s.textContent = ".amb-sen{margin:-.2rem -.4rem .9rem;padding:clamp(1.2rem,4vw,3rem);border-radius:8px;color:#10231a;font-family:'Roboto Flex',sans-serif;font-weight:300;font-size:clamp(1.35rem,3.4vw,2.5rem);line-height:1.5;transition:background 2s}" +
    ".amb-word{display:inline-block;line-height:1.15;border-bottom:3px solid #10231a;cursor:ns-resize;touch-action:none;user-select:none;-webkit-user-select:none;transition:font-variation-settings .3s}.amb-word.amb-wait{border-bottom-style:dotted;border-bottom-color:#b0102f}.amb-word:focus-visible,.amb-dot:focus-visible{outline:3px solid #10231a;outline-offset:3px;border-radius:3px}" +
    ".amb-dot{width:1.1em;height:1.1em;min-width:32px;min-height:32px;padding:0;margin-left:.2em;border:0;border-radius:50%;background:#10231a;vertical-align:-.15em;cursor:pointer;transition:background .3s}.amb-dot.amb-wait{background:#c40f36}.amb-dot.amb-play{background:transparent;border:4px solid #10231a}" +
    ".amb-myl{display:inline-flex;flex-wrap:wrap;gap:.35rem;align-items:center}@media (prefers-reduced-motion:reduce){.amb-sen,.amb-word{transition:none}}";
  document.head.appendChild(s);
})();
