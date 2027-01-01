# Moduli dei palazzi, costruiti con Blender: finestre, balconi, vetrine, portoni, cornici, scale. Le regole di composizione sono in js/facciate.js, il disegno in js/palazzi.js.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P palazzi.py -- <nome,nome|tutti> [cartella uscita]
# Scrive un file .bin e un .json per modulo in /tmp/cnp/palazzi/modelli. Poi «node palazzi.mjs» li confeziona in assets/palazzi.
# Un modulo di finestra e' largo quanto il vano piu' un metro: mezzo metro di muro per lato. Il vano va da 0,90 a 2,40 m, come il bordo FINESTRA di js/mappa.js.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from muri import *
import muri
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['tutti']; FUORI = arg[1] if len(arg) > 1 else '/tmp/cnp/palazzi/modelli'
Y0, Y1 = .9, 2.4; TUTTI = (0, 1)

def parete(p, W, r, strato='muro', sm=.012, fondo=-SP, extra=()):  # faccia del muro con il vano r, spigolo smussato e spallette
    x0, y0, x1, y1 = r; est = [(0, 0), (W, 0), (W, H), (0, H)]
    if y0 <= 0: foro = lambda d: [[(0, 0), (x0 - d, 0), (x0 - d, y1 + d), (x1 + d, y1 + d), (x1 + d, 0), (W, 0), (W, H), (0, H)]]; lati = 'das'
    else: foro = lambda d: [est, [(x0 - d, y0 - d), (x0 - d, y1 + d), (x1 + d, y1 + d), (x1 + d, y0 - d)]]; lati = 'bdas'
    p.piana(0, foro(sm), 0, strato); p.piana(1, foro(0), 0, strato); p.gola(0, r, [(0, fondo), (0, -sm)], strato, lati); p.gola(0, r, [(0, -sm), (sm, 0)], strato, lati, True); p.gola(1, r, [(0, fondo), (0, 0)], strato, lati)
def davanzale(p, x0, x1, y=Y0, fuori=.055, alto=.035, strato='marmo', mensole=False):
    p.cassa(0, (x0 - .055, y - alto, -SP), (x1 + .055, y, fuori), strato, 'd', .006, parte=PARTI['rotto'] + NO); p.cassa(1, (x0 - .055, y - alto, -SP), (x1 + .055, y, fuori), strato, 'dlr')
    R = p.R; m = x0 + (x1 - x0) * R.uniform(.35, .65); g = [(x0 - .055, 0), (m - .12, 0), (m - .02, -.035), (m - .09, -.075), (m + .01, -.11)]; p.metti(0, [(x, y, z + fuori) for x, z in g] + [(x0 - .055, y, -SP), (m, y, -SP)], (0, 1, 0), [[0, 1, 5], [1, 6, 5], [1, 2, 6], [2, 3, 6], [3, 4, 6]], strato, parte='rotto'); p.cassa(0, (x0 - .055, y - alto, 0), (m - .11, y - .001, fuori), strato, 'dt', parte='rotto'); p.quad(0, (m, y - .02, -SP), (m + .04, y - .02, 0), (x1, y - .02, 0), (x1, y - .02, -SP), 'mattoniRotti', (0, 1, 0), parte='rotto')
    if mensole:
        for x in (x0 + .02, x1 - .16): p.profilo(TUTTI, [(0, y - .28), (.03, y - .27), (.05, y - .16), (.075, y - .08), (.08, y - alto)], x, x + .14, 'cornice', liscio=True)
def telaio(p, r, z=-.15, largo=.05, spess=.06, strato='infisso', parte='telaio'): p.gola(0, r, [(-largo, z - spess), (-largo, z), (0, z)], strato, parte=parte); p.gola(1, r, [(-largo, z), (0, z)], strato, parte=parte)
def anta(p, r, z=-.13, largo=.06, strato='infisso', parte='ante', righe=0, col=0, vetri=True, manca=.4):  # un'anta con i suoi vetri, interi o rotti
    x0, y0, x1, y1 = r; i = largo; p.gola(0, r, [(-i, z - .04), (-i, z - .006), (-i + .006, z), (0, z), (0, z - .03)], strato, parte=parte); p.gola(1, r, [(-i, z), (0, z)], strato, parte=parte); X = np.linspace(x0 + i, x1 - i, col + 2); Y = np.linspace(y0 + i, y1 - i, righe + 2); b = .013
    for x in X[1:-1]: p.cassa(TUTTI, (x - b, y0 + i, z - .028), (x + b, y1 - i, z - .004), strato, 'dtb', parte=parte)
    for y in Y[1:-1]: p.cassa(TUTTI, (x0 + i, y - b, z - .028), (x1 - i, y + b, z - .004), strato, 'dlr', parte=parte)
    if not vetri: return
    p.quad(TUTTI, (X[0], Y[0], z - .02), (X[-1], Y[0], z - .02), (X[-1], Y[-1], z - .02), (X[0], Y[-1], z - .02), 'vetro', parte='vetri')
    for a in range(col + 1):
        for c in range(righe + 1):
            q = (X[a], Y[c], X[a + 1], Y[c + 1])
            if col or righe:
                if p.R.random() < manca: vetroRotto(p, q, z - .016, .7)
                elif p.R.random() < .45: p.quad(TUTTI, (q[0], q[1], z - .016), (q[2], q[1], z - .016), (q[2], q[3], z - .016), (q[0], q[3], z - .016), 'vetro', parte='extra')
            else: vetroRotto(p, q, z - .016)
def antaDivelta(p, r, lato, giro_=1.15, cade=.10, z=-.13, **k):  # anta aperta e uscita da un cardine; lato -1 = cardini a sinistra
    x0, y0, x1, y1 = r; c = x0 if lato < 0 else x1; p.T = [(np.eye(3), np.array([-c, -y0, -z])), (giro('z', cade * lato), np.zeros(3)), (giro('y', giro_ * lato), np.array([c, y0 - .03, z + .02]))]; q = PARTI['antaRotta']; n0 = [len(x) for x in p.q]; anta(p, r, z, parte=q, vetri=False, **k); x0, y0, x1, y1 = r; vetroRotto(p, (x0 + .06, y0 + .06, x1 - .06, y1 - .06), z - .016, .5, parte=q); p.T = None
def stanza(p, r, z=-SP): x0, y0, x1, y1 = r; p.quad(TUTTI, (x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), 'stanza', parte='stanza', omb=1.)
def tenda(p, r, z=-.25, quanto=.55, lato=0, parte='tenda', fuori=0.):  # stoffa strappata, appesa in alto, mossa dal vento
    R = p.R; x0, y0, x1, y1 = r; L = (x1 - x0) * quanto; a = x0 + (x1 - x0 - L) * lato; n, m = 9, 9; v, u = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij'); q = R.random() * 9; basso = y0 - .10 * fuori + (y1 - y0) * (.12 + .3 * (rum(np.stack([u[0] * 5 + q, u[0] * 0, u[0] * 0], -1), 1., 2) + .5))
    y = basso + (y1 - .03 - basso) * v; x = a + u * L * (1 - .10 * (1 - v)) + .05 * np.sin(v * 5 + q) * (1 - v); zz = z + .035 * np.sin(u * 17 + q + v * 2) * (1.1 - .5 * v) + fuori * (1 - v) ** 1.6 * (.5 + .4 * np.sin(u * 4 + q)); G = np.stack([x, y, zz], -1); p.foglio(0, G, 'stoffa', True, parte=parte); p.foglio(1, G[::4, ::4], 'stoffa', True, parte=parte)
def inferriata(p, r, z=.03, passo=.125):
    x0, y0, x1, y1 = r; x0 -= .04; x1 += .04; y0 += .02; y1 -= .02; n = int(round((x1 - x0) / passo)); b = .007
    for y in (y0 + .06, (y0 + y1) / 2, y1 - .06): p.cassa(0, (x0, y - .012, z - .004), (x1, y + .012, z + .004), 'ferro', 'dlr', parte='grata'); p.quad(1, (x0, y - .012, z), (x1, y - .012, z), (x1, y + .012, z), (x0, y + .012, z), 'ferro', parte='grata')
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n; t = .03 * p.R.normal() if p.R.random() < .2 else 0; p.tubo([(x, y0, z), (x + t, (y0 + y1) / 2, z + abs(t) * .5), (x, y1, z)], b, 'ferro', (4, 0), False, parte='grata')
        if i % 2 == 0: p.quad(1, (x - b, y0, z), (x + b, y0, z), (x + b, y1, z), (x - b, y1, z), 'ferro', parte='grata')
def cardini(p, x, y0, y1, z, parte): [p.cassa(0, (x - .015, y - .05, z), (x + .015, y + .05, z + .02), 'ferro', 'd', parte=parte) for y in (y0 + .2, y1 - .2)]

# ---------------------------------------------------------------- finestre
def finA(w):  # condominio: avvolgibili, davanzale di marmo, ante di alluminio
    p = Pezzo('finA%d' % w, 10 + w); W = w + 1; r = (.5, Y0, .5 + w, Y1); parete(p, W, r); davanzale(p, .5, .5 + w); telaio(p, r); n = max(1, w); X = np.linspace(.54, .46 + w, n + 1); R = p.R
    for i in range(n): anta(p, (X[i], Y0 + .04, X[i + 1], Y1 - .04))
    antaDivelta(p, (X[0], Y0 + .04, X[1], Y1 - .04), -1, 1.25, .09)
    for x in (.5, .5 + w - .035): p.cassa(0, (x, Y0, -.085), (x + .035, Y1, -.03), 'infisso', 'dtb')  # guide dell'avvolgibile
    p.cassa(TUTTI, (.5, Y1 - .05, -.09), (.5 + w, Y1, -.02), 'infisso', 'dtlr')
    a, b = .53, .47 + w; stecche(p, a, b, Y0 + .005, Y1 - .02, -.06, 'giu', ammaccata=.035 if w > 1 else .02); m = Y0 + (.62 if w % 2 else .85); stecche(p, a, b, m, Y1 - .02, -.06, 'mezzo', storta=.05 * w)
    stecche(p, a, b, Y1 - .36, Y1 - .02, -.06, 'storto', storta=.10 * w)
    for i in range(4): L = w * R.uniform(.5, .9); p.T = (giro('z', R.uniform(-.75, -.3) if i % 2 else R.uniform(.25, .6)), np.array([a + w * R.uniform(.1, .45), Y1 - .42 - .13 * i, -.05 + .015 * i])); p.cassa(TUTTI, (0, 0, 0), (L * .75, .05, .010), 'stecche', parte='storto'); p.T = None
    spranghe(p, .5, .5 + w, z=.012); stanza(p, r); tenda(p, r, lato=R.random()); inferriata(p, r); return p
def persiana(p, x0, x1, y0, y1, z, parte, liv=TUTTI, retro=False):  # un'anta di persiana: telaio e stecche inclinate
    b = .055; p.gola(0, (x0, y0, x1, y1), [(-b, z + .006), (-b, z + .03), (0, z + .03), (0, z)], 'infisso', parte=parte); n = max(4, int((y1 - y0) / .075)); Y = np.linspace(y0 + b, y1 - b, n + 1); m = (y0 + y1) / 2
    for i in range(n):
        if p.R.random() < .10: continue
        for v in ((1, -1) if retro else (1,)): p.metti(0, [(x0 + b, Y[i], z + .026), (x1 - b, Y[i], z + .026), (x1 - b, Y[i + 1], z + .004), (x0 + b, Y[i + 1], z + .004)], uni((0, .3 * v, v)), [[0, 1, 2], [0, 2, 3]], 'stecche', parte=parte)
    p.cassa(0, (x0 + b, m - .03, z + .004), (x1 - b, m + .03, z + .031), 'infisso', 'dlr', parte=parte)
    for v in ((1, -1) if retro else (1,)): p.quad(1, (x0, y0, z + .03), (x1, y0, z + .03), (x1, y1, z + .03), (x0, y1, z + .03), 'stecche', (0, 0, v), parte=parte)
