// Il gioco: crea i moduli, tiene gli stati (menu, gioco, pausa, negozio, fine) e il ciclo dei fotogrammi.
import { Vector3 } from 'three';
import { Motore } from './motore.js';
import { U, vicinanza } from './materiali.js';
import { S, N2, H, LIV, NOMI_ZONE } from './mappa.js';
import { creaNavigazione } from './navigazione.js';
import { creaFisica } from './fisica.js';
import { Orda } from './zombie.js';
import { Effetti } from './effetti.js';
import { Mano } from './mano.js';
import { Comandi } from './comandi.js';
import { Giocatore } from './giocatore.js';
import { Lotta } from './combattimento.js';
import { Ondate } from './ondate.js';
import { Suoni } from './audio.js';
import { Hud } from './hud.js';
import { Cartina } from './cartina.js';
import { Negozio } from './negozio.js';
import { Menu } from './menu.js';
import { ARMI, EQUIP } from './arsenale.js';
import { offriScale, vedettaSotto } from './vedette.js';
import { opzioni, partita, record, salvaPartita, cancellaPartita, segnaRecord } from './salva.js';

const INIZIALI = 250, ATTESA_FINE = 4.4; // rottami all'inizio; secondi tra la morte e il verbale
const CARATTERI = ['500 20px "Barlow Condensed"', '700 20px "Barlow Condensed"', '400 16px Barlow', '600 16px Barlow', '400 16px "Courier Prime"', '700 16px "Courier Prime"'];
const PASSI = { pietra: 'p_piastrelle', stoffa: 'p_moquette' };
// inquadrature dietro al menu: posizione, direzione e inclinazione all'inizio e alla fine, momento del giorno, dove camminano gli zombie
const SFONDI = [
  { da: [158, 1.7, 61, 0.03, 0.03], a: [158.6, 1.6, 54, -0.05, 0.045], m: 1, z: [161, 32, 5, 24], g: [164, 0, 90] }, // viale al tramonto
  { da: [87.3, 1.6, 406.7, 1.28, 0.05], a: [85.9, 1.5, 406.9, 1.20, 0.06], m: 2, z: [62, 397, 17, 7], g: [113, 0, 404] }, // incrocio col fuoco, crepuscolo
  { da: [205, 1.6, 318, 0.02, 0.05], a: [204, 1.7, 312, -0.04, 0.07], m: 4, z: [211, 290, 11, 18], g: [216, 0, 345] }, // piazza nella nebbia
  { da: [159.9, 1.6, 478.2, 0.28, 0.05], a: [160.6, 1.5, 477, 0.36, 0.06], m: 3, z: [157, 455, 8, 15], g: [176, 0, 474] }, // incrocio di notte
];
const lim = (x, a, b) => (x < a ? a : x > b ? b : x), rf = (a, b) => a + Math.random() * (b - a), mor = (x) => x * x * (3 - 2 * x);

