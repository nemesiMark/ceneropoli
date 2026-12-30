# Cose morbide per gli interni: coperte, cuscini e materasso simulati come stoffa vera; orsetto e manichino scolpiti e lisciati.
#   node scarica.mjs corpi, poi node manichino.mjs      (solo per il manichino: corpo di MakeHuman, CC0, messo in posa)
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P morbidi.py -- tutti|nome,nome
# Scrive in /tmp/cnp/morbidi un file per oggetto: la superficie fine (punti veri) e la maglia leggera. Li legge «modello» in forme.mjs; colori, rilievo e ombre li mette mobili.mjs, come per gli altri mobili.
# Per rifare una simulazione cancella il suo file in /tmp/cnp/esterni/sim.
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from verde import uni, ss, dico
from officina import simula, stendi, ostacolo, piano, palla, quadri, oggetto, pulita, rum, giro, scatolaP
OUT = '/tmp/cnp/morbidi'; os.makedirs(OUT, exist_ok=True); PI = math.pi

def scrivi(nome, carte):  # carte: { P (n, m, 3), w, h, vs, tri, parte }
    dati = b''; voci = []
    for c in carte: P = np.asarray(c['P'], np.float32); voci.append(dict(n=P.shape[0], m=P.shape[1], da=len(dati) // 4, w=round(float(c['w']), 5), h=round(float(c['h']), 5), parte=c.get('parte', ''), vs=[round(float(v), 5) for v in np.asarray(c['vs']).ravel()], tri=[int(v) for v in np.asarray(c['tri']).ravel()], **{k: [round(float(v), 5) for v in np.asarray(c[k]).ravel()] for k in ('pv', 'nv') if k in c})); dati += P.tobytes()
    open(f'{OUT}/{nome}.bin', 'wb').write(dati); json.dump(voci, open(f'{OUT}/{nome}.json', 'w')); dico(nome, 'carte', len(carte), 'triangoli', sum(len(v['tri']) // 3 for v in voci), 'punti', len(dati) // 12)
def maglia(ob): m = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles(); P = np.zeros(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', P); T = np.zeros(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', T); L = np.zeros(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('loops', L); return m, P.reshape(-1, 3), T.reshape(-1, 3), L.reshape(-1, 3)
def carta(G, du, dv, tri, verso=(0, 1, 0), parte=''):  # stoffa: griglia simulata, distanze a riposo e triangoli da tenere
    N = np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1)).sum((0, 1))
    if N @ np.asarray(verso, float) < 0: G = G[:, ::-1]
    n, m = G.shape[:2]; pulita(); ob = oggetto('stoffa', G.reshape(-1, 3), quadri(n, m)); uv = ob.data.uv_layers.new(name='uv'); v = np.zeros(len(ob.data.loops), np.int32); ob.data.loops.foreach_get('vertex_index', v); S = np.stack([v // m / (n - 1), v % m / (m - 1)], 1).astype(np.float32); uv.data.foreach_set('uv', S.ravel())
    md = ob.modifiers.new('meno', 'DECIMATE'); md.ratio = min(1, tri / (2 * (n - 1) * (m - 1))); me, P, T, L = maglia(ob); u = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2); vs = np.zeros((len(P), 2)); vs[T.ravel()] = u[L.ravel()]; vs = np.clip(vs, 0, 1)
    a, b, c = vs[T[:, 0]], vs[T[:, 1]], vs[T[:, 2]]; area = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]); T = np.where((area < 0)[:, None], T[:, ::-1], T)[np.abs(area) > 1e-7]
    return dict(P=G, w=du * (n - 1), h=dv * (m - 1), vs=vs, tri=T, parte=parte)
def telaio(L, W, n, m): x, z = np.meshgrid(np.linspace(-L / 2, L / 2, n), np.linspace(-W / 2, W / 2, m), indexing='ij'); return x, z
def stoffa(x, y, z): return np.stack(np.broadcast_arrays(x, y, z), -1).astype(float)
def onda(x, z, f, s): return rum(np.stack([x * f, z * f, np.zeros_like(x)], -1).reshape(-1, 3), 1., 2, s).reshape(x.shape)
def tondeggia(c, m, p=9, n=26): P, F = palla(np.zeros(3), np.ones(3), n); return np.asarray(c) + P / ((np.abs(P) ** p).sum(1) ** (1 / p))[:, None] * np.asarray(m) / 2, F  # scatola con gli spigoli tondi

# ---------------------------------------------------------------- stoffe
def coperta():  # coperta di lana buttata per terra: si e' chiusa a fisarmonica, un lembo e' rimasto sopra
    L, W, n, m = 1.90, 1.35, 96, 69; x, z = telaio(L, W, n, m); g = onda(x, z, 1.6, 3.); k = 2 * PI / .46; A = .068
    X = x * .60 + .07 * onda(x, z, 1.1, 8.); Z = z * .84 + .05 * onda(x, z, 1.4, 21.); Y = .16 + A * np.sin(k * x + 2.2 * g + 1.2 * z) + .035 * onda(x, z, 3.2, 5.) + .12 * ss(.35, .95, x) * ss(-.1, .65, z)
    X = X - .55 * ss(.35, .95, x) * ss(-.1, .65, z); G = stendi('coperta', stoffa(X, Y, Z), lambda: ostacolo(*piano(0), attrito=25), None, stoffa(x, 0 * x, z), n=80, massa=.010, tesa=9, piega=.35, qualita=8); G[..., 1] -= G[..., 1].min() - .004
    scrivi('coperta', [carta(G, L / (n - 1), W / (m - 1), 620)])
def copriletto():  # sul letto a due piazze: ricade ai lati e in fondo, un angolo in alto e' rovesciato
    L, W, n, m = 2.30, 1.90, 93, 77; x, z = telaio(L, W, n, m); z0 = .52; k = ss(0, .05, (x - .30) * .62 - (z + .72) * .78); X = x * .985 + .02 * onda(x, z, 2.2, 4.) + .02; Z = z * .97 + z0 + .02 * onda(x, z, 2., 9.); Y = .585 + .020 * onda(x, z, 3., 2.)
    a, b = np.array([.78, .62]) / math.hypot(.78, .62), np.array([.30, -.72]); q = (x - b[0]) * .62 / .9964 - (z - b[1]) * .78 / .9964; gir = q > 0; nx, nz = .62 / .9964, -.78 / .9964
    X = np.where(gir, X - 1.94 * q * nx, X); Z = np.where(gir, Z - 1.94 * q * nz, Z); Y = Y + np.where(gir, .05 * ss(0, .05, q), 0)
    def attorno(): ostacolo(*tondeggia((0, .41, 0), (1.60, .23, 2.0), 22, 48), attrito=30); ostacolo(*scatolaP(np.array([0, .16, 0]), (1.60, .32, 2.0), np.eye(3)), attrito=20); ostacolo(*piano(0), attrito=20)
    G = stendi('copriletto', stoffa(X, Y, Z), attorno, None, stoffa(x, 0 * x, z), n=75, massa=.012, tesa=12, piega=.16, qualita=8); scrivi('copriletto', [carta(G, L / (n - 1), W / (m - 1), 900)])
def sopra(nome, alto):  # il modello gia' fatto diventa l'ostacolo di quello che ci sta sopra: faccia alta, un poco sollevata, e i fianchi fino a terra
    v = next(k for k in json.load(open(f'{OUT}/{nome}.json')) if k['parte'] == 'su'); n, m = v['n'], v['m']; G = np.fromfile(f'{OUT}/{nome}.bin', np.float32)[v['da']:v['da'] + n * m * 3].reshape(n, m, 3).astype(float); G[..., 1] += alto
    O = np.pad(G, ((2, 2), (2, 2), (0, 0)), mode='edge'); i, j = np.meshgrid(np.arange(n + 4), np.arange(m + 4), indexing='ij'); giro1 = np.minimum(np.minimum(i, n + 3 - i), np.minimum(j, m + 3 - j)); fu = np.where(giro1 == 0, .026, np.where(giro1 == 1, .022, 0.))
    O[..., 0] += fu * np.sign(G[0, :, 0].mean() - G[-1, :, 0].mean()) * ((i < 2) * 1. - (i > n + 1)); O[..., 2] += fu * np.sign(G[:, 0, 2].mean() - G[:, -1, 2].mean()) * ((j < 2) * 1. - (j > m + 1)); O[..., 1] = np.where(giro1 == 0, 0., O[..., 1] - .02 * (giro1 == 1))
    return O.reshape(-1, 3), quadri(n + 4, m + 4)
def copertaSpinta():  # sul materasso del letto di ferro: spinta verso i piedi da chi si e' alzato, da un lato pende
    L, W, n, m = 1.34, 1.62, 68, 82; x, z = telaio(L, W, n, m); g = onda(x, z, 1.5, 12.); c = .50 + .20 * ss(-.6, .6, x); k = 2 * PI / .40
    X = x * .97 + .10 + .04 * onda(x, z, 1.3, 7.); Z = z * c + .47 - .14 * ss(-.3, .6, x); Y = .27 + .055 * np.sin(k * z + 2.4 * g + 1.1 * x) * ss(1.0, .5, c) + .03 * onda(x, z, 3., 6.)
    def attorno(): ostacolo(*sopra('materasso', .009), attrito=28); ostacolo(*scatolaP(np.array([0, -.045, 0]), (.955, .07, 1.96), np.eye(3)), attrito=20); ostacolo(*scatolaP(np.array([0, .1, .985]), (.9, 1., .03), np.eye(3)), attrito=10)
    G = stendi('copertaSpinta', stoffa(X, Y, Z), attorno, None, stoffa(x, 0 * x, z), n=80, massa=.010, tesa=10, piega=.26, qualita=8); scrivi('copertaSpinta', [carta(G, L / (n - 1), W / (m - 1), 760)])
def guscio(n, m):  # due griglie cucite sul bordo: indici dei due lati nella stessa lista di punti
    su = np.arange(n * m).reshape(n, m); giu = su.copy(); k = n * m
    for i in range(1, n - 1):
        for j in range(1, m - 1): giu[i, j] = k; k += 1
    f = lambda I, v: [tuple(int(t) for t in (I[i, j], I[i + 1, j], I[i + 1, j + 1], I[i, j + 1])[::v]) for i in range(n - 1) for j in range(m - 1)]; return su, giu, k, f(su, -1) + f(giu, 1)
def cuscino_(nome, seme, pres, tri):  # federa piena, posata: gli angoli restano a punta e il bordo si arriccia
    L, W, n, m = .68, .46, 49, 34; x, z = telaio(L, W, n, m); su, giu, q, F = guscio(n, m); P = np.zeros((q, 3)); b = np.minimum(1, np.minimum(L / 2 - np.abs(x), W / 2 - np.abs(z)) / .10); h = .018 * b + .012 * b * onda(x, z, 5., seme); P[giu] = stoffa(x, .09 - h, z); P[su] = stoffa(x, .09 + h, z)
    Q = simula(nome, P, F, lambda: ostacolo(*piano(0), attrito=15), n=60, massa=.006, tesa=9, piega=.06, pressione=pres, qualita=8); Q[:, 1] -= Q[:, 1].min(); d = L / (n - 1); scrivi(nome, [carta(Q[su], d, d, tri), carta(Q[giu], d, d, tri // 2, (0, -1, 0), 'sotto')])
def cuscino(): cuscino_('cuscino', 3., 1.1, 260)
def cuscino2(): cuscino_('cuscino2', 14., .85, 260)
def bordato(Q, su, fas, a, b, giro_, X, Z):  # i due bordi sono cuciti su un cordone rigido: restano quasi dritti e la fascia sta in piedi, un poco gonfia
    K, ny = len(giro_), fas.shape[1]; E = np.array([[X[i, j], 0., Z[i, j]] for i, j in giro_]); fuori = np.array([[np.sign(e[0]) * (abs(e[0]) > a / 2 - 1e-6), 0., np.sign(e[2]) * (abs(e[2]) > b / 2 - 1e-6)] for e in E]); fuori /= np.linalg.norm(fuori, axis=1)[:, None]
    piano_ = lambda v, r: sum(np.roll(v, k, 0) * math.exp(-(k / r) ** 2) for k in range(-3 * r, 3 * r + 1)) / sum(math.exp(-(k / r) ** 2) for k in range(-3 * r, 3 * r + 1))
    alto = Q[fas[:K, -1]]; y = np.clip(piano_(alto[:, 1], 7), .118, .165); s = np.arange(K); mosso = .006 * np.sin(s * .13 + 1) + .004 * np.sin(s * .37); orlo = E + fuori * mosso[:, None]; orlo[:, 1] = y; piede = E * [.985, 1, .992] + fuori * (.5 * mosso)[:, None]; piede[:, 1] = .009
    d = orlo - alto; S = Q[su].copy(); n, m = su.shape; posto = {ij: k for k, ij in enumerate(giro_)}; dx, dz = a / (n - 1), b / (m - 1)
    for i in range(n):
        for j in range(m):  # lo spostamento del bordo si spegne in pochi centimetri
            q = [(i * dx, posto[(0, j)]), ((n - 1 - i) * dx, posto[(n - 1, j)]), (j * dz, posto[(i, 0)]), ((m - 1 - j) * dz, posto[(i, m - 1)])]; w = np.array([math.exp(-(v / .075) ** 2) for v, _ in q]); t = sum(w)
            if t > 1e-6: S[i, j] += sum(e * d[k] for e, (_, k) in zip(w, q)) / t * w.max()
    Q[su] = S
    for t in range(ny):
        u = t / (ny - 1); rughe = Q[fas[:K, t]] - E; rughe = (rughe * fuori).sum(1); rughe = np.clip(rughe - piano_(rughe, 5), -.012, .012); Q[fas[:K, t]] = piede * (1 - u) + orlo * u + fuori * ((.017 + .6 * rughe) * math.sin(math.pi * u) ** .8)[:, None]
    return Q
def materasso():  # materasso di lana trapuntato: gonfio tra un fiocco e l'altro, sfondato nel mezzo
    a, b, c = .86, 1.90, .13; nx, nz, ny = 35, 77, 6; X, Z = telaio(a, b, nx, nz); giro_ = [(i, 0) for i in range(nx)] + [(nx - 1, j) for j in range(1, nz)] + [(i, nz - 1) for i in range(nx - 2, -1, -1)] + [(0, j) for j in range(nz - 2, 0, -1)]; K = len(giro_)
    su = np.arange(nx * nz).reshape(nx, nz); giu = su + nx * nz; fas = np.zeros((K + 1, ny), int); P = [stoffa(X, c, Z).reshape(-1, 3), stoffa(X, 0., Z).reshape(-1, 3)]; q = 2 * nx * nz
    for s, (i, j) in enumerate(giro_):
        fas[s, 0] = giu[i, j]; fas[s, -1] = su[i, j]
        for t in range(1, ny - 1): fas[s, t] = q; q += 1; P.append(np.array([[X[i, j], c * t / (ny - 1), Z[i, j]]]))
    fas[K] = fas[0]; P = np.concatenate(P); f = lambda I, v: [tuple(int(t) for t in (I[i, j], I[i + 1, j], I[i + 1, j + 1], I[i, j + 1])[::v]) for i in range(I.shape[0] - 1) for j in range(I.shape[1] - 1)]; F = f(su, -1) + f(giu, 1) + f(fas, 1)
    pin = {}; P[:, 1] += .02
    for u, i in enumerate((6, 17, 28)):
        for v, j in enumerate(range(6, nz, 13)): conca = .020 * math.exp(-((Z[i, j] + .15) / .55) ** 2 - (X[i, j] / .35) ** 2); pin[int(su[i, j])] = 1.; pin[int(giu[i, j])] = 1.; P[su[i, j], 1] = .118 - conca; P[giu[i, j], 1] = .022
    Q = simula('materasso', P, F, lambda: ostacolo(*piano(0), attrito=15), n=55, massa=.008, tesa=10, piega=.10, pressione=.62, stringi=-.03, pin=pin, qualita=8, auto=False); Q[:, 1] -= Q[:, 1].min(); Q = bordato(Q, su, fas, a, b, giro_, X, Z)
    d = b / (nz - 1); lato = [carta(Q[fas[s0:s1 + 1]], d, c / (ny - 1), 90, v, 'fascia') for s0, s1, v in ((0, nx - 1, (0, 0, -1)), (nx - 1, nx + nz - 2, (1, 0, 0)), (nx + nz - 2, 2 * nx + nz - 3, (0, 0, 1)), (2 * nx + nz - 3, K, (-1, 0, 0)))]
    scrivi('materasso', [carta(Q[su], d, d, 620, parte='su'), *lato])

# ---------------------------------------------------------------- corpi pieni: volume unico, levigato, ridotto e steso in isole
def volume(P, F, passo):  # fonde tutte le parti in una pelle sola, a quadretti di lato «passo»
    pulita(); ob = oggetto('volume', P, F); md = ob.modifiers.new('r', 'REMESH'); md.mode = 'VOXEL'; md.voxel_size = passo; _, P, T, _ = maglia(ob); return P.astype(float), T.copy()
def liscia(P, T, quanto, giri):  # quanto = 0..1 per punto; ogni giro porta il punto verso la media dei vicini
    E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); E = np.unique(np.sort(E, 1), axis=0); g = np.bincount(E.ravel(), minlength=len(P))[:, None]; k = np.broadcast_to(quanto, len(P))[:, None]
    for _ in range(giri): M = np.stack([np.bincount(E[:, 0], P[E[:, 1], c], len(P)) + np.bincount(E[:, 1], P[E[:, 0], c], len(P)) for c in range(3)], 1) / np.maximum(g, 1); P = P + (M - P) * k * .6
    return P
def normaliV(P, T): f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.stack([sum(np.bincount(T[:, k], f[:, c], len(P)) for k in range(3)) for c in range(3)], 1); return N / np.maximum(np.linalg.norm(N, axis=1)[:, None], 1e-12)
def isole(P, T, tri, passo, angolo=66, parte=lambda c: ''):  # maglia leggera, isole quasi piane e, per ogni isola, la griglia di punti presa dalla pelle fine
    fine = BVHTree.FromPolygons(P.tolist(), T.tolist()); pulita(); ob = oggetto('leggera', P, T); md = ob.modifiers.new('meno', 'DECIMATE'); md.ratio = tri / len(T); _, p, t, _ = maglia(ob); p = p.astype(float); pulita(); ob = oggetto('stesa', p, t); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(angolo), island_margin=0., area_weight=0., correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    me = ob.data; u = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', u); vi = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); u = u.reshape(-1, 3, 2).astype(float); t = vi.reshape(-1, 3); N = normaliV(p, t); pv = np.array([fine.find_nearest(Vector(v))[0] for v in p]); capo = list(range(len(t))); trova = lambda a: a if capo[a] == a else trova(capo[a]); lati = {}
    for f in range(len(t)):
        for k in range(3):
            a, b = (t[f, k], u[f, k]), (t[f, (k + 1) % 3], u[f, (k + 1) % 3]); a, b = (a, b) if a[0] < b[0] else (b, a); ch = (a[0], b[0], *np.round(a[1], 4), *np.round(b[1], 4)); 
            if ch in lati: capo[trova(f)] = trova(lati[ch])
            else: lati[ch] = f
    gruppi = {}; [gruppi.setdefault(trova(f), []).append(f) for f in range(len(t))]; carte = []; persi = 0
    for ff in gruppi.values():
        ff = np.array(ff); U = u[ff]; X = p[t[ff]]; a3 = np.linalg.norm(np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]), axis=1).sum(); a2 = np.abs((U[:, 1, 0] - U[:, 0, 0]) * (U[:, 2, 1] - U[:, 0, 1]) - (U[:, 1, 1] - U[:, 0, 1]) * (U[:, 2, 0] - U[:, 0, 0])).sum(); 
        if a2 < 1e-12: persi += len(ff); continue
        U = (U - U.mean((0, 1))) * math.sqrt(a3 / a2); area = lambda g: np.prod(np.ptp((U.reshape(-1, 2) @ np.array([[math.cos(g), -math.sin(g)], [math.sin(g), math.cos(g)]])), axis=0)); g = min(np.radians(np.arange(0, 90, 5)), key=area); U = U @ np.array([[math.cos(g), -math.sin(g)], [math.sin(g), math.cos(g)]]); lo = U.min((0, 1)); w, h = np.maximum(np.ptp(U.reshape(-1, 2), axis=0), .004); U = U - lo
        n, m = max(4, int(math.ceil(w / passo)) + 1), max(4, int(math.ceil(h / passo)) + 1); gx, gy = np.meshgrid(np.linspace(0, w, n), np.linspace(0, h, m), indexing='ij'); G = np.stack([gx, gy], -1).reshape(-1, 2); A, Bb, C = U[:, 0], U[:, 1], U[:, 2]; de = (Bb[:, 0] - A[:, 0]) * (C[:, 1] - A[:, 1]) - (Bb[:, 1] - A[:, 1]) * (C[:, 0] - A[:, 0]); ok = np.abs(de) > 1e-9; ff, U, A, Bb, C, de = ff[ok], U[ok], A[ok], Bb[ok], C[ok], de[ok]
        d = np.full((len(G), len(ff)), 1e9)  # distanza di ogni punto della griglia da ogni triangolo
        for a, b in ((A, Bb), (Bb, C), (C, A)): e = b - a; s = np.clip(((G[:, None] - a) * e).sum(-1) / np.maximum((e * e).sum(-1), 1e-12), 0, 1); d = np.minimum(d, np.linalg.norm(G[:, None] - a - e * s[..., None], axis=-1))
        b1 = ((G[:, None, 0] - A[:, 0]) * (C[:, 1] - A[:, 1]) - (G[:, None, 1] - A[:, 1]) * (C[:, 0] - A[:, 0])) / de; b2 = ((Bb[:, 0] - A[:, 0]) * (G[:, None, 1] - A[:, 1]) - (Bb[:, 1] - A[:, 1]) * (G[:, None, 0] - A[:, 0])) / de; d = np.where((b1 >= -1e-9) & (b2 >= -1e-9) & (b1 + b2 <= 1 + 1e-9), 0, d)
        q = d.argmin(1); i = np.arange(len(G)); d = d[i, q]; b1, b2 = b1[i, q], b2[i, q]; b0 = 1 - b1 - b2; tt = t[ff[q]]; Y = p[tt[:, 0]] * b0[:, None] + p[tt[:, 1]] * b1[:, None] + p[tt[:, 2]] * b2[:, None]; c0, c1, c2 = np.clip(b0, 0, 1), np.clip(b1, 0, 1), np.clip(b2, 0, 1); nn = N[tt[:, 0]] * c0[:, None] + N[tt[:, 1]] * c1[:, None] + N[tt[:, 2]] * c2[:, None]; nn /= np.maximum(np.linalg.norm(nn, axis=1)[:, None], 1e-9)
        for k in range(len(G)):
            if d[k] > .02: continue
            y, r = Vector(Y[k]), Vector(nn[k]); c, no, _, _ = fine.ray_cast(y + r * .006, -r, .02)
            if c is None or no.dot(r) < .25: c, no, _, l = fine.find_nearest(y, .02)
            if c is not None and no.dot(r) > 0: Y[k] = c
        vs = np.clip(U.reshape(-1, 2) / [w, h], 0, 1); ch, vero, inv = np.unique(np.column_stack([t[ff].ravel(), np.round(vs * 1e4).astype(int)]), axis=0, return_index=True, return_inverse=True); carte.append(dict(P=Y.reshape(n, m, 3), w=w, h=h, vs=vs[vero], tri=inv.reshape(-1, 3), pv=pv[ch[:, 0]], nv=N[ch[:, 0]], parte=parte(X.mean((0, 1)))))
    dico('isole', len(carte), 'triangoli', len(t), 'persi', persi, 'griglia', sum(c['P'].shape[0] * c['P'].shape[1] for c in carte), 'area piena %.2f' % (sum(np.linalg.norm(np.cross(p[a[1]] - p[a[0]], p[a[2]] - p[a[0]])) / 2 for a in t) / sum(c['w'] * c['h'] for c in carte))); return carte
def manichino():  # corpo in posa scritto da manichino.mjs: testa liscia, mani e piedi appena smussati
    b = open(f'{OUT}/corpo.bin', 'rb').read(); n, f = np.frombuffer(b, np.int32, 2); P = np.frombuffer(b, np.float32, n * 3, 8).reshape(-1, 3); Q = np.frombuffer(b, np.int32, f * 4, 8 + 12 * n).reshape(-1, 4); Z = np.frombuffer(b, np.float32, n * 2, 8 + 12 * n + 16 * f).reshape(-1, 2)
    V, T = volume(P, [tuple(int(i) for i in (q if q[2] != q[3] else q[:3])) for q in Q], .0045); alb = BVHTree.FromPolygons(P.tolist(), [tuple(int(i) for i in (q if q[2] != q[3] else q[:3])) for q in Q]); z = np.zeros((len(V), 2))
    for i, v in enumerate(V): _, _, k, _ = alb.find_nearest(Vector(v)); z[i] = Z[Q[k]].mean(0)
    dico('pelle fine', len(V)); V = liscia(V, T, 1 - .75 * z[:, 1], 5); V = liscia(V, T, z[:, 0], 13); petto = np.exp(-((V[:, 1] - 1.28) / .10) ** 4) * (np.abs(V[:, 0]) < .16) * (V[:, 2] > .03); V = liscia(V, T, petto, 45); V = liscia(V, T, np.exp(-((V[:, 1] - .90) / .13) ** 4) * (np.abs(V[:, 0]) < .19), 14); scrivi('manichino', isole(V, T, 1500, .008))

def gira(rx=0, ry=0, rz=0): a, b, c = np.radians([rx, ry, rz]); return np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]]) @ np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]]) @ np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
def uovo(c, r, n=30, **g): P, F = palla(np.zeros(3), np.asarray(r, float), n); return P @ gira(**g).T + np.asarray(c, float), F
def arto(a, b, ra, rb, n=26):  # da «a» a «b», piu' o meno grosso ai due capi
    P, F = palla(np.zeros(3), np.ones(3), n); a, b = np.asarray(a, float), np.asarray(b, float); y = (b - a) / np.linalg.norm(b - a); x = np.cross(y, [0, .3, 1]); x /= np.linalg.norm(x); R = np.stack([x, y, np.cross(x, y)], 1); su = P[:, 1:2] > 0; return (P * np.where(su, rb, ra)) @ R.T + np.where(su, b, a), F
