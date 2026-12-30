// Effetti: particelle (fumo, sangue, scintille, fiamme, bossoli), macchie sulle superfici, fulmini, luci di lampi ed esplosioni.
import * as THREE from 'three';
import { COMUNE, VERT_BASE, grezzo, U, MAXL, vicinanza } from './materiali.js';
export const ROT = 'vec3 rot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }\n';
const rf = (a, b) => a + Math.random() * (b - a), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3();
export function quadro(n) { // quadrato a istanze: position da -1 a 1
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new THREE.Sphere(); g.instanceCount = n; return g;
}
export const BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
// luce che arriva su una particella, senza direzione; quanto è coperta dalla nebbia
export const LUCE_P = /* glsl */ `
vec3 luceP(vec3 P){ vec4 v = volume(P, vec3(0.)); vec3 c = (uCielo*.62 + uTerra*.38)*v.r + v.gba + uMin; if (v.r > .02) c += uSoleC*.30*ombra(P, vec3(0.));
  if (uTorC.r > 0.) { vec3 L = P - uTorP; float d = length(L); c += uTorC*.22*ss(.80, .97, dot(L/d, uTorD))/(1. + d*d*.035); }
  for (int i = 0; i < uNL; i++) { vec3 L = uLP[i].xyz - P; float d2 = dot(L, L), r = uLP[i].w; if (d2 < r*r) c += uLC[i]*.28*q2(1. - q2(d2/(r*r)))/(d2 + .5); } return c; }
float velo(vec3 P){ return 1. - (nebbia(vec3(1.), P).r - nebbia(vec3(0.), P).r); }
`;
function matParticelle() {
  return grezzo({
    ...BLEND, side: THREE.DoubleSide,
    vertexShader: VERT_BASE + COMUNE + LUCE_P + /* glsl */ `in vec3 position; in vec4 iA, iB, iC, iD; out vec2 vU; flat out vec4 vC, vD; flat out vec3 vL, vG; flat out float vF;
void main(){
  vec3 P = iA.xyz; vec4 m = viewMatrix*vec4(P, 1.); vec2 c = position.xy; vU = c; vC = iC; vD = iD; int t = int(iD.x + .5);
  if (t == 1 || t == 2 || t == 8) { vec3 w = mat3(viewMatrix)*iB.xyz, s = cross(w, m.xyz); float l = length(s); s = l > 1e-5 ? s/l : vec3(1., 0., 0.); m.xyz += w*(c.x*(t == 8 ? .53 : .5) - .5) + s*c.y*iA.w*(t == 8 ? clamp(-m.z*.22, .12, 1.) : 1.); }
  else { float a = iB.w, co = cos(a), si = sin(a); m.xy += mat2(co, si, -si, co)*c*iA.w*(t == 5 ? vec2(1., .42) : vec2(1.)); if (t == 0 || t == 3) vC.a *= ss(.12, .75 + iA.w*.5, -m.z); }
  vL = iD.z > .5 ? luceP(P) : vec3(1.); vF = velo(P); vG = colNeb(normalize(P - cameraPosition)); gl_Position = projectionMatrix*m;
}`,
    fragmentShader: COMUNE + /* glsl */ `in vec2 vU; flat in vec4 vC, vD; flat in vec3 vL, vG; flat in float vF; out vec4 o; uniform float uEsp;
void main(){
  int t = int(vD.x + .5); float r = length(vU), a = vC.a, e = vD.w, se = vD.y, piu = 0., K = 1./pow(max(uEsp, .3), .8); vec3 c = vC.rgb*vL;
  if (t == 0) { // fumo, polvere, nebbiolina di sangue
    if (r > 1.) discard; float n = texture(tRum, vU*.10 + vec2(se*7., se*3. + e*.02)).r*.6 + texture(tRum, vU*.31 - vec2(se*5., e*.05)).g*.4, d = 1. - r + (n - .5)*.95; a *= ss(.04, .8, d); c *= .72 + .5*n + .22*vU.y; }
  else if (t == 1) { float q = 1. - q2(vU.x)*(.55 + .45*vU.x) - q2(vU.y); a *= ss(.0, .25, q); c *= .8 + .6*max(0., vU.y); }
  else if (t == 2) { float q = max(0., 1. - q2(vU.y)); a *= q*q*ss(-1., .7, vU.x)*ss(1., .92, vU.x); c = vC.rgb*K + vec3(1.)*K*pow(q, 8.)*dot(vC.rgb, vec3(.35)); piu = 1.; }
  else if (t == 8) { float q = max(0., 1. - q2(vU.y)); a *= q*q; c = vC.rgb*K + vec3(1.)*K*pow(q, 8.)*dot(vC.rgb, vec3(.35)); piu = 1.; } // tratto di fulmine: intero da un capo all'altro
  else if (t == 3) { // fiamma
    if (r > 1.) discard; float n = texture(tRum, vU*vec2(.17, .11) + vec2(se*9., se*4. - e*.24)).r*.6 + texture(tRum, vU*.36 + vec2(se*3., -e*.5)).g*.4, d = 1. - r + (n - .5)*1.15 - e*.62; a *= ss(.02, .40, d); float k = clamp(d*1.15 + .22 - e*.5, 0., 1.);
    c = mix(vec3(.42, .030, .003), vec3(1., .30, .045), ss(.04, .42, k)); c = mix(c, vec3(1., .74, .34), ss(.42, .95, k)); c *= vC.rgb*K; piu = mix(.85, .25, ss(.3, 1., e)); }
  else if (t == 4) { float n = texture(tRum, vU*.2 + se).g; float d = ss(.62 + .2*n, .9, r)*ss(1., .93, r); a *= d; } // anello di polvere
  else if (t == 5) { // bossolo e schegge
    vec2 q = abs(vU); if (q.x > .96 || q.y > .9) discard; a = 1.; c *= .45 + 1.1*pow(max(0., 1. - abs(vU.y - .25)), 3.); }
  else if (t == 6) { float w = has(vec2(floor(atan(vU.y, vU.x)*1.3 + se*9.), se)); if (r > .55 + .45*w) discard; c *= .65 + .5*w; a = min(1., a*3.); } // frammenti di muro e legno
  else { float an = atan(vU.y, vU.x), q = pow(abs(cos(an*2.5 + se*6.)), 5.)*.65 + .35; a *= ss(q, q*.15, r); c = vC.rgb*K; piu = 1.; } // vampata
  if (a < .004) discard; c = piu > 0. ? mix(mix(c, vG, vF), c*(1. - vF), piu) : mix(c, vG, vF); o = vec4(c*a, a*(1. - piu));
}`,
  });
}

