// Ondate: chi arriva, da dove e quando. Poi la pausa, i premi, i rifornimenti e gli oggetti da raccogliere.
import { S, N2, LIV } from './mappa.js';
import { ARMI, MUNIZIONI, ORDIGNI, EQUIP, nZombie, premioOndata, composizione, colossi } from './arsenale.js';
import { MAC } from './effetti.js';
import { U } from './materiali.js';

const rf = (a, b) => a + Math.random() * (b - a), sc = (l) => l[Math.floor(Math.random() * l.length)], lim = (x, a, b) => (x < a ? a : x > b ? b : x), INF = 65535;
export const PAUSA = 75, PRIMA = 45, MOMENTO = [0, 0, 1, 2, 3, 3, 4, 5];
const NOVITA = { 1: 'Mira alla testa.', 2: 'Alcuni strisciano a terra: guarda in basso.', 3: 'Alcuni corrono, e salgono le scalette delle torri.', 5: 'Arriva un colosso. I gonfi scoppiano: tienili lontani.', 6: 'Arrivano i corazzati: sul petto i colpi rimbalzano. Salgono anche le scalette.', 8: 'Gli sputatori lanciano acido da lontano: mettiti al riparo.' };
// che cosa si trova, secondo la stanza: quote di probabilità
const COMUNE_ = { rottami: 6, munizioni: 3.4, kit: 0.5, granata: 0.9, molotov: 0.7, esca: 0.35, carica: 0.25 };
const ZONE = {
  torretta: { munizioni: 7, rottami: 2, granata: 1.6, kit: 1 },
  corsia: { kit: 4, rottami: 4, munizioni: 1 }, ambulatorio: { kit: 6, rottami: 2, munizioni: 1 }, bagno: { kit: 2.2, rottami: 4, munizioni: 1 }, militare: { munizioni: 6, granata: 4, carica: 2, mina: 2 }, viadotto: { munizioni: 4, rottami: 3, granata: 2, mina: 1 },
  officina: { rottami: 6, molotov: 2, mina: 1.2, munizioni: 1.5, carica: 0.8 }, magazzino: { rottami: 6, munizioni: 2.5, mina: 1, molotov: 1, carica: 0.7 }, ripostiglio: { rottami: 6, munizioni: 2.5, molotov: 1, mina: 0.6 }, cucina: { rottami: 4, molotov: 3, munizioni: 1.5, kit: 0.4 }, negozio: { rottami: 5, munizioni: 3, kit: 1.5, esca: 1 },
  tetto: { munizioni: 5, granata: 2.4, rottami: 3, kit: 1.4, esca: 1.4, carica: 1, mina: 1 }, aula: { rottami: 6, munizioni: 2, esca: 1.2 },
};
const MODELLO = { munizioni: ['cassaMunizioni', 1.4], kit: ['kit', 1.35], rottami: ['scatola', 0.85], granata: ['granata', 1.6], molotov: ['molotov', 1.25], mina: ['mina', 1.15], carica: ['carica', 1.3], esca: ['esca', 1.1] };
const pesca = (q) => { let t = 0; for (const v of Object.values(q)) t += v; t *= Math.random(); for (const [k, v] of Object.entries(q)) if ((t -= v) < 0) return k; return Object.keys(q)[0]; };

export class Ondate {
  constructor(G) { this.G = G; this.oggetti = []; this.sputi = []; this.cassa = null; this.azzera(); this.eventi(); }
  azzera() { Object.assign(this, { n: 0, fase: 'pausa', tPausa: PRIMA, coda: [], tGruppo: 0, uccisi: 0, totale: 0, tLento: 0, tBrillo: 0, tPieno: 0, avvisi: 0 }); }
  get restano() { return this.coda.length + this.G.orda.vivi.length; }
  get prossima() { return this.n + 1; }
  // riparte da una certa ondata superata: 0 = partita nuova
  nuova(n = 0) { const { orda, motore } = this.G; for (const z of [...orda.vivi]) this.togli(z); while (orda.morti.length) orda.toglieMorto(0); this.azzera(); this.n = n; this.tPausa = n ? PAUSA : PRIMA; this.sputi = []; this.togliCassa(); for (const o of this.oggetti) motore.oggetti.togli(o.o); this.oggetti = []; this.semina(); motore.ambiente.vai(MOMENTO[n % 8], true); }
  togli(z) { const { orda } = this.G, i = orda.vivi.indexOf(z); if (i >= 0) { orda.corpi.libera(z); orda.vivi.splice(i, 1); } }

