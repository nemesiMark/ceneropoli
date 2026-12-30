// Mette insieme i triangoli della città in poche mesh grandi (una per zona) e la scena usata per le ombre del sole.
import * as THREE from 'three';
import { S, H, N2, caso } from './mappa.js';
import { ST } from './strati.js';
import { Fetta, TIPO } from './geometria.js';
import { matMuro, matFacciata, matInfissi, matCielo, matProfondita, vicinanza } from './materiali.js';

let INDICE = null;
function indice(quad) { if (INDICE && INDICE.count >= quad * 6) return INDICE; const a = new Uint32Array(quad * 6); for (let i = 0, j = 0; i < quad; i++) { const k = i * 4; a[j++] = k; a[j++] = k + 1; a[j++] = k + 2; a[j++] = k; a[j++] = k + 2; a[j++] = k + 3; } INDICE = new THREE.BufferAttribute(a, 1); return INDICE; }
const libera = function () { this.array = null; };
export function geo(fette, extra) { // unisce più raccoglitori in una geometria sola
  const n = fette.reduce((a, f) => a + f.n, 0), p = new Float32Array(n * 3), nr = new Int8Array(n * 4), d = new Uint8Array(n * 4); let o = 0; for (const f of fette) { p.set(f.p.subarray(0, f.n * 3), o * 3); nr.set(f.nr.subarray(0, f.n * 4), o * 4); d.set(f.d.subarray(0, f.n * 4), o * 4); o += f.n; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aN', new THREE.BufferAttribute(nr, 4, true)); g.setAttribute('aD', new THREE.BufferAttribute(d, 4, false)); if (extra) for (const [k, v] of Object.entries(extra)) g.setAttribute(k, v); g.setIndex(indice(n >> 2)); g.setDrawRange(0, (n >> 2) * 6);
  g.computeBoundingBox(); g.boundingSphere = new THREE.Sphere(); g.boundingBox.getBoundingSphere(g.boundingSphere); for (const a of Object.values(g.attributes)) a.onUpload(libera); return g;
}

export function creaCitta(M, G) {
  const gruppo = new THREE.Group(), scOmbra = new THREE.Scene(), interni = [], R = caso(5), rf = (a, b) => a + R() * (b - a); scOmbra.matrixWorldAutoUpdate = false;
  const mMuro = matMuro(), mFac = matFacciata(), mInf = matInfissi(), mVer = matMuro(true), mCielo = matCielo();
  indice(90000);
  const mesh = (g, m, om = true, dove = gruppo) => { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; dove.add(o); if (om) { const q = new THREE.Mesh(g, matProfondita); q.matrixAutoUpdate = false; q.frustumCulled = false; scOmbra.add(q); } return o; };
  const zona = (e) => Math.min(5, Math.floor((e.z0 + e.z1) / 160)) * 6 + Math.min(5, Math.floor((e.x0 + e.x1) / 160)), per = (l) => { const m = new Map(); for (const o of l) { const z = zona(o.e); if (!m.has(z)) m.set(z, []); m.get(z).push(o); } return m; };
  for (const l of per(G.esterni).values()) mesh(geo(l.map((o) => o.g)), mMuro);
  for (const l of per(G.chiusi).values()) { mesh(geo(l.map((o) => o.g)), mMuro); mesh(facciate(l), mFac); }
  for (const o of G.interni) { const m = mesh(geo([o.g]), mMuro); m.visible = false; interni.push({ m, e: o.e }); }
  for (const l of per(G.infissi).values()) { const g = infissi(l); if (g) mesh(g, mInf, false).renderOrder = 2; }
  for (const t of G.terreno) mesh(geo([t.g]), mMuro, false).renderOrder = 1;
  mesh(geo([G.viadotto]), mMuro);

  function facciate(l) { // quadrilateri interi: la posizione lungo il muro e il tipo di finestre li usa lo shader
    const f = new Fetta(512), aF = []; for (const { e, st, s2, fin } of l) for (const [xa, za, xb, zb, y0, y1, nx, nz, u0, u1, L] of e.pareti) { const n = f.n; f.q([xa, y0, za], [xb, y0, zb], [xb, y1, zb], [xa, y1, za], [nx, 0, nz], st, s2, e.tinta, fin); for (let i = n; i < f.n; i++) { const fin2 = nx ? f.p[i * 3 + 2] === Math.fround(zb) : f.p[i * 3] === Math.fround(xb); aF.push(fin2 ? u1 : u0, L, e.id, e.negozi ? 1 : 0); } }
    return geo([f], { aF: new THREE.BufferAttribute(new Float32Array(aF), 4) });
  }
  function infissi(l) {
    const f = new Fetta(1024), aU = []; for (const { l: li } of l) for (const [asse, p, q, y, h0, h1, v, lato] of li) { const n = f.n, a = Math.floor(R() * 256), b = Math.floor(R() * 256), X = asse === 'x', w = p + lato * 0.02, P = (u, h) => (X ? [w, y + h, q + u] : [q + u, y + h, w]); f.q(P(0, h0), P(1, h0), P(1, h1), P(0, h1), X ? [lato, 0, 0] : [0, 0, lato], v, a, b, Math.min(255, Math.round((h1 - h0) * 100))); for (let i = n; i < f.n; i++) aU.push((X ? f.p[i * 3 + 2] : f.p[i * 3]) - q, f.p[i * 3 + 1] - y - h0); }
    return f.n ? geo([f], { aU: new THREE.BufferAttribute(new Float32Array(aU), 2) }) : null;
  }

  { // segnaletica: strisce consumate
    const f = new Fetta(4096), Y = -0.118, V = ST.asfalto; const riga = (tr, a0, b0, a1, b1) => { const [x0, z0, x1, z1] = tr ? [b0, a0, b1, a1] : [a0, b0, a1, b1]; f.q([x0, Y, z0], [x1, Y, z0], [x1, Y, z1], [x0, Y, z1], [0, 1, 0], V, V, 0, TIPO.SUOLO); };
    for (const [tr, A, Bb] of [[false, M.stradeX, M.stradeZ], [true, M.stradeZ, M.stradeX]]) for (const [a, w] of A) for (let j = 0; j < Bb.length - 1; j++) { const b0 = Bb[j][0] + Bb[j][1], b1 = Bb[j + 1][0], c = a + w / 2; for (let b = b0 + 6; b < b1 - 8; b += 6) riga(tr, c - 0.08, b, c + 0.08, b + 2.6); if (w > 20) for (const o of [-4.4, 4.4]) for (let b = b0 + 6; b < b1 - 8; b += 6) riga(tr, c + o - 0.07, b, c + o + 0.07, b + 2.6); for (const o of [a + 3.45, a + w - 3.55]) riga(tr, o, b0 + 3, o + 0.1, b1 - 3); for (const bb of [b0 - 2.2, b1 - 0.8]) for (let x = a + 3.6; x < a + w - 3.9; x += 1) riga(tr, x, bb, x + 0.5, bb + 3); riga(tr, a + 3.4, b0 + 2, c, b0 + 2.4); riga(tr, c, b1 - 2.4, a + w - 3.4, b1 - 2); }
    for (const [xa, ya, za, xb, yb, zb, w] of M.righe) { const d = Math.hypot(xb - xa, zb - za) || 1, a = -(zb - za) / d * w / 2, b = (xb - xa) / d * w / 2; f.q([xa + a, ya + 0.002, za + b], [xb + a, yb + 0.002, zb + b], [xb - a, yb + 0.002, zb - b], [xa - a, ya + 0.002, za - b], [0, 1, 0], V, V, 0, TIPO.SUOLO); } // campi da gioco, posti auto, piazzole
    mesh(geo([f]), mVer, false).renderOrder = 3;
  }
  { // oltre il confine: terreno e profilo dei grattacieli, quasi tutto nella nebbia
    const t = new Fetta(64), k = 420; for (const [x0, z0, x1, z1] of [[-k, -k, S + k, 0], [-k, S, S + k, S + k], [-k, 0, 0, S], [S, 0, S + k, S]]) t.q([x0, -0.14, z0], [x1, -0.14, z0], [x1, -0.14, z1], [x0, -0.14, z1], [0, 1, 0], ST.asfalto, ST.macerie, 10, TIPO.SUOLO);
    const l = []; const stili = [[ST.cemento, ST.pannelli, 3], [ST.facciata, ST.cemento, 3], [ST.pannelli, ST.cemento, 1], [ST.mattoniScuri, ST.mattoniRotti, 1], [ST.intonaco, ST.mattoniScuri, 2]];
    for (let lato = 0; lato < 4; lato++) for (let fila = 0; fila < 4; fila++) for (let q = -140 * Math.min(1, fila); q < S + 140 * Math.min(1, fila);) { const w = rf(16, 34), d = rf(14, 30), dist = 7 + fila * 46 + rf(0, 12), n = Math.round(fila === 0 ? rf(3, 9) : fila === 1 ? rf(5, 17) : rf(9, 38)), [x0, z0, x1, z1] = lato === 0 ? [q, -dist - d, q + w, -dist] : lato === 1 ? [q, S + dist, q + w, S + dist + d] : lato === 2 ? [-dist - d, q, -dist, q + w] : [S + dist, q, S + dist + d, q + w]; const [st, s2, fin] = stili[Math.floor(R() * 5)], y1 = n * H, W = Math.round(x1 - x0), D = Math.round(z1 - z0), id = 400 + l.length; const e = { id, tinta: Math.floor(R() * 10), negozi: false, pareti: [[x0, z0, x0, z1, 0, y1, -1, 0, 0, D, D], [x1, z0, x1, z1, 0, y1, 1, 0, 0, D, D], [x0, z0, x1, z0, 0, y1, 0, -1, 0, W, W], [x0, z1, x1, z1, 0, y1, 0, 1, 0, W, W]] }; l.push({ e, st, s2, fin }); t.q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], ST.ghiaia, ST.cemento, 10, TIPO.SUOLO); q += w + rf(1, fila ? 26 : 6); }
    mesh(facciate(l), mFac); mesh(geo([t]), mMuro, false).renderOrder = 1;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const cielo = new THREE.Mesh(g, mCielo); cielo.frustumCulled = false; cielo.renderOrder = 50; cielo.matrixAutoUpdate = false; gruppo.add(cielo);
  return {
    gruppo, scOmbra, interni, cielo,
    aggiorna(cam) { // gli interni si disegnano solo se il palazzo è vicino
      const lim = (44 / vicinanza(cam)) ** 2;
      for (const { m, e } of interni) { const dx = Math.max(e.x0 - cam.position.x, 0, cam.position.x - e.x1), dz = Math.max(e.z0 - cam.position.z, 0, cam.position.z - e.z1); m.visible = dx * dx + dz * dz < lim; }
      mCielo.uniforms.uInv.value.copy(cam.matrixWorld).setPosition(0, 0, 0).multiply(cam.projectionMatrixInverse);
    },
  };
}
