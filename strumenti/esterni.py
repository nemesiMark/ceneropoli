# Costruisce torrette e oggetti all'aperto: tavole smussate, tubi, sacchi e teli con la stoffa simulata, cemento spezzato con i ferri.
# Ogni oggetto ha tre livelli di dettaglio, ombra calcolata con i raggi e usura sugli spigoli, vertice per vertice. Le superfici sono quelle di esterni.mjs.
# Uso: Blender -b --factory-startup -P esterni.py -- <nome,nome|tutti|carte> [cartella uscita] [foto: 0, 1, 2 o 3 = livello da fotografare + 1] [lato foto]
# «carte» rifà le immagini dei sacchi (stoffa, pieghe, cuciture). Le simulazioni restano in /tmp/cnp/esterni/sim: per rifarle si cancella il file.
import sys, os, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import verde as V
from verde import griglia, uni, ss, dico, SU
from officina import *
from officina import _S
from campo import CAMPO

# ---------------------------------------------------------------- torrette: la scaletta e' davanti (+z), il piano ha lato 3 m
def scala(o, H, z0, z1, su, legno):  # montanti da (z0, a terra) a (z1, al piano), poi su ancora di «su» metri
    p = lambda y, x: np.array([x, y, z0 + (z1 - z0) * y / H])
    for s in (-1, 1): tavola(o, p(-.04, s * .24), p(H + su, s * .24), .085, .045, (1, 0, 0), 'legno', LEGNOS, .006) if legno else tondo(o, [p(-.02, s * .22), p(H * .5, s * .22), p(H + su, s * .22)], .021, 'ruggine', VERDE, k=(10, 6, 4))
    y = .30
    while y < H + .02: a, b = p(y, -.27 if legno else -.22), p(y, .27 if legno else .22); d = o.R.normal(0, .006, 2) if legno else (0, 0); a[1] += d[0]; b[1] += d[1]; tondo(o, [a, b], .021 if legno else .013, 'legno' if legno else 'ruggine', LEGNOS if legno else NAT, k=(8, 4, 3), ultimo=1); y += .30 if legno else .28
def faro(o, T, stelo):  # faro spento con la staffa
    T = (T[0] @ giro('x', math.pi / 2), T[1]); tornio(o, [(.004, -.16), (.05, -.155), (.085, -.10), (.105, -.02), (.125, .05, 1), (.135, .055), (.135, .085, 1), (.120, .085), (.105, .045)], (18, 9, 6), 'ruggine', MILITARE, T); tornio(o, [(.108, .06), (.055, .068), (.002, .070)], (12, 6, 4), 'grezzo', NERO, T); tondo(o, stelo, .014, 'ruggine', MILITARE, k=(8, 5, 3))
