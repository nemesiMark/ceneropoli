// Riunisce gli oggetti in un solo file binario con due livelli di dettaglio e un elenco di strati di colore.
// Uso: node oggetti.mjs [cartella dei file scaricati]
// Vertice (24 byte): posizione Float32×3, normale Int8×4 (w = strato), uv Float32×2.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const BASE = process.argv[2] || '/tmp/cnp/ph';
const FUORI = new URL('../assets/oggetti/', import.meta.url).pathname;
fs.rmSync(FUORI, { recursive: true, force: true }); fs.mkdirSync(FUORI, { recursive: true });

// t0, t1 = triangoli dei due livelli; mesh = quali pezzi tenere (regexp sul nome); base = appoggia a terra e centra
const L = [
  ['bidoneBlu', 'barrel_03', 700, 160], ['bidone', 'Barrel_01', 800, 160], ['bidoneFuoco', 'barrel_stove', 1300, 220],
  ['barriera', 'concrete_road_barrier', 900, 120], ['cestino', 'metal_trash_can', 900, 200, /_rust/], ['sacco', 'trashbag', 700, 160],
  ['idrante', 'fire_hydrant', 1100, 220, /aged/], ['lampione', 'street_lamp_01', 1300, 260], ['panchina', 'modular_street_seating', 1300, 200, /^(crossbar|legs_double|legs_single|back_support_[rl]|arm_rest_0[12]|seat|seat_back)$/],
  ['gomma', 'old_tyre', 700, 160], ['scatola', 'cardboard_box_01', 700, 120], ['cassa', 'wooden_crate_02', 900, 120],
  ['cassaMilitare', 'old_military_crate', 2200, 300], ['cassaMunizioni', 'ammo_box', 1500, 200], ['cassaMedica', 'medical_box', 1500, 200],
  ['autoCoperta', 'covered_car', 3200, 500], ['quadroStrada', 'utility_box_01', 700, 120], ['contatore', 'power_box_01', 700, 120],
  ['condizionatore', 'exterior_aircon_unit', 700, 120, /rusted/], ['cemento', 'cement_bag', 400, 120], ['tronco', 'dead_tree_trunk', 1800, 300],
  ['masso', 'boulder_01', 900, 160], ['erbaAlta', 'grass_medium_01', 700, 200, /tall_[abc]/, 1], ['erba', 'grass_medium_01', 900, 220, /large_a|mid_a/, 1], ['erbaccia', 'weed_plant_02', 700, 180, /_a_LOD0/],
  ['carrello', 'hand_truck', 1200, 200],
  ['scrivania', 'metal_office_desk', 1500, 200], ['banco', 'SchoolDesk_01', 1100, 160], ['sediaScuola', 'SchoolChair_01', 1000, 160],
  ['sedia', 'painted_wooden_chair_01', 724, 160], ['divano', 'Sofa_01', 1700, 240], ['divanoBasso', 'sofa_02', 1500, 240], ['poltrona', 'ArmChair_01', 1500, 220],
  ['libreria', 'wooden_bookshelf_worn', 1300, 200], ['scaffale', 'Shelf_01', 182, 100], ['televisore', 'Television_01', 900, 140],
  ['letto', 'old_bed_frame', 2000, 300], ['sediaRotelle', 'wheelchair_01', 2400, 340], ['cassettiera', 'drawer_cabinet', 1200, 160],
  ['cucina', 'electric_stove', 1600, 200], ['armadietto', 'painted_wooden_cabinet', 1100, 180], ['tavolo', 'WoodenTable_01', 700, 140],
  ['lampadaAppesa', 'hanging_industrial_lamp', 900, 140], ['lampadaMuro', 'industrial_wall_lamp', 800, 140],
  ['carrelloAttrezzi', 'tool_cart', 1700, 240], ['generatore', 'portable_generator', 2200, 300],
  ['bombola', 'propane_tank', 1100, 180], ['tanica', 'metal_jerrycan', 900, 160], ['bottiglia', 'wine_bottles_01', 500, 120, /./, 0, /^Circle$/],
];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const strati = [], elenco = {}; const pezziV = [], pezziI = []; let nV = 0, nI = 0;
const stratoDi = new Map();

