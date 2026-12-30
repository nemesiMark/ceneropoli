// Chi striscia: pancia a terra, le mani afferrano il suolo e tirano a turno, le gambe restano dietro come un peso morto.
// Una mano piantata sta ferma nel mondo mentre il corpo le passa accanto. Ginocchia e caviglie seguono il bacino come rimorchi: così il corpo si adatta a scale, marciapiedi, curve e davanzali.
// Spazio del corpo come in js/portamento.js. Le misure «per il corpo» valgono per un corpo di misura 1 (v.k).
import { mq, gv } from './corpi.js';
import { asse, eulero, unita, croce, perp, terna, figlio, lungo, pm, chiave, ango, onda, lim, mix, ss } from './portamento.js'; // i due file si importano a vicenda: questi nomi si usano solo dentro le funzioni
const { sin, cos, tan, sqrt, abs, min, max, hypot, atan2, acos, asin, floor, sign, PI } = Math, TAU = PI * 2, GR = PI / 180, v3 = () => new Float32Array(3);

// metri da terra di bacino, ginocchia e gomiti quando la pelle tocca il suolo, corpo per corpo. PIATTO: gradi in meno di schiena inarcata per chi ha la pancia grossa
const BACINO = [0.115, 0.22, 0.17, 0.136, 0.155, 0.355, 0.181, 0.21], GINOCCHIO = [0.058, 0.086, 0.066, 0.055, 0.085, 0.08, 0.1, 0.11], GOMITO = [0.058, 0.09, 0.07, 0.058, 0.085, 0.07, 0.09, 0.1], CAVIGLIA = 0.06, PIATTO = [0, 5, 2, 0, 0, 9, 2, 2];
const DIETRO = 0.3, DAVANTI = 0.1; // il punto dello zombie sta sotto il petto: il bacino è 30 cm più indietro
const FALCATA = 1.116, DURATA = 1.8, TIENE = 0.56, SFASA = [0.28, 0.78], LARGO = 0.27, PUNTA = 0.558; // metri per giro, secondi per giro, parte del giro con la mano a terra, inizio di ogni mano, larghezza, appoggio davanti alle spalle

const QA = new Float32Array(4), QB = new Float32Array(4), U = new Float32Array(12), W = new Float32Array(4), S = v3(), T = v3(), D = v3(), PM = v3(), M = v3(), E1 = v3(), E2 = v3(), DU = v3(), DF = v3(), PA = v3(), PF = v3(), LH = v3(), X = v3(), K = v3(), N = v3(), H = v3(), V = v3();

// ---------------------------------------------------------------- il movimento di base
function prono(gs, b, giu, volta, rolla) { asse(QA, 0, 1, 0, rolla * GR); asse(QB, 1, 0, 0, giu * GR); mq(QB, 0, QB, 0, QA, 0); asse(QA, 0, 1, 0, volta * GR); mq(gs, b * 4, QA, 0, QB, 0); } // gradi. giu: 90 disteso, meno di 90 con il petto alto
function tronco(gs, pg, f, iv) { // la spalla della mano che si allunga va avanti, il petto si alza a metà della tirata
  const a = f * TAU, s = sin(a), c = cos(a), g = PIATTO[iv], p = 65 + g - 2.5 * cos(2 * a); prono(gs, 0, 85, -7 * s, 3 * c); prono(gs, 1, 78 + g, -s, 0); for (const b of [2, 5, 9]) prono(gs, b, p, 11 * s, -5 * c); prono(gs, 3, 40 + g * 0.5, 4 * s, -2 * c); prono(gs, 4, 17, 0, 0); pg[0] = -0.03 * s; pg[1] = 0; pg[2] = -DIETRO;
}
const giro = (f, i) => { const q = f + SFASA[i]; return q - floor(q); };
export const inAria = (f) => giro(f, 0) >= TIENE || giro(f, 1) >= TIENE;
function passo(f, i, pu) { // la mano i in W: largo, su, avanti rispetto alle spalle, inclinazione (gradi, più = dita in su). Torna 0–1 quando è a terra, 1–2 quando è in aria
  const p = giro(f, i); if (p < TIENE) { const u = p / TIENE; W[0] = LARGO; W[1] = 0; W[2] = pu - p * FALCATA; W[3] = mix(8, -25, ss(0.45, 1, u)); return u; }
  const v = (p - TIENE) / (1 - TIENE), a = 1 - TIENE; W[0] = LARGO + 0.16 * sin(v * PI); W[1] = 0.1 * (v < 0.6 ? sin(v / 0.6 * PI / 2) : cos((v - 0.6) / 0.4 * PI / 2)); W[2] = mix(pu - TIENE * FALCATA - v * a * FALCATA, pu + (1 - v) * a * FALCATA, v * v * (3 - 2 * v)); W[3] = chiave(v, 0, -25, 0.35, -45, 0.85, 16, 1, 8); return 1 + v;
}