def insieme(parti):  # una lista di punti e una di facce
    P, F, k = [], [], 0
    for p, q in parti: P.append(p); F += [tuple(i + k for i in g) for g in q]; k += len(p)
    return np.concatenate(P), F
COLLO = np.array([0, .212, 0]); TESTA = gira(rx=9, ry=-10, rz=8)  # la testa pende un poco: gli stessi numeri stanno nella ricetta di mobili-strada.mjs
def orsetto():  # vecchio orsetto di pezza, seduto: imbottitura a grumi, testa storta, un fiocco al collo
    capo = lambda parti: [(((p - COLLO) @ TESTA.T) + COLLO, q) for p, q in parti]; S = (-1, 1)
    corpo = [uovo((0, .112, -.006), (.082, .112, .072)), uovo((0, .088, .02), (.072, .068, .062))] + capo([uovo((0, .272, .008), (.08, .07, .07)), uovo((0, .249, .068), (.037, .029, .034))] + [uovo((s * .062, .327, -.004), (.031, .031, .0125), rz=-s * 24, ry=s * 16) for s in S])
    corpo += [arto((-.074, .186, .006), (-.128, .098, .066), .029, .032), arto((.074, .186, .004), (.146, .082, .03), .029, .032), arto((-.046, .046, .028), (-.092, .044, .15), .041, .038), arto((.046, .046, .028), (.112, .043, .138), .041, .038), uovo((-.095, .054, .164), (.033, .044, .022), ry=-18), uovo((.119, .053, .15), (.033, .044, .022), ry=28)]
    V, T = volume(*insieme(corpo), .0024); V = liscia(V, T, 1., 9); N = normaliV(V, T); L = (V - COLLO) @ TESTA + COLLO
    V = V + N * rum(V * 34, 1., 2, 5.)[:, None] * .0045 + N * rum(V * 90, 1., 2, 9.)[:, None] * .0016  # grumi dell'imbottitura
    for s in S: d = np.linalg.norm((L - [s * .063, .325, .006]) / [.02, .02, .02], axis=1); V -= np.exp(-d ** 4)[:, None] * (TESTA @ [0, 0, .008]) * (L[:, 2] > 0)[:, None]  # orecchie a conca
    cuc = np.exp(-(V[:, 0] / .0035) ** 2) * (V[:, 1] < .2) * (np.abs(N[:, 0]) < .8); V -= N * cuc[:, None] * .0022; tst = np.exp(-(L[:, 0] / .0035) ** 2) * (L[:, 1] > .262); V -= N * tst[:, None] * .0018  # cuciture tirate
    V[:, 1] = .5 * (V[:, 1] + np.sqrt(V[:, 1] ** 2 + .008 ** 2)); V = liscia(V, T, .7, 2); carte = isole(V, T, 1000, .0045, parte=lambda c: 'pelo')
    nodo = np.array([0, .206, .068]); fio = [uovo(nodo, (.0095, .0085, .0075))] + [uovo(nodo + [s * .026, .003, -.002], (.022, .0125, .0062), rz=s * 14, ry=-s * 22) for s in S] + [arto(nodo, nodo + [s * .017, -.036 - .008 * (s > 0), .004], .004, .0075) for s in S]
    for k in (3, 4): p, q = fio[k]; m = p.mean(0); fio[k] = (np.stack([p[:, 0], p[:, 1], m[2] + (p[:, 2] - m[2]) * .42], 1), q)
    A, B = volume(*insieme(fio), .0013); A = liscia(A, B, 1., 3); scrivi('orsetto', carte + isole(A, B, 170, .003, parte=lambda c: 'fiocco'))

RICETTE = {f.__name__: f for f in (coperta, copriletto, cuscino, cuscino2, materasso, copertaSpinta, manichino, orsetto)}
if __name__ == '__main__':
    voluti = sys.argv[sys.argv.index('--') + 1].split(',') if '--' in sys.argv else ['tutti']
    for n in (RICETTE if voluti == ['tutti'] else voluti): RICETTE[n]()
