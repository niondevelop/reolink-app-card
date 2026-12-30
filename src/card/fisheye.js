/* Fischauge: entzerrte Ansicht mit virtuellem Schwenken, Neigen und Zoomen – Methoden der Klasse ReolinkAppCard.
   Die Kamera liefert weiter das runde Bild; ein Canvas darüber zeigt den entzerrten Ausschnitt. Klappt das nicht
   (kein WebGL, Bild von fremdem Server), bleibt das Originalbild sichtbar. */
import { Dewarper, clampView, fisheyeOptions, focalPx, lookAt } from '../fisheye.js';
import { deepFind, esc } from '../util.js';

const SPEED = 45; // Grad pro Sekunde bei Zoom 1 (Tasten)
const STEP = 10; // Grad pro Schritt (Tastatur)
const DEG = 180 / Math.PI;

export default {
  /* ---------- Zustand ---------- */
  _feOpt(cam = this._cam) {
    if (!cam) return null;
    if (cam._feOpt === undefined) cam._feOpt = fisheyeOptions(cam);
    return cam._feOpt;
  },

  /* Entzerrte Ansicht aktiv? (nicht im Originalbild, im Privatsphäre-Modus oder nach einem Fehler) */
  _feOn(cam = this._cam) { return !!this._feOpt(cam) && !cam._feRaw && !this._feBroken && !this._privBlocked(cam); },

  /* Zeigt die Einzelansicht gerade das entzerrte Bild? */
  _feStage() { return !this._grid && this._feOn(); },

  _feSize(cam = this._cam) {
    const s = this._feSurf && this._feSurf.get(cam);
    const el = s ? s.canvas : this.$ && this.$('stage');
    return [(el && el.clientWidth) || 16, (el && el.clientHeight) || 9];
  },

  _feView(cam = this._cam) { return clampView(cam._feView || this._feOpt(cam).home, this._feOpt(cam), ...this._feSize(cam)); },

  _feSet(change, cam = this._cam) {
    const o = this._feOpt(cam);
    if (!o) return;
    cam._feView = clampView({ ...this._feView(cam), ...change }, o, ...this._feSize(cam));
    this._applyZoom();
    this._feKick();
  },

  _feHome(cam = this._cam) { delete cam._feView; this._applyZoom(); this._feKick(); },

  _feMoved(cam = this._cam) {
    const v = this._feView(cam), h = clampView(this._feOpt(cam).home, this._feOpt(cam), ...this._feSize(cam));
    return ['pan', 'tilt', 'zoom'].some((k) => Math.abs(v[k] - h[k]) > 0.01);
  },

  _feToggle() {
    this._cam._feRaw = !this._cam._feRaw;
    this._resetZoom();
    this._update();
  },

  /* ---------- Bedienung im Bild ---------- */
  /* Ziehen: der Bildinhalt folgt dem Finger; nahe der Senkrechten dreht pan sonst zu schnell */
  _feDrag(dx, dy) {
    const v = this._feView(), f = focalPx(v.zoom, ...this._feSize());
    this._feSet({ pan: v.pan - (dx / f) * DEG / Math.max(0.35, Math.cos(v.tilt / DEG)), tilt: v.tilt + (dy / f) * DEG });
  },

  /* Doppeltipp: Stelle in die Mitte holen und vergrössern, beim zweiten Mal zurück zur Startansicht */
  _feTap(x, y) {
    if (this._feView().zoom > 1.5 * this._feOpt().home.zoom) { this._feHome(); return; }
    const v = lookAt(x, y, ...this._feSize(), this._feView(), this._feOpt());
    this._feSet({ ...v, zoom: v.zoom * 2 });
  },

  /* ---------- Steuerkreuz ---------- */
  _feMove(dir, sec) {
    const v = this._feView(), d = (SPEED / v.zoom) * sec;
    if (dir === 'in' || dir === 'out') this._feSet({ zoom: v.zoom * (dir === 'in' ? 2 : 0.5) ** sec });
    else if (dir === 'l' || dir === 'r') this._feSet({ pan: v.pan + (dir === 'r' ? d : -d) });
    else this._feSet({ tilt: v.tilt + (dir === 'u' ? d : -d) });
  },

  _fePad(box) {
    const sig = `fe|${this._idx}|${this._lang}`;
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    const btn = (k, icon, cls, title) => `<button class="${cls}" data-fe="${k}" title="${esc(title)}"><ha-icon icon="${icon}"></ha-icon></button>`;
    const dir = (k, icon) => btn(k, icon, `pd ${k}`, `${this._t('ptz')}: ${this._t(`dir_${k}`)}`);
    box.innerHTML = `<div class="pwrap">
        <div class="pad">${dir('u', 'mdi:chevron-up')}${dir('l', 'mdi:chevron-left')}<button class="pd c" id="fe-home" title="${esc(this._t('fe_home'))}"><ha-icon icon="mdi:image-filter-center-focus"></ha-icon></button>${dir('r', 'mdi:chevron-right')}${dir('d', 'mdi:chevron-down')}</div>
        <div class="pzoom">${btn('in', 'mdi:magnify-plus-outline', 'pz', this._t('zoom_in'))}${btn('out', 'mdi:magnify-minus-outline', 'pz', this._t('zoom_out'))}</div>
      </div>`;
    box.querySelector('#fe-home').onclick = () => this._feHome();
    box.querySelectorAll('[data-fe]').forEach((b) => {
      const k = b.dataset.fe;
      let raf = 0, t = 0;
      const stop = () => { cancelAnimationFrame(raf); raf = 0; };
      const step = (now) => {
        if (!b.isConnected || !this._feOn()) { stop(); return; }
        this._feMove(k, Math.min(0.1, Math.max(0, now - t) / 1000));
        t = now;
        raf = requestAnimationFrame(step);
      };
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        try { b.setPointerCapture(e.pointerId); } catch (_) { /* ignorieren */ }
        stop();
        // Auch ein kurzer Tipp bewegt sichtbar
        this._feMove(k, 0.1);
        t = performance.now();
        raf = requestAnimationFrame(step);
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((x) => b.addEventListener(x, stop));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      // Tastatur (Enter/Leertaste) löst einen Klick ohne Zeiger aus
      b.addEventListener('click', (e) => { if (e.detail === 0) this._feMove(k, STEP / SPEED); });
    });
  },

  /* ---------- Zeichnen ---------- */
  /* Aktuelle Bildquelle: laufendes Video (live oder Aufnahme), Bildfolge oder das Vorschaubild */
  _feSource(cam, s) {
    const i = this._cams.indexOf(cam), ready = (v) => v && v.isConnected && v.readyState >= 2 && v.videoWidth > 0;
    if (!this._grid && this._playing) { const v = this._vid(); return ready(v) ? v : null; }
    const el = this._live && this._pics[this._grid ? i : 0];
    if (el) {
      if (!s.src || s.el !== el || !s.src.isConnected) {
        const now = performance.now();
        // Der Player baut sein Video erst nach und nach auf: nur ab und zu suchen
        if (s.el !== el || now - (s.look || 0) > 200) {
          s.look = now; s.el = el;
          const find = (sel) => (el.matches(sel) ? el : (el.shadowRoot && deepFind(el.shadowRoot, sel)) || deepFind(el, sel));
          const p = find('ha-camera-stream');
          s.src = (p && 'videoElement' in p && p.videoElement) || find('video') || find('img');
        }
      }
      const x = s.src;
      if (x && (x.tagName === 'IMG' ? x.naturalWidth > 0 : ready(x))) return x;
    }
    // Vorschaubild nur, wenn es zu dieser Kamera gehört
    const pv = this._grid ? s.canvas.parentElement && s.canvas.parentElement.querySelector('.prev') : this.$('prev');
    return pv && this._snaps[i] && pv.getAttribute('src') === this._snaps[i].url && pv.complete && pv.naturalWidth ? pv : null;
  },

  /* Zeichenflächen an die Ansicht anpassen: eine in der Einzelansicht, im Raster eine je Fischaugen-Kachel */
  _feSync() {
    if (!this._built || !this._cams.some((c) => this._feOpt(c))) { this._feFree(); return; }
    const want = new Map();
    if (this._grid) {
      this.$('grid').querySelectorAll('.cell').forEach((cell) => { const c = this._cams[+cell.dataset.i]; if (this._feOn(c)) want.set(c, cell); });
    } else if (this._feOn()) want.set(this._cam, this.$('media'));
    this._feSurf = this._feSurf || new Map();
    [...this._feSurf].forEach(([c, s]) => { if (want.get(c) !== s.canvas.parentElement || (s.dw && s.dw.lost)) this._feDrop(c); });
    want.forEach((host, c) => {
      if (this._feSurf.has(c)) return;
      const canvas = document.createElement('canvas');
      canvas.className = 'fe';
      const after = host.querySelector(':scope > .pic');
      if (after) after.after(canvas); else host.appendChild(canvas);
      this._feSurf.set(c, { canvas });
    });
    const stage = this.$('stage'), on = this._feStage();
    stage.classList.toggle('dewarp', on);
    // Aufnahme: vom Video bleibt nur die Bedienleiste unten sichtbar (auch im HLS-Player von Home Assistant)
    const vid = on && this._playing ? this._vid() : null;
    if (this._feVid && this._feVid !== vid) { this._feVid.style.cssText = ''; this._feVid = null; }
    if (vid && vid !== this._feVid) {
      this._feVid = vid;
      vid.style.cssText = 'position:absolute;inset:auto 0 0;width:100%;height:56px;max-height:none;object-fit:none;object-position:-99999px 0;background:#000;';
    }
    if (want.size) this._feKick();
  },

  _feDrop(cam) {
    const s = this._feSurf.get(cam);
    if (!s) return;
    if (s.dw) s.dw.destroy();
    s.canvas.remove();
    this._feSurf.delete(cam);
  },

  _feFree() {
    cancelAnimationFrame(this._feRaf);
    this._feRaf = 0;
    if (this._feSurf) [...this._feSurf.keys()].forEach((c) => this._feDrop(c));
    if (this._feVid) { this._feVid.style.cssText = ''; this._feVid = null; }
  },

  /* Zeichnen anstossen. Solange ein Video läuft, geht es mit jedem Bild weiter, sonst genügt ein Durchgang */
  _feKick() {
    if (this._feRaf || !this._feSurf || !this._feSurf.size) return;
    this._feRaf = requestAnimationFrame(() => {
      this._feRaf = 0;
      // Der HLS-Player baut sein Video erst nach dem Start auf
      if (this._feStage() && this._playing && this._vid() !== this._feVid) this._feSync();
      let lost = false;
      [...this._feSurf].forEach(([c, s]) => { this._fePaint(c, s); if (s.dw && s.dw.lost) lost = true; });
      if (this._feBroken) { this._feFree(); this._resetZoom(); this._update(); return; }
      if (lost) { this._feSync(); return; }
      if (this.isConnected && (this._live || this._playing)) this._feKick();
    });
  },

  _fePaint(cam, s) {
    const o = this._feOpt(cam), cv = s.canvas;
    const src = this._feSource(cam, s);
    try {
      let fresh = false;
      if (src) {
        // Nur neue Einzelbilder hochladen; Bildfolgen (MJPEG) melden keine, darum höchstens 15-mal pro Sekunde
        const mjpeg = src.tagName === 'IMG' && !src.classList.contains('prev');
        const key = src.tagName === 'VIDEO' ? src.currentTime : mjpeg ? Math.floor(performance.now() / 66) : src.src;
        if (s.last !== src || s.key !== key) {
          if (!s.dw) s.dw = new Dewarper(cv);
          fresh = s.dw.upload(src);
          if (fresh) { s.last = src; s.key = key; }
        }
      }
      if (!s.dw || !s.dw.sw || s.dw.lost) return;
      const k = Math.min(2, window.devicePixelRatio || 1), w = Math.round(cv.clientWidth * k), h = Math.round(cv.clientHeight * k);
      if (!w || !h) return;
      const v = this._feView(cam), sig = `${v.pan}|${v.tilt}|${v.zoom}|${w}|${h}`;
      if (!fresh && s.sig === sig) return;
      if (cv.width !== w) cv.width = w;
      if (cv.height !== h) cv.height = h;
      s.dw.draw(v, o);
      s.sig = sig;
      cv.classList.add('ok');
    } catch (e) {
      // Kontext verloren ist kein Fehler: der nächste Durchgang baut ihn neu auf
      if (s.dw && s.dw.lost) return;
      this._feBroken = true;
      console.warn('[reolink-app-card] Fischauge kann nicht entzerrt werden', e);
      this._toast({ text: this._t('fe_failed'), color: '#636366', icon: 'mdi:panorama-fisheye', wrap: true });
    }
  },
};