// ---------------------------------------------------------------- macchie: sangue, fori, bruciature, olio
export const MAC = { POZZA: 0, SCHIZZO: 1, FORO: 2, FOROM: 3, BRUCIO: 4, OLIO: 5, SPORCO: 6, FOROL: 7, STRISCIO: 8, ACIDO: 9 };
function matMacchie() {
  return grezzo({
    ...BLEND, side: THREE.DoubleSide,
    vertexShader: VERT_BASE + ROT + /* glsl */ `in vec3 position; in vec4 iA, iB, iC; out vec3 vP; out vec2 vU; flat out vec3 vN, vT; flat out vec4 vX;
void main(){ vec3 p = vec3(position.x*iC.w, 0., position.y)*iA.w; vP = rot(iB, p) + iA.xyz; vN = rot(iB, vec3(0., 1., 0.)); vT = rot(iB, vec3(1., 0., 0.)); vU = position.xy; vX = iC; vec4 m = viewMatrix*vec4(vP + vN*.006, 1.); m.xyz *= .9975; gl_Position = projectionMatrix*m; }`,
    fragmentShader: COMUNE + /* glsl */ `in vec3 vP; in vec2 vU; flat in vec3 vN, vT; flat in vec4 vX; out vec4 o;
float gocce(vec2 p, float n, float s, float m){ vec2 g = floor(p*n), f = fract(p*n) - .5; float h = has(g + s*91.); vec2 q = vec2(has(g + s*17.), has(g + s*53.)) - .5; float r = length((g + .5)/n), k = (.08 + .42*h*h)*ss(1., .25, r)*step(m, h); return ss(k, k*.7, length(f - q*(1. - k*2.))); }
void main(){
  int t = int(vX.x + .5); bool rosso = t == 0 || t == 1 || t == 8; if (rosso && uSangue < .5) discard; float r = length(vU), s = vX.y, secco = vX.z < 0. ? 1. : 0., eta = secco > .5 ? 99. : mod(uT - vX.z + 3600., 3600.), a = 0., ru = .9, me = 0.; vec3 al = vec3(.02); vec2 inc = vec2(0.);
  vec4 n = texture(tRum, vU*.085 + s*vec2(7., 3.)), n2 = texture(tRum, vU*.29 + s*5.);
  if (t == 0) { float k = .30 + .55*(1. - exp(-eta*.55)), d = r + (n.r - .5)*.42 + (n2.g - .5)*.10; a = ss(k, k - .05, d); float bo = ss(k - .16, k, d); al = mix(vec3(.036, .0016, .0014), vec3(.064, .0042, .003), n2.r); al = mix(al, vec3(.024, .0065, .004), max(secco*.8, bo*.35)); ru = mix(.10, .62, max(secco, bo*.4)); a *= mix(1., .82 + .18*n2.r, secco); inc = (vec2(n2.r, n2.g) - .5)*.25; }
  else if (t == 1) { float d = r + (n.r - .5)*.9; a = max(ss(.30, .22, d), max(gocce(vU, 5., s, .45), max(gocce(vU + .3, 9., s + 3., .5), gocce(vU - .1, 17., s + 7., .6)))); al = mix(vec3(.056, .0026, .002), vec3(.030, .009, .0055), secco*.8); ru = mix(.22, .7, secco); }
  else if (t == 2) { float d = r + (n2.r - .5)*.35; a = ss(.72, .5, d); float c = ss(.30, .16, d), an = atan(vU.y, vU.x); float cr = ss(.10, .0, abs(fract(an*.95 + s*7. + n.r*.6) - .5))*ss(1., .3, r); al = mix(vec3(.34, .32, .29)*(.6 + .7*n2.g), vec3(.012), max(c, cr*.7)); a = max(a, cr*.55*step(r, .95)); inc = vU/max(r, .05)*ss(.12, .35, d)*ss(.75, .45, d)*.9; }
  else if (t == 3) { float d = r + (n2.r - .5)*.12; a = ss(.55, .47, d); float c = ss(.27, .22, d); al = mix(vec3(.42, .41, .39), vec3(.004), c); me = 1. - c; ru = .38; inc = -vU/max(r, .05)*ss(.22, .30, d)*.8; float al2 = ss(.95, .4, d)*.4*(1. - a); if (al2 > a) { al = vec3(.03); me = 0.; } a = max(a, al2); }
  else if (t == 7) { vec2 p = vec2(vU.x*.55, vU.y*1.7); float d = length(p) + (n2.r - .5)*.4; a = ss(.62, .40, d); al = mix(vec3(.34, .22, .12)*(.6 + .8*n2.g), vec3(.010, .007, .005), ss(.30, .12, d)); inc = vU*.5; }
  else if (t == 4) { float an = atan(vU.y, vU.x), ra = texture(tRum, vec2(an*.42 + s, r*.06)).r; float d = r + (n.r - .5)*.38 + (ra - .5)*.45; a = ss(1., .18, d)*.93; al = mix(vec3(.010, .009, .008), vec3(.055, .050, .046), ss(.55, .9, n2.g)*.6 + ss(.4, .9, d)*.3); ru = .97; }
  else if (t == 5) { float d = r + (n.r - .5)*.55 + (n2.g - .5)*.08; a = ss(.80, .70, d)*.86; al = vec3(.010, .0095, .009); ru = .07 + .1*n2.r; inc = (vec2(n2.g, n2.r) - .5)*.08; }
  else if (t == 8) { float d = abs(vU.y) + (texture(tRum, vec2(vU.x*.06 + s, vU.y*.55)).r - .5)*1.25; a = ss(.55, .25, d)*ss(1., .55, abs(vU.x))*(.65 + .35*n2.r); al = mix(vec3(.07, .004, .003), vec3(.034, .010, .006), secco); ru = mix(.3, .75, secco); }
  else if (t == 9) { float d = r + (n.r - .5)*.5; a = ss(.85, .7, d)*.9; al = mix(vec3(.10, .13, .02), vec3(.025, .03, .012), ss(.2, .8, d)); ru = .12; inc = (vec2(n2.g, n2.r) - .5)*.4; }
  else { float d = r + (n.r - .5)*.8; a = ss(.95, .25, d)*.55; al = vec3(.13, .11, .085)*(.6 + .8*n2.g); }
  if (a < .01) discard; vec3 V = normalize(cameraPosition - vP), Ng = normalize(vN), T = normalize(vT), B = cross(Ng, T); if (dot(V, Ng) < 0.) Ng = -Ng; vec3 N = normalize(Ng + T*inc.x + B*inc.y);
  vec3 c = nebbia(illumina(vP, Ng, N, V, al, ru, me, 1., volume(vP, Ng)), vP); o = vec4(c*a, a);
}`,
  });
}
export class Macchie {
  constructor(max) { this.max = max; this.n = 0; this.i = 0; this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(max * 12), 12, 1); this.buf.setUsage(THREE.DynamicDrawUsage); const g = quadro(0); for (const [k, o] of [['iA', 0], ['iB', 4], ['iC', 8]]) g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, 4, o)); Macchie.mat ||= matMacchie(); this.mesh = new THREE.Mesh(g, Macchie.mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 10; }
  metti(tipo, x, y, z, nx, ny, nz, dim, { rot = Math.random() * 6.283, asp = 1, secca = false } = {}) {
    const k = this.i * 12, a = this.buf.array; this.i = (this.i + 1) % this.max; this.n = Math.min(this.max, this.n + 1); Q.setFromUnitVectors(Y, V.set(nx, ny, nz)); Q.multiply(Q2.setFromAxisAngle(Y, rot)); a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = dim; a[k + 4] = Q.x; a[k + 5] = Q.y; a[k + 6] = Q.z; a[k + 7] = Q.w; a[k + 8] = tipo; a[k + 9] = Math.random(); a[k + 10] = secca ? -1 : U.uT.value; a[k + 11] = asp; this.buf.addUpdateRange(k, 12); this.buf.needsUpdate = true; this.mesh.geometry.instanceCount = this.n; return k;
  }
  dopo() { this.buf.clearUpdateRanges(); }
  pulisci() { this.n = this.i = 0; this.mesh.geometry.instanceCount = 0; }
}