  passo(dt) {
    const { G } = this, { com, giocatore: g } = G; this.passoSputi(dt); this.passoOggetti(dt); this.passoCassa(dt); if (!g.p.vivo) return;
    if (this.fase === 'pausa') { const prima = Math.ceil(this.tPausa); this.tPausa -= dt; const ora = Math.ceil(this.tPausa); if (ora !== prima && ora <= 5 && ora > 0) G.suonoQui('conto', 0.35); if (com.preso('Enter')) { const q = Math.floor(Math.max(0, this.tPausa)) * 2; if (this.n && q > 9) { G.guadagna(q); G.avviso(`Hai anticipato l’ondata: ${q} rottami`, 'si'); } this.tPausa = 0; } if (this.tPausa <= 0) this.inizia(); return; }
    const { orda, motore } = G, tetto = Math.min(motore.q.zombie, 24 + this.n * 6); this.tGruppo -= dt; if (this.coda.length && this.tGruppo <= 0 && orda.vivi.length < tetto) { const n = Math.min(this.coda.length, tetto - orda.vivi.length, Math.floor(rf(3, 6.4 + Math.min(4, this.n * 0.25)))); this.gruppo(n); this.tGruppo = orda.vivi.length < 8 ? 1.2 : Math.max(0.9, 4.4 - this.n * 0.2) * rf(0.8, 1.2); }
    this.tLento -= dt; if (this.tLento <= 0) { this.tLento = 0.5; this.lontani(0.5); } for (const z of orda.vivi) if (z.T.capo) this.passoCapo(z); if (!this.coda.length && !orda.vivi.length) this.finita();
  }
  inizia() {
    const { G } = this; this.n++; this.fase = 'ondata'; this.uccisi = 0; const n = this.n, capi = colossi(n), q = composizione(n), tot = Math.max(1, nZombie(n) - capi); this.coda = Array.from({ length: tot }, (_, i) => (i < 4 && n < 4 ? 'vagante' : pesca(q))); for (let i = 0; i < capi; i++) this.coda.splice(Math.floor(tot * (0.3 + 0.35 * i)), 0, 'colosso'); this.totale = this.coda.length; this.tGruppo = 2.2;
    G.motore.ambiente.vai(MOMENTO[(n - 1) % 8]); G.suonoQui('sirena', 0.8); G.annuncio(`Ondata ${n}`, NOVITA[n] || (capi ? 'Arriva un colosso.' : `${this.totale} in arrivo.`)); G.inizioOndata?.(n);
  }
  finita() {
    const { G } = this, { giocatore: g, motore } = G, n = this.n, p = premioOndata(n); this.fase = 'pausa'; this.tPausa = PAUSA; G.guadagna(p); if (g.vita < 60) g.vita = 60; motore.ambiente.vai(MOMENTO[n % 8]); this.semina(); G.suonoQui('fineOndata', 0.8); G.annuncio(`Ondata ${n} superata`, `${p} rottami. Premi B per il negozio.`); if (n % 3 === 0) this.rifornimento(); G.fineOndata?.(n);
  }

