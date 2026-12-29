// Prepara gli strati delle superfici: colore 1024 (WebP) e mappa tecnica 512 (JPG): R,G = normale x,y; B = ruvidità.
// L'occlusione viene fusa nel colore. Uso: node superfici.mjs [cartella dei file scaricati]
import fs from 'node:fs';
import sharp from 'sharp';
import { SUPERFICI } from './elenco.mjs';
const BASE = process.argv[2] || '/tmp/cnp/ph';
const FUORI = new URL('../assets/superfici/', import.meta.url).pathname;
fs.mkdirSync(FUORI, { recursive: true });
sharp.concurrency(4);
const grezzo = async (f, lato, canali) => {
  let s = sharp(f).resize(lato, lato, { fit: 'fill', kernel: 'lanczos3' }).removeAlpha();
  s = canali === 1 ? s.toColourspace('b-w') : s.toColourspace('srgb');
  const { data, info } = await s.raw().toBuffer({ resolveWithObject: true });
  return { d: data, c: info.channels };
};
let tot = 0; const medie = [];
for (const [n, s] of SUPERFICI.entries()) {
  const dir = `${BASE}/superfici/${s.id}/`, num = String(n).padStart(2, '0');
  const col = await grezzo(dir + 'diff.jpg', 1024, 3);
  const ao = fs.existsSync(dir + 'ao.jpg') ? await grezzo(dir + 'ao.jpg', 1024, 1) : null;
  const L = 1024 * 1024, out = Buffer.alloc(L * 3); let m = [0, 0, 0];
  for (let i = 0; i < L; i++) {
    const a = ao ? 0.35 + 0.65 * ao.d[i * ao.c] / 255 : 1;
    for (let k = 0; k < 3; k++) { const v = Math.min(255, col.d[i * col.c + k] * s.scuro * a); out[i * 3 + k] = v; m[k] += v; }
  }
  const f1 = await sharp(out, { raw: { width: 1024, height: 1024, channels: 3 } }).webp({ quality: 74, effort: 5 }).toFile(`${FUORI}${num}c.webp`);
  const nor = await grezzo(dir + 'nor.jpg', 512, 3), rou = await grezzo(dir + 'rough.jpg', 512, 1);
  const l = 512 * 512, t = Buffer.alloc(l * 3);
  for (let i = 0; i < l; i++) { t[i * 3] = nor.d[i * nor.c]; t[i * 3 + 1] = nor.d[i * nor.c + 1]; t[i * 3 + 2] = rou.d[i * rou.c]; }
  const f2 = await sharp(t, { raw: { width: 512, height: 512, channels: 3 } }).jpeg({ quality: 80, chromaSubsampling: '4:4:4' }).toFile(`${FUORI}${num}n.jpg`);
  tot += f1.size + f2.size; medie.push([s.nome, ...m.map((v) => Math.round(v / L))]);
}
console.log('strati', SUPERFICI.length, 'peso', (tot / 1e6).toFixed(1), 'MB'); console.log(medie.map((m) => m.join(' ')).join('\n'));
