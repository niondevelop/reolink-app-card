/* Geteiltes Breitbild (aspect_ratio: split): linke Hälfte oben, rechte Hälfte unten, z. B. das 32:9-Bild einer Duo.
   Gleiche Schnittstelle wie der Entzerrer des Fischauges, damit die Karte beide gleich zeichnen kann. */
export class Splitter {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    // Für die Karte: ein 2D-Canvas verliert keinen WebGL-Kontext
    this.gl = { isContextLost: () => false };
  }

  /* src: Video, Bild oder null (das letzte Bild bleibt stehen); key ändert sich mit jedem neuen Einzelbild */
  render(src, key) {
    const { canvas, ctx } = this, dpr = Math.min(2, window.devicePixelRatio);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    const fresh = src && (src !== this.src || key !== this.key), sig = `${w}x${h}`;
    if (fresh) { this.src = src; this.key = key; }
    if (!this.src || (!fresh && sig === this.sig)) return;
    this.sig = sig;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const sw = this.src.videoWidth || this.src.naturalWidth, sh = this.src.videoHeight || this.src.naturalHeight;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    if (!sw || !sh) return;
    // Jede Hälfte in ihre halbe Fläche einpassen (ganz sichtbar, mittig)
    const half = sw / 2, s = Math.min(w / half, h / 2 / sh), dw = half * s, dh = sh * s, dx = (w - dw) / 2;
    [0, 1].forEach((i) => ctx.drawImage(this.src, i * half, 0, half, sh, dx, i * h / 2 + (h / 2 - dh) / 2, dw, dh));
  }

  destroy() { this.canvas.remove(); }
}
