// Ritaglia una parte di un'immagine: node ritaglia.mjs ingresso uscita x y larghezza altezza [larghezza finale]
import sharp from 'sharp'; const [i, o, x, y, w, h, f] = process.argv.slice(2); let s = sharp(i).extract({ left: +x, top: +y, width: +w, height: +h }); if (f) s = s.resize(+f); await s.png().toFile(o);
