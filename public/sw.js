/* NextRando service worker.
 * Strategy:
 *  - App shell (/, offline page, manifest, icons): precached on install.
 *  - Navigations: network-first, fall back to cached "/" then /offline.html.
 *  - /_next/static/* (content-hashed, immutable): cache-first.
 *  - Other same-origin static assets (icons, images, fonts): stale-while-revalidate.
 *  - /api/* and /socket.io/* : never intercepted for caching (live chat data).
 * Updates: bump VERSION to invalidate. A waiting worker activates when the
 * page posts { type: "SKIP_WAITING" } (ServiceWorkerRegister does this).
 */
const VERSION = "v2"; // v2 = NextRando rebrand (new shell/icons)
const SHELL_CACHE = `nextrando-shell-${VERSION}`;
const STATIC_CACHE = `nextrando-static-${VERSION}`;
const RUNTIME_CACHE = `nextrando-runtime-${VERSION}`;
const CURRENT_CACHES = [SHELL_CACHE, STATIC_CACHE, RUNTIME_CACHE];

const PRECACHE_URLS = [
  "/",
  "/offline.html",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/icons/icon-96.png",
  "/brand/logo-mark.svg",
  "/brand/favicon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      // Add one by one so a single failure never blocks installation.
      Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url)))
    )
  );
  // No skipWaiting() here: activation is driven by the page (SKIP_WAITING
  // message) so an open chat is never swapped mid-session without consent
  // of the registration code.
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("nextrando-") && !CURRENT_CACHES.includes(key))
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

async function networkFirstNavigation(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    // Keep a fresh copy of the app shell for offline launches.
    if (response.ok && new URL(request.url).pathname === "/") {
      cache.put("/", response.clone());
    }
    return response;
  } catch {
    const cachedShell = await cache.match("/", { ignoreSearch: true });
    if (cachedShell) return cachedShell;
    const offline = await cache.match("/offline.html");
    if (offline) return offline;
    return new Response("You are offline.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Live data: never cache, never serve stale.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/socket.io/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  if (
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/offline.html" ||
    ["image", "font", "style", "script"].includes(request.destination)
  ) {
    event.respondWith(staleWhileRevalidate(request, RUNTIME_CACHE));
  }
});
