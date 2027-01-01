// Palazzi montati con i moduli fatti in Blender (assets/palazzi): caricamento, scelta di che cosa disegnare, shader.
// Ogni modulo ha quattro livelli di dettaglio: 0 da vicino, 1 a media distanza, 2 da lontano, 3 in fondo alla via. Dove vanno le copie lo decide js/facciate.js (M.moduli, divise nei gruppi M.facce).
import * as THREE from 'three';
import { MODULI, TI, P, BRUCIATA, PANNELLI, SOTTO } from './facciate.js';
import { SQUARCI, CUMULI } from './squarci.js';
import { NORM } from './lati.js';
import { ST, TINTE } from './strati.js';
import { COMUNE, STRATO, PARETE, VERT_BASE, STR_U, grezzo, vicinanza } from './materiali.js';

const NL = 4, NT = MODULI.length, NOMI = MODULI.map(([n]) => n), PRIMO = TI[SQUARCI[0].nome];
const VICINO = 24, VICINO_SQUARCI = 34, MEDIO = 50, MEDIO_SQUARCI = 78, LONTANO = 170; // metri: fin dove si usano il livello 0, il livello 1 (squarci e macerie tengono il dettaglio più a lungo) e il livello 2. Valgono con 1125 punti in altezza: motore.js adatta «dist» alla risoluzione
const PASSO = 1.5, GIRO = 0.14; // le liste si rifanno quando chi guarda si sposta di 1,5 m o gira di 8 gradi: finché non succede, un margine uguale tiene dentro quello che può comparire
const SPORGENTI = NOMI.filter((n) => /^(bal|portone|vetrina|ingresso)/.test(n)).map((n) => TI[n]); // si vedono di profilo anche da dietro la facciata
const OMBRE = NOMI.filter((n) => /^(bal|portone|vetrina|ingresso|servizio|corn|parapetto|casotto|comignolo|aria|serbatoio|scala)/.test(n)).concat([...SQUARCI, ...CUMULI].map((q) => q.nome)).map((n) => TI[n]); // fanno ombra nella mappa grande; le pareti piane le mette geometria.js

