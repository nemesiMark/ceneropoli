// Dopo la scena: occlusione negli angoli e raggi di luce nella polvere (a metà risoluzione), bagliori, colori finali, grana e danni.
import * as THREE from 'three';
import { U } from './materiali.js';
const VS = 'precision highp float; in vec3 position; out vec2 v; void main(){ v = position.xy*.5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const passo = (fs, uniforms, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: 'precision highp float; precision highp int; precision highp sampler2DShadow; in vec2 v; out vec4 o;\n' + fs, uniforms, depthTest: false, depthWrite: false, ...o });
export class Post {
  constructor(renderer, opz) { this.primo = true; this.r = renderer; this.opz = opz; this.w = this.h = 0; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.q = new THREE.Mesh(g); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q); this.cam = new THREE.Camera(); this.materiali(); }
  materiali() {
    const T = () => ({ value: null }), V2 = () => ({ value: new THREE.Vector2() });
    // copia piccola per l'ombreggiatura di contatto: distanza dall'occhio, con il segno meno sulle foglie (il loro alfa non supera 0,99: vedi natura.js). Una lettura sola al posto di due
    this.mZ = passo(/* glsl */ `uniform sampler2D tD, tS; uniform vec2 uPz; void main(){ float z = uPz.y/(texelFetch(tD, ivec2(gl_FragCoord.xy)*2, 0).r*2. - 1. + uPz.x); o = vec4(texture(tS, v).a < .994 ? -z : z, 0., 0., 1.); }`, { tD: T(), tS: T(), uPz: V2() });
    this.mAO = passo(/* glsl */ `uniform sampler2D tD, tZ; uniform mat4 uPi, uVi; uniform vec4 uPr; uniform vec2 uPx; uniform vec3 uCam, uSole; uniform sampler2DShadow tOmA; uniform mat4 uOmA; uniform float uTi, uRag; uniform int uVol;
vec3 pos(vec2 u){ float d = texture(tD, u).r; vec4 p = uPi*vec4(u*2. - 1., d*2. - 1., 1.); return p.xyz/p.w; }
vec3 posZ(vec2 u, float z){ return vec3((u*2. - 1.)/uPr.xy*z, -z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  float d0 = texelFetch(tD, ivec2(gl_FragCoord.xy)*2, 0).r; // sempre lo stesso punto dei quattro, come in mZ: se i due passaggi scelgono punti diversi, sul terreno compaiono righe scure
#ifdef AO
  vec3 P = d0 >= 1. ? vec3((v*2. - 1.)/uPr.xy*300., -300.) : posZ(v, abs(texelFetch(tZ, ivec2(gl_FragCoord.xy), 0).r));
#else
  vec3 P = d0 >= 1. ? vec3((v*2. - 1.)/uPr.xy*300., -300.) : pos(v);
#endif
  float z = -P.z, ao = 1., g = ign(gl_FragCoord.xy), nz = clamp(z/200., 0., 1.);
#ifdef AO
  if (d0 < .9999 && d0 > .06) { vec2 e = vec2(uPx.x, 0.), g2 = vec2(0., uPx.y); vec3 r = posZ(v + e, abs(texture(tZ, v + e).r)), l = posZ(v - e, abs(texture(tZ, v - e).r)), t = posZ(v + g2, abs(texture(tZ, v + g2).r)), b = posZ(v - g2, abs(texture(tZ, v - g2).r)); P = posZ(v, abs(texture(tZ, v).r)); vec3 dx = abs(r.z - P.z) < abs(l.z - P.z) ? r - P : P - l, dy = abs(t.z - P.z) < abs(b.z - P.z) ? t - P : P - b, N = normalize(cross(dx, dy)); float R = uRag, rs = min(R*uPr.y*.5/z, .22), s = 0.; if (rs > uPx.y*1.5) {
    vec2 lz = vec2(textureSize(tZ, 0)); for (int i = 0; i < CAMPIONI; i++) { float a = (float(i) + g)/float(CAMPIONI), an = a*6.2832*3. + g*6.2832; vec2 u = v + vec2(cos(an)*uPr.x/uPr.y, sin(an))*rs*(a*.9 + .06); ivec2 iu = clamp(ivec2(u*lz), ivec2(0), ivec2(lz) - 1); u = (vec2(iu) + .5)/lz; float zu = texelFetch(tZ, iu, 0).r; /* posizione e distanza prese nello stesso punto, altrimenti il terreno si fa ombra da solo a righe */ vec3 Q = posZ(u, abs(zu)) - P; float vv = dot(Q, Q), vn = dot(Q, N), f = max(R*R - vv, 0.); s += f*f*f*max((vn - .012 - z*.0012)/(.02 + vv), 0.)*(zu < 0. ? .18 : 1.); } // le foglie sono sottili e lasciano passare la luce: fanno poca ombra, e quella dentro la chioma è già nel modello
    ao = mix(max(0., 1. - s*2.6/(pow(R, 6.)*float(CAMPIONI))*1.35), 1., texture(tZ, v).r < 0. ? .55 : 0.); } }
#endif
  float vo = 0.;
#ifdef VOL
  { vec3 W = (uVi*vec4(P, 1.)).xyz, D = W - uCam; float L = length(D), m = min(L, 46.); D /= L; vec3 a = (uOmA*vec4(uCam, 1.)).xyz, k = (uOmA*vec4(D, 0.)).xyz; float st = m/float(PASSI), t = st*g, tr = 0.; for (int i = 0; i < PASSI; i++) { vec3 p = a + k*t; tr += texture(tOmA, p)*exp(-t*.022); t += st; } vo = tr*st*.03; float c = dot(D, uSole); vo *= .16 + .84*pow(c*.5 + .5, 5.); }
#endif
  float e = nz*255.; o = vec4(ao, sqrt(clamp(vo*.5, 0., 1.)), floor(e)/255., fract(e));
}`, { tD: T(), tZ: T(), uPi: { value: new THREE.Matrix4() }, uVi: { value: new THREE.Matrix4() }, uPr: { value: new THREE.Vector4() }, uPx: V2(), uCam: { value: new THREE.Vector3() }, uSole: U.uSole, tOmA: U.tOmA, uOmA: U.uOmA, uTi: U.uT, uRag: { value: 0.85 }, uVol: { value: 1 } }, { defines: { CAMPIONI: this.opz.ao || 8, PASSI: this.opz.raggi || 10, ...(this.opz.ao ? { AO: 1 } : {}), ...(this.opz.raggi ? { VOL: 1 } : {}) } });
    this.mSf = passo(/* glsl */ `uniform sampler2D t; uniform vec2 uD; float zz(vec4 c){ return c.z + c.w/255.; }
void main(){ vec4 c = texture(t, v); float z = zz(c), w = .28; vec2 s = c.xy*w; for (int i = 1; i < 4; i++) for (int k = -1; k < 2; k += 2) { vec4 q = texture(t, v + uD*float(i*k)); float p = (.24 - float(i)*.05)*max(0., 1. - abs(zz(q) - z)*(90./(z*22. + .12))); s += q.xy*p; w += p; } o = vec4(s/w, c.zw); }`, { t: T(), uD: V2() });
    const SAFE = 'vec3 sicuro(vec3 c){ return vec3(c.x < 1e4 ? clamp(c.x, 0., 60.) : 0., c.y < 1e4 ? clamp(c.y, 0., 60.) : 0., c.z < 1e4 ? clamp(c.z, 0., 60.) : 0.); }\n';
    // luminosità media della scena (in logaritmo), smorzata nel tempo: serve all'esposizione automatica
    this.mLum = passo(SAFE + /* glsl */ `uniform sampler2D t, tP; uniform float uE, uT, uK, uS; uniform vec4 uC;
float has(vec2 p){ vec3 a = fract(vec3(p.xyx)*.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y)*a.z); }
void main(){ float s = 0., w = 0.; for (int j = 0; j < 9; j++) for (int i = 0; i < 14; i++) { vec2 g = vec2(float(i), float(j)), u = (g + vec2(has(g + fract(uT)*61.), has(g + fract(uT)*37. + 9.)))/vec2(14., 9.), c = u - .5; float p = exp(-dot(c, c)*5.); s += p*log(.004 + min(dot(sicuro(texture(t, u).rgb), vec3(.25, .65, .1))*uE, 3.)); w += p; }
  float m = exp(s/w), k = clamp(pow(uC.x/m, uC.y), uC.z, uC.w), v0 = texture(tP, vec2(.5)).r; k = uS > .5 || !(v0 > .01) ? k : mix(v0, k, uK*(k < v0 ? 2.2 : 1.)); o = vec4(k, m, 0., 1.); }`, { t: T(), tP: T(), uE: { value: 1 }, uT: U.uT, uK: { value: 1 }, uS: { value: 1 }, uC: { value: new THREE.Vector4(0.19, 0.6, 0.55, 2.4) } });
    this.mGiu = passo(SAFE + /* glsl */ `uniform sampler2D t; uniform vec2 uP; uniform float uPrimo; vec3 l(vec2 d){ vec3 c = sicuro(texture(t, v + d*uP).rgb); return uPrimo > 0. ? c/(1. + max(c.r, max(c.g, c.b))*.25) : c; }
void main(){ vec3 c = l(vec2(0.))*4. + l(vec2(-1., -1.)) + l(vec2(1., -1.)) + l(vec2(-1., 1.)) + l(vec2(1., 1.)); c /= 8.; if (uPrimo > 0.) { c /= max(.05, 1. - max(c.r, max(c.g, c.b))*.25); float m = max(c.r, max(c.g, c.b)); c *= max(0., m - uPrimo)/max(m, .001); } o = vec4(c, 1.); }`, { t: T(), uP: V2(), uPrimo: { value: 0 } });
    this.mSu = passo(/* glsl */ `uniform sampler2D t; uniform vec2 uP; void main(){ vec3 c = texture(t, v).rgb*4.; c += (texture(t, v + vec2(uP.x, 0.)).rgb + texture(t, v - vec2(uP.x, 0.)).rgb + texture(t, v + vec2(0., uP.y)).rgb + texture(t, v - vec2(0., uP.y)).rgb)*2.; c += texture(t, v + uP).rgb + texture(t, v - uP).rgb + texture(t, v + vec2(uP.x, -uP.y)).rgb + texture(t, v + vec2(-uP.x, uP.y)).rgb; o = vec4(c/16., 1.); }`, { t: T(), uP: V2() }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.mFin = passo(SAFE + /* glsl */ `uniform sampler2D t, tB, tA, tL, tD; uniform vec3 uSoleC, uBotta; uniform float uE, uT, uVisore, uAs, uAC, uVolK, uFerita, uBuio, uGrana, uSat, uLampo; uniform vec2 uPx, uPz;
#ifdef META
vec4 meta(){ // occlusione e raggi sono a metà risoluzione: si prendono dai quattro punti vicini con la stessa profondità, così i contorni restano netti
  float d = texture(tD, v).r, z = d >= 1. ? 1. : clamp(uPz.y/(d*2. - 1. + uPz.x)/200., 0., 1.), w = 0.; vec2 n = vec2(textureSize(tA, 0)), p = v*n - .5, f = fract(p); ivec2 b = ivec2(floor(p)), m = ivec2(n) - 1; vec4 s = vec4(0.);
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { vec4 c = texelFetch(tA, clamp(b + ivec2(i, j), ivec2(0), m), 0); float e = abs(c.z + c.w/255. - z)/(z + .004), q = (i == 0 ? 1. - f.x : f.x)*(j == 0 ? 1. - f.y : f.y)/(.0008 + e*e) + 1e-5; s += c*q; w += q; } return s/w; }
#endif
vec3 aces(vec3 x){ x *= .78; mat3 a = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), b = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602); x = a*x; x = (x*(x + .0245786) - .000090537)/(x*(.983729*x + .4329510) + .238081); return clamp(b*x, 0., 1.); }
float has(vec2 p){ vec3 a = fract(vec3(p.xyx)*.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y)*a.z); }
void main(){
  vec2 c = v - .5; float r = length(c*vec2(uAs, 1.)); vec2 k = c*(uAC*(.3 + r*2.)); vec3 q = sicuro(vec3(texture(t, v + k).r, texture(t, v).g, texture(t, v - k).b));
#ifdef META
  vec4 a = meta(); float ao = a.x, l = dot(q, vec3(.3, .6, .1))*uE; q *= mix(ao, 1., clamp(l*.16, 0., .55)); q += uSoleC*a.y*a.y*2.*uVolK;
#endif
  q += texture(tB, v).rgb*.055; q *= uE*texture(tL, vec2(.5)).r; q *= 1. - smoothstep(.35, 1.25, r)*.5;
  if (uVisore > 0.) { float g = dot(q, vec3(.35, .5, .3))*3.4; g = g/(1. + g*.55) + .012; g *= .90 + .10*sin(gl_FragCoord.y*1.7); float oc = smoothstep(.62, .50, length(c*vec2(min(uAs, 1.5), 1.)*.98)); q = mix(q, vec3(.13, .95, .30)*g*oc, uVisore); } q += uLampo*vec3(1., .96, .9);
  float lu = dot(q, vec3(.2126, .7152, .0722)); q = mix(vec3(lu), q, uSat); q = aces(q); q = mix(q, q*q*(3. - 2.*q), .12); q = mix(q, q*vec3(.96, 1.0, 1.035), 1. - smoothstep(.0, .5, lu)); q = pow(max(q, 0.), vec3(1./2.2));
  float f = uFerita*smoothstep(.25, .95, r + .08*sin(uT*5.)); q = mix(q, vec3(lu*.25 + .16, .012, .01), clamp(f, 0., .85)); if (uBotta.z > 0.) { float an = atan(c.y, c.x*uAs) - uBotta.x; an = abs(atan(sin(an), cos(an))); q = mix(q, vec3(.55, .02, .01), uBotta.z*smoothstep(.75, .1, an)*smoothstep(.22, .62, r)*.75); }
  q *= 1. - uBuio; q += (has(gl_FragCoord.xy + fract(uT)*vec2(311., 173.)) - .5)*uGrana*(1.15 - min(lu, .95)); o = vec4(q, 1.);
}`, { t: T(), tB: T(), tA: T(), tL: T(), tD: T(), uPz: V2(), uVisore: { value: 0 }, uSoleC: U.uSoleC, uBotta: { value: new THREE.Vector3() }, uE: { value: 1 }, uT: U.uT, uAs: { value: 1 }, uAC: { value: 0.0014 }, uVolK: { value: 1 }, uFerita: { value: 0 }, uBuio: { value: 0 }, uGrana: { value: 0.045 }, uSat: { value: 0.9 }, uLampo: { value: 0 }, uPx: V2() }, { defines: this.opz.ao || this.opz.raggi ? { META: 1 } : {} });
  }
  misura(w, h) { // w, h: pixel della scena
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.butta(); const HF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; this.scena = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.opz.msaa, depthTexture: d, depthBuffer: true, stencilBuffer: false, generateMipmaps: false });
    if (this.opz.ao || this.opz.raggi) { const a = () => new THREE.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); this.ao = a(); this.ao2 = a(); if (this.opz.ao) this.zeta = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: this.r.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); }
    this.bl = []; let bw = w >> 1, bh = h >> 1; for (let i = 0; i < 6 && bh > 8; i++) { this.bl.push(new THREE.WebGLRenderTarget(bw, bh, HF)); bw >>= 1; bh >>= 1; }
  }
  butta() { for (const t of [this.scena, this.ao, this.ao2, this.zeta, ...(this.bl || [])]) { t?.depthTexture?.dispose(); t?.dispose(); } }
  fai(m, dove) { this.q.material = m; this.r.setRenderTarget(dove); this.r.render(this.sc, this.cam); }
  finisci(cam, dt = 0.016) {
    const r = this.r, ac = r.autoClear; r.autoClear = false;
    if (this.ao) { const u = this.mAO.uniforms; u.tD.value = this.scena.depthTexture; if (this.zeta) { const z = this.mZ.uniforms, p = cam.projectionMatrix.elements; z.tD.value = this.scena.depthTexture; z.tS.value = this.scena.texture; z.uPz.value.set(p[10], p[14]); this.fai(this.mZ, this.zeta); u.tZ.value = this.zeta.texture; } u.uPi.value.copy(cam.projectionMatrixInverse); u.uVi.value.copy(cam.matrixWorld); const p = cam.projectionMatrix.elements; u.uPr.value.set(p[0], p[5], 0, 0); u.uPx.value.set(2 / this.w, 2 / this.h); u.uCam.value.copy(cam.position); this.fai(this.mAO, this.ao); const s = this.mSf.uniforms; s.t.value = this.ao.texture; s.uD.value.set(2 / this.w, 0); this.fai(this.mSf, this.ao2); s.t.value = this.ao2.texture; s.uD.value.set(0, 2 / this.h); this.fai(this.mSf, this.ao); }
    const g = this.mGiu.uniforms; let src = this.scena.texture, w = this.w, h = this.h; for (let i = 0; i < this.bl.length; i++) { g.t.value = src; g.uP.value.set(1 / w, 1 / h); g.uPrimo.value = i ? 0 : 0.0001 + 0.9 / this.mFin.uniforms.uE.value; this.fai(this.mGiu, this.bl[i]); src = this.bl[i].texture; w = this.bl[i].width; h = this.bl[i].height; }
    if (!this.lu) this.lu = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }));
    { const u = this.mLum.uniforms, [a, b] = this.lu; u.t.value = this.scena.texture; u.tP.value = a.texture; u.uE.value = this.mFin.uniforms.uE.value; u.uK.value = 1 - Math.exp(-Math.min(dt, 1) * 1.5); u.uS.value = this.primo || dt > 1 ? 1 : 0; this.primo = false; this.fai(this.mLum, b); this.lu = [b, a]; }
    const s = this.mSu.uniforms; for (let i = this.bl.length - 1; i > 0; i--) { s.t.value = this.bl[i].texture; s.uP.value.set(1 / this.bl[i].width, 1 / this.bl[i].height); this.fai(this.mSu, this.bl[i - 1]); }
    const f = this.mFin.uniforms; f.t.value = this.scena.texture; f.tB.value = this.bl[0].texture; f.tL.value = this.lu[0].texture; if (this.ao) { const p = cam.projectionMatrix.elements; f.tA.value = this.ao.texture; f.tD.value = this.scena.depthTexture; f.uPz.value.set(p[10], p[14]); } f.uAs.value = this.w / this.h; this.fai(this.mFin, null); r.autoClear = ac;
  }
}
