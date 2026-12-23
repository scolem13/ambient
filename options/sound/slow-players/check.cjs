// levels of the three sounds, notes in the key and changing, the chooser's agreement with what sounds, off and every way of stopping
module.exports = async ({ E, ck, sleep, shot }) => {
  const M = require("../_add/measure.cjs")(E), btn = t => E(`[...w.host.querySelectorAll(".amb-add button")].find(b => b.textContent === ${JSON.stringify(t)}).click(); return 1`);
  await E(`w.c.plLen.set(6); w.c.plRest.set(1); return 1`); await sleep(9000);
  for (const k of ["choir", "glass", "string"]) { await E(`w.c.plKind.set("${k}"); w.c.plN.set(4); return 1`); await sleep(9000); const r = await M.rms(["Pla", "Loops", "lim"], 9); ck(k + ": near the other parts, no peaks", r.Pla.rms > -50 && r.Pla.rms < -28 && r.Pla.peak < -8, r); }
  await E(`w.c.plKind.set("choir"); w.c.plN.set(6); return 1`); await sleep(6000); const ld = await M.load(); ck("six choir players: the sound keeps time", ld.drift < .03, ld);
  await btn("One of each"); await sleep(6000); await shot("shot.png");
  const ns = await E(`const pcs = w.scalePcs().map(x => (x + w.loopRoot()) % 12); return { n: w.players.notes.length, out: w.players.notes.filter(z => !pcs.includes(z.m % 12)).length, kinds: [...new Set(w.players.notes.map(z => z.kind))], pitches: [...new Set(w.players.notes.map(z => z.m))].length }`); ck("the notes are in the key, and they change", ns.n >= 12 && ns.out === 0 && ns.pitches > 4 && ns.kinds.length === 3, ns);
  const cl = await E(`const S = [{ on: 0, m: 60, kind: "choir" }, { on: 1, m: 60, kind: "choir" }, { on: 1, m: 65, kind: "choir" }]; let bad = 0, same = 0; for (let i = 0; i < 400; i++) { const m = w.players.choose(0, S); if (Math.abs(m - 60) % 12 === 1 || Math.abs(m - 65) % 12 === 1) bad++; if (m === 60) same++; } return [bad, same]`); ck("of 400 choices, few a semitone from a sounding note", cl[0] < 12 && cl[1] < 40, cl);
  await E(`w.c.plOn.set(0); return 1`); await sleep(5000); const off = await M.rms(["Pla"], 1.5); ck("Off is silent", off.Pla.rms < -90, off); await E(`w.c.plOn.set(1); return 1`); await sleep(1500);
  ck("Stop and ring: nothing new, then silence", await M.ring("Pla")); ck("Hard stop: silent, and it plays again", await M.hard("Pla"));
};
