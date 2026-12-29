# Modella i veicoli abbandonati: scocca per sezioni suddivise, passaruota, paraurti, fari, ruote; poi cuoce le superfici.
# Si costruisce meta' veicolo (z >= 0): lo strumento Node lo specchia. Assi: x = avanti, y = alto, z = destra.
# Uso: Blender -b --factory-startup -P veicoli.py -- <nome,nome|tutti> [cartella uscita] [cartella maschere]
import bpy, bmesh, sys, os, json, math
import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import armi as A
from armi import Mod, Nodi, dico, attiva, R, S
arg = sys.argv[sys.argv.index('--') + 1:]; CHI = arg[0]; FUORI = arg[1] if len(arg) > 1 else '/tmp/cnp/veicoli'; MASCH = arg[2] if len(arg) > 2 else FUORI + '/maschere'; A.FUORI = FUORI; os.makedirs(FUORI, exist_ok=True)
S.update(cerchio=dict(c=(.17, .165, .155), m=0, r=.55, u=(.25, .22, .19), um=0, ruggine=.8), cromo=dict(c=(.40, .39, .37), m=0, r=.28, u=(.3, .27, .24), um=0, ruggine=.55), faro=dict(c=(.36, .37, .36), m=0, r=.14, u=(.45, .45, .43), um=0), ambra=dict(c=(.55, .19, .02), m=0, r=.25, u=(.6, .3, .1), um=0), rossoFaro=dict(c=(.26, .012, .01), m=0, r=.22, u=(.32, .06, .05), um=0), targa=dict(c=(.52, .51, .45), m=0, r=.5, u=(.35, .3, .25), um=0, ruggine=.3), plastica=dict(c=(.032, .032, .034), m=0, r=.62, u=(.09, .088, .085), um=0, grana=1), fondo=dict(c=(.012, .011, .010), m=0, r=.95, u=(.02, .02, .02), um=0))

# stazione: x, yb (sotto), ys (cintura), yr (tetto o cofano), wr (mezza larghezza in alto), ws, wm, wb, bombatura in pianta
def berlina():
    st = [(2.17, .50, .52, .525, .70, .745, .765, .70, .09), (2.165, .36, .68, .70, .70, .745, .765, .70, .09), (2.13, .27, .765, .79, .735, .785, .80, .73, .10), (2.0, .235, .795, .825, .75, .80, .82, .75, .09), (1.5, .215, .84, .885, .765, .82, .845, .775, .05), (1.02, .20, .885, .930, .775, .83, .86, .79, .07), (.90, .20, .892, .955, .735, .83, .86, .79, .07), (.20, .20, .90, 1.395, .555, .835, .863, .79, .05), (.02, .20, .903, 1.435, .575, .835, .863, .79, .03), (-.50, .20, .905, 1.447, .585, .835, .863, .79, .0), (-.98, .20, .905, 1.415, .565, .832, .86, .79, -.03), (-1.52, .20, .90, .985, .70, .825, .855, .785, -.05), (-1.66, .205, .897, .945, .755, .82, .85, .78, -.05), (-2.02, .23, .885, .925, .745, .80, .83, .755, -.06), (-2.16, .27, .85, .875, .72, .775, .80, .73, -.07), (-2.20, .36, .74, .75, .70, .755, .775, .70, -.07), (-2.205, .53, .55, .555, .70, .755, .775, .70, -.07)]
    m, sc = scocca(st, [1.36, -1.32], .33, .375)
    for a in (1.36, -1.32): ruota(m, a, .305, .70, .305, .185)
    paraurti(m, sc, 1.1, .42, 78, .15, .075, .05, 'plastica'); paraurti(m, sc, -1.1, .44, 78, .15, .075, .05, 'plastica', -1); paraurti(m, sc, 1.1, .455, 77, .026, .012, .093, 'cromo'); paraurti(m, sc, -1.1, .475, 77, .026, .012, .093, 'cromo', -1)
    piastra(m, sc, 'x', 1, -.42, .42, .525, .665, .012, 'fondo'); [piastra(m, sc, 'x', 1, -.42, .42, .533 + i * .022, .541 + i * .022, .022, 'plastica') for i in range(6)]; piastra(m, sc, 'x', 1, .445, .665, .525, .665, .02, 'faro'); piastra(m, sc, 'x', 1, .435, .675, .512, .524, .026, 'cromo'); piastra(m, sc, 'x', 1, .435, .675, .666, .678, .026, 'cromo'); piastra(m, sc, 'z', 1, 1.96, 2.06, .53, .66, .014, 'ambra')
    piastra(m, sc, 'x', -1, .38, .70, .56, .70, .018, 'rossoFaro'); piastra(m, sc, 'x', -1, .30, .372, .56, .70, .016, 'ambra'); piastra(m, sc, 'x', -1, -.24, .24, .575, .685, .012, 'targa'); piastra(m, sc, 'x', 1, -.24, .24, .365, .47, .105, 'targa')
    for x in (-.22, -.90): piastra(m, sc, 'z', 1, x - .02, x + .14, .80, .826, .024, 'cromo')
    specchio(m, .66, .985, .86, .09); tergi(m, sc, [(.86, .25), (.62, .02)], [(.86, .62), (.58, .42)]); fondo(m, -2.0, 2.0, .16, .30, .62); m.tubo([(-1.7, .19, .45), (-2.2, .20, .45)], .024, 'ruggine', 8, 1); return m, 4.6, 1.45, 1.82
