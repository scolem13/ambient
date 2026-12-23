// The files in site/apps/ are copies from the music site (upstream.json: which commit, which files). Both sides may change.
//   node scripts/upstream.mjs status <music repo>            what changed here, and there since the copy (there = origin/main as last fetched)
//   node scripts/upstream.mjs pull <music repo>              merge the music site's newer versions into these copies (conflicts are marked)
//   node scripts/upstream.mjs patch <music repo> > my.patch  this app's changes; in the music repo: git apply --3way my.patch
import fs from "fs"; import os from "os"; import path from "path"; import { execFileSync, spawnSync } from "child_process"; import { fileURLToPath } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), J = path.join(ROOT, "upstream.json"), up = JSON.parse(fs.readFileSync(J, "utf8")), [cmd, repo] = process.argv.slice(2);
if (!["status", "pull", "patch"].includes(cmd) || !repo) { console.error("usage: node scripts/upstream.mjs status|pull|patch <music repo>"); process.exit(1); }
const git = (...a) => execFileSync("git", ["-C", repo, ...a], { maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] }), head = git("rev-parse", "origin/main").toString().trim();
const here = f => path.join(ROOT, "site", f), at = (c, f) => git("show", `${c}:${f}`), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "amb-up-")); let bad = 0;
for (const f of up.files) {
  const has = c => { try { git("cat-file", "-e", `${c}:${f}`); return true; } catch { return false; } };
  if (!has(up.commit)) {   // made here: not in the music site at the commit the copies came from
    if (cmd === "status") console.log("new here".padEnd(30), f + (has(head) ? "  (the music site now has one too)" : ""));
    if (cmd === "patch") { const d = path.join(tmp, "b", f); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(here(f), d); process.stdout.write(spawnSync("git", ["diff", "--no-index", "--no-prefix", "--full-index", "/dev/null", `b/${f}`], { cwd: tmp, maxBuffer: 1 << 28 }).stdout); }
    if (cmd === "pull" && has(head) && !at(head, f).equals(fs.readFileSync(here(f)))) { bad++; console.log("CONFLICT", f, "(both sides added it; compare by hand)"); }
    continue; }
  const base = at(up.commit, f), mine = fs.readFileSync(here(f)), theirs = cmd === "patch" ? base : at(head, f), m = !mine.equals(base), t = !theirs.equals(base);
  if (cmd === "status" && (m || t)) console.log([m && "changed here", t && "changed there"].filter(Boolean).join(", ").padEnd(30), f);
  if (cmd === "patch" && m) { for (const [d, x] of [["a", base], ["b", mine]]) { fs.mkdirSync(path.dirname(path.join(tmp, d, f)), { recursive: true }); fs.writeFileSync(path.join(tmp, d, f), x); }
    process.stdout.write(spawnSync("git", ["diff", "--no-index", "--no-prefix", "--full-index", `a/${f}`, `b/${f}`], { cwd: tmp, maxBuffer: 1 << 28 }).stdout); }
  if (cmd === "pull" && t) { fs.writeFileSync(tmp + "/base", base); fs.writeFileSync(tmp + "/theirs", theirs);
    const r = spawnSync("git", ["merge-file", "-L", "this app", "-L", "base", "-L", "music site", here(f), tmp + "/base", tmp + "/theirs"]); if (r.status) bad++; console.log(r.status ? "CONFLICT" : "merged  ", f); }
}
if (cmd === "pull") { up.commit = head; fs.writeFileSync(J, JSON.stringify(up, null, 1) + "\n"); console.log(bad ? bad + " file(s) need fixing by hand" : "up to date with " + head.slice(0, 8)); }
fs.rmSync(tmp, { recursive: true, force: true });
