// Gli zombie: tipi, inseguimento, attacchi, colpi subiti, corpi che cadono.
import { S, H, N2, LIV } from './mappa.js';
import { mq, gv, PADRE } from './corpi.js';
const INF = 65535, TAU = Math.PI * 2, ca = Math.random, rf = (a, b) => a + ca() * (b - a), sc = (l) => l[Math.floor(ca() * l.length)], lim = (x, a, b) => (x < a ? a : x > b ? b : x);
const LENTI = ['cammina1', 'cammina2', 'cammina3', 'cammina4', 'trascina1', 'trascina2', 'zoppica1', 'zoppica2'];
export const TIPI = {
  vagante: { nome: 'Vagante', vita: 100, vel: [0.75, 1.35], danno: 12, corpi: [0, 0, 1, 1, 2, 3, 3, 4], moti: LENTI, premio: 10, scala: [0.95, 1.05] },
  corridore: { nome: 'Corridore', vita: 75, vel: [3.0, 4.0], danno: 9, corpi: [0, 1, 3], moti: ['scatta1', 'scatta2', 'scattaCurvo'], premio: 16, scala: [0.94, 1.02], ferite: 0.55 },
  strisciante: { nome: 'Strisciante', vita: 60, vel: [1.0, 1.5], danno: 8, corpi: [0, 1, 3, 4], moti: ['striscia1'], premio: 10, scala: [0.95, 1.04], terra: true, ferite: 0.75 },
  gonfio: { nome: 'Gonfio', vita: 230, vel: [0.7, 0.95], danno: 20, corpi: [5], moti: ['pesante1', 'pesante2', 'trascina2'], premio: 22, scala: [1.04, 1.12], raggio: 0.4 },
  corazzato: { nome: 'Corazzato', vita: 260, vel: [1.1, 1.6], danno: 18, corpi: [6], moti: ['pesante1', 'cammina3', 'trascina1'], premio: 26, scala: [1.02, 1.08], corazza: true },
  sputatore: { nome: 'Sputatore', vita: 130, vel: [1.0, 1.4], danno: 14, corpi: [4, 2], moti: ['trascina1', 'zoppica1', 'vecchio1'], premio: 24, scala: [1, 1.06], tinta: [0.55, 0.62, 0.32], sputa: true },
  colosso: { nome: 'Colosso', vita: 2600, vel: [1.5, 1.9], danno: 42, corpi: [7], moti: ['pesante1', 'pesante2'], premio: 220, scala: [1.34, 1.38], raggio: 0.52, capo: true, ferite: 0.5 },
};
const STOFFE = [[0.62, 0.6, 0.56], [0.36, 0.4, 0.5], [0.5, 0.3, 0.27], [0.32, 0.38, 0.3], [0.7, 0.62, 0.48], [0.28, 0.28, 0.3], [0.55, 0.52, 0.6], [0.8, 0.78, 0.74]];
const ATTACCHI = ['colpisce1', 'colpisce2', 'colpisce3', 'fende1', 'fende2'];
// zone colpibili: estremi (ossa), raggio, zona, osso che si stacca
const ZONE = [[1, 3, 0.17, 'busto', 2], [0, 1, 0.155, 'busto', 0], [7, 11, 0.1, 'busto', 2], [3, 4, 0.075, 'busto', 3], [7, 8, 0.066, 'braccio', 7], [8, 9, 0.056, 'braccio', 8], [11, 12, 0.066, 'braccio', 11], [12, 13, 0.056, 'braccio', 12], [14, 15, 0.098, 'gamba', 14], [15, 16, 0.075, 'gamba', 15], [17, 18, 0.098, 'gamba', 17], [18, 19, 0.075, 'gamba', 18]];
// marionetta: punti (osso di partenza), raggi, aste
const PUNTI = [0, 3, 4, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19], RAGP = [0.12, 0.1, 0.1, 0.1, 0.055, 0.045, 0.1, 0.055, 0.045, 0.1, 0.065, 0.05, 0.1, 0.065, 0.05];
const ASTE = [[0, 1], [1, 3], [1, 6], [3, 6], [0, 9], [0, 12], [9, 12], [3, 9], [6, 12], [3, 12], [6, 9], [1, 9], [1, 12], [0, 3], [0, 6], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [9, 10], [10, 11], [12, 13], [13, 14]];
const LIMITI = [[2, 3, 0.85, 1.5], [2, 6, 0.85, 1.5], [3, 5, 0.5, 9], [6, 8, 0.5, 9], [9, 11, 0.55, 9], [12, 14, 0.55, 9], [2, 0, 0.72, 9], [4, 0, 0.5, 9], [7, 0, 0.5, 9], [10, 1, 0.62, 9], [13, 1, 0.62, 9]];
const OSSI = [[7, 3, 4, 8], [8, 4, 5, 9], [11, 6, 7, 12], [12, 7, 8, 13], [14, 9, 10, 15], [15, 10, 11, 16], [17, 12, 13, 18], [18, 13, 14, 19]]; // osso, punto, punto dopo, osso dopo
const Q = new Float32Array(4), V = new Float32Array(3), QY = new Float32Array(4), G2 = new Float32Array(80), P2 = new Float32Array(60), TM = new Float32Array(80), PG = new Float32Array(3), QA = new Float32Array(4);
const daA = (o, ax, ay, az, bx, by, bz) => { // rotazione minima da a verso b
  let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, w = 1 + ax * bx + ay * by + az * bz; if (w < 1e-4) { x = 0; y = -az; z = ay; w = 0; if (Math.abs(ax) > 0.9) { x = -ay; y = ax; z = 0; } } const l = 1 / Math.hypot(x, y, z, w); o[0] = x * l; o[1] = y * l; o[2] = z * l; o[3] = w * l; };
