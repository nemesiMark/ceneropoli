// Il portamento degli zombie: postura propria di ognuno, testa e braccia molli, piedi fermi a terra, morsi, spasmi, uscita dal suolo.
// js/zombie.js decide che cosa fa uno zombie. Qui si decide come lo fa il corpo: si parte dal movimento registrato e lo si guasta.
// Spazio del corpo: x a sinistra, y in alto, z in avanti, piedi a zero. lato: 1 sinistra, −1 destra.
import { mq, gv, PADRE } from './corpi.js';
import { distendi, arti } from './strisciare.js';
import { SCOSTO } from './vedette.js';
const TAU = Math.PI * 2, { sin, cos, sqrt, abs, min, max, hypot } = Math;
export const lim = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const onda = (t) => 0.62 * sin(t) + 0.38 * sin(t * 1.73 + 1.3); // rumore liscio tra −1 e 1
export const VICINO = 34; // metri: più lontano niente molle e niente appoggio dei piedi

// Attacchi: durata in secondi (a velocità 1) e momento del colpo (0–1). Ogni tipo di zombie ha i suoi.
export const ATTI = {
  morso: { durata: 1.08, picco: 0.5 }, ghermita: { durata: 0.95, picco: 0.5 }, graffioS: { durata: 0.86, picco: 0.52 }, graffioD: { durata: 0.86, picco: 0.52 },
  schianto: { durata: 1.1, picco: 0.56 }, spazzataS: { durata: 0.98, picco: 0.52 }, spazzataD: { durata: 0.98, picco: 0.52 },
  terraS: { durata: 0.98, picco: 0.5 }, terraD: { durata: 0.98, picco: 0.5 }, sputo: { durata: 1, picco: 0.44 },
};
export const attacchi = (z) => (z.terra ? ['terraS', 'terraD'] : z.T.capo ? ['schianto', 'spazzataS', 'spazzataD'] : z.tipo === 'corridore' ? ['graffioS', 'graffioD', 'ghermita', 'morso'] : ['morso', 'morso', 'ghermita', 'graffioS', 'graffioD']);

// quanto valgono le braccia registrate in ogni movimento: nelle camminate «Zombie» stanno tese in avanti come in un cartone, e non si usano
const REGISTRATE = { cammina: 0, corre: 0, scatta: 0, fermo: 0, scattaRapace: 0.1, cieco: 0.3, fermoUbriaco: 0.4, scattaCurvo: 0.55, scattaZoppo: 0.55 };
export const usa = (c) => (c.br ??= REGISTRATE[c.nome.replace(/[12345]s?$/, '')] ?? 0.6);
const TRONCO = [0.15, 0.16, 0.15, 0.135, 0.15, 0.25, 0.165, 0.2]; // mezza larghezza del tronco di ogni corpo: le braccia non ci entrano

// ---------------------------------------------------------------- il carattere: si sceglie alla nascita e non cambia più
function arto(f, R, tipo) { // un braccio: molle, ad artiglio, rattrappito
  const u = R(), corre = tipo === 'corridore', grosso = tipo === 'gonfio' || tipo === 'colosso';
  const b = u < (corre ? 0.3 : 0.5) ? { fuori: f(0.05, 0.17), avanti: f(0, 0.24), gomito: f(0.1, 0.42), ton: f(0.03, 0.16), polso: f(0.2, 0.75), gira: f(0.5, 1.3) } : u < 0.84 ? { fuori: f(0.1, 0.32), avanti: f(0.1, 0.5), gomito: f(0.5, 1.2), ton: f(0.2, 0.42), polso: f(-0.25, 0.5), gira: f(0.7, 1.5) } : { fuori: f(0.16, 0.34), avanti: f(0.2, 0.55), gomito: f(1.35, 1.95), ton: f(0.4, 0.6), polso: f(0.7, 1.15), gira: f(0.2, 0.9) };
  if (grosso) { b.fuori += tipo === 'gonfio' ? 0.3 : 0.2; b.gomito = min(b.gomito, 0.9); } if (tipo === 'corazzato') { b.fuori += 0.06; b.ton = max(b.ton, 0.3); } b.zona = corre ? f(4.5, 8) : f(2.4, 6.5); b.s = f(0, 20); return b;
}
export function carattere(z, R) {
  const f = (a, b) => a + R() * (b - a), t = z.tipo, corre = t === 'corridore', capo = t === 'colosso', duro = t === 'corazzato' || capo, q = duro ? 0.55 : t === 'gonfio' ? 0.7 : 1, segno = () => (R() < 0.5 ? -1 : 1), sbieco = segno();
  z.m = {
    gobba: (corre ? f(0.1, 0.42) : f(0.06, 0.5)) * q, collo: f(0.02, 0.34) * q, capo: f(-0.16, 0.26), storta: sbieco * (R() < 0.7 ? f(0.12, 0.5) : f(0, 0.12)) * q, volta: f(-0.22, 0.22) * q, spalla: (R() < 0.7 ? sbieco : -sbieco) * f(0.03, 0.19) * q, torce: f(-0.26, 0.26) * q, ondeggia: (corre ? f(0.02, 0.06) : f(0.04, 0.13)) * (capo ? 1.2 : 1), piega: corre ? f(0, 0.03) : f(0, 0.045),
    piedi: [f(-0.12, 0.45) * (R() < 0.75 ? 0.6 : 1.5), f(-0.12, 0.45) * (R() < 0.75 ? 0.6 : 1.5)], lasca: duro ? f(0.5, 0.7) : f(0.75, 1.25), mandibola: f(0.04, 0.24) * (R() < 0.3 ? 1.6 : 1), braccia: [arto(f, R, t), arto(f, R, t)],
    t: f(0, 60), spasmo: f(0.5, 5), scatto: f(3, 9), barcolla: 0, passo: 1, cede: 0, vCede: 0, peso: 1, tuffo: 0, tiene: [0, 0], al: [0, 0], bo: 0, vBo: 0, piano: 0,
    p: new Float32Array(18), v: new Float32Array(18), q: new Float32Array(18), cern: new Float32Array(6), pie: [0, 0], vive: false, // sei masse: petto, testa, gomito e polso sinistri, gomito e polso destri
    te: [{ fermo: false, x: 0, z: 0, r: 0, ex: 0, ez: 0, er: 0, y: 0, k: 1, su: 0 }, { fermo: false, x: 0, z: 0, r: 0, ex: 0, ez: 0, er: 0, y: 0, k: 1, su: 0 }],
  };
  z.kb = new Float32Array(20).fill(1); z.kb[4] = z.kb[5] = f(0.95, 1.06); z.kb[9] = z.kb[13] = f(0.98, 1.12); // testa e mani un poco diverse
}

