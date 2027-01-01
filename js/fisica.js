// Urti col mondo: su cosa si poggia un corpo, che cosa lo ferma, dove finisce un raggio (spari e sguardi).
import { S, H, N2, LIV, B } from './mappa.js';
import { PEZZI } from './geometria.js';
import { quotaSup } from './navigazione.js';
import { ST } from './strati.js';

// parti piene di ogni bordo, dal basso in alto: una lista per i corpi e una per i raggi
const CORPI = [], RAGGI = []; for (const t of Object.values(B)) CORPI[t] = RAGGI[t] = PEZZI[t] || [];
CORPI[B.ASSI] = [[0, H]]; RAGGI[B.ASSI] = [[0, 0.9], [0.92, 1.09], [1.36, 1.54], [1.81, 1.99], [2.4, H]]; CORPI[B.ROTTO] = [[0, 0.32], [2.4, H]]; RAGGI[B.ROTTO] = [[0, 0.35], [2.6, H]]; CORPI[B.RINGHIERA] = [[0, 1.04]]; CORPI[B.RAMPA] = [[0, H]]; CORPI[B.RETE] = [[0, 2.2]]; CORPI[B.ANTA] = RAGGI[B.ANTA] = [[0, 2.05]];
const SOTTILE = new Uint8Array(16); for (const t of [B.RINGHIERA, B.RETE, B.ANTA, B.RAMPA]) SOTTILE[t] = 1; // spessi pochi centimetri, non come un muro
// rumore di un pavimento, dallo strato
const SUONO = {}; for (const [k, l] of Object.entries({ asfalto: ['asfalto', 'marciapiede', 'cemento', 'pavCemento', 'pannelli', 'facciata', 'internoCrepe'], ghiaia: ['macerie', 'detriti', 'ghiaia', 'mattoniRotti'], legno: ['pavLegno', 'assi'], piastrelle: ['pavPiastrelle', 'pavScacchi', 'piastrelle'], terra: ['terra'], metallo: ['ruggine', 'lamiera', 'saracinesca'], moquette: ['moquette'] })) for (const n of l) SUONO[ST[n]] = k;
export const GRADINO = 0.45, BORDO = 2.9;
const CU = 2, NU = S / CU;

