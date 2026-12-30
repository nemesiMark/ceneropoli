# Costruisce alberi e piante: i rami crescono da soli verso la luce, le carte di foglie.py fanno rametti e foglie.
# Ogni modello ha tre livelli di dettaglio, con ombra della chioma, vento e luce che attraversa le foglie, vertice per vertice.
# Uso: Blender -b --factory-startup -P verde.py -- <nome,nome|tutti> [cartella uscita] [foto: 0, 1, 2 o 3 = livello da fotografare + 1] [lato foto]
# Scrive nome.json e nome.bin (13 numeri per vertice, poi gli indici): li raccoglie esterni.mjs. Misure in metri, y verso l'alto.
import bpy, sys, os, math, json, time
import numpy as np
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['tutti']
CHI = arg[0]; FUORI = arg[1] if len(arg) > 1 else '/tmp/cnp/verde/modelli'; FOTO = int(arg[2]) if len(arg) > 2 else 0; LATO = int(arg[3]) if len(arg) > 3 else 512
CARTE = '/tmp/cnp/verde/carte'; PH = '/tmp/cnp/ph'; os.makedirs(FUORI, exist_ok=True); T0 = time.time()
def dico(*a): print('[%5.1fs]' % (time.time() - T0), *a, flush=True)
def uni(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
SU = np.array([0, 1., 0])

# ---------------------------------------------------------------- carte: strato, x, y, largo, alto (da in basso a sinistra, foglio di lato 1)
def quad(s, h=.5): return [(s, 0, 0, .5, h), (s, .5, 0, .5, h), (s, 0, .5, .5, h), (s, .5, .5, .5, h)]
RAMI = quad('rami'); LECCIO = quad('leccio'); PINO = quad('conifere')[:2]; CIPRESSO = quad('conifere')[2:]; EDERA = quad('edera'); FOGLIE = quad('foglieT')
ORTICHE = [('erbe', 0, 0, .25, .5), ('erbe', .25, 0, .25, .5), ('erbe', .5, 0, .25, .5)]; PERVINCA = [('erbe', .75, 0, .25, .5), ('erbe', 0, .5, .5, .5)]; TARASSACO = ('erbe', .5, .5, .5, .25); CIUFFO = ('erbe', .5, .75, .25, .25); CELIDONIA = ('erbe', .75, .75, .25, .25)
def riga(r): return [('erba', 0, r * .25, .5, .25), ('erba', .5, r * .25, .5, .25)]
ERBA, VERDE, ALTA, SECCA = (riga(i) for i in range(4))

class Maglia:  # vertice: posizione 3, normale 3, uv 2, strato, ombra, vento, fase, trasparenza
    def __init__(s): s.v = []; s.f = []; s.n = 0; s.strati = []
    def st(s, nome):
        if nome not in s.strati: s.strati.append(nome)
        return s.strati.index(nome)
    def metti(s, P, N, UV, strato, f, omb=1., vento=0., fase=0., tra=0.):
        A = np.zeros((len(P), 13)); A[:, :3] = P; A[:, 3:6] = uni(N); A[:, 6:8] = UV; A[:, 8] = s.st(strato); A[:, 9] = omb; A[:, 10] = vento; A[:, 11] = fase; A[:, 12] = tra; s.v.append(A); s.f.append(np.asarray(f, int) + s.n); s.n += len(P)
    def tutto(s): return np.concatenate(s.v), np.concatenate(s.f)
def griglia(n, m): i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); a = (i * m + j).ravel(); return np.concatenate([np.stack([a, a + 1, a + m + 1], 1), np.stack([a, a + m + 1, a + m], 1)])

# ---------------------------------------------------------------- rami
def ossatura(R, fusto, rami, passo, storto=.035, cima=0., pende=0.):  # tronco e rami maestri; rami: (giro, pendenza, lunghezza, quota sul tronco)
    P = [np.zeros(3)]; pa = [-1]; d = uni([R.normal(0, .03) + pende, 1, R.normal(0, .03)]); alto = max(fusto, cima)
    while P[-1][1] < alto: d = uni(d + [R.normal(0, storto), .09, R.normal(0, storto)]); pa.append(len(P) - 1); P.append(P[-1] + d * passo)
    nt = len(P)
    for az, pend, lung, quota in rami:
        k = min(nt - 1, max(1, int(round(quota / passo)))); d = np.array([math.cos(az) * math.cos(pend), math.sin(pend), math.sin(az) * math.cos(pend)]); q = k
        for i in range(max(1, int(lung / passo))): d = uni(d + [R.normal(0, .10), R.normal(.05, .06), R.normal(0, .10)]); pa.append(q); q = len(P); P.append(P[pa[-1]] + d * passo)
    return np.array(P), np.array(pa)