export class Gioco {
  constructor({ canvas, hud, cartina, negozio, menu }, qualita) {
    this.canvas = canvas; this.opz = opzioni(); this.qualita = qualita || this.opz.qualita; this.stato = 'carica'; this.rottami = 0; this.tempo = 0; this.occupato = false; this.offerte = []; this.presa = null; this.lasciaE = false; this.tFine = 0; this.rifai = 0; this.el = { hud, cartina, negozio };
    this.menu = new Menu(this, menu); this.audio = null; this.tNo = 0; this.visore = false; this.vis = 0; this.colpi = []; this.tLampo = 8; this.tBuio = 0; this.tGuida = 0; this.iGuida = 0; this.iSf = -1; this.tSf = 0; this.menu.mostra('carica');
  }
  async prepara() {
    const { canvas, el, menu } = this, avviso = (q) => menu.avanza(q), caratteri = Promise.all(CARATTERI.map((c) => document.fonts.load(c))).catch(() => {});
    this.audio = new Suoni(null, null); const suoni = this.audio.prepara(); const motore = (this.motore = new Motore(canvas, this.qualita)); await motore.prepara((q) => avviso(q * 0.9));
    const M = (this.M = this.audio.M = motore.M), F = (this.F = this.audio.F = creaFisica(M)), NAV = (this.NAV = creaNavigazione(M)), cam = (this.cam = motore.cam); cam.rotation.order = 'YXZ'; this.post = motore.post; avviso(0.93);
    this.orda = new Orda({ M, F, NAV, corpi: motore.corpi, max: motore.q.zombie }); this.eff = motore.effetti = new Effetti(motore.scena, F); this.mano = new Mano(motore); await this.mano.carica(); avviso(0.96);
    this.com = new Comandi(canvas); this.com.perso = () => this.perso(); this.com.tasto = (e) => this.tasto(e); this.giocatore = new Giocatore({ M, F, cam, com: this.com, post: this.post }); this.eventi();
    this.lotta = new Lotta(this); await this.lotta.prepara(); this.ondate = new Ondate(this); await caratteri; avviso(0.98); await suoni;
    this.hud = new Hud(this, el.hud); this.cartina = new Cartina(this, el.cartina); this.negozio = new Negozio(this, el.negozio); this.negozio.chiudi = () => this.chiudiNegozio(); this.hud.mostra(false);
    addEventListener('resize', () => { motore.finestra(); this.hud.misura(); this.rifai = 2; }); document.addEventListener('visibilitychange', () => { this.audio.dormi(document.hidden); this.tPrec = performance.now(); });
    const primo = () => { removeEventListener('pointerdown', primo, true); removeEventListener('keydown', primo, true); this.audio.avvia(); }; addEventListener('pointerdown', primo, true); addEventListener('keydown', primo, true);
    this.applica(); const campioni = this.mano.campioni(); motore.scena.add(...campioni); await motore.r.compileAsync(motore.scena, cam).catch(() => {}); motore.scena.remove(...campioni); avviso(1);
  }
  // qualcosa non va: si ferma tutto e un foglio spiega perché
  guasto(testo, ricarica) { this.stato = 'guasto'; if (this.com) { this.com.gioco = false; this.com.lascia(); } this.audio?.zitti?.(); for (const e of Object.values(this.el)) e.hidden = true; this.menu.errore(testo, ricarica); }
  parti() { this.tPrec = performance.now(); this.esci(); const giro = (t) => { requestAnimationFrame(giro); this.fotogramma(t); }; requestAnimationFrame(giro); }

  // ---------------------------------------------------------------- servizi per gli altri moduli
  suono(nome, x, y, z, v = 1, t = 1, ciclo = false) { return this.audio?.suona(nome, v, t, x, y, z, ciclo); }
  suonoQui(nome, v = 1, t = 1) { return this.audio?.suona(nome, v, t); }
  segna(tipo) { if (tipo) this.hud?.colpo(tipo); }
  avviso(testo, tipo) { this.hud?.avviso(testo, tipo); }
  annuncio(titolo, sotto) { this.hud?.annuncio(titolo, sotto); }
  guadagna(n, nota = '') { this.rottami += n; this.hud?.guadagno(n, nota); }
  offri(a) { this.offerte.push(a); }
  // nome della zona dove sta il giocatore, col piano se è dentro un palazzo
  zona() {
    const { M, giocatore: { p } } = this; let b = M.isolati[0], m = 1e9; for (const q of M.isolati) { const d = Math.max(q.x0 - p.x, 0, p.x - q.x1) + Math.max(q.z0 - p.z, 0, p.z - q.z1); if (d < m) { m = d; b = q; } }
    const f = Math.floor(p.y / H + 0.1), c = Math.floor(p.z) * S + Math.floor(p.x), dentro = f > 0 && f < LIV && M.edDi[c] > 0; return NOMI_ZONE[b.q] + (dentro ? (M.stanzaDi[f * N2 + c] > 0 ? `, piano ${f}` : ', sul tetto') : '');
  }
  applica() {
    const o = (this.opz = opzioni()), g = this.giocatore; g.sens = o.sens; g.fovBase = o.fov; g.invertiY = o.invertiY; this.com.miraFissa = o.miraFissa; U.uSangue.value = o.sangue ? 1 : 0; this.audio.volumi({ generale: o.volume, musica: o.musica, effetti: o.effetti }); this.rifai = 2;
  }