export function creaFisica(M) {
  const { pav, mx, mz, scavo, edDi, stanzaDi, edifici, suolo } = M; // scavo: piani aperti da uno squarcio nei palazzi chiusi, un bit per piano
  const alto = new Float32Array(N2); for (const e of edifici) if (e && !e.aperto) for (const [x0, z0, x1, z1, n] of e.parti || [[e.x0, e.z0, e.x1, e.z1, e.n]]) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) alto[z * S + x] = n * H;
  const rampe = new Map(); for (const s of M.sup) for (let z = Math.floor(s.z0); z < Math.ceil(s.z1); z++) for (let x = Math.floor(s.x0); x < Math.ceil(s.x1); x++) { const k = z * S + x; if (!rampe.has(k)) rampe.set(k, []); rampe.get(k).push(s); }
  const griglia = Array.from({ length: NU * NU }, () => null); let giro = 1;
  function aggiungi(u) { const ex = Math.abs(u.c) * u.hx + Math.abs(u.s) * u.hz, ez = Math.abs(u.s) * u.hx + Math.abs(u.c) * u.hz; u.celle = []; u.giro = 0; for (let j = Math.max(0, Math.floor((u.z - ez) / CU)); j <= Math.min(NU - 1, Math.floor((u.z + ez) / CU)); j++) for (let i = Math.max(0, Math.floor((u.x - ex) / CU)); i <= Math.min(NU - 1, Math.floor((u.x + ex) / CU)); i++) { const k = j * NU + i; (griglia[k] ||= []).push(u); u.celle.push(k); } return u; }
  function togli(u) { for (const k of u.celle || []) { const l = griglia[k], i = l.indexOf(u); if (i >= 0) l.splice(i, 1); } u.celle = null; }
  for (const u of M.urti) aggiungi(u);

  const esterna = (f, c) => { const e = edDi[c]; return !e || (f >= edifici[e].n && !stanzaDi[f * N2 + c]); };
  const mezzo = (f, a, b) => (esterna(f, a) || esterna(f, b) ? 0.15 : 0.1); // mezzo spessore del muro tra due celle

  // --- appoggio più alto non sopra «max»; r allarga gli arredi, così non si cade al primo centimetro. rampa: la scala, se l'appoggio è una scala
  const ap = { y: 0, che: 'asfalto', u: null, rampa: null };
  function appoggio(x, z, max, r = 0.16) {
    const X = Math.floor(x), Z = Math.floor(z); ap.y = -40; ap.che = 'asfalto'; ap.u = ap.rampa = null; if (X < 0 || Z < 0 || X >= S || Z >= S) return ap; const k = Z * S + X, e = edDi[k];
    if (alto[k] && alto[k] <= max && !(scavo[k] >> Math.round(alto[k] / H) & 1)) { ap.y = alto[k]; ap.che = 'ghiaia'; } else if (!alto[k] || scavo[k]) {
      for (let f = Math.min(LIV - 1, Math.floor((max + 0.001) / H)); f >= 0; f--) { const p = pav[f * N2 + k]; if (p && (f || e)) { ap.y = f * H; ap.che = SUONO[p - 1] || 'asfalto'; break; } }
      if (!e || scavo[k] & 1) { const t = M.quotaBase(x, z); if (t <= max && t > ap.y) { ap.y = t; ap.che = SUONO[suolo[k] - 1] || 'asfalto'; } }
    }
    const l = rampe.get(k); if (l) for (const s of l) { if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue; const y = quotaSup(s, x, z); if (y <= max && y > ap.y) { ap.y = y; ap.che = 'asfalto'; ap.rampa = s; } }
    const g = griglia[Math.floor(z / CU) * NU + Math.floor(x / CU)]; if (g) for (const u of g) { if (u.y1 > max || u.y1 <= ap.y || u.y1 - u.y0 < 0.02 || u.vuoto || u.liscio) continue; const dx = x - u.x, dz = z - u.z; if (Math.abs(dx * u.c - dz * u.s) < u.hx + r && Math.abs(dx * u.s + dz * u.c) < u.hz + r) { ap.y = u.y1; ap.che = u.suono; ap.u = u; ap.rampa = null; } }
    // davanzali e parapetti
    const f = Math.max(0, Math.min(LIV - 1, Math.floor((max - 0.2) / H))), b = f * N2, fx = x - Math.round(x), fz = z - Math.round(z), sopra = (t) => { const q = CORPI[t]; if (t !== B.ANTA && q && q.length && q[0][0] === 0 && q[0][1] < H) { const y = f * H + q[0][1]; if (y <= max && y > ap.y) { ap.y = y; ap.che = 'asfalto'; ap.rampa = null; } } };
    if (Math.abs(fx) < 0.24) { const i = Math.round(x); if (i > 0 && i < S) sopra(mx[b + Z * S + i]); } if (Math.abs(fz) < 0.24) { const i = Math.round(z); if (i > 0 && i < S) sopra(mz[b + i * S + X]); }
    return ap;
  }
  // --- primo ostacolo sopra la testa
  function soffitto(x, z, y) {
    const X = Math.floor(x), Z = Math.floor(z); if (X < 0 || Z < 0 || X >= S || Z >= S) return 1e3; const k = Z * S + X; let s = 1e3;
    for (let f = Math.max(1, Math.floor(y / H)); f < LIV; f++) if (pav[f * N2 + k]) { const q = f * H - 0.25; if (q > y + 0.5) { s = q; break; } }
    const l = rampe.get(k); if (l) for (const r of l) { const q = quotaSup(r, x, z) - 0.2; if (q > y + 0.5 && q < s) s = q; } return s;
  }
  // --- rettangoli pieni attorno a un corpo alto da y0 a y1
  const R = new Float64Array(6 * 96), U = new Array(96); let n = 0;
  const rett = (x, z, c, s, hx, hz, u) => { if (n >= 96) return; const o = n * 6; R[o] = x; R[o + 1] = z; R[o + 2] = c; R[o + 3] = s; R[o + 4] = hx; R[o + 5] = hz; U[n++] = u; };
  function raccogli(x, z, r, y0, y1, salta) {
    n = 0; const f0 = Math.max(0, Math.floor(y0 / H)), f1 = Math.min(LIV - 1, Math.floor(y1 / H)), m = r + 0.16, x0 = Math.max(0, Math.floor(x - m)), x1 = Math.min(S - 1, Math.floor(x + m)), z0 = Math.max(0, Math.floor(z - m)), z1 = Math.min(S - 1, Math.floor(z + m));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const c = j * S + i; if (alto[c] && alto[c] > y0) { let f = f0; if (scavo[c]) while (f <= f1 && (f * H >= alto[c] || scavo[c] >> f & 1)) f++; if (f <= f1) { rett(i + 0.5, j + 0.5, 1, 0, 0.5, 0.5, null); continue; } }
      for (let f = f0; f <= f1; f++) { const k = f * N2 + c, a = mx[k], b = mz[k]; if (a && i > 0 && Math.abs(i - x) < m) for (const [h0, h1] of CORPI[a]) if (f * H + h0 < y1 && f * H + h1 > y0) { rett(i, j + 0.5, 1, 0, SOTTILE[a] ? 0.03 : mezzo(f, c, c - 1), 0.5, null); break; } if (b && j > 0 && Math.abs(j - z) < m) for (const [h0, h1] of CORPI[b]) if (f * H + h0 < y1 && f * H + h1 > y0) { rett(i + 0.5, j, 1, 0, 0.5, SOTTILE[b] ? 0.03 : mezzo(f, c, c - S), null); break; } }
    }
    // bordi sul lato alto della finestra di celle
    for (let f = f0; f <= f1; f++) { if (x1 + 1 < S && Math.abs(x1 + 1 - x) < m) for (let j = z0; j <= z1; j++) { const c = j * S + x1 + 1, a = mx[f * N2 + c]; if (a) for (const [h0, h1] of CORPI[a]) if (f * H + h0 < y1 && f * H + h1 > y0) { rett(x1 + 1, j + 0.5, 1, 0, SOTTILE[a] ? 0.03 : mezzo(f, c, c - 1), 0.5, null); break; } } if (z1 + 1 < S && Math.abs(z1 + 1 - z) < m) for (let i = x0; i <= x1; i++) { const c = (z1 + 1) * S + i, a = mz[f * N2 + c]; if (a) for (const [h0, h1] of CORPI[a]) if (f * H + h0 < y1 && f * H + h1 > y0) { rett(i + 0.5, z1 + 1, 1, 0, 0.5, SOTTILE[a] ? 0.03 : mezzo(f, c, c - S), null); break; } } }
    giro++; for (let j = Math.max(0, Math.floor((z - r) / CU)); j <= Math.min(NU - 1, Math.floor((z + r) / CU)); j++) for (let i = Math.max(0, Math.floor((x - r) / CU)); i <= Math.min(NU - 1, Math.floor((x + r) / CU)); i++) { const g = griglia[j * NU + i]; if (g) for (const u of g) if (u.giro !== giro) { u.giro = giro; if (u.y0 < y1 && u.y1 > y0 && !u.soloColpi && !(salta && salta(u))) rett(u.x, u.z, u.c, u.s, u.hx, u.hz, u); } }
    return n;
  }
  const urto = { n: 0, u: null }; // ultimo arredo toccato
  function spingi(p, r) { // porta il cerchio fuori dai rettangoli raccolti, partendo da quello più invaso
    urto.n = 0; urto.u = null; for (let g = 0; g < 5; g++) {
      let m = 1e-4, ox = 0, oz = 0, che = -1; for (let i = 0; i < n; i++) {
        const o = i * 6, c = R[o + 2], s = R[o + 3], hx = R[o + 4], hz = R[o + 5], dx = p.x - R[o], dz = p.z - R[o + 1], lx = dx * c - dz * s, lz = dx * s + dz * c, qx = Math.max(-hx, Math.min(hx, lx)), qz = Math.max(-hz, Math.min(hz, lz)); let ax = lx - qx, az = lz - qz, d = ax * ax + az * az, sp; if (d >= r * r) continue;
        if (d > 1e-9) { d = Math.sqrt(d); sp = r - d; ax /= d; az /= d; } else { const ex = hx - Math.abs(lx), ez = hz - Math.abs(lz); if (ex < ez) { ax = lx < 0 ? -1 : 1; az = 0; sp = ex + r; } else { ax = 0; az = lz < 0 ? -1 : 1; sp = ez + r; } }
        if (sp > m) { m = sp; ox = (ax * c + az * s) * sp; oz = (-ax * s + az * c) * sp; che = i; }
      }
      if (che < 0) break; p.x += ox; p.z += oz; urto.n++; if (U[che]) urto.u = U[che];
    } return urto.n;
  }
  const entro = (p) => { p.x = Math.max(BORDO, Math.min(S - BORDO, p.x)); p.z = Math.max(BORDO, Math.min(S - BORDO, p.z)); };
  // --- corpo del giocatore: p = {x,y,z,vy,r,alto,aTerra}. Restituisce la velocità d'impatto quando atterra, altrimenti 0
  function muovi(p, dx, dz, dt, g = 17) {
    const passi = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.18)); let colpo = 0; for (let i = 0; i < passi; i++) {
      const ox = p.x, oz = p.z, libero = () => { const y = Math.max(p.y, appoggio(p.x, p.z, p.y + GRADINO).y); return soffitto(p.x, p.z, y) - y > p.alto + 0.02; };
      p.x += dx / passi; p.z += dz / passi; raccogli(p.x, p.z, p.r, p.y + GRADINO, p.y + p.alto - 0.04); spingi(p, p.r); entro(p);
      if (!libero()) { const nx = p.x; p.x = ox; if (!libero()) { p.x = nx; p.z = oz; if (!libero()) p.x = ox; } }
    }
    const s = appoggio(p.x, p.z, p.y + GRADINO), y = s.y; p.che = s.che; p.su = s.u;
    if (p.vy <= 0 && p.aTerra && y >= p.y - 0.42) { p.y = y; p.vy = 0; return 0; }
    p.vy -= g * dt; let ny = p.y + p.vy * dt; if (p.vy > 0) { const t = soffitto(p.x, p.z, p.y) - p.alto - 0.02; if (ny > t) { ny = Math.max(p.y, t); p.vy = 0; } }
    if (ny <= y) { colpo = Math.max(0.01, -p.vy); p.y = y; p.vy = 0; p.aTerra = true; } else { p.y = ny; p.aTerra = false; } return colpo;
  }

  // --- raggio: scorre le celle e si ferma sul primo solido. d dev'essere di lunghezza 1
  const ris = { t: 0, nx: 0, ny: 0, nz: 0, che: 'asfalto', u: null, preso: false };
  function raggio(ox, oy, oz, dx, dy, dz, max, basso = 0, salta = null) { // basso: ignora gli arredi più bassi di così
    ris.preso = false; ris.t = max; ris.u = null; const colpisce = (t, nx, ny, nz, che, u = null) => { if (t < ris.t && t >= 0) { ris.t = t; ris.nx = nx; ris.ny = ny; ris.nz = nz; ris.che = che; ris.u = u; ris.preso = true; } };
    let X = Math.floor(ox), Z = Math.floor(oz), t = 0; const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = Math.abs(dx) > 1e-9 ? 1 / Math.abs(dx) : 1e12, iz = Math.abs(dz) > 1e-9 ? 1 / Math.abs(dz) : 1e12; let tx = (dx > 0 ? X + 1 - ox : ox - X) * ix, tz = (dz > 0 ? Z + 1 - oz : oz - Z) * iz; giro++;
    for (let g = 0; g < 1200 && t < ris.t; g++) {
      if (X < 0 || Z < 0 || X >= S || Z >= S) break; const k = Z * S + X, t1 = Math.min(tx, tz, max), ya = oy + dy * t, yb = oy + dy * t1;
      if (alto[k] && dy < 0 && ya > alto[k] && yb <= alto[k] && !(scavo[k] >> Math.round(alto[k] / H) & 1)) colpisce((alto[k] - oy) / dy, 0, 1, 0, 'ghiaia'); else if (alto[k] && t === 0 && ya <= alto[k] && !(scavo[k] >> Math.floor(ya / H) & 1)) colpisce(0, 0, 1, 0, 'asfalto');
      if (!alto[k] || scavo[k]) {
        if (dy < -1e-9) { for (let f = Math.min(LIV - 1, Math.floor(ya / H)); f >= 0 && f * H >= yb; f--) if (pav[f * N2 + k] && (f || edDi[k])) { colpisce((f * H - oy) / dy, 0, 1, 0, SUONO[pav[f * N2 + k] - 1] || 'asfalto'); break; } } else if (dy > 1e-9) for (let f = Math.max(1, Math.ceil((ya + 0.25) / H)); f < LIV && f * H - 0.25 <= yb; f++) if (pav[f * N2 + k]) { colpisce((f * H - 0.25 - oy) / dy, 0, -1, 0, 'asfalto'); break; }
        if ((!edDi[k] || scavo[k] & 1) && Math.min(ya, yb) < 6) { const q = M.quotaBase(ox + dx * (t1 - 1e-4), oz + dz * (t1 - 1e-4)); if (yb < q) { let a = t, b = t1; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (oy + dy * m < M.quotaBase(ox + dx * m, oz + dz * m)) b = m; else a = m; } colpisce(b, 0, 1, 0, SUONO[suolo[k] - 1] || 'asfalto'); } }
      }
      const l = rampe.get(k); if (l) for (const s of l) { const p = s.asse === 'x' ? (s.yb - s.ya) / (s.x1 - s.x0) : (s.yb - s.ya) / (s.z1 - s.z0), da = quotaSup(s, ox + dx * t, oz + dz * t) - ya, db = quotaSup(s, ox + dx * t1, oz + dz * t1) - yb, L = Math.hypot(1, p); if (da <= 0 && db > 0) { const q = t + (t1 - t) * (-da / (db - da)); colpisce(q, s.asse === 'x' ? -p / L : 0, 1 / L, s.asse === 'z' ? -p / L : 0, 'asfalto'); } else if (da - 0.2 >= 0 && db - 0.2 < 0) { const q = t + (t1 - t) * ((da - 0.2) / (da - db)); colpisce(q, s.asse === 'x' ? p / L : 0, -1 / L, s.asse === 'z' ? p / L : 0, 'asfalto'); } }
      const gr = griglia[Math.floor(Z / CU) * NU + Math.floor(X / CU)]; if (gr) for (const u of gr) { if (u.giro === giro) continue; u.giro = giro; if (u.y1 - u.y0 < basso || u.vuoto || (salta && salta(u))) continue; // scatola ruotata
        const ax = ox - u.x, az = oz - u.z, lx = ax * u.c - az * u.s, lz = ax * u.s + az * u.c, vx = dx * u.c - dz * u.s, vz = dx * u.s + dz * u.c; let a = 0, b = ris.t, na = -1, sg = 0; const lama = (o, d, h0, h1, q) => { if (Math.abs(d) < 1e-9) return o >= h0 && o <= h1; let p0 = (h0 - o) / d, p1 = (h1 - o) / d; const inv = p0 > p1; if (inv) { const w = p0; p0 = p1; p1 = w; } if (p0 > a) { a = p0; na = q; sg = inv ? 1 : -1; } if (p1 < b) b = p1; return a <= b; };
        if (lama(lx, vx, -u.hx, u.hx, 0) && lama(oy, dy, u.y0, u.y1, 1) && lama(lz, vz, -u.hz, u.hz, 2) && na >= 0) colpisce(a, na === 0 ? sg * u.c : na === 2 ? sg * u.s : 0, na === 1 ? sg : 0, na === 0 ? -sg * u.s : na === 2 ? sg * u.c : 0, u.suono, u); }
      if (t1 >= max) break; const perX = tx < tz; let bordo, c2; if (perX) { const i = sx > 0 ? X + 1 : X; bordo = i > 0 && i < S ? Z * S + i : -1; c2 = X + sx; } else { const j = sz > 0 ? Z + 1 : Z; bordo = j > 0 && j < S ? j * S + X : -1; c2 = Z + sz; } if (c2 < 0 || c2 >= S) break; const nk = perX ? Z * S + c2 : c2 * S + X;
      if (bordo >= 0) { const f = Math.floor(yb / H); if (f >= 0 && f < LIV) { const w = (perX ? mx : mz)[f * N2 + bordo], q = RAGGI[w]; if (q && q.length) { const sp = w === B.ANTA ? 0.03 : mezzo(f, bordo, bordo - (perX ? 1 : S)), v = perX ? Math.abs(dx) : Math.abs(dz), ta = Math.max(0, t1 - sp / v), tb = t1 + sp / v, h0 = oy + dy * ta - f * H, h1 = oy + dy * tb - f * H; for (const [a, b] of q) { if (h0 >= a && h0 <= b) { colpisce(ta, perX ? -sx : 0, 0, perX ? 0 : -sz, w === B.ANTA || (w === B.ASSI && a > 0.9 && a < 2) ? 'legno' : w === B.SARACINESCA ? 'metallo' : 'asfalto'); break; } if (h0 > b && h1 < b) { colpisce((f * H + b - oy) / dy, 0, 1, 0, 'asfalto'); break; } if (h0 < a && h1 > a) { colpisce((f * H + a - oy) / dy, 0, -1, 0, 'asfalto'); break; } } } } }
      if (alto[nk] && yb <= alto[nk] && !(scavo[nk] >> Math.floor(yb / H) & 1)) { colpisce(t1, perX ? -sx : 0, 0, perX ? 0 : -sz, 'asfalto'); break; }
      t = t1; if (perX) { X += sx; tx += ix; } else { Z += sz; tz += iz; }
    } return ris;
  }
  function libera(x0, y0, z0, x1, y1, z1, basso = 1.1) { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, d = Math.hypot(dx, dy, dz); if (d < 0.05) return true; return !raggio(x0, y0, z0, dx / d, dy / d, dz / d, d, basso).preso; }
  function vicini(x, z, r, fai) { giro++; for (let j = Math.max(0, Math.floor((z - r) / CU)); j <= Math.min(NU - 1, Math.floor((z + r) / CU)); j++) for (let i = Math.max(0, Math.floor((x - r) / CU)); i <= Math.min(NU - 1, Math.floor((x + r) / CU)); i++) { const g = griglia[j * NU + i]; if (g) for (const u of g) if (u.giro !== giro) { u.giro = giro; fai(u); } } }
  return { aggiungi, togli, appoggio, soffitto, raccogli, spingi, entro, muovi, raggio, libera, vicini, urto, alto };
}
