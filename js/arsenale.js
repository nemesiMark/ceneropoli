// Dati di armi, ordigni, difese ed equipaggiamento: qui si regola l'equilibrio del gioco. Danni per colpo, tempi in secondi, angoli in gradi.
export const MUNIZIONI = {
  corte: { nome: 'Colpi da pistola', dose: 90, prezzo: 45, max: 450, inizio: 120 },
  cartucce: { nome: 'Cartucce', dose: 24, prezzo: 60, max: 108 },
  lunghe: { nome: 'Colpi da fucile', dose: 130, prezzo: 100, max: 540 },
  precisione: { nome: 'Colpi di precisione', dose: 22, prezzo: 80, max: 90 },
  nastro: { nome: 'Nastri', dose: 180, prezzo: 170, max: 720 },
  benzina: { nome: 'Benzina', dose: 150, prezzo: 110, max: 450 },
  bombe: { nome: 'Granate da 40', dose: 9, prezzo: 170, max: 45 },
  celle: { nome: 'Celle', dose: 15, prezzo: 150, max: 75 },
};
// posto: tasto; rosa: apertura del tiro a braccio / in mira; rinculo: [su, di lato, indietro]; pos: posizione a riposo (destra, alto, avanti); mirino: distanza dell'occhio e campo visivo in mira; ingrandimenti: passi dell'ottica; portata: metri a cui arriva il colpo (gli altri fucili 160)
export const ARMI = {
  piede: { nome: 'Piede di porco', tipo: 'mischia', posto: 0, prezzo: 0, danno: 58, ritmo: 0.62, portata: 1.75, bersagli: 1, taglio: 0.05, spinta: 3.2, note: 'Pesante e affidabile. Non finisce mai i colpi.' },
  machete: { nome: 'Machete', tipo: 'mischia', posto: 0, prezzo: 350, danno: 105, ritmo: 0.54, portata: 1.9, bersagli: 2, taglio: 0.45, spinta: 2.2, note: 'Taglia braccia e gambe. Colpisce due bersagli.' },
  katana: { nome: 'Katana', tipo: 'mischia', posto: 0, prezzo: 1700, danno: 215, ritmo: 0.46, portata: 2.25, bersagli: 4, taglio: 0.85, spinta: 1.6, note: 'Lama da collezione, ancora affilata. Colpisce quattro bersagli.' },
  pistola: { nome: 'Pistola di servizio', tipo: 'sparo', posto: 1, prezzo: 0, mun: 'corte', danno: 45, ritmo: 0.13, colpi: 15, ricarica: 1.45, rosa: [1.5, 0.25], rinculo: [1.5, 0.5, 0.030], perfora: 1, spinta: 1.6, pos: [0.115, -0.135, 0.36], mirino: [0.30, 56], suono: 'pistola', migliora: 180, note: 'Semiautomatica, precisa alla testa.' },
  pompa: { nome: 'Fucile a pompa', tipo: 'sparo', posto: 2, prezzo: 550, mun: 'cartucce', danno: 27, pallini: 9, ritmo: 0.82, colpi: 6, ricarica: 0.52, aUno: true, rosa: [3.6, 2.6], rinculo: [5.2, 1.2, 0.075], perfora: 1, spinta: 3.4, pos: [0.125, -0.155, 0.30], mirino: [0.31, 60], suono: 'pompa', leva: 'pompa', note: 'Devastante da vicino. Si ricarica una cartuccia alla volta.' },
  mitraglietta: { nome: 'Mitraglietta', tipo: 'sparo', posto: 3, prezzo: 850, mun: 'corte', danno: 29, auto: true, ritmo: 0.074, colpi: 32, ricarica: 1.9, rosa: [2.5, 0.9], rinculo: [0.75, 0.55, 0.016], perfora: 1, spinta: 0.9, pos: [0.12, -0.14, 0.30], mirino: [0.24, 58], suono: 'mitraglietta', note: 'Ritmo altissimo. Usa i colpi della pistola.' },
  assalto: { nome: "Fucile d'assalto", tipo: 'sparo', posto: 4, prezzo: 1900, mun: 'lunghe', danno: 47, auto: true, ritmo: 0.098, colpi: 30, ricarica: 2.15, rosa: [2.0, 0.4], rinculo: [1.05, 0.6, 0.022], perfora: 2, spinta: 1.6, pos: [0.12, -0.145, 0.27], mirino: [0.20, 52], suono: 'assalto', note: 'Il più equilibrato. Passa da parte a parte due corpi.' },
  precisione: { nome: 'Fucile di precisione', tipo: 'sparo', posto: 5, prezzo: 550, mun: 'precisione', danno: 290, ritmo: 1.3, colpi: 5, ricarica: 2.7, portata: 420, rosa: [4.5, 0.02], rinculo: [6.5, 1.0, 0.085], perfora: 5, spinta: 4.5, testa: 3.4, pos: [0.13, -0.15, 0.17], mirino: [0.12, 17], ottica: true, ingrandimenti: [4, 8, 14], suono: 'precisione', leva: 'otturatore', note: 'L’ottica ingrandisce 4, 8 o 14 volte: si cambia con la rotella. Attraversa cinque corpi in fila.' },
  pesante: { nome: 'Mitragliatrice pesante', tipo: 'sparo', posto: 6, prezzo: 4200, mun: 'nastro', danno: 56, auto: true, ritmo: 0.082, colpi: 100, ricarica: 4.3, rosa: [3.2, 1.1], rinculo: [0.85, 0.9, 0.020], perfora: 3, spinta: 2.3, peso: 0.78, pos: [0.145, -0.165, 0.33], mirino: [0.24, 58], suono: 'pesante', note: 'Cento colpi di fila. Rallenta chi la porta.' },
  fiamme: { nome: 'Lanciafiamme', tipo: 'fiamme', posto: 7, prezzo: 2900, mun: 'benzina', danno: 150, auto: true, ritmo: 0.05, colpi: 100, consumo: 0.62, ricarica: 3.1, portata: 10, rosa: [5, 4], rinculo: [0.05, 0.12, 0.004], peso: 0.86, pos: [0.14, -0.165, 0.33], mirino: [0.30, 66], suono: 'fiamme', note: 'Brucia interi gruppi. Il fuoco continua anche dopo.' },
  granate: { nome: 'Lanciagranate', tipo: 'lancio', posto: 8, prezzo: 3700, mun: 'bombe', danno: 420, raggio: 5.4, ritmo: 0.48, colpi: 6, ricarica: 3.4, rosa: [1.6, 0.6], rinculo: [4.2, 0.8, 0.065], velocita: 31, peso: 0.9, pos: [0.135, -0.17, 0.33], mirino: [0.24, 60], suono: 'granate', note: 'Tamburo da sei. Attento a non sparare troppo vicino.' },
  folgore: { nome: 'Folgoratore', tipo: 'scossa', posto: 9, prezzo: 5400, mun: 'celle', danno: 360, ritmo: 0.72, colpi: 10, ricarica: 2.9, portata: 26, salti: 6, rosa: [0.6, 0.3], rinculo: [2.6, 0.8, 0.045], peso: 0.9, pos: [0.145, -0.185, 0.36], mirino: [0.30, 62], suono: 'folgore', note: 'Costruito con una bobina e una batteria da camion. La scarica salta da un corpo all’altro.' },
};
export const POSTI = ['piede', 'pistola', 'pompa', 'mitraglietta', 'assalto', 'precisione', 'pesante', 'fiamme', 'granate', 'folgore'];
// miglioramenti dal banco: ogni livello aumenta il danno, il caricatore e la velocità di ricarica
export const LIVELLO_MAX = 4;
export function costoLivello(id, liv) { const a = ARMI[id], b = a.migliora || Math.max(160, a.prezzo || 160); return Math.round(b * [0, 0.55, 0.95, 1.5][liv] / 10) * 10; }
export function dati(id, liv = 1) { const a = ARMI[id], k = liv - 1; return { ...a, id, liv, danno: a.danno * (1 + k * 0.3), colpi: a.colpi ? Math.round(a.colpi * (1 + k * (a.colpi < 12 ? 0.34 : 0.2))) : 0, ricarica: (a.ricarica || 0) * (1 - k * 0.09), ritmo: a.ritmo * (a.tipo === 'mischia' || a.colpi < 12 ? 1 - k * 0.06 : 1), rinculo: a.rinculo ? a.rinculo.map((x) => x * (1 - k * 0.1)) : null, perfora: (a.perfora || 1) + (k >= 3 ? 1 : 0), raggio: a.raggio ? a.raggio * (1 + k * 0.08) : 0 }; }
// oggetti usabili: lanciati (g), posati a terra (posa) o difese; max = quanti se ne portano
export const ORDIGNI = {
  granata: { nome: 'Granata', prezzo: 55, max: 6, danno: 380, raggio: 6.2, miccia: 2.4, lancio: 15.5, icona: 'granata', note: 'Esplode dopo due secondi e mezzo.' },
  molotov: { nome: 'Molotov', prezzo: 45, max: 6, danno: 75, raggio: 3.4, durata: 9, lancio: 14, icona: 'molotov', note: 'Lascia a terra un fuoco che dura nove secondi.' },
  mina: { nome: 'Mina', prezzo: 65, max: 8, danno: 520, raggio: 5, posa: true, icona: 'mina', note: 'Si arma dopo un secondo. Scoppia quando uno zombie la calpesta.' },
  carica: { nome: 'Carica a distanza', prezzo: 95, max: 6, danno: 900, raggio: 7.5, lancio: 8, icona: 'carica', note: 'Si attacca dove la lanci. La fai esplodere tu con X.' },
  esca: { nome: 'Radio esca', prezzo: 85, max: 4, durata: 11, raggio: 45, lancio: 11, icona: 'esca', note: 'La musica attira tutti gli zombie vicini, poi la radio salta in aria.', danno: 260, raggioB: 4.5 },
  barricata: { nome: 'Barricata', prezzo: 60, max: 6, vita: 520, difesa: true, icona: 'barricata', note: 'Chiude una porta o un corridoio finché resiste.' },
  filo: { nome: 'Filo spinato', prezzo: 55, max: 6, vita: 260, difesa: true, icona: 'filo', note: 'Rallenta e ferisce chi lo attraversa.' },
  torretta: { nome: 'Torretta automatica', prezzo: 950, max: 2, vita: 700, difesa: true, icona: 'torretta', note: 'Spara da sola a chi si avvicina. Va rifornita di colpi: premi E.', danno: 30, ritmo: 0.11, colpi: 300, portata: 26 },
};
export const ORDINE = ['granata', 'molotov', 'mina', 'carica', 'esca', 'barricata', 'filo', 'torretta'];
export const PIAZZATE_MAX = { barricata: 16, filo: 14, torretta: 4, mina: 24, carica: 12 };
// equipaggiamento: si compra una volta sola, tranne corazza e kit
export const EQUIP = {
  kit: { nome: 'Kit medico', prezzo: 110, max: 3, icona: 'siringa', note: 'Ridà 70 punti di vita. Si usa con H.' },
  giubbotto: { nome: 'Giubbotto antiproiettile', prezzo: 240, corazza: 60, note: 'Assorbe due terzi dei danni finché regge. Fino a 60 punti.' },
  piastre: { nome: 'Piastre in ceramica', prezzo: 620, corazza: 140, note: 'Corazza pesante. Fino a 140 punti.' },
  casco: { nome: 'Casco', prezzo: 480, unico: true, note: 'Un quinto di danni in meno dai morsi.' },
  scarponi: { nome: 'Scarponi rinforzati', prezzo: 420, unico: true, note: 'Corri più veloce e le cadute fanno metà danno.' },
  zaino: { nome: 'Zaino militare', prezzo: 560, unico: true, note: 'Porti metà munizioni in più e tre ordigni in più per tipo.' },
  visore: { nome: 'Visore notturno', prezzo: 700, unico: true, note: 'Si accende con N. Vedi nelle stanze buie.' },
  riflessi: { nome: 'Adrenalina', prezzo: 900, unico: true, note: 'Ricarichi un quarto più in fretta e recuperi il fiato prima.' },
};
export const nZombie = (n) => Math.round(8 + 5 * n + 0.6 * n * n), premioOndata = (n) => 120 + 50 * n;
// composizione di un'ondata: quote per tipo, che crescono col numero dell'ondata
export function composizione(n) { const q = { vagante: 1, strisciante: n > 1 ? 0.12 : 0, corridore: n < 3 ? 0 : Math.min(0.55, 0.12 + (n - 3) * 0.035), gonfio: n < 5 ? 0 : Math.min(0.14, 0.05 + (n - 5) * 0.01), corazzato: n < 6 ? 0 : Math.min(0.3, 0.06 + (n - 6) * 0.018), sputatore: n < 8 ? 0 : Math.min(0.16, 0.05 + (n - 8) * 0.012) }; return q; }
export const colossi = (n) => (n % 5 ? 0 : Math.max(1, Math.floor(n / 10) + (n >= 10 ? 1 : 0)));
