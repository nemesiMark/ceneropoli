// Composizione delle facciate: decide quali moduli di assets/palazzi vanno su ogni palazzo. Funziona anche senza browser.
// Coordinate di un modulo: x verso destra per chi guarda da fuori, y in alto, z in fuori; origine in basso a sinistra sulla faccia esterna del muro, 0,15 m fuori dalla griglia.
// M.moduli: le copie (classe Copie). M.facce: gruppi di copie vicine (una facciata, un tetto, uno squarcio, le scale di un palazzo) con la sfera che li contiene (o = raggio in pianta, su = altezza massima).
// e.lisce: pezzi di parete senza moduli. e.occ: che cosa c'è su ogni mezzo metro di facciata. e.tetto: posti occupati sul tetto. e.colori: tinte di infissi, persiane, cornici.
// M.oltre: la prima fila di palazzi oltre il confine, dove non si arriva.
import { S, H, N2, LIV, B, caso } from './mappa.js';
import { SQUARCI, CUMULI } from './squarci.js';
import { lato, latoV, NORM, DEST } from './lati.js';
import { SCHEMI, muroDi, crollato, colonna } from './danni.js';
import { ST } from './strati.js';

// [nome, larghezza in metri]: 0 = pezzo che si ripete in fila, spigolo, oggetto del tetto, squarcio o cumulo di macerie. L'ordine è quello di assets/palazzi/palazzi.json
export const MODULI = [
  ['finA1', 2], ['finA2', 3], ['finA3', 4], ['finB1', 2], ['finB2', 3], ['finC1', 2], ['finC2', 3], ['finC3', 4], ['finD2', 3], ['finD3', 4], ['finE2', 3], ['finE3', 4], ['finE5', 6],
  ['balA2', 3], ['balA3', 4], ['balB1', 2], ['balB2', 3], ['vetrina3', 4], ['vetrina5', 6], ['portoneA', 3], ['portoneB', 3], ['servizio', 2], ['porta2', 3], ['box3', 4], ['capannone4', 5], ['ingresso2', 3], ['ingresso3', 4], ['vetrocemento', 3],
  ...['zoccolo', 'fasciaA', 'fasciaB', 'fasciaC', 'cornA', 'cornB', 'cornC', 'cornD', 'parapetto', 'ringTetto', 'angoloB', 'angoloC', 'lesena', 'pluviale', 'casotto', 'comignolo', 'aria', 'serbatoio', 'scala', 'scalaTetto', 'tagliomuro'].map((n) => [n, 0]),
  ...[...SQUARCI, ...CUMULI].map((q) => [q.nome, 0]),
];
export const TI = Object.fromEntries(MODULI.map(([n], i) => [n, i])), LARGO = Object.fromEntries(MODULI);
// pezzi di un modulo che si accendono uno per uno (bit nella copia). I pezzi «NO» del modello si vedono quando il bit è spento
export const P = {}; ['telaio', 'ante', 'vetri', 'schegge', 'giu', 'mezzo', 'storto', 'assi', 'stanza', 'tenda', 'grata', 'antaRotta', 'rotto', 'cose', 'edera', 'extra'].forEach((n, i) => { P[n] = 1 << i; });
export const BRUCIATA = 2048; // bit del seme: finestra da cui è uscito il fuoco
// materiali del livello più lontano: dipendono da che cosa mostra la copia. [parti che coprono, materiale che copre, materiale sotto]; 0 = assi, vetro o buio
export const PANNELLI = { 114: [P.giu, 106, 0], 115: [P.giu | P.mezzo | P.storto, 106, 0], 116: [P.giu | P.storto, 23, 0], 117: [P.giu | P.mezzo | P.storto, 23, 0], 118: [P.mezzo | P.storto, 106, 100], 119: [P.mezzo | P.storto, 106, 102] };
export const pannello = (s, parti) => { const q = PANNELLI[s]; return !q ? s : parti & q[0] ? q[1] : q[2] || (parti & P.assi ? 20 : parti & P.vetri ? 104 : 112); };

export const LARGHE = { A: [1, 2, 3], B: [1, 2], C: [1, 2, 3], D: [2, 3], E: [2, 3, 5] }; // finestre disponibili per ogni famiglia, in metri
// A = condominio con avvolgibili, B = palazzo d'epoca con persiane, C = mattoni a vista, D = officina, E = uffici con finestre a nastro
export function famiglia(e) { const [a, , c] = e.stile; return c === 'nastro' ? 'E' : c === 'alte' || e.q === 'IND' ? 'D' : a.startsWith('mattoni') ? 'C' : a.startsWith('intonaco') && c !== 'triple' && (e.q === 'CEN' || e.id % 3 === 0) ? 'B' : 'A'; }
const COLORI = {
  A: { infisso: [[0.30, 0.31, 0.32], [0.52, 0.50, 0.46], [0.20, 0.13, 0.09], [0.62, 0.61, 0.57]], stecche: [[0.42, 0.44, 0.40], [0.50, 0.47, 0.38], [0.22, 0.30, 0.24], [0.34, 0.25, 0.19], [0.55, 0.54, 0.50]], cornice: ['intonaco', 1.12, 1.08, 1] },
  B: { infisso: [[0.55, 0.53, 0.48], [0.30, 0.20, 0.13]], stecche: [[0.12, 0.20, 0.14], [0.24, 0.16, 0.11], [0.30, 0.33, 0.34], [0.16, 0.22, 0.28]], cornice: ['intonaco', 1.15, 1.10, 1.02] },
  C: { infisso: [[0.50, 0.48, 0.43], [0.16, 0.17, 0.17]], stecche: [[0.25, 0.22, 0.18]], cornice: ['cemento', 1.10, 1.06, 1] },
  D: { infisso: [[0.13, 0.16, 0.16], [0.28, 0.14, 0.09]], stecche: [[0.20, 0.22, 0.20], [0.16, 0.20, 0.25]], cornice: ['cemento', 1, 0.98, 0.94] },
  E: { infisso: [[0.10, 0.10, 0.11], [0.34, 0.35, 0.36]], stecche: [[0.45, 0.45, 0.43]], cornice: ['pannelli', 0.90, 0.95, 1] },
  insegna: [[0.35, 0.08, 0.06], [0.08, 0.16, 0.28], [0.10, 0.24, 0.14], [0.42, 0.34, 0.10], [0.12, 0.12, 0.13]], stoffa: [[0.42, 0.36, 0.27], [0.34, 0.12, 0.10], [0.16, 0.24, 0.18], [0.20, 0.24, 0.32]],
};
// campate dei palazzi chiusi: finestre (numero = larghezza del vano), balconi (b) e, al centro, le scale (v = vetrocemento)
const MOTIVI = {
  A: { singole: [['2', 'b2', '1'], ['1', '2', 'b2'], ['2', '2', '1']], doppie: [['b3', '2', '2'], ['2', 'b2', '2', '1'], ['2', '1', 'b3'], ['2', '2', '1']], triple: [['3', 'b3'], ['b3', '2', '3'], ['3', '2', 'b2'], ['3', '3', '2']] },
  B: { singole: [['1']], doppie: [['2'], ['2', '1', '1'], ['1', '2']] }, C: { singole: [['1'], ['1', '1', '2']], doppie: [['2'], ['2', '1']], triple: [['3'], ['3', '1'], ['3', '2']] },
  D: { triple: [['3'], ['3', '2']], alte: [['2']] }, E: { nastro: [['5']] },
};
const MUCCHI = Object.fromEntries(CUMULI.map((c) => [c.nome, c]));
const genere = (b) => (b === B.FINESTRA || b === B.ASSI ? 'f' : b === B.VETRINA ? 'v' : b === B.ARCO ? 'i' : b === B.PORTA ? 'p' : ''); // finestra, vetrina, ingresso, porta di servizio
const SPORGE = new Set(['balA2', 'balA3', 'balB1', 'balB2', 'portoneA', 'portoneB', 'ingresso2', 'ingresso3']), ATERRA = /^(portone|vetrina|servizio|box|capannone|ingresso|vetrocemento)/;
const CALMA = 0.03; // sotto questo valore la fuliggine non si vede

