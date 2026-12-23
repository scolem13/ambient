module.exports = async ({ b, E, ck, sleep, shot }) => {
  const until = (js, ms = 9000) => E(`const t = Date.now(); while (Date.now() - t < ${ms}) { if (${js}) return true; await new Promise(r => setTimeout(r, 60)); } return false`);
  const near = (a, c, t) => Math.abs(a - c) <= t, sl = (n, v) => E(`const r = [...document.querySelectorAll(".si-dials input")][${n}]; r.dispatchEvent(new PointerEvent("pointerdown")); for (const x of [(+r.value + ${v}) / 2, ${v}]) { r.value = x; r.dispatchEvent(new Event("input")); } r.dispatchEvent(new PointerEvent("pointerup")); return w.settings()`);
  const pick = n => E(`[...document.querySelectorAll(".si-tiles button")].find(b => b.querySelector("strong").textContent === "${n}").click()`);
  ck("the screen opens, the panel is put away", await E(`return FrontNow.isOpen() && document.querySelector("main").hidden`));
  ck("it says what the panel is set to", (await E(`return document.querySelector(".si-now h1").textContent + document.querySelector(".si-now p").textContent`)) === "AirportF major");
  // levels, in the sound
  const lev = n => E(`let s = 0; for (let i = 0; i < 25; i++) { await new Promise(r => setTimeout(r, 40)); s += FrontNow.rms("${n}") ** 2; } return 10 * Math.log10(s / 25 + 1e-12)`);
  const d0 = await lev("Drone"); const s1 = await sl(1, .9); await until("10 * Math.log10(FrontNow.rms('Drone') ** 2 + 1e-12) > " + (d0 + 15)); const d1 = await lev("Drone"); ck("Drone slider moves the drone's level and its sound", near(s1.drone, .81, .01) && d1 - d0 > 15, [s1.drone, d0, d1]);
  // big moves: exact, and there and back again
  const was = await E(`return w.settings()`);
  for (const [n, id] of [[3, "busy"], [4, "far"], [5, "bright"]]) for (const v of [.2, .9]) { await sl(n, v); const g = await E(`return Front.move(FrontNow, "${id}").get()`); ck(id + " to " + v, near(g, v, .02), g); }
  const far = await E(`return [w.P.verb, w.P.decay, w.P.echo, w.P.bright, w.P.density]`); ck("and the panel's own knobs moved", far[0] > .7 && far[1] > 8 && far[3] > 9000 && far[4] > 1.8, far);
  // the other way: a knob on the panel moves the slider here
  await E(`FrontNow.close(); w.c.verb.set(0); w.c.decay.set(1); w.c.echo.set(0); w.c.key.set("9"); FrontNow.open()`);
  ck("panel changes show here", await until(`+document.querySelectorAll(".si-dials input")[4].value < .02 && document.querySelector(".si-keys [aria-pressed=true]").textContent === "A"`));
  // a scene, and a slider moved while it is still gliding there
  await pick("Night"); await until("w.P.drone > .3"); await sl(2, .2); await until("!w.morphing() && !FrontNow.gliding()"); await until("/your changes/.test(document.querySelector('.si-now p').textContent)");
  const n = await E(`return [w.P.noise, w.P.key, w.P.mode, w.P.drone, w.P.decay, document.querySelector(".si-now h1").textContent, document.querySelector(".si-now p").textContent]`); ck("Night arrives, and keeps a slider moved on the way", near(n[0], .04, .003) && n[1] === "4" && n[2] === "aeolian" && near(n[3], .7, .01) && n[4] === 10 && n[5] === "Night" && /your changes/.test(n[6]), n);
  await E(`document.querySelector(".si-reset").click()`); await until("!w.morphing() && !FrontNow.gliding()"); ck("Undo my changes", near(await E(`return w.P.noise`), .28, .004) && await E(`return FrontNow.where().same`), await E(`return [w.P.noise, FrontNow.where()]`));
  await E(`[...document.querySelectorAll(".si-modes button")][0].click()`); ck("scale button", await E(`return w.P.mode === "lydian" && w.isPlaying()`));
  // more: the real modules, and back
  await E(`document.querySelectorAll(".si-more")[2].click()`); await until("document.querySelector('.fr-sheet').open"); await sleep(150); if (process.env.EXTRA) await shot("more.png"); const m = await E(`const x = document.querySelector('.fr-sheet .amb-m[aria-label="Noise"]'), i = x && w.c.noise.input; if (i) { i.value = .5; i.dispatchEvent(new Event("input")); } return !!x && x.contains(w.c.noise.el) && w.P.noise`); ck("More opens the panel's own module", m === .5, m);
  await E(`document.querySelector(".fr-sheet .fr-full").click()`); ck("and puts it back", await E(`return w.host.contains(w.c.noise.el) && [...w.host.querySelectorAll(".amb-m")].map(x => x.getAttribute("aria-label")).indexOf("Noise") > 5 && !document.querySelector(".fr-sheet .amb-m")`));
  await E(`w.c.cue.set("cued")`); await sl(1, .3); ck("works while the panel's Changes are Cued", near(await E(`return w.P.drone`), .09, .004)); await E(`w.c.cue.set("now")`);
  await E(`[...document.querySelectorAll(".fr-full")].find(b => b.textContent === "Full panel").click()`); ck("Full panel is one click away", await E(`return !document.querySelector("main").hidden && document.querySelector(".fr").hidden && FrontNow.taps() === 0 && !!w.host.offsetParent`)); await E(`document.querySelector(".fr-back").click()`); ck("and back", await E(`return FrontNow.isOpen()`));
  await E(`FrontNow.play.click()`); ck("Stop", await until(`!w.running && FrontNow.play.textContent === "▶ Play"`));
};