def utilitaria():
    st = [(1.86, .48, .50, .505, .66, .70, .72, .66, .09), (1.855, .36, .68, .70, .66, .70, .72, .66, .09), (1.82, .27, .775, .80, .69, .735, .755, .69, .10), (1.66, .235, .825, .86, .70, .755, .775, .705, .08), (1.35, .215, .865, .905, .71, .775, .795, .725, .06), (1.12, .20, .895, .935, .715, .785, .805, .735, .07), (1.01, .20, .90, .965, .685, .785, .805, .735, .07), (.44, .20, .905, 1.42, .545, .79, .81, .74, .05), (.26, .20, .908, 1.465, .565, .79, .81, .74, .03), (-.35, .20, .91, 1.485, .575, .79, .81, .74, .0), (-1.10, .20, .91, 1.465, .56, .785, .805, .735, -.03), (-1.32, .205, .905, 1.41, .54, .78, .80, .73, -.05), (-1.72, .22, .895, .985, .62, .765, .785, .715, -.06), (-1.80, .25, .86, .90, .67, .745, .765, .70, -.07), (-1.835, .34, .74, .75, .67, .73, .75, .68, -.07), (-1.84, .50, .52, .525, .67, .73, .75, .68, -.07)]
    m, sc = scocca(st, [1.20, -1.18], .315, .355)
    for a in (1.20, -1.18): ruota(m, a, .285, .655, .285, .165)
    paraurti(m, sc, .95, .42, 76, .19, .07, .045, 'plastica'); paraurti(m, sc, -.95, .42, 76, .19, .07, .045, 'plastica', -1)
    piastra(m, sc, 'x', 1, -.36, .36, .545, .655, .012, 'fondo'); [piastra(m, sc, 'x', 1, -.36, .36, .552 + i * .026, .562 + i * .026, .02, 'plastica') for i in range(4)]; piastra(m, sc, 'x', 1, .385, .60, .535, .68, .02, 'faro'); piastra(m, sc, 'x', 1, .612, .665, .535, .68, .016, 'ambra')
    piastra(m, sc, 'x', -1, .565, .69, .56, .86, .018, 'rossoFaro'); piastra(m, sc, 'x', -1, -.24, .24, .565, .67, .012, 'targa'); piastra(m, sc, 'x', 1, -.24, .24, .37, .475, .105, 'targa'); piastra(m, sc, 'z', 1, -.36, -.20, .80, .826, .022, 'plastica')
    specchio(m, .76, .985, .815, .08); tergi(m, sc, [(.97, .22), (.74, .0)], [(.97, .56), (.72, .36)]); fondo(m, -1.7, 1.7, .16, .30, .56); m.tubo([(-1.4, .19, .4), (-1.86, .20, .4)], .02, 'ruggine', 8, 1); return m, 3.9, 1.5, 1.7
