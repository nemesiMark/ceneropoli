// L'arma in mano: modelli, mani e movimenti (respiro, passo, corsa, mira, rinculo, ricarica, cambio, fendenti, lanci) e vampata.
// Il gioco decide quando fare una cosa; qui si decide come si vede. Assi dell'arma: x = canna, y = alto, z = destra, origine nell'impugnatura.
import * as THREE from 'three';
import { COMUNE, VERT_BASE, grezzo, U } from './materiali.js';
import { binario, json, texture } from './carica.js';
import { ARMI, ORDIGNI } from './arsenale.js';
import { BLEND } from './effetti.js';
const v3 = (a = 0, b = 0, c = 0) => new THREE.Vector3(a, b, c), GR = Math.PI / 180, mor = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, lim = (x, a, b) => Math.min(b, Math.max(a, x)), rf = (a, b) => a + Math.random() * (b - a);
const uPA = { value: new THREE.Matrix4() }, uTorA = { value: new THREE.Vector3() }; // torcia sull'arma: più debole, perché l'arma è quasi attaccata alla luce

// ---------------------------------------------------------------- materiale: colore con maschera del metallo nell'alfa, rilievo e ruvidità
function matArma(tC, tN, o = {}) { // o.libero: nel mondo (ordigni in volo, torrette); o.mani: due pose da mescolare; o.acceso: parte luminosa
  return grezzo({
    side: o.mani ? THREE.DoubleSide : THREE.FrontSide, defines: { ...(o.libero ? { LIBERO: 1 } : {}), ...(o.mani ? { MANI: 1 } : {}), ...(o.acceso ? { ACCESO: 1 } : {}) }, uniforms: { tC: { value: tC }, tN: { value: tN }, uPA, uMix: { value: 0 }, uAcc: { value: 1 }, uMacchia: { value: 0 }, ...(o.libero ? {} : { uTorC: uTorA }), ...(o.mani ? { uPolso: { value: v3() }, uAvamb: { value: v3(-1, 0, 0) }, uPiega: { value: new THREE.Vector4(0, 0, 0, 1) } } : {}) },
    vertexShader: VERT_BASE + /* glsl */ `in vec3 position, aN; in vec2 aUv; uniform mat4 modelViewMatrix, uPA; out vec3 vR, vN; out vec2 vU;
#ifdef MANI
in vec3 pB, nB; uniform float uMix; uniform vec3 uPolso, uAvamb; uniform vec4 uPiega;
vec3 gira(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
#endif
void main(){
  vec3 p = position, n = aN;
#ifdef MANI
  p = mix(p, pB, uMix)*.7; n = mix(n, nB, uMix); { vec3 r = p - uPolso; vec4 q = normalize(mix(vec4(0., 0., 0., 1.), uPiega, smoothstep(-.014, .052, dot(r, uAvamb)))); p = uPolso + gira(q, r); n = gira(q, n); } // il polso piega e la manica punta verso il gomito
#endif
  vec4 m = modelViewMatrix*vec4(p, 1.); mat3 g = transpose(mat3(viewMatrix)); vR = g*m.xyz; vN = g*(mat3(modelViewMatrix)*n); vU = aUv;
#ifdef LIBERO
  gl_Position = projectionMatrix*m;
#else
  gl_Position = uPA*m; gl_Position.z = gl_Position.z*.05 - gl_Position.w*.95; // sempre davanti ai muri
#endif
}`,
    fragmentShader: COMUNE + /* glsl */ `uniform sampler2D tC, tN; uniform float uAcc, uMacchia, uEsp; in vec3 vR, vN; in vec2 vU; out vec4 o;
void main(){
  vec4 c = texture(tC, vU); vec3 t = texture(tN, vU).xyz, Ng = normalize(vN), V = -normalize(vR), dp1 = dFdx(vR), dp2 = dFdy(vR); vec2 d1 = dFdx(vU), d2 = dFdy(vU), n = t.xy*2. - 1.;
  vec3 a1 = cross(dp2, Ng), a2 = cross(Ng, dp1), T = a1*d1.x + a2*d2.x, B = a1*d1.y + a2*d2.y; float m = max(dot(T, T), dot(B, B)); vec3 N = m > 0. ? normalize((T*n.x - B*n.y)*inversesqrt(m) + Ng*sqrt(max(.05, 1. - dot(n, n)))) : Ng;
  float me = clamp((c.a - .502)*2.008, 0., 1.), ru = clamp(t.z, .10, 1.); vec3 alb = c.rgb;
  if (uMacchia > 0. && uSangue > .5) { float s = texture(tRum, vU*1.7).r*.6 + texture(tRum, vU*5.3).g*.4, k = ss(1.02 - uMacchia*.62, 1.10 - uMacchia*.62, s); alb = mix(alb, vec3(.085, .005, .004), k*.9); ru = mix(ru, .24, k); me *= 1. - k; }
#ifdef LIBERO
  vec3 P = cameraPosition + vR; o = vec4(nebbia(illumina(P, Ng, N, V, alb, ru, me, 1., volume(P, N*.8)), P), 1.);
#else
  vec3 P = cameraPosition + vR*.35; o = vec4(illumina(P, Ng, N, V, alb, ru, me, 1., volume(cameraPosition, N*.35)), 1.);
#endif
#ifdef ACCESO
  o.rgb += c.rgb*vec3(.35, .75, 1.6)*uAcc*3./pow(max(uEsp, .3), .8);
#endif
}`,
  });
}
function matVampa() {
  return grezzo({
    ...BLEND, side: THREE.DoubleSide, uniforms: { uPA, uVp: { value: new THREE.Vector4() }, uVa: { value: new THREE.Vector3() } }, // uVa: forza, giro, seme
    vertexShader: VERT_BASE + 'in vec3 position; uniform mat4 uPA; uniform vec4 uVp; uniform vec3 uVa; out vec2 vU; void main(){ vU = position.xy; float c = cos(uVa.y), s = sin(uVa.y); gl_Position = uPA*vec4(uVp.xyz + vec3(mat2(c, s, -s, c)*position.xy*uVp.w, 0.), 1.); gl_Position.z = gl_Position.z*.05 - gl_Position.w*.95; }',
    fragmentShader: COMUNE + /* glsl */ `uniform float uEsp; uniform vec3 uVa; in vec2 vU; out vec4 o; void main(){ float r = length(vU), an = atan(vU.y, vU.x), n = texture(tRum, vec2(an*.35 + uVa.z, uVa.z*3. + r*.15)).r, q = pow(abs(cos(an*2.5 + uVa.z*6.)), 4.)*.55 + .22 + n*.28, a = ss(q, q*.05, r), cu = ss(.30, .0, r); if (a + cu < .004) discard; vec3 c = mix(vec3(1., .36, .07), vec3(1., .80, .48), a)*a*a*1.1 + vec3(1., .92, .75)*cu*cu*1.6; o = vec4(c*uVa.x/pow(max(uEsp, .3), .8), 0.); }`,
  });
}

