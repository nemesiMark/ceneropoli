# Officina: le funzioni con cui esterni.py costruisce torrette, macerie, tende e arredi all'aperto. Si usa solo da li'.
# Un oggetto (Opera) e' fatto di tre maglie, una per livello di dettaglio. Le misure sono in metri, y in alto, il davanti e' +z.
import bpy, sys, os, math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon
import verde as V
from verde import Maglia, griglia, uni, ss, dico, SU, PH
BASE = '/tmp/cnp/esterni'; SIM = BASE + '/sim'; CARTE = BASE + '/carte'; [os.makedirs(c, exist_ok=True) for c in (SIM, CARTE)]
if len(V.arg) < 2: V.FUORI = BASE + '/modelli'; os.makedirs(V.FUORI, exist_ok=True)
METRI = dict(legno=1.1, assi=1., cemento=2.2, grezzo=1.5, ruggine=1.2, lamiera=1.3, terra=1.5, ghiaia=1.3, juta=.5, tela=.8, tiglio=.8, mimetica=2.4, plastica=1.)  # metri coperti da una ripetizione
NAT, ROSSO, COTTO, INTONACO, SCURA, MILITARE, SABBIA, BLU, NERO, BIANCO, VERDE, VERNICE, LEGNOS, MARMO, TERRAS, ARANCIO = range(16)  # tinte di js/strati.js
V.SUP.update(grezzo='granular_concrete', assi='wood_planks_grey', ruggine='rusty_metal_04', lamiera='worn_corrugated_iron', terra='dry_mud_field_001', ghiaia='gravel_concrete_03')
_T = np.random.default_rng(7).random((64, 64, 64))
def rum(P, f=1., o=3, s=0.):  # rumore liscio nello spazio, da -1 a 1
    P = np.asarray(P, float) * f + s * 13.7; t = np.zeros(P.shape[:-1]); a, n = 1., 0.
    for i in range(o):
        q = P * 2 ** i + 17.3 * i; k = np.floor(q).astype(int); w = q - k; w = w * w * (3 - 2 * w); k &= 63; j = (k + 1) & 63; (x, y, z), (X, Y, Z), (u, v, g) = (np.moveaxis(c, -1, 0) for c in (k, j, w))
        t += a * (((_T[x, y, z] * (1 - u) + _T[X, y, z] * u) * (1 - v) + (_T[x, Y, z] * (1 - u) + _T[X, Y, z] * u) * v) * (1 - g) + ((_T[x, y, Z] * (1 - u) + _T[X, y, Z] * u) * (1 - v) + (_T[x, Y, Z] * (1 - u) + _T[X, Y, Z] * u) * v) * g) * 2 - a; n += a; a *= .5
    return t / n
def giro(asse, a): c, s = math.cos(a), math.sin(a); return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[asse])

# ---------------------------------------------------------------- un oggetto: tre maglie, una per livello di dettaglio
_n = 40; DIR = np.array([(math.sqrt((i + .5) / _n) * math.cos(i * 2.39996), math.sqrt((i + .5) / _n) * math.sin(i * 2.39996), math.sqrt(1 - (i + .5) / _n)) for i in range(_n)])
def buio(W, F, lungo, terra):  # quanto cielo vede ogni vertice
    P = W[:, :3]; N = uni(W[:, 3:6]); _, ix, inv = np.unique(np.round(np.concatenate([P, N * .5], 1), 3), axis=0, return_index=True, return_inverse=True); b = BVHTree.FromPolygons(P.tolist(), F.tolist()); out = np.empty(len(ix)); h = np.where(np.abs(N[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]]); t1 = uni(np.cross(h, N)); t2 = np.cross(N, t1)
    for j, i in enumerate(ix):
        p = P[i] + N[i] * .007; dd = DIR @ np.stack([t1[i], t2[i], N[i]]); pv = Vector(p); s = 0.
        for d in dd.tolist():
            q = b.ray_cast(pv, d, lungo)[3]
            if q is not None: s += 1 - .75 * (q / lungo)
            elif terra and d[1] < -.02 and p[1] < -d[1] * lungo: s += terra * (1 + p[1] / d[1] / lungo)
        out[j] = max(0., 1 - s / _n)
    return out[inv.ravel()]
class Opera:
    def __init__(s, nome, seme, sog, lontano): s.nome = nome; s.nseme = seme * .37; s.R = np.random.default_rng(seme); s.M = [Maglia() for _ in range(3)]; s.info = dict(sog=list(sog), lontano=lontano, ogg=1)
    def metti(s, l, P, N, UV, strato, F, tinta=0, us=0., omb=1.): s.M[l].metti(P, N, UV, strato, F, omb, us, tinta / 255, 0.)
    def fine(s, lungo=1.1, terra=.6):
        liv = []
        for m in s.M:
            W, F = m.tutto(); a, b, c = (W[F[:, i], :3] for i in range(3)); g = np.cross(b - a, c - a); F = F[np.linalg.norm(g, axis=1) > 1e-9]; a, b, c = (W[F[:, i], :3] for i in range(3)); g = np.cross(b - a, c - a); giu = (g * W[F, 3:6].sum(1)).sum(1) < 0; F[giu] = F[giu][:, ::-1]
            o = buio(W, F, lungo, terra) * W[:, 9]; F = F[o[F].max(1) > .02]; W[:, 9] = o; us = np.unique(F); nu = np.zeros(len(W), int); nu[us] = np.arange(len(us)); liv.append((W[us], nu[F], m.strati))
        dico('  ', s.nome, [len(x[1]) for x in liv], 'da', liv[0][0][:, :3].min(0).round(2), 'a', liv[0][0][:, :3].max(0).round(2)); return liv, s.info

# ---------------------------------------------------------------- legno, tubi, lamiere
def tavola(o, a, b, larg, spess, su, strato='assi', tinta=0, sm=.005, storta=0., rotta=0., ultimo=2, us=.8, T=None):  # asse da a a b; su = verso della faccia larga; rotta = quanto e' scheggiata in fondo
    R = o.R; a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; L = np.linalg.norm(d); d = d / L; w = uni(np.cross(su, d)); n = np.cross(d, w); hw, hs = larg / 2, spess / 2; kb = R.integers(5); v0, u0, q, sc = R.random() * 3, R.random(), R.random(3) * 9, METRI[strato]
    for l in range(ultimo + 1):
        c = sm if l == 0 else 0.; m = (4 if storta > .012 else 2) if l == 0 and (storta or L > 1.6) else 1; kw = 6 if rotta and l == 0 else 1; x = np.linspace(-hw + c, hw - c, kw + 1); up, gi = np.stack([x, x * 0 + hs], 1), np.stack([x[::-1], x * 0 - hs], 1)
        lati = [(up, (0, 1), 0), (np.array([[hw, hs - c], [hw, -hs + c]]), (1, 0), 0), (gi, (0, -1), 0), (np.array([[-hw, -hs + c], [-hw, hs - c]]), (-1, 0), 0)]; tutti = []
        for i, (p, nn, _) in enumerate(lati):
            tutti.append((p, np.tile(nn, (len(p), 1)).astype(float), 0.))
            if c: p2, n2, _ = lati[(i + 1) % 4]; tutti.append((np.stack([p[-1], p2[0]]), np.array([nn, n2], float), us))
        t = np.linspace(0, 1, m + 1); peri = 0.
        def mondo(p, t):  # p nel piano della sezione
            tg = rotta * (.5 + .5 * rum(np.stack([p[:, 0] * 60 + q[0], p[:, 1] * 25, p[:, 0] * 0], 1), 1., 2)) if rotta else 0 * p[:, 0]; al = np.repeat(L * t, len(p)) - np.tile(tg, len(t)) * np.repeat(t, len(p)); an = (storta * 2.2 * math.sin(q[1])) * np.repeat(t - .5, len(p)); px, py = np.tile(p[:, 0], len(t)), np.tile(p[:, 1], len(t)); arco = storta * np.sin(math.pi * np.repeat(t, len(p))) * math.cos(q[2]); return a + d * al[:, None] + w * (px * np.cos(an) - py * np.sin(an))[:, None] + n * (px * np.sin(an) + py * np.cos(an) + arco)[:, None], al
        for i, (p, nn, u) in enumerate(tutti):
            X, al = mondo(p, t); dl = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); piatto = abs(nn[0][1]) > .5 and u == 0
            if strato == 'assi': uu = (kb + .5 + p[:, 0] / max(larg, .13) * .88) / 5 if abs(nn[0][1]) > .5 or u else (kb + .10 + (p[:, 1] + hs) / .2) / 5
            else: uu = u0 + (peri + dl) / sc
            peri += dl[-1]; N = (nn[:, :1] * w + nn[:, 1:] * n); UV = np.stack([np.tile(uu, m + 1), v0 + al / sc + (.41 if nn[0][1] < 0 else 0)], 1); U = np.zeros(len(X)) + u * (.35 + .65 * (rum(X, 7., 2) > -.25)) if u else 0.
            if T is not None: X = X @ T[0].T + T[1]; N = N @ T[0].T
            o.metti(l, X, np.tile(N, (m + 1, 1)), UV, strato, griglia(m + 1, len(p)), tinta, U)
        if l < 2:
            ct = np.concatenate([p[:-1] for p, _, _ in tutti]); k = len(ct)
            for e in (0, 1): X, al = mondo(np.concatenate([ct, [[0, 0]]]), np.array([float(e)])); i = np.arange(k); N = np.tile(d * (2 * e - 1), (k + 1, 1)); UV = np.stack([(kb + .5 + np.append(ct[:, 0], 0) / max(larg, .13) * .88) / 5 if strato == 'assi' else u0 + np.append(ct[:, 0], 0) / sc, v0 + np.append(ct[:, 1], 0) / sc], 1); X, N = (X @ T[0].T + T[1], N @ T[0].T) if T is not None else (X, N); o.metti(l, X, N, UV, strato, np.stack([i, (i + 1) % k, np.full(k, k)], 1), tinta, us * .5 if l == 0 else 0., .85)
