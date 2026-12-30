// Ricava cicli di movimento dai file BVH di «100STYLE» (Mason, Starke, Komura - CC BY 4.0) e li salva in un binario.
// Per ogni fotogramma (30 al secondo): 19 quaternioni globali Int16 + scarto del bacino in x,y,z (Int16, decimi di millimetro).
// Uso: node movimenti.mjs [cartella bvh] [cartella di uscita] [immagine di controllo]. Per provare movimenti nuovi: uscita in una cartella a parte, poi «CORPI=cartella node guarda-corpi.mjs ...».
import fs from 'node:fs';
const DIR = process.argv[2] || '/tmp/cnp/moto', IMG = process.argv[4];
const FUORI = process.argv[3] ? process.argv[3].replace(/\/?$/, '/') : new URL('../assets/zombie/', import.meta.url).pathname; fs.mkdirSync(FUORI, { recursive: true });
const NOMI = ['Hips', 'Chest2', 'Chest4', 'Neck', 'Head', 'LeftCollar', 'LeftShoulder', 'LeftElbow', 'LeftWrist', 'RightCollar', 'RightShoulder', 'RightElbow', 'RightWrist', 'LeftHip', 'LeftKnee', 'LeftAnkle', 'RightHip', 'RightKnee', 'RightAnkle'];
const mulq = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qa = (k, g) => { const h = g * Math.PI / 360, q = [0, 0, 0, Math.cos(h)]; q[k] = Math.sin(h); return q; };
const ruota = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
const nlerp = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, r = a.map((x, i) => x * (1 - t) + b[i] * t * s), l = Math.hypot(...r); return r.map((x) => x / l); };

