// Compare: undo history for every setting, and two places (A and B) to keep versions in, with what differs between them.
// History: the settings are read a few times a second; once they have been still for a moment they become a step, named by what changed. Glides, presets and
// programs are waited for (a running program is not recorded). Going back uses w.morph over a short time, so only what differs moves and the loops are not started again.
(function () {
  "use strict";
  var sc = document.createElement("script"); sc.src = window.AMB_OPTION + "/../shared.js"; sc.onload = go; document.head.appendChild(sc);
  function go() {
    var M = MixKit, w = M.w, el = M.el, btn = M.btn, KEY = "amb-opt-ab", MAX = 80, SKIP = /^(lv|stopMode|stopT|trans|cue|view|energy|en:|cym)/;
    var nextT = null, H = [], at = -1, last = null, lastStr = "", quietAt = 0, going = 0, AB = { A: null, B: null }, on = null, lev = {}, blind = null, draw = function () {};
    try { var x0 = JSON.parse(localStorage.getItem(KEY)); if (x0) ["A", "B"].forEach(function (k) { if (x0[k] && x0[k].v) AB[k] = x0[k]; }); } catch (e) {}
    function saveAB() { try { localStorage.setItem(KEY, JSON.stringify(AB)); } catch (e) {} }
    function now() { var v = w.settings(), o = {}; Object.keys(v).sort().forEach(function (k) { if (!SKIP.test(k) || k === "lv") o[k] = v[k]; }); return o; }
    // what differs between two versions: [{ ks, label, a, b }], several keys of one thing together
    function diff(a, b) {
      var out = [], G = {}, ks = Object.keys(Object.assign({}, a, b)).sort();
      function group(id, label, k, ta, tb) { if (!G[id]) { G[id] = { ks: [], label: label, a: ta, b: tb }; out.push(G[id]); } G[id].ks.push(k); }
      function layer(v, p) { return v[p] == null ? "not there" : "there"; }
      ks.forEach(function (k) { if (SKIP.test(k)) return; var x = a[k], y = b[k], m; if (x === y || (typeof x === "number" && typeof y === "number" && Math.abs(x - y) <= 1e-4 + Math.abs(x) * 1e-4)) return; if ((x === "" || x == null) && (y === "" || y == null)) return;
        if (/^(l\d[srpu])$/.test(k)) { group("lfo", "LFO shapes and speeds", k, "", ""); return; }
        if (/^eq:/.test(k)) { var f = function (v) { var lo = (v["eq:0"] + v["eq:1"] + v["eq:2"] + v["eq:3"]) / 4, hi = (v["eq:6"] + v["eq:7"] + v["eq:8"] + v["eq:9"]) / 4, d = hi - lo; return d > 6 ? "bright" : d < -18 ? "dark" : d < -6 ? "mellow" : "even"; }; group("eq", "Noise EQ", k, f(a), f(b)); return; }
        if (/^voice:/.test(k)) { var n = function (v) { var c = 0, t = []; for (var j = 1; j <= 12; j++) if (typeof v["voice:" + j + ":st"] === "number") { c++; if (t.length < 3) t.push(M.show("voice:1:st", v["voice:" + j + ":st"])); } return t.join(" ") + (c > 3 ? " +" + (c - 3) : ""); }; group("voices", "Drone voices", k, n(a), n(b)); return; }
        if ((m = /^(?:(n)|(d))(?:l:(\d)$|(\d)\w+$)/.exec(k)) && (a[(m[1] || m[2]) + "l:" + (m[3] || m[4])] == null || b[(m[1] || m[2]) + "l:" + (m[3] || m[4])] == null) || (m = /^(?:(noise)|(drone))()(\d)$/.exec(k)) && (a[m[1] ? "nl:" + m[4] : "dl:" + m[4]] == null || b[m[1] ? "nl:" + m[4] : "dl:" + m[4]] == null)) { var kind = m[1] ? "n" : "d", q = m[3] || m[4]; group(kind + q, (m[1] ? "Noise" : "Drone") + " layer " + q, k, layer(a, kind + "l:" + q), layer(b, kind + "l:" + q)); return; }
        out.push({ ks: [k], label: M.label(k), a: M.show(k, x), b: M.show(k, y) }); });
      return out; }
    function presetName(v) {   // is this one of the presets?
      var hit = null; w.presetList.concat().some(function (p) { var f = facts(p); if (f && Object.keys(f).every(function (k) { return SKIP.test(k) || k === "cell:notes" || /^(lfo:|l\d)/.test(k) || close2(f[k], v[k]); })) { hit = p.name; return true; } }); if (hit) return hit;
      w.myPresets.list().some(function (p) { var f = p.v || {}; if (Object.keys(f).length > 20 && Object.keys(f).every(function (k) { return SKIP.test(k) || close2(f[k], v[k]); })) { hit = p.name; return true; } }); return hit; }
    var FC = {}; function facts(p) { return FC[p.name] || (FC[p.name] = w.factorySettings(p)); }
    function close2(a, b) { return a === b || (a === "" && b == null) || (typeof a === "number" && typeof b === "number" && Math.abs(a - b) <= .002 + Math.abs(a) * .002); }
    function title(a, b) { var d = diff(a, b); if (!d.length) return null; var p = d.length > 4 && presetName(b); if (p) return { t: p, s: "preset", n: d.length }; if (d.length === 1) return { t: d[0].label, s: d[0].a || d[0].b ? d[0].a + " → " + d[0].b : "changed", n: 1 };
      return { t: d.slice(0, 2).map(function (x) { return x.label; }).join(", "), s: d.length > 2 ? "and " + (d.length - 2) + " more" : "", n: d.length }; }

    // ---- watching
    function busy() { return (w.morphing && w.morphing()) || w.gliding() || (w.program && w.program.state()) || document.querySelector(".sk-knob:active,input[type=range]:active"); }
    function look() {
      var t = performance.now(), prog = w.program && w.program.state(); if (prog) { going = 0; lastStr = ""; return; }
      var v = now(), s = JSON.stringify(v); if (s !== lastStr) { lastStr = s; last = v; quietAt = t; return; } if (busy() || t - quietAt < 600) return;
      if (going) { going = 0; H[at].v = v; H[at].s = s; return; } if (at >= 0 && H[at].s === s) return;
      var h = at < 0 ? { t: "The start", s: presetName(v) || "", n: 0 } : title(H[at].v, v); if (h && nextT && AB[nextT] && !diff(AB[nextT].v, v).length) h = { t: "Version " + nextT, s: AB[nextT].name || "", n: h.n }; nextT = null; if (!h) { H[at].v = v; H[at].s = s; return; }
      h.v = v; h.s0 = h.s; h.sub = h.s; h.s = s; h.when = new Date(); H = H.slice(0, at + 1); H.push(h); if (H.length > MAX) H.shift(); at = H.length - 1; draw(); }
    function force() { var v = now(), s = JSON.stringify(v); if (at >= 0 && H[at].s !== s && !going) { last = v; lastStr = s; quietAt = 0; look(); } }
    function move(v, T) { if (w.program && w.program.state()) w.program.stop(); w.morph(v, T == null ? .3 : T); measure.t = performance.now() + 4000; }
    function goTo(i) { force(); i = Math.max(0, Math.min(H.length - 1, i)); if (i === at) return; at = i; going = 1; lastStr = ""; move(H[i].v); draw(); }
    setInterval(look, 250); setTimeout(look, 0);
    addEventListener("keydown", function (e) { if (!(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== "z") return; var t = e.target; if (t && (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && !/range|checkbox/.test(t.type)))) return; e.preventDefault(); goTo(at + (e.shiftKey ? 1 : -1)); });

    // ---- A and B
    function keep(k) { AB[k] = { v: now(), name: H[at] && H[at].sub !== "" && at > 0 ? H[at].t : presetName(now()) || "", at: Date.now() }; lev[k] = null; on = k; saveAB(); draw(); }
    function hear(k) { if (!AB[k]) return keep(k); if (on && AB[on] && !same(on)) { /* changed since: it stays in the history */ force(); } on = k; nextT = k; move(AB[k].v); draw(); }
    function same(k) { return AB[k] && !diff(AB[k].v, now()).length; }
    function take(d, k) { var o = k === "A" ? "B" : "A"; d.ks.forEach(function (x) { if (x in AB[o].v) AB[k].v[x] = AB[o].v[x]; else delete AB[k].v[x]; }); lev[k] = null; saveAB(); if (on === k && !blind) move(AB[k].v); draw(); }
    // the loudness of each while it plays: the mean square of the last twelve seconds or so
    var an = null, buf = new Float32Array(2048); function measure() { var r = w.run(); if (!r || !w.out) { an = null; return; } if (!an || an.o !== w.out) { var a = r.ctx.createAnalyser(); a.fftSize = 2048; w.out.connect(a); an = { o: w.out, a: a }; }
      if (!on || (w.morphing && w.morphing()) || performance.now() - (measure.t || 0) < 0) return; an.a.getFloatTimeDomainData(buf); var q = 0; for (var i = 0; i < 2048; i++) q += buf[i] * buf[i]; q /= 2048; if (q < 1e-9) return; var L = lev[on] || (lev[on] = { m: q, n: 0 }); L.n++; var f = Math.max(1 / L.n, .008); L.m += (q - L.m) * f; }
    function louder() { var a = lev.A, b = lev.B; if (!a || !b || a.n < 80 || b.n < 80) return null; return 10 * Math.log10(b.m / a.m); }

    var bar, sheet = M.sheet({ id: "compare", title: "Compare", about: "Two versions, side by side, and every step you took.", slim: true, build: function (body, S) {
      body.classList.add("cp"); var top = el("div", "cp-top"), ab = el("div", "cp-ab"), hist = el("div", "cp-h"), low = el("div", "cp-low"); [top, low].forEach(function (x) { body.appendChild(x); });
      var undo = btn(null, "↶ Undo", function () { goTo(at - 1); }), redo = btn(null, "↷ Redo", function () { goTo(at + 1); }); undo.title = "Ctrl or ⌘ Z"; redo.title = "Shift Ctrl or ⌘ Z"; var ur = el("div", "cp-ur"); ur.appendChild(undo); ur.appendChild(redo); top.appendChild(ab); top.appendChild(ur);
      var P = {}; ["A", "B"].forEach(function (k) { var c = el("div", "cp-c cp-" + k), b = btn(c, "", function () { blind ? guessHear(k) : hear(k); }, "cp-big"), l = el("b", "", k), n = el("span"), kp = btn(c, "Keep the sound now as " + k, function () { keep(k); }, "cp-keep"); b.appendChild(l); b.appendChild(n); P[k] = { c: c, b: b, l: l, n: n, k: kp }; ab.appendChild(c); });
      var mid = el("div", "cp-mid"), lv = el("span", "cp-lv"), bl = btn(mid, "Hide which is which", function () { if (blind) { blind = null; } else { blind = { A: Math.random() < .5 ? "A" : "B" }; blind.B = blind.A === "A" ? "B" : "A"; guessHear("A"); } draw(); }); mid.appendChild(lv); ab.appendChild(mid);
      function guessHear(k) { blind.now = k; on = blind[k]; move(AB[on].v); draw(); }
      var dl = el("div", "cp-d"), hb = el("div", "cp-hb"); low.appendChild(dl); low.appendChild(hist); hist.appendChild(el("h3", "", "Steps")); hist.appendChild(hb);
      draw = function () {
        ["A", "B"].forEach(function (k) { var p = P[k], v = AB[k]; p.l.textContent = blind ? (k === "A" ? "1" : "2") : k; p.b.classList.toggle("on", blind ? blind.now === k : on === k); p.b.setAttribute("aria-pressed", String(blind ? blind.now === k : on === k)); p.n.textContent = blind ? "Hear it" : !v ? "Empty. Press to keep the sound you have now." : (v.name || "Your version") + (on === k && !same(k) ? " (you have changed it since)" : ""); p.k.hidden = !v || !!blind; p.b.setAttribute("aria-label", blind ? "Hear version " + p.l.textContent : v ? "Hear " + k + ": " + (v.name || "your version") : "Keep the sound now as " + k); });
        var both = AB.A && AB.B; mid.hidden = !both; bl.textContent = blind ? "Show which is which" : "Hide which is which"; bl.classList.toggle("on", !!blind); undo.disabled = at <= 0; redo.disabled = at >= H.length - 1;
        dl.innerHTML = ""; dl.hidden = !both || !!blind; if (both && !blind) { var D = diff(AB.A.v, AB.B.v); dl.appendChild(el("h3", "", D.length ? D.length + (D.length === 1 ? " difference" : " differences") : "A and B are the same")); var g = el("div", "cp-dl"); dl.appendChild(g);
          D.forEach(function (d) { var r = el("div", "cp-dr"); r.appendChild(el("span", "cp-dn", d.label)); ["A", "B"].forEach(function (k) { var o = k === "A" ? "B" : "A", b = btn(r, (k === "A" ? d.a : d.b) || k + "’s", function () { take(d, o); }, "cp-v cp-" + k); b.title = b.textContent + ". Use this in " + o + " too"; b.setAttribute("aria-label", d.label + ", " + k + ": " + b.textContent + ". Use it in " + o + " too"); }); g.appendChild(r); }); if (D.length) dl.appendChild(el("p", "cp-tip", "Press a value to use it in the other version too.")); }
        hb.innerHTML = ""; H.forEach(function (h, i) { var b = btn(null, "", function () { goTo(i); }, "cp-s" + (i === at ? " on" : "") + (i > at ? " cp-f" : "")); b.appendChild(el("b", "", h.t)); b.appendChild(el("span", "", h.sub || "")); if (i === at) b.setAttribute("aria-current", "step"); hb.insertBefore(b, hb.firstChild); });
        var cur = hb.querySelector(".on"); if (cur) hb.scrollTop = Math.max(0, cur.offsetTop - hb.offsetTop - 40); };
      S.every(100, measure); S.every(500, function () { var d = louder(), t = d == null ? (w.isPlaying() ? "Listen to each for about 12 seconds to compare how loud they are." : "") : Math.abs(d) < 1 ? "About equally loud." : (blind ? "One is " : (d > 0 ? "B is " : "A is ")) + "about " + Math.abs(d).toFixed(0) + " dB louder. Louder often seems better."; if (lv.textContent !== t) lv.textContent = t; if (!blind) ["A", "B"].forEach(function (k) { if (on === k && AB[k]) { var t2 = (AB[k].name || "Your version") + (same(k) ? "" : " (you have changed it since)"); if (P[k].n.textContent !== t2) P[k].n.textContent = t2; } }); });
      S.leave(function () { draw = function () {}; blind = null; if (an) { try { an.o.disconnect(an.a); } catch (e) {} an = null; } }); draw();
    } });
    w.compare = { history: function () { return H.map(function (h) { return { t: h.t, s: h.sub, n: h.n }; }); }, at: function () { return at; }, go: goTo, undo: function () { goTo(at - 1); }, redo: function () { goTo(at + 1); }, keep: keep, hear: hear, AB: AB, diff: diff, now: now, louder: louder, sheet: sheet };
    var s = document.createElement("style");
    s.textContent = ".cp-top{display:flex;gap:.8rem;align-items:stretch;flex-wrap:wrap}.cp-ab{display:flex;gap:.6rem;flex:1;align-items:stretch;flex-wrap:wrap}.cp-c{flex:1 1 13rem;max-width:21rem;display:flex;flex-direction:column;gap:.3rem}.cp-A{--c:#57c9ba}.cp-B{--c:#e0a44a}.mk-b.cp-big{display:flex;align-items:center;gap:.8rem;text-align:left;width:100%;min-height:58px;border:2px solid #50555a;background:#26292c}.cp-big b{font:600 1.9rem/1 var(--font-display);color:var(--c)}.cp-big span{font:400 .86rem/1.3 system-ui,sans-serif}.mk-b.cp-big.on{border-color:var(--c);background:#34383c}.mk-b.cp-keep{align-self:flex-start;background:none;border-color:transparent;text-decoration:underline;min-height:28px;padding:0 .2rem;color:#c9c6bb;font-size:.75rem}" +
      ".cp-mid{flex:1 1 12rem;max-width:22rem;display:flex;flex-direction:column;gap:.35rem;align-items:flex-start;font-size:.84rem;color:#c9c6bb}.cp-ur{display:flex;gap:.4rem;align-items:flex-start}.cp-low{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(15rem,1fr);gap:1.2rem;margin-top:.7rem}.cp-d[hidden]+.cp-h{grid-column:1/-1}.cp-dl{display:grid;grid-template-columns:repeat(auto-fill,minmax(21rem,1fr));gap:0 1.4rem;max-height:13.5rem;overflow:auto}.cp-dr{display:grid;grid-template-columns:minmax(0,1fr) 6.2rem 6.2rem;gap:.3rem;align-items:center;border-top:1px solid #3d4246;padding:.2rem 0;font-size:.84rem}.mk-b.cp-v{min-height:28px;padding:.1rem .35rem;font-size:.74rem;background:none;border-color:transparent;color:var(--c);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}.mk-b.cp-v:hover{border-color:var(--c)}.cp-tip{margin:.4rem 0 0;font-size:.8rem;color:#b7b5ac}" +
      ".cp-hb{display:flex;flex-direction:column;gap:2px;max-height:13.5rem;overflow:auto;position:relative}.mk-b.cp-s{display:flex;justify-content:space-between;gap:.8rem;text-align:left;min-height:30px;border:0;border-left:3px solid #50555a;border-radius:0;background:#26292c;padding:.25rem .6rem}.cp-s b{font-weight:600;font-size:.78rem}.cp-s span{color:#b7b5ac;font-size:.74rem;text-align:right}.mk-b.cp-s.on{background:#34383c;border-left-color:#57c9ba}.cp-s.on span{color:#f0ede4}.mk-b.cp-f{opacity:.55}@media(max-width:700px){.cp-low{grid-template-columns:minmax(0,1fr);gap:.8rem}.cp-c{flex:1 1 9rem}.cp-dl{grid-template-columns:minmax(0,1fr);max-height:none}.cp-dr{grid-template-columns:minmax(0,1fr) 5.4rem 5.4rem}.mk-b.cp-v,.mk-b.cp-s,.mk-b.cp-keep{min-height:40px}.cp-hb{max-height:none}.cp-ur{order:-1;flex:1 0 100%}}";
    document.head.appendChild(s);
  }
})();
