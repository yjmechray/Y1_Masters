// Offline-First Service Worker for Y1 Masters Study Hub
const CACHE_NAME = "y1-masters-20261226110535";
const CACHE_PREFIX = "y1-masters-";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./favicon.ico",
  "./icons/favicon-64.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./vendor/tailwind-3.4.17.js",
  "./engines/kiip-oral-main.html",
  "./data/KIIP/KIIP_Oral_Flashcards.json",
  "./engines/sequence-control-main.html",
  "./data/Sequence_Control/Sequence_Circuits_Meta.json",
  "./data/Sequence_Control/Sequence_Study_Decks.json",
  "./engines/org-thinking-main.html",
  "./data/Organizational_Behavior/Org_Behavior_Midterms.json",
  "./data/Organizational_Behavior/Org_Behavior_Finals.json",
  "./engines/basic-mechanics-main.html",
  "./data/Basic_Mechanics/Mech_Midterms_Reviewer.json",
  "./data/Basic_Mechanics/Mech_Finals_Reviewer.json",
  "./engines/autocad-y1-main.html",
  "./data/AutoCAD/AutoCAD_Midterms.json",
  "./data/AutoCAD/AutoCAD_Finals.json",
  "./engines/topik-2nd-sem-main.html",
  "./data/topikclass-data-set/vocabs_data.json",
  "./engines/mechatronics-main.html",
  "./data/Mechatronics/Mechatronics_Midterms.json",
  "./data/Mechatronics/Mechatronics_Finals.json",
  "./data/Mechatronics/Mechatronics_Glossary.json",
  "./engines/machine-shop-main.html",
  "./data/Machine_Shop/Manufacturing_Finals.json",
  "./engines/sequence-emu-3d/favicon.png",
  "./engines/sequence-emu-3d/index.html",
  "./engines/sequence-emu-3d/assets/Scene--96zBC8K.js",
  "./engines/sequence-emu-3d/assets/index-CBYoGAET.css",
  "./engines/sequence-emu-3d/assets/index-Cy_Gd_st.js",
  "./engines/sequence-emu-3d/assets/yeungjin-university-CJQViZqC.png",
  "./engines/sequence-emu-3d/assets/yju-global-engineering-BC_QlrVI.png",
  "./data/maia_inbox.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(
      PRECACHE_URLS.map(async (u) => {
        const resp = await fetch(new Request(u, { cache: "no-cache" }));
        if (!resp || !resp.ok) throw new Error("Precache failed: " + u);
        await cache.put(u, resp);
      })
    );
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const stale = keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME);
    await Promise.all(stale.map((k) => caches.delete(k)));
    await self.clients.claim();
    if (stale.length > 0) {
      const winClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of winClients) {
        try {
          client.postMessage({ type: "SW_UPGRADED", cacheName: CACHE_NAME });
          if (typeof client.navigate === "function") {
            await client.navigate(client.url);
          }
        } catch (_) {}
      }
    }
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never cache live GitHub raw sync requests in SW (Hub stores those in IndexedDB)
  if (url.hostname === "raw.githubusercontent.com") {
    return;
  }

  if (url.origin === self.location.origin) {
    const isHtmlDoc =
      req.mode === "navigate" ||
      url.pathname.endsWith(".html") ||
      url.pathname.endsWith("/");

    // HTML shells & engines: Network-First (bypassing stale HTTP cache) with instant offline Cache fallback
    if (isHtmlDoc) {
      event.respondWith(
        fetch(new Request(req, { cache: "no-cache" }))
          .then((resp) => {
            if (resp && resp.ok) {
              const copy = resp.clone();
              const cleanUrl = url.origin + url.pathname;
              caches.open(CACHE_NAME).then((c) => c.put(cleanUrl, copy));
            }
            return resp;
          })
          .catch(() =>
            caches.match(req, { ignoreSearch: true }).then((cached) => {
              if (cached) return cached;
              if (req.mode === "navigate") return caches.match("./index.html");
              return new Response("Offline", { status: 503, statusText: "Offline" });
            })
          )
      );
      return;
    }

    // Static bundles, icons, and datasets: instant Cache-First with clean query-string fallback
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return resp;
        }).catch(() => new Response("Offline", { status: 503, statusText: "Offline" }));
      })
    );
  }
});