function leggi(file) {
  const t = fs.readFileSync(`${DIR}/${file}.bvh`, 'utf8'), righe = t.split('\n'), os = [], pila = []; let i = 0, fine = false;
  for (; !righe[i].startsWith('MOTION'); i++) {
    const p = righe[i].trim().split(/\s+/);
    if (p[0] === 'ROOT' || p[0] === 'JOINT') { os.push({ nome: p[1], padre: pila.at(-1) ?? -1, can: [] }); pila.push(os.length - 1); }
    else if (p[0] === 'End') { pila.push(-9); fine = true; } else if (p[0] === 'OFFSET') { if (!fine) os[pila.at(-1)].off = p.slice(1).map(Number); }
    else if (p[0] === 'CHANNELS') os[pila.at(-1)].can = p.slice(2); else if (p[0] === '}') { pila.pop(); fine = false; }
  }
  const N = +righe[i + 1].split(/\s+/)[1], fr = []; i += 3;
  for (let f = 0; f < N && righe[i + f]?.trim(); f++) {
    const n = righe[i + f].trim().split(/\s+/).map(Number); let k = 0; const G = [], P = [];
    for (const o of os) { let q = [0, 0, 0, 1], pos = o.off; if (o.can.length === 6) { pos = [n[k], n[k + 1], n[k + 2]]; k += 3; } for (const c of o.can.slice(-3)) q = mulq(q, qa('XYZ'.indexOf(c[0]), n[k++])); if (o.padre < 0) { G.push(q); P.push(pos); } else { G.push(mulq(G[o.padre], q)); const r = ruota(G[o.padre], pos); P.push(P[o.padre].map((x, j) => x + r[j])); } }
    const ix = NOMI.map((m) => os.findIndex((o) => o.nome === m)); fr.push({ q: ix.map((j) => G[j]), p: ix.map((j) => P[j]) });
  }
  // direzione del corpo: dalla linea delle anche, liscia
  const yaw = fr.map((f) => { const a = f.p[13], b = f.p[16], dx = a[0] - b[0], dz = a[2] - b[2]; return Math.atan2(-dz, dx); });
  for (let j = 1; j < yaw.length; j++) while (yaw[j] - yaw[j - 1] > Math.PI) yaw[j] -= 2 * Math.PI; for (let j = 1; j < yaw.length; j++) while (yaw[j] - yaw[j - 1] < -Math.PI) yaw[j] += 2 * Math.PI;
  const som = [0]; for (const y of yaw) som.push(som.at(-1) + y); const lis = yaw.map((_, j) => { const a = Math.max(0, j - 30), b = Math.min(yaw.length, j + 31); return (som[b] - som[a]) / (b - a); });
  fr.forEach((f, j) => { f.y = lis[j]; const inv = qa(1, -f.y * 180 / Math.PI); f.l = f.p.map((p) => ruota(inv, [p[0] - f.p[0][0], p[1], p[2] - f.p[0][2]])); });
  return fr;
}
function trova(fr, { min, max, quanti, tipo }) {
  const r = [], V = (f, j) => fr[f + 2].l[j].map((x, k) => x - fr[f - 2].l[j][k]); const passo = 3;
  for (let s = 60; s < fr.length - max - 70; s += passo) for (let L = min; L <= max; L += 2) {
    const e = s + L; let d = 0; const dy = fr[e].y - fr[s].y; const dx = fr[e].p[0][0] - fr[s].p[0][0], dz = fr[e].p[0][2] - fr[s].p[0][2], sp = Math.hypot(dx, dz) / (L / 60);
    if (tipo === 'passo') { if (sp < 25 || Math.abs(dy) > 0.12) continue; const dir = Math.atan2(dx, dz), m = (fr[s].y + fr[e].y) / 2; let sc = dir - m; while (sc > Math.PI) sc -= 2 * Math.PI; while (sc < -Math.PI) sc += 2 * Math.PI; if (Math.abs(sc) > 0.25) continue; } else if (sp > 12 || Math.abs(dy) > 0.25) continue;
    for (let j = 1; j < 19 && d < 900; j++) { const a = fr[s].l[j], b = fr[e].l[j]; d += (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; }
    if (d >= 900) continue; for (const j of [8, 12, 15, 18]) { const a = V(s, j), b = V(e, j); d += 6 * ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2); }
    let mani = 0; if (tipo === 'colpo') { for (let f = s; f < e; f += 4) { mani = Math.max(mani, Math.hypot(...V(f, 8)), Math.hypot(...V(f, 12))); } d -= mani * 25; }
    r.push([d, s, L, sp]);
  }
  r.sort((a, b) => a[0] - b[0]); const out = []; for (const x of r) { if (out.every((o) => Math.abs(o[1] - x[1]) > x[2] * 1.2)) out.push(x); if (out.length >= quanti) break; } return out;
}
const clip = [], dati = [];
function ciclo(nome, fr, [d, s, L, sp]) {
  // orientamento e spostamento medi tolti; gli ultimi fotogrammi sfumano verso l'inizio
  const N = Math.round(L / 2), y0 = fr[s].y, dy = fr[s + L].y - y0, mis = 16, out = [];
  const pos = (f) => fr[f].p[0], a = pos(s), b = pos(s + L);
  const uno = (f, k) => { const inv = qa(1, -(y0 + dy * k) * 180 / Math.PI); const q = fr[f].q.map((g) => mulq(inv, g)); const c = pos(f), l = [c[0] - (a[0] + (b[0] - a[0]) * k), c[1], c[2] - (a[2] + (b[2] - a[2]) * k)]; return { q, r: ruota(inv, l) }; };
  for (let i = 0; i < N; i++) {
    const f = s + i * 2, k = (i * 2) / L; let x = uno(f, k); const m = i * 2 - (L - mis);
    if (m > 0) { const t = (m / mis) * 0.5 * 2; const z = uno(s - (L - i * 2), k - 1), w = t * t * (3 - 2 * t); x = { q: x.q.map((q, j) => nlerp(q, z.q[j], w)), r: x.r.map((v, j) => v * (1 - w) + z.r[j] * w) }; }
    out.push(x);
  }
  salva(nome, out, sp / 100);
}
function salva(nome, out, vel) {
  const b = new Int16Array(out.length * 79); out.forEach((x, i) => { x.q.forEach((q, j) => q.forEach((v, k) => { b[i * 79 + j * 4 + k] = Math.round(v * 32767); })); x.r.forEach((v, k) => { b[i * 79 + 76 + k] = Math.round(v * 100); }); });
  clip.push({ nome, fotogrammi: out.length, vel: +vel.toFixed(3), inizio: dati.reduce((s, d) => s + d.length, 0) }); dati.push(b);
}
const LAV = [ // nome nel gioco, file, durata del ciclo in sessantesimi, quanti cicli
  ['cammina', 'Zombie_FW', { min: 70, max: 190, quanti: 2, tipo: 'passo' }], ['trascina', 'DragLeftLeg_FW', { min: 60, max: 150, quanti: 2, tipo: 'passo' }], ['zoppica', 'LimpRight_FW', { min: 60, max: 150, quanti: 2, tipo: 'passo' }],
  ['pesante', 'Heavyset_FW', { min: 60, max: 150, quanti: 2, tipo: 'passo' }], ['ubriaco', 'Drunk_FW', { min: 56, max: 170, quanti: 2, tipo: 'passo' }], ['storto', 'LeanLeft_FW', { min: 56, max: 170, quanti: 1, tipo: 'passo' }],
  ['spento', 'Depressed_FW', { min: 56, max: 170, quanti: 2, tipo: 'passo' }], ['curvo', 'BentForward_FW', { min: 56, max: 170, quanti: 1, tipo: 'passo' }], ['cedevole', 'BentKnees_FW', { min: 56, max: 170, quanti: 1, tipo: 'passo' }],
  ['basso', 'Crouched_FW', { min: 56, max: 170, quanti: 1, tipo: 'passo' }], ['ciabatta', 'SlideFeet_FW', { min: 56, max: 170, quanti: 1, tipo: 'passo' }], ['cieco', 'InTheDark_FW', { min: 56, max: 170, quanti: 1, tipo: 'passo' }],
  ['corre', 'Zombie_FR', { min: 36, max: 110, quanti: 2, tipo: 'passo' }], ['correCurvo', 'BentForward_FR', { min: 36, max: 110, quanti: 1, tipo: 'passo' }],
  ['correRapace', 'Dinosaur_FR', { min: 34, max: 110, quanti: 1, tipo: 'passo' }], ['correZoppo', 'LimpRight_FR', { min: 34, max: 110, quanti: 1, tipo: 'passo' }],
  ['fermo', 'Zombie_ID', { min: 120, max: 260, quanti: 2, tipo: 'fermo' }], ['fermoUbriaco', 'Drunk_ID', { min: 120, max: 260, quanti: 2, tipo: 'fermo' }],
];
if (process.env.PROVA) { LAV.length = 0; for (const x of process.env.PROVA.split(' ')) { const [f, q] = x.split(':'), t = f.slice(-2); LAV.push([f.replace('_', '').replace(/F[WR]$|ID$/, (m) => ({ FW: 'w', FR: 'r', ID: 'i' })[m]), f, { ...(t === 'FW' ? { min: 56, max: 170, tipo: 'passo' } : t === 'FR' ? { min: 34, max: 110, tipo: 'passo' } : { min: 120, max: 260, tipo: 'fermo' }), quanti: +q || 1 }]); } } // PROVA="Drunk_FW:2 Old_ID": guarda altri stili senza toccare l'elenco
for (const [nome, file, o] of LAV) { const fr = leggi(file), t = trova(fr, o); if (!t.length) console.log('NESSUN ciclo per', nome); t.forEach((x, i) => { ciclo(nome + (i + 1), fr, x); console.log((nome + (i + 1)).padEnd(15), 'scarto', x[0].toFixed(0).padStart(5), 'da', x[1], 'durata', (x[2] / 60).toFixed(2) + 's', 'velocita', (x[3] / 100).toFixed(2)); }); }

