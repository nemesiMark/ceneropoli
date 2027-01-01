// Torri oltre il confine: tredici grattacieli bombardati fatti in Blender (strumenti/sfondo.py), ripetuti su tre file attorno alla città. Si vedono dalle vie lunghe, dai tetti e nel menu.
// Il modello ha la forma e i danni; finestre, sporco e fuliggine li disegna lo shader.
import * as THREE from 'three';
import { S, H, caso } from './mappa.js';
import { ST } from './strati.js';
import { COMUNE, STRATO, PARETE, VERT_BASE, STR_U, grezzo, vicinanza } from './materiali.js';

const VICINO = 150; // metri: più vicino di così si usa il livello 0
const STILI = [[ST.cemento, ST.pannelli, 3], [ST.facciata, ST.cemento, 3], [ST.pannelli, ST.cemento, 1], [ST.mattoniScuri, ST.mattoniRotti, 1], [ST.intonaco, ST.mattoniScuri, 2], [ST.pannelli, ST.cemento, 2]]; // parete, che cosa c'è sotto, finestre (1 strette, 2 larghe, 3 a nastro)

// porta un punto del modello nel mondo. Le righe di tTor (una colonna per torre): angolo e quarti di giro; superfici, tinta e finestre; piani; tre zone bruciate (centro e raggio)
const POSTO = /* glsl */ `
in vec4 aP; in float aT; uniform highp sampler2D tTor;
vec2 gira(vec2 p, float g){ return g < .5 ? p : g < 1.5 ? vec2(p.y, -p.x) : g < 2.5 ? -p : vec2(-p.y, p.x); }
vec4 posto(){ return texelFetch(tTor, ivec2(int(aT + .5), 0), 0); }
vec3 mondo(vec4 t){ return t.xyz + vec3(gira(aP.xz/200., t.w), aP.y/200.).xzy; }
`;
const VERT = VERT_BASE + POSTO + /* glsl */ `
in vec2 aU; in vec4 aN; out vec3 vP, vN; out vec2 vU; flat out vec3 vB;
void main(){
  vec4 t = posto(); int w = int(aP.w + .5); vP = mondo(t); vN = vec3(gira(aN.xz, t.w), aN.y).xzy; vU = aU*vec2((w & 7) == 0 ? .005 : .001, .005);
  vB = vec3(float(w & 7), float(w >> 3), aT); gl_Position = projectionMatrix*(viewMatrix*vec4(vP, 1.));
}`;
const FRAM = COMUNE + STRATO + PARETE + /* glsl */ `
in vec3 vP, vN; in vec2 vU; flat in vec3 vB; out vec4 o; uniform vec3 uAlto; uniform highp sampler2D tTor;
#define TOR(i) texelFetch(tTor, ivec2(int(vB.z + .5), i), 0)
float fumo(vec4 c, float n){ vec3 d = vP - c.xyz; float su = d.y; d.y *= su > 0. ? .4 : 1.3; return ss(1., 0., (length(d) + (n - .5)*c.w*1.5 - c.w*.8)/(1.5 + c.w*.7))*(1. - .5*ss(0., c.w*3.5, su)); } // la fuliggine sale a strisce
void main(){
  vec3 V = normalize(cameraPosition - vP), Ng = normalize(vN), T, B; vec2 uv; assi(Ng, vP, uv, T, B); int tipo = int(vB.x + .5); vec4 vA = TOR(1); float id = vB.z, fy = floor(vU.y/3.3), oc = 1., cielo = mix(.4, 1., ss(0., 30., vP.y));
  vec4 r1 = texture(tRum, uv*.021 + vA.z*.13), r2 = texture(tRum, uv*.137 + .37); Sup s; bool sole = true; float n = texture(tRum, vec2(uv.x*.09 + id*.31, uv.y*.012)).r*.6 + r1.g*.2 + r2.g*.2, fu = max(fumo(TOR(3), n), max(fumo(TOR(4), n), fumo(TOR(5), n)));
  if (tipo == 0) { // muro: una finestra ogni 3,2 metri, a ogni piano
    int fi = int(vA.w + .5); float q = floor(vB.y/3.2), m = (vB.y - q*3.2)*.5, c = floor((vU.x - m)/3.2), h = vU.y - fy*3.3, x = vU.x - m - c*3.2; vec4 a = fi == 3 ? vec4(.12, .85, 3.08, 2.6) : fi == 2 ? vec4(.45, .8, 2.75, 2.45) : vec4(.85, .9, 2.35, 2.4); // apertura: sinistra, basso, destra, alto
    bool fila = c >= 0. && c < q && fy >= 0. && fy < TOR(2).x; float sm = has(vec2(c + fy*37., id*3.1));
    if (fila && x > a.x && x < a.z && h > a.y && h < a.w) {
      vec3 Tu = normalize(cross(vec3(0., 1., 0.), Ng)), Su = cross(Ng, Tu), d = vec3(dot(V, Tu), dot(V, Su), max(dot(V, Ng), .1)); vec2 p = vec2(x, h) - d.xy/d.z*.2; // il serramento sta 20 cm dentro il muro
      if (p.x > a.x && p.x < a.z && p.y > a.y && p.y < a.w) {
        float tenda = has(vec2(c + 3., fy + id*7.)), giu = a.w - (a.w - a.y)*(tenda < .22 ? .2 + tenda*3.4 : 0.), largo = fi == 3 ? .99 : (a.z - a.x)*.5, k = floor((p.x - a.x)/largo), bordo = abs(fract((p.x - a.x)/largo + .5) - .5)*largo, vetro = has(vec2(c*3. + k, fy*11. + id)); vec3 lc = (uCielo*.65 + uOriz*.45)*cielo, col;
        if (sm < .07) col = vec3(.16, .115, .07)*(.45 + .55*has(vec2(floor(p.y/.24), sm*90.)))*lc; // assi inchiodate
        else if (p.y > giu) col = mix(vec3(.33, .30, .24), vec3(.20, .21, .20), step(.5, has(vec2(id, 4.))))*(.55 + .3*sin(p.y*60.) + .3*r2.r)*lc; // avvolgibile sceso a metà
        else if (vetro < .8 && bordo < .045) col = vec3(.13, .125, .12)*lc;
        else {
          col = vec3(.060, .055, .047)*(.35 + sm)*(1.35 - (p.y - a.y)*.5)*lc; if (sm > .992) col += vec3(.34, .15, .05)*(1. + .15*sin(uT*7. + id));
          if (vetro < .34) { vec3 R = reflect(-V, normalize(Ng + (vec3(vetro*2.9, fract(vetro*37.), fract(vetro*91.)) - .5)*.05)); float F = .05 + .95*pow(1. - min(d.z, 1.), 5.), g = max(dot(R, uSole), 0.); col = mix(col, vec3(.33, .31, .27)*lc, .12 + .3*r2.g) + mix(uOriz, uAlto, clamp(R.y*1.5, 0., 1.))*(R.y > -.02 ? 1. : .25)*F*1.3*cielo; if (g > .9) col += uSoleC*(pow(g, 900.)*30. + pow(g, 60.)*.5)*F*ombra(vP, Ng); } // un vetro su tre è rimasto
        }
        o = vec4(nebbia(col*(1. - .85*fu), vP), 1.); return;
      }
      s = Sup(uTin[int(vA.z + .5)]*vec3(.30, .29, .27)*(.6 + .6*r2.g), vec2(0.), .9, 0.); oc = .6; Ng = p.x <= a.x ? Tu : p.x >= a.z ? -Tu : p.y <= a.y ? Su : -Su; annerisci(s, fu, r1, r2); // spalla della finestra
    } else {
      float su = h > a.w ? h - a.w : h + 3.3 - a.w, lato = max(a.x - x, x - a.z); if (fila && (h > a.w ? sm : has(vec2(c + fy*37. - 37., id*3.1))) > .88 && (h > a.w || h < a.y)) fu = max(fu, .95*ss(2.3, 0., su)*ss(.5, -.3, lato)); // il fumo è uscito da questa finestra
      s = leggi(int(vA.x + .5), uv); intero(s, int(vA.x + .5), r1); parete(s, oc, int(vA.y + .5), uTin[int(vA.z + .5)], uv, vP, r1, r2, fu); if (fila && h < a.y && h > a.y - .12 && lato < .1) s.alb *= 1.3; else if (h > 3.12 || h < .1) s.alb *= .74; // davanzale e segno del solaio
    }
  } else { // dentro: solai, soffitti, tramezzi, ferro. vU.x = quanta luce arriva
    vec3 tin = tipo == 5 ? mix(vec3(.98, .84, .66), vec3(.62, .80, .80), step(.5, has(vec2(fy, id)))) : tipo == 2 ? vec3(.86, .83, .76) : vec3(tipo == 4 ? .55 : .8); s = leggi(tipo == 1 ? ${ST.cemento} : tipo == 3 ? ${ST.ghiaia} : tipo == 4 ? ${ST.ruggine} : ${ST.internoCrepe}, uv); s.alb *= tin*mix(.7, 1.08, r2.g)*mix(.75, 1.05, r1.r);
    annerisci(s, fu*.5, r1, r2); cielo *= mix(.05, 1., vU.x); sole = vU.x > .3;
  }
  vec3 N = normalize(T*s.n.x + B*s.n.y + Ng), c = illumina(vP, Ng, N, V, s.alb, s.ru, s.me, oc, vec4(sole ? cielo : min(cielo, .0014), 0., 0., 0.)); if (!sole) c += s.alb*mix(uTerra, uCielo, N.y*.5 + .5)*cielo*oc; o = vec4(nebbia(c, vP), 1.);
}`;