def vedetta1():  # torretta di guardia di legno, piano a 5 m: sacchi di sabbia sul parapetto, tetto di lamiera
    o = Opera('vedetta1', 11, (15, 44), 340); R = o.R; H = 5.; q = lambda y: 1.62 - .24 * y / H; ci = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for sx, sz in ci: tavola(o, (sx * q(0), -.12, sz * q(0)), (sx * q(4.62), 4.63, sz * q(4.62)), .17, .17, (0, 0, 1), 'legno', LEGNOS, .012); tavola(o, (sx * 1.44, 4.50, sz * 1.44), (sx * 1.44, 7.26 + .14 * sz, sz * 1.44), .11, .11, (0, 0, 1), 'legno', LEGNOS, .009)
    lato = lambda k, t, y, f=0.: (lambda c, d, e: np.array([(c[0] * (1 - t) + d[0] * t) * e + (c[0] + d[0]) / 2 * f, y, (c[1] * (1 - t) + d[1] * t) * e + (c[1] + d[1]) / 2 * f]))(ci[k], ci[(k + 1) % 4], q(y))  # punto sul lato k: t lungo il lato, f in fuori
    for k in range(4):
        nf = np.array([(ci[k][0] + ci[(k + 1) % 4][0]) / 2, 0, (ci[k][1] + ci[(k + 1) % 4][1]) / 2], float)
        tavola(o, lato(k, -.05, 2.46, .11), lato(k, 1.05, 2.46 + R.normal(0, .02), .11), .16, .045, nf, 'assi', NAT, .005); tavola(o, lato(k, -.03, 4.50, .10), lato(k, 1.03, 4.50, .10), .17, .045, nf, 'assi', NAT, .005)
        for t in (.03, .97): [bullone(o, lato(k, t, y, .135) + [0, dy, 0], nf) for y in (2.46, 4.50) for dy in (-.04, .04)]
        if k != 2:  # davanti c'e' la scaletta: niente croci
            for y0, y1 in ((.45, 2.36), (2.58, 4.40)): tavola(o, lato(k, .02, y0, .11), lato(k, .98, y1, .11), .13, .035, nf, 'assi', NAT, .004, .012); tavola(o, lato(k, .98, y0, .148), lato(k, .02, y1, .148), .13, .035, nf, 'assi', NAT, .004, .012); [bullone(o, lato(k, t, y, .17), nf, .012) for t, y in ((.03, y0 + .02), (.97, y0 + .02), (.03, y1 - .02), (.97, y1 - .02))]
    for s in (-1, 1): tavola(o, (-1.56, 4.71, s * 1.38), (1.56, 4.71, s * 1.38), .18, .10, (0, 0, 1), 'legno', LEGNOS, .009)
    for i in range(7): x = -1.36 + i * 2.72 / 6; tavola(o, (x, 4.872, -1.49), (x, 4.872, 1.49), .143, .06, (1, 0, 0), 'legno', LEGNOS, .006, ultimo=1)
    for i in range(16): z = -1.452 + i * .1936; tavola(o, (-1.50 - R.uniform(0, .05), 4.967, z), (1.50 + R.uniform(0, .05), 4.967 + R.normal(0, .002), z), .184, .045, SU, 'assi', LEGNOS if R.random() < .25 else NAT, .005, .004, rotta=.10 if i in (4, 11) else 0.)
    quo = [(5.10, .17), (5.31, .19), (5.52, .18)]
    for y, l in quo:
        for s in (-1, 1): tavola(o, (s * 1.512, y + R.normal(0, .006), -1.53), (s * 1.512, y + R.normal(0, .006), 1.53), l, .026, (s, 0, 0), 'assi', LEGNOS if R.random() < .3 else NAT, .004, .006)
        tavola(o, (-1.53, y + R.normal(0, .006), -1.512), (1.53, y + R.normal(0, .006), -1.512), l, .026, (0, 0, -1), 'assi', NAT, .004, .006)
        for s in (-1, 1): tavola(o, (s * .46, y + R.normal(0, .006), 1.512), (s * 1.53, y + R.normal(0, .006), 1.512), l, .026, (0, 0, 1), 'assi', LEGNOS if R.random() < .3 else NAT, .004, .003, rotta=0.)
        [bullone(o, (sx * 1.526, y + dy, sz * 1.44), (sx, 0, 0), .007, .004) for sx, sz in ci for dy in (-.04, .04)]
    for s in (-1, 1): tavola(o, (s * 1.40, 5.66, -1.56), (s * 1.40, 5.66, 1.56), .19, .04, SU, 'assi', LEGNOS, .006); tavola(o, (s * 1.545, 5.655, -1.56), (s * 1.545, 5.655, 1.56), .10, .04, SU, 'assi', NAT, .006, ultimo=1); tavola(o, (s * .44, 5.66, 1.43), (s * 1.30, 5.66, 1.43), .19, .04, SU, 'assi', NAT, .006); tavola(o, (s * .46, 4.99, 1.44), (s * .46, 5.64, 1.44), .08, .06, (0, 0, 1), 'legno', LEGNOS, .006, ultimo=1)
    tavola(o, (-1.30, 5.66, -1.41), (1.30, 5.66, -1.41), .19, .04, SU, 'assi', NAT, .006)
    Q = Quote(5.682)
    for s in (-1, 1):
        for i in range(5): z = -1.20 + i * .60 + R.normal(0, .015); appoggia(o, Q, s * (1.43 + R.normal(0, .012)), z, math.pi / 2 + R.normal(0, .05), cede=.5) if (s, i) != (1, 3) else None
        appoggia(o, Q, s * .82, 1.44, R.normal(0, .06), cede=.5)
    for i in range(4): appoggia(o, Q, -.90 + i * .60 + R.normal(0, .015), -1.42, R.normal(0, .05), cede=.5)
    Q2 = Quote(4.99); appoggia(o, Q2, 1.02, .92, .5, cede=.3); cassa(o, (-1.02, 4.99, -.98), (.50, .25, .30), .22, VERDE)
    alt = lambda z: 7.13 + .08 * z / 1.44 * 1.75  # tetto: scende verso dietro
    for s in (-1, 1): tavola(o, (s * 1.44, alt(-1.80) + .11, -1.80), (s * 1.44, alt(1.80) + .11, 1.80), .12, .06, (1, 0, 0), 'legno', LEGNOS, .006); tavola(o, (s * 1.40, 6.70, s * 0 + 1.42), (s * .98, alt(1.42) + .02, 1.42), .07, .05, (0, 0, 1), 'legno', LEGNOS, .005, ultimo=1)
    for z in (-1.62, -.54, .54, 1.62): tavola(o, (-1.86, alt(z) + .195, z), (1.86, alt(z) + .195, z), .07, .05, SU, 'legno', LEGNOS, .005, ultimo=1)
    for i in range(4): x = -1.90 + i * .93; dz = [0, .05, -.12, .03][i]; y = .238 + .012 * (i % 2); lamiera(o, (x, alt(1.95) + y, 1.95 + dz), (.99, 0, 0), (0, alt(-1.95) - alt(1.95), -3.86), tinta=[NAT, NAT, COTTO, NAT][i], bordo=[.010, .012, .035, .014][i])
    [bullone(o, (x, alt(z) + .262, z), SU, .012, .008) for z in (-1.62, -.54, .54, 1.62) for x in (-1.6, -.9, -.2, .5, 1.2, 1.7)]
    scala(o, H, 2.32, 1.57, .95, True)
    faro(o, posa(-1.52, 6.42, 1.60, .5, .45), [(-1.44, 6.42, 1.42), (-1.47, 6.36, 1.50), (-1.52, 6.28, 1.58)])  # sul montante davanti
    tavola(o, (.62, 2.46, 1.70), (1.34, 2.46, 1.70), .46, .006, (0, 0, 1), 'cemento', BIANCO, .001, us=0.); scritta(o, 'ALT', (.70, 2.33, 1.7045), (.155, 0, 0), (0, .26, 0), (0, 0, 1), VERNICE, .036)
    tondo(o, [(0, 7.28, -.4), (0, 7.02, -.4)], .002, 'ruggine', NERO, k=(4, 3, 3), ultimo=0); L = (np.eye(3), np.array([0, 6.72, -.4])); tornio(o, [(.002, 0), (.07, 0, 1), (.07, .05), (.045, .065, 1), (.05, .07), (.055, .13), (.045, .19, 1), (.06, .195), (.05, .235), (.02, .25), (.012, .29), (.002, .30)], (12, 6, 4), 'ruggine', VERDE, L)
    return o.fine()