  // ---------------------------------------------------------------- stati
  nuovaPartita() { cancellaPartita(); this.avvia(null); }
  continua() { this.avvia(partita()); }
  avvia(s) {
    const { giocatore: g, M, F, NAV, orda, eff, audio, lotta, ondate, motore } = this; audio.avvia(); audio.zitti(); this.sgombera(); let r = 0; const q = s?.giocatore; let P = Array.isArray(q?.p) && q.p.length === 3 && q.p.every(Number.isFinite) ? q.p : null, posto = M.partenza;
    if (P && P[0] > 2 && P[2] > 2 && P[0] < S - 2 && P[2] < S - 2 && Math.abs(F.appoggio(P[0], P[2], P[1] + 0.6).y - P[1]) < 0.7) { if (!vedettaSotto(M, ...P)) P = NAV.ripresa(...P, NAV.nodoVicino(posto[0], 0, posto[1])) || P; P = [P[0], F.appoggio(P[0], P[2], P[1] + 0.6).y, P[2]]; posto = [P[0], P[2]]; r = +q.r || 0; } /* la quota vera: dove c'era la strada ora può esserci un mucchio */ g.nuovo(posto, r); if (posto !== M.partenza) { g.p.y = P[1] + 0.01; g.buono = [P[0], P[1], P[2]]; }
    if (q) { for (const e of q.equip || []) if (EQUIP[e]) g.equip.add(e); g.vita = lim(+q.vita || 60, 1, 100); g.corazza = lim(+q.corazza || 0, 0, 140); } this.rottami = s ? Math.max(0, Math.floor(+s.rottami) || 0) : INIZIALI; this.tempo = s ? +s.tempo || 0 : 0;
    if (s) lotta.carica(s.lotta); else lotta.nuova(); orda.subito(g.p); ondate.nuova(s ? s.ondate.n : 0); this.recPrima = record().ondata; this.nuovo = false; this.visore = false; this.vis = 0; this.tLampo = rf(6, 14); this.colpi.length = 0; this.iGuida = s || this.recPrima > 1 ? 99 : 0; this.tGuida = 0; this.tBuio = 0;
    g.camera(0, 0); this.hud.azzera(); this.post.primo = true; motore.adatta = 1; this.quadro(20); eff.scossa = 0; this.saluto = !s; this.riprendi();
  }
  // toglie dal mondo la partita precedente
  sgombera() { const { orda, lotta, ondate, eff } = this; lotta.sgombera(); for (const z of [...orda.vivi]) ondate.togli(z); while (orda.morti.length) orda.toglieMorto(0); eff.pulisci(); this.offerte.length = 0; this.presa = null; this.occupato = false; this.cartina.apri(false); this.post.mFin.uniforms.uVisore.value = 0; this.motore.ambiente.bagliore(0); }
  async riprendi() {
    if (this.inRipresa) return; this.inRipresa = true; const ok = await this.com.blocca(); this.inRipresa = false; this.negozio.chiuso(); if (!ok || !this.com.bloccato) { this.stato = 'pausa'; this.tPausa = performance.now(); this.audio.pausa(true); this.menu.mostra('aggancia'); return; }
    this.menu.mostra(''); this.hud.mostra(true); this.com.svuota(); this.com.gioco = true; this.stato = 'gioco'; this.audio.pausa(false); this.tPrec = performance.now(); this.motore.media = 16; this.motore.attesa = 2.5; if (this.saluto) { this.saluto = false; this.annuncio('Ceneropoli', 'Il primo gruppo arriva tra 45 secondi. Cerca rottami e munizioni.'); }
  }
  ferma(stato) { this.com.gioco = false; this.com.svuota(); this.com.lascia(); this.stato = stato; this.occupato = false; this.presa = null; this.hud.azione(''); this.audio.continuo('fiamme', false); this.audio.pausa(true); this.tPausa = performance.now(); }
  pausa() { if (this.stato !== 'gioco') return; this.cartina.apri(false); this.ferma('pausa'); this.hud.mostra(false); this.menu.mostra('pausa'); }
  apriComandi() { this.pausa(); if (this.stato !== 'pausa') return; this.menu.torna = 'gioco'; this.menu.mostra('comandi'); this.suonoQui('clic', 0.5); } // tasto K: ferma il gioco e mostra tutti i comandi
  perso() { if (this.stato === 'gioco') this.giocatore.p.vivo ? this.pausa() : this.fine(); } // puntatore liberato: Esc, altra finestra, scheda nascosta
  apriNegozio() {
    const o = this.ondate; if (o.fase !== 'pausa') { this.avviso('Il negozio apre tra un’ondata e l’altra', 'no'); this.suonoQui('no', 0.5); return; }
    this.cartina.apri(false); if (this.stato === 'gioco') this.ferma('negozio'); this.stato = 'negozio'; this.menu.mostra(''); this.hud.mostra(false); this.negozio.apri(); this.suonoQui('posa', 0.5);
  }
  chiudiNegozio() { if (this.stato !== 'negozio') return; this.salva(); this.riprendi(); }
  fine() {
    if (this.stato === 'fine') return; this.ferma('fine'); this.cartina.apri(false); this.hud.mostra(false); const { lotta, ondate, giocatore: g } = this; this.menu.mostra('fine', { stat: lotta.stat, n: ondate.n, tempo: this.tempo, causa: g.causa, zona: this.zona(), nuovo: this.nuovo && this.recPrima > 0 });
  }
  // torna all'avviso iniziale; durante la tregua salva prima di uscire
  esci() { if (this.stato === 'pausa' && this.ondate.fase === 'pausa' && this.giocatore.p.vivo) this.salva(); this.com.gioco = false; this.com.lascia(); this.audio.zitti(); this.sgombera(); this.ondate.azzera(); this.hud.mostra(false); this.stato = 'menu'; this.audio.pausa(false); this.menu.mostra('inizio'); this.iSf = -1; this.sfondoNuovo(); this.tPrec = performance.now(); }
  tasto(e) { // tasti premuti fuori dal gioco
    const k = e.code, s = this.stato; if (performance.now() - (this.tPausa || 0) < 350) return; // lo stesso Esc che ha aperto la pausa non deve chiuderla
    if (k === 'KeyK' && (s === 'pausa' || s === 'menu') && this.menu.pagina !== 'aggancia') { this.menu.tastoK(); return; }
    if (s === 'negozio') { if (k === 'KeyB' || k === 'Escape') { e.preventDefault(); this.chiudiNegozio(); } } else if (s === 'pausa') { if (k === 'Escape') { if (!this.menu.indietro()) this.riprendi(); } else if (k === 'KeyP' || (this.menu.pagina === 'aggancia' && k !== 'Tab')) this.riprendi(); } else if (s === 'menu' && k === 'Escape') this.menu.indietro();
  }

