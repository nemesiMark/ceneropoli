// Fucile di precisione dal piano di una torre: foto a 4, 8 e 14 ingrandimenti, tempi di un fotogramma, tiri alla testa a distanze crescenti.
export default async ({ vai, scatto, dico }) => {
  dico('posto', await vai(async () => {
    const G = __C.G, { M, F, NAV } = __C, g = G.giocatore, l = G.lotta; localStorage.clear(); G.nuovaPartita(); await new Promise((f) => setTimeout(f, 300)); G.ondate.tPausa = 99999; G.tGuida = 99; G.iGuida = 9; g.immortale = true; l.prendi('precisione'); await G.mano.prepara('precisione'); __C.avanti(0.3); l.scegli('precisione'); l.mun.precisione = 90;
    // la torre e la direzione da cui si vede più lontano a terra
    let b = null; for (const v of M.vedette) for (let k = 0; k < 256; k++) { const r = (k / 256) * 2 * Math.PI, ox = v.x, oy = v.y + v.T.alto + 1.62, oz = v.z, liberi = []; for (let q = 30; q <= 330; q += 10) { const x = ox - Math.sin(r) * q, z = oz - Math.cos(r) * q, c = Math.floor(z) * 480 + Math.floor(x); if (x < 4 || z < 4 || x > 476 || z > 476) break; if (M.edDi[c] || M.blocco[c] || !(NAV.quota[c] > -5) || !F.libera(ox - Math.sin(r) * 2.4, oy, oz - Math.cos(r) * 2.4, x, NAV.quota[c] + 1.55, z)) continue; liberi.push([q, x, NAV.quota[c], z]); } if (liberi.length > 5 && (!b || liberi.at(-1)[0] + liberi.length * 4 > b.voto)) b = { v, r, liberi, voto: liberi.at(-1)[0] + liberi.length * 4 }; }
    window.B = b; const n = b.liberi.length; window.SCELTI = [...new Set([0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * (n - 1))))].map((i) => b.liberi[i]);
    window.MIRA = (X, Y, Z) => { const o = g.occhio, x = X - o.x, y = Y - o.y, z = Z - o.z; g.r = Math.atan2(-x, -z) - (g.rinR || 0); g.i = Math.atan2(y, Math.hypot(x, z)) - (g.rinI || 0); };
    const s = 1.1; __C.porta(b.v.x - Math.sin(b.r) * s, b.v.y + b.v.T.alto, b.v.z - Math.cos(b.r) * s, b.r, -0.03); __C.avanti(0.4); return { torre: b.v.t, x: +b.v.x.toFixed(0), z: +b.v.z.toFixed(0), distanze: SCELTI.map((q) => q[0]) };
  }));
  const tempo = () => vai(() => __C.tempo(24)); await scatto('zoom0'); dico('senza ottica', await tempo());
  await vai(() => { const G = __C.G; for (const [q, x, y, z] of SCELTI) for (let k = -1; k < 2; k++) { const w = G.orda.crea(k ? 'vagante' : 'corridore', x + k * 1.4 * Math.cos(B.r), y, z - k * 1.4 * Math.sin(B.r), { forza: 1 }); if (w) w.prova = q; } __C.avanti(0.3); });
  for (const [k, n] of [[0, '4x'], [1, '8x'], [2, '14x']]) {
    await vai((k) => { const G = __C.G; G.com.des = true; G.lotta.zoom = k; const w = G.orda.vivi.filter((w) => w.prova === SCELTI[Math.min(k + 1, SCELTI.length - 1)][0])[0]; for (let i = 0; i < 40; i++) { if (w) MIRA(w.P[12] || w.x, w.P[13] || w.y + 1.5, w.P[14] || w.z); __C.avanti(0.02); } }, k); await scatto('zoom' + n); dico(n, await tempo());
  }
  // un colpo alla testa per ogni distanza: lo zombie cammina, la mira lo segue
  dico('tiri', await vai(() => { const G = __C.G, l = G.lotta, esiti = []; for (const w of [...G.orda.vivi]) G.ondate.togli(w); for (const [q, x, y, z] of SCELTI) { const e = { metri: q, vita: 0, colpi: 0 }; const w = G.orda.crea('vagante', x, y, z, { forza: 1 }); if (!w) continue; __C.avanti(0.3); e.vita = Math.round(w.vita); for (let t = 0; t < 12 && w.vita > 0; t += 0.02) { MIRA(w.P[12], w.P[13], w.P[14]); if (t > 0.6 && l.tSparo > 1.4 && !l.ric && !G.mano.az) { G.com.sin = G.com.clicS = true; if (l.arma.colpi > 0) e.colpi++; } __C.avanti(0.02); G.com.sin = G.com.clicS = false; } e.ucciso = w.vita <= 0; if (w.vita > 0) G.ondate.togli(w); esiti.push(e); __C.avanti(1.5); } return esiti; }));
};