def vedetta2():  # ponteggio di tubi di ferro, piano a 6,4 m: pannelli di lamiera, sacchi dietro, telo blu per tetto
    o = Opera('vedetta2', 23, (15, 44), 360); R = o.R; H = 6.4; a = 1.35; f = a + .049; su = {-1: 8.60, 1: 8.97}; tub = lambda Q, t=NAT, ultimo=2, r=.0242: tondo(o, Q, r, 'ruggine' if t == COTTO else 'grezzo', SCURA if t == COTTO else t, k=(10, 6, 4), ultimo=ultimo)
    for sx in (-1, 1):
        for sz in (-1, 1): tub([(sx * a, .16, sz * a), (sx * a, 3.1, sz * a), (sx * a, 6., sz * a), (sx * a, su[sz], sz * a)], [NAT, SCURA][int(R.random() < .3)]); tavola(o, (sx * a - .27, .012, sz * a + R.normal(0, .012)), (sx * a + .27, .012 + R.normal(0, .006), sz * a), .225, .05, SU, 'assi', NAT, .006, ultimo=1); blocco(o, (.15, .008, .15), posa(sx * a, .042, sz * a, R.normal(0, .2)), .0012, 'ruggine', NAT, ultimo=1); tub([(sx * a, .04, sz * a), (sx * a, .22, sz * a)], NAT, 1, .017); tornio(o, [(.018, .125), (.040, .125, 1), (.040, .155, 1), (.018, .155)], (8, 5, 4), 'ruggine', NAT, posa(sx * a, 0, sz * a))
    for y in (.25, 2.15, 4.10, 6.28):
        for s in (-1, 1):
            if y > .3 or s < 0: tub([(-1.60 - R.uniform(0, .12), y, s * f), (1.60 + R.uniform(0, .12), y, s * f)], [NAT, COTTO, SCURA][R.integers(3)]); [giunto(o, (sx * a, y, s * a), (0, 1, 0), (-s, 0, 0)) for sx in (-1, 1)]
            if y < 6.: tub([(s * f, y - .056, -1.58 - R.uniform(0, .1)), (s * f, y - .056, 1.58 + R.uniform(0, .1))], [NAT, SCURA][R.integers(2)]); [giunto(o, (s * a, y - .056, sz * a), (0, 1, 0), (0, 0, s)) for sz in (-1, 1)]
    for i, (y0, y1) in enumerate(((.32, 2.02), (2.24, 3.97), (4.18, 6.16))):  # diagonali su tre lati
        d = 1 if i % 2 else -1; tub([(-d * 1.30, y0, -f - .05), (d * 1.30, y1, -f - .05)], NAT); [giunto(o, (e * d * 1.30, y, -a - .012), (0, 1, 0), (1, 0, 0)) for e, y in ((-1, y0), (1, y1))]
        for s in (-1, 1): e = d * s; tub([(s * (f + .05), y0 - .05, -e * 1.30), (s * (f + .05), y1 - .08, e * 1.30)], [NAT, COTTO][R.integers(2)])
    for x in (-1.30, -.44, .44, 1.30): tub([(x, 6.329, -1.62), (x, 6.329, 1.62)], NAT, 1)
    for i in range(13): z = -1.386 + i * .231; tavola(o, (-1.52 - R.uniform(0, .10), 6.3775, z), (1.52 + R.uniform(0, .10), 6.3775 + R.normal(0, .002), z), .222, .045, SU, 'assi', LEGNOS if R.random() < .3 else NAT, .006, .005, rotta=.09 if i in (3, 9) else 0.); [bullone(o, (s * 1.30, 6.399, z + dz), SU, .008, .003) for s in (-1, 1) for dz in (-.05, .05)]
    for s in (-1, 1): tavola(o, (s * 1.462, 6.475, -1.50), (s * 1.462, 6.475, 1.50), .15, .028, (s, 0, 0), 'assi', NAT, .004, .004); tavola(o, (s * .46, 6.475, 1.462), (s * 1.47, 6.475, 1.462), .15, .028, (0, 0, 1), 'assi', LEGNOS, .004)
    tavola(o, (-1.47, 6.475, -1.462), (1.47, 6.475, -1.462), .15, .028, (0, 0, -1), 'assi', NAT, .004, .004)
    for y in (6.90, 7.38):
        tub([(-1.62, y, -f), (1.66, y, -f)], NAT); [giunto(o, (sx * a, y, -a), (0, 1, 0), (1, 0, 0)) for sx in (-1, 1)]
        for s in (-1, 1): tub([(s * f, y - .056, -1.60), (s * f, y - .056, 1.60)], [NAT, COTTO][R.integers(2)]); [giunto(o, (s * a, y - .056, sz * a), (0, 1, 0), (0, 0, s)) for sz in (-1, 1)]; tub([(s * .42, y, f), (s * 1.62, y, f)], NAT); giunto(o, (s * a, y, a), (0, 1, 0), (-1, 0, 0)); giunto(o, (s * .48, y, a), (0, 1, 0), (-1, 0, 0))
    for s in (-1, 1): tub([(s * .48, 6.20, a), (s * .48, 7.47, a)], NAT)
    x = -f - .036  # pannelli di lamiera legati ai corrimano: a sinistra tre in piedi, a destra uno coricato, davanti due piccoli
    for i, (z, l, h, t) in enumerate(((-1.52, 1.02, .96, VERDE), (-.56, 1.00, .90, NAT), (.40, 1.08, .99, VERDE))): lamiera(o, (x - .012 * (i % 2), 6.43 + .02 * (i == 1), z), (0, .015 * (1 - i), l), (0, h, 0), tinta=t, bordo=.006, righe=4)
    lamiera(o, (-x, 6.45, -1.50), (0, .90, 0), (0, .03, 2.96), tinta=COTTO, bordo=.010, righe=8); lamiera(o, (-1.52, 6.44, f + .036), (.99, 0, 0), (0, .93, 0), tinta=NAT, bordo=.006, righe=4); lamiera(o, (.53, 6.42, f + .036), (.98, .02, 0), (0, .90, 0), tinta=VERDE, bordo=.006, righe=4)
    for s, zz in ((-1, (-1.1, -.3, .5, 1.2)), (1, (-1.2, -.2, .8, 1.3))): [tondo(o, [(s * (f - .03), y, z), (s * (f + .02), y + .035, z), (s * (f + .055), y, z + .004), (s * (f + .02), y - .035, z), (s * (f - .03), y, z)], .0022, 'ruggine', SCURA, k=(4, 3, 3), ultimo=0, tappi=False) for z in zz for y in (6.844, 7.324)]
    Q = Quote(6.40)
    for r, (n, x0) in enumerate(((5, -1.16), (4, -.88), (2, -1.10))): [appoggia(o, Q, x0 + i * .59 + R.normal(0, .015), -1.27 + R.normal(0, .015), R.normal(0, .05), cede=.6) for i in range(n)]
    appoggia(o, Q, 1.10, .98, 1.2, cede=.3); cassa(o, (-1.00, 6.40, 1.00), (.52, .24, .30), -.15, MILITARE)
    zt = lambda y0, y1, z: y0 + (y1 - y0) * (z + f) / 2 / f  # telaio del tetto, poi il telo che ci cade sopra
    tub([(-1.66, su[1] - .10, f), (1.66, su[1] - .10, f)]); tub([(-1.66, su[-1] - .06, -f), (1.66, su[-1] - .06, -f)]); y0, y1 = su[-1] - .008, su[1] - .048; TT = [(s * k, z) for s in (-1, 0, 1) for k, z in ((a - .05, 0),)]; [tub([(xx, zt(y0, y1, -1.62), -1.62), (xx, zt(y0, y1, 1.62), 1.62)], NAT, 1) for xx, _ in TT]
    n, m = 47, 53; X, Z = np.meshgrid(np.linspace(-1.84, 1.84, n), np.linspace(-2.08, 2.08, m), indexing='ij'); G = np.stack([X, zt(y0, y1, Z) + .075 + .012 * rum(np.stack([X, 0 * X, Z], -1), 2.2, 2), Z], -1); urti = lambda: ([ostacolo(*asta((-1.7, y, z), (1.7, y, z), .034)) for y, z in ((su[1] - .10, f), (su[-1] - .06, -f))], [ostacolo(*asta((xx, zt(y0, y1, -1.62), -1.62), (xx, zt(y0, y1, 1.62), 1.62), .034)) for xx, _ in TT])
    legati = [(s * (a - .05), zt(y0, y1, z) + .06, z) for s in (-1, 1) for z in (-1.60, -.55, .55, 1.60) if (s, z) != (1, 1.60)] + [(0, zt(y0, y1, z) + .06, z) for z in (-1.6, 1.6)]
    G = stendi('tetto2', G, urti, vicini(G, legati), n=70, massa=.05, tesa=14., piega=.12, qualita=8); st = rum(np.stack(np.meshgrid(np.arange(n), np.arange(m), indexing='ij') + [np.zeros((n, m))], -1) if False else np.stack([X * 3, 0 * X, Z * 3], -1), 1., 3)
    telo(o, G, .08, .08, 'tela', BLU, (1, 2, 4), lambda ij, l: (ij[:, 0] > 38) & (ij[:, 1] > 41) & (ij[:, 0] + ij[:, 1] + 5 * st[ij[:, 0].astype(int), ij[:, 1].astype(int)] > 87.5), doppio=True)
    for x_, y_, z_ in legati[:4] + legati[4:7]: filo(o, (x_, y_ - .02, z_), (x_ * 1.04, y_ - .20, z_ * .985), .004, .01, 'juta', BIANCO, ultimo=0)
    n, m = 34, 22; X, Y = np.meshgrid(np.linspace(-1.22, 1.22, n), np.arange(m) * .08, indexing='ij'); G0 = np.stack([X, 6.24 - Y, -f - .035 + .055 * np.sin(X * 15.) * (.25 + Y / 2)], -1); RI = np.stack([X * 1.10, 6.24 - Y, 0 * X], -1); G = stendi('telo2', G0, lambda: [ostacolo(*asta((-1.7, 6.28, -f), (1.7, 6.28, -f), .026)), ostacolo(*asta((-1.7, 4.10, -f), (1.7, 4.10, -f), .03))], [i * m for i in (0, 5, 11, 17, 22, 28, 33)], RI, n=60, massa=.05, tesa=14., piega=.10)
    st2 = o.R.random(n) * 5 + 3 * np.sin(np.arange(n) * .5); telo(o, G, .08, .08, 'tela', MILITARE, (1, 2, 4), lambda ij, l: ij[:, 1] > 15.5 + st2[ij[:, 0].astype(int)] - 5 * (np.abs(ij[:, 0] - 24) < 2.2), alto=(0, 0, -1))
    tub([(1.10, 8.30, f), (2.18, 8.30, f)], NAT); tub([(1.36, 7.78, f + .05), (2.00, 8.34, f + .05)], NAT); giunto(o, (a, 8.30, a), (0, 1, 0), (-1, 0, 0)); P = (giro('x', math.pi / 2), np.array([2.10, 8.17, f])); tornio(o, [(.012, -.016), (.075, -.016, 1), (.060, -.004), (.060, .004), (.075, .016, 1), (.012, .016)], (16, 8, 5), 'ruggine', NAT, P); tondo(o, [(2.10, 8.29, f - .02), (2.10, 8.17, f - .024)], .006, 'ruggine', NAT, k=(5, 3, 3), ultimo=1)  # carrucola con il secchio
    tondo(o, [(2.166, 8.17, f), (2.166, 7.2, f), (2.17, 6.2, f + .004), (2.166, 5.36, f)], .0085, 'juta', NAT, k=(6, 4, 3), us=0.); tondo(o, [(2.04, 8.17, f), (1.94, 7.80, f - .06), (1.72, 7.46, f - .02), (1.60, 7.36, f + .03), (1.58, 7.05, f + .05), (1.60, 6.72, f + .06)], .0085, 'juta', NAT, k=(6, 4, 3)); tondo(o, [(2.166 + .13 * math.cos(t), 5.13 + .23 * math.sin(t), f) for t in np.linspace(0, math.pi, 9)], .0045, 'ruggine', NAT, k=(5, 3, 3), ultimo=1, tappi=False); tornio(o, [(.002, 0), (.100, 0, 1), (.135, .27, 1), (.141, .275, 1), (.130, .27), (.097, .02, 1), (.002, .02)], (16, 8, 5), 'ruggine', SCURA, posa(2.166, 4.86, f))
    faro(o, posa(-1.60, 8.18, 1.52, -.35, .5), [(-1.36, 8.18, 1.38), (-1.48, 8.13, 1.42), (-1.60, 8.05, 1.50)]); scala(o, H, 2.30, 1.57, .95, False)
    return o.fine()

