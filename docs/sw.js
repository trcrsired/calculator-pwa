// Calculator PWA service worker: the shell and wasm engine are cached so the
// whole calculator opens offline.  No network APIs are used at runtime.
const VERSION = "20261127165516";
const CACHE = `calculator-cache-v${VERSION}`;
const ASSETS = [
  "./",
  "./index.html",
  "./style.css?v=20261127165516",
  "./app.js?v=20261127165516",
  "./wasm.js?v=20261127165516",
  "./math.js?v=20261127165516",
  "./units.js?v=20261127165516",
  "./datecalc.js?v=20261127165516",
  "./rational.js?v=20261127165516",
  "./mulshift.js?v=20261127165516",
  "./bmi.js?v=20261127165516",
  "./distilled.js?v=20261127165516",
  "./language.js?v=20261127165516",
  "./bigint.js?v=20261127165516",
  "./dca.js?v=20261127165516",
  "./calculator.wasm?v=20261127165516",
  "./manifest.webmanifest?v=20261127165516",
  "./icons/icon.svg?v=20261127165516",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put("./index.html", copy));
          return response;
        })
        .catch(() => caches.match("./index.html").then((cached) => cached || offline())),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached || offline());
      return cached || network;
    }),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

function offline() {
  return new Response("Calculator is offline", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
