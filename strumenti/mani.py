# Mani in prima persona, da un corpo CC0 di MakeHuman: dita chiuse attorno a un'impugnatura, guanti senza punte, manica.
# Tutte le pose hanno la stessa maglia e la stessa texture. Uso: Blender -b --factory-startup -P mani.py -- mani [dati MakeHuman] [cartella uscita]
# Sistema di ogni posa: origine al centro dell'impugnatura, y = asse (verso l'indice), x = avanti, z = destra. Le pose 'S' sono gia' specchiate.
import bpy, sys, os, json, math
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
arg = sys.argv[sys.argv.index('--') + 1:]; FUORI = arg[2] if len(arg) > 2 else '/tmp/cnp/mani'; os.makedirs(FUORI, exist_ok=True)
import zombie as Z
import armi as A
from armi import Nodi, dico
A.FUORI = FUORI; NB = Z.NB; G = Z.giunto; R = math.radians
v = Z.BV.copy()
for t, w in {'caucasian-male-young': 1., 'universal-male-young-averagemuscle-averageweight': .8, 'universal-male-young-maxmuscle-averageweight': .2}.items(): v += Z.bersaglio(t, NB) * w
cv = np.unique(np.array([i for f, g in zip(Z.BF, Z.BG) if g == 'body' for i in f])); y0 = v[cv, 1].min(); v = (v - [0, y0, 0]) * (1.80 / (v[cv, 1].max() - y0))
W = G(v, 'wrist.R____head'); K2, K3, K5 = [G(v, f'finger{k}-1.R____head') for k in (2, 3, 5)]; X = K3 - W; X /= np.linalg.norm(X); Y = np.cross(K2 - W, K5 - W); Y -= X * (Y @ X); Y /= np.linalg.norm(Y)
d1 = G(v, 'finger3-2.R____head') - K3; d3 = G(v, 'finger3-3.R____tail') - G(v, 'finger3-3.R____head')
if (d3 / np.linalg.norm(d3) - d1 / np.linalg.norm(d1)) @ Y < 0: Y = -Y
ZZ = np.cross(X, Y); assert ZZ @ (K2 - K5) > 0, 'verso della mano'; v = (v - W) @ np.stack([X, Y, ZZ], 1)  # ora: x = dita, y = fuori dal palmo, z = verso l'indice
PF = {(k, f): Z.pesi([f'finger{k}-{h}.R' for h in range(f, 4)]) for k in range(1, 6) for f in range(1, 4)}; P1 = {(k, f): Z.pesi([f'finger{k}-{f}.R']) for k in range(1, 6) for f in range(1, 4)}
BR = Z.pesi(['lowerarm01.R', 'lowerarm02.R', 'upperarm01.R', 'upperarm02.R', 'shoulder01.R', 'clavicle.R']); E = G(v, 'lowerarm01.R____head'); dico('avambraccio', np.round(E, 3), 'mano', np.round(G(v, 'finger3-3.R____tail'), 3))
corpo = set(cv.tolist()); IN = np.array([i for i in cv if (BR[i] > .5 and np.dot(v[i], E) / np.linalg.norm(E) < .10) or sum(PF[(k, 1)][i] for k in range(1, 6)) > .02 or (BR[i] <= .5 and np.linalg.norm(v[i]) < .13 and Z.W20[i, Z.OSSA.index('manoD')] > .05)]); S = set(IN.tolist()); FC = [f for f, g in zip(Z.BF, Z.BG) if g == 'body' and all(i in S for i in f)]; usati, FC = Z.sotto(FC, None); usati = np.array(usati); dico('vertici', len(usati), 'facce', len(FC))
palmo = np.array([i for i in usati if BR[i] < .05 and all(PF[(k, 1)][i] < .3 for k in range(1, 6)) and v[i, 0] > .035]); polp = {k: np.array([i for i in usati if P1[(k, 3)][i] > .7]) for k in range(1, 6)}

