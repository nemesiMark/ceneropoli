// I corpi che cadono: sedici punti uniti da aste, con pavimento, muri e attrito. Le ossa seguono i punti senza scatti e il corpo si ferma da solo.
import { mq, gv, PADRE } from './corpi.js';
const lim = (x, a, b) => (x < a ? a : x > b ? b : x), NP = 16, PASSO = 1 / 60, SOTTO = 3, DT = PASSO / SOTTO, G = 12.5, VMAX = 16, VPIANO = 8.5;
// punti: bacino, base del collo, testa, spalla-gomito-polso sinistri e destri, anca-ginocchio-caviglia sinistri e destri, petto
export const PUNTI = [0, 3, 4, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19, 2];
const RAGGI = [0.115, 0.085, 0.095, 0.085, 0.05, 0.04, 0.085, 0.05, 0.04, 0.1, 0.06, 0.05, 0.1, 0.06, 0.05, 0.115], LEGG = [0.45, 0.7, 0.9, 0.8, 1.3, 1.7, 0.8, 1.3, 1.7, 0.6, 1.1, 1.4, 0.6, 1.1, 1.4, 0.45]; // leggerezza: più alta, più il punto si sposta
// coppia di punti, distanza minima e massima (in parti di quella a riposo), rigidezza
const LEGAMI = [[9, 12, 1, 1, 1], [0, 9, 1, 1, 1], [0, 12, 1, 1, 1], [0, 15, 1, 1, 1], [15, 1, 1, 1, 1], [1, 3, 1, 1, 1], [1, 6, 1, 1, 1], [3, 6, 1, 1, 1], [15, 3, 1, 1, 1], [15, 6, 1, 1, 1], [1, 2, 1, 1, 1],
  [0, 1, 0.8, 1.01, 0.6], [15, 9, 0.86, 1.08, 0.6], [15, 12, 0.86, 1.08, 0.6], [3, 9, 0.72, 1.1, 0.5], [6, 12, 0.72, 1.1, 0.5], [3, 12, 0.76, 1.1, 0.5], [6, 9, 0.76, 1.1, 0.5], [2, 3, 0.7, 1.3, 0.5], [2, 6, 0.7, 1.3, 0.5], [2, 15, 0.74, 1.03, 0.5],
  [3, 5, 0.42, 9, 0.5], [6, 8, 0.42, 9, 0.5], [9, 11, 0.42, 9, 0.5], [12, 14, 0.42, 9, 0.5], [10, 1, 0.55, 9, 0.4], [13, 1, 0.55, 9, 0.4],
  [3, 4, 1, 1, 1], [4, 5, 1, 1, 1], [6, 7, 1, 1, 1], [7, 8, 1, 1, 1], [9, 10, 1, 1, 1], [10, 11, 1, 1, 1], [12, 13, 1, 1, 1], [13, 14, 1, 1, 1]];
const STACCO = [[10, 13, 0.15], [11, 14, 0.12], [5, 8, 0.1], [4, 7, 0.2]]; // metri tra parti che non devono entrare l'una nell'altra
const TONO = [[3, 5], [6, 8], [9, 11], [12, 14], [0, 1], [2, 15], [10, 1], [13, 1]]; // all'inizio i muscoli tengono ancora un poco
const ARTI = [[7, 8, 9, 3, 4, 5, 8], [11, 12, 13, 6, 7, 8, 8], [14, 15, 16, 9, 10, 11, 0], [17, 18, 19, 12, 13, 14, 0]]; // tre ossa, tre punti, osso da cui dipendono (×4)
const DOPO = [[3, 4], [4, 5], [6, 7], [7, 8], [9, 10], [10, 11], [12, 13], [13, 14]].map(([a, b]) => [a, b, LEGAMI.findIndex((e) => e[0] === a && e[1] === b)]);

