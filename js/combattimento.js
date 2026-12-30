// Combattimento: armi, colpi, ricariche, lame, ordigni lanciati o posati, difese.
import * as THREE from 'three';
import { S, N2, H, B } from './mappa.js';
import { ARMI, POSTI, MUNIZIONI, ORDIGNI, ORDINE, PIAZZATE_MAX, dati, LIVELLO_MAX } from './arsenale.js';
import { MAC, BLEND } from './effetti.js';
import { U, grezzo } from './materiali.js';
import { SCATTO } from './mano.js';

const GR = Math.PI / 180, lim = (x, a, b) => (x < a ? a : x > b ? b : x), rf = (a, b) => a + Math.random() * (b - a), mor = (t) => { t = lim(t, 0, 1); return t * t * (3 - 2 * t); };
const giro = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), DIR = new THREE.Vector3(), BO = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), MA = new THREE.Matrix4(), MB = new THREE.Matrix4(), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1), EU = new THREE.Euler();
export const LAME = ['piede', 'machete', 'katana'];
// danno che cala con la distanza: [da, a, quota persa]
const CALO = { pistola: [18, 60, 0.5], pompa: [7, 26, 0.65], mitraglietta: [14, 45, 0.5], assalto: [45, 120, 0.3], pesante: [40, 110, 0.3] };
const calo = (id, t) => { const c = CALO[id]; return c ? 1 - c[2] * lim((t - c[0]) / (c[1] - c[0]), 0, 1) : 1; };
// rumori della ricarica: [momento, da 0 a 1, nome]
const NORMALE = [[0.17, 'caricatoreGiu'], [0.60, 'caricatoreSu']]; // se il caricatore era vuoto si sente anche l'otturatore, quando la mano lo tira (SCATTO di mano.js)
const RUMORI = { precisione: [[0.06, 'otturatore'], [0.18, 'caricatoreGiu'], [0.60, 'caricatoreSu'], [0.76, 'otturatore']], granate: [[0.10, 'caricatoreGiu'], [0.25, 'cartuccia'], [0.43, 'cartuccia'], [0.61, 'cartuccia'], [0.80, 'caricatoreSu']], fiamme: [[0.17, 'caricatoreGiu'], [0.62, 'caricatoreSu'], [0.80, 'valvola']], folgore: [[0.17, 'caricatoreGiu'], [0.60, 'caricatoreSu'], [0.82, 'accende']] };
// ordigni in volo: centro rispetto al perno, raggio, gravità
const VOLO = { granata: { c: [0.006, 0.015, 0.005], r: 0.045, g: 12 }, molotov: { c: [0.004, 0.04, 0], r: 0.06, g: 12 }, carica: { c: [0, 0.075, 0], r: 0.055, g: 13 }, esca: { c: [0.004, 0.13, 0.002], r: 0.115, g: 13 }, bomba: { c: [0.006, 0.015, 0.005], r: 0.04, g: 12 } };
// ingombro delle difese: mezze misure, scarto del centro lungo la profondità, altezza
const SAGOMA = { barricata: { hx: 1.04, hz: 0.34, cz: -0.27, h: 1.24 }, filo: { hx: 1.0, hz: 0.43, cz: 0, h: 0.89 }, torretta: { hx: 0.34, hz: 0.32, cz: 0.08, h: 0.58 } };
const NOMI_D = { barricata: 'la barricata', filo: 'il filo spinato', torretta: 'la torretta' };

const matCornice = () => grezzo({
  ...BLEND, side: THREE.DoubleSide, uniforms: { uCol: { value: new THREE.Vector3(0, 1, 0) }, uM: { value: new THREE.Vector2(1, 1) }, uEsp: U.uEsp },
  vertexShader: `precision highp float; in vec3 position; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec2 uM; out vec2 vP; void main() { vP = position.xz*uM; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(vP.x, 0., vP.y, 1.); }`,
  fragmentShader: `precision highp float; in vec2 vP; uniform vec3 uCol; uniform vec2 uM; uniform float uEsp; out vec4 o;
void main() { vec2 d = uM - abs(vP); float b = min(d.x, d.y), a = max((1. - smoothstep(.022, .034, b))*.9, step(.5, fract((vP.x + vP.y)*3.2))*.16); vec3 c = uCol/pow(max(uEsp, .3), .8); o = vec4(c*a, a); }`,
});

