// Elenca i pezzi di un modello con ingombro e materiale. Uso: node pezzi.mjs id [id…]
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const id of process.argv.slice(2)) {
  const doc = await io.read(`/tmp/cnp/ph/oggetti/${id}/modello.gltf`); console.log('== ' + id);
  for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const M = n.getWorldMatrix();
    for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION'), mn = [9, 9, 9], mx = [-9, -9, -9], e = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let k = 0; k < 3; k++) { const v = M[k] * e[0] + M[4 + k] * e[1] + M[8 + k] * e[2] + M[12 + k]; mn[k] = Math.min(mn[k], v); mx[k] = Math.max(mx[k], v); } }
      console.log(' ', n.getName().slice(0, 34).padEnd(34), '| mesh', m.getName().slice(0, 26).padEnd(26), '|', mn.map((v) => v.toFixed(2)).join(','), '→', mx.map((v) => v.toFixed(2)).join(','), '| tri', p.getIndices().getCount() / 3, '|', p.getMaterial().getName().slice(0, 30), p.getMaterial().getAlphaMode()); } }
}
