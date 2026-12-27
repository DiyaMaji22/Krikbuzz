const CACHE = "krikbuzz-v11";
const OFFLINE = ["/", "/manifest.json", "/icon.svg", "/api/matches"];

function putInCache(request, response) {
  if (!response.ok) return Promise.resolve();
  const copy = response.clone();
  return caches
    .open(CACHE)
    .then((cache) => cache.put(request, copy))
    .catch(() => {});
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.allSettled(OFFLINE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;

  // Immutable Vite-hashed bundles: cache-first for snappy offline shell loading
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(event.request).then(
        (hit) =>
          hit ||
          fetch(event.request)
            .then((response) => {
              event.waitUntil(putInCache(event.request, response));
              return response;
            })
            .catch(() => Response.error()),
      ),
    );
    return;
  }

  if (!OFFLINE.includes(url.pathname)) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        event.waitUntil(putInCache(event.request, response));
        return response;
      })
      .catch(
        async () =>
          (await caches.match(event.request)) ??
          (event.request.mode === "navigate" && url.pathname === "/"
            ? await caches.match("/", { ignoreSearch: true })
            : undefined) ??
          Response.error(),
      ),
  );
});

self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("Wicket!", {
      body: event.data?.text() || "A wicket just fell — tap to watch live.",
      icon: "/icon.svg",
      badge: "/icon.svg",
      tag: "wicket",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => client.url.startsWith(self.location.origin));
      if (existing) return existing.focus();
      return self.clients.openWindow("/");
    }),
  );
});
