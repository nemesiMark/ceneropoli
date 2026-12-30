// Trame fini dei mobili: sette immagini continue che lo shader ripete sugli oggetti visti da vicino (venature, fili della stoffa, graffi, grana, pelo).
//   node scarica.mjs mobili      scarica le superfici fotografate di partenza (Poly Haven, CC0)
//   node trame.mjs [foto.jpg]    scrive assets/trame: 0.jpg ... 6.jpg e oggetti.bin (un byte per vertice di assets/oggetti: rifallo dopo oggetti.mjs); con il nome di una foto mostra le trame illuminate di lato
// Rosso: colore del punto rispetto a quello medio attorno (0,5 = uguale). Verde e blu: pendenza verso destra e verso l'alto, come in una normale.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { TRAME } from '../js/strati.js'; import { trameDi, densita } from './densita.mjs';
const DA = '/tmp/cnp/ph/superfici/', QUI = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(QUI, '../assets/trame/'), N = 512;
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), caso = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// sfuma un'immagine che si ripete (deviazione in punti lungo x e lungo y)
function sfuma(a, sx, sy = sx) {
  const nucleo = (s) => { const r = Math.ceil(s * 2.6), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))), t = k.reduce((x, y) => x + y, 0); return [r, k.map((v) => v / t)]; }, [r, k] = nucleo(sx), [q, h] = nucleo(sy), b = new Float32Array(N * N), o = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (let i = -r; i <= r; i++) v += a[y * N + ((x + i) % N + N) % N] * k[i + r]; b[y * N + x] = v; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (let i = -q; i <= q; i++) v += b[(((y + i) % N + N) % N) * N + x] * h[i + q]; o[y * N + x] = v; } return o;
}
const pendenze = (L, forza) => { const x = new Float32Array(N * N), y = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; x[k] = -(L[j * N + (i + 1) % N] - L[j * N + (i + N - 1) % N]) / 2; y[k] = (L[((j + 1) % N) * N + i] - L[((j + N - 1) % N) * N + i]) / 2; } const k = forza / Math.hypot(scarto(x), scarto(y)); return { x: x.map((v) => v * k), y: y.map((v) => v * k) }; };
const media = (a) => a.reduce((x, y) => x + y, 0) / a.length, scarto = (a) => { const m = media(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
const fini = (a, s) => { const b = sfuma(a, s); return a.map((v, i) => v - b[i]); }; // toglie le macchie larghe: quelle ci sono già nelle carte dei mobili
const morbido = (v, t) => v / Math.sqrt(1 + (v / t) ** 2); // smorza i valori più forti: un gruppo di punti scuri si riconosce quando l'immagine si ripete
const lineare = (v) => (v / 255) ** 2.2;

// da una foto con il suo rilievo. parte = quanta foto si tiene (il resto serve a renderla di nuovo continua), s = macchie da togliere in punti
async function foto(id, { parte = 1, s = 9, colore = 0.12, rilievo = 0.16, gira = false }) {
  const L = Math.round(N / parte), leggi = async (f) => { let p = sharp(`${DA}${id}/${f}.jpg`).resize(L, L); if (gira) p = sharp(await p.png().toBuffer()).rotate(90); return p.removeAlpha().toColourspace('srgb').raw().toBuffer(); }, d = await leggi('diff'), n = await leggi('nor');
  const pieno = [new Float32Array(L * L), new Float32Array(L * L), new Float32Array(L * L)]; for (let k = 0; k < L * L; k++) { pieno[0][k] = lineare(d[k * 3]) * 0.3 + lineare(d[k * 3 + 1]) * 0.55 + lineare(d[k * 3 + 2]) * 0.15; pieno[1][k] = n[k * 3] / 127.5 - 1; pieno[2][k] = n[k * 3 + 1] / 127.5 - 1; }
  const B = Math.min(L - N, 90), [C, X, Y] = pieno.map((a) => { if (!B) return a; const o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = lim(x / B), q = lim(y / B), v = (i, j) => a[j * L + i], u = (j) => v(x, j) * p + (p < 1 ? v(x + N, j) * (1 - p) : 0); o[y * N + x] = u(y) * q + (q < 1 ? u(y + N) * (1 - q) : 0); } return o; });
  const b = sfuma(C, s), c = C.map((v, i) => v / Math.max(b[i], 1e-4) - 1), x = fini(X, s), y = fini(Y, s), kc = colore / scarto(c), kr = rilievo / Math.hypot(scarto(x), scarto(y)); return { c: c.map((v) => v * kc), x: x.map((v) => v * kr), y: y.map((v) => v * kr) };
}
// legno: fibre lungo x, pori scuri e sottili, un po' della superficie fotografata
async function legno() {
  const R = caso(41), f = await foto('wood_table_worn', { s: 7, colore: 0.055, rilievo: 0.045 }), r = Float32Array.from({ length: N * N }, () => R() - 0.5), a = sfuma(r, 15, 0.62), b = sfuma(Float32Array.from({ length: N * N }, () => R() - 0.5), 34, 1.7), ka = 0.075 / scarto(a), kb = 0.05 / scarto(b), c = a.map((v, i) => v * ka + b[i] * kb), h = c.map((v) => v * 1.2);
  for (let g = 0; g < 1500; g++) { let x = R() * N, y = R() * N; const l = 5 + 30 * R() ** 2, k = 0.10 + 0.24 * R() ** 2, d = (R() - 0.5) * 0.05; for (let t = 0; t < l; t++) { const w = k * Math.max(0, Math.sin(Math.PI * (t + 0.5) / l)) ** 0.6, Y = Math.floor(y), e = y - Y; for (const [j, p] of [[0, 1 - e], [1, e]]) { const i = (((Y + j) % N + N) % N) * N + ((Math.round(x) % N) + N) % N; c[i] -= w * p; h[i] -= w * p * 1.3; } x++; y += d; } }
  const m = media(c), p = pendenze(sfuma(h, 0.5), 0.10); return { c: c.map((v, i) => v - m + f.c[i]), x: p.x.map((v, i) => v + f.x[i]), y: p.y.map((v, i) => v + f.y[i]) };
}
// vernice, plastica e smalto: buccia d'arancia, graffi sottili e puntini di sporco
function vernice() {
  const R = caso(77), r = Float32Array.from({ length: N * N }, () => R() - 0.5), a = sfuma(r, 2.2), b = sfuma(r, 5), h = a.map((v, i) => v - b[i]), kh = 0.028 / scarto(h), H = h.map((v) => v * kh), c = new Float32Array(N * N), sc = sfuma(r, 0.8); const ks = 0.02 / scarto(sc); for (let i = 0; i < c.length; i++) c[i] = sc[i] * ks;
  const punto = (x, y, k, v) => { const i = ((Math.round(y) % N + N) % N) * N + (Math.round(x) % N + N) % N; c[i] += v * k; H[i] -= 0.3 * Math.abs(k); };
  for (let g = 0; g < 130; g++) { let x = R() * N, y = R() * N, d = R() * 6.283; const l = 8 + 60 * R() ** 2.8, v = R() < 0.6 ? 0.07 + 0.11 * R() : -0.12 - 0.14 * R(), cur = (R() - 0.5) * 0.012, f = 0.35 + 0.65 * R(); for (let t = 0; t < l; t += 0.5) { const k = Math.sin(Math.PI * t / l) ** 0.5 * f * 0.5; punto(x, y, k, v); x += Math.cos(d) * 0.5; y += Math.sin(d) * 0.5; d += cur * 0.5; } }
  for (let g = 0; g < 420; g++) { const x = R() * N, y = R() * N, q = 0.5 + 1.6 * R() ** 3; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const e = Math.hypot(i, j); if (e < q + 0.7) c[(((y + j | 0) % N + N) % N) * N + ((x + i | 0) % N + N) % N] -= 0.16 * lim(q + 0.7 - e); } }
  return { c: sfuma(c, 0.55), ...pendenze(sfuma(H, 0.6), 0.03) };
}
const RICETTE = { legno, vernice, ferro: () => foto('rusty_metal_02', { parte: 0.6, s: 7, colore: 0.13, rilievo: 0.20 }), stoffa: () => foto('rough_linen', { s: 10, colore: 0.12, rilievo: 0.24 }), pelle: () => foto('brown_leather', { s: 9, colore: 0.07, rilievo: 0.20 }), cemento: () => foto('rough_concrete', { parte: 0.488, s: 9, colore: 0.10, rilievo: 0.24 }), pelo: () => foto('curly_teddy_natural', { s: 13, colore: 0.17, rilievo: 0.30 }) };

fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true }); const mostra = []; let peso = 0;
for (const [i, [nome]] of TRAME.entries()) {
  const { c, x, y } = await RICETTE[nome](), b = Buffer.alloc(N * N * 3); let fuori = 0; for (let k = 0; k < N * N; k++) for (const [e, v] of [[0, morbido(c[k], 0.3)], [1, morbido(x[k], 0.7)], [2, morbido(y[k], 0.7)]]) { if (Math.abs(v) > 1) fuori++; b[k * 3 + e] = Math.round(127.5 + 127.5 * lim(v, -1, 1)); }
  const f = `${OUT}${i}.jpg`; await sharp(b, { raw: { width: N, height: N, channels: 3 } }).jpeg({ quality: 84, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(f); peso += fs.statSync(f).size; console.log(i, nome, (fs.statSync(f).size / 1024).toFixed(0) + ' KB', fuori ? 'valori tagliati: ' + fuori : '');
  if (process.argv[2]) { const v = Buffer.alloc(N * N * 3), l = [-0.6, 0.5, 0.62]; for (let k = 0; k < N * N; k++) { const n = [x[k], y[k], Math.sqrt(Math.max(0.05, 1 - x[k] ** 2 - y[k] ** 2))], d = Math.max(0, n[0] * l[0] + n[1] * l[1] + n[2] * l[2]) / l[2], a = 0.18 * (1 + c[k]) * d; v[k * 3] = v[k * 3 + 1] = v[k * 3 + 2] = 255 * lim(a) ** (1 / 2.2); } mostra.push(await sharp(v, { raw: { width: N, height: N, channels: 3 } }).extract({ left: 0, top: 0, width: 256, height: 256 }).png().toBuffer()); }
}
// raccolta assets/oggetti: 24 byte per vertice, nessuno libero
{
  const D = path.join(QUI, '../assets/oggetti/'), J = JSON.parse(fs.readFileSync(D + 'oggetti.json')), b = fs.readFileSync(D + 'oggetti.bin'), nv = J.vertici, o = new Uint8Array(nv), im = await Promise.all(J.strati.map((_, i) => sharp(`${D}${String(i).padStart(2, '0')}c.webp`).removeAlpha().raw().toBuffer({ resolveWithObject: true }))), dire = [];
  for (const [nome, q] of Object.entries(J.oggetti)) {
    const v0 = q.lod[0][0], v1 = Math.max(...q.lod.map(([v, n]) => v + n)), n = v1 - v0, p = new Float32Array(n * 3), uv = new Float32Array(n * 2), st = new Uint8Array(n), i = []; for (let k = 0; k < n; k++) { const e = (v0 + k) * 24; for (let c = 0; c < 3; c++) p[k * 3 + c] = b.readFloatLE(e + c * 4); st[k] = b.readInt8(e + 15); uv[k * 2] = b.readFloatLE(e + 16) * 512; uv[k * 2 + 1] = b.readFloatLE(e + 20) * 512; }
    for (const [v, , ii, ni] of q.lod) for (let k = 0; k < ni; k++) i.push(b.readUInt16LE(nv * 24 + (ii + k) * 2) + v - v0); const t = trameDi(nome, { p, uv, i }, (v, x, y) => { const { data, info } = im[st[v]], w = info.width, X = ((Math.floor(x * w / 512) % w) + w) % w, Y = ((Math.floor(y * w / 512) % w) + w) % w, e = (Y * w + X) * info.channels; return [data[e], data[e + 1], data[e + 2]]; }); o.set(t, v0);
    const d = [...t].filter((x) => x).map(densita).sort((x, y) => x - y); if (d.length) dire.push(`${nome} ${d[d.length >> 1].toFixed(0)}`);
  }
  fs.writeFileSync(OUT + 'oggetti.bin', o); peso += nv; console.log('punti al metro (512 per strato):', dire.join(', '));
}
console.log('assets/trame', (peso / 1024).toFixed(0) + ' KB'); if (process.argv[2]) await sharp({ create: { width: 770, height: 514, channels: 3, background: '#111' } }).composite(mostra.map((input, k) => ({ input, left: k % 3 * 257, top: (k / 3 | 0) * 257 }))).jpeg({ quality: 90 }).toFile(process.argv[2]);
