// Quello che resta delle case bombardate: mobili nelle stanze sventrate dei palazzi chiusi, pezzi di solaio e mobili rotti sui mucchi ai piedi degli squarci.
// Si guardano soltanto: nelle stanze non si arriva e sui mucchi ci sono solo cose basse, quindi non hanno ingombro. Stanze, porte di fondo e solai crollati li dice js/squarci.js.
// Ha un caso suo: il resto della città non cambia. I nomi di mappa.js si usano solo dentro le funzioni.
import { H, caso } from './mappa.js';
import { MIS } from './misure.js';
import { SCHEMI, crollato } from './danni.js';
import { lato, NORM, DEST } from './lati.js';
import { GHIAIA } from './cumuli.js';

const PI = Math.PI, SOL = 0.28; // spessore dei solai nei modelli degli squarci
const QUADRI = ['quadroPaese', 'quadroPaese', 'quadroRitratto', 'quadroFiori', 'quadroAstratto', 'fotoFamiglia'];
// fondo: contro la parete di fondo, ai lati della porta; fianco: contro i tramezzi; orlo: resta in bilico sul solaio rotto
const CASE = {
  camera: { fondo: ['armadio', 'armadio', 'armadioAperto', 'cassettiera', 'libreria', 'comodino'], fianco: ['letto', 'letto', 'lettoGrande', 'cassettiera'], orlo: 'letto' },
  salotto: { fondo: ['libreria', 'credenza', 'mobileTv', 'poltrona', 'lampadaTerra', 'cassettiera'], fianco: ['divano', 'divanoBasso', 'libreria', 'poltrona'], orlo: 'divano' },
  bagno: { fondo: ['water', 'lavandino', 'lavatrice', 'lavandino'], fianco: ['vasca', 'vasca', 'doccia'], orlo: 'vasca' },
  cucina: { fondo: ['baseLavello', 'cucina', 'frigo', 'frigoAperto', 'baseCucina', 'baseRotta'], fianco: ['credenza', 'tavolo', 'frigo'], orlo: 'tavolo' },
};
// sui mucchi: [nome, quanto affonda, giro attorno a x, giro attorno a z]
const PEZZI = [['cementoA', 0.07], ['cementoB', 0.16], ['cementoB', 0.12], ['cementoC', 0.05], ['cementoC', 0.05], ['mattoni', 0.05], ['trave', 0.2]];
const ROTTI = [['materasso', 0.02], ['portaRotta', 0.01, -PI / 2], ['termosifone', 0.02, -PI / 2], ['sedia', 0.06, 0, PI / 2], ['comodino', 0.12, 0, PI / 2], ['televisore', 0.1, -PI / 2], ['valigia', 0.04, -PI / 2], ['lavandino', 0.1, 0, PI / 2], ['cuscini', 0.05]];

const mis = (t) => { const [w, h, p, x = -w / 2, y = 0, z = -p / 2] = MIS[t]; return { w, h, p, x, y, z, cx: x + w / 2, cz: z + p / 2 }; };