// ---------------------------------------------------------------- ossa
function dita(i, psi, phi, e) { // T passa dai polpastrelli al polso; D: direzione della mano, PM: palmo, un poco girato verso l'interno
  const s = i ? -1 : 1, c = cos(phi); D[0] = sin(psi) * c; D[1] = sin(phi); D[2] = cos(psi) * c; PM[0] = -s * 0.2; PM[1] = -1; PM[2] = 0; perp(PM, D); for (let h = 0; h < 3; h++) T[h] -= (D[h] * 0.13 + PM[h] * 0.065) * e;
}
function tira(La, Lb, s, px, py, pz, suolo) { // dalla spalla S al polso T: in U braccio, avambraccio e mano. Il gomito va verso (px, py, pz) e non entra nel suolo
  for (let h = 0; h < 3; h++) M[h] = T[h] - S[h]; const vic = 0.19 - hypot(M[0], M[1], M[2]); if (vic > 0) M[0] += s * vic; // il polso passa a lato della spalla, mai addosso
  const q = lim(unita(M), abs(La - Lb) + 0.07, (La + Lb) * 0.985), ca = lim((La * La + q * q - Lb * Lb) / (2 * La * q), -1, 1), sa = sqrt(1 - ca * ca);
  E1[0] = px; E1[1] = py; E1[2] = pz; if (perp(E1, M) < 1e-3) { E1[0] = s; E1[1] = 0; E1[2] = 0; perp(E1, M); } croce(E2, M, E1);
  const c = S[1] + M[1] * La * ca, r = La * sa * hypot(E1[1], E2[1]); let b = 0; if (r > 1e-4) { const th = atan2(E2[1], E1[1]), ac = acos(lim((suolo - c) / r, -1, 1)); if (abs(th) > ac) b = sign(th) * (abs(th) - ac); }
  const cb = cos(b), sb = sin(b); for (let h = 0; h < 3; h++) { DU[h] = M[h] * ca + (E1[h] * cb + E2[h] * sb) * sa; DF[h] = M[h] * q - DU[h] * La; } unita(DF); croce(PA, DU, DF); for (let h = 0; h < 3; h++) PA[h] *= s; unita(PA); terna(U, 0, DU, PA, s);
  croce(LH, D, PM); croce(PF, LH, DF); if (unita(PF) < 1e-3) PF.set(PA); croce(V, PA, PF); asse(QA, DF[0], DF[1], DF[2], atan2(V[0] * DF[0] + V[1] * DF[1] + V[2] * DF[2], PA[0] * PF[0] + PA[1] * PF[1] + PA[2] * PF[2]) * 0.5); gv(PF, 0, QA, 0, PA[0], PA[1], PA[2]); terna(U, 4, DF, PF, s); terna(U, 8, D, PM, s); // l'avambraccio fa metà della torsione tra gomito e mano
}
function frena(q, giri) { // le tre ossa in U girano al massimo di giri radianti rispetto alla posa q del fotogramma prima
  for (let u = 0; u < 12; u += 4) { const d = q[u] * U[u] + q[u + 1] * U[u + 1] + q[u + 2] * U[u + 2] + q[u + 3] * U[u + 3], an = 2 * acos(min(1, abs(d))); if (an <= giri) continue; const t = giri / an, g = d < 0 ? -t : t; for (let e = 0; e < 4; e++) U[u + e] = q[u + e] * (1 - t) + U[u + e] * g; const l = 1 / hypot(U[u], U[u + 1], U[u + 2], U[u + 3]); for (let e = 0; e < 4; e++) U[u + e] *= l; }
  q.set(U);
}
function metti(gs, O, P, v, a, posto, w) { // le tre ossa in U al posto di a, a + 1, a + 2. w < 1: ancora in parte la posa di prima
  for (let j = 0; j < 3; j++) { const u = j * 4, g = (posto + j) * 4, o = (a + j) * 4; if (w < 1) { const q = gs[g] * U[u] + gs[g + 1] * U[u + 1] + gs[g + 2] * U[u + 2] + gs[g + 3] * U[u + 3] < 0 ? -w : w; for (let e = 0; e < 4; e++) U[u + e] = gs[g + e] * (1 - w) + U[u + e] * q; const l = 1 / hypot(U[u], U[u + 1], U[u + 2], U[u + 3]); for (let e = 0; e < 4; e++) U[u + e] *= l; } mq(O, o, U, u, v.A, o); if (j < 2) figlio(v, O, P, a + j + 1); }
}
function gamba(O, s, fuori, terra, e) { // da H (anca), K (ginocchio) e N (caviglia): in U coscia, stinco e piede. fuori: la gamba gira in fuori. terra: altezza del suolo sotto le dita
  for (let h = 0; h < 3; h++) { DU[h] = K[h] - H[h]; DF[h] = N[h] - K[h]; } unita(DU); unita(DF); gv(X, 0, O, 0, 1, 0, 0); perp(X, DU); asse(QA, DU[0], DU[1], DU[2], -s * fuori); gv(X, 0, QA, 0, X[0], X[1], X[2]); terna(U, 0, X, DU, 1); perp(X, DF); terna(U, 4, X, DF, 1);
  const l = hypot(DF[0], DF[2]) || 1, fx = DF[0] / l, fz = DF[2] / l; D[0] = fx - s * fz * 0.22; D[1] = lim((terra + 0.015 * e - N[1]) / (0.215 * e), -0.9, 0.5); D[2] = fz + s * fx * 0.22; unita(D); perp(X, D); croce(PM, X, D); for (let h = 0; h < 3; h++) PM[h] = 0.4519 * D[h] + 0.8921 * PM[h]; terna(U, 8, X, PM, 1);
}
let vx = 0, vz = 0; // direzione dell'ultimo rimorchio
function verso(p, o, ax, az, dx, dz, largo) { // il punto p (nel mondo) segue (ax, az): (dx, dz) è indietro, non se ne scosta oltre largo
  const x = p[o] - ax, w = p[o + 2] - az, an = hypot(x, w) < 0.02 ? 0 : lim(atan2(dx * w - dz * x, dx * x + dz * w), -largo, largo), c = cos(an), s = sin(an); vx = dx * c - dz * s; vz = dx * s + dz * c;
}
function rimorchio(p, o, ax, ay, az, L, su, dt) { // lo mette a distanza L e lo posa all'altezza su
  const y = lim(p[o + 1] + lim(su - p[o + 1], -3 * dt, 3 * dt), ay - 0.985 * L, ay + 0.985 * L), r = sqrt(L * L - (y - ay) * (y - ay)); p[o] = ax + vx * r; p[o + 1] = y; p[o + 2] = az + vz * r;
}

