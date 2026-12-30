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
// Copia a un solo canale del ritaglio (alfa) degli strati scelti: chi disegna le foglie legge un byte per punto invece di quattro, anche dove l'immagine è vuota
export function soloAlfa(renderer, tex, n, scelti) {
  const gl = renderer.getContext(), T = gl.TEXTURE_2D_ARRAY, t = gl.createTexture(), f = gl.createFramebuffer(), p = gl.createProgram();
  for (const [tipo, s] of [[gl.VERTEX_SHADER, 'void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1)*4. - 1., 0., 1.); }'], [gl.FRAGMENT_SHADER, 'precision highp float; precision highp sampler2DArray; uniform sampler2DArray t; uniform int s; out vec4 o; void main(){ o = vec4(texelFetch(t, ivec3(gl_FragCoord.xy, s), 0).a); }']]) { const x = gl.createShader(tipo); gl.shaderSource(x, '#version 300 es\n' + s); gl.compileShader(x); gl.attachShader(p, x); gl.deleteShader(x); }
  gl.linkProgram(p); gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T, t); gl.texStorage3D(T, Math.log2(n) + 1, gl.R8, n, n, Math.max(1, scelti.length)); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.bindTexture(T, tex.sourceTexture); gl.uniform1i(gl.getUniformLocation(p, 't'), 0); const uS = gl.getUniformLocation(p, 's'); gl.bindVertexArray(null); for (const k of [gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST]) gl.disable(k); gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, n, n);
  scelti.forEach((s, k) => { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, k); gl.uniform1i(uS, s); gl.drawArrays(gl.TRIANGLES, 0, 3); });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteProgram(p); gl.bindTexture(T, t); gl.generateMipmap(T); renderer.resetState(); return new THREE.ExternalTexture(t);
}
export function volume3D(d, w, h, p, formato, lineare) { const t = new THREE.Data3DTexture(d, w, h, p); t.format = formato; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = lineare ? THREE.LinearFilter : THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }
// texture semplice (armi, mani): n = lato ridotto, 0 per la misura originale
export async function texture(url, srgb, n = 0) { const t = new THREE.Texture(await immagine(url, n)); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = srgb ? 8 : 4; t.needsUpdate = true; return t; }
