// Costruisce la città come dati: griglia di celle da 1 m, livelli da 3,3 m, muri sui bordi delle celle.
// Non usa Three.js: si può provare anche da riga di comando (strumenti/prova-mappa.mjs).
import { ST } from './strati.js';
export const S = 480, LIV = 13, H = 3.3, N2 = S * S;
export const inStrada = (h) => (h > 0.3 ? h : h * 1.4 - 0.12); // altezza del terreno nelle celle di strada: 12 cm più in basso del marciapiede. Sotto un cumulo il gradino sparisce
// tipi di bordo tra due celle
export const B = { VUOTO: 0, MURO: 1, PORTA: 2, FINESTRA: 3, ARCO: 4, VETRINA: 5, ROTTO: 6, RINGHIERA: 7, ASSI: 8, PARAPETTO: 9, RETE: 10, SPINA: 11, SARACINESCA: 12, ANTA: 13, RAMPA: 14 }; // ANTA = porta aperta a 90° dentro una stanza; RAMPA = ringhiera tra le due rampe di una scala
export const PASSA = [1, 0, 1, 2, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]; // 1 = si passa a piedi, 2 = si scavalca
export function caso(seme) { // salta(k) porta il generatore avanti di k chiamate
  let a = seme >>> 0; const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.salta = (k) => { a = (a + Math.imul(k, 0x6D2B79F5)) >>> 0; }; return r;
}
const hash = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function rum(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; }

const LX = [62, 56, 70, 66, 58, 60], VX = [14, 14, 24, 14, 14, 14, 14], LZ = [58, 66, 62, 72, 56, 58], VZ = [14, 14, 14, 24, 14, 14, 14];
const QUART = ['IND IND RES RES RES MIL', 'IND IND COM COM RES RES', 'RES COM CEN CEN COM RES', 'RES COM PIA CEN CEN OSP', 'SCU COM CEN CEN COM OSP', 'RES RES PAR COM IND IND'].map((r) => r.split(' '));
export const NOMI_ZONE = { IND: 'Zona industriale', RES: 'Case popolari', COM: 'Vie dei negozi', CEN: 'Centro', PIA: 'Piazza dell’Evacuazione', OSP: 'Ospedale', SCU: 'Scuola', PAR: 'Parco', MIL: 'Campo militare' };

// Scale dei palazzi visitabili: vano largo SC, profondo 6; pianerottolo profondo 2 e due rampe larghe 3.
export const SC = 6;
// Ogni palazzo visitabile ha un generatore suo. Il generatore comune salta queste chiamate: così strade, veicoli e palazzi restano dove erano.
const CHIAMATE = [262, 209, 170, 203, 473, 778, 705, 603, 217, 214, 250, 273, 223, 836, 492, 276, 461, 601, 699, 391, 674, 453, 771, 565, 680, 454, 286, 827, 472, 365, 377, 557, 585, 380, 688, 658, 1245, 565, 609, 338, 580, 723, 595, 1007, 495, 328, 890, 679, 353, 584, 350, 183, 321, 232];

