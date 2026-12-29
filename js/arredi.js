// Riempie la città: mobili nelle stanze, veicoli e oggetti in strada, luci, bottino, scritte.
// Riceve la mappa già costruita e aggiunge solo elenchi: la geometria nasce altrove.
import { ST } from './strati.js';
import { MIS } from './misure.js';
import { S, H, N2, B, rum } from './mappa.js';

export function ARREDI(M, { R, ri, rf, sc, pr }) {
  const { cel, pun, bu, bv, C, collina } = M.fn, { pav, blocco, suolo, hT, edDi, pieno, stanzaDi } = M;
  const quota = (x, z) => { const i = Math.min(S - 1, Math.max(0, Math.floor(x))), j = Math.min(S - 1, Math.max(0, Math.floor(z))), u = x - i, v = z - j, k = j * (S + 1) + i; return (hT[k] * (1 - u) + hT[k + 1] * u) * (1 - v) + (hT[k + S + 1] * (1 - u) + hT[k + S + 2] * u) * v - (strada(i, j) ? 0.12 : 0); };
  const strada = (x, z) => suolo[z * S + x] === ST.asfalto + 1; M.strada = strada;

  // un oggetto con il suo ingombro; «libero» = si attraversa
  function ogg(t, x, y, z, r = 0, o = {}) {
    const d = MIS[t], s = o.s || 1; const q = { t, x, y, z, r, s, ix: o.ix || 0, iz: o.iz || 0, f: o.f ?? -1, tinta: o.tinta || 0 }; M.oggetti.push(q);
    if (!o.libero) urto(x, z, r, d[0] * s / 2 * (o.stretto || 1), d[2] * s / 2 * (o.stretto || 1), y, y + (o.alto || d[1] * s), o.suono, q); return q;
  }
  function urto(x, z, r, hx, hz, y0, y1, suono = 'legno', di = null) {
    const c = Math.cos(r), s = Math.sin(r), u = { x, z, c, s, hx, hz, y0, y1, suono, di }; M.urti.push(u); if (di) di.urto = u;
    if (y1 - y0 < 0.35) return u; const f = Math.max(0, Math.floor((y0 + 0.6) / H)), g = 0.22, rr = Math.hypot(hx, hz) + 1;
    for (let j = Math.floor(z - rr); j <= z + rr; j++) for (let i = Math.floor(x - rr); i <= x + rr; i++) { if (i < 0 || j < 0 || i >= S || j >= S) continue; const dx = i + 0.5 - x, dz = j + 0.5 - z; if (Math.abs(dx * c - dz * s) < hx + g && Math.abs(dx * s + dz * c) < hz + g) blocco[f * N2 + j * S + i] = 1; }
    return u;
  }
  M.urto = urto;

  // ------------------------------------------------ stanze
  const LATI = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  function bordo(e, s, l, i) { return l === 0 ? bv(e, s.f, i, s.v0) : l === 1 ? bv(e, s.f, i, s.v1) : l === 2 ? bu(e, s.f, s.u0, i) : bu(e, s.f, s.u1, i); }
  const cella = (s, l, i) => (l === 0 ? [i, s.v0] : l === 1 ? [i, s.v1 - 1] : l === 2 ? [s.u0, i] : [s.u1 - 1, i]);
  const apre = (t) => t === B.PORTA || t === B.ARCO || t === B.ROTTO || t === B.VUOTO;
  const verso = (e, u, v, du, dv) => { const a = pun(e, u, v), b = pun(e, u + du, v + dv); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
  const idx = (e, s, u, v) => s.f * N2 + cel(e, u, v);
  function connessa(e, s) { // le celle libere restano collegate e nessuna apertura viene chiusa
    for (let l = 0; l < 4; l++) for (let i = l < 2 ? s.u0 : s.v0; i < (l < 2 ? s.u1 : s.v1); i++) if (apre(bordo(e, s, l, i))) { const [u, v] = cella(s, l, i), k = idx(e, s, u, v); if (blocco[k] && pav[k]) return false; }
    const w = s.u1 - s.u0, d = s.v1 - s.v0, lib = new Uint8Array(w * d); let tot = 0, p = -1; for (let v = 0; v < d; v++) for (let u = 0; u < w; u++) { const k = idx(e, s, s.u0 + u, s.v0 + v); if (pav[k] && !blocco[k]) { lib[v * w + u] = 1; tot++; if (p < 0) p = v * w + u; } }
    if (p < 0) return false; const pila = [p]; lib[p] = 0; let n = 1; while (pila.length) { const q = pila.pop(), u = q % w, v = (q / w) | 0; for (const [a, b] of LATI) { const x = u + a, y = v + b; if (x < 0 || y < 0 || x >= w || y >= d) continue; const k = y * w + x; if (lib[k]) { lib[k] = 0; n++; pila.push(k); } } } return n === tot;
  }
  function prova(e, s, fai) { // piazza un mobile e lo toglie se chiude un passaggio
    const no = M.oggetti.length, nu = M.urti.length, prima = []; for (let v = s.v0; v < s.v1; v++) for (let u = s.u0; u < s.u1; u++) { const k = idx(e, s, u, v); prima.push(k, blocco[k]); }
    fai(); if (connessa(e, s)) return true; M.oggetti.length = no; M.urti.length = nu; for (let i = 0; i < prima.length; i += 2) blocco[prima[i]] = prima[i + 1]; return false;
  }
  function muro(e, s, t, o = {}) { // contro una parete, con la fronte verso la stanza
    const d = MIS[t], sca = o.s || 1, w = d[0] * sca, larg = Math.max(1, Math.ceil(w - 0.15)), alto = d[1] * sca, y = s.f * H;
    for (let tent = 0; tent < 10; tent++) {
      const l = o.lato ?? ri(0, 3), a = l < 2 ? s.u0 : s.v0, b = l < 2 ? s.u1 : s.v1; if (b - a < larg) continue; const i0 = ri(a, b - larg); let ok = true;
      for (let i = i0; i < i0 + larg && ok; i++) { const t2 = bordo(e, s, l, i), [u, v] = cella(s, l, i), k = idx(e, s, u, v); if (!(t2 === B.MURO || (alto < 0.95 && (t2 === B.FINESTRA || t2 === B.ASSI))) || !pav[k] || blocco[k]) ok = false; }
      for (const i of [i0 - 1, i0 + larg]) if (ok && i >= a && i < b && apre(bordo(e, s, l, i))) ok = false;
      if (ok && !o.angolo) for (const l2 of l < 2 ? [2, 3] : [0, 1]) { const c = l < 2 ? (l === 0 ? s.v0 : s.v1 - 1) : (l === 2 ? s.u0 : s.u1 - 1); const est = l2 % 2 === 0 ? a : b - 1; if (est >= i0 && est < i0 + larg && apre(bordo(e, s, l2, c))) ok = false; }
      if (!ok) continue; const c = i0 + larg / 2 + (larg - w > 0.2 ? rf(-0.08, 0.08) : 0), p = 0.17 + d[2] * sca / 2 + (o.stacco ?? rf(0, 0.06)); const [du, dv] = LATI[l]; const u = l < 2 ? c : l === 2 ? s.u0 + p : s.u1 - p, v = l < 2 ? (l === 0 ? s.v0 + p : s.v1 - p) : c;
      const q = pun(e, u, v), r = verso(e, u, v, du, dv) + (o.storto ? rf(-o.storto, o.storto) : 0); let messo = null;
      if (prova(e, s, () => { messo = ogg(t, q[0], y, q[1], r, { f: s.f, ...o }); })) return { l, u, v, du, dv, r, ogg: messo };
    } return null;
  }
  function centro(e, s, t, u, v, r = 0, o = {}) { const k = idx(e, s, Math.floor(u), Math.floor(v)); if (!pav[k] || blocco[k]) return false; for (let l = 0; l < 4; l++) { const i = Math.floor(l < 2 ? u : v), vic = l === 0 ? v - s.v0 : l === 1 ? s.v1 - v : l === 2 ? u - s.u0 : s.u1 - u; if (vic < 1.3 && apre(bordo(e, s, l, i))) return false; } const q = pun(e, u, v), base = verso(e, u, v, 0, 1); return prova(e, s, () => ogg(t, q[0], s.f * H, q[1], base + r, { f: s.f, ...o })); }
  function sparsi(e, s, t, n, o = {}) { for (let i = 0; i < n; i++) { const u = rf(s.u0 + 0.5, s.u1 - 0.5), v = rf(s.v0 + 0.5, s.v1 - 0.5), k = idx(e, s, Math.floor(u), Math.floor(v)); if (!pav[k] || blocco[k]) continue; const q = pun(e, u, v); ogg(t, q[0], s.f * H + (o.su || 0), q[1], rf(0, 6.28), { f: s.f, libero: true, ...o }); } }
  const sopra = (a, t, o = {}) => { if (a) { const d = MIS[a.ogg.t]; ogg(t, a.ogg.x + rf(-0.15, 0.15), a.ogg.y + d[1] - 0.01, a.ogg.z + rf(-0.1, 0.1), a.r + rf(-0.4, 0.4), { f: a.ogg.f, libero: true, ...o }); } };
  const cade = (o) => (pr(0.3) ? { iz: sc([-1, 1]) * Math.PI / 2, alto: 0.6 } : o);

  const STANZE = {
    soggiorno(e, s) { const d = muro(e, s, sc(['divano', 'divanoBasso'])); const t = muro(e, s, sc(['cassettiera', 'armadietto'])); if (pr(0.6)) sopra(muro(e, s, 'armadietto', { s: 0.8 }), 'televisore'); if (pr(0.6)) muro(e, s, 'poltrona', { storto: 0.4 }); if (pr(0.7)) muro(e, s, 'libreria'); if (d && s.u1 - s.u0 >= 5 && s.v1 - s.v0 >= 5) centro(e, s, 'tavolo', (s.u0 + s.u1) / 2, (s.v0 + s.v1) / 2, rf(-0.4, 0.4), { suono: 'legno' }); sparsi(e, s, 'bottiglia', ri(0, 3)); if (pr(0.4)) sparsi(e, s, 'scatola', 1); },
    camera(e, s) { muro(e, s, 'letto', { suono: 'stoffa', alto: 0.6 }); muro(e, s, 'cassettiera'); if (pr(0.5)) muro(e, s, 'sedia', { storto: 1 }); if (pr(0.4)) sopra(muro(e, s, 'armadietto', { s: 0.7 }), 'televisore', { s: 0.8 }); if (pr(0.4)) sparsi(e, s, 'scatola', ri(1, 2)); },
    cucina(e, s) { const a = muro(e, s, 'cucina', { angolo: true, suono: 'metallo' }); muro(e, s, 'cucina', { suono: 'metallo' }); muro(e, s, 'armadietto'); if (a && pr(0.7)) sopra(a, 'bottiglia'); if (s.u1 - s.u0 >= 4) centro(e, s, 'tavolo', (s.u0 + s.u1) / 2 + rf(-0.3, 0.3), (s.v0 + s.v1) / 2, rf(-0.5, 0.5)); sparsi(e, s, 'sedia', ri(1, 2), { ix: pr(0.5) ? Math.PI / 2 : 0 }); sparsi(e, s, 'bottiglia', ri(0, 4)); },
    bagno(e, s) { muro(e, s, 'armadietto', { s: 0.75 }); if (pr(0.4)) sparsi(e, s, 'bottiglia', 1); if (pr(0.3)) muro(e, s, 'cestino', { s: 0.7 }); },
    ripostiglio(e, s) { if (pr(0.8)) muro(e, s, 'scaffale'); sparsi(e, s, 'scatola', ri(1, 2)); },
    ufficio(e, s) { const a = muro(e, s, 'scrivania', { stacco: 0.02 }); if (a && pr(0.5)) sopra(a, 'televisore', { s: 0.75 }); if (pr(0.7)) muro(e, s, 'libreria'); if (pr(0.7)) muro(e, s, 'armadietto'); sparsi(e, s, 'sedia', ri(1, 2), { ix: pr(0.4) ? Math.PI / 2 : 0 }); if (pr(0.5)) sparsi(e, s, 'scatola', ri(1, 3)); },
    openspace(e, s) { for (let v = s.v0 + 2; v < s.v1 - 1.5; v += 3) for (let u = s.u0 + 2.2; u < s.u1 - 1.5; u += 3.6) if (pr(0.62)) { if (centro(e, s, 'scrivania', u, v + 0.5, pr(0.5) ? Math.PI : 0)) { if (pr(0.4)) { const q = pun(e, u, v + 0.5); ogg('televisore', q[0], s.f * H + 0.78, q[1], rf(0, 6), { f: s.f, libero: true, s: 0.72 }); } } } sparsi(e, s, 'sedia', ri(2, 6), { ix: pr(0.4) ? Math.PI / 2 : 0 }); for (let i = 0; i < 3; i++) muro(e, s, sc(['libreria', 'armadietto', 'cassettiera'])); sparsi(e, s, 'scatola', ri(1, 4)); },
    archivio(e, s) { for (let i = 0; i < ri(3, 5); i++) muro(e, s, sc(['scaffale', 'scaffale', 'libreria', 'armadietto'])); sparsi(e, s, 'scatola', ri(2, 5)); },
    riunioni(e, s) { if (s.u1 - s.u0 >= 4) centro(e, s, 'tavolo', (s.u0 + s.u1) / 2, (s.v0 + s.v1) / 2, Math.PI / 2 * ri(0, 1), { s: 1.35 }); sparsi(e, s, 'sedia', ri(2, 5), { ix: pr(0.3) ? Math.PI / 2 : 0 }); muro(e, s, 'libreria'); },
    corsia(e, s) { for (let i = 0; i < ri(2, 4); i++) muro(e, s, 'letto', { suono: 'metallo', alto: 0.6 }); if (pr(0.6)) muro(e, s, 'sediaRotelle', { storto: 0.8, suono: 'metallo' }); if (pr(0.5)) muro(e, s, 'armadietto'); },
    ambulatorio(e, s) { muro(e, s, 'scrivania'); muro(e, s, 'scaffale'); if (pr(0.6)) muro(e, s, 'letto', { suono: 'metallo', alto: 0.6 }); if (pr(0.5)) muro(e, s, 'carrelloAttrezzi', { s: 0.8, suono: 'metallo' }); sparsi(e, s, 'bottiglia', ri(0, 3)); },
    magazzino(e, s) { for (let i = 0; i < ri(2, 5); i++) muro(e, s, sc(['scaffale', 'cassa', 'cassaMilitare', 'bidoneBlu', 'scaffale'])); sparsi(e, s, 'scatola', ri(2, 6)); if ((s.u1 - s.u0) * (s.v1 - s.v0) > 60) for (let i = 0; i < 4; i++) pila(e, s); },
    aula(e, s) { const w = s.u1 - s.u0, d = s.v1 - s.v0; muro(e, s, 'scrivania', { lato: 2 }); for (let u = s.u0 + 3; u < s.u1 - 1; u += 1.7) for (let v = s.v0 + 1.4; v < s.v1 - 1; v += 1.5) if (pr(0.55) && w > 4) { const st = rf(-0.35, 0.35); if (centro(e, s, 'banco', u, v, -Math.PI / 2 + st) && pr(0.6)) { const q = pun(e, u + 0.6, v); ogg('sediaScuola', q[0], s.f * H, q[1], verso(e, u, v, -1, 0) + rf(-0.5, 0.5), { f: s.f, libero: true, s: 0.85 }); } } if (d > 3) muro(e, s, 'libreria'); },
    officina(e, s) { for (let i = 0; i < ri(4, 7); i++) muro(e, s, sc(['carrelloAttrezzi', 'generatore', 'bidone', 'bidoneBlu', 'scaffale', 'cassa', 'armadietto']), { suono: 'metallo', storto: 0.15 }); for (let i = 0; i < Math.min(7, ((s.u1 - s.u0) * (s.v1 - s.v0)) / 24); i++) pila(e, s); sparsi(e, s, 'gomma', ri(0, 3), { ix: Math.PI / 2, su: 0.08 }); if (pr(0.5)) { const a = muro(e, s, 'bombola', { suono: 'metallo' }); if (a) a.ogg.gas = 1; } },
    negozio(e, s) { const w = s.u1 - s.u0; for (let u = s.u0 + 1.7; u < s.u1 - 1.2; u += 2.6) for (let v = s.v0 + 1.8; v < s.v1 - 2; v += 1.25) if (pr(0.6)) centro(e, s, 'scaffale', u, v, Math.PI / 2, { suono: 'metallo' }); for (let i = 0; i < 2; i++) muro(e, s, 'scaffale', { suono: 'metallo' }); if (pr(0.7)) muro(e, s, 'scrivania'); if (pr(0.5) && w > 5) muro(e, s, 'carrello', { storto: 0.8, suono: 'metallo' }); sparsi(e, s, 'scatola', ri(1, 5)); sparsi(e, s, 'bottiglia', ri(1, 5)); },
    atrio(e, s) { if (pr(0.7)) muro(e, s, sc(['divano', 'poltrona', 'scrivania'])); if (pr(0.5)) muro(e, s, 'cestino', { suono: 'metallo' }); sparsi(e, s, 'scatola', ri(0, 2)); },
    corridoio(e, s) { const n = Math.floor((s.u1 - s.u0) / 9); for (let i = 0; i < n; i++) if (pr(0.6)) muro(e, s, sc(e.uso === 'ospedale' ? ['sediaRotelle', 'carrelloAttrezzi', 'armadietto'] : ['armadietto', 'sedia', 'cestino', 'scatola']), { storto: 0.3 }); sparsi(e, s, 'scatola', ri(0, 2)); sparsi(e, s, 'bottiglia', ri(0, 2)); },
    scale() {},
  };
  function pila(e, s) { const u = rf(s.u0 + 2, s.u1 - 2), v = rf(s.v0 + 2, s.v1 - 2), t = sc(['cassa', 'cassaMilitare', 'bidone', 'bidoneBlu']), r = rf(-0.3, 0.3); if (centro(e, s, t, u, v, r, { suono: t[0] === 'b' ? 'metallo' : 'legno' }) && t[0] === 'c') { const n = ri(1, 3); const q = M.oggetti[M.oggetti.length - 1], h = MIS[t][1]; for (let i = 1; i < n; i++) ogg(t, q.x, q.y + h * i, q.z, q.r + rf(-0.2, 0.2), { f: s.f }); } }

  for (const s of M.stanze) {
    if (!s) continue; const e = M.edifici[s.ed], y = s.f * H; (STANZE[s.tipo] || STANZE.ripostiglio)(e, s);
    // macerie sotto i buchi e punti dove può comparire del bottino
    if (s.f < e.n && s.f > 0 && s.buco) { const [u, v] = s.buco, sot = stanzaDi[(s.f - 1) * N2 + cel(e, Math.floor(u), Math.floor(v))]; if (sot) { M.stanze[sot].crollo = [u, v, s.buco[2]]; const q = pun(e, u, v); for (let i = 0; i < 3; i++) ogg('cemento', q[0] + rf(-1, 1), y - H + rf(0, 0.1), q[1] + rf(-1, 1), rf(0, 6), { f: s.f - 1, libero: true, s: rf(0.7, 1.5), ix: rf(-0.4, 0.4) }); } }
    if (!['scale', 'corridoio'].includes(s.tipo) && s.f < e.n) for (let t = 0; t < 8; t++) { const u = ri(s.u0, s.u1 - 1), v = ri(s.v0, s.v1 - 1), k = idx(e, s, u, v); if (pav[k] && !blocco[k]) { const q = pun(e, u + 0.5, v + 0.5); M.bottini.push({ x: q[0], y, z: q[1], f: s.f, ed: e.id, zona: s.tipo }); break; } }
    // lampade: poche accese, le altre spente o appese storte
    const cu = Math.floor((s.u0 + s.u1) / 2), cv = Math.floor((s.v0 + s.v1) / 2);
    if (s.f < e.n && pav[(s.f + 1) * N2 + cel(e, cu, cv)] && s.tipo !== 'scale' && s.tipo !== 'corridoio' && pr(0.3)) { const q = pun(e, cu + 0.5, cv + 0.5); ogg('lampadaAppesa', q[0], y + H - 0.25, q[1], rf(0, 6), { f: s.f, libero: true, s: 0.75, ix: rf(-0.1, 0.1) }); }
    if (s.tipo === 'corridoio' && s.f < e.n) for (let u = s.u0 + 4; u < s.u1; u += 9) if (pr(e.uso === 'ospedale' ? 0.6 : 0.33)) { const q = pun(e, u + 0.5, (s.v0 + s.v1) / 2); M.luci.push({ x: q[0], y: y + 2.6, z: q[1], c: e.uso === 'ospedale' ? [0.55, 0.85, 0.75] : pr(0.4) ? [1, 0.16, 0.07] : [1, 0.68, 0.36], p: 1.1, tipo: 'neon', f: s.f, guasta: pr(0.4), r: e.ruota }); }
    if (s.tipo === 'scale' && s.f < e.n && pr(0.45)) { const q = pun(e, s.u0 + 2, 0.5); M.luci.push({ x: q[0], y: y + H / 2 + 2.2, z: q[1], c: [1, 0.25, 0.10], p: 0.8, tipo: 'emergenza', f: s.f, r: e.ruota }); }
  }
  // tetti: impianti, casse, fuochi
  for (const e of M.vis) {
    const y = e.n * H, usa = (u, v) => { const k = e.n * N2 + cel(e, Math.floor(u), Math.floor(v)); return pav[k] && !blocco[k] && !stanzaDi[k] && pav[k + 0]; }; for (let i = 0; i < ri(4, 9); i++) { const u = rf(1.5, e.L - 1.5), v = rf(7, e.P - 1.5); if (!usa(u, v) || !usa(u + 1, v) || !usa(u, v - 1)) continue; const q = pun(e, u, v); ogg(sc(['condizionatore', 'condizionatore', 'cassa', 'bidone', 'contatore']), q[0], y, q[1], Math.PI / 2 * ri(0, 3), { f: e.n, suono: 'metallo' }); }
    for (let t = 0; t < 6; t++) { const u = rf(2, e.L - 2), v = rf(8, e.P - 2); if (usa(u, v)) { const q = pun(e, u, v); M.bottini.push({ x: q[0], y, z: q[1], f: e.n, ed: e.id, zona: 'tetto' }); if (pr(0.35)) { fuoco(q[0] + 1.2, y, q[1], e.n); } break; } }
  }
  function fuoco(x, y, z, f = -1) { ogg('bidoneFuoco', x, y, z, rf(0, 6), { f, suono: 'metallo' }); M.fuochi.push({ x, y: y + 0.86, z, s: 1 }); M.luci.push({ x, y: y + 1.5, z, c: [1, 0.46, 0.14], p: 2.6, tipo: 'fuoco', f: Math.max(0, f) }); }

  // ------------------------------------------------ strade
  for (const p of M.viadotto.piloni) urto(p[0], p[1], 0, 0.8, 1.5, 0, p[2], 'pietra');
  const dentro = (x, z) => x > 1 && z > 1 && x < S - 1 && z < S - 1;
  function libera(x, z, r, hx, hz, soloStrada = false, marg = 0.5) { const c = Math.cos(r), s = Math.sin(r); for (let a = -hz - marg; a <= hz + marg; a += 0.7) for (let b = -hx - marg; b <= hx + marg; b += 0.7) { const X = Math.floor(x + b * c + a * s), Z = Math.floor(z - b * s + a * c); if (!dentro(X, Z)) return false; const k = C(X, Z); if (blocco[k] || edDi[k] || pieno[k] || (soloStrada && !strada(X, Z)) || hT[Z * (S + 1) + X] > 0.25) return false; } return true; }
  function veicolo(t, x, z, r, o = {}) { const d = MIS[t]; if (!libera(x, z, r, d[0] / 2, d[2] / 2, o.strada, 0.5)) return false; const q = ogg(t, x, quota(x, z), z, r, { suono: 'metallo', tinta: ri(0, 7), alto: t === 'berlina' || t === 'utilitaria' || t === 'autoCoperta' ? d[1] * 0.95 : d[1], stretto: 0.97, ...o }); M.veicoli.push(q); return true; }
  const AUTO = ['berlina', 'berlina', 'utilitaria', 'utilitaria', 'furgone', 'autoCoperta'];
  const mezzo = (v, i) => v[i][0] + v[i][1] / 2, P = M.piazza, cx = (P.x0 + P.x1) / 2, cz = (P.z0 + P.z1) / 2; M.partenza = [cx, cz + 6];
  const lontano = (x, z, d) => Math.hypot(x - cx, z - cz) > d;
  for (let k = 0; k < 7; k++) for (const vert of [true, false]) { // auto lungo i marciapiedi e abbandonate in mezzo
    const [a, larg] = (vert ? M.stradeX : M.stradeZ)[k], met = a + larg / 2;
    for (let q = 8; q < S - 8; q += rf(4.5, 13)) { const bordoS = pr(0.62), lato = pr(0.5) ? 1 : -1, off = bordoS ? lato * (larg / 2 - 3 - 1.25) : rf(-larg / 2 + 5, larg / 2 - 5), r0 = (vert ? 0 : Math.PI / 2) + (pr(0.5) ? Math.PI : 0) + (bordoS ? rf(-0.07, 0.07) : rf(-0.9, 0.9)); const x = vert ? met + off : q, z = vert ? q : met + off; if (pr(0.85)) veicolo(sc(AUTO), x, z, r0, { strada: true }); }
    for (let i = 0; i < 5; i++) if (pr(larg > 20 ? 0.9 : 0.3)) { const q = rf(20, S - 20); veicolo('autobus', vert ? met + rf(-2, 2) : q, vert ? q : met + rf(-2, 2), (vert ? 0 : Math.PI / 2) + rf(-0.5, 0.5), { strada: true }); }
    for (let q = 14; q < S - 8; q += 19) for (const l of [-1, 1]) { // lampioni, cestini, idranti
      const off = l * (larg / 2 - 0.8 - 1.6), x = vert ? met + off : q, z = vert ? q : met + off, X = Math.floor(x), Z = Math.floor(z); if (strada(X, Z) || !libera(x, z, 0, 0.3, 0.3)) continue; const r = vert ? (l > 0 ? -Math.PI / 2 : Math.PI / 2) : (l > 0 ? Math.PI : 0); if (pr(0.72)) ogg('lampione', x, quota(x, z), z, r, { suono: 'metallo', s: 1.45, stretto: 0.35, iz: pr(0.16) ? rf(-0.25, 0.25) : 0 });
      const x2 = vert ? x : q + rf(3, 8), z2 = vert ? q + rf(3, 8) : z; if (dentro(x2, z2) && !strada(Math.floor(x2), Math.floor(z2)) && libera(x2, z2, r, 1.3, 0.5) && pr(0.6)) { const t = sc(['cestino', 'panchina', 'idrante', 'sacco', 'sacco', 'quadroStrada', 'bidone']); ogg(t, x2, quota(x2, z2), z2, r, { suono: t === 'sacco' ? 'stoffa' : 'metallo' }); if (t === 'sacco') for (let i = 0; i < 3; i++) ogg('sacco', x2 + rf(-0.9, 0.9), quota(x2, z2), z2 + rf(-0.9, 0.9), rf(0, 6), { libero: true, s: rf(0.8, 1.1) }); }
    }
  }
  for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { // incroci: posti di blocco e fuochi
    const x = mezzo(M.stradeX, i), z = mezzo(M.stradeZ, j); if (!lontano(x, z, 30)) continue;
    if (pr(0.34)) { const v = pr(0.5), l = v ? M.stradeX[i][1] : M.stradeZ[j][1]; for (let q = -l / 2 + 3.4; q < l / 2 - 3; q += 1.75) if (pr(0.7)) { const X = v ? x + q : x + rf(4, 5), Z = v ? z + rf(4, 5) : z + q; if (libera(X, Z, v ? 0 : Math.PI / 2, 0.75, 0.3, false, 0.1)) ogg('barriera', X, quota(X, Z), Z, (v ? 0 : Math.PI / 2) + rf(-0.12, 0.12), { suono: 'pietra' }); } }
    if (pr(0.45)) { const X = x + rf(-5, 5), Z = z + rf(-5, 5); if (libera(X, Z, 0, 0.5, 0.5)) fuoco(X, quota(X, Z), Z); }
  }
  for (let i = 0; i < 620; i++) { // rottami sparsi
    const x = rf(4, S - 4), z = rf(4, S - 4), X = Math.floor(x), Z = Math.floor(z), k = C(X, Z); if (edDi[k] || pieno[k] || blocco[k]) continue; const t = sc(['cemento', 'cemento', 'cemento', 'gomma', 'scatola', 'bottiglia', 'masso', 'sacco', 'tanica', 'tronco']); if (t === 'tronco' && strada(X, Z)) continue; if (t === 'masso' && !libera(x, z, 0, 1, 1)) continue;
    ogg(t, x, quota(x, z) + (t === 'gomma' ? 0.08 : 0), z, rf(0, 6.28), { libero: t !== 'masso', suono: 'pietra', s: t === 'masso' ? rf(0.5, 1) : t === 'cemento' ? rf(0.7, 1.6) : 1, ix: t === 'gomma' ? Math.PI / 2 : t === 'bottiglia' ? Math.PI / 2 : t === 'cemento' ? rf(-0.3, 0.3) : 0 });
  }
  for (const [x, z, r, h] of M.colline) for (let i = 0; i < r * 2.2; i++) { const a = rf(0, 6.283), d = r * Math.sqrt(R()) * 0.85, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (!dentro(X, Z)) continue; const k = C(Math.floor(X), Math.floor(Z)); if (edDi[k] || pieno[k]) continue; const t = sc(['cemento', 'cemento', 'cemento', 'masso', 'gomma', 'tronco']); ogg(t, X, quota(X, Z) - (t === 'masso' ? 0.3 : 0.06), Z, rf(0, 6.28), { libero: true, s: t === 'cemento' ? rf(0.9, 2.4) : t === 'masso' ? rf(0.5, 1) : 0.9, ix: t === 'gomma' ? Math.PI / 2 : rf(-0.5, 0.5), iz: rf(-0.4, 0.4) }); }
  // sul viadotto: auto ferme in coda e bottino
  for (const t of M.viadotto.tratti) for (let x = t.x0 + 4; x < t.x1 - 3; x += rf(5.5, 11)) for (const z of [M.viadotto.z0 + 3, M.viadotto.z1 - 3]) if (pr(0.5)) { const ty = sc(AUTO), d = MIS[ty], r = Math.PI / 2 + rf(-0.35, 0.35); ogg(ty, x, 2 * H, z, r, { f: 2, suono: 'metallo', tinta: ri(0, 7), alto: d[1], stretto: 0.96 }); } else if (pr(0.3)) M.bottini.push({ x, y: 2 * H, z, f: 2, ed: 0, zona: 'viadotto' });
  // erba: cresce su terra, marciapiedi e crepe dell'asfalto
  M.erba = []; for (let i = 0; i < 15000; i++) { const x = rf(1, S - 1), z = rf(1, S - 1), X = Math.floor(x), Z = Math.floor(z), k = C(X, Z); if (edDi[k] || pieno[k]) continue; const t = suolo[k] - 1, d = rum(x * 0.13, z * 0.13), p = t === ST.terra ? 1 : t === ST.asfalto ? (d > 0.66 ? 0.5 : 0.05) : t === ST.pavCemento || t === ST.marciapiede ? (d > 0.58 ? 0.75 : 0.12) : d > 0.5 ? 0.5 : 0.1; if (R() < p) M.erba.push([x, quota(x, z), z, rf(0, 6.28), rf(1.3, 3.2) * (t === ST.asfalto ? 0.7 : 1), ri(0, 2)]); }

  // ------------------------------------------------ piazza dell'evacuazione
  const mil = (t, x, z, r, o) => { const X = cx + x, Z = cz + z; if (libera(X, Z, r, MIS[t][0] / 2, MIS[t][2] / 2, false, 0.1)) return ogg(t, X, quota(X, Z), Z, r, { suono: 'legno', ...o }); };
  M.monumento = { x: cx, z: cz - 8, r: 5.2 }; for (let a = 0; a < 12; a++) urto(cx + Math.cos(a * 0.5236) * 4.4, cz - 8 + Math.sin(a * 0.5236) * 4.4, -a * 0.5236 + Math.PI / 2, 1.25, 0.8, 0, 0.75, 'pietra'); urto(cx, cz - 8, 0, 1.3, 1.3, 0, 5.4, 'pietra');
  for (let a = 0; a < 26; a++) { const t = a / 26 * 6.283, x = Math.cos(t) * 25, z = Math.sin(t) * 24; if (a % 6 === 0 || a % 6 === 1) continue; mil('barriera', x, z, -t + Math.PI / 2, { suono: 'pietra' }); }
  for (const [x, z, r] of [[-12, 12, 0.3], [-14, 13.5, 0.2], [13, 10, -0.4], [15, -14, 1.2], [-15, -13, 0.8]]) { mil('cassaMilitare', x, z, r); if (pr(0.6)) ogg('cassaMilitare', cx + x, 0.3, cz + z, r + 0.2, {}); mil('cassa', x + 2.1, z + 0.5, r + 0.4); }
  mil('generatore', 11, 14, 0.4, { suono: 'metallo' }); fuoco(cx - 6, 0, cz + 4); fuoco(cx + 7.5, 0, cz + 7); veicolo('autobus', cx - 24, cz + 26, 0.55); veicolo('furgone', cx + 20, cz + 20, -0.7); M.tende = [[cx - 17, cz + 4, 0], [cx + 17, cz + 1, Math.PI / 2]]; for (const [x, z, r] of M.tende) { urto(x, z, r, 2.6, 0.12, 0, 2, 'stoffa'); }
  for (let i = 0; i < 9; i++) M.alberi.push({ x: cx + rf(-31, 31), z: cz + sc([-1, 1]) * rf(27, 30), h: rf(5, 8), v: ri(0, 3) });
  // parco: alberi morti, vialetti, stagno asciutto
  { const p = M.parco, mx2 = (p.x0 + p.x1) / 2, mz2 = (p.z0 + p.z1) / 2; for (let z = p.z0; z < p.z1; z++) for (let x = p.x0; x < p.x1; x++) { const d = Math.min(Math.abs(x - mx2 + Math.sin(z * 0.15) * 4), Math.abs(z - mz2 + Math.sin(x * 0.12) * 4)); if (d < 1.8) suolo[C(x, z)] = ST.ghiaia + 1; } for (let i = 0; i < 46; i++) { const x = rf(p.x0 + 2, p.x1 - 2), z = rf(p.z0 + 2, p.z1 - 2); if (suolo[C(Math.floor(x), Math.floor(z))] !== ST.terra + 1) continue; M.alberi.push({ x, z, h: rf(5, 11), v: ri(0, 3) }); } for (let i = 0; i < 10; i++) { const x = mx2 + rf(-28, 28), z = mz2 + Math.sin(x * 0.12) * -4 + sc([-2.6, 2.6]); if (libera(x, z, 0, 1.3, 0.4)) ogg('panchina', x, quota(x, z), z, z > mz2 ? Math.PI : 0, { suono: 'legno' }); } collina(p.x0 + 14, p.z0 + 13, 9, 1.6, 4); collina(p.x1 - 15, p.z1 - 14, 10, 1.9, 8); }
  for (const b of M.isolati) for (let i = 0; i < 5; i++) { const lato = ri(0, 3), t = R(), x = lato < 2 ? b.x0 + (b.x1 - b.x0) * t : lato === 2 ? b.x0 - 1.5 : b.x1 + 1.5, z = lato >= 2 ? b.z0 + (b.z1 - b.z0) * t : lato === 0 ? b.z0 - 1.5 : b.z1 + 1.5; if (pr(0.5) && libera(x, z, 0, 0.5, 0.5)) M.alberi.push({ x, z, h: rf(4, 7.5), v: ri(0, 3) }); }
  // campo militare e scuola
  { const b = M.campo; for (let x = b.x0 + 2; x < b.x1 - 2; x += 1.75) for (const z of [b.z1 - 3, b.z0 + 24]) if (Math.abs(x - (b.x0 + b.x1) / 2) > 3.5 && pr(0.85)) { if (libera(x, z, 0, 0.7, 0.3, false, 0.05)) ogg('barriera', x, 0, z, rf(-0.08, 0.08), { suono: 'pietra' }); } for (let i = 0; i < 26; i++) { const x = rf(b.x0 + 4, b.x1 - 4), z = rf(b.z0 + 27, b.z1 - 6), t = sc(['cassaMilitare', 'cassaMilitare', 'cassa', 'bidone', 'generatore', 'bidoneBlu']); if (libera(x, z, 0, 1.1, 0.8)) { ogg(t, x, 0, z, rf(-0.4, 0.4), { suono: 'legno' }); if (t.startsWith('cassa') && pr(0.5)) ogg(t, x, MIS[t][1], z, rf(-0.4, 0.4), {}); } } fuoco(b.x0 + 34, 0, b.z0 + 32); fuoco(b.x1 - 9, 0, b.z1 - 12); for (let i = 0; i < 3; i++) M.bottini.push({ x: b.x0 + 12 + i * 14, y: 0, z: b.z0 + 40, f: 0, ed: 0, zona: 'militare' }); for (let i = 0; i < 4; i++) veicolo('furgone', b.x0 + 34 + i * 4.2, b.z0 + 12, rf(-0.1, 0.1)); }
  // spazi aperti
  M.container = []; for (const a of M.aperti) {
    const w = a.x1 - a.x0, d = a.z1 - a.z0; if (a.tipo === 'parcheggio') { for (let x = a.x0 + 2.5; x < a.x1 - 2; x += 2.9) for (let z = a.z0 + 3.5; z < a.z1 - 3; z += 8) if (pr(0.55)) veicolo(sc(AUTO), x, z, (pr(0.5) ? 0 : Math.PI) + rf(-0.12, 0.12)); }
    else if (a.tipo === 'deposito') { for (let i = 0; i < 7; i++) { const lun = pr(0.6) ? 6.06 : 12.2, r = pr(0.6) ? 0 : Math.PI / 2, x = rf(a.x0 + 4, a.x1 - 4), z = rf(a.z0 + 4, a.z1 - 4); if (!libera(x, z, r, 1.25, lun / 2, false, 0.8)) continue; const n = ri(1, 2); for (let k = 0; k < n; k++) M.container.push({ x, y: k * 2.6, z, r: r + (k ? rf(-0.05, 0.05) : 0), l: lun, tinta: sc([16, 17, 18, 19, 20, 21, 22]) }); urto(x, z, r, 1.22, lun / 2, 0, n * 2.6, 'metallo'); } for (let i = 0; i < 14; i++) { const x = rf(a.x0 + 2, a.x1 - 2), z = rf(a.z0 + 2, a.z1 - 2), t = sc(['bidone', 'bidoneBlu', 'cassa', 'gomma', 'cassaMilitare']); if (libera(x, z, 0, 0.7, 0.7)) ogg(t, x, quota(x, z), z, rf(0, 6), { suono: 'metallo', libero: t === 'gomma' }); } }
    else if (a.tipo === 'cortile') { for (let i = 0; i < Math.floor(w * d / 60); i++) { const x = rf(a.x0 + 2, a.x1 - 2), z = rf(a.z0 + 2, a.z1 - 2); if (libera(x, z, 0, 0.6, 0.6)) M.alberi.push({ x, z, h: rf(5, 9), v: ri(0, 3) }); } }
    M.bottini.push({ x: a.x0 + w / 2 + rf(-3, 3), y: 0, z: a.z0 + d / 2 + rf(-3, 3), f: 0, ed: 0, zona: 'aperto', terra: true });
  }
  for (const a of M.alberi) if (dentro(a.x, a.z)) { a.y = quota(a.x, a.z); urto(a.x, a.z, 0, 0.16, 0.16, a.y, a.y + 4, 'legno'); }
   // confine: container e blocchi alla fine delle strade, macerie sul resto
  for (let k = 0; k < 4; k++) for (let q = 3; q < S - 3; q += rf(5.5, 7.5)) { const r = k < 2 ? 0 : Math.PI / 2, o = rf(0.6, 1.4), x = k === 0 ? o : k === 1 ? S - o : q, z = k === 2 ? o : k === 3 ? S - o : q; if (pr(0.42)) { const n = pr(0.5) ? 2 : 1; for (let i = 0; i < n; i++) M.container.push({ x, y: i * 2.6 - 0.12, z, r: r + rf(-0.06, 0.06), l: 6.06, tinta: sc([16, 17, 18, 19, 20, 21, 22]) }); } else collina(x, z, rf(3.6, 5), rf(1.8, 3.2), k * 90 + q); }

  // insegne sopra le vetrine, scritte sui muri, sangue a terra
  M.scritte = []; const INS = ['FARMACIA', 'ALIMENTARI', 'BAR SPORT', 'FERRAMENTA', 'PANE E DOLCI', 'LIBRERIA', 'ELETTRONICA', 'ABBIGLIAMENTO', 'OTTICA', 'TABACCHI', 'BARBIERE', 'LAVANDERIA', 'OROLOGERIA', 'PIZZERIA', 'MACELLERIA', 'HOTEL CENTRALE'], VER = ['NON ENTRARE', 'VIVI DENTRO', 'ZONA INFETTA', 'DIO VI SALVI', 'ACQUA AL 3° PIANO', 'SONO SULLE SCALE', 'PUNTO DI RACCOLTA', 'TETTO SICURO', 'NESSUNO TORNA', 'STATE IN ALTO'];
  for (const e of M.edifici) { if (!e) continue; const lung = e.ruota ? e.d : e.w; if (e.negozi) for (let u = 3; u < lung - 3; u += 6) if (pr(0.7)) M.scritte.push({ e: e.id, u, y: 2.95, w: 4.6, h: 0.62, testo: sc(INS), insegna: true }); if (pr(0.4) && e.n < 12) M.scritte.push({ e: e.id, u: rf(3, lung - 3), y: 1.5, w: rf(2.2, 3.4), h: 0.6, testo: sc(VER), insegna: false }); }
  M.macchie = []; for (let i = 0; i < 520; i++) { const x = rf(3, S - 3), z = rf(3, S - 3), k = C(Math.floor(x), Math.floor(z)); if (pieno[k]) continue; if (edDi[k]) { const e = M.edifici[edDi[k]], f = ri(0, e.n - 1); if (pav[f * N2 + k] && !blocco[f * N2 + k]) M.macchie.push([x, f * H, z, rf(0.5, 1.5), rf(0, 6.28), ri(0, 3)]); } else if (hT[Math.floor(z) * (S + 1) + Math.floor(x)] < 0.02 && hT[Math.ceil(z) * (S + 1) + Math.ceil(x)] < 0.02) M.macchie.push([x, quota(x, z), z, rf(0.6, 2.2), rf(0, 6.28), ri(0, 3)]); }
  M.quotaBase = quota;
}