// ---------------------------------------------------------------- quando e quanto: il ritmo del passo, gli spasmi
export function ritmo(z, dt) { // moltiplica la velocità: in media 1. Chi cammina esita, inciampa, riparte
  const m = z.m; if (z.terra) { const c = cos(z.fase * TAU); return 0.5 + 1.5 * c * c; } // chi striscia avanza a strattoni, quando le braccia tirano
  if (z.T.capo) return 1; const corre = z.tipo === 'corridore'; m.scatto -= dt; if (m.scatto < 0) { m.barcolla = 1; m.scatto = corre ? 5 + 7 * abs(onda(m.t * 3)) : 3 + 8 * abs(onda(m.t * 3)); const s = onda(m.t * 9) < 0 ? -1 : 1; urta(m, 0, s * cos(z.r) * 1.6, 0, -s * sin(z.r) * 1.6); urta(m, 1, s * cos(z.r) * 2.2, 0, -s * sin(z.r) * 2.2); }
  let k = 1 + (corre ? 0.1 : 0.26) * onda(m.t * 1.3); if (m.barcolla > 0) { m.barcolla = max(0, m.barcolla - dt / (corre ? 0.7 : 1.15)); const q = 1 - m.barcolla; k *= q < 0.4 ? mix(1, corre ? 0.7 : 0.3, sin(q / 0.4 * Math.PI)) : 1 + (corre ? 0.18 : 0.42) * sin((q - 0.4) / 0.6 * Math.PI); } return k * (1 - 0.45 * min(1, m.cede * 5));
}
const urta = (m, i, x, y, z) => { const v = m.v, o = i * 3; v[o] += x; v[o + 1] += y; v[o + 2] += z; };
// un colpo ricevuto: la parte colpita scatta via e il resto la segue
export function sussulta(z, zona, osso, dx, dy, dz, q) { // q: forza 0–1
  const m = z.m, k = q * (z.T.capo ? 0.35 : 1); if (zona === 'testa') { urta(m, 1, dx * (3 + 6 * k), 1 + dy, dz * (3 + 6 * k)); urta(m, 0, dx * 1.6 * k, 0, dz * 1.6 * k); m.vBo += 5 * k; } else if (zona === 'braccio') { const s = osso < 10 ? 2 : 4; urta(m, s, dx * 4.5, 1.2, dz * 4.5); urta(m, s + 1, dx * 7, 2, dz * 7); urta(m, 0, dx * 1.2 * k, 0, dz * 1.2 * k); m.tuffo += (osso < 10 ? 1 : -1) * 0.25 * k; } else if (zona === 'gamba') { m.vCede = min(2.2, m.vCede + 0.9 + 1.6 * k); urta(m, 0, dx * 0.8, 0, dz * 0.8); } else { urta(m, 0, dx * (0.9 + 3.6 * k), 0, dz * (0.9 + 3.6 * k)); urta(m, 1, -dx * 1.4 * k, 0, -dz * 1.4 * k); for (const s of [2, 3, 4, 5]) urta(m, s, -dx * 1.2 * k, 0.4, -dz * 1.2 * k); m.tuffo += (onda(m.t * 7) < 0 ? -1 : 1) * 0.3 * k; }
}

// ---------------------------------------------------------------- attrezzi
const Q1 = new Float32Array(4), Q2 = new Float32Array(4), Q3 = new Float32Array(4), V = new Float32Array(3), B1 = new Float32Array(3), B2 = new Float32Array(3), DU = new Float32Array(3), DF = new Float32Array(3), DM = new Float32Array(3), FL = new Float32Array(3), HH = new Float32Array(3), PA = new Float32Array(3), S0 = new Float32Array(3);
export const asse = (o, x, y, z, a) => { const s = sin(a / 2); o[0] = x * s; o[1] = y * s; o[2] = z * s; o[3] = cos(a / 2); };
export function eulero(o, x, y, z) { const a = sin(x / 2), b = cos(x / 2), c = sin(y / 2), d = cos(y / 2), e = sin(z / 2), f = cos(z / 2); o[0] = a * d * f + b * c * e; o[1] = b * c * f - a * d * e; o[2] = b * d * e - a * c * f; o[3] = b * d * f + a * c * e; } // prima z, poi x, poi y
export const unita = (o) => { const l = hypot(o[0], o[1], o[2]); if (l < 1e-6) return 0; o[0] /= l; o[1] /= l; o[2] /= l; return l; };
export const croce = (o, a, b) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; };
export const perp = (o, d) => { const k = o[0] * d[0] + o[1] * d[1] + o[2] * d[2]; o[0] -= d[0] * k; o[1] -= d[1] * k; o[2] -= d[2] * k; return unita(o); };
function breve(o, ax, ay, az, bx, by, bz, t = 1) { // rotazione più corta da a a b (vettori unitari), fatta solo per la parte t
  let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, w = 1 + ax * bx + ay * by + az * bz; if (w < 1e-4) { x = 1; y = 0; z = 0; w = 0; } x *= t; y *= t; z *= t; const l = 1 / hypot(x, y, z, w); o[0] = x * l; o[1] = y * l; o[2] = z * l; o[3] = w * l;
}
export function terna(o, i, X, P, s) { // orientamento di un osso del braccio: asse lungo X, palmo (o cerniera) verso P. Nella posa neutra il braccio va lungo ±x e il palmo guarda −y
  const xx = X[0] * s, xy = X[1] * s, xz = X[2] * s, yx = -P[0], yy = -P[1], yz = -P[2], zx = xy * yz - xz * yy, zy = xz * yx - xx * yz, zz = xx * yy - xy * yx, t = xx + yy + zz; let a, b, c, d;
  if (t > 0) { const q = 0.5 / sqrt(t + 1); d = 0.25 / q; a = (yz - zy) * q; b = (zx - xz) * q; c = (xy - yx) * q; } else if (xx > yy && xx > zz) { const q = 2 * sqrt(1 + xx - yy - zz); d = (yz - zy) / q; a = 0.25 * q; b = (yx + xy) / q; c = (zx + xz) / q; } else if (yy > zz) { const q = 2 * sqrt(1 + yy - xx - zz); d = (zx - xz) / q; a = (yx + xy) / q; b = 0.25 * q; c = (zy + yz) / q; } else { const q = 2 * sqrt(1 + zz - xx - yy); d = (xy - yx) / q; a = (zx + xz) / q; b = (zy + yz) / q; c = 0.25 * q; }
  o[i] = a; o[i + 1] = b; o[i + 2] = c; o[i + 3] = d;
}
export const pm = (gs, b, q) => mq(gs, b * 4, q, 0, gs, b * 4), figlio = (v, O, P, i) => { const a = PADRE[i] * 3; gv(V, 0, O, PADRE[i] * 4, v.D[i * 3], v.D[i * 3 + 1], v.D[i * 3 + 2]); P[i * 3] = P[a] + V[0]; P[i * 3 + 1] = P[a + 1] + V[1]; P[i * 3 + 2] = P[a + 2] + V[2]; };
export const lungo = (v, i) => hypot(v.D[i * 3], v.D[i * 3 + 1], v.D[i * 3 + 2]);
// massa legata con una molla a un punto che si muove: k rigidezza, c freno, g peso. Il calcolo è implicito: non scoppia mai
function massa(m, i, tx, ty, tz, k, c, g, dt) {
  const o = i * 3, { p, v, q } = m, d = 1 / (1 + dt * c + dt * dt * k), f = c * 0.92 / dt, a = v[o], b = v[o + 1], e = v[o + 2]; let x = (a + dt * (k * (tx - p[o]) + f * (tx - q[o]))) * d, y = (b + dt * (k * (ty - p[o + 1]) + f * (ty - q[o + 1]) - g)) * d, z = (e + dt * (k * (tz - p[o + 2]) + f * (tz - q[o + 2]))) * d;
  const l = hypot(x, y, z); if (l > 13) { x *= 13 / l; y *= 13 / l; z *= 13 / l; } q[o] = tx; q[o + 1] = ty; q[o + 2] = tz; P0[o] = p[o]; P0[o + 1] = p[o + 1]; P0[o + 2] = p[o + 2]; p[o] += x * dt; p[o + 1] += y * dt; p[o + 2] += z * dt;
}
const P0 = new Float32Array(18), fine = (m, i, dt) => { const o = i * 3; for (let k = o; k < o + 3; k++) m.v[k] = (m.p[k] - P0[k]) / dt; };
const sfera = (p, o, bx, by, bz, r) => { const x = p[o] - bx, y = p[o + 1] - by, z = p[o + 2] - bz, l = r / (hypot(x, y, z) || 1e-5); p[o] = bx + x * l; p[o + 1] = by + y * l; p[o + 2] = bz + z * l; };
function fuori(p, o, a, b, r) { // allontana un punto dall'asse tra a e b (posizioni nel mondo)
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], t = lim(((p[o] - a[0]) * x + (p[o + 1] - a[1]) * y + (p[o + 2] - a[2]) * z) / (x * x + y * y + z * z || 1), 0, 1), dx = p[o] - a[0] - x * t, dy = p[o + 1] - a[1] - y * t, dz = p[o + 2] - a[2] - z * t, d = hypot(dx, dy, dz); if (d < r && d > 1e-4) { const s = r / d - 1; p[o] += dx * s; p[o + 1] += dy * s; p[o + 2] += dz * s; }
}

