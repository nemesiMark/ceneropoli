// Alberi, piante e oggetti all'aperto fatti in Blender (raccolta assets/esterni): materiale e ombre.
// Le foglie hanno una luce propria, perché il sole le attraversa. Cortecce, legno, stoffa e cemento usano quella comune.
import * as THREE from 'three';
import { U, COMUNE, VERT_BASE, grezzo } from './materiali.js';
import { TINTE_EST } from './strati.js';
// tNR: solo il ritaglio degli strati con le foglie; uStrR: a quale posto di tNR sta ogni strato
export const NAT_U = { tNA: { value: null }, tNT: { value: null }, tNR: { value: null }, uStrR: { value: new Int32Array(32) }, uLatoN: { value: 1024 }, uPrima: { value: 0 }, uRit: { value: 0 }, uVi: { value: 1 }, uTinN: { value: TINTE_EST.map((c) => new THREE.Vector4(...c)) } };
// aD: ombra, quanto si muove col vento (oggetti: usura dello spigolo), momento del movimento (oggetti: tinta), luce che attraversa.
// iX.z negativo = oggetto di esterni.py: resta fermo e i suoi due valori centrali sono usura e tinta.
// iX.w: distanza a cui questo livello di dettaglio lascia il posto al successivo (positiva) o lo prende dal precedente (negativa); 0 = sempre pieno
const VERT = /* glsl */ `in vec3 position; in vec4 aN, aD, iP, iQ, iX; in vec2 aUv;
vec3 rot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
vec3 posto(){
  vec3 p = rot(iQ, position*iP.w) + iP.xyz; float v = aD.y*iX.z; if (v < .004 || int(aN.w + .5) >= uPrima) return p;
  float f = aD.z*6.283 + iP.x*.9 + iP.z*1.3, r = .5 + .5*sin(uT*.37 + iP.x*.045 + iP.z*.061)*sin(uT*.13 + iP.z*.03);
  return p + (vec3(sin(uT*1.15 + f) + .4*sin(uT*2.7 + f*1.7), .3*sin(uT*1.9 + f*1.3), cos(uT*.95 + f*.8) + .4*sin(uT*2.3 + f*2.1))*(.035 + .10*r) + vec3(.05*r, 0., .03*r))*v;
}
`;
const RIT = /* glsl */ `bool ritaglio(int s){ return s < 32 && ((uRit >> s) & 1) == 1; }\n`;
export function matNatura() {
  return grezzo({
    side: THREE.DoubleSide, alphaToCoverage: true, uniforms: NAT_U,
    vertexShader: VERT_BASE + 'uniform float uT, uVi; uniform int uPrima; uniform vec3 cameraPosition;' + VERT + /* glsl */ `out vec3 vP, vN; out vec2 vU; out vec4 vD; flat out int vS; flat out vec4 vX;
void main(){
  vP = posto(); vN = rot(iQ, aN.xyz/127.); vU = aUv; vD = aD; vS = int(aN.w + .5); float T = abs(iX.w), w = clamp((T - distance(cameraPosition, iP.xyz)*uVi)/max(.12*T, .01), 0., 1.);
  vX = vec4(iX.y, iP.y, iX.w == 0. ? 1. : iX.w > 0. ? w : 2. + w, iX.z < 0. ? 1. : 0.); gl_Position = projectionMatrix*(viewMatrix*vec4(vP, 1.)); if ((iX.w > 0. && w <= 0.) || (iX.w < 0. && w >= 1.)) gl_Position = vec4(2., 2., 2., 1.);
}`,
    fragmentShader: COMUNE + /* glsl */ `uniform sampler2DArray tNA, tNT, tNR; uniform float uLatoN; uniform int uPrima, uRit, uStrR[32]; uniform vec4 uTinN[16]; in vec3 vP, vN; in vec2 vU; in vec4 vD; flat in int vS; flat in vec4 vX; out vec4 o;
` + RIT + /* glsl */ `
// luce di una foglia: il sole la illumina da davanti e la attraversa da dietro
vec3 foglia(vec3 P, vec3 Ng, vec3 N, vec3 V, vec3 alb, float ru, float oc, vec4 v){
  vec3 tr = alb*vec3(1.15, 1.2, .55), c = vec3(0.); float a = max(ru*ru, .06), nv = max(dot(N, V), 0.);
  if (v.r > .0015) { float nl = dot(N, uSole), s = ombra(P, dot(Ng, uSole) < 0. ? -Ng : Ng); if (s > 0.) c += (brdf(N, V, uSole, alb, vec3(.035), a) + tr*(.40*max(-nl, 0.) + .22*max(.5 - abs(nl), 0.) + .5*pow(max(-dot(V, uSole), 0.), 5.)))*uSoleC*s*mix(.5, 1., oc); }
  c += (alb*(mix(uTerra, uCielo, N.y*.38 + .56)*v.r + v.gba + uMin) + riflesso(reflect(-V, N))*v.r*(.012 + .10*pow(1. - nv, 5.))*(1.2 - ru))*oc;
  if (uTorC.r > 0.) { vec3 L = uTorP - P; float d = length(L); L /= d; float k = dot(-L, uTorD); if (k > .74) { float s = smoothstep(.76, .9, k)*.32 + smoothstep(.9, .985, k)*.9; c += alb*(max(dot(N, L), 0.)*.75 + .22)*uTorC*s/(1. + d*d*.035); } }
  for (int i = 0; i < uNL; i++) { vec3 L = uLP[i].xyz - P; float d2 = dot(L, L), r = uLP[i].w; if (d2 < r*r) { float w = q2(1. - q2(d2/(r*r))); L *= inversesqrt(d2); c += alb*(max(dot(N, L), 0.)*.75 + .22)*uLC[i]*w/(d2 + .35); } }
  return c;
}
void main(){
  float h = fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); if (vX.z < 1.5 ? h >= vX.z : h < vX.z - 2.) discard; // passaggio tra due livelli di dettaglio, a retino
  bool rit = ritaglio(vS); vec2 dx = dFdx(vU), dy = dFdy(vU); float a = 1., mip = .5*log2(max(max(dot(dx, dx), dot(dy, dy))*uLatoN*uLatoN, 1.)); 
  if (rit) { // da vicino il bordo è netto. Da lontano si prova in quattro posti dentro il punto, con un'immagine più fine: la media dice quanto del punto è coperto, così le foglie piccole non si fondono in una macchia
    vec3 s = vec3(vU, float(uStrR[vS])); float al = textureLod(tNR, s, max(mip - .4, 0.)).r, sfu = fwidth(al); if (al < .02) discard; a = clamp((al - .45)/max(sfu, .001) + .5, 0., 1.);
    if (mip > .4 && al < .985) { float n = mix(3.2, 1., ss(3., 6.5, mip)), q = 0.; for (int i = 0; i < 4; i++) { vec2 g = i == 0 ? vec2(.125, .375) : i == 1 ? vec2(-.375, .125) : i == 2 ? vec2(.375, -.125) : vec2(-.125, -.375); q += clamp((textureLod(tNR, vec3(s.xy + dx*g.x + dy*g.y, s.z), mip - 1.4).r - .45)*n + .45, 0., 1.); } a = mix(a, q*.25, ss(.4, 1.4, mip)); if (a < .97) a += (h - .5)*.24*ss(.03, .3, a); }
    if (a < .05) discard;
  }
  // colore e rilievo si leggono solo dove la foglia c'è. Le foglie fanno a meno del filtro per le viste di taglio, che costa fino a otto letture
  vec4 c; vec3 t, s3 = vec3(vU, float(vS)); if (rit) { c = textureLod(tNA, s3, max(mip - .4, 0.)); t = textureLod(tNT, s3, max(mip - 1., 0.)).xyz; } else { c = textureGrad(tNA, s3, dx, dy); t = textureGrad(tNT, s3, dx, dy).xyz; }
  vec3 V = normalize(cameraPosition - vP), Ng = normalize(vN), dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 d1 = dx, d2 = dy, n = t.xy*2. - 1.; float tra = vD.w; if (tra < .5 && !gl_FrontFacing) Ng = -Ng;
  vec3 a1 = cross(dp2, Ng), a2 = cross(Ng, dp1), T = a1*d1.x + a2*d2.x, B = a1*d1.y + a2*d2.y; float m = max(dot(T, T), dot(B, B)); vec3 N = m > 0. ? normalize((T*n.x - B*n.y)*inversesqrt(m) + Ng*sqrt(max(.05, 1. - dot(n, n)))) : Ng;
  vec4 r = texture(tRum, vP.xz*.11 + vP.y*.07), r2 = texture(tRum, vP.xz*.9 + vP.y*.6); vec3 alb = c.rgb; float ru = t.z, oc = vD.x, su = max(vP.y - vX.y, 0.); vec4 v = volume(vP, N*.8); vec3 col;
  if (tra >= .5) {
    float g = fract(vX.x*7.31); alb *= mix(vec3(1.12, 1., .78), vec3(.86, .98, .90), vX.x)*(.80 + .34*g); alb = mix(alb, dot(alb, vec3(.36))*vec3(1.28, .98, .58), ss(.62, .95, r2.r*.6 + r.g*.4)*.62); // foglie secche a chiazze
    alb = mix(alb, vec3(.27, .255, .23), ss(.1, .9, Ng.y)*(.10 + .22*ss(.4, .9, r.g))); alb *= mix(1., .62, exp(-su*3.2)*.8); // cenere sopra, terra in basso
    col = foglia(vP, Ng, N, V, alb, ru, oc, v);
  } else {
    if (vS >= uPrima || vX.w > .5) { vec4 q = uTinN[int(vD.z*255. + .5) & 15]; alb *= q.rgb; ru *= q.w; alb *= .84 + .32*vX.x; alb = mix(alb, alb*1.55 + .02, vD.y*(.35 + .65*r2.g)); if (!gl_FrontFacing) oc *= .65; // spigoli consumati; il rovescio di teli e lamiere è più scuro
      alb *= mix(vec3(1.), vec3(.55, .48, .38), exp(-su*2.6)*ss(.15, .75, r2.r)*.75); }
    else { alb *= .82 + .36*vX.x; if (!rit) alb = mix(alb, alb*vec3(.52, .70, .34) + vec3(.004, .010, .002), exp(-su*.75)*ss(.42, .78, r.g*.7 + r2.g*.3)*.8); } // muschio alla base dei tronchi
    float w = uBagnato*smoothstep(.25, .5, v.r)*smoothstep(.2, .8, Ng.y); alb *= mix(vec3(1.), vec3(.66, .61, .53), smoothstep(.45, 1., r.r)*.6)*(1. - .3*w); alb = mix(alb, vec3(.34, .32, .29), smoothstep(.55, .95, Ng.y)*smoothstep(.45, .9, r.g)*.45*(1. - w)); ru *= 1. - .35*w;
    col = illumina(vP, Ng, N, V, alb, clamp(ru, .08, 1.), 0., oc, v);
  }
  o = vec4(nebbia(col, vP), tra >= .5 ? min(a, .99) : a); // foglie: mai sopra 0,99, così js/post.js le riconosce. Con meno di 0,97 la scheda grafica toglie un campione su sedici e si vede una griglia
#ifdef NITIDO
  if (o.a < h) discard;
#endif
}`,
  });
}
// ombre: citta = mappa grande, dove un rametto è più sottile di un punto; lì il ritaglio diventa una probabilità
export const matNatProf = (citta) => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, side: THREE.DoubleSide, defines: citta ? { CITTA: 1 } : {}, uniforms: { uT: U.uT, tNR: NAT_U.tNR, uStrR: NAT_U.uStrR, uRit: NAT_U.uRit, uPrima: NAT_U.uPrima },
  vertexShader: VERT_BASE + 'uniform float uT; uniform int uPrima;' + VERT + 'out vec2 vU; flat out int vS; void main(){ vU = aUv; vS = int(aN.w + .5); gl_Position = projectionMatrix*(viewMatrix*vec4(posto(), 1.)); }',
  fragmentShader: 'precision highp float; precision highp int; precision highp sampler2DArray; uniform sampler2DArray tNR; uniform int uRit, uStrR[32]; in vec2 vU; flat in int vS; out vec4 o;\n' + RIT + /* glsl */ `
void main(){
  if (ritaglio(vS)) { float a = texture(tNR, vec3(vU, float(uStrR[vS]))).r;
#ifdef CITTA
    vec3 q = fract(vec3(gl_FragCoord.xyx)*.1031); q += dot(q, q.yzx + 33.33); if (a*1.25 < fract((q.x + q.y)*q.z) + .04) discard;
#else
    if (a < .4) discard;
#endif
  }
  o = vec4(1.);
}`,
});
