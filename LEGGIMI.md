# Ceneropoli

Sparatutto in prima persona da giocare nel browser. Ondate di zombie sempre più grandi assediano una città in rovina. Tra un'ondata e l'altra si comprano armi, difese e bombe.

**Si gioca qui: https://nemesimark.github.io/ceneropoli/**

![Ceneropoli](anteprima.jpg)

Il gioco è gratuito, non chiede un account e non raccoglie dati. Contiene violenza e sangue. Il sangue si spegne dalle opzioni.

## Cosa serve

- Un computer con mouse e tastiera. Il gioco non è adatto a telefoni e tablet.
- Un browser aggiornato. Il gioco è provato su Mac con Chrome, Firefox e il motore di Safari. Edge usa lo stesso motore di Chrome, ma non è provato.
- Circa 19 MB da scaricare al primo avvio, più altri 6 MB mentre giochi.

Se il gioco va a scatti, apri le opzioni e scegli la qualità «Bassa». Il gioco abbassa da solo la risoluzione quando la scheda video non tiene il passo.

## Come si gioca

1. Premi «Comincia». Hai 45 secondi prima della prima ondata: esplora e raccogli munizioni.
2. Abbatti tutti gli zombie dell'ondata. Ogni zombie abbattuto dà rottami, la moneta del gioco.
3. Alla fine dell'ondata hai 75 secondi di pausa. Premi B per il negozio, oppure Invio per far partire subito l'ondata.
4. Ogni tre ondate arriva una cassa di rifornimenti. Ogni cinque ondate arriva un colosso.

La partita si salva a ogni ondata superata, nel browser che usi. Se muori riparti dalla prima ondata. Il record resta.

## Comandi

| Tasto | Azione |
|---|---|
| W A S D o frecce | Muoversi |
| Maiusc | Correre |
| Spazio | Saltare e scavalcare |
| C | Accucciarsi e rialzarsi |
| Clic sinistro | Sparare o colpire |
| Clic destro | Mirare |
| R | Ricaricare |
| Rotella, 1–9, 0 | Cambiare arma |
| Q | Arma precedente |
| V | Colpo da mischia |
| G | Lanciare o posare l'ordigno scelto. Per le difese: tieni premuto per vedere dove va, rilascia per posare |
| T | Cambiare ordigno |
| X | Far esplodere le cariche |
| E | Usare, riparare, raccogliere la cassa |
| H | Kit medico |
| F | Torcia |
| N | Visore notturno |
| M | Cartina |
| B | Negozio, tra un'ondata e l'altra |
| Invio | Anticipare l'ondata |
| Esc o P | Pausa |

## La città

La città misura circa 480 metri per lato. Ha 240 edifici: in 54 si entra e si sale fino al tetto. Le zone sono centro, case popolari, vie dei negozi, zona industriale, ospedale, scuola, parco, campo militare e Piazza dell'Evacuazione.

Gli zombie salgono le scale e si arrampicano sui veicoli: nessun posto è sicuro per sempre. Una barricata in una porta dà tempo. L'ora e il tempo atmosferico cambiano con le ondate, dal pomeriggio alla notte fino al mattino.

## Zombie

| Tipo | Compare | Cosa fa |
|---|---|---|
| Vagante | subito | Lento. È il più comune |
| Strisciante | dalla 2ª ondata | Basso e difficile da vedere |
| Corridore | dalla 3ª | Veloce e fragile |
| Gonfio | dalla 5ª | Scoppia quando muore: tienilo lontano |
| Corazzato | dalla 6ª | Le protezioni fermano parte dei colpi |
| Sputatore | dall'8ª | Colpisce da lontano |
| Colosso | ogni 5 ondate | Molto resistente. Ogni tanto corre verso di te. I suoi colpi fanno molto danno e spingono indietro |

La prima ondata ha 14 zombie, la quinta 48, la decima 118.

## Armi

Ogni arma si migliora fino al livello 4: più danno, più colpi, ricarica più veloce.