// strisciante: posa a terra, le braccia tirano a turno
{ const N = 54, out = [], X = (g) => qa(0, g), Y = (g) => qa(1, g), Z = (g) => qa(2, g), m = (...l) => l.reduce((a, b) => mulq(a, b));
  for (let i = 0; i < N; i++) {
    const a = i / N * 2 * Math.PI, s = Math.sin(a), c = Math.cos(a), q = [];
    q[0] = m(Y(s * 9), X(84), Y(s * 6)); q[1] = m(Y(s * 5), X(76)); q[2] = m(Y(-s * 9), X(66 + 3 * c), Y(-s * 10)); q[3] = m(Y(-s * 6), X(40)); q[4] = m(Y(-s * 4), X(14 + 6 * Math.cos(2 * a)));
    for (const [k, l] of [[5, 1], [9, -1]]) { const f = l > 0 ? a : a + Math.PI, av = Math.sin(f), su = Math.max(0, Math.cos(f)); q[k] = m(Y(-s * 9), X(66)); // braccio in avanti e poi tirato indietro
      q[k + 1] = m(Y(-l * (52 + 34 * av)), Z(l * (-6 + 16 * su))); q[k + 2] = m(Y(-l * (96 - 22 * av)), Z(l * (-16 + 12 * su))); q[k + 3] = m(Y(-l * (88 - 10 * av)), Z(l * (-6 + 30 * su))); }
    for (const [k, l] of [[13, 1], [16, -1]]) { const f = l > 0 ? a : a + Math.PI; q[k] = m(Y(l * 7 + 6 * Math.sin(f)), X(88 + 3 * Math.sin(f))); q[k + 1] = m(Y(l * 5 + 8 * Math.sin(f)), X(94)); q[k + 2] = m(Y(l * 14), X(140)); }
    out.push({ q, r: [s * 2.5, 17 + 1.2 * Math.cos(2 * a), 3 * Math.sin(2 * a)] });
  } salva('striscia1', out, 0.62); }
