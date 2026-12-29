// Salvataggi nel browser: opzioni, record e partita in corso. Se il browser non li permette, il gioco funziona lo stesso.
const CHIAVE = 'ceneropoli.v1';
export const PREDEFINITE = { qualita: 'media', sens: 1, fov: 74, volume: 0.8, musica: 0.6, effetti: 1, sangue: true, miraFissa: false, invertiY: false, scosse: true };
const LIMITI = { sens: [0.2, 3], fov: [60, 95], volume: [0, 1], musica: [0, 1], effetti: [0, 1] };
let D = null;
const leggi = () => { if (D) return D; let s = null; try { s = JSON.parse(localStorage.getItem(CHIAVE) || 'null'); } catch { /* dati illeggibili: si riparte da zero */ } D = s && typeof s === 'object' ? s : {}; const o = { ...PREDEFINITE }; for (const [k, v] of Object.entries(D.opzioni || {})) { if (!(k in PREDEFINITE) || typeof v !== typeof PREDEFINITE[k]) continue; o[k] = LIMITI[k] ? Math.min(LIMITI[k][1], Math.max(LIMITI[k][0], v)) : v; } if (!['bassa', 'media', 'alta'].includes(o.qualita)) o.qualita = 'media'; D.opzioni = o; if (!D.record || typeof D.record.ondata !== 'number') D.record = { ondata: 0, uccisioni: 0 }; return D; };
const scrivi = () => { try { localStorage.setItem(CHIAVE, JSON.stringify(D)); return true; } catch { return false; } };
export const opzioni = () => leggi().opzioni;
export const metti = (k, v) => { leggi().opzioni[k] = v; scrivi(); };
export const record = () => leggi().record;
// ritorna vero se è un record nuovo
export function segnaRecord(ondata, uccisioni) { const r = leggi().record, meglio = ondata > r.ondata || (ondata === r.ondata && uccisioni > r.uccisioni); if (meglio) { r.ondata = ondata; r.uccisioni = uccisioni; scrivi(); } return meglio; }
export const partita = () => { const p = leggi().partita; return p && p.ondate?.n > 0 && p.lotta && p.giocatore ? p : null; };
export const salvaPartita = (p) => { leggi().partita = p; return scrivi(); };
export const cancellaPartita = () => { leggi().partita = null; scrivi(); };
