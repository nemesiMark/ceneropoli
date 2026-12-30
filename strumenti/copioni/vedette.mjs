// Torri di guardia nel gioco vero: invito, salita con E, vista dal piano, zombie che salgono, discesa. Una foto per ogni passo, per il legno e per il ferro.
export default async ({ vai, scena, scatto, dico }) => {
  await vai(async () => {
    const G = __C.G; localStorage.clear(); G.nuovaPartita(); await new Promise((f) => setTimeout(f, 300)); G.ondate.tPausa = 99999; G.tGuida = 99; G.iGuida = 9; G.giocatore.immortale = true; __C.avanti(0.3);
    window.PUNTO = (v, a, b) => [v.x + a * v.c + b * v.s, v.z - a * v.s + b * v.c]; // a: di lato, b: davanti alla scaletta
    window.OCCHIO = (x, y, z, X, Y, Z) => { const c = __C.cam; c.position.set(x, y, z); c.rotation.set(Math.atan2(Y - y, Math.hypot(X - x, Z - z)), Math.atan2(x - X, z - Z), 0); c.updateMatrixWorld(); for (let i = 0; i < 3; i++) G.quadro(0.016); }; // camera libera, vale fino al passo dopo
  });
  for (const [t, n] of [['vedetta1', 'legno'], ['vedetta2', 'ferro']]) {
    dico(n, await vai((t) => { const G = __C.G, p = G.giocatore.p, d = (v) => Math.hypot(v.x - p.x, v.z - p.z), v = (window.V = __C.M.vedette.filter((v) => v.t === t).sort((a, b) => d(a) - d(b))[0]), [x, z] = PUNTO(v, 5, 11); for (const z of [...G.orda.vivi]) G.ondate.togli(z); __C.porta(x, v.y, z, v.r); __C.avanti(0.2); OCCHIO(x, v.y + 1.65, z, v.x, v.y + v.T.alto * 0.62, v.z); return { x: +v.x.toFixed(1), y: +v.y.toFixed(2), z: +v.z.toFixed(1), piano: v.T.alto }; }, t)); await scena(n + '1-da-terra');
    dico('  invito', await vai(() => { const v = V, [x, z] = PUNTO(v, 0, 2.95); __C.porta(x, v.y, z, v.r, 0.2); __C.avanti(0.15); return document.querySelector('.azione')?.innerText || 'nessun invito'; })); await scatto(n + '2-invito');
    await vai(() => { __C.G.com.nuovi.add('KeyE'); __C.avanti(1.6); }); await scatto(n + '3-scaletta');
    dico('  in cima', await vai(() => { const g = __C.G.giocatore, v = V; let s = 1.6; for (; g.scala && s < 8; s += 0.05) __C.avanti(0.05); __C.avanti(0.3); return { secondi: +s.toFixed(1), differenza: +(g.p.y - v.y - v.T.alto).toFixed(3), sullaTorre: g.p.torre === v }; }));
    for (const [k, i] of [[0, -0.1], [1, -0.18], [2, -0.35]]) { await vai((k, i) => { const g = __C.G.giocatore; g.r = V.r + k * Math.PI * 0.75; g.i = i; __C.avanti(0.05); }, k, i); await scatto(`${n}4-dal-piano${k}`); }
    // sei vaganti, quattro corridori e un corazzato attorno alla torre
    dico('  salgono', await vai(() => {
      const G = __C.G, { M, NAV } = __C, v = V; let n = 0; for (let k = 0; k < 900 && n < 11; k++) { const a = Math.random() * 6.283, q = 9 + Math.random() * 12, x = v.x + Math.cos(a) * q, z = v.z + Math.sin(a) * q, c = Math.floor(z) * 480 + Math.floor(x); if (M.edDi[c] || M.blocco[c] || !(NAV.quota[c] > -5)) continue; G.orda.crea(n < 6 ? 'vagante' : n < 10 ? 'corridore' : 'corazzato', x, NAV.quota[c], z, { forza: 1 }); n++; }
      const g = G.giocatore; g.r = v.r + Math.PI; g.i = -1.05; let s = 0; __C.avanti(45, 1 / 60, () => { s += 1 / 60; return G.orda.vivi.some((z) => z.stato === 'scala' && z.q > v.T.alto * 0.45); }); const z = G.orda.vivi.find((z) => z.stato === 'scala'); if (z) { const [x, w] = PUNTO(v, 3.4, 5.2); OCCHIO(x, v.y + 2.2, w, v.x + v.s, v.y + v.T.alto * 0.5, v.z + v.c); } return { nati: n, secondi: +s.toFixed(1), chi: z?.tipo || 'nessuno' };
    })); await scena(n + '5-sale');
    await vai(() => __C.avanti(0.02)); await scatto(n + '6-dall-alto');
    dico('  dopo 12 s', await vai(() => { const G = __C.G, v = V; __C.avanti(12); const su = G.orda.vivi.filter((z) => z.torre === v && z.stato !== 'scala'), r = { sulPiano: su.map((z) => z.tipo), scala: G.orda.vivi.filter((z) => z.stato === 'scala').length, sotto: G.orda.vivi.filter((z) => z.torre !== v && z.d < 14).length }, a = su[0]; if (a) { const g = G.giocatore; g.r = Math.atan2(g.p.x - a.x, g.p.z - a.z); g.i = -0.05; __C.avanti(0.02); } return r; })); await scatto(n + '7-sul-piano');
    dico('  discesa', await vai(() => { const G = __C.G, g = G.giocatore, v = V; for (const z of [...G.orda.vivi]) G.ondate.togli(z); const [x, z] = PUNTO(v, 0, 0.4); __C.porta(x, v.y + v.T.alto, z, v.r + Math.PI, -0.5); __C.avanti(0.2); G.com.nuovi.add('KeyE'); let s = 0; for (; (g.scala || s < 0.2) && s < 8; s += 0.05) __C.avanti(0.05); __C.avanti(0.3); return { secondi: +s.toFixed(1), daTerra: +(g.p.y - v.y).toFixed(3), aTerra: g.p.aTerra }; }));
  }
};
