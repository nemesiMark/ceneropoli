# Grattacieli oltre il confine, fatti con Blender: torri bombardate che si vedono solo da lontano, dalle vie lunghe e dai tetti.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P sfondo.py -- <nome,nome|tutti> [cartella uscita]
# Due livelli: 0 per la fila più vicina, 1 per le altre due. Qui ci sono la forma e i danni; finestre, sporco e fuliggine li disegna lo shader di js/sfondo.js.
# Origine nell'angolo della pianta, al piede della torre: x da 0 a W, z da 0 a D, y in alto.
# Ogni punto: posizione, normale, tipo (TIPI), lunghezza del muro, u e v. Sui muri u e v sono la posizione prima di ogni inclinazione (u a destra per chi guarda da fuori); altrove u è la luce che arriva, da 0 a 1, e v la quota.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from muri import *
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['tutti']; FUORI = arg[1] if len(arg) > 1 else '/tmp/cnp/palazzi/sfondo'
TIPI = dict(muro=0, cemento=1, interno=2, tetto=3, ferro=4, parati=5); SU = np.array([0., 1, 0]); SOLAIO, MURO = .30, .38
# colpi: centro (parte di W, piano, parte di D) e raggi in metri. cima: piano a cui il tetto è crollato e pendenza del taglio verso x e z, in piani. nudi: da quel piano in su resta lo scheletro.
# piega: il blocco sopra quel piano si è seduto di lato. pende: gradi di tutta la torre. sopra: che cosa resta sul tetto
TORRI = {
    'bassa': dict(W=30, D=16, n=10, colpi=[(.95, 10, .9, 7, 6, 7), (.3, 5.4, 1, 3.4, 3.2, 4)], sopra='casotto serbatoi antenna'),
    'bucata': dict(W=26, D=16, n=14, colpi=[(.22, 9.5, 1, 3.6, 4.4, 5), (.8, 5.5, .1, 4, 3.4, 5), (1, 12.4, .5, 4, 5, 4)], sopra='casotto cartellone serbatoi'),
    'tagliata': dict(W=24, D=18, n=16, colpi=[(.1, 6.5, .9, 4, 4, 5)], cima=(13.2, -6.5, 2.5)),
    'aperta': dict(W=32, D=15, n=12, colpi=[(1, 9.5, .5, 8, 17, 15), (.25, 3.5, 1, 3, 3, 4)], sopra='casotto antenna'),
    'moncone': dict(W=30, D=22, n=9, colpi=[(.75, 8, .9, 8, 11, 9)], cima=(6.2, 3.5, -3.2)),
    'piegata': dict(W=24, D=16, n=17, colpi=[(.15, 7, 1, 3.4, 4, 4)], piega=(11, 13.), sopra='casotto antenna'),
    'spigolo': dict(W=22, D=22, n=24, colpi=[(1.02, 21, 1.02, 9, 26, 9), (.1, 10.5, .5, 4, 5, 5)], sopra='antenna'),
    'scheletro': dict(W=24, D=20, n=22, colpi=[(.05, 21, .1, 9, 12, 9), (.7, 8, 1, 4, 4.5, 5)], nudi=13),
    'forata': dict(W=28, D=16, n=26, colpi=[(.56, 17, .5, 7, 9, 22), (.95, 25.5, .1, 8, 9, 8)], sopra='casotto antenna'),
    'pendente': dict(W=20, D=18, n=20, colpi=[(0, 12.5, .8, 6, 7, 7)], cima=(18.4, 3.4, 2.4), pende=7.),
    'torre': dict(W=20, D=20, n=30, colpi=[(.5, 21.5, 1, 4.4, 6, 5), (1, 13, .3, 5, 6, 5), (0, 29.6, 0, 9, 12, 9)], sopra='casotto antenna'),
    'telaio': dict(W=24, D=24, n=34, colpi=[(.95, 31, .8, 11, 17, 12), (.3, 12, 1, 4, 5, 4)], cima=(32.6, -4, 3), nudi=23),
    'gigante': dict(W=26, D=24, n=38, colpi=[(.3, 37, 1, 11, 22, 10), (.9, 19, 1, 5, 6, 5), (0, 27, .3, 4, 5, 5)], sopra='antenna'),
}