def tondo(o, Q, r, strato='ruggine', tinta=0, k=(10, 6, 4), us=.0, tappi=True, ultimo=2, T=None):  # tubo o palo lungo i punti Q
    Q = np.asarray(Q, float); Q = Q if T is None else Q @ T[0].T + T[1]; r = np.broadcast_to(np.asarray(r, float), len(Q)); f = o.R.random() * 0
    for l in range(ultimo + 1):
        q = Q if l < 2 or len(Q) < 5 else Q[np.unique(np.linspace(0, len(Q) - 1, max(2, len(Q) // 3)).astype(int))]; rr = r if len(q) == len(Q) else np.interp(np.linspace(0, 1, len(q)), np.linspace(0, 1, len(Q)), r); M = o.M[l]; V.tubo(M, q, rr, k[l], strato, METRI[strato], 1., us, 0., None); A = M.v[-1]; A[:, 9] = 1; A[:, 11] = tinta / 255; A[:, 6:8] += [o.R.random(), o.R.random()]
        if tappi and l < 2:
            for e in (0, -1): t = uni(q[0] - q[1] if e == 0 else q[-1] - q[-2]); B = A[:k[l]] if e == 0 else A[-k[l] - 1:-1]; i = np.arange(k[l]); X = np.concatenate([B[:, :3], [q[e]]]); o.metti(l, X, np.tile(t, (len(X), 1)), np.concatenate([(B[:, :3] - q[e])[:, [0, 2]], [[0, 0]]]) + .3, strato, np.stack([i, (i + 1) % k[l], np.full(k[l], k[l])], 1), tinta, 0., .8)
def bullone(o, p, n, r=.014, h=.010, strato='ruggine', tinta=0):
    n = uni(n); t = uni(np.cross(n, [.3, .9, .2])); b = np.cross(n, t); a = np.arange(6) * math.pi / 3 + o.R.random(); g = t[None] * np.cos(a)[:, None] + b[None] * np.sin(a)[:, None]; P = np.concatenate([np.asarray(p) + g * r, np.asarray(p) + g * r * .82 + n * h]); i = np.arange(6); j = (i + 1) % 6; o.metti(0, P, np.concatenate([g, g * .5 + n]), np.concatenate([g[:, :2] * .02, g[:, :2] * .02]) + .4, strato, np.concatenate([np.stack([i, j, j + 6], 1), np.stack([i, j + 6, i + 6], 1), [[6, 7, 8], [6, 8, 9], [6, 9, 10], [6, 10, 11]]]), tinta, .5)
def lamiera(o, a, u, v, onde=None, tinta=0, strato='lamiera', curva=0., bordo=.0, T=None, onda=.009, righe=3):  # lamiera ondulata: a = angolo, u = verso delle onde (largo), v = verso della lunghezza
    a, u, v = (np.asarray(x, float) for x in (a, u, v)); lu, lv = np.linalg.norm(u), np.linalg.norm(v); n = uni(np.cross(v, u)); n = n if n[1] >= -1e-6 else -n; w = onde or max(3, int(round(lu / .076))); u0, v0, q = o.R.integers(17) / 17, o.R.random() * 2, o.R.random() * 9
    for l in range(3):
        k = [4 * w, 6, 1][l]; m = [righe, 2, 1][l]; s, t = np.meshgrid(np.linspace(0, 1, k + 1), np.linspace(0, 1, m + 1), indexing='ij'); f = s * w * 2 * math.pi; h = onda * np.cos(f) if l == 0 else 0 * f; P = a + u * s[..., None] + v * t[..., None]; pg = rum(np.stack([s * lu * 1.4 + q, t * lv * 1.4, 0 * s], -1), 1., 2) * bordo * (1 + 2 * np.abs(t - .5)) + curva * np.sin(math.pi * t); P = P + n * (h + pg)[..., None]; N = n + (uni(u) * (onda * np.sin(f) * w * 2 * math.pi / lu)[..., None] if l == 0 else 0); N = np.broadcast_to(N, P.shape); UV = np.stack([u0 + s * w / 17, v0 + t * lv / METRI[strato]], -1); X, N = P.reshape(-1, 3), N.reshape(-1, 3); X, N = (X, N) if T is None else (X @ T[0].T + T[1], N @ T[0].T); o.metti(l, X, N, UV.reshape(-1, 2), strato, griglia(k + 1, m + 1), tinta, .0)

# ---------------------------------------------------------------- stoffa simulata
def pulita(): bpy.ops.wm.read_factory_settings(use_empty=True)
def oggetto(nome, P, F): me = bpy.data.meshes.new(nome); me.from_pydata(np.asarray(P).tolist(), [], [list(map(int, f)) for f in F]); me.update(); ob = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(ob); return ob
def ostacolo(P, F, muovi=None, spesso=.004, attrito=12.):  # muovi: [(fotogramma, y), ...]
    ob = oggetto('urto', P, F); ob.modifiers.new('u', 'COLLISION'); c = ob.collision; c.thickness_outer = spesso; c.thickness_inner = .03; c.cloth_friction = attrito; c.damping = .5
    for f, y in muovi or []: ob.location = (0, y, 0); ob.keyframe_insert('location', frame=f)
    return ob
def piano(y, lato=3.): return np.array([[-lato, y, -lato], [-lato, y, lato], [lato, y, lato], [lato, y, -lato]]), [(0, 1, 2, 3)]
def palla(c, r, n=14):  # ellissoide che fa da ostacolo
    a, b = np.meshgrid(np.linspace(0, math.pi, n), np.linspace(0, 2 * math.pi, 2 * n, endpoint=False), indexing='ij'); P = np.stack([np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)], -1).reshape(-1, 3) * r + c; F = [(i * 2 * n + j, i * 2 * n + (j + 1) % (2 * n), (i + 1) * 2 * n + (j + 1) % (2 * n), (i + 1) * 2 * n + j) for i in range(n - 1) for j in range(2 * n)]; return P, F
def simula(nome, P, F, ostacoli, n=50, massa=.25, tesa=18., piega=.4, pressione=0., stringi=0., pin=None, riposo=None, gravita=-9.81, auto=True, qualita=7, smorza=1.):  # ostacoli: funzione che li crea, dopo che la scena e' pulita
    file = f'{SIM}/{nome}.npy'
    if os.path.exists(file): return np.load(file)
    pulita(); sc = bpy.context.scene; sc.gravity = (0, gravita, 0); sc.frame_start, sc.frame_end = 1, n; ostacoli(); ob = oggetto(nome, P, F)
    if riposo is not None: ob.shape_key_add(name='Basis'); k = ob.shape_key_add(name='riposo'); k.data.foreach_set('co', np.asarray(riposo, np.float32).ravel()); k.value = 0
    md = ob.modifiers.new('stoffa', 'CLOTH'); s = md.settings; s.quality = qualita; s.mass = massa; s.air_damping = smorza; s.tension_stiffness = s.compression_stiffness = tesa; s.shear_stiffness = tesa * .35; s.bending_stiffness = piega; s.tension_damping = s.compression_damping = 5; s.shrink_min = stringi
    if riposo is not None: s.rest_shape_key = k
    if pressione: s.use_pressure = True; s.uniform_pressure_force = pressione
    if pin is not None: vg = ob.vertex_groups.new(name='fermi'); [vg.add([int(i)], float(w), 'REPLACE') for i, w in (pin.items() if isinstance(pin, dict) else [(i, 1.) for i in pin])]; s.vertex_group_mass = 'fermi'
    c = md.collision_settings; c.use_collision = True; c.collision_quality = 3; c.distance_min = .004; c.use_self_collision = auto; c.self_distance_min = .004; md.point_cache.frame_start, md.point_cache.frame_end = 1, n
    for f in range(1, n + 1): sc.frame_set(f)
    m = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); Q = np.zeros(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', Q); Q = Q.reshape(-1, 3); np.save(file, Q); dico('   simulata', nome, 'da', Q.min(0).round(3), 'a', Q.max(0).round(3)); return Q

# sacco di sabbia: due rettangoli di juta cuciti sul bordo, gonfiati e schiacciati tra due piani
SU_, SV = 48, 32; SL, SW = .66, .38
def sacco(k):  # griglie dei due lati, (49, 33, 3)
    R = np.random.default_rng(300 + k); i, j = np.meshgrid(np.arange(SU_ + 1), np.arange(SV + 1), indexing='ij'); X, Z = (i / SU_ - .5) * SL, (j / SV - .5) * SW; b = (i == 0) | (i == SU_) | (j == 0) | (j == SV); gob = .012 * (1 - (2 * i / SU_ - 1) ** 4) * (1 - (2 * j / SV - 1) ** 4) * (1 + .5 * rum(np.stack([X * 9 + k * 7, 0 * X, Z * 9], -1), 1., 2)); A = np.stack([X, .10 + gob, Z], -1).reshape(-1, 3); B = np.stack([X, .10 - gob, Z], -1).reshape(-1, 3); idA = np.arange(A.shape[0]).reshape(SU_ + 1, SV + 1); idB = idA.copy(); lib = ~b; idB[lib] = len(A) + np.arange(lib.sum()); P = np.concatenate([A, B[lib.ravel()]])
    def facce(I, su): a, b_, c, d = I[:-1, :-1].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(), I[:-1, 1:].ravel(); return np.stack([a, d, c, b_] if su else [a, b_, c, d], 1)
    F = np.concatenate([facce(idA, True), facce(idB, False)])
    def urti():  # il piano di sopra scende storto, diverso per ogni sacco
        ostacolo(*piano(0.)); q, f = piano(0.); t = R.normal(0, .045, 2); q[:, 1] = q[:, 0] * t[0] + q[:, 2] * t[1]; ostacolo(q, [x[::-1] for x in f], [(1, .60), (14, .36), (34, .158 + .01 * (k % 3)), (60, .158 + .01 * (k % 3))])
    Q = simula(f'sacco{k}', P, F, urti, n=60, massa=.006, tesa=[6., 9., 5., 12.][k], piega=[.02, .06, .01, .10][k], pressione=[6., 9., 5., 12.][k], stringi=0., gravita=-6.); return Q[idA], Q[idB]
def base(n, m):  # matrice per passare da n punti a m campioni con curve cubiche, e la sua derivata
    t = (np.arange(m) + .5) / m * (n - 1); i = np.clip(np.floor(t).astype(int), 0, n - 2); f = t - i; W = np.zeros((m, n)); D = np.zeros((m, n)); w = [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f ** 2 + 4) / 6, (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) / 6, f ** 3 / 6]; d = [-(1 - f) ** 2 / 2, (9 * f ** 2 - 12 * f) / 6, (-9 * f ** 2 + 6 * f + 3) / 6, f ** 2 / 2]
    for k in range(4): j = np.clip(i + k - 1, 0, n - 1); np.add.at(W, (np.arange(m), j), w[k]); np.add.at(D, (np.arange(m), j), d[k])
    return W, D
def normali(G, verso=1): a = np.gradient(G, axis=0); b = np.gradient(G, axis=1); return uni(np.cross(b, a)) * verso
def sfoca(A, n):
    for _ in range(n): A = np.pad(A, [(1, 1), (1, 1)] + [(0, 0)] * (A.ndim - 2), 'edge'); A = (A[:-2] + 2 * A[1:-1] + A[2:]) / 4; A = (A[:, :-2] + 2 * A[:, 1:-1] + A[:, 2:]) / 4
    return A
def immagine(f, grigia=False): im = bpy.data.images.load(f); im.colorspace_settings.name = 'Non-Color'; a = np.zeros(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], 4)[::-1]; return a[..., 0] if grigia else a[..., :3]  # riga 0 in alto
def salva(f, A): h, w = A.shape[:2]; im = bpy.data.images.new('u', w, h, alpha=A.shape[2] == 4); im.colorspace_settings.name = 'Non-Color'; B = np.ones((h, w, 4), np.float32); B[..., :A.shape[2]] = np.clip(A[::-1], 0, 1); im.pixels.foreach_set(B.ravel()); im.filepath_raw = f; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)
def ripeti(im, U, Vv): h, w = im.shape[:2]; return im[(np.floor(Vv * h).astype(int)) % h, (np.floor(U * w).astype(int)) % w]
def pieghe(G, verso, passo, w, h):  # rilievo della stoffa fine rispetto alla maglia del gioco: (h, w, 3) e quanto un punto sta in un incavo
    n, m = G.shape[0], G.shape[1]; Wu, Du = base(n, w); Wv, Dv = base(m, h); f = lambda A, B, K: np.einsum('bj,ajk->bak', B, np.einsum('ai,ijk->ajk', A, K)); a, b = f(Du, Wv, G), f(Wu, Dv, G); nh = uni(np.cross(b, a)) * verso; N = sfoca(normali(G, verso), 2); L = G[::passo, ::passo]; Nl = uni(N[::passo, ::passo])
    def lin(K, w, h): t, s = (np.arange(w) + .5) / w * (K.shape[0] - 1), (np.arange(h) + .5) / h * (K.shape[1] - 1); i, j = np.minimum(t.astype(int), K.shape[0] - 2), np.minimum(s.astype(int), K.shape[1] - 2); p, q = (t - i)[None, :, None], (s - j)[:, None, None]; g = lambda x, y: np.swapaxes(K[x][:, y], 0, 1); return (g(i, j) * (1 - p) + g(i + 1, j) * p) * (1 - q) + (g(i, j + 1) * (1 - p) + g(i + 1, j + 1) * p) * q
    nl = uni(lin(Nl, w, h)); pl = lin(L, w, h); tu = np.gradient(pl, axis=1); tv = np.gradient(pl, axis=0); tu = uni(tu - nl * (tu * nl).sum(-1, keepdims=True)); tv = uni(tv - nl * (tv * nl).sum(-1, keepdims=True)); R = np.stack([(nh * tu).sum(-1), -(nh * tv).sum(-1), np.maximum(.15, (nh * nl).sum(-1))], -1); P = f(Wu, Wv, G); inc = ((sfoca(P, 14) - P) * nh).sum(-1); return uni(R), inc