  // ---------------------------------------------------------------- salvataggio: sempre riferito all'ultima ondata superata
  salva(n = this.ondate.n) {
    if (n < 1) return; const { giocatore: g, lotta } = this, p = g.p, c = (v) => Math.round(v * 100) / 100, b = p.aTerra ? [p.x, p.y, p.z] : g.buono; salvaPartita({ rottami: Math.floor(this.rottami), tempo: Math.round(this.tempo), giocatore: { p: b.map(c), r: c(g.r % (Math.PI * 2)), vita: Math.ceil(g.vita), corazza: Math.ceil(g.corazza), equip: [...g.equip] }, lotta: lotta.salva(), ondate: { n } });
  }
  segnaIl(n) { if (segnaRecord(n, this.lotta.stat.uccisioni)) this.nuovo = true; }
  inizioOndata(n) { this.salva(n - 1); }
  fineOndata(n) { this.segnaIl(n); this.salva(n); }

  // ---------------------------------------------------------------- eventi del giocatore
  eventi() {
    const g = this.giocatore; g.ev = {
      passo: (che, vel, basso) => { this.suonoQui(PASSI[che] || `p_${che}`, basso ? 0.10 : lim(0.14 + vel * 0.055, 0.2, 0.55), rf(0.9, 1.1)); },
      salto: () => this.suonoQui('salto', 0.35, rf(0.95, 1.05)),
      atterra: (colpo, che) => { this.suonoQui(PASSI[che] || `p_${che}`, lim(colpo / 9, 0.3, 1), 0.8); if (colpo > 5) this.suonoQui('atterra', lim(colpo / 14, 0.3, 1)); this.mano.atterra(colpo); },
      scala: () => this.suonoQui('posa', 0.3, 1.1), piolo: (che) => this.suonoQui(`p_${che}`, 0.32, rf(0.95, 1.12)),
      affanno: () => this.suonoQui('ferito', 0.18, 1.25),
      ferito: (q, tipo, x, z) => { if (this.tNo <= 0) { this.suonoQui('ferito', lim(0.35 + q * 0.02, 0.4, 0.9), rf(0.94, 1.06)); this.tNo = 0.42; } if (tipo !== 'caduta' && tipo !== 'fuoco' && tipo !== 'filo') this.hud.ferita(g.angolo(x, z), q); },
      morto: (tipo, x, z) => { this.tFine = 0; this.suonoQui('morteTua', 1); this.cartina.apri(false); this.hud.azione(''); this.segnaIl(this.ondate.n); cancellaPartita(); },
    };
  }