// ---------------------------------------------------------------- la schiena, prima di mettere in fila le ossa
// A: che cosa chiede l'azione del momento (attacco, uscita dal suolo, scavalcamento). Le braccia hanno un punto da raggiungere, un peso e una tensione
const A = { chino: 0, torce: 0, storto: 0, testa: 0, bocca: 0, avanti: 0, giu: 0, bacino: 0, m: [{ x: 0, y: 0, z: 0, w: 0, ton: 0, apre: 0 }, { x: 0, y: 0, z: 0, w: 0, ton: 0, apre: 0 }], gambe: 0, su: [0, 0], pie: 0, pp: [[0, 0, 0], [0, 0, 0]] };
function pulisci() { A.chino = A.torce = A.storto = A.testa = A.bocca = A.avanti = A.giu = A.bacino = A.gambe = A.pie = A.su[0] = A.su[1] = 0; for (const m of A.m) m.w = m.ton = m.apre = 0; }
export const chiave = (f, ...l) => { let i = 0; while (i < l.length - 2 && f > l[i + 2]) i += 2; if (i >= l.length - 2) return l[l.length - 1]; const t = lim((f - l[i]) / (l[i + 2] - l[i]), 0, 1); return mix(l[i + 1], l[i + 3], t * t * (3 - 2 * t)); }; // valori ai tempi dati, con passaggi dolci
const mano = (i, x, y, z, w, ton, apre = 0) => { const m = A.m[i]; m.x = x; m.y = y; m.z = z; m.w = w; m.ton = ton; m.apre = apre; };
function azione(z, g, d) { // riempie A. Le misure sono nello spazio del corpo, in metri prima della scala
  const k = z.scala, s = sin(z.r), c = cos(z.r), qx = (g.x - z.x) / k, qz = (g.z - z.z) / k, bx = lim(c * qx - s * qz, -0.8, 0.8), bz = lim(s * qx + c * qz, 0.35, 3), by = lim((g.y - z.y) / k + 1.38 / k, 0.4, 2.2);
  if (z.att && z.attW > 0) z.attU = z.att.clip; const nome = z.attU, w = z.attW * z.attW * (3 - 2 * z.attW);
  if (w > 0 && nome) {
    const f = min(1, z.attF), lato = nome.endsWith('S') ? 1 : -1, i = lato > 0 ? 0 : 1, a = 1 - i, fz = min(bz - 0.1, 0.78);
    if (nome === 'morso' || nome === 'ghermita') { // le mani partono larghe, si chiudono sulle spalle della preda e tirano; la testa scatta in avanti e morde
      const mo = nome === 'morso', pr = chiave(f, 0, 0, 0.26, 0, 0.46, 1, 0.8, 1, 1, 0.5), ri = mo ? 0 : 0.09, largo = chiave(f, 0, 0.3, 0.26, 0.44, 0.48, 0.17, 1, 0.24), alto = chiave(f, 0, 0, 0.26, 0.16, 0.48, 0.02, 0.8, -0.05, 1, -0.2), tira = chiave(f, 0.46, 0, 0.62, mo ? 0.24 : 0.12, 1, 0.1);
      for (let j = 0; j < 2; j++) { const l = j ? -1 : 1, q = lim(f - (j === (z.seme * 7 & 1) ? ri : 0), 0, 1), p = mo ? pr : chiave(q, 0, 0, 0.26, 0, 0.46, 1, 0.8, 1, 1, 0.5); mano(j, mix(l * largo, bx + l * largo, p), mix(1.38 + alto, by + alto, p), mix(0.34, fz + 0.06, p) - tira * p, w, 0.95, mo ? 0.3 : 0.5); }
      A.chino = w * chiave(f, 0, 0, 0.24, -0.2, 0.5, mo ? 0.4 : 0.24, 0.72, mo ? 0.34 : 0.2, 1, 0.08); A.testa = w * chiave(f, 0, 0, 0.26, -0.34, 0.5, 0.16, 0.6, mo ? -0.12 : 0.02, 0.68, 0.2, 1, 0); A.bocca = w * (mo ? chiave(f, 0, 0.12, 0.3, 0.54, 0.5, 0.56, 0.58, 0.04, 0.66, 0.34, 0.74, 0.05, 1, 0.2) : chiave(f, 0, 0.1, 0.4, 0.46, 1, 0.2)); A.avanti = w * chiave(f, 0, 0, 0.26, -0.07, 0.5, mo ? 0.17 : 0.1, 0.8, 0.1, 1, 0); A.torce = w * chiave(f, 0, 0, 0.26, 0.12 * (z.seme * 3 & 1 ? 1 : -1), 0.52, -0.14 * (z.seme * 3 & 1 ? 1 : -1), 1, 0); A.bacino = w * chiave(f, 0, 0, 0.26, 0.05, 0.5, 0.02, 1, 0);
    } else if (nome.startsWith('graffio') || nome.startsWith('spazzata')) { // un braccio si carica dietro la spalla e cala di traverso; l'altro cerca un appiglio
      const g_ = nome[0] === 's', p1 = chiave(f, 0, 0, 0.34, 1), p2 = chiave(f, 0.34, 0, 0.56, 1), p3 = chiave(f, 0.56, 0, 1, 1), X = mix(mix(lato * 0.34, lato * (g_ ? 0.72 : 0.5), p1), mix(bx - lato * 0.3, lato * 0.16, p3), p2), Y = mix(mix(1.2, g_ ? 1.42 : 1.68, p1), mix(by - (g_ ? 0.12 : 0.24), 0.95, p3), p2), Z = mix(mix(0.3, -0.06, p1), mix(fz, 0.36, p3), p2) + sin(p2 * Math.PI) * 0.2;
      mano(i, X, Y, Z, w, 1, 0.5); mano(a, -lato * chiave(f, 0, 0.26, 0.34, 0.2, 0.6, 0.34), 1.2, chiave(f, 0, 0.3, 0.3, 0.5, 0.6, 0.12, 1, 0.2), w * 0.75, 0.5, 0.3);
      A.torce = w * lato * chiave(f, 0, 0, 0.32, g_ ? 0.75 : 0.5, 0.58, g_ ? -0.7 : -0.5, 1, -0.1); A.chino = w * chiave(f, 0, 0, 0.32, -0.12, 0.58, 0.3, 1, 0.06); A.storto = -w * lato * chiave(f, 0, 0, 0.32, 0.12, 0.58, -0.14, 1, 0); A.testa = w * chiave(f, 0, 0, 0.32, -0.16, 0.56, 0.1, 1, 0); A.bocca = w * chiave(f, 0, 0.1, 0.34, 0.48, 0.7, 0.4, 1, 0.12); A.avanti = w * chiave(f, 0, 0, 0.32, -0.06, 0.56, 0.12, 1, 0); A.bacino = w * chiave(f, 0, 0, 0.32, 0.03, 0.56, 0.07, 1, 0);
    } else if (nome === 'schianto') { // il colosso alza le due braccia e le cala insieme
      const p1 = chiave(f, 0, 0, 0.36, 1), p2 = chiave(f, 0.4, 0, 0.58, 1), p3 = chiave(f, 0.7, 0, 1, 1); for (let j = 0; j < 2; j++) { const l = j ? -1 : 1; mano(j, l * mix(mix(0.4, 0.3, p1), 0.16, p2), mix(mix(1.1, 2.02, p1), mix(by * 0.8, 0.95, p3), p2), mix(mix(0.25, -0.06, p1), mix(fz + 0.05, 0.3, p3), p2) + sin(p2 * Math.PI) * 0.26, w, 1, 0.1); }
      A.chino = w * chiave(f, 0, 0, 0.38, -0.36, 0.58, 0.58, 0.72, 0.52, 1, 0.1); A.testa = w * chiave(f, 0, 0, 0.36, -0.2, 0.58, -0.12, 1, 0); A.bocca = w * chiave(f, 0, 0.1, 0.3, 0.5, 0.75, 0.45, 1, 0.12); A.bacino = w * chiave(f, 0, 0, 0.36, 0, 0.58, 0.14, 1, 0); A.avanti = w * chiave(f, 0, 0, 0.36, -0.08, 0.58, 0.14, 1, 0);
    } else if (nome === 'sputo') { A.chino = w * chiave(f, 0, 0, 0.3, -0.26, 0.46, 0.4, 0.7, 0.32, 1, 0); A.testa = w * chiave(f, 0, 0, 0.3, -0.5, 0.45, 0.06, 0.7, -0.05, 1, 0); A.bocca = w * chiave(f, 0, 0.05, 0.34, 0.2, 0.43, 0.6, 0.75, 0.5, 1, 0.1); A.avanti = w * chiave(f, 0, 0, 0.3, -0.05, 0.46, 0.09, 1, 0); for (let j = 0; j < 2; j++) { const l = j ? -1 : 1, p = chiave(f, 0.28, 0, 0.48, 1); mano(j, l * mix(0.3, 0.44, p), mix(1.05, 0.95, p), mix(0.3, -0.12, p), w * 0.7, 0.6, 0.4); }
    } else if (nome.startsWith('terra')) { const p1 = chiave(f, 0, 0, 0.32, 1), p2 = chiave(f, 0.32, 0, 0.54, 1), p3 = chiave(f, 0.6, 0, 1, 1); mano(i, mix(mix(lato * 0.26, lato * 0.3, p1), mix(bx * 0.5, lato * 0.2, p3), p2), mix(mix(0.05, 0.62, p1), mix(0.35, 0.05, p3), p2), mix(mix(0.42, 0.35, p1), mix(0.72, 0.5, p3), p2), w, 1, 0.5); A.chino = -w * chiave(f, 0, 0.05, 0.34, 0.3, 0.56, 0.14, 1, 0); A.testa = -w * chiave(f, 0, 0.1, 0.34, 0.34, 0.6, 0.12, 1, 0.1); A.bocca = w * chiave(f, 0, 0.1, 0.4, 0.55, 0.56, 0.5, 0.64, 0.05, 1, 0.2); A.torce = w * lato * chiave(f, 0, 0, 0.34, 0.2, 0.56, -0.24, 1, 0); A.avanti = w * chiave(f, 0, 0, 0.34, -0.05, 0.54, 0.16, 1, 0); }
  }
  if (z.stato === 'esce' && !z.terra) { // prima le mani cercano l'aria, poi si puntano a terra, tirano fuori il petto e infine le gambe
    const f = min(1, z.t / z.durEsce), su = chiave(f, 0, -1.92, 0.14, -1.62, 0.32, -1.5, 0.46, -1.12, 0.58, -1.02, 0.74, -0.52, 0.86, -0.4, 1, 0), punta = ss(0.24, 0.38, f), via = ss(0.8, 0.98, f), sm = onda(z.m.t * 5) * 0.05; A.giu = su; A.gambe = ss(0.6, 0.78, f); A.chino = chiave(f, 0, -0.1, 0.3, 0, 0.46, 0.55, 0.62, 0.42, 0.78, 0.72, 1, 0); A.testa = chiave(f, 0, -0.5, 0.34, -0.35, 0.6, -0.55, 0.8, -0.4, 1, 0); A.torce = 0.2 * sin(f * 11) * (1 - via); A.bocca = 0.3 * (1 - via);
    for (let j = 0; j < 2; j++) { const l = j ? -1 : 1, q = j === (z.seme * 5 & 1) ? 0.07 : 0, p = ss(0.24 + q, 0.38 + q, f); mano(j, l * mix(0.2 + sm, 0.36, p), mix(1.98 + sm * 2, 0.05 - su, p), mix(0.12 - sm, 0.4, p), 1 - ss(0.78 + q, 0.95, f), 0.85, mix(0.5, 1, p)); } A.su[z.seme * 5 & 1] = 0.16 * sin(ss(0.72, 0.98, f) * Math.PI) * (punta ? 1 : 0);
  }
  if (z.stato === 'scala' && !z.terra) { // mani e piedi passano da un piolo a quello due più su, in croce; sopra il piano le mani tengono i montanti
    const T = z.torre.T, p = T.passo, e = 1 - ss(T.alto - 0.1, T.alto + 0.5, z.q), av = (h) => (SCOSTO + (h - z.q) * (T.zp - T.zc) / T.alto) / k; A.chino = 0.1 * e; A.testa = -0.25 * e; A.bacino = 0.06 * e; A.pie = e;
    for (let j = 0; j < 2; j++) {
      const l = j ? -1 : 1, f = (z.q - p / 2) / (2 * p) + j / 2, n = Math.floor(f), s_ = ss(0.58, 1, f - n), h = min((2 * (n + s_) + 6 - j) * p, T.alto + 0.86); mano(j, l * (h > T.alto ? 0.23 : 0.17), (h - z.q) / k, av(h) - 0.1 * sin(s_ * Math.PI), e, 1, 0.8);
      const f2 = z.q / (2 * p) + (1 - j) / 2, n2 = Math.floor(f2), s2 = ss(0.58, 1, f2 - n2), h2 = max(0, (2 * (n2 + s2) + j) * p), q = A.pp[j]; q[0] = l * 0.1; q[1] = (h2 - z.q) / k + z.v.J[(j ? 19 : 16) * 3 + 1]; q[2] = av(h2) - 0.13 - 0.08 * sin(s2 * Math.PI);
    }
  }
  if (z.stato === 'scavalca' && !z.terra) { // le mani si appoggiano sull'ostacolo, le gambe passano una alla volta
    const f = min(1, z.t / z.dur), w1 = ss(0, 0.16, f) * (1 - ss(0.6, 0.86, f)), h = (z.sy + z.presa - z.y) / k, av = lim(mix(0.55, -0.35, f), -0.3, 0.6); for (let j = 0; j < 2; j++) mano(j, (j ? -1 : 1) * 0.27, max(0.35, h), av, w1, 0.85, 1); A.su[0] = 0.5 * ss(0.1, 0.36, f) * (1 - ss(0.58, 0.84, f)); A.su[1] = 0.5 * ss(0.3, 0.55, f) * (1 - ss(0.76, 0.98, f)); A.gambe = 0;
  }
}

