// Mette insieme i triangoli della città in poche mesh grandi (una per zona) e la scena usata per le ombre del sole.
import * as THREE from 'three';
import { S, H } from './mappa.js';
import { ST } from './strati.js';
import { Fetta, TIPO } from './geometria.js';
import { matMuro, matCielo, matProfondita, vicinanza } from './materiali.js';

let INDICE = null;
function indice(quad) { if (INDICE && INDICE.count >= quad * 6) return INDICE; const a = new Uint32Array(quad * 6); for (let i = 0, j = 0; i < quad; i++) { const k = i * 4; a[j++] = k; a[j++] = k + 1; a[j++] = k + 2; a[j++] = k; a[j++] = k + 2; a[j++] = k + 3; } INDICE = new THREE.BufferAttribute(a, 1); return INDICE; }
const libera = function () { this.array = null; };
export function geo(fette) { // unisce più raccoglitori in una geometria sola
  const n = fette.reduce((a, f) => a + f.n, 0), p = new Float32Array(n * 3), nr = new Int8Array(n * 4), d = new Uint8Array(n * 4); let o = 0; for (const f of fette) { p.set(f.p.subarray(0, f.n * 3), o * 3); nr.set(f.nr.subarray(0, f.n * 4), o * 4); d.set(f.d.subarray(0, f.n * 4), o * 4); o += f.n; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aN', new THREE.BufferAttribute(nr, 4, true)); g.setAttribute('aD', new THREE.BufferAttribute(d, 4, false)); g.setIndex(indice(n >> 2)); g.setDrawRange(0, (n >> 2) * 6);
  g.computeBoundingBox(); g.boundingSphere = new THREE.Sphere(); g.boundingBox.getBoundingSphere(g.boundingSphere); for (const a of Object.values(g.attributes)) a.onUpload(libera); return g;
}

export function creaCitta(M, G, palazzi, sfondo, orizzonte) { // palazzi: i moduli fatti in Blender (js/palazzi.js). sfondo: le torri oltre il confine (js/sfondo.js)
  const gruppo = new THREE.Group(), scOmbra = new THREE.Scene(), interni = []; scOmbra.matrixWorldAutoUpdate = false;
  const mMuro = matMuro(), mVer = matMuro(true), mCielo = matCielo();
  indice(90000);
  const mesh = (g, m, om = true, dove = gruppo) => { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; dove.add(o); if (om) { const q = new THREE.Mesh(g, matProfondita); q.matrixAutoUpdate = false; q.frustumCulled = false; scOmbra.add(q); } return o; };
  const sesto = (a, b) => Math.max(0, Math.min(5, Math.floor((a + b) / 160))), zona = (e) => sesto(e.z0, e.z1) * 6 + sesto(e.x0, e.x1), per = (l) => { const m = new Map(); for (const o of l) { const z = zona(o.e); if (!m.has(z)) m.set(z, []); m.get(z).push(o); } return m; };
  for (const l of per(G.esterni).values()) mesh(geo(l.map((o) => o.g)), mMuro); // tetti
  for (const l of per(G.lisce).values()) mesh(geo(l.map((o) => o.g)), mMuro, false); // tratti di muro lisci tra un modulo e l'altro
  { const q = new THREE.Mesh(geo(G.ombre), matProfondita); q.matrixAutoUpdate = false; q.frustumCulled = false; scOmbra.add(q); } // pareti disegnate solo nelle ombre
  gruppo.add(palazzi.gruppo, sfondo.gruppo); palazzi.ombre(scOmbra); sfondo.ombre(scOmbra);
  for (const o of G.interni) { const m = mesh(geo([o.g]), mMuro); m.visible = false; interni.push({ m, e: o.e, vicino: false }); }
  for (const t of G.terreno) mesh(geo([t.g]), mMuro, false).renderOrder = 1;
  mesh(geo([G.viadotto]), mMuro);

  { // segnaletica: strisce consumate
    const f = new Fetta(4096), Y = -0.118, V = ST.asfalto; const riga = (tr, a0, b0, a1, b1) => { const [x0, z0, x1, z1] = tr ? [b0, a0, b1, a1] : [a0, b0, a1, b1]; f.q([x0, Y, z0], [x1, Y, z0], [x1, Y, z1], [x0, Y, z1], [0, 1, 0], V, V, 0, TIPO.SUOLO); };
    for (const [tr, A, Bb] of [[false, M.stradeX, M.stradeZ], [true, M.stradeZ, M.stradeX]]) for (const [a, w] of A) for (let j = 0; j < Bb.length - 1; j++) { const b0 = Bb[j][0] + Bb[j][1], b1 = Bb[j + 1][0], c = a + w / 2; for (let b = b0 + 6; b < b1 - 8; b += 6) riga(tr, c - 0.08, b, c + 0.08, b + 2.6); if (w > 20) for (const o of [-4.4, 4.4]) for (let b = b0 + 6; b < b1 - 8; b += 6) riga(tr, c + o - 0.07, b, c + o + 0.07, b + 2.6); for (const o of [a + 3.45, a + w - 3.55]) riga(tr, o, b0 + 3, o + 0.1, b1 - 3); for (const bb of [b0 - 2.2, b1 - 0.8]) for (let x = a + 3.6; x < a + w - 3.9; x += 1) riga(tr, x, bb, x + 0.5, bb + 3); riga(tr, a + 3.4, b0 + 2, c, b0 + 2.4); riga(tr, c, b1 - 2.4, a + w - 3.4, b1 - 2); }
    for (const [xa, ya, za, xb, yb, zb, w] of M.righe) { const d = Math.hypot(xb - xa, zb - za) || 1, a = -(zb - za) / d * w / 2, b = (xb - xa) / d * w / 2; f.q([xa + a, ya + 0.002, za + b], [xb + a, yb + 0.002, zb + b], [xb - a, yb + 0.002, zb - b], [xa - a, ya + 0.002, za - b], [0, 1, 0], V, V, 0, TIPO.SUOLO); } // campi da gioco, posti auto, piazzole
    mesh(geo([f]), mVer, false).renderOrder = 3;
  }
  { // terreno oltre il confine, quasi tutto nella nebbia
    const t = new Fetta(64), k = 420; for (const [x0, z0, x1, z1] of [[-k, -k, S + k, 0], [-k, S, S + k, S + k], [-k, 0, 0, S], [S, 0, S + k, S]]) t.q([x0, -0.14, z0], [x1, -0.14, z0], [x1, -0.14, z1], [x0, -0.14, z1], [0, 1, 0], ST.asfalto, ST.macerie, 10, TIPO.SUOLO);
    mesh(geo([t]), mMuro, false).renderOrder = 1;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const cielo = new THREE.Mesh(g, mCielo); cielo.frustumCulled = false; cielo.renderOrder = 50; cielo.matrixAutoUpdate = false; gruppo.add(cielo);
  return {
    gruppo, scOmbra, interni, cielo,
    aggiorna(cam) { // gli interni si disegnano solo se il palazzo è vicino
      const lim = (44 / vicinanza(cam)) ** 2;
      for (const i of interni) { const { e } = i, dx = Math.max(e.x0 - cam.position.x, 0, cam.position.x - e.x1), dz = Math.max(e.z0 - cam.position.z, 0, cam.position.z - e.z1); i.vicino = dx * dx + dz * dz < lim; }
      if (palazzi.aggiorna(cam, interni)) for (const { m, e, vicino } of interni) m.visible = vicino && !orizzonte.coperto((e.x0 + e.x1) / 2, (e.z0 + e.z1) / 2, Math.hypot(e.w, e.d) / 2, e.n * H + 1); sfondo.aggiorna(cam);
      mCielo.uniforms.uInv.value.copy(cam.matrixWorld).setPosition(0, 0, 0).multiply(cam.projectionMatrixInverse);
    },
  };
}
