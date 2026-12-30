// Un giocatore automatico per le prove: mira, spara, si sposta, ricarica, compra. Si carica nella pagina con import('/strumenti/automa.js').
// Usa gli stessi comandi di una persona (tasti, mouse) con riflessi umani: giro della visuale limitato, errore di mira, tempo di reazione.
const lim = (x, a, b) => (x < a ? a : x > b ? b : x), norma = (a) => { a %= Math.PI * 2; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
export class Automa {
  constructor(G, o = {}) { Object.assign(this, { G, giro: 5.5, errore: 0.014, reazione: 0.28, testa: 0.5, muove: true, bombe: true, t: 0, tz: null, tVisto: 0, ex: 0, ey: 0, tE: 0, lato: 1, tLato: 0, tBomba: 0, danni: 0 }, o); }
  tasto(k) { this.G.com.nuovi.add(k); }
  tieni(k, v) { const g = this.G.com.giu; v ? g.add(k) : g.delete(k); }
  arma() { // sceglie l'arma adatta tra quelle che hanno colpi
    const l = this.G.lotta, d = this.z ? this.z.d : 20, quanti = this.vicini; const ord = quanti >= 7 && d > 7 ? ['granate', 'folgore', 'pesante', 'fiamme', 'assalto', 'mitraglietta', 'pompa', 'precisione', 'pistola'] : d < 7 ? ['fiamme', 'pesante', 'pompa', 'folgore', 'assalto', 'mitraglietta', 'pistola', 'precisione'] : ['pesante', 'assalto', 'folgore', 'mitraglietta', 'precisione', 'pistola', 'pompa'];
    for (const id of ord) if (l.armi.has(id)) { const a = l.armi.get(id), d2 = l.d(id); if (a.colpi >= (d2.consumo || 1) || l.mun[d2.mun] > 0) return id; } return l.lama;
  }
  passo(dt) {
    const { G } = this, { com, giocatore: g, lotta: l, orda, F, ondate: o, mano } = G, p = g.p; this.t += dt; com.sin = com.des = com.clicS = false; for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) com.giu.delete(k); if (!p.vivo) return;
    // bersaglio: il più vicino che si vede
    let m = null, vicini = 0, mx = 0, mz = 0; for (const z of orda.vivi) { if (z.vita <= 0) continue; if (z.d < 9) vicini++; if (z.d < 6) { mx += (p.x - z.x) / (z.d + 0.3); mz += (p.z - z.z) / (z.d + 0.3); } if (z.d > 70 || (m && z.d > m.d - 0.4)) continue; const h = z.P[13] || z.y + 1.5; if (!F.libera(g.occhio.x, g.occhio.y, g.occhio.z, z.P[12] || z.x, h, z.P[14] || z.z)) continue; m = z; } this.vicini = vicini;
    if (m !== this.tz) { this.tz = m; this.tVisto = 0; } this.tVisto += dt; this.z = m; if ((this.tE -= dt) < 0) { this.tE = 0.35; this.ex = (Math.random() - 0.5) * 2 * this.errore; this.ey = (Math.random() - 0.5) * 2 * this.errore; this.allaTesta = Math.random() < this.testa; }
    if (g.vita < 45 && l.kit > 0 && !mano.az && (!m || m.d > 2.5)) this.tasto('KeyH');
    const id = this.arma(); if (id !== l.scelta && !mano.az && !l.ric) { l.scegli(id); }
    if (m) {
      const i = this.allaTesta ? 12 : 6, x = m.P[i] || m.x, y = m.P[i + 1] || m.y + 1.3, z = m.P[i + 2] || m.z, dx = x - g.occhio.x, dy = y - g.occhio.y, dz = z - g.occhio.z, r = Math.atan2(-dx, -dz), inc = Math.atan2(dy, Math.hypot(dx, dz)), q = this.giro * dt, er = norma(r + this.ex - g.r - g.rinR), ei = inc + this.ey - g.i - g.rinI;
      g.r += lim(er, -q, q); g.i = lim(g.i + lim(ei, -q, q), -1.4, 1.4); const inMira = Math.abs(er) < 0.05 + 0.25 / Math.max(1, m.d) && Math.abs(ei) < 0.08 + 0.3 / Math.max(1, m.d);
      if (this.tVisto > this.reazione && inMira) { if (l.d(l.scelta).tipo === 'mischia') { if (m.d < 2) { com.sin = com.clicS = true; } } else if (m.d < (l.scelta === 'pompa' ? 14 : l.scelta === 'fiamme' ? 9 : l.scelta === 'pistola' ? 28 : 45)) { com.des = m.d > 12; com.sin = true; if (l.tSparo > Math.max(0.17, l.d(l.scelta).ritmo)) com.clicS = true; } }
      if (this.bombe && vicini >= 5 && m.d > 6 && (this.tBomba -= dt) < 0 && l.ordigni.granata > 0 && !mano.az) { l.ordigno = 'granata'; this.tasto('KeyG'); this.tBomba = 3; }
    } else if (l.scelta !== l.lama) { const a = l.arma, d = l.d(l.scelta); if (a.colpi < d.colpi * 0.7 && l.mun[d.mun] > 0 && !l.ric) this.tasto('KeyR'); }
    // con un'arma da mischia in mano va incontro al più vicino; se no si allontana da chi è troppo vicino, di lato e indietro
    if (this.muove && l.d(l.scelta).tipo === 'mischia') { if (m && m.d > 1.5) this.tieni('KeyW', true); }
    else if (this.muove && (mx || mz)) { const L = Math.hypot(mx, mz) || 1; mx /= L; mz /= L; const sr = Math.sin(g.r), cr = Math.cos(g.r), av = -mx * sr - mz * cr, la = mx * cr - mz * sr; if ((this.tLato -= dt) < 0) { this.tLato = 1.6; const dA = F.raggio(p.x, p.y + 1, p.z, mx, 0, mz, 5, 0.6); this.lato = dA.preso && dA.t < 2.5 ? (Math.random() < 0.5 ? -1 : 1) : 0; } if (av > 0.25) { this.tieni('KeyW', true); } else if (av < -0.25) this.tieni('KeyS', true); const lt = la + this.lato; if (lt > 0.3) this.tieni('KeyD', true); else if (lt < -0.3) this.tieni('KeyA', true); }
  }
  // spende i rottami come farebbe una persona: prima i colpi, poi un'arma nuova, poi i miglioramenti
  spesa() {
    const { G } = this, n = G.negozio, l = G.lotta, fatti = [], prova = (v) => { const o = n.voce(v); if (o.no || o.poco) return false; if (n.compra(v)) { fatti.push(v); return true; } return false; }; G.apriNegozio();
    for (const t of l.tipiUtili()) while (l.mun[t] < l.maxMun(t) * 0.45 && prova(`m:${t}`)); if (l.kit < 2) prova('e:kit');
    const lista = this.lista || ['pompa', 'mitraglietta', 'assalto', 'pesante', 'folgore', 'granate']; const manca = lista.find((x) => !l.haArma(x)); if (manca) { if (G.rottami >= n.voce(`a:${manca}`).prezzo) prova(`a:${manca}`); }
    if (G.giocatore.corazza < 20) prova('e:giubbotto') || 0; for (const e of ['casco', 'scarponi', 'zaino', 'riflessi']) if (G.rottami > 900) prova(`e:${e}`); while (l.ordigni.granata < 4 && G.rottami > 200 && prova('o:granata')); const mig = manca ? null : lista.filter((x) => l.haArma(x)); if (mig) for (const x of mig) prova(`a:${x}`); else if (G.rottami > 1200) prova(`a:${l.haArma('assalto') ? 'assalto' : l.haArma('mitraglietta') ? 'mitraglietta' : 'pistola'}`);
    G.chiudiNegozio(); return fatti;
  }
}
