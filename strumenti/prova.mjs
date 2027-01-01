// Prova in Chrome senza finestra: node prova.mjs <file di viste .json | modulo .mjs> [cartella uscita]
// Apre un server statico, apre la pagina, fa le foto e misura i tempi, poi chiude tutto.
// Con FIREFOX=<programma> le stesse prove girano in Firefox.
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import puppeteer from 'puppeteer-core';
const RADICE = path.resolve(import.meta.dirname, '..'), TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
export async function servi() {
  const srv = http.createServer((q, s) => { const f = path.join(RADICE, decodeURIComponent(new URL(q.url, 'http://x').pathname)); const g = f.endsWith('/') ? f + 'index.html' : f; if (!g.startsWith(RADICE) || !fs.existsSync(g) || fs.statSync(g).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TIPI[path.extname(g)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(g).pipe(s); });
  await new Promise((f) => srv.listen(0, '127.0.0.1', f)); const porta = srv.address().port; return { srv, porta };
}
export async function apri({ w = 1440, h = 900, query = '', dpr = 1, zitto = false, grezza = false } = {}) {
  const { srv, porta } = await servi();
  const vista = { width: w, height: h, deviceScaleFactor: dpr }, FF = process.env.FIREFOX, casa = '/tmp/cnp/casa-firefox'; if (FF) for (const d of ['Application Support', 'Caches']) fs.mkdirSync(`${casa}/Library/${d}`, { recursive: true });
  // con la batteria sotto il 20% Chrome si limita da solo a 30 fotogrammi al secondo e le misure non valgono: qui il suo risparmio energetico è spento
  const profilo = fs.mkdtempSync(path.join(os.tmpdir(), 'cnp-chrome-')); fs.writeFileSync(`${profilo}/Local State`, '{"performance_tuning":{"battery_saver_mode":{"state":0}}}');
  const b = await puppeteer.launch(FF ? { browser: 'firefox', executablePath: FF, headless: true, env: { ...process.env, HOME: casa, CFFIXED_USER_HOME: casa }, args: [`--width=${w}`, `--height=${h}`], extraPrefsFirefox: { 'webgl.force-enabled': true, 'media.volume_scale': '0.0', 'media.autoplay.default': 0 }, defaultViewport: vista, protocolTimeout: 240000 } : { executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: profilo, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', '--autoplay-policy=no-user-gesture-required', `--window-size=${w},${h}`], defaultViewport: vista, protocolTimeout: 240000 });
  const chiudi = async () => { const p = b.process(); try { await b.close(); } catch {} p?.stdout?.destroy(); p?.stderr?.destroy(); srv.close(); srv.closeAllConnections?.(); try { fs.rmSync(profilo, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }); } catch {} }; // Chrome può lasciare acceso il suo aggiornamento, che eredita questi canali: senza chiuderli Node non finisce
  const pag = (await b.pages())[0] || (await b.newPage()), errori = []; pag.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warn') errori.push(t); if (!zitto && (m.type() !== 'warn' || errori.length < 12)) console.log(`[${m.type()}]`, t.slice(0, 1800)); }); pag.on('pageerror', (e) => { errori.push(String(e)); console.log('[ERRORE]', String(e.stack || e).slice(0, 1500)); }); pag.on('requestfailed', (r) => console.log('[RETE]', r.url())); pag.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) console.log('[RETE]', r.status(), r.url()); });
  await pag.goto(`http://127.0.0.1:${porta}/index.html?${grezza ? '' : 'prova&'}${query}`, { waitUntil: 'domcontentloaded' }); return { pag, errori, chiudi, porta };
}
export async function pronta(pag, errori, sec = 45) { // aspetta che il gioco sia pronto; se la pagina va in errore si ferma subito
  const t0 = Date.now(); while (!(await pag.evaluate('!!(window.__C && window.__C.pronto)'))) { const e = errori.find((x) => /Error|error:/.test(x) && !/404/.test(x)); if (e) throw new Error('pagina in errore: ' + e.slice(0, 300)); if (Date.now() - t0 > sec * 1000) throw new Error('non pronta dopo ' + sec + ' s'); await new Promise((f) => setTimeout(f, 120)); }
}
export async function foto(pag, file) { const d = await pag.evaluate(() => window.__C.foto()); fs.writeFileSync(file, Buffer.from(d.split(',')[1], 'base64')); }
if (process.argv[1] === import.meta.filename) {
  const viste = JSON.parse(fs.readFileSync(process.argv[2])), out = process.argv[3] || '/tmp/cnp/foto'; fs.mkdirSync(out, { recursive: true }); const t0 = Date.now(), { pag, chiudi, errori } = await apri({ query: process.env.Q || 'q=media' });
  try { await pronta(pag, errori); console.log('pronto in', Date.now() - t0, 'ms');
    for (const [nome, x, y, z, r, i, m] of viste) { await pag.evaluate((...a) => window.__C.vai(...a), x, y, z, r, i, m); await foto(pag, `${out}/${nome}.jpg`); const t = await pag.evaluate(() => window.__C.tempo(30)); console.log(nome.padEnd(14), JSON.stringify(t)); }
  } catch (e) { console.log('FALLITA', e.message); } finally { await chiudi(); console.log('errori:', errori.length); }
}