def rot(asse, a): return Z.rot(np.asarray(asse, float), a)
def dito(q, k, an):
    """piega il dito k di q (sul posto): an = [flessione 1, apertura 1, flessione 2, flessione 3]"""
    lat = None  # l'asse di flessione resta lo stesso per tutto il dito, altrimenti oltre i 90 gradi si inverte
    for f in (1, 2, 3):
        p = G(q, f'finger{k}-{f}.R____head')
        if f == 1:
            d = G(q, f'finger{k}-{f}.R____tail') - p; d /= np.linalg.norm(d); lat = np.cross(d, np.array([0, 1., 0]) if k > 1 else np.array([0, .55, -.83])); lat /= np.linalg.norm(lat); M = rot(lat, an[0])
            if an[1]: K = rot(np.cross(lat, d), an[1]); M = K @ M; lat = K @ lat
        else: M = rot(lat, an[f])
        Z.piega(q, PF[(k, f)], p, M)
def posa(tau, a, b, psi, gom, mira=None, pollice=None, su=0., mx=(1.35, 1.75, 1.2), xc=.066, pen=.002, nome=''):
    """afferra un cilindro ellittico (semiassi a in avanti, b di lato) inclinato di tau rispetto alla mano"""
    q0 = v.copy(); ca, sa = math.cos(tau), math.sin(tau); inc = np.array([[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]])  # porta l'asse (sin t, 0, cos t) su z
    q0 = q0 @ np.linalg.inv(inc); c0 = np.array([xc, 0, 0]) @ np.linalg.inv(inc); cp, sp = math.cos(psi), math.sin(psi)
    def griglia(q, c): p = q - c; return np.stack([p[..., 0] * cp + p[..., 1] * sp, p[..., 2] - su, p[..., 0] * sp - p[..., 1] * cp], -1)  # mano -> impugnatura
    def dist(g, m=0.): e = np.hypot(g[..., 0] / (a + m), g[..., 2] / (b + m)) + 1e-9; return np.hypot(g[..., 0], g[..., 2]) * (1 - 1 / e)
    lo, hi = -.02, .10  # il palmo tocca l'impugnatura
    for _ in range(40):
        c0[1] = (lo + hi) / 2
        if dist(griglia(q0[palmo], c0)).min() < -.0025: lo = c0[1]
        else: hi = c0[1]
    q = q0; an = {}
    for k in (2, 3, 4, 5, 1):
        if k == 2 and mira is not None or k == 1:
            T = np.array(mira if k == 2 else pollice); idx = np.array([i for i in usati if PF[(k, 1)][i] > .02]); hh = np.array(sum((Z.SCH['joints'][f'finger{k}-{f}.R____{e}'] for f in (1, 2, 3) for e in ('head', 'tail')), [])); sel = np.unique(np.concatenate([idx, hh])); base = np.array([.5, 0, .7, .4] if k == 2 else [.15, 0., .25, .3]); lim = np.array([[-.2, 1.3], [-.35, .35], [0, 1.7], [0, 1.1]] if k == 2 else [[-.7, .9], [-.8, .8], [-.2, .9], [-.2, 1.2]]); rs = np.random.RandomState(4)
            def costo(x):
                t = q.copy(); dito(t, k, x); g = griglia(t[polp[k]], c0); m = g.mean(0); pe = np.minimum(0, dist(griglia(t[idx], c0)) + pen); return np.sum((m - T) ** 2) * 9e3 + np.sum(pe ** 2) * 6e3 + np.sum((x - base) ** 2) * .012
            x = base.copy(); c = costo(x); s = .35
            for i in range(420):
                y = np.clip(x + rs.normal(size=4) * s, lim[:, 0], lim[:, 1]); d = costo(y)
                if d < c: x, c = y, d
                s = max(.02, s * .991)
            an[k] = x; dito(q, k, x); continue
        x = [0., {2: .03, 3: 0., 4: -.03, 5: -.10}[k], 0., 0.]
        for j, f, M in ((0, 1, mx[0]), (2, 2, mx[1]), (3, 3, mx[2])):
            se = np.array([i for i in usati if P1[(k, f)][i] > .6]); se3 = np.array([i for i in usati if PF[(k, f)][i] > .6])
            while x[j] < M:
                t = q.copy(); y = list(x); y[j] += .04; dito(t, k, y)
                if dist(griglia(t[se], c0)).min() < -pen or (f < 3 and dist(griglia(t[se3], c0)).min() < -pen * 2.2): break
                x = y
            if f < 3: x[j] = max(0, x[j] - .03)
        an[k] = x; dito(q, k, x)
    w = griglia(q, c0); po = griglia(np.zeros((1, 3)), c0)[0]; e = w[Z.SCH['joints']['lowerarm01.R____head']].mean(0) - po; e /= np.linalg.norm(e); t = np.array(gom, float); t /= np.linalg.norm(t); ax = np.cross(e, t); s = np.linalg.norm(ax)
    if s > 1e-4: Z.piega(w, BR, po, rot(ax / s, math.atan2(s, e @ t)))
    dico(nome, {k: np.round(np.degrees(x)).astype(int).tolist() for k, x in an.items()}); return w, po, t
