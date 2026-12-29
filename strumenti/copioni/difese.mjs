// Barricata, filo spinato e torretta: anteprima, posa ed effetto sugli zombie.
export default async ({ vai, scatto, scena, dico }) => {
  await vai(async () => { const G = __C.G; localStorage.clear(); G.nuovaPartita(); await new Promise((f) => setTimeout(f, 300)); G.ondate.tPausa = 9999; G.tGuida = 99; G.iGuida = 9; const l = G.lotta; for (const o in l.ordigni) l.ordigni[o] = 5; __C.avanti(0.5); __C.vai(185, 0, 306, Math.PI, -0.12, 0); __C.avanti(0.2); });
  const metti = async (o, r, foto) => { await vai(({ o, r }) => { const G = __C.G; G.giocatore.r = r; G.lotta.ordigno = o; G.com.giu.add('KeyG'); G.com.nuovi.add('KeyG'); __C.avanti(0.25); }, { o, r }); if (foto) await scatto('ante-' + o); await vai(() => { __C.G.com.giu.delete('KeyG'); __C.avanti(0.8); }); };
  await metti('barricata', Math.PI, true); await metti('filo', Math.PI + 0.9, true); await metti('torretta', Math.PI - 0.9, true);
  await vai(() => { const G = __C.G; G.lotta.ordigno = 'mina'; G.giocatore.r = Math.PI + 0.45; G.com.nuovi.add('KeyG'); __C.avanti(0.17); }); await scena('posa-mina'); await vai(() => { __C.avanti(0.7); __C.G.giocatore.r = Math.PI - 0.4; G = __C.G; G.lotta.ordigno = 'carica'; G.giocatore.i = -0.6; G.com.nuovi.add('KeyG'); __C.avanti(1.5); });
  dico(await vai(() => { const l = __C.G.lotta; return { mine: l.mine.length, cariche: l.cariche.length, difese: l.difese.map((d) => [d.id, +d.x.toFixed(2), +d.z.toFixed(2), +d.r.toFixed(2), Math.round(d.vita)]) }; }));
  await vai(() => { __C.vai(185, 0, 300, Math.PI, -0.1, 0); __C.G.lotta.scegli('pistola'); __C.avanti(0.6); }); await scena('d-dietro');
  await vai(() => { __C.vai(188.5, 0, 312, Math.atan2(3.5, 4) , -0.12, 0); __C.avanti(0.6); }); await scena('d-davanti');
  // assalto: dieci zombie dal lato sud
  await vai(() => { const G = __C.G; __C.vai(185, 0, 301, Math.PI, -0.08, 0); for (let i = 0; i < 12; i++) G.orda.crea(i % 4 ? 'vagante' : 'corridore', 179 + i * 1.1, 0, 318 + (i % 3) * 1.5, { forza: 1 }); G.giocatore.immortale = true; __C.avanti(3); }); await scena('assalto1');
  for (let i = 2; i < 6; i++) { dico(await vai(() => { __C.avanti(2.2); const l = __C.G.lotta; return { vivi: __C.G.orda.vivi.length, dif: l.difese.map((d) => [d.id, Math.round(d.vita), d.colpi]), mine: l.mine.length }; })); await scena('assalto' + i); }
};
