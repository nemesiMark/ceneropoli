// Corpi degli zombie: dati, scheletro, movimenti e disegno a istanze. Le pose si calcolano qui e lo shader le legge da una texture.
import * as THREE from 'three';
import { COMUNE, VERT_BASE, grezzo } from './materiali.js';
import { binario, json, strati } from './carica.js';
export const OSSA = ['bacino', 'colonna1', 'colonna2', 'collo', 'testa', 'mandibola', 'spallaS', 'braccioS', 'avambraccioS', 'manoS', 'spallaD', 'braccioD', 'avambraccioD', 'manoD', 'cosciaS', 'stincoS', 'piedeS', 'cosciaD', 'stincoD', 'piedeD'];
export const PADRE = [-1, 0, 1, 2, 3, 4, 2, 6, 7, 8, 2, 10, 11, 12, 0, 14, 15, 0, 17, 18];
const NB = 20, DA = [0, 1, 2, 3, 4, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]; // osso → posto nei movimenti (la mandibola segue la testa)
const ALTO = Array.from({ length: NB }, (_, i) => (i >= 2 && i <= 13 ? 1 : i === 1 ? 0.45 : 0)); // quanto un attacco muove ogni osso
export const GRIGLIA_RIGHE = 176;

const ROT = 'vec3 rot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }\n';
const SCH = ROT + /* glsl */ `uniform highp sampler2D tPosa; in vec4 position, aO, aW; in vec4 iR;
vec3 posa(vec3 p, vec3 n, out vec3 N){ vec3 P = vec3(0.); N = vec3(0.); int r = int(iR.x + .5); for (int i = 0; i < 4; i++) { float w = aW[i]; if (w <= 0.) continue; int b = int(aO[i] + .5)*2; vec4 q = texelFetch(tPosa, ivec2(b, r), 0), t = texelFetch(tPosa, ivec2(b + 1, r), 0); P += w*(rot(q, p)*t.w + t.xyz); N += w*rot(q, n); } return P; }
`;
// Il canale alfa del colore dice che cosa c'è in un punto (ALFA in strumenti/zombie-pelle.mjs): sotto .28 un buco, .5 pelle e altro,
// .69 stoffa di sotto (calzoni, giacca scura), 1 stoffa di sopra (maglia, camicia, camice). Le due stoffe prendono tinte diverse.
// taglio: i triangoli con un buco e i capelli. aN.w: più di zero sugli occhi, 1 al centro dell'iride
export const BASSE = [[0.38, 0.44, 0.57], [0.24, 0.26, 0.33], [0.52, 0.45, 0.35], [0.23, 0.225, 0.22], [0.40, 0.42, 0.33], [0.62, 0.60, 0.56], [0.30, 0.37, 0.52], [0.36, 0.30, 0.27]]; // tinte della stoffa di sotto
export const PELLI = [[1, 1, 1], [0.94, 0.99, 0.88], [0.86, 0.90, 0.98], [0.58, 0.50, 0.44], [0.80, 0.71, 0.62], [1.06, 0.99, 0.92], [0.70, 0.63, 0.56], [0.92, 0.94, 0.86]]; // pelle: dalla più chiara alla più scura, sempre spenta
const tab = (l) => l.map((c) => `vec3(${c.map((x) => x.toFixed(3)).join(',')})`).join(',');
export function matCorpi(u, taglio) {
  return grezzo({
    side: THREE.DoubleSide, alphaToCoverage: taglio, defines: taglio ? { TAGLIO: 1 } : {},
    uniforms: u, vertexShader: VERT_BASE + SCH + /* glsl */ `in vec4 aN; in vec2 aUv; in vec4 iS; out vec3 vP, vN, vB; out vec2 vU; out float vO; flat out vec4 vR, vS; flat out vec3 vT, vC;
const vec3 BASSE[8] = vec3[8](${tab(BASSE)}), PELLI[8] = vec3[8](${tab(PELLI)});
void main(){ vec3 n, p = position.xyz*1e-4; vP = posa(p, aN.xyz, n); vN = n; vB = p; vU = aUv; vO = aN.w; vR = iR; vS = iS; vT = BASSE[int(fract(iR.z*3.71)*7.99)]; vC = PELLI[int(fract(iR.z*5.37)*7.99)]; gl_Position = projectionMatrix*(viewMatrix*vec4(vP, 1.)); }`,
    fragmentShader: COMUNE + /* glsl */ `uniform sampler2DArray tZA, tZN; in vec3 vP, vN, vB; in vec2 vU; in float vO; flat in vec4 vR, vS; flat in vec3 vT, vC; out vec4 o;
void main(){
  vec3 tq = vec3(vU.x, 1. - vU.y, vR.y); vec4 c = texture(tZA, tq); vec2 d1 = dFdx(vU), d2 = dFdy(vU); float cop = 1.;
#ifdef TAGLIO
  float al = c.a*(1. + .11*log2(max(1., max(dot(d1, d1), dot(d2, d2))*1048576.))); cop = clamp((al - .28)/max(fwidth(al), .02) + .5, 0., 1.); if (cop < .05) discard; // da lontano le ciocche non devono sparire
#endif
  float fr = gl_FrontFacing ? 1. : -1.; vec3 t = texture(tZN, tq).xyz, Ng = normalize(vN)*fr, V = normalize(cameraPosition - vP), dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 n = (t.xy*2. - 1.)*fr;
  vec3 a1 = cross(dp2, Ng), a2 = cross(Ng, dp1), T = a1*d1.x + a2*d2.x, B = a1*d1.y + a2*d2.y; float m = max(dot(T, T), dot(B, B)); vec3 N = m > 0. ? normalize((T*n.x + B*n.y)*inversesqrt(m) + Ng*sqrt(max(.05, 1. - dot(n, n)))) : Ng;
  float ru = t.z, s1 = ss(.72, .95, c.a), s2 = ss(.56, .64, c.a)*(1. - ss(.7, .8, c.a)), di = distance(cameraPosition, vP); vec3 alb = c.rgb; float g = dot(alb, vec3(.3, .6, .1));
  vec4 r = texture(tRum, vB.xy*1.7 + vB.z*.9 + vR.z), r2 = texture(tRum, vB.xy*5.3 - vB.z*3.1 + vR.z*3.); float h = texture(tRum, vB.xy*9. + vB.z*7.3).g, hx = dFdx(h), hy = dFdy(h); bool occhio = vO > .12;
  if (!occhio) {
    alb = alb*vC*(1. - s1 - s2) + mix(vec3(g), alb, .35)*(vS.rgb*1.7*s1 + vT*s2); alb *= .84 + .32*r2.r; alb = mix(alb, vec3(.09, .075, .06), smoothstep(.45, .9, r.b)*.3*(.4 + .6*max(s1, s2)));
    float vi = 1. - ss(1.5, 5., di); if (vi > 0.) { float de = dot(dp1, a1); N = normalize(N - (a1*hx + a2*hy)*(4.5e-4*(1. + s1 + s2)*vi*sign(de)/max(abs(de), 1e-9))); } // grana di pelle e stoffa, solo da vicino
  }
  float pe = (1. - smoothstep(.02, .26, abs(vB.x)))*smoothstep(1.02, 1.42, vB.y)*smoothstep(-.03, .07, vB.z), ma = smoothstep(.38, .72, abs(vB.x)), k = vR.w*(.22 + .5*pe + .3*ma), s = occhio ? 0. : smoothstep(.9 - k*.5, .95 - k*.42, r.r*.8 + r2.g*.35); vec3 ro = mix(vec3(.04, .011, .008), vec3(.12, .009, .007), smoothstep(.0, .5, vS.w)*r2.b);
  if (uSangue < .5) { ro = vec3(.05, .045, .035); float q = max(0., alb.r - max(alb.g, alb.b)*1.12); alb = mix(alb, vec3(dot(alb, vec3(.33)))*vec3(1.02, 1., .92), clamp(q*9., 0., .85)); }
  alb = mix(alb, ro, s*.92); ru = mix(ru, .28, s*.75); if (vS.w > 1.5) { alb = mix(alb, vec3(.028, .024, .02), .82 + .15*r.g); ru = .85; } if (fr < 0.) alb *= .5;
  vec4 v = volume(vP, Ng); vec3 col = illumina(vP, Ng, N, V, alb, clamp(ru, .08, 1.), 0., 1., v); col += alb*uSoleC*pow(1. - abs(dot(Ng, V)), 3.)*max(0., dot(-V, uSole))*.06*v.r;
  if (occhio && uTorC.r > 0. && vS.w < 1.5) { vec3 L = uTorP - vP; float d = length(L); col += vec3(1., .86, .6)*uTorC*(ss(.55, .95, vO)*ss(.86, .985, dot(-L/d, uTorD))*q2(max(dot(Ng, V), 0.))*.5/(1. + d*d*.035)); } // il fondo dell'occhio rimanda la luce della torcia
  o = vec4(nebbia(col, vP), cop);
#ifdef NITIDO
  if (cop < .5) discard;
#endif
}`,
  });
}
export const matCorpiProf = (u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { tPosa: u.tPosa }, vertexShader: VERT_BASE + SCH + 'void main(){ vec3 n; vec3 p = posa(position.xyz*1e-4, vec3(0., 1., 0.), n); gl_Position = projectionMatrix*(viewMatrix*vec4(p, 1.)); }', fragmentShader: 'precision lowp float; out vec4 o; void main(){ o = vec4(1.); }' });