def carteSacchi():  # foglio 1024: quattro sacchi, ognuno con sopra e sotto (512 x 256)
    J = f'{PH}/superfici/hessian_230/'; col, ril = immagine(J + 'diff.jpg'), immagine(J + 'nor.jpg'); C = np.zeros((1024, 1024, 3)); N = np.zeros((1024, 1024, 3)); w, h = 512, 256
    for k in range(4):
        for lato, (G, verso) in enumerate(zip(sacco(k), (1, -1))):
            n, inc = pieghe(G, verso, 4, w, h); x, y = np.meshgrid((np.arange(w) + .5) / w, (np.arange(h) + .5) / h); m = np.stack([x * SL, y * SW, 0 * x + k * 3 + lato], -1); U, Z = x * SL / .30 + k * .37, y * SW / .30 + lato * .21; t = ripeti(col, U, Z); r = ripeti(ril, U, Z) * 2 - 1; bordo = np.minimum(np.minimum(x, 1 - x) * SL, np.minimum(y, 1 - y) * SW); mac = rum(m, 7., 4, k); mac2 = rum(m, 2.6, 3, k + 9); c = t * (1.02 + .22 * mac)[..., None]; c = c * (1 - .42 * ss(.05, .55, mac2)[..., None] * [.75, .95, 1.15]); c = c * (1 - np.clip(inc * 95, -.28, .62))[..., None]
            cuc = np.abs(bordo - .021) < .0022; punto = np.sin((x * SL if True else y) * 700) > -.2; punto2 = np.sin(y * SW * 700) > -.2; vert = np.minimum(x, 1 - x) * SL < np.minimum(y, 1 - y) * SW; c[cuc & np.where(vert, punto2, punto)] = [.70, .64, .50]; c = c * (.62 + .38 * ss(0, .016, bordo))[..., None]; solco = np.exp(-((bordo - .021) / .004) ** 2); n[..., 2] += 0; n = uni(np.stack([n[..., 0] + r[..., 0] * .75, n[..., 1] + r[..., 1] * .75, n[..., 2]], -1)); n[..., :2] *= (1 + .5 * solco)[..., None]; n = uni(n); X, Y = lato * w, k * h; C[Y:Y + h, X:X + w] = c; N[Y:Y + h, X:X + w] = n * .5 + .5
    salva(CARTE + '/sacchi_col.png', C); salva(CARTE + '/sacchi_nor.png', N); dico('carta sacchi')
