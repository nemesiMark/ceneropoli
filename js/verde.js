// Mette nella città alberi, erba, foglie secche e piante basse (modelli di assets/esterni). È solo aspetto: ingombri e percorsi restano quelli di mappa.js.
// I punti degli alberi li sceglie la mappa (M.alberi). Qui si decide che albero cresce in ogni punto e che cosa cresce attorno.
import { S, H, N2, B, caso, rum } from './mappa.js';
import { ST } from './strati.js';
const PI = Math.PI, ALTO = { platano1: 10, platano2: 8, tiglio1: 9, tiglio2: 6, leccio1: 8, leccio2: 5.2, pino: 12, morto1: 7.5, morto2: 5, cipresso: 8.5 };
const SPECIE = { platano: ['platano1', 'platano2'], tiglio: ['tiglio1', 'tiglio2'], leccio: ['leccio1', 'leccio2'], pino: ['pino'], cipresso: ['cipresso'], morto: ['morto1', 'morto2'] }, CADUCHE = { platano: 1, tiglio: 1 };
export function verde(M, info) { // info: i modelli di esterni.json
  const R = caso(9041), rf = (a, b) => a + R() * (b - a), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), sc = (l) => l[Math.floor(R() * l.length)], pr = (p) => R() < p, giro = () => R() * 2 * PI, ha = (t) => !!info[t], quota = M.quotaBase;
  const { edDi, suolo, pav, pieno } = M, C = (x, z) => Math.floor(z) * S + Math.floor(x), fuori = (x, z) => x < 1 || z < 1 || x > S - 1 || z > S - 1, tra = (a, x, z, m = 0) => x > a.x0 + m && x < a.x1 - m && z > a.z0 + m && z < a.z1 - m, dato = (x, z) => suolo[C(x, z)] - 1;
  const metti = (t, x, y, z, r, s, o) => { if (ha(t)) M.oggetti.push({ t, x, y, z, r, s, f: -1, ...o }); };
  // un palazzo, o l'impalcato del viadotto, che occupa la cella all'altezza y
  const muro = (x, z, y) => { if (fuori(x, z)) return false; const c = C(x, z), f = Math.floor(y / H); return pieno[c] > f || (edDi[c] && M.edifici[edDi[c]].n > f) || (!edDi[c] && f > 0 && f < 4 && pav[f * N2 + c] > 0); };

  // ------------------------------------------------ alberi
  const viali = {}, giardini = [M.parco, ...M.aperti.filter((a) => a.tipo === 'cortile'), M.cortileScuola];
  const via = (x, z) => { for (const [k, l, v] of [['x', M.stradeX, x], ['z', M.stradeZ, z]]) for (let i = 0; i < l.length; i++) if (v >= l[i][0] - 0.1 && v <= l[i][0] + l[i][1] + 0.1) return (viali[k + i] ??= sc(['tiglio', 'tiglio', 'platano', 'leccio', 'tiglio'])); };
  const nelParco = (a) => { const n = rum(a.x * 0.06 + 3, a.z * 0.06); return pr(0.11) ? 'morto' : n > 0.46 ? sc(['pino', 'pino', 'pino', 'cipresso', 'leccio']) : n > 0.31 ? sc(['platano', 'platano', 'tiglio']) : sc(['tiglio', 'leccio', 'platano']); };
  const scegli = (a) => tra(M.parco, a.x, a.z) ? nelParco(a) : tra(M.piazza, a.x, a.z, -1) ? (pr(0.12) ? 'morto' : 'platano') : M.aperti.some((q) => tra(q, a.x, a.z)) ? sc(['leccio', 'tiglio', 'morto', 'platano', 'cipresso', 'pino']) : tra(M.cortileScuola, a.x, a.z, -2) ? 'tiglio' : pr(0.09) ? 'morto' : via(a.x, a.z) || 'tiglio';
  // distanza del primo muro attorno a un albero, piano per piano e in 16 direzioni; poi quanto la chioma ci entra, con il modello girato di j sedicesimi di giro
  const attorno = (a) => Array.from({ length: 5 }, (_, p) => Array.from({ length: 16 }, (_, k) => { const c = Math.cos(k * PI / 8), q = Math.sin(k * PI / 8); for (let d = 0.6; d < 7.4; d += 0.4) if (muro(a.x + c * d, a.z + q * d, (p + 0.5) * H)) return d; return 99; }));
  const invade = (a, D, sag, s, j) => { let male = 0; for (let f = 1; f < 8; f++) { const l = D[Math.min(4, Math.floor((a.y + (f + 0.5) * sag.y * s) / H))]; for (let k = 0; k < 16; k++) { const e = sag.r[f][(k + j) % 16] * 0.1 * s - l[k]; if (e > 0) male += e * e; } } return male; };
  for (const a of M.alberi) {
    if (a.y === undefined) continue; const sp = scegli(a), prova = [...(pr(0.45) ? [...SPECIE[sp]].reverse() : SPECIE[sp]), ...(CADUCHE[sp] ? ['tiglio2'] : sp === 'leccio' ? ['leccio2'] : []), 'cipresso'], giri = Array.from({ length: 16 }, (_, i) => i).sort(() => R() - 0.5), D = attorno(a); let meglio = null;
    prova.forEach((t, n) => { const m = info[t]; if (!m?.sag) return; const s0 = a.h / ALTO[t]; if (n < SPECIE[sp].length && s0 > 1.32) return; const s = Math.min(1.25, Math.max(0.74, s0)) * rf(0.96, 1.04); for (const k of [1, 0.86]) for (const j of giri) { const q = Math.max(0.68, s * k), v = invade(a, D, m.sag, q, j) + n * 0.45 + (t === 'cipresso' && sp !== 'cipresso' ? 3 : 0) + (1 - k) * 2 + Math.abs(q * ALTO[t] - a.h) * 0.12; if (!meglio || v < meglio.v - 1e-6) meglio = { v, t, s: q, j }; } });
    const t = sp === 'morto' && pr(0.3) ? 'morto2' : meglio?.t || 'tiglio2', s = t === 'morto2' ? rf(0.85, 1.3) : meglio?.s || 0.8; a.sp = t; a.s = s; metti(t, a.x, a.y - 0.05, a.z, (meglio?.j || 0) * PI / 8, s, { ix: rf(-0.018, 0.018), iz: rf(-0.018, 0.018) });
    // sotto la chioma: foglie cadute, edera, ortiche
    const raggio = Math.min(4.2, (info[t]?.dim[0] || 4) * 0.42 * s), morbido = dato(a.x, a.z) === ST.terra, spoglio = /^(platano|tiglio)/.test(t);
    if (spoglio) for (let i = Math.round(raggio * raggio * (morbido ? 0.85 : 0.55)); i--;) foglia(a.x, a.z, Math.sqrt(R()) * raggio * 1.15);
    if (morbido && pr(0.4)) for (let i = ri(2, 5); i--;) { const g = giro(), d = rf(0.55, 1.7); bassa('pervinca', a.x + Math.cos(g) * d, a.z + Math.sin(g) * d, rf(0.75, 1.15)); }
    if (morbido) for (let i = ri(1, 4); i--;) { const g = giro(), d = rf(0.3, 0.9); bassa(sc(['erba', 'erba', 'erbaAlta']), a.x + Math.cos(g) * d, a.z + Math.sin(g) * d, rf(0.6, 1)); }
  }

  // ------------------------------------------------ piante basse e foglie a terra
  function libero(x, z) { if (fuori(x, z)) return false; const c = C(x, z); return !edDi[c] && !pieno[c]; }
  function bassa(t, x, z, s) { if (libero(x, z)) metti(t, x, quota(x, z) - 0.01, z, giro(), s); }
  function piana(x, z, r) { const y = quota(x, z); for (const [i, j] of [[r, r], [-r, r], [r, -r], [-r, -r], [r, 0], [-r, 0], [0, r], [0, -r]]) if (!libero(x + i, z + j) || Math.abs(quota(x + i, z + j) - y) > 0.012) return false; return true; }
  function foglia(x0, z0, d, stretto = false) { const g = giro(), x = x0 + Math.cos(g) * d, z = z0 + Math.sin(g) * d, s = rf(0.7, 1.25); if (piana(x, z, 0.62 * s)) metti(stretto ? 'foglie3' : sc(['foglie1', 'foglie2', 'foglie4', 'foglie3']), x, quota(x, z) + 0.006 + R() * 0.006, z, giro(), s); }

  // l'erba scelta dalla mappa: la specie dipende da dove cresce
  const TERRA = ['erba', 'erba', 'erba', 'erbaAlta', 'erbaAlta', 'erbaccia'], STRADA = ['erbaccia', 'erbaccia', 'erbaccia', 'erba', 'erba'];
  for (const [x, y, z, r, s] of M.erba) { const tetto = y > quota(x, z) + 1, t = !tetto && dato(x, z) === ST.terra ? sc(TERRA) : sc(STRADA); metti(t, x, y, z, r, s * (t === 'erbaAlta' ? 0.36 : 0.42)); }
  // prati e incolto nei giardini
  for (const g of giardini) for (let z = g.z0 + 0.8; z < g.z1 - 0.6; z += 1.45) for (let x = g.x0 + 0.8; x < g.x1 - 0.6; x += 1.45) {
    const X = x + rf(-0.55, 0.55), Z = z + rf(-0.55, 0.55); if (!libero(X, Z) || dato(X, Z) !== ST.terra) continue; const n = rum(X * 0.16, Z * 0.16 + 9), m = rum(X * 0.45 + 5, Z * 0.45); if (n + m * 0.5 < 0.42) continue; // chiazze nude
    if (n > 0.72 && m > 0.4) bassa(m > 0.74 ? 'ortica' : 'pratoSecco', X, Z, rf(0.8, 1.2)); else bassa(n > 0.5 && pr(0.35) ? 'pratoSecco' : 'prato', X, Z, rf(0.85, 1.2)); if (pr(0.05)) bassa('erbaAlta', X, Z, rf(0.6, 1.05));
  }
  // crepe e spigoli: dove il palazzo tocca il marciapiede e dove il marciapiede tocca la strada nasce sempre qualcosa
  const chiuso = (t) => t === B.MURO || t === B.FINESTRA || t === B.SARACINESCA || t === B.ASSI;
  for (let z = 2; z < S - 2; z++) for (let x = 2; x < S - 2; x++) {
    const c = z * S + x; if (edDi[c] || pieno[c]) continue; const n = rum(x * 0.11 + 40, z * 0.11);
    for (const [dx, dz, w] of [[1, 0, () => M.mx[c + 1]], [-1, 0, () => M.mx[c]], [0, 1, () => M.mz[c + S]], [0, -1, () => M.mz[c]]]) {
      const q = c + dx + dz * S, casa = edDi[q] || pieno[q];
      if (casa) { if (!(pieno[q] || chiuso(w())) || !pr(n > 0.55 ? 0.42 : 0.10)) continue; const u = R(), d = 0.94 - R() * 0.10, X = x + (dx ? (dx > 0 ? d : 1 - d) : u), Z = z + (dz ? (dz > 0 ? d : 1 - d) : u), t = pr(0.09) ? 'ortica' : sc(['erbaccia', 'erba', 'erba', 'erbaccia', 'erbaAlta']); bassa(t, X, Z, t === 'ortica' ? rf(0.6, 1) : t === 'erbaAlta' ? rf(0.45, 0.8) : rf(0.5, 1.05)); }
      else if (suolo[c] === ST.asfalto + 1 && suolo[q] === ST.marciapiede + 1) { if (pr(n > 0.55 ? 0.20 : 0.05)) { const u = R(); bassa(sc(['erbaccia', 'erba', 'erbaccia']), x + (dx ? (dx > 0 ? 0.93 : 0.07) : u), z + (dz ? (dz > 0 ? 0.93 : 0.07) : u), rf(0.5, 0.95)); } if (pr(0.05)) foglia(x + 0.5 - dx * 0.2, z + 0.5 - dz * 0.2, 0, true); } // il vento ammucchia le foglie contro il cordolo
    }
  }
  // cespugli tra le macerie: sono le prime piante che tornano
  for (const [x, z, r, h] of M.colline) if (h > 0.9 && pr(0.4)) for (let i = ri(1, 2); i--;) { const g = giro(), d = rf(0.35, 0.8) * r; bassa(sc(['cespuglioSecco', 'cespuglioSecco', 'cespuglio', 'ortica']), x + Math.cos(g) * d, z + Math.sin(g) * d, rf(0.45, 0.85)); }

  // varianti per le piante già posate da arredi.js e fuori.js
  const ALTRE = { cespuglio: ['cespuglio', 'cespuglio', 'cespuglioSecco'], felce: ['felce', 'felce2'], rampicante: ['rampicante', 'rampicante2'] };
  for (const o of M.oggetti) { const l = o.f < 0 && ALTRE[o.t]; if (l) { const t = sc(l); if (ha(t)) o.t = t; } }
}