# ---------------------------------------------------------------- sacchi di sabbia
def sacchiSabbia():  # muretto da cui si spara: file per lungo e per traverso
    o = Opera('sacchiSabbia', 31, (13, 36), 190); R = o.R; Q = Quote(0.); g = lambda s: R.normal(0, s)
    for z in (-.19, .19): [appoggia(o, Q, -.90 + i * .60 + g(.012), z + g(.01), g(.05), cede=.5) for i in range(4)]
    [appoggia(o, Q, -.95 + i * .375 + g(.012), g(.02), math.pi / 2 + g(.06), cede=.8) for i in range(6)]
    for z in (-.18, .18): [appoggia(o, Q, -.84 + i * .59 + g(.015), z + g(.012), g(.06), cede=.8) for i in range(4 if z < 0 else 3)]
    [appoggia(o, Q, -.90 + i * .37 + g(.015), -.02 + g(.02), math.pi / 2 + g(.08), cede=.9) for i in range(5)]
    for z in (-.15, .14): [appoggia(o, Q, -.72 + i * .60 + g(.02), z + g(.015), g(.08), cede=.9) for i in range(3 if z < 0 else 2)]
    [appoggia(o, Q, x + g(.02), z, y, cede=.9) for x, z, y in ((-.62, -.05, .1), (.03, .01, -.12), (.60, -.09, .5))]; appoggia(o, Quote(0.), 1.02, .36, .9, cede=.2)
    return o.fine(.8)
