// Gli spazi aperti: marciapiedi, incroci, linee elettriche, cantieri, piazza, parco, cortili, campo militare, facciate e tetti.
// arredi.js mette strade, auto, lampioni e tende; qui c'è tutto il resto, in due tempi: «luoghi» prima che gli alberi prendano posto, «facciate» dopo le insegne.
// Questo file e mappa.js si importano a vicenda: i nomi di mappa.js si usano solo dentro le funzioni.
import { S, H, N2, B, caso } from './mappa.js';
import { ST } from './strati.js';
import { MIS } from './misure.js';
import { vedetta } from './vedette.js';
import { lato } from './lati.js';

const PI = Math.PI, LATI = [[0, -1], [0, 1], [-1, 0], [1, 0]]; // i lati di un isolato o di un palazzo: nord, sud, ovest, est
const GUIDA = [-PI / 2, PI / 2, 0, PI]; // dove guarda un cartello, lato per lato, perché lo legga chi guida nella corsia vicina
const KL = [2, 0, 3, 1]; // gli stessi lati con i numeri di js/lati.js
const FERRO = { suono: 'metallo' }, PIETRA = { suono: 'pietra' }, BASSO = { suono: 'stoffa', alto: 0.34 }, PALO = { suono: 'metallo', stretto: 0.3, m: 0.08 }; // «alto» sotto 0,35: si scavalca
const BUTTATI = ['divano', 'poltrona', 'frigo', 'lavatrice', 'televisore', 'materasso', 'sedia', 'tavolo', 'comodino', 'sediaUfficio', 'cassettiera', 'scaffaleRuggine', 'water', 'sediaPlastica', 'culla', 'termosifone'];
const DETRITI = ['cementoB', 'cementoC', 'cementoC', 'mattoni', 'calcinacci', 'calcinacci'], CARTE = ['fogli', 'fogli', 'bottiglia', 'scatola', 'barattolo'];

// che cosa si incontra sui marciapiedi di ogni quartiere, con il suo peso
const PESI = Object.fromEntries(Object.entries({
  RES: 'cassonetti 6 ingombranti 5 bici 3 panchina 2 fioriere 3 posta 1 giaciglio 1 valigie 3 cabina 1 crollo 4 sacchi 4 quadro 2 carrelli 1 transenne 1 fermata 1 parcometro 1',
  COM: 'cassonetti 4 ingombranti 2 bici 2 rastrelliera 1 panchina 3 fioriere 5 posta 1 distributore 2 valigie 3 cabina 1 crollo 3 sacchi 3 quadro 1 carrelli 4 transenne 2 fermata 2 parcometro 4 dissuasori 2 giaciglio 1',
  CEN: 'cassonetti 3 bici 2 rastrelliera 2 panchina 3 fioriere 6 posta 1 distributore 2 valigie 5 cabina 2 crollo 4 sacchi 2 transenne 3 fermata 2 parcometro 4 dissuasori 4 sabbia 1 giaciglio 1',
  IND: 'bancali 5 tubi 3 bidoni 5 gomme 4 cassonetti 2 ferraglia 3 crollo 4 mattoni 2 scavo 2 sacchi 1 transenne 2 quadro 2 ingombranti 1',
  OSP: 'barelle 5 salme 4 quarantena 3 transenne 4 sabbia 2 panchina 2 fioriere 2 cassonetti 2 valigie 4 crollo 2 fermata 1',
  SCU: 'rastrelliera 3 bici 3 panchina 3 banchi 4 fioriere 2 cassonetti 2 valigie 1 crollo 3 transenne 2 sacchi 2 fermata 1',
  MIL: 'sabbia 4 transenne 3 ricci 3 bidoni 1 quarantena 2 valigie 2', PIA: 'panchina 2 fioriere 4 dissuasori 3 parcometro 2 transenne 2 valigie 4 fermata 1 carrelli 1', PAR: 'panchina 4 fioriere 2 bici 3 rastrelliera 1 fermata 1 posta 1 valigie 2 parcometro 1',
}).map(([q, t]) => { const l = t.split(' '), v = []; for (let i = 0; i < l.length; i += 2) for (let k = +l[i + 1]; k--;) v.push(l[i]); return [q, v]; }));

// quello che ogni negozio ha lasciato davanti alla vetrina: tipo, metri lungo la facciata, metri dal muro, giro, altro
const TAVOLI = [['tavoloBar', -1.5, 1.35, PI / 2], ['tavoloBar', 1.3, 1.4, PI / 2], ['sediaPlastica', 2.9, 1.2, 0.7], ['bottiglia', -0.2, 1.5, 1, 'giu']];
const MERCE = {
  'BAR SPORT': TAVOLI, PIZZERIA: TAVOLI, 'PANE E DOLCI': [['tavoloBar', 1.6, 1.3, PI / 2], ['sediaPlastica', -1.4, 0.9, 0.4], ['cassa', -2.2, 0.6, PI / 2]], ALIMENTARI: [['cassa', -2, 0.6, PI / 2], ['scatola', -1.1, 0.6, 0.3], ['carrelloSpesa', 1.7, 1.2, 0.8], ['scatola', 0.9, 0.7, 1.2], ['barattolo', 0.4, 1.1, 0]],
  FARMACIA: [['scatola', 1.8, 0.7, 0.5], ['cassaMedica', 1.1, 0.9, 1.3], ['fogli', -1, 1, 0.4]], FERRAMENTA: [['scalaLegno', -1.9, 0.6, 0], ['secchio', -1, 0.7, 0], ['bombola', 1.6, 0.5, 0], ['bombola', 2, 0.6, 1], ['cassettaAttrezzi', 0.8, 0.8, 0.6]], LIBRERIA: [['libriPila', -1.4, 0.6, 0.4], ['libriPila', -0.8, 0.8, 1.9], ['fogli', 0.6, 1.1, 0.8], ['libreria', 2.1, 0.6, 0.1]],
  LAVANDERIA: [['lavatrice', 1.8, 0.7, 0.3], ['detersivo', 1.1, 0.8, 0.9], ['stendino', -1.2, 1, 0, 'su']], ELETTRONICA: [['televisore', 1.4, 0.9, 0.6], ['scatola', -1.3, 0.6, 0.2], ['stereo', 0.5, 1.2, 1.1], ['vetri', 0.9, 1.3, 0]], ABBIGLIAMENTO: [['appendiabiti', -1.6, 0.8, 0.2], ['manichino', 1.2, 1.2, 1.4, 'giu'], ['coperta', 0, 1.2, 0.5]],
  TABACCHI: [['distributore', 2.2, 0.62, 0], ['fogli', 0, 1, 0.3]], OROLOGERIA: [['vetri', -0.8, 0.9, 0.4], ['vetri', 0.9, 0.8, 1.7]], OTTICA: [['vetri', 0.4, 0.9, 0], ['specchio', -1.8, 0.4, 0.1]], BARBIERE: [['poltronaBarbiere', 1.7, 1.1, 0.5], ['specchio', -1.7, 0.4, 0]], MACELLERIA: [['bidoneBlu', -1.8, 0.6, 0], ['cassa', 1.7, 0.6, PI / 2], ['secchio', -1.1, 0.7, 0]],
};

