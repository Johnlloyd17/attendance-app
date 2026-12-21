// Service worker: keeps the kiosk page available offline (Phase 4).
const CACHE = "oras-kiosk-v1";
const FILES = ["./", "./index.html", "./kiosk.css", "./kiosk.js", "./offline-queue.js", "../shared/base.css", "../shared/format.js", "../shared/api.js", "../shared/db.js", "../shared/dtr-rules.js", "../shared/supabase-client.js", "../shared/config.js", "../shared/vendor/supabase.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // never cache Supabase or CDN calls
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    }).catch(() => caches.match("./index.html"))),
  );
});
