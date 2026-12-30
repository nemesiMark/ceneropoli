// Immagini vere per i mobili: quadri, foto di famiglia, mappamondo, carta d'Italia e superfici fotografate (legno, vernice, ruggine, cemento, pelle).
//   node scarica.mjs mobili      le scarica in /tmp/cnp/ph/immagini e /tmp/cnp/ph/superfici
//   node immagini.mjs            le riduce alla misura giusta in /tmp/cnp/ph/pronte (lo fa da solo anche mobili.mjs)
//   node immagini.mjs foto.jpg   le mostra tutte insieme
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { FOGLI } from './forme.mjs';
export const DA = '/tmp/cnp/ph/', PRONTE = DA + 'pronte/';
const IM = DA + 'immagini/';

// quadri e foto: nome: [immagini, larghezza, altezza in pixel, opzioni]. L'immagine riempie il foglio; «t» = parte da tenere [x0, y0, x1, y1]
const OLIO = { tinta: [0.95, 0.91, 0.80], nitido: 0.6 }, F = 213, G = 150;
export const FOTO = {
  paese1: [['umbria'], 336, 244, { ...OLIO, t: [0.0, 0.14, 1, 1] }], paese2: [['mulino'], 336, 244, { ...OLIO, luce: 1.25 }], paese3: [['prater'], 336, 244, OLIO], paese4: [['firenze'], 336, 244, { ...OLIO, luce: 1.12 }],
  ritratto1: [['lepage'], 197, 248, OLIO], ritratto2: [['guillaumin'], 197, 248, { ...OLIO, luce: 1.1 }], ritratto3: [['beechey'], 197, 248, OLIO],
  fiori1: [['renoir'], 168, 210, OLIO], fiori2: [['verelst'], 168, 210, { ...OLIO, luce: 1.15 }],
  // foto di famiglia: due ritratti dentro un cartoncino oppure una sola foto
  foto1: [['famiglia', 'cane'], F, G, { cartoncino: '#d8cfba', t: [[0.05, 0.01, 0.95, 0.88], [0.03, 0.02, 0.97, 0.9]] }], foto2: [['scuola'], F, G, { t: [0.02, 0.05, 0.98, 0.93], tinta: [1, 0.95, 0.85] }],
  foto3: [['madre'], F, G, { t: [0, 0.03, 1, 0.56], tinta: [0.98, 0.98, 0.95], luce: 1.25 }], foto4: [['bambina', 'sedia'], F, G, { cartoncino: '#3a3430', t: [[0.2, 0.13, 0.84, 0.87], [0.14, 0.12, 0.88, 0.86]], luce: 1.15 }],
  foto5: [['mare'], F, G, { bordo: '#e9e5da', vista: { verso: 112 } }],
};
// indirizzi: Cleveland Museum of Art (accesso libero, CC0), ISTAT tramite openpolis (CC BY), Solar System Scope (CC BY 4.0), Poly Haven (CC0)
const CMA = (a) => `https://openaccess-cdn.clevelandart.org/${a}/${a}_web.jpg`;
export const INDIRIZZI = {
  'umbria.jpg': CMA('1915.88'), 'mulino.jpg': CMA('1967.19'), 'prater.jpg': CMA('1983.155'), 'firenze.jpg': CMA('1961.39'),
  'lepage.jpg': CMA('2004.17'), 'guillaumin.jpg': CMA('1980.266'), 'beechey.jpg': CMA('1978.75'), 'renoir.jpg': CMA('1941.14'), 'verelst.jpg': CMA('1982.246'),
  'famiglia.jpg': CMA('2022.357'), 'cane.jpg': CMA('2017.28'), 'scuola.jpg': CMA('2022.342'), 'madre.jpg': CMA('2001.5'), 'bambina.jpg': CMA('2003.293'), 'sedia.jpg': CMA('1999.23'),
  'mare.hdr': 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/spiaggia_di_mondello_2k.hdr',
  'terra.jpg': 'https://www.solarsystemscope.com/textures/download/8k_earth_daymap.jpg', 'regioni.json': 'https://raw.githubusercontent.com/openpolis/geojson-italy/master/geojson/limits_IT_regions.geojson',
};
// superfici fotografate: nome: [id di Poly Haven, lato vero in metri, asse della vena nella foto ('x' o 'y')]
export const SUPER = { legno: ['natural_walnut_veneer', 1, 'x'], vissuto: ['wood_table_worn', 0.55, 'x'], vernice: ['green_metal_rust', 1], ruggine: ['rust_coarse_01', 2.2], cemento: ['rough_concrete', 1.23], pelle: ['brown_leather', 0.4] };

