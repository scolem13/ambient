// node tests/score.test.cjs   the live score (ambient-score.js): bars on the made-up grid, ties, chords, both views, written as it sounds; NEG=1 must fail.
const { spawn } = require("child_process"), path = require("path"), { launch } = require("./cdp.cjs"), ROOT = path.resolve(__dirname, ".."), PORT = +process.env.PORT || 8788;
(async () => {
  const srv = spawn("node", [ROOT + "/scripts/serve.mjs", PORT]); await new Promise(r => { srv.stdout.once("data", r); srv.once("exit", c => { console.log("FAIL the test server did not start (port " + PORT + " in use?), exit " + c); process.exit(1); }); }); const b = await launch({ width: 1300, height: 950 }); let fails = 0;
  const ck = (n, ok, i) => { console.log((ok ? "ok   " : "FAIL ") + n + (i != null ? "  " + JSON.stringify(i) : "")); if (!ok) fails++; };
  const E = s => b.eval(`(async () => { const w = SynthKit.widgets.find(w => w.kind === "ambient"), S = AmbientScore, nap = ms => new Promise(r => setTimeout(r, ms)); ${s} })()`);
  try {
    await b.goto(`http://127.0.0.1:${PORT}/?plain`); await b.sleep(500);
    const u = await E(`return { p: [5, 7, 3].map(S.pieces), one: S.bar([{ m: 60, t: 0 }, { m: 64, t: 2.4 }, { m: 67, t: 2.9 }, { m: 72, t: 5 }], 0), empty: S.bar([], 0), late: S.bar([{ m: 62, t: 3.5 }], 0) }`);
    ck("pieces tie into written lengths", JSON.stringify(u.p) === "[[4,1],[6,1],[3]]", u.p);
    ck("a bar: notes at their eighth, held to the next, chords, rests before", u.one === "C2 [EG]3 c3" && u.empty === "z8" && u.late === "z3 D4-D", u);
    const t = await E(`w.preset(w.presetList[1]); w.score.view("timed"); w.start(); for (let i = 0; i < 60 && !w.run(); i++) await nap(50); await nap(${process.env.NEG ? 300 : 9000}); const a = w.score.abc(); return { a, n: w.score.events().length, svg: !!document.querySelector(".amb-score-out svg") }`);
    const bars = (t.a.match(/\|/g) || []).length, voices = (t.a.match(/^V:/gm) || []).length;
    ck("timed: notes arrive and are written in bars, one staff per sound, drawn", t.n > 3 && voices >= 2 && bars >= 4 && /V:loops/.test(t.a) && /V:drone/.test(t.a) && t.svg, { n: t.n, voices, bars, head: t.a.slice(0, 160) });
    const chk = await E(`const a = w.score.abc(), lines = a.split("\\n").filter(l => l && !/^[A-Z]:/.test(l)); return lines.map(l => l.split("|").filter(x => x.trim()).map(x => x.trim().split(/\\s+/).reduce((s, tok) => s + tok.replace(/-$/, "").split("-").reduce((q, p) => { const m = /(\\d+)$/.exec(p.replace(/\\]$/, "")) || /\\](\\d+)$/.exec(p); return q + (m ? +m[1] : 1); }, 0), 0)))`);
    ck("every bar adds up to eight eighths", chk.every(l => l.every(n => n === 8)), chk);
    const p = await E(`w.score.view("pitches"); await nap(600); const a = w.score.abc(); w.score.view("timed"); w.hardStop(); return a`);
    ck("pitches only: zero-length notes, no meter", /M:none/.test(p) && /[A-Ga-g][,']*0/.test(p), p.slice(0, 200));
    ck("no page errors", !b.errors.length, b.errors.join(" | ").slice(0, 400));
  } catch (e) { console.log("FAIL stopped: " + e.message); fails++; }
  await b.close(); srv.kill(); console.log(fails ? fails + " FAILED" : "all ok"); process.exit(fails ? 1 : 0);
})();
