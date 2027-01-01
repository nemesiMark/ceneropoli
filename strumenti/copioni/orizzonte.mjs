// js/orizzonte.js toglie dal disegno quello che sta nascosto dietro i palazzi: le immagini con e senza devono essere uguali. Le liste si fanno in un punto, poi l'occhio si sposta di 1,45 m e si disegna senza rifarle, come succede nel gioco.
// DOVE=strada,aperto,dentro,tetto,volo sceglie i posti, N quanti punti per posto (4 foto ciascuno), SEME ne sceglie altri, FOV=14 guarda con il mirino. Pochi punti diversi sparsi sono normali; un oggetto che manca ne cambia centinaia
export const opzioni = { q: process.env.QUAL || 'bassa', dpr: 1 };
export default async ({ vai, dico, errori }) => {
  await vai(async () => { const G = __C.G; localStorage.clear(); G.nuovaPartita(); await new Promise((f) => setTimeout(f, 300)); G.ondate.tPausa = 99999; G.giocatore.immortale = true; __C.avanti(1); __C.tempo(2); });
  for (const dove of (process.env.DOVE || 'strada,aperto,dentro,tetto,volo').split(',')) {
  const P = { n: +(process.env.N || 14), seme: +(process.env.SEME || 5), sposta: 1.45, dove, fov: +(process.env.FOV || 74) };
  const r = await vai(async (P) => {
    const m = __C.motore, { THREE, M, cam } = __C, S = 480, H = 3.3, N2 = S * S, O = m.palazzi.orizzonte, vero = O.coperto.bind(O), W = 960, A = 600; let s = P.seme; const ca = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < 9; i++) ca();
    const rt = new THREE.WebGLRenderTarget(W, A, { type: THREE.UnsignedByteType, depthBuffer: true }), a = new Uint8Array(W * A * 4), b = new Uint8Array(W * A * 4), X = M.stradeX.map(([q, w]) => q + w / 2), Z = M.stradeZ.map(([q, w]) => q + w / 2);
    cam.fov = P.fov; cam.aspect = W / A; cam.updateProjectionMatrix();
    const punto = () => {
      if (P.dove === 'strada') { const suX = ca() < 0.5, c = suX ? X : Z, v = c[Math.floor(ca() * c.length)] + (ca() - 0.5) * 6, w = 8 + ca() * 464; return [suX ? v : w, 1.7, suX ? w : v]; }
      if (P.dove === 'aperto') for (;;) { const x = 2 + ca() * 476, z = 2 + ca() * 476, k = Math.floor(z) * S + Math.floor(x); if (!M.edDi[k] && !M.pieno[k]) return [x, M.quotaBase(x, z) + 1.7, z]; }
      if (P.dove === 'dentro') for (;;) { const e = M.vis[Math.floor(ca() * M.vis.length)], f = Math.floor(ca() * e.n), x = e.x0 + 1 + ca() * (e.w - 2), z = e.z0 + 1 + ca() * (e.d - 2), k = f * N2 + Math.floor(z) * S + Math.floor(x); if (M.pav[k]) return [x, f * H + 1.7, z]; }
      if (P.dove === 'tetto') for (;;) { const e = M.vis[Math.floor(ca() * M.vis.length)], bordo = ca() < 0.5, x = bordo ? (ca() < 0.5 ? e.x0 + 0.6 : e.x1 - 0.6) : e.x0 + 1 + ca() * (e.w - 2), z = e.z0 + 1 + ca() * (e.d - 2); return [x, e.n * H + 1.7, z]; }
      return [ca() * 480, 20 + ca() * 60, ca() * 480]; // volo
    };
    const disegna = (buf) => { const r = m.r; r.setRenderTarget(rt); r.clear(true, true, true); r.render(m.scena, cam); r.readRenderTargetPixels(rt, 0, 0, W, A, buf); };
    const esiti = []; let somma = 0, tr = [0, 0];
    for (let i = 0; i < P.n; i++) {
      const E = punto(), yaw = ca() * 6.283, v = [ca() - 0.5, ca() - 0.5, ca() - 0.5], l = Math.hypot(...v), d = v.map((q) => q / l * P.sposta), gy = (ca() - 0.5) * 0.16, gx = (ca() - 0.5) * 0.1, ix = (ca() - 0.6) * 0.5;
      const k = Math.floor(E[2] + d[2]) * S + Math.floor(E[0] + d[0]); if (M.pieno[k] && E[1] < M.pieno[k] * H) { i--; continue; } if (P.dove === 'strada' || P.dove === 'aperto') { let muro = false; for (const u of [-0.4, 0.4]) for (const w of [-0.4, 0.4]) { const c = Math.floor(E[2] + d[2] + w) * S + Math.floor(E[0] + d[0] + u); if (M.pieno[c] || M.edDi[c]) muro = true; } if (muro) { i--; continue; } } if (E[1] + d[1] < M.quotaBase(Math.min(479, Math.max(0, E[0] + d[0])), Math.min(479, Math.max(0, E[2] + d[2]))) + 0.5) d[1] = Math.abs(d[1]);
      for (let g = 0; g < 4; g++) {
        for (const [q, buf] of [[0, a], [1, b]]) {
          O.coperto = q ? vero : () => false; O.aperti++; m.palazzi.prima.x = 1e9; m.oggetti.ult.x = 1e9; cam.position.set(...E); cam.rotation.set(ix, yaw + g * 1.5708, 0, 'YXZ'); cam.updateMatrixWorld(); m.citta.aggiorna(cam); m.oggetti.aggiorna(cam, m.q.lontano, null); tr[q] += m.palazzi.conta.triangoli;
          cam.position.set(E[0] + d[0], E[1] + d[1], E[2] + d[2]); cam.rotation.set(ix + gx, yaw + g * 1.5708 + gy, 0, 'YXZ'); cam.updateMatrixWorld(); disegna(buf);
        }
        let n = 0, x0 = W, y0 = A, x1 = 0, y1 = 0; for (let j = 0; j < a.length; j += 4) if (Math.abs(a[j] - b[j]) + Math.abs(a[j + 1] - b[j + 1]) + Math.abs(a[j + 2] - b[j + 2]) > 12) { n++; const x = (j >> 2) % W, y = A - 1 - ((j >> 2) / W | 0); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        somma += n; if (n) esiti.push({ n, E: E.map((q) => +q.toFixed(2)), d: d.map((q) => +q.toFixed(2)), r: +(yaw + g * 1.5708).toFixed(3), gy: +gy.toFixed(3), gx: +gx.toFixed(3), ix: +ix.toFixed(3), zona: [x0, y0, x1, y1] });
      }
      await new Promise((f) => setTimeout(f, 0));
    }
    O.coperto = vero; rt.dispose(); esiti.sort((a, b) => b.n - a.n); return { coppie: P.n * 4, diverse: esiti.length, punti: somma, tr, peggiori: esiti.slice(0, 8), err: m.r.getContext().getError() };
  }, P);
  dico(dove.padEnd(7), 'foto', r.coppie, 'punti diversi', r.punti, 'su', r.coppie * 576000, 'triangoli dei palazzi da', (r.tr[0] / r.coppie / 1000).toFixed(0) + ' a', (r.tr[1] / r.coppie / 1000).toFixed(0) + ' mila'); if (r.err) errori.push('gl ' + r.err); for (const e of r.peggiori) if (e.n > 250) errori.push(`${dove}: ${e.n} punti diversi ${JSON.stringify(e)}`);
  }
};
