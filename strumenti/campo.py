# Campo: tende, reti mimetiche, salme, sacchi neri, gabbioni, tombe, aiuole, fioriere, fontana, vasi e piante d'appartamento.
# Lo usa esterni.py: non si lancia da solo. Misure in metri, y in alto, il davanti e' +z.
import math
import numpy as np
import verde as V
from verde import griglia, uni, ss, dico, SU
from officina import *
PI = math.pi
def tubi(o, Q, r=.022, t=NAT, ultimo=2, k=(10, 6, 4)): tondo(o, Q, r, 'grezzo', t, k=k, ultimo=ultimo)
def tirante(o, a, b, r=.0045, cade=.04):  # corda tesa fino a un picchetto piantato in b
    a, b = np.asarray(a, float), np.asarray(b, float); h = uni((b - a) * [1, 0, 1]); filo(o, a, b + SU * .07 + h * .012, r, cade, 'juta', INTONACO, (5, 3, 3), 1, 6); tondo(o, [b + SU * .15 + h * .035, b - SU * .05 - h * .02], .008, 'ruggine', SCURA, k=(6, 3, 3), ultimo=1); p = a + (b - a) * .74; tondo(o, [p - uni(b - a) * .03, p + uni(b - a) * .03], .009, 'assi', LEGNOS, k=(5, 3, 3), ultimo=0)
def broad(*a): return np.stack(np.broadcast_arrays(*a), -1).astype(float)

