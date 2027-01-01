// Guarda i moduli dei palazzi senza browser, appena usciti da Blender o gia' confezionati.
//   node guarda-palazzi.mjs foto.png colonne modulo[:parte+parte][:stile],modulo... [lato]
// Stili: vedi STILI qui sotto. GIRO=gradi e ALZA=gradi cambiano il punto di vista, VIC=numero avvicina, LIV=1, LIV=2 e LIV=3 mostrano i modelli semplici, MIRA=x/y/z guarda un punto del modulo.
import { readFileSync, existsSync } from 'node:fs';
import { Vista, trama, foglio } from './vista.mjs';
import { STRATI, ST, TINTE } from '../js/strati.js';
import { pannello } from '../js/facciate.js';
const DA = process.env.DA || '/tmp/cnp/palazzi/modelli', qui = new URL('..', import.meta.url).pathname;
export const PARTI = ['telaio', 'ante', 'vetri', 'schegge', 'giu', 'mezzo', 'storto', 'assi', 'stanza', 'tenda', 'grata', 'antaRotta', 'rotto', 'cose', 'edera', 'extra'];
export const maschera = (t) => (t || '').split('+').filter(Boolean).reduce((m, n) => { const i = PARTI.indexOf(n); if (i < 0) throw new Error('parte sconosciuta: ' + n); return m | 1 << i; }, 0);
const STILI = {
  intonaco: { s1: 'intonaco', s2: 'mattoniRossi', t: [1.05, 0.93, 0.76], cornice: ['intonaco', [1.12, 1.08, 1]], infisso: [0.30, 0.31, 0.32], stecche: [0.42, 0.44, 0.40] },
  epoca: { s1: 'intonacoRotto', s2: 'mattoniRotti', t: [1.05, 0.88, 0.70], cornice: ['intonaco', [1.15, 1.10, 1.02]], infisso: [0.55, 0.53, 0.48], stecche: [0.12, 0.20, 0.14] },
  mattoni: { s1: 'mattoniRossi', s2: 'mattoniRotti', t: [1, 1, 1], cornice: ['cemento', [1.1, 1.06, 1]], infisso: [0.50, 0.48, 0.43], stecche: [0.25, 0.22, 0.18] },
  officina: { s1: 'mattoniScuri', s2: 'mattoniRotti', t: [1, 1, 1], cornice: ['cemento', [1, 1, 1]], infisso: [0.13, 0.16, 0.16], stecche: [0.2, 0.22, 0.2] },
  uffici: { s1: 'cemento', s2: 'cemento', t: [1, 1, 1], cornice: ['pannelli', [0.9, 0.95, 1]], infisso: [0.10, 0.10, 0.11], stecche: [0.45, 0.45, 0.43] },
};
const memo = {}; const strato = async (nome) => memo[nome] ||= (async () => { const n = String(ST[nome]).padStart(2, '0'); return { a: await trama(`${qui}assets/superfici/${n}c.webp`, 512), n: existsSync(`${qui}assets/superfici/${n}n.jpg`) ? await trama(`${qui}assets/superfici/${n}n.jpg`, 512) : null, m: STRATI[ST[nome]][1] }; })();
export function leggi(nome, da = DA) { // un modulo appena uscito da Blender: per ogni livello punti (10 numeri) e triangoli
  const j = JSON.parse(readFileSync(`${da}/${nome}.json`)), b = readFileSync(`${da}/${nome}.bin`), a = b.buffer.slice(b.byteOffset, b.byteOffset + b.length); let o = 0; const V = j.liv.map(([n]) => { const r = new Float32Array(a, o, n * 10); o += n * 40; return r; }), I = j.liv.map(([, n]) => { const r = new Uint32Array(a, o, n); o += n * 4; return r; }); return { ...j, V, I };
}
// raccoglie i triangoli di un modulo per superficie e palazzo. M: funzione che porta un punto (w = 1) o una normale (w = 0) nel mondo; specchio: copia allo specchio; fum: fuliggine ai quattro angoli (basso sinistra, basso destra, alto destra, alto sinistra); largo: larghezza del modulo
export function raccogli(gruppi, m, { liv = 0, visibili = 0, stile = STILI.intonaco, M = null, specchio = 0, fum = null, largo = 3 } = {}) {
  const V = m.V[liv], I = m.I[liv], W = M || ((x, y, z) => [x, y, z]), segno = specchio ? -1 : 1;
  for (let t = 0; t < I.length; t += 3) {
    const o = I[t] * 10, su = (V[o + 7] >> 6) * 0.03, parte = V[o + 7] & 63; if (parte > 32 ? visibili >> (parte - 33) & 1 : parte && !(visibili >> (parte - 1) & 1)) continue; const s = pannello(V[o + 6], visibili), ch = s > 99 && s !== 104 && s !== 105 && s !== 112 ? s + ':' + (stile.id || '') : s; let g = gruppi.get(ch); if (!g) gruppi.set(ch, g = { s, stile, p: [], n: [], uv: [], oc: [] });
    const q3 = specchio ? [0, 2, 1] : [0, 1, 2], N = q3.map((q) => { const k = I[t + q] * 10; return W(V[k + 3], V[k + 4], V[k + 5], 0); }), a = N[0].map((x, q) => x + N[1][q] + N[2][q]), b = a.map(Math.abs);
    for (let q = 0; q < 3; q++) {
      const k = I[t + q3[q]] * 10, [x, y, z] = W(V[k], V[k + 1], V[k + 2] + su, 1); g.p.push(x, y, z); g.n.push(...N[q]); let fu = V[k + 8]; if (fum) { const c = Math.min(1, Math.max(0, V[k] / largo)), h = Math.min(1, Math.max(0, V[k + 1] / 3.3)); fu = Math.max(fu, (fum[0] * (1 - c) + fum[1] * c) * (1 - h) + (fum[3] * (1 - c) + fum[2] * c) * h); }
      g.oc.push((V[k + 9] || 1) * (1 - 0.85 * fu)); if (b[1] > b[0] && b[1] > b[2]) g.uv.push(x, z * Math.sign(a[1])); else if (b[0] > b[2]) g.uv.push(-z * Math.sign(a[0]), -y); else g.uv.push(x * Math.sign(a[2]), -y);
    }
  }
}
export async function dipingi(v, gruppi, forza = 1) {
  for (const g of gruppi.values()) {
    const { s, stile } = g; let nome = Object.keys(ST).find((k) => ST[k] === s), t = [1, 1, 1], piatto = null; const f = (c) => { piatto = c; };
    if (s === 100) { nome = stile.s1; t = stile.t; } else if (s === 101) nome = stile.s2; else if (s === 102) [nome, t] = stile.cornice; else if (s === 103) f(stile.infisso); else if (s === 104) f([0.20, 0.25, 0.27]); else if (s === 105) f([0.02, 0.02, 0.022]); else if (s === 106) f(stile.stecche); else if (s === 107) f(stile.insegna || [0.35, 0.08, 0.06]); else if (s === 108) { nome = 'ruggine'; t = [0.6, 0.6, 0.62]; } else if (s === 109) f(stile.stoffa || [0.42, 0.36, 0.27]); else if (s === 110) { nome = 'intonaco'; t = [0.75, 0.82, 0.66]; } else if (s === 111) { nome = 'intonaco'; t = [0.95, 0.68, 0.55]; } else if (s === 112) f([0.01, 0.01, 0.01]); else if (s === 113) { nome = 'cemento'; t = [1.35, 1.32, 1.25]; }
    const n = g.p.length / 3, i = Uint32Array.from({ length: n }, (_, k) => k), T = piatto ? null : await strato(nome); v.disegna({ p: g.p, n: g.n, oc: g.oc, i, uv: T ? g.uv.map((x) => x / T.m) : g.uv, trama: T?.a, normale: T?.n, tinta: (piatto || t).map((x) => x * (piatto ? 1 : forza)), lucido: s === 104 ? 0.9 : 0.12 });
  }
}
export async function disegna(v, m, opz) { const g = new Map(); raccogli(g, m, opz); await dipingi(v, g); }
export { STILI };
if (process.argv[1]?.endsWith('guarda-palazzi.mjs')) {
  const [file, col, lista, lato = 640] = process.argv.slice(2), E = process.env, viste = [], g = (+(E.GIRO ?? -28)) * Math.PI / 180, al = (+(E.ALZA ?? 12)) * Math.PI / 180;
  for (const q of lista.split(',')) {
    const [nome, parti, st] = q.split(':'), m = leggi(nome), c = E.MIRA ? E.MIRA.split('/').map(Number) : m.da.map((x, i) => (x + m.a[i]) / 2), r = Math.hypot(...m.a.map((x, i) => x - m.da[i])) / 2 / (+(E.VIC || 1)), d = r / Math.tan(20 * Math.PI / 180) * 1.02;
    const v = new Vista(+lato, Math.round(lato * 0.82), { sole: [-0.35, 0.65, 0.68] }).camera([c[0] + Math.sin(g) * Math.cos(al) * d, c[1] + Math.sin(al) * d, c[2] + Math.cos(g) * Math.cos(al) * d], c, 40); await disegna(v, m, { liv: +(E.LIV || 0), visibili: maschera(parti), stile: STILI[st || 'intonaco'] }); viste.push(v);
  }
  await foglio(viste, +col, file); console.log('fatto', file);
}