// ---------------------------------------------------------------- il suolo
let pende = false; // vero se l'ultima quota sta su un piano inclinato liscio
function posa(F, x, z_, y0, su, mano, cede) { // altezza del suolo come si vede, cercata tra y0 − 0.6 e y0 + su
  const a = F.appoggio(x, z_, y0 + su, 0.05), r = a.rampa; let y = a.y; if (!cede && y < y0 - 0.6) return y0; // oltre un bordo il corpo resta disteso nel vuoto
  if (r && r.tipo === 'crollo') pende = true; else if (r && !r.tipo) { const lo = min(r.ya, r.yb), dh = abs(r.yb - r.ya) / 10; y = min(lo + dh * 10, mano ? lo + (floor((y - lo) / dh) + 1) * dh : y + dh); } // scala: la mano si posa sul gradino, il corpo sta sugli spigoli (js/geometria.js disegna 10 gradini per rampa, sopra il piano della fisica)
  return cede ? max(y, y0 - cede) : y; // oltre un bordo le gambe pendono di poco
}
function quota(z, s, F, x, z_, y0, su, mano, cede) { // altezza a cui si posa il corpo in un punto del mondo. Sopra un ostacolo scavalcato vale la gobba fatta dal corpo. mano: la mano che si posa, con la sua direzione r
  pende = false;
  const v = s.via; if (v) { const a = x - v.x, b = z_ - v.z, u = a * v.sn + b * v.cs, l = abs(a * v.cs - b * v.sn); if (u > 0 && u < v.L && l < 0.6) { const t = u / v.L, q = 0.5 - sin(asin(1 - 2 * t) / 3); return v.y0 + (v.y1 - v.y0) * t + sin(q * PI) * v.arco; } if (z.stato === 'scavalca') return u <= 0 ? v.y0 : v.y1; }
  const y = posa(F, x, z_, y0, su, mano, cede); if (!mano || pende) return y;
  const a = sin(mano.r), b = cos(mano.r); return max(y, posa(F, x + 0.17 * a, z_ + 0.17 * b, y0, su, mano), posa(F, x - 0.14 * a, z_ - 0.14 * b, y0, su, mano)); // se le dita o il polso stanno su un gradino più alto, la mano ne afferra lo spigolo
}
function sotto(z, s, F, x, z_, d, y0, cede) { // suolo sotto un osso a rimorchio, d metri più indietro: due punti che non dipendono dalla sua altezza, altrimenti sul bordo di un gradino l'osso trema
  const a = quota(z, s, F, x + vx * d, z_ + vz * d, y0, 0.3, null, cede), b = quota(z, s, F, x + vx * d * 0.72, z_ + vz * d * 0.72, y0, 0.3, null, cede); return b > a + 0.07 ? b : a;
}
const nuovo = () => ({ vivo: false, su: 0, gp: 0, gb: 0, pend: 0, alt: 0, via: null, mani: [0, 1].map(() => ({ giu: false, x: 0, y: 0, z: 0, q: 0, r: 0, k: 1, ax: 0, ay: 0, az: 0, ar: 0, w: 0, nuova: false })), gambe: [new Float32Array(7), new Float32Array(7)], braccia: [new Float32Array(12), new Float32Array(12)] });

