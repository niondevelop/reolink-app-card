/* Fischauge: entzerrte Ansicht mit virtuellem Schwenken, Neigen und Zoomen – Methoden der Klasse ReolinkAppCard.
   Ein Canvas liegt über dem runden Originalbild; lässt sich das nicht entzerren, bleibt das Original sichtbar.
   Pro Kamera: fe = Optionen, feView = Blick (fehlt in der Startansicht), feRaw = Originalbild zeigen. */
import { Dewarper, clampView, focalPx, lookAt } from '../fisheye.js';
import { Splitter } from '../split.js';
import { deepFind } from '../util.js';

const SPEED = 45; // Steuerkreuz: Grad pro Sekunde bei Zoom 1
const DEG = 180 / Math.PI;
const MOVES = { ptz_left: ['pan', -1], ptz_right: ['pan', 1], ptz_up: ['tilt', 1], ptz_down: ['tilt', -1], ptz_zoom_in: ['zoom', 1], ptz_zoom_out: ['zoom', -1] };
// Vom Video einer Aufnahme bleibt nur die Bedienleiste sichtbar
const BAR_CSS = 'position:absolute;inset:auto 0 0;width:100%;height:56px;object-fit:none;object-position:-99999px 0;background:#000;';

export default {
  _feOn(cam = this._cam) { return !!cam.fe && !cam.feRaw && !this._feBroken && !this._privBlocked(cam); },

  /* Geteiltes Breitbild (aspect_ratio: split); das Fischauge hat Vorrang */
  _splitOn(cam = this._cam) {
    return !!cam && !cam.fe && String(cam.aspect_ratio || this._config.aspect_ratio || '').trim().toLowerCase() === 'split' && !this._privBlocked(cam);
  },

  /* Zeichnet die Karte das Bild dieser Kamera selbst (entzerrt oder geteilt)? */
  _feSurfOn(cam = this._cam) { return this._feOn(cam) || this._splitOn(cam); },

  /* Zeigt die Einzelansicht das entzerrte Bild? */
  _feStage() { return !this._grid && this._feOn(); },

  _feSize(cam = this._cam) {
    const s = this._feSurf.get(cam), el = s ? s.canvas : this.$('stage');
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

  /* Steuerkreuz: Blick bewegen, bis _feGo ohne Taste stoppt oder die Karte zu einer anderen Kamera wechselt */
  _feGo(key) {
    cancelAnimationFrame(this._feGoRaf);
    if (!key) return;
    const [axis, dir] = MOVES[key];
    // Ein kurzer Tipp bewegt so weit wie 100 ms Halten
    let last = performance.now() - 100;
    const step = (now) => {
      if (!this._ptzOpen || !this._feOn()) return;
      const v = this._feView(), d = dir * (now - last) / 1000;
      this._feSet({ [axis]: axis === 'zoom' ? v.zoom * 2 ** d : v[axis] + d * SPEED / v.zoom });
      last = now;
      this._feGoRaf = requestAnimationFrame(step);
    };
    step(performance.now());
  },

  /* ---------- Zeichnen ---------- */
  /* Laufendes Video, Bildfolge oder Vorschaubild; null, solange nichts davon bereit ist */
  _feSource(cam, host) {
    const pic = host.querySelector('.pic'), prev = host.querySelector('.prev'), snap = this._snaps[this._cams.indexOf(cam)];
    const single = this._playing && !this._grid;
    const v = single ? this._vid() : this._live && this._liveVideo(pic);
    if (v && v.readyState >= 2 && v.videoWidth) return v;
    if (single) return null;
    const mjpeg = this._live && deepFind(pic, 'img');
    if (mjpeg && mjpeg.naturalWidth) return mjpeg;
    // Das Vorschaubild kann noch das der vorigen Kamera sein
    return snap && prev.getAttribute('src') === snap.url && prev.complete && prev.naturalWidth ? prev : null;
  },

  /* Einen Durchgang zeichnen. Solange ein Video läuft, folgt mit jedem Bild der nächste. */
  _feFrame() {
    this._feRaf = 0;
    try {
      this._feSync();
      this._feSurf.forEach((s, cam) => {
        const src = this._feSource(cam, s.canvas.parentElement);
        // Bildfolgen (MJPEG) melden keine neuen Einzelbilder: 15-mal pro Sekunde übernehmen
        const key = src && (src.tagName === 'VIDEO' ? src.currentTime : src.classList.contains('prev') ? src.src : Math.floor(performance.now() / 66));
        s.render(src, key, cam.fe ? this._feView(cam) : null, cam.fe);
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
    if (this._feRaf || this._feBroken || !this.isConnected || !this._cams.some((c) => c.fe || this._splitOn(c))) return;
    this._feRaf = requestAnimationFrame(() => this._feFrame());
  },

  /* Zeichenflächen an die Ansicht anpassen: eine in der Einzelansicht, im Raster eine je entzerrter Kachel */
  _feSync() {
    const want = new Map(), surf = this._feSurf;
    if (this._grid) this.$('grid').querySelectorAll('.cell').forEach((cell) => { const c = this._cams[+cell.dataset.i]; if (this._feSurfOn(c)) want.set(c, cell); });
    else if (this._feSurfOn()) want.set(this._cam, this.$('media'));
    surf.forEach((s, c) => { if (want.get(c) !== s.canvas.parentElement || s.gl.isContextLost()) { s.destroy(); surf.delete(c); } });
    want.forEach((host, c) => {
      if (surf.has(c)) return;
      const s = this._feOn(c) ? new Dewarper() : new Splitter();
      s.canvas.className = 'fe';
      host.querySelector('.pic').after(s.canvas);
      surf.set(c, s);
    });
    this._feBar(!this._grid && this._feSurfOn() && this._playing ? this._vid() : null);
  },

  /* Video der Aufnahme auf seine Bedienleiste verkleinern; das vorherige bekommt seine Darstellung zurück */
  _feBar(video) {
    if (video === this._feVid) return;
    if (this._feVid) this._feVid.style.cssText = this._feVidCss;
    this._feVid = video;
    if (video) { this._feVidCss = video.style.cssText; video.style.cssText += BAR_CSS; }
  },

  _feFree() {
    this._feGo();
    cancelAnimationFrame(this._feRaf);
    this._feRaf = 0;
    if (this._feSurf) this._feSurf.forEach((s) => s.destroy());
    this._feSurf = new Map();
    this._feBar(null);
  },
};
