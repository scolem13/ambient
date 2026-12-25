// ambient-synth.js — the Ambient Generator's panel view (ambient-kit.js calls AmbientPanel.attach(w, parts)): the widget laid out like the front
// of a synthesizer, modules with knobs and faders. It moves the real controls into the modules (a comment marks each one's place) and
// back, so nothing is kept twice. On a phone (700px or less; the Tabs / All modules button, kept in "amb-tabs", decides otherwise) the modules
// are panes of a Quarto tabset (its markup, our switching), knobs become full-width sliders, and a dock at the foot holds the tabs, the preset
// and Play. Pane switching never moves the real controls again. Kept in localStorage "amb-panel" ("0" = the list view); on unless turned off.
(function () {
  "use strict";
  window.AmbientPanel = { attach: function (w, parts) {
    var el = SynthKit.kit.el, B = parts.boxes, host = w.host, panel = el("div", "amb-panel"), moved = [], on = false;
    // name, sub-preset section, controls (f: = a fader), boxes moved whole
    var MODS = [
      ["Master", null, [window.AMB_SHOW ? "f:energy" : "", "f:drive", "bright"], [".amb-take", "cue", "stop"], "amb-m-wide"],
      ["Tape loops", "loops", ["inst", "btype", "f:loopsLvl", "loops", "spread", "density", "pace", "oct"], ["rings"], "amb-m-wide"],
      ["Key", "key", ["key", "mode"], []],
      ["Drone", "drone", ["dtype", "f:drone", "ddet"], ["^dstrip", "^dpane"]],
      ["Drone voice", "voice", ["dvWave", "dvA", "dvH", "dvR", "dvCut", "dvLvl"], []],
      ["Wavetable", null, [], ["wave"], "amb-m-full"],
      ["Space and tone", "space", ["f:verb", "decay", "f:echo", "fb", "f:shim", "shimI", "shimT"], []],
      ["Fancy delay", null, ["f2", "f:f2mix", "f2time", "f2fb", "f2int"], []],
      ["Noise", "noise", ["color", "f:noise", "room", "swell", "rate"], ["^nstrip", "^npane", ".amb-eq:not(.amb-leq)"]],
      ["Struck bell", "bell", ["f:sbLvl", "sbKind", "sbPitch", "sbNote", "sbEvery", "sbVary", "sbHard"], [".amb-sbmck"], "amb-m-wide"],
      ["Wind chimes", "chimes", ["f:chimes", "chTune", "chLow", "chHard", "chRing", "chLevel", "chWidth"], []],
      window.AMB_SHOW && ["Cymbal swells", "cymbals", ["f:cymbals", "cyLevel", "cyRev", "cySpeed", "cyVary", "cyWidth"], [".amb-cym .amb-ck"]],
      ["Mixer", null, [], ["mix"]],
      ["Notes", null, [], ["notes"], "amb-m-full"], B.cell && ["Cell", "cell", [], ["cell"], "amb-m-full"], B.clips && ["Cell board", null, [], ["clips"], "amb-m-full"], B.route && ["Routing", null, [], ["route"], "amb-m-full"], B.tape && ["Tape delay system", "tape", [], ["tape"], "amb-m-full"], B.wear && ["Wear", "wear", [], ["wear"], "amb-m-wide"], B.jump && ["Long piece", "jump", [], ["jump"], "amb-m-wide"], ["Program", null, [], ["program"], "amb-m-full"],
      ["LFOs", "lfo", [], ["lfo"], "amb-m-full"], ["Drone voices", null, [], ["drone"], "amb-m-full"], window.AMB_SHOW && ["Energy", "energy", [], [".amb-en"], "amb-m-full"]
    ].filter(Boolean);
    // the mixer: a fader for each loop (the same numbers as the Loops list)
    var mix = B.mix = el("div", "amb-mix"); mix.hidden = true; w.body.appendChild(mix);
    function drawMix() { if (mix.contains(document.activeElement) && mix.children.length === w.P.loops) { [].forEach.call(mix.querySelectorAll("input"), function (r, i) { if (r !== document.activeElement) r.set(); }); return; } mix.innerHTML = "";
      for (var i = 0; i < w.P.loops; i++) (function (i) { var l = el("label", "amb-mixc"), r = el("input"), o = el("output"); r.type = "range"; r.min = 0; r.max = 200; r.setAttribute("aria-label", "Loop " + (i + 1) + " volume"); r.set = function () { r.value = Math.round((w.P.loopLvl[i] == null ? 1 : w.P.loopLvl[i]) * 100); o.textContent = r.value; };
        r.oninput = function () { w.P.loopLvl[i] = r.value / 100; o.textContent = r.value; w.pushLoop(i); }; r.onchange = function () { w.renderLoops(); }; r.set(); [o, r, el("span", "", "" + (i + 1))].forEach(function (x) { l.appendChild(x); }); mix.appendChild(l); })(i); }
    var rl = w.renderLoops; w.renderLoops = function () { rl(); drawMix(); }; drawMix();
    var els = [];
    MODS.forEach(function (M) {
      var m = el("section", "amb-m " + (M[4] || "")), h = el("div", "amb-mh"), c = el("div", "amb-mc"); h.appendChild(el("strong", "", M[0])); if (M[1] && w.subPicker) w.subPicker(h, M[1]); m.appendChild(h); m.appendChild(c); panel.appendChild(m); m.setAttribute("aria-label", M[0]);
      M[2].forEach(function (k) { var f = /^f:/.test(k), x = w.c[k.replace("f:", "")]; if (x) els.push([x.el, c, f]); });
      M[3].forEach(function (k) { var top = k[0] === "^"; k = k.replace("^", ""); var x = k[0] === "." ? host.querySelector(k) : B[k]; if (x) els.push([x, m, false, top && c]); });
    });
    // the phone layout: which modules each tab shows
    var TABS = [["Main", ["Presets", "Master", "Key"]], ["Notes", ["Notes"]], ["Cell", ["Cell"]], ["Board", ["Cell board"]], ["Drone", ["Drone", "Wavetable", "Drone voice", "Drone voices"]], ["Loops", ["Tape loops", "Mixer", "Wear", "Long piece"]], ["Space", ["Space and tone", "Fancy delay", "Tape delay system"]],
      ["Routing", ["Routing"]], ["Noise", ["Noise"]], ["Bells", ["Struck bell", "Wind chimes", "Cymbal swells"]], ["LFOs", ["LFOs"]], ["Program", ["Program"]], ["Energy", ["Energy"]]].filter(function (t) { return t[1].some(function (n) { return MODS.some(function (m) { return m[0] === n; }); }); });
    var pm = el("section", "amb-m amb-m-pre amb-m-full"), ph = el("div", "amb-mh"); ph.appendChild(el("strong", "", "Presets")); pm.appendChild(ph); pm.setAttribute("aria-label", "Presets");
    [].forEach.call(w.body.children, function (x) { if (x.matches(".sk-presets")) els.push([x, pm, false]); }); panel.insertBefore(pm, panel.firstChild);
    var tabs = false, tab = "Main", dock = el("div", "amb-dock panel-tabset"), ul = el("ul", "nav nav-tabs"), bar = el("div", "amb-dockb"), tb = {}, uid = "amb-tab-" + SynthKit.widgets.indexOf(w) + "-"; ul.setAttribute("role", "tablist"); ul.setAttribute("aria-label", "Parts of the generator");
    TABS.forEach(function (t, i) { var li = el("li", "nav-item"), a = el("button", "nav-link", t[0]); a.type = "button"; a.id = uid + i; li.setAttribute("role", "presentation"); a.setAttribute("role", "tab"); a.onclick = function () { pickTab(t[0], true); };
      a.onkeydown = function (e) { var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); var n = TABS[(i + d + TABS.length) % TABS.length][0]; pickTab(n, true); tb[n].focus(); }; li.appendChild(a); ul.appendChild(li); tb[t[0]] = a; });
    var ps = el("select", ""); ps.setAttribute("aria-label", "Preset");
    function fillPs() { if (w.presetOptions) w.presetOptions(ps, "all", "Preset…"); } fillPs(); var onp = w.onPresets; w.onPresets = function () { if (onp) onp(); fillPs(); };
    ps.onchange = function () { var n = ps.value.slice(2), mine = ps.value[0] === "m", p = ps.value && (mine ? w.myPresets.list() : w.presetList).filter(function (x) { return x.name === n; })[0]; if (p) { if (mine) w.loadSettings(p.v); else w.preset(p); } };
    var dp = el("button", "btn btn-primary amb-dockp"); dp.type = "button"; dp.onclick = function () { w.playBtn.click(); }; function dpt() { var t = w.playBtn.textContent; dp.textContent = t.length > 12 ? "■ Stop now" : t; } dpt(); new MutationObserver(dpt).observe(w.playBtn, { childList: true, characterData: true, subtree: true });
    var kb = el("button", "btn amb-dockk", "⌨"); kb.type = "button"; kb.title = "Volume, keyboard, MIDI and mic"; kb.setAttribute("aria-label", kb.title); kb.setAttribute("aria-pressed", "false");
    kb.onclick = function () { var y = document.body.classList.toggle("amb-barshow"); kb.setAttribute("aria-pressed", String(y)); place(); };
    // the site's strip at the foot of the window gives way while the dock is on screen
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { document.body.classList.toggle("amb-docked", !!(tabs && on && e[e.length - 1].isIntersecting)); place(); }).observe(dock);
    bar.appendChild(ps); bar.appendChild(kb); bar.appendChild(dp); dock.appendChild(ul); dock.appendChild(bar);
    function mods() { return [].filter.call(panel.children, function (x) { return x.matches(".amb-m"); }); }
    function pickTab(n, go) { tab = n; var T = TABS.filter(function (t) { return t[0] === n; })[0]; mods().forEach(function (m) { m.classList.toggle("amb-off", T[1].indexOf(m.getAttribute("aria-label")) < 0); });
      TABS.forEach(function (t) { var a = tb[t[0]], y = t[0] === n; a.classList.toggle("active", y); a.setAttribute("aria-selected", String(y)); a.tabIndex = y ? 0 : -1; if (y && go) ul.scrollTo({ left: a.offsetLeft - ul.clientWidth / 2 + a.offsetWidth / 2, behavior: "smooth" }); });
      [].forEach.call(panel.querySelectorAll(".amb-m:not(.amb-off)>details"), function (d) { d.open = true; }); gl.hidden = n !== "Main";
      panel.setAttribute("role", "tabpanel"); panel.setAttribute("aria-labelledby", tb[n].id);
      if (go) { var y = panel.getBoundingClientRect().top; scrollBy(0, y - 64); } if (w.drawCell && n === "Cell") w.drawCell(); if (w.drawNotes && n === "Notes") w.drawNotes(); w.view.dirty = true; window.dispatchEvent(new Event("resize")); }
    function place() { var k = document.getElementById("sk-bar"), h = k ? k.getBoundingClientRect().height : 0; dock.style.bottom = h + "px"; }
    function setTabs(x) { tabs = x; host.classList.toggle("amb-tabs", x); if (on) host.classList.toggle("sk-knobs", !x); tbn.textContent = x ? "All modules" : "Tabs";
      if (x) { panel.parentNode.insertBefore(dock, panel.nextSibling); pickTab(tab); place(); } else { dock.remove(); document.body.classList.remove("amb-docked"); panel.removeAttribute("role"); panel.removeAttribute("aria-labelledby"); mods().forEach(function (m) { m.classList.remove("amb-off"); }); gl.hidden = false; if (w.drawNotes) w.drawNotes(); w.view.dirty = true; window.dispatchEvent(new Event("resize")); } }
    addEventListener("resize", function () { if (tabs) place(); });
    var mq = matchMedia("(max-width:700px)"); function tabPref() { var p = null; try { p = localStorage.getItem("amb-tabs"); } catch (e) {} return p === "1" ? true : p === "0" ? false : mq.matches; }
    mq.addEventListener("change", function () { if (on && tabPref() !== tabs) setTabs(tabPref()); });
    var tbn = SynthKit.kit.button(w.tools, "Tabs", function () { setTabs(!tabs); try { if (tabs === mq.matches) localStorage.removeItem("amb-tabs"); else localStorage.setItem("amb-tabs", tabs ? "1" : "0"); } catch (e) {} }); w.tools.insertBefore(tbn, w.playBtn);
    var gl = el("label", "amb-ckl", "Sub-presets glide over "), gi = el("input", "amb-time"); gi.type = "number"; gi.min = 0; gi.max = 600; gi.value = 2; gi.oninput = function () { w.subGlide = Math.max(.05, +gi.value || 0); }; gl.appendChild(gi); gl.appendChild(document.createTextNode(" s")); panel.insertBefore(gl, panel.firstChild);
    function set(x) {
      if (x === on) return; on = x; host.classList.toggle("amb-syn", on); if (on) {
        host._kn = host.classList.contains("sk-knobs"); host.classList.add("sk-knobs"); w.body.insertBefore(panel, w.ctls);
        els.forEach(function (e) { var mk = document.createComment("amb"); e[0].parentNode.insertBefore(mk, e[0]); moved.push([e[0], mk]); e[1].insertBefore(e[0], e[3] || null); if (e[2]) e[0].classList.add("amb-fader"); }); mix.hidden = false; tbn.hidden = false; setTabs(tabPref());
      } else { if (tabs) setTabs(false); tbn.hidden = true; moved.forEach(function (m) { m[1].parentNode.replaceChild(m[0], m[1]); m[0].classList.remove("amb-fader"); }); moved = []; panel.remove(); mix.hidden = true; host.classList.toggle("sk-knobs", !!host._kn); }
      if (w.c.view) w.c.view.el.style.display = on ? "none" : ""; b.textContent = on ? "List view" : "Panel view"; if (w.drawNotes) w.drawNotes(); w.view.dirty = true;
    }
    var b = SynthKit.kit.button(w.tools, "Panel view", function () { set(!on); try { localStorage.setItem("amb-panel", on ? "1" : "0"); } catch (e) {} }); w.tools.insertBefore(b, w.playBtn); w.panelView = set;
    var pref = "1"; try { pref = localStorage.getItem("amb-panel") || "1"; } catch (e) {} if (pref !== "0") set(true);
  } };
  var s = document.createElement("style");
  s.textContent = ".amb-panel{--site-surface:#2b2e31;--site-surface-2:#3a3e42;--site-ink:#f0ede4;--site-ink-2:#b7b5ac;--site-ink-3:#777;--site-border:#50555a;--site-rule:#50555a;--site-accent:#46b8aa;--site-accent-dk:#57c9ba;--bs-body-color:#f0ede4;--bs-btn-color:#f0ede4;background:#1d1f21;color:#f0ede4;padding:.8rem;border-radius:4px;border-left:14px solid #6b4128;border-right:14px solid #6b4128;display:flex;flex-wrap:wrap;gap:.5rem;align-items:stretch;margin:.5rem 0}" +
    ".amb-panel>.amb-ckl{flex:1 0 100%}.amb-m{flex:1 1 16rem;min-width:0;background:#26292c;border:1px solid #3d4246;border-radius:3px;padding:.4rem .6rem .6rem}.amb-m-wide{flex-basis:26rem}.amb-m-full{flex:1 0 100%;max-width:100%}.amb-mh{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.3rem;border-bottom:1px solid #46b8aa;margin-bottom:.4rem}.amb-mh strong{font-family:var(--font-mono);font-size:.82rem;font-weight:600}" +
    ".amb-mc{display:flex;flex-wrap:wrap;gap:.5rem .6rem;align-items:flex-start}.amb-panel .amb-mc .sk-c:not(.sk-s){width:5rem;align-items:center;text-align:center}.amb-panel .amb-mc .sk-c .sk-cl{text-transform:none;letter-spacing:0;line-height:1.15;min-height:2.3em;display:flex;align-items:flex-end;justify-content:center}.amb-panel .amb-mc .sk-c output{font-size:.68rem;line-height:1.15}.amb-panel .amb-mc .sk-s{flex:0 1 10rem}.amb-panel .amb-mc .sk-s .sk-cl{justify-content:flex-start}" +
    ".amb-panel .sk-c.amb-fader .sk-knob{display:none!important}.amb-panel .sk-c.amb-fader input[type=range]{display:block!important;writing-mode:vertical-lr;direction:rtl;width:24px;height:92px}" +
    ".amb-mix{display:flex;gap:.3rem;flex-wrap:wrap}.amb-mix[hidden]{display:none}.amb-mixc{display:flex;flex-direction:column;align-items:center;width:2.1rem;font-family:var(--font-mono);font-size:.72rem;margin:0}.amb-mixc input{writing-mode:vertical-lr;direction:rtl;height:110px;width:24px;accent-color:#57c9ba}" +
    ".amb-panel .btn{color:#f0ede4;border-color:#6a7075;background:#34383c}.amb-panel .btn:disabled{opacity:.4}.amb-panel .btn.sk-on.btn,.amb-panel .btn.sk-on,.amb-panel .btn-primary{background:#2c8479;border-color:#57c9ba;color:#fff}.amb-panel input:not([type=range]),.amb-panel select{background:#17191b;color:#f0ede4;border:1px solid #50555a;border-radius:3px}.amb-panel .sk-plot,.amb-panel canvas{background:#d9d6c8}.amb-panel summary{color:#f0ede4;font-size:.95rem}.amb-panel .amb-cue .sk-c{min-width:0}.amb-m>.amb-take,.amb-m>.amb-cue{display:inline-flex;margin-right:1.2rem;vertical-align:top}.amb-m>.amb-cue .sk-c .sk-cl{text-transform:none;letter-spacing:0}.amb-panel .sk-info{color:#b7b5ac}.amb-syn .amb-sen,.amb-syn .sk-body>.sk-ctls,.amb-syn .sk-body>details{display:none}.amb-syn .sk-kb{fill:#111}";
  s.textContent += "@media(max-width:600px){.amb-panel{border-left-width:5px;border-right-width:5px;padding:.4rem}.amb-m{flex-basis:100%}}";
  s.textContent += ".amb-panel .amb-eq{grid-template-columns:repeat(10,minmax(0,1fr));max-width:100%}.amb-panel .amb-mc .sk-s{flex:1 1 9rem;order:-1}.amb-panel .amb-mc .sk-c:not(.sk-s){width:4.4rem}.amb-panel .amb-mc{gap:.4rem .3rem}.amb-panel .amb-mc .sk-cl{font-size:.64rem}";
  var T = ".amb-tabs ";
  s.textContent += "@media screen{.amb-m.amb-off{display:none!important}" + T + ".amb-panel{border-width:0;min-height:calc(100svh - 14rem);align-content:flex-start;margin-bottom:0;border-radius:4px 4px 0 0}" + T + ".amb-m{flex:1 0 100%;max-width:100%}" + T + ".amb-mc{display:block}" +
    T + ".amb-panel .amb-mc .sk-c:not(.sk-s)," + T + ".amb-panel .amb-mc .sk-s{display:grid;grid-template-columns:minmax(0,1fr) auto;width:100%;text-align:left;margin:0 0 .5rem;gap:0 .6rem;align-items:center;min-width:0}" +
    T + ".amb-panel .amb-mc .sk-c .sk-cl{min-height:0;font-size:.85rem;justify-content:flex-start}" + T + ".amb-panel .amb-mc .sk-c output{font-size:.85rem;grid-column:2;grid-row:1;text-align:right}" +
    T + ".amb-panel .amb-mc .sk-c input[type=range]," + T + ".amb-panel .sk-c.amb-fader input[type=range]{writing-mode:horizontal-tb;direction:ltr;width:100%;height:36px;grid-column:1/-1;touch-action:pan-y;margin:0}" + T + ".amb-panel .amb-mc .sk-s{grid-template-columns:7rem minmax(0,1fr)}" +
    T + ".amb-panel .amb-mc .sk-s select{width:100%}" + T + ".amb-panel select," + T + ".amb-panel input:not([type=range]):not([type=checkbox])," + T + ".amb-dockb select{font-size:16px;min-height:40px}" + T + ".amb-panel .btn{min-height:40px}" + T + ".amb-mixc{flex:1 0 2rem}" + T + ".amb-mixc input{height:200px;width:36px;touch-action:none}" +
    T + ".amb-panel .amb-eq input{touch-action:none}" + T + ".sk-tools .sk-play{display:none}" +
    ".amb-dock{position:sticky;bottom:0;z-index:20;background:#17191b;color:#f0ede4;padding:.3rem .4rem;border-radius:0 0 4px 4px;box-shadow:0 -2px 8px rgba(0,0,0,.25)}.amb-dock .nav-tabs{flex-wrap:nowrap;overflow-x:auto;border:0;margin:0;padding:0;scrollbar-width:none;position:relative}.amb-dock .nav-link{white-space:nowrap;min-height:44px;padding:.3rem .75rem;border:0;border-bottom:3px solid transparent;border-radius:0;background:none;color:#c9c6bb;font-family:var(--font-mono);font-size:.82rem}.amb-dock .nav-link.active{color:#fff;background:#2b2e31;border-bottom-color:#46b8aa}" +
    ".amb-dockb{display:flex;gap:.4rem;padding-top:.3rem}body.amb-docked:not(.amb-barshow) #sk-bar{display:none}.amb-dockk{min-height:44px;color:#f0ede4;border:1px solid #50555a}.amb-dockk[aria-pressed=true]{background:#3a3e42;color:#fff}.amb-dockb select{flex:1;min-width:0;border:1px solid;border-radius:3px;background-color:#2b2e31;color:#f0ede4;border-color:#50555a}.amb-dockp{min-height:44px;min-width:6.5rem;background:#1c6b61!important;border-color:#57c9ba!important;color:#fff!important}" + T + ".amb-panel .btn-outline-primary," + T + ".amb-panel .btn-primary{background:#1c6b61;color:#fff}" + T + ".amb-m{overflow-x:clip}" + T + ".amb-m table{width:100%}" + T + ".amb-m td,"+ T + ".amb-m th{padding-left:1px!important;padding-right:1px!important}" + T + ".amb-prog table{table-layout:auto}" + T + ".amb-prog tr{display:flex;flex-wrap:wrap;gap:.3rem;padding:.35rem 0;border-bottom:1px solid #3d4246}" + T + ".amb-prog thead tr," + T + ".amb-prog tr:has(th){display:none}" + T + ".amb-prog td{border:0}" + T + ".amb-prog td:nth-child(2){flex:1 0 80%}" + T + ".amb-prog td select{width:100%}" + T + ".amb-prog td input{width:4.4rem!important}" + T + ".amb-prog td:nth-child(3)::before{content:'move '}" + T + ".amb-prog td:nth-child(4)::before{content:'hold '}" + T + ".amb-en table input:not([type=checkbox]){width:4rem!important}" + T + ".amb-en td:nth-child(n+5),"+ T + ".amb-en th:nth-child(n+5){display:none}}@media(max-width:700px){.sk-w.amb-tabs{padding:.4rem}}";
  s.textContent += "@media(max-width:700px){.sk-w .amb-eq{grid-template-columns:repeat(10,minmax(0,1fr));max-width:100%}.sk-w .amb-eq input{width:100%;min-width:0}}";
  document.head.appendChild(s);
})();
