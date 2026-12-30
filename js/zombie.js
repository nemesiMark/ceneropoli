// Gli zombie: tipi, inseguimento, attacchi, colpi subiti, corpi che cadono.
import { S, H, N2, LIV } from './mappa.js';
import { mq, gv, PADRE } from './corpi.js';
import { cade, avanza, risveglia } from './caduta.js';
import { ATTI, attacchi, carattere, ritmo, sussulta, atteggia, usa, specchia, appoggiPiedi } from './portamento.js';
import { creaStriscia, ricorda, inAria } from './strisciare.js';
import { vicinanza } from './materiali.js';
import { AVANTI, puntoScala } from './vedette.js';

const TG = [0, 0]; // dove va chi sta attorno a una torre di guardia
const INF = 65535, TAU = Math.PI * 2, ca = Math.random, rf = (a, b) => a + ca() * (b - a), sc = (l) => l[Math.floor(ca() * l.length)], lim = (x, a, b) => (x < a ? a : x > b ? b : x);
const FERMI = ['fermo1', 'fermo2', 'fermoUbriaco1', 'fermoUbriaco2'];
const LENTI = ['cammina1', 'cammina2', 'trascina1', 'trascina2', 'zoppica1', 'zoppica2', 'ubriaco1', 'ubriaco2', 'storto1', 'spento1', 'spento2', 'curvo1', 'cedevole1', 'ciabatta1', 'cieco1']; // ognuno prende un passo adatto alla sua velocità: vedi andatura()
export const TIPI = {
  vagante: { nome: 'Vagante', vita: 100, vel: [0.75, 1.35], danno: 12, corpi: [0, 0, 1, 1, 2, 3, 3, 4], moti: LENTI, premio: 18, scala: [0.95, 1.05] },
  corridore: { nome: 'Corridore', vita: 75, vel: [3.0, 4.0], danno: 9, corpi: [0, 1, 3], moti: ['scatta1', 'scatta2', 'scattaCurvo', 'scattaRapace', 'scattaZoppo'], premio: 28, scala: [0.94, 1.02], ferite: 0.55, arrampica: 1.7 },
  strisciante: { nome: 'Strisciante', vita: 60, vel: [1.0, 1.5], danno: 8, corpi: [0, 1, 3, 4], moti: ['striscia1'], premio: 18, scala: [0.95, 1.04], terra: true, ferite: 0.75 },
  gonfio: { nome: 'Gonfio', vita: 230, vel: [0.7, 0.95], danno: 20, corpi: [5], moti: ['pesante1', 'pesante2', 'trascina2', 'ciabatta1'], premio: 38, scala: [1.04, 1.12], raggio: 0.4 },
  corazzato: { nome: 'Corazzato', vita: 260, vel: [1.1, 1.6], danno: 18, corpi: [6], moti: ['pesante1', 'cedevole1', 'trascina1', 'basso1'], premio: 45, scala: [1.02, 1.08], corazza: true, arrampica: 1.05 },
  sputatore: { nome: 'Sputatore', vita: 130, vel: [1.0, 1.4], danno: 14, corpi: [4, 2], moti: ['trascina1', 'zoppica1', 'curvo1', 'basso1'], premio: 42, scala: [1, 1.06], tinta: [0.55, 0.62, 0.32], sputa: true },
  colosso: { nome: 'Colosso', vita: 2600, vel: [1.5, 1.9], danno: 42, corpi: [7], moti: ['pesante1', 'pesante2'], premio: 380, scala: [1.34, 1.38], raggio: 0.52, capo: true, ferite: 0.5 },
};
const CHIARE = [[0.62, 0.6, 0.55], [0.46, 0.47, 0.5], [0.6, 0.52, 0.4], [0.3, 0.31, 0.34]];
const STOFFE = [ // tinte della maglia per ogni corpo: maglietta, camicia a quadri, camicia da ufficio, camicetta, camice, canotta, mimetica, torso nudo
  [[0.6, 0.58, 0.54], [0.3, 0.36, 0.5], [0.5, 0.25, 0.21], [0.29, 0.37, 0.27], [0.66, 0.55, 0.35], [0.24, 0.24, 0.26], [0.42, 0.37, 0.48], [0.7, 0.69, 0.66]],
  [[0.62, 0.27, 0.21], [0.33, 0.42, 0.62], [0.35, 0.46, 0.31], [0.6, 0.56, 0.48]], [[0.66, 0.66, 0.64], [0.5, 0.58, 0.68], [0.66, 0.56, 0.54], [0.6, 0.58, 0.46]],
  [[0.5, 0.21, 0.2], [0.27, 0.42, 0.44], [0.62, 0.5, 0.29], [0.5, 0.42, 0.56], [0.64, 0.62, 0.58], [0.25, 0.25, 0.29]], [[0.62, 0.62, 0.6], [0.52, 0.6, 0.62], [0.54, 0.62, 0.54], [0.6, 0.57, 0.5]], CHIARE, CHIARE, CHIARE];
// zone colpibili: estremi (ossa), raggio, zona, osso che si stacca
const ZONE = [[1, 3, 0.17, 'busto', 2], [0, 1, 0.155, 'busto', 0], [7, 11, 0.1, 'busto', 2], [3, 4, 0.075, 'busto', 3], [7, 8, 0.066, 'braccio', 7], [8, 9, 0.056, 'braccio', 8], [11, 12, 0.066, 'braccio', 11], [12, 13, 0.056, 'braccio', 12], [14, 15, 0.098, 'gamba', 14], [15, 16, 0.075, 'gamba', 15], [17, 18, 0.098, 'gamba', 17], [18, 19, 0.075, 'gamba', 18]];
const Q = new Float32Array(4), V = new Float32Array(3), QY = new Float32Array(4), G2 = new Float32Array(80), P2 = new Float32Array(60), TM = new Float32Array(80), PG = new Float32Array(3);

