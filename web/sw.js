// Service worker: the site also opens without a connection (saved reviews, new analysis of a pasted game).
// The network always comes first, so a new version of the site is seen at once; the saved copy is only for when
// there is no connection. Engine files never change under their name: those are taken from the copy.
const CACHE = "v2";
const CORE = ["./", "app.js", "i18n-ru.js", "local-api.js", "engine.js", "review.js", "pgn.js", "stats.js", "recognize.js",
  "pieces.css", "vendor/chess.js", "data/book.json", "data/shapes.json", "data/sample.json", "manifest.webmanifest", "icons/icon-192.png"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const rq = e.request, u = new URL(rq.url);
  if (rq.method !== "GET" || u.origin !== location.origin || /^\/(api|g\/)/.test(u.pathname) || rq.headers.has("range")) return;
  const key = rq.mode === "navigate" ? new URL("./", location.href).href : rq; // the page is the same whatever follows "?"
  const keep = res => {
    if (res.status === 200 && res.type === "basic") { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy)).catch(() => { })); }
    return res;
  };
  const saved = () => caches.match(key);
  e.respondWith(/\/sf\//.test(u.pathname)
    ? saved().then(r => r || fetch(rq).then(keep))
    : fetch(rq).then(keep, err => saved().then(r => { if (r) return r; throw err; })));
});
