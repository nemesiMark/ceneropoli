// Motore grafico: carica i dati, costruisce la città e disegna un fotogramma. Il gioco vero sta negli altri file.
import * as THREE from 'three';
import { creaMappa, S, H } from './mappa.js';
import { creaGeometria } from './geometria.js';
import { creaLuce } from './luce.js';
import { U, STR_U, OPZ, creaRumore, vicinanza } from './materiali.js';
import { Carico, binario, json, strati, soloAlfa, volume3D } from './carica.js';
import { creaCitta } from './citta.js';
import { Palazzi } from './palazzi.js';
import { Sfondo } from './sfondo.js';
import { Orizzonte } from './orizzonte.js';
import { Ombre } from './ombre.js';
import { Oggetti, OGG_U, VEI_U } from './oggetti.js';
import { NAT_U } from './natura.js';
import { TRAME } from './strati.js';
import { verde } from './verde.js';
import { Decoro } from './decoro.js';
import { Ambiente } from './ambiente.js';
import { Post } from './post.js';
import { Corpi } from './corpi.js';
export const QUALITA = {
  bassa: { sup: 512, ogg: 256, vei: 512, est: 512, foglio: 0.5, omA: 2048, omB: 1024, msaa: 0, ao: 0, raggi: 0, dpr: 1, min: 0.6, lontano: 0.7, zombie: 60 },
  media: { sup: 1024, ogg: 512, vei: 1024, est: 1024, foglio: 0.75, omA: 4096, omB: 1024, msaa: 4, ao: 7, raggi: 8, dpr: 1.25, min: 0.6, lontano: 1, zombie: 90 },
  alta: { sup: 1024, ogg: 512, vei: 1024, est: 1024, foglio: 1, omA: 4096, omB: 2048, msaa: 4, ao: 12, raggi: 14, dpr: 2, min: 0.5, lontano: 1.5, zombie: 100 },
};
const n2 = (i) => String(i).padStart(2, '0'), respira = () => new Promise((f) => setTimeout(f, 0));
export class Motore {
  constructor(canvas, q = 'media') {
    this.q = QUALITA[q] || QUALITA.media; OPZ.nitido = !this.q.msaa; const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' })); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false; r.autoClear = false;
    // valori «flat» degli shader: WebGL li prende dall'ultimo vertice, le schede Apple e Windows dal primo. Senza questa riga il browser riscrive gli indici a ogni chiamata di disegno (memoria e tempo).
    // Vale perché in ogni triangolo i tre vertici hanno lo stesso valore: chi aggiunge un valore «flat» deve rispettarlo
    const pv = r.getContext().getExtension('WEBGL_provoking_vertex'); pv?.provokingVertexWEBGL(pv.FIRST_VERTEX_CONVENTION_WEBGL);
    this.scena = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(74, 1, 0.08, 1100); this.scOmbre = []; this.post = new Post(r, this.q); this.scala = 1; this.adatta = 1; this.media = 16; this.attesa = 0; this.stabile = 0; this.dinamica = true; this.soglia = 18.5; this.prima = 0; this.tetto = 1.1; this.divieto = 0; this.pena = 30; this.corto = 16; this.limite = 0; this.basso = 0; this.certo = 0; this.torcia = 0; this.lampo = 0; this.effetti = null; this.finestra();
  }
  async prepara(avviso) {
    const C = new Carico(avviso), { r, q } = this, serie = (d, n, e) => Array.from({ length: n }, (_, i) => `assets/${d}/${n2(i)}${e}`); C.attendi(14); await respira();
    const lavori = Promise.all([binario('assets/oggetti/oggetti.bin', C), json('assets/oggetti/oggetti.json', C), strati(r, serie('superfici', 27, 'c.webp'), q.sup, true, C, q.sup !== 1024), strati(r, serie('superfici', 27, 'n.jpg'), 512, false, C), binario('assets/veicoli/veicoli.bin', C), json('assets/veicoli/veicoli.json', C), binario('assets/mobili/mobili.bin', C), json('assets/mobili/mobili.json', C), binario('assets/esterni/esterni.bin', C), json('assets/esterni/esterni.json', C), binario('assets/trame/oggetti.bin', C), binario('assets/palazzi/palazzi.bin', C), json('assets/palazzi/palazzi.json', C)]); C.attendi(2);
    const M = (this.M = creaMappa()); C.fatto(); await respira(); const G = creaGeometria(M); C.fatto(); await respira(); const L = (this.L = creaLuce(M)); C.fatto(); await respira();
    U.tLuce.value = volume3D(L.dati, S, S, 14, THREE.RGBAFormat, true); U.tMuri.value = volume3D(L.muri, S, S, 14, THREE.RedFormat, false); U.tRum.value = creaRumore(); C.fatto(); await respira();
    const [bin, info, alb, tec, binV, infoV, binM, infoM, binE, infoE, binT, binP, infoP] = await lavori; STR_U.tAlb.value = alb; STR_U.tTec.value = tec; const ns = (infoM.primoStrato = info.strati.length), foto = (e) => [...serie('oggetti', ns, e), ...serie('mobili', infoM.strati.length, e)]; // oggetti e mobili stanno nella stessa serie di strati
    const nv = infoV.strati.length, serieV = (e) => Array.from({ length: nv }, (_, i) => `assets/veicoli/${i}${e}`); NAT_U.uLatoN.value = q.est; [NAT_U.tNA.value, NAT_U.tNT.value, OGG_U.tOA.value, OGG_U.tOT.value, VEI_U.tOA.value, VEI_U.tOT.value] = await Promise.all([strati(r, serie('esterni', infoE.strati.length, 'c.webp'), q.est, true, C, q.est !== 1024), strati(r, serie('esterni', infoE.strati.length, 'n.jpg'), q.est / 2, false, C, q.est !== 1024), strati(r, foto('c.webp'), q.ogg, true, C, q.ogg !== 512), strati(r, foto('n.jpg'), 256, false, C), strati(r, serieV('c.webp'), q.vei, true, C, q.vei !== 1024), strati(r, serieV('n.jpg'), 512, false, C, true)]);
    { const l = infoE.strati.flatMap((s, i) => (s.a ? [i] : [])); l.forEach((s, k) => { NAT_U.uStrR.value[s] = k; }); NAT_U.tNR.value = soloAlfa(r, NAT_U.tNA.value, q.est, l); }
    const O = new Orizzonte(M); this.palazzi = new Palazzi(M, binP, infoP, O); this.misura(); this.citta = creaCitta(M, G, this.palazzi, new Sfondo(binP, infoP.sfondo, O), O); this.scena.add(this.citta.gruppo); await respira(); verde(M, infoE.oggetti); OGG_U.tDet.value = await strati(r, TRAME.map((_, i) => `assets/trame/${i}.jpg`), Math.min(512, q.ogg), false, C, q.ogg < 512); this.oggetti = new Oggetti(M, [{ bin, info, trama: new Uint8Array(binT) }, { bin: binM, info: infoM }, { bin: binV, info: infoV, vei: true }, { bin: binE, info: infoE }], O); this.scena.add(this.oggetti.gruppo); await respira();
    const d = (this.decoro = await new Decoro(M).crea(q.foglio)); this.scena.add(d.gruppo); C.fatto(); await respira();
    this.corpi = new Corpi(); await this.corpi.carica(r, C, q); this.scena.add(this.corpi.scena); this.scOmbre.push(this.corpi.scOmbra);
    this.ombre = new Ombre(r, q.omA, q.omB); this.ambiente = new Ambiente(this.ombre, [this.citta.scOmbra, this.oggetti.scOmbra, d.scOmbra]);
  }
  finestra() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, this.q.dpr); this.r.setPixelRatio(1); this.r.setSize(Math.round(w * d), Math.round(h * d), false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.misura(); }
  misura() { const c = this.r.domElement, h = Math.max(64, Math.round(c.height * this.scala / 2) * 2); this.post.misura(Math.max(64, Math.round(c.width * this.scala / 2) * 2), h); if (this.palazzi) this.palazzi.dist = Math.max(0.7, Math.min(Math.sqrt(this.q.lontano), h / 1125)); } // con meno punti sullo schermo il dettaglio dei palazzi si ferma più vicino
  regola(dt) { // se il computer fatica abbassa la risoluzione della scena, a scatti e con calma
    const d = Math.min(60, dt * 1000); this.media += (Math.min(d, this.media * 2.2) - this.media) * 0.04; this.corto += (d - this.corto) * (d < this.corto ? 1 : 0.012); // tempo medio, dove uno scatto isolato conta poco, e fotogramma più corto degli ultimi secondi
    this.attesa -= dt; this.divieto -= dt; this.certo -= dt; if (!this.dinamica || this.attesa > 0) return; if (this.limite && this.corto < this.limite * 0.75) { this.limite = 0; this.soglia = 18.5; this.certo = 60; } // un fotogramma più corto del limite: lo schermo sa fare di meglio
    const m = this.media, S = this.soglia, min = this.q.min; let s = this.scala;
    if (this.basso && m > this.basso * 1.1) { this.limite = this.basso = 0; this.soglia = 18.5; this.certo = 120; this.tetto = 1; this.divieto = this.pena; s = min; this.attesa = 1.6; } // la risoluzione piena ha rallentato il gioco: il limite era la scheda grafica
    else if (m > S) {
      this.stabile = this.basso = 0; if (s > min) { this.prima ||= m; this.tetto = s; this.divieto = this.pena = Math.min(600, this.pena * 2); s = Math.max(min, s - Math.min(0.24, Math.max(0.08, s * (1 - Math.sqrt(S * 0.94 / m))))); this.attesa = 1.6; }
      else if (this.prima && m > this.prima * 0.95 && m < 45 && this.corto > m * 0.9 && this.certo <= 0) { this.limite = this.basso = m; this.soglia = m * 1.11; this.prima = 0; this.tetto = 1.1; s = 1; this.attesa = 3; } // scendere non è servito e i fotogrammi sono tutti uguali: il limite è lo schermo (50 o 30 Hz) o il processore, quindi si torna alla risoluzione piena
    } else { this.prima = this.basso = 0; if (m < S * 0.914 && s < 1 && this.stabile++ > 400) { this.stabile = 0; const su = Math.min(1, s + 0.06); if (su < this.tetto - 0.04 || this.divieto <= 0) { s = su; this.attesa = 6; } } } // la risoluzione che ha appena fallito si riprova dopo uno, due, quattro minuti
    if (s !== this.scala) { this.scala = s; this.misura(); }
  }
  disegna(dt) {
    const { cam, r } = this; cam.updateMatrixWorld(); U.uT.value = (U.uT.value + dt) % 3600; r.info.reset(); this.ambiente.passo(dt); this.citta.aggiorna(cam); NAT_U.uVi.value = vicinanza(cam); this.oggetti.aggiorna(cam, this.q.lontano, this.fuoco); U.uNeb.value.x = this.ambiente.ult.neb[0] * (0.55 + 0.45 * vicinanza(cam)); // con l'ottica la foschia copre meno
    const p = cam.position, [c, l] = this.L.leggi(p.x, p.y, p.z), luce = c * 0.92 + Math.min(1, l) * 0.28 + 0.06; const meta = Math.min(5, Math.pow(1 / Math.max(luce, 0.04), 0.6)); this.adatta += (meta - this.adatta) * (1 - Math.exp(-dt * (meta > this.adatta ? 0.9 : 2.2))); const f = this.post.mFin.uniforms; f.uE.value = U.uEsp.value = this.ambiente.espo * this.adatta; f.uVolK.value = this.ambiente.vol; this.post.mLum.uniforms.uC.value.x = this.ambiente.chiave; f.uLampo.value = this.lampo + (this.effetti ? this.effetti.lampo : 0); this.decoro.aggiorna(cam, dt, this.effetti, this.q.lontano); if (this.effetti) this.effetti.passo(dt, cam);
    this.ombre.vicino(this.ambiente.dir, this.fuoco || p, [this.oggetti.scVicino, ...this.scOmbre], this.fuoco ? 40 : 26); r.setRenderTarget(this.post.scena); r.clear(true, true, false); r.render(this.scena, cam); this.post.finisci(cam, dt); this.decoro.mac.dopo(); if (this.effetti) this.effetti.mac.dopo();
  }
}