_S = {}
def mettiSacco(o, R3, p, k=None, tinta=0, sotto=None, scala=1., cede=1.):  # R3 = orientamento, p = centro in basso; sotto = quote gia' occupate, per farlo adagiare
    k = o.R.integers(4) if k is None else k
    if k not in _S: _S[k] = sacco(k)
    g2 = o.R.random() < .5; g3 = o.R.random() < .5; griglie = []
    for A in _S[k]: B = A * [(-1 if g2 else 1), 1, (-1 if g3 else 1)] * scala; griglie.append(B @ R3.T + p)
    if sotto is not None:  # il fondo segue quello che trova, il sopra lo segue in parte
        G = griglie[1]; q = np.array([[sotto(x, z, y + .12) for x, y, z in r] for r in G[::4, ::4]]); d = np.clip(q - G[::4, ::4, 1], -.07, .05); d = sfoca(d[..., None], 2)[..., 0]; W = [np.stack([np.interp(np.arange(SU_ + 1), np.arange(0, SU_ + 1, 4), c) for c in d.T], 1)]; D = np.stack([np.interp(np.arange(SV + 1), np.arange(0, SV + 1, 4), r) for r in W[0]]) * cede; griglie[1] = G + D[..., None] * SU; griglie[0] = griglie[0] + D[..., None] * SU * .8
    vers = (-1 if g2 != g3 else 1)
    for l, ps in enumerate((4, 8, 16)):
        for lato, G in enumerate(griglie):
            N = sfoca(normali(G, (1 if lato == 0 else -1) * vers), 2)[::ps, ::ps]; Q = G[::ps, ::ps]; n, m = Q.shape[:2]; u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij'); e = .003; UV = np.stack([(lato + e + u * (1 - 2 * e)) * .5, (k + 2 * e + v * (1 - 4 * e)) * .25], -1); o.metti(l, Q.reshape(-1, 3), N.reshape(-1, 3), UV.reshape(-1, 2), 'sacchi', griglia(n, m), tinta, 0.)
    return griglie
class Quote:  # altezza di cio' che c'e' gia': i sacchi nuovi ci si adagiano
    def __init__(s, base=0.): s.P = []; s.F = []; s.n = 0; s.b = None; s.base = base
    def agg(s, G): Q = G[::4, ::4]; n, m = Q.shape[:2]; s.P += Q.reshape(-1, 3).tolist(); s.F += (griglia(n, m) + s.n).tolist(); s.n += n * m; s.b = None
    def __call__(s, x, z, da):
        if not s.F: return s.base
        if s.b is None: s.b = BVHTree.FromPolygons(s.P, s.F)
        h = s.b.ray_cast(Vector((x, da, z)), Vector((0, -1, 0)), 3.)[0]; return s.base if h is None else max(s.base, h[1])
def appoggia(o, Q, x, z, yaw, inc=0., cede=1., k=None, tinta=0):  # posa un sacco su quello che c'e' sotto
    c, s = math.cos(yaw), math.sin(yaw); h = [Q(x + a * c + b * s, z - a * s + b * c, Q.base + 2.5) for a in (-.22, 0, .22) for b in (-.10, 0, .10)]; y = float(np.percentile(h, 62)); pend = np.polyfit([-.22, 0, .22], [np.mean(h[i * 3:i * 3 + 3]) for i in range(3)], 1)[0]; G = mettiSacco(o, giro('y', yaw) @ giro('z', math.atan(np.clip(pend, -.35, .35)) + inc), np.array([x, y - .004, z]), k, tinta, Q, 1., cede); Q.agg(G[0]); return G
def panno(o, G, du, dv, strato='tela', tinta=0, passi=(2, 4, 8), bordo=0., buchi=None, sfuma=1):  # griglia simulata: G (n, m, 3), du e dv distanza a riposo tra i punti
    u0, v0 = o.R.random(2); N = sfoca(normali(G), sfuma); N = N if N[..., 1].mean() > -.05 else -N; n, m = G.shape[:2]
    for l, p in enumerate(passi): i, j = np.unique(np.append(np.arange(0, n, p), n - 1)), np.unique(np.append(np.arange(0, m, p), m - 1)); Q = G[i][:, j]; F = griglia(len(i), len(j)); UV = np.stack(np.broadcast_arrays((u0 + i * du / METRI[strato])[:, None], (v0 + j * dv / METRI[strato])[None]), -1); F = F if buchi is None else F[~buchi(Q.reshape(-1, 3)[F].mean(1), l)]; o.metti(l, Q.reshape(-1, 3), N[i][:, j].reshape(-1, 3), UV.reshape(-1, 2), strato, F, tinta, 0.)
def tornio(o, prof, k=(20, 10, 6), strato='cemento', tinta=0, T=None, scala=None, us=None, rumore=0., f=3., fughe=None, largaf=.007):  # solido di rotazione: prof = [(raggio, y, spigolo vivo?), ...]; fughe = angoli dei giunti tra le pietre
    A, u0, q = METRI[strato] if scala is None else scala, o.R.random(), o.R.random() * 9; p = np.array([x[:2] for x in prof], float); viv = [len(x) > 2 and x[2] for x in prof]; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); gr = []; g = [0]
    for i in range(1, len(p)):
        g.append(i)
        if viv[i] or i == len(p) - 1: gr.append(g); g = [i]
    for l in range(3):
        n = k[l]; an = np.linspace(0, 2 * math.pi, n + 1); E = 0 * an; giri = max(1, round(2 * math.pi * p[:, 0].max() / A)); mis = 2 * math.pi * p[:, 0].max() / giri  # stessa misura in giro e in altezza: niente strisce
        if fughe is not None and l == 0: w = largaf / p[:, 0].max(); an = np.concatenate([an] + [[q - 1.5 * w, q - .5 * w, q + .5 * w, q + 1.5 * w] for q in fughe]); E = np.concatenate([E] + [[0, 1, 1, 0]] * len(fughe)); q = np.argsort(an, kind='stable'); an, E = an[q], E[q]; n = len(an) - 1
        for g in gr:
            if l == 2 and len(g) > 3: g = g[::2] + ([g[-1]] if g[-1] not in g[::2] else [])
            r, y = p[g, 0], p[g, 1]; d = np.gradient(np.stack([r, y], 1), axis=0); X = np.stack([r[:, None] * np.cos(an), np.broadcast_to(y[:, None], (len(g), n + 1)), r[:, None] * np.sin(an)], -1); N = np.stack([d[:, 1:] * np.cos(an), np.broadcast_to(-d[:, :1], (len(g), n + 1)), d[:, 1:] * np.sin(an)], -1); N = uni(N)
            if (N * np.stack([np.cos(an), 0 * an, np.sin(an)], -1)).sum() < 0 and d[:, 1].mean() < 0 and False: N = -N
            if rumore: e = rum(X, f, 3, o.nseme) * rumore; X = X + N * e[..., None]; X[:, -1] = X[:, 0]
            X = X - N * (E * largaf * 1.3)[None, :, None]
            UV = np.stack(np.broadcast_arrays((u0 + an / 2 / math.pi * giri)[None], (-L[g] / mis)[:, None]), -1); U = np.zeros(X.shape[:2]); X2, N2 = X.reshape(-1, 3), N.reshape(-1, 3); X2, N2 = (X2, N2) if T is None else (X2 @ T[0].T + T[1], N2 @ T[0].T); o.metti(l, X2, N2, UV.reshape(-1, 2), strato, griglia(len(g), n + 1), tinta, U.ravel(), np.broadcast_to(1 - .62 * E, X.shape[:2]).ravel())