// --- piccoli attrezzi su vettori piatti
const croce = (o, ax, ay, az, bx, by, bz) => { o[0] = ay * bz - az * by; o[1] = az * bx - ax * bz; o[2] = ax * by - ay * bx; };
const unita = (o) => { const l = Math.hypot(o[0], o[1], o[2]); if (l < 1e-6) return 0; o[0] /= l; o[1] /= l; o[2] /= l; return l; };
function base(o, i, xx, xy, xz, ux, uy, uz) { // orientamento con l'asse y lungo u e l'asse x il più vicino possibile a x
  let l = 1 / (Math.hypot(ux, uy, uz) || 1); ux *= l; uy *= l; uz *= l; const k = xx * ux + xy * uy + xz * uz; let a = xx - ux * k, b = xy - uy * k, c = xz - uz * k; l = Math.hypot(a, b, c); if (l < 1e-5) { a = Math.abs(ux) < 0.9 ? 1 - ux * ux : -uy * ux; b = Math.abs(ux) < 0.9 ? -ux * uy : 1 - uy * uy; c = Math.abs(ux) < 0.9 ? -ux * uz : -uy * uz; l = Math.hypot(a, b, c); } a /= l; b /= l; c /= l;
  const p = b * uz - c * uy, q = c * ux - a * uz, r = a * uy - b * ux, t = a + uy + r; let X, Y, Z, W;
  if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); W = 0.25 / s; X = (uz - q) * s; Y = (p - c) * s; Z = (b - ux) * s; } else if (a > uy && a > r) { const s = 2 * Math.sqrt(1 + a - uy - r); W = (uz - q) / s; X = 0.25 * s; Y = (ux + b) / s; Z = (p + c) / s; } else if (uy > r) { const s = 2 * Math.sqrt(1 + uy - a - r); W = (p - c) / s; X = (ux + b) / s; Y = 0.25 * s; Z = (q + uz) / s; } else { const s = 2 * Math.sqrt(1 + r - a - uy); W = (b - ux) / s; X = (p + c) / s; Y = (q + uz) / s; Z = 0.25 * s; }
  o[i] = X; o[i + 1] = Y; o[i + 2] = Z; o[i + 3] = W;
}
const conj = (o, i, a, j) => { o[i] = -a[j]; o[i + 1] = -a[j + 1]; o[i + 2] = -a[j + 2]; o[i + 3] = a[j + 3]; };
function verso(o, i, a, j, b, k, t) { // da a verso b, per la strada breve
  let d = 0; for (let c = 0; c < 4; c++) d += a[j + c] * b[k + c]; const s = d < 0 ? -t : t; let l = 0; for (let c = 0; c < 4; c++) { const v = a[j + c] * (1 - t) + b[k + c] * s; T4[c] = v; l += v * v; } l = 1 / Math.sqrt(l || 1); for (let c = 0; c < 4; c++) o[i + c] = T4[c] * l;
}
function minima(o, ax, ay, az, bx, by, bz) { // rotazione più piccola che porta a su b
  let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, w = 1 + ax * bx + ay * by + az * bz; if (w < 1e-4) { w = 0; if (Math.abs(ax) > 0.9) { x = -ay; y = ax; z = 0; } else { x = 0; y = -az; z = ay; } } const l = 1 / Math.hypot(x, y, z, w); o[0] = x * l; o[1] = y * l; o[2] = z * l; o[3] = w * l;
}
const T4 = new Float32Array(4), QA = new Float32Array(4), QB = new Float32Array(4), QC = new Float32Array(4), V = new Float32Array(3), X1 = new Float32Array(3), F1 = new Float32Array(3), X2 = new Float32Array(3), F2 = new Float32Array(3), RI = new Float32Array(3), CAR = new Float32Array(3), q2 = { x: 0, z: 0 };

