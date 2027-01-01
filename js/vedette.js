// Torri di guardia con la scaletta: dove stanno, che cosa urtano, come ci si sale. Nel modello il centro del piano è l'origine e la scaletta sta davanti (+z).
import { S, H, caso } from './mappa.js';
import { MIS } from './misure.js';

export const TORRI = { // alto: il piano; zp e zc: la scaletta a terra e al piano; passo: tra due pioli; varco: mezza larghezza dell'apertura nel parapetto
  vedetta1: { alto: 4.99, zp: 2.32, zc: 1.57, passo: 0.30, varco: 0.44, suono: 'legno' },
  vedetta2: { alto: 6.40, zp: 2.30, zc: 1.57, passo: 0.28, varco: 0.48, suono: 'metallo' },
};
export const SCOSTO = 0.42, AVANTI = 1.14; // quanto sta il corpo fuori dai pioli; passo sul piano alla fine della salita
export function vedetta(t, x, z, r, y) { // px, pz: il piede della scaletta; nodo: la cella dei percorsi dove si aspetta il turno
  const T = TORRI[t], c = Math.cos(r), s = Math.sin(r), b = T.zp + SCOSTO; return { t, T, x, y, z, r, c, s, px: x + b * s, pz: z + b * c, nodo: -1 };
}
// dove sta chi si arrampica: q è l'altezza da terra, oltre il piano diventa il passo in avanti
export function puntoScala(v, q, o) { const { T } = v, su = Math.min(q, T.alto), b = T.zp + (T.zc - T.zp) * su / T.alto + SCOSTO - Math.max(0, q - T.alto); o.x = v.x + b * v.s; o.y = v.y + su; o.z = v.z + b * v.c; return o; }
// la torre su cui sta chi si trova in questo punto
export function vedettaSotto(M, x, y, z) { for (const v of M.vedette) { if (Math.abs(x - v.x) > 1.9 || Math.abs(z - v.z) > 1.9) continue; const h = y - v.y - v.T.alto; if (h > -0.5 && h < 2.3) return v; } return null; }

// ---------------------------------------------------------------- ingombri: da terra si passa solo davanti, in alto il parapetto trattiene
// vuoto: ferma chi cammina, non i colpi; chiude: nei percorsi di lì non si passa; liscio: non ci si sta in piedi; soloColpi: chi cammina non lo tocca
const VUOTO = { vuoto: true }, CROCE = { vuoto: true, chiude: true }, LISCIO = { liscio: true }, TETTO = { liscio: true, soloColpi: true };
function ingombri(v, urto) {
  const { T, x, y, z, r, c, s } = v, A = T.alto, L = T.suono, legno = L === 'legno', w = legno ? 1.66 : 1.45;
  const u = (a, b, hx, hz, y0, y1, o, che = L) => Object.assign(urto(x + a * c + b * s, z - a * s + b * c, r, hx, hz, y + y0, y + y1, che), o, { torre: v });
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) if (legno) { u(i * 1.57, j * 1.57, 0.13, 0.13, 0, 2.3); u(i * 1.45, j * 1.45, 0.11, 0.11, 2.3, 4.7, LISCIO); u(i * 1.44, j * 1.44, 0.06, 0.06, A, 7.3, LISCIO); } else u(i * 1.35, j * 1.35, 0.05, 0.05, 0, 8.5, LISCIO);
    u(i * w, 0, 0.06, 1.6, 0, 2.2, CROCE); // croci di assi o di tubi
    if (legno) { u(i * 1.43, 0, 0.13, 1.56, A, A + 0.85, LISCIO, 'stoffa'); u(i * 0.87, 1.43, 0.43, 0.13, A, A + 0.85, LISCIO, 'stoffa'); } else { u(i * 1.43, 0, 0.05, 1.5, A, A + 1, LISCIO); u(i * 0.99, 1.43, 0.51, 0.05, A, A + 1, LISCIO); }
  }
  u(0, -w, 1.6, 0.06, 0, 2.2, CROCE); u(0, 2.15, 0.27, 0.2, 0, 2.2, VUOTO); u(0, 0, 1.5, 1.5, A - 0.14, A); // dietro; scaletta; piano
  u(0, 1.5, T.varco, 0.05, A, A + 0.5, VUOTO); // dal varco si cade solo con un salto
  if (legno) { u(0, -1.43, 1.3, 0.13, A, A + 0.85, LISCIO, 'stoffa'); u(0, 0, 1.88, 1.93, 7.35, 7.6, TETTO, 'metallo'); } else { u(0, -1.43, 1.5, 0.05, A, A + 1, VUOTO); u(0, -1.27, 1.45, 0.19, A, A + 0.45, LISCIO, 'stoffa'); }
}