// ---------------------------------------------------------------- la schiena, prima di mettere in fila le ossa
export function distendi(z, gs, pg, A, dt, d, g, F, vicino) {
  const m = z.m, k = z.v.k, sc = z.scala, t = m.t, w = m.peso, cs = cos(z.r), sn = sin(z.r), s = (m.s ||= nuovo()); if (!vicino) s.vivo = false;
  s.su += ((g.vivo && z.visto !== false && z.stato === 'insegue' ? ss(5, 1.6, d) : 0) - s.su) * min(1, dt * 3); // il petto si alza quando la preda è vicina
  const al = min(0.1, A.chino - 0.24 * s.su + 0.03 * onda(t * 1.1)) * w, to = (A.torce + 0.05 * onda(t * 1.7)) * w; eulero(QA, al * 0.35, to * 0.35, 0); pm(gs, 1, QA); eulero(QA, al, to, 0.06 * onda(t * 0.9) * w); for (const b of [2, 5, 9]) pm(gs, b, QA);
  eulero(QA, al * 0.8 + z.gx * 0.55 * w, (z.gy * 0.35 + m.volta * 0.5) * w, m.storta * 0.4 * w); pm(gs, 3, QA); eulero(QA, (A.testa + z.gx * 0.95) * w, (z.gy * 0.8 + m.volta) * w, (m.storta * 0.8 + 0.12 * onda(t * 2.3)) * w); pm(gs, 4, QA);
  if (!vicino) { s.pend = s.alt = 0; return; }
  // l'ostacolo scavalcato resta in memoria finché le gambe non sono passate
  if (z.stato === 'scavalca') { if (!s.via || s.via.x !== z.sx || s.via.z !== z.sz) { const a = z.ex - z.sx, b = z.ez - z.sz, L = hypot(a, b) || 1; s.via = { x: z.sx, z: z.sz, sn: a / L, cs: b / L, L, y0: z.sy, y1: z.ey, arco: z.arco, t: 5 }; } } else if (s.via) { const v = s.via, a = z.x - v.x, b = z.z - v.z; v.t -= dt; if (v.t < 0 || a * v.sn + b * v.cs > v.L + 1.5 * k || abs(a * v.cs - b * v.sn) > 1) s.via = null; }
  // il suolo sotto il petto e sotto il bacino dà l'inclinazione
  let gp, gb, e = s.vivo ? min(1, dt * 10) : 1; if (z.stato === 'esce') { const q = 1 - min(1, z.t / z.durEsce); gp = -(0.6 + 1.3 * BACINO[z.iv]) * q * q; gb = gp - 0.35 * q * q; pg[2] -= 0.2 * q * q; e = 1; } else { const y = (l) => (quota(z, s, F, z.x + sn * l * k * sc, z.z + cs * l * k * sc, z.y, 0.5) - z.y) / sc; gp = y(DAVANTI); gb = y(-DIETRO); }
  s.gp += (gp - s.gp) * e; s.gb += (gb - s.gb) * e; const l = s.gb + (s.gp - s.gb) * DIETRO / (DIETRO + DAVANTI), su = z.stato === 'esce' ? 0 : max(0, -l), pe = s.pend = lim(atan2(s.gp - s.gb, (DIETRO + DAVANTI) * k), -1, 1) * w, c = cos(pe); s.alt = l + su; // sopra uno spigolo il corpo sta in bilico
  asse(QA, 1, 0, 0, -pe); for (const b of [0, 1, 2, 5, 9]) pm(gs, b, QA); asse(QA, 1, 0, 0, -pe * 0.8); pm(gs, 3, QA); asse(QA, 1, 0, 0, -pe * 0.4); pm(gs, 4, QA); pg[1] += (s.alt * w + tan(pe) * pg[2] * c * k + BACINO[z.iv] * (1 / c - 1) * w) / k; pg[2] *= c;
}