// --- quaternioni su vettori piatti
const mq = (o, i, a, j, b, k) => { const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3]; o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; };
const gv = (o, i, q, j, x, y, z) => { const a = q[j], b = q[j + 1], c = q[j + 2], w = q[j + 3], tx = b * z - c * y + w * x, ty = c * x - a * z + w * y, tz = a * y - b * x + w * z; o[i] = x + 2 * (b * tz - c * ty); o[i + 1] = y + 2 * (c * tx - a * tz); o[i + 2] = z + 2 * (a * ty - b * tx); };
export { mq, gv };
const nrm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], men = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const orto = (d, h) => { const k = dt(d, h); return nrm([h[0] - d[0] * k, h[1] - d[1] * k, h[2] - d[2] * k]); };
function porta(d, h, D, Hh) { // rotazione che manda la coppia di assi (d, h) su (D, Hh)
  h = orto(d, h); Hh = orto(D, Hh); const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...d), new THREE.Vector3(...h), new THREE.Vector3(...cr(d, h))).transpose(), w = new THREE.Matrix4().makeBasis(new THREE.Vector3(...D), new THREE.Vector3(...Hh), new THREE.Vector3(...cr(D, Hh))); return new THREE.Quaternion().setFromRotationMatrix(w.multiply(m));
}

