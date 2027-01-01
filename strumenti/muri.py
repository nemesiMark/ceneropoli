# Muri: gli attrezzi con cui palazzi.py e squarci.py costruiscono facciate, scale e danni. Si usa solo da li'.
# Coordinate in metri: x lungo il muro (a destra per chi guarda da fuori), y in alto, z in fuori. La faccia esterna del muro e' a z = 0, quella interna a z = -0,30.
import bpy, sys, os, math, json
import numpy as np
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from mathutils.bvhtree import BVHTree
from officina import rum, uni, ss, dico, giro
H, SP = 3.3, .30  # altezza di un piano, spessore del muro
S = {n: i for i, n in enumerate('asfalto marciapiede macerie detriti mattoniRossi mattoniScuri mattoniRotti intonacoRotto intonaco pannelli cemento facciata internoBlu internoGrezzo internoCrepe piastrelle pavPiastrelle pavScacchi pavLegno pavCemento assi ruggine lamiera saracinesca terra ghiaia moquette'.split())}
# materiali che ogni palazzo sceglie per se': li risolve lo shader di js/palazzi.js
S.update(muro=100, sotto=101, cornice=102, infisso=103, vetro=104, stanza=105, stecche=106, insegna=107, ferro=108, stoffa=109, parati=110, parati2=111, buio=112, marmo=113)
# solo nel livello piu' lontano: una faccia sola per vano, il materiale dipende da che cosa mostra la copia (vedi PANNELLI in js/facciate.js)
S.update(pan=114, panAlto=115, panSerranda=116, panSerrandaAlto=117, fiancoMuro=118, fiancoCornice=119)
# pezzi che ogni copia mostra o nasconde: il numero e' il bit della maschera piu' uno; NO + numero = si vede quando il bit e' spento
PARTI = dict(telaio=1, ante=2, vetri=3, schegge=4, giu=5, mezzo=6, storto=7, assi=8, stanza=9, tenda=10, grata=11, antaRotta=12, rotto=13, cose=14, edera=15, extra=16); NO = 32
SU = 64  # quarto livello: SU, SU * 2 o SU * 3 sommati alla parte = faccia appoggiata sopra le altre. Lo shader la avvicina un poco, cosi' non sfarfalla
_n = 36; DIR = np.array([(math.sqrt((i + .5) / _n) * math.cos(i * 2.39996), math.sqrt((i + .5) / _n) * math.sin(i * 2.39996), math.sqrt(1 - (i + .5) / _n)) for i in range(_n)])

def triangoli(anelli):  # riempie un poligono con buchi: il primo anello e' il bordo; indici sui punti messi in fila
    return np.array(tessellate_polygon([[Vector((float(a), float(b), 0)) for a, b in q] for q in anelli]), int).reshape(-1, 3)
def griglia(n, m): i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); a = (i * m + j).ravel(); return np.concatenate([np.stack([a, a + 1, a + m + 1], 1), np.stack([a, a + m + 1, a + m], 1)])
def normali(G):  # di una griglia di punti: righe verso l'alto, colonne verso destra, normale verso chi guarda
    return uni(np.cross(np.gradient(G, axis=1), np.gradient(G, axis=0)))

