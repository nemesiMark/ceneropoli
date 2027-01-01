# Cumuli di macerie ai piedi dei palazzi, fatti con Blender: i pezzi di solaio, muro e trave cadono e si fermano da soli (simulazione dei corpi rigidi).
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P cumuli.py -- <nome,nome|tutti> [cartella uscita]
# Scrive nella stessa cartella di palazzi.py, con tre livelli: da vicino, a media distanza, da lontano. Le quote su cui si cammina stanno in CUMULI (js/squarci.js): qui la superficie passa sopra di loro.
# Origine: x = 0 a sinistra per chi guarda da fuori, z = 0 sulla griglia della città (15 cm dentro la faccia del muro), y = 0 al marciapiede; la strada sta 12 cm più in basso.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from muri import *
from mathutils import Matrix
import palazzi as Z
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['tutti']; FUORI = arg[1] if len(arg) > 1 else '/tmp/cnp/palazzi/modelli'
AFFONDA = .10  # i pezzi si fermano su una superficie più bassa di quella che si vede: restano mezzi sepolti
K = np.array([[1., 0, 0], [0, 0, -1], [0, 1, 0]])  # dalle coordinate del modulo a quelle di Blender, dove l'alto è z
def cumuli(): t = open(os.path.dirname(os.path.abspath(__file__)) + '/../js/squarci.js', encoding='utf-8').read(); a = t.index('[', t.index('CUMULI =')); return json.loads(t[a:t.index('];', a) + 1])

# ---------------------------------------------------------------- caduta
# Lo smorzamento è alto apposta: ogni pezzo scende a circa 3 m/s e resta dove cade. Con quello normale rimbalzano e rotolano via.
def cadono(pezzi, V, F, muro, W, passi=330):  # pezzi = [(punti, giro, posto, massa)]; V, F = terreno; restituisce giro e posto finali
    sc = bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    if sc.rigidbody_world: bpy.ops.rigidbody.world_remove()
    bpy.ops.rigidbody.world_add(); w = sc.rigidbody_world; w.substeps_per_frame = 10; w.solver_iterations = 25; w.point_cache.frame_end = sc.frame_end = passi
    def corpo(P, f, tipo, forma, massa=1., M=None):
        m = bpy.data.meshes.new('m'); m.from_pydata((np.asarray(P, float) @ K.T).tolist(), [], f); m.update(); o = bpy.data.objects.new('c', m); sc.collection.objects.link(o)
        if M is not None: o.matrix_world = M
        bpy.context.view_layer.objects.active = o; bpy.ops.rigidbody.object_add(type=tipo); b = o.rigid_body; b.collision_shape = forma; b.mass = massa; b.friction = .95; b.restitution = 0; b.use_margin = True; b.collision_margin = .004; b.linear_damping = .95; b.angular_damping = .85; return o
    corpo(V, np.asarray(F).tolist(), 'PASSIVE', 'MESH')
    if muro:  # la forma BOX è sempre centrata sull'origine dell'oggetto: i punti stanno attorno al centro e l'oggetto si sposta
        a, b = np.array([-6, -2, -2.]), np.array([W + 6, 60, .15]); P = np.array([[i, j, k] for i in (-.5, .5) for j in (-.5, .5) for k in (-.5, .5)]) * (b - a); corpo(P, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], 'PASSIVE', 'BOX', 1., Matrix.Translation(K @ (a + b) / 2))
    O = []
    for P, G, t, massa in pezzi: M = Matrix((K @ G @ K.T).tolist()).to_4x4(); M.translation = Vector((K @ t).tolist()); O.append(corpo(P, [], 'ACTIVE', 'CONVEX_HULL', massa, M))
    for f in range(1, passi + 1): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); out = []
    for o in O: m = np.array(o.evaluated_get(dg).matrix_world); out.append((K.T @ m[:3, :3] @ K, K.T @ m[:3, 3]))
    return out

# ---------------------------------------------------------------- pezzi: ognuno sta sdraiato attorno alla sua origine, spesso in y
def orlo(R, a, b, n, irr=.2):  # contorno di un pezzo rotto: un rettangolo mangiato ai bordi
    t = (np.arange(n) + R.uniform(-.3, .3, n) + R.random()) / n * 2 * math.pi; c, s = np.cos(t), np.sin(t); r = (np.abs(c) ** 5 + np.abs(s) ** 5) ** -.2 * (1 + R.uniform(-irr, irr * .5, n)); return np.stack([c * r * a, s * r * b], 1)
