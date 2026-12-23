// sw.js: written by scripts/stamp.mjs from scripts/sw.template.js. Do not edit it in site/.
// Keeps every file of the app on the device; the version changes when any file does.
const VERSION = "__VERSION__", FILES = __FILES__, PREFIX = "ambient-", NAME = PREFIX + VERSION;
self.addEventListener("install", e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(PREFIX) && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("message", e => { if (e.data === "now") self.skipWaiting(); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(c => c.match(e.request.mode === "navigate" ? "/" : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
