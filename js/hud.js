// Interfaccia durante il gioco: bussola, targa dell'ondata, vita, armi, mirino, avvisi. Tocca la pagina solo quando un valore cambia.
import { ARMI, ORDIGNI, LIVELLO_MAX } from './arsenale.js';
import { segno } from './cartina.js';
const RAD = Math.PI / 180, lim = (x, a, b) => (x < a ? a : x > b ? b : x), GIRO = Math.PI * 2, norm = (a) => { a %= GIRO; return a > Math.PI ? a - GIRO : a < -Math.PI ? a + GIRO : a; };
const LATO = 300; // lato della mappa piccola, in punti: nelle finestre strette la rimpicciolisce «--mini» in style.css
export const numero = (n) => Math.floor(n).toLocaleString('it-IT', { useGrouping: 'always' });
const HTML = `
<div class="ottica" hidden><svg viewBox="-50 -50 100 100"><path d="M-50 0H-2.4M2.4 0H50M0 -50V-2.4M0 2.4V50"/><path class="spesso" d="M-50 0H-17M17 0H50M0 17V50"/><path d="M-12 -1V1M-8 -1V1M-4 -1V1M4 -1V1M8 -1V1M12 -1V1M-1 4H1M-1 8H1M-1 12H1"/><circle r=".28"/></svg><p class="ingr">${ARMI.precisione.ingrandimenti.map((k) => `<b>${k}×</b>`).join('')}</p></div>
<div class="testata"><canvas class="bussola"></canvas><div class="capo" hidden><span></span><i><b></b></i></div></div>
<div class="targa"><div class="adr"><b class="t-n"></b><b class="t-r"></b></div><div class="targa-t"><span>ondata</span><span class="t-e"></span></div></div><p class="tregua"><kbd>B</kbd> negozio <kbd>M</kbd> cartina <kbd>Invio</kbd> comincia subito</p><p class="aiuto"><kbd>K</kbd> comandi</p>
<div class="annuncio"><h2></h2><p></p></div>
<div class="mirino"><i></i><i></i><i></i><i></i><u></u></div><div class="segno"><i></i><i></i><i></i><i></i></div><div class="ferite"></div>
<div class="azione" hidden><kbd>E</kbd><span></span><i><b></b></i></div>
<div class="avvisi" role="status"></div>
<canvas class="mini"></canvas>
<p class="legenda"><canvas data-s="munizioni"></canvas>munizioni<canvas data-s="rottami"></canvas>rottami</p>
<div class="tasca"><b class="s-r"></b><span>rottami</span><div class="guadagni"></div></div>
<div class="stato"><div class="riga corazza" hidden><b></b><span>corazza</span><i><em></em></i></div><div class="riga vita"><b></b><span>vita</span><i><em></em></i></div><div class="riga fiato"><i><em></em></i></div></div>
<div class="kit"><img src="assets/armi/icona-siringa.webp" alt=""><b></b><kbd>H</kbd></div>
<div class="arma"><img alt=""><div class="arma-n"><span></span><i class="liv"></i></div><div class="colpi"><b></b><span></span></div></div>
<div class="ordigno"><img alt=""><b></b><kbd>G</kbd></div>`;

