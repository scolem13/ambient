// Share: the settings as a link, with no server. Everything is in the part of the address after #, which browsers do not send to the site.
// Format: base64url( 2 bytes of check sum + deflate-raw( "name of the nearest built-in preset \n title \n change \n change ..." ) ). A change is key=number, key~text, or -key (not there).
// Only what differs from the nearest built-in preset is written, by name, so a later version of the app can still read it: keys it does not know are left out.
// Not in it: the Stop and Transition choices, the put-away Energy knob, saved presets, the cell board, the program.
(function () {
  "use strict";
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  function boot() {
    var w = SynthKit.widgets.find(function (x) { return x.kind === "ambient"; }), NOT = /^(stopMode|stopT|trans|lv|energy)$|^en:/, MAXCODE = 12000, MAXTEXT = 100000;
    var el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, btn = function (box, t, f, c) { var b = el("button", c || "sh-b", t); b.type = "button"; b.onclick = f; box.appendChild(b); return b; };

    // ---- settings <-> code
    function fix(x) { return typeof x === "number" ? +x.toPrecision(6) : x; }
    function same(a, b) { return typeof a === typeof b && (typeof a === "number" ? Math.abs(a - b) <= 1e-5 * Math.max(1e-3, Math.abs(a)) : a === b); }
    function changes(v, base) { var o = []; Object.keys(v).forEach(function (k) { if (NOT.test(k) || same(v[k], base[k])) return; o.push(typeof v[k] === "number" ? k + "=" + fix(v[k]) : k + "~" + String(v[k]).replace(/\\/g, "\\\\").replace(/\n/g, "\\n")); }); Object.keys(base).forEach(function (k) { if (!NOT.test(k) && !(k in v)) o.push("-" + k); }); return o; }
    function sum(b) { var a = 1, c = 0; for (var i = 0; i < b.length; i++) { a = (a + b[i]) % 251; c = (c + a) % 251; } return [a, c]; }
    async function pipe(bytes, S, max) { var r = new Blob([bytes]).stream().pipeThrough(S).getReader(), out = [], n = 0; for (;;) { var x = await r.read(); if (x.done) break; n += x.value.length; if (n > max) { r.cancel(); throw new Error("too long"); } out.push(x.value); } return new Uint8Array(await new Blob(out).arrayBuffer()); }
    async function encode(v, title) {
      var best = null; w.presetList.forEach(function (p) { var c = changes(v, w.factorySettings(p)); if (!best || c.join("\n").length < best.c.join("\n").length) best = { p: p, c: c }; });
      var b = new TextEncoder().encode([best.p.name, String(title || "").replace(/\s+/g, " ").trim().slice(0, 60)].concat(best.c).join("\n")), z = await pipe(b, new CompressionStream("deflate-raw"), 1e6), all = new Uint8Array(z.length + 2); all.set(sum(b)); all.set(z, 2);
      var s = ""; all.forEach(function (x) { s += String.fromCharCode(x); }); return { code: btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), base: best.p.name, changes: best.c.length };
    }
    // anything at all -> { title, base, v } or an error a person can read. What is in it is checked again by the app's own loadSettings
    async function decode(text) {
      var m = /sound=([\w-]+)/.exec(text) || /^\s*([\w-]{8,})\s*$/.exec(text), bad = new Error("This is not a whole sound link. Copy all of it, from https to the end, and try again."); if (!m || m[1].length > MAXCODE) throw bad;
      var t; try { var s = atob(m[1].replace(/-/g, "+").replace(/_/g, "/")), b = Uint8Array.from(s, function (c) { return c.charCodeAt(0); }), u = await pipe(b.slice(2), new DecompressionStream("deflate-raw"), MAXTEXT), q = sum(u); if (q[0] !== b[0] || q[1] !== b[1]) throw 0; t = new TextDecoder().decode(u).split("\n"); } catch (e) { throw bad; }
      var p = w.presetList.filter(function (x) { return x.name === t[0]; })[0]; if (!p) throw new Error("This sound starts from a preset this version of the app does not have. Update the app and try again.");
      var v = w.factorySettings(p); t.slice(2).forEach(function (l) { var d; if (l[0] === "-") delete v[l.slice(1)]; else if ((d = /^([\w:>]+)=(-?[\d.]+(?:e-?\d+)?)$/.exec(l))) { if (!NOT.test(d[1]) && isFinite(+d[2])) v[d[1]] = inside(d[1], +d[2]); } else if ((d = /^([\w:>]+)~(.*)$/.exec(l)) && !NOT.test(d[1])) v[d[1]] = d[2].replace(/\\(n|\\)/g, function (_, c) { return c === "n" ? "\n" : "\\"; }); });
      return { title: (t[1] || "").slice(0, 60), base: p.name, v: v };
    }
    function inside(k, x) { var q = w.modTargets.filter(function (t) { return t.k === k; })[0], c = w.c[k]; return q && q.lo != null ? Math.max(q.lo, Math.min(q.hi, x)) : x; }
    function link(code) { return location.origin + location.pathname + "#sound=" + code; }

    // ---- the settings in words
    var NUM = ["No loops", "One loop", "Two loops", "Three loops", "Four loops", "Five loops", "Six loops", "Seven loops", "Eight loops", "Nine loops"], INST = { piano: "piano", rhodes: "electric piano", flute: "flute", cbell: "church bells", kbell: "Korean temple bells", jbell: "Japanese temple bells", sbowl: "singing bowls", mybell: "a bell of my own", hammond: "organ", softly: "soft swells", glass: "bowed glass", woodbar: "wooden bars", metalbar: "metal bars", mbar: "metal bars", wbar: "wooden bars", chime: "chime tubes", bell: "synth bell" }, MODE = { major: "major", lydian: "Lydian", pent: "major pentatonic", dorian: "Dorian", aeolian: "minor", minpent: "minor pentatonic", quartal: "fourths" };
    function pick(x, a) { for (var i = 0; i < a.length; i++) if (x < a[i][0]) return a[i][1]; return a[a.length - 1][1]; }
    function say(v) {
      var ky = w.names.KEYS.filter(function (k) { return k[0] === String(v.key); })[0], dr = pick(v.drone, [[.003, ""], [.06, "a faint drone"], [.2, "a steady drone"], [.5, "a strong drone"], [9, "a huge drone"]]), nz = pick(v.noise, [[.02, ""], [.2, "soft " + v.color + " noise"], [9, v.color + " noise"]]), ch = v.chimes > .02 ? "wind chimes" : "", under = [dr, nz, ch].filter(Boolean);
      return (NUM[v.loops] || "Loops") + " on " + (INST[v.inst] || "their own sounds") + " in " + (ky ? ky[1] : "") + " " + (MODE[v.mode] || "") + (under.length ? ", with " + (under.length > 1 ? under.slice(0, -1).join(", ") + " and " + under[under.length - 1] : under[0]) : "") + ", in " + (v.verb < .1 ? "a dry room" : pick(v.decay, [[2.6, "a room"], [4.6, "a hall"], [7.6, "a cathedral"], [99, "a canyon"]])) + ".";
    }

    // ---- the screen: send, or receive
    var d = el("dialog", "sh"), top = el("div", "sh-top"), h = el("h2"), card = el("div", "sh-card"), words = el("p", "sh-words"), nameL = el("label", "sh-name"), name = el("input"), out = el("div", "sh-out"), url = el("input"), row = el("div", "sh-row"), msg = el("p", "sh-msg"), recv = el("div", "sh-recv"), pl = el("label", "", "Were you sent one? Paste the link"), pi = el("input"), rowP = el("div", "sh-row");
    h.id = "sh-t"; d.setAttribute("aria-labelledby", "sh-t"); msg.setAttribute("role", "status"); top.appendChild(h); btn(top, "Close", function () { d.close(); }, "sh-b sh-x"); name.maxLength = 60; name.placeholder = "Give it a name (not needed)"; name.setAttribute("aria-label", "Name of this sound"); name.autocomplete = "off"; nameL.appendChild(name); url.readOnly = true; url.setAttribute("aria-label", "The link"); url.onfocus = function () { url.select(); }; out.appendChild(url);
    var title = el("h3"); [nameL, title, words].forEach(function (x) { card.appendChild(x); }); pi.autocomplete = "off"; pi.spellcheck = false; pi.placeholder = "https://…#sound=…"; pl.appendChild(pi); recv.appendChild(pl); recv.appendChild(rowP); [top, card, out, row, msg, recv].forEach(function (x) { d.appendChild(x); }); document.body.appendChild(d);
    var cur = null, got = null, before = null, stamp = 0;
    var copyB = btn(row, "Copy the link", function () { (navigator.clipboard ? navigator.clipboard.writeText(url.value) : Promise.reject()).then(function () { msg.textContent = "Copied. Paste it into a message."; }, function () { url.focus(); url.select(); msg.textContent = "Press Ctrl or ⌘ and C to copy it."; }); }, "sh-b sh-go"),
      shareB = btn(row, "Send…", function () { navigator.share({ title: name.value || "A sound", text: name.value || say(w.settings()), url: url.value }).catch(function () {}); }), playB = btn(row, "Play it", accept, "sh-b sh-go"), noB = btn(row, "No thanks", function () { got = null; d.close(); }), backB = btn(row, "Go back to what I had", function () { var b = before; before = null; move(b); got = null; mode("send"); msg.textContent = "Your own sound is back."; }), keepB = btn(row, "Keep it in Mine", function () { var n = got.title || "From a link"; var k = 2, all = w.myPresets.list().map(function (p) { return p.name; }), m = n; while (all.indexOf(m) >= 0) m = n + " (" + k++ + ")"; w.myPresets.put(m, w.settings()); msg.textContent = "Saved in Mine as “" + m + "”."; keepB.disabled = true; });
    btn(rowP, "Open it", function () { take(pi.value); });
    shareB.hidden = !navigator.share;
    function move(v) { if (w.isPlaying()) w.morph(v, 3); else w.loadSettings(v); }
    function mode(m) { d.dataset.m = m; h.textContent = { send: "Share this sound", got: "A sound for you", on: "Now playing" }[m]; nameL.hidden = out.hidden = copyB.hidden = recv.hidden = m !== "send"; shareB.hidden = m !== "send" || !navigator.share; playB.hidden = noB.hidden = m !== "got"; backB.hidden = keepB.hidden = m !== "on"; title.hidden = m === "send"; msg.textContent = ""; if (m === "send") { refresh(); } else { title.textContent = got.title || "Untitled"; words.textContent = say(got.v); keepB.disabled = false; } }
    async function refresh() { var my = ++stamp, v = w.settings(); words.textContent = say(v); var r = await encode(v, name.value); if (my !== stamp) return; cur = r; url.value = link(r.code); d.dataset.n = url.value.length; if (!/^(Copied|Your own|Press|This)/.test(msg.textContent)) msg.textContent = (r.changes ? r.changes + (r.changes === 1 ? " change" : " changes") + " to the preset “" + r.base + "”" : "The preset “" + r.base + "” as it is") + ", in " + url.value.length + " characters. The settings are in the link itself; nothing is put on a server."; }
    name.oninput = function () { msg.textContent = ""; refresh(); }; pi.onkeydown = function (e) { if (e.key === "Enter") take(pi.value); };
    async function take(text) { try { got = await decode(text); } catch (e) { if (!d.open) open(); msg.textContent = e.message; return false; } pi.value = ""; if (!d.open) d.showModal(); mode("got"); playB.focus(); return true; }
    function accept() { before = w.settings(); move(got.v); if (!w.isPlaying()) { if (w.running) w.hardStop(); w.start(); } mode("on"); backB.focus(); }
    function open() { if (!d.open) d.showModal(); mode("send"); try { sessionStorage.setItem("amb-share-open", "1"); } catch (e) {} }
    d.addEventListener("close", function () { if (d.open) return; try { sessionStorage.removeItem("amb-share-open"); } catch (e) {} });
    function arrive() { if (!/^#sound=/.test(location.hash)) return false; var t = location.hash; history.replaceState(null, "", location.pathname + location.search); take(t); return true; }
    addEventListener("hashchange", arrive);
    var op = SynthKit.kit.button(w.tools, "Share", open, "btn-outline-secondary"); w.tools.insertBefore(op, w.playBtn);
    window.AmbShare = { encode: encode, decode: decode, link: link, open: open, take: take, accept: accept, say: say, url: function () { return url.value; }, not: NOT, same: same };

    var st = el("style"); st.textContent = "dialog.sh{border:0;margin:auto;padding:1.4rem 1.5rem 1.6rem;width:min(38rem,100vw);max-width:none;max-height:100dvh;border-radius:10px;background:#f7f4ef;color:#1e1c18;box-shadow:0 12px 50px rgba(0,0,0,.4);font:16px/1.5 system-ui,-apple-system,sans-serif;flex-direction:column;gap:1rem}dialog.sh[open]{display:flex}dialog.sh::backdrop{background:rgba(20,18,14,.55)}.sh [hidden]{display:none!important}.sh p{margin:0}.sh-top{display:flex;align-items:center;justify-content:space-between}.sh h2{margin:0;font-size:1.5rem}" +
      ".sh button,.sh input{font:inherit;color:inherit}.sh input{width:100%;min-height:46px;padding:.3rem .7rem;border:1px solid #9a8d7e;border-radius:6px;background:#fff}.sh-b{min-height:46px;padding:.4rem 1rem;border:1px solid #8c8072;border-radius:6px;background:transparent;cursor:pointer}.sh-b:disabled{opacity:.5}.sh-x{border:0;text-decoration:underline;padding:0 .2rem}.sh .sh-go{background:#0f5f55;border-color:#0f5f55;color:#fff;font-weight:600}.sh :focus-visible{outline:3px solid #0f5f55;outline-offset:2px}" +
      ".sh-card{background:#a9cbb0;color:#10231a;border-radius:8px;padding:1.3rem 1.3rem 1.5rem;display:flex;flex-direction:column;gap:.9rem}.sh-card input{background:transparent;border:0;border-bottom:2px solid #10231a;border-radius:0;padding:0;font-weight:700;font-size:1.15rem}.sh-card input::placeholder{color:#34523f;opacity:1;font-weight:400}.sh h3{margin:0;font-size:1.7rem;line-height:1.15;overflow-wrap:anywhere}.sh-words{font-family:'Roboto Flex',sans-serif;font-weight:330;font-size:clamp(1.3rem,4.6vw,1.75rem);line-height:1.35;text-wrap:pretty}" +
      ".sh-out input{font-family:var(--font-mono);font-size:.85rem;text-overflow:ellipsis}.sh-row{display:flex;flex-wrap:wrap;gap:.6rem}.sh-row .sh-b{flex:1 1 auto}.sh-msg{color:#5c5246;min-height:1.5em}.sh-recv{border-top:1px solid #d5cabb;padding-top:1rem;display:flex;gap:.6rem;align-items:flex-end}.sh-recv label{flex:1;font-weight:600}.sh-recv label input{font-weight:400;margin-top:.3rem}" +
      "@media(max-width:600px){dialog.sh{width:100vw;height:100dvh;border-radius:0;margin:0;padding:max(1rem,env(safe-area-inset-top)) 1.1rem max(1.2rem,env(safe-area-inset-bottom))}.sh-card{flex:0 1 auto}.sh-row .sh-b{min-height:54px}.sh-recv{margin-top:auto}}"; document.head.appendChild(st);
    if (!arrive()) try { if (sessionStorage.getItem("amb-share-open")) open(); } catch (e) {}
  }
})();
