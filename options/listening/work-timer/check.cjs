// two rounds by a clock moved by hand: the loops join one by one, the break is another sound, and your settings come back
module.exports = async ({ b, E, ck, sleep, shot }) => {
  const S = () => E(`return { ...AmbWork.state(), on: Array.from({ length: 7 }, (_, i) => w.P.loopLvl[i]).filter(x => (x == null ? 1 : x) > .02).length, inst: w.P.inst, key: w.P.key, noise: +w.P.noise.toFixed(3), say: document.querySelector(".wk-say").textContent, big: document.querySelector(".wk-big").textContent, gain: w.out.gain.value, title: document.title }`);
  const to = async (min, ms) => { await E(`T = T0 + ${min} * 60000; AmbWork.tick();`); await sleep(ms || 200); };
  await E(`window.T = window.T0 = Date.now(); AmbWork.clock = () => T; w.hardStop(); w.preset(w.presetList[0]); window.before = JSON.stringify(w.settings()); AmbWork.set({ work: 25, rest: 5, rounds: 2, sound: "f:Shoreline" }); AmbWork.open(); AmbWork.begin();`); await sleep(300);
  let s = await S(); ck("starts with one loop of seven", s.on === 1 && s.kind === "work" && s.big === "25:00" && /1 loop is playing, 6 to come/.test(s.say), s);
  const g = await E(`return { one: w.run().deck().B.slice(0, 7).map(x => +x.g.gain.value.toFixed(2)) }`); ck("in the sound itself: only loop 1 is up", g.one[0] > .9 && g.one.slice(1).every(x => x < .05), g.one);
  const n = []; for (const m of [3, 4, 7.5, 11, 14.6, 18.2, 22, 24.5]) { await to(m); n.push((await S()).on); } ck("one more joins at each seventh of the time, all seven at the end", n.join() === "1,2,3,4,5,6,7,7", n); s = await S(); ck("and it says so", /All 7 loops/.test(s.say) && /0:30/.test(s.title), s.say);
  await to(13.2, 500); await shot("shot.png");
  await to(25.1, 12000); s = await S(); ck("the break is the other sound", s.kind === "rest" && s.inst === "flute" && s.key === "7" && Math.abs(s.noise - 1) < .02, s); await shot("break.png");
  await to(30.1, 12500); s = await S(); ck("work again: your sound, back to one loop", s.kind === "work" && s.round === 2 && s.inst === "piano" && s.on === 1, s);
  await E(`AmbWork.pause(); T += 600000; AmbWork.tick();`); s = await E(`return { run: w.running, t: AmbWork.state().t }`); await E(`AmbWork.pause()`); await sleep(400); const s2 = await E(`return { run: w.isPlaying(), t: AmbWork.state().t }`); ck("Pause stops the sound and holds the time", !s.run && s2.run && Math.abs(s.t - s2.t) < 1500, { s, s2 });
  await E(`AmbWork.skip()`); await sleep(300); s = await S(); ck("Break now goes to the break", s.kind === "rest" && s.round === 2 && /last break/.test(s.say), s.say);
  await E(`const t = AmbWork.state().t; T += 4.85 * 60000; AmbWork.tick();`); await sleep(3000); s = await S(); ck("the end fades", s.gain < .6, s.gain); await E(`T += 60000; AmbWork.tick();`); await sleep(300);
  ck("then it stops, with your settings exactly as before", await E(`return !w.running && !AmbWork.state() && JSON.stringify(w.settings()) === before`)); ck("the tab's title is back", await E(`return document.title === "Ambient Generator"`));
  await E(`AmbWork.clock = () => Date.now(); AmbWork.set({ rounds: 4 });`);
};
