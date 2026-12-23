// Work timer: the music tells the time. A stretch of work starts with one tape loop and the others join one by one, evenly, so when all of them are playing the time is nearly up.
// Then the whole sound moves to another one for the break, and comes back with one loop. No bell.
// plan(t) is a function of the clock, so a page that was held back is right again at the next tick. AmbWork.clock can be replaced (the test does).
(function () {
  "use strict";
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  function boot() {
    var w = SynthKit.widgets.find(function (x) { return x.kind === "ambient"; }), KEY = "amb-work", MIN = 60000, JOIN = 15000, MOVE = 10;
    var el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, btn = function (box, t, f, c) { var b = el("button", c || "wk-b", t); b.type = "button"; b.onclick = f; box.appendChild(b); return b; };
    var api = window.AmbWork = { clock: function () { return Date.now(); } }, LIM = { work: [5, 90, 5], rest: [1, 30, 1], rounds: [1, 8, 1] };
    var S = { work: 25, rest: 5, rounds: 4, sound: "f:Shoreline" }; try { var q = JSON.parse(localStorage.getItem(KEY)); if (q && typeof q === "object") { Object.keys(LIM).forEach(function (k) { if (isFinite(+q[k])) S[k] = Math.max(LIM[k][0], Math.min(LIM[k][1], +q[k])); }); if (/^[fm]:/.test(q.sound)) S.sound = q.sound; } } catch (e) {}
    function keep() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
    var R = null, iv = 0, title0 = document.title;   // R = the session: { t0, segs, i, base, rest, paused }

    function segs() { var a = [], t = 0; for (var r = 1; r <= S.rounds; r++) { a.push({ k: "work", r: r, a: t, b: t += S.work * MIN }); a.push({ k: "rest", r: r, a: t, b: t += S.rest * MIN }); } return a; }
    function joins(seg, L) { var o = []; for (var i = 0; i < L; i++) o.push(seg.a + (seg.b - seg.a) * i / L); return o; }   // when each loop comes in
    function levels(seg, t, base) { return joins(seg, base.loops).map(function (at, i) { return base["loop:" + (i + 1) + ":lvl"] * (i ? Math.max(0, Math.min(1, (t - at) / JOIN)) : 1); }); }
    function target(seg, t) { if (seg.k === "rest") return R.rest; var v = Object.assign({}, R.base); levels(seg, t, R.base).forEach(function (x, i) { v["loop:" + (i + 1) + ":lvl"] = x; }); return v; }
    function now() { return (R.paused || api.clock()) - R.t0; }
    function enter(i) { R.i = i; R.since = performance.now(); var s = R.segs[i]; w.morph(target(s, now()), MOVE); }
    function begin() {
      if (R) return; keep(); var base = w.settings(); base.loops = w.P.loops; if (w.morphStop) w.morphStop(); R = { t0: api.clock(), segs: segs(), i: -1, base: base, rest: w.resolvePreset(S.sound, "all") || w.resolvePreset("f:Shoreline", "all") };
      levels(R.segs[0], 0, base).forEach(function (x, i) { w.P.loopLvl[i] = x; w.pushLoop(i); }); if (!w.isPlaying()) { if (w.running) w.hardStop(); w.start(); } R.i = 0; R.since = 0; clearInterval(iv); iv = setInterval(tick, 1000); tick(); pauseB.focus();
    }
    function finish(how) { if (!R) return; var b = R.base; clearInterval(iv); iv = 0; R = null; document.title = title0; if (w.morphStop) w.morphStop(); if (how !== "on" && w.running) w.hardStop(); w.loadSettings(b); if (how === "done") say.textContent = "That is the whole session. Your own sound is set again."; paint(); goB.focus(); }
    function tick() {
      if (!R || R.paused) { paint(); return; } var t = now(), last = R.segs[R.segs.length - 1]; if (t >= last.b) { finish("done"); return; } if (!w.isPlaying()) { pause(); return; }   // stopped from somewhere else: hold the time too
      if (w.out.context.state !== "running") SynthKit.ac(); var i = R.segs.findIndex(function (s) { return t < s.b; });
      if (i !== R.i) enter(i); else if (R.segs[i].k === "work" && performance.now() - R.since > (MOVE + 1) * 1000) levels(R.segs[i], t, R.base).forEach(function (x, j) { if (Math.abs((w.P.loopLvl[j] == null ? 1 : w.P.loopLvl[j]) - x) > 1e-4) { w.P.loopLvl[j] = x; w.pushLoop(j); } });
      if (t > last.b - 20000) w.out.gain.setTargetAtTime(Math.max(0, (last.b - t) / 20000), w.out.context.currentTime, 1); paint();   // the very end fades
    }
    function pause() { if (!R) return; if (R.paused) { R.t0 += api.clock() - R.paused; R.paused = 0; w.loadSettings(target(R.segs[R.i], now())); if (w.running) w.hardStop(); w.start(); R.since = 0; } else { R.paused = api.clock(); if (w.morphStop) w.morphStop(); if (w.running) w.hardStop(); } tick(); }
    function skip() { if (!R) return; if (R.paused) pause(); var s = R.segs[R.i]; R.t0 -= s.b - now(); tick(); }

    // ---- the screen: the session as tracks, a row for each loop
    var d = el("dialog", "wk"), top = el("div", "wk-top"), h = el("h2", "", "Work timer"), face = el("div", "wk-face"), big = el("p", "wk-big"), what = el("p", "wk-what"), cv = el("canvas", "wk-cv"), say = el("p", "wk-say"), form = el("div", "wk-f"), row = el("div", "wk-row"); h.id = "wk-t"; d.setAttribute("aria-labelledby", "wk-t"); cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "The session: each loop joins during the work, and each break is another sound"); what.setAttribute("role", "status"); top.appendChild(h); btn(top, "Close", function () { d.close(); }, "wk-b wk-x"); face.appendChild(what); face.appendChild(big);
    [top, face, cv, say, form, row].forEach(function (x) { d.appendChild(x); }); document.body.appendChild(d);
    function step(label, k, unit) { var g = el("div", "wk-s"), o = el("output"), l = LIM[k]; g.setAttribute("role", "group"); g.setAttribute("aria-label", label); g.appendChild(el("span", "", label)); var m = btn(g, "−", function () { set(-1); }, "wk-b wk-pm"), p; g.appendChild(o); p = btn(g, "+", function () { set(1); }, "wk-b wk-pm"); m.setAttribute("aria-label", label + ": less"); p.setAttribute("aria-label", label + ": more"); o.setAttribute("aria-live", "polite"); function set(x) { S[k] = Math.max(l[0], Math.min(l[1], S[k] + x * l[2])); keep(); f(); paint(); } function f() { o.textContent = S[k] + (unit ? " " + unit : ""); m.disabled = S[k] <= l[0]; p.disabled = S[k] >= l[1]; } f(); form.appendChild(g); return f; }
    var fs = [step("Work", "work", "min"), step("Break", "rest", "min"), step("Rounds", "rounds", "")], sl = el("label", "wk-sel"), sel = el("select"); sl.appendChild(el("span", "", "Breaks sound like")); sl.appendChild(sel); form.appendChild(sl); sel.onchange = function () { S.sound = sel.value; keep(); };
    var goB = btn(row, "Start working", begin, "wk-b wk-go"), pauseB = btn(row, "Pause", pause, "wk-b wk-go"), skipB = btn(row, "", skip), endB = btn(row, "End", function () { finish("stop"); say.textContent = "Ended. Your own sound is set again."; });
    function mm(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + s % 60; }
    function dur(ms) { var m = Math.round(ms / MIN), a = Math.floor(m / 60); return a ? a + " h" + (m % 60 ? " " + m % 60 + " min" : "") : m + " min"; }
    function picture() {
      var r = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; if (!W) return; cv.width = W * r; cv.height = H * r; var g = cv.getContext("2d"), a = R ? R.segs : segs(), L = R ? R.base.loops : w.P.loops, T = a[a.length - 1].b, X = function (t) { return t / T * W; }, t = R ? now() : 0, top_ = 4, hh = (H - top_ - 4) / L; g.scale(r, r);
      a.forEach(function (s) { var on = R && t >= s.a && t < s.b, past = R && t >= s.b; g.globalAlpha = past ? .35 : 1; if (s.k === "rest") { g.fillStyle = "#d9822b"; g.fillRect(X(s.a) + 1, top_, Math.max(2, X(s.b) - X(s.a) - 2), H - top_ - 4); return; }
        joins(s, L).forEach(function (j, i) { g.fillStyle = on && t >= j ? "#0f5f55" : "#5fa79b"; g.fillRect(X(j) + 1, H - 4 - (i + 1) * hh + 1.5, X(s.b) - X(j) - 2, Math.max(2, hh - 3)); }); });
      g.globalAlpha = 1; if (R) { g.fillStyle = "#1e1c18"; g.fillRect(Math.min(W - 3, X(t)), 0, 3, H); }
    }
    function paint() {
      var s = R && R.segs[R.i], t = R ? now() : 0; if (R) { document.title = (R.paused ? "Paused " : "") + mm(s.b - t) + (s.k === "work" ? " work" : " break"); if (w.out && false) return; }
      if (!d.open) return; d.dataset.k = s ? s.k : ""; form.hidden = goB.hidden = !!R; face.hidden = pauseB.hidden = skipB.hidden = endB.hidden = !R;
      if (R) { var L = R.base.loops, js = joins(s, L), n = js.filter(function (j) { return t >= j; }).length, nx = js[n], wt = R.paused ? "Paused" : s.k === "work" ? (S.rounds > 1 ? "Work, " + s.r + " of " + R.segs.length / 2 : "Work") : "Break"; big.textContent = mm(s.b - t); if (what.textContent !== wt) what.textContent = wt;
        say.textContent = s.k === "work" ? (nx == null ? (L > 1 ? "All " + L + " loops are playing: nearly time for a break." : "One loop plays until the break.") : n + (n === 1 ? " loop is" : " loops are") + " playing, " + (L - n) + " to come. The next joins in " + mm(nx - t) + ".") : R.i === R.segs.length - 1 ? "The last break. Then it fades out." : "When one loop is all that is left, work starts again."; pauseB.textContent = R.paused ? "Go on" : "Pause"; skipB.textContent = s.k === "work" ? "Break now" : R.i === R.segs.length - 1 ? "Finish" : "Back to work"; }
      else { var L2 = w.P.loops; if (!/^(That|Ended)/.test(say.textContent)) say.textContent = L2 > 2 ? "You hear the time instead of watching it. Work starts with one loop, another joins " + "every " + mm(S.work * MIN / L2) + ", and the break is a different sound. " + dur((S.work + S.rest) * S.rounds * MIN) + " in all." : "Your sound has only " + L2 + (L2 === 1 ? " loop" : " loops") + ", so you will hear the breaks but not how far on you are. Give it five or more under Tape loops."; }
      picture();
    }
    function open() { if (d.open) return; d.showModal(); w.presetOptions(sel, "all"); sel.value = S.sound; if (sel.value !== S.sound) { S.sound = "f:Shoreline"; sel.value = S.sound; } if (!R) say.textContent = ""; paint(); (R ? pauseB : goB).focus(); try { sessionStorage.setItem(KEY + "-open", "1"); } catch (e) {} }
    d.addEventListener("close", function () { if (d.open) return; try { sessionStorage.removeItem(KEY + "-open"); } catch (e) {} }); addEventListener("resize", function () { if (d.open) picture(); }); document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
    var op = SynthKit.kit.button(w.tools, "Work timer", open, "btn-outline-secondary"); w.tools.insertBefore(op, w.playBtn);
    Object.assign(api, { open: open, begin: begin, pause: pause, skip: skip, finish: finish, tick: tick, set: function (o) { Object.assign(S, o); fs.forEach(function (f) { f(); }); sel.value = S.sound; keep(); paint(); }, state: function () { return R && { i: R.i, kind: R.segs[R.i].k, round: R.segs[R.i].r, t: now(), paused: !!R.paused }; } });

    var st = el("style"); st.textContent = "dialog.wk{border:0;margin:auto;padding:1.3rem 1.5rem 1.6rem;width:min(44rem,100vw);max-width:none;max-height:100dvh;border-radius:10px;background:#f0ede4;color:#1e1c18;box-shadow:0 12px 50px rgba(0,0,0,.4);font:16px/1.5 system-ui,-apple-system,sans-serif;flex-direction:column;gap:1.1rem;transition:background 4s}dialog.wk[data-k=rest]{background:#f6d9b4}dialog.wk[open]{display:flex}dialog.wk::backdrop{background:rgba(20,18,14,.55)}.wk [hidden]{display:none!important}.wk p{margin:0}.wk-top{display:flex;align-items:center;justify-content:space-between}.wk h2{margin:0;font-size:1.5rem}" +
      ".wk button,.wk select{font:inherit;color:inherit}.wk-b{min-height:46px;padding:.4rem 1rem;border:1px solid #8c8072;border-radius:6px;background:transparent;cursor:pointer}.wk-b:disabled{opacity:.35;cursor:default}.wk-x{border:0;text-decoration:underline;padding:0 .2rem}.wk .wk-go{background:#0f5f55;border-color:#0f5f55;color:#fff;font-weight:600}.wk :focus-visible{outline:3px solid #1e1c18;outline-offset:2px}" +
      ".wk-face{text-align:center}.wk-what{font-size:1.2rem;font-weight:600}.wk-big{font-size:clamp(5.5rem,27vw,9rem);line-height:1;font-weight:600;letter-spacing:-.03em;font-variant-numeric:tabular-nums}.wk-cv{display:block;width:100%;height:150px;flex:none}.wk-say{min-height:3em}" +
      ".wk-f{display:grid;grid-template-columns:repeat(3,1fr);gap:1rem 1.5rem}.wk-s{display:grid;grid-template-columns:46px 1fr 46px;align-items:center;text-align:center}.wk-s span{grid-column:1/-1;font-weight:600;text-align:left;padding-bottom:.25rem}.wk-s output{font-size:1.2rem;font-variant-numeric:tabular-nums;white-space:nowrap}.wk-pm{padding:0;font-size:1.4rem!important;line-height:1}.wk-sel{grid-column:1/-1;display:flex;align-items:center;gap:1rem}.wk-sel span{font-weight:600;white-space:nowrap}.wk-sel select{flex:1;min-width:0;min-height:46px;padding:0 .6rem;border:1px solid #8c8072;border-radius:6px;background:#fff}.wk-row{display:flex;gap:.6rem}.wk-row .wk-go{flex:2}.wk-row .wk-b{flex:1}" +
      "@media(max-width:600px){dialog.wk{width:100vw;height:100dvh;border-radius:0;margin:0;padding:max(1rem,env(safe-area-inset-top)) 1.1rem max(1.2rem,env(safe-area-inset-bottom))}.wk-f{grid-template-columns:1fr}.wk-s{grid-template-columns:1fr 54px 5.2rem 54px}.wk-s span{grid-column:1;padding:0}.wk-sel{grid-column:1}.wk-cv{height:19vh}.wk-face{margin:auto 0}.wk-row{margin-top:auto}.wk-row .wk-b{min-height:54px;padding:.3rem .5rem}}"; document.head.appendChild(st);
    try { if (sessionStorage.getItem(KEY + "-open")) open(); } catch (e) {}
  }
})();
