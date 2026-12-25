// ambient-score.js — everything the generator plays, written as ABC as it sounds (global AmbientScore; ambient-kit.js calls AmbientScore.attach(w, parts)
// after AmbientNotes, and the score goes at the end of the Notes box).
//   Notes come from w.onNote(src, midi, vel, t) (ambient-kit.js, where each sound plays a note: src 0-8 loops, 9 the Cell panel's cell,
//   10-39 the cell board's lanes, 40+ the long piece, "chime" the wind chimes, "bell" the struck bell; t = AudioContext time, often a little ahead). A note is written
//   once it sounds. The drone is read from the running drone voices (their pitches; the noise has no pitch and is left out).
//   One staff per sound that played in the window: Loops, Cell (the cell and the board), Long piece, Wind chimes, Struck bell, Drone.
//   Two views (localStorage "amb-score-view"):
//     Timed: the music has no beat, so this lays a made-up grid on it: a bar is "Bar" seconds (2 / 4 / 8, default 4), split into eight
//       eighths; a note is placed at the eighth it starts in and lasts until the next note on its staff (at most to the bar line), held notes
//       tied as 1 2 3 4 6 8 eighths. Notes starting in one eighth on one staff make a chord. The drone is a whole-bar chord. The last 4 bars show,
//       the one sounding now filling in.
//     Pitches only: the notes in the order they sounded, written like the Tonal Patterns (zero-length notes, no bars), the last 24 a staff.
//   Spelling: AmbientNotes.write with the key signature of Key + Scale. Pause freezes the score; Copy ABC copies what is shown.
(function () {
  "use strict";
  var AS = window.AmbientScore = {}, KN = { "-7": "Cb", "-6": "Gb", "-5": "Db", "-4": "Ab", "-3": "Eb", "-2": "Bb", "-1": "F", 0: "C", 1: "G", 2: "D", 3: "A", 4: "E", 5: "B", 6: "F#", 7: "C#" };
  var STAVES = [["loops", "Loops"], ["cell", "Cell"], ["jump", "Long piece"], ["chime", "Wind chimes"], ["bell", "Struck bell"], ["drone", "Drone"]];
  function staffOf(src) { return src === "chime" || src === "bell" ? src : src <= 8 ? "loops" : src < 40 ? "cell" : "jump"; }
  var LEN = [8, 6, 4, 3, 2, 1];
  // n eighths as tied pieces of written lengths
  AS.pieces = function (n) { var out = []; while (n > 0) { for (var i = 0; i < LEN.length; i++) if (LEN[i] <= n) { out.push(LEN[i]); n -= LEN[i]; break; } } return out; };
  function lenS(n) { return n === 1 ? "" : String(n); }
  // one bar of one staff: notes [{ m, t }] with t in eighths 0..8 -> ABC
  AS.bar = function (notes, f) {
    var slots = {}; notes.forEach(function (n) { var j = Math.max(0, Math.min(7, Math.floor(n.t))); (slots[j] = slots[j] || []).indexOf(n.m) < 0 && slots[j].push(n.m); });
    var on = Object.keys(slots).map(Number).sort(function (a, b) { return a - b; }); if (!on.length) return "z8";
    var all = []; on.forEach(function (j) { slots[j].sort(function (a, b) { return a - b; }); all = all.concat(slots[j]); }); var names = window.AmbientNotes.write(all, f), k = 0, out = [];
    if (on[0] > 0) AS.pieces(on[0]).forEach(function (d) { out.push("z" + lenS(d)); });
    on.forEach(function (j, q) { var ms = slots[j], nm = ms.map(function () { return names[k++]; }), ch = nm.length > 1 ? "[" + nm.join("") + "]" : nm[0], d = (q + 1 < on.length ? on[q + 1] : 8) - j;
      // a tie repeats the note without its accidental (the bar keeps it)
      var plain = ch.replace(/[\^_=]/g, ""); out.push(AS.pieces(d).map(function (x, i) { return (i ? plain : ch) + lenS(x); }).join("-")); });
    return out.join(" ");
  };
  AS.attach = function (w, parts) {
    var K = SynthKit.kit, el = K.el, button = K.button, host = parts.boxes.notes || w.body;
    var box = el("details", "amb-nb amb-score"); box.open = localStorage.getItem("amb-score-open") !== "0"; box.ontoggle = function () { localStorage.setItem("amb-score-open", box.open ? "1" : "0"); };
    box.appendChild(el("summary", "", "Live score: everything it plays, written as it sounds")); host.appendChild(box);
    var bar = el("div", "amb-cue"), out = el("div", "amb-score-out"), say = el("div", "amb-cue-n", ""); box.appendChild(bar); box.appendChild(out); box.appendChild(say);
    out.setAttribute("role", "img"); say.setAttribute("aria-live", "off");
    var view = localStorage.getItem("amb-score-view") || "timed", secs = +localStorage.getItem("amb-score-bar") || 4, paused = false, ev = [], lastAbc = "", ctx = null;
    var vg = el("span", "btn-group btn-group-sm"); vg.setAttribute("role", "group"); vg.setAttribute("aria-label", "Score view"); bar.appendChild(vg);
    var bTi = button(vg, "Timed", function () { setView("timed"); }), bPi = button(vg, "Pitches only", function () { setView("pitches"); });
    var bl = el("label", "amb-sl"), bs = el("select"); bs.setAttribute("aria-label", "Seconds a bar"); [[2, "2 s"], [4, "4 s"], [8, "8 s"]].forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; bs.appendChild(x); }); bs.value = secs;
    bs.onchange = function () { secs = +bs.value; localStorage.setItem("amb-score-bar", secs); render(true); }; bl.appendChild(document.createTextNode("Bar ")); bl.appendChild(bs); bar.appendChild(bl);
    var pB = button(bar, "Pause", function () { paused = !paused; pB.textContent = paused ? "Carry on" : "Pause"; pB.classList.toggle("sk-on", paused); if (!paused) render(true); });
    button(bar, "Copy ABC", function () { var t = lastAbc; if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { say.textContent = "Copied."; }, function () { say.textContent = t; }); else say.textContent = t; });
    button(bar, "Clear", function () { ev = []; render(true); });
    function setView(v) { view = v; localStorage.setItem("amb-score-view", v); bTi.classList.toggle("sk-on", v === "timed"); bPi.classList.toggle("sk-on", v !== "timed"); bTi.setAttribute("aria-pressed", v === "timed"); bPi.setAttribute("aria-pressed", v !== "timed"); bl.hidden = v !== "timed"; render(true); }
    w.onNote = function (src, m, v, t) { if (v < .01) return; var r = w.run && w.run(); if (r) ctx = r.ctx; ev.push({ s: staffOf(src), m: Math.round(m), t: t }); if (ev.length > 4000) ev.splice(0, 1000); };
    function droneMidis() { var r = w.run && w.run(), d = r && r.drone ? r.drone() : []; if (!w.P.drone) return []; var o = []; d.forEach(function (x) { if (x && x.hz > 0) { var m = Math.round(69 + 12 * Math.log2(x.hz / 440)); if (o.indexOf(m) < 0) o.push(m); } }); return o.sort(function (a, b) { return a - b; }); }
    function clef(ms) { var s = 0; ms.forEach(function (m) { s += m; }); return ms.length && s / ms.length < 57 ? "bass" : "treble"; }
    function abc() {
      var r = w.run && w.run(), now = r ? r.ctx.currentTime : 0, f = window.AmbientNotes.fifths(w.P.key, w.P.mode), heard = ev.filter(function (e) { return e.t <= now; }), dr = droneMidis(), lines = [], used = [];
      var head = "X:1\nL:1/8\n" + (view === "timed" ? "M:4/4\n" : "M:none\n") + "K:" + KN[f] + "\n";
      if (view === "timed") {
        var b0 = Math.floor(now / secs) - 3, first = Math.max(0, b0);
        STAVES.forEach(function (S) { var sc = S[0], bars = [], ms = [];
          for (var b = first; b <= Math.floor(now / secs); b++) {
            if (sc === "drone") { if (dr.length) { bars.push("[" + window.AmbientNotes.write(dr, f).join("") + "]8"); ms = ms.concat(dr); } else bars.push("z8"); continue; }
            var inBar = heard.filter(function (e) { return e.s === sc && e.t >= b * secs && e.t < (b + 1) * secs; }).map(function (e) { ms.push(e.m); return { m: e.m, t: (e.t - b * secs) / secs * 8 }; });
            bars.push(AS.bar(inBar, f)); }
          if (!ms.length) return; used.push(S[1]); lines.push("V:" + sc + " name=\"" + S[1] + "\" clef=" + clef(ms) + "\n" + bars.join(" | ") + " |"); });
      } else {
        STAVES.forEach(function (S) { var sc = S[0], ms = sc === "drone" ? [] : heard.filter(function (e) { return e.s === sc; }).slice(-24).map(function (e) { return e.m; }); if (sc === "drone") { if (!dr.length) return; used.push(S[1]); lines.push("V:drone name=\"Drone\" clef=" + clef(dr) + "\n[" + window.AmbientNotes.write(dr, f).join("") + "]0 |"); return; }
          if (!ms.length) return; used.push(S[1]); lines.push("V:" + sc + " name=\"" + S[1] + "\" clef=" + clef(ms) + "\n" + window.AmbientNotes.write(ms, f).map(function (n) { return n + "0"; }).join(" ") + " |"); });
      }
      return { text: head + lines.join("\n") + "\n", used: used, n: heard.length };
    }
    function render(force) {
      if (!box.open || (paused && !force)) return; var x = abc(); if (!x.used.length) { out.innerHTML = ""; say.textContent = w.isPlaying && w.isPlaying() ? "Waiting for notes…" : "Press Play: the score writes itself as it sounds."; lastAbc = x.text; return; }
      if (x.text === lastAbc && !force) return; lastAbc = x.text; out.setAttribute("aria-label", "Live score: " + x.used.join(", "));
      if (window.ABCJS) ABCJS.renderAbc(out, x.text, { responsive: "resize", add_classes: true, staffwidth: 900, paddingtop: 2, paddingbottom: 2 });
      say.textContent = view === "timed" ? "A bar = " + secs + " s, an eighth = " + (secs / 8).toFixed(2) + " s: a made-up grid; the music has no beat." : "The notes in the order they sounded; no rhythm.";
    }
    setInterval(function () { if (box.open && !paused) render(false); }, 500);
    setView(view);
    w.score = { abc: function () { return abc().text; }, view: setView, events: function () { return ev.slice(); }, render: render };
  };
  var s = document.createElement("style");
  s.textContent = ".amb-score{margin-top:.6rem}.amb-score-out{max-width:100%;overflow-x:auto;background:#fbf7ec;border-radius:4px;margin:.3rem 0}.amb-score-out:empty{display:none}";
  document.head.appendChild(s);
})();
