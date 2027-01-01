// ciclo vero nei posti più pesanti (parco, piazza, campo, vie, cortili): si gira su sé stessi per 7 secondi. Stampa i tempi dei fotogrammi e la risoluzione scelta dal gioco. Densità 2, come lo schermo di un MacBook
export const opzioni = { modo: 'vero', q: process.env.QUAL || 'media', dpr: 2 };
const POSTI = [['parco nord', 186, 414, 0.3], ['parco sud', 213, 455, 0], ['piazza', 205, 294, 0.5], ['cortile verde', 292, 320, 0], ['campo', 427, 62, 0], ['via', 165, 294, 2.4], ['cimitero', 446, 30, 1.5], ['giardino', 236, 101, 2]];
export default async ({ pag, vai, dico, errori }) => {
  const poi = (ms) => new Promise((f) => setTimeout(f, ms));
  await vai(() => { let el = null; Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => el }); Element.prototype.requestPointerLock = function () { el = this; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 20); return Promise.resolve(); }; document.exitPointerLock = () => { if (!el) return; el = null; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 5); }; });
  await vai(() => localStorage.clear()); const b = await pag.$('button[data-a=nuova], button.placca'); await b.click(); await poi(1500);
  await vai(() => { const G = __C.G; window.FR = []; window.GIRA = 0; let p = performance.now(); const f = (t) => { FR.push(t - p); G.giocatore.r += GIRA * (t - p) / 1000; G.ondate.tPausa = 99; p = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const M = (process.env.POSTI || '').split(',').filter(Boolean), momento = process.env.MOMENTO; if (momento) await vai((m) => __C.G.motore.ambiente.momento?.(m), +momento);
  for (const [nome, x, z, r] of POSTI) {
    if (M.length && !M.includes(nome)) continue;
    await vai((x, z, r) => { const G = __C.G, m = G.motore; __C.porta(x + 0.5, 0, z + 0.5, r, 0); m.scala = 1; m.misura(); m.attesa = 1; m.tetto = 1.1; m.divieto = 0; m.prima = m.basso = m.limite = m.certo = 0; m.soglia = 18.5; m.pena = 30; m.media = m.corto = 16; window.GIRA = 1.25; }, x, z, r); await poi(300); await vai(() => FR.splice(0));
    const legge = () => vai(() => { const a = FR.splice(0).slice(1).sort((x, y) => x - y), n = a.length; return { fot: +(1000 * n / a.reduce((s, v) => s + v, 0)).toFixed(1), p95: +a[Math.floor(n * 0.95)].toFixed(1), max: +a[n - 1].toFixed(1), scala: +__C.G.motore.scala.toFixed(2), punti: __C.G.motore.post.w + '×' + __C.G.motore.post.h }; });
    await poi(1900); const prima = await legge(); await poi(3300); await legge(); await poi(2200); dico(nome.padEnd(14), 'inizio', prima, 'a regime', await legge());
  }
};
