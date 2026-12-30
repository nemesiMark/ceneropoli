// Raccoglie alberi e piante (verde.py), torrette e oggetti all'aperto (esterni.py) in assets/esterni: modelli, colore con ritaglio, rilievo e ruvidità.
//   node esterni.mjs            rifà tutto
//   node esterni.mjs modelli    solo i modelli (le immagini restano)
//   node esterni.mjs tela,juta  i modelli e solo le immagini di questi strati
// Prima servono: node scarica.mjs esterni, poi foglie.py, verde.py ed esterni.py (il comando è in cima a ogni file).
import fs from 'node:fs';
import sharp from 'sharp';
import { MeshoptEncoder } from 'meshoptimizer';
const FUORI = new URL('../assets/esterni/', import.meta.url).pathname, SUP = '/tmp/cnp/ph/superfici/', OGG = '/tmp/cnp/ph/oggetti/', CARTE = '/tmp/cnp/verde/carte/', CARTE2 = '/tmp/cnp/esterni/carte/', MODELLI = ['/tmp/cnp/verde/modelli/', '/tmp/cnp/esterni/modelli/'], soloModelli = process.argv[2] === 'modelli', scelti = !soloModelli && process.argv[2] ? process.argv[2].split(',') : null, Lc = 1024, Ln = 512;
fs.mkdirSync(FUORI, { recursive: true });
const sup = (id, o) => ({ col: `${SUP}${id}/diff.jpg`, ao: `${SUP}${id}/ao.jpg`, nor: `${SUP}${id}/nor.jpg`, ruv: `${SUP}${id}/rough.jpg`, ...o }), carta = (n, r, o) => ({ col: `${CARTE}${n}_col.png`, nor: `${CARTE}${n}_nor.png`, r, a: 1, ...o });
// L'ordine conta: da «juta» in poi gli strati prendono sempre una tinta (TINTE_EST in js/strati.js); gli altri la prendono solo sugli oggetti di esterni.py (o: 1)
const STRATI = [
  ['platano', sup('japanese_sycamore')], ['tiglio', sup('bark_willow_02')], ['pino', sup('pine_bark')], ['legno', sup('rough_wood')],
  ['rami', carta('rami', 0.88)], ['leccio', carta('leccio', 0.62, { luce: 0.88 })], ['conifere', carta('conifere', 0.7)], ['edera', carta('edera', 0.58)], ['erbe', carta('erbe', 0.74, { fiori: 1 })], ['erba', carta('erba', 0.8)], ['foglieT', carta('foglieT', 0.86)],
  ['felce', { col: `${OGG}fern_02/textures/fern_02_diff_1k.jpg`, alfa: `${OGG}fern_02/textures/alfa.png`, nor: `${OGG}fern_02/textures/fern_02_nor_gl_1k.jpg`, r: 0.72, a: 1 }],
  ['juta', sup('hessian_230')], ['tela', sup('rough_linen', { neutra: 0.66 })], ['cemento', sup('rough_concrete', { luce: 0.78 })], ['grezzo', sup('granular_concrete')], ['assi', sup('wood_planks_grey')], ['ruggine', sup('rusty_metal_04')], ['lamiera', sup('worn_corrugated_iron')], ['terra', sup('dry_mud_field_001')], ['ghiaia', sup('gravel_concrete_03')],
  ['sacchi', { col: `${CARTE2}sacchi_col.png`, nor: `${CARTE2}sacchi_nor.png`, r: 0.95 }], ['mimetica', { col: `${CARTE2}mimetica_col.png`, nor: `${CARTE2}mimetica_nor.png`, r: 0.92, a: 1 }], ['plastica', { col: `${CARTE2}plastica_col.png`, nor: `${CARTE2}plastica_nor.png`, r: 0.6 }],
];
const PRIMA = STRATI.findIndex((s) => s[0] === 'juta'), nS = new Map(STRATI.map(([n], i) => [n, i]));