// ---------------------------------------------------------------- tutto insieme
const CAMPI = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'd', 'dv', 'ro', 'rv', 'r', 'g', 'b', 'a', 'eta', 'vita', 'tipo', 'seme', 'gr', 'at', 'terra', 'lu', 'sx', 'sy', 'sz', 'sc'];
export class Effetti {
  constructor(scena, F, opz = {}) {
    this.F = F; this.max = opz.particelle || 1500; this.n = 0; for (const c of CAMPI) this[c] = new Float32Array(this.max); this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(this.max * 16), 16, 1); this.buf.setUsage(THREE.DynamicDrawUsage);
    const g = quadro(0); for (const [k, o] of [['iA', 0], ['iB', 4], ['iC', 8], ['iD', 12]]) g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.buf, 4, o)); this.mesh = new THREE.Mesh(g, matParticelle()); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 60; scena.add(this.mesh);
    this.mac = new Macchie(opz.macchie || 420); scena.add(this.mac.mesh); this.luci = []; this.cand = []; this.coda = []; this.scossa = 0; this.lampo = 0; this.vento = [0.35, 0.18]; this.cx = 0; this.cy = 0; this.cz = 0; this.lente = 1;
  }
  // una particella: tipo 0 fumo, 1 goccia, 2 scia luminosa, 3 fiamma, 4 anello, 5 bossolo, 6 frammento, 7 vampata, 8 tratto di fulmine
  una(tipo, x, y, z, vx, vy, vz, d, vita, c, a = 1, o) {
    let i = this.n; if (i >= this.max) { i = Math.floor(Math.random() * this.max); } else this.n++; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.d[i] = d; this.vita[i] = vita; this.r[i] = c[0]; this.g[i] = c[1]; this.b[i] = c[2]; this.a[i] = a; this.eta[i] = 0; this.tipo[i] = tipo; this.seme[i] = Math.random();
    this.dv[i] = o?.dv || 0; this.ro[i] = o?.ro ?? Math.random() * 6.283; this.rv[i] = o?.rv || 0; this.gr[i] = o?.gr || 0; this.at[i] = o?.at || 0; this.terra[i] = o?.terra ?? -99; this.lu[i] = o?.lu ?? (tipo === 2 || tipo === 3 || tipo === 7 || tipo === 8 ? 0 : 1); this.sc[i] = o?.sc || 0; this.sx[i] = o?.sx || 0; this.sy[i] = o?.sy || 0; this.sz[i] = o?.sz || 0; return i;
  }
  vicino(x, y, z, d) { d /= this.lente; const a = x - this.cx, b = y - this.cy, c = z - this.cz; return a * a + b * b + c * c < d * d; }
  luce(x, y, z, r, c, forza, vita = 0.08) { if (this.luci.length > 40) this.luci.shift(); this.luci.push({ x, y, z, r, c, f: forza, vita, t: 0 }); }
  una_luce(x, y, z, r, a, b, c) { this.cand.push(x, y, z, r, a, b, c); } // solo per questo fotogramma
  fra(t, f) { this.coda.push({ t, f }); }

  fumo(x, y, z, n, o = {}) { const c = o.c || [0.10, 0.095, 0.09]; for (let i = 0; i < n; i++) { const an = rf(0, 6.283), v = (o.v ?? 0.6) * rf(0.3, 1); this.una(0, x + rf(-1, 1) * (o.s || 0.1), y + rf(-1, 1) * (o.s || 0.1), z + rf(-1, 1) * (o.s || 0.1), Math.cos(an) * v + (o.dx || 0), (o.su ?? 0.7) * rf(0.5, 1.4) + (o.dy || 0), Math.sin(an) * v + (o.dz || 0), (o.d || 0.25) * rf(0.7, 1.3), (o.t || 1.6) * rf(0.7, 1.3), c, (o.a || 0.4) * rf(0.7, 1), { dv: o.dv ?? 0.5, at: o.at ?? 1.2, rv: rf(-0.5, 0.5), gr: o.gr || 0 }); } }
  scintille(x, y, z, nx, ny, nz, n, v = 5, c = [1, 0.62, 0.22]) { for (let i = 0; i < n; i++) { const k = v * rf(0.3, 1.2); this.una(2, x, y, z, (nx + rf(-0.8, 0.8)) * k, (ny + rf(-0.6, 0.9)) * k, (nz + rf(-0.8, 0.8)) * k, rf(0.004, 0.009), rf(0.12, 0.5), c, 1, { gr: 9.8, at: 0.6, sc: 0.028 }); } }
  frammenti(x, y, z, nx, ny, nz, n, c, v = 3, d = 0.018) { const t = this.F.appoggio(x + nx * 0.3, z + nz * 0.3, y + 0.05, 0.02).y; for (let i = 0; i < n; i++) { const k = v * rf(0.3, 1.1); this.una(6, x, y, z, (nx + rf(-0.7, 0.7)) * k, (ny + rf(-0.2, 1)) * k, (nz + rf(-0.7, 0.7)) * k, d * rf(0.4, 1.4), rf(0.7, 1.8), c, 1, { gr: 9.8, rv: rf(-14, 14), terra: t }); } }

  // proiettile su una superficie
  impatto(x, y, z, nx, ny, nz, che, forza = 1) {
    const v = this.vicino(x, y, z, 45), met = che === 'metallo', leg = che === 'legno', mol = che === 'stoffa' || che === 'moquette' || che === 'terra';
    if (this.vicino(x, y, z, 70)) this.mac.metti(met ? MAC.FOROM : leg ? MAC.FOROL : MAC.FORO, x, y, z, nx, ny, nz, (met ? 0.035 : leg ? 0.05 : 0.065) * rf(0.8, 1.3) * (0.7 + 0.3 * forza)); if (!v) return;
    if (met) { this.scintille(x, y, z, nx, ny, nz, 5 + Math.random() * 5 * forza, 5); if (Math.random() < 0.3) this.luce(x + nx * 0.1, y + ny * 0.1, z + nz * 0.1, 2.5, [1, 0.6, 0.25], 0.6, 0.05); this.fumo(x, y, z, 1, { d: 0.05, a: 0.25, t: 0.6, dx: nx, dy: ny, dz: nz, su: 0.2 }); }
    else { const c = leg ? [0.24, 0.15, 0.08] : mol ? [0.13, 0.105, 0.08] : [0.38, 0.36, 0.33]; this.fumo(x + nx * 0.04, y + ny * 0.04, z + nz * 0.04, 3, { c, d: 0.07, dv: 0.75, a: 0.55, t: 0.75, v: 0.5, dx: nx * 1.7, dy: ny * 1.7, dz: nz * 1.7, su: 0.25, at: 3.4 }); this.frammenti(x + nx * 0.02, y + ny * 0.02, z + nz * 0.02, nx, ny, nz, 4 + Math.random() * 4 * forza, c, 2.6); }
  }
  sangue(x, y, z, dx, dy, dz, q = 1, terra = true) { // q: quanto
    if (U.uSangue.value < 0.5) { if (this.vicino(x, y, z, 30)) this.fumo(x, y, z, 2, { c: [0.16, 0.14, 0.12], d: 0.08, a: 0.4, t: 0.5 }); return; } const v = this.vicino(x, y, z, 38), c = [0.115, 0.005, 0.004];
    if (v) { this.fumo(x, y, z, 2 + q * 2, { c: [0.13, 0.009, 0.007], d: 0.06 + 0.04 * q, dv: 0.9, a: 0.55, t: 0.42, v: 0.5, dx: dx * 2.2, dy: dy * 2.2 + 0.2, dz: dz * 2.2, su: 0.1, at: 3 }); for (let i = 0; i < 5 + q * 8; i++) { const k = rf(1, 5.2); this.una(1, x, y, z, dx * k + rf(-1.3, 1.3), dy * k + rf(-0.4, 1.9), dz * k + rf(-1.3, 1.3), rf(0.005, 0.014) * (1 + q * 0.2), rf(0.35, 0.8), c, 1, { gr: 9.8, at: 0.4, sc: 0.022 }); } }
    if (!terra || !this.vicino(x, y, z, 45)) return; const F = this.F; // schizzi sulle superfici dietro e a terra
    for (let i = 0; i < (q > 1.4 ? 3 : Math.random() < 0.65 ? 1 : 0); i++) { let a = dx + rf(-0.55, 0.55), b = dy + rf(-0.9, 0.15), d = dz + rf(-0.55, 0.55); const l = Math.hypot(a, b, d) || 1; a /= l; b /= l; d /= l; const h = F.raggio(x, y, z, a, b, d, 3.4); if (h && h.preso) { const X = x + a * h.t, Yy = y + b * h.t, Z = z + d * h.t, nx = h.nx, ny = h.ny, nz = h.nz, t = h.t; this.fra(t * 0.09, () => this.mac.metti(MAC.SCHIZZO, X, Yy, Z, nx, ny, nz, rf(0.16, 0.34) * (0.8 + q * 0.3))); } }
  }
  pozza(x, y, z, d = 0.8) { // si restringe vicino ai bordi, per non restare sospesa sulle scale
    const F = this.F, y0 = F.appoggio(x, z, y + 0.35, 0.05).y; if (y0 < -20) return; for (let i = 0; i < 6; i++) { const a = i * 1.047; while (d > 0.2 && Math.abs(F.appoggio(x + Math.cos(a) * d * 0.8, z + Math.sin(a) * d * 0.8, y0 + 0.4, 0.02).y - y0) > 0.05) d *= 0.72; } this.mac.metti(MAC.POZZA, x, y0, z, 0, 1, 0, d);
  }
  tracciante(x0, y0, z0, x1, y1, z1, c = [1, 0.72, 0.36], l = 3.2, d = 0.008) { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, D = Math.hypot(dx, dy, dz); if (D < 3) return; const v = 210, k = Math.min(l, D * 0.5); this.una(2, x0 + dx / D * k, y0 + dy / D * k, z0 + dz / D * k, dx / D * v, dy / D * v, dz / D * v, d, (D - k) / v, c, 0.75, { sx: dx / D * k, sy: dy / D * k, sz: dz / D * k }); }
  bossolo(x, y, z, vx, vy, vz, d = 0.011, c = [0.50, 0.34, 0.12]) { this.una(5, x, y, z, vx, vy, vz, d, 1.7, c, 1, { gr: 9.8, rv: rf(-24, 24), terra: this.F.appoggio(x, z, y, 0.02).y + 0.01 }); }
  fiamma(x, y, z, d = 0.25, o = {}) { this.una(3, x, y, z, o.vx || rf(-0.2, 0.2), o.vy ?? rf(0.9, 1.9), o.vz || rf(-0.2, 0.2), d * rf(0.7, 1.2), (o.t || 0.55) * rf(0.7, 1.25), o.c || [2.7, 2.7, 2.7], o.a || 0.85, { dv: o.dv ?? 0.1, at: o.at ?? 0.6, rv: rf(-1.6, 1.6) }); }
  fulmine(p, forza = 1) { // p: elenco di punti [x,y,z]; ogni tratto si spezza a caso
    let t = 0.1; const tratto = (A, B, liv, d) => { // spezza il tratto a metà più volte, spostando ogni volta il punto di mezzo
      const D = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]); if (liv <= 0 || D < 0.16) { this.una(8, B[0], B[1], B[2], 0, 0, 0, d, t, [2.6, 4.6, 9], 1, { sx: B[0] - A[0], sy: B[1] - A[1], sz: B[2] - A[2] }); return; }
      const j = D * 0.14, m = [(A[0] + B[0]) / 2 + rf(-j, j), (A[1] + B[1]) / 2 + rf(-j, j), (A[2] + B[2]) / 2 + rf(-j, j)]; tratto(A, m, liv - 1, d); tratto(m, B, liv - 1, d); if (liv > 1 && Math.random() < 0.3) { const l = rf(0.25, 0.5); tratto(m, [m[0] + (B[0] - m[0]) * l + rf(-j, j) * 2, m[1] + (B[1] - m[1]) * l + rf(-j, j) * 2, m[2] + (B[2] - m[2]) * l + rf(-j, j) * 2], liv - 2, d * 0.5); } };
    for (let k = 0; k + 1 < p.length; k++) { const A = p[k], B = p[k + 1]; t = rf(0.11, 0.18); tratto(A, B, 5, 0.011 * forza); t = rf(0.06, 0.1); tratto(A, B, 5, 0.005 * forza); this.luce((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, 12, [0.45, 0.7, 1], 9, 0.13); }
  }
  esplosione(x, y, z, r, tipo = 'bomba') {
    const F = this.F, k = r / 6, y0 = F.appoggio(x, z, y + 0.3, 0.05).y, terra = Math.abs(y - y0) < 1.6, gas = tipo === 'acido'; this.luce(x, y + 0.6, z, r * 4.2, gas ? [0.5, 0.9, 0.2] : [1, 0.60, 0.28], gas ? 9 : 150 * k, gas ? 0.25 : 0.42); const dc = Math.hypot(x - this.cx, y - this.cy, z - this.cz); this.scossa = Math.max(this.scossa, Math.max(0, 1 - dc / (r * 5.5)) * (gas ? 0.35 : 1.15)); if (dc < r * 2.2 && !gas) this.lampo = Math.max(this.lampo, 0.35 * (1 - dc / (r * 2.2)));
    if (gas) { // scoppio del gonfio: melma
      this.fumo(x, y + 0.6, z, 16, { c: [0.13, 0.17, 0.05], d: 0.45, dv: 1.3, a: 0.55, t: 1.7, v: 3.2, su: 0.8, at: 2.2 }); for (let i = 0; i < 46; i++) { const a = rf(0, 6.283), v = rf(2, 7); this.una(1, x, y + 0.7, z, Math.cos(a) * v, rf(1, 6), Math.sin(a) * v, rf(0.012, 0.035), rf(0.5, 1), Math.random() < 0.5 ? [0.13, 0.16, 0.03] : [0.17, 0.02, 0.01], 1, { gr: 9.8, at: 0.4, sc: 0.02 }); } if (terra) { this.mac.metti(MAC.ACIDO, x, y0, z, 0, 1, 0, Math.min(1.8, r * 0.42)); for (let i = 0; i < 6; i++) this.sangue(x, y + 0.7, z, rf(-1, 1), rf(-0.4, 0.3), rf(-1, 1), 1.6); } return;
    }
    this.una(7, x, y + 0.5 * k, z, 0, 0, 0, 2.2 * k, 0.09, [20, 14, 8], 1, { dv: 14 }); for (let i = 0; i < 26; i++) { const a = rf(0, 6.283), b = rf(-0.2, 1), v = rf(1, 7.5) * k; this.una(3, x + Math.cos(a) * 0.3 * k, y + 0.35 * k + rf(0, 0.6) * k, z + Math.sin(a) * 0.3 * k, Math.cos(a) * v, b * v * 0.85 + 1.2, Math.sin(a) * v, rf(0.55, 1.15) * k, rf(0.30, 0.75), [6, 6, 6], 0.95, { dv: 1.6 * k, at: 3.4, rv: rf(-2, 2) }); }
    for (let i = 0; i < 20; i++) { const a = rf(0, 6.283), v = rf(0.5, 4) * k; this.una(0, x + Math.cos(a) * 0.5 * k, y + rf(0.2, 1.4) * k, z + Math.sin(a) * 0.5 * k, Math.cos(a) * v, rf(0.6, 3) * k, Math.sin(a) * v, rf(0.6, 1.3) * k, rf(1.8, 4.2), i % 3 ? [0.055, 0.05, 0.046] : [0.17, 0.155, 0.135], 0.72, { dv: 0.75 * k, at: 1.7, rv: rf(-0.5, 0.5) }); }
    if (terra) { for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + rf(-0.1, 0.1), v = rf(5, 9) * k; this.una(0, x + Math.cos(a) * 0.6, y0 + 0.2, z + Math.sin(a) * 0.6, Math.cos(a) * v, rf(0.1, 0.6), Math.sin(a) * v, rf(0.35, 0.7) * k, rf(0.9, 1.8), [0.30, 0.275, 0.24], 0.42, { dv: 1.0 * k, at: 3.2, rv: rf(-0.6, 0.6) }); } this.mac.metti(MAC.BRUCIO, x, y0, z, 0, 1, 0, Math.min(3.4, r * 0.48)); }
    this.scintille(x, y + 0.4, z, 0, 0.5, 0, 34, 13 * Math.sqrt(k)); this.frammenti(x, y0 + 0.15, z, 0, 0.8, 0, 26, [0.16, 0.145, 0.125], 10 * Math.sqrt(k), 0.045);
  }

  // ------------------------------------------------ avanzamento
  passo(dt, cam) {
    const p = cam.position, F = this; this.cx = p.x; this.cy = p.y; this.cz = p.z; this.lente = vicinanza(cam); for (let i = this.coda.length - 1; i >= 0; i--) { const c = this.coda[i]; if ((c.t -= dt) <= 0) { this.coda.splice(i, 1); c.f(); } }
    const { x, y, z, vx, vy, vz, d, dv, ro, rv, eta, vita, gr, at, terra, tipo } = this; let i = 0; while (i < this.n) {
      eta[i] += dt; if (eta[i] >= vita[i]) { const u = --this.n; if (u !== i) for (const c of CAMPI) F[c][i] = F[c][u]; continue; }
      if (at[i]) { const k = Math.exp(-at[i] * dt); vx[i] *= k; vz[i] *= k; vy[i] *= k; } vy[i] -= gr[i] * dt; if (tipo[i] === 0) { vx[i] += this.vento[0] * dt; vz[i] += this.vento[1] * dt; } x[i] += vx[i] * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt; d[i] += dv[i] * dt * (tipo[i] === 0 ? 1 - 0.6 * eta[i] / vita[i] : 1); ro[i] += rv[i] * dt;
      if (terra[i] > -90 && y[i] < terra[i]) { y[i] = terra[i]; if (vy[i] < -0.8) { vy[i] *= -0.34; vx[i] *= 0.55; vz[i] *= 0.55; rv[i] *= 0.6; } else { vy[i] = vx[i] = vz[i] = rv[i] = 0; gr[i] = 0; } } i++;
    }
    const a = this.buf.array; for (let k = 0, o = 0; k < this.n; k++, o += 16) {
      const e = eta[k] / vita[k], t = tipo[k], s = this.sc[k]; a[o] = x[k]; a[o + 1] = y[k]; a[o + 2] = z[k]; a[o + 3] = d[k]; a[o + 4] = s ? vx[k] * s : this.sx[k]; a[o + 5] = s ? vy[k] * s : this.sy[k]; a[o + 6] = s ? vz[k] * s : this.sz[k]; a[o + 7] = ro[k];
      const f = t === 0 ? Math.min(1, e * 9) * (1 - e) * (1 - e * 0.3) : t === 1 || t === 5 || t === 6 ? Math.min(1, (1 - e) * 5) : t === 2 || t === 8 ? (s ? 1 - e * e : Math.min(1, (1 - e) * 3)) : t === 3 ? Math.min(1, e * 12) : 1 - e; a[o + 8] = this.r[k]; a[o + 9] = this.g[k]; a[o + 10] = this.b[k]; a[o + 11] = this.a[k] * f; a[o + 12] = t; a[o + 13] = this.seme[k]; a[o + 14] = this.lu[k]; a[o + 15] = e;
    }
    this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * 16); this.buf.needsUpdate = true; }
    for (let k = this.luci.length - 1; k >= 0; k--) { const l = this.luci[k]; l.t += dt; if (l.t >= l.vita) { this.luci.splice(k, 1); continue; } const f = l.f * (1 - l.t / l.vita); this.cand.push(l.x, l.y, l.z, l.r, l.c[0] * f, l.c[1] * f, l.c[2] * f); }
    this.scegli(p); this.scossa = Math.max(0, this.scossa - dt * 1.7); this.lampo = Math.max(0, this.lampo - dt * 2.4);
  }
  scegli(p) { // le luci più importanti vicino alla camera
    const c = this.cand, n = c.length / 7, l = []; for (let i = 0; i < n; i++) { const o = i * 7, D = Math.hypot(c[o] - p.x, c[o + 1] - p.y, c[o + 2] - p.z), m = c[o + 4] + c[o + 5] + c[o + 6]; if (m < 0.01 || D > c[o + 3] + 60) continue; l.push([m * c[o + 3] / (8 + D * D * 0.25), o]); } l.sort((a, b) => b[0] - a[0]); const k = Math.min(MAXL, l.length); for (let i = 0; i < k; i++) { const o = l[i][1]; U.uLP.value[i].set(c[o], c[o + 1], c[o + 2], c[o + 3]); U.uLC.value[i].set(c[o + 4], c[o + 5], c[o + 6]); } U.uNL.value = k; c.length = 0;
  }
  pulisci() { this.n = 0; this.luci.length = 0; this.coda.length = 0; this.cand.length = 0; this.mac.pulisci(); this.scossa = this.lampo = 0; }
}
