// Scarica i materiali di partenza in una cartella temporanea. Uso: node scarica.mjs superfici|oggetti|corpi|movimenti [cartella]
//   superfici, oggetti: Poly Haven (CC0), in /tmp/cnp/ph
//   corpi: dati di MakeHuman (CC0) per zombie.py e mani.py, in /tmp/cnp/mh/dati
//   movimenti: file BVH di «100STYLE» (CC BY 4.0) per movimenti.mjs, in /tmp/cnp/moto
import fs from 'node:fs';
import path from 'node:path'; import zlib from 'node:zlib';
import { SUPERFICI, OGGETTI } from './elenco.mjs';
const [cosa = 'superfici', BASE = { corpi: '/tmp/cnp/mh/dati', movimenti: '/tmp/cnp/moto' }[cosa] || '/tmp/cnp/ph'] = process.argv.slice(2);
if (!['superfici', 'oggetti', 'corpi', 'movimenti'].includes(cosa)) { console.log('Uso: node scarica.mjs superfici|oggetti|corpi|movimenti [cartella]'); process.exit(1); }
const H = { 'User-Agent': 'asset-check/1.0' };
async function scarica(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 0) return 0;
  for (let giro = 0; giro < 3; giro++) {
    try {
      const r = await fetch(url, { headers: H, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const b = Buffer.from(await r.arrayBuffer());
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, b);
      return b.length;
    } catch (e) { if (giro === 2) { console.log('ERRORE', url, e.message); return 0; } }
  }
}
const info = async (id) => (await fetch('https://api.polyhaven.com/files/' + id, { headers: H, signal: AbortSignal.timeout(30000) })).json();
let peso = 0;
async function superficie(s) {
  const j = await info(s.id), dir = `${BASE}/superfici/${s.id}/`;
  const mappe = { diff: j.Diffuse, nor: j.nor_gl, rough: j.Rough, ao: j.AO };
  for (const [k, m] of Object.entries(mappe)) if (m?.['1k']?.jpg) peso += await scarica(m['1k'].jpg.url, dir + k + '.jpg');
}
async function oggetto(id) {
  const j = await info(id), g = j.gltf?.['1k']?.gltf, dir = `${BASE}/oggetti/${id}/`;
  if (!g) { console.log('senza gltf 1k:', id); return; }
  peso += await scarica(g.url, dir + 'modello.gltf');
  for (const [p, f] of Object.entries(g.include || {})) {
    const file = path.resolve(dir, p);
    if (!file.startsWith(path.resolve(dir))) { console.log('percorso sospetto, salto:', p); continue; }
    peso += await scarica(f.url, file);
  }
}
// MakeHuman: corpo di base, scheletro, pesi e forme usate da zombie.py e mani.py
const MH = 'https://raw.githubusercontent.com/makehumancommunity/makehuman/HEAD/makehuman/data/', U = 'macrodetails/universal-', T = 'targets/';
const CORPI = ['3dobjs/base.obj', 'rigs/default.mhskel', 'rigs/default_weights.mhw',
  ...['caucasian-male-young', 'caucasian-male-old', 'caucasian-female-young', 'caucasian-female-old', 'african-male-young', 'african-male-old', 'african-female-young', 'asian-male-young', 'asian-female-old'].map((t) => `${T}macrodetails/${t}.target`),
  ...['male-young-averagemuscle-averageweight', 'male-old-averagemuscle-averageweight', 'male-old-minmuscle-minweight', 'male-young-minmuscle-minweight', 'male-old-minmuscle-maxweight', 'male-young-averagemuscle-maxweight', 'male-young-maxmuscle-maxweight', 'male-young-maxmuscle-averageweight', 'female-young-averagemuscle-averageweight', 'female-young-minmuscle-minweight', 'female-old-averagemuscle-averageweight', 'female-old-minmuscle-minweight'].map((t) => `${T}${U}${t}.target`),
  ...['cheek/l-cheek-volume-decr', 'cheek/r-cheek-volume-decr', 'cheek/l-cheek-inner-decr', 'cheek/r-cheek-inner-decr', 'head/head-age-incr', 'head/head-fat-decr', 'head/head-scale-horiz-decr', 'stomach/stomach-pregnant-incr', 'stomach/stomach-tone-decr', 'torso/torso-vshape-incr', 'torso/torso-muscle-dorsi-incr', 'torso/torso-muscle-pectoral-incr'].map((t) => `${T}${t}.target`)];
// «100STYLE» è uno zip molto grande: con richieste parziali si prendono solo i file che servono
const MOTI = ['Angry_FR', 'BentForward_FR', 'DragLeftLeg_FW', 'Heavyset_FW', 'KarateChop_ID', 'LimpRight_FW', 'Old_FW', 'Punch_ID', 'Swat_ID', 'WildArms_FR', 'Zombie_FR', 'Zombie_FW', 'Zombie_ID'];
async function movimenti() {
  const Z = 'https://zenodo.org/api/records/8127870/files/100STYLE.zip/content', pezzo = async (a, b) => { const r = await fetch(Z, { headers: { ...H, Range: `bytes=${a}-${b}` }, signal: AbortSignal.timeout(90000) }); if (r.status !== 206) throw new Error('il sito non accetta richieste parziali: ' + r.status); return [Buffer.from(await r.arrayBuffer()), +r.headers.get('content-range').split('/')[1]]; };
  const [, tot] = await pezzo(0, 1), [coda] = await pezzo(tot - 70000, tot - 1), e = coda.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), dim = coda.readUInt32LE(e + 12), ini = coda.readUInt32LE(e + 16), [ind] = await pezzo(ini, ini + dim - 1), voci = new Map();
  for (let p = 0; p < ind.length && ind.readUInt32LE(p) === 0x02014b50;) { const nl = ind.readUInt16LE(p + 28), nome = ind.toString('utf8', p + 46, p + 46 + nl); if (!nome.includes('__MACOSX')) voci.set(path.basename(nome), { met: ind.readUInt16LE(p + 10), cs: ind.readUInt32LE(p + 20), off: ind.readUInt32LE(p + 42) }); p += 46 + nl + ind.readUInt16LE(p + 30) + ind.readUInt16LE(p + 32); }
  return MOTI.map((n) => async () => { const f = `${BASE}/${n}.bvh`, v = voci.get(n + '.bvh'); if (fs.existsSync(f)) return; if (!v) { console.log('non trovato', n); return; } const [t] = await pezzo(v.off, v.off + 630), s = v.off + 30 + t.readUInt16LE(26) + t.readUInt16LE(28), [b] = await pezzo(s, s + v.cs - 1), d = v.met === 8 ? zlib.inflateRawSync(b) : b; fs.mkdirSync(BASE, { recursive: true }); fs.writeFileSync(f, d); peso += d.length; });
}
const lavori = cosa === 'superfici' ? SUPERFICI.map((s) => () => superficie(s)) : cosa === 'oggetti' ? OGGETTI.map((o) => () => oggetto(o)) : cosa === 'corpi' ? CORPI.map((f) => async () => { peso += await scarica(MH + f, `${BASE}/${path.basename(f)}`); }) : await movimenti();
let i = 0;
await Promise.all(Array.from({ length: 6 }, async () => { while (i < lavori.length) { const n = i++; try { await lavori[n](); } catch (e) { console.log('ERRORE lavoro', n, e.message); } } }));
console.log('finito', cosa, lavori.length, (peso / 1e6).toFixed(1) + ' MB');