// ---------------------------------------------------------------- modelli
await MeshoptEncoder.ready;
const elenco = {}, pV = [], pI = []; let nV = 0, nI = 0;
for (const cartella of MODELLI) for (const f of fs.existsSync(cartella) ? fs.readdirSync(cartella).filter((x) => x.endsWith('.json')).sort() : []) {
  const j = JSON.parse(fs.readFileSync(cartella + f)), b = fs.readFileSync(cartella + j.nome + '.bin'), F = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + j.vertici * 52)), I = new Uint32Array(b.buffer.slice(b.byteOffset + j.vertici * 52, b.byteOffset + j.vertici * 52 + j.indici * 4)), st = j.strati.map((n) => { if (!nS.has(n)) throw new Error(`${j.nome}: strato sconosciuto ${n}`); return nS.get(n); });
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], u0 = [1e9, 1e9], u1 = [-1e9, -1e9]; for (let i = 0; i < j.vertici; i++) { for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], F[i * 13 + c]); mx[c] = Math.max(mx[c], F[i * 13 + c]); } for (let c = 0; c < 2; c++) { u0[c] = Math.min(u0[c], F[i * 13 + 6 + c]); u1[c] = Math.max(u1[c], F[i * 13 + 6 + c]); } }
  const lod = []; for (const [v0, nv, i0, ni] of j.lod) {
    if (nv > 65535) throw new Error(`${j.nome}: troppi vertici (${nv})`); const ix = I.slice(i0, i0 + ni), [nuovo, usati] = MeshoptEncoder.reorderMesh(ix, true, false), B = Buffer.alloc(usati * 18); // vertici nell'ordine in cui servono: la scheda grafica ne rifà di meno
    for (let k = 0; k < nv; k++) {
      const d = nuovo[k]; if (d === 0xffffffff) continue; const s = (v0 + k) * 13, o = d * 18, q = (c) => Math.round(Math.min(1, Math.max(0, F[s + c])) * 255);
      for (let c = 0; c < 3; c++) B.writeUInt16LE(Math.round((F[s + c] - mn[c]) / (mx[c] - mn[c] || 1) * 65535), o + c * 2);
      let [x, y, z] = [F[s + 3], F[s + 4], F[s + 5]]; const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; B.writeInt8(Math.round(x * 127), o + 6); B.writeInt8(Math.round(y * 127), o + 7);
      B.writeUInt8(st[Math.round(F[s + 8])], o + 8); B.writeUInt8(q(9), o + 9); B.writeUInt8(q(10), o + 10); B.writeUInt8(q(11), o + 11); B.writeUInt8(q(12), o + 12); for (let c = 0; c < 2; c++) B.writeUInt16LE(Math.round((F[s + 6 + c] - u0[c]) / (u1[c] - u0[c] || 1) * 65535), o + 14 + c * 2);
    }
    pV.push(B); pI.push(ix); lod.push([nV, usati, nI, ni]); nV += usati; nI += ni;
  }
  // sagoma degli alberi: raggio della chioma (decimetri) in 16 direzioni per 8 fasce d'altezza. verde.js la usa per non farla entrare nei palazzi
  let sag; if (!j.ogg && mx[1] - mn[1] > 4.5 && j.lod.length > 2) { const [v0, nv] = j.lod[0]; sag = { y: +(mx[1] / 8).toFixed(3), r: Array.from({ length: 8 }, () => new Array(16).fill(0)) }; for (let i = v0; i < v0 + nv; i++) { const p = i * 13, x = F[p], y = F[p + 1], z = F[p + 2], f = Math.min(7, Math.max(0, Math.floor(y / sag.y))), k = Math.round((Math.atan2(z, x) / (2 * Math.PI) + 1) * 16) % 16; sag.r[f][k] = Math.max(sag.r[f][k], Math.round(Math.hypot(x, z) * 9)); } }
  const t3 = (v) => +v.toFixed(4); if (elenco[j.nome]) throw new Error('nome doppio: ' + j.nome); elenco[j.nome] = { lod, da: mn.map(t3), dim: mx.map((v, c) => t3(v - mn[c])), uv: [...u0, u1[0] - u0[0], u1[1] - u0[1]].map(t3), sog: j.sog, lon: j.lontano, ...(j.piatto ? { p: 1 } : {}), ...(j.ogg ? { o: 1 } : {}), ...(sag ? { sag } : {}) };
}
const ind = Buffer.alloc(nI * 2); let o = 0; for (const p of pI) for (const i of p) { ind.writeUInt16LE(i, o); o += 2; }
fs.writeFileSync(FUORI + 'esterni.bin', Buffer.concat([...pV, ind])); fs.writeFileSync(FUORI + 'esterni.json', JSON.stringify({ vertici: nV, indici: nI, prima: PRIMA, strati: STRATI.map(([n, s]) => ({ n, a: s.a || 0 })), oggetti: elenco }));
console.log('modelli', Object.keys(elenco).length, 'vertici', nV, 'triangoli', nI / 3, 'binario', ((nV * 18 + nI * 2) / 1e6).toFixed(2), 'MB');

