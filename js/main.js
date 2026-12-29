// Avvio: controlla che il computer basti, prepara il gioco e mostra l'avviso iniziale.
import { Gioco } from './gioco.js';
const par = new URLSearchParams(location.search), q = (s) => document.querySelector(s), canvas = q('#scena'), prova = par.get('prova');
const G = new Gioco({ canvas, hud: q('#hud'), cartina: q('#cartina'), negozio: q('#negozio'), menu: q('#menu') }, par.get('q'));

const webgl = () => { try { const g = document.createElement('canvas').getContext('webgl2'), si = !!g && !!(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float')); g?.getExtension('WEBGL_lose_context')?.loseContext(); return si; } catch { return false; } };
async function avvia() {
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); G.guasto('La scheda video si è fermata. Ricarica la pagina: la partita riprende dall’ultima ondata superata.', true); });
  try { await G.prepara(); if (prova !== null) (await import('./prove.js')).agganci(G, prova); if (prova === null || prova === 'vero') G.parti(); } catch (e) {
    console.error(e); G.guasto(/File mancante|fetch|NetworkError|Load failed/.test(String(e?.message)) ? 'Non riesco a scaricare i dati del gioco. Controlla la connessione, poi ricarica la pagina.' : 'Qualcosa è andato storto durante la preparazione. Ricarica la pagina. Se succede ancora, scegli la qualità bassa.', true);
  }
}
if (!webgl()) G.guasto('Questo browser non può mostrare la città: manca WebGL 2. Usa una versione recente di Chrome, Edge, Firefox o Safari, con l’accelerazione grafica attiva.');
else if (prova === null && !matchMedia('(any-pointer: fine)').matches) G.menu.senzaMouse(avvia);
else avvia();