def furgone():
    st = [(2.58, .60, .62, .625, .84, .90, .915, .85, .10), (2.575, .46, .92, .95, .84, .90, .915, .85, .10), (2.53, .36, 1.05, 1.085, .87, .925, .94, .87, .10), (2.33, .32, 1.13, 1.165, .87, .935, .955, .885, .09), (2.20, .31, 1.16, 1.195, .865, .94, .96, .89, .09), (2.10, .31, 1.17, 1.235, .84, .94, .965, .895, .09), (1.58, .30, 1.18, 2.02, .74, .945, .97, .90, .07), (1.36, .30, 1.185, 2.17, .765, .945, .972, .90, .05), (.9, .30, 1.19, 2.225, .79, .945, .972, .90, .02), (.0, .30, 1.19, 2.235, .80, .945, .972, .90, .0), (-1.4, .30, 1.19, 2.235, .80, .945, .972, .90, .0), (-2.45, .31, 1.19, 2.225, .795, .94, .967, .895, -.02), (-2.60, .34, 1.18, 2.17, .77, .92, .945, .875, -.03), (-2.64, .60, 1.17, 1.98, .75, .905, .93, .86, -.03), (-2.645, 1.17, 1.19, 1.20, .75, .90, .92, .85, -.03)]
    m, sc = scocca(st, [1.72, -1.52], .365, .415, .56)
    for a in (1.72, -1.52): ruota(m, a, .335, .79, .335, .20)
    paraurti(m, sc, 1.3, .50, 74, .22, .075, .05, 'plastica'); paraurti(m, sc, -1.6, .45, 60, .15, .075, .05, 'plastica', -1)
    piastra(m, sc, 'x', 1, -.46, .46, .70, .90, .012, 'fondo'); [piastra(m, sc, 'x', 1, -.46, .46, .708 + i * .032, .722 + i * .032, .022, 'plastica') for i in range(6)]; piastra(m, sc, 'x', 1, .49, .75, .69, .91, .02, 'faro'); piastra(m, sc, 'x', 1, .765, .85, .69, .91, .016, 'ambra')
    piastra(m, sc, 'x', -1, .775, .885, .78, 1.16, .02, 'rossoFaro'); piastra(m, sc, 'x', -1, -.25, .25, .66, .77, .014, 'targa'); piastra(m, sc, 'x', -1, -.10, .10, 1.05, 1.12, .03, 'plastica'); piastra(m, sc, 'x', 1, -.25, .25, .45, .56, .13, 'targa')
    piastra(m, sc, 'z', 1, .84, 1.02, 1.05, 1.085, .026, 'plastica'); piastra(m, sc, 'z', 1, -.52, -.34, 1.05, 1.085, .026, 'plastica'); piastra(m, sc, 'z', 1, -2.55, .62, 1.985, 2.01, .012, 'plastica')
    specchio(m, 1.80, 1.36, .985, .17, .10); tergi(m, sc, [(2.08, .30), (1.80, .06)], [(2.06, .72), (1.80, .46)]); fondo(m, -2.4, 2.4, .22, .40, .66); m.tubo([(-2.0, .27, .5), (-2.66, .28, .5)], .028, 'ruggine', 8, 1); return m, 5.4, 2.35, 2.05
def autobus():
    st = [(5.36, .72, .74, .745, 1.08, 1.13, 1.15, 1.10, .13), (5.36, .44, 1.08, 1.12, 1.08, 1.13, 1.15, 1.10, .13), (5.33, .36, 1.20, 2.50, 1.06, 1.17, 1.19, 1.14, .13), (5.27, .34, 1.20, 2.78, 1.05, 1.19, 1.205, 1.165, .12), (5.10, .33, 1.20, 2.90, 1.04, 1.205, 1.21, 1.175, .08), (4.6, .33, 1.20, 2.94, 1.04, 1.21, 1.215, 1.18, .02), (2.0, .33, 1.20, 2.95, 1.04, 1.21, 1.215, 1.18, .0), (-2.0, .33, 1.20, 2.95, 1.04, 1.21, 1.215, 1.18, .0), (-4.8, .33, 1.20, 2.94, 1.04, 1.21, 1.215, 1.18, -.01), (-5.24, .35, 1.20, 2.88, 1.03, 1.20, 1.205, 1.165, -.04), (-5.37, .40, 1.20, 2.72, 1.02, 1.17, 1.18, 1.13, -.06), (-5.41, .60, 1.20, 2.40, 1.02, 1.14, 1.15, 1.10, -.06), (-5.415, 1.17, 1.20, 1.23, 1.02, 1.13, 1.14, 1.09, -.06)]
    m, sc = scocca(st, [2.78, -3.12], .49, .56, .72, squadra=True)
    for a in (2.78, -3.12): ruota(m, a, .47, .98, .47, .27, 10)
    paraurti(m, sc, 3.6, .50, 62, .26, .07, .045, 'plastica'); paraurti(m, sc, -4.0, .50, 55, .24, .07, .045, 'plastica', -1)
    piastra(m, sc, 'x', 1, .58, .78, .70, .90, .022, 'faro'); piastra(m, sc, 'x', 1, .80, .97, .70, .90, .022, 'faro'); piastra(m, sc, 'x', 1, .56, .99, .685, .70, .03, 'cromo'); piastra(m, sc, 'x', 1, .56, .99, .90, .915, .03, 'cromo'); piastra(m, sc, 'x', 1, -.26, .26, .72, .84, .014, 'targa'); piastra(m, sc, 'x', -1, .90, 1.07, .66, 1.06, .02, 'rossoFaro'); piastra(m, sc, 'x', -1, .90, 1.07, 1.08, 1.20, .02, 'ambra'); piastra(m, sc, 'x', -1, -.26, .26, 1.36, 1.47, .014, 'targa')
    piastra(m, sc, 'x', 1, .88, 1.0, 2.62, 2.70, .02, 'ambra'); m.scatola(1.6, 2.8, 2.93, 3.05, -.42, .42, 'plastica', .02); m.scatola(-3.9, -2.7, 2.93, 3.05, -.42, .42, 'plastica', .02)
    m.tubo([(5.26, 2.62, 1.06), (5.46, 2.60, 1.16), (5.50, 2.42, 1.19)], .014, 'plastica', 8, 4); m.scatola(5.46, 5.52, 2.02, 2.44, 1.10, 1.26, 'plastica', .015); tergi(m, sc, [(5.6, .12, 1.30), (5.6, .30, 2.05)], [(5.6, .92, 1.30), (5.6, .72, 2.0)], 'x'); fondo(m, -5.2, 5.2, .26, .42, .80); return m, 11., 3.05, 2.5

