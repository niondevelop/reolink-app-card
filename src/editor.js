/* Visueller Editor der Karte */
import { BTN_DEFAULT, BTN_LABEL, EVT_ORDER, ORDER_DEFAULT, Q, Q_BASE } from './constants.js';
import { detectCameras, hasSecondLens, lensOf, needsEntity, otherCameras, prefixOf } from './entities.js';
import { FE_MOUNTS, FE_ZOOM } from './fisheye.js';
import { ED_LABELS, STR, pickLang } from './i18n.js';
import { esc } from './util.js';

export class ReolinkAppCardEditor extends HTMLElement {
  /* Home Assistant ruft setConfig nach jeder eigenen Änderung erneut auf: dann nicht neu aufbauen,
     sonst klappen die Gruppen zu und offene Auswahllisten schliessen sich */
  setConfig(config) {
    const same = this._emitted && JSON.stringify(config) === this._emitted;
    this._config = { ...config, cameras: [...(config.cameras || [])] };
    if (!same) this._render();
  }
  set hass(hass) { const first = !this._hass; this._hass = hass; if (first) this._render(); else this._forms().forEach((f) => { f.hass = hass; }); }
  get _lang() { return pickLang(this._config && this._config.language, this._hass); }
  get _l() { return ED_LABELS[this._lang]; }
  _forms() { return this.shadowRoot ? [...this.shadowRoot.querySelectorAll('ha-form')] : []; }

  async connectedCallback() {
    if (!customElements.get('ha-form') && window.loadCardHelpers) {
      // Stellt sicher, dass ha-form geladen ist (Trick über den Editor einer Standardkarte)
      try { const h = await window.loadCardHelpers(); const c = await h.createCardElement({ type: 'entities', entities: [] }); if (c && c.constructor.getConfigElement) await c.constructor.getConfigElement(); } catch (_) { /* ignorieren */ }
      this._render();
    }
  }

