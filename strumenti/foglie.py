# Modella rametti, aghi, edera, erba e foglie secche e li fotografa dall'alto: colore con ritaglio (_col) e rilievo (_nor).
# Sono le «carte» che verde.py mette sugli alberi e sulle piante.
# Uso: Blender -b --factory-startup -P foglie.py -- <nome,nome|tutte> [cartella uscita] [lato] [modelli di Poly Haven]
# Ogni carta e' un riquadro di lato 1: x verso destra, y verso l'alto, z verso chi guarda. Il gambo parte in basso al centro.
import bpy, sys, os, math, time
import numpy as np
from mathutils import Vector, Matrix
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['tutte']
CHI = arg[0]; FUORI = arg[1] if len(arg) > 1 else '/tmp/cnp/verde/carte'; LATO = int(arg[2]) if len(arg) > 2 else 1024; PH = arg[3] if len(arg) > 3 else '/tmp/cnp/ph/oggetti'; os.makedirs(FUORI, exist_ok=True); T0 = time.time()
def dico(*a): print('[%5.1fs]' % (time.time() - T0), *a, flush=True)
def lin(h): c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return np.array([x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c])
def mischia(a, b, t): return a + (b - a) * t

class Prato:  # raccoglie triangoli con un colore per vertice
    def __init__(s): s.v = []; s.f = []; s.c = []; s.n = 0
    def metti(s, v, f, c):
        v = np.asarray(v, float); c = np.asarray(c, float); c = np.tile(c, (len(v), 1)) if c.ndim == 1 else c
        s.v.append(v); s.f.append(np.asarray(f, int) + s.n); s.c.append(c); s.n += len(v)
    def maglia(s, nome):
        v = np.concatenate(s.v); f = np.concatenate(s.f); c = np.concatenate(s.c); me = bpy.data.meshes.new(nome); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel().astype(np.int32)); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 3, dtype=np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.update(calc_edges=True); me.validate()
        a = me.color_attributes.new('tinta', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([np.clip(c, 0, 1), np.ones((len(c), 1))], 1).ravel().astype(np.float32)); return me

def griglia(n, m): i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); a = (i * m + j).ravel(); return np.concatenate([np.stack([a, a + m, a + m + 1], 1), np.stack([a, a + m + 1, a + 1], 1)])
def base_di(d, su=(0, 0, 1)):  # terna con y lungo d
    y = np.asarray(d, float); y = y / np.linalg.norm(y); z = np.asarray(su, float); x = np.cross(y, z); n = np.linalg.norm(x); x = x / n if n > 1e-5 else np.array([1., 0, 0]); return np.stack([x, y, np.cross(x, y)], 1)
def gira(asse, a): c, s = math.cos(a), math.sin(a); x, y, z = np.asarray(asse, float) / np.linalg.norm(asse); return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s], [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s], [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])
def tubo(S, P, r, c, k=6, punta=True):  # P punti, r raggi, c colore o colori
    P = np.asarray(P, float); r = np.broadcast_to(np.asarray(r, float), len(P)); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; u = np.cross(t, [0, 0, 1.]); bad = np.linalg.norm(u, axis=1) < 1e-3; u[bad] = [1, 0, 0]; u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(t, u); a = np.arange(k) / k * 2 * math.pi
    V = P[:, None] + (u[:, None] * np.cos(a)[None, :, None] + w[:, None] * np.sin(a)[None, :, None]) * r[:, None, None]; n = len(P); f = []
    for i in range(n - 1):
        for j in range(k): b = (j + 1) % k; f += [[i * k + j, i * k + b, (i + 1) * k + b], [i * k + j, (i + 1) * k + b, (i + 1) * k + j]]
    c = np.asarray(c, float); c = np.repeat(np.tile(c, (n, 1)) if c.ndim == 1 else c, k, 0); S.metti(V.reshape(-1, 3), f, c)

# ---------------------------------------------------------------- foglie
def lamina(largo, R, n=11, m=7, piega=.35, arco=.4, onda=.03, giro=0.):  # foglia semplice lunga 1: largo(t) = mezza larghezza
    t = np.linspace(0, 1, n)[:, None]; u = np.linspace(-1, 1, m)[None]; w = largo(t); x = u * w; y = t + 0 * u; z = np.abs(u) * w * piega + np.sin(t * 9 + R.uniform(0, 6)) * onda * np.abs(u) + np.sin(t * 15 + R.uniform(0, 6)) * onda * .5 * u
    a = arco * t; y2 = np.where(abs(arco) > 1e-3, np.sin(a) / (arco if abs(arco) > 1e-3 else 1), y); z2 = z - (1 - np.cos(a)) / (arco if abs(arco) > 1e-3 else 1) ; x2 = x * np.cos(giro * t) - z * np.sin(giro * t); z2 = z2 + x * np.sin(giro * t); return np.stack([x2, y2 + 0 * u, z2], -1).reshape(-1, 3), griglia(n, m), t + 0 * u, u + 0 * t
