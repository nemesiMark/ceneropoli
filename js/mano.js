// L'arma in mano: modelli, mani e movimenti (respiro, passo, corsa, mira, rinculo, ricarica, cambio, fendenti, lanci) e vampata.
// Il gioco decide quando fare una cosa; qui si decide come si vede. Assi dell'arma: x = canna, y = alto, z = destra, origine nell'impugnatura.
// Le mani hanno diciassette ossa (dita.js). Dove vanno polso e dita su ogni arma lo dice prese.json, calcolato sulla forma vera delle armi da strumenti/prese.mjs.
import * as THREE from 'three';
import { COMUNE, VERT_BASE, grezzo, U } from './materiali.js';
import { binario, json, texture } from './carica.js';
import { ARMI } from './arsenale.js';
import { BLEND } from './effetti.js';
import { NANG, assi, articola, duali, gomito } from './dita.js';
import { PEZZI, tornisci, tinta } from './pezzi.js';
const v3 = (a = 0, b = 0, c = 0) => new THREE.Vector3(a, b, c), GR = Math.PI / 180, mor = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, lim = (x, a, b) => Math.min(b, Math.max(a, x)), rf = (a, b) => a + Math.random() * (b - a);
const uPA = { value: new THREE.Matrix4() }, uTorA = { value: new THREE.Vector3() }; // torcia sull'arma: più debole, perché l'arma è quasi attaccata alla luce
const uDita = { value: new Float32Array(192) }; // dita e palmi delle due mani, rispetto alla camera: dodici catene di quattro punti con il raggio, per l'ombra di contatto
const CONTATTO = /* glsl */ `uniform vec4 uDita[48];
float contatto(vec3 p, vec3 n, int a, int b){ // quanta luce arriva a un punto vicino alle dita; a e b: catene da non contare
  float o = 1.; for (int k = 0; k < 12; k++) { int i = k*4; if (uDita[i].w <= 0. || k == a || k == b) continue; vec3 m = (uDita[i + 1].xyz + uDita[i + 2].xyz)*.5 - p; if (dot(m, m) > .0081) continue;
    for (int j = i; j < i + 3; j++) { vec4 c = uDita[j], e = uDita[j + 1]; vec3 u = e.xyz - c.xyz, d = p - c.xyz; float t = clamp(dot(d, u)/max(dot(u, u), 1e-6), 0., 1.), r = mix(c.w, e.w, t); d = u*t - d; float l = max(length(d), 1e-4); o *= 1. - .85*clamp(dot(n, d)/l*.85 + .15, 0., 1.)*min(1., r*r/(l*l)); } } return o;
}
`;

