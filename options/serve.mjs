// node options/serve.mjs [port]   the menu of options at http://127.0.0.1:8791 (this machine only). Nothing in options/ is part of the published app.
//   /                      the menu, made from every options/<theme>/<id>/option.json and options/<theme>/ideas.json
//   /try/<theme>/<id>/     the real app with that option's main.js loaded after it. A file at <id>/apps/... replaces the app's own file of that path.
//   /try/app/now/          the app as it is
import http from "http"; import fs from "fs"; import path from "path"; import { fileURLToPath } from "url"; import { menu } from "./_kit/menu.mjs";
const OPT = path.dirname(fileURLToPath(import.meta.url)), SITE = path.resolve(OPT, "../site"), port = +(process.argv[2] || 8791);
const T = { ".html": "text/html;charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
http.createServer((q, s) => {
  let u; try { u = decodeURIComponent(q.url.split(/[?#]/)[0]); } catch { s.writeHead(400); return s.end(); }
  const send = (d, t) => { s.writeHead(200, { "Content-Type": t, "Cache-Control": "no-cache" }); s.end(d); }, no = () => { s.writeHead(404); s.end("Not found"); };
  if (u === "/") return send(menu(OPT), T[".html"]);
  const m = /^\/try\/([\w-]+)\/([\w-]+)\/?$/.exec(u);
  if (m) { const base = `/options/${m[1]}/${m[2]}`, dir = path.join(OPT, m[1], m[2]), now = m[1] === "app"; if (!now && !fs.existsSync(dir + "/main.js")) return no();
    let h = fs.readFileSync(SITE + "/index.html", "utf8").replace(/<link rel="manifest"[^>]*>\n?/, "").replace("<script src=\"/app.js\">", "<script>delete Navigator.prototype.serviceWorker;window.AMB_OPTION=" + JSON.stringify(base) + "</script>\n$&");
    h = h.replace(/src="(\/apps\/[^"]+)"/g, (x, f) => !now && fs.existsSync(dir + f) ? `src="${base}${f}"` : x);
    if (!now) h = h.replace("</body>", `<script src="${base}/main.js"></script>\n</body>`); return send(h, T[".html"]); }
  const root = u.startsWith("/options/") ? OPT : SITE, f = path.join(root, u.startsWith("/options/") ? u.slice(8) : u); if (!f.startsWith(root + path.sep)) { s.writeHead(403); return s.end(); }
  fs.readFile(f, (e, d) => e ? no() : send(d, T[path.extname(f)] || "application/octet-stream"));
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}/`));