def lobata(lobi, R, nr=5, na=56, arco=.5, conca=.25, denti=.03, pieno=.27):  # lobi: (angolo dal gambo verso la punta, lunghezza, larghezza)
    a = np.linspace(-math.pi, math.pi, na, endpoint=False); r = np.full(na, pieno)
    for c, l, w in lobi: d = np.abs((a - c + math.pi) % (2 * math.pi) - math.pi); r = np.maximum(r, l * np.exp(-(d / w) ** 1.7))
    r = r * (1 + denti * np.sign(np.sin(a * 17 + R.uniform(0, 6)))); ven = np.zeros(na)
    for c, l, w in lobi: d = np.abs((a - c + math.pi) % (2 * math.pi) - math.pi); ven = np.maximum(ven, np.exp(-(d / .09) ** 2))
    s = (np.arange(1, nr + 1) / nr) ** .8; X = np.concatenate([[0], (s[:, None] * r[None] * np.sin(a)[None]).ravel()]); Y = np.concatenate([[0], (s[:, None] * r[None] * np.cos(a)[None]).ravel()]); q = np.concatenate([[0], np.repeat(s, na)]); vv = np.concatenate([[1], np.tile(ven, nr)])
    Z = conca * (X ** 2 + Y ** 2) + (1 - vv) * q * .07 + np.sin(X * 5 + R.uniform(0, 6)) * .05 + np.sin(Y * 6 + R.uniform(0, 6)) * .05 - arco * np.maximum(Y, 0) ** 2 * .5
    f = [[0, 1 + i, 1 + (i + 1) % na] for i in range(na)]
    for k in range(nr - 1):
        for i in range(na): j = (i + 1) % na; p, o = 1 + k * na, 1 + (k + 1) * na; f += [[p + i, o + i, o + j], [p + i, o + j, p + j]]
    return np.stack([X, Y, Z], 1), np.array(f), q, vv
PLAT = [(0, 1, .47), (.95, .84, .42), (-.95, .84, .42), (1.85, .56, .46), (-1.85, .56, .46)]; EDERA = [(0, 1, .60), (1.0, .78, .56), (-1.0, .78, .56), (2.0, .56, .62), (-2.0, .56, .62)]
def posa(S, M, p, scala, B, col):  # M = (vertici, facce, ...) gia' colorata con col
    S.metti((M[0] * scala) @ B.T + p, M[1], col)
def secca(S, R, p, d, L, su=(0, 0, 1), piatta=False):  # foglia morta: di platano o di tiglio
    B = base_di(d, su) @ gira((0, 1, 0), R.uniform(-.5, .5) if piatta else R.uniform(-1.3, 1.3)); c = mischia(lin('#5d3d22'), lin('#94703c'), R.uniform(0, 1) ** 1.4); c = mischia(c, lin('#6e6357'), R.uniform(0, .45))
    if R.random() < .62: M = lobata(PLAT, R, arco=R.uniform(-.3, .7) if piatta else R.uniform(.4, 1.6), conca=R.uniform(-.1, .25) if piatta else R.uniform(.2, .9)); k = M[3][:, None]
    else: M = lamina(lambda t: .46 * np.sin(np.clip(t, 0, 1) ** .62 * math.pi) ** .8 * (1 - .25 * t), R, piega=R.uniform(-.1, .3), arco=R.uniform(-.4, .9) if piatta else R.uniform(.5, 1.9), onda=.06); k = np.exp(-(M[3].ravel()[:, None] / .1) ** 2)
    n = R.normal(0, .12, (len(M[0]), 1)); posa(S, M, p, L, B, c * (1 + n) * (.82 + .5 * k))
def verde(S, R, p, d, L, largo, a, b, su=(0, 0, 1), rotto=.0, **k):  # foglia viva semplice
    B = base_di(d, su) @ gira((0, 1, 0), R.normal(0, .55)); M = lamina(largo, R, **k); t = M[2].ravel()[:, None]; u = np.abs(M[3].ravel()[:, None]); c = mischia(a, b, R.uniform(0, 1)) * R.uniform(.8, 1.2)
    if R.random() < rotto: c = mischia(c, lin('#7a5a30'), R.uniform(.5, 1))
    posa(S, M, p, L, B, c * (.9 + .2 * u) + lin('#8d9a6a') * .22 * np.exp(-(u / .14) ** 2))

