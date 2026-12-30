// Ricette con immagini vere (immagini.mjs): quadri, foto di famiglia, mappamondo, carta d'Italia. Fronte verso +z, base a quota zero.
// Le copie con il numero in fondo hanno le stesse misure della prima: il gioco le alterna (VARIANTI in js/arredi.js).
import { Forma, legno, laccato, acciaio, vernice, plastica, stoffa, carta, stampa, leggiFoglio, ss } from './forme.mjs';

// cornice modanata con gli angoli a 45 gradi. prof: fasce di punti [parte della larghezza dal bordo interno, altezza in metri]; tra una fascia e l'altra lo spigolo è vivo
const GOLA = [[[0, 0.003], [0.1, 0.011], [0.2, 0.010]], [[0.2, 0.010], [0.42, 0.0115], [0.6, 0.016], [0.74, 0.0205], [0.88, 0.0215], [1, 0.016]], [[1, 0.016], [1, -0.018]]];
const ORO = [[[0, 0.003], [0.09, 0.012], [0.17, 0.0125], [0.23, 0.007]], [[0.23, 0.007], [0.5, 0.008], [0.68, 0.015], [0.8, 0.021], [0.92, 0.0215], [1, 0.015]], [[1, 0.015], [1, -0.018]]];
const PIANA = [[[0, 0.002], [0.08, 0.014]], [[0.08, 0.014], [0.92, 0.0155]], [[0.92, 0.0155], [1, 0.0135]], [[1, 0.0135], [1, -0.018]]];
function cornice(F, x0, y0, x1, y1, b, prof, s = 1) {
  const X0 = x0 + b, Y0 = y0 + b, X1 = x1 - b, Y1 = y1 - b;
  for (const [k, [ax, ay, dx, dy, nx, ny, l]] of [[X1, Y0, -1, 0, 0, -1, X1 - X0], [X1, Y1, 0, -1, 1, 0, Y1 - Y0], [X0, Y1, 1, 0, 0, 1, X1 - X0], [X0, Y0, 0, 1, -1, 0, Y1 - Y0]].entries()) for (const [e, p] of prof.entries()) {
    const n = p.length - 1; F.rete(1, n, (u, t) => { const q = Math.min(n - 1, Math.floor(t * n)), a = t * n - q, d = (p[q][0] + (p[q + 1][0] - p[q][0]) * a) * b, h = (p[q][1] + (p[q + 1][1] - p[q][1]) * a) * s, r = -d + (l + 2 * d) * u; return [ax + dx * r + nx * d, ay + dy * r + ny * d, h]; }, { id: `c${k % 2}${e}`, bordi: e === prof.length - 1 ? '' : 'sS' });
  }
}
const TELA = stoffa('#8a7a5e', { trama: 0.7, macchie: 0.2, k: { polvere: 0.3, sporco: 0.35, cola: 0.12 } }), CARTONE = carta('#cfc7b2');
const quadro = (nome, foglio, [x0, y0, x1, y1], b, mat, prof, dens = 210) => () => { const F = new Forma(nome, { dens, mat, muro: true, terra: false }); F.quadro([x0 + b, y0 + b, 0.004], [x1 - b, y0 + b, 0.004], [x1 - b, y1 - b, 0.004], [x0 + b, y1 - b, 0.004], { mat: stampa(foglio, TELA, { usura: 0.06, ru: 0.42 }), dens: 420 / dens, bordi: '' }); cornice(F, x0, y0, x1, y1, b, prof); return F; };
const foto = (nome, foglio, mat, prof = PIANA) => () => { const b = 0.018, F = new Forma(nome, { dens: 300, mat, muro: true, terra: false }); F.quadro([-0.152, b, 0.002], [0.152, b, 0.002], [0.152, 0.25 - b, 0.002], [-0.152, 0.25 - b, 0.002], { mat: stampa(foglio, CARTONE, { usura: 0.04, ru: 0.14 }), dens: 700 / 300, bordi: '' }); cornice(F, -0.17, 0, 0.17, 0.25, b, prof, 0.72); return F; };
const oro = (c = '#a07c3e') => laccato(c, { sotto: '#6a2f1e', scheggia: 0.42, ru: 0.34 }), noce = (c = '#5d3f26') => legno(c, { ru: 0.38, consumo: 0.6 });
const PAESE = [-0.45, 0, 0.45, 0.68], RITRATTO = [-0.29, 0, 0.29, 0.7], FIORI = [-0.245, -0.005, 0.245, 0.585];
const tondo = (r, n, a0 = -90, a1 = 90) => Array.from({ length: n }, (_, k) => { const a = (a0 + (a1 - a0) * k / (n - 1)) * Math.PI / 180; return [Math.cos(a) * r, Math.sin(a) * r]; });