def sacchi():  # mucchio in disordine, uno perde la sabbia
    o = Opera('sacchi', 32, (12, 34), 150); R = o.R; Q = Quote(0.); g = lambda s: R.normal(0, s); t = SABBIA
    for x, z, y in ((-.34, -.30, .1), (.30, -.32, -.15), (-.36, .10, .05), (.28, .08, .2), (-.02, .42, 1.45)): appoggia(o, Q, x, z, y + g(.05), cede=.5, tinta=t if R.random() < .6 else 0)
    for x, z, y in ((-.08, -.24, 1.4), (.26, -.12, 1.7), (-.36, -.08, .5)): appoggia(o, Q, x, z, y + g(.05), cede=.9, tinta=t if R.random() < .6 else 0)
    appoggia(o, Q, .02, -.14, .35, cede=.9, tinta=t); cumulo(o, lambda x, z: .115 * np.exp(-(((x - .50) / .17) ** 2 + ((z - .40) / .15) ** 2)) - .034 + .008 * rum(np.stack([x, 0 * x, z], -1), 9., 2), .10, .02, .92, .78, (.035, .08, .2), 'terra', SABBIA)
    return o.fine(.7)

# ---------------------------------------------------------------- macerie
def sassi(o, n, x0, z0, a, b, r=(.012, .045), alt=None, strati=(('ghiaia', NAT), ('cemento', NAT), ('grezzo', ROSSO)), ultimo=1):  # schegge sparse in un'ellisse
    for _ in range(n): t, q = o.R.random() * 6.28, math.sqrt(o.R.random()) ** .8; x, z = x0 + a * q * math.cos(t), z0 + b * q * math.sin(t); k = min(len(strati) - 1, int(o.R.exponential(.8))); s = o.R.uniform(*r) * (1.25 - .5 * q); sasso(o, np.array([x, (alt(x, z) if alt else 0.) + s * .25, z]), s, *strati[k], ultimo=ultimo if s > .03 else 0)