// ---------------------------------------------------------------- shader
const catena = (l, f) => l.map(f).join(' else ');
// legge la copia (stessi campi di Copie in facciate.js) e porta il punto nel mondo (come nelMondo). Restituisce false se la copia non mostra questa parte del modulo
const COPIA = /* glsl */ `
in vec4 aP; in uvec4 aC; in uint aF; uniform uvec2 uVisti;
int mat, tipo, ed, k, su; uint parti, seme; float sp; vec2 n, r; vec3 pm, pw;
vec2 norma(int k){ return k == 0 ? vec2(0., 1.) : k == 1 ? vec2(1., 0.) : k == 2 ? vec2(0., -1.) : vec2(-1., 0.); }
bool copia(){
  int w = int(aP.w + .5), parte = (w >> 7) & 63, vis = int((aF >> 16) & 63u); mat = w & 127; su = w >> 13; parti = aC.w >> 16;
  if (vis > 0 && (((vis < 33 ? uVisti.x >> (vis - 1) : uVisti.y >> (vis - 33)) & 1u) == 0u)) parti |= ${P.stanza}u; // palazzo visitabile con l'interno non disegnato: dietro le finestre c'è la stanza finta
  if (parte > 32 ? ((parti >> (parte - 33)) & 1u) == 1u : parte > 0 && ((parti >> (parte - 1)) & 1u) == 0u) return false;
  tipo = int(aC.w & 127u); ed = int((aC.w >> 7) & 511u); k = int((aC.z >> 17) & 3u); sp = ((aC.z >> 19) & 1u) == 1u ? -1. : 1.; seme = aC.z >> 20; n = norma(k); r = vec2(n.y, -n.x); pm = aP.xyz/2048.;
  uint taglio = aF >> 22; float a = pm.x*float(aC.x >> 19)/512.*sp; if ((taglio & 1u) == 1u && pm.x < .02) a -= pm.z; if ((taglio & 2u) == 2u && pm.x > 2.98) a += pm.z;
  pw = vec3(float(aC.x & 0x7ffffu)/512. - 256. + r.x*a + n.x*pm.z, float(aC.z & 0x1ffffu)/1024. - ${SOTTO}. + pm.y*float(aC.y >> 19)/512., float(aC.y & 0x7ffffu)/512. - 256. + r.y*a + n.y*pm.z); return true;
}
`;
const VERT = VERT_BASE + COPIA + /* glsl */ `
in vec4 aN; uniform highp sampler2D tEd; uniform float uLargo[64]; uniform vec3 cameraPosition;
out vec4 vR, vN; out vec3 vL, vF; flat out ivec4 vD; flat out vec4 vT, vK;
#define ED(i) texelFetch(tEd, ivec2(ed, i), 0)
void main(){
  if (!copia()) { gl_Position = vec4(0., 0., 2., 1.); return; }
  gl_Position = projectionMatrix*(viewMatrix*vec4(pw, 1.)); gl_Position.z -= float(su)*5e-7*gl_Position.w; // livello 3: finestre e fasce sono appoggiate al muro, qui passano davanti (9 cm a 170 m, 36 cm a 340 m)
  vec3 N = vec3(aN.xy, 1. - abs(aN.x) - abs(aN.y)); if (N.z < 0.) N.xy = (1. - abs(N.yx))*vec2(N.x < 0. ? -1. : 1., N.y < 0. ? -1. : 1.); N.x *= sp;
  vN = vec4(normalize(vec3(r.x*N.x + n.x*N.z, N.y, r.y*N.x + n.y*N.z)), aN.z);
  float W = uLargo[tipo], a = clamp(pm.x/W, 0., 1.), b = clamp(pm.y/3.3, 0., 1.); vec4 fu = vec4(float(aF & 15u), float((aF >> 4) & 15u), float((aF >> 8) & 15u), float((aF >> 12) & 15u))/15.;
  vR = vec4(pw - cameraPosition, max(aN.w, mix(mix(fu.x, fu.y, a), mix(fu.w, fu.z, a), b))); vL = pm;
  vF = pw; if (((aF >> 16) & 63u) == 0u && tipo < ${TI.zoccolo}) { float d = max(0., .05 - pm.z); vF.xz += n*d; } // palazzo chiuso: dentro il vano la luce è quella che c'è davanti alla facciata
  int s = mat; ${catena(Object.entries(PANNELLI), ([m, [q, su, giu]]) => `if (s == ${m}) s = (parti & ${q}u) != 0u ? ${su} : ${giu || `(parti & ${P.assi}u) != 0u ? 20 : (parti & ${P.vetri}u) != 0u ? 104 : 112`};`)}
  vec4 e3 = ED(3); vD = ivec4(1, s, s, int(e3.w)); vec3 c = vec3(1.); // vD: genere (0 parete, 1 superficie, 2 vernice, 3 vetro, 4 stanza finta, 5 stoffa), strato, secondo strato, tinta del muro
  if (s > 99) {
    if (s == 100) { vec4 q = ED(0); vD.xyz = ivec3(0, int(q.w), int(ED(2).w)); c = q.rgb; } else if (s == 101) vD.yz = ivec2(int(ED(2).w));
    else if (s == 102) { vec4 q = ED(1); vD.yz = ivec2(int(q.w)); c = q.rgb; } else if (s == 103) { vD.x = 2; c = ED(2).rgb; } else if (s == 104) vD.xy = ivec2(3, k); else if (s == 105) vD.xy = ivec2(4, k);
    else if (s == 106) { vD.x = 2; c = e3.rgb; } else if (s == 107) { vD.x = 2; c = ED(4).rgb; } else if (s == 108) { vD.yz = ivec2(${ST.ruggine}); c = vec3(.6, .6, .62); } else if (s == 109) { vD.x = 5; c = ED(5).rgb; }
    else if (s == 110) { vD.yz = ivec2(${ST.intonaco}); c = vec3(.75, .82, .66); } else if (s == 111) { vD.yz = ivec2(${ST.intonaco}); c = vec3(.95, .68, .55); } else if (s == 113) { vD.yz = ivec2(${ST.cemento}); c = vec3(1.35, 1.32, 1.25); } else { vD.x = 2; c = vec3(.008); }
  }
  vT = vec4(c, float(seme & 2047u)/2048.); vK = vec4(W, sp, float(tipo), (seme & ${BRUCIATA}u) != 0u && tipo < ${TI.vetrina3} ? 1. : 0.);
}`;
const FRAM = COMUNE + STRATO + PARETE + /* glsl */ `
in vec4 vR, vN; in vec3 vL, vF; flat in ivec4 vD; flat in vec4 vT, vK; out vec4 o; uniform vec3 uAlto;
// stanza finta dietro una finestra: il raggio attraversa una scatola. q = punto sulla finestra, d = direzione (destra, alto, dentro), W = larghezza del modulo, sm = seme
vec3 stanza(vec2 q, vec3 d, float W, float sm, float cielo){
  float L = max(W, 3.6), Q = 3.2 + 1.8*fract(sm*7.3), tz = Q/max(d.z, .03); vec2 a = vec2(q.x - min(0., W*.5 - 1.8), clamp(q.y, .03, 3.)); float tx = d.x > 0. ? (L - a.x)/max(d.x, .001) : a.x/max(-d.x, .001), ty = d.y > 0. ? (3.03 - a.y)/max(d.y, .001) : a.y/max(-d.y, .001), t = min(tz, min(tx, ty)); vec3 h = vec3(a, 0.) + d*t;
  vec3 st = ty <= min(tx, tz) ? (d.y > 0. ? vec3(.30) : vec3(.12, .10, .08)) : mix(vec3(.30, .27, .21), vec3(.19, .25, .26), fract(sm*41.)); st *= .55 + .7*texture(tRum, (tz <= tx ? h.xy : h.zy)*.21 + sm).r;
  if (tz < min(tx, ty)) { if (abs(h.x - L*(.25 + .5*fract(sm*13.))) < .45 && h.y < 2.08) st *= .10; else if (abs(h.x - L*fract(sm*29.)) < .65 && h.y < .8 + fract(sm*53.)) st *= .3; } // in fondo una porta e un mobile
  float lu = .22/(1. + h.z*h.z*.45); vec3 c = st*lu*(uCielo*.7 + uOriz*.5)*cielo; if (sm > .987) c += st*vec3(1.6, .75, .28)*(1. + .15*sin(uT*7. + sm*900.));
  if (uTorC.r > 0.) { float w = length(vR.xyz) + t, z = dot(normalize(vR.xyz), uTorD); if (z > .76) c += st*uTorC*(ss(.76, .9, z)*.32 + ss(.9, .985, z)*.9)*max(d.z, .2)/(1. + w*w*.035)*.32; }
  return c;
}
void main(){
  vec3 V = -normalize(vR.xyz), vP = vR.xyz + cameraPosition, Ng = vN.xyz, T, B; float l2 = dot(Ng, Ng); Ng = l2 > 1e-6 ? Ng*((gl_FrontFacing ? vK.y : -vK.y)*inversesqrt(l2)) : vec3(0., 1., 0.); vec2 uv; assi(Ng, vP, uv, T, B);
  int g = vD.x; float fu = vR.w; vec4 r1 = texture(tRum, uv*.021 + float(vD.w)*.13), r2 = texture(tRum, uv*.137 + .37);
  if (vK.w > .5) fu = max(fu, vL.z < -.04 ? .7 : .92*ss(.88, 0., vL.y - 2.4)*ss(.45, 0., max(.5 - vL.x, vL.x - vK.x + .5))*step(2.38, vL.y)); // il fumo è uscito dalla finestra
  if (g == 3 || g == 4) {
    float si = vK.y; vec2 n = vD.y == 0 ? vec2(0., 1.) : vD.y == 1 ? vec2(1., 0.) : vD.y == 2 ? vec2(0., -1.) : vec2(-1., 0.); vec3 d = vec3(dot(-V.xz, vec2(n.y, -n.x))*si, -V.y, dot(V.xz, n)); vec4 v = volume(vF, vec3(n.x, 0., n.y)); vec3 c = d.z > .01 ? stanza(vL.xy, d, vK.x, vT.w, v.r) : vec3(.004);
    if (g == 3) { // vetro sporco: da fuori riflette il cielo, da dentro lascia passare la luce
      float su = clamp(.12 + .42*smoothstep(.35, 1., r2.g) + .3*exp(-max(vL.y - .95, 0.)*4.), 0., 1.); vec3 luce = uCielo*.6 + uOriz*.4;
      if (d.z > .01) { float F = .05 + .95*pow(1. - min(d.z, 1.), 5.); vec3 R = reflect(-V, normalize(Ng + (vec3(r2.r, r2.g, r1.r) - .5)*.035)); float gl = pow(max(dot(R, uSole), 0.), 900.)*30. + pow(max(dot(R, uSole), 0.), 60.)*.5; vec3 rf = mix(uOriz, uAlto, clamp(R.y*1.5, 0., 1.))*(R.y > -.02 ? 1. : .25)*smoothstep(.1, .5, v.r); if (gl > .01) rf += uSoleC*gl*ombra(vP, Ng); c = mix(c*.75, vec3(.33, .31, .27)*luce*v.r, su*.5) + rf*F*1.3; }
      else c = vec3(.34, .32, .28)*(.35 + su)*luce*v.r;
      if (uTorC.r > 0. || uNL > 0) c += illumina(vP, Ng, Ng, V, vec3(.25)*su, .25, 0., 1., vec4(0.)); c *= 1. - .85*clamp(fu*1.3, 0., 1.);
    }
    o = vec4(nebbia(c, vP), 1.); return;
  }
  float oc = vN.w; Sup s;
  if (g == 0) { s = leggi(vD.y, uv); intero(s, vD.y, r1); parete(s, oc, vD.z, vT.rgb, uv, vP, r1, r2, fu); }
  else {
    float co = abs(Ng.y) < .5 ? colature(uv, vP.y, fract(vP.y/3.3)*3.3) : 0.;
    if (g == 1) { s = leggi(vD.y, uv); s.alb *= vT.rgb*mix(.74, 1.1, r2.g); if (vD.y < 12 || vD.y > 19) { s.alb *= 1. - .5*co; if (Ng.y > .5) s.alb *= .62 + .4*r1.r; } }
    else if (g == 2) { float q = r2.g*.5 + texture(tRum, uv*.9 + vT.w).r*.5, m = vT.r > .02 ? smoothstep(.70, .76, q) : 0.; s = Sup(mix(vT.rgb*(.55 + .55*q)*(1. - .5*co), vec3(.12, .095, .075)*(.6 + .8*r1.g), m), vec2(0.), mix(.55, .9, m), 0.); } // vernice che si sfoglia
    else s = Sup(vT.rgb*(.5 + .6*r2.g)*(.86 + .14*sin(vL.x*38. + r1.r*9.))*(1. - .4*co), vec2(0.), .95, 0.);
    annerisci(s, fu, r1, r2);
  }
  vec2 n2 = s.n; vec4 v = volume(vF, Ng + (T*n2.x + B*n2.y)*1.1); if (Ng.y > .8 && v.r > .2) { float w = uBagnato*smoothstep(.25, .5, v.r); s.alb *= 1. - .38*w; s.ru *= 1. - .3*w; }
  vec3 N = normalize(T*n2.x + B*n2.y + Ng*sqrt(max(.05, 1. - dot(n2, n2)))); o = vec4(nebbia(illumina(vP, Ng, N, V, s.alb, s.ru, s.me, oc, v), vP), 1.);
}`;

