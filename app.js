{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const parId = new Map(PHRASES.map(p => [p.id, p]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const JOUER = '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>';

/* Stockage sur le téléphone ; en mémoire seulement si le navigateur le refuse */
let base = null;
const ouvrir = () => new Promise(ok => {
  try {
    const r = indexedDB.open("haala", 1);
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

let voix = [], gens = [], moi = null, dl = null;
const memo = (() => { try { return JSON.parse(localStorage.haala || "{}"); } catch { return {}; } })();
const etat = {vue:"parler", theme:"images", item:PHRASES[0].id, moi:null, ...memo};
if (!parId.has(etat.item)) etat.item = PHRASES[0].id;
etat.theme = parId.get(etat.item).theme;
const retenir = () => { try { localStorage.haala = JSON.stringify(etat); } catch {} };

let tAvis;
const avis = t => { $("avis").textContent = t; $("avis").hidden = false; clearTimeout(tAvis); tAvis = setTimeout(() => $("avis").hidden = true, 4500); };

/* Sons. « Telephone » n'existe que dans l'appli Android (voir android/). */
const tel = window.Telephone;
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const taire = () => { try { tel ? tel.taire() : speechSynthesis.cancel(); } catch {} };
const lecteur = new Audio(); let url;
function jouer(v) {
  taire();
  if (url) URL.revokeObjectURL(url);
  lecteur.src = url = URL.createObjectURL(new Blob([v.audio], {type:v.type}));
  lecteur.play().catch(() => avis("Ce téléphone ne peut pas lire cette voix."));
}
function dire(t) {
  if (tel) { lecteur.pause(); if (!tel.lire(t)) avis("Installe la voix française dans les réglages « Synthèse vocale » du téléphone."); return; }
  if (!("speechSynthesis" in window)) return avis("Ce téléphone ne sait pas lire à voix haute.");
  lecteur.pause(); speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t); u.lang = "fr-FR"; u.rate = .9; speechSynthesis.speak(u);
}

/* Parler */
let flux, enreg, morceaux, debut, tic, essai = null, ctx, demande = false;
const MAX = () => parId.get(etat.item).theme === "raconter" ? 120 : 20;
const faite = id => voix.some(v => v.item === id && v.personne === moi?.id);
const liste = () => PHRASES.filter(p => p.theme === etat.theme);
function parler() {
  const p = parId.get(etat.item), l = liste();
  $("themes").innerHTML = THEMES.map(([id, n]) => { const x = PHRASES.filter(q => q.theme === id); return `<button type="button" data-t="${id}" aria-pressed="${id === etat.theme}">${n} ${x.filter(q => faite(q.id)).length}/${x.length}</button>`; }).join("");
  $("dessin").innerHTML = p.svg || ""; $("phrase").textContent = p.fr;
  $("consigne").textContent = essai ? "Écoute ta voix. C'est bon ?" : faite(p.id) ? "Déjà enregistrée. Tu peux passer à la suivante." : "Appuie sur le micro et dis-le en pular.";
  document.querySelector(".micro").hidden = !!essai; $("relire").hidden = !essai;
  if (essai) $("secours").hidden = true;
  $("prec").disabled = $("suiv").disabled = l.length < 2;
  retenir();
}
function aller(id) { if (enreg) return; essai = null; etat.item = id; etat.theme = parId.get(id).theme; lecteur.pause(); parler(); }
const bouger = d => { const l = liste(), i = l.findIndex(p => p.id === etat.item); aller(l[(i + d + l.length) % l.length].id); };
$("themes").onclick = e => { const t = e.target.closest("button")?.dataset.t; if (!t || enreg) return; const l = PHRASES.filter(p => p.theme === t); aller((l.find(p => !faite(p.id)) || l[0]).id); };
$("prec").onclick = () => bouger(-1); $("suiv").onclick = () => bouger(1);
$("lire").onclick = () => { if (!enreg) dire(parId.get(etat.item).fr); };

function montrerEssai(audio, type, duree) {
  if (duree < .4) return avis("Trop court. Appuie une fois, parle, puis appuie encore pour arrêter.");
  essai = {audio, type, duree};
  $("texte").value = "";
  if ($("essai").src) URL.revokeObjectURL($("essai").src);
  $("essai").src = URL.createObjectURL(new Blob([audio], {type}));
  parler(); $("relire").scrollIntoView({block:"nearest"});
}
const stop = () => { if (enreg?.state === "recording") enreg.stop(); };
document.addEventListener("visibilitychange", () => { if (document.hidden) { stop(); lecteur.pause(); } });
$("rec").onclick = async () => {
  if (enreg) return stop();
  if (!moi) return profil();
  if (demande) return;
  demande = true;
  taire(); lecteur.pause();
  try {
    flux = await navigator.mediaDevices.getUserMedia({audio:{channelCount:1, echoCancellation:false, noiseSuppression:true, autoGainControl:true}});
    const type = (iphone ? ["audio/mp4"] : ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"]).find(t => MediaRecorder.isTypeSupported(t));
    enreg = new MediaRecorder(flux, {...(type && {mimeType:type}), audioBitsPerSecond:32000});
  } catch (e) {
    flux?.getTracks().forEach(t => t.stop()); enreg = null; demande = false;
    $("secours").hidden = false;
    $("consigne").textContent = e.name === "NotFoundError" ? "Aucun micro trouvé sur cet appareil." : "Le micro est bloqué ici. Autorise-le dans le navigateur, ou utilise ce bouton :";
    return;
  }
  demande = false; $("secours").hidden = true;
  morceaux = [];
  enreg.ondataavailable = e => e.data.size && morceaux.push(e.data);
  enreg.onstop = async () => {
    const duree = (performance.now() - debut) / 1000, type = enreg.mimeType || "audio/webm";
    clearInterval(tic); flux.getTracks().forEach(t => t.stop()); ctx?.close(); ctx = null;
    $("rec").classList.remove("on"); $("rec").setAttribute("aria-label", "Enregistrer en pular");
    const b = await new Blob(morceaux).arrayBuffer(); enreg = null;
    parler(); b.byteLength ? montrerEssai(b, type, duree) : avis("Rien n'a été enregistré. Réessaie.");
  };
  enreg.start(); debut = performance.now();
  $("rec").classList.add("on"); $("rec").setAttribute("aria-label", "Arrêter"); $("consigne").textContent = "Parle maintenant. Appuie encore pour arrêter.";
  let an, tab;
  try { ctx = new AudioContext(); an = ctx.createAnalyser(); an.fftSize = 512; tab = new Uint8Array(512); ctx.createMediaStreamSource(flux).connect(an); } catch {}
  const pas = () => {
    const s = (performance.now() - debut) / 1000; $("temps").textContent = Math.floor(s) + " s";
    if (an) { an.getByteTimeDomainData(tab); $("rec").style.setProperty("--son", Math.min(1, Math.max(...tab.map(x => Math.abs(x - 128))) / 50)); }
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
$("lettres").innerHTML = ["ɓ", "ɗ", "ƴ", "ŋ", "ñ"].map(l => `<button type="button">${l}</button>`).join("");
$("lettres").onclick = e => { const b = e.target.closest("button"), t = $("texte"); if (!b) return; t.setRangeText(b.textContent, t.selectionStart, t.selectionEnd, "end"); t.focus(); };
$("refaire").onclick = () => { essai = null; $("essai").pause(); parler(); };
$("garder").onclick = async () => {
  if (!essai) return;
  const p = parId.get(etat.item), e = essai; essai = null; $("essai").pause();
  const v = {id:uid(), item:p.id, fr:p.fr, pular:$("texte").value.trim(), ...e, date:new Date().toISOString(), personne:moi.id, nom:moi.nom, lieu:moi.lieu, genre:moi.voix, accord:moi.accord, statut:"attente", par:"", sauve:false};
  try { await ecrire("voix", v); } catch { essai = e; parler(); return avis("Plus de place sur le téléphone. Libère de l'espace, puis appuie encore sur Garder."); }
  voix.push(v);
  const l = liste(), i = l.indexOf(p), suite = [...l.slice(i + 1), ...l.slice(0, i)].find(q => !faite(q.id));
  avis(suite ? "Voix gardée. Merci !" : "Thème terminé. Bravo !");
  suite ? aller(suite.id) : parler(); menu();
};

/* Vérifier : de préférence la voix de quelqu'un d'autre */
const passees = new Set();
function verifier() {
  const v = voix.filter(v => v.statut === "attente" && !passees.has(v.id)).sort((a, b) => (a.personne === moi?.id) - (b.personne === moi?.id))[0];
  const s = $("v-verifier");
  if (!v) { s.innerHTML = `<h2>Rien à vérifier</h2><p>Enregistre des phrases, ou ajoute les voix d'un autre téléphone depuis « Voix ».</p>${passees.size ? '<button class="doux" id="x-revoir" type="button">Revoir les voix passées</button>' : ""}`; if ($("x-revoir")) $("x-revoir").onclick = () => { passees.clear(); verifier(); }; return; }
  const p = parId.get(v.item);
  s.innerHTML = `<article class="carte"><div class="dessin">${p?.svg || ""}</div><p class="phrase">${esc(v.fr)}</p>${v.pular ? `<p>« ${esc(v.pular)} »</p>` : ""}</article>
   <button class="ecoute" id="x-jouer" type="button" aria-label="Écouter la voix">${JOUER}</button>
   <p class="consigne">${v.personne === moi?.id ? "C'est ta propre voix. L'avis d'une autre personne est plus sûr." : `Voix de ${esc(v.nom)}, ${esc(v.lieu)}.`} Est-ce clair et bien dit ?</p>
   <div class="deux"><button class="doux" id="x-non" type="button">Non, à refaire</button><button class="plein" id="x-oui" type="button">Oui, c'est bien</button></div>
   <p class="centre"><button class="doux" id="x-passer" type="button">Je ne sais pas, passer</button></p>`;
  $("x-jouer").onclick = () => jouer(v);
  const juger = async statut => {
    if (!moi) return profil();
    const n = {...v, statut, par:moi.nom, parId:moi.id, sauve:false};
    try { await ecrire("voix", n); } catch { return avis("L'avis n'a pas été gardé. Réessaie."); }
    Object.assign(v, n); lecteur.pause(); menu(); verifier();
  };
  $("x-oui").onclick = () => juger("ok"); $("x-non").onclick = () => juger("non");
  $("x-passer").onclick = () => { passees.add(v.id); lecteur.pause(); verifier(); };
}

/* Apprendre : tout se fait à l'oreille et avec les images */
const hasard = l => l[Math.floor(Math.random() * l.length)];
const melange = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const validees = id => voix.filter(v => v.item === id && v.statut === "ok");
const apprenables = () => PHRASES.filter(p => p.svg && validees(p.id).length);
function apprendre() {
  const l = apprenables(), s = $("v-apprendre");
  s.innerHTML = l.length < 3
    ? `<h2>Les leçons naissent de vos voix</h2><p>Il faut 3 images ou nombres enregistrés puis vérifiés pour ouvrir le jeu. Il y en a ${l.length} pour l'instant.</p><button class="plein" id="y-aller" type="button">Enregistrer une image</button>`
    : `<h2>Écoute et trouve</h2><p>Touche une image pour entendre son nom en pular.</p><button class="plein" id="y-jeu" type="button">Commencer le jeu</button>`;
  s.innerHTML += `<div class="grille">${l.map(p => `<button type="button" data-i="${p.id}">${p.svg}</button>`).join("")}</div>`;
  if ($("y-aller")) $("y-aller").onclick = () => { aller(PHRASES.find(p => p.theme === "images" && !faite(p.id))?.id || "img-eau"); vue("parler"); };
  if ($("y-jeu")) $("y-jeu").onclick = jeu;
  s.querySelector(".grille").onclick = e => { const b = e.target.closest("button"); if (b) jouer(hasard(validees(b.dataset.i))); };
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
    const but = file.pop(), v = hasard(validees(but.id)), choix = melange([but, ...melange(l.filter(p => p !== but)).slice(0, 2)]);
    let faute = false, fini = false;
    s.innerHTML = `<div class="pas" role="img" aria-label="Question ${res.length + 1} sur ${N}">${Array.from({length:N}, (_, i) => `<i class="${i < res.length ? res[i] ? "bon" : "rate" : ""}"></i>`).join("")}</div>
      <button class="ecoute" id="y-son" type="button" aria-label="Écouter encore">${JOUER}</button><p class="consigne" id="y-dit">Quelle image as-tu entendue ?</p>
      <div class="grille">${choix.map(p => `<button type="button" data-i="${p.id}">${p.svg}</button>`).join("")}</div><p class="centre"><button class="plein" id="y-suite" type="button" hidden>Continuer</button></p>`;
    $("y-son").onclick = () => jouer(v); jouer(v);
    s.querySelector(".grille").onclick = e => {
      const b = e.target.closest("button"); if (!b || fini) return;
      if (b.dataset.i === but.id) { fini = true; b.className = "juste"; $("y-dit").textContent = "Oui, c'est ça !"; res.push(!faute); $("y-suite").hidden = false; $("y-suite").focus(); }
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
  const nbGens = new Set(voix.map(v => v.personne)).size;
  s.innerHTML = `<p class="total">${duree(ok)}</p><p style="margin:0">de voix validées, pour un premier objectif d'une heure</p>
   <div class="jauge"><i style="width:${Math.min(100, ok / 36)}%"></i></div><p>${voix.length} enregistrement${voix.length > 1 ? "s" : ""}, ${nbGens} personne${nbGens > 1 ? "s" : ""}</p>
   ${!base ? "<p><b>Ce navigateur ne garde rien : sauvegarde avant de fermer.</b></p>" : risque ? `<p><b>${risque} voix ${risque > 1 ? "existent" : "existe"} seulement sur ce téléphone.</b> Sauvegarde-les souvent.</p>` : ""}
   <div class="pile"><button class="plein" id="z-sauver" type="button" ${voix.length ? "" : "disabled hidden"}>Sauvegarder toutes les voix</button>
   <button class="doux" id="z-ajouter" type="button">Ajouter les voix d'un autre téléphone</button><input id="z-zip" type="file" accept=".zip,application/zip" hidden></div>
   <ul class="liste">${[...voix].sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 200).map(v => `<li data-v="${esc(v.id)}"><button class="petit" data-a="jouer" type="button" aria-label="Écouter">${JOUER}</button><p>${esc(v.fr)}${v.pular ? `<br>« ${esc(v.pular)} »` : ""}<br><small>${esc(v.nom)}, ${duree(v.duree)}, ${STATUT[v.statut]}</small></p><button class="petit" data-a="sup" type="button" aria-label="Supprimer"><svg viewBox="0 0 24 24"><path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg></button></li>`).join("")}</ul>`;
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
  const envoi = [...voix], csv = x => `"${String(x ?? "").replace(/"/g, '""')}"`, nom = v => `audio/${v.id}.${ext(v.type)}`;
  const col = ["file_name", "transcription", "traduction_fr", "langue", "duree_s", "personne", "region", "voix", "statut", "verifie_par_un_autre"];
  const lignes = envoi.map(v => [nom(v), v.pular, v.fr, "fuf", v.duree.toFixed(2), v.personne, v.lieu, v.genre, v.statut, v.parId ? v.parId !== v.personne ? "oui" : "non" : ""].map(csv).join(","));
  const t = s => new TextEncoder().encode(s);
  const zip = faireZip([{nom:"metadata.csv", octets:t([col.join(","), ...lignes].join("\n"))},
    {nom:"haala.json", octets:t(JSON.stringify({version:1, voix:envoi.map(({audio, sauve, ...v}) => ({...v, fichier:nom(v)}))}))},
    ...envoi.map(v => ({nom:nom(v), octets:new Uint8Array(v.audio)}))]);
  const d = new Date(), filename = `haala-pular-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}.zip`;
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
      if (!o || !txt("id") || !(x.duree > 0) || !STATUT[x.statut] || !/^audio\//.test(x.type)) continue;
      const deja = voix.find(v => v.id === x.id);
      if (deja) { if (deja.statut === "attente" && x.statut !== "attente") { const u = {...deja, statut:x.statut, par:txt("par"), parId:txt("parId"), sauve:false}; await ecrire("voix", u); Object.assign(deja, u); maj++; } continue; }
      const v = {id:txt("id"), item:txt("item"), fr:txt("fr"), pular:txt("pular"), audio:o.buffer, type:txt("type"), duree:+x.duree, date:txt("date"), personne:txt("personne"), nom:txt("nom"), lieu:txt("lieu"), genre:txt("genre"), accord:txt("accord"), statut:x.statut, par:txt("par"), parId:txt("parId"), sauve:false};
      await ecrire("voix", v); voix.push(v); n++;
    }
  } catch { menu(); mesVoix(); return avis("Impossible de tout ajouter. Choisis un fichier ZIP créé par Haala et vérifie l'espace libre."); }
  menu(); mesVoix(); avis(n || maj ? `${n} voix ajoutée${n > 1 ? "s" : ""}, ${maj} avis reçu${maj > 1 ? "s" : ""}.` : "Ces voix sont déjà ici.");
}

/* Personnes : un même téléphone peut servir à tout le village */
$("p-lieu").innerHTML = '<option value="">Choisir</option>' + LIEUX.map(l => `<option>${l}</option>`).join("");
const montrerMoi = () => $("qui").textContent = moi ? moi.nom : "Qui parle ?";
function profil() {
  if (enreg) return;
  $("connus").innerHTML = gens.map(g => `<button class="${g === moi ? "plein" : "doux"}" type="button" data-g="${esc(g.id)}">${esc(g.nom)}</button>`).join("");
  $("profil").showModal();
}
const choisir = g => { moi = g; etat.moi = g.id; essai = null; montrerMoi(); $("profil").close(); vue(etat.vue); };
$("qui").onclick = profil; $("p-fermer").onclick = () => $("profil").close();
$("p-lire").onclick = () => dire(document.querySelector(".accord span").textContent);
$("connus").onclick = e => { const b = e.target.closest("button"); if (b) choisir(gens.find(g => g.id === b.dataset.g)); };
$("f-profil").onsubmit = async e => {
  e.preventDefault();
  const g = {id:uid(), nom:$("p-nom").value.trim(), lieu:$("p-lieu").value, voix:$("p-voix").value, accord:new Date().toISOString()};
  if (!g.nom) return $("p-nom").focus();
  try { await ecrire("gens", g); } catch { return avis("Plus de place sur le téléphone."); }
  gens.push(g); e.target.reset(); choisir(g);
};

/* Menu */
const VUES = {parler:["Parler", '<rect x="8.5" y="2.5" width="7" height="12" rx="3.5"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', parler], verifier:["Vérifier", '<path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>', verifier], apprendre:["Apprendre", '<path d="M12 6Q7 3 2 4.5v14Q7 17 12 20zM12 6q5-3 10-1.5v14Q17 17 12 20z"/>', apprendre], voix:["Voix", '<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>', mesVoix]};
function menu() {
  const n = voix.filter(v => v.statut === "attente").length;
  $("nav").innerHTML = Object.entries(VUES).map(([id, [t, s]]) => `<button type="button" data-v="${id}" ${id === etat.vue ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24">${s}</svg><span>${t}${id === "verifier" && n ? ` <span>${n}</span>` : ""}</span></button>`).join("");
}
function vue(id) {
  if (enreg) return avis("Arrête d'abord l'enregistrement.");
  lecteur.pause(); $("essai").pause();
  etat.vue = VUES[id] ? id : "parler"; retenir();
  for (const k in VUES) $("v-" + k).hidden = k !== etat.vue;
  $("avis").hidden = true; menu(); VUES[etat.vue][2](); document.querySelector("main").scrollTop = 0;
}
$("nav").onclick = e => { const b = e.target.closest("button"); if (b) vue(b.dataset.v); };

(async () => {
  await ouvrir();
  try { [voix, gens] = await Promise.all([lireTout("voix"), lireTout("gens")]); } catch { avis("Les voix gardées n'ont pas pu être lues."); }
  moi = gens.find(g => g.id === etat.moi) || null;
  montrerMoi(); vue(etat.vue);
  $("installer").hidden = !iphone || !!window.claude || navigator.standalone === true;
  navigator.storage?.persist?.().catch(() => {});
  if (window.claude) dl = await claude.use("downloads").catch(() => null);
  else if (!tel) navigator.serviceWorker?.register("sw.js").catch(() => {});
})();
}