| Arma | Prezzo in rottami | A cosa serve |
|---|---|---|
| Piede di porco | già tuo | Non finisce mai i colpi |
| Machete | 350 | Colpisce due bersagli |
| Katana | 1700 | Colpisce quattro bersagli |
| Pistola di servizio | già tua | Precisa alla testa |
| Fucile a pompa | 550 | Fortissimo da vicino |
| Mitraglietta | 850 | Ritmo altissimo, usa i colpi della pistola |
| Fucile di precisione | 1500 | Attraversa cinque corpi in fila |
| Fucile d'assalto | 1900 | Il più equilibrato |
| Lanciafiamme | 2900 | Brucia interi gruppi |
| Lanciagranate | 3700 | Sei granate nel tamburo |
| Mitragliatrice pesante | 4200 | Cento colpi di fila |
| Folgoratore | 5400 | La scarica salta da un corpo all'altro |

## Ordigni e difese

| Oggetto | Prezzo | A cosa serve |
|---|---|---|
| Barricata | 60 | Chiude una porta o un corridoio |
| Filo spinato | 55 | Rallenta e ferisce |
| Torretta automatica | 950 | Spara da sola. Va rifornita con E |
| Molotov | 45 | Fuoco a terra per nove secondi |
| Granata | 55 | Esplode dopo due secondi e mezzo |
| Mina | 65 | Scoppia quando uno zombie la calpesta |
| Radio esca | 85 | Attira gli zombie vicini, poi esplode |
| Carica a distanza | 95 | Si attacca dove la lanci. Esplode con X |

## Equipaggiamento

| Oggetto | Prezzo | A cosa serve |
|---|---|---|
| Kit medico | 110 | Ridà 70 punti di vita. Se ne portano tre |
| Giubbotto antiproiettile | 240 | Fino a 60 punti di corazza |
| Scarponi rinforzati | 420 | Corsa più veloce, metà danno dalle cadute |
| Casco | 480 | Un quinto di danni in meno dai morsi |
| Zaino militare | 560 | Più munizioni e più ordigni |
| Piastre in ceramica | 620 | Fino a 140 punti di corazza |
| Visore notturno | 700 | Si vede al buio |
| Adrenalina | 900 | Ricarica e fiato più veloci |

## Avviarlo sul proprio computer

Il gioco è fatto di file statici e non va compilato. Serve però un piccolo server, perché i moduli JavaScript non partono con il doppio clic sul file.

```
python3 -m http.server 8000
```

Poi apri http://localhost:8000.

La cartella `strumenti/` contiene gli script che hanno preparato i modelli e quelli che provano il gioco. Il gioco online non li usa.

## Crediti

- **Three.js**, motore grafico, licenza MIT: https://threejs.org
- **Poly Haven**, superfici, arredi, armi e veicoli di partenza, CC0: https://polyhaven.com
- **MakeHuman**, corpi e abiti di partenza, CC0: http://www.makehumancommunity.org
- **100STYLE Dataset** di Ian Mason, Sebastian Starke e Taku Komura, movimenti, licenza CC BY 4.0: https://doi.org/10.1145/3522618. I movimenti sono stati tagliati, resi ciclici e adattati agli scheletri del gioco. Dati: https://zenodo.org/records/8127870
- **Caratteri** Barlow, Barlow Condensed, Courier Prime, Caveat Brush, Lobster Two e Abril Fatface, licenza SIL OFL 1.1. Il testo è in `assets/caratteri/LICENZE.txt`.
- Città, suoni e musica sono generati dal codice del gioco.

## Versioni

### 1.0 (29/12/2026)

- Prima versione: città di 240 edifici, 54 da esplorare fino al tetto.
- Sette tipi di zombie, un colosso ogni cinque ondate.
- 12 armi con quattro livelli, 8 tra ordigni e difese, 8 pezzi di equipaggiamento.
- Sei momenti del giorno, tre livelli di qualità grafica, salvataggio a ogni ondata.