// ---------------------------------------------------------------- braccia e gambe, dopo la schiena
export function arti(z, gs, O, P, A, dt, F) {
  const m = z.m, s = m.s, v = z.v, k = v.k, sc = z.scala, cs = cos(z.r), sn = sin(z.r), w = m.peso, esce = z.stato === 'esce' ? 1 - min(1, z.t / z.durEsce) : 0, primo = !s.vivo; s.vivo = true;
  const mx = (x, y) => z.x + (cs * x + sn * y) * sc, mz = (x, y) => z.z + (cs * y - sn * x) * sc, corpo = (o, x, y, u) => { const a = x - z.x, b = u - z.z; o[0] = (cs * a - sn * b) / sc; o[1] = (y - z.y) / sc; o[2] = (sn * a + cs * b) / sc; };
  for (let i = 0; i < 2; i++) { // mani: a terra tengono il loro punto nel mondo, in aria vanno dove servirà la prossima presa
    const a = i ? 11 : 7, l = i ? -1 : 1, h = s.mani[i], at = A.m[i], u = passo(z.fase, i, v.punta / k), x = l * W[0] * k, y = v.spalle + W[2] * k, nx = mx(x, y), nz = mz(x, y); if (z.persi & (1 << a)) continue;
    if (primo) { h.x = nx; h.z = nz; h.r = z.r; h.k = 1; h.giu = h.nuova = u < 1; h.q = quota(z, s, F, nx, nz, z.y, 0.5, h); h.y = h.q + W[1] * k * sc; h.ax = nx; h.az = nz; h.ay = h.y; h.ar = h.r; }
    else if (u < 1) {
      if (!h.giu) { h.giu = h.nuova = true; h.k = 1; } const sp = hypot(nx - h.x, nz - h.z), gi = abs(ango(h.r - z.r)), al = s.mani[1 - i]; if (h.k >= 1 && ((sp > 0.2 * k || gi > 0.6) && al.giu && al.k >= 1 || sp > 0.34 * k || gi > 0.9)) { h.k = 0; h.ax = h.x; h.az = h.z; h.ar = h.r; }
      if (h.k < 1) { h.k = min(1, h.k + dt / 0.22); const e = h.k * h.k * (3 - 2 * h.k); h.x = mix(h.ax, nx, e); h.z = mix(h.az, nz, e); h.r = h.ar + ango(z.r - h.ar) * e; h.nuova = h.k >= 1; } h.q += (quota(z, s, F, h.x, h.z, z.y, 0.5, h) - h.q) * min(1, dt * 16); h.y = h.q + 0.05 * sin(h.k * PI) * k * sc;
    } else { // la mano parte da dove si trova e arriva dove sarà la spalla al momento della presa
      const f = u - 1, e = f * f * (3 - 2 * f), pz = v.spalle + v.punta + (1 - f) * (1 - TIENE) * FALCATA * k; if (h.giu) { h.giu = false; h.k = 1; h.ax = h.x; h.az = h.z; h.ar = h.r; } h.x = mix(h.ax, mx(l * LARGO * k, pz), e) + cs * l * (W[0] - LARGO) * k * sc; h.z = mix(h.az, mz(l * LARGO * k, pz), e) - sn * l * (W[0] - LARGO) * k * sc; h.r = h.ar + ango(z.r - h.ar) * e; h.q += (quota(z, s, F, h.x, h.z, z.y, 0.5, h) - h.q) * min(1, dt * 16); h.y = h.q + W[1] * k * sc;
    }
    corpo(T, h.x, h.y, h.z); if (esce) T[1] -= 0.5 * ss(0.7, 1, esce); dita(i, ango(h.r - z.r) - l * 0.2, W[3] * GR + (pende ? s.pend : 0), k); const q = h.w = at.w; S[0] = P[a * 3]; S[1] = P[a * 3 + 1]; S[2] = P[a * 3 + 2]; const La = lungo(v, a + 1), Lb = lungo(v, a + 2);
    if (h.nuova) { h.nuova = false; const dx = T[0] - S[0], dz = T[2] - S[2], r = hypot(dx, dz), t = (La + Lb) * (0.97 - 0.05 * s.su), y = T[1] - S[1], e = 1 - sqrt(max(0, t * t - y * y)) / (r || 1); if (e > 0) { T[0] -= dx * e; T[2] -= dz * e; h.x -= (cs * dx + sn * dz) * e * sc; h.z -= (cs * dz - sn * dx) * e * sc; } } // la presa sta dove il braccio arriva davvero
    if (q > 0) { T[0] = mix(T[0], at.x, q); T[1] = mix(T[1], at.y, q); T[2] = mix(T[2], at.z, q); V[0] = at.x - S[0]; V[1] = at.y - S[1] + 0.12; V[2] = at.z - S[2]; unita(V); for (let e = 0; e < 3; e++) D[e] = mix(D[e], V[e], q); unita(D); PM[0] = -l * 0.25; PM[1] = -1; PM[2] = 0.35 * q; perp(PM, D); }
    const p = u < 1 ? ss(0.1, 0.9, u) : 1 - ss(0, 0.7, u - 1); tira(La, Lb, l, l * mix(0.9, 0.8, p), mix(-0.1, 0.45, p), mix(-0.2, -0.45, p), esce ? -9 : s.alt + tan(s.pend) * (S[2] + T[2]) / 2 + GOMITO[z.iv]); if (primo) s.braccia[i].set(U); else frena(s.braccia[i], 18 * dt); metti(gs, O, P, v, a, i ? 10 : 6, w);
  }
  for (let i = 0; i < 2; i++) { // gambe: ginocchio e caviglia sono rimorchi del bacino
    const a = i ? 17 : 14, l = i ? -1 : 1, G = s.gambe[i], La = lungo(v, a + 1), Lb = lungo(v, a + 2), giu = 1.2 * esce * esce, dh = BACINO[z.iv] - GINOCCHIO[z.iv]; if (z.persi & (1 << a)) continue;
    if (primo) for (let j = 0; j < 2; j++) { const q = (a + 1 + j) * 3; G[j * 3] = mx(P[q], P[q + 2]); G[j * 3 + 1] = z.y + P[q + 1] * sc; G[j * 3 + 2] = mz(P[q], P[q + 2]); }
    H[0] = P[a * 3]; H[1] = P[a * 3 + 1]; H[2] = P[a * 3 + 2]; const hx = mx(H[0], H[2]), hz = mz(H[0], H[2]); verso(G, 0, hx, hz, -sn, -cs, 35 * GR); rimorchio(G, 0, hx, z.y + H[1] * sc, hz, La * sc, sotto(z, s, F, hx, hz, (sqrt(La * La - dh * dh) * cos(s.pend) - dh * sin(s.pend)) * sc, esce ? z.y : z.y + (H[1] - BACINO[z.iv]) * sc, 0.25) + (GINOCCHIO[z.iv] - giu) * sc, dt);
    const dx = G[0] - hx, dz = G[2] - hz, n = hypot(dx, dz) || 1; verso(G, 3, G[0], G[2], dx / n, dz / n, 15 * GR); const suolo = sotto(z, s, F, G[0], G[2], Lb * sc * 0.97, esce ? z.y : G[1] - GINOCCHIO[z.iv] * sc, 0.35) - giu * sc; G[6] = primo || esce ? suolo : G[6] + (suolo - G[6]) * min(1, dt * 12); rimorchio(G, 3, G[0], G[1], G[2], Lb * sc, suolo + CAVIGLIA * k * sc, dt); corpo(K, G[0], G[1], G[2]); corpo(N, G[3], G[4], G[5]); gamba(O, l, 0.35 + 0.1 * onda(m.t * 0.3 + i * 5 + z.seme), (G[6] - z.y) / sc, k); metti(gs, O, P, v, a, i ? 16 : 13, w);
  }
}