// ---------------------------------------------------------------- la posa intera. gs: posa del movimento, pg: bacino, c: movimento, bs: altezza d'appoggio. O, P: ossa nello spazio del corpo
export function atteggia(z, C, gs, pg, c, bs, br, O, P, dt, v, g, d, F) {
  const m = z.m, V_ = z.v, k = z.scala, vicino = d < VICINO && dt < 0.09 && dt > 0, terra = z.terra, cs = cos(z.r), sn = sin(z.r); m.t += dt; const t = m.t, fuoco = z.fuoco > 0 ? 1 : 0, agita = fuoco || (z.scossa > 0 ? 1 : 0); pulisci(); azione(z, g, d);
  // spasmi: la testa scatta di lato, una spalla si contrae
  m.spasmo -= dt; if (m.spasmo < 0) { m.spasmo = agita ? 0.12 + 0.2 * abs(onda(t * 13)) : 1.2 + 5 * abs(onda(t * 3.7)); const a = onda(t * 5.1) * 3 + 1, q = (agita ? 3 : 2.1) * m.lasca; urta(m, 1, sin(a) * q, 0.3, cos(a) * q); if (onda(t * 8) > 0.1) urta(m, onda(t * 11) > 0 ? 3 : 5, sin(a + 1) * 3, 1.4, cos(a + 1) * 3); if (!agita && onda(t * 6.3) > 0.55) m.storta = lim(-m.storta * 0.8 + 0.2 * onda(t * 2), -0.5, 0.5); }
  // sguardo verso la preda
  let ay = 0, ax = 0; if (z.visto !== false && d < 26) { ay = lim(ango(Math.atan2(g.x - z.x, g.z - z.z) - z.r), -0.95, 0.95); ax = lim(Math.atan2((z.P[13] || z.y + 1.5 * k) + 0.1 - (g.y + 1.5), max(0.8, d)), -0.75, 0.6); } const kg = min(1, dt * 4.5); z.gy = (z.gy || 0) + (ay - (z.gy || 0)) * kg; z.gx = (z.gx || 0) + (ax - (z.gx || 0)) * kg;
  // braccia che si alzano verso la preda vicina, ognuna per conto suo
  for (let i = 0; i < 2; i++) { const b = m.braccia[i], vuole = !terra && g.vivo && z.stato === 'insegue' && z.vista !== false && !(z.stordito > 0) ? ss(b.zona, b.zona * 0.45, d) * (0.72 + 0.28 * onda(t * 1.9 + b.s)) : 0; m.al[i] += (vuole - m.al[i]) * min(1, dt * (vuole > m.al[i] ? 2.6 : 1.8)); }
  // il passo sposta il peso da un piede all'altro
  const fp = (z.fase - (c.sx ?? 0.25)) * TAU, mosso = terra ? 0 : (1 - (z.quieto || 0)), dondola = -m.ondeggia * (cos(fp) * mosso + 0.55 * onda(t * 1.15) * (1 - mosso)), len = 0.06 * onda(t * 0.9 + z.seme) + agita * 0.12 * onda(t * 17), alza = (m.al[0] + m.al[1]) * 0.5, tw = (m.al[1] - m.al[0]) * 0.16;
  if (terra) distendi(z, gs, pg, A, dt, d, g, F, vicino);
  else {
    const go = m.gobba * (1 - 0.4 * alza) + len * 0.6, to = m.torce * (1 - 0.5 * alza) + A.torce + tw + m.tuffo, st = m.spalla + dondola + A.storto, ch = A.chino + (z.inclina || 0) * 0.55;
    eulero(Q1, ch * 0.3 + (z.inclina || 0) * 0.25, A.torce * 0.3, -dondola * 0.25); pm(gs, 0, Q1); eulero(Q1, go * 0.45 + ch * 0.6, to * 0.45, st * 0.5); pm(gs, 1, Q1); eulero(Q1, go + ch, to, st); pm(gs, 2, Q1);
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, su = max(m.al[i], A.m[i].w * ss(1.1, 1.75, A.m[i].y)) * 0.2 + 0.05 * onda(t * 0.8 + i * 9); eulero(Q1, go + ch, to - s * 0.12 * max(m.al[i], A.m[i].w), st + s * su); pm(gs, i ? 9 : 5, Q1); }
    eulero(Q1, go * 0.85 + m.collo + ch * 0.55 + z.gx * 0.3, to * 0.5 + z.gy * 0.35 + m.volta * 0.5, m.storta * 0.45 + st * 0.4); pm(gs, 3, Q1); eulero(Q1, m.capo * (1 - alza) + len + A.testa + z.gx * 0.75 - 0.12 * alza, z.gy * 0.8 + m.volta + 0.13 * onda(t * 0.67 + 3), m.storta + 0.1 * onda(t * 0.83)); pm(gs, 4, Q1);
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, a = i ? 16 : 13, q = m.piedi[i] * s; asse(Q1, 0, 1, 0, q * 0.35); pm(gs, a, Q1); asse(Q1, 0, 1, 0, q * 0.7); pm(gs, a + 1, Q1); asse(Q1, 0, 1, 0, q); pm(gs, a + 2, Q1); }
  }
  m.tuffo *= Math.exp(-dt * 6);
  // il petto resta indietro e poi raggiunge il bacino
  if (!vicino) m.vive = false; const nuovo = vicino && !m.vive, base = (o, x, y, z_) => { o[0] = z.x + (cs * x + sn * z_) * k; o[1] = z.y + (y + A.giu) * k; o[2] = z.z + (cs * z_ - sn * x) * k; }, corpo = (o, x, y, z_) => { o[0] = cs * x - sn * z_; o[1] = y; o[2] = sn * x + cs * z_; }; // nel mondo e, per le direzioni, ritorno nel corpo
  const PB = pg[0] * V_.k, PC = pg[1] * V_.k + bs, PD = pg[2] * V_.k + A.avanti; if (vicino && !terra) {
    let x = PB, y = PC, w = PD; for (let i = 0; i < 3; i++) { const o = i * 4, l = 1 / hypot(gs[o], gs[o + 1], gs[o + 2], gs[o + 3]); for (let e = 0; e < 4; e++) Q2[e] = gs[o + e] * l; mq(Q2, 0, Q2, 0, V_.A, o); gv(V, 0, Q2, 0, V_.D[(i + 1) * 3], V_.D[(i + 1) * 3 + 1], V_.D[(i + 1) * 3 + 2]); x += V[0]; y += V[1]; w += V[2]; }
    base(B1, PB, PC, PD); base(B2, x, y, w); const L = hypot(B2[0] - B1[0], B2[1] - B1[1], B2[2] - B1[2]); if (nuovo) { m.p[0] = m.q[0] = B2[0]; m.p[1] = m.q[1] = B2[1]; m.p[2] = m.q[2] = B2[2]; m.v[0] = m.v[2] = m.v[1] = 0; }
    if (hypot(m.p[0] - B2[0], m.p[1] - B2[1], m.p[2] - B2[2]) > 0.9 * k) { m.p[0] = B2[0]; m.p[1] = B2[1]; m.p[2] = B2[2]; m.q.set(B2, 0); m.v[0] = m.v[1] = m.v[2] = 0; } const rig = z.T.capo ? 150 : 210 / m.lasca; massa(m, 0, B2[0], B2[1], B2[2], rig, sqrt(rig) * 0.62, 0, dt); sfera(m.p, 0, B1[0], B1[1], B1[2], L); fine(m, 0, dt);
    corpo(DU, B2[0] - B1[0], B2[1] - B1[1], B2[2] - B1[2]); unita(DU); corpo(DF, m.p[0] - B1[0], m.p[1] - B1[1], m.p[2] - B1[2]); unita(DF); breve(Q1, DU[0], DU[1], DU[2], DF[0], DF[1], DF[2]); const an = 2 * Math.acos(min(1, abs(Q1[3]))), li = an > 0.55 ? 0.55 / an : 1; for (const [b, q] of SCHIENA) { breve(Q1, DU[0], DU[1], DU[2], DF[0], DF[1], DF[2], q * li); pm(gs, b, Q1); }
  }
  pg[2] += A.avanti / V_.k; C.fk(V_, gs, pg, O, P, bs); if (m.piega && !terra) for (let i = 0; i < 14; i++) P[i * 3 + 1] -= m.piega; if (m.piega && !terra) for (const i of [14, 15, 17, 18]) P[i * 3 + 1] -= m.piega; // le caviglie restano dove sono: le ginocchia si piegano
  // la testa ciondola
  if (vicino) {
    gv(V, 0, O, 16, 0, 0.21, 0.02); base(B1, P[9], P[10], P[11]); base(B2, P[12] + V[0], P[13] + V[1], P[14] + V[2]); const L = hypot(B2[0] - B1[0], B2[1] - B1[1], B2[2] - B1[2]); if (nuovo || hypot(m.p[3] - B2[0], m.p[4] - B2[1], m.p[5] - B2[2]) > 1.1 * k) { m.p.set(B2, 3); m.q.set(B2, 3); m.v[3] = m.v[4] = m.v[5] = 0; } const rig = (z.att ? 420 : 170) / m.lasca; massa(m, 1, B2[0], B2[1], B2[2], rig, sqrt(rig) * (z.att ? 0.9 : 0.36), 0, dt); sfera(m.p, 3, B1[0], B1[1], B1[2], L); fine(m, 1, dt);
    corpo(DU, B2[0] - B1[0], B2[1] - B1[1], B2[2] - B1[2]); unita(DU); corpo(DF, m.p[3] - B1[0], m.p[4] - B1[1], m.p[5] - B1[2]); unita(DF); breve(Q1, DU[0], DU[1], DU[2], DF[0], DF[1], DF[2]); const an = 2 * Math.acos(min(1, abs(Q1[3]))), li = an > 0.7 ? 0.7 / an : 1; breve(Q1, DU[0], DU[1], DU[2], DF[0], DF[1], DF[2], 0.55 * li); mq(O, 12, Q1, 0, O, 12); figlio(V_, O, P, 4); breve(Q1, DU[0], DU[1], DU[2], DF[0], DF[1], DF[2], 1.35 * li); mq(O, 16, Q1, 0, O, 16); mq(O, 20, Q1, 0, O, 20); figlio(V_, O, P, 5);
  }
  // mandibola: pende, si apre nei versi, sbatte quando morde
  const apre = m.mandibola + 0.07 * alza + 0.03 * onda(t * 1.6) + min(0.5, (z.bocca || 0) * 0.52) * (0.85 + 0.15 * sin(t * 21)) + A.bocca + fuoco * 0.25; if (vicino) { const k_ = 520; m.vBo = (m.vBo + dt * k_ * (apre - m.bo)) / (1 + dt * 17 + dt * dt * k_); m.bo = lim(m.bo + m.vBo * dt, 0, 0.62); } else m.bo = min(apre, 0.6); asse(Q1, 1, 0, 0, m.bo); mq(O, 20, O, 16, Q1, 0);
  if (!terra) { for (let i = 0; i < 2; i++) braccio(z, m, i, gs, br, O, P, dt, vicino, nuovo, base, corpo, g, d, fuoco); gambe(z, m, c, O, P, dt, vicino, nuovo, cs, sn, F, d); } else if (vicino) arti(z, gs, O, P, A, dt, F); m.vive = vicino; return A.giu;
}
const SCHIENA = [[1, 0.45], [2, 1], [5, 1], [9, 1], [3, 0.6], [4, 0.35]];
export const ango = (a) => a - TAU * Math.round(a / TAU);

