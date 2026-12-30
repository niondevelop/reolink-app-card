/* Fischauge: entzerrte Ansicht mit virtuellem Schwenken, Neigen und Zoomen – Methoden der Klasse ReolinkAppCard.
   Ein Canvas liegt über dem runden Originalbild; lässt sich das nicht entzerren, bleibt das Original sichtbar.
   Pro Kamera: fe = Optionen, feView = Blick (fehlt in der Startansicht), feRaw = Originalbild zeigen. */
import { Dewarper, clampView, focalPx, lookAt } from '../fisheye.js';

const SPEED = 45; // Steuerkreuz: Grad pro Sekunde bei Zoom 1
const DEG = 180 / Math.PI;
const MOVES = { ptz_left: ['pan', -1], ptz_right: ['pan', 1], ptz_up: ['tilt', 1], ptz_down: ['tilt', -1], ptz_zoom_in: ['zoom', 1], ptz_zoom_out: ['zoom', -1] };
// Vom Video einer Aufnahme bleibt nur die Bedienleiste sichtbar
const BAR_CSS = 'position:absolute;inset:auto 0 0;width:100%;height:56px;object-fit:none;object-position:-99999px 0;background:#000;';

export default {
  _feOn(cam = this._cam) { return !!cam.fe && !cam.feRaw && !this._feBroken && !this._privBlocked(cam); },

  /* Zeigt die Einzelansicht das entzerrte Bild? */
  _feStage() { return !this._grid && this._feOn(); },

  _feSize(cam = this._cam) {
    const el = this._feSurf?.get(cam)?.canvas || this.$('stage');
    return [el.clientWidth || 16, el.clientHeight || 9];
  },

  _feView(cam = this._cam) { return clampView(cam.feView || cam.fe.home, cam.fe, ...this._feSize(cam)); },

  /* Blick ändern; ohne Angabe zurück zur Startansicht */
  _feSet(change) {
    const cam = this._cam;
    cam.feView = change && clampView({ ...this._feView(), ...change }, cam.fe, ...this._feSize());
    this._applyZoom();
    this._feKick();
  },

  /* Ziehen: der Bildinhalt folgt dem Finger. Nahe der Senkrechten gebremst, sonst dreht sich das Bild zu schnell */
  _feDrag(dx, dy) {
    const v = this._feView(), deg = DEG / focalPx(v.zoom, ...this._feSize());
    this._feSet({ pan: v.pan - dx * deg / Math.max(0.35, Math.cos(v.tilt / DEG)), tilt: v.tilt + dy * deg });
  },

  /* Doppeltipp: Stelle in die Mitte holen und vergrössern; ist schon vergrössert, zurück zur Startansicht */
  _feTap(x, y) {
    const v = this._feView();
    if (v.zoom > 1.5 * this._cam.fe.home.zoom) this._feSet();
    else this._feSet({ ...lookAt(x, y, ...this._feSize(), v, this._cam.fe), zoom: v.zoom * 2 });
  },

  _feMove(key, sec) {
    const v = this._feView(), [axis, dir] = MOVES[key];
    this._feSet({ [axis]: axis === 'zoom' ? v.zoom * 2 ** (dir * sec) : v[axis] + dir * sec * SPEED / v.zoom });
  },

  /* Steuerkreuz: gedrückt halten bewegt den Blick, die Tastatur bewegt ihn schrittweise */
  _feHold(btn, key) {
    let raf = 0, last = 0;
    const step = (now) => {
      // Die Karte kann inzwischen eine andere Kamera zeigen (Sprung bei Erkennung)
      if (!btn.isConnected || !this._feOn()) return;
      this._feMove(key, (now - last) / 1000);
      last = now;
      raf = requestAnimationFrame(step);
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      this._feMove(key, 0.1);
      last = performance.now();
      raf = requestAnimationFrame(step);
    });
    btn.addEventListener('lostpointercapture', () => cancelAnimationFrame(raf));
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('click', (e) => { if (e.detail === 0) this._feMove(key, 0.2); });
  },

  /* ---------- Zeichnen ---------- */
  /* Laufendes Video, Bildfolge oder Vorschaubild; null, solange nichts davon bereit ist */
  _feSource(cam, canvas) {
    const i = this._cams.indexOf(cam);
    const pic = this._live && this._pics[this._grid ? i : 0];
    const m = this._playing ? this._vid() : pic && this._liveMedia(pic);
    if (m && (m.naturalWidth || (m.readyState >= 2 && m.videoWidth))) return m;
    const prev = canvas.parentElement.querySelector('.prev');
    return !this._playing && prev.complete && prev.naturalWidth && prev.getAttribute('src') === this._snaps[i]?.url ? prev : null;
  },

  /* Einen Durchgang zeichnen. Solange ein Video läuft, folgt mit jedem Bild der nächste. */
  _feFrame() {
    this._feRaf = 0;
    try {
      this._feSync();
      this._feSurf.forEach((s, cam) => {
        const src = this._feSource(cam, s.canvas);
        // Bildfolgen (MJPEG) melden keine neuen Einzelbilder: 15-mal pro Sekunde übernehmen
        const key = src && (src.tagName === 'VIDEO' ? src.currentTime : src.classList.contains('prev') ? src.src : Math.floor(performance.now() / 66));
        s.render(src, key, this._feView(cam), cam.fe);
      });
    } catch (e) {
      this._feBroken = true;
      this._feFree();
      console.warn('[reolink-app-card] Fischauge lässt sich nicht entzerren', e);
      this._toast({ text: this._t('fe_failed'), color: '#636366', icon: 'mdi:panorama-fisheye', wrap: true });
      this._update();
    }
    if (this._feSurf.size && (this._live || this._playing)) this._feKick();
  },

  _feKick() {
    if (this._feRaf || this._feBroken || !this.isConnected || !this._cams.some((c) => c.fe)) return;
    this._feRaf = requestAnimationFrame(() => this._feFrame());
  },

  /* Zeichenflächen an die Ansicht anpassen: eine in der Einzelansicht, im Raster eine je entzerrter Kachel */
  _feSync() {
    const want = new Map();
    if (this._grid) this.$('grid').querySelectorAll('.cell').forEach((cell) => { const c = this._cams[+cell.dataset.i]; if (this._feOn(c)) want.set(c, cell); });
    else if (this._feOn()) want.set(this._cam, this.$('media'));
    const surf = this._feSurf = this._feSurf || new Map();
    surf.forEach((s, c) => { if (want.get(c) !== s.canvas.parentElement || s.gl.isContextLost()) { s.destroy(); surf.delete(c); } });
    want.forEach((host, c) => {
      if (surf.has(c)) return;
      const s = new Dewarper();
      s.canvas.className = 'fe';
      host.querySelector('.pic').after(s.canvas);
      surf.set(c, s);
    });
    this.$('stage').classList.toggle('dewarp', this._feStage());
    this._feBar(this._feStage() && this._playing ? this._vid() : null);
  },

  /* Video der Aufnahme auf seine Bedienleiste verkleinern; das vorherige bekommt seine Darstellung zurück */
  _feBar(video) {
    if (video === this._feVid?.el) return;
    if (this._feVid) this._feVid.el.style.cssText = this._feVid.css;
    this._feVid = video && { el: video, css: video.style.cssText };
    if (video) video.style.cssText += BAR_CSS;
  },

  _feFree() {
    cancelAnimationFrame(this._feRaf);
    this._feRaf = 0;
    this._feSurf?.forEach((s) => s.destroy());
    this._feSurf = new Map();
    this._feBar(null);
    this.$?.('stage').classList.remove('dewarp');
  },
};