# ---------------------------------------------------------------- rametti
def ramo(S, R, p, ang, L, r, liv, c, passo=.085, apre=(.55, .95), sale=.05, dis=.07, piano=.12, nodo=None, cala=.55):
    n = max(4, int(L / .018)); P = [np.array(p, float)]; z = 0.; lato = 1 if R.random() < .5 else -1; poi = passo * R.uniform(.5, 1.1); fatto = 0.; figli = []; vz = R.normal(0, piano)
    for i in range(n):
        ang += R.normal(0, dis) + sale * (math.pi / 2 - ang); vz = vz * .9 + R.normal(0, piano) * .35; st = L / n; d = np.array([math.cos(ang), math.sin(ang), vz]); d /= np.linalg.norm(d); P.append(P[-1] + d * st); fatto += st
        if fatto > poi and i < n - 2:
            poi = fatto + passo * R.uniform(.65, 1.4); t = fatto / L; figli.append((P[-1].copy(), ang + lato * R.uniform(*apre), L * (cala + .12 - (cala - .1) * t) * R.uniform(.65, 1.2), r * (1 - .55 * t) * .62, lato)); lato = -lato
    P = np.array(P); t = np.linspace(0, 1, len(P)); rr = r * (1 - .6 * t); k = 1 + .35 * (np.sin(t * L / passo * 6.28) > .86); tubo(S, P, rr * k, c * (1 + .35 * t[:, None]) * (1 + R.normal(0, .1, (len(P), 1))), 6)
    S.metti(P[-1] + np.array([[0, 0, 0], [1.6, 0, 0], [-1.6, 0, 0], [0, 1.6, 0], [0, -1.6, 0], [0, 0, 1.6]]) * rr[-1], [[1, 3, 5], [3, 2, 5], [2, 4, 5], [4, 1, 5]], c * .6)
    if nodo: nodo(P, ang, liv, rr)
    if liv > 0:
        for q, a, l, rg, s in figli:
            if l > .045: ramo(S, R, q, a, l, max(rg, .0017), liv - 1, c, passo * .8, apre, sale, dis * 1.15, piano, nodo, cala)
    return P

def rami(S):  # rametti spogli di fine autunno, con poche foglie secche e i frutti tondi del platano
    for q in range(4):
        R = np.random.default_rng(100 + q); ox, oy = q % 2, q // 2; T = Prato(); c = mischia(lin('#5b5046'), lin('#75685a'), R.random()); fo = [0, 7, 3, 13][q]; pa = [2, 0, 3, 0][q]; att = []
        nodo = lambda P, a, l, rr: att.append((P[int(len(P) * R.uniform(.35, .98))], a, l))
        ramo(T, R, (0, 0, 0), math.pi / 2 + R.normal(0, .05), .9, .0085, 3, c, passo=[.075, .085, .066, .092][q], apre=(.5, .95), sale=.035, dis=.055, nodo=nodo, cala=.62)
        R.shuffle(att)
        for p, a, l in att[:fo]: e = np.array([R.normal(0, .3), -1, R.normal(0, .3)]); b = p + e / np.linalg.norm(e) * .03; tubo(T, [p, (p + b) / 2 + [.004, 0, 0], b], .0011, lin('#6b5238'), 4); secca(T, R, b, e, R.uniform(.055, .085))
        for p, a, l in att[fo:fo + pa]:
            b = p + np.array([R.normal(0, .015), -R.uniform(.05, .08), .01]); tubo(T, [p, (p + b) / 2 + [.005, 0, 0], b], .0009, lin('#5b4a38'), 4); u, v = np.meshgrid(np.linspace(0, math.pi, 9), np.linspace(0, 2 * math.pi, 13)); g = .0125 * (1 + .12 * np.sin(u * 14) * np.sin(v * 14)); T.metti(np.stack([g * np.sin(u) * np.cos(v), g * np.cos(u), g * np.sin(u) * np.sin(v)], -1).reshape(-1, 3) + b, griglia(13, 9), lin('#6d5233') * (.8 + .4 * R.random((117, 1))))
        adatta(S, T, ox, oy)
def adatta(S, T, ox, oy, lato=1., m=.015, base=True, largo=1., alto=1.):  # porta il disegno nel suo riquadro, con il gambo in basso al centro
    v = np.concatenate(T.v); a, b = v.min(0), v.max(0); k = min(alto * (1 - 2 * m) / (b[1] - max(a[1], 0 if base else a[1])), largo * (.5 - m) / max(abs(a[0]), abs(b[0]))) if base else min(largo * (1 - 2 * m) / (b[0] - a[0]), alto * (1 - 2 * m) / (b[1] - a[1])); c = np.array([0, 0 if base else a[1], 0]) if base else np.array([(a[0] + b[0]) / 2, a[1], 0]); dico('   riquadro', ox, oy, 'scala', round(k, 3))
    for vv, ff, cc in zip(T.v, T.f, T.c): S.v.append((vv - c) * k + np.array([ox + largo / 2, oy + m * alto, 0])); S.f.append(ff + S.n); S.c.append(cc)
    S.n += len(v)