// ---------------------------------------------------------------- un braccio: verso dove va, la molla, le ossa
function braccio(z, m, i, gs, br, O, P, dt, vicino, nuovo, base, corpo, g, d, fuoco) {
  const s = i ? -1 : 1, a = i ? 11 : 7, s4 = (i ? 10 : 6) * 4, b = m.braccia[i], V_ = z.v, k = z.scala, t = m.t, Lu = lungo(V_, a + 1), Lf = lungo(V_, a + 2), at = A.m[i], w = at.w, al = m.al[i] * (1 - w); if (z.persi & (1 << a)) return; S0[0] = P[a * 3]; S0[1] = P[a * 3 + 1]; S0[2] = P[a * 3 + 2];
  // a riposo: pende dalla spalla, un poco avanti, con il gomito piegato quanto vuole il suo carattere
  const corre = z.tipo === 'corridore' ? min(1, z.v0 / 3) : 0, av = b.avanti + 0.09 * onda(t * 0.7 + b.s) + corre * 0.34 * sin((z.fase + (i ? 0.5 : 0)) * TAU), fu = b.fuori + 0.04 * onda(t * 0.9 + b.s) + corre * 0.12 + fuoco * 0.7, go = b.gomito + 0.1 * onda(t * 1.1 + b.s) + corre * 0.35 + fuoco * 0.6 * onda(t * 9 + b.s); DU[0] = s * sin(fu); DU[1] = -cos(fu) * cos(av); DU[2] = cos(fu) * sin(av); FL[0] = -s * 0.32; FL[1] = 0; FL[2] = 1; perp(FL, DU); for (let e = 0; e < 3; e++) DF[e] = DU[e] * cos(go) + FL[e] * sin(go);
  let polso = b.polso, gira = b.gira, ton = b.ton + corre * 0.12 + fuoco * 0.3;
  if (br > 0) { gv(DM, 0, gs, s4, s, 0, 0); unita(DM); for (let e = 0; e < 3; e++) DU[e] = mix(DU[e], DM[e], br); unita(DU); gv(DM, 0, gs, s4 + 4, s, 0, 0); unita(DM); for (let e = 0; e < 3; e++) DF[e] = mix(DF[e], DM[e], br * 0.8); unita(DF); ton = max(ton, 0.22 * br); }
  // verso la preda, e verso il punto che chiede l'azione
  if (al > 0.004) { const sr = sin(z.r), cr = cos(z.r), qx = (g.x - z.x) / k, qz = (g.z - z.z) / k, al2 = al * al * (3 - 2 * al), tx = lim(cr * qx - sr * qz, -0.9, 0.9) * 0.6 + s * (0.15 + 0.07 * onda(t * 1.7 + b.s)), tz = 1.2, ty = lim((g.y - z.y) / k + 1.3 / k, 0.5, 2) + 0.12 * onda(t * 1.4 + b.s * 2), q = (Lu + Lf) * (0.8 + 0.12 * onda(t * 2.3 + b.s)); DM[0] = tx - S0[0]; DM[1] = ty - S0[1]; DM[2] = tz - S0[2]; unita(DM); piega(DM, q, Lu, Lf, s, al2); polso = mix(polso, -0.3, al2); gira = mix(gira, 0.25, al2); ton = mix(ton, 0.42, al2); }
  if (w > 0) { DM[0] = at.x - S0[0]; DM[1] = at.y - S0[1]; DM[2] = at.z - S0[2]; const q = unita(DM); piega(DM, q, Lu, Lf, s, w); polso = mix(polso, -0.55 * at.apre, w); gira = mix(gira, 0.2, w); ton = mix(ton, at.ton, w); }
  if (vicino) {
    const e = 2 + i * 2, o = e * 3, p = m.p, n = o + 3; base(B1, S0[0], S0[1], S0[2]); base(B2, S0[0] + DU[0] * Lu, S0[1] + DU[1] * Lu, S0[2] + DU[2] * Lu); const lu = Lu * k, lf = Lf * k; HH.set(B2); base(PA, S0[0] + DU[0] * Lu + DF[0] * Lf, S0[1] + DU[1] * Lu + DF[1] * Lf, S0[2] + DU[2] * Lu + DF[2] * Lf); if (nuovo || hypot(p[o] - B1[0], p[o + 1] - B1[1], p[o + 2] - B1[2]) > lu * 3) { p.set(B2, o); m.q.set(B2, o); p.set(PA, n); m.q.set(PA, n); for (let c = o; c < o + 6; c++) m.v[c] = 0; }
    const t2 = ton * ton, r = mix(16, 640, t2), c = mix(1.7, 30, t2), pe = 9.8 * (1 - min(1, ton * 1.7)); massa(m, e, HH[0], HH[1], HH[2], r, c, pe, dt); massa(m, e + 1, PA[0], PA[1], PA[2], r * 0.8, c * 0.85, pe, dt);
    for (let h = 0; h < 2; h++) { sfera(p, o, B1[0], B1[1], B1[2], lu); const x = p[n] - p[o], y = p[n + 1] - p[o + 1], u = p[n + 2] - p[o + 2], l = hypot(x, y, u) || 1e-4, q = (l - lf) / l; p[o] += x * q * 0.3; p[o + 1] += y * q * 0.3; p[o + 2] += u * q * 0.3; p[n] -= x * q * 0.7; p[n + 1] -= y * q * 0.7; p[n + 2] -= u * q * 0.7; }
    { const rt = TRONCO[z.iv] * k; base(B2, P[0], P[1] - 0.06, P[2]); base(HH, P[6], P[7] + 0.02, P[8]); fuori(p, o, B2, HH, rt + 0.045); fuori(p, n, B2, HH, rt + 0.05); base(B2, P[(i ? 17 : 14) * 3], P[(i ? 17 : 14) * 3 + 1], P[(i ? 17 : 14) * 3 + 2]); base(HH, P[(i ? 18 : 15) * 3], P[(i ? 18 : 15) * 3 + 1], P[(i ? 18 : 15) * 3 + 2]); fuori(p, n, B2, HH, rt * 0.62 + 0.03); }
    sfera(p, o, B1[0], B1[1], B1[2], lu); // il gomito non si piega al contrario
    FL[0] = DF[0]; FL[1] = DF[1]; FL[2] = DF[2]; if (perp(FL, DU) < 0.05) { FL[0] = -s * 0.32; FL[1] = 0; FL[2] = 1; } corpo(DU, p[o] - B1[0], p[o + 1] - B1[1], p[o + 2] - B1[2]); unita(DU); if (perp(FL, DU) < 0.05) { FL[0] = 0; FL[1] = 0; FL[2] = 1; perp(FL, DU); } corpo(DF, p[n] - p[o], p[n + 1] - p[o + 1], p[n + 2] - p[o + 2]); unita(DF); gomito(m, i, nuovo, dt);
    const sr = sin(z.r), cr = cos(z.r); p[n] = p[o] + (cr * DF[0] + sr * DF[2]) * lf; p[n + 1] = p[o + 1] + DF[1] * lf; p[n + 2] = p[o + 2] + (cr * DF[2] - sr * DF[0]) * lf; fine(m, e, dt); fine(m, e + 1, dt);
  } else { FL[0] = DF[0]; FL[1] = DF[1]; FL[2] = DF[2]; if (perp(FL, DU) < 0.05) { FL[0] = -s * 0.32; FL[1] = 0; FL[2] = 1; perp(FL, DU); } gomito(m, i, nuovo, dt); }
  // ossa: la cerniera del gomito decide il verso del braccio, la mano gira con metà avambraccio
  croce(HH, DU, FL); for (let h = 0; h < 3; h++) PA[h] = HH[h] * s; terna(Q1, 0, DU, PA, s); mq(O, a * 4, Q1, 0, V_.A, a * 4); figlio(V_, O, P, a + 1);
  asse(Q2, DF[0], DF[1], DF[2], s * gira * 0.45); gv(B1, 0, Q2, 0, PA[0], PA[1], PA[2]); terna(Q1, 0, DF, B1, s); mq(O, a * 4 + 4, Q1, 0, V_.A, a * 4 + 4); figlio(V_, O, P, a + 2); asse(Q2, DF[0], DF[1], DF[2], s * gira); gv(B1, 0, Q2, 0, PA[0], PA[1], PA[2]); const cp = cos(polso), sp = sin(polso); for (let h = 0; h < 3; h++) { B2[h] = DF[h] * cp + B1[h] * sp; PA[h] = B1[h] * cp - DF[h] * sp; } terna(Q1, 0, B2, PA, s); mq(O, a * 4 + 8, Q1, 0, V_.A, a * 4 + 8);
}
function gomito(m, i, nuovo, dt) { // il gomito è una cerniera: l'avambraccio (DF) sta sempre nel mezzo piano tra il braccio (DU) e il verso di piega (FL). Il mezzo piano e l'angolo cambiano con velocità limitata: un braccio non si rovescia mai
  const M = m.cern, o = i * 3, cu = DF[0] * DU[0] + DF[1] * DU[1] + DF[2] * DU[2]; for (let h = 0; h < 3; h++) HH[h] = DF[h] - DU[h] * cu + FL[h] * 0.12; if (perp(HH, DU) < 1e-3) { HH[0] = FL[0]; HH[1] = FL[1]; HH[2] = FL[2]; }
  if (nuovo) { FL[0] = HH[0]; FL[1] = HH[1]; FL[2] = HH[2]; } else { PA[0] = M[o]; PA[1] = M[o + 1]; PA[2] = M[o + 2]; if (perp(PA, DU) > 0.05) { croce(B1, PA, HH); const an = Math.atan2(B1[0] * DU[0] + B1[1] * DU[1] + B1[2] * DU[2], PA[0] * HH[0] + PA[1] * HH[1] + PA[2] * HH[2]); asse(Q2, DU[0], DU[1], DU[2], lim(an, -14 * dt, 14 * dt)); gv(FL, 0, Q2, 0, PA[0], PA[1], PA[2]); perp(FL, DU); } }
  let te = Math.atan2(DF[0] * FL[0] + DF[1] * FL[1] + DF[2] * FL[2], cu); if (te < -1.88) te = 2.45; te = lim(te, 0.1, 2.45); if (!nuovo) te = lim(te, m.pie[i] - 24 * dt, m.pie[i] + 24 * dt); M[o] = FL[0]; M[o + 1] = FL[1]; M[o + 2] = FL[2]; m.pie[i] = te; const c = cos(te), q = sin(te); for (let h = 0; h < 3; h++) DF[h] = DU[h] * c + FL[h] * q;
}
function piega(D, q, Lu, Lf, s, w) { // due ossa verso un punto (direzione D, distanza q): il gomito va in fuori e in basso. Il risultato entra in DU e DF con peso w
  q = lim(q, abs(Lu - Lf) + 0.06, (Lu + Lf) * 0.985); const ca = lim((Lu * Lu + q * q - Lf * Lf) / (2 * Lu * q), -1, 1), sa = sqrt(1 - ca * ca); PA[0] = s * 0.8; PA[1] = -0.62; PA[2] = -0.12; if (perp(PA, D) < 0.05) { PA[0] = s; PA[1] = 0; PA[2] = 0; perp(PA, D); }
  for (let e = 0; e < 3; e++) { const u = D[e] * ca + PA[e] * sa, f = (D[e] * q - u * Lu) / Lf; DU[e] = mix(DU[e], u, w); DF[e] = mix(DF[e], f, w); } if (unita(DU) === 0) DU[1] = -1; if (unita(DF) === 0) DF[1] = -1;
}

