# Costruisce gli zombie partendo dai corpi CC0 di MakeHuman.
# Uso: Blender -b --factory-startup --python-use-system-env -P zombie.py -- <variante|tutte> [cartella dati] [cartella uscita]
# Passi: corpo deformato, posa delle dita e della mandibola, vestiti con simulazione di stoffa, ferite, sangue,
# maglia leggera, cottura delle superfici (colore, normali, ruvidità, ombra), pesi delle 20 ossa.
import bpy, sys, os, json, math, time
import numpy as np
from mathutils import Vector, Matrix, Quaternion
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree

arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['uomo']
CHI = arg[0]; DATI = arg[1] if len(arg) > 1 else '/tmp/cnp/mh/dati'; FUORI = arg[2] if len(arg) > 2 else '/tmp/cnp/zombie'
os.makedirs(FUORI, exist_ok=True)
T0 = time.time()
def dico(*a): print('[%5.1fs]' % (time.time() - T0), *a, flush=True)

# ---------------------------------------------------------------- varianti
V = {
 'uomo':     dict(seme=11, corpo={'caucasian-male-young': .8, 'african-male-young': .2, 'universal-male-young-averagemuscle-averageweight': .5, 'universal-male-young-minmuscle-minweight': .6}, alto=1.76,
                  pelle=(.40,.37,.30), maglia=dict(col=(.10,.13,.17), manica=.42, tipo='tinta'), calzoni=dict(col=(.055,.075,.12), gamba=1.0), scarpe=(.05,.045,.04), capelli=(.035,.025,.018), pelata=0),
 'operaio':  dict(seme=23, corpo={'caucasian-male-old': .6, 'caucasian-male-young': .4, 'universal-male-old-averagemuscle-averageweight': .7, 'universal-male-old-minmuscle-maxweight': .3}, alto=1.73,
                  pelle=(.42,.36,.29), maglia=dict(col=(.42,.17,.03), manica=.95, tipo='gilet'), calzoni=dict(col=(.10,.09,.07), gamba=1.0), scarpe=(.09,.06,.035), capelli=(.10,.09,.08), pelata=.7),
 'completo': dict(seme=37, corpo={'caucasian-male-old': .5, 'asian-male-young': .5, 'universal-male-old-averagemuscle-averageweight': .8, 'universal-male-old-minmuscle-maxweight': .2}, alto=1.78,
                  pelle=(.39,.38,.31), maglia=dict(col=(.045,.047,.055), manica=1.0, tipo='giacca'), calzoni=dict(col=(.04,.042,.05), gamba=1.0), scarpe=(.025,.02,.018), capelli=(.05,.045,.04), pelata=.3),
 'donna':    dict(seme=41, corpo={'caucasian-female-young': .7, 'african-female-young': .3, 'universal-female-young-averagemuscle-averageweight': .5, 'universal-female-young-minmuscle-minweight': .5}, alto=1.66,
                  pelle=(.43,.40,.33), maglia=dict(col=(.30,.055,.05), manica=.62, tipo='tinta'), calzoni=dict(col=(.075,.09,.13), gamba=.86), scarpe=None, capelli=(.06,.035,.02), pelata=0, lunghi=True),
 'medico':   dict(seme=53, corpo={'asian-female-old': .5, 'caucasian-female-old': .5, 'universal-female-old-averagemuscle-averageweight': .7, 'universal-female-old-minmuscle-minweight': .3}, alto=1.63,
                  pelle=(.44,.41,.35), maglia=dict(col=(.50,.49,.44), manica=1.0, tipo='camice'), calzoni=dict(col=(.12,.24,.24), gamba=1.0), scarpe=(.35,.34,.31), capelli=(.22,.21,.19), pelata=0, lunghi=True),
 'gonfio':   dict(seme=67, corpo={'caucasian-male-young': .5, 'african-male-old': .5, 'universal-male-young-averagemuscle-maxweight': 1.0, 'stomach-pregnant-incr': .9}, alto=1.74, gonfia=.5,
                  pelle=(.40,.40,.24), maglia=dict(col=(.36,.35,.30), manica=.30, tipo='canotta', alta=.13), calzoni=dict(col=(.13,.11,.08), gamba=.55), scarpe=None, capelli=(.04,.03,.02), pelata=.9),
 'militare': dict(seme=71, corpo={'african-male-young': .6, 'caucasian-male-young': .4, 'universal-male-young-maxmuscle-averageweight': .7, 'universal-male-young-averagemuscle-averageweight': .3}, alto=1.80,
                  pelle=(.33,.28,.22), maglia=dict(col=(.13,.14,.085), manica=1.0, tipo='mimetica'), calzoni=dict(col=(.13,.14,.085), gamba=1.0, mimetica=True), scarpe=(.05,.04,.03), capelli=(.02,.018,.015), pelata=.4, corazza=True),
 'colosso':  dict(seme=83, corpo={'african-male-old': .5, 'caucasian-male-young': .5, 'universal-male-young-maxmuscle-maxweight': 1.0, 'torso-vshape-incr': .8, 'torso-muscle-dorsi-incr': .9, 'torso-muscle-pectoral-incr': .8}, alto=1.95, gonfia=.25,
                  pelle=(.34,.31,.27), maglia=None, calzoni=dict(col=(.07,.075,.08), gamba=.8), scarpe=None, capelli=(.02,.02,.02), pelata=1.0),
}
OSSA = ['bacino','colonna1','colonna2','collo','testa','mandibola','spallaS','braccioS','avambraccioS','manoS','spallaD','braccioD','avambraccioD','manoD','cosciaS','stincoS','piedeS','cosciaD','stincoD','piedeD']
PADRE = [-1,0,1,2,3,4,2,6,7,8,2,10,11,12,0,14,15,0,17,18]
TESTA_OSSO = ['pelvis_mezzo','spine05____head','spine03____head','neck01____head','head____head','jaw____head',
  'shoulder01.L____head','upperarm01.L____head','lowerarm01.L____head','wrist.L____head','shoulder01.R____head','upperarm01.R____head','lowerarm01.R____head','wrist.R____head',
  'upperleg01.L____head','lowerleg01.L____head','foot.L____head','upperleg01.R____head','lowerleg01.R____head','foot.R____head']
def osso_di(n):
    l = 'S' if n.endswith('.L') else 'D'; b = n.split('.')[0]
    if b in ('root','pelvis'): return 'bacino'
    if b in ('spine05','spine04'): return 'colonna1'
    if b in ('spine03','spine02','spine01','breast'): return 'colonna2'
    if b.startswith('neck'): return 'collo'
    if b in ('jaw','special04','oris02','oris01','oris06','oris07') or b.startswith('tongue'): return 'mandibola'
    if b in ('clavicle','shoulder01'): return 'spalla' + l
    if b.startswith('upperarm'): return 'braccio' + l
    if b.startswith('lowerarm'): return 'avambraccio' + l
    if b == 'wrist' or b.startswith('metacarpal') or b.startswith('finger'): return 'mano' + l
    if b.startswith('upperleg'): return 'coscia' + l
    if b.startswith('lowerleg'): return 'stinco' + l
    if b == 'foot' or b.startswith('toe'): return 'piede' + l
    return 'testa'

