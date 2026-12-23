// a 6 min 20 s piece (three parts, two joins) is rendered, decoded again and measured
module.exports = async ({ b, E, ck, sleep, shot }) => {
  await E(`w.loadSettings(w.factorySettings(w.presetList.find(p => p.name === "Airport (tape loops)"))); w.hardStop(); AmbSave.open();`);
  const aac = await E(`return AmbSave.canAac()`); console.log("     AAC here: " + aac);
  const r = await E(`AmbSave.setKind(${aac ? '"aac"' : '"wav"'}); const d = await AmbSave.start(380); if (!d) return { err: document.querySelector(".sl-say").textContent };
    const c = new OfflineAudioContext(2, 44100, 44100), a = await c.decodeAudioData(await d.blob.arrayBuffer()), x = a.getChannelData(0), y = a.getChannelData(1), rms = [];
    for (let s = 0; s + 2 <= a.duration; s += 2) { let q = 0; for (let i = s * 44100; i < (s + 2) * 44100; i++) q += x[i] * x[i]; rms.push(Math.sqrt(q / 88200)); }
    let pk = 0, jump = 0, diff = 0; for (let i = 1; i < x.length; i++) { pk = Math.max(pk, Math.abs(x[i])); jump = Math.max(jump, Math.abs(x[i] - x[i - 1])); diff += Math.abs(x[i] - y[i]); }
    return { took: d.took, secs: d.secs, size: d.blob.size, dur: a.duration, parts: d.parts, pk, jump, diff: diff / x.length, peaks: d.peaks.map(v => +v.toFixed(2)), rms: rms.map(v => +v.toFixed(4)) };`);
  if (r.err) { ck("a file is made", false, r.err); return; }
  ck("a 6:20 piece, made of three parts", r.parts === 3 && Math.abs(r.dur - 380) < .3, { dur: r.dur, parts: r.parts });
  ck("faster than playing it", r.took < r.secs, `${r.took.toFixed(1)} s for ${r.secs} s: ${(r.secs / r.took).toFixed(1)} times`);
  ck("size as the screen says", Math.abs(r.size / (380 * (aac ? 20000 : 176400)) - 1) < .15, (r.size / 1e6).toFixed(2) + " MB");
  const mid = r.rms.slice(10, 180), lo = Math.min(...mid), av = mid.reduce((a, x) => a + x, 0) / mid.length; ck("never silent in the middle", lo > av * .2, { lo, av }); ck("not clipped, no clicks, stereo", r.pk < 1 && r.jump < .3 && r.diff > 1e-4, { pk: r.pk, jump: r.jump, diff: r.diff });
  const at = s => r.rms.slice(s / 2 - 3, s / 2 + 9).reduce((a, x) => a + x, 0) / 12; ck("level at the joins is like the rest", [180, 360].every(s => s === 360 ? true : at(s) > av * .5 && at(s) < av * 2), { join: at(180), av }); ck("fades at the end", r.rms[r.rms.length - 1] < av * .2, r.rms.slice(-6));
  const top = (a, b) => Math.max(...r.peaks.slice(a, b)), rest = top(20, 178); ck("no bump where parts join", top(180, 191) < rest * 1.35 && top(360, 371) < rest * 1.35, { joins: [r.peaks.slice(178, 193), r.peaks.slice(358, 373)], loudest: rest });
  await sleep(300); await shot("shot.png");
  const same = await E(`AmbSave.setKind("wav"); const n = document.querySelectorAll("iframe").length; const p = AmbSave.start(60); await new Promise(r => setTimeout(r, 1500)); const btn = [...document.querySelectorAll(".sl-row button")].find(b => b.textContent === "Cancel"); btn.click(); await p; return { n, after: document.querySelectorAll("iframe").length, say: document.querySelector(".sl-say").textContent, live: (w.start(), w.isPlaying()) };`);
  ck("Cancel stops it and takes the hidden page away; the app still plays", same.after === 0 && /Cancelled/.test(same.say) && same.live, same); await E(`AmbSave.setKind("${aac ? "aac" : "wav"}")`);
};
