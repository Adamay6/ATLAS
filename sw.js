const cacheName = "atlas-8be011ac94e7"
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
  if (u.origin !== self.location.origin) return
  if (u.pathname === "/ml/voice_status" && e.request.method === "POST") {
    e.respondWith(fetch(e.request).catch(() => Response.json({ available: false, voices: [] })))
    return
  }
  if (u.pathname === "/ml/status" && e.request.method === "POST") {
    e.respondWith(
      fetch(e.request).catch(() => Response.json({ online: false, encoders: [], schema: 2 })),
    )
    return
  }
  if (!paths.includes(u.pathname)) return
  e.respondWith(fetch(e.request).catch(() => caches.match(u.pathname)))
})