def scocca(st, assi, yc, rc, zi=.44, squadra=False):
    """tubo chiuso per sezioni, suddiviso, ammaccato, con i passaruota tagliati; restituisce (Mod, BVH negli assi del modello)"""
    anelli = []
    for x, yb, ys, yr, wr, ws, wm, wb, bo in st:
        cr = min(.03, (yr - ys) * .3); g = yr - cr > ys + .12
        if squadra: q = [(0, yr), (wr * .5, yr - .008), (wr * .86, yr - .03 * (g + .2)), (wr, yr - (.07 if g else cr)), (ws - .035 if g else ws - .01, yr - .19 if g else (yr - cr + ys) / 2)] + [(ws, ys)]
        else: q = [(0, yr), (wr * .42, yr - cr * .1), (wr * .82, yr - cr * .5), (wr, yr - cr), ((wr + (ws - wr) * .12 + .008, yr - cr - (yr - cr - ys) * .11) if g else (wr + (ws - wr) * .5, (yr - cr + ys) / 2)), (ws, ys)]
        h = ys - yb; q += [(ws + (wm - ws) * .75, ys - min(.035, h * .2)), (wm, ys - min(.11, h * .4)), (wm + .003, (ys + yb) / 2), (wm - .012, yb + min(.15, h * .35)), (wb, yb + min(.045, h * .15)), (wb - .06, yb), (0, yb)]
        r = [(x + bo * (1 - (z / wm) ** 2), y, z) for z, y in q]; anelli.append(r + [(a, b, -c) for a, b, c in r[-2:0:-1]])
    b = bmesh.new(); V = [[b.verts.new((x, -z, y)) for x, y, z in r] for r in anelli]; n = len(V[0]); cre = b.edges.layers.float.new('crease_edge')
    for a, c in zip(V, V[1:]):
        for i in range(n): b.faces.new((a[i], a[(i + 1) % n], c[(i + 1) % n], c[i]))
        for i, w in ((3, .55), (6, .5), (10, .5), (n - 3, .55), (n - 6, .5), (n - 10, .5)):
            e = b.edges.get((a[i], c[i]))
            if e: e[cre] = w
    b.faces.new(V[0]); b.faces.new(V[-1][::-1]); bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); me = bpy.data.meshes.new('scocca'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('scocca', me); bpy.context.scene.collection.objects.link(o)
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 2; attiva(o); bpy.ops.object.modifier_apply(modifier='s'); me = o.data
    for v in me.vertices: p = v.co; d = noise.noise(Vector((p.x * 1.7 + 3, abs(p.y) * 2.1, p.z * 2.3))); e = noise.noise(Vector((p.x * .8 - 7, p.y * 1.3 + 2, p.z * 1.1))); v.co = p - v.normal * (max(0, d - .12) * .05 + max(0, e - .25) * .10)
    cut = bmesh.new()
    for ax in assi:
        for l in (-1, 1):
            z0, z1 = zi, 1.6; A0 = []; A1 = []
            for i in range(28): a = 2 * math.pi * i / 28; A0.append(cut.verts.new((ax + rc * math.cos(a), -l * z0, yc + rc * math.sin(a) * (1 if math.sin(a) > 0 else 1.3)))); A1.append(cut.verts.new((ax + rc * math.cos(a), -l * z1, yc + rc * math.sin(a) * (1 if math.sin(a) > 0 else 1.3))))
            cut.faces.new(A0); cut.faces.new(A1[::-1]); [cut.faces.new((A0[i], A1[i], A1[(i + 1) % 28], A0[(i + 1) % 28])) for i in range(28)]
    bmesh.ops.recalc_face_normals(cut, faces=cut.faces[:]); mc = bpy.data.meshes.new('t'); cut.to_mesh(mc); cut.free(); oc = bpy.data.objects.new('t', mc); bpy.context.scene.collection.objects.link(oc); bo = o.modifiers.new('b', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = oc; bo.solver = 'EXACT'; attiva(o); bpy.ops.object.modifier_apply(modifier='b'); bpy.data.objects.remove(oc)
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, 0), plane_no=(0, 1, 0), clear_outer=True, dist=1e-5); b.verts.index_update(); b.faces.ensure_lookup_table()
    m = Mod(); m.mat = ['carrozzeria', 'fondo']; m.v = [(v.co.x, v.co.z, -v.co.y) for v in b.verts]
    for f in b.faces:
        c = f.calc_center_median(); int_ = any(abs(math.hypot(c.x - a, (c.z - yc) / (1 if c.z > yc else 1.3)) - rc) < .03 and (f.normal.x * (a - c.x) + f.normal.z * (yc - c.z)) > .1 * rc or (abs(-c.y - zi) < .01 and math.hypot(c.x - a, c.z - yc) < rc * 1.3) for a in assi)
        m.f.append([v.index for v in f.verts]); m.fm.append(1 if int_ else 0); m.fp.append(0)
    bv = BVHTree.FromPolygons(m.v, m.f); b.free(); bpy.data.objects.remove(o); return m, bv