// ---------------------------------------------------------------- materiale: colore con maschera del metallo nell'alfa, rilievo e ruvidità
function matArma(tC, tN, o = {}) { // o.libero: nel mondo (ordigni in volo, torrette); o.mani: con le ossa; o.acceso: parte luminosa; o.dita: ombra di contatto delle dita
  return grezzo({
    side: o.mani ? THREE.DoubleSide : THREE.FrontSide, defines: { ...(o.libero ? { LIBERO: 1 } : {}), ...(o.mani ? { MANI: 1 } : {}), ...(o.acceso ? { ACCESO: 1 } : {}), ...(o.dita ? { DITA: 1 } : {}) }, uniforms: { tC: { value: tC }, tN: { value: tN }, uPA, uDita, uAcc: { value: 1 }, uMacchia: { value: 0 }, ...(o.libero ? {} : { uTorC: uTorA }), ...(o.mani ? { uOss: { value: new Float32Array(136) }, uStretto: { value: new Float32Array(8) }, uMano: { value: o.mani === 'S' ? 6 : 0 } } : {}) },
    vertexShader: VERT_BASE + (o.mani && o.dita ? CONTATTO : '') + /* glsl */ `in vec3 position, aN; in vec2 aUv; uniform mat4 modelViewMatrix, uPA; out vec3 vR, vN; out vec2 vU;
#ifdef MANI
in vec4 aOs, aPe; uniform vec4 uOss[34], uStretto[2]; uniform int uMano; out float vO; // uOss: due quaternioni per osso; uStretto: ciò che la mano stringe, un cilindro
#endif
void main(){
  vec3 p = position, n = aN;
#ifdef MANI
  p *= .42; int b0 = int(aOs.x + .5)*2; vec4 q0 = uOss[b0], q = q0*aPe.x, d = uOss[b0 + 1]*aPe.x;
  for (int k = 1; k < 4; k++) { float w = aPe[k]; if (w <= 0.) continue; int b = int(aOs[k] + .5)*2; if (dot(q0, uOss[b]) < 0.) w = -w; q += uOss[b]*w; d += uOss[b + 1]*w; }
  float l = 1./max(length(q), 1e-5); q *= l; d *= l; p += 2.*cross(q.xyz, cross(q.xyz, p) + q.w*p) + 2.*(q.w*d.xyz - d.w*q.xyz + cross(q.xyz, d.xyz)); n += 2.*cross(q.xyz, cross(q.xyz, n) + q.w*n);
#endif
  vec4 m = modelViewMatrix*vec4(p, 1.); mat3 g = transpose(mat3(viewMatrix)); vR = g*m.xyz; vN = g*(mat3(modelViewMatrix)*n); vU = aUv;
#ifdef MANI
  vO = 1.;
#ifdef DITA
  { vec3 N = normalize(vN); int o = int(aOs.x + .5); vO = contatto(vR, N, o < 2 ? -1 : uMano + (o - 2)/3, uMano + 5); if (uStretto[0].w > 0.) { vec3 u = uStretto[1].xyz - uStretto[0].xyz, e = vR - uStretto[0].xyz; e = u*clamp(dot(e, u)/dot(u, u), 0., 1.) - e; float k = max(length(e), 1e-4), r = uStretto[0].w; vO *= 1. - .8*clamp(dot(N, e)/k, 0., 1.)*min(1., r*r/(k*k)); } }
#endif
#endif
#ifdef LIBERO
  gl_Position = projectionMatrix*m;
#else
  gl_Position = uPA*m; gl_Position.z = gl_Position.z*.05 - gl_Position.w*.95; // sempre davanti ai muri
#endif
}`,
    fragmentShader: COMUNE + (o.dita && !o.mani ? CONTATTO : '') + /* glsl */ `uniform sampler2D tC, tN; uniform float uAcc, uMacchia, uEsp; in vec3 vR, vN; in vec2 vU; out vec4 o;
#ifdef MANI
in float vO;
#endif
void main(){
  vec4 c = texture(tC, vU); vec3 t = texture(tN, vU).xyz, Ng = normalize(vN), V = -normalize(vR), dp1 = dFdx(vR), dp2 = dFdy(vR); vec2 d1 = dFdx(vU), d2 = dFdy(vU), n = t.xy*2. - 1.;
  vec3 a1 = cross(dp2, Ng), a2 = cross(Ng, dp1), T = a1*d1.x + a2*d2.x, B = a1*d1.y + a2*d2.y; float m = max(dot(T, T), dot(B, B)); vec3 N = m > 0. ? normalize((T*n.x - B*n.y)*inversesqrt(m) + Ng*sqrt(max(.05, 1. - dot(n, n)))) : Ng;
  float me = clamp((c.a - .502)*2.008, 0., 1.), ru = clamp(t.z, .10, 1.), oc = 1.; vec3 alb = c.rgb;
  if (uMacchia > 0. && uSangue > .5) { float s = texture(tRum, vU*1.7).r*.6 + texture(tRum, vU*5.3).g*.4, k = ss(1.02 - uMacchia*.62, 1.10 - uMacchia*.62, s); alb = mix(alb, vec3(.085, .005, .004), k*.9); ru = mix(ru, .24, k); me *= 1. - k; }
#ifdef MANI
  oc = vO;
#elif defined(DITA)
  oc = contatto(vR, Ng, -1, -1);
#endif
#ifdef LIBERO
  vec3 P = cameraPosition + vR; o = vec4(nebbia(illumina(P, Ng, N, V, alb, ru, me, 1., volume(P, N*.8)), P), 1.);
#else
  vec3 P = cameraPosition + vR*.35; o = vec4(illumina(P, Ng, N, V, alb, ru, me, oc, volume(cameraPosition, N*.35))*(.4 + .6*oc), 1.);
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

// ---------------------------------------------------------------- movimenti a chiavi: [tempo, valori...]. La curva passa per ogni chiave senza fermarsi e non supera mai i valori scritti
function chiavi(t, K, out) {
  let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], u = lim((t - a[0]) / h, 0, 1), z = K[i - 1], c = K[i + 2], u2 = u * u, u3 = u2 * u;
  for (let j = 1; j < a.length; j++) { const d = (b[j] - a[j]) / h, d0 = z ? (a[j] - z[j]) / (a[0] - z[0]) : 0, d2 = c ? (c[j] - b[j]) / (c[0] - b[0]) : 0, m0 = d0 * d > 0 ? 2 * d0 * d / (d0 + d) : 0, m1 = d * d2 > 0 ? 2 * d * d2 / (d + d2) : 0; out[j - 1] = a[j] * (2 * u3 - 3 * u2 + 1) + m0 * h * (u3 - 2 * u2 + u) + b[j] * (3 * u2 - 2 * u3) + m1 * h * (u3 - u2); } return out;
}
const Z6 = [0, 0, 0, 0, 0, 0], Z5 = [0, 0, 0, 0, 0], CORSA_OTT = { pistola: 0.036, mitraglietta: 0.045, assalto: 0.055, pesante: 0.06 };
// ricarica: quando si sente lo scatto dell'otturatore, da 0 (inizio) a 1 (fine). Lo usa anche combattimento.js per il suono
export const SCATTO = { pistola: 0.74, mitraglietta: 0.82, assalto: 0.82, pesante: 0.82 };
// Gesti della ricarica. s: un secondo, misurato in ricariche. arma: [t, destra, alto, avanti, beccheggio, imbardata, rollio]; car: caricatore [t, x, y, z, giro in avanti, giro sul proprio asse];
// S e D: su quale presa stanno le due mani [t, presa]; leva: inizio del tiro, fine del tiro, rilascio, chiusura
const sfila = (s, [ax, ay], v, g = 0, r = 0) => [[0, ...Z5], [.17, ...Z5], [.17 + .13 * s, ax * .055, ay * .055, 0, g, r], [.34, ...v, g * 1.5, r], [.42, ...v, g * 1.5, r], [.54, ax * .062, ay * .062, -.012, g, r], [.595, ax * .014, ay * .014, 0, g * .3, r], [.60 + .075 * s, 0, 0, 0, 0, r], [r ? .60 + .20 * s : .99, ...Z5], [1, ...Z5]];
const alza = (s) => [[0, ...Z6], [.13, -.025, .030, -.02, 13, 9, -17], [.17 + .02 * s, -.026, .031, -.02, 14, 10, -19], [.17 + .13 * s, -.028, .018, -.02, 11, 11, -21], [.42, -.030, .027, -.02, 15, 11, -21], [.60, -.030, .022, -.02, 14, 11, -21], [.60 + .085 * s, -.030, .040, -.02, 17, 11, -19]];
const scatto = (id, s) => { const L = SCATTO[id], q = Math.min(s, (.965 - L) / .19); return [L - .06 * s, L + .07 * q, L + .15 * q, L + .19 * q]; };
const calma = [[.78, -.014, .012, -.012, 5, 5, -8], [.95, ...Z6], [1, ...Z6]];
const lungo = (id, asse, via, giro) => (s, vuoto) => { // fucili con il caricatore sotto: a caricatore vuoto la destra (o la sinistra, sulla mitraglietta) arma l'otturatore
  const l = scatto(id, s), sin = id === 'mitraglietta', su = .605 + .08 * s, car = sfila(s, asse, via, giro); if (!vuoto) return { car, arma: [...alza(s), ...calma], S: [[0, 'S'], [.13, 'C'], [su, 'C'], [.86, 'S']] };
  return { car, leva: l, arma: [...alza(s), [l[0], ...(sin ? [-.022, .022, -.020, 9, 6, -15] : [-.024, .014, -.022, 7, 7, 9])], [l[1], ...(sin ? [-.020, .018, -.036, 11, 5, -17] : [-.026, .010, -.040, 9, 8, 13])], [l[2], ...(sin ? [-.020, .018, -.034, 10, 5, -16] : [-.025, .010, -.037, 9, 8, 12])], [l[3], ...(sin ? [-.017, .015, -.010, 6, 4, -12] : [-.020, .010, -.012, 5, 6, 8])], [1, ...Z6]], ...(sin ? { S: [[0, 'S'], [.13, 'C'], [su, 'C'], [l[0], 'O'], [l[2], 'O'], [1, 'S']] } : { S: [[0, 'S'], [.13, 'C'], [su, 'C'], [Math.min(.79, su + .17), 'S']], D: [[Math.min(.70, l[0] - .07), 'D'], [l[0], 'O'], [l[2], 'O'], [1, 'D']] }) };
};
const BOMBE = [.25, .43, .61], T_CART = .095; // lanciagranate: quando entra ogni granata, e quanto dopo l'inizio del suono si sente il colpo
const GESTI = {
  pistola: (s, vuoto) => { const l = scatto('pistola', s), v = [-.050, -.330, -.12]; return { leva: vuoto ? l : null,
    arma: [[0, ...Z6], [.12, -.030, .045, -.03, 20, 14, -22], [.42, -.034, .042, -.03, 22, 15, -26], [.60, -.034, .038, -.03, 21, 15, -26], [.60 + .085 * s, -.034, .058, -.03, 25, 15, -23], [Math.max(.735, .61 + .09 * s), -.022, .030, -.03, 12, 7, -9], ...(vuoto ? [[l[2], -.018, .024, -.024, 9, 4, -5], [l[3], -.017, .022, -.012, 13, 4, -4]] : []), [1, ...Z6]],
    cade: [[0, ...Z5], [.17, ...Z5], [.17 + .10 * s, -.009, -.034, 0, 0, 0], [.17 + .16 * s, -.026, -.097, 0, 0, 0], [.17 + .26 * s, -.050, -.240, -.010, 6, 0], [Math.max(.40, .17 + .36 * s), -.080, -.480, -.03, 14, 0]],
    car: [[0, ...v, -8, 0], [.41, ...v, -8, 0], [.54, -.016, -.060, -.008, 0, 0], [.595, -.0036, -.0135, 0, 0, 0], [.60 + .075 * s, ...Z5], [1, ...Z5]], S: [[.05, 'S'], [.28, 'C'], [.53, 'C'], [.59, 'B', .15], [.605 + .08 * s, 'B'], [Math.max(.80, .62 + .09 * s), 'S']] }; },
  mitraglietta: lungo('mitraglietta', [.06, -1], [-.078, -.325, -.12], 0), assalto: lungo('assalto', [.10, -.99], [-.090, -.330, -.12], 16), pesante: lungo('pesante', [0, -1], [-.090, -.375, -.13], 0),
  precisione: (s) => ({ car: sfila(s, [0, -1], [-.130, -.390, -.10]), arma: [[0, ...Z6], [.055, -.018, .016, -.022, 6, 5, 6], [.11, -.022, .016, -.034, 8, 6, 9], [.17, -.026, .024, -.022, 11, 9, -6], [.24, -.028, .024, -.02, 12, 11, -18], [.42, -.030, .026, -.02, 14, 11, -20], [.60, -.030, .022, -.02, 13, 11, -20], [.60 + .085 * s, -.028, .038, -.02, 15, 10, -16], [.735, -.022, .018, -.028, 7, 6, 7], [.80, -.020, .014, -.014, 6, 5, 9], [.85, -.018, .012, -.018, 5, 5, 6], [1, ...Z6]],
    D: [[0, 'D'], [.055, 'O'], [.15, 'O'], [.24, 'D'], [.66, 'D'], [.735, 'O'], [.84, 'O'], [.94, 'D']], S: [[.05, 'S'], [.165, 'C'], [.605 + .08 * s, 'C'], [.76, 'S']] }),
  fiamme: (s) => ({ car: sfila(s, [0, -1], [-.080, -.380, -.12], 0, 40), arma: [...alza(s), ...calma], S: [[0, 'S'], [1, 'S']], segue: true }),
  folgore: (s) => ({ car: sfila(s, [0, -1], [-.080, -.390, -.12]), arma: [...alza(s), ...calma], S: [[0, 'S'], [.13, 'C'], [.605 + .08 * s, 'C'], [.80, 'S']] }),
  granate: (s) => { const v = [.10, -.34, -.16, 0, 0], K = [[0, ...v], [.12, ...v]]; for (const t of BOMBE) { const f = t + T_CART * s; K.push([f - .055, .300, .012, -.056, 0, 0], [f, .200, .018, -.0375, 0, 0], [f + .012, .200, .018, -.0375, 0, 0], [f + .012 + (t === BOMBE[2] ? .06 : .045), ...v]); } K.push([1, ...v]);
    return { bombe: K, arma: [[0, ...Z6], [.12, -.030, .026, -.02, 8, 18, -20], [.70, -.034, .028, -.02, 9, 20, -23], [.82, -.022, .030, -.02, 8, 10, -10], [1, ...Z6]], S: [[0, 'S'], [.13, 'P'], [BOMBE[2] + T_CART * s + .02, 'P'], [.90, 'S']] }; },
  pompa: () => ({ arma: [[0, -.045, .035, -.03, 16, 16, -34], [.90, -.045, .035, -.03, 16, 16, -34], [.98, -.044, .040, -.024, 17, 16, -33], [1, -.045, .035, -.03, 16, 16, -34]], bombe: [[0, .185, .002, 0, 0, 0], [.10, .150, -.040, -.012, 0, 0], [.40, .02, -.36, -.10, 0, 0], [.52, .02, -.36, -.10, 0, 0], [.78, .140, -.060, -.020, 14, 0], [.90, .150, -.022, -.002, 18, 0], [1, .185, .002, 0, 0, 0]] }),
};
const D_SPARO = [[.04, 'D'], [.18, 'O'], [.73, 'O'], [.90, 'D']], PERNO_OTT = [.152, .0465, 0], POMELLO = [.137, .027, .036]; // fucile di precisione: la destra riarma dopo ogni colpo
// una mano che non tiene niente: pollice, poi quattro angoli per dito
const APERTA = [0, .25, 0, .1, .1, .05, .08, .2, .12, .08, .02, .22, .14, .12, -.03, .26, .16, .16, -.1, .28, .18];
const mat = () => new THREE.Matrix4(), A = mat(), W = mat(), X1 = mat(), X2 = mat(), X3 = mat(), SPECCHIO = mat().makeScale(1, 1, -1), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q4 = new THREE.Quaternion(), Q5 = new THREE.Quaternion(), EU = new THREE.Euler(0, 0, 0, 'YXZ'), P1 = v3(), P2 = v3(), P3 = v3(), P4 = v3(), UNO = v3(1, 1, 1), ZERO = v3(), AX = v3(1, 0, 0), AY = v3(0, 1, 0), AZ = v3(0, 0, 1), QG = new THREE.Quaternion().setFromAxisAngle(AY, Math.PI / 2);
// lame. A riposo: [destra, alto, avanti, beccheggio, imbardata, rollio, giro sul proprio asse]. Colpi: [t, posto della mano, verso della lama, verso del filo], ognuno come [destra, alto, avanti]
const L_RIPOSO = [0.200, -0.207, 0.451, -21, 0, 17, -36];
const colpo = (...K) => { // le chiavi diventano posto e quaternione; il colpo parte dal riposo e ci torna
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), [x, y, z, b, i, r, g] = L_RIPOSO, r0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(b * GR, i * GR, r * GR, 'YXZ')).multiply(Q1.setFromAxisAngle(AY, g * GR)).multiply(QG), Q = [[0, x, y, z, ...r0.toArray()]];
  for (const [t, p, l, f] of K) { Y.set(l[0], l[1], -l[2]).normalize(); X.set(f[0], f[1], -f[2]); X.addScaledVector(Y, -X.dot(Y)).normalize(); Q.push([t, ...p, ...new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z.crossVectors(X, Y))).toArray()]); }
  Q.push([1, ...Q[0].slice(1)]); for (let k = 1; k < Q.length; k++) if (Q[k][4] * Q[k - 1][4] + Q[k][5] * Q[k - 1][5] + Q[k][6] * Q[k - 1][6] + Q[k][7] * Q[k - 1][7] < 0) for (let j = 4; j < 8; j++) Q[k][j] *= -1; return Q;
};
const DA_DESTRA = colpo([.20, [.20, -.05, .36], [.45, .86, -.25], [-.19, .37, .91]], [.31, [.14, -.07, .47], [.46, .79, .40], [-.35, -.26, .90]], [.40, [.03, -.17, .51], [.23, .76, .61], [-.60, -.39, .70]], [.48, [-.05, -.24, .51], [-.52, .71, .47], [-.41, -.69, .59]], [.57, [-.11, -.31, .45], [-.96, .26, -.03], [-.20, -.64, .74]]);
const DA_SINISTRA = colpo([.22, [-.09, -.05, .37], [-.50, .84, -.22], [.26, .38, .89]], [.32, [-.03, -.07, .48], [-.51, .85, .11], [.18, -.02, .98]], [.40, [.07, -.16, .52], [.31, .81, .49], [-.25, -.43, .87]], [.48, [.15, -.22, .52], [.70, .39, .60], [-.15, -.74, .66]], [.57, [.22, -.31, .45], [.88, .17, .44], [-.31, -.50, .81]]);
const DALL_ALTO = colpo([.24, [.20, .01, .33], [.20, .92, -.35], [-.05, .36, .93]], [.34, [.14, -.03, .47], [.11, .92, .37], [-.06, -.37, .93]], [.42, [.08, -.16, .53], [.03, .67, .74], [-.17, -.72, .67]], [.52, [.03, -.29, .51], [.10, .53, .84], [-.23, -.81, .54]], [.62, [.02, -.33, .47], [.14, .39, .91], [-.37, -.83, .41]]);
const FENDENTI = [DA_DESTRA, DA_SINISTRA], MAZZATE = [DALL_ALTO, DA_DESTRA];
// mano che lancia o posa un oggetto: [t, destra, alto, avanti, beccheggio, imbardata, rollio]
const M_LANCIO = [[0, 0.24, -0.50, 0.30, 10, 0, 0], [0.34, 0.26, -0.10, 0.27, 48, -8, -12], [0.55, 0.12, -0.01, 0.60, -30, 6, 4], [0.72, 0.03, -0.24, 0.62, -78, 14, 10], [1, 0.02, -0.52, 0.46, -96, 16, 10]];
const M_POSA = [[0, 0.14, -0.50, 0.32, 0, 0, 0], [0.30, 0.08, -0.105, 0.40, -4, 6, 2], [0.62, 0.05, -0.17, 0.54, -26, 8, 4], [1, 0.07, -0.60, 0.44, -40, 8, 4]];
const M_SPINGE = [[0, 0, -0.50, 0.28, 8, 0, 0], [0.30, 0, -0.205, 0.36, 6, 0, 0], [0.60, 0, -0.165, 0.58, -10, 0, 0], [1, 0, -0.56, 0.42, -22, 0, 0]]; // difese: due mani aperte che spingono in avanti
const M_KIT = [[0, -0.02, -0.52, 0.34, 0, 0, 0], [0.20, 0.03, -0.17, 0.40, -14, 8, 4], [0.45, 0.02, -0.155, 0.38, -20, 6, 8], [0.75, 0.03, -0.165, 0.38, -16, 9, 3], [1, 0.02, -0.55, 0.34, 0, 4, 0]];

const QU = { D: mat(), S: mat(), C: mat(), O: mat(), P: mat() }; QU.B = QU.C; // di quanto si è mosso, nello spazio dell'arma, il pezzo su cui sta ogni presa: impugnatura, astina, caricatore (C tra le dita, B spinto dal palmo), otturatore, cartuccia
const vuota = () => ({ p: v3(), q: new THREE.Quaternion(), e: v3(), f: 0, s: 0, a: Float32Array.from(APERTA) }), copia = (a, b) => { a.p.copy(b.p); a.q.copy(b.q); a.e.copy(b.e); a.f = b.f; a.s = b.s; a.a.set(b.a); return a; }; // una mano: polso, orientamento, verso del gomito e quanto conta, raggio di ciò che stringe, angoli delle dita
const HD = vuota(), HS = vuota(), HT = vuota(), HU = vuota(), ANG = new Float32Array(NANG), GO = [0, 0, 0], V5 = [0, 0, 0, 0, 0];
const PUNTE = [0.026, 0.022, 0.024, 0.022, 0.020], R_DITA = [[0.013, 0.0115, 0.0105, 0.009], [0.0105, 0.0095, 0.0085, 0.0075]], PALMO = [[5, 0.013], [0.025, 0, 0.014, 0.016], [0.025, 0, -0.018, 0.015], [14, 0.012]]; // per l'ombra di contatto: oltre l'ultima falange, raggi, punti del palmo
const PEZZO = { pompa: 'cartuccia', granate: 'bomba', folgore: 'cella' }, G_OGG = { esca: -Math.PI / 2, siringa: -Math.PI / 2 };
const molla = () => ({ x: 0, v: 0 }), tira = (m, dt, k, c, f = 0) => { const n = Math.max(1, Math.ceil(dt / 0.008)); dt /= n; for (let i = 0; i < n; i++) { m.v += (f - m.x) * k * dt - m.v * c * dt; m.x += m.v * dt; } };
const sposta = (M, c, x, y, z, gz = 0, gx = 0) => { Q5.setFromAxisAngle(AZ, gz); if (gx) Q5.multiply(Q4.setFromAxisAngle(AX, gx)); return M.compose(P4.set(c.x + x, c.y + y, c.z + z), Q5, UNO).multiply(X3.makeTranslation(-c.x, -c.y, -c.z)); }; // spostamento e giri attorno a un perno

export class Mano {
  constructor(motore) {
    this.mot = motore; this.gr = new THREE.Group(); this.gr.matrixAutoUpdate = false; motore.scena.add(this.gr); this.tex = new Map(); this.armi = {}; this.tutte = []; this.lato = motore.q.sup < 1024 ? 512 : 0; this.dita = motore.q.sup >= 1024;
    this.arma = null; this.voluta = null; this.alto = 0; this.mira = 0; this.corsa = 0; this.az = null; this.ric = null; this.fov = 55; this.t = 0; this.dito = 0; this.grill = 0; this.tD = 9; this.ott = 0; this.bloccato = false; this.leva = 9; this.tamb = 0; this.tambV = 0; this.nLama = 0; this.velF = 0; this.accF = 0; this.vampa = 0; this.carica01 = 1; this.nascosta = false; this.sangue = {};
    this.mR = [molla(), molla(), molla(), molla()]; this.mS = [molla(), molla(), molla()]; this.mA = molla(); this.out = [0, 0, 0, 0, 0, 0, 0]; this.vr = [0, 0, 0, 0, 0, 0]; this.tT = 9; this.me = { D: vuota(), S: vuota() }; this.bocca = v3(); this.espelle = v3(); this.rac = { p: v3(), q: new THREE.Quaternion(), dp: v3(), dq: new THREE.Quaternion(), t: 1, visto: -9, modo: null };
  }
  async carica(C) {
    const [bin, info, bm, im, prese] = await Promise.all([binario('assets/armi/armi.bin', C), json('assets/armi/armi.json', C), binario('assets/armi/mani.bin', C), json('assets/armi/mani.json', C), json('assets/armi/prese.json', C)]); this.info = info.armi; const nv = info.vertici, D = new DataView(bin), p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), uv = new Float32Array(nv * 2);
    for (let i = 0; i < nv; i++) { const o = i * 24; for (let c = 0; c < 3; c++) { p[i * 3 + c] = D.getFloat32(o + c * 4, true); n[i * 4 + c] = D.getInt8(o + 12 + c); } uv[i * 2] = D.getFloat32(o + 16, true); uv[i * 2 + 1] = D.getFloat32(o + 20, true); }
    const idx = new Uint32Array(bin.slice(nv * 24, nv * 24 + info.indici * 4)); for (const a of Object.values(info.armi)) for (const q of a.parti) for (let i = 0; i < q.i[1]; i++) idx[q.i[0] + i] += q.v[0];
    this.attr = { position: new THREE.BufferAttribute(p, 3), aN: new THREE.BufferAttribute(n, 4, true), aUv: new THREE.BufferAttribute(uv, 2), i: new THREE.BufferAttribute(idx, 1) };
    // mani: 24 byte per vertice, cioè posizione, normale, trama e quattro ossa con il loro peso
    const vm = im.vertici, dm = new DataView(bm), mP = new Int16Array(vm * 4), mN = new Int8Array(vm * 4), mT = new Uint16Array(vm * 2), mO = new Uint8Array(vm * 4), mW = new Uint8Array(vm * 4), gM = new THREE.BufferGeometry(), J = Float32Array.from(im.J);
    for (let i = 0; i < vm; i++) { const o = i * 24; for (let c = 0; c < 3; c++) { mP[i * 4 + c] = dm.getInt16(o + c * 2, true); mN[i * 4 + c] = dm.getInt8(o + 8 + c); } for (let c = 0; c < 2; c++) mT[i * 2 + c] = dm.getUint16(o + 12 + c * 2, true); for (let c = 0; c < 4; c++) { mO[i * 4 + c] = dm.getUint8(o + 16 + c); mW[i * 4 + c] = dm.getUint8(o + 20 + c); } }
    gM.setIndex(new THREE.BufferAttribute(new Uint16Array(bm.slice(vm * 24, vm * 24 + im.indici * 2)), 1)); for (const [k, d, q, nor] of [['position', mP, 4, true], ['aN', mN, 4, true], ['aUv', mT, 2, true], ['aOs', mO, 4, false], ['aPe', mW, 4, true]]) gM.setAttribute(k, new THREE.BufferAttribute(d, q, nor)); this.ossa = { J, assi: assi(J) }; this.E = v3(...im.E).normalize();
    this.prese = {}; for (const [k, r] of Object.entries(prese)) { const [a, l] = k.split('.'); (this.prese[a] ||= {})[l] = { p: v3(...r.p), q: new THREE.Quaternion(...r.q), a: Float32Array.from(r.a), i: r.i, e: r.e && v3(...r.e).normalize() }; }
    const [tc, tn] = await this.testo('mani'); this.mani = {}; for (const q of ['D', 'S']) this.mani[q] = { m: this.mesh(gM, matArma(tc, tn, { mani: q, dita: this.dita })), Q: new Float32Array(68), P: new Float32Array(51) };
    const gv = new THREE.BufferGeometry(); gv.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); gv.setIndex([0, 1, 2, 0, 2, 3]); this.mV = this.mesh(gv, matVampa()); this.mV.renderOrder = 62; await Promise.all(['pistola', 'piede', 'ordigni'].map((x) => this.prepara(x))); C?.fatto();
  }
  mesh(g, m) { g.boundingSphere = new THREE.Sphere(); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; o.visible = false; this.gr.add(o); this.tutte.push(o); return o; }
  testo(t) { if (!this.tex.has(t)) this.tex.set(t, Promise.all([texture(`assets/armi/${t}c.webp`, true, this.lato), texture(`assets/armi/${t}n.jpg`, false, this.lato)])); return this.tex.get(t); }
  geo(q) { const g = new THREE.BufferGeometry(); for (const k of ['position', 'aN', 'aUv']) g.setAttribute(k, this.attr[k]); g.setIndex(this.attr.i); g.setDrawRange(q.i[0], q.i[1]); g.boundingSphere = new THREE.Sphere(); return g; }
  prepara(id) { // carica le texture e crea le parti di un'arma; si può chiamare più volte
    if (!this.armi[id]) { const a = (this.armi[id] = { pronta: false, parti: {}, pezzo: null, attesa: null }); a.attesa = (async () => { const P = this.info[id].parti; for (const q of P) { const [c, n] = await this.testo(q.tex); a.parti[q.nome] = { m: this.mesh(this.geo(q), matArma(c, n, { acceso: q.nome === 'luce', dita: this.dita })), perno: v3(...q.perno) }; }
      if (id === 'pistola') a.pezzo = this.mesh(a.parti.caricatore.m.geometry, a.parti.caricatore.m.material); // il caricatore vuoto che cade
      if (PEZZO[id]) { const z = PEZZI[PEZZO[id]], f = tornisci(z), stessa = P.filter((q) => q.tex === P[0].tex), col = z.colori.map((x) => tinta(this.attr.position.array, this.attr.aUv.array, this.attr.i.array, stessa, x)), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(f.p), 3)); g.setAttribute('aN', new THREE.BufferAttribute(Float32Array.from(f.n), 3)); g.setAttribute('aUv', new THREE.BufferAttribute(Float32Array.from(f.c.flatMap((k) => col[k])), 2)); g.setIndex(f.i); a.pezzo = this.mesh(g, a.parti.corpo.m.material); }
      a.pronta = true; })(); } return this.armi[id].attesa;
  }
  campioni() { return [{ libero: true }, { acceso: true, dita: this.dita }].map((o) => new THREE.Mesh(this.mV.geometry, matArma(null, null, o))); } // materiali che nascono a gioco iniziato: il caricamento li prepara subito
  async libero(gruppo, parte) { // un pezzo nel mondo (ordigno in volo, testa della torretta): origine nel perno, la matrice la muove chi lo chiede
    const k = gruppo + '/' + parte, q = this.info[gruppo].parti.find((x) => x.nome === parte), [c, n] = await this.testo(q.tex); this.matL ||= {}; const mt = (this.matL[q.tex] ||= matArma(c, n, { libero: true })), g = ((this.geoL ||= {})[k] ||= this.geo(q)); const o = new THREE.Mesh(g, mt); o.frustumCulled = false; o.matrixAutoUpdate = false; o.perno = v3(...q.perno); return o;
  }
  // ------------------------------------------------ richieste del gioco
  scegli(id, subito) { if (id === this.voluta) return; this.voluta = id; this.prepara(id); this.ferma(); if (subito) { this.alto = 0; } }
  get pronta() { return this.alto > 0.93 && !this.az && !this.ric && this.arma === this.voluta; }
  ferma() { if (this.ric) { this.ric = null; this.tT = 0; copia(this.me.D, HD); copia(this.me.S, HS); } } // ricarica interrotta: arma e mani tornano a posto senza salti
  nascondi() { for (const m of this.tutte) m.visible = false; } // toglie arma e mani dalla vista: dietro al menu si vede solo la città
  sparo(d, forza = 1) { const [su, lato, dietro] = d.rinculo, m = 1 - this.mira * 0.45; this.mR[0].v += dietro * 26 * m; this.mR[1].v += su * 24 * m * (d.auto ? 0.8 : 1); this.mR[2].v += rf(-1, 1) * (lato + 0.4) * 17 * m; this.mR[3].v += rf(-1, 1) * (lato + 0.4) * 30 * m; this.dito = 1; this.tD = 0; this.ott = 1; if (d.leva) this.leva = 0; if (d.tipo === 'lancio') this.tamb += Math.PI / 3; if (d.tipo === 'sparo' || d.tipo === 'lancio') { this.vampa = forza; const u = this.mV.material.uniforms.uVa.value; u.y = Math.random() * 6.28; u.z = Math.random(); } }
  ricarica(dur, { vuoto = false, aUno = false } = {}) { this.ric = { t: 0, dur, vuoto, aUno, n: 0, in: aUno ? 0 : 1, chiudi: false, g: GESTI[this.arma](1 / dur, vuoto) }; }
  fineRicarica() { if (this.ric) { if (this.ric.aUno) this.ric.chiudi = true; else this.ferma(); } } // aUno: l'arma torna in posizione con calma
  fendente(lama, dur, alColpo) { this.prepara(lama); this.az = { tipo: 'lama', id: lama, t: 0, dur, al: alColpo, quando: 0.40, giu: this.arma !== lama, n: this.nLama++ }; this.ferma(); }
  lancia(id, alRilascio, posa = false) { this.az = { tipo: 'lancio', id, t: 0, dur: posa ? 0.55 : 0.60, al: alRilascio, quando: posa ? 0.60 : 0.54, giu: true, posa }; this.ferma(); }
  usa(alFatto, dur = 1.5) { this.az = { tipo: 'kit', id: 'siringa', t: 0, dur, al: alFatto, quando: 0.72, giu: true }; this.ferma(); }
  // ------------------------------------------------ un fotogramma. s: { vel (0 fermo, 1 cammina, 1.7 corre), corre, mira, aTerra, passo (fase), mdx, mdy (giro della visuale in radianti), carica (0–1 colpi nel caricatore), vy }
  passo(dt, cam, s) {
    this.t += dt; if (this.arma !== this.voluta || this.az?.giu || s.sale) { this.alto -= dt / (this.az?.tipo === 'lama' ? 0.10 : 0.20); if (this.alto <= 0) { this.alto = 0; if (this.arma !== this.voluta && this.armi[this.voluta]?.pronta && !this.az?.giu) { this.arma = this.voluta; this.leva = 9; this.bloccato = false; this.ott = 0; this.tT = 9; } } } else this.alto = Math.min(1, this.alto + dt / 0.30);
    const id = this.arma, d = ARMI[id], lama = d?.tipo === 'mischia', liberaMira = s.mira && !this.ric && !this.az && this.alto > 0.7 && !lama; this.mira = lim(this.mira + dt * (liberaMira ? 5.2 : -6.5) / (d?.peso ? 1.25 : 1), 0, 1); const mi = mor(this.mira); this.corsa += ((s.corre && !this.ric && !this.az && this.mira < 0.05 ? 1 : 0) - this.corsa) * (1 - Math.exp(-dt * 9)); this.velF += (s.vel - this.velF) * (1 - Math.exp(-dt * 8));
    // ritardo rispetto alla visuale, rinculo, atterraggio
    const kg = 1 - 0.72 * mi; tira(this.mS[0], dt, 130, 17, lim(-s.mdx / Math.max(dt, 0.004) * 1.5, -7, 7) * kg); tira(this.mS[1], dt, 130, 17, lim(-s.mdy / Math.max(dt, 0.004) * 1.5, -6, 6) * kg); tira(this.mS[2], dt, 90, 15, lim(s.lato || 0, -1, 1) * 2.4 * kg); tira(this.mR[0], dt, 260, 24); tira(this.mR[1], dt, 210, 21); tira(this.mR[2], dt, 200, 20); tira(this.mR[3], dt, 200, 20); this.accF += ((s.aTerra ? 0 : lim(-s.vy * 0.006, -0.035, 0.03)) - this.accF) * (1 - Math.exp(-dt * 10)); tira(this.mA, dt, 160, 16);
    this.dito = Math.max(0, this.dito - dt * 9); this.tD += dt; this.tT += dt; this.ott = Math.max(0, this.ott - dt / Math.max(0.05, Math.min(0.11, (d?.ritmo || 0.1) * 0.75))); if (this.leva < 9) { this.leva += dt; if (this.leva > (d?.ritmo || 1) * 1.05) this.leva = 9; } this.tambV += (this.tamb - this.tambV) * (1 - Math.exp(-dt * 14)); this.vampa = Math.max(0, this.vampa - dt * 19);
    this.grill += ((!this.ric && this.corsa < 0.3 && (this.mira > 0.2 || this.tD < 1.2) ? 1 : 0) - this.grill) * (1 - Math.exp(-dt * (this.tD < 0.1 ? 60 : 11))); // l'indice sta sul grilletto solo quando serve
    // proiezione dell'arma, più stretta di quella del mondo
    const f = 1 / Math.tan(this.fov * GR / 2), e = uPA.value.elements, near = 0.02, far = 6; e.fill(0); e[0] = f / cam.aspect; e[5] = f; e[10] = (far + near) / (near - far); e[11] = -1; e[14] = 2 * far * near / (near - far); this.k = Math.tan(cam.fov * GR / 2) * f; uTorA.value.copy(U.uTorC.value).multiplyScalar(0.16);
    this.nascondi(); uDita.value.fill(0); this.cam = cam; this.nascosta = !!(d?.ottica && this.mira > 0.8);
    if (this.az) this.azione(dt); if (!id || !this.armi[id]?.pronta) return; if (this.alto > 0 && !this.nascosta && !(this.az?.tipo === 'lama' && this.az.id === id)) this.imbraccia(dt, s, id, d, mi, lama);
  }
  matrice(o) { // o: [destra, alto, avanti, beccheggio, imbardata, rollio, giro] in metri e gradi, nello spazio della camera
    EU.set(o[3] * GR, o[4] * GR, o[5] * GR, 'YXZ'); Q1.setFromEuler(EU); if (o[6]) Q1.multiply(Q2.setFromAxisAngle(AY, o[6] * GR)); Q1.multiply(QG); return A.compose(P1.set(o[0], o[1], -o[2]), Q1, UNO);
  }
  raccorda(dt, modo) { // lama: tra la posa di riposo e un colpo non ci sono salti, la differenza si spegne in un attimo
    const r = this.rac; P1.setFromMatrixPosition(A); Q1.setFromRotationMatrix(A); if (this.t - r.visto > 0.1) { r.modo = modo; r.t = 1; } else if (r.modo !== modo) { r.modo = modo; r.t = 0; r.dp.copy(r.p).sub(P1); r.dq.copy(r.q).multiply(Q2.copy(Q1).invert()); } r.visto = this.t; r.t += dt;
    const k = 1 - mor(r.t / 0.16); if (k > 0) { P1.addScaledVector(r.dp, k); Q1.premultiply(Q2.identity().slerp(r.dq, k)); A.compose(P1, Q1, UNO); } r.p.copy(P1); r.q.copy(Q1);
  }
  metti(o, X) { o.matrixWorld.multiplyMatrices(this.cam.matrixWorld, X); o.visible = true; }
  // ------------------------------------------------ mani. La sinistra è la destra allo specchio: le sue prese stanno nello spazio dell'arma con z rovesciata
  presa(h, k, M, sin) { // mette in h la presa k, portata dal pezzo mosso di M
    h.p.copy(k.p); h.q.copy(k.q); h.a.set(k.a); h.s = 0.02; if (k.e) { h.e.copy(k.e); h.f = 1; } else { h.e.set(0, 0, 0); h.f = 0; } if (k.i) for (let j = 0; j < 4; j++) h.a[5 + j] = k.i[j] + (k.a[5 + j] - k.i[j]) * this.grill + (j === 1 ? 0 : 0.10 * this.dito * this.grill);
    if (M) { if (sin) h.p.z *= -1; h.p.applyMatrix4(M); if (sin) h.p.z *= -1; Q4.setFromRotationMatrix(M); if (sin) { Q4.x *= -1; Q4.y *= -1; } h.q.premultiply(Q4); } return h;
  }
  mescola(h, b, k, apri = 1) { // da una presa a un'altra: a metà strada la mano si stacca, in basso e in fuori, e apre le dita
    const u = mor(k), m = Math.sin(Math.PI * lim(k, 0, 1)) * apri; h.p.lerp(b.p, u); h.p.y -= 0.015 * m; h.p.z += 0.045 * m; h.q.slerp(b.q, u); h.e.lerp(b.e, u); h.f += (b.f - h.f) * u; h.s = (h.s + (b.s - h.s) * u) * (1 - m); for (let i = 0; i < NANG; i++) { const v = h.a[i] + (b.a[i] - h.a[i]) * u; h.a[i] = v + (APERTA[i] - v) * m * 0.7; } return h;
  }
  segue(h, P, K, u, base) { // la mano passa da una presa all'altra secondo l'elenco K: [momento, presa, quanto si stacca nel passaggio]
    const sin = h === HS; if (!K) return this.presa(h, P[base], QU[base], sin); let i = 0; while (i < K.length - 1 && u > K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; this.presa(h, P[a[1]], QU[a[1]], sin); if (b && b[1] !== a[1] && u > a[0]) this.mescola(h, this.presa(HT, P[b[1]], QU[b[1]], sin), (u - a[0]) / (b[0] - a[0]), b[2] ?? 1); return h;
  }
  mano(q, h) { // disegna una mano: matrice, avambraccio verso il gomito, dita, ombra di contatto
    const S = q === 'S', { m, Q, P } = this.mani[q], u = m.material.uniforms; X2.compose(h.p, h.q, UNO); if (S) X2.premultiply(SPECCHIO); W.multiplyMatrices(A, X2); this.metti(m, W);
    P1.setFromMatrixPosition(W); gomito(GO, S ? -1 : 1, P1.x, P1.y, P1.z, P2.copy(this.E).transformDirection(W)); P2.set(GO[0], GO[1], GO[2]).sub(P1).normalize(); const cala = S ? 0 : h.f * mor(this.mira); if (h.f > 0) { P3.copy(h.e); P3.y -= 0.6 * cala; if (S) P3.z *= -1; P2.lerp(P3.transformDirection(A), h.f).normalize(); }
    const e = W.elements; P3.set(e[0] * P2.x + e[1] * P2.y + e[2] * P2.z, e[4] * P2.x + e[5] * P2.y + e[6] * P2.z, e[8] * P2.x + e[9] * P2.y + e[10] * P2.z); Q4.setFromUnitVectors(this.E, P3); const an = Math.hypot(Q4.x / 0.42, Q4.y / 0.30, Q4.z / 0.52); const cede = 1 + 0.35 * cala; if (an > cede) { const k = cede / an; Q4.set(Q4.x * k, Q4.y * k, Q4.z * k, 0); Q4.w = Math.sqrt(1 - Q4.lengthSq()); } // il polso si piega bene in avanti e indietro (z), poco di lato (y). cala: con il calcio diritto, in mira, il gomito destro scende e l'avambraccio non copre la vista
    ANG.set(h.a); for (let k = 1; k < 5; k++) { const v = Math.sin(this.t * (0.8 + k * 0.17) + k * 2.1 + (S ? 1.3 : 0)) * 0.012 + this.ott * 0.03; ANG[1 + k * 4] += v; ANG[3 + k * 4] += v; ANG[4 + k * 4] += v * 0.5; }
    articola(this.ossa, ANG, Q, P); Q[0] = Q4.x; Q[1] = Q4.y; Q[2] = Q4.z; Q[3] = Q4.w; duali(this.ossa, Q, P, u.uOss.value); if (!this.dita) return;
    const D = uDita.value, z = X1.extractRotation(this.cam.matrixWorld).multiply(W).elements, met = (i, x, y, w, r) => { D[i] = z[0] * x + z[4] * y + z[8] * w + z[12]; D[i + 1] = z[1] * x + z[5] * y + z[9] * w + z[13]; D[i + 2] = z[2] * x + z[6] * y + z[10] * w + z[14]; D[i + 3] = r; }; let i = S ? 96 : 0;
    for (let k = 0; k < 5; k++) { const r = R_DITA[k ? 1 : 0], b = 2 + k * 3; for (let j = 0; j < 3; j++, i += 4) met(i, P[(b + j) * 3], P[(b + j) * 3 + 1], P[(b + j) * 3 + 2], r[j]); const f = (b + 2) * 4; P3.fromArray(this.ossa.assi[k].d).multiplyScalar(PUNTE[k]).applyQuaternion(Q5.set(Q[f], Q[f + 1], Q[f + 2], Q[f + 3])); met(i, P[b * 3 + 6] + P3.x, P[b * 3 + 7] + P3.y, P[b * 3 + 8] + P3.z, r[3]); i += 4; }
    for (const g of PALMO) { if (g.length < 3) met(i, P[g[0] * 3], P[g[0] * 3 + 1], P[g[0] * 3 + 2], g[1]); else met(i, g[0], g[1], g[2], g[3]); i += 4; }
    const o = u.uStretto.value; for (const [j, w] of [[0, -0.045], [4, 0.045]]) { o[j] = z[0] * 0.083 + z[4] * 0.032 + z[8] * w + z[12]; o[j + 1] = z[1] * 0.083 + z[5] * 0.032 + z[9] * w + z[13]; o[j + 2] = z[2] * 0.083 + z[6] * 0.032 + z[10] * w + z[14]; o[j + 3] = h.s; }
  }
  imbraccia(dt, s, id, d, mi, lama) {
    const I = this.info[id], o = this.out, t = this.t, sta = 1 - mi, vf = this.velF, giu = 1 - mor(this.alto), ps = s.passo, ferma = 1 - Math.min(1, vf); o.fill(0);
    if (lama) { for (let i = 0; i < 7; i++) o[i] = L_RIPOSO[i]; } else { const [mx, my, mz] = I.mira, [mD] = d.mirino; o[0] = d.pos[0] * sta - mz * mi; o[1] = d.pos[1] * sta - my * mi; o[2] = d.pos[2] * sta + (mD - mx) * mi; o[4] = 1.6 * sta; }
    if (!d.ottica || mi < 1) { // respiro e passo
      const b = 0.25 + 0.75 * sta, r = 1 - this.corsa; o[0] += (Math.sin(t * 0.9) * 0.0012 * ferma + Math.sin(ps) * 0.0085 * vf * r + Math.sin(ps) * 0.024 * this.corsa) * b * (mi > 0.5 ? 0.28 : 1); o[1] += (Math.sin(t * 1.7) * 0.0016 * ferma - Math.abs(Math.cos(ps)) * 0.0085 * vf * r - Math.abs(Math.cos(ps)) * 0.020 * this.corsa) * b * (mi > 0.5 ? 0.28 : 1); o[3] += (Math.sin(t * 1.7 + 0.6) * 0.25 * ferma + Math.sin(ps * 2) * 0.55 * vf * r) * b; o[5] += Math.sin(ps) * (0.9 * vf + 2.5 * this.corsa) * b; }
    const c = this.corsa; if (lama) { o[1] -= 0.05 * c; o[3] += 12 * c; } else { o[0] -= 0.035 * c; o[1] -= 0.035 * c; o[2] -= 0.045 * c; o[3] -= 13 * c; o[4] += (id === 'pistola' ? 18 : 34) * c; o[5] += 9 * c; if (id === 'pistola') o[3] += 34 * c; }
    o[4] += this.mS[0].x; o[3] += this.mS[1].x; o[5] -= this.mS[2].x + this.mS[0].x * 0.6; o[0] += this.mS[0].x * 0.0012; o[1] -= this.mS[1].x * 0.0012 + this.mA.x + this.accF; o[2] -= this.mR[0].x; o[3] += this.mR[1].x; o[4] += this.mR[2].x; o[5] += this.mR[3].x; if (s.giu) o[1] -= 0.006 * sta;
    if (giu > 0) { o[1] -= giu * 0.30; o[2] -= giu * 0.05; o[3] -= giu * (lama ? 30 : 42); o[5] += giu * 14; }
    // ricarica: quanto si sposta l'arma
    const ric = this.ric, g = ric?.g, V = this.vr; let u = 0; if (ric) { ric.t += dt; if (ric.aUno) { u = (ric.t / ric.dur) % 1; ric.in = lim(ric.in + dt / (ric.chiudi ? -0.26 : 0.24), 0, 1); } else u = lim(ric.t / ric.dur, 0, 1); chiavi(u, g.arma, V); const k = mor(ric.in); for (let i = 0; i < 6; i++) V[i] *= k; }
    const resta = ric ? 1 : 1 - mor(this.tT / 0.2); if (resta > 0) for (let i = 0; i < 6; i++) o[i] += V[i] * resta; this.matrice(o); if (lama) this.raccorda(dt, null);
    // pezzi che scorrono o girano: di quanto si è mosso ognuno, così la mano che lo tiene lo segue
    const a = this.armi[id], pr = a.parti, P = this.prese[id], cor = CORSA_OTT[id] || 0, lu = d.leva ? this.leva / d.ritmo : 9; for (const q in QU) QU[q].identity(); let ot = this.ott * cor, lev = 0, gir = 0, luce = 1;
    if (this.bloccato && id === 'pistola') ot = cor; if (lu < 1.1) { if (d.leva === 'pompa') lev = lu < 0.24 ? 0 : lu < 0.46 ? mor((lu - 0.24) / 0.22) : 1 - mor((lu - 0.46) / 0.24); else { gir = mor((lu - 0.20) / 0.10) * (1 - mor((lu - 0.62) / 0.10)); lev = mor((lu - 0.31) / 0.12) * (1 - mor((lu - 0.48) / 0.13)); } }
    if (g?.leva) { const [a0, a1, a2, a3] = g.leva, p = id === 'pistola' ? 1 : mor((u - a0) / (a1 - a0)); ot = cor * p * (1 - lim((u - a2) / (a3 - a2), 0, 1) ** 2); if (id !== 'pistola') QU.O.makeTranslation(-cor * p, 0, 0); } if (ric && u > 0.8) this.bloccato = false;
    if (id === 'precisione') { if (ric) { gir = mor((u - 0.055) / 0.04) * (1 - mor((u - 0.80) / 0.04)); lev = mor((u - 0.085) / 0.055) * (1 - mor((u - 0.745) / 0.055)); } const an = -1.05 * gir; P2.fromArray(PERNO_OTT); P1.fromArray(POMELLO); P3.copy(P1).sub(P2).applyAxisAngle(AX, an).add(P2).sub(P1); sposta(QU.O, P1, P3.x - 0.075 * lev, P3.y, P3.z, 0, an / 2); } // il pomello fa un arco, la mano gira solo di metà
    if (id === 'pompa') QU.S.makeTranslation(-0.088 * lev, 0, 0);
    let vis = true; if (g?.car) { chiavi(u, g.car, V5); sposta(QU.C, pr.caricatore?.perno || P1.fromArray(PEZZI.cella.centro), V5[0], V5[1], V5[2], V5[3] * GR, V5[4] * GR); vis = !(u > 0.36 && u < 0.41); if (g.segue) QU.S.copy(QU.C); luce = u > 0.2 && u < 0.62 ? 0.02 : u < 0.8 ? 0.6 : 1; }
    for (const n in pr) { const q = pr[n]; let M = null; if (n === 'caricatore') { if (!vis) continue; if (g?.car) M = QU.C; } else if (n === 'otturatore') M = id === 'precisione' ? sposta(X1, q.perno, -0.075 * lev, 0, 0, 0, -1.05 * gir) : sposta(X1, q.perno, -ot, 0, 0); else if (n === 'grilletto') M = sposta(X1, q.perno, 0, 0, 0, -0.28 * Math.min(1, this.dito * 1.6)); else if (n === 'pompa') M = QU.S; else if (n === 'tamburo') M = sposta(X1, q.perno, 0, 0, 0, 0, this.tambV); else if (n === 'ago') M = sposta(X1, q.perno, 0, 0, 0, 0, 0.95 - 1.9 * lim(this.carica01, 0, 1)); else if (n === 'cane') M = sposta(X1, q.perno, 0, 0, 0, 0.6 * ot / cor); else if (n === 'luce') q.m.material.uniforms.uAcc.value = luce * (0.25 + 0.75 * this.carica01) * (0.86 + 0.14 * Math.sin(t * 23)) + this.ott * 3; this.metti(q.m, M ? W.multiplyMatrices(A, M) : A); }
    // caricatore che cade, cella, cartucce e granate tra le dita
    if (id === 'folgore') { if (vis) this.metti(a.pezzo, W.multiplyMatrices(A, QU.C)); } else if (g?.cade) { const f = Math.max(0, ric.t - 0.17 * ric.dur), z = 3.6 * f * f; if (z < 0.6) this.metti(a.pezzo, W.multiplyMatrices(A, sposta(X1, ZERO, -0.259 * z, -0.966 * z, -0.4 * z * z, 0.7 * z))); }
    else if (g?.bombe) { chiavi(u, g.bombe, V5); sposta(QU.P, ZERO, V5[0], V5[1], V5[2], V5[3] * GR); let si; if (ric.aUno) si = u > 0.44 && u < 0.985 && !ric.chiudi; else { const f = T_CART / ric.dur + 0.012; let n = 0; while (n < 3 && u > BOMBE[n] + f) n++; if (n > ric.n) { ric.n = n; this.tamb += Math.PI / 3; } si = n < 3 && u > (n ? BOMBE[n - 1] + f + 0.045 : 0.09); } if (si) this.metti(a.pezzo, W.multiplyMatrices(A, QU.P)); }
    // mani
    this.segue(HD, P, ric ? g.D : lu < 1 && d.leva === 'otturatore' ? D_SPARO : null, ric ? u : lu, 'D'); const due = !!P.S; if (due) { this.segue(HS, P, ric && !ric.aUno ? g.S : null, u, 'S'); if (ric?.aUno) this.mescola(HS, this.presa(HT, P.P, QU.P, true), ric.in, 1); }
    if (this.tT < 0.18) { const k = this.tT / 0.18; copia(HD, this.mescola(copia(HU, this.me.D), HD, k, 0)); if (due) copia(HS, this.mescola(copia(HU, this.me.S), HS, k, 0)); } this.mano('D', HD); if (due) this.mano('S', HS);
    if (ric && (ric.aUno ? ric.chiudi && ric.in <= 0 : u >= 1)) this.ric = null; if (this.sangue[id]) pr.corpo.m.material.uniforms.uMacchia.value = this.sangue[id];
    // bocca ed espulsione nel mondo; vampata
    if (I.bocca) { this.punto(I.bocca, this.bocca); if (this.vampa > 0) { const u = this.mV.material.uniforms; P1.set(I.bocca[0] + 0.02, I.bocca[1], I.bocca[2]).applyMatrix4(A); u.uVp.value.set(P1.x, P1.y, P1.z, (id === 'pompa' || id === 'precisione' ? 0.20 : id === 'pistola' ? 0.115 : 0.135) * (0.8 + 0.4 * u.uVa.value.z)); u.uVa.value.x = this.vampa * 5; this.mV.visible = true; } } if (I.espelle) this.punto(I.espelle, this.espelle);
  }
  punto(p, out) { out.set(p[0], p[1], p[2]).applyMatrix4(A); out.x *= this.k; out.y *= this.k; return out.applyMatrix4(this.cam.matrixWorld); } // dallo schermo dell'arma al punto del mondo che si vede nello stesso posto
  azione(dt) {
    const a = this.az; if (a.giu && this.alto > 0) return; a.t += dt; const u = Math.min(1, a.t / a.dur); if (!a.fatto && u >= a.quando) { a.fatto = true; a.al?.(); } if (u >= 1) this.az = null; this.out[6] = 0;
    if (a.tipo === 'lama') { if (!this.armi[a.id]?.pronta) return; const F = a.id === 'piede' ? MAZZATE : FENDENTI, P = this.prese[a.id], c = this.armi[a.id].parti.corpo.m; const o = chiavi(u, F[a.n % F.length], this.out); if (a.giu) o[1] -= 0.34 * Math.max(1 - mor(u / 0.16), mor((u - 0.72) / 0.28)); A.compose(P1.set(o[0], o[1], -o[2]), Q1.set(o[3], o[4], o[5], o[6]).normalize(), UNO); this.raccorda(dt, a); this.metti(c, A); this.mano('D', this.presa(HD, P.D, null)); if (P.S) this.mano('S', this.presa(HS, P.S, null, true)); if (this.sangue[a.id]) c.material.uniforms.uMacchia.value = this.sangue[a.id]; return; }
    if (!this.armi.ordigni?.pronta) return; const kit = a.tipo === 'kit', P = this.prese[a.id], q = this.armi.ordigni.parti[a.id]; chiavi(u, kit ? M_KIT : !P ? M_SPINGE : a.posa ? M_POSA : M_LANCIO, this.out); this.matrice(this.out).multiply(X1.makeTranslation(kit ? 0.02 : 0, kit ? -0.05 : a.id === 'molotov' ? -0.09 : -0.045, 0)); if (G_OGG[a.id]) A.multiply(X1.makeRotationY(G_OGG[a.id]));
    if (q && (kit || !a.fatto)) this.metti(q.m, W.multiplyMatrices(A, X1.makeTranslation(-q.perno.x, -q.perno.y, -q.perno.z)));
    const lascia = kit ? 0 : mor((u - a.quando) / 0.12), apre = (h) => { h.s *= 1 - lascia; for (let i = 0; i < NANG; i++) h.a[i] += (APERTA[i] - h.a[i]) * lascia; return h; }; if (P) { this.mano('D', apre(this.presa(HD, P.D, null))); if (P.S) this.mano('S', apre(this.presa(HS, P.S, null, true))); else if (a.id === 'mina' || a.id === 'carica') this.mano('S', apre(this.presa(HS, P.D, null, true))); }
    else for (const [l, h] of [['D', HD], ['S', HS]]) { h.p.set(0, 0, 0.105); h.q.copy(Q_POSA); h.f = 0; h.s = 0; h.a.set(APERTA); this.mano(l, h); }
  }
  atterra(v) { this.mA.v += Math.min(1, v / 10) * 0.55; }
}
const Q_POSA = new THREE.Quaternion().setFromRotationMatrix(mat().makeBasis(v3(0.42, 0.88, -0.22).normalize(), v3(0.90, -0.43, 0).normalize(), v3(-0.095, -0.198, -0.976).normalize())); // dita in alto, palmo in avanti
