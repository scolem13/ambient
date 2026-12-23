// level, peaks, spectrum and clicks of "Outside" in the running app, its sends, its on / off, the night, and every way of stopping
module.exports = async ({ E, ck, sleep, shot }) => {
  const M = require("../_add/measure.cjs")(E);
  await E(`w.c.ouOn.set(1); return 1`); await sleep(1500); await shot("shot.png");
  const all = await M.rms(["Out", "Loops", "Drone", "Noise", "lim"], 8); ck("it sounds, near the level of the other parts", all.Out.rms > -58 && all.Out.rms < -30 && all.Out.peak < -10, all);
  await E(`[...w.host.querySelectorAll(".amb-add button")].find(b => b.textContent === "Dawn").click(); return 1`); await sleep(3000);
  const dawn = await M.bands("Out", 8); ck("Dawn: birds, nearly all of it above 1.4 kHz", dawn.hi > .9, dawn);
  await E(`[...w.host.querySelectorAll(".amb-add button")].find(b => b.textContent === "Rain in the key").click(); w.c.ouRain.set(1); return 1`); await sleep(2000);
  const rain = await M.rms(["Out", "lim"], 6); ck("the heaviest tuned rain stays under the limit", rain.Out.peak < -3 && rain.lim.peak < 0, rain);
  await E(`w.c.ouSurface.set("tin"); w.c.ouCr.set(1); w.c.ouFr.set(1); w.c.ouBi.set(1); return 1`); const ld = await M.load(); ck("everything at full: the sound keeps time", ld.drift < .03, ld); await E(`w.c.ouSurface.set("pond"); w.c.ouCr.set(0); w.c.ouFr.set(0); w.c.ouBi.set(0); return 1`); await sleep(1500);
  const r0 = await M.sendRms("Out", "R", 3); await E(`w.c.sdOutR.set(0); return 1`); await sleep(1200); const r1 = await M.sendRms("Out", "R", 2); ck("its Reverb send works", r0 > -60 && r1 < -80, [r0, r1]);
  await E(`w.c.sdOutR.set(.35); w.c.ouOn.set(0); return 1`); await sleep(4000); const off = await M.rms(["Out"], 1.5); ck("Off is silent", off.Out.rms < -90, off);
  const nt = await E(`w.c.ouOn.set(1); w.c.ouNight.set("600"); w.c.ouBi.set(.8); w.c.ouFr.set(.5); w.c.ouCr.set(.5); w.c.ouTune.set("off"); await new Promise(r => setTimeout(r, 300)); const o = []; for (const x of [.05, .35, .6, .95]) { w.outside.jump(x); await new Promise(r => setTimeout(r, 200)); o.push(w.outside.at()); } return { o, n: [.05, .35, .6, .95].map(x => w.outside.night(x)) }`);
  ck("a night: frogs in the dark, rain later, birds at the end", nt.n[1].fr === 1 && nt.n[2].rain > .9 && nt.n[3].bi > .9 && nt.n[3].fr === 0 && Math.abs(nt.o[3] - .95) < .01, nt.n);
  const sv = await E(`const v = w.settings(); w.c.ouRain.set(.9); w.loadSettings(v); return [v.ouRain, w.P.ouRain, v.ouSurface, v.ouOn]`); ck("saved with a preset", sv[0] === sv[1] && sv[2] === "pond" && sv[3] === 1, sv);
  ck("Stop and ring: nothing new, then silence", await M.ring("Out")); ck("Hard stop: silent, and it plays again", await M.hard("Out"));
};
