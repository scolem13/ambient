// ambient-nature.js — recorded wind, rain, thunder and birdsong as noise "colours" (global AmbientNature).
// Every recording is CC0 (public domain) from freesound.org, checked on each sound's page 2026-12-22; the files are Freesound's
// 128 kbps previews, in /samples/nature/. Credit is not required by CC0 but is kept here and in the help.
//   AmbientNature.OPTS            [[value, label]] for the Noise menus: white / pink / brown and then the recordings
//   AmbientNature.has(k)          true for a recording's value
//   AmbientNature.ready(c, k)     a promise of the decoded file (tests wait on it)
//   AmbientNature.stream(c, k)    { output, stop } like SiteNoise.stream: loads the file once per context, then plays it from a
//                                 random point and loops it with 4 s crossfades, so the seam is not heard. Silent until loaded.
// Levels: each file is scaled at load so its RMS is RMS below, about as loud as the pink noise after its trim, unless that would put
// its peak over 2 (a bird call far louder than the rest; the mix limiter catches the rest). Thunder comes and goes, so a storm is quieter than that between claps and louder in them.
// thunder-238295.mp3 is re-encoded by ffmpeg (Chrome would not decode Freesound's file); the rest are as downloaded.
(function () {
  var RMS = .11, FADE = 4;
  var LIST = [
    { k: "rain-light", name: "Rain, light (recorded)", file: "rain-200273.mp3", by: "jmbphilmes", id: 200273 },
    { k: "rain-heavy", name: "Rain, heavy (recorded)", file: "rain-507902.mp3", by: "inuetc", id: 507902 },
    { k: "wind-leaves", name: "Wind in leaves (recorded)", file: "wind-457318.mp3", by: "Stek59", id: 457318 },
    { k: "wind-cold", name: "Wind, cold (recorded)", file: "wind-117136.mp3", by: "cobratronik", id: 117136 },
    { k: "storm", name: "Thunderstorm (recorded)", file: "thunder-238295.mp3", by: "regosss", id: 238295 },
    { k: "storm-far", name: "Thunderstorm 2 (recorded)", file: "thunder-19283.mp3", by: "Ionizing", id: 19283 },
    { k: "birds-shore", name: "Dawn chorus by the sea (recorded)", file: "birds-518673.mp3", by: "jackmichaelking", id: 518673 },
    { k: "birds-farm", name: "Farmland at dawn (recorded)", file: "birds-565321.mp3", by: "richwise", id: 565321 }
  ];
  var BY = {}; LIST.forEach(function (x) { BY[x.k] = x; });
  var cache = typeof WeakMap === "function" ? new WeakMap() : null;
  function load(c, k) {
    var m = cache.get(c); if (!m) cache.set(c, m = {});
    return m[k] || (m[k] = fetch("/samples/nature/" + BY[k].file).then(function (r) { return r.arrayBuffer(); }).then(function (a) { return c.decodeAudioData(a); }).then(function (b) {
      var s = 0, n = 0, pk = 0; for (var ch = 0; ch < b.numberOfChannels; ch++) { var d = b.getChannelData(ch); for (var i = 0; i < d.length; i += 7) { s += d[i] * d[i]; n++; pk = Math.max(pk, Math.abs(d[i])); } }
      return { b: b, g: Math.min(RMS / Math.max(1e-4, Math.sqrt(s / n)), 2 / Math.max(1e-4, pk)) }; }));
  }
  function stream(c, k) {
    var out = c.createGain(), dead = false, timer = null, live = [];
    load(c, k).then(function (L) {
      if (dead) return; var dur = L.b.duration;
      function one(first) {
        if (dead) return; var t = c.currentTime + .05, src = c.createBufferSource(), g = c.createGain(), off = Math.random() * Math.max(0, dur - 3 * FADE), len = Math.min(dur - off, dur);
        src.buffer = L.b; src.connect(g); g.connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(L.g, t + (first ? 1.5 : FADE));
        g.gain.setValueAtTime(L.g, t + len - FADE); g.gain.linearRampToValueAtTime(0, t + len); src.start(t, off); src.stop(t + len + .1);
        live.push(src); src.onended = function () { live.splice(live.indexOf(src), 1); g.disconnect(); };
        timer = setTimeout(function () { one(false); }, Math.max(1, len - FADE) * 1000);
      }
      one(true);
    }).catch(function (e) { console.warn("AmbientNature: could not load " + k, e); });
    return { output: out, stop: function () { dead = true; clearTimeout(timer); live.slice().forEach(function (s) { try { s.stop(); } catch (e) {} }); } };
  }
  window.AmbientNature = { LIST: LIST, RMS: RMS, has: function (k) { return !!BY[k]; }, ready: function (c, k) { return load(c, k); }, stream: stream,
    OPTS: [["white", "White"], ["pink", "Pink"], ["brown", "Brown"]].concat(LIST.map(function (x) { return [x.k, x.name]; })) };
})();