function strato(mat, id) {
  const col = mat.getBaseColorTexture(), nor = mat.getNormalTexture(), orm = mat.getMetallicRoughnessTexture() || mat.getOcclusionTexture();
  const ch = id + '|' + mat.getName();
  if (stratoDi.has(ch)) return stratoDi.get(ch);
  strati.push({ ch, col: col?.getImage(), nor: nor?.getImage(), orm: orm?.getImage(), f: mat.getBaseColorFactor(), r: mat.getRoughnessFactor(), m: mat.getMetallicFactor(), alfa: mat.getAlphaMode() });
  stratoDi.set(ch, strati.length - 1); return strati.length - 1;
}
function applica(m, x, y, z, w) { return [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w]; }

for (const [nome, id, t0, t1, filtro, riunisci, filtroMesh] of L) {
  const doc = await io.read(`${BASE}/oggetti/${id}/modello.gltf`);
  const P = [], N = [], U = [], S = [], I = [];
  for (const nodo of doc.getRoot().listNodes()) {
    const mesh = nodo.getMesh(); if (!mesh) continue;
    if (filtro && !filtro.test(nodo.getName())) continue;
    if (filtroMesh && !filtroMesh.test(mesh.getName())) continue;
    const M = [...nodo.getWorldMatrix()]; if (riunisci) { M[12] = 0; M[14] = 0; }
    for (const pr of mesh.listPrimitives()) {
      const p = pr.getAttribute('POSITION'), n = pr.getAttribute('NORMAL'), u = pr.getAttribute('TEXCOORD_0'), ix = pr.getIndices();
      const s = strato(pr.getMaterial(), id), b = P.length / 3, a = [];
      for (let i = 0; i < p.getCount(); i++) {
        P.push(...applica(M, ...p.getElement(i, a), 1));
        let q = applica(M, ...n.getElement(i, a), 0); const l = Math.hypot(...q) || 1; N.push(q[0] / l, q[1] / l, q[2] / l);
        if (u) { u.getElement(i, a); U.push(a[0], a[1]); } else U.push(0, 0); S.push(s);
      }
      const k = ix ? ix.getArray() : [...Array(p.getCount()).keys()]; for (const i of k) I.push(b + i);
    }
  }
  // centro in pianta, base a quota zero (le lampade appese restano appese: quota zero in alto)
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i++) { mn[i % 3] = Math.min(mn[i % 3], P[i]); mx[i % 3] = Math.max(mx[i % 3], P[i]); }
  const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2, by = nome === 'lampadaAppesa' ? mx[1] : mn[1];
  for (let i = 0; i < P.length; i += 3) { P[i] -= cx; P[i + 1] -= by; P[i + 2] -= cz; }
  const pos = new Float32Array(P), idx = new Uint32Array(I), att = new Float32Array(P.length / 3 * 5);
  for (let i = 0; i < pos.length / 3; i++) { att[i * 5] = N[i * 3]; att[i * 5 + 1] = N[i * 3 + 1]; att[i * 5 + 2] = N[i * 3 + 2]; att[i * 5 + 3] = U[i * 2]; att[i * 5 + 4] = U[i * 2 + 1]; }
  const lod = [];
  for (const [k, t] of [t0, t1].entries()) {
    let r = idx;
    if (idx.length / 3 > t) {
      const prova = (opz, err) => MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, att, 5, [0.2, 0.2, 0.2, 0.3, 0.3], null, t * 3, err, opz)[0];
      r = prova([], 0.3); if (r.length / 3 > t * 1.3) { const q = prova(['Permissive'], 0.3); if (q.length > t * 1.2) r = q; }
      if (r.length / 3 > t * 1.6) { const [q] = MeshoptSimplifier.simplifySloppy(idx, pos, 3, null, t * 3, 0.4); if (q.length / 3 > t * 0.35) r = q; }
    }
    // tieni solo i vertici usati
    const mappa = new Map(), nuovi = []; const out = new Uint32Array(r.length);
    for (let i = 0; i < r.length; i++) { let v = mappa.get(r[i]); if (v === undefined) { v = nuovi.length; mappa.set(r[i], v); nuovi.push(r[i]); } out[i] = v; }
    const buf = Buffer.alloc(nuovi.length * 24);
    nuovi.forEach((v, j) => {
      const o = j * 24; for (let c = 0; c < 3; c++) buf.writeFloatLE(pos[v * 3 + c], o + c * 4);
      for (let c = 0; c < 3; c++) buf.writeInt8(Math.round(Math.max(-1, Math.min(1, N[v * 3 + c])) * 127), o + 12 + c); buf.writeInt8(S[v], o + 15);
      buf.writeFloatLE(U[v * 2], o + 16); buf.writeFloatLE(U[v * 2 + 1], o + 20);
    });
    pezziV.push(buf); pezziI.push(out); lod.push([nV, nuovi.length, nI, out.length]); nV += nuovi.length; nI += out.length;
  }
  elenco[nome] = { lod, dim: [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]].map((v) => +v.toFixed(3)) };
}
// indici a 16 bit relativi al primo vertice del pezzo
const ind = Buffer.alloc(nI * 2); let o = 0; for (const p of pezziI) for (const i of p) { ind.writeUInt16LE(i, o); o += 2; }
fs.writeFileSync(FUORI + 'oggetti.bin', Buffer.concat([...pezziV, ind]));
let tot = 0; const Lc = 512, Ln = 256; const sicuro = async (img, lato, alfa) => sharp(img).resize(lato, lato, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
for (const [n, s] of strati.entries()) {
  const num = String(n).padStart(2, '0');
  const c = s.col ? await sicuro(s.col, Lc) : Buffer.alloc(Lc * Lc * 4, 255);
  const orm = s.orm ? await sicuro(s.orm, Lc) : null;
  for (let i = 0; i < Lc * Lc; i++) { const ao = orm ? 0.4 + 0.6 * orm[i * 4] / 255 : 1; for (let k = 0; k < 3; k++) c[i * 4 + k] = Math.min(255, c[i * 4 + k] * s.f[k] * ao); if (s.alfa === 'OPAQUE') c[i * 4 + 3] = 255; }
  const a = await sharp(c, { raw: { width: Lc, height: Lc, channels: 4 } }).webp({ quality: 72, alphaQuality: 80, effort: 5 }).toFile(`${FUORI}${num}c.webp`);
  const nor = s.nor ? await sicuro(s.nor, Ln) : null, om = s.orm ? await sicuro(s.orm, Ln) : null, t = Buffer.alloc(Ln * Ln * 3);
  let met = 0; for (let i = 0; i < Ln * Ln; i++) { t[i * 3] = nor ? nor[i * 4] : 128; t[i * 3 + 1] = nor ? nor[i * 4 + 1] : 128; t[i * 3 + 2] = om ? om[i * 4 + 1] : Math.round(s.r * 255); met += om ? om[i * 4 + 2] : s.m * 255; }
  s.met = +(met / (Ln * Ln * 255) * (s.orm ? s.m : 1)).toFixed(2);
  const b = await sharp(t, { raw: { width: Ln, height: Ln, channels: 3 } }).jpeg({ quality: 80, chromaSubsampling: '4:4:4' }).toFile(`${FUORI}${num}n.jpg`); tot += a.size + b.size;
}
fs.writeFileSync(FUORI + 'oggetti.json', JSON.stringify({ vertici: nV, indici: nI, strati: strati.map((s) => ({ m: s.met, a: s.alfa === 'OPAQUE' ? 0 : 1 })), oggetti: elenco }));
console.log('oggetti', L.length, 'strati', strati.length, 'vertici', nV, 'triangoli', nI / 3, 'binario', ((nV * 24 + nI * 2) / 1e6).toFixed(2), 'MB, immagini', (tot / 1e6).toFixed(1), 'MB');
for (const [k, v] of Object.entries(elenco)) console.log(k.padEnd(16), v.dim.join('×').padEnd(22), v.lod.map((l) => l[3] / 3).join('/'));
