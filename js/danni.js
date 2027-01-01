// Danni di artiglieria: sceglie quali palazzi hanno uno squarcio e toglie dalla mappa muri, solai e tramezzi.
// Gira in mappa.js prima degli arredi e ha un caso suo. Gli schemi stanno in squarci.js, i modelli in assets/palazzi.
// M.squarci: { ed, q (numero dello schema), lato, t (prima colonna sul lato), f (piano più basso), sp (1 = allo specchio) }
// M.scavo: per ogni cella dei palazzi chiusi, un bit per ogni piano aperto. M.coperti: bordi di facciata disegnati dallo squarcio. M.tolte: celle di solaio crollate.
// M.quote: altezze delle macerie dentro il piano terra, che nessun altro cumulo deve alzare. M.cime: tramezzi rimasti senza solaio sopra. M.tagli: tramezzi spezzati (punto, piano, lato). M.basi: macerie ai piedi degli squarci.
import { S, H, N2, LIV, B, caso } from './mappa.js';
import { SQUARCI } from './squarci.js';
import { lato, latoV } from './lati.js';
import { ST } from './strati.js';
import { adatta } from './facciate.js';

export const SCHEMI = SQUARCI.map((q) => ({ ...q, W: q.muro[0].length, F: q.muro.length, D: q.solai.length ? q.solai[0].length : 3, P: q.piega || q.muro[0].length }));
// r = piano dello schema (0 = il più basso), k = solaio (1 = sopra il piano più basso), i = colonna dello schema, d = profondità
export const muroDi = (q, r, i) => q.muro[q.F - 1 - r][i], crollato = (q, k, i, d) => q.solai[(q.tetto ? q.F : q.F - 1) - k]?.[d]?.[i] === 'x';
export function colonna(e, s, i) { // la colonna i dello schema: lato e posto sul lato. Oltre la piega si gira sul lato accanto
  const q = SCHEMI[s.q]; if (i < q.P) return [lato(e, s.lato), s.t + (s.sp ? q.P - 1 - i : i)]; const L = lato(e, (s.lato + (s.sp ? 3 : 1)) % 4); return [L, s.sp ? L.L - 1 - (i - q.P) : i - q.P];
}
const NUM = Object.fromEntries(SCHEMI.map((q, i) => [q.nome, i])), QUANTI = { terra: 10, spigolo: 8, striscia: 5, cima: 6, alto: 6, largo: 6, medio: 4, basso: 3, colpo: 4 };

