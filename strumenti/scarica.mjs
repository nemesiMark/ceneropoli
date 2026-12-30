// Scarica i materiali di partenza in una cartella temporanea. Uso: node scarica.mjs superfici|oggetti|mobili|esterni|corpi|movimenti [cartella]
//   superfici, oggetti, mobili, esterni: Poly Haven (CC0), in /tmp/cnp/ph
//   mobili: anche i quadri e le foto di immagini.mjs (Cleveland Museum of Art, Solar System Scope, ISTAT) e le superfici di trame.mjs
//   corpi: dati di MakeHuman (CC0) per zombie.mjs, mani.mjs e prese.mjs, in /tmp/cnp/mh/dati
//   movimenti: file BVH di «100STYLE» (CC BY 4.0) per movimenti.mjs, in /tmp/cnp/moto
import fs from 'node:fs';
import path from 'node:path'; import zlib from 'node:zlib';
import { SUPERFICI, OGGETTI, MOBILI, ESTERNI } from './elenco.mjs';
const [cosa = 'superfici', BASE = { corpi: '/tmp/cnp/mh/dati', movimenti: '/tmp/cnp/moto' }[cosa] || '/tmp/cnp/ph'] = process.argv.slice(2);
if (!['superfici', 'oggetti', 'mobili', 'esterni', 'corpi', 'movimenti'].includes(cosa)) { console.log('Uso: node scarica.mjs superfici|oggetti|mobili|esterni|corpi|movimenti [cartella]'); process.exit(1); }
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
  const t = cosa === 'esterni' && j.Alpha?.['1k']?.png; if (t) peso += await scarica(t.url, dir + 'textures/alfa.png'); // ritaglio delle foglie: nel modello non c'è
}
// MakeHuman (CC0): corpo di base, scheletro, pesi e forme usate da zombie.mjs, mani.mjs e prese.mjs
const MH = 'https://raw.githubusercontent.com/makehumancommunity/makehuman/HEAD/makehuman/data/', U = 'macrodetails/universal-', T = 'targets/';
const CORPI = ['3dobjs/base.obj', 'rigs/default.mhskel', 'rigs/default_weights.mhw',
  ...['caucasian-male-young', 'caucasian-male-old', 'caucasian-female-young', 'caucasian-female-old', 'african-male-young', 'african-male-old', 'african-female-young', 'asian-male-young', 'asian-female-old'].map((t) => `${T}macrodetails/${t}.target`),
  ...['male-young-averagemuscle-averageweight', 'male-old-averagemuscle-averageweight', 'male-old-minmuscle-minweight', 'male-young-minmuscle-minweight', 'male-old-minmuscle-maxweight', 'male-young-averagemuscle-maxweight', 'male-young-maxmuscle-maxweight', 'male-young-maxmuscle-averageweight', 'female-young-averagemuscle-averageweight', 'female-young-minmuscle-minweight', 'female-old-averagemuscle-averageweight', 'female-old-minmuscle-minweight'].map((t) => `${T}${U}${t}.target`),
  ...['cheek/l-cheek-volume-decr', 'cheek/r-cheek-volume-decr', 'cheek/l-cheek-inner-decr', 'cheek/r-cheek-inner-decr', 'head/head-age-incr', 'head/head-fat-decr', 'head/head-scale-horiz-decr', 'stomach/stomach-pregnant-incr', 'stomach/stomach-tone-decr', 'torso/torso-vshape-incr', 'torso/torso-muscle-dorsi-incr', 'torso/torso-muscle-pectoral-incr',
    ...['cheek/$-cheek-bones-incr', 'eyes/$-eye-bag-incr', 'eyes/$-eye-bag-in', 'eyes/$-eye-push1-in', 'eyes/$-eye-push2-in', 'eyes/$-eye-corner2-down', 'eyes/$-eye-height2-decr'].flatMap((t) => [t.replace('$', 'l'), t.replace('$', 'r')]),
    ...['nose-left-elevation', 'nose-right-elevation', 'nose-compression', 'mouth-open', 'mouth-retraction', 'mouth-upward-retraction', 'mouth-part-later', 'mouth-depression', 'mouth-depression-retraction', 'mouth-corner-puller', 'mouth-eversion', 'neck-platysma', ...['left', 'right'].flatMap((l) => [`eyebrows-${l}-down`, `eyebrows-${l}-inner-up`, `eye-${l}-opened-up`, `eye-${l}-closure`])].map((t) => `expression/units/caucasian/${t}`),
    ...['upperlip-volume-decr', 'lowerlip-volume-decr', 'upperlip-height-decr', 'laugh-lines-in', 'scale-horiz-incr', 'angles-down'].map((t) => `mouth/mouth-${t}`), ...['volume-decr', 'point-up', 'hump-incr', 'scale-depth-decr', 'scale-depth-incr', 'scale-horiz-incr', 'width1-decr', 'base-up'].map((t) => `nose/nose-${t}`),
    ...['scale-horiz-decr', 'scale-depth-decr', 'trans-forward'].map((t) => `neck/neck-${t}`), ...['triangular', 'invertedtriangular', 'rectangular', 'oval', 'square', 'diamond'].map((t) => `head/head-${t}`), 'forehead/forehead-temple-decr', 'forehead/forehead-nubian-incr', 'chin/chin-width-decr', 'chin/chin-prominent-incr', 'chin/chin-jaw-drop-incr', 'chin/chin-bones-incr'].map((t) => `${T}${t}.target`)];