def colpisci(sc, o, d):
    p, n, i, t = sc.ray_cast(Vector(o), Vector(d).normalized())
    return (p, n if n.dot(Vector(d)) < 0 else -n) if p else (None, None)
def piastra(m, sc, asse, lato, a0, a1, y0, y1, sp, mat, n=6):  # pannello che segue la scocca: asse 'x' = fronte/retro (a = z), 'z' = fianco (a = x)
    P = []
    for i in range(n + 1):
        for j in range(3):
            a = a0 + (a1 - a0) * i / n; y = y0 + (y1 - y0) * j / 2; o, d = ((lato * 7, y, abs(a)), (-lato, 0, 0)) if asse == 'x' else ((a, y, 3), (0, 0, -1)); p, q = colpisci(sc, o, d)
            if p is None: return
            if asse == 'x' and a < 0: p, q = Vector((p.x, p.y, -p.z)), Vector((q.x, q.y, -q.z))
            P.append((p, q))
    b = bmesh.new(); f = [b.verts.new(p + q * sp) for p, q in P]; r = [b.verts.new(p - q * .03) for p, q in P]; w = 3
    for i in range(n):
        for j in range(2): b.faces.new((f[i * w + j], f[(i + 1) * w + j], f[(i + 1) * w + j + 1], f[i * w + j + 1]))
    bo = [i * w for i in range(n + 1)] + [n * w + 1, n * w + 2] + [i * w + 2 for i in range(n - 1, -1, -1)] + [1]
    for i, k in enumerate(bo): k2 = bo[(i + 1) % len(bo)]; b.faces.new((f[k], f[k2], r[k2], r[k]))
    bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); c = sum((v.co for v in b.verts), Vector()) / len(b.verts); k = b.faces[:][0]
    if k.normal.dot(P[0][1]) < 0: bmesh.ops.reverse_faces(b, faces=b.faces[:])
    fr = [e for e in b.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .8 and all(v in f for v in e.verts)]
    if sp > .01 and min(abs(a1 - a0), y1 - y0) > .03: bmesh.ops.bevel(b, geom=fr, offset=min(.006, sp * .5), segments=1, profile=.5, affect='EDGES', clamp_overlap=True)
    b.verts.index_update(); base = len(m.v); m.v += [tuple(v.co) for v in b.verts]
    if mat not in m.mat: m.mat.append(mat)
    for g in b.faces: m.f.append([base + v.index for v in g.verts]); m.fm.append(m.mat.index(mat)); m.fp.append(0)
    b.free()
def paraurti(m, sc, ox, y, ang, alt, sp, sporge, mat, lato=1, n=26):  # trave che gira attorno agli angoli
    L = []; prec = None; Q = []
    for i in range(n + 1):
        t = -1 + 2 * i / n; a = R(ang) * t; d = Vector((lato * math.cos(a), 0, math.sin(a))); p, q = colpisci(sc, Vector((ox, y, 0)) + Vector((d.x, 0, abs(d.z))) * 5, -Vector((d.x, 0, abs(d.z))))
        if p is None: continue
        Q.append(Vector((p.x, y, p.z if t >= 0 else -p.z)))
    for i, p in enumerate(Q): g = (Q[min(len(Q) - 1, i + 1)] - Q[max(0, i - 1)]).normalized(); q = Vector((g.z, 0, -g.x)); q = q if q.dot(p - Vector((ox, y, 0))) > 0 else -q; e = p + q * sporge; h, w = alt / 2, sp; L.append([tuple(e + q * a + Vector((0, b, 0))) for a, b in ((-w, -h), (-w * .15, -h), (0, -h * .72), (.004, 0), (0, h * .72), (-w * .15, h), (-w, h))])
    m.anelli(L, mat)
