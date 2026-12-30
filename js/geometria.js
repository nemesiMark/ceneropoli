// Trasforma i dati della mappa in triangoli: muri, solai, scale, facciate, terreno, cornici.
// Ogni quadrilatero porta: strato della superficie, secondo strato (dove l'intonaco cade), tinta, tipo.
import { ST } from './strati.js';
import { S, H, N2, LIV, B, caso, rum } from './mappa.js';
export const TIPO = { INTERNO: 0, ESTERNO: 1, SUOLO: 2, SOFFITTO: 3, LISCIO: 4 };
const SOL = 0.25; // spessore dei solai

export class Fetta { // raccoglitore di quadrilateri che cresce da solo
  constructor(n = 4096) { this.max = n; this.n = 0; this.p = new Float32Array(n * 3); this.nr = new Int8Array(n * 4); this.d = new Uint8Array(n * 4); }
  cresci() { this.max *= 2; for (const [k, T, w] of [['p', Float32Array, 3], ['nr', Int8Array, 4], ['d', Uint8Array, 4]]) { const v = new T(this.max * w); v.set(this[k]); this[k] = v; } }
  v(x, y, z, nx, ny, nz, a, b, t, k) { if (this.n >= this.max) this.cresci(); const i = this.n++; this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.nr[i * 4] = nx * 127; this.nr[i * 4 + 1] = ny * 127; this.nr[i * 4 + 2] = nz * 127; this.d[i * 4] = a; this.d[i * 4 + 1] = b; this.d[i * 4 + 2] = t; this.d[i * 4 + 3] = k; }
  q(A, B2, C2, D, n, a, b, t, k) { // quattro punti in ordine; il verso si corregge con la normale
    const ux = B2[0] - A[0], uy = B2[1] - A[1], uz = B2[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2]; const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx; const l = cx * n[0] + cy * n[1] + cz * n[2] >= 0 ? [A, B2, C2, D] : [A, D, C2, B2]; for (const p of l) this.v(p[0], p[1], p[2], n[0], n[1], n[2], a, b, t, k);
  }
  // facce di una scatola: m = maschera (1 -x, 2 +x, 4 -y, 8 +y, 16 -z, 32 +z)
  box(x0, y0, z0, x1, y1, z1, a, b, t, k, m = 63) {
    if (m & 1) this.q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], a, b, t, k); if (m & 2) this.q([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], a, b, t, k);
    if (m & 4) this.q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], a, b, t, k); if (m & 8) this.q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], a, b, t, k);
    if (m & 16) this.q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], a, b, t, k); if (m & 32) this.q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], a, b, t, k);
  }
}
// pezzi pieni di ogni tipo di bordo: [da, a] in altezza
const PEZZI = { [B.MURO]: [[0, H]], [B.PORTA]: [[2.1, H]], [B.FINESTRA]: [[0, 0.9], [2.4, H]], [B.ASSI]: [[0, 0.9], [2.4, H]], [B.ARCO]: [[2.5, H]], [B.VETRINA]: [[0, 0.35], [2.7, H]], [B.PARAPETTO]: [[0, 1]], [B.SPINA]: [[0, H]], [B.SARACINESCA]: [[0, H]] };
export { PEZZI };

