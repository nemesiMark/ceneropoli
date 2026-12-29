# Porta le armi CC0 di Poly Haven nello stesso formato e negli stessi assi di armi.py (x = canna, y = alto, z = destra, origine nella presa destra).
# Uso: Blender -b --factory-startup -P armi-ph.py -- <nome,nome|tutte> [cartella modelli] [cartella uscita]
import bpy, sys, os, json, math
import numpy as np
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
arg = sys.argv[sys.argv.index('--') + 1:]; CHI = arg[0]; DA = arg[1] if len(arg) > 1 else '/tmp/cnp/ph/oggetti'; FUORI = arg[2] if len(arg) > 2 else '/tmp/cnp/armi'
import armi as A
from armi import dico
A.FUORI = FUORI; R = math.radians
# pezzi: nome nel modello -> (parte, spostamento). perni e punti nelle coordinate del modello; 'asse' porta il modello negli assi delle armi
P = dict(
    pistola=dict(id='service_pistol', orig=(-.004, .002, 0), pezzi={'service_pistol_pistol_a': ('corpo', 0), 'service_pistol_slide_a': ('otturatore', 0), 'service_pistol_hammer_a': ('cane', 0), 'service_pistol_trigger_a': ('grilletto', 0), 'service_pistol_magazine_loaded': ('caricatore', .0915)},
        perni=dict(cane=(-.030, .053, 0), grilletto=(.052, .040, 0)), tri=dict(caricatore=1500), mira=(-.008, .0775, 0), bocca=(.174, .0605, 0), espelle=(.050, .066, .014), D=(0, 0, 0, 15), S=(.006, -.012, 0)),
    precisione=dict(id='bolt_action_rifle_7_62', orig=(-.362, .004, 0), pezzi={'bolt_action_rifle_7_62': ('corpo', 0), 'bolt_action_rifle_7_62_scope': ('mirino', 0), 'bolt_action_rifle_7_62_wrap': ('fascia', 0), 'bolt_action_rifle_7_62_bolt_a': ('otturatore', 0), 'bolt_action_rifle_7_62_trigger': ('grilletto', 0)},
        perni=dict(otturatore=(-.21, .0505, 0), grilletto=(-.288, .002, 0)), tri=dict(mirino=2600), mira=(-.262, .0835, 0), bocca=(.605, .051, 0), espelle=(-.20, .055, .018), D=(0, 0, 0, 56), S=(-.005, .008, 0)),
    piede=dict(id='crowbar_01', orig=(0, -.17, 0), pezzi={'crowbar_01': ('corpo', 0)}, giro=90, D=(0, 0, 0, 0), punta=(0, .25, 0)),
    machete=dict(id='machete', orig=(0, -.055, 0), pezzi={'machete': ('corpo', 0)}, giro=90, D=(0, 0, 0, 0), punta=(0, .50, 0)),
    katana=dict(id='antique_katana_01', orig=(.004, -.10, 0), pezzi={'antique_katana_01': ('corpo', 0)}, giro=0, D=(0, 0, 0, 0), punta=(0, .66, 0)))
def costruisci(nome):
    w = P[nome]; sc = A.scena(); bpy.ops.import_scene.gltf(filepath=f"{DA}/{w['id']}/modello.gltf"); bpy.context.view_layer.update(); O = np.array(w['orig'], float); giro = Matrix.Rotation(R(w.get('giro', 0)), 4, 'Z')  # 'giro' attorno all'alto (asse z di Blender)
    parti = []; dati = []; ind = []; nv = 0; tutti = []; nomi = {o.name: o for o in sc.objects}; tex = []
    for pz, (parte, dx) in w['pezzi'].items():
        o = nomi[pz]; me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh().copy(); me.transform(giro @ Matrix.Translation((dx, 0, 0)) @ o.matrix_world); n = bpy.data.objects.new('p_' + parte, me); sc.collection.objects.link(n)
        lim = w.get('tri', {}).get(parte); me.calc_loop_triangles(); nt = len(me.loop_triangles)
        if lim and nt > lim: A.attiva(n); d = n.modifiers.new('d', 'DECIMATE'); d.ratio = lim / nt; bpy.ops.object.modifier_apply(modifier='d'); me = n.data
        tutti.append(n); mats = [s.material for s in n.material_slots]; me.calc_loop_triangles(); nl = len(me.loops); vi = np.zeros(nl, np.int32); me.loops.foreach_get('vertex_index', vi); uv = np.zeros(nl * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); cn = np.zeros(nl * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3); co = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        perno = np.array(w.get('perni', {}).get(parte, w['orig']), float) - O; ch = {}; D = []; I = []
        for t in me.loop_triangles:
            if mats and mats[t.material_index] and 'glass' in mats[t.material_index].name.lower(): continue
            for l in t.loops:
                p = co[vi[l]]; q = (int(vi[l]), round(float(uv[l, 0]), 5), round(float(uv[l, 1]), 5), *[round(float(x), 2) for x in cn[l]])
                if q not in ch: ch[q] = len(D); g = cn[l]; D.append((p[0] - O[0], p[2] - O[1], -p[1] - O[2], g[0], g[2], -g[1], uv[l, 0], 1 - uv[l, 1]))
                I.append(ch[q])
        mt = next((m.name for m in mats if m), ''); parti.append(dict(nome=parte, perno=[float(x) for x in perno], vertici=len(D), indici=len(I), materiale=mt)); dati.append(np.array(D, '<f4').tobytes()); ind.append(np.array(I, '<u4').tobytes()); nv += len(D); dico(nome, parte, len(D), 'vertici', len(I) // 3, 'triangoli', mt)
    f = lambda k: [float(x) for x in np.array(w[k], float) - O] if k in w and w[k] else None
    json.dump(dict(nome=nome, id=w['id'], parti=parti, mira=f('mira'), bocca=f('bocca'), espelle=f('espelle'), punta=f('punta'), D=list(w['D']), S=f('S')), open(f'{FUORI}/{nome}.json', 'w')); open(f'{FUORI}/{nome}.bin', 'wb').write(b''.join(dati) + b''.join(ind))
    for o in list(sc.objects):
        if o not in tutti: bpy.data.objects.remove(o)
    A.luci(sc); T = np.concatenate([np.array([v.co for v in o.data.vertices]) for o in tutti]); lama = nome in ('piede', 'machete', 'katana')
    if lama:  # le lame stanno sdraiate nell'icona
        for o in tutti: o.data.transform(Matrix.Rotation(R(90), 4, 'Y')); T = np.concatenate([np.array([v.co for v in o.data.vertices]) for o in tutti])
    a, b = T.min(0), T.max(0); c = tuple((a + b) / 2); la = max(b[0] - a[0], (b[2] - a[2]) * 2) * 1.06
    if la < .5:
        for l in [x for x in sc.objects if x.type == 'LIGHT']: l.location *= .75; l.data.energy *= .6
    A.foto(sc, nome + '_icona', c, la, (.0, -1, .12), 720, 360); A.foto(sc, nome + '_vista', c, la * .95, (-.75, .55, .55), 900, 640); dico('fatto', nome)
for n in (P if CHI == 'tutte' else CHI.split(',')):
    try: costruisci(n)
    except Exception: import traceback; traceback.print_exc(); dico('ERRORE', n)
