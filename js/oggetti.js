// Oggetti della città (arredi, macerie, auto, piante) disegnati a istanze: una chiamata per tipo e livello di dettaglio.
import * as THREE from 'three';
import { S, H, caso } from './mappa.js';
import { COMUNE, VERT_BASE, grezzo, vicinanza } from './materiali.js';
import { NAT_U, matNatura, matNatProf } from './natura.js';
import { TRAME } from './strati.js';
const ROT = 'vec3 rot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }\n';
export const TINTE_OGG = [[1, 1, 1], [0.55, 0.13, 0.10], [0.16, 0.26, 0.38], [0.62, 0.60, 0.55], [0.13, 0.14, 0.15], [0.50, 0.42, 0.20], [0.22, 0.32, 0.24], [0.36, 0.38, 0.41]];
export const OGG_U = { tOA: { value: null }, tOT: { value: null }, tDet: { value: null }, uCol: { value: TINTE_OGG.map((c) => new THREE.Vector3(...c)) } };
export const VEI_U = { tOA: { value: null }, tOT: { value: null }, uCol: { value: [[0.60, 0.59, 0.55], [0.42, 0.075, 0.055], [0.10, 0.19, 0.31], [0.70, 0.68, 0.60], [0.075, 0.08, 0.085], [0.50, 0.36, 0.10], [0.13, 0.24, 0.17], [0.30, 0.33, 0.36]].map((c) => new THREE.Vector3(...c)) } };
// aUv.z: trama fine, classe + densità/1024 (strumenti/densita.mjs); 0 = nessuna
const VERT = /* glsl */ `in vec3 position, aUv; in vec4 aN; in vec4 iP, iQ, iX; out vec3 vP, vN; out vec2 vU; flat out ivec2 vS; flat out vec2 vX; flat out float vK;
void main(){ vec3 p = position*iP.w; `;
// taglio: foglie ritagliate dal canale alfa; veicolo: il canale alfa è la maschera della vernice
export function matOggetti(taglio, veicolo) {
  return grezzo({
    side: taglio ? THREE.DoubleSide : THREE.FrontSide, alphaToCoverage: taglio, uniforms: veicolo ? VEI_U : OGG_U, defines: taglio ? { TAGLIO: 1 } : veicolo ? { VEICOLO: 1 } : {},
    vertexShader: VERT_BASE + 'uniform float uT;' + ROT + VERT + /* glsl */ `
#ifdef TAGLIO
  p.xz += sin(uT*1.4 + iP.x*.7 + iP.z)*.05*p.y*iX.z;
#endif
  vP = rot(iQ, p) + iP.xyz; vN = rot(iQ, aN.xyz/127.); vU = aUv.xy; vK = aUv.z; vS = ivec2(int(aN.w + .5), int(iX.x + .5)); vX = iX.yz; gl_Position = projectionMatrix*(viewMatrix*vec4(vP, 1.)); }`,
    fragmentShader: COMUNE + /* glsl */ `uniform sampler2DArray tOA, tOT; uniform vec3 uCol[8]; in vec3 vP, vN; in vec2 vU; flat in ivec2 vS; flat in vec2 vX; out vec4 o;
#if !defined(TAGLIO) && !defined(VEICOLO)
uniform sampler2DArray tDet; flat in float vK; const float LATO[${TRAME.length}] = float[](${TRAME.map(([, l]) => l.toFixed(3)).join()});
#endif
void main(){
  vec4 c = texture(tOA, vec3(vU, float(vS.x))); float a = 1.;
#ifdef TAGLIO
  a = clamp((c.a - .42)/max(fwidth(c.a), .001) + .5, 0., 1.); if (a < .05) discard;
#endif
  vec3 t = texture(tOT, vec3(vU, float(vS.x))).xyz, Ng = normalize(vN)*(gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vP), dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 d1 = dFdx(vU), d2 = dFdy(vU), n = t.xy*2. - 1.; float de = 1.;
#if !defined(TAGLIO) && !defined(VEICOLO)
  int cl = int(vK); if (cl > 0) { // da vicino: venature, fili, graffi e grana che la carta dell'oggetto non può contenere
    int st = max(cl - 2, 0); float k = .5/(fract(vK)*LATO[st]); vec2 e1 = d1*k, e2 = d2*k; if (max(dot(e1, e1), dot(e2, e2)) < 1.4e-4) { bool g = cl == 2; vec3 z = textureGrad(tDet, vec3((g ? vU.yx : vU)*k, float(st)), g ? e1.yx : e1, g ? e2.yx : e2).xyz*2. - 1.; de += z.x; n += (g ? -z.zy : z.yz)*max(0., 1. - dot(n, n)); }
  }
#endif
  vec3 a1 = cross(dp2, Ng), a2 = cross(Ng, dp1), T = a1*d1.x + a2*d2.x, B = a1*d1.y + a2*d2.y; float m = max(dot(T, T), dot(B, B)); vec3 N = m > 0. ? normalize((T*n.x - B*n.y)*inversesqrt(m) + Ng*sqrt(max(.05, 1. - dot(n, n)))) : Ng;
  vec4 r = texture(tRum, vP.xz*.11 + vP.y*.07); float tz = t.z;
#ifdef VEICOLO
  float ve = clamp((c.a - .502)*2.008, 0., 1.); vec4 q = texture(tRum, vU*2.3 + vX.x*7.), q2_ = texture(tRum, vU*7.1 + vX.x*3.); float rug = q.r*.62 + q2_.g*.38, k = smoothstep(.80 - .10*vX.x, .86 - .10*vX.x, rug); vec3 alb = c.rgb*mix(vec3(1.), uCol[vS.y]*1.25, ve), ros = mix(vec3(.115, .046, .020), vec3(.27, .125, .055), q2_.r)*(.6 + .6*q.g);
  if (vX.x > .80) { float b = smoothstep(.30, .72, rug); alb = mix(alb*.10 + vec3(.012), ros*.85, b*ve); alb = mix(alb, vec3(.24, .225, .205), smoothstep(.72, .95, q.g)*.35); tz = mix(tz, .93, .85); } else { alb = mix(alb, ros, k*ve); tz = mix(tz, .9, k*ve); }
  alb *= mix(vec3(1.), vec3(.55, .50, .42), smoothstep(.35, .9, r.r)*.6);
#else
  vec3 alb = c.rgb*(.78 + .4*vX.x)*de; tz += abs(de - 1.)*.35; if (vS.y > 0) alb = mix(alb, dot(alb, vec3(.35))*uCol[vS.y]*2.6, .8); alb *= mix(vec3(1.), vec3(.62, .57, .48), smoothstep(.4, 1., r.r)*.7);
#endif
  vec4 v = volume(vP, N*.8); float ru = tz, w = uBagnato*smoothstep(.25, .5, v.r)*smoothstep(.2, .8, Ng.y); alb *= 1. - .3*w; alb = mix(alb, vec3(.34, .32, .29), smoothstep(.55, .95, Ng.y)*smoothstep(.45, .9, r.g)*.5*(1. - w)); ru *= 1. - .35*w;
  o = vec4(nebbia(illumina(vP, Ng, N, V, alb, clamp(ru, .08, 1.), 0., 1., v), vP), a);
#ifdef NITIDO
  if (o.a < fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))))) discard;
#endif
}`,
  });
}
export const matOggProf = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: VERT_BASE + ROT + 'in vec3 position; in vec4 iP, iQ; void main(){ gl_Position = projectionMatrix*(viewMatrix*vec4(rot(iQ, position*iP.w) + iP.xyz, 1.)); }', fragmentShader: 'precision lowp float; out vec4 o; void main(){ o = vec4(1.); }' });