def ruota(m, x, y, z, r, l, buchi=8):
    b = len(m.v); t = [(-l * .5, r * .66), (-l * .52, r * .80), (-l * .46, r * .95), (-l * .36, r), (l * .36, r), (l * .46, r * .95), (l * .53, r * .80), (l * .49, r * .66), (l * .40, r * .64)]; m.tornio(t, (x, y, z), 'gomma', 'z', 30)
    for i in (-.22, 0, .22): m.tornio([(l * i - .005, r * .985), (l * i - .004, r * 1.006), (l * i + .004, r * 1.006), (l * i + .005, r * .985)], (x, y, z), 'fondo', 'z', 30)
    m.tornio([(l * .38, r * .66), (l * .47, r * .665), (l * .47, r * .64), (l * .38, r * .60), (l * .20, r * .56), (l * .18, r * .46), (l * .32, r * .30), (l * .32, r * .18), (l * .40, r * .16), (l * .41, .001)], (x, y, z), 'cerchio', 'z', 28)
    from mathutils import Matrix
    for j in range(buchi): a = 2 * math.pi * (j + .5) / buchi; m.tornio([(l * .24, r * .062), (l * .262, r * .062)], (x + r * .40 * math.cos(a), y + r * .40 * math.sin(a), z), 'fondo', 'z', 8)
    for j in range(5): a = 2 * math.pi * j / 5; m.tornio([(l * .30, r * .032), (l * .355, r * .03)], (x + r * .235 * math.cos(a), y + r * .235 * math.sin(a), z), 'cromo', 'z', 6)
    for i in range(b, len(m.v)):  # gomma sgonfia: appoggia e si allarga
        px, py, pz = m.v[i]; k = max(0, r * .16 - py) / (r * .16)
        if k > 0: m.v[i] = (px + (px - x) * .10 * k, max(py, 0) * .4 + r * .055 * (1 - k) if py < r * .16 else py, pz + (pz - z) * .30 * k)
def specchio(m, x, y, z, h, w=.13): m.tubo([(x + .03, y - .03, z - .07), (x, y, z + .02)], .012, 'plastica', 6, 1); m.scatola(x - .03, x + .035, y - h * .15, y + h * .95, z - w * .15, z + w * .72, 'plastica', .016, 2); m.scatola(x - .033, x - .029, y - h * .03, y + h * .83, z - w * .06, z + w * .62, 'faro', 0)
def tergi(m, sc, *spazz, asse='y'):
    if spazz and isinstance(spazz[-1], str): asse = spazz[-1]; spazz = spazz[:-1]
    for a, b in spazz:
        P = []
        for i in range(5):
            t = i / 4; q = [a[k] + (b[k] - a[k]) * t for k in range(len(a))]; p, n = colpisci(sc, (q[0], 4, abs(q[1])), (0, -1, 0)) if len(q) == 2 else colpisci(sc, (7, q[2], abs(q[1])), (-1, 0, 0))
            if p: P.append(tuple(p + n * .016))
        if len(P) > 2: m.tubo(P, .007, 'fondo', 5, 1)
def fondo(m, x0, x1, y0, y1, w): m.scatola(x0, x1, y0, y1, -w, w, 'fondo', .01)

