// Garde l'appli sur le téléphone pour l'utiliser sans internet. Changer le numéro à chaque mise à jour.
const CACHE = "haala-3";
const FICHIERS = ["./", "index.html", "style.css", "donnees.js", "zip.js", "app.js", "manifest.webmanifest", "icone.svg", "icone-512.png", "icone-180.png", ...["latin", "latin-ext"].flatMap(j => [400, 700].map(g => `polices/andika-${j}-${g}-normal.woff2`))];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(f => new Request(f, {cache:"reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith("haala-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => { if (e.request.method === "GET") e.respondWith(caches.match(e.request, {ignoreSearch:true}).then(r => r || fetch(e.request))); });
