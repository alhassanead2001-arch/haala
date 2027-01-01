{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const parId = new Map(PHRASES.map(p => [p.id, p]));
const plat = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const simple = t => plat(t).replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim().replace(/^(l|les?|la|une?|des|du) (?=.)/, ""); // « L'eau. » → « eau »
// Mots demandés par les gens : leur id est « mot:Le mot »
const motOk = id => /^mot:\S.{0,59}$/.test(id);
function ajouterMot(texte) {
  const fr = texte.trim().replace(/\s+/g, " ").slice(0, 60), id = "mot:" + fr;
  if (!motOk(id)) return null;
  const deja = parId.get(id) || PHRASES.find(p => p.theme !== "raconter" && simple(p.fr) === simple(fr));
  if (deja) return deja;
  const p = {id, theme:"mots", fr}; PHRASES.push(p); parId.set(id, p); return p;
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
// Version test (…/test/) : ses voix et ses réglages sont à part, l'appli installée n'est pas touchée.
const TEST = /\/test\//.test(location.pathname), NOM = TEST ? "haala-test" : "haala";
const JOUER = '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>';

/* Stockage sur le téléphone ; en mémoire seulement si le navigateur le refuse */
let base = null;
const ouvrir = () => new Promise(ok => {
  try {
    const r = indexedDB.open(NOM, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("voix", {keyPath:"id"}); r.result.createObjectStore("gens", {keyPath:"id"}); };
    r.onsuccess = () => { base = r.result; ok(); };
    r.onerror = r.onblocked = () => ok();
  } catch { ok(); }
});
const op = (table, mode, f) => new Promise((ok, non) => {
  const t = base.transaction(table, mode), r = f(t.objectStore(table));
  t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => non(t.error);
});
const lireTout = t => base ? op(t, "readonly", s => s.getAll()) : Promise.resolve([]);
const ecrire = (t, o) => base ? op(t, "readwrite", s => s.put(o)) : Promise.resolve();
const effacer = (t, id) => base ? op(t, "readwrite", s => s.delete(id)) : Promise.resolve();

/* Langues : une langue ajoutée à la main a pour id « autre:Son nom » */
const parLangue = new Map(LANGUES.map(l => [l[0], l])), AUTRES = ["autres", "Autres langues", [], "#6a3fd0"];
const nomL = id => parLangue.get(id)?.[1] || id.slice(6), bas = id => nomL(id).toLocaleLowerCase("fr");
const langueOk = id => parLangue.has(id) || /^autre:\S.{0,39}$/.test(id);
const regionDe = id => REGIONS.find(r => r[2].includes(id)) || AUTRES, teinte = id => regionDe(id)[3];
const langues = () => [...new Set([...parLangue.keys(), ...voix.map(v => v.langue), etat.langue].filter(Boolean))];

let voix = [], gens = [], moi = null, dl = null;
const memo = (() => { try { return JSON.parse(localStorage[NOM] || "{}"); } catch { return {}; } })();
const etat = {vue:"accueil", theme:"images", item:PHRASES[0].id, moi:null, langue:null, ...memo};
if (etat.langue && !langueOk(etat.langue)) etat.langue = null;
for (const m of Array.isArray(etat.mots) ? etat.mots : []) ajouterMot(String(m));
if (!parId.has(etat.item)) etat.item = PHRASES[0].id;
etat.theme = parId.get(etat.item).theme;
const retenir = () => { try { localStorage[NOM] = JSON.stringify(etat); } catch {} };

let tAvis;
const avis = t => { $("avis").textContent = t; $("avis").hidden = false; clearTimeout(tAvis); tAvis = setTimeout(() => $("avis").hidden = true, 4500); };

/* Sons. « Telephone » n'existe que dans l'appli Android (voir android/). */
const tel = window.Telephone;
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const taire = () => { try { tel ? tel.taire() : speechSynthesis.cancel(); } catch {} };
const lecteur = new Audio(); let url;
function jouerSon(audio, type) {
  taire(); lecteur.onended = null;
  if (url) URL.revokeObjectURL(url);
  lecteur.src = url = URL.createObjectURL(new Blob([audio], {type}));
  lecteur.play().catch(e => e.name !== "AbortError" && avis("Ce téléphone ne peut pas lire cette voix."));
}
const jouer = v => jouerSon(v.audio, v.type);
// Voix ElevenLabs dans sons/ ; à défaut, la voix du téléphone.
const parler2 = texte => {
  if (tel) return tel.lire(texte);
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(texte); u.lang = "fr-FR"; speechSynthesis.speak(u);
};
function dire(nom, texte) {
  if (motOk(nom)) { taire(); lecteur.pause(); lecteur.onended = null; return parler2(texte); }
  taire(); lecteur.onended = null; lecteur.src = `sons/${nom}.mp3`;
  lecteur.play().catch(e => {
    if (e.name === "AbortError" || !texte) return;
    parler2(texte);
  });
}

/* À quoi sert la voix : montré à la première ouverture, puis depuis l'accueil */
const but = () => { $("but").showModal(); $("but").scrollTop = 0; $("b-titre").focus(); };
$("b-lire").onclick = () => dire("but", [...document.querySelectorAll("#but h2, #but p")].map(e => e.textContent).join(" "));
$("b-ok").onclick = () => $("but").close();
$("but").onclose = () => {
  etat.but = 2; retenir(); lecteur.pause(); taire();
  if (!etat.langue) { choixLangue(); dire("bienvenue", "Bienvenue sur Beau 4\u00a0! Choisis ta région, touche le micro, et parle\u00a0!"); }
};

/* Accueil */
const MISSION = 5, COULEUR = {images:"#d96b00", compter:"#2f5fe8", saluer:"#0b8f5e", sante:"#dc2f4b", champ:"#5a870c", ecole:"#7a45e0", raconter:"#a8441a", mots:"#0b7f95"};
const jour = d => { d = new Date(d); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime(); };
const miennes = () => voix.filter(v => v.personne === moi?.id);
const ici = () => voix.filter(v => v.langue === etat.langue); // voix de la langue choisie
const duJour = () => miennes().filter(v => jour(v.date) === jour(Date.now())).length;
function serie() {
  const j = new Set(miennes().map(v => jour(v.date))), d = new Date(jour(Date.now()));
  if (!j.has(d.getTime())) d.setDate(d.getDate() - 1);
  let n = 0; while (j.has(d.getTime())) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
/* Le 4 des régions : gris au départ, chaque voix gardée sur ce téléphone fait monter la couleur de sa région */
const PLEIN = 25, nVoix = r => voix.filter(v => regionDe(v.langue) === r).length;
const quatre = plein => `<div class="quatre" aria-hidden="true"><img src="images/quatre.webp" alt="" width="800" height="800"${plein ? ' class="plein4"' : ""}>${REGIONS.map(r => { const f = Math.min(1, nVoix(r) / PLEIN); return `<span class="z-${r[0]}" data-r="${r[0]}">${plein || !f ? "" : `<img src="images/quatre.webp" alt="" style="clip-path:inset(${f < 1 ? r[5] - f * (r[5] - r[4]) : 0}% 0 0)">`}</span>`; }).join("")}</div>`;
const pays = () => { const n = REGIONS.filter(r => nVoix(r) >= PLEIN).length; return `<div class="pays" id="a-pays"><h3>${n === 4 ? "La Guinée est en couleurs\u00a0!" : "Colore la Guinée"}</h3><p>${PLEIN} voix sur ce téléphone colorent une région.</p><div>${quatre()}<div class="legende">${REGIONS.map(r => `<button type="button" data-r="${r[0]}" style="--t:${r[3]}" ${r === regionDe(etat.langue) ? 'aria-current="true"' : ""}><b>${r[1]}</b><span>${nVoix(r)} voix</span></button>`).join("")}</div></div></div>`; };
const tuileL = id => { const n = voix.filter(v => v.langue === id).length; return `<button type="button" data-l="${esc(id)}" style="--t:${teinte(id)}" aria-pressed="${id === etat.langue}"><b>${esc(nomL(id))}</b><span>${n ? `${n} voix` : "À commencer"}</span></button>`; };
function accueil() {
  const n = duJour(), s = serie(), att = ici().filter(v => v.statut === "attente").length, ok = ici().filter(v => v.statut === "ok").length, L = bas(etat.langue);
  $("v-accueil").innerHTML = `<div class="hero"><div><h2>${`Salut ${esc(moi?.nom || "")}`.trim()}\u00a0!</h2><p>Apprends dans ta langue, ou prête ta voix aux autres.</p><button class="pastille" id="a-but" type="button">Comment\u00a0?</button></div><img src="images/perso.webp" alt="Un homme en boubou indigo parle dans un micro et salue de la main" width="1010" height="720"></div>
   <div class="duo" id="a-duo"><button type="button" data-v="apprendre" style="--t:var(--nuit)"><img src="images/ecole.webp" alt="" width="72" height="72"><b>J'apprends</b><span>Écoute, touche, teste-toi</span></button><button type="button" data-v="parler" style="--t:#0b7f56"><img src="images/raconter.webp" alt="" width="72" height="72"><b>Je prête ma voix</b><span>Enregistre en ${esc(L)}</span></button></div>
   <button class="mission" id="a-mission" type="button"><span><b>${n >= MISSION ? "Mission du jour réussie" : "Mission du jour"}</b><span>${n >= MISSION ? `${n} voix aujourd'hui. Continue si tu veux\u00a0!` : `Dis ${MISSION} phrases en ${esc(L)}`}</span><span class="jauge"><i style="width:${Math.min(100, n / MISSION * 100)}%"></i></span></span><strong>${Math.min(n, MISSION)}/${MISSION}</strong></button>
   ${pays()}
   <ul class="stats"><li><b>${miennes().length}</b>mes voix</li><li><b>${s}</b>jour${s > 1 ? "s" : ""} de suite</li><li><b>${ok}</b>validée${ok > 1 ? "s" : ""}</li></ul>
   ${att ? `<button class="bandeau" id="a-verif" type="button"><img src="images/verifier.webp" alt="" width="64" height="64"><span><b>${att} voix à vérifier</b><span>Écoute et dis si c'est bien dit</span></span></button>` : ""}
   ${miennes().length >= MISSION ? `<button class="bandeau" id="a-carte" type="button"><img src="icone-180.png" alt="" width="60" height="60"><span><b>Ma carte à partager</b><span>Montre que tu portes ta langue</span></span></button>` : ""}
   <h3>Nos langues</h3>
   <div class="bande" id="a-langues">${[...langues()].sort((a, b) => (b === etat.langue) - (a === etat.langue) || (regionDe(b) === regionDe(etat.langue)) - (regionDe(a) === regionDe(etat.langue))).slice(0, 8).map(id => tuileL(id)).join("")}<button type="button" class="toutes" data-l="">Toutes les langues</button></div>
   <h3>Prête ta voix par thème</h3>
   <div class="tuiles">${THEMES.map(([id, t]) => { const l = PHRASES.filter(p => p.theme === id); if (!l.length) return ""; const f = l.filter(p => faite(p.id)).length; return `<button type="button" data-t="${id}" style="--t:${COULEUR[id]}"><img src="images/${id}.webp" alt="" width="84" height="84"><b>${t}</b><span>${f} sur ${l.length}</span><span class="jauge"><i style="width:${f / l.length * 100}%"></i></span></button>`; }).join("")}
   <button type="button" data-jeu style="--t:#9a6a00"><img src="images/jeu.webp" alt="" width="84" height="84"><b>Jeu d'écoute</b><span>Trouve la bonne image</span></button></div>`;
  $("a-but").onclick = but;
  $("a-duo").onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.v === "parler") ouvrirTheme(parId.get(etat.item).theme); vue(b.dataset.v); };
  $("a-langues").onclick = e => { const b = e.target.closest("button"); if (b) b.dataset.l ? parlerEn(b.dataset.l) : choixLangue(); };
  $("a-pays").onclick = e => { const r = e.target.closest("[data-r]"); if (r) choixLangue(r.dataset.r); };
  if ($("a-carte")) $("a-carte").onclick = carte;
  $("a-mission").onclick = () => { ouvrirTheme(parId.get(etat.item).theme); vue("parler"); };
  if ($("a-verif")) $("a-verif").onclick = () => vue("verifier");
  document.querySelector(".tuiles").onclick = e => { const b = e.target.closest("button"); if (!b) return; if ("jeu" in b.dataset) return vue("apprendre"); ouvrirTheme(b.dataset.t); vue("parler"); };
}
function feter() {
  $("f-texte").textContent = `${MISSION} voix aujourd'hui. Merci\u00a0! Tes voix aideront d'autres à apprendre en ${bas(etat.langue)}.`;
  document.querySelector(".confettis").innerHTML = Array.from({length:36}, (_, i) => `<i style="left:${Math.random() * 100}%;background:${Object.values(COULEUR)[i % 7]};animation-delay:${(Math.random() * .8).toFixed(2)}s"></i>`).join("");
  $("fete").showModal(); dire("bravo", "Bravo\u00a0! Mission accomplie\u00a0!");
}
$("f-ok").onclick = () => { $("fete").close(); vue("accueil"); };
$("f-carte").onclick = () => { $("f-ok").onclick(); carte(); };

/* Carte à partager : une image avec le prénom, la langue et le nombre de voix. Rien d'autre ne sort du téléphone. */
let image = null, imageUrl;
async function carte() {
  const r = regionDe(etat.langue), n = miennes().filter(v => v.langue === etat.langue).length, L = nomL(etat.langue), nom = moi?.nom || "Moi";
  if (!n) return avis(`Dis d'abord une phrase en ${bas(etat.langue)}.`);
  const c = document.createElement("canvas"), x = c.getContext("2d"), q = new Image(); c.width = 1080; c.height = 1350; q.src = "images/quatre.webp";
  try { await Promise.all([q.decode(), document.fonts.load("800 90px Baloo", nom + L), document.fonts.load("400 40px Andika", nom + L)]); } catch { return avis("La carte n'a pas pu être créée."); }
  x.fillStyle = r[3]; x.fillRect(0, 0, 1080, 1350); x.textAlign = "center";
  x.strokeStyle = "rgba(255,255,255,.12)"; x.lineWidth = 7;
  for (let i = 0; i < 7; i++) for (let j = 0; j < 9; j++) for (const k of [1, .45]) { const a = i * 180, b = j * 180 - 20, w = 60 * k, h = 76 * k; x.beginPath(); x.moveTo(a, b - h); x.lineTo(a + w, b); x.lineTo(a, b + h); x.lineTo(a - w, b); x.closePath(); x.stroke(); }
  x.fillStyle = "#1b278e"; x.beginPath(); x.arc(540, 420, 372, 0, 7); x.fill(); x.drawImage(q, 180, 60, 720, 720);
  const ligne = (t, y, taille, police, coul) => { x.fillStyle = coul; do x.font = `${police === "Baloo" ? 800 : 400} ${taille}px ${police}, Andika, sans-serif`; while (x.measureText(t).width > 960 && (taille -= 4) > 24); x.fillText(t, 540, y); };
  ligne(nom, 905, 92, "Baloo", "#fff");
  ligne(`porte le ${bas(etat.langue)}`, 1010, 92, "Baloo", "#ffd23f");
  ligne(`${r === AUTRES ? "" : r[1] + ", "}${n} voix donnée${n > 1 ? "s" : ""}`, 1090, 46, "Andika", "#fff");
  x.fillStyle = "#fff"; x.fillRect(0, 1170, 1080, 180);
  ligne("Beau 4", 1258, 76, "Baloo", "#1b278e"); ligne("Ma voix aide à apprendre", 1318, 40, "Andika", "#1b278e");
  image = await new Promise(ok => c.toBlob(ok, "image/png")); if (!image) return avis("La carte n'a pas pu être créée.");
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  $("g-image").src = imageUrl = URL.createObjectURL(image); $("g-image").alt = `${nom} porte le ${bas(etat.langue)}, ${n} voix`;
  $("g-ok").hidden = !!tel; $("g-info").textContent = tel ? "Fais une capture d'écran pour la partager." : "Seule cette image est partagée, jamais ta voix.";
  $("partage").showModal(); $("g-titre").focus();
}
$("g-fermer").onclick = () => $("partage").close();
$("g-ok").onclick = async () => {
  const f = new File([image], "beau-4.png", {type:"image/png"});
  try {
    if (dl) await dl.save({filename:f.name, data:image});
    else if (navigator.canShare?.({files:[f]})) await navigator.share({files:[f]});
    else { const a = document.createElement("a"); a.href = imageUrl; a.download = f.name; a.click(); }
  } catch (e) { if (e.name !== "AbortError" && e.code !== "declined") avis("Le partage a échoué. Fais une capture d'écran."); }
};

/* Parler */
let ambiance = "", flux, enreg, morceaux, debut, tic, essai = null, ctx, demande = false, travail = 0, tour = 0;
const MAX = () => parId.get(etat.item).theme === "raconter" ? 120 : 20;
const faite = id => voix.some(v => v.item === id && v.personne === moi?.id && v.langue === etat.langue && v.statut !== "non");
const refusee = id => !faite(id) && voix.filter(v => v.item === id && v.personne === moi?.id && v.langue === etat.langue).pop();
const liste = () => PHRASES.filter(p => p.theme === etat.theme);
function parler() {
  const p = parId.get(etat.item), l = liste();
  $("themes").innerHTML = THEMES.map(([id, n]) => { const x = PHRASES.filter(q => q.theme === id); if (!x.length) return ""; return `<button type="button" data-t="${id}" aria-pressed="${id === etat.theme}">${n} ${x.filter(q => faite(q.id)).length}/${x.length}</button>`; }).join("");
  $("dessin").innerHTML = p.svg || `<img src="images/${p.theme}.webp" alt="" width="220" height="220">`; $("carte").style.setProperty("--t", COULEUR[p.theme]); $("phrase").textContent = p.fr;
  $("consigne").textContent = travail ? "Je prépare ta voix…" : essai ? essai.couvert ? "Le bruit couvre ta voix. Rapproche le téléphone ou change de place, puis refais." : essai.filtre ? "Bruit réduit. Écoute, c'est bon\u00a0?" : essai.net ? "Écoute\u00a0: on entend seulement ta voix\u00a0?" : essai.muet ? "On t'entend mal. Rapproche le téléphone et refais." : "Écoute ta voix. C'est bon\u00a0?" : faite(p.id) ? "Déjà dite. Passe à la suivante ou refais-la." : refusee(p.id) ? `À refaire${refusee(p.id).raison === "bruit" ? " : il y avait du bruit" : ""}. Touche le micro.` : `Touche le micro et dis-le en ${bas(etat.langue)}.`;
  document.querySelector(".micro").hidden = !!essai || !!travail; $("relire").hidden = !essai; $("onde").classList.toggle("vide", !travail); $("onde").classList.toggle("travail", !!travail);
  $("ecrire").textContent = `Écrire la phrase en ${bas(etat.langue)} (facultatif)`; $("lettres").innerHTML = [...(parLangue.get(etat.langue)?.[3] || LETTRES)].map(c => `<button type="button">${c}</button>`).join("");
  $("relire").classList.toggle("refais", !!essai && (essai.couvert || essai.muet)); $("garder").textContent = essai?.couvert || essai?.muet ? "Garder quand même" : "Garder";
  if (essai || travail) voyant();
  if (essai) $("secours").hidden = true;
  $("prec").disabled = $("suiv").disabled = l.length < 2;
  retenir();
}
function aller(id) { if (enreg || demande) return; insiste = false; voyant(); essai = null; travail = 0; tour++; etat.item = id; etat.theme = parId.get(id).theme; lecteur.pause(); parler(); }
const bouger = d => { const l = liste(), i = l.findIndex(p => p.id === etat.item); aller(l[(i + d + l.length) % l.length].id); };
function ouvrirTheme(t) { const l = PHRASES.filter(p => p.theme === t); aller((l.find(p => !faite(p.id)) || l[0]).id); }
$("themes").onclick = e => { const t = e.target.closest("button")?.dataset.t; if (t && !enreg && !demande) ouvrirTheme(t); };
$("prec").onclick = () => bouger(-1); $("suiv").onclick = () => bouger(1);
$("lire").onclick = () => { if (!enreg && !demande) dire(etat.item, parId.get(etat.item).fr); };

$("onde").innerHTML = "<i></i>".repeat(28);
async function montrerEssai(brut, typeBrut, duree) {
  if (duree < .4) return avis("Trop court. Appuie une fois, parle, puis appuie encore pour arrêter.");
  const jeton = ++tour; travail = 1; parler();
  let net = null, h = null;
  try { net = await nettoyer(brut); } catch (e) { console.warn("Nettoyage impossible", e); }
  const bon = net?.voix;
  try { h = await barres(bon ? net.audio : brut); } catch {}
  if (jeton !== tour) return;
  travail = 0;
  essai = {brut, typeBrut, dureeBrut:duree, net:!!bon, muet:!!net && !bon, filtre:!!bon && net.filtre, couvert:!!bon && net.ecart < COUVERT, ...(bon && {ecart:net.ecart}), ...(bon ? {audio:net.audio, type:net.type, duree:net.duree} : {audio:brut, type:typeBrut, duree})};
  $("texte").value = ""; $("barres").innerHTML = (h || Array(44).fill(.3)).map(v => `<i style="height:${Math.round(v * 100)}%"></i>`).join("");
  $("choix").hidden = !essai.filtre; choisirSon("net", false);
  parler(); $("garder").scrollIntoView({block:"nearest"});
}
let son = "net";
function choisirSon(c, lire = true) {
  son = c; for (const b of $("choix").children) b.setAttribute("aria-pressed", b.dataset.c === c);
  if (lire) ecouterEssai();
}
const ecouterEssai = () => son === "brut" ? jouerSon(essai.brut, essai.typeBrut) : jouerSon(essai.audio, essai.type);
$("ecouter").innerHTML = JOUER; $("ecouter").onclick = ecouterEssai;
$("choix").onclick = e => { const c = e.target.closest("button")?.dataset.c; if (c) choisirSon(c); };
lecteur.ontimeupdate = () => { if (!essai) return; const p = lecteur.duration > 0 && isFinite(lecteur.duration) ? lecteur.currentTime / lecteur.duration : 0; [...$("barres").children].forEach((b, i, l) => b.classList.toggle("lu", i / l.length < p)); };
/* Avant de parler, on écoute l'endroit : le voyant dit s'il y a du bruit. */
const VOYANT = {ecoute:"Chut… Mets le téléphone à une main de ta bouche.", calme:"C'est calme. Parle !", moyen:"Un peu de bruit. Parle plus près !", inconnu:"Parle maintenant !", fort:"Trop de bruit. Change de place, ou retouche le micro pour parler quand même."};
function voyant(n) { $("voyant").hidden = !n; $("consigne").hidden = !!n; if (n) { $("voyant").dataset.n = n; $("voyant").lastElementChild.textContent = VOYANT[n]; montrerMicro(); } }
const montrerMicro = () => document.querySelector(".micro").scrollIntoView({block:"nearest"});
let insiste = false, annule = false;
const fermer = () => { flux?.getTracks().forEach(t => t.stop()); flux = null; ctx?.close().catch(() => {}); ctx = null; };
const attendre = ms => new Promise(r => setTimeout(r, ms));
// Un seul filtre à la fois : au calme le micro reste naturel, dans le bruit on prend aussi celui du téléphone.
const micro = filtre => navigator.mediaDevices.getUserMedia({audio:{channelCount:1, echoCancellation:filtre && iphone, noiseSuppression:filtre, autoGainControl:filtre}});
// Niveau du bruit en dB : les instants les plus calmes, pour ne pas compter un mot dit trop tôt. null si on n'entend rien du tout.
async function mesurerBruit() {
  try {
    ctx = new AudioContext(); ctx.resume?.().catch(() => {});
    const an = ctx.createAnalyser(), t = new Float32Array(an.fftSize = 2048), l = [];
    ctx.createMediaStreamSource(flux).connect(an);
    await attendre(250); // le micro s'installe
    for (let i = 0; i < 16 && !annule; i++) { await attendre(50); an.getFloatTimeDomainData(t); const m = t.reduce((s, x) => s + x, 0) / t.length, e = t.reduce((s, x) => s + (x - m) ** 2, 0) / t.length; if (e > 0) l.push(10 * Math.log10(e)); }
    return l.length ? l.sort((a, b) => a - b)[Math.floor(l.length * .3)] : null;
  } catch { return null; }
}
const stop = () => { annule = true; if (enreg?.state === "recording") enreg.stop(); };
document.addEventListener("visibilitychange", () => { if (document.hidden) { stop(); lecteur.pause(); } });
$("rec").onclick = async () => {
  if (enreg) return stop();
  if (!permis()) return profil();
  if (demande) { annule = true; return; }
  if (travail) return;
  demande = true; annule = false;
  taire(); lecteur.pause();
  try {
    let lieu = "fort"; const fini = () => { fermer(); demande = false; $("rec").classList.remove("attend"); };
    if (!insiste) {
      flux = await micro(false);
      if (annule) return fini();
      voyant("ecoute"); $("rec").classList.add("attend");
      const db = await mesurerBruit();
      if (annule) { voyant(); fini(); return parler(); }
      lieu = db === null ? "inconnu" : db < -48 ? "calme" : db < -34 ? "moyen" : "fort";
      if (lieu === "fort") { fini(); insiste = true; voyant("fort"); return; }
    }
    if (lieu === "moyen" || lieu === "fort") { fermer(); flux = await micro(true); if (annule) { voyant(); fini(); return parler(); } }
    $("rec").classList.remove("attend"); if (!insiste) voyant(lieu); else voyant(); insiste = false; ambiance = lieu;
    const type = (iphone ? ["audio/mp4"] : ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"]).find(t => MediaRecorder.isTypeSupported(t));
    enreg = new MediaRecorder(flux, {...(type && {mimeType:type}), audioBitsPerSecond:64000});
  } catch (e) {
    fermer(); voyant(); $("rec").classList.remove("attend"); enreg = null; demande = false;
    $("secours").hidden = false;
    $("consigne").textContent = e.name === "NotFoundError" ? "Aucun micro trouvé sur cet appareil." : "Le micro est bloqué ici. Autorise-le dans le navigateur, ou utilise ce bouton :";
    return;
  }
  demande = false; $("secours").hidden = true;
  morceaux = [];
  enreg.ondataavailable = e => e.data.size && morceaux.push(e.data);
  enreg.onstop = async () => {
    const duree = (performance.now() - debut) / 1000, type = enreg.mimeType || "audio/webm";
    clearInterval(tic); fermer(); voyant();
    $("rec").classList.remove("on"); $("rec").setAttribute("aria-label", "Enregistrer");
    const b = await new Blob(morceaux).arrayBuffer(); enreg = null;
    parler(); b.byteLength ? montrerEssai(b, type, duree) : avis("Rien n'a été enregistré. Réessaie.");
  };
  enreg.start(); debut = performance.now();
  $("rec").classList.add("on"); $("onde").classList.remove("vide"); $("rec").setAttribute("aria-label", "Arrêter"); $("consigne").textContent = "Parle, puis appuie pour arrêter."; montrerMicro();
  let an, tab; const h = [];
  try { ctx ||= new AudioContext(); an = ctx.createAnalyser(); an.fftSize = 512; tab = new Float32Array(512); ctx.createMediaStreamSource(flux).connect(an); } catch {}
  const pas = () => {
    const s = (performance.now() - debut) / 1000; $("temps").textContent = Math.floor(s) + " s";
    if (an) { an.getFloatTimeDomainData(tab); const f = Math.max(0, Math.min(1, 1 + Math.log10(Math.max(...tab.map(Math.abs)) + 1e-6) * 20 / 42)); $("rec").style.setProperty("--son", f); h.push(f); [...$("onde").children].forEach((b, i, l) => b.style.height = Math.max(8, (h[h.length - l.length + i] || 0) * 100) + "%"); }
    if (s >= MAX()) stop();
  };
  pas(); tic = setInterval(pas, 100);
};
$("fichier").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  if (!moi) { e.target.value = ""; return profil(); }
  const audio = await f.arrayBuffer(); e.target.value = "";
  const a = new Audio(), u = URL.createObjectURL(f);
  a.onloadedmetadata = () => { URL.revokeObjectURL(u); montrerEssai(audio, f.type || "audio/mpeg", isFinite(a.duration) ? a.duration : 1); };
  a.onerror = () => { URL.revokeObjectURL(u); avis("Ce fichier audio ne peut pas être lu ici."); };
  a.src = u;
};
$("lettres").onclick = e => { const b = e.target.closest("button"), t = $("texte"); if (!b) return; t.setRangeText(b.textContent, t.selectionStart, t.selectionEnd, "end"); t.focus(); };
$("refaire").onclick = () => { essai = null; voyant(); lecteur.pause(); parler(); };
$("garder").onclick = async () => {
  if (!essai) return;
  const p = parId.get(etat.item), e = essai, {muet, couvert, filtre, ...a} = e; essai = null; lecteur.pause();
  if (son === "brut") Object.assign(a, {audio:a.brut, type:a.typeBrut, duree:a.dureeBrut, net:false});
  const v = {id:uid(), item:p.id, fr:p.fr, langue:etat.langue, pular:$("texte").value.trim(), ...a, date:new Date().toISOString(), personne:moi.id, nom:moi.nom, lieu:moi.lieu, genre:moi.voix, accord:moi.accord, statut:"attente", par:"", ambiance, sauve:false};
  try { await ecrire("voix", v); } catch { essai = e; parler(); return avis("Plus de place sur le téléphone. Libère de l'espace, puis appuie encore sur Garder."); }
  voix.push(v);
  const l = liste(), i = l.indexOf(p), suite = [...l.slice(i + 1), ...l.slice(0, i)].find(q => !faite(q.id));
  avis(suite ? "Voix gardée. Merci !" : "Thème terminé. Bravo !");
  suite ? aller(suite.id) : parler(); menu();
  if (duJour() === MISSION) feter();
};

/* Vérifier : de préférence la voix de quelqu'un d'autre */
const passees = new Set();
function verifier() {
  const v = ici().filter(v => v.statut === "attente" && !passees.has(v.id)).sort((a, b) => (a.personne === moi?.id) - (b.personne === moi?.id))[0];
  const s = $("v-verifier");
  if (!v) { s.innerHTML = `<img class="tete" src="images/verifier.webp" alt="" width="150" height="150"><h2>Rien à vérifier en ${esc(bas(etat.langue))}</h2><p>Enregistre des phrases, ou ajoute les voix d'un autre téléphone depuis « Voix ».</p>${passees.size ? '<button class="doux" id="x-revoir" type="button">Revoir les voix passées</button>' : ""}`; if ($("x-revoir")) $("x-revoir").onclick = () => { passees.clear(); verifier(); }; return; }
  const p = parId.get(v.item);
  s.innerHTML = `<article class="carte" style="--t:${COULEUR[p?.theme] || "#2f5fe8"}"><div class="dessin">${p?.svg || (p ? `<img src="images/${p.theme}.webp" alt="" width="220" height="220">` : "")}</div><p class="phrase">${esc(v.fr)}</p>${v.pular ? `<p>« ${esc(v.pular)} »</p>` : ""}</article>
   <button class="ecoute" id="x-jouer" type="button" aria-label="Écouter la voix">${JOUER}</button>
   <p class="consigne">${v.personne === moi?.id ? "C'est ta propre voix. L'avis d'une autre personne est plus sûr." : `Voix de ${esc(v.nom)}, ${esc(v.lieu)}.`} Est-ce clair et bien dit en ${esc(bas(etat.langue))} ?</p>
   <div class="deux"><button class="doux" id="x-non" type="button">Non, à refaire</button><button class="plein" id="x-oui" type="button">Oui, c'est bien</button></div>
   <p class="centre"><button class="doux" id="x-bruit" type="button">Il y a du bruit</button> <button class="doux" id="x-passer" type="button">Passer</button></p>`;
  $("x-jouer").onclick = () => jouer(v);
  const juger = async (statut, raison = "") => {
    if (!moi) return profil();
    const n = {...v, statut, raison, par:moi.nom, parId:moi.id, sauve:false};
    try { await ecrire("voix", n); } catch { return avis("L'avis n'a pas été gardé. Réessaie."); }
    Object.assign(v, n); lecteur.pause(); menu(); verifier();
  };
  $("x-oui").onclick = () => juger("ok"); $("x-non").onclick = () => juger("non"); $("x-bruit").onclick = () => juger("non", "bruit");
  $("x-passer").onclick = () => { passees.add(v.id); lecteur.pause(); verifier(); };
}

/* Apprendre : tout se fait à l'oreille et avec les images */
const hasard = l => l[Math.floor(Math.random() * l.length)];
const melange = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const validees = id => ici().filter(v => v.item === id && v.statut === "ok");
const apprenables = () => PHRASES.filter(p => p.svg && validees(p.id).length);
// D'abord la langue de l'enfant, ensuite le français.
function deuxLangues(id) { const v = hasard(validees(id)); jouer(v); lecteur.onended = () => dire(id, parId.get(id).fr); return v; }
const RETOUR = '<button class="doux retour" id="y-retour" type="button">Retour</button>';
const testables = () => PHRASES.filter(p => p.theme !== "raconter" && validees(p.id).length);
function apprendre() {
  const L = esc(bas(etat.langue)), im = apprenables().length, te = testables().length;
  const manque = (n, quoi) => n >= 3 ? "" : ` <em>Encore ${3 - n} ${quoi} à enregistrer et vérifier</em>`;
  $("v-apprendre").innerHTML = `<h2>J'apprends le ${L}</h2><div class="modes">
   <button type="button" data-m="dit" style="--t:#2f5fe8"><img src="images/ecole.webp" alt="" width="84" height="84"><span><b>Comment on dit ?</b><span>Cherche un mot et écoute-le</span></span></button>
   <button type="button" data-m="jeu" style="--t:#b84c00"><img src="images/jeu.webp" alt="" width="84" height="84"><span><b>Écoute et touche</b><span>Trouve la bonne image.${manque(im, "image" + (im < 2 ? "s" : ""))}</span></span></button>
   <button type="button" data-m="test" style="--t:#8a3bd1"><img src="images/verifier.webp" alt="" width="84" height="84"><span><b>Teste ton niveau</b><span>Écoute, puis écris en français.${manque(te, "voix")}</span></span></button></div>`;
  $("v-apprendre").querySelector(".modes").onclick = e => {
    const m = e.target.closest("button")?.dataset.m; if (!m) return;
    if (m === "dit") return commentDire();
    if ((m === "jeu" ? im : te) >= 3) return m === "jeu" ? jeu() : tester();
    if (ici().some(v => v.statut === "attente")) { vue("verifier"); return avis("Vérifie d'abord ces voix : elles ouvriront les leçons."); }
    aller(PHRASES.find(p => p.theme === "images" && !faite(p.id))?.id || PHRASES[0].id); vue("parler"); avis("Il faut d'abord des voix. Enregistre cette image.");
  };
}
/* Comment on dit ? Un mot absent peut être demandé : il s'ajoute au thème « Vos mots » pour que quelqu'un le dise. */
function commentDire(cherche = "") {
  const s = $("v-apprendre");
  s.innerHTML = `${RETOUR}<h2>Comment on dit en ${esc(bas(etat.langue))}\u00a0?</h2><label for="y-mot">Un mot en français</label><input id="y-mot" type="text" maxlength="60" autocomplete="off" placeholder="Exemple : eau"><p class="consigne" id="y-dit" role="status"></p><ul class="mots" id="y-mots"></ul>`;
  $("y-retour").onclick = () => { lecteur.pause(); apprendre(); }; $("y-mot").value = cherche;
  const etatMot = p => { const n = validees(p.id).length; return n ? [0, `${n} voix`] : ici().some(v => v.item === p.id && v.statut === "attente") ? [1, "À vérifier"] : [2, "Pas encore de voix"]; };
  const montrer = () => {
    const q = $("y-mot").value.trim().replace(/\s+/g, " "), c = simple(q);
    const l = PHRASES.filter(p => p.theme !== "raconter" && (!c || simple(p.fr).includes(c))).map(p => [p, ...etatMot(p)]).sort((a, b) => a[1] - b[1]);
    const exact = l.some(([p]) => simple(p.fr) === c);
    $("y-mots").innerHTML = l.map(([p, n, t]) => `<li><button type="button" data-i="${esc(p.id)}" data-n="${n}">${p.svg || `<img src="images/${p.theme}.webp" alt="" width="48" height="48">`}<span><b>${esc(p.fr)}</b><small>${t}</small></span>${n ? "" : JOUER}</button></li>`).join("") +
      (c.length > 1 && !exact ? `<li><button type="button" class="demande" data-neuf><span><b>Demander « ${esc(q)} »</b><small>Quelqu'un qui parle ${esc(bas(etat.langue))} pourra le dire</small></span></button></li>` : "");
  };
  $("y-mot").oninput = montrer; montrer();
  $("y-mots").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    if ("neuf" in b.dataset) {
      const p = ajouterMot($("y-mot").value); if (!p) return;
      etat.mots = [...new Set([...(etat.mots || []), p.fr])].slice(-200); retenir(); montrer();
      $("y-dit").textContent = "C'est demandé. Le mot est dans « Vos mots », prêt à être enregistré."; return;
    }
    if (b.dataset.n === "1") return vue("verifier");
    if (b.dataset.n === "2") { aller(b.dataset.i); vue("parler"); return avis(`Tu sais le dire en ${bas(etat.langue)} ? Enregistre-le.`); }
    const v = deuxLangues(b.dataset.i);
    $("y-dit").textContent = `${v.pular ? `« ${v.pular} » ` : ""}Voix de ${v.lieu}.`;
  };
}
/* Teste ton niveau : on entend la langue, on écrit en français. Petites fautes acceptées. */
const ecart = (a, b) => { let l = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(n[j - 1] + 1, l[j] + 1, l[j - 1] + (a[i - 1] !== b[j - 1])); l = n; } return l[b.length]; };
const AUSSI = {"img-maison":["maison"], "img-marmite":["casserole"], "img-feu":["flamme"], "saluer-1":["bonjour comment ca va", "bonjour comment allez vous"], "saluer-3":["merci"]};
function juste(p, texte) {
  const t = simple(texte); if (!t) return false;
  if (p.theme === "compter" && t === p.id.slice(3)) return true;
  return [simple(p.fr), ...(AUSSI[p.id] || [])].some(b => ecart(t, b) <= (p.theme === "compter" ? b.length > 4 ? 1 : 0 : Math.max(b.length > 3 ? 1 : 0, Math.floor(b.length / 6))));
}
function tester() {
  const s = $("v-apprendre"), l = testables(), mots = melange(l.filter(p => p.svg)), autres = melange(l.filter(p => !p.svg)), N = Math.min(8, l.length);
  const file = [...mots.slice(0, Math.max(N - autres.length, Math.ceil(N / 2))), ...autres].slice(0, N), res = [];
  const tour = () => {
    if (res.length === N) {
      const b = res.filter(Boolean).length, r = b / N;
      s.innerHTML = `<div class="centre"><p class="total">${b} sur ${N}</p><h2>${r >= .85 ? "Tu comprends très bien" : r >= .5 ? "Tu avances bien" : "Tu débutes"}</h2><p>Test fait avec les voix en ${esc(bas(etat.langue))} de ce téléphone.</p><div class="deux"><button class="doux" id="y-fin" type="button">Retour</button><button class="plein" id="y-re" type="button">Refaire</button></div></div>`;
      $("y-fin").onclick = apprendre; $("y-re").onclick = tester; return;
    }
    const p = file[res.length], v = hasard(validees(p.id));
    s.innerHTML = `<div class="pas" role="img" aria-label="Question ${res.length + 1} sur ${N}">${Array.from({length:N}, (_, i) => `<i class="${i < res.length ? res[i] ? "bon" : "rate" : ""}"></i>`).join("")}</div>
      <button class="ecoute" id="y-son" type="button" aria-label="Écouter encore">${JOUER}</button>
      <form id="y-form"><label for="y-rep">Écris en français ce que tu entends</label><input id="y-rep" type="text" maxlength="120" autocomplete="off" autocorrect="off" spellcheck="false"><p class="consigne" id="y-dit" role="status"></p>
      <div class="deux" id="y-choix"><button class="doux" id="y-sais" type="button">Je ne sais pas</button><button class="plein" type="submit">Valider</button></div>
      <div class="pile" id="y-apres" hidden><button class="plein" id="y-suite" type="button">Continuer</button><button class="doux" id="y-sens" type="button">J'avais écrit la même chose</button></div></form>`;
    $("y-son").onclick = () => jouer(v); jouer(v);
    let bon = false;
    const finir = (ok, sens) => { bon = ok; $("y-rep").disabled = true; $("y-choix").hidden = true; $("y-apres").hidden = false; $("y-sens").hidden = !sens; $("y-dit").textContent = `${ok ? "Oui" : "C'était"} : ${p.fr}`; $("y-dit").className = "consigne " + (ok ? "oui" : "non"); dire(p.id, p.fr); $("y-suite").focus(); };
    $("y-form").onsubmit = e => { e.preventDefault(); if (!$("y-apres").hidden) return; const t = $("y-rep").value; if (!t.trim()) return $("y-rep").focus(); const ok = juste(p, t); finir(ok, !ok && !p.svg); };
    $("y-sais").onclick = () => finir(false, false);
    $("y-sens").onclick = () => { bon = true; $("y-suite").onclick(); };
    $("y-suite").onclick = () => { res.push(bon); tour(); };
  };
  tour();
}
function jeu() {
  const s = $("v-apprendre"), l = apprenables(), N = Math.min(8, Math.max(5, l.length)), res = [];
  let file = [];
  const tour = () => {
    if (res.length === N) {
      const b = res.filter(Boolean).length;
      s.innerHTML = `<div class="centre"><p class="total">${b} sur ${N}</p><p>${b === N ? "Parfait !" : "Bien joué. Rejoue pour progresser."}</p><div class="deux"><button class="doux" id="y-fin" type="button">Retour</button><button class="plein" id="y-re" type="button">Rejouer</button></div></div>`;
      $("y-fin").onclick = apprendre; $("y-re").onclick = jeu; return;
    }
    if (!file.length) file = melange(l);
    const bon = file.pop(), v = hasard(validees(bon.id)), choix = melange([bon, ...melange(l.filter(p => p !== bon)).slice(0, 2)]);
    let faute = false, fini = false;
    s.innerHTML = `<div class="pas" role="img" aria-label="Question ${res.length + 1} sur ${N}">${Array.from({length:N}, (_, i) => `<i class="${i < res.length ? res[i] ? "bon" : "rate" : ""}"></i>`).join("")}</div>
      <button class="ecoute" id="y-son" type="button" aria-label="Écouter encore">${JOUER}</button><p class="consigne" id="y-dit">Quelle image as-tu entendue ?</p>
      <div class="grille">${choix.map(p => `<button type="button" data-i="${p.id}">${p.svg}</button>`).join("")}</div><p class="centre"><button class="plein" id="y-suite" type="button" hidden>Continuer</button></p>`;
    $("y-son").onclick = () => jouer(v); jouer(v);
    s.querySelector(".grille").onclick = e => {
      const b = e.target.closest("button"); if (!b || fini) return;
      if (b.dataset.i === bon.id) { fini = true; b.className = "juste"; $("y-dit").textContent = `Oui\u00a0! En français : ${bon.fr}`; dire(bon.id, bon.fr); res.push(!faute); $("y-suite").hidden = false; $("y-suite").focus(); }
      else { faute = true; b.className = "faux"; b.disabled = true; $("y-dit").textContent = "Pas celle-là. Écoute encore."; jouer(v); }
    };
    $("y-suite").onclick = tour;
  };
  tour();
}