// ---------------------------------------------------------------- immagini
// Dà un colore anche ai punti trasparenti (la media dei punti pieni vicini): da lontano i bordi delle foglie non diventano scuri
function allarga(d, n) {
  const liv = [{ n, c: new Float32Array(n * n * 4) }]; for (let i = 0; i < n * n; i++) { const a = d[i * 4 + 3] / 255; for (let k = 0; k < 3; k++) liv[0].c[i * 4 + k] = d[i * 4 + k] * a; liv[0].c[i * 4 + 3] = a; }
  while (liv.at(-1).n > 1) { const { n: m, c } = liv.at(-1), h = m / 2, q = new Float32Array(h * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) for (let k = 0; k < 4; k++) { const p = (y * 2 * m + x * 2) * 4 + k; q[(y * h + x) * 4 + k] = (c[p] + c[p + 4] + c[p + m * 4] + c[p + m * 4 + 4]) / 4; } liv.push({ n: h, c: q }); }
  let su = null; for (let l = liv.length - 1; l >= 0; l--) { const { n: m, c } = liv[l], f = new Float32Array(m * m * 3); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const p = y * m + x, a = c[p * 4 + 3], k = Math.min(1, a * 4 ** l), g = su ? ((y >> 1) * (m / 2) + (x >> 1)) * 3 : 0; for (let e = 0; e < 3; e++) f[p * 3 + e] = (a > 1e-5 ? c[p * 4 + e] / a : 0) * k + (su ? su[g + e] : 0) * (1 - k); } su = f; }
  for (let i = 0; i < n * n; i++) { for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.min(255, Math.max(0, Math.round(su[i * 3 + k]))); d[i * 4 + 3] = Math.max(1, d[i * 4 + 3]); } return d; // mai zero: il webp butta via il colore dei punti del tutto trasparenti
}
const crudo = (f, n, alfa) => { let s = sharp(f); if (alfa) s = s.ensureAlpha(); else s = s.removeAlpha(); return s.toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }).then(async ({ data, info }) => (info.width === n && info.height === n ? data : sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } }).resize(n, n, { fit: 'fill' }).raw().toBuffer())); };
let peso = 0; if (!soloModelli && !scelti) for (const f of fs.readdirSync(FUORI)) if (/^\d+[cn]\./.test(f)) fs.unlinkSync(FUORI + f);
if (!soloModelli) await Promise.all(STRATI.map(async ([nome, s], k) => {
  if (scelti && !scelti.includes(nome)) return;
  const num = String(k).padStart(2, '0'), c = await crudo(s.col, Lc, true), al = s.alfa ? await crudo(s.alfa, Lc) : null, ao = s.ao ? await crudo(s.ao, Lc) : null;
  for (let i = 0; i < Lc * Lc; i++) {
    const p = i * 4; if (al) c[p + 3] = al[i * 3]; else if (!s.a) c[p + 3] = 255; if (ao) { const m = 0.35 + 0.65 * ao[i * 3] / 255; for (let e = 0; e < 3; e++) c[p + e] *= m; } if (s.luce) for (let e = 0; e < 3; e++) c[p + e] *= s.luce;
    if (s.neutra) c[p] = c[p + 1] = c[p + 2] = c[p] * 0.3 + c[p + 1] * 0.59 + c[p + 2] * 0.11; // grigia: il colore lo decide la tinta
    if (s.fiori && c[p] > c[p + 1] * 1.12 && c[p + 2] > c[p + 1] * 1.06) { const m = (c[p] + c[p + 1] + c[p + 2]) / 3; c[p] = m * 0.92; c[p + 1] = m * 0.74; c[p + 2] = m * 0.5; } // novembre in una città morta: i fiori sono secchi
  }
  if (s.neutra) { let m = 0; for (let i = 0; i < Lc * Lc; i++) m += c[i * 4]; m = s.neutra * 255 / (m / Lc / Lc); for (let i = 0; i < Lc * Lc; i++) for (let e = 0; e < 3; e++) c[i * 4 + e] = Math.min(255, c[i * 4 + e] * m); }
  if (s.a) allarga(c, Lc); const A = await sharp(c, { raw: { width: Lc, height: Lc, channels: 4 } }).webp({ quality: s.a ? 78 : 74, alphaQuality: 90, effort: 5 }).toFile(`${FUORI}${num}c.webp`);
  const nor = await crudo(s.nor, Ln), ru = s.ruv ? await crudo(s.ruv, Ln) : null, t = Buffer.alloc(Ln * Ln * 3); for (let i = 0; i < Ln * Ln; i++) { t[i * 3] = nor[i * 3]; t[i * 3 + 1] = nor[i * 3 + 1]; t[i * 3 + 2] = ru ? ru[i * 3] : Math.round(s.r * 255); }
  const B = await sharp(t, { raw: { width: Ln, height: Ln, channels: 3 } }).jpeg({ quality: 82, chromaSubsampling: '4:4:4' }).toFile(`${FUORI}${num}n.jpg`); peso += A.size + B.size; console.log(num, nome.padEnd(9), (A.size / 1024).toFixed(0).padStart(5), 'KB colore', (B.size / 1024).toFixed(0).padStart(5), 'KB rilievo');
}));
if (!soloModelli) console.log('immagini', (peso / 1e6).toFixed(2), 'MB');