export const SOTTO = 8; // metri aggiunti alla quota nelle copie: così non è mai negativa (gli squarci dei palazzi più bassi partono da sotto terra)
export class Copie { // copie compatte, 5 interi l'una: lo shader di palazzi.js le legge così
  constructor(n) { this.n = 0; this.d = new Uint32Array(n * 5); }
  // x, y, z = origine nel mondo; k = lato (orientamento); sp = 1 allo specchio; fumo = fuliggine ai quattro angoli (basso sinistra, basso destra, alto destra, alto sinistra); vis = numero del palazzo visitabile; taglio = estremi tagliati a 45° (1 sinistra, 2 destra)
  metti(tipo, ed, parti, x, y, z, k, sp, sx, sy, seme, fumo, vis, taglio) {
    if ((this.n + 1) * 5 > this.d.length) { const v = new Uint32Array(this.d.length * 2); v.set(this.d); this.d = v; } const i = this.n * 5, d = this.d, q = (v) => Math.min(15, Math.round(v * 15));
    d[i] = Math.round((x + 256) * 512) | Math.ceil(sx * 512 - 0.01) << 19; d[i + 1] = Math.round((z + 256) * 512) | Math.ceil(sy * 512 - 0.01) << 19; d[i + 2] = Math.round((y + SOTTO) * 1024) | k << 17 | sp << 19 | seme << 20;
    d[i + 3] = tipo | ed << 7 | parti << 16; d[i + 4] = q(fumo[0]) | q(fumo[1]) << 4 | q(fumo[2]) << 8 | q(fumo[3]) << 12 | vis << 16 | taglio << 22; return this.n++;
  }
  leggi(j) { const d = this.d, i = j * 5, f = d[i + 4]; return { x: (d[i] & 0x7ffff) / 512 - 256, sx: (d[i] >>> 19) / 512, z: (d[i + 1] & 0x7ffff) / 512 - 256, sy: (d[i + 1] >>> 19) / 512, y: (d[i + 2] & 0x1ffff) / 1024 - SOTTO, k: d[i + 2] >>> 17 & 3, sp: d[i + 2] >>> 19 & 1, seme: d[i + 2] >>> 20, tipo: d[i + 3] & 127, ed: d[i + 3] >>> 7 & 511, parti: d[i + 3] >>> 16, fumo: [f & 15, f >>> 4 & 15, f >>> 8 & 15, f >>> 12 & 15].map((v) => v / 15), vis: f >>> 16 & 63, taglio: f >>> 22 & 3 }; }
}
// porta un punto del modulo nel mondo, come fa lo shader
export function nelMondo(c, x, y, z) { const [nx, nz] = NORM[c.k], [rx, rz] = DEST[c.k]; let a = x * c.sx * (c.sp ? -1 : 1); if (c.taglio & 1 && x < 0.02) a -= z; if (c.taglio & 2 && x > 2.98) a += z; return [c.x + rx * a + nx * z, c.y + y * c.sy, c.z + rz * a + nz * z]; }

// ------------------------------------------------ aperture dei palazzi visitabili: misure che esistono nei moduli e un metro di muro tra due aperture diverse
export function adatta(M, scrivi, leggi) {
  for (const e of M.vis) {
    const fam = LARGHE[famiglia(e)]; for (let k = 0; k < 4; k++) {
      const L = lato(e, k); for (let f = 0; f < e.n; f++) for (let t = 0; t < L.L;) {
        const g = genere(leggi(L.davanti(t), f)); if (!g || g === 'i' || g === 'p') { t++; continue; } let w = 1; while (t + w < L.L && genere(leggi(L.davanti(t + w), f)) === g) w++;
        const altra = (i) => i >= 0 && i < L.L && genere(leggi(L.davanti(i), f)), a = Math.max(1, t + (altra(t - 1) ? 1 : 0)), b = Math.min(L.L - 1, t + w - (altra(t + w) ? 1 : 0)), m = Math.max(0, ...(g === 'v' ? [3, 5] : fam).filter((o) => o <= b - a));
        const buco = (i) => i >= 0 && i < L.L && M.coperti.has(L.davanti(i)[0] * N2 * LIV + f * N2 + L.davanti(i)[1]), da = g === 'v' ? a + (b - a - m >> 1) : buco(t - 2) ? b - m : a, tipo = leggi(L.davanti(Math.min(da + 1, L.L - 1)), f);
        for (let i = t; i < t + w; i++) scrivi(L.davanti(i), f, i >= da && i < da + m ? (g === 'f' ? tipo : B.VETRINA) : B.MURO); t += w;
      }
    }
  }
}

// dispone le campate su un lato lungo L, simmetriche rispetto al centro: [{ m, t }]. g = muro minimo tra due moduli, bordo = muro minimo agli spigoli
function campate(L, motivo, centro, largo, g, bordo) {
  const m2 = (v) => Math.round(v * 2) / 2; let sin = [], tot = centro ? largo(centro) : 0, n = centro ? 1 : 0; const sta = (w, q) => tot + w + Math.max(0, n + q - 1) * g + 2 * bordo <= L;
  for (let i = 0; i < 40; i++) { const m = motivo[i % motivo.length]; if (!sta(largo(m) * 2, 2)) break; sin.unshift(m); tot += largo(m) * 2; n += 2; }
  if (!centro) { const m = [...new Set(motivo)].sort((a, b) => largo(b) - largo(a)).find((q) => sta(largo(q), 1)); if (m) { centro = m; tot += largo(m); n++; } }
  const s = Math.min(Math.max(g, (L - tot) / (n + 1)), 3), out = []; let t = Math.max(bordo, (L - tot - s * (n - 1)) / 2); for (const m of sin) { const w = largo(m), a = m2(t); out.push({ m, t: a }, { m, t: L - a - w }); t += w + s; } if (centro) out.push({ m: centro, t: (L - largo(centro)) / 2, centro: true }); return out.sort((a, b) => a.t - b.t);
}

