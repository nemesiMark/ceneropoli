// Materiali della città. Tutti gli shader usano la stessa funzione di luce: sole con ombra, cielo e lampade
// dal volume di luce, torcia, luci di lampi ed esplosioni, nebbia.
import * as THREE from 'three';
import { ST, STRATI, TINTE } from './strati.js';
import { caso } from './mappa.js';
const v3 = (a = 0, b = 0, c = 0) => new THREE.Vector3(a, b, c), v4 = (a = 0, b = 0, c = 0, d = 0) => new THREE.Vector4(a, b, c, d);
export const MAXL = 6;
export const U = { // valori comuni a tutti i materiali
  uT: { value: 0 }, uSole: { value: v3(0.5, 0.4, 0.3) }, uSoleC: { value: v3(1, 1, 1) }, uCielo: { value: v3(0.4, 0.5, 0.6) }, uOriz: { value: v3(0.5, 0.5, 0.5) }, uTerra: { value: v3(0.1, 0.1, 0.1) },
  uNebC: { value: v3(0.4, 0.4, 0.4) }, uNebS: { value: v3(0.6, 0.5, 0.4) }, uNeb: { value: v4(0.008, 0.03, 6, 0) }, uAlto: { value: v3() }, uNuv: { value: v3() }, uDisco: { value: 1 }, uStelle: { value: 0 },
  tOmA: { value: null }, tOmB: { value: null }, uOmA: { value: new THREE.Matrix4() }, uOmB: { value: new THREE.Matrix4() }, uOmT: { value: new THREE.Vector2(1 / 4096, 1 / 1024) },
  tLuce: { value: null }, tMuri: { value: null }, uFissa: { value: 1 }, uMin: { value: v3(0.004, 0.005, 0.007) },
  uTorP: { value: v3() }, uTorD: { value: v3(0, 0, -1) }, uTorC: { value: v3() }, uNL: { value: 0 }, uLP: { value: Array.from({ length: MAXL }, () => v4()) }, uLC: { value: Array.from({ length: MAXL }, () => v3()) },
  tRum: { value: null }, uBagnato: { value: 0.6 }, uSangue: { value: 1 }, uEsp: { value: 1 },
};
// quanto l'ottica del fucile avvicina: 1 a occhio nudo, 0,25 a quattro ingrandimenti. Le distanze che decidono il dettaglio si moltiplicano per questo numero
export const vicinanza = (cam) => (cam.fov < 40 ? Math.tan(cam.fov * Math.PI / 360) / 0.7536 : 1);

