// Unisce più immagini in un foglio unico: node foglio.mjs uscita.png colonne larghezza altezza img1 img2 …
import sharp from 'sharp';
const [out, col, w, h, ...im] = process.argv.slice(2), C = +col, W = +w, HH = +h, c = [];
for (let i = 0; i < im.length; i++) c.push({ input: await sharp(im[i]).resize(W, HH, { fit: 'contain', background: '#333' }).flatten({ background: '#444' }).toBuffer(), left: (i % C) * W, top: Math.floor(i / C) * HH });
await sharp({ create: { width: W * C, height: HH * Math.ceil(im.length / C), channels: 3, background: '#333' } }).composite(c).png().toFile(out);