  // ---------------------------------------------------------------- da dove arrivano
  // cella raggiungibile a piedi e nascosta allo sguardo
  entrata(da, a) {
    const { NAV, M, F, giocatore: g } = this.G, p = g.p, D = NAV.dist, o = g.occhio, sr = Math.sin(g.r), cr = Math.cos(g.r); let b = -1, bs = -1e9, n = 0;
    for (let t = 0; t < 90 && n < 14; t++) {
      const an = rf(0, 6.2832), q = Math.sqrt(rf(da * da, a * a)), x = Math.floor(p.x + Math.cos(an) * q), z = Math.floor(p.z + Math.sin(an) * q); if (x < 2 || z < 2 || x > S - 3 || z > S - 3) continue; const c = z * S + x; let k = -1, m = 0; for (let f = 0; f < LIV; f++) { const i = f * N2 + c; if (NAV.quota[i] > -5 && !M.blocco[i] && D[i] < (p.torre ? 260 : 200) && D[i] > 12 && Math.random() * ++m < 1) k = i; } if (k < 0) continue;
      const y = NAV.quota[k], X = x + 0.5 - p.x, Z = z + 0.5 - p.z, dietro = -X * sr - Z * cr < 0; if (!(dietro && q > 30) && F.libera(o.x, o.y, o.z, x + 0.5, y + 1.3, z + 0.5, 1.6)) continue; n++;
      const s = rf(0, 0.9) + (M.edDi[c] ? 0.35 : 0) - Math.abs(D[k] - (p.torre ? 75 : 48)) / 55; if (s > bs) { bs = s; b = k; }
    } return b;
  }
  aTerra(da, a) { // cella all'aperto da cui emergono, anche in vista
    const { NAV, M, giocatore: g } = this.G, p = g.p, D = NAV.dist; for (let t = 0; t < 120; t++) { const an = rf(0, 6.2832), q = rf(da, a), x = Math.floor(p.x + Math.cos(an) * q), z = Math.floor(p.z + Math.sin(an) * q); if (x < 2 || z < 2 || x > S - 3 || z > S - 3) continue; const c = z * S + x; for (let f = LIV - 1; f >= 0; f--) { const i = f * N2 + c; if (NAV.quota[i] < -5 || M.blocco[i] || D[i] > 150 || D[i] < 5) continue; if (f === 0 && !M.edDi[c]) return i; if (f > 0 && f === (M.pieno[c] || M.edifici[M.edDi[c]]?.n)) return i; } } return -1;
  }
  posti(k, n) { const { NAV, M } = this.G, D = NAV.dist, l = [k], visti = new Set(l); for (let i = 0; i < l.length && l.length < n * 3; i++) for (let d = 0; d < 4; d++) { if (NAV.vic[l[i] * 4 + d] & 16) continue; const q = NAV.vicino(l[i], d); if (q >= 0 && !visti.has(q) && !M.blocco[q] && D[q] < INF) { visti.add(q); l.push(q); } } return l; }
  gruppo(n) {
    const { G } = this, { NAV, orda, M } = G, forza = 1 + (this.n - 1) * 0.08, vel = 1 + Math.min(0.28, (this.n - 1) * 0.014), danno = 1 + Math.min(1, (this.n - 1) * 0.04); let k = Math.random() < 0.13 && this.n > 1 ? this.aTerra(14, 34) : -1, esce = k >= 0; if (k < 0 && G.giocatore.p.torre) k = this.entrata(36, 130); if (k < 0) k = this.entrata(24, 70); if (k < 0) k = this.entrata(10, 34); if (k < 0) { k = this.aTerra(12, 34); if (k < 0) k = this.aTerra(4, 14); esce = true; } if (k < 0) return;
    const l = this.posti(k, n); for (let i = 0; i < n && this.coda.length; i++) { const q = l[Math.min(l.length - 1, i * 2)], c = q % N2, x = c % S + rf(0.3, 0.7), z = Math.floor(c / S) + rf(0.3, 0.7), y = NAV.quota[q], tipo = this.coda[0], e = esce && tipo !== 'colosso', b = orda.crea(tipo, x, y, z, { forza: tipo === 'colosso' ? 1 + (this.n - 5) * 0.09 : forza, vel, danno, esce: e }); if (!b) break; this.coda.shift(); if (e) this.emerge(x, y, z); if (tipo === 'colosso') G.eff.fra(1.5, () => { if (b.vita > 0) { G.suono('ruggito', b.x, b.y + 2, b.z, 1, 0.9); G.avviso('Un colosso è entrato nel quartiere', 'no'); } }); }
  }
  emerge(x, y, z) { const { eff } = this.G, su = () => { eff.frammenti(x, y + 0.05, z, 0, 1, 0, 5, [0.16, 0.14, 0.12], 2.6, 0.035); eff.fumo(x, y + 0.1, z, 2, { c: [0.24, 0.21, 0.18], d: 0.3, dv: 0.7, a: 0.35, t: 1.4, s: 0.5, su: 0.5 }); }; eff.mac.metti(MAC.SPORCO, x, y + 0.01, z, 0, 1, 0, 0.85); for (let i = 0; i < 8; i++) eff.fra(i * 0.24 + rf(0, 0.1), su); this.G.suono('emerge', x, y, z, 0.7, rf(0.85, 1.1)); }
  // chi resta lontano e fuori vista troppo a lungo rientra da un punto più vicino
  lontani(dt) {
    const { orda, NAV } = this.G, pochi = this.restano <= 5, su = this.G.giocatore.p.torre; let n = 0; for (const z of orda.vivi) { const via = z.stato === 'insegue' && !z.visto && (z.dist > (su ? 230 : 115) || (pochi && z.d > (su ? 80 : 42)) || z.fermo > 5) && z.d > 22; z.tVia = via ? (z.tVia || 0) + dt : 0; if (z.tVia < (pochi ? 7 : 12) || n > 3) continue; const k = this.entrata(su ? 28 : 16, su ? 75 : pochi ? 36 : 55); if (k < 0) continue; n++; const c = k % N2; Object.assign(z, { x: c % S + 0.5, y: NAV.quota[k], z: Math.floor(c / S) + 0.5, vy: 0, nodo: k, fermo: 0, tVia: 0, att: null, noDir: 0 }); z.ux = z.x; z.uz = z.z; }
  }