const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const crudo = async (s) => { const { data, info } = await s.removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height, n: info.channels }; };

// ---------------------------------------------- foto da un cielo a 360 gradi (formato .hdr)
function leggiHdr(b) {
  let p = 0; const riga = () => { let s = ''; while (b[p] !== 10) s += String.fromCharCode(b[p++]); p++; return s; }; while (riga() !== ''); const [, H, , W] = riga().split(' '), w = +W, h = +H, d = new Float32Array(w * h * 3), R = new Uint8Array(w * 4);
  for (let y = 0; y < h; y++) { p += 4; for (let c = 0; c < 4; c++) for (let x = 0; x < w;) { let n = b[p++]; if (n > 128) { n -= 128; const v = b[p++]; while (n--) R[c * w + x++] = v; } else while (n--) R[c * w + x++] = b[p++]; } for (let x = 0; x < w; x++) { const e = 2 ** (R[3 * w + x] - 136); for (let c = 0; c < 3; c++) d[(y * w + x) * 3 + c] = R[c * w + x] * e; } }
  return { d, w, h };
}
async function mare(w, h, { verso = 200, alza = 2, campo = 62, luce = 1 } = {}) { // ritaglio con la prospettiva giusta, luce compressa come in una stampa
  const S = leggiHdr(fs.readFileSync(IM + 'mare.hdr')), W = w * 3, H = h * 3, o = Buffer.alloc(W * H * 3), f = Math.tan(campo * Math.PI / 360), a0 = verso * Math.PI / 180, e = alza * Math.PI / 180;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = (x / W * 2 - 1) * f, v = (1 - y / H * 2) * f * H / W, dy = v * Math.cos(e) + Math.sin(e), dz = Math.cos(e) - v * Math.sin(e), a = Math.atan2(u, dz) + a0, l = Math.hypot(u, dy, dz), X = ((a / 6.28318 % 1 + 1) % 1) * S.w | 0, Y = lim(Math.acos(dy / l) / Math.PI * S.h | 0, 0, S.h - 1), k = (Y * S.w + X) * 3; for (let c = 0; c < 3; c++) { const q = S.d[k + c] * luce; o[(y * W + x) * 3 + c] = 255 * lim((q * (1 + q / 9) / (1 + q)) ** (1 / 2.2) * 1.12); } }
  return sharp(o, { raw: { width: W, height: H, channels: 3 } });
}

