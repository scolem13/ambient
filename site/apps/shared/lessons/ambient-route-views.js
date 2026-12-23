// ambient-route-views.js — four other ways to show the Ambient Generator's routing, to choose between (ambient-route.js calls AmbientRouteViews.attach).
// All of them move the same controls as the wiring diagram: "sd" + sound + D | R | E | F (how much of a sound goes to each effect, 1 = 100%), and each
// effect's own level (verb, echo, f2mix), so one can switch between them at any time. The choice is kept in localStorage "amb-route-view".
//   one    one sound at a time: what happens to it, in a sentence and four sliders
//   room   the sounds as dots in a room: further back = more reverb, further right = more tape echo (sounds in one spot are drawn side by side)
//   desk   a mixing desk, sends on faders: choose an effect, the faders show how much of each sound goes there
//   grid   sounds down, effects across; the size of a circle = how much
//   wires  the wiring diagram as it was
(function () {
  "use strict";
  var AV = window.AmbientRouteViews = {}, KEY = "amb-route-view", VIEWS = [["one", "One sound at a time"], ["room", "Room"], ["desk", "Mixing desk"], ["grid", "Grid"], ["wires", "Wiring diagram"]];
  var FX = { D: { n: "Direct", c: "#d9d6c8", say: "the sound itself, with nothing added", max: 1.5 }, R: { n: "Reverb", c: "#57c9ba", say: "a large space ringing after it", lv: "verb" }, E: { n: "Tape echo", c: "#e0a44a", say: "slow, dark repeats", lv: "echo" }, F: { n: "Fancy delay", c: "#e07bb0", say: "the repeats chosen in Fancy delay", lv: "f2mix" } };
  AV.VIEWS = VIEWS;
  // the Room: where a dot sits for its sends, and back. t = distance 0..1: in the front half the reverb comes up, in the back half the direct sound goes
  AV.toRoom = function (d, r, e) { var t = d >= 1 ? Math.min(1, r) / 2 : .5 + (1 - d) / 2; return { x: Math.max(0, Math.min(1, e / 1.5)), t: t }; };
  AV.fromRoom = function (x, t) { return { D: t <= .5 ? 1 : 2 - 2 * t, R: t <= .5 ? 2 * t : 1, E: x * 1.5 }; };
  AV.attach = function (w, home, orig, o) {
    var el = SynthKit.kit.el, button = SynthKit.kit.button, SRC = o.SRC, DST = ["D", "R", "E", "F"].filter(function (d) { return w.c["sd" + SRC[0][0] + d]; }), lev = o.lev, cur = "one", who = "Drone", desk = "R", paints = {}, boxes = {};
    function send(s, d) { return w.c["sd" + s + d]; }
    function setSend(s, d, v) { var c = send(s, d); if (c) c.set(Math.max(0, Math.min(1.5, Math.round(v * 100) / 100))); }
    function fxLevel(d) { return d === "D" ? 1 : d === "F" && w.P.f2 === "off" ? 0 : w.c[FX[d].lv].value; }
    function fxText(d) { return d === "F" && w.P.f2 === "off" ? "switched off" : pct(w.c[FX[d].lv].value); }
    function pct(v) { v = Math.round(v * 100); return v ? v + "%" : "none"; }
    function m(v) { return v < 1e-5 ? 0 : Math.max(0, Math.min(1, 1 + Math.log10(v) / 3.2)); }   // a level as 0..1 (64 dB)
    function name(s) { return SRC.filter(function (x) { return x[0] === s; })[0][1]; }
    var pick = el("div", "sk-presets amb-vp"), pb = {}; pick.setAttribute("role", "group"); pick.setAttribute("aria-label", "Routing display"); pick.appendChild(el("span", "sk-cl", "Display"));
    VIEWS.forEach(function (v) { pb[v[0]] = button(pick, v[1], function () { show(v[0], true); }); }); home.insertBefore(pick, orig);
    function box(id, help) { var b = boxes[id] = el("div", "amb-v amb-v-" + id); b.appendChild(el("p", "amb-vh", help)); home.insertBefore(b, orig); return b; }
    function range(p, label, get, set, max, col) { var r = el("input"); r.type = "range"; r.min = 0; r.max = max; r.step = .01; r.setAttribute("aria-label", label); if (col) r.style.accentColor = col; r.oninput = function () { set(+r.value); if (paints[cur]) paints[cur](); }; r.sync = function () { var v = get(); if (Math.abs(r.value - v) > .006) r.value = v; r.setAttribute("aria-valuetext", pct(v)); }; r.sync(); p.appendChild(r); return r; }
    function fxRange(p, d) { if (d === "D") return null; var R = w.c[FX[d].lv].input; return range(p, "How loud the " + FX[d].n.toLowerCase() + " is for every sound", function () { return w.c[FX[d].lv].value; }, function (v) { w.c[FX[d].lv].set(v); }, +R.max, FX[d].c); }

    // ---- one sound at a time
    (function () {
      var b = box("one", "Choose a sound. The sliders are for that sound only."), row = el("div", "amb-vs"), say = el("p", "amb-vsay"), tb = el("div"), B = {}, rows = []; b.appendChild(row); b.appendChild(say); b.appendChild(tb); say.setAttribute("aria-live", "polite");
      SRC.forEach(function (s) { var x = B[s[0]] = button(row, s[1], function () { who = s[0]; paints.one(); }), g = el("i", "amb-vm"); x.appendChild(g); x._m = g; });
      DST.forEach(function (d) { var r = el("div", "amb-v1"), t = el("div", "amb-v1n"), st = el("strong", "", FX[d].n), ds = el("span", "", FX[d].say); st.style.color = FX[d].c; t.appendChild(st); t.appendChild(ds); r.appendChild(t);
        var sl = range(r, FX[d].n, function () { return send(who, d).value; }, function (v) { setSend(who, d, v); }, 1.5, FX[d].c), out = el("output"), n = el("div", "amb-v1x"); r.appendChild(out); r.appendChild(n); tb.appendChild(r);
        var nt = el("span"); n.appendChild(nt); var fr = fxRange(n, d); rows.push(function () { sl.sync(); sl.setAttribute("aria-label", name(who) + ": " + FX[d].n); out.textContent = pct(send(who, d).value); if (fr) { nt.textContent = FX[d].n + " level for every sound: " + fxText(d); fr.sync(); fr.disabled = d === "F" && w.P.f2 === "off"; } r.classList.toggle("amb-off0", send(who, d).value * fxLevel(d) < .005); }); });
      function word(v) { return v < .005 ? 0 : v < .3 ? "a little" : v < .75 ? "some" : v < 1.15 ? " " : "extra"; }
      paints.one = function () { SRC.forEach(function (s) { var on = s[0] === who; B[s[0]].classList.toggle("sk-on", on); B[s[0]].setAttribute("aria-pressed", String(on)); B[s[0]]._m.style.width = m(lev[s[0]] || 0) * 100 + "%"; }); rows.forEach(function (f) { f(); });
        var d = send(who, "D").value, parts = DST.slice(1).map(function (x) { var q = word(send(who, x).value); return q && fxLevel(x) > .005 ? (q + " " + FX[x].n.toLowerCase()).trim() : 0; }).filter(Boolean), dead = DST.slice(1).filter(function (x) { return send(who, x).value > .005 && fxLevel(x) <= .005; }).map(function (x) { return FX[x].n.toLowerCase(); });
        var t = "You hear the " + name(who).toLowerCase() + (d < .005 ? (parts.length ? " only through effects: " : " nowhere: every path is closed") : d < .75 ? " turned down" : d > 1.15 ? " turned up" : " at full level") + (parts.length ? (d < .005 ? "" : ", with ") + parts.join(parts.length > 2 ? ", " : " and ").replace(/, ([^,]*)$/, " and $1") : d < .005 ? "" : ", with no effects") + "." + (dead.length ? " No " + dead.join(" or ") + ": that effect is off." : ""); if (say.textContent !== t) say.textContent = t; };
    })();

    // ---- the room
    (function () {
      var b = box("room", "You are at the bottom edge. Drag a sound away from you for more reverb; past the middle line the direct sound fades too. Drag it right for more tape echo. Arrow keys work as well."), pad = el("div", "amb-vroom"), D = {}; b.appendChild(pad);
      pad.appendChild(el("span", "amb-vr-f", "far away: only reverb")); pad.appendChild(el("span", "amb-vr-n", "close: dry")); pad.appendChild(el("span", "amb-vr-e", "more echo →")); pad.appendChild(el("i", "amb-vr-mid")); pad.appendChild(el("i", "amb-vr-you"));
      function put(s, x, t) { var v = AV.fromRoom(Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, t))); setSend(s, "D", v.D); setSend(s, "R", v.R); setSend(s, "E", v.E); paints.room(); }
      function at(s) { return AV.toRoom(send(s, "D").value, send(s, "R").value, send(s, "E").value); }
      SRC.forEach(function (s) { var x = el("button", "amb-vdot"), r = el("i"), t = el("span", "", s[1]); x.type = "button"; x.appendChild(r); x.appendChild(t); pad.appendChild(x); D[s[0]] = { b: x, r: r };
        x.onpointerdown = function (e) { e.preventDefault(); x.focus(); x.setPointerCapture(e.pointerId); x._d = { x: e.clientX, y: e.clientY, p: at(s[0]) }; }; x.onpointerup = x.onpointercancel = function () { x._d = 0; };
        x.onpointermove = function (e) { if (!x._d) return; var q = pad.getBoundingClientRect(), d = x._d; put(s[0], d.p.x + (e.clientX - d.x) / q.width / .84, d.p.t - (e.clientY - d.y) / q.height / .76); };
        x.onkeydown = function (e) { var k = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, .05], ArrowDown: [0, -.05] }[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); var p = at(s[0]); put(s[0], p.x + k[0], p.t + k[1]); }; });
      var fr = el("div", "amb-vroomf"), F = []; b.appendChild(fr); DST.slice(1).forEach(function (d) { if (d === "F") return; var l = el("label"), t = el("span"); l.appendChild(t); var r = fxRange(l, d); fr.appendChild(l); F.push(function () { t.textContent = FX[d].n + ", all sounds: " + fxText(d); r.sync(); }); });
      paints.room = function () { var seen = []; SRC.forEach(function (s) { var p = at(s[0]), q = D[s[0]], n = 0; seen.forEach(function (z) { if (Math.abs(z.x - p.x) < .05 && Math.abs(z.t - p.t) < .05) n++; }); seen.push(p);
          q.b.style.left = Math.max(6, Math.min(94, 8 + p.x * 84 + (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 12.5)) + "%"; q.b.style.top = 12 + (1 - p.t) * 76 + "%"; q.b.classList.toggle("amb-vup", n % 2 === 1); q.b.style.zIndex = 5 - n; q.r.style.transform = "scale(" + (1 + m(lev[s[0]] || 0) * 1.1).toFixed(2) + ")"; q.b.style.opacity = 1 - p.t * .35;
          q.b.setAttribute("aria-label", s[1] + ": direct " + pct(send(s[0], "D").value) + ", reverb " + pct(send(s[0], "R").value) + ", echo " + pct(send(s[0], "E").value)); }); F.forEach(function (f) { f(); }); };
    })();

    // ---- the desk
    (function () {
      var b = box("desk", "Sends on faders. Choose what the faders set; each channel's fader is then how much of that sound goes there. The fader on the right is the effect's own return."), row = el("div", "amb-vs"), B = {}, ch = el("div", "amb-vdesk"), C = []; b.appendChild(row); b.appendChild(ch);
      DST.forEach(function (d) { B[d] = button(row, d === "D" ? "Direct (main mix)" : "To " + FX[d].n.toLowerCase(), function () { desk = d; build(); paints.desk(); }); });
      function strip(label, mk, meter, val, cls) { var s = el("div", "amb-vch " + (cls || "")), o = el("output"), mid = el("div", "amb-vchm"), mt = el("div", "amb-vmt"), f = el("i"); mt.appendChild(f); s.appendChild(o); var r = mk(mid); mid.appendChild(mt); s.appendChild(mid); s.appendChild(el("span", "", label)); ch.appendChild(s); C.push(function () { if (r) r.sync(); o.textContent = val(); f.style.height = m(meter()) * 100 + "%"; f.style.background = FX[desk].c; }); }
      function build() { ch.innerHTML = ""; C = []; SRC.forEach(function (s) { strip(s[1], function (p) { return range(p, s[1] + " to " + FX[desk].n, function () { return send(s[0], desk).value; }, function (v) { setSend(s[0], desk, v); }, 1.5, FX[desk].c); }, function () { return (lev[s[0]] || 0) * send(s[0], desk).value; }, function () { return pct(send(s[0], desk).value); }); });
        if (desk !== "D") strip(FX[desk].n + " return", function (p) { return fxRange(p, desk); }, function () { return lev[desk] || 0; }, function () { return fxText(desk); }, "amb-vret"); }
      build(); paints.desk = function () { DST.forEach(function (d) { var on = d === desk; B[d].classList.toggle("sk-on", on); B[d].setAttribute("aria-pressed", String(on)); }); C.forEach(function (f) { f(); }); };
    })();

    // ---- the grid
    (function () {
      var b = box("grid", "A bigger circle means more. Drag a circle up or down, or click it to switch it off and on. A faded column is an effect that is turned off."), t = el("div", "amb-vgrid"), P = []; t.style.setProperty("--n", DST.length); b.appendChild(t); t.appendChild(el("span"));
      DST.forEach(function (d) { var h = el("div", "amb-vgh"), s = el("strong", "", FX[d].n); s.style.color = FX[d].c; h.appendChild(s); var o2 = el("span"), r = fxRange(h, d); h.appendChild(o2); t.appendChild(h); P.push(function () { o2.textContent = d === "D" ? "" : fxText(d); if (r) r.sync(); h.style.opacity = fxLevel(d) > .005 ? 1 : .5; }); });
      SRC.forEach(function (s) { t.appendChild(el("strong", "amb-vgn", s[1])); DST.forEach(function (d) { var c = el("button", "amb-vgc"), i = el("i"), g = el("i", "amb-vgl"), o3 = el("span"), y0 = 0, v0 = 0, moved = false, last = 1; c.type = "button"; i.style.borderColor = FX[d].c; g.style.background = FX[d].c; [i, g, o3].forEach(function (x) { c.appendChild(x); }); t.appendChild(c); c.setAttribute("role", "slider"); c.setAttribute("aria-valuemin", 0); c.setAttribute("aria-valuemax", 150);
        function val() { return send(s[0], d).value; } function go(v) { setSend(s[0], d, v); paints.grid(); } function flip() { if (val() > .005) { last = val(); go(0); } else go(last); }
        c.onpointerdown = function (e) { e.preventDefault(); c.focus(); c.setPointerCapture(e.pointerId); y0 = e.clientY; v0 = val(); moved = false; c._d = 1; }; c.onpointermove = function (e) { if (!c._d) return; if (Math.abs(e.clientY - y0) > 3) moved = true; if (moved) go(v0 + (y0 - e.clientY) / 100); }; c.onpointerup = function () { if (c._d && !moved) flip(); c._d = 0; }; c.onpointercancel = function () { c._d = 0; };
        c.onkeydown = function (e) { var k = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); go(val() + k); } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); flip(); } };
        P.push(function () { var v = val(), z = Math.sqrt(v / 1.5) * 44, q = fxLevel(d) > .005 ? m((lev[s[0]] || 0) * v) : 0; i.style.width = i.style.height = z.toFixed(1) + "px"; g.style.width = g.style.height = (z * q).toFixed(1) + "px"; o3.textContent = pct(v); c.style.opacity = fxLevel(d) > .005 ? 1 : .45; c.setAttribute("aria-label", s[1] + " to " + FX[d].n); c.setAttribute("aria-valuenow", Math.round(v * 100)); c.setAttribute("aria-valuetext", pct(v)); }); }); });
      paints.grid = function () { P.forEach(function (f) { f(); }); };
    })();

    // what the new views leave to the side: the two delays' way into the reverb
    var ex = el("details", "amb-vex"), EX = []; ex.appendChild(el("summary", "", "Echoes into the reverb")); home.insertBefore(ex, orig); [["sdEchoR", "Tape echo", "E"], ["sdFancyR", "Fancy delay", "F"]].forEach(function (x) { var c = w.c[x[0]]; if (!c) return; var l = el("label"), t = el("span"); l.appendChild(t); var r = range(l, x[1] + " into the reverb", function () { return c.value; }, function (v) { c.set(v); }, 1.5, FX[x[2]].c); ex.appendChild(l); EX.push(function () { t.textContent = x[1] + ": " + pct(c.value); r.sync(); }); });
    function paint() { if (paints[cur]) { paints[cur](); EX.forEach(function (f) { f(); }); } }
    function show(v, keep) { if (!pb[v]) v = "one"; cur = v; VIEWS.forEach(function (x) { var on = x[0] === v; pb[x[0]].classList.toggle("sk-on", on); pb[x[0]].setAttribute("aria-pressed", String(on)); if (boxes[x[0]]) boxes[x[0]].hidden = !on; }); orig.hidden = v !== "wires"; ex.hidden = v === "wires"; if (keep) try { localStorage.setItem(KEY, v); } catch (e) {} paint(); }
    var first = "one"; try { first = localStorage.getItem(KEY) || first; } catch (e) {} show(first); w.routeView = show;
    return { paint: paint };
  };
  var s = document.createElement("style");
  s.textContent = ".amb-v[hidden],.amb-rt0[hidden],.amb-vex[hidden]{display:none}.amb-v{margin:.5rem 0}.amb-vh{font-size:.85rem;color:var(--site-ink-2);margin:.2rem 0 .6rem;max-width:44rem}.amb-vs{display:flex;flex-wrap:wrap;gap:.35rem;margin-bottom:.6rem}.amb-vs .btn{position:relative;overflow:hidden;padding-bottom:.45rem}.amb-vm{position:absolute;left:0;bottom:0;height:4px;background:#57c9ba}.amb-vsay{font-size:1.05rem;margin:.3rem 0 .7rem;min-height:2.6em}" +
    ".amb-v1{display:grid;grid-template-columns:13rem minmax(0,1fr) 3.5rem;gap:.1rem .8rem;align-items:center;border-top:1px solid var(--site-border);padding:.5rem 0}.amb-v1n{display:flex;flex-direction:column}.amb-v1n span,.amb-v1x{font-size:.8rem;color:var(--site-ink-2)}.amb-v1 input,.amb-vroomf input,.amb-vex input{width:100%;min-width:0}.amb-v1x{grid-column:2/-1;display:flex;gap:.8rem;align-items:center}.amb-v1x span{flex:0 0 auto}.amb-v1x input{max-width:12rem}.amb-off0 .amb-v1n{opacity:.55}.amb-v output{font-family:var(--font-mono);font-size:.8rem}" +
    ".amb-vroom{position:relative;height:340px;max-width:720px;border:1px solid var(--site-border);border-radius:4px;background:linear-gradient(#24504b,#2b3032 50%,#1a1c1e);overflow:hidden;touch-action:none;color:#f0ede4}.amb-vroom>span{position:absolute;font-size:.75rem;color:#c9c6bb;pointer-events:none}.amb-vr-f{top:.4rem;left:.6rem}.amb-vr-n{bottom:.4rem;left:.6rem}.amb-vr-e{bottom:.4rem;right:.6rem}.amb-vr-mid{position:absolute;left:0;right:0;top:50%;border-top:1px dashed #6a7075}.amb-vr-you{position:absolute;left:50%;bottom:-18px;width:36px;height:36px;border-radius:50%;background:#f0ede4}" +
    ".amb-vdot{position:absolute;transform:translate(-50%,-50%);border:0;background:none;color:#f0ede4;cursor:grab;display:flex;flex-direction:column;align-items:center;gap:.35rem;padding:.5rem;touch-action:none;font-size:.75rem;min-width:44px}.amb-vdot.amb-vup{flex-direction:column-reverse}.amb-vdot i{width:20px;height:20px;border-radius:50%;background:#e0a44a;box-shadow:0 0 0 2px #17191b}.amb-vdot span{text-shadow:0 1px 3px #000;white-space:nowrap}.amb-vroomf{display:flex;flex-wrap:wrap;gap:.4rem 1.5rem;margin-top:.6rem;font-size:.82rem}.amb-vroomf label{flex:1 1 14rem;max-width:20rem}" +
    ".amb-vdesk{display:flex;gap:.4rem;overflow-x:auto;padding-bottom:.3rem}.amb-vch{flex:1 0 4.2rem;max-width:7rem;display:flex;flex-direction:column;align-items:center;gap:.3rem;background:var(--site-surface);border:1px solid var(--site-border);border-radius:3px;padding:.5rem .2rem;text-align:center;font-size:.78rem}.amb-vret{margin-left:.8rem;border-color:#8a8f94}.amb-vchm{display:flex;gap:.5rem;height:180px}.amb-vchm input{writing-mode:vertical-lr;direction:rtl;height:180px;width:28px;touch-action:none}.amb-vmt{width:8px;height:100%;background:#111;border-radius:2px;display:flex;align-items:flex-end}.amb-vmt i{display:block;width:100%;border-radius:2px}" +
    ".amb-vgrid{display:grid;grid-template-columns:6rem repeat(var(--n),minmax(0,1fr));max-width:720px;align-items:stretch}.amb-vgh{display:flex;flex-direction:column;align-items:center;gap:.15rem;font-size:.82rem;padding:0 .3rem;text-align:center}.amb-vgh input{width:100%;min-width:0}.amb-vgh span{font-family:var(--font-mono);font-size:.72rem}.amb-vgn{align-self:center;font-size:.85rem}.amb-vgc{position:relative;height:66px;border:0;border-top:1px solid var(--site-border);background:none;color:var(--site-ink-2);cursor:ns-resize;touch-action:none}.amb-vgc i{position:absolute;left:50%;top:25px;transform:translate(-50%,-50%);border:2px solid;border-radius:50%}.amb-vgc .amb-vgl{border:0;opacity:.75}.amb-vgc span{position:absolute;left:0;right:0;bottom:1px;font-family:var(--font-mono);font-size:.68rem}" +
    ".amb-vex{font-size:.85rem;margin:.5rem 0}.amb-vex label{display:block;max-width:20rem;margin:.3rem 0}@media(max-width:700px){.amb-v1{grid-template-columns:minmax(0,1fr) 3.5rem}.amb-v1n{grid-column:1/-1}.amb-v1x{grid-column:1/-1;flex-wrap:wrap}.amb-v input[type=range]{min-height:34px}.amb-vgrid{grid-template-columns:4.2rem repeat(var(--n),minmax(0,1fr))}.amb-vdesk{gap:.2rem}.amb-vch{flex:1 1 2.6rem;min-width:0;font-size:.66rem}.amb-vret{margin-left:.3rem}.amb-vchm{gap:.15rem}}";
  document.head.appendChild(s);
})();