  // ---------------------------------------------------------------- azioni con E: una sola alla volta, la più vicina allo sguardo
  risolviAzioni(dt) {
    const { giocatore: g, com, offerte } = this, o = g.occhio, d = g.dir; let m = null, mv = -9; if (g.p.vivo && !this.lotta.prova && !this.mano.az) for (const a of offerte) { const dx = a.x - o.x, dy = a.y - o.y, dz = a.z - o.z, l = Math.hypot(dx, dz); if (l > a.raggio) continue; const L = Math.hypot(l, dy) || 1, c = (dx * d.x + dy * d.y + dz * d.z) / L; if (c < 0.5 && l > 0.8) continue; const v = c - l * 0.12; if (v > mv) { mv = v; m = a; } }
    offerte.length = 0; const giu = com.tieni('KeyE'), premuto = com.preso('KeyE'); if (!giu) this.lasciaE = false; if (!m) { if (this.presa) this.presa = null; this.occupato = false; this.hud.azione(''); return; }
    const chiave = `${m.id}|${m.x.toFixed(1)}|${m.z.toFixed(1)}`; if (!m.tieni) { this.presa = null; this.occupato = false; if (premuto) m.fai(); this.hud.azione(m.testo, 0, false); return; }
    if (giu && !this.lasciaE) { if (!this.presa || this.presa.chiave !== chiave) this.presa = { chiave, t: 0, s: 0 }; const p = this.presa; p.t += dt; p.s -= dt; if (m.suono && p.s <= 0) { p.s = 0.95; this.suonoQui(m.suono, 0.5, rf(0.95, 1.05)); } this.occupato = true; if (p.t >= m.tieni) { this.presa = null; this.occupato = false; this.lasciaE = true; m.fai(); this.hud.azione(''); return; } this.hud.azione(m.testo, p.t / m.tieni, true); } else { this.presa = null; this.occupato = false; this.hud.azione(m.testo, 0, true); }
  }

  // ---------------------------------------------------------------- tasti del gioco; vero se cambia lo stato
  tasti() {
    const { com, giocatore: g } = this; if (com.preso('KeyP')) { this.pausa(); return true; } if (com.preso('KeyK')) { this.apriComandi(); return true; } if (com.preso('KeyB')) { this.apriNegozio(); if (this.stato !== 'gioco') return true; }
    if (com.preso('KeyF')) { g.torcia = !g.torcia; this.suonoQui('accende', 0.5, g.torcia ? 1.05 : 0.9); } if (com.preso('KeyM')) { this.cartina.apri(); this.suonoQui('clic', 0.5, 0.8); } if (this.cartina.aperta && (com.clicS || com.clicD)) { this.cartina.apri(false); com.clicS = com.sin = false; }
    if (com.preso('KeyN')) { if (g.equip.has('visore')) { this.visore = !this.visore; this.suonoQui('accende', 0.6, this.visore ? 1.4 : 1.1); } else { this.avviso('Il visore notturno si compra nel negozio', 'no'); this.suonoQui('no', 0.4); } } return false;
  }