// ---------------------------------------------- mappamondo e carta d'Italia
const TINTE = ['#dfb09c', '#e6d18a', '#b9c995', '#dba66b'], COL = { Piemonte: 0, "Valle d'Aosta": 1, Lombardia: 2, Trentino: 0, Veneto: 1, Friuli: 2, Liguria: 2, Emilia: 3, Toscana: 1, Umbria: 2, Marche: 0, Lazio: 3, Abruzzo: 1, Molise: 2, Campania: 0, Puglia: 1, Basilicata: 2, Calabria: 0, Sicilia: 3, Sardegna: 2 };
const CITTA = { Torino: [45.07, 7.69], Aosta: [45.74, 7.32], Milano: [45.46, 9.19], Trento: [46.07, 11.12], Venezia: [45.44, 12.32], Trieste: [45.65, 13.78], Genova: [44.41, 8.93], Bologna: [44.49, 11.34], Firenze: [43.77, 11.26], Perugia: [43.11, 12.39], Ancona: [43.62, 13.51], Roma: [41.9, 12.5], "L'Aquila": [42.35, 13.4], Campobasso: [41.56, 14.66], Napoli: [40.85, 14.27], Bari: [41.13, 16.87], Potenza: [40.64, 15.8], Catanzaro: [38.91, 16.59], Palermo: [38.12, 13.36], Cagliari: [39.22, 9.12] };
const MARI = [['MAR LIGURE', 43.75, 8.75, 21, 0], ['MAR TIRRENO', 40.1, 12.1, 40, 0], ['MARE ADRIATICO', 43.1, 15.2, 30, 40], ['MAR IONIO', 37.3, 17.4, 30, 0], ['MARE DI SARDEGNA', 40.4, 7.2, 19, -90], ['CANALE DI SICILIA', 36.75, 12.0, 20, 32]];
async function terra() { const t = await crudo(sharp(IM + 'terra.jpg', { limitInputPixels: false })); return (la, lo) => { const x = ((lo + 180) / 360 % 1 + 1) % 1 * t.w | 0, y = lim((90 - la) / 180 * t.h | 0, 0, t.h - 1), k = (y * t.w + x) * t.n; return [t.d[k], t.d[k + 1], t.d[k + 2]]; }; }
const acqua = ([r, g, b]) => lim((b - r * 1.08 - 9) / 14) * lim((b - g * 0.93) / 9);
async function italia(leggi, w, h) {
  const W = 1900, H = 2360, rad = Math.PI / 180, La = (l) => Math.log(Math.tan(Math.PI / 4 + l * rad / 2)), n = Math.log(Math.cos(38 * rad) / Math.cos(46 * rad)) / (La(46) - La(38)), C = Math.cos(38 * rad) * Math.exp(n * La(38)) / n, ro = (l) => C * Math.exp(-n * La(l)), r0 = ro(41.35), K = 2 * 88 / rad;
  const P = (la, lo) => { const r = ro(la), a = n * (lo - 12.55) * rad; return [W / 2 + r * Math.sin(a) * K, H / 2 - (r0 - r * Math.cos(a)) * K]; }, inv = (x, y) => { const X = (x - W / 2) / K, Y = r0 - (H / 2 - y) / K, r = Math.hypot(X, Y); return [(2 * Math.atan(Math.exp(Math.log(C / r) / n)) - Math.PI / 2) / rad, 12.55 + Math.atan2(X, Y) / n / rad]; };
  // fondo: le terre vicine dalla foto della Terra, il mare con le sfumature delle carte da parete
  const w2 = W / 2, h2 = H / 2, m = new Float32Array(w2 * h2); for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { let s = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) s += acqua(leggi(...inv(x * 2 + a, y * 2 + b))); m[y * w2 + x] = s / 4; }
  const fuma = async (r) => (await sharp(Buffer.from(m.map((v) => v * 255)), { raw: { width: w2, height: h2, channels: 1 } }).blur(r).toColourspace('b-w').raw().toBuffer()), A = await fuma(5), B = await fuma(26), f = Buffer.alloc(w2 * h2 * 3), M1 = hex('#8fb9c4'), M2 = hex('#c3dad8'), T = hex('#e4dcc4');
  for (let k = 0; k < w2 * h2; k++) { const s = lim((A[k] / 255 - 0.42) / 0.16), c = lim((B[k] / 255 - 0.5) * 2.2), d = 1 - Math.abs(s - 0.5) * 2; for (let e = 0; e < 3; e++) f[k * 3 + e] = mix(T[e], mix(M2[e], M1[e], c), s) * (1 - d * 0.22); }
  const G = JSON.parse(fs.readFileSync(IM + 'regioni.json')), nomi = []; let s = '';
  for (let la = 34; la < 50; la += 2) s += `<polyline fill="none" stroke="#5f8794" stroke-width="2" opacity=".55" points="${Array.from({ length: 40 }, (_, k) => P(la, 2 + k * 0.55).map((v) => v.toFixed(0)).join()).join(' ')}"/>`; for (let lo = 4; lo < 24; lo += 2) s += `<polyline fill="none" stroke="#5f8794" stroke-width="2" opacity=".55" points="${[33, 38, 43, 49].map((la) => P(la, lo).map((v) => v.toFixed(0)).join()).join(' ')}"/>`;
  for (const g of G.features) { const nome = g.properties.reg_name, chi = Object.keys(COL).find((k) => nome.startsWith(k)); if (!chi) throw new Error('regione senza colore: ' + nome); let d = '', meglio = 0, cen = null; for (const pol of g.geometry.type === 'Polygon' ? [g.geometry.coordinates] : g.geometry.coordinates) for (const an of pol) { let px = 1e9, py = 1e9, q = '', ar = 0, cx = 0, cy = 0, N = 0; const l = an.map(([lo, la]) => P(la, lo)); for (const [x, y] of l) { if (Math.hypot(x - px, y - py) < 1.5) continue; q += (q ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); px = x; py = y; N++; } for (let k = 0; k < l.length - 1; k++) { const v = l[k][0] * l[k + 1][1] - l[k + 1][0] * l[k][1]; ar += v; cx += (l[k][0] + l[k + 1][0]) * v; cy += (l[k][1] + l[k + 1][1]) * v; } if (N > 3) d += q + 'z'; if (Math.abs(ar) > meglio) { meglio = Math.abs(ar); cen = [cx / 3 / ar, cy / 3 / ar]; } } s += `<path d="${d}" fill="${TINTE[COL[chi]]}" stroke="#8d4a38" stroke-width="5" stroke-linejoin="round"/>`; nomi.push([chi.toUpperCase(), cen]); }
  const te = (x, y, c, t, o = '') => `<text x="${x.toFixed(0)}" y="${y.toFixed(0)}" font-size="${c}" text-anchor="middle" ${o}>${t}</text>`;
  s += `<g font-family="Georgia,serif" fill="#3a2a20">${nomi.map(([t, c]) => te(c[0], c[1] - 14, t.length > 8 ? 25 : 30, t, 'font-weight="bold" letter-spacing="3" opacity=".8"')).join('')}${Object.entries(CITTA).map(([t, [la, lo]]) => { const [x, y] = P(la, lo); return `<circle cx="${x}" cy="${y}" r="${t === 'Roma' ? 13 : 8}" fill="#a32a1c" stroke="#fff4dd" stroke-width="3"/>` + te(x + 14, y + 32, t === 'Roma' ? 40 : 26, t); }).join('')}</g><g font-family="Georgia,serif" font-style="italic" fill="#2f5d70">${MARI.map(([t, la, lo, c, g]) => { const [x, y] = P(la, lo); return te(x, y, c * 1.5, t, `letter-spacing="8" transform="rotate(${g} ${x} ${y})"`); }).join('')}</g>`;
  s += `<rect x="1210" y="190" width="560" height="260" fill="#efe6cc" stroke="#4a3626" stroke-width="6"/><g font-family="Georgia,serif" fill="#3a2418">${te(1490, 325, 118, 'ITALIA', 'font-weight="bold" letter-spacing="16"')}${te(1490, 380, 36, 'CARTA POLITICA', 'letter-spacing="8"')}${te(1490, 426, 28, 'scala 1 : 1 250 000')}</g>`;
  s += '<rect x="28" y="28" width="1844" height="2304" fill="none" stroke="#efe6cc" stroke-width="56"/><rect x="60" y="60" width="1780" height="2240" fill="none" stroke="#4a3626" stroke-width="8"/><rect x="80" y="80" width="1740" height="2200" fill="none" stroke="#4a3626" stroke-width="3"/>';
  const base = await sharp(f, { raw: { width: w2, height: h2, channels: 3 } }).resize(W, H).png().toBuffer(), tutto = await sharp(base).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${s}</svg>`) }]).png().toBuffer();
  return sharp(tutto).resize(w, h, { fit: 'fill' }).sharpen({ sigma: 0.6 });
}
async function globo(leggi, w, h) { // globo da scrivania: mare celeste, terre colorate per altezza e deserto, reticolo ogni 15 gradi
  const V = 4, W = w * V, H = h * V, o = Buffer.alloc(W * H * 3), M1 = hex('#6f9fb2'), M2 = hex('#a9cbd0'), VE = hex('#8ea465'), GI = hex('#dccb8f'), BR = hex('#b98f5f'), BI = hex('#eceade');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const la = 90 - (y + 0.5) / H * 180, lo = (x + 0.5) / W * 360 - 180, c = leggi(la, lo), a = Math.abs(la) > 84 ? (la > 0 ? 1 : 0) : acqua(c), l = (c[0] + c[1] + c[2]) / 765, sec = lim((c[0] - c[1] * 0.94) / 42), bia = lim((l - 0.72) / 0.14), k = (y * W + x) * 3, g = Math.min(Math.abs((la + 720) % 15 - 7.5), 9), q = 7.5 - g < 0.42 || 7.5 - Math.abs((lo + 720) % 15 - 7.5) < 0.42 / Math.max(0.2, Math.cos(la * Math.PI / 180)); for (let e = 0; e < 3; e++) { const t = mix(mix(mix(VE[e], GI[e], lim(sec * 1.5)), BR[e], lim(sec * 1.5 - 0.7) * lim(1.15 - l)), BI[e], bia), m = mix(M1[e], M2[e], lim((c[1] - 20) / 70)); o[k + e] = lim(mix(t * (0.86 + 0.28 * l), m, a) * (q ? 0.74 : 1), 0, 255); } }
  return sharp(o, { raw: { width: W, height: H, channels: 3 } }).resize(w, h, { fit: 'fill' }).sharpen({ sigma: 0.6 });
}

// ---------------------------------------------- fogli pronti
async function foglio([chi, w, h, o]) {
  const una = async (f, W, H, t = [0, 0, 1, 1]) => { let s; if (f === 'mare') s = await mare(W, H, o.vista); else { const m = await sharp(IM + f + '.jpg').metadata(), x = Math.round(t[0] * m.width), y = Math.round(t[1] * m.height); s = sharp(IM + f + '.jpg').extract({ left: x, top: y, width: Math.round((t[2] - t[0]) * m.width), height: Math.round((t[3] - t[1]) * m.height) }); } const b = await crudo(sharp(await s.png().toBuffer()).resize(W, H, { fit: 'cover' }).sharpen({ sigma: 0.7, m1: o.nitido ?? 0.5 })), T = o.tinta || [1, 1, 1], L = o.luce || 1; for (let k = 0; k < b.d.length; k++) b.d[k] = 255 * lim((b.d[k] / 255) ** (1 / L) * T[k % 3]); return sharp(b.d, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer(); };
  if (o.cartoncino) { const W = Math.round(w * 0.385), H = Math.round(h * 0.79), y = Math.round((h - H) / 2), xs = [Math.round(w * 0.078), Math.round(w * 0.537)], l = await Promise.all(chi.map((f, k) => una(f, W, H, o.t?.[k])));
    const ombra = xs.map((x) => `<rect x="${x - 1.5}" y="${y - 1.5}" width="${W + 3}" height="${H + 3}" fill="#f3ecdc" opacity=".8"/>`).join(''), S = (s) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${s}</svg>`);
    return sharp({ create: { width: w, height: h, channels: 3, background: o.cartoncino } }).composite([{ input: S(ombra) }, ...l.map((input, k) => ({ input, left: xs[k], top: y }))]); }
  if (o.bordo) return sharp({ create: { width: w, height: h, channels: 3, background: o.bordo } }).composite([{ input: await una(chi[0], w - 10, h - 10, o.t), left: 5, top: 5 }]);
  return sharp(await una(chi[0], w, h, o.t));
}
export const CARTA = [399, 496], GLOBO = [382, 191];
export async function prepara() {
  const io = fs.statSync(fileURLToPath(import.meta.url)).mtimeMs, nomi = [...Object.keys(FOTO), 'italia', 'globo', ...Object.keys(SUPER).map((n) => 'super-' + n)], manca = nomi.filter((n) => !(fs.existsSync(PRONTE + n + '.png') && fs.statSync(PRONTE + n + '.png').mtimeMs > io)); if (!manca.length) return;
  for (const f of Object.keys(INDIRIZZI)) if (!fs.existsSync(IM + f)) throw new Error('manca ' + IM + f + ': esegui «node scarica.mjs mobili»');
  fs.mkdirSync(PRONTE, { recursive: true }); const salva = async (n, s) => fs.writeFileSync(PRONTE + n + '.png', await (await s).png().toBuffer());
  for (const n of manca) if (FOTO[n]) await salva(n, foglio(FOTO[n]));
  if (manca.includes('italia') || manca.includes('globo')) { const leggi = await terra(); await salva('globo', globo(leggi, ...GLOBO)); await salva('italia', italia(leggi, ...CARTA)); }
  for (const [n, [id, , vena]] of Object.entries(SUPER)) if (manca.includes('super-' + n)) { let s = sharp(`${DA}superfici/${id}/diff.jpg`); if (vena === 'y') s = s.rotate(90); await salva('super-' + n, s.resize(1024, 1024)); }
}
// nei lavoranti: legge i fogli pronti
export async function caricate() {
  for (const n of [...Object.keys(FOTO), 'italia', 'globo']) { const { data, info } = await sharp(PRONTE + n + '.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true }); FOGLI.set(n, { d: data, w: info.width, h: info.height }); }
  for (const [n, [, lato]] of Object.entries(SUPER)) { const liv = []; let som = null; for (let w = 1024; w >= 32; w >>= 1) { const b = await crudo(sharp(PRONTE + `super-${n}.png`).resize(w, w)); liv.push({ d: b.d, w }); if (w === 32) { som = [0, 0, 0]; for (let k = 0; k < b.d.length; k++) som[k % 3] += b.d[k] / (w * w); } } FOGLI.set('super-' + n, { liv, lato, media: som }); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { await prepara(); const u = process.argv[2]; if (u) { const l = [...Object.keys(FOTO), 'globo', 'italia'], p = await Promise.all(l.map((n) => sharp(PRONTE + n + '.png').resize(126, 100, { fit: 'contain', background: '#222' }).png().toBuffer())); await sharp({ create: { width: 512, height: 408, channels: 3, background: '#222' } }).composite(p.map((input, k) => ({ input, left: (k % 4) * 128 + 1, top: (k >> 2) * 102 + 1 }))).jpeg({ quality: 88 }).toFile(u); } }