function disponi(torri) { // tre file su ognuno dei quattro lati, le più basse davanti; mai due torri uguali vicine
  const R = caso(77), rf = (a, b) => a + R() * (b - a), ri = (n) => Math.floor(R() * n), out = [];
  for (let fila = 1; fila < 4; fila++) for (let lato = 0; lato < 4; lato++) {
    const adatte = torri.map((_, i) => i).filter((i) => (fila === 1 ? torri[i].n < 18 : torri[i].n > 11)); let scorse = [];
    for (let q = -140; q < S + 140;) {
      let t; do t = adatte[ri(adatte.length)]; while (scorse.includes(t)); scorse = [t, ...scorse.slice(0, 2)];
      const { W, D, n, alto, fumo } = torri[t], g = ri(4), [a, b] = g & 1 ? [D, W] : [W, D], dist = 7 + fila * 46 + rf(0, 12), x = lato < 2 ? q : lato === 2 ? -dist - a : S + dist, z = lato === 0 ? -dist - b : lato === 1 ? S + dist : q, y = -H * ri(n * 0.28 + 1); // affondate di qualche piano: altezze tutte diverse
      const ox = x + (g > 1 ? a : 0), oz = z + (g === 1 || g === 2 ? b : 0), c = [1, 0, -1, 0][g], s = [0, 1, 0, -1][g], mondo = (p) => [ox + c * p[0] + s * p[2], y + p[1], oz - s * p[0] + c * p[2]], [s1, s2, fi] = STILI[ri(STILI.length)];
      out.push({ t, sfera: new THREE.Sphere(new THREE.Vector3(x + a / 2, y + alto / 2, z + b / 2), Math.hypot(W, alto, D) / 2 + 2), largo: Math.hypot(W, D) / 2 + 1, cima: y + alto + 1, da: new THREE.Vector3(1e9, 0, 0), aperti: 0, coperta: false, righe: [[ox, y, oz, g], [s1, s2, ri(10), fi], [n, 0, 0, 0], ...[0, 1, 2].map((i) => (fumo[i] ? [...mondo(fumo[i]), fumo[i][3]] : [0, -1e4, 0, 0.01]))] }); q += (lato < 2 ? a : b) + rf(1, 26);
    }
  }
  return out;
}
const libera = function () { this.array = null; }, GRANDE = new THREE.Sphere(new THREE.Vector3(), 1e5);
export class Sfondo {
  constructor(bin, info, orizzonte) { // info: la voce «sfondo» di palazzi.json
    this.orizzonte = orizzonte;
    const { da, vertici: v, indici } = info, P = (this.posti = disponi(info.torri)), n = P.length; this.info = info; this.gruppo = new THREE.Group(); this.gruppo.matrixAutoUpdate = false; this.livello = new Uint8Array(n).fill(2); this.tronco = new THREE.Frustum(); this.m4 = new THREE.Matrix4();
    const d = new Float32Array(n * 24); P.forEach((p, i) => p.righe.forEach((r, k) => d.set(r, (k * n + i) * 4))); const t = new THREE.DataTexture(d, n, 6, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; this.uT = { value: t };
    this.comuni = { aP: new THREE.BufferAttribute(new Int16Array(bin, da, v * 4), 4), aU: new THREE.BufferAttribute(new Int16Array(bin, da + v * 8, v * 2), 2), aN: new THREE.BufferAttribute(new Int8Array(bin, da + v * 12, v * 4), 4, true), indice: new THREE.BufferAttribute(new Uint16Array(bin, da + v * 16, indici), 1) }; for (const a of Object.values(this.comuni)) a.onUpload(libera);
    const mat = grezzo({ uniforms: { ...STR_U, tTor: this.uT }, vertexShader: VERT, fragmentShader: FRAM }); this.mesh = info.torri.flatMap((_, i) => [0, 1].map((l) => this.crea(i, l, mat, this.gruppo)));
  }
  crea(t, l, mat, dove) { const g = new THREE.InstancedBufferGeometry(), { indice, ...a } = this.comuni; for (const k in a) g.setAttribute(k, a[k]); g.setIndex(indice); g.setDrawRange(...this.info.torri[t].liv[l]); g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(this.posti.filter((p) => p.t === t).length), 1)); g.instanceCount = 0; g.boundingSphere = GRANDE; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = 40 + l; dove.add(m); return m; } // dopo la città, prima del cielo
  riempi(mesh, quale) { for (const m of mesh) m.geometry.instanceCount = 0; this.posti.forEach((p, i) => { const g = mesh[quale(p, i)]?.geometry; if (g) g.attributes.aT.array[g.instanceCount++] = i; }); for (const m of mesh) { m.visible = m.geometry.instanceCount > 0; m.geometry.attributes.aT.needsUpdate = true; } }
  ombre(scena) { const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { tTor: this.uT }, vertexShader: VERT_BASE + POSTO + 'void main(){ gl_Position = projectionMatrix*(viewMatrix*vec4(mondo(posto()), 1.)); }', fragmentShader: 'precision lowp float; out vec4 o; void main(){ o = vec4(1.); }' }); this.riempi(this.info.torri.map((_, i) => this.crea(i, 1, mat, scena)), (p) => p.t); }
  coperta(p, occhio) { const O = this.orizzonte; if (p.da.distanceToSquared(occhio) > 1 || p.aperti !== O.aperti) { p.da.copy(occhio); p.aperti = O.aperti; p.coperta = O.da(occhio).coperto(p.sfera.center.x, p.sfera.center.z, p.largo, p.cima); } return p.coperta; } // nascosta dietro i palazzi: si controlla di nuovo ogni metro
  aggiorna(cam) { // le torri che si vedono e il loro livello; le liste si rifanno solo se cambia qualcosa
    this.tronco.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const { x, z } = cam.position, lim = (VICINO / vicinanza(cam)) ** 2; let nuovo = false;
    this.posti.forEach((p, i) => { const { sfera } = p, l = !this.tronco.intersectsSphere(sfera) || this.coperta(p, cam.position) ? 2 : (sfera.center.x - x) ** 2 + (sfera.center.z - z) ** 2 < lim ? 0 : 1; if (l !== this.livello[i]) { this.livello[i] = l; nuovo = true; } }); if (nuovo) this.riempi(this.mesh, (p, i) => (this.livello[i] < 2 ? p.t * 2 + this.livello[i] : -1));
  }
}