export function creaGeometria(M) {
  const { pav, mx, mz, stanzaDi, stanze, suolo, pieno, edDi, hT, edifici } = M, R = caso(77), rf = (a, b) => a + R() * (b - a);
  const out = { esterni: [], interni: [], chiusi: [], infissi: [], terreno: [] };
  const uso = { appartamenti: 'intonaco', uffici: 'cemento', ospedale: 'intonaco', scuola: 'intonaco', fabbrica: 'lamiera', albergo: 'intonaco' };

  // ------------------------------------------------ palazzi visitabili
  for (const e of M.vis) {
    const est = new Fetta(8192), int = new Fetta(16384), inf = []; e.fEst = est; e.fInt = int; const sE = ST[e.stile[0]], s2 = ST[e.stile[1]], tE = e.tinta;
    const lato = (f, x, z) => { // materiale della parete vista da questa cella
      if (x < e.x0 || z < e.z0 || x >= e.x1 || z >= e.z1) return { fuori: true, a: sE, b: s2, t: tE, k: TIPO.ESTERNO, g: est }; const id = stanzaDi[f * N2 + z * S + x]; if (f >= e.n && !id) return { fuori: true, a: sE, b: s2, t: tE, k: TIPO.ESTERNO, g: est };
      const s = stanze[id]; return s ? { a: s.muro, b: s.muro === ST.piastrelle ? ST.internoCrepe : e.uso === 'fabbrica' ? ST.mattoniRotti : ST.intonacoRotto, t: s.tinta, k: TIPO.INTERNO, g: int, id } : { a: e.muroComune ? ST[e.muroComune] : ST.cemento, b: ST.mattoniRotti, t: 0, k: TIPO.INTERNO, g: int, id: 0 };
    };
    for (let f = 0; f <= e.n; f++) {
      const y = f * H;
      for (const asse of ['x', 'z']) { // asse 'x': muri su piani x = costante, che corrono lungo z
        const G = asse === 'x' ? mx : mz, [p0, p1, q0, q1] = asse === 'x' ? [e.x0, e.x1, e.z0, e.z1] : [e.z0, e.z1, e.x0, e.x1];
        const tb = (p, q) => { if (q < q0 || q >= q1) return 0; const t = G[f * N2 + (asse === 'x' ? q * S + p : p * S + q)]; return t === B.ANTA ? 0 : t; }; // le ante sono oggetti, non muri
        for (let p = p0; p <= p1; p++) {
          const L = (q) => (asse === 'x' ? [lato(f, p - 1, q), lato(f, p, q)] : [lato(f, q, p - 1), lato(f, q, p)]); let q = q0;
          while (q < q1) {
            const t = tb(p, q); if (!t) { q++; continue; } const [A, Bb] = L(q); let fine = q + 1; const stesso = (i) => { const [a, b] = L(i); return a.a === A.a && a.t === A.t && b.a === Bb.a && b.t === Bb.t && a.k === A.k && b.k === Bb.k; };
            while (fine < q1 && tb(p, fine) === t && t !== B.ROTTO && stesso(fine)) fine++;
            const ext = A.fuori || Bb.fuori, th = ext ? 0.15 : 0.1, pt = (u, w, h) => (asse === 'x' ? [p + w, h, u] : [u, h, p + w]), nn = (w) => (asse === 'x' ? [w, 0, 0] : [0, 0, w]), nl = (w) => (asse === 'x' ? [0, 0, w] : [w, 0, 0]);
            const cont = (i) => tb(p, i) !== 0; const a = q - (cont(q - 1) ? 0 : th), b = fine + (cont(fine) ? 0 : th);
            const faccia = (g, u0, u1, w, h0, h1, m) => g.q(pt(u0, w, y + h0), pt(u1, w, y + h0), pt(u1, w, y + h1), pt(u0, w, y + h1), nn(Math.sign(w)), m.a, m.b, m.t, m.k);
            const capo = (g, u, d, h0, h1, m) => g.q(pt(u, -th, y + h0), pt(u, th, y + h0), pt(u, th, y + h1), pt(u, -th, y + h1), nl(d), m.b, m.b, m.t, m.k);
            const sopra = (g, u0, u1, h, d, m, st = m.b) => g.q(pt(u0, -th, y + h), pt(u1, -th, y + h), pt(u1, th, y + h), pt(u0, th, y + h), [0, d, 0], st, st, m.t, TIPO.LISCIO);
            const ga = A.g, gb = Bb.g, gc = ext ? est : int, mc = A.fuori ? A : Bb;
            if (t === B.RINGHIERA) { for (const h of [0.5, 1.02]) ringhiera(int, pt(a, 0, y + h), pt(b, 0, y + h), 0.025); for (let u = q; u <= fine; u++) { const P = pt(u, 0, y); int.box(P[0] - 0.022, y, P[2] - 0.022, P[0] + 0.022, y + 1.04, P[2] + 0.022, ST.ruggine, ST.ruggine, 14, TIPO.LISCIO, 51); } }
            else if (t === B.ROTTO) { // parete sfondata: bordo a denti
              for (let i = 0; i < 4; i++) { const u0 = q + i / 4, u1 = u0 + 0.25, lb = 0.10 + 0.55 * rum(u0 * 2.3 + p, y + 3), lh = 2.35 + 0.6 * rum(u0 * 2.9 + p * 3, y + 9); for (const [h0, h1] of [[0, lb], [lh, H]]) { faccia(ga, u0, u1, -th, h0, h1, A); faccia(gb, u0, u1, th, h0, h1, Bb); capo(gc, u0, -1, h0, h1, mc); capo(gc, u1, 1, h0, h1, mc); } sopra(gc, u0, u1, lb, 1, mc, ST.mattoniRotti); sopra(gc, u0, u1, lh, -1, mc, ST.mattoniRotti); }
              if (ext) inf.push([asse, p, q, y, 0, H, 3, A.fuori ? -1 : 1]);
            } else {
              for (const [h0, h1] of PEZZI[t]) {
                faccia(ga, a, b, -th, h0, h1, A); faccia(gb, a, b, th, h0, h1, Bb); if (h1 < H) sopra(gc, a, b, h1, 1, mc, t === B.PARAPETTO ? ST.cemento : ST.cemento); if (h0 > 0) sopra(gc, a, b, h0, -1, mc);
                if (tb(p, q - 1) !== B.MURO || t === B.MURO) capo(gc, a, -1, h0, h1, mc); if (tb(p, fine) !== B.MURO || t === B.MURO) capo(gc, b, 1, h0, h1, mc);
              }
              if (t === B.FINESTRA || t === B.ASSI || t === B.VETRINA || ((t === B.ARCO || t === B.PORTA) && ext)) for (let i = q; i < fine; i++) { const [h0, h1, v] = t === B.VETRINA ? [0.35, 2.7, 1] : t === B.FINESTRA || t === B.ASSI ? [0.9, 2.4, 0] : [0, t === B.PORTA ? 2.1 : 2.5, 3]; inf.push([asse, p, i, y, h0, h1, v, A.fuori ? -1 : 1]); }
              if (t === B.ASSI) for (let i = q; i < fine; i++) for (let k = 0; k < 3; k++) if (R() < 0.85) { const h = 1.0 + k * 0.45 + rf(-0.06, 0.06), st = rf(-0.09, 0.09), w = th + 0.03, sg = A.fuori ? -1 : 1, g = est; const P = (u, dh, ww) => pt(i + u, sg * ww, y + h + dh + (u - 0.5) * st * 2); g.q(P(-0.12, -0.09, w), P(1.12, -0.09, w), P(1.12, 0.09, w), P(-0.12, 0.09, w), nn(sg), ST.assi, ST.assi, 10, TIPO.LISCIO); g.q(P(-0.12, -0.09, th), P(1.12, -0.09, th), P(1.12, 0.09, th), P(-0.12, 0.09, th), nn(-sg), ST.assi, ST.assi, 10, TIPO.LISCIO); g.q(P(-0.12, 0.09, th), P(1.12, 0.09, th), P(1.12, 0.09, w), P(-0.12, 0.09, w), [0, 1, 0], ST.assi, ST.assi, 10, TIPO.LISCIO); }
            } q = fine;
          }
        }
      }
      // cornici di piano
      if (f > 0 && f <= e.n) { const spo = f === e.n ? 0.28 : 0.09, hh = f === e.n ? 0.34 : 0.2, y0 = y - (f === e.n ? 0.34 : 0.16); if (f === e.n || e.stile[2] !== 'nastro') anello(est, e.x0 - 0.15, e.z0 - 0.15, e.x1 + 0.15, e.z1 + 0.15, spo, y0, y0 + hh, f === e.n ? ST.cemento : ST.intonaco, tE); }
    }
    // solai: faccia sopra, soffitto sotto, bordi dei buchi
    for (let f = 0; f <= e.n + 1; f++) {
      const y = f * H, W = e.w, D = e.d, k0 = f * N2, cop = (x, z) => pav[k0 + z * S + x]; const chS = new Int32Array(W * D), chT = new Int32Array(W * D);
      for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const c = (z + e.z0) * S + x + e.x0, p = pav[k0 + c]; if (!p) continue; const s = stanze[stanzaDi[k0 + c]]; chS[z * W + x] = 1 + p + ((s ? s.tinta : 0) << 6) + ((f >= e.n ? 1 : 0) << 12); if (f > 0) { const u = stanze[stanzaDi[k0 - N2 + c]]; chT[z * W + x] = 1 + (u && u.tipo === 'scale' ? ST.cemento : ST[uso[e.uso]]) + ((u ? u.tinta : 0) << 6); } }
      rettangoli(chS, W, D, (x, z, w, d, c) => { c--; const tetto = c >> 12; (tetto ? est : int).q([e.x0 + x, y, e.z0 + z], [e.x0 + x + w, y, e.z0 + z], [e.x0 + x + w, y, e.z0 + z + d], [e.x0 + x, y, e.z0 + z + d], [0, 1, 0], (c & 63) - 1, tetto ? ST.cemento : ST.detriti, tetto ? 0 : (c >> 6) & 63, TIPO.SUOLO); });
      rettangoli(chT, W, D, (x, z, w, d, c) => { c--; int.q([e.x0 + x, y - SOL, e.z0 + z], [e.x0 + x + w, y - SOL, e.z0 + z], [e.x0 + x + w, y - SOL, e.z0 + z + d], [e.x0 + x, y - SOL, e.z0 + z + d], [0, -1, 0], c & 63, ST.intonacoRotto, c >> 6, TIPO.SOFFITTO); });
      if (f > 0) for (let z = e.z0; z < e.z1; z++) for (let x = e.x0; x < e.x1; x++) if (cop(x, z)) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Z = z + dz; if (X < e.x0 || Z < e.z0 || X >= e.x1 || Z >= e.z1 || cop(X, Z)) continue; const s = stanze[stanzaDi[k0 + Z * S + X]], buco = !(s && s.tipo === 'scale'), px = dx > 0 ? x + 1 : x, pz = dz > 0 ? z + 1 : z;
        if (!buco) { if (dx) int.q([px, y - SOL, z], [px, y - SOL, z + 1], [px, y, z + 1], [px, y, z], [dx, 0, 0], ST.cemento, ST.cemento, 0, TIPO.LISCIO); else int.q([x, y - SOL, pz], [x + 1, y - SOL, pz], [x + 1, y, pz], [x, y, pz], [0, 0, dz], ST.cemento, ST.cemento, 0, TIPO.LISCIO); continue; }
        for (let i = 0; i < 3; i++) { const u0 = i / 3, u1 = u0 + 1 / 3, l = 0.04 + 0.5 * rum(x * 3.1 + i * 1.7 + dz, z * 2.7 + i + y), al = SOL * (0.55 + 0.45 * rum(x + i, z)); const [xa, xb, za, zb] = dx ? [dx > 0 ? px : px - l, dx > 0 ? px + l : px, z + u0, z + u1] : [x + u0, x + u1, dz > 0 ? pz : pz - l, dz > 0 ? pz + l : pz]; int.box(xa, y - SOL, za, xb, y - 0.004 - (SOL - al) * 0.2, zb, ST.detriti, ST.macerie, 0, TIPO.LISCIO); if (R() < 0.6) { const lu = l + rf(0.2, 0.6), m = (u0 + u1) / 2, yy = y - SOL * 0.5; if (dx) int.box(dx > 0 ? px : px - lu, yy, z + m, dx > 0 ? px + lu : px, yy + 0.018, z + m + 0.018, ST.ruggine, ST.ruggine, 13, TIPO.LISCIO); else int.box(x + m, yy, dz > 0 ? pz : pz - lu, x + m + 0.018, yy + 0.018, dz > 0 ? pz + lu : pz, ST.ruggine, ST.ruggine, 13, TIPO.LISCIO); } }
      }
    }
    out.interni.push({ e, g: int }); out.esterni.push({ e, g: est }); out.infissi.push({ e, l: inf });
  }
  function ringhiera(g, a, b, s) { g.box(Math.min(a[0], b[0]) - s, a[1] - s, Math.min(a[2], b[2]) - s, Math.max(a[0], b[0]) + s, a[1] + s, Math.max(a[2], b[2]) + s, ST.ruggine, ST.ruggine, 14, TIPO.LISCIO); }
  function anello(g, x0, z0, x1, z1, s, y0, y1, st, t) { g.box(x0 - s, y0, z0 - s, x1 + s, y1, z0, st, st, t, TIPO.LISCIO, 31); g.box(x0 - s, y0, z1, x1 + s, y1, z1 + s, st, st, t, TIPO.LISCIO, 47); g.box(x0 - s, y0, z0, x0, y1, z1, st, st, t, TIPO.LISCIO, 13); g.box(x1, y0, z0, x1 + s, y1, z1, st, st, t, TIPO.LISCIO, 14); }
  // scale: gradini, sottorampa, pianerottoli
  for (const s of M.sup) {
    const g = s.ed ? edifici[s.ed].fInt : (out.viadotto = out.viadotto || new Fetta()); if (s.tipo === 'crollo') { lastra(g, s); continue; } const m = 0.1;
    if (s.tipo === 'piano') { const y = s.ya; g.q([s.x0, y, s.z0], [s.x1, y, s.z0], [s.x1, y, s.z1], [s.x0, y, s.z1], [0, 1, 0], ST.pavCemento, ST.detriti, 0, TIPO.SUOLO); g.q([s.x0, y - 0.18, s.z0], [s.x1, y - 0.18, s.z0], [s.x1, y - 0.18, s.z1], [s.x0, y - 0.18, s.z1], [0, -1, 0], ST.cemento, ST.cemento, 0, TIPO.SOFFITTO); g.box(s.x0, y - 0.18, s.z0, s.x1, y, s.z1, ST.cemento, ST.cemento, 0, TIPO.LISCIO, 51); continue; }
    const n = 10, X = s.asse === 'x', a0 = X ? s.x0 : s.z0, lung = (X ? s.x1 : s.z1) - a0, su = s.yb > s.ya, y0 = Math.min(s.ya, s.yb), dh = Math.abs(s.yb - s.ya) / n, c0 = (X ? s.z0 : s.x0) + m * 0, c1 = (X ? s.z1 : s.x1);
    const P = (t, y, c) => { const a = a0 + (su ? t : 1 - t) * lung; return X ? [a, y, c] : [c, y, a]; }, nf = su ? -1 : 1, NF = X ? [nf, 0, 0] : [0, 0, nf];
    for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, y = y0 + (i + 1) * dh; g.q(P(t0, y, c0), P(t1, y, c0), P(t1, y, c1), P(t0, y, c1), [0, 1, 0], ST.cemento, ST.detriti, 0, TIPO.SUOLO); g.q(P(t0, y - dh, c0), P(t0, y - dh, c1), P(t0, y, c1), P(t0, y, c0), NF, ST.cemento, ST.cemento, 1, TIPO.LISCIO); }
    const l = Math.hypot(lung, s.yb - s.ya), ny = -lung / l, nq = (y0 + 1 - y0) * Math.abs(s.yb - s.ya) / l * (su ? 1 : -1); g.q(P(0, y0 - 0.2, c0), P(1, y0 + n * dh - 0.2, c0), P(1, y0 + n * dh - 0.2, c1), P(0, y0 - 0.2, c1), X ? [nq, ny, 0] : [0, ny, nq], ST.intonaco, ST.cemento, 0, TIPO.SOFFITTO);
  }
  function lastra(g, s) { const t = 0.7, P = (x, z, d) => [x, s.ya + (s.yb - s.ya) * (x - s.x0) / (s.x1 - s.x0) - d, z], l = Math.hypot(s.x1 - s.x0, s.yb - s.ya), n = [-(s.yb - s.ya) / l, (s.x1 - s.x0) / l, 0]; g.q(P(s.x0, s.z0, 0), P(s.x1, s.z0, 0), P(s.x1, s.z1, 0), P(s.x0, s.z1, 0), n, ST.asfalto, ST.detriti, 0, TIPO.SUOLO); g.q(P(s.x0, s.z0, t), P(s.x1, s.z0, t), P(s.x1, s.z1, t), P(s.x0, s.z1, t), [-n[0], -n[1], 0], ST.cemento, ST.cemento, 0, TIPO.LISCIO); for (const [z, d] of [[s.z0, -1], [s.z1, 1]]) { g.q(P(s.x0, z, t), P(s.x1, z, t), P(s.x1, z, 0), P(s.x0, z, 0), [0, 0, d], ST.cemento, ST.cemento, 0, TIPO.LISCIO); const zz = z - d * 0.3; g.q(P(s.x0, zz, 0), P(s.x1, zz, 0), P(s.x1, zz, -0.8), P(s.x0, zz, -0.8), [0, 0, -d], ST.cemento, ST.detriti, 0, TIPO.ESTERNO); g.q(P(s.x0, z, 0), P(s.x1, z, 0), P(s.x1, z, -0.8), P(s.x0, z, -0.8), [0, 0, d], ST.cemento, ST.detriti, 0, TIPO.ESTERNO); g.q(P(s.x0, z, -0.8), P(s.x1, z, -0.8), P(s.x1, zz, -0.8), P(s.x0, zz, -0.8), n, ST.cemento, ST.cemento, 0, TIPO.LISCIO); } for (const [x, d] of [[s.x0, -1], [s.x1, 1]]) g.q(P(x, s.z0, t), P(x, s.z1, t), P(x, s.z1, 0), P(x, s.z0, 0), [d, 0, 0], ST.macerie, ST.macerie, 0, TIPO.LISCIO); }
  { // viadotto: impalcato, travi, parapetti, piloni, passerelle tra i tetti
    const g = out.viadotto = out.viadotto || new Fetta(), v = M.viadotto, y = v.y; for (const t of v.tratti) { g.box(t.x0, y - 0.5, v.z0, t.x1, y, v.z1, ST.cemento, ST.cemento, 0, TIPO.LISCIO, 55); g.q([t.x0, y, v.z0], [t.x1, y, v.z0], [t.x1, y, v.z1], [t.x0, y, v.z1], [0, 1, 0], ST.asfalto, ST.detriti, 0, TIPO.SUOLO); for (const z of [v.z0 + 1.2, v.z0 + 5.5, v.z1 - 6.5, v.z1 - 2.2]) g.box(t.x0 + 0.1, y - 1.3, z, t.x1 - 0.1, y - 0.5, z + 1, ST.cemento, ST.cemento, 2, TIPO.ESTERNO, 55); for (const z of [v.z0, v.z1 - 0.3]) g.box(t.x0, y, z, t.x1, y + 1, z + 0.3, ST.cemento, ST.detriti, 1, TIPO.ESTERNO, 59); }
    for (const [x, z, h] of v.piloni) { g.box(x - 0.8, -0.2, z - 1.5, x + 0.8, h, z + 1.5, ST.cemento, ST.detriti, 1, TIPO.ESTERNO, 51); } const fatti = new Set(); for (const [x, z, h] of v.piloni) if (!fatti.has(x)) { fatti.add(x); g.box(x - 1, h - 0.6, v.z0 + 0.4, x + 1, h, v.z1 - 0.4, ST.cemento, ST.cemento, 0, TIPO.ESTERNO); }
    for (const x of [22, 292, 446]) g.box(x - 0.15, y, v.z0, x + 0.15, y + 1, v.z1, ST.cemento, ST.detriti, 1, TIPO.ESTERNO, 59);
    for (const [x0, z0, x1, z1, f] of M.passerelle) g.box(x0 - 0.3, f * H - 0.06, z0, x1 + 0.3, f * H + 0.02, z1, ST.assi, ST.assi, 10, TIPO.LISCIO);
  }

  // ------------------------------------------------ palazzi chiusi: pareti intere, le finestre le disegna lo shader
  for (const e of edifici) {
    if (!e || e.aperto) continue; const g = new Fetta(256), top = new Fetta(256); const parti = []; e.parti = parti;
    if (e.n > 11) { const mx2 = e.x0 + Math.round(e.w * rf(0.35, 0.65)), mz2 = e.z0 + Math.round(e.d * rf(0.35, 0.65)); const h = [0, 1, 2, 3].map(() => e.n - (R() < 0.45 ? Math.floor(rf(1, 9)) : 0)); parti.push([e.x0, e.z0, mx2, mz2, h[0]], [mx2, e.z0, e.x1, mz2, h[1]], [e.x0, mz2, mx2, e.z1, h[2]], [mx2, mz2, e.x1, e.z1, h[3]]); } else parti.push([e.x0, e.z0, e.x1, e.z1, e.n]);
    const alt = (x, z) => { for (const p of parti) if (x >= p[0] && x < p[2] && z >= p[1] && z < p[3]) return p[4]; return 0; }; const st = ST[e.stile[0]], s2 = ST[e.stile[1]], fin = ['singole', 'doppie', 'triple', 'nastro', 'alte'].indexOf(e.stile[2]);
    e.pareti = []; for (const [x0, z0, x1, z1, n] of parti) {
      const y1 = n * H; for (const [xa, za, xb, zb, nx, nz] of [[x0, z0, x0, z1, -1, 0], [x1, z0, x1, z1, 1, 0], [x0, z0, x1, z0, 0, -1], [x0, z1, x1, z1, 0, 1]]) { const acc = alt((xa + xb) / 2 + nx * 0.5, (za + zb) / 2 + nz * 0.5); if (acc >= n) continue; const u0 = nx ? za - e.z0 : xa - e.x0, u1 = nx ? zb - e.z0 : xb - e.x0, L = nx ? e.d : e.w; e.pareti.push([xa + nx * 0.15 - (nx ? 0 : 0.15), za + nz * 0.15 - (nz ? 0 : 0.15), xb + nx * 0.15 + (nx ? 0 : 0.15), zb + nz * 0.15 + (nz ? 0 : 0.15), acc * H, y1, nx, nz, u0 - 0.15, u1 + 0.15, L]); }
      top.q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], ST.ghiaia, ST.cemento, 0, TIPO.SUOLO);
      for (const [xa, za, xb, zb] of [[x0 - 0.15, z0 - 0.15, x1 + 0.15, z0 + 0.15], [x0 - 0.15, z1 - 0.15, x1 + 0.15, z1 + 0.15], [x0 - 0.15, z0, x0 + 0.15, z1], [x1 - 0.15, z0, x1 + 0.15, z1]]) top.box(xa, y1, za, xb, y1 + 0.95, zb, st, s2, e.tinta, TIPO.ESTERNO, 59);
      if (n === e.n || e.n < 12) anello(top, x0 - 0.15, z0 - 0.15, x1 + 0.15, z1 + 0.15, 0.28, y1 - 0.3, y1 + 0.05, ST.cemento, e.tinta);
      if (x1 - x0 > 8 && z1 - z0 > 8) { const hx = rf(x0 + 2, x1 - 6), hz = rf(z0 + 2, z1 - 6); top.box(hx, y1, hz, hx + 4, y1 + 2.7, hz + 4, st, s2, e.tinta, TIPO.ESTERNO, 59); if (R() < 0.6) { const ax = rf(x0 + 1, x1 - 1), az = rf(z0 + 1, z1 - 1), h = rf(3, 8); top.box(ax - 0.04, y1, az - 0.04, ax + 0.04, y1 + h, az + 0.04, ST.ruggine, ST.ruggine, 14, TIPO.LISCIO); for (let i = 1; i < 4; i++) top.box(ax - 0.7 + i * 0.1, y1 + h - i * 0.5, az - 0.02, ax + 0.7 - i * 0.1, y1 + h - i * 0.5 + 0.03, az + 0.02, ST.ruggine, ST.ruggine, 14, TIPO.LISCIO); } if (R() < 0.35) serbatoio(top, rf(x0 + 3, x1 - 3), y1, rf(z0 + 3, z1 - 3)); }
    }
    for (let f = 1; f < Math.min(...parti.map((p) => p[4])); f++) if (e.stile[2] !== 'nastro' && (f === 1 || e.id % 3 !== 0)) anello(top, e.x0 - 0.15, e.z0 - 0.15, e.x1 + 0.15, e.z1 + 0.15, f === 1 ? 0.16 : 0.07, f * H - 0.14, f * H + (f === 1 ? 0.12 : 0.05), f === 1 ? ST.cemento : ST.intonaco, e.tinta);
    // balconi
    if (e.n < 10 && (e.q === 'RES' || e.q === 'COM') && fin < 3 && e.id % 2) { const pas = [3, 3, 4][fin], lar = [1, 2, 3][fin]; for (const [nx, nz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const L = nx ? e.d : e.w; if (R() < 0.4) continue; const col = 1 + Math.floor(R() * 2); for (let i = 1; i + lar < L - 1; i += pas * col) for (let f = 1; f < e.n; f++) if (R() < 0.8) { const y = f * H + 0.02, u0 = i - 0.25, u1 = i + lar + 0.25, d = 1.05, bx = nx ? [nx > 0 ? e.x1 + 0.15 : e.x0 - 0.15 - d, e.z0 + u0, nx > 0 ? e.x1 + 0.15 + d : e.x0 - 0.15, e.z0 + u1] : [e.x0 + u0, nz > 0 ? e.z1 + 0.15 : e.z0 - 0.15 - d, e.x0 + u1, nz > 0 ? e.z1 + 0.15 + d : e.z0 - 0.15]; top.box(bx[0], y - 0.16, bx[1], bx[2], y, bx[3], ST.cemento, ST.detriti, e.tinta, TIPO.LISCIO); if (R() < 0.85) { const r = 0.02, Y = y + 1; const ba = (x0, z0, x1, z1) => { for (const h of [Y, y + 0.12]) top.box(Math.min(x0, x1) - r, h - r, Math.min(z0, z1) - r, Math.max(x0, x1) + r, h + r, Math.max(z0, z1) + r, ST.ruggine, ST.ruggine, 14, TIPO.LISCIO); const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.24)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; top.box(x - 0.01, y, z - 0.01, x + 0.01, Y, z + 0.01, ST.ruggine, ST.ruggine, 14, TIPO.LISCIO, 51); } }; const [a, b, c, dd] = [bx[0] + 0.04, bx[1] + 0.04, bx[2] - 0.04, bx[3] - 0.04]; if (nx) { const x = nx > 0 ? c : a; ba(x, b, x, dd); ba(a, b, c, b); ba(a, dd, c, dd); } else { const z = nz > 0 ? dd : b; ba(a, z, c, z); ba(a, b, a, dd); ba(c, b, c, dd); } } } } }
    out.chiusi.push({ e, g: top, st, s2, fin });
  }
  function serbatoio(g, x, y, z) { for (const [a, b] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) g.box(x + a - 0.06, y, z + b - 0.06, x + a + 0.06, y + 1.8, z + b + 0.06, ST.ruggine, ST.ruggine, 13, TIPO.LISCIO, 51); const n = 12, r = 1.35; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, m = (a + b) / 2; g.q([x + Math.cos(a) * r, y + 1.8, z + Math.sin(a) * r], [x + Math.cos(b) * r, y + 1.8, z + Math.sin(b) * r], [x + Math.cos(b) * r, y + 4, z + Math.sin(b) * r], [x + Math.cos(a) * r, y + 4, z + Math.sin(a) * r], [Math.cos(m), 0, Math.sin(m)], ST.assi, ST.ruggine, 11, TIPO.LISCIO); g.q([x + Math.cos(a) * r * 1.08, y + 4, z + Math.sin(a) * r * 1.08], [x + Math.cos(b) * r * 1.08, y + 4, z + Math.sin(b) * r * 1.08], [x, y + 4.8, z], [x, y + 4.8, z], [Math.cos(m) * 0.5, 0.86, Math.sin(m) * 0.5], ST.ruggine, ST.ruggine, 13, TIPO.LISCIO); g.q([x, y + 1.8, z], [x, y + 1.8, z], [x + Math.cos(a) * r, y + 1.8, z + Math.sin(a) * r], [x + Math.cos(b) * r, y + 1.8, z + Math.sin(b) * r], [0, -1, 0], ST.assi, ST.assi, 11, TIPO.LISCIO); } }

  // ------------------------------------------------ terreno, a quadri di 80 m
  const Q = 80, base = (x, z) => (M.strada(x, z) ? -0.12 : 0), alto = (x, z) => hT[z * (S + 1) + x];
  for (let qz = 0; qz < S; qz += Q) for (let qx = 0; qx < S; qx += Q) {
    const g = new Fetta(4096), ch = new Int32Array(Q * Q); for (let z = 0; z < Q; z++) for (let x = 0; x < Q; x++) {
      const X = x + qx, Z = z + qz, k = Z * S + X; if (pieno[k] || (edDi[k] && edifici[edDi[k]].aperto)) continue; const b = base(X, Z), h = [alto(X, Z), alto(X + 1, Z), alto(X + 1, Z + 1), alto(X, Z + 1)];
      if (h[0] + h[1] + h[2] + h[3] < 0.004) { ch[z * Q + x] = suolo[k]; } else { const pt = [[X, Z], [X + 1, Z], [X + 1, Z + 1], [X, Z + 1]].map(([a, c], i) => { const dx = alto(Math.min(S, a + 1), c) - alto(Math.max(0, a - 1), c), dz = alto(a, Math.min(S, c + 1)) - alto(a, Math.max(0, c - 1)), l = Math.hypot(dx, 2, dz); return [a, h[i] + b, c, -dx / l, 2 / l, -dz / l]; }); const o = Math.abs(h[0] - h[2]) > Math.abs(h[1] - h[3]) ? [0, 3, 2, 1] : [1, 0, 3, 2]; for (const i of o) { const p = pt[i]; g.v(p[0], p[1], p[2], p[3], p[4], p[5], suolo[k] - 1, ST.detriti, 0, TIPO.SUOLO); } }
      if (b < 0) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = X + dx, c = Z + dz; if (a < 0 || c < 0 || a >= S || c >= S || M.strada(a, c)) continue; const px = dx > 0 ? X + 1 : X, pz = dz > 0 ? Z + 1 : Z; const [p, q] = dx ? [[px, Z], [px, Z + 1]] : [[X, pz], [X + 1, pz]], ha = alto(p[0], p[1]), hb = alto(q[0], q[1]); g.q([p[0], ha - 0.12, p[1]], [q[0], hb - 0.12, q[1]], [q[0], hb, q[1]], [p[0], ha, p[1]], [-dx, 0, -dz], ST.cemento, ST.cemento, 6, TIPO.LISCIO); }
    }
    rettangoli(ch, Q, Q, (x, z, w, d, t) => { const X = x + qx, Z = z + qz, y = t - 1 === ST.asfalto ? -0.12 : 0; g.q([X, y, Z], [X + w, y, Z], [X + w, y, Z + d], [X, y, Z + d], [0, 1, 0], t - 1, ST.detriti, 0, TIPO.SUOLO); }, 24);
    out.terreno.push({ x: qx, z: qz, g });
  }
  return out;
}

// unisce celle uguali in rettangoli
export function rettangoli(ch, W, D, fai, max = 64) {
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const c = ch[z * W + x]; if (!c) continue; let w = 1; while (x + w < W && w < max && ch[z * W + x + w] === c) w++; let d = 1; for (; z + d < D && d < max; d++) { let ok = true; for (let i = 0; i < w; i++) if (ch[(z + d) * W + x + i] !== c) { ok = false; break; } if (!ok) break; } for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) ch[(z + j) * W + x + i] = 0; fai(x, z, w, d, c); }
}