const asse = (o, x, y, z, a) => { const s = Math.sin(a / 2); o[0] = x * s; o[1] = y * s; o[2] = z * s; o[3] = Math.cos(a / 2); };
const base = (o, i, x, u) => { // orientamento dal lato (x) e dall'alto (u)
  let l = 1 / (Math.hypot(...u) || 1); const ux = u[0] * l, uy = u[1] * l, uz = u[2] * l, k = x[0] * ux + x[1] * uy + x[2] * uz; let a = x[0] - ux * k, b = x[1] - uy * k, c = x[2] - uz * k; l = 1 / (Math.hypot(a, b, c) || 1); a *= l; b *= l; c *= l; const p = b * uz - c * uy, q = c * ux - a * uz, r = a * uy - b * ux, t = a + uy + r; let X, Y, Z, W;
  if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); W = 0.25 / s; X = (uz - q) * s; Y = (p - c) * s; Z = (b - ux) * s; } else if (a > uy && a > r) { const s = 2 * Math.sqrt(1 + a - uy - r); W = (uz - q) / s; X = 0.25 * s; Y = (ux + b) / s; Z = (p + c) / s; } else if (uy > r) { const s = 2 * Math.sqrt(1 + uy - a - r); W = (p - c) / s; X = (ux + b) / s; Y = 0.25 * s; Z = (q + uz) / s; } else { const s = 2 * Math.sqrt(1 + r - a - uy); W = (b - ux) / s; X = (p + c) / s; Y = (q + uz) / s; Z = 0.25 * s; } o[i] = X; o[i + 1] = Y; o[i + 2] = Z; o[i + 3] = W; };

