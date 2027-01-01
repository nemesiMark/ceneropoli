// Trasforma i dati della mappa in triangoli: muri interni, solai, tetti, pareti lisce delle facciate, terreno.
// Finestre, porte, balconi, cornicioni e squarci sono modelli di Blender: li mette facciate.js e li disegna palazzi.js.
// Ogni quadrilatero porta: strato della superficie, secondo strato (dove l'intonaco cade), tinta, tipo.
import { ST } from './strati.js';
import { S, H, N2, LIV, B, caso, rum, inStrada } from './mappa.js';
import { NORM } from './lati.js';
export const TIPO = { INTERNO: 0, ESTERNO: 1, SUOLO: 2, SOFFITTO: 3, LISCIO: 4 };
const SOL = 0.25; // spessore dei solai

export class Fetta { // raccoglitore di quadrilateri che cresce da solo
  constructor(n = 4096) { this.max = n; this.n = 0; this.p = new Float32Array(n * 3); this.nr = new Int8Array(n * 4); this.d = new Uint8Array(n * 4); }
  cresci() { this.max *= 2; for (const [k, T, w] of [['p', Float32Array, 3], ['nr', Int8Array, 4], ['d', Uint8Array, 4]]) { const v = new T(this.max * w); v.set(this[k]); this[k] = v; } }
  v(x, y, z, nx, ny, nz, a, b, t, k, fumo = 0) { if (this.n >= this.max) this.cresci(); const i = this.n++; this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.nr[i * 4] = nx * 127; this.nr[i * 4 + 1] = ny * 127; this.nr[i * 4 + 2] = nz * 127; this.nr[i * 4 + 3] = fumo * 127; this.d[i * 4] = a; this.d[i * 4 + 1] = b; this.d[i * 4 + 2] = t; this.d[i * 4 + 3] = k; }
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
const PEZZI = { [B.MURO]: [[0, H]], [B.PORTA]: [[2.1, H]], [B.FINESTRA]: [[0, 0.9], [2.4, H]], [B.ASSI]: [[0, 0.9], [2.4, H]], [B.ARCO]: [[2.5, H]], [B.VETRINA]: [[0, 0.35], [2.7, H]], [B.PARAPETTO]: [[0, 1]], [B.SPINA]: [[0, H]], [B.SARACINESCA]: [[0, H]], [B.RAMPA]: [] };
export { PEZZI };

export function creaGeometria(M) {
  const { pav, mx, mz, stanzaDi, stanze, suolo, pieno, edDi, hT, edifici } = M, R = caso(77), rf = (a, b) => a + R() * (b - a);
  const { coperti, tolte, scavo } = M, TOT = N2 * LIV, out = { esterni: [], interni: [], lisce: [], ombre: [], terreno: [] };
  const uso = { appartamenti: 'intonaco', uffici: 'cemento', ospedale: 'intonaco', scuola: 'intonaco', fabbrica: 'lamiera', albergo: 'intonaco' };

  // ------------------------------------------------ palazzi visitabili
  for (const e of M.vis) {
    const est = new Fetta(2048), int = new Fetta(16384), omb = new Fetta(4096); e.fEst = est; e.fInt = int; const sE = ST[e.stile[0]], s2 = ST[e.stile[1]], tE = e.tinta;
    const lato = (f, x, z) => { // materiale della parete vista da questa cella
      if (x < e.x0 || z < e.z0 || x >= e.x1 || z >= e.z1) return { fuori: true, a: sE, b: s2, t: tE, k: TIPO.ESTERNO, g: est }; const id = stanzaDi[f * N2 + z * S + x]; if (f >= e.n && !id) return { fuori: true, a: sE, b: s2, t: tE, k: TIPO.ESTERNO, g: est };
      const s = stanze[id]; return s ? { a: s.muro, b: s.muro === ST.piastrelle ? ST.internoCrepe : e.uso === 'fabbrica' ? ST.mattoniRotti : ST.intonacoRotto, t: s.tinta, k: TIPO.INTERNO, g: int, id } : { a: e.muroComune ? ST[e.muroComune] : ST.cemento, b: ST.mattoniRotti, t: 0, k: TIPO.INTERNO, g: int, id: 0 };
    };
    for (let f = 0; f <= e.n; f++) {
      const y = f * H;
      for (const asse of ['x', 'z']) { // asse 'x': muri su piani x = costante, che corrono lungo z
        const G = asse === 'x' ? mx : mz, aA = asse === 'x' ? TOT : 0, [p0, p1, q0, q1] = asse === 'x' ? [e.x0, e.x1, e.z0, e.z1] : [e.z0, e.z1, e.x0, e.x1];
        const tb = (p, q) => { if (q < q0 || q >= q1) return 0; const i = f * N2 + (asse === 'x' ? q * S + p : p * S + q), t = G[i]; return coperti.has(aA + i) ? -1 : t === B.ANTA || t === B.RAMPA ? 0 : t; }; // le ante sono oggetti, non muri; -1 = lo disegna lo squarcio
        for (let p = p0; p <= p1; p++) {
          const L = (q) => (asse === 'x' ? [lato(f, p - 1, q), lato(f, p, q)] : [lato(f, q, p - 1), lato(f, q, p)]); let q = q0;
          while (q < q1) {
            const t = tb(p, q); if (t <= 0) { q++; continue; } const [A, Bb] = L(q); let fine = q + 1; const stesso = (i) => { const [a, b] = L(i); return a.a === A.a && a.t === A.t && b.a === Bb.a && b.t === Bb.t && a.k === A.k && b.k === Bb.k; };
            while (fine < q1 && tb(p, fine) === t && t !== B.ROTTO && stesso(fine)) fine++;
            const ext = A.fuori || Bb.fuori, th = ext ? 0.15 : 0.1, pt = (u, w, h) => (asse === 'x' ? [p + w, h, u] : [u, h, p + w]), nn = (w) => (asse === 'x' ? [w, 0, 0] : [0, 0, w]), nl = (w) => (asse === 'x' ? [0, 0, w] : [w, 0, 0]);
            const cont = (i) => tb(p, i) !== 0; const a = q - (cont(q - 1) ? 0 : th), b = fine + (cont(fine) ? 0 : th);
            const faccia = (g, u0, u1, w, h0, h1, m) => g.q(pt(u0, w, y + h0), pt(u1, w, y + h0), pt(u1, w, y + h1), pt(u0, w, y + h1), nn(Math.sign(w)), m.a, m.b, m.t, m.k);
            const capo = (g, u, d, h0, h1, m) => g.q(pt(u, -th, y + h0), pt(u, th, y + h0), pt(u, th, y + h1), pt(u, -th, y + h1), nl(d), m.b, m.b, m.t, m.k);
            const sopra = (g, u0, u1, h, d, m, st = m.b) => g.q(pt(u0, -th, y + h), pt(u1, -th, y + h), pt(u1, th, y + h), pt(u0, th, y + h), [0, d, 0], st, st, m.t, TIPO.LISCIO);
            const ga = A.fuori ? omb : A.g, gb = Bb.fuori ? omb : Bb.g, gc = ext ? omb : int, mc = A.fuori ? A : Bb;
            if (t === B.RINGHIERA && f === e.n) { q = fine; continue; } // la ringhiera del tetto sta nel modello delle scale
            if (t === B.RINGHIERA) { for (const h of [0.5, 1.02]) ringhiera(int, pt(a, 0, y + h), pt(b, 0, y + h), 0.025); for (let u = q; u <= fine; u++) { const P = pt(u, 0, y); int.box(P[0] - 0.022, y, P[2] - 0.022, P[0] + 0.022, y + 1.04, P[2] + 0.022, ST.ruggine, ST.ruggine, 14, TIPO.LISCIO, 51); } }
            else if (t === B.ROTTO) { // parete sfondata: bordo a denti
              for (let i = 0; i < 4; i++) { const u0 = q + i / 4, u1 = u0 + 0.25, lb = 0.10 + 0.55 * rum(u0 * 2.3 + p, y + 3), lh = 2.35 + 0.6 * rum(u0 * 2.9 + p * 3, y + 9); for (const [h0, h1] of [[0, lb], [lh, H]]) { faccia(ga, u0, u1, -th, h0, h1, A); faccia(gb, u0, u1, th, h0, h1, Bb); capo(gc, u0, -1, h0, h1, mc); capo(gc, u1, 1, h0, h1, mc); } sopra(gc, u0, u1, lb, 1, mc, ST.mattoniRotti); sopra(gc, u0, u1, lh, -1, mc, ST.mattoniRotti); }
            } else {
              for (const [h0, h1] of PEZZI[t]) {
                faccia(ga, a, b, -th, h0, h1, A); faccia(gb, a, b, th, h0, h1, Bb); if (h1 < H) sopra(gc, a, b, h1, 1, mc, t === B.PARAPETTO ? ST.cemento : ST.cemento); if (h0 > 0) sopra(gc, a, b, h0, -1, mc);
                if (tb(p, q - 1) !== B.MURO || t === B.MURO) capo(gc, a, -1, h0, h1, mc); if (tb(p, fine) !== B.MURO || t === B.MURO) capo(gc, b, 1, h0, h1, mc);
              }
            } q = fine;
          }
        }
      }
    }
    // solai: faccia sopra, soffitto sotto, bordi dei buchi
    for (let f = 0; f <= e.n + 1; f++) {
      const y = f * H, W = e.w, D = e.d, k0 = f * N2, cop = (x, z) => pav[k0 + z * S + x]; const chS = new Int32Array(W * D), chT = new Int32Array(W * D);
      for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const c = (z + e.z0) * S + x + e.x0, p = pav[k0 + c]; if (!p) continue; const s = stanze[stanzaDi[k0 + c]]; chS[z * W + x] = 1 + p + ((s ? s.tinta : 0) << 6) + ((f >= e.n ? 1 : 0) << 12); if (f > 0) { const u = stanze[stanzaDi[k0 - N2 + c]]; chT[z * W + x] = 1 + (u && u.tipo === 'scale' ? ST.cemento : ST[uso[e.uso]]) + ((u ? u.tinta : 0) << 6); } }
      rettangoli(chS, W, D, (x, z, w, d, c) => { c--; const tetto = c >> 12; (tetto ? est : int).q([e.x0 + x, y, e.z0 + z], [e.x0 + x + w, y, e.z0 + z], [e.x0 + x + w, y, e.z0 + z + d], [e.x0 + x, y, e.z0 + z + d], [0, 1, 0], (c & 63) - 1, tetto ? ST.cemento : ST.detriti, tetto ? 0 : (c >> 6) & 63, TIPO.SUOLO); });
      rettangoli(chT, W, D, (x, z, w, d, c) => { c--; int.q([e.x0 + x, y - SOL, e.z0 + z], [e.x0 + x + w, y - SOL, e.z0 + z], [e.x0 + x + w, y - SOL, e.z0 + z + d], [e.x0 + x, y - SOL, e.z0 + z + d], [0, -1, 0], c & 63, ST.intonacoRotto, c >> 6, TIPO.SOFFITTO); });
      if (f > 0) for (let z = e.z0; z < e.z1; z++) for (let x = e.x0; x < e.x1; x++) if (cop(x, z)) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Z = z + dz; if (X < e.x0 || Z < e.z0 || X >= e.x1 || Z >= e.z1 || cop(X, Z) || tolte.has(k0 + Z * S + X)) continue; const s = stanze[stanzaDi[k0 + Z * S + X]], buco = !(s && s.tipo === 'scale'), px = dx > 0 ? x + 1 : x, pz = dz > 0 ? z + 1 : z;
        if (!buco) { if (dx) int.q([px, y - SOL, z], [px, y - SOL, z + 1], [px, y, z + 1], [px, y, z], [dx, 0, 0], ST.cemento, ST.cemento, 0, TIPO.LISCIO); else int.q([x, y - SOL, pz], [x + 1, y - SOL, pz], [x + 1, y, pz], [x, y, pz], [0, 0, dz], ST.cemento, ST.cemento, 0, TIPO.LISCIO); continue; }
        for (let i = 0; i < 3; i++) { const u0 = i / 3, u1 = u0 + 1 / 3, l = 0.04 + 0.5 * rum(x * 3.1 + i * 1.7 + dz, z * 2.7 + i + y), al = SOL * (0.55 + 0.45 * rum(x + i, z)); const [xa, xb, za, zb] = dx ? [dx > 0 ? px : px - l, dx > 0 ? px + l : px, z + u0, z + u1] : [x + u0, x + u1, dz > 0 ? pz : pz - l, dz > 0 ? pz + l : pz]; int.box(xa, y - SOL, za, xb, y - 0.004 - (SOL - al) * 0.2, zb, ST.detriti, ST.macerie, 0, TIPO.LISCIO); if (R() < 0.6) { const lu = l + rf(0.2, 0.6), m = (u0 + u1) / 2, yy = y - SOL * 0.5; if (dx) int.box(dx > 0 ? px : px - lu, yy, z + m, dx > 0 ? px + lu : px, yy + 0.018, z + m + 0.018, ST.ruggine, ST.ruggine, 13, TIPO.LISCIO); else int.box(x + m, yy, dz > 0 ? pz : pz - lu, x + m + 0.018, yy + 0.018, dz > 0 ? pz + lu : pz, ST.ruggine, ST.ruggine, 13, TIPO.LISCIO); } }
      }
    }
    out.interni.push({ e, g: int }); out.esterni.push({ e, g: est }); out.ombre.push(omb);
  }
  function ringhiera(g, a, b, s) { g.box(Math.min(a[0], b[0]) - s, a[1] - s, Math.min(a[2], b[2]) - s, Math.max(a[0], b[0]) + s, a[1] + s, Math.max(a[2], b[2]) + s, ST.ruggine, ST.ruggine, 14, TIPO.LISCIO); }
  for (const [asse, i, g] of M.cime) { const x = i % S, z = Math.floor(i / S), y = g * H - 0.005, [x0, x1, z0, z1] = asse ? [x - 0.1, x + 0.1, z, z + 1] : [x, x + 1, z - 0.1, z + 0.1]; edifici[edDi[i]].fInt.q([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], ST.mattoniRotti, ST.detriti, 0, TIPO.LISCIO); } // tramezzi rimasti senza solaio sopra
  for (const s of M.sup) if (s.tipo === 'crollo') lastra(out.viadotto ||= new Fetta(), s); // le scale dei palazzi sono modelli
  function lastra(g, s) { const t = 0.7, P = (x, z, d) => [x, s.ya + (s.yb - s.ya) * (x - s.x0) / (s.x1 - s.x0) - d, z], l = Math.hypot(s.x1 - s.x0, s.yb - s.ya), n = [-(s.yb - s.ya) / l, (s.x1 - s.x0) / l, 0]; g.q(P(s.x0, s.z0, 0), P(s.x1, s.z0, 0), P(s.x1, s.z1, 0), P(s.x0, s.z1, 0), n, ST.asfalto, ST.detriti, 0, TIPO.SUOLO); g.q(P(s.x0, s.z0, t), P(s.x1, s.z0, t), P(s.x1, s.z1, t), P(s.x0, s.z1, t), [-n[0], -n[1], 0], ST.cemento, ST.cemento, 0, TIPO.LISCIO); for (const [z, d] of [[s.z0, -1], [s.z1, 1]]) { g.q(P(s.x0, z, t), P(s.x1, z, t), P(s.x1, z, 0), P(s.x0, z, 0), [0, 0, d], ST.cemento, ST.cemento, 0, TIPO.LISCIO); const zz = z - d * 0.3; g.q(P(s.x0, zz, 0), P(s.x1, zz, 0), P(s.x1, zz, -0.8), P(s.x0, zz, -0.8), [0, 0, -d], ST.cemento, ST.detriti, 0, TIPO.ESTERNO); g.q(P(s.x0, z, 0), P(s.x1, z, 0), P(s.x1, z, -0.8), P(s.x0, z, -0.8), [0, 0, d], ST.cemento, ST.detriti, 0, TIPO.ESTERNO); g.q(P(s.x0, z, -0.8), P(s.x1, z, -0.8), P(s.x1, zz, -0.8), P(s.x0, zz, -0.8), n, ST.cemento, ST.cemento, 0, TIPO.LISCIO); } for (const [x, d] of [[s.x0, -1], [s.x1, 1]]) g.q(P(x, s.z0, t), P(x, s.z1, t), P(x, s.z1, 0), P(x, s.z0, 0), [d, 0, 0], ST.macerie, ST.macerie, 0, TIPO.LISCIO); }
  { // viadotto: impalcato, travi, parapetti, piloni, passerelle tra i tetti
    const g = out.viadotto = out.viadotto || new Fetta(), v = M.viadotto, y = v.y; for (const t of v.tratti) { g.box(t.x0, y - 0.5, v.z0, t.x1, y, v.z1, ST.cemento, ST.cemento, 0, TIPO.LISCIO, 55); g.q([t.x0, y, v.z0], [t.x1, y, v.z0], [t.x1, y, v.z1], [t.x0, y, v.z1], [0, 1, 0], ST.asfalto, ST.detriti, 0, TIPO.SUOLO); for (const z of [v.z0 + 1.2, v.z0 + 5.5, v.z1 - 6.5, v.z1 - 2.2]) g.box(t.x0 + 0.1, y - 1.3, z, t.x1 - 0.1, y - 0.5, z + 1, ST.cemento, ST.cemento, 2, TIPO.ESTERNO, 55); for (const z of [v.z0, v.z1 - 0.3]) g.box(t.x0, y, z, t.x1, y + 1, z + 0.3, ST.cemento, ST.detriti, 1, TIPO.ESTERNO, 59); }
    for (const [x, z, h] of v.piloni) { g.box(x - 0.8, -0.2, z - 1.5, x + 0.8, h, z + 1.5, ST.cemento, ST.detriti, 1, TIPO.ESTERNO, 51); } const fatti = new Set(); for (const [x, z, h] of v.piloni) if (!fatti.has(x)) { fatti.add(x); g.box(x - 1, h - 0.6, v.z0 + 0.4, x + 1, h, v.z1 - 0.4, ST.cemento, ST.cemento, 0, TIPO.ESTERNO); }
    for (const x of [22, 292, 446]) g.box(x - 0.15, y, v.z0, x + 0.15, y + 1, v.z1, ST.cemento, ST.detriti, 1, TIPO.ESTERNO, 59);
    for (const [x0, z0, x1, z1, f] of M.passerelle) g.box(x0 - 0.3, f * H - 0.06, z0, x1 + 0.3, f * H + 0.02, z1, ST.assi, ST.assi, 10, TIPO.LISCIO);
  }

  // ------------------------------------------------ palazzi chiusi e oltre il confine: tetto e, solo per le ombre, le pareti un po' più dentro della facciata
  for (const e of [...edifici, ...M.oltre]) {
    if (!e || e.aperto) continue; const g = new Fetta(256), omb = new Fetta(256), W = e.w, D = e.d, alt = (x, z) => { for (const p of e.parti || [[e.x0, e.z0, e.x1, e.z1, e.n]]) if (x >= p[0] && x < p[2] && z >= p[1] && z < p[3]) return p[4]; return 0; };
    const ch = new Int32Array(W * D); for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const n = alt(e.x0 + x, e.z0 + z); if (e.oltre || !tolte.has(n * N2 + (z + e.z0) * S + x + e.x0)) ch[z * W + x] = n; }
    rettangoli(ch, W, D, (x, z, w, d, n) => { // il tetto arriva a filo della facciata dove non ha un corpo più alto accanto
      const X = e.x0 + x, Z = e.z0 + z, y = n * H, o = 0.15, x0 = X - (alt(X - 1, Z) < n ? o : 0), x1 = X + w + (alt(X + w, Z) < n ? o : 0), z0 = Z - (alt(X, Z - 1) < n ? o : 0), z1 = Z + d + (alt(X, Z + d) < n ? o : 0); g.q([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], ST.ghiaia, ST.cemento, 0, TIPO.SUOLO);
    });
    for (let k = 0; k < 4; k++) { // pareti per le ombre: una per ogni tratto con le stesse quote
      const [nx, nz] = NORM[k]; for (const p of e.parti || [[e.x0, e.z0, e.x1, e.z1, e.n]]) {
        const [a, b] = nx ? [p[1], p[3]] : [p[0], p[2]], piano = nx ? (nx > 0 ? p[2] : p[0]) : nz > 0 ? p[3] : p[1], base = alt(nx ? piano + (nx > 0 ? 0.5 : -0.5) : a + 0.5, nx ? a + 0.5 : piano + (nz > 0 ? 0.5 : -0.5)); if (base >= p[4]) continue; const w = piano - (nx || nz) * 0.2, chiusa = (q, f) => !(e.squarci && scavo[nx ? q * S + piano - (nx > 0 ? 1 : 0) : (piano - (nz > 0 ? 1 : 0)) * S + q] >> f & 1);
        for (let q = a; q < b;) { const m = (i) => { let v = ''; for (let f = base; f < p[4]; f++) v += e.squarci && !chiusa(i, f) ? '.' : '#'; return v; }, v = m(q); let z = q + 1; while (z < b && m(z) === v) z++; for (let f = 0; f < v.length;) { if (v[f] === '.') { f++; continue; } let h = f; while (h < v.length && v[h] === '#') h++; const y0 = (base + f) * H - (base + f ? 0 : 0.5), y1 = (base + h) * H, ia = q === a ? 0.2 : 0, ib = z === b ? 0.2 : 0, A = nx ? [w, q + ia] : [q + ia, w], Z = nx ? [w, z - ib] : [z - ib, w]; omb.q([A[0], y0, A[1]], [Z[0], y0, Z[1]], [Z[0], y1, Z[1]], [A[0], y1, A[1]], [nx, 0, nz], ST.cemento, ST.cemento, 0, TIPO.LISCIO); f = h; } q = z; }
      }
    }
    e.fEst = g; out.esterni.push({ e, g }); out.ombre.push(omb);
  }
  // pareti lisce tra i moduli, un raccoglitore per palazzo
  for (const e of [...edifici, ...M.oltre]) { if (!e) continue; const g = new Fetta(e.lisce.length * 4 + 4), a = ST[e.stile[0]], b = ST[e.stile[1]]; for (const [k, xa, za, xb, zb, y0, y1, ...s] of e.lisce) { const [nx, nz] = NORM[k]; [[xa, y0, za, s[0]], [xb, y0, zb, s[1]], [xb, y1, zb, s[2]], [xa, y1, za, s[3]]].forEach(([x, y, z, f]) => g.v(x, y, z, nx, 0, nz, a, b, e.tinta, TIPO.ESTERNO, f)); } e.fLisce = g; out.lisce.push({ e, g }); }

  // ------------------------------------------------ terreno, a quadri di 80 m
  const Q = 80, giu = (x, z) => M.giu(z * S + x), alto = (x, z) => hT[z * (S + 1) + x];
  for (let qz = 0; qz < S; qz += Q) for (let qx = 0; qx < S; qx += Q) {
    const g = new Fetta(4096), ch = new Int32Array(Q * Q); for (let z = 0; z < Q; z++) for (let x = 0; x < Q; x++) {
      const X = x + qx, Z = z + qz, k = Z * S + X; if (pieno[k] || (edDi[k] && edifici[edDi[k]].aperto) || scavo[k] & 1) continue; const b = giu(X, Z), h = [alto(X, Z), alto(X + 1, Z), alto(X + 1, Z + 1), alto(X, Z + 1)];
      if (h[0] + h[1] + h[2] + h[3] < 0.004) { ch[z * Q + x] = suolo[k] | (b ? 64 : 0); } else { const pt = [[X, Z], [X + 1, Z], [X + 1, Z + 1], [X, Z + 1]].map(([a, c], i) => { const dx = alto(Math.min(S, a + 1), c) - alto(Math.max(0, a - 1), c), dz = alto(a, Math.min(S, c + 1)) - alto(a, Math.max(0, c - 1)), l = Math.hypot(dx, 2, dz); return [a, b ? inStrada(h[i]) : h[i], c, -dx / l, 2 / l, -dz / l]; }); const o = Math.abs(h[0] - h[2]) > Math.abs(h[1] - h[3]) ? [0, 3, 2, 1] : [1, 0, 3, 2]; for (const i of o) { const p = pt[i]; g.v(p[0], p[1], p[2], p[3], p[4], p[5], suolo[k] - 1, ST.detriti, 0, TIPO.SUOLO); } }
      if (b) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = X + dx, c = Z + dz; if (a < 0 || c < 0 || a >= S || c >= S || giu(a, c)) continue; const px = dx > 0 ? X + 1 : X, pz = dz > 0 ? Z + 1 : Z; const [p, q] = dx ? [[px, Z], [px, Z + 1]] : [[X, pz], [X + 1, pz]], ha = alto(p[0], p[1]), hb = alto(q[0], q[1]); if (ha < 0.3 || hb < 0.3) g.q([p[0], inStrada(ha), p[1]], [q[0], inStrada(hb), q[1]], [q[0], hb, q[1]], [p[0], ha, p[1]], [-dx, 0, -dz], ST.cemento, ST.cemento, 6, TIPO.LISCIO); }
    }
    rettangoli(ch, Q, Q, (x, z, w, d, t) => { const X = x + qx, Z = z + qz, y = t & 64 ? -0.12 : 0; g.q([X, y, Z], [X + w, y, Z], [X + w, y, Z + d], [X, y, Z + d], [0, 1, 0], (t & 63) - 1, ST.detriti, 0, TIPO.SUOLO); }, 24);
    out.terreno.push({ x: qx, z: qz, g });
  }
  return out;
}

// unisce celle uguali in rettangoli
export function rettangoli(ch, W, D, fai, max = 64) {
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const c = ch[z * W + x]; if (!c) continue; let w = 1; while (x + w < W && w < max && ch[z * W + x + w] === c) w++; let d = 1; for (; z + d < D && d < max; d++) { let ok = true; for (let i = 0; i < w; i++) if (ch[(z + d) * W + x + i] !== c) { ok = false; break; } if (!ok) break; } for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) ch[(z + j) * W + x + i] = 0; fai(x, z, w, d, c); }
}