// ---------------------------------------------------------------- le gambe: il piede a terra non scivola, segue gradini e marciapiedi; il ginocchio cede se colpito
function gambe(z, m, c, O, P, dt, vicino, nuovo, cs, sn, F, d) {
  m.vCede += dt * (-m.cede * 46 - m.vCede * 8.5); m.cede = lim(m.cede + m.vCede * dt, 0, 0.3); const k = z.scala, V_ = z.v, mobile = z.stato === 'insegue', piedi = vicino && mobile && !(z.stordito > 0.3); const quieto = z.quieto || 0, allunga = vicino ? mix(m.passo, 1, quieto) : 1; let giu = m.cede + A.bacino + max(0, allunga - 1) * 0.07;
  for (let i = 0; i < 2; i++) { // dove vorrebbe stare la caviglia
    const f = m.te[i], q = (i ? 19 : 16) * 3; P[q + 2] *= allunga; const x = P[q], w = P[q + 2]; f.y0 = P[q + 1]; const X = z.x + (cs * x + sn * w) * k, Z = z.z + (cs * w - sn * x) * k; f.X = X; f.Z = Z; if (!piedi) { f.ex *= 0.8; f.ez *= 0.8; f.er *= 0.8; f.fermo = false; f.k = 1; f.y += (0 - f.y) * min(1, dt * 8); continue; } if (nuovo) { f.fermo = false; f.ex = f.ez = f.er = 0; f.k = 1; }
    const tocca = quieto > 0.5 || contatto(c, z.fase, i), lon = 0.2 * k; if (f.k < 1) { f.k = min(1, f.k + dt / 0.3); const s = 1 - f.k * f.k * (3 - 2 * f.k); f.ex = f.ax * s; f.ez = f.az * s; f.er = f.ar * s; } // passo d'aggiustamento
    else if (tocca) { if (!f.fermo) { f.fermo = true; f.x = X + f.ex; f.z = Z + f.ez; f.r = z.r + f.er; } f.ex = f.x - X; f.ez = f.z - Z; f.er = ango(f.r - z.r); if (hypot(f.ex, f.ez) > lon || abs(f.er) > 0.55) { f.fermo = false; if (quieto > 0.4) { f.k = 0; f.ax = f.ex; f.az = f.ez; f.ar = f.er; } else { const s = min(1, lon / hypot(f.ex, f.ez)); f.ex *= s * 0.96; f.ez *= s * 0.96; f.er = lim(f.er, -0.55, 0.55) * 0.96; } } } else { f.fermo = false; const s = Math.exp(-dt * 11); f.ex *= s; f.ez *= s; f.er *= s; }
    const ap = d < 18 ? F.appoggio(X + f.ex, Z + f.ez, z.y + 0.5, 0.06).y - z.y : 0, h = ap < -0.6 ? 0 : ap; f.y += lim((h - f.y) * min(1, dt * (tocca ? 22 : 13)), -3.2 * dt, 3.2 * dt);
  }
  const y0 = m.te[0].y, y1 = m.te[1].y, bas = piedi ? min(0, y0, y1) : 0; m.piano += (bas - m.piano) * min(1, dt * 12); giu -= m.piano / k; if (A.gambe > 0 || A.pie > 0) giu = 0; const muove = giu > 0.002 || m.piega > 0 || piedi || allunga !== 1 || A.gambe > 0 || A.su[0] + A.su[1] > 0 || A.pie > 0; if (giu) for (let i = 0; i < 20; i++) if (i !== 16 && i !== 19) P[i * 3 + 1] -= giu; if (!muove) return;
  for (let i = 0; i < 2; i++) {
    const h = i ? 17 : 14; if (z.persi & (1 << h)) continue; const f = m.te[i], H = h * 3, K = H + 3, N = H + 6, La = lungo(V_, h + 1), Lb = lungo(V_, h + 2), ex = (cs * f.ex - sn * f.ez) / k, ez = (sn * f.ex + cs * f.ez) / k; let tx = P[N] + ex, ty = f.y0 + f.y / k + A.su[i] + (f.k < 1 ? 0.055 * sin(f.k * Math.PI) : 0), tz = P[N + 2] + ez + A.su[i] * 0.25; if (A.gambe > 0) ty = mix(ty, max(ty, -A.giu + V_.J[N + 1] + A.su[i]), A.gambe); if (A.pie > 0) { const w_ = A.pp[i]; tx = mix(tx, w_[0], A.pie); ty = mix(ty, w_[1], A.pie); tz = mix(tz, w_[2], A.pie); }
    let x = tx - P[H], y = ty - P[H + 1], w = tz - P[H + 2], q = hypot(x, y, w); const mx = (La + Lb) * 0.996; if (q > mx) { x *= mx / q; y *= mx / q; w *= mx / q; q = mx; tx = P[H] + x; ty = P[H + 1] + y; tz = P[H + 2] + w; } if (q < 0.05) { x = 0; y = -0.05; w = 0.01; q = 0.051; } DM[0] = x / q; DM[1] = y / q; DM[2] = w / q; const mn = (La + Lb) * 0.42; if (q < mn) { q = mn; tx = P[H] + DM[0] * q; ty = P[H + 1] + DM[1] * q; tz = P[H + 2] + DM[2] * q; } // il ginocchio non si chiude oltre i 130 gradi
    DU[0] = P[K] - P[H]; DU[1] = P[K + 1] - P[H + 1]; DU[2] = P[K + 2] - P[H + 2]; unita(DU); gv(DF, 0, O, (h + 1) * 4, V_.D[N], V_.D[N + 1], V_.D[N + 2]); unita(DF); gv(PA, 0, O, h * 4, 0, -0.4, 1); PA[0] += sin(m.piedi[i] * (i ? -1 : 1)) * 0.3; if (perp(PA, DM) < 1e-3) { PA[0] = 0; PA[1] = 0; PA[2] = 1; perp(PA, DM); }
    const ca = lim((La * La + q * q - Lb * Lb) / (2 * La * q), -1, 1), sa = sqrt(1 - ca * ca); for (let e = 0; e < 3; e++) HH[e] = DM[e] * ca + PA[e] * sa; breve(Q1, DU[0], DU[1], DU[2], HH[0], HH[1], HH[2]); mq(O, h * 4, Q1, 0, O, h * 4); P[K] = P[H] + HH[0] * La; P[K + 1] = P[H + 1] + HH[1] * La; P[K + 2] = P[H + 2] + HH[2] * La; HH[0] = tx - P[K]; HH[1] = ty - P[K + 1]; HH[2] = tz - P[K + 2]; unita(HH); breve(Q1, DF[0], DF[1], DF[2], HH[0], HH[1], HH[2]); mq(O, h * 4 + 4, Q1, 0, O, h * 4 + 4); P[N] = tx; P[N + 1] = ty; P[N + 2] = tz; if (abs(f.er) > 0.002) { asse(Q1, 0, 1, 0, f.er); mq(O, h * 4 + 8, Q1, 0, O, h * 4 + 8); }
  }
}
const contatto = (c, fase, i) => { const t = c.tocca; return t ? t[Math.floor((fase - Math.floor(fase)) * c.n) % c.n * 2 + i] > 0 : false; };