const tot = new Int16Array(dati.reduce((s, d) => s + d.length, 0)); { let o = 0; for (const d of dati) { tot.set(d, o); o += d.length; } }
fs.writeFileSync(FUORI + 'moto.bin', Buffer.from(tot.buffer)); fs.writeFileSync(FUORI + 'moto.json', JSON.stringify({ passo: 79, clip })); console.log('clip', clip.length, 'peso', (tot.length * 2 / 1024).toFixed(0) + ' KB');

if (IMG) { // figure stilizzate per controllo: di lato e di fronte
  const sharp = (await import('sharp')).default; const off = { 1: [0, 23.2, 0], 2: [0, 18.6, 0], 3: [0, 13.3, 0], 4: [0, 9, 0], 5: [3.2, 7.5, 0], 6: [15.8, 0, 0], 7: [31.2, 0, 0], 8: [25.5, 0, 0], 9: [-3.2, 7.5, 0], 10: [-15.8, 0, 0], 11: [-31.2, 0, 0], 12: [-25.5, 0, 0], 13: [10.7, 0, 0], 14: [0, -43.7, 0], 15: [0, -43.2, 0], 16: [-10.7, 0, 0], 17: [0, -43.7, 0], 18: [0, -43.2, 0] };
  const pad = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 0, 16, 17], fine = { 4: [0, 17, 0], 8: [19, 0, 0], 12: [-19, 0, 0], 15: [0, -9.7, 19], 18: [0, -9.7, 19] }; let svg = ''; const cw = 100, ch = 120, SX = 8;
  clip.forEach((c, r) => { for (let k = 0; k < SX; k++) { const f = Math.floor(k / SX * c.fotogrammi), o = c.inizio + f * 79, P = [], Q = []; for (let j = 0; j < 19; j++) { Q[j] = [0, 1, 2, 3].map((i) => tot[o + j * 4 + i] / 32767); if (j === 0) P[0] = [0, 1, 2].map((i) => tot[o + 76 + i] / 100); else { const v = ruota(Q[pad[j]], off[j]); P[j] = P[pad[j]].map((x, i) => x + v[i]); } }
    const pr = (p) => k % 2 ? [p[0], p[1]] : [p[2], p[1]]; const seg = (a, b, col) => { const [x, y] = pr(a), [u, w] = pr(b); svg += `<line x1="${k * cw + 50 + x * .5}" y1="${r * ch + 110 - y * .5}" x2="${k * cw + 50 + u * .5}" y2="${r * ch + 110 - w * .5}" stroke="${col}" stroke-width="2.4"/>`; };
    for (let j = 1; j < 19; j++) seg(P[pad[j]], P[j], j >= 13 ? (j < 16 ? '#c33' : '#36c') : j >= 9 ? '#36c' : j >= 5 ? '#c33' : '#222'); for (const j in fine) { const v = ruota(Q[j], fine[j]); seg(P[j], P[j].map((x, i) => x + v[i]), '#888'); } }
    svg += `<text x="4" y="${r * ch + 14}" font-size="13">${c.nome} ${c.vel}</text>`; });
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${SX * cw}" height="${clip.length * ch}"><rect width="100%" height="100%" fill="#fff"/>${svg}</svg>`)).png().toFile(IMG);
}
