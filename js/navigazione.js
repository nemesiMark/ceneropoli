// Rete di cammino: una cella per metro e per piano, collegata attraverso porte, scale e passerelle.
// La distanza dal giocatore si calcola a pezzi, un po' per fotogramma, e tutti gli zombie la leggono.
import { S, H, N2, LIV, B, PASSA, inStrada } from './mappa.js';
const DX = [1, -1, 0, 0], DZ = [0, 0, 1, -1], INF = 65535;
// Ogni passaggio tra due celle è un numero: 0 = chiuso; nei bit bassi 1, 2 o 3 = si scende di un piano, si resta, si sale. Più 16 = si scavalca, 32 = c'è un oggetto in mezzo, 64 e 128 = un oggetto taglia la diagonale verso +z e verso −z.
const SALTO = 16, STRETTO = 32, CHIUSO = SALTO | STRETTO, OLTRE = 9, LARGO = 0.15, COSTO = Uint8Array.from({ length: 16 }, (_, i) => 1 + (i & 1 ? 7 : 0) + (i & 2 ? OLTRE : 0));

export function quotaSup(s, x, z) { const t = s.asse === 'x' ? (x - s.x0) / (s.x1 - s.x0) : (z - s.z0) / (s.z1 - s.z0); return s.ya + (s.yb - s.ya) * Math.min(1, Math.max(0, t)); }

