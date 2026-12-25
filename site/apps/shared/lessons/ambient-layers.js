// ambient-layers.js — more noise beds and more drones on top of the Ambient Generator's own (ambient-kit.js calls AmbientLayers.attach(w, H) before the
// LFO targets are listed). Layer 1 is the generator's own drone / noise, untouched; noise has layers 2-4 here, the drone 2-3.
// Each layer's settings are ordinary controls, so presets, cued changes and transitions treat them like the rest:
//   noise  noise<n> (level) n<n>color n<n>swell n<n>rate     drone  drone<n> (level) d<n>type d<n>ddet d<n>pos d<n>move d<n>age d<n>harm d<n>cut
// and the rest is in the flat settings as  "nl:<n>" = ten EQ bands "0 -3 ..",  "dl:<n>" = voices "st,ct,lvl,ratio,place st,ct,..",
// "nl:mute" / "dl:mute" = "1 3". A layer is there when its nl: / dl: key is; keys of layers that are not there are not saved.
// LFOs reach only a layer's level. All drone layers together have twelve voices (the oscillators are what a phone runs out of).
// w.layers = { add, remove, has, select, selected, mute, solo, save, load, clear, into, prepare, engine, room, ... }.
(function () {
  "use strict";
  var AL = window.AmbientLayers = {}, MAX = { noise: 4, drone: 3 }, KINDS = ["noise", "drone"], PRE = { noise: "nl:", drone: "dl:" }, VOICES = 12;
  var PART = { noise: { color: "pink", swell: .3, rate: .07 }, drone: { type: "pad", ddet: 1, pos: 1.5, move: 1, age: 2, harm: 48, cut: 3 } };
  var DR = window.AmbientDrones || null, PLAIN = { pos: function (v) { return ["sine", "triangle", "pulse", "hollow"][Math.round(v)] + " " + v.toFixed(2); }, move: function (v) { return v < .01 ? "still" : Math.round(v * 100) + "%"; } };
  AL.re = /^(noise[2-4]|drone[23]|n[2-4](color|swell|rate)|d[23](type|ddet|pos|move|age|harm|cut))$/;
  function fin(x) { return typeof x === "number" && isFinite(x); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function key(kind, n, p) { return p ? kind[0] + n + p : kind + n; }
  function slots(kind) { var a = []; for (var n = 2; n <= MAX[kind]; n++) a.push(n); return a; }
  AL.eq = function (t) { var a = String(t).split(/\s+/).map(Number), o = []; for (var i = 0; i < 10; i++) o.push(fin(a[i]) ? clamp(a[i], -18, 18) : 0); return o; };
  AL.voices = function (t) { return String(t).split(/\s+/).filter(Boolean).map(function (x) { var a = x.split(","), st = parseFloat(a[0]), ct = +a[1], l = parseFloat(a[2]); if (!fin(st)) return null;
    return AmbientPanels.voiceMore({ st: clamp(Math.round(st), -24, 36), ct: fin(ct) ? clamp(Math.round(ct), -100, 100) : 0, lvl: fin(l) ? clamp(l, 0, 1) : .25 }, { "voice:1:r": a[3], "voice:1:h": a[4] ? +a[4] : 0 }, 1); }).filter(Boolean).slice(0, VOICES); };
  function voicesText(vs) { return vs.map(function (v) { return [v.st, v.ct, +(+v.lvl).toFixed(4), v.r || "", v.h || ""].join(",").replace(/,+$/, ""); }).join(" "); }
  // the n loudest, in their own order. lvl = how to read one's level
  AL.loudest = function (a, n, lvl) { if (a.length <= n) return a; var keep = a.map(function (x, i) { return [lvl(x), i]; }).sort(function (p, q) { return q[0] - p[0] || p[1] - q[1]; }).slice(0, Math.max(0, n)).map(function (x) { return x[1]; }); return a.filter(function (x, i) { return keep.indexOf(i) >= 0; }); };

  AL.attach = function (w, H) {
    var K = SynthKit.kit, el = K.el, button = K.button, data = { noise: {}, drone: {} }, mute = { noise: {}, drone: {} }, solo = { noise: {}, drone: {} }, sel = { noise: 1, drone: 1 }, eng = null, L = w.layers = { re: AL.re, MAX: MAX }, strips = [], panes = { noise: {}, drone: {}, voices: {} }, eqs = {};
    var says = { noise: [], drone: [] };
    L.has = function (kind, n) { return n === 1 || !!data[kind][n]; };
    L.list = function (kind) { return [1].concat(slots(kind).filter(function (n) { return data[kind][n]; })); };
    L.data = data; L.selected = function (kind) { return sel[kind]; };
    L.used = function (not) { return L.list("drone").reduce(function (s, n) { return s + (n === not ? 0 : n === 1 ? w.P.voices.length : data.drone[n].voices.length); }, 0); };
    L.room = function (n) { return Math.max(n === 1 ? 1 : 0, VOICES - L.used(n)); };   // how many voices layer n may have
    L.absent = function (k) { var m = /^(noise|drone|n|d)([2-4])/.exec(k); return AL.re.test(k) && !data[m[1][0] === "n" ? "noise" : "drone"][m[2]]; };
    L.gate = function (kind, n) { var any = L.list(kind).some(function (x) { return solo[kind][x]; }); return mute[kind][n] ? 0 : any ? +!!solo[kind][n] : 1; };
    L.droneUp = function (V) { return L.list("drone").reduce(function (s, n) { return s + L.gate("drone", n) * V(n === 1 ? "drone" : "drone" + n); }, 0); };
    L.say = function (kind, t) { says[kind].forEach(function (x) { x.textContent = t || ""; }); };
    function set(k, x) { var was = w.inMorph; w.inMorph = true; try { w.c[k].set(x); } finally { w.inMorph = was; } }   // at once, also while changes are cued
    function read(kind, n, v) { var r = {}; Object.keys(PART[kind]).forEach(function (p) { var k = key(kind, n, p); r[k] = w.okSetting(k, v[k]) ? v[k] : PART[kind][p]; if (fin(r[k])) { var R = H.logs[p]; r[k] = R ? clamp(r[k], R[0], R[1]) : clamp(r[k], +w.c[k].input.min, +w.c[k].input.max); } }); var l = v[key(kind, n)]; r[key(kind, n)] = fin(l) ? clamp(l, 0, 1) : 0; return r; }
    // which layers a set of flat settings has: { noise: { 2: {eq} }, drone: { 3: {voices} } }; the drone's twelve voices are shared out here
    function wanted(v) {
      var o = { noise: {}, drone: {} }, main = 0; for (var j = 1; j <= VOICES; j++) if (fin(v["voice:" + j + ":st"])) main++; if (!main) main = (H.VOICINGS[v.dtype] || H.VOICINGS.saw).length; var left = VOICES - main;
      slots("noise").forEach(function (n) { if (typeof v["nl:" + n] === "string") o.noise[n] = { eq: AL.eq(v["nl:" + n]) }; });
      slots("drone").forEach(function (n) { if (typeof v["dl:" + n] !== "string") return; var vs = AL.loudest(AL.voices(v["dl:" + n]), left, function (x) { return x.lvl; }); if (vs.length) { o.drone[n] = { voices: vs }; left -= vs.length; } }); return o; }
    function readMute(kind, v) { mute[kind] = {}; solo[kind] = {}; String(v[PRE[kind] + "mute"] || "").split(/\s+/).forEach(function (n) { if (+n >= 1 && +n <= MAX[kind]) mute[kind][+n] = 1; }); }
    // settings -> layers. T = seconds to fade over. A layer both have keeps sounding: its colour, EQ and voices move; numbers are left to the caller when glide is set
    function apply(v, kinds, T, glide) {
      var W = wanted(v); L.T = T;
      try { kinds.forEach(function (kind) { readMute(kind, v); slots(kind).forEach(function (n) {
        var x = W[kind][n], had = data[kind][n]; if (!x) { if (had) drop(kind, n, T); return; }
        var r = read(kind, n, v); if (!had) { data[kind][n] = x; Object.keys(r).forEach(function (k) { set(k, r[k]); }); if (eng) eng.start(kind, n, T); return; }
        if (kind === "noise") had.eq = x.eq; else had.voices = x.voices; Object.keys(r).forEach(function (k) { if (!glide || !fin(r[k])) set(k, r[k]); }); if (eng) eng[kind === "noise" ? "eq" : "voices"](n, T);
      }); if (!L.has(kind, sel[kind])) sel[kind] = 1; }); } finally { L.T = 0; }
      if (eng) eng.gates(); L.draw();
    }
    function drop(kind, n, T) { delete data[kind][n]; delete mute[kind][n]; delete solo[kind][n]; if (eng) eng.end(kind, n, T); var k = key(kind, n); w.P.routes = w.P.routes.filter(function (r) { return r.k !== k; }); if (sel[kind] === n) sel[kind] = 1; }
    L.save = function () { var o = {}; KINDS.forEach(function (kind) { slots(kind).forEach(function (n) { var d = data[kind][n]; if (d) o[PRE[kind] + n] = kind === "noise" ? d.eq.join(" ") : voicesText(d.voices); }); var m = L.list(kind).filter(function (n) { return mute[kind][n]; }); if (m.length) o[PRE[kind] + "mute"] = m.join(" "); }); return o; };
    L.load = function (v) { apply(v, KINDS.filter(function (kind) { return fin(v[kind]) || Object.keys(v).some(function (k) { return k.indexOf(PRE[kind]) === 0; }); }), .5, false); };
    L.clear = function () { apply({}, KINDS, .5, false); };
    L.prepare = function (v, m, T) { apply(v, KINDS.filter(function (kind) { return m(kind); }), T, true); };   // a transition (ambient-program.js): what is left after this is numbers
    // a sub-preset for one section: with several layers in it, it replaces them all; with one, it goes into the layer that is open and the others stay
    L.into = function (kind, v, ref) {
      var P = PRE[kind], n = sel[kind], cur = w.settings(), mine = function (k) { return k.indexOf(P) === 0 || (AL.re.test(k) && k[0] === kind[0]); }; L.say(kind);
      if (Object.keys(v).some(function (k) { return /^[nd]l:\d$/.test(k) && k.indexOf(P) === 0; }) || L.list(kind).length < 2) return v;
      var o = {}, vs = []; for (var j = 1; j <= VOICES; j++) if (fin(v["voice:" + j + ":st"])) vs.push(AmbientPanels.voiceMore({ st: v["voice:" + j + ":st"], ct: v["voice:" + j + ":ct"] || 0, lvl: v["voice:" + j + ":lvl"] == null ? .25 : v["voice:" + j + ":lvl"] }, v, j));
      if (kind === "drone") { var room = L.room(n), fit = AL.loudest(vs, room, function (x) { return x.lvl; }); if (!fit.length) { L.say(kind, "No voices left for this layer."); return cur; } if (fit.length < vs.length) L.say(kind, "Kept its " + fit.length + " loudest voices of " + vs.length + ": the layers share twelve."); vs = fit; }
      if (n === 1) { Object.keys(v).forEach(function (k) { if (!/^voice:/.test(k) || kind !== "drone") o[k] = v[k]; }); Object.keys(cur).forEach(function (k) { if (mine(k)) o[k] = cur[k]; });
        if (kind === "drone") vs.forEach(function (x, i) { ["st", "ct", "lvl", "r", "h"].forEach(function (f) { if (x[f] != null) o["voice:" + (i + 1) + ":" + f] = x[f]; }); }); return o; }
      Object.keys(cur).forEach(function (k) { o[k] = cur[k]; });
      if (kind === "noise") { o["noise" + n] = ref && ref[0] === "n" ? Math.max(cur["noise" + n] || 0, .2) : v.noise; ["color", "swell", "rate"].forEach(function (p) { o["n" + n + p] = v[p]; }); var e = []; for (var i = 0; i < 10; i++) e.push(v["eq:" + i] || 0); o["nl:" + n] = e.join(" "); }
      else { o["drone" + n] = v.drone; [["type", "dtype"], ["ddet", "ddet"], ["pos", "wtPos"], ["move", "wtMove"], ["age", "wtAge"], ["harm", "wtHarm"], ["cut", "wtCut"]].forEach(function (p) { if (v[p[1]] == null && p[0] === "age") return; o["d" + n + p[0]] = v[p[1]]; }); o["dl:" + n] = voicesText(vs); }
      return o; };
    // a new layer: a noise that is not in use yet; a drone of the other kind with up to four voices
    L.add = function (kind) {
      var n = slots(kind).filter(function (x) { return !data[kind][x]; })[0]; L.say(kind); if (!n) return 0; var v = {};
      if (kind === "noise") { var inUse = [w.P.eq].concat(slots("noise").map(function (x) { return data.noise[x] ? data.noise[x].eq : []; })).map(String), all = H.NOISE.filter(function (p) { return p.swell != null; }), p = all.filter(function (q) { return inUse.indexOf(String(q.eq)) < 0; })[0] || all[0];
        v["n" + n + "color"] = p.color; v["n" + n + "swell"] = p.swell; v["n" + n + "rate"] = p.rate || .07; v["noise" + n] = .2; data.noise[n] = { eq: p.eq.slice() }; }
      else { var room = Math.min(4, L.room(n)), ty = w.P.dtype === "pad" ? "saw" : "pad"; if (!room) { L.say(kind, "All twelve drone voices are in use. Remove one first (Drone voices, ✕)."); return 0; }
        v["d" + n + "type"] = ty; v["drone" + n] = clamp(w.P.drone, .05, 1); data.drone[n] = { voices: H.mkVoices(AL.loudest(H.VOICINGS[ty], room, function (x) { return x[2]; })) }; }
      var r = read(kind, n, v); Object.keys(r).forEach(function (k) { set(k, r[k]); }); if (eng) { eng.start(kind, n, 1); eng.gates(); } sel[kind] = n; after(kind); return n; };
    L.remove = function (kind, n) { if (n < 2 || !data[kind][n]) return; drop(kind, n, 1); if (eng) eng.gates(); L.say(kind); after(kind); };
    function after(kind) { if (kind === "drone") w.renderVoices(); L.draw(); w.renderRoutes(); }
    L.select = function (kind, n) { if (!L.has(kind, n)) return; sel[kind] = n; L.say(kind); L.draw(); };
    L.mute = function (kind, n, x) { if (x) mute[kind][n] = 1; else delete mute[kind][n]; if (eng) eng.gates(); L.draw(); };
    L.solo = function (kind, n, x) { if (x) solo[kind][n] = 1; else delete solo[kind][n]; if (eng) eng.gates(); L.draw(); };

    // ---- the page: a strip of layers over each section; a pane for each added layer takes the place of layer 1's controls (CSS at the end)
    function strip(kind) { var s = el("div", "amb-lstrip"); s.setAttribute("role", "group"); s.setAttribute("aria-label", kind === "noise" ? "Noise layers" : "Drone layers"); s._kind = kind; s._row = el("div", "amb-lrow"); s._say = el("div", "amb-cue-n"); s._say.setAttribute("role", "status"); s.appendChild(s._row); s.appendChild(s._say); says[kind].push(s._say); strips.push(s); return s; }
    function drawStrip(s) {
      var kind = s._kind, f = document.activeElement, fk = s.contains(f) && f.getAttribute("data-f"); s.setAttribute("data-sel", sel[kind]); s._row.innerHTML = "";
      L.list(kind).forEach(function (n) { var g = el("span", "btn-group btn-group-sm amb-lg" + (L.gate(kind, n) ? "" : " amb-lq"));
        [["l", "Layer " + n, sel[kind] === n, function () { L.select(kind, n); }, "Show layer " + n], ["m", "M", !!mute[kind][n], function () { L.mute(kind, n, !mute[kind][n]); }, "Mute layer " + n], ["s", "S", !!solo[kind][n], function () { L.solo(kind, n, !solo[kind][n]); }, "Solo layer " + n]].forEach(function (x) {
          if (x[0] !== "l" && L.list(kind).length < 2 && !mute[kind][n]) return; var b = button(g, x[1], x[3], "btn-outline-secondary amb-l" + x[0]); b.classList.toggle("sk-on", x[2]); b.setAttribute("aria-pressed", String(x[2])); b.setAttribute("aria-label", x[4]); b.title = x[4]; b.setAttribute("data-f", x[0] + n); }); s._row.appendChild(g); });
      var a = button(s._row, "＋ Layer", function () { L.add(kind); }, "btn-outline-primary"); a.setAttribute("data-f", "add"); a.hidden = L.list(kind).length >= MAX[kind];
      if (fk) { var t = s.querySelector('[data-f="' + fk + '"]'); if (t) t.focus(); } }
    var pct = function (v) { return Math.round(v * 100) + "%"; };
    function head(p, kind, n) { var r = el("div", "amb-lh"); r.appendChild(el("strong", "", "Layer " + n)); button(r, "Remove layer " + n, function () { L.remove(kind, n); }, "btn-outline-secondary"); p.appendChild(r); var c = el("div", "sk-ctls amb-mc"); p.appendChild(c); return c; }
    function pane() { return el("div", "amb-lpane"); }
    L.controls = function (nb, dn) {   // nb = the noise section, dn = the drone-voices section (both start with their summary)
      var ns = strip("noise"), np = pane(), ds = strip("drone"), dp = pane(), vs = strip("drone"), vp = pane(); vs.classList.add("amb-l2"); vp.classList.add("amb-lv");
      slots("noise").forEach(function (n) { var p = panes.noise[n] = el("div"), c = head(p, "noise", n); np.appendChild(p);
        w.num("noise" + n, { label: "Noise " + n + " level", min: 0, max: 1, step: .002, value: 0, fmt: pct }, c).el.classList.add("amb-fader");
        w.pick("n" + n + "color", "Noise " + n, (window.AmbientNature ? AmbientNature.OPTS : [["white", "White"], ["pink", "Pink"], ["brown", "Brown"]]), "pink", c);
        w.num("n" + n + "swell", { label: "Swell", min: 0, max: 1, step: .01, value: .3, fmt: pct }, c); w.num("n" + n + "rate", { label: "Swell speed", min: .02, max: .5, step: .01, value: .07, fmt: function (v) { return "one every " + H.fmtS(1 / v); } }, c);
        var row = el("div", "amb-eq amb-leq"); eqs[n] = []; SiteNoise.FREQS.forEach(function (f, i) { var col = el("label", "amb-band"), o = el("output", "", "0"), r = el("input"), nm = f >= 1000 ? f / 1000 + "k" : String(f); r.type = "range"; r.min = -18; r.max = 18; r.step = 1; r.value = 0; r.setAttribute("aria-label", "Layer " + n + ", " + nm + " Hz band, dB");
          r.oninput = function () { o.textContent = (r.value > 0 ? "+" : "") + r.value; if (!data.noise[n]) return; data.noise[n].eq[i] = +r.value; if (eng) eng.eq(n, 0); }; col.appendChild(o); col.appendChild(r); col.appendChild(el("span", "amb-bf", nm)); row.appendChild(col); eqs[n].push({ r: r, o: o }); }); p.appendChild(row); });
      slots("drone").forEach(function (n) { var p = panes.drone[n] = el("div"), c = head(p, "drone", n); dp.appendChild(p);
        w.num("drone" + n, { label: "Drone " + n + " level", min: 0, max: 1, step: .002, value: 0, fmt: pct }, c).el.classList.add("amb-fader");
        w.pick("d" + n + "type", "Drone " + n, DR ? DR.OPTS : [["saw", "Detuned saws"], ["pad", "Wavetable pad (scanning)"]], "pad", c);
        [["ddet", "ddet"], ["pos", "wtPos"], ["move", "wtMove"], ["age", "wtAge"], ["harm", "wtHarm"], ["cut", "wtCut"]].forEach(function (x) { if (!H.knobs[x[1]]) return; w.num("d" + n + x[0], Object.assign({}, H.knobs[x[1]], { value: PART.drone[x[0]] }, DR && (x[0] === "pos" || x[0] === "move") ? { fmt: DR.fmt(function () { return w.P["d" + n + "type"]; }, x[0], PLAIN[x[0]]) } : {}), c); });
        if (DR) DR.labels(function () { return w.P["d" + n + "type"]; }, { pos: w.c["d" + n + "pos"], move: w.c["d" + n + "move"], age: w.c["d" + n + "age"] }, { pos: ["Scan position", PLAIN.pos], move: ["Scan movement", PLAIN.move] });
        panes.voices[n] = el("div"); vp.appendChild(panes.voices[n]); });
      var a = nb.children[0]; nb.insertBefore(np, a.nextSibling); nb.insertBefore(ns, np); var b = dn.children[0]; [vp, vs, dp, ds].forEach(function (x) { dn.insertBefore(x, b.nextSibling); });
      L.boxes = { nstrip: ns, npane: np, dstrip: ds, dpane: dp };
      L.note = el("div", "amb-cue-n", "The picture and these knobs are layer 1's. The other layers' are in the Drone panel."); L.note.hidden = true; H.wave.insertBefore(L.note, H.wave.firstChild); L.draw();
    };
    function drawVoices(n) {
      var box = panes.voices[n], d = data.drone[n]; box.innerHTML = ""; if (!d) return; var root = w.rootNow(), full = L.room(n) <= d.voices.length, top = el("div", "sk-presets"); box.appendChild(top); top.appendChild(el("span", "sk-cl", "Layer " + n + ": set to"));
      function ch() { if (eng) eng.voices(n, 0); } function re() { ch(); after("drone"); }
      [["Fifths", w.P["d" + n + "type"]], ["Quartal", "quartal"]].forEach(function (x) { button(top, x[0], function () { d.voices = H.mkVoices(AL.loudest(H.VOICINGS[x[1]], L.room(n), function (q) { return q[2]; })); re(); }); });
      button(top, "Same notes as layer 1", function () { d.voices = AL.loudest(w.P.voices, L.room(n), function (q) { return q.lvl; }).map(function (v) { return Object.assign({}, v); }); re(); });
      button(top, "＋ Voice", function () { d.voices.push({ st: 0, ct: 0, lvl: .25 }); re(); }, "btn-outline-primary").disabled = full;
      var t = el("div", "amb-ltb"); box.appendChild(t); d.voices.forEach(function (v, i) { var row = el("div", "amb-ltr"), s = el("select"), nm = "Layer " + n + " voice " + (i + 1); row.appendChild(el("span", "amb-ltn", "Voice " + (i + 1)));
        for (var st = 36; st >= -24; st--) { var o = el("option"), m = root + st; o.value = st; o.textContent = H.NN[m % 12] + (Math.floor(m / 12) - 1) + " (" + H.IV[(st + 24) % 12] + ")"; s.appendChild(o); } s.value = v.st; s.setAttribute("aria-label", nm + " pitch"); s.onchange = function () { v.st = +s.value; delete v.r; re(); }; row.appendChild(s);
        H.slider(row, nm + " detune in cents", -100, 100, v.ct, function (x) { return (x > 0 ? "+" : "") + x + " cents"; }, function (x) { v.ct = x; ch(); }); H.slider(row, nm + " level", 0, 100, Math.round(v.lvl * 100), function (x) { return x + "%"; }, function (x) { v.lvl = x / 100; ch(); }); if (v.r) row.appendChild(el("span", "amb-jh", "ratio " + v.r));
        button(row, "✕", function () { d.voices.splice(i, 1); if (d.voices.length) re(); else L.remove("drone", n); }).setAttribute("aria-label", "Remove " + nm); t.appendChild(row); });
    }
    L.draw = function () {
      strips.forEach(drawStrip); slots("noise").forEach(function (n) { panes.noise[n].hidden = sel.noise !== n; if (data.noise[n]) eqs[n].forEach(function (x, i) { var v = data.noise[n].eq[i]; x.r.value = v; x.o.textContent = (v > 0 ? "+" : "") + Math.round(v); }); });
      slots("drone").forEach(function (n) { panes.drone[n].hidden = panes.voices[n].hidden = sel.drone !== n; drawVoices(n); }); L.note.hidden = L.list("drone").length < 2; };

    // ---- the sound. H2 = { c, V, hz(v), noiseOut, droneOut, noiseBed, XF, AMB, frames } from ambient-kit.js while it plays
    L.engine = function (H2) {
      var c = H2.c, V = H2.V, live = { noise: {}, drone: {} }, going = [], ring = false;
      function to(p, v, tc) { p.setTargetAtTime(v, c.currentTime, tc); }
      function level(kind, n) { return V(key(kind, n)) * (kind === "drone" ? .5 : 1); }
      function chain(kind, n, T) { var x = H2.XF(c), l = c.createGain(), g = c.createGain(); l.gain.value = level(kind, n); g.gain.value = L.gate(kind, n); x.output.connect(l); l.connect(g); g.connect(kind === "noise" ? H2.noiseOut : H2.droneOut); x.up(T); return { x: x, l: l, g: g }; }
      function P(kind, n, p) { return w.P[key(kind, n, p)]; }
      var E = {
        start: function (kind, n, T) { var s = chain(kind, n, T); s.snd = kind === "noise" ? H2.noiseBed(c, s.x.input, { color: P(kind, n, "color"), eq: data.noise[n].eq, level: 1, swell: P(kind, n, "swell"), rate: P(kind, n, "rate"), wait: n * 2.3 }, H2.AMB.trim) : drone(s.x.input, n, T < .1 ? 6 : 1); live[kind][n] = s; },
        end: function (kind, n, T) { var s = live[kind][n]; if (!s) return; delete live[kind][n]; s.x.down(T); going.push(s); setTimeout(function () { kill(s); }, Math.max(.05, T) * 1000 + 300); },
        eq: function (n, T) { var s = live.noise[n]; if (s && s.snd.eq) data.noise[n].eq.forEach(function (v, i) { to(s.snd.eq.bands[i].gain, v, Math.max(.02, T / 3)); }); },
        voices: function (n, T) { if (live.drone[n]) live.drone[n].snd.voices(T); },
        retune: function (T) { slots("drone").forEach(function (n) { E.voices(n, T); }); },
        spread: function () { slots("drone").forEach(function (n) { if (live.drone[n]) live.drone[n].snd.spread(); }); },
        gates: function () { KINDS.forEach(function (kind) { H2.gate1(kind, L.gate(kind, 1)); slots(kind).forEach(function (n) { if (live[kind][n]) to(live[kind][n].g.gain, L.gate(kind, n), .05); }); }); H2.room(); },
        push: function (k) { if (!AL.re.test(k)) return false; var m = /^(noise|drone|n|d)([2-4])(.*)$/.exec(k), kind = m[1][0] === "n" ? "noise" : "drone", n = +m[2], s = live[kind][n]; if (!s) return true;
          if (!m[3]) { if (!ring) to(s.l.gain, level(kind, n), .2); if (kind === "drone") H2.room(); } else if (m[3] === "color") s.snd.recolor && s.snd.recolor(w.P[k], L.T || 0); else if (kind === "noise") s.snd.swell && s.snd.swell(P(kind, n, "swell"), P(kind, n, "rate")); else s.snd.set(m[3], L.T || 0); return true; },
        tick: function (now) { slots("drone").forEach(function (n) { if (live.drone[n]) live.drone[n].snd.tick(now); }); going.forEach(function (s) { if (s.snd.tick) s.snd.tick(now); }); },
        ringOut: function (T) { ring = true; var now = c.currentTime; KINDS.forEach(function (kind) { slots(kind).forEach(function (n) { var s = live[kind][n]; if (s) { s.l.gain.cancelScheduledValues(now); s.l.gain.setValueAtTime(s.l.gain.value, now); s.l.gain.linearRampToValueAtTime(0, now + T); } }); }); },
        live: live, stop: function () { KINDS.forEach(function (kind) { slots(kind).forEach(function (n) { if (live[kind][n]) kill(live[kind][n]); }); }); going.slice().forEach(kill); eng = null; }
      };
      function kill(s) { if (s.dead) return; s.dead = true; s.snd.stop(); setTimeout(function () { s.g.disconnect(); }, 400); var i = going.indexOf(s); if (i >= 0) going.splice(i, 1); }
      // one more drone: the same voices as layer 1's (ambient-kit.js addVoice: three saws, or four wavetable frames cross-faded along a slow scan), from its own settings
      function drone(out, n, T0) {
        var G = H2.AMB, now0 = [], old = [], pad = false, ty = "saw", waves = null, sawW = null, q = function (p) { return P("drone", n, p); };
        function wave(x) { var h = q("harm"), a = new Float32Array(x.length); for (var i = 1; i < a.length; i++) a[i] = x[i] * w.harmGain(i, h); return c.createPeriodicWave(new Float32Array(a.length), a); }
        function padW() { return waves || (waves = H2.frames().map(function (f) { return wave(f[1]); })); }
        function sawSet(o) { if (q("harm") > 47 || !SynthKit.wtFrames) o.type = "sawtooth"; else o.setPeriodicWave(sawW || (sawW = wave(SynthKit.wtFrames()[2][1]))); }
        function gain(v, p) { return v.lvl * (DR && DR.T[ty] ? .16 * G.drone.pad * DR.T[ty].g : p ? .16 * G.drone.pad : .12 * G.drone.saw * G.spread(q("ddet"))); }
        function cut(d) { return clamp((d.src ? DR.T[d.ty].base : d.pad ? 1400 : 500) * q("cut"), 30, 18000); }
        function scan(d, t) { return clamp(q("pos") + q("move") * 1.5 * Math.sin(t * .021 + d.ph) * Math.cos(t * .0067 + d.ph * .5), 0, 3); }
        function add(v, j, tc) {
          var g = c.createGain(), lp = c.createBiquadFilter(), d = { v: v, g: g, lp: lp, os: [], more: [], hz: H2.hz(v), pad: pad, ty: ty, src: null, ph: j * 1.7 + n * 2.1 };   // n: the layers do not scan in step
          if (DR && DR.T[ty]) { d.src = DR.make(c, ty, { hz: d.hz, j: j, ph: d.ph, keep: w.harmGain, bank: H2.bank, q: q, at: function () { return [now0.indexOf(d), now0.length]; } }); d.os = d.src.os; d.src.out.connect(lp); d.src.tick(c.currentTime, clamp(q("pos"), 0, 3)); }
          lp.type = "lowpass"; lp.frequency.value = cut(d); function osc(dt) { var o = c.createOscillator(); o.frequency.value = d.hz; o.detune.value = dt * q("ddet") + 0; d.os.push({ o: o, dt: dt }); return o; }
          if (d.src) lp.Q.value = .3;
          else if (pad) { lp.Q.value = .3; d.gs = []; padW().forEach(function (wv, k) { var o = osc((k - 1.5) * 4 + j % 4), og = c.createGain(); o.setPeriodicWave(wv); og.gain.value = Math.max(0, 1 - Math.abs(scan(d, c.currentTime) - k)) * G.frame[k]; o.connect(og); og.connect(lp); o.start(); d.gs.push(og); }); }
          else { var lfo = c.createOscillator(), lg = c.createGain(); lp.Q.value = .5; lfo.frequency.value = .03 + j * .017 + n * .004; lg.gain.value = 350; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(); d.more.push(lfo); [-9, 0, 8].forEach(function (dt) { var o = osc(dt); sawSet(o); o.connect(lp); o.start(); }); }
          g.gain.setValueAtTime(0, c.currentTime); to(g.gain, gain(v, pad), tc); lp.connect(g); g.connect(out); now0.push(d); }
        function end(d) { if (d.gone) return; d.gone = true; d.os.map(function (x) { return x.o; }).concat(d.more).forEach(function (o) { try { o.stop(); } catch (e) {} }); d.g.disconnect(); }
        function voices(T, all) {   // a voice that is still there stays, with its new pitch and level; the rest fade
          var tc = Math.max(.12, T / 3), was = now0, kind = q("type"), same = kind === ty && !all, vs = data.drone[n] ? data.drone[n].voices : []; ty = kind; pad = kind === "pad" && !!SynthKit.wtFrames; now0 = [];
          var left = was.slice(), todo = []; function keep(d, v) { left.splice(left.indexOf(d), 1); d.v = v; var f = H2.hz(v); if (f !== d.hz) { d.hz = f; d.os.forEach(function (x) { to(x.o.frequency, f, T ? tc : .06); }); } to(d.g.gain, gain(v, pad), tc); now0.push(d); }
          vs.forEach(function (v, j) { var d = same && (left.filter(function (x) { return x.v === v; })[0] || left.filter(function (x) { return Math.abs(x.hz / H2.hz(v) - 1) < 1e-4; })[0]); if (d) keep(d, v); else todo.push([v, j]); });
          todo.forEach(function (x) { add(x[0], x[1], tc); }); left.forEach(function (d) { to(d.g.gain, 0, tc); old.push(d); setTimeout(function () { end(d); old = old.filter(function (y) { return y !== d; }); }, tc * 7000); }); }
        voices(T0);
        return { voices: voices, list: function () { return now0; }, spread: function () { now0.forEach(function (d) { if (d.v.h) { d.hz = H2.hz(d.v); d.os.forEach(function (x) { to(x.o.frequency, d.hz, .06); }); } }); },
          set: function (p, T) { if (p === "type") voices(T || 1); else if (p === "cut") now0.forEach(function (d) { to(d.lp.frequency, cut(d), .2); }); else if (p === "ddet") now0.forEach(function (d) { to(d.g.gain, gain(d.v, d.pad), .1); d.os.forEach(function (x) { to(x.o.detune, x.dt * q("ddet"), .06); }); });
            else if (p === "harm") { waves = sawW = null; now0.concat(old).forEach(function (d) { if (d.src) { if (!d.gone) d.src.harm(); return; } d.os.forEach(function (x, k) { if (d.pad) x.o.setPeriodicWave(padW()[k]); else sawSet(x.o); }); }); } },
          tick: function (t) { now0.concat(old).forEach(function (d) { if (d.src) { if (!d.gone) d.src.tick(t, DR.T[d.ty].drift ? scan(d, t) : clamp(q("pos"), 0, 3)); return; } if (d.gs && !d.gone) { var pos = scan(d, t); d.gs.forEach(function (g, k) { to(g.gain, Math.max(0, 1 - Math.abs(pos - k)) * G.frame[k], .3); }); } }); },
          stop: function () { now0.concat(old).forEach(end); } };
      }
      eng = E; KINDS.forEach(function (kind) { slots(kind).forEach(function (n) { if (data[kind][n]) E.start(kind, n, .05); }); }); return E;
    };
    return L;
  };
  var s = document.createElement("style");
  s.textContent = ".amb-lrow{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center;margin:.2rem 0 .4rem}.amb-lg .btn{font-family:var(--font-mono);font-size:.78rem}.amb-lq .amb-ll{opacity:.55;text-decoration:line-through}.amb-panel .amb-lm.sk-on{background:#8a3324!important;border-color:#d9735f!important}.amb-panel .amb-ls.sk-on{background:#8a6a14!important;border-color:#e0b04a!important}" +
    '.amb-lstrip[data-sel="1"]~.amb-lpane,.amb-lstrip:not([data-sel="1"])~:not(.amb-lpane):not(.amb-lstrip),.sk-w:not(.amb-syn) .amb-l2,.amb-lpane>[hidden]{display:none!important}' +
    ".amb-lh{display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin:.2rem 0 .5rem;font-family:var(--font-mono);font-size:.8rem}.sk-w:not(.amb-syn) .amb-lpane .amb-mc{margin-bottom:.5rem}@media(max-width:700px){.amb-lrow .btn{min-width:40px}}";
  document.head.appendChild(s);
})();
