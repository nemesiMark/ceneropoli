// Riempie la città: mobili nelle stanze, veicoli e oggetti in strada, luci, bottino, scritte.
// Riceve la mappa già costruita e aggiunge solo elenchi: la geometria nasce altrove.
import { ST } from './strati.js';
import { MIS } from './misure.js';
import { S, H, N2, B, rum, inStrada } from './mappa.js';
import { creaStanze } from './stanze.js';
import { creaFuori } from './fuori.js';
import { torrette } from './vedette.js';
import { resti } from './resti.js';
import { lato, latoV } from './lati.js';
const VARIANTI = { quadroPaese: 4, quadroRitratto: 3, quadroFiori: 2, fotoFamiglia: 5, cuscini: 3 }; // quante versioni ha ogni oggetto (quadroPaese, quadroPaese2, …): le preparano strumenti/mobili-quadri.mjs e mobili.mjs

export function ARREDI(M, { R, ri, rf, sc, pr, aParte }) {
  const { cel, pun, bu, bv, C, collina } = M.fn, { pav, blocco, suolo, hT, edDi, pieno, stanzaDi } = M;
  const quota = (x, z) => { const i = Math.min(S - 1, Math.max(0, Math.floor(x))), j = Math.min(S - 1, Math.max(0, Math.floor(z))), u = x - i, v = z - j, k = j * (S + 1) + i, giu = M.giu(j * S + i); let a = hT[k], b = hT[k + 1], c = hT[k + S + 1], d = hT[k + S + 2]; if (a + b + c + d === 0) return giu ? -0.12 : 0; if (giu) { a = inStrada(a); b = inStrada(b); c = inStrada(c); d = inStrada(d); } return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v; };
  const strada = (x, z) => suolo[z * S + x] === ST.asfalto + 1; M.strada = strada;

  // un oggetto con il suo ingombro; «libero» = si attraversa
  function ogg(t, x, y, z, r = 0, o = {}) {
    const d = o.mis || MIS[t], s = o.s || 1, q = { t, x, y, z, r, s, ix: o.ix || 0, iz: o.iz || 0, f: o.f ?? -1, tinta: o.tinta || 0 }; M.oggetti.push(q); if (o.libero) return q;
    const k = s / 2 * (o.stretto || 1), v = d.length > 3, cx = v ? (d[3] + d[0] / 2) * s : 0, cz = v ? (d[5] + d[2] / 2) * s : 0, y0 = v ? y + d[4] * s : y, c = Math.cos(r), n = Math.sin(r); // le misure con sei numeri hanno anche lo scostamento del centro
    urto(x + cx * c + cz * n, z - cx * n + cz * c, r, d[0] * k, d[2] * k, y0, y0 + (o.alto || d[1] * s), o.suono, q); return q;
  }
  function urto(x, z, r, hx, hz, y0, y1, suono = 'legno', di = null) {
    const c = Math.cos(r), s = Math.sin(r), u = { x, z, c, s, hx, hz, y0, y1, suono, di }; M.urti.push(u); if (di) di.urto = u;
    if (y1 - y0 < 0.35) return u; const f = Math.max(0, Math.floor((y0 + 0.6) / H)), g = 0.22, rr = Math.hypot(hx, hz) + 1;
    for (let j = Math.floor(z - rr); j <= z + rr; j++) for (let i = Math.floor(x - rr); i <= x + rr; i++) { if (i < 0 || j < 0 || i >= S || j >= S) continue; const dx = i + 0.5 - x, dz = j + 0.5 - z; if (Math.abs(dx * c - dz * s) < hx + g && Math.abs(dx * s + dz * c) < hz + g) blocco[f * N2 + j * S + i] = 1; }
    return u;
  }
  M.urto = urto;
  // tenda dell'ospedale da campo: chiusa su tre lati, si entra dal davanti
  M.tende = []; const tendone = (x, z, r) => { const c = Math.cos(r), s = Math.sin(r); M.tende.push([x, z, r]); ogg('tendaCampo', x, quota(x, z), z, r, { libero: true }); urto(x, z, r, 2.6, 0.12, 0, 2, 'stoffa'); for (const l of [-2.6, 2.6]) urto(x + l * c + 1.3 * s, z - l * s + 1.3 * c, r, 0.08, 1.2, 0, 2, 'stoffa'); };

  creaStanze(M, { ogg, urto }); // interni dei palazzi

  // tetti: impianti, casse, fuochi
  aParte(1201, 1724, () => { for (const e of M.vis) {
    const y = e.n * H, usa = (u, v) => { const k = e.n * N2 + cel(e, Math.floor(u), Math.floor(v)); return pav[k] && !blocco[k] && !stanzaDi[k] && pav[k + 0]; }; for (let i = 0; i < ri(4, 9); i++) { const u = rf(1.5, e.L - 1.5), v = rf(7, e.P - 1.5); if (!usa(u, v) || !usa(u + 1, v) || !usa(u, v - 1)) continue; const q = pun(e, u, v); ogg(sc(['condizionatore', 'condizionatore', 'cassa', 'bidone', 'contatore']), q[0], y, q[1], Math.PI / 2 * ri(0, 3), { f: e.n, suono: 'metallo' }); }
    for (let t = 0; t < 6; t++) { const u = rf(2, e.L - 2), v = rf(8, e.P - 2); if (usa(u, v)) { const q = pun(e, u, v); M.bottini.push({ x: q[0], y, z: q[1], f: e.n, ed: e.id, zona: 'tetto' }); if (pr(0.35)) { fuoco(q[0] + 1.2, y, q[1], e.n); } break; } }
  } });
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
    const x = rf(4, S - 4), z = rf(4, S - 4), X = Math.floor(x), Z = Math.floor(z), k = C(X, Z); if (edDi[k] || pieno[k] || blocco[k]) continue; const t = sc(['cementoA', 'cementoB', 'cementoC', 'cementoC', 'mattoni', 'calcinacci', 'gomma', 'scatola', 'bottiglia', 'masso', 'sacco', 'tanica', 'tronco', 'fogli']); if (t === 'tronco' && strada(X, Z)) continue; if (t === 'masso' && !libera(x, z, 0, 1, 1)) continue;
    ogg(t, x, quota(x, z) + (t === 'gomma' ? 0.08 : 0), z, rf(0, 6.28), { libero: t !== 'masso', suono: 'pietra', s: t === 'masso' ? rf(0.5, 1) : t.startsWith('cemento') ? rf(0.4, 0.9) : 1, ix: t === 'gomma' || t === 'bottiglia' ? Math.PI / 2 : t.startsWith('cemento') ? rf(-0.1, 0.1) : 0 });
  }
  for (const [x, z, r, , fatto] of M.colline) for (let i = 0; i < r * 2.2; i++) { const a = rf(0, 6.283), d = r * Math.sqrt(R()) * 0.85, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (!dentro(X, Z)) continue; const k = C(Math.floor(X), Math.floor(Z)); if (edDi[k] || pieno[k]) continue; const t = sc(['cementoA', 'cementoA', 'cementoB', 'cementoB', 'cementoC', 'cementoC', 'mattoni', 'calcinacci', 'masso', 'lastrone', 'trave', 'putrella', 'gomma', 'tronco']), piano = t === 'calcinacci' || t === 'mattoni'; ogg(t, X, quota(X, Z) - (t === 'masso' || t === 'lastrone' ? 0.3 : piano ? 0.02 : 0.08), Z, rf(0, 6.28), { libero: true, s: t.startsWith('cemento') ? rf(0.6, 1.3) : t === 'masso' || t === 'lastrone' ? rf(0.5, 0.9) : 0.9, ix: t === 'gomma' ? Math.PI / 2 : piano ? rf(-0.2, 0.2) : rf(-0.4, 0.4), iz: piano ? rf(-0.2, 0.2) : rf(-0.3, 0.3) }); if (fatto) M.oggetti.pop(); } // i cumuli di Blender hanno già i loro pezzi
  // sul viadotto: auto ferme in coda e bottino
  for (const t of M.viadotto.tratti) for (let x = t.x0 + 4; x < t.x1 - 3; x += rf(5.5, 11)) for (const z of [M.viadotto.z0 + 3, M.viadotto.z1 - 3]) if (pr(0.5)) { const ty = sc(AUTO), d = MIS[ty], r = Math.PI / 2 + rf(-0.35, 0.35); ogg(ty, x, 2 * H, z, r, { f: 2, suono: 'metallo', tinta: ri(0, 7), alto: d[1], stretto: 0.96 }); } else if (pr(0.3)) M.bottini.push({ x, y: 2 * H, z, f: 2, ed: 0, zona: 'viadotto' });
  // erba: cresce su terra, marciapiedi e crepe dell'asfalto
  M.erba = []; for (let i = 0; i < 15000; i++) { const x = rf(1, S - 1), z = rf(1, S - 1), X = Math.floor(x), Z = Math.floor(z), k = C(X, Z); if (edDi[k] || pieno[k]) continue; const t = suolo[k] - 1, d = rum(x * 0.13, z * 0.13), p = t === ST.terra ? 1 : t === ST.asfalto ? (d > 0.66 ? 0.5 : 0.05) : t === ST.pavCemento || t === ST.marciapiede ? (d > 0.58 ? 0.75 : 0.12) : d > 0.5 ? 0.5 : 0.1; if (R() < p) M.erba.push([x, quota(x, z), z, rf(0, 6.28), rf(1.3, 3.2) * (t === ST.asfalto ? 0.7 : 1), ri(0, 2)]); }

  // ------------------------------------------------ piazza dell'evacuazione
  const mil = (t, x, z, r, o) => { const X = cx + x, Z = cz + z; if (libera(X, Z, r, MIS[t][0] / 2, MIS[t][2] / 2, false, 0.1)) return ogg(t, X, quota(X, Z), Z, r, { suono: 'legno', ...o }); };
  M.monumento = { x: cx, z: cz - 8, r: 5.2 }; for (let a = 0; a < 12; a++) urto(cx + Math.cos(a * 0.5236) * 4.4, cz - 8 + Math.sin(a * 0.5236) * 4.4, -a * 0.5236 + Math.PI / 2, 1.25, 0.8, 0, 0.75, 'pietra'); urto(cx, cz - 8, 0, 1.3, 1.3, 0, 5.4, 'pietra');
  for (let a = 0; a < 26; a++) { const t = a / 26 * 6.283, x = Math.cos(t) * 25, z = Math.sin(t) * 24; if (a % 6 === 0 || a % 6 === 1) continue; mil('barriera', x, z, -t + Math.PI / 2, { suono: 'pietra' }); }
  for (const [x, z, r] of [[-12, 12, 0.3], [-14, 13.5, 0.2], [13, 10, -0.4], [15, -14, 1.2], [-15, -13, 0.8]]) { mil('cassaMilitare', x, z, r); if (pr(0.6)) ogg('cassaMilitare', cx + x, 0.3, cz + z, r + 0.2, {}); mil('cassa', x + 2.1, z + 0.5, r + 0.4); }
  mil('generatore', 11, 14, 0.4, { suono: 'metallo' }); fuoco(cx - 6, 0, cz + 4); fuoco(cx + 7.5, 0, cz + 7); veicolo('autobus', cx - 24, cz + 26, 0.55); veicolo('furgone', cx + 20, cz + 20, -0.7); tendone(cx - 17, cz + 4.4, 0); tendone(cx + 19.7, cz + 1, -Math.PI / 2);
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
  M.vedette = []; const fuoriCasa = creaFuori(M, { ogg, urto, quota, strada, dentro, fuoco, veicolo, tendone }); fuoriCasa.luoghi();
  for (const a of M.alberi) if (dentro(a.x, a.z)) { a.y = quota(a.x, a.z); urto(a.x, a.z, 0, 0.19, 0.19, a.y, a.y + 4, 'legno'); }
   // confine: container e blocchi alla fine delle strade, macerie sul resto
  for (let k = 0; k < 4; k++) for (let q = 3; q < S - 3; q += rf(5.5, 7.5)) { const r = k < 2 ? 0 : Math.PI / 2, o = rf(0.6, 1.4), x = k === 0 ? o : k === 1 ? S - o : q, z = k === 2 ? o : k === 3 ? S - o : q; if (pr(0.42)) { const n = pr(0.5) ? 2 : 1; for (let i = 0; i < n; i++) M.container.push({ x, y: i * 2.6 - 0.12, z, r: r + rf(-0.06, 0.06), l: 6.06, tinta: sc([16, 17, 18, 19, 20, 21, 22]) }); } else collina(x, z, rf(3.6, 5), rf(1.8, 3.2), k * 90 + q); }

  // insegne sopra le vetrine, scritte sui muri, sangue a terra
  M.scritte = []; const INS = ['FARMACIA', 'ALIMENTARI', 'BAR SPORT', 'FERRAMENTA', 'PANE E DOLCI', 'LIBRERIA', 'ELETTRONICA', 'ABBIGLIAMENTO', 'OTTICA', 'TABACCHI', 'BARBIERE', 'LAVANDERIA', 'OROLOGERIA', 'PIZZERIA', 'MACELLERIA'], VER = ['NON ENTRARE', 'VIVI DENTRO', 'ZONA INFETTA', 'DIO VI SALVI', 'ACQUA AL 3° PIANO', 'SONO SULLE SCALE', 'PUNTO DI RACCOLTA', 'TETTO SICURO', 'NESSUNO TORNA', 'STATE IN ALTO'];
  const vetrine = (e) => { const o = pun(e, 0, e.P), a = pun(e, 1, e.P), b = pun(e, 0, e.P + 1); return M.vetrine.filter((v) => v.e === e.id && Math.abs((v.x - o[0]) * (b[0] - o[0]) + (v.z - o[1]) * (b[1] - o[1])) < 0.1).map((v) => ({ u: (v.x - o[0]) * (a[0] - o[0]) + (v.z - o[1]) * (a[1] - o[1]), w: Math.min(4.6, v.w - 0.8) })); }; // quelle della facciata principale, con la larghezza dell'insegna
  const insegna = (e, u, w, testo) => M.scritte.push({ e: e.id, u, y: 2.95, w, h: 0.62 * w / 4.6, testo, insegna: true });
  for (const e of M.edifici) { if (!e) continue; const lung = e.ruota ? e.d : e.w; if (e.negozi && !e.aperto) { const l = vetrine(e); for (let u = 3, q = ri(0, 14); u < lung - 3; u += 6) if (pr(0.7)) { const testo = INS[(q += 7) % 15], v = l.find((o) => Math.abs(o.u - u) < 3); if (v) insegna(e, v.u, v.w, testo); } } if (pr(0.4) && e.n < 12) M.scritte.push({ e: e.id, u: rf(3, lung - 3), y: 1.5, w: rf(2.2, 3.4), h: 0.6, testo: sc(VER), insegna: false }); }
  for (const s of M.stanze) if (s?.negozio && s.v1 === M.edifici[s.ed].P) { const e = M.edifici[s.ed], c = (s.u0 + s.u1) / 2, v = vetrine(e).filter((o) => o.u > s.u0 && o.u < s.u1).sort((a, b) => Math.abs(a.u - c) - Math.abs(b.u - c))[0]; insegna(e, v ? v.u : c, Math.min(v ? v.w : 4.6, s.u1 - s.u0 - 0.7), s.negozio); } // l'insegna dice che cosa si vende dentro
  const NOMI = { albergo: ['HOTEL CENTRALE', 'ALBERGO ROMA', 'PENSIONE AURORA', 'GRAND HOTEL EUROPA', 'HOTEL MIRAVALLE', 'ALBERGO DEL PONTE'], ospedale: ['OSPEDALE CIVILE'], scuola: ['SCUOLA MEDIA'], fabbrica: ['OFFICINE MECCANICHE'] }, usati = {}; for (const e of M.vis) { const l = NOMI[e.uso]; if (!l || e.n < 2) continue; const i = usati[e.uso] = (usati[e.uso] ?? -1) + 1, k = latoV(e, true), o = lato(e, k); let u = e.L / 2, f = 2; ricerca: for (const g of [2, 3, 4]) for (const d of [0, 3, -3, 6, -6, 9, -9]) { const q = e.L / 2 + d, t = o.metri(...pun(e, q, e.P)); if (g > Math.max(2, e.n - 1) || q < 3.4 || q > e.L - 3.4 || M.colpita(e, k, t - 3.4, t + 3.4, g - 1, g)) continue; u = q; f = g; break ricerca; } M.scritte.push({ e: e.id, u, y: e.n === 2 ? 7.12 : f * H, w: 6.4, h: 0.86, testo: l[i % l.length], insegna: true }); } // tra due piani, lontano dagli squarci
  M.macchie = []; for (let i = 0; i < 520; i++) { const x = rf(3, S - 3), z = rf(3, S - 3), k = C(Math.floor(x), Math.floor(z)); if (pieno[k]) continue; if (edDi[k]) { const e = M.edifici[edDi[k]], f = ri(0, e.n - 1); if (pav[f * N2 + k] && !blocco[f * N2 + k]) M.macchie.push([x, f * H, z, rf(0.5, 1.5), rf(0, 6.28), ri(0, 3)]); } else if (hT[Math.floor(z) * (S + 1) + Math.floor(x)] < 0.02 && hT[Math.ceil(z) * (S + 1) + Math.ceil(x)] < 0.02) M.macchie.push([x, quota(x, z), z, rf(0.6, 2.2), rf(0, 6.28), ri(0, 3)]); }
  fuoriCasa.facciate(); torrette(M, { quota, strada, ogg, urto }); resti(M, { ogg, quota });
  // quadri, foto e cuscini: più versioni con la stessa misura. Le stanze si riempiono una alla volta, quindi contando le copie due vicine non sono mai uguali
  const conta = {}; for (const o of M.oggetti) { const n = VARIANTI[o.t]; if (!n) continue; const k = (conta[o.t] = (conta[o.t] ?? -1) + 1) % n; if (k) o.t += k + 1; }
  M.quotaBase = quota;
}