def cementoA():  # pezzo di solaio spezzato, appoggiato su un altro
    o = Opera('cementoA', 41, (13, 36), 170); R = o.R; C = np.array([(-.70, -.86), (.12, -.95), (.74, -.70), (.80, -.05), (.52, .62), (-.02, .78), (-.52, .66), (-.68, .05)]); lastra(o, C, .165, [0, 1, 1, 1, 1, 1, 1, 0], posa(.03, .085, .10, .06, -.055, .035), ferri=.24); lastra(o, frammento(R, .34, .22, 6), .14, True, posa(-.12, -.03, .74, .5, .06), ferri=0.)
    lastra(o, frammento(R, .19, .13, 5), .10, True, posa(.66, .0, .78, 1.2, .1, .14)); lastra(o, frammento(R, .13, .10, 5), .07, True, posa(-.58, 0, .86, .3, 0, .1), ultimo=1); sassi(o, 26, .15, .55, .75, .42); return o.fine(.8)
def cementoB():  # lastra inclinata su un blocco
    o = Opera('cementoB', 42, (13, 36), 170); R = o.R; C = np.array([(-.46, -.72), (.40, -.76), (.58, -.20), (.44, .48), (-.05, .62), (-.44, .40)]); lastra(o, C, .15, [0, 1, 1, 1, 1, 0], posa(.08, .145, -.10, .12, -.16, -.04), ferri=.22); lastra(o, frammento(R, .30, .24, 6), .23, True, posa(.05, -.03, .30, .4, .05), ferri=.4); lastra(o, frammento(R, .15, .11, 5), .09, True, posa(-.36, 0, .52, .2, .2, .1)); sassi(o, 22, .1, .25, .5, .42); return o.fine(.8)
def cementoC():  # pezzi piccoli
    o = Opera('cementoC', 43, (10, 26), 110); R = o.R; lastra(o, frammento(R, .27, .22, 7), .085, True, posa(-.05, .035, -.12, .3, -.16, .05), ferri=.3, passo=(.045, .12, .4)); lastra(o, frammento(R, .16, .12, 5), .11, True, posa(.24, -.01, .10, 1., .1, .1), passo=(.045, .12, .4)); lastra(o, frammento(R, .13, .09, 5), .08, True, posa(-.22, 0, .14, .4, 0, .2), passo=(.045, .12, .4)); lastra(o, frammento(R, .09, .07, 5), .07, True, posa(.10, 0, .24, 2., .2, 0), passo=(.045, .12, .4), ultimo=1); sassi(o, 18, 0, .02, .36, .32, (.01, .03)); return o.fine(.6)