# ---------------------------------------------------------------- lettura dei dati
def leggi_base():
    v, f, g = [], [], []; gr = ''
    with open(DATI + '/base.obj') as fp:
        for r in fp:
            if r.startswith('v '): v.append([float(x) for x in r[2:].split()])
            elif r.startswith('g '): gr = r[2:].strip()
            elif r.startswith('f '): f.append([int(p.split('/')[0]) - 1 for p in r[2:].split()]); g.append(gr)
    return np.array(v), f, g
def bersaglio(nome, n):
    d = np.zeros((n, 3))
    with open(f'{DATI}/{nome}.target') as fp:
        for r in fp:
            if r[0] == '#' or not r.strip(): continue
            i, x, y, z = r.split()[:4]; d[int(i)] = (float(x), float(y), float(z))
    return d
BV, BF, BG = leggi_base(); NB = len(BV)
SCH = json.load(open(DATI + '/default.mhskel')); PESI_MH = json.load(open(DATI + '/default_weights.mhw'))['weights']
W20 = np.zeros((NB, 20))
for o, l in PESI_MH.items():
    k = OSSA.index(osso_di(o))
    for i, p in l: W20[i, k] += p
def giunto(v, n):
    if n == 'pelvis_mezzo': return (giunto(v, 'upperleg01.L____head') + giunto(v, 'upperleg01.R____head')) / 2 + np.array([0, .035, 0])  # metri: qui il corpo e' gia' in scala
    return v[SCH['joints'][n]].mean(axis=0)
def liscio(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# rumore 3D semplice e veloce per le maschere sui vertici
def rumore(p, scala, seme=0, ott=4):
    r = np.random.RandomState(seme); tab = r.rand(65536)
    def base(q):
        i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f); s = 0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    h = ((i[:,0]+dx) * 73856093 ^ (i[:,1]+dy) * 19349663 ^ (i[:,2]+dz) * 83492791) & 65535
                    w = (f[:,0] if dx else 1-f[:,0]) * (f[:,1] if dy else 1-f[:,1]) * (f[:,2] if dz else 1-f[:,2]); s = s + tab[h] * w
        return s
    s, a, t = 0, .5, 0; q = p * scala
    for k in range(ott): s = s + base(q + k * 17.3) * a; t += a; a *= .5; q = q * 2.03
    return s / t

# ---------------------------------------------------------------- oggetti di Blender (z in alto: x, -z, y)
def aB(v): return np.stack([v[:,0], -v[:,2], v[:,1]], axis=1)
def daB(v): return np.stack([v[:,0], v[:,2], -v[:,1]], axis=1)
def crea(nome, v, f, mat=None):
    m = bpy.data.meshes.new(nome); m.from_pydata(aB(np.asarray(v)).tolist(), [], [list(x) for x in f]); m.update()
    o = bpy.data.objects.new(nome, m); bpy.context.scene.collection.objects.link(o)
    for p in m.polygons: p.use_smooth = True
    if mat: m.materials.append(mat)
    return o
def leggi(o, valutato=False):
    if valutato: dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); m = e.to_mesh()
    else: m = o.data
    a = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', a); r = daB(a.reshape(-1, 3))
    if valutato: e.to_mesh_clear()
    return r
def normali(o):
    m = o.data; a = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('normal', a); return daB(a.reshape(-1, 3))
def scrivi(o, v): o.data.vertices.foreach_set('co', aB(v).ravel()); o.data.update()
def attr(o, nome, x):
    a = o.data.attributes.get(nome) or o.data.attributes.new(nome, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(x, dtype=np.float32))
def attr_col(o, nome, c):
    a = o.data.attributes.get(nome) or o.data.attributes.new(nome, 'FLOAT_COLOR', 'POINT'); q = np.ones((len(c), 4), dtype=np.float32); q[:, :3] = c; a.data.foreach_set('color', q.ravel())
