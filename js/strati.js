// Strati delle superfici: [nome, metri coperti da una ripetizione, metallo, rilievo]. L'ordine è quello dei file in assets/superfici.
export const STRATI = [
  ['asfalto', 4, 0, 1], ['marciapiede', 2.4, 0, 1], ['macerie', 3, 0, 1.2], ['detriti', 2.6, 0, 1.2], ['mattoniRossi', 2.4, 0, 1], ['mattoniScuri', 2.2, 0, 1],
  ['mattoniRotti', 3, 0, 1.1], ['intonacoRotto', 3, 0, 1.1], ['intonaco', 3.2, 0, 0.9], ['pannelli', 3.3, 0, 1], ['cemento', 3, 0, 0.9], ['facciata', 3.3, 0, 0.9],
  ['internoBlu', 2.6, 0, 1], ['internoGrezzo', 2.6, 0, 1], ['internoCrepe', 2.8, 0, 1], ['piastrelle', 1.8, 0, 0.8], ['pavPiastrelle', 2, 0, 0.9], ['pavScacchi', 1.8, 0, 0.9],
  ['pavLegno', 2.2, 0, 0.9], ['pavCemento', 3, 0, 1], ['assi', 1.8, 0, 1], ['ruggine', 2, 0.4, 0.9], ['lamiera', 2.2, 0.5, 1.1], ['saracinesca', 2.2, 0.4, 1.1],
  ['terra', 2.6, 0, 1.1], ['ghiaia', 2.4, 0, 1], ['moquette', 1.8, 0, 0.8],
];
export const ST = {}; STRATI.forEach((s, i) => { ST[s[0]] = i; });
// strati speciali senza immagine, calcolati nello shader
ST.vetro = 27; ST.buio = 28; ST.vernice = 29;
// trame fini ripetute sugli oggetti visti da vicino (strumenti/trame.mjs): nome e lato vero in metri. Le classi scritte nei vertici sono spiegate in strumenti/densita.mjs
export const TRAME = [['legno', 0.55], ['vernice', 0.4], ['ferro', 0.6], ['stoffa', 0.271], ['pelle', 0.4], ['cemento', 0.6], ['pelo', 0.336]];
// tinte degli oggetti di assets/esterni (indice nel vertice): colore che moltiplica la superficie e, per ultimo, quanto resta ruvida
export const TINTE_EST = [
  [1, 1, 1, 1], [1.35, 0.60, 0.42, 1], [1.6, 0.74, 0.45, 1], [1.55, 1.46, 1.28, 1], [0.52, 0.52, 0.53, 1], [0.40, 0.45, 0.27, 1], [1.02, 0.88, 0.64, 1], [0.24, 0.38, 0.62, 0.85],
  [0.075, 0.075, 0.08, 0.5], [1.4, 1.34, 1.22, 1], [0.36, 0.48, 0.36, 0.9], [0.95, 0.24, 0.17, 0.9], [0.50, 0.42, 0.35, 1], [1.7, 1.66, 1.58, 0.7], [0.62, 0.52, 0.43, 1], [1.2, 0.50, 0.18, 0.9],
];
// tinte: moltiplicano il colore della superficie (indice nel vertice)
export const TINTE = [
  [1, 1, 1], [1.05, 0.96, 0.84], [0.86, 0.90, 0.96], [0.98, 0.86, 0.74], [0.84, 0.92, 0.84], [1.0, 0.82, 0.78], [0.80, 0.80, 0.84], [1.12, 1.06, 0.92],
  [0.70, 0.78, 0.84], [0.92, 0.88, 0.76], [0.62, 0.60, 0.58], [0.78, 0.70, 0.62], [0.45, 0.46, 0.50], [0.36, 0.27, 0.20], [0.24, 0.24, 0.25], [1.25, 1.22, 1.15],
  [0.50, 0.16, 0.12], [0.20, 0.30, 0.38], [0.60, 0.50, 0.22], [0.26, 0.34, 0.25], [0.55, 0.52, 0.46], [0.38, 0.40, 0.42], [0.72, 0.55, 0.42], [0.15, 0.15, 0.16],
];
