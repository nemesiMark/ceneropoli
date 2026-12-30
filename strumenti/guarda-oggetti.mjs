// Foglio di foto degli oggetti del gioco, senza browser.
//   node guarda-oggetti.mjs foto.png colonne [nome,nome,…] [larghezza altezza]
// Senza nomi disegna tutto. LIV=1 mostra il secondo livello di dettaglio, GIRO=gradi gira gli oggetti, ALTO=0.6 alza la camera, RACCOLTA=mobili sceglie la cartella (esterni, oggetti, mobili).
// DA=x,y,z e VERSO=x,y,z mettono la camera in un punto preciso (misure del modello), CAMPO=gradi la allarga.
import { Vista, foglio } from './vista.mjs';
import { leggiRaccolte, mostra } from './raccolte.mjs';
const [uscita = '/tmp/foto.png', col = 6, nomi = '', W = 200, H = 180] = process.argv.slice(2), { LIV = 0, GIRO = 30, ALTO = 0.45, RACCOLTA, DA, VERSO, CAMPO = 60 } = process.env, raccolte = leggiRaccolte(RACCOLTA);
const scelti = nomi ? nomi.split(',') : raccolte.flatMap((r) => Object.keys(r.info.oggetti)), viste = [];
for (const nome of scelti) {
  const r = raccolte.find((x) => x.info.oggetti[nome]); if (!r) { console.log('manca', nome); continue; } const d = r.info.oggetti[nome].dim, o = r.info.oggetti[nome], [v0, nv] = o.lod[0]; let mn = [9e9, 9e9, 9e9], mx = [-9e9, -9e9, -9e9]; for (let i = v0; i < v0 + nv; i++) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], r.p[i * 3 + c]); mx[c] = Math.max(mx[c], r.p[i * 3 + c]); }
  const m = mn.map((a, c) => (a + mx[c]) / 2), R = Math.hypot(...d) / 2, g = GIRO * Math.PI / 180, q = R / Math.sin(16 * Math.PI / 180) * 0.96, v = new Vista(+W, +H, { luce: 0.75 }); DA ? v.camera(DA.split(',').map(Number), VERSO.split(',').map(Number), +CAMPO) : v.camera([m[0] + Math.sin(g) * q * Math.cos(+ALTO), m[1] + Math.sin(+ALTO) * q, m[2] + Math.cos(g) * q * Math.cos(+ALTO)], m, 32); await mostra(v, r, nome, undefined, +LIV); viste.push(v);
}
await foglio(viste, +col, uscita); console.log(scelti.map((n, k) => (k % col ? '' : '\n') + n).join(' '));