export const QUADRI = {
  quadroPaese: quadro('quadroPaese', 'paese1', PAESE, 0.05, oro(), ORO), quadroPaese2: quadro('quadroPaese2', 'paese2', PAESE, 0.05, noce('#46301f'), GOLA), quadroPaese3: quadro('quadroPaese3', 'paese3', PAESE, 0.05, noce('#7c5732'), GOLA), quadroPaese4: quadro('quadroPaese4', 'paese4', PAESE, 0.05, oro('#8d6f3f'), ORO),
  quadroRitratto: quadro('quadroRitratto', 'ritratto1', RITRATTO, 0.055, oro('#94703a'), ORO), quadroRitratto2: quadro('quadroRitratto2', 'ritratto2', RITRATTO, 0.055, noce('#3e2a1c'), GOLA), quadroRitratto3: quadro('quadroRitratto3', 'ritratto3', RITRATTO, 0.055, oro('#a5864a'), ORO),
  quadroFiori: quadro('quadroFiori', 'fiori1', FIORI, 0.045, noce('#6b4a2b'), GOLA), quadroFiori2: quadro('quadroFiori2', 'fiori2', FIORI, 0.045, oro('#97763f'), ORO),
  fotoFamiglia: foto('fotoFamiglia', 'foto1', noce('#4a3221')), fotoFamiglia2: foto('fotoFamiglia2', 'foto2', laccato('#24211f', { sotto: '#6b5236', scheggia: 0.35 })), fotoFamiglia3: foto('fotoFamiglia3', 'foto3', acciaio('#8f8f8c', { ru: 0.3 })), fotoFamiglia4: foto('fotoFamiglia4', 'foto4', oro('#8f7440'), ORO), fotoFamiglia5: foto('fotoFamiglia5', 'foto5', laccato('#cfc9ba', { sotto: '#9a8058', scheggia: 0.4 })),
  cartaGeografica() { const F = new Forma('cartaGeografica', { dens: 210, mat: legno('#4a3a28'), muro: true, terra: false }); for (const [y, z] of [[1.2, 0], [0, 0.01]]) F.tubo([[-0.5, y, z], [0.5, y, z]], 0.016, { seg: 8, id: 'as', tappi: true }); F.rete(3, 8, (s, t) => [(s - 0.5) * 0.95, 0.01 + t * 1.18, 0.006 + Math.sin(t * 9) * 0.008 + Math.sin(s * 5 + t * 3) * 0.003], { mat: stampa('italia', carta('#cfc6a8'), { usura: 0.12 }), w: 0.95, h: 1.18, dens: 2 }); return F; },
  mappamondo() {
    const m = plastica('#7f9da6', { ru: 0.3 }), g = (q, o) => { m(q, o); const c = leggiFoglio('globo', q.s, q.t), l = 0.92 + 0.16 * (o.r / 0.5); o.r = c[0] * l; o.g = c[1] * l; o.b = c[2] * l; const e = Math.abs(q.t - 0.5) * q.h; if (e < 0.0012) { o.r *= 0.6; o.g *= 0.55; o.b *= 0.5; } }; g.k = { ...m.k, polvere: 0.8 };
    const F = new Forma('mappamondo', { dens: 260, mat: g }), O = vernice('#9a7a3a', { scheggia: 0.3 }); F.giro([[0.1, 0], [0.104, 0.008], [0.1, 0.018], [0.06, 0.026], [0.03, 0.036], [0.016, 0.05], [0.02, 0.062], [0.012, 0.072], [0.012, 0.1]], { seg: 16, vivo: 50, mat: legno('#5a3a22') });
    F.dove({ y: 0.27, rz: 23 }, () => { F.giro(tondo(0.145, 13).map(([a, b]) => [Math.max(0, a), b]), { seg: 24, vivo: 80, dens: 1.6, bordi: '' }); F.tubo(tondo(0.163, 15).map(([a, b]) => [a, b, 0]), 0.005, { seg: 6, mat: O }); for (const s of [-1, 1]) F.giro([[0, 0.139 * s], [0.007, 0.146 * s], [0.007, 0.168 * s], [0, 0.171 * s]].slice(0).sort((a, b) => a[1] - b[1]), { seg: 8, vivo: 40, mat: O, vicino: true }); }); return F;
  },
};
