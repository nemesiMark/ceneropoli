// Ombre del sole: una mappa grande di tutta la città, ridisegnata solo quando il sole si sposta,
// e una piccola attorno al giocatore, ridisegnata a ogni fotogramma con zombie e oggetti vicini.
import * as THREE from 'three';
import { S } from './mappa.js';
import { U } from './materiali.js';
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
function mappa(n) { const d = new THREE.DepthTexture(n, n, THREE.UnsignedShortType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return new THREE.WebGLRenderTarget(n, n, { depthTexture: d, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, stencilBuffer: false }); }
export class Ombre {
  constructor(renderer, nA, nB) { this.r = renderer; this.a = mappa(nA); this.b = mappa(nB); this.nB = nB; this.camA = new THREE.OrthographicCamera(); this.camB = new THREE.OrthographicCamera(); U.tOmA.value = this.a.depthTexture; U.tOmB.value = this.b.depthTexture; U.uOmT.value.set(1 / nA, 1 / nB); this.R = 26; }
  guarda(cam, dir, cx, cy, cz) { const up = Math.abs(dir.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), up); cam.quaternion.setFromRotationMatrix(m); cam.position.set(cx, cy, cz); cam.updateMatrixWorld(true); }
  matrice(cam, u, bias) { cam.updateProjectionMatrix(); u.value.copy(BIAS).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); u.value.elements[14] -= bias; }
  citta(dir, scene) { // scene: elenco di scene da disegnare
    const c = this.camA; this.guarda(c, dir, S / 2, 0, S / 2); const inv = c.matrixWorldInverse, b = new THREE.Box3(), p = new THREE.Vector3(); for (const x of [-2, S + 2]) for (const y of [-1, 62]) for (const z of [-2, S + 2]) b.expandByPoint(p.set(x, y, z).applyMatrix4(inv));
    c.left = b.min.x; c.right = b.max.x; c.bottom = b.min.y; c.top = b.max.y; c.near = -b.max.z - 260; c.far = -b.min.z + 1; this.matrice(c, U.uOmA, 0.00006); this.r.setRenderTarget(this.a); this.r.clear(true, true, false); for (const s of scene) this.r.render(s, c); this.r.setRenderTarget(null);
  }
  vicino(dir, centro, scene, R = this.R) {
    const c = this.camB; this.guarda(c, dir, 0, 0, 0); const p = centro.clone().applyMatrix4(c.matrixWorldInverse), t = 2 * R / this.nB; p.x = Math.round(p.x / t) * t; p.y = Math.round(p.y / t) * t; // a scatti interi: le ombre non tremano
    c.left = p.x - R; c.right = p.x + R; c.bottom = p.y - R; c.top = p.y + R; c.near = -p.z - 45; c.far = -p.z + 40; this.matrice(c, U.uOmB, 0.0004); this.r.setRenderTarget(this.b); this.r.clear(true, true, false); for (const s of scene) this.r.render(s, c); this.r.setRenderTarget(null);
  }
}