def contorni(f, X, Y):  # anelli chiusi attorno alla zona in cui f > 0: antiorari i bordi, orari i buchi
    g = np.pad(f, 1, constant_values=-1e9); xs, ys = np.concatenate([X[:1], X, X[-1:]]), np.concatenate([Y[:1], Y, Y[-1:]]); s = g > 0; c = s[:-1, :-1].astype(int) + s[1:, :-1] + s[1:, 1:] + s[:-1, 1:]; via, out = {}, []
    for i, j in np.argwhere((c > 0) & (c < 4)).tolist():
        q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; e = [bool(s[k]) for k in q]; lato = lambda k: tuple(sorted((q[k], q[(k + 1) % 4])))
        for k in range(4):
            if e[k] and not e[(k + 1) % 4]: via[lato(k)] = lato(next(h % 4 for h in range(k + 1, k + 4) if not e[h % 4] and e[(h + 1) % 4]))
    def punto(l): a, b = l; p, q = g[a], g[b]; t = 0. if q < -1e8 else 1. if p < -1e8 else p / (p - q); return xs[a[0]] + (xs[b[0]] - xs[a[0]]) * t, ys[a[1]] + (ys[b[1]] - ys[a[1]]) * t
    while via:
        l, a = next(iter(via)), []
        while l in via: a.append(punto(l)); l = via.pop(l)
        a = np.array(a); out.append(a[np.abs(a - np.roll(a, 1, 0)).sum(1) > 1e-6])
    return [a for a in out if len(a) > 2]


def area(a): b = np.roll(a, -1, 0); return .5 * float(np.sum(a[:, 0] * b[:, 1] - b[:, 0] * a[:, 1]))


def sfoltisci(a, tol):  # toglie i punti che cambiano il contorno meno di tol
    def dp(p):
        d = p[-1] - p[0]; l = math.hypot(*d); q = np.abs((p[:, 0] - p[0, 0]) * d[1] - (p[:, 1] - p[0, 1]) * d[0]) / l if l > 1e-6 else np.hypot(*(p - p[0]).T); k = int(q.argmax()); return [0, len(p) - 1] if len(p) < 3 or q[k] <= tol else dp(p[:k + 1])[:-1] + [k + i for i in dp(p[k:])]
    a = np.roll(a, -int((a[:, 0] + a[:, 1]).argmin()), 0); j = int(np.hypot(*(a - a[0]).T).argmax()); b = np.vstack([a, a[:1]]); return a[dp(b[:j + 1])[:-1] + [j + i for i in dp(b[j:])][:-1]]


def zone(f, X, Y, tol, minimo):  # ogni zona rimasta: [bordo, buco, buco…]
    an = [sfoltisci(a, tol) for a in contorni(f, X, Y)]; an = [(area(a), a) for a in an if len(a) > 2]; bordi = sorted([q for q in an if q[0] > minimo], key=lambda q: q[0]); r = [[a] for _, a in bordi]
    def dentro(p, a): b = np.roll(a, -1, 0); k = (a[:, 1] > p[1]) != (b[:, 1] > p[1]); return np.sum(k & (p[0] < a[:, 0] + (p[1] - a[:, 1]) * (b[:, 0] - a[:, 0]) / np.where(k, b[:, 1] - a[:, 1], 1))) % 2 == 1
    for s, a in an:
        if s < -minimo * .6:
            for (_, b), z in zip(bordi, r):
                if dentro(a.mean(0) * .02 + a[0] * .98, b): z.append(a); break
    return r


