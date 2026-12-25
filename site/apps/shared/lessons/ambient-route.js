// ambient-route.js — the Ambient Generator's routing picture (AmbientRoute.attach(w, parts)). Every source reaches four places (straight out, reverb,
// tape echo, fancy delay), each by its own send: controls "sd" + Drone | Loops | Cell | Noise | Chimes | Bell + D | R | E | F, made in ambient-kit.js, 1 = as it
// always was; sdEchoR and sdFancyR are the two delays' way into the reverb. A line is as thick as what goes along it now. The traces are the last 6 s
// of each part's level, so a chopped one shows. run.nodes() = the points that are measured.
(function () {
  "use strict";
  var AR = window.AmbientRoute = {}, SRC = [["Drone", "Drone"], ["Loops", "Loops"], ["Cell", "Cell"], ["Noise", "Noise"], ["Chimes", "Wind chimes"], ["Bell", "Struck bell"]], DST = [["D", "Straight out"], ["R", "Reverb"], ["E", "Tape echo"], ["F", "Fancy delay"]];
  AR.SRC = SRC; AR.DST = DST;
  AR.attach = function (w, parts) {
    var el = SynthKit.kit.el, button = SynthKit.kit.button, box = parts.boxes.route; if (!box) return; var NS = "http://www.w3.org/2000/svg";
    var home = box, orig = box = el("div", "amb-rt0"), views = null; home.appendChild(box); var wrap = el("div", "amb-rtw"), svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 820 384"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Signal flow: each source goes straight out, to the reverb, the tape echo and the fancy delay; the table below has the amounts"); wrap.appendChild(svg); box.appendChild(wrap);
    function mk(t, o, txt) { var e = document.createElementNS(NS, t); Object.keys(o).forEach(function (k) { e.setAttribute(k, o[k]); }); if (txt) e.textContent = txt; svg.appendChild(e); return e; }
    var C = { D: "#b7b5ac", R: "#57c9ba", E: "#e0a44a", F: "#e07bb0" }, lines = [], N = {};
    function pos(id, x, y, wd, label, col) { N[id] = { x: x, y: y, w: wd, label: label, col: col || "#50555a" }; }
    SRC.forEach(function (s, i) { pos(s[0], 8, 22 + i * 57, 108, s[1]); }); pos("E", 300, 22, 130, "Tape echo", C.E); pos("F", 300, 110, 130, "Fancy delay", C.F); pos("R", 420, 212, 130, "Reverb", C.R); pos("S", 250, 258, 110, "Shimmer", C.R); pos("D", 440, 300, 110, "Straight out", C.D); pos("comp", 612, 150, 100, "Compressor"); pos("lim", 742, 150, 72, "Limiter");
    function line(a, b, col, lev) { var p = N[a], q = N[b], x1 = p.x + p.w, y1 = p.y + 17, x2 = q.x, y2 = q.y + 17, m = Math.max(30, Math.abs(x2 - x1) / 2); lines.push({ e: mk("path", { d: "M" + x1 + " " + y1 + "C" + (x1 + m) + " " + y1 + " " + (x2 - m) + " " + y2 + " " + x2 + " " + y2, fill: "none", stroke: col, "stroke-width": 1, "stroke-linecap": "round" }), f: lev }); }
    function c(k) { return w.modValue && w.modTargets.some(function (t) { return t.k === k; }) ? w.modValue(k) : w.c[k] ? w.c[k].value : 0; }
    SRC.forEach(function (s) { DST.forEach(function (d) { if (!w.c["sd" + s[0] + d[0]]) return; line(s[0], d[0], C[d[0]], function () { var k = "sd" + s[0] + d[0], v = lev[s[0]] * w.c[k].value; return d[0] === "E" ? v * c("echo") : d[0] === "F" ? (w.P.f2 === "off" ? 0 : v * c("f2mix")) : v; }); }); });
    line("E", "R", C.E, function () { return lev.E * w.c.sdEchoR.value; }); if (w.c.sdFancyR) line("F", "R", C.F, function () { return lev.F * w.c.sdFancyR.value; });
    line("E", "comp", C.E, function () { return lev.E; }); line("F", "comp", C.F, function () { return lev.F; }); line("R", "comp", C.R, function () { return lev.R * c("verb"); }); line("D", "comp", C.D, function () { return lev.D; }); line("comp", "lim", C.D, function () { return lev.comp; });
    if (w.c.shim) { line("S", "R", C.R, function () { return lev.S; }); lines.push({ e: mk("path", { d: "M550 236C600 290 560 296 470 296C420 296 240 330 225 296C220 284 236 276 250 276", fill: "none", stroke: C.R, "stroke-width": 1, "stroke-dasharray": "5 4" }), f: function () { return lev.R * c("shim"); } }); }
    var lev = {}, hist = {}; Object.keys(N).forEach(function (id) { var n = N[id]; lev[id] = 0; hist[id] = []; mk("rect", { x: n.x, y: n.y, width: n.w, height: 48, rx: 3, fill: "#17191b", stroke: n.col, "stroke-width": 1.5 }); mk("text", { x: n.x + 6, y: n.y + 14, fill: "#f0ede4", "font-size": 12 }, n.label); n.tr = mk("polyline", { fill: "none", stroke: n.col === "#50555a" ? "#57c9ba" : n.col, "stroke-width": 1.3 }); n.gr = /comp|lim/.test(id) ? mk("text", { x: n.x, y: n.y + 64, fill: "#f0ede4", "font-size": 12 }) : null; });
    mk("text", { x: 8, y: 376, fill: "#b7b5ac", "font-size": 12 }, "Every path has its own Drive, set by the one knob. Brightness sits between the compressor and the limiter.");
    var T = el("div", "amb-rtt"); box.appendChild(T); function sl(k, name, row) { var ctl = w.c[k], l = el("label", "amb-rts"), r = el("input"), o = el("output"); if (!ctl) { row.appendChild(el("span")); return; } r.type = "range"; r.min = 0; r.max = 1.5; r.step = .01; r.setAttribute("aria-label", name); l.appendChild(r); l.appendChild(o); row.appendChild(l); r.oninput = function () { ctl.set(+r.value); show(); }; r.ondblclick = function () { ctl.set(1); show(); };
      function show() { var p = Math.round(ctl.value * 100); if (document.activeElement !== r || Math.abs(r.value - ctl.value) > .006) r.value = ctl.value; o.textContent = p ? p + "%" : "off"; } paints.push(show); show(); }
    var paints = [], hd = el("div", "amb-rtr amb-rth"); hd.appendChild(el("span")); DST.forEach(function (d) { var x = el("span", "", d[1]); x.style.color = C[d[0]]; hd.appendChild(x); }); T.appendChild(hd);
    SRC.forEach(function (s) { var r = el("div", "amb-rtr"); r.appendChild(el("strong", "", s[1])); DST.forEach(function (d) { sl("sd" + s[0] + d[0], s[1] + " to " + d[1], r); }); T.appendChild(r); });
    [["Tape echo", "sdEchoR"], ["Fancy delay", "sdFancyR"]].forEach(function (x) { if (!w.c[x[1]]) return; var r = el("div", "amb-rtr"); r.appendChild(el("strong", "", x[0])); r.appendChild(el("span")); sl(x[1], x[0] + " to Reverb", r); T.appendChild(r); });
    box = home; if (window.AmbientRouteViews) views = AmbientRouteViews.attach(w, home, orig, { lev: lev, SRC: SRC, DST: DST });   // other ways to show the same sends
    var b = el("div", "sk-presets"); box.appendChild(b); button(b, "Noise: straight out only", function () { ["R", "E", "F"].forEach(function (d) { if (w.c["sdNoise" + d]) w.c["sdNoise" + d].set(0); }); }, "btn-outline-primary"); button(b, "All sends to 100%", function () { Object.keys(w.c).forEach(function (k) { if (/^sd[A-Z]/.test(k)) w.c[k].set(1); }); });
    var health = el("div", "amb-cue-n"); box.appendChild(health);
    var run0 = null, an = {}, buf = new Float32Array(1024), late = 0, last = 0;
    function tap() { var r = w.run(); if (r !== run0) { run0 = r; an = {}; late = 0; last = 0; } if (!r) return; var n = r.nodes(); Object.keys(n).forEach(function (k) { if (an[k] || !n[k]) return; var a = r.ctx.createAnalyser(); a.fftSize = 1024; n[k].connect(a); an[k] = a; }); }
        setInterval(function () {
      var r = w.run(), now = performance.now(); if (r && !document.hidden) { if (last && now - last > 260) late++; last = now; } else last = 0;
      if (!home.clientWidth) return; tap(); paints.forEach(function (f) { f(); });
      Object.keys(N).forEach(function (id) { var a = an[id], x = 0; if (a && r) { a.getFloatTimeDomainData(buf); for (var i = 0; i < 1024; i++) x += buf[i] * buf[i]; x = Math.sqrt(x / 1024); } lev[id] = x; var h = hist[id]; h.push(x); if (h.length > 120) h.shift(); var n = N[id];
        n.tr.setAttribute("points", h.map(function (v, i) { var y = v < 1e-5 ? 0 : Math.max(0, 1 + Math.log10(v) / 3.2); return (n.x + 4 + i * (n.w - 8) / 119).toFixed(1) + "," + (n.y + 45 - Math.min(1, y) * 26).toFixed(1); }).join(" ")); });
      lines.forEach(function (l) { var v = l.f(), t = v < 1e-5 ? 0 : Math.max(0, 1 + Math.log10(v) / 3.2); l.e.setAttribute("stroke-width", (.6 + 8 * Math.min(1, t)).toFixed(1)); l.e.setAttribute("opacity", (.18 + .62 * Math.min(1, t * 1.3)).toFixed(2)); });
      if (views) views.paint();
      if (r) { var g = r.reduction(); N.comp.gr.textContent = "down " + (-g[0]).toFixed(1) + " dB"; N.lim.gr.textContent = (-g[1]).toFixed(1) + " dB"; var ps = r.ctx.playbackStats, u = ps && (ps.underrunEvents != null ? ps.underrunEvents : ps.fallbackFramesEvents); health.textContent = (u != null ? "Audio gaps so far: " + u + " (gaps mean the computer could not keep up). " : "This browser does not report audio gaps. ") + "Late moments on the page: " + late + "."; }
    }, 50);
  };
  var s = document.createElement("style");
  s.textContent = ".amb-rtw{overflow-x:auto;background:#222528;border-radius:4px}.amb-rtw svg{display:block;width:100%;min-width:600px;font-family:var(--font-mono)}.amb-rtt{margin:.5rem 0}.amb-rtr{display:grid;grid-template-columns:6.5rem repeat(4,minmax(0,1fr));gap:.3rem .6rem;align-items:center;border-bottom:1px solid var(--site-border);padding:.15rem 0;font-size:.85rem}.amb-rts{display:flex;gap:.4rem;align-items:center;margin:0;min-width:0}.amb-rts input{flex:1;min-width:0;accent-color:#57c9ba}.amb-rts output{width:2.8rem;font-size:.75rem}" +
    ".amb-tabs .amb-rtr{grid-template-columns:4.4rem repeat(4,minmax(0,1fr));gap:.2rem;font-size:.75rem}.amb-tabs .amb-rts{flex-direction:column;gap:0}.amb-tabs .amb-rts input{width:100%;height:34px;touch-action:pan-y}.amb-tabs .amb-rts output{width:auto}.amb-syn .amb-route>summary{display:none}";
  document.head.appendChild(s);
})();