// ---------------------------------------------------------------- caricamento e liste
const libera = function () { this.array = null; }, GRANDE = new THREE.Sphere(new THREE.Vector3(), 1e5);
const legato = (b, da) => [new THREE.InterleavedBufferAttribute(b, 4, da * 5), new THREE.InterleavedBufferAttribute(b, 1, da * 5 + 4)];
export class Palazzi {
  constructor(M, bin, info, orizzonte) {
    this.orizzonte = orizzonte; this.dist = 1; this.gruppo = new THREE.Group(); this.gruppo.matrixAutoUpdate = false; this.uVisti = { value: new THREE.Vector2() }; this.visto = new Uint8Array(512); this.bit = [0, 0]; this.numero = new Map(M.vis.map((e, i) => [e.id, i])); this.conta = { copie: 0, chiamate: 0, triangoli: 0 };
    const nv = info.vertici, I = Uint32Array.from(new Uint16Array(bin, nv * 12, info.indici)), liv = (this.liv = NOMI.map((n) => info.moduli[n].liv)); for (const m of liv) for (const [v0, , i0, ni] of m) for (let i = i0; i < i0 + ni; i++) I[i] += v0;
    this.comuni = { aP: new THREE.BufferAttribute(new Int16Array(bin, 0, nv * 4), 4), aN: new THREE.BufferAttribute(new Int8Array(bin, nv * 8, nv * 4), 4, true), indice: new THREE.BufferAttribute(I, 1) }; for (const a of Object.values(this.comuni)) a.onUpload(libera);
    this.ordina(M, info); this.riga = this.colori(M);
    const largo = new Float32Array(64).fill(3); NOMI.forEach((n, i) => { largo[i] = info.moduli[n].largo; });
    this.mat = grezzo({ side: THREE.DoubleSide, uniforms: { ...STR_U, tEd: { value: this.riga }, uLargo: { value: largo }, uVisti: this.uVisti }, vertexShader: VERT, fragmentShader: FRAM });
    this.matOmbra = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uVisti: { value: new THREE.Vector2() } }, vertexShader: VERT_BASE + COPIA + 'void main(){ gl_Position = copia() ? projectionMatrix*(viewMatrix*vec4(pw, 1.)) : vec4(0., 0., 2., 1.); }', fragmentShader: 'precision lowp float; out vec4 o; void main(){ o = vec4(1.); }' });
    // una mesh per ogni modulo e livello, prima tutte quelle vicine: così la scheda grafica scarta presto quello che resta coperto
    this.buf = new THREE.InstancedInterleavedBuffer(new Uint32Array(this.n * 5), 5, 1); this.buf.setUsage(THREE.DynamicDrawUsage); this.mesh = []; this.quella = new Uint16Array(NT * NL); // quella: un modulo senza livello 3 usa la mesh del livello 2
    for (let l = 0; l < NL; l++) for (let t = 0; t < NT; t++) { const c = l * NT + t, v = liv[t][l]; this.quella[c] = v ? c : c - NT; this.mesh.push(v?.[3] ? this.crea(t, l, this.mat, this.gruppo) : null); }
    this.prima = { x: 1e9, y: 0, z: 0, av: new THREE.Vector3(), al: new THREE.Vector3(), fov: 0, aspetto: 0 };
  }
  crea(t, l, mat, dove) { const g = new THREE.InstancedBufferGeometry(), [, , i0, ni] = this.liv[t][l], { aP, aN, indice } = this.comuni; g.setAttribute('aP', aP); g.setAttribute('aN', aN); g.setIndex(indice); g.setDrawRange(i0, ni); g.boundingSphere = GRANDE; g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.userData.da = -1; dove.add(m); return m; }
  lega(m, b, da, n) { if (m.userData.da !== da) { const [c, f] = legato(b, da); m.geometry.setAttribute('aC', c); m.geometry.setAttribute('aF', f); m.userData.da = da; } m.geometry.instanceCount = n; m.visible = true; }
  // copie in ordine di modulo dentro ogni gruppo, con centro e raggio; per ogni gruppo i tratti di copie uguali
  ordina(M, info) {
    const v = M.moduli.d, n = (this.n = M.moduli.n), d = (this.d = new Uint32Array(n * 5)), F = M.facce, ng = F.length, c = (this.centri = new Float32Array(n * 4)), tipo = (this.tipo = new Uint8Array(n)), tr = [], f32 = () => new Float32Array(ng), g = (this.g = { n: ng, x: f32(), y: f32(), z: f32(), r: f32(), o: f32(), su: f32(), piano: f32(), sporge: f32(), rotto: new Uint8Array(ng), k: new Int8Array(ng), interno: new Uint8Array(ng), ed: new Uint16Array(ng), da: new Uint32Array(ng), a: new Uint32Array(ng), t0: new Uint32Array(ng), t1: new Uint32Array(ng) }), sporge = new Set(SPORGENTI);
    F.forEach((f, i) => {
      g.x[i] = f.x; g.y[i] = f.y; g.z[i] = f.z; g.r[i] = f.r; g.o[i] = f.o; g.su[i] = f.su; g.k[i] = f.k; g.interno[i] = f.interno; g.ed[i] = f.e; g.da[i] = f.da; g.a[i] = f.a; g.t0[i] = tr.length / 3; g.piano[i] = -1e9; g.sporge[i] = 0.06; const o = []; for (let j = f.da; j < f.a; j++) o.push(j); o.sort((a, b) => (v[a * 5 + 3] & 127) - (v[b * 5 + 3] & 127) || a - b);
      o.forEach((j, q) => {
        const m = f.da + q, i5 = m * 5; for (let w = 0; w < 5; w++) d[i5 + w] = v[j * 5 + w]; const t = (tipo[m] = d[i5 + 3] & 127); if (q && tipo[m - 1] === t) tr[tr.length - 1] = m + 1; else tr.push(t, m, m + 1); if (sporge.has(t)) g.sporge[i] = 0.35; if (t >= PRIMO) g.rotto[i] = 1;
        const { da, a } = info.moduli[NOMI[t]], k = (d[i5 + 2] >>> 17) & 3, [nx, nz] = NORM[k], sx = (d[i5] >>> 19) / 512, sy = (d[i5 + 1] >>> 19) / 512, X = (d[i5] & 0x7ffff) / 512 - 256, Z = (d[i5 + 1] & 0x7ffff) / 512 - 256, u = (da[0] + a[0]) / 2 * sx * ((d[i5 + 2] >>> 19) & 1 ? -1 : 1), w = (da[2] + a[2]) / 2;
        c[m * 4] = X + nz * u + nx * w; c[m * 4 + 1] = (d[i5 + 2] & 0x1ffff) / 1024 - SOTTO + (da[1] + a[1]) / 2 * sy; c[m * 4 + 2] = Z - nx * u + nz * w; c[m * 4 + 3] = Math.hypot((a[0] - da[0]) * sx, (a[1] - da[1]) * sy, a[2] - da[2]) / 2; if (f.k >= 0) g.piano[i] = Math.max(g.piano[i], NORM[f.k][0] * X + NORM[f.k][1] * Z);
      }); g.t1[i] = tr.length / 3;
    });
    this.tratti = Uint32Array.from(tr); this.quale = new Uint8Array(n); this.conti = new Uint32Array(NT * NL); this.pos = new Uint32Array(NT * NL); this.scelti = new Uint16Array(ng); this.modo = new Uint8Array(ng); this.piani = new Float32Array(12);
  }
  colori(M) { // una colonna per palazzo: colori e superfici scelti in facciate.js
    const d = new Float32Array(512 * 6 * 4), riga = (id, r, q) => d.set(q, (r * 512 + id) * 4); for (const e of [...M.edifici, ...M.oltre]) if (e) { const c = e.colori; riga(e.id, 0, [...TINTE[e.tinta], ST[e.stile[0]]]); riga(e.id, 1, [...c.cornice.slice(1), c.cornice[0]]); riga(e.id, 2, [...c.infisso, ST[e.stile[1]]]); riga(e.id, 3, [...c.stecche, e.tinta]); riga(e.id, 4, [...c.insegna, 0]); riga(e.id, 5, [...c.stoffa, 0]); }
    const t = new THREE.DataTexture(d, 512, 6, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
  }
  ombre(scena) { // copie ferme di tutti i pezzi che sporgono, per la mappa grande delle ombre
    const si = new Uint8Array(NT), quante = new Uint32Array(NT), da = new Uint32Array(NT); for (const t of OMBRE) si[t] = 1; let n = 0; for (let j = 0; j < this.n; j++) if (si[this.tipo[j]]) quante[this.tipo[j]]++; for (let t = 0; t < NT; t++) { da[t] = n; n += quante[t]; }
    const a = new Uint32Array(n * 5), q = da.slice(); for (let j = 0; j < this.n; j++) { const t = this.tipo[j]; if (si[t]) a.set(this.d.subarray(j * 5, j * 5 + 5), q[t]++ * 5); } const b = new THREE.InstancedInterleavedBuffer(a, 5, 1); for (let t = 0; t < NT; t++) if (quante[t]) this.lega(this.crea(t, this.liv[t][2][3] ? 2 : 1, this.matOmbra, scena), b, da[t], quante[t]);
  }
  aggiorna(cam, interni) { // interni: [{ e, vicino }]. Restituisce vero se ha rifatto le liste
    let nuovo = false; for (const { e, vicino } of interni) { const s = vicino ? 1 : 0; if (this.visto[e.id] !== s) { this.visto[e.id] = s; this.orizzonte.apri(e, vicino); const i = this.numero.get(e.id); this.bit[i >> 5] = (this.bit[i >> 5] ^ (1 << (i & 31))) >>> 0; nuovo = true; } } if (nuovo) this.uVisti.value.set(...this.bit);
    const p = cam.position, w = cam.matrixWorld.elements, u = this.prima, C = Math.cos(GIRO); if (!nuovo && (p.x - u.x) ** 2 + (p.y - u.y) ** 2 + (p.z - u.z) ** 2 < PASSO * PASSO && -w[8] * u.av.x - w[9] * u.av.y - w[10] * u.av.z > C && w[4] * u.al.x + w[5] * u.al.y + w[6] * u.al.z > C && Math.abs(cam.fov - u.fov) < 1 && cam.aspect === u.aspetto) return false;
    u.x = p.x; u.y = p.y; u.z = p.z; u.av.set(-w[8], -w[9], -w[10]); u.al.set(w[4], w[5], w[6]); u.fov = cam.fov; u.aspetto = cam.aspect; this.lista(cam); return true;
  }
  lista(cam) {
    const { g, d, centri, tipo, tratti, quale, conti, pos, scelti, modo, visto, quella, piani: q } = this, w = cam.matrixWorld.elements, px = cam.position.x, py = cam.position.y, pz = cam.position.z, zoom = vicinanza(cam) / this.dist, O = this.orizzonte.da(cam.position), hv = cam.fov * Math.PI / 360, hh = Math.atan(Math.tan(hv) * cam.aspect) + GIRO;
    for (let i = 0; i < 4; i++) { const o = i < 2 ? 0 : 4, a = i < 2 ? hh : hv + GIRO, c = Math.cos(a) * (i & 1 ? -1 : 1), s = -Math.sin(a); for (let j = 0; j < 3; j++) q[i * 3 + j] = w[o + j] * c + w[8 + j] * s; } // quattro piani del campo visivo, allargati del margine
    const fuori = (x, y, z, r) => x * q[0] + y * q[1] + z * q[2] < -r || x * q[3] + y * q[4] + z * q[5] < -r || x * q[6] + y * q[7] + z * q[8] < -r || x * q[9] + y * q[10] + z * q[11] < -r;
    conti.fill(0); let ns = 0; for (let i = 0; i < g.n; i++) {
      const dentro = visto[g.ed[i]], k = g.k[i]; if (g.interno[i] && !dentro) continue; const x = g.x[i] - px, y = g.y[i] - py, z = g.z[i] - pz, r = g.r[i] + PASSO; if (fuori(x, y, z, r)) continue; const l = Math.sqrt(x * x + y * y + z * z);
      if (k >= 0 && !dentro && NORM[k][0] * px + NORM[k][1] * pz < g.piano[i] - 1.6 - g.sporge[i] * l) continue; // la facciata guarda dall'altra parte
      if (O.coperto(g.x[i], g.z[i], g.o[i], g.su[i])) continue;
      const da = (l - r) * zoom, a = (l + r) * zoom, m = da > LONTANO ? 3 : da > (g.rotto[i] ? MEDIO_SQUARCI : MEDIO) ? 2 : da > VICINO_SQUARCI && a < MEDIO ? 1 : NL; scelti[ns] = i; modo[ns++] = m; // NL: gruppo a cavallo di due distanze, si sceglie copia per copia
      if (m < NL) for (let t = g.t0[i]; t < g.t1[i]; t++) conti[quella[m * NT + tratti[t * 3]]] += tratti[t * 3 + 2] - tratti[t * 3 + 1];
      else for (let j = g.da[i], c = j * 4; j < g.a[i]; j++, c += 4) { const X = centri[c] - px, Y = centri[c + 1] - py, Z = centri[c + 2] - pz, R = centri[c + 3]; if (fuori(X, Y, Z, R + PASSO) || O.coperto(centri[c], centri[c + 2], R, centri[c + 1] + R)) { quale[j] = NL; continue; } const v = (Math.sqrt(X * X + Y * Y + Z * Z) - R) * zoom, rotto = tipo[j] >= PRIMO, h = v < (rotto ? VICINO_SQUARCI : VICINO) ? 0 : v < (rotto ? MEDIO_SQUARCI : MEDIO) ? 1 : 2; quale[j] = h; conti[h * NT + tipo[j]]++; }
    }
    let n = 0; for (let i = 0; i < NT * NL; i++) { if (!this.mesh[i]) conti[i] = 0; pos[i] = n; n += conti[i]; } const o = this.buf.array;
    for (let s = 0; s < ns; s++) {
      const i = scelti[s], m = modo[s]; if (m < NL) for (let t = g.t0[i]; t < g.t1[i]; t++) { const c = quella[m * NT + tratti[t * 3]]; if (!conti[c]) continue; const da = tratti[t * 3 + 1], a = tratti[t * 3 + 2]; let e = pos[c] * 5; for (let j = da * 5; j < a * 5; j++) o[e++] = d[j]; pos[c] += a - da; }
      else for (let j = g.da[i]; j < g.a[i]; j++) { if (quale[j] === NL) continue; const c = quale[j] * NT + tipo[j]; if (!conti[c]) continue; const e = pos[c]++ * 5, b = j * 5; o[e] = d[b]; o[e + 1] = d[b + 1]; o[e + 2] = d[b + 2]; o[e + 3] = d[b + 3]; o[e + 4] = d[b + 4]; }
    }
    this.buf.clearUpdateRanges(); if (n) { this.buf.addUpdateRange(0, n * 5); this.buf.needsUpdate = true; }
    const T = this.conta; T.copie = n; T.chiamate = T.triangoli = 0; for (let i = 0; i < NT * NL; i++) { const m = this.mesh[i]; if (!m) continue; const c = conti[i]; if (c) { this.lega(m, this.buf, pos[i] - c, c); T.chiamate++; T.triangoli += c * m.geometry.drawRange.count / 3; } else m.visible = false; }
  }
}
