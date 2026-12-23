// shared: the way in, out, hiding, calm, hidden page, frame time, phone
module.exports = async ({ b, E, ck, sleep, shot }, id, o = {}) => {
  const S = "const s = AmbStage.stages.find(x => x.o.id === " + JSON.stringify(id) + "); ";
  ck("the button opens it", await E(S + `const g = document.querySelectorAll(".vz-go"); g[0].click(); await new Promise(r => setTimeout(r, 600)); return s.open && !s.box.hidden && s.box.clientWidth === innerWidth;`));
  await E("scrollTo(0,0)");
  return { S,
    async shell() {
      const key = async (k, c) => { await b.send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code: k, windowsVirtualKeyCode: c }); await b.send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: k, windowsVirtualKeyCode: c }); };
      await sleep(5500); ck("left alone, the buttons go", await E(S + `return s.box.classList.contains("vz-alone") && getComputedStyle(s.ui).visibility === "hidden"`));
      await b.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 300, y: 300 }); await b.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 320, y: 310 }); await sleep(200); ck("moving the mouse brings them back", await E(S + `return getComputedStyle(s.ui).visibility === "visible"`));
      await key("Tab", 9); ck("Tab stays inside the picture", await E(S + `return s.box.contains(document.activeElement) && document.activeElement !== s.box`));
      const f = await E(S + `s.frames = 0; s.worst = 0; const t = performance.now(); await new Promise(r => setTimeout(r, 4000)); return { ms: +s.ms.toFixed(2), worst: +s.worst.toFixed(1), fps: +(s.frames / (performance.now() - t) * 1000).toFixed(1), aims: s.o.fps }`); ck("script time per picture under 8 ms", f.ms < 8, f);
      await E(S + `s.calm = true`); const c = await E(S + `s.frames = 0; await new Promise(r => setTimeout(r, 2000)); return s.frames`); ck("less movement: at most 5 pictures a second", c <= 10 && c > 2, c); await E(S + `s.calm = false`);
      const h = await E(S + `Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); await new Promise(r => setTimeout(r, 200)); s.frames = 0; await new Promise(r => setTimeout(r, 800)); const n = s.frames; delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); await new Promise(r => setTimeout(r, 700)); return [n, s.frames]`); ck("hidden: draws nothing, then goes on", h[0] === 0 && h[1] > 0, h);
      await key("Escape", 27); await sleep(300); const x = await E(S + `s.frames = 0; await new Promise(r => setTimeout(r, 500)); return [s.open, s.box.hidden, s.frames, w.isPlaying(), document.documentElement.classList.contains("vz-on")]`); ck("Escape closes it, drawing stops, music goes on", !x[0] && x[1] && !x[2] && x[3] && !x[4], x);
      await E(S + `document.querySelector(".vz-go").click(); await new Promise(r => setTimeout(r, 300)); s.box.querySelector(".vz-x").click();`); ck("so does the Close button", await E(S + "return !s.open"));
      await E(`localStorage.setItem("amb-watch-auto", ${JSON.stringify(id)})`);   // the phone picture that follows then opens by itself with Play (the app's own button for this: Open with Play)
    } };
};