export class Hud {
  constructor(G, el) {
    this.G = G; this.el = el; el.innerHTML = HTML; const q = (s) => el.querySelector(s); this.q = { buss: q('.bussola'), capo: q('.capo'), capoN: q('.capo span'), capoB: q('.capo b'), n: q('.t-n'), r: q('.t-r'), e: q('.t-e'), targa: q('.targa'), ann: q('.annuncio'), annT: q('.annuncio h2'), annS: q('.annuncio p'), mir: q('.mirino'), segno: q('.segno'), ferite: q('.ferite'), az: q('.azione'), azT: q('.azione span'), azI: q('.azione i'), azB: q('.azione b'), avv: q('.avvisi'), rott: q('.s-r'), guad: q('.guadagni'), vita: q('.vita b'), vitaB: q('.vita em'), vitaR: q('.vita'), cor: q('.corazza'), corN: q('.corazza b'), corB: q('.corazza em'), fiato: q('.fiato'), fiatoB: q('.fiato em'), kit: q('.kit'), kitN: q('.kit b'), arma: q('.arma'), armaI: q('.arma img'), armaN: q('.arma-n span'), liv: q('.liv'), col: q('.colpi b'), ris: q('.colpi span'), colpi: q('.colpi'), ord: q('.ordigno'), ordI: q('.ordigno img'), ordN: q('.ordigno b'), ott: q('.ottica'), ing: el.querySelectorAll('.ingr b') };
    this.v = {}; this.ultimi = []; this.gT = 0; this.gV = 0; this.tB = 0; this.annA = null; this.ctx = this.q.buss.getContext('2d'); this.mini = el.querySelector('.mini'); this.cMini = this.mini.getContext('2d'); this.misura(); this.ferPool = Array.from({ length: 5 }, () => this.q.ferite.appendChild(document.createElement('i'))); this.iF = 0;
  }
  misura() { const c = this.q.buss, d = Math.min(2, devicePixelRatio || 1), w = 420, h = 44; c.width = w * d; c.height = h * d; this.dB = d; this.v.dir = null; this.mini.width = this.mini.height = LATO * d; for (const e of this.el.querySelectorAll('.legenda canvas')) { e.width = e.height = 20 * d; const x = e.getContext('2d'); x.scale(d, d); segno(x, e.dataset.s, 10, 10.5, 7); } }
  mostra(v) { this.el.hidden = !v; }
  // scrive solo se il valore è cambiato
  tx(k, e, t) { if (this.v[k] !== t) { this.v[k] = t; e.textContent = t; } }
  cl(k, e, c, si) { si = !!si; if (this.v[k] !== si) { this.v[k] = si; e.classList.toggle(c, si); } }
  st(k, e, p, x) { if (this.v[k] !== x) { this.v[k] = x; e.style.setProperty(p, x); } }
  hi(k, e, si) { si = !!si; if (this.v[k] !== si) { this.v[k] = si; e.hidden = si; } }
  im(k, e, src) { if (this.v[k] !== src) { this.v[k] = src; e.src = src; } }