def finB(w):  # palazzo d'epoca: cornice modanata, cappello, persiane di legno
    p = Pezzo('finB%d' % w, 30 + w); W = w + 1; r = (.5, Y0, .5 + w, Y1); R = p.R; parete(p, W, r); davanzale(p, .5, .5 + w, fuori=.10, alto=.06, strato='cornice', mensole=True)
    p.gola(0, r, [(0, 0), (0, .035), (.02, .05), (.09, .05), (.10, .03), (.13, .03), (.14, 0)], 'cornice', 'das'); p.gola(1, r, [(0, 0), (0, .045), (.13, .045), (.14, 0)], 'cornice', 'das'); a, b = .5 - .19, .5 + w + .19
    pr = [(0, Y1 + .17), (.04, Y1 + .18), (.055, Y1 + .23), (.12, Y1 + .27), (.13, Y1 + .32), (0, Y1 + .345)]; p.profilo(0, pr, a, b, 'cornice'); p.profilo(1, [pr[0], pr[2], pr[4], pr[5]], a, b, 'cornice')
    telaio(p, r, -.17); n = 2; X = np.linspace(.54, .46 + w, n + 1)
    for i in range(n): anta(p, (X[i], Y0 + .04, X[i + 1], Y1 - .04), -.15, .055, righe=2, col=0 if w == 1 else 1)
    antaDivelta(p, (X[1], Y0 + .04, X[2], Y1 - .04), 1, 1.0, .12, -.15, righe=2)
    h = .5; k = 2 if w == 2 else 1; y0, y1 = Y0 + .01, Y1 - .01
    for i in range(2 * k): persiana(p, .5 + i * w / (2 * k), .5 + (i + 1) * w / (2 * k), y0, y1, -.045, 'giu')
    for x in (.02, .5 + w + .015): persiana(p, x, x + .465, y0, y1, .052, 'mezzo'); p.cassa(TUTTI, (x, y0, .052), (x + .465, y1, .078), 'infisso', 'df', parte='mezzo')
    persiana(p, .02, .485, y0, y1, .052, 'storto'); p.T = [(np.eye(3), np.array([-.5 - w - .02, -y1, 0])), (giro('z', -.30), np.zeros(3)), (giro('y', .22), np.array([.5 + w + .03, y1 - .06, .07]))]; persiana(p, .5 + w + .015, .5 + w + .48, y0, y1, 0, 'storto', retro=True); p.T = None
    for x in (.49, .51 + w): cardini(p, x, y0, y1, .05, 'mezzo')
    spranghe(p, .5, .5 + w, z=.055); stanza(p, r); tenda(p, r, lato=R.random()); inferriata(p, r, .06); return p
def finC(w):  # muro di mattoni: arco ribassato, davanzale di pietra, telaio a quadri
    p = Pezzo('finC%d' % w, 50 + w); W = w + 1; r = (.5, Y0, .5 + w, Y1); R = p.R; parete(p, W, r); davanzale(p, .5, .5 + w, fuori=.07, alto=.09, strato='cornice'); n = 7 + 5 * w + (w % 2 == 0); n += 1 - n % 2; fr = .05 + .035 * w; L = w / 2 + .10; Rg = (L * L + fr * fr) / (2 * fr); cx, cy = .5 + w / 2, Y1 + .02 + fr - Rg; am = math.asin(min(1, L / Rg)); hh = .25
    for i in range(n):  # mattoni di coltello, messi a ventaglio
        a0, a1 = -am + 2 * am * (i + .06) / n, -am + 2 * am * (i + .94) / n; z = .014 + R.uniform(-.004, .006); q = []
        for a, d in ((a0, 0), (a1, 0), (a1, hh), (a0, hh)): q.append((cx + (Rg + d) * math.sin(a), cy + (Rg + d) * math.cos(a)))
        if R.random() < .07: continue
        p.piana(0, [q], z, 'mattoniRossi'); p.fianchi(0, q, 0, z, 'mattoniRossi', False)
    q = [(cx + (Rg + d) * math.sin(a), cy + (Rg + d) * math.cos(a)) for d, A in ((0, np.linspace(-am, am, 7)), (hh, np.linspace(am, -am, 7))) for a in A]; p.piana(1, [q], .014, 'mattoniRossi')
    telaio(p, r, -.17, .055); m = max(1, round(w)); X = np.linspace(.55, .45 + w, m + 1)
    for i in range(m): anta(p, (X[i], Y0 + .04, X[i + 1], Y1 - .04), -.15, .05, righe=2, col=1)
    antaDivelta(p, (X[0], Y0 + .04, X[1], Y1 - .04), -1, .9, .14, -.15, righe=2, col=1); spranghe(p, .5, .5 + w, z=.012); stanza(p, r); tenda(p, r, lato=R.random()); inferriata(p, r); return p
def finD(w):  # officina: griglia di ferro, vetri piccoli, molti rotti
    p = Pezzo('finD%d' % w, 70 + w); W = w + 1; r = (.5, Y0, .5 + w, Y1); R = p.R; parete(p, W, r); p.cassa(0, (.4, Y0 - .10, -SP), (.6 + w, Y0, .05), 'cemento', 'd', .01); p.cassa(1, (.4, Y0 - .10, -SP), (.6 + w, Y0, .05), 'cemento', 'dlr'); p.cassa(0, (.38, Y1, -.02), (.62 + w, Y1 + .22, .03), 'cemento', 'd', .01); p.cassa(1, (.38, Y1, 0), (.62 + w, Y1 + .22, .03), 'cemento', 'd')
    z = -.14; c, k = 2 * w, 4; X, Y = np.linspace(.5, .5 + w, c + 1), np.linspace(Y0, Y1, k + 1); b = .014; p.gola(0, r, [(-.03, z - .03), (-.03, z), (0, z)], 'ferro', parte='telaio'); p.gola(1, r, [(-.03, z), (0, z)], 'ferro', parte='telaio')
    for x in X[1:-1]: p.cassa(TUTTI, (x - b, Y0, z - .03), (x + b, Y1, z), 'ferro', 'dtb', parte='ante')
    for y in Y[1:-1]: p.cassa(TUTTI, (.5, y - b, z - .026), (.5 + w, y + b, z - .004), 'ferro', 'dlr', parte='ante')
    p.quad(TUTTI, (.5, Y0, z - .016), (.5 + w, Y0, z - .016), (.5 + w, Y1, z - .016), (.5, Y1, z - .016), 'vetro', parte='vetri')
    for i in range(c):
        for j in range(k):
            q = (X[i] + b, Y[j] + b, X[i + 1] - b, Y[j + 1] - b); t = R.random()
            if t < .45: vetroRotto(p, q, z - .012, .62)
            elif t < .72: p.quad(TUTTI, (q[0], q[1], z - .012), (q[2], q[1], z - .012), (q[2], q[3], z - .012), (q[0], q[3], z - .012), 'vetro', parte='extra')
    p.T = [(np.eye(3), np.array([-.5 - w / 2, -Y[3], -z])), (giro('z', .16), np.zeros(3)), (giro('x', -.55), np.array([.5 + w / 2, Y[3] - .02, z + .02]))]; q = (.5 + w / 2 - .5, Y[1], .5 + w / 2 + .5, Y[3]); p.gola(TUTTI, q, [(-.03, z - .02), (-.03, z), (0, z)], 'ferro', parte='antaRotta'); p.cassa(TUTTI, (q[0] + .49, q[1], z - .02), (q[0] + .51, q[3], z), 'ferro', 'tb', parte='antaRotta'); p.T = None
    spranghe(p, .5, .5 + w, z=.012, strato='lamiera', larg=.22, parte='assi'); stanza(p, r); return p
def finE(w):  # uffici: finestra a nastro con montanti, pannello sotto, frangisole sopra
    p = Pezzo('finE%d' % w, 90 + w); W = w + 1; r = (.5, Y0, .5 + w, Y1); R = p.R; parete(p, W, r); p.cassa(0, (.44, Y0 - .03, -SP), (.56 + w, Y0, .045), 'infisso', 'd', .005); p.cassa(1, (.44, Y0 - .03, -SP), (.56 + w, Y0, .045), 'infisso', 'dlr'); telaio(p, r, -.10, .045, .07); n = w; X = np.linspace(.5, .5 + w, n + 1)
    for i in range(n): anta(p, (X[i] + .02, Y0 + .04, X[i + 1] - .02, Y1 - .04), -.09, .05, righe=0)
    for x in X[1:-1]: p.cassa(TUTTI, (x - .03, Y0, -.17), (x + .03, Y1, -.075), 'infisso', 'dtb', parte='telaio')
    antaDivelta(p, (X[1] + .02, Y0 + .04, X[2] - .02, Y1 - .04), 1, .8, .10, -.09)
    for i in range(n):  # tende alla veneziana: alcune giu', altre storte
        if i % 2 == 0: stecche(p, X[i] + .05, X[i + 1] - .05, Y0 + R.uniform(.2, .8), Y1 - .05, -.24, 'mezzo', storta=R.uniform(-.25, .3), passo=.05)
    for i in range(n):  # pannelli del parapetto, uno staccato
        a, b = X[i] + .012, X[i + 1] - .012
        if i == 1: p.quad(TUTTI, (a, .06, .004), (b, .06, .004), (b, Y0 - .09, .004), (a, Y0 - .09, .004), 'buio', parte='rotto'); p.T = [(np.eye(3), np.array([-a, -Y0 + .09, 0])), (giro('z', -.22), np.zeros(3)), (giro('x', .10), np.array([a, Y0 - .10, .03]))]; p.cassa(TUTTI, (a, .06, 0), (b, Y0 - .09, .018), 'cornice', parte='rotto'); p.T = None
        p.cassa(0, (a, .06, 0), (b, Y0 - .09, .022), 'cornice', 'd', .005, parte=0 if i != 1 else PARTI['rotto'] + NO); p.cassa(1, (a, .06, 0), (b, Y0 - .09, .022), 'cornice', 'dlr', parte=0 if i != 1 else PARTI['rotto'] + NO)
    p.cassa(0, (.3, Y1 + .12, 0), (.7 + w, Y1 + .20, .42), 'cemento', 'd', .01, parte='extra'); p.cassa(1, (.3, Y1 + .12, 0), (.7 + w, Y1 + .20, .42), 'cemento', 'd', parte='extra')
    spranghe(p, .5, .5 + w, z=.012, fuori=-.05); stanza(p, r); tenda(p, (X[0], Y0, X[1], Y1), lato=.5, quanto=.9); inferriata(p, r); return p
# ---------------------------------------------------------------- balconi (solo palazzi chiusi)
def sasso(p, c, r, st='cemento', parte=0, liv=0):  # calcinaccio a otto facce
    R = p.R; q = np.array([(1, 0, 0), (0, 0, 1), (-1, 0, 0), (0, 0, -1), (0, 1, 0), (0, -.5, 0)], float) * R.uniform(.6, 1.15, (6, 1)) * [r, r * .7, r]; a = R.uniform(0, 6.3); q = q @ giro('y', a).T + c
    for i in range(4):
        for k in (4, 5): A, B, C = q[i], q[(i + 1) % 4], q[k]; n = uni(np.cross(B - A, C - A)); n = n if n @ ((A + B + C) / 3 - q.mean(0)) > 0 else -n; p.metti(liv, [A, B, C], n, [[0, 1, 2]], st, parte=parte)
def ferri(p, P, D, lungo=.35, r=.007, parte=0, giu=.6, liv=(4, 0)):  # tondini che escono dal cemento e si piegano
    R = p.R
    for a, d in zip(np.asarray(P, float), np.broadcast_to(np.asarray(D, float), (len(P), 3))):
        L = lungo * R.uniform(.45, 1.25); s = np.linspace(0, 1, 5); lato = uni(np.cross(d, (0, 1, .01))) * R.uniform(-.35, .35); p.tubo(a + d * (s * L)[:, None] + lato * (s ** 2 * L)[:, None] + np.array([0, -1, 0]) * (s ** 2 * L * giu * R.uniform(-.25, 1.1))[:, None], r, 'ferro', liv, False, parte=parte)
def ringhiera(p, Q, h=1., passo=.125, parte='grata', y=0., ricci=False, legno=False, spento=False, sotto=.09):  # ringhiera lungo la spezzata Q di punti (x, z) o (x, y, z); spento = si vede quando il bit e' spento
    k = PARTI[parte] + (NO if spento else 0) if isinstance(parte, str) else parte; Q = np.array([(q[0], y, q[1]) if len(q) == 2 else q for q in Q], float); up = np.array([0, 1., 0])
    for a, b in zip(Q[:-1], Q[1:]):
        L = np.linalg.norm((b - a)[[0, 2]]); n = max(1, int(round(L / passo))); d = uni((b - a) * [1, 0, 1]); g = np.cross(up, d)
        for q, larg, alt, st in ((h, .024, .022, 'infisso' if legno else 'ferro'), (sotto, .012, .012, 'ferro')):
            for v in (1, -1):
                p.quad((0, 1), a + up * (q - alt) + g * larg * v, b + up * (q - alt) + g * larg * v, b + up * (q + alt) + g * larg * v, a + up * (q + alt) + g * larg * v, st, g * v, parte=k)
            p.quad((0, 1), a + up * (q + alt) + g * larg, b + up * (q + alt) + g * larg, b + up * (q + alt) - g * larg, a + up * (q + alt) - g * larg, st, up, parte=k)
            p.quad(0, a + up * (q - alt) + g * larg, b + up * (q - alt) + g * larg, b + up * (q - alt) - g * larg, a + up * (q - alt) - g * larg, st, -up, parte=k)
        for i in range(n + 1):
            c = a + (b - a) * i / n; r = .016 if i in (0, n) else .007
            if ricci and 0 < i < n: s = np.linspace(0, 1, 6); p.tubo(c + up * (sotto + (h - sotto) * s)[:, None] + g * (.10 * np.sin(s * 3.14) * (1 - s) * 1.6)[:, None], r, 'ferro', (3, 0), False, parte=k)
            else: p.tubo([c, c + up * h], r, 'ferro', (4, 0), False, parte=k)
            if i % 2 == 0: p.quad(1, c - d * r, c + d * r, c + d * r + up * h, c - d * r + up * h, 'ferro', g, parte=k)
            if ricci and i < n and i % 2 == 0: m = c + (b - a) / n; a_ = np.linspace(0, 6.28 * 1.2, 8); rr = np.linspace(.055, .012, 8); p.tubo([m + up * (h * .62) + d * rr[j] * math.cos(a_[j]) + up * rr[j] * math.sin(a_[j]) + g * .08 for j in range(8)], .006, 'ferro', (3, 0), False, parte=k)