def attiva(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def applica(o, mod): attiva(o); bpy.ops.object.modifier_apply(modifier=mod.name)
def suddividi(o, n):
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = n; m.render_levels = n; m.boundary_smooth = 'PRESERVE_CORNERS'; applica(o, m)
def riduci(o, tri):
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > tri: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tri / n; m.use_collapse_triangulate = True; applica(o, m)
def sotto(f, tieni, mappa=None):
    """tiene solo le facce scelte e rinumera i vertici: restituisce (indici vecchi, facce nuove)"""
    usati = sorted({i for x in f for i in x}) if tieni is None else sorted({i for x in tieni for i in x})
    m = {v: k for k, v in enumerate(usati)}; return usati, [[m[i] for i in x] for x in (f if tieni is None else tieni)]
def bordo(facce):
    c = {}
    for x in facce:
        for a, b in zip(x, x[1:] + x[:1]): k = (min(a, b), max(a, b)); c[k] = c.get(k, 0) + 1
    return {i for k, n in c.items() if n == 1 for i in k}

# ---------------------------------------------------------------- materiali di Blender
def materiale(nome, tipo, **k):
    m = bpy.data.materials.new(nome); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; N.clear()
    out = N.new('ShaderNodeOutputMaterial'); b = N.new('ShaderNodeBsdfPrincipled'); L.new(b.outputs[0], out.inputs[0])
    def at(n): x = N.new('ShaderNodeAttribute'); x.attribute_name = n; return x
    col = at('colore'); ruv = at('ruvido')
    co = N.new('ShaderNodeTexCoord')
    fine = N.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = k.get('fine', 260); fine.inputs['Detail'].default_value = 5; L.new(co.outputs['Object'], fine.inputs['Vector'])
    # il colore dei vertici, rotto da un rumore fine
    mp = N.new('ShaderNodeMapRange'); mp.inputs['From Min'].default_value = .3; mp.inputs['From Max'].default_value = .7; mp.inputs['To Min'].default_value = 1 - k.get('varia', .22); mp.inputs['To Max'].default_value = 1 + k.get('varia', .22); L.new(fine.outputs[0], mp.inputs[0])
    mol = N.new('ShaderNodeVectorMath'); mol.operation = 'SCALE'; L.new(col.outputs['Color'], mol.inputs[0]); L.new(mp.outputs[0], mol.inputs['Scale'])
    L.new(mol.outputs[0], b.inputs['Base Color']); L.new(ruv.outputs['Fac'], b.inputs['Roughness'])
    if tipo == 'stoffa':
        # trama del tessuto: due onde incrociate
        a = N.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value = 420; a.inputs['Detail'].default_value = 2; L.new(co.outputs['Object'], a.inputs['Vector'])
        g = N.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 45; g.inputs['Detail'].default_value = 6; L.new(co.outputs['Object'], g.inputs['Vector'])
        s = N.new('ShaderNodeMath'); s.operation = 'MULTIPLY_ADD'; L.new(a.outputs[0], s.inputs[0]); s.inputs[1].default_value = .25; L.new(g.outputs[0], s.inputs[2])
        bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .55; bu.inputs['Distance'].default_value = .004; L.new(s.outputs[0], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
    else:
        vo = N.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = 130; L.new(co.outputs['Object'], vo.inputs['Vector'])
        g = N.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 70; g.inputs['Detail'].default_value = 7; L.new(co.outputs['Object'], g.inputs['Vector'])
        s = N.new('ShaderNodeMath'); s.operation = 'MULTIPLY_ADD'; L.new(vo.outputs[0], s.inputs[0]); s.inputs[1].default_value = .5; L.new(g.outputs[0], s.inputs[2])
        bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .5; bu.inputs['Distance'].default_value = .003; L.new(s.outputs[0], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
    e = 1.0 if tipo == 'stoffa' else 0.0; b.inputs['Emission Color'].default_value = (e, e, e, 1); b.inputs['Emission Strength'].default_value = 1.0 if e else 0.0
    b.inputs['Specular IOR Level'].default_value = .4
    return m

# ---------------------------------------------------------------- posa: mandibola aperta e dita ad artiglio
def rot(asse, a):
    asse = asse / np.linalg.norm(asse); q = Quaternion(Vector(asse), a).to_matrix(); return np.array(q)
def piega(v, w, p, R):
    i = np.nonzero(w > 1e-4)[0]; q = (v[i] - p) @ R.T + p; v[i] += (q - v[i]) * np.clip(w[i], 0, 1)[:, None]
def pesi(nomi):
    w = np.zeros(NB)
    for n in nomi:
        for i, p in PESI_MH.get(n, []): w[i] += p
    return w
def posa(v, rs):
    j = giunto(v, 'jaw____head'); piega(v, W20[:, 5], j, rot(np.array([1., 0, 0]), math.radians(rs.uniform(9, 15))))
    for l in ('L', 'R'):
        pol = giunto(v, f'wrist.{l}____head'); a = giunto(v, f'finger2-1.{l}____head'); b = giunto(v, f'finger5-1.{l}____head')
        n = np.cross(a - pol, b - pol); n /= np.linalg.norm(n)
        d1 = giunto(v, f'finger3-2.{l}____head') - giunto(v, f'finger3-1.{l}____head'); d3 = giunto(v, f'finger3-3.{l}____tail') - giunto(v, f'finger3-3.{l}____head')
        if np.dot(d3 / np.linalg.norm(d3) - d1 / np.linalg.norm(d1), n) < 0: n = -n
        for k in range(1, 6):
            for f in range(1, 4):
                p = giunto(v, f'finger{k}-{f}.{l}____head'); q = giunto(v, f'finger{k}-{f}.{l}____tail'); d = q - p
                g = math.radians((10 if k == 1 else 22) * rs.uniform(.5, 1.5) * (1.25 if f == 2 else .8))
                piega(v, pesi([f'finger{k}-{h}.{l}' for h in range(f, 4)]), p, rot(np.cross(d, n), g))
    return v

def srotola(o, dire):
    """cuciture tra facce rivolte da parti opposte, poi distensione"""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); bm.normal_update()
    n = np.array([daB(np.array([f.normal[:]]))[0] for f in bm.faces]); c = np.array([daB(np.array([f.calc_center_median()[:]]))[0] for f in bm.faces])
    vic = [[g.index for e in f.edges for g in e.link_faces if g is not f] for f in bm.faces]
    for _ in range(3): n = np.array([n[i] + n[v].sum(axis=0) if v else n[i] for i, v in enumerate(vic)]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9
    lab = (np.einsum('ij,ij->i', n, dire(c)) > 0).astype(int)
    for _ in range(4): # togli le isole piccole
        visto = -np.ones(len(lab), int); k = 0
        for s in range(len(lab)):
            if visto[s] >= 0: continue
            pila, comp = [s], [s]; visto[s] = k
            while pila:
                x = pila.pop()
                for y in vic[x]:
                    if visto[y] < 0 and lab[y] == lab[s]: visto[y] = k; pila.append(y); comp.append(y)
            if len(comp) < 14 and any(lab[y] != lab[s] for x in comp for y in vic[x]): lab[comp] = 1 - lab[s]
            k += 1
    for e in bm.edges: e.seam = bool(len(e.link_faces) == 2 and lab[e.link_faces[0].index] != lab[e.link_faces[1].index])
    bm.to_mesh(o.data); bm.free(); attiva(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.002); bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- costruzione di una variante
def costruisci(nome):
    c = V[nome]; rs = np.random.RandomState(c['seme']); dico('==', nome)
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    v = BV.copy(); extra = {'l-cheek-volume-decr': .8, 'r-cheek-volume-decr': .8, 'l-cheek-inner-decr': .7, 'r-cheek-inner-decr': .7, 'head-fat-decr': .6, 'head-age-incr': .35} if not c.get('gonfia') else {'head-age-incr': .3}
    for t, w in {**c['corpo'], **extra}.items(): v += bersaglio(t, NB) * w
    corpoV = np.unique(np.array([i for f, g in zip(BF, BG) if g == 'body' for i in f])); ymin = v[corpoV, 1].min(); s = c['alto'] / (v[corpoV, 1].max() - ymin)
    v = (v - np.array([0, ymin, 0])) * s; posa(v, rs)
    J = np.array([giunto(v, n) for n in TESTA_OSSO]); G = lambda n: giunto(v, n)
    occhi = [G('eye.L____head'), G('eye.R____head')]; bocca = v[[i for i, _ in PESI_MH['oris05']]].mean(axis=0); yo = occhi[0][1]
    regione = W20.argmax(axis=1); cima = v[corpoV, 1].max()

    # --- corpo fitto
    fc = [f for f, g in zip(BF, BG) if g == 'body']; usati, fc = sotto(fc, None); base = v[usati]; Wb = W20[usati]
    corpo = crea('corpo', base, fc); suddividi(corpo, 2); p = leggi(corpo); n = normali(corpo); dico('corpo', len(p))
    kd = KDTree(len(base)); [kd.insert(Vector(q), i) for i, q in enumerate(base)]; kd.balance()
    def pesi_vicini(q, k=4):
        out = np.zeros((len(q), 20))
        for i, x in enumerate(q):
            for (_, j, d) in kd.find_n(Vector(x), k): out[i] += Wb[j] / (d + 1e-3)
        return out / out.sum(axis=1)[:, None]
    Wp = pesi_vicini(p, 2); reg = Wp.argmax(axis=1)

    # --- ferite: centri scelti sulla pelle, con scavo e colature
    fer = []
    def scegli(osso, cond, r, prof): 
        i = np.nonzero((Wp[:, OSSA.index(osso)] > .75) & cond(p, n))[0]
        if len(i): q = p[rs.choice(i)]; fer.append((q, r, prof))
    lato = 1 if rs.rand() < .5 else -1
    scegli('testa', lambda p, n: (abs(p[:,1] - bocca[1] - .025) < .02) & (p[:,0] * lato > .032) & (n[:,2] > .2), .024, .005)
    scegli('testa', lambda p, n: (p[:,1] > yo + .035) & (n[:,2] > -.2), .022, .003)
    scegli('collo', lambda p, n: (p[:,0] * lato < 0) & (abs(n[:,0]) > .6), .036, .008)
    for o in ('avambraccioS', 'avambraccioD', 'braccioS', 'braccioD', 'stincoS', 'stincoD', 'manoS', 'manoD', 'colonna2', 'colonna1', 'cosciaD', 'spallaS'): 
        for _ in range(rs.randint(1, 3)): scegli(o, lambda p, n: n[:,2] > -.3, rs.uniform(.018, .05), rs.uniform(.003, .009))
    def maschere(p, n, tessuto=False):
        ferita = np.zeros(len(p)); sangue = np.zeros(len(p)); n1 = rumore(p, 38, 5); n2 = rumore(p * np.array([1, .12, 1]), 75, 8, 3); n3 = rumore(p, 9, 3)
        for (q, r, prof) in fer:
            d = np.linalg.norm(p - q, axis=1) / r + (n1 - .5) * 1.3; ferita = np.maximum(ferita, 1 - liscio(.5, .95, d)); sangue = np.maximum(sangue, 1 - liscio(1.15, 2.5, d))
            giu = q[1] - p[:,1]; lar = np.linalg.norm((p - q)[:, [0, 2]], axis=1) / (r * 1.1); sangue = np.maximum(sangue, (1 - liscio(.4, 1.1, lar)) * liscio(0, .01, giu) * (1 - liscio(.08, .30, giu + n2 * .12)) * liscio(.44, .56, n2))
        # bocca, mento e petto
        d = np.linalg.norm((p - bocca) * np.array([1.0, .75, .8]), axis=1); davanti = liscio(-.1, .35, n[:,2])
        sangue = np.maximum(sangue, (1 - liscio(.022, .058, d + (n1 - .5) * .05)) * davanti)
        giu = bocca[1] - p[:,1]; sangue = np.maximum(sangue, (1 - liscio(.03, .10, abs(p[:,0]) + (n3 - .5) * .10)) * liscio(0, .02, giu) * (1 - liscio(.12, .42, giu + n2 * .15)) * liscio(.40, .55, n2 * .6 + n1 * .4) * davanti)
        # mani e avambracci
        m = np.maximum(sum(pw[:, OSSA.index(o)] for o in ('manoS', 'manoD')) * liscio(.35, .6, n1 * .5 + n3 * .5), 0) if (pw := pesi_vicini(p[::1], 1)) is not None else 0
        return ferita, np.maximum(sangue, m * .85), n1, n2, n3
    ferita, sangue, n1, n2, n3 = maschere(p, n)
    for (q, r, prof) in fer: d = np.linalg.norm(p - q, axis=1) / r + (n1 - .5) * 1.1; p = p - n * (prof * (1 - liscio(.35, .85, d)) - prof * .35 * np.exp(-((d - .95) / .18) ** 2))[:, None]
    if c.get('gonfia'): # bolle e bubboni
        for _ in range(int(120 * c['gonfia'])):
            i = rs.randint(len(p)); r = rs.uniform(.008, .03); d = np.linalg.norm(p - p[i], axis=1) / r; k = np.sqrt(np.clip(1 - d * d, 0, 1)); p = p + n * (k * r * .55)[:, None]; sangue = np.maximum(sangue, .35 * k * (rs.rand() < .4))

    # --- capelli: calotta sollevata a ciocche
    ct = J[4]; zc = v[corpoV][:, 2]; tz = (p[:,2] - (occhi[0][2] - .085)) / .09
    attacco = (ct[1] - .01) + ((yo + .055) - (ct[1] - .01)) * liscio(-.35, .85, tz); ang = np.arctan2(p[:,0], p[:,2] - occhi[0][2] + .08)
    ciocche = rumore(np.stack([ang * 9, p[:,1] * 6 + n3 * 1.5, p[:,2] * 9], axis=1), 3.2, 31, 3)
    cap = liscio(-.016, .016, p[:,1] - attacco + (n1 - .5) * .03 + (ciocche - .5) * .055) * (reg == 4) * (abs(p[:,0]) < .10); 
    if c['pelata'] > 0: cap *= liscio(c['pelata'] * .62, c['pelata'] * .62 + .12, n3 * .6 + ciocche * .4)
    p = p + n * (cap ** 2 * (.001 + .013 * ciocche))[:, None]; scrivi(corpo, p)

    # --- colore della pelle
    P = np.array(c['pelle']); k = rumore(p, 14, 77); col = P[None] * (.72 + .5 * k)[:, None]
    livido = liscio(.50, .72, rumore(p, 6.5, 12)); col = col * (1 - livido[:, None] * .55) + np.array([.17, .13, .17]) * (livido * .55)[:, None]
    vene = np.exp(-(abs(rumore(p, 26, 91, 3) - .5) / .012) ** 2) * liscio(.45, .6, n3); col = col * (1 - vene[:, None] * .45) + np.array([.10, .12, .15]) * (vene * .45)[:, None]
    for o in occhi: d = np.linalg.norm((p - o) * np.array([1, 1.1, .7]), axis=1); m = 1 - liscio(.014, .036, d); col = col * (1 - .78 * m[:, None]) + np.array([.055, .022, .024]) * (.78 * m)[:, None]
    lab = (Wp[:, 5] > .15) & (np.linalg.norm(p - bocca, axis=1) < .03); col[lab] *= .55
    dentro = (np.linalg.norm((p - bocca) * np.array([.8, 1.2, 1]), axis=1) < .035) & (n[:,2] < -.15); col[dentro] = (.05, .008, .008)
    sporco = liscio(.45, .75, rumore(p, 11, 44)) * .5 + (1 - liscio(.02, .16, p[:,1])) * .55; col = col * (1 - sporco[:, None] * .62) + np.array([.035, .028, .02]) * (sporco * .62)[:, None]
    CAP = np.array(c['capelli']); col = col * (1 - cap[:, None]) + CAP[None] * (.45 + 1.1 * ciocche)[:, None] * cap[:, None]
    rosso = np.array([.085, .010, .007]) * (.55 + n1)[:, None]; col = col * (1 - sangue[:, None] * .9) + rosso * (sangue * .9)[:, None]
    carne = (np.array([.20, .022, .016])[None] * (.35 + 1.3 * n1[:, None])) * (1 - .75 * liscio(.6, 1, ferita))[:, None]; col = col * (1 - ferita[:, None]) + carne * ferita[:, None]
    attr_col(corpo, 'colore', col); attr(corpo, 'ruvido', np.clip(.62 - .12 * k + .25 * cap - .30 * np.maximum(sangue * liscio(.45, .6, n1), ferita), .22, .95))
    mPelle = materiale('pelle', 'pelle'); corpo.data.materials.append(mPelle); alti = [corpo]; dico('pelle dipinta, ferite', len(fer))

    # --- occhi, denti, lingua
    for g, cc, r in (('helper-l-eye', None, .16), ('helper-r-eye', None, .16), ('helper-upper-teeth', (.34, .27, .15), .35), ('helper-lower-teeth', (.30, .23, .12), .35), ('helper-tongue', (.10, .02, .02), .4)):
        f = [f for f, h in zip(BF, BG) if h == g]; u, f = sotto(f, None); o = crea(g, v[u], f, mPelle); suddividi(o, 1); q = leggi(o)
        if cc is None:
            ce = occhi[0] if g == 'helper-l-eye' else occhi[1]; m = q.mean(axis=0); d = np.hypot(q[:,0] - m[0], q[:,1] - m[1]) / (q[:,2] > m[2]); d[~np.isfinite(d)] = 1
            C = np.tile(np.array([.62, .59, .47]), (len(q), 1)); C[d < .0062] = (.40, .45, .44); C[d < .0024] = (.05, .055, .055); C *= (1 - .6 * liscio(.007, .013, d))[:, None]; C[:,0] += .10 * liscio(.007, .012, d)
        else: C = np.array(cc)[None] * (.5 + .9 * rumore(q, 160, 3))[:, None]; 
        attr_col(o, 'colore', C); attr(o, 'ruvido', np.full(len(q), r)); alti.append(o)

    # --- stoffa
    bassi = []; interi = []
    for o in list(alti):
        if o.name.startswith(('helper-l-eye', 'helper-r-eye')): d = o.copy(); d.data = o.data.copy(); d.data.materials.clear(); sc.collection.objects.link(d); d.name = 'occhio_basso'; d['osso'] = 4; bassi.append((d, 36, 'z'))
    collis = crea('collisione', base, sotto([f for f, g in zip(BF, BG) if g == 'body'], None)[1]); suddividi(collis, 1); collis.hide_render = True
    bvh = BVHTree.FromPolygons([Vector(x) for x in leggi(collis)], [list(q.vertices) for q in collis.data.polygons])
    ty = [i for i in range(NB)]; aderente = [f for f, g in zip(BF, BG) if g == 'helper-tights']; gonna = [f for f, g in zip(BF, BG) if g == 'helper-skirt']
    def param(q, W):
        """parti lungo braccio e gamba: 0 all'attacco, 1 a polso o caviglia"""
        br = np.zeros(len(q)); ga = np.zeros(len(q))
        for l, (a, b, d) in {'S': (7, 8, 9), 'D': (11, 12, 13)}.items():
            for (x, y, z0) in ((a, b, 0), (b, d, .5)):
                e = J[y] - J[x]; t = np.clip(((q - J[x]) @ e) / (e @ e), 0, 1); lat = W[:, a - 1] + W[:, a] + W[:, b] + W[:, d] > .5; br = np.where(lat, np.maximum(br, np.where(t > 0, z0 + t * .5, 0)), br)
        for (a, b, d) in ((14, 15, 16), (17, 18, 19)):
            for (x, y, z0) in ((a, b, 0), (b, d, .5)):
                e = J[y] - J[x]; t = np.clip(((q - J[x]) @ e) / (e @ e), 0, 1); lat = W[:, a] + W[:, b] + W[:, d] > .5; ga = np.where(lat, np.maximum(ga, np.where(t > 0, z0 + t * .5, 0)), ga)
        return br, ga
    vita = J[0][1] + .085; anca = J[14][1]
    def capo(nome, facce, scelta, gonfio, spilli, cresci, tri, strappo, fotog=36):
        u, f = sotto(facce, None); q = v[u]; W = pesi_vicini(q, 3); br, ga = param(q, W); ok = scelta(q, br, ga, W); f2 = [x for x in f if all(ok[i] for i in x)]
        if not f2: return None
        u2, f2 = sotto(f2, f2); q = q[u2]; o = crea(nome, q, f2); suddividi(o, 2); q = leggi(o); nn = normali(o); W = pesi_vicini(q, 3); br, ga = param(q, W)
        q = q + nn * gonfio
        for i, x in enumerate(q):
            h, m, _, d = bvh.find_nearest(Vector(x))
            if h is not None:
                fuori = (Vector(x) - h).dot(m)
                if fuori < .007: q[i] = np.array(h + m * .009)
        scrivi(o, q)
        g = o.vertex_groups.new(name='spilli'); pin = spilli(q, br, ga); [g.add([i], float(w), 'REPLACE') for i, w in enumerate(pin) if w > .01]
        m = o.modifiers.new('stoffa', 'CLOTH'); st = m.settings; st.quality = 6; st.mass = .25; st.tension_stiffness = 12; st.compression_stiffness = 12; st.shear_stiffness = 5; st.bending_stiffness = .35; st.air_damping = 2
        st.vertex_group_mass = 'spilli'; st.pin_stiffness = 1; st.shrink_min = -cresci; m.collision_settings.distance_min = .004; m.collision_settings.collision_quality = 3; m.collision_settings.use_self_collision = False; m.point_cache.frame_start = 1; m.point_cache.frame_end = fotog
        for x in bpy.data.objects: 
            if x.type == 'MESH' and x is not o: x.hide_viewport = x is not collis
        if not any(mm.type == 'COLLISION' for mm in collis.modifiers): collis.modifiers.new('urto', 'COLLISION'); collis.collision.thickness_outer = .003; collis.collision.cloth_friction = 12
        prima = leggi(o)
        for k in range(1, fotog + 1): sc.frame_set(k)
        dopo = leggi(o, True); mosso = np.linalg.norm(dopo - prima, axis=1)
        if not np.isfinite(dopo).all() or np.percentile(mosso, 95) > .25: dico('  simulazione scartata', nome); dopo = prima + nn * (rumore(prima, 22, 9)[:, None] - .5) * .02
        o.modifiers.clear(); sc.frame_set(1); scrivi(o, dopo); dico('  ', nome, len(dopo), 'spostamento medio %.3f' % mosso.mean())
        for x in bpy.data.objects: x.hide_viewport = False
        # orlo strappato: facce tolte vicino al bordo secondo un rumore
        q = dopo; W = pesi_vicini(q, 1); br, ga = param(q, W); taglio = strappo(q, br, ga, rumore(q * np.array([1, .35, 1]), 26, c['seme'] + 3, 3))
        fa = [list(pp.vertices) for pp in o.data.polygons]; tieni = [x for x in fa if not any(taglio[i] for i in x)]; u3, f3 = sotto(fa, tieni); bpy.data.objects.remove(o); q = q[u3]
        intero = crea(nome + '_i', q, f3); interi.append(intero); return intero, tri
    def bucata(o, quanti, zona=None):
        q = leggi(o); m = np.zeros(len(q), bool); r1 = rumore(q, 30, 61); 
        for (cen, r, _) in fer: m |= np.linalg.norm(q - cen, axis=1) / (r * 1.25) + (r1 - .5) * 1.1 < .8
        for _ in range(quanti): cen = q[rs.randint(len(q))]; r = rs.uniform(.014, .038); m |= np.linalg.norm((q - cen) * np.array([1, rs.uniform(.4, 1), 1]), axis=1) / r + (r1 - .5) * 1.2 < .75
        fa = [list(pp.vertices) for pp in o.data.polygons]; tieni = [x for x in fa if not any(m[i] for i in x)]; u, f = sotto(fa, tieni); h = crea(o.name + '_b', q[u], f)
        so = h.modifiers.new('spessore', 'SOLIDIFY'); so.thickness = .0025; so.offset = 0; applica(h, so); suddividi(h, 1); return h
    def tinta_stoffa(h, C, sbiadito=.35):
        q = leggi(h); nn = normali(h); f, sg, a1, a2, a3 = maschere(q, nn, True); C = np.asarray(C, float); C = np.tile(C, (len(q), 1)) if C.ndim == 1 else C
        C = C * (.72 + .55 * rumore(q, 7, 15))[:, None]; sb = liscio(.45, .7, rumore(q, 4, 19)) * sbiadito; C = C * (1 - sb[:, None]) + (C.mean(axis=1, keepdims=True) * .6 + .06) * sb[:, None]
        fa = liscio(.42, .75, rumore(q, 8, 28)) * .55 + (1 - liscio(.03, .35, q[:,1])) * .55; C = C * (1 - fa[:, None] * .7) + np.array([.045, .036, .026]) * (fa * .7)[:, None]
        schizzi = liscio(.63, .70, rumore(q, 34, 52)) * liscio(.5, .62, rumore(q, 5, 53)); sg = np.maximum(sg, schizzi * .85)
        C = C * (1 - sg[:, None] * .88) + np.array([.055, .007, .006]) * (sg * .88 * (.6 + a1))[:, None]; attr_col(h, 'colore', C); attr(h, 'ruvido', np.clip(.92 - .35 * sg, .4, 1))
    mStoffa = materiale('stoffa', 'stoffa', varia=.16, fine=520)
    mag, cal = c.get('maglia'), c.get('calzoni')
    if cal:
        su = lambda q, br, ga: liscio(vita - .05, vita - .01, q[:,1])
        r = capo('calzoni', aderente, lambda q, br, ga, W: (q[:,1] < vita + .03) & (ga <= min(1.02, cal['gamba'] + .06)) & (br <= 0) & (W[:, [9, 13]].sum(axis=1) < .1) & (W[:, [16, 19]].sum(axis=1) < .85), .010, su, .055, 900,
                 lambda q, br, ga, x: ga + (x - .5) * (.10 if cal['gamba'] < .95 else .03) > cal['gamba'])
        if r:
            i, tri = r; h = bucata(i, 5); q = leggi(h); C = np.tile(np.array(cal['col']), (len(q), 1))
            if cal.get('mimetica'): C = mimetica(q)
            tinta_stoffa(h, C); h.data.materials.append(mStoffa); alti.append(h); bassi.append((i, tri, 'z'))
    if mag:
        tp = mag['tipo']; orlo = {'camice': vita - .02, 'giacca': anca - .06, 'canotta': vita + mag.get('alta', 0)}.get(tp, anca + .005); collo = J[3][1] + (.035 if tp != 'canotta' else -.01)
        gon = {'giacca': .018, 'camice': .018, 'gilet': .014}.get(tp, .010)
        r = capo('maglia', aderente, lambda q, br, ga, W: (q[:,1] > orlo - .02) & (br <= min(1.0, mag['manica'] + .05)) & (q[:,1] < collo) & (W[:, [9, 13]].sum(axis=1) < .75), gon, lambda q, br, ga: liscio(collo - .05, collo - .015, q[:,1]) * (br <= 0), .06, 1050,
                 lambda q, br, ga, x: (br + (x - .5) * (.14 if mag['manica'] < .95 else .05) > mag['manica']) | ((q[:,1] < orlo + (x - .5) * .09) & (br <= 0)))
        if r:
            i, tri = r; h = bucata(i, 7); q = leggi(h); nn = normali(h); C = np.tile(np.array(mag['col']), (len(q), 1)); W = pesi_vicini(q, 1); br, _ = param(q, W); fr = (nn[:,2] > -.1) & (br <= 0.02) & (q[:,2] > J[2][2] - .02)
            if tp == 'gilet':
                C[br > .06] = (.055, .06, .075); st = np.zeros(len(q), bool)
                for y0 in (vita + .10, vita + .22): st |= (abs(q[:,1] - y0) < .026) & (br <= .06)
                st |= (abs(abs(q[:,0]) - .10) < .024) & (q[:,1] > vita + .22) & (br <= .06); C[st] = (.40, .41, .40); C[fr & (abs(q[:,0]) < .012)] = (.03, .03, .03)
            if tp == 'giacca':
                yb = vita + .11; apri = np.clip((q[:,1] - yb) * .30, 0, .085); cam = fr & (q[:,1] > yb) & (abs(q[:,0]) < apri); C[cam] = (.42, .41, .38); C[fr & (abs(q[:,0]) < .021 + .008 * np.clip((collo - q[:,1]) * 4, 0, 1)) & (q[:,1] > yb)] = (.16, .02, .03)
                C[fr & (q[:,1] > yb) & (abs(abs(q[:,0]) - apri) < .006)] = (.015, .015, .017); C[fr & (q[:,1] <= yb) & (abs(q[:,0]) < .003)] = (.012, .012, .014)
            if tp == 'camice': C[fr & (abs(q[:,0]) < .004)] = (.2, .2, .18); C[fr & (abs(q[:,0] - .085) < .045) & (abs(q[:,1] - vita - .24) < .003)] = (.2, .2, .18)
            if tp == 'mimetica': C = mimetica(q)
            tinta_stoffa(h, C); h.data.materials.append(mStoffa); alti.append(h); bassi.append((i, tri, 'z'))
        if tp == 'camice':
            fondo = J[15][1] + .05; r = capo('falda', gonna, lambda q, br, ga, W: q[:,1] > fondo - .05, .02, lambda q, br, ga: liscio(vita - .07, vita - .02, q[:,1]), .04, 380, lambda q, br, ga, x: q[:,1] < fondo + (x - .5) * .16)
            if r: i, tri = r; h = bucata(i, 6); q = leggi(h); C = np.tile(np.array(mag['col']), (len(q), 1)); C[(abs(q[:,0]) < .004) & (q[:,2] > 0)] = (.2, .2, .18); tinta_stoffa(h, C); h.data.materials.append(mStoffa); alti.append(h); bassi.append((i, tri, 'z'))
    rigidi = []
    if c.get('scarpe'):
        for l, (a, b) in {'S': (16, 1), 'D': (19, -1)}.items():
            alt = J[a][1] + (.10 if c.get('corazza') else .015); f = [x for x in fc if all((Wb[i, a] > .30 or (base[i, 1] < alt and base[i, 0] * b > .02)) and base[i, 1] < alt + .03 for i in x)]
            u, f = sotto(f, f); o = crea('scarpa' + l, base[u], f); attiva(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.fill_holes(sides=0); bpy.ops.object.mode_set(mode='OBJECT')
            m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .006; applica(o, m); m = o.modifiers.new('l', 'SMOOTH'); m.factor = .6; m.iterations = 14; applica(o, m)
            q = leggi(o); nn = normali(o); q = q + nn * .010; suola = q[:,1] < .022; q[suola] += (nn * np.array([1, 0, 1]))[suola] * .006; q[:,1] = np.where(q[:,1] < .006, np.minimum(q[:,1], .001), q[:,1]); scrivi(o, q)
            C = np.tile(np.array(c['scarpe']), (len(q), 1)) * (.6 + .8 * rumore(q, 12, 4))[:, None]; C[q[:,1] < .024] = (.02, .019, .018)
            lac = (abs(((q[:,2] - J[a][2]) / .017) % 1 - .5) < .16) & (q[:,1] > .05) & (nn[:,1] > .45) & (abs(q[:,0] - J[a][0]) < .026); C[lac] = (.12, .11, .10)
            fa = liscio(.4, .65, rumore(q, 16, 8)); C = C * (1 - .6 * fa[:, None]) + np.array([.05, .04, .03]) * (.6 * fa)[:, None]; attr_col(o, 'colore', C); attr(o, 'ruvido', np.full(len(q), .62)); o.data.materials.append(mPelle); alti.append(o); interi.append(o)
            d = o.copy(); d.data = o.data.copy(); d.data.materials.clear(); sc.collection.objects.link(d); bassi.append((d, 190, 'y'))
    if c.get('corazza'):
        # giubbotto con tasche ed elmetto
        mg = next(i for i in interi if i.name.startswith('maglia')); q = leggi(mg); W = pesi_vicini(q, 1); br, _ = param(q, W); ok = (br <= .0) & (q[:,1] > vita + .02) & (q[:,1] < J[3][1] - .035) & (abs(q[:,0]) < J[7][0] - .02)
        fa = [list(pp.vertices) for pp in mg.data.polygons]; u, f = sotto(fa, [x for x in fa if all(ok[i] for i in x)]); o = crea('giubbotto', q[u], f); m = o.modifiers.new('l', 'SMOOTH'); m.factor = .7; m.iterations = 30; applica(o, m)
        scrivi(o, leggi(o) + normali(o) * .022); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .022; m.offset = 0; applica(o, m); pez = [o]
        for x0 in (-.105, 0, .105):
            for (y0, h) in ((vita + .10, .13),):
                h0, m0, _, _ = BVHTree.FromPolygons([Vector(x) for x in leggi(o)], [list(pp.vertices) for pp in o.data.polygons]).ray_cast(Vector((x0, y0, .6)), Vector((0, 0, -1)))
                if h0 is None: continue
                bpy.ops.mesh.primitive_cube_add(size=1, location=(x0, -(h0.z + .012), y0)); b = bpy.context.object; b.scale = (.088, .048, h); bpy.ops.object.transform_apply(location=True, scale=True); m = b.modifiers.new('b', 'BEVEL'); m.width = .012; m.segments = 3; applica(b, m); pez.append(b)
        for b in pez:
            q = leggi(b); C = np.tile(np.array([.085, .083, .055]), (len(q), 1)) * (.6 + .8 * rumore(q, 9, 14))[:, None]; C[(abs((q[:,1] / .038) % 1 - .5) < .13)] *= .55; f_, sg, a1, _, _ = maschere(q, normali(b)); C = C * (1 - sg[:, None] * .8) + np.array([.05, .007, .006]) * (sg * .8)[:, None]
            attr_col(b, 'colore', C); attr(b, 'ruvido', np.full(len(q), .9)); b.data.materials.append(mStoffa); alti.append(b); d = b.copy(); d.data = b.data.copy(); d.data.materials.clear(); sc.collection.objects.link(d); interi.append(b); bassi.append((d, 420 if b is o else 28, 'z')); d['osso'] = 2
        te = p[(reg == 4) & (p[:,1] > yo - .02)]; ce = (te.max(axis=0) + te.min(axis=0)) / 2; di = (te.max(axis=0) - te.min(axis=0)) / 2 + .016; ce[1] = yo + .005; di[1] = cima - ce[1] + .022
        bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=40, radius=1, location=(0, 0, 0)); e = bpy.context.object; q = leggi(e); fa = [list(pp.vertices) for pp in e.data.polygons]
        lim = -.02 - .55 * liscio(-.1, .9, -q[:,2]) - .30 * (abs(q[:,0]) > .55) * (q[:,2] < .45); u, f = sotto(fa, [x for x in fa if all(q[i, 1] > lim[i] for i in x)]); bpy.data.objects.remove(e)
        q = q[u] * di + ce; e = crea('elmetto', q, f); m = e.modifiers.new('s', 'SOLIDIFY'); m.thickness = .012; m.offset = 0; applica(e, m); q = leggi(e); C = mimetica(q) * .85; graf = liscio(.60, .66, rumore(q, 40, 6)); C = C * (1 - graf[:, None]) + np.array([.03, .03, .028]) * graf[:, None]
        attr_col(e, 'colore', C); attr(e, 'ruvido', np.full(len(q), .7)); e.data.materials.append(mPelle); alti.append(e); d = e.copy(); d.data = e.data.copy(); d.data.materials.clear(); sc.collection.objects.link(d); interi.append(e); bassi.append((d, 220, 'z')); d['osso'] = 4
    if c.get('lunghi'):
        f = [f for f, g in zip(BF, BG) if g == 'helper-hair']; u, f = sotto(f, None); o = crea('chioma', v[u], f); suddividi(o, 3); q = leggi(o); nn = normali(o); an = np.arctan2(q[:,0], q[:,2] - ct[2]); st = rumore(np.stack([an * 10, q[:,1] * 5, q[:,2] * 10], axis=1), 3, 71, 4); q = q + nn * ((st - .5) * .035)[:, None]
        fondo = J[2][1] + .10; ok = q[:,1] > fondo + (st - .5) * .30; viso = (abs(q[:,0]) < .062 + .03 * (st - .5)) & (q[:,2] > ct[2] + .05) & (q[:,1] < yo + .055); scrivi(o, q); fa = [list(pp.vertices) for pp in o.data.polygons]; u, f = sotto(fa, [x for x in fa if all(ok[i] and not viso[i] for i in x)]); bpy.data.objects.remove(o)
        o = crea('chioma', q[u], f); q = q[u]; st = st[u]; C = CAP[None] * (.30 + 1.5 * st)[:, None]; attr_col(o, 'colore', C); attr(o, 'ruvido', np.full(len(q), .72)); o.data.materials.append(mPelle); alti.append(o); d = o.copy(); d.data = o.data.copy(); d.data.materials.clear(); sc.collection.objects.link(d); interi.append(o); bassi.append((d, 420, 'z'))

    # --- parti di pelle visibili: togli quello che sta sotto i vestiti
    vis = np.ones(len(base), bool); nb = np.zeros_like(base)
    for f in fc:
        a, b, d = base[f[0]], base[f[1]], base[f[2]]; nb[f] += np.cross(b - a, d - a)
    nb /= np.linalg.norm(nb, axis=1)[:, None] + 1e-12
    alb = [BVHTree.FromPolygons([Vector(x) for x in leggi(o)], [list(pp.vertices) for pp in o.data.polygons]) for o in interi if not o.name.startswith('chioma')]
    for i in range(len(base)):
        a = Vector(base[i]); d = Vector(nb[i])
        for t in alb:
            h = t.ray_cast(a - d * .004, d, .075)
            if h[0] is not None: vis[i] = False; break
    for _ in range(2):
        piu = vis.copy()
        for f in fc:
            if vis[f].any(): piu[f] = True
        vis = piu
    intB = set(np.nonzero(np.linalg.norm((base - bocca) * np.array([.9, 1.1, 1]), axis=1) < .04)[0]) & set(np.nonzero(base[:,2] < bocca[2] - .028)[0])
    f = [x for x in fc if all(vis[i] for i in x) and not all(i in intB for i in x)]; u, f = sotto(f, f); pelle = crea('pelle_b', base[u], f); suddividi(pelle, 1)
    q = leggi(pelle); H = J[4][1]; nf = len(pelle.data.polygons); T = {'colosso': 3400, 'gonfio': 2500}.get(nome, 1750)
    # piu' triangoli a testa e mani: riduzione pesata
    g = pelle.vertex_groups.new(name='cura'); wq = pesi_vicini(q, 1); im = np.clip(1 - .75 * (wq[:, [4, 5]].sum(axis=1) > .5) - .55 * (wq[:, [9, 13]].sum(axis=1) > .5), .1, 1); [g.add([i], float(w), 'REPLACE') for i, w in enumerate(im)]
    m = pelle.modifiers.new('d', 'DECIMATE'); m.ratio = T / (nf * 2); m.vertex_group = 'cura'; m.vertex_group_factor = 1.0; m.use_collapse_triangulate = True; applica(pelle, m); pelle.vertex_groups.clear()
    palmo = {}
    for l, k in (('L', 9), ('R', 13)):
        a = G(f'finger2-1.{l}____head') - G(f'wrist.{l}____head'); b = G(f'finger5-1.{l}____head') - G(f'wrist.{l}____head'); x = np.cross(a, b); palmo[k] = x / np.linalg.norm(x)
    def dir_pelle(cc):
        d = np.tile(np.array([0., 0, 1]), (len(cc), 1)); W = pesi_vicini(cc, 1); r = W.argmax(axis=1)
        for k in (9, 13): d[r == k] = palmo[k]; d[r == k - 1] = palmo[k]
        for k in (16, 19): d[r == k] = (0, 1, 0)
        return d
    srotola(pelle, dir_pelle); parti = [pelle]
    for (o, tri, asse) in bassi:
        riduci(o, tri); attiva(o); m = o.modifiers.new('t', 'TRIANGULATE'); applica(o, m); e = np.array([0., 0, 1]) if asse == 'z' else np.array([0., 1, 0]); srotola(o, lambda cc, e=e: np.tile(e, (len(cc), 1))); parti.append(o)
    # pesi
    for o in parti:
        q = leggi(o); W = pesi_vicini(q, 5) if 'osso' not in o else np.eye(20)[np.full(len(q), int(o['osso']))]
        if o.name.startswith('chioma'): W = np.zeros((len(q), 20)); g = liscio(J[4][1] + .02, J[3][1] - .02, q[:,1]) if False else np.clip((J[4][1] - q[:,1]) / .16, 0, .75); W[:, 4] = 1 - g; W[:, 2] = g
        for k in range(20): a = o.data.attributes.new('w%d' % k, 'FLOAT', 'POINT'); a.data.foreach_set('value', W[:, k].astype(np.float32))
        o.data.materials.clear()
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in parti]; bpy.context.view_layer.objects.active = pelle; bpy.ops.object.join(); low = pelle; low.name = 'basso'
    # isole: stessa densita', testa piu' grande
    import bmesh
    attiva(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    w4 = np.zeros(len(low.data.vertices), np.float32); low.data.attributes['w4'].data.foreach_get('value', w4); uv = low.data.uv_layers.active.data; fatt = 1.75
    isole = {}; 
    bm = bmesh.new(); bm.from_mesh(low.data); L = bm.loops.layers.uv.active; bm.faces.ensure_lookup_table(); visti = set()
    for f0 in bm.faces:
        if f0.index in visti: continue
        comp, pila = [f0], [f0]; visti.add(f0.index)
        while pila:
            x = pila.pop()
            for e in x.edges:
                if e.seam: continue
                for y in e.link_faces:
                    if y.index not in visti: visti.add(y.index); pila.append(y); comp.append(y)
        if np.mean([w4[vv.index] for y in comp for vv in y.verts]) > .55:
            for y in comp:
                for l in y.loops: l[L].uv = l[L].uv * fatt
    bm.to_mesh(low.data); bm.free(); attiva(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
    m = low.modifiers.new('t', 'TRIANGULATE'); applica(low, m); dico('maglia leggera', len(low.data.vertices), 'vertici', len(low.data.polygons), 'triangoli')

    # --- cottura
    sc.render.engine = 'CYCLES'; cy = bpy.context.preferences.addons['cycles'].preferences
    try: cy.compute_device_type = 'METAL'; cy.get_devices(); [setattr(d, 'use', True) for d in cy.devices]; sc.cycles.device = 'GPU'
    except Exception as e: dico('niente GPU', e)
    collis.hide_render = True; collis.hide_viewport = True
    ml = bpy.data.materials.new('basso'); ml.use_nodes = True; low.data.materials.clear(); low.data.materials.append(ml); N = ml.node_tree.nodes; imgs = {}
    for tipo, camp, dati in (('DIFFUSE', 1, False), ('NORMAL', 1, True), ('ROUGHNESS', 1, True), ('AO', 40, True), ('EMIT', 1, True)):
        im = bpy.data.images.new(nome + '_' + tipo, 1024, 1024, alpha=False); im.colorspace_settings.name = 'Non-Color' if dati else 'sRGB'; t = N.new('ShaderNodeTexImage'); t.image = im
        for x in N: x.select = False
        t.select = True; N.active = t; sc.cycles.samples = camp; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in alti]; low.select_set(True); bpy.context.view_layer.objects.active = low
        k = dict(pass_filter={'COLOR'}) if tipo == 'DIFFUSE' else {}
        bpy.ops.object.bake(type=tipo, use_selected_to_active=True, cage_extrusion=.028, max_ray_distance=.075, margin=14, **k)
        im.filepath_raw = f'{FUORI}/{nome}_{tipo.lower()}.png'; im.file_format = 'PNG'; im.save(); imgs[tipo] = t
    dico('cottura finita')

    # --- esportazione
    me = low.data; q = leggi(low); nn = normali(low); W = np.zeros((len(q), 20), np.float32)
    for k in range(20): a = np.zeros(len(q), np.float32); me.attributes['w%d' % k].data.foreach_get('value', a); W[:, k] = a
    uvv = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uvv); uvv = uvv.reshape(-1, 2); vi = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi)
    ch = {}; ov = []; idx = []
    for l in range(len(vi)):
        k = (int(vi[l]), round(float(uvv[l, 0]), 5), round(float(uvv[l, 1]), 5))
        if k not in ch: ch[k] = len(ov); ov.append(k)
        idx.append(ch[k])
    A = np.array([o[0] for o in ov]); w = W[A]; o4 = np.argsort(-w, axis=1)[:, :4]; w4 = np.take_along_axis(w, o4, axis=1); w4 /= w4.sum(axis=1)[:, None]
    open(f'{FUORI}/{nome}.bin', 'wb').write(np.concatenate([q[A].astype('<f4'), nn[A].astype('<f4'), np.array([[o[1], o[2]] for o in ov], '<f4'), o4.astype('<f4'), w4.astype('<f4')], axis=1).tobytes() + np.array(idx, '<u4').tobytes())
    json.dump(dict(nome=nome, vertici=len(ov), indici=len(idx), ossa=OSSA, padre=PADRE, giunti=J.round(5).tolist(), punte={k: G(k).round(4).tolist() for k in ('finger3-1.L____head', 'finger3-1.R____head', 'toe2-1.L____head', 'toe2-1.R____head')}, alto=c['alto']), open(f'{FUORI}/{nome}.json', 'w'))

    # --- anteprima
    b = N.get('Principled BSDF') or N.new('ShaderNodeBsdfPrincipled'); L = ml.node_tree.links; L.new(imgs['DIFFUSE'].outputs[0], b.inputs['Base Color']); L.new(imgs['ROUGHNESS'].outputs[0], b.inputs['Roughness']); nm = N.new('ShaderNodeNormalMap'); L.new(imgs['NORMAL'].outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], b.inputs['Normal'])
    for o in bpy.data.objects: o.hide_render = o is not low
    w = bpy.data.worlds.new('m'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .62, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    s1 = bpy.data.lights.new('s', 'SUN'); s1.energy = 3.2; s1.angle = .05; so = bpy.data.objects.new('s', s1); so.rotation_euler = (.9, .25, .6); sc.collection.objects.link(so); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'
    for i, (a, scala, alt, rx, ry) in enumerate(((.35, 2.05, .93, 620, 900), (math.pi + .4, 2.05, .93, 620, 900), (.45, .52, c['alto'] - .16, 620, 900))):
        cam.data.ortho_scale = scala; cam.location = (math.sin(a) * 4, -math.cos(a) * 4, alt); cam.rotation_euler = (math.pi / 2, 0, a); sc.render.resolution_x = rx; sc.render.resolution_y = ry; sc.render.filepath = f'{FUORI}/{nome}_vista{i}.png'; bpy.ops.render.render(write_still=True)
    dico('fatto', nome)

def mimetica(q):
    a = rumore(q, 9, 201, 3); b = rumore(q, 11, 202, 3); C = np.tile(np.array([.135, .13, .08]), (len(q), 1)); C[a > .53] = (.062, .078, .038); C[b > .56] = (.075, .052, .03); C[(a < .42) & (b < .5)] = (.20, .18, .115); return C

if __name__ == '__main__':
    for n in (V if CHI == 'tutte' else CHI.split(',')):
        try: costruisci(n)
        except Exception: import traceback; traceback.print_exc(); dico('ERRORE', n)