def lastrone():  # pezzo di solaio con le piastrelle ancora attaccate e le pignatte nel bordo rotto
    o = Opera('lastrone', 44, (15, 40), 220); R = o.R; T = posa(.12, .29, -.03, 0., .02, .215); C = np.array([(-1.33, -.80), (.95, -.80), (1.22, -.38), (1.08, .12), (1.30, .50), (1.02, .80), (-1.33, .80)]); lastra(o, C, .22, [0, 1, 1, 1, 1, 0, 1], T, ferri=.26, lungo=(.08, .45))
    for i in range(7):  # piastrelle: alcune mancano, una e' alzata
        for j in range(8):
            x, z = -1.21 + i * .203, -.70 + j * .203
            if x > .05 + .28 * rum(np.array([[j * .9, 0., 3.]]), 1., 2)[0] * 2 or R.random() < .10: continue
            alza = R.random() < .07; blocco(o, (.198, .011, .198), compone(T, posa(x, .2265 + .012 * alza, z, R.normal(0, .004) + alza * .3, R.normal(0, .004) + alza * .10, R.normal(0, .004))), .0018, 'grezzo', [COTTO, ROSSO, COTTO][R.integers(3)], .5, .0004, ultimo=1 if not alza else 0)
    lastra(o, [(-1.30, -.77), (.02, -.77), (.16, -.30), (-.06, .15), (.10, .77), (-1.30, .77)], .008, [0, 1, 1, 1, 0, 0], compone(T, posa(0, .221, 0)), 'cemento', SCURA, 'cemento', SCURA, .02, us=0., sotto=False, ultimo=0)
    for z in (-.52, -.06, .36): x = 1.02 + R.uniform(-.05, .10); [blocco(o, (.26, .014, .24), compone(T, posa(x, y, z, 0)), .002, 'grezzo', ROSSO, .6, .001, 1, .05) for y in (.035, .10, .165)]; [blocco(o, (.25, .15, .012), compone(T, posa(x, .10, z + d)), .002, 'grezzo', ROSSO, .6, .001, 1, .04) for d in (-.115, 0, .115)]
    lastra(o, frammento(R, .36, .28, 6), .26, True, posa(.95, -.02, -.10, .5, .05), ferri=.35); lastra(o, frammento(R, .26, .20, 6), .20, True, posa(1.10, -.02, .52, 1.5, .1, .1)); lastra(o, frammento(R, .20, .13, 5), .10, True, posa(1.38, 0, -.44, .2, .1, .2)); [blocco(o, (.24, .056, .116), posa(R.uniform(.6, 1.5), .03, R.uniform(-.8, .8), R.random() * 6, 0, R.normal(0, .06)), .005, 'grezzo', ROSSO, rotto=.03 * (R.random() < .5)) for _ in range(6)]; sassi(o, 40, 1.05, 0, .55, .80); return o.fine(1.)
def trave():  # trave di cemento caduta: dalle teste escono i ferri
    o = Opera('trave', 45, (15, 40), 200); R = o.R; T = posa(-.05, .055, 0, .02, 0, .05); lastra(o, [(-1.45, -.15), (1.42, -.15), (1.50, .15), (-1.40, .15)], .36, [0, 1, 0, 1], T, ruv=.09, passo=(.05, .15, .5), smusso=.02)
    for s in (-1, 1):
        for y, z in ((.05, -.10), (.05, .10), (.31, -.10), (.31, .10)): L = R.uniform(.12, .42); b = R.normal(0, .5, 2); q = [np.array([s * 1.36, y, z])] + [np.array([s * (1.36 + .08 + L * t), y + b[0] * L * t * t, z + b[1] * L * t * t]) for t in np.linspace(.15, 1, 5)]; tondo(o, q, .008, 'ruggine', NAT, k=(6, 4, 3), ultimo=1, T=T)
        tondo(o, [np.array([s * (1.40 + .02 * k), y, z]) for k, (y, z) in enumerate(((.05, -.11), (.05, .11), (.31, .11), (.31, -.11), (.05, -.11)))], .004, 'ruggine', NAT, k=(5, 3, 3), ultimo=0, T=T, tappi=False)
    lastra(o, frammento(R, .22, .15, 6), .17, True, posa(1.05, -.02, .02, .4, .04)); lastra(o, frammento(R, .14, .10, 5), .10, True, posa(1.42, 0, .12, 1., 0, .15)); lastra(o, frammento(R, .12, .10, 5), .09, True, posa(-1.52, 0, -.08, .3, .1), ultimo=1); sassi(o, 18, 1.35, 0, .38, .18); sassi(o, 12, -1.45, 0, .30, .18); return o.fine(.8)
def mattone(o, T, rotto=False, tinta=None): t = [ROSSO, ROSSO, COTTO, ROSSO][o.R.integers(4)] if tinta is None else tinta; blocco(o, (.12 if rotto else .24, .056, .116), T, .0045, 'grezzo', t, .9, .0022, 2, .035 if rotto else 0.)
def murato(o, T, file, lungo, denti=True):  # pezzo di muro di mattoni con la malta: file di mattoni sfalsate
    R = o.R
    for j in range(file):
        a, b = (R.integers(0, 2), R.integers(0, 2)) if denti else (0, 0); x0 = (j % 2) * .125
        for i in range(a, lungo - b): mattone(o, compone(T, posa(x0 + (i - lungo / 2 + .5) * .25, .033 + j * .066, 0, R.normal(0, .006))), False)
        x1, x2 = x0 + (a - lungo / 2) * .25 + .02, x0 + (lungo - b - lungo / 2) * .25 - .02
        if j < file - 1: lastra(o, [(x1, -.052), (x2, -.052), (x2, .052), (x1, .052)], .066, True, compone(T, posa(0, .030 + j * .066, 0)), 'cemento', NAT, 'cemento', NAT, .012, passo=(.09, .3, 1.), us=0., ultimo=1)