export function danni(M) {
  const { mx, mz, pav, edDi, pieno, stanzaDi, hT, edifici } = M, TOT = N2 * LIV, R = caso(6421), rf = (a, b) => a + R() * (b - a), ri = (a, b) => Math.floor(rf(a, b + 1)), pr = (p) => R() < p;
  const mischia = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  M.squarci = []; M.scavo = new Uint16Array(N2); M.coperti = new Set(); M.tolte = new Set(); M.cime = []; M.tagli = []; M.basi = []; M.quote = [];
  const leggi = ([a, i], f) => (a ? mx : mz)[f * N2 + i], scrivi = ([a, i], f, t) => { (a ? mx : mz)[f * N2 + i] = t; }, chiave = ([a, i], f) => a * TOT + f * N2 + i;
  // uno squarcio tocca questo pezzo di facciata? k = lato, da ta a tb metri, dal piano fa al piano fb compresi
  M.colpita = (e, k, ta, tb, fa = 0, fb = 99) => (e.squarci || []).some((s) => { const q = SCHEMI[s.q]; if (fb < s.f || fa >= s.f + q.F) return false; if (k === s.lato) return tb > s.t && ta < s.t + q.P; if (!q.piega || k !== (s.lato + (s.sp ? 3 : 1)) % 4) return false; const w = q.W - q.P, L = lato(e, k).L; return s.sp ? tb > L - w : ta < w; });
  const davantiLibero = (L, t, w, m) => { for (let i = -1; i <= w; i++) for (let d = 1; d <= m; d++) { const c = L.cella(t + i, -d); if (edDi[c] || pieno[c]) return false; } return true; };
  const vista = (L) => { let n = 0; for (let t = 1; t < L.L; t += 3) for (let d = 1; d <= 16 && !edDi[L.cella(t, -d)]; d++) n++; return n / Math.ceil((L.L - 1) / 3); }; // metri liberi davanti
  const zona = (e) => Math.floor((e.x0 + e.x1) / 160) + 6 * Math.floor((e.z0 + e.z1) / 160), conta = new Map();
  const segna = (e, s) => { (e.squarci ||= []).push(s); M.squarci.push(s); conta.set(zona(e), (conta.get(zona(e)) || 0) + 1); };
  function mucchio(e, s, L, t, vicino) { // macerie a terra, sotto lo squarcio
    const q = SCHEMI[s.q], r = Math.min(4.6, 2.2 + q.P * 0.17 + rf(0, 0.8)), h = r * rf(0.26, 0.38), [x, z] = L.punto(t, -(vicino ? r * 0.35 : 1 + r * 0.62)), base = { x, z, r, ed: e.id, lato: L.k, larga: q.P }; if (q.piega) { base.angolo = (L.k + (s.sp ? 3 : 1)) % 4; base.fine = s.sp; } M.basi.push(base); M.vorrei(e, L.k, t, x, z, r, h, s.q * 5 + e.id, base);
  }

  // ------------------------------------------------ palazzi visitabili: muri, solai e tramezzi veri
  const corrente = (t) => t === B.FINESTRA || t === B.ASSI;
  function entraAperto(e, q, k, t, f) {
    const L = lato(e, k); if (t < 1 || t + q.W > L.L - 1 || f < 1 || f + q.F > e.n || !davantiLibero(L, t, q.W, 3) || M.colpita(e, k, t - 1, t + q.W + 1, f - 1, f + q.F)) return false;
    for (let r = 0; r < q.F; r++) for (let i = -1; i <= q.W; i++) { const c = (f + r) * N2 + L.cella(t + i, 0), s = M.stanze[stanzaDi[c]]; if (!s || !pav[c] || ['scale', 'corridoio', 'atrio'].includes(s.tipo)) return false; } return true;
  }
  function apri(e, q, k, t, f, sp) {
    const L = lato(e, k), n = SCHEMI.indexOf(q), s = { ed: e.id, q: n, lato: k, t, f, sp }, col = (i) => t + (sp ? q.W - 1 - i : i); segna(e, s); const aperta = (r, x) => { const i = sp ? q.W - 1 - (x - t) : x - t; return i >= 0 && i < q.W && muroDi(q, r, i) !== '#'; };
    for (let r = 0; r < q.F; r++) {
      const g = f + r; for (let i = 0; i < q.W; i++) { const b = L.davanti(col(i)), c = muroDi(q, r, i); scrivi(b, g, c === '#' ? B.MURO : c === 'r' ? B.PARAPETTO : B.VUOTO); M.coperti.add(chiave(b, g)); }
      for (const x of [t - 1, t + q.W]) { const b = L.davanti(x); if (corrente(leggi(b, g))) scrivi(b, g, B.MURO); } // la finestra accanto non può toccare il bordo rotto
      if (r) for (let i = 0; i < q.W; i++) for (let d = 0; d < q.D; d++) if (crollato(q, r, i, d)) { const c = g * N2 + L.cella(col(i), d); pav[c] = 0; M.tolte.add(c); for (const b of [L.fianco(col(i), d), L.fianco(col(i) + 1, d)]) scrivi(b, g, B.VUOTO); }
    }
    // tramezzi: cadono i metri vicini al buco; la fine rotta la disegna il modulo tagliomuro
    for (let r = 0; r < q.F; r++) for (let x = t + 1; x < t + q.W; x++) {
      const g = f + r; if (aperta(r, x - 1) && aperta(r, x)) { if (pr(0.5) && leggi(L.fianco(x, 0), g) && leggi(L.fianco(x, 1), g) === B.MURO) scrivi(L.fianco(x, 1), g, B.VUOTO); scrivi(L.fianco(x, 0), g, B.VUOTO); }
      let d = 0; while (d < 5 && !leggi(L.fianco(x, d), g)) d++; if (!d) continue; while (d < 5 && [B.PORTA, B.ROTTO, B.ARCO].includes(leggi(L.fianco(x, d), g))) scrivi(L.fianco(x, d++), g, B.VUOTO);
      if (d < 6 && leggi(L.fianco(x, d), g) === B.MURO) { const p = L.punto(x, d); M.tagli.push({ x: p[0], z: p[1], f: g, lato: k, ed: e.id }); }
    }
    // zona senza mobili: davanti alle aperture e sull'orlo dei solai
    for (let r = 0; r < q.F; r++) { let a = 99, b = -1, m = 0; for (let i = 0; i < q.W; i++) { if (muroDi(q, r, i) !== '#') { a = Math.min(a, col(i)); b = Math.max(b, col(i)); } for (let d = 0; d < q.D; d++) if (r && crollato(q, r, i, d)) { a = Math.min(a, col(i)); b = Math.max(b, col(i)); m = Math.max(m, d + 1); } } if (b < 0) continue; const p = L.punto(a - 0.2, 0), z = L.punto(b + 1.2, m + 1.1), u = { x: (p[0] + z[0]) / 2, z: (p[1] + z[1]) / 2, c: 1, s: 0, hx: Math.abs(p[0] - z[0]) / 2, hz: Math.abs(p[1] - z[1]) / 2, y0: (f + r) * H - 0.5, y1: (f + r + 1) * H }; for (let x = Math.floor(a); x <= b; x++) { const st = M.stanze[stanzaDi[(f + r) * N2 + L.cella(x, 0)]]; if (st && !(st.rotta ||= []).includes(u)) st.rotta.push(u); } }
    return s;
  }
  // i vecchi buchi in facciata diventano colpi di cannone, o tornano muro
  const colpi = []; for (const e of M.vis) for (const dav of [false, true]) { const k = latoV(e, dav), L = lato(e, k); for (let f = 0; f < e.n; f++) for (let t = 0; t < L.L; t++) if (leggi(L.davanti(t), f) === B.ROTTO) { let w = 0; while (t + w < L.L && leggi(L.davanti(t + w), f) === B.ROTTO) scrivi(L.davanti(t + w++), f, B.MURO); colpi.push([e, k, t + Math.floor(w / 2) - 2, f]); } }
  const conSquarcio = mischia(M.vis.filter((e) => e.n >= 3)), grandi = ['largo', 'medio', 'largo', 'basso', 'medio', 'largo'];
  conSquarcio.forEach((e, j) => {
    if (j > conSquarcio.length * 0.62) return; let messi = 0; const lati = [true, false].map((d) => [latoV(e, d), vista(lato(e, latoV(e, d)))]).sort((a, b) => b[1] - a[1]);
    for (const [k] of lati) for (let g = 0; g < 26 && messi < (j % 4 === 0 ? 2 : 1); g++) { const q = SCHEMI[NUM[grandi[(j + (g >> 3)) % grandi.length]]], t = ri(1, Math.max(1, lato(e, k).L - 1 - q.W)), f = ri(1, Math.max(1, Math.min(4, e.n - q.F))); if (!entraAperto(e, q, k, t, f)) continue; const s = apri(e, q, k, t, f, pr(0.5) ? 1 : 0), L = lato(e, k), m = t + q.W / 2, p = L.punto(m, -2); if (!e.ingresso || Math.hypot(p[0] - e.ingresso[0], p[1] - e.ingresso[1]) > 8) mucchio(e, s, L, m, false); messi++; break; }
  });
  for (const [e, k, t, f] of colpi) for (const g of [0, -1, 1, -2, 2]) if (entraAperto(e, SCHEMI[NUM.colpo], k, t + g, f)) { apri(e, SCHEMI[NUM.colpo], k, t + g, f, pr(0.5) ? 1 : 0); break; }
  for (const s of M.squarci) { const q = SCHEMI[s.q], e = edifici[s.ed], L = lato(e, s.lato); for (let r = 1; r < q.F; r++) for (let x = s.t; x <= s.t + q.W; x++) for (let d = 0; d < q.D; d++) { const b = L.fianco(x, d), g = s.f + r; if (leggi(b, g - 1) && [L.cella(x - 1, d), L.cella(x, d)].some((c) => M.tolte.has(g * N2 + c))) M.cime.push([...b, g]); } }
  adatta(M, scrivi, leggi); // aperture rimaste a metà

  // ------------------------------------------------ palazzi chiusi: la stanza scavata è nel modello; qui si apre alla luce, ai colpi e allo sguardo
  function entraChiuso(e, q, k, t, f, sp) {
    const L = lato(e, k), n = e.n > 11 ? e.n - 8 : e.n; if (L.P < q.D + 3 || f + q.F > Math.min(n, LIV - 1) || (q.tetto && (e.n > 11 || f + q.F !== e.n))) return false;
    if (q.piega) { const A = lato(e, (k + (sp ? 3 : 1)) % 4), w = q.W - q.P; if (L.L < q.P + 1 || A.L < w + 1 || t !== (sp ? 0 : L.L - q.P) || !davantiLibero(A, sp ? A.L - w : 0, w, 4)) return false; } else if (t < 1 || t + q.W > L.L - 1) return false;
    if (!davantiLibero(L, t, q.P, 4)) return false; for (let i = -1; i <= q.P; i++) for (let d = 0; d <= q.D; d++) if (t + i >= 0 && t + i < L.L && M.scavo[L.cella(t + i, d)]) return false;
    if (q.mucchio) for (let i = -1; i <= q.W + 1; i++) for (let d = 0; d <= 4; d++) { const p = L.punto(t + i, -d), o = p[1] * (S + 1) + p[0]; if (Math.max(hT[o], M.forse[o]) > 0.25) return false; } return true;
  }
  function scava(e, q, k, t, f, sp) {
    const L = lato(e, k), s = { ed: e.id, q: SCHEMI.indexOf(q), lato: k, t, f, sp }, x = (i) => t + (sp ? q.P - 1 - i : i), alto = f + q.F, rete = f === 1 && !q.tetto; segna(e, s); // rete: dal tetto di un furgone non si salta dentro, perché gli zombie non ci arrivano
    for (let i = 0; i < q.P; i++) for (let d = 0; d < q.D; d++) {
      const c = L.cella(x(i), d); for (let r = 0; r < q.F; r++) { const g = (f + r) * N2 + c; M.scavo[c] |= 1 << (f + r); if (r && crollato(q, r, i, d)) M.tolte.add(g); else if (f + r) pav[g] = ST.detriti + 1; }
      if (q.tetto && crollato(q, q.F, i, d)) { M.scavo[c] |= 1 << alto; M.tolte.add(alto * N2 + c); } else pav[alto * N2 + c] = ST.cemento + 1;
    }
    for (let r = 0; r < q.F; r++) {
      const g = f + r; for (let i = 0; i < q.W; i++) { const [A, u] = colonna(e, s, i), c = muroDi(q, r, i), b = A.davanti(u); scrivi(b, g, c === '#' ? B.MURO : c === 'r' ? B.PARAPETTO : rete ? B.RETE : B.VUOTO); M.coperti.add(chiave(b, g)); }
      for (const m of q.tramezzi[r]) for (let d = q.muro[q.F - 1 - r][m] === '#' ? 0 : 1; d < q.D; d++) if (!r || !(crollato(q, r, m, d) || crollato(q, r, m - 1, d))) scrivi(L.fianco(sp ? t + q.P - m : t + m, d), g, B.MURO);
    }
    if (q.mucchio) { // piano terra: ci si cammina dentro, sulle macerie
      q.mucchio.forEach((l, j) => l.forEach((h, i) => { const p = L.punto(sp ? t + q.W - i : t + i, j - 1), o = p[1] * (S + 1) + p[0]; hT[o] = Math.max(hT[o], h); if (j) M.quote.push([o, h]); })); for (let i = 0; i < q.W; i++) { const c = L.cella(t + i, -1); if (M.suolo[c] === ST.asfalto + 1) M.basso[c] = 1; M.suolo[c] = ST.macerie + 1; }
      const [a, b, da, db, ya, yb] = q.lastra, m = (a + b) / 2, c = L.punto(sp ? t + q.W - m : t + m, (da + db) / 2 - 0.15), lungo = (b - a) / 2, prof = (db - da) / 2; M.urti.push({ x: c[0], z: c[1], c: 1, s: 0, hx: k & 1 ? prof : lungo, hz: k & 1 ? lungo : prof, y0: ya, y1: yb, suono: 'asfalto', chiude: true });
    } else mucchio(e, s, L, t + (q.piega ? (sp ? 1.5 : q.P - 1.5) : q.P / 2), true);
    return s;
  }
  const chiusi = mischia(edifici.filter((e) => e && !e.aperto && e.n >= 2)), coda = mischia(Object.entries(QUANTI).flatMap(([n, k]) => Array(k).fill(n)));
  for (const nome of coda) {
    const q = SCHEMI[NUM[nome]], lista = chiusi.filter((e) => !e.squarci).map((e) => [e, (conta.get(zona(e)) || 0) + (q.mucchio && !e.negozi ? 1.5 : 0)]).sort((a, b) => a[1] - b[1]); let fatto = false;
    for (const [e] of lista) {
      const lati = [0, 1, 2, 3].map((k) => [k, vista(lato(e, k)) + rf(0, 4)]).sort((a, b) => b[1] - a[1]).slice(0, 2);
      for (const [k] of lati) for (let g = 0; g < 6 && !fatto; g++) { const L = lato(e, k).L, sp = pr(0.5) ? 1 : 0, t = q.piega ? (sp ? 0 : L - q.P) : ri(1, Math.max(1, L - 1 - q.W)), f = q.tetto ? e.n - q.F : q.mucchio ? 0 : 1 + Math.floor(R() ** 1.6 * Math.max(1, Math.min(6, e.n - q.F))); if ((f || q.mucchio) && entraChiuso(e, q, k, t, f, sp)) { scava(e, q, k, t, f, sp); fatto = true; } }
      if (fatto) break;
    }
  }
}
