// Prepara per il gioco i modelli usciti da Blender: armi e mani in assets/armi, veicoli, ordigni e difese in assets/veicoli.
// Uso: node confeziona.mjs [armi,veicoli,mani]   (legge /tmp/cnp/armi, /tmp/cnp/veicoli, /tmp/cnp/mani e i modelli di Poly Haven in /tmp/cnp/ph/oggetti)
import fs from 'node:fs'; import sharp from 'sharp'; import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready; sharp.cache(false);
const CHI = (process.argv[2] || 'armi,veicoli,mani').split(','), T = '/tmp/cnp', G = new URL('../assets/', import.meta.url).pathname, lim = (v) => Math.max(0, Math.min(255, Math.round(v)));
const grezzo = (f, l) => sharp(f).removeAlpha().toColourspace('srgb').resize(l, l).raw().toBuffer(), leggi = (d, n) => { const j = JSON.parse(fs.readFileSync(`${d}/${n}.json`)), b = fs.readFileSync(`${d}/${n}.bin`); return { j, f: (o, k) => new Float32Array(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + k * 4)), u: (o, k) => new Uint32Array(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + k * 4)) }; };
// colore gia' scurito dall'ombra ambientale con la maschera in alfa (mai 0, altrimenti il browser perde il colore); normale xy + ruvidita'
async function texture(col, ao, masch, nor, ruv, uscita, L, q = 84) {
  const [c, a, m, n, r] = await Promise.all([grezzo(col, L), ao && grezzo(ao[0], L), masch && grezzo(masch[0], L), grezzo(nor, L), grezzo(ruv[0], L)]), A = Buffer.alloc(L * L * 4), B = Buffer.alloc(L * L * 3);
  for (let i = 0; i < L * L; i++) { const k = ao ? 0.38 + 0.62 * a[i * 3 + ao[1]] / 255 : 1; for (let j = 0; j < 3; j++) A[i * 4 + j] = lim(c[i * 3 + j] * Math.pow(k, 1 / 2.2)); A[i * 4 + 3] = 128 + (masch ? m[i * 3 + masch[1]] >> 1 : 0); B[i * 3] = n[i * 3]; B[i * 3 + 1] = n[i * 3 + 1]; B[i * 3 + 2] = r[i * 3 + ruv[1]]; }
  await sharp(A, { raw: { width: L, height: L, channels: 4 } }).webp({ quality: q, alphaQuality: 70, effort: 5 }).toFile(uscita + 'c.webp'); await sharp(B, { raw: { width: L, height: L, channels: 3 } }).jpeg({ quality: 86, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(uscita + 'n.jpg');
}
if (CHI.includes('armi')) {
  const D = T + '/armi', O = G + 'armi/', PH = { pistola: 'service_pistol', precisione: 'bolt_action_rifle_7_62', piede: 'crowbar_01', machete: 'machete', katana: 'antique_katana_01' }, fatte = ['pompa', 'mitraglietta', 'assalto', 'pesante', 'fiamme', 'granate', 'folgore', 'ordigni', 'difese']; fs.mkdirSync(O, { recursive: true });
  const V = [], I = [], armi = {}; let nv = 0, ni = 0;
  for (const n of [...Object.keys(PH), ...fatte]) {
    const { j, f, u } = leggi(D, n), tv = j.parti.reduce((s, p) => s + p.vertici, 0); let ov = 0, oi = tv * 32; const parti = [];
    for (const p of j.parti) { const v = f(ov, p.vertici * 8), ix = u(oi, p.indici); ov += p.vertici * 32; oi += p.indici * 4; const b = Buffer.alloc(p.vertici * 24); for (let i = 0; i < p.vertici; i++) { for (let k = 0; k < 3; k++) { b.writeFloatLE(v[i * 8 + k], i * 24 + k * 4); b.writeInt8(Math.round(Math.max(-1, Math.min(1, v[i * 8 + 3 + k])) * 127), i * 24 + 12 + k); } b.writeFloatLE(v[i * 8 + 6], i * 24 + 16); b.writeFloatLE(v[i * 8 + 7], i * 24 + 20); }
      V.push(b); I.push(Buffer.from(ix.buffer)); parti.push({ nome: p.nome, perno: p.perno.map((x) => +x.toFixed(4)), v: [nv, p.vertici], i: [ni, p.indici], tex: PH[n] && /acces/.test(p.materiale || '') ? n + '2' : n }); nv += p.vertici; ni += p.indici; }
    armi[n] = { parti, mira: j.mira, bocca: j.bocca, espelle: j.espelle, punta: j.punta, pilota: j.pilota, D: j.D, S: j.S };
    if (PH[n]) { const b = `${T}/ph/oggetti/${PH[n]}/textures/${PH[n]}`, una = (s, u) => texture(`${b}${s}_diff_1k.jpg`, [`${b}${s}_arm_1k.jpg`, 0], [`${b}${s}_arm_1k.jpg`, 2], `${b}${s}_nor_gl_1k.jpg`, [`${b}${s}_arm_1k.jpg`, 1], O + u, 1024); await una('', n); if (n === 'precisione') await una('_accesories', n + '2'); }
    else await texture(`${D}/${n}_col.png`, [`${D}/${n}_ao.png`, 0], [`${D}/${n}_rm.png`, 1], `${D}/${n}_normal.png`, [`${D}/${n}_rm.png`, 0], O + n, 1024);
    for (const i of n === 'ordigni' ? parti.map((p) => p.nome) : n === 'difese' ? ['torretta', 'filo', 'barricata'] : [n]) await sharp(`${D}/${i}_icona.png`).trim({ threshold: 4 }).resize(400, 220, { fit: 'inside' }).webp({ quality: 86, alphaQuality: 80 }).toFile(`${O}icona-${i}.webp`);
    console.log(n, nv, ni / 3);
  }
  fs.writeFileSync(O + 'armi.bin', Buffer.concat([...V, ...I])); fs.writeFileSync(O + 'armi.json', JSON.stringify({ vertici: nv, indici: ni, armi }));
}
if (CHI.includes('mani')) {
  const D = T + '/mani', O = G + 'armi/', j = JSON.parse(fs.readFileSync(D + '/mani.json')), b = fs.readFileSync(D + '/mani.bin'), n = j.vertici, uv = Buffer.alloc(n * 4), K = 32767 / 0.7, pezzi = [uv]; let o = 0; for (let i = 0; i < n; i++) { uv.writeUInt16LE(Math.round(b.readFloatLE(i * 8) * 65535), i * 4); uv.writeUInt16LE(Math.round(b.readFloatLE(i * 8 + 4) * 65535), i * 4 + 2); } o = n * 8;
  const ix = Buffer.alloc(j.indici * 2); for (let i = 0; i < j.indici; i++) ix.writeUInt16LE(b.readUInt32LE(o + i * 4), i * 2); o += j.indici * 4;
  for (let p = 0; p < j.pose.length; p++) { const q = Buffer.alloc(n * 12); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { q.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(b.readFloatLE(o + i * 24 + k * 4) * K))), i * 12 + k * 2); q.writeInt8(Math.round(Math.max(-1, Math.min(1, b.readFloatLE(o + i * 24 + 12 + k * 4))) * 127), i * 12 + 8 + k); } o += n * 24; pezzi.push(q); }
  fs.writeFileSync(O + 'mani.bin', Buffer.concat([...pezzi, ix])); fs.writeFileSync(O + 'mani.json', JSON.stringify({ vertici: n, indici: j.indici, scala: 0.7, pose: j.pose })); await texture(D + '/mani_col.png', [D + '/mani_ao.png', 0], null, D + '/mani_normal.png', [D + '/mani_rm.png', 0], O + 'mani', 1024); console.log('mani', n, j.indici / 3, j.pose.join(' '));
}
if (CHI.includes('veicoli')) {
  const O = G + 'veicoli/', strati = ['berlina', 'utilitaria', 'furgone', 'autobus', 'ordigni', 'difese'], V = [], I = [], oggetti = {}; let nv = 0, ni = 0; fs.mkdirSync(O, { recursive: true });
  const riduci = (pos, att, idx, tri, err) => { if (idx.length / 3 <= tri) return idx; let r = idx; for (const e of [err, err * 3, err * 9]) { r = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, att, 5, [0.25, 0.25, 0.25, 0.25, 0.25], null, tri * 3, e, [])[0]; if (r.length / 3 <= tri * 1.25) break; } if (r.length / 3 > tri * 1.8) { const q = MeshoptSimplifier.simplifySloppy(idx, pos, 3, null, tri * 3, 0.3)[0]; if (q.length / 3 > tri * 0.4) r = q; } return r; };
  // un pezzo: vertici da 8 numeri, indici, numeri di triangoli per livello, specchio (i veicoli sono modellati a meta')
  function metti(nome, v, idx, livelli, strato, specchio, dim, err = 0.004) {
    const n = v.length / 8, pos = new Float32Array(n * 3), att = new Float32Array(n * 5); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = v[i * 8 + k]; att[i * 5 + k] = v[i * 8 + 3 + k]; } att[i * 5 + 3] = v[i * 8 + 6]; att[i * 5 + 4] = v[i * 8 + 7]; } const lod = [];
    for (const t of livelli) {
      const r = riduci(pos, att, idx, t, err), m = new Map(), us = [], ix = []; for (const a of r) { if (!m.has(a)) { m.set(a, us.length); us.push(a); } ix.push(m.get(a)); } const k = us.length, tot = specchio ? k * 2 : k, b = Buffer.alloc(tot * 24), id = specchio ? [...ix, ...ix.map((_, i) => ix[i - i % 3 + 2 - i % 3] + k)] : ix; if (tot > 65535) throw new Error(nome + ': troppi vertici');
      for (let c = 0; c < tot; c++) { const s = c >= k ? -1 : 1, a = us[c % k] * 8, o = c * 24; b.writeFloatLE(v[a] * s, o); b.writeFloatLE(v[a + 1], o + 4); b.writeFloatLE(v[a + 2], o + 8); b.writeInt8(Math.round(v[a + 3] * 127 * s), o + 12); b.writeInt8(Math.round(v[a + 4] * 127), o + 13); b.writeInt8(Math.round(v[a + 5] * 127), o + 14); b.writeInt8(strato, o + 15); b.writeFloatLE(v[a + 6], o + 16); b.writeFloatLE(v[a + 7], o + 20); }
      V.push(b); I.push(Buffer.from(Uint16Array.from(id).buffer)); lod.push([nv, tot, ni, id.length]); nv += tot; ni += id.length;
    } oggetti[nome] = { lod, dim: dim.map((x) => +x.toFixed(3)) }; console.log(nome, lod.map((l) => l[3] / 3).join(' / '));
  }
  for (const [s, n] of strati.slice(0, 4).entries()) { const { j, f, u } = leggi(T + '/veicoli', n), a = f(0, j.vertici * 8), idx = u(j.vertici * 32, j.indici), v = new Float32Array(a.length); for (let i = 0; i < j.vertici; i++) { const o = i * 8; v.set([a[o + 2], a[o + 1], -a[o], a[o + 5], a[o + 4], -a[o + 3], a[o + 6], a[o + 7]], o); } metti(n, v, idx, n === 'autobus' ? [3600, 900, 260] : [2700, 720, 170], s, true, [j.W, j.H, j.L]); }
  for (const n of ['ordigni', 'difese']) { const { j, f, u } = leggi(T + '/armi', n), tv = j.parti.reduce((s, p) => s + p.vertici, 0); let ov = 0, oi = tv * 32; const nomi = { base: 'torretta', testa: 'torrettaTesta', siringa: 'kit' }, tri = { filo: [6600, 1500], barricata: [1320, 300], base: [712, 200], testa: [2520, 420] };
    for (const p of j.parti) { const a = f(ov, p.vertici * 8), idx = u(oi, p.indici), mn = [9, 9, 9], mx = [-9, -9, -9]; ov += p.vertici * 32; oi += p.indici * 4; for (let i = 0; i < p.vertici; i++) for (let k = 0; k < 3; k++) { a[i * 8 + k] -= p.perno[k]; mn[k] = Math.min(mn[k], a[i * 8 + k]); mx[k] = Math.max(mx[k], a[i * 8 + k]); } metti(nomi[p.nome] || p.nome, a, idx, tri[p.nome] || [1000, 220], strati.indexOf(n), false, mx.map((x, k) => x - mn[k]), 0.002); } }
  fs.writeFileSync(O + 'veicoli.bin', Buffer.concat([...V, ...I])); fs.writeFileSync(O + 'veicoli.json', JSON.stringify({ vertici: nv, indici: ni, strati: strati.map((m) => ({ m, a: 0 })), oggetti }));
  for (const [s, n] of strati.entries()) { const d = s < 4 ? T + '/veicoli' : T + '/armi'; await texture(`${d}/${n}_col.png`, [`${d}/${n}_ao.png`, 0], s < 4 ? [`${d}/${n}_rm.png`, 2] : null, `${d}/${n}_normal.png`, [`${d}/${n}_rm.png`, 0], `${O}${s}`, 1024); }
}
