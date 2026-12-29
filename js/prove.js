// Agganci per gli strumenti di prova. Si caricano solo con «?prova» nell'indirizzo, mai nel gioco normale.
//   ?prova        nessun ciclo: foto e misure di luoghi, zombie, armi (window.__C)
//   ?prova=gioco  il gioco vero, ma i fotogrammi li fa avanzare lo strumento con C.avanti()
//   ?prova=vero   il gioco normale, con in più window.__C
import * as THREE from 'three';
import { U } from './materiali.js';
import { TIPI } from './zombie.js';
import { ARMI, dati } from './arsenale.js';

export function agganci(G, modo) {
  const { motore, cam, orda, M, NAV, F, eff, mano, canvas } = G, C = (window.__C = { G, motore, cam, U, THREE, M, NAV, F, orda, TIPI, eff, mano, ARMI, dati, pronto: false });
  C.foto = (q = 0.9) => { G.quadro(0.016); return canvas.toDataURL('image/jpeg', q); };
  const gl = motore.r.getContext(), px = new Uint8Array(4), aspetta = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); C.aspetta = aspetta;
  C.tempo = (n = 40, dt = 0.016) => { G.quadro(dt); aspetta(); const t = performance.now(); let cpu = 0, max = 0; for (let i = 0; i < n; i++) { const c = performance.now(); G.quadro(dt); cpu += performance.now() - c; aspetta(); max = Math.max(max, performance.now() - c); } return { ms: +((performance.now() - t) / n).toFixed(2), max: +max.toFixed(1), cpu: +(cpu / n).toFixed(2), chiamate: motore.r.info.render.calls, triangoli: motore.r.info.render.triangles }; };
  C.porta = (x, y, z, r = 0, i = 0) => { const g = G.giocatore; Object.assign(g.p, { x, y, z, vy: 0 }); g.r = r; g.i = i; }; // sposta il giocatore
  C.vai = (x, y, z, r, i = 0, m) => { cam.position.set(x, y, z); cam.rotation.set(i, r, 0); if (m !== undefined) motore.ambiente.vai(m, true); for (let k = 0; k < 3; k++) G.quadro(k ? 0.016 : 30); };
  if (modo === 'gioco') {
    G.com.finto = true;
    // fa avanzare il gioco senza disegnare; «ogni» viene chiamata a ogni passo e può fermare il giro restituendo vero
    C.avanti = (sec, dt = 1 / 60, ogni) => { let n = 0; for (let t = 0; t < sec; t += dt) { if (G.stato !== 'gioco') return { n, stato: G.stato }; if (!G.logica(dt)) return { n, stato: G.stato }; eff.passo(dt, cam); motore.ambiente.passo(dt); n++; if (ogni?.(t)) break; } return { n, stato: G.stato }; };
    G.esci();
  } else if (modo !== 'vero') {
    G.menu.mostra(''); C.g = { x: 205, y: 0, z: 294, vivo: true };
    C.sim = (sec, dt = 1 / 60) => { let t = 0; const t0 = performance.now(); let n = 0; while (t < sec) { cam.updateMatrixWorld(); orda.sguardo(cam); orda.passo(dt, C.g); t += dt; n++; } return +((performance.now() - t0) / n).toFixed(3); };
  }
  C.pronto = true;
}
