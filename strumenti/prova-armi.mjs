// Foto dell'arma in mano. node prova-armi.mjs [cartella] [riposo|ricarica|azioni] [armi separate da virgola]
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { apri, foto, pronta } from './prova.mjs';
const sharp = createRequire(import.meta.url)('sharp'), out = process.argv[2] || '/tmp/cnp/mano', che = process.argv[3] || 'riposo', TUTTE = ['pistola', 'pompa', 'mitraglietta', 'assalto', 'precisione', 'pesante', 'fiamme', 'granate', 'folgore', 'piede', 'machete', 'katana'], armi = process.argv[4] ? process.argv[4].split(',') : TUTTE; fs.mkdirSync(out, { recursive: true });
const { pag, chiudi, errori } = await apri({ query: process.env.Q || 'q=media' });
// foglio: ritagli [file, x, y, w, h] in colonne
async function foglio(nome, col, w, h, pezzi) { const righe = Math.ceil(pezzi.length / col), fatti = await Promise.all(pezzi.map(async ([f, x, y, pw, ph], i) => ({ input: await sharp(f).extract({ left: x, top: y, width: pw, height: ph }).resize(w, h).toBuffer(), left: (i % col) * w, top: Math.floor(i / col) * h }))); await sharp({ create: { width: col * w, height: righe * h, channels: 3, background: '#000' } }).composite(fatti).jpeg({ quality: 92 }).toFile(`${out}/${nome}.jpg`); }
const scatto = async (n) => { const f = `${out}/_${n}.jpg`; await foto(pag, f); return f; };
try {
  await pronta(pag, errori);
  await pag.evaluate(() => { const C = window.__C, { mano, motore } = C, cam = motore.cam; C.S = { vel: 0, corre: false, mira: false, aTerra: true, passo: 0, mdx: 0, mdy: 0, vy: 0, lato: 0 }; C.pm = (n, s = {}, f) => { for (let i = 0; i < n; i++) { f?.(i); cam.updateMatrixWorld(); mano.passo(1 / 60, cam, { ...C.S, ...s }); if (i > n - 4) motore.disegna(1 / 60); } }; C.campo = (v) => { cam.fov = v; cam.updateProjectionMatrix(); }; C.prendi = async (id) => { await mano.prepara(id); mano.scegli(id, true); C.pm(50); }; });
  await pag.evaluate((m) => window.__C.vai(158, 1.7, 60, -Math.PI, -0.03, m), +(process.env.MOMENTO || 0));
  if (che === 'riposo') for (const id of armi) {
    await pag.evaluate((i) => window.__C.prendi(i), id); const a = await scatto(id + '1'); let b;
    if (['piede', 'machete', 'katana'].includes(id)) { await pag.evaluate(() => window.__C.pm(30, { vel: 1.7, corre: true, passo: 1.2 })); b = await scatto(id + '2'); await pag.evaluate(() => window.__C.pm(30)); await foglio(id, 1, 500, 250, [[a, 440, 350, 1000, 500], [b, 440, 350, 1000, 500]]); }
    else { await pag.evaluate((i) => { const C = window.__C; C.campo(C.ARMI[i].mirino[1]); C.pm(40, { mira: true }); }, id); b = await scatto(id + '2'); await pag.evaluate(() => { const C = window.__C; C.campo(74); C.pm(30); }); await foglio(id, 1, 500, 250, [[a, 540, 400, 900, 450], [b, 270, 330, 900, 450]]); }
    console.log(id, 'fatta');
  }
  if (che === 'ricarica') for (const id of armi.filter((a) => !['piede', 'machete', 'katana'].includes(a))) { // otto momenti della ricarica
    await pag.evaluate((i) => window.__C.prendi(i), id); const n = [0.10, 0.16, 0.25, 0.50, 0.60, 0.70, 0.79, 0.90], p = [];
    await pag.evaluate((i) => { const C = window.__C, d = C.dati(i, 1); C.mano.bloccato = true; C.dur = d.aUno ? d.ricarica * 4 : d.ricarica; C.mano.ricarica(d.ricarica, { vuoto: true, aUno: d.aUno }); C.tt = 0; }, id);
    for (const [k, u] of n.entries()) { await pag.evaluate((u) => { const C = window.__C, meta = u * C.dur; const n = Math.max(0, Math.round((meta - C.tt) * 60)); C.pm(n); C.tt += n / 60; }, u); p.push([await scatto(id + 'r' + k), 440, 330, 1000, 500]); }
    await pag.evaluate(() => { const C = window.__C; C.mano.fineRicarica(); C.pm(40); }); await foglio('ric-' + id, 2, 250, 125, p); console.log(id, 'fatta');
  }
  if (che === 'azioni') {
    for (const id of ['piede', 'katana']) { await pag.evaluate((i) => window.__C.prendi(i), id); const p = []; for (const giro of [0, 1]) { await pag.evaluate((i) => { const C = window.__C; C.mano.fendente(i, 0.6, () => {}); }, id); for (let k = 0; k < 5; k++) { await pag.evaluate((n) => window.__C.pm(n), k ? 5 : 7); p.push([await scatto(id + 'f' + giro + k), 140, 150, 1200, 750]); } await pag.evaluate(() => window.__C.pm(30)); } await foglio('lama-' + id, 2, 250, 156, p.slice(0, 6)); await foglio('lama2-' + id, 2, 250, 156, p.slice(5)); }
    await pag.evaluate(() => window.__C.prendi('pistola')); for (const [id, posa] of [['granata', false], ['molotov', false], ['mina', true]]) { await pag.evaluate((i, q) => { const C = window.__C; C.mano.lancia(i, () => {}, q); }, id, posa); const p = []; for (let k = 0; k < 6; k++) { await pag.evaluate((n) => window.__C.pm(n), k ? 5 : 18); p.push([await scatto(id + k), 240, 100, 1200, 750]); } await pag.evaluate(() => window.__C.pm(50)); await foglio('lancio-' + id, 2, 250, 156, p); }
    await pag.evaluate(() => window.__C.mano.usa(() => {})); const p = []; for (let k = 0; k < 4; k++) { await pag.evaluate((n) => window.__C.pm(n), k ? 18 : 30); p.push([await scatto('kit' + k), 240, 150, 1200, 750]); } await pag.evaluate(() => window.__C.pm(50)); await foglio('kit', 2, 250, 156, p);
    const v = []; for (const id of ['pistola', 'assalto', 'pompa', 'pesante']) { await pag.evaluate((i) => window.__C.prendi(i), id); await pag.evaluate((i) => { const C = window.__C, d = C.dati(i, 1); C.mano.sparo(d); C.pm(1); const e = C.mano.espelle; C.eff.bossolo(e.x, e.y, e.z, -1.5, 1.6, 0.4, 0.012, [0.9, 0.6, 0.2]); }, id); v.push([await scatto(id + 'v'), 540, 300, 900, 562]); await pag.evaluate(() => window.__C.pm(40)); } await foglio('vampa', 2, 250, 156, v);
  }
} catch (e) { console.log('FALLITA', e.stack); } finally { await chiudi(); console.log('errori:', errori.length); }
