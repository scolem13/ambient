// add.js — what the five options in options/sound share: a panel of their own in the generator (also in the list view and as a tab on a phone), and a
// sound source that goes where the generator's own sounds go. Loaded by each option's main.js; several options can be on one page.
//   AmbAdd.panel(w, { id, title, tab, on, about }) -> { sec, body, ctls, flag }      on = [label when off, label when on]; flag is w.c[id + "On"]
//   AmbAdd.part(w, { id, label, proc, code, make(api) -> { tick, wind, stop } })      a source with four sends, "sd" + id + D | R | E | F
//       api = { c, out (connect sounds here), node(options) -> Promise(AudioWorkletNode) }. tick(now) every 50 ms; wind(mode, seconds) when a gentle stop begins.
// How it reaches the mix without editing ambient-kit.js: that file's own hub() makes one gain per send into each of the four copies of the mix. While the
// generator builds itself, connect() is watched so the same four places can be found. In the app this would be one line: hub(x, "Outside").
(function () {
  "use strict"; if (window.AmbAdd) return;
  var A = window.AmbAdd = {}, K = SynthKit.kit, el = K.el, DST = { D: "Straight out", R: "Reverb", E: "Tape echo", F: "Fancy delay" };
  A.pct = function (v) { return v < .005 ? "off" : Math.round(v * 100) + "%"; };
  A.mtof = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
  A.NN = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
  A.name = function (m, oct) { m = Math.round(m); return A.NN[((m % 12) + 12) % 12] + (oct ? Math.floor(m / 12) - 1 : ""); };
  A.gen = function () { return SynthKit.widgets.filter(function (x) { return x.kind === "ambient" || x.presetList && x.routeView; })[0] || SynthKit.widgets.filter(function (x) { return x.scalePcs; })[0]; };

  // an on / off setting with a button: kept like the other controls (so Mine and Export save it), 0 or 1
  A.flag = function (w, key, b, v, words, on) {
    function show() { b.textContent = words[w.P[key] ? 1 : 0]; b.classList.toggle("sk-on", !!w.P[key]); b.setAttribute("aria-pressed", String(!!w.P[key])); }
    var c = w.c[key] = { el: el("span"), input: { min: 0, max: 1, type: "range" }, get value() { return w.P[key]; }, set: function (x) { x = x >= .5 ? 1 : 0; var ch = x !== w.P[key]; w.P[key] = x; show(); if (ch && on) on(x); } };
    w.P[key] = v; show(); b.addEventListener("click", function () { c.set(w.P[key] ? 0 : 1); }); return c;
  };

  var tabbed = false;
  A.panel = function (w, o) {
    var sec = el("section", "amb-m amb-m-full amb-add"), h = el("div", "amb-mh"), body = el("div", "amb-addb"), ctls = el("div", "amb-mc"); sec.setAttribute("aria-label", o.title);
    h.appendChild(el("strong", "", o.title)); var r = el("span", "amb-addh"); h.appendChild(r); sec.appendChild(h); sec.appendChild(body); if (o.about) body.appendChild(el("p", "amb-addp", o.about)); body.appendChild(ctls);
    var onB = el("button", "btn btn-sm amb-addon"), fold = el("button", "btn btn-sm", "Hide"); onB.type = fold.type = "button"; if (o.on) r.appendChild(onB); r.appendChild(fold);
    fold.setAttribute("aria-expanded", "true"); fold.onclick = function () { body.hidden = !body.hidden; fold.textContent = body.hidden ? "Show" : "Hide"; fold.setAttribute("aria-expanded", String(!body.hidden)); };
    var X = { sec: sec, body: body, ctls: ctls, head: r, flag: o.on ? A.flag(w, o.id + "On", onB, o.start || 0, o.on, o.change) : null };
    // a place in the panel view, the list view and the phone's tabs
    var host = w.host, li = el("li", "nav-item"), tab = el("button", "nav-link", o.tab || o.title); tab.type = "button"; tab.setAttribute("role", "tab"); li.setAttribute("role", "presentation"); li.appendChild(tab); var ul = null;
    function mark(y) { tab.classList.toggle("active", y); tab.setAttribute("aria-selected", String(y)); }
    function pick(go) { var p = sec.parentNode; [].forEach.call(p.children, function (x) { if (x.matches(".amb-m")) x.classList.toggle("amb-off", x !== sec); else if (x.matches(".amb-ckl")) x.hidden = true; }); [].forEach.call(ul.querySelectorAll(".nav-link"), function (a) { if (a !== tab) { a.classList.remove("active"); a.setAttribute("aria-selected", "false"); } }); mark(true); if (go) scrollBy(0, p.getBoundingClientRect().top - 64); window.dispatchEvent(new Event("resize")); }
    tab.onclick = function () { pick(true); };
    function place() {
      var p = host.classList.contains("amb-syn") && host.querySelector(".amb-panel"); if (p) { if (sec.parentNode !== p) p.insertBefore(sec, p.firstChild); } else if (sec.parentNode !== w.body) w.body.insertBefore(sec, w.body.firstChild);
      var u = host.classList.contains("amb-tabs") && host.querySelector(".amb-dock .nav-tabs"); if (u && li.parentNode !== u) { ul = u; u.insertBefore(li, u.children[1] || null); mark(false); u.addEventListener("click", function (e) { var b = e.target.closest(".nav-link"); if (b && b !== tab) mark(false); }); }
      if (u && ul) { if (!tabbed) { tabbed = true; pick(false); } else if (!tab.classList.contains("active")) sec.classList.add("amb-off"); } else sec.classList.remove("amb-off");
    }
    new MutationObserver(function () { setTimeout(place, 0); }).observe(host, { attributes: true, attributeFilter: ["class"] }); place(); X.show = function () { if (body.hidden) fold.click(); }; return X;
  };

  // the sends, as sliders in a box
  A.sends = function (w, id, box, d) {
    Object.keys(DST).forEach(function (k) { if (k === "F" && !w.c.shim) return; w.num("sd" + id + k, { label: "To " + DST[k].toLowerCase(), min: 0, max: 1.5, step: .01, value: d[k], fmt: A.pct }, box); });
  };

  // a canvas that draws only while it can be seen
  A.canvas = function (box, label, height, draw) {
    var cv = el("canvas", "amb-addc"); cv.setAttribute("role", "img"); cv.setAttribute("aria-label", label); cv.style.height = height + "px"; box.appendChild(cv); var last = 0;
    function loop(t) { requestAnimationFrame(loop); var W = cv.clientWidth, H = cv.clientHeight; if (!W || t - last < 30) return; last = t; var r = Math.min(2, window.devicePixelRatio || 1); if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); } var g = cv.getContext("2d"); g.setTransform(r, 0, 0, r, 0, 0); draw(g, W, H, t / 1000); }
    requestAnimationFrame(loop); return cv;
  };

  var loaded = new WeakMap();
  function load(c, p) { var m = loaded.get(c); if (!m) loaded.set(c, m = {}); if (!m[p.proc]) { var u = URL.createObjectURL(new Blob(["(" + p.code + ")()"], { type: "application/javascript" })); m[p.proc] = c.audioWorklet ? c.audioWorklet.addModule(u) : Promise.reject(new Error("no AudioWorklet")); } return m[p.proc]; }

  function hook(w) {
    if (w.addParts) return; w.addParts = []; var was = w.onStart;
    w.onStart = function (c, out) {
      var to = new Map(), pc = AudioNode.prototype.connect, halt, live = [], iv = 0;
      AudioNode.prototype.connect = function (d) { to.set(this, d); return pc.apply(this, arguments); };
      try { halt = was.call(w, c, out); } finally { AudioNode.prototype.connect = pc; }
      var run = w.run(); if (!run) return halt; var mix = {}; "DREF".split("").forEach(function (k) { mix[k] = to.get(run.sends["sdLoops" + k]); }); to = null;
      var solo = run.solo, wind = run.windDown, taps = run.taps, nodes = run.nodes, dead = false;
      w.addParts.forEach(function (p) {
        var inn = c.createGain(), gate = c.createGain(), L = { in: inn, gate: gate, p: p, e: null }, nd = []; inn.connect(gate);
        Object.keys(DST).forEach(function (k) { var g = c.createGain(), key = "sd" + p.id + k; if (!mix[k]) return; g.gain.value = key in w.P ? w.P[key] : 1; gate.connect(g); g.connect(mix[k]); run.sends[key] = g; nd.push(g); });
        L.nodes = nd; live.push(L);
        L.e = p.make({ c: c, out: inn, run: run, dead: function () { return dead; }, node: function (o) { return load(c, p).then(function () { if (dead) throw new Error("stopped"); var n = new AudioWorkletNode(c, p.proc, Object.assign({ numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] }, o || {})); n.onprocessorerror = function () { console.error("Ambient option " + p.id + ": the sound stopped with an error"); }; L.w = (L.w || []).concat(n); return n; }); } }) || {};
      });
      run.solo = function (x) { solo(x); live.forEach(function (L) { L.gate.gain.setTargetAtTime(x ? 0 : 1, c.currentTime, .05); }); };
      run.windDown = function (m, T) { wind(m, T); live.forEach(function (L) { if (L.e.wind) L.e.wind(m, T); }); };
      run.taps = function () { return taps().concat(live.map(function (L) { return [L.p.label, L.in]; })); };
      run.nodes = function () { var n = nodes(); live.forEach(function (L) { n[L.p.id] = L.in; }); return n; };
      run.added = live;
      function tick() { var now = c.currentTime; live.forEach(function (L) { if (L.e.tick) L.e.tick(now); }); } iv = setInterval(tick, 50); tick();
      return function () {
        dead = true; clearInterval(iv); halt();
        live.forEach(function (L) { if (L.e.stop) L.e.stop(); setTimeout(function () { (L.w || []).forEach(function (n) { n.port.postMessage({ kill: 1 }); n.port.onmessage = null; try { n.disconnect(); } catch (e) {} }); [L.in, L.gate].concat(L.nodes).forEach(function (n) { try { n.disconnect(); } catch (e) {} }); }, 300); });
      };
    };
  }
  A.part = function (w, p) { hook(w); w.addParts.push(p); "DREF".split("").forEach(function (k) { var q = "sd" + p.id + k; if (w.c[q] && w.sendKeys.indexOf(q) < 0) p.keys = (p.keys || []).concat(q); }); return p; };

  var s = document.createElement("style");
  s.textContent = ".amb-add{border-color:#46b8aa!important;background:var(--site-surface)}.amb-panel .amb-add{background:#26292c}.amb-addh{display:inline-flex;gap:.4rem}.amb-add .amb-mh strong{font-size:.95rem}.amb-addp{margin:.2rem 0 .6rem;max-width:60rem;font-size:.9rem;color:var(--site-ink-2);line-height:1.45}.amb-addc{display:block;width:100%;border-radius:4px;margin:.5rem 0;background:#17191b!important}.amb-addon{min-width:5.5rem}.amb-add .amb-addsay{min-height:1.5em;font-size:.88rem;color:var(--site-ink-2);margin:.3rem 0}.amb-add .sk-presets{margin:.4rem 0 .6rem}.amb-addd{margin:.5rem 0 0}.amb-addd>summary{cursor:pointer;font-size:.88rem!important;font-family:var(--font-mono);padding:.2rem 0}.amb-syn .sk-body .amb-add details{display:block}.amb-tabs .amb-add .sk-presets .btn{min-height:40px}" +
    ".amb-panel .amb-add .amb-mc .sk-c:not(.sk-s){width:5.2rem}.amb-panel .amb-add .amb-mc .sk-cl{font-size:.7rem}.amb-panel .amb-add .amb-mc .sk-c output{font-size:.72rem}.amb-panel .amb-add .amb-mc .sk-s{order:1;flex:0 1 13rem}.sk-w:not(.amb-syn) .amb-add .amb-mc{display:grid;grid-template-columns:repeat(auto-fill,minmax(11.5rem,1fr));gap:.45rem 1rem}" +
    ".amb-tabs .amb-panel .amb-add .amb-mc .sk-c:not(.sk-s){width:100%}.amb-tabs .amb-panel .amb-add .amb-mc .sk-c .sk-cl{font-size:.85rem}.amb-tabs .amb-panel .amb-add .amb-mc .sk-c output{font-size:.85rem}.amb-tabs .amb-add .amb-mc .sk-s{grid-template-columns:9rem minmax(0,1fr)!important}";
  document.head.appendChild(s);
})();
