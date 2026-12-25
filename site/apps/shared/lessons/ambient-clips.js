// ambient-clips.js — the Ambient Generator's cell board (AmbientClips.attach(w, parts); load after ambient-cell.js and ambient-program.js).
//   Cells are kept here, in lanes and rows, outside the presets: no preset, program or sub-preset changes the board. Any number play at once.
//   localStorage "amb-cells" = { dev, lvl, rows: [name], lanes: [{ name, lvl, dev, one, slots: [cell | null] }] }
//   cell = { id, name, notes: "0:2 4:1", v: { cell settings }, lvl, dev, plays, away, on }   plays / away in seconds, plays 0 = until stopped
//   dev scales the chances (AmbientCell.CH): cell x lane x board, then at most 1. 0 = as written.
//   Each sounding cell has its own AmbientCell.engine and gain. The kit calls w.clips.begin(api) -> { tick(now), bank() } at every start.
//   Perform (2026-12-24): the board as an ensemble, by the rules of Terry Riley's In C (ambient-ensemble.js). Each lane with cells is a player, the rows are the
//   patterns in order, everybody on one pulse; each player takes its own time, within "spread" rows of the others. B.perf = its settings. w.clips.perform({ a, b
//   (rows from 0), secs, into, before: [{ a, b, secs }] }) is what the Program's "e:Rows 1 to 5" regions call: the region's length is the group's time for those rows.
//   Cells play as written there, but for the changes that keep a cell's length. In C itself: in-c-notes.js, the button "Terry Riley: In C".
//   The Cell panel is the workbench: Store copies it here (and the board takes over if it was sounding), Edit brings a cell back to it.
(function () {
  "use strict";
  var KEY = "amb-cells", MAXL = 16, MAXR = 64, AC = window.AmbientClips = {};
  AC.attach = function (w, parts) {
    if (!w.setCell || !w.settings) return;
    var el = SynthKit.kit.el, button = SynthKit.kit.button, KEYS = AmbientCell.KEYS.filter(function (k) { return k !== "cell"; }), uid = 0;
    var B, sel = [], scope = "sel", together = true, hist = [], api = null, rt = {}, seenLast = {}, ui = {};
    function num(x, lo, hi, d) { return typeof x === "number" && isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; }
    function str(x, d) { return typeof x === "string" && x.trim() ? x.trim().slice(0, 60) : d; }
    function newId() { return "c" + Date.now().toString(36) + (uid++).toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
    // ---- whatever came out of storage or a file -> a board that cannot break anything
    function cleanV(v) { var o = {}; v = v && typeof v === "object" ? v : {}; KEYS.forEach(function (k) { var c = w.c[k], d = w.startSettings[k], x = v[k]; o[k] = !w.okSetting(k, x) ? d : typeof d === "number" ? num(x, +c.input.min, +c.input.max, d) : x; }); return o; }
    function cleanCell(c, ids) {
      if (!c || typeof c !== "object" || typeof c.notes !== "string") return null; var n = AmbientCell.parse(c.notes); if (!n.some(function (x) { return x.st != null; })) return null;
      var id = typeof c.id === "string" && /^c\w{1,40}$/.test(c.id) && !ids[c.id] ? c.id : newId(); ids[id] = 1;
      return { id: id, name: str(c.name, "Cell"), notes: AmbientCell.format(n), v: cleanV(c.v), lvl: num(c.lvl, 0, 1.5, 1), dev: num(c.dev, 0, 2, 1), plays: num(c.plays, 0, 86400, 0), away: num(c.away, 0, 86400, 0), on: !!c.on };
    }
    function clean(x) {
      x = x && typeof x === "object" ? x : {}; var ids = {}, L = (Array.isArray(x.lanes) ? x.lanes : []).filter(function (l) { return l && typeof l === "object"; }).slice(0, MAXL).map(function (l, i) { return { name: str(l.name, "Lane " + (i + 1)), lvl: num(l.lvl, 0, 1.5, 1), dev: num(l.dev, 0, 2, 1), one: !!l.one, slots: (Array.isArray(l.slots) ? l.slots : []).slice(0, MAXR).map(function (c) { return cleanCell(c, ids); }) }; });
      for (var i = L.length; !x.lanes && i < 3; i++) L.push({ name: "Lane " + (i + 1), lvl: 1, dev: 1, one: false, slots: [] });
      if (!L.length) L.push({ name: "Lane 1", lvl: 1, dev: 1, one: false, slots: [] });
      var R = Math.max(4, Array.isArray(x.rows) ? Math.min(MAXR, x.rows.length) : 0); L.forEach(function (l) { R = Math.max(R, l.slots.length); }); L.forEach(function (l) { while (l.slots.length < R) l.slots.push(null); });
      var rows = []; for (i = 0; i < R; i++) rows.push(str(x.rows && x.rows[i], "Row " + (i + 1)));
      var p = x.perf && typeof x.perf === "object" ? x.perf : {}, ends = (Array.isArray(p.parts) ? p.parts : []).filter(function (n) { return typeof n === "number" && n >= 1 && n <= R && n % 1 === 0; }).sort(function (a, b) { return a - b; }).filter(function (n, i, a) { return n !== a[i - 1]; });
      return { dev: num(x.dev, 0, 2, 1), lvl: num(x.lvl, 0, 1.5, 1), rows: rows, lanes: L, perf: { bpm: num(p.bpm, 30, 200, 110), secs: num(p.secs, 30, 86400, 600), spread: Math.round(num(p.spread, 1, 8, 3)), seed: Math.round(num(p.seed, 1, 9999, 1)), pulse: num(p.pulse, 0, 1, .35), pulseInst: w.okSetting("cellInst", p.pulseInst) ? p.pulseInst : "piano", uni: p.uni !== false, oct: p.oct !== false, parts: ends, word: str(p.word, "Rows").slice(0, 12), credit: typeof p.credit === "string" ? p.credit.slice(0, 200) : "" } };
    }
    function read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(B)); return true; } catch (e) { say("This browser would not keep the board: use Export."); return false; } }
    function say(t) { if (ui.msg) ui.msg.textContent = t; }
    function mark() { hist.push(JSON.stringify(B)); if (hist.length > 30) hist.shift(); if (ui.undo) ui.undo.disabled = false; }
    // another board in place of this one (undo, another tab): a cell that is still there goes on playing or stays quiet as it is
    function adopt(x) { var on = {}, n0 = B.lanes.length; each(function (c) { on[c.id] = c.on; }); B = clean(x); if (B.lanes.length !== n0) quit(true); each(function (c) { c.on = !!on[c.id]; }); sel = sel.filter(find); draw(); bank(); }
    function each(f) { B.lanes.forEach(function (l, li) { l.slots.forEach(function (c, r) { if (c) f(c, l, li, r); }); }); }
    function find(id) { var o = null; each(function (c, l, li, r) { if (c.id === id) o = { c: c, l: l, li: li, r: r }; }); return o; }
    function cells(f) { var a = []; each(function (c, l, li, r) { if (!f || f(c, l, li, r)) a.push(c); }); return a; }
    function targets() { return scope === "sel" ? cells(function (c) { return sel.indexOf(c.id) >= 0; }) : scope === "on" ? cells(function (c) { return c.on; }) : scope === "all" ? cells() : cells(function (c, l, li) { return scope === "l" + li; }); }
    function bank() { if (api) api.load(); }
    B = clean(read());

    // ---- perform: the lanes as players. pf = { E, b (last row asked for), t0 (AudioContext time of eighth 0; null = not begun), n (eighths done), spe, pass }
    var pf = null, PULSE = 16, lastPf = "";
    function hasCells(r) { return B.lanes.some(function (l) { return l.slots[r]; }); }
    function span() { var a = -1, b = -1; B.rows.forEach(function (x, r) { if (hasCells(r)) { if (a < 0) a = r; b = r; } }); return a < 0 ? null : { a: a, b: b }; }
    // a cell as a pattern; read again when it is edited
    var pats = {};
    function patOf(li, r) { var l = B.lanes[li], c = l && l.slots[r]; if (!c) return null; var q = pats[c.id], k = c.notes + "|" + c.v.cellBase; if (!q || q.k !== k) q = pats[c.id] = { k: k, p: AmbientEnsemble.pattern(AmbientCell.parse(c.notes), 60 + 12 * c.v.cellBase) }; return q.p; }
    function eighths(s) { return s * B.perf.bpm / 30; }
    function players() { var a = []; B.lanes.forEach(function (l, i) { if (l.slots.some(Boolean)) a.push(i); }); return a; }
    function rowLens(a, b) { var o = []; for (var r = a; r <= b; r++) { var m = 0; B.lanes.forEach(function (l, i) { var p = patOf(i, r); if (p) m = Math.max(m, p.len); }); o.push(m); } return o; }
    // the shortest time that gives every row its one and a half times round, and an ending
    function least() { var s = span(); return s ? (rowLens(s.a, s.b).reduce(function (x, y) { return x + 1.5 * y; }, 0) + 60) * 30 / B.perf.bpm : 0; }
    function perform(o) {
      var s = span(), P = B.perf; if (!s || !window.AmbientEnsemble) { say("Put some cells on the board first."); return false; }
      var a = Math.max(0, o.a), b = Math.min(B.rows.length - 1, o.b), go = function (E, x) { E.go(x.a, Math.min(x.b, s.b), eighths(x.secs), x.b >= s.b); };
      if (b < s.a || a > s.b) { quit(); say("Those rows are empty."); return false; }
      if (pf && !pf.E.done && !pf.E.stopping && !o.into && a === pf.b + 1) { pf.E.hold = false; go(pf.E, { a: a, b: b, secs: o.secs }); pf.b = b; pf.secs = o.secs; return true; }
      cut(); play(cells(function (c) { return c.on; }), false);
      var who = players(), E = AmbientEnsemble.Engine({ seed: P.seed, players: who.length, pat: function (k, r) { return who[k] == null ? null : patOf(who[k], r); }, spread: P.spread, octaves: P.oct, unison: P.uni, rows: s.b + 1 }), n = 0;
      function run(secs) { for (var i = 0, m = Math.round(eighths(secs)); i < m; i++) { E.tick(); n++; } }
      (o.before || []).forEach(function (x) { go(E, x); run(x.secs); }); go(E, { a: a, b: b, secs: o.secs }); if (o.into) run(o.into);   // starting in the middle: the same performance, played silently up to there
      pf = { E: E, who: who, b: b, t0: null, n: n, n0: n, spe: 30 / P.bpm, secs: o.secs, at: who.map(function () { return null; }) }; bank(); paint(); return true;
    }
    function cut() { if (pf && api) (pf.g || []).forEach(function (g) { if (g) { g.gain.setTargetAtTime(0, api.ctx.currentTime, .15); setTimeout(function () { g.disconnect(); }, 3000); } }); pf = null; }
    function quit(now) { if (!pf) return; if (now || pf.t0 == null) cut(); else pf.E.stop(); }
    // a new tempo from the next eighth note on; the time that is left stays the same
    function tempo() { if (!pf) return; var s = 30 / B.perf.bpm; if (s === pf.spe) return; var left = (pf.E.end - pf.E.now) * pf.spe; if (pf.t0 != null) pf.t0 = pf.t0 + pf.n * pf.spe - pf.n * s; pf.spe = s; pf.E.retime(left / s); }
    function ensTick(now) {
      if (!pf) return; var E = pf.E, out = pf; if (pf.t0 == null) { pf.t0 = now + .15 - pf.n * pf.spe; pf.g = []; }
      while (pf && pf.t0 + pf.n * pf.spe < now + .35) {
        var t = pf.t0 + pf.n * pf.spe, N = E.tick(), late = t < now - .05; pf.n++; if (E.done) { pf = null; setTimeout(function () { (out.g || []).forEach(function (g) { if (g) g.disconnect(); }); }, 20000); say(E.stopping ? "The players have stopped." : "The performance is over."); return; }
        if (late) continue;
        if (B.perf.pulse > .004 && !E.stopping) [24, 36].forEach(function (st) { api.play({ cellInst: B.perf.pulseInst, cellBase: 0 }, st, t, pf.spe * .9, B.perf.pulse * (.5 + .5 * E.swell()), gain(PULSE), 10 + PULSE); });
        N.forEach(function (x) { var li = pf.who[x.p], l = B.lanes[li], c = l && l.slots[x.r]; if (!c) return; var y = heard(c, l, x); if (y == null) return; if (!x.g) pf.at[x.p] = { id: c.id, t: pf.t0 + x.t * pf.spe };
          api.play(c.v, y, Math.max(now + .005, pf.t0 + x.t * pf.spe - (x.g ? Math.min(.09, .2 * pf.spe) : 0)), Math.max(.08, x.d * pf.spe * c.v.cellLeg), x.v * c.lvl, gain(li), 10 + li); });
      }
      (pf.g || []).forEach(function (g, li) { if (!g || li === PULSE) return; var l = B.lanes[li], v = l ? l.lvl * B.lvl : 0; if (g.lv !== v) { g.gain.setTargetAtTime(v, now, .1); g.lv = v; } });
    }
    function gain(li) { var g = pf.g[li]; if (!g) { g = pf.g[li] = api.ctx.createGain(); var l = B.lanes[li]; g.lv = li === PULSE ? 1 : l.lvl * B.lvl; g.gain.value = g.lv; g.connect(api.out); } return g; }
    // the cell's own changes that do not move the pulse: a note left out, a note in another octave
    function heard(c, l, x) { var k = c.dev * l.dev * B.dev, v = c.v; if (v.cellDrop * k > Math.random()) return null; return x.st + (v.cellOctN * k > Math.random() ? 12 * (v.cellOctD === "up" ? 1 : v.cellOctD === "down" ? -1 : Math.random() < .5 ? -1 : 1) : 0); }

    // ---- the sound
    function begin(a) {
      api = a; rt = {}; seenLast = {}; if (pf && pf.t0 != null) pf = null;
      function part(c, l, li) {
        var p = rt[c.id]; if (p) { p.li = li; return p; }
        p = rt[c.id] = { li: li, g: a.ctx.createGain(), st: "off", at: 0, notes: null, src: "" }; p.g.gain.value = 0; p.g.connect(a.out);
        p.E = AmbientCell.engine({ V: function () { return p.st === "play" ? 1 : 0; }, cell: function () { if (p.src !== p.c.notes) { p.src = p.c.notes; p.notes = AmbientCell.parse(p.src); } return p.notes; }, pcs: a.pcs,
          P: function () { var o = Object.assign({}, p.c.v), k = p.c.dev * B.lanes[p.li].dev * B.dev; AmbientCell.CH.forEach(function (x) { o[x] = Math.min(1, o[x] * k); }); return o; },
          play: function (st, t, dur, v) { a.play(p.c.v, st, t, dur, v, p.g, 10 + p.li); } });
        return p;
      }
      return {
        tick: function (now) {
          ensTick(now); var here = {};
          each(function (c, l, li) {
            here[c.id] = 1; if (!c.on && !rt[c.id]) return; var p = part(c, l, li); p.c = c;
            var lv = c.lvl * l.lvl * B.lvl; if (p.lv !== lv) { p.g.gain.setTargetAtTime(lv, now, p.lv == null ? .005 : .1); p.lv = lv; }
            if (!c.on) { if (p.st !== "off") p.st = "off"; }
            else if (p.st === "off") { p.st = "play"; p.at = now; p.E.ask(false); }
            else if (c.plays > 0 && p.st === "play" && now - p.at >= c.plays) { p.st = "away"; p.at = now; }
            else if (p.st === "away" && (now - p.at >= c.away || !c.plays)) { p.st = "play"; p.at = now; p.E.ask(false); }
            p.E.tick(now);
          });
          Object.keys(rt).forEach(function (id) { if (here[id]) return; var p = rt[id]; delete rt[id]; p.g.gain.setTargetAtTime(0, now, .3); setTimeout(function () { p.g.disconnect(); }, 3000); });
        }
      };
    }
    function insts() { return cells(function (c, l, li) { return c.on || (pf && pf.who.indexOf(li) >= 0); }).map(function (c) { return c.v.cellInst; }).concat(pf && B.perf.pulse > .004 ? [B.perf.pulseInst] : []); }
    function off(c) { c.on = false; if (rt[c.id]) rt[c.id].st = "off"; }   // at once, so that starting it again starts its time again
    function play(list, on) {
      list.forEach(function (c) { var f = find(c.id); if (!f) return; if (on && f.l.one) f.l.slots.forEach(function (x) { if (x && x !== f.c) off(x); }); if (on) f.c.on = true; else off(f.c); });
      save(); bank(); if (on && list.length && !w.running) w.start(); paint();
    }
    function now_(list) { list.forEach(function (c) { var p = rt[c.id]; if (p) { p.E.clear(); p.g.gain.setTargetAtTime(0, api.ctx.currentTime, .02); p.lv = null; } }); play(list, false); }
    function once(list, plain) { if (!w.running) w.start(); play(list, true); var n = 0, iv = setInterval(function () { var ok = w.run() && list.every(function (c) { return !c.on || rt[c.id]; }); if (ok) list.forEach(function (c) { var p = rt[c.id]; if (p) { p.st = "play"; p.at = api.ctx.currentTime; p.E.ask(plain); } }); if (ok || ++n > 40) clearInterval(iv); }, 60); }

    // ---- to and from the Cell panel
    function bench() { var s = w.settings(); return { notes: s["cell:notes"] || "", v: cleanV(s), lvl: s.cell > .01 ? s.cell : 1, sounding: s.cell > .01 }; }
    function sig(x) { return x.notes + JSON.stringify(x.v); }
    var first = sig(bench());
    function now1(f) { var was = w.P.cue; w.P.cue = "now"; try { f(); } finally { w.P.cue = was; } }
    function nextName() { var n = 1, has = function (c) { return c.name === "Cell " + n; }; while (cells(has).length) n++; return "Cell " + n; }
    function handOver(c, b) { if (!b.sounding) return; now1(function () { w.c.cell.set(0); }); if (w.isPlaying()) play([c], true); }
    function store(li, r) {
      var b = bench(), c = cleanCell({ name: nextName(), notes: b.notes, v: b.v, lvl: b.lvl }, {}); if (!c) { say("Write a note in the Cell panel first."); return null; }
      if (li == null) { var fr = free(0); if (!fr) { say("The board is full."); return null; } li = fr[0]; r = fr[1]; } mark(); B.lanes[li].slots[r] = c; sel = [c.id]; scope = "sel"; handOver(c, b); save(); draw(); say("Stored “" + c.name + "” in " + B.lanes[li].name + "."); return c;
    }
    // the first empty place, from lane li on; a new row if there is none
    function free(li) { for (var k = 0; k < B.lanes.length; k++) { var i = (li + k) % B.lanes.length, r = B.lanes[i].slots.indexOf(null); if (r >= 0) return [i, r]; } if (B.rows.length >= MAXR) return null; addRow(); return [li, B.rows.length - 1]; }
    function addRow() { B.rows.push("Row " + (B.rows.length + 1)); B.lanes.forEach(function (l) { l.slots.push(null); }); }
    function edit(c) {
      var b = bench(), s = sig(b), known = s === first || cells(function (x) { return sig(x) === s; }).length;
      if (!known && AmbientCell.parse(b.notes).some(function (x) { return x.st != null; }) && !c._sure) { AmbientAsk.yes(document.activeElement, { text: "The Cell panel holds a cell that is not on the board. Replace it with “" + c.name + "”?", yes: "Replace", ok: function () { c._sure = true; edit(c); delete c._sure; } }); return false; }
      var on = c.on; now1(function () { KEYS.forEach(function (k) { w.c[k].set(c.v[k]); }); w.setCell(AmbientCell.parse(c.notes)); if (b.sounding || on) w.c.cell.set(on ? Math.max(.02, c.lvl) : 0); }); if (on) play([c], false);
      say("“" + c.name + "” is in the Cell panel. Change it there, then press Update from Cell panel."); return true;
    }
    function update(c) { var b = bench(), n = cleanCell({ notes: b.notes, v: b.v }, {}); if (!n) { say("Write a note in the Cell panel first."); return; } mark(); c.notes = n.notes; c.v = n.v; if (b.sounding) c.lvl = b.lvl; handOver(c, b); save(); bank(); draw(); say("Updated “" + c.name + "”."); }
    function copy(c, o, name) { var f = find(c.id); mark(); var p = free(f.li); if (!p) { hist.pop(); say("The board is full."); return null; } var n = cleanCell(Object.assign(JSON.parse(JSON.stringify(c)), { id: null, on: false, name: name }, o), {}); B.lanes[p[0]].slots[p[1]] = n; sel = [n.id]; scope = "sel"; save(); draw(); return n; }
    function keep(c) { var l = rt[c.id] && rt[c.id].E.last; if (!l) { say("“" + c.name + "” has not played yet."); return null; } var n = copy(c, { notes: AmbientCell.format(l.v.items.map(function (x) { return { st: x.st, d: Math.min(32, x.d), g: x.g }; })), v: Object.assign({}, c.v, { cellSrc: "written", cellEucN: 0 }) }, (c.name + ": " + (l.v.did.join(", ") || "copy")).slice(0, 60)); if (n) say("Kept what it just played as a new cell."); return n; }
    function remove(list) { if (!list.length) return; mark(); list.forEach(function (c) { var f = find(c.id); if (f) f.l.slots[f.r] = null; }); sel = []; save(); draw(); say("Deleted " + list.map(function (c) { return "“" + c.name + "”"; }).join(", ") + ". Undo brings it back."); }
    function move(c, dl, dr) { var f = find(c.id), li = f.li + dl, r = f.r + dr; if (!B.lanes[li] || r < 0 || r >= B.rows.length) return; mark(); var o = B.lanes[li].slots[r]; B.lanes[li].slots[r] = c; f.l.slots[f.r] = o; [B.lanes[li], f.l].forEach(function (l) { settle(l, c); }); save(); draw(); }
    function settle(l, keepC) { if (!l.one) return; var on = l.slots.filter(function (x) { return x && x.on; }), k = on.indexOf(keepC) >= 0 ? keepC : on[0]; on.forEach(function (x) { x.on = x === k; }); }
    function undo() { if (!hist.length) return; adopt(JSON.parse(hist.pop())); ui.undo.disabled = !hist.length; save(); say("Undone."); }

    // ---- files
    function file() { var b = JSON.parse(JSON.stringify(B)); b.lanes.forEach(function (l) { l.slots.forEach(function (c) { if (c) delete c.on; }); }); return { kind: "ambient-cells", version: 1, saved: new Date().toISOString(), board: b }; }
    function importText(t) {
      var d; try { d = JSON.parse(t); } catch (e) { d = null; } if (!d || d.kind !== "ambient-cells" || !d.board || !Array.isArray(d.board.lanes)) { say("That file has no cells in it."); return 0; }
      var n = clean(d.board), L = n.lanes.filter(function (l) { return l.slots.some(Boolean); }); if (!L.length) { say("That file has no cells in it."); return 0; }
      var empty = B.lanes.filter(function (l) { return !l.slots.some(Boolean); }).length; if (B.lanes.length - empty + L.length > MAXL) { say("There is room for " + MAXL + " lanes: remove some first."); return 0; }
      mark(); if (B.lanes.length + L.length > MAXL) B.lanes = B.lanes.filter(function (l) { return l.slots.some(Boolean); });
      var k = 0, have = {}; each(function (c) { have[c.id] = 1; }); L.forEach(function (l) { l.slots.forEach(function (c) { if (c) { k++; c.on = false; if (have[c.id]) c.id = newId(); } }); B.lanes.push(l); });
      B = clean(B); save(); draw(); say("Imported " + k + (k === 1 ? " cell" : " cells") + " into new lanes."); return k;
    }

    // ---- the board on screen
    var box = el("details", "amb-nb amb-clips"); box.open = true; box.appendChild(el("summary", "", "Cell board: cells you keep, several at once")); parts.boxes.clips = box; parts.boxes.cell.parentNode.insertBefore(box, parts.boxes.cell.nextSibling);
    var top = el("div", "amb-cue"), grid = el("div", "amb-cgw"), foot = el("div", "amb-cue"), ins = el("div", "amb-cins"); [top, grid, foot, ins].forEach(function (x) { box.appendChild(x); });
    function B_(p, t, lab, f, cls) { var b = button(p, t, f, cls); if (lab) { b.setAttribute("aria-label", lab); b.title = lab; } return b; }
    B_(top, "＋ Store the Cell panel’s cell", "", function () { store(); }, "btn-primary"); B_(top, "■ Stop all cells", "Every cell finishes its phrase and stops", function () { play(cells(), false); }); ui.undo = B_(top, "Undo", "", undo); ui.undo.disabled = true;
    ui.msg = el("span", "amb-cue-n", ""); ui.msg.setAttribute("aria-live", "polite"); top.appendChild(ui.msg);
    B_(foot, "＋ Lane", "", function () { if (B.lanes.length >= MAXL) return say("At most " + MAXL + " lanes."); mark(); B.lanes.push({ name: "Lane " + (B.lanes.length + 1), lvl: 1, dev: 1, one: false, slots: B.rows.map(function () { return null; }) }); save(); draw(); });
    B_(foot, "＋ Row", "", function () { if (B.rows.length >= MAXR) return say("At most " + MAXR + " rows."); mark(); addRow(); save(); draw(); });
    B_(foot, "⤓ Export cells", "", function () { var u = URL.createObjectURL(new Blob([JSON.stringify(file(), null, 1)], { type: "application/json" })), a = el("a"); a.href = u; a.download = "ambient-cells.json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); });
    var fi = el("input"); fi.type = "file"; fi.accept = ".json,application/json"; fi.hidden = true; foot.appendChild(fi); B_(foot, "⤒ Import cells…", "", function () { fi.click(); }); fi.onchange = function () { var f = fi.files[0]; if (f) f.text().then(function (t) { importText(t); fi.value = ""; }); };
    function slider(p, lab, lo, hi, step, get, set, fmt, aria) {
      var l = el("label", "amb-csl"), r = el("input"), o = el("output"), live = false; l.appendChild(el("span", "", lab)); r.type = "range"; r.min = lo; r.max = hi; r.step = step; r.setAttribute("aria-label", aria || lab); l.appendChild(r); l.appendChild(o); p.appendChild(l);
      function show() { r.value = get(); o.textContent = fmt(get()); } r.oninput = function () { if (!live) { mark(); live = true; set(null); } set(+r.value); o.textContent = fmt(+r.value); }; r.onchange = function () { live = false; save(); bank(); }; show(); return show;
    }
    var pct = function (v) { return Math.round(v * 100) + "%"; }, dv = function (v) { return v < .005 ? "as written" : pct(v); };
    function nameIn(p, lab, get, set, cls) { var x = el("input", cls); x.type = "text"; x.maxLength = 60; x.value = get(); x.setAttribute("aria-label", lab); x.onchange = function () { var v = x.value.trim(); if (v) { mark(); set(v); save(); } draw(); }; p.appendChild(x); return x; }
    function pick(c, e) { if (e.shiftKey || e.ctrlKey || e.metaKey) tick(c, sel.indexOf(c.id) < 0); else { sel = [c.id]; scope = "sel"; chosen(); } }
    function tick(c, y) { sel = sel.filter(function (i) { return i !== c.id; }); if (y) sel.push(c.id); scope = "sel"; chosen(); }
    function chosen() { paint(); inspector(); }
    function draw() {
      grid.innerHTML = ""; ui.cell = {}; ui.row = []; ui.lane = []; var g = el("div", "amb-cg"); g.style.gridTemplateColumns = "8rem repeat(" + B.lanes.length + ",minmax(11rem,1fr))"; g.style.setProperty("--amb-n", B.lanes.length); grid.appendChild(g);
      var m = el("div", "amb-ch"); m.appendChild(el("strong", "", "Whole board")); slider(m, "Level", 0, 1.5, .01, function () { return B.lvl; }, function (v) { if (v != null) B.lvl = v; }, pct, "Level of the whole board"); slider(m, "Change", 0, 2, .01, function () { return B.dev; }, function (v) { if (v != null) B.dev = v; }, dv, "How much every cell changes"); g.appendChild(m);
      B.lanes.forEach(function (l, li) {
        var h = el("div", "amb-ch"); nameIn(h, "Name of lane " + (li + 1), function () { return l.name; }, function (v) { l.name = v; }, "amb-cn");
        slider(h, "Level", 0, 1.5, .01, function () { return l.lvl; }, function (v) { if (v != null) l.lvl = v; }, pct, l.name + " level"); slider(h, "Change", 0, 2, .01, function () { return l.dev; }, function (v) { if (v != null) l.dev = v; }, dv, "How much the cells in " + l.name + " change");
        var lb = el("label", "amb-ckl"), ck = el("input"); ck.type = "checkbox"; ck.checked = l.one; ck.onchange = function () { mark(); l.one = ck.checked; settle(l); save(); paint(); }; lb.appendChild(ck); lb.appendChild(document.createTextNode(" one at a time")); h.appendChild(lb);
        var bt = el("span", "btn-group btn-group-sm"); ui.lane.push(B_(bt, "▶ All", "Start every cell in " + l.name, function () { play(l.slots.filter(Boolean), true); })); ui.lane[li].disabled = l.one; ck.addEventListener("change", function () { ui.lane[li].disabled = l.one; }); B_(bt, "■", "Stop " + l.name, function () { play(l.slots.filter(Boolean), false); });
        B_(bt, "✕", "Remove " + l.name, function () { if (B.lanes.length < 2) return say("The board needs one lane."); mark(); if (pf) quit(true); B.lanes.splice(li, 1); sel = sel.filter(find); scope = "sel"; save(); draw(); say("Removed " + l.name + ". Undo brings it back."); }); h.appendChild(bt); g.appendChild(h);
      });
      B.rows.forEach(function (nm, r) {
        var h = el("div", "amb-cr"); ui.row[r] = h; nameIn(h, "Name of row " + (r + 1), function () { return B.rows[r]; }, function (v) { B.rows[r] = v; }, "amb-cn"); var bt = el("span", "btn-group btn-group-sm"), mine = function () { return B.lanes.map(function (l) { return l.slots[r]; }).filter(Boolean); };
        B_(bt, "▶", "Start " + nm + " as well as what is playing", function () { play(mine(), true); }); B_(bt, "Only", "Start " + nm + " and stop every other cell", function () { var a = mine(), keepOn = a.slice(); play(cells(function (c) { return keepOn.indexOf(c) < 0; }), false); play(a, true); }); B_(bt, "■", "Stop " + nm, function () { play(mine(), false); }); h.appendChild(bt); g.appendChild(h);
        B.lanes.forEach(function (l, li) {
          var c = l.slots[r], s = el("div", "amb-cs"); g.appendChild(s);
          if (!c) { s.classList.add("amb-ce"); B_(s, "＋", "Store the Cell panel’s cell in " + l.name + ", " + nm, function () { store(li, r); }); return; }
          var go = B_(s, "▶", "Start " + c.name, function () { play([c], !c.on); }, "amb-cgo"), n = el("button", "amb-cname", c.name), ck = el("input"), bar = el("i", "amb-cbar"), st = el("small", "amb-cst"); n.type = "button"; n.title = "Show and change " + c.name; n.onclick = function (e) { pick(c, e); }; ck.type = "checkbox"; ck.setAttribute("aria-label", "Select " + c.name); ck.onchange = function () { tick(c, ck.checked); };
          [n, ck, st, bar].forEach(function (x) { s.appendChild(x); }); ui.cell[c.id] = { s: s, go: go, ck: ck, bar: bar, st: st, name: c.name };
        });
      });
      grid.classList.toggle("amb-ctall", B.rows.length > 12); perfDraw(); paint(); inspector();
    }
    function clock(s) { return AmbientProgram.fmtTime(Math.max(0, Math.ceil(s))); }
    function paint() {
      var live = !!(w.run() && api), t = live ? api.ctx.currentTime : 0, act = {}; if (pf && live && pf.t0 != null) pf.E.state().forEach(function (q, k) { var l = B.lanes[pf.who[k]], c = l && l.slots[q.row]; if (c && !q.out) act[c.id] = { q: q, f: q.playing ? Math.max(0, Math.min(1, (t - pf.t0 - q.start * pf.spe) / (q.len * pf.spe))) : 0 }; }); perfPaint(live);
      each(function (c) {
        var u = ui.cell[c.id], p = rt[c.id], e = act[c.id]; if (!u) return; if (!e && !c.on && !p && u.idle && u.sel === (sel.indexOf(c.id) >= 0)) return; u.sel = sel.indexOf(c.id) >= 0; u.idle = !e && !c.on && !p;
        if (e && !c.on) { u.s.classList.add("amb-con"); u.s.classList.toggle("amb-caw", !e.q.playing); u.s.classList.toggle("amb-csel", u.sel); u.ck.checked = u.sel; var et = e.q.playing ? "playing" + (e.q.oct ? ", an octave " + (e.q.oct > 0 ? "up" : "down") : "") : e.q.rest ? "resting, listening" : "waiting"; if (u.st.textContent !== et) { u.st.textContent = et; u.st.title = et; } u.bar.style.width = e.f * 100 + "%"; return; }
        var on = c.on, away = live && on && p && p.st === "away", l = p && p.E.last, sounding = live && l && t < l.end && t >= l.t;
        u.s.classList.toggle("amb-con", on); u.s.classList.toggle("amb-caw", !!away); u.s.classList.toggle("amb-csel", sel.indexOf(c.id) >= 0); u.ck.checked = sel.indexOf(c.id) >= 0;
        var tx = on ? "■" : "▶"; if (u.go.textContent !== tx) { u.go.textContent = tx; u.go.setAttribute("aria-label", (on ? "Stop " : "Start ") + c.name); u.go.title = u.go.getAttribute("aria-label"); }
        var s = !on ? (sounding ? "finishing" : "") : !live ? "starts with ▶ Play" : away ? "back in " + clock(c.away - (t - p.at)) : (sounding ? l.v.did.join(", ") || "as written" : "waiting") + (c.plays && p ? " · " + clock(c.plays - (t - p.at)) + " left" : ""); if (u.st.textContent !== s) { u.st.textContent = s; u.st.title = s; }
        u.bar.style.width = sounding ? Math.min(100, (t - l.t) / (l.end - l.t) * 100) + "%" : "0";
      });
      if (ui.last) ui.last();
    }
    setInterval(function () { if (box.clientWidth) paint(); }, 120);

    // ---- the performance on screen
    var pd = el("details", "amb-perf"), pr = el("div", "amb-cue"), pr2 = el("div", "amb-cq"), pr3 = el("div", "amb-cue"), map = el("canvas", "amb-pmap"), pst = el("div", "amb-cue-n amb-pst"), pcr = el("div", "amb-cue-n"); pd.appendChild(el("summary", "", "Perform: each lane is a player, the rows are the patterns in order")); [pr, pst, map, pr2, pr3, pcr].forEach(function (x) { pd.appendChild(x); }); box.insertBefore(pd, grid);
    pd.open = localStorage.getItem("amb-perf-open") === "1"; pd.addEventListener("toggle", function () { try { localStorage.setItem("amb-perf-open", pd.open ? "1" : "0"); } catch (e) {} }); map.setAttribute("role", "img");
    var goP = B_(pr, "▶ Perform", "", function () { if (pf) { quit(); return; } var s = span(); if (!s) return say("Put some cells on the board first."); if (w.program && w.program.state()) w.program.stop(false); if (perform({ a: s.a, b: s.b, secs: Math.max(B.perf.secs, least()) }) && !w.running) w.start(); }, "btn-primary");
    var toP = B_(pr, "Put it in the Program", "The Program’s Cell board track gets a region for each section; its other tracks stay", function () { toProgram(); });
    var icN = el("select"); icN.setAttribute("aria-label", "How many players for In C"); [4, 6, 8, 10, 12].forEach(function (n) { var o = el("option", "", n + " players"); o.value = n; icN.appendChild(o); }); icN.value = 8;
    var icB = B_(pr, "Terry Riley: In C…", "All 53 patterns, on the board and in the Program", function () { AmbientAsk.yes(icB, { text: "Put " + INC[icK.value].name + " on the board (53 patterns, " + icN.value + " players) and in the Program, and set the key to C? Undo brings this board back. The program you have now is kept under Saved programs.", yes: "Put it there", ok: function () { inC(+icN.value, icK.value); } }); }); pr.appendChild(icN);
    var icK = el("select"); icK.setAttribute("aria-label", "Which version of In C"); [["written", "with the pulse, ♩ = 110"], ["ambient", "ambient: slow and soft, ♩ = 40"]].forEach(function (x) { var o = el("option", "", x[1]); o.value = x[0]; icK.appendChild(o); }); pr.appendChild(icK);
    function perfDraw() {
      var P = B.perf, s = span(); pr2.innerHTML = ""; pr3.innerHTML = ""; pcr.textContent = P.credit;
      slider(pr2, "Tempo", 30, 200, 1, function () { return P.bpm; }, function (v) { if (v != null) { P.bpm = v; tempo(); } }, function (v) { return "♩ = " + v; }, "Tempo of the performance");
      slider(pr2, "Apart", 1, 8, 1, function () { return P.spread; }, function (v) { if (v != null) P.spread = v; }, function (v) { return v + (v === 1 ? " row" : " rows"); }, "How many rows apart the players may be");
      slider(pr2, "Pulse", 0, 1, .01, function () { return P.pulse; }, function (v) { if (v != null) P.pulse = v; }, function (v) { return v < .01 ? "off" : Math.round(v * 100) + "%"; }, "Level of the pulse");
      var li = el("label", "amb-csl"), si = el("select"); li.appendChild(el("span", "", "Pulse on")); [].forEach.call(w.c.cellInst.el.querySelectorAll("option"), function (o) { var n = el("option", "", o.textContent); n.value = o.value; si.appendChild(n); }); si.value = P.pulseInst; si.onchange = function () { mark(); P.pulseInst = si.value; save(); bank(); }; li.appendChild(si); pr2.appendChild(li);
      function field(lab, val, title, f, cls) { var l = el("label", "amb-ckl", lab + " "), i = el("input", cls || "amb-time"); i.type = "text"; i.value = val; i.title = title; i.onchange = function () { mark(); f(i.value); save(); perfDraw(); }; l.appendChild(i); pr3.appendChild(l); }
      field("Lasts", AmbientProgram.fmtTime(P.secs), "Minutes:seconds. In the Program, the regions set the time instead.", function (x) { var v = AmbientProgram.parseTime(x); if (v != null) P.secs = Math.max(30, Math.min(86400, v)); });
      field("Performance no.", P.seed, "Decides every choice the players make: the same number is the same performance again", function (x) { var v = Math.round(+x); if (v >= 1 && v <= 9999) P.seed = v; });
      field("Sections end at", P.parts.join(", "), "The rows where a section ends, for the Program: 5, 8, 13. Empty: one section.", function (x) { P.parts = (x.match(/\d+/g) || []).map(Number); P.parts = clean(B).perf.parts; }, "amb-pparts");
      [["uni", "Meet twice on one pattern"], ["oct", "Players may change octave"]].forEach(function (x) { var l = el("label", "amb-ckl"), c = el("input"); c.type = "checkbox"; c.checked = P[x[0]]; c.onchange = function () { mark(); P[x[0]] = c.checked; save(); }; l.appendChild(c); l.appendChild(document.createTextNode(" " + x[1])); pr3.appendChild(l); });
      var m = least(); if (s && P.secs < m) pr3.appendChild(el("span", "amb-cue-n", "At this tempo it needs at least " + AmbientProgram.fmtTime(Math.ceil(m)) + "."));
      goP.disabled = toP.disabled = !s; lastPf = "";
    }
    // where everybody is: a line for each player, first row on the left
    function perfPaint(live) {
      var tx = pf ? "■ Stop the players" : "▶ Perform"; if (goP.textContent !== tx) goP.textContent = tx; if (!pd.open || !box.clientWidth) return;
      var who = pf ? pf.who : players(), S = pf && live ? pf.E.state() : null, n = B.rows.length, W = map.clientWidth || 300, H = Math.max(24, who.length * 13 + 16), k = W + "|" + n + "|" + who.join() + "|" + (S ? S.map(function (q) { return q.row + (q.playing ? "p" : "") + (q.out ? "x" : ""); }).join() : "") + (pf ? pf.E.phase + pf.b + Math.floor(pf.E.now * pf.spe) : "") + document.documentElement.className + B.lanes.map(function (l) { return l.name; }).join();
      if (k === lastPf) return; lastPf = k; var d = window.devicePixelRatio || 1; map.width = W * d; map.height = H * d; map.style.height = H + "px"; var g = map.getContext("2d"), cs = getComputedStyle(map), ink = cs.color, x0 = Math.min(110, W * .3), sx = (W - x0 - 8) / Math.max(1, n); g.scale(d, d); g.font = "10px " + (cs.fontFamily || "sans-serif"); g.textBaseline = "middle";
      g.fillStyle = ink; g.globalAlpha = .7; var every = [1, 2, 5, 10, 20].filter(function (z) { return z * sx >= 20; })[0] || 20; g.textAlign = "center"; for (var r = 0; r < n; r++) if (r === 0 || (r + 1) % every === 0) g.fillText(r + 1, x0 + (r + .5) * sx, H - 7); g.textAlign = "left";
      who.forEach(function (li, i) { var q = S && S[i], l = B.lanes[li], y = i * 13 + 7; if (!l) return; g.globalAlpha = q && q.out ? .4 : .9; g.fillStyle = ink; g.fillText(l.name.slice(0, 18), 2, y, x0 - 8); for (var r = 0; r < n; r++) { if (!l.slots[r]) continue; g.globalAlpha = q && r < q.row ? .55 : .16; g.fillRect(x0 + r * sx + .5, y - 3, Math.max(1, sx - 1), 6); }
        if (q && l.slots[q.row] && !q.out) { g.globalAlpha = q.playing ? 1 : .45; g.fillStyle = "#e0a44a"; g.fillRect(x0 + q.row * sx - 1, y - 5, Math.max(5, sx + 1), 10); } });
      var tt = "", rows = S ? S.filter(function (q) { return !q.out; }).map(function (q) { return q.row; }) : [];
      if (pf && !live) tt = "Starting…"; else if (S && rows.length) { var lo = Math.max(0, Math.min.apply(null, rows)), hi = Math.max.apply(null, rows), E = pf.E, un = E.unison(); tt = (hi < 0 ? "The pulse" : (hi > lo ? B.perf.word : B.perf.word.replace(/s$/, "")) + " " + B.rows[lo] + (hi > lo ? " to " + B.rows[hi] : "")) + " · " + AmbientProgram.fmtTime(Math.round(pf.n * pf.spe)) + (E.end > E.now ? ", " + AmbientProgram.fmtTime(Math.round((E.end - E.now) * pf.spe)) + (pf.b >= (span() || pf).b ? " to the end" : " left for this section") : "") + ({ lead: "", play: "", gather: " · gathering on " + (un != null ? B.rows[un] : ""), unison: " · all together on " + (un != null ? B.rows[un] : ""), end: " · the end: louder and softer, then one by one they stop", stopping: " · finishing" }[E.phase] || "") + (E.hold ? " · staying here" : ""); }
      else tt = who.length ? who.length + (who.length === 1 ? " player" : " players") + ", " + n + " rows" : "Put a cell in a lane to make it a player."; pst.textContent = tt; map.setAttribute("aria-label", tt);
      if (S && rows.length && grid.scrollHeight > grid.clientHeight + 40 && Date.now() - byHand > 8000) { var c0 = B.lanes[who[0]], mid = rows.sort(function (a, b) { return a - b; })[rows.length >> 1], hd = ui.row[mid]; if (hd) { var y = hd.offsetTop - grid.clientHeight * .5; auto = Date.now(); grid.scrollTo({ top: Math.max(0, y), behavior: "smooth" }); } }
    }
    var byHand = 0, auto = 0; ["wheel", "touchmove", "pointerdown", "keydown"].forEach(function (e) { grid.addEventListener(e, function () { byHand = Date.now(); }, { passive: true }); });

    // ---- the performance in the Program: a region for each section on its Cell board track, in proportion to the time the players need
    function sections(secs) {
      var s = span(); if (!s) return []; var P = B.perf, ends = P.parts.filter(function (n) { return n - 1 > s.a && n - 1 < s.b; }).concat([s.b + 1]), tot = eighths(Math.max(secs || P.secs, least())), fin = AmbientEnsemble.ending(tot), W = AmbientEnsemble.plan(rowLens(s.a, s.b), tot - fin - 8), a = s.a, t = 0, was = 0;
      return ends.map(function (e) { for (var r = a; r < e; r++) t += W[r - s.a]; var z = Math.round((t + 8 + (e === s.b + 1 ? fin : 0)) / tot * Math.max(secs || P.secs, least())), o = { a: a, b: e - 1, secs: Math.max(1, z - was), ref: "e:" + (e === a + 1 ? P.word.replace(/s$/, "") + " " + e : P.word + " " + (a + 1) + " to " + e) }; was = z; a = e; return o; });
    }
    function boardLane() { return { scope: "board", end: "stay", steps: sections().map(function (x) { return { p: x.ref, trans: 0, hold: x.secs }; }) }; }
    function toProgram() { if (!w.program || !span()) return false; AmbientProgram.setBoard(true); var P = w.program.live(), i = -1; P.lanes.forEach(function (l, k) { if (l.scope === "board") i = k; }); var l = boardLane(); if (i < 0) P.lanes.push(l); else P.lanes[i] = l; w.program.changed(); say("In the Program: " + l.steps.length + (l.steps.length === 1 ? " region" : " regions") + " on the Cell board track, " + AmbientProgram.fmtTime(w.program.total(l)) + "."); return true; }
    // In C: 53 patterns for each player, the program that goes with it, and the key
    var CAST = [["Piano", "piano", 0, 1.2], ["Electric piano", "rhodes", 0, 1.05], ["Flute", "flute", 0, 1.5], ["Organ", "hammond", 0, 1.3], ["Wooden bars", "woodbar", 0, .9], ["Metal bars", "metalbar", 0, .8], ["Piano, an octave up", "piano", 1, 1], ["Flute 2", "flute", 0, 1.5], ["Electric piano 2", "rhodes", 0, 1], ["Wooden bars 2", "woodbar", 0, .8], ["Organ 2", "hammond", 0, 1.2], ["Metal bars 2", "metalbar", 0, .7]];   // name, sound, octave, level (evened out by measuring)
    // the ambient version: the same notes, much slower and overlapping, sounds that swell in instead of being struck, no pulse, a wide room over a quiet drone. The 5th number = note length
    var SOFT = [["Soft swell", "softly", 0, 1, 2.5], ["Flute", "flute", 0, 1.5, 1.8], ["Bowed glass", "glass", 0, .9, 2.5], ["Soft swell, low", "softly", -1, 1, 2], ["Organ, far away", "hammond", 0, .7, 1.6], ["Bowed glass, high", "glass", 1, .45, 2.5], ["Flute 2", "flute", 0, 1.4, 1.8], ["Soft swell 2", "softly", 0, .8, 3], ["Bowed glass 2", "glass", 0, .8, 3], ["Electric piano, soft", "rhodes", 0, .4, 3], ["Soft swell, low 2", "softly", -1, .8, 2.5], ["Bowed glass 3", "glass", 0, .7, 2]];
    var INC = { written: { name: "In C", cast: CAST, bpm: 110, secs: 2700, spread: 3, pulse: .35, pre: "f:In C (a clear room)", fade: 0 }, ambient: { name: "In C, ambient", cast: SOFT, bpm: 40, secs: 3600, spread: 4, pulse: 0, pre: "f:In C, ambient (a wide room)", fade: 20 } };
    function inCLanes(K) { var l = boardLane(), T = l.steps.reduce(function (z, x) { return z + x.trans + x.hold; }, 0); return [{ scope: "all", end: "stop", steps: [{ p: K.pre, trans: K.fade, hold: Math.max(1, T - K.fade) }] }, l]; }
    function inC(n, kind) {
      var K = INC[kind] || INC.written;
      if (!window.InCNotes) { say("in-c-notes.js is missing."); return false; } var G = w.program;
      var v0 = Object.assign({}, w.startSettings); AmbientCell.CH.forEach(function (k) { v0[k] = 0; }); Object.assign(v0, { cellTempo: 110, cellGap: 0, cellGapV: 0, cellVel: 0, cellProb: 1, cellSrc: "written", cellEucN: 0, cellTempo: K.bpm });
      var b = { dev: 1, lvl: 1, rows: InCNotes.patterns.map(function (x, i) { return String(i + 1); }), lanes: K.cast.slice(0, n || 8).map(function (p) { return { name: p[0], lvl: p[3], dev: 1, one: true, slots: InCNotes.patterns.map(function (t, i) { return { name: "Pattern " + (i + 1), notes: t, v: Object.assign({}, v0, { cellInst: p[1], cellBase: p[2], cellLeg: p[4] || 1 }), lvl: 1 }; }) }; }),
        perf: { bpm: K.bpm, secs: K.secs, spread: K.spread, seed: B.perf.seed, pulse: K.pulse, pulseInst: "piano", uni: true, oct: true, parts: InCNotes.parts, word: "Patterns", credit: "Terry Riley, In C, © Associated Music Publishers (Wise Music). Notes from the Loyola University Technology Ensemble’s LilyPond typesetting, CC BY-SA 4.0." } };
      var made = G && Object.keys(INC).some(function (k) { return JSON.stringify(G.get().lanes) === JSON.stringify(inCLanes(INC[k])); });   // the program is one this button made, unchanged: no need to keep it
      if (G && G.state()) G.stop(false); mark(); quit(true); play(cells(function (c) { return c.on; }), false); B = clean(b); sel = []; pats = {}; var kept = save(); w.c.key.set("0"); w.c.mode.set("major"); ["key", "mode"].forEach(function (k) { w.c[k].el.dispatchEvent(new Event("change")); }); pd.open = true; draw(); bank(); if (!G) return true;
      var was = made ? "" : G.keep("Before In C"); AmbientProgram.setBoard(true); G.set({ name: K.name, lanes: inCLanes(K) });
      say((kept ? "" : "This browser would not keep the board: use Export. ") + K.name + " is ready: ▶ Perform plays it here, or run it in the Program." + (was ? " Your program is saved as “" + was + "”." : "")); return true;
    }

    // ---- what is selected: one cell, several, what is playing, a lane, everything
    var open = false;
    function inspector() {
      ins.innerHTML = ""; ui.last = null; var h = el("div", "amb-cue"), s = el("select"); s.setAttribute("aria-label", "Which cells to change"); ins.appendChild(h); h.appendChild(el("strong", "", "Change")); h.appendChild(s);
      [["sel", "the selected cells"], ["on", "every cell that is on"]].concat(B.lanes.map(function (l, i) { return ["l" + i, "every cell in " + l.name]; }), [["all", "every cell"]]).forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; s.appendChild(x); }); s.value = scope; if (s.selectedIndex < 0) { scope = "sel"; s.value = scope; } s.onchange = function () { scope = s.value; inspector(); };
      var T = targets(), one = T.length === 1 ? T[0] : null; h.appendChild(el("span", "amb-cue-n", T.length ? T.length + (T.length === 1 ? " cell" : " cells") : "None. Choose a cell’s name, or tick several."));
      if (!T.length) return;
      var a = el("div", "amb-cue"); ins.appendChild(a); B_(a, "▶ Start", "", function () { play(targets(), true); }, "btn-outline-primary"); B_(a, "■ Stop", "They finish their phrase first", function () { play(targets(), false); }); B_(a, "■ Stop now", "Cut them off", function () { now_(targets()); }); B_(a, "▶ A variation now", "", function () { once(targets(), false); }); B_(a, "▶ As written now", "", function () { once(targets(), true); });
      if (one) {
        var e = el("div", "amb-cue"); ins.appendChild(e); nameIn(e, "Name of this cell", function () { return one.name; }, function (v) { one.name = v; }, "amb-cn"); B_(e, "Edit in Cell panel", "", function () { edit(one); }); B_(e, "Update from Cell panel", "Its notes and settings become the Cell panel’s", function () { update(one); }); B_(e, "Keep what it just played", "Store that variation as a new cell", function () { keep(one); }); B_(e, "Duplicate", "", function () { copy(one, {}, one.name + " copy"); });
        [["←", -1, 0, "Move to the lane on the left"], ["→", 1, 0, "Move to the lane on the right"], ["↑", 0, -1, "Move up a row"], ["↓", 0, 1, "Move down a row"]].forEach(function (x) { B_(e, x[0], x[3], function () { move(one, x[1], x[2]); }); });
        var f = AmbientNotes.fifths(w.P.key, w.P.mode), st = el("div", "amb-cabc"), la = el("div", "amb-cabc amb-cue-n"); var wi = AmbientCell.parse(one.notes); st.textContent = "As written (no variation): " + AmbientCell.write(wi, w.loopRoot(), f); ins.appendChild(st); var sw = el("div", "amb-staff amb-cstaff"); sw.setAttribute("role", "img"); sw.setAttribute("aria-label", "The cell as written: " + AmbientCell.write(wi, w.loopRoot(), f)); ins.appendChild(sw); AmbientCell.staff(sw, wi, w.loopRoot(), f); ins.appendChild(la);
        var key = el("div", "amb-cue-n amb-ckey"); key.innerHTML = "While it plays, the staff shows the variation: <b class=\"amb-kp\">pitch changed</b> <b class=\"amb-kr\">length changed</b> <b class=\"amb-kn\">added</b>; then it fades back to the cell as written."; ins.insertBefore(key, la);
        var showing = "written";
        // the variation on the staff while it sounds, coloured where it differs from the written cell (note by note, in order), the sounding note lit
        var stage = function () { var p = rt[one.id], l = p && p.E.last, t = api && api.ctx ? api.ctx.currentTime : 0, ff = AmbientNotes.fifths(w.P.key, w.P.mode), R = w.loopRoot();
          if (l && t >= l.t && t < l.end + .15) {
            if (showing !== l) { showing = l; sw.classList.remove("amb-cfade"); AmbientCell.staff(sw, l.v.items, R, ff); st.textContent = "Playing " + (l.v.did.join(", ") || "as written") + ": " + AmbientCell.write(l.v.items, R, ff);
              var ns = [].filter.call(sw.querySelectorAll(".abcjs-note"), function (x) { return !x.classList.contains("abcjs-rest"); }), k = 0;
              l.v.items.forEach(function (x, i) { if (x.st == null || x.g) return; var e = ns[k++], o = wi[i]; if (!e) return; x._e = e; if (!o || o.st == null) e.classList.add("amb-cnew"); else { if (o.st !== x.st) e.classList.add("amb-cpit"); if (Math.abs(o.d - x.d) > .01) e.classList.add("amb-crhy"); } }); }
            l.v.items.forEach(function (x, i) { if (!x._e) return; var nx = l.v.items[i + 1]; x._e.classList.toggle("amb-celllit", t >= x.t && t < (nx ? nx.t : l.end)); });
          } else if (showing !== "written" && showing !== "fading" && (!l || t >= l.end + 1.2)) { showing = "fading"; sw.classList.add("amb-cfade");
            setTimeout(function () { if (showing !== "fading") return; showing = "written"; AmbientCell.staff(sw, wi, w.loopRoot(), AmbientNotes.fifths(w.P.key, w.P.mode)); st.textContent = "As written (no variation): " + AmbientCell.write(wi, w.loopRoot(), AmbientNotes.fifths(w.P.key, w.P.mode)); sw.classList.remove("amb-cfade"); }, 700); } };
        ui.last = function () { stage(); var p = rt[one.id], l = p && p.E.last; if (!l) return; var k = one.id + l.t; if (seenLast.k === k && la.textContent) return; seenLast.k = k; la.textContent = "Played: " + AmbientCell.write(l.v.items, w.loopRoot(), AmbientNotes.fifths(w.P.key, w.P.mode)) + " (" + (l.v.did.join(", ") || "as written") + ")"; }; ui.last();
      }
      var d = el("div", "amb-cue"); ins.appendChild(d); B_(d, T.length === 1 ? "Delete cell" : "Delete these " + T.length, "", function () { var L = targets(), at = document.activeElement; if (L.length === 1) remove(L); else AmbientAsk.yes(at, { text: "Delete " + L.length + " cells? Undo brings them back.", yes: "Delete", ok: function () { remove(L); } }); }, "btn-outline-danger");
      [["plays", "Plays for"], ["away", "then away for"]].forEach(function (x) { var lb = el("label", "amb-ckl", x[1] + " "), i = el("input", "amb-time"), same = T.every(function (c) { return c[x[0]] === T[0][x[0]]; }); i.type = "text"; i.value = same ? (T[0][x[0]] ? AmbientProgram.fmtTime(T[0][x[0]]) : "") : ""; i.placeholder = same ? (x[0] === "plays" ? "no limit" : "0:00") : "various"; i.title = "Minutes:seconds (5:00), or seconds (90)";
        i.onchange = function () { var v = i.value.trim() ? AmbientProgram.parseTime(i.value) : 0; if (v != null && v <= 86400) { mark(); targets().forEach(function (c) { c[x[0]] = v; var p = rt[c.id]; if (p && api && x[0] === "plays") p.at = p.st === "play" ? api.ctx.currentTime : p.at; }); save(); } inspector(); }; lb.appendChild(i); d.appendChild(lb); });
      if (T.length > 1) { var lm = el("label", "amb-ckl"), cm = el("input"); cm.type = "checkbox"; cm.checked = together; cm.onchange = function () { together = cm.checked; }; lm.appendChild(cm); lm.appendChild(document.createTextNode(" keep their differences (off: a slider makes them all the same)")); d.appendChild(lm); }
      var q = el("div", "amb-cq"); ins.appendChild(q);
      function many(p, lab, lo, hi, step, get, set, fmt) {
        var base = 0, snap = [], mean = function () { var t = targets(); return t.reduce(function (z, c) { return z + get(c); }, 0) / (t.length || 1); }, mixed = function () { var t = targets(); return t.some(function (c) { return Math.abs(get(c) - get(t[0])) > 1e-6; }); };
        slider(p, lab, lo, hi, step, mean, function (v) { if (v == null) { base = Math.round(mean() / step) * step; snap = targets().map(function (c) { return [c, get(c)]; }); return; } snap.forEach(function (x) { var y = together && snap.length > 1 ? x[1] + v - base : v; set(x[0], Math.max(lo, Math.min(hi, +(Math.round(y / step) * step).toFixed(4)))); }); }, function (v) { return (mixed() ? "about " : "") + fmt(v); });
      }
      many(q, "Level", 0, 1.5, .01, function (c) { return c.lvl; }, function (c, v) { c.lvl = v; }, pct); many(q, "How much it changes", 0, 2, .01, function (c) { return c.dev; }, function (c, v) { c.dev = v; }, dv);
      var D = el("details", "amb-cdev"), dq = el("div", "amb-cq"), full = false; D.appendChild(el("summary", "", "Each kind of change, sound, tempo and silence")); D.appendChild(dq); ins.appendChild(D); function fill() { if (full) return; full = true;
        KEYS.forEach(function (k) {
          var c0 = w.c[k], lab = c0.el.querySelector(".sk-cl").textContent, sl = c0.el.querySelector("select");
          if (sl) { var l = el("label", "amb-csl"), x = el("select"), T2 = targets(), same = T2.every(function (c) { return c.v[k] === T2[0].v[k]; }); l.appendChild(el("span", "", lab)); if (!same) { var o0 = el("option", "", "various"); o0.value = ""; x.appendChild(o0); } [].forEach.call(sl.options, function (o) { var n = el("option", "", o.textContent); n.value = o.value; x.appendChild(n); }); x.value = same ? T2[0].v[k] : ""; x.setAttribute("aria-label", lab); x.onchange = function () { if (!x.value) return; mark(); targets().forEach(function (c) { c.v[k] = x.value; }); save(); bank(); }; l.appendChild(x); dq.appendChild(l); return; }
          many(dq, lab, +c0.input.min, +c0.input.max, +c0.input.step || .01, function (c) { return c.v[k]; }, function (c, v) { c.v[k] = v; }, k === "cellTempo" ? function (v) { return "♩ = " + Math.round(v); } : k === "cellGap" ? function (v) { return v.toFixed(1) + " s"; } : /^cell(Base|OctR|TrnA)$/.test(k) ? function (v) { return String(Math.round(v * 10) / 10); } : pct);
        }); }
      D.ontoggle = function () { open = D.open; if (open) fill(); }; if (open) { fill(); D.open = true; }
    }
    window.addEventListener("storage", function (e) { if (e.key === KEY && e.newValue) adopt(read()); });
    ["key", "mode"].forEach(function (k) { w.c[k].el.addEventListener("change", function () { setTimeout(inspector, 0); }); });
    w.clips = { begin: begin, insts: insts, get: function () { return JSON.parse(JSON.stringify(B)); }, set: function (x) { mark(); quit(true); B = clean(x); sel = []; save(); draw(); bank(); }, store: store, find: function (id) { var f = find(id); return f && f.c; }, play: function (ids, on) { play(ids.map(function (i) { return find(i).c; }), on); }, edit: function (id) { return edit(find(id).c); }, update: function (id) { update(find(id).c); }, keep: function (id) { return keep(find(id).c); }, remove: function (ids) { remove(ids.map(function (i) { return find(i).c; })); }, undo: undo, file: file, importText: importText, parts: function () { return rt; }, select: function (ids, s) { sel = ids; scope = s || "sel"; chosen(); }, perform: perform, quit: quit, performing: function () { return pf; }, span: span, perf: function () { return B.perf; }, retime: function (secs) { if (pf) pf.E.retime(eighths(secs)); }, hold: function (on) { if (pf) pf.E.hold = on; }, inC: inC, toProgram: toProgram, sections: sections,
      laneName: function (i) { return i === PULSE ? "the pulse" : B.lanes[i] ? B.lanes[i].name : "Cells"; }, box: box };
    draw();
  };
  var s = document.createElement("style");
  s.textContent = ".amb-perf{border:1px solid var(--site-border);border-radius:4px;padding:.35rem .5rem;margin:.4rem 0}.amb-perf>summary{font-size:.88rem;font-weight:600}.amb-panel .amb-pmap,.amb-pmap{background:none!important;border:0}.amb-pmap{display:block;width:100%;height:24px;color:inherit;font-family:var(--font-mono);margin:.3rem 0}.amb-pst{min-height:1.4em}.amb-pparts{width:13rem;max-width:60vw;font-family:var(--font-mono);font-size:.8rem}.amb-ctall{max-height:75vh;overflow-y:auto;position:relative}.amb-ctall .amb-ch{position:sticky;top:0;z-index:3;background:var(--site-surface)}.amb-ctall .amb-cg>:nth-child(1){z-index:4}.amb-cgw{overflow-x:auto;margin:.4rem 0}.amb-cg{display:grid;gap:4px;min-width:min-content}.amb-ch,.amb-cr{display:flex;flex-direction:column;gap:.2rem;padding:.3rem;border:1px solid var(--site-border);border-radius:3px;min-width:0}.amb-cg>:nth-child(1),.amb-cr{position:sticky;left:0;z-index:2;background:var(--site-surface)}.amb-cn{width:100%;min-width:0;font-size:.82rem;border:1px solid var(--site-border);border-radius:3px;background:var(--site-surface);color:var(--site-ink)}.amb-cue .amb-cn{width:12rem}" +
    ".amb-csl{display:grid;grid-template-columns:3.4rem minmax(0,1fr) 3.4rem;gap:.3rem;align-items:center;font-size:.75rem;margin:0}.amb-csl input{width:100%;min-width:0;accent-color:var(--site-accent)}.amb-csl output{font-family:var(--font-mono);font-size:.7rem}.amb-ch .btn-group .btn,.amb-cr .btn-group .btn{padding:0 .4rem}" +
    ".amb-cs{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:auto 1.2em;gap:0 .35rem;align-items:center;padding:.3rem .35rem .4rem;border:1px solid var(--site-border);border-radius:3px;overflow:hidden}.amb-ce{display:flex;justify-content:center;border-style:dashed}.amb-cs .amb-cgo{grid-row:1/3;min-width:2.2rem;min-height:2.2rem}.amb-cname{border:0;background:none;color:inherit;text-align:left;padding:0;font-size:.85rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.amb-cst{grid-column:2/4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--site-ink-2);font-size:.7rem}" +
    ".amb-cstaff{transition:opacity .6s}.amb-cstaff.amb-cfade{opacity:0}.amb-cstaff .amb-cpit path{fill:#e0701a}.amb-cstaff .amb-crhy path{fill:#2f7fd8}.amb-cstaff .amb-cpit.amb-crhy path{fill:#a347c9}.amb-cstaff .amb-cnew path{fill:#2a9d48}" +
    ".amb-ckey b{font-weight:600;padding:0 .25em}.amb-kp{color:#e0701a}.amb-kr{color:#2f7fd8}.amb-kn{color:#2a9d48}.amb-con{background:color-mix(in srgb,var(--site-accent) 28%,var(--site-surface))}.amb-caw{background:repeating-linear-gradient(135deg,color-mix(in srgb,var(--site-accent) 20%,var(--site-surface)) 0 6px,var(--site-surface) 6px 12px)}.amb-csel{outline:2px solid #e0a44a;outline-offset:-2px}.amb-cbar{position:absolute;left:0;bottom:0;height:3px;background:#e0a44a}.amb-cins{border-top:1px solid var(--site-border);padding-top:.4rem}.amb-cq{display:grid;grid-template-columns:repeat(auto-fill,minmax(17rem,1fr));gap:.3rem 1.2rem;margin:.4rem 0}.amb-cq .amb-csl{grid-template-columns:8.5rem minmax(0,1fr) 5.6rem}.amb-cins select{font-size:.82rem;max-width:100%}.amb-cq select{grid-column:2/4}.amb-cabc{font-family:var(--font-mono);font-size:.8rem;overflow-wrap:anywhere}.amb-syn .amb-clips>summary{display:none}.amb-syn .sk-body .amb-panel .amb-cdev summary{display:list-item}" +
    ".amb-ch .amb-csl{grid-template-columns:1fr auto;gap:0}.amb-ch .amb-csl input{grid-row:2;grid-column:1/-1}.amb-panel .amb-clips .btn-primary{background:#1c6b61!important;border-color:#57c9ba!important;color:#fff!important}.amb-tabs .amb-cg{grid-template-columns:6.2rem repeat(var(--amb-n),11rem)!important}.amb-tabs .amb-cr .btn{padding:0 .3rem}" +
    ".amb-tabs .amb-csl input[type=range]{height:34px;touch-action:pan-y}.amb-tabs .amb-cs .amb-cgo{min-width:44px;min-height:44px}.amb-tabs .amb-cname{min-height:40px}.amb-tabs .amb-cs input[type=checkbox]{width:22px;height:22px}.amb-tabs .amb-cq{grid-template-columns:minmax(0,1fr)}";
  document.head.appendChild(s);
})();
