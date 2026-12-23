// a catch holds, at a level near the rest, with what it caught in it; stays while the music is off; lets go; never grows; stops
module.exports = async ({ E, ck, sleep, shot }) => {
  const M = require("../_add/measure.cjs")(E);
  await E(`w.c.drone.set(.15); return 1`); await sleep(6000); await E(`w.catcher.press(0); return 1`); await sleep(3500);
  const a = await M.rms(["Cat", "Loops", "Drone", "lim"], 6); ck("a caught moment sounds, at a level near the rest", a.Cat.rms > -45 && a.Cat.rms < -27 && a.Cat.peak < -8, a);
  await E(`w.catcher.pads[1].b.focus(); w.catcher.press(1); return 1`); await sleep(3000); await E(`w.catcher.press(2); return 1`); await sleep(2500); await E(`w.catcher.press(1); return 1`); await sleep(2500); await shot("shot.png"); await E(`w.catcher.press(2); return 1`);
  // everything else off: the pad is all there is
  await E(`w.c.drone.set(0); w.c.noise.set(0); w.c.loopsLvl.set(0); return 1`); await sleep(12000); const l1 = await M.rms(["Cat", "Loops", "Drone"], 5); await sleep(12000); const l2 = await M.rms(["Cat"], 5); ck("the rest goes, the moment stays, and it does not grow", l1.Loops.rms < -90 && l1.Cat.rms > -45 && Math.abs(l2.Cat.rms - l1.Cat.rms) < 4, [l1.Cat, l2.Cat]);
  const pit = await E(`w.catcher.press(0); await new Promise(q => setTimeout(q, 9500)); w.c.caFrom.set("drone"); w.c.drone.set(.3); w.setVoices([[12, 0, .8]]); w.c.ddet.set(0); w.c.dtype.set("pad"); w.c.wtPos.set(0); w.c.wtMove.set(0); w.c.lfoAmt.set(0); w.setVoices([[12, 0, .8]]); await new Promise(q => setTimeout(q, 14000)); w.catcher.press(3); await new Promise(q => setTimeout(q, 3000)); return w.rootNow() + 12`);
  const b = await M.bands("Cat", 3), hz = 440 * Math.pow(2, (pit - 69) / 12); ck("one drone note caught comes back at its pitch", Math.abs(b.top - hz) < 8, [b.top, Math.round(hz)]);
  await E(`const s = w.catcher.pads[3].b.parentNode.querySelector("select"); s.value = "12"; s.dispatchEvent(new Event("change")); return 1`); await sleep(2500); const b2 = await M.bands("Cat", 3); ck("Octave up doubles it", Math.abs(b2.top - 2 * hz) < 12, b2.top);
  await E(`w.c.caDown.set(1); w.catcher.press(3); return 1`); await sleep(3000); const off = await M.rms(["Cat"], 1.5); ck("let go: silent", off.Cat.rms < -90, off);
  const q = await E(`w.c.drone.set(0); w.c.caFrom.set("drone"); await new Promise(r => setTimeout(r, 11000)); w.catcher.press(0); await new Promise(r => setTimeout(r, 500)); return [w.catcher.pads[0].on, w.host.querySelector(".amb-add .amb-addsay").textContent]`); ck("catching silence says so", !q[0] && /Nothing/.test(q[1]), q);
  await E(`w.c.caFrom.set("all"); w.c.drone.set(.2); w.c.loopsLvl.set(1); await new Promise(r => setTimeout(r, 2500)); w.c.caAuto.set("20"); return 1`); await sleep(14500); ck("by itself: it catches without being asked", await E(`return w.catcher.pads.filter(p => p.on).length`) === 1); await E(`w.c.caAuto.set("0"); return 1`);
  await E(`for (let i = 0; i < 4; i++) if (!w.catcher.pads[i].on) w.catcher.press(i); return 1`); const ld = await M.load(); ck("four pads at once: the sound keeps time", ld.drift < .03, ld);
  ck("Stop and ring lets the pads fade, then silence", await M.ring("Cat")); ck("Hard stop: silent, and it plays again with empty pads", await M.hard("Cat") && await E(`return w.catcher.pads.every(p => !p.on)`));
};
