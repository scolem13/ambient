// The simple screen: a scene, six sliders, a key. Needs ../_front/front.js.
(function () {
  "use strict";
  var s = document.createElement("script"); s.src = window.AMB_OPTION.replace(/[^/]+$/, "_front/front.js"); s.onload = go; document.head.appendChild(s);
  function go() {
    var el = Front.el, btn = Front.btn, NN = Front.NOTE, w, F, tiles, tbox, big, sub, reset, rows = [], keyB = {}, modeB = {}, sig = "";
    // what each scale sounds like, brightest first
    var MOODS = [["lydian", "Lydian", "bright, floating"], ["major", "Major", "bright, at rest"], ["pent", "Major pentatonic", "open, simple"], ["quartal", "Stacked fourths", "wide, neither major nor minor"], ["dorian", "Dorian", "minor, with some light"], ["minpent", "Minor pentatonic", "open, bluesy"], ["aeolian", "Natural minor", "dark, sad"]];
    var lvl = function (k, max) { return { get: function () { return Math.sqrt(w.P[k] / max); }, set: function (x) { F.set(k, x * x * max); } }; };
    var pct = function (a, b, c) { return function (v) { return v < .02 ? a : v < .4 ? b : v < .75 ? c : "a lot"; }; };
    function build(body, f) {
      F = f; w = F.w;
      var h = el("section", "si-now"); big = el("h1"); sub = el("p"); h.appendChild(big); h.appendChild(sub); reset = btn(h, "Undo my changes", function () { F.scene(F.where().ref, 2); slow(); }, "si-reset"); F.left.appendChild(h);
      tbox = el("div", "si-tiles"); tbox.setAttribute("role", "group"); tbox.setAttribute("aria-label", "Scenes"); body.appendChild(tbox);
      var mv = {}; ["busy", "far", "bright"].forEach(function (id) { mv[id] = Front.move(F, id); });
      var g = el("div", "si-dials"); body.appendChild(g);
      col(g, "How much of each", [
        ["Notes", "none", "a lot", lvl("loopsLvl", 1.5), ["Tape loops", "Mixer", "Notes"]],
        ["Drone", "none", "a lot", lvl("drone", 1), ["Drone", "Drone voices", "Wavetable"]],
        ["Weather", "none", "a lot", lvl("noise", 1), ["Noise"], "Noise"]]);
      col(g, "What it is like", [
        ["Pace", "still", "busy", mv.busy, ["Tape loops"], "Pace"],
        ["Distance", "close", "far away", mv.far, ["Space and tone", "Fancy delay", "Tape delay system"], "Space"],
        ["Light", "dark", "bright", mv.bright, ["Master", "Noise", "Wavetable"], "Tone"]]);
      var k = el("section", "si-key"); body.appendChild(k); k.appendChild(el("h2", "", "Key")); var kr = el("div", "si-keys"); kr.setAttribute("role", "group"); kr.setAttribute("aria-label", "Key"); k.appendChild(kr);
      w.names.KEYS.forEach(function (x) { keyB[x[0]] = btn(kr, x[1], function () { F.retune("key", x[0]); slow(); }); });
      k.appendChild(el("h2", "", "Scale")); var mr = el("div", "si-modes"); mr.setAttribute("role", "group"); mr.setAttribute("aria-label", "Scale"); k.appendChild(mr);
      MOODS.forEach(function (m) { var b = modeB[m[0]] = btn(mr, "", function () { F.retune("mode", m[0]); slow(); }); b.appendChild(el("strong", "", m[1])); b.appendChild(el("span", "", m[2])); });
      draw();
    }
    function col(box, title, list) {
      var c = el("section", "si-col"); c.appendChild(el("h2", "", title)); box.appendChild(c);
      list.forEach(function (d) { var r = el("div", "si-d"), a = d[3], t = el("div", "si-dt"), say = pct(d[1], "a little", "some"); t.appendChild(el("strong", "", d[0])); btn(t, "More", function () { F.more(d[4], d[5] || d[0]); }, "si-more", "More controls: " + d[0]); r.appendChild(t);
        var sl = Front.slider({ label: d[0] + ", from " + d[1] + " to " + d[2], get: a.get, set: function (v) { a.to ? a.to(v) : a.set(v); }, start: a.from && function () { a.from(); }, done: a.done && function () { a.done(); }, text: function (v) { return a.to ? Math.round(v * 100) + "% of the way from " + d[1] + " to " + d[2] : say(v); } }); var e = el("div", "si-ends"); e.appendChild(el("span", "", d[1])); e.appendChild(sl); e.appendChild(el("span", "", d[2])); r.appendChild(e); c.appendChild(r); rows.push(sl); });
    }
    // a scene drawn from its own settings: a ring for each loop with its notes, the drone as the disc in the middle, the noise as rain behind
    function glyph(cv, v) {
      var g = Front.ctx(cv); if (!g) return false; var W = g.W, H = g.H, cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 3, i, n, seed = 7, rnd = function () { return (seed = seed * 16807 % 2147483647) / 2147483647; }; g.clearRect(0, 0, W, H);
      var hue = (+v.key * 210 + 160) % 360, dark = /aeolian|minpent|dorian/.test(v.mode), tl = Front.tilt([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (q) { return v["eq:" + q]; }));
      g.fillStyle = "hsl(" + hue + (dark ? " 26% 78%)" : " 42% 86%)"); g.fillRect(0, 0, W, H);
      n = Math.sqrt(v.noise) * 190; g.fillStyle = "hsl(" + hue + " 30% 30%)"; for (i = 0; i < n; i++) { g.globalAlpha = .12 + rnd() * .22; var x = rnd() * W, y = rnd() * H; if (tl > 2) g.fillRect(x, y, 1.1, 3 + rnd() * 5); else g.fillRect(x, y, 7 + rnd() * 16, 1.6); } g.globalAlpha = 1;
      var d = Math.sqrt(v.drone) * R * .72; if (d > 1) { g.fillStyle = "hsl(" + hue + (dark ? " 34% 34%)" : " 46% 44%)"); g.globalAlpha = .85; g.beginPath(); g.arc(cx, cy, d, 0, 7); g.fill(); g.globalAlpha = 1; }
      g.strokeStyle = g.fillStyle = "hsl(" + hue + " 40% 18%)"; for (i = 0; i < v.loops; i++) { var r = R * (.3 + .7 * (i + 1) / v.loops); g.lineWidth = 1; g.globalAlpha = .4; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.globalAlpha = 1; n = Math.max(1, Math.round(v.density * (1 + rnd() * 1.6))); for (var j = 0; j < n; j++) { var a = (j + rnd() * .6) / n * 6.283 + i; g.beginPath(); g.arc(cx + r * Math.cos(a), cy + r * Math.sin(a), 2.5, 0, 7); g.fill(); } } return true;
    }
    function say(v) {     // what a preset is, in a few words
      var p = []; if (v.loopsLvl > .02 && v.loops) p.push(Front.INST[v.inst] || v.inst); if (v.drone > .15) p.push("deep drone"); else if (v.drone > .02) p.push("soft drone"); if (v.noise > .5) p.push("strong " + (Front.tilt([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (q) { return v["eq:" + q]; })) > 2 ? "rain or wind" : "surf")); if (v.chimes > .2) p.push("wind chimes"); return p.join(", "); }
    function draw() {
      tbox.innerHTML = ""; tiles = F.refs().map(function (r) { var b = btn(tbox, "", function () { F.scene(r.ref, w.isPlaying() ? 6 : 0); slow(); }), c = el("canvas"), v = F.full(r.ref); c.setAttribute("aria-hidden", "true"); b.appendChild(c); b.appendChild(el("strong", "", r.name.replace(/ \(.*\)/, ""))); b.appendChild(el("span", "", r.mine ? "yours: " + say(v) : say(v))); return { r: r, b: b, c: c, v: v, ok: false }; });
    }
    function slow() {
      var at = F.where(), n = w.myPresets.list().map(function (p) { return p.name; }).join("|"); if (n !== sig) { sig = n; draw(); }
      var g = F.goal() || w.P, name = at.name.replace(/ \(.*\)/, ""), key = NN[+g.key] + " " + Front.MODE[g.mode]; if (big.textContent !== name) big.textContent = name;
      var t = key + (at.going ? ". Moving there…" : at.same ? "" : ", with your changes"); if (sub.textContent !== t) sub.textContent = t; reset.hidden = at.same;
      tiles.forEach(function (x) { if (!x.ok) x.ok = glyph(x.c, x.v); x.b.setAttribute("aria-pressed", String(x.r.ref === at.ref)); });
      Object.keys(keyB).forEach(function (k) { keyB[k].setAttribute("aria-pressed", String(k === String(g.key))); }); Object.keys(modeB).forEach(function (k) { modeB[k].setAttribute("aria-pressed", String(k === g.mode)); });
    }
    window.FrontNow = Front.make({ id: "simple", name: "Simple screen", build: build, slow: slow, paint: function () { rows.forEach(function (r) { r.sync(); }); }, css:
      ".fr-simple h2{font:600 .95rem/1.2 'Roboto Flex',system-ui;color:var(--fd);margin:0 0 .5rem}.si-now{display:flex;flex-wrap:wrap;align-items:baseline;gap:.2rem 1.2rem;margin:0}.si-now h1{font:600 clamp(2.4rem,6vw,4.2rem)/1 Oswald,sans-serif;margin:0}.si-now p{font:400 1.25rem/1.2 'Source Serif 4',Georgia,serif;margin:0;color:var(--fd)}.si-reset{border:0;background:none;text-decoration:underline;text-underline-offset:3px;min-height:40px;color:var(--fa)!important}" +
      ".si-tiles{margin-top:.6rem;display:grid;grid-template-columns:repeat(6,1fr);gap:.9rem}.si-tiles button{border:0;background:none;padding:0 0 .2rem;text-align:left;display:flex;flex-direction:column;border-radius:10px;min-width:0}.si-tiles canvas{width:100%;height:96px;border-radius:10px;display:block;margin-bottom:.35rem;box-shadow:0 0 0 1px var(--fl)}.si-tiles [aria-pressed=true] canvas{box-shadow:0 0 0 3px var(--fb),0 0 0 6px var(--fa)}.si-tiles strong{line-height:1.2;font-weight:620}.si-tiles span{font-size:.82rem;line-height:1.25;color:var(--fd)}" +
      ".si-dials{display:grid;grid-template-columns:1fr 1fr;gap:1rem 3.5rem;margin:1.5rem 0;padding:1.2rem 0 .7rem;border-top:1px solid var(--fl);border-bottom:1px solid var(--fl)}.si-d{margin-bottom:.8rem}.si-dt{display:flex;justify-content:space-between;align-items:baseline}.si-dt strong{font-size:1.1rem;line-height:1.2;font-weight:600}.si-more{border:0;background:none;color:var(--fa)!important;min-height:26px;padding:0;text-decoration:underline;text-underline-offset:3px;font-size:.9rem!important}.si-ends{display:grid;grid-template-columns:3rem 1fr 4rem;align-items:center;gap:.7rem;font-size:.92rem;color:var(--fd)}.si-d{display:grid;grid-template-columns:8rem 1fr;align-items:center;column-gap:1rem}.si-dt{flex-direction:column}" +
      ".si-keys,.si-modes{display:flex;flex-wrap:wrap;gap:.45rem;margin-bottom:1rem}.si-keys button{width:3.3rem;height:3rem;border-radius:8px;border:1px solid var(--fl);background:var(--fs);font-size:1.1rem!important}.si-modes button{border:1px solid var(--fl);background:var(--fs);border-radius:8px;padding:.45rem .8rem;text-align:left;min-height:3rem}.si-modes strong{display:block;font-weight:600;line-height:1.2}.si-modes span{font-size:.82rem;color:var(--fd)}.si-key [aria-pressed=true]{background:var(--fa);border-color:var(--fa);color:#fff!important}.si-key [aria-pressed=true] span{color:#d5ebe6}" +
      "@media(max-width:1000px){.si-tiles{grid-template-columns:repeat(4,1fr)}}@media(max-width:700px){.si-tiles{display:flex;overflow-x:auto;scroll-snap-type:x proximity;margin:0 -.9rem;padding:8px .9rem .6rem}.si-tiles button{flex:0 0 9rem;scroll-snap-align:center}.si-dials{grid-template-columns:1fr;gap:1.2rem;margin:1rem 0}.si-d{grid-template-columns:1fr;margin-bottom:.6rem}.si-dt{flex-direction:row}.si-more{min-height:40px}.si-keys{display:grid;grid-template-columns:repeat(5,1fr)}.si-keys button{width:auto}.si-modes{display:grid;grid-template-columns:1fr 1fr}}" });
  }
})();
