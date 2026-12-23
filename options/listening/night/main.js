// Night: a sleep timer that takes the sound apart as you fall asleep, and a wake time that puts it together again.
// Everything comes from one function of the time, plan(t) -> how "open" the sound is (1 = as you set it, 0 = gone), so if the page was held back for an hour it is right
// again at the next tick. Open turns into four things: which loops still play (the last ones leave first), how bright, how much echo and chimes, and how loud.
// AmbNight.clock can be replaced (the test moves it by hand).
(function () {
  "use strict";
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  function boot() {
    var w = SynthKit.widgets.find(function (x) { return x.kind === "ambient"; }), KEY = "amb-night", MIN = 60000;
    var el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, btn = function (box, t, f, c) { var b = el("button", c, t); b.type = "button"; b.onclick = f; box.appendChild(b); return b; };
    var api = window.AmbNight = { clock: function () { return Date.now(); } };
    var S = { fall: 45, hush: "whisper", wake: true, at: "07:00", rise: 20 }; try { var q = JSON.parse(localStorage.getItem(KEY)); if (q && typeof q === "object") Object.keys(S).forEach(function (k) { if (typeof q[k] === typeof S[k]) S[k] = q[k]; }); } catch (e) {}
    S.fall = Math.max(5, Math.min(120, +S.fall || 45)); S.rise = Math.max(1, Math.min(60, +S.rise || 20)); if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(S.at)) S.at = "07:00"; if (S.hush !== "silence") S.hush = "whisper";
    function keep() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
    var N = null, iv = 0;   // the night that is running: { t0, asleep, rise0, wake, base }

    // ---- the plan
    function nextAt(hm, from) { var d = new Date(from), p = hm.split(":"); d.setHours(+p[0], +p[1], 0, 0); if (d.getTime() <= from) d.setDate(d.getDate() + 1); return d.getTime(); }
    function make(t0) { var n = { t0: t0, asleep: t0 + S.fall * MIN, wake: null, rise0: null, hush: S.hush, fall: S.fall }; if (S.wake) { n.wake = nextAt(S.at, t0); n.rise0 = Math.max(t0, n.wake - S.rise * MIN); if (n.asleep > n.rise0) n.asleep = t0 + (n.rise0 - t0) * .8; } return n; }
    function open(n, t) { if (t <= n.t0) return 1; if (t < n.asleep) return 1 - (t - n.t0) / (n.asleep - n.t0); if (n.wake == null || t < n.rise0) return 0; return Math.min(1, (t - n.rise0) / Math.max(1, n.wake - n.rise0)); }
    function phase(n, t) { return t < n.asleep ? "fall" : n.wake == null ? "over" : t < n.rise0 ? "sleep" : t < n.wake ? "rise" : "up"; }
    // openness -> the sound. Loudness goes last, so for most of the way it is the music that empties, not the volume that drops
    function sound(o, n, base) {
      var L = base.loops, stay = o * (L + .6), lv = []; for (var i = 0; i < L; i++) lv.push((base["loop:" + (i + 1) + ":lvl"]) * Math.max(0, Math.min(1, (stay - i - .3) * 1.4)));
      var hush = n.hush === "whisper" ? .18 : 0;
      return { loops: lv, bright: base.bright * Math.pow(Math.min(1, 600 / base.bright), Math.pow(1 - o, .8)), echo: base.echo * o, chimes: o > .75 ? base.chimes * (o - .75) * 4 : 0, gain: hush + (1 - hush) * Math.min(1, Math.pow(o / .6, 1.6)) };
    }
    function set(k, v) { var m = w.inMorph; w.inMorph = true; try { w.c[k].set(v); } finally { w.inMorph = m; } }   // at once, also while Changes is set to Cued
    function put(x, tc) {
      var P = w.P; x.loops.forEach(function (v, i) { if (P.loopLvl[i] == null ? Math.abs(v - 1) > 1e-4 : Math.abs(v - P.loopLvl[i]) > 1e-4) { P.loopLvl[i] = v; w.pushLoop(i); } });
      ["bright", "echo", "chimes"].forEach(function (k) { if (Math.abs(P[k] - x[k]) > 1e-4) set(k, x[k]); }); if (w.out) w.out.gain.setTargetAtTime(x.gain, w.out.context.currentTime, tc);
    }
    function undo() { if (N) { var b = N.base; set("bright", b.bright); set("echo", b.echo); set("chimes", b.chimes); for (var i = 0; i < 9; i++) { w.P.loopLvl[i] = b["loop:" + (i + 1) + ":lvl"]; w.pushLoop(i); } w.renderLoops(); } }
    function begin() {
      if (N) return; keep(); var base = w.settings(); base.loops = w.P.loops; if (w.morphStop) w.morphStop(); if (!w.isPlaying()) { if (w.running) w.hardStop(); w.start(); } N = make(api.clock()); N.base = base; N.ph = "fall"; clearInterval(iv); iv = setInterval(tick, 1000); tick(); paint(); if (document.activeElement && d.contains(document.activeElement)) endB.focus();
    }
    function finish(stop) { if (!N) return; clearInterval(iv); iv = 0; if (stop && w.running) w.hardStop(); undo(); N = null; if (!stop && w.running && w.out) w.out.gain.setTargetAtTime(1, w.out.context.currentTime, .5); paint(); }
    function tick() {
      if (!N) return; var t = api.clock(), ph = phase(N, t), o = open(N, t), silent = N.hush === "silence" && ph === "sleep";
      if (ph === "over" ) { finish(true); line.textContent = "The sound stopped when the time was up."; return; }
      if (ph !== N.ph) { N.ph = ph; if (ph === "up") { var b = N.base, wk = N.wake; undo(); if (w.out) w.out.gain.setTargetAtTime(1, w.out.context.currentTime, 1); clearInterval(iv); iv = 0; N = null; paint(); line.textContent = "Good morning. It is " + hm(wk) + ", and the sound is back as you set it."; return; } }
      if (!w.isPlaying()) { if (!N.held) { if (ph === "fall") { finish(false); line.textContent = "Stopped early. Your settings are back."; return; } w.start(); } }
      else if (w.out.context.state !== "running") SynthKit.ac();   // asks for the sound back if the device paused it
      put(silent ? Object.assign(sound(0, N, N.base), { gain: 0 }) : sound(o, N, N.base), 1.2); paint();
    }
    api.tick = tick;

    // ---- the screen
    var d = el("dialog", "nt"), box = el("div", "nt-in"), top = el("div", "nt-top"), h = el("h2", "", "Night"); h.id = "nt-t"; d.setAttribute("aria-labelledby", "nt-t"); top.appendChild(h); btn(top, "Close", function () { d.close(); }, "nt-b"); box.appendChild(top); d.appendChild(box); document.body.appendChild(d);
    var big = el("p", "nt-big"), line = el("p", "nt-line"), NS = "http://www.w3.org/2000/svg", pic = el("div", "nt-pic"), svg = document.createElementNS(NS, "svg"), lab = el("div", "nt-lab"); line.setAttribute("role", "status"); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("viewBox", "0 0 1000 300"); svg.setAttribute("aria-hidden", "true"); pic.appendChild(svg); pic.appendChild(lab); [big, pic, line].forEach(function (x) { box.appendChild(x); });
    var form = el("div", "nt-f"); box.appendChild(form);
    function slide(label, lo, hi, step, k, box2) { var l = el("label", "nt-s"), r = el("input"), o = el("output"); r.type = "range"; r.min = lo; r.max = hi; r.step = step; r.value = S[k]; l.appendChild(el("span", "", label)); l.appendChild(o); l.appendChild(r); var f = function () { o.textContent = S[k] + " min"; r.style.setProperty("--p", (S[k] - lo) / (hi - lo) * 100 + "%"); }; r.oninput = function () { S[k] = +r.value; f(); keep(); paint(); }; f(); (box2 || form).appendChild(l); return l; }
    slide("Fall asleep over", 5, 120, 5, "fall");
    var hs = el("fieldset", "nt-h"); hs.appendChild(el("legend", "", "Then, through the night")); [["whisper", "A whisper", "the drone, dark and very soft"], ["silence", "Silence", "nothing until morning"]].forEach(function (o) { var l = el("label"), r = el("input"), s = el("span", "", o[1]); r.type = "radio"; r.name = "nt-h"; r.checked = S.hush === o[0]; r.onchange = function () { S.hush = o[0]; keep(); paint(); }; s.appendChild(el("small", "", o[2])); l.appendChild(r); l.appendChild(s); hs.appendChild(l); }); form.appendChild(hs);
    var wr = el("div", "nt-w"), wl = el("label", "nt-ck"), wc = el("input"), wt = el("input"); wc.type = "checkbox"; wc.checked = S.wake; wt.type = "time"; wt.value = S.at; wt.setAttribute("aria-label", "Wake time"); wl.appendChild(wc); wl.appendChild(document.createTextNode("Bring it back by")); wr.appendChild(wl); wr.appendChild(wt); form.appendChild(wr);
    wc.onchange = function () { S.wake = wc.checked; keep(); paint(); }; wt.onchange = function () { if (wt.value) { S.at = wt.value; keep(); paint(); } else wt.value = S.at; };
    var rs = slide("Waking up over", 5, 60, 5, "rise"), note = el("p", "nt-note"); form.appendChild(note);
    var row = el("div", "nt-row"), goB = btn(row, "Start the night", begin, "nt-go"), endB = btn(row, "End it and stop", function () { finish(true); line.textContent = "Stopped. Your settings are back as they were."; goB.focus(); }, "nt-go nt-end"), upB = btn(row, "Full sound again", function () { finish(false); line.textContent = "The sound is back as you set it."; goB.focus(); }, "nt-b"); box.appendChild(row);
    function hm(t) { var x = new Date(t); return (x.getHours() < 10 ? "0" : "") + x.getHours() + ":" + (x.getMinutes() < 10 ? "0" : "") + x.getMinutes(); }
    function dur(ms) { var m = Math.max(1, Math.ceil(ms / MIN)), a = Math.floor(m / 60), b = m % 60; return a ? a + " h" + (b ? " " + b + " min" : "") : b + " min"; }
    // the picture: one band for each loop, as long as it sounds; under them the drone, as thick as it is loud. The middle of the night is drawn shorter than it is
    function sv(t, a) { var e = document.createElementNS(NS, t); Object.keys(a).forEach(function (k) { e.setAttribute(k, a[k]); }); svg.appendChild(e); return e; }
    function picture(n, t) {
      var end = n.wake == null ? n.asleep : n.wake, a = n.asleep - n.t0, b = n.wake == null ? 0 : n.rise0 - n.asleep, c = n.wake == null ? 0 : n.wake - n.rise0, sum = Math.max(1, a + c), mid = b > 0 ? 240 : 0, tailW = n.wake == null ? 160 : 0, k = (1000 - mid - tailW) / sum, A = a * k, B = A + mid;
      var X = function (t) { return t <= n.asleep ? (t - n.t0) * k : t < (n.rise0 || 0) ? A + (t - n.asleep) / Math.max(1, b) * mid : n.wake == null ? A : B + (t - n.rise0) * k; };
      svg.textContent = ""; var base = N ? N.base : Object.assign(w.settings(), { loops: w.P.loops }), L = base.loops, H = 190 / L, ts = []; for (var i = 0; i <= 60; i++) ts.push(n.t0 + a * i / 60); if (n.wake != null) { for (i = 0; i <= 60; i++) ts.push(n.rise0 + c * i / 60); } var xs = ts.map(function (t) { return sound(open(n, t), n, base); });
      for (var j = 0; j < L; j++) { var y = 190 - (j + .5) * H, up = [], dn = []; ts.forEach(function (t, i) { var v = Math.min(1.2, xs[i].loops[j]) * H * .32 * Math.min(1, xs[i].gain * 1.2 + .15); up.push(X(t).toFixed(1) + " " + (y - v).toFixed(1)); dn.unshift(X(t).toFixed(1) + " " + (y + v).toFixed(1)); }); sv("path", { d: "M" + up.concat(dn).join("L") + "Z", "class": "nt-l" }); }
      var u2 = ts.map(function (t, i) { return X(t).toFixed(1) + " " + (262 - 34 * (n.hush === "silence" && open(n, t) <= 0 ? 0 : xs[i].gain)).toFixed(1); }), d2 = ts.map(function (t, i) { return X(t).toFixed(1) + " " + (262 + 34 * (n.hush === "silence" && open(n, t) <= 0 ? 0 : xs[i].gain)).toFixed(1); }).reverse(); sv("path", { d: "M" + u2.concat(d2).join("L") + "Z", "class": "nt-d" });
      if (N) { var x = Math.min(998, Math.max(2, X(t))); sv("rect", { x: 0, y: 0, width: x, height: 300, "class": "nt-past" }); sv("rect", { x: x - 2, y: 0, width: 4, height: 300, "class": "nt-now" }); }
      lab.textContent = ""; [[0, N ? hm(n.t0) : "now", "s"], [A / 10, n.wake == null ? "stops " + hm(n.asleep) : hm(n.asleep), "m"], b > 0 ? [B / 10, hm(n.rise0), "m"] : 0, n.wake != null ? [100, hm(n.wake), "e"] : 0].forEach(function (q) { if (!q) return; var s = el("span", "nt-" + q[2], q[1]); s.style.left = q[0] + "%"; lab.appendChild(s); });
    }
    function paint() {
      if (!d.open) return; var t = api.clock(), n = N || make(t), ph = N ? phase(N, t) : ""; d.classList.toggle("nt-on", !!N); form.hidden = goB.hidden = !!N; endB.hidden = upB.hidden = !N; rs.hidden = !S.wake; wt.disabled = !S.wake; big.textContent = hm(t); big.hidden = !N; h.textContent = N ? "" : "Night"; d.setAttribute("aria-label", "Night");
      if (N) { endB.textContent = ph === "rise" ? "Stop" : "End it and stop"; line.textContent = ph === "fall" ? "Falling asleep. " + (N.wake == null ? "It stops in " : N.hush === "silence" ? "Silent in " : "Down to a whisper in ") + dur(N.asleep - t) + "." : ph === "sleep" ? "Sleep well. The sound starts to come back at " + hm(N.rise0) + "." : "Waking up. All of it is back at " + hm(N.wake) + "."; }
      else if (!/^(Stopped|The sound|Good)/.test(line.textContent)) line.textContent = "The loops leave one by one, what is left gets darker, and only then does it get quieter.";
      note.textContent = S.wake ? (S.hush === "silence" ? "In silence a browser may let the page sleep, and the morning can be late or not come at all. A whisper is safer. " : "") + "Keep the app open and the device charging. This is not an alarm clock: if you must be up, set one as well." : "With no wake time it stops when you are asleep."; picture(n, t);
    }
    function openIt() { if (d.open) return; d.showModal(); document.documentElement.style.overflow = "hidden"; try { sessionStorage.setItem(KEY + "-open", "1"); } catch (e) {} if (!N) line.textContent = ""; paint(); goB.hidden || goB.focus({ preventScroll: true }); box.scrollTop = 0; d.scrollTop = 0; }
    d.addEventListener("close", function () { if (d.open) return; document.documentElement.style.overflow = ""; try { sessionStorage.removeItem(KEY + "-open"); } catch (e) {} });
    setInterval(function () { if (d.open && !N) { paint(); } }, 20000); document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
    var op = SynthKit.kit.button(w.tools, "Night", openIt, "btn-outline-secondary"); w.tools.insertBefore(op, w.playBtn);
    Object.assign(api, { open: openIt, begin: begin, finish: finish, set: function (o) { Object.assign(S, o); wc.checked = S.wake; wt.value = S.at; keep(); paint(); }, state: function () { return N && { phase: phase(N, api.clock()), open: open(N, api.clock()), asleep: N.asleep, rise0: N.rise0, wake: N.wake }; } });

    var st = el("style"); st.textContent = "dialog.nt{border:0;margin:0;padding:0;width:100vw;height:100dvh;max-width:none;max-height:none;background:#131318;color:#e6cfae;font:16px/1.5 system-ui,-apple-system,sans-serif;transition:background 3s,color 3s}dialog.nt.nt-on{background:#050506;color:#a8845a}.nt-in{max-width:40rem;min-height:100%;margin:0 auto;padding:max(.9rem,env(safe-area-inset-top)) 1.2rem max(1.2rem,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:1rem}" +
      ".nt [hidden]{display:none!important}.nt p{margin:0}.nt-top{display:flex;justify-content:space-between;align-items:center;min-height:48px}.nt h2{margin:0;font-size:1.7rem;font-weight:600}.nt button,.nt input{font:inherit;color:inherit}.nt-b{min-height:48px;background:none;border:0;padding:0 .3rem;text-decoration:underline;text-underline-offset:4px;cursor:pointer}.nt :focus-visible{outline:3px solid currentColor;outline-offset:3px}" +
      ".nt-big{font-size:clamp(5rem,27vw,9rem);line-height:1;font-weight:200;text-align:center;font-variant-numeric:tabular-nums;margin:6vh 0 4vh!important}.nt-line{min-height:3em}.nt-on .nt-line{text-align:center;font-size:1.1rem}.nt-pic svg{display:block;width:100%;height:clamp(120px,20vh,190px)}.nt-l{fill:#e0a458}.nt-d{fill:#7d5f86}.nt-on .nt-l{fill:#8f6635}.nt-on .nt-d{fill:#4f3d56}.nt-past{fill:#050506;opacity:.62}.nt-now{fill:#e6cfae}.nt-lab{position:relative;height:1.6em;font-size:.95rem;font-variant-numeric:tabular-nums}.nt-lab span{position:absolute;white-space:nowrap;transform:translateX(-50%)}.nt-lab .nt-s{transform:none}.nt-lab .nt-e{transform:translateX(-100%)}" +
      ".nt-f{display:flex;flex-direction:column;gap:1.1rem}label.nt-s{display:grid;grid-template-columns:1fr auto;font-weight:600}label.nt-s output{font-weight:400;font-variant-numeric:tabular-nums}label.nt-s input{grid-column:1/-1;width:100%;height:36px;margin:0;appearance:none;-webkit-appearance:none;background:none;cursor:pointer}label.nt-s input::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:linear-gradient(90deg,#e0a458 var(--p),#3b3842 var(--p))}label.nt-s input::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;margin-top:-11px;border-radius:50%;background:#f5e6cf;border:0}label.nt-s input::-moz-range-track{height:6px;border-radius:3px;background:#3b3842}label.nt-s input::-moz-range-progress{height:6px;border-radius:3px;background:#e0a458}label.nt-s input::-moz-range-thumb{width:28px;height:28px;border-radius:50%;background:#f5e6cf;border:0}" +
      ".nt-h{border:0;margin:0;padding:0;display:flex;gap:.6rem}.nt-h legend{padding:0 0 .4rem;font-weight:600}.nt-h label{flex:1;position:relative}.nt-h input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}.nt-h span{display:block;height:100%;padding:.55rem .8rem;border:1px solid #57515f;border-radius:8px;line-height:1.3}.nt-h small{display:block;font-size:.85rem;color:#b8a58a}.nt-h input:checked+span{background:#e6cfae;color:#131318;border-color:#e6cfae}.nt-h input:checked+span small{color:#4b4233}.nt-h input:focus-visible+span{outline:3px solid #e6cfae;outline-offset:3px}" +
      ".nt-w{display:flex;align-items:center;justify-content:space-between;gap:1rem}.nt-ck{display:flex;align-items:center;gap:.6rem;font-weight:600;min-height:44px;cursor:pointer}.nt-ck input{width:22px;height:22px;accent-color:#e0a458}.nt-w input[type=time]{min-height:48px;padding:0 .7rem;font-size:1.3rem;background:#22212a;border:1px solid #57515f;border-radius:8px;color-scheme:dark}.nt-w input:disabled{opacity:.4}.nt-note{font-size:.9rem;color:#b8a58a}" +
      ".nt-row{display:flex;flex-direction:column;align-items:stretch;gap:.4rem;margin-top:auto}.nt-go{min-height:56px;border:0;border-radius:10px;background:#e0a458;color:#131318!important;font-weight:600!important;cursor:pointer}.nt-end{background:none;border:1px solid #6b5536;color:inherit!important}.nt-on .nt-row{padding-top:2rem}@media(prefers-reduced-motion:reduce){dialog.nt{transition:none}}"; document.head.appendChild(st);
    try { if (sessionStorage.getItem(KEY + "-open")) openIt(); } catch (e) {}
  }
})();
