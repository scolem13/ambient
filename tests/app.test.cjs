// node tests/app.test.cjs   the app itself: installs, works with the server gone, takes, phone tabs, updates. (NEG=1 must fail: no service worker.)
const { spawn } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os"), { launch } = require("./cdp.cjs");
const ROOT = path.resolve(__dirname, ".."), PORT = +process.env.PORT || 8795, U = `http://127.0.0.1:${PORT}/`, COPY = fs.mkdtempSync(path.join(os.tmpdir(), "amb-app-"));
for (const d of ["site", "scripts"]) fs.cpSync(path.join(ROOT, d), path.join(COPY, d), { recursive: true });       // the update test changes a file
const serve = () => new Promise((res, rej) => { const p = spawn("node", [COPY + "/scripts/serve.mjs", PORT]); p.stdout.once("data", () => res(p)); p.once("exit", c => rej(new Error("server exit " + c))); });
const W = `SynthKit.widgets.find(w => w.kind === "ambient")`, RMS = `(w => { const a = w.view.an, d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length); })(${W})`;
(async () => {
  let srv = await serve(), fails = 0; const b = await launch({ width: 1300, height: 950 });
  const check = (n, ok, i) => { console.log((ok ? "ok   " : "FAIL ") + n + (i != null ? "  " + i : "")); if (!ok) fails++; };
  const until = async (x, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms; await b.sleep(150)) { try { if (await b.eval(x)) return true; } catch (e) {} } return false; };
  try {
    if (process.env.NEG) await b.send("Page.addScriptToEvaluateOnNewDocument", { source: "Object.defineProperty(ServiceWorkerContainer.prototype,'register',{value:()=>new Promise(()=>{})})" });
    await b.goto(U); check("kept for offline use", await until(`/Ready/.test(document.getElementById("app-state").textContent)`));
    const man = JSON.parse((await b.send("Page.getAppManifest")).data || "{}"), inst = (await b.send("Page.getInstallabilityErrors")).installabilityErrors;
    check("manifest read and installable", man.name === "Ambient Generator" && !inst.length, JSON.stringify(inst));
    await until(`!!navigator.serviceWorker.controller`, 5000); srv.kill(); await new Promise(r => srv.once("exit", r)); b.errors.length = 0; b.failed.length = 0;
    await b.goto(U).catch(() => {}); check("server gone: the page still opens", await until(`!!(window.SynthKit && ${W})`, 8000));
    for (const inst of ["piano", "rhodes", "flute"]) {   // loop notes alone, so the samples are what is heard
      await b.eval(`(w => { w.preset(w.presetList.find(p => p.name === "Zero (blank)")); w.c.inst.set("${inst}"); w.c.loopsLvl.set(1.2); w.c.loops.set(7); w.c.density.set(3); w.c.pace.set(6); w.P.loopLvl = w.P.loopLvl.map(() => 1); w.start(); })(${W})`);
      let m = 0; for (let k = 0; k < 50 && m < .004; k++) { await b.sleep(200); m = Math.max(m, await b.eval(RMS)); }
      check("offline: " + inst + " loops sound", m >= .004, m.toFixed(4)); await b.eval(`${W}.hardStop ? ${W}.hardStop() : ${W}.stop()`); await b.sleep(400);
    }
    await b.eval(`(w => { w.preset(w.presetList[1]); w.start(); w.recordTake(); })(${W})`); await b.sleep(3500); await b.eval(`${W}.take.finish()`); await b.sleep(500);
    check("a take saves as a WAV with sound in it", await b.eval(`(async () => { let got; const o = URL.createObjectURL; URL.createObjectURL = x => { if (x.type === "audio/wav") got = x; return o(x); };
      [...document.querySelectorAll(".amb-take button")].find(x => /WAV/.test(x.textContent)).click(); URL.createObjectURL = o; const c = new OfflineAudioContext(1, 1, 44100), a = await c.decodeAudioData(await got.arrayBuffer()), d = a.getChannelData(0); return a.duration > 2 && d.some(x => Math.abs(x) > .01); })()`));
    await b.eval(`${W}.stop()`);
    const ext = await b.eval(`performance.getEntriesByType("resource").map(r => r.name).filter(n => !n.startsWith(location.origin) && !/^(blob|data):/.test(n)).join()`); check("nothing asked of any other site", !ext, ext);
    check("fonts are the app's own", await b.eval(`Promise.all(["Oswald","JetBrains Mono","Roboto Flex","Source Serif 4"].map(f => document.fonts.load("500 16px '" + f + "'"))).then(a => a.every(x => x.length))`));
    await b.resize(390, 844); await b.eval("localStorage.clear()"); await b.goto(U); await until(`!!document.querySelector(".amb-dock .nav-link")`);
    const t = await b.eval(`(() => { const l = [...document.querySelectorAll(".amb-dock .nav-link")].map(x => x.getBoundingClientRect().top); return { n: l.length, row: new Set(l.map(Math.round)).size === 1, side: document.documentElement.scrollWidth <= innerWidth }; })()`);
    check("phone: the tabs are one row, no sideways scroll", t.n === 12 && t.row && t.side, JSON.stringify(t)); if (process.env.SHOT) await b.shot(process.env.SHOT + "/phone.png");
    check("no page errors", !b.errors.length, b.errors.join(" | ").slice(0, 400));
    srv = await serve(); await b.resize(1300, 950); fs.appendFileSync(COPY + "/site/app.css", "\nbody{--updated:1}\n");
    await b.goto(U); check("a changed file is offered as a new version", await until(`!!document.getElementById("app-note")`)); if (process.env.SHOT) await b.shot(process.env.SHOT + "/wide.png");
    await b.eval(`document.querySelector("#app-note button").click()`); check("Reload brings it in", await until(`getComputedStyle(document.body).getPropertyValue("--updated").trim() === "1" && !document.getElementById("app-note")`));
  } catch (e) { console.log("FAIL stopped: " + e.message); fails++; }
  await b.close(); srv.kill(); fs.rmSync(COPY, { recursive: true, force: true }); console.log(fails ? fails + " FAILED" : "all ok"); process.exit(fails ? 1 : 0);
})();