// «100STYLE» è uno zip molto grande: con richieste parziali si prendono solo i file che servono. Il sito chiede dieci secondi tra una richiesta e l'altra: ci vogliono circa sei minuti
const MOTI = ['BentForward_FR', 'BentForward_FW', 'BentKnees_FW', 'Crouched_FW', 'Depressed_FW', 'Dinosaur_FR', 'DragLeftLeg_FW', 'Drunk_FW', 'Drunk_ID', 'Heavyset_FW', 'InTheDark_FW', 'LeanLeft_FW', 'LimpRight_FR', 'LimpRight_FW', 'SlideFeet_FW', 'Zombie_FR', 'Zombie_FW', 'Zombie_ID'];
async function movimenti() {
  const Z = 'https://zenodo.org/api/records/8127870/files/100STYLE.zip/content', pezzo = async (a, b) => { const attesa = (pezzo.poi || 0) - Date.now(); if (attesa > 0) await new Promise((v) => setTimeout(v, attesa)); pezzo.poi = Date.now() + 10000; const r = await fetch(Z, { headers: { ...H, Range: `bytes=${a}-${b}` }, signal: AbortSignal.timeout(90000) }); if (r.status !== 206) throw new Error('il sito non accetta richieste parziali: ' + r.status); return [Buffer.from(await r.arrayBuffer()), +r.headers.get('content-range').split('/')[1]]; };
  const [, tot] = await pezzo(0, 1), [coda] = await pezzo(tot - 70000, tot - 1), e = coda.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), dim = coda.readUInt32LE(e + 12), ini = coda.readUInt32LE(e + 16), [ind] = await pezzo(ini, ini + dim - 1), voci = new Map();
  for (let p = 0; p < ind.length && ind.readUInt32LE(p) === 0x02014b50;) { const nl = ind.readUInt16LE(p + 28), nome = ind.toString('utf8', p + 46, p + 46 + nl); if (!nome.includes('__MACOSX')) voci.set(path.basename(nome), { met: ind.readUInt16LE(p + 10), cs: ind.readUInt32LE(p + 20), off: ind.readUInt32LE(p + 42) }); p += 46 + nl + ind.readUInt16LE(p + 30) + ind.readUInt16LE(p + 32); }
  return MOTI.map((n) => async () => { const f = `${BASE}/${n}.bvh`, v = voci.get(n + '.bvh'); if (fs.existsSync(f)) return; if (!v) { console.log('non trovato', n); return; } const [t] = await pezzo(v.off, v.off + 630), s = v.off + 30 + t.readUInt16LE(26) + t.readUInt16LE(28), [b] = await pezzo(s, s + v.cs - 1), d = v.met === 8 ? zlib.inflateRawSync(b) : b; fs.mkdirSync(BASE, { recursive: true }); fs.writeFileSync(f, d); peso += d.length; });
}
const IMMAGINI = cosa === 'mobili' ? await import('./immagini.mjs').then(({ INDIRIZZI, SUPER }) => [...Object.entries(INDIRIZZI).map(([f, u]) => async () => { fs.mkdirSync(`${BASE}/immagini`, { recursive: true }); peso += await scarica(u, `${BASE}/immagini/${f}`); }), ...new Set([...Object.values(SUPER).map((s) => s[0]), 'rusty_metal_02', 'rough_linen', 'curly_teddy_natural'])].map((x) => (typeof x === 'string' ? () => superficie({ id: x }) : x))) : [];
const lavori = cosa === 'superfici' ? SUPERFICI.map((s) => () => superficie(s)) : cosa === 'esterni' ? [...ESTERNI.superfici.map((id) => () => superficie({ id })), ...ESTERNI.oggetti.map((o) => () => oggetto(o))] : cosa === 'oggetti' || cosa === 'mobili' ? [...(cosa === 'mobili' ? MOBILI : OGGETTI).map((o) => () => oggetto(o)), ...IMMAGINI] : cosa === 'corpi' ? CORPI.map((f) => async () => { peso += await scarica(MH + f, `${BASE}/${path.basename(f)}`); }) : await movimenti();
let i = 0;
await Promise.all(Array.from({ length: cosa === 'movimenti' ? 1 : 6 }, async () => { while (i < lavori.length) { const n = i++; try { await lavori[n](); } catch (e) { console.log('ERRORE lavoro', n, e.message); } } }));
console.log('finito', cosa, lavori.length, (peso / 1e6).toFixed(1) + ' MB');