export class Corpi {
  constructor() { this.u = { tZA: { value: null }, tZN: { value: null }, tPosa: { value: null } }; this.scena = new THREE.Group(); this.scOmbra = new THREE.Scene(); this.righe = []; for (let i = GRIGLIA_RIGHE - 1; i >= 0; i--) this.righe.push(i); }
  async carica(r, C, q) {
    C.attendi(4); const nomi = [0, 1, 2, 3, 4, 5, 6, 7], [bin, info, mb, mj, a, n] = await Promise.all([binario('assets/zombie/corpi.bin', C), json('assets/zombie/corpi.json', C), binario('assets/zombie/moto.bin', C), json('assets/zombie/moto.json', C), strati(r, nomi.map((i) => `assets/zombie/${i}c.webp`), q.sup, true, C, q.sup !== 1024), strati(r, nomi.map((i) => `assets/zombie/${i}n.jpg`), q.sup, false, C, q.sup !== 1024)]);
    this.u.tZA.value = a; this.u.tZN.value = n; this.imposta(bin, info, mb, mj); this.scheda(bin, info);
  }
  imposta(bin, info, mb, mj) { // parte senza grafica, usata anche dalle prove
    this.moto = new Int16Array(mb); this.clip = {}; for (const c of mj.clip) this.clip[c.nome] = { ...c, n: c.fotogrammi, durata: c.fotogrammi / 30 }; this.corpi = info.corpi.map((c) => this.variante(c)); this.posa = new Float32Array(NB * 8 * GRIGLIA_RIGHE); this.gs = new Float32Array(NB * 4); this.tmp = new Float32Array(NB * 4); this.pg = new Float32Array(3); this.pt = new Float32Array(3); this.appoggi();
  }
  variante(c) {
    const J = c.giunti, A = Array.from({ length: NB }, () => new THREE.Quaternion()), p = (n) => c.punte[n + '____head'];
    for (const [i, s, l] of [[7, 1, 'L'], [11, -1, 'R']]) { const u = nrm(men(J[i + 1], J[i])), f = nrm(men(J[i + 2], J[i + 1])), h = nrm(cr(u, f)); A[i] = porta(u, h, [s, 0, 0], [0, -s, 0]); A[i + 1] = porta(f, h, [s, 0, 0], [0, -s, 0]); const m = nrm(men(p(`finger3-1.${l}`), J[i + 2])); A[i + 2] = porta(m, [h[0] * s, h[1] * s, h[2] * s], [s, 0, 0], [0, -1, 0]); }
    for (const [i, l] of [[14, 'L'], [17, 'R']]) { A[i] = porta(nrm(men(J[i + 1], J[i])), [1, 0, 0], [0, -1, 0], [1, 0, 0]); A[i + 1] = porta(nrm(men(J[i + 2], J[i + 1])), [1, 0, 0], [0, -1, 0], [1, 0, 0]); A[i + 2] = porta(nrm(men(p(`toe2-1.${l}`), J[i + 2])), [1, 0, 0], nrm([0, -9.7, 19.15]), [1, 0, 0]); }
    const a = new Float32Array(NB * 4), j = new Float32Array(NB * 3), d = new Float32Array(NB * 3); for (let i = 0; i < NB; i++) { A[i].toArray(a, i * 4); for (let k = 0; k < 3; k++) { j[i * 3 + k] = J[i][k]; d[i * 3 + k] = J[i][k] - (i ? J[PADRE[i]][k] : 0); } } return { nome: c.nome, alto: c.alto, lod: c.lod, A: a, J: j, D: d, k: J[14][1] / 0.94, base: {} };
  }
  appoggi() { // per ogni corpo e movimento: di quanto alzare il bacino perché i piedi tocchino terra
    const P = new Float32Array(NB * 3), G = new Float32Array(NB * 4); for (const v of this.corpi) for (const c of Object.values(this.clip)) { let m = 9; for (let f = 0; f < c.n; f += 2) { this.leggi(c, f / c.n, this.gs, this.pg); this.fk(v, this.gs, this.pg, G, P, 0); if (c.nome.startsWith('striscia')) { for (const i of [0, 2, 8, 9, 12, 13, 15, 16, 18, 19]) m = Math.min(m, P[i * 3 + 1] - 0.07); m = Math.min(m, P[0 * 3 + 1] - 0.13); } else m = Math.min(m, P[16 * 3 + 1] - v.J[16 * 3 + 1], P[19 * 3 + 1] - v.J[19 * 3 + 1]); } v.base[c.nome] = -m; }
  }
  leggi(c, fase, G, p) { // posa di un movimento a una certa fase (0–1), ripetuto
    const M = this.moto, f = (fase - Math.floor(fase)) * c.n, i = Math.floor(f) % c.n, j = (i + 1) % c.n, t = f - Math.floor(f), a = c.inizio + i * 79, b = c.inizio + j * 79; for (let k = 0; k < 19; k++) { const x = a + k * 4, y = b + k * 4, s = (M[x] * M[y] + M[x + 1] * M[y + 1] + M[x + 2] * M[y + 2] + M[x + 3] * M[y + 3] < 0 ? -t : t) / 32767, u = (1 - t) / 32767, o = k * 4; for (let q = 0; q < 4; q++) G[o + q] = M[x + q] * u + M[y + q] * s; } for (let q = 0; q < 3; q++) p[q] = (M[a + 76 + q] * (1 - t) + M[b + 76 + q] * t) / 10000;
  }
  mescola(A, B, w, masch) { for (let k = 0; k < 19; k++) { const o = k * 4, i = k < 5 ? k : k + 1, p = masch ? w * ALTO[i] : w; if (p <= 0) continue; const s = A[o] * B[o] + A[o + 1] * B[o + 1] + A[o + 2] * B[o + 2] + A[o + 3] * B[o + 3] < 0 ? -p : p; for (let q = 0; q < 4; q++) A[o + q] = A[o + q] * (1 - p) + B[o + q] * s; } }
  // dalla posa del movimento alle ossa del corpo (rivolto verso +z, piedi a zero).
  fk(v, G, p, O, P, dy) {
    for (let i = 0; i < NB; i++) { const o = DA[i] * 4, l = 1 / Math.hypot(G[o], G[o + 1], G[o + 2], G[o + 3]); T4[0] = G[o] * l; T4[1] = G[o + 1] * l; T4[2] = G[o + 2] * l; T4[3] = G[o + 3] * l; mq(O, i * 4, T4, 0, v.A, i * 4); }
    P[0] = p[0] * v.k; P[1] = p[1] * v.k + dy; P[2] = p[2] * v.k; for (let i = 1; i < NB; i++) { const a = PADRE[i]; gv(this.pt, 0, O, a * 4, v.D[i * 3], v.D[i * 3 + 1], v.D[i * 3 + 2]); P[i * 3] = P[a * 3] + this.pt[0]; P[i * 3 + 1] = P[a * 3 + 1] + this.pt[1]; P[i * 3 + 2] = P[a * 3 + 2] + this.pt[2]; }
  }
  scrivi(z) { // porta la posa di uno zombie nella texture. z: {v, riga, G (20×4), P (20×3, nel mondo), scala, persi}
    const v = z.v, T = this.posa, b = z.riga * NB * 8; for (let i = 0; i < NB; i++) { const o = b + i * 8, g = i * 4, s = z.kb ? z.scala * z.kb[i] : z.scala; // kb: misura propria di ogni osso if (z.persi && z.persi & (1 << i)) { const a = z.monco[i]; T[o] = T[o + 1] = T[o + 2] = 0; T[o + 3] = 1; T[o + 4] = z.P[a * 3]; T[o + 5] = z.P[a * 3 + 1]; T[o + 6] = z.P[a * 3 + 2]; T[o + 7] = 0; continue; }
      T[o] = z.G[g]; T[o + 1] = z.G[g + 1]; T[o + 2] = z.G[g + 2]; T[o + 3] = z.G[g + 3]; gv(this.pt, 0, z.G, g, v.J[i * 3], v.J[i * 3 + 1], v.J[i * 3 + 2]); T[o + 4] = z.P[i * 3] - this.pt[0] * s; T[o + 5] = z.P[i * 3 + 1] - this.pt[1] * s; T[o + 6] = z.P[i * 3 + 2] - this.pt[2] * s; T[o + 7] = s; }
    this.sporca = true;
  }
  nuovo(i) { const riga = this.righe.pop(); if (riga === undefined) return null; return { v: this.corpi[i], iv: i, riga, G: new Float32Array(NB * 4), P: new Float32Array(NB * 3), scala: 1, persi: 0, monco: null }; }
  libera(z) { if (z.riga >= 0) this.righe.push(z.riga); z.riga = -1; }
  scheda(bin, info) { // geometrie e materiali
    const nv = info.vertici, D = new DataView(bin), p = new Int16Array(nv * 4), n = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), os = new Uint8Array(nv * 4), pe = new Uint8Array(nv * 4), ii = Math.ceil(nv * 24 / 4) * 4, src = new Uint16Array(bin, ii, info.indici), idx = new Uint32Array(info.indici); for (let i = 0; i < nv; i++) { const o = i * 24; for (let c = 0; c < 3; c++) { p[i * 4 + c] = D.getInt16(o + c * 2, true); n[i * 4 + c] = D.getInt8(o + 8 + c); } n[i * 4 + 3] = D.getInt8(o + 11); p[i * 4 + 3] = 1; uv[i * 2] = D.getUint16(o + 12, true); uv[i * 2 + 1] = D.getUint16(o + 14, true); for (let c = 0; c < 4; c++) { os[i * 4 + c] = D.getUint8(o + 16 + c); pe[i * 4 + c] = D.getUint8(o + 20 + c); } }
    for (const c of info.corpi) for (const [iv, , i0, ni] of c.lod) for (let i = 0; i < ni; i++) idx[i0 + i] = src[i0 + i] + iv;
    const at = { position: new THREE.BufferAttribute(p, 4), aN: new THREE.BufferAttribute(n, 4, true), aUv: new THREE.BufferAttribute(uv, 2, true), aO: new THREE.BufferAttribute(os, 4), aW: new THREE.BufferAttribute(pe, 4, true) }, ix = new THREE.BufferAttribute(idx, 1);
    const t = (this.tex = new THREE.DataTexture(this.posa, NB * 2, GRIGLIA_RIGHE, THREE.RGBAFormat, THREE.FloatType)); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; this.u.tPosa.value = t; const m = matCorpi(this.u, false), mt = matCorpi(this.u, true), mp = matCorpiProf(this.u); this.gruppi = []; // m: triangoli pieni; mt: triangoli da ritagliare
    const mk = (l, om) => {
      const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(GRIGLIA_RIGHE * 8), 8, 1); buf.setUsage(THREE.DynamicDrawUsage); const maglia = (da, quanti, mat) => { const g = new THREE.InstancedBufferGeometry(); g.boundingSphere = new THREE.Sphere(); for (const k of om ? ['position', 'aO', 'aW'] : Object.keys(at)) g.setAttribute(k, at[k]); g.setIndex(ix); g.setDrawRange(da, quanti); g.setAttribute('iR', new THREE.InterleavedBufferAttribute(buf, 4, 0)); if (!om) g.setAttribute('iS', new THREE.InterleavedBufferAttribute(buf, 4, 4)); g.instanceCount = 0; const o = new THREE.Mesh(g, mat); o.frustumCulled = false; o.matrixAutoUpdate = false; o.visible = false; (om ? this.scOmbra : this.scena).add(o); return o; };
      const o = [maglia(l[2], l[4], om ? mp : m)]; if (!om && l[3] > l[4]) o.push(maglia(l[2] + l[4], l[3] - l[4], mt)); return { o, buf, n: 0 };
    };
    for (const c of this.corpi) this.gruppi.push({ lod: c.lod.map((l) => mk(l, false)), om: [mk(c.lod[1], true), mk(c.lod[2], true)] });
  }
  inizia() { for (const g of this.gruppi) { for (const l of g.lod) l.n = 0; for (const l of g.om) l.n = 0; } }
  metti(z, lod, ombra) { const g = this.gruppi[z.iv]; for (const l of [lod >= 0 ? g.lod[lod] : null, ombra >= 0 ? g.om[ombra] : null]) if (l) { const o = l.n++ * 8, a = l.buf.array; a[o] = z.riga; a[o + 1] = z.iv; a[o + 2] = z.seme; a[o + 3] = z.ferite; a[o + 4] = z.stoffa[0]; a[o + 5] = z.stoffa[1]; a[o + 6] = z.stoffa[2]; a[o + 7] = z.bruciato ? 2 : z.fresco; } }
  finisci() { for (const g of this.gruppi) for (const l of [...g.lod, ...g.om]) { for (const o of l.o) { o.visible = l.n > 0; o.geometry.instanceCount = l.n; } if (l.n) { l.buf.clearUpdateRanges(); l.buf.addUpdateRange(0, l.n * 8); l.buf.needsUpdate = true; } } if (this.sporca) { this.tex.needsUpdate = true; this.sporca = false; } }
}
const T4 = new Float32Array(4);
