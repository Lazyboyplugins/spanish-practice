/* Spanish Practice offline helper.
   - The page (index.html): try the internet first so you always get the newest version,
     and fall back to the saved copy when there is no connection (or it is very slow).
   - Everything else (map, icons, fonts): use the saved copy, refresh it in the background. */
const CACHE = "spanish-practice-v1";
const CORE = ["./", "countries-map.js?v=2", "manifest.webmanifest",
  "icons/icon-32.png", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("spanish-practice-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const PAGE_KEY = new URL("./", self.registration.scope).href;

async function page(req) {
  const cache = await caches.open(CACHE);
  const net = fetch(req).then(r => { if (r.ok) cache.put(PAGE_KEY, r.clone()); return r; });
  const slow = new Promise(res => setTimeout(res, 6000));
  try {
    const r = await Promise.race([net, slow.then(() => null)]);
    if (r) return r;
  } catch {}
  const saved = await cache.match(PAGE_KEY);
  if (saved) { net.catch(() => {}); return saved; }
  return net;
}

async function asset(req) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(req);
  const net = fetch(req).then(r => { if (r.ok || r.type === "opaque") cache.put(req, r.clone()); return r; });
  if (saved) { net.catch(() => {}); return saved; }
  return net;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameSite = url.origin === self.location.origin;
  // the app's own "is there a newer version?" check must always go to the internet
  if (sameSite && req.cache === "no-store") return;
  if (req.mode === "navigate" || (sameSite && /\/(index\.html)?$/.test(url.pathname))) { e.respondWith(page(req)); return; }
  if (sameSite || /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(asset(req));
});