  // ---------------------------------------------------------------- fotogrammi
  fotogramma(t) {
    const vero = (t - this.tPrec) / 1000, dt = lim(vero, 0, 0.05); this.tPrec = t; if (document.hidden) return; const s = this.stato;
    if (s === 'gioco') { if (dt <= 0) return; if (this.logica(dt)) { this.motore.regola(Math.min(vero, 0.06)); this.quadro(dt); } } else if (s === 'menu') { this.sfondo(dt); this.motore.regola(Math.min(vero, 0.06)); this.quadro(dt); } else if (this.rifai > 0) { this.rifai--; this.quadro(0); }
  }
  quadro(dt) { this.motore.fuoco = this.puntato(this.motore.fuoco); this.orda.disegna(this.cam, this.motore.fuoco); this.motore.disegna(dt); }
  // con l'ottica le ombre vicine si spostano attorno a ciò che si guarda: lo zombie più vicino al centro o, se manca, il punto toccato dallo sguardo
  puntato(prima) {
    const { cam, orda, F, giocatore: g } = this; if (vicinanza(cam) === 1) return null; const o = g.occhio, v = g.dir; let t = 0, bs = 0.12; for (const z of orda.vivi) { if (!z.visto) continue; const x = z.x - o.x, y = z.y + 1 - o.y, w = z.z - o.z, a = x * v.x + y * v.y + w * v.z, s = Math.sqrt(Math.max(0, x * x + y * y + w * w - a * a)) / a; if (a > 8 && s < bs) { bs = s; t = a; } }
    if (!t) { const m = F.raggio(o.x, o.y, o.z, v.x, v.y, v.z, 300); t = m.preso ? m.t : 300; } const n = new Vector3(o.x + v.x * t, o.y + v.y * t, o.z + v.z * t); return prima && prima.distanceToSquared(n) < 100 ? prima : n;
  }
  // un passo di gioco senza disegnare; falso se il gioco si è fermato
  logica(dt) {
    const { com, giocatore: g, lotta, ondate, orda, mano, eff, cam, hud, audio } = this, p = g.p; com.inizio(dt); this.tNo -= dt; if (p.vivo) { this.tempo += dt; if (this.tasti()) { com.fine(); return false; } } else if ((this.tFine += dt) > ATTESA_FINE) { com.fine(); this.fine(); return false; }
    g.passo(dt, { mira: com.mira ? Math.max(mano.mira, 0.31) : mano.mira, peso: ARMI[lotta.scelta].peso || 1, spara: com.sin ? 0 : lotta.tSparo, fermo: this.occupato }, orda); g.camera(dt, eff.scossa * (this.opz.scosse ? 1 : 0.25), mano.mira); lotta.passo(dt);
    orda.sguardo(cam); if (dt > 0.026) { orda.passo(dt / 2, p); orda.passo(dt / 2, p); } else orda.passo(dt, p); ondate.passo(dt); offriScale(this); this.risolviAzioni(dt);
    mano.passo(dt, cam, { vel: g.passoA, corre: g.corre, mira: p.vivo && !this.occupato && !g.scala && lotta.mira, aTerra: p.aTerra || !!g.scala, sale: !!g.scala, passo: g.ps, mdx: g.mdx, mdy: g.mdy, vy: p.vy, lato: g.lato, giu: !p.vivo || this.occupato || !!lotta.prova });
    this.vis += ((this.visore && p.vivo ? 1 : 0) - this.vis) * Math.min(1, dt * 9); this.post.mFin.uniforms.uVisore.value = this.vis < 0.01 ? 0 : this.vis; this.cielo(dt); this.guida(dt); this.ascolto(dt); audio.passo(dt, cam.position, g.dir); hud.passo(dt); if (this.cartina.aperta) this.cartina.passo(dt); com.fine(); return true;
  }
  // tensione della musica: quanti sono vicini e quanto
  ascolto(dt) {
    const { audio: a, giocatore: g, orda, ondate: o } = this; a.vita = g.p.vivo ? g.vita / 100 : 1; a.fiato = g.fiato; if ((this.tAsc = (this.tAsc || 0) - dt) > 0) return; this.tAsc = 0.25; let t = o.fase === 'ondata' ? 0.18 : 0; for (const z of orda.vivi) { if (z.T.capo) t += 0.35; if (z.d < 26) t += 0.085 * (1 - z.d / 32) * (z.visto ? 1.3 : 0.8); } a.tensione = lim(t, 0, 1); a.calma = o.fase === 'pausa';
  }
  // temporale senza pioggia nelle ondate buie: il lampo illumina la città, il tuono arriva dopo
  cielo(dt) {
    const { motore, colpi } = this, a = motore.ambiente, buio = a.stato.nome === 'Notte' || a.stato.nome === 'Crepuscolo'; this.tLampo -= dt; if (this.tLampo < 0) { this.tLampo = rf(11, 34); if (buio && a.t >= 1) { const d = rf(0.4, 1), n = 2 + Math.floor(Math.random() * 3); for (let i = 0, t = 0; i < n; i++, t += rf(0.05, 0.17)) colpi.push({ t: -t, f: d * rf(0.45, 1) }); this.eff.fra((1.1 - d) * 5 + 0.35, () => this.suonoQui('tuono', 0.35 + d * 0.6, rf(0.85, 1.1))); } }
    let v = 0; for (let i = colpi.length - 1; i >= 0; i--) { const c = colpi[i]; c.t += dt; if (c.t > 0.5) colpi.splice(i, 1); else if (c.t >= 0) v += c.f * Math.exp(-c.t / 0.075); } a.bagliore(v < 0.01 ? 0 : Math.min(1.2, v));
  }
  // consigli brevi: nella prima partita, poi solo quando fa buio e la torcia è spenta
  guida(dt) {
    const { giocatore: g, motore } = this; this.tGuida += dt; const L = [[3, 'Premi K per vedere tutti i comandi'], [7, 'Premi B: con i rottami compri armi e ordigni'], [16, 'Premi M: la cartina mostra i palazzi dove si entra'], [27, 'Premi G per lanciare una granata'], [36, 'Se finisci i colpi usa V: il piede di porco basta e avanza'], [48, 'Dalle torri di guardia si spara da lontano: ai piedi della scaletta premi E']]; const q = L[this.iGuida]; if (q && this.tGuida > q[0]) { this.iGuida++; this.avviso(q[1]); }
    this.tBuio = !g.torcia && !this.visore && motore.adatta > 2.9 && g.p.vivo ? this.tBuio + dt : Math.min(this.tBuio, 0); if (this.tBuio > 1.6) { this.tBuio = -90; this.avviso('È buio: premi F per la torcia'); }
  }

