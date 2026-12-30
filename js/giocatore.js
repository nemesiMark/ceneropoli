// Il giocatore: movimento, visuale, rinculo, salute, torcia.
import * as THREE from 'three';
import { GRADINO } from './fisica.js';
import { U } from './materiali.js';
import { AVANTI, puntoScala, vedettaSotto } from './vedette.js';
const GR = Math.PI / 180, lim = (x, a, b) => (x < a ? a : x > b ? b : x), rf = (a, b) => a + Math.random() * (b - a), versoUno = (dt, k) => 1 - Math.exp(-dt * k);
const molla = () => ({ x: 0, v: 0 }), tira = (m, dt, k, c) => { const n = Math.max(1, Math.ceil(dt / 0.008)); dt /= n; for (let i = 0; i < n; i++) { m.v += -m.x * k * dt - m.v * c * dt; m.x += m.v * dt; } };
export const ALTO = 1.75, BASSO = 1.15, VOLO = 1.25, FOV = 74;
const O1 = { x: 0, z: 0 }, O2 = { x: 0, y: 0, z: 0 };

export class Giocatore {
  constructor({ M, F, cam, com, post }) {
    Object.assign(this, { M, F, cam, com, post, sens: 1, fovBase: FOV, invertiY: false, ev: {} }); this.p = { x: 0, y: 0, z: 0, vy: 0, r: 0.32, alto: ALTO, aTerra: true, vivo: true, che: 'asfalto', su: null, torre: null }; this.occhio = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, -1); this.tor = new THREE.Vector3(0, 0, -1); this.mGiu = molla(); this.mUrto = molla(); this.equip = new Set(); this.nuovo([0, 0], 0);
  }
  ev_(n, ...a) { this.ev[n]?.(...a); }
  nuovo([x, z], r = 0) {
    const p = this.p, y = this.F.appoggio(x, z, 3).y; Object.assign(p, { x, z, y: y < -5 ? 0 : y, vy: 0, alto: ALTO, aTerra: true, vivo: true, torre: null });
    Object.assign(this, { r, i: 0, rinI: 0, rinR: 0, ribI: 0, ribR: 0, vx: 0, vz: 0, vita: 100, corazza: 0, fiato: 1, stanco: false, basso: false, corre: false, occhi: 1.62, sc: 0, ps: 0, passoA: 0, rollio: 0, tDanno: 99, tMorso: 9, lento: 0, tSalto: 9, tTerra: 0, tMorte: 0, botta: 0, ferita: 0, torcia: false, vel: 0, mdx: 0, mdy: 0, lato: 0, tScossa: 0, colpito: 0, buono: [x, p.y, z], tBuono: 0, spinto: 0, scala: null }); this.mGiu.x = this.mGiu.v = this.mUrto.x = this.mUrto.v = 0; this.equip.clear(); this.camera(0, 0);
  }
  get piedi() { return this.p.y; }
  // c'è spazio per stare a questa altezza? (soffitto, architravi, mobili)
  spazio(alto, x = this.p.x, z = this.p.z) {
    const { F, p } = this; if (F.soffitto(x, z, p.y) - p.y < alto + 0.05) return false; O1.x = x; O1.z = z; if (!F.raccogli(x, z, p.r, p.y + GRADINO, p.y + alto)) return true; F.spingi(O1, p.r); return Math.abs(O1.x - x) + Math.abs(O1.z - z) < 0.004;
  }
  // s: { mira 0–1, peso, spara (secondi dall'ultimo colpo), fermo (sta aprendo qualcosa) }
  passo(dt, s, orda) {
    const { p, com: c, F } = this, vivo = p.vivo; this.tDanno += dt; this.tMorso += dt; this.lento = Math.max(0, this.lento - dt); this.tSalto += dt; const K = this.sens * 0.0022 * this.cam.fov / 74;
    // visuale: chi abbassa il mouse consuma prima il rinculo
    let dr = vivo ? -c.mx * K : 0, di = vivo ? -c.my * K * (this.invertiY ? -1 : 1) : 0; if (di < 0 && this.ribI > 0) { const q = Math.min(this.ribI, -di); this.ribI -= q; this.rinI = Math.max(0, this.rinI - q); di += q; } this.mdx = dr; this.mdy = di; this.r += dr; this.i = lim(this.i + di, -1.5, 1.5);
    const cala = s.spara < 0.16 ? 4 : 7; this.ribI *= Math.exp(-dt * cala); this.ribR *= Math.exp(-dt * cala); const q = versoUno(dt, 32); this.rinI += (this.ribI - this.rinI) * q; this.rinR += (this.ribR - this.rinR) * q;
    // comandi di movimento
    let av = 0, la = 0; if (vivo && !s.fermo) { av = (c.tieni('KeyW', 'ArrowUp') ? 1 : 0) - (c.tieni('KeyS', 'ArrowDown') ? 1 : 0); la = (c.tieni('KeyD', 'ArrowRight') ? 1 : 0) - (c.tieni('KeyA', 'ArrowLeft') ? 1 : 0); if (c.preso('KeyC')) this.basso = !this.basso; if (c.preso('Space')) { if (this.basso && p.aTerra) this.basso = false; else this.tSalto = 0; } } this.lato = la;
    const m = Math.hypot(av, la) || 1, scarponi = this.equip.has('scarponi'), vuoleCorrere = av > 0 && c.tieni('ShiftLeft', 'ShiftRight') && s.mira < 0.3 && s.spara > 0.22 && !this.stanco; if (vuoleCorrere && this.basso) this.basso = false; this.corre = vuoleCorrere && this.vel > 1.5 && p.alto > BASSO;
    if (this.corre) this.fiato = Math.max(0, this.fiato - dt / 7); else this.fiato = Math.min(1, this.fiato + dt / (this.equip.has('riflessi') ? 3 : 4.5) * (this.vel < 0.5 ? 1.3 : 1)); if (this.fiato <= 0) { this.stanco = true; this.ev_('affanno'); } else if (this.fiato > 0.25) this.stanco = false;
    if (this.scala) this.arrampica(dt, av, orda); else {
    let v = this.basso ? 2 : vuoleCorrere ? (scarponi ? 7.5 : 6.7) : 4.1; v *= (1 - 0.45 * s.mira) * (s.peso || 1) * (this.lento > 0 ? 0.72 : 1) * (av < 0 ? 0.86 : 1); const sr = Math.sin(this.r), cr = Math.cos(this.r), wx = (-sr * av + cr * la) / m * v * (av || la ? 1 : 0), wz = (-cr * av - sr * la) / m * v * (av || la ? 1 : 0), k = versoUno(dt, p.aTerra ? 11 : 1.8); this.vx += (wx - this.vx) * k; this.vz += (wz - this.vz) * k;
    // gli zombie vicini spingono
    let sx = 0, sz = 0; if (vivo && orda) for (const z of orda.vivi) { if (z.d > 1.4 || z.stato === 'esce') continue; const dx = p.x - z.x, dz = p.z - z.z, d = Math.hypot(dx, dz) || 0.01, l = z.raggio + p.r - 0.02; if (d < l && Math.abs(z.y - p.y) < 1.5) { const f = (l - d) / d * 0.5; sx += dx * f; sz += dz * f; } } const sm = Math.hypot(sx, sz), sk = sm > 0.08 ? 0.08 / sm : 1;
    // salto, con un margine prima dell'atterraggio e dopo il bordo
    this.tTerra = p.aTerra ? 0 : this.tTerra + dt; if (vivo && this.tSalto < 0.12 && this.tTerra < 0.1 && p.vy <= 0.1 && F.soffitto(p.x, p.z, p.y) - p.y > BASSO + 0.3) { p.vy = 6; p.aTerra = false; this.tTerra = 1; this.tSalto = 9; this.ev_('salto'); }
    // altezza del corpo: in aria e sui davanzali si rannicchia, così passa dalle finestre
    const vuole = this.basso || !vivo ? BASSO : p.aTerra ? ALTO : VOLO; if (vuole <= p.alto) p.alto = vuole; else if (this.spazio(vuole)) p.alto = vuole; else if (vuole === ALTO && p.alto < VOLO && this.spazio(VOLO)) p.alto = VOLO;
    if (p.torre && p.vy > 0 && p.y > p.torre.y + p.torre.T.alto + 0.42) p.vy = 0; // la testa non buca il tetto della torre
    const ox = p.x, oy = p.y, oz = p.z, terra0 = p.aTerra, colpo = F.muovi(p, this.vx * dt + sx * sk, this.vz * dt + sz * sk, dt, 17), rx = (p.x - ox - sx * sk) / dt, rz = (p.z - oz - sz * sk) / dt; if (dt > 0) { if (Math.abs(rx) < Math.abs(this.vx)) this.vx = rx; if (Math.abs(rz) < Math.abs(this.vz)) this.vz = rz; } this.vel = Math.hypot(this.vx, this.vz);
    if (terra0 && p.aTerra) this.sc = lim(this.sc + oy - p.y, -0.5, 0.5); this.sc *= Math.exp(-dt * 12);
    if (colpo > 2.5) { this.mGiu.v -= Math.min(1.3, colpo / 10) * 1.5; this.ev_('atterra', colpo, p.che); if (colpo > 11) this.feri((colpo - 11) * (scarponi ? 3 : 6), p.x, p.z, 'caduta'); }
    if (p.y < -10) { [p.x, p.y, p.z] = this.buono; p.vy = 0; p.aTerra = true; } this.tBuono -= dt; if (this.tBuono < 0 && p.aTerra) { this.tBuono = 1; this.buono = [p.x, p.y, p.z]; }
    // passi
    const a = p.aTerra ? Math.min(1.7, this.vel / 4.1) : 0; this.passoA += (a - this.passoA) * versoUno(dt, 9); if (p.aTerra && this.vel > 0.35) { const g = Math.floor(this.ps / Math.PI); this.ps += this.vel * dt / (1.05 + 0.22 * this.vel) * Math.PI; if (Math.floor(this.ps / Math.PI) !== g) this.ev_('passo', p.che, this.vel, this.basso); }
    }
    p.torre = this.scala ? (this.scala.q > 1 ? this.scala.v : null) : vedettaSotto(this.M, p.x, p.y, p.z);
    // salute
    if (vivo) { if (this.tDanno > 6) { const t = Math.min(100, Math.ceil((this.vita - 0.01) / 25) * 25); if (this.vita < t) this.vita = Math.min(t, this.vita + 6 * dt); } } else this.tMorte += dt;
    this.colpito = Math.max(0, this.colpito - dt * 2.2); this.botta = Math.max(0, this.botta - dt * 1.9); const f = vivo ? lim((45 - this.vita) / 45, 0, 1) : 1; this.ferita += (Math.max(f * 0.85, this.colpito * 0.5) - this.ferita) * versoUno(dt, 6);
  }
  // scaletta di una torre: si va da soli fino in fondo, W e S cambiano verso, Spazio lascia la presa
  prendi(v, su) {
    const { p } = this, terra = this.F.appoggio(v.px, v.pz, v.y + 0.6).y - v.y, q = su ? Math.max(terra, p.y - v.y) : v.T.alto + AVANTI;
    this.scala = { v, q, verso: su ? 1 : -1, terra, x: p.x, y: p.y, z: p.z, t: 0, n: Math.floor(q / v.T.passo / 2) }; this.basso = this.corre = false; this.tSalto = 9; p.su = null; p.aTerra = false; p.vy = 0; this.ev_('scala', v);
  }
  arrampica(dt, av, orda) {
    const { p, scala: a } = this, { v } = a, { T } = v; a.t += dt; if (av) a.verso = av; this.vx = this.vz = this.vel = 0; this.passoA *= Math.exp(-dt * 9); this.sc *= Math.exp(-dt * 12); this.tTerra = 1; p.vy = 0; p.aTerra = false; p.alto = ALTO;
    if (!p.vivo || (this.tSalto < 0.12 && a.t > 0.3)) { this.scala = null; this.tSalto = 9; this.vx = v.s * 2.2; this.vz = v.c * 2.2; return; }
    a.q += a.verso * dt * (orda?.sulla(v, a.q, a.verso) ? 0 : a.q > T.alto - 0.2 ? 2.4 : 2 * (0.72 + 0.56 * Math.abs(Math.sin(a.q / T.passo / 2 * Math.PI)))); a.q = Math.max(a.q, a.terra);
    const n = Math.floor(a.q / T.passo / 2); if (n !== a.n) { a.n = n; if (a.q < T.alto + 0.2) { this.mGiu.v -= 0.2; this.ev_('piolo', T.suono); } } // una mano e un piede ogni due pioli
    const o = puntoScala(v, a.q, O2), e = Math.min(1, a.t / 0.3), f = e * e * (3 - 2 * e); p.x = a.x + (o.x - a.x) * f; p.y = a.y + (o.y - a.y) * f; p.z = a.z + (o.z - a.z) * f;
    if (e === 1 && (a.verso > 0 ? a.q >= T.alto + AVANTI : a.q <= a.terra)) { this.scala = null; p.aTerra = true; p.che = a.verso > 0 ? T.suono : 'asfalto'; this.tTerra = 0; this.ev_('passo', p.che, 3, false); }
  }
  // posizione e orientamento della camera; scossa: 0–1.2 dagli scoppi
  camera(dt, scossa = 0, mira = 0) {
    const { p, cam } = this; let alt; if (!p.vivo) alt = 0.25; else if (p.alto >= ALTO) alt = 1.62; else if (this.basso) alt = 1.02; else if (!p.aTerra && this.spazio(ALTO) && this.spazio(ALTO, p.x + this.vx * 0.12, p.z + this.vz * 0.12)) alt = 1.62; else alt = 1.1;
    this.occhi += (alt - this.occhi) * versoUno(dt || 1, p.vivo ? 12 : 3.2); if (dt) { tira(this.mGiu, dt, 160, 16); tira(this.mUrto, dt, 240, 15); }
    const mz = 1 - 0.75 * mira, A = this.passoA * mz, sp = Math.sin(this.ps), cp = Math.abs(Math.cos(this.ps)), sr = Math.sin(this.r), cr = Math.cos(this.r), lato = sp * 0.011 * A; this.tScossa += dt * 30; const t = this.tScossa, s = scossa * scossa * 0.055 * Math.min(1, cam.fov / 40);
    cam.position.set(p.x + cr * lato, p.y + this.occhi + this.sc + this.mGiu.x - cp * 0.018 * A, p.z - sr * lato); this.rollio += ((p.vivo ? -this.lato * 0.011 * Math.min(1, this.vel / 3) : 1.05) - this.rollio) * versoUno(dt || 1, p.vivo ? 8 : 2.6);
    cam.rotation.set(lim(this.i + this.rinI + (Math.sin(t * 1.13) + Math.sin(t * 2.31) * 0.6) * s + this.mUrto.x * 0.4, -1.55, 1.55), this.r + this.rinR + (Math.sin(t * 1.37 + 2) + Math.sin(t * 2.07 + 1) * 0.6) * s, this.rollio + sp * 0.0026 * A + Math.sin(t * 0.9 + 4) * s * 0.7 + this.mUrto.x); cam.updateMatrixWorld();
    this.occhio.copy(cam.position); cam.getWorldDirection(this.dir);
    // torcia: segue lo sguardo con un piccolo ritardo
    this.tor.lerp(this.dir, versoUno(dt || 1, 17)).normalize(); const k = this.torcia ? 6.5 : 0; U.uTorC.value.set(k, k * 0.93, k * 0.80); U.uTorD.value.copy(this.tor); U.uTorP.value.set(cam.position.x + cr * 0.12, cam.position.y - 0.12, cam.position.z - sr * 0.12);
    const u = this.post?.mFin.uniforms; if (u) { u.uFerita.value = this.ferita; u.uBotta.value.z = this.botta; u.uBuio.value = p.vivo ? 0 : lim((this.tMorte - 1.4) / 1.8, 0, 0.5); }
  }
  rincula(d, mira) { const k = (1 - 0.28 * mira) * (this.basso ? 0.78 : 1) * Math.min(1, this.cam.fov / 22); this.ribI = Math.min(0.42, this.ribI + d.rinculo[0] * GR * k); this.ribR = lim(this.ribR + rf(-1, 1) * d.rinculo[1] * GR * k, -0.16, 0.16); }
  // danno ricevuto; x, z: da dove arriva
  feri(q, x, z, tipo = 'morso') {
    const p = this.p; if (!p.vivo || this.immortale) return 0; if (tipo === 'morso') { if (this.tMorso < 0.18) return 0; this.tMorso = 0; if (this.equip.has('casco')) q *= 0.8; this.lento = 0.32; }
    if (this.corazza > 0 && tipo !== 'caduta') { const a = Math.min(this.corazza, q * 2 / 3); this.corazza -= a; q -= a; } this.vita -= q; this.tDanno = 0; this.colpito = Math.min(1, this.colpito + 0.35 + q * 0.012);
    const dx = x - p.x, dz = z - p.z, sr = Math.sin(this.r), cr = Math.cos(this.r); if (Math.abs(dx) + Math.abs(dz) > 0.05) { const av = -dx * sr - dz * cr, la = dx * cr - dz * sr; this.botta = 1; this.post?.mFin.uniforms.uBotta.value.setX(Math.atan2(av, la)); this.mUrto.v += (la > 0 ? -1 : 1) * Math.min(1.6, 0.5 + q * 0.03); }
    if (this.vita <= 0) { this.vita = 0; p.vivo = false; this.tMorte = 0; this.basso = false; this.causa = tipo; this.ev_('morto', tipo, x, z); } else this.ev_('ferito', q, tipo, x, z); return q;
  }
  cura(q) { this.vita = Math.min(100, this.vita + q); }
  // direzione di un punto rispetto allo sguardo, in radianti: 0 davanti, positivo a destra
  angolo(x, z) { const dx = x - this.p.x, dz = z - this.p.z, sr = Math.sin(this.r), cr = Math.cos(this.r); return Math.atan2(dx * cr - dz * sr, -dx * sr - dz * cr); }
}
