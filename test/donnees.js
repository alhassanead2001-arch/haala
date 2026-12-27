// Phrases à dire en pular. Garder les « id » : les voix enregistrées y sont liées.
const THEMES = [["images","Images"],["compter","Compter"],["saluer","Saluer"],["sante","Santé"],["champ","Champ"],["ecole","École"],["raconter","Raconter"],["mots","Vos mots"]];
const D = {
 eau:'<path d="M50 6C36 30 22 44 22 62a28 28 0 0 0 56 0C78 44 64 30 50 6z" fill="#2f8fe0"/><path d="M50 6c14 24 28 38 28 56a28 28 0 0 1-28 28c12-12 14-52 0-84z" fill="#1d6fb8"/><path d="M34 60a16 16 0 0 0 10 16" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
 soleil:'<g stroke="#f29a1f" stroke-width="7" stroke-linecap="round"><path d="M50 6v10M50 84v10M6 50h10M84 50h10M19 19l7 7M74 74l7 7M81 19l-7 7M26 74l-7 7"/></g><circle cx="50" cy="50" r="25" fill="#ffc531"/>',
 lune:'<rect x="4" y="4" width="92" height="92" rx="16" fill="#171f58"/><path d="M62 18a34 34 0 1 0 20 50A30 30 0 0 1 62 18z" fill="#ffe9a3"/><g fill="#fff"><circle cx="76" cy="30" r="3"/><circle cx="84" cy="48" r="2"/><circle cx="22" cy="20" r="2"/></g>',
 maison:'<path d="M22 48h56v42H22z" fill="#d99a62"/><path d="M58 48h20v42H58z" fill="#b97b46"/><path d="M50 6L8 54q42 10 84 0z" fill="#a97a2e"/><path d="M50 6l42 48q-14 4-28 5z" fill="#855c1c"/><path d="M42 90V70a8 8 0 0 1 16 0v20z" fill="#50301a"/>',
 arbre:'<path d="M44 92l3-40h7l4 40z" fill="#7a4a24"/><circle cx="33" cy="42" r="21" fill="#2f9447"/><circle cx="66" cy="42" r="22" fill="#23783a"/><circle cx="50" cy="26" r="22" fill="#38a653"/>',
 poisson:'<path d="M66 50l28-20v40z" fill="#d95f2b"/><path d="M4 52c18-32 52-32 72 0-20 28-54 28-72 0z" fill="#f28a3c"/><path d="M4 52c18 28 52 28 72 0-20 10-50 12-72 0z" fill="#d95f2b"/><circle cx="24" cy="46" r="5" fill="#fff"/><circle cx="23" cy="46" r="2.5"/><path d="M40 34q9 18 0 34" fill="none" stroke="#a8411a" stroke-width="3"/>',
 vache:'<path d="M20 26C6 20 6 8 12 4c2 10 10 12 20 14zM80 26c14-6 14-18 8-22-2 10-10 12-20 14z" fill="#e9dcc0"/><path d="M26 34L4 40q6 12 22 8zM74 34l22 6q-6 12-22 8z" fill="#8a4c25"/><path d="M26 20q24-10 48 0l-4 44H30z" fill="#a9602f"/><path d="M44 17h12l4 45H40z" fill="#fff"/><ellipse cx="50" cy="74" rx="25" ry="19" fill="#f2b8a4"/><circle cx="41" cy="73" r="4" fill="#6b2f22"/><circle cx="59" cy="73" r="4" fill="#6b2f22"/><circle cx="35" cy="42" r="4.5"/><circle cx="65" cy="42" r="4.5"/>',
 oeuf:'<ellipse cx="50" cy="90" rx="30" ry="5" fill="#0002"/><path d="M50 8c18 0 32 30 32 50a32 32 0 0 1-64 0C18 38 32 8 50 8z" fill="#fff" stroke="#c9b795" stroke-width="3"/><path d="M62 16c12 12 18 30 18 42a30 30 0 0 1-32 30c20-10 24-48 14-72z" fill="#eadcc0"/>',
 oeil:'<path d="M4 50Q50 6 96 50 50 94 4 50z" fill="#fff" stroke="#4a2614" stroke-width="5"/><circle cx="50" cy="50" r="20" fill="#6b3a1c"/><circle cx="50" cy="50" r="10"/><circle cx="57" cy="43" r="5" fill="#fff"/>',
 mangue:'<path d="M60 18c26 6 34 34 20 54S36 96 20 78 14 40 30 28s18-12 30-10z" fill="#f6a821"/><path d="M60 18c26 6 34 34 20 54-8 12-22 20-36 19 26-14 34-44 16-73z" fill="#e4572e"/><path d="M58 20q2-10 8-14" stroke="#6b4423" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M64 12q18-10 28 2-14 8-28-2z" fill="#2f9447"/>',
 feu:'<path d="M52 4c4 20 30 30 30 56a32 32 0 0 1-64 0c0-14 8-20 10-32 8 4 10 10 10 16C48 34 54 22 52 4z" fill="#e8452c"/><path d="M52 42c2 12 16 16 16 30a18 18 0 0 1-36 0c0-10 6-12 8-20 4 2 5 5 5 8 5-5 8-10 7-18z" fill="#ffc531"/>',
 livre:'<path d="M50 24Q30 12 6 18v62q24-6 44 6 20-12 44-6V18Q70 12 50 24z" fill="#d62f2a"/><path d="M50 28Q32 16 12 21v52q20-4 38 6z" fill="#fff"/><path d="M50 28q18-12 38-7v52q-20-4-38 6z" fill="#e6e6ee"/><path d="M19 34q12-2 23 4M19 46q12-2 23 4M19 58q12-2 23 4M81 34q-12-2-23 4M81 46q-12-2-23 4M81 58q-12-2-23 4" fill="none" stroke="#7b84ad" stroke-width="3"/>',
 riz:'<path d="M16 50C22 22 78 22 84 50z" fill="#fff" stroke="#c4c8d8" stroke-width="2"/><g fill="none" stroke="#aab0c8" stroke-width="3" stroke-linecap="round"><path d="M34 40l5-3M48 33l5 2M62 41l5-3M46 44l5-1M56 35l3-3"/></g><path d="M6 50h88c0 24-16 38-30 38H36C22 88 6 74 6 50z" fill="#2f6fd0"/><path d="M94 50c0 24-16 38-30 38H52c16-4 26-18 28-38z" fill="#1f509f"/>',
 marmite:'<path d="M20 44h60c8 10 8 44-14 44H34C12 88 12 54 20 44z" fill="#464b5e"/><path d="M64 44h16c8 10 8 44-14 44H52c14-8 18-30 12-44z" fill="#2d3040"/><path d="M12 36h76v10H12z" fill="#6a7088"/><path d="M42 36q0-10 8-10t8 10" fill="none" stroke="#6a7088" stroke-width="5"/><path d="M14 56H4M96 56H86" stroke="#6a7088" stroke-width="7" stroke-linecap="round"/><path d="M32 22q-6-6 0-14M68 22q-6-6 0-14" fill="none" stroke="#9aa3c4" stroke-width="4" stroke-linecap="round"/>'
};
const dessin = (s, nom) => `<svg viewBox="0 0 100 100" role="img" aria-label="${nom}">${s}</svg>`;
// Un nombre est montré par autant de points, rangés par cinq.
const points = n => { let s = ""; for (let i = 0; i < n; i++) s += `<circle cx="${12 + (i % 5) * 19}" cy="${(n > 5 ? 38 : 50) + (i > 4 ? 26 : 0)}" r="8" fill="#d62f2a"/>`; return s; };
const PHRASES = [
 ...[["eau","L'eau"],["soleil","Le soleil"],["lune","La lune"],["maison","La case"],["arbre","L'arbre"],["poisson","Le poisson"],["vache","La vache"],["oeuf","L'œuf"],["oeil","L'œil"],["mangue","La mangue"],["feu","Le feu"],["livre","Le livre"],["riz","Le riz"],["marmite","La marmite"]].map(([i,fr]) => ({id:"img-"+i, theme:"images", fr, svg:dessin(D[i],fr)})),
 ...["Un","Deux","Trois","Quatre","Cinq","Six","Sept","Huit","Neuf","Dix"].map((fr,i) => ({id:"nb-"+(i+1), theme:"compter", fr, svg:dessin(points(i+1),fr)})),
 ...Object.entries({
  saluer:["Bonjour, comment vas-tu ?","Est-ce que la famille va bien ?","Merci beaucoup.","Comment t'appelles-tu ?","Je viens du village.","Sois le bienvenu.","À demain."],
  sante:["Lave tes mains avec du savon avant de manger.","Fais bouillir l'eau avant de la boire.","L'enfant a de la fièvre.","Il faut l'emmener au centre de santé.","Dors sous une moustiquaire.","J'ai mal à la tête.","Couvre bien la nourriture."],
  champ:["La pluie va tomber aujourd'hui.","Nous semons le maïs.","Les vaches sont au pâturage.","Le riz est mûr.","Il faut arroser le jardin.","Combien coûte ce sac ?","Garde de bonnes graines pour l'an prochain."],
  ecole:["Viens t'asseoir ici.","Écoute bien, puis répète.","Je veux apprendre à lire.","Écris ton nom.","Quelle est la réponse ?","Tu as bien travaillé.","Je n'ai pas compris, explique encore."],
  raconter:["Raconte ta journée d'hier.","Explique comment préparer ton plat préféré.","Raconte un conte que les anciens t'ont appris.","Décris ton village à quelqu'un qui ne le connaît pas."]
 }).flatMap(([theme,l]) => l.map((fr,i) => ({id:theme+"-"+(i+1), theme, fr})))
];
const LIEUX = ["Beyla","Boffa","Boké","Conakry","Coyah","Dabola","Dalaba","Dinguiraye","Dubréka","Faranah","Forécariah","Fria","Gaoual","Guéckédou","Kankan","Kérouané","Kindia","Kissidougou","Koubia","Koundara","Kouroussa","Labé","Lélouma","Lola","Macenta","Mali","Mamou","Mandiana","Nzérékoré","Pita","Siguiri","Télimélé","Tougué","Yomou","Autre pays"];
// Langues : [id, nom, code ISO 639-3, lettres spéciales]. Ne pas changer les id : les voix y sont liées.
const LETTRES = "ɓɗɛɔŋɲɣ";
const LANGUES = [
 ["pular","Pular","fuf","ɓɗƴŋñ"], ["malinke","Malinké","emk","ɛɔŋɲ"], ["soussou","Soussou","sus","ɛɔŋɲ"], ["kissi","Kissi","kqs",LETTRES],
 ["guerze","Guerzé","gkp",LETTRES], ["toma","Toma","tod",LETTRES], ["bambara","Bambara","bam","ɛɔŋɲ"], ["konianke","Konianké","mku","ɛɔŋɲ"],
 ["kono","Kono","knu",LETTRES], ["mano","Mano","mev",LETTRES], ["dialonke","Dialonké","yal","ɛɔŋɲ"], ["diakhanke","Diakhanké","jad","ɛɔŋɲ"],
 ["kouranko","Kouranko","knk","ɛɔŋɲ"], ["lele","Lélé","llc","ɛɔŋɲ"], ["baga","Baga","mis",LETTRES], ["landouma","Landouma","ldm",LETTRES],
 ["nalou","Nalou","naj",LETTRES], ["coniagui","Coniagui","cou",LETTRES], ["bassari","Bassari","bsc",LETTRES], ["badiaranke","Badiaranké","pbp",LETTRES]
];
// Régions : [id, nom, langues, couleur, haut et bas de sa partie dans images/quatre.webp (en %)]
const REGIONS = [
 ["basse","Basse-Guinée",["soussou","baga","nalou","landouma"],"#08749a",9,52],
 ["moyenne","Moyenne-Guinée",["pular","diakhanke","coniagui","bassari","badiaranke"],"#2f7a1c",9,50],
 ["haute","Haute-Guinée",["malinke","kouranko","dialonke","lele"],"#b84c00",51,78],
 ["foret","Guinée forestière",["kissi","toma","guerze","kono","mano","konianke"],"#0a5f42",50,91]
];