  // ---------------------------------------------------------------- eventi degli zombie
  voce(z, nome, v = 1) { z.tono ||= rf(0.84, 1.16) / Math.pow(z.scala, 0.6); this.G.suono(nome, z.P[12], z.P[13], z.P[14], v, z.tono * rf(0.95, 1.05)); }
  verso(z) { return z.T.capo ? 'ruggito' : z.tipo === 'corridore' ? 'strillo' : z.tipo === 'gonfio' || z.tipo === 'sputatore' ? 'gorgoglio' : 'verso'; }
  eventi() {
    const { G } = this, { eff } = G, testa = (z) => [z.P[12], z.P[13], z.P[14]];
    G.orda.ev = {
      fiamma: (z) => { const i = sc([1, 2, 3, 4, 7, 11, 14, 17]) * 3; if (z.d > 55) return; eff.fiamma(z.P[i] + rf(-0.1, 0.1), z.P[i + 1], z.P[i + 2] + rf(-0.1, 0.1), 0.2 * z.scala, { t: 0.5 }); if (z.d < 28) eff.luce(z.P[6], z.P[7] + 0.3, z.P[8], 6, [1, 0.46, 0.15], 3.4, 0.15); },
      verso: (z, d) => { if (d < 42) this.voce(z, this.verso(z), z.T.capo ? 1 : 0.8); },
      attacca: (z) => { if (z.d < 20) this.voce(z, z.T.capo ? 'ruggito' : 'attacco', 0.8); },
      morde: (z) => { const { giocatore: g } = G; if (g.feri(z.danno, z.x, z.z, 'morso') > 0 || g.immortale) { G.suonoQui('morso', 0.8, rf(0.9, 1.1)); if (z.T.capo) { eff.scossa = Math.max(eff.scossa, 0.8); const dx = g.p.x - z.x, dz = g.p.z - z.z, l = Math.hypot(dx, dz) || 1; g.vx += dx / l * 7; g.vz += dz / l * 7; } } },
      manca: (z) => { if (z.d < 12) G.suono('fendente', z.x, z.y + 1.2, z.z, 0.35, 0.7); },
      colpisceDifesa: (z, D) => G.lotta.colpita(D, z.danno * (z.T.capo ? 4.5 : 1.7), z),
      scuote: (z, v) => { const { giocatore: g } = G; G.suono(v.T.suono === 'legno' ? 'crollo' : 'impMetallo', v.x, v.y + 1.5, v.z, 0.8, 0.7); if (g.p.torre !== v) return; eff.scossa = Math.max(eff.scossa, 0.75); g.mGiu.v -= 0.8; g.feri(3, z.x, z.z, 'morso'); }, // il colosso non sale, ma da lassù si balla
      sputa: (z) => this.sputa(z), carica: (z) => this.voce(z, 'ruggito', 1),
      elmo: (z, rotto) => { const [x, y, w] = testa(z); eff.scintille(x, y, w, 0, 0.6, 0, rotto ? 12 : 5, 4); if (rotto) { eff.frammenti(x, y + 0.1, w, 0, 1, 0, 9, [0.09, 0.1, 0.08], 3, 0.045); G.avviso?.('Elmo rotto', 'si'); } G.suono('impMetallo', x, y, w, rotto ? 1 : 0.6, rotto ? 0.8 : 1.3); },
      stacca: (z, osso, dx = 0, dy = 0, dz = 0) => { const i = osso * 3; eff.sangue(z.P[i], z.P[i + 1], z.P[i + 2], dx, 0.5, dz, 2); if (z.d < 30) G.suono('strappo', z.P[i], z.P[i + 1], z.P[i + 2], 0.7, rf(0.9, 1.1)); },
      morto: (z) => this.morto(z),
      tonfo: (z) => { if (z.d < 40) G.suono('tonfo', z.P[0], z.P[1], z.P[2], z.T.capo ? 1 : 0.5, z.T.capo ? 0.6 : rf(0.9, 1.1)); if (z.T.capo) { eff.scossa = Math.max(eff.scossa, 0.7); eff.fumo(z.P[0], z.P[1], z.P[2], 14, { c: [0.26, 0.24, 0.2], d: 0.6, dv: 1.2, a: 0.35, t: 2.2, s: 1.4, v: 2 }); } },
      fermo: (z) => { if (!z.bruciato && U.uSangue.value > 0.5) eff.pozza(z.P[0], z.P[1], z.P[2], rf(0.55, 0.85) * z.scala); },
    };
  }
  morto(z) {
    const { G } = this, { eff, orda, lotta, giocatore: g, F } = G, [x, y, w] = [z.P[6], z.P[7], z.P[8]]; if (z.fuori) return; if (this.fase === 'ondata') this.uccisi++; lotta.stat.uccisioni++; const testa = z.zonaM === 'testa' && z.causa === 'colpo', q = Math.round(z.premio * (testa ? 1.5 : 1)); G.guadagna(q, testa ? 'alla testa' : ''); if (z.d < 40) this.voce(z, z.T.capo ? 'ruggito' : 'morte', testa ? 0.35 : 0.8);
    if (z.tipo === 'gonfio') { eff.esplosione(x, y, w, 3.4, 'acido'); G.suono('scoppioGonfio', x, y, w, 1, rf(0.9, 1.1)); const p = g.p, d = Math.hypot(p.x - x, p.y + 0.9 - y, p.z - w); if (d < 3.6 && F.libera(x, y, w, p.x, p.y + 1, p.z, 1.2)) g.feri(34 * (1 - d / 4), x, w, 'acido'); z.fuori = true; orda.esplosione(x, y, w, 3.2, 130, { spinta: 2 }); }
    if (z.T.capo) { for (let i = 0; i < 4; i++) this.lascia(['munizioni', 'kit', 'granata', 'rottami'][i], z.x + rf(-1.2, 1.2), z.y, z.z + rf(-1.2, 1.2)); G.avviso('Colosso abbattuto', 'si'); } else if (Math.random() < 0.2) this.lascia(pesca({ munizioni: 5, rottami: 4, granata: 0.8, kit: 0.7 }), z.x, z.y, z.z);
  }
  passoCapo(z) { const f = Math.floor(z.fase * 2); if (z.fPrima !== undefined && f !== z.fPrima && z.v0 > 0.3 && z.d < 45) { const { eff } = this.G; this.G.suono('passoGigante', z.x, z.y, z.z, 0.9, rf(0.9, 1.05)); eff.scossa = Math.max(eff.scossa, 0.42 * Math.max(0, 1 - z.d / 26)); eff.fumo(z.x, z.y + 0.05, z.z, 2, { c: [0.24, 0.22, 0.19], d: 0.3, dv: 0.6, a: 0.25, t: 0.9 }); } z.fPrima = f; }
  // acido: parte dalla bocca e cade ad arco
  sputa(z) { const { G } = this, p = G.giocatore.p, g = G.giocatore, x = z.P[12], y = z.P[13], w = z.P[14], d = Math.hypot(p.x - x, p.z - w), t = Math.max(0.25, d / 13), tx = p.x + g.vx * t * 0.6 + rf(-0.35, 0.35), tz = p.z + g.vz * t * 0.6 + rf(-0.35, 0.35); this.voce(z, 'sputo', 0.9); G.eff.fra(0.25, () => { if (z.vita > 0) this.sputi.push({ x, y, z: w, vx: (tx - x) / t, vy: (p.y + 1.1 - y) / t + 4.5 * t, vz: (tz - w) / t, danno: z.danno, t: 0, n: 0 }); }); }
  passoSputi(dt) {
    const { G } = this, { eff, F, giocatore: g } = G, p = g.p; for (let i = this.sputi.length - 1; i >= 0; i--) {
      const s = this.sputi[i]; s.t += dt; s.vy -= 9 * dt; const v = Math.hypot(s.vx, s.vy, s.vz), L = v * dt, dx = s.vx / v, dy = s.vy / v, dz = s.vz / v, m = F.raggio(s.x, s.y, s.z, dx, dy, dz, L), t = m.preso ? m.t : L, { preso, nx, ny, nz } = m; const X = s.x + dx * t, Y = s.y + dy * t, Z = s.z + dz * t, cy = lim(Y, p.y + 0.2, p.y + p.alto), d = Math.hypot(X - p.x, Y - cy, Z - p.z);
      if (p.vivo && d < 0.5) { g.feri(s.danno, s.x - dx * 3, s.z - dz * 3, 'acido'); G.suonoQui('acido', 0.8); this.schizza(X, Y, Z, 0, 0, 0, 10); this.sputi.splice(i, 1); continue; } if (preso) { this.schizza(X, Y, Z, nx, ny, nz, 14); eff.mac.metti(MAC.ACIDO, X, Y, Z, nx, ny, nz, rf(0.6, 0.85)); G.suono('acido', X, Y, Z, 0.7, rf(0.9, 1.1)); this.sputi.splice(i, 1); continue; }
      s.x = X; s.y = Y; s.z = Z; if (s.t > 5) { this.sputi.splice(i, 1); continue; } s.n += dt * 70; while (s.n > 1) { s.n--; eff.una(1, X + rf(-0.05, 0.05), Y + rf(-0.05, 0.05), Z + rf(-0.05, 0.05), s.vx * 0.35 + rf(-0.4, 0.4), s.vy * 0.35 + rf(-0.4, 0.4), s.vz * 0.35 + rf(-0.4, 0.4), rf(0.035, 0.075), 0.4, [0.30, 0.42, 0.05], 0.9, { gr: 6 }); }
    }
  }
  schizza(x, y, z, nx, ny, nz, n) { const { eff } = this.G; for (let i = 0; i < n; i++) eff.una(1, x, y, z, nx * 1.5 + rf(-1.8, 1.8), ny * 1.5 + rf(0, 2.4), nz * 1.5 + rf(-1.8, 1.8), rf(0.025, 0.06), 0.55, [0.30, 0.42, 0.05], 0.9, { gr: 9 }); eff.fumo(x, y, z, 2, { c: [0.28, 0.36, 0.1], d: 0.2, dv: 0.5, a: 0.2, t: 1.1, su: 0.5 }); }