export class Lotta {
  constructor(G) { Object.assign(this, { G, memo: {}, proto: {}, volanti: [], fuochi: [], mine: [], cariche: [], difese: [], bombole: [], prova: null }); this.nuova(true); }
  // pezzi da mostrare nel mondo: si preparano una volta sola
  async prepara() {
    const { mano, motore } = this.G; for (const id of ['granata', 'molotov', 'carica', 'esca']) this.proto[id] = await mano.libero('ordigni', id); this.proto.bomba = this.proto.granata; for (const id of ['base', 'testa', 'filo', 'barricata']) this.proto[id] = await mano.libero('difese', id);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]); this.cornice = new THREE.Mesh(g, matCornice()); this.cornice.frustumCulled = false; this.cornice.renderOrder = 11; this.cornice.visible = false; motore.scena.add(this.cornice);
  }
  pezzo(id) { const p = this.proto[id]; if (!p) return null; const m = new THREE.Mesh(p.geometry, p.material); m.frustumCulled = false; m.matrixAutoUpdate = false; m.perno = p.perno; this.G.motore.scena.add(m); return m; }
  via(m) { if (m) this.G.motore.scena.remove(m); }
  colloca(m, x, y, z, q, c = [0, 0, 0], k = 1) { if (!m) return; m.matrix.compose(V1.set(x, y, z), q, V2.set(k, k, k)).multiply(MB.makeTranslation(-m.perno.x - c[0], -m.perno.y - c[1], -m.perno.z - c[2])); m.matrixWorldNeedsUpdate = true; }

  // ---------------------------------------------------------------- inventario
  nuova(primo) {
    if (!primo) this.sgombera(); this.armi = new Map([['piede', { liv: 1, colpi: 0 }], ['pistola', { liv: 1, colpi: ARMI.pistola.colpi }]]); this.mun = {}; for (const [k, m] of Object.entries(MUNIZIONI)) this.mun[k] = m.inizio || 0; this.ordigni = {}; for (const k of ORDINE) this.ordigni[k] = 0; this.ordigni.granata = 2; this.kit = 1;
    Object.assign(this, { scelta: 'pistola', ultima: 'piede', ordigno: 'granata', stat: { spari: 0, aSegno: 0, teste: 0, uccisioni: 0 }, memo: {}, zoom: 0, ingr: 4 }); this.riposo(); this.G.mano.voluta = null; this.G.mano.scegli('pistola'); this.G.mano.sangue = {};
  }
  riposo() { Object.assign(this, { tSparo: 9, tColpo: 0, anticipo: 0, calore: 0, apertura: 1, tLama: 0, ric: null, tVuoto: 0, corsaF: 0, nImp: 0, annulla: false }); }
  d(id) { const a = this.armi.get(id), l = a ? a.liv : 1, k = id + l; return (this.memo[k] ||= dati(id, l)); }
  get arma() { return this.armi.get(this.scelta); }
  haArma(id) { return this.armi.has(id); }
  get lama() { return LAME.findLast((x) => this.armi.has(x)); }
  get zaino() { return this.G.giocatore.equip.has('zaino'); }
  maxMun(t) { return Math.round(MUNIZIONI[t].max * (this.zaino ? 1.5 : 1)); }
  maxOrd(id) { return ORDIGNI[id].max + (this.zaino ? 3 : 0); }
  tipiUtili() { return [...new Set([...this.armi.keys()].map((id) => ARMI[id].mun).filter(Boolean))]; }
  aggiungiMun(t, n) { const q = Math.min(n, this.maxMun(t) - this.mun[t]); if (q > 0) this.mun[t] += q; return Math.max(0, q); }
  aggiungiOrd(id, n = 1) { const q = Math.min(n, this.maxOrd(id) - this.ordigni[id]); if (q > 0) { this.ordigni[id] += q; if (!this.ordigni[this.ordigno]) this.ordigno = id; } return Math.max(0, q); }
  prendi(id) { // un'arma nuova arriva carica, con due caricatori di riserva
    if (this.armi.has(id)) return false; this.armi.set(id, { liv: 1, colpi: ARMI[id].colpi || 0 }); const t = ARMI[id].mun; if (t) this.aggiungiMun(t, ARMI[id].colpi * 2); this.G.mano.prepara(id); this.scegli(id); return true;
  }
  migliora(id) { const a = this.armi.get(id); if (!a || a.liv >= LIVELLO_MAX) return false; a.liv++; return true; }
  salva() {
    const c = (v) => Math.round(v * 100) / 100; return { armi: [...this.armi].map(([k, a]) => [k, a.liv, Math.floor(a.colpi)]), mun: { ...this.mun }, ordigni: { ...this.ordigni }, kit: this.kit, scelta: this.scelta, ordigno: this.ordigno, stat: { ...this.stat }, mine: this.mine.map((m) => [c(m.x), c(m.y), c(m.z)]), difese: this.difese.map((D) => [D.id, c(D.x), c(D.y), c(D.z), Math.round(D.r * 1000) / 1000, Math.round(D.vita), D.colpi || 0]) };
  }
  carica(s) {
    this.nuova(); const n = (v, a, b) => lim(Math.floor(+v) || 0, a, b); this.armi = new Map(); for (const [k, l, c] of s.armi) if (ARMI[k]) { const liv = n(l, 1, LIVELLO_MAX); this.armi.set(k, { liv, colpi: n(c, 0, dati(k, liv).colpi) }); } if (!this.armi.has('piede')) this.armi.set('piede', { liv: 1, colpi: 0 });
    for (const k of Object.keys(this.mun)) this.mun[k] = n(s.mun[k], 0, this.maxMun(k)); for (const k of ORDINE) this.ordigni[k] = n(s.ordigni[k], 0, this.maxOrd(k)); this.kit = n(s.kit, 0, 9); if (ORDIGNI[s.ordigno]) this.ordigno = s.ordigno; for (const k of Object.keys(this.stat)) this.stat[k] = n(s.stat?.[k], 0, 1e9);
    this.scelta = this.armi.has(s.scelta) ? s.scelta : 'piede'; this.ultima = this.lama; this.G.mano.voluta = null; this.G.mano.scegli(this.scelta); for (const k of this.armi.keys()) this.G.mano.prepara(k);
    for (const [x, y, z] of s.mine || []) this.metteMina(+x, +y, +z); for (const [id, x, y, z, r, vita, colpi] of s.difese || []) if (SAGOMA[id]) { const D = this.mette(id, +x, +y, +z, +r); D.vita = lim(+vita, 1, D.max); if (id === 'torretta') D.colpi = n(colpi, 0, ORDIGNI.torretta.colpi); }
  }
  // toglie dal mondo tutto quello che è stato lanciato, posato o distrutto
  sgombera() {
    const { motore, F, orda, M } = this.G; for (const o of this.volanti) { this.via(o.mesh); o.voce?.ferma(); } for (const c of this.cariche) this.via(c.mesh); for (const f of this.fuochi) f.voce?.ferma(); for (const m of this.mine) motore.oggetti.togli(m.o); for (const D of [...this.difese]) this.togliDifesa(D);
    this.volanti = []; this.cariche = []; this.fuochi = []; this.mine = []; this.difese = []; this.fineProva(); if (orda) orda.esca = null; for (const o of M.oggetti) if (o.gas) o.scoppiata = false; for (const u of this.bombole) { motore.oggetti.aggiungi(u.di); F.aggiungi(u); } this.bombole = []; this.G.audio?.continuo('fiamme', false);
  }

  // ---------------------------------------------------------------- un fotogramma
  passo(dt) {
    const { G } = this, { giocatore: g, mano, com } = G; this.tSparo += dt; this.tVuoto += dt; this.tLama = Math.max(0, this.tLama - dt); this.anticipo = Math.max(0, this.anticipo - dt); this.calore = Math.max(0, this.calore - dt * 2.4); this.nImp = 0; this.soffia = false;
    const d = this.d(this.scelta), m = mano.mira; if (d.rosa) this.apertura = ((d.rosa[0] + (d.rosa[1] - d.rosa[0]) * m) + g.vel / 4.1 * 1.4 * (1 - 0.7 * m) + (g.p.aTerra ? 0 : 3)) * (g.basso ? 0.75 : 1) + this.calore * d.rosa[0] * 0.6 * (1 - 0.5 * m); else this.apertura = 0.6;
    if (g.scala && this.ric) { this.ric = null; mano.ferma(); } if (g.p.vivo && !G.occupato && !g.scala) { this.tasti(); this.tiro(dt); } else if (this.prova) this.fineProva(); G.audio?.continuo('fiamme', this.soffia);
    this.passoRicarica(dt); this.passoVolanti(dt); this.passoFuochi(dt); this.passoMine(dt); this.passoDifese(dt); this.campo(dt); const a = this.arma; mano.carica01 = d.colpi ? a.colpi / d.colpi : 1;
  }
  tasti() {
    const { com, mano } = this.G; for (let i = 1; i < 10; i++) if (com.preso('Digit' + i)) this.scegli(POSTI[i]); if (com.preso('Digit0')) this.scegli(this.lama); if (com.preso('KeyQ')) this.scegli(this.ultima); if (com.rot && !this.prova) { if (this.ottica) this.ingrandisci(-com.rot); else this.scorri(com.rot); } if (com.preso('KeyZ') && this.ottica) this.ingrandisci(1, true);
    if (com.preso('KeyT')) this.cambiaOrdigno(); if (com.preso('KeyR')) this.ricarica(true); if (com.preso('KeyV') && !this.prova) this.fendente(this.lama); if (com.preso('KeyH')) this.curati(); if (com.preso('KeyX')) this.innesca(); this.tastoG(); this.mira = com.mira && !this.prova && !mano.az;
  }
  // ottica: la rotella cambia ingrandimento; Z passa al successivo e poi ricomincia
  get ottica() { const { mano } = this.G; return !!ARMI[this.scelta].ottica && mano.arma === this.scelta && mano.mira > 0.5; }
  ingrandisci(v, giro) { const n = ARMI[this.scelta].ingrandimenti.length, z = giro ? (this.zoom + v) % n : lim(this.zoom + v, 0, n - 1); if (z === this.zoom) return; this.zoom = z; this.G.suonoQui('clic', 0.4, 0.9 + z * 0.12); }
  campo(dt) { // campo visivo: si stringe in mira, si allarga di poco in corsa
    const { cam, giocatore: g, mano } = this.G, d = ARMI[mano.arma], m = mano.mira; this.corsaF += ((g.corre ? 4 : 0) - this.corsaF) * (1 - Math.exp(-dt * 6)); let f = g.fovBase + this.corsaF * (1 - m);
    if (d?.ottica) { const k = d.ingrandimenti[this.zoom]; this.ingr = mano.nascosta ? this.ingr * Math.pow(k / this.ingr, 1 - Math.exp(-dt * 16)) : k; if (mano.nascosta && !this.saOttica) { this.saOttica = true; this.G.avviso('Rotella o Z: cambia l’ingrandimento'); } }
    if (d?.mirino && m > 0) f = d.ottica ? (mano.nascosta ? 2 * Math.atan(Math.tan(g.fovBase * GR / 2) / this.ingr) / GR : f + (48 - f) * mor(m / 0.8)) : f + (Math.min(d.mirino[1], f) - f) * mor(m); if (Math.abs(cam.fov - f) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); }
  }
  // ---------------------------------------------------------------- scelta dell'arma
  scegli(id) { const { G } = this; if (!id || id === this.scelta || !this.armi.has(id)) return false; this.ultima = this.scelta; this.scelta = id; this.ric = null; this.calore = 0; this.anticipo = 0; this.tColpo = 0; G.mano.scegli(id); G.suonoQui?.('cambia', 0.35, ARMI[id].tipo === 'mischia' ? 1.3 : 1); return true; }
  scorri(v) { const l = [this.lama, ...POSTI.slice(1)].filter((x) => this.armi.has(x)), i = l.indexOf(LAME.includes(this.scelta) ? this.lama : this.scelta); this.scegli(l[(i + v + l.length) % l.length]); }
  cambiaOrdigno() { const l = ORDINE.filter((x) => this.ordigni[x] > 0); if (!l.length) { this.G.avviso('Non hai altri ordigni', 'no'); return; } this.fineProva(); const i = ORDINE.indexOf(this.ordigno); this.ordigno = l.find((x) => ORDINE.indexOf(x) > i) || l[0]; this.G.suonoQui('clic', 0.4); }

  // ---------------------------------------------------------------- tiro
  tiro(dt) {
    const { G } = this, { com, mano } = G, id = this.scelta, a = this.arma, d = this.d(id); this.tColpo = Math.max(this.tColpo - dt, -dt); if (d.tipo === 'mischia') { if (com.sin && !this.prova) this.fendente(id); return; }
    const uso = d.consumo || 1, pronto = mano.pronta && mano.arma === id && mano.corsa < 0.4 && !this.prova; if (com.clicS) this.anticipo = 0.12;
    if (a.colpi < uso) { mano.bloccato = true; const r = this.mun[d.mun]; if (com.clicS && !r && pronto && this.tVuoto > 0.25) { this.tVuoto = 0; mano.dito = 1; G.suonoQui('vuoto', 0.5); G.avviso(`${MUNIZIONI[d.mun].nome}: finiti`, 'no'); } if (pronto && r > 0 && (com.sin || this.tSparo > 0.35)) this.ricarica(); return; }
    if (this.ric?.aUno && com.clicS) { mano.fineRicarica(); this.ric = null; this.anticipo = 0.5; } // un clic interrompe la ricarica a cartucce
    const premuto = d.auto ? com.sin : this.anticipo > 0; for (let n = 0; n < 3 && pronto && premuto && this.tColpo <= 0 && a.colpi >= uso; n++) { this.sparo(d, a, uso); this.tColpo += d.ritmo; if (!d.auto) { this.anticipo = 0; this.tColpo = d.ritmo; break; } }
    if (d.tipo === 'fiamme' && this.tSparo < 0.09) this.getto(d, dt);
  }
  nelCono(gradi) { const e = this.G.cam.matrixWorld.elements, a = Math.tan(gradi * GR) * Math.pow(Math.random(), 0.65), f = rf(0, 6.2832), c = Math.cos(f) * a, s = Math.sin(f) * a; return DIR.set(-e[8] + e[0] * c + e[4] * s, -e[9] + e[1] * c + e[5] * s, -e[10] + e[2] * c + e[6] * s).normalize(); }
  bocca() { const { mano, cam } = this.G; if (!mano.nascosta && mano.arma === this.scelta) return BO.copy(mano.bocca); const e = cam.matrixWorld.elements; return BO.set(e[12] - e[8] * 0.7 + e[0] * 0.02 - e[4] * 0.09, e[13] - e[9] * 0.7 + e[1] * 0.02 - e[5] * 0.09, e[14] - e[10] * 0.7 + e[2] * 0.02 - e[6] * 0.09); }
  sparo(d, a, uso) {
    const { G } = this, { mano, giocatore: g, eff, cam } = G; a.colpi -= uso; if (a.colpi < 1e-3) a.colpi = 0; this.tSparo = 0; if (d.tipo === 'fiamme') { this.fiammata(d); mano.sparo(d); return; }
    this.stat.spari++; const b = this.bocca(), bx = b.x, by = b.y, bz = b.z; let segno = 0;
    if (d.tipo === 'sparo') { const n = d.pallini || 1; for (let i = 0; i < n; i++) { const v = this.nelCono(this.apertura), r = this.proiettile(d, v, n > 1 ? (i < 3 ? 0.9 : 0.25) : 1, i < 4); segno = Math.max(segno, r.segno); if (n > 1 ? i % 3 === 0 : !d.auto || this.stat.spari % 2) { const t = r.fine; eff.tracciante(bx, by, bz, g.occhio.x + v.x * t, g.occhio.y + v.y * t, g.occhio.z + v.z * t, undefined, d.id === 'precisione' ? 7 : 3.2, d.id === 'precisione' ? 0.011 : 0.007); } } this.bossolo(d); }
    else if (d.tipo === 'lancio') { const v = this.nelCono(this.apertura), o = g.occhio, e = cam.matrixWorld.elements; this.lancio('bomba', o.x + v.x * 0.5 + e[0] * 0.07 - e[4] * 0.08, o.y + v.y * 0.5 + e[1] * 0.07 - e[5] * 0.08, o.z + v.z * 0.5 + e[2] * 0.07 - e[6] * 0.08, v.x * d.velocita, v.y * d.velocita + 0.8, v.z * d.velocita, { danno: d.danno, raggio: d.raggio, k: 0.75 }); }
    else if (d.tipo === 'scossa') segno = this.scossa(d, bx, by, bz);
    if (segno) { this.stat.aSegno++; G.segna(['', 'colpo', 'testa', 'ucciso'][segno]); } if (d.tipo !== 'scossa') { const f = d.id === 'pompa' || d.id === 'precisione' ? 9 : 5.5; eff.luce(bx, by, bz, 9, [1, 0.70, 0.36], f, 0.055); if (d.tipo === 'lancio' || d.pallini || d.id === 'precisione') eff.fumo(bx, by, bz, 3, { d: 0.05, dv: 0.5, a: 0.22, t: 0.7, dx: DIR.x * 1.5, dy: DIR.y * 1.5, dz: DIR.z * 1.5, su: 0.3 }); else if (Math.random() < 0.35) eff.fumo(bx, by, bz, 1, { d: 0.035, dv: 0.35, a: 0.16, t: 0.6, su: 0.3 }); }
    G.suonoQui(d.suono, 1, rf(0.97, 1.03)); if (d.leva) eff.fra(d.leva === 'pompa' ? 0.24 * d.ritmo + 0.05 : 0.30 * d.ritmo, () => G.suonoQui(d.leva === 'pompa' ? 'leva' : 'otturatore', 0.55)); this.calore = Math.min(1, this.calore + 0.16); mano.sparo(d); g.rincula(d, mano.mira);
  }
  bossolo(d) {
    const { eff, mano, cam, giocatore: g } = this.G; if (mano.nascosta && d.id !== 'precisione') return; const lancia = () => { const e = cam.matrixWorld.elements, q = mano.nascosta ? V3.set(e[12] - e[8] * 0.35 + e[0] * 0.09 - e[4] * 0.08, e[13] - e[9] * 0.35 + e[1] * 0.09 - e[5] * 0.08, e[14] - e[10] * 0.35 + e[2] * 0.09 - e[6] * 0.08) : V3.copy(mano.espelle), k = rf(1.7, 2.6), s = rf(1.1, 1.9), f = rf(-0.6, 0.1); eff.bossolo(q.x, q.y, q.z, e[0] * k + e[4] * s + e[8] * f + g.vx, e[1] * k + e[5] * s + e[9] * f, e[2] * k + e[6] * s + e[10] * f + g.vz, d.pallini ? 0.019 : d.id === 'pistola' || d.id === 'mitraglietta' ? 0.010 : d.id === 'precisione' ? 0.018 : 0.013, d.pallini ? [0.35, 0.03, 0.02] : undefined); if (Math.random() < 0.5) eff.fra(0.45, () => this.G.suonoQui('bossolo', 0.12, rf(0.9, 1.2) * (d.pallini ? 0.6 : 1))); };
    if (d.leva) eff.fra(d.leva === 'pompa' ? 0.34 * d.ritmo : 0.42 * d.ritmo, lancia); else lancia();
  }
  // danno a uno zombie. Restituisce 0 niente, 1 colpito, 2 testa, 3 ucciso
  ferisci(z, q, o) { const era = z.vita > 0, f = this.G.orda.danno(z, q, o); if (!era || !f) return 0; if (z.vita <= 0) { if (o.zona === 'testa') this.stat.teste++; return 3; } return o.zona === 'testa' ? 2 : 1; }
  // proiettile dalla camera: attraversa i corpi finché ha forza, poi si ferma sul primo solido
  proiettile(d, v, sangue, rumore) {
    const { F, orda, eff, giocatore: g, G = this.G } = this.G, o = g.occhio, lungo = d.portata || 160, m = F.raggio(o.x, o.y, o.z, v.x, v.y, v.z, lungo), preso = m.preso, L = preso ? m.t : lungo, { nx, ny, nz, che, u } = m, fuori = new Set(); let q = d.danno, segno = 0, fine = L, dentro = false;
    for (let i = 0; i < d.perfora; i++) {
      const c = orda.colpo(o.x, o.y, o.z, v.x, v.y, v.z, L, fuori); if (!c) break; const { z, t, zona, osso } = c, x = o.x + v.x * t, y = o.y + v.y * t, w = o.z + v.z * t; fuori.add(z); const scudo = z.T.corazza && (zona === 'busto' || (zona === 'testa' && z.elmo > 0));
      segno = Math.max(segno, this.ferisci(z, q * calo(d.id, t), { zona, osso, dx: v.x, dy: v.y, dz: v.z, spinta: d.spinta, testa: d.testa || 2.6, perfora: Math.min(1, (d.perfora - 1) / 4) }));
      if (scudo) eff.scintille(x, y, w, -v.x, -v.y + 0.2, -v.z, 4, 3.5); eff.sangue(x, y, w, v.x, v.y, v.z, sangue * (scudo ? 0.3 : zona === 'testa' ? 1.5 : 1), sangue > 0.5); if (this.nImp < 3 && rumore) { this.nImp++; this.G.suono(scudo ? 'impMetallo' : 'carne', x, y, w, scudo ? 0.5 : 0.7, rf(0.88, 1.12)); } q *= 0.7; if (i === d.perfora - 1) { fine = t; dentro = true; }
    }
    if (preso && !dentro) { const x = o.x + v.x * L, y = o.y + v.y * L, w = o.z + v.z * L; eff.impatto(x, y, w, nx, ny, nz, che, d.id === 'precisione' ? 1.6 : 1); if (u?.di?.gas) this.bombola(u); if (this.nImp < 3 && rumore && L < 45) { this.nImp++; this.G.suono(che === 'metallo' ? 'impMetallo' : che === 'legno' ? 'impLegno' : 'impPietra', x, y, w, 0.4, rf(0.85, 1.2)); } }
    return { segno, fine };
  }
  fiammata(d) { // uno scatto del lanciafiamme, ogni ventesimo di secondo
    const { orda, F, giocatore: g } = this.G, o = g.occhio, v = g.dir, cm = Math.cos(14 * GR); let n = 0; for (const z of orda.vicini(o.x, o.y, o.z, d.portata)) { const x = z.x - o.x, y = z.y + (z.terra ? 0.3 : 1.05 * z.scala) - o.y, w = z.z - o.z, l = Math.hypot(x, y, w) || 0.1, c = (x * v.x + y * v.y + w * v.z) / l; if (c < (l < 1.6 ? 0.8 : cm) || !F.libera(o.x, o.y - 0.15, o.z, z.x, z.y + (z.terra ? 0.35 : 1.05), z.z, 1.2)) continue; const r = this.ferisci(z, d.danno * d.ritmo * (1 - 0.35 * l / d.portata), { tipo: 'fuoco', dx: 0, dz: 0, spinta: 0 }); this.G.orda.incendia(z, 4, 25); if (r) n++; } if (n && Math.random() < 0.3) this.G.segna('colpo');
    const m = F.raggio(o.x, o.y, o.z, v.x, v.y, v.z, d.portata); if (m.preso) { if (m.u?.di?.gas) this.bombola(m.u, 0.5); if (Math.random() < 0.4) this.focolare(o.x + v.x * m.t + m.nx * 0.12, o.y + v.y * m.t + m.ny * 0.1, o.z + v.z * m.t + m.nz * 0.12); }
  }
  getto(d, dt) { // fiamme e luce del getto, a ogni fotogramma
    const { eff, F, giocatore: g } = this.G, b = this.bocca(), v = g.dir, m = F.raggio(b.x, b.y, b.z, v.x, v.y, v.z, d.portata), L = m.preso ? m.t : d.portata; this.soffia = true; this.nGetto = (this.nGetto || 0) + dt * 130; while (this.nGetto > 1) { this.nGetto--; const k = rf(13.5, 16.5), t = rf(0, dt); eff.una(3, b.x + v.x * k * t, b.y + v.y * k * t, b.z + v.z * k * t, v.x * k + rf(-0.8, 0.8) + g.vx, v.y * k + rf(-0.5, 0.9), v.z * k + rf(-0.8, 0.8) + g.vz, 0.09, Math.min(0.68, L / 15 * 1.25) * rf(0.75, 1.1), [3.2, 3.2, 3.2], 0.9, { dv: 1.5, at: 0.7, rv: rf(-3, 3) }); }
    const f = rf(0.85, 1.1), k = Math.min(3.2, L * 0.6); eff.una_luce(b.x + v.x * k, b.y + v.y * k + 0.2, b.z + v.z * k, 13, 7 * f, 3 * f, 0.9 * f); if (Math.random() < dt * 14) eff.fumo(b.x + v.x * L * 0.8, b.y + v.y * L * 0.8 + 0.4, b.z + v.z * L * 0.8, 1, { d: 0.4, dv: 0.9, a: 0.35, t: 1.5, su: 1.5, c: [0.03, 0.028, 0.026] });
  }
  scossa(d, bx, by, bz) { // primo bersaglio vicino al mirino, poi la scarica salta al corpo più vicino
    const { orda, F, eff, giocatore: g } = this.G, o = g.occhio, v = g.dir; let z = null, bs = 1e9, segno = 0; for (const a of orda.vivi) { const x = a.P[6] - o.x, y = a.P[7] - o.y, w = a.P[8] - o.z, l = Math.hypot(x, y, w); if (l > d.portata || a.vita <= 0) continue; const an = Math.acos(lim((x * v.x + y * v.y + w * v.z) / (l || 1), -1, 1)); if (an > 5 * GR + Math.atan(0.35 / Math.max(0.5, l))) continue; const s = l + an * 40; if (s < bs && F.libera(o.x, o.y, o.z, a.P[6], a.P[7], a.P[8], 1.2)) { bs = s; z = a; } }
    if (!z) { const m = F.raggio(o.x, o.y, o.z, v.x, v.y, v.z, d.portata), x = o.x + v.x * m.t, y = o.y + v.y * m.t, w = o.z + v.z * m.t; eff.fulmine([[bx, by, bz], [x, y, w]], 0.7); if (m.preso) { eff.impatto(x, y, w, m.nx, m.ny, m.nz, 'metallo'); eff.mac.metti(MAC.BRUCIO, x, y, w, m.nx, m.ny, m.nz, 0.3); if (m.u?.di?.gas) this.bombola(m.u); } return 0; }
    const p = [[bx, by, bz]], presi = new Set(); let q = d.danno, da = [bx, bz]; for (let i = 0; i <= d.salti && z; i++) { presi.add(z); const x = z.P[6], y = z.P[7], w = z.P[8]; p.push([x, y, w]); const l = Math.hypot(x - da[0], w - da[1]) || 1; segno = Math.max(segno, this.ferisci(z, q, { zona: 'busto', osso: 2, dx: (x - da[0]) / l, dz: (w - da[1]) / l, spinta: 0.8, tipo: 'scossa' })); if (z.vita > 0) { z.stordito = 0.9; z.sVx = z.sVz = 0; } eff.scintille(x, y, w, 0, 0.6, 0, 5, 3, [0.5, 0.75, 1]); q *= 0.75; da = [x, w]; let n = null, nd = 49; for (const a of orda.vivi) { if (presi.has(a) || a.vita <= 0 || a.stato === 'esce') continue; const e = (a.x - x) ** 2 + (a.z - w) ** 2 + (a.y - z.y) ** 2; if (e < nd && F.libera(x, y, w, a.P[6], a.P[7], a.P[8], 1.4)) { nd = e; n = a; } } z = n; }
    eff.fulmine(p, 1); return segno;
  }

  // ---------------------------------------------------------------- ricarica
  ricarica(voluta) {
    const { G } = this, { mano, giocatore: g } = G, a = this.arma, d = this.d(this.scelta); if (!d.mun || this.ric || a.colpi >= d.colpi || !mano.pronta || mano.arma !== this.scelta) return; if (!(this.mun[d.mun] > 0)) { if (voluta) G.avviso(`${MUNIZIONI[d.mun].nome}: finiti`, 'no'); return; }
    const dur = d.ricarica * (g.equip.has('riflessi') ? 0.75 : 1); mano.ricarica(dur, { vuoto: a.colpi < 1, aUno: !!d.aUno }); this.ric = { id: this.scelta, dur, t: 0, aUno: !!d.aUno, fatto: false, n: 0, vuoto: a.colpi < 1 }; this.anticipo = 0;
  }
  passoRicarica(dt) {
    const r = this.ric; if (!r) return; const { G } = this, { mano } = G, a = this.armi.get(r.id), d = this.d(r.id); if (!mano.ric || mano.arma !== r.id || this.scelta !== r.id) { this.ric = null; return; } r.t += dt;
    if (r.aUno) { if (!r.n && r.t > r.dur * 0.80) { r.n = 1; G.suonoQui('cartuccia', 0.6, rf(0.95, 1.05)); } if (r.t >= r.dur) { r.t -= r.dur; r.n = 0; if (this.mun[d.mun] > 0 && a.colpi < d.colpi) { a.colpi++; this.mun[d.mun]--; mano.bloccato = false; } if (a.colpi >= d.colpi || !(this.mun[d.mun] > 0)) { mano.fineRicarica(); this.ric = null; G.suonoQui('leva', 0.4); } } return; }
    const l = RUMORI[r.id] || (r.vuoto && SCATTO[r.id] ? [...NORMALE, [SCATTO[r.id], 'otturatore']] : NORMALE), u = r.t / r.dur; while (r.n < l.length && u >= l[r.n][0]) { G.suonoQui(l[r.n][1], 0.55, r.id === 'pistola' ? 1.15 : r.id === 'pesante' ? 0.82 : 1); r.n++; } if (!r.fatto && u >= 0.72) { r.fatto = true; const n = Math.min(Math.ceil(d.colpi - a.colpi), this.mun[d.mun]); a.colpi = Math.min(d.colpi, a.colpi + n); this.mun[d.mun] -= n; }
  }

  // ---------------------------------------------------------------- lame
  fendente(id) { const { G } = this, { mano } = G; if (!id || mano.az || this.tLama > 0) return; const d = this.d(id); this.tLama = d.ritmo * 1.02; this.ric = null; G.eff.fra(d.ritmo * 0.2 + (mano.arma === id ? 0 : 0.1), () => G.suonoQui('fendente', 0.5, id === 'piede' ? 0.78 : id === 'machete' ? 1 : 1.25)); mano.fendente(id, d.ritmo, () => this.taglio(d)); }
  taglio(d) {
    const { G } = this, { orda, F, eff, giocatore: g, mano } = G, o = g.occhio, v = g.dir, p = g.p; if (!p.vivo) return; const presi = new Set(), piede = d.id === 'piede', m = F.raggio(o.x, o.y, o.z, v.x, v.y, v.z, d.portata + 0.3), muro = m.preso ? { t: m.t, nx: m.nx, ny: m.ny, nz: m.nz, che: m.che, u: m.u } : null; let segno = 0;
    const botta = (z, zona, osso, x, y, w) => {
      const dx = z.x - p.x, dz = z.z - p.z, l = Math.hypot(dx, dz) || 1; presi.add(z); const taglia = Math.random() < d.taglio; segno = Math.max(segno, this.ferisci(z, d.danno, { zona, osso, dx: dx / l, dy: 0.1, dz: dz / l, spinta: d.spinta, testa: 1.8, perfora: piede ? 0.7 : 0.4, taglia })); if (taglia && !piede && !z.T.capo && (zona === 'braccio' || zona === 'gamba')) orda.stacca(z, osso, dx / l, 0.3, dz / l);
      const s = piede ? 1 : 0.7; eff.sangue(x, y, w, dx / l * 0.6 + g.dir.z * 0.5 * s, 0.25, dz / l * 0.6 - g.dir.x * 0.5 * s, piede ? 1 : 1.7); if (U.uSangue.value > 0.5) mano.sangue[d.id] = Math.min(1, (mano.sangue[d.id] || 0) + 0.16); G.suono(piede ? 'botta' : 'lama', x, y, w, 0.9, rf(0.92, 1.1));
    };
    const c = orda.colpo(o.x, o.y, o.z, v.x, v.y, v.z, Math.min(d.portata + 0.3, muro ? muro.t + 0.05 : 99)); if (c) { const { z, t, zona, osso } = c; botta(z, zona, osso, o.x + v.x * t, o.y + v.y * t, o.z + v.z * t); }
    if (presi.size < d.bersagli) for (const q of orda.vicini(p.x, p.y + 0.9, p.z, d.portata + 0.25).filter((z) => !presi.has(z) && z.stato !== 'esce').map((z) => ({ z, a: Math.abs(g.angolo(z.x, z.z)), e: Math.hypot(z.x - p.x, z.z - p.z) })).filter((q) => q.a < (q.e < 0.8 ? 80 : 50) * GR).sort((a, b) => a.e + a.a - b.e - b.a)) { if (presi.size >= d.bersagli) break; const z = q.z; if (!F.libera(o.x, o.y - 0.3, o.z, z.x, z.y + (z.terra ? 0.4 : 1.1), z.z, 1.4)) continue; const r = Math.random(), [zona, osso] = r < 0.18 ? ['testa', 4] : r < 0.34 ? ['braccio', Math.random() < 0.5 ? 7 : 11] : ['busto', 2]; botta(z, zona, osso, z.P[osso * 3], z.P[osso * 3 + 1], z.P[osso * 3 + 2]); }
    if (segno) { this.stat.aSegno++; G.segna(['', 'colpo', 'testa', 'ucciso'][segno]); g.mUrto.v += rf(-0.25, 0.25); } else if (muro) { const x = o.x + v.x * muro.t, y = o.y + v.y * muro.t, w = o.z + v.z * muro.t; eff.impatto(x, y, w, muro.nx, muro.ny, muro.nz, muro.che, 0.6); if (!piede && muro.che !== 'legno') eff.scintille(x, y, w, muro.nx, muro.ny, muro.nz, 6, 3); G.suono(muro.che === 'metallo' ? 'impMetallo' : muro.che === 'legno' ? 'impLegno' : 'impPietra', x, y, w, 0.8, 0.85); }
  }
  curati() {
    const { G } = this, { mano, giocatore: g } = G; if (mano.az) return; if (!(this.kit > 0)) { G.avviso('Non hai kit medici', 'no'); return; } if (g.vita >= 100) { G.avviso('Non sei ferito'); return; } this.ric = null; this.fineProva(); G.suonoQui('kit', 0.6); mano.usa(() => { if (!g.p.vivo) return; this.kit--; g.cura(70); G.suonoQui('cura', 0.5); });
  }

  // ---------------------------------------------------------------- ordigni
  tastoG() {
    const { G } = this, { com, mano, giocatore: g } = G, id = this.ordigno, d = ORDIGNI[id], n = this.ordigni[id]; if (!com.tieni('KeyG')) this.annulla = false;
    if (d.difesa) { if (com.tieni('KeyG') && n > 0 && !this.annulla) { if (com.clicD) { this.annulla = true; this.fineProva(); return; } if (!mano.az) this.anteprima(id); return; } if (this.prova) { const v = this.prova; if (v.ok && !mano.az) this.posa(v); else if (!v.ok) G.avviso(v.perche, 'no'); this.fineProva(); return; } if (com.preso('KeyG') && !n) G.avviso(`${d.nome}: finiti`, 'no'); return; }
    if (this.prova) this.fineProva(); if (com.preso('KeyG')) this.lancia(id, d);
  }
  lancia(id, d) {
    const { G } = this, { mano, giocatore: g, cam } = G; if (mano.az) return; if (!(this.ordigni[id] > 0)) { G.avviso(`${d.nome}: finiti`, 'no'); return; } this.ric = null;
    if (d.posa) { if (this.mine.length >= PIAZZATE_MAX.mina) { G.avviso('Hai già posato troppe mine', 'no'); return; } const q = this.puntoMina(); if (!q) { G.avviso('Serve un punto piano davanti a te', 'no'); return; } mano.lancia(id, () => { if (!g.p.vivo) return; this.ordigni[id]--; this.metteMina(q[0], q[1], q[2]); G.suono('posa', q[0], q[1], q[2], 0.7); this.seFinito(id); }, true); return; }
    if (id === 'carica' && this.cariche.length >= PIAZZATE_MAX.carica) { G.avviso('Hai già piazzato troppe cariche: premi X', 'no'); return; }
    mano.lancia(id, () => { if (!g.p.vivo) return; this.ordigni[id]--; const e = cam.matrixWorld.elements, o = g.occhio, v = g.dir, b = F_(this.G, o, v); this.lancio(id, o.x + v.x * b + e[0] * 0.15, o.y + v.y * b + e[1] * 0.15 - 0.05, o.z + v.z * b + e[2] * 0.15, v.x * d.lancio + g.vx * 0.6, v.y * d.lancio + 1.8, v.z * d.lancio + g.vz * 0.6, { danno: d.danno, raggio: d.raggio, durata: d.durata }); G.suonoQui('lancio', 0.4); this.seFinito(id); });
  }
  seFinito(id) { if (!this.ordigni[id]) { const l = ORDINE.find((x) => this.ordigni[x] > 0 && !ORDIGNI[x].difesa) || ORDINE.find((x) => this.ordigni[x] > 0); if (l) this.ordigno = l; } }
  lancio(tipo, x, y, z, vx, vy, vz, o) { const T = VOLO[tipo], a = { tipo, x, y, z, vx, vy, vz, t: 0, q: new THREE.Quaternion().setFromEuler(EU.set(rf(-1, 1), rf(0, 6), rf(-1, 1))), w: new THREE.Vector3(rf(-9, 9), rf(-5, 5), rf(-9, 9)), fermo: false, qf: null, tF: 0, c: T.c, r: T.r, g: T.g, k: 1, ...o, mesh: this.pezzo(tipo) }; if (tipo === 'bomba') a.w.set(0, 0, 0); this.volanti.push(a); return a; }
  passoVolanti(dt) {
    const { G } = this, { F, orda, eff } = G; for (let i = this.volanti.length - 1; i >= 0; i--) {
      const o = this.volanti[i]; o.t += dt; let fine = false;
      if (!o.fermo) {
        o.vy -= o.g * dt; let resto = dt; for (let k = 0; k < 4 && resto > 1e-4 && !fine && !o.fermo; k++) {
          const v = Math.hypot(o.vx, o.vy, o.vz); if (v < 0.01) break; const dx = o.vx / v, dy = o.vy / v, dz = o.vz / v, L = v * resto + o.r, m = F.raggio(o.x, o.y, o.z, dx, dy, dz, L), preso = m.preso, t = preso ? m.t : L, { nx, ny, nz, che } = m, c = orda.colpo(o.x, o.y, o.z, dx, dy, dz, t);
          if (c && c.z !== o.gia) { const a = Math.max(0, c.t - o.r); o.x += dx * a; o.y += dy * a; o.z += dz * a; if (o.tipo === 'bomba' || o.tipo === 'molotov') { fine = true; this.scoppia(o); break; } o.gia = c.z; this.ferisci(c.z, 6, { zona: c.zona, osso: c.osso, dx, dy, dz, spinta: 1 }); o.vx *= -0.18; o.vy *= 0.3; o.vz *= -0.18; resto -= a / v; G.suono('rimbalzo', o.x, o.y, o.z, 0.3); continue; }
          const a = Math.max(0, t - o.r); o.x += dx * a; o.y += dy * a; o.z += dz * a; resto -= Math.max(1e-3, a / v); if (!preso) break;
          if (o.tipo === 'bomba' || o.tipo === 'molotov') { fine = true; this.scoppia(o); break; } if (o.tipo === 'carica') { this.attacca(o, o.x + dx * (t - a), o.y + dy * (t - a), o.z + dz * (t - a), nx, ny, nz); fine = 'resta'; break; }
          const n = o.vx * nx + o.vy * ny + o.vz * nz, e = 1.38, f = ny > 0.5 ? 0.68 : 0.8; if (n < -1.2) G.suono('rimbalzo', o.x, o.y, o.z, Math.min(0.8, -n / 9), (che === 'metallo' ? 1.2 : 1) * rf(0.92, 1.08) * (o.tipo === 'esca' ? 0.7 : 1)); o.vx = (o.vx - n * e * nx) * f; o.vy = (o.vy - n * e * ny) * (ny > 0.5 ? 1 : f); o.vz = (o.vz - n * e * nz) * f; o.w.set(o.vz * 6 + rf(-3, 3), rf(-4, 4), -o.vx * 6 + rf(-3, 3));
          if (ny > 0.6 && Math.hypot(o.vx, o.vz) < 0.8 && Math.abs(o.vy) < 0.9) { o.fermo = true; o.tF = 0; o.qi = o.q.clone(); const g = rf(0, 6.28); o.qf = new THREE.Quaternion().setFromEuler(EU.set(0, g, o.tipo === 'granata' ? 1.45 : 0, 'YXZ')); o.y += o.tipo === 'esca' ? 0.13 - o.r : 0; }
        }
        const w = o.w.length(); if (w > 0.01) o.q.premultiply(Q1.setFromAxisAngle(V3.copy(o.w).divideScalar(w), w * dt)); if (o.y < -20 || o.t > 14) fine = true;
      } else if (o.qf) { o.tF += dt * 5; o.q.copy(o.qi).slerp(o.qf, mor(o.tF)); if (o.tF >= 1) o.qf = null; }
      if (!fine) this.vola(o, dt); if (o.via) fine = true; if (fine) { if (fine !== 'resta') this.via(o.mesh); o.voce?.ferma(); this.volanti.splice(i, 1); } else this.colloca(o.mesh, o.x, o.y, o.z, o.q, o.c, o.k);
    }
  }
  vola(o, dt) { // scie, micce e radio
    const { G } = this, { eff, orda } = G; if (o.tipo === 'bomba') { o.ts = (o.ts || 0) + dt; while (o.ts > 0.014) { o.ts -= 0.014; eff.fumo(o.x - o.vx * o.ts, o.y - o.vy * o.ts, o.z - o.vz * o.ts, 1, { d: 0.05, dv: 0.45, a: 0.3, t: 0.7, su: 0.15, v: 0.15, c: [0.2, 0.19, 0.18] }); } return; }
    if (o.tipo === 'molotov') { V3.set(0, 0.13, 0).applyQuaternion(o.q); const x = o.x + V3.x, y = o.y + V3.y, z = o.z + V3.z; eff.fiamma(x, y, z, 0.07, { t: 0.28 }); eff.una_luce(x, y, z, 6, 2.2, 1.0, 0.3); return; }
    if (o.tipo === 'granata') { if (o.t > ORDIGNI.granata.miccia) { o.via = true; this.esplodi(o.x, o.y + 0.06, o.z, o.raggio, o.danno); } return; }
    if (o.tipo === 'esca') { if (!o.on && (o.fermo || o.t > 1.6)) { o.on = true; o.tR = 0; o.voce = G.suono('radio', o.x, o.y, o.z, 1, 1, true); } if (o.on) { o.tR += dt; orda.esca = { x: o.x, y: o.y, z: o.z, raggio: o.raggio, di: o }; o.voce?.muovi(o.x, o.y, o.z); if (Math.sin(o.tR * 9) > 0) eff.una_luce(o.x, o.y + 0.15, o.z, 3.5, 0.9, 0.25, 0.08); if (o.tR > o.durata) { o.via = true; if (orda.esca?.di === o) orda.esca = null; this.esplodi(o.x, o.y + 0.1, o.z, ORDIGNI.esca.raggioB, o.danno); } } }
  }
  scoppia(o) { const { G } = this, { F, eff } = G; if (o.tipo === 'bomba') { this.esplodi(o.x, o.y + 0.08, o.z, o.raggio, o.danno); return; } G.suono('molotov', o.x, o.y, o.z, 1, rf(0.94, 1.06)); eff.frammenti(o.x, o.y, o.z, 0, 0.6, 0, 9, [0.12, 0.2, 0.1], 3, 0.02); eff.luce(o.x, o.y + 0.4, o.z, 13, [1, 0.5, 0.17], 26, 0.3); for (let i = 0; i < 14; i++) eff.fiamma(o.x + rf(-0.3, 0.3), o.y + rf(0, 0.4), o.z + rf(-0.3, 0.3), 0.45, { vx: rf(-2.4, 2.4), vz: rf(-2.4, 2.4), t: 0.6 }); const y = F.appoggio(o.x, o.z, o.y + 0.15).y; if (y > -20) this.fuoco(o.x, y, o.z, o.raggio, o.durata, o.danno); }
  // la carica resta attaccata alla superficie colpita, con lo schermo verso l'esterno
  attacca(o, x, y, z, nx, ny, nz) { const n = V3.set(nx, ny, nz), su = Math.abs(ny) > 0.7 ? V1.set(-this.G.giocatore.dir.x, 0, -this.G.giocatore.dir.z).normalize().multiplyScalar(-1) : V1.set(0, 1, 0), lato = V2.crossVectors(su, n).normalize(); Q1.setFromRotationMatrix(MA.makeBasis(lato.clone(), n.clone().cross(lato), n.clone())); const c = { x: x + nx * 0.05, y: y + ny * 0.05, z: z + nz * 0.05, nx, ny, nz, mesh: o.mesh }; this.colloca(o.mesh, c.x, c.y, c.z, Q1, o.c); this.cariche.push(c); this.G.suono('posa', x, y, z, 0.7, 1.2); if (this.cariche.length === 1) this.G.avviso('Premi X per far esplodere le cariche'); }
  innesca() { const { G } = this; if (!this.cariche.length) { G.avviso('Non hai cariche piazzate', 'no'); return; } G.suonoQui('accende', 0.6); [...this.cariche].forEach((c, i) => this.salta(c, 0.12 + i * 0.07)); }
  salta(c, t) { if (c.via) return; c.via = true; this.G.eff.fra(t, () => { const i = this.cariche.indexOf(c); if (i < 0) return; this.cariche.splice(i, 1); this.via(c.mesh); this.esplodi(c.x + c.nx * 0.15, c.y + c.ny * 0.15, c.z + c.nz * 0.15, ORDIGNI.carica.raggio, ORDIGNI.carica.danno); }); }
  puntoMina() { // sul pavimento, davanti al giocatore
    const { giocatore: g, F } = this.G, o = g.occhio, v = g.dir, p = g.p, m = F.raggio(o.x, o.y, o.z, v.x, v.y, v.z, 3); let x, z; if (m.preso && m.ny > 0.9) { x = o.x + v.x * m.t; z = o.z + v.z * m.t; } else { x = p.x - Math.sin(g.r) * 1.2; z = p.z - Math.cos(g.r) * 1.2; } const y = F.appoggio(x, z, p.y + 0.5).y; if (Math.abs(y - p.y) > 0.75 || !F.libera(p.x, p.y + 0.9, p.z, x, y + 0.2, z, 1)) return null; for (const [a, b] of [[0.14, 0], [-0.14, 0], [0, 0.14], [0, -0.14]]) if (Math.abs(F.appoggio(x + a, z + b, y + 0.4, 0.02).y - y) > 0.06) return null; return [x, y, z];
  }
  piano(x, y, z) { return this.G.M.edDi[Math.floor(z) * S + Math.floor(x)] ? Math.max(0, Math.floor((y + 0.2) / H)) : -1; }
  metteMina(x, y, z) { const o = { t: 'mina', x, y, z, r: rf(0, 6.28), ix: 0, iz: 0, s: 1, f: this.piano(x, y, z), tinta: 0 }; this.G.motore.oggetti.aggiungi(o); this.mine.push({ x, y, z, t: 0, o }); }
  passoMine(dt) { const { orda } = this.G; for (let i = this.mine.length - 1; i >= 0; i--) { const m = this.mine[i]; m.t += dt; if (m.t < 1 || m.via) continue; for (const z of orda.vivi) if (Math.abs(z.x - m.x) < 1.1 && Math.abs(z.z - m.z) < 1.1 && Math.abs(z.y - m.y) < 1 && z.stato !== 'esce' && Math.hypot(z.x - m.x, z.z - m.z) < 0.55 + z.raggio) { this.brilla(m, 0.05); break; } } }
  brilla(m, t) { if (m.via) return; m.via = true; this.G.suono('clic', m.x, m.y, m.z, 0.8, 1.4); this.G.eff.fra(t, () => { const i = this.mine.indexOf(m); if (i < 0) return; this.mine.splice(i, 1); this.G.motore.oggetti.togli(m.o); this.esplodi(m.x, m.y + 0.12, m.z, ORDIGNI.mina.raggio, ORDIGNI.mina.danno); }); }
  bombola(u, t = 0.12) { const o = u.di, { eff, motore, F, M } = this.G; if (o.scoppiata) return; o.scoppiata = true; eff.scintille(u.x, u.y0 + 0.4, u.z, 0, 0.5, 0, 6, 3); eff.fra(t, () => { motore.oggetti.togli(o); F.togli(u); this.bombole.push(u); this.esplodi(u.x, u.y0 + 0.3, u.z, 6.5, 420); this.fuoco(u.x, u.y0, u.z, 1.8, 5, 50); }); }
  esplodi(x, y, z, r, q) {
    const { G } = this, { eff, orda, F, giocatore: g } = G, p = g.p, dist = (a, b, c) => Math.hypot(a - x, b - y, c - z); eff.esplosione(x, y, z, r, 'bomba'); G.suono('esplosione', x, y + 0.5, z, 1, rf(0.92, 1.08) * (r > 6.4 ? 0.86 : 1)); const prima = orda.vivi.filter((a) => a.vita > 0).length, n = orda.esplosione(x, y, z, r, q), dopo = orda.vivi.filter((a) => a.vita > 0).length; if (n) G.segna(dopo < prima ? 'ucciso' : 'colpo');
    const cy = p.y + p.alto * 0.55, d = dist(p.x, cy, p.z), R = r * 1.15; if (p.vivo && d < R && (d < 1.2 || F.libera(x, y + 0.3, z, p.x, cy, p.z, 1.3))) g.feri(q * 0.12 * (1 - d / R), x, z, 'scoppio'); if (p.vivo && d < r * 1.7) G.audio?.stordisci(1.15 * (1 - d / (r * 1.7)));
    F.vicini(x, z, r, (u) => { if (u.di?.gas && dist(u.x, u.y0 + 0.3, u.z) < r * 0.8) this.bombola(u, 0.16); }); for (const m of this.mine) if (dist(m.x, m.y, m.z) < r * 0.7) this.brilla(m, 0.12); for (const c of this.cariche) if (dist(c.x, c.y, c.z) < r * 0.7) this.salta(c, 0.12); for (const D of [...this.difese]) { const e = dist(D.x, D.y + 0.5, D.z); if (e < r) this.colpita(D, q * 0.3 * (1 - e / r)); }
  }

  // ---------------------------------------------------------------- fuoco a terra
  fuoco(x, y, z, r, t, q) {
    const { F, eff } = this.G, P = []; for (let i = 0; i < 40 && P.length < 26; i++) { const a = rf(0, 6.283), d = r * Math.sqrt(Math.random()), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, Y = F.appoggio(X, Z, y + 0.6, 0.02).y; if (Math.abs(Y - y) < 0.8 && F.libera(x, y + 0.45, z, X, Y + 0.4, Z, 0.9)) P.push([X, Y, Z]); } if (!P.length) P.push([x, y, z]);
    for (let i = 0; i < 4; i++) { const p = P[Math.floor(Math.random() * P.length)]; eff.mac.metti(MAC.BRUCIO, p[0], p[1], p[2], 0, 1, 0, r * rf(0.3, 0.5)); } const f = { x, y, z, r, t, T: t, q, P, tD: 0.1, n: 0, grande: true, voce: this.G.suono('fuoco', x, y + 0.5, z, 0.8, 1, true) }; this.fuochi.push(f); return f;
  }
  focolare(x, y, z) { // piccola fiamma lasciata dal lanciafiamme
    const Y = this.G.F.appoggio(x, z, y + 0.1).y, a = this.fuochi.find((f) => !f.grande && (f.x - x) ** 2 + (f.z - z) ** 2 < 0.55 && Math.abs(f.y - Y) < 0.5); if (a) { a.t = Math.max(a.t, 2.6); return; } if (y - Y > 2.2 || Y < -20) return; const pic = this.fuochi.filter((f) => !f.grande); if (pic.length >= 22) pic[0].t = 0; this.fuochi.push({ x, y: Y, z, r: 0.9, t: 2.6, T: 2.6, q: 40, P: Array.from({ length: 6 }, () => [x + rf(-0.55, 0.55), Y, z + rf(-0.55, 0.55)]), tD: 0, n: 0, grande: false }); if (Math.random() < 0.3) this.G.eff.mac.metti(MAC.BRUCIO, x, Y, z, 0, 1, 0, 0.7);
  }
  passoFuochi(dt) {
    const { eff, orda, giocatore: g, cam } = this.G, p = g.p, gr = this.fuochi.filter((f) => f.grande).length || 1; let luci = 0; for (let i = this.fuochi.length - 1; i >= 0; i--) {
      const f = this.fuochi[i]; f.t -= dt; f.tD -= dt; if (f.t <= 0) { f.voce?.ferma(0.6); this.fuochi.splice(i, 1); continue; } const k = Math.min(1, f.t / 1.4), d2 = (f.x - cam.position.x) ** 2 + (f.z - cam.position.z) ** 2, vicino = d2 < 3600;
      if (vicino) { f.n += dt * (f.grande ? Math.min(120, 380 / gr) : 15) * (0.35 + 0.65 * k); while (f.n > 1) { f.n--; const q = f.P[Math.floor(Math.random() * f.P.length)]; eff.fiamma(q[0] + rf(-0.12, 0.12), q[1] + 0.1, q[2] + rf(-0.12, 0.12), (f.grande ? 0.34 : 0.24) * (0.5 + 0.5 * k), { t: 0.72 }); } if (f.grande && Math.random() < dt * 7) eff.fumo(f.x + rf(-1, 1), f.y + 1.3, f.z + rf(-1, 1), 1, { d: 0.5, dv: 0.8, a: 0.3, t: 2.4, su: 1.6, c: [0.03, 0.028, 0.026] }); if (f.grande ? luci < 3 : luci < 1 && f.T - f.t < 9 && Math.random() < 0.9) { luci++; const s = k * rf(0.86, 1.1) * (f.grande ? 1 : 0.45); eff.una_luce(f.x, f.y + 0.9, f.z, f.grande ? 13 : 7, 5 * s, 2.3 * s, 0.75 * s); } }
      if (f.tD <= 0) { f.tD += 0.25; for (const z of orda.vicini(f.x, f.y + 0.9, f.z, f.r + 0.2)) { if (Math.abs(z.y - f.y) > 1.3) continue; this.ferisci(z, f.q * 0.25, { tipo: 'fuoco', dx: 0, dz: 0, spinta: 0 }); orda.incendia(z, 3.5, 25); } if (p.vivo && Math.hypot(p.x - f.x, p.z - f.z) < f.r * 0.92 && Math.abs(p.y - f.y) < 1 && (this.tScotta || 0) <= 0) { this.tScotta = 0.4; g.feri(f.grande ? 10 : 4, f.x, f.z, 'fuoco'); } }
    } this.tScotta = Math.max(0, (this.tScotta || 0) - dt);
  }

  // ---------------------------------------------------------------- difese: anteprima
  porta(x, y, z) { // passaggio più vicino entro 1,3 m: centro e direzione del muro
    const { M } = this.G, f = lim(Math.floor((y + 0.3) / H), 0, 12) * N2, passa = (t) => t === B.PORTA || t === B.ARCO || t === B.ROTTO, X = Math.floor(x), Z = Math.floor(z); let b = 1.7, q = null; const provane = (px, pz, nx, nz, a, c) => { if (a) { px += nz * 0.5 * a; pz += nx * 0.5 * a; } else if (c) { px -= nz * 0.5 * c; pz -= nx * 0.5 * c; } const d = (px - x) ** 2 + (pz - z) ** 2; if (d < b) { b = d; q = { x: px, z: pz, nx, nz }; } };
    for (let j = Z - 2; j <= Z + 2; j++) for (let i = X - 2; i <= X + 2; i++) { if (i < 1 || j < 1 || i >= S - 1 || j >= S - 1) continue; const k = f + j * S + i; if (passa(M.mx[k])) provane(i, j + 0.5, 1, 0, passa(M.mx[k + S]) ? 1 : 0, passa(M.mx[k - S]) ? 1 : 0); if (passa(M.mz[k])) provane(i + 0.5, j, 0, 1, passa(M.mz[k + 1]) ? 1 : 0, passa(M.mz[k - 1]) ? 1 : 0); } return q;
  }
  anteprima(id) {
    const { G } = this, { giocatore: g, F, com, orda } = G, p = g.p, T = SAGOMA[id]; let v = this.prova; if (!v) { v = this.prova = { id, gira: 0, mesh: id === 'torretta' ? [this.pezzo('base'), this.pezzo('testa')] : [this.pezzo(id)], ok: false, perche: '' }; G.suonoQui('clic', 0.3); } if (com.rot) v.gira += com.rot * 15 * GR;
    const sr = Math.sin(g.r), cr = Math.cos(g.r), giu = Math.max(0.42, -g.i); let L = lim(1.62 / Math.tan(giu), 1.15, 2.7); const m = F.raggio(p.x, p.y + 0.7, p.z, -sr, 0, -cr, L + 0.6, 0.6); if (m.preso) L = Math.max(0.75, Math.min(L, m.t - (id === 'torretta' ? 0.5 : 0.45)));
    let x = p.x - sr * L, z = p.z - cr * L, r = g.r + v.gira + (id === 'barricata' ? Math.PI : 0), y = F.appoggio(x, z, p.y + 0.55).y; const q = Math.round(r / (Math.PI / 2)) * Math.PI / 2; if (Math.abs(r - q) < 12 * GR) r = q; let porta = null;
    if (id !== 'torretta') { porta = this.porta(x, y, z); if (porta) { const s = Math.sign((p.x - porta.x) * porta.nx + (p.z - porta.z) * porta.nz) || 1, e = id === 'barricata' ? 0.24 : 0.58; x = porta.x + porta.nx * s * e; z = porta.z + porta.nz * s * e; r = Math.atan2(-porta.nx * s, -porta.nz * s); y = F.appoggio(x, z, p.y + 0.55).y; } }
    const c = Math.cos(r), s = Math.sin(r), P = (a, b) => [x + a * c + b * s, z - a * s + b * c]; v.ok = true; v.perche = ''; const no = (t) => { if (v.ok) { v.ok = false; v.perche = t; } }; if (y < -20 || Math.abs(y - p.y) > 0.8) no('Qui non si può posare'); const nMax = PIAZZATE_MAX[id]; if (this.difese.filter((D) => D.id === id).length >= nMax) no(`Non puoi piazzarne più di ${nMax}`);
    if (v.ok) for (const a of [-1, 1]) for (const b of [-1, 1]) { const [X, Z] = P(a * T.hx * (porta ? 0.45 : 0.85), T.cz + b * T.hz * 0.8); if (Math.abs(F.appoggio(X, Z, y + 0.5, 0.02).y - y) > 0.25) no('Il pavimento non è piano'); }
    if (v.ok) for (const a of id === 'torretta' || porta ? [0] : [-0.62, 0, 0.62]) { const [X, Z] = P(a, T.cz); PT.x = X; PT.z = Z; if (F.raccogli(X, Z, 0.27, y + 0.2, y + 1)) { F.spingi(PT, 0.27); if (Math.abs(PT.x - X) + Math.abs(PT.z - Z) > 0.03) no('Non c’è spazio'); } }
    if (v.ok) for (const D of this.difese) if (Math.abs(D.y - y) < 1.5 && Math.hypot(D.x - x, D.z - z) < (D.id === 'torretta' || id === 'torretta' ? 0.8 : 0.75)) no('Troppo vicino a un’altra difesa'); if (v.ok && orda.vicini(x, y + 0.9, z, 1.1).length) no('Uno zombie è troppo vicino'); Object.assign(v, { x, y, z, r });
    Q1.setFromAxisAngle(AY, r); this.colloca(v.mesh[0], x, y, z, Q1); if (v.mesh[1]) this.colloca(v.mesh[1], x, y + 0.6, z, Q2.setFromAxisAngle(AY, r + Math.PI / 2)); const k = this.cornice; if (k) { const [X, Z] = P(0, T.cz); k.visible = true; k.position.set(X, y + 0.025, Z); k.rotation.set(0, r, 0); k.material.uniforms.uM.value.set(T.hx + 0.08, T.hz + 0.08); const l = k.material.uniforms.uCol.value; if (v.ok) l.set(0.12, 0.75, 0.2); else l.set(1, 0.1, 0.05); }
  }
  fineProva() { const v = this.prova; if (this.cornice) this.cornice.visible = false; if (!v) return; for (const m of v.mesh) this.via(m); this.prova = null; }
  posa(v) { const { G } = this, { id, x, y, z, r } = v; G.mano.lancia(id, () => { if (!(this.ordigni[id] > 0)) return; this.ordigni[id]--; this.mette(id, x, y, z, r); G.suono(id === 'barricata' ? 'legno' : 'posa', x, y + 0.4, z, 1); G.eff.fumo(x, y + 0.1, z, 5, { c: [0.3, 0.28, 0.25], d: 0.25, a: 0.25, s: 0.5, su: 0.2 }); this.seFinito(id); }, true); }
  // ---------------------------------------------------------------- difese: nel mondo
  mette(id, x, y, z, r) {
    const { motore, F, NAV } = this.G, d = ORDIGNI[id], T = SAGOMA[id], c = Math.cos(r), s = Math.sin(r), o = { t: id, x, y, z, r, ix: 0, iz: 0, s: 1, f: this.piano(x, y, z), tinta: 0 }, D = { id, x, y, z, r, vita: d.vita, max: d.vita, o, t: rf(0, 0.2), celle: [], c, s }; motore.oggetti.aggiungi(o); D.cx = x + T.cz * s; D.cz = z + T.cz * c;
    if (id !== 'filo') { D.u = F.aggiungi({ x: D.cx, z: D.cz, c, s, hx: T.hx, hz: T.hz, y0: y, y1: y + T.h, suono: id === 'barricata' ? 'legno' : 'metallo', di: o, difesa: D }); const e = T.hx + 0.7; for (let j = Math.floor(D.cz - e); j <= D.cz + e; j++) for (let i = Math.floor(D.cx - e); i <= D.cx + e; i++) { const a = i + 0.5 - D.cx, b = j + 0.5 - D.cz; if (Math.abs(a * c - b * s) > T.hx + 0.2 || Math.abs(a * s + b * c) > T.hz + 0.35) continue; const k = NAV.nodoIn(i + 0.5, y, j + 0.5); if (k >= 0 && NAV.extra[k] < 200) { const q = id === 'barricata' ? 12 : 5; NAV.extra[k] += q; D.celle.push([k, q]); } } }
    if (id === 'torretta') { D.testa = this.pezzo('testa'); D.colpi = d.colpi; D.a0 = D.a = r + Math.PI / 2; D.i = 0; D.tS = 0; D.tT = 0; D.b = null; D.v = 0; this.volge(D); } this.difese.push(D); return D;
  }
  volge(D) { Q1.setFromAxisAngle(AY, D.a).multiply(Q2.setFromAxisAngle(AZ, D.i)); this.colloca(D.testa, D.x, D.y + 0.6, D.z, Q1, [D.rin ? -D.rin * -0.03 : 0, 0, 0]); }
  togliDifesa(D) { const { motore, F, NAV } = this.G, i = this.difese.indexOf(D); if (i < 0) return; this.difese.splice(i, 1); motore.oggetti.togli(D.o); if (D.u) F.togli(D.u); this.via(D.testa); for (const [k, q] of D.celle) NAV.extra[k] -= q; for (const z of this.G.orda.vivi) if (z.att?.su === D) z.att = null; }
  // danno a una difesa, dagli zombie o da uno scoppio
  colpita(D, q, z) {
    if (D.vita <= 0) return; const { G } = this, { eff } = G, legno = D.id === 'barricata'; D.vita -= q; if (z) { const x = (z.x + D.cx * 2) / 3, w = (z.z + D.cz * 2) / 3, y = D.y + 0.8, l = Math.hypot(z.x - D.cx, z.z - D.cz) || 1; if (legno) eff.frammenti(x, y, w, (z.x - D.cx) / l, 0.4, (z.z - D.cz) / l, 5, [0.24, 0.16, 0.09], 2.4, 0.03); else eff.scintille(x, y, w, (z.x - D.cx) / l, 0.5, (z.z - D.cz) / l, 6, 3); G.suono(legno ? 'legno' : 'impMetallo', x, y, w, 0.9, rf(0.8, 1.05)); }
    if (D.vita <= 0) { this.togliDifesa(D); if (legno) { eff.frammenti(D.cx, D.y + 0.6, D.cz, 0, 0.6, 0, 22, [0.24, 0.16, 0.09], 3.4, 0.055); eff.fumo(D.cx, D.y + 0.4, D.cz, 8, { c: [0.3, 0.27, 0.22], d: 0.35, a: 0.35, s: 0.6 }); G.suono('crollo', D.cx, D.y + 0.5, D.cz, 1); } else { eff.scintille(D.x, D.y + 0.5, D.z, 0, 1, 0, 26, 5); eff.fumo(D.x, D.y + 0.5, D.z, 7, { d: 0.3, a: 0.4 }); eff.luce(D.x, D.y + 0.7, D.z, 8, [1, 0.6, 0.3], 14, 0.2); G.suono('crollo', D.x, D.y + 0.5, D.z, 0.9, 1.3); } G.avviso(`${ORDIGNI[D.id].nome}: distrutta`.replace('Filo spinato: distrutta', 'Filo spinato: distrutto'), 'no'); }
  }
  passoDifese(dt) {
    const { G } = this, { orda, giocatore: g } = G, p = g.p; for (const D of [...this.difese]) { if (D.id === 'torretta') this.torretta(D, dt); else if (D.id === 'filo') this.filo(D, dt); if (!p.vivo || Math.abs(D.y - p.y) > 1.3) continue; const e = Math.hypot(D.cx - p.x, D.cz - p.z); if (e < 2.5) this.offre(D); }
  }
  offre(D) {
    const { G } = this, d = ORDIGNI[D.id], base = { id: 'difesa', x: D.cx, y: D.y + 0.6, z: D.cz, raggio: 2.3 }, pc = Math.round(D.vita / D.max * 100);
    if (D.id === 'torretta' && D.colpi < d.colpi - 5 && this.mun.lunghe > 0) { const n = Math.min(d.colpi - D.colpi, this.mun.lunghe); G.offri({ ...base, testo: `Rifornisci la torretta con ${n} colpi`, tieni: 0, fai: () => { this.mun.lunghe -= n; D.colpi += n; D.avv = false; G.suonoQui('caricatoreSu', 0.7); } }); return; }
    if (D.vita < D.max * 0.97) { const c = Math.max(5, Math.round((1 - D.vita / D.max) * d.prezzo * 0.4 / 5) * 5); if (G.rottami >= c) { G.offri({ ...base, testo: `Ripara ${NOMI_D[D.id]} (${pc}%): ${c} rottami`, tieni: 0.9, suono: 'ripara', fai: () => { if (G.rottami < c) return; G.rottami -= c; D.vita = D.max; G.suonoQui('raccolto', 0.5); } }); return; } }
    if (this.ordigni[D.id] < this.maxOrd(D.id)) G.offri({ ...base, testo: `Smonta ${NOMI_D[D.id]}${pc < 97 ? ` (${pc}%)` : ''}`, tieni: 0.8, suono: 'ripara', fai: () => { if (!this.difese.includes(D)) return; this.togliDifesa(D); this.aggiungiOrd(D.id); if (D.colpi) this.aggiungiMun('lunghe', Math.max(0, D.colpi - d.colpi + 90)); G.suonoQui('raccolto', 0.6); } });
  }
  filo(D, dt) {
    D.t -= dt; const scatto = D.t <= 0; if (scatto) D.t += 0.2; const { orda, giocatore: g, eff, G = this.G } = this.G, dentro = (x, y, z) => { const a = x - D.x, b = z - D.z; return Math.abs(a * D.c - b * D.s) < 1.1 && Math.abs(a * D.s + b * D.c) < 0.55 && Math.abs(y - D.y) < 0.9; }; let n = 0;
    for (const z of orda.vivi) { if (z.d > 60 && !scatto) continue; if (!dentro(z.x, z.y, z.z) || z.stato === 'esce') continue; z.lento = 0.3; if (scatto) { n++; this.ferisci(z, 2.8, { zona: 'gamba', osso: 14, dx: 0, dz: 0, spinta: 0 }); if (Math.random() < 0.12) { eff.sangue(z.x, z.y + 0.5, z.z, 0, 0.3, 0, 0.4, false); this.G.suono('filo', z.x, z.y + 0.4, z.z, 0.35, rf(0.85, 1.2)); } } }
    if (g.p.vivo && dentro(g.p.x, g.p.y, g.p.z)) { g.lento = Math.max(g.lento, 0.2); D.tG = (D.tG || 0) - dt; if (D.tG <= 0) { D.tG = 0.6; g.feri(3, D.x, D.z, 'filo'); } } if (n) { D.vita -= n * 1.3; if (D.vita <= 0) { D.vita = 1; this.colpita(D, 2); } }
  }
  torretta(D, dt) { // sceglie il bersaglio visibile più vicino, si gira e spara
    const { G } = this, { orda, F, eff } = G, d = ORDIGNI.torretta, ox = D.x, oy = D.y + 0.72, oz = D.z; D.tT -= dt; D.tS -= dt; D.t += dt; if (D.b && (D.b.vita <= 0 || D.b.stato === 'morto')) { D.b = null; D.tT = Math.min(D.tT, 0.06); }
    if (D.tT <= 0) { D.tT = 0.25; D.b = null; if (D.colpi > 0) for (const q of orda.vicini(ox, oy, oz, d.portata).filter((z) => z.stato !== 'esce' && z.vita > 0).map((z) => ({ z, e: (z.x - ox) ** 2 + (z.z - oz) ** 2 })).sort((a, b) => a.e - b.e).slice(0, 6)) if (F.libera(ox, oy, oz, q.z.P[6], q.z.P[7], q.z.P[8], 1.3)) { D.b = q.z; break; } }
    let a = D.a0 + Math.sin(D.t * 0.7) * 0.7, i = 0; if (!(D.colpi > 0)) { a = D.a; i = -0.35; } const b = D.b; if (b) { const dx = b.P[6] - ox, dy = b.P[7] - oy, dz = b.P[8] - oz; a = Math.atan2(-dz, dx); i = lim(Math.atan2(dy, Math.hypot(dx, dz)), -0.8, 0.8); } const da = giro(a - D.a), v = (b ? 4.6 : 1.2) * dt; D.a += lim(da, -v, v); D.i += lim(i - D.i, -2.5 * dt, 2.5 * dt); D.rin = Math.max(0, (D.rin || 0) - dt * 12);
    if (b && Math.abs(da) < 6 * GR && D.tS <= 0 && D.colpi > 0) {
      D.tS = d.ritmo; D.colpi--; D.rin = 1; const ci = Math.cos(D.i), ca = Math.cos(D.a) * ci, sa = -Math.sin(D.a) * ci, mx = ox + ca * 0.58, my = oy + Math.sin(D.i) * 0.58, mz = oz + sa * 0.58; let dx = b.P[6] - mx + rf(-0.12, 0.12), dy = b.P[7] - my + rf(-0.16, 0.22), dz = b.P[8] - mz + rf(-0.12, 0.12); const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; const m = F.raggio(mx, my, mz, dx, dy, dz, 45), L = m.preso ? m.t : 45, { preso, nx, ny, nz, che } = m, c = orda.colpo(mx, my, mz, dx, dy, dz, L); let t = L;
      if (c) { t = c.t; this.ferisci(c.z, d.danno, { zona: c.zona, osso: c.osso, dx, dy, dz, spinta: 1, testa: 2 }); eff.sangue(mx + dx * t, my + dy * t, mz + dz * t, dx, dy, dz, 0.6, Math.random() < 0.4); } else if (preso) eff.impatto(mx + dx * t, my + dy * t, mz + dz * t, nx, ny, nz, che); if (D.colpi % 2) eff.tracciante(mx, my, mz, mx + dx * t, my + dy * t, mz + dz * t); eff.una(7, mx + dx * 0.06, my + dy * 0.06, mz + dz * 0.06, 0, 0, 0, 0.11, 0.04, [9, 5.5, 2.4], 1); eff.luce(mx, my, mz, 7, [1, 0.7, 0.36], 3.5, 0.05); G.suono('torretta', mx, my, mz, 0.9, rf(0.96, 1.05)); if (!D.colpi && !D.avv) { D.avv = true; G.avviso('Una torretta è scarica', 'no'); }
    } if (D.testa) this.volge(D);
  }
}
const PT = { x: 0, z: 0 };
// distanza da cui parte un oggetto lanciato: non oltre un muro vicino
function F_(G, o, v) { const m = G.F.raggio(o.x, o.y, o.z, v.x, v.y, v.z, 0.6); return m.preso ? Math.max(0, m.t - 0.2) : 0.4; }
