// ambient-notes.js — the Ambient Generator's notes as ABC (ambient-kit.js calls AmbientNotes.attach(w, parts)). Written like the Tonal
// Patterns: no meter, no rhythm, zero-length notes (F0 A0 c0). The drone is a stacked chord ([F,,C,F,]0), then its voices one by one; each
// loop is a set of pitches. Under every notehead stands a bar: that note's level (a DAW's velocity lane, lined up with the notation).
//   Drone bars = w.P.voices[j].lvl (0..1). Loop bars = w.P.loopVel[i][j] (0..1.5). A ring on a bar = an LFO moves that note; the LFO menu on
//   the selected note adds one. Pitches are kept as semitones from the key (they move when the key changes) and read / written with the key
//   signature of Key + Scale. AmbientNotes.read(text, fifths) -> { notes: [midi] } or { error }; .write(midis, fifths) -> ABC note names.
(function () {
  "use strict";
  var AN = window.AmbientNotes = {}, PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, LET = "CDEFGAB", SH = "FCGDAEB", NAMES = { "-7": "Cb", "-6": "Gb", "-5": "Db", "-4": "Ab", "-3": "Eb", "-2": "Bb", "-1": "F", 0: "C", 1: "G", 2: "D", 3: "A", 4: "E", 5: "B", 6: "F#", 7: "C#" };
  AN.fifths = function (key, mode) { var f = { 0: 0, 2: 2, 3: -3, 4: 4, 5: -1, 7: 1, 8: -4, 9: 3, 10: -2 }[key] + ({ lydian: 1, dorian: -2, aeolian: -3, minpent: -3, quartal: -4 }[mode] || 0); return f < -7 ? f + 12 : f; };
  function sig(f) { var s = {}; LET.split("").forEach(function (l) { s[l] = 0; }); for (var i = 0; i < Math.abs(f); i++) s[f > 0 ? SH[i] : SH[6 - i]] = f > 0 ? 1 : -1; return s; }
  AN.read = function (text, f) {
    var s = sig(f), st = {}, out = [], re = /(\^\^|\^|__|_|=)?([A-Ga-g])([,']*)(\d+(?:\/\d+)?|\/+\d*)?|[\[\]\s|:]+|(\d+)|(.)/g, m, t = String(text).split("\n").filter(function (l) { return !/^([A-Za-z]:|%)/.test(l.trim()); }).join(" ");
    while ((m = re.exec(t))) { if (m[6]) return { error: "“" + m[6] + "” is not a note. Notes are C D E … c d e, with ^ sharp, _ flat, = natural, , an octave down and ' an octave up." }; if (!m[2]) continue;
      var L = m[2].toUpperCase(), o = (m[2] === L ? 60 : 72) + 12 * ((m[3].match(/'/g) || []).length - (m[3].match(/,/g) || []).length), id = L + o, a = m[1] ? { "^^": 2, "^": 1, "=": 0, _: -1, __: -2 }[m[1]] : id in st ? st[id] : s[L]; if (m[1]) st[id] = a; out.push(o + PC[L] + a); }
    return { notes: out };
  };
  AN.write = function (ms, f) {
    var s = sig(f), st = {}, touched = {};
    return ms.map(function (m) { var pc = (m % 12 + 12) % 12, best = null;
      LET.split("").forEach(function (l) { if ((PC[l] + s[l] + 12) % 12 === pc) best = [l, s[l]]; });
      if (!best) LET.split("").forEach(function (l) { if (PC[l] === pc) best = [l, 0]; });
      if (!best) LET.split("").forEach(function (l) { var d = f < 0 ? -1 : 1; if ((PC[l] + d + 12) % 12 === pc) best = [l, d]; });
      var o = Math.floor((m - PC[best[0]] - best[1]) / 12) - 5, id = best[0] + o, cur = id in st ? st[id] : s[best[0]], show = cur !== best[1] || touched[best[0]]; if (cur !== best[1]) { st[id] = best[1]; touched[best[0]] = 1; }
      return (show ? { 1: "^", 0: "=", "-1": "_" }[best[1]] : "") + (o > 0 ? best[0].toLowerCase() + "'".repeat(o - 1) : best[0] + ",".repeat(-o)); });
  };
  AN.attach = function (w, parts) {
    var el = SynthKit.kit.el, button = SynthKit.kit.button, box = el("details", "amb-nb amb-nt"), cur = -1, pickd = null, rows = [], NN = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"]; box.open = true;
    box.appendChild(el("summary", "", "Notes: the drone as a chord, a pitch set for each loop, and how loud each note is")); parts.boxes.notes = box; w.body.insertBefore(box, parts.boxes.loops);
    var list = el("div", "amb-nrows"), ed = el("div", "amb-ned"), kb = el("div", "amb-kb"); box.appendChild(list); box.appendChild(ed); box.appendChild(kb);
    function F() { return AN.fifths(w.P.key, w.P.mode); }
    function nm(m) { return NN[(m % 12 + 12) % 12] + (Math.floor(m / 12) - 1); }
    function notesOf(i) { if (i < 0) return w.P.voices.map(function (v) { return w.rootNow() + v.st; }); var a = w.P.loopSet[i]; return a && a.length ? a.map(function (x) { return w.loopRoot() + x; }) : w.scaleNotes(); }
    function own(i) { return i < 0 || !!(w.P.loopSet[i] && w.P.loopSet[i].length); }
    function lvl(i, j) { if (i < 0) return w.P.voices[j].lvl; var a = w.P.loopVel[i]; return a && a[j] != null ? a[j] : 1; }
    function tgt(i, j) { return i < 0 ? "dn" + j : j < 12 && own(i) ? "ln" + i + "_" + j : null; }
    function top(i) { return i < 0 ? 1 : 1.5; }
    function setLvl(i, j, v) { v = Math.max(0, Math.min(top(i), v)); if (i < 0) { w.P.voices[j].lvl = v; w.renderVoices(); var run = w.run(); if (run) run.voices(); } else { if (!own(i)) w.P.loopSet[i] = notesOf(i).map(function (m) { return m - w.loopRoot(); }); var a = notesOf(i).map(function (x, k) { return lvl(i, k); }); a[j] = v; w.P.loopVel[i] = a; } }
    // new pitches: a pitch that was there keeps its level (and its LFOs, if it keeps its place); drone pitches also keep their detune
    function setNotes(i, ms) {
      if (i < 0) { var r = w.rootNow(), bad = ms.filter(function (m) { return m - r < -24 || m - r > 36; }); if (bad.length) return nm(bad[0]) + " is out of the drone's reach in this key (" + nm(r - 24) + " to " + nm(r + 36) + ")."; if (ms.length > 12) return "The drone has at most twelve notes.";
        var old = w.P.voices.slice(); w.P.voices = ms.map(function (m) { var k = old.findIndex(function (v) { return v.st === m - r; }); return k >= 0 ? old.splice(k, 1)[0] : { st: m - r, ct: 0, lvl: .25 }; }); w.renderVoices(); w.voicesChanged(); return ""; }
      if (ms.length > 32) return "A loop has at most 32 notes."; if (ms.some(function (m) { return Math.abs(m - w.loopRoot()) > 48; })) return "That note is too far from the key note (four octaves at most).";
      var om = own(i) ? notesOf(i) : [], ol = om.map(function (x, k) { return lvl(i, k); }); w.setLoopNotes(i, ms.map(function (m) { return m - w.loopRoot(); }), null, ms.map(function (m) { var k = om.indexOf(m), v = k >= 0 ? ol[k] : 1; if (k >= 0) om[k] = null; return v; })); return "";
    }
    function text(i) { var n = AN.write(notesOf(i), F()); return i < 0 ? (n.length ? "[" + n.join("") + "]0" : "") : n.map(function (x) { return x + "0"; }).join(" "); }
    // the ABC that is drawn: the drone on two staves (middle C and up on the treble), stacked and then one by one; a loop on one
    function abc(i) { var ms = notesOf(i), K = "X:1\nL:1/4\nM:none\nK:" + NAMES[F()] + "\n";
      if (i >= 0) { var mean = ms.reduce(function (s, m) { return s + m; }, 0) / (ms.length || 1); return K.replace(/\n$/, mean < 57 ? " clef=bass\n" : " clef=treble\n") + text(i) + "\n"; }
      function staff(up) { var mine = ms.filter(function (m) { return (m >= 60) === up; }).sort(function (a, b) { return a - b; }).filter(function (m, k, a) { return m !== a[k - 1]; }), st = AN.write(mine, F()), all = mine.slice().concat(ms.filter(function (m) { return (m >= 60) === up; })), n = AN.write(all, F()).slice(mine.length), q = 0; return (st.length ? "[" + st.map(function (x) { return x + "0"; }).join("") + "]" : "x0") + " || " + ms.map(function (m) { return (m >= 60) === up ? n[q++] + "0" : "x0"; }).join(" "); }
      return K.replace("K:", "%%score {1 2}\nK:") + "V:1 clef=treble\nV:2 clef=bass\n[V:1] " + staff(true) + " |]\n[V:2] " + staff(false) + " |]\n"; }
    w.notesAbc = function (i) { return { text: text(i), full: abc(i) }; };
    w.setNotesAbc = function (i, t) { var r = AN.read(t, F()); if (r.error) return r.error; if (i < 0 && !r.notes.length) return "The drone needs at least one note: turn its level down to silence it."; var e = r.notes.length || i < 0 ? setNotes(i, r.notes) : (w.setLoopNotes(i, null, null, []), ""); return e; };
    function row(i) {
      var d = el("div", "amb-nrow"), h = el("div", "amb-nh"), st = el("div", "amb-staff"), sc = el("div"), lane = el("div", "amb-vel"), r = { d: d, i: i, sc: sc, lane: lane }; st.appendChild(sc); st.appendChild(lane);
      h.appendChild(r.led = el("i", "amb-led")); var sb = button(h, i < 0 ? "Drone" : "Loop " + (i + 1), function () { select(i); }, "btn-outline-secondary amb-nsel"); r.sb = sb;
      var inp = r.inp = el("input", "amb-abc"); inp.type = "text"; inp.spellcheck = false; inp.autocomplete = "off"; inp.setAttribute("aria-label", (i < 0 ? "Drone chord" : "Loop " + (i + 1) + " pitch set") + " as ABC"); inp.onfocus = function () { select(i, true); }; h.appendChild(inp);
      inp.onchange = function () { var e = w.setNotesAbc(i, inp.value); r.err.textContent = e; if (!e) inp.value = text(i); };
      if (i >= 0) { var o = r.ord = el("select"); [["random", "any order"], ["written", "as written"]].forEach(function (x) { var p = el("option", "", x[1]); p.value = x[0]; o.appendChild(p); }); o.setAttribute("aria-label", "Loop " + (i + 1) + " order of notes"); o.onchange = function () { if (!own(i)) setNotes(i, notesOf(i)); w.setLoopNotes(i, undefined, o.value); }; h.appendChild(o);
        var si = r.si = el("select"); w.names.INSTS.forEach(function (x) { var p = el("option", "", x[1]); p.value = x[0]; si.appendChild(p); }); si.setAttribute("aria-label", "Loop " + (i + 1) + " sound"); si.onchange = function () { w.setLoop(i, si.value); }; h.appendChild(si);
        r.sc0 = button(h, "Use the scale", function () { w.setLoopNotes(i, null, "random", []); }); }
      var cp = button(h, "Copy ABC", function () { navigator.clipboard.writeText(abc(i)).then(function () { cp.textContent = "Copied"; setTimeout(function () { cp.textContent = "Copy ABC"; }, 1200); }, function () { r.err.textContent = "The browser would not copy."; }); });
      d.appendChild(h); r.err = el("div", "amb-nerr"); r.err.setAttribute("role", "alert"); d.appendChild(r.err); d.appendChild(st); list.appendChild(d); return r;
    }
    function drawRow(r) {
      var i = r.i, ms = notesOf(i); r.d.classList.toggle("amb-nsc", !own(i)); r.sb.classList.toggle("sk-on", cur === i); if (document.activeElement !== r.inp) { r.inp.value = text(i); r.err.textContent = ""; }
      if (r.ord) { r.ord.value = w.P.loopOrd[i] === "written" && own(i) ? "written" : "random"; r.si.value = w.P.loopInst[i] || "same"; r.sc0.disabled = !own(i); }
      var z = window.ABC_ZOOM || 1, W = Math.round((90 + (ms.length + (i < 0 ? 2 : 0)) * 30)), key = abc(i) + z; r.bars = [];
      if (r.key !== key) { r.key = key; ABCJS.renderAbc(r.sc, abc(i), { staffwidth: W, scale: .9 * z, add_classes: true, paddingtop: 2, paddingbottom: 0, paddingleft: 4, paddingright: 4 }); }
      // x of each note, left to right: every note column, rests (x0) included, so take the union of both staves
      r.lane.innerHTML = ""; var svg = r.sc.querySelector("svg"); if (!own(i) && cur !== i) { r.key = null; return; } if (!svg || !svg.clientWidth) { r.dirty = true; return; } r.dirty = false;
      var b0 = r.sc.getBoundingClientRect().left, xs = [].map.call(r.sc.querySelectorAll(".abcjs-note"), function (n) { var h = n.querySelector(".abcjs-notehead") || n, b = h.getBoundingClientRect(); return { x: b.left + b.width / 2 - b0, w: b.width }; }).filter(function (x) { return x.w > 0; }).sort(function (a, b) { return a.x - b.x; }), col = [];
      var lastBar = i < 0 ? Math.min.apply(null, [].map.call(r.sc.querySelectorAll(".abcjs-bar"), function (n) { return n.getBoundingClientRect().left - b0; })) : -1; xs.forEach(function (x) { if (x.x > lastBar && (!col.length || x.x - col[col.length - 1] > 6)) col.push(x.x); });
      r.cols = col; r.lane.style.width = svg.getBoundingClientRect().width + "px";
      ms.forEach(function (m, j) { if (col[j] == null) return; var b = el("div", "amb-bar"), f = el("i"), t = tgt(i, j), v = i < 0 ? w.P.voices[j] : null, label = nm(m) + (v && v.ct ? (v.ct > 0 ? " +" : " ") + v.ct + "¢" : ""); b.appendChild(f); b.style.left = col[j] - 8 + "px"; b.tabIndex = 0; b.setAttribute("role", "slider"); b.setAttribute("aria-orientation", "vertical"); b.setAttribute("aria-valuemin", 0); b.setAttribute("aria-valuemax", top(i) * 100); b.setAttribute("aria-label", (i < 0 ? "Drone " : "Loop " + (i + 1) + " ") + label + " level");
        function paint() { var x = lvl(i, j); f.style.height = x / top(i) * 100 + "%"; b.title = label + ": " + Math.round(x * 100) + "%"; b.setAttribute("aria-valuenow", Math.round(x * 100)); b.classList.toggle("amb-lfo-on", w.P.routes.some(function (q) { return q.k === t; })); }
        function to(e) { var q = b.getBoundingClientRect(), x = (q.bottom - e.clientY) / q.height; setLvl(i, j, x * top(i)); paint(); tell(); }
        b.onpointerdown = function (e) { e.preventDefault(); select(i, true); pickd = [i, j]; b.focus(); b.setPointerCapture(e.pointerId); to(e); }; b.onpointermove = function (e) { if (b.hasPointerCapture(e.pointerId)) to(e); }; b.onpointerup = function () { drawEd(); done(); }; b.onfocus = function () { pickd = [i, j]; drawEd(); };
        b.onkeydown = function (e) { var s = { ArrowUp: .02, ArrowRight: .02, ArrowDown: -.02, ArrowLeft: -.02, PageUp: .1, PageDown: -.1, Home: -9, End: 9 }[e.key]; if (!s) return; e.preventDefault(); e.stopPropagation(); setLvl(i, j, lvl(i, j) + s); paint(); tell(); done(); };
        paint(); r.lane.appendChild(b); r.bars.push({ f: f, b: b, t: t, j: j, paint: paint }); });
    }
    function done() { var f = document.activeElement; if (w.run()) w.run().repitch(); w.relabel(); rows.forEach(function (r) { if (r.ord) { r.sc0.disabled = !own(r.i); r.d.classList.toggle("amb-nsc", !own(r.i)); } }); if (f && f.focus) f.focus(); }
    var say = null; function tell() { if (say && pickd) say.textContent = Math.round(lvl(pickd[0], pickd[1]) * 100) + "%"; }
    // the selected note: its level, and the LFOs on it
    function drawEd() {
      ed.innerHTML = ""; say = null; var i = pickd && pickd[0], j = pickd && pickd[1], ms = pickd && (i < 0 || i < w.P.loops) ? notesOf(i) : null; if (!ms || ms[j] == null) { ed.appendChild(el("span", "amb-cue-n", "Drag a bar to set that note's level. Choose a note to put an LFO on it.")); return; }
      ed.appendChild(el("strong", "", (i < 0 ? "Drone " : "Loop " + (i + 1) + ", ") + nm(ms[j]))); say = el("span", "amb-nlv"); ed.appendChild(say); tell();
      var kinds = i < 0 ? [["dn" + j, "level"], ["dc" + j, "pitch"], ["dp" + j, "pan"], ["df" + j, "filter"]] : [[tgt(i, j), "this note's level"], ["pc" + (ms[j] % 12 + 12) % 12, "every " + NN[(ms[j] % 12 + 12) % 12] + " in the loops"]].filter(function (x) { return x[0]; });
      var a = el("select"), k = el("select"), d = el("input"); for (var l = 0; l < 8; l++) { var o = el("option", "", "LFO " + (l + 1)); o.value = l; a.appendChild(o); } kinds.forEach(function (x) { var o = el("option", "", x[1]); o.value = x[0]; k.appendChild(o); });
      a.setAttribute("aria-label", "LFO"); k.setAttribute("aria-label", "What it moves"); d.type = "number"; d.min = -300; d.max = 300; d.step = 5; d.className = "amb-time"; d.setAttribute("aria-label", "Amount, percent");
      function cur_() { var r = w.P.routes.filter(function (x) { return x.l === +a.value && x.k === k.value; })[0]; d.value = r ? Math.round(r.d * 100) : 0; } a.onchange = k.onchange = cur_; d.oninput = function () { w.setRoute(+a.value, k.value, d.value / 100); rows.forEach(function (r) { r.bars && r.bars.forEach(function (b) { b.paint(); }); }); };
      var on = w.P.routes.filter(function (r) { return kinds.some(function (x) { return x[0] === r.k; }); })[0]; if (on) { a.value = on.l; k.value = on.k; } cur_(); [a, el("span", "", "moves"), k, el("span", "", "by"), d, el("span", "", "%")].forEach(function (x) { ed.appendChild(x); });
    }
    // the piano: adds or takes away a note of the selected row
    var LO = 24, HI = 96; for (var m0 = LO; m0 <= HI; m0++) (function (m) { var b = el("button", "amb-k" + (/1|3|6|8|10/.test(m % 12) && [1, 3, 6, 8, 10].indexOf(m % 12) >= 0 ? " amb-kb-b" : "")); b.type = "button"; b.setAttribute("data-m", m); b.setAttribute("aria-label", nm(m)); if (m % 12 === 0) b.textContent = nm(m); kb.appendChild(b);
      b.onclick = function () { var ms = cur >= 0 && !own(cur) ? [] : notesOf(cur), k = ms.indexOf(m), n = k >= 0 ? ms.filter(function (x) { return x !== m; }) : cur < 0 || w.P.loopOrd[cur] !== "written" ? ms.concat([m]).sort(function (a, c) { return a - c; }) : ms.concat([m]), r = rows.filter(function (x) { return x.i === cur; })[0];
        if (cur < 0 && !n.length) { r.err.textContent = "The drone needs at least one note."; return; } var e = n.length ? setNotes(cur, n) : (w.setLoopNotes(cur, null, null, []), ""); r.err.textContent = e; }; })(m0);
    function keys() { var ms = cur < w.P.loops ? notesOf(cur) : [], o = own(cur); kb.querySelectorAll("button").forEach(function (b) { var on = ms.indexOf(+b.getAttribute("data-m")) >= 0; b.classList.toggle("amb-kon", on && o); b.classList.toggle("amb-ksc", on && !o); b.setAttribute("aria-pressed", on); }); kb.setAttribute("aria-label", "Notes of " + (cur < 0 ? "the drone" : "loop " + (cur + 1))); } kb.setAttribute("role", "group");
    function select(i, soft) { cur = i; rows.forEach(function (r) { r.sb.classList.toggle("sk-on", r.i === i); r.d.classList.toggle("amb-ncur", r.i === i); }); keys(); rows.forEach(function (r) { if (r.i === i && !r.key) drawRow(r); }); if (!soft) drawEd(); }
    function draw() { if (!window.ABCJS) return; var n = w.P.loops; if (cur >= n) cur = -1; while (rows.length > n + 1) { list.removeChild(rows.pop().d); } while (rows.length < n + 1) rows.push(row(rows.length - 1)); rows.forEach(drawRow); select(cur); }
    var dT = 0; w.drawNotes = function () { clearTimeout(dT); dT = setTimeout(function () { if (!list.querySelector(".amb-bar:active")) draw(); }, 60); };
    var rl = w.renderLoops; w.renderLoops = function () { rl(); w.drawNotes(); }; box.addEventListener("toggle", w.drawNotes); window.addEventListener("resize", w.drawNotes); w.c.key.el.addEventListener("change", w.drawNotes);
    // while it plays: the light of each loop, the bar of the note just struck, and the bars the LFOs move
    (function live() { setTimeout(live, 70); var run = w.run(); if (!box.clientWidth || !box.open) return; if (rows.some(function (r) { return r.dirty; })) draw();
      rows.forEach(function (r) { var on = -1, lit = false; if (run) { if (r.i < 0) lit = w.P.drone > .01; else { var L = run.loopsNow()[r.i]; if (L) L.ev.forEach(function (e) { var dt = e.lit == null ? -1 : run.ctx.currentTime - e.lit; if (dt >= 0 && dt < .9) { lit = true; on = e.litQ; } }); } } r.led.classList.toggle("amb-lit", lit);
        (r.bars || []).forEach(function (b) { b.b.classList.toggle("amb-hit", b.j === on); if (b.b.classList.contains("amb-lfo-on") && run) b.f.style.height = Math.max(0, Math.min(1, w.modValue(b.t) / top(r.i))) * 100 + "%"; }); }); })();
    drawEd();
  };
  var s = document.createElement("style");
  s.textContent = ".amb-nrow{border-top:1px solid var(--site-border);padding:.3rem 0}.amb-nh{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center}.amb-nh .amb-abc{flex:1 1 14rem;min-width:8rem;font-family:var(--font-mono);font-size:.85rem;border:1px solid var(--site-border);border-radius:3px;background:var(--site-surface);color:var(--site-ink);padding:.1rem .4rem}.amb-nsel{min-width:4.4rem}.amb-ncur{box-shadow:inset 3px 0 var(--site-accent);padding-left:8px}" +
    ".amb-led{width:9px;height:9px;border-radius:50%;background:color-mix(in srgb,var(--site-ink) 20%,transparent)}.amb-led.amb-lit{background:#e8452c;box-shadow:0 0 7px #e8452c}.amb-nerr{color:#c0392b;font-size:.82rem}.amb-nerr:empty{display:none}" +
    ".amb-staff{background:#faf6ea;color:#111;border-radius:4px;overflow-x:auto;margin:.25rem 0;max-width:100%}.amb-staff svg{display:block;color:#111}.amb-nsc .amb-staff{opacity:.8}.amb-nsc:not(.amb-ncur) .amb-staff{display:none}.amb-vel{position:relative;height:52px;min-width:100%;border-top:1px solid #d8d0b8;background:repeating-linear-gradient(#0000 0 16px,#00000012 16px 17px)}" +
    ".amb-bar{position:absolute;bottom:2px;top:3px;width:16px;cursor:ns-resize;touch-action:none;background:#0000000d;border-radius:2px;display:flex;align-items:flex-end}.amb-bar i{display:block;width:100%;background:#2f8f86;border-radius:2px 2px 0 0;border-top:2px solid #14534d}.amb-bar.amb-hit i{background:#e8452c}.amb-bar.amb-lfo-on{outline:2px solid #b06a00}.amb-bar:focus-visible{outline:3px solid #14534d}" +
    ".amb-ned{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;min-height:2.2rem;font-size:.85rem}.amb-nlv{font-family:var(--font-mono)}.amb-kb{display:flex;height:74px;overflow-x:auto;touch-action:pan-x;margin-top:.2rem}.amb-k{flex:1 0 17px;min-width:17px;border:1px solid #999;background:#fff;color:#666;border-radius:0 0 3px 3px;padding:0 0 2px;font-size:.6rem;display:flex;align-items:flex-end;justify-content:center}.amb-k.amb-kb-b{background:#222;height:60%;flex:0 0 13px;min-width:13px;margin:0 -6.5px;z-index:1}.amb-k.amb-ksc{background:#cfe6e2}.amb-k.amb-kb-b.amb-ksc{background:#56706c}.amb-k.amb-kon{background:#2f9f94!important}.amb-k:focus-visible{outline:2px solid #e8452c;z-index:2}";
  document.head.appendChild(s);
})();
