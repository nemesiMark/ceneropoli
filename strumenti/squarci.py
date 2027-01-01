# Squarci nei palazzi, costruiti con Blender dagli schemi di js/squarci.js: muro sfondato a strati, solai crollati, travi e tondini piegati, calcinacci.
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P squarci.py -- <nome,nome|tutti> [cartella uscita]
# Scrive nella stessa cartella di palazzi.py, con tre livelli: da vicino, a media distanza, da lontano. Origine in basso a sinistra sulla faccia esterna del piano piu' basso.
# Parti: «stanza» sono pavimenti, pareti e soffitti che servono dove dietro non c'e' un interno vero; «extra» e' la lastra appesa (solo palazzi chiusi); «cose» sono cavi e tubi; «antaRotta» infissi appesi.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from muri import *
from mathutils.geometry import delaunay_2d_cdt
import palazzi as Z
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['tutti']; FUORI = arg[1] if len(arg) > 1 else '/tmp/cnp/palazzi/modelli'
SOL = .28; BIT = lambda n: PARTI[n]
def schemi(): t = open(os.path.dirname(os.path.abspath(__file__)) + '/../js/squarci.js', encoding='utf-8').read(); a = t.index('[', t.index('SQUARCI =')); return json.loads(t[a:t.index('];', a) + 1])

# ---------------------------------------------------------------- contorni e riempimenti
def traccia(m):  # contorni delle celle piene di m, come nodi (i, j); il pieno resta a sinistra
    n, k = m.shape; q = np.zeros((n + 2, k + 2), bool); q[1:-1, 1:-1] = m; S = {}; agg = lambda a, b: S.setdefault(a, []).append(b)
    for i, j in np.argwhere(q[1:, 1:-1] != q[:-1, 1:-1]).tolist(): agg((i, j), (i, j + 1)) if q[i, j + 1] else agg((i, j + 1), (i, j))
    for i, j in np.argwhere(q[1:-1, 1:] != q[1:-1, :-1]).tolist(): agg((i, j), (i + 1, j)) if q[i + 1, j + 1] else agg((i + 1, j), (i, j))
    out = []
    while S:
        a = next(iter(S)); L, pr, c = [a], None, a
        while True:
            x = S[c]
            if len(x) > 1 and pr: d = (c[0] - pr[0], c[1] - pr[1]); x.sort(key=lambda b: d[0] * (b[1] - c[1]) - d[1] * (b[0] - c[0]))
            b = x.pop()
            if not x: del S[c]
            pr, c = c, b
            if c == a: break
            L.append(c)
        out.append(L)
    return out
def dritti(L, tieni=lambda i, j: False):  # toglie i nodi in mezzo a un tratto dritto
    n = len(L); return [L[i] for i in range(n) if tieni(*L[i]) or (L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) != (L[(i + 1) % n][0] - L[i][0], L[(i + 1) % n][1] - L[i][1])]
def snellisci(P, tol, fissi):  # toglie i punti che spostano il contorno meno di tol
    n = len(P); f = np.nonzero(fissi)[0].tolist()
    if len(f) < 2: a = f[0] if f else 0; b = int(np.linalg.norm(P - P[a], axis=1).argmax()); f = sorted({a, b})
    if len(f) < 2: return P
    ok = set(f); pila = [(f[i], f[(i + 1) % len(f)] + (n if i == len(f) - 1 else 0)) for i in range(len(f))]
    while pila:
        a, b = pila.pop()
        if b - a < 2: continue
        q = P[np.arange(a + 1, b) % n]; A, B = P[a % n], P[b % n]; d = B - A; l = np.linalg.norm(d); e = np.abs((q[:, 0] - A[0]) * d[1] - (q[:, 1] - A[1]) * d[0]) / l if l > 1e-6 else np.linalg.norm(q - A, axis=1); k = int(e.argmax())
        if e[k] > tol: ok.add((a + 1 + k) % n); pila += [(a, a + 1 + k), (a + 1 + k, b)]
    return P[sorted(ok)]
def dentro(Q, anelli):
    c = np.zeros(len(Q), bool)
    for a in anelli:
        for p, q in zip(a, np.roll(a, -1, 0)):
            if p[1] == q[1]: continue
            s = (p[1] > Q[:, 1]) != (q[1] > Q[:, 1]); c ^= s & (Q[:, 0] < p[0] + (Q[:, 1] - p[1]) * (q[0] - p[0]) / (q[1] - p[1]))
    return c
