// The tape room. On the right, every loop as a real loop of tape: the drawn length is the loop's length, and all the tapes run at one speed, so a longer one
// takes longer to come round. Every note is a bead on its tape and sounds when it reaches the head (the bright line). On the left, the notes that really
// sounded, each gone to its own pitch, floating away. On a tall screen the same picture stands on end: tapes above, music below.
// All loops start together at the white splices; the line of text says how long ago, and works out when they will next do so.
(function start() {
  "use strict"; if (document.readyState === "loading") return document.addEventListener("DOMContentLoaded", start);   // the generator is made when the page has loaded
  var INK = ["#f2b661", "#7cc4b8", "#e58b73", "#a9c46c", "#c79fe0", "#6fb0e6", "#f0d58a", "#e79bb8", "#9fd6a2"], CELL = "#f4f0e6", LONG = "#b9c2cc", NN = ["C", "D♭", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"], LO = 38, HI = 98, FLY = 46, NEAR = .5, YEARS = 50, YR = 31557600;
  function name(m) { return NN[(m % 12 + 12) % 12] + (Math.floor(m / 12) - 1); }
  function ago(x) { x = Math.max(0, Math.floor(x)); return x < 60 ? x + " s" : x < 3600 ? Math.floor(x / 60) + " min " + (x % 60) + " s" : Math.floor(x / 3600) + " h " + Math.floor(x % 3600 / 60) + " min"; }
  function far(x) { var u = function (n, t) { return n + " " + t + (n === 1 ? "" : "s"); }; return x < 90 ? u(Math.round(x), "second") : x < 5400 ? u(Math.round(x / 60), "minute") : x < 172800 ? u(Math.round(x / 3600), "hour") : x < 2 * YR ? u(Math.round(x / 86400), "day") : u(Math.round(x / YR), "year"); }
  // the next time (from the start) at which every loop begins again within NEAR of the others: steps through every round of the longest loop, up to YEARS ahead,
  // in a worker, so the picture never waits. me.at = the answer in seconds, null = not in that time
  function search(e) { var len = e.data.len, NEAR = e.data.near, span = e.data.span, ref = Math.max.apply(null, len), oth = len.slice(), at = null; oth.splice(len.indexOf(ref), 1); var n = Math.max(0, Math.floor(e.data.after / ref)), max = n + span / ref;
    while (++n <= max) { var t = n * ref, lo = 0, hi = 0, ok = true; for (var i = 0; i < oth.length; i++) { var x = t / oth[i], d = (Math.round(x) - x) * oth[i]; if (d < lo) lo = d; if (d > hi) hi = d; if (hi - lo > NEAR) { ok = false; break; } } if (ok) { at = t; break; } } postMessage(at); }
  function Meet(len) { var wk = null, me = { key: len.join(), at: null, done: false, stop: function () { if (wk) { wk.terminate(); wk = null; } },
    work: function (after) { if (wk || me.done && !(me.at != null && after > me.at + 1)) return; var u = URL.createObjectURL(new Blob(["onmessage=" + search], { type: "text/javascript" })); wk = new Worker(u); wk.onmessage = function (e) { me.at = e.data; me.done = true; me.stop(); URL.revokeObjectURL(u); }; wk.postMessage({ len: len, after: after, near: NEAR, span: YEARS * YR }); } }; return me; }
  AmbStage.add({ id: "tape-room", title: "The tape room", button: "Watch the tape room", say: "Every loop of tape, the notes on it, and why they never line up", fps: 60, build: function (s) {
    var g, tall, U, Vv, head, meet = null, words = true, hush = [], prevRun = null, gen = 0;
    s.toggle("Words", true, function (y) { words = y; }); s.last();
    function X(u, v) { return tall ? v : u; } function Y(u, v) { return tall ? U - u : v; }                   // u = along the tape (music, then head, then tapes), v = across
    function pitch(m) { var q = (Math.max(LO, Math.min(HI, m)) - LO) / (HI - LO); return tall ? 22 + q * (Vv - 44) : Vv - 96 - q * (Vv - 176); }
    function dot(u, v, r) { g.beginPath(); g.arc(X(u, v), Y(u, v), r, 0, 7); g.fill(); }
    function line(a, b, c, d) { g.beginPath(); g.moveTo(X(a, b), Y(a, b)); g.lineTo(X(c, d), Y(c, d)); g.stroke(); }
    function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
    // a place on tape i, d = distance since the head, along a flat loop whose left end is at the head
    function lay(L, i, n, maxLen) { var pad = tall ? 12 : 84, foot = tall ? 12 : 92, lane = (Vv - pad - foot) / n, r = Math.min(lane * .27, 26), avail = U - head - (tall ? 74 : 128), v = pad + lane * (i + .5), sp = (2 * (avail - 2 * r) + 2 * Math.PI * r) / maxLen, per = sp * L.len, st = Math.max(0, (per - 2 * Math.PI * r) / 2); return { r: r, v: v, st: st, per: per, lane: lane, end: head + 2 * r + st }; }
    function at(q, d) { d = (d % q.per + q.per) % q.per; var h = Math.PI * q.r / 2, cu = head + q.r, a; if (d < h) { a = d / q.r; return [cu - Math.cos(a) * q.r, q.v + Math.sin(a) * q.r]; } d -= h; if (d < q.st) return [cu + d, q.v + q.r]; d -= q.st; if (d < 2 * h) { a = d / q.r; return [cu + q.st + Math.sin(a) * q.r, q.v + Math.cos(a) * q.r]; } d -= 2 * h; if (d < q.st) return [cu + q.st - d, q.v - q.r]; d -= q.st; a = d / q.r; return [cu - Math.sin(a) * q.r, q.v - Math.cos(a) * q.r]; }
    function tape(q) { var c0 = head + q.r, c1 = c0 + q.st; g.beginPath(); for (var k = 0; k <= 24; k++) { var p = at(q, q.per * 0 + k / 24 * Math.PI * q.r / 2); k ? g.lineTo(X(p[0], p[1]), Y(p[0], p[1])) : g.moveTo(X(p[0], p[1]), Y(p[0], p[1])); } for (k = 0; k <= 24; k++) { p = [c1 + Math.sin(k / 24 * Math.PI) * q.r, q.v + Math.cos(k / 24 * Math.PI) * q.r]; g.lineTo(X(p[0], p[1]), Y(p[0], p[1])); } for (k = 0; k <= 24; k++) { p = [c0 - Math.sin(k / 24 * Math.PI / 2) * q.r, q.v - Math.cos(k / 24 * Math.PI / 2) * q.r]; g.lineTo(X(p[0], p[1]), Y(p[0], p[1])); } g.closePath(); }
    function text(t, u, v, col, size, al) { g.fillStyle = col; g.font = size + "px 'Roboto Flex',system-ui,sans-serif"; g.textAlign = al || "left"; g.fillText(t, X(u, v), Y(u, v)); }
    function wrap(t, x, y, max, lh, col, size, al) { g.fillStyle = col; g.font = size + "px 'Roboto Flex',system-ui,sans-serif"; g.textAlign = al || "left"; var L = [""]; t.split(" ").forEach(function (o) { var n = L[L.length - 1] ? L[L.length - 1] + " " + o : o; if (g.measureText(n).width > max) L.push(o); else L[L.length - 1] = n; }); L.forEach(function (l, i) { g.fillText(l, x, y + i * lh); }); return L.length; }
    return {
      resize: function () { tall = s.W < s.H; U = tall ? s.H : s.W; Vv = tall ? s.W : s.H; head = U * (tall ? .5 : .43); s.ui.style.right = tall ? "12px" : s.W - head + 12 + "px"; s.ui.style.justifyContent = tall ? "center" : "flex-start"; },
      open: function () { hush = []; }, close: function () { if (meet) { meet.stop(); meet = null; } },
      draw: function (s, dt) {
        g = s.g; var now = s.now, r = s.run, big = Math.max(13, Math.min(22, s.W / 70)), notes = AmbStage.notes, i, k;
        g.globalAlpha = 1; g.fillStyle = "#14110f"; g.fillRect(0, 0, s.W, s.H);
        // the noise: a low bank of mist under the music, its recent level drawn back through time
        hush.push([performance.now(), s.level.noise, s.level.drone]); while (hush.length && hush[0][0] < performance.now() - FLY * 1000) hush.shift();
        var speed = head / FLY, pn = performance.now(); var mg = g.createLinearGradient(X(0, 0), Y(0, 0), X(head, 0), Y(head, 0)); mg.addColorStop(0, "rgba(160,150,132,0)"); mg.addColorStop(.35, "rgba(160,150,132,.2)"); mg.addColorStop(1, "rgba(160,150,132,.26)"); g.fillStyle = mg; g.beginPath(); g.moveTo(X(head, tall ? 0 : Vv), Y(head, tall ? 0 : Vv));
        for (i = hush.length - 1; i >= 0; i -= Math.max(1, Math.floor(hush.length / 240))) { var u = head - (pn - hush[i][0]) / 1000 * speed, h = Math.min(1, Math.pow(hush[i][1] * 5, .6)) * Vv * .2; g.lineTo(X(u, tall ? h : Vv - h), Y(u, tall ? h : Vv - h)); }
        if (hush.length) { u = head - (pn - hush[0][0]) / 1000 * speed; g.lineTo(X(u, tall ? 0 : Vv), Y(u, tall ? 0 : Vv)); } g.closePath(); g.fill(); g.globalAlpha = 1;
        // the drone: one held line for each voice, as bright as that note is now (measured, so two close voices are seen to beat)
        if (r) r.drone().forEach(function (d) { var m = 69 + 12 * Math.log2(d.hz / 440), a = Math.min(1, s.band(d.hz) * 5); if (a < .02 || s.level.drone < 1e-4) return; var v = pitch(Math.max(LO, m)); g.strokeStyle = "#d8a35c"; g.globalAlpha = .12 + .6 * a; g.lineWidth = 1 + 5 * a; line(0, v, head, v); if (words && s.W > 700) { g.globalAlpha = .75; text(name(Math.round(m)), 14, v - 7, "#d8a35c", big * .8); } }); g.globalAlpha = 1;
        // the tapes
        var D = r && r.deck(), loops = D ? D.loops : [], maxLen = loops.reduce(function (a, L) { return Math.max(a, L.len); }, 1), Q = [];
        loops.forEach(function (L, i) {
          var q = lay(L, i, loops.length, maxLen), el = now - D.t0, lvl = Math.min(1, s.val("lg" + i, 1)) * Math.min(1, s.val("loopsLvl", 1)), on = lvl > .01 ? 1 : .3, col = INK[i]; Q[i] = q; var run = Math.max(0, s.calm ? Math.floor(el) : el);
          g.globalAlpha = on; tape(q); g.strokeStyle = "#54402f"; g.lineWidth = Math.max(4, q.r * .34); g.stroke(); g.strokeStyle = "#735942"; g.lineWidth = 1; g.stroke();
          var sp = q.per / L.len, z = at(q, run * sp), z2 = at(q, run * sp + 5); g.strokeStyle = "#fffaf0"; g.lineWidth = 3; var du = z2[0] - z[0], dv = z2[1] - z[1], l = Math.hypot(du, dv) || 1, w2 = Math.max(6, q.r * .38); line(z[0] - dv / l * w2, z[1] + du / l * w2, z[0] + dv / l * w2, z[1] - du / l * w2);   // the splice: where the loop begins
          L.ev.forEach(function (e) { var since = run - e.at, p = at(q, since * sp), ph = ((since % L.len) + L.len) % L.len, soon = el < e.at ? 0 : Math.max(0, 1 - ph / 2.5); g.fillStyle = col; g.globalAlpha = on * .25 * soon; if (soon && !s.calm) dot(p[0], p[1], q.r * .5 + 14 * soon); g.globalAlpha = on; dot(p[0], p[1], Math.max(4, q.r * (.26 + .2 * e.v)) * (1 + .5 * soon)); });
          if (words) { var round = el < 0 ? 1 : Math.floor(el / L.len) + 1; g.globalAlpha = on; if (tall) { if (q.lane > 34) { text(L.len.toFixed(q.lane > 44 ? 1 : 0) + (q.lane > 52 ? " s" : ""), q.end + 12, q.v, col, Math.min(14, q.lane / 3), "center"); } } else { text(L.len.toFixed(1) + " s", q.end + 12, q.v + big * .1, col, big); text("round " + round, q.end + 12, q.v + big * 1.05, "#a3998a", big * .74); } }
        }); g.globalAlpha = 1;
        // the head
        g.strokeStyle = "#fff3d9"; g.globalAlpha = .1; g.lineWidth = 13; if (D) line(head, tall ? 0 : 66, head, tall ? Vv : Vv - 74); g.globalAlpha = .85; g.lineWidth = 2; if (D) line(head, tall ? 0 : 66, head, tall ? Vv : Vv - 74); g.globalAlpha = 1;
        // the music: every note that sounded, from its tape to its pitch, then away
        for (i = notes.length - 1; i >= 0; i--) { var n = notes[i], a = now - n.t; if (a < 0) continue; if (a > FLY) { if (a > FLY + 5) break; continue; }
          var v1 = pitch(n.m), v0 = n.src === "loop" && Q[n.i] ? Q[n.i].v : v1, f = ease(a / 2.6), vv = v0 + (v1 - v0) * f, uu = head - a * speed, fade = Math.pow(1 - a / FLY, 1.1), col2 = n.src === "loop" ? INK[n.i % 9] : n.src === "cell" ? CELL : LONG, ring = Math.min(a, 1.5 + n.v * 5) * speed, rr = Math.max(3, Math.min(s.W, s.H) * (.004 + .009 * n.v));
          g.strokeStyle = g.fillStyle = col2; g.lineCap = "round"; g.globalAlpha = .34 * fade; g.lineWidth = rr * 1.3; if (f >= 1 || a * speed > 4) { g.beginPath(); for (k = 0; k <= 10; k++) { var b = Math.max(0, a - ring / speed * k / 10), vb = v0 + (v1 - v0) * ease(b / 2.6); k ? g.lineTo(X(head - b * speed, vb), Y(head - b * speed, vb)) : g.moveTo(X(uu, vv), Y(uu, vv)); } g.stroke(); }
          g.globalAlpha = .3 + .7 * fade; dot(uu, vv, rr);
          if (a < 1.6 && !s.calm) { g.globalAlpha = .6 * (1 - a / 1.6); g.lineWidth = 2; g.beginPath(); g.arc(X(head, v0), Y(head, v0), rr + 46 * Math.sqrt(a / 1.6), 0, 7); g.stroke(); }
          if (words && a > .3 && a < 9) { g.globalAlpha = Math.min(1, (a - .3) * 2, (9 - a) / 3); text(name(n.m), uu - (tall ? -rr - 8 : 0), vv - (tall ? 0 : rr + 8), col2, big, "center"); } g.lineCap = "butt"; } g.globalAlpha = 1;
        // the words
        if (D && loops.length) { var lens = loops.map(function (L) { return L.len; }); var gone = Math.max(0, now - D.t0); if (!meet || meet.key !== lens.join() || meet.t0 !== D.t0) { if (meet) meet.stop(); meet = Meet(lens); meet.t0 = D.t0; } meet.work(gone); s.meet = meet; s.gone = gone; }
        if (words) { var top = tall ? null : 40;
          if (!tall) { text("What you hear", 24, top, "#f0e8d8", big * 1.15); text(loops.length > 1 ? "What makes it: " + loops.length + " loops of tape, all running at one speed" : "What makes it: one loop of tape", head + 14, top, "#f0e8d8", big * 1.15); }
          var say = !D ? "Press Play." : loops.length < 2 ? "One loop on its own comes round the same every " + far(loops[0].len) + "." : (function () { var p = "All the tapes began together at the white marks, " + ago(gone) + " ago. "; return p + (meet.at != null && meet.at - gone < .5 ? "They are together now." : meet.at != null ? "They will next begin together in " + (meet.at - gone > 5400 ? "about " : "") + far(Math.max(1, meet.at - gone)) + "." : meet.done ? "They will not begin together again in the next " + YEARS + " years." : "Working out when they will again…"); })();
          s.say = say; s.cv.setAttribute("aria-label", say);
          if (tall) { var up = s.box.classList.contains("vz-alone") ? 0 : s.ui.offsetHeight + 4; g.globalAlpha = .85; g.fillStyle = "#14110f"; g.fillRect(0, s.H - 96 - up, s.W, 96 + up); g.globalAlpha = 1; wrap(say, 16, s.H - 70 - up, s.W - 32, 20, "#f0e8d8", 15); } else { wrap(say, head + 14, s.H - 44, s.W - head - 30, big * 1.35, "#f0e8d8", big); } }
      } }; } });
})();
