const cacheName = "atlas-71b81730a3dd"
const paths = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"]
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(paths))
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith("atlas-") && k !== cacheName).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
)
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url)
  if (u.origin !== self.location.origin || !paths.includes(u.pathname)) return
  e.respondWith(fetch(e.request).catch(() => caches.match(u.pathname)))
})
