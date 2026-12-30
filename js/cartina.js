// Cartina della città (tasto M): un foglio di carta tecnica disegnato una volta sola, con sopra le posizioni aggiornate.
import { S, NOMI_ZONE, caso } from './mappa.js';
const L = 1440, K = L / (S + 24), O = 12 * K, INK = '#1B1D1A', SEGNI = { munizioni: '#FFD21F', rottami: '#35B6F2' }, ADR = '#E06A10', VEDE = 60; // VEDE: metri mostrati dalla mappa piccola attorno a chi gioca
// segno di un oggetto da raccogliere, uguale sulle due mappe e nelle legende: munizioni = cartuccia gialla, rottami = rombo azzurro
export function segno(c, tipo, x, y, r, spesso = 1.6) {
  c.fillStyle = SEGNI[tipo]; c.strokeStyle = 'rgba(12,13,11,.95)'; c.lineWidth = spesso; c.lineJoin = 'round'; c.beginPath();
  if (tipo === 'munizioni') { const l = r * 0.58; c.moveTo(x - l, y + r); c.lineTo(x - l, y - r * 0.25); c.quadraticCurveTo(x - l, y - r, x, y - r * 1.25); c.quadraticCurveTo(x + l, y - r, x + l, y - r * 0.25); c.lineTo(x + l, y + r); c.closePath(); c.moveTo(x - l, y + r * 0.45); c.lineTo(x + l, y + r * 0.45); }
  else { c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); }
  c.fill(); c.stroke();
}
// gli altri segni della cartina grande, uguali sul foglio e nella legenda
const quadro = (c, x, y, r, col) => { c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.rect(x - r, y - r, r * 2, r * 2); c.fill(); c.stroke(); };
const ALTRI = {
  torre(c, x, y, r) { // tetto, parapetto e gambe: prima un bordo chiaro, poi l'inchiostro
    c.lineCap = c.lineJoin = 'round'; c.fillStyle = INK; for (const [col, l] of [['rgba(227,230,219,.95)', 0.56], [INK, 0.2]]) { c.strokeStyle = col; c.lineWidth = r * l; c.beginPath(); c.moveTo(x - r * 0.95, y - r * 0.42); c.lineTo(x, y - r); c.lineTo(x + r * 0.95, y - r * 0.42); c.closePath(); c.rect(x - r * 0.68, y - r * 0.02, r * 1.36, r * 0.3); for (const s of [-1, 1]) { c.moveTo(x + s * r * 0.58, y - r * 0.4); c.lineTo(x + s * r * 0.58, y); c.moveTo(x + s * r * 0.55, y + r * 0.28); c.lineTo(x + s * r * 0.82, y + r); } c.stroke(); } c.fill();
  },
  cassa(c, x, y, r) { quadro(c, x, y, r, ADR); c.fillStyle = INK; c.font = `700 ${Math.round(r * 1.7)}px "Barlow Condensed"`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('C', x, y + r * 0.08); },
  nemico(c, x, y, r) { c.fillStyle = '#B3261E'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); },
  altro(c, x, y, r) { c.globalAlpha = CHIARO; segno(c, 'rottami', x, y, r, 3); c.globalAlpha = 1; },
}, CHIARO = 0.5; // quanto si vede ciò che sta a un altro piano
const LEGENDA = { munizioni: 'munizioni', rottami: 'rottami', torre: 'torre di guardia', cassa: 'cassa', nemico: 'ultimi zombie', altro: 'a un altro piano' };
export class Cartina {
  constructor(G, el) { this.G = G; this.el = el; el.innerHTML = `<div class="cartina-foglio"><canvas></canvas><ul class="cartina-legenda">${Object.entries(LEGENDA).map(([s, t]) => `<li><canvas width="44" height="44" data-s="${s}"></canvas>${t}</li>`).join('')}</ul></div>`; this.c = el.querySelector('canvas'); this.c.width = this.c.height = L; this.x = this.c.getContext('2d'); this.aperta = false; this.t = 0; }
  apri(v = !this.aperta) { this.aperta = v; this.el.hidden = !v; if (v) { this.t = 0; this.disegna(); this.spiega(); } }
  spiega() { if (this.spiegata) return; this.spiegata = true; for (const e of this.el.querySelectorAll('li canvas')) { const c = e.getContext('2d'), s = e.dataset.s; if (ALTRI[s]) ALTRI[s](c, 22, 22, s === 'torre' ? 17 : 14); else segno(c, s, 22, 23, 15, 3); } } // la legenda si disegna una volta, quando i caratteri ci sono
  get foglio() { return (this.base ||= this.stampa()); }
  // il foglio: isolati, palazzi, nomi, griglia, pieghe. Senza scritte per la mappa piccola, che gira
  stampa(scritte = true) {
    const M = this.G.M, r = caso(77), f = document.createElement('canvas'); f.width = f.height = L; const c = f.getContext('2d'), X = (v) => O + v * K, box = (x0, z0, x1, z1) => c.rect(X(x0), X(z0), (x1 - x0) * K, (z1 - z0) * K);
    c.fillStyle = '#C3C8B8'; c.fillRect(0, 0, L, L); c.fillStyle = '#D3D7CA'; c.beginPath(); box(0, 0, S, S); c.fill();
    for (const b of M.isolati) { c.fillStyle = b.q === 'PAR' ? '#A9B594' : b.q === 'PIA' ? '#C9CDBF' : '#B9BFAE'; c.beginPath(); box(b.x0, b.z0, b.x1, b.z1); c.fill(); }
    // palazzi chiusi: grigio pieno. Visitabili: inchiostro, con il numero dei piani
    for (const e of M.edifici) { if (!e || e.aperto) continue; c.fillStyle = '#98A08D'; c.beginPath(); box(e.x0, e.z0, e.x1, e.z1); c.fill(); }
    c.lineWidth = 1.4; for (const e of M.edifici) { if (!e || !e.aperto) continue; c.fillStyle = '#3D423A'; c.strokeStyle = INK; c.beginPath(); box(e.x0, e.z0, e.x1, e.z1); c.fill(); c.stroke(); if (scritte && e.n > 1) { c.fillStyle = '#E3E6DB'; c.font = '700 21px "Barlow Condensed"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(e.n), X((e.x0 + e.x1) / 2), X((e.z0 + e.z1) / 2) + 1); } }
    const v = M.viadotto; if (v) { c.strokeStyle = INK; c.lineWidth = 2; c.setLineDash([9, 5]); for (const t of v.tratti) c.strokeRect(X(t.x0), X(v.z0), (t.x1 - t.x0) * K, (v.z1 - v.z0) * K); c.setLineDash([]); }
    c.fillStyle = '#5D7350'; for (const a of M.alberi) { c.globalAlpha = 0.5; c.beginPath(); c.arc(X(a.x), X(a.z), 3.4, 0, 7); c.fill(); } c.globalAlpha = 1;
    // nomi delle zone, una volta per gruppo di isolati
    const visti = new Set(); if (scritte) { c.textAlign = 'center'; c.textBaseline = 'middle'; for (const b of M.isolati) { const vic = M.isolati.find((q) => visti.has(q) && q.q === b.q && Math.abs(q.i - b.i) + Math.abs(q.j - b.j) <= 2); if (vic) { visti.add(b); continue; } visti.add(b); const t = NOMI_ZONE[b.q], x = X((b.x0 + b.x1) / 2), y = X(b.z1) + 15; c.font = '700 25px "Barlow Condensed"'; const w = c.measureText(t).width + 16; c.fillStyle = '#D3D7CA'; c.fillRect(x - w / 2, y - 14, w, 28); c.fillStyle = INK; c.fillText(t, x, y + 1); } }
    if (scritte) for (const v of M.vedette) ALTRI.torre(c, X(v.x), X(v.z), 15);
    c.font = '700 24px "Courier Prime"'; if (scritte) for (let i = 0; i < 6; i++) { const m = X(40 + i * 80); c.fillStyle = INK; c.fillText('ABCDEF'[i], m, 17); c.fillText('ABCDEF'[i], m, L - 16); c.fillText(String(i + 1), 17, m); c.fillText(String(i + 1), L - 17, m); } c.strokeStyle = 'rgba(27,29,26,.16)'; c.lineWidth = 1; for (let i = 0; i <= 6; i++) { const m = X(i * 80); c.beginPath(); c.moveTo(m, O); c.lineTo(m, L - O); c.moveTo(O, m); c.lineTo(L - O, m); c.stroke(); } c.strokeStyle = INK; c.lineWidth = 2.5; c.strokeRect(O, O, S * K, S * K);
    // pieghe e macchie della carta
    for (const m of [L / 4, L / 2, L * 0.75]) for (const o of [0, 1]) { const g = o ? c.createLinearGradient(0, m - 7, 0, m + 7) : c.createLinearGradient(m - 7, 0, m + 7, 0); g.addColorStop(0, 'rgba(40,44,36,0)'); g.addColorStop(0.48, 'rgba(40,44,36,.20)'); g.addColorStop(0.52, 'rgba(255,255,248,.32)'); g.addColorStop(1, 'rgba(255,255,248,0)'); c.fillStyle = g; o ? c.fillRect(0, m - 7, L, 14) : c.fillRect(m - 7, 0, 14, L); }
    for (let i = 0; i < 9; i++) { const x = r() * L, y = r() * L, q = 50 + r() * 170, g = c.createRadialGradient(x, y, q * 0.2, x, y, q); g.addColorStop(0, `rgba(74,66,44,${0.05 + r() * 0.07})`); g.addColorStop(0.9, 'rgba(74,66,44,.06)'); g.addColorStop(1, 'rgba(74,66,44,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); } return f;
  }
  passo(dt) { if (this.aperta && (this.t -= dt) < 0) { this.t = 0.05; this.disegna(); } }
  disegna() {
    const { x: c, G } = this, X = (v) => O + v * K, g = G.giocatore, o = G.ondate; c.drawImage(this.foglio, 0, 0);
    // munizioni e rottami di tutta la città: prima quelli a un altro piano, più chiari, poi quelli raggiungibili senza scale
    for (const altro of [true, false]) { c.globalAlpha = altro ? CHIARO : 1; for (const a of o.oggetti) if (SEGNI[a.tipo] && Math.abs(a.y - g.p.y) > 2.6 === altro) segno(c, a.tipo, X(a.x), X(a.z), 11, 2.6); }
    for (const D of G.lotta.difese) quadro(c, X(D.x), X(D.z), 6, D.id === 'torretta' ? '#2F5D8A' : '#8D9382'); for (const m of G.lotta.mine) { c.fillStyle = INK; c.beginPath(); c.arc(X(m.x), X(m.z), 5, 0, 7); c.fill(); }
    if (o.cassa) ALTRI.cassa(c, X(o.cassa.x), X(o.cassa.z), 13);
    if (o.fase === 'ondata') for (const z of G.orda.vivi) if (z.T.capo || o.restano <= 5) ALTRI.nemico(c, X(z.x), X(z.z), z.T.capo ? 11 : 8);
    c.save(); c.translate(X(g.p.x), X(g.p.z)); c.rotate(-g.r); c.fillStyle = ADR; c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -22); c.lineTo(15, 16); c.lineTo(0, 7); c.lineTo(-15, 16); c.closePath(); c.stroke(); c.fill(); c.restore();
  }
  // mappa piccola, sempre visibile: gira con chi gioca, che sta al centro (verde) e guarda sempre verso l'alto. Nemici in rosso: chi è oltre il bordo resta sul bordo, più piccolo. La N segna il nord. Munizioni e rottami hanno il loro segno: sbiadito e con una freccia se sono a un altro piano
  piccola(c, lato) {
    const { G } = this, g = G.giocatore, p = g.p, m = lato / 2, k = m / VEDE, s = Math.sin(g.r), t = Math.cos(g.r); this.muta ||= this.stampa(false);
    c.fillStyle = '#C3C8B8'; c.fillRect(0, 0, lato, lato); c.save(); c.translate(m, m); c.rotate(g.r); c.scale(k / K, k / K); c.drawImage(this.muta, -O - p.x * K, -O - p.z * K); c.restore();
    c.fillStyle = 'rgba(30,150,50,.38)'; c.beginPath(); c.moveTo(m, m); c.arc(m, m, 24, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); c.closePath(); c.fill();
    const n = (m - 11) / Math.max(Math.abs(s), Math.abs(t)), nx = m + s * n, ny = m - t * n; c.fillStyle = INK; c.beginPath(); c.arc(nx, ny, 9, 0, 7); c.fill(); c.fillStyle = '#F0842F'; c.font = '700 15px "Barlow Condensed"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', nx, ny + 1);
    c.strokeStyle = 'rgba(12,13,11,.9)'; c.lineWidth = 1.2; const punto = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); };
    const gira = (o) => { const a = (o.x - p.x) * k, b = (o.z - p.z) * k; return [a * t - b * s, a * s + b * t]; }, orlo = m - 9, vicino = {}, dentro = {};
    const oggetto = (o, x, y, r) => { const dy = o.y - p.y, altro = Math.abs(dy) > 2.6; c.globalAlpha = altro ? 0.62 : 1; segno(c, o.tipo, m + x, m + y, r); c.globalAlpha = 1; if (altro) { const v = dy > 0 ? -1 : 1, X = m + x + r + 4, Y = m + y; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(X, Y + 4.5 * v); c.lineTo(X + 4, Y - 2.5 * v); c.lineTo(X - 4, Y - 2.5 * v); c.closePath(); c.stroke(); c.fill(); } };
    for (const o of G.ondate.oggetti) { if (!SEGNI[o.tipo]) continue; const [x, y] = gira(o); if (Math.max(Math.abs(x), Math.abs(y)) <= orlo) { dentro[o.tipo] = true; oggetto(o, x, y, 6.5); } else { const d = Math.hypot(x, y); if (!(vicino[o.tipo]?.d < d)) vicino[o.tipo] = { o, x, y, d }; } }
    for (const n in vicino) if (!dentro[n]) { const { o, x, y } = vicino[n], u = orlo / Math.max(Math.abs(x), Math.abs(y)); oggetto(o, x * u, y * u, 5); } // nessuno in vista: il più vicino resta sul bordo
    c.strokeStyle = 'rgba(12,13,11,.9)'; c.lineWidth = 1.2;
    for (const z of G.orda.vivi) { const [x, y] = gira(z), f = Math.max(Math.abs(x), Math.abs(y)) / (m - 6), u = f > 1 ? 1 / f : 1; punto(m + x * u, m + y * u, (z.T.capo ? 6.5 : 4) * (f > 1 ? 0.7 : 1), '#E0281C'); }
    punto(m, m, 5.5, '#35C94A');
  }
}
