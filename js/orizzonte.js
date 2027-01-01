// Che cosa resta nascosto dietro i palazzi: quello che nessuno può vedere non si disegna. Lo usano palazzi.js, oggetti.js, sfondo.js e citta.js.
// Un palazzo chiude lo sguardo da terra fino al tetto, o fino al primo piano aperto da uno squarcio. In ogni direzione un raggio cammina sulla mappa e segna fino a che pendenza lo sguardo è chiuso, e da quale distanza in poi.
// Prudenza: i palazzi si restringono di 2 m e si abbassano di 1,5 m. Così la risposta vale anche se chi guarda si sposta di 1,5 m prima che le liste siano rifatte, e tra un raggio e l'altro non si perde nessuna fessura.
import { S, H } from './mappa.js';
import { SCHEMI } from './danni.js';
import { lato } from './lati.js';

const BORDO = 48, G = S + BORDO * 2, RAGGI = 1024, PASSI = 12, ANG = 2 * Math.PI / RAGGI, GIU = 1.5, ALTO = 140; // BORDO: metri oltre il confine, dove sta la prima fila di palazzi. ALTO: niente in città arriva più su

export class Orizzonte {
  constructor(M) {
    const p = (this.piani = new Uint8Array(G * G)), chiusi = [...M.edifici.filter((e) => e && !e.aperto), ...M.oltre]; this.magri = new Uint8Array(G * G); this.suoi = new Map(); this.riga = new Uint8Array(G * G);
    const metti = (x0, z0, x1, z1, f) => { for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { const c = (z + BORDO) * G + x + BORDO; if (x < 0 || z < 0 || x >= S || z >= S) { p[c] = f; continue; } const s = M.scavo[z * S + x]; let n = f; if (s) for (n = 0; n < f && !(s >> n & 1);) n++; p[c] = n; } };
    for (const e of chiusi) { metti(e.x0, e.z0, e.x1, e.z1, e.n); for (const [x0, z0, x1, z1, n] of e.parti || []) metti(x0, z0, x1, z1, n); }
    for (const e of M.vis) { // visitabili: chiudono lo sguardo finché dietro le finestre c'è la stanza finta
      metti(e.x0, e.z0, e.x1, e.z1, e.n); for (const s of e.squarci || []) { const L = lato(e, s.lato), q = SCHEMI[s.q]; for (let t = s.t; t < s.t + q.P; t++) for (let d = 0; d < q.D; d++) { const c = L.cella(t, d), k = (Math.floor(c / S) + BORDO) * G + c % S + BORDO; p[k] = Math.min(p[k], s.f); } }
      const w = e.x1 - e.x0, l = new Uint8Array(w * (e.z1 - e.z0)); for (let i = 0; i < l.length; i++) l[i] = p[(e.z0 + BORDO + Math.floor(i / w)) * G + e.x0 + BORDO + i % w]; this.suoi.set(e.id, l);
    }
    this.dist = new Float32Array(RAGGI * PASSI); this.pend = new Float32Array(RAGGI * PASSI); this.quanti = new Uint8Array(RAGGI); this.vers = new Uint32Array(RAGGI); this.v = 1; this.aperti = 0; this.x = this.y = this.z = 1e9; this.restringi(0, 0, G, G);
  }
  restringi(x0, z0, x1, z1) { // ogni cella prende il minimo delle celle entro 2 m
    const { piani: p, magri: m, riga: r } = this, min = Math.min; x0 = Math.max(2, x0); z0 = Math.max(2, z0); x1 = min(G - 2, x1); z1 = min(G - 2, z1);
    for (let z = z0 - 2; z < z1 + 2; z++) for (let x = x0, c = z * G + x0; x < x1; x++, c++) r[c] = p[c] && min(p[c - 2], p[c - 1], p[c], p[c + 1], p[c + 2]);
    for (let z = z0; z < z1; z++) for (let x = x0, c = z * G + x0; x < x1; x++, c++) m[c] = r[c] && min(r[c - 2 * G], r[c - G], r[c], r[c + G], r[c + 2 * G]);
  }
  apri(e, aperto) { // aperto: si disegna l'interno, quindi attraverso porte e finestre si vede oltre
    const l = this.suoi.get(e.id), w = e.x1 - e.x0; for (let i = 0; i < l.length; i++) this.piani[(e.z0 + BORDO + Math.floor(i / w)) * G + e.x0 + BORDO + i % w] = aperto ? 0 : l[i];
    this.restringi(e.x0 + BORDO - 2, e.z0 + BORDO - 2, e.x1 + BORDO + 2, e.z1 + BORDO + 2); this.v++; this.aperti++; // aperti: cambia ogni volta, così chi ha già una lista sa che deve rifarla
  }
  da(p) { if (p.x !== this.x || p.y !== this.y || p.z !== this.z) { this.x = p.x; this.y = p.y; this.z = p.z; this.v++; } return this; } // da dove si guarda
  raggio(b) { // pendenze sempre crescenti, ognuna con la distanza da cui vale
    const { magri, dist, pend, x, z } = this, a = b * ANG, dx = Math.cos(a), dz = Math.sin(a), su = ALTO - this.y, giu = GIU + this.y, i0 = b * PASSI, sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ix = 1 / Math.max(Math.abs(dx), 1e-9), iz = 1 / Math.max(Math.abs(dz), 1e-9);
    let cx = Math.floor(x), cz = Math.floor(z), tx = (dx > 0 ? cx + 1 - x : x - cx) * ix, tz = (dz > 0 ? cz + 1 - z : z - cz) * iz, t = 0, h0 = 0, p = -1e9, n = 0; cx += BORDO; cz += BORDO; this.vers[b] = this.v;
    while (cx >= 0 && cz >= 0 && cx < G && cz < G && p * t < su) {
      const h = magri[cz * G + cx];
      if (h !== h0) for (let k = 0; k < 2; k++) { // k = 0: fine del tratto di prima, conta se il suo tetto è più basso degli occhi. k = 1: inizio del tratto nuovo, conta se è più alto
        const f = k ? h : h0, v = f * H - giu; if (!f || t <= 0 || v >= 0 !== (k === 1) || v / t <= p) continue; p = v / t; if (n === PASSI) n--; dist[i0 + n] = t; pend[i0 + n++] = p;
      }
      h0 = h; if (tx < tz) { t = tx; tx += ix; cx += sx; } else { t = tz; tz += iz; cz += sz; }
    }
    this.quanti[b] = n;
  }
  coperto(x, z, r, alto) { // vero se un cilindro di raggio r attorno a (x, z), alto fino a «alto», è tutto nascosto
    const dx = x - this.x, dz = z - this.z, d = Math.sqrt(dx * dx + dz * dz), da = d - r; if (da < 3) return false;
    const { dist, pend, quanti, vers, v } = this, y = alto - this.y, p = y > 0 ? y / da : y / (d + r), a = Math.atan2(dz, dx), m = Math.asin(r / d), b1 = Math.ceil((a + m) / ANG);
    for (let b = Math.floor((a - m) / ANG); b <= b1; b++) { const q = b & (RAGGI - 1), i0 = q * PASSI; if (vers[q] !== v) this.raggio(q); let i = i0 + quanti[q] - 1; while (i >= i0 && dist[i] > da) i--; if (i < i0 || pend[i] < p) return false; }
    return true;
  }
}