  // ---------------------------------------------------------------- oggetti da raccogliere
  lascia(tipo, x, y, z, f) { const { motore, F, M } = this.G, [t, s] = MODELLO[tipo], Y = F.appoggio(x, z, y + 0.6, 0.05).y; if (Y < -20) return; const giace = tipo === 'granata', o = { t, x, y: Y + (giace ? 0.045 : 0), z, r: rf(0, 6.283), s, ix: 0, iz: giace ? 1.45 : 0, f: f ?? (M.edDi[Math.floor(z) * S + Math.floor(x)] ? Math.max(0, Math.floor((Y + 0.2) / 3.3)) : -1), tinta: 0 }; if (!motore.oggetti.aggiungi(o)) return; const q = { tipo, x, y: Y, z, o, nato: this.tB || 0 }; this.oggetti.push(q); return q; }
  semina() { // a ogni pausa cambia ciò che si trova in giro, ma non sotto gli occhi di chi gioca
    const { M, giocatore: g, motore } = this.G, p = g.p; this.oggetti = this.oggetti.filter((o) => { const via = Math.hypot(o.x - p.x, o.z - p.z) > 30; if (via) motore.oggetti.togli(o.o); return !via; }); const l = M.bottini, n = 300, occupato = (b) => this.oggetti.some((o) => Math.abs(o.x - b.x) < 1 && Math.abs(o.z - b.z) < 1 && Math.abs(o.y - b.y) < 1); for (const b of l) if (b.zona === 'torretta' && Math.random() < 0.6 && Math.hypot(b.x - p.x, b.z - p.z) > 12 && !occupato(b)) this.lascia(pesca(ZONE.torretta), b.x, b.y, b.z, -1); for (let i = 0, t = 0; i < n && t < 3000; t++) { const b = l[Math.floor(Math.random() * l.length)], d = Math.hypot(b.x - p.x, b.z - p.z); if (d < 7 || (d < 24 && this.n) || this.oggetti.some((o) => Math.abs(o.x - b.x) < 1 && Math.abs(o.z - b.z) < 1 && Math.abs(o.y - b.y) < 1)) continue; if (this.lascia(pesca(ZONE[b.zona] || COMUNE_), b.x, b.y, b.z, b.ed ? b.f : -1)) i++; }
  }
  passoOggetti(dt) {
    const { G } = this, { giocatore: g, eff } = G, p = g.p; this.tPieno = Math.max(0, this.tPieno - dt); this.tB = (this.tB || 0) + dt; this.tBrillo -= dt; const brilla = this.tBrillo <= 0; if (brilla) this.tBrillo = 0.14;
    for (let i = this.oggetti.length - 1; i >= 0; i--) { const o = this.oggetti[i], dx = o.x - p.x, dz = o.z - p.z, d2 = dx * dx + dz * dz; if (d2 > 400 || Math.abs(o.y - p.y) > 2.6) continue; if (brilla && Math.random() < 0.13) eff.una(7, o.x + rf(-0.1, 0.1), o.y + rf(0.08, 0.3), o.z + rf(-0.1, 0.1), 0, 0.05, 0, rf(0.025, 0.05), 0.4, [2.4, 1.9, 1.0], 0.8, { at: 0.3 }); if (d2 < 2.4 && Math.abs(o.y - p.y) < 1.4 && p.vivo && this.prende(o)) { G.motore.oggetti.togli(o.o); this.oggetti.splice(i, 1); } }
  }
  prende(o) {
    const { G } = this, { lotta } = G, pieno = (t) => { if (this.tPieno <= 0) { this.tPieno = 4; G.avviso(t); } return false; }; let testo = '';
    if (o.tipo === 'rottami') { const n = Math.round(rf(35, 80) + this.n * 3); G.guadagna(n); testo = `${n} rottami`; } else if (o.tipo === 'kit') { const m = EQUIP.kit.max; if (lotta.kit >= m) return pieno('Porti già il massimo dei kit medici'); lotta.kit++; testo = 'Kit medico'; }
    else if (o.tipo === 'munizioni') { const l = lotta.tipiUtili().map((t) => ({ t, q: lotta.mun[t] / lotta.maxMun(t) * rf(0.6, 1.4) })).filter((x) => lotta.mun[x.t] < lotta.maxMun(x.t)).sort((a, b) => a.q - b.q); if (!l.length) return pieno('Porti già il massimo delle munizioni'); const { t } = l[0], n = lotta.aggiungiMun(t, Math.max(1, Math.round(MUNIZIONI[t].dose * rf(0.7, 1)))); testo = `${MUNIZIONI[t].nome}: ${n}`; }
    else { if (!lotta.aggiungiOrd(o.tipo)) return pieno(`${ORDIGNI[o.tipo].nome}: ne porti già il massimo`); testo = ORDIGNI[o.tipo].nome; } G.suonoQui(o.tipo === 'rottami' ? 'rottami' : 'raccolto', 0.5); G.avviso(testo, 'si'); return true;
  }

