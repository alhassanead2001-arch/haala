// Isole la voix sur le téléphone, sans internet : RNNoise (réseau de neurones) retire le bruit,
// puis on coupe les silences du début et de la fin et on met la voix au bon volume.
let rn = null;
const chargerRn = () => rn ||= createRNNWasmModule({locateFile: f => f}).catch(e => { rn = null; throw e; });
const HZ = 48000, PAS = 480, SORTIE = 24000;

async function enMono48(octets) {
  const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const son = await new Promise((ok, non) => { const p = new C(1, 1, HZ).decodeAudioData(octets.slice(0), ok, non); p?.catch?.(non); });
  const c = new C(1, Math.max(1, Math.ceil(son.duration * HZ)), HZ), s = c.createBufferSource(), f = c.createBiquadFilter();
  f.type = "highpass"; f.frequency.value = 75; // vent, moteur, chocs du téléphone
  s.buffer = son; s.connect(f).connect(c.destination); s.start();
  return (await c.startRendering()).getChannelData(0);
}
async function reechantillonner(x, hz) {
  const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const c = new C(1, Math.ceil(x.length * hz / HZ), hz), b = c.createBuffer(1, x.length, HZ), s = c.createBufferSource();
  b.getChannelData(0).set(x); s.buffer = b; s.connect(c.destination); s.start();
  return (await c.startRendering()).getChannelData(0);
}
function enWav(x, hz) {
  const v = new DataView(new ArrayBuffer(44 + x.length * 2)), t = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  t(0, "RIFF"); v.setUint32(4, 36 + x.length * 2, true); t(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, hz, true); v.setUint32(28, hz * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, "data"); v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
  return v.buffer;
}
// Renvoie {audio, type, duree, voix} ; voix = false si on n'entend presque personne parler.
async function nettoyer(octets) {
  const x = await enMono48(octets), M = await chargerRn(), n = Math.floor(x.length / PAS);
  const etat = M._rnnoise_create(), p = M._malloc(PAS * 4), y = new Float32Array(n * PAS), vad = new Float32Array(n), force = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < PAS; j++) M.HEAPF32[(p >> 2) + j] = x[i * PAS + j] * 32768;
    vad[i] = M._rnnoise_process_frame(etat, p, p);
    let e = 0;
    for (let j = 0; j < PAS; j++) { const z = M.HEAPF32[(p >> 2) + j] / 32768; y[i * PAS + j] = z; e += z * z; }
    force[i] = e / PAS;
    if (i % 1500 === 1499) await new Promise(r => setTimeout(r)); // laisse respirer l'écran
  }
  M._rnnoise_destroy(etat); M._free(p);
  const parle = [...vad.keys()].filter(i => vad[i] > .6 && force[i] > 1e-7);
  if (parle.length < 12) return {voix: false};
  const a = Math.max(0, parle[0] - 18) * PAS, b = Math.min(n, parle[parle.length - 1] + 30) * PAS, z = y.slice(a, b);
  const niveau = Math.sqrt(parle.reduce((s, i) => s + force[i], 0) / parle.length), gain = Math.min(20, .12 / niveau);
  const fondu = 480;
  for (let i = 0; i < z.length; i++) {
    let g = z[i] * gain; const m = Math.abs(g);
    if (m > .7) g = Math.sign(g) * (.7 + .28 * Math.tanh((m - .7) / .28)); // adoucit les pics
    z[i] = g * Math.min(1, i / fondu, (z.length - i) / fondu);
  }
  return {audio: enWav(await reechantillonner(z, SORTIE), SORTIE), type: "audio/wav", duree: z.length / HZ, voix: true};
}
// Hauteurs de barres pour dessiner la voix
async function barres(octets, nb = 44) {
  const x = await enMono48(octets), t = Math.max(1, Math.floor(x.length / nb)), r = [];
  for (let i = 0; i < nb; i++) { let m = 0; for (let j = i * t; j < (i + 1) * t; j += 8) m = Math.max(m, Math.abs(x[j] || 0)); r.push(m); }
  const h = Math.max(...r, .01); return r.map(v => Math.max(.08, v / h));
}