const GOMITO = { impugna: [-0.86, -0.36, 0.20], impugnaP: [-0.86, -0.40, 0.16], pugno: [-0.90, -0.28, 0.22], bomba: [-0.80, -0.50, 0.20], sostieneS: [-0.62, -0.72, -0.30], sostienePS: [-0.62, -0.72, -0.30], pistolaS: [-0.74, -0.46, -0.50] }; // dal polso al gomito, come sono modellate le pose

// ---------------------------------------------------------------- movimenti a chiavi: [tempo, valori...], curva morbida tra una chiave e l'altra
function chiavi(t, K, out) { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], u = mor((t - a[0]) / (b[0] - a[0])); for (let j = 1; j < a.length; j++) out[j - 1] = a[j] + (b[j] - a[j]) * u; return out; }
// ricarica: movimento dell'arma [t, destra, alto, avanti, beccheggio, imbardata, rollio]
const R_ARMA = [[0, 0, 0, 0, 0, 0, 0], [0.13, -0.025, 0.030, -0.02, 13, 9, -17], [0.55, -0.030, 0.026, -0.02, 15, 11, -21], [0.61, -0.030, 0.040, -0.02, 17, 11, -20], [0.68, -0.025, 0.026, -0.02, 12, 8, -15], [0.79, -0.012, 0.008, -0.03, 4, 4, 9], [0.84, -0.010, 0.006, -0.012, 3, 3, 8], [1, 0, 0, 0, 0, 0, 0]];
const R_PIST = [[0, 0, 0, 0, 0, 0, 0], [0.14, -0.030, 0.045, -0.03, 20, 14, -22], [0.55, -0.034, 0.042, -0.03, 22, 15, -26], [0.62, -0.034, 0.058, -0.03, 24, 15, -24], [0.72, -0.020, 0.030, -0.03, 10, 6, -8], [0.80, -0.016, 0.022, -0.012, 12, 4, -4], [1, 0, 0, 0, 0, 0, 0]];
const R_CART = [[0, 0, 0, 0, 0, 0, 0], [0.5, -0.045, 0.035, -0.03, 16, 16, -34], [1, -0.045, 0.035, -0.03, 16, 16, -34]];
const RIC = { // prendi: dove la mano afferra il caricatore; via: dove lo porta, fuori dall'inquadratura
  pistola: { arma: R_PIST, prendi: [-0.012, -0.105, 0], via: [-0.06, -0.42, -0.12] }, mitraglietta: { arma: R_ARMA, prendi: [0.128, -0.115, 0], via: [0.05, -0.44, -0.12] }, assalto: { arma: R_ARMA, prendi: [0.150, -0.110, 0], via: [0.06, -0.44, -0.12] },
  pesante: { arma: R_ARMA, prendi: [0.170, -0.125, -0.03], via: [0.08, -0.50, -0.16] }, precisione: { arma: R_ARMA, prendi: [0.150, -0.030, 0], via: [0.02, -0.42, -0.10] }, fiamme: { arma: R_ARMA, prendi: [0.100, -0.080, 0], via: [0.02, -0.46, -0.12] }, granate: { arma: R_ARMA, prendi: [0.100, -0.020, -0.04], via: [-0.02, -0.42, -0.14] }, folgore: { arma: R_ARMA, prendi: [0.100, -0.070, 0], via: [0.02, -0.46, -0.12] }, pompa: { arma: R_CART, prendi: [0.150, -0.030, 0], via: [0.02, -0.36, -0.10] },
};
const CORSA_OTT = { pistola: 0.036, mitraglietta: 0.045, assalto: 0.055, pesante: 0.06 };
// lame: [t, destra, alto, avanti, beccheggio, imbardata, rollio, giro sul proprio asse]
const L_RIPOSO = [0.245, -0.235, 0.47, -46, 6, 24, 52];
const FENDENTI = [
  [[0, ...L_RIPOSO], [0.24, 0.31, -0.10, 0.36, -30, -62, 0, 82], [0.36, 0.13, -0.12, 0.50, -72, -14, 0, 90], [0.48, -0.14, -0.19, 0.50, -92, 58, 0, 95], [0.60, -0.24, -0.27, 0.42, -98, 88, 0, 90], [1, ...L_RIPOSO]],
  [[0, ...L_RIPOSO], [0.26, -0.15, -0.09, 0.36, -34, 72, 0, -84], [0.38, 0.02, -0.12, 0.50, -72, 20, 0, -90], [0.50, 0.22, -0.18, 0.50, -92, -50, 0, -95], [0.62, 0.33, -0.27, 0.42, -98, -80, 0, -90], [1, ...L_RIPOSO]],
];
const MAZZATE = [
  [[0, ...L_RIPOSO], [0.27, 0.27, 0.02, 0.30, 38, -8, -14, 0], [0.40, 0.13, -0.03, 0.50, -48, 4, 6, 0], [0.50, 0.04, -0.20, 0.54, -104, 10, 12, 0], [0.64, 0.02, -0.30, 0.48, -118, 12, 14, 0], [1, ...L_RIPOSO]],
  [[0, ...L_RIPOSO], [0.26, 0.32, -0.08, 0.32, -12, -58, -20, 70], [0.38, 0.13, -0.10, 0.50, -70, -12, 0, 80], [0.50, -0.14, -0.20, 0.50, -92, 56, 0, 90], [0.62, -0.22, -0.28, 0.42, -98, 84, 0, 90], [1, ...L_RIPOSO]],
];
// mano che lancia o posa un oggetto: [t, destra, alto, avanti, beccheggio, imbardata, rollio]
const M_LANCIO = [[0, 0.24, -0.50, 0.30, 10, 0, 0], [0.34, 0.26, -0.10, 0.27, 48, -8, -12], [0.55, 0.12, -0.01, 0.60, -30, 6, 4], [0.72, 0.03, -0.24, 0.62, -78, 14, 10], [1, 0.02, -0.52, 0.46, -96, 16, 10]];
const M_POSA = [[0, 0.16, -0.50, 0.32, 0, 0, 0], [0.30, 0.12, -0.15, 0.42, -6, 6, 2], [0.60, 0.07, -0.23, 0.55, -30, 8, 4], [1, 0.08, -0.60, 0.44, -40, 8, 4]];
const M_KIT = [[0, -0.02, -0.52, 0.34, 0, 0, 0], [0.20, 0.03, -0.17, 0.40, -14, 8, 4], [0.45, 0.02, -0.155, 0.38, -20, 6, 8], [0.75, 0.03, -0.165, 0.38, -16, 9, 3], [1, 0.02, -0.55, 0.34, 0, 4, 0]];

