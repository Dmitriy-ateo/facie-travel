const CACHE_NAME = "facie-pwa-v3";
const OFFLINE_ASSETS = [
  "/manifest.webmanifest",
  "/brand/facie_logo_hd_transparent.png",
  "/brand/facie_app_icon_512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(OFFLINE_ASSETS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never cache dynamic API endpoints, affiliate redirects (/api/go/), or payment links (/api/pay/)
  if (url.pathname.startsWith("/api/")) return;

  const isNavigation =
    request.mode === "navigate" ||
    request.headers.get("accept")?.includes("text/html") ||
    request.headers.has("rsc");

  // Network-first for HTML & Next.js RSC navigations so new deployments render immediately,
  // falling back to cache only when offline.
  if (isNavigation) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then(
            (cached) =>
              cached ||
              new Response("You appear to be offline and this page is not cached yet.", {
                status: 503,
                headers: { "Content-Type": "text/plain; charset=utf-8" },
              })
          )
        )
    );
    return;
  }

  // Stale-while-revalidate for static assets & images
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(
          () =>
            cached ||
            new Response("You appear to be offline and this asset is not cached yet.", {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            })
        );

      return cached || networkFetch;
    })
  );
});

self.addEventListener("push", (event) => {
  let data = { title: "Facie Travel", body: "New trip update", url: "/dashboard" };
  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        data = { ...data, ...parsed };
      }
    } catch {
      data.body = event.data.text() || data.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title || "Facie Travel", {
      body: data.body || "Check your trip room for the latest update.",
      icon: "/brand/facie_app_icon_512.png",
      badge: "/brand/facie_icon_hd_transparent.png",
      data: { url: data.url || "/dashboard" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = event.notification.data?.url;
  const targetUrl =
    typeof rawUrl === "string" && rawUrl.startsWith("/") && !rawUrl.startsWith("//")
      ? rawUrl
      : "/dashboard";
  event.waitUntil(self.clients.openWindow(targetUrl));
});