export function componi(M) {
  const { edifici, mx, mz, coperti, edDi } = M, TOT = N2 * LIV, C = new Copie(65536), ZERO = [0, 0, 0, 0]; M.moduli = C; M.facce = []; M.vetrine = []; M.problemi = [];
  const Z = (v) => Math.max(0, Math.min(5, Math.floor(v / 160))), zona = (e) => Z(e.x0 + e.x1) + 6 * Z(e.z0 + e.z1), visto = (L, d = 16) => { if (L.e.oltre) return L.k === L.e.fronte ? 16 : 0; let n = 0; for (let t = 1; t < L.L; t += 2) for (let i = 1; i <= d && !edDi[L.cella(t, -i)]; i++) n++; return n / Math.ceil((L.L - 1) / 2); }; // metri liberi davanti
  M.oltre = oltre(M); for (const e of [...edifici.filter(Boolean), ...M.oltre].sort((a, b) => zona(a) - zona(b) || a.id - b.id)) palazzo(e);
  M.occupa = (e, k, a, b, f) => { const o = e.occ[k]; let q = 0; for (let i = Math.max(0, Math.floor(a * 2 + 0.01)); i < Math.min(o.c, Math.ceil(b * 2 - 0.01)); i++) q |= 1 << o.g[f * o.c + i]; return q; }; // bit: 0 muro liscio, 1 modulo, 2 squarcio, 3 modulo che sporge, 4 niente
  M.muroLibero = (e, k, a, b, f) => a >= 0 && b <= e.occ[k].c / 2 && f >= 0 && f < e.n && M.occupa(e, k, a, b, f) === 1; // solo muro liscio tra a e b metri sul lato k (js/lati.js)

  function palazzo(e) {
    const R = caso(e.id * 8513 + 77), rf = (a, b) => a + R() * (b - a), ri = (a, b) => Math.floor(rf(a, b + 1)), pr = (p) => R() < p, sc = (l) => l[Math.floor(R() * l.length)], fam = e.fam = famiglia(e), q = COLORI[fam], rov = e.rovina, vis = e.aperto ? M.vis.indexOf(e) + 1 : 0, stile = e.stile[2];
    e.colori = { infisso: sc(q.infisso), stecche: sc(q.stecche), cornice: [ST[q.cornice[0]], ...q.cornice.slice(1)], insegna: sc(COLORI.insegna), stoffa: sc(COLORI.stoffa) }; e.lisce = []; e.tetto = []; e.crateri = [];
    const LE = [0, 1, 2, 3].map((k) => lato(e, k)); e.occ = LE.map((L) => ({ c: L.L * 2, g: new Uint8Array(L.L * 2 * e.n) }));
    const metti = (nome, x, y, z, k, parti = 0, o = {}) => C.metti(TI[nome], e.id, parti, x, y, z, k, o.sp || 0, o.sx || 1, 1, o.seme ?? ri(0, 2047), o.fumo || ZERO, vis, o.taglio || 0);
    const gruppo = (k, da, x0, y0, z0, x1, y1, z1, interno = 0) => { if (C.n > da) M.facce.push({ e: e.id, k, da, a: C.n, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 1.2, o: Math.hypot(x1 - x0, z1 - z0) / 2 + 1.2, su: y1 + 1.2, interno, zona: zona(e) }); };
    // fuliggine: la stessa formula scritta nei modelli degli squarci (strumenti/squarci.py)
    const buchi = [[], [], [], []]; for (const s of e.squarci || []) { const Q = SCHEMI[s.q]; for (let r = 0; r < Q.F; r++) for (let i = 0; i < Q.W; i++) { const c = muroDi(Q, r, i); if (c === '#') continue; const [A, u] = colonna(e, s, i); buchi[A.k].push([u, u + 1, (s.f + r) * H + (c === 'r' ? 0.95 : 0), (s.f + r + 1) * H + (Q.tetto && r === Q.F - 1 ? 9 : 0)]); } }
    const fuliggine = (k, t, y) => { let m = 9; for (const [a, b, c, d] of buchi[k]) { const dx = Math.max(a - t, 0, t - b), dy = y > d ? (y - d) * 0.45 : y < c ? (c - y) * 1.3 : 0, h = Math.hypot(dx, dy); if (h < m) m = h; } return 0.9 * Math.exp(-m / 1.2); };
    // scelte che valgono per tutto il palazzo
    for (const s of e.squarci || []) { const Q = SCHEMI[s.q]; if (!Q.tetto) continue; const A = LE[s.lato].punto(s.t - 1, 0), Z = LE[s.lato].punto(s.t + Q.P + 1, Q.D + 1); e.crateri.push([Math.min(A[0], Z[0]), Math.min(A[1], Z[1]), Math.max(A[0], Z[0]), Math.max(A[1], Z[1])]); } // dove il tetto è caduto, con un metro di margine
    const corpi = e.parti || [[e.x0, e.z0, e.x1, e.z1, e.n]], fronte = latoV(e, true), negozi = e.negozi, motivo = sc((MOTIVI[fam][stile] || Object.values(MOTIVI[fam])[0])), balconi = pr(0.75), ringhiere = pr(0.6), frangisole = pr(0.35), orli = pr(0.45), orlo = ['ringTetto', 'parapetto'][pr(fam === 'A' || fam === 'E' ? 0.55 : 0.92) ? 1 : 0], angolo = fam === 'B' ? 'angoloB' : fam === 'C' ? 'angoloC' : '', centroA = fam === 'A' ? sc(['v', 'v', '1', '']) : '';
    const nomeDi = (m) => (m === 'v' ? 'vetrocemento' : m[0] === 'b' ? 'balA' + m[1] : 'fin' + fam + m), largo = (m) => LARGO[nomeDi(m)];

    // che cosa resta di una finestra: v = quanto è vicina a uno squarcio, da 0 a 1
    function stato(nome, f, v) {
      let p = e.aperto ? 0 : P.stanza, seme = ri(0, 2047); const bal = nome.startsWith('bal'), tipo = nome.slice(0, 3), t = R(), scuri = fam === 'A' || fam === 'B';
      if (bal) { if (fam === 'A' && !ringhiere) p |= P.extra; else if (!pr(0.05 + 0.08 * rov)) p |= P.grata; if (pr(0.05 + 0.1 * rov + 0.4 * v)) p |= P.rotto; else if (pr(0.22)) p |= P.cose; } else if (pr(0.05 + 0.13 * rov + 0.4 * v)) p |= P.rotto;
      if (v > 0.3 || pr(0.012 + 0.045 * rov)) { if (v <= 0.3) seme |= BRUCIATA; if (pr(0.5)) p |= P.telaio; if (pr(0.3)) p |= P.antaRotta; else if (pr(0.4)) p |= P.schegge; if (scuri && pr(0.3)) p |= P.storto; return [p, seme]; } // onda d'urto o incendio: vetri via, infissi divelti
      if (f === 0 && tipo === 'fin' && !e.aperto && fam !== 'D' && pr(0.55)) p |= P.grata; if (e.aperto) { if (fam === 'B' && pr(0.55)) p |= P.mezzo; else if (scuri && pr(0.1 + 0.1 * rov)) p |= P.storto; if (pr(0.9)) p |= P.telaio; if (pr(0.72)) p |= P.schegge; if (pr(0.5)) p |= P.ante; else if (pr(0.3)) p |= P.antaRotta; return [p, seme]; } // da dentro si deve vedere fuori
      const chiusa = scuri && t < 0.27; if (scuri) p |= t < 0.27 ? P.giu : t < (fam === 'A' ? 0.5 : 0.68) ? P.mezzo : t < (fam === 'A' ? 0.6 : 0.8) + 0.08 * rov ? P.storto : 0; else if (fam === 'E' && t < 0.3) p |= P.mezzo; if (fam === 'E' && frangisole) p |= P.extra;
      if (!chiusa && pr(f === 0 ? 0.3 : 0.05 + 0.07 * rov)) return [p | P.assi | (pr(0.8) ? P.telaio : 0), seme]; if (pr(0.95 - 0.15 * rov)) p |= P.telaio; if (pr(0.78 - 0.2 * rov)) p |= P.ante; else if (pr(0.3)) p |= P.antaRotta;
      const g = R(), sano = 0.5 - 0.35 * rov; if (g < sano) p |= P.vetri; else { if (fam !== 'A' && fam !== 'E' && g < sano + 0.3) p |= P.extra; if (g < 0.86) p |= P.schegge; } if (!chiusa && fam !== 'D' && pr(0.24)) p |= P.tenda; return [p, seme];
    }
    const serranda = () => { const t = R(); return t < 0.34 ? P.giu : t < 0.56 ? P.mezzo : t < 0.74 ? P.storto : 0; };
    function porta(nome) { // vetrine, portoni, box
      const st = e.aperto ? 0 : P.stanza; let p = st; if (nome.startsWith('box') || nome.startsWith('capannone')) return p | (serranda() || (pr(0.6) ? P.giu : 0));
      if (nome.startsWith('ingresso')) return P.telaio | (pr(0.8) ? P.schegge : 0) | (pr(0.3) ? P.rotto : 0); if (nome.startsWith('vetrina')) { const s = e.aperto ? 0 : serranda(); p |= s; if (pr(0.9)) p |= P.telaio; if (s !== P.giu) { if (!e.aperto && pr(0.22)) p |= P.assi; else p |= !e.aperto && pr(0.15) ? P.vetri : pr(0.8) ? P.schegge : 0; } return p; }
      if (e.aperto) return p | P.telaio; if (pr(0.95)) p |= P.telaio; const a = R(); if (a < 0.6) p |= P.ante | (pr(0.3) ? P.vetri : P.schegge); else if (a < 0.85) p |= P.antaRotta; if (pr(0.28)) p |= P.assi; if (nome === 'portoneA' && pr(0.25)) p |= P.rotto; return p;
    }

    // ---------------------------------------- le facciate, corpo per corpo
    const vicino = (p, k) => corpi.find((c) => c !== p && (k === 0 ? c[1] === p[3] && c[0] === p[0] : k === 1 ? c[0] === p[2] && c[1] === p[1] : k === 2 ? c[3] === p[1] && c[0] === p[0] : c[2] === p[0] && c[1] === p[1])), base = (p, k) => vicino(p, k)?.[4] || 0, esposto = (p, k, f) => f >= base(p, k) && f < p[4];
    for (const p of corpi) {
      const n = p[4], ret = { x0: p[0], z0: p[1], x1: p[2], z1: p[3] }; for (let k = 0; k < 4; k++) facciata(p, ret, k, n); if (!e.aperto) tetto(p, ret, n);
    }
    function facciata(p, ret, k, n) {
      const L = lato(ret, k), f0 = base(p, k); if (f0 >= n || (e.oltre && k === (e.fronte + 2) % 4)) return; L.e = e; const da = C.n, col = L.L * 2, g = new Uint8Array(col * n), esterno = !vicino(p, k), off = esterno ? Math.round(LE[k].metri(...L.punto(0))) : 0, sx = (k + 3) % 4, dx = (k + 1) % 4, [nx, nz] = NORM[k], spazio = visto(L), cieca = !e.aperto && spazio < 4.2 && esterno, davanti = esterno && k === fronte;
      const bordo = (t, f) => { const [a, i] = L.davanti(t); return (a ? mx : mz)[f * N2 + i]; }, coperta = (t, f) => { const [a, i] = L.davanti(t); return coperti.has(a * TOT + f * N2 + i); }, fumo = (t, y) => (esterno && buchi[k].length ? fuliggine(k, t + off, y) : 0);
      if (esterno && e.squarci) for (let f = f0; f < n; f++) for (let t = 0; t < L.L; t++) if (coperta(t, f)) g[f * col + t * 2] = g[f * col + t * 2 + 1] = 2;
      const libera = (t, w, f) => { const a = Math.round(t * 2), b = a + w * 2; if (a < 0 || b > col || f < f0 || f >= n) return false; for (let i = a; i < b; i++) if (g[f * col + i]) return false; return true; };
      const posto = (nome, t, y, parti, o = {}) => { const [x, z] = L.punto(t, -0.15); return metti(nome, x, y, z, k, parti, o); };
      const fumi = (t, w, y, h = H) => (esterno && buchi[k].length ? [fumo(t, y), fumo(t + w, y), fumo(t + w, y + h), fumo(t, y + h)] : ZERO);
      function posa(nome, t, f, extra = 0) { // un modulo largo, un piano di altezza
        const w = LARGO[nome]; if (!libera(t, w, f)) return false; const a = Math.round(t * 2), y = f * H, s = SPORGE.has(nome) ? 3 : 1; for (let i = a; i < a + w * 2; i++) g[f * col + i] = s; const fu = fumi(t, w, y), v = Math.max(...fu), fin = nome.startsWith('fin') || nome.startsWith('bal');
        const [pa, seme] = fin ? stato(nome, f, v) : nome === 'vetrocemento' ? [0, ri(0, 2047)] : [porta(nome), ri(0, 2047)], sp = pr(0.5) && nome !== 'vetrocemento' ? 1 : 0; const j = posto(nome, sp ? t + w : t, y, pa | extra, { sp, seme, fumo: sp ? [fu[1], fu[0], fu[3], fu[2]] : fu });
        if (nome.startsWith('vetrina')) { const [x, z] = L.punto(t + w / 2); M.vetrine.push({ j, e: e.id, x, z, w, sp }); } return true;
      }
      const ripiega = (m, t, f) => { // la campata non ci sta (squarcio, portone): una finestra più stretta nel posto che resta
        const w = largo(m), c = LARGHE[fam].map((o) => 'fin' + fam + o).sort((a, b) => LARGO[b] - LARGO[a]); for (const nome of c) if (LARGO[nome] < w || m[0] === 'b' || m === 'v') for (let i = 0; i <= w - LARGO[nome] + 0.01; i += 0.5) if (libera(t + i, LARGO[nome], f)) return posa(nome, t + i, f); return false;
      };

      if (e.aperto) { // le aperture sono già nella mappa
        for (let f = 0; f < n; f++) for (let t = 0; t < L.L;) {
          const b = bordo(t, f), q = coperta(t, f) ? '' : genere(b); if (!q) { t++; continue; } let w = 1, assi = b === B.ASSI ? 1 : 0; while (t + w < L.L && !coperta(t + w, f) && genere(bordo(t + w, f)) === q) assi += bordo(t + w++, f) === B.ASSI ? 1 : 0;
          const nome = q === 'f' ? 'fin' + fam + w : q === 'v' ? 'vetrina' + w : q === 'i' ? 'ingresso' + w : 'servizio'; if (TI[nome] === undefined || !posa(nome, t - 0.5, f, assi ? P.assi : 0)) M.problemi.push([e.id, k, f, t, nome]); t += w;
        }
      } else {
        const bm = angolo || fam === 'A' ? 0.5 : 0.25, balc = balconi && spazio >= 5 && fam === 'A', mot = (cieca ? ['1', '2'].filter((m) => LARGHE[fam].includes(+m)).slice(0, 1) : motivo).map((m) => (m[0] === 'b' && !balc ? (LARGHE.A.includes(+m[1]) ? m[1] : '2') : m)); let col1 = [];
        if (fam === 'E') { let m = null; for (const c of ['', '5', '3', '2']) for (const l of [['5'], ['3']]) { const r = campate(L.L, l, c, largo, 0, 0), tot = r.reduce((a, o) => a + largo(o.m), 0); if (!m || tot > m[0] + 0.1) m = [tot, r]; } const s = (L.L - m[0]) / 2; let t = Math.round(s * 2) / 2; col1 = m[1].map((o) => { const a = t; t += largo(o.m); return { m: o.m, t: a }; }); if (cieca) col1 = col1.filter(() => pr(0.3)); }
        else col1 = campate(L.L, mot, !cieca && esterno && k === (fronte + 2) % 4 || (!cieca && !esterno) ? centroA : '', largo, fam === 'D' ? 0.5 : fam === 'B' ? 0.5 : 0, bm); if (cieca && fam !== 'E') col1 = pr(0.35) ? [] : col1.filter((o, i) => i % 3 === 1 || pr(0.2));
        const terra = f0 === 0; if (terra) pianoTerra(); for (let f = f0 + (terra ? 1 : 0); f < n; f++) col1.forEach((c) => { let m = c.m; if (fam === 'B' && !cieca && spazio >= 4.5 && (f > 1 || !negozi || !davanti) && ((f === 1 && (c.centro || col1.indexOf(c) % 2 === 0)) || (f === 2 && c.centro)) && balconi) { if (posa('balB' + m, c.t, f)) return; } if (!posa(nomeDi(m), c.t, f)) ripiega(m, c.t, f); });
        if (fam === 'D') for (let i = 1; i < col1.length; i++) { const a = col1[i - 1].t + largo(col1[i - 1].m), b = col1[i].t; if (b - a < 0.45) continue; const t = (a + b) / 2 - 0.25; for (let f = f0; f < n; f++) if (libera(Math.floor(t * 2) / 2, 0.5, f) && libera(Math.ceil(t * 2) / 2, 0.5, f)) posto('lesena', t, f * H, 0, { fumo: fumi(t, 0.5, f * H) }); }

        function pianoTerra() {
          const mezzo = (nome) => Math.round((L.L - LARGO[nome])) / 2, portone = fam === 'B' ? 'portoneB' : 'portoneA', finestre = () => col1.forEach((c) => { if (c.m === 'v') { posa('vetrocemento', c.t, 0); return; } const m = c.m.replace('b', ''); if (!posa(nomeDi(m), c.t, 0)) ripiega(m, c.t, 0); });
          if (cieca) { if (pr(0.4)) posa('servizio', ri(1, L.L - 3), 0); finestre(); return; }
          if (negozi && (davanti || (esterno && spazio > 12 && pr(0.4)))) { // negozi in fila; i posti seguono le insegne di arredi.js
            const avanti = !davanti || LE[k].metri(...M.fn.pun(e, 1, e.P)) < 1.5, posti = Math.floor(L.L / 6), scala = davanti && posti > 1 ? Math.floor(posti / 2) : -1; for (let i = 0; i < posti; i++) { const t = avanti ? i * 6 : L.L - 6 - i * 6; if (i === scala) { posa(portone, t + 1.5, 0); continue; } if (!posa('vetrina5', t, 0) && !posa('vetrina3', t, 0) && !posa('vetrina3', t + 2, 0)) posa('servizio', t + 2, 0); }
            const r = L.L - posti * 6, t = avanti ? posti * 6 : 0; if (r >= 4) posa('vetrina3', t + (r - 4 >> 1), 0); else if (r >= 2) posa('servizio', t + (r - 2 >> 1), 0); return;
          }
          if (fam === 'D') { const c = Math.max(1, Math.floor(L.L / 11)); if (davanti || pr(0.4)) for (let i = 0; i < c; i++) posa('capannone4', Math.round(L.L / c * (i + 0.5) - 2.5), 0); if (pr(0.6)) posa('servizio', pr(0.5) ? 1 : L.L - 3, 0); finestre(); return; }
          if (davanti) { posa(portone, mezzo(portone), 0); if (fam === 'E') for (const t of [mezzo(portone) - 6, mezzo(portone) + 3]) posa('vetrina5', t, 0); } else if (spazio >= 6 && pr(fam === 'B' ? 0.2 : 0.5)) { const q = ri(1, 3), t = ri(1, Math.max(1, L.L - 1 - q * 4)); for (let i = 0; i < q; i++) posa('box3', t + i * 4, 0); } else if (pr(0.35)) posa('servizio', ri(1, L.L - 3), 0); finestre();
        }
      }

      // ---------------------------------------- pezzi in fila: zoccolo, marcapiani, cornicione, parapetto, spigoli, pluviali
      const spigolo = (kk, f) => esposto(p, kk, f), alto = (f) => [spigolo(sx, f), spigolo(dx, f)];
      function fila(nome, y, f, libero, o = {}) { // libero(i) = il mezzo metro i si può coprire; f = piano che dice se lo spigolo è in vista
        const [a1, b1] = alto(f); for (let i = 0; i < col; i++) { if (!libero(i)) continue; let j = i + 1; while (j < col && libero(j)) j++; const s = i === 0 && a1, d = j === col && b1, a = i / 2 - (s ? 0.15 : 0), b = j / 2 + (d ? 0.15 : 0), m = Math.max(1, Math.round((b - a) / 3)), w = (b - a) / m; if (b - a > 0.3) for (let q = 0; q < m; q++) { const t = a + q * w; posto(nome, t, y, o.parti ? o.parti() : 0, { sx: w / 3, taglio: (s && q === 0 ? 1 : 0) | (d && q === m - 1 ? 2 : 0), fumo: fumi(t, w, y, 0.4) }); } i = j; }
      }
      const cella = (f, i) => g[f * col + i], negozio = e.negozi && f0 === 0; if (f0 === 0 && (fam !== 'E' || pr(0.5))) { const chiuso = new Uint8Array(col); for (const v of aTerra()) for (let i = v[0]; i < v[1]; i++) chiuso[i] = 1; fila('zoccolo', 0, 0, (i) => !chiuso[i] && cella(0, i) !== 2); }
      function* aTerra() { for (let j = da; j < C.n; j++) { const c = C.leggi(j), nome = MODULI[c.tipo][0]; if (c.y > 0.1 || !ATERRA.test(nome)) continue; const t = Math.round(L.metri(c.x, c.z) * 2) - (c.sp ? LARGO[nome] * 2 : 0); yield [t, t + LARGO[nome] * 2]; } }
      const marca = { A: ['fasciaA', 'fasciaA'], B: ['fasciaB', 'fasciaA'], C: ['fasciaC', 'fasciaC'] }[fam], sotto = (f, i) => { const a = cella(f - 1, i), b = cella(f, i); return a !== 2 && b !== 2 && b !== 3 && !(f === 1 && a === 3); };
      const vetro = new Uint8Array(col); for (let j = da; j < C.n; j++) if ((C.d[j * 5 + 3] & 127) === TI.vetrocemento) { const c = C.leggi(j), t = Math.round(L.metri(c.x, c.z) * 2); vetro.fill(1, t, t + 6); }
      if (marca) for (let f = Math.max(1, f0 + 1); f < n; f++) if (f === 1 || orli) fila(marca[f === 1 ? 0 : 1], f * H + (f === 1 && negozio ? 0.2 : 0), f, (i) => sotto(f, i) && !vetro[i]);
      const passa = new Uint8Array(col); if (e.aperto) for (const [xa, za, xb, zb, f] of M.passerelle) if (f === n) { const q = [L.metri(xa, za), L.metri(xb, zb)].sort((a, b) => a - b), c = L.punto(0), m = Math.abs((nx ? xa : za) - (nx ? c[0] : c[1])) < 0.1 || Math.abs((nx ? xb : zb) - (nx ? c[0] : c[1])) < 0.1; if (m && q[1] > 0 && q[0] < L.L && q[1] - q[0] < 3) passa.fill(1, Math.max(0, Math.floor(q[0] * 2 - 0.6)), Math.ceil(q[1] * 2 + 0.6)); }
      const cimaRotta = new Uint8Array(col); for (const s of e.squarci || []) { const Q = SCHEMI[s.q]; if (!Q.tetto || !esterno || s.f + Q.F !== n) continue; for (let i = 0; i < Q.W; i++) { const [A, u] = colonna(e, s, i); if (A.k === k) cimaRotta.fill(1, Math.max(0, (u - off) * 2 - 1), Math.max(0, (u - off) * 2 + 3)); } }
      const cimaLibera = (i) => !passa[i] && !cimaRotta[i]; fila({ A: 'cornA', B: 'cornB', C: 'cornC', D: 'cornD', E: 'cornD' }[fam], n * H, n - 1, cimaLibera); if (e.aperto) fila('parapetto', n * H, n - 1, (i) => bordo(i >> 1, n) === B.PARAPETTO, { parti: () => (pr(0.06) ? P.rotto : 0) }); else fila(orlo, n * H, n - 1, cimaLibera, { parti: () => (pr(0.05 + 0.1 * rov) ? P.rotto : 0) });
      for (let f = f0; f < n; f++) if (angolo && spigolo(dx, f) && !(cella(f, col - 1) === 2 || (e.squarci && esterno && coperti.has(lato(ret, dx).davanti(0)[0] * TOT + f * N2 + lato(ret, dx).davanti(0)[1])))) { const [x, z] = L.punto(L.L + 0.15, -0.15); metti(angolo, x, f * H, z, k, 0, { fumo: [0, fumo(L.L, f * H), fumo(L.L, (f + 1) * H), 0] }); }
      if (fam !== 'E' && !cieca && pr(0.75)) { let m = -1; for (const i of [1, col - 2, 2, col - 3, 3, col - 4, 4, col - 5, 5, col - 6]) { let ok = m < 0; for (let f = f0; f < n && ok; f++) if (cella(f, i)) ok = false; if (ok) m = i; } if (m >= 0) for (let f = f0; f < n; f++) posto('pluviale', m / 2 + 0.2, f * H, pr(0.12) ? P.rotto : 0); }

      // ---------------------------------------- muro liscio: rettangoli attorno ai moduli, a quadretti dove c'è fuliggine
      const m = new Uint8Array(col * n); for (let f = f0; f < n; f++) for (let i = 0; i < col; i++) if (!cella(f, i)) { const [a, b] = alto(f); let s = 0; if (buchi[k].length && esterno) for (const [y, u] of [[0, 0], [1, 0], [0, 0.5], [1, 0.5]]) s = Math.max(s, fumo(i / 2 + u, (f + y) * H)); m[f * col + i] = 1 + (a ? 1 : 0) + (b ? 2 : 0) + (s > CALMA ? 4 : 0); }
      for (let f = f0; f < n; f++) for (let i = 0; i < col; i++) {
        const c = m[f * col + i]; if (!c) continue; let w = 1, h = 1; while (i + w < col && m[f * col + i + w] === c) w++; for (; f + h < n; h++) { let ok = true; for (let q = 0; q < w; q++) if (m[(f + h) * col + i + q] !== c) { ok = false; break; } if (!ok) break; } for (let r = 0; r < h; r++) m.fill(0, (f + r) * col + i, (f + r) * col + i + w);
        const s = c - 1, orl = 0.004, a = i / 2 - (i === 0 && s & 1 ? 0.15 : i ? orl : 0), b = (i + w) / 2 + (i + w === col && s & 2 ? 0.15 : i + w < col ? orl : 0), y0 = f * H - (f === 0 ? 0.2 : orl), y1 = (f + h) * H + (f + h < n ? orl : 0), qx = s & 4 ? Math.ceil((b - a) / 1.05) : 1, qy = s & 4 ? Math.ceil((y1 - y0) / 1.15) : 1;
        for (let r = 0; r < qy; r++) for (let q = 0; q < qx; q++) { const ta = a + (b - a) * q / qx, tb = a + (b - a) * (q + 1) / qx, ya = y0 + (y1 - y0) * r / qy, yb = y0 + (y1 - y0) * (r + 1) / qy, A = L.punto(ta, -0.15), Z = L.punto(tb, -0.15); e.lisce.push([k, A[0], A[1], Z[0], Z[1], ya, yb, ...(s & 4 ? [fumo(ta, ya), fumo(tb, ya), fumo(tb, yb), fumo(ta, yb)] : ZERO)]); }
      }
      // dove un modulo arriva fino allo spigolo restano 15 cm scoperti: li chiude una striscia di muro
      for (const [i, q, a, b] of [[0, 0, -0.15, 0.004], [col - 1, 1, L.L - 0.004, L.L + 0.15]]) for (let f = f0; f < n; f++) { if (!cella(f, i) || cella(f, i) === 2 || !alto(f)[q]) continue; const A = L.punto(a, -0.15), Z = L.punto(b, -0.15), y0 = f * H - (f ? 0.004 : 0.2), y1 = (f + 1) * H + (f + 1 < n ? 0.004 : 0); e.lisce.push([k, A[0], A[1], Z[0], Z[1], y0, y1, ...fumi(a, b - a, y0, y1 - y0)]); }
      // lo squarcio d'angolo è spostato di 15 cm in fuori per combaciare con lo spigolo: accanto serve la stessa striscia, sui due lati
      if (esterno) for (const s of e.squarci || []) {
        const Q = SCHEMI[s.q]; if (!Q.piega) continue; const a = (s.lato === k ? (s.sp ? s.t + Q.P - 0.15 : s.t) : (s.lato + (s.sp ? 3 : 1)) % 4 === k ? (s.sp ? L.L - Q.W + Q.piega : Q.W - Q.piega - 0.15) : -99) - 0.004; if (a < -9) continue;
        for (let f = Math.max(s.f, 0); f < Math.min(s.f + Q.F, n); f++) { const A = L.punto(a, -0.15), Z = L.punto(a + 0.158, -0.15), y0 = f * H - (f ? 0.004 : 0.2), y1 = (f + 1) * H + (f + 1 < n ? 0.004 : 0); e.lisce.push([k, A[0], A[1], Z[0], Z[1], y0, y1, ...fumi(a, 0.158, y0, y1 - y0)]); }
      }
      if (esterno) { const o = e.occ[k]; for (let f = 0; f < n; f++) for (let i = 0; i < col; i++) o.g[f * o.c + off * 2 + i] = f < f0 ? 4 : g[f * col + i]; for (let f = n; f < e.n; f++) for (let i = 0; i < col; i++) o.g[f * o.c + off * 2 + i] = 4; }
      const A = L.punto(0), Z = L.punto(L.L); gruppo(k, da, Math.min(A[0], Z[0]), f0 * H, Math.min(A[1], Z[1]), Math.max(A[0], Z[0]), n * H + 1, Math.max(A[1], Z[1]));
    }

    // ---------------------------------------- tetti dei palazzi chiusi
    function tetto(p, ret, n) {
      const da = C.n, y = n * H, w = ret.x1 - ret.x0, d = ret.z1 - ret.z0, rotto = (a) => e.crateri.some((c) => a[0] < c[2] && a[2] > c[0] && a[1] < c[3] && a[3] > c[1]);
      const prova = (nome, bx, parti = 0) => { // bx = ingombro nel modulo [x0, z0, x1, z1]
        for (let i = 0; i < 14; i++) { const k = ri(0, 3), [nx, nz] = NORM[k], [rx, rz] = DEST[k], x = rf(ret.x0 + 1.6, ret.x1 - 1.6), z = rf(ret.z0 + 1.6, ret.z1 - 1.6), v = [[bx[0], bx[1]], [bx[2], bx[3]]].map(([a, b]) => [x + rx * a + nx * b, z + rz * a + nz * b]), a = [Math.min(v[0][0], v[1][0]), Math.min(v[0][1], v[1][1]), Math.max(v[0][0], v[1][0]), Math.max(v[0][1], v[1][1])]; if (a[0] < ret.x0 + 1.5 || a[1] < ret.z0 + 1.5 || a[2] > ret.x1 - 1.5 || a[3] > ret.z1 - 1.5 || rotto(a) || e.tetto.some((t) => a[0] < t[2] + 0.5 && a[2] > t[0] - 0.5 && a[1] < t[3] + 0.5 && a[3] > t[1] - 0.5)) continue; metti(nome, x, y, z, k, parti); e.tetto.push([...a, y]); return true; } return false;
      };
      if (w > 8 && d > 8 && (n === e.n || e.n < 12)) prova('casotto', [-0.2, -4.2, 4.2, 0.95], pr(0.6) ? P.ante : P.antaRotta); if (fam !== 'E' && fam !== 'D') for (let i = ri(1, 3); i > 0; i--) prova('comignolo', [-0.1, -0.65, 1.2, 0.1]); if (fam === 'E' || pr(0.3)) for (let i = ri(1, w > 14 ? 3 : 2); i > 0; i--) prova('aria', [0, -1.1, 4.2, 0.05]); if (w > 9 && d > 9 && pr(e.n > 11 ? 0.5 : 0.25)) prova('serbatoio', [0.1, -2.5, 2.5, -0.1]);
      gruppo(-1, da, ret.x0, y, ret.z0, ret.x1, y + 4.2, ret.z1);
    }

    // ---------------------------------------- squarci, uno per gruppo
    for (const s of e.squarci || []) {
      const Q = SCHEMI[s.q], L = LE[s.lato], da = C.n, giu = Q.piega ? 0.15 : 0, [x, z] = L.punto(s.sp ? s.t + Q.P - giu : s.t + giu, -0.15), A = L.punto(s.t, 1), Z = L.punto(s.t + Q.P, -1), al = s.f * H;
      metti(Q.nome, x, al, z, s.lato, (pr(0.75) ? P.cose : 0) | (pr(0.8) ? P.antaRotta : 0) | (vis ? 0 : P.stanza | P.extra), { sp: s.sp }); gruppo(-1, da, Math.min(A[0], Z[0]) - (Q.piega ? 6 : 1), al - 1, Math.min(A[1], Z[1]) - (Q.piega ? 6 : 1), Math.max(A[0], Z[0]) + (Q.piega ? 6 : 1), al + Q.F * H + 1, Math.max(A[1], Z[1]) + (Q.piega ? 6 : 1));
    }
    for (const c of M.cumuli) if (c.ed === e.id) { const da = C.n, m = MUCCHI[c.nome]; C.metti(TI[c.nome], e.id, 0, c.x, 0, c.z, c.k, c.sp, 1, c.sy, (c.x * 37 + c.z * 101) & 2047, ZERO, 0, 0); const p = nelMondo(C.leggi(da), 0, 0, -m.dietro), q = nelMondo(C.leggi(da), m.largo, 2, m.quote.length - 1 - m.dietro); gruppo(-1, da, Math.min(p[0], q[0]), -0.2, Math.min(p[2], q[2]), Math.max(p[0], q[0]), 2, Math.max(p[2], q[2])); }

    // ---------------------------------------- dentro i palazzi visitabili: scale e tramezzi spezzati
    if (e.aperto) {
      const da = C.n, { pun } = M.fn, k = latoV(e, true), [rx, rz] = DEST[k], A = 6; // il fondo delle scale (v = 0) è a z = 0 del modello; z cresce verso la facciata principale
      for (const s of e.scale) { const o = pun(e, s, 0), u = pun(e, s + 1, 0), sp = (u[0] - o[0]) * rx + (u[1] - o[1]) * rz > 0 ? 0 : 1; for (let f = 0; f < e.n; f++) metti('scala', o[0], f * H, o[1], k, (pr(0.8 - 0.3 * rov) ? P.grata : P.storto) | (pr(0.35 * rov + 0.1) ? P.rotto : 0) | (pr(0.6) ? P.cose : 0), { sp }); metti('scalaTetto', o[0], e.n * H, o[1], k, 0, { sp }); }
      for (const t of M.tagli) if (t.ed === e.id) metti('tagliomuro', t.x, t.f * H, t.z, (t.lato + 3) % 4, 0); gruppo(-1, da, e.x0, 0, e.z0, e.x1, e.n * H + 1, e.z1, 1);
      for (const s of e.scale) capanno(pun(e, s, 0), pun(e, s + A, A), k);
    }
    function capanno(a, b, k) { // uscita delle scale sul tetto: quattro pareti, la porta sul lato k
      const da = C.n, ret = { x0: Math.min(a[0], b[0]), z0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), z1: Math.max(a[1], b[1]) }, y0 = e.n * H, y1 = y0 + H; for (let i = 0; i < 4; i++) {
        const L = lato(ret, i), l = L.L, muro = (ta, tb) => { const p = L.punto(ta, -0.15), q = L.punto(tb, -0.15); e.lisce.push([i, p[0], p[1], q[0], q[1], y0 - (i === (k + 2) % 4 ? 0 : 0.05), y1, ...ZERO]); }, pezzo = (nome, t, y, o) => { const p = L.punto(t, -0.15); metti(nome, p[0], y, p[1], i, nome === 'porta2' ? P.telaio | (pr(0.6) ? P.ante : 0) | (pr(0.5) ? P.antaRotta : 0) : 0, o); };
        if (i === k) { const t = l / 2 - 1.5; muro(-0.15, t + 0.004); muro(t + 2.996, l + 0.15); pezzo('porta2', t, y0); } else muro(-0.15, l + 0.15); const w = (l + 0.3) / 2; for (let j = 0; j < 2; j++) pezzo('cornD', -0.15 + j * w, y1, { sx: w / 3, taglio: j ? 2 : 1 });
      }
      gruppo(-1, da, ret.x0, y0, ret.z0, ret.x1, y1 + 0.5, ret.z1);
    }
  }
}

