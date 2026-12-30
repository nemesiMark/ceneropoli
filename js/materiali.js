// Materiali della città. Tutti gli shader usano la stessa funzione di luce: sole con ombra, cielo e lampade
// dal volume di luce, torcia, luci di lampi ed esplosioni, nebbia.
import * as THREE from 'three';
import { STRATI, TINTE } from './strati.js';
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

// ---------------------------------------------------------------- muri, pavimenti, terreno
export function matMuro(vernice = false) {
  return grezzo({
    uniforms: STR_U, defines: vernice ? { VERNICE: 1 } : {},
    vertexShader: VERT_BASE + /* glsl */ `in vec3 position; in vec4 aN, aD; out vec3 vP, vN; flat out vec4 vD;
void main(){ vP = position; vN = aN.xyz; vD = aD; vec4 m = viewMatrix*vec4(position, 1.);
#ifdef VERNICE
 m.xyz *= .9965;
#endif
 gl_Position = projectionMatrix*m; }`,
    fragmentShader: COMUNE + STRATO + /* glsl */ `in vec3 vP, vN; flat in vec4 vD; out vec4 o;
void main(){
  vec3 Ng = normalize(vN), T, B, V = normalize(cameraPosition - vP); vec2 uv; assi(Ng, vP, uv, T, B); int s1 = int(vD.x + .5), s2 = int(vD.y + .5), ti = int(vD.z + .5), k = int(vD.w + .5);
  vec4 r1 = texture(tRum, uv*.021 + float(ti)*.13), r2 = texture(tRum, uv*.137 + .37); float ma = r1.r*.62 + r2.r*.38;
#ifdef VERNICE
  if (r2.g*.5 + texture(tRum, uv*.9).r*.5 + r1.r*.35 > .74) discard; s1 = 0;
#endif
  Sup s = leggi(s1, uv); float oc = 1.; vec3 tin = uTin[ti];
  if (k == 2) { // suoli
    if (s1 < 4 || s1 > 18) { Sup b = leggi(s1, vec2(uv.x*.6 - uv.y*.8, uv.x*.8 + uv.y*.6)*.77 + 3.7); b.n = vec2(b.n.x*.6 + b.n.y*.8, -b.n.x*.8 + b.n.y*.6); s = misto(s, b, smoothstep(.42, .58, r2.g)); }
    float m = smoothstep(.70, .80, ma + (s.alb.g - .3)*.15); if (m > .01) s = misto(s, leggi(s2, uv + 1.3), m*.92); s.alb *= tin*mix(.72, 1.08, r1.g); s.alb *= 1. - .35*smoothstep(.55, 1., texture(tRum, uv*.045 + .7).g);
    float cr = texture(tRum, uv*.09).b; if (s1 < 2 || s1 == 19) { float q = (1. - smoothstep(.0, .22, cr))*smoothstep(.35, .7, r1.g); s.alb *= 1. - .7*q; }
  } else if (k == 1) { // pareti esterne: l'intonaco cade a chiazze, la pioggia lascia colature, alla base sale lo sporco
    float h = fract(vP.y/3.3)*3.3, sotto = exp(-max(vP.y, 0.)*.9); float m = smoothstep(.735, .765, ma + sotto*.10 + (s.alb.g - .4)*.12); s.alb *= tin;
    if (m > .01) { float bo = smoothstep(.70, .75, ma + sotto*.10); s = misto(s, leggi(s2, uv), m); oc *= 1. - .35*bo*(1. - m); }
    float st = texture(tRum, vec2(uv.x*.31, vP.y*.012 + .3)).r, st2 = texture(tRum, vec2(uv.x*1.3, vP.y*.03)).g; float co = smoothstep(.5, .95, st*.65 + st2*.35)*(.45 + .55*smoothstep(3.3, 1.2, 3.3 - h) + .4*smoothstep(.95, .2, h));
    s.alb *= 1. - .62*clamp(co, 0., 1.); s.alb *= mix(vec3(1.), vec3(.40, .37, .30), clamp(sotto*(.5 + r2.g*.9), 0., .9)); s.alb = mix(s.alb, s.alb*vec3(.55, .75, .42), smoothstep(.72, .95, r1.g)*sotto); s.alb *= mix(.82, 1.08, r1.g); s.ru = mix(s.ru, .95, .4);
  } else if (k == 0) { // pareti interne: zoccolo, fascia colorata, muffa dall'alto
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

// ---------------------------------------------------------------- facciate dei palazzi chiusi: finestre disegnate con profondità finta
const VETRO = /* glsl */ `
// cristallo rotto: restano schegge attaccate al telaio. p da 0 a 1 nel vetro, sm = seme, q = quanto è rotto
float schegge(vec2 p, float sm, float q){ vec2 c = p - vec2(.35 + .3*has(vec2(sm, 3.1)), .35 + .3*has(vec2(sm, 7.7))); float a = atan(c.y, c.x)*1.59155, f = floor(a*1.6 + sm*9.), t = fract(a*1.6 + sm*9.), r = length(c), l = q*(.16 + .62*has(vec2(f, sm*17.)))*(1. - .75*abs(t - .5)*2.*has(vec2(f + 4., sm))); return smoothstep(l - .012, l + .012, r); }
`;
export function matFacciata() {
  return grezzo({
    uniforms: STR_U,
    vertexShader: VERT_BASE + /* glsl */ `in vec3 position; in vec4 aN, aD, aF; out vec3 vP; flat out vec3 vN; flat out vec4 vD; flat out vec3 vI; out float vU; void main(){ vP = position; vN = aN.xyz; vD = aD; vU = aF.x; vI = aF.yzw; gl_Position = projectionMatrix*(viewMatrix*vec4(position, 1.)); }`,
    fragmentShader: COMUNE + STRATO + VETRO + /* glsl */ `in vec3 vP; flat in vec3 vN; flat in vec4 vD; flat in vec3 vI; in float vU; out vec4 o;
uniform vec3 uAlto;
void main(){
  vec3 Ng = normalize(vN), T, B, V = normalize(cameraPosition - vP); vec2 uv; assi(Ng, vP, uv, T, B); int s1 = int(vD.x + .5), s2 = int(vD.y + .5), ti = int(vD.z + .5), fi = int(vD.w + .5); float L = vI.x, id = vI.y; bool neg = vI.z > .5;
  vec4 r1 = texture(tRum, uv*.021 + float(ti)*.13), r2 = texture(tRum, uv*.137 + .37); float ma = r1.r*.62 + r2.r*.38, fy = floor(vP.y/3.3), h = vP.y - fy*3.3, ci = floor(vU); vec3 Tu = abs(Ng.x) > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.); vec3 Vt = vec3(dot(V, Tu), V.y, max(dot(V, Ng), .1)), St = vec3(dot(uSole, Tu), uSole.y, dot(uSole, Ng));
  // apertura che contiene questo punto: x0..x1, y0..y1
  float x0 = 0., x1 = 0., y0 = .9, y1 = 2.4, tipo = 0.; bool ap = false;
  if (neg && fy < .5) { float g = floor((ci + 1.)/6.); x0 = max(0., g*6.); x1 = min(L, g*6. + 5.); y0 = .06; y1 = 2.62; tipo = 1.; ap = L > 5.; if (g < 1.) x0 = .5; if (x1 > L - .5) x1 = L - .5; }
  else if (ci > 0. && ci < L - 1.) { if (fi == 3) { x0 = ci - mod(ci, 6.); x1 = x0 + 5.; } else { float ps = fi == 2 || fi == 4 ? 4. : 3., la = fi == 0 ? 1. : fi == 2 ? 3. : 2.; x0 = 1. + floor((ci - 1.)/ps)*ps; x1 = x0 + la; } x0 = max(x0, 1.); x1 = min(x1, L - 1.); ap = true; }
  vec2 p = vec2(vU - x0, h - y0), dm = vec2(x1 - x0, y1 - y0); ap = ap && p.x > 0. && p.y > 0. && p.x < dm.x && p.y < dm.y; vec4 v = volume(vP, Ng);
  if (!ap) {
    Sup s = leggi(s1, uv); s.alb *= uTin[ti]; float sotto = exp(-max(vP.y, 0.)*.9), oc = 1., m = smoothstep(.735, .765, ma + sotto*.1 + (s.alb.g - .4)*.12); if (m > .01) { s = misto(s, leggi(s2, uv), m); oc = 1. - .3*smoothstep(.70, .75, ma)*(1. - m); }
    float st = texture(tRum, vec2(uv.x*.31, vP.y*.012 + .3)).r, st2 = texture(tRum, vec2(uv.x*1.3, vP.y*.03)).g, co = smoothstep(.5, .95, st*.65 + st2*.35)*(.45 + .55*smoothstep(3.3, 1.2, 3.3 - h) + .4*smoothstep(.95, .2, h)); s.alb *= 1. - .62*clamp(co, 0., 1.); s.alb *= mix(vec3(1.), vec3(.40, .37, .30), clamp(sotto*(.5 + r2.g*.9), 0., .9));
    if (tipo < .5 && dm.x > 0.) { float sm = has(vec2(x0 + fy*37., id*3.1)); if (sm < .12 && p.y > dm.y - .1) { float f = smoothstep(1.6, 0., p.y - dm.y)*smoothstep(.6, .0, max(-p.x, p.x - dm.x)); s.alb *= 1. - .88*f*(.6 + .4*r2.r); } if (p.y < 0. && p.y > -.09 && p.x > -.07 && p.x < dm.x + .07) { s.alb = vec3(.30, .29, .27)*(.7 + .5*r2.g); oc = 1.2; } if (p.y < -.09) oc *= 1. - .35*smoothstep(-.35, -.09, p.y); }
    s.alb *= mix(.82, 1.08, r1.g); vec3 N = normalize(T*s.n.x + B*s.n.y + Ng); o = vec4(nebbia(illumina(vP, Ng, N, V, s.alb, mix(s.ru, .95, .4), s.me, oc, v), vP), 1.); return;
  }
  float cel = floor(p.x), sm = has(vec2(x0 + fy*37., id*3.1)), prof = tipo > .5 ? .22 : .17; vec2 q = p - Vt.xy/Vt.z*prof, sole = q + St.xy/max(St.z, .05)*prof; vec3 alb = vec3(.2), em = vec3(0.), N = Ng; float ru = .85, me = 0., oc = .7, inSole = St.z > 0. && sole.x > 0. && sole.x < dm.x && sole.y > 0. && sole.y < dm.y ? 1. : 0.;
  if (q.x < 0. || q.y < 0. || q.x > dm.x || q.y > dm.y) { alb = uTin[ti]*vec3(.30, .29, .27)*(.6 + .6*r2.g); N = q.x < 0. ? Tu : q.x > dm.x ? -Tu : q.y < 0. ? vec3(0., 1., 0.) : vec3(0., -1., 0.); oc = .55; if (q.y < 0.) oc = .9; inSole = 1.; }
  else if (tipo > .5 && sm < .62) { Sup s = leggi(23, vec2(q.x, -q.y)); float gr = smoothstep(.55, .75, ma); s = misto(s, leggi(21, uv), gr*.8); alb = s.alb*mix(vec3(1.), uTin[16 + int(sm*30.)%6]*1.6, .6); N = normalize(T*s.n.x + B*s.n.y + Ng); ru = s.ru; me = s.me*.6; oc = .8; alb *= 1. - .5*exp(-q.y*2.); }
  else if ((tipo > .5 && sm < .8) || (tipo < .5 && sm > .90)) { Sup s = leggi(20, vec2(q.y*1.0, q.x + sm*7.)); float f = fract(q.y/.31 + sm); alb = s.alb*(.5 + .5*has(vec2(floor(q.y/.31 + sm), id))); oc = .8*smoothstep(.0, .07, min(f, 1. - f)); N = normalize(T*s.n.x + B*s.n.y + Ng); if (has(vec2(floor(q.y/.31 + sm), id + 5.)) > .8) { alb *= .06; } }
  else { // serramento con vetri, dietro una stanza buia
    float fr = tipo > .5 ? .06 : .05; vec2 g = vec2(fract(q.x), q.y); float an = tipo > .5 ? min(min(q.x, dm.x - q.x), min(q.y, dm.y - q.y)) : min(min(g.x, 1. - g.x), min(g.y, dm.y - g.y)); if (tipo < .5 && fi != 3 && abs(q.y - dm.y*.62) < .022) an = 0.; if (tipo > .5 && abs(q.y - 2.) < .03) an = 0.; if (tipo > .5 && abs(fract(q.x/2.5 + .5) - .5)*2.5 < .03) an = 0.;
    float sv = has(vec2(cel + x0*3., fy*11. + id)); if (an < fr) { alb = (fi == 3 || tipo > .5 ? vec3(.10, .10, .11) : mix(vec3(.42, .40, .36), vec3(.16, .10, .06), step(.5, has(vec2(id, 9.)))))*(.55 + .6*r2.g); ru = .7; oc = .75; }
    else { float ro = tipo > .5 ? .9 : sv < .42 ? 0. : sv < .8 ? .75 : 1.3; float vt = ro > 0. ? schegge(vec2(g.x, g.y/dm.y), sv, ro) : 1.; if (ro > 1.2) vt = 0.;
      // stanza: raggio dentro una scatola
      vec3 d = -Vt, m = vec3(floor(q.x/4.)*4., 0., 0.); vec3 a = vec3(q.x - m.x, q.y + y0, 0.); float tz = 3.6/max(-d.z, .05), tx = d.x > 0. ? (4. - a.x)/d.x : -a.x/min(d.x, -.001), ty = d.y > 0. ? (3.05 - a.y)/d.y : -a.y/min(d.y, -.001), t = min(tz, min(tx, ty)); vec3 hp = a + d*t; float lu = .20/(1. + hp.z*hp.z*.5); vec3 st = ty <= min(tx, tz) ? (d.y > 0. ? vec3(.30) : vec3(.12, .10, .08)) : mix(vec3(.30, .27, .22), vec3(.20, .26, .27), has(vec2(id, fy))); if (tz < min(tx, ty) && abs(hp.x - 2.) < .45 && hp.y < 2.1) st *= .12; st *= .6 + .6*texture(tRum, hp.xy*.3 + sm).r;
      vec3 den = st*lu*(uCielo*.7 + uOriz*.5)*v.r; if (sm > .985 && tipo < .5) den += st*vec3(1.6, .75, .28)*(1. + .15*sin(uT*7. + sm*90.)); float te = has(vec2(cel + 3., fy + id*7.)); if (te < .2 && tipo < .5) { float bo = .25 + .6*has(vec2(cel, id)) + .1*texture(tRum, vec2(q.x*.9, sm)).r; if (q.y > dm.y*(1. - bo)) den = mix(vec3(.30, .26, .20), vec3(.26, .12, .10), sm)*(.45 + .35*sin(q.x*38. + 3.*r2.r))*(uCielo*.5 + uOriz*.3)*v.r*.5; }
      float nv = Vt.z, F = .05 + .95*pow(1. - nv, 5.); vec3 R = reflect(-V, normalize(Ng + (vec3(r2.r, r2.g, r1.r) - .5)*.035)); vec3 rf = mix(uOriz, uAlto, clamp(R.y*1.5, 0., 1.))*(R.y > -.02 ? 1. : .25)*smoothstep(.1, .5, v.r); float gl = pow(max(dot(R, uSole), 0.), 900.)*30. + pow(max(dot(R, uSole), 0.), 60.)*.5; float su = .10 + .35*smoothstep(.4, 1., r2.g) + .3*exp(-g.y*5.);
      if (gl > .01) rf += uSoleC*gl*ombra(vP, Ng); vec3 vet = mix(den*.75, vec3(.33, .31, .27)*(uCielo*.6 + uOriz*.4)*v.r, su*.5) + rf*F*1.3; o = vec4(nebbia(mix(den, vet, vt), vP), 1.); return; }
  }
  if (inSole < .5) { vec4 w = v; vec3 c = illumina(vP - uSole*0., Ng, N, V, alb, ru, me, oc, vec4(min(v.r, .0014), v.gba)); c += alb*(mix(uTerra, uCielo, N.y*.5 + .5)*v.r)*oc; o = vec4(nebbia(c, vP), 1.); }
  else o = vec4(nebbia(illumina(vP, Ng, N, V, alb, ru, me, oc, v), vP), 1.);
}`,
  });
}

// ---------------------------------------------------------------- infissi dei palazzi visitabili: telai e schegge veri, si vede dentro
export function matInfissi() {
  return grezzo({
    side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { uVicino: { value: 42 } },
    vertexShader: VERT_BASE + /* glsl */ `in vec3 position; in vec4 aN, aD; in vec2 aU; out vec3 vP; flat out vec3 vN; flat out vec4 vD; out vec2 vU; void main(){ vP = position; vN = aN.xyz; vD = aD; vU = aU; gl_Position = projectionMatrix*(viewMatrix*vec4(position, 1.)); }`,
    fragmentShader: COMUNE + VETRO + /* glsl */ `in vec3 vP; flat in vec3 vN; flat in vec4 vD; in vec2 vU; out vec4 o; uniform float uVicino;
void main(){
  float d = distance(cameraPosition, vP), sm = vD.y/255., sm2 = vD.z/255.; bool fuori = gl_FrontFacing; int ti = int(vD.x + .5); vec3 Ng = normalize(vN)*(fuori ? 1. : -1.), V = normalize(cameraPosition - vP); float al = vD.w*.01, nero = fuori ? smoothstep(uVicino - 5., uVicino, d) : 0.;
  vec4 r2 = texture(tRum, vU*.23 + sm); float an = ti == 1 ? min(vU.y, al - vU.y) : min(min(vU.x, 1. - vU.x), min(vU.y, al - vU.y)), fr = ti == 1 ? .07 : .05; if (ti == 0 && sm2 > .5 && abs(vU.y - al*.62) < .02) an = 0.; vec3 alb = vec3(0.); float a = 0.;
  if (ti == 3) { if (nero < .5) discard; o = vec4(nebbia(vec3(.004), vP), 1.); return; }
  if (an < fr) { alb = (ti == 1 ? vec3(.10, .10, .11) : mix(vec3(.42, .40, .36), vec3(.17, .11, .065), step(.5, sm2)))*(.5 + .7*r2.g); vec4 v = volume(vP, Ng); o = vec4(nebbia(illumina(vP, Ng, Ng, V, alb, .75, 0., .9, v), vP), 1.); return; }
  float ro = ti == 1 ? (sm < .75 ? 1.3 : .9) : sm < .22 ? 0. : sm < .62 ? .8 : 1.3; if (ro < 1.2) a = ro > 0. ? schegge(vec2(vU.x, vU.y/al), sm, ro) : 1.;
  if (a < .5 && nero < .5) discard; vec4 v = volume(vP, Ng); vec3 c = vec3(.004);
  if (a > .5) { float su = .22 + .5*smoothstep(.45, 1., r2.g) + .3*exp(-vU.y*4.); vec3 R = reflect(-V, Ng); float nv = max(dot(V, Ng), .0), F = .06 + .94*pow(1. - nv, 5.); c = vec3(.30, .28, .24)*su*((uCielo*.5 + uOriz*.5)*max(v.r, volume(vP, -Ng).r*.6) + v.gba) + riflesso(R)*F*v.r; if (uTorC.r > 0. || uNL > 0) c += illumina(vP, Ng, Ng, V, vec3(.25)*su, .25, 0., 1., vec4(0.)); a = mix(su*.75 + F*.6, 1., nero); } else a = 1.;
  o = vec4(nebbia(c, vP), clamp(a, 0., 1.));
#ifdef NITIDO
  if (o.a < fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))))) discard;
#endif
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
  o = vec4(mix(c, colNeb(r), exp(-h*uNeb.w)), 1.);
}`,
  });
}

// ---------------------------------------------------------------- solo profondità (ombre)
export const matProfondita = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: VERT_BASE + 'in vec3 position; void main(){ gl_Position = projectionMatrix*(viewMatrix*vec4(position, 1.)); }', fragmentShader: 'precision lowp float; out vec4 o; void main(){ o = vec4(1.); }' });
export { VERT_BASE, STRATO };