export function creaRumore(n = 256) { // R e G: rumore a macchie distribuito in modo uniforme; B: crepe; A: grana
  const R = caso(99), d = new Uint8Array(n * n * 4), can = [];
  const ott = (p) => { const g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = R(); return (x, y) => { const u = (((x / n) % 1) + 1) % 1 * p, v = (((y / n) % 1) + 1) % 1 * p, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), i1 = (i + 1) % p, j1 = (j + 1) % p; return (g[j * p + i] * (1 - s) + g[j * p + i1] * s) * (1 - t) + (g[j1 * p + i] * (1 - s) + g[j1 * p + i1] * s) * t; }; };
  for (const [ps, pesi] of [[[5, 11, 23, 47, 97], [1, 0.55, 0.32, 0.18, 0.1]], [[7, 15, 31, 61, 127], [1, 0.6, 0.4, 0.25, 0.14]]]) { const f = ps.map(ott), w1 = ott(4), w2 = ott(4), w3 = ott(13), w4 = ott(13), v = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x + (w1(x, y) - 0.5) * n * 0.36 + (w3(x, y) - 0.5) * n * 0.09, Y = y + (w2(x, y) - 0.5) * n * 0.36 + (w4(x, y) - 0.5) * n * 0.09; let s = 0; for (let k = 0; k < f.length; k++) s += f[k](X, Y) * pesi[k]; v[y * n + x] = s; } const o = Array.from({ length: n * n }, (_, i) => i).sort((a, b) => v[a] - v[b]), q = new Uint8Array(n * n); o.forEach((i, r) => { q[i] = r / (n * n) * 256; }); can.push(q); }
  const c1 = ott(9), c2 = ott(21), c3 = ott(43); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, k = Math.min(Math.abs(c1(x, y) - 0.5) * 2.2 + c3(x, y) * 0.05, Math.abs(c2(x, y) - 0.5) * 3 + 0.1); d[i * 4] = can[0][i]; d[i * 4 + 1] = can[1][i]; d[i * 4 + 2] = Math.min(255, k * 420); d[i * 4 + 3] = R() * 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export const COMUNE = /* glsl */ `
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform vec3 cameraPosition; uniform float uT;
uniform vec3 uSole, uSoleC, uCielo, uOriz, uTerra, uNebC, uNebS, uMin; uniform vec4 uNeb;
uniform sampler2DShadow tOmA, tOmB; uniform mat4 uOmA, uOmB; uniform vec2 uOmT;
uniform sampler3D tLuce, tMuri; uniform float uFissa; uniform vec3 uTorP, uTorD, uTorC;
uniform int uNL; uniform vec4 uLP[${MAXL}]; uniform vec3 uLC[${MAXL}]; uniform sampler2D tRum; uniform float uBagnato, uSangue;
float q2(float x){ return x*x; }
float ss(float a, float b, float x){ x = clamp((x - a)/(b - a), 0., 1.); return x*x*(3. - 2.*x); } // come smoothstep, ma accetta i bordi in qualunque ordine
float has(vec2 p){ vec3 a = fract(vec3(p.xyx)*.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y)*a.z); }
vec4 volume(vec3 P, vec3 N){
  vec3 q = P + N*.45, c = clamp(vec3(q.x, q.z, q.y/3.3), vec3(.5), vec3(479.49, 479.49, 13.49)), i = floor(c), f = c - i - .5;
  int b = int(texelFetch(tMuri, ivec3(i), 0).r*255. + .5);
  if ((f.x < 0. && (b & 1) != 0) || (f.x > 0. && (b & 2) != 0)) f.x = 0.;
  if ((f.y < 0. && (b & 4) != 0) || (f.y > 0. && (b & 8) != 0)) f.y = 0.;
  if ((f.z < 0. && (b & 16) != 0) || (f.z > 0. && (b & 32) != 0)) f.z = 0.;
  vec4 v = texture(tLuce, (i + .5 + f)/vec3(480., 480., 14.)); v.r = pow(v.r, 1.42); v.gba *= v.gba*3.*uFissa; return v;
}
float ombra(vec3 P, vec3 Ng){
  vec3 a = (uOmA*vec4(P + Ng*.2, 1.)).xyz; float s = 1., d = uOmT.x;
  if (all(greaterThan(a.xy, vec2(0.))) && all(lessThan(a.xy, vec2(1.))) && a.z < 1.) s = .25*(texture(tOmA, vec3(a.xy + vec2(-.4, -.9)*d, a.z)) + texture(tOmA, vec3(a.xy + vec2(.9, -.4)*d, a.z)) + texture(tOmA, vec3(a.xy + vec2(.4, .9)*d, a.z)) + texture(tOmA, vec3(a.xy + vec2(-.9, .4)*d, a.z)));
  if (s <= 0.) return 0.;
  vec3 b = (uOmB*vec4(P + Ng*.05, 1.)).xyz; d = uOmT.y*1.2;
  if (all(greaterThan(b.xy, vec2(.01))) && all(lessThan(b.xy, vec2(.99))) && b.z < 1.) s = min(s, .25*(texture(tOmB, vec3(b.xy + vec2(-.4, -.9)*d, b.z)) + texture(tOmB, vec3(b.xy + vec2(.9, -.4)*d, b.z)) + texture(tOmB, vec3(b.xy + vec2(.4, .9)*d, b.z)) + texture(tOmB, vec3(b.xy + vec2(-.9, .4)*d, b.z))));
  return s;
}
vec3 brdf(vec3 N, vec3 V, vec3 L, vec3 dif, vec3 f0, float a){
  float nl = dot(N, L); if (nl <= 0.) return vec3(0.); vec3 M = normalize(L + V); float nh = max(dot(N, M), 0.), vh = max(dot(V, M), 0.), nv = max(dot(N, V), .06), a2 = a*a, k = a*.5;
  float D = a2/(3.1416*q2(nh*nh*(a2 - 1.) + 1.)), G = .25/((nl*(1. - k) + k)*(nv*(1. - k) + k)); return nl*(dif + min(D*G, 40.)*(f0 + (1. - f0)*pow(1. - vh, 5.)));
}
vec3 colNeb(vec3 r){ return mix(uNebC, uNebS, pow(clamp(dot(r, uSole)*.5 + .5, 0., 1.), uNeb.z)); }
vec3 nebbia(vec3 c, vec3 P){
  vec3 d = P - cameraPosition; float l = length(d); vec3 r = d/max(l, .001); float k = uNeb.y*r.y, t = abs(k*l) < .001 ? l : (1. - exp(-k*l))/k;
  float f = 1. - exp(-t*uNeb.x*exp(-max(cameraPosition.y, 0.)*uNeb.y)); return mix(c, colNeb(r), clamp(f, 0., 1.));
}
vec3 riflesso(vec3 R){ return mix(uTerra, mix(uOriz, uCielo, clamp(R.y*1.6, 0., 1.)), smoothstep(-.2, .12, R.y)); }
vec2 envB(float r, float nv){ vec4 q = r*vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a = min(q.x*q.x, exp2(-9.28*nv))*q.x + q.y; return vec2(-1.04, 1.04)*a + q.zw; }
// luce completa su un punto: v = volume di luce già letto
vec3 illumina(vec3 P, vec3 Ng, vec3 N, vec3 V, vec3 alb, float ru, float me, float oc, vec4 v){
  vec3 dif = alb*(1. - me), f0 = mix(vec3(.04), alb, me), c = vec3(0.); float a = max(ru*ru, .015), nv = max(dot(N, V), 0.);
  if (v.r > .0015 && dot(Ng, uSole) > 0.) { float s = ombra(P, Ng); if (s > 0.) c += brdf(N, V, uSole, dif, f0, a)*uSoleC*s; }
  float chiuso = 1. - smoothstep(.05, .5, v.r); vec3 amb = (mix(uTerra, uCielo, N.y*.5 + .5)*v.r + v.gba + uMin)*mix(1., .5 + .62*nv, .35 + .4*chiuso);
  vec2 e = envB(ru, nv); vec3 R = reflect(-V, N); c += (dif*amb + (riflesso(R)*v.r + v.gba*.6)*(f0*e.x + e.y))*oc;
  if (uTorC.r > 0.) { vec3 L = uTorP - P; float d = length(L); L /= d; float k = dot(-L, uTorD); if (k > .74) { float s = smoothstep(.76, .9, k)*.32 + smoothstep(.9, .985, k)*.9; s *= .92 + .08*sin(acos(min(k, 1.))*90.); c += brdf(N, V, L, dif, f0, a)*uTorC*s/(1. + d*d*.035); } }
  for (int i = 0; i < uNL; i++) { vec3 L = uLP[i].xyz - P; float d2 = dot(L, L), r = uLP[i].w; if (d2 < r*r) { float w = q2(1. - q2(d2/(r*r))); L *= inversesqrt(d2); c += brdf(N, V, L, dif, f0, max(a, .1))*uLC[i]*w/(d2 + .35); } }
  return c;
}
`;
const VERT_BASE = /* glsl */ `precision highp float; uniform mat4 viewMatrix, projectionMatrix;`;
export const OPZ = { nitido: false }; // nitido: senza MSAA le superfici semitrasparenti diventano un retino
export function grezzo(o) { const p = { glslVersion: THREE.GLSL3, ...o, uniforms: { ...U, ...(o.uniforms || {}) } }; if (OPZ.nitido && o.alphaToCoverage) p.defines = { ...(o.defines || {}), NITIDO: 1 }; return new THREE.RawShaderMaterial(p); }