def zolla(p, A, h, sopra, sotto, lato, liv, fum=.12, T=None, grezzo=.05):  # A = contorno visto dall'alto; il taglio ha una fascia sporgente a metà
    R = p.R; p.T = T; n = len(A); C, B = A * (1 + R.uniform(-grezzo, 2 * grezzo, (n, 1))), A * (1 + R.uniform(-.14, .03, (n, 1))); y = h / 2; F = triangoli([A]); V = lambda Q, k: np.stack([Q[:, 0], np.full(n, k) if np.isscalar(k) else k, Q[:, 1]], 1); kw = dict(fum=fum)
    p.metti(liv, V(A, y), (0, 1, 0), F, sopra, **kw)
    if 0 in ((liv,) if isinstance(liv, int) else liv): p.metti(0, V(B, -y), (0, -1, 0), triangoli([B]), sotto, **kw)
    m = R.uniform(-.25, .25, n) * h
    for l in ((liv,) if isinstance(liv, int) else liv):
        for i in range(n):
            j = (i + 1) % n
            for (P, u), (Q, v) in ((((B, -y), (C, m)), ((C, m), (A, y))) if l == 0 else (((B, -y), (A, y)),)): g = lambda W_, k, e: np.array([W_[e, 0], k if np.isscalar(k) else k[e], W_[e, 1]]); a, b, c, d = g(P, u, i), g(P, u, j), g(Q, v, j), g(Q, v, i); N = uni(np.cross(c - a, d - b)); N = N if N @ np.array([A[i, 0] + A[j, 0], 0, A[i, 1] + A[j, 1]]) > 0 else -N; p.metti(l, [a, b, c, d], N, [[0, 1, 2], [0, 2, 3]], lato, **kw)
    p.T = None
def ferri_orlo(p, A, h, T, quanti, lungo=.45):  # tondini che escono dal taglio di un solaio, in fila come nella gabbia
    R = p.R; n = len(A); p.T = T; L = np.linalg.norm(np.roll(A, -1, 0) - A, axis=1)
    for i in R.permutation(np.argsort(-L)[:4])[:2]:
        a, b = A[i], A[(i + 1) % n]; t = (b - a) / L[i]; d = np.array([t[1], 0, -t[0]]); d = d if d @ [a[0] + b[0], 0, a[1] + b[1]] > 0 else -d; k = max(1, min(quanti, int(L[i] / .16))); s = (np.arange(k) + .5) / k; Z.ferri(p, [(*(a + (b - a) * q)[:1], y, (a + (b - a) * q)[1]) for q, y in zip(s, R.choice([-.3, .25], k) * h)], d, lungo, .008, 0, .5, (4, 0))
    p.T = None

