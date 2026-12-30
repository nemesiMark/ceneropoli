// Prova del gioco vero in Chrome senza finestra: node prova-gioco.mjs <copione.mjs> [cartella uscita]
// Il copione esporta una funzione predefinita ({ pag, vai, foto, scatto, dico, errori }) e può esportare «opzioni» ({ w, h, q, modo }).
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { apri, pronta } from './prova.mjs';
const file = path.resolve(process.argv[2]), out = process.argv[3] || '/tmp/cnp/gioco'; fs.mkdirSync(out, { recursive: true });
const { default: copione, opzioni = {} } = await import(pathToFileURL(file)), { w = 1440, h = 900, dpr = 1, q = process.env.QUAL || 'media', modo = 'gioco' } = opzioni, t0 = Date.now();
const { pag, errori, chiudi, porta } = await apri({ w, h, dpr, query: `prova=${modo}&q=${q}`, grezza: true }), dico = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
let codice = 0;
try {
  await pronta(pag, errori, 60); dico('pronto in', Date.now() - t0, 'ms');
  // foto della sola scena, e foto della pagina intera con HUD e menu
  const scena = async (nome) => { const d = await pag.evaluate(() => window.__C.foto()); fs.writeFileSync(`${out}/${nome}.jpg`, Buffer.from(d.split(',')[1], 'base64')); };
  const scatto = async (nome) => { await pag.evaluate(() => { window.__C.G.quadro(0.016); window.__C.aspetta(); }); await pag.screenshot({ path: `${out}/${nome}.jpg`, type: 'jpeg', quality: 88 }); };
  await copione({ pag, vai: (f, ...a) => pag.evaluate(f, ...a), scena, scatto, dico, errori, porta, out });
} catch (e) { codice = 1; console.log('FALLITA', String(e.stack || e).slice(0, 1500)); } finally { await chiudi(); dico('errori:', errori.length, ' durata', Date.now() - t0, 'ms'); }
process.exitCode = codice || (errori.length ? 2 : 0);
