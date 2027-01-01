// Coordinate di facciata. Lato 0 guarda +z, 1 guarda +x, 2 guarda −z, 3 guarda −x.
// t = metri da sinistra per chi guarda il palazzo da fuori, d = metri dalla facciata verso l'interno.
import { S } from './mappa.js';
export const NORM = [[0, 1], [1, 0], [0, -1], [-1, 0]], DEST = [[1, 0], [0, -1], [-1, 0], [0, 1]];

export function lato(e, k) { // e: qualunque rettangolo { x0, z0, x1, z1 }
  const [nx, nz] = NORM[k], [rx, rz] = DEST[k], ox = k === 0 || k === 3 ? e.x0 : e.x1, oz = k < 2 ? e.z1 : e.z0, L = k & 1 ? e.z1 - e.z0 : e.x1 - e.x0, P = k & 1 ? e.x1 - e.x0 : e.z1 - e.z0;
  const punto = (t, d = 0) => [ox + rx * t - nx * d, oz + rz * t - nz * d], metri = (x, z) => (x - ox) * rx + (z - oz) * rz;
  const cella = (t, d) => { const p = punto(t + 0.5, d + 0.5); return Math.floor(p[1]) * S + Math.floor(p[0]); };
  // bordi tra celle: [1, indice in mx] o [0, indice in mz]
  const davanti = (t, d = 0) => { const p = punto(t + 0.5, d); return k & 1 ? [1, Math.floor(p[1]) * S + p[0]] : [0, p[1] * S + Math.floor(p[0])]; }; // tra la profondità d − 1 e d; 0 = facciata
  const fianco = (t, d) => { const p = punto(t, d + 0.5); return k & 1 ? [0, p[1] * S + Math.floor(p[0])] : [1, Math.floor(p[1]) * S + p[0]]; }; // tra le colonne t − 1 e t
  return { k, L, P, punto, metri, cella, davanti, fianco };
}
// il lato del mondo che corrisponde a v = 0 (dietro) o a v = P (facciata principale) di un palazzo visitabile; [u = 0, u = L] per i lati corti
export const latoV = (e, davanti) => (e.ruota ? (davanti !== e.fv ? 1 : 3) : davanti !== e.fv ? 0 : 2);
