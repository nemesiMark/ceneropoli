// Il giocatore sta sul tetto di ogni autobus: gli zombie devono salire. Una riga per posizione, con i secondi che servono.
export default async ({ vai, scena, scatto, dico }) => {
  await vai(async () => { const G = __C.G; localStorage.clear(); G.nuovaPartita(); await new Promise((f) => setTimeout(f, 300)); G.ondate.tPausa = 99999; G.tGuida = 99; G.iGuida = 9; G.giocatore.immortale = true; __C.avanti(0.3); });
  dico('autobus', await vai(() => {
    const G = __C.G, F = __C.F, M = __C.M, NAV = __C.NAV; const l = M.urti.filter((u) => u.di?.t === 'autobus' && !u.vuoto); const r = [];
    for (const u of l) for (const q of [0, 0.8]) {
      for (const z of [...G.orda.vivi]) G.ondate.togli(z); while (G.orda.morti.length) G.orda.toglieMorto(0); const b = u.hx > u.hz ? [q * u.hx, 0] : [0, q * u.hz], x = u.x + b[0] * u.c + b[1] * u.s, z = u.z - b[0] * u.s + b[1] * u.c; __C.porta(x, u.y1 + 0.05, z, 0, -0.5); __C.avanti(0.3); const p = G.giocatore.p, su = !!p.su; let n = 0; for (let a = 0; a < 6.28 && n < 5; a += 0.5) { const zx = x + Math.sin(a) * 9, zz = z + Math.cos(a) * 9, kk = NAV.nodoIn(zx, 0, zz); if (kk >= 0 && !M.blocco[kk] && NAV.dist[kk] < 60000) { G.orda.crea('vagante', zx, NAV.quota[kk], zz, { forza: 1 }); n++; } }
      let t = 0, sopra = 0; __C.avanti(40, 1 / 60, () => { t += 1 / 60; p.x = x; p.z = z; if (!sopra && G.orda.vivi.some((o) => o.y > u.y1 - 0.4)) sopra = t; return sopra; });
      r.push([Math.round(u.x), Math.round(u.z), +u.hx.toFixed(1), +u.hz.toFixed(1), +u.y1.toFixed(2), su ? 1 : 0, n, +sopra.toFixed(1), sopra ? '' : G.orda.vivi.map((o) => [+(o.x - u.x).toFixed(1), +(o.z - u.z).toFixed(1), +o.y.toFixed(1), o.stato, o.dist].join(' ')).join(' | ')]); }
    return r; }));
};