// orientamenti a riposo di ogni corpo: servono a passare dai punti alle ossa
function riposo(v) {
  if (v.rag) return v.rag; const J = v.J, D = v.D, r = { tr: new Float32Array(12), ar: new Float32Array(4 * 2 * 4), testa: [J[12], J[13] + 0.15, J[14] + 0.03] }, d = (a, b) => [J[a * 3] - J[b * 3], J[a * 3 + 1] - J[b * 3 + 1], J[a * 3 + 2] - J[b * 3 + 2]];
  const metti = (i, x, u) => { base(QA, 0, ...x, ...u); conj(r.tr, i, QA, 0); }; metti(0, d(14, 17), d(2, 0)); metti(4, d(7, 11), d(3, 2)); metti(8, d(7, 11), [r.testa[0] - J[9], r.testa[1] - J[10], r.testa[2] - J[11]]);
  ARTI.forEach(([a, b, c], n) => { const u = [D[b * 3], D[b * 3 + 1], D[b * 3 + 2]], f = [D[c * 3], D[c * 3 + 1], D[c * 3 + 2]], h = new Float32Array(3); if (n < 2) croce(h, ...u, ...f); else h[0] = 1; unita(h); base(QA, 0, ...h, -u[0], -u[1], -u[2]); conj(r.ar, n * 8, QA, 0); base(QA, 0, ...h, -f[0], -f[1], -f[2]); conj(r.ar, n * 8 + 4, QA, 0); }); return (v.rag = r);
}

export function cade(z, spinta, R) { // prepara la caduta dalla posa del momento. spinta(punto, osso, altezza 0–1) dà la velocità in metri al secondo
  const v = z.v, k = z.scala, r = riposo(v), P = z.P, p = new Float32Array(NP * 3), o = new Float32Array(NP * 3), s = new Float32Array(NP * 3); for (let a = 0; a < NP; a++) for (let c = 0; c < 3; c++) p[a * 3 + c] = P[PUNTI[a] * 3 + c]; gv(V, 0, z.G, 16, 0, 0.15, 0.03); for (let c = 0; c < 3; c++) p[6 + c] += V[c] * k;
  const J = (a) => (a === 2 ? r.testa : [v.J[PUNTI[a] * 3], v.J[PUNTI[a] * 3 + 1], v.J[PUNTI[a] * 3 + 2]]), dis = ([a, b]) => { const A = J(a), B = J(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) * k; }, ora = ([a, b]) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]);
  for (let a = 0; a < NP; a++) { const h = spinta(a, PUNTI[a], lim((p[a * 3 + 1] - z.y) / (1.6 * k), 0, 1)); for (let c = 0; c < 3; c++) o[a * 3 + c] = p[a * 3 + c] - h[c] * DT; } s.set(p);
  const g = { p, o, s, pp: new Float32Array(p), L: LEGAMI.map(dis), N: TONO.map(ora), tono: z.causa === 'fuoco' ? 0.5 : z.zonaM === 'testa' ? 0.12 : 0.32, h: new Float32Array(NP), t: 0, tt: 0, acc: 0, quiete: 0, vecchi: new Float32Array(p), tv: 0, fermo: false, tocco: false, detto: false, salta: 0, urti: new Uint8Array(NP), appeso: 0, y0: z.y, rel: new Float32Array(16), testa: 0, testaV: (R() < 0.5 ? -1 : 1) * (0.45 + R() * 0.7), frena: 1 };
  ARTI.forEach(([, b, c], n) => { conj(QA, 0, z.G, b * 4); mq(g.rel, n * 4, QA, 0, z.G, c * 4); }); z.rag = g; return g;
}
export function risveglia(z, x, y, zz, forza) { // uno scoppio rimette in moto un corpo a terra
  const g = z.rag; if (!g || z.via) return; for (let a = 0; a < NP * 3; a += 3) { const dx = g.p[a] - x, dy = g.p[a + 1] + 0.5 - y, dz = g.p[a + 2] - zz, l = Math.hypot(dx, dy, dz) || 1, f = forza / (0.6 + l) * DT; g.o[a] = g.p[a] - dx / l * f; g.o[a + 1] = g.p[a + 1] - dy / l * f; g.o[a + 2] = g.p[a + 2] - dz / l * f; } g.fermo = false; g.tt = 0; g.quiete = 0; g.tv = 0; g.frena = 1; g.y0 = -1e3;
}

