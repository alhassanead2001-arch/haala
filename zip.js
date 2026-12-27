// ZIP sans compression (l'audio est déjà compressé). Pas de bibliothèque : l'appli reste légère.
const CRC = Uint32Array.from({length:256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = u => { let c = ~0; for (const b of u) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
function faireZip(fichiers) { // [{nom, octets}]
  const parts = [], central = []; let pos = 0, taille = 0;
  for (const {nom, octets} of fichiers) {
    const n = new TextEncoder().encode(nom), crc = crc32(octets);
    const h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x04034b50, true); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true);
    for (const [v, d] of [[h, 4], [c, 6]]) {
      v.setUint16(d, 20, true); v.setUint16(d + 2, 0x800, true); v.setUint16(d + 8, 0x21, true);
      v.setUint32(d + 10, crc, true); v.setUint32(d + 14, octets.length, true); v.setUint32(d + 18, octets.length, true); v.setUint16(d + 22, n.length, true);
    }
    c.setUint32(42, pos, true);
    parts.push(h.buffer, n, octets); central.push(c.buffer, n);
    pos += 30 + n.length + octets.length; taille += 46 + n.length;
  }
  const f = new DataView(new ArrayBuffer(22));
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, fichiers.length, true); f.setUint16(10, fichiers.length, true);
  f.setUint32(12, taille, true); f.setUint32(16, pos, true);
  return new Blob([...parts, ...central, f.buffer], {type:"application/zip"});
}
function lireZip(buf) { // renvoie Map nom -> octets
  const v = new DataView(buf), u = new Uint8Array(buf), r = new Map();
  let f = buf.byteLength - 22;
  while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--;
  if (f < 0) throw Error("zip");
  let p = v.getUint32(f + 16, true);
  for (let i = v.getUint16(f + 10, true); i > 0; i--) {
    if (v.getUint32(p, true) !== 0x02014b50 || v.getUint16(p + 10, true) !== 0) throw Error("zip");
    const crc = v.getUint32(p + 16, true), t = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), o = v.getUint32(p + 42, true);
    const d = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), octets = u.slice(d, d + t);
    if (crc32(octets) !== crc) throw Error("zip");
    r.set(new TextDecoder().decode(u.subarray(p + 46, p + 46 + n)), octets);
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return r;
}