  passo(dt) {
    const { G, q } = this, { giocatore: g, lotta: l, ondate: o, mano, orda, com } = G, gara = o.fase === 'ondata';
    this.tx('n', q.n, String(gara ? o.n : o.n + 1).padStart(2, '0')); this.tx('r', q.r, String(gara ? o.restano : Math.max(0, Math.ceil(o.tPausa)))); this.tx('e', q.e, gara ? (o.restano === 1 ? 'rimasto' : 'rimasti') : 'secondi'); this.cl('att', q.targa, 'attesa', !gara); this.cl('urg', q.targa, 'urgente', !gara && o.tPausa < 6);
    const vi = Math.ceil(g.vita); this.tx('vita', q.vita, String(Math.max(0, vi))); this.st('vitaB', q.vitaB, 'transform', `scaleX(${(lim(g.vita, 0, 100) / 100).toFixed(3)})`); this.cl('grave', q.vitaR, 'grave', vi < 35); const co = Math.ceil(g.corazza); this.hi('corH', q.cor, co < 1); if (co > 0) { this.tx('corN', q.corN, String(co)); this.st('corB', q.corB, 'transform', `scaleX(${Math.min(1, co / 140).toFixed(3)})`); } this.st('fiato', q.fiatoB, 'transform', `scaleX(${g.fiato.toFixed(2)})`); this.cl('pieno', q.fiato, 'pieno', g.fiato > 0.985); this.cl('stanco', q.fiato, 'stanco', g.stanco);
    this.tx('kit', q.kitN, String(l.kit)); this.cl('kitV', q.kit, 'vuoto', !l.kit); this.tx('rott', q.rott, numero(G.rottami));
    const id = l.scelta, a = l.arma, d = l.d(id); this.im('armaI', q.armaI, `assets/armi/icona-${id}.webp`); this.tx('armaN', q.armaN, ARMI[id].nome); if (this.v.liv !== id + a.liv) { this.v.liv = id + a.liv; q.liv.innerHTML = a.liv > 1 ? Array.from({ length: LIVELLO_MAX }, (_, i) => `<u class="${i < a.liv ? 'si' : ''}"></u>`).join('') : ''; } const ha = !!d.colpi; this.hi('colH', q.colpi, !ha); if (ha) { const c = Math.floor(a.colpi); this.tx('col', q.col, String(c)); this.tx('ris', q.ris, String(l.mun[d.mun])); this.cl('pochi', q.colpi, 'pochi', c <= d.colpi * 0.25); this.cl('ric', q.colpi, 'ricarica', !!l.ric); this.cl('risV', q.ris, 'vuoto', !l.mun[d.mun]); }
    const no = l.ordigni[l.ordigno]; this.im('ordI', q.ordI, `assets/armi/icona-${ORDIGNI[l.ordigno].icona}.webp`); this.tx('ordN', q.ordN, String(no)); this.cl('ordV', q.ord, 'vuoto', !no);
    // mirino: si apre quanto il tiro; sparisce quando si guarda nelle tacche
    const mira = mano.mira, scop = mano.nascosta && g.p.vivo; this.hi('ott', q.ott, !scop); if (scop) q.ing.forEach((e, i) => this.cl('ing' + i, e, 'ora', i === l.zoom)); const lama = ARMI[id].tipo === 'mischia', px = lama ? 0 : Math.tan(l.apertura * RAD) / Math.tan(G.cam.fov * RAD / 2) * innerHeight / 2; this.st('ap', q.mir, '--a', `${Math.round(px * 2) / 2}px`); this.cl('lama', q.mir, 'lama', lama); this.cl('mirV', q.mir, 'via', !g.p.vivo || G.occupato || mira > 0.55 || g.corre || !!l.prova);
    // colosso: barra della vita
    let capo = null; for (const z of orda.vivi) if (z.T.capo && (!capo || z.d < capo.d)) capo = z; this.hi('capoH', q.capo, !capo); if (capo) { this.st('capoB', q.capoB, 'transform', `scaleX(${Math.max(0, capo.vita / capo.vitaMax).toFixed(3)})`); this.tx('capoN', q.capoN, 'Colosso'); }
    if ((this.gT -= dt) < 0 && this.gV) { this.gV = 0; this.gE?.classList.add('via'); const e = this.gE; setTimeout(() => e?.remove(), 500); this.gE = null; }
    this.cMini.setTransform(this.dB, 0, 0, this.dB, 0, 0); G.cartina.piccola(this.cMini, LATO); // a ogni fotogramma: gira con lo sguardo
    this.tB -= dt; const dir = -g.r; if (this.v.dir === null || Math.abs(dir - this.v.dir) > 0.0015 || this.tB < 0) { this.tB = 0.1; this.v.dir = dir; this.bussola(dir); }
  }
  // striscia graduata: Nord in alto sulla cartina. Triangoli rossi: gli ultimi zombie e i colossi; quadrato arancione: la cassa
  bussola(dir) {
    const { ctx: c, dB: s, G } = this, W = 420, Hh = 44, arco = 1.15, X = (a) => W / 2 + norm(a - dir) / arco * W / 2; c.setTransform(s, 0, 0, s, 0, 0); c.clearRect(0, 0, W, Hh); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const N = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SO', 270: 'O', 315: 'NO' };
    for (let g = 0; g < 360; g += 15) { const a = norm(g * RAD - dir); if (Math.abs(a) > arco) continue; const x = X(g * RAD), al = 1 - Math.pow(Math.abs(a) / arco, 3); c.globalAlpha = al; const n = N[g]; if (n) { c.font = `700 ${n.length > 1 ? 14 : 20}px "Barlow Condensed"`; c.lineWidth = 3.5; c.strokeStyle = 'rgba(12,13,11,.55)'; c.strokeText(n, x, 18); c.fillStyle = g ? '#E9ECE1' : '#F0842F'; c.fillText(n, x, 18); } c.fillStyle = 'rgba(12,13,11,.5)'; c.fillRect(x - 1.5, 23, 3, n ? 9 : 6); c.fillStyle = '#E9ECE1'; c.fillRect(x - 0.75, 23, 1.5, n ? 8 : 5); }
    c.globalAlpha = 1; const p = G.giocatore.p, segna = (x, z, col, r, quad) => { const a = Math.atan2(x - p.x, -(z - p.z)), b = lim(norm(a - dir), -arco * 0.97, arco * 0.97), u = W / 2 + b / arco * W / 2; c.fillStyle = col; c.strokeStyle = 'rgba(12,13,11,.8)'; c.lineWidth = 1.5; c.beginPath(); if (quad) c.rect(u - r, 40 - r * 2, r * 2, r * 2); else { c.moveTo(u, 30); c.lineTo(u + r, 30 + r * 1.7); c.lineTo(u - r, 30 + r * 1.7); c.closePath(); } c.stroke(); c.fill(); };
    if (G.ondate.cassa) segna(G.ondate.cassa.x, G.ondate.cassa.z, '#F0842F', 5, true); const o = G.ondate, v = G.orda.vivi; if (o.fase === 'ondata') for (const z of v) if (z.T.capo || o.restano <= 5) segna(z.x, z.z, '#D5412F', z.T.capo ? 7 : 5); c.fillStyle = '#F0842F'; c.fillRect(W / 2 - 1, 20, 2, 14);
  }
  annuncio(t, s = '') { const { ann, annT, annS } = this.q; annT.textContent = t; annS.textContent = s; this.annA?.cancel(); this.annA = ann.animate([{ opacity: 0, transform: 'translate(-50%, 10px)' }, { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.07 }, { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.84 }, { opacity: 0, transform: 'translate(-50%, 0)' }], { duration: 4600, easing: 'ease-out', fill: 'both' }); }
  avviso(t, tipo = '') { const l = this.ultimi, ora = performance.now(), gia = l.find((x) => x.t === t); if (gia && ora - gia.q < 1800) { gia.q = ora; return; } const e = document.createElement('p'); e.textContent = t; if (tipo) e.className = tipo; this.q.avv.append(e); const o = { t, q: ora, e }; l.push(o); while (l.length > 4) l.shift().e.remove(); setTimeout(() => { e.classList.add('via'); setTimeout(() => { e.remove(); const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); }, 400); }, 3000); }
  guadagno(n, nota) { this.gV += n; this.gT = 1.1; if (!this.gE) { this.gE = document.createElement('p'); this.q.guad.append(this.gE); while (this.q.guad.childElementCount > 3) this.q.guad.firstChild.remove(); } this.gE.textContent = `+${this.gV}${nota ? ` ${nota}` : ''}`; this.gE.animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 140, easing: 'ease-out' }); }
  colpo(tipo) { const e = this.q.segno; if (tipo === 'colpo' && this.sA && this.sTipo !== 'colpo' && this.sA.playState === 'running' && this.sA.currentTime < 130) return; e.className = `segno ${tipo}`; this.sTipo = tipo; this.sA?.cancel(); this.sA = e.animate([{ opacity: 1, transform: `translate(-50%,-50%) scale(${tipo === 'ucciso' ? 1.35 : 1.12})` }, { opacity: 1, transform: 'translate(-50%,-50%)', offset: 0.35 }, { opacity: 0, transform: 'translate(-50%,-50%)' }], { duration: tipo === 'ucciso' ? 380 : 230, easing: 'ease-out' }); }
  ferita(angolo, forza) { const e = this.ferPool[this.iF++ % 5]; e.style.setProperty('--r', `${(angolo / RAD).toFixed(1)}deg`); e.animate([{ opacity: lim(0.45 + forza / 30, 0.5, 1) }, { opacity: 0 }], { duration: 1100, easing: 'cubic-bezier(.5,0,.8,.4)' }); }
  azione(testo, fr = 0, tieni = false) { const q = this.q; this.hi('azH', q.az, !testo); if (!testo) return; this.tx('azT', q.azT, testo); this.hi('azI', q.azI, !tieni); if (tieni) this.st('azB', q.azB, 'transform', `scaleX(${fr.toFixed(3)})`); }
  azzera() { this.q.avv.textContent = ''; this.ultimi.length = 0; this.q.guad.textContent = ''; this.gE = null; this.gV = 0; this.annA?.cancel(); this.azione(''); }
}