def cumulo(d, i):
    W, muro = d['largo'], not d['dietro']; Q = np.array(d['quote'], float); z0, n = -d['dietro'], len(Q) - 1; p = Pezzo(d['nome'], 700 + i, 3); R = p.R; sm = 31 + i; PQ = np.pad(Q, ((1, 2), (1, 2)), 'edge')
    def quota(x, z):  # passa per le quote della griglia, mai sotto il terreno che il gioco disegna tra una e l'altra
        x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); u, v = np.clip(x, 0, W - 1e-6), np.clip(z - z0, 0, n - 1e-6); a, b = u.astype(int), v.astype(int); s, t = u - a, v - b; c = lambda k: np.stack([-.5 * k + k * k - .5 * k ** 3, 1 - 2.5 * k * k + 1.5 * k ** 3, .5 * k + 2 * k * k - 1.5 * k ** 3, -.5 * k * k + .5 * k ** 3], -1); A, B = c(s), c(t)
        q = sum(PQ[b + f, a + g] * B[..., f] * A[..., g] for f in range(4) for g in range(4)); f = PQ[b + 1, a + 1] * (1 - s) * (1 - t) + PQ[b + 1, a + 2] * s * (1 - t) + PQ[b + 2, a + 1] * (1 - s) * t + PQ[b + 2, a + 2] * s * t; fuori = np.hypot(x - u, z - z0 - v); return np.maximum(q, f) - fuori * .5
    def alt(x, z): q = quota(x, z); return q - .15 * ss(.22, .02, q) + .055 * rum(np.stack(np.broadcast_arrays(x, z, 0. * x), -1), 1.7, 3, sm) * ss(-.02, .2, q)
    # che cosa cade, dal più grande al più piccolo: (tipo, punti per la caduta, dati)
    cose = []; k = (Q.sum() / 16) ** .75; scala = min(1.1, .4 + Q.max() * .42); tanti = lambda t, q: range(round(q * k * d.get('misto', {}).get(t, 1)))
    for _ in tanti('solaio', 6): h = R.uniform(.2, .26); cose.append(('solaio', orlo(R, R.uniform(.5, .95) * scala, R.uniform(.38, .7) * scala, R.integers(8, 12)), h))
    for _ in tanti('trave', 2.4): cose.append(('trave', np.array([R.uniform(.7, 1.25) * scala, R.uniform(.13, .16), R.uniform(.12, .15)]), 0))
    for _ in tanti('muro', 9): cose.append(('muro', orlo(R, R.uniform(.26, .62) * scala, R.uniform(.2, .45) * scala, R.integers(7, 10), .24), .28))
    for _ in tanti('asse', 4): cose.append(('asse', np.array([R.uniform(.5, 1.05), .016, R.uniform(.05, .08)]), 0))
    for _ in tanti('telaio', 1.4): cose.append(('telaio', np.array([R.uniform(.4, .6), .03, R.uniform(.55, .7)]), 0))
    for _ in tanti('pezzo', 15): cose.append(('pezzo', orlo(R, R.uniform(.1, .24), R.uniform(.08, .2), R.integers(5, 7), .25), R.uniform(.09, .2)))
    for _ in tanti('mattone', 34): cose.append(('mattone', np.array([.12 * R.choice([.5, .8, 1, 1]), .028, .055]), 0))
    cx = float((Q.sum(0) * np.arange(W + 1)).sum() / Q.sum()); cz = z0 + float((Q.sum(1) * np.arange(n + 1)).sum() / Q.sum()); pezzi = []; alto = 1.6
    for t, A, h in cose:
        if t in ('solaio', 'muro', 'pezzo'): B = A * .95; P = np.concatenate([np.c_[A[:, 0], A[:, 0] * 0 + h / 2, A[:, 1]], np.c_[B[:, 0], B[:, 0] * 0 - h / 2, B[:, 1]]]); m = h * np.ptp(A[:, 0]) * np.ptp(A[:, 1]) * 1500
        else: P = np.array([[a, b, c] for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]) * A; m = 8 * A.prod() * (600 if t in ('asse', 'telaio') else 2200)
        r = float(np.abs(P).max()); largo = 1. if t in ('mattone', 'pezzo') else .72; x = np.clip(R.normal(cx, W * .25 * largo), .5 + r * .6, W - .5 - r * .6); z = np.clip(abs(R.normal(0, n * .27 * largo)) + .25 + r if muro else R.normal(cz, n * .2 * largo), (.2 + r) if muro else z0 + .5, z0 + n - .5 - r * .4)
        G = giro('y', R.uniform(0, 6.3)) @ giro('x', R.normal(0, .5)) @ giro('z', R.normal(0, .5)); alto += .16 + r * .55; pezzi.append((P, G, np.array([x, alto + float(quota(x, z)), z]), max(.3, m)))
    X, T = np.meshgrid(np.arange(-3, W + 3.01, .25), np.arange(z0 - 3 if not muro else 0, z0 + n + 3.01, .25), indexing='ij'); Y = np.maximum(alt(X, T) - AFFONDA * ss(0, .3, quota(X, T)), -.06); fine = cadono(pezzi, np.stack([X, Y, T], -1).reshape(-1, 3), griglia(*X.shape), muro, W)
    conta = dict.fromkeys(('solaio', 'trave', 'muro', 'asse', 'telaio', 'pezzo', 'mattone'), 0); via = 0
    for (t, A, h), (P, *_), (G, c) in zip(cose, pezzi, fine):
        q = P @ G.T + c; g = quota(c[0], c[2])
        if q[:, 0].min() < -.7 or q[:, 0].max() > W + .7 or q[:, 2].max() > z0 + n + .7 or q[:, 2].min() < (.1 if muro else z0 - .7) or c[1] < -.3 or q[:, 1].max() > g + 1.15: via += 1; continue
        conta[t] += 1; T_ = (G, c); f = float(R.choice([.06, .12, .2, .45]))
        if t == 'solaio': pav = str(R.choice(['pavPiastrelle', 'pavCemento', 'cemento', 'cemento', 'pavScacchi'])); zolla(p, A, h, pav, 'internoGrezzo', 'cemento', 0, f, T_); zolla(p, A[::2], h, pav, 'cemento', 'cemento', (1, 2) if np.ptp(A[:, 0]) > 1.1 else 1, f, T_); ferri_orlo(p, A, h, T_, 6)
        elif t == 'muro': zolla(p, A, h, 'muro', str(R.choice(['parati', 'internoCrepe', 'parati2'])), 'sotto', 0, f, T_, .09); zolla(p, A[::2], h, 'muro', 'sotto', 'sotto', 1, f, T_)
        elif t == 'pezzo': zolla(p, A, h, 'cemento', 'cemento', 'cemento', 0, f, T_, .1)
        elif t == 'trave':
            p.T = T_; p.cassa((0, 1), -A, A, 'cemento', sm=.018, fum=f)
            for v in (-1, 1): Z.ferri(p, [(v * A[0], a * A[1] * .6, b * A[2] * .6) for a in (-1, 1) for b in (-1, 1)], (v, 0, 0), .6, .0095, 0, .5, (4, 0))
            p.T = None
        elif t == 'telaio':
            a, _, b = A; p.T = T_
            for u, v in (((-a, -b), (-a + .06, b)), ((a - .06, -b), (a, b * R.uniform(-.2, 1))), ((-a, -b), (a, -b + .06)), ((-a, b - .06), (a * R.uniform(-.3, .6), b))): p.cassa(0, (u[0], -.025, u[1]), (v[0], .025, v[1]), 'infisso', fum=f)
            p.T = None
        else: p.T = T_; p.cassa(0, -A, A, 'assi' if t == 'asse' else str(R.choice(['mattoniRossi', 'sotto'])), fum=f); p.T = None
    # il fondo di calcinacci fini
    for l, passo in ((0, .25), (1, .5), (2, 1.)):
        x = np.linspace(-.25, W + .25, round((W + .5) / passo) + 1); z = np.linspace(.12 if muro else z0 - .25, z0 + n + .25, round((n + .4) / passo) + 1); X, T = np.meshgrid(x, z, indexing='ij'); Y = alt(X, T) + (.04 if l == 2 else 0); G = np.stack([X, Y, T], -1); N = normali(G).reshape(-1, 3); N *= np.sign(N[:, 1:2] + 1e-9); F = griglia(*X.shape); F = F[Y.ravel()[F].max(1) > -.135]; p.metti(l, G.reshape(-1, 3), N, F, 'detriti', fum=.05)
    def posto(orli=False):  # un punto a caso sul cumulo, o vicino al suo orlo
        while True:
            x, z = R.uniform(-.3, W + .3), R.uniform(.35 if muro else z0 - .3, z0 + n + .3); q = float(quota(x, z))
            if (-.12 < q < .2) if orli else q > .12: return x, z, max(float(alt(np.array(x), np.array(z))), -.1)
    for j in range(round(60 * k)): x, z, y = posto(j % 2 == 0); Z.sasso(p, np.array([x, y + .01, z]), R.uniform(.035, .12), str(R.choice(['cemento', 'cemento', 'mattoniRossi', 'sotto'])))
    for j in range(round(22 * k)): x, z, y = posto(j % 2 == 0); a = .12 * R.choice([.4, .6, 1]); p.T = (giro('y', R.uniform(0, 6.3)) @ giro('x', R.uniform(-.5, .5)) @ giro('z', R.uniform(-.4, .4)), np.array([x, y + .015, z])); p.cassa(0, (-a, -.028, -.055), (a, .028, .055), 'mattoniRossi', fum=.1); p.T = None
    for _ in range(round(5 * k)):  # tondini lunghi che spuntano dal cumulo
        x, z, y = posto(); a, l, c = R.uniform(0, 6.3), R.uniform(.7, 1.7), R.uniform(.3, 1.1); s = np.linspace(0, 1, 7); v = np.array([math.cos(a), 0, abs(math.sin(a)) if muro else math.sin(a)]); q = np.array([x, y - .1, z]) + v * (np.sin(s * 1.8) * l * .6)[:, None] + np.array([0, 1, 0]) * ((s * 1.5 - s ** 2 * c) * l * .7)[:, None]; p.tubo(q, .009, 'ferro', (4, 0), False)
    dico(' ', d['nome'], 'rimasti', conta, 'via', via); return p

if __name__ == '__main__':
    T = {d['nome']: (d, i) for i, d in enumerate(cumuli())}
    for n in (T if arg[0] == 'tutti' else arg[0].split(',')):
        try: cumulo(*T[n]).fine(1.4).scrivi(FUORI)
        except Exception: import traceback; traceback.print_exc(); dico('ERRORE', n)