POSE = dict(  # gomito = direzione dal polso al gomito nel sistema dell'impugnatura
    impugna=dict(tau=R(14), a=.0225, b=.0165, psi=R(14), gom=(-.86, -.36, .20), mira=(.062, .043, .005), pollice=(.028, .036, -.022), su=.004),
    impugnaP=dict(tau=R(14), a=.0245, b=.0165, psi=R(14), gom=(-.86, -.40, .16), mira=(.055, .037, .005), pollice=(.034, .040, -.021), su=.002), pugno=dict(tau=R(20), a=.0155, b=.0125, psi=R(10), gom=(-.90, -.28, .22), pollice=(.034, .018, -.020)), bomba=dict(tau=R(18), a=.0325, b=.0325, psi=R(10), gom=(-.80, -.50, .20), pollice=(.026, .026, -.034)),
    sostieneS=dict(tau=R(40), a=.0245, b=.0260, psi=R(0), gom=(-.62, -.72, .30), pollice=(-.004, .030, -.036), xc=.074), sostienePS=dict(tau=R(38), a=.0175, b=.0185, psi=R(0), gom=(-.62, -.72, .30), pollice=(.0, .028, -.029), xc=.072), pistolaS=dict(tau=R(16), a=.046, b=.031, psi=R(16), gom=(-.74, -.46, .50), pollice=(.034, .052, -.024), su=-.006, xc=.070))

# ---------------------------------------------------------------- manica: tubo di stoffa attorno all'avambraccio, nella posa di riposo
def manica(q, po, dire):
    d = np.asarray(dire); u = np.cross(d, [0, 1., 0]); u /= np.linalg.norm(u); w = np.cross(u, d); av = q[[i for i in usati if BR[i] > .9]] - po; s = av @ d; L = []; n = 28; pf = []
    for i, t in enumerate([.042, .038, .037, .042, .051, .063, .08, .096, .114, .134, .156, .18, .206, .234, .264, .30, .345]):
        k = av[np.abs(s - min(t, .078)) < .016]; cx, cy = (k @ u).mean(), (k @ w).mean(); r0 = np.hypot(k @ u - cx, k @ w - cy).mean(); pf.append(t); r = []
        for j in range(n):
            a = 2 * math.pi * j / n; pi = .0032 * math.sin(t * 95 + 2.1 * math.sin(a + 1) + a) + .0026 * math.sin(t * 160 - 2 * a) ; rr = r0 * 1.03 + (.004 if i == 0 else .0085 + min(.022, t * .085)) + (pi * min(1, (t - .046) * 40) if i > 2 else 0); r.append(po + d * t + u * (cx + rr * math.cos(a)) + w * (cy + rr * math.sin(a)))
        L.append(r)
    P = np.array(L).reshape(-1, 3); F = [[a * n + j, (a + 1) * n + j, (a + 1) * n + (j + 1) % n, a * n + (j + 1) % n] for a in range(len(L) - 1) for j in range(n)]; return P, F

bpy.ops.wm.read_factory_settings(use_empty=True); sc = A.scena()
def maglia(nome, q, po, dire):  # mano suddivisa una volta + manica, sempre con lo stesso ordine dei vertici
    o = Z.crea(nome, q[usati], FC); Z.suddividi(o, 1); p = Z.leggi(o); nn = Z.normali(o); f1 = [list(x.vertices) for x in o.data.polygons]; bpy.data.objects.remove(o); P, F = manica(q, po, dire); k = len(p); return p, nn, f1, P, [[a + k for a in x] for x in F]
