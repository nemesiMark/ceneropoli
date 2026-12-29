// Schermate in ordine: fine ondata, negozio con acquisti, cartina, pausa, menu iniziale, partita ripresa, morte e verbale. Una foto per ciascuna.
export default async ({ pag, vai, scatto, dico }) => {
  const poi = (ms = 350) => new Promise((f) => setTimeout(f, ms));
  await vai(async () => { const G = __C.G; localStorage.clear(); G.nuovaPartita(); await new Promise((f) => setTimeout(f, 300)); __C.avanti(0.5); G.com.nuovi.add('Enter'); __C.avanti(6); for (let k = 0; k < 40 && G.ondate.fase === 'ondata'; k++) { for (const z of [...G.orda.vivi]) G.orda.danno ? G.orda.danno(z, 999, {}) : 0; __C.avanti(1); } });
  dico(await vai(() => { const G = __C.G; return { fase: G.ondate.fase, n: G.ondate.n, rott: G.rottami, tPausa: +G.ondate.tPausa.toFixed(1), salvato: JSON.parse(localStorage.getItem('ceneropoli.v1') || '{}').partita }; }));
  await vai(() => { __C.avanti(1); }); await poi(300); await scatto('s0-finita');
  await vai(() => { const G = __C.G; G.rottami = 2650; G.com.nuovi.add('KeyB'); __C.avanti(0.05); }); await poi(); await scatto('s1-negozio');
  const voci = await vai(() => [...document.querySelectorAll('#negozio button')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()).slice(0, 60)); dico(voci.length, voci.join(' | ').slice(0, 1500));
  await vai(() => { const n = __C.G.negozio; n.compra('a:pompa'); n.compra('m:cartucce'); n.compra('o:torretta'); n.compra('e:casco'); }); await poi(); await scatto('s2-comprato');
  dico(await vai(async () => { const G = __C.G; const e = new KeyboardEvent('keydown', { code: 'Escape', bubbles: true, cancelable: true }); document.dispatchEvent(e); await new Promise((f) => setTimeout(f, 400)); return { stato: G.stato, rott: G.rottami, armi: [...G.lotta.armi.keys()], ord: G.lotta.ordigni, equip: [...G.giocatore.equip] }; }));
  dico(await vai(async () => { const G = __C.G; if (G.stato !== 'gioco') G.chiudiNegozio(); await new Promise((f) => setTimeout(f, 300)); G.lotta.scegli('pompa'); __C.avanti(1.5); G.com.nuovi.add('KeyM'); __C.avanti(0.3); return G.stato; })); await poi(); await scatto('s3-cartina');
  await vai(async () => { const G = __C.G; G.com.nuovi.add('KeyM'); __C.avanti(0.2); G.pausa(); }); await poi(); await scatto('s4-pausa');
  dico(await vai(async () => { const G = __C.G, prima = JSON.stringify([G.rottami, [...G.lotta.armi], G.lotta.mun, G.lotta.ordigni, [...G.giocatore.equip], G.giocatore.p.x.toFixed(1), G.giocatore.p.z.toFixed(1)]); G.esci(); await new Promise((f) => setTimeout(f, 500)); window.PR = prima; return prima; })); await poi(600); await scatto('s5-menu');
  dico(await vai(async () => { const G = __C.G; G.continua(); await new Promise((f) => setTimeout(f, 500)); const dopo = JSON.stringify([G.rottami, [...G.lotta.armi], G.lotta.mun, G.lotta.ordigni, [...G.giocatore.equip], G.giocatore.p.x.toFixed(1), G.giocatore.p.z.toFixed(1)]); __C.avanti(1); return { uguale: dopo === PR, dopo, n: G.ondate.n, fase: G.ondate.fase, t: G.ondate.tPausa, stato: G.stato }; })); await scatto('s6-ripresa');
  // morte
  await vai(() => { const G = __C.G; G.ondate.n = 4; G.com.nuovi.add('Enter'); __C.avanti(0.3); }); await vai(() => { const G = __C.G; __C.avanti(25, 1 / 60, () => { const g = G.giocatore; return g.vita < 60; }); for (let k = 0; k < 30 && G.giocatore.p.vivo; k++) { __C.avanti(0.05); G.giocatore.feri(999, G.giocatore.p.x + 1, G.giocatore.p.z, 'morso'); } __C.avanti(2.4); }); await scatto('s7-cade'); dico(await vai(() => { __C.avanti(3); return __C.G.stato; })); await poi(); await scatto('s8-fine');
  dico(await vai(() => JSON.parse(localStorage.getItem('ceneropoli.v1'))));
};