def ago(S, p, d, L, w, c, cade=.15):  # ago a sezione triangolare, un poco curvo
    B = base_di(d, (0.1, 0.2, 1)); t = np.array([0, .35, .7, 1.])[:, None]; m = B[:, 1] * t * L + np.array([0, -1, 0]) * (t ** 2) * L * cade; r = w * np.array([.8, 1, .85, .1])[:, None]; V = np.concatenate([p + m + B[:, 0] * r, p + m - B[:, 0] * r, p + m + B[:, 2] * r * 1.1]); f = []
    for i in range(3): a, b, e = i, 4 + i, 8 + i; f += [[a, b, b + 1], [a, b + 1, a + 1], [b, e, e + 1], [b, e + 1, b + 1], [e, a, a + 1], [e, a + 1, e + 1]]
    S.metti(V, f, np.repeat(c[None], 12, 0) * np.tile(np.array([.75, .95, 1.1, 1.15]), 3)[:, None])
def conifere(S):  # sotto: due ciuffi di pino domestico; sopra: due rametti di cipresso
    for q in range(2):
        R = np.random.default_rng(210 + q); T = Prato(); leg = lin('#5d4938'); scuro, chiaro = lin('#35432a'), lin('#5f6f3f'); punte = []
        nodo = lambda P, a, l, rr: punte.append(P)
        ramo(T, R, (0, 0, 0), math.pi / 2, .44, .0085, 1, leg, passo=.1 if q else .085, apre=(.55, .95), sale=.10, dis=.06, piano=.35, nodo=nodo, cala=.58)
        for P in punte:
            n = len(P); seg = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); quanti = int(150 + 620 * seg)
            for _ in range(quanti):
                t = 1 - R.random() ** 1.5 * .8; i = min(n - 2, int(t * (n - 1))); p = mischia(P[i], P[i + 1], R.random()); as_ = P[i + 1] - P[i]; as_ /= np.linalg.norm(as_); fi = R.uniform(0, 2 * math.pi); e = np.cross(as_, [0, 0, 1.]); e /= np.linalg.norm(e) + 1e-9; g = np.cross(as_, e); ap = R.uniform(.35, .95) * (1.15 - .45 * t); d = as_ * math.cos(ap) + (e * math.cos(fi) + g * math.sin(fi)) * math.sin(ap); c = mischia(scuro, chiaro, R.random() ** 1.3)
                if R.random() < .07 + .12 * (t < .45): c = mischia(c, lin('#8a6a3c'), .8)
                ago(T, p, d, R.uniform(.09, .13), .00085, c)
        adatta(S, T, q, 0)
    for q in range(2):
        R = np.random.default_rng(220 + q); T = Prato(); scuro, chiaro = lin('#2b3a26'), lin('#4f5f3a'); seg = []
        def cip(p, ang, L, liv, z=0.):
            n = max(3, int(L / .012)); lato = 1; P = [np.array(p, float)]; vz = R.normal(0, .25)
            for i in range(n):
                ang += R.normal(0, .035) + .03 * (math.pi / 2 - ang); P.append(P[-1] + np.array([math.cos(ang), math.sin(ang), vz]) * L / n)
                if liv > 0 and i >= 1: cip(P[-1], ang + lato * R.uniform(.45, .8), L * (.62 - .46 * i / n) * R.uniform(.7, 1.15), liv - 1); lato = -lato
            seg.append((np.array(P), liv))
        cip((0, 0, 0), math.pi / 2, .42, 3)
        for P, liv in seg:
            n = len(P); s = np.linspace(0, 1, n * 3); Q = np.stack([np.interp(s, np.linspace(0, 1, n), P[:, k]) for k in range(3)], 1); g = 1 + .28 * np.sin(np.arange(n * 3) * 2.1); c = mischia(scuro, chiaro, R.random() ** 1.2)
            if R.random() < .05: c = lin('#7c5a34')
            if liv >= 2: tubo(T, Q, (.0024 + .0012 * (liv - 1)) * (1 - .5 * s), mischia(lin('#5a4a38'), c, s[:, None]), 5)
            else: tubo(T, Q, .00185 * g * (1 - .45 * s ** 3), c * (.72 + .5 * s[:, None]), 5)
        adatta(S, T, q, 1)