// ---------------------------------------------------------------- preparazione dei movimenti, una volta sola
export function specchia(C, da, a) { // lo stesso movimento con destra e sinistra scambiate
  const c = C.clip[da]; if (!c || C.clip[a]) return; const o = C.moto.length, n = new Int16Array(o + c.n * 79); n.set(C.moto); for (let f = 0; f < c.n; f++) { const s = c.inizio + f * 79, d = o + f * 79; for (let b = 0; b < 19; b++) { const e = b < 5 ? b : b < 9 ? b + 4 : b < 13 ? b - 4 : b < 16 ? b + 3 : b - 3, p = s + e * 4, q = d + b * 4; n[q] = C.moto[p]; n[q + 1] = -C.moto[p + 1]; n[q + 2] = -C.moto[p + 2]; n[q + 3] = C.moto[p + 3]; } n[d + 76] = -C.moto[s + 76]; n[d + 77] = C.moto[s + 77]; n[d + 78] = C.moto[s + 78]; } C.moto = n; C.clip[a] = { ...c, nome: a, inizio: o };
}
export function appoggiPiedi(C) { // in quali fotogrammi ogni piede sta a terra, e quando il peso passa a sinistra
  const v = C.corpi[0], O = new Float32Array(80), P = new Float32Array(60); for (const c of Object.values(C.clip)) { if (c.base) continue; const y = new Float32Array(c.n * 2), z = new Float32Array(c.n * 2); let my = [9, 9]; for (let f = 0; f < c.n; f++) { C.leggi(c, f / c.n, C.gs, C.pg); C.fk(v, C.gs, C.pg, O, P, 0); for (let i = 0; i < 2; i++) { const b = (i ? 19 : 16) * 3; y[f * 2 + i] = P[b + 1]; z[f * 2 + i] = P[b + 2]; my[i] = min(my[i], P[b + 1]); } }
    c.tocca = new Uint8Array(c.n * 2); let sx = 0, sy = 0; for (let i = 0; i < 2; i++) for (let f = 0; f < c.n; f++) { const a = (f + c.n - 1) % c.n, b = (f + 1) % c.n, ve = (z[b * 2 + i] - z[a * 2 + i]) * 15 + c.vel * v.k, su = y[f * 2 + i] - my[i]; if (su < 0.05 && abs(ve) < 0.16 + c.vel * 0.42) { c.tocca[f * 2 + i] = 1; const g = f / c.n * TAU, q = i ? -1 : 1; sx += cos(g) * q; sy += sin(g) * q; } } c.sx = Math.atan2(sy, sx) / TAU; }
}