export class Orda {
  constructor({ M, F, NAV, corpi, max = 90 }) {
    Object.assign(this, { M, F, NAV, corpi, max }); this.vivi = []; this.morti = []; this.t = 0; this.fr = 0; this.nodo = -1; this.tRete = 0; this.ev = {}; this.maxMorti = 46; this.sfera = { t: 0 };
    this.derivati(); this.testaH = new Int32Array(4096); this.dopo = new Int32Array(512); this.tmpP = { x: 0, z: 0 }; this.luceMorti = 1;
  }
  ev_(n, ...a) { const f = this.ev[n]; if (f) return f(...a); }
  derivati() { // corse più ampie ricavate da quelle lente, e momento del colpo in ogni attacco
    const C = this.corpi, amplia = (da, a, k, giu = 0) => {
      const c = C.clip[da]; if (C.clip[a]) return; const n = new Int16Array(C.moto.length + c.n * 79); n.set(C.moto); const o = C.moto.length; for (let f = 0; f < c.n; f++) { const s = c.inizio + f * 79; for (let i = 0; i < 79; i++) n[o + f * 79 + i] = C.moto[s + i]; for (let b = 13; b < 19; b++) { const p = s + b * 4; let x = C.moto[p] / 32767, y = C.moto[p + 1] / 32767, z = C.moto[p + 2] / 32767, w = C.moto[p + 3] / 32767; if (w < 0) { x = -x; y = -y; z = -z; w = -w; } const l = Math.hypot(x, y, z), an = Math.atan2(l, w) * (b % 3 === 0 ? 1 + (k - 1) * 0.4 : k), r = l > 1e-5 ? Math.sin(an) / l : 0; n[o + f * 79 + b * 4] = x * r * 32767; n[o + f * 79 + b * 4 + 1] = y * r * 32767; n[o + f * 79 + b * 4 + 2] = z * r * 32767; n[o + f * 79 + b * 4 + 3] = Math.cos(an) * 32767; } n[o + f * 79 + 77] -= giu; }
      C.moto = n; C.clip[a] = { ...c, nome: a, inizio: o, vel: c.vel * (1 + (k - 1) * 0.92) };
    };
    amplia('corre1', 'scatta1', 1.55); amplia('corre2', 'scatta2', 1.45); amplia('correCurvo1', 'scattaCurvo', 1.5); C.appoggi();
    const v = C.corpi[0]; for (const n of ATTACCHI) { const c = C.clip[n]; let m = -9; for (let f = 0; f < c.n; f++) { C.leggi(c, f / c.n, C.gs, C.pg); C.fk(v, C.gs, C.pg, G2, P2, 0); const z = Math.max(P2[29], P2[41]); if (z > m) { m = z; c.picco = f / c.n; } } }
  }
  crea(nome, x, y, z, o = {}) {
    if (this.vivi.length >= this.max) return null; if (!this.corpi.righe.length) this.toglieMorto(0); const T = TIPI[nome], b = this.corpi.nuovo(sc(T.corpi)); if (!b) return null; const k = o.forza || 1;
    const q = Object.assign(b, { tipo: nome, T, x, y, z, r: rf(0, TAU), vy: 0, scala: rf(...T.scala), vel: rf(...T.vel) * (o.vel || 1), v0: 0, vita: T.vita * k, vitaMax: T.vita * k, danno: T.danno * (o.danno || 1), premio: T.premio, clip: sc(T.moti), clipP: null, fase: ca(), faseP: 0, misto: 0, att: null, attF: 0, attW: 0, stato: 'insegue', t: 0, seme: ca() * 10, ferite: T.ferite ?? rf(0.1, 0.5), stoffa: T.tinta || sc(STOFFE), fresco: 0, bruciato: false, fuoco: 0, arti: {}, monco: {}, colpoX: 0, colpoZ: 0, colpoA: 0, giraTesta: 0, fermo: 0, ux: x, uz: z, tFermo: rf(0, 0.8), noDir: 0, terra: !!T.terra, raggio: (T.raggio || 0.29), verso: rf(2, 9), elmo: T.corazza ? 60 * k : 0, sputo: rf(2, 5), lato: rf(-0.3, 0.3), dt: 0, vista: false, bersaglio: null, inclina: 0, bocca: 0, creato: this.t, lampo: 0, rag: null });
    if (o.esce) { q.stato = 'esce'; q.t = 0; q.durEsce = q.terra ? 0.6 : 1.5; } this.vivi.push(q); return q;
  }
  // ---------------------------------------------------------------- percorso verso il giocatore
  rete(g, dt) {
    const N = this.NAV; this.tRete -= dt; if (!N.attiva) { const k = this.meta(g); if (k >= 0 && (k !== this.nodo || this.tRete < 0)) { this.nodo = k; this.tRete = 1.2; N.inizia(k, 420); } } if (N.attiva) N.passo(5200);
  }
  meta(g) { // la cella del giocatore; se sta sopra un veicolo o un container, la cella libera più vicina lì accanto, a terra
    const N = this.NAV, B_ = this.M.blocco, u = g.su; if (u && !u.difesa && g.y - u.y0 > 1.2) for (let y = u.y0 + 0.1; y > -0.6; y -= 1.4) { const k = N.nodoVicino(g.x, y, g.z, 5); if (k >= 0 && !B_[k] && N.quota[k] < u.y0 + 0.6) return k; }
    return N.nodoVicino(g.x, g.y, g.z, 3);
  }
  subito(g) { const N = this.NAV, k = this.meta(g); if (k < 0) return; this.nodo = k; N.inizia(k, 420); while (!N.passo(1e6)) if (!N.attiva) break; }
  // ---------------------------------------------------------------- un passo di gioco
  passo(dt, g) {
    this.t += dt; this.fr++; this.rete(g, dt); const V_ = this.vivi, h = this.testaH; h.fill(-1); for (let i = 0; i < V_.length; i++) { const z = V_[i], c = (Math.floor(z.x) & 63) * 64 + (Math.floor(z.z) & 63); this.dopo[i] = h[c]; h[c] = i; z.i = i; }
    for (let i = V_.length - 1; i >= 0; i--) { const z = V_[i]; z.dt += dt; const d = Math.hypot(z.x - g.x, z.z - g.z); z.d = d; if (d > 46 && (this.fr + i) % 3 && z.stato === 'insegue') continue; const q = Math.min(0.12, z.dt); z.dt = 0; this.vive(z, q, g, d); if (z.vita <= 0 && !z.rag) this.muore(z); }
    for (const m of this.morti) if (m.rag && !m.rag.fermo) this.marionetta(m, dt); for (let i = this.morti.length - 1; i >= 0; i--) { const m = this.morti[i]; m.tm += dt; if (m.via > 0) { m.via -= dt; const g_ = dt * 0.35; for (let k = 1; k < 60; k += 3) m.P[k] -= g_; this.corpi.scrivi(m); if (m.via <= 0) { this.corpi.libera(m); this.morti.splice(i, 1); } } } if (this.morti.length > this.maxMorti) { const m = this.morti.find((q) => !q.via && q.tm > 4); if (m) m.via = 2.4; }
  }
  toglieMorto(i) { const m = this.morti[i]; if (m) { this.corpi.libera(m); this.morti.splice(i, 1); } }
  vive(z, dt, g, d) {
    z.t += dt; z.colpoA *= Math.exp(-dt * 7); z.fresco = Math.max(0, z.fresco - dt * 0.4); z.noDir -= dt; const F = this.F;
    if (z.fuoco > 0) { z.fuoco -= dt; z.vita -= z.fuocoD * dt; z.tf = (z.tf || 0) - dt; if (z.tf < 0) { z.tf = 0.09; this.ev_('fiamma', z); } if (z.vita <= 0) { z.bruciato = true; z.causa = 'fuoco'; } if (z.fuoco <= 0.01 && z.vita < z.vitaMax * 0.5) z.bruciato = true; }
    if (z.verso > 0) { z.verso -= dt; if (z.verso <= 0) { z.verso = rf(3.5, 11) * (z.T.capo ? 0.6 : 1); z.bocca = 1; this.ev_('verso', z, d); } } z.bocca = Math.max(0, z.bocca - dt * 0.9);
    let vx = 0, vz = 0, vai = 0, meta = null;
    if (z.stato === 'esce') { if (z.t >= z.durEsce) { z.stato = 'insegue'; z.t = 0; } z.r += this.angolo(Math.atan2(g.x - z.x, g.z - z.z) - z.r) * Math.min(1, dt * 2); this.posa(z, dt, 0, g, d); return; }
    if (z.stato === 'scavalca') { const q = Math.min(1, z.t / z.dur), s = q * q * (3 - 2 * q); z.x = z.sx + (z.ex - z.sx) * s; z.z = z.sz + (z.ez - z.sz) * s; z.y = z.sy + (z.ey - z.sy) * s + Math.sin(Math.PI * q) * z.arco; z.inclina = Math.sin(Math.PI * q) * 0.95; if (q >= 1) { z.stato = 'insegue'; z.t = 0; z.inclina = 0; } this.posa(z, dt, 1.1, g, d); return; }
    if (z.stordito > 0) { z.stordito -= dt; this.piedi(z, dt, z.sVx || 0, z.sVz || 0); z.sVx = (z.sVx || 0) * Math.exp(-dt * 5); z.sVz = (z.sVz || 0) * Math.exp(-dt * 5); this.posa(z, dt, 0, g, d); return; }
    const esca = this.esca && Math.hypot(this.esca.x - z.x, this.esca.z - z.z) < this.esca.raggio && Math.abs(this.esca.y - z.y) < 4 ? this.esca : null, bx = esca ? esca.x : g.x, by = esca ? esca.y : g.y, bz = esca ? esca.z : g.z, dx = bx - z.x, dz = bz - z.z, dy = by - z.y, db = esca ? Math.hypot(dx, dz) : d, portata = (z.T.capo ? 1.75 : z.terra ? 0.95 : 1.12);
    if (z.att) { // colpo in corso
      const c = this.corpi.clip[z.att.clip]; z.attF += dt * z.att.v / c.durata; z.attW = Math.min(1, z.attW + dt * 7); if (!z.att.fatto && z.attF >= c.picco) { z.att.fatto = true; if (z.att.su) this.ev_('colpisceDifesa', z, z.att.su); else if (g.vivo && !esca && db < portata + 0.55 && Math.abs(dy) < (z.T.capo ? 2.4 : 1.75)) this.ev_('morde', z); else this.ev_('manca', z); } if (z.attF >= 0.96) { z.att = null; z.pausa = z.T.capo ? rf(0.6, 1) : rf(0.12, 0.5); } if (!(z.att && z.att.su)) z.r += this.angolo(Math.atan2(dx, dz) - z.r) * Math.min(1, dt * 5); vai = z.terra ? 0 : 0.35;
    } else { z.attW = Math.max(0, z.attW - dt * 5); z.pausa = Math.max(0, (z.pausa || 0) - dt); if (db < portata && Math.abs(dy) < (z.T.capo ? 2.2 : 1.6) && z.pausa <= 0 && g.vivo) { z.att = { clip: sc(ATTACCHI), v: rf(1.15, 1.5) * (z.T.capo ? 0.8 : z.tipo === 'corridore' ? 1.35 : 1), fatto: false }; z.attF = 0.02; this.ev_('attacca', z); } vai = 1; }
    if (z.T.sputa && !esca) { z.sputo -= dt; if (z.sputo <= 0 && d < 21 && d > 4 && !z.att) { if (F.libera(z.x, z.y + 1.5, z.z, g.x, g.y + 1.3, g.z)) { z.sputo = rf(3.2, 5.5); z.bocca = 1.6; z.att = { clip: 'colpisce2', v: 1.1, fatto: true }; z.attF = 0; this.ev_('sputa', z); } else z.sputo = 0.7; } }
    if (z.T.capo) { z.carica = (z.carica || 6) - dt; if (z.carica < 0 && d > 6 && d < 24 && z.vista) { z.carica = rf(8, 13); z.corsa = 2.6; this.ev_('carica', z); } z.corsa = Math.max(0, (z.corsa || 0) - dt); }
    // direzione
    const N = this.NAV, k = N.nodoIn(z.x, z.y, z.z), D = N.dist; if (k >= 0 && !this.M.blocco[k]) z.nodo = k; else if (z.nodo === undefined) z.nodo = N.nodoVicino(z.x, z.y, z.z, 3); const kk = z.nodo, dist = kk >= 0 ? D[kk] : INF; z.dist = dist; z.vista = Math.abs(dy) < 1.4 && dist <= Math.abs(dx) + Math.abs(dz) + 3; const diretto = (z.vista && z.noDir <= 0 && db < 26) || dist === INF || esca; let tx = bx, tz = bz;
    if (!diretto && dist > 0) { const n1 = N.prossimo(kk); if (n1 >= 0) { const c1 = n1 % N2, cx = c1 % S + 0.5, cz = Math.floor(c1 / S) + 0.5, c0 = kk % N2, ox = c0 % S + 0.5, oz = Math.floor(c0 / S) + 0.5; let salta = false; for (let i = 0; i < 4; i++) if (N.vic[kk * 4 + i] & 16 && N.vicino(kk, i) === n1) salta = true;
        if (salta) { const mx = (cx + ox) / 2, mz = (cz + oz) / 2; if (Math.hypot(mx - z.x, mz - z.z) < 0.78) { Object.assign(z, { stato: 'scavalca', t: 0, dur: z.terra ? 1.5 : z.tipo === 'corridore' ? 0.62 : 1.15, sx: z.x, sy: z.y, sz: z.z, ex: cx + (cx - ox) * 0.15, ez: cz + (cz - oz) * 0.15, ey: N.quota[n1], arco: 0.72, r: Math.atan2(cx - ox, cz - oz) }); return; } tx = ox; tz = oz; }
        else { const n2 = N.prossimo(n1); if (n2 >= 0) { const c2 = n2 % N2; tx = (cx + c2 % S + 0.5) / 2; tz = (cz + Math.floor(c2 / S) + 0.5) / 2; } else { tx = cx; tz = cz; } if (z.noDir > 0) { tx = cx; tz = cz; } } } }
    let ex = tx - z.x, ez = tz - z.z; const l = Math.hypot(ex, ez) || 1; ex /= l; ez /= l; const ang = Math.atan2(ex, ez), da = this.angolo(ang - z.r), gira = z.tipo === 'corridore' ? 7 : 4.2; if (!z.att || z.att.su) z.r += lim(da, -gira * dt, gira * dt); const fr = Math.max(0.15, Math.cos(da)), ral = z.lento > 0 ? 0.42 : 1; z.lento = Math.max(0, (z.lento || 0) - dt);
    let v = z.vel * vai * fr * ral * (z.corsa > 0 ? 2.7 : 1) * (g.vivo ? 1 : 0.4); if (diretto && db < portata * 0.72) v = 0; z.v0 += (v - z.v0) * Math.min(1, dt * 6); vx = Math.sin(z.r) * z.v0; vz = Math.cos(z.r) * z.v0;
    // distanza dagli altri
    const h = this.testaH, cx = Math.floor(z.x), cz = Math.floor(z.z); let px = 0, pz = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let o = h[((cx + i) & 63) * 64 + ((cz + j) & 63)]; o >= 0; o = this.dopo[o]) { const a = this.vivi[o]; if (!a || a === z || Math.abs(a.y - z.y) > 1.2) continue; const qx = z.x - a.x, qz = z.z - a.z, m = z.raggio + a.raggio + 0.06, q = qx * qx + qz * qz; if (q < m * m) { const l2 = Math.sqrt(q) || 0.01, s = (m - l2) / l2 * (a.T.capo ? 1 : 0.5); px += qx * s; pz += qz * s; } }
    vx += lim(px * 7, -1.6, 1.6); vz += lim(pz * 7, -1.6, 1.6); if (g.vivo && d < z.raggio + 0.36 && Math.abs(g.y - z.y) < 1.6) { const s = (z.raggio + 0.36 - d) / (d || 1) * 9; vx -= (g.x - z.x) * s; vz -= (g.z - z.z) * s; }
    this.piedi(z, dt, vx, vz);
    if (this.sale(z, g, d, esca)) return;
    // ostacolo costruito dal giocatore: si abbatte
    const u = F.urto.n && F.urto.u; if (u && u.difesa && !z.att && z.pausa <= 0) { z.att = { clip: sc(ATTACCHI), v: rf(1.1, 1.4), fatto: false, su: u.difesa }; z.attF = 0.02; z.r = Math.atan2(u.x - z.x, u.z - z.z); this.ev_('attacca', z); }
    z.tFermo -= dt; if (z.tFermo < 0) { const m = Math.hypot(z.x - z.ux, z.z - z.uz); z.ux = z.x; z.uz = z.z; z.tFermo = 0.8; if (m < 0.18 && !z.att && db > portata + 0.3) { z.fermo++; if (z.fermo === 1) z.noDir = 2.5; else if (z.fermo > 3) z.passa = 1.2; } else z.fermo = 0; } z.passa = Math.max(0, (z.passa || 0) - dt);
    this.posa(z, dt, z.v0, g, d);
  }
  sale(z, g, d, esca) { // il giocatore sta sopra un veicolo o un container: chi è accanto ci sale
    const u = g.su; if (!u || u.difesa || esca || z.terra || z.att || d > 9 || !g.vivo) return false; const h = u.y1 - z.y; if (h < 0.8 || h > 3.9) return false; const dx = z.x - u.x, dz = z.z - u.z, a = dx * u.c - dz * u.s, b = dx * u.s + dz * u.c, m = z.raggio + 0.1, A = lim(a, -Math.max(0, u.hx - m), Math.max(0, u.hx - m)), B_ = lim(b, -Math.max(0, u.hz - m), Math.max(0, u.hz - m)); if (Math.hypot(a - A, b - B_) > m + z.raggio + 0.4) return false;
    if (this.vivi.reduce((n, q) => n + (q.stato === 'scavalca' && q.d < 9 ? 1 : 0), 0) > 2) return false; const ex = u.x + A * u.c + B_ * u.s, ez = u.z - A * u.s + B_ * u.c; Object.assign(z, { stato: 'scavalca', t: 0, dur: 0.75 + h * 0.42, sx: z.x, sy: z.y, sz: z.z, ex, ey: u.y1, ez, arco: 0.35, r: Math.atan2(ex - z.x, ez - z.z) }); return true;
  }
  piedi(z, dt, vx, vz) { // sposta il corpo, lo tiene fuori dai muri e sul pavimento
    const F = this.F, p = this.tmpP; F.urto.n = 0; p.x = z.x + vx * dt; p.z = z.z + vz * dt; if (!(z.passa > 0)) { const b = z.terra ? 0.35 : 0.72; F.raccogli(p.x, p.z, z.raggio - 0.04, z.y + b, z.y + (z.terra ? 0.8 : 1.45)); F.spingi(p, z.raggio - 0.04); } F.entro(p); const a = F.appoggio(p.x, p.z, z.y + 0.78).y; if (a < z.y - 1.6 && !(z.passa > 0) && Math.abs(vx) + Math.abs(vz) < 1.2) { /* bordo: cade solo chi è spinto o insegue */ } z.x = p.x; z.z = p.z;
    if (z.y - a > 0.5) { z.vy -= 16 * dt; z.y = Math.max(a, z.y + z.vy * dt); if (z.y === a) { if (z.vy < -9) { z.vita -= (-z.vy - 8) * 9; z.stordito = 0.7; } z.vy = 0; } } else { z.vy = 0; z.y += (a - z.y) * Math.min(1, dt * 14); }
  }
  angolo(a) { return a - TAU * Math.round(a / TAU); }
  // ---------------------------------------------------------------- posa
  cambia(z, n) { if (z.clip === n) return; z.clipP = z.clip; z.faseP = z.fase; z.clip = n; z.misto = 1; }
  posa(z, dt, v, g, d) {
    const C = this.corpi, gs = C.gs; let n = z.clip; if (z.terra && n !== 'striscia1') { this.cambia(z, 'striscia1'); n = 'striscia1'; } const mossa = z.corsa > 0 && !z.terra ? 'scatta1' : n; if (z.T.capo && mossa !== z.clipA) { z.clipA = mossa; } const c = C.clip[z.T.capo ? mossa : n], fermo = v < 0.12 && !z.terra; const rate = lim(v / (c.vel * z.v.k * z.scala), fermo ? 0 : 0.45, 2.7); z.fase += dt * rate / c.durata; if (z.fase > 1e4) z.fase -= 1e4; z.quieto = lim((z.quieto || 0) + (fermo ? dt * 4 : -dt * 4), 0, 1);
    z.visto = this.inVista(z, d); if (!z.visto && !(d < 27) && z.riga >= 0 && (this.fr + z.i) % 20) return;
    C.leggi(c, z.fase, gs, C.pg); let bs = z.v.base[c.nome]; if (z.misto > 0) { z.misto = Math.max(0, z.misto - dt * 3); const e = C.clip[z.clipP]; C.leggi(e, z.faseP, TM, PG); C.mescola(gs, TM, z.misto); for (let i = 0; i < 3; i++) C.pg[i] += (PG[i] - C.pg[i]) * z.misto; bs += (z.v.base[z.clipP] - bs) * z.misto; } if (z.quieto > 0) { z.fq = (z.fq || z.seme) + dt / 2.6; C.leggi(C.clip.fermo1, z.fq, TM, PG); C.mescola(gs, TM, z.quieto); for (let i = 0; i < 3; i++) C.pg[i] += (PG[i] - C.pg[i]) * z.quieto; }
    if (z.attW > 0 && z.att) z.ultAtt = z.att.clip; if (z.attW > 0 && z.ultAtt && !z.terra) { C.leggi(C.clip[z.ultAtt], Math.min(0.97, z.attF), TM, PG); C.mescola(gs, TM, z.attW, true); }
    // correzioni nel riferimento del corpo: sguardo verso il giocatore, sussulto del colpo, inclinazione
    const vg = z.visto && d < 24 ? 1 : 0; let ay = 0, ax = 0; if (vg) { ay = lim(this.angolo(Math.atan2(g.x - z.x, g.z - z.z) - z.r), -0.9, 0.9); ax = lim(Math.atan2(z.y + 1.55 * z.scala - (g.y + 1.5), Math.max(1, d)), -0.6, 0.6); } z.gy = (z.gy || 0) + (ay - (z.gy || 0)) * Math.min(1, dt * 5); z.gx = (z.gx || 0) + (ax - (z.gx || 0)) * Math.min(1, dt * 5); const pm = (b, q) => { const o = b * 4; mq(gs, o, q, 0, gs, o); };
    if (Math.abs(z.gy) > 0.01 || Math.abs(z.gx) > 0.01) { asse(QA, 0, 1, 0, z.gy * 0.35); pm(3, QA); asse(QA, 0, 1, 0, z.gy * 0.75); pm(4, QA); asse(QA, 1, 0, 0, z.gx * 0.7); pm(4, QA); }
    if (z.colpoA > 0.01) { asse(QA, z.colpoX, 0, z.colpoZ, z.colpoA * 0.5); pm(1, QA); asse(QA, z.colpoX, 0, z.colpoZ, z.colpoA); for (const b of [2, 5, 6, 7, 8, 9, 10, 11, 12]) pm(b, QA); asse(QA, z.colpoX, 0, z.colpoZ, z.colpoA * 1.7); pm(3, QA); pm(4, QA); }
    if (z.inclina > 0) { asse(QA, 1, 0, 0, z.inclina); for (let b = 0; b < 13; b++) pm(b, QA); asse(QA, 1, 0, 0, -z.inclina * 1.1); pm(13, QA); pm(16, QA); asse(QA, 1, 0, 0, z.inclina * 0.9); pm(14, QA); pm(17, QA); }
    C.fk(z.v, gs, C.pg, G2, P2, bs); if (z.bocca > 0 || z.att) { asse(QA, 1, 0, 0, Math.min(0.42, (z.bocca || 0.4) * 0.5) * (0.8 + 0.2 * Math.sin(this.t * 21 + z.seme))); mq(G2, 20, G2, 16, QA, 0); }
    let giu = 0; if (z.stato === 'esce') { const q = Math.min(1, z.t / z.durEsce); giu = -(1 - q * (2 - q)) * 1.75 * z.scala; }
    const s2 = Math.sin(z.r / 2), c2 = Math.cos(z.r / 2); QY[0] = 0; QY[1] = s2; QY[2] = 0; QY[3] = c2; const G = z.G, P = z.P, k = z.scala; for (let i = 0; i < 20; i++) { mq(G, i * 4, QY, 0, G2, i * 4); gv(V, 0, QY, 0, P2[i * 3], P2[i * 3 + 1], P2[i * 3 + 2]); P[i * 3] = z.x + V[0] * k; P[i * 3 + 1] = z.y + V[1] * k + giu; P[i * 3 + 2] = z.z + V[2] * k; } C.scrivi(z);
  }
  // ---------------------------------------------------------------- colpi
  colpo(ox, oy, oz, dx, dy, dz, max, escluso) { // primo zombie sul raggio
    let mt = max, m = null; for (const z of this.vivi) { if (z.stato === 'esce' && z.t < 0.4) continue; const ax = z.x - ox, ay = z.y + 0.9 * z.scala - oy, az = z.z - oz, t = ax * dx + ay * dy + az * dz; if (t < -1.5 || t > mt + 1.5) continue; const q = ax * ax + ay * ay + az * az - t * t; if (q > 1.7 * z.scala * z.scala || (escluso && escluso.has(z))) continue; const P = z.P, k = z.scala * (z.iv === 5 ? 1.22 : z.iv === 7 ? 1.25 : 1);
      if (!(z.persi & 16)) { gv(V, 0, z.G, 16, 0, 0.075, 0.035); const r = 0.128 * z.scala, hx = P[12] + V[0] * z.scala - ox, hy = P[13] + V[1] * z.scala - oy, hz = P[14] + V[2] * z.scala - oz, th = hx * dx + hy * dy + hz * dz, qh = hx * hx + hy * hy + hz * hz - th * th; if (th > 0 && qh < r * r) { const w = th - Math.sqrt(r * r - qh); if (w < mt) { mt = w; m = { z, t: w, zona: 'testa', osso: 4 }; } } }
      for (const [a, b, r, zona, osso] of ZONE) { if (z.persi && z.persi & (1 << osso)) continue; const w = capsula(ox, oy, oz, dx, dy, dz, P, a * 3, b * 3, r * k); if (w >= 0 && w < mt) { mt = w; m = { z, t: w, zona, osso }; } } } return m;
  }
  vicini(x, y, z, r) { return this.vivi.filter((q) => { const dx = q.x - x, dz = q.z - z, dy = Math.max(0, Math.abs(q.y + 0.9 - y) - 0.9); return dx * dx + dz * dz + dy * dy < r * r; }); }
  // o: { zona, osso, dx, dy, dz, spinta, taglia, tipo }. Restituisce il danno fatto davvero
  danno(z, q, o = {}) {
    if (z.vita <= 0 || z.stato === 'morto') return 0; const { zona = 'busto', osso = 2, dx = 0, dy = 0, dz = 1, spinta = 1, tipo = 'colpo', testa = 2.6 } = o; let k = zona === 'testa' ? testa : zona === 'braccio' ? 0.55 : zona === 'gamba' ? 0.7 : 1;
    if (z.T.corazza && tipo !== 'fuoco' && tipo !== 'scossa') { if (zona === 'testa' && z.elmo > 0) { z.elmo -= q; this.ev_('elmo', z, z.elmo <= 0); k = 0.35; } else if (zona === 'busto') k = tipo === 'scoppio' ? 0.7 : 0.38 + (o.perfora || 0) * 0.5; } if (z.T.capo && zona === 'testa') k = Math.min(k, 1.9); const f = q * k; z.vita -= f; z.ferite = Math.min(1, z.ferite + f / z.vitaMax * 0.5 + 0.03); z.fresco = Math.min(1, z.fresco + 0.5); z.verso = Math.min(z.verso, 0.6);
    const c = Math.cos(-z.r), s = Math.sin(-z.r), lx = dx * c + dz * s, lz = -dx * s + dz * c; z.colpoX = lz; z.colpoZ = -lx; z.colpoA = Math.min(0.75, z.colpoA + Math.min(0.55, f / z.vitaMax * 0.8 + 0.12) * (z.T.capo ? 0.25 : 1)); if (!z.T.capo && f > z.vitaMax * 0.3 && tipo !== 'fuoco') { z.stordito = Math.max(z.stordito || 0, 0.28); z.sVx = dx * spinta * 1.6; z.sVz = dz * spinta * 1.6; z.att = null; }
    // arti che si staccano
    if (tipo !== 'fuoco' && !z.T.capo) { const u = zona === 'gamba' ? 14 : zona === 'braccio' ? 7 : 0; if (u) { z.arti[osso] = (z.arti[osso] || 0) + f; const lim_ = z.vitaMax * (osso === 14 || osso === 17 ? 0.5 : osso === 7 || osso === 11 ? 0.4 : 0.3); if (z.arti[osso] > lim_ || (z.vita <= 0 && ca() < 0.35 && q > 30)) this.stacca(z, osso, dx, dy, dz); } if (zona === 'testa' && z.vita <= 0 && z.elmo <= 0 && (q > 34 || ca() < 0.4 || o.taglia)) { this.stacca(z, 4, dx, dy, dz); } if (o.taglia && z.vita <= 0 && ca() < 0.5) this.stacca(z, sc([8, 12, 7, 11]), dx, dy, dz); }
    if (z.vita <= 0) { z.causa = tipo; z.zonaM = zona; z.spinta = [dx * spinta, dy * spinta, dz * spinta, osso]; } return f;
  }
  stacca(z, osso, dx = 0, dy = 0, dz = 0) { // toglie un osso e tutti quelli che ne dipendono
    if (z.persi & (1 << osso)) return; const p = osso === 4 ? 3 : osso; for (let i = osso; i < 20; i++) { let a = i; while (a > osso) a = PADRE[a]; if (a === osso) { z.persi |= 1 << i; z.monco[i] = p; } } this.ev_('stacca', z, osso, dx, dy, dz); if (osso >= 14 && !z.terra) { z.terra = true; z.vel = Math.min(z.vel, 1.1) * 0.85; z.raggio = 0.27; }
  }
  esplosione(x, y, z, r, q, o = {}) { // ferisce e lancia gli zombie vicini, se nessun muro li protegge
    let n = 0; for (const a of this.vicini(x, y, z, r)) { const dx = a.x - x, dy = a.y + 0.9 - y, dz = a.z - z, d = Math.hypot(dx, dy, dz) || 0.1; if (d > 1.6 && !this.F.libera(x, y + 0.25, z, a.x, a.y + 1, a.z, 1.4)) continue; const k = 1 - Math.pow(d / r, 1.4) * 0.8, p = this.danno(a, q * k, { zona: 'busto', dx: dx / d, dy: 0.5, dz: dz / d, spinta: 5.5 * k * (o.spinta || 1), tipo: 'scoppio' }); if (a.vita <= 0 && !a.T.capo) { for (const b of [8, 12, 15, 18, 4, 7, 11]) if (ca() < k * 0.42) this.stacca(a, b, dx / d, 0.6, dz / d); } else if (k > 0.35 && !a.T.capo) { a.stordito = 0.9; a.sVx = dx / d * 4 * k; a.sVz = dz / d * 4 * k; } if (p) n++; } return n;
  }
  incendia(z, sec, ps) { if (z.vita <= 0) return; z.fuocoD = Math.max(z.fuoco > 0 ? z.fuocoD : 0, ps); z.fuoco = Math.max(z.fuoco, sec); }
  // ---------------------------------------------------------------- morte
  muore(z) {
    const i = this.vivi.indexOf(z); if (i >= 0) this.vivi.splice(i, 1); z.stato = 'morto'; z.tm = 0; z.via = 0; z.att = null; const p = new Float32Array(45), o = new Float32Array(45), L = [], v = z.v, k = z.scala, P = z.P, sp = z.spinta || [0, 0, 0, 2];
    for (let a = 0; a < 15; a++) { const b = PUNTI[a] * 3; for (let c = 0; c < 3; c++) p[a * 3 + c] = P[b + c]; } gv(V, 0, z.G, 16, 0, 0.15, 0.03); for (let c = 0; c < 3; c++) p[6 + c] += V[c] * k; const R = (a) => (a === 2 ? [v.J[12], v.J[13] + 0.15, v.J[14] + 0.03] : [v.J[PUNTI[a] * 3], v.J[PUNTI[a] * 3 + 1], v.J[PUNTI[a] * 3 + 2]]), dis = (a, b) => { const A = R(a), Bb = R(b); return Math.hypot(A[0] - Bb[0], A[1] - Bb[1], A[2] - Bb[2]) * k; };
    const vx = Math.sin(z.r) * z.v0 + (z.causa === 'scoppio' ? 0 : 0), vz = Math.cos(z.r) * z.v0, forte = z.T.capo ? 0.25 : 1; for (let a = 0; a < 15; a++) { const alto = lim((p[a * 3 + 1] - z.y) / 1.6, 0, 1), vicino = PUNTI[a] === sp[3] || (sp[3] === 4 && a === 2) || (sp[3] === 2 && (a === 1 || a === 3 || a === 6)) ? 1.5 : 0.35, h = [vx + (sp[0] * (vicino + alto * 0.5) + rf(-0.2, 0.2)) * forte, (z.causa === 'scoppio' ? sp[1] * 1.7 : sp[1] * 0.5 + rf(-0.2, 0.3)) * forte, vz + (sp[2] * (vicino + alto * 0.5) + rf(-0.2, 0.2)) * forte]; for (let c = 0; c < 3; c++) o[a * 3 + c] = p[a * 3 + c] - h[c] / 60; }
    z.rag = { p, o, L: ASTE.map(([a, b]) => dis(a, b)), M: LIMITI.map(([a, b]) => dis(a, b)), t: 0, fermo: false, acc: 0, quiete: 0, tocco: false }; this.morti.push(z); this.ev_('morto', z);
  }
  marionetta(z, dt) {
    const g = z.rag, F = this.F, p = g.p, o = g.o; g.acc = Math.min(0.05, g.acc + dt); let mosso = 0; while (g.acc >= 1 / 60) {
      g.acc -= 1 / 60; g.t += 1 / 60; for (let a = 0; a < 45; a += 3) for (let c = 0; c < 3; c++) { const v = lim((p[a + c] - o[a + c]) * 0.988, -0.34, 0.34); o[a + c] = p[a + c]; p[a + c] += v - (c === 1 ? 0.0036 : 0); }
      for (let it = 0; it < 7; it++) {
        for (let i = 0; i < ASTE.length; i++) { const a = ASTE[i][0] * 3, b = ASTE[i][1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, s = (d - g.L[i]) / d * 0.5; p[a] += dx * s; p[a + 1] += dy * s; p[a + 2] += dz * s; p[b] -= dx * s; p[b + 1] -= dy * s; p[b + 2] -= dz * s; }
        for (let i = 0; i < LIMITI.length; i++) { const a = LIMITI[i][0] * 3, b = LIMITI[i][1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, r = g.M[i], t = d < r * LIMITI[i][2] ? r * LIMITI[i][2] : d > r * LIMITI[i][3] ? r * LIMITI[i][3] : 0; if (!t) continue; const s = (d - t) / d * 0.3; p[a] += dx * s; p[a + 1] += dy * s; p[a + 2] += dz * s; p[b] -= dx * s; p[b + 1] -= dy * s; p[b + 2] -= dz * s; }
        if (it % 2 === 0) for (let i = 0; i < 15; i++) { const a = i * 3, r = RAGP[i] * z.scala, y = (it === 0 ? (g.h ||= new Float32Array(15))[i] = F.appoggio(p[a], p[a + 2], Math.max(p[a + 1], o[a + 1]) + 0.3).y : g.h[i]) + r; if (p[a + 1] < y) { if (!g.tocco && i < 3 && g.t > 0.12) { g.tocco = true; this.ev_('tonfo', z); } p[a + 1] = y; const f = 0.55; o[a] += (p[a] - o[a]) * f; o[a + 2] += (p[a + 2] - o[a + 2]) * f; o[a + 1] = p[a + 1] + (p[a + 1] - o[a + 1]) * -0.1; } }
      }
      if ((g.pf = !g.pf)) for (const i of [0, 1, 2, 11, 14]) { const q = this.tmpP, a = i * 3; q.x = p[a]; q.z = p[a + 2]; if (F.raccogli(q.x, q.z, 0.12, p[a + 1] - 0.03, p[a + 1] + 0.08) && F.spingi(q, 0.12)) { p[a] = q.x; p[a + 2] = q.z; o[a] = q.x; o[a + 2] = q.z; } }
      for (let a = 0; a < 45; a += 3) mosso = Math.max(mosso, Math.abs(p[a] - o[a]) + Math.abs(p[a + 1] - o[a + 1]) + Math.abs(p[a + 2] - o[a + 2])); g.quiete = mosso < 0.006 ? g.quiete + 1 : 0; mosso = 0; if (g.t > 6 || (g.quiete > 14 && g.t > 0.6)) { g.fermo = true; this.ev_('fermo', z); break; }
    }
    this.veste(z);
  }
  veste(z) { // dai punti della marionetta alle ossa
    const p = z.rag.p, G = z.G, P = z.P, v = z.v, k = z.scala, x = [p[27] - p[36], p[28] - p[37], p[29] - p[38]], u = [p[3] - p[0], p[4] - p[1], p[5] - p[2]], xs = [p[9] - p[18], p[10] - p[19], p[11] - p[20]]; base(G, 0, x, u); base(G, 8, xs, u); const m = (a, b, o, t) => { let d = 0; for (let i = 0; i < 4; i++) d += G[a + i] * G[b + i]; const s = d < 0 ? -t : t; let l = 0; for (let i = 0; i < 4; i++) { G[o + i] = G[a + i] * (1 - t) + G[b + i] * s; l += G[o + i] ** 2; } l = 1 / Math.sqrt(l); for (let i = 0; i < 4; i++) G[o + i] *= l; }; m(0, 8, 4, 0.5); const uh = [p[6] - p[3], p[7] - p[4], p[8] - p[5]]; base(G, 16, xs, uh); m(8, 16, 12, 0.5); for (const i of [6, 10]) for (let c = 0; c < 4; c++) G[i * 4 + c] = G[8 + c]; mq(G, 20, G, 16, APERTA, 0);
    const D = v.D, metti = (i) => { const a = PADRE[i]; gv(V, 0, G, a * 4, D[i * 3], D[i * 3 + 1], D[i * 3 + 2]); for (let c = 0; c < 3; c++) P[i * 3 + c] = P[a * 3 + c] + V[c] * k; }; for (let c = 0; c < 3; c++) P[c] = p[c]; for (const i of [1, 2]) metti(i); for (let c = 0; c < 3; c++) P[9 + c] = p[3 + c]; for (const i of [4, 5, 6, 10]) metti(i);
    for (const [os, a, b, fi] of OSSI) { const i = fi * 3; gv(V, 0, G, os * 4, D[i], D[i + 1], D[i + 2]); const l = 1 / (Math.hypot(V[0], V[1], V[2]) || 1), nx = p[b * 3] - p[a * 3], ny = p[b * 3 + 1] - p[a * 3 + 1], nz = p[b * 3 + 2] - p[a * 3 + 2], n = 1 / (Math.hypot(nx, ny, nz) || 1); daA(Q, V[0] * l, V[1] * l, V[2] * l, nx * n, ny * n, nz * n); mq(G, os * 4, Q, 0, G, os * 4); if (fi === 9 || fi === 13 || fi === 16 || fi === 19) mq(G, fi * 4, Q, 0, G, fi * 4); for (let c = 0; c < 3; c++) { P[os * 3 + c] = p[a * 3 + c]; P[fi * 3 + c] = p[b * 3 + c]; } }
    z.x = p[0]; z.y = p[1] - 0.1; z.z = p[2]; this.corpi.scrivi(z);
  }
  // ---------------------------------------------------------------- disegno
  sguardo(cam) { const e = cam.matrixWorld.elements, h = Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.hypot(1, cam.aspect)) + 0.06; this.o = { x: e[12], y: e[13], z: e[14], dx: -e[8], dy: -e[9], dz: -e[10], c: Math.cos(h), s: Math.sin(h) }; }
  inVista(z, d) { const o = this.o; if (!o) return true; if (d < 3) return true; const x = z.x - o.x, y = z.y + 0.9 - o.y, w = z.z - o.z, a = x * o.dx + y * o.dy + w * o.dz, q = x * x + y * y + w * w, b = Math.sqrt(Math.max(0, q - a * a)); return b * o.c - a * o.s < 1.5 * z.scala; }
  disegna(cam) {
    this.sguardo(cam); const C = this.corpi; C.inizia(); let nv = 0; for (const l of [this.vivi, this.morti]) for (const z of l) { const d = Math.hypot(z.x - this.o.x, z.y - this.o.y, z.z - this.o.z), v = d < 260 && this.inVista(z, d), k = this.k || 1; if (v) nv++; C.metti(z, v ? (d < 10 * k ? 0 : d < 30 * k ? 1 : 2) : -1, d < 27 ? (d < 9 ? 0 : 1) : -1); } C.finisci(); this.nVista = nv;
  }
}
const APERTA = new Float32Array([Math.sin(0.14), 0, 0, Math.cos(0.14)]);
function capsula(ox, oy, oz, dx, dy, dz, P, a, b, r) { // raggio contro capsula: distanza o −1
  const bx = P[b] - P[a], by = P[b + 1] - P[a + 1], bz = P[b + 2] - P[a + 2], x = ox - P[a], y = oy - P[a + 1], z = oz - P[a + 2], bb = bx * bx + by * by + bz * bz, bd = bx * dx + by * dy + bz * dz, bo = bx * x + by * y + bz * z, od = x * dx + y * dy + z * dz, oo = x * x + y * y + z * z, A = bb - bd * bd; let Bb = bb * od - bo * bd, Cc = bb * oo - bo * bo - r * r * bb, h = Bb * Bb - A * Cc; if (h >= 0 && A > 1e-7) { const t = (-Bb - Math.sqrt(h)) / A, q = bo + t * bd; if (q > 0 && q < bb) return t; const s = q <= 0 ? 0 : 1, X = x - bx * s, Y = y - by * s, Z = z - bz * s; Bb = dx * X + dy * Y + dz * Z; Cc = X * X + Y * Y + Z * Z - r * r; h = Bb * Bb - Cc; if (h > 0) return -Bb - Math.sqrt(h); } return -1;
}
