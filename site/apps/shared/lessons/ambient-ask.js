// ambient-ask.js — small pop-ups that ask for a name or a yes, in place of prompt() / confirm() (global AmbientAsk).
// prompt() and confirm() stop the page's scripts while they are open, and the generator schedules its notes from the page a little ahead,
// so the sound stopped or stuttered whenever one was open. These ask without stopping anything.
//   AmbientAsk.name(anchor, { label, value, exists(name) -> true when that name is taken (the button then says Overwrite), ok(name) })
//   AmbientAsk.yes(anchor, { text, yes ("Delete" ...), ok() })
// One at a time; Enter = the main button, Esc / Cancel / a click elsewhere = nothing happens; focus goes back to the anchor.
(function () {
  "use strict";
  var AA = window.AmbientAsk = {}, open = null;
  function close(back) { if (!open) return; var o = open; open = null; document.removeEventListener("pointerdown", o.away, true); o.box.remove(); if (back && o.anchor && o.anchor.focus) o.anchor.focus(); }
  function pop(anchor, label, build) {
    close(false); var box = document.createElement("div"); box.className = "amb-ask"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", label);
    var t = document.createElement("div"); t.className = "amb-ask-t"; t.textContent = label; box.appendChild(t); document.body.appendChild(box);
    var row = document.createElement("div"); row.className = "amb-ask-r"; box.appendChild(row);
    var r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: 20, bottom: 20 }, wd = Math.min(360, window.innerWidth - 16);
    box.style.width = wd + "px"; box.style.left = Math.max(8, Math.min(window.innerWidth - wd - 8, r.left)) + "px"; box.style.top = Math.min(window.innerHeight - 110, r.bottom + 6) + "px";
    var o = open = { box: box, anchor: anchor, away: function (e) { if (!box.contains(e.target)) close(false); } };
    setTimeout(function () { if (open === o) document.addEventListener("pointerdown", o.away, true); }, 0);
    box.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); } e.stopPropagation(); });
    build(row); return o;
  }
  function btn(row, text, cls, f) { var b = document.createElement("button"); b.type = "button"; b.className = "btn btn-sm " + cls; b.textContent = text; b.onclick = f; row.appendChild(b); return b; }
  AA.name = function (anchor, o) {
    pop(anchor, o.label, function (row) {
      var i = document.createElement("input"); i.type = "text"; i.value = o.value || ""; i.setAttribute("aria-label", o.label); i.maxLength = 80; row.appendChild(i);
      var go = btn(row, "Save", "btn-primary", function () { var n = i.value.trim(); if (!n) { i.focus(); return; } close(true); o.ok(n); }); btn(row, "Cancel", "btn-outline-secondary", function () { close(true); });
      var say = document.createElement("div"); say.className = "amb-ask-n"; say.setAttribute("aria-live", "polite"); row.parentNode.appendChild(say);
      function check() { var n = i.value.trim(), taken = !!(n && o.exists && o.exists(n)); go.textContent = taken ? "Overwrite" : "Save"; say.textContent = taken ? "“" + n + "” is already there: Overwrite replaces it." : ""; }
      i.oninput = check; i.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); go.click(); } }; check(); setTimeout(function () { i.focus(); i.select(); }, 0);
    });
  };
  AA.yes = function (anchor, o) {
    pop(anchor, o.text, function (row) { var y = btn(row, o.yes || "Yes", "btn-danger", function () { close(true); o.ok(); }); btn(row, "Cancel", "btn-outline-secondary", function () { close(true); }); setTimeout(function () { y.focus(); }, 0); });
  };
  AA.close = function () { close(false); }; AA.isOpen = function () { return !!open; };
  var s = document.createElement("style");
  s.textContent = ".amb-ask{position:fixed;z-index:1000;background:var(--site-surface,#fff);color:var(--site-ink,#222);border:1px solid var(--site-border,#ccc);border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.25);padding:.5rem .6rem;font-size:.88rem}" +
    ".amb-ask-t{margin-bottom:.35rem}.amb-ask-r{display:flex;gap:.35rem;align-items:center}.amb-ask-r input{flex:1;min-width:0;font:inherit;padding:.15rem .3rem;border:1px solid var(--site-border,#ccc);border-radius:3px;background:var(--site-surface,#fff);color:inherit}.amb-ask-n{font-size:.78rem;color:var(--site-ink-2,#666);margin-top:.25rem}.amb-ask-n:empty{display:none}";
  document.head.appendChild(s);
})();
