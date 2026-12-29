// HUD e negozio a quattro misure di finestra: nessun elemento fuori, nessuno scorrimento orizzontale.
export default async ({ pag, vai, dico, out }) => {
  const foto = async (n) => { await pag.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 84 }); };
  await vai(async () => { document.querySelector('.striscia-prova')?.remove(); const G = __C.G; localStorage.clear(); G.nuovaPartita(); await new Promise((f) => setTimeout(f, 300)); G.ondate.tPausa = 44; G.rottami = 2400; G.giocatore.immortale = true; for (const id of ['pompa', 'assalto']) { G.lotta.prendi(id); await G.mano.prepara(id); } __C.avanti(1); });
  for (const [w, h] of [[1024, 700], [1180, 760], [900, 640], [1440, 900]]) {
    await pag.setViewport({ width: w, height: h }); await vai(() => new Promise((f) => setTimeout(f, 250)));
    await vai(() => { const G = __C.G; G.motore.finestra(); G.hud.misura(); __C.avanti(0.3); G.hud.annuncio('Ondata 5', 'Arriva un colosso. I gonfi scoppiano: tienili lontani.'); for (let i = 0; i < 6; i++) __C.avanti(0.05); }); await vai(() => new Promise((f) => setTimeout(f, 450))); await foto(`${w}-gioco`);
    await vai(() => { __C.G.apriNegozio(); }); await vai(() => new Promise((f) => setTimeout(f, 400)));
    for (const v of ['a:assalto', 'o:torretta', 'e:kit', 'm:corte']) { const r = await vai((v) => { const N = __C.G.negozio; N.guarda(v); const s = document.querySelector('.m-scheda'), b = s.getBoundingClientRect(), n = document.querySelector('#negozio'); const f = [...s.querySelectorAll('*')].filter((e) => { const c = e.getBoundingClientRect(); return c.width && (c.right > b.right + 1 || c.bottom > b.bottom + 1 || c.left < b.left - 1); }).map((e) => e.className || e.tagName); return { v, alto: Math.round(b.height), da: Math.round(b.top), a: Math.round(b.bottom), finestra: innerHeight, scorre: n.scrollHeight - n.clientHeight, largo: n.scrollWidth - n.clientWidth, fuori: f }; }, v); dico(w, r); if (v === 'a:assalto' || v === 'o:torretta') await foto(`${w}-${v.replace(':', '-')}`); }
    await vai(() => { const n = document.querySelector('#negozio'); n.scrollTop = 9999; }); await vai(() => new Promise((f) => setTimeout(f, 120))); if (w < 1200) await foto(`${w}-giu`);
    await vai(() => __C.G.chiudiNegozio()); await vai(() => new Promise((f) => setTimeout(f, 150)));
  }
};
