// app.js: what this app adds round the generator. Loaded before everything else.
(function () {
  "use strict";
  // everything comes from this site, so it works with no internet
  window.getSoundfontUrl = function () { return Promise.resolve("/sf/"); };
  window.BAND_SOUND_FALLBACKS = [];
  window.AMB_LOCAL_FONTS = true;

  // a recorded take has no DAW beside it here: save what was heard as a WAV (mono, half the device's sample rate, as ambient-kit.js records it)
  function wav(data, rate) {
    var n = data.length, b = new DataView(new ArrayBuffer(44 + n * 2)), s = function (o, t) { for (var i = 0; i < t.length; i++) b.setUint8(o + i, t.charCodeAt(i)); };
    s(0, "RIFF"); b.setUint32(4, 36 + n * 2, true); s(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, "data"); b.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 32767, true);
    return new Blob([b], { type: "audio/wav" });
  }
  window.AmbientTakeExport = { label: "Save take (WAV)", hint: "Save it as a WAV.", wav: wav, save: function (w, say) {
    var r = w.takeProject(); if (!r || !r.stems.length || !r.stems[0].data.length) { say("Nothing was recorded."); return; }
    var u = URL.createObjectURL(wav(r.stems[0].data, Math.round(r.stems[0].rate))), a = document.createElement("a");
    a.href = u; a.download = "ambient-" + new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-") + ".wav"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000); say("Saved " + a.download + ".");
  } };

  // ask the browser not to clear saved presets (it may say no)
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});

  function state(t) { var s = document.getElementById("app-state"); if (s) s.textContent = t; }
  function offer(reg) {
    if (document.getElementById("app-note")) return;
    var n = document.createElement("div"), b = document.createElement("button"), x = document.createElement("button");
    n.id = "app-note"; n.setAttribute("role", "status"); n.textContent = "A new version is ready. ";
    b.className = x.className = "btn"; b.textContent = "Reload"; x.textContent = "Later"; n.appendChild(b); n.appendChild(x); document.body.appendChild(n);
    b.onclick = function () { navigator.serviceWorker.addEventListener("controllerchange", function () { location.reload(); }); if (reg.waiting) reg.waiting.postMessage("now"); };
    x.onclick = function () { n.remove(); };       // it is used the next time the app is opened from closed
  }
  window.addEventListener("load", function () {
    if (!("serviceWorker" in navigator)) { state("This browser cannot keep it for offline use."); return; }
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then(function (reg) {
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg);
      reg.addEventListener("updatefound", function () { var w = reg.installing; w.addEventListener("statechange", function () { if (w.state === "installed" && navigator.serviceWorker.controller) offer(reg); }); });
      return navigator.serviceWorker.ready;
    }).then(function () { state("Ready to use offline."); }).catch(function (e) { state("Not available offline: " + e.message); });
  });
})();