eR = E / np.linalg.norm(E); p, nn, f1, P, F = maglia('riposo', v, np.zeros(3), eR); np_ = len(p)
# zone: guanto fino a meta' della seconda falange; unghie; avambraccio nascosto sotto la manica
seg = {(k, f): (G(v, f'finger{k}-{f}.R____head'), G(v, f'finger{k}-{f}.R____tail')) for k in range(1, 6) for f in range(1, 4)}; dd = np.full(np_, 9.); quale = np.zeros((np_, 3))
for (k, f), (a, b) in seg.items():
    ab = b - a; t = np.clip((p - a) @ ab / (ab @ ab), 0, 1); d = np.linalg.norm(p - a - t[:, None] * ab, axis=1); m = d < dd; dd[m] = d[m]; quale[m] = np.stack([np.full(m.sum(), k), np.full(m.sum(), f), t[m]], 1)
lung = quale[:, 1] + quale[:, 2]; lim = np.where(quale[:, 0] == 1, 2.55, 2.30); palmoZ = np.linalg.norm(p, axis=1) < .035; guanto = np.where((lung < lim) | palmoZ, 1., 0.); sA = p @ eR; guanto[sA > .030] = 0; tieni = [f for f in f1 if min(sA[i] for i in f) < .062]
def gonfia(p, nn): return p + nn * (guanto * .0013)[:, None]
FF = tieni + F; ov = np.concatenate([gonfia(p, nn), P]); o = Z.crea('mano', ov, FF); zeri = np.zeros(len(P)); dors = (quale[:, 1] == 3) * (quale[:, 2] > .48) * (nn[:, 1] < -.35) * 1.; nocc = np.where((nn[:, 1] < -.2) & (quale[:, 1] == 1) & (quale[:, 2] < .30) & (quale[:, 0] > 1), 1., 0.)
ZONE = dict(guanto=np.r_[guanto, zeri], manica=np.r_[np.zeros(np_), np.ones(len(P))], unghia=np.r_[dors, zeri], nocca=np.r_[nocc, zeri]); [Z.attr(o, n, w) for n, w in ZONE.items()]
m = bpy.data.materials.new('mano'); N = Nodi(m)
def at(n): x = N.n('Attribute'); x.attribute_name = n; return x.outputs['Fac']
g_, ma_, un, no = N.gradino(at('guanto'), .45, .55), N.gradino(at('manica'), .4, .6), N.gradino(at('unghia'), .35, .65), N.gradino(at('nocca'), .3, .7); r1, r2, r3 = N.rum(38, 6), N.rum(260, 5), N.rum(1100, 2); ao = N.n('AmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = .008; oc = ao.outputs['AO']
pe = N.mix(N.gradino(r1, .3, .7), (.25, .125, .080), (.40, .235, .165)); pe = N.mix(N.mate('MULTIPLY', N.gradino(r2, .52, .72), .55), pe, (.16, .085, .06)); pe = N.mix(un, pe, (.42, .29, .22)); pe = N.mix(N.mate('MULTIPLY', N.mate('SUBTRACT', 1, oc), 1.2), pe, (.045, .028, .02)); pe = N.mix(N.mate('MULTIPLY', N.gradino(r1, .56, .70), .6), pe, (.075, .055, .042))
gu = N.mix(N.gradino(r2, .35, .7), (.042, .040, .037), (.074, .070, .062)); gu = N.mix(no, gu, (.026, .026, .027)); gu = N.mix(N.mate('MULTIPLY', N.gradino(r1, .55, .72), .5), gu, (.115, .102, .080)); st = N.mix(N.gradino(r1, .3, .7), (.056, .058, .041), (.092, .092, .065)); st = N.mix(N.mate('MULTIPLY', N.gradino(N.rum(22, 6), .55, .68), .7), st, (.042, .034, .025))
col = N.mix(ma_, N.mix(g_, pe, gu), st); ruv = N.mixf(ma_, N.mixf(g_, N.mixf(un, N.mixf(r2, .42, .62), .30), N.mixf(no, .80, .55)), .93); tr = N.mate('ADD', N.rum(1500, 2, (1, .12, 1)), N.rum(1500, 2, (.12, 1, 1))); vo = N.n('TexVoronoi'); N.metti(N.n('TexCoord').outputs['Object'], vo.inputs['Vector']); vo.inputs['Scale'].default_value = 900
alt = N.mixf(ma_, N.mixf(g_, N.mate('ADD', N.mate('MULTIPLY', vo.outputs[0], .4), N.mate('MULTIPLY', r2, .7)), N.mate('ADD', N.mate('MULTIPLY', tr, .5), .55)), N.mate('ADD', N.mate('MULTIPLY', tr, .7), N.mate('MULTIPLY', N.rum(60, 4), 1.2))); b = N.n('BsdfPrincipled'); bu = N.n('Bump'); bu.inputs['Strength'].default_value = .55; bu.inputs['Distance'].default_value = .0009; N.metti(alt, bu.inputs['Height']); N.metti(bu.outputs[0], b.inputs['Normal']); N.metti(col, b.inputs['Base Color']); N.metti(ruv, b.inputs['Roughness'])
out = N.n('OutputMaterial'); em = N.n('Emission'); cc = N.n('CombineColor'); N.metti(ruv, cc.inputs[0]); cc.inputs[1].default_value = 0; cc.inputs[2].default_value = 0; im = N.n('TexImage'); mat = dict(m=m, N=N, b=b, out=out, em=em, col=col, rm=cc.outputs[0], im=im); o.data.materials.append(m)
A.attiva(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=R(72), island_margin=0., area_weight=.2); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin=.004); bpy.ops.object.mode_set(mode='OBJECT'); A.cuoci(o, [mat], 'mani', 1024); dico('cotte')
me = o.data; tri = []; me.calc_loop_triangles(); [tri.append(list(t.loops)) for t in me.loop_triangles]; vi = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); uv = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); ch = {}; ord_ = []; I = []
for t in tri:
    for l in t:
        q = (int(vi[l]), round(float(uv[l, 0]), 5), round(float(uv[l, 1]), 5))
        if q not in ch: ch[q] = len(ord_); ord_.append((q[0], float(uv[l, 0]), 1 - float(uv[l, 1])))
        I.append(ch[q])
