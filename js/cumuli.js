// Cumuli di macerie ai piedi dei palazzi. I modelli li fa Blender (strumenti/cumuli.py) e li disegna palazzi.js; qui si decide dove stanno e di quanto alzano il terreno.
// Le richieste arrivano da mappa.js e da danni.js con M.vorrei. Si posano tutte insieme dopo i danni: dove il modello non entra resta la collina di terreno.
// M.cumuli: { nome, x, z (origine del modello), k (lato verso cui scende), sp (1 = allo specchio), sy, ed (palazzo che dà i materiali ai pezzi di muro) }
import { S } from './mappa.js';
import { CUMULI } from './squarci.js';
import { lato, NORM, DEST } from './lati.js';
import { ST } from './strati.js';

export const GHIAIA = 0.06; // il terreno del gioco passa 6 cm sotto i calcinacci del modello: ai bordi li taglia lui
const PIENO = 0.14; // sopra questa quota il cumulo copre tutta la cella: passi e colpi suonano di macerie
const gira = (a, b) => (e, k) => ((e.id * 5 + k * 3 >> 2) & 1 ? [b, a] : [a, b]), GRANDI = gira('cumuloA', 'cumuloD'), PICCOLI = gira('cumuloB', 'cumuloE'); // i modelli si alternano
const DATI = () => Object.fromEntries(CUMULI.map((c) => [c.nome, c]));

// posa un cumulo con l'origine su un vertice della griglia; false se tocca un palazzo o il confine
function posa(M, c, x, z, k, sp, sy, ed) {
  const { hT, suolo, basso, edDi, pieno, edifici } = M, [nx, nz] = NORM[k], [rx, rz] = DEST[k], N = c.quote.length - 1, W = c.largo;
  const vertice = (i, j) => { const a = sp ? -i : i, b = j - c.dietro; return [x + rx * a + nx * b, z + rz * a + nz * b]; }, celle = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) {
    const q = [c.quote[j][i], c.quote[j][i + 1], c.quote[j + 1][i], c.quote[j + 1][i + 1]]; if (!Math.max(...q)) continue; const a = vertice(i, j), b = vertice(i + 1, j + 1), X = Math.min(a[0], b[0]), Z = Math.min(a[1], b[1]); if (X < 2 || Z < 2 || X > S - 3 || Z > S - 3) return false;
    for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const o = (Z + v) * S + X + u, e = edifici[edDi[o]]; if (u || v ? e?.aperto : e || pieno[o]) return false; } // lungo i muri dei palazzi visitabili il terreno resta piano
    if (Math.min(...q) * sy > PIENO) celle.push(Z * S + X);
  }
  c.quote.forEach((r, j) => r.forEach((q, i) => { const [a, b] = vertice(i, j), o = b * (S + 1) + a; hT[o] = Math.max(hT[o], q * sy - GHIAIA); }));
  for (const o of celle) { if (suolo[o] === ST.asfalto + 1) basso[o] = 1; suolo[o] = ST.macerie + 1; } M.cumuli.push({ nome: c.nome, x, z, k, sp, sy, ed }); return true;
}

// contro la facciata k, il più vicino possibile al punto t, senza coprire uno squarcio al piano terra
function aiPiedi(M, e, k, t, nomi, sp, h, lontano) {
  const L = lato(e, k), D = DATI(); for (const nome of nomi) {
    const c = D[nome], W = c.largo, alto = Math.max(...c.quote.flat()), sy = Math.min(1.2, Math.max(0.75, h / alto)), t0 = Math.max(0, Math.min(L.L - W, Math.round(t - W / 2))); if (W > L.L) continue;
    for (let d = 0; d <= lontano; d++) for (const v of d ? [t0 - d, t0 + d] : [t0]) { if (v < 0 || v + W > L.L || M.colpita(e, k, v - 1, v + W + 1, 0, 0)) continue; const [x, z] = L.punto(sp ? v + W : v, 0); if (posa(M, c, x, z, k, sp, sy, e.id)) return true; }
  } return false;
}

// staccato dal muro: per i palazzi visitabili, dove si cammina lungo la facciata
function davanti(M, e, k, t, sp, h) {
  const L = lato(e, k), c = DATI().cumuloC, W = c.largo, sy = Math.min(1.2, Math.max(0.8, h / Math.max(...c.quote.flat())));
  for (const d of [0, 1, -1, 2, -2]) for (const via of [1, 2]) { const v = Math.round(t - W / 2) + d, [x, z] = L.punto(sp ? v + W : v, -via - c.dietro); if (posa(M, c, x, z, k, sp, sy, e.id)) return true; } return false;
}

export function cumuli(M, alza) {
  for (const { e, k, t, c, seme, base } of M.attesa) {
    const [, , r, h] = c, sp = e.id >> 1 & 1; let fatto = e.aperto ? davanti(M, e, k, t, sp, h) : aiPiedi(M, e, k, t, r >= 3.6 ? [...GRANDI(e, k), ...PICCOLI(e, k)] : PICCOLI(e, k), sp, h, base ? 3 : 9);
    if (base?.angolo !== undefined) { const A = lato(e, base.angolo); aiPiedi(M, e, base.angolo, base.fine ? A.L : 0, PICCOLI(e, base.angolo), 1 - sp, h, 1); } // squarcio sullo spigolo: macerie anche dietro l'angolo
    if (fatto) { c[4] = true; if (base) base.fatto = true; } else alza(...c, seme); // c[4]: arredi.js non ci mette sopra i suoi rottami; base.fatto: resti.js ci mette solo i mobili
  }
}