export function creaFuori(M, { ogg, urto, quota, strada, dentro, fuoco, veicolo, tendone }) {
  const { pun, C } = M.fn, { pav, blocco, hT, edDi, pieno, stanzaDi, mx, mz, isolati } = M, R = caso(4177), G4 = S * 4;
  const rf = (a, b) => a + R() * (b - a), ri = (a, b) => Math.floor(rf(a, b + 1)), pr = (p) => R() < p, sc = (l) => l[Math.floor(R() * l.length)], giro = () => rf(0, 6.283);
  const mescola = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const chiusi = M.edifici.filter((e) => e && !e.aperto);

  // ------------------------------------------------ posto a terra
  const prima = blocco.slice(0, N2), preso = new Uint8Array(G4 * G4); // celle occupate prima di qui; quarti di metro occupati da qui, anche da ciò che si attraversa
  function vuoto(x, z, r, hx, hz, marg = 0.2) { const c = Math.cos(r), s = Math.sin(r), A = hz + marg, D = hx + marg, na = Math.ceil(A / 0.35), nd = Math.ceil(D / 0.35); for (let i = 0; i <= na; i++) for (let j = 0; j <= nd; j++) { const a = (i / na * 2 - 1) * A, b = (j / nd * 2 - 1) * D, X = Math.floor(x + b * c + a * s), Z = Math.floor(z - b * s + a * c); if (!dentro(X, Z)) return false; const k = C(X, Z); if (prima[k] || edDi[k] || pieno[k] || hT[Z * (S + 1) + X] > 0.25) return false; } return true; }
  function segna(x, z, r, hx, hz, scrivi) { const c = Math.cos(r), s = Math.sin(r), na = Math.max(1, Math.ceil(hz / 0.12)), nb = Math.max(1, Math.ceil(hx / 0.12)); for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) { const a = (i / na * 2 - 1) * hz, b = (j / nb * 2 - 1) * hx, u = Math.floor((x + b * c + a * s) * 4), v = Math.floor((z - b * s + a * c) * 4); if (u < 0 || v < 0 || u >= G4 || v >= G4) continue; if (scrivi) preso[v * G4 + u] = 1; else if (preso[v * G4 + u]) return true; } return false; }
  const misura = (t, s = 1) => { const d = MIS[t], v = d.length > 3; return [(v ? d[3] : -d[0] / 2) * s, (v ? d[5] : -d[2] / 2) * s, d[0] * s, d[2] * s, (v ? d[4] : 0) * s, d[1] * s]; }; // x e z minimi, larghezza, profondità, quota minima, altezza
  function posa(t, x, z, r = 0, o = {}) { // in piedi, solo se c'è posto; o.m è il margine da muri e oggetti di arredi.js
    const [x0, z0, w, p] = misura(t, o.s), c = Math.cos(r), n = Math.sin(r), cx = x0 + w / 2, cz = z0 + p / 2, X = x + cx * c + cz * n, Z = z - cx * n + cz * c, st = o.stringi ?? 0.12;
    if (!vuoto(X, Z, r, w / 2, p / 2, o.m) || segna(X, Z, r, Math.max(0.02, w / 2 - st), Math.max(0.02, p / 2 - st))) return null; segna(X, Z, r, w / 2, p / 2, true); return ogg(t, x, quota(x, z) + (o.su || 0), z, r, o);
  }
  function aTerra(t, x, z, r, o = {}) { // sdraiato con la fronte in alto, o su un fianco; (x, z) è il centro di quello che si vede
    const [x0, z0, w, p, y0, h] = misura(t, o.s), f = o.fianco, hx = (f ? h : w) / 2, hz = (f ? p : h) / 2, cx = f ? -(y0 + h / 2) : x0 + w / 2, cz = f ? z0 + p / 2 : -(y0 + h / 2), c = Math.cos(r), n = Math.sin(r);
    if (!vuoto(x, z, r, hx, hz, o.m ?? 0.05) || segna(x, z, r, Math.max(0.02, hx - 0.12), Math.max(0.02, hz - 0.12))) return null; segna(x, z, r, hx, hz, true);
    return ogg(t, x - cx * c - cz * n, quota(x, z) - (f ? x0 : z0) - (o.giu ?? 0.015), z + cx * n - cz * c, r, { libero: true, ...o, ix: f ? 0 : -PI / 2, iz: f ? PI / 2 : 0 });
  }
  function sparge(tipi, x, z, raggio, n) { for (let i = 0; i < n; i++) { const a = giro(), d = raggio * Math.sqrt(R()), t = sc(tipi), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (t === 'bottiglia' || t === 'barattolo' || t === 'gomma') aTerra(t, X, Z, giro()); else posa(t, X, Z, giro(), { libero: true, m: 0.02, s: rf(0.85, 1.15) }); } } // cose piccole attorno a un punto: si attraversano

  function aiuola(a) { // un quadrato di terra e d'erba per gli alberi che crescono nel lastricato
    const X = Math.floor(a.x), Z = Math.floor(a.z), y = quota(a.x, a.z), t = M.suolo[C(X, Z)] - 1; if (!dentro(X, Z) || (t !== ST.marciapiede && t !== ST.pavCemento && t !== ST.asfalto) || !vuoto(a.x, a.z, 0, 0.7, 0.7, 0)) return;
    for (const i of [-0.7, 0.7]) for (const j of [-0.7, 0.7]) if (Math.abs(quota(a.x + i, a.z + j) - y) > 0.03) return; segna(a.x, a.z, 0, 0.72, 0.72, true); ogg('aiuola', a.x, y, a.z, ri(0, 3) * PI / 2, { libero: true }); for (let i = ri(2, 5); i--;) { const g = giro(), d = rf(0.32, 0.52); M.erba.push([a.x + Math.cos(g) * d, y + 0.04, a.z + Math.sin(g) * d, giro(), rf(1, 2), ri(0, 2)]); }
  }
  const pianta = (x, z, h) => { const a = { x, z, h, v: ri(0, 3) }; M.alberi.push(a); segna(x, z, 0, 0.5, 0.5, true); aiuola(a); };
  // vernice per terra: righe di campi da gioco e posti auto, disegnate da citta.js con le strisce delle strade
  M.righe = []; const riga = (x0, z0, x1, z1, y = null, w = 0.09) => { const a = y ?? quota(x0, z0), b = y ?? quota(x1, z1); if (Math.abs(a - b) < 0.02 && (y !== null || Math.abs(quota((x0 + x1) / 2, (z0 + z1) / 2) - a) < 0.02)) M.righe.push([x0, a, z0, x1, b, z1, w]); };
  const riquadro = (x0, z0, x1, z1, y, w) => { riga(x0, z0, x1, z0, y, w); riga(x0, z1, x1, z1, y, w); riga(x0, z0, x0, z1, y, w); riga(x1, z0, x1, z1, y, w); }, arco = (x, z, r, da, a, y, w) => { const n = Math.max(6, Math.round(Math.abs(a - da) * r * 1.6)), p = (i) => [x + Math.cos(da + (a - da) * i / n) * r, z + Math.sin(da + (a - da) * i / n) * r]; for (let i = 0; i < n; i++) riga(...p(i), ...p(i + 1), y, w); };

  // ------------------------------------------------ lungo i lati di un isolato (o di un palazzo)
  const sul = (b, l, a, d) => { const [nx, nz] = LATI[l]; return [nx ? (nx > 0 ? b.x1 : b.x0) + nx * d : b.x0 + a, nz ? (nz > 0 ? b.z1 : b.z0) + nz * d : b.z0 + a, Math.atan2(nx, nz)]; }; // a metri lungo il lato l, d metri fuori dal muro, fronte verso fuori
  const lungo = (b, l) => (l < 2 ? b.x1 - b.x0 : b.z1 - b.z0), cella = (b, l, a, d) => { const [x, z] = sul(b, l, a, d); return C(Math.floor(x), Math.floor(z)); };
  const sporge = (t, s, g) => { const [x0, z0, w, p] = misura(t, s), n = -Math.sin(g), c = Math.cos(g); return [Math.min(x0 * n, (x0 + w) * n) + Math.min(z0 * c, (z0 + p) * c), Math.max(x0 * n, (x0 + w) * n) + Math.max(z0 * c, (z0 + p) * c)]; }; // da dove a dove arriva, verso la strada, un oggetto girato di g
  function alMuro(t, b, l, a, o = {}) { if (!o.anche && !edDi[cella(b, l, a, -0.5)]) return null; const g = o.gira || 0, [x, z, r] = sul(b, l, a, 0.2 + (o.via || 0) - sporge(t, o.s, g)[0]); return posa(t, x, z, r + g, { m: 0.03, ...o }); }
  function alBordo(t, b, l, a, o = {}) { const g = o.gira || 0, [x, z, r] = sul(b, l, a, 2.86 - (o.via || 0) - sporge(t, o.s, g)[1]); return posa(t, x, z, r + g, { m: 0.08, ...o }); }
  function cartello(t, b, l, a) { const [x, z] = sul(b, l, a, 2.6), r = GUIDA[l] + rf(-0.12, 0.12); return pr(0.1) ? aTerra(t, x, z, r + rf(-0.8, 0.8)) : posa(t, x, z, r, PALO); }
  const LIBERO = { libero: true, m: 0.05 };
  function pensilina(x, z, r) { const c = Math.cos(r), s = Math.sin(r); if (!posa('pensilina', x, z, r, { libero: true, m: 0.1 })) return false; urto(x - 0.66 * s, z - 0.66 * c, r, 1.72, 0.07, 0, 2.4, 'metallo'); urto(x - 0.4 * s, z - 0.4 * c, r, 1.1, 0.2, 0, 0.34, 'legno'); return true; } // si entra: urtano solo il fondo e la panca

  const SCENE = {
    cassonetti(b, l, a) { const n = ri(1, 3); for (let i = 0; i < n; i++) alBordo('cassonetto', b, l, a + i * 1.72, { ...FERRO, gira: rf(-0.07, 0.07) }); if (pr(0.5)) alBordo('campana', b, l, a - 1.65, FERRO); const c = a + n * 1.72 + 0.25; if (pr(0.85)) alBordo('sacchiNeri', b, l, c, { ...BASSO, gira: rf(-0.4, 0.4) }); if (pr(0.4)) SCENE.ingombranti(b, l, c + 1.4); const [x, z] = sul(b, l, a, 1.2); sparge(CARTE, x, z, 2, 4); },
    ingombranti(b, l, a) { for (const t of mescola(BUTTATI).slice(0, ri(2, 4))) { const w = MIS[t][0] / 2; alMuro(t, b, l, a + w, { gira: rf(-0.25, 0.25), via: 0.08 }); a += w * 2 + rf(0.12, 0.5); } },
    sacchi(b, l, a) { alMuro('sacchiNeri', b, l, a, { ...BASSO, gira: rf(-0.3, 0.3) }); if (pr(0.5)) alMuro('sacco', b, l, a + 1.4, { ...LIBERO, gira: giro() }); if (pr(0.5)) alMuro('scatola', b, l, a - 1.3, { ...LIBERO, gira: rf(-0.6, 0.6) }); },
    bici(b, l, a) { for (let i = ri(1, 2); i--; a += 2.2) if (pr(0.6)) alMuro('bici', b, l, a, { ...FERRO, stretto: 0.8, gira: pr(0.5) ? PI : 0, anche: true }); else { const [x, z, r] = sul(b, l, a, rf(0.9, 1.7)); aTerra('bici', x, z, r + rf(-0.7, 0.7)); } },
    rastrelliera(b, l, a) { if (!alMuro('rastrelliera', b, l, a, { ...BASSO, suono: 'metallo', anche: true })) return; const [x, z, r] = sul(b, l, a, 1.1); segna(x, z, r, 1.2, 0.95, true); for (const k of [-0.75, 0, 0.75]) if (pr(0.6)) { const [X, Z] = sul(b, l, a + k, 1.12); ogg('bici', X, quota(X, Z), Z, r + PI / 2 + rf(-0.1, 0.1), { libero: true }); } },
    panchina(b, l, a) { alMuro(pr(0.6) ? 'panchinaLegno' : 'panchina', b, l, a, { anche: true, via: 0.05 }); if (pr(0.5)) alMuro('cestino', b, l, a + 1.9, { ...FERRO, anche: true }); const [x, z] = sul(b, l, a, 1.3); sparge(CARTE, x, z, 1.5, ri(1, 3)); },
    fioriere(b, l, a) { for (let i = ri(1, 3); i--; a += 1.7) alMuro('fioriera', b, l, a, { ...PIETRA, anche: true, gira: rf(-0.06, 0.06) }); },
    posta(b, l, a) { alBordo('cassettaPosta', b, l, a, { ...FERRO, gira: PI }); },
    cabina(b, l, a) { alMuro('cabina', b, l, a, { ...FERRO, via: 0.06, anche: true }); if (pr(0.35)) alMuro('cabina', b, l, a + 1.2, { ...FERRO, via: 0.06, anche: true }); },
    distributore(b, l, a) { alMuro('distributore', b, l, a, FERRO); const [x, z] = sul(b, l, a, 1.4); sparge(['bottiglia', 'barattolo', 'fogli'], x, z, 1, 3); },
    quadro(b, l, a) { alMuro('quadroStrada2', b, l, a, FERRO); },
    parcometro(b, l, a) { alBordo('parchimetro', b, l, a, { ...PALO, gira: PI }); if (pr(0.7)) cartello('cartelloSosta', b, l, a + rf(1.6, 3)); },
    dissuasori(b, l, a) { for (let i = ri(3, 6); i--; a += 1.5) alBordo('dissuasore', b, l, a, FERRO); },
    fermata(b, l, a) { const [x, z, r] = sul(b, l, a, 1.85); if (!pensilina(x, z, r)) return; alBordo('palina', b, l, a + 2.5, PALO); alBordo('cestino', b, l, a - 2.3, FERRO); sparge(['fogli', 'vetri', 'bottiglia', 'vetri'], x, z, 2.4, 5); if (pr(0.4)) SCENE.valigie(b, l, a + 3.6); },
    transenne(b, l, a) { for (let i = ri(1, 3); i--; a += 2.12) if (pr(0.72)) alBordo('transenna', b, l, a, { ...FERRO, gira: rf(-0.08, 0.08) }); else { const [x, z, r] = sul(b, l, a, rf(1.6, 2.3)); aTerra('transenna', x, z, r + rf(-0.5, 0.5)); } },
    valigie(b, l, a) { const [x, z] = sul(b, l, a, rf(1.1, 2)); for (let i = ri(1, 3); i--;) { const X = x + rf(-1.3, 1.3), Z = z + rf(-0.9, 0.9); if (pr(0.45)) posa('valigia', X, Z, giro(), LIBERO); else aTerra('valigia', X, Z, giro()); } if (pr(0.25)) posa('passeggino', x + rf(-1, 1), z + rf(-0.8, 0.8), giro(), { m: 0.1, libero: true }); if (pr(0.14)) posa('orsetto', x + rf(-1, 1), z + rf(-0.8, 0.8), giro(), LIBERO); sparge(['fogli', 'coperta', 'scatola', 'fogli', 'bottiglia'], x, z, 1.6, ri(2, 4)); },
    giaciglio(b, l, a) { const q = alMuro('materasso', b, l, a, { gira: PI / 2, libero: true }); if (!q) return; ogg('coperta', q.x, q.y + 0.17, q.z, q.r + rf(-0.2, 0.2), { libero: true, s: 0.85 }); alMuro('scatola', b, l, a + 1.35, { ...LIBERO, gira: 0.3 }); alMuro('carrelloSpesa', b, l, a - 1.6, { ...FERRO, gira: rf(-0.4, 0.4) }); sparge(['bottiglia', 'barattolo', 'fogli', 'sacco'], q.x, q.z, 1.9, 5); },
    carrelli(b, l, a) { const [x, z] = sul(b, l, a, rf(1, 2)); for (let i = ri(1, 3); i--;) { const X = x + rf(-1.6, 1.6), Z = z + rf(-0.8, 0.8); if (pr(0.35)) aTerra('carrelloSpesa', X, Z, giro(), { fianco: true }); else posa('carrelloSpesa', X, Z, giro(), { ...FERRO, m: 0.12 }); } },
    crollo(b, l, a) { const q = alMuro('mucchio', b, l, a, { ...PIETRA, s: rf(0.5, 0.78), alto: 0.34, gira: ri(0, 1) * PI + rf(-0.15, 0.15) }); if (!q) return; const [x, z] = sul(b, l, a, 1); if (pr(0.5)) alMuro(pr(0.5) ? 'trave' : 'cementoA', b, l, a + 2.6, { libero: true, s: 0.8, gira: rf(-0.3, 0.3) }); sparge(DETRITI, x, z, 2.4, ri(4, 7)); },
    sabbia(b, l, a) { for (let i = 0; i < 2; i++) alBordo('sacchiSabbia', b, l, a + i * 2.3, { suono: 'stoffa' }); alBordo('quarantena', b, l, a + 3.7, { ...FERRO, stretto: 0.7 }); if (pr(0.6)) alMuro('cassaMilitare2', b, l, a, { gira: rf(-0.2, 0.2), anche: true }); if (pr(0.5)) alMuro('cassaMilitare2', b, l, a + 1.6, { gira: rf(-0.2, 0.2), anche: true }); },
    ricci(b, l, a) { for (let i = ri(1, 2); i--; a += 2) alBordo('riccio', b, l, a, { ...FERRO, gira: giro(), stretto: 0.7 }); },
    quarantena(b, l, a) { alBordo('quarantena', b, l, a, { ...FERRO, stretto: 0.7 }); alBordo('transenna', b, l, a + 1.9, FERRO); },
    barelle(b, l, a) { for (let i = ri(1, 3); i--; a += 1.3) { const q = alMuro('barella', b, l, a, { ...FERRO, gira: rf(-0.15, 0.15), anche: true }); if (q && pr(0.4)) alMuro('flebo', b, l, a + 0.68, { ...LIBERO, anche: true }); } if (pr(0.5)) alMuro('sediaRotelle', b, l, a + 0.3, { ...FERRO, gira: rf(-0.8, 0.8), anche: true }); },
    salme(b, l, a) { for (let i = ri(2, 5); i--; a += 0.98) alMuro('salma', b, l, a, { libero: true, gira: rf(-0.07, 0.07), anche: true }); },
    banchi(b, l, a) { for (let i = ri(2, 4); i--; a += 0.95) { if (pr(0.75)) alMuro('banco', b, l, a, { gira: rf(-0.4, 0.4) }); if (pr(0.6)) { const [x, z, r] = sul(b, l, a, 1.3); if (pr(0.5)) aTerra('sediaScuola', x, z, r + giro()); else posa('sediaScuola', x, z, r + giro(), LIBERO); } } },
    bancali(b, l, a) { for (let i = ri(1, 3); i--; a += 1.45) { const t = sc(['bancaleCarico', 'bancaleCarico', 'sacchi', 'bancale']), q = alMuro(t, b, l, a, { gira: rf(-0.12, 0.12), anche: true, ...(t === 'bancale' ? { alto: 0.34 } : null) }); if (q && t === 'bancale') for (let k = 1; k < ri(2, 6); k++) ogg('bancale', q.x, q.y + k * 0.145, q.z, q.r + rf(-0.08, 0.08), { libero: true }); } },
    tubi(b, l, a) { for (let i = ri(1, 3); i--; a += 2.1) alMuro('tuboCemento', b, l, a, { ...PIETRA, anche: true }); },
    bidoni(b, l, a) { const [x, z, r] = sul(b, l, a, 0.65); for (let i = ri(2, 5); i--;) posa(pr(0.5) ? 'bidone' : 'bidoneBlu', x + rf(-1.3, 1.3), z + rf(-0.9, 0.9), giro(), { ...FERRO, m: 0.05 }); if (pr(0.4)) { const [X, Z] = sul(b, l, a + 1.8, 1.3); aTerra('bidone', X, Z, r + rf(-0.6, 0.6), { fianco: true }); } },
    gomme(b, l, a) { const [x, z] = sul(b, l, a, 0.62); if (!pila(x, z, ri(2, 5))) return; const [X, Z] = sul(b, l, a + 0.75, 0.6); if (pr(0.7)) pila(X, Z, ri(1, 4)); const [u, v] = sul(b, l, a - 1.1, 1.2); aTerra('gomma', u, v, giro()); },
    ferraglia(b, l, a) { alMuro('putrella', b, l, a, { ...FERRO, alto: 0.34, gira: rf(-0.06, 0.06), anche: true }); if (pr(0.5)) alMuro('putrella', b, l, a + 0.4, { ...FERRO, alto: 0.34, via: 0.45, gira: rf(-0.12, 0.12), anche: true }); if (pr(0.4)) alMuro('compressore', b, l, a + 2.6, { ...FERRO, gira: PI / 2, anche: true }); },
    mattoni(b, l, a) { alMuro('mattoni', b, l, a, { ...PIETRA, alto: 0.24, anche: true }); alMuro('sacchi', b, l, a + 1.6, { ...PIETRA, anche: true }); if (pr(0.6)) alMuro('betoniera', b, l, a - 1.4, { ...FERRO, gira: rf(-0.5, 0.5), anche: true }); },
    scavo(b, l, a) { alBordo('mucchio', b, l, a, { ...PIETRA, s: 0.55, alto: 0.34 }); for (const k of [-1.7, 1.8]) alBordo('cavalletto', b, l, a + k, { ...FERRO, gira: PI / 2 + rf(-0.1, 0.1) }); for (let i = 0; i < 4; i++) { const [x, z] = sul(b, l, a + rf(-2.4, 2.4), rf(1, 1.7)); posa('cono', x, z, giro(), LIBERO); } },
  };
  function pila(x, z, n) { if (!vuoto(x, z, 0, 0.3, 0.3, 0.02) || segna(x, z, 0, 0.2, 0.2)) return false; segna(x, z, 0, 0.32, 0.32, true); const y = quota(x, z); for (let i = 0; i < n; i++) { const r = giro(), X = x + rf(-0.04, 0.04), Z = z + rf(-0.04, 0.04); ogg('gomma', X - 0.3 * Math.sin(r), y + 0.085 + i * 0.172, Z - 0.3 * Math.cos(r), r, { libero: true, ix: PI / 2 }); } urto(x, z, 0, 0.27, 0.27, y, y + n * 0.172, 'gomma'); return true; } // gomme impilate

  function marciapiedi() {
    for (const b of isolati) for (let l = 0; l < 4; l++) {
      const L = lungo(b, l); for (const t of mescola(['cartelloSosta', 'cartelloVietato', 'cartelloPedoni', 'cartelloPericolo']).slice(0, 2)) cartello(t, b, l, rf(9, L - 9));
      for (let a = rf(4, 7); a < L - 6; a += rf(4.6, 8.4)) if (pr(0.9)) SCENE[sc(PESI[b.q])](b, l, a);
      for (let a = rf(2, 6); a < L - 2; a += rf(4, 9)) if (edDi[cella(b, l, a, -0.5)]) { const [x, z] = sul(b, l, a, rf(0.65, 1.1)); posa(sc(['calcinacci', 'calcinacci', 'fogli', 'vetri', 'cementoC']), x, z, giro(), { libero: true, m: 0.02, s: rf(0.7, 1.15) }); }
    }
  }

  // ------------------------------------------------ incroci e carreggiata
  const piano = (x, z) => { const X = Math.floor(x), Z = Math.floor(z); return dentro(X, Z) && strada(X, Z) && Math.max(hT[Z * (S + 1) + X], hT[Z * (S + 1) + X + 1], hT[(Z + 1) * (S + 1) + X], hT[(Z + 1) * (S + 1) + X + 1]) < 0.02; };
  function incroci() {
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
      const [x0, lx] = M.stradeX[i], [z0, lz] = M.stradeZ[j], cx = x0 + lx / 2, cz = z0 + lz / 2, ax = lx / 2 - 3, az = lz / 2 - 3, b = isolati.find((q) => q.i === Math.min(5, i) && q.j === Math.min(5, j)), centro = lx > 14 || lz > 14 || ['CEN', 'COM', 'PIA'].includes(b.q), sem = centro && pr(0.85);
      // l'angolo a destra di chi arriva, per ognuna delle quattro strade; ind = metri prima dell'incrocio
      const angolo = (k, ind, lat = 0.5) => { const a = k * PI / 2, px = (k % 2 ? az : ax) + lat, pz = (k % 2 ? ax : az) + ind; return [cx + px * Math.cos(a) + pz * Math.sin(a), cz - px * Math.sin(a) + pz * Math.cos(a), a]; };
      for (let k = 0; k < 4; k++) {
        const [x, z, a] = angolo(k, 0.8); if (sem) { if (pr(0.12)) aTerra('semaforo', x + rf(-0.6, 0.6), z + rf(-0.6, 0.6), giro()); else posa('semaforo', x, z, a + rf(-0.05, 0.05), { ...PALO, stretto: 0.55 }); } else if (k % 2 === (i + j) % 2) posa('cartelloStop', x, z, a, PALO); else if (pr(0.7)) posa('cartelloPrecedenza', x, z, a, PALO);
        if (pr(0.35)) { const [X, Z] = angolo(k, 4.2); posa('cartelloPedoni', X, Z, a, PALO); } if (centro && pr(0.3)) { const [X, Z] = angolo(k, 7.5, 0.9); posa('cartelloDirezioni', X, Z, a, { ...PALO, stretto: 0.12 }); }
        if (centro && pr(0.35)) { const [X, Z] = angolo(k, 1.9, 1.9); posa('dissuasore', X, Z, 0, FERRO); }
      }
    }
  }
  function carreggiata() {
    for (const [v, vert] of [[M.stradeX, true], [M.stradeZ, false]]) for (const [s0, la] of v) for (let q = rf(6, 20); q < S - 6; q += rf(16, 30)) { const f = s0 + la / 2 + sc([-1, 1]) * rf(0.7, la > 14 ? 6 : 2.4), x = vert ? f : q, z = vert ? q : f; if (piano(x, z)) ogg('tombino', x, quota(x, z) - 0.055, z, giro(), { libero: true }); }
    for (const b of isolati) for (let l = 0; l < 4; l++) for (let a = rf(4, 10); a < lungo(b, l) - 3; a += rf(13, 22)) { const [x, z, r] = sul(b, l, a, 3.26); if (piano(x, z)) ogg('caditoia', x, quota(x, z) - 0.02, z, r, { libero: true }); }
    // tratti di strada tra due incroci: [centro x, centro z, verticale, metà lunghezza]
    const tratti = []; for (const b of isolati) { if (b.i) tratti.push([M.stradeX[b.i][0] + M.stradeX[b.i][1] / 2, (b.z0 + b.z1) / 2, true, (b.z1 - b.z0) / 2, M.stradeX[b.i][1]]); if (b.j) tratti.push([(b.x0 + b.x1) / 2, M.stradeZ[b.j][0] + M.stradeZ[b.j][1] / 2, false, (b.x1 - b.x0) / 2, M.stradeZ[b.j][1]]); }
    const lista = mescola(tratti.filter((t) => t[4] === 14 && Math.hypot(t[0] - 205, t[1] - 288) > 60)); let lavori = 0, posti = 0;
    for (const [cx, cz, vert, meta] of lista) { // lato = metri di traverso, su = metri lungo la strada
      const su0 = rf(-meta + 14, meta - 14), R0 = vert ? 0 : PI / 2, p = (lato, su) => (vert ? [cx + lato, cz + su0 + su] : [cx + su0 + su, cz - lato]), libero = (l0, su, hx, hz) => { const [x, z] = p(l0, su); return vuoto(x, z, R0, hx, hz, 0) && !segna(x, z, R0, hx, hz); };
      if (lavori < 9 && libero(-2, 0, 1.7, 4.6)) { lavori++; const s = (t, l0, su, g, o) => { const [x, z] = p(l0, su); return posa(t, x, z, R0 + g, o); }; // buca aperta: una corsia chiusa, l'altra libera
        s('cavalletto', -2, 4.3, 0, FERRO); s('cavalletto', -2, -4.3, PI, FERRO); s('mucchio', -2.3, 1.4, rf(-0.3, 0.3), { ...PIETRA, s: 0.72, alto: 0.5 }); s('tuboCemento', -2.6, -1.6, PI / 2, PIETRA); if (pr(0.6)) s('compressore', -1.6, -3, rf(-0.3, 0.3), FERRO); for (let k = -3; k <= 3; k += 1.5) s('cono', -0.25 + rf(-0.1, 0.1), k, giro(), LIBERO); { const [x, z] = p(-2, 0); sparge(['calcinacci', 'cementoC', 'mattoni'], x, z, 2.4, 5); } s('cartelloPericolo', -4.6, 5.4, 0, PALO);
      } else if (posti < 9 && libero(0, 0, 3.9, 1.7)) { posti++; const s = (t, l0, su, g, o) => { const [x, z] = p(l0, su); return posa(t, x, z, R0 + g, o); }, d = sc([-1, 1]); // posto di blocco abbandonato: si passa da un lato e dai marciapiedi
        s('sacchiSabbia', d * -2.75, 0, rf(-0.05, 0.05), { suono: 'stoffa' }); s('sacchiSabbia', d * -0.4, 0.15, rf(-0.05, 0.05), { suono: 'stoffa' }); if (pr(0.7)) s('riccio', d * -2.4, 2.1, giro(), { ...FERRO, stretto: 0.7 }); if (pr(0.7)) s('riccio', d * 0.2, 2.4, giro(), { ...FERRO, stretto: 0.7 }); s('quarantena', d * -4.6, 1.2, 0, { ...FERRO, stretto: 0.7 }); s('cassaMilitare2', d * -2.2, -1.2, rf(-0.4, 0.4)); s('cassaMilitare2', d * -0.6, -1.3, rf(-0.4, 0.4)); if (pr(0.5)) s('fari', d * -3.4, -1.7, rf(-0.5, 0.5), FERRO); s('transenna', d * 2.6, 0.4, rf(0.5, 0.9), FERRO); const [x, z] = p(0, -1.6); sparge(['bottiglia', 'fogli', 'scatola', 'cassaMunizioni'], x, z, 2.5, 5);
      }
    }
  }

  // ------------------------------------------------ linee elettriche: un palo ogni 24 metri, cavi spezzati dove manca il palo dopo
  function linee() {
    for (const [vert, i, lato] of [[1, 1, 1], [1, 4, 1], [1, 5, 0], [0, 1, 0], [0, 2, 1], [0, 5, 1]]) {
      const [s0, la] = (vert ? M.stradeX : M.stradeZ)[i], f = lato ? s0 + la - 2.5 : s0 + 2.5, punto = (q) => (vert ? [f, q] : [q, f]);
      const buono = (q) => { const [x, z] = punto(q); return q > 5 && q < S - 5 && !(vert && q > 226 && q < 254) && !strada(Math.floor(x), Math.floor(z)) && vuoto(x, z, 0, 0.2, 0.2, 0.1) && !segna(x, z, 0, 0.3, 0.3); };
      let m = null; for (let p = 0; p < 24; p += 0.5) { const l = []; for (let q = 3 + p; q < S; q += 24) l.push(buono(q)); let n = 0; for (let k = 1; k < l.length; k++) if (l[k] && l[k - 1]) n++; if (!m || n > m.n) m = { n, p, l }; }
      const tesa = m.l.map((ok, k) => ok && m.l[k + 1] && !(vert && Math.abs(3 + m.p + k * 24 + 12 - 240) < 22) && pr(0.88));
      m.l.forEach((ok, k) => {
        if (!ok || !(tesa[k] || tesa[k - 1])) return; const q = 3 + m.p + k * 24, [x, z] = punto(q); ogg('paloElettrico', x, 0, z, vert ? 0 : PI / 2, { libero: true }); urto(x, z, 0, 0.17, 0.17, 0, 8, 'legno'); segna(x, z, 0, 0.35, 0.35, true);
        if (tesa[k]) { const [X, Z] = punto(q + 12); ogg('campata', X, 0, Z, vert ? PI / 2 : 0, { libero: true }); } else if (pr(0.75)) ogg('cavoRotto', x, 0, z, vert ? -PI / 2 : 0, { libero: true }); if (!tesa[k - 1] && pr(0.75)) ogg('cavoRotto', x, 0, z, vert ? PI / 2 : PI, { libero: true });
      });
    }
  }

  // ------------------------------------------------ che cosa c'è già sulle facciate (js/facciate.js) e sui tetti
  const facciata = (e, l, a, m, f0, f1 = f0) => { const t = l === 1 || l === 2 ? a : lungo(e, l) - a; let q = 0; for (let f = f0; f <= f1; f++) q |= M.occupa(e, KL[l], t - m, t + m, f); return q; }; // m metri per parte attorno ad a: 1 muro, 2 finestra o porta, 4 squarcio, 8 balcone o portone, 16 niente
  const nudo = (e, l, a, m, f0, f1 = f0) => a >= m && a + m <= lungo(e, l) && facciata(e, l, a, m, f0, f1) === 1;
  const sgombra = (e, x, z, g) => !e.tetto.some((t) => t[4] === e.n * H && x > t[0] - g && x < t[2] + g && z > t[1] - g && z < t[3] + g) && !e.crateri.some((t) => x > t[0] - g && x < t[2] + g && z > t[1] - g && z < t[3] + g);
  const cima = (e, l, a, m, d) => { if (facciata(e, l, a, m, e.n - 1) & 20) return false; for (const s of [-m, 0, m]) { const [x, z] = sul(e, l, a + s, d); if (!sgombra(e, x, z, 0.8)) return false; } return true; }; // posto sul tetto vicino al bordo del lato l

  // ------------------------------------------------ cantieri: ponteggi sulle facciate, con le macchine lasciate sotto
  const isolato = (e) => isolati.find((b) => e.x0 >= b.x0 && e.x1 <= b.x1 && e.z0 >= b.z0 && e.z1 <= b.z1), inStrada = (e, l) => { const b = isolato(e); return !!b && [e.z0 === b.z0, e.z1 === b.z1, e.x0 === b.x0, e.x1 === b.x1][l]; };
  const principale = (e) => { const p = pun(e, 1, e.P), q = pun(e, 1, e.P + 1), nx = Math.round(q[0] - p[0]), nz = Math.round(q[1] - p[1]); return LATI.findIndex((d) => d[0] === nx && d[1] === nz); };
  const sgombro = (e, l, a, mezza, d = 1.6) => { for (let t = -mezza; t <= mezza + 0.01; t += Math.max(0.5, mezza / 4)) for (const k of [0.6, d]) { const c = cella(e, l, a + t, k); if (edDi[c] || pieno[c]) return false; } return true; }; // niente altri palazzi davanti a quel pezzo di facciata
  function cantieri() {
    let n = 0; for (const e of mescola(chiusi)) {
      if (n >= 9) break; if (e.n < 3 || e.n > 11) continue; const l = [0, 1, 2, 3].find((k) => inStrada(e, k) && lungo(e, k) >= 13 && !(e.negozi && k === principale(e))); if (l === undefined) continue;
      const L = lungo(e, l); let p = null; for (let g = 0; g < 12 && !p; g++) { const m = Math.min(Math.floor((L - 3) / 2), ri(g < 6 ? 4 : 3, 8 - (g >> 1))), a0 = rf(1.5, L - 1.5 - m * 2), [cx, cz, r] = sul(e, l, a0 + m, 0.75); if (!(facciata(e, l, a0 + m, m + 0.2, 0, Math.min(e.n, 4) - 1) & 28) && vuoto(cx, cz, r, m, 0.42, 0.02) && !segna(cx, cz, r, m, 0.42)) p = [m, a0, cx, cz, r]; } if (!p) continue; const [m, a0, cx, cz, r] = p; n++; siti.push([e, l, a0 + m * 2]); segna(cx, cz, r, m, 0.5, true);
      const alti = Math.min(Math.ceil((e.n * H - 1) / 2), ri(3, 6)); for (let i = 0; i < m; i++) for (let k = 0; k < alti; k++) { if (k > 1 && pr(k === alti - 1 ? 0.35 : 0.06)) continue; const [x, z] = sul(e, l, a0 + 1 + i * 2, 0.75); ogg('ponteggio', x, k * 2, z, r, k ? { libero: true } : FERRO); }
      const f = a0 + m * 2; for (const [t, a, g] of [['betoniera', a0 - 1.2, 0.4], ['sacchi', f + 1.1, 0], ['bancaleCarico', f + 2.7, 0.1], ['mattoni', a0 - 2.8, 0]]) alMuro(t, e, l, a, { ...PIETRA, gira: g, anche: true }); for (let a = a0 + 1; a < f; a += 2.12) if (pr(0.7)) alBordo('transenna', e, l, a, FERRO); for (const a of [a0 - 0.6, f + 0.6]) { const [x, z] = sul(e, l, a, 2.2); posa('cono', x, z, giro(), LIBERO); } cartello('cartelloPericolo', e, l, f + 2);
      const [x, z] = sul(e, l, a0 + m, 1.8); sparge(['calcinacci', 'secchio', 'mattoni', 'cementoC', 'calcinacci'], x, z, 3, 7);
    }
  }
  function antincendio() { // scale di ferro sulle facciate dei palazzi chiusi: un pianerottolo per piano
    let n = 0; for (const e of mescola(chiusi)) {
      if (n >= 28) break; if (e.n < 3 || e.n > 11) continue; const pos = mescola([0, 1, 2, 3, 0, 1, 2, 3]).map((l) => [l, rf(3, lungo(e, l) - 3)]).find(([l, a]) => !(e.negozi && l === principale(e)) && !(facciata(e, l, a, 2.1, 0, e.n - 1) & 28) && sgombro(e, l, a, 2.1) && !segna(...sul(e, l, a, 0.8), 2, 0.5)); if (!pos) continue; n++; const [l, a] = pos, [x, z, r] = sul(e, l, a, 0.15);
      for (let f = 1; f < e.n; f++) ogg(f === e.n - 1 ? 'scalaPiano' : 'scalaAntincendio', x, f * H, z, r, { libero: true }); const c = Math.cos(r), s = Math.sin(r), px = x - 1.45 * c + 1.05 * s, pz = z + 1.45 * s + 1.05 * c; ogg('scalaPioli', px, quota(px, pz) + 0.25, pz, r, { libero: true, s: 0.6 }); segna(px, pz, r, 0.3, 0.2, true);
    }
  }

  // ------------------------------------------------ cose militari, con un caso a parte: se cambiano, il resto della città resta dov'è
  const Q = caso(7321), qf = (a, b) => a + Q() * (b - a), siti = [], alto = (t) => MIS[t][1];
  const posto = (x, z, r) => { const c = Math.cos(r), s = Math.sin(r); return (a, b) => [x + a * c + b * s, z - a * s + b * c]; }; // dalle misure di un oggetto (a di lato, b verso il davanti) alla città
  const sotto = ([x, z, r]) => { const p = posto(x, z, r), y = quota(x, z); return (t, a, b, g = 0, o = FERRO) => { const [X, Z] = p(a, b); return ogg(t, X, y + (o.su || 0), Z, r + g, o); }; }; // posa sotto una tenda o una rete, senza guardare se c'è posto
  const lampada = ([x, z, r], a, y, b, p = 1.3) => { const [X, Z] = posto(x, z, r)(a, b); M.luci.push({ x: X, y: quota(x, z) + y, z: Z, c: [1, 0.62, 0.3], p, tipo: 'lume', f: 0 }); };
  function casse(m, a, b, n) { for (let k = 0; k < n; k++) m('cassaMilitare2', a + qf(-0.03, 0.03), b + qf(-0.03, 0.03), qf(-0.07, 0.07), { suono: 'legno', su: k * alto('cassaMilitare2') }); if (Q() < 0.7) m('cassaMunizioni', a + qf(-0.35, 0.35), b, qf(-0.6, 0.6), { libero: true, su: n * alto('cassaMilitare2') }); } // casse una sull'altra
  function corsia(t, sopra) { // ospedale da campo: tre brande con quello che c'è sopra, flebo, una lampada ancora accesa
    const m = sotto(t), L = LIBERO; [-1.7, 0, 1.7].forEach((a, i) => { const q = m('branda', a, 1.25, qf(-0.04, 0.04), { suono: 'stoffa', alto: 0.34 }); if (sopra[i]) ogg(sopra[i], q.x, q.y + 0.44, q.z, q.r, { libero: true, s: 0.92 }); });
    m('flebo', -0.72, 0.62, 0, L); m('flebo', 0.86, 0.6, 0.4, L); m('secchio', 2.3, 2.3, 0, L); m('cassaMedica', -0.7, 1.4, qf(-0.6, 0.6), L); m('fogli', 0.8, 2, qf(0, 6), { libero: true, s: 0.6 }); if (Q() < 0.5) m('coperta', 0.85, 1.7, qf(0, 6), { libero: true, s: 0.7 }); lampada(t, 0.9, 2, 1.33);
  }
  const altana = (x, z, r) => { if (!posa('vedetta1', x, z, r, LIBERO)) return; const v = vedetta('vedetta1', x, z, r, quota(x, z)); M.vedette.push(v); segna(x + 3.4 * v.s, z + 3.4 * v.c, r, 0.9, 1.4, true); }; // torre di guardia con la scaletta: il resto lo fa vedette.js; il centro sta in mezzo a una cella
  function acqua(x, z, r) { if (!posa('cisterna', x, z, r, { ...FERRO, m: 0.05 })) return; const m = sotto([x, z, r]); m('secchio', 0.3, -2.05, 0, LIBERO); m('tanica', -0.35, -2.15, 0.5, LIBERO); m('tanica', -0.75, -1.95, 1.3, LIBERO); } // cisterna, con quello che si riempiva ai rubinetti
  function rete(t) { // rete mimetica su sei pali: si passa sotto
    const [x, z, r] = t, p = posto(x, z, r), y = quota(x, z); ogg('reteMimetica', x, y, z, r, { libero: true }); for (const [a, b] of [[-2.75, 2.05], [2.7, 2.1], [-2.7, -1.75], [2.75, -1.8], [0.15, 0.1], [0, 2.2]]) urto(...p(a, b), r, 0.05, 0.05, y, y + 2.2, 'legno'); return sotto(t);
  }
  function presidio(b) { // altane ai varchi, comando e deposito sotto le reti, gabbioni ai lati, latrine, piazzola dell'elicottero
    const X = (x) => b.x0 + x, Z = (z) => b.z0 + z; altana(X(38.5), Z(27.5), 0); altana(X(17.5), Z(51.5), PI); acqua(X(21.8), Z(45.6), 0.25);
    { const t = [X(41.8), Z(39.4), -PI / 2], m = rete(t); m('radioCampo', -1.3, -0.6, 0, { ...FERRO, alto: 0.8 }); m('lampadaTavolo', -0.72, -0.68, 0.4, { libero: true, s: 0.55, su: 0.74 }); lampada(t, -0.72, 1.2, -0.6, 1.5); m('sediaPlastica', -1.5, 0.25, PI + 0.3); m('sediaPlastica', 0.4, 0.9, 0.8); m('lavagnaPiedi', 0.95, -1, 0.15); casse(m, 2, -0.75, 2); casse(m, 2.05, 0.2, 1); for (const a of [-2.35, 2.35]) m('sacchiSabbia', a, 3.15, a * 0.05, { suono: 'stoffa' }); segna(t[0], t[1], t[2], 3, 2.5, true); }
    { const t = [X(18), Z(32.6), PI / 2], m = rete(t); casse(m, -1.95, -1, 3); casse(m, -0.6, -1.05, 3); casse(m, -1.9, -0.35, 1); m('bancaleCarico', 1, -0.95, 0.06, { suono: 'legno' }); m('bidone', 2.15, -0.75); m('bidone', 2.2, 0); for (let i = 0; i < 5; i++) m('tanica', 0.35 + i * 0.34, 0.25 + qf(-0.06, 0.06), qf(-0.3, 0.3), LIBERO); m('sacchi', -1.7, 0.75, 0.2, BASSO); segna(t[0], t[1], t[2], 3, 2.5, true); }
    for (const [x, zz] of [[1.25, [28.6, 32.05, 41.8, 45.25]], [58.75, [29.5, 32.95, 42.4, 45.85]]]) for (const z of zz) if (posa('gabbioni', X(x), Z(z), PI / 2, { suono: 'pietra', alto: 1.34, m: 0.05 }) && Q() < 0.8) ogg('filoSpinato', X(x), quota(X(x), Z(z)) + 1.3, Z(z), PI / 2 + qf(-0.03, 0.03), { libero: true });
    for (let i = 0; i < 3; i++) posa('bagnoChimico', X(3.1), Z(29.4 + i * 1.36), PI / 2 + qf(-0.03, 0.03), { ...FERRO, m: 0 });
    const x = X(53.4), z = Z(38.2); arco(x, z, 3.7, 0, 2 * PI, null, 0.2); for (const k of [-0.95, 0.95]) riga(x + k, z - 1.5, x + k, z + 1.5, null, 0.36); riga(x - 0.95, z, x + 0.95, z, null, 0.36); segna(x, z, 0, 3.3, 3.3, true); for (let i = 0; i < 4; i++) posa('cono', x + Math.cos(i * PI / 2 + 0.8) * 4.3, z + Math.sin(i * PI / 2 + 0.8) * 4.3, 0, LIBERO); for (let i = 0; i < 9; i++) { const a = qf(1.6, 4.4), d = qf(4.3, 6.4); (i % 3 ? posa : aTerra)(i === 4 ? 'passeggino' : i === 7 ? 'orsetto' : 'valigia', x + Math.cos(a) * d, z + Math.sin(a) * d, qf(0, 6), LIBERO); } // chi aspettava di partire
  }
  function rifiniture() { // per ultime: filo spinato sulle barriere vicine tra loro, latrine nei cantieri e nel parco
    const L = M.oggetti.filter((o) => o.t === 'barriera'), usate = new Set(); for (const o of L) { if (usate.has(o)) continue; const c = Math.cos(o.r), s = Math.sin(o.r), v = L.find((q) => q !== o && !usate.has(q) && Math.abs((q.x - o.x) * c - (q.z - o.z) * s) < 1.95 && Math.abs((q.x - o.x) * s + (q.z - o.z) * c) < 0.35 && Math.abs(q.y - o.y) < 0.1); if (!v || Q() > 0.45) continue; usate.add(o).add(v); ogg('filoSpinato', (o.x + v.x) / 2, o.y + 0.72, (o.z + v.z) / 2, o.r + qf(-0.04, 0.04), { suono: 'metallo', alto: 0.72 }); }
    for (const [e, l, f] of siti) { const L = lungo(e, l), d = (a) => Math.abs(a - f - 1), p = []; for (let a = 0.8; a < L - 0.8; a += 0.2) p.push(a); p.sort((a, b) => d(a) - d(b)).some((a) => alBordo('bagnoChimico', e, l, a, { ...FERRO, gira: PI })); }
    const p = M.parco; for (const [x, z, r] of [[p.x0 + 24.5, p.z1 - 5.5, PI], [p.x0 + 25.9, p.z1 - 5.4, PI], [p.x1 - 6, p.z0 + 24, -PI / 2]]) posa('bagnoChimico', x, z, r + qf(-0.05, 0.05), FERRO);
  }

  // ------------------------------------------------ piazza dell'evacuazione (il lato ovest resta sgombro)
  function piazza() {
    const { x0, z0, x1, z1 } = M.piazza, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, my = M.monumento;
    for (const [dx, dz] of [[-9, 15], [-8.5, 12.5], [-10, 17.5], [-7.5, 19], [-12, 11]]) if (posa('fontana', x1 + dx, z0 + dz, 0.2, { ...PIETRA, stretto: 0.92 })) break; posa('statua', x0 + 4.5, z0 + 4.5, PI / 4, PIETRA); posa('edicola', x1 - 5.5, z1 - 6, PI + 0.1, FERRO); posa('orologioStrada', x1 - 3.2, cz - 4, -PI / 2, PALO); for (const k of [0, 1.15]) posa('cabina', x1 - 1.4, cz + 13 + k, -PI / 2, { ...FERRO, m: 0.08 });
    for (let i = 0; i < 5; i++) { const x = cx + 1.5 + i * 3.4, z = z0 + 3.4 + rf(-0.2, 0.2); if (i === 3) { aTerra('bancarella', x, z + 0.5, 0.4, { libero: false, suono: 'legno', alto: 1 }); continue; } if (posa('bancarella', x, z, rf(-0.08, 0.08), { alto: 1 })) { posa(sc(['cassa', 'scatola']), x + rf(-0.6, 0.6), z + 1.7, rf(-0.5, 0.5), LIBERO); sparge(['scatola', 'barattolo', 'fogli', 'bottiglia'], x, z + 2, 1.5, 3); } } // mercato
    for (const a of [-1.25, -0.55, 0.5]) { const x = my.x + Math.cos(a) * 8.3, z = my.z + Math.sin(a) * 8.3; posa('panchina', x, z, Math.atan2(my.x - x, my.z - z)); } for (let z = z0 + 14; z < cz - 6; z += 4) posa('fioriera', x1 - 1.2, z, -PI / 2, PIETRA); for (let x = cx + 20; x < x1 - 12; x += 4) posa('fioriera', x, z0 + 1, 0, PIETRA);
    // la fila per l'evacuazione: transenne, bagagli lasciati per terra
    for (const dx of [-2.4, 0, 2.4]) for (let i = 0; i < 4; i++) { const x = cx + dx, z = z1 - 9.5 + i * 2.1; if (pr(0.85)) posa('transenna', x, z, PI / 2 + rf(-0.06, 0.06), FERRO); else aTerra('transenna', x + 0.4, z, PI / 2 + rf(-0.4, 0.4)); } for (let i = 0; i < 11; i++) { const x = cx + rf(-4, 6), z = z1 - rf(1.5, 12); if (pr(0.5)) posa('valigia', x, z, giro(), LIBERO); else aTerra('valigia', x, z, giro()); } posa('passeggino', cx + 4.4, z1 - 6, 2.4, LIBERO); posa('passeggino', cx - 3.6, z1 - 3, 0.6, LIBERO); posa('orsetto', cx + 3.9, z1 - 7.3, 1, LIBERO); posa('sediaRotelle', cx + 6, z1 - 9, 2, FERRO); sparge(['fogli', 'coperta', 'fogli', 'scatola', 'bottiglia'], cx + 1, z1 - 7, 6, 14);
    // varco est: sacchi di sabbia, cavalli di Frisia, torri faro
    for (const [t, x, z, r] of [['sacchiSabbia', 26.5, -3.4, PI / 2], ['sacchiSabbia', 26.5, 8.6, PI / 2], ['sacchiSabbia', 25.4, -5.3, 0.3], ['riccio', 30, -6, 0.4], ['riccio', 30.5, 10.5, 1.2], ['riccio', 31.5, 2.4, 2], ['quarantena', 28.4, -7.6, PI / 2], ['torreFaro', 20.5, -15.5, -0.8], ['torreFaro', 21.5, 15.5, -2.3], ['fari', 9.5, -17, -0.5], ['cassaMilitare2', 24, 5.5, 0.2], ['cassaMilitare2', 24.2, 6.6, -0.1], ['quarantena', 4.5, 24.5, 0]]) posa(t, cx + x, cz + z, r, { suono: t === 'sacchiSabbia' ? 'stoffa' : 'metallo', stretto: t === 'riccio' || t === 'quarantena' ? 0.7 : 1 });
    for (let i = 0; i < 5; i++) posa('salma', cx + 23 + i * 0.95, cz + 13 + rf(-0.1, 0.1), rf(-0.06, 0.06), LIBERO); corsia(M.tende[1], ['coperta', '', 'salma']);
    { const m = sotto(M.tende[0]), L = LIBERO; lampada(M.tende[0], 0.9, 2, 1.33); m('radioCampo', 0.95, 0.62, 0, { ...FERRO, alto: 0.8 }); m('sediaPlastica', 0.75, 1.5, PI - 0.3, FERRO); casse(m, -1.86, 0.52, 3); casse(m, -1.86, 1.22, 2); for (const [t, a, b, g] of [['scatola', -1.6, 1.95, 0.3], ['scatola', -2.15, 2, -0.2], ['tanica', 2.25, 0.4, 0.2], ['tanica', 2.3, 0.8, -0.3], ['fogli', 0.4, 2, 0.6], ['valigia', 2.1, 2.1, 1.2]]) m(t, a, b, g, L); } // si registravano i nomi, si davano acqua e viveri
    altana(cx + 24.5, cz - 10.5, PI / 2); acqua(cx - 11.2, cz + 4.6, 0.55);
  }

  // ------------------------------------------------ parco: siepi attorno, giochi, tavoli, sottobosco
  function parco() {
    const p = M.parco, mx2 = (p.x0 + p.x1) / 2, mz2 = (p.z0 + p.z1) / 2, sent = (x, z) => Math.min(Math.abs(x - mx2 + Math.sin(z * 0.15) * 4), Math.abs(z - mz2 + Math.sin(x * 0.12) * 4)), qui = (g = 2) => { for (let i = 0; i < 12; i++) { const x = rf(p.x0 + g, p.x1 - g), z = rf(p.z0 + g, p.z1 - g); if (sent(x, z) > 2.6) return [x, z]; } return [p.x0 + 3, p.z0 + 3]; };
    for (let l = 0; l < 4; l++) for (let a = 1.4, buco = 0; a < lungo(p, l) - 1; a += 2.08) { const [x, z, r] = sul(p, l, a, -0.95); if (buco-- > 0 || sent(x, z) < 3.4) continue; if (pr(0.07)) { buco = 1; continue; } posa('siepe', x, z, r + ri(0, 1) * PI, { suono: 'stoffa', m: 0, stringi: 0.35, stretto: 0.86, s: rf(0.92, 1.06) }); }
    posa('statua', mx2 + 0.4, mz2 - 0.3, 0.3, PIETRA); for (const [dx, dz, r] of [[-3.6, -3.4, PI / 4], [3.8, 3.6, -PI * 0.75], [3.7, -3.5, -PI / 4], [-3.7, 3.4, PI * 0.75]]) { posa('fioriera', mx2 + dx, mz2 + dz, r, PIETRA); posa('panchinaLegno', mx2 + dx * 1.5, mz2 + dz * 1.5, r); }
    const gx = p.x1 - 17, gz = p.z0 + 13; // giochi, nell'angolo a nord-est
    for (const [t, dx, dz, r, s] of [['altalena', -9, -5.5, 0.1, 1], ['scivolo', 1.5, -5, 0.2, 1], ['giostrina', -4.5, 2.5, 0, 1], ['cavallino', 4.5, 1, 0.6, 1], ['cavallino', 6.4, 0.2, -0.3, 1], ['cavallino', 5.4, 3, 1.9, 1], ['panchinaLegno', 9.5, -4, -PI / 2, 1], ['panchinaLegno', 9.5, 1, -PI / 2, 1], ['panchinaLegno', -9, 7, PI, 1], ['cestino', 9.6, -1.6, -PI / 2, 1]]) posa(t, gx + dx, gz + dz, r, { ...FERRO, stretto: t === 'altalena' ? 0.9 : 1, alto: t === 'giostrina' ? 0.34 : undefined, s }); posa('orsetto', gx - 4.5, gz + 4.4, 2, LIBERO); posa('pallone', gx + 1, gz + 2, 0, LIBERO); aTerra('bici', gx + 7, gz + 6, 0.7); posa('passeggino', gx + 8, gz + 2.8, 4, LIBERO);
    const tx = p.x0 + 14, tz = p.z1 - 14; for (const [dx, dz, r] of [[-6, -5, 0.2], [0, -1, -0.3], [6, -6, 0.1], [-5, 5, 1.4], [5, 5, 0.3]]) posa('tavoloPicnic', tx + dx, tz + dz, r, { alto: 0.75 }); posa('cestino', tx + 2.6, tz - 4, 0.4, FERRO); posa('cestino', tx - 8.4, tz, 1, FERRO); // tavoli, a sud-ovest: qualcuno ci si è accampato
    if (vuoto(tx + 9, tz + 1, 0, 0.6, 0.6)) { segna(tx + 9, tz + 1, 0, 0.5, 0.5, true); fuoco(tx + 9, quota(tx + 9, tz + 1), tz + 1); } posa('materasso', tx + 9.4, tz + 3, 1.2, { libero: true }); posa('sediaPlastica', tx + 7.6, tz + 1.6, 1.9, LIBERO); posa('sediaPlastica', tx + 9.6, tz - 0.8, 0.2, LIBERO); posa('cassa', tx + 11, tz + 0.6, 0.4); sparge(['bottiglia', 'barattolo', 'fogli', 'scatola'], tx + 9, tz + 1, 2.6, 8);
    for (let i = 0; i < 34; i++) { const [x, z] = qui(); posa('cespuglio', x, z, giro(), { suono: 'stoffa', s: rf(0.6, 1.1), stretto: 0.6, m: 0.1 }); } for (let i = 0; i < 90; i++) { const [x, z] = qui(); posa('felce', x, z, giro(), { libero: true, m: 0.05, s: rf(0.7, 1.4) }); } for (let i = 0; i < 9; i++) { const [x, z] = qui(4); posa('ceppo', x, z, giro(), { suono: 'legno', stretto: 0.5, s: rf(0.8, 1.1) }); } for (let i = 0; i < 30; i++) { const [x, z] = qui(); posa('rami', x, z, giro(), { libero: true, m: 0.05, s: rf(0.8, 1.4) }); } for (let i = 0; i < 8; i++) { const [x, z] = qui(5); posa('tronco', x, z, giro(), { suono: 'legno', s: rf(0.9, 1.25) }); }
  }

  // ------------------------------------------------ scuola: due campetti, giochi per i piccoli, banchi buttati fuori
  function scuola() {
    const a = M.cortileScuola, cz = (a.z0 + a.z1) / 2, b = isolati.find((q) => q.q === 'SCU');
    { const x0 = a.x0 + 1.2, x1 = a.x0 + 19.3, m = (x0 + x1) / 2, z = cz + 1; riquadro(x0, z - 4.8, x1, z + 4.8); riga(m, z - 4.8, m, z + 4.8); arco(m, z, 1.6, 0, 2 * PI); for (const [x, d] of [[x0, 1], [x1, -1]]) { riquadro(Math.min(x, x + d * 4.6), z - 1.7, Math.max(x, x + d * 4.6), z + 1.7); arco(x + d * 4.6, z, 1.7, -PI / 2, PI / 2 * (d > 0 ? 1 : -3)); } } // pallacanestro
    { const x0 = a.x0 + 23.7, x1 = a.x1 - 2.7, m = (x0 + x1) / 2, z = cz + 3; riquadro(x0, z - 6.4, x1, z + 6.4); riga(m, z - 6.4, m, z + 6.4); arco(m, z, 2.6, 0, 2 * PI); arco(x0, z, 4.6, -PI / 2, PI / 2); arco(x1, z, 4.6, PI / 2, PI * 1.5); } // calcetto
    posa('canestro', a.x0 + 1.5, cz + 1, PI / 2, { ...PALO, stretto: 0.35 }); posa('canestro', a.x0 + 19, cz + 1, -PI / 2, { ...PALO, stretto: 0.35 }); posa('portaCalcio', a.x0 + 24, cz + 3, PI / 2, FERRO); posa('portaCalcio', a.x1 - 3, cz + 3, -PI / 2, FERRO); for (const [x, z] of [[8, 1], [15, -5], [34, 6], [43, 1]]) posa('pallone', a.x0 + x, cz + z, giro(), LIBERO);
    for (const [t, x, z, r] of [['altalena', 32, -9, 0], ['scivolo', 38, -9, PI / 2], ['giostrina', 45, -9, 0], ['cavallino', 49, -7, 0.4], ['cavallino', 49.5, -9.5, -0.5], ['panchina', 4, -12, 0], ['panchina', 9, -12, 0], ['panchinaLegno', 20, -12, 0], ['tavoloPicnic', 25.5, -8.5, 0.1], ['cestino', 12, -12.3, 0], ['cestino', 41, 12.2, PI]]) posa(t, a.x0 + x, cz + z, r, { ...FERRO, alto: t === 'giostrina' ? 0.34 : t === 'tavoloPicnic' ? 0.75 : undefined });
    if (b) { for (let l = 1; l < 4; l++) for (let u = 1.4, buco = 0; u < lungo(b, l) - 1; u += 2.08) { const [x, z, r] = sul(b, l, u, -0.95); if (z < a.z0 + 1 || buco-- > 0) continue; if (pr(0.1)) { buco = 2; continue; } posa('siepe', x, z, r + ri(0, 1) * PI, { suono: 'stoffa', m: 0, stringi: 0.35, stretto: 0.86, s: rf(0.92, 1.06) }); } for (let i = 0; i < 6; i++) { const x = a.x0 + 3 + i * 9 + rf(-2, 2), z = a.z1 - rf(0, 1.2); if (vuoto(x, z, 0, 0.4, 0.4) && !segna(x, z, 0, 0.5, 0.5)) pianta(x, z, rf(5, 8)); } }
    for (let i = 0; i < 9; i++) { const x = a.x0 + 26 + rf(-5, 5), z = a.z0 + rf(0.6, 3.4); if (pr(0.6)) posa('banco', x, z, giro(), { m: 0.1 }); else aTerra('banco', x, z, giro(), { fianco: pr(0.5) }); aTerra('sediaScuola', x + rf(-1.4, 1.4), z + rf(0, 1.6), giro(), { fianco: pr(0.5) }); } posa('lavagnaPiedi', a.x0 + 18, a.z0 + 2, 0.4); sparge(['fogli', 'libriPila', 'fogli', 'scatola'], a.x0 + 26, a.z0 + 3, 7, 14);
  }

  // ------------------------------------------------ campo militare: ospedale da campo, tombe, luci, trincea di sacchi
  function campo() {
    const b = M.campo, cx = (b.x0 + b.x1) / 2, met = (t, x, z, r, o) => posa(t, b.x0 + x, b.z0 + z, r, o || FERRO); let tende = 0;
    for (const [x, z] of mescola([[8, 28], [15, 28], [22, 28], [8, 36], [15, 36], [22, 36], [8, 44], [15, 44], [44, 44], [51, 44], [44, 28], [51, 28]])) {
      const X = b.x0 + x, Z = b.z0 + z + 0.4, scorte = x > 30; if (tende >= 4 || !vuoto(X, Z + 1.4, 0, 2.7, 1.5, 0.05) || segna(X, Z + 1.4, 0, 2.8, 1.6)) continue; tende++; tendone(X, Z, 0); const sopra = [0, 0, 0].map(() => { rf(0, 1); return pr(0.6) ? (pr(0.5) ? 'salma' : 'coperta') : ''; });
      if (scorte) { const m = sotto([X, Z, 0]); casse(m, -1.86, 0.52, 3); casse(m, -1.86, 1.25, 2); m('bancaleCarico', 1.75, 0.65, 0.05, { suono: 'legno' }); m('sacchi', 0.1, 1.6, 0.3, BASSO); for (const [a, r] of [[-0.6, 0.2], [-0.25, -0.1], [0.12, 0.3], [0.5, 0]]) m('tanica', a, 0.42, r, LIBERO); m('cassaMedica', 1.7, 1.7, 0.4, LIBERO); } else corsia([X, Z, 0], sopra); segna(X, Z + 1.35, 0, 2.9, 1.6, true);
    }
    presidio(b);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) if (pr(0.92)) met('tomba', 49.6 + i * 2.2 + rf(-0.1, 0.1), 4.4 + j * 3.5 + rf(-0.2, 0.2), rf(-0.06, 0.06), { ...PIETRA, alto: 0.34 }); for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) met('salma', 24 + i * 1.02, 5 + j * 2.5, rf(-0.05, 0.05), LIBERO); // tombe scavate in fretta, corpi in attesa
    for (const [x, z, r] of [[3.5, 26.5, -PI * 0.75], [56, 26.5, PI * 0.75], [3.5, 52, -PI / 4], [56, 52, PI / 4]]) met('torreFaro', x, z, r); met('fari', 27, 27.5, 0.4); met('fari', 34, 51, PI - 0.3); met('barella', 27, 34, 0.3); met('barella', 28.4, 35, 0.5); met('paravento', 12, 41, 0.2); met('cassettaMedica' in MIS ? 'cassettaMedica' : 'armadioMedicinali', 19, 40.6, 0);
    for (const s of [-1, 1]) for (const [t, x, z, r] of [['sacchiSabbia', 4.6, 57.4, 0], ['sacchiSabbia', 6.9, 57.4, 0], ['sacchiSabbia', 8.2, 56, PI / 2], ['sacchiSabbia', 4.6, 21.6, 0], ['sacchiSabbia', 6.9, 21.6, 0], ['quarantena', 10.6, 57.6, 0], ['riccio', 3.2, 60.2, 0.5], ['riccio', 6, 60.3, 1.4], ['riccio', 9, 60.1, 2.2]]) posa(t, cx + s * x, b.z0 + z, r * s, { suono: t === 'sacchiSabbia' ? 'stoffa' : 'metallo', stretto: t === 'riccio' || t === 'quarantena' ? 0.7 : 1, m: 0.05 });
    for (let i = 0; i < 16; i++) { const x = rf(3, 57), z = rf(24, 54), t = sc(['cassaMilitare2', 'cassaMilitare2', 'tanica', 'bancaleCarico', 'cassaMilitare2', 'sacchi']); met(t, x, z, rf(-0.4, 0.4), { suono: 'legno', m: 0.4 }); } sparge(['fogli', 'scatola', 'bottiglia', 'cassaMedica', 'coperta'], cx, b.z0 + 42, 22, 30);
  }

  // ------------------------------------------------ davanti agli ospedali: barelle, corpi coperti, transenne, un furgone per i feriti
  function ospedali() {
    for (const e of M.vis) if (e.uso === 'ospedale') {
      const l = principale(e), [ix, iz] = e.ingresso, u0 = l < 2 ? ix - e.x0 : iz - e.z0; for (const k of [-2.8, 2.8]) alBordo('sacchiSabbia', e, l, u0 + k, { suono: 'stoffa' }); alBordo('quarantena', e, l, u0 - 5, { ...FERRO, stretto: 0.7 }); SCENE.barelle(e, l, u0 + 3.6); SCENE.salme(e, l, u0 - 9); for (const k of [6, 8.2, 10.4]) alBordo('transenna', e, l, u0 + k, FERRO); alMuro('paravento', e, l, u0 - 3.4, { ...LIBERO, via: 0.4 }); const [x, z, r] = sul(e, l, u0 + 1, 4.6); veicolo('furgone', x, z, r + PI / 2 + 0.1); sparge(['fogli', 'cassaMedica', 'coperta', 'fogli', 'bottiglia'], ...sul(e, l, u0, 1.8).slice(0, 2), 5, 9);
    }
  }

  // ------------------------------------------------ lotti vuoti: palazzi crollati, cortili, parcheggi, depositi
  function rovina(x, z, g) { // un mucchio con lastre, travi e quello che c'era nelle stanze
    const s = rf(1, 1.5); if (!vuoto(x, z, 0, 1.4 * s, 1.2 * s, 0.1) || segna(x, z, 0, 1.4 * s, 1.2 * s)) return false; const r = giro(), y = quota(x, z); ogg('mucchio', x, y - 0.05, z, r, { ...PIETRA, s, stretto: 0.72, alto: 0.6 * s }); segna(x, z, r, 1.4 * s, 1.2 * s, true);
    const attorno = (t, d, su, o) => { const a = giro(), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (!dentro(X, Z) || edDi[C(Math.floor(X), Math.floor(Z))]) return; ogg(t, X, quota(X, Z) + su, Z, Math.atan2(X - x, Z - z) + rf(-0.5, 0.5), { libero: true, ...o }); };
    for (let i = ri(1, 2); i--;) attorno('lastrone', 1.3 * s, 0.12, { s: rf(0.75, 1.05), ix: rf(0.12, 0.35) }); for (let i = ri(1, 3); i--;) attorno(pr(0.6) ? 'trave' : 'putrella', 0.9 * s, 0.4, { ix: rf(-0.2, 0.2), iz: sc([-1, 1]) * rf(0.18, 0.4), s: rf(0.8, 1) }); for (let i = ri(2, 4); i--;) attorno(sc(['cementoA', 'cementoB', 'cementoA']), rf(1.3, 2) * s, -0.03, { ix: rf(-0.12, 0.12), iz: rf(-0.12, 0.12) });
    for (let i = ri(1, 2); i--;) { const a = giro(), d = g * rf(0.75, 1.1); posa(sc(['poltrona', 'vasca', 'televisore', 'lavatrice', 'comodino', 'sedia', 'water', 'baseRotta', 'lettoGrande']), x + Math.cos(a) * d, z + Math.sin(a) * d, giro(), { m: 0.1, iz: rf(-0.12, 0.12) }); } for (let i = ri(1, 2); i--;) { const a = giro(), d = g * rf(0.6, 1); aTerra(sc(['porta', 'portaMetallo', 'telaio', 'termosifone', 'quadroPaese']), x + Math.cos(a) * d, z + Math.sin(a) * d, giro()); } sparge(DETRITI, x, z, g * 1.25, 12); return true;
  }
  function lotti() {
    for (const a of M.aperti) {
      const w = a.x1 - a.x0, d = a.z1 - a.z0, qui = (g = 1.5) => [rf(a.x0 + g, a.x1 - g), rf(a.z0 + g, a.z1 - g)], prova = (t, n, o, giri = giro) => { let fatti = 0; for (let i = 0; i < n * 4 && fatti < n; i++) if (posa(t, ...qui(), giri(), o)) fatti++; return fatti; }, b = isolati.find((q) => a.x0 >= q.x0 && a.x1 <= q.x1 && a.z0 >= q.z0 && a.z1 <= q.z1);
      const lati = [0, 1, 2, 3].filter((l) => b && [a.z0 === b.z0, a.z1 === b.z1, a.x0 === b.x0, a.x1 === b.x1][l]); // i lati che danno sulla strada
      if (a.tipo === 'macerie') { let n = 0; for (let i = 0; i < 40 && n < Math.ceil(w * d / 62); i++) if (rovina(...qui(2.6), 2.8)) n++; sparge(DETRITI, a.x0 + w / 2, a.z0 + d / 2, Math.max(w, d) * 0.55, Math.ceil(w * d / 9)); for (const l of lati) for (let u = 1.6; u < lungo(a, l) - 1; u += 2.3) if (pr(0.5)) { const [x, z, r] = sul(a, l, u, 0.5); if (pr(0.75)) posa('transenna', x, z, r + rf(-0.1, 0.1), FERRO); else aTerra('transenna', x, z, r + rf(-0.6, 0.6)); } if (lati.length) cartello('cartelloPericolo', a, lati[0], lungo(a, lati[0]) / 2); }
      else if (a.tipo === 'cortile') { // panni stesi, giochi, biciclette
        prova('stendino', 2, { suono: 'stoffa', stretto: 0.8, m: 0.4 }, () => ri(0, 1) * PI / 2); prova(sc(['altalena', 'scivolo', 'giostrina']), 1, { ...FERRO, m: 0.5 }, () => ri(0, 3) * PI / 2); prova('cavallino', 1, FERRO); prova('panchinaLegno', 3, {}, () => ri(0, 3) * PI / 2); prova('tavoloPicnic', 1, { alto: 0.75, m: 0.4 }); prova('fioriera', 3, PIETRA, () => ri(0, 3) * PI / 2); prova('cespuglio', 5, { suono: 'stoffa', s: 0.8, stretto: 0.6 }); prova('felce', 8, LIBERO); prova('sediaPlastica', 3, LIBERO); prova('pallone', 1, LIBERO); prova('passeggino', 1, LIBERO); prova('cassonetto', 2, FERRO, () => ri(0, 3) * PI / 2); prova('ceppo', 1, { stretto: 0.5 }); for (let i = 0; i < 3; i++) aTerra('bici', ...qui(), giro()); sparge(CARTE, a.x0 + w / 2, a.z0 + d / 2, Math.min(w, d) * 0.6, 10);
      } else if (a.tipo === 'parcheggio') {
        for (let z = a.z0 + 3.5; z < a.z1 - 3; z += 8) for (let x = a.x0 + 1.05; x < a.x1 - 0.5; x += 2.9) riga(x, z - 2.5, x, z + 2.5); // le stesse file delle auto di arredi.js
        for (const l of lati) { for (let u = 2.4; u < lungo(a, l) - 2; u += 4.1) if (pr(0.55)) { const [x, z, r] = sul(a, l, u, -0.4); posa('guardrail', x, z, r, { ...FERRO, m: 0.02, stringi: 0.05 }); } cartello('cartelloSosta', a, l, 2.5); alBordo('parchimetro', a, l, lungo(a, l) / 2, { ...PALO, gira: PI }); } prova('carrelloSpesa', 4, FERRO); prova('cono', 5, LIBERO); prova('cassonetto', 1, FERRO, () => ri(0, 3) * PI / 2); prova('gomma', 0, LIBERO); for (let i = 0; i < 3; i++) aTerra('gomma', ...qui(), giro()); for (let i = 0; i < 2; i++) aTerra('carrelloSpesa', ...qui(), giro(), { fianco: true }); sparge([...CARTE, 'vetri', 'vetri'], a.x0 + w / 2, a.z0 + d / 2, Math.min(w, d) * 0.6, 12);
      } else { // deposito
        prova('muletto', 1, { ...FERRO, m: 0.5 }); prova('bancaleCarico', 7, { m: 0.3 }, () => ri(0, 3) * PI / 2); prova('sacchi', 3, PIETRA); prova('tuboCemento', 4, { ...PIETRA, m: 0.3 }, () => ri(0, 1) * PI / 2); prova('putrella', 3, { ...FERRO, alto: 0.34 }); prova('torreFaro', 1, { ...FERRO, m: 0.4 }); prova('compressore', 1, FERRO); prova('bidone', 6, FERRO); prova('cassonetto', 1, FERRO); for (let i = 0; i < 6; i++) pila(...qui(), ri(2, 5)); for (let i = 0; i < 4; i++) aTerra('bidone', ...qui(), giro(), { fianco: true }); sparge(['fogli', 'scatola', 'calcinacci'], a.x0 + w / 2, a.z0 + d / 2, w * 0.6, 12);
      }
    }
  }

  // ------------------------------------------------ viali: alberi sui marciapiedi, guardrail in mezzo; rifugi sotto il viadotto
  function viali() {
    for (const b of isolati) for (const l of [b.i === 1 ? 3 : -1, b.i === 2 ? 2 : -1, b.j === 2 ? 1 : -1, b.j === 3 ? 0 : -1]) if (l >= 0) for (let a = rf(4, 9); a < lungo(b, l) - 4; a += rf(9, 14)) { const [x, z] = sul(b, l, a, 2.25); if (!vuoto(x, z, 0, 0.35, 0.35, 0.1) || segna(x, z, 0, 0.68, 0.68)) continue; pianta(x, z, rf(4.6, 7.2)); }
    const cx = M.stradeX[2][0] + M.stradeX[2][1] / 2; let conta = 0; for (let z = 18; z < S - 14; z += 4.02) { if (M.stradeZ.some(([q, la]) => z > q - 3 && z < q + la + 3)) { conta = 0; continue; } if (conta <= 0) conta = pr(0.6) ? ri(2, 5) : -ri(1, 2); if (conta > 0) { if (pr(0.1)) aTerra('guardrail', cx + rf(-0.4, 0.4), z, PI / 2 + rf(-0.3, 0.3)); else posa('guardrail', cx, z, PI / 2, { ...FERRO, m: 0.05, stringi: 0.05 }); conta--; } }
    const v = M.viadotto; for (const t of v.tratti) for (let x = t.x0 + rf(8, 18); x < t.x1 - 8; x += rf(20, 34)) { // chi viveva sotto il ponte
      const z = (v.z0 + v.z1) / 2 + rf(-2.5, 2.5); if (Math.hypot(x - 205, z - 288) < 44) continue; for (let i = ri(1, 3); i--;) { const q = posa('materasso', x + i * 1.6 - 1.4, z + rf(-0.3, 0.3), rf(-0.2, 0.2), LIBERO); if (q) ogg('coperta', q.x, q.y + 0.17, q.z, q.r + PI / 2 + rf(-0.3, 0.3), { libero: true, s: 0.8 }); } posa(sc(['divano', 'poltrona', 'divanoBasso']), x + rf(-2, 2), z + 2.6, PI + rf(-0.3, 0.3)); posa('carrelloSpesa', x + 3.2, z + rf(-1, 1), giro(), FERRO); pila(x - 2.8, z + 1, ri(1, 3)); if (pr(0.35) && vuoto(x, z + 1.6, 0, 0.5, 0.5) && !segna(x, z + 1.6, 0, 0.4, 0.4)) { segna(x, z + 1.6, 0, 0.5, 0.5, true); fuoco(x, quota(x, z + 1.6), z + 1.6); } sparge(['bottiglia', 'barattolo', 'fogli', 'scatola', 'sacco', 'coperta'], x, z, 3.6, 9);
    }
  }

  // ------------------------------------------------ tetti
  const TRATTI = { S: [[1, 0.12, 0.78, 0, 0.22, 0, 0, 0.13, 0, 0.38, 0.22, 0.5, 0.78, 0.5, 1, 0.62, 1, 0.87, 0.78, 1, 0.22, 1, 0, 0.88]], O: [[0.25, 0, 0.75, 0, 1, 0.18, 1, 0.82, 0.75, 1, 0.25, 1, 0, 0.82, 0, 0.18, 0.25, 0]], A: [[0, 1, 0.5, 0, 1, 1], [0.2, 0.64, 0.8, 0.64]], I: [[0.5, 0, 0.5, 1]], U: [[0, 0, 0, 0.8, 0.25, 1, 0.75, 1, 1, 0.8, 1, 0]], T: [[0, 0, 1, 0], [0.5, 0, 0.5, 1]], V: [[0, 0, 0.5, 1, 1, 0]] }; // lettere fatte di pennellate: coppie da sinistra e dall'alto
  function tetti() {
    const parole = ['SOS', 'AIUTO', 'SOS', 'VIVI', 'SOS', 'AIUTO', 'SOS', 'AIUTO', 'VIVI'], ORTO = [0, PI / 2, PI, -PI / 2], LONTANI = { libero: false, f: -1 }, IMP = { ...LONTANI, suono: 'metallo' };
    for (const e of mescola(M.vis)) { // dove si arriva a piedi: impianti, panni stesi, posti di chi è rimasto; resta sempre un passaggio
      const y = e.n * H, base = e.n * N2, vie = M.passerelle.filter((p) => p[4] === e.n), roba = M.bottini.filter((q) => q.ed === e.id && q.f === e.n), casa = e.uso === 'appartamenti', grande = e.w * e.d > 480;
      const posto = (X, Z, r, hx, hz, g) => { const c = Math.cos(r), s = Math.sin(r), A = hz + g, D = hx + g, na = Math.ceil(A / 0.3), nd = Math.ceil(D / 0.3); for (let i = 0; i <= na; i++) for (let j = 0; j <= nd; j++) { const a = (i / na * 2 - 1) * A, b = (j / nd * 2 - 1) * D, x = X + b * c + a * s, z = Z - b * s + a * c, k = Math.floor(z) * S + Math.floor(x); if (edDi[k] !== e.id || !pav[base + k] || blocco[base + k] || stanzaDi[base + k] || vie.some((p) => x > p[0] - 2.6 && x < p[2] + 2.6 && z > p[1] - 2.6 && z < p[3] + 2.6)) return false; } return roba.every((q) => { const dx = q.x - X, dz = q.z - Z; return Math.abs(dx * c - dz * s) > hx + 0.8 || Math.abs(dx * s + dz * c) > hz + 0.8; }); };
      const mette = (t, X, Z, r, dx = 0, dz = 0, g = 0, o = {}) => { const c = Math.cos(r), s = Math.sin(r), x = X + dx * c + dz * s, z = Z - dx * s + dz * c, k = Math.floor(z) * S + Math.floor(x); return edDi[k] === e.id && pav[base + k] && !stanzaDi[base + k] ? ogg(t, x, y + (o.su || 0), z, r + g, { f: e.n, libero: true, ...o }) : null; };
      const cerca = (n, hx, hz, g, giri, fai) => { let m = 0; for (let i = n * 26; i-- && m < n;) { const r = sc(giri), X = rf(e.x0 + 1, e.x1 - 1), Z = rf(e.z0 + 1, e.z1 - 1); if (posto(X, Z, r, hx, hz, g)) { fai(X, Z, r); m++; } } return m; }, uno = (t, n, o = {}) => { const [, , w, p] = misura(t); cerca(n, w / 2, p / 2, 1.1, ORTO, (X, Z, r) => ogg(t, X, y, Z, r, o)); };
      if (e.uso === 'ospedale') cerca(1, 3, 3, 0.2, [0], (X, Z) => { const q = y + 0.004; arco(X, Z, 3, 0, 2 * PI, q, 0.24); for (const s of [-0.85, 0.85]) riga(X + s, Z - 1.35, X + s, Z + 1.35, q, 0.36); riga(X - 0.7, Z, X + 0.7, Z, q, 0.36); for (const a of [-2, 0, 2]) for (const b of [-2, 0, 2]) roba.push({ x: X + a, z: Z + b }); }); // piazzola per l'elicottero
      else if (parole.length) { const p = parole[0], L = p.length * 1.75 - 0.5; cerca(1, L / 2, 1.1, 0.15, ORTO, (X, Z, r) => { // richiesta d'aiuto dipinta per chi passava in volo
        const c = Math.cos(r), s = Math.sin(r), q = (a, b) => [X + a * c + b * s, Z - a * s + b * c]; [...p].forEach((l, i) => { for (const t of TRATTI[l]) for (let k = 0; k < t.length - 2; k += 2) riga(...q(i * 1.75 - L / 2 + t[k] * 1.25, (t[k + 1] - 0.5) * 2.1), ...q(i * 1.75 - L / 2 + t[k + 2] * 1.25, (t[k + 3] - 0.5) * 2.1), y + 0.004, 0.26); }); for (let a = -L / 2; a <= L / 2; a += 0.9) { const [x, z] = q(a, 0); roba.push({ x, z }); } parole.shift(); mette('secchio', X, Z, r, L / 2 + 0.7, 0.8, 0.4); mette('scopa', X, Z, r, L / 2 + 0.9, 0.2, 1.1, { ix: -PI / 2, su: 0.05 }); }); }
      if (pr(casa ? 0.4 : 0.9) && !cerca(grande ? 2 : 1, 2.95, 0.95, 1, ORTO, (X, Z, r) => { mette('unitaTetto', X, Z, r, -1.55, 0, 0, IMP); mette('condottoTetto', X, Z, r, -0.41, 0.06, 0, IMP); })) uno('unitaTetto', 1, FERRO);
      if (pr(0.42)) { const m = ri(1, grande ? 3 : 2); cerca(1, 1.6, 0.8 + 0.95 * (m - 1), 1, [0], (X, Z) => { for (let i = 0; i < m; i++) mette('pannelliSolari', X, Z, 0, 0, (i - (m - 1) / 2) * 1.9, 0, { ...LONTANI, suono: 'vetro' }); }); } // guardano a sud
      if (pr(casa || e.uso === 'albergo' ? 0.8 : 0.35)) uno('serbatoioAcqua', ri(1, 2), FERRO); uno('antenna', ri(1, 3), { ...FERRO, stretto: 0.25 }); uno('comignolo', ri(0, 2), PIETRA); uno('sfiati', ri(1, 2), FERRO); if (pr(0.4)) uno('lucernario', ri(1, 2), { suono: 'vetro' }); if (casa && pr(0.6)) uno('stendino', 1, { suono: 'stoffa', stretto: 0.85 });
      if (pr(0.45)) cerca(1, 1.5, 1.2, 1.2, ORTO, (X, Z, r) => { // riparo di teli con quello che serve per restare
        mette('riparo', X, Z, r, 0, 0, 0, { f: -1 }); const c = Math.cos(r), s = Math.sin(r), solido = (dx, dz, hx, hz, h, suono) => urto(X + dx * c + dz * s, Z - dx * s + dz * c, r, hx, hz, y, y + h, suono); for (const x of [-1.4, 1.4]) solido(x, 1.05, 0.05, 0.05, 2, 'legno'); solido(0, -1.08, 1.42, 0.05, 1.7, 'stoffa'); mette('branda', X, Z, r, -0.2, -0.5, PI / 2, { libero: false, suono: 'stoffa', alto: 0.34 }); mette('coperta', X, Z, r, -0.35, -0.5, 0, { su: 0.44, s: 0.8 });
        for (const [t, dx, dz, g] of [['sediaPlastica', 0.9, 0.85, 2.6], ['cassa', -1.15, 0.35, 0.1], ['tanica', 1.15, -0.4, 0.5], ['tanica', 1.18, -0.05, 1.4], ['scatola', -1.1, 0.95, 0.4], ['scatolette', 0.35, 0.3, 1], ['scatolette', 0.6, 0.15, 2], ['bottiglia', 0.1, 0.45, 0], ['fogli', -0.3, 1.1, 0.7], ['sacco', 1.9, 0.6, 0.8]]) mette(t, X, Z, r, dx, dz, g); if (pr(0.5)) mette('bidoneFuoco', X, Z, r, 0.2, 2.1, 0, { libero: false, suono: 'metallo' }); });
      if (pr(0.4)) { let a = 0, b = 0, q = 0; for (let z = e.z0; z < e.z1; z++) for (let x = e.x0; x < e.x1; x++) if (stanzaDi[base + z * S + x]) { a += x + 0.5; b += z + 0.5; q++; } if (q) for (let i = 0; i < 40; i++) { const X = rf(e.x0 + 2, e.x1 - 2), Z = rf(e.z0 + 2, e.z1 - 2), dx = a / q - X, dz = b / q - Z, d = Math.hypot(dx, dz), r = Math.atan2(dx, dz); if (d < 6 || d > 15 || !posto(X, Z, r, 2.1, 1, 0.9)) continue; const SAC = { ...LONTANI, suono: 'terra' }; mette('sacchiSabbia', X, Z, r, -0.7, 0.45, 0, SAC); mette('sacchiSabbia', X, Z, r, 1.45, -0.1, 0.95, SAC); for (const [t, u, v, g] of [['cassaMunizioni', -0.3, -0.4, 0.3], ['cassaMunizioni', 0.1, -0.55, 1.2], ['cassaMilitare2', -1.4, -0.5, 0.2], ['bottiglia', 0.5, -0.6, 0], ['scatolette', 0.4, -0.8, 1]]) mette(t, X, Z, r, u, v, g); break; } } // sacchi di sabbia puntati verso la porta delle scale
      for (let i = ri(8, 14) + (grande ? 5 : 0); i--;) { const l = ri(0, 3), [x, z] = sul(e, l, rf(0.7, lungo(e, l) - 0.7), -(pr(0.65) ? rf(0.55, 1) : rf(1, 7))), k = Math.floor(z) * S + Math.floor(x); if (!blocco[base + k]) mette(sc(['mattoni', 'calcinacci', 'calcinacci', 'cementoC', 'cementoC', 'fogli', 'fogli', 'bottiglia', 'scatola', 'sacco', 'barattolo', 'vetri', 'secchio', 'gomma']), x, z, giro(), 0, 0, 0, { s: rf(0.8, 1.05) }); } // quello che il vento spinge contro il parapetto
      for (let i = ri(8, 18); i--;) { const l = ri(0, 3), [x, z] = sul(e, l, rf(0.4, lungo(e, l) - 0.4), -rf(0.28, 0.5)), k = Math.floor(z) * S + Math.floor(x); if (pav[base + k] && !stanzaDi[base + k]) M.erba.push([x, y, z, giro(), rf(0.7, 1.5), ri(0, 2)]); }
    }
    for (const e of chiusi) if (e.n < 12) { const y = e.n * H, L = { libero: true }; for (let i = ri(1, 4); i--;) { const l = ri(0, 3), a = rf(1, lungo(e, l) - 1), [x, z, r] = sul(e, l, a, -rf(0.75, 1)); if (cima(e, l, a, 0.6, -0.9)) ogg(sc(['antenna', 'antenna', 'comignolo', 'comignolo', 'sfiati']), x, y, z, r + ri(0, 1) * PI, L); } // sugli altri tetti soprattutto il bordo, che si vede dalla strada
      if (pr(0.5) && e.x1 - e.x0 > 11 && e.z1 - e.z0 > 11) { const l = ri(0, 3), a = rf(4.5, lungo(e, l) - 4.5), [x, z, r] = sul(e, l, a, -2.3), [x1, z1] = sul(e, l, a + (l % 3 ? -1.2 : 1.2), -2.3), t = sc(['unitaTetto', 'unitaTetto', 'serbatoioAcqua', 'pannelliSolari']); if (!cima(e, l, a, 2, -2.3)) continue; ogg(t, x, y, z, t === 'pannelliSolari' ? 0 : r, L); if (t === 'unitaTetto') { const c = Math.cos(r), s = Math.sin(r); ogg('condottoTetto', x + 1.14 * c, y, z - 1.14 * s, r, L); } else if (t === 'serbatoioAcqua') ogg(t, x1, y, z1, r + 0.4, L); } }
    let n = 0; for (const e of mescola(chiusi)) { if (n >= 9) break; if (e.n < 3 || e.n > 8) continue; const l = [0, 1, 2, 3].filter((k) => inStrada(e, k) && lungo(e, k) > 11)[0]; if (l === undefined) continue; const a = rf(4.5, lungo(e, l) - 4.5), [x, z, r] = sul(e, l, a, -1.5); if (!cima(e, l, a, 3.2, -1.5)) continue; ogg('cartellone', x, e.n * H, z, r + rf(-0.04, 0.04), { libero: true }); n++; } // cartelloni pubblicitari
  }

  // ------------------------------------------------ facciate
  const muro = (e, u, d = 0.15) => { const p = pun(e, u, e.P), q = pun(e, u, e.P + 1), nx = q[0] - p[0], nz = q[1] - p[1]; return [p[0] + nx * d, p[1] + nz * d, Math.atan2(nx, nz)]; };
  const libero = (e, u, f) => { const l = lato(e, KL[principale(e)]), t = l.metri(...pun(e, u + 0.5, e.P)); return M.muroLibero(e, l.k, t - 0.5, t + 0.5, f); }; // un metro di muro senza niente
  function negozi() { // tende parasole, croci, e la merce rimasta fuori
    for (const s of M.scritte) {
      if (!s.insegna || s.y > 4) continue; const e = M.edifici[s.e]; if (pr(0.5)) for (const k of s.w > 4 ? [-1.25, 1.25] : [0]) { const [x, z, r] = muro(e, s.u + k); ogg((s.e + Math.round(s.u)) & 1 ? 'tendone2' : 'tendone', x, 2.02, z, r, { libero: true, s: 0.86 }); } // le due tende di un negozio hanno lo stesso colore
      if (s.testo === 'FARMACIA') { const [x, z, r] = muro(e, s.u + s.w / 2 + 0.35); ogg('croceFarmacia', x, 3.5, z, r, { libero: true }); }
      for (const [t, du, d, g, come] of MERCE[s.testo] || []) if (pr(0.75)) { const [x, z, r] = muro(e, s.u + du, d); if (come === 'giu') aTerra(t, x, z, r + g); else posa(t, x, z, r + g, { m: 0.02, libero: MIS[t][1] < 0.7 || come === 'su' }); } if (pr(0.45)) { const [x, z] = muro(e, s.u + rf(-1.5, 1.5), 0.85); posa('vetri', x, z, giro(), LIBERO); }
    }
  }
  function pareti() {
    for (const e of M.vis) { // citofono accanto al portone, telecamere, condizionatori tra le finestre
      const l = principale(e), [nx, nz] = LATI[l], [ix, iz] = e.ingresso; if (e.uso === 'appartamenti' || e.uso === 'uffici') for (const s of [1.35, -1.35, 1.8, -1.8]) { const x = ix - nx * 1.35 + (nz ? s : 0), z = iz - nz * 1.35 + (nx ? s : 0), w = nx ? mx[Math.floor(z) * S + Math.round(x - nx * 0.15)] : mz[Math.round(z - nz * 0.15) * S + Math.floor(x)]; if (w !== B.MURO) continue; ogg('citofono', x, 1.35, z, Math.atan2(nx, nz), { libero: true }); break; }
      if (e.uso !== 'appartamenti') for (const u of [1.2, e.L - 1.2]) if (pr(0.6)) { const [x, z, r] = muro(e, u); ogg('telecamera', x, 3.02, z, r + rf(-0.5, 0.5), { libero: true }); }
      for (let f = 1; f < e.n; f++) for (let u = 1; u < e.L - 1; u += 0.5) if (libero(e, u, f) && pr(0.06)) { const [x, z, r] = muro(e, u + 0.5, 0.35); ogg('condizionatore', x, f * H + rf(1.4, 2), z, r, { libero: true }); }
    }
    for (const e of chiusi) {
      if (e.n > 11) continue;
      for (let l = 0; l < 4; l++) {
        const L = lungo(e, l), aperto = (a) => { const k = cella(e, l, a, 0.6); return !pieno[k] && !edDi[k]; };
        for (let f = 1; f < e.n; f++) for (let a = 0.5; a <= L - 0.5; a += 0.5) { if (!nudo(e, l, a, 0.5, f) || !pr(0.03) || !aperto(a)) continue; if (pr(0.25)) { const [x, z, r] = sul(e, l, a, 0.15); ogg('parabola', x, f * H + 1.6, z, r + rf(-0.2, 0.2), { libero: true }); } else { const [x, z, r] = sul(e, l, a, 0.35); ogg('condizionatore', x, f * H + rf(1.4, 1.9), z, r, { libero: true }); } }
      }
    }
    // edera dal marciapiede in su, dove il piano terra è muro nudo. Sui palazzi chiusi copre anche qualche finestra; mai balconi, portoni e squarci
    for (const e of M.edifici) for (let l = 0; e && e.n < 12 && l < 4; l++) {
      if (!pr(e.aperto ? 0.3 : 0.42)) continue; const L = lungo(e, l), ok = (a) => { const k = cella(e, l, a, 0.6); return nudo(e, l, a, 1, 0) && !pieno[k] && !edDi[k]; }, posti = []; for (let a = 1; a <= L - 1; a += 0.5) if (ok(a)) posti.push(a);
      if (!posti.length) continue; const a0 = sc(posti), d = pr(0.5) ? 2 : -2; for (let i = 0, n = ri(1, 3), h = ri(2, 4); i < n && h > 0 && ok(a0 + i * d); i++, h -= ri(0, 2)) for (let k = 0; k < h; k++) { const f0 = Math.floor((k * 2.7 + 0.3) / H), f1 = Math.floor((k * 2.7 + 2.5) / H); if (f1 >= e.n || facciata(e, l, a0 + i * d, 1, f0, f1) & (e.aperto ? 30 : 28)) break; const [x, z, r] = sul(e, l, a0 + i * d + rf(-0.12, 0.12), 0.15); ogg('rampicante', x, k * 2.7 - 0.05, z, r, { libero: true, s: rf(0.96, 1.12) }); }
    }
  }

  // ------------------------------------------------ prima di tutto il posto da non occupare: porte, alberi, tende, bottino
  const apre = (w) => w === B.VUOTO || w === B.PORTA || w === B.ARCO || w === B.ROTTO || w === B.ANTA, visitabile = (k) => edDi[k] && M.edifici[edDi[k]]?.aperto;
  function riserva() {
    for (let z = 1; z < S; z++) for (let x = 1; x < S; x++) { const k = z * S + x; for (const [w, q, dx, dz] of [[mx[k], k - 1, 1, 0], [mz[k], k - S, 0, 1]]) { const da = visitabile(k), di = visitabile(q); if (!da === !di || !apre(w) || (da ? edDi[q] : edDi[k])) continue; const s = da ? -1 : 1; segna(x + (dx ? s * 1.3 : 0.5), z + (dz ? s * 1.3 : 0.5), 0, dx ? 1.3 : 0.85, dz ? 1.3 : 0.85, true); } }
    for (const a of M.alberi) { segna(a.x, a.z, 0, 0.5, 0.5, true); aiuola(a); } for (const [x, z, r] of M.tende) { const p = posto(x, z, r); segna(x, z, r, 2.8, 0.3, true); for (const l of [-2.65, 2.65]) segna(...p(l, 1.35), r, 0.25, 1.5, true); } for (const q of M.bottini) if (!q.ed && q.f === 0) segna(q.x, q.z, 0, 0.6, 0.6, true); { const m = M.monumento; segna(m.x, m.z, 0, m.r, m.r, true); segna(M.partenza[0], M.partenza[1], 0, 3, 3, true); }
  }
  return {
    luoghi() { riserva(); piazza(); parco(); scuola(); campo(); ospedali(); lotti(); viali(); cantieri(); antincendio(); linee(); incroci(); marciapiedi(); carreggiata(); tetti(); rifiniture(); },
    facciate() { negozi(); pareti(); },
  };
}
