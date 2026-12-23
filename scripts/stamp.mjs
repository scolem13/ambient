// node scripts/stamp.mjs   writes site/sw.js: the list of files to keep offline and a version made from their contents.
// Run it before publishing (scripts/serve.mjs does it by itself).
import fs from "fs"; import path from "path"; import { createHash } from "crypto"; import { fileURLToPath } from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url)); export const SITE = path.resolve(HERE, "../site");
export function stamp() {
  const files = fs.readdirSync(SITE, { recursive: true }).map(String).filter(f => fs.statSync(path.join(SITE, f)).isFile() && f !== "sw.js" && !path.basename(f).startsWith(".") && f !== "_headers").sort();
  const tpl = fs.readFileSync(path.join(HERE, "sw.template.js"), "utf8"), h = createHash("sha256").update(tpl);
  for (const f of files) h.update(f + "\0").update(fs.readFileSync(path.join(SITE, f)));
  const version = h.digest("hex").slice(0, 12), urls = files.map(f => f === "index.html" ? "/" : "/" + f.split(path.sep).join("/"));
  const out = tpl.replace("__VERSION__", version).replace("__FILES__", JSON.stringify(urls)), dest = path.join(SITE, "sw.js");
  if (!fs.existsSync(dest) || fs.readFileSync(dest, "utf8") !== out) fs.writeFileSync(dest, out);
  return { version, count: files.length };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(stamp());