function tira(p, a, b, t, k) { // porta due punti alla distanza t
  const A = a * 3, B = b * 3, dx = p[B] - p[A], dy = p[B + 1] - p[A + 1], dz = p[B + 2] - p[A + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, wa = LEGG[a], wb = LEGG[b], s = (d - t) / d * k / (wa + wb); p[A] += dx * s * wa; p[A + 1] += dy * s * wa; p[A + 2] += dz * s * wa; p[B] -= dx * s * wb; p[B + 1] -= dy * s * wb; p[B + 2] -= dz * s * wb;
}
// il punto b non passa dalla parte sbagliata della linea tra a e c. Le tre spinte si compensano: nessuna forza nasce dal nulla
function cerniera(p, a, b, c, rx, ry, rz, tol, k) {
  const A = a * 3, B = b * 3, C = c * 3, e = (p[B] - (p[A] + p[C]) * 0.5) * rx + (p[B + 1] - (p[A + 1] + p[C + 1]) * 0.5) * ry + (p[B + 2] - (p[A + 2] + p[C + 2]) * 0.5) * rz + tol; if (e >= 0) return; const wa = LEGG[a], wb = LEGG[b], wc = LEGG[c], s = -e * k / (wb + (wa + wc) * 0.25), sa = s * wa * 0.5, sb = s * wb, sc = s * wc * 0.5;
  p[A] -= rx * sa; p[A + 1] -= ry * sa; p[A + 2] -= rz * sa; p[B] += rx * sb; p[B + 1] += ry * sb; p[B + 2] += rz * sb; p[C] -= rx * sc; p[C + 1] -= ry * sc; p[C + 2] -= rz * sc;
}
function piega(p, a, b, c, F, Ux, Uy, Uz, segno, k) { // ginocchia e gomiti si piegano da un lato solo: il davanti del busto, portato lungo l'arto, dice quale
  const A = a * 3, B = b * 3; let tx = p[B] - p[A], ty = p[B + 1] - p[A + 1], tz = p[B + 2] - p[A + 2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const q = 1 - (Ux * tx + Uy * ty + Uz * tz); if (q < 0.25) return; const m = (tx * F[0] + ty * F[1] + tz * F[2]) / q; cerniera(p, a, b, c, (F[0] - m * (tx - Ux)) * segno, (F[1] - m * (ty - Uy)) * segno, (F[2] - m * (tz - Uz)) * segno, 0.004, k);
}
function telai(p) { // lato e davanti di bacino e petto
  X1[0] = p[27] - p[36]; X1[1] = p[28] - p[37]; X1[2] = p[29] - p[38]; croce(F1, X1[0], X1[1], X1[2], p[45] - p[0], p[46] - p[1], p[47] - p[2]); unita(F1); X2[0] = p[9] - p[18]; X2[1] = p[10] - p[19]; X2[2] = p[11] - p[20]; croce(F2, X2[0], X2[1], X2[2], p[3] - p[45], p[4] - p[46], p[5] - p[47]); unita(F2);
}

function vita(p, ux, uy, uz, max, k) { // la schiena non si avvita: oltre `max` spalle e fianchi tornano indietro insieme, in parti che si compensano
  let d = X1[0] * ux + X1[1] * uy + X1[2] * uz; let ax = X1[0] - ux * d, ay = X1[1] - uy * d, az = X1[2] - uz * d; const la = Math.hypot(ax, ay, az); d = X2[0] * ux + X2[1] * uy + X2[2] * uz; let bx = X2[0] - ux * d, by = X2[1] - uy * d, bz = X2[2] - uz * d; const lb = Math.hypot(bx, by, bz); if (la < 1e-3 || lb < 1e-3) return; ax /= la; ay /= la; az /= la; bx /= lb; by /= lb; bz /= lb;
  const co = ax * bx + ay * by + az * bz, si = ux * (ay * bz - az * by) + uy * (az * bx - ax * bz) + uz * (ax * by - ay * bx), f = Math.atan2(si, co), e = Math.abs(f) - max; if (e <= 0) return; const Ia = la * la / LEGG[9], Ib = lb * lb / LEGG[3], t = Math.min(e, 0.5) * k * Math.sign(f), ra = t * Ib / (Ia + Ib) * la * 0.5, rb = -t * Ia / (Ia + Ib) * lb * 0.5;
  const mx = (uy * az - uz * ay) * ra, my = (uz * ax - ux * az) * ra, mz = (ux * ay - uy * ax) * ra, nx = (uy * bz - uz * by) * rb, ny = (uz * bx - ux * bz) * rb, nz = (ux * by - uy * bx) * rb; p[27] += mx; p[28] += my; p[29] += mz; p[36] -= mx; p[37] -= my; p[38] -= mz; p[9] += nx; p[10] += ny; p[11] += nz; p[18] -= nx; p[19] -= ny; p[20] -= nz;
}

function passo(z, g, F, ev) {
  const p = g.p, o = g.o, k = z.scala, L = g.L; g.t += PASSO; if ((g.tocco && g.appoggi) || g.appeso > 1) g.tt += PASSO; else g.tt = Math.max(0, g.tt - PASSO * 2); g.pp.set(p);
  // quota sotto ogni punto: vale per tutto il passo. Conta solo ciò che sta sotto il punto, non il mobile di fianco
  for (let i = 0; i < NP; i++) { const a = i * 3, y = Math.max(p[a + 1], o[a + 1], g.t < 0.5 ? g.y0 : -1e3) + 0.14; let q = F.appoggio(p[a], p[a + 2], y, 0); if (q.u && q.y > p[a + 1] + 0.06) q = F.appoggio(p[a], p[a + 2], q.y - 0.01, 0); g.h[i] = q.y + RAGGI[i] * k; }
  const calma = lim((g.tt - 0.25) / 0.8, 0, 1), aria = 0.9985 - calma * 0.1, terra = 0.965 - calma * 0.55; let tocchi = 0; for (let i = 0; i < NP; i++) if (p[i * 3 + 1] < g.h[i] + 0.012) tocchi++; g.appoggi = tocchi; const fr = (tocchi > 2 ? terra : aria) * g.frena, tono = g.tono * Math.max(0, 1 - g.t / 0.55);
  for (let u = 0; u < SOTTO; u++) {
    for (let a = 0; a < NP * 3; a += 3) { let vx = (p[a] - o[a]) * fr, vy = (p[a + 1] - o[a + 1]) * fr, vz = (p[a + 2] - o[a + 2]) * fr; const l = Math.hypot(vx, vz), m = VPIANO * DT; if (l > m) { vx *= m / l; vz *= m / l; } vy = lim(vy, -VMAX * DT, VMAX * 0.55 * DT) - G * DT * DT * Math.min(1, g.frena * 1.5); o[a] = p[a]; o[a + 1] = p[a + 1]; o[a + 2] = p[a + 2]; p[a] += vx; p[a + 1] += vy; p[a + 2] += vz; }
    if (tono > 0.002) for (let i = 0; i < TONO.length; i++) tira(p, TONO[i][0], TONO[i][1], g.N[i], tono);
    telai(p); let l = 1 / (Math.hypot(p[45] - p[0], p[46] - p[1], p[47] - p[2]) || 1); const ux = (p[45] - p[0]) * l, uy = (p[46] - p[1]) * l, uz = (p[47] - p[2]) * l; l = 1 / (Math.hypot(p[3] - p[45], p[4] - p[46], p[5] - p[47]) || 1); const wx = (p[3] - p[45]) * l, wy = (p[4] - p[46]) * l, wz = (p[5] - p[47]) * l;
    { const dx = p[3] - p[0], dy = p[4] - p[1], dz = p[5] - p[2], n = 1 / (Math.hypot(dx, dy, dz) || 1); vita(p, dx * n, dy * n, dz * n, 0.75, 0.5); }
    piega(p, 9, 10, 11, F1, ux, uy, uz, 1, 0.5); piega(p, 12, 13, 14, F1, ux, uy, uz, 1, 0.5); piega(p, 3, 4, 5, F2, wx, wy, wz, -1, 0.3); piega(p, 6, 7, 8, F2, wx, wy, wz, -1, 0.3);
    cerniera(p, 15, 9, 10, -F1[0], -F1[1], -F1[2], 0.05 * k, 0.4); cerniera(p, 15, 12, 13, -F1[0], -F1[1], -F1[2], 0.05 * k, 0.4); cerniera(p, 1, 15, 0, -F1[0], -F1[1], -F1[2], 0.05 * k, 0.4); // anche e schiena non si piegano all'indietro
    for (let it = 0; it < 4; it++) {
      for (const [a, b, m] of STACCO) { const A = a * 3, B = b * 3, d = Math.hypot(p[A] - p[B], p[A + 1] - p[B + 1], p[A + 2] - p[B + 2]); if (d < m * k) tira(p, a, b, m * k, 0.4); }
      for (let q = 0; q < 4; q++) { const n = q < 2 ? 4 + q : 5 + q, i = n * 3, dx = p[3] - p[0], dy = p[4] - p[1], dz = p[5] - p[2], t = lim(((p[i] - p[0]) * dx + (p[i + 1] - p[1]) * dy + (p[i + 2] - p[2]) * dz) / (dx * dx + dy * dy + dz * dz + 1e-6), 0, 0.92), ex = p[i] - p[0] - dx * t, ey = p[i + 1] - p[1] - dy * t, ez = p[i + 2] - p[2] - dz * t, d = Math.hypot(ex, ey, ez) || 1e-4, m = 0.17 * k; if (d < m) { const w = LEGG[n], w0 = LEGG[0] * (1 - t), w1 = LEGG[1] * t, s = (m - d) / d * 0.5 / (w + w0 * (1 - t) + w1 * t); p[i] += ex * s * w; p[i + 1] += ey * s * w; p[i + 2] += ez * s * w; p[0] -= ex * s * w0; p[1] -= ey * s * w0; p[2] -= ez * s * w0; p[3] -= ex * s * w1; p[4] -= ey * s * w1; p[5] -= ez * s * w1; } } // braccia fuori dal busto
      for (let i = 0; i < LEGAMI.length; i++) { const e = LEGAMI[i], a = e[0] * 3, b = e[1] * 3, r = L[i]; if (e[2] === e[3]) { tira(p, e[0], e[1], r, 1); continue; } const d = Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]); if (d < r * e[2]) tira(p, e[0], e[1], r * e[2], e[4]); else if (d > r * e[3]) tira(p, e[0], e[1], r * e[3], e[4]); }
      for (let i = 0; i < NP; i++) { const a = i * 3, d = g.h[i] - p[a + 1]; if (d <= 0) continue; if (!g.tocco && (i < 3 || i === 15) && g.t > 0.1) { g.tocco = true; ev('tonfo', z); } const s = d > 0.22 ? 0.004 : Math.min(d, 0.016); p[a + 1] += s; if (o[a + 1] < p[a + 1]) o[a + 1] = p[a + 1]; // mai un rimbalzo
        const dx = p[a] - o[a], dz = p[a + 2] - o[a + 2], m = Math.hypot(dx, dz), t = 0.8 * s + 0.00012, f = m <= t ? 1 : t / m; p[a] -= dx * f; p[a + 2] -= dz * f; }
    }
  }
  // muri e mobili: il punto torna fuori e perde la velocità. Se il muro tende un arto, o lo respinge di continuo, quel punto smette di urtare
  for (let i = 0; i < NP; i++) { if (g.salta >> i & 1) continue; const a = i * 3; if (g.tt > 0.4 && Math.abs(p[a] - g.pp[a]) + Math.abs(p[a + 2] - g.pp[a + 2]) < 2e-4) continue; const r = Math.min(0.11, RAGGI[i] * k); q2.x = p[a]; q2.z = p[a + 2]; if (F.raccogli(q2.x, q2.z, r, p[a + 1] - r * 0.5, p[a + 1] + r * 0.6) && F.spingi(q2, r)) { if (Math.abs(q2.x - p[a]) + Math.abs(q2.z - p[a + 2]) > 0.008 && ++g.urti[i] > 18) { g.salta |= 1 << i; continue; } o[a] += q2.x - p[a]; o[a + 2] += q2.z - p[a + 2]; const nx = q2.x - p[a], nz = q2.z - p[a + 2], n = Math.hypot(nx, nz) || 1, w = Math.min(0, ((p[a] - g.pp[a]) * nx + (p[a + 2] - g.pp[a + 2]) * nz) / n / SOTTO); p[a] = q2.x; p[a + 2] = q2.z; o[a] = p[a] - ((p[a] - o[a]) - nx / n * w) * 0.6; o[a + 2] = p[a + 2] - ((p[a + 2] - o[a + 2]) - nz / n * w) * 0.6; } }
  for (const [a, b, i] of DOPO) { const A = a * 3, B = b * 3; if (Math.hypot(p[A] - p[B], p[A + 1] - p[B + 1], p[A + 2] - p[B + 2]) > L[i] * 1.14) g.salta |= 1 << b; }
  q2.x = p[0]; q2.z = p[2]; F.entro(q2); if (q2.x !== p[0] || q2.z !== p[2]) for (let a = 0; a < NP * 3; a += 3) { p[a] += q2.x - g.pp[0]; p[a + 2] += q2.z - g.pp[2]; o[a] = p[a]; o[a + 2] = p[a + 2]; }
  // riposo: ogni quarto di secondo si guarda quanto il corpo si è spostato davvero. Se è fermo, o se è passato troppo tempo, la velocità scende a zero
  g.tv += PASSO; if (g.tv >= 0.25) { let m = 0; g.appeso = Math.hypot(p[0] - g.vecchi[0], p[1] - g.vecchi[1], p[2] - g.vecchi[2]) < 0.05 && g.t > 0.6 ? g.appeso + 1 : 0; // anche un corpo rimasto appeso a qualcosa si calma
     for (let a = 0; a < NP * 3; a++) m = Math.max(m, Math.abs(p[a] - g.vecchi[a])); g.vecchi.set(p); g.tv = 0; g.quiete = m < 0.014 && g.t > 0.6 ? g.quiete + 1 : 0; }
  if ((g.quiete > 0 && (g.tocco || g.appeso > 2)) || g.tt > 3.2 || g.t > 14) g.frena = Math.max(0, g.frena - PASSO * 3); else g.frena = Math.min(1, g.frena + PASSO * 3); if (g.frena <= 0) { g.fermo = true; g.pp.set(p); }
}

