# Ceneropoli

Sparatutto in prima persona da giocare nel browser: ondate di zombie in una città in rovina, con palazzi in cui si entra e si sale fino al tetto. Una persona, solo computer (mouse e tastiera). Stile realistico e cupo. Three.js 0.188 senza compilazione.

## Dove sta
- Online: https://nemesimark.github.io/ceneropoli/ (GitHub Pages, ramo `main`, cartella principale). Si ripubblica a ogni push su `main`.
- Repository pubblico `nemesiMark/ceneropoli`. Il `LEGGIMI.md` è scritto per chi arriva da fuori: gioco, comandi, tabelle, crediti, versioni. GitHub non lo mostra da solo: si apre dall'elenco dei file.

## Come si prova
- A mano: un server statico nella cartella (`python3 -m http.server 8000`). Con il doppio clic su `index.html` i moduli non partono.
- Prove automatiche, da `strumenti/` (la prima volta `npm install`: `node_modules` è fuori da git):
  - `node prova-gioco.mjs copioni/<nome>.mjs [cartella uscita]`: Chrome senza finestra. Accende e spegne da sola server e browser. `QUAL=bassa|media|alta` sceglie la qualità. `FIREFOX=<programma>` usa Firefox.
  - `node prova-safari.mjs copioni/<nome>.mjs`: lo stesso nel motore di Safari, senza `pag.mouse` e `pag.keyboard`.
  - `prova-mappa`, `prova-fisica`, `prova-suoni`, `prova-moto`: senza browser. `prova-orda`, `prova-corpi`, `prova-armi`, `prova-effetti`: in Chrome.
- La prima riga di ogni copione dice che cosa controlla. Senza finestra il blocco del puntatore va imitato: vedi `copioni/vero.mjs`.
- Nell'indirizzo: `?prova=gioco` comanda i fotogrammi da `window.__C` (`js/prove.js`), `?prova=vero` è il gioco normale più `__C`, `q=bassa|media|alta` forza la qualità.

## Struttura
- `js/main.js` avvio, `js/gioco.js` stati (menu, gioco, pausa, negozio, fine) e ciclo.
- Città: `mappa` (dati: 480 × 480 celle da 1 m, 13 livelli da 3,3 m, seme fisso), `geometria`, `citta`, `arredi`, `decoro`, `oggetti`, `misure` (ingombri).
- Grafica: `motore` (livelli di qualità, risoluzione dinamica), `strati`, `materiali`, `luce`, `ombre`, `ambiente` (momenti del giorno), `post`, `effetti`, `carica`.
- Azione: `fisica`, `navigazione`, `giocatore`, `comandi`, `mano`, `arsenale` (dati e prezzi), `combattimento`, `zombie`, `corpi`, `ondate`.
- Interfaccia: `hud`, `cartina`, `negozio`, `menu`, `salva` (localStorage, chiave `ceneropoli.v1`). Suono: `sintesi` calcola tutti i suoni, `audio` li mette nello spazio.
- `assets/` file pronti per il gioco. `vendor/three/` copia di Three.js. `strumenti/` script di preparazione e di prova: il gioco online non li usa.

## Regole di lavoro
- **Versione**: a ogni modifica del gioco alza `VERSIONE` in `js/menu.js` e aggiungi la voce in cima a «Versioni» nel LEGGIMI, con la data.
- **Prima del commit**: `node --check` sui file cambiati e `prova-gioco.mjs copioni/schermate.mjs` con «errori: 0». Se cambia la città, anche `prova-mappa.mjs` e `prova-fisica.mjs`. Se cambia la grafica, `copioni/vero.mjs`.
- **Prestazioni**: 60 fotogrammi al secondo su MacBook Air M1 a ogni qualità.
- **Equilibrio**: armi, ordigni e prezzi in `js/arsenale.js`; zombie in `TIPI` di `js/zombie.js`; quantità e premi in `js/ondate.js`. Se cambiano, aggiorna le tabelle del LEGGIMI.
- **Shader**: mai valori non validi (NaN) e mai `smoothstep` con i bordi al contrario: usa `ss(a, b, x)`.
- **Orientamento**: `rotation.y = r`; avanti è (−sin r, 0, −cos r); il nord è −z.
- **Nessun indirizzo esterno**: tutto sta nel repository. Lo controlla `copioni/richieste.mjs`.
- **Licenze**: solo CC0, CC BY, MIT e OFL. I movimenti di 100STYLE chiedono la citazione: i crediti restano nel menu e nel LEGGIMI.

## Rifare i modelli
1. `node scarica.mjs superfici|oggetti|corpi|movimenti` scarica i materiali di partenza in `/tmp/cnp`.
2. `superfici.mjs`, `oggetti.mjs` e `movimenti.mjs` preparano i rispettivi file. `oggetti.mjs` svuota `assets/oggetti/` a ogni avvio: non metterci altro.
3. Armi, mani, veicoli e zombie passano da Blender (`armi.py`, `armi-ph.py`, `mani.py`, `veicoli.py`, `zombie.py`; il comando è in cima a ogni file). Poi `node confeziona.mjs` e `node zombie.mjs`.
4. Se un modello cambia misura, aggiorna `js/misure.js`.

## In sospeso
- Ascoltare i suoni in cuffia e regolare i volumi: finora sono controllati solo con misure.
- Regolare la difficoltà giocando: finora le ondate sono provate con un giocatore automatico (`strumenti/automa.js`).
