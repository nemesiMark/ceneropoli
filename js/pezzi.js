// Piccoli pezzi calcolati che i modelli delle armi non hanno: la cartuccia del fucile a pompa, la granata del lanciagranate, la cella del folgoratore.
// Li usano il gioco (mano.js) e lo script che calcola le impugnature. Ogni pezzo prende il colore da un punto dell'arma, nella stessa trama.
const N = 20;
// profilo: [posizione lungo l'asse, raggio, colore del tratto che comincia qui]; colori: punti del modello dell'arma, in metri
export const PEZZI = {
  cartuccia: { arma: 'pompa', asse: 0, profilo: [[-0.0315, 0, 1], [-0.0315, 0.0032, 1], [-0.0312, 0.0033, 1], [-0.0312, 0.0098, 1], [-0.0305, 0.0112, 1], [-0.0292, 0.0112, 1], [-0.0288, 0.0104, 1], [-0.0165, 0.0104, 1], [-0.0160, 0.0102, 0], [0.0275, 0.0100, 0], [0.0300, 0.0092, 0], [0.0308, 0.0078, 0], [0.0296, 0.0052, 0], [0.0288, 0, 0]], colori: [[0.071, 0.056, -0.0436], [0.071, 0.010, -0.0436]] },
  bomba: { arma: 'granate', asse: 0, profilo: [[-0.0450, 0, 1], [-0.0450, 0.0060, 1], [-0.0444, 0.0062, 0], [-0.0444, 0.0175, 0], [-0.0436, 0.0192, 0], [-0.0415, 0.0192, 0], [-0.0408, 0.0170, 0], [-0.0395, 0.0178, 0], [0.0020, 0.0178, 0], [0.0030, 0.0186, 1], [0.0070, 0.0186, 1], [0.0080, 0.0176, 1], [0.0200, 0.0172, 1], [0.0300, 0.0152, 1], [0.0380, 0.0116, 1], [0.0430, 0.0066, 1], [0.0448, 0, 1]], colori: [[0.165, 0.0785, 0.012], [0.2298, 0.0727, 0]] },
  cella: { arma: 'folgore', asse: 1, centro: [0.131, 0, 0], profilo: [[-0.0740, 0, 0], [-0.0740, 0.0125, 0], [-0.0722, 0.0150, 0], [-0.0600, 0.0152, 0], [-0.0594, 0.0142, 1], [-0.0520, 0.0142, 1], [-0.0514, 0.0148, 2], [-0.0230, 0.0148, 2], [-0.0224, 0.0142, 1], [-0.0160, 0.0142, 1], [-0.0154, 0.0150, 0], [0.0080, 0.0150, 0], [0.0095, 0.0120, 1], [0.0180, 0.0120, 1], [0.0190, 0.0095, 1], [0.0190, 0, 1]], colori: [[-0.0375, -0.05, 0.010], [0.28, 0.083, 0], [0.09, 0.044, -0.0445]] },
};
export function tornisci({ profilo, asse, centro = [0, 0, 0] }) { // solido di rotazione: posizioni, normali, colore di ogni vertice, indici
  const p = [], n = [], c = [], i = [], b = (asse + 1) % 3, d = (asse + 2) % 3;
  for (let k = 0; k + 1 < profilo.length; k++) { const [x0, r0, m] = profilo[k], [x1, r1] = profilo[k + 1], l = Math.hypot(x1 - x0, r1 - r0); if (l < 1e-6) continue; const nx = -(r1 - r0) / l, nr = (x1 - x0) / l, o = p.length / 3;
    for (let j = 0; j <= N; j++) { const t = (j / N) * 2 * Math.PI, u = Math.cos(t), v = Math.sin(t); for (const [x, r] of [[x0, r0], [x1, r1]]) { const P = [0, 0, 0], Q = [0, 0, 0]; P[asse] = x; P[b] = r * u; P[d] = r * v; Q[asse] = nx; Q[b] = nr * u; Q[d] = nr * v; p.push(P[0] + centro[0], P[1] + centro[1], P[2] + centro[2]); n.push(...Q); c.push(m); } }
    for (let j = 0; j < N; j++) { const a = o + j * 2; if (r0 > 0) i.push(a, a + 2, a + 1); if (r1 > 0) i.push(a + 1, a + 2, a + 3); } }
  return { p, n, c, i };
}
export function tinta(P, UV, I, parti, punto) { // la trama nel triangolo dell'arma più vicino a un punto. parti: [{ i: [inizio, quanti], base }]
  let m = 9, u = 0, v = 0; for (const { i, base = 0 } of parti) for (let t = i[0]; t < i[0] + i[1]; t += 3) { const a = I[t] + base, b = I[t + 1] + base, c = I[t + 2] + base; let d = 0; for (let k = 0; k < 3; k++) { const x = (P[a * 3 + k] + P[b * 3 + k] + P[c * 3 + k]) / 3 - punto[k]; d += x * x; } if (d < m) { m = d; u = (UV[a * 2] + UV[b * 2] + UV[c * 2]) / 3; v = (UV[a * 2 + 1] + UV[b * 2 + 1] + UV[c * 2 + 1]) / 3; } } return [u, v];
}