// prima fila oltre il confine: palazzi interi da qui, ma si vede solo la facciata verso la città
function oltre(M) {
  const R = caso(5171), rf = (a, b) => a + R() * (b - a), ri = (a, b) => Math.floor(rf(a, b + 1)), stili = [['cemento', 'pannelli', 'nastro'], ['facciata', 'cemento', 'nastro'], ['pannelli', 'cemento', 'doppie'], ['mattoniScuri', 'mattoniRotti', 'doppie'], ['intonaco', 'mattoniScuri', 'triple'], ['intonacoRotto', 'mattoniScuri', 'singole'], ['mattoniRossi', 'intonacoRotto', 'triple'], ['intonaco', 'mattoniRossi', 'doppie']], out = [];
  for (let l = 0; l < 4; l++) for (let q = l < 2 ? 0 : 3; q < S - 8;) { // l: 0 a nord, 1 a sud, 2 a ovest, 3 a est
    const w = Math.min(ri(15, 30), S - q), d = ri(13, 24), g = 7 + ri(0, 9), [x0, z0] = l === 0 ? [q, -g - d] : l === 1 ? [q, S + g] : l === 2 ? [-g - d, q] : [S + g, q], [a, b] = l < 2 ? [w, d] : [d, w]; q += w + ri(1, 6); if (w < 9 || M.edifici.length + out.length > 511) continue;
    const n = ri(3, 9), ruota = l > 1; out.push({ id: M.edifici.length + out.length, x0, z0, x1: x0 + a, z1: z0 + b, w: a, d: b, L: w, P: d, ruota, fu: false, fv: l === 1 || l === 3, fronte: [0, 2, 1, 3][l], q: n > 6 ? 'CEN' : 'RES', n, stile: stili[Math.floor(R() * stili.length)], tinta: ri(0, 9), rovina: rf(0.3, 0.9), negozi: R() < 0.45, aperto: false, oltre: true });
  } return out;
}

// insegne e tende: solo sulle vetrine dove arredi.js non ha già scritto un nome. Va chiamata dopo gli arredi
export function insegne(M) {
  const R = caso(3307), scritte = M.scritte.filter((s) => s.insegna).map((s) => { const e = M.edifici[s.e]; return { e: s.e, p: M.fn.pun(e, s.u, e.P), w: s.w }; });
  for (const v of M.vetrine) { const nome = scritte.some((s) => s.e === v.e && Math.hypot(s.p[0] - v.x, s.p[1] - v.z) < (s.w + v.w) / 2 - 0.4), t = R(); let p = 0; if (!nome) p |= t < 0.42 ? P.cose : t < 0.7 ? P.rotto : 0; if (!nome && R() < 0.3) p |= P.extra; M.moduli.d[v.j * 5 + 3] |= p << 16; }
}
