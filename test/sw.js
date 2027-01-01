// Garde l'appli sur le téléphone pour l'utiliser sans internet. Changer le numéro à chaque mise à jour.
const N = 13;
importScripts("medias.js?" + N); // le numéro évite de relire une ancienne copie
const TEST = /\/test\//.test(self.location.pathname), PREFIXE = TEST ? "test-haala-" : "haala-";
const CACHE = PREFIXE + N, SONS = PREFIXE + "medias"; // images et sons : gardés d'une version à l'autre, app.js les complète un par un
// L'essentiel : avec lui, l'appli s'ouvre et enregistre sans internet.
const ESSENTIEL = ["./", "index.html", "style.css", "donnees.js", "medias.js", "rnnoise.js", "rnnoise.wasm", "nettoyer.js", "zip.js", "app.js", "manifest.webmanifest", "icone-512.png", "icone-180.png", "polices/baloo-2-latin-800-normal.woff2",
  ...["latin", "latin-ext"].flatMap(j => [400, 700].map(g => `polices/andika-${j}-${g}-normal.woff2`))];
const pause = ms => new Promise(r => setTimeout(r, ms));
async function prendre(c, f) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(f + "?" + N, {cache:"reload"}); if (!r.ok) throw Error(r.status); return await c.put(f, r); }
    catch (e) { if (i === 4) throw e; await pause(1000 * 2 ** i); } // réseau faible : on insiste
  }
}
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(ESSENTIEL.map(f => prendre(c, f)))).then(() => self.skipWaiting())));

// Les anciennes versions rangeaient tout ensemble : on récupère leurs images et sons encore valables, sans retélécharger.
async function recuperer(nom) {
  const de = await caches.open(nom), vers = await caches.open(SONS);
  for (const [f, h] of Object.entries(MEDIAS)) {
    if (await vers.match(f + "?" + h)) continue;
    const r = await de.match(f, {ignoreSearch:true}); if (!r) continue;
    const s = [...new Uint8Array(await crypto.subtle.digest("SHA-256", await r.clone().arrayBuffer()))].map(x => x.toString(16).padStart(2, 0)).join("");
    await vers.put(f + "?" + s.slice(0, 8), r);
  }
}
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIXE) && k !== CACHE && k !== SONS) { await recuperer(k).catch(() => {}); await caches.delete(k); }
  await self.clients.claim();
})()));
async function repondre(q) {
  const u = new URL(q.url), ici = {ignoreSearch:true};
  if (u.searchParams.has("neuf")) return fetch(q); // demandé par app.js pour remplir la réserve
  let r = await (await caches.open(CACHE)).match(q.url, ici) || await (await caches.open(SONS)).match(q.url, ici);
  if (!r && q.mode === "navigate" && u.origin === self.location.origin) r = TEST || !/\/test(\/|$)/.test(u.pathname) ? await (await caches.open(CACHE)).match("index.html") : undefined;
  const m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.get("range") || "");
  if (!r || !m) return r || fetch(q);
  // Safari demande les sons par morceaux
  const b = await r.arrayBuffer(), a = +m[1], z = m[2] ? Math.min(+m[2], b.byteLength - 1) : b.byteLength - 1;
  return new Response(b.slice(a, z + 1), {status:206, headers:{"Content-Type":r.headers.get("Content-Type"), "Content-Range":`bytes ${a}-${z}/${b.byteLength}`, "Content-Length":z - a + 1, "Accept-Ranges":"bytes"}});
}
self.addEventListener("fetch", e => { if (e.request.method === "GET") e.respondWith(repondre(e.request)); });