export function creaMappa(seme = 2041) {
  const comune = caso(seme); let G = comune, quanti = 0; const R = () => G(), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), rf = (a, b) => a + R() * (b - a), sc = (l) => l[Math.floor(R() * l.length)], pr = (p) => R() < p;
  const M = {
    pav: new Uint8Array(N2 * LIV), mx: new Uint8Array(N2 * LIV), mz: new Uint8Array(N2 * LIV), stanzaDi: new Uint16Array(N2 * LIV),
    suolo: new Uint8Array(N2), pieno: new Uint8Array(N2), edDi: new Uint16Array(N2), hT: new Float32Array((S + 1) * (S + 1)), blocco: new Uint8Array(N2 * LIV),
    edifici: [null], stanze: [null], sup: [], oggetti: [], luci: [], bottini: [], isolati: [], decal: [], fuochi: [], urti: [], alberi: [], veicoli: [], cavi: [], colline: [],
    basso: new Uint8Array(N2), forse: new Float32Array((S + 1) * (S + 1)), attesa: [], cumuli: [], // basso: celle coperte di macerie che restano alla quota della strada
  };
  const { pav, mx, mz, stanzaDi, suolo, pieno, edDi, hT, blocco } = M; M.giu = (k) => suolo[k] === ST.asfalto + 1 || M.basso[k] === 1; // cella alla quota della strada: vedi inStrada
  const C = (x, z) => z * S + x;

  // ------------------------------------------------ strade e isolati
  const xs = [], zs = []; let q = 0; for (let i = 0; i < 7; i++) { xs.push([q, VX[i]]); q += VX[i] + (LX[i] || 0); } q = 0; for (let i = 0; i < 7; i++) { zs.push([q, VZ[i]]); q += VZ[i] + (LZ[i] || 0); }
  M.stradeX = xs; M.stradeZ = zs; suolo.fill(ST.asfalto + 1);
  const mar = (x0, z0, x1, z1, t) => { for (let z = Math.max(0, z0); z < Math.min(S, z1); z++) for (let x = Math.max(0, x0); x < Math.min(S, x1); x++) suolo[C(x, z)] = t + 1; };
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
    const x0 = xs[i][0] + VX[i], z0 = zs[j][0] + VZ[j], b = { i, j, x0, z0, x1: x0 + LX[i], z1: z0 + LZ[j], q: QUART[j][i] }; M.isolati.push(b);
    mar(x0 - 3, z0 - 3, b.x1 + 3, b.z1 + 3, ST.marciapiede); mar(x0, z0, b.x1, b.z1, b.q === 'PAR' ? ST.terra : b.q === 'IND' || b.q === 'MIL' ? ST.pavCemento : ST.marciapiede);
  }
  const alza = (cx, cz, r, h, seme2 = 0, T = hT) => { // cumulo di macerie: alza il terreno
    for (let z = Math.max(1, Math.floor(cz - r - 1)); z <= Math.min(S - 1, cz + r + 1); z++) for (let x = Math.max(1, Math.floor(cx - r - 1)); x <= Math.min(S - 1, cx + r + 1); x++) {
      const d = Math.hypot(x - cx, z - cz) / r; if (d >= 1) continue; const k = 1 - d * d, y = h * k * k * (0.72 + 0.56 * rum(x * 0.55 + seme2, z * 0.55)); T[z * (S + 1) + x] = Math.max(T[z * (S + 1) + x], y); }
    if (T === hT) for (let z = Math.max(0, Math.floor(cz - r)); z < Math.min(S, cz + r); z++) for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(S, cx + r); x++) if (Math.hypot(x + 0.5 - cx, z + 0.5 - cz) < r * (0.72 + 0.25 * rum(x, z)) && !edDi[C(x, z)] && !pieno[C(x, z)]) { if (suolo[C(x, z)] === ST.asfalto + 1) M.basso[C(x, z)] = 1; suolo[C(x, z)] = (rum(x * 0.21 + rum(z * 0.5, x * 0.3) * 1.6, z * 0.23 + rum(x * 0.6, z * 0.4) * 1.6) > 0.5 ? ST.macerie : ST.detriti) + 1; }
  };
  const collina = (cx, cz, r, h, seme2) => { M.colline.push([cx, cz, r, h]); alza(cx, cz, r, h, seme2); };
  // chiede un cumulo fatto in Blender ai piedi di un palazzo: lo posa cumuli.js alla fine. Fino ad allora danni.js trova in M.forse le altezze previste
  M.vorrei = (e, k, t, cx, cz, r, h, seme2, base) => { const c = [cx, cz, r, h]; M.colline.push(c); alza(cx, cz, r, h, seme2, M.forse); M.attesa.push({ e, k, t, c, seme: seme2, base }); };

  // ------------------------------------------------ edifici
  const STILI = {
    RES: [['intonaco', 'mattoniRossi', 'doppie'], ['pannelli', 'cemento', 'doppie'], ['mattoniRossi', 'mattoniRotti', 'doppie'], ['intonacoRotto', 'mattoniScuri', 'singole']],
    COM: [['mattoniScuri', 'mattoniRotti', 'doppie'], ['intonaco', 'mattoniScuri', 'triple'], ['mattoniRossi', 'intonacoRotto', 'triple'], ['cemento', 'pannelli', 'nastro']],
    CEN: [['facciata', 'cemento', 'nastro'], ['cemento', 'pannelli', 'nastro'], ['intonaco', 'mattoniScuri', 'doppie'], ['pannelli', 'cemento', 'triple']],
    IND: [['mattoniScuri', 'mattoniRotti', 'triple'], ['lamiera', 'ruggine', 'alte'], ['cemento', 'mattoniRotti', 'triple']],
    OSP: [['piastrelle', 'cemento', 'triple']], SCU: [['mattoniRossi', 'intonacoRotto', 'triple']], MIL: [['cemento', 'mattoniRotti', 'singole']],
  };
  const INTERNI = { appartamenti: [['internoGrezzo', 'intonaco', 'internoBlu', 'intonacoRotto'], ['pavLegno', 'pavPiastrelle', 'pavLegno']], uffici: [['intonaco', 'internoCrepe'], ['moquette', 'pavPiastrelle']], ospedale: [['piastrelle', 'internoBlu'], ['pavPiastrelle', 'pavScacchi']], scuola: [['internoBlu', 'intonaco'], ['pavLegno', 'pavPiastrelle']], fabbrica: [['mattoniScuri', 'cemento'], ['pavCemento']], albergo: [['internoGrezzo', 'intonaco'], ['moquette', 'pavScacchi']] };

  function nuovo(x0, z0, w, d, o) {
    const ruota = o.ruota ?? d > w; const e = { id: M.edifici.length, x0, z0, x1: x0 + w, z1: z0 + d, w, d, L: ruota ? d : w, P: ruota ? w : d, ruota, fu: false, fv: false, ...o };
    e.stile = o.stile || sc(STILI[e.q] || STILI.RES); e.tinta = o.tinta ?? sc([0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9]); e.rovina = o.rovina ?? rf(0.25, 0.9); M.edifici.push(e);
    for (let z = z0; z < e.z1; z++) for (let x = x0; x < e.x1; x++) { edDi[C(x, z)] = e.id; if (!e.aperto) pieno[C(x, z)] = e.n; }
    return e;
  }
  // coordinate locali (u lungo, v profondo) verso il mondo
  const cel = (e, u, v) => { if (e.fu) u = e.L - 1 - u; if (e.fv) v = e.P - 1 - v; return e.ruota ? C(e.x0 + v, e.z0 + u) : C(e.x0 + u, e.z0 + v); };
  const pun = (e, u, v) => { if (e.fu) u = e.L - u; if (e.fv) v = e.P - v; return e.ruota ? [e.x0 + v, e.z0 + u] : [e.x0 + u, e.z0 + v]; };
  function bu(e, f, u, v, t) { if (e.fu) u = e.L - u; if (e.fv) v = e.P - 1 - v; const k = f * N2; if (e.ruota) { const i = k + C(e.x0 + v, e.z0 + u); if (t !== undefined) mz[i] = t; return mz[i]; } const i = k + C(e.x0 + u, e.z0 + v); if (t !== undefined) mx[i] = t; return mx[i]; }
  function bv(e, f, u, v, t) { if (e.fu) u = e.L - 1 - u; if (e.fv) v = e.P - v; const k = f * N2; if (e.ruota) { const i = k + C(e.x0 + v, e.z0 + u); if (t !== undefined) mx[i] = t; return mx[i]; } const i = k + C(e.x0 + u, e.z0 + v); if (t !== undefined) mz[i] = t; return mz[i]; }
  function aggSup(e, u0, v0, u1, v1, asse, ya, yb, tipo) { // superficie piana o inclinata; ya all'inizio dell'asse locale, yb alla fine
    let [xa, za] = pun(e, u0, v0), [xb, zb] = pun(e, u1, v1); let am = asse === 'u' ? (e.ruota ? 'z' : 'x') : (e.ruota ? 'x' : 'z'); const inv = am === 'x' ? xa > xb : za > zb; if (inv) [ya, yb] = [yb, ya];
    M.sup.push({ x0: Math.min(xa, xb), z0: Math.min(za, zb), x1: Math.max(xa, xb), z1: Math.max(za, zb), asse: am, ya, yb, tipo, ed: e.id });
  }
  function stanza(e, f, u0, v0, u1, v1, tipo) {
    const id = M.stanze.length, I = INTERNI[e.uso] || INTERNI.appartamenti; const bagno = tipo === 'bagno' || tipo === 'cucina';
    const s = { id, ed: e.id, f, u0, v0, u1, v1, tipo, muro: ST[bagno ? 'piastrelle' : tipo === 'corridoio' || tipo === 'scale' || tipo === 'atrio' ? e.muroComune : sc(I[0])], pav: ST[bagno ? 'pavScacchi' : tipo === 'corridoio' || tipo === 'atrio' ? e.pavComune : tipo === 'scale' ? 'pavCemento' : sc(I[1])], tinta: sc([0, 1, 3, 4, 7, 9, 11, 0, 2]) };
    M.stanze.push(s); for (let v = v0; v < v1; v++) for (let u = u0; u < u1; u++) { const c = cel(e, u, v), k = f * N2 + c; stanzaDi[k] = id; pav[k] = s.pav + 1; } return s;
  }
  const tagli = (a, b, mi, ma) => { const r = [a]; let p = a; while (b - p > ma) { const w = Math.min(ri(mi, ma), b - p - mi); if (w < mi) break; p += w; r.push(p); } r.push(b); return r; };

  function interno(e) {
    const { L, P, n } = e; const A = 6, cb = A + 2, I = INTERNI[e.uso] || INTERNI.appartamenti; e.muroComune = I[0][0]; e.pavComune = e.uso === 'fabbrica' ? 'pavCemento' : e.uso === 'appartamenti' ? 'pavPiastrelle' : I[1][I[1].length - 1];
    const doppia = P >= 14; // P = 14 o più: stanze sui due lati del corridoio
    const scale = [ri(2, Math.max(2, Math.min(6, L - 8)))]; if (L >= 26) scale.push(L - ri(8, 11)); e.scale = scale;
    const atrio = Math.max(1, Math.min(L - 6, Math.floor(L / 2) - 2 + ri(-2, 2))), aw = L >= 22 ? 5 : 4; G = caso(e.id * 7919 + seme); // da qui il generatore è quello del palazzo
    for (let f = 0; f < n; f++) {
      const fab = e.uso === 'fabbrica', vuotoB = fab && f > 0;
      stanza(e, f, 0, A, L, cb, 'corridoio');
      // fila A: scale e stanze profonde 6
      let zone = [], p = 0; for (const s of scale) { if (s > p) zone.push([p, s]); p = s + SC; } if (p < L) zone.push([p, L]);
      const file = [];
      for (const [a, b] of zone) { if (b - a < 3) { file.push([a, b, 0, A, 1]); continue; } const t = tagli(a, b, 3, fab ? 9 : e.uso === 'uffici' ? 7 : 5); for (let i = 0; i < t.length - 1; i++) file.push([t[i], t[i + 1], 0, A, 0]); }
      const aperta = doppia && !vuotoB && ((e.uso === 'uffici' && pr(0.5)) || fab || (f === 0 && e.negozi && pr(0.3)));
      if (doppia && !vuotoB) { // fila B
        const lim = f === 0 ? [[0, atrio], [atrio + aw, L]] : [[0, L]]; if (f === 0) { stanza(e, f, atrio, cb, atrio + aw, P, 'atrio'); }
        for (const [a, b] of lim) { if (b - a < 1) continue; if (aperta || b - a < 6) file.push([a, b, cb, P, 0, aperta]); else { const t = tagli(a, b, P - cb > 8 ? 5 : 4, fab ? 12 : e.uso === 'uffici' ? 9 : 7); for (let i = 0; i < t.length - 1; i++) file.push([t[i], t[i + 1], cb, P, 0]); } }
      }
      const TIPI = { appartamenti: ['soggiorno', 'camera', 'camera', 'cucina', 'soggiorno', 'bagno'], uffici: ['ufficio', 'ufficio', 'archivio', 'riunioni'], ospedale: ['corsia', 'corsia', 'ambulatorio', 'magazzino', 'bagno'], scuola: ['aula', 'aula', 'aula', 'archivio', 'bagno'], fabbrica: ['officina', 'magazzino'], albergo: ['camera', 'camera', 'bagno', 'soggiorno'] };
      const st = file.map(([a, b, va, vb, sgab, ap]) => { let t = sgab ? 'ripostiglio' : f === 0 && e.negozi && va > 0 ? 'negozio' : ap && !fab ? 'openspace' : sc(TIPI[e.uso]); if (t === 'bagno' && (b - a) * (vb - va) > 36) t = TIPI[e.uso][0]; const s = stanza(e, f, a, va, b, vb, t); s.fila = va > 0 ? 'B' : 'A'; s.aperta = ap; return s; });
      for (const s of scale) stanza(e, f, s, 0, s + SC, A, 'scale');
      // muri interni: tra stanze e verso il corridoio
      for (let v = 0; v < P; v++) for (let u = 0; u < L; u++) {
        const q = stanzaDi[f * N2 + cel(e, u, v)]; if (u > 0) { const w = stanzaDi[f * N2 + cel(e, u - 1, v)]; if (w !== q && (w || q)) bu(e, f, u, v, B.MURO); } if (v > 0) { const w = stanzaDi[f * N2 + cel(e, u, v - 1)]; if (w !== q && (w || q)) bv(e, f, u, v, B.MURO); }
      }
      if (vuotoB) for (let u = 0; u < L; u++) if (!stanzaDi[f * N2 + cel(e, u, cb)]) bv(e, f, u, cb, B.RINGHIERA);
      for (const s of st) { // porte sul corridoio
        const vv = s.fila === 'B' ? cb : A; if (s.aperta) { for (let u = s.u0; u < s.u1; u++) bv(e, f, u, vv, (u - s.u0) % 5 === 4 ? B.MURO : B.VUOTO); s.colonne = true; continue; }
        const u = ri(s.u0 + (s.u1 - s.u0 > 2 ? 1 : 0), Math.max(s.u0, s.u1 - 2)); bv(e, f, u, vv, e.uso === 'ospedale' && s.u1 - s.u0 > 3 ? B.ARCO : B.PORTA); s.porta = [u, vv]; if (e.uso === 'ospedale' && s.u1 - s.u0 > 3 && u + 1 < s.u1) bv(e, f, u + 1, vv, B.ARCO); if (e.negozi && f === 0 && s.fila === 'B') bv(e, f, u, vv, B.PORTA);
      }
      if (doppia && f === 0) for (let u = atrio; u < atrio + aw; u++) bv(e, f, u, cb, B.VUOTO);
      // passaggi tra stanze vicine: porte o muri sfondati
      for (let i = 1; i < st.length; i++) { const a = st[i - 1], b = st[i]; if (a.fila === b.fila && a.u1 === b.u0 && pr(0.42)) { const v = ri(a.v0 + 1, a.v1 - 2), t = pr(0.55) ? B.ROTTO : B.PORTA; bu(e, f, b.u0, v, t); if (t === B.ROTTO && v + 1 < a.v1 - 1) bu(e, f, b.u0, v + 1, t); } }
      // scale: tutte aperte sul corridoio, pianerottolo a metà altezza, ringhiera tra le due rampe
      for (const s of scale) {
        const y = f * H, m = s + SC / 2; for (let u = s; u < s + SC; u++) bv(e, f, u, A, B.ARCO); for (let v = 2; v < A - 1; v++) bu(e, f, m, v, B.RAMPA);
        aggSup(e, s, A - 1, m, 2, 'v', y, y + H / 2, 'rampa'); aggSup(e, s, 2, s + SC, 0, 'v', y + H / 2, y + H / 2, 'piano'); aggSup(e, m, 2, s + SC, A - 1, 'v', y + H / 2, y + H, 'rampa');
        for (let v = 0; v < A - 1; v++) for (let u = s; u < s + SC; u++) if (f > 0) pav[f * N2 + cel(e, u, v)] = 0;
      }
      // facciate
      const passo = { singole: 3, doppie: 3, triple: 4, nastro: 1, alte: 4 }[e.stile[2]], largo = { singole: 1, doppie: 2, triple: 3, nastro: 1, alte: 2 }[e.stile[2]];
      const fin = (i, lung) => i > 0 && i < lung - 1 && (e.stile[2] === 'nastro' ? i % 6 !== 5 : (i - 1) % passo < largo);
      const tipoF = () => (f === 0 ? (pr(0.55) ? B.ASSI : B.FINESTRA) : pr(0.12) ? B.ASSI : B.FINESTRA);
      let tA = 0, tB = 0;
      for (let u = 0; u < L; u++) {
        const sca = scale.some((s) => u >= s && u < s + SC); if (!fin(u, L) || (u && !fin(u - 1, L))) { tA = tipoF(); tB = tipoF(); }
        bv(e, f, u, 0, fin(u, L) && !sca && !(fab && f === 0) ? tA : B.MURO); let t = fin(u, L) ? tB : B.MURO;
        if (f === 0 && e.negozi && doppia) t = (u + 1) % 6 === 0 ? B.MURO : B.VETRINA; if (vuotoB) t = fin(u, L) ? B.FINESTRA : B.MURO; bv(e, f, u, P, t);
      }
      for (let v = 0; v < P; v++) for (const u of [0, L]) { const cor = v >= A && v < cb; let t = v > 1 && v < P - 2 && v !== A - 1 && v !== cb && (v % 4 === 2 || v % 4 === 3) ? tipoF() : B.MURO; if (cor) t = f === 0 ? (v === A && pr(0.75) ? B.PORTA : B.MURO) : B.FINESTRA; bu(e, f, u, v, t); }
      if (f === 0) { // ingresso principale
        const v = doppia ? P : cb; const c = doppia ? atrio + Math.floor(aw / 2) : atrio; for (let k = -1; k <= (aw > 4 ? 1 : 0); k++) bv(e, 0, c + k, doppia ? P : P, B.ARCO);
        if (!doppia) for (let k = -1; k <= 0; k++) bv(e, 0, c + k, cb, B.ARCO); e.ingresso = pun(e, c + 0.5, P + 1.5); e.dentro = pun(e, c + 0.5, P - 1.5);
      }
    }
    // tetto: parapetto e casotto delle scale
    for (let v = 0; v < P; v++) for (let u = 0; u < L; u++) pav[n * N2 + cel(e, u, v)] = ST.ghiaia + 1;
    for (let u = 0; u < L; u++) { bv(e, n, u, 0, B.PARAPETTO); bv(e, n, u, P, B.PARAPETTO); } for (let v = 0; v < P; v++) { bu(e, n, 0, v, B.PARAPETTO); bu(e, n, L, v, B.PARAPETTO); }
    for (const s of scale) {
      const m = s + SC / 2, id = stanza(e, n, s, 0, s + SC, A, 'scale'); for (let v = 0; v < A - 1; v++) for (let u = s; u < s + SC; u++) pav[n * N2 + cel(e, u, v)] = 0;
      for (let u = s; u < s + SC; u++) { bv(e, n, u, 0, B.MURO); bv(e, n, u, A, u === m || u === m + 1 ? B.PORTA : B.MURO); } for (let v = 0; v < A; v++) { bu(e, n, s, v, B.MURO); bu(e, n, s + SC, v, B.MURO); }
      for (let v = 0; v < A; v++) for (let u = s; u < s + SC; u++) pav[(n + 1) * N2 + cel(e, u, v)] = ST.cemento + 1; for (let u = s; u < m; u++) bv(e, n, u, A - 1, B.RINGHIERA); for (let v = 2; v < A - 1; v++) bu(e, n, m, v, B.RAMPA); // anche di fianco all'ultima rampa, se no si cade su quella di sotto
    }
    // rovina: buchi nei pavimenti, squarci in facciata
    const cand = M.stanze.filter((s) => s && s.ed === e.id && s.f >= 1 && s.f < n && !['scale', 'corridoio', 'bagno', 'ripostiglio'].includes(s.tipo) && s.u1 - s.u0 >= 4 && s.v1 - s.v0 >= 5);
    const quanti = Math.round(e.rovina * n * 0.75);
    for (let i = 0; i < quanti && cand.length; i++) {
      const s = cand.splice(Math.floor(R() * cand.length), 1)[0], cu = rf(s.u0 + 1.6, s.u1 - 1.6), cv = rf(s.v0 + 2, s.v1 - 2), r = rf(1.1, 1.9); s.buco = [cu, cv, r];
      for (let v = s.v0; v < s.v1; v++) for (let u = s.u0; u < s.u1; u++) { const d = Math.hypot(u + 0.5 - cu, v + 0.5 - cv); const pv = s.porta ? Math.hypot(u - s.porta[0], v + 0.5 - s.porta[1]) : 9; if (d < r && pv > 1.6) { pav[s.f * N2 + cel(e, u, v)] = 0; } }
    }
    if (pr(e.rovina * 0.8)) { const s = M.stanze.filter((s) => s && s.ed === e.id && s.f === n - 1 && !['scale', 'corridoio'].includes(s.tipo)); if (s.length) { const t = sc(s), cu = (t.u0 + t.u1) / 2, cv = (t.v0 + t.v1) / 2; for (let v = t.v0; v < t.v1; v++) for (let u = t.u0; u < t.u1; u++) if (Math.hypot(u + 0.5 - cu, v + 0.5 - cv) < 1.8) pav[n * N2 + cel(e, u, v)] = 0; } }
    for (let i = 0; i < Math.round(e.rovina * 3); i++) { const f = ri(1, n - 1), u = ri(2, L - 4), lato = pr(0.5) ? 0 : P; if (n < 2) break; for (let k = 0; k < ri(2, 3); k++) if (bv(e, f, u + k, lato) !== B.MURO || !scale.some((s) => u + k >= s && u + k < s + SC)) bv(e, f, u + k, lato, B.ROTTO); }
  }

  // ------------------------------------------------ riempimento degli isolati
  const ALT = { RES: [3, 6], COM: [3, 7], CEN: [6, 10], IND: [2, 3], OSP: [5, 6], SCU: [3, 3], MIL: [1, 2], PAR: [2, 3], PIA: [4, 6] };
  const USI = { RES: ['appartamenti'], COM: ['appartamenti', 'uffici', 'albergo'], CEN: ['uffici', 'uffici', 'albergo'], IND: ['fabbrica'], OSP: ['ospedale'], SCU: ['scuola'], MIL: ['uffici'] };
  function lotti(x0, z0, x1, z1, out, max = 27) {
    const w = x1 - x0, d = z1 - z0; if (w <= max && d <= max + 4) { out.push([x0, z0, x1, z1]); return; }
    const g = pr(0.4) ? ri(4, 6) : 3; if (w > d) { const m = x0 + Math.round(w * rf(0.42, 0.58)); lotti(x0, z0, m - (g >> 1), z1, out, max); lotti(m + g - (g >> 1), z0, x1, z1, out, max); } else { const m = z0 + Math.round(d * rf(0.42, 0.58)); lotti(x0, z0, x1, m - (g >> 1), out, max); lotti(x0, m + g - (g >> 1), x1, z1, out, max); }
  }
  const guarda = (e, b) => { e.fv = e.ruota ? e.x0 - b.x0 < b.x1 - e.x1 : e.z0 - b.z0 < b.z1 - e.z1; }; // la facciata principale (v = P) guarda il lato più vicino al bordo dell'isolato
  function versoStrada(e, b) {
    guarda(e, b); e.fu = pr(0.5);
  }
  function visitabile(b, x0, z0, x1, z1, extra = {}) {
    let w = x1 - x0, d = z1 - z0; const maxP = extra.maxP || 21; if (Math.min(w, d) > maxP) { if (w <= d) { const dd = w - maxP; if (x0 - b.x0 > b.x1 - x1) x0 += dd; w = maxP; } else { const dd = d - maxP; if (z0 - b.z0 > b.z1 - z1) z0 += dd; d = maxP; } }
    const a = ALT[b.q] || ALT.RES; const e = nuovo(x0, z0, w, d, { q: b.q, n: ri(a[0], a[1]), uso: sc(USI[b.q] || ['appartamenti']), aperto: true, ...extra }); e.negozi = extra.negozi ?? ((b.q === 'COM' && pr(0.75)) || (b.q === 'CEN' && pr(0.4))); versoStrada(e, b);
    interno(e); G = comune; comune.salta((CHIAMATE[quanti++] ?? 500) - (e.L >= 26 ? 3 : 2)); return e;
  }
  const chiuso = (b, x0, z0, x1, z1, extra = {}) => { const a = ALT[b.q] || ALT.RES; let n = ri(a[0], a[1] + 1); if (b.q === 'CEN' && pr(0.45)) n = ri(13, 27); const e = nuovo(x0, z0, x1 - x0, z1 - z0, { q: b.q, n, aperto: false, negozi: b.q === 'COM' || (b.q === 'CEN' && pr(0.6)), ...extra }); guarda(e, b); return e; };
  M.aperti = [];
  for (const b of M.isolati) {
    const { x0, z0, x1, z1 } = b, w = x1 - x0, d = z1 - z0;
    if (b.q === 'PIA') { M.piazza = b; continue; } if (b.q === 'PAR') { M.parco = b; continue; }
    if (b.q === 'MIL') { visitabile(b, x0 + 4, z0 + 4, x0 + 26, z0 + 18, { n: 2, uso: 'uffici', stile: ['cemento', 'mattoniRotti', 'singole'], rovina: 0.4 }); M.campo = b; continue; }
    if (b.q === 'OSP') { if (b.j === 3) { visitabile(b, x0, z0 + 4, x0 + 21, z0 + 52, { n: 6, uso: 'ospedale', ruota: true, rovina: 0.6, negozi: false }); chiuso(b, x0 + 27, z0 + 6, x1 - 2, z0 + 30, { n: 5, stile: ['piastrelle', 'cemento', 'triple'] }); visitabile(b, x0 + 27, z1 - 24, x1, z1 - 4, { n: 4, uso: 'ospedale', rovina: 0.8 }); } else { visitabile(b, x0, z0, x0 + 42, z0 + 20, { n: 5, uso: 'ospedale', rovina: 0.7, negozi: false }); chiuso(b, x0 + 4, z1 - 20, x1 - 10, z1, { n: 4, stile: ['piastrelle', 'cemento', 'triple'] }); } continue; }
    if (b.q === 'SCU') { visitabile(b, x0 + 4, z0 + 2, x0 + 52, z0 + 20, { n: 3, uso: 'scuola', rovina: 0.55, negozi: false }); M.cortileScuola = { x0: x0 + 6, z0: z0 + 24, x1: x1 - 4, z1: z1 - 4 }; continue; }
    const l = []; lotti(x0, z0, x1, z1, l, b.q === 'IND' ? 32 : 27); const area = (r) => (r[2] - r[0]) * (r[3] - r[1]); let fatti = 0; const vuoto = b.q === 'CEN' ? 0.05 : 0.14;
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } const obiettivo = b.q === 'CEN' ? 2 : b.q === 'IND' ? 2 : pr(0.55) ? 2 : 1;
    for (const r of l) {
      const ww = r[2] - r[0], dd = r[3] - r[1], ok = Math.min(ww, dd) >= 14 && Math.max(ww, dd) >= 16;
      if (ok && fatti < obiettivo) { visitabile(b, ...r); fatti++; } else if (pr(vuoto) && area(r) > 150) M.aperti.push({ b, x0: r[0], z0: r[1], x1: r[2], z1: r[3], tipo: b.q === 'IND' ? 'deposito' : sc(['parcheggio', 'macerie', 'cortile']) });
      else if (Math.min(ww, dd) >= 6) chiuso(b, ...r);
    }
  }
  // passerelle di assi tra tetti vicini con lo stesso numero di piani
  M.passerelle = [];
  const vis = M.edifici.filter((e) => e && e.aperto);
  for (const a of vis) for (const b of vis) {
    if (a.id >= b.id) continue; const n = Math.min(a.n, b.n); const ox0 = Math.max(a.x0, b.x0), ox1 = Math.min(a.x1, b.x1), oz0 = Math.max(a.z0, b.z0), oz1 = Math.min(a.z1, b.z1);
    const alt = a.n === b.n ? n : 0; if (!alt) continue;
    if (oz1 - oz0 >= 6 && (b.x0 - a.x1 > 0 || a.x0 - b.x1 > 0)) { const xa = b.x0 > a.x1 ? a.x1 : b.x1, xb = b.x0 > a.x1 ? b.x0 : a.x0; if (xb - xa > 7) continue; const z = ri(oz0 + 2, oz1 - 4); for (let x = xa; x < xb; x++) for (let k = 0; k < 2; k++) pav[alt * N2 + C(x, z + k)] = ST.assi + 1; for (let k = 0; k < 2; k++) { mx[alt * N2 + C(xa, z + k)] = 0; mx[alt * N2 + C(xb, z + k)] = 0; } M.passerelle.push([xa, z, xb, z + 2, alt]); }
    else if (ox1 - ox0 >= 6 && (b.z0 - a.z1 > 0 || a.z0 - b.z1 > 0)) { const za = b.z0 > a.z1 ? a.z1 : b.z1, zb = b.z0 > a.z1 ? b.z0 : a.z0; if (zb - za > 7) continue; const x = ri(ox0 + 2, ox1 - 4); for (let z = za; z < zb; z++) for (let k = 0; k < 2; k++) pav[alt * N2 + C(x + k, z)] = ST.assi + 1; for (let k = 0; k < 2; k++) { mz[alt * N2 + C(x + k, za)] = 0; mz[alt * N2 + C(x + k, zb)] = 0; } M.passerelle.push([x, za, x + 2, zb, alt]); }
  }
  // cumuli di macerie accanto ai palazzi chiusi e per strada
  for (const e of M.edifici) { if (!e || e.aperto) continue; if (pr(0.7)) { const l = ri(0, 3), r = rf(2.5, 5), h = rf(0.7, 1.7); const p = l === 0 ? [e.x0 - r * 0.25, rf(e.z0 + 3, e.z1 - 3)] : l === 1 ? [e.x1 + r * 0.25, rf(e.z0 + 3, e.z1 - 3)] : l === 2 ? [rf(e.x0 + 3, e.x1 - 3), e.z0 - r * 0.25] : [rf(e.x0 + 3, e.x1 - 3), e.z1 + r * 0.25], k = [3, 1, 2, 0][l]; M.vorrei(e, k, lato(e, k).metri(...p), p[0], p[1], r, h, e.id * 7); } }
  for (const a of M.aperti) if (a.tipo === 'macerie') { const cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2; collina(cx, cz, Math.min(a.x1 - a.x0, a.z1 - a.z0) * 0.52, rf(2.2, 3.4), 3); collina(cx + rf(-5, 5), cz + rf(-5, 5), 6, 2.4, 9); } else if (a.tipo === 'cortile') mar(a.x0, a.z0, a.x1, a.z1, ST.terra);
  // viadotto: percorre il viale largo, crollato in due punti; dove è crollato il piano scende fino a terra
  { const [z, l] = zs[3], z0 = z + (l >> 1) - 6, z1 = z0 + 12, tr = [[22, 128], [176, 292], [338, 446]], y = 2 * H; M.viadotto = { z0, z1, y, tratti: tr.map(([x0, x1]) => ({ x0, x1 })), rampe: [[128, 148, y, 0], [156, 176, 0, y], [318, 338, 0, y]], piloni: [] };
    for (const [x0, x1] of tr) { for (let x = x0; x < x1; x++) for (let k = z0; k < z1; k++) pav[2 * N2 + C(x, k)] = ST.asfalto + 1; for (let x = x0; x < x1; x++) { mz[2 * N2 + C(x, z0)] = B.PARAPETTO; mz[2 * N2 + C(x, z1)] = B.PARAPETTO; } for (let x = x0 + 6; x < x1 - 2; x += 21) for (const k of [z0 + 2.5, z1 - 2.5]) M.viadotto.piloni.push([x, k, y - 0.9]); }
    for (const [x0, x1, ya, yb] of M.viadotto.rampe) M.sup.push({ x0, z0: z0 + 1, x1, z1: z1 - 1, asse: 'x', ya, yb, tipo: 'crollo', ed: 0 });
    for (const [x, r] of [[152, 5], [300, 6], [312, 5]]) { collina(x, z0 + 4, r, 1.5, 5); collina(x + 2, z1 - 3, r - 1, 1.2, 6); }
    for (let k = z0; k < z1; k++) { for (const x of [22, 292, 446]) mx[2 * N2 + C(x, k)] = B.PARAPETTO; }
    for (let zz = z0 - 1; zz <= z1 + 1; zz++) for (const [a, b] of [[120, 149], [155, 184], [317, 346]]) for (let x = a; x <= b; x++) hT[zz * (S + 1) + x] = 0; }
  // altezza dei palazzi chiusi: quelli alti hanno quattro corpi, almeno uno a tutta altezza
  for (const e of M.edifici) {
    if (!e || e.aperto) continue; if (e.n < 12) { e.parti = [[e.x0, e.z0, e.x1, e.z1, e.n]]; continue; } const r = caso(e.id * 613 + 29), x = e.x0 + Math.round(e.w * (0.35 + r() * 0.3)), z = e.z0 + Math.round(e.d * (0.35 + r() * 0.3)), h = [0, 1, 2, 3].map(() => e.n - (r() < 0.55 ? 1 + Math.floor(r() * 8) : 0)); h[Math.floor(r() * 4)] = e.n;
    e.parti = [[e.x0, e.z0, x, z, h[0]], [x, e.z0, e.x1, z, h[1]], [e.x0, z, x, e.z1, h[2]], [x, z, e.x1, e.z1, h[3]]];
  }
  M.vis = vis; danni(M); cumuli(M, alza);
  // il terreno sotto i palazzi e lungo i muri dei palazzi visitabili resta piano
  for (const e of vis) for (let z = Math.max(0, e.z0 - 1); z <= Math.min(S, e.z1 + 1); z++) for (let x = Math.max(0, e.x0 - 1); x <= Math.min(S, e.x1 + 1); x++) hT[z * (S + 1) + x] = 0;
  M.fn = { cel, pun, bu, bv, collina, C }; M.R = R; componi(M);
  const aParte = (s, quante, fai) => { G = caso(s); fai(); G = comune; comune.salta(quante); }; // un lavoro con un caso suo, al posto di «quante» chiamate del generatore comune
  arreda(M, { R, ri, rf, sc, pr, aParte }); insegne(M); for (const [i, h] of M.quote) hT[i] = h;
  return M;
}

// ------------------------------------------------ arredi, strada, bottino
import { ARREDI } from './arredi.js';
import { danni } from './danni.js';
import { cumuli } from './cumuli.js';
import { lato } from './lati.js';
import { componi, insegne } from './facciate.js';
function arreda(M, u) { ARREDI(M, u); }