def mattoni():  # mattoni sparsi e un pezzo di muro
    o = Opera('mattoni', 46, (11, 30), 120); R = o.R; murato(o, posa(-.18, .062, -.10, .5, math.pi / 2 - .12, 0), 4, 3)
    for i in range(24): t, q = R.random() * 6.28, .20 + .47 * math.sqrt(R.random()); x, z = q * math.cos(t), q * math.sin(t); su = i > 16; mattone(o, posa(x * (.75 if su else 1), .029 if not su else .092, z * (.75 if su else 1), R.random() * 6.28, R.normal(0, .05 + .16 * su), R.normal(0, .05 + .16 * su)), R.random() < .35)
    sassi(o, 40, 0, 0, .66, .66, (.008, .026), None, (('grezzo', ROSSO), ('cemento', NAT), ('grezzo', COTTO))); return o.fine(.5)
def adagia(alt, x, z, R, sparpaglia=.25, su=0., yaw=None): e = .06; n = uni(np.array([alt(x - e, z) - alt(x + e, z), 2 * e, alt(x, z - e) - alt(x, z + e)]) + R.normal(0, sparpaglia, 3) * [1, 0, 1] * 2 * e); u = uni(np.cross(n, [0, 0, 1.])); A = np.stack([u, n, np.cross(u, n)], 1); return A @ giro('y', R.random() * 6.28 if yaw is None else yaw), np.array([x, float(alt(x, z)) + su, z])
def mucchio():  # macerie ammucchiate: calcinacci, pezzi di solaio, mattoni, assi, ferri
    o = Opera('mucchio', 47, (15, 42), 240); R = o.R
    def alt(x, z): x, z = np.asarray(x, float), np.asarray(z, float); e = np.sqrt((x / 1.38) ** 2 + (z / 1.18) ** 2); P = np.stack(np.broadcast_arrays(x, 0 * x, z), -1); return .66 * np.clip(1 - e, -.2, 1) ** 1.0 * (e < 1) + (e >= 1) * (1 - e) * .5 + (.10 * rum(P, 2.1, 3) + .025 * rum(P, 8., 2, 3)) * np.clip(1.25 - e, 0, 1)
    cumulo(o, alt, -1.5, -1.3, 1.5, 1.3, (.075, .17, .42), 'ghiaia', NAT)
    for i in range(21): t, q = i * 2.4 + R.normal(0, .3), .92 * math.sqrt((i + .4) / 21); x, z = 1.22 * q * math.cos(t), 1.02 * q * math.sin(t); g = R.uniform(.17, .40) * (1.1 - .35 * q); lastra(o, frammento(R, g, g * R.uniform(.55, .9), R.integers(5, 8)), R.uniform(.07, .17), True, adagia(alt, x, z, R, .8, -.05), strato=['cemento', 'cemento', 'grezzo'][R.integers(3)], ferri=.3 if R.random() < .5 else 0., passo=(.07, .17, .5), ultimo=2 if g > .25 else 1)
    for i in range(34): t, q = R.random() * 6.28, math.sqrt(R.random()) * .97; mattone(o, adagia(alt, 1.3 * q * math.cos(t), 1.1 * q * math.sin(t), R, .5, .02), R.random() < .45)
    murato(o, adagia(alt, -.62, .42, R, .1, -.02, .4), 3, 3); tavola(o, (-.95, .36, -.62), (.52, .84, .10), .15, .03, (0, 1, .2), 'assi', NAT, .004, .02, .12); tavola(o, (.55, .10, .98), (.98, .72, -.28), .11, .028, (.4, 1, 0), 'assi', LEGNOS, .004, .015, .10)
    for x, z, a, L in ((.2, -.3, .6, .75), (-.5, -.2, 2.6, .60), (.7, .2, -.4, .55)): p = np.array([x, float(alt(x, z)) - .1, z]); d = np.array([math.cos(a) * .7, .75, math.sin(a) * .7]); b = R.normal(0, .5, 3); tondo(o, [p + d * L * t + b * L * t * t * .6 for t in np.linspace(0, 1, 7)], .007, 'ruggine', NAT, k=(6, 4, 3), ultimo=1)
    sassi(o, 230, 0, 0, 1.42, 1.22, (.014, .062), alt); return o.fine(1.)

MODELLI = dict(vedetta1=vedetta1, vedetta2=vedetta2, sacchiSabbia=sacchiSabbia, sacchi=sacchi, cementoA=cementoA, cementoB=cementoB, cementoC=cementoC, lastrone=lastrone, trave=trave, mattoni=mattoni, mucchio=mucchio, **CAMPO)

# ---------------------------------------------------------------- avvio
if __name__ == '__main__':
    if V.CHI == 'carte': carteSacchi(); cartaMimetica(); cartaPlastica()
    for n in [] if V.CHI == 'carte' else MODELLI if V.CHI == 'tutti' else V.CHI.split(','):
        try:
            liv, info = MODELLI[n](); V.scrivi(n, liv, info)
            if V.FOTO: V.foto(n, *liv[min(len(liv), V.FOTO) - 1], V.LATO)
            dico('modello', n)
        except Exception: import traceback; traceback.print_exc(); dico('ERRORE', n)
