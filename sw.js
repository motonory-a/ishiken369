/* いしけん！ ホーム画面アプリ用。ページや文字は新しいものを優先し、画像は一度見たものを保存してすばやく出す */
const VER = "ishiken-v6", IMAGES = "ishiken-v5-img";
const SHELL = ["./", "index.html", "style.css", "app.js?v=20261230-996b", "data/chars.js", "data/manga.js", "data/mosaic.js", "data/images.js", "img/icon/icon-192.png", "img/logo.webp"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL.map(src=>new Request(src,{cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("ishiken-") && k !== VER && k !== IMAGES).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith('/data/shop-stock.json')) return; // 在庫の古い写しを使わない
  // Never clone range responses into the shell cache or serve HTML to a video.
  if (req.destination === "video" || /\.mp4$/i.test(url.pathname)) return;
  const isImg = /\.(webp|png|jpg|jpeg|gif|svg)$/i.test(url.pathname);
  if (isImg) {
    e.respondWith(caches.open(IMAGES).then(c => c.match(req).then(async hit => {
      if (!hit && url.pathname.startsWith(new URL('game/img/', self.registration.scope).pathname)) {
        hit = await caches.match(req, {cacheName:'hakkutsu-stage-v1'});
      }
      return hit || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }); })));
    return;
  }
  // Clone before the browser can consume the body. Keep the worker alive for
  // cache.put, but do not delay a network response or fail it on quota errors.
  // Another draft can change app.js while keeping this same release URL.
  const network = url.pathname === new URL('app.js',self.registration.scope).pathname
    ? fetch(req,{cache:'no-cache'}) : fetch(req);
  e.waitUntil(network.then(res => {
    if (!res.ok) return;
    const copy = res.clone();
    return caches.open(VER).then(c => c.put(req, copy));
  }).catch(() => {}));
  e.respondWith(network.catch(() => caches.match(req).then(hit => hit || caches.match("index.html"))));
});
