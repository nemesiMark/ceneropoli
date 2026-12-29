// Gioca più ondate di seguito, con acquisti nelle pause. Stampa una riga per ondata.
export const opzioni = { q: 'bassa' };
export default async ({ vai, scatto, dico }) => {
  const N = +(process.env.ONDE || 10), seme = +(process.env.SEME || 1);
  await vai(async (seme) => { let s = seme * 7919 + 13; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; const { Automa } = await import('/strumenti/automa.js'); const G = __C.G; localStorage.clear(); G.nuovaPartita(); await new Promise((f) => setTimeout(f, 300)); window.A = new Automa(G); __C.avanti(1); }, seme);
  for (let w = 1; w <= N; w++) {
    const r = await vai(async () => { const G = __C.G, l = G.lotta, r0 = G.rottami, s0 = { ...l.stat }, t0 = G.tempo; let min = 100, danni = 0, prec = G.giocatore.vita + G.giocatore.corazza, vMax = 0; const perTipo = {}; const u0 = G.orda; G.com.nuovi.add('Enter'); __C.avanti(0.1); const n = G.ondate.n, tot = G.ondate.totale;
      const t1 = performance.now(); let passi = 0; for (let i = 0; i < 60; i++) { const e = __C.avanti(6, 1 / 60, () => { A.passo(1 / 60); const v = G.giocatore.vita + G.giocatore.corazza; if (v < prec) danni += prec - v; prec = v; min = Math.min(min, G.giocatore.vita); vMax = Math.max(vMax, G.orda.vivi.length); return G.ondate.fase === 'pausa'; }); passi += e.n; if (e.stato !== 'gioco' || G.ondate.fase === 'pausa') break; }
      const ms = (performance.now() - t1) / passi, o = { n, tot, durata: Math.round(G.tempo - t0), stato: G.stato, vivo: G.giocatore.p.vivo, spari: l.stat.spari - s0.spari, segno: l.stat.aSegno - s0.aSegno, teste: l.stat.teste - s0.teste, uccisi: l.stat.uccisioni - s0.uccisioni, danni: Math.round(danni), min: Math.round(min), vMax, presi: G.rottami - r0, rott: G.rottami, mun: { ...l.mun }, kit: l.kit, ms: +ms.toFixed(2) };
      if (G.giocatore.p.vivo && G.stato === 'gioco') { const s = A.spesa(); await new Promise((f) => setTimeout(f, 60)); o.spesa = s.join(' '); o.resto = G.rottami; o.dopo = G.stato; __C.avanti(1.5, 1 / 60, () => A.passo(1 / 60)); } else { o.causa = G.giocatore.causa; o.vivi = G.orda.vivi.length; } return o; });
    dico(r); if (!r.vivo || r.stato !== 'gioco') { await scatto('morte'); break; }
  }
};