  _changed(cfg) {
    this._config = cfg;
    this._emitted = JSON.stringify(cfg);
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: cfg }, bubbles: true, composed: true }));
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
    const L = this._l;
    // Erkennungen (Option detections): leer = alle
    const T0 = STR[this._lang] || STR.en;
    const detOpts = EVT_ORDER.filter((k) => k !== 'other').map((k) => ({ value: k, label: T0[`evt_${k}`] || k }));
    const detField = { name: 'detections', selector: { select: { multiple: true, mode: 'list', options: detOpts } } };
    // PTZ-Geschwindigkeit 1–64 (leer = Standard der Integration)
    // Abspielrichtung: als nächsten Clip den älteren (Standard) oder den neueren
    const orderField = { name: 'playback_order', selector: { select: { mode: 'dropdown', options: [{ value: 'newest_first', label: L.order_newest }, { value: 'oldest_first', label: L.order_oldest }] } } };
    // Bild beim Klingeln: ganzes Bild (Standard) oder Fläche füllen
    const fitField = { name: 'doorbell_fit', selector: { select: { mode: 'dropdown', options: [{ value: 'contain', label: L.fit_contain }, { value: 'cover', label: L.fit_cover }] } } };
    const ptzField = { name: 'ptz_speed', selector: { number: { min: 1, max: 64, step: 1, mode: 'box' } } };
    const detected = detectCameras(this._hass);
    // Nur den Namen zeigen; den technischen Teil der Entity-IDs nur, wenn zwei Kameras gleich heissen
    const camOpts = detected.map((c) => ({ value: c.prefix, label: detected.filter((d) => d.name === c.name).length > 1 ? `${c.name} (${c.prefix})` : c.name }));
    // Kameras anderer Hersteller: nur Livebild und Bedienpanel; gespeichert wird die Entität
    const others = otherCameras(this._hass);
    others.forEach((o) => camOpts.push({ value: o.entity, label: `${o.name} · ${L.other_cam}` }));
    // Allgemeine Einstellungen in aufklappbaren Unterkategorien (Werte bleiben flach in der Konfiguration)
    // Farbwähler nur bei „Eigene Farben“ (wird beim Umschalten ein- und ausgeblendet)
    const colorRow = { type: 'grid', name: '', schema: [
      { name: 'controls_color', selector: { color_rgb: {} } },
      { name: 'controls_icon_color', selector: { color_rgb: {} } },
    ] };
    const group = (key, icon, schema) => ({ type: 'expandable', name: key, flatten: true, title: L[key], icon, schema });
    const general = [
      group('grp_display', 'mdi:monitor-dashboard', [
        { type: 'grid', name: '', schema: [
          { name: 'layout', selector: { select: { mode: 'dropdown', options: ['auto', 'right', 'left', 'bottom'].map((v) => ({ value: v, label: L[`layout_${v}`] })) } } },
          { name: 'panel', selector: { select: { mode: 'dropdown', options: ['events', 'settings', 'none'].map((v) => ({ value: v, label: L[`panel_${v}`] })) } } },
        ] },
        { type: 'grid', name: '', schema: [
          { name: 'start_view', selector: { select: { mode: 'dropdown', options: [{ value: 'single', label: L.start_single }, { value: 'grid', label: L.start_grid }] } } },
          { name: 'grid_columns', selector: { select: { mode: 'dropdown', options: [{ value: 'auto', label: L.auto }, ...['1', '2', '3', '4'].map((v) => ({ value: v, label: v }))] } } },
        ] },
        // Farben des Bedienpanels: dunkel (Standard), wie das Design oder eigene Farben
        { name: 'controls_style', selector: { select: { mode: 'dropdown', options: ['dark', 'theme', 'custom'].map((v) => ({ value: v, label: L[`cs_${v}`] })) } } },
        ...(this._config.controls_style === 'custom' ? [colorRow] : []),
        { name: 'language', selector: { select: { mode: 'dropdown', options: [{ value: 'auto', label: L.auto }, { value: 'en', label: 'English' }, { value: 'de', label: 'Deutsch' }, { value: 'fr', label: 'Français' }, { value: 'hr', label: 'Hrvatski' }, { value: 'pl', label: 'Polski' }, { value: 'ru', label: 'Русский' }, { value: 'sl', label: 'Slovenščina' }] } } },
        { type: 'grid', name: '', schema: [
          { name: 'show_camera_tabs', selector: { boolean: {} } },
          { name: 'show_live_playback', selector: { boolean: {} } },
          { name: 'show_controls', selector: { boolean: {} } },
          { name: 'show_settings', selector: { boolean: {} } },
          { name: 'show_mode', selector: { boolean: {} } },
          { name: 'grid_focus', selector: { boolean: {} } },
          { name: 'thumbnails', selector: { boolean: {} } },
        ] },
        // Lage der kleinen Kameras bei grid_focus: darunter (Standard), rechts oder links daneben
        ...(this._config.grid_focus === true ? [{ name: 'grid_focus_position', selector: { select: { mode: 'dropdown', options: ['bottom', 'right', 'left'].map((v) => ({ value: v, label: L[`gfp_${v}`] })) } } }] : []),
      ]),
      group('grp_scene', 'mdi:shield-home-outline', [
        { name: 'mode_entity', selector: { entity: { domain: ['input_select', 'select'] } } },
        { type: 'grid', name: '', schema: [
          { name: 'show_scene', selector: { boolean: {} } },
          { name: 'show_sd', selector: { boolean: {} } },
        ] },
      ]),
      group('grp_stream', 'mdi:cctv', [
        { type: 'grid', name: '', schema: [
          { name: 'default_quality', selector: { select: { mode: 'dropdown', options: Q_BASE.map((q) => ({ value: q, label: STR[this._lang][Q[q].key] })) } } },
          { name: 'live_timeout', selector: { number: { min: 0, max: 3600, step: 30, mode: 'box', unit_of_measurement: 's' } } },
        ] },
        { name: 'live_timeout_mode', selector: { select: { mode: 'dropdown', options: [{ value: 'fixed', label: L.ltm_fixed }, { value: 'idle', label: L.ltm_idle }] } } },
        { name: 'talk_mode', selector: { select: { mode: 'dropdown', options: [{ value: 'ptt', label: L.talk_mode_ptt }, { value: 'open', label: L.talk_mode_open }] } } },
        { name: 'audio', selector: { select: { mode: 'dropdown', options: [{ value: 'manual', label: L.audio_manual }, { value: 'auto', label: L.audio_auto }] } } },
        { type: 'grid', name: '', schema: [
          { name: 'auto_live', selector: { boolean: {} } },
          { name: 'auto_switch', selector: { boolean: {} } },
          { name: 'detection_badge', selector: { boolean: {} } },
          { name: 'alert_other_only', selector: { boolean: {} } },
        ] },
        detField,
        ptzField,
      ]),
      group('grp_playback', 'mdi:play-box-multiple-outline', [
        { type: 'grid', name: '', schema: [
          { name: 'playback', selector: { boolean: {} } },
          { name: 'autoplay_next', selector: { boolean: {} } },
          { name: 'playback_badge', selector: { boolean: {} } },
        ] },
        orderField,
        { name: 'playback_start', selector: { select: { mode: 'dropdown', options: [{ value: 'detection', label: L.start_detection }, { value: 'beginning', label: L.start_beginning }] } } },
        { name: 'split_recordings', selector: { boolean: {} } },
        { name: 'smart_from_history', selector: { boolean: {} } },
      ]),
      group('grp_doorbell', 'mdi:doorbell-video', [
        { type: 'grid', name: '', schema: [
          { name: 'doorbell_timeout', selector: { number: { min: 10, max: 120, step: 5, mode: 'box', unit_of_measurement: 's' } } },
          { name: 'doorbell_sound', selector: { boolean: {} } },
        ] },
        fitField,
      ]),
      group('grp_warn', 'mdi:alert-outline', [
        { type: 'grid', name: '', schema: [
          { name: 'battery_warning', selector: { number: { min: 0, max: 100, step: 5, mode: 'box', unit_of_measurement: '%' } } },
          { name: 'temperature_warning', selector: { number: { min: 20, max: 80, step: 1, mode: 'box', unit_of_measurement: '°C' } } },
        ] },
      ]),
    ];
    const camSchema = [
      { name: 'prefix', required: true, selector: { select: { mode: 'dropdown', custom_value: true, options: camOpts } } },
      { type: 'grid', name: '', schema: [{ name: 'name', selector: { text: {} } }, { name: 'media_name', selector: { text: {} } }] },
      { name: 'doorbell', selector: { entity: { domain: ['binary_sensor', 'input_boolean', 'input_button', 'button', 'event', 'switch', 'sensor'] } } },
      fitField,
      { name: 'media_folder', selector: { text: {} } },
      { name: 'talk_prepare', selector: { boolean: {} } },
      { name: 'talk_app', selector: { boolean: {} } },
      { name: 'grid', selector: { boolean: {} } },
      { name: 'live_timeout', selector: { number: { min: 0, max: 3600, step: 30, mode: 'box', unit_of_measurement: 's' } } },
      // Bildformat: 16:9 (Standard), aus dem Bild der Kamera oder 4:3
      { name: 'aspect_ratio', selector: { select: { mode: 'dropdown', options: [{ value: '16:9', label: L.ar_169 }, { value: 'auto', label: L.ar_auto }, { value: '4:3', label: L.ar_43 }, { value: 'split', label: L.ar_split }] } } },
      { name: 'playback_badge', selector: { boolean: {} } },
      // Bei Erkennung: zur Kamera springen und Erkennung im Bild zeigen (sonst wie die Karte)
      { type: 'grid', name: '', schema: [
        { name: 'auto_switch', selector: { boolean: {} } },
        { name: 'detection_badge', selector: { boolean: {} } },
      ] },
      orderField,
      detField,
      // Schwenken & Neigen: über die Knöpfe der Integration (Standard) oder die Aktion onvif.ptz
      { name: 'ptz', selector: { select: { mode: 'dropdown', options: [{ value: 'auto', label: L.ptz_auto }, { value: 'onvif', label: L.ptz_onvif }] } } },
      ptzField,
      // Voreingestellter Bildausschnitt, z. B. bei Fischaugen-Objektiven
      { type: 'expandable', name: 'zoom_grp', flatten: true, title: L.zoom_grp, icon: 'mdi:magnify-plus-outline', schema: [
        { name: 'zoom', selector: { number: { min: 1, max: 4, step: 0.1, mode: 'slider' } } },
        { type: 'grid', name: '', schema: [
          { name: 'zoom_x', selector: { number: { min: 0, max: 100, step: 1, mode: 'slider', unit_of_measurement: '%' } } },
          { name: 'zoom_y', selector: { number: { min: 0, max: 100, step: 1, mode: 'slider', unit_of_measurement: '%' } } },
        ] },
      ] },
      // Fischauge: entzerrte Ansicht, in der man sich umsehen kann
      { type: 'expandable', name: 'fisheye_grp', flatten: true, title: L.fisheye_grp, icon: 'mdi:panorama-fisheye', schema: [
        { name: 'fisheye', selector: { select: { mode: 'dropdown', options: ['off', ...FE_MOUNTS].map((v) => ({ value: v, label: L[`fe_${v}`] })) } } },
        { type: 'grid', name: '', schema: [
          ...[['pan', -180, 180, 5, '°'], ['tilt', -90, 90, 5, '°'], ['zoom', ...FE_ZOOM, 0.1], ['fov', 90, 240, 1, '°'], ['x', 0, 100, 0.5, '%'], ['y', 0, 100, 0.5, '%'], ['radius', 20, 250, 1, '%']]
            .map(([k, min, max, step, unit]) => ({ name: `fisheye_${k}`, selector: { number: { min, max, step, mode: 'box', ...(unit ? { unit_of_measurement: unit } : {}) } } })),
        ] },
      ] },
    ];
    const defaults = { mode_entity: '', audio: 'manual', doorbell_timeout: 30, doorbell_sound: true, default_quality: 'fluent', live_timeout: 300, live_timeout_mode: 'fixed', auto_live: true, auto_switch: true, detection_badge: true, alert_other_only: false, autoplay_next: true, show_scene: true, show_sd: true, show_camera_tabs: true, show_live_playback: true, show_controls: true, show_settings: true, show_mode: true, start_view: 'single', talk_mode: 'ptt', grid_columns: 'auto', grid_focus: false, grid_focus_position: 'bottom', thumbnails: true, playback_badge: true, detections: [], ptz_speed: undefined, playback_order: 'newest_first', playback_start: 'detection', split_recordings: true, smart_from_history: true, doorbell_fit: 'contain', controls_style: 'dark', controls_color: undefined, controls_icon_color: undefined, layout: 'auto', panel: 'events', playback: true, battery_warning: 20, temperature_warning: 45, hub_prefix: 'reolink_hub', language: 'auto' };
    // Kameras mit zwei Objektiven: Auswahl, welches Objektiv die Kamera zeigt (lens; ergibt sich sonst aus entity)
    const lensField = { name: 'lens', selector: { select: { mode: 'dropdown', options: [{ value: '0', label: L.lens_0 }, { value: '1', label: L.lens_1 }] } } };
    const effLens = (c) => (c.lens != null && c.lens !== '' ? +c.lens || 0 : lensOf(c.entity));
    const withLens = (c) => ({ ...c, lens: String(effLens(c)) });
    if (!this._openCams) this._openCams = new Set(this._config.cameras.length === 1 ? [0] : []);
    this.shadowRoot.innerHTML = `<style>
      .cams { display: flex; flex-direction: column; gap: 10px; margin: 8px 0 12px; }
      #btnbox, #ordbox { margin-top: 12px; }
      .cam { border: 1px solid var(--divider-color); border-radius: 12px; }
      .ch { display: flex; align-items: center; gap: 8px; padding: 10px 12px; cursor: pointer; user-select: none; }
      .ch .tt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
      .ch .tt b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .ch .tt small { color: var(--secondary-text-color); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .chev { width: 20px; text-align: center; color: var(--secondary-text-color); transition: transform .15s; }
      .cam.open .chev { transform: rotate(90deg); }
      .cb { display: none; padding: 0 12px 12px; }
      .cam.open .cb { display: block; }
      h3 { margin: 18px 0 6px; font-size: 16px; font-weight: 500; }
      h4 { margin: 16px 0 4px; font-size: 14px; font-weight: 500; }
      .hint { margin: 0 0 8px; font-size: 12px; color: var(--secondary-text-color); }
      button { font: inherit; cursor: pointer; border-radius: 8px; border: 1px solid var(--divider-color); background: none; color: inherit; padding: 6px 10px; }
      button:disabled { opacity: .35; cursor: default; }
      .add { width: 100%; padding: 10px; color: var(--primary-color); border-style: dashed; }
      .own { display: flex; align-items: center; gap: 8px; margin: 12px 0 4px; font-size: 14px; }
      .btns { display: flex; flex-direction: column; gap: 6px; }
      .brow { border: 1px solid var(--divider-color); border-radius: 10px; padding: 6px 8px; }
      .bh { display: flex; align-items: center; gap: 8px; }
      .bh .bl { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .bh .bl.off { color: var(--secondary-text-color); }
      .bh button { padding: 2px 8px; }
      .bf { margin-top: 6px; }
    </style>
    <h3>${L.cameras}</h3><div class="cams" id="cams"></div><button class="add" id="add">+ ${L.add}</button>
    <h3>${L.general}</h3><div id="gen"></div>
    <div class="cam${this._openBtns ? ' open' : ''}" id="btnbox"><div class="ch" id="btnhead"><span class="chev">›</span><span class="tt"><b>${L.buttons}</b><small>${L.buttons_sub}</small></span></div>
      <div class="cb"><p class="hint">${L.buttons_hint}</p><div id="btns"></div></div></div>
    <div class="cam${this._openOrder ? ' open' : ''}" id="ordbox"><div class="ch" id="ordhead"><span class="chev">›</span><span class="tt"><b>${L.order}</b><small>${L.order_sub}</small></span></div>
      <div class="cb"><p class="hint">${L.order_hint}</p><div class="btns" id="ord"></div></div></div>`;
    const label = (s) => L[s.name] || s.name;

    const cams = this.shadowRoot.getElementById('cams');
    this._camRefresh = [];
    this._config.cameras.forEach((cam, i) => {
      const box = document.createElement('div');
      box.className = `cam${this._openCams.has(i) ? ' open' : ''}`;
      const hit0 = detected.find((d) => d.prefix === cam.prefix) || others.find((o) => o.entity === (cam.entity || cam.prefix));
      const two = hasSecondLens(this._hass, cam);
      const title = cam.name || `${(hit0 && hit0.name) || cam.prefix || '—'}${two && effLens(cam) ? ` – ${L.lens_1}` : ''}`;
      box.innerHTML = `<div class="ch" data-a="toggle"><span class="chev">›</span><span class="tt"><b>${esc(title)}</b><small>${esc(cam.entity || cam.prefix || '')}</small></span>${i ? `<button data-a="up" title="${L.up}">↑</button>` : ''}<button data-a="rm">${L.remove}</button></div><div class="cb"></div>`;
      const form = document.createElement('ha-form');
      // „Schwenken & Neigen über“ nur bei Kameras der ONVIF-Integration (oder wenn ptz schon gesetzt ist)
      const camId = cam.entity || (/^camera\./.test(String(cam.prefix || '')) ? cam.prefix : '');
      const reg = camId && this._hass.entities && this._hass.entities[camId];
      const onvif = cam.ptz === 'onvif' || !!(reg && reg.platform === 'onvif');
      const schema = onvif ? camSchema : camSchema.filter((f) => f.name !== 'ptz');
      form.hass = this._hass; form.schema = two ? [schema[0], schema[1], lensField, ...schema.slice(2)] : schema;
      // „In der Rasteransicht zeigen“ ist standardmässig an (gespeichert wird nur grid: false)
      // Uhrzeit in der Wiedergabe und Erkennungen: ohne eigene Angabe wie bei der Karte
      const cardBadge = () => this._config.playback_badge !== false;
      const cardSwitch = () => this._config.auto_switch !== false;
      const cardDet = () => this._config.detection_badge !== false;
      const cardOrder = () => this._config.playback_order || 'newest_first';
      const cardFit = () => this._config.doorbell_fit || 'contain';
      const shown = (c) => ({ ...c, fisheye: c.fisheye || 'off', ptz: c.ptz || 'auto', grid: c.grid !== false, aspect_ratio: c.aspect_ratio || this._config.aspect_ratio || '16:9',
        playback_badge: c.playback_badge !== undefined ? c.playback_badge !== false : cardBadge(), auto_switch: c.auto_switch !== undefined ? c.auto_switch !== false : cardSwitch(), detection_badge: c.detection_badge !== undefined ? c.detection_badge !== false : cardDet(), playback_order: c.playback_order || cardOrder(), doorbell_fit: c.doorbell_fit || cardFit(), detections: c.detections || this._config.detections || [] });
      form.data = shown(two ? withLens(cam) : cam); form.computeLabel = label;
      // Geänderte Karteneinstellungen (Bildformat, Uhrzeit, Erkennungen) gleich in der Anzeige der Kamera übernehmen
      this._camRefresh.push(() => { const cc = this._config.cameras[i]; if (cc) form.data = shown(two ? withLens(cc) : cc); });
      form.addEventListener('value-changed', (e) => {
        const v = { ...e.detail.value };
        const hit = detected.find((d) => d.prefix === v.prefix);
        if (hit && v.prefix !== cam.prefix) { if (!v.name) v.name = hit.name; if (!v.media_name) v.media_name = hit.name; if (needsEntity(hit.entity)) v.entity = hit.entity; else delete v.entity; }
        const other = others.find((o) => o.entity === v.prefix);
        if (other && v.prefix !== cam.prefix) { if (!v.name) v.name = other.name; delete v.media_name; delete v.entity; }
        // Andere Kamera gewählt: Objektiv der vorherigen nicht übernehmen
        if ((hit || other) && v.prefix !== cam.prefix) delete v.lens;
        // Objektiv nur speichern, wenn es nicht schon aus der Entität folgt
        if (v.lens !== undefined && v.lens !== '') { const want = +v.lens || 0; if (want === lensOf(v.entity)) delete v.lens; else v.lens = want; }
        Object.keys(v).forEach((k) => { if (v[k] === '' || v[k] === undefined) delete v[k]; });
        // Zoom 1× = ganzes Bild: Mittelpunkt nicht speichern; Mitte (50 %) ist Standard
        if (v.grid !== false) delete v.grid;
        if (v.aspect_ratio === '16:9' && !this._config.aspect_ratio) delete v.aspect_ratio;
        if (v.playback_badge === cardBadge()) delete v.playback_badge;
        if (v.auto_switch === cardSwitch()) delete v.auto_switch;
        if (v.detection_badge === cardDet()) delete v.detection_badge;
        if (v.playback_order === cardOrder()) delete v.playback_order;
        if (v.doorbell_fit === cardFit()) delete v.doorbell_fit;
        const sameDet = (a, b) => (a || []).slice().sort().join() === (b || []).slice().sort().join();
        if (!Array.isArray(v.detections) || !v.detections.length || sameDet(v.detections, this._config.detections)) delete v.detections;
        if (!(+v.zoom > 1)) { delete v.zoom; delete v.zoom_x; delete v.zoom_y; }
        if (v.fisheye === 'off') delete v.fisheye;
        if (v.ptz !== 'onvif') delete v.ptz;
        ['zoom_x', 'zoom_y'].forEach((k) => { if (+v[k] === 50) delete v[k]; });
        const list = [...this._config.cameras]; list[i] = v;
        this._changed({ ...this._config, cameras: list });
        if ((hit || other) && v.prefix !== cam.prefix) this._render();
        else form.data = shown(two ? withLens(v) : v);
      });
      const body = box.querySelector('.cb');
      body.appendChild(form);
      // Eigenes Bedienpanel nur für diese Kamera (sonst gilt die der Karte)
      const own = document.createElement('label');
      own.className = 'own';
      own.innerHTML = `<input type="checkbox" ${Array.isArray(cam.buttons) ? 'checked' : ''}><span>${L.own_buttons}</span>`;
      own.querySelector('input').onchange = (e) => {
        const list = [...this._config.cameras], v = { ...cam };
        if (e.target.checked) v.buttons = [...(Array.isArray(this._config.buttons) ? this._config.buttons : BTN_DEFAULT)];
        else delete v.buttons;
        list[i] = v;
        this._changed({ ...this._config, cameras: list });
        this._render();
      };
      body.appendChild(own);
      if (Array.isArray(cam.buttons)) {
        body.appendChild(this._btnEditor(cam.buttons, (next) => {
          const list = [...this._config.cameras]; list[i] = { ...this._config.cameras[i], buttons: next };
          this._changed({ ...this._config, cameras: list });
        }));
      }
      box.querySelector('.ch').onclick = (e) => {
        if (e.target.closest('button')) return;
        if (this._openCams.has(i)) this._openCams.delete(i); else this._openCams.add(i);
        box.classList.toggle('open', this._openCams.has(i));
      };
      box.querySelectorAll('.ch button').forEach((b) => {
        b.onclick = () => {
          const list = [...this._config.cameras];
          if (b.dataset.a === 'rm') { list.splice(i, 1); this._openCams = new Set([...this._openCams].filter((x) => x !== i).map((x) => (x > i ? x - 1 : x))); } else {
            [list[i - 1], list[i]] = [list[i], list[i - 1]];
            const a = this._openCams.has(i), z = this._openCams.has(i - 1);
            this._openCams.delete(i); this._openCams.delete(i - 1);
            if (a) this._openCams.add(i - 1);
            if (z) this._openCams.add(i);
          }
          this._changed({ ...this._config, cameras: list });
          this._render();
        };
      });
      cams.appendChild(box);
    });
    this.shadowRoot.getElementById('add').onclick = () => {
      const pre = (c) => c.prefix || (c.entity ? prefixOf(c.entity) : '');
      const used = this._config.cameras.map(pre);
      const next = detected.find((d) => !used.includes(d.prefix));
      // Alle Kameras schon eingetragen: zweites Objektiv einer Kamera anbieten, das noch fehlt
      const lens2 = !next && detected.find((d) => hasSecondLens(this._hass, d) && !this._config.cameras.some((c) => pre(c) === d.prefix && effLens(c) === 1));
      const cam = next ? { name: next.name, prefix: next.prefix, media_name: next.name, ...(needsEntity(next.entity) ? { entity: next.entity } : {}) }
        : lens2 ? { prefix: lens2.prefix, media_name: lens2.name, ...(needsEntity(lens2.entity) ? { entity: lens2.entity } : {}), ...(lensOf(lens2.entity) === 1 ? {} : { lens: 1 }) }
          : { prefix: '' };
      this._openCams.add(this._config.cameras.length);
      this._changed({ ...this._config, cameras: [...this._config.cameras, cam] });
      this._render();
    };

    const gen = document.createElement('ha-form');
    gen.hass = this._hass; gen.schema = general; gen.computeLabel = label;
    // Die ältere Option show_hub: false blendet Szenenmodus und SD-Belegung aus
    const defOf = (k) => defaults[k];
    const data = { ...defaults };
    Object.keys(defaults).forEach((k) => { if (this._config[k] !== undefined) data[k] = this._config[k]; });
    if (this._config.show_hub === false) { if (this._config.show_scene === undefined) data.show_scene = false; if (this._config.show_sd === undefined) data.show_sd = false; }
    if (data.grid_columns !== undefined) data.grid_columns = String(data.grid_columns);
    gen.data = data;
    gen.addEventListener('value-changed', (e) => {
      const v = e.detail.value, cfg = { ...this._config };
      delete cfg.show_hub;
      Object.keys(defaults).forEach((k) => { if (v[k] === undefined || v[k] === null || v[k] === '' || v[k] === defOf(k) || (Array.isArray(v[k]) && !v[k].length)) delete cfg[k]; else cfg[k] = v[k]; });
      // Spaltenzahl als Zahl speichern
      if (cfg.grid_columns !== undefined) cfg.grid_columns = +cfg.grid_columns;
      // Eigene Farben nur speichern, solange „Eigene Farben“ gewählt ist; Farbwähler ein- oder ausblenden
      if (cfg.controls_style !== 'custom') { delete cfg.controls_color; delete cfg.controls_icon_color; }
      const disp = general[0].schema, at = disp.indexOf(colorRow);
      if ((cfg.controls_style === 'custom') !== (at >= 0)) {
        if (at >= 0) disp.splice(at, 1); else disp.splice(disp.findIndex((f) => f.name === 'controls_style') + 1, 0, colorRow);
        gen.schema = [...general];
      }
      gen.data = { ...v };
      this._changed(cfg);
      this._camRefresh.forEach((f) => f());
    });
    this.shadowRoot.getElementById('gen').appendChild(gen);

    this.shadowRoot.getElementById('btnhead').onclick = () => {
      this._openBtns = !this._openBtns;
      this.shadowRoot.getElementById('btnbox').classList.toggle('open', this._openBtns);
    };
    // Reihenfolge der Bereiche (Option order); gespeichert nur, wenn sie vom Standard abweicht
    this.shadowRoot.getElementById('ordhead').onclick = () => {
      this._openOrder = !this._openOrder;
      this.shadowRoot.getElementById('ordbox').classList.toggle('open', this._openOrder);
    };
    const cur = Array.isArray(this._config.order) ? this._config.order.filter((x) => ORDER_DEFAULT.includes(x)) : [];
    const ord = [...new Set(cur), ...ORDER_DEFAULT.filter((x) => !cur.includes(x))];
    const ordBox = this.shadowRoot.getElementById('ord');
    ord.forEach((k, i) => {
      const row = document.createElement('div');
      row.className = 'brow';
      row.dataset.o = k;
      row.innerHTML = `<div class="bh"><span class="bl">${esc(L[`order_${k}`] || k)}</span>
        <button data-a="up" title="${L.up}" ${i ? '' : 'disabled'}>↑</button><button data-a="down" title="${L.down}" ${i < ord.length - 1 ? '' : 'disabled'}>↓</button></div>`;
      row.querySelectorAll('button').forEach((btn) => {
        btn.onclick = () => {
          const next = [...ord], j = btn.dataset.a === 'up' ? i - 1 : i + 1;
          [next[i], next[j]] = [next[j], next[i]];
          const cfg = { ...this._config };
          if (next.join() === ORDER_DEFAULT.join()) delete cfg.order; else cfg.order = next;
          this._changed(cfg);
          this._render();
        };
      });
      ordBox.appendChild(row);
    });
    // Bedienpanel der Karte (gilt für alle Kameras ohne eigenes Bedienpanel)
    const cardBtns = Array.isArray(this._config.buttons) ? this._config.buttons : BTN_DEFAULT;
    this.shadowRoot.getElementById('btns').appendChild(this._btnEditor(cardBtns, (next) => {
      const cfg = { ...this._config };
      if (JSON.stringify(next) === JSON.stringify(BTN_DEFAULT)) delete cfg.buttons; else cfg.buttons = next;
      this._changed(cfg);
    }));
  }

  /* Liste der Knöpfe: eingebaute ein-/ausblenden und anordnen, eigene Knöpfe (Licht, Türöffner …) hinzufügen.
     Gespeichert wird nur, was sichtbar ist, in der gewählten Reihenfolge. */
  _btnEditor(list, onChange) {
    const L = this._l, T = STR[this._lang] || STR.en;
    const wrap = document.createElement('div');
    wrap.className = 'btns';
    const vis = list.filter((b) => typeof b !== 'string' || BTN_DEFAULT.includes(b));
    const hidden = BTN_DEFAULT.filter((b) => !vis.includes(b));
    const save = (next) => { onChange(next); this._render(); };
    const name = (b) => (typeof b === 'string' ? T[BTN_LABEL[b]] || b
      : b.name || (b.entity && this._hass.states[b.entity] && this._hass.states[b.entity].attributes.friendly_name) || b.entity
        || (b.tap_action && (b.tap_action.url_path || b.tap_action.navigation_path || b.tap_action.perform_action)) || L.custom_button);
    vis.forEach((b, i) => {
      const row = document.createElement('div');
      row.className = 'brow';
      row.dataset.b = typeof b === 'string' ? b : `x${i}`;
      row.innerHTML = `<div class="bh">${typeof b === 'string' ? '<input type="checkbox" checked>' : '<span style="width:13px"></span>'}
        <span class="bl">${esc(name(b))}${typeof b === 'string' ? '' : ` <small>· ${esc(L.custom_button)}</small>`}</span>
        <button data-a="up" title="${L.up}" ${i ? '' : 'disabled'}>↑</button><button data-a="down" title="${L.down}" ${i < vis.length - 1 ? '' : 'disabled'}>↓</button>
        ${typeof b === 'string' ? '' : `<button data-a="rm" title="${L.remove}">✕</button>`}</div>`;
      const cb = row.querySelector('input');
      if (cb) cb.onchange = () => save(vis.filter((_, k) => k !== i));
      row.querySelectorAll('button').forEach((btn) => {
        btn.onclick = () => {
          const next = [...vis];
          if (btn.dataset.a === 'rm') next.splice(i, 1);
          else { const j = btn.dataset.a === 'up' ? i - 1 : i + 1; [next[i], next[j]] = [next[j], next[i]]; }
          save(next);
        };
      });
      if (typeof b !== 'string') {
        const form = document.createElement('ha-form');
        form.className = 'bf';
        form.hass = this._hass;
        form.schema = [
          { name: 'entity', selector: { entity: { domain: ['light', 'switch', 'input_boolean', 'lock', 'cover', 'fan', 'button', 'input_button', 'script', 'scene', 'automation', 'siren'] } } },
          { type: 'grid', name: '', schema: [{ name: 'name', selector: { text: {} } }, { name: 'icon', selector: { icon: {} } }] },
          { type: 'grid', name: '', schema: [{ name: 'service', selector: { text: {} } }, { name: 'confirm', selector: { boolean: {} } }] },
          // Aktion von Home Assistant (URL, Ansicht, Aktion ausführen …); mit ihr ist die Entität freiwillig
          { name: 'tap_action', selector: { ui_action: {} } },
        ];
        form.data = b;
        form.computeLabel = (sch) => L[`btn_${sch.name}`] || sch.name;
        form.addEventListener('value-changed', (e) => {
          const v = { ...e.detail.value };
          Object.keys(v).forEach((k) => { if (v[k] === '' || v[k] === undefined || v[k] === null) delete v[k]; });
          const next = [...vis]; next[i] = v;
          onChange(next);
          vis[i] = v;
          form.data = v;
          row.querySelector('.bl').firstChild.textContent = name(v);
        });
        row.appendChild(form);
      }
      wrap.appendChild(row);
    });
    hidden.forEach((b) => {
      const row = document.createElement('div');
      row.className = 'brow';
      row.dataset.b = b;
      row.innerHTML = `<div class="bh"><input type="checkbox"><span class="bl off">${esc(name(b))}</span></div>`;
      row.querySelector('input').onchange = () => save([...vis, b]);
      wrap.appendChild(row);
    });
    const add = document.createElement('button');
    add.className = 'add';
    add.dataset.a = 'add-btn';
    add.textContent = `+ ${L.add_button}`;
    add.onclick = () => save([...vis, { entity: '' }]);
    wrap.appendChild(add);
    return wrap;
  }
}