/* Voix : bilan, partage entre téléphones, export pour l'IA */
const duree = s => s < 60 ? Math.round(s) + " s" : s < 3600 ? Math.floor(s / 60) + " min " + Math.round(s % 60) + " s" : (s / 3600).toFixed(1).replace(".", ",") + " h";
const STATUT = {attente:"à vérifier", ok:"validée", non:"à refaire"};
function mesVoix() {
  const ok = voix.filter(v => v.statut === "ok").reduce((s, v) => s + v.duree, 0), risque = voix.filter(v => !v.sauve).length, s = $("v-voix");
  const parL = langues().map(id => { const l = voix.filter(v => v.langue === id); return [id, l.length, l.filter(v => v.statut === "ok").reduce((s, v) => s + v.duree, 0)]; }).filter(x => x[1]);
  const nbGens = new Set(voix.map(v => v.personne)).size;
  s.innerHTML = `<p class="total">${duree(ok)}</p><p style="margin:0">de voix validées, toutes langues</p>
   <p>${voix.length} enregistrement${voix.length > 1 ? "s" : ""}, ${nbGens} personne${nbGens > 1 ? "s" : ""}</p>
   ${parL.length ? `<ul class="bilan">${parL.map(([id, l, s]) => `<li><b>${esc(nomL(id))}</b><span>${l} voix, ${duree(s)} sur 1 h</span><span class="jauge"><i style="width:${Math.max(s ? 2 : 0, Math.min(100, s / 36))}%;background:${teinte(id)}"></i></span></li>`).join("")}</ul>` : ""}
   ${!base ? "<p><b>Ce navigateur ne garde rien : sauvegarde avant de fermer.</b></p>" : risque ? `<p><b>${risque} voix ${risque > 1 ? "existent" : "existe"} seulement sur ce téléphone.</b> Sauvegarde-les souvent.</p>` : ""}
   <div class="pile"><button class="plein" id="z-sauver" type="button" ${voix.length ? "" : "disabled hidden"}>Sauvegarder toutes les voix</button>
   <button class="doux" id="z-ajouter" type="button">Ajouter les voix d'un autre téléphone</button><input id="z-zip" type="file" accept=".zip,application/zip" hidden></div>
   ${parL.length ? "<p>Quand une langue aura assez de voix vérifiées, on pourra essayer de lui créer sa propre voix IA.</p>" : ""}
   <ul class="liste">${[...voix].sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 200).map(v => `<li data-v="${esc(v.id)}"><button class="petit" data-a="jouer" type="button" aria-label="Écouter">${JOUER}</button><p>${esc(v.fr)}${v.pular ? `<br>« ${esc(v.pular)} »` : ""}<br><small>${esc(nomL(v.langue))}, ${esc(v.nom)}, ${duree(v.duree)}, ${STATUT[v.statut]}${v.statut === "non" && v.raison === "bruit" ? " (bruit)" : ""}</small></p><button class="petit" data-a="sup" type="button" aria-label="Supprimer"><svg viewBox="0 0 24 24"><path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg></button></li>`).join("")}</ul>`;
  $("z-sauver").onclick = sauver; $("z-ajouter").onclick = () => $("z-zip").click(); $("z-zip").onchange = e => { ajouter(e.target.files[0]); e.target.value = ""; };
  s.querySelector(".liste").onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    const v = voix.find(v => v.id === b.closest("li").dataset.v);
    if (b.dataset.a === "jouer") return jouer(v);
    $("c-texte").textContent = `Supprimer « ${v.fr} » dit par ${v.nom} ?`; $("confirme").showModal();
    $("c-oui").onclick = async () => { $("confirme").close(); try { await effacer("voix", v.id); } catch { return avis("La voix n'a pas été supprimée."); } voix = voix.filter(x => x !== v); lecteur.pause(); menu(); mesVoix(); };
  };
}
$("c-non").onclick = () => $("confirme").close();
const ext = t => /mp4|m4a|aac/.test(t) ? "m4a" : /ogg/.test(t) ? "ogg" : /mpeg|mp3/.test(t) ? "mp3" : /wav/.test(t) ? "wav" : /3gp|amr/.test(t) ? "3gp" : "webm";
async function sauverTel(zip, nom) {
  const u = new Uint8Array(await zip.arrayBuffer()), T = 300000; // multiple de 3 : le base64 se découpe sans reste
  for (let i = 0; i < u.length; i += T) {
    let s = ""; const m = u.subarray(i, i + T);
    for (let j = 0; j < m.length; j += 8192) s += String.fromCharCode(...m.subarray(j, j + 8192));
    if (!tel.morceau(btoa(s), i === 0)) throw Error("place");
  }
  const fin = await new Promise(ok => { window.finSauvegarde = ok; tel.enregistrer(nom); });
  if (fin !== "ok") throw Object.assign(Error(fin), {code: fin === "annule" ? "declined" : "erreur"});
}
async function sauver() {
  const envoi = [...voix], csv = x => `"${String(x ?? "").replace(/"/g, '""')}"`, nom = v => `audio/${v.id}.${ext(v.type)}`, nomBrut = v => v.brut && v.net ? `originaux/${v.id}.${ext(v.typeBrut)}` : "";
  const col = ["file_name", "transcription", "traduction_fr", "langue", "langue_nom", "duree_s", "personne", "region", "voix", "statut", "verifie_par_un_autre", "original", "voix_bruit_db", "refus"];
  const lignes = envoi.map(v => [nom(v), v.pular, v.fr, parLangue.get(v.langue)?.[2] || "mis", nomL(v.langue), v.duree.toFixed(2), v.personne, v.lieu, v.genre, v.statut, v.parId ? v.parId !== v.personne ? "oui" : "non" : "", nomBrut(v), v.ecart, v.raison].map(csv).join(","));
  const t = s => new TextEncoder().encode(s);
  const zip = faireZip([{nom:"metadata.csv", octets:t([col.join(","), ...lignes].join("\n"))},
    {nom:"haala.json", octets:t(JSON.stringify({version:1, voix:envoi.map(({audio, brut, sauve, ...v}) => ({...v, fichier:nom(v), fichierBrut:nomBrut({...v, brut})}))}))},
    ...envoi.map(v => ({nom:nom(v), octets:new Uint8Array(v.audio)})),
    ...envoi.filter(nomBrut).map(v => ({nom:nomBrut(v), octets:new Uint8Array(v.brut)}))]);
  const d = new Date(), filename = `haala-voix-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}.zip`;
  try {
    if (tel) await sauverTel(zip, filename);
    else if (dl) await dl.save({filename, data:zip});
    else if (window.claude) return avis("La sauvegarde n'est pas possible ici. Ouvre la page dans le navigateur.");
    else if (iphone && navigator.canShare?.({files:[new File([zip], filename, {type:zip.type})]})) await navigator.share({files:[new File([zip], filename, {type:zip.type})]});
    else { const a = document.createElement("a"); a.href = URL.createObjectURL(zip); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  } catch (e) { return avis(e.code === "declined" || e.name === "AbortError" ? "Sauvegarde annulée." : e.code === "host_unavailable" ? "Ouvre la page dans Chrome pour sauvegarder." : "La sauvegarde a échoué. Réessaie."); }
  for (const v of envoi) { v.sauve = true; await ecrire("voix", v).catch(() => {}); }
  mesVoix(); avis("Fichier créé. Garde-le en lieu sûr.");
}
async function ajouter(f) {
  if (!f) return;
  let n = 0, maj = 0;
  try {
    const z = lireZip(await f.arrayBuffer()), {voix:l} = JSON.parse(new TextDecoder().decode(z.get("haala.json")));
    for (const x of l) {
      const o = z.get(x.fichier), txt = k => String(x[k] ?? "").slice(0, 2000);
      if (!o || !txt("id") || (x.langue && !langueOk(txt("langue"))) || !(x.duree > 0) || !STATUT[x.statut] || !/^audio\//.test(x.type)) continue;
      const deja = voix.find(v => v.id === x.id);
      if (deja) { if (deja.statut === "attente" && x.statut !== "attente") { const u = {...deja, statut:x.statut, raison:txt("raison"), par:txt("par"), parId:txt("parId"), sauve:false}; await ecrire("voix", u); Object.assign(deja, u); maj++; } continue; }
      const v = {id:txt("id"), item:txt("item"), fr:txt("fr"), langue:langueOk(txt("langue")) ? txt("langue") : "pular", pular:txt("pular"), audio:o.buffer, type:txt("type"), duree:+x.duree, date:txt("date"), personne:txt("personne"), nom:txt("nom"), lieu:txt("lieu"), genre:txt("genre"), accord:txt("accord"), statut:x.statut, raison:txt("raison"), ambiance:txt("ambiance"), ...(Number.isFinite(x.ecart) && {ecart:x.ecart}), par:txt("par"), parId:txt("parId"), sauve:false};
      if (motOk(v.item)) ajouterMot(v.item.slice(4));
      const b = z.get(x.fichierBrut);
      if (b) Object.assign(v, {net:true, brut:b.buffer, typeBrut:txt("typeBrut"), dureeBrut:+x.dureeBrut || v.duree}); else if (x.net === false) v.net = false;
      await ecrire("voix", v); voix.push(v); n++;
    }
  } catch { menu(); mesVoix(); return avis("Impossible de tout ajouter. Choisis un fichier ZIP créé par Beau 4 et vérifie l'espace libre."); }
  menu(); mesVoix(); avis(n || maj ? `${n} voix ajoutée${n > 1 ? "s" : ""}, ${maj} avis reçu${maj > 1 ? "s" : ""}.` : "Ces voix sont déjà ici.");
}

/* Les voix enregistrées avant l'isolation sont nettoyées ici ; l'original est gardé. */
async function rattraper() {
  let n = 0;
  for (const v of [...voix]) {
    if (v.net !== undefined) continue;
    let r; try { r = await nettoyer(v.audio); } catch { continue; }
    if (!voix.includes(v)) continue;
    Object.assign(v, r.voix ? {brut:v.audio, typeBrut:v.type, dureeBrut:v.duree, audio:r.audio, type:r.type, duree:r.duree, net:true, sauve:false} : {net:false});
    await ecrire("voix", v).catch(() => {}); if (r.voix) n++;
  }
  if (n && !enreg && !essai) avis(`${n} ancienne${n > 1 ? "s" : ""} voix préparée${n > 1 ? "s" : ""}.`);
}

/* Personnes : un même téléphone peut servir à tout le village */
$("p-lieu").innerHTML = '<option value="">Choisir</option>' + LIEUX.map(l => `<option>${l}</option>`).join("");
const montrerMoi = () => $("qui").textContent = moi ? moi.nom : "Profil";
// Les premiers accords parlaient seulement du pular : on le redemande avant une autre langue.
const permis = () => moi && (moi.portee === "langues" || etat.langue === "pular");
let renouveler = null;
function profil() {
  if (demande) annule = true;
  if (enreg) return;
  renouveler = moi && !permis() ? moi : null;
  $("p-nom").value = renouveler?.nom || ""; $("p-lieu").value = LIEUX.includes(renouveler?.lieu) ? renouveler.lieu : ""; $("p-voix").value = renouveler?.voix || ""; $("p-accord").checked = false;
  $("p-titre").textContent = renouveler ? "Redonne ton accord" : "Qui parle\u00a0?"; $("p-info").hidden = !renouveler;
  $("connus").innerHTML = gens.map(g => `<button class="${g === moi ? "plein" : "doux"}" type="button" data-g="${esc(g.id)}">${esc(g.nom)}</button>`).join("");
  $("profil").showModal();
}
const choisir = g => { moi = g; etat.moi = g.id; essai = null; montrerMoi(); $("profil").close(); vue(etat.vue); };
$("qui").onclick = profil; $("p-fermer").onclick = () => $("profil").close();
$("p-lire").onclick = () => dire("accord", document.querySelector(".accord span").textContent);
$("connus").onclick = e => { const b = e.target.closest("button"); if (b) choisir(gens.find(g => g.id === b.dataset.g)); };
$("f-profil").onsubmit = async e => {
  e.preventDefault();
  const g = {id:renouveler?.id || uid(), portee:"langues", nom:$("p-nom").value.trim(), lieu:$("p-lieu").value, voix:$("p-voix").value, accord:new Date().toISOString()};
  if (!g.nom) return $("p-nom").focus();
  try { await ecrire("gens", g); } catch { return avis("Plus de place sur le téléphone."); }
  gens = [...gens.filter(x => x.id !== g.id), g]; e.target.reset(); choisir(g);
};

/* Choix de la langue */
function choixLangue(region) {
  if (demande) annule = true;
  if (enreg) return avis("Arrête d'abord l'enregistrement.");
  const r = region && [...REGIONS, AUTRES].find(r => r[0] === region);
  $("l-regions").hidden = !!r; $("l-liste").hidden = $("l-autre").hidden = $("l-retour").hidden = !r;
  $("l-fermer").hidden = !etat.langue;
  if (r) { $("l-titre").textContent = r[1]; $("l-liste").innerHTML = langues().filter(id => regionDe(id) === r).map(tuileL).join(""); }
  else {
    $("l-titre").textContent = "D'où vient ta langue\u00a0?"; $("l-quatre").innerHTML = quatre(true);
    $("l-boutons").innerHTML = [...REGIONS, AUTRES].map(r => `<button type="button" data-r="${r[0]}" style="--t:${r[3]}" aria-pressed="${!!etat.langue && regionDe(etat.langue) === r}"><b>${r[1]}</b><span>${r === AUTRES ? "Bambara, ou la tienne" : r[2].slice(0, 2).map(nomL).join(", ") + "…"}</span></button>`).join("");
  }
  if (!$("langues").open) $("langues").showModal();
  $("langues").scrollTop = 0; $("l-titre").focus();
}
$("l-regions").onclick = e => { const r = e.target.closest("[data-r]"); if (r) choixLangue(r.dataset.r); };
$("l-retour").onclick = () => choixLangue();
function parlerEn(id) {
  if (demande) annule = true;
  if (enreg) return;
  etat.langue = id; essai = null; travail = 0; tour++; passees.clear(); retenir(); montrerLangue();
  if ($("langues").open) $("langues").close();
  vue(etat.vue); parLangue.has(id) ? dire("l-" + id, nomL(id)) : lecteur.pause();
}
const montrerLangue = () => {
  $("langue").textContent = etat.langue ? nomL(etat.langue) : "Langue";
  const c = etat.langue ? teinte(etat.langue) : "#2536b8"; // le décor prend la couleur de la région
  document.documentElement.style.setProperty("--r", c); document.querySelector("[name=theme-color]").content = c;
};
$("langue").onclick = () => choixLangue(); $("l-fermer").onclick = () => $("langues").close();
$("langues").oncancel = e => { if (!etat.langue) e.preventDefault(); };
$("l-liste").onclick = e => { const b = e.target.closest("button"); if (b) parlerEn(b.dataset.l); };
$("l-autre").onsubmit = e => {
  e.preventDefault();
  const n = $("l-nom").value.trim().replace(/\s+/g, " "); if (!n) return;
  e.target.reset(); parlerEn(langues().find(id => plat(nomL(id)) === plat(n)) || "autre:" + n[0].toLocaleUpperCase("fr") + n.slice(1));
};

/* Menu */
const VERIF = ["Vérifier", '<path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>', verifier];
const VUES = {accueil:["Accueil", '<path d="M3 11.5L12 3l9 8.5V21h-6v-6H9v6H3z"/>', accueil], verifier:VERIF, parler:["Parler", '<rect x="8.5" y="2.5" width="7" height="12" rx="3.5"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', parler], apprendre:["Apprendre", '<path d="M12 6Q7 3 2 4.5v14Q7 17 12 20zM12 6q5-3 10-1.5v14Q17 17 12 20z"/>', apprendre], voix:["Voix", '<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>', mesVoix]};
function menu() {
  const n = ici().filter(v => v.statut === "attente").length;
  $("nav").innerHTML = Object.entries(VUES).map(([id, [t, s]]) => `<button type="button" data-v="${id}" ${id === etat.vue ? 'aria-current="page"' : ""} class="n-${id}"><svg viewBox="0 0 24 24">${s}</svg><span>${t}${id === "verifier" && n ? ` <span>${n}</span>` : ""}</span></button>`).join("");
}
function vue(id) {
  if (demande) annule = true;
  if (enreg) return avis("Arrête d'abord l'enregistrement.");
  lecteur.pause();
  etat.vue = VUES[id] ? id : "accueil"; retenir(); document.body.dataset.vue = etat.vue;
  for (const k in VUES) $("v-" + k).hidden = k !== etat.vue;
  $("avis").hidden = true; menu(); VUES[etat.vue][2](); document.querySelector("main").scrollTop = 0;
}
$("nav").onclick = e => { const b = e.target.closest("button"); if (b) vue(b.dataset.v); };

/* Sans internet : on remplit la réserve fichier par fichier. Une coupure ne perd rien, on reprend où on s'était arrêté. */
let garde = false, encore;
function reseau(texte, pret) { $("reseau").hidden = false; $("reseau").classList.toggle("pret", !!pret); $("reseau").lastElementChild.textContent = texte; }
async function garder() {
  if (garde) return; garde = true; clearTimeout(encore);
  let reste = [], pret = false; const l = Object.entries(MEDIAS);
  try {
    const reg = await navigator.serviceWorker.register("sw.js").catch(() => navigator.serviceWorker.getRegistration());
    const c = await caches.open((TEST ? "test-haala-" : "haala-") + "medias");
    if (!reg?.active) { reseau("Je prépare l'appli sans internet. Reste connecté…"); await new Promise(ok => { const s = reg?.installing || reg?.waiting; if (!s) return ok(); s.onstatechange = () => /activated|redundant/.test(s.state) && ok(); }); }
    const la = new Set((await c.keys()).map(q => q.url)), cle = (f, h) => new URL(f + "?" + h, location.href).href;
    reste = l.filter(([f, h]) => !la.has(cle(f, h)));
    let fait = l.length - reste.length; const file = [...reste]; reste = [];
    await Promise.all([1, 2, 3, 4].map(async () => {
      for (let x; x = file.shift();) {
        const [f, h] = x;
        try {
          const r = await fetch(`${f}?neuf=${h}`); if (!r.ok) throw Error(r.status);
          const b = await r.blob(); // tout le fichier, pas une moitié
          for (const q of await c.keys(f, {ignoreSearch:true})) await c.delete(q);
          await c.put(cle(f, h), new Response(b, {headers:{"Content-Type":r.headers.get("Content-Type")}}));
          reseau(`Je prépare l'appli sans internet : ${Math.round(++fait / l.length * 100)} %. Reste connecté…`);
        } catch { reste.push(x); }
      }
    }));
    pret = !reste.length && !!(await navigator.serviceWorker.getRegistration())?.active;
  } catch {}
  garde = false;
  if (pret) return reseau("Prête : elle marche sans internet", true);
  reseau("Pas encore prête sans internet. Je continue dès que la connexion revient.");
  encore = setTimeout(garder, 15000);
}

const enCours = () => window.claude && etat.vue === "parler"; // la page se recharge après l'accord du micro
(async () => {
  await ouvrir();
  try { [voix, gens] = await Promise.all([lireTout("voix"), lireTout("gens")]); } catch { avis("Les voix gardées n'ont pas pu être lues."); }
  for (const v of voix) v.langue ||= "pular"; // voix d'avant le choix de la langue
  moi = gens.find(g => g.id === etat.moi) || null;
  if (!etat.langue && voix.length) etat.langue = "pular";
  const nouveau = !etat.langue; if (nouveau) etat.langue = "pular";
  montrerLangue();
  for (const v of voix) if (motOk(v.item)) ajouterMot(v.item.slice(4));
  montrerMoi(); vue(enCours() ? "parler" : "accueil");
  if (TEST) { $("installer").textContent = "Version test. Les voix enregistrées ici ne vont pas dans ton appli installée."; $("installer").hidden = false; $("installer").classList.add("test"); }
  else $("installer").hidden = !iphone || !!window.claude || navigator.standalone === true;
  navigator.storage?.persist?.().catch(() => {});
  if (window.claude) dl = await claude.use("downloads").catch(() => null);
  else if (!tel && navigator.serviceWorker) {
    const avant = navigator.serviceWorker.controller; // nouvelle version : recharger dès que personne n'enregistre
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (avant && !enreg && !demande && !essai && !travail && !document.querySelector("dialog[open]")) location.reload(); });
    garder(); addEventListener("online", garder); document.addEventListener("visibilitychange", () => document.hidden || $("reseau").classList.contains("pret") || garder());
  }
  if (nouveau) { etat.langue = null; retenir(); montrerLangue(); }
  if (etat.but !== 2 && !enCours()) but(); else if (nouveau) choixLangue();
  setTimeout(rattraper, 1500);
})();
}