class Torre(Pezzo):
    pende = pianta = None  # pende: giro e spostamento di tutto il blocco, dopo ogni altro. pianta: misure e danni del blocco, per la luce
    def metti(s, liv, P, N, F, st, U=None, L=0., **_):
        P = np.asarray(P, float); n = len(P); N = np.array(np.broadcast_to(np.asarray(N, float), (n, 3)))
        for M, t in s.T or []: P = P @ np.asarray(M).T + t; N = N @ np.asarray(M).T
        D = np.zeros((n, 4)); D[:, 0] = TIPI[st]; D[:, 1] = L; D[:, 2:] = np.stack([s.luce(P), P[:, 1]], 1) if U is None else U
        if s.pende: P = P @ s.pende[0].T + s.pende[1]; N = N @ s.pende[0].T
        for l in ([liv] if isinstance(liv, int) else liv): s.q[l].append((np.concatenate([P, N, D], 1), np.asarray(F, int).reshape(-1, 3)))
    def luce(s, P):  # da 0 a 1: entra dove mancano le pareti attorno e il solaio sopra
        W, D, n1, nudi, campo = s.pianta; Q = np.clip(P, (.05, -9, .05), (W - .05, 1e3, D - .05)); r = np.zeros(len(P))
        for a in np.arange(12) * math.pi / 6 + .01:
            dx, dz = math.cos(a), math.sin(a); d = np.minimum(((W if dx > 0 else 0) - Q[:, 0]) / dx, ((D if dz > 0 else 0) - Q[:, 2]) / dz); E = Q + d[:, None] * np.array([dx, .12, dz]); r += np.where(E[:, 1] > nudi * H, 1, np.clip((1.4 - campo(E)) / 1.6, 0, 1)) / (1 + (d / 6) ** 2)
        return np.where(P[:, 1] > n1 * H - .05, 1, np.clip(r / 6 + .6 * np.clip(.5 - campo(Q + SU * 3), 0, 1), .03, 1))
    def fine(s):
        out = []
        for q in s.q:
            c = np.cumsum([0] + [len(W) for W, _ in q]); W = np.concatenate([W for W, _ in q]); F = np.concatenate([F + c[i] for i, (_, F) in enumerate(q)]); a, b, e = (W[F[:, i], :3] for i in range(3)); g = np.cross(b - a, e - a); si = np.linalg.norm(g, axis=1) > 1e-4; F, g = F[si], g[si]; giu = (g * W[F[:, 0], 3:6]).sum(1) < 0; F[giu] = F[giu][:, ::-1]
            _, ix, inv = np.unique(np.round(W * [100, 100, 100, 40, 40, 40, 1, 1, 50, 50]).astype(int), axis=0, return_index=True, return_inverse=True); F = inv.ravel()[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; out.append((W[ix], F))
        s.liv = out; dico('%-10s' % s.nome, 'triangoli', [len(F) for _, F in out], 'vertici', [len(W) for W, _ in out]); return s
    def foglia(s, liv, an, o, t, m, L, bordo, spessore, st, dietro, tutti=False):  # lastra piana con buchi e spessore: un muro o un solaio. o = origine, t e w = assi, m = normale
        w = np.cross(m, t); Q = np.concatenate(an); F = triangoli(an); P = o + Q[:, :1] * t + Q[:, 1:] * w; s.metti(liv, P, m, F, st, U=Q if st == 'muro' else None, L=L); s.metti(liv, P - m * spessore, -m, F, dietro); x0, y0, x1, y1 = bordo; rotti = []
        for a in an:
            for p, q in zip(a, np.roll(a, -1, 0)):
                fermo = any(abs(p[i] - c) < .03 and abs(q[i] - c) < .03 for i, c in ((0, x0), (0, x1), (1, y0), (1, y1))); d = q - p; n = uni(d[1] * t - d[0] * w)
                if not fermo: rotti.append((o + (p[0] + q[0]) / 2 * t + (p[1] + q[1]) / 2 * w, n, float(np.hypot(*d))))
                if fermo and not tutti: continue
                A, B = o + p[0] * t + p[1] * w, o + q[0] * t + q[1] * w; s.metti(liv, [A, B, B - m * spessore, A - m * spessore], n, [[0, 1, 2], [0, 2, 3]], 'cemento')
        return rotti
    # ------------------------------------------------ un blocco di piani da n0 a n1, con i suoi danni
    def blocco(s, W, D, n0, n1, colpi, cima=None, nudi=99, rotto=None, sopra=''):
        R, X1 = s.R, lambda a, b, p: np.linspace(a, b, max(3, round((b - a) / p)) + 1)
        def campo(P, a=1.3, f=.19, k=0):  # distanza in metri dalla zona crollata: sotto zero non resta niente
            d = np.full(P.shape[:-1], 60.)
            for c, r in colpi: d = np.minimum(d, (np.linalg.norm((P - c) / r, axis=-1) - 1) * r.min())
            if cima: d = np.minimum(d, ((cima[0] + cima[1] * (P[..., 0] / W - .5) + cima[2] * (P[..., 2] / D - .5)) * H - P[..., 1]) * .7)
            if rotto is not None: d = np.minimum(d, (P[..., 1] - rotto) * .7)
            return d + a * rum(P, f, 3, s.seme + k)
        s.pianta = W, D, n1, nudi, campo
        y0, y1 = n0 * H, n1 * H + 1.05
        for o, t, m, L in (((0, 0, D), (1, 0, 0), (0, 0, 1), W), ((W, 0, D), (0, 0, -1), (1, 0, 0), D), ((W, 0, 0), (-1, 0, 0), (0, 0, -1), W), ((0, 0, 0), (0, 0, 1), (-1, 0, 0), D)):
            o, t, m = (np.array(q, float) for q in (o, t, m)); X, Y = X1(0, L, 1.), X1(y0, y1, 1.1); u, v = np.meshgrid(X, Y, indexing='ij'); cu, cv = np.floor(np.clip(u, 0, L - .01) / 3.2), np.floor(v / H)  # le rotture seguono un poco pilastri e solai
            f = campo(o + (u + .72 * ((cu + .5) * 3.2 - u))[..., None] * t + (v + .72 * ((cv + .5) * H - v))[..., None] * SU - m * .6, 2.3, .23) - .8 + 1.1 * rum(np.stack([u, v, v * 0 + m[0] * 7 + m[2] * 3], -1), .55, 2, s.seme)
            if nudi < 99: f = np.minimum(f, (nudi + np.round(4.2 * rum(np.stack([cu * 3.2, cu * 0, cu * 0 + m[0] * 9 + m[2] * 5], -1), .17, 2, s.seme + 2))) * H + .5 + .7 * rum(np.stack([u, v, v * 0], -1), .5, 2, 4) - v)
            for l, tol, mi in ((0, .32, 2.), (1, .85, 7.)):
                for an in zone(f, X, Y, tol, mi): s.foglia(l, an, o, t, m, L, (0, y0, L, y1), MURO, 'muro', 'interno')
        # solai: solo dove si vede dentro
        X, Z = X1(.08, W - .08, 1.5), X1(.08, D - .08, 1.5); x, z = np.meshgrid(X, Z, indexing='ij'); aperto = {}
        for k in range(n0, n1 + 1):
            P = np.stack([x, x * 0 + k * H, z], -1); f = campo(P, 1.5, .24, 3) + .7; vede = min(float(campo(P + [0, d, 0]).min()) for d in (-2.6, 0, 2.6)) < 1.3 or k >= nudi - 2; aperto[k] = vede
            if not vede and k < n1: continue
            for l, tol, mi in ((0, .4, 3.), (1, 1., 9.)):
                for an in zone(f.T, Z, X, tol, mi):
                    an = [a[:, ::-1] for a in an]; an = [a[::-1] for a in an]  # il verso si rovescia con gli assi: bordo di nuovo antiorario
                    rotti = s.foglia(l, [np.stack([a[:, 0], -a[:, 1]], 1)[::-1] for a in an], np.array([0, k * H, 0.]), np.array([1., 0, 0]), SU, 0., (.08, .08 - D, W - .08, -.08), SOLAIO, 'tetto' if k == n1 else 'cemento', 'interno', True)
                    s.sporge(l, rotti, k, D)
        def vivo(x, z, k, resta): return 0 <= k < n1 and campo(np.array([[x, k * H + .4, z], [x, (k + 1) * H - .4, z]])).min() > -resta
        # pilastri e nucleo delle scale: reggono più dei solai, e quelli rotti restano in piedi a metà
        nx, nz = max(2, round(W / 6)), max(2, round(D / 6))
        for i in range(nx + 1):
            for j in range(nz + 1):
                if 0 < i < nx and 0 < j < nz and (i + j) % 2: continue
                px, pz = .55 + (W - 1.1) * i / nx, .55 + (D - 1.1) * j / nz; da = None
                for k in range(n0, n1 + 1):
                    si = k < n1 and (aperto[k] or aperto[k + 1]) and vivo(px, pz, k, 1.6)
                    if si and da is None: da = k
                    if not si and da is not None:
                        cade = k < n1 and not vivo(px, pz, k, 1.6); s.cassa((0, 1) if i in (0, nx) and j in (0, nz) or k - da > 2 else 0, (px - .27, da * H, pz - .27), (px + .27, k * H - (0 if cade else SOLAIO), pz + .27), 'cemento', 'bt')
                        if cade: a = R.uniform(-.25, .25, 2); s.T = [(giro('x', a[0]) @ giro('z', a[1]), np.array([px, k * H - .1, pz]))]; s.cassa(0, (-.25, 0, -.25), (.25, R.uniform(.6, 2.4), .25), 'cemento', 'b'); s.T = None
                        da = None
        cx, cz = W * .46, D * .5; da = next((k for k in range(n0, n1) if aperto[k]), None)
        if da is not None:
            a = da
            while a < n1 and vivo(cx, cz, a, 3.2): a += 1
            if a > da:
                for dx, dz, h in ((-2.6, -3.2, 0), (0, -3.2, .9), (-2.6, 0, 1.7), (0, 0, .4)): s.cassa((0, 1), (cx + dx, da * H - H, cz + dz), (cx + dx + 2.6, a * H + (1.8 if a == n1 else -h), cz + dz + 3.2), 'parati', 'b')
        for k in range(n0, n1):  # tramezzi rimasti nei piani aperti
            if aperto[k] and aperto[k + 1]:
                for _ in range(3):
                    lungo = R.random() < .5; a, q = (R.integers(0, nz) if lungo else R.integers(0, nx)), (R.uniform(.15, .85) * (W if lungo else D)); p0 = np.array([q, k * H, D * a / nz + .5]) if lungo else np.array([W * a / nx + .5, k * H, q]); d = np.array([0, 0, D / nz - 1]) if lungo else np.array([W / nx - 1, 0, 0]); e = np.array([.12, 0, 0]) if lungo else np.array([0, 0, .12])
                    if campo(p0 + d / 2 + SU * 1.5) > .9: s.cassa(0, p0, p0 + d + e + SU * (H - SOLAIO), 'parati', 'bt')
        def libero(x, z, r): return campo(np.array([[x + a, n1 * H, z + b] for a in (-r, r) for b in (-r, r)])).min() > 1.2
        y = n1 * H
        if 'casotto' in sopra and libero(W * .46, D * .5, 3): s.cassa((0, 1), (W * .46 - 3, y, D * .5 - 2.4), (W * .46 + 2.6, y + 3.4, D * .5 + 2.6), 'cemento', 'b'); s.cassa(0, (W * .46 - 3.3, y + 3.4, D * .5 - 2.7), (W * .46 + 2.9, y + 3.65, D * .5 + 2.9), 'cemento')
        if 'serbatoi' in sopra:
            for q in (.13, .24):
                if libero(W * q, D * .3, 1.2): s.tubo([(W * q, y + .9, D * .3), (W * q, y + 3.3, D * .3)], 1.15, 'ferro', (9, 6), True); s.cassa(0, (W * q - .8, y, D * .3 - .8), (W * q + .8, y + .9, D * .3 + .8), 'ferro', 'bt')
        if 'cartellone' in sopra and libero(W * .7, D * .9, 2):
            for i in range(5): a = W * .5 + i * 2.5; s.cassa((0, 1) if i % 2 == 0 else 0, (a, y, D - 1.2), (a + .18, y + 6.4 - (i == 4) * 2.2, D - 1.02), 'ferro', 'b')
            s.cassa((0, 1), (W * .5, y + 2.2, D - 1), (W * .5 + 6.4, y + 6.2, D - .9), 'ferro'); s.cassa(0, (W * .5 + 6.4, y + 2.2, D - 1), (W * .5 + 10.2, y + 2.4, D - .8), 'ferro'); s.T = [(giro('z', -.5), np.array([W * .5 + 7, y + 2.6, D - .9]))]; s.cassa(0, (0, 0, 0), (2.6, 3.2, .1), 'ferro'); s.T = None
        if 'antenna' in sopra:
            a = next(((W * i, D * j) for i, j in ((.72, .32), (.3, .7), (.7, .7), (.3, .3)) if libero(W * i, D * j, .6)), None)
            if a: h, b = R.uniform(9, 15), R.uniform(-.9, .9); s.tubo([(a[0], y, a[1]), (a[0] + b * .1, y + h * .55, a[1]), (a[0] + b, y + h, a[1] + b * .6)], [.2, .14, .07], 'ferro', (4, 3), False); [s.cassa(0, (a[0] - w, y + h * q, a[1] - .05), (a[0] + w, y + h * q + .1, a[1] + .05), 'ferro') for q, w in ((.3, .8), (.44, 1.1), (.55, .6))]
        for _ in range(4):
            a = R.uniform([2, 2], [W - 3, D - 3])
            if not cima and libero(*a, 1): s.cassa(0, (a[0], y, a[1]), (a[0] + R.uniform(1, 2.2), y + R.uniform(.8, 1.4), a[1] + 1.1), 'ferro', 'b')
    def sporge(s, liv, rotti, k, D):  # dai bordi rotti di un solaio pendono pezzi di soletta e spuntano travi
        R = np.random.default_rng(int(s.seme * 970) + k); rotti = [r for r in rotti if r[2] > 1.1]
        for i, (p, n, l) in enumerate(rotti):
            q = R.random(4)
            if q[0] < (.34 if liv == 0 else .22):  # soletta appesa ai ferri
                g, lungo, e = math.radians(28 + 52 * q[1]), 1.6 + 2.8 * q[2], uni(np.cross(SU, n)); d = n * math.cos(g) - SU * math.sin(g); M = np.stack([e, np.cross(d, e), d], 1); s.T = [(M, p - n * .15 - SU * .12)]
                w = min(l * .6, 2.3); a, b = -w * (.35 + .5 * q[3]), w * (1.1 - .6 * q[3]); G = np.array([(-w, 0), (w, 0), (b, lungo), ((a + b) / 2, lungo * (.7 + .25 * q[2])), (a, lungo * (.55 + .4 * q[1]))]); K = triangoli([G])
                for y in (.13, -.13): s.metti(liv, np.stack([G[:, 0], G[:, 0] * 0 + y, G[:, 1]], 1), (0, np.sign(y), 0), K, 'cemento')
                for c, e in zip(G[1:], np.roll(G, -1, 0)[1:]): s.quad(liv, (c[0], -.13, c[1]), (e[0], -.13, e[1]), (e[0], .13, e[1]), (c[0], .13, c[1]), 'cemento')
                s.T = None
            elif q[0] < .62 and liv == 0:  # trave o fascio di ferri
                g = (q[1] - .55) * 1.5; d = uni(n + np.cross(SU, n) * (q[2] - .5) * 1.1 + SU * g); a = 1.3 + 2.6 * q[3]; r = .15 if q[1] > .5 else .07; s.tubo([p - n * .5 - SU * .16, p + d * a * .5 - SU * .16, p + d * a + SU * (q[2] - .8) * a * .5], r, 'cemento' if r > .1 else 'ferro', (4, 0), False)


def torre(nome, i):
    t = TORRI[nome]; W, D, n = t['W'], t['D'], t['n']; p = Torre(nome, i * 31 + 7); p.seme = i * 1.7 + .4; colpi = [(np.array([c[0] * W, c[1] * H, c[2] * D]), np.array(c[3:], float)) for c in t['colpi']]; cima = t.get('cima'); sop = t.get('sopra', '')
    fumo = [[*c, float(np.median(r)) * 1.05] for c, r in colpi]  # dove lo shader annerisce: centro e raggio
    if cima: fumo.append([W * (.5 + math.copysign(.25, -cima[1])), cima[0] * H, D * (.5 + math.copysign(.25, -cima[2])), max(W, D) * .42])
    if 'piega' in t:  # il blocco in alto ha schiacciato due piani e si è seduto da una parte
        k, g = t['piega']; p.blocco(W, D, 0, k, colpi, (k - .6, 2.2, 1.)); perno = np.array([W * .9, k * H, 0]); M = giro('z', -math.radians(g)); p.pende = (M, perno - M @ perno + np.array([1.2, -H * 2.1, .5])); p.blocco(W, D, k, n, [], rotto=k * H + 1.2, sopra=sop); fumo.append([W * .5, k * H, D * .5, W * .5])
    else:
        if 'pende' in t: a = math.radians(t['pende']); p.pende = (giro('z', -a), np.array([0, W * math.sin(a) * .2, 0])); fumo = [[*(p.pende[0] @ q[:3] + p.pende[1]), q[3]] for q in fumo]
        p.blocco(W, D, 0, n, colpi, cima, t.get('nudi', 99), sopra=sop)
    p.info = dict(W=W, D=D, n=n, fumo=[[round(float(x), 2) for x in q] for q in sorted(fumo, key=lambda q: -q[3])[:3]]); return p


if __name__ == '__main__':
    for n in (TORRI if arg[0] == 'tutti' else arg[0].split(',')):
        try: torre(n, list(TORRI).index(n)).fine().scrivi(FUORI)
        except Exception: import traceback; traceback.print_exc(); dico('ERRORE', n)