def cresci(R, P, pa, A, infl, ucc, passo, sale=.08, rum=.10, giri=260):  # colonizzazione dello spazio: i rami vanno verso i punti A e li consumano
    D = np.linalg.norm(A[:, None] - P[None], axis=2); vic = D.argmin(1); dist = D.min(1); vivi = dist > ucc * .6
    for g in range(giri):
        ok = vivi & (dist < infl)
        if not ok.any():
            if not vivi.any(): break
            infl *= 1.5; continue
        v = (A[ok] - P[vic[ok]]) / dist[ok][:, None]; S = np.zeros_like(P); np.add.at(S, vic[ok], v); gi = np.unique(vic[ok]); d = uni(uni(S[gi]) + [0, sale, 0] + R.normal(0, rum, (len(gi), 3))); nu = P[gi] + d * passo
        m = np.linalg.norm(nu[:, None] - P[None], axis=2).min(1) > passo * .5
        if not m.any():
            t = np.nonzero(ok)[0]; vivi[t[dist[t] < passo * 1.6]] = False; vivi[R.choice(t, max(1, len(t) // 8))] = False; continue
        nu = nu[m]; n0 = len(P); P = np.concatenate([P, nu]); pa = np.concatenate([pa, gi[m]]); E = np.linalg.norm(A[:, None] - nu[None], axis=2); j = E.argmin(1); e = E.min(1); su = e < dist; vic[su] = n0 + j[su]; dist[su] = e[su]; vivi &= dist > ucc
    return P, pa
def raggi(pa, e, r0, rb):  # regola dei tubi: la sezione di un ramo e' la somma di quelle che porta
    n = len(pa); s = np.zeros(n); nf = np.bincount(pa[pa >= 0], minlength=n)
    for i in range(n - 1, -1, -1):
        if nf[i] == 0: s[i] = r0 ** e
        if pa[i] >= 0: s[pa[i]] += s[i] * 1.012
    r = s ** (1 / e); return r0 * (r / r0) ** (math.log(rb / r0) / math.log(r[0] / r0)), nf
def catene(pa, r):
    figli = [[] for _ in pa]; out = []; pila = [(0, -1)]
    for i, p in enumerate(pa):
        if p >= 0: figli[p].append(i)
    while pila:
        i, da = pila.pop(); c = []
        while True:
            c.append(i); f = sorted(figli[i], key=lambda j: -r[j])
            if not f: break
            pila += [(j, i) for j in f[1:]]; i = f[0]
        out.append((da, c))
    return out
def liscia(P, pa, r, giri=3):
    n = len(P); pr = np.full(n, -1); mx = np.zeros(n)
    for i in range(1, n):
        if r[i] > mx[pa[i]]: mx[pa[i]] = r[i]; pr[pa[i]] = i
    m = (pa >= 0) & (pr >= 0)
    for _ in range(giri): Q = P.copy(); Q[m] = P[m] * .5 + (P[pa[m]] + P[pr[m]]) * .25; P = Q
    return P
def semplifica(Q, tol):  # tiene i punti che servono alla forma (tol = scarto ammesso, punto per punto)
    tieni = np.zeros(len(Q), bool); tieni[[0, -1]] = True; pila = [(0, len(Q) - 1)]
    while pila:
        a, b = pila.pop()
        if b - a < 2: continue
        d = Q[b] - Q[a]; l = np.linalg.norm(d) + 1e-9; v = Q[a + 1:b] - Q[a]; h = np.linalg.norm(np.cross(v, d / l), axis=1) / tol[a + 1:b]; k = h.argmax()
        if h[k] > 1: tieni[a + 1 + k] = True; pila += [(a, a + 1 + k), (a + 1 + k, b)]
    return np.nonzero(tieni)[0]
def tubo(M, Q, r, k, strato, larg, omb, vento, fase, sezione=None, rotto=0., R=None):  # tubo con corteccia ripetuta; sezione(angoli, i) allarga il contorno
    Q = np.asarray(Q, float); n = len(Q); t = uni(np.gradient(Q, axis=0)); u = np.zeros((n, 3)); a = np.cross(t[0], [0, 0, 1.]) if abs(t[0][2]) < .9 else np.cross(t[0], [1., 0, 0]); u[0] = uni(a)
    for i in range(1, n): a = u[i - 1] - t[i] * np.dot(u[i - 1], t[i]); u[i] = uni(a)
    w = np.cross(t, u); an = np.arange(k + 1) / k * 2 * math.pi; ku = max(1, round(2 * math.pi * r[:max(2, n // 2)].mean() / larg)); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); rm = np.maximum(r, r.max() * .35); V = np.concatenate([[0], np.cumsum(np.diff(L) / (2 * math.pi * (rm[1:] + rm[:-1]) * .5 / ku))]); m = np.ones((n, k + 1)) if sezione is None else np.stack([sezione(an, i) for i in range(n)]); m[:, -1] = m[:, 0]
    dirz = u[:, None] * np.cos(an)[None, :, None] + w[:, None] * np.sin(an)[None, :, None]; X = Q[:, None] + dirz * (r[:, None] * m)[..., None]
    if rotto: X[-1] += t[-1] * (r[-1] * rotto * R.uniform(-.6, 1.4, k + 1))[:, None]; X[-1, -1] = X[-1, 0]
    dr = np.gradient(r * m.mean(1), L + np.arange(n) * 1e-6); N = dirz - t[:, None] * np.clip(dr, -1.5, 1.5)[:, None, None]
    if sezione is not None:  # normale vera del contorno
        da = np.roll(X[:, :-1], -1, 1) - np.roll(X[:, :-1], 1, 1); dl = np.gradient(X[:, :-1], axis=0); N2 = np.cross(dl, da); N2 *= np.sign((N2 * dirz[:, :-1]).sum(-1, keepdims=True)); N = np.concatenate([N2, N2[:, :1]], 1)
    N = uni(N); o = np.broadcast_to(np.asarray(omb, float).reshape(-1, 1), (n, k + 1)) * (.80 + .20 * N[..., 1]); f = griglia(n, k + 1); UV = np.stack([np.broadcast_to(an / (2 * math.pi) * ku, (n, k + 1)), np.broadcast_to(-V[:, None], (n, k + 1))], -1); va = np.broadcast_to(np.asarray(vento, float).reshape(-1, 1), (n, k + 1))
    P = X.reshape(-1, 3); a, b, c = P[f[0][0]], P[f[0][1]], P[f[0][2]]; f = f if np.dot(np.cross(b - a, c - a), dirz.reshape(-1, 3)[f[0][0]]) > 0 else f[:, ::-1]
    M.metti(P, N.reshape(-1, 3), UV.reshape(-1, 2), strato, f, o.ravel(), va.ravel(), fase, 0.)
    if rotto:  # legno spezzato in cima
        c = Q[-1] - t[-1] * r[-1] * .3; T = np.concatenate([X[-1], [c]]); i = np.arange(k); g = np.stack([i, i + 1, np.full(k, k + 1)], 1); g = g if np.dot(np.cross(T[g[0][1]] - T[g[0][0]], T[g[0][2]] - T[g[0][0]]), t[-1]) > 0 else g[:, ::-1]; M.metti(T, np.tile(t[-1], (k + 2, 1)) + np.concatenate([dirz[-1] * .4, [[0, 0, 0]]]), np.concatenate([np.stack([np.cos(an), np.sin(an)], 1) * .06, [[0, 0]]]) + .3, 'legno', g, .8, float(np.asarray(vento).reshape(-1)[-1]), fase, 0.)

# ---------------------------------------------------------------- carte
def carta(M, p, d, n, L, largo, riq, righe=2, piega=0., curva=0., vento=(.0, 1.), fase=0., tra=1., centro=None, tondo=.72, omb=1., specchio=False, colonne=None):
    s, x0, y0, w, h = riq; y = uni(d); n = np.asarray(n, float); x = np.cross(y, n); l = np.linalg.norm(x); x = x / l if l > 1e-4 else uni(np.cross(y, [.3, .1, 1.])); z = np.cross(x, y); m = colonne or (3 if piega else 2); t = np.linspace(0, 1, righe + 1); u = np.linspace(-1, 1, m); a = curva * t
    ay = np.where(abs(curva) > 1e-3, np.sin(a) / (curva if abs(curva) > 1e-3 else 1), t); az = -(1 - np.cos(a)) / (curva if abs(curva) > 1e-3 else 1) if abs(curva) > 1e-3 else 0 * t
    P = np.asarray(p) + L * (ay[:, None, None] * y + az[:, None, None] * z) + (u[None, :, None] * x + (1 - np.abs(u))[None, :, None] * piega * z) * (largo / 2); nz = np.cos(a)[:, None, None] * z + np.sin(a)[:, None, None] * y; N = nz + (u[None, :, None] * piega * 1.4) * x; N = np.broadcast_to(N, P.shape).copy()
    if centro is not None:
        f = uni(P - centro); g = np.sign((nz * f).sum(-1, keepdims=True)); g[g == 0] = 1; N = uni(N) * g * (1 - tondo) + f * tondo + SU * .12
    e = .004; U = x0 + e + (w - 2 * e) * ((-u if specchio else u) * .5 + .5); V = 1 - (y0 + e + (h - 2 * e) * t); UV = np.stack(np.broadcast_arrays(U[None, :], V[:, None]), -1); va = vento[0] + (vento[1] - vento[0]) * t ** 1.4
    M.metti(P.reshape(-1, 3), N.reshape(-1, 3), UV.reshape(-1, 2), s, griglia(righe + 1, m), omb, np.repeat(va, m), fase, tra)
def scegli(C, n):  # n punti sparsi in modo uniforme
    C = np.asarray(C); n = min(n, len(C)); k = [int(np.linalg.norm(C - C.mean(0), axis=1).argmax())]; d = np.linalg.norm(C - C[k[0]], axis=1)
    while len(k) < n: j = int(d.argmax()); k.append(j); d = np.minimum(d, np.linalg.norm(C - C[j], axis=1))
    return k
VERSI = uni(np.array([[0, 1, 0], [.7, .7, 0], [-.7, .7, 0], [0, .7, .7], [0, .7, -.7], [1, .12, 0], [-1, .12, 0], [0, .12, 1], [0, .12, -1]])); PESI = np.array([.26, .125, .125, .125, .125, .06, .06, .06, .06])
def ombra(V, C, A, k, passo=.3, lungo=2.4, minimo=.0):  # quanto cielo resta tra le carte: C centri, A aree
    a = np.minimum(V[:, :3].min(0), C.min(0)) - .5; b = np.maximum(V[:, :3].max(0), C.max(0)) + .5; D = np.maximum(1, np.ceil((b - a) / passo).astype(int)); G = np.zeros(D + 1); i = ((C - a) / passo).astype(int); np.add.at(G, (i[:, 0], i[:, 1], i[:, 2]), A / passo ** 3)
    for ax in range(3): G = (np.roll(G, 1, ax) + 2 * G + np.roll(G, -1, ax)) / 4
    o = np.zeros(len(V))
    for d, w in zip(VERSI, PESI):
        s = np.zeros(len(V))
        for t in np.arange(passo * .8, lungo, passo): q = ((V[:, :3] + d * t - a) / passo).astype(int); m = ((q >= 0) & (q < D)).all(1); s[m] += G[q[m, 0], q[m, 1], q[m, 2]] * passo
        o += w * np.exp(-k * s)
    return minimo + (1 - minimo) * o

# ---------------------------------------------------------------- alberi
def ovale(R, n, c, rx, ry, guscio=.6, sotto=-1., gobbe=.16):  # punti di luce dentro la chioma, piu' fitti verso l'esterno
    v = uni(R.normal(0, 1, (n * 3, 3))); v = v[v[:, 1] > sotto][:n]; q = R.random((3, 4)) * 6.28; g = 1 + gobbe * (np.sin(v[:, 0] * 3 + q[0, 0]) * np.sin(v[:, 2] * 3 + q[0, 1]) + np.sin(v[:, 1] * 4 + q[1, 0]) * .6); s = R.random(len(v)) ** (1 / 3); s = np.where(R.random(len(v)) < guscio, .72 + .28 * R.random(len(v)), s); return np.asarray(c) + v * (s * g)[:, None] * [rx, ry, rx]
SPECIE = dict(
    platano1=dict(seme=11, H=10., rt=.205, fusto=3.0, maestri=5, pend=(.65, 1.05), lung=.36, chioma=(.62, .40, .36), n=620, infl=2.6, ucc=.60, passo=.26, corteccia='platano', carte=RAMI, per=2, L=(.75, 1.15), fogliame=False),
    platano2=dict(seme=23, H=8., rt=.185, fusto=2.5, maestri=4, pend=(.55, .95), lung=.38, chioma=(.63, .43, .35), n=470, infl=2.4, ucc=.56, passo=.24, corteccia='platano', carte=RAMI, per=2, L=(.70, 1.05), fogliame=False, pende=.05),
    tiglio1=dict(seme=31, H=9., rt=.175, fusto=2.3, cima=.80, maestri=8, pend=(.45, .85), lung=.24, chioma=(.60, .27, .39), n=560, infl=2.2, ucc=.52, passo=.24, corteccia='tiglio', carte=RAMI, per=2, L=(.65, 1.0), fogliame=False),
    tiglio2=dict(seme=47, H=6., rt=.115, fusto=1.9, cima=.78, maestri=6, pend=(.50, .95), lung=.22, chioma=(.62, .25, .36), n=300, infl=1.8, ucc=.44, passo=.20, corteccia='tiglio', carte=RAMI, per=2, L=(.60, .90), fogliame=False),
    leccio1=dict(seme=53, H=8., rt=.20, fusto=2.0, maestri=5, pend=(.55, 1.0), lung=.30, chioma=(.62, .38, .33), n=620, infl=2.4, ucc=.50, passo=.25, corteccia='tiglio', carte=LECCIO, per=2, L=(1.05, 1.60), fogliame=True, k=.42, storto=.075),
    leccio2=dict(seme=67, H=5.2, rt=.135, fusto=1.4, maestri=4, pend=(.6, 1.05), lung=.28, chioma=(.62, .36, .33), n=380, infl=2.0, ucc=.40, passo=.20, corteccia='tiglio', carte=LECCIO, per=2, L=(.80, 1.20), fogliame=True, k=.50, storto=.09, pende=.10),
    pino=dict(seme=71, H=12., rt=.215, fusto=7.4, maestri=9, pend=(.35, .85), lung=.24, chioma=(.80, .37, .15), sotto=-.12, n=700, infl=2.8, ucc=.52, passo=.28, corteccia='pino', carte=PINO, per=3, L=(.80, 1.15), fogliame=True, k=.34, pende=.05, alza=.45),
    morto1=dict(seme=83, H=7.5, rt=.185, fusto=2.7, maestri=4, pend=(.5, 1.0), lung=.34, chioma=(.62, .36, .34), n=240, infl=2.6, ucc=.55, passo=.24, corteccia='tiglio', carte=RAMI, per=0, L=(.5, .8), fogliame=False, taglia=.40, storto=.09, pende=.05),
    morto2=dict(seme=97, H=5., rt=.17, fusto=2.6, maestri=3, pend=(.5, .9), lung=.24, chioma=(.60, .28, .34), n=70, infl=2.4, ucc=.55, passo=.22, corteccia='tiglio', carte=RAMI, per=0, L=(.5, .8), fogliame=False, taglia=.30, storto=.08, pende=-.08))
LIV = [dict(lati=((.11, 14), (.045, 9), (.018, 6), (0, 4)), tol=(.10, .003), rmin=0., carte=1., gonfia=1., righe=2, nudo=0.), dict(lati=((.11, 8), (.045, 6), (.018, 4), (0, 3)), tol=(.35, .010), rmin=.0115, carte=.52, gonfia=1.32, righe=1, nudo=.0), dict(lati=((.11, 6), (.045, 4), (0, 3)), tol=(1.0, .05), rmin=.034, carte=.17, gonfia=2.15, righe=1, nudo=.0)]
def cuscino(R, est, alza):  # verso di una fronda: quasi piatta sulla superficie della chioma, con la faccia verso la luce
    t = R.normal(0, 1, 3); t = uni(t - est * np.dot(t, est)); return uni(est * R.uniform(.10, .62) + t * .85 + SU * alza), uni(est + R.normal(0, .30, 3) + SU * .35)
def albero(nome):
    q = SPECIE[nome]; R = np.random.default_rng(q['seme']); H = q['H']; cy, rx, ry = (a * H for a in q['chioma']); n = q['maestri']; giro = R.uniform(0, 6.28); rami = []
    for i in range(n): quota = q['fusto'] * R.uniform(.80, 1.02) if not q.get('cima') else q['fusto'] + (q['cima'] * H - q['fusto']) * (i / n) ** 1.1; rami.append((giro + i * 2.39996 + R.normal(0, .25), R.uniform(*q['pend']), q['lung'] * H * R.uniform(.7, 1.15) * (1 - .55 * i / n if q.get('cima') else 1), quota))
    P, pa = ossatura(R, q['fusto'], rami, q['passo'], storto=q.get('storto', .055), cima=q.get('cima', 0) * H, pende=q.get('pende', 0)); cx = P[np.argmin(np.abs(P[:, 1] - q['fusto']))]; C = np.array([cx[0], cy, cx[2]]); A = ovale(R, q['n'], C, rx, ry, sotto=q.get('sotto', -1.)); P, pa = cresci(R, P, pa, A, q['infl'], q['ucc'], q['passo'])
    r, nf = raggi(pa, 2.25, .0085 if q['per'] else .012, q['rt']); P = liscia(P, pa, r); N = len(P); fase = np.zeros(N); f0 = R.random(N)
    for i in range(1, N): fase[i] = fase[pa[i]] if r[i] < .05 and r[pa[i]] < .05 else f0[i]
    ven = .30 * np.clip(1 - r / .07, 0, 1) ** 1.5; cat = catene(pa, r); taglio = q.get('taglia', 0)
    if taglio:  # albero morto: molti rami sono spezzati
        T = []; restano = set()
        for da, c in cat:
            if da >= 0 and da not in restano: continue
            c = c if len(c) < 3 or R.random() > .75 else c[:max(2, int(len(c) * R.uniform(taglio, .95)))]
            if da < 0 and nome == 'morto2': c = c[:int(3.7 / q['passo'])]
            restano.update(c); T.append((da, c))
        cat = T
    g0 = R.uniform(0, 6.28); lob = [(g0 + i * 1.2566 + R.normal(0, .22), R.uniform(.45, 1.0), R.uniform(.28, .5)) for i in range(5)]; om = R.uniform(0, 6.28, 4)
    # carte: posto, verso, lunghezza, riquadro
    K = []; fine = np.nonzero((nf == 0) & (np.arange(N) > 3))[0]
    if q['per']:
        for i in fine:
            d = uni(P[i] - P[pa[pa[i]]]); est = uni(P[i] - C); g = R.uniform(0, 3.14); b = uni(np.cross(d, est) + R.normal(0, .1, 3)); e = np.cross(b, d)
            for j in range(q['per']):
                if q['fogliame']: dd, nn = cuscino(R, est, q.get('alza', .10))
                else: dd = uni(d + R.normal(0, .16, 3) + [0, .06, 0]); a = g + j * math.pi / q['per']; nn = b * math.cos(a) + e * math.sin(a)
                L = R.uniform(*q['L']); K.append((P[i] - dd * L * (.16 if q['fogliame'] else .06), dd, nn, L, j % 2 if nome == 'pino' else R.integers(len(q['carte'])), ven[i], fase[i], R.uniform(-.5, .55) if q['fogliame'] else R.uniform(-.35, .35), R.random() < .5))
        verso = 1; lat = q.get('lato', (.030, .62) if not q['fogliame'] else (.020, .5))
        for i in np.nonzero((nf == 1) & (r < lat[0]) & (np.arange(N) > 3))[0]:  # rametti laterali lungo i rami sottili, un lato e poi l'altro
            if R.random() > lat[1]: continue
            d = uni(P[i] - P[pa[i]]); est = uni(P[i] - C); verso = -verso
            if q['fogliame']: dd, nn = cuscino(R, est, q.get('alza', .10)); L = R.uniform(*q['L']) * .9
            else: s = uni(np.cross(d, SU) + R.normal(0, .25, 3)); a = R.uniform(.6, 1.1); dd = uni(d * math.cos(a) + s * verso * math.sin(a) + SU * .22); nn = uni(np.cross(dd, uni(R.normal(0, 1, 3)))); L = R.uniform(*q['L']) * R.uniform(.62, .95)
            K.append((P[i] - dd * L * (.1 if q['fogliame'] else .02), dd, nn, L, R.integers(len(q['carte'])), ven[i], fase[i], R.uniform(-.5, .5), R.random() < .5))
    liv = []; CC = np.array([k[0] + k[1] * k[3] * .55 for k in K]) if K else np.zeros((0, 3))
    for l, W in enumerate(LIV):
        M = Maglia()
        for da, c in cat:
            if r[c[0]] < W['rmin'] or (l == 0 and len(c) < 2 and r[c[0]] < .010): continue
            c = [j for j in c if r[j] >= W['rmin']] if W['rmin'] else c; X = P[c]; rr = r[c].copy(); rr = np.convolve(np.pad(rr, 3, 'edge'), [.06, .12, .2, .24, .2, .12, .06], 'valid') if len(rr) > 6 and r[c[0]] > .03 else rr; vv = ven[c]; oo = np.ones(len(c)); primo = da < 0
            if da >= 0: d = uni(X[0] - P[da]); s = min(np.linalg.norm(X[0] - P[da]) * .8, r[da] * .85); X = np.concatenate([[P[da] - SU * r[da] * .9], [P[da] + d * s * .55], [P[da] * .25 + X[0] * .75], X]) if r[c[0]] > .05 else np.concatenate([[P[da]], [P[da] + d * s], X]); rr = np.concatenate([[min(rr[0] * 1.5, r[da] * .9)], [min(rr[0] * 1.45, r[da] * .95)], [rr[0] * 1.14], rr]) if r[c[0]] > .05 else np.concatenate([[min(rr[0] * 1.15, r[da] * .9)], [min(rr[0] * 1.32, r[da] * .92)], rr]); m = len(rr) - len(vv); vv = np.concatenate([[ven[da]] * m, vv]); oo = np.concatenate([[.50, .68, .88][:m], oo])
            else:  # piede del tronco: anelli fitti vicino a terra
                y0 = np.array([-.18, -.02, .05, .13, .24, .40, .65]) if l == 0 else np.array([-.15, .0, .16, .45]) if l == 1 else np.array([-.1, .0, .3]); h = X[:, 1]; m = h > y0[-1] + .1; b = np.stack([np.interp(y0, h, X[:, 0]), y0, np.interp(y0, h, X[:, 2])], 1); rr = np.concatenate([np.interp(y0, h, rr), rr[m]]); X = np.concatenate([b, X[m]]); vv = np.zeros(len(X)); oo = .42 + .58 * ss(-.03, .5, X[:, 1])
            if len(X) < 2: continue
            tol = rr * W['tol'][0] + W['tol'][1]
            if primo: tol = np.where(X[:, 1] < .7, 1e-4, tol)
            i = semplifica(X, tol); X, rr, vv, oo = X[i], rr[i], vv[i], oo[i]; k = next(b for a, b in W['lati'] if rr.max() >= a); k = [26, 11, 6][l] if primo else k; rot = 0.
            if taglio and r[c[-1]] > .010: rot = 1.3 if primo else 1.6
            elif not taglio: rr[-1] *= .55
            def sez(a, i, X=X, primo=primo):
                y = X[i][1]; h = max(0, y); f = math.exp(-h / .17) * 1.15 + math.exp(-h / .9) * .16 + .05; return 1 - .10 * math.exp(-h / .3) + f * sum(p * np.clip(np.cos(a - t - h * .22), 0, 1) ** (2.2 / w) for t, p, w in lob) + .055 * np.sin(a * 2 + om[0] + y * 1.3) + .05 * np.sin(a * 3 + om[1] - y * 2.1) + .022 * np.sin(a * 7 + y * 4 + om[2])
            tubo(M, X, rr, k, q['corteccia'], dict(platano=.62, tiglio=.55, pino=.85)[q['corteccia']], oo, vv, float(fase[c[len(c) // 2]]), sez if primo else None, rot if l < 2 else 0., R)
        ks = range(len(K)) if l == 0 else scegli(CC, int(len(K) * W['carte'] * (1. if q['fogliame'] else .9))) if K else []; g = W['gonfia']
        for j in ks:
            p, d, nn, L, z, v, f, cu, sp = K[j]; fo = q['fogliame']; Lg = L * g; carta(M, p - d * L * (g - 1) * .35, d, nn, Lg, Lg, q['carte'][z], righe=W['righe'], piega=.22 if fo and l == 0 else 0., curva=cu if l < 2 else 0., vento=(v, v + .55), fase=f, tra=1. if fo else 0., centro=C - [0, ry * .45, 0] if fo else None, tondo=.70, specchio=sp)
        V, F = M.tutto()
        if K: Ar = np.array([K[j][3] ** 2 * g * g * (.55 if q['fogliame'] else .10) for j in ks]); o = ombra(V, CC[list(ks)], Ar, q.get('k', 1.) * (1. if l < 2 else .9)); V[:, 9] *= (.17 + .83 * o) if q['fogliame'] else (.45 + .55 * o)
        liv.append((V, F, M.strati)); dico('  ', nome, 'livello', l, 'triangoli', len(F), 'carte', len(ks), 'nodi', N)
    return liv, dict(sog=[20, 48], lontano=300, r=.0)
def cipresso(nome, H=8.5, rmax=.62, seme=101):
    R = np.random.default_rng(seme); liv = []; prof = lambda t: rmax * (np.clip(t * 9, 0, 1) ** .6) * np.clip(1 - t, 0, 1) ** .55 * (1 + .10 * np.sin(t * 9 + seme)); K = []
    for i in range(520): t = ((i + R.random()) / 520) ** 1.12 * .97 + .02; a = i * 2.39996 + R.normal(0, .3); e = np.array([math.cos(a), 0, math.sin(a)]); rr = float(prof(t)) * (1 + .16 * math.sin(a * 3 + t * 14)) * R.uniform(.62, 1.); K.append((e * rr * .80 + SU * (.45 + t * (H - .75)), uni(e * R.uniform(.22, .50) + SU + R.normal(0, .10, 3)), uni(e + R.normal(0, .3, 3)), R.uniform(.62, .92) * (1 - .35 * t), R.integers(2), a, R.uniform(-.35, .15), R.random() < .5))
    C = np.array([k[0] + k[1] * k[3] * .5 for k in K]); om = R.uniform(0, 6.28, 3)
    for l, W in enumerate(LIV):
        M = Maglia(); y = [np.array([-.15, 0, .08, .25, .5, 1.1]), np.array([-.1, 0, .3, 1.1]), np.array([-.1, 1.1])][l]; r = .11 * (1 + .7 * np.exp(-np.maximum(y, 0) / .12)); tubo(M, np.stack([0 * y, y, 0 * y], 1), r, [10, 6, 4][l], 'tiglio', .45, .35 + .4 * ss(0, .3, y), 0 * y, 0., (lambda a, i: 1 + .12 * np.sin(a * 3 + om[0])) if l < 2 else None)
        t = np.linspace(0, .96, [9, 6, 4][l]); rr = np.maximum(.02, prof(t) * .52); tubo(M, np.stack([0 * t, .5 + t * (H - 1.1), 0 * t], 1), rr, [9, 6, 5][l], 'tiglio', .5, 0 * t + .07, .10 * t, 0.)
        ks = range(len(K)) if l == 0 else scegli(C, int(len(K) * [1, .5, .16][l])); g = [1, 1.35, 2.2][l]
        for j in ks: p, d, nn, L, z, a, cu, sp = K[j]; Lg = L * g; c = np.array([0, p[1] - .25, 0]); carta(M, p - d * L * (g - 1) * .4, d, nn, Lg, Lg * (.92 if l < 2 else .8), CIPRESSO[z], righe=2 if l == 0 else 1, piega=.25 if l == 0 else 0., curva=cu if l < 2 else 0., vento=(.05 + .25 * p[1] / H, .28 + .3 * p[1] / H), fase=.1, tra=.6, centro=c, tondo=.72, specchio=sp)
        V, F = M.tutto(); o = ombra(V, C[list(ks)], np.array([K[j][3] ** 2 * g * g * .5 for j in ks]), .62, passo=.2, lungo=1.3); V[:, 9] *= .16 + .84 * o; liv.append((V, F, M.strati)); dico('  ', nome, 'livello', l, 'triangoli', len(F), 'carte', len(ks))
    return liv, dict(sog=[20, 48], lontano=300)

# ---------------------------------------------------------------- piante basse
def scatola(M, c, m, strato, omb, vento=0.):  # nucleo scuro
    x, y, z = c; a, b, d = m
    for ax in range(3):
        for s in (-1, 1): n = np.zeros(3); n[ax] = s; u = np.roll(np.array([1., 0, 0]), (ax + 1) % 3); w = np.cross(n, u); h = np.array([a, b, d]) / 2; P = np.array([np.array(c) + n * h + u * h * i + w * h * j for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); M.metti(P, np.tile(n, (4, 1)), np.array([[0, 0], [1, 0], [1, 1], [0, 1]]) * .7, strato, [[0, 1, 2], [0, 2, 3]], omb, vento)
def chiudi(M, C, A, k, passo=.12, lungo=.8, minimo=.14): V, F = M.tutto(); o = ombra(V, np.array(C), np.array(A), k, passo, lungo); o = o * (.45 + .55 * ss(-.02, .30, V[:, 1])); V[:, 9] *= minimo + (1 - minimo) * o; return V, F, M.strati
def siepe(nome):  # siepe incolta: 2,1 m, si unisce alla vicina
    R = np.random.default_rng(131); K = []; lx, ly, lz = 2.16, 1.02, .80
    for i in range(230):
        f = R.random(); u = R.uniform(-1, 1); t = R.random()
        if f < .36: p = np.array([u * lx / 2, ly * R.uniform(.80, 1.0), R.uniform(-1, 1) * lz * .42]); n = np.array([u * .15, 1, R.normal(0, .3)])
        elif f < .94: s = 1 if R.random() < .5 else -1; p = np.array([u * lx / 2, .06 + ly * .9 * t, s * lz * .40]); n = np.array([u * .15, .28, s])
        else: s = 1 if R.random() < .5 else -1; p = np.array([s * lx * .47, .06 + ly * .9 * t, R.uniform(-1, 1) * lz * .4]); n = np.array([s, .25, 0])
        n = uni(n); d = uni(n * R.uniform(.35, .9) + SU * R.uniform(.35, .9) + R.normal(0, .38, 3)); nudo = R.random() < .10; K.append((p - d * .10, d, uni(n + R.normal(0, .4, 3)), R.uniform(.30, .46) * (1.35 if nudo else 1), nudo, R.integers(4), R.random(), R.uniform(-.5, .5)))
    C = np.array([k[0] + k[1] * k[3] * .5 for k in K]); liv = []
    for l, (n, g) in enumerate(((230, 1.), (105, 1.42), (38, 2.15))):
        M = Maglia(); scatola(M, (0, ly * .44, 0), (lx * .97, ly * .80, lz * .60), 'tiglio', .05); ks = range(len(K)) if l == 0 else scegli(C, n)
        for j in ks: p, d, nn, L, nudo, z, f, cu = K[j]; Lg = L * g; carta(M, p - d * L * (g - 1) * .35, d, nn, Lg, Lg, (RAMI if nudo else LECCIO)[z], righe=2 if l == 0 else 1, piega=.2 if l == 0 else 0., curva=cu if l < 2 else 0., vento=(.02, .20), fase=f, tra=0. if nudo else 1., centro=None if nudo else np.array([p[0] * .9, ly * .30, 0]), tondo=.68)
        liv.append(chiudi(M, C[list(ks)], [K[j][3] ** 2 * g * g * .5 for j in ks], .55)); dico('  ', nome, l, len(liv[-1][1]))
    return liv, dict(sog=[9, 24], lontano=170)
def cespuglio(nome, seme, H, rr, sempre, n):  # fusti che partono da terra e carte
    R = np.random.default_rng(seme); P = [np.zeros(3)]; pa = [-1]
    for i in range(9 if sempre else 14):
        a = i * 2.4 + R.normal(0, .3); d = uni([math.cos(a) * R.uniform(.3, .9), 1, math.sin(a) * R.uniform(.3, .9)]); q = 0; P.append(np.array([math.cos(a), 0, math.sin(a)]) * R.uniform(.02, .10)); pa.append(0); q = len(P) - 1
        for k in range(R.integers(2, 5)): d = uni(d + R.normal(0, .12, 3)); P.append(P[q] + d * .10); pa.append(q); q = len(P) - 1
    A = ovale(R, n, (0, H * .52, 0), rr, H * .48, .7, -.6, .2); P, pa = cresci(R, np.array(P), np.array(pa), A, 1.2, .16, .10, .1, .16); r, nf = raggi(pa, 2.2, .0032, .045); r = np.minimum(r, .020); P = liscia(P, pa, r, 2); cat = catene(pa, r); K = []; C0 = np.array([0, H * .25, 0]); ven = .35 * np.clip(P[:, 1] / H, 0, 1)
    for i in np.nonzero(nf == 0)[0]:
        if i < 6: continue
        d = uni(P[i] - P[pa[pa[i]]]); est = uni(P[i] - C0)
        for j in range(4 if sempre else 2):
            foglia = sempre and R.random() < .90; dd, nn = cuscino(R, est, .25) if foglia else (uni(d * .6 + est * .4 + R.normal(0, .35, 3)), uni(est + R.normal(0, .5, 3))); L = R.uniform(.40, .62) if foglia else R.uniform(.30, .48); K.append((P[i] - dd * L * .12, dd, nn, L, not foglia, R.integers(4), ven[i], R.random(), R.uniform(-.5, .5)))
    C = np.array([k[0] + k[1] * k[3] * .5 for k in K]); liv = []
    for l, W in enumerate(LIV):
        M = Maglia()
        for da, c in cat:
            if l == 2 or (l == 1 and r[c[0]] < .008): continue
            X = P[c]; q = r[c].copy()
            if da > 0: X = np.concatenate([[P[da]], X]); q = np.concatenate([[q[0]], q])
            if len(X) < 2: continue
            i = semplifica(X, q * .3 + .004 * (1 + 2 * l)); tubo(M, X[i], q[i], 4 if l == 0 else 3, 'tiglio', .3, .8, np.interp(X[i][:, 1], [0, H], [0, .35]), 0.)
        ks = range(len(K)) if l == 0 else scegli(C, int(len(K) * [1, .48, .17][l])); g = [1, 1.4, 2.2][l]
        for j in ks: p, d, nn, L, nudo, z, v, f, cu = K[j]; Lg = L * g; carta(M, p - d * L * (g - 1) * .35, d, nn, Lg, Lg, (RAMI if nudo else LECCIO)[z], righe=2 if l == 0 else 1, piega=.2 if l == 0 and not nudo else 0., curva=cu if l < 2 else 0., vento=(v, v + .3), fase=f, tra=0. if nudo else 1., centro=None if nudo else C0, tondo=.68)
        liv.append(chiudi(M, C[list(ks)], [K[j][3] ** 2 * g * g * (.08 if K[j][4] else .5) for j in ks], .6)); dico('  ', nome, l, len(liv[-1][1]), 'carte', len(ks))
    return liv, dict(sog=[9, 24], lontano=150)
def rampicante(nome, seme, pieno):  # pannello d'edera 2,05 x 2,7 m; il muro e' a z = 0
    R = np.random.default_rng(seme); K = []; fogli = [(-.52, 0., 0), (.52, .04, 1), (-.50, 1.28, 1), (.54, 1.24, 0)]
    for i in range(int(64 * pieno)): x, y = R.uniform(-.90, .90), R.uniform(.05, 2.55); pend = R.random() < .5; L = R.uniform(.34, .60) * (1.15 if pend else 1); d = uni([R.normal(0, .5), -1. if pend else R.uniform(-1, 1), R.uniform(.05, .20)]); K.append((np.array([x, y + (L * .5 if pend else 0), R.uniform(.03, .10)]), d, uni([R.normal(0, .22), R.uniform(-.1, .35), 1]), L, (3 if R.random() < .4 else 2) if pend else R.integers(2), R.random(), R.uniform(-.1, .45), pend))
    liv = []; C = np.array([k[0] + k[1] * k[3] * .4 for k in K])
    for l in range(3):
        M = Maglia()
        for x, y, z in fogli:
            n, m = [(9, 8), (4, 4), (2, 2)][l]; s, x0, y0, w, h = EDERA[z]; t, u = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij'); X = x + (u - .5) * 1.28; Y = y + t * 1.50; a1, a2, a3 = X * 6.1 + seme, Y * 5.2 + seme * 2, X * 3.1 - Y * 7.3 + seme; on = np.sin(a1) * np.cos(a2) * .5 + np.sin(a3) * .5; Z = .040 + .026 * on * (l < 2) + (.018 if z else 0); UV = np.stack([x0 + .004 + u * (w - .008), 1 - (y0 + .004 + t * (h - .008))], -1); Nn = np.stack([-.9 * np.cos(a1) * np.cos(a2) - .45 * np.cos(a3), .30 + .75 * np.sin(a1) * np.sin(a2) + .9 * np.cos(a3), 1.3 * np.ones_like(X)], -1) if l < 2 else np.tile([0, .3, 1.], (*X.shape, 1)); M.metti(np.stack([X, Y, Z], -1).reshape(-1, 3), Nn.reshape(-1, 3), UV.reshape(-1, 2), s, griglia(n, m), (.62 + .30 * on).ravel() if l == 0 else .72, 0., 0., 1.)
        ks = range(len(K)) if l == 0 else scegli(C, int(len(K) * .4)) if l == 1 else []
        for j in ks: p, d, nn, L, z, f, cu, pend = K[j]; g = 1 if l == 0 else 1.25; carta(M, p, d, nn, L * g, L * g, ((lambda s, a, b, w, h: (s, a, b + h, w, -h))(*EDERA[z])) if pend else EDERA[z], righe=2 if l == 0 else 1, piega=.12 if l == 0 else 0., curva=cu, vento=(.0, .16), fase=f, tra=1., centro=p - [0, .25, .5], tondo=.55, omb=.72 + .28 * min(1, p[2] / .07))
        V, F = M.tutto(); V[:, 9] *= .72 + .28 * ss(0, .35, V[:, 1]); liv.append((V, F, M.strati)); dico('  ', nome, l, len(F))
    return liv, dict(sog=[10, 30], lontano=190)
def ciuffo(nome, seme, riqs, n, L, raggio, apre, sog=(9, 22), lontano=48, nl=(1, .5, .34), tra=.8, ven=.30, larga=2.):  # erba ed erbacce: carte piantate a terra
    R = np.random.default_rng(seme); K = []
    for i in range(n): a = i * 2.39996 + R.normal(0, .3); q = raggio * math.sqrt((i + .5) / n) if n > 1 else 0; b = R.uniform(0, 6.28); K.append((np.array([math.cos(a) * q, -.012, math.sin(a) * q]), uni([math.cos(a) * apre * R.uniform(.2, 1), 1, math.sin(a) * apre * R.uniform(.2, 1)]), np.array([math.cos(b), .05, math.sin(b)]), L * R.uniform(.72, 1.12), riqs[i % len(riqs)], R.random(), R.uniform(-.3, .45), R.random() < .5))
    liv = []
    for l in range(3):
        M = Maglia(); m = max(1, int(round(n * nl[l]))); g = [1, 1.25, 1.5][l]
        for j in (range(n) if l == 0 else scegli(np.array([k[0] for k in K]) + 1e-3 * R.normal(0, 1, (n, 3)), m)): p, d, nn, Lk, rq, f, cu, sp = K[j]; Lg = Lk * min(g, 1.12); carta(M, p, d, nn, Lg, Lk * g * larga, rq, righe=2 if l == 0 else 1, curva=cu if l == 0 else 0., vento=(0., ven), fase=f, tra=tra, specchio=sp)
        V, F = M.tutto(); V[:, 3:6] = uni(V[:, 3:6] * .25 + SU * .9 + V[:, :3] * [1, 0, 1] * .8 / max(raggio, .2)); V[:, 9] *= .30 + .70 * ss(-.02, L * .62, V[:, 1]); liv.append((V, F, M.strati))
    dico('  ', nome, [len(a[1]) for a in liv]); return liv, dict(sog=list(sog), lontano=lontano)
def tappeto(nome, z, lato, lontano=60):  # foglie morte a terra: un foglio appena mosso
    liv = []; s, x0, y0, w, h = FOGLIE[z]
    for n in (5, 2): t, u = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n), indexing='ij'); X, Z = (u - .5) * lato, (.5 - t) * lato; Y = .008 + (.010 * (np.sin(X * 7 + z) * np.cos(Z * 6) + 1) if n > 2 else .006); M = Maglia(); M.metti(np.stack([X, Y + 0 * X, Z], -1).reshape(-1, 3), np.tile(SU, (n * n, 1)), np.stack([x0 + .004 + u * (w - .008), 1 - (y0 + .004 + t * (h - .008))], -1).reshape(-1, 2), s, griglia(n, n), 1., 0., 0., .25); liv.append((*M.tutto(), M.strati))
    return liv, dict(sog=[10], lontano=lontano)
def felce(nome, nodi, giri):  # felci di Poly Haven riunite in un cespo
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{PH}/oggetti/fern_02/modello.gltf'); O = {o.name.split('.')[0]: o for o in bpy.data.objects if o.type == 'MESH'}; liv = []
    for l, rap in enumerate((1., .42, .15)):
        M = Maglia()
        for nodo, (g, x, z, s) in zip(nodi, giri):
            o = O[nodo]; me = o.data.copy(); q = bpy.data.objects.new('q', me); bpy.context.scene.collection.objects.link(q); bpy.context.view_layer.objects.active = q
            if rap < 1: md = q.modifiers.new('d', 'DECIMATE'); md.ratio = rap
            me = q.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles(); t = np.zeros(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', t); vi = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); nn = np.zeros(len(me.loops) * 3); me.corner_normals.foreach_get('vector', nn); uv = np.zeros(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); P = co[vi]; P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); c = P[P[:, 1] < P[:, 1].min() + .03].mean(0); P = (P - [c[0], P[:, 1].min(), c[2]]) * s; a, b = math.cos(g), math.sin(g); rot = np.array([[a, 0, b], [0, 1, 0], [-b, 0, a]]); P = P @ rot.T + [x, -.01, z]; N = nn.reshape(-1, 3); N = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1) @ rot.T
            key = np.round(np.concatenate([P, uv], 1), 5); _, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); N = uni(N[ix] * np.sign(N[ix][:, 1:2] + 1e-6) * .6 + SU * .4 + (P[ix] - [x, 0, z]) * .5); h = np.linalg.norm((P[ix] - [x, 0, z])[:, [0, 2]], axis=1); M.metti(P[ix], N, np.stack([uv[ix][:, 0], 1 - uv[ix][:, 1]], 1), 'felce', inv[t].reshape(-1, 3), .35 + .65 * ss(.02, .32, h), .22 * ss(.05, .6, h), g % 1, 1.); bpy.data.objects.remove(q)
        liv.append((*M.tutto(), M.strati))
    dico('  ', nome, [len(a[1]) for a in liv]); return liv, dict(sog=[7, 18], lontano=70)

MODELLI = {**{k: (lambda k=k: albero(k)) for k in SPECIE}, 'cipresso': lambda: cipresso('cipresso'), 'siepe': lambda: siepe('siepe'), 'cespuglio': lambda: cespuglio('cespuglio', 151, 1.05, .80, True, 190), 'cespuglioSecco': lambda: cespuglio('cespuglioSecco', 157, 1.25, .75, False, 130), 'rampicante': lambda: rampicante('rampicante', 3, 1.), 'rampicante2': lambda: rampicante('rampicante2', 8, .7),
    'erba': lambda: ciuffo('erba', 161, ERBA + VERDE, 5, .21, .11, .35), 'erbaAlta': lambda: ciuffo('erbaAlta', 163, ALTA + SECCA, 6, .46, .10, .30, lontano=62, larga=1.7), 'erbaccia': lambda: ciuffo('erbaccia', 167, [TARASSACO, CIUFFO, CELIDONIA], 4, .24, .10, .5, larga=1.25), 'ortica': lambda: ciuffo('ortica', 173, ORTICHE, 9, .72, .26, .22, sog=(9, 24), lontano=80, larga=.62, tra=1., ven=.22), 'pervinca': lambda: ciuffo('pervinca', 179, PERVINCA, 24, .34, .46, .8, sog=(8, 20), lontano=60, larga=1., tra=1., ven=.10),
    'prato': lambda: ciuffo('prato', 181, ERBA + VERDE + ERBA + SECCA + ERBA, 64, .25, .74, .30, sog=(8, 19), lontano=44, nl=(1, .5, .27)), 'pratoSecco': lambda: ciuffo('pratoSecco', 191, SECCA + ALTA + SECCA + ERBA, 44, .42, .72, .30, sog=(9, 21), lontano=56, nl=(1, .5, .27), larga=1.7),
    'foglie1': lambda: tappeto('foglie1', 0, 1.5), 'foglie2': lambda: tappeto('foglie2', 1, 1.5), 'foglie3': lambda: tappeto('foglie3', 2, 1.2), 'foglie4': lambda: tappeto('foglie4', 3, 1.5),
    'felce': lambda: felce('felce', ['fern_02_a', 'fern_02_b'], [(0., 0, 0, 1.), (2.2, .05, .04, .8)]), 'felce2': lambda: felce('felce2', ['fern_02_c'], [(.8, 0, 0, 1.)])}

# ---------------------------------------------------------------- uscita e foto
def scrivi(nome, liv, info):
    strati = []; B = []; I = []; L = []; v0 = i0 = 0
    for V, F, st in liv:
        for s in st:
            if s not in strati: strati.append(s)
        V = V.copy(); V[:, 8] = np.array([strati.index(s) for s in st])[V[:, 8].astype(int)]; B.append(V.astype('<f4')); I.append(F.astype('<u4').ravel()); L.append([v0, len(V), i0, F.size]); v0 += len(V); i0 += F.size
    with open(f'{FUORI}/{nome}.bin', 'wb') as f: [f.write(b.tobytes()) for b in B]; [f.write(b.tobytes()) for b in I]
    json.dump(dict(nome=nome, vertici=v0, indici=i0, lod=L, strati=strati, **info), open(f'{FUORI}/{nome}.json', 'w'))
SUP = dict(platano='japanese_sycamore', tiglio='bark_willow_02', pino='pine_bark', legno='rough_wood', juta='hessian_230', tela='rough_linen', cemento='rough_concrete')
def mat(nome):
    m = bpy.data.materials.new(nome); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .75; b.inputs['Specular IOR Level'].default_value = .25; k = nome in SUP; g = f'{PH}/superfici/{SUP[nome]}/' if k else f'{PH}/oggetti/fern_02/textures/' if nome == 'felce' else CARTE + '/'; a = t.nodes.new('ShaderNodeTexImage'); a.image = bpy.data.images.load(g + ('diff.jpg' if k else 'fern_02_diff_1k.jpg' if nome == 'felce' else nome + '_col.png'), check_existing=True); a.image.alpha_mode = 'CHANNEL_PACKED'; vc = t.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'omb'; mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; t.links.new(a.outputs[0], mx.inputs[6]); t.links.new(vc.outputs[0], mx.inputs[7]); t.links.new(mx.outputs[2], b.inputs['Base Color'])
    if not k:
        if nome == 'felce': f = t.nodes.new('ShaderNodeTexImage'); f.image = bpy.data.images.load(g + 'alfa.png', check_existing=True); t.links.new(f.outputs[0], b.inputs['Alpha'])
        else: t.links.new(a.outputs[1], b.inputs['Alpha'])
        tr = t.nodes.new('ShaderNodeBsdfTranslucent'); ad = t.nodes.new('ShaderNodeMixShader'); ad.inputs[0].default_value = .0 if nome == 'rami' else .18; out = t.nodes['Material Output']; t.links.new(mx.outputs[2], tr.inputs[0]); t.links.new(b.outputs[0], ad.inputs[1]); t.links.new(tr.outputs[0], ad.inputs[2])
        if nome == 'felce': t.links.new(b.outputs[0], out.inputs[0])
        else: tt = t.nodes.new('ShaderNodeBsdfTransparent'); m2 = t.nodes.new('ShaderNodeMixShader'); t.links.new(a.outputs[1], m2.inputs[0]); b.inputs['Alpha'].default_value = 1; [t.links.remove(l) for l in list(b.inputs['Alpha'].links)]; t.links.new(tt.outputs[0], m2.inputs[1]); t.links.new(ad.outputs[0], m2.inputs[2]); t.links.new(m2.outputs[0], out.inputs[0])
    return m
def foto(nome, V, F, st, lato, dove=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = bpy.context.preferences.addons['cycles'].preferences
    try: cy.compute_device_type = 'METAL'; cy.get_devices(); [setattr(d, 'use', True) for d in cy.devices]; sc.cycles.device = 'GPU'
    except Exception as e: dico('niente GPU', e)
    me = bpy.data.meshes.new(nome); P = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1); me.vertices.add(len(V)); me.vertices.foreach_set('co', P.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32)); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.polygons.foreach_set('material_index', V[F[:, 0], 8].astype(np.int32)); uv = me.uv_layers.new(name='uv'); U = V[F.ravel(), 6:8].copy(); U[:, 1] = 1 - U[:, 1]; uv.data.foreach_set('uv', U.ravel()); a = me.color_attributes.new('omb', 'FLOAT_COLOR', 'POINT'); o = np.repeat(V[:, 9:10], 4, 1); o[:, 3] = 1; a.data.foreach_set('color', o.ravel()); me.update(calc_edges=True); N = np.stack([V[:, 3], -V[:, 5], V[:, 4]], 1); me.normals_split_custom_set_from_vertices([tuple(x) for x in N]); ob = bpy.data.objects.new(nome, me); sc.collection.objects.link(ob); [me.materials.append(mat(s)) for s in st]
    w = bpy.data.worlds.new('m'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .72, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8; l = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); l.data.energy = 3.2; l.data.angle = .02; l.data.color = (1, .93, .82); l.rotation_euler = (.85, .25, .7); sc.collection.objects.link(l); bpy.ops.mesh.primitive_plane_add(size=200); g = bpy.context.object; mg = bpy.data.materials.new('t'); mg.use_nodes = True; mg.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.16, .145, .12, 1); mg.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; g.data.materials.append(mg)
    a, b = P.min(0), P.max(0); c = (a + b) / 2; s = max(b[2] - min(0, a[2]), max(b[0] - a[0], b[1] - a[1]) * .95); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 50; ang = float(os.environ.get('GIRO', '.5')); alza = float(os.environ.get('ALZA', '.10')); vic = float(os.environ.get('VIC', '1')); D = s * 1.62 * vic; from mathutils import Vector; t = Vector((c[0], c[1], c[2] * float(os.environ.get('MIRA', '1')))); cam.location = t + Vector((math.sin(ang) * D, -math.cos(ang) * D, D * alza)); cam.location.z = max(.25, cam.location.z); cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.resolution_x = sc.render.resolution_y = lato; sc.cycles.samples = 40; sc.cycles.use_denoising = False; sc.cycles.transparent_max_bounces = 32; sc.cycles.max_bounces = 3; sc.view_settings.view_transform = 'AgX'; sc.render.filepath = dove or f'{FUORI}/{nome}.png'; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    for n in (MODELLI if CHI == 'tutti' else CHI.split(',')):
        try:
            liv, info = MODELLI[n](); scrivi(n, liv, info)
            if FOTO: foto(n, *liv[min(len(liv), FOTO) - 1], LATO)
            dico('modello', n)
        except Exception: import traceback; traceback.print_exc(); dico('ERRORE', n)