  // ---------------------------------------------------------------- la città dietro al menu
  sfondoNuovo() {
    const { cam, motore, orda, NAV, M } = this, s = SFONDI[(this.iSf = (this.iSf + 1) % SFONDI.length)]; this.tSf = 0; this.sgombera(); cam.fov = 58; cam.updateProjectionMatrix(); motore.ambiente.vai(s.m, true); U.uTorC.value.set(0, 0, 0); this.mano.nascondi(); Object.assign(this.post.mFin.uniforms.uFerita, { value: 0 }); this.post.mFin.uniforms.uBotta.value.z = 0;
    this.gFinto = { x: s.g[0], y: s.g[1], z: s.g[2], vivo: true, su: null, alto: 1.8 }; if (s.z) { orda.subito(this.gFinto); const [x, z, lx, lz] = s.z; for (let i = 0, n = 0; i < 90 && n < 22; i++) { const X = x + rf(-lx, lx), Z = z + rf(-lz, lz), c = Math.floor(Z) * S + Math.floor(X); if (M.edDi[c] || M.blocco[c] || NAV.quota[c] < -5 || NAV.dist[c] > 400) continue; orda.crea(i % 5 ? 'vagante' : 'strisciante', X, NAV.quota[c], Z, { forza: 1, vel: 0.8 }); n++; } }
    this.inquadra(0); this.post.primo = true; motore.adatta = 1; this.quadro(20);
  }
  inquadra(k) { const s = SFONDI[this.iSf], v = s.da.map((a, i) => a + (s.a[i] - a) * k), c = this.cam; c.position.set(v[0], v[1], v[2]); c.rotation.set(v[4], v[3], 0); c.updateMatrixWorld(); }
  sfondo(dt) {
    const durata = 34, buio = this.post.mFin.uniforms.uBuio; this.tSf += dt; if (this.tSf > durata && SFONDI.length > 1) this.sfondoNuovo(); const t = this.tSf; buio.value = Math.max(1 - Math.min(1, t / 1.4), SFONDI.length > 1 ? 1 - Math.min(1, (durata - t) / 1.2) : 0); this.inquadra(mor(Math.min(1, t / durata)) * 0.5 + Math.min(1, t / durata) * 0.5);
    this.orda.sguardo(this.cam); this.orda.passo(dt, this.gFinto); this.audio.calma = true; this.audio.tensione = 0; this.audio.vita = this.audio.fiato = 1; this.cam.getWorldDirection(this.giocatore.dir); this.audio.passo(dt, this.cam.position, this.giocatore.dir);
  }
}