def cassa(o, c, m, yaw, tinta=0, strato='assi', y0=0.):  # cassetta di assi
    T = (giro('y', yaw), np.asarray(c, float)); a, h, b = m[0] / 2, m[1], m[2] / 2; q = h / 2
    for i in range(2): y = q * (i + .5)
    for i in range(2):
        for s in (-1, 1): tavola(o, (-a, q * (i + .5), s * (b - .01)), (a, q * (i + .5), s * (b - .01)), q - .006, .018, (0, 0, s), strato, tinta, .003, ultimo=1, T=T); tavola(o, (s * (a - .01), q * (i + .5), -b + .02), (s * (a - .01), q * (i + .5), b - .02), q - .006, .018, (s, 0, 0), strato, tinta, .003, ultimo=1, T=T)
    for i in range(3): w = 2 * b / 3; tavola(o, (-a - .006, h + .009, -b + w * (i + .5)), (a + .006, h + .009, -b + w * (i + .5)), w - .006, .018, SU, strato, tinta, .003, ultimo=1, T=T)
    for s in (-1, 1): tavola(o, (s * a * .62, h * .5, b + .006), (s * a * .62, h * .5 + .001, b + .03), .05, h * .96, (0, 1, 0), strato, tinta, .003, ultimo=0, T=T)
def scritta(o, testo, a, u, v, n, tinta=NERO, s=.032):  # lettere a stampo fatte di tratti: a = angolo in basso a sinistra, u e v = larghezza e altezza di una lettera
    T = dict(A=[((0, 0), (.42, 1)), ((.58, 1), (1, 0)), ((.24, .34), (.76, .34))], L=[((.1, 0), (.1, 1)), ((.24, .06), (.95, .06))], T=[((.5, 0), (.5, .84)), ((.02, .94), (.98, .94))]); a, u, v, n = (np.asarray(x, float) for x in (a, u, v, n))
    for i, c in enumerate(testo):
        for p, q in T[c]: tavola(o, a + u * (i * 1.28 + p[0]) + v * p[1], a + u * (i * 1.28 + q[0]) + v * q[1], s, .003, n, 'cemento', tinta, 0., ultimo=1, us=0.)

# ---------------------------------------------------------------- cemento spezzato, mattoni, sassi, terra
def compone(A, B): return A[0] @ B[0], A[0] @ np.asarray(B[1], float) + A[1]  # prima B, poi A
def posa(x=0., y=0., z=0., yaw=0., inc=0., rol=0.): return giro('y', yaw) @ giro('x', inc) @ giro('z', rol), np.array([x, y, z], float)
def porta(T, X, N): return (X, N) if T is None else (X @ T[0].T + T[1], N @ T[0].T)
def triangoli(P): return np.array(tessellate_polygon([[Vector((float(a), float(b), 0)) for a, b in P]]), int).reshape(-1, 3)
def frammento(R, a, b, n=7, irr=.18): t = (np.arange(n) + R.uniform(-.28, .28, n)) / n * 2 * math.pi; r = 1 + R.uniform(-irr, irr, n); return np.stack([np.cos(t) * r * a, np.sin(t) * r * b], 1)
def lastra(o, C, h, rotti=True, T=None, strato='cemento', tinta=0, lato='ghiaia', tl=0, ruv=.05, ferri=0., passo=(.06, .17, .6), ultimo=2, us=.8, sotto=True, lungo=(.05, .36), smusso=.022):  # lastra con contorno C (x, z) e spessore h; rotti = quali lati sono spezzati; ferri = distanza tra i tondini che spuntano dai lati rotti
    C = np.asarray(C, float); D = np.roll(C, -1, 0); rotti = [float(rotti)] * len(C) if np.isscalar(rotti) else [float(x) for x in rotti]; R = o.R
    if (C[:, 0] * D[:, 1] - D[:, 0] * C[:, 1]).sum() < 0: C = C[::-1].copy(); rotti = rotti[::-1][1:] + rotti[::-1][:1]; D = np.roll(C, -1, 0)
    q, u0, g = R.random() * 9, R.random(2), R.random() * 6.28; sc, sl = METRI[strato], METRI[lato]; n = len(C); NF = uni(np.stack([(D - C)[:, 1], -(D - C)[:, 0]], 1)); LU = np.linalg.norm(D - C, axis=1); uvp = lambda X: u0 + np.stack([X[:, 0] * math.cos(g) - X[:, 2] * math.sin(g), X[:, 0] * math.sin(g) + X[:, 2] * math.cos(g)], 1) / sc
    for l in range(ultimo + 1):
        p, nf, rt, rs, di = [], [], [], [], []
        for i in range(n):
            k = max(1, int(round(LU[i] / (passo[l] * (1 if rotti[i] else 4))))); t = np.arange(k) / k; w = np.tile(NF[i], (k, 1)); w[0] = uni(NF[i] + NF[i - 1]); r = np.full(k, rotti[i]); r[0] = min(rotti[i], rotti[i - 1]); p.append(C[i] + (D[i] - C[i]) * t[:, None]); nf.append(w); rt.append(r); rs.append(np.full(k, rotti[i] > 0)); di.append(np.full(k, i))
        p, nf, rt, rs, di = (np.concatenate(x) for x in (p, nf, rt, rs, di)); k = len(p); m = (4, 2, 1)[l]; y = np.linspace(h, 0, m + 1); nf3 = np.stack([nf[:, 0], 0 * rt, nf[:, 1]], -1)
        X = np.stack([np.broadcast_to(p[:, 0], (m + 1, k)), np.broadcast_to(y[:, None], (m + 1, k)), np.broadcast_to(p[:, 1], (m + 1, k))], -1); X = X + (rt * ruv * (1.7 * rum(X, 3.4, 3, q) - .35) - (1 - rt) * .02 * ss(.15, .55, rum(X, 2.6, 2, q + 4)) * np.abs(2 * X[..., 1] / h - 1) ** 2)[..., None] * nf3
        G = np.concatenate([X, X[:, :1]], 1); a = np.concatenate([G[:, 1:2] - G[:, -2:-1], G[:, 2:] - G[:, :-2], G[:, 1:2] - G[:, -2:-1]], 1); N = uni(np.cross(a, np.gradient(G, axis=0))); N = N * (np.sign((N[:, :k] * nf3).sum()) or 1); al = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G[0], axis=0), axis=1))]); F = griglia(m + 1, k + 1); col = F[:, 0] % (k + 1)
        if rs.any(): UV = np.stack(np.broadcast_arrays((u0[0] + al / sl)[None], (u0[1] + y / sl)[:, None]), -1); o.metti(l, *porta(T, G.reshape(-1, 3), N.reshape(-1, 3)), UV.reshape(-1, 2), lato, F[rs[col]], tl)
        UV = np.stack(np.broadcast_arrays((u0[1] + al / sc)[None], (u0[0] + y / sc)[:, None]), -1).reshape(-1, 2)
        for i in range(n):
            if not rotti[i]: o.metti(l, *porta(T, G.reshape(-1, 3), np.tile([NF[i][0], 0, NF[i][1]], ((m + 1) * (k + 1), 1))), UV, strato, F[di[col] == i], tinta)
        r = X[0]
        if l == 0 and us: r1 = r - nf3 * (smusso * (.6 + .8 * R.random(k)))[:, None]; E, E1 = np.concatenate([r, r[:1]]), np.concatenate([r1, r1[:1]]); P = np.concatenate([E, E1]); n3 = np.concatenate([nf3, nf3[:1]]); o.metti(l, *porta(T, P, np.concatenate([SU + n3 * .7, np.tile(SU, (k + 1, 1))])), uvp(P), strato, griglia(2, k + 1), tinta, np.concatenate([np.full(k + 1, us), np.zeros(k + 1)])); r = r1
        o.metti(l, *porta(T, r, np.tile(SU, (k, 1)).astype(float)), uvp(r), strato, triangoli(r[:, [0, 2]]), tinta)
        if sotto and l < 2: r = X[-1]; o.metti(l, *porta(T, r, np.tile(-SU, (k, 1)).astype(float)), uvp(r), strato, triangoli(r[:, [0, 2]]), tinta)
    for i in range(n if ferri else 0):
        for t in np.arange(ferri * .5, LU[i], ferri) if rotti[i] else []:
            if R.random() < .2: continue
            c = C[i] + (D[i] - C[i]) * np.clip(t / LU[i] + R.normal(0, .02), .04, .96); d = np.array([NF[i][0], 0, NF[i][1]]); Q = [np.array([c[0], h * (.28 if R.random() < .7 else .74), c[1]]) - d * .12]; L = R.uniform(*lungo) + .12; b = R.normal(0, .34, 3) * [1, 1.2, 1]; e = d.copy()
            for j in range(5): e = uni(e + (b if j else 0) * (L / .35)); Q.append(Q[-1] + e * L / 5)
            tondo(o, Q, .0065, 'ruggine', NAT, k=(6, 4, 3), ultimo=1, T=T)