  // ---------------------------------------------------------------- lancio di rifornimenti, ogni tre ondate
  rifornimento() {
    const { G } = this, { NAV, M, F, giocatore: g, motore } = G, p = g.p, D = NAV.dist; this.togliCassa(); for (let t = 0; t < 400; t++) { const an = rf(0, 6.2832), q = rf(45, 115), x = p.x + Math.cos(an) * q, z = p.z + Math.sin(an) * q, X = Math.floor(x), Z = Math.floor(z); if (X < 6 || Z < 6 || X > S - 7 || Z > S - 7) continue; const c = Z * S + X; if (M.edDi[c] || M.pieno[c] || NAV.quota[c] < -5 || M.blocco[c] || D[c] >= INF) continue; const y = F.appoggio(x, z, 4).y; if (F.soffitto(x, z, y + 0.5) < 50 || F.raccogli(x, z, 1.4, y + 0.1, y + 2)) continue; const o = { t: 'cassaMilitare', x, y, z, r: rf(0, 6.28), s: 1, ix: 0, iz: 0, f: -1, tinta: 0 }; motore.oggetti.aggiungi(o); this.cassa = { x, y, z, o, n: 0 }; G.eff.fra(3.5, () => { G.suonoQui('aereo', 0.7); G.avviso('Un aereo ha lanciato una cassa: segui il fumo arancione', 'si'); }); return; }
  }
  togliCassa() { if (this.cassa) this.G.motore.oggetti.togli(this.cassa.o); this.cassa = null; }
  passoCassa(dt) {
    const c = this.cassa; if (!c) return; const { G } = this, { giocatore: g, eff } = G, d = Math.hypot(c.x - g.p.x, c.z - g.p.z); if (d < 210) { c.n += dt * 7; while (c.n > 1) { c.n--; eff.fumo(c.x + rf(-0.15, 0.15), c.y + 0.35, c.z + rf(-0.15, 0.15), 1, { c: [0.75, 0.26, 0.04], d: 0.45, dv: 0.9, a: 0.55, t: 5.5, su: 3.1, v: 0.25, s: 0.1 }); } }
    if (d < 3) G.offri({ id: 'cassa', testo: 'Apri la cassa', x: c.x, y: c.y + 0.4, z: c.z, raggio: 2.8, tieni: 1.2, suono: 'ripara', fai: () => this.apri() });
  }
  apri() {
    const { G } = this, { lotta } = G, n = this.n; this.togliCassa(); for (const t of lotta.tipiUtili()) lotta.aggiungiMun(t, MUNIZIONI[t].dose); const r = 260 + n * 40; G.guadagna(r); for (let i = 0; i < 3; i++) lotta.aggiungiOrd(sc(['granata', 'molotov', 'mina', 'carica', 'barricata', 'filo', 'esca'])); if (lotta.kit < EQUIP.kit.max) lotta.kit++; G.suonoQui('compra', 0.8); let t = `Munizioni, ordigni e ${r} rottami`; const l = Object.keys(ARMI).filter((k) => !lotta.haArma(k) && ARMI[k].prezzo <= 500 + 260 * n); if (l.length && Math.random() < 0.4) { const k = sc(l); lotta.prendi(k); t = `Nella cassa c’è un’arma: ${ARMI[k].nome}`; } G.avviso(t, 'si');
  }
  salva() { return { n: this.n }; }
}