def soletta(p, x0, x1, fuori, su=.02, spess=.19, st='cornice', pavi='pavPiastrelle', taglio=None):  # soletta del balcone, sana o con lo spigolo rotto
    k = PARTI['rotto'] + NO; p.cassa((0, 1), (x0, su - spess, 0), (x1, su - .015, fuori), st, 'dt', parte=k); p.quad((0, 1), (x0, su, fuori), (x1, su, fuori), (x1, su, 0), (x0, su, 0), pavi, (0, 1, 0), parte=k); p.cassa((0, 1), (x0 - .02, su - .05, 0), (x1 + .02, su, fuori + .025), st, 'dt', parte=k)
    R = p.R; t = taglio or .75; n = 7; s = np.linspace(0, 1, n); T = np.stack([x1 - t * s + .10 * R.uniform(-1, 1, n) * np.sin(s * 3.14), fuori * (.30 + .70 * s) + .10 * R.uniform(-1, 1, n) * np.sin(s * 3.14)], 1); T[0, 0] = x1; T[-1, 1] = fuori; an = [(x0, 0), (x1, 0), *map(tuple, T), (x0, fuori)]; F = triangoli([an]); A = np.array(an)
    for q, v, m in ((su, 1, pavi), (su - spess, -1, st)): p.metti((0, 1), np.stack([A[:, 0], A[:, 0] * 0 + q, A[:, 1]], 1), (0, v, 0), F, m, parte='rotto')
    for a, b in zip(A, np.roll(A, -1, 0)):
        if a[1] == 0 and b[1] == 0: continue
        n_ = uni(np.array([-(b - a)[1], 0, (b - a)[0]])); n_ = n_ if n_ @ [(a + b)[0] / 2 - (x0 + x1) / 2 + .2, 0, (a + b)[1] / 2 - fuori * .3] > 0 else -n_; dentro = 'cemento' if any(np.allclose(a, q) for q in T) and any(np.allclose(b, q) for q in T) else st; p.quad((0, 1), (a[0], su - spess, a[1]), (b[0], su - spess, b[1]), (b[0], su, b[1]), (a[0], su, a[1]), dentro, n_, parte='rotto')
    P = [(T[i, 0] - .03, su - spess * .55, T[i, 1] - .03) for i in range(1, n - 1)]; ferri(p, P + P[1::2], (.75, 0, .66), .42, parte='rotto'); return T
def portaFin(p, W, r, z=-.15, cornice=False):
    x0, y0, x1, y1 = r; parete(p, W, r); p.cassa((0, 1), (x0, 0, -SP), (x1, .03, .02), 'marmo', 'd'); telaio(p, (x0, .03, x1, y1), z)
def balA(w):
    p = Pezzo('balA%d' % w, 110 + w); W = w + 1; r = (.5, 0, .5 + w, Y1); R = p.R; portaFin(p, W, r); X = np.linspace(.54, .46 + w, w + 1)
    for i in range(w): anta(p, (X[i], .07, X[i + 1], Y1 - .04), righe=0)
    antaDivelta(p, (X[0], .07, X[1], Y1 - .04), -1, 1.2, .05); p.cassa((0, 1), (.5, Y1 - .05, -.09), (.5 + w, Y1, -.02), 'infisso', 'dtlr'); a, b = .53, .47 + w
    stecche(p, a, b, .03, Y1 - .02, -.06, 'giu', ammaccata=.03, passo=.06); stecche(p, a, b, 1.05, Y1 - .02, -.06, 'mezzo', storta=.08); stecche(p, a, b, Y1 - .5, Y1 - .02, -.06, 'storto', storta=.22)
    spranghe(p, .5, .5 + w, (.45, 1.0, 1.55, 2.1), z=.012); stanza(p, (.5, 0, .5 + w, Y1)); tenda(p, (.5, .1, .5 + w, Y1), lato=R.random()); x0, x1, f = .06, W - .06, 1.05; soletta(p, x0, x1, f)
    ringhiera(p, [(x0 + .04, .0), (x0 + .04, f - .04), (x1 - .04, f - .04), (x1 - .04, 0)], y=.02)
    for a, b in (((x0, .02, 0), (x0 + .10, 1.0, f)), ((x1 - .10, .02, 0), (x1, 1.0, f)), ((x0 + .10, .10, f - .10), (x1 - .10, 1.0, f))): p.cassa((0, 1), a, b, 'cornice', 'd', parte='extra')  # parapetto in muratura
    p.cassa((0, 1), (x0 - .03, 1.0, f - .13), (x1 + .03, 1.05, f + .03), 'marmo', parte='extra')
    for z in (.35, .55, .75): p.tubo([(x0 + .1, 1.72, z), ((x0 + x1) / 2, 1.68 - .03 * R.random(), z), (x1 - .1, 1.72, z)], .004, 'ferro', (3, 0), False, parte='cose')  # fili e panni stesi
    for i in range(1 + w): u = x0 + .3 + i * .8 + R.uniform(0, .2); L, hh = R.uniform(.35, .6), R.uniform(.45, .85); v, q = np.meshgrid(np.linspace(0, 1, 5), np.linspace(0, 1, 5), indexing='ij'); p.foglio((0, 1), np.stack([u + q * L, 1.70 - hh * (1 - v), .55 + .03 * np.sin(q * 9 + i) * (1.2 - v)], -1), 'stoffa', True, parte='cose')
    for x in (x0 + .25, x0 + .55): p.tubo([(x, .02, .82), (x, .16, .82), (x, .24, .82)], [.08, .10, .11], 'mattoniRossi', (8, 5), True, parte='cose')
    p.info['scatole'] = [[x0, -.17, 0, x1, .02, f, S['cornice'], 0], [x0, .1, f - .1, x1, 1.03, f, S['cornice'], PARTI['extra']]]; return p
def corniceB(p, r, a, b, basso=True):  # cornice modanata attorno al vano e cappello sopra
    y1 = r[3]; p.gola(0, r, [(0, 0), (0, .035), (.02, .05), (.09, .05), (.10, .03), (.13, .03), (.14, 0)], 'cornice', 'das'); p.gola(1, r, [(0, 0), (0, .045), (.13, .045), (.14, 0)], 'cornice', 'das')
    pr = [(0, y1 + .17), (.04, y1 + .18), (.055, y1 + .23), (.12, y1 + .27), (.13, y1 + .32), (0, y1 + .345)]; p.profilo(0, pr, a, b, 'cornice'); p.profilo(1, [pr[0], pr[2], pr[4], pr[5]], a, b, 'cornice')
def balB(w):
    p = Pezzo('balB%d' % w, 120 + w); W = w + 1; r = (.5, 0, .5 + w, Y1); R = p.R; portaFin(p, W, r, -.17); corniceB(p, r, .31, .69 + w); X = np.linspace(.54, .46 + w, 3)
    for i in range(2): anta(p, (X[i], .07, X[i + 1], Y1 - .04), -.15, .06, righe=3, col=0 if w == 1 else 1)
    antaDivelta(p, (X[1], .07, X[2], Y1 - .04), 1, 1.0, .07, -.15, righe=3); k = 2 * w
    for i in range(k): persiana(p, .5 + i * w / k, .5 + (i + 1) * w / k, .04, Y1 - .01, -.045, 'giu')
    for x in (.02, .515 + w): persiana(p, x, x + .465, .04, Y1 - .01, .052, 'mezzo')
    persiana(p, .02, .485, .04, Y1 - .01, .052, 'storto'); p.T = [(np.eye(3), np.array([-.52 - w, -Y1, 0])), (giro('z', -.16), np.zeros(3)), (giro('y', .5), np.array([.53 + w, Y1 - .07, .07]))]; persiana(p, .515 + w, .98 + w, .04, Y1 - .01, 0, 'storto', retro=True); p.T = None
    spranghe(p, .5, .5 + w, (.45, 1.0, 1.55, 2.1), z=.055); stanza(p, (.5, 0, .5 + w, Y1)); tenda(p, (.5, .1, .5 + w, Y1), lato=R.random()); x0, x1, f = .10, W - .10, .85; soletta(p, x0, x1, f, spess=.15, st='marmo', pavi='marmo', taglio=.55)
    for x in (x0 + .16, x1 - .34): p.profilo((0, 1), [(0, -.62), (.06, -.60), (.11, -.48), (.12, -.38), (.30, -.26), (.62, -.20), (.68, -.13), (0, -.13)], x, x + .18, 'cornice', liscio=True)
    ringhiera(p, [(x0 + .05, .0), (x0 + .05, f - .05), (x1 - .05, f - .05), (x1 - .05, 0)], y=.02, ricci=True)
    for x in (x0 + .3, x1 - .3): p.tubo([(x, .02, f - .2), (x, .17, f - .2), (x, .26, f - .2)], [.09, .11, .12], 'mattoniRossi', (8, 5), True, parte='cose')
    p.info['scatole'] = [[x0, -.15, 0, x1, .02, f, S['cornice'], 0], [x0 + .16, -.5, 0, x1 - .16, -.15, .28, S['cornice'], 0]]; return p

