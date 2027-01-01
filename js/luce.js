// Volume di luce della città: per ogni cella da 1 m e ogni livello, quanto cielo si vede (R) e quanta luce
// arriva dalle lampade e dai fuochi (GBA). In più, per ogni cella, i lati chiusi da un muro o da un solaio:
// lo shader li usa per non far passare la luce attraverso i muri. I valori sono salvati sotto radice quadrata.
import { S, H, N2, LIV, B } from './mappa.js';
export const NL = 14;
const CHIUDE = new Uint8Array(16); for (const t of [B.MURO, B.SPINA, B.SARACINESCA]) CHIUDE[t] = 1;
const PASSO = new Float32Array(16); // quanta luce passa da ogni bordo
PASSO[B.VUOTO] = 1; PASSO[B.PORTA] = 0.72; PASSO[B.FINESTRA] = 0.5; PASSO[B.ARCO] = 0.86; PASSO[B.VETRINA] = 0.74; PASSO[B.ROTTO] = 0.85; PASSO[B.RINGHIERA] = 0.95; PASSO[B.ASSI] = 0.2; PASSO[B.PARAPETTO] = 0.95; PASSO[B.RETE] = 0.95; PASSO[B.ANTA] = 0.9; PASSO[B.RAMPA] = 0.95;