def carrozzeria(nome, L, H, W):
    m = bpy.data.materials.new('carrozzeria'); N = Nodi(m); g = N.n('NewGeometry'); se = N.n('SeparateXYZ'); N.metti(N.n('TexCoord').outputs['Object'], se.inputs[0]); X, Y, Z = se.outputs; sn = N.n('SeparateXYZ'); N.metti(g.outputs['Normal'], sn.inputs[0]); nx, ny, nz = sn.outputs; ma = N.mate
    ux = ma('MULTIPLY_ADD', X, 1 / L, .5); vz = ma('MULTIPLY', Z, 1 / H); uy = ma('MULTIPLY', Y, -2 / W)
    def vista(v, u, w): t = N.n('TexImage', interpolation='Cubic', extension='EXTEND'); t.image = bpy.data.images.load(f'{MASCH}/{nome}_{v}.png'); t.image.colorspace_settings.name = 'Non-Color'; c = N.n('CombineXYZ'); N.metti(u, c.inputs[0]); N.metti(w, c.inputs[1]); N.metti(c.outputs[0], t.inputs[0]); return t.outputs[0]
    lato = ma('GREATER_THAN', ma('ABSOLUTE', ny), .60); alto = ma('GREATER_THAN', nz, .40); av = ma('GREATER_THAN', nx, 0); ms = N.mix(lato, N.mix(alto, N.mix(av, vista('retro', uy, vz), vista('fronte', uy, vz)), vista('sopra', ux, uy)), vista('lato', ux, vz)); sc = N.n('SeparateColor'); N.metti(ms, sc.inputs[0]); gl, gu, de = [N.gradino(q, .35, .65) for q in sc.outputs[:3]]; sotto = ma('LESS_THAN', nz, -.5); gl = ma('MULTIPLY', gl, ma('SUBTRACT', 1, sotto))
    r1, r2, r3, r4 = N.rum(1.5, 7), N.rum(11, 6), N.rum(60, 4), N.rum(5, 5, (1.6, 1.6, .16)); ao = N.n('AmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = .16; oc = ao.outputs['AO']; bv = N.n('Bevel', samples=6); bv.inputs[0].default_value = .014
    dd = N.n('VectorMath', operation='DOT_PRODUCT'); N.metti(bv.outputs[0], dd.inputs[0]); N.metti(g.outputs['Normal'], dd.inputs[1]); bordo = N.gradino(ma('SUBTRACT', 1, dd.outputs[1]), .01, .12); basso = N.gradino(vz, .42, .06); oriz = N.gradino(nz, .5, .95)
    k = ma('ADD', ma('ADD', ma('MULTIPLY', r1, .62), ma('MULTIPLY', r2, .26)), ma('MULTIPLY', r3, .12)); k = ma('ADD', k, ma('ADD', ma('MULTIPLY', basso, .13), ma('ADD', ma('MULTIPLY', oriz, .045), ma('MULTIPLY', bordo, .10)))); k = ma('ADD', k, ma('MULTIPLY', ma('SUBTRACT', 1, oc), .10)); ru = N.gradino(k, .575, .605); alone = N.gradino(k, .53, .585)
    colR = N.mix(N.gradino(r2, .35, .65), (.052, .021, .011), (.185, .075, .028)); colR = N.mix(N.gradino(r3, .5, .75), colR, (.24, .115, .045))
    ver = N.mix(N.gradino(r1, .3, .7), (.50, .50, .50), (.64, .64, .64)); ver = N.mix(de, ver, (.47, .425, .32)); ver = N.mix(ma('MULTIPLY', alone, .55), ver, (.20, .125, .075)); cola = ma('MULTIPLY', N.gradino(r4, .52, .70), .35); ver = N.mix(cola, ver, (.13, .095, .065)); fango = ma('MULTIPLY', basso, N.gradino(r2, .25, .60)); ver = N.mix(ma('MULTIPLY', fango, .85), ver, (.115, .092, .066)); col = N.mix(ru, ver, colR)
    vo = N.n('TexVoronoi', feature='DISTANCE_TO_EDGE'); N.metti(N.n('TexCoord').outputs['Object'], vo.inputs['Vector']); vo.inputs['Scale'].default_value = 7; cre = ma('MULTIPLY', N.gradino(vo.outputs[0], .022, .006), N.gradino(r1, .53, .60)); pol = ma('MULTIPLY', N.gradino(ma('ADD', ma('MULTIPLY', r2, .5), ma('MULTIPLY', r4, .6)), .38, .72), .62); vet = N.mix(pol, (.010, .012, .013), (.155, .138, .108)); vet = N.mix(ma('MULTIPLY', cre, .8), vet, (.33, .34, .33))
    col = N.mix(gl, col, vet); col = N.mix(gu, col, (.012, .012, .012)); ruv = N.mixf(ru, N.mixf(ma('MAXIMUM', fango, cola), .40, .82), .92); ruv = N.mixf(gl, ruv, N.mixf(ma('MAXIMUM', pol, cre), .06, .72)); ruv = N.mixf(gu, ruv, .85)
    no = lambda x: ma('SUBTRACT', 1, x); pit = ma('MULTIPLY', ma('MULTIPLY', no(ru), no(gl)), ma('MULTIPLY', no(gu), no(de))); pit = ma('MULTIPLY', pit, no(ma('MULTIPLY', ma('MAXIMUM', ma('MULTIPLY', fango, .85), ma('MAXIMUM', cola, ma('MULTIPLY', alone, .55))), .9)))
    b = N.n('BsdfPrincipled'); N.metti(col, b.inputs['Base Color']); N.metti(ruv, b.inputs['Roughness']); alt = ma('ADD', ma('MULTIPLY', gu, -1.), ma('ADD', ma('MULTIPLY', gl, -.55), ma('MULTIPLY', ma('MULTIPLY', ru, r3), .30))); bu = N.n('Bump'); bu.inputs['Strength'].default_value = .8; bu.inputs['Distance'].default_value = .010; N.metti(alt, bu.inputs['Height']); N.metti(bv.outputs[0], bu.inputs['Normal']); N.metti(bu.outputs[0], b.inputs['Normal'])
    out = N.n('OutputMaterial'); em = N.n('Emission'); cc = N.n('CombineColor'); N.metti(ruv, cc.inputs[0]); cc.inputs[1].default_value = 0; N.metti(pit, cc.inputs[2]); im = N.n('TexImage'); return dict(m=m, N=N, b=b, out=out, em=em, col=col, rm=cc.outputs[0], im=im)

def costruisci(nome):
    sc = A.scena(); m, L, H, W = {'berlina': berlina, 'utilitaria': utilitaria, 'furgone': furgone, 'autobus': autobus}[nome](); b = bmesh.new(); V = [b.verts.new((x, -z, y)) for x, y, z in m.v]; lay = b.faces.layers.int.new('mt')
    for f, k in zip(m.f, m.fm):
        try: q = b.faces.new([V[i] for i in f]); q[lay] = k; q.material_index = k; q.smooth = True
        except ValueError: pass
    bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, 0), plane_no=(0, 1, 0), clear_outer=True, dist=1e-5); fuori = [v for v in b.verts if not v.link_faces]; bmesh.ops.delete(b, geom=fuori, context='VERTS'); bmesh.ops.triangulate(b, faces=b.faces[:], quad_method='BEAUTY', ngon_method='BEAUTY'); bmesh.ops.dissolve_degenerate(b, dist=1e-5, edges=b.edges[:]); bmesh.ops.triangulate(b, faces=b.faces[:]); me = bpy.data.meshes.new(nome); b.to_mesh(me); b.free(); o = bpy.data.objects.new(nome, me); sc.collection.objects.link(o)
    mats = [carrozzeria(nome, L, H, W) if n == 'carrozzeria' else A.materiale(n, 8) for n in m.mat]; [me.materials.append(q['m']) for q in mats]; me.set_sharp_from_angle(angle=R(40)); attiva(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=R(60), island_margin=.0, area_weight=.4); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin=.003); bpy.ops.object.mode_set(mode='OBJECT'); dico(nome, len(me.vertices), 'vertici', len(me.polygons), 'triangoli')
    sp = o.copy(); sp.scale = (1, -1, 1); sc.collection.objects.link(sp); pi = bpy.data.meshes.new('p'); pi.from_pydata([(-20, -20, -.01), (20, -20, -.01), (20, 20, -.01), (-20, 20, -.01)], [], [(0, 1, 2, 3)]); op = bpy.data.objects.new('p', pi); sc.collection.objects.link(op); sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = 1.6
    A.cuoci(o, mats, nome, 1024); dico('cotto', nome)
    nl = len(me.loops); vi = np.zeros(nl, np.int32); me.loops.foreach_get('vertex_index', vi); uv = np.zeros(nl * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); cn = np.zeros(nl * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3); co = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); ch, D, I = {}, [], []; gg = lambda v: (float(v[0]), float(v[2]), float(-v[1]))
    for l in range(nl):
        q = (int(vi[l]), round(float(uv[l, 0]), 5), round(float(uv[l, 1]), 5), *[int(round(float(x) * 60)) for x in cn[l]])
        if q not in ch: ch[q] = len(D); D.append([*gg(co[vi[l]]), *gg(cn[l]), float(uv[l, 0]), 1 - float(uv[l, 1])])
        I.append(ch[q])
    open(f'{FUORI}/{nome}.bin', 'wb').write(np.array(D, '<f4').tobytes() + np.array(I, '<u4').tobytes()); json.dump(dict(nome=nome, vertici=len(D), indici=len(I), L=L, H=H, W=W), open(f'{FUORI}/{nome}.json', 'w')); A.luci(sc)
    for l in bpy.data.objects:
        if l.type == 'LIGHT': l.location = Vector(l.location) * 5; l.data.energy *= 30; l.data.size *= 5; l.rotation_euler = (Vector((0, 0, .7)) - l.location).to_track_quat('-Z', 'Y').to_euler()
    A.foto(sc, nome + '_a', (0, 0, H * .45), L * 1.08, (.75, -1, .42), 960, 560, 32); A.foto(sc, nome + '_b', (0, 0, H * .45), L * 1.08, (-.8, -1, .5), 960, 560, 32); dico('fatto', nome)
for n in (['berlina', 'utilitaria', 'furgone', 'autobus'] if CHI == 'tutti' else CHI.split(',')):
    try: costruisci(n)
    except Exception: import traceback; traceback.print_exc(); dico('ERRORE', n)