# ---------------------------------------------------------------- tenda, rete, tettuccio dei negozi
def tendaCampo():  # tenda dell'ospedale da campo: tubi, telo teso con le corde, davanti aperto
    o = Opera('tendaCampo', 61, (18, 50), 280); R = o.R; t = SABBIA; DA, DI, CO = (2.05, 2.62), (1.92, .04), (2.78, 1.33); XX = (-2.5, 0., 2.5)
    for x in XX:
        for y, z in (DA, DI): tubi(o, [(x, .012, z), (x, y / 2, z), (x, y, z)]); blocco(o, (.13, .008, .13), posa(x, .008, z, R.normal(0, .2)), .0012, 'ruggine', SCURA, ultimo=1); tubi(o, [(x, y, z), (x, *CO)], ultimo=1)
    for y, z in (DA, DI, CO): tubi(o, [(-2.62, y, z), (0, y, z), (2.62, y, z)])
    L = np.array([(-.14, 1.70), (-.14, 1.95), (1.33, 2.812), (2.80, 2.08), (2.80, 1.83)]); c = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]); n, m = 68, 49; s = np.linspace(0, c[-1], m); X = np.linspace(-2.68, 2.68, n); du, dv = X[1] - X[0], s[1]
    G0 = broad(X[:, None], np.interp(s, c, L[:, 1])[None], np.interp(s, c, L[:, 0])[None]); G0[..., 1] += .006 + .006 * rum(G0, 2.4, 2); j = [int(np.abs(s - q).argmin()) for q in c[1:4]]
    pin = [int(np.abs(X - x).argmin()) * m + j[k] for k, xs in ((0, np.arange(-2.5, 2.6, 1.25)), (1, np.arange(-2.6, 2.7, .65)), (2, np.arange(-2.5, 2.6, 1.25))) for x in xs]
    urti = lambda: [ostacolo(*asta((-2.7, y, z), (2.7, y, z), .025)) for y, z in (DA, DI, CO)] + [ostacolo(*asta((x, y, z), (x, *CO), .025)) for x in XX for y, z in (DA, DI)]
    G = stendi('tendaTetto', G0, urti, pin, broad(X[:, None] * 1.012, 0., s[None] * 1.022), n=60, massa=.05, tesa=14., piega=.10, qualita=8); telo(o, G, du, dv, 'tela', t, (1, 3, 8), doppio=True)
    for x in (-1.25, 0., 1.25): i = (x + 2.68) / du; toppa(o, G, *riquadro((i, (m - 1) / 2), (.32, (m - 1) / 2), (2, 25)), 'tela', MILITARE, .007, ultimo=1)  # fettucce cucite da una gronda all'altra
    d = (24.2, j[1] + (j[2] - j[1]) * .5); toppa(o, G, *disco(d, (.44 / du, .44 / dv), 24, 5), 'tela', BIANCO, .010, ultimo=1); [toppa(o, G, *riquadro(d, q, (7, 7)), 'tela', VERDE, .016, ultimo=1) for q in ((.31 / du, .10 / dv), (.10 / du, .31 / dv))]
    prof = lambda z: np.interp(z, L[1:4, 0], L[1:4, 1]) - .055
    for e in (-1, 1):  # fianchi
        n, m = 36, 27; z = np.linspace(-.10, 2.70, n)[:, None]; v = np.linspace(0, 1, m)[None]; top = prof(z); G0 = broad(e * (2.59 + .02 * v + .05 * np.sin(z * 12 + e) * (.25 + .75 * v)), top * (1 - v) + .015 * v, z)
        G = stendi(f'tendaFianco{e + 1}', G0, lambda: ([ostacolo(*asta((e * 2.5, 0, q), (e * 2.5, 2., q), .024)) for q in (.04, 2.62)], ostacolo(*piano(0.))), [i * m for i in range(0, n, 3)] + [(n - 1) * m] + [i * m + m - 1 for i in range(0, n, 5)], broad(0., (top * (1 - v)) * 1.012, z * 1.10), n=50, massa=.05, tesa=14., piega=.10); telo(o, G, .08, .088, 'tela', t, (1, 3, 8), alto=(e, 0, 0), doppio=True); a = (e, 0, 0)
        if e < 0: d = (17.5, 10.); toppa(o, G, *disco(d, (5.2, 4.8), 24, 5), 'tela', BIANCO, .010, a, 1); [toppa(o, G, *riquadro(d, q, (7, 7)), 'tela', VERDE, .016, a, 1) for q in ((3.7, 1.15), (1.25, 3.4))]
        else:  # finestra con la rete e il telo arrotolato sopra
            d = (17.5, 10.); toppa(o, G, *riquadro(d, (5., 3.6), (8, 6)), 'tela', NERO, .008, a, 1); [toppa(o, G, *riquadro((d[0] + q[0], d[1] + q[1]), q[2:], (6, 3)), 'tela', INTONACO, .013, a, 1) for q in ((0, -3.6, 5.2, .3), (0, 3.6, 5.2, .3), (-5., 0, .3, 3.6), (5., 0, .3, 3.6), (0, 0, .22, 3.6))]; P = sulTelo(G, np.stack([np.linspace(12, 23, 9), np.full(9, 6.)], 1)) + [.05, 0, 0]; tondo(o, P, .042 + R.normal(0, .003, 9), 'tela', t, k=(10, 6, 4))
    n, m = 66, 24; x = np.linspace(-2.6, 2.6, n)[:, None]; v = np.linspace(0, 1, m)[None]; G0 = broad(x, 1.90 * (1 - v) + .015 * v, -.06 - .02 * v - .045 * np.sin(x * 10) * (.25 + .75 * v))  # parete dietro
    G = stendi('tendaDietro', G0, lambda: ([ostacolo(*asta((q, 0, .04), (q, 1.92, .04), .024)) for q in XX], ostacolo(*piano(0.))), [i * m for i in range(0, n, 4)] + [(n - 1) * m] + [i * m + m - 1 for i in range(0, n, 7)], broad(x * 1.09, 1.90 * (1 - v) * 1.012, 0.), n=50, massa=.05, tesa=14., piega=.10); telo(o, G, .08, .083, 'tela', t, (1, 3, 8), alto=(0, 0, -1), doppio=True)
    q = np.linspace(-2.48, -.08, 17); P = np.stack([q, 1.93 + R.normal(0, .006, 17) - .02 * np.sin((q + 2.5) * 5.2) ** 2, 2.705 + R.normal(0, .005, 17)], 1); tondo(o, P, .084 + R.normal(0, .005, 17), 'tela', t, k=(14, 8, 4))  # davanti: meta' arrotolato, meta' raccolto di lato
    for x_ in (-2.2, -1.3, -.4): T = (giro('z', PI / 2), np.array([x_, 1.925, 2.705])); tornio(o, [(.086, -.022), (.0955, -.018), (.0955, .018), (.086, .022)], (14, 8, 4), 'tela', MILITARE, T); tavola(o, (x_ + .01, 1.86, 2.795), (x_ + .02, 1.60 + R.uniform(0, .08), 2.76), .024, .003, (0, 0, 1), 'tela', MILITARE, 0., ultimo=0, us=0.)
    n, m = 61, 25; u = np.linspace(0, 1, n)[:, None]; v = np.linspace(0, 1, m)[None]; w = .17 + .85 * (1 - ss(.02, .44, v)) + .24 * ss(.50, 1, v); A = .030 + .045 * ss(.46, .95, v) + .012 * (1 - ss(0, .3, v)); f = 2 * PI * 6.5 * u + 1.3 * rum(broad(u * 3, v * 1.2, 0.), 1., 2); G = broad(2.48 - u * w, 1.95 * (1 - v) + .02 - .16 * u * (1 - ss(0, .42, v)) * ss(0, .2, v), 2.665 + A * np.sin(f) + .02 * rum(broad(u * 2, v * 3, 4.), 1., 2)); telo(o, G, .034, .08, 'tela', t, (1, 3, 8), alto=(0, 0, 1), doppio=False)
    tondo(o, [(2.395 + .115 * math.cos(a), 1.045 + .012 * math.sin(a * 2), 2.665 + .062 * math.sin(a)) for a in np.linspace(0, 2 * PI, 13)], .010, 'juta', INTONACO, k=(5, 3, 3), ultimo=1, tappi=False)
    for e in (-1, 1): [tirante(o, a, b) for a, b in (((e * 2.55, 2.06, 2.72), (e * 3.28, 0, 3.55)), ((e * 2.55, 1.92, -.06), (e * 3.28, 0, -.78)), ((e * 2.62, 2.76, 1.33), (e * 3.36, 0, 1.33)))]; [tondo(o, [(e * 2.63, .10, z), (e * 2.66, -.06, z)], .007, 'ruggine', SCURA, k=(5, 3, 3), ultimo=0) for z in (.3, .9, 1.6, 2.2)]
    for x, z, y in ((-2.80, .45, 1.5), (2.82, 1.95, 1.7), (-1.3, -.22, .1), (1.6, -.24, -.1)): appoggia(o, Quote(0.), x, z, y, cede=.2)
    filo(o, (-1.2, 2.76, 1.33), (-1.2, 2.26, 1.33), .004, 0., 'juta', NERO, (5, 3, 3), 1, 3); tornio(o, [(.012, .125), (.030, .115), (.038, .085), (.150, .0), (.147, -.006, 1), (.034, .078), (.004, .10)], (18, 9, 5), 'lamiera', MILITARE, posa(-1.2, 2.14, 1.33)); da = conta(o); tornio(o, [(.004, -.045), (.020, -.038), (.031, -.012), (.026, .018), (.013, .055)], (10, 6, 4), 'plastica', INTONACO, posa(-1.2, 2.16, 1.33)); liscia(o, da)
    return o.fine(1.6)