export function creaLuce(M) {
  const { pav, mx, mz, edDi, scavo, stanzaDi, edifici } = M, NT = N2 * NL, W2 = S >> 1, N4 = W2 * W2;
  // 0 = aperto, 1 = pieno, 2 = interno
  const cls = new Uint8Array(NT), alt = new Float32Array(N4), ponte = new Uint8Array(N2);
  for (const t of M.viadotto.tratti) for (let z = M.viadotto.z0; z < M.viadotto.z1; z++) for (let x = t.x0; x < t.x1; x++) ponte[z * S + x] = 1;
  for (let k = 0; k < N2; k++) {
    const e = edifici[edDi[k]], x = k % S, z = (k / S) | 0; let a = 0;
    if (e && !e.aperto) { let n = e.n; if (e.parti) for (const p of e.parti) if (x >= p[0] && x < p[2] && z >= p[1] && z < p[3]) n = p[4]; a = n * H + 0.8; for (let f = 0; f < NL && f < n; f++) cls[f * N2 + k] = scavo[k] >> f & 1 ? 2 : 1; }
    else if (e) { for (let f = Math.min(LIV - 1, e.n + 1); f > 0; f--) if (pav[f * N2 + k]) { a = f * H; break; } for (let f = 0; f < e.n; f++) cls[f * N2 + k] = 2; if (stanzaDi[e.n * N2 + k]) cls[e.n * N2 + k] = 2; }
    const c = (z >> 1) * W2 + (x >> 1); if (a > alt[c]) alt[c] = a;
  }
  // cielo visibile: per ogni direzione si scorre la griglia portando con sé l'ostacolo più alto
  const vis = new Float32Array(N4 * NL), hm = new Float32Array(N4), EL = [[0.2, 0.10], [0.5, 0.26], [0.95, 0.36], [1.32, 0.28]], AZ = 12;
  for (let a = 0; a < AZ; a++) {
    const an = (a + 0.31) / AZ * Math.PI * 2, dx = Math.cos(an), dz = Math.sin(an), prX = Math.abs(dx) > Math.abs(dz), m = prX ? Math.abs(dx) : Math.abs(dz), sx = dx / m, sz = dz / m, pas = 2 / m, se = prX ? Math.sign(dx) : Math.sign(dz), min = prX ? sz : sx, fl = Math.floor(min), fr = min - fl;
    for (const [el, peso] of EL) {
      const giu = pas * Math.tan(el), w = peso / AZ;
      for (let i = 0; i < W2; i++) { const p = se > 0 ? W2 - 1 - i : i, pp = p + se; for (let q = 0; q < W2; q++) {
        let v = 0; if (pp >= 0 && pp < W2) { const q0 = Math.min(W2 - 1, Math.max(0, q + fl)), q1 = Math.min(W2 - 1, Math.max(0, q + fl + 1)), c0 = prX ? q0 * W2 + pp : pp * W2 + q0, c1 = prX ? q1 * W2 + pp : pp * W2 + q1; const a0 = Math.max(alt[c0], hm[c0]), a1 = Math.max(alt[c1], hm[c1]); v = a0 + (a1 - a0) * fr - giu; }
        hm[prX ? q * W2 + p : p * W2 + q] = v;
      } }
      for (let f = 0; f < NL; f++) { const y = f * H + 1.7, o = f * N4; for (let c = 0; c < N4; c++) { const d = (y - hm[c]) * 0.4 + 0.5; if (d > 0) vis[o + c] += d < 1 ? d * w : w; } }
    }
  }
  const cie = new Float32Array(NT);
  for (let f = 0; f < NL; f++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const k = f * N2 + z * S + x; if (cls[k]) continue; const u = Math.min(W2 - 1.001, Math.max(0, (x - 0.5) / 2)), v = Math.min(W2 - 1.001, Math.max(0, (z - 0.5) / 2)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = f * N4 + j * W2 + i; let r = (vis[o] * (1 - a) + vis[o + 1] * a) * (1 - b) + (vis[o + W2] * (1 - a) + vis[o + W2 + 1] * a) * b; if (f < 2 && ponte[z * S + x]) r *= f ? 0.22 : 0.4; cie[k] = r; }
  // dentro i palazzi la luce entra da porte, finestre e buchi e si spegne camminando
  const coda = new Int32Array(1 << 21), dentro = new Uint8Array(NT); let te = 0, co = 0; const MASK = coda.length - 1;
  const spingi = (k, v) => { if (v > cie[k] + 0.004 && v > 0.006) { cie[k] = v; if (!dentro[k]) { dentro[k] = 1; coda[co++ & MASK] = k; } } };
  const vicini = (k, fai) => { const c = k % N2, x = c % S, f = (k / N2) | 0; if (f >= LIV) return; if (x > 0) fai(k - 1, PASSO[mx[k]], 0); if (x < S - 1) fai(k + 1, PASSO[mx[k + 1]], 0); if (c >= S) fai(k - S, PASSO[mz[k]], 0); if (c < N2 - S) fai(k + S, PASSO[mz[k + S]], 0); if (f > 0 && !pav[k]) fai(k - N2, 0.8, 1); if (f < LIV - 1 && !pav[k + N2]) fai(k + N2, 0.62, 2); };
  for (const e of edifici) if (e && (e.aperto || e.squarci)) for (let f = 0; f <= e.n && f < NL; f++) for (let z = e.z0; z < e.z1; z++) for (let x = e.x0; x < e.x1; x++) { const k = f * N2 + z * S + x; if (cls[k] !== 2) continue; let v = 0; vicini(k, (j, p, s) => { if (cls[j] === 0 && p) v = Math.max(v, cie[j] * p * (s === 2 ? 1.5 : 1)); }); spingi(k, v); }
  while (te !== co) { const k = coda[te++ & MASK]; dentro[k] = 0; const v = cie[k]; vicini(k, (j, p, s) => { if (cls[j] === 2 && p) spingi(j, v * (s ? p : p === 1 ? 0.84 : 0.84 * Math.min(1, p + 0.12))); }); }
  // lampade e fuochi
  const col = new Float32Array(NT * 3), dist = new Int16Array(N2).fill(-1), visti = [];
  M.lampi = []; for (const l of M.luci) {
    const f = Math.min(NL - 1, Math.max(0, Math.floor(l.y / H))), cx = Math.floor(l.x), cz = Math.floor(l.z); if (l.guasta) { M.lampi.push(l); continue; }
    const r = l.tipo === 'fuoco' ? 13 : l.tipo === 'neon' ? 8 : 6, o = f * N2; visti.length = 0; const k0 = cz * S + cx; dist[k0] = 0; visti.push(k0);
    for (let i = 0; i < visti.length; i++) { const c = visti[i], d = dist[c]; const x = c % S, z = (c / S) | 0, eu = Math.hypot(x + 0.5 - l.x, z + 0.5 - l.z), q = Math.max(eu, d * 0.72); if (q >= r) continue; const k = o + c, a = 1 - (q * q) / (r * r), I = l.p * a * a / (1 + q * q * 0.16); col[k * 3] += l.c[0] * I; col[k * 3 + 1] += l.c[1] * I; col[k * 3 + 2] += l.c[2] * I; if (f < LIV - 1 && !pav[k + N2]) { const J = I * 0.3; col[(k + N2) * 3] += l.c[0] * J; col[(k + N2) * 3 + 1] += l.c[1] * J; col[(k + N2) * 3 + 2] += l.c[2] * J; }
      const va = (j, t) => { if (dist[j] < 0 && !CHIUDE[t] && cls[o + j] !== 1) { dist[j] = d + 1; visti.push(j); } }; if (x > 0) va(c - 1, mx[k]); if (x < S - 1) va(c + 1, mx[k + 1]); if (z > 0) va(c - S, mz[k]); if (z < S - 1) va(c + S, mz[k + S]); }
    for (const c of visti) dist[c] = -1;
  }
  // una passata di sfumatura negli interni, senza attraversare i muri; poi si scrivono i dati per la scheda video
  const dati = new Uint8Array(NT * 4), muri = new Uint8Array(NT), rad = (v) => Math.min(255, Math.sqrt(v) * 255 + 0.5);
  for (let f = 0; f < NL; f++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const c = z * S + x, k = f * N2 + c, g = f < LIV, t = cls[k]; let r = cie[k], b = 0; const pieni = (j) => cls[j] === 1;
    if (t !== 1) {
      const xm = x > 0 && !(g && CHIUDE[mx[k]]) && !pieni(k - 1), xp = x < S - 1 && !(g && CHIUDE[mx[k + 1]]) && !pieni(k + 1), zm = z > 0 && !(g && CHIUDE[mz[k]]) && !pieni(k - S), zp = z < S - 1 && !(g && CHIUDE[mz[k + S]]) && !pieni(k + S), ym = f > 0 && !(g && pav[k]) && !pieni(k - N2), yp = f < NL - 1 && !(f + 1 < LIV && pav[k + N2]);
      b = (xm ? 0 : 1) | (xp ? 0 : 2) | (zm ? 0 : 4) | (zp ? 0 : 8) | (ym ? 0 : 16) | (yp ? 0 : 32);
      if (t === 2) { let n = 2, s = r * 2; if (xm && cls[k - 1] === 2) { s += cie[k - 1]; n++; } if (xp && cls[k + 1] === 2) { s += cie[k + 1]; n++; } if (zm && cls[k - S] === 2) { s += cie[k - S]; n++; } if (zp && cls[k + S] === 2) { s += cie[k + S]; n++; } r = s / n; }
    } else b = 63;
    muri[k] = b; dati[k * 4] = rad(Math.min(1, r)); dati[k * 4 + 1] = rad(Math.min(1, col[k * 3] / 3)); dati[k * 4 + 2] = rad(Math.min(1, col[k * 3 + 1] / 3)); dati[k * 4 + 3] = rad(Math.min(1, col[k * 3 + 2] / 3));
  }
  // luce in un punto, per l'adattamento dell'occhio e per i suoni (0–1 circa)
  const leggi = (x, y, z) => { const f = Math.min(NL - 1, Math.max(0, Math.floor(y / H))), i = Math.floor(x), j = Math.floor(z); if (i < 0 || j < 0 || i >= S || j >= S) return [1, 0]; const k = (f * N2 + j * S + i) * 4, a = dati[k] / 255, b = Math.max(dati[k + 1], dati[k + 2]) / 255; return [a * a, b * b * 3]; };
  return { dati, muri, cls, leggi };
}