class Pezzo:
    def __init__(s, nome, seme=1, livelli=2): s.nome, s.R, s.q, s.T, s.parte, s.fum, s.info = nome, np.random.default_rng(seme), [[] for _ in range(livelli)], None, 0, 0., {}
    def metti(s, liv, P, N, F, st, fum=None, parte=None, omb=1.):
        P = np.asarray(P, float); n = len(P); N = np.array(np.broadcast_to(np.asarray(N, float), (n, 3)))
        for M, t in ([] if s.T is None else s.T if isinstance(s.T, list) else [s.T]): P = P @ np.asarray(M).T + t; N = N @ np.asarray(M).T
        p = s.parte if parte is None else parte; p = PARTI[p] if isinstance(p, str) else p; D = np.zeros((n, 4)); D[:, 0] = S[st] if isinstance(st, str) else st; D[:, 1] = p; D[:, 2] = s.fum if fum is None else fum; D[:, 3] = omb
        for l in ([liv] if isinstance(liv, int) else liv):
            if l < len(s.q): s.q[l].append((np.concatenate([P, N, D], 1), np.asarray(F, int).reshape(-1, 3)))
    def quad(s, liv, A, B, C, D, st, N=None, **k): P = np.array([A, B, C, D], float); g = np.cross(P[1] - P[0], P[2] - P[0]); g = g if np.linalg.norm(g) > 1e-9 else np.cross(P[2] - P[0], P[3] - P[0]); s.metti(liv, P, uni(g) if N is None else N, [[0, 1, 2], [0, 2, 3]], st, **k)
    def cassa(s, liv, a, b, st, via='', sm=0., **k):  # parallelepipedo da a a b; via = facce tolte (l r b t d f: sinistra destra basso alto dietro fronte); sm = smusso
        a, b = np.minimum(a, b).astype(float), np.maximum(a, b).astype(float); F = {(0, -1): 'l', (0, 1): 'r', (1, -1): 'b', (1, 1): 't', (2, -1): 'd', (2, 1): 'f'}; C = {k_: n for k_, n in F.items() if n not in via}
        lo, hi = a + [sm * ((i, -1) in C) for i in range(3)], b - [sm * ((i, 1) in C) for i in range(3)]; est = lambda ax, d: b[ax] if d > 0 else a[ax]
        V, N, T = [], [], []
        def agg(P, n): i = len(V); V.extend(P); N.extend(n); T.extend([[i, i + 1, i + 2], [i, i + 2, i + 3]] if len(P) == 4 else [[i, i + 1, i + 2]])
        def pt(ax, d, u, x, v, y): p = np.zeros(3); p[ax] = est(ax, d); p[u] = x; p[v] = y; return p
        E = np.eye(3)
        for ax, d in C: u, v = (ax + 1) % 3, (ax + 2) % 3; agg([pt(ax, d, u, x, v, y) for x, y in ((lo[u], lo[v]), (hi[u], lo[v]), (hi[u], hi[v]), (lo[u], hi[v]))], [E[ax] * d] * 4)
        if sm:
            L = list(C)
            for i, (a1, d1) in enumerate(L):
                for a2, d2 in L[i + 1:]:
                    if a1 == a2: continue
                    w = 3 - a1 - a2; q1 = hi[a1] if d1 > 0 else lo[a1]; q2 = hi[a2] if d2 > 0 else lo[a2]; agg([pt(a1, d1, a2, q2, w, lo[w]), pt(a1, d1, a2, q2, w, hi[w]), pt(a2, d2, a1, q1, w, hi[w]), pt(a2, d2, a1, q1, w, lo[w])], [E[a1] * d1] * 2 + [E[a2] * d2] * 2)
            for dx in (-1, 1):
                for dy in (-1, 1):
                    for dz in (-1, 1):
                        if (0, dx) in C and (1, dy) in C and (2, dz) in C:
                            q = [hi[i] if d > 0 else lo[i] for i, d in enumerate((dx, dy, dz))]; agg([(est(0, dx), q[1], q[2]), (q[0], est(1, dy), q[2]), (q[0], q[1], est(2, dz))], [E[0] * dx, E[1] * dy, E[2] * dz])
        s.metti(liv, V, N, T, st, **k)
    def profilo(s, liv, pts, x0, x1, st, tappi='lr', liscio=False, **k):  # sezione (z, y) dal basso in alto lungo il lato esterno, tirata da x0 a x1
        p = np.asarray(pts, float); t = np.diff(p, axis=0); n = uni(np.stack([t[:, 0] * 0, -t[:, 0], t[:, 1]], 1))
        for i in range(len(t)):
            a = n[i] if not liscio or i == 0 else uni(n[i - 1] + n[i]); b = n[i] if not liscio or i == len(t) - 1 else uni(n[i] + n[i + 1])
            s.metti(liv, [(x0, p[i, 1], p[i, 0]), (x1, p[i, 1], p[i, 0]), (x1, p[i + 1, 1], p[i + 1, 0]), (x0, p[i + 1, 1], p[i + 1, 0])], [a, a, b, b], [[0, 1, 2], [0, 2, 3]], st, **k)
        F = triangoli([p])
        for c, x, d in (('l', x0, -1), ('r', x1, 1)):
            if c in tappi: s.metti(liv, np.stack([p[:, 0] * 0 + x, p[:, 1], p[:, 0]], 1), (d, 0, 0), F, st, **k)
    def gola(s, liv, r, pts, st, lati='bdas', liscio=False, **k):  # sezione (distanza dal vano, z) che gira attorno al vano r = (x0, y0, x1, y1); lati: basso, destra, alto, sinistra
        x0, y0, x1, y1 = r; A = {'b': ((x0, y0, -1, -1), (x1, y0, 1, -1), (0, -1)), 'd': ((x1, y0, 1, -1), (x1, y1, 1, 1), (1, 0)), 'a': ((x1, y1, 1, 1), (x0, y1, -1, 1), (0, 1)), 's': ((x0, y1, -1, 1), (x0, y0, -1, -1), (-1, 0))}
        if 'b' not in lati: A['d'] = ((x1, y0, 1, 0), A['d'][1], (1, 0)); A['s'] = (A['s'][0], (x0, y0, -1, 0), (-1, 0))
        if 'a' not in lati: A['d'] = (A['d'][0], (x1, y1, 1, 0), (1, 0)); A['s'] = ((x0, y1, -1, 0), A['s'][1], (-1, 0))
        p = np.asarray(pts, float); t = np.diff(p, axis=0)
        for c in lati:
            a, b, o = A[c]; m = [uni(np.array([o[0] * -d[1], o[1] * -d[1], d[0]])) for d in t]
            for i in range(len(t)):
                P = [(q[0] + q[2] * p[j, 0], q[1] + q[3] * p[j, 0], p[j, 1]) for q, j in ((a, i), (b, i), (b, i + 1), (a, i + 1))]; na = m[i] if not liscio or i == 0 else uni(m[i - 1] + m[i]); nb = m[i] if not liscio or i == len(t) - 1 else uni(m[i] + m[i + 1]); s.metti(liv, P, [na, na, nb, nb], [[0, 1, 2], [0, 2, 3]], st, **k)
    def piana(s, liv, anelli, z, st, verso=1, **k):  # faccia piana con buchi a quota z
        P = np.concatenate([np.asarray(a, float) for a in anelli]); s.metti(liv, np.stack([P[:, 0], P[:, 1], P[:, 0] * 0 + z], 1), (0, 0, verso), triangoli(anelli), st, **k)
    def fianchi(s, liv, anello, z0, z1, st, dentro=True, **k):  # spessore di un taglio: collega il contorno tra z0 e z1; dentro = guarda verso il buco
        a = np.asarray(anello, float); b = np.roll(a, -1, 0); ar = .5 * np.sum(a[:, 0] * b[:, 1] - b[:, 0] * a[:, 1])
        for p, q in zip(a, b): t = q - p; n = uni(np.array([-t[1], t[0], 0]) * (1 if (ar > 0) == dentro else -1)); s.metti(liv, [(*p, z0), (*q, z0), (*q, z1), (*p, z1)], n, [[0, 1, 2], [0, 2, 3]], st, **k)
    def tubo(s, Q, r, st, k=(6, 3), tappi=True, **kw):  # un numero di lati per livello; 0 = non c'e'
        Q = np.asarray(Q, float); t = uni(np.gradient(Q, axis=0)); u = uni(np.cross(t[0], [.31, .9, .27] if abs(t[0][1]) < .8 else [.95, .1, .3])); U = [u]
        for i in range(1, len(Q)): u = uni(U[-1] - t[i] * (U[-1] @ t[i])); U.append(u)
        U = np.array(U); W = np.cross(t, U); r = np.broadcast_to(np.asarray(r, float), len(Q))
        for l, c in enumerate(k):
            if not c or l >= len(s.q): continue
            q = np.arange(len(Q)) if l == 0 or len(Q) < 5 else np.unique(np.linspace(0, len(Q) - 1, max(3, len(Q) // 2)).astype(int)); a = np.arange(c) * 2 * math.pi / c; N = U[q][:, None] * np.cos(a)[None, :, None] + W[q][:, None] * np.sin(a)[None, :, None]; P = Q[q][:, None] + N * r[q][:, None, None]; m = len(q); i, j = np.meshgrid(np.arange(m - 1), np.arange(c), indexing='ij'); A = (i * c + j).ravel(); B = (i * c + (j + 1) % c).ravel()
            s.metti(l, P.reshape(-1, 3), N.reshape(-1, 3), np.concatenate([np.stack([A, B, B + c], 1), np.stack([A, B + c, A + c], 1)]), st, **kw)
            if tappi and l == 0 and c > 3:
                for e, d in ((0, -1), (-1, 1)): s.metti(l, P[e], t[e] * d, [[0, i, i + 1] for i in range(1, c - 1)], st, **kw)
    def foglio(s, liv, G, st, doppio=False, **k):  # superficie a griglia (n, m, 3)
        G = np.asarray(G, float); N = normali(G).reshape(-1, 3); F = griglia(*G.shape[:2]); s.metti(liv, G.reshape(-1, 3), N, F, st, **k)
        if doppio: s.metti(liv, G.reshape(-1, 3), -N, F, st, **k)
    # ------------------------------------------------ fine: toglie i doppioni e calcola quanto cielo vede ogni vertice
    def fine(s, lungo=1.1, terra=0.):
        out = []
        for q in s.q:
            if not q: out.append((np.zeros((0, 10)), np.zeros((0, 3), int))); continue
            c = np.cumsum([0] + [len(W) for W, _ in q]); W = np.concatenate([W for W, _ in q]); F = np.concatenate([F + c[i] for i, (_, F) in enumerate(q)]); a, b, e = (W[F[:, i], :3] for i in range(3)); g = np.cross(b - a, e - a); F = F[np.linalg.norm(g, axis=1) > 1e-8]; a, b, e = (W[F[:, i], :3] for i in range(3)); g = np.cross(b - a, e - a); giu = (g * W[F, 3:6].sum(1)).sum(1) < 0; F[giu] = F[giu][:, ::-1]
            _, ix, inv = np.unique(np.round(W * [2000, 2000, 2000, 60, 60, 60, 1, 1, 50, 50]).astype(int), axis=0, return_index=True, return_inverse=True); F = inv.ravel()[F]; W = W[ix]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; W[:, 9] *= buio(W, F, lungo, terra); us = np.unique(F); nu = np.zeros(len(W), int); nu[us] = np.arange(len(us)); out.append((W[us], nu[F]))
        s.liv = out; dico('%-14s' % s.nome, 'triangoli', [len(F) for _, F in out], 'vertici', [len(W) for W, _ in out]); return s
    def scrivi(s, cart):
        os.makedirs(cart, exist_ok=True); W0 = s.liv[0][0]; b = b''.join(W.astype('<f4').tobytes() for W, _ in s.liv) + b''.join(F.astype('<u4').tobytes() for _, F in s.liv); open('%s/%s.bin' % (cart, s.nome), 'wb').write(b)
        json.dump(dict(nome=s.nome, liv=[[len(W), int(F.size)] for W, F in s.liv], da=W0[:, :3].min(0).round(4).tolist(), a=W0[:, :3].max(0).round(4).tolist(), **s.info), open('%s/%s.json' % (cart, s.nome), 'w'))

def buio(W, F, lungo, terra):  # ogni gruppo di pezzi vede se stesso e i pezzi sempre presenti
    P, N, G = W[:, :3], uni(W[:, 3:6]), W[:, 7].astype(int) % SU; G = np.where(G > NO, 0, G); out = np.ones(len(W)); fg = G[F[:, 0]]; h = np.where(np.abs(N[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]]); t1 = uni(np.cross(h, N)); t2 = np.cross(N, t1); memo = {}
    for g in np.unique(G):
        f = F[(fg == 0) | (fg == g)]
        if not len(f): continue
        b = BVHTree.FromPolygons(P.tolist(), f.tolist())
        for i in np.nonzero(G == g)[0]:
            k = (g, *np.round(P[i] * 500).astype(int), *np.round(N[i] * 8).astype(int))
            if k not in memo:
                p = P[i] + N[i] * .006; pv = Vector(p); o = 0.
                for d in (DIR @ np.stack([t1[i], t2[i], N[i]])).tolist():
                    q = b.ray_cast(pv, d, lungo)[3]
                    if q is not None: o += 1 - .75 * (q / lungo)
                    elif terra and d[1] < -.02 and p[1] < -d[1] * lungo: o += terra * (1 + p[1] / d[1] / lungo)
                memo[k] = max(0., 1 - o / _n)
            out[i] = memo[k]
    return out

# ---------------------------------------------------------------- pezzi ricorrenti
def scheggiato(R, c, r, n=9, irr=.35): a = np.sort((np.arange(n) + R.uniform(-.3, .3, n)) / n * 2 * math.pi); q = 1 + R.uniform(-irr, irr, n); return np.stack([c[0] + np.cos(a) * r[0] * q, c[1] + np.sin(a) * r[1] * q], 1)
def vetroRotto(p, r, z, resta=.62, liv=(0,), parte='schegge', fondo=(.12, .5), punta=(.3, .85)):  # schegge rimaste attaccate al telaio r = (x0, y0, x1, y1)
    R = p.R; x0, y0, x1, y1 = r; c = np.array([x0 + (x1 - x0) * R.uniform(.3, .7), y0 + (y1 - y0) * R.uniform(.35, .75)]); n = R.integers(9, 13); a = np.sort((np.arange(n) + R.uniform(-.35, .35, n)) / n * 2 * math.pi)
    def bordo(t): d = np.array([math.cos(t), math.sin(t)]); k = min(((x1 if d[0] > 0 else x0) - c[0]) / d[0] if abs(d[0]) > 1e-6 else 9e9, ((y1 if d[1] > 0 else y0) - c[1]) / d[1] if abs(d[1]) > 1e-6 else 9e9); return c + d * k
    ang = [math.atan2(y - c[1], x - c[0]) % (2 * math.pi) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; sp = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for i in range(n):
        if R.random() > resta: continue
        a0, a1 = a[i], a[(i + 1) % n] + (2 * math.pi if i == n - 1 else 0); b0, b1 = bordo(a0), bordo(a1); mez = [np.array(q) for t, q in zip(ang, sp) if a0 < t < a1 or a0 < t + 2 * math.pi < a1]; tm = a0 + (a1 - a0) * R.uniform(.3, .7); bm = bordo(tm)
        poli = [b0, *mez, b1, b1 + (c - b1) * R.uniform(*fondo), bm + (c - bm) * R.uniform(*punta), b0 + (c - b0) * R.uniform(*fondo)]; dz = z + R.uniform(-.004, .004)
        for v in (1, -1): p.piana(liv, [poli], dz, 'vetro', v, parte=parte)
def spranghe(p, x0, x1, quote=(1.005, 1.45, 1.90), larg=.17, z=.015, liv=(0, 1), strato='assi', parte='assi', fuori=.16):  # assi inchiodate di traverso
    R = p.R
    for y in quote: a = R.uniform(-.035, .035); p.T = (giro('z', a), np.array([(x0 + x1) / 2, y, z])); L = (x1 - x0) / 2 + fuori + R.uniform(-.05, .05); l2 = larg * R.uniform(.88, 1.08) / 2; p.cassa(0, (-L, -l2, 0), (L, l2, .028), strato, sm=.004, parte=parte); p.cassa(1, (-L, -l2, 0), (L, l2, .028), strato, 'd', parte=parte) if 1 in liv else None; p.T = None
def stecche(p, x0, x1, y0, y1, z, parte, storta=0., ammaccata=0., liv=(0, 1), passo=.055):  # avvolgibile: stecche vere da vicino, un foglio piu' lontano
    R = p.R; n = max(1, int(round((y1 - y0) / passo))); h = (y1 - y0) / n; m = 5 if ammaccata else 2; xs = np.linspace(x0, x1, m); sd = R.random() * 9
    onda = lambda x, y: ammaccata * (rum(np.stack([x * 1.3 + sd, y * 1.1, x * 0], -1), 1., 2) - .1)
    G = []
    for i in range(n):
        yb = y0 + i * h; t = storta * (1 - i / n)
        for dy, dz in ((0, -.006), (h * .14, .010)) + (((h, -.006),) if i == n - 1 else ()): y = yb + dy + (xs - x0) / (x1 - x0) * t; G.append(np.stack([xs, y, z + dz + onda(xs, y * 0 + yb + (h if dy == h else 0))], 1))  # profilo chiuso: tra due stecche non si vede attraverso
    G = np.array(G)
    for i in range(len(G) - 1): p.foglio(0, G[i:i + 2], 'stecche', parte=parte)
    if 1 in liv: p.foglio(1, np.stack([G[0], G[-1]]), 'stecche', parte=parte)
