// Prepara gli zombie per il gioco: tre livelli di dettaglio, dati compatti, texture.
// Uso: node zombie.mjs [cartella di uscita di zombie.py]. Scrive in assets/zombie/: corpi.bin, corpi.json, Nc.webp, Nn.jpg
import fs from 'node:fs'; import sharp from 'sharp'; import { MeshoptSimplifier as MS, MeshoptEncoder as ME } from 'meshoptimizer';
await MS.ready; await ME.ready; MS.useExperimentalFeatures = true;
const DA = process.argv[2] || '/tmp/cnp/zombie', A = new URL('../assets/zombie/', import.meta.url).pathname, NOMI = ['uomo', 'operaio', 'completo', 'donna', 'medico', 'gonfio', 'militare', 'colosso'], TRI = [3200, 1000, 340];
const vb = [], ib = [], el = []; let nv = 0, ni = 0;
for (const [i, nome] of NOMI.entries()) {
  const j = JSON.parse(fs.readFileSync(`${DA}/${nome}.json`)), b = fs.readFileSync(`${DA}/${nome}.bin`), F = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + j.vertici * 64)), I = new Uint32Array(b.buffer.slice(b.byteOffset + j.vertici * 64, b.byteOffset + j.vertici * 64 + j.indici * 4));
  const N = j.vertici, pos = new Float32Array(N * 3), att = new Float32Array(N * 9); for (let v = 0; v < N; v++) { for (let c = 0; c < 3; c++) { pos[v * 3 + c] = F[v * 16 + c]; att[v * 9 + c] = F[v * 16 + 3 + c]; } att[v * 9 + 3] = F[v * 16 + 6]; att[v * 9 + 4] = F[v * 16 + 7]; for (let c = 0; c < 4; c++) att[v * 9 + 5 + c] = F[v * 16 + 8] === F[v * 16 + 8 + c] ? F[v * 16 + 12 + c] : 0; }
  const lod = [];
  for (const t of TRI) {
    let idx = I; if (t * 3 < I.length) { idx = MS.simplifyWithAttributes(I, pos, 3, att, 9, [0.25, 0.25, 0.25, 0.6, 0.6, 0.1, 0.1, 0.1, 0.1], null, t * 3, 0.5, [])[0]; if (idx.length > t * 3 * 1.25) { const p = MS.simplify(I, pos, 3, t * 3, 0.6, ['Permissive'])[0]; if (p.length < idx.length) idx = p; } if (idx.length > t * 3 * 1.5) { const p = MS.simplifySloppy(I, pos, 3, null, t * 3, 0.5)[0]; if (p.length) idx = p; } }
    const [re, unici] = ME.reorderMesh(new Uint32Array(idx), true, true); const mappa = new Map(), oI = new Uint16Array(idx.length); let k = 0; const ord = []; for (let q = 0; q < idx.length; q++) { let m = mappa.get(idx[q]); if (m === undefined) { m = k++; mappa.set(idx[q], m); ord.push(idx[q]); } oI[q] = m; }
    const buf = Buffer.alloc(k * 24); ord.forEach((v, q) => { const o = q * 24, f = v * 16; for (let c = 0; c < 3; c++) buf.writeInt16LE(Math.round(Math.max(-3.2, Math.min(3.2, F[f + c])) * 10000), o + c * 2); buf.writeInt16LE(0, o + 6); for (let c = 0; c < 3; c++) buf.writeInt8(Math.round(F[f + 3 + c] * 127), o + 8 + c); buf.writeUInt16LE(Math.round(Math.min(1, Math.max(0, F[f + 6])) * 65535), o + 12); buf.writeUInt16LE(Math.round(Math.min(1, Math.max(0, F[f + 7])) * 65535), o + 14); let s = 0; const w = [0, 1, 2, 3].map((c) => Math.round(F[f + 12 + c] * 255)); w.forEach((x) => { s += x; }); w[0] += 255 - s; for (let c = 0; c < 4; c++) { buf.writeUInt8(F[f + 8 + c], o + 16 + c); buf.writeUInt8(Math.max(0, Math.min(255, w[c])), o + 20 + c); } });
    lod.push([nv, k, ni, oI.length]); vb.push(buf); ib.push(Buffer.from(oI.buffer)); nv += k; ni += oI.length;
  }
  el.push({ nome, alto: j.alto, giunti: j.giunti.map((g) => g.map((x) => +x.toFixed(4))), punte: j.punte, lod });
  const col = await sharp(`${DA}/${nome}_diffuse.png`).removeAlpha().raw().toBuffer({ resolveWithObject: true }), W = col.info.width, ao = await sharp(`${DA}/${nome}_ao.png`).removeAlpha().greyscale().raw().toBuffer(), em = await sharp(`${DA}/${nome}_emit.png`).removeAlpha().greyscale().raw().toBuffer(), o = Buffer.alloc(W * W * 4);
  for (let p = 0; p < W * W; p++) { const a = 0.45 + 0.55 * ao[p] / 255; for (let c = 0; c < 3; c++) o[p * 4 + c] = col.data[p * 3 + c] * a; o[p * 4 + 3] = 128 + (em[p] >> 1); } // alfa 128–255: maschera della stoffa (mai 0, altrimenti il WebP perde il colore)
  await sharp(o, { raw: { width: W, height: W, channels: 4 } }).webp({ quality: 82, alphaQuality: 60 }).toFile(`${A}${i}c.webp`);
  const nn = await sharp(`${DA}/${nome}_normal.png`).removeAlpha().resize(512, 512).raw().toBuffer(), ro = await sharp(`${DA}/${nome}_roughness.png`).removeAlpha().greyscale().resize(512, 512).raw().toBuffer(), t = Buffer.alloc(512 * 512 * 3); for (let p = 0; p < 512 * 512; p++) { t[p * 3] = nn[p * 3]; t[p * 3 + 1] = nn[p * 3 + 1]; t[p * 3 + 2] = ro[p]; }
  await sharp(t, { raw: { width: 512, height: 512, channels: 3 } }).jpeg({ quality: 86, chromaSubsampling: '4:4:4' }).toFile(`${A}${i}n.jpg`);
  console.log(nome, lod.map((l) => `${l[1]}v ${l[3] / 3}t`).join('  '));
}
const pad = Buffer.alloc((4 - (nv * 24) % 4) % 4); fs.writeFileSync(A + 'corpi.bin', Buffer.concat([...vb, pad, ...ib])); fs.writeFileSync(A + 'corpi.json', JSON.stringify({ vertici: nv, indici: ni, corpi: el })); console.log('totale', nv, 'vertici', ni / 3, 'triangoli');