const STR_U = { uStr: { value: [] }, uTin: { value: [] }, tAlb: { value: null }, tTec: { value: null } };
for (let i = 0; i < 32; i++) { const s = STRATI[i] || ['', 2, 0, 1]; STR_U.uStr.value.push(v4(1 / s[1], s[2], s[3], 0)); const t = TINTE[i] || [1, 1, 1]; STR_U.uTin.value.push(v3(t[0], t[1], t[2])); }
export { STR_U };
const STRATO = /* glsl */ `
uniform sampler2DArray tAlb, tTec; uniform vec4 uStr[32]; uniform vec3 uTin[32];
void assi(vec3 Ng, vec3 P, out vec2 uv, out vec3 T, out vec3 B){
  vec3 a = abs(Ng); if (a.y > .55) { float s = sign(Ng.y); uv = vec2(P.x, P.z*s); T = vec3(1., 0., 0.); B = vec3(0., 0., -s); }
  else if (a.x > a.z) { float s = sign(Ng.x); uv = vec2(-P.z*s, -P.y); T = vec3(0., 0., -s); B = vec3(0., 1., 0.); } else { float s = sign(Ng.z); uv = vec2(P.x*s, -P.y); T = vec3(s, 0., 0.); B = vec3(0., 1., 0.); }
}
struct Sup { vec3 alb; vec2 n; float ru, me; };
Sup leggi(int s, vec2 uv){ vec4 q = uStr[s]; vec3 p = vec3(uv*q.x, float(s)); vec4 t = texture(tTec, p); return Sup(texture(tAlb, p).rgb, (t.xy*2. - 1.)*q.z, t.z, q.y); }
Sup misto(Sup a, Sup b, float k){ return Sup(mix(a.alb, b.alb, k), mix(a.n, b.n, k), mix(a.ru, b.ru, k), mix(a.me, b.me, k)); }
`;
// pareti esterne dei palazzi, uguali per i tratti lisci (matMuro) e per i moduli (palazzi.js). r1 e r2 = le due letture del rumore, fu = fuliggine da 0 a 1
const PARETE = /* glsl */ `
void annerisci(inout Sup s, float fu, vec4 r1, vec4 r2){ if (fu < .02) return; float k = clamp(fu*1.5 - (1. - fu)*(r2.r*.55 + r1.g*.25), 0., 1.); s.alb *= 1. - .93*k; s.ru = mix(s.ru, .95, k); s.me *= 1. - .7*k; }
// l'immagine dell'intonaco ha buchi bruni che si ripetono ogni 3,2 metri: restano solo in alcune zone del muro
void intero(inout Sup s, int s1, vec4 r1){ if (s1 != ${ST.intonaco}) return; float k = ss(.42, .58, (s.alb.r - s.alb.b)/max(s.alb.g, .01))*ss(.95, .80, r1.g); s.alb = mix(s.alb, vec3(.148, .129, .094)*(.8 + s.alb.g*2.8), k); s.n *= 1. - k; }
float colature(vec2 uv, float y, float h){ return clamp(smoothstep(.5, .95, texture(tRum, vec2(uv.x*.31, y*.012 + .3)).r*.65 + texture(tRum, vec2(uv.x*1.3, y*.03)).g*.35)*(.45 + .55*smoothstep(0., 2.1, h) + .4*ss(.95, .2, h)), 0., 1.); }
// l'intonaco cade a chiazze, si aprono crepe, la pioggia lascia colature, alla base sale lo sporco
void parete(inout Sup s, inout float oc, int s2, vec3 tin, vec2 uv, vec3 P, vec4 r1, vec4 r2, float fu){
  float h = fract(P.y/3.3)*3.3, sotto = exp(-max(P.y, 0.)*.9), ma = r1.r*.62 + r2.r*.38 + fu*.05 + sotto*.10, gi = (s.alb.g - .4)*.12, fi = 0.; s.alb *= tin; bool mu = s2 == ${ST.mattoniRossi} || s2 == ${ST.mattoniScuri};
  if (mu) { // muro intonacato: cade di più vicino ai solai, con il bordo frastagliato. Prima si vede la malta, poi i mattoni impolverati
    s2 = ${ST.mattoniRossi}; ma += .03*cos(h*1.904) - .015; if (ma > .62) { fi = texture(tRum, uv*.71 + .19).g - .5; ma += fi*.17*ss(.62, .69, ma); } float c = ss(.690, .706, ma + gi); s.alb = mix(s.alb, vec3(.140, .126, .108)*(1. + fi*.9), c*.85); s.n *= 1. - .5*c;
  }
  float m = smoothstep(.735, .765, ma + gi); if (m > .01) { Sup q = leggi(s2, uv); if (mu) q.alb = mix(q.alb*1.5, vec3(.165, .130, .102), .16 + .28*r2.g); s = misto(s, q, m); oc *= 1. - .35*smoothstep(.70, .75, ma)*(1. - m); }
  float cr = (1. - smoothstep(.03, .17, texture(tRum, uv*.093 + .4).b))*smoothstep(.50, .74, r1.g + fu*.35); s.alb *= 1. - .6*cr; oc *= 1. - .3*cr;
  s.alb *= 1. - .62*colature(uv, P.y, h); s.alb *= mix(vec3(1.), vec3(.40, .37, .30), clamp(sotto*(.5 + r2.g*.9), 0., .9)); s.alb = mix(s.alb, s.alb*vec3(.55, .75, .42), smoothstep(.72, .95, r1.g)*sotto); s.alb *= mix(.82, 1.08, r1.g); s.ru = mix(s.ru, .95, .4);
  annerisci(s, fu, r1, r2);
}
`;