# ---------------------------------------------------------------- piano terra
def serranda(p, x0, x1, y0, y1, z, parte, amm=0., storta=0., buco=None, st='saracinesca'):  # saracinesca: foglio ondulato, ammaccato o sfondato
    R = p.R; n, m = max(3, int((y1 - y0) / .17)), max(4, int((x1 - x0) / .28)); v, u = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij'); sd = R.random() * 9; x = x0 + (x1 - x0) * u; y = y0 + (y1 - y0) * v; q = rum(np.stack([x * .9 + sd, y * .9, x * 0], -1), 1., 3); b = np.sin(u * 3.14) * np.sin(np.clip(v * 1.05, 0, 1) * 3.14) ** .5; zz = z + amm * (q * 1.3 - .35) * b; y = y + storta * (u - .5) * (1 - v)
    G = np.stack([x, y, zz], -1); F = griglia(n, m)
    if buco is not None:
        c = np.array(buco[:2]); r = buco[2]; d = np.hypot(x - c[0], y - c[1]) + .25 * r * rum(np.stack([x * 3 + sd, y * 3, x * 0], -1), 1., 2); G[..., 2] += (buco[3] if len(buco) > 3 else .25) * np.exp(-(np.clip(d - r, 0, 9) / .22) ** 2); D = d.ravel(); F = F[(D[F] > r * .8).any(1)]
    N = normali(G).reshape(-1, 3)
    for s in (1, -1): p.metti(0, G.reshape(-1, 3), N * s, F, st, parte=parte); 
    if buco is None: H1 = G[::max(1, (n - 1)), ::max(1, (m - 1) // 2)]; p.foglio(1, H1, st, parte=parte)
    else: p.metti(1, G.reshape(-1, 3), N, F, st, parte=parte)
    t = storta * .5; p.metti((0, 1), [(x0, y0 - .05 - t, z + .02), (x1, y0 - .05 + t, z + .02), (x1, y0 + .03 + t, z + .02), (x0, y0 + .03 - t, z + .02)], (0, 0, 1), [[0, 1, 2], [0, 2, 3]], 'ferro', parte=parte)
def vetrina(w):
    p = Pezzo('vetrina%d' % w, 130 + w); W = w + 1; r = (.5, .35, .5 + w, 2.7); R = p.R; parete(p, W, r); m = 3 if w == 5 else 2; X = np.linspace(.5, .5 + w, m + 1); z = -.13
    p.cassa(0, (.06, -.5, 0), (W - .06, .33, .03), 'marmo', 'db', .006); p.cassa(1, (.06, -.5, 0), (W - .06, .33, .03), 'marmo', 'db'); p.cassa((0, 1), (.44, .33, -SP), (.56 + w, .37, .06), 'marmo', 'd')
    for x in (.18, W - .44): p.cassa((0, 1), (x, .33, 0), (x + .26, 2.74, .035), 'marmo', 'db')
    telaio(p, r, z, .05, .08)
    for x in X[1:-1]: p.cassa((0, 1), (x - .03, .35, z - .07), (x + .03, 2.7, z + .01), 'infisso', 'dtb', parte='telaio')
    p.cassa((0, 1), (.55, 2.12, z - .05), (.45 + w, 2.17, z + .005), 'infisso', 'dlr', parte='telaio'); k = m // 2; p.cassa((0, 1), (X[k] + .03, .40, z - .05), (X[k + 1] - .03, .72, z), 'infisso', 'd', parte='telaio'); p.tubo([(X[k + 1] - .14, .95, z + .01), (X[k + 1] - .14, 1.0, z + .06), (X[k + 1] - .14, 1.4, z + .06), (X[k + 1] - .14, 1.45, z + .01)], .012, 'ferro', (5, 0), parte='telaio')
    for i in range(m):
        a, b = X[i] + .035, X[i + 1] - .035
        for y0, y1, resta in ((.72 if i == k else .40, 2.12, .5), (2.17, 2.65, .75)): p.quad((0, 1), (a, y0, z - .02), (b, y0, z - .02), (b, y1, z - .02), (a, y1, z - .02), 'vetro', parte='vetri'); vetroRotto(p, (a, y0, b, y1), z - .016, resta, (0, 1), fondo=(.10, .35), punta=(.25, .75))
    for x in (.5, .465 + w): p.cassa(0, (x, .35, -.06), (x + .035, 2.7, 0), 'ferro', 'dtb')
    serranda(p, .53, .47 + w, .40, 2.68, -.03, 'giu', .05); serranda(p, .53, .47 + w, 1.55, 2.68, -.03, 'mezzo', .06, .22); serranda(p, .53, .47 + w, .40, 2.68, -.03, 'storto', .20, 0, (.5 + w * R.uniform(.35, .6), 1.25, .62, .30))
    p.cassa(0, (.34, 2.78, 0), (W - .34, 3.24, .14), 'insegna', 'd', .01, parte='cose'); p.cassa(1, (.34, 2.78, 0), (W - .34, 3.24, .14), 'insegna', 'd', parte='cose')
    p.T = [(np.eye(3), np.array([-.4, -3.2, 0])), (giro('z', -.20 if w == 5 else -.3), np.zeros(3)), (np.eye(3), np.array([.4, 3.2, .03]))]; p.cassa((0, 1), (.34, 2.78, 0), (W - .34, 3.24, .14), 'insegna', parte='rotto'); p.T = None
    for x in (.55, W / 2, W - .55): p.tubo([(x, 2.72, .02), (x, 2.45, .95)], .014, 'ferro', (5, 3), parte='extra'); p.tubo([(x, 2.05, .02), (x, 2.45, .95)], .010, 'ferro', (4, 0), parte='extra')
    p.tubo([(.55, 2.45, .95), (W - .55, 2.45, .95)], .016, 'ferro', (5, 3), parte='extra'); L = W - 1.1; v, u = np.meshgrid(np.linspace(0, 1, 7), np.linspace(0, 1, 12), indexing='ij'); q = rum(np.stack([u * L * 1.1 + 3, v * 2, u * 0], -1), 1., 3); G = np.stack([.55 + u * L, 2.73 - .28 * v - .16 * np.sin(v * 3.14) * (.4 + .6 * np.abs(np.sin(u * 3.14 * 2))), .02 + .95 * v], -1); F = griglia(7, 12); D = (q + .35 * v).ravel(); F = F[(D[F] < .33).any(1)]; N = normali(G).reshape(-1, 3)
    for s in (1, -1): p.metti((0, 1), G.reshape(-1, 3), N * s, F, 'stoffa', parte='extra')
    spranghe(p, .5, .5 + w, (.8, 1.25, 1.7, 2.2), larg=.20, z=.04, fuori=.05); stanza(p, r); return p
def battente(p, r, z, st='stecche', quadri=3, parte='ante'):  # anta di legno con le specchiature
    x0, y0, x1, y1 = r; Y = np.linspace(y0 + .08, y1 - .08, quadri + 1); b = .09; buchi = [(x0 + b, Y[i] + .04, x1 - b, Y[i + 1] - .04) for i in range(quadri)]; p.piana(0, [[(x0, y0), (x1, y0), (x1, y1), (x0, y1)]] + [[(a, c), (a, d), (b_, d), (b_, c)] for a, c, b_, d in buchi], z, st, parte=parte); p.piana(1, [[(x0, y0), (x1, y0), (x1, y1), (x0, y1)]], z, st, parte=parte)
    for q in buchi: p.gola(0, q, [(-.05, z - .008), (-.035, z - .025), (-.012, z - .025), (0, z)], st, parte=parte); a, c, b_, d = q; p.quad(0, (a + .05, c + .05, z - .008), (b_ - .05, c + .05, z - .008), (b_ - .05, d - .05, z - .008), (a + .05, d - .05, z - .008), st, parte=parte)
    for x, n in ((x0, -1), (x1, 1)): p.quad(0, (x, y0, z), (x, y0, z - .05), (x, y1, z - .05), (x, y1, z), st, (n, 0, 0), parte=parte)
def portoneA():
    p = Pezzo('portoneA', 141); W = 3; r = (.5, 0, 2.5, 2.5); parete(p, W, r); z = -.17; p.gola(0, r, [(0, 0), (0, .03), (.30, .03), (.30, 0)], 'marmo', 'das'); p.gola(1, r, [(0, .03), (.30, .03), (.30, 0)], 'marmo', 'das'); p.cassa((0, 1), (.2, -.5, 0), (2.8, .012, .42), 'marmo', 'd'); telaio(p, r, z, .06, .07); p.cassa((0, 1), (.56, 2.10, z - .05), (2.44, 2.16, z + .005), 'infisso', 'dlr', parte='telaio'); p.quad((0, 1), (.56, 2.16, z - .02), (2.44, 2.16, z - .02), (2.44, 2.44, z - .02), (.56, 2.44, z - .02), 'vetro', parte='vetri'); vetroRotto(p, (.56, 2.16, 2.44, 2.44), z - .016)
    for a, b in ((.56, 1.5), (1.5, 2.44)): anta(p, (a, .03, b, 2.10), z + .01, .09, righe=0); p.cassa((0, 1), (a + .09, .12, z - .03), (b - .09, .42, z - .002), 'infisso', 'd', parte='ante')
    for x in (1.42, 1.58): p.tubo([(x, .85, z + .02), (x, .90, z + .07), (x, 1.35, z + .07), (x, 1.40, z + .02)], .012, 'ferro', (5, 0), parte='ante')
    antaDivelta(p, (1.5, .03, 2.44, 2.10), 1, 1.1, .05, z + .01, largo=.09); p.cassa(0, (2.62, 1.10, .03), (2.76, 1.55, .055), 'ferro', 'd', .004); spranghe(p, .5, 2.5, (.5, 1.1, 1.7), z=.05); stanza(p, r)
    p.cassa(0, (.15, 2.86, 0), (2.85, 3.0, 1.0), 'cornice', 'd', .012, parte=PARTI['rotto'] + NO); p.cassa(1, (.15, 2.86, 0), (2.85, 3.0, 1.0), 'cornice', 'd', parte=PARTI['rotto'] + NO); T = scheggiato(p.R, (1.2, .3), (1.05, .62), 11, .16); T[:, 1] = np.clip(T[:, 1], 0, .95); a = np.array(T); F = triangoli([a])
    for q, v in ((3.0, 1), (2.86, -1)): p.metti((0, 1), np.stack([a[:, 0], a[:, 0] * 0 + q, a[:, 1]], 1), (0, v, 0), F, 'cemento', parte='rotto')
    for A, B in zip(a, np.roll(a, -1, 0)): n = uni(np.array([(B - A)[1], 0, -(B - A)[0]])); p.quad((0, 1), (A[0], 2.86, A[1]), (B[0], 2.86, B[1]), (B[0], 3.0, B[1]), (A[0], 3.0, A[1]), 'cemento', n, parte='rotto')
    ferri(p, [(x, 2.93, .85) for x in (.6, .9, 1.25, 1.6)], (0, 0, 1), .4, parte='rotto'); p.info['scatole'] = [[.15, 2.86, 0, 2.85, 3.0, 1.0, S['cornice'], 0]]; return p
def arco(x0, x1, yi, fr, n=9): L = (x1 - x0) / 2; Rg = (L * L + fr * fr) / (2 * fr); cx, cy = (x0 + x1) / 2, yi + fr - Rg; am = math.asin(min(1, L / Rg)) if fr <= L else math.pi - math.asin(L / Rg); t = np.linspace(-am, am, n); return [(cx + Rg * math.sin(a), cy + Rg * math.cos(a)) for a in t], (cx, cy, Rg, am)
def portoneB():  # portale di pietra ad arco con i battenti di legno
    p = Pezzo('portoneB', 142); W = 3; A, (cx, cy, Rg, am) = arco(.6, 2.4, 1.95, .8, 11); A1 = [A[0], A[3], A[5], A[7], A[10]]; R = p.R; z = -.20
    for l, q in ((0, A), (1, A1)): p.piana(l, [[(0, 0), (.6, 0), *q, (2.4, 0), (W, 0), (W, H), (0, H)]], 0, 'muro'); p.fianchi(l, [(.6, 0), *q, (2.4, 0)], -SP, .05, 'cornice', True)
    for i in range(6):  # conci alternati
        for s in (0, 1): L = .42 if i % 2 else .30; a, b = (.6 - L, .6) if s == 0 else (2.4, 2.4 + L); p.cassa((0, 1), (a, i * .325 + .008, 0), (b, (i + 1) * .325 - .008, .05), 'cornice', 'd', .012)
    for i in range(9):
        a0, a1 = -am + 2 * am * (i + .03) / 9, -am + 2 * am * (i + .97) / 9; f = .055 if i != 4 else .10; e = .36 if i != 4 else .46; q = [(cx + (Rg + d) * math.sin(a), cy + (Rg + d) * math.cos(a)) for a, d in ((a0, 0), (a1, 0), (a1, e), (a0, e))]; p.piana((0, 1), [q], f, 'cornice'); p.fianchi((0, 1), q, 0, f, 'cornice', False)
    p.cassa((0, 1), (.2, -.5, 0), (2.8, .012, .35), 'marmo', 'd')
    for a, b in ((.62, 1.495), (1.505, 2.38)): battente(p, (a, .02, b, 1.95), z, quadri=3)
    p.cassa((0, 1), (.6, 1.95, z - .04), (2.4, 2.03, z + .04), 'stecche', 'dlr', parte='telaio'); [p.piana(l, [[(.6, 2.0), (2.4, 2.0), *q[::-1]]], z - .03, 'vetro', parte='vetri') for l, q in ((0, A), (1, A1))]
    for a in np.linspace(-am * .82, am * .82, 7): p.tubo([(cx, 2.03, z + .01), (cx + (Rg - .02) * math.sin(a), cy + (Rg - .02) * math.cos(a), z + .01)], .011, 'ferro', (4, 3), False)
    for x in (1.38, 1.62): a = np.linspace(0, 6.28, 9); p.tubo([(x + .05 * math.sin(k), 1.02 + .05 * math.cos(k), z + .03) for k in a], .009, 'ferro', (4, 0), False, parte='ante')
    p.T = [(np.eye(3), np.array([-2.38, 0, -z])), (giro('z', .05), np.zeros(3)), (giro('y', -1.0), np.array([2.36, .0, z]))]; battente(p, (1.505, .02, 2.38, 1.95), z, quadri=3, parte='antaRotta'); p.quad((0, 1), (1.505, .02, z - .05), (2.38, .02, z - .05), (2.38, 1.95, z - .05), (1.505, 1.95, z - .05), 'stecche', (0, 0, -1), parte='antaRotta'); p.T = None
    spranghe(p, .6, 2.4, (.5, 1.1, 1.7), z=.055); [p.piana(l, [[(.6, 0), *q, (2.4, 0)]], -SP, 'stanza', parte='stanza') for l, q in ((0, A), (1, A1))]; return p
def servizio():
    p = Pezzo('servizio', 143); r = (.5, 0, 1.5, 2.1); parete(p, 2, r); z = -.12; telaio(p, r, z, .05, .05); p.cassa((0, 1), (.4, -.5, 0), (1.6, .015, .30), 'cemento', 'd')
    def foglia(parte): p.piana((0, 1), [[(.55, .02), (1.45, .02), (1.45, 2.05), (.55, 2.05)]], z - .01, 'lamiera', parte=parte); p.gola(0, (.60, .12, 1.40, 1.98), [(-.02, z - .002), (0, z - .01)], 'lamiera', parte=parte); p.cassa(0, (1.28, .95, z - .01), (1.36, 1.15, z + .015), 'ferro', 'd', parte=parte); p.tubo([(1.32, 1.05, z), (1.32, 1.05, z + .05), (1.20, 1.05, z + .055)], .010, 'ferro', (5, 0), parte=parte)
    foglia('ante'); p.T = [(np.eye(3), np.array([-.55, 0, -z])), (giro('z', -.07), np.zeros(3)), (giro('y', -1.2), np.array([.55, .03, z]))]; foglia('antaRotta'); p.quad((0, 1), (.55, .02, z - .04), (1.45, .02, z - .04), (1.45, 2.05, z - .04), (.55, 2.05, z - .04), 'lamiera', (0, 0, -1), parte='antaRotta'); p.T = None
    for i in range(6): y = 2.36 + i * .05; p.metti(0, [(.75, y, .008), (1.25, y, .008), (1.25, y + .045, .03), (.75, y + .045, .03)], uni((0, -.4, 1)), [[0, 1, 2], [0, 2, 3]], 'ferro')
    p.quad(1, (.75, 2.36, .02), (1.25, 2.36, .02), (1.25, 2.66, .02), (.75, 2.66, .02), 'ferro'); spranghe(p, .5, 1.5, (.5, 1.1, 1.6)); stanza(p, r); return p
def porta2():  # porta di ferro a due battenti sul tetto dei palazzi visitabili: il vano resta sempre libero
    p = Pezzo('porta2', 146); W = 3; r = (.5, 0, 2.5, 2.1); parete(p, W, r); z = -.12; telaio(p, r, z, .05, .05); p.cassa((0, 1), (.4, -.08, 0), (2.6, .015, .30), 'cemento', 'd')
    def foglia(parte, c):  # c = cardine; il battente si apre verso fuori
        s = 1 if c < 1.5 else -1; a, b = sorted((c, c + s * .94)); q = c + s * .82
        for v, d in ((1, 0), (-1, -.04)): p.quad((0, 1), (a, .02, z + d), (b, .02, z + d), (b, 2.05, z + d), (a, 2.05, z + d), 'lamiera', (0, 0, v), parte=parte)
        for x, n in ((a, -1), (b, 1)): p.quad((0, 1), (x, .02, z - .04), (x, .02, z), (x, 2.05, z), (x, 2.05, z - .04), 'lamiera', (n, 0, 0), parte=parte)
        p.gola(0, (a + .06, .12, b - .06, 1.98), [(-.02, z + .009), (0, z)], 'lamiera', parte=parte); p.cassa(0, (q - .04, .95, z), (q + .04, 1.15, z + .02), 'ferro', 'd', parte=parte); p.tubo([(q, 1.05, z + .01), (q, 1.05, z + .06), (q - s * .12, 1.05, z + .065)], .010, 'ferro', (5, 0), parte=parte)
    for parte, c, a, storta in (('ante', .55, -1.95, 0.), ('antaRotta', 2.45, 1.30, .06)): p.T = [(np.eye(3), np.array([-c, 0, -z])), (giro('z', storta), np.zeros(3)), (giro('y', a), np.array([c, .02 * (storta > 0), z]))]; foglia(parte, c)
    p.T = None; stanza(p, r); return p
def rimessa(w, y1, nome, st):  # serranda di un box o di un capannone
    p = Pezzo(nome, 144 + w); W = w + 1; r = (.5, 0, .5 + w, y1); parete(p, W, r); p.cassa((0, 1), (.34, 0, 0), (.5, y1 + .16, .03), 'cornice', 'db'); p.cassa((0, 1), (.5 + w, 0, 0), (.66 + w, y1 + .16, .03), 'cornice', 'db'); p.cassa((0, 1), (.5, y1, 0), (.5 + w, y1 + .16, .03), 'cornice', 'dlr'); p.cassa((0, 1), (.3, -.5, 0), (.7 + w, .012, .25), 'cemento', 'd')
    for x in (.5, .45 + w): p.cassa((0, 1), (x, 0, -.10), (x + .05, y1, -.02), 'ferro', 'dtb')
    serranda(p, .53, .47 + w, .06, y1 - .02, -.06, 'giu', .07, st=st); serranda(p, .53, .47 + w, y1 * .55, y1 - .02, -.06, 'mezzo', .08, .16, st=st); serranda(p, .53, .47 + w, .06, y1 - .02, -.06, 'storto', .30, 0, (.5 + w * .45, 1.05, .7, .4), st); stanza(p, r); return p
def ingresso(w):  # ingresso sempre aperto dei palazzi visitabili: telaio, sopraluce rotto, pensilina
    p = Pezzo('ingresso%d' % w, 150 + w); W = w + 1; r = (.5, 0, .5 + w, 2.5); R = p.R; parete(p, W, r); p.gola(0, r, [(0, 0), (0, .035), (.26, .035), (.26, 0)], 'marmo', 'das'); p.gola(1, r, [(0, .035), (.26, .035), (.26, 0)], 'marmo', 'das'); z = -.14; p.gola((0, 1), r, [(-.05, z - .06), (-.05, z), (0, z)], 'infisso', 'das', parte='telaio'); p.cassa((0, 1), (.55, 2.24, z - .05), (.45 + w, 2.29, z), 'infisso', 'dlr', parte='telaio'); X = np.linspace(.55, .45 + w, w + 1)
    for i in range(w): vetroRotto(p, (X[i], 2.29, X[i + 1], 2.45), z - .02, .6)
    for x in X[1:-1]: p.cassa(0, (x - .02, 2.29, z - .05), (x + .02, 2.45, z), 'infisso', 'dtb', parte='telaio')
    for y in (.28, 1.05, 1.85): p.cassa(0, (.55, y - .06, z - .03), (.575, y + .06, z + .02), 'ferro', 'l'); p.cassa(0, (.425 + w, y - .06, z - .03), (.45 + w, y + .06, z + .02), 'ferro', 'r')
    x0, x1, f = .12, W - .12, 1.15; p.cassa(0, (x0, 2.84, 0), (x1, 3.0, f), 'cornice', 'd', .012, parte=PARTI['rotto'] + NO); p.cassa(1, (x0, 2.84, 0), (x1, 3.0, f), 'cornice', 'd', parte=PARTI['rotto'] + NO); T = np.array([(x0, 0), (x1, 0), (x1, f * .45), (x1 - .35, f * .62), (x1 - .5, f * .9), (x0 + w * .45, f), (x0, f)]); T[2:5] += R.uniform(-.08, .08, (3, 2)); F = triangoli([T])
    for q, v in ((3.0, 1), (2.84, -1)): p.metti((0, 1), np.stack([T[:, 0], T[:, 0] * 0 + q, T[:, 1]], 1), (0, v, 0), F, 'cornice', parte='rotto')
    for A, B in list(zip(T, np.roll(T, -1, 0)))[1:]: n = uni(np.array([(B - A)[1], 0, -(B - A)[0]])); p.quad((0, 1), (A[0], 2.84, A[1]), (B[0], 2.84, B[1]), (B[0], 3.0, B[1]), (A[0], 3.0, A[1]), 'cemento', n, parte='rotto')
    ferri(p, [(x1 - .05, 2.92, f * .5), (x1 - .25, 2.92, f * .58), (x1 - .42, 2.92, f * .75), (x1 - .5, 2.92, f * .85)], (.7, 0, .7), .45, parte='rotto'); p.info['scatole'] = [[x0, 2.84, 0, x1, 3.0, f, S['cornice'], 0]]; return p
def vetrocemento():  # striscia di mattoni di vetro davanti alle scale
    p = Pezzo('vetrocemento', 160); r = (.5, .12, 2.5, H - .12); R = p.R; parete(p, 3, r); n, m = 10, 15; dx, dy = 2 / n, (H - .24) / m; p.quad((0, 1), (.5, .12, -.10), (2.5, .12, -.10), (2.5, H - .12, -.10), (.5, H - .12, -.10), 'cemento'); c = np.array([R.uniform(.9, 2.1), R.uniform(.8, 2.5)])
    for i in range(n):
        for j in range(m):
            q = (.5 + i * dx + .012, .12 + j * dy + .012, .5 + (i + 1) * dx - .012, .12 + (j + 1) * dy - .012); d = math.hypot(q[0] + dx / 2 - c[0], q[1] + dy / 2 - c[1]); v = R.random() < .05 + .85 * (d < .55); z = -.085 if not v else -.098
            p.quad((0, 1), (q[0], q[1], z), (q[2], q[1], z), (q[2], q[3], z), (q[0], q[3], z), 'buio' if v else 'vetro', parte=0)
    return p

# ---------------------------------------------------------------- pezzi lunghi: si ripetono ogni 3 m
L3 = 3.
def lineare(nome, seme, pr, st, pochi, extra=None, L=L3): p = Pezzo(nome, seme); p.profilo(0, pr, 0, L, st); p.profilo(1, pochi, 0, L, st); extra and extra(p); P = np.array(pochi); p.info['scatole'] = [[0, float(P[:, 1].min()), 0, L, float(P[:, 1].max()), float(P[:, 0].max()), S[st], 0]]; return p
def zoccolo():
    p = Pezzo('zoccolo', 170); R = p.R; h = .72; X = [0, .75, 1.5, 2.25, 3.]
    for a, b in zip(X, X[1:]): p.cassa(0, (a + .004, -.7, 0), (b - .004, h + R.uniform(-.003, .003), .045), 'cornice', 'db', .008)
    p.cassa(1, (0, -.7, 0), (L3, h, .045), 'cornice', 'db'); p.info['scatole'] = [[0, -.7, 0, L3, h, .045, S['cornice'], 0]]; return p
fasciaA = lambda: lineare('fasciaA', 171, [(0, -.15), (.055, -.14), (.055, .10), (.045, .11), (0, .13)], 'cornice', [(0, -.15), (.055, -.14), (.055, .11), (0, .13)])
fasciaB = lambda: lineare('fasciaB', 172, [(0, -.26), (.03, -.25), (.035, -.18), (.055, -.16), (.06, -.05), (.10, -.01), (.12, .02), (.12, .06), (.14, .065), (.14, .095), (0, .13)], 'cornice', [(0, -.26), (.055, -.2), (.12, .0), (.14, .095), (0, .13)])
def mattonato(p, y, passo, largo, alto, fuori, st='mattoniRossi', liv=0):
    n = int(round(L3 / passo))
    for i in range(n): p.cassa(liv, (i * passo + (passo - largo) / 2, y, 0), (i * passo + (passo + largo) / 2, y + alto, fuori), st, 'dt')
fasciaC = lambda: lineare('fasciaC', 173, [(0, .02), (.05, .02), (.05, .15), (0, .16)], 'mattoniRossi', [(0, -.10), (.05, -.10), (.05, .15), (0, .16)], lambda p: mattonato(p, -.10, .25, .12, .12, .045))
def cornA():  # gronda di cemento con il canale
    def e(p):
        c = [(.55 + .075 * math.sin(a), .02 - .075 * math.cos(a)) for a in np.linspace(-1.5, 1.6, 7)]
        for v in (1, -1): q = c if v > 0 else c[::-1]; p.profilo(0, q, 0, L3, 'ferro', '')
        for x in (.5, 1.5, 2.5): p.cassa(0, (x, -.06, .46), (x + .03, .03, .63), 'ferro', 'd')
    return lineare('cornA', 174, [(0, -.16), (.42, -.12), (.48, -.12), (.50, -.10), (.50, .02), (0, .06)], 'cornice', [(0, -.16), (.50, -.12), (.62, -.05), (.62, .02), (0, .06)], e)
def cornB():  # cornicione d'epoca: dentelli e mensole
    pr = [(0, -.72), (.03, -.71), (.035, -.60), (.06, -.57), (.07, -.38), (.12, -.34), (.13, -.22), (.52, -.20), (.53, -.12), (.56, -.10), (.60, -.03), (.62, .03), (.62, .07), (0, .14)]
    def e(p):
        for i in range(4): x = .15 + i * .75; p.profilo((0, 1), [(.12, -.50), (.16, -.49), (.20, -.38), (.40, -.29), (.44, -.21), (.12, -.21)], x, x + .22, 'cornice', liscio=True)
        for i in range(20): p.cassa(0, (i * .15 + .03, -.55, .06), (i * .15 + .12, -.44, .105), 'cornice', 'd')
    return lineare('cornB', 175, pr, 'cornice', [(0, -.72), (.07, -.55), (.13, -.22), (.52, -.20), (.62, .03), (.62, .07), (0, .14)], e)
def cornC():  # mattoni a sbalzo
    def e(p): mattonato(p, -.42, .25, .12, .14, .06); mattonato(p, -.28, .25, .125, .12, .12)
    return lineare('cornC', 176, [(0, -.50), (.03, -.50), (.03, -.42), (.06, -.42), (.06, -.28), (.10, -.16), (.16, -.16), (.16, -.08), (.21, -.08), (.21, .0), (.25, .0), (.25, .08), (0, .13)], 'mattoniRossi', [(0, -.50), (.05, -.42), (.10, -.16), (.21, -.08), (.25, .08), (0, .13)], e)
cornD = lambda: lineare('cornD', 177, [(0, -.12), (.035, -.13), (.03, -.02), (.045, .0), (.045, .05), (0, .07)], 'lamiera', [(0, -.12), (.035, -.13), (.045, .05), (0, .07)])
def parapetto():  # muretto del tetto: y = 0 e' il piano del tetto, la faccia esterna e' a filo del muro
    p = Pezzo('parapetto', 178); R = p.R; h, s = .95, .22; k = PARTI['rotto'] + NO; r = PARTI['rotto']
    for z, v in ((0, 1), (-s, -1)): p.quad((0, 1), (0, 0, z), (L3, 0, z), (L3, h, z), (0, h, z), 'muro', (0, 0, v), parte=k)
    p.profilo((0, 1), [(-s - .04, h - .0), (.04, h), (.045, h + .05), (-s - .045, h + .05), (-s - .04, h)][::1], 0, L3, 'cornice', '', parte=k); x = np.array([0, .28, .55, .78, 1.02, 1.3, 1.62, 1.9, 2.15, 2.42, 2.7, 3.]); y = np.array([h, h, .80, .62, .30, .22, .16, .30, .55, .60, h, h]); y[2:10] += R.uniform(-.07, .07, 8); an = [(0, 0), (L3, 0), *zip(x[::-1], y[::-1])]
    for z, v in ((0, 1), (-s, -1)): p.piana((0, 1), [an], z, 'muro', v, parte=r)
    for i in range(1, 10): a, b = (x[i], y[i]), (x[i + 1], y[i + 1]); n = uni(np.array([-(b[1] - a[1]), b[0] - a[0], 0])); p.quad((0, 1), (*a, 0), (*b, 0), (*b, -s), (*a, -s), 'mattoniRotti', n, parte=r)
    for a, b in ((0, .28), (2.7, 3.)): p.profilo((0, 1), [(-s - .04, h), (.04, h), (.045, h + .05), (-s - .045, h + .05), (-s - .04, h)], a, b, 'cornice', parte=r)
    p.info['scatole'] = [[0, 0, -s, L3, h + .05, .03, S['muro'], 0]]; return p
def ringTetto(): p = Pezzo('ringTetto', 179); ringhiera(p, [(0, -.1), (1.5, -.1), (3., -.1)], h=.95, parte=0, passo=.14); return p
def angolo(tipo):  # spigolo del palazzo, alto un piano: a sinistra dell'origine la faccia z = 0, dietro la faccia x = 0
    p = Pezzo('angolo' + tipo, 180 + ord(tipo) % 7)
    if tipo == 'B':
        n = 8; h = H / n
        for i in range(n): a, b = (.44, .28) if i % 2 else (.28, .44); p.cassa((0, 1), (-a, i * h + .010, -b), (.045, (i + 1) * h - .010, .045), 'cornice', 'bt' if False else '', .014)
    else: p.cassa((0, 1), (-.52, 0, -.52), (.06, H, .06), 'muro', 'bt', .0); p.cassa((0, 1), (-.54, -.13, -.54), (.075, .13, .075), 'cornice', '')
    p.info['scatole'] = [[-.44, 0, -.44, .045, H, .045, S['cornice' if tipo == 'B' else 'muro'], 0]]; return p
def lesena(): p = Pezzo('lesena', 188); p.cassa((0, 1), (0, 0, 0), (.5, H, .06), 'muro', 'dbt'); p.info['scatole'] = [[0, 0, 0, .5, H, .06, S['muro'], 0]]; return p
def pluviale():
    p = Pezzo('pluviale', 189); k = PARTI['rotto'] + NO; x, z = 0, .09; p.tubo([(x, 0, z), (x, H, z)], .05, 'ferro', (8, 4), False, parte=k); p.tubo([(x, H, z), (x, 1.9, z), (x + .02, 1.6, z + .02), (x + .10, 1.35, z + .10)], .05, 'ferro', (8, 4), True, parte='rotto')
    for y in (.5, 1.65, 2.8): p.tubo([(x, y - .02, z), (x, y + .02, z)], .062, 'ferro', (8, 0), True, parte=0 if y > 1.7 else k); p.cassa(0, (x - .015, y - .012, 0), (x + .015, y + .012, .05), 'ferro', 'df', parte=0 if y > 1.7 else k)
    return p

# ---------------------------------------------------------------- tetti
def casotto():  # uscita sul tetto di un palazzo chiuso, 4 x 4 m
    p = Pezzo('casotto', 200); L, h = 4., 2.7; r = (1.5, 0, 2.5, 2.05); p.piana((0, 1), [[(0, 0), (1.5, 0), (1.5, 2.05), (2.5, 2.05), (2.5, 0), (L, 0), (L, h), (0, h)]], 0, 'muro'); p.gola((0, 1), r, [(0, -.2), (0, 0)], 'muro', 'das')
    for a, b, n in (((L, 0, 0), (L, 0, -L), (1, 0, 0)), ((L, 0, -L), (0, 0, -L), (0, 0, -1)), ((0, 0, -L), (0, 0, 0), (-1, 0, 0))): p.quad((0, 1), a, b, (b[0], h, b[2]), (a[0], h, a[2]), 'muro', n)
    p.cassa(0, (-.18, h, -L - .18), (L + .18, h + .16, .30), 'cornice', '', .015); p.cassa(1, (-.18, h, -L - .18), (L + .18, h + .16, .30), 'cornice'); p.piana((0, 1), [[(1.5, 0), (2.5, 0), (2.5, 2.05), (1.5, 2.05)]], -.2, 'buio'); p.piana((0, 1), [[(1.54, .02), (2.46, .02), (2.46, 2.02), (1.54, 2.02)]], -.12, 'lamiera', parte='ante')
    p.T = [(np.eye(3), np.array([-1.5, 0, .1])), (giro('y', -1.3), np.array([1.5, .02, -.02]))]; [p.quad((0, 1), (1.5, 0, -.1), (2.45, 0, -.1), (2.45, 2.0, -.1), (1.5, 2.0, -.1), 'lamiera', (0, 0, v), parte='antaRotta') for v in (1, -1)]; p.T = None; p.tubo([(3.4, h + .1, -1), (3.4, h + .9, -1)], .06, 'ferro', (6, 3)); p.tubo([(3.0, h + .1, -1.6), (3.0, h + .7, -1.6)], .05, 'ferro', (6, 3)); p.info['scatole'] = [[0, 0, -L, L, h + .16, 0, S['muro'], 0]]; return p
def comignolo():
    p = Pezzo('comignolo', 201); p.cassa((0, 1), (0, -.1, -.55), (1.1, 1.5, 0), 'mattoniRossi', 'b'); p.cassa((0, 1), (-.07, 1.5, -.62), (1.17, 1.62, .07), 'cornice', '', 0)
    for x in (.28, .82): p.tubo([(x, 1.62, -.27), (x, 1.95, -.27), (x, 2.0, -.27)], [.13, .11, .14], 'mattoniRossi', (9, 5), True)
    p.info['scatole'] = [[0, -.1, -.55, 1.1, 1.62, 0, S['mattoniRossi'], 0]]; return p
def aria():  # macchina dell'aria con ventole e condotta
    p = Pezzo('aria', 202); p.cassa(0, (0, .15, -1.1), (2.4, 1.35, 0), 'lamiera', 'b', .02); p.cassa(1, (0, .15, -1.1), (2.4, 1.35, 0), 'lamiera', 'b'); [p.cassa((0, 1), (x, 0, -1.1), (x + .12, .15, 0), 'ferro', 'b') for x in (.2, 2.08)]
    for x in (.62, 1.78): a = np.linspace(0, 6.2832, 15); q = [(x + .42 * math.cos(k), .75 + .42 * math.sin(k)) for k in a[:-1]]; p.piana((0, 1), [q], .006, 'buio'); [p.tubo([(x + rr * math.cos(k), .75 + rr * math.sin(k), .02) for k in a], .008, 'ferro', (3, 0), False) for rr in (.14, .28, .42)]; [p.cassa(0, (x - .42, .74, .015), (x + .42, .76, .025), 'ferro', 'd'), p.cassa(0, (x - .01, .33, .015), (x + .01, 1.17, .025), 'ferro', 'd')]
    p.cassa((0, 1), (2.4, .45, -.85), (4.2, 1.0, -.3), 'lamiera', 'l'); p.cassa((0, 1), (3.65, -.05, -.85), (4.2, .45, -.3), 'lamiera', 'bt'); p.info['scatole'] = [[0, 0, -1.1, 2.4, 1.35, 0, S['lamiera'], 0]]; return p
def serbatoio():
    p = Pezzo('serbatoio', 203); n = 14; a = np.linspace(0, 2 * math.pi, n + 1); q = lambda r, y: [(1.3 + r * math.cos(k), y, -1.3 + r * math.sin(k)) for k in a[:-1]]
    p.tubo([(1.3, 1.6, -1.3), (1.3, 3.7, -1.3)], 1.15, 'ruggine', (18, 9), True); p.tubo([(1.3, 3.7, -1.3), (1.3, 4.1, -1.3)], [1.2, .1], 'ruggine', (18, 9), False); [p.tubo([(1.3, y, -1.3), (1.3, y + .05, -1.3)], 1.18, 'ferro', (18, 0), False) for y in (1.9, 2.6, 3.3)]
    for x in (.45, 2.15):
        for z in (-.45, -2.15): p.cassa((0, 1), (x - .06, 0, z - .06), (x + .06, 1.6, z + .06), 'ferro', 'bt')
    for z in (-.45, -2.15): p.tubo([(.45, .1, z), (2.15, 1.5, z)], .02, 'ferro', (4, 0)); p.tubo([(2.15, .1, z), (.45, 1.5, z)], .02, 'ferro', (4, 0))
    p.info['scatole'] = [[.3, 1.6, -2.3, 2.3, 3.8, -.3, S['ruggine'], 0]]; return p

# ---------------------------------------------------------------- scale interne: x = larghezza (0-6), z = profondita' (0 = pianerottolo, 5 = arrivo)
def scala():
    p = Pezzo('scala', 210); R = p.R; al, pe, n = H / 20, .30, 10; k = PARTI['rotto'] + NO; ml, mr = 2.95, 3.05
    def rampa(x0, x1, y0, su, lato):  # su = -1 sale verso z = 0, +1 torna indietro; lato = parte aperta verso il pozzo
        z0 = 5. if su < 0 else 2.
        for i in range(n):
            y, a, b = y0 + i * al, z0 + su * i * pe, z0 + su * (i + 1) * pe; rotto = (su < 0 and i in (5, 6)) or (su > 0 and i in (3,)); q = k if rotto else 0; nx = -su; e0, e1 = min(a, b), max(a, b)
            p.quad((0, 1), (x0, y, a), (x1, y, a), (x1, y + al - .03, a), (x0, y + al - .03, a), 'cemento', (0, 0, nx), parte=q); f0, f1 = (e0, e1 + .03) if su < 0 else (e0 - .03, e1); p.cassa(0, (x0, y + al - .035, f0), (x1, y + al, f1), 'marmo', 'b' + ('d' if su < 0 else 'f'), .006, parte=q); p.quad(1, (x0, y + al, f1), (x1, y + al, f1), (x1, y + al, f0), (x0, y + al, f0), 'marmo', (0, 1, 0), parte=q)
            if rotto:  # scalino sbrecciato: resta la meta' verso il muro
                m = x0 + (x1 - x0) * (.62 if lato > 0 else .38); g = [(m + R.uniform(-.12, .12), z) for z in np.linspace(f0, f1, 4)]; lx = x0 if lato > 0 else x1; an = np.array([(lx, f0), *g, (lx, f1)]); F = triangoli([an]); p.metti((0, 1), np.stack([an[:, 0], an[:, 0] * 0 + y + al, an[:, 1]], 1), (0, 1, 0), F, 'marmo', parte='rotto'); p.quad((0, 1), (lx, y, a), (g[1][0], y, a), (g[1][0], y + al, a), (lx, y + al, a), 'cemento', (0, 0, nx), parte='rotto')
                for (ax, az), (bx, bz) in zip(g, g[1:]): p.quad((0, 1), (ax, y - .05, az), (bx, y - .05, bz), (bx, y + al, bz), (ax, y + al, az), 'mattoniRotti', (lato, 0, 0), parte='rotto')
                ot = x1 if lato > 0 else x0; p.quad((0, 1), (g[0][0], y - .02, f0), (ot, y - .06, f0), (ot, y + .02, f1), (g[-1][0], y + .05, f1), 'mattoniRotti', (0, 1, 0), parte='rotto'); ferri(p, [(g[1][0], y + .06, z) for z in (f0 + .1, f0 + .2)], (lato, 0, 0), .5, .006, 'rotto', giu=.3)
        s = .17; a, b = z0, z0 + su * n * pe; y1 = y0 + n * al  # soletta inclinata sotto i gradini
        nn = uni(np.array([0, -1, su * (y1 - y0) / (n * pe)])); p.quad((0, 1), (x0, y0 - s, a), (x1, y0 - s, a), (x1, y1 - s, b), (x0, y1 - s, b), 'intonaco', nn)
        xs = x1 if lato > 0 else x0; P = [(a, y0 - s)]
        for i in range(n): P += [(z0 + su * i * pe, y0 + i * al), (z0 + su * i * pe, y0 + (i + 1) * al)]
        P += [(b, y1), (b, y1 - s)]; A = np.array(P); F = triangoli([A]); p.metti((0, 1), np.stack([A[:, 0] * 0 + xs, A[:, 1], A[:, 0]], 1), (lato, 0, 0), F, 'intonaco')
    rampa(0, ml, 0, -1, 1); rampa(mr, 6., H / 2, 1, -1); y = H / 2; p.quad((0, 1), (0, y, 2.), (6., y, 2.), (6., y, 0), (0, y, 0), 'pavPiastrelle', (0, 1, 0)); p.quad((0, 1), (0, y - .18, 2.), (6., y - .18, 2.), (6., y - .18, 0), (0, y - .18, 0), 'intonaco', (0, -1, 0)); p.quad((0, 1), (0, y - .18, 2.), (6., y - .18, 2.), (6., y, 2.), (0, y, 2.), 'intonaco', (0, 0, 1))
    dx = .04; A = [(ml - dx, .02, 5.), (ml - dx, y + .02, 2.), (ml - dx, y + .02, 1.96)]; B = [(mr + dx, y + .02, 1.96), (mr + dx, y + .02, 2.), (mr + dx, H + .02, 5.)]
    ringhiera(p, A, h=.98, parte='grata', passo=.15, legno=True, sotto=.12); ringhiera(p, B, h=.98, parte='grata', passo=.15, legno=True, sotto=.12); ringhiera(p, [(ml - dx, y + .02, 1.96), (mr + dx, y + .02, 1.96)], h=.98, parte='grata', passo=.15, legno=True)
    for q, sp in ((A, .35), (B, -.30)):  # ringhiera piegata, quando quella sana non c'e'
        a, b = np.array(q[0 if sp > 0 else 1]), np.array(q[1 if sp > 0 else 2]); s = np.linspace(0, 1, 9); c = a + (b - a) * s[:, None] + np.stack([sp * np.sin(s * 3.14) ** 2, .98 - .45 * np.sin(s * 3.14) ** 2, s * 0], 1); p.tubo(c, .022, 'infisso', (6, 3), parte='storto')
        for i in range(0, 9): p.tubo([a + (b - a) * s[i], a + (b - a) * s[i] + [sp * .35 * math.sin(s[i] * 3.14) ** 2, .5, 0], c[i]], .008, 'ferro', (4, 0), False, parte='storto')
    for x, q0, q1 in ((.24, (0, 5.), (y, 2.)), (5.76, (y, 2.), (H, 5.))):  # corrimano a muro
        p.tubo([(x, q0[0] + .95, q0[1]), (x, q1[0] + .95, q1[1])], .022, 'infisso', (6, 3)); [p.tubo([(x + (.09 if x > 3 else -.09), q0[0] + (q1[0] - q0[0]) * t + .88, q0[1] + (q1[1] - q0[1]) * t), (x, q0[0] + (q1[0] - q0[0]) * t + .94, q0[1] + (q1[1] - q0[1]) * t)], .009, 'ferro', (4, 0), False) for t in (.12, .5, .88)]
    for i in range(46):  # calcinacci negli angoli
        t = R.random(); r = R.uniform(.02, .075)
        if t < .4: j = R.integers(0, n); c = (R.uniform(.2, .75), (j + 1) * al + r * .3, 5. - (j + .5) * pe)
        elif t < .7: j = R.integers(0, n); c = (6 - R.uniform(.2, .7), y + (j + 1) * al + r * .3, 2. + (j + .5) * pe)
        else: c = (R.choice([R.uniform(.2, 1.), R.uniform(5., 5.8)]), y + r * .3, R.uniform(.2, 1.))
        sasso(p, c, r, R.choice(['mattoniRotti', 'cemento', 'intonaco']), 'cose')
    return p
def scalaTetto(): p = Pezzo('scalaTetto', 211); ringhiera(p, [(0.1, .02, 5.), (3., .02, 5.)], h=.98, parte=0, passo=.15, legno=True, sotto=.12); return p

MODULI = {**{'finA%d' % w: (finA, w) for w in (1, 2, 3)}, **{'finB%d' % w: (finB, w) for w in (1, 2)}, **{'finC%d' % w: (finC, w) for w in (1, 2, 3)}, **{'finD%d' % w: (finD, w) for w in (2, 3)}, **{'finE%d' % w: (finE, w) for w in (2, 3, 5)},
    'balA2': (balA, 2), 'balA3': (balA, 3), 'balB1': (balB, 1), 'balB2': (balB, 2), 'vetrina3': (vetrina, 3), 'vetrina5': (vetrina, 5), 'portoneA': (portoneA,), 'portoneB': (portoneB,), 'servizio': (servizio,), 'porta2': (porta2,), 'box3': (rimessa, 3, 2.4, 'box3', 'saracinesca'), 'capannone4': (rimessa, 4, 2.9, 'capannone4', 'lamiera'), 'ingresso2': (ingresso, 2), 'ingresso3': (ingresso, 3), 'vetrocemento': (vetrocemento,),
    'zoccolo': (zoccolo,), 'fasciaA': (fasciaA,), 'fasciaB': (fasciaB,), 'fasciaC': (fasciaC,), 'cornA': (cornA,), 'cornB': (cornB,), 'cornC': (cornC,), 'cornD': (cornD,), 'parapetto': (parapetto,), 'ringTetto': (ringTetto,), 'angoloB': (angolo, 'B'), 'angoloC': (angolo, 'C'), 'lesena': (lesena,), 'pluviale': (pluviale,),
    'casotto': (casotto,), 'comignolo': (comignolo,), 'aria': (aria,), 'serbatoio': (serbatoio,), 'scala': (scala,), 'scalaTetto': (scalaTetto,)}

# ---------------------------------------------------------------- terzo livello: il modulo visto da lontano. Pochi triangoli e nessuna faccia sovrapposta a meno di 8 cm, che da lontano sfarfalla
def faccia(p, x0, y0, x1, y1, st, z=0., sotto=1., sopra=1., liv=2, **k): p.metti(liv, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], (0, 0, 1), [[0, 1, 2], [0, 2, 3]], st, omb=[sotto, sotto, sopra, sopra], **k)
def muroL(p, W, r, y=0.): x0, y0, x1, y1 = r; p.piana(2, [[(0, y), (x0, y), (x0, y1), (x1, y1), (x1, y), (W, y), (W, H), (0, H)]] if y0 <= y else [[(0, y), (W, y), (W, H), (0, H)], [(x0, y0), (x0, y1), (x1, y1), (x1, y0)]], 0, 'muro')
def vanoL(p, r, st='pan', alto=None, m=.5):  # la parte alta del vano e' piu' scura: fa le veci della profondita'
    x0, y0, x1, y1 = r; ym = y0 + (y1 - y0) * m
    if alto: faccia(p, x0, y0, x1, ym, st, 0, .95, .8); faccia(p, x0, ym, x1, y1, alto, 0, .8, .55)
    else: faccia(p, x0, y0, x1, y1, st, 0, .95, .55)
def mensolaL(p, x0, x1, y0, y1, f, st='cornice', via='d', **k): p.cassa(2, (x0, y0, 0), (x1, y1, f), st, via, **k)
def balconeL(p, x0, x1, f, spess):
    mensolaL(p, x0, x1, .02 - spess, .02, f)
    for a, b, k, st in ((.10, 1.03, 'extra', 'cornice'), (.96, 1.03, 'grata', 'ferro'), (.10, .14, 'grata', 'ferro')): p.quad(2, (x0, a, f), (x1, a, f), (x1, b, f), (x0, b, f), st, parte=k); p.quad(2, (x0, a, 0), (x0, a, f), (x0, b, f), (x0, b, 0), st, (-1, 0, 0), parte=k); p.quad(2, (x1, a, f), (x1, a, 0), (x1, b, 0), (x1, b, f), st, (1, 0, 0), parte=k)
def scatolaL(p, a, b, st, via='b'): p.cassa(2, a, b, st, via)
def lontano(p, n, w):
    W = w + 1; no = PARTI['rotto'] + NO; bal = n[:3] == 'bal'; b0 = 0. if bal else Y0; r = (.5, b0, .5 + w, Y1); porta = lambda r, st, k: (faccia(p, *r, st, 0, 1, .7, parte=k), faccia(p, *r, 'buio', 0, parte=PARTI[k] + NO))
    if bal or n[:3] == 'fin':
        f = n[3]; basso = {'C': .09, 'D': .10, 'E': .84}.get(f, 0.); alto = .22 if f == 'D' else 0.; st = 'cemento' if f == 'D' else 'cornice'
        if f == 'B':
            muroL(p, W, (.02, b0, W - .02, Y1)); vanoL(p, r); mensolaL(p, .31, .69 + w, Y1 + .17, Y1 + .345, .13)
            for a, b, s in ((.02, .36, 'fiancoMuro'), (.36, .5, 'fiancoCornice'), (.5 + w, .64 + w, 'fiancoCornice'), (.64 + w, W - .02, 'fiancoMuro')): faccia(p, a, b0, b, Y1, s)
            if not bal: mensolaL(p, .44, .56 + w, Y0 - .06, Y0, .10, via='dlr')
        else:
            muroL(p, W, (.5, b0 - basso, .5 + w, Y1 + alto)); vanoL(p, r, 'pan', 'panAlto' if f == 'A' else None)
            if basso: faccia(p, .5, Y0 - basso, .5 + w, Y0, st)
            if alto: faccia(p, .5, Y1, .5 + w, Y1 + alto, st)
            if f == 'E': mensolaL(p, .3, .7 + w, Y1 + .12, Y1 + .20, .42, 'cemento', parte='extra')
        if n[:4] == 'balA': balconeL(p, .06, W - .06, 1.05, .19)
        if n[:4] == 'balB': balconeL(p, .10, W - .10, .85, .15); p.quad(2, (.26, -.60, 0), (W - .26, -.60, 0), (W - .26, -.13, .45), (.26, -.13, .45), 'cornice')
    elif n[:7] == 'vetrina':
        r = (.5, .33, .5 + w, 2.7); muroL(p, W, r, .33); faccia(p, 0, -.5, W, .33, 'marmo'); vanoL(p, r, 'panSerranda', 'panSerrandaAlto'); mensolaL(p, .34, W - .34, 2.78, 3.24, .14, 'insegna', 'dlr', parte='cose')
        c, s = math.cos(.25), math.sin(.25); q = [(.4 + (x - .4) * c + (y - 3.2) * s, 3.2 - (x - .4) * s + (y - 3.2) * c, .16) for x, y in ((.34, 2.78), (W - .34, 2.78), (W - .34, 3.24), (.34, 3.24))]; p.quad(2, *q, 'insegna', parte='rotto'); p.quad(2, (.55, 2.45, .95), (W - .55, 2.45, .95), (W - .55, 2.73, .05), (.55, 2.73, .05), 'stoffa', parte='extra')
    elif n == 'portoneA': r = (.5, 0, 2.5, 2.5); muroL(p, 3, r); vanoL(p, r); mensolaL(p, .15, 2.85, 2.86, 3., 1., parte=no); mensolaL(p, .15, 1.2, 2.86, 3., .8, 'cemento', parte='rotto'); mensolaL(p, .2, 2.8, -.5, .012, .42, 'marmo')
    elif n == 'portoneB':
        muroL(p, 3, (.3, 0, 2.7, 2.95)); mensolaL(p, .2, 2.8, -.5, .012, .35, 'marmo'); porta((.6, 0, 2.4, 1.95), 'stecche', 'ante'); faccia(p, .6, 1.95, 2.4, 2.6, 'pan', 0, .8, .6)
        for q in ((.3, 0, .6, 2.6), (2.4, 0, 2.7, 2.6), (.3, 2.6, 2.7, 2.95)): faccia(p, *q, 'cornice')
    elif n == 'servizio': r = (.5, 0, 1.5, 2.1); muroL(p, 2, r); porta(r, 'lamiera', 'ante'); mensolaL(p, .4, 1.6, -.5, .015, .30, 'cemento')
    elif n == 'porta2': r = (.5, 0, 2.5, 2.1); muroL(p, 3, r); faccia(p, *r, 'buio')
    elif n in ('box3', 'capannone4'): r = (.5, 0, .5 + w, 2.4 if w == 3 else 2.9); muroL(p, W, r); vanoL(p, r, 'panSerranda', 'panSerrandaAlto', .55)
    elif n[:8] == 'ingresso': r = (.5, 0, .5 + w, 2.5); muroL(p, W, r); faccia(p, *r, 'buio'); mensolaL(p, .12, W - .12, 2.84, 3., 1.15, parte=no); mensolaL(p, .12, W - .6, 2.84, 3., .9, parte='rotto')
    elif n == 'vetrocemento': r = (.5, .12, 2.5, H - .12); muroL(p, 3, r); faccia(p, *r, 'vetro')
    elif n in LISTELLI: q, st = LISTELLI[n]; p.profilo(2, q, 0, L3, st, '')
    elif n == 'parapetto':
        for z, v in ((0, 1), (-.22, -1)): p.quad(2, (0, 0, z), (L3, 0, z), (L3, .95, z), (0, .95, z), 'muro', (0, 0, v), parte=no)
        p.quad(2, (0, 1, .04), (L3, 1, .04), (L3, 1, -.26), (0, 1, -.26), 'cornice', (0, 1, 0), parte=no); p.quad(2, (0, .95, .04), (L3, .95, .04), (L3, 1, .04), (0, 1, .04), 'cornice', parte=no); p.piana(2, [[(0, 0), (L3, 0), (L3, .95), (2.65, .95), (2.4, .58), (1.6, .16), (.95, .32), (.55, .85), (0, .95)]], 0, 'muro', parte='rotto')
    elif n == 'ringTetto':
        for a, b in ((.90, .97), (.07, .11)): p.quad(2, (0, a, -.1), (L3, a, -.1), (L3, b, -.1), (0, b, -.1), 'ferro')
    elif n[:6] == 'angolo':
        l, f, st = (.36, .08, 'cornice') if n[6] == 'B' else (.52, .08, 'muro'); p.quad(2, (-l, 0, f), (f, 0, f), (f, H, f), (-l, H, f), st); p.quad(2, (f, 0, f), (f, 0, -l), (f, H, -l), (f, H, f), st)
    elif n == 'lesena': p.profilo(2, [(.08, 0), (.08, H)], 0, .5, 'muro', '')
    elif n == 'casotto':
        L, h = 4., 2.7; p.piana(2, [[(0, 0), (1.5, 0), (1.5, 2.05), (2.5, 2.05), (2.5, 0), (L, 0), (L, h), (0, h)]], 0, 'muro'); faccia(p, 1.5, 0, 2.5, 2.05, 'buio')
        for a, b, m in (((L, 0), (L, -L), (1, 0, 0)), ((L, -L), (0, -L), (0, 0, -1)), ((0, -L), (0, 0), (-1, 0, 0))): p.quad(2, (a[0], 0, a[1]), (b[0], 0, b[1]), (b[0], h, b[1]), (a[0], h, a[1]), 'muro', m)
        scatolaL(p, (-.18, h, -L - .18), (L + .18, h + .16, .30), 'cornice', '')
    elif n == 'comignolo': scatolaL(p, (0, -.1, -.55), (1.1, 1.62, 0), 'mattoniRossi'); scatolaL(p, (.2, 1.62, -.40), (.9, 1.98, -.15), 'mattoniRossi')
    elif n == 'aria': scatolaL(p, (0, 0, -1.1), (2.4, 1.35, 0), 'lamiera'); scatolaL(p, (2.4, .45, -.85), (4.2, 1.0, -.3), 'lamiera', 'l')
    elif n == 'serbatoio':
        p.tubo([(1.3, 1.6, -1.3), (1.3, 3.7, -1.3)], 1.15, 'ruggine', (0, 0, 7), False); p.tubo([(1.3, 3.7, -1.3), (1.3, 4.1, -1.3)], [1.2, .1], 'ruggine', (0, 0, 7), False)
        for x in (.45, 2.15): p.quad(2, (x, 0, -2.15), (x, 0, -.45), (x, 1.6, -.45), (x, 1.6, -2.15), 'buio', (1 if x > 1 else -1, 0, 0), omb=.6)
LISTELLI = {'zoccolo': ([(.045, -.7), (.045, .72), (0, .72)], 'cornice'), 'fasciaA': ([(0, -.15), (.055, -.12), (.055, .12), (0, .13)], 'cornice'), 'fasciaB': ([(0, -.26), (.12, .0), (.14, .095), (0, .13)], 'cornice'), 'fasciaC': ([(0, -.10), (.05, -.08), (.05, .15), (0, .16)], 'mattoniRossi'),
    'cornA': ([(0, -.16), (.50, -.12), (.62, .02), (0, .06)], 'cornice'), 'cornB': ([(0, -.72), (.07, -.55), (.13, -.22), (.54, -.19), (.62, .07), (0, .14)], 'cornice'), 'cornC': ([(0, -.50), (.10, -.16), (.25, .08), (0, .13)], 'mattoniRossi'), 'cornD': ([(0, -.13), (.045, .0), (.045, .05), (0, .07)], 'lamiera')}

# ---------------------------------------------------------------- quarto livello: oltre 170 m. Un rettangolo per il muro e uno per ogni cosa che si distingue ancora, appoggiato sopra (SU in muri.py). Colori e misure sono quelli del terzo: il cambio non si deve vedere
def fondo(p, n, w):
    W = w + 1; no = PARTI['rotto'] + NO; bal = n[:3] == 'bal'; b0 = 0. if bal else Y0; num = lambda k: PARTI[k] if isinstance(k, str) else k
    def f(x0, y0, x1, y1, st, su=1, parte=0, z=0., sotto=1., sopra=1.): faccia(p, x0, y0, x1, y1, st, z, sotto, sopra, liv=3, parte=num(parte) + SU * su)
    def muro(): f(0, 0, W, H, 'muro', 0)
    def vano(x0, y0, x1, y1, st='pan', alto=None, su=1, m=.5):
        ym = y0 + (y1 - y0) * m
        if alto: f(x0, y0, x1, ym, st, su, 0, 0., .95, .8); f(x0, ym, x1, y1, alto, su, 0, 0., .8, .55)
        else: f(x0, y0, x1, y1, st, su, 0, 0., .95, .55)
    def porta(x0, y0, x1, y1, st, k, su=1): f(x0, y0, x1, y1, st, su, k, 0., 1., .7); f(x0, y0, x1, y1, 'buio', su, PARTI[k] + NO)
    def sotto(x0, x1, y, z, st, parte=0): p.quad(3, (x0, y, 0), (x1, y, 0), (x1, y, z), (x0, y, z), st, (0, -1, 0), parte=num(parte) + SU * 3)
    def prof(q, st, x1=L3): p.profilo(3, q, 0, x1, st, '', parte=SU)
    def balcone(x0, x1, z, spess):
        f(x0, .02 - spess, x1, .02, 'cornice', 3, 0, z); sotto(x0, x1, .02 - spess, z, 'cornice'); f(x0, .10, x1, 1.03, 'cornice', 3, 'extra', z); f(x0, .96, x1, 1.03, 'ferro', 3, 'grata', z)
        for x, v in ((x0, -1), (x1, 1)): p.quad(3, (x, .10, 0), (x, .10, z), (x, 1.03, z), (x, 1.03, 0), 'cornice', (v, 0, 0), parte=PARTI['extra'] + SU * 3)
    if bal or n[:3] == 'fin':
        t = n[3]; muro(); r = (.5, b0, .5 + w, Y1)
        if t == 'B': f(.02, b0, W - .02, Y1, 'fiancoMuro'); f(.36, b0, .64 + w, Y1, 'fiancoCornice', 2); vano(*r, su=3); f(.31, Y1 + .17, .69 + w, Y1 + .345, 'cornice', 1, 0, .13)
        elif t == 'D': f(.5, Y0 - .10, .5 + w, Y1 + .22, 'cemento'); vano(*r, su=2)
        elif t == 'E': f(.5, Y0 - .84, .5 + w, Y1, 'cornice'); vano(*r, su=2); f(.3, Y1 + .12, .7 + w, Y1 + .20, 'cemento', 2, 'extra', .42)
        else: vano(*r, 'pan', 'panAlto' if t == 'A' else None)
        if n[:4] == 'balA': balcone(.06, W - .06, 1.05, .19)
        if n[:4] == 'balB': balcone(.10, W - .10, .85, .15); p.quad(3, (.26, -.60, 0), (W - .26, -.60, 0), (W - .26, -.13, .45), (.26, -.13, .45), 'cornice', parte=SU * 2)
    elif n[:7] == 'vetrina': muro(); f(0, -.5, W, .33, 'marmo'); vano(.5, .33, .5 + w, 2.7, 'panSerranda', 'panSerrandaAlto'); [f(.34, 2.78, W - .34, 3.24, 'insegna', 1, k, .15) for k in ('cose', 'rotto')]; p.quad(3, (.55, 2.45, .95), (W - .55, 2.45, .95), (W - .55, 2.73, .05), (.55, 2.73, .05), 'stoffa', parte=PARTI['extra'] + SU * 2)
    elif n == 'portoneA': W = 3; muro(); vano(.5, 0, 2.5, 2.5); f(.15, 2.86, 2.85, 3., 'cornice', 2, no, 1.); sotto(.15, 2.85, 2.86, 1., 'cornice', no); f(.15, 2.86, 1.2, 3., 'cemento', 2, 'rotto', .8); f(.2, -.5, 2.8, .012, 'marmo', 1, 0, .42)
    elif n == 'portoneB': W = 3; muro(); f(.3, 0, 2.7, 2.95, 'cornice'); porta(.6, 0, 2.4, 1.95, 'stecche', 'ante', 2); f(.6, 1.95, 2.4, 2.6, 'pan', 2, 0, 0., .8, .6)
    elif n == 'servizio': W = 2; muro(); porta(.5, 0, 1.5, 2.1, 'lamiera', 'ante')
    elif n == 'porta2': W = 3; muro(); f(.5, 0, 2.5, 2.1, 'buio')
    elif n in ('box3', 'capannone4'): muro(); vano(.5, 0, .5 + w, 2.4 if w == 3 else 2.9, 'panSerranda', 'panSerrandaAlto', 1, .55)
    elif n[:8] == 'ingresso': muro(); f(.5, 0, .5 + w, 2.5, 'buio'); f(.12, 2.84, W - .12, 3., 'cornice', 2, no, 1.15); sotto(.12, W - .12, 2.84, 1.15, 'cornice', no); f(.12, 2.84, W - .6, 3., 'cornice', 2, 'rotto', .9)
    elif n == 'vetrocemento': W = 3; muro(); f(.5, .12, 2.5, H - .12, 'vetro')
    elif n in LISTELLI: q, st = LISTELLI[n]; prof([q[i] for i in {'zoccolo': (0, 1), 'fasciaA': (1, 2), 'fasciaB': (0, 2), 'fasciaC': (1, 2), 'cornA': (0, 2, 3), 'cornB': (0, 2, 4, 5), 'cornC': (0, 2, 3), 'cornD': (0, 2)}[n]], st)
    elif n == 'parapetto': f(0, 0, L3, .98, 'muro', 0, no); f(0, 0, L3, .56, 'muro', 0, 'rotto')
    elif n == 'ringTetto': f(0, .90, L3, .97, 'ferro', 0, 0, -.1)
    elif n[:6] == 'angolo': l, z, st = (.36, .08, 'cornice') if n[6] == 'B' else (.52, .08, 'muro'); p.quad(3, (-l, 0, z), (z, 0, z), (z, H, z), (-l, H, z), st, parte=SU); p.quad(3, (z, 0, z), (z, 0, -l), (z, H, -l), (z, H, z), st, parte=SU)
    elif n == 'lesena': f(0, 0, .5, H, 'muro', 1, 0, .08)
    elif n == 'casotto':
        L, h = 4., 2.7; f(0, 0, L, h, 'muro', 0); f(1.5, 0, 2.5, 2.05, 'buio'); p.quad(3, (-.18, h + .1, .30), (L + .18, h + .1, .30), (L + .18, h + .1, -L - .18), (-.18, h + .1, -L - .18), 'cornice', (0, 1, 0))
        for a, b, m in (((L, 0), (L, -L), (1, 0, 0)), ((L, -L), (0, -L), (0, 0, -1)), ((0, -L), (0, 0), (-1, 0, 0))): p.quad(3, (a[0], 0, a[1]), (b[0], 0, b[1]), (b[0], h, b[1]), (a[0], h, a[1]), 'muro', m)
    elif n == 'comignolo': p.cassa(3, (.02, -.1, -.53), (1.08, 1.8, -.02), 'mattoniRossi', 'b')
    elif n == 'aria': p.cassa(3, (0, 0, -1.1), (2.4, 1.35, 0), 'lamiera', 'b'); p.cassa(3, (2.4, .45, -.85), (4.2, 1.0, -.3), 'lamiera', 'lbdr')

if __name__ == '__main__':
    for n in (MODULI if arg[0] == 'tutti' else arg[0].split(',')):
        try: f, *a = MODULI[n]; p = f(*a); p.nome = n; p.q.append([]); w = a[0] if a and isinstance(a[0], int) else 0; lontano(p, n, w); p.q.append([]); fondo(p, n, w); p.fine().scrivi(FUORI)
        except Exception: import traceback; traceback.print_exc(); dico('ERRORE', n)
