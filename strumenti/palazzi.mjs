// Confeziona i moduli dei palazzi (palazzi.py, squarci.py e cumuli.py) e le torri lontane (sfondo.py) usciti da Blender in assets/palazzi: un solo file con i punti e i triangoli di tutti.
//   node palazzi.mjs [cartella dei modelli] [cartella delle torri]
// palazzi.bin: per ogni punto posizione (int16 × 3, un metro vale SCALA) e materiale + parte × 128 + strato sopra × 8192 (int16); poi per ogni punto normale ottaedrica, ombra e fuliggine (int8 × 4); poi gli indici (uint16), contati dal primo punto del livello.
// In fondo, dal byte «da» di sfondo, le torri: per ogni punto posizione (un metro vale 200) e tipo + lunghezza del muro × 8 (int16 × 4); poi posizione sul muro (un metro vale 200) oppure luce (da 0 a 1000) e quota (int16 × 2); poi normale (int8 × 4); poi gli indici (uint16), contati dal primo punto di tutte.
import fs from 'node:fs';
import { MeshoptEncoder } from 'meshoptimizer';
import { MODULI } from '../js/facciate.js';
import { SQUARCI, CUMULI } from '../js/squarci.js';
import { leggi } from './guarda-palazzi.mjs';
const [DA = '/tmp/cnp/palazzi/modelli', TORRI = '/tmp/cnp/palazzi/sfondo'] = process.argv.slice(2), FUORI = new URL('../assets/palazzi/', import.meta.url).pathname, SCALA = 2048; await MeshoptEncoder.ready;
const P = [], N = [], I = [], moduli = {}, conti = [0, 0, 0, 0]; let nv = 0, ni = 0, errori = 0; const errore = (t) => { console.log('ERRORE', t); errori++; };
const segno = (x) => (x < 0 ? -1 : 1), i8 = (x) => Math.round(Math.max(-1, Math.min(1, x)) * 127);
function compatta(nome, righe) { // righe: i numeri di ogni punto, tre punti per triangolo. Toglie i punti doppi e i triangoli nulli e mette tutto nell'ordine migliore per la scheda grafica
  const chiavi = new Map(), p = [], t = [], ix = righe.map((q) => { const ch = q.join(); let j = chiavi.get(ch); if (j === undefined) { chiavi.set(ch, (j = p.length)); p.push(q); } return j; });
  for (let k = 0; k < ix.length; k += 3) { const [a, b, c] = [ix[k], ix[k + 1], ix[k + 2]]; if (a !== b && b !== c && a !== c) t.push(a, b, c); } if (!t.length) return { p: [], T: [] }; if (p.length > 65535) errore(`${nome}: troppi punti (${p.length})`);
  const T = Uint32Array.from(t), [nuovo, usati] = MeshoptEncoder.reorderMesh(T, true, false), r = Array(usati); nuovo.forEach((j, k) => { if (j < usati) r[j] = p[k]; }); return { p: r, T };
}
function livello(nome, V, F) {
  const { p, T } = compatta(nome, Array.from(F, (k) => {
    const o = k * 10, xyz = [0, 1, 2].map((q) => Math.round(V[o + q] * SCALA)), [a, b, c] = [V[o + 3], V[o + 4], V[o + 5]], s = Math.abs(a) + Math.abs(b) + Math.abs(c) || 1, mat = V[o + 6], parte = V[o + 7]; let u = a / s, v = b / s; if (c < 0) [u, v] = [(1 - Math.abs(v)) * segno(u), (1 - Math.abs(u)) * segno(v)];
    if (xyz.some((x) => Math.abs(x) > 32767)) errore(`${nome}: punto troppo lontano`); if (!(mat >= 0 && mat < 128 && parte >= 0 && parte < 256 && parte % 64 <= 48)) errore(`${nome}: materiale ${mat} o parte ${parte}`); return [...xyz, mat + parte * 128, i8(u), i8(v), i8(V[o + 9]), i8(V[o + 8])];
  })), r = [nv, p.length, ni, T.length]; P.push(Buffer.from(Int16Array.from(p.flatMap((q) => q.slice(0, 4))).buffer)); N.push(Buffer.from(Int8Array.from(p.flatMap((q) => q.slice(4))).buffer)); I.push(Buffer.from(Uint16Array.from(T).buffer)); nv += p.length; ni += T.length; return r;
}
for (const [nome, largo] of MODULI) {
  const m = leggi(nome, DA), q = SQUARCI.find((s) => s.nome === nome), liv = m.V.map((V, l) => livello(nome, V, m.I[l])); while (liv.length < 3) liv.push([nv, 0, ni, 0]); if (!liv[3]?.[3]) liv.length = 3; // senza il quarto livello il gioco usa il terzo
  if (q && JSON.stringify([q.tramezzi, q.stanze, q.porte]) !== JSON.stringify([m.stanze.map((f) => f.slice(1).map((r) => r[0])), m.stanze.map((f) => f.map((r) => r[2])), m.porte])) errore(`${nome}: le stanze del modello non sono quelle di js/squarci.js`); if (largo && Math.abs(largo - m.a[0]) > 1.2) errore(`${nome}: largo ${m.a[0]} invece di ${largo}`);
  moduli[nome] = { liv, largo: largo || (q ? m.W : CUMULI.find((c) => c.nome === nome)?.largo || 3), da: m.da, a: m.a }; liv.forEach((l, k) => { conti[k] += l[3] / 3; });
}
// torri: tutte nello stesso elenco di punti, con due livelli ognuna
const torri = [], tp = [], ti = []; for (const nome of fs.readdirSync(TORRI).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort()) {
  const m = leggi(nome, TORRI), i16 = (x) => { const r = Math.round(x); if (Math.abs(r) > 32767) errore(`${nome}: misura troppo grande`); return r; };
  const liv = m.V.map((V, l) => { const { p, T } = compatta(nome, Array.from(m.I[l], (k) => { const o = k * 10, [x, y, z, a, b, c, tipo, L, u, v] = V.subarray(o, o + 10); return [i16(x * 200), i16(y * 200), i16(z * 200), i16(tipo + 8 * Math.round(L)), i16(u * (tipo ? 1000 : 200)), i16(v * 200), i8(a), i8(b), i8(c), 0]; })), da = ti.length; for (const j of T) ti.push(j + tp.length); for (const q of p) tp.push(q); return [da, T.length]; });
  torri.push({ nome, W: m.W, D: m.D, n: m.n, alto: Math.ceil(m.a[1]), fumo: m.fumo, liv });
}
if (!torri.length || tp.length > 65535) errore(`torri: ${torri.length}, punti ${tp.length}`); const peso = nv * 12 + ni * 2, vuoto = (4 - (peso % 4)) % 4, sfondo = { da: peso + vuoto, vertici: tp.length, indici: ti.length, torri }, TT = [Int16Array.from(tp.flatMap((q) => q.slice(0, 4))), Int16Array.from(tp.flatMap((q) => q.slice(4, 6))), Int8Array.from(tp.flatMap((q) => q.slice(6))), Uint16Array.from(ti)].map((a) => Buffer.from(a.buffer));
if (errori) process.exit(1);
fs.mkdirSync(FUORI, { recursive: true }); const bin = Buffer.concat([...P, ...N, ...I, Buffer.alloc(vuoto), ...TT]), js = JSON.stringify({ scala: SCALA, vertici: nv, indici: ni, moduli, sfondo }); fs.writeFileSync(FUORI + 'palazzi.bin', bin); fs.writeFileSync(FUORI + 'palazzi.json', js);
console.log('moduli', MODULI.length, 'punti', nv, 'triangoli per livello', conti.join(' '), '| torri', torri.length, 'punti', tp.length, 'triangoli', ti.length / 3, '| peso', (bin.length / 1048576).toFixed(2), 'MB +', (js.length / 1024).toFixed(0), 'KB');