// ---------------------------------------------------------------- muri, pavimenti, terreno
export function matMuro(vernice = false) {
  return grezzo({
    uniforms: STR_U, defines: vernice ? { VERNICE: 1 } : {},
    vertexShader: VERT_BASE + /* glsl */ `in vec3 position; in vec4 aN, aD; out vec3 vP; out vec4 vN; flat out vec4 vD;
void main(){ vP = position; vN = aN; vD = aD; vec4 m = viewMatrix*vec4(position, 1.);
#ifdef VERNICE
 m.xyz *= .9965;
#endif
 gl_Position = projectionMatrix*m; }`,
    fragmentShader: COMUNE + STRATO + PARETE + /* glsl */ `in vec3 vP; in vec4 vN; flat in vec4 vD; out vec4 o;
void main(){
  vec3 Ng = normalize(vN.xyz), T, B, V = normalize(cameraPosition - vP); vec2 uv; assi(Ng, vP, uv, T, B); int s1 = int(vD.x + .5), s2 = int(vD.y + .5), ti = int(vD.z + .5), k = int(vD.w + .5);
  vec4 r1 = texture(tRum, uv*.021 + float(ti)*.13), r2 = texture(tRum, uv*.137 + .37); float ma = r1.r*.62 + r2.r*.38;
#ifdef VERNICE
  if (r2.g*.5 + texture(tRum, uv*.9).r*.5 + r1.r*.35 > .74) discard; s1 = 0;
#endif
  Sup s = leggi(s1, uv); float oc = 1.; vec3 tin = uTin[ti];
  if (k == 2) { // suoli
    if (s1 < 4 || s1 > 18) { Sup b = leggi(s1, vec2(uv.x*.6 - uv.y*.8, uv.x*.8 + uv.y*.6)*.77 + 3.7); b.n = vec2(b.n.x*.6 + b.n.y*.8, -b.n.x*.8 + b.n.y*.6); s = misto(s, b, smoothstep(.42, .58, r2.g)); }
    float m = smoothstep(.70, .80, ma + (s.alb.g - .3)*.15); if (m > .01) s = misto(s, leggi(s2, uv + 1.3), m*.92); s.alb *= tin*mix(.72, 1.08, r1.g); s.alb *= 1. - .35*smoothstep(.55, 1., texture(tRum, uv*.045 + .7).g);
    float cr = texture(tRum, uv*.09).b; if (s1 < 2 || s1 == 19) { float q = (1. - smoothstep(.0, .22, cr))*smoothstep(.35, .7, r1.g); s.alb *= 1. - .7*q; }
  } else if (k == 1) { intero(s, s1, r1); parete(s, oc, s2, tin, uv, vP, r1, r2, vN.w); }
  else if (k == 0) { // pareti interne: zoccolo, fascia colorata, muffa dall'alto
    float h = fract((vP.y + .001)/3.3)*3.3; s.alb *= tin; if (s1 != 15 && (ti == 2 || ti == 4 || ti == 8 || ti == 0) && h < 1.22 && s1 != 5) { float w = smoothstep(1.22, 1.20, h)*(1. - smoothstep(.55, .75, ma)); s.alb = mix(s.alb, s.alb*vec3(.42, .55, .50), w); }
    float m = smoothstep(.80, .83, ma + (s.alb.g - .4)*.1); if (m > .01) s = misto(s, leggi(s2, uv), m); if (h < .1) { s.alb = mix(s.alb, vec3(.10, .085, .07), .75); s.n *= .3; } oc *= .55 + .45*smoothstep(.06, .3, h);
    float st = texture(tRum, vec2(uv.x*.27, vP.y*.02)).g; s.alb *= 1. - .55*smoothstep(.55, .95, st)*smoothstep(1., 3.1, h); s.alb *= mix(vec3(1.), vec3(.32, .33, .26), smoothstep(.78, .98, r1.g)*smoothstep(1.6, 3., h)); s.alb *= 1. - .4*exp(-h*3.)*(.4 + r2.g);
  } else if (k == 3) { s.alb *= tin; float m = smoothstep(.76, .79, ma); if (m > .01) s = misto(s, leggi(s2, uv), m); s.alb *= mix(vec3(1.), vec3(.42, .36, .25), smoothstep(.6, .9, r1.g)*.8); float cr = texture(tRum, uv*.11).b; s.alb *= .45 + .55*smoothstep(.0, .16, cr); }
  else { s.alb *= tin*mix(.75, 1.1, r2.g); if (abs(Ng.y) < .5) s.alb *= 1. - .4*smoothstep(.6, .95, texture(tRum, vec2(uv.x*.7, vP.y*.04)).r); }
#ifdef VERNICE
  s.alb = mix(s.alb, vec3(.58, .55, .47), .8);
#endif
  vec2 n2 = s.n; vec4 v = volume(vP, Ng + (T*n2.x + B*n2.y)*1.1);
  if (Ng.y > .8 && v.r > .2) { // bagnato e pozzanghere dove arriva il cielo
    float w = uBagnato*smoothstep(.25, .5, v.r); s.alb *= 1. - .38*w; s.ru *= 1. - .3*w; float p = smoothstep(.66, .74, r1.g*.8 + r2.r*.2 - (s.alb.g - .15)*.25)*w*smoothstep(.985, .999, Ng.y); if (k == 2 && p > .01) { s.alb *= 1. - .55*p; n2 *= 1. - p; s.ru = mix(s.ru, .06, p); s.me *= 1. - p; }
  }
  vec3 N = normalize(T*n2.x + B*n2.y + Ng*sqrt(max(.05, 1. - dot(n2, n2)))); o = vec4(nebbia(illumina(vP, Ng, N, V, s.alb, s.ru, s.me, oc, v), vP), 1.);
}`,
  });
}