// ---------------------------------------------------------------- dove stanno: larghi e incroci con la vista aperta, lontane tra loro
const VISTE = [[158, 61], [158.6, 54], [87.3, 406.7], [85.9, 406.9], [205, 318], [204, 312], [159.9, 478.2], [205, 294]]; // inquadrature del menu e partenza: restano libere
export function torrette(M, { quota, strada, ogg, urto }, quante = 22) {
  const { edDi, pieno, blocco, hT, vedette } = M, R = caso(5519), rf = (a, b) => a + R() * (b - a), N = S + 1, somma = new Int32Array(N * N);
  // celle occupate, sommate: il conto di un rettangolo costa quattro letture
  for (let z = 0; z < S; z++) { let r = 0; for (let x = 0; x < S; x++) { const c = z * S + x, h = z * N + x; if (edDi[c] || pieno[c] || blocco[c] || hT[h] > 0.25 || x < 12 || z < 12 || x > S - 13 || z > S - 13 || (z > 230 && z < 250)) r++; somma[h + N + 1] = somma[h + 1] + r; } }
  const conta = (x0, z0, x1, z1) => somma[z1 * N + x1] - somma[z0 * N + x1] - somma[z1 * N + x0] + somma[z0 * N + x0], pal = (x, z, g) => { for (let j = -g; j <= g; j++) for (let i = -g; i <= g; i++) if (edDi[(z + j) * S + x + i]) return true; return false; };
  // quadrato di mezzo lato m contro un rettangolo ruotato, con il centro a (dx, dz) da quello del quadrato
  const tocca = (dx, dz, c, s, hx, hz, m) => { const C = Math.abs(c), D = Math.abs(s); return Math.abs(dx) < m + C * hx + D * hz && Math.abs(dz) < m + D * hx + C * hz && Math.abs(dx * c - dz * s) < hx + m * (C + D) && Math.abs(dx * s + dz * c) < hz + m * (C + D); };
  // ciò che può toccare la torre, in quadri da 8 m: ostacoli bassi (la base) e cose alte (il piano)
  const Q = 8, NQ = Math.ceil(S / Q), bassi = [], alti = [], mette = (g, x, z, l, q) => { for (let j = Math.max(0, Math.floor((z - l) / Q)); j <= Math.min(NQ - 1, Math.floor((z + l) / Q)); j++) for (let i = Math.max(0, Math.floor((x - l) / Q)); i <= Math.min(NQ - 1, Math.floor((x + l) / Q)); i++) (g[j * NQ + i] ||= []).push(q); };
  for (const u of M.urti) if (u.y0 < 2 && u.y1 - u.y0 > 0.3 && !edDi[Math.floor(u.z) * S + Math.floor(u.x)]) mette(bassi, u.x, u.z, Math.hypot(u.hx, u.hz) + 4, u);
  for (const o of M.oggetti) { const d = o.mis || MIS[o.t], c = Math.cos(o.r), s = Math.sin(o.r); let hx, hz, a = 0, b = 0; if (o.t === 'campata') { hx = 12; hz = 0.6; } else if (o.t === 'cavoRotto') hx = hz = 2.5; else { if (!d || o.y + d[1] * o.s < 2.3) continue; hx = d[0] * o.s / 2; hz = d[2] * o.s / 2; if (d.length > 3) { a = (d[3] + d[0] / 2) * o.s; b = (d[5] + d[2] / 2) * o.s; } } mette(alti, o.x, o.z, Math.hypot(hx, hz) + Math.hypot(a, b) + 3, { x: o.x + a * c + b * s, z: o.z - a * s + b * c, c, s, hx, hz }); }
  // tra la torre e un'auto restano almeno 90 cm: il gonfio deve passare
  const libero = (x, z, c, s) => { const q = Math.floor(z / Q) * NQ + Math.floor(x / Q), fx = x + 3.1 * s, fz = z + 3.1 * c; for (const u of bassi[q] || []) if (tocca(u.x - x, u.z - z, u.c, u.s, u.hx, u.hz, 2.55) || tocca(u.x - fx, u.z - fz, u.c, u.s, u.hx, u.hz, 1)) return false; for (const u of alti[q] || []) if (tocca(u.x - x, u.z - z, u.c, u.s, u.hx, u.hz, 2.2) || tocca(u.x - fx, u.z - fz, u.c, u.s, u.hx, u.hz, 0.9)) return false; return true; };
  const vista = (x, z) => { let t = 0; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, dx = Math.sin(a), dz = Math.cos(a); let d = 4; for (; d < 120; d += 3) { const X = Math.floor(x + dx * d), Z = Math.floor(z + dz * d); if (X < 0 || Z < 0 || X >= S || Z >= S) break; const e = edDi[Z * S + X]; if (e && M.edifici[e].n * H > 6.5) break; } t += d; } return t / 24; };
  const posti = [], lato = 24; // qualche prova in ogni quadro di città, poi si tengono i migliori
  for (let j = 0; j < S / lato; j++) for (let i = 0; i < S / lato; i++) for (let k = 0, n = 0; k < 70 && n < 4; k++) {
    const X = Math.floor(rf(i, i + 1) * lato), Z = Math.floor(rf(j, j + 1) * lato); if (X < 14 || Z < 14 || X > S - 15 || Z > S - 15 || conta(X - 2, Z - 2, X + 3, Z + 3)) continue; const x = X + 0.5, z = Z + 0.5;
    if (pal(X, Z, 4) || VISTE.some((q) => Math.hypot(q[0] - x, q[1] - z) < 8) || M.alberi.some((a) => Math.hypot(a.x - x, a.z - z) < 4.2)) continue;
    let r = -1, m = 0; const da = Math.floor(R() * 4); for (let q = 0; q < 4; q++) { const g = (da + q) % 4, s = [0, 1, 0, -1][g], c = [1, 0, -1, 0][g]; let l = 0; for (let b = 3; b < 10; b++) { const u = X + b * s, w = Z + b * c, a = Math.abs(c), d = Math.abs(s); if (conta(u - a, w - d, u + a + 1, w + d + 1)) break; l++; } if (l >= 3 && l > m && libero(x, z, c, s)) { m = l; r = g; } } if (r < 0) continue; // la scaletta va dove c'è più posto davanti
    const a = [-1.5, 1.5].flatMap((q) => [quota(x + q, z - 1.5), quota(x + q, z + 1.5)]), piano = Math.max(...a) - Math.min(...a); if (piano > 0.2) continue; n++;
    posti.push({ x, z, r: r * Math.PI / 2, y: Math.min(...a, quota(x, z)), piano, v: vista(x, z) + m - (strada(X, Z) ? 14 : 0) + rf(0, 8) });
  }
  posti.sort((a, b) => b.v - a.v); let ferro = vedette.filter((v) => v.t === 'vedetta2').length;
  for (const d of [84, 70, 58]) for (const q of posti) { if (vedette.length >= quante) break; if (vedette.some((v) => Math.hypot(v.x - q.x, v.z - q.z) < d)) continue; const t = q.piano < 0.03 && ferro * 2 <= vedette.length ? 'vedetta2' : 'vedetta1'; if (t === 'vedetta2') ferro++; ogg(t, q.x, q.y, q.z, q.r, { libero: true }); vedette.push(vedetta(t, q.x, q.z, q.r, q.y)); }
  for (const v of vedette) { ingombri(v, urto); M.bottini.push({ x: v.x - 0.5 * v.s, y: v.y + v.T.alto, z: v.z - 0.5 * v.c, f: 0, ed: 0, zona: 'torretta' }); }
}

// ---------------------------------------------------------------- con E si sale, e dal piano si scende
export function offriScale(G) {
  const { giocatore: g, M } = G, { p } = g; if (g.scala || !p.vivo) return;
  for (const v of M.vedette) {
    const dx = p.x - v.x, dz = p.z - v.z; if (dx * dx + dz * dz > 25) continue; const giu = p.torre === v, b = dx * v.s + dz * v.c, q = giu ? 1.5 : 2.1; if (!giu && (b < 2.25 || Math.abs(p.y - v.y) > 1)) continue;
    G.offri({ id: giu ? 'scendi' : 'sali', testo: giu ? 'Scendi dalla torre di guardia' : 'Sali sulla torre di guardia', x: v.x + q * v.s, y: v.y + (giu ? v.T.alto + 0.3 : 1.5), z: v.z + q * v.c, raggio: giu ? 1.5 : 1.7, fai: () => g.prendi(v, !giu) });
  }
}
