// Sceglie da sé un punto libero da cui guardare un oggetto: scrive un file di viste per prova.mjs.
import { creaMappa, S, H } from '../js/mappa.js'; import { creaGeometria } from '../js/geometria.js'; import { creaFisica } from '../js/fisica.js';
export const M = creaMappa(); creaGeometria(M); export const F = creaFisica(M);
export function vista(nome, x, y, z, d, { occhi = 1.65, momento, verso, base, piano } = {}) { // verso: angolo preferito da cui guardare
  let mig = null; for (let k = 0; k < 48; k++) { const a = (verso ?? 0.6) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 24, X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d; if (X < 4 || Z < 4 || X > S - 4 || Z > S - 4) continue; const g = F.appoggio(X, Z, (base ?? y) + 1.2, 0.1).y; if (g < -2 || Math.abs(g - (piano ?? base ?? 0)) > 1) continue; const Y = g + occhi, l = Math.hypot(x - X, y - Y, z - Z); const r = F.raggio(X, Y, Z, (x - X) / l, (y - Y) / l, (z - Z) / l, l); if (r && r.preso && r.t < l - 0.9) { if (!mig || r.t > mig.t) mig = { t: r.t, X, Y, Z }; continue; } mig = { t: 1e9, X, Y, Z }; break; }
  if (!mig) return null; const dx = x - mig.X, dy = y - mig.Y, dz = z - mig.Z; return [nome, +mig.X.toFixed(2), +mig.Y.toFixed(2), +mig.Z.toFixed(2), +Math.atan2(-dx, -dz).toFixed(3), +Math.atan2(dy, Math.hypot(dx, dz)).toFixed(3), ...(momento === undefined ? [] : [momento])];
}
