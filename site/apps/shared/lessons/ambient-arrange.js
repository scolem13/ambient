// ambient-arrange.js — the Program drawn as a DAW arrangement (global AmbientArrange; ambient-program.js calls AmbientArrange.attach(w)).
// Borrowed from the site's MiniDaw (apps/shared/daw/mini-daw.js): a transport row, a ruler you click to move the playhead and drag to loop,
// regions placed where you drop them, automation in its own lane under the track, undo, and the same keys.
// One row (track) per section of the sound (AmbientProgram.SCOPES: key, drone, loops, cell, noise, space ...), the "All" lane (whole presets) on top.
// Each step of a lane is a region: a slope for the move into it (trans), then a block for the hold. It edits the program in place
// (w.program.live / changed), so the List and Tracks views never disagree, and editing does not stop a running program.
//
//   Placing: the Program plays a lane's steps one after another, so a region "dropped at 1:30" is made by lengthening the hold before it (the
//     gap holds the region before) and setting its own hold so the next region stays where it was (moveTo). The first region of a lane always
//     starts at 0:00. Dragging a region's right edge or slope changes its hold / move time, and the regions after it ripple.
//   Transport: ▶ plays the program from the playhead (w.program.runAt), ■ stops it and fades the sound out, ⏮ back to 0:00, ⟲ loops the
//     stretch marked on the ruler (drag across the ruler; when the playhead reaches its end the program starts again at its start),
//     the position box (click or G: type 1:30 or 90, Enter). Step = how far keys move and what drags snap to (1 s, 5 s, 15 s, 1 min).
//   Ruler: click = the playhead there (while playing, it plays on from there); drag = mark a loop.
//   Regions: click = select (the inspector below: preset, move, hold); double-click = go there now; drag the body = place it; drag the right
//     edge = hold; drag the slope's left edge = move time.
//   Keys (when the Tracks view has focus; as in MiniDaw): Space play / stop, Home back to 0:00, ← → (h l) the playhead by a step (Shift: 5
//     steps), ↑ ↓ (k j) the track, [ ] the previous / next region of the track, Alt+← → (Alt+h l) move the selected region by a step,
//     - = its hold by a step (Shift: its move time), Cmd/Ctrl+D duplicate, Delete delete, Enter go there, G the position box, O loop on / off,
//     , . loop start / end at the playhead, Esc deselect, Cmd/Ctrl+Z undo, Shift+Cmd/Ctrl+Z (or Ctrl+Y) redo.
//   Undo: every change to the program (from either view, the mixer and the automation too) is one step, up to 100.
//   A section with no lane of its own follows the whole presets: its row shows those regions faded. A lane that loops and is shorter than the
//     longest is drawn again, faded, to the end of the view.
//   Mixer (rows that make sound: drone, loops, cell, noise, struck bell, chimes, cymbals, long piece): M = mute, S = solo, a volume slider, and A = show
//     the volume automation lane under the track (click it to add a point, drag one, double-click one to remove it). As in MiniDaw the points
//     ARE the level (0-100%) once there are any: the slider locks and reads "(A)". They act on the section's own mixing point (run.nodes()
//     hubs), after its settings, so presets are not changed. Automation follows the playhead (the program's clock when playing). Kept in
//     the program as mix: { scope: { vol, mute, solo, autoOn (lane shown), auto: [[seconds, 0..1]] } }.
//   ⤓ on a row saves that section's settings now as a preset of it (All: one of Mine).
//   Cell board in the program (off by default; AmbientProgram.boardOn): a Cell board track whose regions are board scenes (which cells are
//     on: ⤓ saves the cells on now as one, + adds one). Entering a region starts its cells and stops the rest, which finish their phrase.
//   Bounce to lanes: every section shown that has no lane of its own gets one, holding the sound as it is now: its settings are saved as a
//     preset of that section (one name for all of them) and become the lane's first region. One undo step.
//   Cue: with "Cue changes" on, a control moved while it plays shows its new value but is not heard; rows with changes waiting get a dot,
//     Go glides them in over the Transition time, Cancel puts them back (the generator's own Changes = Cued, ambient-kit.js).
(function () {
  "use strict";
  var AA = window.AmbientArrange = {}, HUB = { drone: "Drone", loops: "Loops", cell: "Cell", noise: "Noise", bell: "Bell", chimes: "Chimes", cymbals: "Cym", jump: "Jump" };
  AA.HUB = HUB;
  AA.cleanMix = function (m) { var o = {}; m = m && typeof m === "object" ? m : {}; Object.keys(HUB).forEach(function (sc) { var x = m[sc]; if (!x || typeof x !== "object") return; var v = +x.vol;
    o[sc] = { vol: isFinite(v) ? Math.max(0, Math.min(1.5, v)) : 1, mute: !!x.mute, solo: !!x.solo, autoOn: !!x.autoOn, auto: (Array.isArray(x.auto) ? x.auto : []).filter(function (p) { return Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]); }).slice(0, 400).map(function (p) { return [Math.max(0, Math.min(86400, +p[0])), Math.max(0, Math.min(1, +p[1]))]; }).sort(function (a, b) { return a[0] - b[0]; }) }; }); return o; };
  // the automation's value at t seconds (straight lines between points, flat before the first and after the last)
  AA.autoAt = function (pts, t) { if (!pts.length) return 1; if (t <= pts[0][0]) return pts[0][1]; for (var i = 1; i < pts.length; i++) if (t <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return b[0] === a[0] ? b[1] : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return pts[pts.length - 1][1]; };
  function dur(s) { return s.trans + Math.max(1, s.hold); }
  AA.starts = function (l) { var o = [], b = 0; l.steps.forEach(function (s) { o.push(b); b += dur(s); }); return o; };
  // put step i of lane l so its move begins at X seconds, keeping the other regions where they are where it can (see the header)
  AA.moveTo = function (l, i, X) {
    var S = l.steps; if (S.length < 2 && i === 0) return 0; var s = S[i], st0 = AA.starts(l);
    if (i > 0) S[i - 1].hold = Math.max(1, S[i - 1].hold) + dur(s); S.splice(i, 1);
    var st = AA.starts(l), k = -1; for (var j = 0; j < S.length; j++) if (st[j] <= X) k = j;
    if (k < 0 || X <= 0) { S.unshift(s); return 0; }
    var a = S[k], end = st[k] + dur(a); X = Math.max(X, st[k] + a.trans + 1); a.hold = Math.max(1, X - st[k] - a.trans);
    if (k < S.length - 1) s.hold = Math.max(1, end - X - s.trans); S.splice(k + 1, 0, s); void st0; return k + 1;
  };
  AA.attach = function (w) {
    var G = w.program; if (!G || !G.box) return; var AP = window.AmbientProgram, K = SynthKit.kit, el = K.el, button = K.button, fmt = AP.fmtTime;
    var LS = function (k, d) { var v = localStorage.getItem(k); return v == null ? d : v; };
    var view = LS("amb-prog-view", "tracks"), zoom = +LS("amb-prog-zoom", 0) || 0, step = +LS("amb-prog-step", 5) || 5, sel = null, selRow = "all", P = null, rows = [], drag = null;
    var loop = (function () { try { var x = JSON.parse(LS("amb-prog-loop", "null")); return x && isFinite(x.a) && isFinite(x.b) ? x : { on: false, a: 0, b: 60 }; } catch (e) { return { on: false, a: 0, b: 60 }; } })();
    var cursor = 0, clock = { t: 0, last: 0, on: false, id: null }, undo = [], redo = [], last = null, restoring = false;
    var wrap = el("div", "amb-arr"), tools = el("div", "amb-cue"), trans = el("div", "amb-cue amb-arr-tp"), grid = el("div", "amb-arr-g"), insp = el("div", "amb-arr-i"), note = el("span", "amb-cue-n", "");
    note.setAttribute("aria-live", "polite"); wrap.appendChild(tools); wrap.appendChild(trans); wrap.appendChild(grid); wrap.appendChild(insp);
    grid.tabIndex = 0; grid.setAttribute("aria-label", "Tracks: Space plays, arrows move the playhead, [ ] pick regions; Alt+arrows move one");
    G.bar.parentNode.insertBefore(wrap, G.bar.nextSibling);
    // ---- the top row: view, sections, cue
    var vb = el("span", "btn-group btn-group-sm"); vb.setAttribute("role", "group"); vb.setAttribute("aria-label", "Program view"); tools.appendChild(vb);
    var bT = button(vb, "Tracks", function () { setView("tracks"); }), bL = button(vb, "List", function () { setView("list"); });
    var allB = el("label", "amb-sl"), allC = el("input"); allC.type = "checkbox"; allC.checked = LS("amb-prog-every", "0") === "1"; allB.appendChild(allC); allB.appendChild(document.createTextNode(" Every section")); tools.appendChild(allB);
    var bdL = el("label", "amb-sl"), bdC = el("input"); bdC.type = "checkbox"; bdC.checked = AP.boardOn(); bdL.appendChild(bdC); bdL.appendChild(document.createTextNode(" Cell board in the program")); tools.appendChild(bdL);
    bdL.title = "On: a Cell board track whose regions are rows the board performs in order, or board scenes (which cells are on); ⤓ on it saves the cells on now as a scene. Off: the board is left alone.";
    bdC.onchange = function () { AP.setBoard(bdC.checked); note.textContent = bdC.checked ? "The Cell board track: + adds rows to perform in order, or a scene; ⤓ saves the cells on now as a scene." : "The board is left out of the program."; draw(); };
    allC.onchange = function () { localStorage.setItem("amb-prog-every", allC.checked ? "1" : "0"); draw(); };
    var bnB = button(tools, "⤓ Bounce to lanes", function () { bounce(); }); bnB.title = "Every section with no lane of its own gets one, holding its settings as they are now";
    var cueS = el("span", "amb-arr-cue"), cueL = el("label", "amb-sl"), cueC = el("input"); cueC.type = "checkbox"; cueC.setAttribute("aria-describedby", "amb-arr-cue-n"); cueL.appendChild(cueC); cueL.appendChild(document.createTextNode(" Cue changes")); cueS.appendChild(cueL);
    cueL.title = "On: moving a control while it plays is not heard until Go"; cueC.onchange = function () { w.c.cue.set(cueC.checked ? "cued" : "now"); };
    var goB = button(cueS, "Go", function () { w.go(); }, "btn-primary"), cnB = button(cueS, "Cancel", function () { w.cancelCue(); }), cueN = el("span", "amb-cue-n", ""); cueN.id = "amb-arr-cue-n"; cueS.appendChild(cueN); tools.appendChild(cueS);
    // ---- the transport row (MiniDaw's)
    var playB = button(trans, "▶", function () { playStop(); }, "btn-primary amb-arr-play"); playB.setAttribute("aria-label", "Play from the playhead (Space)");
    var homeB = button(trans, "⏮", function () { home(); }); homeB.setAttribute("aria-label", "Back to the start (Home)"); homeB.title = "Back to the start (Home)";
    var loopB = button(trans, "⟲ Loop", function () { setLoop(!loop.on); }); loopB.title = "Loop the stretch marked on the ruler (O); drag across the ruler to mark it";
    var pos = el("input", "amb-time amb-arr-pos"); pos.setAttribute("aria-label", "Position (G): minutes:seconds"); pos.title = "Type 1:30 or 90 and press Enter (G)"; trans.appendChild(pos);
    pos.onkeydown = function (e) { if (e.key === "Enter") { var v = AP.parseTime(pos.value); if (v != null) { setCursor(v, true); grid.focus(); } e.preventDefault(); } else if (e.key === "Escape") { pos.value = fmt(cursor); grid.focus(); } e.stopPropagation(); };
    var stL = el("label", "amb-sl"), stS = el("select"); stS.setAttribute("aria-label", "Step"); [[1, "1 s"], [5, "5 s"], [15, "15 s"], [60, "1 min"]].forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; stS.appendChild(x); }); stS.value = step;
    stS.onchange = function () { step = +stS.value; localStorage.setItem("amb-prog-step", step); }; stL.appendChild(document.createTextNode("Step ")); stL.appendChild(stS); trans.appendChild(stL);
    var zg = el("span", "btn-group btn-group-sm"); zg.setAttribute("role", "group"); zg.setAttribute("aria-label", "Zoom"); trans.appendChild(zg);
    var zo = button(zg, "−", function () { setZoom(zoom - 15); }), zf = button(zg, "Fit", function () { setZoom(0); }), zi = button(zg, "+", function () { setZoom(zoom + 15); }); zo.setAttribute("aria-label", "Zoom out"); zi.setAttribute("aria-label", "Zoom in");
    var ug = el("span", "btn-group btn-group-sm"); trans.appendChild(ug); var unB = button(ug, "↶", function () { doUndo(); }), reB = button(ug, "↷", function () { doRedo(); }); unB.setAttribute("aria-label", "Undo (Cmd/Ctrl+Z)"); reB.setAttribute("aria-label", "Redo (Shift+Cmd/Ctrl+Z)"); unB.title = unB.getAttribute("aria-label"); reB.title = reB.getAttribute("aria-label");
    trans.appendChild(note);
    function setZoom(z) { zoom = Math.max(0, Math.min(100, z)); localStorage.setItem("amb-prog-zoom", zoom); draw(); }
    function setView(v) { view = v; localStorage.setItem("amb-prog-view", v); show(); }
    function show() { var t = view === "tracks"; grid.hidden = insp.hidden = trans.hidden = allB.hidden = !t; G.list.hidden = t; G.bar.hidden = t; bT.classList.toggle("sk-on", t); bL.classList.toggle("sk-on", !t); bT.setAttribute("aria-pressed", t); bL.setAttribute("aria-pressed", !t); if (t) draw(); }

    var HIDE = /^(energy|cymbals)$/, BUSY = { key: 1, drone: 1, loops: 1, noise: 1, space: 1 };
    function scopes() { return [["all", "All"]].concat(AP.SCOPES.filter(function (s) { return (window.AMB_SHOW || !HIDE.test(s[0])) && (s[0] !== "board" || AP.boardOn()); })); }
    function lane(sc) { return P.lanes.filter(function (l) { return l.scope === sc; })[0]; }
    function commit(msg) { G.changed(); if (msg) note.textContent = msg; }   // saves, redraws both views; onchange below keeps the undo steps
    function snap(x) { return Math.max(0, Math.round(x / step) * step); }
    function mix(sc) { P = P || G.live(); P.mix = P.mix || {}; return P.mix[sc] || (P.mix[sc] = { vol: 1, mute: false, solo: false, autoOn: false, auto: [] }); }
    function tog(h, txt, lab, on, f, cls) { var b = button(h, txt, f); b.className = "amb-arr-t " + (cls || ""); b.setAttribute("aria-pressed", !!on); b.classList.toggle("sk-on", !!on); b.setAttribute("aria-label", lab); b.title = lab; return b; }
    var lastSpan = 120, sent = {}, cuedSc = "", lastRun = null, r_pxs = 1, NS = "http://www.w3.org/2000/svg";

    // ---- undo: a snapshot of the program after every change; restoring writes it back into the live program
    function snapJ() { var p = G.live(); return JSON.stringify({ lanes: p.lanes, mix: p.mix || {}, slide: p.slide, name: p.name }); }
    function changed() { var j = snapJ(); if (!restoring && last != null && j !== last) { undo.push(last); if (undo.length > 100) undo.shift(); redo = []; } last = j; unB.disabled = !undo.length; reB.disabled = !redo.length; }
    function restore(j) { var x = JSON.parse(j), p = G.live(); restoring = true;
      p.lanes.length = 0; x.lanes.forEach(function (l) { p.lanes.push(l); }); p.mix = x.mix; p.slide = x.slide; p.name = x.name; sel = null; G.changed(); restoring = false; last = j; unB.disabled = !undo.length; reB.disabled = !redo.length; draw(); }
    function doUndo() { if (!undo.length) return; redo.push(snapJ()); restore(undo.pop()); note.textContent = "Undone."; }
    function doRedo() { if (!redo.length) return; undo.push(snapJ()); restore(redo.pop()); note.textContent = "Redone."; }

    // ---- playhead, transport, loop
    function running() { return !!G.state(); }
    function now() { return running() ? clock.t : cursor; }
    function setCursor(t, play) { cursor = Math.max(0, t); pos.value = fmt(cursor); if (play && running()) G.runAt(cursor); paint(); apply(); }
    function playStop() { if (running()) { cursor = clock.t; G.stop(false); if (w.run() && w.run().windDown) w.run().windDown("fade", 1.5); else if (w.hardStop) w.hardStop(); note.textContent = "Stopped at " + fmt(cursor) + "."; }
      else { if (!G.live().lanes.some(function (l) { return l.steps.length; })) { note.textContent = "Add a region first: the + on a track."; return; } G.runAt(cursor); note.textContent = ""; } paint(); }
    function home() { setCursor(0, true); }
    function setLoop(on) { loop.on = on; if (on && !(loop.b > loop.a + 1)) { loop.a = snap(cursor); loop.b = loop.a + 60; } localStorage.setItem("amb-prog-loop", JSON.stringify(loop)); draw(); }

    function draw() {
      bdC.checked = AP.boardOn(); if (view !== "tracks" || drag) return; P = G.live(); var keepX = grid.scrollLeft; grid.innerHTML = ""; rows = [];
      var all = lane("all"), lens = P.lanes.filter(function (l) { return l.steps.length; }).map(G.total), span = Math.max(120, Math.max.apply(null, lens.concat([0])));
      lastSpan = span; var W = Math.max(300, grid.clientWidth - 210), pxs = W / span * Math.pow(8, zoom / 100), total = span * pxs; r_pxs = pxs;
      // ruler: ticks, the loop band; click = playhead, drag = loop
      var ruler = el("div", "amb-arr-r"); ruler.style.width = total + "px"; var tick = [5, 10, 15, 30, 60, 120, 300, 600, 1800].filter(function (t) { return t * pxs >= 56; })[0] || 3600;
      for (var t = 0; t <= span; t += tick) { var m = el("span", "", fmt(t).replace(/\.0$/, "")); m.style.left = t * pxs + "px"; ruler.appendChild(m); }
      var band = el("i", "amb-arr-loop" + (loop.on ? " amb-on" : "")); band.style.left = loop.a * pxs + "px"; band.style.width = Math.max(2, (loop.b - loop.a) * pxs) + "px"; band.title = "Loop " + fmt(loop.a) + " – " + fmt(loop.b); ruler.appendChild(band);
      ruler.title = "Click: the playhead here. Drag: mark a stretch to loop.";
      ruler.addEventListener("pointerdown", function (e) { if (e.button) return; var b = ruler.getBoundingClientRect(), x0 = e.clientX, t0 = Math.max(0, (x0 - b.left) / pxs), moved = false; try { ruler.setPointerCapture(e.pointerId); } catch (x) {} drag = { kind: "ruler" };
        ruler.onpointermove = function (ev) { if (Math.abs(ev.clientX - x0) > 4) moved = true; if (!moved) return; var t1 = Math.max(0, (ev.clientX - b.left) / pxs), a = snap(Math.min(t0, t1)), z = snap(Math.max(t0, t1)); if (z <= a) z = a + step; loop.a = a; loop.b = z; band.style.left = a * pxs + "px"; band.style.width = (z - a) * pxs + "px"; band.classList.add("amb-on"); note.textContent = "Loop " + fmt(a) + " – " + fmt(z); };
        ruler.onpointerup = function () { ruler.onpointermove = ruler.onpointerup = null; drag = null; if (moved) setLoop(true); else setCursor(snap(t0), true); grid.focus(); }; });
      var hr = el("div", "amb-arr-row amb-arr-hr"); hr.appendChild(el("div", "amb-arr-h", "")); var rv = el("div", "amb-arr-lane"); rv.appendChild(ruler); hr.appendChild(rv); grid.appendChild(hr);
      var own = {}; P.lanes.forEach(function (l) { if (l.scope !== "all" && l.steps.length) own[l.scope] = 1; });
      scopes().forEach(function (s) {
        var sc = s[0], l = lane(sc), has = l && l.steps.length; if (!allC.checked && sc !== "all" && sc !== "board" && !has && !BUSY[sc]) return;
        var row = el("div", "amb-arr-row" + (selRow === sc ? " amb-arr-cur" : "")), h = el("div", "amb-arr-h"), ln = el("div", "amb-arr-lane"), r = { sc: sc, l: l, regs: [], ph: el("i", "amb-ph"), ln: ln, row: row };
        row.setAttribute("role", "group"); row.setAttribute("aria-label", s[1]); rows.push(r);
        var top = el("div", "amb-arr-ht"); h.appendChild(top); top.appendChild(el("strong", "", s[1]));
        r.dot = el("i", "amb-arr-dot"); r.dot.title = "Changes cued here"; top.appendChild(r.dot);
        if (has) { var es = el("select"); es.setAttribute("aria-label", s[1] + ": at the end"); [["loop", "loops"], ["stay", "stays"]].concat(sc === "all" ? [["stop", "stops"]] : []).forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; es.appendChild(x); }); es.value = l.end; es.onchange = function () { l.end = es.value; commit(); }; top.appendChild(es); }
        else if (sc !== "all" && sc !== "board" && all && all.steps.length) { h.title = s[1] + " has no lane of its own: it follows the whole presets (faded). + gives it one."; h.classList.add("amb-arr-hf"); }
        var add = el("select", "amb-arr-add"); add.setAttribute("aria-label", "Add a region to " + s[1]); w.presetOptions(add, sc, "+"); add.title = "Add a region to " + s[1] + " at the playhead (or the end)";
        add.onchange = function () { if (!add.value) return; var L = lane(sc); if (!L) { L = { scope: sc, end: "loop", steps: [] }; P.lanes.push(L); } var z = L.steps[L.steps.length - 1]; L.steps.push({ p: add.value, trans: z ? z.trans : 20, hold: z ? z.hold : 60 });
          var i = L.steps.length - 1, endT = AA.starts(L)[i]; if (i > 0 && cursor > 0 && cursor < endT) i = AA.moveTo(L, i, cursor); sel = { sc: sc, i: i }; selRow = sc; commit("Added " + add.value.slice(2) + " to " + s[1] + "."); };
        top.appendChild(add);
        var sv = button(top, "⤓", function () { AmbientAsk.name(sv, { label: "Save " + (sc === "all" ? "the whole sound" : s[1]) + " as it is now as:", value: (sc === "all" ? "Scene " : s[1] + " ") + (new Date().toTimeString().slice(0, 5)),
          exists: function (n) { return (sc === "all" ? w.myPresets.list() : w.subList(sc)).some(function (p) { return p.name === n; }); },
          ok: function (n) { if (sc === "all" ? w.myPresets.put(n, w.settings()) : w.saveSub(sc, n)) { note.textContent = "Saved “" + n + "”: it is in the + menu of " + s[1] + "."; draw(); } else note.textContent = "This browser would not keep it."; } }); });
        sv.className = "amb-arr-t"; sv.title = "Save " + s[1] + "'s settings now as a preset"; sv.setAttribute("aria-label", sv.title);
        if (HUB[sc]) { var mx = mix(sc), mixer = el("div", "amb-arr-mx"), A = mx.auto.length > 0;
          tog(mixer, "M", "Mute " + s[1], mx.mute, function () { mx.mute = !mx.mute; commit(); });
          tog(mixer, "S", "Solo " + s[1], mx.solo, function () { mx.solo = !mx.solo; commit(); });
          var vr = el("input"); vr.type = "range"; vr.min = 0; vr.max = 1.5; vr.step = .01; vr.value = mx.vol; vr.disabled = A; vr.setAttribute("aria-label", s[1] + " volume" + (A ? " (automation sets it)" : "")); vr.title = A ? "(A) the automation lane sets the volume" : s[1] + " volume " + Math.round(mx.vol * 100) + "%";
          vr.oninput = function () { mx.vol = +vr.value; vr.title = s[1] + " volume " + Math.round(mx.vol * 100) + "%"; note.textContent = vr.title; apply(); }; vr.onchange = function () { G.changed(); }; mixer.appendChild(vr);
          if (A) mixer.appendChild(el("span", "amb-arr-a", "(A)"));
          tog(mixer, "A", "Show " + s[1] + " volume automation", mx.autoOn, function () { mx.autoOn = !mx.autoOn; commit(); }, A ? "amb-arr-has" : "");
          h.appendChild(mixer); h.classList.add("amb-arr-snd"); }
        h.onclick = function (e) { if (e.target === h || e.target === top || e.target.tagName === "STRONG") { selRow = sc; markRow(); } };
        row.appendChild(h); ln.style.width = total + "px";
        // its own regions, or the whole presets' faded
        var src = has ? l : !own[sc] && sc !== "all" && sc !== "board" && all && all.steps.length ? all : null, ghost = src && src !== l;
        if (src) { var len = G.total(src), x0 = 0, pass = 0, st0 = AA.starts(src);
          while (x0 < span - .01 && pass < 50) {
            src.steps.forEach(function (st, i) {
              var x = x0 + st0[i]; if (x >= span) return;
              var g = el("div", "amb-reg" + (ghost || pass ? " amb-reg-ghost" : "")), sl = el("div", "amb-reg-t"), bd = el(pass || ghost ? "div" : "button", "amb-reg-b"), nm = st.p.slice(2);
              g.style.left = x * pxs + "px"; sl.style.width = st.trans * pxs + "px"; bd.style.width = Math.max(1, st.hold) * pxs + "px";
              bd.appendChild(el("span", "", nm)); g.appendChild(sl); g.appendChild(bd); ln.appendChild(g);
              if (!pass && !ghost) { bd.type = "button"; bd.tabIndex = -1; bd.setAttribute("aria-label", s[1] + " " + (i + 1) + ": " + nm + ", starts " + fmt(st0[i]) + ", move " + fmt(st.trans) + ", hold " + fmt(st.hold)); bd.title = nm + "\nstarts " + fmt(st0[i]) + ", move " + fmt(st.trans) + ", hold " + fmt(st.hold) + "\ndouble-click to go there";
                var eh = el("i", "amb-reg-e"), th = el("i", "amb-reg-s"); eh.title = "Drag: hold time"; th.title = "Drag: move time"; g.appendChild(eh); sl.appendChild(th);
                var R = { l: l, i: i, g: g, bd: bd, sc: sc, x: st0[i] }; r.regs.push(R); if (sel && sel.sc === sc && sel.i === i) { g.classList.add("amb-sel"); bd.tabIndex = 0; }
                bd.onclick = function () { select(sc, i); }; bd.ondblclick = function () { G.jump(P.lanes.indexOf(lane(sc)), i); note.textContent = "Going to " + nm + "."; };
                grab(bd, R, "move", pxs); grab(eh, R, "hold", pxs); grab(th, R, "trans", pxs); }
              else if (ghost) g.title = nm + " (from whole presets)";
            });
            if (src.end !== "loop" || !len) break; x0 += len; pass++;
          }
          if (ghost) ln.classList.add("amb-arr-follow");
        }
        if (loop.on) { var lb = el("i", "amb-arr-lband"); lb.style.left = loop.a * pxs + "px"; lb.style.width = (loop.b - loop.a) * pxs + "px"; ln.appendChild(lb); }
        ln.appendChild(r.ph); row.appendChild(ln); grid.appendChild(row);
        if (HUB[sc] && mix(sc).autoOn) autoRow(s, mix(sc), pxs, span, total);
      });
      grid.scrollLeft = keepX; loopB.classList.toggle("sk-on", loop.on); loopB.setAttribute("aria-pressed", loop.on);
      cuedSc = null; drawInsp(); paint(); cueShow(); apply();
    }
    function bounce() {
      P = G.live(); var todo = scopes().filter(function (s) { var l = lane(s[0]); return s[0] !== "all" && !(l && l.steps.length); });
      if (!todo.length) { note.textContent = "Every section already has a lane."; return; }
      AmbientAsk.name(bnB, { label: "Bounce " + todo.length + " sections (" + todo.map(function (s) { return s[1]; }).join(", ") + ") as presets named:", value: "Bounce " + new Date().toTimeString().slice(0, 5),
        exists: function (n) { return todo.some(function (s) { return w.subList(s[0]).some(function (p) { return p.name === n; }); }); }, ok: function (n) { P = G.live();
      var made = []; todo.forEach(function (s) { if (!w.saveSub(s[0], n)) return; var l = lane(s[0]); if (!l) { l = { scope: s[0], end: "loop", steps: [] }; P.lanes.push(l); } l.steps.push({ p: "s:" + n, trans: 0, hold: 60 }); made.push(s[1]); });
      commit(made.length ? "Bounced to " + made.length + " new lanes: " + made.join(", ") + "." : "Nothing could be saved."); } });
    }
    function markRow() { rows.forEach(function (r) { r.row.classList.toggle("amb-arr-cur", r.sc === selRow); }); }
    // the automation lane: its own row under the track (MiniDaw's), points = the level
    function autoRow(s, mx, pxs, span, total) {
      var row = el("div", "amb-arr-row amb-arr-arow"), h = el("div", "amb-arr-h", "↳ " + s[1] + " volume"), ln = el("div", "amb-arr-lane"), H = 30, sv = document.createElementNS(NS, "svg"), pl = document.createElementNS(NS, "polyline");
      row.appendChild(h); ln.style.width = total + "px"; row.appendChild(ln); grid.appendChild(row); sv.setAttribute("class", "amb-arr-svg");
      sv.setAttribute("role", "img"); sv.setAttribute("aria-label", s[1] + " volume automation: " + (mx.auto.length ? mx.auto.map(function (p) { return fmt(p[0]) + " " + Math.round(p[1] * 100) + "%"; }).join(", ") : "none yet; click to add a point"));
      var y = function (v) { return 4 + (1 - v) * H; }, pts = mx.auto.length ? mx.auto : [[0, Math.min(1, mx.vol)]];
      var line = [[0, pts[0][1]]].concat(pts).concat([[span, pts[pts.length - 1][1]]]); pl.setAttribute("points", line.map(function (p) { return p[0] * pxs + "," + y(p[1]); }).join(" ")); if (!mx.auto.length) pl.setAttribute("class", "amb-arr-flat"); sv.appendChild(pl);
      var at = function (e) { var b = sv.getBoundingClientRect(); return [snap((e.clientX - b.left) / pxs), Math.max(0, Math.min(1, Math.round((1 - (e.clientY - b.top - 4) / H) * 100) / 100))]; };
      sv.addEventListener("pointerdown", function (e) { if (e.target !== sv && e.target !== pl) return; var p = at(e); mx.auto.push(p); mx.auto.sort(function (a, b) { return a[0] - b[0]; }); commit("Point at " + fmt(p[0]) + ", " + Math.round(p[1] * 100) + "%"); });
      mx.auto.forEach(function (p) { var c = document.createElementNS(NS, "circle"); c.setAttribute("cx", p[0] * pxs); c.setAttribute("cy", y(p[1])); c.setAttribute("r", 5); c.setAttribute("class", "amb-arr-pt"); sv.appendChild(c);
        var tt = document.createElementNS(NS, "title"); tt.textContent = fmt(p[0]) + ", " + Math.round(p[1] * 100) + "% (drag; double-click removes)"; c.appendChild(tt);
        c.addEventListener("dblclick", function () { mx.auto.splice(mx.auto.indexOf(p), 1); commit("Point removed."); });
        c.addEventListener("pointerdown", function (e) { e.stopPropagation(); try { c.setPointerCapture(e.pointerId); } catch (x) {} drag = { kind: "auto" };
          c.onpointermove = function (ev) { var q = at(ev); p[0] = q[0]; p[1] = q[1]; c.setAttribute("cx", p[0] * pxs); c.setAttribute("cy", y(p[1])); note.textContent = fmt(p[0]) + ", " + Math.round(p[1] * 100) + "%"; apply(); };
          c.onpointerup = function () { c.onpointermove = c.onpointerup = null; drag = null; mx.auto.sort(function (a, b) { return a[0] - b[0]; }); commit(); }; }); });
      ln.appendChild(sv); var ph = el("i", "amb-ph"); ln.appendChild(ph); rows.push({ sc: "auto:" + s[0], regs: [], ph: ph, ln: ln, row: row, auto: true });
    }
    // the mixer onto the sound: each section's hub = (automation, or the slider) x mute / solo; only when the value changes
    function apply() {
      var run = w.run && w.run(); if (!run || !run.nodes) { sent = {}; return; } if (run !== lastRun) { sent = {}; lastRun = run; } var hubs = run.nodes(), m = (G.live().mix) || {}, any = Object.keys(m).some(function (k) { return HUB[k] && m[k].solo; }), c = hubs.Drone && hubs.Drone.context, t = now();
      Object.keys(HUB).forEach(function (sc) { var hb = hubs[HUB[sc]]; if (!hb) return; var x = m[sc] || { vol: 1, auto: [] }, g = x.mute || (any && !x.solo) ? 0 : x.auto.length ? AA.autoAt(x.auto, t) : x.vol;
        if (sent[sc] != null && Math.abs(sent[sc] - g) < .002) return; sent[sc] = g; hb.gain.setTargetAtTime(g, c.currentTime, .06); });
    }
    // the program's clock: from where it was started (runAt), paused by Stay here; the loop starts it again at its start
    function tickClock() { var tn = performance.now(), on = running(), id = G.started && G.started();
      if (on && id !== clock.id) { clock.t = G.offset ? G.offset() : 0; clock.last = tn; clock.id = id; }
      if (on && !G.paused()) clock.t += (tn - clock.last) / 1000; clock.last = tn; if (!on && clock.on) cursor = clock.t; clock.on = on; if (!on) clock.id = null;
      if (on && loop.on && loop.b > loop.a && clock.t >= loop.b && !drag) G.runAt(loop.a);
      if (document.activeElement !== pos) pos.value = fmt(now()); playB.textContent = on ? "■" : "▶"; playB.setAttribute("aria-label", on ? "Stop (Space)" : "Play from the playhead (Space)"); }
    function cueShow() { var cu = w.cued ? w.cued() : {}, ks = Object.keys(cu), on = w.P.cue === "cued"; cueC.checked = on; goB.disabled = cnB.disabled = !ks.length;
      cueN.textContent = ks.length ? ks.length + (ks.length === 1 ? " change" : " changes") + " waiting" : on ? "changes wait for Go" : "";
      var scs = {}; ks.forEach(function (k) { var x = AP.scopeOf(k) || "other"; scs[x] = 1; if (x === "voice") scs.drone = 1; }); var key = Object.keys(scs).sort().join();
      if (key !== cuedSc) { cuedSc = key; rows.forEach(function (r) { if (r.dot) r.dot.classList.toggle("amb-on", r.sc === "all" ? ks.length > 0 : !!scs[r.sc]); }); } }
    function rowOf(sc) { return rows.filter(function (x) { return x.sc === sc; })[0]; }
    function select(sc, i, focus) { sel = { sc: sc, i: i }; selRow = sc; markRow(); rows.forEach(function (r) { r.regs.forEach(function (R) { var on = r.sc === sc && R.i === i; R.g.classList.toggle("amb-sel", on); R.bd.tabIndex = on ? 0 : -1; if (on && focus) R.bd.focus(); }); }); drawInsp(); }
    function after(fn, msg) { fn(); commit(msg); if (sel) select(sel.sc, sel.i, true); else grid.focus(); }
    // ---- keys (MiniDaw's, see the header)
    grid.addEventListener("keydown", function (e) {
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; var k = e.key, mod = e.metaKey || e.ctrlKey, c = e.code, r = rowOf(selRow), L = sel && rowOf(sel.sc) && rowOf(sel.sc).l, st = L && L.steps[sel.i];
      var arrow = k === "ArrowLeft" || c === "KeyH" ? -1 : k === "ArrowRight" || c === "KeyL" ? 1 : 0, vert = k === "ArrowUp" || c === "KeyK" ? -1 : k === "ArrowDown" || c === "KeyJ" ? 1 : 0;
      if (mod && c === "KeyZ") { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); return; } if (mod && c === "KeyY") { e.preventDefault(); doRedo(); return; }
      if (mod && c === "KeyD") { e.preventDefault(); if (st) after(function () { L.steps.splice(sel.i + 1, 0, { p: st.p, trans: st.trans, hold: st.hold }); sel.i++; }, "Duplicated " + st.p.slice(2) + "."); return; }
      if (mod) return;
      if (k === " ") { e.preventDefault(); playStop(); return; }
      if (k === "Home") { e.preventDefault(); home(); return; }
      if (arrow && e.altKey) { e.preventDefault(); if (st) { var x = AA.starts(L)[sel.i] + arrow * step; after(function () { sel.i = AA.moveTo(L, sel.i, Math.max(0, x)); }, "Moved to " + fmt(Math.max(0, x)) + "."); } return; }
      if (arrow) { e.preventDefault(); setCursor(snap(cursor + arrow * step * (e.shiftKey ? 5 : 1)), false); return; }
      if (vert) { e.preventDefault(); var real = rows.filter(function (x) { return !x.auto; }), ri = real.indexOf(r), n = real[Math.max(0, Math.min(real.length - 1, ri + vert))]; if (!n) return; selRow = n.sc; markRow();
        if (n.regs.length) { var best = 0; n.regs.forEach(function (R, j) { if (R.x <= cursor + .01) best = j; }); select(n.sc, best, true); } else { sel = null; grid.focus(); drawInsp(); } return; }
      if (k === "[" || k === "]") { e.preventDefault(); if (!r || !r.regs.length) return; var cur = sel && sel.sc === selRow ? sel.i : -1, j;
        if (cur < 0) { j = 0; r.regs.forEach(function (R, q) { if (R.x <= cursor + .01) j = q; }); } else j = Math.max(0, Math.min(r.regs.length - 1, cur + (k === "]" ? 1 : -1))); select(selRow, j, true); setCursor(r.regs[j].x, false); return; }
      if ((k === "-" || k === "=" || k === "_" || k === "+") && st) { e.preventDefault(); var f = e.shiftKey ? "trans" : "hold", up = k === "=" || k === "+"; after(function () { st[f] = Math.max(f === "hold" ? 1 : 0, st[f] + (up ? step : -step)); }, (f === "hold" ? "Hold " : "Move ") + fmt(Math.max(f === "hold" ? 1 : 0, st[f] + (up ? step : -step)))); return; }
      if ((k === "Delete" || k === "Backspace") && st) { e.preventDefault(); after(function () { L.steps.splice(sel.i, 1); if (!L.steps.length) sel = null; else sel.i = Math.max(0, sel.i - 1); }, "Deleted " + st.p.slice(2) + "."); return; }
      if (k === "Enter" && st) { e.preventDefault(); G.jump(P.lanes.indexOf(L), sel.i); note.textContent = "Going to " + st.p.slice(2) + "."; return; }
      if (c === "KeyG") { e.preventDefault(); pos.focus(); pos.select(); return; }
      if (c === "KeyO") { e.preventDefault(); setLoop(!loop.on); return; }
      if (k === ",") { e.preventDefault(); loop.a = snap(cursor); if (loop.b <= loop.a) loop.b = loop.a + 60; setLoop(true); return; }
      if (k === ".") { e.preventDefault(); loop.b = Math.max(snap(cursor), loop.a + step); setLoop(true); return; }
      if (k === "Escape") { sel = null; draw(); grid.focus(); }
    });
    // pointer drags: "move" places the region where it is dropped, "hold" / "trans" resize; all snap to the Step
    function grab(node, R, kind, pxs) {
      node.addEventListener("pointerdown", function (e) {
        if (e.button) return; e.stopPropagation(); var st = R.l.steps[R.i], x0 = e.clientX, v0 = st[kind === "move" ? "hold" : kind], moved = false, start = AA.starts(R.l)[R.i];
        drag = { kind: kind }; try { node.setPointerCapture(e.pointerId); } catch (x) {} select(R.sc, R.i);
        node.onpointermove = function (ev) { var dx = ev.clientX - x0; if (Math.abs(dx) > 3) moved = true; if (!moved) return;
          if (kind === "move") { var X = snap(start + dx / pxs); R.g.style.transform = "translateX(" + (X - start) * pxs + "px)"; R.g.classList.add("amb-drag"); note.textContent = "Starts at " + fmt(X); return; }
          var q = kind === "hold" ? Math.max(1, step) : step, v = Math.max(kind === "hold" ? 1 : 0, Math.round((v0 + (kind === "trans" ? -dx : dx) / pxs) / q) * q); st[kind] = v;
          if (kind === "hold") R.bd.style.width = v * pxs + "px"; else R.g.querySelector(".amb-reg-t").style.width = v * pxs + "px"; note.textContent = (kind === "hold" ? "Hold " : "Move ") + fmt(v); };
        node.onpointerup = function (ev) { node.onpointermove = node.onpointerup = null; drag = null; if (!moved) return;
          if (kind === "move") { var X = snap(start + (ev.clientX - x0) / pxs); if (X === start) { draw(); return; } sel = { sc: R.sc, i: AA.moveTo(R.l, R.i, X) }; commit("Moved " + st.p.slice(2) + " to " + fmt(AA.starts(R.l)[sel.i]) + "."); return; }
          sel = { sc: R.sc, i: R.i }; commit(); };
      });
    }
    function drawInsp() {
      insp.innerHTML = ""; var r = sel && rowOf(sel.sc), l = r && r.l, st = l && l.steps[sel.i];
      if (!st) { insp.appendChild(el("span", "amb-cue-n", "Click the ruler to place the playhead, then ▶. Click a region to change it; drag it to place it; drag its right edge for the hold, its slope for the move. Keys: Space, arrows, [ ], Alt+arrows, − =, Cmd+Z.")); return; }
      insp.appendChild(el("strong", "", G.scName(sel.sc) + " " + (sel.i + 1) + " · starts " + fmt(AA.starts(l)[sel.i])));
      var ps = el("select"); ps.setAttribute("aria-label", "Preset"); w.presetOptions(ps, sel.sc); ps.value = st.p; if (ps.value !== st.p) { var o = el("option", "", st.p.slice(2) + " (missing)"); o.value = st.p; ps.appendChild(o); ps.value = st.p; } ps.onchange = function () { st.p = ps.value; commit(); }; insp.appendChild(ps);
      [["trans", "move there over"], ["hold", "hold for"]].forEach(function (f) { var lb = el("label", "amb-sl"), x = el("input", "amb-time"); x.value = fmt(st[f[0]]); x.setAttribute("aria-label", f[1]); x.inputMode = "numeric";
        x.onchange = function () { var v = AP.parseTime(x.value); if (v != null && v <= 86400) { st[f[0]] = f[0] === "hold" ? Math.max(1, v) : v; commit(); } else x.value = fmt(st[f[0]]); }; lb.appendChild(document.createTextNode(f[1] + " ")); lb.appendChild(x); insp.appendChild(lb); });
      button(insp, "▶ Go there", function () { G.jump(P.lanes.indexOf(l), sel.i); });
      button(insp, "⧉ Duplicate", function () { l.steps.splice(sel.i + 1, 0, { p: st.p, trans: st.trans, hold: st.hold }); sel.i++; commit(); });
      button(insp, "✕ Delete", function () { l.steps.splice(sel.i, 1); if (!l.steps.length) sel = null; else sel.i = Math.max(0, sel.i - 1); commit("Deleted " + st.p.slice(2) + "."); });
    }
    // one playhead across every track (dashed while stopped), at the program's clock, wrapped to the view
    function paint() { var on = running(), t = now(), x = (t > lastSpan ? t % lastSpan : t) * r_pxs; rows.forEach(function (r) { r.ph.style.left = x + "px"; r.ph.classList.toggle("amb-ph-stop", !on); }); }
    G.onchange = function () { changed(); draw(); };
    last = snapJ(); unB.disabled = reB.disabled = true;
    setInterval(function () { tickClock(); apply(); cueShow(); if (view === "tracks" && !grid.hidden) paint(); }, 100);
    window.addEventListener("resize", function () { if (!zoom) draw(); });
    show(); pos.value = fmt(cursor);
    w.arrange = { draw: draw, select: select, view: setView, rows: function () { return rows; }, clock: function () { return clock.on ? clock.t : null; }, cursor: function () { return cursor; }, setCursor: setCursor,
      loop: function () { return Object.assign({}, loop); }, setLoop: function (a, b, on) { loop.a = a; loop.b = b; setLoop(on !== false); }, undo: doUndo, redo: doRedo, undoN: function () { return undo.length; }, gains: function () { return Object.assign({}, sent); }, grid: grid };
  };
  var s = document.createElement("style");
  s.textContent = ".amb-arr{margin:.3rem 0}.amb-arr-g{overflow-x:auto;border:1px solid var(--site-border);border-radius:4px;position:relative;outline-offset:2px}" +
    ".amb-arr-tp{background:color-mix(in srgb,var(--site-ink) 6%,var(--site-surface));border:1px solid var(--site-border);border-radius:4px;padding:.25rem .4rem}.amb-arr-play{min-width:2.6rem}.amb-arr-pos{width:5.5rem;font-family:var(--font-mono);text-align:center}" +
    ".amb-arr-row{display:flex;min-height:36px;border-top:1px solid var(--site-border)}.amb-arr-hr{min-height:22px;border-top:0}.amb-arr-cur>.amb-arr-h{box-shadow:inset 3px 0 0 var(--site-accent-dk)}" +
    ".amb-arr-h{position:sticky;left:0;z-index:3;flex:0 0 210px;display:flex;flex-direction:column;justify-content:center;gap:2px;overflow:hidden;padding:2px 4px 2px 7px;background:var(--site-surface);border-right:1px solid var(--site-border);font-size:.78rem}" +
    ".amb-arr-ht{display:flex;gap:4px;align-items:center}.amb-arr-ht strong{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:default}.amb-arr-hf strong{font-weight:400;font-style:italic}.amb-arr-h select{font-size:.72rem;max-width:5rem;padding:0 2px}.amb-arr-h .amb-arr-add{width:2rem}" +
    ".amb-arr-arow{min-height:38px}.amb-arr-arow .amb-arr-h{font-size:.72rem;color:var(--site-ink-2);padding-left:14px}" +
    ".amb-arr-lane{position:relative;flex:0 0 auto}.amb-arr-follow{background:repeating-linear-gradient(135deg,transparent 0 6px,color-mix(in srgb,var(--site-ink) 5%,transparent) 6px 7px)}" +
    ".amb-arr-r{position:relative;height:22px;font-family:var(--font-mono);font-size:.68rem;color:var(--site-ink-2);cursor:pointer;touch-action:none}.amb-arr-r span{position:absolute;top:3px;padding-left:3px;border-left:1px solid var(--site-border);pointer-events:none}" +
    ".amb-arr-loop{position:absolute;top:0;height:6px;background:color-mix(in srgb,var(--site-ink) 25%,transparent);border-radius:2px;pointer-events:none}.amb-arr-loop.amb-on{background:#e08a00}.amb-arr-lband{position:absolute;top:0;bottom:0;background:color-mix(in srgb,#e08a00 9%,transparent);pointer-events:none}" +
    ".amb-reg{position:absolute;top:4px;bottom:4px;display:flex}.amb-reg-t{position:relative;height:100%;background:linear-gradient(to top right,color-mix(in srgb,var(--site-accent) 45%,var(--site-surface)) 50%,transparent 50%)}" +
    ".amb-reg-b{position:relative;height:100%;border:1px solid color-mix(in srgb,var(--site-accent) 70%,var(--site-ink));border-radius:3px;padding:0 6px;background:color-mix(in srgb,var(--site-accent) 45%,var(--site-surface));color:var(--site-ink);font-size:.74rem;text-align:left;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;cursor:grab;touch-action:none}" +
    ".amb-reg-b span{pointer-events:none}.amb-reg-ghost{opacity:.38}.amb-reg-ghost .amb-reg-b{cursor:default}.amb-sel .amb-reg-b{outline:2px solid var(--site-ink);outline-offset:1px}.amb-drag{z-index:3;opacity:.8}" +
    ".amb-reg-e{position:absolute;right:-3px;top:0;bottom:0;width:8px;cursor:ew-resize;touch-action:none}.amb-reg-s{position:absolute;left:-3px;top:0;bottom:0;width:8px;cursor:ew-resize;touch-action:none}" +
    ".amb-arr-mx{display:flex;gap:3px;align-items:center}.amb-arr-mx input{width:5.5rem;accent-color:var(--site-accent-dk)}.amb-arr-a{font:600 .66rem var(--font-mono);color:#e08a00}" +
    ".amb-arr-t{font:600 .68rem var(--font-mono);border:1px solid var(--site-border);border-radius:3px;background:var(--site-surface);color:var(--site-ink);padding:0 4px;line-height:1.35}.amb-arr-t.sk-on{background:var(--site-accent-dk);color:#fff}.amb-arr-t[aria-label^='Solo'].sk-on{background:#c79a00}.amb-arr-t[aria-label^='Mute'].sk-on{background:#b33}.amb-arr-has{text-decoration:underline}" +
    ".amb-arr-dot{width:8px;height:8px;border-radius:50%;flex:0 0 8px;visibility:hidden;background:#e08a00}.amb-arr-dot.amb-on{visibility:visible}.amb-arr-cue{display:inline-flex;gap:.35rem;align-items:center;border-left:1px solid var(--site-border);padding-left:.5rem}" +
    ".amb-arr-svg{position:absolute;inset:0;width:100%;height:100%;cursor:crosshair}.amb-arr-svg polyline{fill:none;stroke:#e08a00;stroke-width:2}.amb-arr-svg polyline.amb-arr-flat{stroke-dasharray:4 4;opacity:.6}.amb-arr-pt{fill:#e08a00;stroke:var(--site-surface);stroke-width:1.5;cursor:move}" +
    ".amb-arr input[type=checkbox]{width:auto;margin:0}.amb-arr-i{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin:.4rem 0;font-size:.85rem}.amb-arr .amb-ph{z-index:2;display:block}.amb-arr .amb-ph-stop{background:none;border-left:2px dashed #d9382b;width:0}";
  document.head.appendChild(s);
})();