def lontani(Q, P, blocco=4000): return np.concatenate([np.sqrt(((q[:, None] - P[None]) ** 2).sum(-1)).min(1) for q in np.array_split(Q, max(1, len(Q) // blocco))]) if len(Q) else np.zeros(0)
def riempi(anelli, passo=0, R=None):  # triangoli dentro i contorni; passo = punti in mezzo, per la fuliggine e l'ombra
    an = [np.asarray(a, float) for a in anelli if len(a) > 2]
    if not an: return np.zeros((0, 2)), np.zeros((0, 3), int)
    P = np.concatenate(an); E = []; o = 0
    for a in an: E += [(o + i, o + (i + 1) % len(a)) for i in range(len(a))]; o += len(a)
    if passo:
        a, b = P.min(0), P.max(0); n, m = (np.maximum(1, np.round((b - a) / passo))).astype(int); x, y = np.meshgrid(a[0] + (np.arange(n) + .5) * (b[0] - a[0]) / n, a[1] + (np.arange(m) + .5) * (b[1] - a[1]) / m, indexing='ij'); Q = np.stack([x.ravel(), y.ravel()], 1)
        if R is not None: Q = Q + R.uniform(-.18, .18, Q.shape) * passo
        den = np.concatenate([p + (q - p) * np.linspace(0, 1, max(2, int(np.linalg.norm(q - p) / passo * 4)))[:, None] for a in an for p, q in zip(a, np.roll(a, -1, 0))]); Q = Q[dentro(Q, an)]; Q = Q[lontani(Q, den) > passo * .42]; P = np.concatenate([P, Q])
    v, _, f, *_ = delaunay_2d_cdt([Vector(p) for p in P.tolist()], E, [], 0, 1e-5); V = np.array([(q.x, q.y) for q in v]); F = np.array([t for t in f if len(t) == 3], int).reshape(-1, 3); return V, F[dentro(V[F].mean(1), an)]
def saldi(m, su=False):  # tiene solo le celle attaccate ai lati o al fondo
    q = np.zeros_like(m); q[0], q[-1], q[:, 0] = m[0], m[-1], m[:, 0]
    if su: q[:, -1] = m[:, -1]
    while True:
        d = q.copy(); d[1:] |= q[:-1]; d[:-1] |= q[1:]; d[:, 1:] |= q[:, :-1]; d[:, :-1] |= q[:, 1:]; d &= m
        if (d == q).all(): return q
        q = d
def spigoli(an): return np.concatenate([np.stack([a, np.roll(a, -1, 0)], 1) for a in an]) if an else np.zeros((0, 2, 2))

# ---------------------------------------------------------------- il muro sfondato
class Muro:  # la facciata stesa in piano: se gira attorno a uno spigolo, i due lati stanno in fila
    def __init__(s, q, seme):
        r = q['muro'][::-1]; s.W, s.F = len(r[0]), len(r); s.A, s.tetto, s.sm, s.pg = s.F * H, q.get('tetto', False), seme, q.get('piega', 0); g, h, b = 16, 48, 32; P = np.zeros((s.W * g + 2 * b, s.F * h + 2 * b)); s.vani = []
        for f, t in enumerate(r):
            for u, c in enumerate(t):
                if c != '#': y0 = .95 if c == 'r' else 0; P[b + u * g:b + (u + 1) * g, b + f * h + (14 if c == 'r' else 0):b + (f + 1) * h] = 1; s.vani.append((u, f * H + y0, u + 1, (f + 1) * H + (9 if s.tetto and f == s.F - 1 else 0)))
        if s.tetto: P[:, -b:] = P[:, -b - 1:-b]
        k = np.exp(-.5 * (np.arange(-18, 19) / 6) ** 2); k /= k.sum(); P = np.apply_along_axis(np.convolve, 0, P, k, 'same'); s.O = np.apply_along_axis(np.convolve, 1, P, k, 'same'); s.vani = np.array(s.vani)
        i, j = np.meshgrid(np.arange(s.W * 16), np.arange(s.F * 24), indexing='ij'); sf = j % 2; x = ((i + sf) // 2 * 2 + 1 - sf) / 16; y = (j + .5) * H / 24; c = s.campo(x, y); s.m1 = saldi(c < 0); s.m2 = saldi(c + .20 * rum(s.posto(x, y), 1.7, 2, seme + 9) + .03 < 0)
        v = ~s.m1; w = np.zeros_like(v); w[1:] |= s.m1[:-1]; w[:-1] |= s.m1[1:]; w[:, 1:] |= s.m1[:, :-1]; w[:, :-1] |= s.m1[:, 1:]; a, b = np.nonzero(v & w); s.B = np.stack([(a + .5) / 16, (b + .5) * H / 24], 1)
    def posto(s, x, y): x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); p = s.pg or 1e9; return np.stack([np.minimum(x, p), y, np.minimum(0, p - x)], -1)
    def campo(s, x, y):  # maggiore di zero dentro il buco
        a, b = np.clip(x * 16 + 31.5, 0, s.O.shape[0] - 1.01), np.clip(y / H * 48 + 31.5, 0, s.O.shape[1] - 1.01); i, j = a.astype(int), b.astype(int); u, v = a - i, b - j; o = (s.O[i, j] * (1 - v) + s.O[i, j + 1] * v) * (1 - u) + (s.O[i + 1, j] * (1 - v) + s.O[i + 1, j + 1] * v) * u; q = s.posto(x, y)
        a = o - .5 + .26 * rum(q, .8, 2, s.sm) + .14 * rum(q, 2.6, 2, s.sm + 3); a = np.minimum(a, np.minimum(x, s.W - x) - .2); return a if s.tetto else np.minimum(a, s.A - .36 - y)
    def dist(s, Q): i = np.clip((Q[:, 0] * 16).astype(int), 0, s.W * 16 - 1); j = np.clip((Q[:, 1] / H * 24).astype(int), 0, s.F * 24 - 1); return lontani(Q, s.B) * np.where(s.m1[i, j], 1, -1)
    def fuma(s, Q):  # fuliggine: sale sopra il buco. La stessa formula e' in js/palazzi.js
        Q = np.asarray(Q, float).reshape(-1, 2); x, y = Q[:, :1], Q[:, 1:]; v = s.vani; dx = np.maximum(0, np.maximum(v[:, 0] - x, x - v[:, 2])); dy = np.maximum(np.maximum(0, (y - v[:, 3]) * .45), (v[:, 1] - y) * 1.3); return .9 * np.exp(-np.hypot(dx, dy).min(1) / 1.2)
    def intonaco(s, Q): return s.dist(Q) - (.09 + .36 * np.clip(.5 + .95 * rum(s.posto(Q[:, 0], Q[:, 1]), 1.1, 3, s.sm + 5), 0, 1))
    def meta(s): return [(0, s.W, None)] if not s.pg else [(0, s.pg, None), (s.pg, s.W, (giro('y', math.pi / 2), np.array([s.pg, 0, 0.])))]
    def aperto(s, x, y): return not s.m1[min(int(x * 16), s.W * 16 - 1), min(max(int(y / H * 24), 0), s.F * 24 - 1)]

def fianco(p, liv, an, z0, z1, st, fum, bordo, **k):  # spessore del taglio lungo i contorni, tranne dove il contorno e' il bordo del modello
    E = spigoli(an)
    if not len(E): return
    E = E[~bordo(E)]; d = E[:, 1] - E[:, 0]; n = uni(np.stack([d[:, 1], -d[:, 0], d[:, 0] * 0], 1)); m = len(E)
    if not m: return
    P = np.stack([np.c_[E[:, 0], np.full(m, z0)], np.c_[E[:, 1], np.full(m, z0)], np.c_[E[:, 1], np.full(m, z1)], np.c_[E[:, 0], np.full(m, z1)]], 1).reshape(-1, 3); i = np.arange(m)[:, None] * 4; p.metti(liv, P, np.repeat(n, 4, 0), np.concatenate([i + [0, 1, 2], i + [0, 2, 3]]), st, fum=np.broadcast_to(fum, 4 * m) if np.ndim(fum) == 0 else np.repeat(fum, 4), **k)
def facciata(p, mu):
    for a, b, T in mu.meta():
        p.T = T; L = b - a; W, A = L, mu.A; m1, m2 = mu.m1[a * 16:b * 16], mu.m2[a * 16:b * 16]; altro = None if not mu.pg else mu.m1[b * 16] if a == 0 else mu.m1[a * 16 - 1]; lato = L if a == 0 else 0
        def bordo(E):  # il contorno sullo spigolo si chiude solo dove l'altra facciata manca
            c = E.mean(1); su = E[:, 0] == E[:, 1]; r = (su[:, 0] & ((c[:, 0] < 1e-6) | (c[:, 0] > L - 1e-6))) | (su[:, 1] & (c[:, 1] < 1e-6)) | (su[:, 1] & (c[:, 1] > A - 1e-6) & (not mu.tetto))
            if altro is not None: s = su[:, 0] & (np.abs(c[:, 0] - lato) < 1e-6); r[s] = altro[np.clip((c[s, 1] / H * 24).astype(int), 0, len(altro) - 1)]
            return r
        nodi = lambda m, hx, hy, ogni: [np.array(dritti(q, lambda i, j: (i in (0, m.shape[0]) and j % ogni[1] == 0) or (j in (0, m.shape[1]) and i % ogni[0] == 0)), float) * [hx, hy] for q in traccia(m)]; o16, h24 = (16, 24), H / 24; fu = lambda P: mu.fuma(P + [a, 0])
        def faccia(liv, an, z, st, v, passo=0, k=1., **kw):
            P, F = riempi(an, passo, p.R)
            if len(F): p.metti(liv, np.c_[P, np.full(len(P), z)], (0, 0, v), F, st, fum=fu(P) * k, **kw)
        A1, A2 = nodi(m1, 1 / 16, h24, o16), nodi(m2, 1 / 16, h24, o16)
        def liscia(passo, tol):  # contorno dell'intonaco
            hx, hy = 1 / passo, H / (3 * passo); x, y = np.meshgrid((np.arange(L * passo) + .5) * hx, (np.arange(mu.F * 3 * passo) + .5) * hy, indexing='ij'); m = saldi((mu.intonaco(np.stack([x.ravel() + a, y.ravel()], 1)) > 0).reshape(x.shape), True); out = []
            for q in traccia(m):
                q = np.array(q); P = q * [hx, hy]; fer = (q[:, 0] == 0) | (q[:, 0] == m.shape[0]) | (q[:, 1] == 0) | (q[:, 1] == m.shape[1]); f = lambda Q: mu.intonaco(Q + [a, 0]); e = .02
                for _ in range(2): v = f(P); G = np.stack([f(P + [e, 0]) - v, f(P + [0, e]) - v], 1) / e; g2 = np.maximum((G ** 2).sum(1), .3); d = -(v / g2)[:, None] * G; l = np.linalg.norm(d, axis=1, keepdims=True); d *= np.minimum(1, .6 * hx / np.maximum(l, 1e-9)); P = np.where(fer[:, None], P, P + d)
                n = len(P); an = np.array([(q[i][0] in (0, m.shape[0]) and q[i][1] % (3 * passo) == 0) or (q[i][1] in (0, m.shape[1]) and q[i][0] % passo == 0) or (fer[i] and not (fer[i - 1] and fer[(i + 1) % n])) for i in range(n)]); out.append(snellisci(P, tol, an))
            return [q for q in out if len(q) > 2]
        # da vicino: intonaco, due strati di mattoni, faccia interna
        I = liscia(16, .013); faccia(0, I, 0, 'muro', 1, .7); fianco(p, 0, I, 0, -.02, 'muro', .8, bordo); faccia(0, A1, -.02, 'sotto', 1); fianco(p, 0, A1, -.02, -.15, 'sotto', .62, bordo); fianco(p, 0, A2, -.15, -.285, 'sotto', .5, bordo)
        D1, D2 = m2 & ~m1, m1 & ~m2; faccia(0, nodi(D1, 1 / 16, h24, o16), -.15, 'sotto', 1); faccia(0, nodi(D2, 1 / 16, h24, o16), -.15, 'sotto', -1); faccia(0, A2, -.285, 'internoCrepe', -1, 0, .8)
        # a media distanza: un solo strato, contorni semplici
        c = m1.reshape(L * 4, 4, mu.F * 24).mean(1).reshape(L * 4, mu.F * 12, 2).mean(2) >= .5; c = saldi(c, True); M = []
        for q in traccia(c):
            q = np.array(q); an = np.array([(i in (0, c.shape[0]) and j % 12 == 0) or (j in (0, c.shape[1]) and i % 4 == 0) for i, j in q]); P = q * [.25, H / 12]; fer = (q[:, 0] == 0) | (q[:, 0] == c.shape[0]) | (q[:, 1] == 0) | (q[:, 1] == c.shape[1]); s = .5 * P + .25 * (np.roll(P, 1, 0) + np.roll(P, -1, 0)); P = np.where(fer[:, None], P, s); an |= fer & ~(np.roll(fer, 1) & np.roll(fer, -1)); M.append((P, an))
        M1 = [snellisci(P, .05, f) for P, f in M]; M1 = [q for q in M1 if len(q) > 2]; faccia(1, liscia(8, .05), 0, 'muro', 1, 1.1); faccia(1, M1, -.02, 'sotto', 1); fianco(p, 1, M1, -.02, -.285, 'sotto', .6, bordo); faccia(1, M1, -.285, 'internoCrepe', -1)
        M2 = [snellisci(P, .17, f) for P, f in M]; M2 = [q for q in M2 if len(q) > 2 and np.ptp(q, 0).min() > .4]; faccia(2, M2, 0, 'muro', 1, 1.65); fianco(p, 2, M2, 0, -.285, 'sotto', .6, bordo)
        # mattoni smossi sul bordo basso del buco
        E = spigoli(A1); E = E[(E[:, 1, 1] == E[:, 0, 1]) & (E[:, 1, 0] < E[:, 0, 0]) & (E[:, 0, 1] < A - .1)]; R = p.R
        for i in R.permutation(len(E))[:3 * L]:
            c = E[i].mean(0); s = R.uniform(-.05, .05); p.T = [(giro('y', R.uniform(-1.4, 1.4)) @ giro('z', R.uniform(-.25, .25)), np.array([c[0] + s, c[1] + .035, -.15 + R.uniform(-.09, .11)]))] + ([T] if T else []); p.cassa(0, (-.12, -.03, -.055), (.12, .03, .055), 'mattoniRossi', fum=.35)
    p.T = None

# ---------------------------------------------------------------- solai, travi, tondini
def nodiPiano(q, D):  # nodi del reticolo di un solaio: x e profondita' t, con la fascia di 15 cm sotto la facciata
    W = q.get('piega', len(q['muro'][0])); t = np.r_[.024, .05, .1, .15 + np.arange(D * 8 + 1) / 8]
    if not q.get('piega'): return W, np.arange(W * 8 + 1) / 8., t
    x = np.r_[.024, .05, .1, .15 + np.arange(W * 8 + 1) / 8]; return W, np.unique(W - np.minimum(x, W)), t
def tolte(q, k):  # celle crollate del solaio k (1 = sopra il piano piu' basso): [profondita'][x]
    n = len(q['muro']) - 1 + (1 if q.get('tetto') else 0); D = len(q['solai'][0]) if q['solai'] else 3; W = q.get('piega', len(q['muro'][0]))
    return np.array([[c == 'x' for c in r] for r in q['solai'][n - k]]) if 1 <= k <= n else np.zeros((D, W), bool)
def solaio(p, mu, q, k, C, stanze):
    D = C.shape[0]; ang = bool(q.get('piega')); W, X, T = nodiPiano(q, D); R = p.R; y = k * H; cx, ct = (X[1:] + X[:-1]) / 2, (T[1:] + T[:-1]) / 2; x, t = np.meshgrid(cx, ct, indexing='ij'); u = np.clip(np.floor(x + (.15 if ang else 0)).astype(int), 0, W - 1); d = np.clip(np.floor(t - .15).astype(int), 0, D - 1); tol = C[d, u]
    fr = t < .15; la = ang & (x > W - .15); sm = mu.sm + k * 5; rr = lambda f, s: rum(np.stack([x, t * 0 + k * 3.1, t], -1), f, 2, sm + s); banda = fr | la
    if banda.any() and k < mu.F:  # la testa del solaio si vede dove manca il muro
        ap = np.array([[mu.aperto(a, y + .03) or (k > 0 and mu.aperto(a, y - .12)) for b in ct] for a in cx]); al = np.array([[mu.aperto(W + b, y + .03) or (k > 0 and mu.aperto(W + b, y - .12)) for b in ct] for a in cx]) if ang else ap
    else: ap = al = np.ones_like(tol)
    mang = (.02 + .13 * np.clip(.5 + 1.2 * rr(2.2, 1), 0, 1)) * (k > 0); pieno = ~tol & (~fr | ~ap | (t > mang)) & (~la | ~al | (W - x > mang)); inn = ~tol & ~banda
    Q = np.stack([x[tol], t[tol]], 1); fin = pieno.copy()
    if len(Q) and inn.any(): dd = lontani(Q, np.stack([x[~tol], t[~tol]], 1)) - .0625; fin[tol] = dd < .03 + .42 * np.clip(.42 + 1.05 * rr(1.5, 2)[tol], 0, 1) ** 1.3
    nx, nt = fin.shape; Li = traccia(fin); pos, sot = {}, {}; bx = lambda i, j: i in (0, nx) or j in (0, nt); G = {}
    for L in Li:
        n = len(L)
        for a in range(n):
            i, j = L[a]; P0, P1, P2 = (np.array([X[L[b % n][0]], T[L[b % n][1]]]) for b in (a - 1, a, a + 1)); e = P2 - P0; nn = np.array([e[1], -e[0]]); l = np.linalg.norm(nn); nn = nn / l if l > 1e-6 else nn * 0; f = bx(i, j)
            pos[i, j] = P1 if f else .45 * P1 + .275 * (P0 + P2) + R.uniform(-.018, .018, 2); sot[i, j] = pos[i, j] - nn * (0 if f else R.uniform(.0, .11)); G[i, j] = nn
    P_ = lambda i, j, m: m.get((i, j), np.array([X[i], T[j]])); terra = lambda P, h: np.stack([P[:, 0], np.full(len(P), h), -P[:, 1]], 1); str_ = fin & ~inn; fu = .3 if k < mu.F else .15
    Ls = traccia(str_)
    def tieni(L): return [L[a] for a in range(len(L)) if L[a] in pos or (L[a] in ((0, 0), (nx, 0))) or (L[a][0] - L[a - 1][0], L[a][1] - L[a - 1][1]) != (L[(a + 1) % len(L)][0] - L[a][0], L[(a + 1) % len(L)][1] - L[a][1])]
    an = [tieni(L) for L in Ls]
    for m, h, v, st in ((pos, y, 1, 'pavCemento'), (sot, y - SOL, -1, 'cemento')):
        P, F = riempi([np.array([P_(*c, m) for c in L]) for L in an]); len(F) and p.metti(0, terra(P, h), (0, v, 0), F, st, fum=fu + (.25 if v < 0 else 0))
    sp = []
    for L in Li:
        n = len(L)
        for a in range(n):
            A, B = L[a], L[(a + 1) % n]
            if (A[0] == B[0] and A[0] in (0, nx)) or (A[1] == B[1] and (A[1] == nt or (A[1] == 0 and k == 0))): continue
            a0, b0, a1, b1 = pos[A], pos[B], sot[A], sot[B]; am, bm = a0 + (a1 - a0) * .2, b0 + (b1 - b0) * .2; e = b0 - a0; l = np.linalg.norm(e)
            if l < 1e-6: continue
            nn = np.array([e[1], -e[0]]) / l; N = np.array([nn[0], .0, -nn[1]]); mez = (a0 + b0) / 2; matt = abs(nn[1]) > .55 and mez[0] % .52 < .40; g = lambda c, h: (c[0], h, -c[1]); p.quad(0, g(a0, y), g(b0, y), g(bm, y - .055), g(am, y - .055), 'cemento', N, fum=fu); p.quad(0, g(am, y - .055), g(bm, y - .055), g(b1, y - SOL), g(a1, y - SOL), 'mattoniRossi' if matt else 'cemento', uni(N + [0, -.25, 0]), fum=fu); sp.append((mez, nn, l, (a1 + b1) / 2))
    # solaio a media distanza e da lontano
    for li, tl in ((1, .09), (2, .3)):
        q2 = [snellisci(np.array([P_(*c, pos) for c in dritti(L, lambda i, j: (i, j) in pos)]), tl, np.array([bx(*c) and not (bx(*L2[a - 1]) and bx(*L2[(a + 1) % len(L2)]) and (L2[a - 1][0] == c[0] == L2[(a + 1) % len(L2)][0] or L2[a - 1][1] == c[1] == L2[(a + 1) % len(L2)][1])) for a, c in enumerate(L2)])) for L in Li for L2 in [dritti(L, lambda i, j: (i, j) in pos)]]; q2 = [a for a in q2 if len(a) > 2]; P, F = riempi(q2); su = k < mu.F
        if not len(F): continue
        if su: p.metti(li, terra(P, y), (0, 1, 0), F, 'pavCemento', fum=.3, parte=0 if k == 0 or li == 2 else 0)
        if k: p.metti(li, terra(P, y - SOL), (0, -1, 0), F, 'internoGrezzo', fum=.45); E = spigoli(q2); E = E[~((E[:, 0, 0] == E[:, 1, 0]) & ((E[:, 0, 0] < .01) | (E[:, 0, 0] > W - .01)) & (not ang)) & ~((E[:, 0, 1] == E[:, 1, 1]) & (E[:, 0, 1] > T[-1] - .01))]; e = E[:, 1] - E[:, 0]; N = uni(np.stack([e[:, 1], e[:, 0] * 0, e[:, 0]], 1)); [p.quad(li, (*A[0:1], y, -A[1]), (*B[0:1], y, -B[1]), (B[0], y - SOL, -B[1]), (A[0], y - SOL, -A[1]), 'cemento', n, fum=.35) for (A, B), n in zip(E, N)]
    # pavimenti e soffitti delle stanze che restano
    if k < mu.F:
        for x0, x1, tipo in stanze: m = inn & (x > x0) & (x < x1); P, F = riempi([np.array([(X[i], T[j]) for i, j in dritti(L)]) for L in traccia(m)], .9); len(F) and p.metti(0, terra(P, y), (0, 1, 0), F, {'bagno': 'pavPiastrelle', 'cucina': 'pavScacchi'}.get(tipo, 'pavLegno'), parte='stanza', fum=.15)
    if k == 0: return fin, X, T, sp
    P, F = riempi([np.array([(X[i], T[j]) for i, j in dritti(L)]) for L in traccia(inn)], .9); len(F) and p.metti(0, terra(P, y - SOL), (0, -1, 0), F, 'internoGrezzo', parte='stanza', fum=.42)
    # tondini: escono dal taglio e si piegano verso il vuoto
    da = 0.; w = 0
    for mez, nn, l, bas in sp:
        da += l
        if da < .19: continue
        da = R.uniform(-.09, .03); w += 1; lungo = (.95 if R.random() < .3 else .42) if mez[1] > .2 else .16; c = mez + (bas - mez) * .7; Z.ferri(p, [(c[0], y - .215, -c[1])], (nn[0], 0, -nn[1]), lungo, .0085, 0, R.choice([.25, .8, 1.5]), (4, 0))
        if w % 3 == 0: Z.ferri(p, [(mez[0], y - .06, -mez[1])], (nn[0], 0, -nn[1]), lungo * .7, .007, 0, .5, (4, 0)); a = np.array([c[0], y - .2, -c[1]]); v = np.array([nn[0], 0, -nn[1]]); p.tubo([a, a + v * lungo * .55 + [0, -.05, 0], a + v * lungo * .85 + [0, -.4 * lungo, 0]], .013, 'ferro', (0, 3), False)
    return fin, X, T, sp
def cordolo(p, mu, q):  # travi di cemento sul filo della facciata: monconi con i ferri scoperti, o una trave piegata che regge ancora
    R = p.R
    def sega(xs, ys, T, st='cemento'):  # tratto di trave lungo i punti xs, con le quote ys
        p.T = T; z0, z1 = -.30, -.03; n = len(xs); P = np.array([[(x, y, z1), (x, y - .30, z1), (x, y - .30, z0), (x, y, z0)] for x, y in zip(xs, ys)]); P[1:-1] += R.uniform(-.012, .012, P[1:-1].shape); N = [(0, 0, 1), (0, -1, 0), (0, 0, -1), (0, 1, 0)]
        for i in range(n - 1):
            for e in range(4): f = (e + 1) % 4; p.quad((0, 1, 2) if i in (0, n - 2) or n < 4 else (0, 1), P[i, e], P[i + 1, e], P[i + 1, f], P[i, f], st, N[e], fum=.4)
        for i, s in ((0, -1), (n - 1, 1)): p.quad((0, 1), *P[i], st, (s, 0, 0), fum=.3)
        p.T = None
    for a, b, T in mu.meta():
        for k in range(1, mu.F + (1 if mu.tetto else 0)):
            j = min(int(k * 24 - 1), mu.F * 24 - 1); ap = ~mu.m1[a * 16:b * 16, j] | ~mu.m1[a * 16:b * 16, min(j + 2, mu.F * 24 - 1)]; ap = np.r_[False, ap, False]; dd = np.diff(ap.astype(int)); y = k * H - .01
            for i0, i1 in zip(np.nonzero(dd == 1)[0], np.nonzero(dd == -1)[0]):
                x0, x1 = i0 / 16, i1 / 16; L = x1 - x0; sx, dx = x0 > .1 or not (mu.pg and a), x1 < b - a - .1 or not (mu.pg and a == 0)
                if L < .9: continue
                if L < 4.2 and k < mu.F and sx and dx and R.random() < .55:  # trave intera, spezzata nel mezzo: restano i tondini
                    m = (x0 + x1) / 2 + R.uniform(-.2, .2) * L; g = R.uniform(.12, .34); c = R.uniform(.22, .45); X0, X1 = np.linspace(x0 - .25, m - c, 5), np.linspace(m + c, x1 + .25, 5); sega(X0, y - g * ((X0 - X0[0]) / (m - X0[0])) ** 1.5, T); sega(X1, y - g * ((X1[-1] - X1) / (X1[-1] - m)) ** 1.5, T); p.T = T
                    for h, z in ((-.04, -.07), (-.04, -.26), (-.26, -.07), (-.26, -.26)): ya = y - g * .8 + h; p.tubo([(m - c - .05, ya, z), (m - c * .4, ya - .05 + R.uniform(-.05, .03), z + R.uniform(-.04, .06)), (m + c * .4, ya - .05 + R.uniform(-.05, .03), z + R.uniform(-.04, .06)), (m + c + .05, ya, z)], .010, 'ferro', (5, 3), False)
                    for i in range(3): x = m + (i - 1) * c * .55; e = R.uniform(-.05, .05); p.tubo([(x, y - g - .02, -.05), (x + e, y - g - .30, -.06), (x + e, y - g - .31, -.27), (x, y - g - .03, -.28), (x, y - g - .02, -.05)], .005, 'ferro', (4, 0), False)
                    p.T = None; continue
                for ok, v, xa in ((sx, 1, x0), (dx, -1, x1)):
                    if not ok: continue
                    l = min(L * .4, R.uniform(.25, 1.15)); X0 = np.linspace(xa - .25 * v, xa + l * v, 4); g = R.uniform(0, .10); sega(X0[::v], (y - g * np.linspace(0, 1, 4) ** 2)[::v], T); p.T = T
                    for h, z in ((-.04, -.07), (-.04, -.26), (-.26, -.07), (-.26, -.26)): Z.ferri(p, [(X0[-1] - .02 * v, y - g + h, z)], (v, 0, 0), .8, .010, 0, 1.1, (5, 3))
                    for i in range(2): x = X0[-1] + v * (.07 + .13 * i); p.tubo([(x, y - g - .02, -.05), (x, y - g - .29, -.05), (x, y - g - .29, -.28), (x, y - g - .02, -.28), (x, y - g - .02, -.05)], .005, 'ferro', (4, 0), False)
                    p.T = None
def putrella(p, x, y, t, d, lungo, piega, parte=0):  # trave d'acciaio a doppia T che esce dal solaio e si piega verso il basso
    n = 7; s = np.linspace(0, 1, n); a = piega * s ** 1.6; d = uni(np.array([d[0], 0, d[1]], float)); la = np.array([-d[2], 0, d[0]]); Q = [np.array([x, y, -t], float)]
    for i in range(1, n): m = (a[i] + a[i - 1]) / 2; Q.append(Q[-1] + (d * math.cos(m) + np.array([0, -math.sin(m), 0])) * lungo / (n - 1))
    Q = np.array(Q); U = np.array([d * math.sin(b) + np.array([0, math.cos(b), 0]) for b in a]); tw = p.R.uniform(-.5, .5)
    LA = np.array([uni(la * math.cos(tw * e) + v * math.sin(tw * e)) for e, v in zip(s, U)]); U = np.array([uni(np.cross(l, uni(g))) for l, g in zip(LA, np.gradient(Q, axis=0))]); U *= np.sign((U[:, 1:2] + 1e-9))
    for h in (.08, -.08):
        for v in (1, -1): p.foglio((0, 1), np.stack([Q + U * (h + .004 * v) - LA * .05 * v, Q + U * (h + .004 * v) + LA * .05 * v]), 'ruggine', parte=parte, fum=.2)
    for v in (1, -1): p.foglio((0, 1, 2), np.stack([Q - U * .08 + LA * .003 * v, Q + U * .08 + LA * .003 * v][::v]), 'ruggine', parte=parte, fum=.2)

# ---------------------------------------------------------------- dietro il muro
def pareteInterna(p, m, X, Y, T, st, sp, fum, liv=0, parte='stanza', tieni=None):  # tramezzo con il bordo rotto: m = celle presenti; T porta (profondita', altezza, spessore) nel mondo
    an = [np.array(dritti(L), float) for L in traccia(m)]; an = [np.stack([X[a[:, 0].astype(int)], Y[a[:, 1].astype(int)]], 1) for a in an]; p.T = T; P, F = riempi(an, .9); bx = lambda E: (E[:, 0, 0] == E[:, 1, 0]) & (E[:, 0, 0] == X[-1]) | (E[:, 0, 1] == E[:, 1, 1]) & ((E[:, 0, 1] == Y[0]) | (E[:, 0, 1] == Y[-1]))
    if len(F):
        for z, v, s in ((sp / 2, 1, st[0]), (-sp / 2, -1, st[1])): p.metti(liv, np.c_[P, np.full(len(P), z)], (0, 0, v), F, s, fum=fum, parte=parte)
        fianco(p, liv, an, sp / 2, -sp / 2, 'mattoniRossi', .25, bx, parte=parte)
    p.T = None
MURI = {'camera': 'parati', 'salotto': 'parati2', 'bagno': 'piastrelle', 'cucina': 'piastrelle'}
def stanze(q, R):  # come si divide ogni piano: [(x0, x1, tipo), ...]
    W = q.get('piega', len(q['muro'][0])); out = []
    for f in range(len(q['muro'])):
        n = 1 if W < 6 else 2 if W < 10 else 3; t = [0] + sorted(int(round(W * (i + 1) / n + R.integers(-1, 2))) for i in range(n - 1)) + [W]; tipi = list(R.permutation(['camera', 'salotto', 'bagno' if f % 2 else 'cucina'])); out.append([(a, b, str(tipi[i % 3])) for i, (a, b) in enumerate(zip(t, t[1:]))])
    return out
def interno(p, mu, q, st):
    R = p.R; D = len(q['solai'][0]) if q['solai'] else 3; W = q.get('piega', len(q['muro'][0])); ang = bool(q.get('piega')); prof = D + .15; Y = np.arange(23) * (H - SOL) / 22; TT = np.r_[.30, .4, .525, .65 + np.arange((D - 1) * 8 + 5) / 8.]; TT = np.r_[TT[TT < prof - .01], prof]; cy, ct = (Y[1:] + Y[:-1]) / 2, (TT[1:] + TT[:-1]) / 2
    for f in range(mu.F):
        y = f * H; giu, su = tolte(q, f), tolte(q, f + 1); sopra = f + 1 < mu.F or mu.tetto
        # parete di fondo, stanza per stanza, con la porta
        for x0, x1, tipo in st[f]:
            m = (x0 + x1) / 2 + R.uniform(-.25, .25) * (x1 - x0 - 1.2); a, b, c = m - .43, m + .43, 2.08; p.info.setdefault('porte', [[] for _ in range(mu.F)])[f].append(round(float(m), 2)); e = [(x0, 0), (a, 0), (a, c), (b, c), (b, 0), (x1, 0), (x1, H - SOL), (x0, H - SOL)]; P, F = riempi([np.array(e)], .8, R); p.metti(0, np.c_[P[:, 0], P[:, 1] + y, np.full(len(P), -prof)], (0, 0, 1), F, MURI[tipo], parte='stanza', fum=np.clip(.05 + .4 * (P[:, 1] / H) ** 2 + .15 * rum(np.c_[P, P[:, :1] * 0 + f], .7), 0, .9)); p.quad((1, 2), (x0, y, -prof), (x1, y, -prof), (x1, y + H - SOL, -prof), (x0, y + H - SOL, -prof), MURI[tipo], (0, 0, 1), parte='stanza', fum=.25)
            p.quad((0, 1), (a, y, -prof - .12), (b, y, -prof - .12), (b, y + c, -prof - .12), (a, y + c, -prof - .12), 'buio', (0, 0, 1), parte='stanza'); p.T = (np.eye(3), np.array([0, y, -prof])); p.gola(0, (a, 0, b, c), [(0, -.12), (0, .02), (.07, .02), (.07, 0)], 'infisso', 'das', parte='stanza'); p.T = None
        # pareti laterali e tramezzi
        for i, x in enumerate([s[0] for s in st[f]] + [W]):
            if x == W and ang: continue
            ui = [u for u in (x - 1, x) if 0 <= u < W]; lato = x in (0, W); tol = lambda C, t: any(C[min(max(int(t - .15), 0), D - 1)][u] for u in ui); base = np.array([not tol(giu, t) or lato for t in ct]); cop = np.array([not (sopra and tol(su, t)) or lato for t in ct]); r = rum(np.stack([ct[:, None] + 0 * cy, 0 * ct[:, None] + cy, 0 * ct[:, None] + 0 * cy + x + f], -1), 1.6, 2, mu.sm); ap = mu.aperto(min(max(x, .05), mu.W - .05), y + 1.4)
            m = base[:, None] & (cop[:, None] | (cy[None] < 1.5 + 1.6 * r + ct[:, None] * .25)) & (lato | (not ap) | (ct[:, None] > .45 + .25 * cy[None] + 1.1 * r)); m = saldi(np.pad(m, ((1, 1), (0, 0)))[1:-1][::-1])[::-1]; s0 = MURI[st[f][max(0, i - 1)][2]]; s1 = MURI[st[f][min(i, len(st[f]) - 1)][2]]; T = (np.array([[0, 0, 1.], [0, 1, 0], [-1, 0, 0]]), np.array([x, y, 0.])) if not lato else (np.array([[0, 0, 1.], [0, 1, 0], [-1, 0, 0]]), np.array([x + (.05 if x == 0 else -.05), y, 0.]))
            if m.any():
                pareteInterna(p, m, TT, Y, T, (s1, s0), .10, .22); t0 = float(TT[np.argmax(m.any(1))]); xx = x if not lato else (.10 if x == 0 else W - .10)
                for v, s in ((1, s1), (-1, s0)):
                    if (x == 0 and v < 0) or (x == W and v > 0): continue
                    p.quad((1, 2), (xx + .04 * v, y, -t0), (xx + .04 * v, y, -prof), (xx + .04 * v, y + H - SOL, -prof), (xx + .04 * v, y + H - SOL, -t0 - (0 if lato else .5)), s, (v, 0, 0), parte='stanza', fum=.25)
        # pilastri
        for x in ([W * .36, W * .7] if W >= 7 else []):
            u = int(x)
            if ang and x > W - 1: continue
            g0, s0 = giu[0][u], su[0][u] if sopra else False; a, b = (x - .16, x + .16)
            if not g0:
                h = H - SOL if not s0 else R.uniform(.7, 1.9); p.cassa((0, 1), (a, y, -.36), (b, y + h, -.04), 'cemento', 'b' if s0 else 'tb', .015, parte='stanza', fum=.3)
                if s0: Z.ferri(p, [(a + .04, y + h - .03, -.08), (b - .04, y + h - .03, -.08), (a + .04, y + h - .03, -.32), (b - .04, y + h - .03, -.32)], (0, 1, 0), .95, .010, 'stanza', 0, (5, 3))
            elif not s0: h = R.uniform(.35, .9); p.cassa((0, 1), (a, y + H - SOL - h, -.36), (b, y + H - SOL, -.04), 'cemento', 't', .015, parte='stanza', fum=.35); Z.ferri(p, [(a + .04, y + H - SOL - h + .03, -.08), (b - .04, y + H - SOL - h + .03, -.08), (b - .04, y + H - SOL - h + .03, -.32)], (0, -1, 0), .6, .010, 'stanza', 0, (5, 3))
        # soffitto dell'ultimo piano, se il solaio sopra non fa parte dello schema
        if not sopra: P, F = riempi([np.array([(0, .02), (W, .02), (W, prof), (0, prof)], float)], 1.1); V = np.stack([P[:, 0], np.full(len(P), y + H - SOL), -P[:, 1]], 1); p.metti(0, V, (0, -1, 0), F, 'internoGrezzo', parte='stanza', fum=.5); p.quad((1, 2), (0, y + H - SOL, 0), (W, y + H - SOL, 0), (W, y + H - SOL, -prof), (0, y + H - SOL, -prof), 'internoGrezzo', (0, -1, 0), parte='stanza', fum=.5)
def calcinacci(p, mu, q, f, C, Csu, terra=False):  # mucchi sul pavimento del piano f; bassi dove si cammina, alti nei palazzi chiusi
    D = C.shape[0]; W = C.shape[1]; R = p.R; y = f * H; prof = D + .15; giu = np.argwhere(Csu); buchi = np.argwhere(C); ang = bool(mu.pg); col = np.array([u for u, c in enumerate(q['muro'][-1]) if c != '#']); n = 5 + W // 2; cen = []
    for _ in range(n):
        if len(giu) and R.random() < .7: d, u = giu[R.integers(len(giu))]; c = (u + R.uniform(0, 1), d + .15 + R.uniform(0, 1.2))
        else: c = (R.uniform(.8, W - .8), R.uniform(.5, prof - .6))
        cen.append((*c, R.uniform(.55, 1.2), R.uniform(.45, 1.)))
    if terra: cen = [(x, R.uniform(.3, 1.6), R.uniform(1.1, 1.7), R.uniform(.8, 1.2)) for x in np.linspace(1.6, W - 1.6, 7)]
    def alt(x, t, k, l):
        h = sum(a * np.exp(-((x - cx) ** 2 + (t - ct) ** 2) / r ** 2) for cx, ct, r, a in cen); h = np.minimum(h * k, l * (1 - .25 * np.exp(-h))) + .07 * rum(np.stack([x, t, x * 0 + f], -1), 1.9, 3, mu.sm) - .05; u = np.clip(x.astype(int), 0, W - 1); d = np.clip((t - .15).astype(int), 0, D - 1); b = t - .1 if not terra else t * 0 + 1
        for e, g in buchi: b = np.minimum(b, np.hypot(np.maximum(0, np.maximum(g - x, x - g - 1)), np.maximum(0, np.maximum(e + .15 - t, t - e - 1.15))))
        if ang: b = np.minimum(b, W - .1 - x)
        if terra: return h * ss(-1.25, .8, t) * ss(.9, .1, np.maximum(0, np.maximum(col.min() - x, x - col.max() - 1))) - .03
        return np.where(C[d, u], -1, h * ss(0, .55, b) - .02)
    if terra: nx = np.arange(W + 1); p.info['mucchio'] = [[round(max(0., float(v)), 2) for v in alt(nx.astype(float), nx * 0. + t, .95, 1.1)] for t in (-.85, .15, 1.15, 2.15, 3.15, 4.1)]  # quote a ogni metro, da un metro fuori dalla facciata: le usa js/danni.js
    for parte, k, l, passo, liv in (((0, .95, 1.1, .3, (0, 1, 2)),) if terra else ((0, .30, .24, .3, (0,)), ('stanza', .75, .8, .3, (0, 1)))):
        nx, nt = int(W / passo), int((prof - .1) / passo); x, t = np.meshgrid(np.linspace(.05, W - .05, nx + 1), np.linspace(.12 if not terra else -1.25, prof - .02, nt + 1 + (4 if terra else 0)), indexing='ij'); h = alt(x, t, k, l); G = np.stack([x, y + np.maximum(h, -.03), -t], -1); N = normali(G).reshape(-1, 3); N *= np.sign(N[:, 1:2] + 1e-9); F = griglia(*x.shape); hh = h.ravel()[F]; F = F[(hh.max(1) > .015) & (hh.min(1) > -.6)]; p.metti(liv, G.reshape(-1, 3), N, F, 'macerie', parte=parte, fum=.15)
        for i in range(int((3.2 if parte == 0 else 2.2) * W)):
            for _ in range(8):
                a, b = R.uniform(.3, W - .3), R.uniform(.25 if not terra else -.9, prof - .3); z = float(alt(np.array(a), np.array(b), k, l))
                if z > .0: break
            else: continue
            s = R.random(); P = np.array([a, y + z, -b])
            if s < .5: p.T = [(giro('y', R.uniform(0, 6.3)) @ giro('x', R.uniform(-.6, .6)) @ giro('z', R.uniform(-.5, .5)), P + [0, .02, 0])]; l2 = .12 * R.choice([.5, .8, 1, 1]); p.cassa(0, (-l2, -.03, -.055), (l2, .03, .055), 'mattoniRossi', parte=parte, fum=.1); p.T = None
            elif s < .9 or parte == 0: Z.sasso(p, P + [0, .03, 0], R.uniform(.06, .17), 'cemento', parte)
            else: m = R.uniform(.22, .55, 2); p.T = [(giro('y', R.uniform(0, 6.3)) @ giro('x', R.uniform(.15, .8)), P + [0, .06, 0])]; p.cassa(0, (-m[0], -.09, -m[1]), (m[0], .09, m[1]), 'cemento', sm=.02, parte=parte, fum=.1); Z.ferri(p, [(m[0], 0, m[1] * e) for e in (-.6, 0, .6)], (1, 0, 0), .35, .008, parte, .6, (4, 0)); p.T = None
def lastra(p, q, k, C, mu):  # pezzo di solaio che pende dalla cerniera dei suoi ferri
    D, W = C.shape; R = p.R; best = None
    for u0 in range(W):
        for u1 in range(u0 + 2, min(W, u0 + 4) + 1):
            f = [int(np.nonzero(C[:, u])[0].max()) + 1 if C[:, u].any() else 0 for u in range(u0, u1)]; d = min(f)
            if d >= 1 and max(f) - d <= 1 and (best is None or (d * (u1 - u0)) > best[0]): best = (d * (u1 - u0), u0, u1, max(f))
    if not best: return
    _, u0, u1, d = best; x0, x1 = u0 + .18, u1 - .18; L = min(d - .1, 2.3) + .35; a = R.uniform(.75, 1.1); n = 9; X = np.linspace(x0, x1, n); fr = L - .45 * np.clip(.5 + rum(np.c_[X * 1.4, X * 0 + k, X * 0], 1., 2, mu.sm), 0, 1); an = np.array([(x0, .05), *[(x, .05 + R.uniform(-.05, .08)) for x in X[1:-1]], (x1, .05), (x1 - .06, L * .5), *[(x, y) for x, y in zip(X[::-1], fr[::-1])], (x0 + .08, L * .55)])
    p.info['lastra'] = [round(float(v), 2) for v in (x0, x1, d + .03 - L * math.cos(a), d + .15, k * H - .3 - L * math.sin(a), k * H - .1)]  # ingombro: da x a x, da profondita' a profondita', da quota a quota
    p.T = (giro('x', a), np.array([0, k * H - .12, -(d + .15) + .12])); P, F = riempi([an], .6, R); kw = dict(parte='extra'); V = lambda P, y: np.stack([P[:, 0], np.full(len(P), y), P[:, 1]], 1); p.metti((0, 1), V(P, 0), (0, 1, 0), F, 'pavPiastrelle', fum=.2, **kw); p.metti((0, 1), V(P, -.22), (0, -1, 0), F, 'internoGrezzo', fum=.4, **kw)
    for A, B in zip(an, np.roll(an, -1, 0)): e = B - A; m = uni(np.array([e[1], 0, -e[0]])); m = m if (m[0] * ((A + B) / 2 - an.mean(0))[0] + m[2] * ((A + B) / 2 - an.mean(0))[1]) > 0 else -m; p.quad((0, 1), (A[0], 0, A[1]), (B[0], 0, B[1]), (B[0], -.22, B[1]), (A[0], -.22, A[1]), 'cemento', m, fum=.3, **kw)
    Z.ferri(p, [(x, -.16, y - .03) for x, y in zip(X[1::2], fr[1::2])], (0, 0, 1), .7, .009, 'extra', .5, (4, 0)); p.T = None
    for x in X[::2]: b = np.array([x, k * H - .2, -(d + .15) - .02]); c = b + [R.uniform(-.05, .05), -.14, .16]; p.tubo([b, (b + c) / 2 + [0, .05, .03], c, c + [0, -.12 * math.sin(a), .1]], .009, 'ferro', (4, 0), False, parte='extra')
def appesi(p, mu, q):  # cavi e tubi penzolanti, un infisso strappato, un avvolgibile
    R = p.R; D = len(q['solai'][0]) if q['solai'] else 3; W = q.get('piega', len(q['muro'][0]))
    for f in range(1, mu.F + 1):
        for i in range(2 + W // 4):
            x = R.uniform(1.2, W - 1.2); t = R.uniform(.25, D - .5)
            if not mu.aperto(x, (f - .5) * H): continue
            l = R.uniform(.35, 1.5); s = np.linspace(0, 1, 6); o = R.uniform(-.25, .25, 2); p.tubo(np.stack([x + o[0] * s ** 2 * l, f * H - SOL + .02 - s * l, -t + o[1] * np.sin(s * 3) * l], 1), .007, 'ferro', (4, 0), False, parte='cose')
    x = W - .45; [p.tubo([(x, f * H, -(D - .1)), (x, f * H + H - SOL, -(D - .1))], .055, 'ferro', (8, 4), False, parte='stanza') for f in range(mu.F)]
    E = spigoli([np.array(dritti(L), float) * [1 / 16, H / 24] for L in traccia(mu.m1[:W * 16])]); v = E[(E[:, 0, 0] == E[:, 1, 0]) & (E[:, 0, 0] > .5) & (E[:, 0, 0] < W - .5) & (np.abs(E[:, 0, 1] - E[:, 1, 1]) > .1)]
    for i in range(min(2, len(v))):
        c = v[R.integers(len(v))]; m = c.mean(0); s = 1 if c[1, 1] < c[0, 1] else -1; w, h = R.uniform(.55, .75), R.uniform(1.0, 1.4); p.T = [(np.eye(3), np.array([0, -h, 0])), (giro('y', R.uniform(-.7, .7)) @ giro('z', R.uniform(.15, .5) * s), np.array([m[0] + .05 * s, m[1] + .25, -.05]))]; r = (0, 0, w, h); p.gola(0, r, [(-.05, -.03), (-.05, 0), (0, 0), (0, -.03)], 'infisso', parte='antaRotta'); p.gola(1, r, [(-.05, 0), (0, 0)], 'infisso', parte='antaRotta'); vetroRotto(p, (.05, .05, w - .05, h - .05), -.015, .5, parte='antaRotta'); p.T = None

# ---------------------------------------------------------------- pezzi singoli
def tagliomuro():  # fine rotta di un tramezzo alto un piano: il muro sta verso -x, spesso 20 cm
    p = Pezzo('tagliomuro', 340); m = 12; X = np.arange(m + 1) / 16; Y = np.arange(25) * H / 24; j = np.arange(24); sf = j % 2; i = np.arange(m)[:, None]; x = ((i + sf) // 2 * 2 + 1 - sf) / 16; r = np.clip(.26 + .34 * rum(np.stack([x * 0, (j + .5) * .1375 + x * 0, x * 0 + 4], -1), 1.3, 3), .04, .7); c = x < r; c[0] = True
    pareteInterna(p, c, X, Y, None, ('internoCrepe', 'internoCrepe'), .2, .2, (0, 1), 0); p.info['largo'] = .75; return p

def squarcio(q, i):
    p = Pezzo(q['nome'], 400 + i, 3); mu = Muro(q, 11 + i * 3); F, W = mu.F, q.get('piega', mu.W); terra = 'terra' in q['uso']; st = stanze(q, p.R); facciata(p, mu); D = len(q['solai'][0]) if q['solai'] else 3
    for k in range(0, F + (1 if mu.tetto else 0)): solaio(p, mu, q, k, tolte(q, k), st[min(k, F - 1)])
    cordolo(p, mu, q); interno(p, mu, q, st)
    for f in range(F): calcinacci(p, mu, q, f, tolte(q, f), tolte(q, f + 1), terra and f == 0)
    ks = [k for k in range(1, F + (1 if mu.tetto else 0)) if tolte(q, k).sum() >= 3]
    for k in ks[:2]: lastra(p, q, k, tolte(q, k), mu)
    for k in ks:
        C = tolte(q, k); u = [u for u in range(1, W - 1) if C[:, u].any() and not C[-1, u]]
        for a in p.R.permutation(u)[:2 if W > 8 else 1]: d = int(np.nonzero(C[:, a])[0].max()) + 1; putrella(p, a + .5, k * H - .15, d + .25, (p.R.uniform(-.2, .2), 1), min(d + .6, 2.6) * p.R.uniform(.6, 1), p.R.uniform(.5, 1.5))
    appesi(p, mu, q); p.info.update(W=mu.W, F=F, D=D, stanze=[[[a, b, t] for a, b, t in s] for s in st]); return p

if __name__ == '__main__':
    T = {q['nome']: (squarcio, q, i) for i, q in enumerate(schemi())}; T['tagliomuro'] = (tagliomuro,)
    for n in (T if arg[0] == 'tutti' else arg[0].split(',')):
        try: f, *a = T[n]; f(*a).fine(1.7).scrivi(FUORI)
        except Exception: import traceback; traceback.print_exc(); dico('ERRORE', n)