def edera(S):  # sotto: due chiazze fitte; sopra: tralci che pendono e un bordo rado
    for q in range(4):
        R = np.random.default_rng(300 + q); ox, oy = q % 2, q // 2; T = Prato(); leg = lin('#5b4c3c'); pt = []
        if q < 2:
            for k in range(9):
                x = R.uniform(-.42, .42); P = [np.array([x, -.5, -.035])]; a = math.pi / 2 + R.normal(0, .3)
                while P[-1][1] < .47 and abs(P[-1][0]) < .47: a += R.normal(0, .16) + .06 * (math.pi / 2 - a); P.append(P[-1] + np.array([math.cos(a), math.sin(a), 0]) * .03)
                P = np.array(P); tubo(T, P, .0032, leg, 5)
            gr = [(x, y) for x in np.arange(-.46, .461, .041) for y in np.arange(-.47, .471, .041)]
            for x, y in gr:
                x += R.normal(0, .018); y += R.normal(0, .018); bordo = max(abs(x), abs(y))
                if bordo > .40 and R.random() < (bordo - .40) / .09 * .75: continue
                pt.append((x, y, R.uniform(-.025, .035), R.uniform(.030, .056)))
            for x, y in gr: pt.append((x + R.normal(0, .02), y + R.normal(0, .02), -.05, R.uniform(.036, .052)))
        else:
            for k in range(7 if q == 2 else 5):
                x = (k - (3 if q == 2 else 2)) * (.13 if q == 2 else .17) + R.normal(0, .02); P = [np.array([x, .49, -.02])]; a = -math.pi / 2; lung = R.uniform(.35, .97)
                while .49 - P[-1][1] < lung: a += R.normal(0, .17) + .12 * (-math.pi / 2 - a); P.append(P[-1] + np.array([math.cos(a), math.sin(a), 0]) * .02)
                P = np.array(P); tubo(T, P, .0026 * (1 - .5 * np.linspace(0, 1, len(P))), leg, 5); s = 1
                for i in range(1, len(P), 2 if q == 2 else 3): s = -s; k2 = 1 - .45 * i / len(P); pt.append((P[i][0] + s * R.uniform(.012, .035), P[i][1] + R.normal(0, .01), R.uniform(-.01, .03), R.uniform(.030, .050) * k2 + .006))
                if q == 2:
                    for i in range(int(len(P) * .9)): j = int(len(P) * R.random() ** 1.7); pt.append((P[j][0] + R.normal(0, .045), P[j][1] + R.normal(0, .02), R.uniform(-.03, .02), R.uniform(.032, .05)))
        scuro, chiaro = lin('#26351f'), lin('#4d6135')
        for x, y, z, L in pt:
            if abs(x) > .485 - L * .5 or abs(y) > .492: continue
            M = lobata(EDERA, R, nr=4, na=36, arco=R.uniform(-.1, .5), conca=R.uniform(-.15, .25), denti=.0, pieno=.42); a = -math.pi / 2 + R.normal(0, .75); d = np.array([math.cos(a), math.sin(a), R.normal(.08, .22)]); B = base_di(d, (R.normal(0, .3), R.normal(.25, .3), 1)); c = mischia(scuro, chiaro, R.random() ** 1.4); k = M[3][:, None]
            if R.random() < .09: c = mischia(c, lin('#6b4426'), R.uniform(.5, .95))
            posa(T, M, np.array([x, y, z]), L, B, c * (1 + R.normal(0, .06, (len(M[0]), 1))) + lin('#93a075') * .26 * k * (M[2][:, None] > .05))
        for vv, ff, cc in zip(T.v, T.f, T.c): S.v.append(vv + np.array([ox + .5, oy + .5, 0])); S.f.append(ff + S.n); S.c.append(cc)
        S.n += sum(len(x) for x in T.v)
def filo(S, R, p, ang, L, w, c0, c1, cade, k=7, z=0.):  # filo d'erba piegato lungo la vena
    t = np.linspace(0, 1, k); a = ang + (cade * np.sign(math.cos(ang)) * -1 if abs(math.cos(ang)) > 1e-3 else 0) * t ** 1.8; P = np.zeros((k, 3)); st = L / (k - 1); vz = R.normal(0, .3)
    for i in range(1, k): P[i] = P[i - 1] + np.array([math.cos(a[i]), math.sin(a[i]), vz * (1 - t[i])]) * st
    P += np.asarray(p, float) + [0, 0, z]; n = np.stack([-np.sin(a), np.cos(a), 0 * a], 1); ww = w * (1 - t ** 2.2)[:, None] * (.55 + .45 * np.minimum(1, t * 5))[:, None]; g = R.uniform(-.8, .8); la = n * math.cos(g) + np.array([0, 0, 1.]) * math.sin(g); V = np.stack([P - la * ww, P + np.array([0, 0, .35]) * ww, P + la * ww], 1).reshape(-1, 3); S.metti(V, griglia(k, 3), np.repeat(mischia(c0, c1, t[:, None]), 3, 0) * np.tile([1.05, .86, 1.0], k)[:, None])
    return P[-1], a[-1]