const A = new THREE.Matrix4(), W = new THREE.Matrix4(), X1 = new THREE.Matrix4(), X2 = new THREE.Matrix4(), QG = new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), Math.PI / 2), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), EU = new THREE.Euler(0, 0, 0, 'YXZ'), P1 = v3(), P2 = v3(), P3 = v3(), Q4 = new THREE.Quaternion(), Q5 = new THREE.Quaternion(), UNO = v3(1, 1, 1), AY = v3(0, 1, 0);
const Q_SOST = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3(0, 0, 1), v3(1, 0, 0), v3(0, 1, 0))); // mano sinistra sotto l'astina: palmo in su, dita verso destra
const Q_VERT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.35, -0.15)); // mano sinistra attorno a un caricatore
const molla = () => ({ x: 0, v: 0 }), tira = (m, dt, k, c, f = 0) => { const n = Math.max(1, Math.ceil(dt / 0.008)); dt /= n; for (let i = 0; i < n; i++) { m.v += (f - m.x) * k * dt - m.v * c * dt; m.x += m.v * dt; } };

export class Mano {
  constructor(motore) {
    this.mot = motore; this.gr = new THREE.Group(); this.gr.matrixAutoUpdate = false; motore.scena.add(this.gr); this.tex = new Map(); this.armi = {}; this.lato = motore.q.sup < 1024 ? 512 : 0;
    this.arma = null; this.voluta = null; this.alto = 0; this.mira = 0; this.corsa = 0; this.az = null; this.ric = null; this.fov = 55; this.t = 0; this.dito = 0; this.ott = 0; this.bloccato = false; this.leva = 9; this.tamb = 0; this.tambV = 0; this.nLama = 0; this.colpi = 1; this.passoF = 0; this.velF = 0; this.accF = 0; this.vampa = 0; this.carica01 = 1; this.nascosta = false; this.sangue = {};
    this.mR = [molla(), molla(), molla(), molla()]; this.mS = [molla(), molla(), molla()]; this.mA = molla(); this.pos = [0, 0, 0]; this.out = [0, 0, 0, 0, 0, 0, 0]; this.bocca = v3(); this.espelle = v3(); this.dirB = v3();
  }
  async carica(C) {
    const [bin, info, bm, im] = await Promise.all([binario('assets/armi/armi.bin', C), json('assets/armi/armi.json', C), binario('assets/armi/mani.bin', C), json('assets/armi/mani.json', C)]); this.info = info.armi; const nv = info.vertici, D = new DataView(bin), p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), uv = new Float32Array(nv * 2);
    for (let i = 0; i < nv; i++) { const o = i * 24; for (let c = 0; c < 3; c++) { p[i * 3 + c] = D.getFloat32(o + c * 4, true); n[i * 4 + c] = D.getInt8(o + 12 + c); } uv[i * 2] = D.getFloat32(o + 16, true); uv[i * 2 + 1] = D.getFloat32(o + 20, true); }
    const idx = new Uint32Array(bin.slice(nv * 24, nv * 24 + info.indici * 4)); for (const a of Object.values(info.armi)) for (const q of a.parti) for (let i = 0; i < q.i[1]; i++) idx[q.i[0] + i] += q.v[0];
    this.attr = { position: new THREE.BufferAttribute(p, 3), aN: new THREE.BufferAttribute(n, 4, true), aUv: new THREE.BufferAttribute(uv, 2), i: new THREE.BufferAttribute(idx, 1) };
    // mani: posizioni e normali di ogni posa in attributi separati, così la mesh ne tiene due e passa dall'una all'altra
    const vm = im.vertici, dm = new DataView(bm), uvM = new THREE.BufferAttribute(new Uint16Array(bm.slice(0, vm * 4)), 2, true), iM = new THREE.BufferAttribute(new Uint16Array(bm.slice(vm * 4 + im.pose.length * vm * 12, vm * 4 + im.pose.length * vm * 12 + im.indici * 2)), 1); this.pose = {};
    im.pose.forEach((nome, k) => { const P = new Int16Array(vm * 4), N = new Int8Array(vm * 4), b = vm * 4 + k * vm * 12; for (let i = 0; i < vm; i++) for (let c = 0; c < 3; c++) { P[i * 4 + c] = dm.getInt16(b + i * 12 + c * 2, true); N[i * 4 + c] = dm.getInt8(b + i * 12 + 8 + c); } const av = v3(...GOMITO[nome]).normalize(), s = (i) => (P[i * 4] * av.x + P[i * 4 + 1] * av.y + P[i * 4 + 2] * av.z) * 0.7 / 32767; let mx = -9, q = 0; const po = v3(); for (let i = 0; i < vm; i++) mx = Math.max(mx, s(i)); for (let i = 0; i < vm; i++) if (s(i) > mx - 0.004) { po.x += P[i * 4]; po.y += P[i * 4 + 1]; po.z += P[i * 4 + 2]; q++; } po.multiplyScalar(0.7 / 32767 / q).addScaledVector(av, -0.345);
      this.pose[nome] = { P: new THREE.BufferAttribute(P, 4, true), N: new THREE.BufferAttribute(N, 4, true), po, av }; });
    const [tc, tn] = await this.testo('mani'); this.mani = {}; for (const [q, posa] of [['D', 'impugna'], ['S', 'sostieneS']]) { const g = new THREE.BufferGeometry(), po = this.pose[posa]; g.setIndex(iM); g.setAttribute('aUv', uvM); g.setAttribute('position', po.P); g.setAttribute('aN', po.N); g.setAttribute('pB', po.P); g.setAttribute('nB', po.N); const m = this.mesh(g, matArma(tc, tn, { mani: true })); this.mani[q] = { m, a: posa, b: posa, k: 0 }; }
    const gv = new THREE.BufferGeometry(); gv.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); gv.setIndex([0, 1, 2, 0, 2, 3]); this.mV = this.mesh(gv, matVampa()); this.mV.renderOrder = 62; await Promise.all(['pistola', 'piede', 'ordigni'].map((x) => this.prepara(x))); C?.fatto();
  }
  mesh(g, m) { g.boundingSphere = new THREE.Sphere(); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; o.visible = false; this.gr.add(o); return o; }
  testo(t) { if (!this.tex.has(t)) this.tex.set(t, Promise.all([texture(`assets/armi/${t}c.webp`, true, this.lato), texture(`assets/armi/${t}n.jpg`, false, this.lato)])); return this.tex.get(t); }
  geo(q) { const g = new THREE.BufferGeometry(); for (const k of ['position', 'aN', 'aUv']) g.setAttribute(k, this.attr[k]); g.setIndex(this.attr.i); g.setDrawRange(q.i[0], q.i[1]); g.boundingSphere = new THREE.Sphere(); return g; }
  prepara(id) { // carica le texture e crea le parti di un'arma; si può chiamare più volte
    if (!this.armi[id]) { const a = (this.armi[id] = { pronta: false, parti: {}, attesa: null }); a.attesa = (async () => { for (const q of this.info[id].parti) { const [c, n] = await this.testo(q.tex); const m = this.mesh(this.geo(q), matArma(c, n, { acceso: q.nome === 'luce' })); a.parti[q.nome] = { m, perno: v3(...q.perno) }; } a.pronta = true; })(); } return this.armi[id].attesa;
  }
  campioni() { return [{ libero: true }, { acceso: true }].map((o) => new THREE.Mesh(this.mV.geometry, matArma(null, null, o))); } // materiali che nascono a gioco iniziato: il caricamento li prepara subito
  async libero(gruppo, parte) { // un pezzo nel mondo (ordigno in volo, testa della torretta): origine nel perno, la matrice la muove chi lo chiede
    const k = gruppo + '/' + parte, q = this.info[gruppo].parti.find((x) => x.nome === parte), [c, n] = await this.testo(q.tex); this.matL ||= {}; const mt = (this.matL[q.tex] ||= matArma(c, n, { libero: true })), g = ((this.geoL ||= {})[k] ||= this.geo(q)); const o = new THREE.Mesh(g, mt); o.frustumCulled = false; o.matrixAutoUpdate = false; o.perno = v3(...q.perno); return o;
  }
  // ------------------------------------------------ richieste del gioco
  scegli(id, subito) { if (id === this.voluta) return; this.voluta = id; this.prepara(id); this.ferma(); if (subito) { this.alto = 0; } }
  get pronta() { return this.alto > 0.93 && !this.az && !this.ric && this.arma === this.voluta; }
  ferma() { if (this.ric) { this.ric = null; } }
  // toglie arma e mani dalla vista: dietro al menu si vede solo la città
  nascondi() { for (const a of Object.values(this.armi)) for (const q of Object.values(a.parti)) q.m.visible = false; this.mani.D.m.visible = this.mani.S.m.visible = this.mV.visible = false; }
  sparo(d, forza = 1) { const [su, lato, dietro] = d.rinculo, m = 1 - this.mira * 0.45; this.mR[0].v += dietro * 26 * m; this.mR[1].v += su * 24 * m * (d.auto ? 0.8 : 1); this.mR[2].v += rf(-1, 1) * (lato + 0.4) * 17 * m; this.mR[3].v += rf(-1, 1) * (lato + 0.4) * 30 * m; this.dito = 1; this.ott = 1; if (d.leva) this.leva = 0; if (d.tipo === 'lancio') this.tamb += Math.PI / 3; if (d.tipo === 'sparo' || d.tipo === 'lancio') { this.vampa = forza; const u = this.mV.material.uniforms.uVa.value; u.y = Math.random() * 6.28; u.z = Math.random(); } }
  ricarica(dur, { vuoto = false, aUno = false } = {}) { this.ric = { t: 0, dur, vuoto, aUno, n: 0, chiudi: false }; }
  fineRicarica() { if (this.ric) { if (this.ric.aUno) this.ric.chiudi = true; else this.ric = null; } } // aUno: l'arma torna in posizione con calma
  fendente(lama, dur, alColpo) { this.prepara(lama); this.az = { tipo: 'lama', id: lama, t: 0, dur, al: alColpo, quando: 0.40, giu: this.arma !== lama, n: this.nLama++ }; this.ferma(); }
  lancia(id, alRilascio, posa = false) { this.az = { tipo: 'lancio', id, t: 0, dur: posa ? 0.55 : 0.60, al: alRilascio, quando: posa ? 0.60 : 0.54, giu: true, posa }; this.ferma(); }
  usa(alFatto, dur = 1.5) { this.az = { tipo: 'kit', id: 'siringa', t: 0, dur, al: alFatto, quando: 0.72, giu: true }; this.ferma(); }
  // ------------------------------------------------ un fotogramma. s: { vel (0 fermo, 1 cammina, 1.7 corre), corre, mira, aTerra, passo (fase), mdx, mdy (giro della visuale in radianti), carica (0–1 colpi nel caricatore), vy }
  passo(dt, cam, s) {
    this.t += dt; const m = this.mot; if (this.arma !== this.voluta || this.az?.giu) { this.alto -= dt / (this.az?.tipo === 'lama' ? 0.10 : 0.20); if (this.alto <= 0) { this.alto = 0; if (this.arma !== this.voluta && this.armi[this.voluta]?.pronta && !this.az?.giu) { this.arma = this.voluta; this.leva = 9; this.bloccato = false; this.ott = 0; } } } else this.alto = Math.min(1, this.alto + dt / 0.30);
    const id = this.arma, d = ARMI[id], lama = d?.tipo === 'mischia', liberaMira = s.mira && !this.ric && !this.az && this.alto > 0.7 && !lama; this.mira = lim(this.mira + dt * (liberaMira ? 5.2 : -6.5) / (d?.peso ? 1.25 : 1), 0, 1); const mi = mor(this.mira); this.corsa += ((s.corre && !this.ric && !this.az && this.mira < 0.05 ? 1 : 0) - this.corsa) * (1 - Math.exp(-dt * 9)); this.velF += (s.vel - this.velF) * (1 - Math.exp(-dt * 8));
    // ritardo rispetto alla visuale, rinculo, atterraggio
    const kg = 1 - 0.72 * mi; tira(this.mS[0], dt, 130, 17, lim(-s.mdx / Math.max(dt, 0.004) * 1.5, -7, 7) * kg); tira(this.mS[1], dt, 130, 17, lim(-s.mdy / Math.max(dt, 0.004) * 1.5, -6, 6) * kg); tira(this.mS[2], dt, 90, 15, lim(s.lato || 0, -1, 1) * 2.4 * kg); tira(this.mR[0], dt, 260, 24); tira(this.mR[1], dt, 210, 21); tira(this.mR[2], dt, 200, 20); tira(this.mR[3], dt, 200, 20); this.accF += ((s.aTerra ? 0 : lim(-s.vy * 0.006, -0.035, 0.03)) - this.accF) * (1 - Math.exp(-dt * 10)); tira(this.mA, dt, 160, 16);
    this.dito = Math.max(0, this.dito - dt * 9); this.ott = Math.max(0, this.ott - dt / Math.max(0.05, Math.min(0.11, (d?.ritmo || 0.1) * 0.75))); if (this.leva < 9) { this.leva += dt; if (this.leva > (d?.ritmo || 1) * 1.05) this.leva = 9; } this.tambV += (this.tamb - this.tambV) * (1 - Math.exp(-dt * 14)); this.vampa = Math.max(0, this.vampa - dt * 19);
    // proiezione dell'arma, più stretta di quella del mondo
    const f = 1 / Math.tan(this.fov * GR / 2), e = uPA.value.elements, near = 0.02, far = 6; e.fill(0); e[0] = f / cam.aspect; e[5] = f; e[10] = (far + near) / (near - far); e[11] = -1; e[14] = 2 * far * near / (near - far); this.k = Math.tan(cam.fov * GR / 2) * f; uTorA.value.copy(U.uTorC.value).multiplyScalar(0.16);
    for (const a of Object.values(this.armi)) for (const q of Object.values(a.parti)) q.m.visible = false; this.mani.D.m.visible = this.mani.S.m.visible = this.mV.visible = false; this.cam = cam; this.nascosta = !!(d?.ottica && this.mira > 0.8);
    if (this.az) this.azione(dt, s); if (!id || !this.armi[id]?.pronta) return; if (this.alto > 0 && !this.nascosta && !(this.az?.tipo === 'lama' && this.az.id === id)) this.imbraccia(dt, s, id, d, mi, lama);
  }
  matrice(o) { // o: [destra, alto, avanti, beccheggio, imbardata, rollio, giro] in metri e gradi, nello spazio della camera
    EU.set(o[3] * GR, o[4] * GR, o[5] * GR, 'YXZ'); Q1.setFromEuler(EU); if (o[6]) Q1.multiply(Q2.setFromAxisAngle(AY, o[6] * GR)); Q1.multiply(QG); return A.compose(P1.set(o[0], o[1], -o[2]), Q1, UNO);
  }
  metti(o, X) { o.matrixWorld.multiplyMatrices(this.cam.matrixWorld, X); o.visible = true; }
  mano(q, x, y, z, quat, posa, posaB = posa, k = 0) { // q: 'D' o 'S'; punto nello spazio dell'arma
    const h = this.mani[q], g = h.m.geometry; if (h.a !== posa) { h.a = posa; g.setAttribute('position', this.pose[posa].P); g.setAttribute('aN', this.pose[posa].N); } if (h.b !== posaB) { h.b = posaB; g.setAttribute('pB', this.pose[posaB].P); g.setAttribute('nB', this.pose[posaB].N); } const u = h.m.material.uniforms, pa = this.pose[posa], pb = this.pose[posaB]; u.uMix.value = k; X2.compose(P2.set(x, y, z), quat, UNO); W.multiplyMatrices(A, X2); this.metti(h.m, W);
    // il gomito sta in basso di lato: da lì si ricava di quanto piega il polso
    const po = u.uPolso.value.lerpVectors(pa.po, pb.po, k), av = u.uAvamb.value.lerpVectors(pa.av, pb.av, k).normalize(); P1.copy(po).applyMatrix4(W); const f = lim((-P1.z - 0.35) / 0.3, 0, 1); if (q === 'D') P3.set(0.26, -0.42, -0.06); else P3.set(-0.25 + 0.10 * f, -0.43, -0.08 - 0.20 * f); P3.sub(P1).normalize().applyQuaternion(Q4.setFromRotationMatrix(W).invert()); Q4.setFromUnitVectors(av, P3); const an = 2 * Math.acos(Math.min(1, Math.abs(Q4.w))); if (an > 1.05) Q4.slerp(Q5.identity(), 1 - 1.05 / an); u.uPiega.value.set(Q4.x, Q4.y, Q4.z, Q4.w);
  }
  parte(id, nome, tx = 0, ty = 0, tz = 0, asse = null, ang = 0) { const q = this.armi[id].parti[nome]; if (!q) return; if (!tx && !ty && !tz && !ang) { this.metti(q.m, A); return; } Q3.identity(); if (asse) Q3.setFromAxisAngle(asse, ang); X2.compose(P2.set(tx + q.perno.x, ty + q.perno.y, tz + q.perno.z), Q3, UNO); X2.multiply(X1.makeTranslation(-q.perno.x, -q.perno.y, -q.perno.z)); this.metti(q.m, W.multiplyMatrices(A, X2)); }
  imbraccia(dt, s, id, d, mi, lama) {
    const I = this.info[id], o = this.out, t = this.t, sta = 1 - mi, vf = this.velF, giu = 1 - mor(this.alto), ps = s.passo, ferma = 1 - Math.min(1, vf); o.fill(0);
    if (lama) { for (let i = 0; i < 7; i++) o[i] = L_RIPOSO[i]; } else { const [mx, my, mz] = I.mira, [mD] = d.mirino; o[0] = d.pos[0] * sta - mz * mi; o[1] = d.pos[1] * sta - my * mi; o[2] = d.pos[2] * sta + (mD - mx) * mi; o[4] = 1.6 * sta; }
    if (!d.ottica || mi < 1) { // respiro e passo
      const b = 0.25 + 0.75 * sta, r = 1 - this.corsa; o[0] += (Math.sin(t * 0.9) * 0.0012 * ferma + Math.sin(ps) * 0.0085 * vf * r + Math.sin(ps) * 0.024 * this.corsa) * b * (mi > 0.5 ? 0.28 : 1); o[1] += (Math.sin(t * 1.7) * 0.0016 * ferma - Math.abs(Math.cos(ps)) * 0.0085 * vf * r - Math.abs(Math.cos(ps)) * 0.020 * this.corsa) * b * (mi > 0.5 ? 0.28 : 1); o[3] += (Math.sin(t * 1.7 + 0.6) * 0.25 * ferma + Math.sin(ps * 2) * 0.55 * vf * r) * b; o[5] += Math.sin(ps) * (0.9 * vf + 2.5 * this.corsa) * b; }
    const c = this.corsa; if (lama) { o[1] -= 0.05 * c; o[3] += 12 * c; } else { o[0] -= 0.035 * c; o[1] -= 0.035 * c; o[2] -= 0.045 * c; o[3] -= 13 * c; o[4] += (id === 'pistola' ? 18 : 34) * c; o[5] += 9 * c; if (id === 'pistola') o[3] += 34 * c; }
    o[4] += this.mS[0].x; o[3] += this.mS[1].x; o[5] -= this.mS[2].x + this.mS[0].x * 0.6; o[0] += this.mS[0].x * 0.0012; o[1] -= this.mS[1].x * 0.0012 + this.mA.x + this.accF; o[2] -= this.mR[0].x; o[3] += this.mR[1].x; o[4] += this.mR[2].x; o[5] += this.mR[3].x; if (s.giu) o[1] -= 0.006 * sta;
    if (giu > 0) { o[1] -= giu * 0.30; o[2] -= giu * 0.05; o[3] -= giu * (lama ? 30 : 42); o[5] += giu * 14; }
    // ricarica
    const S = I.S || [0, 0, 0], sP = id === 'pistola', poS = sP ? 'pistolaS' : id === 'pompa' ? 'sostienePS' : 'sostieneS'; let hS = [S[0], S[1], S[2], 0], cx = 0, cy = 0, cz = 0, visC = true, luce = 1; const ric = this.ric; let ot = this.ott * (CORSA_OTT[id] || 0);
    if (this.bloccato && CORSA_OTT[id]) ot = CORSA_OTT[id];
    if (ric) {
      ric.t += dt; const R = RIC[id], v = this.tmp || (this.tmp = [0, 0, 0, 0, 0, 0]), g = R.prendi, a = R.via; if (ric.aUno) { // una cartuccia alla volta: la mano fa avanti e indietro
        ric.in = lim((ric.in || 0) + dt / (ric.chiudi ? -0.26 : 0.24), 0, 1); const k = mor(ric.in); chiavi(0.5, R.arma, v); for (let i = 0; i < 6; i++) o[i] += v[i] * k; const u = (ric.t / ric.dur) % 1; const h = chiavi(u, [[0, ...g, 1], [0.12, g[0] + 0.02, g[1] + 0.01, g[2], 1], [0.5, ...a, 1], [0.88, g[0] - 0.02, g[1] - 0.03, g[2], 1], [1, ...g, 1]], [0, 0, 0, 0]); for (let i = 0; i < 4; i++) hS[i] += (h[i] - hS[i]) * k; o[1] += Math.exp(-Math.pow((u - 0.02) * 16, 2)) * 0.006 * k; if (ric.chiudi && ric.in <= 0) this.ric = null; }
      else { const u = lim(ric.t / ric.dur, 0, 1); chiavi(u, R.arma, v); for (let i = 0; i < 6; i++) o[i] += v[i]; const K = [[0, ...S, 0], [0.13, ...g, 1], [0.18, ...g, 1], [0.33, ...a, 1], [0.44, ...a, 1], [0.58, g[0], g[1] - 0.02, g[2], 1], [0.62, ...g, 1], [0.70, ...g, 1], [0.86, ...S, 0], [1, ...S, 0]]; hS = chiavi(u, K, [0, 0, 0, 0]); if (u > 0.155 && u < 0.62) { cx = hS[0] - g[0]; cy = hS[1] - g[1]; cz = hS[2] - g[2]; visC = !(u > 0.36 && u < 0.40); }
        if (CORSA_OTT[id]) { const b = u < 0.76 ? 0 : u < 0.80 ? (u - 0.76) / 0.04 : u < 0.83 ? 1 - (u - 0.80) / 0.03 : 0; ot = Math.max(this.bloccato && u < 0.80 ? CORSA_OTT[id] : 0, b * CORSA_OTT[id]); if (u > 0.83) this.bloccato = false; } if (id === 'granate') { const w = Math.floor(lim((u - 0.2) / 0.5, 0, 1) * 6); if (w > ric.n) { ric.n = w; this.tamb += Math.PI / 3; } } luce = u > 0.2 && u < 0.62 ? 0.02 : u < 0.8 ? 0.6 : 1; if (u >= 1) this.ric = null; }
    }
    this.matrice(o);
    // parti mobili
    const pr = this.armi[id].parti, X = P2; let hD = null, lev = 0, gir = 0; if (this.leva < 9 && d.leva) { const u = this.leva / d.ritmo; if (d.leva === 'pompa') { lev = u < 0.24 ? 0 : u < 0.46 ? mor((u - 0.24) / 0.22) : 1 - mor((u - 0.46) / 0.24); } else { gir = mor((u - 0.20) / 0.10) * (1 - mor((u - 0.62) / 0.10)); lev = mor((u - 0.31) / 0.12) * (1 - mor((u - 0.48) / 0.13)); hD = Math.min(mor((u - 0.08) / 0.12), 1 - mor((u - 0.74) / 0.14)); } }
    if (ric && id === 'precisione') { const u = ric.t / ric.dur; gir = mor((u - 0.04) / 0.06) * (1 - mor((u - 0.80) / 0.06)); lev = mor((u - 0.10) / 0.07) * (1 - mor((u - 0.70) / 0.09)); }
    for (const nome of Object.keys(pr)) { if (nome === 'corpo' || nome === 'mirino' || nome === 'fascia' || nome === 'manico' || nome === 'cane') this.parte(id, nome); else if (nome === 'otturatore') { if (id === 'precisione') this.parte(id, nome, -0.075 * lev, 0, 0, AX, -1.05 * gir); else this.parte(id, nome, -ot); } else if (nome === 'grilletto') this.parte(id, nome, 0, 0, 0, AZ, -0.28 * Math.min(1, this.dito * 1.6)); else if (nome === 'caricatore') { if (visC) this.parte(id, nome, cx, cy, cz); } else if (nome === 'pompa') this.parte(id, nome, -0.088 * lev); else if (nome === 'tamburo') this.parte(id, nome, 0, 0, 0, AX, this.tambV); else if (nome === 'ago') this.parte(id, nome, 0, 0, 0, AX, 0.95 - 1.9 * lim(this.carica01, 0, 1)); else if (nome === 'luce') { this.parte(id, nome); pr.luce.m.material.uniforms.uAcc.value = luce * (0.25 + 0.75 * this.carica01) * (0.86 + 0.14 * Math.sin(t * 23)) + this.ott * 3; } }
    // mani
    const D = I.D, inc = Q3.clone().setFromAxisAngle(AZ, -D[3] * GR); if (lama) this.mano('D', D[0], D[1], D[2], inc, 'pugno'); else {
      if (hD) { const k = hD; this.mano('D', D[0] + (0.095 - 0.075 * lev - D[0]) * k, D[1] + (0.03 + 0.03 * gir - D[1]) * k, D[2] + (0.055 - 0.01 * gir - D[2]) * k, inc.slerp(Q2.setFromEuler(new THREE.Euler(0.5, 0.5, -0.9)), k * 0.8), 'impugnaP'); } else this.mano('D', D[0], D[1], D[2], inc, sP ? 'impugnaP' : 'impugna');
      const v = hS[3]; if (sP) this.mano('S', hS[0], hS[1], hS[2], inc.slerp(Q_VERT, v), poS, 'sostieneS', v); else this.mano('S', hS[0] - (id === 'pompa' ? 0.088 * lev : 0), hS[1], hS[2], Q2.copy(Q_SOST).slerp(Q_VERT, v), poS); }
    if (this.sangue[id]) pr.corpo.m.material.uniforms.uMacchia.value = this.sangue[id];
    // bocca ed espulsione nel mondo; vampata
    if (I.bocca) { this.punto(I.bocca, this.bocca); if (this.vampa > 0) { const u = this.mV.material.uniforms; P1.set(I.bocca[0] + 0.02, I.bocca[1], I.bocca[2]).applyMatrix4(A); u.uVp.value.set(P1.x, P1.y, P1.z, (id === 'pompa' || id === 'precisione' ? 0.20 : id === 'pistola' ? 0.115 : 0.135) * (0.8 + 0.4 * u.uVa.value.z)); u.uVa.value.x = this.vampa * 5; this.mV.visible = true; } } if (I.espelle) this.punto(I.espelle, this.espelle);
  }
  punto(p, out) { out.set(p[0], p[1], p[2]).applyMatrix4(A); out.x *= this.k; out.y *= this.k; return out.applyMatrix4(this.cam.matrixWorld); } // dallo schermo dell'arma al punto del mondo che si vede nello stesso posto
  azione(dt, s) {
    const a = this.az; if (a.giu && this.alto > 0) return; a.t += dt; const u = Math.min(1, a.t / a.dur); if (!a.fatto && u >= a.quando) { a.fatto = true; a.al?.(); } if (u >= 1) { this.az = null; }
    if (a.tipo === 'lama') { if (!this.armi[a.id]?.pronta) return; const F = a.id === 'piede' ? MAZZATE : FENDENTI; chiavi(u, F[a.n % F.length], this.out); if (a.giu) { const fuori = Math.max(1 - mor(u / 0.16), mor((u - 0.72) / 0.28)); this.out[1] -= fuori * 0.34; } this.matrice(this.out); this.parte(a.id, 'corpo'); this.mano('D', 0, 0, 0, Q3.identity(), 'pugno'); if (this.sangue[a.id]) this.armi[a.id].parti.corpo.m.material.uniforms.uMacchia.value = this.sangue[a.id]; return; }
    if (!this.armi.ordigni?.pronta) return; const kit = a.tipo === 'kit', K = kit ? M_KIT : a.posa ? M_POSA : M_LANCIO; this.out[6] = 0; chiavi(u, K, this.out); this.matrice(this.out); const q = this.armi.ordigni.parti[a.id]; if (q && (kit || !a.fatto)) { X2.makeTranslation(-q.perno.x + (kit ? 0.02 : 0), -q.perno.y + (kit ? -0.05 : a.id === 'molotov' ? -0.09 : -0.045), -q.perno.z); this.metti(q.m, W.multiplyMatrices(A, X2)); } this.mano('D', 0, 0, 0, Q3.identity(), 'bomba');
  }
  atterra(v) { this.mA.v += Math.min(1, v / 10) * 0.55; }
}
const AX = v3(1, 0, 0), AZ = v3(0, 0, 1);
