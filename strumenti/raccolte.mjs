// Legge le raccolte di oggetti del gioco (assets/esterni, assets/oggetti e assets/mobili) e le disegna con vista.mjs, senza browser.
import fs from 'node:fs';
import { trama } from './vista.mjs';
import { TINTE_EST } from '../js/strati.js';
const A = new URL('../assets/', import.meta.url).pathname, n2 = (i) => String(i).padStart(2, '0');
export function leggiRaccolte(solo) {
  return ['esterni', 'oggetti', 'mobili'].filter((n) => (!solo || n === solo) && fs.existsSync(`${A}${n}/${n}.json`)).map((n) => {
    const info = JSON.parse(fs.readFileSync(`${A}${n}/${n}.json`)), b = fs.readFileSync(`${A}${n}/${n}.bin`), nv = info.vertici, nat = info.prima !== undefined, passo = nat ? 18 : info.corto ? 14 : 24, p = new Float32Array(nv * 3), q = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), s = new Int16Array(nv), oc = nat ? new Float32Array(nv) : null;
    if (nat) for (const o of Object.values(info.oggetti)) for (const [v0, m] of o.lod) for (let i = v0; i < v0 + m; i++) { // formato di esterni.mjs; lo strato porta con sé la tinta (centinaia)
      const k = i * 18, st = b.readUInt8(k + 8); for (let c = 0; c < 3; c++) p[i * 3 + c] = o.da[c] + b.readUInt16LE(k + c * 2) / 65535 * o.dim[c]; let x = b.readInt8(k + 6) / 127, y = b.readInt8(k + 7) / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; const l = Math.hypot(x, y, z) || 1; q[i * 3] = x / l; q[i * 3 + 1] = y / l; q[i * 3 + 2] = z / l; s[i] = st + (st >= info.prima || o.o ? b.readUInt8(k + 11) * 100 : 0); oc[i] = b.readUInt8(k + 9) / 255; for (let c = 0; c < 2; c++) uv[i * 2 + c] = o.uv[c] + b.readUInt16LE(k + 14 + c * 2) / 65535 * o.uv[c + 2];
    } else if (info.corto) for (const o of Object.values(info.oggetti)) for (const [v0, m] of o.lod) for (let i = v0; i < v0 + m; i++) { // formato compatto di mobili.mjs
      const k = i * 14; for (let c = 0; c < 3; c++) p[i * 3 + c] = o.da[c] + b.readUInt16LE(k + c * 2) / 65535 * o.dim[c]; let x = b.readInt8(k + 6) / 127, y = b.readInt8(k + 7) / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; const l = Math.hypot(x, y, z) || 1; q[i * 3] = x / l; q[i * 3 + 1] = y / l; q[i * 3 + 2] = z / l; s[i] = b.readUInt8(k + 8); uv[i * 2] = b.readUInt16LE(k + 10) / 65535 * 2; uv[i * 2 + 1] = b.readUInt16LE(k + 12) / 65535 * 2;
    } else for (let i = 0; i < nv; i++) { const o = i * 24; for (let c = 0; c < 3; c++) { p[i * 3 + c] = b.readFloatLE(o + c * 4); q[i * 3 + c] = b.readInt8(o + 12 + c) / 127; } s[i] = b.readInt8(o + 15); uv[i * 2] = b.readFloatLE(o + 16); uv[i * 2 + 1] = b.readFloatLE(o + 20); }
    return { n, info, p, n3: q, uv, s, oc, i: new Uint16Array(b.buffer.slice(b.byteOffset + nv * passo, b.byteOffset + nv * passo + info.indici * 2)), tr: new Map(), per: new Map() };
  });
}
export async function mostra(v, r, nome, M, liv = 0, lato = 0) { // un oggetto, diviso per strato; M = matrice 4×4 per colonne
  const o = r.info.oggetti[nome], k = Math.min(liv, o.lod.length - 1), [v0, , i0, ni] = o.lod[k], ch = nome + k; let per = r.per.get(ch); if (!per) { per = new Map(); for (let t = i0; t < i0 + ni; t += 3) { const s = r.s[v0 + r.i[t]]; if (!per.has(s)) per.set(s, []); per.get(s).push(r.i[t], r.i[t + 1], r.i[t + 2]); } r.per.set(ch, per); }
  for (const [s1, i] of per) { const s = s1 % 100, ti = TINTE_EST[Math.floor(s1 / 100)]; if (!r.tr.has(s)) r.tr.set(s, [await trama(`${A}${r.n}/${n2(s)}c.webp`, lato), await trama(`${A}${r.n}/${n2(s)}n.jpg`, lato)]); const [c, n] = r.tr.get(s); v.disegna({ p: r.p, n: r.n3, uv: r.uv, i, base: v0, trama: c, normale: n, oc: r.oc, tinta: r.oc ? ti.slice(0, 3).map((x) => x * 0.6) : undefined, alfa: !!r.info.strati[s].a, ruvida: true, M }); }
}