def erba(S):  # quattro righe da due ciuffi larghi il doppio dell'altezza: corta, verde, alta con spighe, secca
    V0, V1, S0, S1 = lin('#39431f'), lin('#6d7440'), lin('#6b5a37'), lin('#a8925c')
    for q in range(8):
        R = np.random.default_rng(400 + q); riga = q // 2; T = Prato(); n = [170, 160, 120, 135][riga]; alto = [.34, .46, .60, .56][riga]; sec = [.22, .25, .5, .93][riga]
        for i in range(n):
            la = [.17, .16, .13, .14][riga]; x = R.normal(0, la); x = max(-2.3 * la, min(2.3 * la, x)); L = alto * R.uniform(.45, 1.0) * (1 - .8 * abs(x)); ang = math.pi / 2 - x * R.uniform(.5, 1.4) + R.normal(0, .13); se = R.random() < sec; a, b = (S0, S1) if se else (V0, V1); g = R.uniform(.75, 1.2); fine, af = filo(T, R, (x, 0, 0), ang, L, R.uniform(.0024, .0050) * [1.1, 1.1, .85, .9][riga], a * g * .62, (mischia(b, S1, .35 if R.random() < .3 else 0)) * g, R.uniform(.05, 1.25), z=R.normal(0, .05))
            if riga >= 2 and R.random() < (.30 if riga == 2 else .2):
                for j in range(14): f = j / 14; e = fine + np.array([math.cos(af), math.sin(af), 0]) * (f - .5) * .075; filo(T, R, e, af + R.choice([-1, 1]) * R.uniform(.2, .55), .018 * (1.15 - f), .0017, S0 * 1.1, S1, .1, 4)
        adatta(S, T, q % 2, riga * .5, alto=.5, m=.02)
def foglieT(S):  # foglie morte a terra: riquadri con il bordo rado
    for q in range(4):
        R = np.random.default_rng(500 + q); ox, oy = q % 2, q // 2; n = [330, 190, 430, 90][q]; T = Prato()
        for i in range(n):
            r = R.random() ** .62 * .44; a = R.uniform(0, 6.283); L = R.uniform(.026, .052); x, y = math.cos(a) * r, math.sin(a) * r; b = R.uniform(0, 6.283); secca(T, R, np.array([x, y, .004 + .0002 * i]), np.array([math.cos(b), math.sin(b), R.normal(0, .12)]), L, (R.normal(0, .22), R.normal(0, .22), 1), True)
        for i in range(12): a = R.uniform(0, 6.283); p = np.array([*R.uniform(-.36, .36, 2), .003]); l = R.uniform(.05, .2); tubo(T, [p, p + np.array([math.cos(a), math.sin(a), 0]) * l * .5 + [.004, .003, 0], p + np.array([math.cos(a), math.sin(a), 0]) * l], [.0022, .0018, .001], lin('#54453a'), 5)
        for vv, ff, cc in zip(T.v, T.f, T.c): S.v.append(vv + np.array([ox + .5, oy + .5, 0])); S.f.append(ff + S.n); S.c.append(cc)
        S.n += sum(len(x) for x in T.v)

# ---------------------------------------------------------------- scena e foto
class Nodi:
    def __init__(s, m): m.use_nodes = True; s.t = m.node_tree; s.t.nodes.clear()
    def n(s, tipo, **k):
        x = s.t.nodes.new('ShaderNode' + tipo)
        for a, b in k.items(): setattr(x, a, b)
        return x
    def metti(s, x, i):
        if isinstance(x, (int, float)): i.default_value = x
        elif isinstance(x, tuple): i.default_value = (*x, 1) if i.type == 'RGBA' else x
        else: s.t.links.new(x, i)
    def mate(s, op, a, b=0.): n = s.n('Math', operation=op); s.metti(a, n.inputs[0]); s.metti(b, n.inputs[1]); return n.outputs[0]
    def vet(s, op, a, b=(0, 0, 0)): n = s.n('VectorMath', operation=op); s.metti(a, n.inputs[0]); s.metti(b, n.inputs[1]); return n.outputs[0]
