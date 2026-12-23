// the player: opens, plays, changes sound, stops by a clock we move by hand, and answers the lock-screen buttons
module.exports = async ({ b, E, ck, sleep, url, shot }) => {
  // catch what the page gives to Media Session before the page loads
  await b.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__ms = {}; if (navigator.mediaSession) { const o = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession); navigator.mediaSession.setActionHandler = (a, f) => { window.__ms[a] = f; return o(a, f); }; const p = navigator.mediaSession.setPositionState.bind(navigator.mediaSession); navigator.mediaSession.setPositionState = x => { window.__pos = x; return p(x); }; }` });
  await b.goto(url); await sleep(800);
  const LV = `const an = w.out.context.createAnalyser(); an.fftSize = 32768; w.out.connect(an); await new Promise(r => setTimeout(r, 900)); const q = new Float32Array(32768); an.getFloatTimeDomainData(q); w.out.disconnect(an); return Math.sqrt(q.reduce((a, x) => a + x * x, 0) / q.length);`;
  ck("on a computer it waits to be opened", await E(`return !document.querySelector("dialog.pl").open`));
  await E(`AmbPlayer.open(); document.querySelector(".pl-big").click();`); await sleep(6000); const v1 = await E(LV);
  ck("the big button plays, and sound comes out", v1 > .001, v1);
  let s = await E(`return { ...AmbPlayer.state(), ps: navigator.mediaSession.playbackState, title: navigator.mediaSession.metadata.title, acts: Object.keys(__ms) }`);
  ck("lock-screen: playing, named, buttons given", s.ps === "playing" && s.silent && s.title === s.name && ["play", "pause", "nexttrack", "previoustrack"].every(x => s.acts.includes(x)), s);
  const before = await E(`return w.P.inst + w.P.key`); await E(`__ms.nexttrack()`); await sleep(6800);
  s = await E(`return { now: w.P.inst + w.P.key, want: (p => p.inst + p.key)(w.factorySettings(w.presetList.find(p => p.name === "Rain room"))), title: navigator.mediaSession.metadata.title, noise: w.P.noise }`);
  ck("lock-screen next: the next sound, glided to", s.now === s.want && s.now !== before && s.title === "Rain room" && Math.abs(s.noise - 1) < .01, s);
  await E(`__ms.pause()`); await sleep(1600); s = await E(`return { run: w.running, ps: navigator.mediaSession.playbackState }`); ck("lock-screen pause stops it", !s.run && s.ps === "paused", s);
  await E(`__ms.play()`); await sleep(3000); ck("lock-screen play starts it again", await E(`return w.isPlaying()`));
  // the timer, with a clock moved by hand
  await E(`window.T = Date.now(); AmbPlayer.clock = () => T; AmbPlayer.setTimer(30); AmbPlayer.tick();`); const full = await E(LV);
  s = await E(`return { pos: __pos, left: document.querySelector(".pl-left").textContent }`); ck("30 minutes: shown, and given to the lock screen", s.pos.duration === 1800 && /30:00/.test(s.left), s);
  await E(`T += 24 * 60000; AmbPlayer.tick(); AmbPlayer.tick()`); await sleep(1500); const g24 = await E(`return w.out.gain.value`);
  await E(`T += 3.5 * 60000; AmbPlayer.tick()`); await sleep(4500); const g27 = await E(`return w.out.gain.value`), low = await E(LV);
  ck("full until the last 5 minutes, then fading", g24 > .97 && g27 < .35 && g27 > .15 && low < full * .6, { g24, g27, full, low });
  await E(`T += 3 * 60000; AmbPlayer.tick()`); await sleep(300); ck("stops when the time is up", await E(`return !w.running && AmbPlayer.state().left === 0`));
  // the sound held back by the phone
  await E(`AmbPlayer.clock = () => Date.now(); document.querySelector(".pl-big").click()`); await sleep(1500); await E(`await w.out.context.suspend(); AmbPlayer.tick()`);
  s = await E(`return document.querySelector(".pl-left").textContent`); await E(`document.querySelector(".pl-big").click(); await new Promise(r => setTimeout(r, 500))`); ck("held back by the phone: it says so, and play goes on", /paused the sound/.test(s) && await E(`return w.out.context.state === "running" && w.isPlaying()`), s);
  // your own settings are the first choice and are not lost
  await E(`AmbPlayer.close(); w.hardStop(); w.c.drone.set(.333); AmbPlayer.open();`); s = await E(`const n = AmbPlayer.state().name; AmbPlayer.choose(2); const mid = w.P.drone; AmbPlayer.choose(0); return { n, mid, back: w.P.drone }`);
  ck("your own settings stay as the first choice", s.n === "As you set it" && s.back === .333 && s.mid !== .333, s);
  await E(`AmbPlayer.close(); w.preset(w.presetList[0]); AmbPlayer.open(); if (!w.isPlaying()) w.start(); AmbPlayer.setTimer(60);`); await sleep(9000); await shot("shot.png");
  for (const [W, H, n] of [[390, 844, "Shoreline"], [320, 568, "Night"], [844, 390, "Rain room"]]) { await b.resize(W, H); await sleep(400); const o = await E(`const d = document.querySelector("dialog.pl"), r = x => d.querySelector(x).getBoundingClientRect(); return { side: d.scrollWidth - d.clientWidth, down: d.scrollHeight - d.clientHeight, btn: r(".pl-big").height, chips: r(".pl-time").bottom }`); ck(`fits ${W} x ${H}`, o.side <= 0 && (H < 600 || o.down <= 0), o); }
  await b.resize(1300, 950); await E(`AmbPlayer.close(); await new Promise(r => setTimeout(r, 300)); localStorage.removeItem("amb-player");`); ck("closing gives the whole app back", await E(`return document.querySelector("main").getBoundingClientRect().height > 500`));
};
