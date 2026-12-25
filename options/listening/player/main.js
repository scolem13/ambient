// Player: a screen for listening. One big button, a few sounds, how long to play, and the phone's own lock-screen buttons (Media Session).
// The rings are the generator's real tape loops: each dot is a note, and it sounds as it passes the top.
// Media Session needs a playing <audio> element, and the generator is Web Audio, so a silent ten-second WAV (made here) loops beside it.
(function () {
  "use strict";
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  function boot() {
    var w = SynthKit.widgets.find(function (x) { return x.kind === "ambient"; }), KEY = "amb-player";
    var el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, btn = function (box, t, f, c) { var b = el("button", c, t); b.type = "button"; b.onclick = f; box.appendChild(b); return b; };
    var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
    // ground, ink, light (a note as it sounds)
    var LOOK = { "Airport (tape loops)": ["#cddcd5", "#14302b", "#c1440e"], "Rain room": ["#44545e", "#eef3f3", "#f2c14e"], "Shoreline": ["#b4d2de", "#10303f", "#a63d40"], "Night": ["#0c1016", "#b9b3a6", "#e0a458"], "Drone and fifths": ["#402c35", "#f3dcd1", "#f4a259"], "Chime garden": ["#d6dca9", "#2b3313", "#b23a48"] }, PLAIN = ["#26292c", "#f0ede4", "#57c9ba"];
    var NAME = { "Airport (tape loops)": "Airport" }, sounds = [], at = 0, endAt = 0, span = 0, api = window.AmbPlayer = { clock: function () { return Date.now(); } };

    // ---- what there is to choose from: the sound as it is, six built-in ones, your own
    function isNow(p) { return Object.keys(p.set).every(function (k) { return typeof p.set[k] === "number" ? Math.abs(p.set[k] - w.P[k]) <= Math.max(.0021, Math.abs(p.set[k]) * .01) : p.set[k] === w.P[k]; }) && (!p.eq || p.eq.every(function (x, i) { return x === w.P.eq[i]; })); }
    function list() {
      var now = w.settings(); sounds = Object.keys(LOOK).map(function (n) { var p = w.presetList.filter(function (x) { return x.name === n; })[0]; return p && { name: NAME[n] || n, look: LOOK[n], p: p, v: w.factorySettings(p) }; }).filter(Boolean);
      w.myPresets.list().forEach(function (p) { sounds.push({ name: p.name, look: PLAIN, v: w.fullSettings(p.v || {}) }); });
      at = sounds.findIndex(function (s) { return s.p && isNow(s.p); }); if (at < 0) { sounds.unshift({ name: "As you set it", look: PLAIN, v: now }); at = 0; }
    }
    var INST = { piano: "piano", rhodes: "electric piano", flute: "flute", cbell: "church bells", kbell: "Korean temple bells", jbell: "Japanese temple bells", sbowl: "singing bowls", mybell: "a bell of my own", hammond: "organ", softly: "soft swells", glass: "bowed glass", woodbar: "wooden bars", metalbar: "metal bars", mbar: "metal bars", wbar: "wooden bars", chime: "chime tubes", bell: "synth bell" };
    function about() { var k = w.names.KEYS.filter(function (x) { return x[0] === String(w.P.key); })[0], m = w.c.mode.el.querySelector("select"), n = w.P.loops; return n + (n === 1 ? " loop" : " loops") + " on " + (INST[w.P.inst] || "its own sounds") + ", " + (k ? k[1] + " " : "") + m.options[m.selectedIndex].textContent.replace(/ \(.*/, "").toLowerCase(); }

    // ---- sound
    function choose(i) { at = (i + sounds.length) % sounds.length; var s = sounds[at]; if (w.isPlaying()) w.morph(s.v, 6); else w.loadSettings(s.v); paint(); media(); }
    function level(x, tc) { if (w.running && w.out) w.out.gain.setTargetAtTime(x, w.out.context.currentTime, tc); }
    var closing = 0;
    function play() { clearTimeout(closing); closing = 0; if (stuck()) { SynthKit.ac(); silent.play().catch(function () {}); } else if (w.isPlaying()) level(1, .3); else { if (w.running) w.hardStop(); w.start(); } paint(); }
    function pause() { if (!w.running || closing) return; level(0, .25); closing = setTimeout(function () { closing = 0; w.hardStop(); paint(); media(); }, 1200); paint(); media(); }   // it dies away in about a second
    function on() { return w.isPlaying() && !closing; }
    function stuck() { return w.running && SynthKit.ac && w.out && w.out.context.state !== "running"; }   // a phone call, Siri or a locked iPhone can hold the sound back
    function setTimer(min) { span = min * 60000; endAt = min ? api.clock() + span : 0; level(1, .5); paint(); media(); }
    function left() { return endAt ? Math.max(0, endAt - api.clock()) : 0; }
    function tick() {   // the last part of the time fades: a fifth of it, at most five minutes
      if (endAt && w.isPlaying() && !closing) { var l = left(), f = Math.min(300000, span / 5); if (l <= 0) { endAt = 0; span = 0; w.hardStop(); put(KEY + "-min", "0"); } else if (l < f) level(Math.pow(l / f, 2), .8); }
      if (was !== on()) { was = on(); media(); } paint();
    }
    var was = false; api.tick = tick; setInterval(tick, 1000);

    // ---- the lock screen
    function wav() { var n = 8000 * 10, b = new DataView(new ArrayBuffer(44 + n)), s = function (o, t) { for (var i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); }; s(0, "RIFF"); b.setUint32(4, 36 + n, true); s(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); s(36, "data"); b.setUint32(40, n, true); for (var i = 0; i < n; i++) b.setUint8(44 + i, 128); return URL.createObjectURL(new Blob([b], { type: "audio/wav" })); }
    var silent = new Audio(wav()), MS = navigator.mediaSession; silent.loop = true; silent.setAttribute("playsinline", "");
    var start0 = w.start; w.start = function () { var r = start0.apply(this, arguments); if (w.running) silent.play().catch(function () {}); return r; };
    function cover(s) { var c = el("canvas"); c.width = c.height = 512; var g = c.getContext("2d"); g.fillStyle = s.look[0]; g.fillRect(0, 0, 512, 512); g.strokeStyle = s.look[1]; g.lineWidth = 3; for (var i = 0; i < 5; i++) { g.globalAlpha = .6; g.beginPath(); g.arc(256, 256, 70 + i * 36, 0, 7); g.stroke(); var a = i * 2.2 - 1.4; g.globalAlpha = 1; g.fillStyle = i === 2 ? s.look[2] : s.look[1]; g.beginPath(); g.arc(256 + Math.cos(a) * (70 + i * 36), 256 + Math.sin(a) * (70 + i * 36), i === 2 ? 15 : 9, 0, 7); g.fill(); } return c.toDataURL("image/png"); }
    var shown = null;
    function media() {
      if (!on() && !silent.paused) silent.pause(); else if (on() && silent.paused) silent.play().catch(function () {});
      if (!MS) return; var s = sounds[at]; if (s && shown !== s && window.MediaMetadata) { shown = s; MS.metadata = new MediaMetadata({ title: s.name, artist: "Ambient Generator", artwork: [{ src: cover(s), sizes: "512x512", type: "image/png" }] }); }
      MS.playbackState = on() ? "playing" : "paused";
      try { if (MS.setPositionState) MS.setPositionState(endAt ? { duration: span / 1000, position: Math.min(span, span - left()) / 1000, playbackRate: 1 } : { duration: Infinity, position: 0, playbackRate: 1 }); } catch (e) {}
    }
    if (MS) [["play", play], ["pause", pause], ["stop", pause], ["nexttrack", function () { choose(at + 1); }], ["previoustrack", function () { choose(at - 1); }]].forEach(function (a) { try { MS.setActionHandler(a[0], a[1]); } catch (e) {} });

    // ---- the screen
    var d = el("dialog", "pl"); d.setAttribute("aria-label", "Player"); var top = el("div", "pl-top"), mid = el("div", "pl-mid"), cv = el("canvas"), big = el("button", "pl-big"), low = el("div", "pl-low");
    btn(top, "All controls", function () { d.close(); }, "pl-b"); var tl = el("span", "pl-left"); tl.setAttribute("role", "status"); top.appendChild(tl);
    big.type = "button"; big.onclick = function () { on() && !stuck() ? pause() : play(); }; cv.setAttribute("aria-hidden", "true"); mid.appendChild(cv); mid.appendChild(big);
    var nameRow = el("div", "pl-name"), prev = btn(nameRow, "‹", function () { choose(at - 1); }, "pl-ar"), nm = el("h2"), next = btn(nameRow, "›", function () { choose(at + 1); }, "pl-ar"); nameRow.insertBefore(nm, next); nm.setAttribute("aria-live", "polite"); prev.setAttribute("aria-label", "Sound before"); next.setAttribute("aria-label", "Next sound");
    var ab = el("p", "pl-ab"), pills = el("div", "pl-pills"), tm = el("div", "pl-time"); pills.setAttribute("role", "group"); pills.setAttribute("aria-label", "Sounds"); tm.setAttribute("role", "group"); tm.setAttribute("aria-label", "Stop after"); tm.appendChild(el("span", "", "Stop after"));
    var chips = [0, 15, 30, 60, 90].map(function (m) { var b = btn(tm, m ? m + "" : "Never", function () { setTimer(m); }, "pl-c"); if (m) b.setAttribute("aria-label", m + " minutes"); b.m = m; return b; }); tm.appendChild(el("span", "pl-u", "min"));
    [nameRow, ab, pills, tm].forEach(function (x) { low.appendChild(x); }); [top, mid, low].forEach(function (x) { d.appendChild(x); }); document.body.appendChild(d);
    var pb = [];
    function fill() { pills.textContent = ""; pb = sounds.map(function (s, i) { var b = btn(pills, s.name, function () { choose(i); }, "pl-p"); b.style.setProperty("--pg", s.look[0]); b.style.setProperty("--pi", s.look[1]); return b; }); }
    function mm(ms) { var s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), q = s % 60; return (h ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" + (q < 10 ? "0" : "") + q; }
    var lastName = -1;
    function paint() {
      if (!d.open) return; var s = sounds[at], y = on(), k = stuck(); [["--g", 0], ["--i", 1], ["--l", 2]].forEach(function (x) { d.style.setProperty(x[0], s.look[x[1]]); });
      if (nm.textContent !== s.name) nm.textContent = s.name; var a = about(); if (ab.textContent !== a) ab.textContent = a;
      var st = k ? "go" : y ? "pause" : "go"; if (big.dataset.s !== st) big.dataset.s = st; big.setAttribute("aria-label", k ? "Go on playing" : y ? "Pause" : "Play");
      var t = k ? "The phone paused the sound. Press play to go on." : endAt ? (y ? "Stops in " : "Will play ") + mm(left()) : ""; if (tl.textContent !== t) tl.textContent = t;
      pb.forEach(function (b, i) { b.setAttribute("aria-pressed", String(i === at)); }); chips.forEach(function (b) { b.setAttribute("aria-pressed", String(b.m * 60000 === span)); });
      if (lastName !== at && pb[at]) { lastName = at; pills.scrollLeft = pb[at].offsetLeft - pills.clientWidth / 2 + pb[at].offsetWidth / 2; }
    }
    // ---- the rings
    var raf = 0, lastD = 0, calm = matchMedia("(prefers-reduced-motion: reduce)");
    function draw(t) {
      if (!d.open) { raf = 0; return; } raf = requestAnimationFrame(draw); if (t - lastD < (calm.matches ? 1000 : on() ? 33 : 200)) return; lastD = t;
      var r = devicePixelRatio || 1, S = cv.clientWidth; if (!S) return; if (cv.width !== Math.round(S * r)) cv.width = cv.height = Math.round(S * r);
      var g = cv.getContext("2d"), look = sounds[at].look, c = S / 2, run = w.run(), L = run ? run.loopsNow() : null, n = L ? L.length : w.P.loops, now = run ? run.ctx.currentTime : 0, t0 = run ? run.deck().t0 : 0, in_ = big.offsetWidth / 2 + 14, out = c - 16;
      g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, S, S);
      for (var i = 0; i < n; i++) { var R = in_ + (out - in_) * (n === 1 ? .5 : i / (n - 1)) * .94, ev = L ? L[i].ev : [{ at: .15 + i * .27 % 1 }], len = L ? L[i].len : 1, ph = ((now - t0) % len + len) % len;
        g.strokeStyle = look[1]; g.globalAlpha = .28; g.lineWidth = 1; g.beginPath(); g.arc(c, c, R, 0, 7); g.stroke();
        ev.forEach(function (e) { var a = (e.at - ph) / len * 2 * Math.PI - Math.PI / 2, lit = L && e.lit != null ? Math.max(0, 1 - Math.max(0, now - e.lit) / 4) : 0; if (L && e.lit > now) lit = 0; g.globalAlpha = L ? .55 + .45 * lit : .4; g.fillStyle = lit > 0 ? look[2] : look[1]; g.beginPath(); g.arc(c + Math.cos(a) * R, c + Math.sin(a) * R, 3.5 + 5.5 * lit, 0, 7); g.fill(); }); }
      g.globalAlpha = 1; if (endAt) { var f = left() / span; g.lineWidth = 5; g.lineCap = "round"; g.strokeStyle = look[1]; g.globalAlpha = .18; g.beginPath(); g.arc(c, c, c - 4, 0, 7); g.stroke(); g.globalAlpha = 1; g.strokeStyle = look[2]; g.beginPath(); g.arc(c, c, c - 4, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * f); g.stroke(); }
    }
    var main = document.querySelector("main"), y0 = 0;
    function open() { if (d.open) return; list(); fill(); y0 = scrollY; d.showModal(); main.style.display = "none"; document.documentElement.style.overflow = "hidden"; big.focus(); lastName = -1; paint(); if (!raf) raf = requestAnimationFrame(draw); media(); if (matchMedia("(max-width:700px)").matches) put(KEY, "1"); }   // the page underneath stops drawing
    d.addEventListener("close", function () { if (d.open) return; main.style.display = ""; document.documentElement.style.overflow = ""; scrollTo(0, y0); dispatchEvent(new Event("resize")); put(KEY, "0"); });
    d.addEventListener("keydown", function (e) { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); choose(at + (e.key === "ArrowRight" ? 1 : -1)); } });
    var op = SynthKit.kit.button(w.tools, "Player", open, "btn-outline-secondary"); w.tools.insertBefore(op, w.playBtn);
    Object.assign(api, { open: open, close: function () { d.close(); }, choose: choose, setTimer: setTimer, state: function () { return { on: on(), at: at, name: sounds[at] && sounds[at].name, left: left(), stuck: !!stuck(), silent: !silent.paused }; } });

    var st = el("style"); st.textContent = "dialog.pl{--s:min(86vw,46dvh,30rem);border:0;margin:0;padding:max(.8rem,env(safe-area-inset-top)) 1.1rem max(1.1rem,env(safe-area-inset-bottom));width:100vw;height:100dvh;max-width:none;max-height:none;background:var(--g);color:var(--i);transition:background 2s,color 1s;flex-direction:column;align-items:center;justify-content:space-between;gap:.6rem;font:16px/1.4 system-ui,-apple-system,sans-serif;overflow:auto}dialog.pl[open]{display:flex}" +
      ".pl button{color:inherit;font:inherit;background:none;border:0;cursor:pointer;touch-action:manipulation}.pl button:focus-visible{outline:3px solid var(--i);outline-offset:3px}.pl-top{width:100%;display:flex;justify-content:space-between;align-items:center;gap:1rem;min-height:48px}.pl-b{min-height:44px;padding:0 .2rem!important;text-decoration:underline;text-underline-offset:4px}.pl-left{font-variant-numeric:tabular-nums;text-align:right}" +
      ".pl-mid{position:relative;width:var(--s);height:var(--s);flex:none}.pl-mid canvas{width:100%;height:100%;display:block}.pl-big{position:absolute;inset:0;margin:auto;width:calc(var(--s)*.34);height:calc(var(--s)*.34);border-radius:50%;background:var(--i)!important}.pl-big::before{content:'';position:absolute;inset:0;margin:auto;background:var(--g);width:34%;height:38%;clip-path:polygon(12% 0,100% 50%,12% 100%)}.pl-big[data-s=pause]::before{width:32%;height:34%;clip-path:polygon(0 0,34% 0,34% 100%,66% 100%,66% 0,100% 0,100% 100%,0 100%)}.pl-big:active{transform:scale(.97)}" +
      ".pl-low{width:min(100%,34rem);display:flex;flex-direction:column;gap:.5rem;min-width:0}.pl-name{display:flex;align-items:center;justify-content:space-between}.pl-name h2{margin:0;font-size:clamp(1.9rem,8vw,2.6rem);line-height:1.1;text-align:center;overflow-wrap:anywhere}.pl-ar{width:52px;height:52px;font-size:2.2rem!important;line-height:1!important}.pl-ab{margin:0 0 .5rem;text-align:center}" +
      ".pl-pills{position:relative;display:flex;gap:.5rem;overflow-x:auto;padding:6px 4px;margin:0 -4px;scrollbar-width:none}.pl-p{flex:none;min-height:44px;padding:0 1rem!important;border-radius:22px;background:var(--pg)!important;color:var(--pi)!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--i) 40%,transparent)}.pl-p[aria-pressed=true]{box-shadow:0 0 0 3px var(--i)}" +
      ".pl-time{display:flex;align-items:center;gap:.15rem;justify-content:space-between;padding-top:.2rem}.pl-time span{white-space:nowrap}.pl-c{min-width:44px;min-height:44px;padding:0 .5rem!important;border-radius:22px}.pl-c[aria-pressed=true]{background:var(--i)!important;color:var(--g)!important}" +
      "@media(min-width:701px){.pl-pills{flex-wrap:wrap;justify-content:center}.pl-time{justify-content:center;gap:.5rem}}@media(max-width:360px){.pl-time{gap:0}.pl-c{min-width:38px;padding:0 .3rem!important}.pl-u{display:none}}@media(max-height:520px) and (orientation:landscape){dialog.pl{--s:min(44vw,82dvh)}dialog.pl[open]{display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto 1fr;column-gap:1.5rem}.pl-mid{grid-row:1/3}.pl-top{grid-column:2}}@media(prefers-reduced-motion:reduce){dialog.pl{transition:none}}"; document.head.appendChild(st);
    if (get(KEY) === "1" || (matchMedia("(max-width:700px)").matches && get(KEY) !== "0")) open();   // on a phone the app opens here, until you choose All controls
  }
})();