const CELLA = 16, NC = Math.ceil(S / CELLA), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3();
export class Oggetti {
  constructor(M, dati, orizzonte) { // dati: elenco di { bin, info, vei, trama }: oggetti di Poly Haven, mobili (formato corto di strumenti/mobili.mjs), veicoli, ordigni e difese fatti in Blender (vei), piante e oggetti all'aperto (strumenti/esterni.mjs). A nomi uguali vince l'ultima raccolta
    this.M = M; this.orizzonte = orizzonte; this.gruppo = new THREE.Group(); this.scOmbra = new THREE.Scene(); this.scVicino = new THREE.Scene(); this.tipi = new Map(); this.celle = Array.from({ length: NC * NC }, () => []); this.interni = Array.from({ length: NC * NC }, () => []); this.R = caso(8); this.matP = matOggetti(false); this.matT = matOggetti(true); this.matV = matOggetti(false, true); this.matN = matNatura(); this.profN = matNatProf(false); this.profC = matNatProf(true); this.vers = 0; this.ult = new THREE.Vector3(1e9, 0, 0); this.dirU = new THREE.Vector3(); this.fovU = 0; this.fuoU = null; this.nVis = 0;
    for (const { bin, info, vei, trama } of dati) if (info.prima !== undefined) this.caricaNatura(bin, info); else this.carica(bin, info, vei, trama);
    for (const o of M.oggetti) this.aggiungi(o, true); this.statiche();
  }
  carica(bin, info, vei = false, trama = null) { // trama: un byte per vertice con la trama fine (assets/trame/oggetti.bin); nel formato corto sta dentro il vertice
    const fine = (b) => (b & 15 ? (b & 15) + 40 * 1.225 ** (b >> 4) / 1024 : 0), nv = info.vertici, D = new DataView(bin), p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), uv = new Float32Array(nv * 3), base = info.primoStrato || 0, passo = info.corto ? 14 : 24;
    if (info.corto) for (const o of Object.values(info.oggetti)) { const [v0, q] = o.lod[0]; for (let i = v0; i < v0 + q; i++) { // 14 byte: posizione dentro l'ingombro, normale ottaedrica, strato, trama fine, uv da 0 a 2; i due livelli usano gli stessi vertici
      const k = i * 14; for (let c = 0; c < 3; c++) p[i * 3 + c] = o.da[c] + D.getUint16(k + c * 2, true) / 65535 * o.dim[c]; let x = D.getInt8(k + 6) / 127, y = D.getInt8(k + 7) / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; const l = 127 / (Math.hypot(x, y, z) || 1); n[i * 4] = Math.round(x * l); n[i * 4 + 1] = Math.round(y * l); n[i * 4 + 2] = Math.round(z * l); n[i * 4 + 3] = D.getUint8(k + 8) + base; uv[i * 3] = D.getUint16(k + 10, true) / 32767.5; uv[i * 3 + 1] = D.getUint16(k + 12, true) / 32767.5; uv[i * 3 + 2] = fine(D.getUint8(k + 9)); } }
    else for (let i = 0; i < nv; i++) { const o = i * 24; p[i * 3] = D.getFloat32(o, true); p[i * 3 + 1] = D.getFloat32(o + 4, true); p[i * 3 + 2] = D.getFloat32(o + 8, true); for (let c = 0; c < 3; c++) n[i * 4 + c] = D.getInt8(o + 12 + c); n[i * 4 + 3] = D.getInt8(o + 15) + base; uv[i * 3] = D.getFloat32(o + 16, true); uv[i * 3 + 1] = D.getFloat32(o + 20, true); if (trama) uv[i * 3 + 2] = fine(trama[i]); }
    const idx = new Uint32Array(info.indici), src = new Uint16Array(bin, nv * passo, info.indici), aP = new THREE.BufferAttribute(p, 3), aN = new THREE.BufferAttribute(n, 4, false), aUv = new THREE.BufferAttribute(uv, 3), aI = new THREE.BufferAttribute(idx, 1);
    for (const [nome, o] of Object.entries(info.oggetti)) { const lod = o.lod.map(([iv, , ii, ni]) => { for (let i = 0; i < ni; i++) idx[ii + i] = src[ii + i] + iv; return { inizio: ii, n: ni, strato: n[iv * 4 + 3] }; }); const taglio = !vei && lod[0] && this.tagliato(info, bin, o, n); const da = o.da || [-o.dim[0] / 2, 0, -o.dim[2] / 2]; this.tipi.set(nome, { nome, vei, lod, dim: o.dim, cen: da.map((a, c) => a + o.dim[c] / 2), vento: info.corto ? o.v || 0 : 1, r: Math.hypot(...o.dim) / 2, taglio, attr: { aP, aN, aUv, aI }, tutti: [], vis: lod.map(() => []), mesh: [] }); }
  }
  caricaNatura(bin, info) { // 18 byte per vertice: posizione dentro l'ingombro, normale ottaedrica, strato, quattro valori spiegati in natura.js, uv dentro il loro intervallo
    const nv = info.vertici, D = new DataView(bin), p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), uv = new Float32Array(nv * 2), q = new Uint8Array(nv * 4), idx = new Uint32Array(info.indici), src = new Uint16Array(bin, nv * 18, info.indici), attr = { aP: new THREE.BufferAttribute(p, 3), aN: new THREE.BufferAttribute(n, 4, false), aUv: new THREE.BufferAttribute(uv, 2), aD: new THREE.BufferAttribute(q, 4, true), aI: new THREE.BufferAttribute(idx, 1) };
    NAT_U.uPrima.value = info.prima; NAT_U.uRit.value = info.strati.reduce((a, s, i) => a | (s.a ? 1 << i : 0), 0);
    for (const [nome, o] of Object.entries(info.oggetti)) {
      for (const [v0, m, i0, ni] of o.lod) {
        for (let i = v0; i < v0 + m; i++) { const k = i * 18; for (let c = 0; c < 3; c++) p[i * 3 + c] = o.da[c] + D.getUint16(k + c * 2, true) / 65535 * o.dim[c]; let x = D.getInt8(k + 6) / 127, y = D.getInt8(k + 7) / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; const l = 127 / (Math.hypot(x, y, z) || 1); n[i * 4] = Math.round(x * l); n[i * 4 + 1] = Math.round(y * l); n[i * 4 + 2] = Math.round(z * l); n[i * 4 + 3] = D.getUint8(k + 8); for (let c = 0; c < 4; c++) q[i * 4 + c] = D.getUint8(k + 9 + c); for (let c = 0; c < 2; c++) uv[i * 2 + c] = o.uv[c] + D.getUint16(k + 14 + c * 2, true) / 65535 * o.uv[c + 2]; }
        for (let i = 0; i < ni; i++) idx[i0 + i] = src[i0 + i] + v0;
      }
      const L = o.lod.length, alto = o.dim[1] > 4.5; this.tipi.set(nome, { nome, nat: true, lod: o.lod.map(([, , ii, ni]) => ({ inizio: ii, n: ni })), sog: o.sog, lon: o.lon, omV: o.p ? -1 : Math.min(1, L - 1), omC: o.p ? -1 : alto ? Math.min(1, L - 1) : L - 1, dim: o.dim, cen: o.da.map((a, c) => a + o.dim[c] / 2), vento: o.o ? -1 : 1, r: Math.hypot(...o.dim) / 2, taglio: false, attr, tutti: [], vis: o.lod.map(() => []), T: o.lod.map(() => []), mesh: [] });
    }
  }
  tagliato(info, bin, o, n) { const [iv, nv] = o.lod[0]; for (let i = iv; i < iv + nv; i++) if (info.strati[n[i * 4 + 3] - (info.primoStrato || 0)]?.a) return true; return false; }
  aggiungi(o, subito) {
    const t = this.tipi.get(o.t); if (!t) return null; Q.setFromEuler(E.set(o.ix || 0, o.r || 0, o.iz || 0, 'YXZ')); V.set(...t.cen).multiplyScalar(o.s || 1).applyQuaternion(Q); const ed = o.f >= 0 ? this.M.edDi[Math.floor(o.z) * S + Math.floor(o.x)] : 0, i = { o, t, d: new Float32Array([o.x, o.y, o.z, o.s || 1, Q.x, Q.y, Q.z, Q.w, o.tinta || 0, this.R(), t.vento, 0]), r: t.r * (o.s || 1), x: o.x + V.x, y: o.y + V.y, z: o.z + V.z, ed, f: o.f, dentro: !!ed }; o.ist = i; t.tutti.push(i);
    const c = Math.min(NC - 1, Math.max(0, Math.floor(i.z / CELLA))) * NC + Math.min(NC - 1, Math.max(0, Math.floor(i.x / CELLA))); i.lista = (i.dentro ? this.interni : this.celle)[c]; i.lista.push(i); if (!subito) this.vers++; return i;
  }
  togli(o) { const i = o.ist; if (!i) return; const l = i.lista, k = l.indexOf(i); if (k >= 0) l.splice(k, 1); const a = i.t.tutti.indexOf(i); if (a >= 0) i.t.tutti.splice(a, 1); o.ist = null; this.vers++; }
  geo(t, l, buf, conUv = true) { const g = new THREE.InstancedBufferGeometry(); g.boundingSphere = new THREE.Sphere(); g.setAttribute('position', t.attr.aP); if (conUv) { g.setAttribute('aN', t.attr.aN); g.setAttribute('aUv', t.attr.aUv); g.setAttribute('iX', new THREE.InterleavedBufferAttribute(buf, 4, 8)); if (t.nat) g.setAttribute('aD', t.attr.aD); } g.setIndex(t.attr.aI); g.setAttribute('iP', new THREE.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('iQ', new THREE.InterleavedBufferAttribute(buf, 4, 4)); g.setDrawRange(t.lod[l].inizio, t.lod[l].n); g.instanceCount = 0; return g; }
  mostra(t, l) { // mesh di un tipo e livello, creata alla prima necessità
    const cap = Math.min(4096, t.tutti.length + 90), buf = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * 12), 12, 1); buf.setUsage(THREE.DynamicDrawUsage); const mk = (g, m, dove) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; dove.add(o); return o; };
    const a = mk(this.geo(t, l, buf), t.nat ? this.matN : t.taglio ? this.matT : t.vei ? this.matV : this.matP, this.gruppo); a.renderOrder = t.taglio || t.nat ? 4 : 0; const ov = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * 12), 12, 1); ov.setUsage(THREE.DynamicDrawUsage); const b = t.taglio || (t.nat && l !== t.omV) ? null : mk(this.geo(t, l, ov, !!t.nat), t.nat ? this.profN : matOggProf, this.scVicino); return (t.mesh[l] = { a, b, buf, ov, cap });
  }
  statiche() { // tutti gli oggetti, col dettaglio più basso, per la mappa delle ombre della città
    for (const c of this.scOmbra.children) c.geometry.dispose(); this.scOmbra.clear(); for (const t of this.tipi.values()) { if (t.taglio || t.omC < 0) continue; const l = t.tutti.filter((i) => !i.dentro && i.r > 0.35); if (!l.length) continue; const d = new Float32Array(l.length * 12); l.forEach((i, k) => d.set(i.d, k * 12)); const g = this.geo(t, t.nat ? t.omC : t.lod.length - 1, new THREE.InstancedInterleavedBuffer(d, 12, 1), !!t.nat); g.instanceCount = l.length; const m = new THREE.Mesh(g, t.nat ? this.profC : matOggProf); m.frustumCulled = false; m.matrixAutoUpdate = false; this.scOmbra.add(m); }
  }
  // q: quanto lontano si vedono gli oggetti piccoli; fuoco: con l'ottica del fucile, il punto attorno a cui servono le ombre vicine
  aggiorna(cam, q = 1, fuoco = null) {
    const p = cam.position, vi = vicinanza(cam), mg = 0.16 * Math.max(vi, 0.3); cam.getWorldDirection(V); if (p.distanceToSquared(this.ult) < (vi < 1 ? 0.06 : 1) && V.dot(this.dirU) > Math.cos(mg * 0.54) && this.vu === this.vers && this.apU === this.orizzonte.aperti && this.fuoU === fuoco && cam.fov > this.fovU * 0.75 && cam.fov < Math.min(this.fovU + 6, this.fovU * 1.3)) return;
    this.ult.copy(p); this.dirU.copy(V); this.vu = this.vers; this.apU = this.orizzonte.aperti; this.fovU = cam.fov; this.fuoU = fuoco; const dir = this.dirU, O = this.orizzonte.da(p), C = fuoco || p, rO = fuoco ? 38 : 24, viD = Math.max(vi, 0.25), qN = q > 1 ? 1 + (q - 1) * 0.4 : q; // le piante sono tante: in qualità alta le loro distanze crescono di meno
    for (const t of this.tipi.values()) { for (const v of t.vis) v.length = 0; if (t.T) for (const v of t.T) v.length = 0; t.om = []; } const semi = Math.cos(Math.min(1.5, Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.hypot(1, cam.aspect)) + mg)), seno = Math.sqrt(1 - semi * semi); this.nVis = 0;
    const qui = this.M.edDi[Math.floor(p.z) * S + Math.floor(p.x)] || 0, piano = Math.floor((p.y + 0.4) / H); // palazzo e piano di chi guarda: gli altri piani dello stesso palazzo si vedono solo dalle scale e dai buchi
    for (const elenco of [this.celle, this.interni]) for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) {
      const l = elenco[cz * NC + cx]; if (!l.length) continue; const mx = (cx + 0.5) * CELLA - p.x, mz = (cz + 0.5) * CELLA - p.z, dc = Math.hypot(mx, mz); if (elenco === this.interni ? dc * viD > 48 : dc * vi > 330) continue; const vic = Math.hypot(mx + p.x - C.x, mz + p.z - C.z) < rO + 12; if (!vic) { const a = mx * dir.x + mz * dir.z; if (a < -20) continue; }
      for (const i of l) {
        const dx = i.x - p.x, dy = i.y - p.y, dz = i.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), dv = d * vi; if (i.dentro && (d * viD > 36 || Math.abs(dy) > 7.5 || (i.ed === qui && i.f !== piano && d > 11))) continue; if (i.t.nat) { this.natura(i, p, C, d, dx * dir.x + dy * dir.y + dz * dir.z, semi, seno, vi, qN, rO); continue; } if (dv > i.r * 170 * q) continue;
        if (i.r > 0.2 && !i.t.taglio && (fuoco ? Math.hypot(i.x - C.x, i.y - C.y, i.z - C.z) : d) < rO) i.t.om.push(i); if (d > 3 + i.r) { const a = dx * dir.x + dy * dir.y + dz * dir.z, b = Math.sqrt(Math.max(0, d * d - a * a)); if (b * semi - a * seno > i.r) continue; } if (O.coperto(i.x, i.z, i.r, i.y + i.r)) continue;
        const L = i.t.lod.length; i.t.vis[L < 2 || dv < i.r * 15 * q + 3 ? 0 : L < 3 || dv < i.r * 40 ? 1 : 2].push(i); this.nVis++;
      }
    }
    for (const t of this.tipi.values()) for (let l = 0; l < t.lod.length; l++) { const v = t.vis[l], om = l === (t.nat ? t.omV : t.lod.length - 1) ? t.om : []; let m = t.mesh[l]; if (!v.length && !om.length && !m) continue; if (!m) m = this.mostra(t, l); this.scrivi(m.a, m.buf, v, m.cap, t.T && t.T[l], l); if (m.b) this.scrivi(m.b, m.ov, om, m.cap); }
  }
  // piante e oggetti all'aperto: ogni modello ha le sue distanze; attorno a ogni distanza si disegnano due livelli insieme e lo shader passa dall'uno all'altro
  natura(i, p, C, d, a, semi, seno, vi, q, rO) {
    const t = i.t, o = i.d, e = (i.e = Math.hypot(o[0] - p.x, o[1] - p.y, o[2] - p.z) * vi), lon = t.lon * Math.sqrt(q), mg = 1.3 * vi; if (e > lon + mg) return; if (t.omV >= 0 && Math.hypot(i.x - C.x, i.y - C.y, i.z - C.z) < rO + Math.min(8, i.r)) t.om.push(i);
    if (d > 3 + i.r && Math.sqrt(Math.max(0, d * d - a * a)) * semi - a * seno > i.r) return; if (this.orizzonte.coperto(i.x, i.z, i.r, i.y + i.r)) return; this.nVis++; const n = t.sog.length; let l = 0; while (l < n && e > t.sog[l] * q) l++; const metti = (k, T) => { t.vis[k].push(i); t.T[k].push(T); };
    if (l < n && e > t.sog[l] * q * 0.88 - mg) { metti(l, t.sog[l] * q); metti(l + 1, -t.sog[l] * q); } else if (l > 0 && e < t.sog[l - 1] * q + mg) { metti(l - 1, t.sog[l - 1] * q); metti(l, -t.sog[l - 1] * q); } else metti(l, e > lon * 0.88 - mg ? lon : 0);
  }
  // T: solo per le piante. Si disegnano dopo il terreno e dalla più vicina alla più lontana: così la scheda grafica salta le foglie nascoste da altre foglie
  scrivi(mesh, buf, l, cap, T, liv = 0) { const n = Math.min(l.length, cap); mesh.visible = n > 0; mesh.geometry.instanceCount = n; if (!n) return; if (T) { const o = l.map((_, k) => k).sort((a, b) => l[a].e - l[b].e); for (let i = 0; i < n; i++) { buf.array.set(l[o[i]].d, i * 12); buf.array[i * 12 + 11] = T[o[i]]; } mesh.renderOrder = 1.1 + liv * 0.2 + Math.min(l[o[0]].e, 999) * 1e-4; } else for (let i = 0; i < n; i++) buf.array.set(l[i].d, i * 12); buf.clearUpdateRanges(); buf.addUpdateRange(0, n * 12); buf.needsUpdate = true; }
}
