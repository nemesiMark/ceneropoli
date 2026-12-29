// Caricamento: texture ad array create direttamente nella scheda video, file binari, avanzamento.
import * as THREE from 'three';
export class Carico { // conta i passi fatti e avvisa chi disegna la barra
  constructor(avviso) { this.tot = 0; this.fatti = 0; this.avviso = avviso; }
  attendi(n) { this.tot += n; } fatto(testo) { this.fatti++; this.avviso(this.fatti / Math.max(1, this.tot), testo); }
}
export async function binario(url, C) { const r = await fetch(url); if (!r.ok) throw new Error('File mancante: ' + url); const b = await r.arrayBuffer(); C?.fatto(); return b; }
export async function json(url, C) { const r = await fetch(url); if (!r.ok) throw new Error('File mancante: ' + url); const b = await r.json(); C?.fatto(); return b; }
export async function immagine(url, n) { const r = await fetch(url); if (!r.ok) throw new Error('File mancante: ' + url); const o = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }; if (n) { o.resizeWidth = n; o.resizeHeight = n; o.resizeQuality = 'medium'; } return createImageBitmap(await r.blob(), o); }
export async function strati(renderer, urls, n, srgb, C, ridotto = false) {
  const gl = renderer.getContext(), t = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY; C.attendi(urls.length);
  const lega = () => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); };
  lega(); gl.texStorage3D(T, Math.log2(n) + 1, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, n, n, urls.length);
  gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const af = gl.getExtension('EXT_texture_filter_anisotropic'); if (af) gl.texParameterf(T, af.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(srgb ? 8 : 2, gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); renderer.resetState();
  let prossimo = 0; const lavora = async () => { while (prossimo < urls.length) { const i = prossimo++, b = await immagine(urls[i], ridotto ? n : 0); lega(); gl.texSubImage3D(T, 0, 0, 0, i, n, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); renderer.resetState(); C.fatto(); } };
  await Promise.all(Array.from({ length: 6 }, lavora)); lega(); gl.generateMipmap(T); renderer.resetState();
  const e = new THREE.ExternalTexture(t); return e;
}
export function volume3D(d, w, h, p, formato, lineare) { const t = new THREE.Data3DTexture(d, w, h, p); t.format = formato; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = lineare ? THREE.LinearFilter : THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
// texture semplice (armi, mani): n = lato ridotto, 0 per la misura originale
export async function texture(url, srgb, n = 0) { const t = new THREE.Texture(await immagine(url, n)); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = srgb ? 8 : 4; t.needsUpdate = true; return t; }