def reteMimetica():  # rete tesa sui pali: ricade tra un palo e l'altro, dietro e' fissata a terra
    o = Opera('reteMimetica', 62, (18, 48), 260); R = o.R; PA = np.array([(-2.75, 2.35, 2.05), (2.7, 2.5, 2.1), (-2.7, 2.2, -1.75), (2.75, 2.3, -1.8), (.15, 3.05, .1), (0, 2.6, 2.2)]); TE = np.array([(x, .02, -2.75) for x in (-3.2, -1.6, 0, 1.6, 3.2)] + [(-3.4, .62, .2), (3.4, .70, .1), (-3.42, 1.05, 3.05), (3.42, 1.1, 3.1)])
    n, m = 71, 61; X, Z = np.meshgrid(np.linspace(-3.5, 3.5, n), np.linspace(-2.8, 3.2, m), indexing='ij'); K = np.concatenate([PA, TE]); d = np.sqrt((X[..., None] - K[:, 0]) ** 2 + (Z[..., None] - K[:, 2]) ** 2) + .02; w = d ** -2.6; G0 = np.stack([X, (w * K[:, 1]).sum(-1) / w.sum(-1), Z], -1); pin = vicini(np.stack([X, 0 * X, Z], -1), K * [1, 0, 1])
    for p, k in zip(pin, K): G0[p // m, p % m] = k
    corde = [(np.array(PA[i]) - SU * .03, np.array(PA[j]) - SU * .03) for i, j in ((0, 5), (5, 1), (2, 4), (4, 3), (5, 4), (0, 2), (1, 3), (0, 4), (1, 4))]; cade = .05
    G = stendi('rete', G0, lambda: ([ostacolo(*palla(p - SU * .09, np.array([.17, .07, .17]))) for p in PA], [ostacolo(*asta(a + (b - a) * t0 - SU * cade * 4 * t0 * (1 - t0), a + (b - a) * t1 - SU * cade * 4 * t1 * (1 - t1), .02, 5)) for a, b in corde for t0, t1 in ((0, .33), (.33, .67), (.67, 1))], ostacolo(*piano(0.))), pin, None, n=60, massa=.05, tesa=14., piega=.06, qualita=7); [filo(o, a, b, .0045, cade, 'juta', MILITARE, (5, 3, 3), 1, 7) for a, b in corde]; dico('   rete: altezza minima sopra il passaggio', G[..., 1][(np.abs(X) < 2.2) & (Z > -1.2) & (Z < 2.)].min().round(2))
    telo(o, G, .1, .1, 'mimetica', NAT, (2, 4, 10))
    for i, p in enumerate(PA): q = p * [1, 0, 1] + [R.normal(0, .05), 0, R.normal(0, .05)]; tondo(o, [q, (p + q) / 2, p - SU * .03], .027, 'legno' if i % 2 else 'grezzo', [SCURA, NAT][i % 2], k=(9, 6, 4)); tornio(o, [(.03, -.05), (.16, -.02, 1), (.16, -.005, 1), (.02, .0)], (12, 7, 4), 'assi', LEGNOS, posa(*p)); tornio(o, [(.15, .0), (.15, .02, 1), (.03, .03)], (10, 6, 4), 'assi', LEGNOS, posa(*q))
    for a, b in ((TE[7], (-3.46, 0, 3.18)), (TE[8], (3.46, 0, 3.18)), (TE[5], (-3.48, 0, .25)), (TE[6], (3.48, 0, .15)), (PA[0] - SU * .05, (-3.3, 0, 2.95)), (PA[1] - SU * .05, (3.3, 0, 2.95))): tirante(o, a, b, .0045, .02)
    for q in TE[:5]: tondo(o, [q + SU * .13 + [0, 0, -.03], q - SU * .06], .009, 'ruggine', SCURA, k=(6, 3, 3), ultimo=1)
    return o.fine(1.4, .4)
def tendone_(nome, seme, A, B):  # tettuccio a strisce di un negozio, strappato
    o = Opera(nome, seme, (12, 34), 220); R = o.R; n, m = 49, 25; L = np.array([(.03, .615), (1.155, .112), (1.185, -.09)]); c = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]); s = np.linspace(0, c[-1], m); X = np.linspace(-1.44, 1.44, n); G0 = broad(X[:, None], np.interp(s, c, L[:, 1])[None], np.interp(s, c, L[:, 0])[None]); j = int(np.abs(s - c[1]).argmin()); st = R.random(n) * 4; taglio = lambda i, q: (np.abs(i - 30.5 + .12 * (q - 14)) < .25 + .16 * np.maximum(0, q - 9)) & (q > 9)
    G = stendi(nome, G0, lambda: [ostacolo(*asta((-1.46, .095, 1.15), (1.46, .095, 1.15), .014))] + [ostacolo(*asta((x, .57, .04), (x, .095, 1.15), .010)) for x in (-1.4, 0., 1.4)], [i * m for i in range(n)] + [i * m + j for i in range(0, n, 4) if not 27 < i < 34], broad(X[:, None] * 1.008, 0., s[None] * 1.03), n=50, massa=.04, tesa=12., piega=.05)
    G[:, -1, 1] += .055 * (1 - np.abs(np.sin(np.arange(n) * PI / 3))) - .02; strisce = [(i, i + 3, (A, B)[i // 3 % 2]) for i in range(0, n - 1, 3)]
    telo(o, G, .06, s[1], 'tela', A, (1, 3, 12), lambda ij, l: taglio(ij[:, 0], ij[:, 1]), strisce=strisce, doppio=True)
    for y, z, r in ((.60, .035, .020), (.095, 1.15, .016)): tubi(o, [(-1.46, y, z), (0, y, z), (1.46, y, z)], r, NAT, k=(8, 5, 4))
    for x in (-1.4, 0., 1.4): tubi(o, [(x, .02, .03), (x + .10, .045, .60), (x, .085, 1.14)], .011, NAT, 1, (7, 4, 3)); tubi(o, [(x, .585, .05), (x, .10, 1.14)], .008, NAT, 0, (6, 4, 3)); blocco(o, (.05, .72, .012), posa(x, .31, .012), .002, 'ruggine', SCURA, ultimo=1)
    return o.fine(.7, .3)
def tendone(): return tendone_('tendone', 63, BIANCO, VERDE)
def tendone2(): return tendone_('tendone2', 73, INTONACO, VERNICE)

# ---------------------------------------------------------------- salma e sacchi della spazzatura
def salma():  # sacco nero con la cerniera, maniglie e cartellino ai piedi; la testa e' verso +z
    o = Opera('salma', 64, (10, 28), 130); R = o.R; G = teloSalma(); e = 1 if normali(G)[..., 1].mean() > 0 else -1; N = sfoca(normali(G, e), 2)
    for l, p in enumerate((4, 8, 16)): Q, q = G[::p, ::p], N[::p, ::p]; a, b = Q.shape[:2]; u, w = np.meshgrid(np.linspace(0, 1, a), np.linspace(0, 1, b), indexing='ij'); o.metti(l, Q.reshape(-1, 3), q.reshape(-1, 3), np.stack([.001 + u * .498, .001 + w * .998], -1).reshape(-1, 2), 'plastica', griglia(a, b), NERO)
    for s in (-1, 1): [tondo(o, [(s * .345, .016, z - .11), (s * .385, .030 + R.uniform(0, .02), z - .07), (s * .41, .024, z + R.normal(0, .02)), (s * .385, .030 + R.uniform(0, .02), z + .07), (s * .345, .016, z + .11)], .0085, 'tela', NERO, k=(5, 3, 3), ultimo=1) for z in (-.62, .02, .62)]
    d = (40., 17.); toppa(o, G, *riquadro(d, (4.2, 2.1), (4, 3)), 'cemento', BIANCO, .006, ultimo=1); [toppa(o, G, *riquadro((d[0] + q[0], d[1] + q[1]), q[2:], (2, 2)), 'cemento', NERO, .0075, ultimo=0) for q in ((-.6, -1.1, 2.8, .14), (.2, -.3, 3.3, .12), (-1., .5, 2.2, .12), (1.8, 1.2, 1.2, .2))]
    return o.fine(.5)
def sacchiNeri():  # sacchi della spazzatura ammucchiati, con qualche rifiuto fuori
    o = Opera('sacchiNeri', 65, (11, 32), 150); R = o.R
    for k, c, m, y, t, i in ((0, (-.42, 0, .10), (.36, .33, .24), 0., NERO, 0), (1, (.30, 0, .18), (.38, .32, .26), .7, NERO, 0), (0, (0, 0, -.34), (.40, .30, .25), 1.75, NERO, 0), (1, (-.05, .30, 0), (.34, .30, .20), 1.2, NERO, .22), (1, (.72, 0, -.25), (.27, .24, .17), .35, BIANCO, 0)): mettiBusta(o, k, c, m, y, t, i)
    for x, z, y, t in ((.66, .36, .7, ROSSO), (-.62, .55, 2.1, NAT), (.12, .60, 1.4, NAT)): tornio(o, [(.002, 0), (.027, .002), (.033, .008), (.033, .108), (.027, .115, 1), (.002, .111)], (12, 7, 4), 'lamiera', t, posa(x, .033, z, y, PI / 2))
    for x, z, y in ((.46, .56, .3), (-.30, .52, 1.1), (.94, .10, 2.), (-.72, -.30, .6)): n = 6; u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n), indexing='ij'); G = np.stack([u * .105, .012 + .035 * np.abs(rum(np.stack([u, v, 0 * u + x * 9], -1), 1.3, 2)), v * .148], -1); telo(o, G, .04, .06, 'cemento', BIANCO, (1, 2, 5), T=posa(x, 0, z, y))
    foglie(o, [(R.uniform(-.8, .9), .004, R.uniform(.2, .75)) for _ in range(9)]); return o.fine(.7)

# ---------------------------------------------------------------- gabbioni e tomba
def gabbioni():  # tre gabbie di rete con dentro il telo pieno di terra; una e' strappata
    o = Opera('gabbioni', 66, (12, 34), 260); R = o.R; a, h, n, m = .53, 1.32, 21, 27
    for k in range(3):
        cx = (k - 1) * 1.135
        for nx, nz in [(0, 1), (0, -1)] + [(-1, 0)] * (k == 0) + [(1, 0)] * (k == 2):
            N3, T3, q = np.array([nx, 0., nz]), np.array([nz, 0., -nx]), R.random() * 9; i, j = np.meshgrid(np.arange(n), np.arange(m), indexing='ij'); u, v = i / (n - 1) * 2 - 1, j / (m - 1); pan = .050 * (1 - np.abs(u) ** 2.4) * np.sin(PI * np.clip(v * .86 + .10, 0, 1)) + .014 * rum(np.stack([u * 2, v * 3, 0 * u + q], -1), 1., 2); go = .5 * ((i % 2) + (j % 2)) / 1 ; sta = np.array([cx, 0, 0]) + T3 * (u * a)[..., None] + SU * (v * h)[..., None]; rete = sta + N3 * (a + pan)[..., None]; G = rete + N3 * ((.0055 + .0045 * rum(np.stack([u * 2.6 + 4, v * 3.4, 0 * u + q], -1), 1., 3)) * np.where(go == 1, 1., np.where(go == .5, .42, -.15)))[..., None]; rotto = k == 2 and nz == 1
            buco = (lambda ij, l: (((ij[:, 0] - 11.5) / 5.2) ** 2 + ((ij[:, 1] - 9.) / 7.2) ** 2 + .55 * rum(np.stack([ij[:, 0] * .35, ij[:, 1] * .35, 0 * ij[:, 0]], 1), 1., 2)) < 1) if rotto else None
            telo(o, G, .053, .051, 'tela', SABBIA, (1, 4, 10), buco, sfuma=1, alto=N3)
            for s in range(0, n, 2): J = [0, 7, 13, 20, 26]; P = (rete + N3 * .004)[s, J]; tondo(o, P if not (rotto and 7 < s < 16) else P[3:], .0027, 'ruggine', NAT, k=(3, 3, 3), ultimo=0, tappi=False)
            for s in range(0, m, 2): I = [0, 5, 10, 15, 20]; P = (rete + N3 * .006)[I, s]; tondo(o, P if not (rotto and 3 < s < 15) else P[3:], .0027, 'ruggine', NAT, k=(3, 3, 3), ultimo=0, tappi=False)
            if rotto: P = sta + N3 * (a - .035 + .03 * rum(np.stack([u * 3, v * 4, 0 * u], -1), 1., 3))[..., None]; telo(o, P[4:19, 2:18], .053, .051, 'terra', SABBIA, (2, 5, 14), alto=N3)
            bo = .5 * np.abs(rum(np.stack([u[:, 0] * 5, 0 * u[:, 0] + q, 0 * u[:, 0]], -1), 1., 2)) * .10; C = np.stack([rete[:, -1] + N3 * .012, rete[:, -1] + SU * (.018 + bo)[:, None] + N3 * .010, rete[:, -1] + SU * (.004 + bo)[:, None] - N3 * .030], 1); telo(o, C, .053, .04, 'tela', SABBIA, (1, 4, 10), alto=N3 + SU)  # orlo del telo rivoltato in cima
        for sx in (-1, 1): [tondo(o, [(cx + sx * a, 0, sz * a), (cx + sx * (a + .004), h * .5, sz * (a + .004)), (cx + sx * a, h + .02, sz * a)], .0085, 'ruggine', SCURA, k=(5, 3, 3), ultimo=1) for sz in (-1, 1)]
        s0 = R.random() * 9; alt = lambda x, z: 1.262 + .05 * rum(np.stack(np.broadcast_arrays(x, 0. * x + s0, z), -1), 2.6, 3) + .045 * np.clip(1 - ((x - cx) ** 2 + z ** 2) / .28, 0, 1); cumulo(o, alt, cx - a, -a, cx + a, a, (.11, .35, 1.06), 'terra', SABBIA); sassi_(o, 10, cx, 0, .42, .42, alt)
    x0 = 1.135 + .05; alt = lambda x, z: .30 * np.exp(-(((x - x0) / .30) ** 2 + ((z - .56) / .21) ** 2)) - .045 + .018 * rum(np.stack(np.broadcast_arrays(x, 0. * x, z), -1), 6., 3); cumulo(o, alt, x0 - .75, .40, x0 + .75, 1.10, (.055, .14, .4), 'terra', SABBIA); sassi_(o, 14, x0, .72, .42, .22, alt); return o.fine(1.)
def sassi_(o, n, x0, z0, a, b, alt, r=(.010, .032), strato='ghiaia', tinta=NAT):
    for _ in range(n): t, q = o.R.random() * 6.28, math.sqrt(o.R.random()); x, z = x0 + a * q * math.cos(t), z0 + b * q * math.sin(t); s = o.R.uniform(*r); y = float(alt(np.float64(x), np.float64(z))); y > -.02 and sasso(o, np.array([x, y + s * .3, z]), s, strato, tinta, ultimo=0)
def tomba():  # tumulo di terra con una croce fatta di due assi e un lumino
    o = Opera('tomba', 67, (12, 32), 170); R = o.R; alt = lambda x, z: .30 * np.clip(1 - np.abs(x / .50) ** 2.4 - np.abs(z / 1.05) ** 5, 0, 1) ** .62 - .035 + .030 * rum(np.stack(np.broadcast_arrays(x, 0. * x, z), -1), 5.5, 3); cumulo(o, alt, -.58, -1.12, .58, 1.12, (.05, .13, .36), 'terra', TERRAS)
    for _ in range(46): t, q = R.random() * 6.28, R.random() ** .5; x, z = .50 * q * math.cos(t), 1.02 * q * math.sin(t); s = R.uniform(.012, .045); sasso(o, np.array([x, float(alt(np.float64(x), np.float64(z))) + s * .2, z]), s, 'terra', TERRAS, ultimo=1 if s > .035 else 0, vivo=.35)
    for i in range(13): t = i / 13 * 2 * PI + R.normal(0, .07); s = R.uniform(.055, .085); sasso(o, np.array([.50 * math.cos(t) * (1 + .1 * abs(math.sin(t))), s * .22, 1.03 * math.sin(t)]), s, 'cemento', [SCURA, NAT][R.integers(2)], ultimo=2)
    tavola(o, (0, -.10, -1.), (.022, 1.08, -1.01), .088, .030, (0, 0, 1), 'assi', LEGNOS, .003, .006, rotta=.02); tavola(o, (-.30, .725, -.974), (.31, .765, -.976), .080, .026, (0, 0, 1), 'assi', LEGNOS, .003, .005, rotta=.015)
    for i in range(7): e = 1 if i % 2 else -1; p = np.array([.014, .745, -.99]); d = np.array([math.cos(.78 * e), math.sin(.78 * e), 0]); w = np.array([-d[1], d[0], 0]) * (i - 3) * .0052; tondo(o, [p + w - d * .062, p + w - d * .058 + [0, 0, .032], p + w + d * .058 + [0, 0, .034], p + w + d * .062, p + w + d * .056 - [0, 0, .028], p + w - d * .056 - [0, 0, .028], p + w - d * .062], .0032, 'juta', INTONACO, k=(4, 3, 3), ultimo=0, tappi=False)
    da = conta(o); y = float(alt(np.float64(.16), np.float64(-.70))); tornio(o, [(.004, 0), (.030, .002), (.034, .012), (.036, .085), (.030, .098, 1), (.028, .094)], (12, 7, 4), 'plastica', VERNICE, posa(.16, y - .01, -.70, 0, .06, -.05)); liscia(o, da); tornio(o, [(.031, .098), (.033, .108), (.020, .124), (.004, .128)], (10, 6, 4), 'ruggine', SABBIA, posa(.16, y - .01, -.70, 0, .06, -.05))
    for i in range(9): a = R.normal(0, .5); d = np.array([math.sin(a) * .9 - .25, .35, math.cos(a)]); p = np.array([-.10 + R.normal(0, .035), float(alt(np.float64(-.1), np.float64(-.62))) + .012 + i * .002, -.72 + R.normal(0, .03)]); [V.carta(o.M[l], p, d * [1, .35, 1], SU, .30, .13, V.SECCA[R.integers(2)], 1, 0., .35, (0, 0), 0., .3) for l in range(2)]  # fiori secchi
    return o.fine(.7)

# ---------------------------------------------------------------- pietra: aiuola, fontana; terracotta: vasi
def aiuola():  # quadrato di terra attorno a un albero di strada, con i cordoli; in mezzo passa il tronco
    o = Opera('aiuola', 68, (10, 28), 140); R = o.R
    for k in range(4):
        T = compone(posa(yaw=k * PI / 2), posa(R.normal(0, .006) + .03 * (k == 2), .035 + .02 * (k == 1), .655 + .035 * (k == 2), R.normal(0, .010) + .06 * (k == 2), R.normal(0, .02) + .05 * (k == 2)))
        blocco(o, (.655, .19, .115), compone(T, posa(-.375, 0, 0, R.normal(0, .008))), .013, 'cemento', [SCURA, NAT][k % 2], .9, .003, 2, .03 * (k == 2)); blocco(o, (.655, .19, .115), compone(T, posa(.292 + .02 * (k == 2), 0, .002, R.normal(0, .008), 0, R.normal(0, .008))), .013, 'cemento', [SCURA, NAT][k % 2], .9, .003, 2, .02)
    alt = lambda x, z: .032 + .026 * rum(np.stack(np.broadcast_arrays(x, 0. * x, z), -1), 4., 3) + .05 * np.exp(-(x * x + z * z) / .06); cumulo(o, alt, -.62, -.62, .62, .62, (.09, .25, 1.24), 'terra', TERRAS); sassi_(o, 34, 0, 0, .58, .58, alt, (.008, .024)); g = lambda: R.uniform(-.58, .58)
    foglie(o, [(x, float(alt(np.float64(x), np.float64(z))) + .004, z) for x, z in ((g(), g()) for _ in range(38))], (.06, .115), ultimo=1); foglie(o, [(R.uniform(-.72, .72), -.055 + .0, s * R.uniform(.73, .80)) for s in (-1, 1) for _ in range(5)], (.06, .11)); return o.fine(.6)
def fioriera():  # cassone di assi con la terra secca e quel che resta dei fiori
    o = Opera('fioriera', 69, (10, 28), 140); R = o.R; L, P, h = 1.22, .43, .42
    for i in range(3):
        y = .075 + i * .135; [tavola(o, (-L / 2, y + R.normal(0, .002), s * (P / 2 - .012)), (L / 2 + R.normal(0, .006), y + R.normal(0, .003), s * (P / 2 - .012)), .128, .024, (0, 0, s), 'assi', [NAT, LEGNOS][R.integers(2)], .004, .004, rotta=.04 if (i, s) == (2, 1) else 0.) for s in (-1, 1)]; [tavola(o, (s * (L / 2 - .014), y, -P / 2 + .026), (s * (L / 2 - .014), y, P / 2 - .026), .128, .024, (s, 0, 0), 'assi', LEGNOS, .004, .003) for s in (-1, 1)]
    for sx in (-1, 1): [blocco(o, (.052, h + .012, .052), posa(sx * (L / 2 - .04), h / 2, sz * (P / 2 - .05)), .004, 'assi', LEGNOS, ultimo=1) for sz in (-1, 1)]; [bullone(o, (sx * (L / 2 - .05), .075 + i * .135, sz * (P / 2 + .001)), (0, 0, sz), .007, .003) for i in range(3) for sz in (-1, 1)]
    for sx in (-1, 1): [tavola(o, (sx * (L / 2 - .06), h + .004, -P / 2 - .012), (sx * (L / 2 - .06), h + .004, P / 2 + .012), .10, .020, SU, 'assi', NAT, .004, .002) for _ in range(1)]
    for s in (-1, 1): tavola(o, (-L / 2 - .02, h + .006, s * (P / 2 - .018)), (L / 2 + .02, h + .006 + R.normal(0, .003), s * (P / 2 - .018)), .075, .020, SU, 'assi', NAT, .004, .004)
    alt = lambda x, z: .345 + .022 * rum(np.stack(np.broadcast_arrays(x, 0. * x, z), -1), 6., 3); cumulo(o, alt, -L / 2 + .03, -P / 2 + .03, L / 2 - .03, P / 2 - .03, (.075, .2, 1.2), 'terra', TERRAS)
    for i in range(30):
        x, z = R.uniform(-.52, .52), R.uniform(-.13, .13); a = R.random() * 6.28; d = np.array([math.cos(a) * .45, 1., math.sin(a) * .45]); l = R.uniform(.16, .34); r = (V.SECCA + V.SECCA + V.ALTA + V.ERBA)[R.integers(8)]
        for k in range(3 if i % 5 == 0 else 2 if i % 2 == 0 else 1): V.carta(o.M[k], (x, .335, z), d, (math.sin(a * 2), .2, math.cos(a * 2)), l, l * (.9 + .5 * k), r, 2 if k == 0 else 1, 0., .5 * R.random(), (0, 0), 0., .5)
    for i in range(7): x, z = R.uniform(-.5, .5), R.uniform(-.12, .12); d = np.array([R.normal(0, .3), 1., R.normal(0, .3)]); b = R.normal(0, .25, 3); l = R.uniform(.18, .38); tondo(o, [np.array([x, .33, z]) + d * l * t + b * l * t * t for t in np.linspace(0, 1, 5)], np.linspace(.0045, .0018, 5), 'legno', LEGNOS, k=(5, 3, 3), ultimo=1)
    foglie(o, [(R.uniform(-.5, .5), .362, R.uniform(-.14, .14)) for _ in range(10)]); return o.fine(.6)
def fontana():  # fontana di pietra con due piatti: l'acqua e' ferma e nera, piena di foglie
    o = Opera('fontana', 70, (16, 46), 340); R = o.R; g = lambda n, s: (np.arange(n) + s) / n * 2 * PI
    tornio(o, [(2.36, 0), (2.36, .085), (2.345, .105, 1), (2.27, .118), (2.215, .150), (2.20, .20), (2.20, .395), (2.215, .43), (2.27, .455, 1), (2.31, .462), (2.325, .485), (2.325, .53), (2.305, .553), (2.27, .56, 1), (1.995, .56), (1.975, .548), (1.965, .52, 1), (1.965, .04)], (72, 32, 14), 'cemento', MARMO, rumore=.006, fughe=g(16, .37))
    tornio(o, [(.50, .02), (.50, .30), (.485, .335), (.44, .35, 1), (.40, .355), (.33, .40), (.255, .50), (.205, .64), (.190, .80), (.205, .95), (.255, 1.045), (.30, 1.07, 1), (.30, 1.10), (.36, 1.115), (.55, 1.165), (.72, 1.25), (.83, 1.345), (.872, 1.395), (.875, 1.425), (.855, 1.445, 1), (.80, 1.445), (.775, 1.425), (.62, 1.335), (.40, 1.29), (.16, 1.285, 1), (.150, 1.33), (.105, 1.42), (.098, 1.52), (.130, 1.60), (.17, 1.63, 1), (.30, 1.665), (.375, 1.715), (.385, 1.74), (.365, 1.75, 1), (.24, 1.715), (.09, 1.71, 1), (.085, 1.76), (.115, 1.81), (.12, 1.86), (.085, 1.92), (.045, 1.955), (.002, 1.965)], (36, 18, 8), 'cemento', MARMO, rumore=.004)
    da = conta(o); tornio(o, [(.45, .275), (1.2, .275), (1.97, .275)], (40, 20, 10), 'plastica', NERO); tornio(o, [(.002, 1.345), (.33, 1.345), (.64, 1.345)], (24, 12, 6), 'plastica', NERO); liscia(o, da)
    P = [(q * math.cos(t), .277, q * math.sin(t)) for t, q in ((R.random() * 6.28, R.uniform(.55, 1.93) ** 1) for _ in range(70))] + [(1.90 * math.cos(t), .278 + i * .0006, 1.90 * math.sin(t)) for i, t in enumerate(R.normal(2.2, .35, 45))]; foglie(o, P, (.06, .12), N=SU, ultimo=1); foglie(o, [(.5 * math.cos(t), 1.348, .5 * math.sin(t)) for t in R.random(9) * 6.28], N=SU)
    for t, q, s in ((.6, 1.3, .16), (.9, 1.62, .11), (4., 1.1, .13)): sasso(o, np.array([q * math.cos(t), .25, q * math.sin(t)]), s, 'cemento', SCURA, 2)
    for x, z, y, m, i in ((.35, -2.52, .3, (.62, .15, .24), 0.), (-.42, -2.58, -.4, (.34, .15, .24), .08), (1.02, -2.36, .9, (.26, .12, .2), .1), (-2.15, 1.25, 1.1, (.30, .13, .22), .05)): blocco(o, m, posa(x, m[1] / 2 - .005, z, y, i, R.normal(0, .04)), .012, 'cemento', MARMO, .9, .006, 2, .07)
    [sasso(o, np.array([.2 + R.normal(0, .5), .008, -2.55 + R.normal(0, .12)]), R.uniform(.012, .035), 'cemento', MARMO, 0) for _ in range(22)]; tondo(o, [(0, 1.95, 0), (.01, 2.02, .004), (.05, 2.05, .01)], .011, 'ruggine', VERDE, k=(8, 5, 3), ultimo=1); return o.fine(1.3)
VASO = lambda r, h: [(.002, 0), (r * .62, 0, 1), (r * .66, h * .02), (r * .84, h * .77), (r * .85, h * .80, 1), (r * .97, h * .80), (r, h * .82), (r, h * .97), (r * .97, h, 1), (r * .87, h), (r * .85, h * .97), (r * .80, h * .70)]
def vaso():  # vaso di terracotta con la terra secca e qualche stelo
    o = Opera('vaso', 71, (4, 11), 32); R = o.R; tornio(o, VASO(.1, .4), (18, 9, 5), 'grezzo', COTTO, rumore=.0015, f=12.); alt = lambda x, z: .345 + .012 * rum(np.stack(np.broadcast_arrays(x, 0. * x, z), -1), 16., 2); tornio(o, [(.002, .352), (.045, .348), (.084, .338)], (10, 6, 4), 'terra', TERRAS, rumore=.006, f=20.)
    for i in range(5): d = np.array([R.normal(0, .35), 1., R.normal(0, .35)]); b = R.normal(0, .3, 3); l = R.uniform(.05, .13); tondo(o, [np.array([R.normal(0, .03), .335, R.normal(0, .03)]) + d * l * t + b * l * t * t for t in np.linspace(0, 1, 4)], [.0032, .0028, .0022, .0014], 'legno', LEGNOS, k=(4, 3, 3), ultimo=0)
    return o.fine(.4)
def piantina():  # vasetto con una pianta ancora viva
    o = Opera('piantina', 72, (3.5, 9), 30); R = o.R; tornio(o, VASO(.056, .095), (14, 8, 5), 'grezzo', COTTO, rumore=.0008, f=20.); tornio(o, [(.002, .086), (.047, .082)], (8, 6, 4), 'terra', TERRAS)
    for i in range(12):
        a = i * 2.4 + R.normal(0, .3); e = .28 + .85 * (i % 4) / 3; d = np.array([math.cos(a) * e, 1., math.sin(a) * e]); l = R.uniform(.115, .165); r = [('erbe', 0, .5, .5, .5), V.PERVINCA[0], V.CELIDONIA][R.integers(3)]
        for k in range(3 if i % 4 == 0 else 2 if i % 2 == 0 else 1): V.carta(o.M[k], (math.cos(a) * .012, .084, math.sin(a) * .012), d, (-math.cos(a), .7, -math.sin(a)), l, l * (.72 + .3 * k), r, 2 if k == 0 else 1, .15, .7, (0, 0), 0., 1., np.array([0, .10, 0]), .4)
    return o.fine(.3)
def piantaSecca():  # ficus morto in un vaso: poche foglie secche ancora attaccate, le altre per terra
    o = Opera('piantaSecca', 74, (6, 17), 60); R = o.R; tornio(o, VASO(.185, .33), (20, 10, 5), 'grezzo', [COTTO][0], rumore=.002, f=9.); tornio(o, [(.002, .290), (.08, .288), (.155, .278)], (12, 7, 4), 'terra', TERRAS, rumore=.010, f=14.); punte = []
    def ramo(p, d, l, r, liv):
        q = [np.array(p, float)]; e = uni(d); b = R.normal(0, .5, 3) * [1, .4, 1]
        for i in range(6): e = uni(e + b * .16 + R.normal(0, .09, 3) + SU * .05); q.append(q[-1] + e * l / 6)
        tondo(o, q, np.linspace(r, r * .45, 7), 'legno', [NAT, LEGNOS][liv > 0], k=((7, 5, 3), (5, 3, 3), (4, 3, 3))[liv], ultimo=2 if liv < 2 else 0, tappi=liv > 0)
        if liv < 2:
            for i in ((2, 3, 4, 5, 6) if liv == 0 else (2, 4, 6)): a = R.random() * 6.28; ramo(q[i], e * .75 + np.array([math.cos(a), .45, math.sin(a)]) * .8, l * R.uniform(.42, .62), r * .42, liv + 1)
        if liv > 0: punte.extend([(q[i], uni(q[i] - q[i - 1]), liv) for i in (3, 5, 6)])
    ramo((0, .27, 0), (.06, 1, .03), .62, .013, 0); ramo((.03, .27, .02), (.35, 1, -.2), .46, .009, 0)
    for i, (p, d, liv) in enumerate(punte):
        if R.random() < .30: continue
        e = d * .5 + R.normal(0, .4, 3) - SU * R.uniform(.5, 1.3); l = R.uniform(.075, .125); r = V.FOGLIE[R.integers(4)]; [V.carta(o.M[k], p, e, R.normal(0, 1, 3) + [0, .3, 0], l * (1 + .6 * k), l * (.8 + .5 * k), r, 1, .3, .8, (0, 0), 0., .4) for k in range(3 if i % 5 == 0 else 2 if i % 2 == 0 else 1)]
    foglie(o, [(q * math.cos(t), .004, q * math.sin(t)) for t, q in ((R.random() * 6.28, R.uniform(.18, .42)) for _ in range(22))], (.07, .11), ultimo=1); foglie(o, [(q * math.cos(t), .292, q * math.sin(t)) for t, q in ((R.random() * 6.28, R.uniform(.0, .12)) for _ in range(7))], (.07, .10)); return o.fine(.6)
CAMPO = dict(tendaCampo=tendaCampo, reteMimetica=reteMimetica, tendone=tendone, tendone2=tendone2, salma=salma, sacchiNeri=sacchiNeri, gabbioni=gabbioni, tomba=tomba, aiuola=aiuola, fioriera=fioriera, fontana=fontana, vaso=vaso, piantina=piantina, piantaSecca=piantaSecca)