_LA = [(k, s, a, b) for k in range(3) for s in (-1, 1) for a, b in [((k + 1) % 3, (k + 2) % 3)]]
def blocco(o, m, T, sm=.005, strato='grezzo', tinta=0, us=.8, mosso=.002, ultimo=2, rotto=0.):  # parallelepipedo smussato: mattoni, cordoli, pietre squadrate; rotto = quanto e' scheggiato il lato +x
    R = o.R; A = np.asarray(m, float) / 2; J = R.normal(0, mosso, (2, 2, 2, 3)); u0 = R.random((3, 2)); sc = METRI[strato]
    if rotto: J[1] += R.uniform(-1, .3, (2, 2, 3)) * rotto * [1, .25, .25]
    for l in range(ultimo + 1):
        s = sm if l == 0 else 0.; V8 = {}
        def pt(k, c): q = np.array([(1 if c[e] else -1) * (A[e] - (0 if e == k else s)) for e in range(3)]); return q + J[c]
        def uv(k, P): a, b = [e for e in range(3) if e != k]; return u0[k] + P[:, [a, b]] / sc
        for k, v, a, b in _LA:
            if l == 2 and k == 1 and v < 0: continue
            cc = []
            for i, j in ((0, 0), (1, 0), (1, 1), (0, 1)): c = [0, 0, 0]; c[k] = (v + 1) // 2; c[a] = i; c[b] = j; cc.append(tuple(c))
            P = np.array([pt(k, c) for c in cc]); n = np.zeros(3); n[k] = v
            if rotto and k == 0 and v > 0 and l < 2: P = np.concatenate([P, [P.mean(0) + [R.uniform(-.3, .6) * rotto, 0, 0]]]); F = [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]]; o.metti(l, *porta(T, P, np.tile(n, (5, 1)) + R.normal(0, .35, (5, 3))), uv(k, P), strato, F, tinta)
            else: o.metti(l, *porta(T, P, np.tile(n, (4, 1))), uv(k, P), strato, [[0, 1, 2], [0, 2, 3]], tinta)
        if not s: continue
        for e in range(3):  # spigoli lungo l'asse e, poi angoli
            a, b = (e + 1) % 3, (e + 2) % 3
            for i in (0, 1):
                for j in (0, 1): c0, c1 = [0, 0, 0], [0, 0, 0]; c0[a] = c1[a] = i; c0[b] = c1[b] = j; c1[e] = 1; c0, c1 = tuple(c0), tuple(c1); P = np.array([pt(a, c0), pt(a, c1), pt(b, c1), pt(b, c0)]); N = np.zeros((4, 3)); N[:2, a] = 2 * i - 1; N[2:, b] = 2 * j - 1; o.metti(0, *porta(T, P, N), uv(a, P), strato, [[0, 1, 2], [0, 2, 3]], tinta, us)
        for c in np.ndindex(2, 2, 2): P = np.array([pt(k, c) for k in range(3)]); N = np.diag(np.array(c) * 2. - 1); o.metti(0, *porta(T, P, N), uv(0, P), strato, [[0, 1, 2]], tinta, us)