def materiale(nome, img=None, alfa=None, rilievo=None, scala=1., tinta=(1, 1, 1)):  # due passaggi: colore con ombra negli incavi, rilievo
    m = bpy.data.materials.new(nome); N = Nodi(m); out = N.n('OutputMaterial'); em = N.n('Emission'); tr = N.n('BsdfTransparent'); mix = N.n('MixShader'); ao = N.n('AmbientOcclusion', samples=12); ao.inputs['Distance'].default_value = .055 * scala; g = N.n('NewGeometry'); nor = g.outputs['Normal']
    if img:
        t = N.n('TexImage'); t.image = bpy.data.images.load(img, check_existing=True); col = N.vet('MULTIPLY', t.outputs[0], tinta)
        if rilievo: tn = N.n('TexImage'); tn.image = bpy.data.images.load(rilievo, check_existing=True); tn.image.colorspace_settings.name = 'Non-Color'; nm = N.n('NormalMap'); N.metti(tn.outputs[0], nm.inputs['Color']); nor = nm.outputs[0]
    else: a = N.n('VertexColor'); a.layer_name = 'tinta'; col = a.outputs[0]
    k = N.mate('ADD', N.mate('MULTIPLY', N.mate('POWER', ao.outputs['AO'], 1.25), .78), .22); v = N.n('VectorMath', operation='SCALE'); N.metti(col, v.inputs[0]); N.metti(k, v.inputs['Scale'])
    # il rovescio delle foglie: la normale guarda sempre chi fotografa
    s = N.n('SeparateXYZ'); N.metti(nor, s.inputs[0]); c = N.n('CombineXYZ'); segno = N.mate('SUBTRACT', N.mate('MULTIPLY', N.mate('GREATER_THAN', s.outputs[2], 0.), 2.), 1.)
    for i in range(3): N.metti(N.mate('ADD', N.mate('MULTIPLY', N.mate('MULTIPLY', s.outputs[i], segno), .5), .5), c.inputs[i])
    N.metti(tr.outputs[0], mix.inputs[1]); N.metti(em.outputs[0], mix.inputs[2]); N.metti(mix.outputs[0], out.inputs[0])
    if alfa: ta = N.n('TexImage'); ta.image = bpy.data.images.load(alfa, check_existing=True); ta.image.colorspace_settings.name = 'Non-Color'; N.metti(ta.outputs[0], mix.inputs[0])
    else: mix.inputs[0].default_value = 1.
    return m, (lambda p: N.metti(v.outputs[0] if p == 'col' else c.outputs[0], em.inputs[0]))
def scena():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = bpy.context.preferences.addons['cycles'].preferences
    try: cy.compute_device_type = 'METAL'; cy.get_devices(); [setattr(d, 'use', True) for d in cy.devices]; sc.cycles.device = 'GPU'
    except Exception as e: dico('niente GPU', e)
    w = bpy.data.worlds.new('m'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1); sc.render.film_transparent = True; sc.cycles.transparent_max_bounces = 48; sc.cycles.max_bounces = 0; sc.cycles.use_denoising = False; sc.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; sc.cycles.filter_width = 1.1
    sc.render.resolution_x = sc.render.resolution_y = LATO; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '8'; sc.render.dither_intensity = 0; return sc
def fotografa(sc, nome, mats, lato=2.):
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = lato; cam.location = (lato / 2, lato / 2, 10); cam.data.clip_end = 40
    for p, vt, camp in (('col', 'Standard', 64), ('nor', 'Raw', 32)):
        for _, scegli in mats: scegli(p)
        sc.view_settings.view_transform = vt; sc.cycles.samples = camp; sc.render.filepath = f'{FUORI}/{nome}_{p}.png'; bpy.ops.render.render(write_still=True)
    dico('carta', nome)
def importa(id):  # modello di Poly Haven con il ritaglio delle foglie
    prima = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}/{id}/modello.gltf'); return [o for o in bpy.data.objects if o not in prima and o.type == 'MESH']
def daPH(sc, posti, tinte={}):  # posti: (id, nodo, giro, ox, oy, largo, alto)
    mats = {}; L = {}; ogg = []
    for id in dict.fromkeys(p[0] for p in posti): L[id] = importa(id); T = f'{PH}/{id}/textures'; mats[id] = materiale(id, f'{T}/{id}_diff_1k.jpg', f'{T}/alfa.png' if os.path.exists(f'{T}/alfa.png') else None, f'{T}/{id}_nor_gl_1k.jpg', 1., tinte.get(id, (1, 1, 1)))
    for id, nodo, giro, ox, oy, la, al in posti:
        o = next(x for x in L[id] if x.name.startswith(nodo) and not x.name.startswith('_')); me = o.data.copy(); n = bpy.data.objects.new('_' + nodo, me); sc.collection.objects.link(n); me.transform(o.matrix_world); me.transform(Matrix.Rotation(giro, 4, 'Z')); me.transform(Matrix.Rotation(-math.pi / 2, 4, 'X')); v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); a, b = v.min(0), v.max(0); m = .012; piede = v[v[:, 1] < a[1] + (b[1] - a[1]) * .05][:, 0].mean()
        k = min(al * (1 - 2 * m) / (b[1] - a[1]), la * (.5 - m) / max(piede - a[0], b[0] - piede)); me.transform(Matrix.Translation((ox + la / 2, oy + m * al, 0)) @ Matrix.Scale(k, 4) @ Matrix.Translation((-piede, -a[1], -(a[2] + b[2]) / 2))); me.materials.clear(); me.materials.append(mats[id][0]); me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32)); ogg.append(n); dico('  ', nodo, 'scala', round(k, 2), 'triangoli', len(me.polygons))
    for l in L.values():
        for o in l: bpy.data.objects.remove(o)
    return list(mats.values())
