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
  - Senza browser: `prova-mappa`, `prova-fisica`, `prova-suoni`, `prova-moto`, `prova-portamento` (passi e scatti degli zombie; chi striscia resta a terra e tiene ferma la mano piantata), `prova-percorsi` (l'orda vera: nessuno zombie deve restare bloccato o attraversare i muri), `prova-marionetta` (corpi che cadono: devono fermarsi), `prova-mani` (nessuna mano deve scattare), `prova-vedette` (torri di guardia: salite, salti, zombie che salgono).
  - In Chrome: `prova-orda`, `prova-corpi`, `prova-armi`, `prova-effetti`.
- Per guardare senza browser, con un disegnatore in puro Node (`vista.mjs`): `guarda-luoghi` (stanze, vie, scale, squarci e palazzi interi), `guarda-palazzi` (i moduli delle facciate), `guarda-oggetti`, `guarda-corpi` (zombie in movimento; `SUOLO=scala|scende|marciapiede|bordo` cambia il terreno; `corridore+sale` lo mostra sulla scaletta), `prova-mani` con il nome di una foto (`GIRA=` guarda l'arma da fuori). L'uso è in cima a ogni file. Se la foto di `guarda-luoghi` finisce in `.json`, prepara le stesse viste per Chrome: `node prova.mjs viste.json cartella`.
- Velocità: `QUAL=alta POSTI='piazza,via' node prova-gioco.mjs copioni/velocita.mjs` misura i fotogrammi nel gioco vero, nei posti più pesanti. Va eseguito da solo. Sotto i 12 ms i tempi di `__C.tempo()` non valgono: il Mac rallenta la scheda grafica.
- La prima riga di ogni copione dice che cosa controlla. Per le foto usa `scatto`, non `pag.screenshot`: `__C.avanti()` fa avanzare solo la logica e non ridisegna. Senza finestra il blocco del puntatore va imitato: vedi `copioni/vero.mjs`.
- Nell'indirizzo: `?prova=gioco` comanda i fotogrammi da `window.__C` (`js/prove.js`), `?prova=vero` è il gioco normale più `__C`, `q=bassa|media|alta` forza la qualità.

## Struttura
- `js/main.js` avvio, `js/gioco.js` stati (menu, gioco, pausa, negozio, fine) e ciclo.
- Città: `mappa` (dati: 480 × 480 celle da 1 m, 13 livelli da 3,3 m, seme fisso), `geometria`, `citta`, `decoro`, `oggetti`, `misure` e `misure-mobili` (ingombri; il secondo lo scrive `mobili.mjs`).
- Palazzi: `facciate` sceglie i moduli fatti in Blender (`M.moduli`, divisi nei gruppi `M.facce`) e `palazzi` li disegna, con quattro livelli di dettaglio. `danni` toglie muri e solai secondo gli schemi di `squarci`, `cumuli` posa le macerie, `resti` mette i mobili nelle stanze sventrate. `lati` dà le coordinate di facciata. `sfondo` disegna le torri oltre il confine. `orizzonte` dice che cosa è nascosto dietro i palazzi chiusi: non si disegna. I modelli stanno in `assets/palazzi`.
- Arredo: `arredi` (strade, veicoli, lampioni, bottino) chiama `stanze` (interni, una stanza alla volta), `fuori` (spazi aperti, facciate, tetti) e `vedette` (torri di guardia: posti, ingombri, scaletta). `verde` aggiunge erba, siepi ed edera al caricamento. Questi file, quelli dei palazzi (tranne `palazzi`) e `mappa` si importano a vicenda: usa i nomi di `mappa` solo dentro le funzioni.
- Grafica: `motore` (livelli di qualità, risoluzione dinamica), `strati`, `materiali`, `natura` (piante e oggetti di `assets/esterni`: vento, foglie, tinte), `luce`, `ombre`, `ambiente` (momenti del giorno), `post`, `effetti`, `carica`.
- Azione: `fisica`, `navigazione`, `giocatore`, `comandi`, `arsenale` (dati e prezzi), `combattimento`, `ondate`.
- Mani: `mano` (movimenti), `dita` (17 ossa e gomito), `pezzi` (cartucce e granate calcolate), `assets/armi/prese.json` (impugnature).
- Zombie: `zombie` (che cosa fanno), `portamento` (come si muove il corpo), `strisciare` (chi striscia: movimento calcolato, non sta in `moto.bin`), `caduta` (corpi che cadono), `corpi` (disegno).
- Interfaccia: `hud`, `cartina`, `negozio`, `menu`, `salva` (localStorage, chiave `ceneropoli.v1`). Suono: `sintesi` calcola tutti i suoni, `audio` li mette nello spazio.
- `assets/` file pronti per il gioco. `vendor/three/` copia di Three.js. `strumenti/` script di preparazione e di prova: il gioco online non li usa.

## Regole di lavoro
- **Versione**: a ogni modifica del gioco alza `VERSIONE` in `js/menu.js` e aggiungi la voce in cima a «Versioni» nel LEGGIMI, con la data.
- **Prima del commit**: `node --check` sui file cambiati e `prova-gioco.mjs copioni/schermate.mjs` con «errori: 0». Se cambia la città, anche `prova-mappa.mjs`, `prova-fisica.mjs` e `prova-percorsi.mjs`. Se cambia la grafica, `copioni/vero.mjs`.
- **Prestazioni**: 60 fotogrammi al secondo su MacBook Air M1 a ogni qualità.
- **Equilibrio**: armi, ordigni e prezzi in `js/arsenale.js`; zombie in `TIPI` di `js/zombie.js`; quantità e premi in `js/ondate.js`. Se cambiano, aggiorna le tabelle del LEGGIMI.
- **Shader**: mai valori non validi (NaN) e mai `smoothstep` con i bordi al contrario: usa `ss(a, b, x)`.
- **Foglie**: il loro alfa non supera 0,99, quello dei materiali pieni è 1. `mZ` in `post.js` le riconosce così e toglie l'ombra di contatto, che le macchiava di nero. Sotto 0,97 la scheda M1 mostra un retino.
- **Passaggi a metà risoluzione** (`post.js`): leggi la profondità con `texelFetch`, sempre dallo stesso punto dei quattro. Con `texture` compaiono righe scure sul terreno.
- **Orientamento**: `rotation.y = r`; avanti è (−sin r, 0, −cos r); il nord è −z. I mobili hanno la fronte verso +z del modello.
- **Impugnature**: se cambia un'arma o la mano, rifai `prese.json` con `node prese.mjs` e guarda il risultato con `prova-mani`.
- **Oggetti sottili**: `M.blocco` chiude solo le celle con il centro occupato. I passaggi tagliati da un oggetto tra due celle li segna `segna` in `navigazione.js`. Se cambi la fascia d'urto o il raggio degli zombie in `zombie.js`, adegua anche `segna`.
- **Ingombri** (`M.urti`): `vuoto` ferma chi cammina ma non i colpi e la vista; `chiude` toglie il passaggio dai percorsi; `liscio` non regge chi ci sale; `soloColpi` ferma solo i colpi; `torre` dice a quale torre di guardia appartiene.
- **Caso**: `mappa.js` e `arredi.js` usano un solo generatore. Una chiamata in più cambia tutta la città che segue: per le cose nuove usa un generatore a parte, come `vedette.js`, oppure `aParte`. Ogni palazzo visitabile ha già il suo.
- **Facciate**: `M.problemi` deve restare vuoto (lo controlla `prova-mappa`). Per appendere una cosa a un muro chiedi a `M.muroLibero` o `M.occupa`. I moduli sono 63 e `uLargo` in `palazzi.js` ha 64 posti.
- **Squarci**: gli schemi di `squarci.js` sono in JSON stretto, perché li legge anche Blender. `tramezzi`, `stanze` e `porte` li sceglie `squarci.py`: `palazzi.mjs` si ferma se sono diversi.
- **Aperture nei palazzi chiusi**: un buco nuovo va segnato in `M.scavo` (nei palazzi oltre il confine, in `e.squarci`). Altrimenti ciò che si vede attraverso sparisce. Dopo ogni modifica ai palazzi esegui `copioni/orizzonte.mjs`.
- **Terreno**: la strada sta a −0,12 m, il resto a 0. Usa `M.giu` e `inStrada`. Un mucchio ai piedi di un palazzo si chiede con `M.vorrei`.
- **Valori `flat` negli shader**: i tre vertici di ogni triangolo devono avere lo stesso valore. `motore.js` chiede alla scheda video di leggere il primo vertice, non l'ultimo.
- **Versioni degli oggetti**: `VARIANTI` in `arredi.js` dice quante versioni ha un quadro o un cuscino. Le copie si alternano.
- **Nomi**: nel gioco le torri con la scaletta si chiamano «torri di guardia». «Torretta» è l'arma automatica del negozio.
- **Mobili affiancati**: `metti` chiede 2 cm liberi attorno a ogni mobile. Per metterne due uno contro l'altro passa `{ m: 0 }`.
- **Nessun indirizzo esterno**: tutto sta nel repository. Lo controlla `copioni/richieste.mjs`.
- **Licenze**: solo CC0, CC BY, MIT e OFL. 100STYLE (movimenti), Solar System Scope (Terra) e ISTAT con openpolis (regioni) chiedono la citazione: i crediti restano nel menu e nel LEGGIMI.

## Rifare i modelli
1. `node scarica.mjs superfici|oggetti|mobili|corpi|movimenti|esterni` scarica i materiali di partenza in `/tmp/cnp`.
2. `superfici.mjs`, `oggetti.mjs` e `movimenti.mjs` preparano i rispettivi file. `oggetti.mjs` svuota `assets/oggetti/` a ogni avvio: non metterci altro.
3. Armi e veicoli passano da Blender (`armi.py`, `armi-ph.py`, `veicoli.py`; il comando è in cima a ogni file). Poi `node confeziona.mjs`.
4. Alberi, piante, torri di guardia e oggetti all'aperto (`assets/esterni/`): Blender esegue `esterni.py`, che usa `foglie.py`, `verde.py`, `campo.py` e gli attrezzi di `officina.py` (stoffe simulate, muratura, sacchi). Poi `node esterni.mjs`. Uno strato di materiale nuovo va in fondo all'elenco.
5. Palazzi, squarci e macerie (`assets/palazzi/`): Blender esegue `palazzi.py`, `squarci.py`, `cumuli.py` e `sfondo.py`, ognuno con `-- tutti`. Usano gli attrezzi di `muri.py`. Poi `node palazzi.mjs`.
6. Letti, coperte, cuscini, manichino e orsetto: `node manichino.mjs`, poi Blender esegue `morbidi.py` (scrive in `/tmp/cnp/morbidi`). Serve prima di `mobili.mjs`. Il comando di Blender è in cima a ogni file `.py`.
7. Con il solo Node: `mani.mjs` (mani), `prese.mjs` (impugnature), `zombie.mjs` (gli otto corpi; usa `umano`, `stoffa` e i file `zombie-*`), `mobili.mjs` (arredi: circa 250 oggetti; le ricette sono nei file `mobili-*`, le forme in `forme.mjs`).
8. `node mobili.mjs bozza foto.png colonne nome,nome` mostra una ricetta senza scrivere nella raccolta (`ZOOM=4` si avvicina, `FINE=1` aggiunge la trama da vicino). `node mobili.mjs` riscrive tutto, misure comprese. Si ferma se un nome esiste già in `assets/oggetti` o `assets/veicoli`. Quadri, foto e mappamondo: `mobili-quadri.mjs`, con le immagini preparate da `immagini.mjs`. L'opzione `pianta` di una ricetta fissa l'ingombro quando una stoffa pende fuori.
9. Trama fine da vicino: `densita.mjs` dice il materiale di ogni oggetto. `node trame.mjs` scrive `assets/trame/`: rifallo dopo `oggetti.mjs`.
10. Se un modello di `assets/oggetti` cambia misura, aggiorna `js/misure.js`.

## In sospeso
- Ascoltare i suoni in cuffia e regolare i volumi: finora sono controllati solo con misure.
- Regolare la difficoltà giocando: finora le ondate sono provate con un giocatore automatico (`strumenti/automa.js`).