// ---------------------------------------------------------------- cielo
export function matCielo() {
  return grezzo({
    depthWrite: false, depthTest: true, depthFunc: THREE.LessEqualDepth, uniforms: { uInv: { value: new THREE.Matrix4() } },
    vertexShader: /* glsl */ `precision highp float; in vec3 position; uniform mat4 uInv; out vec3 vR; void main(){ gl_Position = vec4(position.xy, 1., 1.); vec4 p = uInv*vec4(position.xy, 1., 1.); vR = p.xyz/p.w; }`,
    fragmentShader: COMUNE + /* glsl */ `in vec3 vR; out vec4 o; uniform vec3 uAlto, uNuv; uniform float uDisco, uStelle;
void main(){
  vec3 r = normalize(vR); float h = max(r.y, 0.), sd = max(dot(r, uSole), 0.); vec3 c = mix(uOriz, uAlto, pow(clamp(h*1.25, 0., 1.), .62)); c += uSoleC*(pow(sd, 6.)*.05 + pow(sd, 40.)*.10)*(uDisco > 1.5 ? .25 : 1.);
  vec2 p = r.xz/(h + .16); float w = uT*.0011, n = texture(tRum, p*.041 + vec2(w, w*.4)).r*.55 + texture(tRum, p*.113 - vec2(w*1.6, 0.)).g*.3 + texture(tRum, p*.31 + vec2(w*2.4, w)).r*.15, n2 = texture(tRum, p*.041 + vec2(w, w*.4) + uSole.xz*.018).r*.55 + texture(tRum, p*.113 - vec2(w*1.6, 0.) + uSole.xz*.03).g*.45; float d = smoothstep(.36, .70, n), lu = clamp((n - n2)*2.6 + .5, 0., 1.);
  if (uStelle > 0.) { vec2 s = r.xz/(h + .35)*95.; float q = has(floor(s)); c += step(.9965, q)*smoothstep(.45, .0, length(fract(s) - .5))*uStelle*(.4 + .6*sin(uT*2. + q*900.))*(1. - d); }
  vec3 nu = mix(uNuv*.55, uNuv*1.25 + uSoleC*(.018 + pow(sd, 5.)*.16), lu); c = mix(c, nu, d*.88*smoothstep(.0, .14, h)); float di = smoothstep(.99955, .9998, sd); if (uDisco > 1.5) di = smoothstep(.99968, .99982, sd)*(.7 + .3*texture(tRum, r.xy*9.).r); c += uSoleC*di*(uDisco > 1.5 ? 9. : 14.)*(1. - d*.92);
  c = mix(c, colNeb(r), exp(-h*uNeb.w)); if (r.y < 0.) c = nebbia(uTerra*.6, cameraPosition + r*(max(cameraPosition.y + .14, .1)/max(-r.y, 1e-4))); // sotto l'orizzonte: il terreno con la sua foschia, così le fessure sottili non si vedono
  o = vec4(c, 1.);
}`,
  });
}

// ---------------------------------------------------------------- solo profondità (ombre)
export const matProfondita = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: VERT_BASE + 'in vec3 position; void main(){ gl_Position = projectionMatrix*(viewMatrix*vec4(position, 1.)); }', fragmentShader: 'precision lowp float; out vec4 o; void main(){ o = vec4(1.); }' });
export { VERT_BASE, STRATO, PARETE };
