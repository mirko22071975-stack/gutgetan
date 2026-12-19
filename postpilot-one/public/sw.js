/* PostPilot One – Service Worker
 * - Macht die App installierbar.
 * - Nimmt über die Teilen-Funktion (Web Share Target, derzeit v. a. Android/Chrome) geteilte Dateien an,
 *   legt sie lokal im Cache ab und öffnet den Schnellmodus, der sie hochlädt.
 * - Cacht bewusst KEINE angemeldeten Seiten oder Medien (Schutz nicht veröffentlichter Inhalte).
 */
const STATIC = "pp-static-v1";
const SHARE = "pp-share-target";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(STATIC).then((c) => c.addAll(["/manifest.webmanifest", "/icons/icon.svg", "/icons/icon-192.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== STATIC && k !== SHARE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === "POST" && url.pathname === "/share-target") {
    e.respondWith((async () => {
      const form = await e.request.formData();
      const cache = await caches.open(SHARE);
      for (const k of await cache.keys()) await cache.delete(k);
      const text = [form.get("title"), form.get("text"), form.get("url")].filter(Boolean).join("\n");
      if (text) await cache.put("/share-target/text", new Response(text));
      let i = 0;
      for (const f of form.getAll("media")) {
        if (typeof f === "string") continue;
        await cache.put(`/share-target/file-${i++}`, new Response(f, { headers: { "content-type": f.type, "x-file-name": encodeURIComponent(f.name) } }));
      }
      return Response.redirect("/create?mode=quick&shared=1", 303);
    })());
    return;
  }
  if (e.request.method === "GET" && url.origin === location.origin && (url.pathname.startsWith("/icons/") || url.pathname === "/manifest.webmanifest")) {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
  }
});