export class Orda {
  constructor({ M, F, NAV, corpi, max = 90 }) {
    Object.assign(this, { M, F, NAV, corpi, max }); this.vivi = []; this.morti = []; this.t = 0; this.fr = 0; this.nodo = -1; this.tRete = 0; this.ev = {}; this.maxMorti = 46; this.sfera = { t: 0 };
    this.derivati(); this.testaH = new Int32Array(4096); this.dopo = new Int32Array(512); this.tmpP = { x: 0, z: 0 }; this.luceMorti = 1;
  }
  ev_(n, ...a) { const f = this.ev[n]; if (f) return f(...a); }
  derivati() { // corse più ampie ricavate da quelle lente, passi specchiati, appoggio dei piedi
    const C = this.corpi, amplia = (da, a, k, giu = 0) => {
      const c = C.clip[da]; if (C.clip[a]) return; const n = new Int16Array(C.moto.length + c.n * 79); n.set(C.moto); const o = C.moto.length; for (let f = 0; f < c.n; f++) { const s = c.inizio + f * 79; for (let i = 0; i < 79; i++) n[o + f * 79 + i] = C.moto[s + i]; for (let b = 13; b < 19; b++) { const p = s + b * 4; let x = C.moto[p] / 32767, y = C.moto[p + 1] / 32767, z = C.moto[p + 2] / 32767, w = C.moto[p + 3] / 32767; if (w < 0) { x = -x; y = -y; z = -z; w = -w; } const l = Math.hypot(x, y, z), an = Math.atan2(l, w) * (b % 3 === 0 ? 1 + (k - 1) * 0.4 : k), r = l > 1e-5 ? Math.sin(an) / l : 0; n[o + f * 79 + b * 4] = x * r * 32767; n[o + f * 79 + b * 4 + 1] = y * r * 32767; n[o + f * 79 + b * 4 + 2] = z * r * 32767; n[o + f * 79 + b * 4 + 3] = Math.cos(an) * 32767; } n[o + f * 79 + 77] -= giu; }
      C.moto = n; C.clip[a] = { ...c, nome: a, inizio: o, vel: c.vel * (1 + (k - 1) * 0.92) };
    };
    amplia('corre1', 'scatta1', 1.55); amplia('corre2', 'scatta2', 1.45); amplia('correCurvo1', 'scattaCurvo', 1.5); amplia('correRapace1', 'scattaRapace', 1.3); amplia('correZoppo1', 'scattaZoppo', 1.5); for (const n of Object.keys(C.clip)) if (!/^striscia|s$/.test(n)) specchia(C, n, n + 's'); creaStriscia(C); C.appoggi(); appoggiPiedi(C);
  }
  andatura(q) { // sceglie il passo registrato: di preferenza uno che, alla velocità di questo zombie, non va troppo in fretta né troppo piano
    const C = this.corpi.clip, l = q.T.moti.filter((n) => C[n]); if (l.length < 2) return l[0]; const p = l.map((n) => Math.exp(-((Math.log(q.vel / (C[n].vel * q.v.k * q.scala)) - 0.12) ** 2) / 0.22) + 0.02); let u = ca() * p.reduce((a, b) => a + b); for (let i = 0; i < l.length; i++) { u -= p[i]; if (u <= 0) return l[i]; } return l[0];
  }
  crea(nome, x, y, z, o = {}) {
    if (this.vivi.length >= this.max) return null; if (!this.corpi.righe.length) this.toglieMorto(0); const T = TIPI[nome], b = this.corpi.nuovo(sc(T.corpi)); if (!b) return null; const k = o.forza || 1;
    const q = Object.assign(b, { tipo: nome, T, x, y, z, r: rf(0, TAU), vy: 0, scala: rf(...T.scala), vel: rf(...T.vel) * (o.vel || 1), v0: 0, vita: T.vita * k, vitaMax: T.vita * k, danno: T.danno * (o.danno || 1), premio: T.premio, clip: '', clipP: null, fase: ca(), faseP: 0, misto: 0, att: null, attF: 0, attW: 0, stato: 'insegue', t: 0, seme: ca() * 10, ferite: T.ferite ?? rf(0.1, 0.5), stoffa: T.tinta || sc(STOFFE[b.iv]), fresco: 0, bruciato: false, fuoco: 0, arti: {}, monco: {}, fermo: 0, ux: x, uz: z, tFermo: rf(0, 0.8), noDir: 0, terra: !!T.terra, raggio: (T.raggio || 0.29), verso: rf(2, 9), elmo: T.corazza ? 60 * k : 0, sputo: rf(2, 5), lato: rf(-0.3, 0.3), dt: 0, vista: false, bersaglio: null, inclina: 0, bocca: 0, creato: this.t, lampo: 0, rag: null, torre: null, q: 0, largo: T.capo ? 3 : T.sputa ? rf(8, 13) : rf(5, 10.5), giro: 0, tGiro: 0, sosta: null });
    q.clip = this.andatura(q); if (!q.terra) { if (ca() < 0.5) q.clip += 's'; q.clip0 = q.clip; q.riposa = sc(FERMI) + (ca() < 0.5 ? 's' : ''); } carattere(q, ca); if (o.esce) { q.stato = 'esce'; q.t = 0; q.durEsce = q.terra ? 1.4 : 2; } this.vivi.push(q); return q;
  }
  // ---------------------------------------------------------------- percorso verso il giocatore
  rete(g, dt) {
    const N = this.NAV; this.tRete -= dt; if (!N.attiva) { const k = this.meta(g); if (k >= 0 && (k !== this.nodo || this.tRete < 0)) { this.nodo = k; this.tRete = 1.2; N.inizia(k, 420); } } if (N.attiva) N.passo(5200);
  }
  // ---------------------------------------------------------------- torri di guardia
  sulla(v, q, verso) { for (const z of this.vivi) if (z.stato === 'scala' && z.torre === v) { const l = (z.q - q) * verso; if (l > 0 && l < 1.75) return true; } return false; } // uno zombie sulla scaletta sbarra la strada?
  perde(z) { const v = z.torre; Object.assign(z, { stato: 'insegue', t: 0, vy: 0, sVx: v.s * 1.3, sVz: v.c * 1.3, torre: null }); } // lascia la presa
  attorno(z, dt, g, to, k, dist, tx, tz) { // chi sa arrampicarsi va alla scaletta, uno alla volta; gli altri girano lì sotto e guardano in su; il colosso scuote le gambe della torre. Restituisce quanto corre, meno di 0 se è già sulla scaletta
    TG[0] = tx; TG[1] = tz; const l = Math.hypot(z.x - to.x, z.z - to.z);
    if (z.T.arrampica && !z.terra) {
      if (dist > 2) return 1; z.coda = 0.5; const q = Math.hypot(to.px - z.x, to.pz - z.z); let su = 0, libera = !(Math.hypot(g.x - to.px, g.z - to.pz) < 0.9 && g.y - z.y < 2.2);
      for (const o of this.vivi) if (o !== z && o.torre === to) { if (o.stato !== 'scala') su++; else if (o.q < 1.7) libera = false; } if (su > 2) libera = false;
      if (q < 0.45 && libera && !z.att) { Object.assign(z, { stato: 'scala', t: 0, torre: to, q: Math.max(0, z.y - to.y), sx: z.x, sz: z.z, vy: 0, v0: 0 }); return -1; }
      TG[0] = to.px; TG[1] = to.pz; return libera || q > 1.6 ? 1 : 0;
    }
    if (l > z.largo + (z.T.capo ? 0.2 : 1)) return 1; z.coda = 0.5;
    if (z.T.capo) { TG[0] = to.x; TG[1] = to.z; if (!z.att && z.pausa <= 0) { z.att = { clip: sc(attacchi(z)), v: 0.7, fatto: false, torre: to }; z.attF = 0; this.ev_('attacca', z); } return 0; }
    if (z.sosta !== to) { z.sosta = to; z.giro = Math.atan2(z.x - to.x, z.z - to.z); z.tGiro = rf(1, 5); z.mx = z.x; z.mz = z.z; }
    z.tGiro -= dt; if (z.tGiro < 0) { z.tGiro = rf(3, 9); const a = z.giro + rf(-1.1, 1.1), X = to.x + Math.sin(a) * z.largo, Z = to.z + Math.cos(a) * z.largo; if (k >= 0 && this.NAV.dritto(k, z.x, z.z, X, Z) >= 0) { z.giro = a; z.mx = X; z.mz = Z; } }
    if (Math.hypot(z.mx - z.x, z.mz - z.z) > 0.6) { TG[0] = z.mx; TG[1] = z.mz; return 0.75; } TG[0] = g.x; TG[1] = g.z; return 0;
  }
  arrampica(z, dt, g, d) { // sulla scaletta: uno dietro l'altro; in cima un passo avanti sul piano
    const v = z.torre, T = v.T; if (z.terra || g.torre !== v) { this.perde(z); this.posa(z, dt, 0, g, d); return; }
    let va = z.att ? 0 : z.T.arrampica * (0.55 + 0.9 * Math.abs(Math.sin(z.q / T.passo / 2 * Math.PI))); if (d < 0.9 && g.y > z.y && g.y - z.y < 1.8 && z.q < T.alto) va = 0; if (z.q > T.alto - 0.3 && d < 0.75) va = 0;
    for (const o of this.vivi) if (o !== z && o.torre === v && (o.stato === 'scala' ? o.q > z.q && o.q - z.q < 1.5 : z.q > T.alto - 1.2 && Math.hypot(o.x - v.x - v.s, o.z - v.z - v.c) < 0.75)) { va = 0; break; }
    z.q += va * dt; const p = puntoScala(v, z.q, this.tmpP), e = Math.min(1, z.t / 0.3); z.x = z.sx + (p.x - z.sx) * e; z.z = z.sz + (p.z - z.sz) * e; z.y = p.y; z.r += this.angolo(v.r + Math.PI - z.r) * Math.min(1, dt * 9); z.v0 = z.va = z.vy = 0;
    if (z.q >= T.alto + AVANTI) { z.stato = 'insegue'; z.t = 0; } this.posa(z, dt, z.q > T.alto + 0.15 ? 0.8 : 0, g, d);
  }
  giuDa(z, g) { // chi gioca è sceso: dal piano si butta verso di lui, sopra il parapetto; la caduta fa male
    const v = z.torre, dx = g.x - v.x, dz = g.z - v.z, a = dx * v.c - dz * v.s, b = dx * v.s + dz * v.c, lato = Math.abs(a) > Math.abs(b), za = (z.x - v.x) * v.c - (z.z - v.z) * v.s, zb = (z.x - v.x) * v.s + (z.z - v.z) * v.c, A = lato ? Math.sign(a) * 2.15 : lim(za, -0.9, 0.9), B_ = lato ? lim(zb, -0.9, 0.9) : b < 0 ? -2.15 : 2.15, ex = v.x + A * v.c + B_ * v.s, ez = v.z - A * v.s + B_ * v.c;
    Object.assign(z, { stato: 'scavalca', t: 0, dur: z.tipo === 'corridore' ? 0.8 : 1.3, sx: z.x, sy: z.y, sz: z.z, ex, ey: v.y + v.T.alto - 0.1, ez, arco: 0.85, presa: 0.9, r: Math.atan2(ex - z.x, ez - z.z), torre: null, att: null });
  }
  meta(g) { // la cella del giocatore; se sta sopra un veicolo o un container, la cella libera più vicina lì accanto, a terra
    const N = this.NAV, B_ = this.M.blocco, u = g.su; if (g.torre && g.torre.nodo >= 0) return g.torre.nodo; if (u && !u.difesa && g.y - u.y0 > 1.2) for (let y = u.y0 + 0.1; y > -0.6; y -= 1.4) { const k = N.nodoVicino(g.x, y, g.z, 5); if (k >= 0 && !B_[k] && N.quota[k] < u.y0 + 0.6) return k; }
    return N.nodoVicino(g.x, g.y, g.z, 3);
  }
  subito(g) { const N = this.NAV, k = this.meta(g); if (k < 0) return; this.nodo = k; N.inizia(k, 420); while (!N.passo(1e6)) if (!N.attiva) break; }
  // ---------------------------------------------------------------- un passo di gioco
  passo(dt, g) {
    this.t += dt; this.fr++; this.rete(g, dt); const V_ = this.vivi, h = this.testaH; h.fill(-1); for (let i = 0; i < V_.length; i++) { const z = V_[i], c = (Math.floor(z.x) & 63) * 64 + (Math.floor(z.z) & 63); this.dopo[i] = h[c]; h[c] = i; z.i = i; }
    for (let i = V_.length - 1; i >= 0; i--) { const z = V_[i]; z.dt += dt; const d = Math.hypot(z.x - g.x, z.z - g.z); z.d = d; if (d > 46 && (this.fr + i) % 3 && z.stato === 'insegue' && !(this.lente < 1 && z.visto)) continue; const q = Math.min(0.12, z.dt); z.dt = 0; this.vive(z, q, g, d); if (z.vita <= 0 && !z.rag) this.muore(z); }
    for (const m of this.morti) if (m.rag && !m.rag.fermo) this.marionetta(m, dt); for (let i = this.morti.length - 1; i >= 0; i--) { const m = this.morti[i]; m.tm += dt; if (m.via > 0) { m.via -= dt; const g_ = dt * 0.35; for (let k = 1; k < 60; k += 3) m.P[k] -= g_; this.corpi.scrivi(m); if (m.via <= 0) { this.corpi.libera(m); this.morti.splice(i, 1); } } } if (this.morti.length > this.maxMorti) { const m = this.morti.find((q) => !q.via && q.tm > 4); if (m) m.via = 2.4; }
  }
  toglieMorto(i) { const m = this.morti[i]; if (m) { this.corpi.libera(m); this.morti.splice(i, 1); } }
  vive(z, dt, g, d) {
    z.t += dt; z.fresco = Math.max(0, z.fresco - dt * 0.4); z.noDir -= dt; z.scossa = Math.max(0, (z.scossa || 0) - dt); const F = this.F;
    if (z.fuoco > 0) { z.fuoco -= dt; z.vita -= z.fuocoD * dt; z.tf = (z.tf || 0) - dt; if (z.tf < 0) { z.tf = 0.09; this.ev_('fiamma', z); } if (z.vita <= 0) { z.bruciato = true; z.causa = 'fuoco'; } if (z.fuoco <= 0.01 && z.vita < z.vitaMax * 0.5) z.bruciato = true; }
    if (z.verso > 0) { z.verso -= dt; if (z.verso <= 0) { z.verso = rf(3.5, 11) * (z.T.capo ? 0.6 : 1); z.bocca = 1; this.ev_('verso', z, d); } } z.bocca = Math.max(0, z.bocca - dt * 0.9);
    let vx = 0, vz = 0, vai = 0, meta = null;
    if (z.stato === 'esce') { if (z.t >= z.durEsce) { z.stato = 'insegue'; z.t = 0; } z.r += this.angolo(Math.atan2(g.x - z.x, g.z - z.z) - z.r) * Math.min(1, dt * 2); this.posa(z, dt, 0, g, d); return; }
    if (z.stato === 'scavalca') { const q = Math.min(1, z.t / z.dur), s = q * q * (3 - 2 * q); z.x = z.sx + (z.ex - z.sx) * s; z.z = z.sz + (z.ez - z.sz) * s; z.y = z.sy + (z.ey - z.sy) * s + Math.sin(Math.PI * q) * z.arco; z.inclina = Math.sin(Math.PI * q) * 0.95; if (q >= 1) { z.stato = 'insegue'; z.t = 0; z.inclina = 0; } this.posa(z, dt, 1.1, g, d); return; }
    if (z.stordito > 0) { if (z.stato === 'scala') this.perde(z); z.stordito -= dt; if (!z.att) z.attW = Math.max(0, z.attW - dt * 6); this.piedi(z, dt, z.sVx || 0, z.sVz || 0); z.sVx = (z.sVx || 0) * Math.exp(-dt * 5); z.sVz = (z.sVz || 0) * Math.exp(-dt * 5); this.posa(z, dt, 0, g, d); return; }
    const esca = this.esca && Math.hypot(this.esca.x - z.x, this.esca.z - z.z) < this.esca.raggio && Math.abs(this.esca.y - z.y) < 4 ? this.esca : null, bx = esca ? esca.x : g.x, by = esca ? esca.y : g.y, bz = esca ? esca.z : g.z, dx = bx - z.x, dz = bz - z.z, dy = by - z.y, db = esca ? Math.hypot(dx, dz) : d, portata = (z.T.capo ? 1.75 : z.terra ? 0.95 : 1.12);
    if (z.att) { // colpo in corso
      const c = ATTI[z.att.clip]; z.attF += dt * z.att.v / c.durata; z.attW = Math.min(1, z.attW + dt * 7); if (!z.att.fatto && z.attF >= c.picco) { z.att.fatto = true; if (z.att.sputa) { if (g.vivo) this.ev_('sputa', z); } else if (z.att.torre) this.ev_('scuote', z, z.att.torre); else if (z.att.su) this.ev_('colpisceDifesa', z, z.att.su); else if (g.vivo && !esca && db < portata + 0.55 && Math.abs(dy) < (z.T.capo ? 2.4 : 1.75)) this.ev_('morde', z); else this.ev_('manca', z); } if (z.attF >= 0.96) { z.att = null; z.pausa = z.T.capo ? rf(0.2, 0.5) : rf(0.02, 0.26); } if (!(z.att && z.att.su)) z.r += this.angolo(Math.atan2(dx, dz) - z.r) * Math.min(1, dt * 5); vai = z.terra ? 0 : 0.35;
    } else { z.attW = Math.max(0, z.attW - dt * 5); z.pausa = Math.max(0, (z.pausa || 0) - dt); if (db < portata && Math.abs(dy) < (z.T.capo ? 2.2 : 1.6) && z.pausa <= 0 && g.vivo) { z.att = { clip: sc(attacchi(z)), v: rf(1.05, 1.35) * (z.T.capo ? 0.68 : z.tipo === 'corridore' ? 1.15 : 1), fatto: false }; z.attF = 0; this.ev_('attacca', z); } vai = 1; }
    if (z.T.sputa && !esca) { z.sputo -= dt; if (z.sputo <= 0 && d < 21 && d > 4 && !z.att) { if (F.libera(z.x, z.y + 1.5, z.z, g.x, g.y + 1.3, g.z)) { z.sputo = rf(3.2, 5.5); z.att = { clip: 'sputo', v: 1.1, fatto: false, sputa: true }; z.attF = 0; } else z.sputo = 0.7; } }
    if (z.T.capo) { z.carica = (z.carica || 6) - dt; if (z.carica < 0 && d > 6 && d < 24 && z.vista) { z.carica = rf(8, 13); z.corsa = 2.6; this.ev_('carica', z); } z.corsa = Math.max(0, (z.corsa || 0) - dt); }
    if (z.stato === 'scala') { this.arrampica(z, dt, g, d); return; }
    if (z.torre && g.torre !== z.torre) { if (z.y > z.torre.y + z.torre.T.alto - 0.6) { this.giuDa(z, g); return; } z.torre = null; }
    // direzione
    const N = this.NAV, k = N.nodoIn(z.x, z.y, z.z), D = N.dist; if (k >= 0 && !this.M.blocco[k]) z.nodo = k; else if (z.nodo === undefined) z.nodo = N.nodoVicino(z.x, z.y, z.z, 3); const kk = z.nodo, dist = kk >= 0 ? D[kk] : INF; z.dist = dist; const sotto = Math.abs(dy) < 1.4 && dist <= Math.abs(dx) + Math.abs(dz) + 3; z.tVista = (z.tVista || 0) - dt; if (!sotto) z.vista = false; else if (g.su || esca) z.vista = true; else if (z.tVista <= 0) { z.tVista = 0.2; z.vista = k >= 0 && N.dritto(k, z.x, z.z, bx, bz) >= 0; } // va dritto solo se la strada dritta esiste: niente spinte contro muri, mobili e ringhiere
    const diretto = (z.vista && z.noDir <= 0 && db < 26) || dist === INF || esca; let tx = bx, tz = bz;
    if (!diretto && dist > 0) { const n1 = N.prossimo(kk); if (n1 >= 0) { const c1 = n1 % N2, cx = c1 % S + 0.5, cz = Math.floor(c1 / S) + 0.5, c0 = kk % N2, ox = c0 % S + 0.5, oz = Math.floor(c0 / S) + 0.5; let salta = false; for (let i = 0; i < 4; i++) if (N.vic[kk * 4 + i] & 16 && N.vicino(kk, i) === n1) salta = true;
        if (salta) { const mx = (cx + ox) / 2, mz = (cz + oz) / 2; if (Math.hypot(mx - z.x, mz - z.z) < 0.78) { this.oltre(z, cx + (cx - ox) * 0.15, N.quota[n1], cz + (cz - oz) * 0.15, Math.atan2(cx - ox, cz - oz)); return; } tx = ox; tz = oz; }
        else { const n2 = N.prossimo(n1); if (n2 >= 0) { const c2 = n2 % N2; tx = (cx + c2 % S + 0.5) / 2; tz = (cz + Math.floor(c2 / S) + 0.5) / 2; } else { tx = cx; tz = cz; } if (z.noDir > 0) { tx = cx; tz = cz; } } } }
    const to = g.torre; let calma = 1; if (to && !esca && z.y < to.y + to.T.alto - 0.6) { calma = this.attorno(z, dt, g, to, kk, dist, tx, tz); if (calma < 0) { this.posa(z, dt, 0, g, d); return; } tx = TG[0]; tz = TG[1]; }
    let ex = tx - z.x, ez = tz - z.z; const l = Math.hypot(ex, ez) || 1; ex /= l; ez /= l; const ang = Math.atan2(ex, ez), da = this.angolo(ang - z.r), gira = z.terra ? 2.8 : z.tipo === 'corridore' ? 7 : 4.2; if (!z.att || z.att.su) z.r += lim(da, -gira * dt, gira * dt); const fr = Math.max(0.15, Math.cos(da)), ral = z.lento > 0 ? 0.42 : 1; z.lento = Math.max(0, (z.lento || 0) - dt);
    let v = z.vel * vai * calma * fr * ral * (z.corsa > 0 ? 2.7 : 1) * (g.vivo ? 1 : 0.4) * ritmo(z, dt); if (diretto && db < portata * 0.72) v = 0; z.v0 += (v - z.v0) * Math.min(1, dt * (z.terra ? 13 : 6)); vx = Math.sin(z.r) * z.v0; vz = Math.cos(z.r) * z.v0;
    // distanza dagli altri
    const h = this.testaH, cx = Math.floor(z.x), cz = Math.floor(z.z); let px = 0, pz = 0; z.coda = Math.max(0, (z.coda || 0) - dt); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let o = h[((cx + i) & 63) * 64 + ((cz + j) & 63)]; o >= 0; o = this.dopo[o]) { const a = this.vivi[o]; if (!a || a === z || Math.abs(a.y - z.y) > 1.2) continue; const qx = z.x - a.x, qz = z.z - a.z, m = z.raggio + a.raggio + 0.06, q = qx * qx + qz * qz; if (q < m * m) { const l2 = Math.sqrt(q) || 0.01, s = (m - l2) / l2 * (a.T.capo ? 1 : 0.5); px += qx * s; pz += qz * s; if (a.d < z.d && (a.coda > 0 || a.att || (a.d < 2 && a.dist < 4))) z.coda = 0.5; } } // coda: davanti c'è chi ha già raggiunto il giocatore, o chi aspetta dietro di lui
    vx += lim(px * 7, -1.6, 1.6); vz += lim(pz * 7, -1.6, 1.6); if (g.vivo && d < z.raggio + 0.36 && Math.abs(g.y - z.y) < 1.6) { const s = (z.raggio + 0.36 - d) / (d || 1) * 9; vx -= (g.x - z.x) * s; vz -= (g.z - z.z) * s; }
    const x0 = z.x, z0 = z.z; this.piedi(z, dt, vx, vz); z.va = (z.va || 0) + (lim(((z.x - x0) * Math.sin(z.r) + (z.z - z0) * Math.cos(z.r)) / Math.max(dt, 1e-4), 0, z.v0) - (z.va || 0)) * Math.min(1, dt * 8); // le gambe seguono lo spostamento vero: chi è bloccato non cammina sul posto
    if (this.sale(z, g, d, esca)) return;
    // ostacolo costruito dal giocatore: si abbatte
    const u = F.urto.n && F.urto.u; if (u && u.difesa && !z.att && z.pausa <= 0) { z.att = { clip: sc(attacchi(z)), v: rf(1.05, 1.35) * (z.T.capo ? 0.68 : 1), fatto: false, su: u.difesa }; z.attF = 0; z.r = Math.atan2(u.x - z.x, u.z - z.z); this.ev_('attacca', z); }
    z.tFermo -= dt; if (z.tFermo < 0) { const m = Math.hypot(z.x - z.ux, z.z - z.uz); z.ux = z.x; z.uz = z.z; z.tFermo = 0.8; if (m < 0.18 && !z.att && db > portata + 0.3 && !(z.coda > 0)) { z.fermo++; if (z.fermo === 1) z.noDir = 2.5; else if (z.fermo > 3) z.passa = 1.2; else if (u && !u.difesa && u.y1 < z.y + 1.25) { const n1 = N.prossimo(kk), c1 = n1 % N2, X = c1 % S + 0.5, Z = Math.floor(c1 / S) + 0.5; if (n1 >= 0 && Math.hypot(X - z.x, Z - z.z) < 2.2) this.oltre(z, X, N.quota[n1], Z, Math.atan2(X - z.x, Z - z.z)); } } else z.fermo = 0; } z.passa = Math.max(0, (z.passa || 0) - dt);
    this.posa(z, dt, z.va, g, d);
  }
  oltre(z, x, y, z1, r) { // scavalca un davanzale, un guardrail o un oggetto basso: le mani si appoggiano in cima
    let cima = 0; for (let q = 0.2; q < 0.9; q += 0.15) cima = Math.max(cima, this.F.appoggio(z.x + (x - z.x) * q, z.z + (z1 - z.z) * q, z.y + 1.3, 0.1).y - z.y); Object.assign(z, { stato: 'scavalca', t: 0, dur: z.terra ? 1.5 : z.tipo === 'corridore' ? 0.62 : 1.15, sx: z.x, sy: z.y, sz: z.z, ex: x, ey: y, ez: z1, arco: z.terra ? lim(cima + 0.03, 0.15, 1) : lim(cima - 0.18, 0.3, 0.9), presa: Math.max(0.4, cima + 0.06), r });
  }
  sale(z, g, d, esca) { // il giocatore sta sopra un veicolo o un container: chi è accanto ci sale
    const u = g.su; if (!u || u.difesa || esca || z.terra || z.att || d > 9 || !g.vivo) return false; const h = u.y1 - z.y; if (h < 0.8 || h > 3.9) return false; const dx = z.x - u.x, dz = z.z - u.z, a = dx * u.c - dz * u.s, b = dx * u.s + dz * u.c, m = z.raggio + 0.1, A = lim(a, -Math.max(0, u.hx - m), Math.max(0, u.hx - m)), B_ = lim(b, -Math.max(0, u.hz - m), Math.max(0, u.hz - m)); if (Math.hypot(a - A, b - B_) > m + z.raggio + 0.4) return false;
    if (this.vivi.reduce((n, q) => n + (q.stato === 'scavalca' && q.d < 9 ? 1 : 0), 0) > 2) return false; const ex = u.x + A * u.c + B_ * u.s, ez = u.z - A * u.s + B_ * u.c; Object.assign(z, { stato: 'scavalca', t: 0, dur: 0.75 + h * 0.42, sx: z.x, sy: z.y, sz: z.z, ex, ey: u.y1, ez, arco: 0.35, presa: h + 0.08, r: Math.atan2(ex - z.x, ez - z.z) }); return true;
  }
  piedi(z, dt, vx, vz) { // sposta il corpo, lo tiene fuori dai muri e sul pavimento
    const F = this.F, p = this.tmpP; F.urto.n = 0; p.x = z.x + vx * dt; p.z = z.z + vz * dt; if (!(z.passa > 0)) { const b = z.terra ? 0.48 : 0.72; F.raccogli(p.x, p.z, z.raggio - 0.04, z.y + b, z.y + (z.terra ? 0.8 : 1.45)); F.spingi(p, z.raggio - 0.04); } F.entro(p); const a = F.appoggio(p.x, p.z, z.y + 0.78).y; if (a < z.y - 1.6 && !(z.passa > 0) && Math.abs(vx) + Math.abs(vz) < 1.2) { /* bordo: cade solo chi è spinto o insegue */ } z.x = p.x; z.z = p.z;
    if (z.y - a > 0.5) { z.vy -= 16 * dt; z.y = Math.max(a, z.y + z.vy * dt); if (z.y === a) { if (z.vy < -9) { z.vita -= (-z.vy - 8) * 9; z.stordito = 0.7; } z.vy = 0; } } else { z.vy = 0; z.y += (a - z.y) * Math.min(1, dt * 14); }
  }
  angolo(a) { return a - TAU * Math.round(a / TAU); }
  // ---------------------------------------------------------------- posa
  cambia(z, n) { const C = this.corpi.clip; if (z.clip === n) return; z.clipP = z.clip; z.faseP = z.fase; z.fase += (C[n].sx || 0) - (C[z.clip].sx || 0) + 1; z.clip = n; z.misto = 1; } // il piede che regge resta lo stesso
  posa(z, dt, v, g, d) {
    const C = this.corpi, gs = C.gs, m = z.m; if (z.terra) { if (z.clip !== 'striscia1') { m.cade = z.saltata === false; if (m.cade) { ricorda(z); z.quieto = 0; } } this.cambia(z, 'striscia1'); } else if (z.T.capo) this.cambia(z, z.corsa > 0 ? 'scatta1' : z.clip0); const c = C.clip[z.clip], fermo = v < 0.12 && !z.terra, R = v / (c.vel * z.v.k * z.scala); m.passo = z.terra ? 1 : lim(Math.sqrt(R), 0.75, 1.32); // la velocità in più va metà nel ritmo e metà nella lunghezza del passo
    z.fase += dt * (z.terra ? Math.max(Math.min(R, 8), inAria(z.fase) ? 1 : 0) : lim(R / m.passo, fermo ? 0 : 0.4, 2.6)) / c.durata; if (z.fase > 1e4) z.fase -= 1e4; z.quieto = lim((z.quieto || 0) + (fermo ? dt * 4 : -dt * 4), 0, 1);
    z.visto = this.inVista(z, d); if (!z.visto && !(d < 27) && z.riga >= 0 && (this.fr + z.i) % 20) { z.saltata = true; m.vive = false; return; } (z.Pp ||= new Float32Array(60)).set(z.P); z.dtP = z.saltata === false ? dt : 0; z.saltata = false;
    C.leggi(c, z.fase, gs, C.pg); let bs = z.v.base[c.nome], br = usa(c); m.peso = 1; if (z.misto > 0) { const cala = z.terra; z.misto = Math.max(0, z.misto - dt * (cala ? 1.75 : 3)); const e = C.clip[z.clipP], w = cala ? 1 - (1 - z.misto) * (1 - z.misto) : z.misto * z.misto * (3 - 2 * z.misto); // chi perde una gamba crolla in avanti, sempre più in fretta
      const vera = cala && m.cade; if (vera) { TM.set(m.ult.g); PG.set(m.ult.p); } else C.leggi(e, z.faseP, TM, PG); if (cala) m.peso = 1 - w; C.mescola(gs, TM, w); for (let i = 0; i < 3; i++) C.pg[i] += (PG[i] - C.pg[i]) * w; bs += ((vera ? 0 : z.v.base[z.clipP]) - bs) * w; br += (usa(e) - br) * w; }
    if (z.quieto > 0) { const e = C.clip[z.riposa], w = z.quieto * z.quieto * (3 - 2 * z.quieto); z.fq = (z.fq || z.seme) + dt / e.durata; C.leggi(e, z.fq, TM, PG); C.mescola(gs, TM, w); for (let i = 0; i < 3; i++) C.pg[i] += (PG[i] - C.pg[i]) * w; bs += (z.v.base[z.riposa] - bs) * w; br += (usa(e) - br) * w; }
    const giu = atteggia(z, C, gs, C.pg, c, bs, br, G2, P2, dt, v, g, d, this.F) * z.scala, s2 = Math.sin(z.r / 2), c2 = Math.cos(z.r / 2), G = z.G, P = z.P, k = z.scala; QY[0] = 0; QY[1] = s2; QY[2] = 0; QY[3] = c2;
    for (let i = 0; i < 20; i++) { mq(G, i * 4, QY, 0, G2, i * 4); gv(V, 0, QY, 0, P2[i * 3], P2[i * 3 + 1], P2[i * 3 + 2]); P[i * 3] = z.x + V[0] * k; P[i * 3 + 1] = z.y + V[1] * k + giu; P[i * 3 + 2] = z.z + V[2] * k; } C.scrivi(z);
  }
  // ---------------------------------------------------------------- colpi
  colpo(ox, oy, oz, dx, dy, dz, max, escluso) { // primo zombie sul raggio
    let mt = max, m = null; for (const z of this.vivi) { if (z.stato === 'esce' && z.t < 0.4) continue; const b = z.terra ? 0.45 * z.scala : 0, ax = z.x - Math.sin(z.r) * b - ox, ay = z.y + (z.terra ? 0.25 : 0.9) * z.scala - oy, az = z.z - Math.cos(z.r) * b - oz, t = ax * dx + ay * dy + az * dz; if (t < -1.5 || t > mt + 1.5) continue; const q = ax * ax + ay * ay + az * az - t * t; if (q > 1.7 * z.scala * z.scala || (escluso && escluso.has(z))) continue; const P = z.P, k = z.scala * (z.iv === 5 ? 1.22 : z.iv === 7 ? 1.25 : 1);
      if (!(z.persi & 16)) { gv(V, 0, z.G, 16, 0, 0.075, 0.035); const r = 0.128 * z.scala, hx = P[12] + V[0] * z.scala - ox, hy = P[13] + V[1] * z.scala - oy, hz = P[14] + V[2] * z.scala - oz, th = hx * dx + hy * dy + hz * dz, qh = hx * hx + hy * hy + hz * hz - th * th; if (th > 0 && qh < r * r) { const w = th - Math.sqrt(r * r - qh); if (w < mt) { mt = w; m = { z, t: w, zona: 'testa', osso: 4 }; } } }
      for (const [a, b, r, zona, osso] of ZONE) { if (z.persi && z.persi & (1 << osso)) continue; const w = capsula(ox, oy, oz, dx, dy, dz, P, a * 3, b * 3, r * k); if (w >= 0 && w < mt) { mt = w; m = { z, t: w, zona, osso }; } } } return m;
  }
  vicini(x, y, z, r) { return this.vivi.filter((q) => { const dx = q.x - x, dz = q.z - z, dy = Math.max(0, Math.abs(q.y + 0.9 - y) - 0.9); return dx * dx + dz * dz + dy * dy < r * r; }); }
  // o: { zona, osso, dx, dy, dz, spinta, taglia, tipo }. Restituisce il danno fatto davvero
  danno(z, q, o = {}) {
    if (z.vita <= 0 || z.stato === 'morto') return 0; const { zona = 'busto', osso = 2, dx = 0, dy = 0, dz = 1, spinta = 1, tipo = 'colpo', testa = 2.6 } = o; let k = zona === 'testa' ? testa : zona === 'braccio' ? 0.55 : zona === 'gamba' ? 0.7 : 1;
    if (z.T.corazza && tipo !== 'fuoco' && tipo !== 'scossa') { if (zona === 'testa' && z.elmo > 0) { z.elmo -= q; this.ev_('elmo', z, z.elmo <= 0); k = 0.35; } else if (zona === 'busto') k = tipo === 'scoppio' ? 0.7 : 0.38 + (o.perfora || 0) * 0.5; } if (z.T.capo && zona === 'testa') k = Math.min(k, 1.9); const f = q * k; z.vita -= f; z.ferite = Math.min(1, z.ferite + f / z.vitaMax * 0.5 + 0.03); z.fresco = Math.min(1, z.fresco + 0.5); z.verso = Math.min(z.verso, 0.6);
    if (tipo === 'scossa') z.scossa = 0.5; if (tipo !== 'fuoco') sussulta(z, zona, osso, dx, dy, dz, Math.min(1, f / z.vitaMax * 1.3 + 0.12)); if (!z.T.capo && f > z.vitaMax * 0.3 && tipo !== 'fuoco') { z.stordito = Math.max(z.stordito || 0, 0.28); z.sVx = dx * spinta * 1.6; z.sVz = dz * spinta * 1.6; z.att = null; }
    // arti che si staccano
    if (tipo !== 'fuoco' && !z.T.capo) { const u = zona === 'gamba' ? 14 : zona === 'braccio' ? 7 : 0; if (u) { z.arti[osso] = (z.arti[osso] || 0) + f; const lim_ = z.vitaMax * (osso === 14 || osso === 17 ? 0.5 : osso === 7 || osso === 11 ? 0.4 : 0.3); if (z.arti[osso] > lim_ || (z.vita <= 0 && ca() < 0.35 && q > 30)) this.stacca(z, osso, dx, dy, dz); } if (zona === 'testa' && z.vita <= 0 && z.elmo <= 0 && (q > 34 || ca() < 0.4 || o.taglia)) { this.stacca(z, 4, dx, dy, dz); } if (o.taglia && z.vita <= 0 && ca() < 0.5) this.stacca(z, sc([8, 12, 7, 11]), dx, dy, dz); }
    if (z.vita <= 0) { z.causa = tipo; z.zonaM = zona; z.spinta = [dx * spinta, dy * spinta, dz * spinta, osso]; } return f;
  }
  stacca(z, osso, dx = 0, dy = 0, dz = 0) { // toglie un osso e tutti quelli che ne dipendono
    if (z.persi & (1 << osso)) return; const p = osso === 4 ? 3 : osso; for (let i = osso; i < 20; i++) { let a = i; while (a > osso) a = PADRE[a]; if (a === osso) { z.persi |= 1 << i; z.monco[i] = p; } } this.ev_('stacca', z, osso, dx, dy, dz); if (osso >= 14 && !z.terra) { z.terra = true; z.vel = Math.min(z.vel, 1.1) * 0.85; z.raggio = 0.27; }
  }
  esplosione(x, y, z, r, q, o = {}) { // ferisce e lancia gli zombie vicini, se nessun muro li protegge
    let n = 0; for (const a of this.vicini(x, y, z, r)) { const dx = a.x - x, dy = a.y + 0.9 - y, dz = a.z - z, d = Math.hypot(dx, dy, dz) || 0.1; if (d > 1.6 && !this.F.libera(x, y + 0.25, z, a.x, a.y + 1, a.z, 1.4)) continue; const k = 1 - Math.pow(d / r, 1.4) * 0.8, p = this.danno(a, q * k, { zona: 'busto', dx: dx / d, dy: 0.5, dz: dz / d, spinta: 5.5 * k * (o.spinta || 1), tipo: 'scoppio' }); if (a.vita <= 0 && !a.T.capo) { for (const b of [8, 12, 15, 18, 4, 7, 11]) if (ca() < k * 0.42) this.stacca(a, b, dx / d, 0.6, dz / d); } else if (k > 0.35 && !a.T.capo) { a.stordito = 0.9; a.sVx = dx / d * 4 * k; a.sVz = dz / d * 4 * k; } if (p) n++; } for (const m of this.morti) if (m.rag && m.tm > 0.5 && Math.hypot(m.x - x, m.y - y, m.z - z) < r * 0.8 && !m.T.capo) risveglia(m, x, y, z, 5 * (o.spinta || 1)); return n;
  }
  incendia(z, sec, ps) { if (z.vita <= 0) return; z.fuocoD = Math.max(z.fuoco > 0 ? z.fuocoD : 0, ps); z.fuoco = Math.max(z.fuoco, sec); }
  // ---------------------------------------------------------------- morte
  muore(z) { // il corpo passa ai sedici punti di caduta.js con la velocità che aveva, più la spinta del colpo
    const i = this.vivi.indexOf(z); if (i >= 0) this.vivi.splice(i, 1); z.stato = 'morto'; z.tm = 0; z.via = 0; z.att = null; const sp = z.spinta || [0, 0, 0, 2], P = z.P, Pp = z.Pp, dp = z.dtP || 0, vx = Math.sin(z.r) * z.v0, vz = Math.cos(z.r) * z.v0, forte = z.T.capo ? 0.25 : 1, scoppio = z.causa === 'scoppio';
    cade(z, (a, osso, alto) => { const b = osso * 3, m = dp > 0.004 && dp < 0.08, k = osso === sp[3] || (sp[3] === 2 && (osso === 3 || osso === 7 || osso === 11)) ? 1.5 : 0.35, s = (k + alto * 0.5) * forte; return [(m ? lim((P[b] - Pp[b]) / dp, -4.5, 4.5) : vx) + sp[0] * s + rf(-0.2, 0.2), (m ? lim((P[b + 1] - Pp[b + 1]) / dp, -2, 1.2) : 0) + (scoppio ? sp[1] * 1.7 : sp[1] * 0.5 + rf(-0.2, 0.2)) * forte, (m ? lim((P[b + 2] - Pp[b + 2]) / dp, -4.5, 4.5) : vz) + sp[2] * s + rf(-0.2, 0.2)]; }, ca); this.morti.push(z); this.ev_('morto', z);
  }
  marionetta(z, dt) { avanza(z, dt, this.F, this.evC ||= (n, q) => this.ev_(n, q)); this.corpi.scrivi(z); }
  // ---------------------------------------------------------------- disegno
  sguardo(cam) { this.lente = vicinanza(cam); const e = cam.matrixWorld.elements, h = Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.hypot(1, cam.aspect)) + 0.06; this.o = { x: e[12], y: e[13], z: e[14], dx: -e[8], dy: -e[9], dz: -e[10], c: Math.cos(h), s: Math.sin(h) }; }
  inVista(z, d) { const o = this.o; if (!o) return true; if (d < 3) return true; const x = z.x - o.x, y = z.y + (z.terra ? 0.3 : 0.9) - o.y, w = z.z - o.z, a = x * o.dx + y * o.dy + w * o.dz, q = x * x + y * y + w * w, b = Math.sqrt(Math.max(0, q - a * a)); return b * o.c - a * o.s < 1.5 * z.scala; }
  disegna(cam, fuoco) { // fuoco: con l'ottica del fucile, il punto attorno a cui servono le ombre
    this.sguardo(cam); const C = this.corpi, vi = this.lente; C.inizia(); let nv = 0; for (const l of [this.vivi, this.morti]) for (const z of l) { const d = Math.hypot(z.x - this.o.x, z.y - this.o.y, z.z - this.o.z), dv = d * vi, v = dv < 260 && this.inVista(z, d), k = this.k || 1, om = fuoco ? Math.hypot(z.x - fuoco.x, z.y - fuoco.y, z.z - fuoco.z) * 0.68 : d; if (v) nv++; C.metti(z, v ? (dv < 10 * k ? 0 : dv < 30 * k ? 1 : 2) : -1, om < 27 ? (om < 9 ? 0 : 1) : -1); } C.finisci(); this.nVista = nv;
  }
}
function capsula(ox, oy, oz, dx, dy, dz, P, a, b, r) { // raggio contro capsula: distanza o −1
  const bx = P[b] - P[a], by = P[b + 1] - P[a + 1], bz = P[b + 2] - P[a + 2], x = ox - P[a], y = oy - P[a + 1], z = oz - P[a + 2], bb = bx * bx + by * by + bz * bz, bd = bx * dx + by * dy + bz * dz, bo = bx * x + by * y + bz * z, od = x * dx + y * dy + z * dz, oo = x * x + y * y + z * z, A = bb - bd * bd; let Bb = bb * od - bo * bd, Cc = bb * oo - bo * bo - r * r * bb, h = Bb * Bb - A * Cc; if (h >= 0 && A > 1e-7) { const t = (-Bb - Math.sqrt(h)) / A, q = bo + t * bd; if (q > 0 && q < bb) return t; const s = q <= 0 ? 0 : 1, X = x - bx * s, Y = y - by * s, Z = z - bz * s; Bb = dx * X + dy * Y + dz * Z; Cc = X * X + Y * Y + Z * Z - r * r; h = Bb * Bb - Cc; if (h > 0) return -Bb - Math.sqrt(h); } return -1;
}
