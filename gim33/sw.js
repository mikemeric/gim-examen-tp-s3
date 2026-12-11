const CACHE = "gim33-GIM33-exam-0.3-audit";
const FILES = ["./","./content33.js","./icon-180.png","./icon-192.png","./icon-512.png","./index.html","./keys.js","./main.js","./manifest.webmanifest","./scene33.js","./version.js","../shared/app.js","../shared/chart.js","../shared/core.js","../shared/scene3d.js","../shared/style.css","../shared/vendor/OrbitControls.js","../shared/vendor/qrcode.mjs","../shared/vendor/three.module.min.js"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("gim33-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => caches.match("./index.html"))));
});