_f = (1 + 5 ** .5) / 2; _ICO = uni(np.array([(-1, _f, 0), (1, _f, 0), (-1, -_f, 0), (1, -_f, 0), (0, -1, _f), (0, 1, _f), (0, -1, -_f), (0, 1, -_f), (_f, 0, -1), (_f, 0, 1), (-_f, 0, -1), (-_f, 0, 1)])); _ICF = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]); _OTT = np.array([(1., 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]); _OTF = np.array([(2, 4, 0), (2, 0, 5), (2, 5, 1), (2, 1, 4), (3, 0, 4), (3, 5, 0), (3, 1, 5), (3, 4, 1)])
def sasso(o, p, r, strato='ghiaia', tinta=0, ultimo=1, piatto=.7, vivo=.6):  # scheggia di pietra o zolla; vivo = quanto le facce restano piane
    R = o.R; G = giro('y', R.random() * 6.28) @ giro('x', R.normal(0, .5)); u0 = R.random(2); V0, F0 = (_ICO, _ICF) if r > .035 else (_OTT, _OTF); K = R.uniform(.62, 1.2, len(V0)); S = r * np.array([R.uniform(.8, 1.35), piatto * R.uniform(.7, 1.2), R.uniform(.7, 1.1)])
    for l in range(ultimo + 1):
        v, f, k = (V0, F0, K) if l == 0 else (_OTT, _OTF, np.full(6, .95)); X = (v * k[:, None] * S) @ G.T + p; T3 = X[f]; n = uni(np.cross(T3[:, 1] - T3[:, 0], T3[:, 2] - T3[:, 0])); n *= np.sign((n * (T3.mean(1) - p)).sum(1, keepdims=True)); N = uni(np.repeat(n[:, None], 3, 1) * vivo + uni(T3 - p) * (1 - vivo)); o.metti(l, T3.reshape(-1, 3), N.reshape(-1, 3), u0 + (T3.reshape(-1, 3) - p)[:, [0, 2]] / METRI[strato] + (T3.reshape(-1, 3) - p)[:, [1, 1]] / METRI[strato] * [.7, .4], strato, np.arange(len(f) * 3).reshape(-1, 3), tinta)
def cumulo(o, alt, x0, z0, x1, z1, passi=(.07, .18, .5), strato='terra', tinta=0, soglia=-.02, T=None, us=0.):  # superficie di terra o calcinacci: alt(x, z) = altezza; dove scende sotto la soglia non c'e' niente
    u0 = o.R.random(2)
    for l, p in enumerate(passi):
        x, z = np.linspace(x0, x1, max(2, round((x1 - x0) / p) + 1)), np.linspace(z0, z1, max(2, round((z1 - z0) / p) + 1)); X, Z = np.meshgrid(x, z, indexing='ij'); Y = alt(X, Z); e = .03; N = uni(np.stack([(alt(X - e, Z) - alt(X + e, Z)) / 2 / e, 1 + 0 * X, (alt(X, Z - e) - alt(X, Z + e)) / 2 / e], -1)); P = np.stack([X, np.maximum(Y, soglia), Z], -1); F = griglia(len(x), len(z)); F = F[(Y.ravel()[F] > soglia).any(1)]; o.metti(l, *porta(T, P.reshape(-1, 3), N.reshape(-1, 3)), u0 + np.stack([X, Z], -1).reshape(-1, 2) / METRI[strato] + Y.reshape(-1, 1) * .5, strato, F, tinta, us)
def foglie(o, P, L=(.05, .10), riqs=V.FOGLIE, N=None, ultimo=0):  # foglie morte cadute in P
    for p in P: r = riqs[o.R.integers(len(riqs))]; a = o.R.random() * 6.28; l = o.R.uniform(*L); [V.carta(o.M[k], np.asarray(p) + SU * o.R.uniform(.004, .014), (math.cos(a), o.R.normal(0, .12), math.sin(a)), SU + o.R.normal(0, .18, 3) if N is None else N, l, l, r, 1, .12, .3, (0, 0), 0., .25) for k in range(ultimo + 1)]
def filo(o, a, b, r=.006, cade=.06, strato='juta', tinta=0, k=(6, 3, 3), ultimo=1, n=7): a, b = np.asarray(a, float), np.asarray(b, float); t = np.linspace(0, 1, n); tondo(o, a + (b - a) * t[:, None] - SU * (cade * 4 * t * (1 - t))[:, None], r, strato, tinta, k=k, ultimo=ultimo, tappi=False)

# ---------------------------------------------------------------- teli: strisce colorate, due facce, toppe
def telo(o, G, du, dv, strato='tela', tinta=0, passi=(2, 4, 8), buchi=None, sfuma=1, strisce=None, doppio=False, alto=None, uv0=None, T=None, omb=1.):  # come panno; strisce = [(da, a, tinta), ...] in colonne; doppio = faccia interna con la sua ombra; alto = verso della faccia fuori
    u0, v0 = o.R.random(2) if uv0 is None else uv0; N = sfoca(normali(G), sfuma); a = np.asarray(SU if alto is None else alto, float); N = N * (np.sign((N * a).sum(-1).mean()) or 1); n, m = G.shape[:2]
    for l, p in enumerate(passi):
        for i0, i1, t in strisce or [(0, n - 1, tinta)]:
            i, j = np.unique(np.append(np.arange(i0, i1, p), i1)), np.unique(np.append(np.arange(0, m, p), m - 1)); Q, q = G[i][:, j], N[i][:, j]; F = griglia(len(i), len(j)); F = F if buchi is None else F[~buchi(np.stack([np.repeat(i, len(j)), np.tile(j, len(i))], 1)[F].mean(1), l)]; UV = np.stack(np.broadcast_arrays((u0 + i * du / METRI[strato])[:, None], (v0 + j * dv / METRI[strato])[None]), -1).reshape(-1, 2)
            o.metti(l, *porta(T, Q.reshape(-1, 3), q.reshape(-1, 3)), UV, strato, F, t, 0., omb)
            if doppio: o.metti(l, *porta(T, (Q - q * .004).reshape(-1, 3), -q.reshape(-1, 3)), UV + .37, strato, F, t, 0., omb)
def sulTelo(G, S): i, j = np.clip(S[:, 0], 0, G.shape[0] - 1.001), np.clip(S[:, 1], 0, G.shape[1] - 1.001); a, b = i.astype(int), j.astype(int); f, g = (i - a)[:, None], (j - b)[:, None]; return (G[a, b] * (1 - f) + G[a + 1, b] * f) * (1 - g) + (G[a, b + 1] * (1 - f) + G[a + 1, b + 1] * f) * g
def toppa(o, G, S, F, strato='tela', tinta=0, alza=.005, alto=None, ultimo=2, scala=.1):  # disegno cucito su un telo: S = punti in passi della griglia
    N = sfoca(normali(G), 1); N = N * (np.sign((N * np.asarray(SU if alto is None else alto, float)).sum(-1).mean()) or 1); S = np.asarray(S, float); P, n = sulTelo(G, S), uni(sulTelo(N, S)); [o.metti(l, P + n * alza, n, S * scala / METRI[strato], strato, F, tinta) for l in range(ultimo + 1)]
def disco(c, r, n=20, giri=3): a = np.linspace(0, 2 * math.pi, n + 1); q = np.linspace(0, 1, giri + 1); return np.stack([c[0] + np.outer(q, np.cos(a)) * r[0], c[1] + np.outer(q, np.sin(a)) * r[1]], -1).reshape(-1, 2), griglia(giri + 1, n + 1)
def riquadro(c, m, n=(5, 5)): x, z = np.meshgrid(np.linspace(-1, 1, n[0]), np.linspace(-1, 1, n[1]), indexing='ij'); return np.stack([c[0] + x * m[0], c[1] + z * m[1]], -1).reshape(-1, 2), griglia(*n)
def asta(a, b, r=.03, n=8):  # tubo che fa da ostacolo alla stoffa
    a, b = np.asarray(a, float), np.asarray(b, float); t = uni(b - a); u = uni(np.cross(t, [.31, .2, .93] if abs(t[1]) > .5 else SU)); w = np.cross(t, u); g = np.arange(n) / n * 2 * math.pi; c = u * np.cos(g)[:, None] * r + w * np.sin(g)[:, None] * r; return np.concatenate([a + c, b + c]), [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
def quadri(n, m): i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij'); a = (i * m + j).ravel(); return np.stack([a, a + m, a + m + 1, a + 1], 1)
def stendi(nome, G, ostacoli, pin, riposo=None, **k): n, m = G.shape[:2]; Q = simula(nome, G.reshape(-1, 3), quadri(n, m), ostacoli, pin=pin, riposo=None if riposo is None else riposo.reshape(-1, 3), **k); return Q.reshape(n, m, 3)
def vicini(G, P): A = G.reshape(-1, 3); return [int(np.linalg.norm(A - p, axis=1).argmin()) for p in np.asarray(P, float)]
def giunto(o, p, a, b, tinta=0):  # morsetto da ponteggio tra due tubi con direzioni a e b
    a, b = uni(a), uni(b); n = uni(np.cross(a, b)); p = np.asarray(p, float); tondo(o, [p - a * .026, p + a * .026], .034, 'ruggine', tinta, k=(8, 4, 3), ultimo=0, us=.4); q = p + n * .05; tondo(o, [q - b * .026, q + b * .026], .034, 'ruggine', tinta, k=(8, 4, 3), ultimo=0, us=.4); bullone(o, q + n * .032 + a * .02, n, .011, .02, 'ruggine', tinta)

# ---------------------------------------------------------------- fogli disegnati: rete mimetica e plastica
def cartaMimetica():  # rete a rombi con strisce di stoffa in tre colori: si ripete ogni 2,4 m
    n, L = 1024, 2.4; R = np.random.default_rng(77); y, x = np.mgrid[0:n, 0:n] * L / n; C = np.zeros((n, n, 4)); N = np.zeros((n, n, 3)); N[..., 2] = 1; p = L / 40; a, b = np.abs(((x + y) / p) % 1 - .5), np.abs(((x - y) / p) % 1 - .5); C[(a < .04) | (b < .04)] = [.24, .25, .18, 1]
    g = 33; pos = (np.stack(np.meshgrid(np.arange(g), np.arange(g), indexing='ij'), -1).reshape(-1, 2) + R.uniform(-.5, .5, (g * g, 2))) * L / g; tinte = np.array([[.43, .43, .29], [.30, .34, .23], [.46, .38, .29], [.60, .54, .42]])
    for c in R.permutation(pos):
        l, w = R.uniform(.09, .165), R.uniform(.016, .030); an = (1 if R.random() < .5 else -1) * math.pi / 4 + R.normal(0, .42); k = int((l + .03) / L * n); i0, j0 = int(c[1] / L * n), int(c[0] / L * n); I, J = np.mgrid[-k:k + 1, -k:k + 1]; X, Y = J * L / n, I * L / n; u, v = X * math.cos(an) + Y * math.sin(an), -X * math.sin(an) + Y * math.cos(an); v = v + R.normal(0, 1.8) * u * u; t = u / l
        q = w * (.62 + .38 * np.sin(t * R.uniform(5, 9) + R.random() * 6)) * np.sqrt(np.clip(1 - t ** 4, 0, 1)); m = (np.abs(v) < q) & (np.abs(t) < 1); om = (np.abs(v - .005) < q + .008) & (np.abs(u - .005) < l + .006); ii, jj = (i0 + I) % n, (j0 + J) % n; C[ii[om], jj[om], :3] *= .66
        f = np.sin(t * R.uniform(3, 7) + v * 60 + R.random() * 6); col = tinte[R.choice(4, p=[.40, .30, .20, .10])] * R.uniform(.82, 1.12); s = (.86 + .16 * f - .22 * (np.abs(v) / (q + 1e-6)) ** 3) * (1 + .05 * np.sin(X * 2600) * np.sin(Y * 2600)); C[ii[m], jj[m], :3] = (col[None] * s[m][:, None]); C[ii[m], jj[m], 3] = 1; e = np.clip(v / (q + 1e-6), -1, 1) ** 3 * .55; z = np.cos(t * 5) * .16; N[ii[m], jj[m]] = np.stack([-math.sin(an) * e + math.cos(an) * z, -(math.cos(an) * e + math.sin(an) * z), 1 + 0 * e], -1)[m]
    salva(CARTE + '/mimetica_col.png', C); salva(CARTE + '/mimetica_nor.png', uni(N) * .5 + .5); dico('carta mimetica, piena al', round(float(C[..., 3].mean()) * 100), '%')
NS, MS = 65, 129  # telo della salma: colonne lungo la larghezza, righe lungo il corpo; la testa e' a z = 0,78
def corpoSalma(): return [((0, .105, .78), (.085, .115, .12)), ((0, .09, .60), (.06, .07, .10)), ((0, .105, .38), (.20, .115, .25)), ((0, .09, .06), (.165, .10, .24)), ((-.095, .078, -.32), (.080, .078, .30)), ((.10, .080, -.30), (.080, .078, .30)), ((-.12, .058, -.68), (.055, .060, .24)), ((.11, .058, -.68), (.055, .060, .24)), ((-.15, .10, -.90), (.045, .10, .055)), ((.15, .095, -.90), (.045, .10, .055)), ((-.255, .055, .22), (.045, .05, .30)), ((.25, .055, .20), (.045, .05, .30))]
def teloSalma():
    x, z = np.meshgrid(np.linspace(-1, 1, NS), np.linspace(-1, 1, MS), indexing='ij'); f = np.clip(1 - np.abs(x) ** 2.2, 0, 1) * np.clip(1 - np.abs(z) ** 8, 0, 1); G = np.stack([x * .36 * (1 - .10 * np.abs(z) ** 6), .012 + .33 * f ** .6, z * .985], -1); RI = np.stack([x * .50, 0 * x, z * 1.06], -1); b = (np.abs(x) == 1) | (np.abs(z) == 1)
    return stendi('salma', G, lambda: ([ostacolo(*palla(np.array(c), np.array(r))) for c, r in corpoSalma()], ostacolo(*piano(0.))), np.nonzero(b.ravel())[0].tolist(), RI, n=70, massa=.006, tesa=9., piega=.03)
NB, MB = 96, 61
def scatolaP(c, m, a): v = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * np.asarray(m) / 2 @ a.T + c; return v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
def busta(k):  # sacco della spazzatura: un tubo di plastica che si stringe sui rifiuti, legato in cima. (NB, MB, 3)
    R = np.random.default_rng(500 + k); p = np.array([(.012, .012), (.22, .012), (.36, .05), (.43, .18), (.40, .34), (.27, .46), (.11, .535), (.034, .565), (.036, .585), (.10, .655)]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); t = np.linspace(0, L[-1], MB); r, y = np.interp(t, L, p[:, 0]), np.interp(t, L, p[:, 1]); a = np.arange(NB) / NB * 2 * math.pi; G = np.stack([np.outer(np.cos(a), r), np.broadcast_to(y, (NB, MB)), np.outer(np.sin(a), r)], -1); G += R.normal(0, .002, G.shape); i, j = np.meshgrid(np.arange(NB), np.arange(MB - 1), indexing='ij'); id_ = lambda i, j: (i % NB) * MB + j; F = np.stack([id_(i, j), id_(i, j + 1), id_(i + 1, j + 1), id_(i + 1, j)], -1).reshape(-1, 4); collo = np.nonzero((t > L[7] - .012) & (t < L[8] + .012))[0]
    def urti():
        ostacolo(*piano(0.))
        for q in range(9): g = R.random() * 6.28; d = .24 * math.sqrt(R.random()); e = R.uniform(.075, .135, 3); ostacolo(*palla(np.array([d * math.cos(g), e[1] + .012 + (q > 5) * .15, d * math.sin(g)]), e))
        for q in range(3): g = R.random() * 6.28; ostacolo(*scatolaP(np.array([.17 * math.cos(g), R.uniform(.12, .27), .17 * math.sin(g)]), R.uniform(.09, .24, 3), giro('y', R.random() * 3) @ giro('x', R.normal(0, .4))))
    Q = simula(f'busta{k}', G.reshape(-1, 3), F, urti, n=60, massa=.007, tesa=10., piega=.02, stringi=.10, pin=[i * MB + j for i in range(NB) for j in collo], qualita=8); return Q.reshape(NB, MB, 3)
def cartaPlastica():  # foglio 1024 neutro (il colore lo da' la tinta): a sinistra la salma, a destra due sacchi; nell'angolo un quadratino liscio per vetro, acqua e ceramica
    C = np.zeros((1024, 1024, 3)); N = np.zeros((1024, 1024, 3)); N[..., 2] = 1; N[..., :2] = 0
    def dipingi(X, Y, w, h, n, inc, m, fini):
        r = lambda P: 1 - np.abs(rum(P, 1., 3)) * 2.2; e = r(m * fini) * .010 + r(m * fini * 2.7 + 5) * .004; gx, gy = np.gradient(e, axis=1) * 9, np.gradient(e, axis=0) * 9; n = uni(np.stack([n[..., 0] - gx * 4, n[..., 1] - gy * 4, n[..., 2]], -1)); pol = ss(-.05, .55, rum(m, 2.4, 4, 3)) * ss(-.004, .006, inc + .002) * .5 + ss(.15, .6, rum(m, 5., 4, 8)) * .28; c = (.50 + .05 * rum(m, 9., 2, 1)) * (1 - np.clip(inc * 45, -.22, .55)) + pol * .42; C[Y:Y + h, X:X + w] = np.clip(c, .1, 1)[..., None] * [1.02, 1., .95]; N[Y:Y + h, X:X + w] = n; return c
    G = teloSalma(); n, inc = pieghe(G, 1 if normali(G)[..., 1].mean() > 0 else -1, 4, 512, 1024); x, y = np.meshgrid((np.arange(512) + .5) / 512, (np.arange(1024) + .5) / 1024); dipingi(0, 0, 512, 1024, n, inc, np.stack([x * .9, y * 2.1, 0 * x], -1), 5.)
    d = (x - .5 + .010 * np.sin(y * 9)) * .9; z = (y > .05) & (y < .955); ban = (np.abs(d) < .017) & z; den = (np.abs(d) < .0052) & z; C[:, :512][ban] = C[:, :512][ban] * .55; C[:, :512][den] = (np.where(np.sin(y[den] * 2.1 * 1500) > 0, .95, .30))[:, None]; g = (np.abs(np.abs(d) - .014) < .0016) & z; C[:, :512][g] = .8; N[:, :512][ban] = uni(np.stack([np.sign(d[ban]) * .25, 0 * d[ban], 1 + 0 * d[ban]], -1))
    for k in range(2):
        G = busta(k); e = 4; E = np.concatenate([G[-e:], G, G[:e + 1]]); w = 512 * (len(E) - 1) // NB; n, inc = pieghe(E, 1 if (normali(G) * (G - G.mean((0, 1)))).sum(-1).mean() > 0 else -1, 4, w, 512); s = 512 * e // NB; n, inc = n[:, s:s + 512], inc[:, s:s + 512]; x, y = np.meshgrid((np.arange(512) + .5) / 512 * 2 * math.pi, (np.arange(512) + .5) / 512); dipingi(512, k * 512, 512, 512, n, inc, np.stack([np.cos(x) * .4, y * 1.3 + k * 5, np.sin(x) * .4], -1), 6.)
    C[:28, :28] = .66; N[:28, :28] = [0, 0, 1]; salva(CARTE + '/plastica_col.png', C); salva(CARTE + '/plastica_nor.png', uni(N) * .5 + .5); dico('carta plastica')
LISCIO = (12 / 1024, 12 / 1024)
def liscia(o, da):  # i pezzi aggiunti dopo «da» prendono il quadratino liscio
    for l, m in enumerate(o.M):
        for v in m.v[da[l]:]: v[:, 6:8] = LISCIO
def conta(o): return [len(m.v) for m in o.M]
def mettiBusta(o, k, c, m, yaw, tinta=NERO, inc=0.):  # c = centro a terra, m = mezze misure
    G = busta(k); y1 = np.percentile(G[..., 1], 90); S = np.array([m[0] / np.abs(G[:, :44, 0]).max(), 2 * m[2] / y1, m[1] / np.abs(G[:, :44, 2]).max()]); E = np.concatenate([G, G[:1]]) * S; v = 1 if (normali(G) * (G - G.mean((0, 1)))).sum(-1).mean() > 0 else -1; N = sfoca(normali(E, v), 2); T = posa(*c, yaw, inc)
    for l, (p, q) in enumerate(((4, 4), (8, 12), (16, 20))): Q, n = E[::p, ::q], N[::p, ::q]; a, b = Q.shape[:2]; u, w = np.meshgrid(np.linspace(0, 1, a), np.linspace(0, 1, b), indexing='ij'); o.metti(l, *porta(T, Q.reshape(-1, 3), n.reshape(-1, 3)), np.stack([.5 + .001 + u * .498, (k + .002 + w * .996) * .5], -1).reshape(-1, 2), 'plastica', griglia(a, b), tinta)
