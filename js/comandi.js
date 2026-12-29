// Tastiera e mouse. Mentre si gioca il puntatore resta bloccato nella finestra.
const FERMA = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Slash', 'Quote', 'Backspace', 'Enter']);
export class Comandi {
  constructor(canvas) {
    Object.assign(this, { c: canvas, giu: new Set(), nuovi: new Set(), mx: 0, my: 0, sin: false, des: false, clicS: false, clicD: false, rot: 0, rotA: 0, tRot: 0, gioco: false, finto: false, bloccato: false, miraFissa: false, miraSu: false });
    this.perso = this.tasto = () => {}; // perso: il puntatore si è liberato durante il gioco; tasto: tasti premuti fuori dal gioco
    const su = (o, n, f, x) => o.addEventListener(n, f, x);
    su(document, 'pointerlockchange', () => { const b = document.pointerLockElement === canvas; if (b === this.bloccato) return; this.bloccato = b; this.svuota(); if (!b && this.gioco) this.perso(); });
    su(document, 'keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return; if (this.gioco && FERMA.has(e.code)) e.preventDefault(); if (e.repeat) { if (this.gioco) this.giu.add(e.code); return; } // tasto già tenuto quando il gioco riprende
      if (e.code === 'Escape' && this.gioco) { this.perso(); return; } if (!this.gioco) { this.tasto(e); return; } this.giu.add(e.code); this.nuovi.add(e.code);
    });
    su(document, 'keyup', (e) => { this.giu.delete(e.code); if (e.key === 'Meta' || e.key === 'Control') this.giu.clear(); });
    su(document, 'mousemove', (e) => { if (!this.gioco || !this.bloccato || Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; this.mx += e.movementX; this.my += e.movementY; });
    su(canvas, 'mousedown', (e) => { if (!this.gioco) return; e.preventDefault(); if (e.button === 0 && !e.ctrlKey) { this.sin = true; this.clicS = true; } else if (e.button === 2 || e.button === 0) { this.des = true; this.clicD = true; } });
    su(document, 'mouseup', (e) => { if (e.button === 0) { this.sin = false; if (e.ctrlKey) this.des = false; } else if (e.button === 2) this.des = false; });
    su(document, 'contextmenu', (e) => { if (this.gioco || e.target === canvas) e.preventDefault(); });
    su(document, 'wheel', (e) => { if (!this.gioco) return; if (e.cancelable) e.preventDefault(); this.rotA += e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY; }, { passive: false });
    su(window, 'blur', () => { this.svuota(); if (this.gioco) this.perso(); }); su(document, 'visibilitychange', () => { if (document.hidden) { this.svuota(); if (this.gioco) this.perso(); } });
  }
  svuota() { this.giu.clear(); this.nuovi.clear(); this.mx = this.my = this.rot = this.rotA = 0; this.sin = this.des = this.clicS = this.clicD = this.miraSu = false; }
  // Chrome rifiuta il blocco per circa un secondo dopo Esc: in quel caso la promessa dà «false» e serve un altro clic
  blocca() {
    if (this.finto) { this.bloccato = true; return Promise.resolve(true); } if (document.pointerLockElement === this.c) return Promise.resolve(true);
    return new Promise((f) => { let t = 0; const fine = () => { document.removeEventListener('pointerlockchange', fine); document.removeEventListener('pointerlockerror', fine); clearTimeout(t); f(document.pointerLockElement === this.c); }; t = setTimeout(fine, 900); document.addEventListener('pointerlockchange', fine); document.addEventListener('pointerlockerror', fine); try { this.c.requestPointerLock()?.catch?.(fine); } catch { fine(); } });
  }
  lascia() { if (document.pointerLockElement) document.exitPointerLock(); if (this.finto) this.bloccato = false; }
  inizio(dt) { // prima di un fotogramma: rotella a scatti e mira fissa
    this.tRot -= dt; this.rot = 0; if (Math.abs(this.rotA) > 24 && this.tRot <= 0) { this.rot = Math.sign(this.rotA); this.rotA = 0; this.tRot = 0.13; } else if (this.tRot > 0) this.rotA = 0; if (this.clicD) this.miraSu = !this.miraSu;
  }
  get mira() { return this.miraFissa ? this.miraSu : this.des; }
  set mira(v) { this.miraSu = v; }
  tieni(...k) { for (const c of k) if (this.giu.has(c)) return true; return false; }
  preso(c) { return this.nuovi.delete(c); } // premuto adesso: vale una volta sola
  fine() { this.nuovi.clear(); this.mx = this.my = 0; this.clicS = this.clicD = false; }
}
