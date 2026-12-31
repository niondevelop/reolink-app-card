/* Schwenken & Neigen (PTZ) – Methoden der Klasse ReolinkAppCard */
import { esc } from '../util.js';

// ONVIF (ptz: onvif): Tasten des Steuerkreuzes → Felder der Aktion onvif.ptz
const ONVIF = { ptz_left: { pan: 'LEFT' }, ptz_right: { pan: 'RIGHT' }, ptz_up: { tilt: 'UP' }, ptz_down: { tilt: 'DOWN' }, ptz_zoom_in: { zoom: 'ZOOM_IN' }, ptz_zoom_out: { zoom: 'ZOOM_OUT' } };

export default {
  /* ---------- Schwenken & Neigen (PTZ) ---------- */
  _hasPtz(cam = this._cam) { return this._feOn(cam) || this._onvif(cam) || ['ptz_left', 'ptz_right', 'ptz_up', 'ptz_down'].some((k) => this._st(this._e(k, cam))); },

  _press(id) { if (this._st(id)) this._call('button', 'press', id); },

  /* Geschwindigkeit (1–64) aus ptz_speed der Kamera oder der Karte; ohne Angabe die der Integration */
  _ptzSpeed(cam = this._cam) {
    const v = cam && cam.ptz_speed !== undefined && cam.ptz_speed !== '' ? cam.ptz_speed : this._config.ptz_speed;
    const n = Math.round(+v);
    return n >= 1 ? Math.min(64, n) : null;
  },

  /* Bewegen: mit Geschwindigkeit über reolink.ptz_move, sofern der Knopf es unterstützt (Merkmal 2), sonst Knopfdruck */
  _ptzMove(id) {
    const s = this._st(id);
    if (!s) return;
    const speed = this._ptzSpeed();
    if (speed && ((s.attributes || {}).supported_features & 2)) this._call('reolink', 'ptz_move', id, { speed });
    else this._press(id);
  },

  /* ---------- ONVIF: nur mit ptz: onvif; Reolink und alle anderen Kameras bleiben bei ihren Knöpfen ---------- */
  _onvif(cam = this._cam) { return !!cam && cam.ptz === 'onvif'; },
  _onvifTarget(cam = this._cam) { return cam.entity || this._e('cam_sd', cam); },

  /* Bewegen, bis _onvifStop kommt (höchstens 10 s, falls das Loslassen verloren geht). ptz_speed 1–64 → 0–1 */
  _onvifMove(key) {
    const speed = this._ptzSpeed();
    this._call('onvif', 'ptz', this._onvifTarget(), { move_mode: 'ContinuousMove', continuous_duration: 10, ...ONVIF[key], ...(speed ? { speed: Math.round(speed / 64 * 100) / 100 } : {}) });
  },

  _onvifStop() { this._call('onvif', 'ptz', this._onvifTarget(), { move_mode: 'Stop' }); },

  /* Gedrückt halten bewegt, Loslassen stoppt (mindestens min ms, damit ein kurzer Tipp sichtbar etwas bewegt) */
  _bindHold(btn, start, end, min = 250) {
    let since = 0, active = false;
    const stop = () => {
      if (!active) return;
      active = false;
      const wait = Math.max(0, min - (Date.now() - since));
      setTimeout(end, wait);
    };
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); active = true; since = Date.now(); try { btn.setPointerCapture(e.pointerId); } catch (_) { /* ignorieren */ } start(); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => btn.addEventListener(t, stop));
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  },

  _updatePtz() {
    const box = this.$('ptz');
    const show = this._ptzOpen && this._mode === 'live' && this._hasPtz();
    box.classList.toggle('open', !!show);
    if (!show) return;
    // Fischauge: das Steuerkreuz bewegt den Blick im entzerrten Bild, nicht die Kamera
    const fe = this._feOn(), ov = !fe && this._onvif();
    const preset = this._e('ptz_preset'), ps = fe ? null : this._st(preset);
    const opts = ps && Array.isArray(ps.attributes.options) ? ps.attributes.options : [];
    const has = (k) => fe || (ov && !!ONVIF[k]) || !!this._st(this._e(k));
    // Ohne Zoom-Tasten: Zoomstufe als Zahl-Entität (TrackMix) mit + und −
    const numZoom = !has('ptz_zoom_in') && !has('ptz_zoom_out') && has('zoom_num');
    const sig = `${fe}|${ov}|${this._idx}|${this._lang}|${opts.join(',')}|${['ptz_up', 'ptz_down', 'ptz_left', 'ptz_right', 'ptz_zoom_in', 'ptz_zoom_out'].map(has).join()}|${numZoom}`;
    if (box.dataset.sig !== sig) {
      box.dataset.sig = sig;
      const dir = (k, icon, cls) => (has(k) ? `<button class="pd ${cls}" data-k="${k}" title="${esc(`${this._t('ptz')}: ${this._t(`dir_${cls}`)}`)}"><ha-icon icon="${icon}"></ha-icon></button>` : '');
      box.innerHTML = `<div class="pwrap">
          <div class="pad">${dir('ptz_up', 'mdi:chevron-up', 'u')}${dir('ptz_left', 'mdi:chevron-left', 'l')}<button class="pd c" id="pstop" title="${esc(this._t(fe ? 'fe_home' : 'ptz_stop'))}"><ha-icon icon="${fe ? 'mdi:image-filter-center-focus' : 'mdi:stop'}"></ha-icon></button>${dir('ptz_right', 'mdi:chevron-right', 'r')}${dir('ptz_down', 'mdi:chevron-down', 'd')}</div>
          <div class="pzoom">${has('ptz_zoom_in') ? `<button class="pz" data-k="ptz_zoom_in" title="${esc(this._t('zoom_in'))}"><ha-icon icon="mdi:magnify-plus-outline"></ha-icon></button>` : ''}${has('ptz_zoom_out') ? `<button class="pz" data-k="ptz_zoom_out" title="${esc(this._t('zoom_out'))}"><ha-icon icon="mdi:magnify-minus-outline"></ha-icon></button>` : ''}${numZoom ? `<button class="pz" data-z="1" title="${esc(this._t('zoom_in'))}"><ha-icon icon="mdi:magnify-plus-outline"></ha-icon></button><small class="zv" id="zv"></small><button class="pz" data-z="-1" title="${esc(this._t('zoom_out'))}"><ha-icon icon="mdi:magnify-minus-outline"></ha-icon></button>` : ''}</div>
        </div>
        ${opts.length ? `<div class="pre"><small>${esc(this._t('ptz_presets'))}</small><div class="chips">${opts.map((o) => `<button class="chip" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>` : ''}`;
      box.querySelectorAll('[data-k]').forEach((b) => {
        const k = b.dataset.k;
        if (fe) this._bindHold(b, () => this._feGo(k), () => this._feGo(), 0);
        else if (ov) this._bindHold(b, () => this._onvifMove(k), () => this._onvifStop());
        else this._bindHold(b, () => this._ptzMove(this._e(k)), () => this._press(this._e('ptz_stop')));
      });
      box.querySelectorAll('[data-z]').forEach((b) => { b.onclick = () => this._stepZoom(+b.dataset.z); });
      const st = box.querySelector('#pstop');
      if (st) st.onclick = () => (fe ? this._feSet() : ov ? this._onvifStop() : this._press(this._e('ptz_stop')));
      box.querySelectorAll('.chip').forEach((b) => { b.onclick = () => this._call('select', 'select_option', preset, { option: b.dataset.o }); });
    }
    box.querySelectorAll('.chip').forEach((b) => b.classList.toggle('sel', !!ps && ps.state === b.dataset.o));
    const zv = box.querySelector('#zv'), z = this._num(this._e('zoom_num'));
    if (zv) zv.textContent = z === null ? '' : String(Math.round(z));
  },

  /* Zoomstufe um etwa ein Zehntel des Bereichs ändern (mindestens einen Schritt der Entität) */
  _stepZoom(dir) {
    const id = this._e('zoom_num'), st = this._st(id), v = this._num(id);
    if (!st || v === null) return;
    const a = st.attributes, min = +(a.min ?? 0), max = +(a.max ?? 100), step = +(a.step || 1);
    const inc = Math.max(step, Math.round((max - min) / 10 / step) * step);
    const next = Math.min(max, Math.max(min, v + dir * inc));
    if (next !== v) this._call('number', 'set_value', id, { value: next });
  },
};
