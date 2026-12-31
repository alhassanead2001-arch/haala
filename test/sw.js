// Garde l'appli sur le téléphone pour l'utiliser sans internet. Changer le numéro à chaque mise à jour.
const N = 12;
importScripts("donnees.js?" + N); // le numéro évite de relire une ancienne copie
const TEST = /\/test\//.test(self.location.pathname), PREFIXE = TEST ? "test-haala-" : "haala-";
const CACHE = PREFIXE + N;
const FICHIERS = ["./", "index.html", "style.css", "donnees.js", "rnnoise.js", "rnnoise.wasm", "nettoyer.js", "zip.js", "app.js", "manifest.webmanifest", "icone-512.png", "icone-180.png", "polices/baloo-2-latin-800-normal.woff2",
  ...["latin", "latin-ext"].flatMap(j => [400, 700].map(g => `polices/andika-${j}-${g}-normal.woff2`)),
  ...["quatre", "famille", "perso", "verifier", "jeu", ...THEMES.map(t => t[0])].map(n => `images/${n}.webp`),
  ...["bienvenue", "but", "accord", "bravo", "langue", ...LANGUES.map(l => "l-" + l[0]), ...PHRASES.map(p => p.id)].map(n => `sons/${n}.mp3`)];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(f => new Request(f, {cache:"reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith(PREFIXE) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
async function repondre(q) {
  const r = await caches.match(q.url, {ignoreSearch:true, cacheName:CACHE});
  const m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.get("range") || "");
  if (!r || !m) return r || fetch(q);
  // Safari demande les sons par morceaux
  const b = await r.arrayBuffer(), a = +m[1], z = m[2] ? Math.min(+m[2], b.byteLength - 1) : b.byteLength - 1;
  return new Response(b.slice(a, z + 1), {status:206, headers:{"Content-Type":r.headers.get("Content-Type"), "Content-Range":`bytes ${a}-${z}/${b.byteLength}`, "Content-Length":z - a + 1, "Accept-Ranges":"bytes"}});
}
self.addEventListener("fetch", e => { if (e.request.method === "GET") e.respondWith(repondre(e.request)); });