// ---------------------------------------------------------------- chi cade perché perde una gamba: la posa vera di questo momento, da cui parte la caduta
export function ricorda(z) {
  const m = z.m, u = (m.ult ||= { g: new Float32Array(76), p: v3() }), s = sin(-z.r / 2), c = cos(z.r / 2), A = z.v.A; for (let b = 0; b < 19; b++) { const i = (b < 5 ? b : b + 1) * 4; QA[0] = 0; QA[1] = s; QA[2] = 0; QA[3] = c; mq(QA, 0, QA, 0, z.G, i); QB[0] = -A[i]; QB[1] = -A[i + 1]; QB[2] = -A[i + 2]; QB[3] = A[i + 3]; mq(u.g, b * 4, QA, 0, QB, 0); }
  const x = z.P[0] - z.x, y = z.P[2] - z.z, e = z.scala * z.v.k, cs = cos(z.r), sn = sin(z.r); u.p[0] = (cs * x - sn * y) / e; u.p[1] = (z.P[1] - z.y) / e; u.p[2] = (sn * x + cs * y) / e;
}

// ---------------------------------------------------------------- preparazione, una volta sola: il movimento di base si calcola qui e si aggiunge a quelli registrati
export function creaStriscia(C) {
  if (C.clip.striscia1?.base) return; const gs = new Float32Array(76), pg = v3(), O = new Float32Array(80), P = new Float32Array(60), n = 54, inizio = C.moto.length, moto = new Int16Array(inizio + n * 79); moto.set(C.moto);
  C.corpi.forEach((v, iv) => { const k = v.k, posa = (f) => { tronco(gs, pg, f, iv); C.fk(v, gs, pg, O, P, BACINO[iv]); }; v.spalle = 0; for (let j = 0; j < 4; j++) { posa(j / 4); v.spalle += (P[23] + P[35]) / 8; } posa(1 - SFASA[0]); const R = 0.97 * (lungo(v, 8) + lungo(v, 9)), x = P[21] - (LARGO + 0.04) * k, y = P[22] - 0.046 * k; v.punta = min(PUNTA * k, P[23] + sqrt(max(0.01, R * R - x * x - y * y)) + 0.13 * k - v.spalle); });
  const v = C.corpi[0], k = v.k; for (let f = 0; f < n; f++) {
    tronco(gs, pg, f / n, 0); C.fk(v, gs, pg, O, P, BACINO[0]);
    for (let i = 0; i < 2; i++) { const a = i ? 11 : 7, b = i ? 17 : 14, l = i ? -1 : 1, u = passo(f / n, i, v.punta / k), p = u < 1 ? ss(0.1, 0.9, u) : 1 - ss(0, 0.7, u - 1); T[0] = l * W[0] * k; T[1] = W[1] * k; T[2] = v.spalle + W[2] * k; dita(i, -l * 0.2, W[3] * GR, k); for (let h = 0; h < 3; h++) S[h] = P[a * 3 + h]; tira(lungo(v, a + 1), lungo(v, a + 2), l, l * mix(0.9, 0.8, p), mix(-0.1, 0.45, p), mix(-0.2, -0.45, p), GOMITO[0]); gs.set(U, (i ? 10 : 6) * 4);
      const La = lungo(v, b + 1), Lb = lungo(v, b + 2); for (let h = 0; h < 3; h++) H[h] = P[b * 3 + h]; const y = GINOCCHIO[0] - H[1], y2 = CAVIGLIA * k - GINOCCHIO[0], r = sqrt(La * La - y * y), r2 = sqrt(Lb * Lb - y2 * y2), an = l * 0.12; K[0] = H[0] + sin(an) * r; K[1] = GINOCCHIO[0]; K[2] = H[2] - cos(an) * r; N[0] = K[0] + sin(an) * r2; N[1] = CAVIGLIA * k; N[2] = K[2] - cos(an) * r2; gamba(O, l, 0.35, 0, k); gs.set(U, (i ? 16 : 13) * 4); }
    const o = inizio + f * 79; for (let j = 0; j < 76; j++) moto[o + j] = Math.round(lim(gs[j], -1, 1) * 32767); for (let j = 0; j < 3; j++) moto[o + 76 + j] = Math.round(pg[j] * 10000);
  }
  C.moto = moto; C.clip.striscia1 = { nome: 'striscia1', fotogrammi: n, n, vel: FALCATA / DURATA, durata: DURATA, inizio, base: BACINO };
}