export function avanza(z, dt, F, ev) {
  const g = z.rag; g.acc = Math.min(0.07, g.acc + dt); while (g.acc >= PASSO && !g.fermo) { g.acc -= PASSO; passo(z, g, F, ev); } const t = g.fermo ? 1 : lim(g.acc / PASSO, 0, 1), s = g.s; for (let a = 0; a < NP * 3; a++) s[a] = g.pp[a] + (g.p[a] - g.pp[a]) * t; vesti(z, s, dt); if (g.fermo && !g.detto) { g.detto = true; ev('fermo', z); }
}

export function vesti(z, p, dt) { // dai punti alle ossa. Ogni osso parte dall'orientamento che aveva: così non gira mai di scatto
  const g = z.rag, Gz = z.G, P = z.P, v = z.v, k = z.scala, r = riposo(v), D = v.D, w = 1 - Math.exp(-dt * 9), entra = 1 - Math.exp(-dt * 26);
  telai(p); const tronco = (i, X, a, b, j) => { base(QA, 0, X[0], X[1], X[2], p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]); mq(QB, 0, QA, 0, r.tr, j); verso(Gz, i * 4, Gz, i * 4, QB, 0, entra); }; tronco(0, X1, 0, 45, 0); tronco(2, X2, 45, 3, 4); verso(Gz, 4, Gz, 0, Gz, 8, 0.5);
  { let hx = p[6] - p[3], hy = p[7] - p[4], hz = p[8] - p[5]; const l = 1 / (Math.hypot(hx, hy, hz) || 1); hx *= l; hy *= l; hz *= l; const piano = lim(1.25 - Math.abs(hy) * 1.6, 0, 1); g.testa += (g.testaV * piano * (g.tocco ? 1 : 0.2) - g.testa) * (1 - Math.exp(-dt * 5)); base(QA, 0, X2[0], X2[1], X2[2], hx, hy, hz); mq(QB, 0, QA, 0, r.tr, 8); const s = Math.sin(g.testa / 2); QC[0] = hx * s; QC[1] = hy * s; QC[2] = hz * s; QC[3] = Math.cos(g.testa / 2); mq(QA, 0, QC, 0, QB, 0); verso(Gz, 16, Gz, 16, QA, 0, entra); verso(Gz, 12, Gz, 8, Gz, 16, 0.5); mq(Gz, 20, Gz, 16, APERTA, 0); }
  for (const i of [6, 10]) verso(Gz, i * 4, Gz, i * 4, Gz, 8, entra);
  const metti = (i) => { const a = PADRE[i]; gv(V, 0, Gz, a * 4, D[i * 3], D[i * 3 + 1], D[i * 3 + 2]); for (let c = 0; c < 3; c++) P[i * 3 + c] = P[a * 3 + c] + V[c] * k; }; for (let c = 0; c < 3; c++) { P[c] = p[c]; P[6 + c] = p[45 + c]; P[9 + c] = p[3 + c]; } metti(1); for (const i of [4, 5, 6, 10]) metti(i);
  for (let n = 0; n < 4; n++) {
    const [b1, b2, b3, p1, p2, p3, pd] = ARTI[n], a = p1 * 3, b = p2 * 3, c = p3 * 3; let ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], fx = p[c] - p[b], fy = p[c + 1] - p[b + 1], fz = p[c + 2] - p[b + 2], l = 1 / (Math.hypot(ux, uy, uz) || 1); ux *= l; uy *= l; uz *= l; l = 1 / (Math.hypot(fx, fy, fz) || 1); fx *= l; fy *= l; fz *= l; croce(CAR, ux, uy, uz, fx, fy, fz); const piegato = Math.hypot(CAR[0], CAR[1], CAR[2]);
    // cerniera: dal piano dell'arto se è piegato, dal busto se è dritto
    gv(V, 0, Gz, pd * 1 === 8 ? 8 : 0, D[b2 * 3], D[b2 * 3 + 1], D[b2 * 3 + 2]); unita(V); minima(QA, V[0], V[1], V[2], ux, uy, uz); mq(QB, 0, QA, 0, Gz, pd === 8 ? 8 : 0); const diritto = 1 + V[0] * ux + V[1] * uy + V[2] * uz; conj(QC, 0, r.ar, n * 8); gv(RI, 0, QC, 0, 1, 0, 0); gv(X1, 0, QB, 0, RI[0], RI[1], RI[2]); const t = lim((piegato - 0.12) / 0.3, 0, 1), bd = diritto < 0.25 ? 0 : 1; if (piegato > 1e-5) { const sg = CAR[0] * X1[0] + CAR[1] * X1[1] + CAR[2] * X1[2] < -0.2 * piegato ? 0.25 : 1; for (let q = 0; q < 3; q++) X1[q] = X1[q] * (1 - t * sg) * bd + CAR[q] / piegato * (t * sg + (1 - bd) * 0.01); }
    for (const [bo, off, dx, dy, dz, fi] of [[b1, 0, ux, uy, uz, b2], [b2, 4, fx, fy, fz, b3]]) { gv(V, 0, Gz, bo * 4, D[fi * 3], D[fi * 3 + 1], D[fi * 3 + 2]); unita(V); minima(QA, V[0], V[1], V[2], dx, dy, dz); mq(Gz, bo * 4, QA, 0, Gz, bo * 4); base(QA, 0, X1[0], X1[1], X1[2], -dx, -dy, -dz); mq(QB, 0, QA, 0, r.ar, n * 8 + off); verso(Gz, bo * 4, Gz, bo * 4, QB, 0, w); }
    verso(g.rel, n * 4, g.rel, n * 4, n < 2 ? MOLLE : PENDE[n - 2], 0, 1 - Math.exp(-dt * 3)); mq(Gz, b3 * 4, Gz, b2 * 4, g.rel, n * 4); for (let q = 0; q < 3; q++) { P[b1 * 3 + q] = p[a + q]; P[b2 * 3 + q] = p[b + q]; P[b3 * 3 + q] = p[c + q]; }
  }
  z.x = p[0]; z.y = p[1] - 0.1; z.z = p[2];
}
const giro = (x, y, z, a) => { const l = Math.hypot(x, y, z), s = Math.sin(a / 2) / l; return new Float32Array([x * s, y * s, z * s, Math.cos(a / 2)]); }, APERTA = giro(1, 0, 0, 0.3), MOLLE = giro(1, 0, 0, 0.0001), PENDE = [giro(1, 0.5, 0, 0.55), giro(1, -0.5, 0, 0.55)]; // bocca aperta, mani e piedi abbandonati