iv = np.array([x[0] for x in ord_]); UV = np.array([x[1:] for x in ord_]); fuori = [UV.astype('<f4').tobytes(), np.array(I, '<u4').tobytes()]; nomi = []; A.luci(sc); o.hide_render = True
def cilindro(a, b): mm = A.Mod(); mm.tornio([(-.09, 1), (.09, 1)], (0, 0, 0), 'gomma', 'y', 24); q = np.array(mm.v) * [a, 1, b]; c = Z.crea('cil', q, mm.f); c.data.materials.append(bpy.data.materials.new('c')); return c
for nome, k in {'riposo': None, **POSE}.items():
    if k is None: continue
    q, po, t = posa(nome=nome, **k); p, nn, _, P, _ = maglia(nome, q, po, t); r = np.concatenate([gonfia(p, nn), P])
    if nome.endswith('S'): r = r * [1, 1, -1]
    oo = Z.crea(nome, r, [x[::-1] for x in FF] if nome.endswith('S') else FF); oo.data.materials.append(m); [Z.attr(oo, n, w) for n, w in ZONE.items()]; n2 = Z.normali(oo); assert np.isfinite(r).all(); fuori.append(np.concatenate([r[iv], n2[iv]], 1).astype('<f4').tobytes()); nomi.append(nome); uvl = oo.data.uv_layers.new(name='uv'); po2 = [list(x.loop_indices) for x in me.polygons]; UU = np.zeros((len(oo.data.loops), 2), np.float32)
    for x, y in zip(oo.data.polygons, me.polygons):
        li, lj = list(x.loop_indices), list(y.loop_indices); lj = lj[::-1] if nome.endswith('S') else lj
        for a, b_ in zip(li, lj): UU[a] = uv[b_]
    uvl.data.foreach_set('uv', UU.ravel()); c = cilindro(k['a'], k['b']); A.foto(sc, nome + '_a', (.0, 0, .0), .34, (.75, -.65 if not nome.endswith('S') else .9, .35), 420, 420, 24); A.foto(sc, nome + '_b', (.0, 0, .0), .34, (-.45, .85 if not nome.endswith('S') else -.75, .5), 420, 420, 24); bpy.data.objects.remove(c); bpy.data.objects.remove(oo)
open(f'{FUORI}/mani.bin', 'wb').write(b''.join(fuori)); json.dump(dict(vertici=len(iv), indici=len(I), pose=nomi, specchiate=[n for n in nomi if n.endswith('S')]), open(f'{FUORI}/mani.json', 'w')); dico('fatto', len(iv), 'vertici', len(I) // 3, 'triangoli')
