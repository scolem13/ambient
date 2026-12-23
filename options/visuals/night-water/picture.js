// Night water. A village across a lake, nearly black. Each loop is one house: its window lights when its note really sounds (higher note, higher window)
// and goes out as slowly as the reverb. The noise moves the water, the drone is the last light behind the hills, the cell is the lamp on a boat.
(function start() {
  "use strict"; if (document.readyState === "loading") return document.addEventListener("DOMContentLoaded", start);   // the generator is made when the page has loaded
  function rnd(n) { var x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }
  AmbStage.add({ id: "night-water", title: "Night water", button: "Watch the night water", say: "Very dark and slow: a window across the lake lights for every note", fps: 20, dpr: 1.5, build: function (s) {
    var g, W, H, sh, sky, hill, back, dim = 1, air = 0, sea = 0, glow = 0, t = 0, unit;
    try { dim = +localStorage.getItem("amb-watch-dim") || 1; } catch (e) {}
    s.pick("Light", [[1, "Dim"], [.6, "Dimmer"], [.34, "Darkest"]], dim, function (v) { dim = +v; try { localStorage.setItem("amb-watch-dim", v); } catch (e) {} }); s.last();
    function ridge(x, k) { return (Math.sin(x * 2.1 + k * 2.4) * .5 + Math.sin(x * 4.7 + k) * .25 + Math.sin(x * 11.3 + k * 5) * .07 + Math.sin(x * 29 + k) * .02); }
    function hillY(u) { return sh - H * (.085 + .075 * Math.max(-.6, ridge(u * 3.1, 1.3))); }
    function house(i) { var a = [.5, .17, .79, .34, .9, .64, .08, .425, .72][i % 9]; return a + (rnd(i) - .5) * .03; }
    // sky and water without the drone, and with all of it. So dark a slope has only a few steps of colour; a grain of one step hides the edges between them
    function ground(lit) { var c = document.createElement("canvas"), hh = Math.ceil(H / 1.5), ww = Math.ceil(W / 1.5), x, I, d, k = 0; c.width = ww; c.height = hh; x = c.getContext("2d"); I = x.createImageData(ww, hh); d = I.data; var S = lit ? [[2, 3, 6], [8, 10, 18], [52, 33, 32]] : [[2, 3, 6], [4, 6, 11], [7, 9, 14]], F = lit ? [[32, 22, 23], [9, 8, 12], [1, 2, 4]] : [[5, 7, 11], [3, 4, 7], [1, 2, 4]];
      for (var y = 0; y < hh; y++) { var q = y * 1.5 / sh, A = S, e = q * q; if (q >= 1) { A = F; e = Math.min(1, (y * 1.5 - sh) / (H - sh)); e = 1 - (1 - e) * (1 - e); } var n = e < .5 ? 0 : 1, f = e * 2 - n, u = A[n], v = A[n + 1]; for (var i = 0; i < ww; i++) { var r = Math.random(); d[k++] = u[0] + (v[0] - u[0]) * f + r - .5; d[k++] = u[1] + (v[1] - u[1]) * f + r - .5; d[k++] = u[2] + (v[2] - u[2]) * f + r - .5; d[k++] = 255; } } x.putImageData(I, 0, 0); return c; }
    function paint() {
      back = [ground(false), ground(true)];
      hill = document.createElement("canvas"); hill.width = W; hill.height = Math.ceil(sh) + 2; var c = hill.getContext("2d"); [[.17, 4.1, "#080a0f"], [0, 0, "#040508"]].forEach(function (L, n) { c.fillStyle = L[2]; c.beginPath(); c.moveTo(0, sh + 2); for (var x = 0; x <= W; x += 3) c.lineTo(x, n ? hillY(x / W) : sh - H * (.2 + .08 * ridge(x / W * 2.4, L[1]))); c.lineTo(W, sh + 2); c.fill(); });
      c.fillStyle = "#030406"; for (var i = 0; i < 9; i++) { var p = spot(i, 60), z = unit * 2.3; c.fillRect(p[0] - z, sh - z * 2.2, z * 2, z * 2.2 + 1); c.beginPath(); c.moveTo(p[0] - z * 1.25, sh - z * 2.2); c.lineTo(p[0], sh - z * 3.3); c.lineTo(p[0] + z * 1.25, sh - z * 2.2); c.fill(); }
      c.fillStyle = "#040508"; for (i = 0; i < 46; i++) { var x0 = rnd(i + 50) * W, hh = unit * (1.2 + rnd(i + 90) * 2.6), b = hillY(x0 / W); c.beginPath(); c.moveTo(x0 - hh * .28, b + 3); c.lineTo(x0, b - hh); c.lineTo(x0 + hh * .28, b + 3); c.fill(); }
      sky = []; for (i = 0; i < 70; i++) sky.push([rnd(i + 200) * W, Math.pow(rnd(i + 300), 1.3) * sh * .72, .25 + .55 * rnd(i + 400), rnd(i + 500) * 60]);
    }
    // where a loop's note shows: the house across, the window up by pitch, over the water and up the slope
    function spot(i, m) { var q = Math.max(0, Math.min(1, (m - 45) / 45)); return [house(i) * W + (q - .5) * unit * 5, sh - unit * (1.1 + q * 8.5)]; }
    function lamp(x, y, a, r, col) { if (a < .004) return; var z = g.createRadialGradient(x, y, 0, x, y, r * 7); z.addColorStop(0, "rgba(" + col + "," + (.5 * a) + ")"); z.addColorStop(.25, "rgba(" + col + "," + (.12 * a) + ")"); z.addColorStop(1, "rgba(" + col + ",0)"); g.fillStyle = z; g.fillRect(x - r * 7, y - r * 7, r * 14, r * 14); g.fillStyle = "rgba(" + col + "," + Math.min(1, a * 1.1) + ")"; g.fillRect(x - r * .55, y - r * .7, r * 1.1, r * 1.4); }
    // its light on the water: short level strokes, broken up as the noise moves them, longer the brighter it is
    function path(x, y, a, col) { var n = 26, L = (H - sh) * (.22 + .6 * Math.min(1, a)), top = sh + 2 + (sh - y) * .12; for (var k = 0; k < n; k++) { var q = k / n, yy = top + L * Math.pow(q, 1.35), chop = .25 + sea * 2.4, w = unit * (.5 + q * 1.7) * (.75 + .25 * Math.sin(k * 2.3 + t * 1.1)), dx = Math.sin(k * 1.9 + t * (.7 + k * .05) + x) * unit * chop * (.15 + q * .9), al = a * .5 * Math.pow(1 - q, 1.5) * (.72 + .28 * Math.sin(k * 5.1 + t * 1.7 + x)); if (al < .004) continue; g.fillStyle = "rgba(" + col + "," + al.toFixed(3) + ")"; g.beginPath(); g.ellipse(x + dx, yy, w, Math.max(.7, unit * .1 * (1 + q)), 0, 0, 7); g.fill(); } }
    return {
      resize: function () { W = s.W; H = s.H; sh = Math.round(H * (W > H ? .52 : .46)); unit = Math.max(5, Math.min(W, H) / 92); paint(); },
      draw: function (s, dt) {
        g = s.g; if (!s.calm) t += dt; var L = s.level, k = Math.min(1, dt / 1.2); glow += (Math.min(1, Math.sqrt(L.drone * 9)) - glow) * Math.min(1, dt / .5); sea += (Math.min(1, Math.pow(L.noise * 5, .7)) - sea) * k; air += (Math.min(1, Math.sqrt(L.verb * 6)) - air) * k; s.seen = { glow: glow, sea: sea, air: air };
        g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.fillStyle = "#010203"; g.fillRect(0, 0, W, H);
        g.save(); g.translate(Math.sin(Date.now() / 97000) * 4, Math.cos(Date.now() / 131000) * 3);            // a few pixels of drift, so nothing stands in one place all night
        g.drawImage(back[0], -6, -6, W + 12, H + 12); g.globalAlpha = glow; g.drawImage(back[1], -6, -6, W + 12, H + 12); g.globalAlpha = 1;
        sky.forEach(function (x) { g.fillStyle = "rgba(190,200,220," + (x[2] * (.34 + (s.calm ? 0 : .1 * Math.sin(t * .4 + x[3])))).toFixed(3) + ")"; g.fillRect(x[0], x[1], 1.3, 1.3); });
        g.drawImage(hill, -6, 0, W + 12, hill.height);
        // ripples: level glints, as many and as strong as the noise
        var z, nG = Math.round(26 + 90 * sea); for (var i = 0; i < nG; i++) { var q = rnd(i + 700), y = sh + 4 + Math.pow(q, 1.6) * (H - sh - 8), x = ((rnd(i + 800) + t * .0016 * (1 + q)) % 1) * W, a = (.03 + .16 * sea) * (.5 + .5 * Math.sin(t * (.5 + rnd(i)) + i * 2.1)); if (a < .006) continue; g.fillStyle = "rgba(150,168,190," + a.toFixed(3) + ")"; g.fillRect(x, y, unit * (1 + 7 * q), Math.max(.6, .5 + q)); }
        g.globalCompositeOperation = "lighter"; var N = AmbStage.notes, now = s.now, ring = 3.5 + (+s.w.P.decay || 6) * .9, seen = 0, lit = {};
        for (i = N.length - 1; i >= 0 && seen < 60; i--) { var n = N[i], age = now - n.t; if (age < 0) continue; if (age > ring * 3) break; var rise = Math.min(1, age / .7), am = rise * Math.pow(Math.max(0, 1 - age / (ring * 3)), 1) * Math.exp(-age / ring) * (.35 + .9 * n.v); if (am < .012) continue; seen++;
          if (n.src === "cell") { lit.boat = Math.max(lit.boat || 0, am); continue; } var p = n.src === "long" ? [(.03 + .94 * rnd(n.m * 3 + n.k)) * W, hillY(rnd(n.m * 3 + n.k)) - unit] : spot(n.i, n.m), col = n.src === "long" ? "196,206,226" : ["255,178,92", "255,160,74", "255,196,124", "248,150,78", "255,186,104", "252,170,98", "255,204,140", "244,158,84", "255,176,86"][n.i % 9], key = n.i + ":" + n.m; if (lit[key]) am *= .3; lit[key] = 1;
          lamp(p[0], p[1], am, unit * .62, col); path(p[0], p[1], am, col); }
        s.lights = seen; var bx = (.5 + .36 * Math.sin(Date.now() / 210000)) * W, by = sh + (H - sh) * .2; if (lit.boat) { lamp(bx, by - unit * 2, lit.boat, unit * .6, "255,214,170"); path(bx, by, lit.boat * .9, "255,214,170"); }
        g.globalCompositeOperation = "source-over"; if (s.w.c.cell && s.val("cell", 0) > .01) { g.fillStyle = "#020304"; g.beginPath(); g.ellipse(bx, by, unit * 3, unit * .55, 0, 0, Math.PI); g.fill(); g.fillRect(bx - .6, by - unit * 2, 1.2, unit * 2); }
        // mist: the reverb still sounding, low over the water
        if (air > .01) { z = g.createLinearGradient(0, sh - H * .07, 0, sh + H * .06); z.addColorStop(0, "rgba(120,130,150,0)"); z.addColorStop(.5, "rgba(120,130,150," + (.14 * air).toFixed(3) + ")"); z.addColorStop(1, "rgba(120,130,150,0)"); g.fillStyle = z; g.fillRect(-6, sh - H * .07, W + 12, H * .13); }
        g.restore(); if (dim < 1) { g.fillStyle = "rgba(0,0,0," + (1 - dim) + ")"; g.fillRect(0, 0, W, H); }
      } }; } });
})();