export function creaNavigazione(M) {
  const { pav, mx, mz, pieno, scavo, edDi, blocco, hT, edifici } = M, TOT = N2 * LIV;
  const quota = new Float32Array(TOT).fill(-99), vic = new Uint8Array(TOT * 4), extra = new Uint8Array(TOT);
  const piana = (h) => h; for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const k = z * S + x; if (!edDi[k] || scavo[k] & 1) { const i = z * (S + 1) + x; const q = M.giu(k) ? inStrada : piana; quota[k] = (q(hT[i]) + q(hT[i + 1]) + q(hT[i + S + 1]) + q(hT[i + S + 2])) / 4; } }
  for (let f = 0; f < LIV; f++) for (let k = 0; k < N2; k++) if (pav[f * N2 + k] && !(f === 0 && !edDi[k]) && !(pieno[k] && f !== pieno[k] && !(scavo[k] >> f & 1))) quota[f * N2 + k] = f * H;
  for (let k = 0; k < N2; k++) if (pieno[k] && pieno[k] < LIV && !(scavo[k] >> pieno[k] & 1)) quota[pieno[k] * N2 + k] = pieno[k] * H; // tetti dei palazzi chiusi: ci si arriva saltando
  for (const s of M.sup) for (let z = s.z0; z < s.z1; z++) for (let x = s.x0; x < s.x1; x++) { const y = quotaSup(s, x + 0.5, z + 0.5); quota[Math.floor((y + 0.001) / H) * N2 + z * S + x] = y; if (s.tipo === 'crollo' && y > 1.9) quota[z * S + x] = Math.max(quota[z * S + x], M.giu(z * S + x) ? -0.12 : 0); }
  for (const i of [0, 1, 2, S - 3, S - 2, S - 1]) for (let q = 0; q < S; q++) quota[i * S + q] = quota[q * S + i] = -99; // oltre il bordo non si va: BORDO in fisica.js
  function bordo(L, x, z, d) { const k = L * N2; return d === 0 ? mx[k + z * S + x + 1] : d === 1 ? mx[k + z * S + x] : d === 2 ? mz[k + (z + 1) * S + x] : mz[k + z * S + x]; }
  function collega(f, x, z) {
    const k = f * N2 + z * S + x, y = quota[k]; for (let d = 0; d < 4; d++) {
      vic[k * 4 + d] = 0; const X = x + DX[d], Z = z + DZ[d]; if (y < -5 || X < 0 || Z < 0 || X >= S || Z >= S) continue; let best = 9, bf = 0;
      for (let g = Math.max(0, f - 1); g <= Math.min(LIV - 1, f + 1); g++) { const yy = quota[g * N2 + Z * S + X]; if (yy > -5 && Math.abs(yy - y) < best) { best = Math.abs(yy - y); bf = g; } }
      if (best > 0.75) continue; const L = Math.min(LIV - 1, Math.floor((Math.max(y, quota[bf * N2 + Z * S + X]) + 0.4) / H)); const p = PASSA[bordo(L, x, z, d)]; if (!p) continue; vic[k * 4 + d] = 1 + (bf - f + 1) + (p === 2 ? SALTO : 0);
    }
  }
  for (let f = 0; f < LIV; f++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) if (quota[f * N2 + z * S + x] > -5) collega(f, x, z);
  function ricollega(x, z, f) { for (let j = z - 1; j <= z + 1; j++) for (let i = x - 1; i <= x + 1; i++) if (i >= 0 && j >= 0 && i < S && j < S && quota[f * N2 + j * S + i] > -5) collega(f, i, j); }
  function vicino(k, d) { const v = vic[k * 4 + d]; if (!v) return -1; return k + ((v & 15) - 2) * N2 + DX[d] + DZ[d] * S; }
  // Un oggetto sottile posato tra due celle non ne blocca nessuna, ma ferma chi passa. Il passaggio che lo attraversa costa di più, così si gira attorno. Se l'oggetto è basso e lungo, come un guardrail, lo si scavalca come un davanzale.
  function taglia(u, x, z, dx, dz) { // il passo (dx, dz) dal punto (x, z) tocca l'oggetto?
    const a = x - u.x, b = z - u.z, px = a * u.c - b * u.s, pz = a * u.s + b * u.c, vx = dx * u.c - dz * u.s, vz = dx * u.s + dz * u.c, hx = u.hx + LARGO, hz = u.hz + LARGO; let t0 = 0, t1 = 1;
    if (Math.abs(vx) < 1e-6) { if (Math.abs(px) > hx) return false; } else { const q = -px / vx, w = hx / Math.abs(vx); t0 = Math.max(t0, q - w); t1 = Math.min(t1, q + w); }
    if (Math.abs(vz) < 1e-6) { if (Math.abs(pz) > hz) return false; } else { const q = -pz / vz, w = hz / Math.abs(vz); t0 = Math.max(t0, q - w); t1 = Math.min(t1, q + w); } return t0 <= t1;
  }
  function segna(u) {
    if (u.y1 - u.y0 < 0.35) return; const ex = Math.abs(u.c) * u.hx + Math.abs(u.s) * u.hz + LARGO, ez = Math.abs(u.s) * u.hx + Math.abs(u.c) * u.hz + LARGO, lungo = Math.max(u.hx, u.hz) > 1.2 && Math.min(u.hx, u.hz) < 0.3;
    for (let f = Math.max(0, Math.floor((u.y0 - 1.45) / H)); f <= Math.min(LIV - 1, Math.max(0, Math.floor((u.y1 - 0.35) / H))); f++) for (let j = Math.max(1, Math.ceil(u.z - ez - 1.5)); j <= Math.min(S - 2, u.z + ez - 0.5); j++) for (let i = Math.max(1, Math.ceil(u.x - ex - 1.5)); i <= Math.min(S - 2, u.x + ex - 0.5); i++) {
      const k = f * N2 + j * S + i, x = i + 0.5, z = j + 0.5, y = quota[k]; if (y < -5 || u.y1 < y + 0.35 || u.y0 > y + 1.45) continue; const destra = vicino(k, 0), sotto = vicino(k, 2), salta = lungo && u.y1 < y + 1.2;
      if (u.chiude) { if (destra >= 0 && taglia(u, x, z, 1, 0)) { if (vicino(destra, 1) === k) vic[destra * 4 + 1] = 0; vic[k * 4] = 0; } if (sotto >= 0 && taglia(u, x, z, 0, 1)) { if (vicino(sotto, 3) === k) vic[sotto * 4 + 3] = 0; vic[k * 4 + 2] = 0; } continue; } // le croci di una torre: si entra solo da davanti
      if (destra >= 0 && taglia(u, x, z, 1, 0)) { const b = salta && Math.abs(u.hx > u.hz ? u.s : u.c) > 0.7 ? SALTO : STRETTO; vic[k * 4] |= b; if (vicino(destra, 1) === k) vic[destra * 4 + 1] |= b; }
      if (sotto >= 0 && taglia(u, x, z, 0, 1)) { const b = salta && Math.abs(u.hx > u.hz ? u.c : u.s) > 0.7 ? SALTO : STRETTO; vic[k * 4 + 2] |= b; if (vicino(sotto, 3) === k) vic[sotto * 4 + 3] |= b; }
      if (destra >= 0 && taglia(u, x, z, 1, 1)) { vic[k * 4] |= 64; const g = vicino(destra, 2); if (g >= 0 && vicino(g, 1) >= 0) vic[g * 4 + 1] |= 128; }
      if (destra >= 0 && sotto >= 0 && taglia(u, x + 1, z, -1, 1)) { if (vicino(destra, 1) >= 0) vic[destra * 4 + 1] |= 64; if (vicino(sotto, 0) >= 0) vic[sotto * 4] |= 128; }
    }
  }
  for (const u of M.urti) segna(u); for (const v of M.vedette || []) v.nodo = nodoIn(v.px, v.y, v.pz);
  function nodoIn(x, y, z) {
    const X = Math.floor(x), Z = Math.floor(z); if (X < 0 || Z < 0 || X >= S || Z >= S) return -1; const f0 = Math.floor((y + 0.7) / H); let b = -1, bd = 1.6; for (let f = Math.max(0, f0 - 1); f <= Math.min(LIV - 1, f0 + 1); f++) { const k = f * N2 + Z * S + X, q = quota[k]; if (q > -5) { const d = Math.abs(q - y); if (d < bd) { bd = d; b = k; } } } return b;
  }
  function nodoVicino(x, y, z, r = 3) { let k = nodoIn(x, y, z); if (k >= 0 && !blocco[k]) return k; let b = k, bd = 1e9; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = nodoIn(x + i, y, z + j); if (q >= 0 && !blocco[q]) { const d = i * i + j * j + Math.abs(quota[q] - y) * 4; if (d < bd) { bd = d; b = q; } } } return b; }

  // Il posto più vicino da cui si raggiunge la cella `da`: una partita salvata può ripartire dove ora c'è un oggetto. I tetti dei palazzi chiusi vanno bene anche se ci si arriva solo saltando. Restituisce null se attorno non c'è una cella adatta.
  function ripresa(x, y, z, da, r = 4) {
    tutto(da); const k = nodoIn(x, y, z); if (k >= 0 && !blocco[k] && (dist[k] < INF || (k >= N2 && pieno[k % N2] === Math.floor(k / N2)))) return [x, y, z]; let b = null, bd = 1e9; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = nodoIn(x + i, y, z + j); if (q >= 0 && !blocco[q] && dist[q] < INF) { const d = i * i + j * j + Math.abs(quota[q] - y) * 4; if (d < bd) { bd = d; b = [Math.floor(x + i) + 0.5, quota[q], Math.floor(z + j) + 0.5]; } } } return b;
  }

  // code a secchi: i costi sono interi piccoli
  const NS = 32, code = Array.from({ length: NS }, () => new Int32Array(1 << 15)), n = new Int32Array(NS);
  function metti(c, k) { const i = c % NS; if (n[i] >= code[i].length) { const p = new Int32Array(code[i].length * 2); p.set(code[i]); code[i] = p; } code[i][n[i]++] = k; }
  let dist = new Uint16Array(TOT).fill(INF), nuova = new Uint16Array(TOT).fill(INF), toccati = new Int32Array(1 << 17), nT = 0, toccatiVecchi = new Int32Array(1 << 17), nTV = 0;
  let c = 0, attiva = false, limite = 0; const tocca = (k) => { if (nT >= toccati.length) { const p = new Int32Array(toccati.length * 2); p.set(toccati); toccati = p; } toccati[nT++] = k; };
  function inizia(k, lim) { n.fill(0); for (let i = 0; i < nT; i++) nuova[toccati[i]] = INF; nT = 0; c = 0; limite = lim; attiva = k >= 0; if (attiva) { nuova[k] = 0; tocca(k); metti(0, k); } }
  function passo(max) { // true quando la nuova mappa delle distanze è pronta
    if (!attiva) return false; let fatti = 0, vuoti = 0;
    while (fatti < max) {
      const i = c % NS; if (!n[i]) { c++; if (++vuoti >= NS || c > limite) { attiva = false; const a = dist, b = toccati, q = nT; dist = nuova; nuova = a; toccati = toccatiVecchi; nT = nTV; toccatiVecchi = b; nTV = q; return true; } continue; } vuoti = 0;
      const k = code[i][--n[i]]; if (nuova[k] !== c) continue; fatti++;
      for (let d = 0; d < 4; d++) { const v = vic[k * 4 + d]; if (!v) continue; const q = k + ((v & 15) - 2) * N2 + DX[d] + DZ[d] * S; if (blocco[q]) continue; const e = c + Math.min(NS - 1, COSTO[v >> 4] + extra[q]); if (e < nuova[q]) { if (nuova[q] === INF) tocca(q); nuova[q] = e; metti(e, q); } }
    } return false;
  }
  function tutto(k) { inizia(k, 60000); while (!passo(1e6)) if (!attiva) break; return dist; }
  // prossima cella verso il giocatore, anche in diagonale se i quattro passaggi attorno sono liberi
  function prossimo(k) {
    let b = -1, bd = dist[k]; const q = [-1, -1, -1, -1]; for (let d = 0; d < 4; d++) { const j = vicino(k, d); if (j < 0 || blocco[j]) continue; const v = vic[k * 4 + d], e = dist[j] + (v & STRETTO ? OLTRE : 0); if (e < bd) { bd = e; b = j; } if (!(v & CHIUSO)) q[d] = j; }
    for (let a = 0; a < 2; a++) for (let e = 2; e < 4; e++) if (q[a] >= 0 && q[e] >= 0 && !(vic[k * 4 + a] & (e === 2 ? 64 : 128)) && !(vic[q[a] * 4 + e] & CHIUSO) && !(vic[q[e] * 4 + a] & CHIUSO)) { const g = vicino(q[a], e); if (g >= 0 && g === vicino(q[e], a) && !blocco[g] && dist[g] < bd) { bd = dist[g]; b = g; } }
    return b;
  }
  // Si va dritti dal punto (x0, z0) del nodo k al punto (x1, z1)? Segue la linea cella per cella. Restituisce il nodo d'arrivo, o -1. Accanto alla meta gli ingombri non contano.
  function dritto(k, x0, z0, x1, z1) {
    let X = Math.floor(x0), Z = Math.floor(z0); const A = Math.floor(x1), E = Math.floor(z1), dx = x1 - x0, dz = z1 - z0, sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = dx ? Math.abs(1 / dx) : 1e9, iz = dz ? Math.abs(1 / dz) : 1e9; let tx = dx ? (dx > 0 ? X + 1 - x0 : x0 - X) * ix : 1e9, tz = dz ? (dz > 0 ? Z + 1 - z0 : z0 - Z) * iz : 1e9;
    for (let i = 0; X !== A || Z !== E; i++) { if (i > 80) return -1; let d; if (tx < tz) { tx += ix; X += sx; d = sx > 0 ? 0 : 1; } else { tz += iz; Z += sz; d = sz > 0 ? 2 : 3; } const v = vic[k * 4 + d]; if (!v || v & CHIUSO) return -1; k += ((v & 15) - 2) * N2 + DX[d] + DZ[d] * S; if (blocco[k] && (Math.abs(X - A) > 1 || Math.abs(Z - E) > 1)) return -1; } return k;
  }
  return { quota, vic, extra, nodoIn, nodoVicino, ripresa, inizia, passo, tutto, prossimo, vicino, dritto, collega, ricollega, bordo, get dist() { return dist; }, get attiva() { return attiva; } };
}
