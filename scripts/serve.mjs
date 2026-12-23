// node scripts/serve.mjs [port]   the app at http://127.0.0.1:8790 (this machine only). Restamps sw.js whenever the browser asks for it.
import http from "http"; import fs from "fs"; import path from "path"; import { stamp, SITE } from "./stamp.mjs";
const T = { ".html": "text/html;charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".mp3": "audio/mpeg", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const port = +(process.argv[2] || 8790);
http.createServer((q, s) => {
  let u; try { u = decodeURIComponent(q.url.split(/[?#]/)[0]); } catch { s.writeHead(400); return s.end(); }
  if (u === "/sw.js") stamp();
  const f = path.join(SITE, u.endsWith("/") ? u + "index.html" : u); if (!f.startsWith(SITE + path.sep)) { s.writeHead(403); return s.end(); }
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end("Not found"); } s.writeHead(200, { "Content-Type": T[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-cache" }); s.end(d); });
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}/  version ${stamp().version}`));
