// L'orda vera nella città vera, senza browser: gli zombie devono raggiungere la preda senza restare bloccati e senza attraversare muri e oggetti.
//   node prova-percorsi.mjs [seme] [posti all'aperto] [posti nelle stanze] [secondi]
// Dopo quattro controlli da fermo il gioco lascia passare uno zombie attraverso gli oggetti: qui non deve quasi mai succedere. In fondo ci sono i punti da guardare.
import fs from 'node:fs'; import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: ${JSON.stringify(new URL('../vendor/three/three.module.js', import.meta.url).href)}, shortCircuit: true }; return n(s, c); }`));
const { creaMappa, S, N2, caso } = await import('../js/mappa.js'), { creaGeometria } = await import('../js/geometria.js'), { creaNavigazione } = await import('../js/navigazione.js'), { creaFisica } = await import('../js/fisica.js'), { Corpi } = await import('../js/corpi.js'), { Orda } = await import('../js/zombie.js');
const [SEME = 1, FUORI = 8, DENTRO = 6, SEC = 40] = process.argv.slice(2).map(Number), M = creaMappa(); creaGeometria(M); const NAV = creaNavigazione(M), F = creaFisica(M), A = new URL('../assets/zombie/', import.meta.url).pathname, ab = (f) => { const b = fs.readFileSync(A + f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, js = (f) => JSON.parse(fs.readFileSync(A + f));
const C = new Corpi(); C.imposta(ab('corpi.bin'), js('corpi.json'), ab('moto.bin'), js('moto.json')); const o = new Orda({ M, F, NAV, corpi: C, max: 60 }); o.posa = () => {}; let R = caso(SEME); Math.random = () => R(); // senza ossa: contano solo i percorsi
const TIPO = ['vagante', 'vagante', 'corridore', 'vagante', 'strisciante', 'vagante', 'gonfio', 'corridore', 'corazzato', 'vagante', 'sputatore', 'vagante'], dt = 1 / 30; let male = 0;
for (const [nome, posti, dentro] of [["all'aperto", FUORI, false], ['nelle stanze', DENTRO, true]]) {
  const s = { zombie: 0, arrivati: 0, bloccati: 0, attraverso: 0, scavalcate: 0, fermi: 0 }, dove = [];
  for (let p = 0; p < posti; p++) {
    R = caso(SEME * 1000 + p); let g; for (;;) { // un posto a caso con abbastanza spazio attorno
      const k = Math.floor(R() * N2 * (dentro ? 8 : 1)), c = k % N2; if (NAV.quota[k] < -5 || M.blocco[k] || dentro !== !!M.edDi[c]) continue; g = { x: c % S + 0.5, y: NAV.quota[k], z: Math.floor(c / S) + 0.5, vivo: true, su: null }; for (const z of [...o.vivi]) C.libera(z); o.vivi.length = 0; o.nodo = -1; o.subito(g);
      let n = 0; for (let q = 0; q < 400; q++) { const i = NAV.nodoVicino(g.x + R() * 40 - 20, g.y, g.z + R() * 40 - 20, 1); if (i >= 0 && NAV.dist[i] < 70) n++; } if (n > 60) break;
    }
    const Z = []; for (let q = 0; Z.length < 36 && q < 6000; q++) { const a = R() * 6.283, d = 12 + R() * 26, i = NAV.nodoVicino(g.x + Math.sin(a) * d, dentro && R() < 0.4 ? 0 : g.y, g.z + Math.cos(a) * d, 1); if (i < 0 || M.blocco[i] || NAV.dist[i] > 75 || NAV.dist[i] < 12) continue; const e = i % N2, z = o.crea(TIPO[Z.length % TIPO.length], e % S + 0.5, NAV.quota[i], Math.floor(e / S) + 0.5); if (z) Z.push(z); }
    s.zombie += Z.length; for (let t = 0; t < SEC; t += dt) { o.passo(dt, g); for (const z of Z) { if (z.arr) continue; if (z.d < 1.6 && Math.abs(z.y - g.y) < 1.7) { z.arr = true; s.arrivati++; continue; } if (z.stato === 'scavalca' && z.pS !== 'scavalca') s.scavalcate++; z.pS = z.stato; if (z.fermo === 2 && z.pF !== 2) s.bloccati++; z.pF = z.fermo; if (z.passa > 0 && !z.fan) { z.fan = true; s.attraverso++; dove.push(['attraversa', { tipo: z.tipo, x: z.x, y: z.y, z: z.z, d: z.d }]); } if (Math.abs(t - SEC + 8) < dt / 2) { z.x8 = z.x; z.y8 = z.y; z.z8 = z.z; z.d8 = z.dist; } } }
    for (const z of Z) if (!z.arr && !(z.coda > 0) && z.d8 - z.dist < 3 && Math.hypot(z.x - z.x8, z.y - z.y8, z.z - z.z8) < 1) { s.fermi++; dove.push(['fermo', z]); }
  }
  console.log(`${nome}: ${s.zombie} zombie, ${s.arrivati} arrivati, ${s.scavalcate} scavalcate, ${s.bloccati} bloccati per 1,6 s, ${s.attraverso} passati attraverso, ${s.fermi} fermi alla fine`); for (const [n, z] of dove.slice(0, 12)) console.log(`  ${n} ${z.tipo} in ${z.x.toFixed(1)} ${z.y.toFixed(1)} ${z.z.toFixed(1)}, preda a ${z.d.toFixed(1)} m`); male += s.attraverso + s.fermi > Math.max(1, s.zombie * 0.01);
}
console.log(male ? 'MALE: troppi zombie bloccati' : 'OK: i percorsi sono liberi'); process.exit(male ? 1 : 0);
