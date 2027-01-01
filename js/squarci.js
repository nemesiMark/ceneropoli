// Squarci: gli schemi dei danni di artiglieria. Li leggono il gioco (mappa, urti, luce, palazzi) e Blender (strumenti/squarci.py), quindi l'elenco resta in JSON stretto.
// muro: una riga per piano, dal più alto; «#» muro, «.» aperto, «r» aperto sopra un resto alto 95 cm. solai: un solaio per riga di «muro» tranne la più bassa (con tetto: true anche quello del tetto),
// dal più alto; ogni riga è un metro di profondità dalla facciata verso l'interno; «x» crollato, «-» rimasto. uso: chiusi, visitabili, terra (piano terra dei chiusi).
// tramezzi, stanze, porte: per ogni piano, dal più basso, i metri dove sta una parete interna, il tipo di ogni stanza e il centro della porta nella parete di fondo (li sceglie squarci.py; palazzi.mjs controlla che siano uguali).
// mucchio e lastra: quote delle macerie a ogni metro (dalla riga un metro fuori alla riga di fondo) e ingombro del solaio che pende.
// piega: lo schema gira attorno allo spigolo dopo tanti metri; qui i solai hanno la facciata principale davanti e lo spigolo a destra.
export const SQUARCI = [
  { "nome": "largo", "uso": ["chiusi", "visitabili"], "muro": ["##...r###", "#r.....##", "##....r##"],
    "solai": [["--xxxx---", "---xx----", "---------", "---------"], ["--xxxxx--", "---xxx---", "----x----", "---------"]], "tramezzi": [[6], [4], [4]],
    "stanze": [["cucina", "camera"], ["salotto", "bagno"], ["cucina", "camera"]], "porte": [[1.97, 7.07], [1.95, 6.32], [1.91, 6.59]] },
  { "nome": "medio", "uso": ["chiusi", "visitabili"], "muro": ["#r...##", "##...r#"],
    "solai": [["--xxx--", "---x---", "-------", "-------"]], "tramezzi": [[4], [4]],
    "stanze": [["salotto", "camera"], ["bagno", "salotto"]], "porte": [[2.57, 5.81], [1.5, 5.12]] },
  { "nome": "basso", "uso": ["chiusi", "visitabili"], "muro": ["#r..#", "#..r#"],
    "solai": [["-xxx-", "--x--", "-----", "-----"]], "tramezzi": [[], []],
    "stanze": [["cucina"], ["camera"]], "porte": [[2.81], [2.5]] },
  { "nome": "colpo", "uso": ["chiusi", "visitabili"], "muro": ["#r.r#"], "solai": [], "tramezzi": [[]],
    "stanze": [["salotto"]], "porte": [[2.29]] },
  { "nome": "striscia", "uso": ["chiusi"], "muro": ["###....r####", "##......r###", "#r.......r##", "##.....r####"],
    "solai": [["---xxxx-----", "----xx------", "------------", "------------", "------------"], ["--xxxxxx----", "---xxxxx----", "----xx------", "------------", "------------"], ["--xxxxxxx---", "---xxxx-----", "----xx------", "------------", "------------"]], "tramezzi": [[5, 7], [3, 9], [4, 7], [3, 9]],
    "stanze": [["salotto", "cucina", "camera"], ["salotto", "bagno", "camera"], ["salotto", "cucina", "camera"], ["bagno", "camera", "salotto"]], "porte": [[3.17, 6.15, 9.24], [1.08, 5.24, 10.63], [2.47, 5.58, 8.91], [1.72, 6.58, 10.66]] },
  { "nome": "alto", "uso": ["chiusi"], "tetto": true, "muro": ["#......#", "##....r#", "###.r###"],
    "solai": [["-xxxxxx-", "-xxxxxx-", "--xxxx--", "---xx---", "--------"], ["--xxxxx-", "--xxx---", "---x----", "--------", "--------"], ["---xx---", "---x----", "--------", "--------", "--------"]], "tramezzi": [[4], [3], [4]],
    "stanze": [["camera", "salotto"], ["camera", "salotto"], ["cucina", "camera"]], "porte": [[1.42, 5.96], [1.69, 5.57], [1.86, 6.14]] },
  { "nome": "cima", "uso": ["chiusi"], "tetto": true, "muro": ["#r........r#", "###r...r####"],
    "solai": [["-xxxxxxxxxx-", "-xxxxxxxxx--", "--xxxxxxx---", "---xxx------", "------------"], ["---xxxx-----", "---xxx------", "----x-------", "------------", "------------"]], "tramezzi": [[5, 7], [5, 8]],
    "stanze": [["cucina", "salotto", "camera"], ["salotto", "camera", "bagno"]], "porte": [[2.09, 5.82, 9.98], [1.68, 6.91, 10.5]] },
  { "nome": "spigolo", "uso": ["chiusi"], "tetto": true, "piega": 7, "muro": ["#r.........r#", "###r.....r###", "#####r.r#####"],
    "solai": [["--xxxxx", "--xxxxx", "---xxxx", "----xxx", "-----xx", "-------"], ["----xxx", "----xxx", "-----xx", "------x", "-------", "-------"], ["-----xx", "------x", "-------", "-------", "-------", "-------"]], "tramezzi": [[2], [4], [4]],
    "stanze": [["salotto", "camera"], ["camera", "salotto"], ["cucina", "salotto"]], "porte": [[0.96, 4.64], [1.51, 5.88], [2.66, 5.05]] },
  { "nome": "terra", "uso": ["terra"], "muro": ["##..r####", "#r.....##"],
    "solai": [["--xxx----", "---x-----", "---------", "---------"]], "tramezzi": [[4], [6]],
    "stanze": [["salotto", "camera"], ["bagno", "camera"]], "porte": [[1.32, 7.45], [3.53, 7.91]],
    "mucchio": [[0.0, 0.0, 0.03, 0.02, 0.0, 0.01, 0.01, 0.01, 0.0, 0.0], [0.0, 0.64, 0.72, 0.73, 0.71, 0.73, 0.75, 0.71, 0.0, 0.0], [0.0, 0.78, 0.97, 0.98, 0.99, 1.0, 1.0, 1.0, 0.0, 0.0], [0.0, 0.26, 0.57, 0.94, 0.96, 0.95, 0.97, 0.98, 0.0, 0.0], [0.0, 0.0, 0.05, 0.12, 0.16, 0.18, 0.29, 0.33, 0.0, 0.0], [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]], "lastra": [2.18, 4.82, 0.66, 2.15, 1.21, 3.2] }
];
// Cumuli di macerie ai piedi dei palazzi. quote: altezze a ogni metro, una riga per ogni metro in fuori; la prima riga è a «dietro» metri dentro la facciata, o dietro il centro per il cumulo che sta da solo.
// Le leggono il gioco (js/danni.js: ci si cammina sopra) e Blender (strumenti/cumuli.py: la forma che si vede). dietro: 0 = appoggiato alla facciata. misto: quante volte la quantità normale di ogni tipo di pezzo.
export const CUMULI = [
  { "nome": "cumuloA", "largo": 9, "dietro": 0, "quote": [[0, 0.45, 0.95, 1.4, 1.6, 1.45, 1.2, 0.75, 0.3, 0], [0, 0.35, 0.8, 1.2, 1.4, 1.3, 1, 0.6, 0.2, 0], [0, 0.2, 0.5, 0.8, 1, 0.95, 0.65, 0.35, 0.1, 0], [0, 0.05, 0.25, 0.45, 0.55, 0.5, 0.35, 0.15, 0, 0], [0, 0, 0.05, 0.15, 0.2, 0.2, 0.1, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]] },
  { "nome": "cumuloB", "largo": 7, "dietro": 0, "quote": [[0, 0.3, 0.75, 1.1, 1.05, 0.65, 0.25, 0], [0, 0.25, 0.65, 0.95, 0.85, 0.5, 0.2, 0], [0, 0.1, 0.35, 0.55, 0.45, 0.25, 0.05, 0], [0, 0, 0.1, 0.2, 0.15, 0.05, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0]] },
  { "nome": "cumuloC", "largo": 8, "dietro": 3, "quote": [[0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0.1, 0.25, 0.3, 0.2, 0.05, 0, 0], [0, 0.1, 0.45, 0.8, 0.85, 0.65, 0.35, 0.05, 0], [0, 0.25, 0.75, 1.15, 1.25, 1.05, 0.6, 0.2, 0], [0, 0.2, 0.7, 1.05, 1.15, 1, 0.6, 0.2, 0], [0, 0.1, 0.4, 0.7, 0.8, 0.65, 0.35, 0.1, 0], [0, 0, 0.1, 0.25, 0.3, 0.25, 0.1, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0]] },
  { "nome": "cumuloD", "largo": 9, "dietro": 0, "misto": { "solaio": 0.5, "muro": 1.5, "mattone": 1.5, "asse": 1.4 }, "quote": [[0, 0.6, 1.1, 1.2, 0.85, 0.65, 0.95, 1.05, 0.5, 0], [0, 0.5, 1, 1.15, 0.9, 0.7, 0.9, 0.9, 0.35, 0], [0, 0.3, 0.7, 0.85, 0.8, 0.6, 0.6, 0.5, 0.15, 0], [0, 0.1, 0.4, 0.6, 0.55, 0.4, 0.3, 0.2, 0, 0], [0, 0, 0.1, 0.25, 0.25, 0.15, 0.05, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]] },
  { "nome": "cumuloE", "largo": 7, "dietro": 0, "misto": { "solaio": 1.4, "trave": 1.5, "muro": 0.6 }, "quote": [[0, 0.15, 0.4, 0.65, 0.95, 0.9, 0.45, 0], [0, 0.1, 0.35, 0.6, 0.9, 0.85, 0.35, 0], [0, 0.05, 0.2, 0.45, 0.6, 0.5, 0.2, 0], [0, 0, 0.05, 0.2, 0.3, 0.2, 0.05, 0], [0, 0, 0, 0, 0, 0, 0, 0]] }
];
