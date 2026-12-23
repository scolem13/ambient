// shared.js — what the options in this folder have in common. Each main.js loads it first.
//   MixKit.sheet({ id, title, about, tall, build(body, S) })   a button beside Play that opens a dark sheet over the page, and the way out again.
//       S = { w, head, every(ms, fn), frame(fn), leave(fn), close() }: timers made with S stop when the sheet closes. An open sheet comes back after a reload.
//       slim: at the foot on a phone too. tall: covers the page. Otherwise it sits at the foot and the app stays in reach above it (on a phone every sheet covers the page).
//   MixKit.label(key), .show(key, value)   a setting's name and value in words (keys as in w.settings())
//   MixKit.say(S, text)                    the line of text at the foot of the sheet's head
(function () {
  "use strict";
  if (window.MixKit) return;
  var w = SynthKit.widgets.find(function (x) { return x.kind === "ambient"; }) || SynthKit.widgets[0], M = window.MixKit = { w: w }, open = null;
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function btn(box, t, fn, c) { var b = el("button", "mk-b " + (c || ""), t); b.type = "button"; b.onclick = fn; if (box) box.appendChild(b); return b; }
  M.el = el; M.btn = btn;
  M.sheet = function (o) {
    var key = "amb-opt-" + o.id, cur = null, b = SynthKit.kit.button(w.tools, o.title, function () { cur ? close() : show(); });
    w.tools.insertBefore(b, w.tools.firstChild); b.classList.add("mk-open"); b.setAttribute("aria-expanded", "false");
    function mark(x) { try { x ? sessionStorage.setItem(key, "1") : sessionStorage.removeItem(key); } catch (e) {} }
    function show() {
      if (open) open(); var box = el("section", "mk" + (o.tall ? " mk-tall" : "") + (o.slim ? " mk-slim" : "")), head = el("div", "mk-h"), body = el("div", "mk-body"), offs = []; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", o.title); box.tabIndex = -1;
      var t = el("div", "mk-t"); t.appendChild(el("strong", "", o.title)); var say = el("span", "mk-say", o.about || ""); say.setAttribute("role", "status"); t.appendChild(say); head.appendChild(t); var acts = el("div", "mk-acts"); head.appendChild(acts);
      var play = btn(acts, "", function () { w.playBtn.click(); label(); }, "mk-play"); function label() { var x = w.running ? "■ Stop" : "▶ Play"; if (play.textContent !== x) play.textContent = x; }
      btn(acts, "✕ Close", function () { close(); }, "mk-x").setAttribute("aria-label", "Close " + o.title); box.appendChild(head); box.appendChild(body); document.body.appendChild(box);
      var S = { w: w, box: box, head: acts, sayEl: say, about: o.about || "", every: function (ms, fn) { var i = setInterval(fn, ms); offs.push(function () { clearInterval(i); }); return i; }, leave: function (fn) { offs.push(fn); }, close: function () { close(); },
        frame: function (fn) { var id = 0, last = 0; function go(t) { id = requestAnimationFrame(go); if (t - last < 40) return; last = t; fn(t); } id = requestAnimationFrame(go); offs.push(function () { cancelAnimationFrame(id); }); } };
      function place() { var k = document.getElementById("sk-bar"), h = k && innerWidth > 700 ? k.getBoundingClientRect().height : 0; box.style.bottom = h + "px"; document.body.style.paddingBottom = o.tall || (innerWidth <= 700 && !o.slim) ? "" : box.offsetHeight + h + 16 + "px"; }
      function key2(e) { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); close(); } }
      addEventListener("resize", place); addEventListener("keydown", key2); offs.push(function () { removeEventListener("resize", place); removeEventListener("keydown", key2); document.body.style.paddingBottom = ""; });
      cur = { box: box, offs: offs }; open = close; document.body.classList.toggle("mk-on", !o.slim); document.body.classList.toggle("mk-cover", !!o.tall); o.build(body, S); label(); S.every(300, label); S.every(500, place); place(); b.setAttribute("aria-expanded", "true"); b.classList.add("sk-on"); mark(true); box.focus({ preventScroll: true });
    }
    function close() { if (!cur) return; var c = cur; cur = null; open = null; c.offs.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); c.box.remove(); document.body.classList.remove("mk-on", "mk-cover"); b.setAttribute("aria-expanded", "false"); b.classList.remove("sk-on"); mark(false); b.focus({ preventScroll: true }); }
    var was = null; try { was = sessionStorage.getItem(key); } catch (e) {} if (was) setTimeout(show, 0);
    return { button: b, open: show, close: close, isOpen: function () { return !!cur; } };
  };
  M.say = function (S, t) { S.sayEl.textContent = t || S.about; };

  // ---- settings in words
  var NN = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"], BAND = ["31", "62", "125", "250", "500", "1k", "2k", "4k", "8k", "16k"];
  var NAME = { verb: "Reverb", noise: "Noise level", drone: "Drone level", chimes: "Wind chimes", loopsLvl: "All loops level", density: "Notes per loop", lfoAmt: "LFO amount (all)", inst: "Loop notes on", dtype: "Drone sound", color: "Noise colour", chLevel: "Chimes level", chHard: "Chime striker", cell: "Cell level", rate: "Noise swell speed", swell: "Noise swell", taMix: "Tape delay level", taTime: "Tape delay time", taFb: "Tape delay feedback", taTone: "Tape delay tone", jumpLvl: "Long piece level", dvLvl: "Drone voice level", dvA: "Drone voice attack", dvR: "Drone voice release", dvH: "Drone voice hold", dvCut: "Drone voice filter" };
  function ctl(k) { var c = w.c[k], l = c && c.el && c.el.querySelector(".sk-cl"); return l ? l.textContent : k; }
  M.label = function (k) {
    var m; if (NAME[k]) return NAME[k]; if ((m = /^eq:(\d)$/.exec(k))) return "Noise EQ " + BAND[m[1]] + " Hz";
    if ((m = /^loop:(\d):(\w+)$/.exec(k))) return "Loop " + m[1] + " " + ({ lvl: "volume", inst: "instrument", oct: "octave", set: "notes", ord: "note order", vel: "note levels" }[m[2]] || m[2]);
    if ((m = /^voice:(\d+):(\w+)$/.exec(k))) return "Drone voice " + m[1] + " " + ({ st: "pitch", ct: "detune", lvl: "level", r: "ratio", h: "place in the spread" }[m[2]] || m[2]);
    if ((m = /^nl:(\d)$/.exec(k))) return "Noise layer " + m[1]; if ((m = /^dl:(\d)$/.exec(k))) return "Drone layer " + m[1]; if (/^[nd]l:mute$/.test(k)) return (k[0] === "n" ? "Noise" : "Drone") + " layers muted";
    if ((m = /^lfo:(\d)>(\w+)$/.exec(k))) { var t = w.modTargets.filter(function (x) { return x.k === m[2]; })[0]; return "LFO " + m[1] + " on " + (t ? t.label : m[2]); }
    if ((m = /^([nd])(\d)(\w+)$/.exec(k)) && w.c[k]) return (m[1] === "n" ? "Noise " : "Drone ") + m[2] + ": " + ctl(k).toLowerCase(); if ((m = /^l(\d)([srpu])$/.exec(k))) return "LFO " + (+m[1] + 1) + " " + { s: "shape", r: "speed", p: "start", u: "direction" }[m[2]];
    if (k === "cell:notes") return "Cell notes"; return ctl(k); };
  function r1(v) { return Math.abs(v) < 10 ? +v.toFixed(1) : Math.round(v); }
  M.show = function (k, v) {
    var c = w.c[k], s = c && c.el && c.el.querySelector("select"), m; if (v == null || v === "") return /^[nd]l:/.test(k) ? "not there" : /:(set)$/.test(k) ? "from the scale" : "none";
    if (s) { var o = [].filter.call(s.options, function (x) { return x.value === String(v); })[0]; return o ? o.textContent.replace(/ \(.*$/, "") : String(v); }
    if (/^nl:\d|^dl:\d/.test(k)) return k[0] === "n" ? "there" : String(v).split(" ").length + " voices"; if (typeof v === "string") { var i = /:inst$/.test(k) && w.names.INSTS.filter(function (x) { return x[0] === v; })[0]; return i ? i[1] : v.length > 18 ? v.slice(0, 17) + "…" : v; }
    if ((m = /^voice:\d+:(\w+)$/.exec(k)) && m[1] === "st") { var n = w.rootNow() + v; return NN[(n + 48) % 12] + (Math.floor(n / 12) - 1); } if (m && m[1] === "ct") return (v > 0 ? "+" : "") + r1(v) + " cents";
    if (/^(bright|taTone|shimT|dvCut)$/.test(k)) return v >= 1000 ? (v / 1000).toFixed(1) + " kHz" : Math.round(v) + " Hz"; if (/^(decay|taTime|f2time|dvA|dvH|dvR|trans|stopT|jumpEvery|cellGap)$/.test(k)) return v.toFixed(1) + " s"; if (k === "rate" || /^n\drate$/.test(k)) return "one every " + Math.round(1 / v) + " s"; if (/^l\dr$/.test(k)) return "one every " + r1(v) + " s";
    if (/^(pace|ddet|chRing|lfoAmt)$|ddet$/.test(k)) return "×" + v.toFixed(2); if (/(^wtCut|^d\dcut)$/.test(k)) return "×" + v.toFixed(2); if (/(^wtHarm|^d\dharm)$/.test(k)) return v > 47 ? "all" : "to " + Math.round(v); if (/(^wtPos|^d\dpos)$/.test(k)) return ["sine", "triangle", "pulse", "hollow"][Math.max(0, Math.min(3, Math.round(v)))] + " " + v.toFixed(1);
    if (/^eq:/.test(k)) return (v > 0 ? "+" : "") + r1(v) + " dB"; if (k === "room") return v < .01 ? "off" : "-" + Math.round(v * 12) + " dB"; if (k === "chLow") return NN[v % 12] + (Math.floor(v / 12) - 1); if (/^loop:\d:oct$|^(oct|loops)$/.test(k)) return String(Math.round(v)); if (/^lfo:/.test(k)) return (v > 0 ? "+" : "") + Math.round(v * 55) + ""; var p = v * 100; return (p && Math.abs(p) < 10 ? +p.toFixed(1) : Math.round(p)) + "%"; };

  var s = document.createElement("style");
  s.textContent = ".mk{color-scheme:dark;position:fixed;left:0;right:0;bottom:0;z-index:1040;max-height:min(78vh,44rem);display:flex;flex-direction:column;background:#1d1f21;color:#f0ede4;border-top:3px solid #57c9ba;box-shadow:0 -6px 30px rgba(0,0,0,.4);font-size:.9rem;outline:none}.mk-tall{top:0;max-height:none;border-top:0}.mk *{box-sizing:border-box}" +
    ".mk-h{display:flex;align-items:center;gap:1rem;padding:.55rem 1rem;background:#17191b;border-bottom:1px solid #3d4246}.mk-t{flex:1;min-width:0;display:flex;flex-wrap:wrap;align-items:baseline;gap:0 1rem}.mk-t strong{font-family:var(--font-display);font-size:1.15rem;font-weight:600;letter-spacing:.01em}.mk-say{color:#b7b5ac;font-size:.86rem}.mk-acts{display:flex;gap:.4rem;align-items:center;flex-wrap:wrap;justify-content:flex-end}.mk-body{flex:1;overflow:auto;padding:.8rem 1rem 1rem;min-height:0}" +
    ".mk-b{font:500 .8rem var(--font-mono);color:#f0ede4;background:#34383c;border:1px solid #62686d;border-radius:4px;padding:.4rem .7rem;min-height:34px;cursor:pointer}.mk-b:hover{border-color:#57c9ba}.mk-b:disabled{opacity:.4;cursor:default;border-color:#50555a}.mk-b.on{background:#2c8479;border-color:#57c9ba;color:#fff}.mk-b.go{background:#1c6b61;border-color:#57c9ba}.mk-play{min-width:5.2rem}.mk .mk-x{background:none}.mk button:focus-visible,.mk select:focus-visible,.mk input:focus-visible,.mk [tabindex]:focus-visible{outline:2px solid #fff;outline-offset:2px}" +
    ".mk select,.mk input[type=text]{font:500 .82rem var(--font-mono);background:#17191b;color:#f0ede4;border:1px solid #62686d;border-radius:4px;padding:.35rem .5rem;min-height:34px;max-width:100%}.mk h3{font:600 .8rem var(--font-mono);color:#b7b5ac;margin:0 0 .4rem}.mk-cover{overflow:hidden}" +
    "@media(max-width:700px){.mk:not(.mk-slim){top:0;max-height:none;border-top:0}.mk-slim{max-height:72svh}.mk-h{padding:.45rem .6rem;gap:.5rem;flex-wrap:wrap}.mk-t{display:contents}.mk-t strong{flex:1}.mk-acts{order:1}.mk-say{order:2;flex-basis:100%}.mk-body{padding:.6rem}.mk-b,.mk select,.mk input[type=text]{min-height:42px}.mk select,.mk input[type=text]{font-size:16px}.mk-on{overflow:hidden}.sk-tools .mk-open{order:-1}}";
  document.head.appendChild(s);
})();
