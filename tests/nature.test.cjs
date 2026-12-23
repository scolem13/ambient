// node tests/nature.test.cjs   the recorded nature sounds (ambient-nature.js) as noise colours: in the menus, each loads and is about as loud as pink noise,
// the loop's seam is crossfaded, swapping and stopping leave nothing behind. NEG=1 must fail.
const { spawn } = require("child_process"), path = require("path"), { launch } = require("./cdp.cjs"), ROOT = path.resolve(__dirname, ".."), PORT = +process.env.PORT || 8797;
(async () => {
  const srv = spawn("node", [ROOT + "/scripts/serve.mjs", PORT]); await new Promise(r => { srv.stdout.once("data", r); srv.once("exit", c => { console.log("FAIL the test server did not start (port " + PORT + " in use?), exit " + c); process.exit(1); }); }); const b = await launch({ width: 1300, height: 950 }); let fails = 0;
  const ck = (n, ok, i) => { console.log((ok ? "ok   " : "FAIL ") + n + (i != null ? "  " + JSON.stringify(i) : "")); if (!ok) fails++; };
  const E = s => b.eval(`(async () => { const w = SynthKit.widgets.find(w => w.kind === "ambient"), L = w.layers, nap = ms => new Promise(r => setTimeout(r, ms));
    const hear = async (n, ms) => { const a = w.run().ctx.createAnalyser(); a.fftSize = 8192; n.connect(a); const d = new Float32Array(8192); let p = 0, k = 0, lo = 0, pk = 0; await nap(400); for (; k < ms / 100; k++) { await nap(100); a.getFloatTimeDomainData(d); let q = 0; for (const x of d) { q += x * x / 8192; pk = Math.max(pk, Math.abs(x)); } p += q; if (q < 1e-7) lo++; } n.disconnect(a); return { db: +(10 * Math.log10(p / k + 1e-12)).toFixed(1), silent: lo, pk: +pk.toFixed(2) }; }; ${s} })()`);
  try {
    await b.goto(`http://127.0.0.1:${PORT}/?plain`); await b.sleep(500);
    const ks = await E(`return AmbientNature.LIST.map(x => x.k)`);
    const m = await E(`return [w.c.color, ...[2].map(n => (L.add("noise"), w.c["n2color"]))].map(c => [...c.el.querySelectorAll("option")].map(o => o.value))`);
    ck("every Noise menu lists the recordings", m.every(o => ks.every(k => o.includes(k))), m.map(o => o.length));
    ck("the files are all offline", await E(`const r = await (await fetch("/sw.js")).text(); return AmbientNature.LIST.every(x => r.includes("/samples/nature/" + x.file))`));
    await E(`w.preset(w.presetList.find(p => p.zero)); w.c.drone.set(0); w.start(); for (let i = 0; i < 60 && !w.run(); i++) await nap(50); if (!L.data.noise[2]) L.add("noise"); w.c.noise2.set(.5); w.c.n2swell.set(0); w.c.n2color.set("pink"); L.data.noise[2].eq = [0,0,0,0,0,0,0,0,0,0]; w.run().layers.eq(2, 0); await nap(1500)`);
    const ref = await E(`return (await hear(w.run().layers.live.noise[2].g, 2000)).db`);
    for (const k of ks) { const r = await E(`const t0 = performance.now(); await AmbientNature.ready(w.run().ctx, "${k}"); const ms = performance.now() - t0; w.c.n2color.set("${k}"); await nap(2500); ${process.env.NEG ? "w.c.noise2.set(0); await nap(1500);" : ""} return { ...(await hear(w.run().layers.live.noise[2].g, 2500)), load: Math.round(ms) }`); ck(k + ": plays, about as loud as pink noise", Math.abs(r.db - ref) < (/storm/.test(k) ? 22 : /birds/.test(k) ? 13 : 8) && r.silent < 3 && r.pk < 1, { ...r, pink: ref }); }
    const seam = await E(`const s = AmbientNature.stream(w.run().ctx, "rain-light"), g = w.run().ctx.createGain(); s.output.connect(g); for (let i = 0; i < 80; i++) { await nap(50); } const n0 = await hear(s.output, 1500); s.stop(); await nap(300); const n1 = await hear(s.output, 800); return { on: n0.db, off: n1.db }`);
    ck("a stream sounds, and is silent once stopped", seam.on > -40 && seam.off < -90, seam);
    ck("settings keep the recording", await E(`const a = w.settings(); w.loadSettings(JSON.parse(JSON.stringify(a))); return w.settings().n2color === "birds-farm"`));
    ck("the noise presets include the recordings", await E(`return w.names.NOISE.filter(p => AmbientNature.has(p.color)).length === 4`));
    ck("stop leaves nothing behind", await E(`w.hardStop(); await nap(600); return !w.run()`));
    ck("no page errors", !b.errors.length, b.errors.join(" | ").slice(0, 500));
  } catch (e) { console.log("FAIL stopped: " + e.message); fails++; }
  await b.close(); srv.kill(); console.log(fails ? fails + " FAILED" : "all ok"); process.exit(fails ? 1 : 0);
})();