export function resti(M, { ogg, quota }) {
  const R = caso(8837), rf = (a, b) => a + R() * (b - a), pr = (p) => R() < p, sc = (l) => l[Math.floor(R() * l.length)], mischia = (l) => l.map((v) => [R(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);

  function stanze(e, s) {
    const q = SCHEMI[s.q], L = lato(e, s.lato), [nx, nz] = NORM[s.lato], [dx, dz] = DEST[s.lato], T = (u) => (s.sp ? s.t + q.P - u : s.t + u), FONDO = Math.atan2(nx, nz); let orlo = pr(0.8);
    // un oggetto col centro dell'ingombro a t metri lungo la facciata e d metri dentro
    const posa = (t, a, d, y, giro, o = {}) => { const m = mis(t), c = Math.cos(giro), n = Math.sin(giro), [x, z] = L.punto(a, d), k = o.s || 1; return ogg(t, x - (m.cx * c + m.cz * n) * k, y, z - (m.cz * c - m.cx * n) * k, giro, { libero: true, ...o }); };
    const rotto = (k, a, d) => crollato(q, k, s.sp ? q.P - 1 - Math.floor(a - s.t) : Math.floor(a - s.t), Math.min(q.D - 1, Math.floor(d))); // è crollato qui il solaio k?
    for (let r = q.mucchio ? 1 : 0; r < q.F; r++) q.stanze[r].forEach((tipo, j) => {
      const C = CASE[tipo], y = (s.f + r) * H, lim = [0, ...q.tramezzi[r], q.P], A = T(lim[j]), Z = T(lim[j + 1]), a0 = Math.min(A, Z), a1 = Math.max(A, Z), porta = T(q.porte[r][j]), pieni = [];
      const metti = (t, a, d, giro, o) => { // null se il pavimento manca o il posto è preso
        const m = mis(t), g = giro !== FONDO, w = g ? m.p : m.w, p = g ? m.w : m.p; if (a - w / 2 < a0 + 0.12 || a + w / 2 > a1 - 0.12 || d - p / 2 < 0.35 || d + p / 2 > q.D) return null;
        if (r) for (const i of [a - w / 2, a, a + w / 2]) for (const k of [d - p / 2, d, d + p / 2]) if (rotto(r, i, k)) return null;
        if (pieni.some(([b, c, v, l]) => Math.abs(a - b) * 2 < w + v && Math.abs(d - c) * 2 < p + l)) return null; pieni.push([a, d, w, p]); posa(t, a, d, y, giro + rf(-0.04, 0.04), o); return { t, a, d, giro, h: m.h };
      };
      // un mobile in bilico: la testa sul pavimento, i piedi nel vuoto
      if (orlo && r) {
        const t = C.orlo, m = mis(t), lungo = t === 'letto', w = lungo ? m.w : m.p, posti = []; for (let a = a0 + 0.2 + w / 2; a < a1 - 0.2 - w / 2; a += 0.5) for (let d = 1; d < q.D; d++) if ([a - w / 2, a + w / 2].every((i) => rotto(r, i, d - 0.5) && !rotto(r, i, d + 0.5) && (d + 1 >= q.D || !rotto(r, i, d + 1.2)))) posti.push([a, d]);
        if (posti.length) {
          const [a, d] = sc(posti), i = rf(0.1, 0.22), oltre = rf(-0.15, 0.2), giro = lungo ? FONDO : Math.atan2(-nz, nx), g = giro + rf(-0.12, 0.12), dove = [a, d - oltre * Math.cos(i), y + 0.05 - oltre * Math.sin(i), g, lungo ? { ix: i } : { iz: -i }]; orlo = false; posa(t, ...dove); pieni.push([a, d, w, 2.1]);
          if (lungo) { dove[1] -= 0.5 * Math.sin(i); dove[2] += 0.5 * Math.cos(i); posa(pr(0.5) ? 'materasso' : 'materassoCoperta', ...dove); }
        }
      }
      const quadro = (a, d, giro) => { const t = sc(QUADRI); posa(t, a, d, y + rf(1.4, 1.65), giro, { iz: pr(0.4) ? rf(-0.3, 0.3) : 0 }); };
      // contro la parete di fondo, dall'angolo verso la porta
      for (const [da, fine, v] of [[a0 + 0.17, porta - 0.54, 1], [a1 - 0.17, porta + 0.54, -1]]) {
        let a = da, alto = 0; for (const t of mischia(C.fondo)) {
          const m = mis(t); if ((fine - a) * v < m.w || !pr(0.85)) continue; const b = metti(t, a + v * m.w / 2, q.D - 0.04 - m.p / 2, FONDO); if (!b) continue; a += v * (m.w + rf(0.02, 0.1)); alto = Math.max(alto, m.h); const muro = q.D - 0.03;
          if (tipo === 'cucina' && m.h < 1.3) { if (t === 'cucina') { if (pr(0.7)) posa('cappa', b.a, muro - 0.25, y + 1.6, FONDO); } else if (pr(0.75)) posa(pr(0.6) ? 'pensile' : 'pensileAperto', b.a, muro - (pr(0.5) ? 0.17 : 0.2), y + 1.45, FONDO, { iz: pr(0.25) ? rf(-0.2, 0.2) : 0 }); alto = 2; }
          if (t === 'lavandino') { posa(pr(0.5) ? 'mobiletto' : 'specchio', b.a, muro - 0.05, y + 1.25, FONDO, { s: pr(0.5) ? 0.8 : 0.62 }); alto = 2; } if (t === 'mobileTv') posa(pr(0.6) ? 'televisorePiatto' : 'televisore', b.a, b.d, y + 0.46, FONDO + rf(-0.2, 0.2));
        }
        if (alto < 1.25 && (fine - da) * v > 0.95 && tipo !== 'bagno' && pr(0.7)) quadro((da + fine) / 2, q.D - 0.03, FONDO);
      }
      // contro i tramezzi: oltre la piega dello spigolo la parete non c'è
      for (const [a, v, x] of [[a0, 1, lim[s.sp ? j + 1 : j]], [a1, -1, lim[s.sp ? j : j + 1]]]) {
        if (q.piega && x === q.P) continue; const giro = Math.atan2(dx * v, dz * v); let b = null; if (pr(0.75)) { const t = sc(C.fianco), m = mis(t); for (const d of [0.12, 0.8, 1.3]) if ((b = metti(t, a + v * (0.16 + m.p / 2), q.D - d - m.w / 2, giro))) break; if (b && t === 'letto') posa(pr(0.6) ? 'materasso' : 'materassoCoperta', b.a, b.d, y + 0.5, giro + rf(-0.12, 0.12)); }
        if (tipo !== 'bagno' && q.D > 3 && (!b || b.h < 1.25) && pr(0.6)) quadro(a + v * 0.12, b ? b.d : q.D - rf(0.8, 1.5), giro);
      }
      // al centro: un tavolo con le sedie, o una sedia rovesciata; sul soffitto quello che resta della lampada
      const m = (a0 + a1) / 2; if (tipo === 'salotto' && pr(0.5)) metti('tavolino', m + rf(-0.4, 0.4), q.D - 1.7, FONDO); if (tipo !== 'bagno') for (let i = 0; i < 2; i++) if (pr(0.5)) metti('sedia', rf(a0 + 0.6, a1 - 0.6), q.D - rf(0.9, 1.9), FONDO);
      if (tipo !== 'bagno' && pr(0.7) && !((r + 1 < q.F || q.tetto) && [-0.5, 0.5].some((i) => rotto(r + 1, m + i, q.D / 2 + i) || rotto(r + 1, m - i, q.D / 2 + i)))) posa('lampadario', m, q.D / 2, y + H - SOL, rf(0, 6), { ix: rf(-0.15, 0.15), iz: rf(-0.15, 0.15) });
    });
  }

  function mucchio(b) { // pezzi di solaio e mobili rotti, inclinati come le macerie sotto; i cumuli di Blender hanno già i pezzi di solaio
    const L = lato(M.edifici[b.ed], b.lato), [nx, nz] = NORM[b.lato], [ox, oz] = L.punto(0, 0);
    for (let i = 0, n = Math.round(b.fatto ? rf(1.6, 4.4) : b.r * rf(1.6, 2.4)); i < n; i++) {
      const g = rf(0, 2 * PI), l = b.r * 0.85 * Math.sqrt(R()), x = b.x + Math.cos(g) * l, z = b.z + Math.sin(g) * l, [t, giu, lx = 0, lz = 0] = sc(b.fatto || i % 3 === 1 ? ROTTI : PEZZI), giro = rf(0, 2 * PI), m = mis(t); if ((x - ox) * nx + (z - oz) * nz < 0.25 + Math.max(m.w, m.p) / 2) continue; // fuori dal muro
      const px = (quota(x + 0.6, z) - quota(x - 0.6, z)) / 1.2, pz = (quota(x, z + 0.6) - quota(x, z - 0.6)) / 1.2, h = 1 / Math.hypot(px, 1, pz), a = -px * h, c = -pz * h, cy = Math.cos(giro), sy = Math.sin(giro), cx = Math.cos(lx), sx = Math.sin(lx), cz = Math.cos(lz), sz = Math.sin(lz);
      const G = [[cy * cz + sy * sx * sz, sy * sx * cz - cy * sz, cx * sy], [cx * sz, cx * cz, -sx], [cy * sx * sz - sy * cz, sy * sz + cy * sx * cz, cx * cy]], P = [[1 - a * a / (1 + h), a, -a * c / (1 + h)], [-a, h, -c], [-a * c / (1 + h), c, 1 - c * c / (1 + h)]]; // giro dell'oggetto, poi pendenza del mucchio
      const min = [9, 9, 9], max = [-9, -9, -9]; for (let k = 0; k < 8; k++) { const v = [m.x + (k & 1 ? m.w : 0), m.y + (k & 2 ? m.h : 0), m.z + (k & 4 ? m.p : 0)]; for (let j = 0; j < 3; j++) { const w = G[j][0] * v[0] + G[j][1] * v[1] + G[j][2] * v[2]; min[j] = Math.min(min[j], w); max[j] = Math.max(max[j], w); } }
      const o = [-(min[0] + max[0]) / 2, -min[1] - giu, -(min[2] + max[2]) / 2], su = (j) => P[j][0] * o[0] + P[j][1] * o[1] + P[j][2] * o[2], F = (j, k) => P[j][0] * G[0][k] + P[j][1] * G[1][k] + P[j][2] * G[2][k], s = -F(1, 2), piatto = Math.abs(s) > 0.99999;
      ogg(t, x + su(0), quota(x, z) + su(1) + (b.fatto ? GHIAIA : 0), z + su(2), piatto ? Math.atan2(-F(2, 0), F(0, 0)) : Math.atan2(F(0, 2), F(2, 2)), { libero: true, ix: Math.asin(Math.max(-1, Math.min(1, s))), iz: piatto ? 0 : Math.atan2(F(1, 0), F(1, 1)) });
    }
  }

  for (const s of M.squarci) if (!M.edifici[s.ed].aperto) stanze(M.edifici[s.ed], s);
  for (const b of M.basi) mucchio(b);
}