def frasche(sc, id, nodi, tinta, quanti, semi):  # rami carichi: molti rametti di Poly Haven su un ramo solo, un riquadro per seme
    L = importa(id); T = f'{PH}/{id}/textures'; q = materiale(id, f'{T}/{id}_diff_1k.jpg', f'{T}/alfa.png', f'{T}/{id}_nor_gl_1k.jpg', 1., tinta); leg = materiale('legno'); base = {}; S = Prato()
    for n in nodi:
        o = next(x for x in L if x.name.startswith(n)); me = o.data.copy(); me.transform(o.matrix_world); me.transform(Matrix.Rotation(-math.pi / 2, 4, 'X')); v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); a, b = v.min(0), v.max(0); p = v[v[:, 1] < a[1] + (b[1] - a[1]) * .05].mean(0); me.transform(Matrix.Scale(1 / (b[1] - a[1]), 4) @ Matrix.Translation((-p[0], -a[1], -p[2]))); me.materials.clear(); me.materials.append(q[0]); me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32)); base[n] = me
    for i, seme in enumerate(semi):
        R = np.random.default_rng(seme); ox, oy = i % 2 + .5, i // 2 + .012; t = np.linspace(0, 1, 9); cu = R.normal(0, .05); asse = np.stack([ox + cu * np.sin(t * 3), oy + t * .74, 0 * t], 1); tubo(S, asse, .010 * (1 - .75 * t), lin('#5a4c3e'), 6)
        for j in range(quanti[i]):
            f = (j + .5) / quanti[i]; h = .10 + .64 * f; lato = 1 if j % 2 else -1; a = lato * mischia(1.15, .28, f) * R.uniform(.55, 1.15); l = mischia(.50, .34, f) * R.uniform(.85, 1.12); l = min(l, (.47 - .02) / max(.25, abs(math.sin(a)) + .22)); p = np.array([np.interp(h / .74, t, asse[:, 0]), oy + h, R.uniform(-.06, .06)]); l = min(l, (.972 - h) / max(.3, math.cos(a) + .10)); o = bpy.data.objects.new('r', base[nodi[R.integers(len(nodi))]]); sc.collection.objects.link(o); o.matrix_world = Matrix.Translation(p) @ Matrix.Rotation(-a, 4, 'Z') @ Matrix.Rotation(R.normal(0, .28), 4, 'X') @ Matrix.Rotation(R.uniform(0, 6.28), 4, 'Y') @ Matrix.Scale(l, 4)
    for o in L: bpy.data.objects.remove(o)
    me = S.maglia('assi'); o = bpy.data.objects.new('assi', me); sc.collection.objects.link(o); me.materials.append(leg[0]); return [q, leg]
def leccio(sc): return frasche(sc, 'searsia_lucida', ['searsia_lucida_g', 'searsia_lucida_f', 'searsia_lucida_e'], (.80, .86, .80), [15, 15, 11, 9], [601, 602, 603, 604])
def erbe(sc): return daPH(sc, [('nettle_plant', 'nettle_plant_tall_a', .3, 0, 0, .5, 1), ('nettle_plant', 'nettle_plant_tall_b', 1.4, .5, 0, .5, 1), ('nettle_plant', 'nettle_plant_medium_a', .0, 1, 0, .5, 1), ('periwinkle_plant', 'periwinkle_plant_02', .4, 1.5, 0, .5, 1), ('periwinkle_plant', 'periwinkle_plant_01', .0, 0, 1, 1, 1), ('dandelion_01', 'dandelion_01_a', .5, 1, 1, 1, .5), ('grass_medium_02', 'grass_medium_02_e', .4, 1, 1.5, .5, .5), ('celandine_01', 'celandine_01_c', .2, 1.5, 1.5, .5, .5)], {'nettle_plant': (.78, .80, .72), 'periwinkle_plant': (.75, .78, .72), 'dandelion_01': (.72, .76, .70), 'celandine_01': (.68, .72, .66)})
MIE = dict(rami=rami, conifere=conifere, edera=edera, erba=erba, foglieT=foglieT); LORO = dict(leccio=leccio, erbe=erbe)
if __name__ == '__main__':
    for n in ([*MIE, *LORO] if CHI == 'tutte' else CHI.split(',')):
        try:
            sc = scena()
            if n in MIE: S = Prato(); MIE[n](S); me = S.maglia(n); o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); q = materiale(n); me.materials.append(q[0]); dico(n, len(me.vertices), 'vertici', len(me.polygons), 'triangoli'); fotografa(sc, n, [q])
            else: fotografa(sc, n, LORO[n](sc))
        except Exception: import traceback; traceback.print_exc(); dico('ERRORE', n)
