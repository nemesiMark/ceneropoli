// Mappa piccola durante un'ondata: pallini rossi vicini e sul bordo, partita iniziale, finestra stretta.
export default async ({ pag, vai, scatto, dico }) => {
  dico(await vai(async () => { const G = __C.G; localStorage.clear(); G.nuovaPartita(); await new Promise((f) => setTimeout(f, 400)); const a = { rott: G.rottami, mun: G.lotta.mun.corte }; G.giocatore.immortale = true; G.ondate.n = 4; G.com.nuovi.add('Enter'); __C.avanti(14); const t = performance.now(); for (let i = 0; i < 200; i++) G.cartina.piccola(G.hud.cMini, 200); G.hud.cMini.getImageData(0, 0, 1, 1); const p = G.giocatore.p; return { ...a, vivi: G.orda.vivi.length, vicini: G.orda.vivi.filter((z) => Math.max(Math.abs(z.x - p.x), Math.abs(z.z - p.z)) < 57).length, msPerDisegno: (performance.now() - t) / 200 }; }));
  await vai(() => __C.avanti(0.1)); await scatto('m1');
  await pag.setViewport({ width: 940, height: 640 }); await new Promise((f) => setTimeout(f, 500)); await vai(() => __C.avanti(0.1)); await scatto('m2');
};
