// File chiesti dal gioco, con il loro peso; file di assets, js e vendor mai chiesti; indirizzi esterni (devono essere zero).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { pronta } from '../prova.mjs';
export const opzioni = { w: 1200, h: 700, q: process.env.QUAL || 'media' };
export default async ({ pag, vai, dico, errori }) => {
  const radice = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, ''), visti = new Map(); let fase = 'carica', fuori = new Set();
  pag.on('response', async (r) => { const u = new URL(r.url()); if (!/^https?:/.test(u.protocol)) return; if (!/^(127|localhost)/.test(u.hostname)) fuori.add(u.href); if (!visti.has(u.pathname)) visti.set(u.pathname, [fase, r.status()]); });
  await pag.reload(); await pronta(pag, errori, 60);
  await vai(async () => { const G = __C.G; localStorage.clear(); G.nuovaPartita(); await new Promise((f) => setTimeout(f, 300)); G.ondate.tPausa = 99999; G.tGuida = 99; G.iGuida = 9; G.giocatore.immortale = true; __C.avanti(1); }); fase = 'gioco';
  await vai(async () => { const G = __C.G; for (const id of ['piede', 'machete', 'katana', 'pistola', 'pompa', 'mitraglietta', 'assalto', 'precisione', 'pesante', 'fiamme', 'granate', 'folgore']) { G.lotta.prendi(id); await G.mano.prepara(id); __C.avanti(1.2); } __C.tempo(4, 1 / 60); G.lotta.scegli('precisione'); __C.avanti(1.4); G.com.des = true; __C.avanti(1); __C.tempo(4, 1 / 60); G.com.des = false; for (const m of [0, 1, 2, 3, 4, 5]) { __C.motore.ambiente.vai(m, true); __C.tempo(2, 1 / 60); } G.soldi = 99999; });
  await vai(async () => { const G = __C.G; G.apriNegozio(); const N = G.negozio; for (const e of document.querySelectorAll('[data-voce],[data-id],#negozio button')) { try { e.click(); } catch { /* voce non premibile */ } } await new Promise((f) => setTimeout(f, 900)); }); await new Promise((f) => setTimeout(f, 800));
  const tutti = []; const giro = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) giro(p); else if (f.name !== '.DS_Store') tutti.push('/' + path.relative(radice, p)); } }; for (const d of ['assets', 'js', 'vendor']) giro(path.join(radice, d));
  const peso = (l) => (l.reduce((s, f) => s + (fs.existsSync(radice + f) && fs.statSync(radice + f).isFile() ? fs.statSync(radice + f).size : 0), 0) / 1048576).toFixed(1) + ' MB';
  const di = (n) => [...visti].filter(([, v]) => v[0] === n).map(([k]) => k); dico('al caricamento', di('carica').length, 'file', peso(di('carica'))); dico('in gioco', di('gioco').length, 'file', peso(di('gioco')), di('gioco').join(' ').slice(0, 900)); const mai = tutti.filter((f) => !visti.has(f)); dico('mai chiesti', mai.length, peso(mai), mai.join(' ').slice(0, 2500)); dico('indirizzi esterni', [...fuori]); dico('risposte non riuscite', [...visti].filter(([, v]) => v[1] >= 400).map(([k, v]) => k + ' ' + v[1]));
};
