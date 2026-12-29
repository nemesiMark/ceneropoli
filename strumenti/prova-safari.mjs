// Come prova-gioco.mjs, ma nel motore di Safari (WebKit): node prova-safari.mjs <copione.mjs> [cartella uscita]
// Compila webkit.swift la prima volta. Mouse e tastiera di puppeteer non ci sono: valgono i copioni che usano solo vai, scena, scatto e dico.
import fs from 'node:fs'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process'; import { createInterface } from 'node:readline'; import { pathToFileURL } from 'node:url'; import { servi, pronta } from './prova.mjs';
const file = path.resolve(process.argv[2]), out = process.argv[3] || '/tmp/cnp/safari', qui = import.meta.dirname, prog = '/tmp/cnp/webkit'; fs.mkdirSync(out, { recursive: true });
if (!fs.existsSync(prog) || fs.statSync(prog).mtimeMs < fs.statSync(qui + '/webkit.swift').mtimeMs) execFileSync('swiftc', ['-O', '-o', prog, qui + '/webkit.swift'], { stdio: 'inherit' });
const { default: copione, opzioni = {} } = await import(pathToFileURL(file)), { w = 1440, h = 900, q = process.env.QUAL || 'media', modo = 'gioco' } = opzioni, t0 = Date.now(), errori = [], dico = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
const { srv, porta } = await servi(), p = spawn(prog, [w, h], { stdio: ['pipe', 'pipe', 'inherit'] }), attese = new Map(); let n = 0, chiuso = false;
createInterface({ input: p.stdout }).on('line', (r) => { const m = JSON.parse(r); if (m.diario) { const { tipo, testo } = m.diario; if (tipo !== 'log') errori.push(testo); if (errori.length < 15 || tipo === 'log') console.log(`[${tipo}]`, testo); } else if (attese.has(m.n)) { const [ok, no] = attese.get(m.n); attese.delete(m.n); m.errore ? no(new Error(m.errore)) : ok(m.v === undefined ? undefined : JSON.parse(m.v)); } });
p.on('exit', () => { chiuso = true; for (const [, no] of attese.values()) no(new Error('WebKit si è chiuso')); });
const chiedi = (o) => new Promise((ok, no) => { if (chiuso) return no(new Error('WebKit è chiuso')); attese.set(++n, [ok, no]); p.stdin.write(JSON.stringify({ n, ...o }) + '\n'); });
const pag = { evaluate: (f, ...a) => chiedi({ js: typeof f === 'string' ? `const r = await (${f}); return JSON.stringify(r === undefined ? null : r);` : `const r = await (${f})(...JSON.parse(a)); return JSON.stringify(r === undefined ? null : r);`, a: JSON.stringify(a) }), screenshot: ({ path: f }) => chiedi({ foto: path.resolve(f) }), setViewport: ({ width, height }) => chiedi({ largo: width, alto: height }) };
let codice = 0;
try {
  await chiedi({ apri: `http://127.0.0.1:${porta}/index.html?prova=${modo}&q=${q}` }); await pronta(pag, errori, 60); dico('pronto in', Date.now() - t0, 'ms');
  const scena = async (nome) => { const d = await pag.evaluate(() => window.__C.foto()); fs.writeFileSync(`${out}/${nome}.jpg`, Buffer.from(d.split(',')[1], 'base64')); };
  const scatto = async (nome) => { await pag.evaluate(() => { window.__C.G.quadro(0.016); window.__C.aspetta(); }); await pag.screenshot({ path: `${out}/${nome}.jpg` }); };
  await copione({ pag, vai: (f, ...a) => pag.evaluate(f, ...a), scena, scatto, dico, errori, porta, out });
} catch (e) { codice = 1; console.log('FALLITA', String(e.stack || e).slice(0, 1500)); } finally { p.stdin.end(); setTimeout(() => p.kill(), 1500).unref(); srv.close(); srv.closeAllConnections?.(); dico('errori:', errori.length, ' durata', Date.now() - t0, 'ms'); }
process.exitCode = codice || (errori.length ? 2 : 0);
