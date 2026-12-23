// ambient-mod.js — the Ambient Generator's LFOs (load before ambient-kit.js). Eight LFOs, any of them on any number of settings.
//   AmbientMod.value(shape, ph, seed)   one LFO's value (-1..1) at phase ph (in cycles, counted on past 1). Every shape, Drift too,
//                                        depends only on ph, so the pictures can look back and ahead by stepping a copy.
//   AmbientMod.Engine(cfg)               cfg() -> { lfos: [{ s, r, p, uni }], routes: [{ l, k, d }], amt }; step(dt) moves the
//                                        phases and refills .vals (per LFO) and .mod (per target: the sum of value * depth).
//   AmbientMod.panel(w, box, api)        the editor (one LFO at a time, the amounts table) and three pictures: circle and wave,
//                                        circles on circles (the sum on one setting), the orbit (one setting against another; red, green, blue
//                                        and thickness are four more: a moved setting, an LFO by itself, or how slowly the point
//                                        moves. Kept in localStorage "amb-orbit": a way of looking, not part of a preset).
// Depth 1 = 100% = the target's `span` each way (half a slider's range; 2.5 octaves for a filter). Depths run to +-3 (300%).
// Targets spd0..spd7 are the LFOs' own speeds (100% = 2 octaves: four times as fast or slow).
(function () {
  "use strict";
  var N = 8, COL = ["#1b7f79", "#c2412d", "#5b5fc7", "#b07d00", "#b0307f", "#3f7d20", "#2477b3", "#80552b"], M = window.AmbientMod = { N: N, COL: COL };
  var SHAPES = M.SHAPES = [["sine", "Sine"], ["tri", "Triangle"], ["drift", "Drift (smooth random)"], ["ramp", "Rise"], ["fall", "Fall"], ["soft", "Soft square"], ["pink", "1/f (wanders, with jumps)"]];
  function hash(n, seed) { var x = (Math.imul(n | 0, 374761393) + Math.imul(seed + 1, 668265263)) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); x ^= x >>> 16; return (x >>> 0) / 2147483648 - 1; }
  // 1/f noise by Voss's method: five random values added up, the k-th renewed every 2^k steps (a function of the step number only)
  // (row keys spread apart: from one hash, neighbouring rows were correlated and the spectrum came out too flat)
  function voss(n, seed) { for (var k = 0, y = 0; k < 5; k++) y += hash(Math.floor(n / (1 << k)) * 7919 + k * 104729, 100 + seed * 8); return Math.max(-1, Math.min(1, y * .4)); }
  M.value = function (s, ph, seed) {
    var n = Math.floor(ph), f = ph - n;
    if (s === "tri") return 1 - 4 * Math.abs(((f + .25) % 1) - .5);
    if (s === "ramp") return f * 2 - 1;
    if (s === "fall") return 1 - f * 2;
    if (s === "soft") return Math.tanh(4 * Math.sin(2 * Math.PI * ph)) / Math.tanh(4);
    if (s === "drift") { var a = hash(n, seed), b = hash(n + 1, seed); return a + (b - a) * f * f * (3 - 2 * f); }
    if (s === "pink") { var u = voss(n, seed), v1 = voss(n + 1, seed); return u + (v1 - u) * f * f * (3 - 2 * f); }
    return Math.sin(2 * Math.PI * ph);
  };
  M.Engine = function (cfg, ph) {
    var e = { ph: ph ? ph.slice() : [0, 0, 0, 0, 0, 0, 0, 0], vals: [0, 0, 0, 0, 0, 0, 0, 0], mod: {} };
    e.read = function () {
      var c = cfg(), i, r; e.mod = {};
      for (i = 0; i < N; i++) { var L = c.lfos[i], v = M.value(L.s, e.ph[i] + L.p, i); e.vals[i] = L.uni ? (v + 1) / 2 : v; }
      for (i = 0; i < c.routes.length; i++) { r = c.routes[i]; e.mod[r.k] = (e.mod[r.k] || 0) + e.vals[r.l] * r.d * c.amt; }
      return e;
    };
    e.step = function (dt) { var c = cfg(); for (var i = 0; i < N; i++) { var m = e.mod["spd" + i]; e.ph[i] += dt / Math.max(.5, c.lfos[i].r) * (m ? Math.pow(2, 2 * Math.max(-3, Math.min(3, m))) : 1); } return e.read(); };
    e.clone = function () { return M.Engine(cfg, e.ph); };
    return e.read();
  };
  // when a set of cycles lines up again (whole seconds), or null
  M.meet = function (rs) { function gcd(a, b) { return b ? gcd(b, a % b) : a; } return rs.map(function (r) { return Math.max(1, Math.round(r)); }).reduce(function (a, b) { return a / gcd(a, b) * b; }, 1); };
  function dur(s) { return s < 90 ? Math.round(s) + " s" : s < 5400 ? +(s / 60).toFixed(1) + " min" : s < 172800 ? +(s / 3600).toFixed(1) + " hours" : s < 6e7 ? Math.round(s / 86400) + " days" : Math.round(s / 31557600).toLocaleString() + " years"; }
  M.dur = dur;

  M.panel = function (w, box, api) {
    var K = SynthKit.kit, el = K.el, T = api.targets, sel = 0, shown = {}, sim = M.Engine(api.cfg), speed = 1, shownT = "cutoff", ox = "cutoff", oy = "scan";
    function find(k) { return T.filter(function (t) { return t.k === k; })[0]; }
    function name(k) { var t = find(k); return t ? t.label : k; }
    function route(l, k) { return w.P.routes.filter(function (r) { return r.l === l && r.k === k; })[0]; }
    // ---- one LFO at a time
    var tabs = el("div", "amb-mt"); box.appendChild(tabs); var cards = [], tb = [];
    for (var i = 0; i < N; i++) (function (i) {
      var b = el("button", "amb-mtab"); b.type = "button"; b.style.setProperty("--lc", COL[i]); b.onclick = function () { pickL(i); }; tabs.appendChild(b); tb.push(b);
      var c = el("div", "sk-ctls amb-lfor"); box.appendChild(c); cards.push(c);
      w.pick("l" + i + "s", "Shape", SHAPES, ["sine", "tri", "drift", "sine", "sine", "drift", "sine", "tri"][i], c);
      w.num("l" + i + "r", { label: "One cycle every", min: 2, max: 600, log: true, value: [40, 97, 230, 61, 143, 31, 17, 401][i], fmt: function (v) { return v < 60 ? (v < 10 ? v.toFixed(1) : Math.round(v)) + " s" : (v / 60).toFixed(1) + " min"; } }, c);
      w.num("l" + i + "p", { label: "Starts at", min: 0, max: 1, step: .01, value: 0, fmt: function (v) { return Math.round(v * 360) + "°"; } }, c);
      w.pick("l" + i + "u", "Moves", [["both", "Both ways"], ["up", "One way only"]], "both", c);
    })(i);
    var glob = el("div", "sk-ctls"); box.insertBefore(glob, tabs);
    w.num("lfoAmt", { label: "All LFOs: amount", min: 0, max: 2, step: .01, value: 1, fmt: function (v) { return v < .01 ? "still" : Math.round(v * 100) + "%"; } }, glob);
    function pickL(i) { sel = i; tb.forEach(function (b, j) { var n = w.P.routes.filter(function (r) { return r.l === j; }).length; b.textContent = "LFO " + (j + 1) + (n ? " · " + n : ""); b.title = n ? "moves " + n + " setting" + (n > 1 ? "s" : "") : "not assigned"; b.setAttribute("aria-pressed", j === i); b.classList.toggle("sk-on", j === i); cards[j].hidden = j !== i; }); }
    // ---- the amounts: a row for each setting that something moves, a column for each LFO
    var add = el("select", "amb-madd"); add.setAttribute("aria-label", "Add a setting for the LFOs to move"); var wrap = el("div", "amb-mw"), tbl = el("table", "amb-mtx"); wrap.appendChild(tbl);
    box.appendChild(el("p", "sk-info", "Type an amount in percent (minus turns it upside down, up to ±300). 100% moves a setting half its range each way; empty is off. Amounts on one row add up.")); box.appendChild(wrap); box.appendChild(add);
    function setRoute(l, k, d) { var r = route(l, k); d = Math.max(-3, Math.min(3, d || 0)); if (!d) { if (r) w.P.routes.splice(w.P.routes.indexOf(r), 1); } else if (r) r.d = d; else w.P.routes.push({ l: l, k: k, d: d }); }
    w.setRoute = function (l, k, d) { if (!(l >= 0 && l < N) || !find(k)) return; setRoute(l, k, d); w.renderRoutes(); };
    w.renderRoutes = function () {
      w.P.routes.forEach(function (r) { shown[r.k] = 1; }); tbl.innerHTML = ""; add.innerHTML = "";
      var tr = el("tr"); tr.appendChild(el("th", "", "Setting")); for (var i = 0; i < N; i++) { var th = el("th", "", "" + (i + 1)); th.style.color = COL[i]; th.scope = "col"; tr.appendChild(th); } tr.appendChild(el("th")); tbl.appendChild(tr);
      T.forEach(function (t) { if (!shown[t.k] || (t.hide && t.hide() && !w.P.routes.some(function (r) { return r.k === t.k; }))) return; var row = el("tr"), th = el("th", "", t.label); th.scope = "row"; row.appendChild(th);
        for (var i = 0; i < N; i++) (function (i) { var td = el("td"), x = el("input"), r = route(i, t.k); x.type = "number"; x.min = -300; x.max = 300; x.step = 1; x.value = r ? Math.round(r.d * 100) : ""; x.setAttribute("aria-label", "LFO " + (i + 1) + " on " + t.label + ", percent"); x.style.borderBottomColor = r ? COL[i] : "";
          x.addEventListener("input", function () { setRoute(i, t.k, x.value / 100); x.style.borderBottomColor = +x.value ? COL[i] : ""; pickL(sel); menus(); });
          x.addEventListener("change", function () { var q = route(i, t.k); x.value = q ? Math.round(q.d * 100) : ""; }); td.appendChild(x); row.appendChild(td); })(i);
        var td = el("td"), b = el("button", "btn btn-sm btn-link", "✕"); b.type = "button"; b.title = "Take every LFO off " + t.label; b.setAttribute("aria-label", b.title); b.onclick = function () { w.P.routes = w.P.routes.filter(function (r) { return r.k !== t.k; }); delete shown[t.k]; w.renderRoutes(); }; td.appendChild(b); row.appendChild(td); tbl.appendChild(row); });
      var o0 = el("option", "", "+ Add a setting…"); o0.value = ""; add.appendChild(o0); var gs = {};
      T.forEach(function (t) { if (shown[t.k] || (t.hide && t.hide())) return; var g = gs[t.g]; if (!g) { g = gs[t.g] = el("optgroup"); g.label = t.g; add.appendChild(g); } var o = el("option", "", t.label); o.value = t.k; g.appendChild(o); });
      pickL(sel); menus();
    };
    add.onchange = function () { if (!add.value) return; var k = add.value; shown[k] = 1; if (!route(sel, k)) setRoute(sel, k, .25); w.renderRoutes(); };
    // ---- the pictures
    function fig(h, cap) { var f = el("figure", "amb-mf"), c = el("canvas", "sk-plot"), p = el("figcaption", "", cap); c.style.height = h + "px"; c.setAttribute("role", "img"); c.setAttribute("aria-label", cap); f.appendChild(p); f.appendChild(c); box.appendChild(f); f.c = c; return f; }
    function menu(box, lab, on) { var l = el("label", "sk-c", ""), s = el("select"); l.appendChild(el("span", "sk-cl", lab)); l.appendChild(s); s.onchange = function () { on(s.value); }; box.appendChild(l); return s; }
    var tools = el("div", "amb-cue"); box.appendChild(tools);
    var sp = menu(tools, "Watch at", function (v) { speed = +v; sim = (speed === 1 && api.live() || sim).clone(); });
    [[1, "real speed"], [10, "10 × faster"], [60, "60 × faster"]].forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; sp.appendChild(x); });
    var cost = el("span", "amb-cue-n", ""); tools.appendChild(cost);
    var f1 = fig(170, "The chosen LFO. A point goes round the circle; its height is the wave."), f2 = fig(230, "Circles on circles. Each LFO on this setting is a circle as big as its amount, riding on the tip of the one before. The last tip's height is how far the setting has moved; dashed lines are the ends of its range.");
    var s2 = menu(f2, "Setting", function (v) { shownT = v; meets(); }); f2.insertBefore(s2.parentNode, f2.c); var meet = el("p", "sk-info"); f2.appendChild(meet);
    var f3 = fig(400, "The orbit. One setting across, another up: where the pair has been (bright) and where it is going (faint). Four more movements are its red, green, blue and thickness: two strands that cross in different colours are different moments of the sound."), axes = el("div", "amb-cue"); f3.insertBefore(axes, f3.c);
    var sx = menu(axes, "Across", function (v) { ox = v; }), sy = menu(axes, "Up", function (v) { oy = v; });
    f3.c.style.background = "#0c0d12"; f3.classList.add("amb-orb");
    // red, green, blue, thickness: each has a menu, and a bar showing where it is now
    var DIM = [["r", "Red", "l1", "#ff5a4f"], ["g", "Green", "l3", "#4fe07a"], ["b", "Blue", "l5", "#6b9bff"], ["w", "Thickness", "slow", "#e8e4d8"]], dim = {}, dims = el("div", "amb-cue"), saved = {};
    try { saved = JSON.parse(localStorage.getItem("amb-orbit")) || {}; } catch (e) {} f3.insertBefore(dims, f3.c);
    function keep() { var o = {}; DIM.forEach(function (d) { o[d[0]] = dim[d[0]].v; }); try { localStorage.setItem("amb-orbit", JSON.stringify(o)); } catch (e) {} }
    DIM.forEach(function (d) { var x = dim[d[0]] = { v: typeof saved[d[0]] === "string" ? saved[d[0]] : d[2] }; x.s = menu(dims, d[1], function (v) { x.v = v; keep(); }); x.m = el("i", "amb-orm"); x.m.style.setProperty("--oc", d[3]); x.s.parentNode.appendChild(x.m); });
    function fillDims(ks) { DIM.forEach(function (d) { var x = dim[d[0]], s = x.s; s.innerHTML = ""; function grp(n, a) { if (!a.length) return; var g = el("optgroup"); g.label = n; a.forEach(function (o) { var e = el("option", "", o[1]); e.value = o[0]; g.appendChild(e); }); s.appendChild(g); }
      grp("The picture", [["full", "Always full"], ["none", "Always none"], ["slow", "More when it moves slowly"], ["fast", "More when it moves fast"]]); grp("Settings that move", ks.map(function (k) { return ["t:" + k, name(k)]; }));
      grp("One LFO by itself", COL.map(function (c, i) { return ["l" + i, "LFO " + (i + 1)]; })); s.value = x.v; if (s.selectedIndex < 0) s.value = d[2]; }); }
    function menus() { var ks = T.filter(function (t) { return w.P.routes.some(function (r) { return r.k === t.k; }); }).map(function (t) { return t.k; });
      function fill(s, v, d) { s.innerHTML = ""; ks.forEach(function (k) { var o = el("option", "", name(k)); o.value = k; s.appendChild(o); }); if (ks.indexOf(v) < 0) v = ks[Math.min(d, ks.length - 1)] || ""; s.value = v; return v; }
      fillDims(ks); shownT = fill(s2, shownT, 0); ox = fill(sx, ox, 0); oy = fill(sy, oy, 1);
      meets(); }
    function meets() { var rs = w.P.routes.filter(function (r) { return r.k === shownT; }), ls = rs.map(function (r) { return r.l; });
      var t = !ls.length ? "" : ls.some(function (l) { return /drift|pink/.test(w.P["l" + l + "s"]) || w.P.routes.some(function (r) { return r.k === "spd" + l; }); }) ? "A Drift or 1/f, or an LFO whose speed is moved, means this never repeats on a schedule." :
        "Cycles of " + ls.map(function (l) { return Math.round(w.P["l" + l + "r"]) + " s"; }).join(" and ") + ": the same movement comes round again after " + dur(M.meet(ls.map(function (l) { return w.P["l" + l + "r"]; }))) + " (to the nearest second)."; if (t !== meet.textContent) meet.textContent = t; }
    box.addEventListener("input", function (e) { if (e.target.type === "range") menus(); }); box.addEventListener("change", function (e) { if (e.target.tagName === "SELECT" && cards.some(function (c) { return c.contains(e.target); })) menus(); });
    function ctx(c) { var r = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight; if (!W) return null; if (c.width !== Math.round(W * r)) { c.width = Math.round(W * r); c.height = Math.round(H * r); } var g = c.getContext("2d"); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); g.font = "11px sans-serif"; return { g: g, W: W, H: H }; }
    function line(g, x, y, a, b, col, lw, dash) { g.strokeStyle = col; g.lineWidth = lw || 1; g.setLineDash(dash || []); g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke(); g.setLineDash([]); }
    function dot(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    // a point's x on its circle = the same wave a quarter of a cycle on: a sine gives a circle, a triangle a diamond
    function pt(L, ph, i) { return [M.value(L.s, ph + .25 + L.p, i), M.value(L.s, ph + L.p, i)]; }
    function back(e, span, n, fn) { var c = e.clone(); fn(0, c); for (var j = 1; j <= n; j++) { c.step(-span / n); fn(j / n, c); } }
    function draw(e) {
      var cs = getComputedStyle(document.body), ink = cs.getPropertyValue("--site-ink-2") || "#777", c = api.cfg(), q, g, i;
      if ((q = ctx(f1.c))) { g = q.g; var L = c.lfos[sel], R = q.H / 2 - 14, cx = R + 14, cy = q.H / 2, x0 = cx + R + 26, Y = function (v) { return cy - v * R; }, p = pt(L, e.ph[sel], sel);
        line(g, 8, cy, q.W, cy, ink, .5); line(g, cx, cy - R, cx, cy + R, ink, .5); line(g, x0, cy - R, x0, cy + R, ink, .5);
        g.strokeStyle = ink; g.lineWidth = 1; g.beginPath(); for (i = 0; i <= 160; i++) { var z = pt(L, Math.floor(e.ph[sel]) + i / 160, sel); g[i ? "lineTo" : "moveTo"](cx + z[0] * R, Y(z[1])); } g.stroke();
        g.strokeStyle = COL[sel]; g.lineWidth = 2; g.beginPath(); for (i = 0; i <= 300; i++) { var ph = e.ph[sel] - i / 300 * 2; g[i ? "lineTo" : "moveTo"](x0 + (q.W - x0 - 6) * i / 300, Y(M.value(L.s, ph + L.p, sel))); } g.stroke();
        line(g, cx, cy, cx + p[0] * R, Y(p[1]), COL[sel], 2); line(g, cx + p[0] * R, Y(p[1]), x0, Y(p[1]), COL[sel], 1, [3, 3]); dot(g, cx + p[0] * R, Y(p[1]), 5, COL[sel]); dot(g, x0, Y(p[1]), 5, COL[sel]);
        g.fillStyle = ink; g.fillText("now", x0 + 4, 11); g.fillText("two cycles ago →", q.W - 92, 11); }
      if ((q = ctx(f2.c)) && shownT) { g = q.g; var rs = w.P.routes.filter(function (r) { return r.k === shownT; }).sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); }), sum = rs.reduce(function (s, r) { return s + Math.abs(r.d * c.amt) * (c.lfos[r.l].uni ? 1 : 1); }, 0);
        var lim = api.limits(shownT), full = Math.max(.02, sum), R2 = Math.min(q.H / 2 - 14, q.W * .22), cx2 = R2 + 14, cy2 = q.H / 2, xw = cx2 + R2 + 26, sc = R2 / full, x = cx2, y = cy2;
        line(g, 8, cy2, q.W, cy2, ink, .5); line(g, xw, 6, xw, q.H - 6, ink, .5);
        lim.forEach(function (m) { if (Math.abs(m) <= full * 1.05) line(g, xw, cy2 - m * sc, q.W, cy2 - m * sc, "#c2412d", 1, [6, 4]); });
        rs.forEach(function (r) { var L = c.lfos[r.l], d = r.d * c.amt * (L.uni ? .5 : 1), p = pt(L, e.ph[r.l], r.l), rad = Math.abs(d) * sc; if (L.uni) y -= d * sc;
          g.strokeStyle = COL[r.l]; g.globalAlpha = .55; g.lineWidth = 1; g.beginPath(); for (var j = 0; j <= 96; j++) { var z = pt(L, Math.floor(e.ph[r.l]) + j / 96, r.l); g[j ? "lineTo" : "moveTo"](x + z[0] * d * sc, y - z[1] * d * sc); } g.stroke(); g.globalAlpha = 1;
          var nx = x + p[0] * d * sc, ny = y - p[1] * d * sc; line(g, x, y, nx, ny, COL[r.l], 2); if (rad > 16) { g.fillStyle = COL[r.l]; g.fillText(r.l + 1, x + 3, y - 3); } x = nx; y = ny; });
        var span = rs.length ? 2 * Math.max.apply(null, rs.map(function (r) { return c.lfos[r.l].r; })) : 60;
        g.strokeStyle = cs.getPropertyValue("--site-accent-dk") || "#2a8"; g.lineWidth = 2; g.beginPath(); back(e, span, 360, function (f, en) { g.lineTo(xw + (q.W - xw - 6) * f, cy2 - (en.mod[shownT] || 0) * sc); }); g.stroke();
        line(g, x, y, xw, y, ink, 1, [3, 3]); dot(g, xw, y, 5, g.strokeStyle); dot(g, x, y, 4, ink); g.fillStyle = ink; g.fillText("now", xw + 4, 11); g.fillText(dur(span) + " ago →", q.W - 80, 11); }
      if ((q = ctx(f3.c)) && ox && oy) { g = q.g; var A = Math.min(q.W, q.H) / 2 - 14, mx = q.W / 2, my = q.H / 2, amp = function (k) { return Math.max(.02, w.P.routes.reduce(function (s, r) { return s + (r.k === k ? Math.abs(r.d) * c.amt : 0); }, 0)); }, ax = amp(ox), ay = amp(oy);
        line(g, mx - A, my, mx + A, my, ink, .5); line(g, mx, my - A, mx, my + A, ink, .5);
        var used = w.P.routes.filter(function (r) { return r.k === ox || r.k === oy; }).map(function (r) { return c.lfos[r.l].r; }), T3 = used.length ? 4 * Math.max.apply(null, used) : 60, at = function (en) { return [mx + (en.mod[ox] || 0) / ax * A, my - (en.mod[oy] || 0) / ay * A]; };
        // each dimension's reading, 0..1, at one moment
        function read(x, en, amps) { var v = x.s.value; if (v === "full" || v === "none") return v === "full" ? 1 : 0; if (v[0] === "t") return .5 + .5 * (en.mod[v.slice(2)] || 0) / amps; if (/^l\d$/.test(v)) return .5 + .5 * en.vals[+v[1]]; return null; }
        var D = DIM.map(function (d) { var x = dim[d[0]], v = x.s.value; return { x: x, a: v[0] === "t" ? amp(v.slice(2)) : 1, sp: v === "slow" || v === "fast" ? v : "" }; }), NP = 600;
        function path(dir) { var a = []; back(e, T3 * -dir, NP, function (f, en) { var z = at(en); z.f = f; z.d = D.map(function (o) { return read(o.x, en, o.a); }); a.push(z); }); a.forEach(function (z, j) { var o = a[j ? j - 1 : 1]; z.v = Math.sqrt((z[0] - o[0]) * (z[0] - o[0]) + (z[1] - o[1]) * (z[1] - o[1])); }); return a; }
        var fut = path(1), past = path(-1), vs = past.concat(fut).map(function (z) { return z.v; }).sort(function (p, r) { return p - r; }), vm = Math.max(1e-6, vs[Math.floor(vs.length * .92)]);   // a jump (Rise, Fall) must not flatten the rest
        function val(z, j) { var v = z.d[j]; if (v == null) { v = Math.min(1, z.v / vm); if (D[j].sp === "slow") v = 1 - v; } return Math.max(0, Math.min(1, v)); }
        // a floor under each channel keeps the darkest mixture visible; the square root keeps mixtures bright
        function col(z, k) { var bg = [12, 13, 18]; if (k == null) k = 1; var c = [0, 1, 2].map(function (j) { return Math.round(bg[j] + (62 + 193 * Math.sqrt(val(z, j)) - bg[j]) * k); }); return "rgb(" + c + ")"; }
        function jump(z) { return z.v > A * .5; }
        function stroke(a, w0, w1, al, solid) { g.lineCap = solid ? "round" : "butt"; for (var j = a.length - 1; j > 0; j--) { var z = a[j], y = a[j - 1], age = 1 - z.f; if (jump(z)) continue; g.strokeStyle = col(z, solid ? al(age) : 1); g.globalAlpha = solid ? 1 : al(age); g.lineWidth = w0 + w1 * Math.pow(val(z, 3), 1.6); g.beginPath(); g.moveTo(z[0], z[1]); g.lineTo(y[0], y[1]); g.stroke(); } }
        stroke(fut, .5, 2, function (k) { return .10 + .22 * k; }, true);
        g.globalCompositeOperation = "lighter"; stroke(past, 5, 20, function (k) { return .012 + .035 * k; }); g.globalCompositeOperation = "source-over";
        stroke(past, .8, 8, function (k) { return k < .75 ? .25 + .55 * k / .75 : .8 + .2 * (k - .75) * 4; }, true); g.globalAlpha = 1; g.lineCap = "butt"; ink = "#c9c6bb";
        var z = at(e), z0 = past[0], cn = col(z0), gl = g.createRadialGradient(z[0], z[1], 1, z[0], z[1], 24); gl.addColorStop(0, cn); gl.addColorStop(1, "rgba(0,0,0,0)"); g.globalCompositeOperation = "lighter"; g.fillStyle = gl; g.fillRect(z[0] - 24, z[1] - 24, 48, 48); g.globalCompositeOperation = "source-over"; dot(g, z[0], z[1], 6, "#fff"); dot(g, z[0], z[1], 4.2, cn);
        D.forEach(function (o, j) { o.x.m.style.setProperty("--ov", Math.round(val(z0, j) * 100) + "%"); });
        g.fillStyle = ink; g.fillText(name(ox) + " →", 6, q.H - 6); g.fillText("↑ " + name(oy), 6, 14); g.fillText(dur(T3) + " each way", q.W - 110, q.H - 6); }
    }
    var lastT = performance.now(), lastD = 0;
    (function loop(t) { requestAnimationFrame(loop); if (!box.open || !box.clientWidth) { lastT = t || lastT; return; } if (!t || t - lastD < 33) return; lastD = t;
      var dt = Math.min(.2, (t - lastT) / 1000) * speed, live = api.live(); lastT = t; var e = sim;
      if (live && speed === 1) { e = live; sim.ph = live.ph.slice(); } else sim.step(dt);
      var r = box.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) { draw(e); meets(); }
      var a = api.cost(); cost.textContent = w.P.routes.length + " assignments" + (a != null ? " · working them out takes " + a.toFixed(3) + " ms, 20 times a second (" + (a * 2).toFixed(2) + "% of one processor core)" : ""); })();
    if (!document.getElementById("amb-orb-css")) { var st = el("style"); st.id = "amb-orb-css"; st.textContent = ".amb-orb .amb-cue select{max-width:11.5rem;width:100%}.amb-orb .amb-cue .sk-c{min-width:0;flex:0 1 11.5rem}.amb-orm{display:block;height:5px;margin-top:3px;border-radius:2px;background:linear-gradient(var(--oc),var(--oc)) 0/var(--ov,0%) 100% no-repeat,#5a5e6a}@media(max-width:700px){.amb-orb .amb-cue{display:grid!important;grid-template-columns:1fr 1fr;gap:.4rem .6rem}}"; document.head.appendChild(st); }
    w.renderRoutes(); w.lfoSim = function () { return sim; }; w.pickLfo = pickL;
  };
})();
