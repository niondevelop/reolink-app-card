/* Grundlagen: Konfiguration, Entitäten, hass, Sichtbarkeit, Kamera- und Moduswechsel, Dialoge – Methoden der Klasse ReolinkAppCard */
import { DET, EVT, PANEL_STORE, PLAY_Q_STORE, Q, Q_CAM_STORE, Q_STORE } from '../constants.js';
import { CAM_SUFFIX, DC, ENT, HUB_ENT, LEGACY, TK, baseKey, findHubPrefix, lensOf, prefixOf } from '../entities.js';
import { fisheyeOptions } from '../fisheye.js';
import { STR, fmt, pickLang } from '../i18n.js';
import { esc } from '../util.js';

/* Wartezeit nach dem Ausschalten des Privatsphäre-Modus, bis die Kamera wieder ein Bild liefert (ms) */
const PRIV_WAIT = 3000;

/* Tele-Objektiv der TrackMix an Hub/NVR als „2. Objektiv“ (interne Schlüssel bzw. Namensendungen) */
const TELE = {
  cam_sd: { tk: ['telephoto_sub', 'autotrack_sub'], ent: ['tele_standardauflosung', 'telephoto_fluent'] },
  cam_hd: { tk: ['telephoto_main', 'autotrack_main'], ent: ['tele_hochauflosung', 'telephoto_clear'] },
};

/* Streams, die es bei Kameras mit zwei Objektiven je Objektiv gibt */
const LENS_KEYS = ['cam_sd', 'cam_bal', 'cam_hd', 'snap', 'snap_hd'];
/* Interne Schlüssel bzw. Namensendungen der Sensoren für Zonen und Linien (Reolink „Smarte Erkennung“) */
const ZONE_TK = /^(crossline|intrusion|linger|loitering|forgotten|taken)_/;
const ZONE_ID = /(grenzlinie|crossline|line_crossing|eindringen|intrusion|herumlungern|linger|loitering|vergessen|forgotten|entfernt|taken)/;

/* So lange nach dem Öffnen einer Rückfrage wird Enter nicht als „Ja“ genommen (ms) */
const ASK_ENTER_DELAY = 400;

export default {
  setConfig(config) {
    this._feFree(); this._feBroken = false;
    if (!config || !Array.isArray(config.cameras) || !config.cameras.length) throw new Error(STR.de.need_cameras);
    if (config.cameras.some((c) => !c || !(c.prefix || c.entity))) throw new Error(STR[pickLang(config.language)].need_prefix);
    this._config = {
      live_timeout: 300, live_timeout_mode: 'fixed', auto_live: true, auto_switch: true, detection_badge: true, autoplay_next: true,
      default_quality: 'fluent', audio: 'manual', battery_warning: 20, temperature_warning: 45, temperature_low_warning: -10,
      hub_prefix: 'reolink_hub', show_hub: true, layout: 'auto', alert_seconds: 8, alert_other_only: false, language: 'auto', doorbell_timeout: 30, doorbell_sound: true,
      ...config,
    };
    this._cams = config.cameras.map((c) => {
      const over = { ...(c.entities || {}) };
      Object.entries(LEGACY).forEach(([k, v]) => { if (c[k]) over[v] = c[k]; });
      // Steht unter prefix versehentlich eine ganze Entity-ID (camera.…), wie entity behandeln
      const entity = c.entity || (/^camera\./.test(String(c.prefix || '')) ? c.prefix : undefined);
      // Ältere Versionen speicherten bei Kameras ohne Video-Stream „…_schnappschusse_in“ bzw. „…_snapshots“ als Präfix,
      // und bei neuen deutschen Entitäts-IDs („…_fliessend“) die ganze ID ohne „camera.“
      const prefix = ((c.prefix && !/^camera\./.test(c.prefix) ? c.prefix : null) || prefixOf(entity) || String(entity).split('.').pop()).replace(/_(schnappschusse_in|snapshots|fliessend)$/, '').replace(CAM_SUFFIX, '');
      // Kameras mit zwei Objektiven: welches diese Kachel zeigt (lens: 1 oder Entität „… objektiv 1“ / „… lens 1“)
      const lens = c.lens != null && c.lens !== '' && !Number.isNaN(+c.lens) ? Math.max(0, Math.floor(+c.lens)) : lensOf(entity);
      return { prefix, entity, lens, doorbell: c.doorbell, nameSet: !!c.name, mediaSet: !!c.media_name, name: c.name || prefix, media_name: c.media_name || c.name || prefix, talk_url: c.talk_url, talk_app: c.talk_app, grid: c.grid, media_folder: c.media_folder, talk_prepare: c.talk_prepare, live_timeout: c.live_timeout, aspect_ratio: c.aspect_ratio, detections: c.detections, playback_badge: c.playback_badge, detection_badge: c.detection_badge, auto_switch: c.auto_switch, ptz_speed: c.ptz_speed, ptz: c.ptz === 'onvif' ? 'onvif' : undefined, playback_order: c.playback_order, doorbell_fit: c.doorbell_fit, controls_style: c.controls_style, controls_color: c.controls_color, controls_icon_color: c.controls_icon_color, playback: c.playback, buttons: c.buttons, zoom: c.zoom, zoom_x: c.zoom_x, zoom_y: c.zoom_y, fe: fisheyeOptions(c), over };
    });
    this._idx = 0;
    this._mode = 'live';
    // Startansicht: einzelne Kamera oder gleich alle Kameras im Raster (start_view: grid)
    // default_view ist ein zweiter Name für start_view
    this._grid = (config.start_view || config.default_view) === 'grid' && this._cams.length > 1;
    // Zuletzt auf diesem Gerät gewählte Qualität hat Vorrang vor der Startqualität
    let saved = null;
    try { saved = localStorage.getItem(Q_STORE); } catch (_) { /* privater Modus o. ä. */ }
    this._quality = this._normQ(saved && Q[saved] ? saved : this._config.default_quality);
    // Wahl pro Kamera (überlebt den Wechsel zu einer Kamera ohne diese Stufe)
    this._qCams = {};
    try { const m = JSON.parse(localStorage.getItem(Q_CAM_STORE) || '{}'); if (m && typeof m === 'object') this._qCams = m; } catch (_) { /* privater Modus o. ä. */ }
    this._qStart = this._quality;
    this._qOpen = false; this._rOpen = false;
    // Auflösung der Wiedergabe: zuletzt gewählte, sonst niedrig (schneller, akkuschonend)
    let playQ = null;
    try { playQ = localStorage.getItem(PLAY_Q_STORE); } catch (_) { /* privater Modus o. ä. */ }
    this._playQ = ['high', 'tele'].includes(playQ) ? playQ : 'low';
    this._res = null;
    this._live = false;
    this._filter = 'all';
    this._days = null; this._dayIdx = 0; this._files = null; this._playing = null;
    this._settingsOpen = false; this._groupsOpen = null;
    // Seitenleiste bei breiter Karte: Ereignisse, Einstellungen oder zugeklappt (zuletzt auf diesem Gerät gewählt)
    let panel = null;
    try { panel = localStorage.getItem(PANEL_STORE); } catch (_) { /* privater Modus o. ä. */ }
    this._panel = ['events', 'settings', 'none'].includes(panel) ? panel : ['events', 'settings', 'none'].includes(this._config.panel) ? this._config.panel : 'events';
    this._speed = 1;
    this._zoom = { s: 1, x: 0, y: 0 };
    this._snaps = {};
    this._prevDet = null;
    this._pics = [];
    this._watch = null; this._hubAuto = undefined;
    this._twa = {}; this._sound = this._config.audio === 'auto'; this._sndCheck = this._sound; this._mic = 'off'; this._micReq = 0; this._streamType = null;
    if (this._built) { this._renderTabs(); this._rebuildCamera(); }
  },

  /* ---------- Hilfen ---------- */
  get _lang() { return pickLang(this._config && this._config.language, this._hass); },

  _t(k, v) { return fmt((STR[this._lang] || STR.en)[k] || STR.en[k] || k, v); },

  get _cam() { return this._cams[this._idx]; },

  _st(id) { return this._hass && id ? this._hass.states[id] : undefined; },

  _on(id) { const s = this._st(id); return !!s && s.state === 'on'; },

  /* Privatsphäre-Modus (switch …_privacy_mode): die Kamera liefert absichtlich kein Bild.
     _privBlocked gilt zusätzlich kurz nach dem Ausschalten, bis die Kamera wieder bereit ist. */
  _privacy(cam = this._cam) { return !!cam && this._on(this._e('privacy', cam)); },

  _privBlocked(cam = this._cam) { return !!cam && (this._privacy(cam) || Date.now() < (cam._privEnd || 0)); },

  /* Privatsphäre-Modus einer Kamera hat gewechselt: Stream beenden bzw. nach kurzer Wartezeit wieder aufnehmen */
  _checkPrivacy() {
    const now = this._cams.map((c) => this._privacy(c));
    const prev = this._privPrev;
    this._privPrev = now;
    if (!prev) return;
    now.forEach((on, i) => {
      if (on === prev[i]) return;
      const cam = this._cams[i];
      clearTimeout(cam._privTimer);
      if (on) {
        cam._privEnd = 0;
        if (!this._grid && i === this._idx && this._live) this._stopLive(true);
        else this._privCell(i);
        return;
      }
      // Ausgeschaltet: die Kamera braucht einige Sekunden, bis der Stream wieder steht
      cam._privEnd = Date.now() + PRIV_WAIT;
      cam._privTimer = setTimeout(() => {
        cam._privEnd = 0;
        if (!this._hass || this._privacy(cam)) return;
        this._loadSnap(i, true);
        const wake = this._privWake === i;
        this._privWake = null;
        if (this._grid) this._privCell(i);
        else if (i === this._idx && !this._live && this._mode === 'live' && !this._playing && (wake || this._canAutoLive)) { this._expired = false; this._startLive(); }
        this._update();
      }, PRIV_WAIT);
    });
  },

  /* Rasterkachel einer Kamera nach Wechsel des Privatsphäre-Modus: Stream entfernen bzw. neu starten */
  _privCell(i) {
    if (!this._grid || !this._live || !this._inGrid(i)) return;
    if (this._privBlocked(this._cams[i])) {
      const pic = this.$('grid').querySelector(`.cell[data-i="${i}"] .pic`);
      if (pic) pic.innerHTML = '';
      this._pics[i] = null;
    } else this._swapCell(i);
  },

  /* Bildformat der Kamera (Option aspect_ratio pro Kamera oder für die Karte): '16:9' (Standard), 'auto' (aus dem
     Bild der Kamera) oder ein festes Format wie '4:3'. Liefert Breite/Höhe oder null für das Standardformat 16:9. */
  _arOf(cam) {
    const v = String((cam && cam.aspect_ratio) || this._config.aspect_ratio || '').trim().toLowerCase();
    let r = null;
    if (v === 'auto') r = (cam && cam._arNat) || null;
    // Geteiltes Breitbild: zwei Hälften übereinander, je 16:9
    else if (v === 'split') r = 8 / 9;
    else {
      const m = v.match(/^(\d+(?:[.,]\d+)?)\s*[:/x]\s*(\d+(?:[.,]\d+)?)$/);
      if (m) r = parseFloat(m[1].replace(',', '.')) / parseFloat(m[2].replace(',', '.'));
    }
    // Unsinnige Werte (sehr schmal oder sehr breit) ignorieren
    return r && r >= 0.5 && r <= 4 && Math.abs(r - 16 / 9) > 0.01 ? r : null;
  },

  /* Grösse eines geladenen Kamerabilds merken (für aspect_ratio: auto) und die Fläche anpassen */
  _natSize(i, w, h) {
    const cam = this._cams[i];
    if (!cam || !w || !h) return;
    const r = Math.round((w / h) * 1000) / 1000;
    if (cam._arNat === r) return;
    cam._arNat = r;
    this._applyAr();
  },

  /* Bildfläche im Format der Kamera: Einzelansicht und die grosse Kachel im Raster (grid_focus) */
  _applyAr() {
    if (!this._built) return;
    const css = (r) => (r ? String(r) : '');
    const stage = this.$('stage');
    const want = this._grid ? '' : css(this._arOf(this._cam));
    if (stage.style.getPropertyValue('--ar') !== want) { if (want) stage.style.setProperty('--ar', want); else stage.style.removeProperty('--ar'); }
    this.$('grid').querySelectorAll('.cell').forEach((cell) => {
      const sel = this._config.grid_focus === true && +cell.dataset.i === this._idx;
      const v = sel ? css(this._arOf(this._cams[+cell.dataset.i])) : '';
      if (cell.style.getPropertyValue('--ar') !== v) { if (v) cell.style.setProperty('--ar', v); else cell.style.removeProperty('--ar'); }
    });
  },

  _num(id) { const s = this._st(id); return s && s.state !== '' && !isNaN(+s.state) ? +s.state : null; },

  /* Entity einer Kamera auflösen: Überschreibung > Geräteregister (interner Schlüssel) > Namensendungen deutsch/englisch */
  _e(key, cam = this._cam) {
    if (cam.over[key]) return cam.over[key];
    const [domain, ...suf] = ENT[key];
    // Kamera eines anderen Herstellers: nur das Livebild, alle Reolink-Funktionen fehlen (ausser per entities gesetzt)
    if (this._foreign(cam)) return key === 'cam_sd' ? cam.entity : `${domain}.rac_none_${key}`;
    const dev = this._devIndex(cam);
    // Kachel für ein weiteres Objektiv: dessen Streams; „2. Objektiv“ als eigene Stufe gibt es dort nicht
    // lens ist das Objektiv beim Start; der Pfeil im Bild kann zur Laufzeit wechseln (_lensNow)
    const curLens = cam._lensNow !== undefined ? cam._lensNow : cam.lens;
    const lens = domain === 'camera' && curLens && LENS_KEYS.includes(key) ? curLens : 0;
    if (key === 'cam_tele' && (cam.lens || this._lensSplit(cam))) return `${domain}.rac_none_${key}`;
    if (dev) {
      for (const tk of [].concat(TK[key] || [])) {
        const id = lens ? dev[`${domain}:${tk}_lens_${lens}`] : dev[`${domain}:${tk}`] || (domain === 'camera' && dev[`${domain}:${tk}_lens_0`]);
        if (id) return id;
      }
    }
    // Über den Namen gefunden, gehört laut Register aber zu einem anderen Gerät (z. B. Zigbee-Sensor „Garten Batterie“
    // neben der Kamera „Garten“): nicht verwenden
    const reg = (this._hass && this._hass.entities) || {};
    const otherDev = (id) => !!(dev && cam._devId && reg[id] && reg[id].device_id && reg[id].device_id !== cam._devId);
    if (lens) {
      for (const s of suf) for (const w of ['objektiv', 'lens', 'linse']) { const id = `${domain}.${cam.prefix}_${s}_${w}_${lens}`; if (this._st(id) && !otherDev(id)) return id; }
      // TrackMix an Hub/NVR: das zweite Objektiv heißt dort „Tele“ (telephoto_* bzw. autotrack_*). Nur vorhandene
      // (aktivierte) Streams verwenden – der hochauflösende Tele-Stream ist in Home Assistant meist deaktiviert.
      const tele = lens === 1 && TELE[key];
      if (tele) {
        for (const tk of tele.tk) { const id = dev && dev[`camera:${tk}`]; if (id && this._st(id)) return id; }
        for (const n of tele.ent) { const id = `camera.${cam.prefix}_${n}`; if (this._st(id) && !otherDev(id)) return id; }
      }
      const fb = `${domain}.${cam.prefix}_${suf[0]}_objektiv_${lens}`;
      return otherDev(fb) ? `${domain}.rac_none_${key}` : fb;
    }
    // Über den Namen gefunden, gehört aber laut Register zu einem anderen Zweck (z. B. Schnappschüsse statt Video-Stream): nicht verwenden
    const wrongKey = (id) => {
      const tk = reg[id] && reg[id].translation_key;
      return !!(dev && domain === 'camera' && tk && TK[key] && ![].concat(TK[key]).some((k) => baseKey(tk) === baseKey(k)));
    };
    for (const s of suf) { const id = `${domain}.${cam.prefix}_${s}`; if (this._st(id) && !wrongKey(id) && !otherDev(id)) return id; }
    // Zuletzt nach Geräteklasse (z. B. Bewegung, die bei Reolink keinen internen Schlüssel hat)
    if (dev && DC[key] && dev[`${domain}:dc:${DC[key]}`]) return dev[`${domain}:dc:${DC[key]}`];
    const fallback = `${domain}.${cam.prefix}_${suf[0]}`;
    return otherDev(fallback) ? `${domain}.rac_none_${key}` : fallback;
  },

  /* Ist das zweite Objektiv dieses Geräts schon als eigene Kamera eingetragen? Dann bietet die Kamera
     für Objektiv 0 „2. Objektiv“ weder im Livebild noch in der Wiedergabe an */
  _devKey(cam) { this._devIndex(cam); return cam._devId ? `d:${cam._devId}` : `p:${cam.prefix}`; },

  _lensSplit(cam) {
    if (!cam || cam.lens || !this._cams) return false;
    this._devIndex(cam);
    return this._cams.some((c) => c !== cam && c.lens > 0 && (this._devIndex(c), c._devId && cam._devId ? c._devId === cam._devId : c.prefix === cam.prefix));
  },

  /* Alle Entitäten des Geräts einer Kamera nach internem Schlüssel (aus hass.entities, ohne Streams oder Abfragen) */
  _devIndex(cam) {
    const reg = this._hass && this._hass.entities;
    if (!reg) return null;
    if (cam._reg === reg) return cam._dev;
    cam._reg = reg; cam._dev = null; cam._devId = null; cam._zones = null;
    // Namensendungen, bei Kameras mit zwei Objektiven auch mit Zusatz für das erste Objektiv
    const cand = [cam.entity, ...['cam_sd', 'cam_bal', 'cam_hd', 'snap'].flatMap((k) => ENT[k].slice(1).flatMap((x) => ['', '_lens_0', '_objektiv_0', '_linse_0'].map((l) => `camera.${cam.prefix}_${x}${l}`)))];
    const hit = cand.find((id) => id && reg[id] && reg[id].device_id);
    if (!hit) return null;
    cam._devId = reg[hit].device_id;
    const idx = {};
    Object.keys(reg).forEach((id) => {
      const r = reg[id];
      if (r.device_id !== cam._devId) return;
      const domain = id.split('.')[0];
      if (r.translation_key) idx[`${domain}:${r.translation_key}`] = id;
      const st = this._hass.states[id], dc = st && st.attributes.device_class;
      // Nach Geräteklasse: am besten passt eine Entität ohne eigenen internen Schlüssel (bei Reolink hat nur der eigentliche
      // Bewegungssensor keinen – Person, Fahrzeug, Tier, Paket … haben einen) und nicht die des zweiten Objektivs
      if (dc) {
        const k = `${domain}:dc:${dc}`, rank = (e) => (reg[e].translation_key ? 2 : 0) + (/_(lens|objektiv|linse)_[1-9]$/.test(e) ? 1 : 0);
        if (!idx[k] || rank(id) < rank(idx[k])) idx[k] = id;
      }
    });
    cam._dev = idx;
    // Ohne eigenen Namen: Gerätename verwenden (ist auch der Name in der Reolink-Medienquelle)
    const dev = this._hass.devices && this._hass.devices[cam._devId];
    const devName = dev && (dev.name_by_user || dev.name);
    if (devName) {
      // Kachel für das zweite Objektiv: „Gerät – Tele“ bzw. „Gerät – 2. Objektiv“, damit beide Kacheln unterscheidbar sind
      if (!cam.nameSet) cam.name = cam.lens ? `${devName} – ${this._qLabel('tele', cam)}` : devName;
      if (!cam.mediaSet) cam.media_name = devName;
    }
    return idx;
  },

  _hubE(key) {
    const over = (this._config.hub_entities || {})[key];
    if (over) return over;
    const [domain, ...suf] = HUB_ENT[key];
    for (const pre of [this._config.hub_prefix, this._hubPrefix()]) {
      if (!pre) continue;
      for (const s of suf) { const id = `${domain}.${pre}_${s}`; if (this._st(id)) return id; }
    }
    return null;
  },

  /* Kamera eines anderen Herstellers (nicht aus der Reolink-Integration): per entity angegeben */
  _foreign(cam = this._cam) {
    if (!cam || !cam.entity) return false;
    const r = this._hass && this._hass.entities && this._hass.entities[cam.entity];
    return r ? r.platform !== 'reolink' : !prefixOf(cam.entity);
  },

  /* SD-Karte der Kamera selbst (direkt eingebundene Kamera mit eigener Karte); Kameras am Hub haben keine */
  _camSdE(cam = this._cam) {
    if (cam.over.storage) return cam.over.storage;
    if (this._foreign(cam)) return null;
    this._devIndex(cam);
    const reg = this._hass && this._hass.entities;
    if (!reg || !cam._devId) return null;
    if (cam._sdReg !== reg) {
      cam._sdReg = reg;
      cam._sd = Object.keys(reg).find((id) => reg[id].device_id === cam._devId && id.startsWith('sensor.')
        && (['sd_storage', 'hdd_storage'].includes(reg[id].translation_key) || /_(sd|hdd)_\d+_(speicher|storage)$/.test(id))) || null;
    }
    return cam._sd && this._st(cam._sd) ? cam._sd : null;
  },

  /* Hub automatisch finden: Entität des Szenenmodus bzw. der SD-Karte (einmal suchen, dann merken) */
  _hubPrefix() {
    if (this._hubAuto !== undefined && (this._hubAuto || Date.now() - this._hubTry < 60000)) return this._hubAuto;
    this._hubTry = Date.now();
    this._hubAuto = findHubPrefix(this._hass);
    if (this._hubAuto) this._watch = null;
    return this._hubAuto;
  },

  /* Alle Entitäten, deren Änderung die Karte betrifft (alle Namensvarianten aller Kameras und des Hubs) */
  _watchIds() {
    if (this._watch) return this._watch;
    const ids = new Set();
    const reg = this._hass && this._hass.entities;
    this._cams.forEach((cam) => {
      Object.values(cam.over).forEach((id) => ids.add(id));
      if (this._devIndex(cam)) Object.keys(reg).forEach((id) => { if (reg[id].device_id === cam._devId) ids.add(id); });
      Object.values(ENT).forEach(([domain, ...suf]) => suf.forEach((x) => ids.add(`${domain}.${cam.prefix}_${x}`)));
      // Zonen/Linien (ohne Register nicht in der Geräteliste)
      this._zoneSensors(cam).forEach((z) => ids.add(z.id));
    });
    [this._config.hub_prefix, this._hubAuto].filter(Boolean).forEach((pre) => Object.values(HUB_ENT).forEach(([domain, ...suf]) => suf.forEach((x) => ids.add(`${domain}.${pre}_${x}`))));
    Object.values(this._config.hub_entities || {}).forEach((id) => ids.add(id));
    if (this._config.mode_entity) ids.add(this._config.mode_entity);
    this._cams.forEach((cam) => { if (typeof cam.doorbell === 'string') ids.add(cam.doorbell); });
    this._watch = [...ids];
    return this._watch;
  },

  /* Hat sich seit dem letzten Mal etwas geändert, das die Karte betrifft? */
  _relevantChange(old, hass) {
    if (!old || old.language !== hass.language || old.locale !== hass.locale || old.themes !== hass.themes) return true;
    if (old.entities !== hass.entities) { this._watch = null; return true; }
    if (old.states === hass.states) return false;
    return this._watchIds().some((id) => old.states[id] !== hass.states[id]);
  },

  /* Erkennungen, auf die die Karte reagiert (Option detections pro Kamera oder für die Karte, z. B. [person, vehicle]):
     Hinweis, Markierung, Sprung zur Kamera und Ereignisliste. Ohne Option alle. 'smart' steht für Zonen und Linien. */
  _detAllowed(cam) {
    const c = cam || this._cam;
    let v = c && c.detections !== undefined ? c.detections : this._config.detections;
    if (typeof v === 'string') v = v.split(',');
    if (!Array.isArray(v) || !v.length) return null;
    return new Set(v.map((x) => String(x).trim().toLowerCase()).filter(Boolean));
  },

  _det(cam) {
    const ok = this._detAllowed(cam);
    return DET.filter((k) => (!ok || ok.has(k)) && this._on(this._e(`det_${k}`, cam)));
  },

  /* Smarte Erkennung mit Zonen und Linien (Grenzlinie, Eindringen, Herumlungern, vergessene/entfernte Gegenstände):
     alle Sensoren des Geräts, mit Namen ohne Gerätenamen, z. B. „Person-Grenzlinie Garten“ */
  _zoneSensors(cam) {
    const dev = this._devIndex(cam);
    if (dev && cam._zones) return cam._zones;
    const states = (this._hass && this._hass.states) || {}, reg = (this._hass && this._hass.entities) || {};
    // Ohne Register: Suche über alle Zustände nur einmal je Zustandsobjekt
    if (!dev && cam._zonesFor === states && cam._zonesNoReg) return cam._zonesNoReg;
    // Längere Präfixe anderer Kameras (z. B. „hof_ost“ neben „hof“) gehören nicht zu dieser Kamera
    const longer = this._cams.map((c) => c.prefix).filter((p) => p && p !== cam.prefix && p.startsWith(`${cam.prefix}_`));
    const ids = dev
      ? Object.keys(reg).filter((id) => reg[id].device_id === cam._devId && id.startsWith('binary_sensor.') && ZONE_TK.test(reg[id].translation_key || ''))
      : Object.keys(states).filter((id) => id.startsWith(`binary_sensor.${cam.prefix}_`) && ZONE_ID.test(id.slice(`binary_sensor.${cam.prefix}_`.length))
        && !longer.some((p) => id.startsWith(`binary_sensor.${p}_`)));
    const devObj = dev && this._hass.devices && this._hass.devices[cam._devId];
    const names = [devObj && devObj.name_by_user, devObj && devObj.name, cam.name].filter(Boolean);
    const list = ids.map((id) => {
      let label = String((states[id] && states[id].attributes.friendly_name) || id.split('.')[1]);
      const pre = names.find((n) => label.toLowerCase().startsWith(`${n.toLowerCase()} `));
      if (pre) label = label.slice(pre.length).trim();
      return { id, label };
    }).sort((a, b) => a.label.localeCompare(b.label));
    if (dev) cam._zones = list;
    else { cam._zonesFor = states; cam._zonesNoReg = list; }
    return list;
  },

  /* Gerade ausgelöste Zonen bzw. Linien */
  _zones(cam) {
    const ok = this._detAllowed(cam);
    if (ok && !ok.has('smart')) return [];
    return this._zoneSensors(cam).filter((z) => this._on(z.id));
  },

  /* Irgendeine Erkennung aktiv (Person, Fahrzeug, Tier, Bewegung oder Zone/Linie) */
  _alerting(cam) { return this._det(cam).length > 0 || this._zones(cam).length > 0; },

  getCardSize() { return 10; },

  getGridOptions() { return { columns: 'full', rows: 'auto' }; },

  set hass(hass) {
    const old = this._hass, first = !old;
    this._hass = hass;
    // Home Assistant setzt hass bei jeder Zustandsänderung im ganzen System neu – nur reagieren, wenn es die Karte betrifft
    if (this._built && !this._relevantChange(old, hass)) return;
    if (!this._built) this._build();
    this._pics.forEach((p) => {
      // Kameras ohne Stream im Raster (grid: false, Privatsphäre-Modus) haben keinen Eintrag
      if (!p) return;
      p.hass = hass;
      // Direkt eingesetzter Player: aktuellen Zustand der Kamera mitgeben (Zugriffstoken)
      if (p.localName === 'ha-camera-stream' && p.dataset.entity && hass.states[p.dataset.entity]) p.stateObj = hass.states[p.dataset.entity];
    });
    if (first) { this._cams.forEach((c) => this._devIndex(c)); this._resetZoom(); this._streamReady(); this._loadMediaRoot(); setTimeout(() => this._onLink(), 0); this._renderTabs(); this._renderFilters(); if (this._grid) { if (!this._inGrid(this._idx)) this._idx = Math.max(0, this._cams.findIndex((_, i) => this._inGrid(i))); this._cams.forEach((_, i) => { if (this._inGrid(i)) this._loadSnap(i); }); } else this._loadSnap(this._idx); }
    if (this._ensureQ() && this._live) this._makePic();
    this._checkPrivacy();
    this._checkDoorbell(old, hass);
    this._checkDetections();
    this._update();
    this._autoLive();
  },

  connectedCallback() {
    if (this._built) {
      this._observe();
      this._observeThumbnails();
      this._feKick();
    }
    window.addEventListener('location-changed', this._onLink);
    window.addEventListener('popstate', this._onLink);
    this._onLink();
    window.addEventListener('webrtc-stream-stopped', this._onAppStop);
  },

  disconnectedCallback() {
    if (this._built) this._clearThumbnails();
    this._releaseThumbnailHold();
    window.removeEventListener('webrtc-stream-stopped', this._onAppStop);
    window.removeEventListener('location-changed', this._onLink);
    this._endRing(false);
    window.removeEventListener('popstate', this._onLink);
    this._sndStopWait();
    this._micReset();
    clearInterval(this._tick);
    clearTimeout(this._toastT);
    if (this._io) this._io.disconnect();
    if (this._onVis) { document.removeEventListener('visibilitychange', this._onVis); this._onVis = null; }
    this._visible = false;
    this._stopLive(true);
    this._fsCleanup();
    this._feFree();
    // Laufendes Vorladen abbrechen (der fertig geladene Clip bleibt, falls die Karte wieder eingehängt wird)
    if (this._dlAbort) { this._dlAbort.abort(); this._dlAbort = null; if (this.$) this.$('preload').hidden = true; }
  },

  /* ---------- Sichtbarkeit & Auto-Live ---------- */
  _observe() {
    if (!this._io) {
      this._io = new IntersectionObserver((entries) => {
        this._visible = entries.some((e) => e.isIntersecting);
        this._autoLive();
      }, { threshold: 0.2 });
    }
    this._io.observe(this.$('stage'));
    if (!this._onVis) {
      this._onVis = () => this._autoLive();
      document.addEventListener('visibilitychange', this._onVis);
    }
  },

  get _canAutoLive() {
    return (this._config.auto_live || this._linkLive) && this._visible && !document.hidden
      && this._mode === 'live' && !this._playing && !this._expired && (this._grid || !this._privBlocked());
  },

  _autoLive() {
    if (!this._built || !this._hass) return;
    if (this._canAutoLive) { if (!this._live) this._startLive(); }
    else if (this._live && (!this._visible || document.hidden)) this._stopLive();
  },

  /* Kamera in der Rasteransicht? (Kameraoption grid: false nimmt sie heraus, z. B. Akku-Kameras) */
  _inGrid(i) { return !!this._cams[i] && this._cams[i].grid !== false; },

  _setGrid(on) {
    if (this._cams.length < 2 || !this._cams.some((_, i) => this._inGrid(i))) on = false;
    // Die gewählte Kamera ist nicht im Raster: die erste aus dem Raster wählen
    if (on && !this._inGrid(this._idx)) this._idx = this._cams.findIndex((_, i) => this._inGrid(i));
    this._grid = on;
    this._qOpen = false; this._rOpen = false;
    this._resetZoom();
    if (on && this._mode !== 'live') this._mode = 'live';
    if (on) this._cams.forEach((_, i) => { if (this._inGrid(i)) this._loadSnap(i); });
    // Läuft das Livebild, gilt ab jetzt das Live-Limit der neuen Ansicht
    if (this._live) this._startLive(); else this._makePic();
    this._update();
    this._autoLive();
  },

  _select(i) {
    if (i === this._idx) return;
    this._idx = i;
    this._rebuildCamera();
  },

  _rebuildCamera() {
    if (this._ring && this._ring.idx !== this._idx) this._endRing(false);
    this._ptzOpen = false;
    const wasLive = this._live;
    this._stopLive(true);
    this._stopPlayback(true);
    this._expired = false;
    this._qOpen = false; this._rOpen = false;
    this._resetZoom();
    this._ensureQ();
    this._days = null; this._files = null; this._dayIdx = 0;
    this._loadSnap(this._idx);
    if (this._canAutoLive || (wasLive && this._mode === 'live')) this._startLive();
    else this._makePic();
    if (this._eventsShown()) this._loadDays();
    this._update();
  },

  _setMode(m) {
    // Mit Seitenleiste läuft das Livebild weiter, die Aufnahmen stehen im Panel
    if (m === 'play' && this._side) { this._panel = 'events'; m = 'live'; }
    this._mode = m;
    if (m === 'play' && this._grid) { this._grid = false; this._makePic(); }
    if (m === 'play' && !this._days) this._loadDays();
    if (m === 'play' && this._live) this._stopLive(true);
    this._update();
    this._autoLive();
  },

  /* ---------- Erkennung: automatisch zur Kamera springen ---------- */
  _checkDetections() {
    // Zonen/Linien als Entitäts-ID neben den Erkennungsarten; sie sind genauer und haben beim Hinweis Vorrang
    const now = this._cams.map((c) => [...this._det(c), ...this._zones(c).map((z) => z.id)]);
    const prev = this._prevDet;
    this._prevDet = now;
    if (!prev) return;
    // Mehrere Kacheln desselben Geräts (je Objektiv eine) melden dieselbe Erkennung: pro Gerät nur einmal,
    // und ist schon eine Kachel des Geräts gewählt, bleibt sie gewählt
    const seen = new Set();
    now.forEach((list, i) => {
      const fresh = list.filter((k) => !(prev[i] || []).includes(k));
      if (!fresh.length) return;
      const key = this._devKey(this._cams[i]);
      if (seen.has(key)) return;
      seen.add(key);
      const group = this._cams.map((_, j) => j).filter((j) => this._devKey(this._cams[j]) === key);
      const t = group.includes(this._idx) ? this._idx : group[0];
      // Zonen/Linien sind genauer und haben beim Hinweis Vorrang
      const zone = this._zones(this._cams[i]).find((z) => fresh.includes(z.id));
      const type = zone ? 'smart' : fresh[0];
      const what = zone ? zone.label : this._t(`evt_${type}`);
      // Kamera ist (oder wird gleich durch den Sprung) in der Einzelansicht zu sehen: die Erkennungs-Pill im Bild
      // zeigt es schon, also kein zusätzlicher Hinweis. Mit alert_other_only auch nicht im Raster.
      const visible = this._visible && !document.hidden;
      const jumps = this._autoSwitch(this._cams[t]) && this._mode === 'live' && !this._playing && !this._grid;
      const single = visible && !this._grid && this._mode === 'live' && !this._playing && (group.includes(this._idx) || jumps);
      const watching = visible && (this._grid || group.includes(this._idx));
      if (!single && !(this._config.alert_other_only && watching)) this._toast({ text: this._t('detected', { type: what, name: this._cams[t].name }), color: EVT[type].color, icon: EVT[type].icon });
      if (!this._live) group.forEach((j) => this._loadSnap(j, true));
      if (!this._autoSwitch(this._cams[t]) || this._mode !== 'live' || this._playing) return;
      // Im Raster nur die rote Markierung, die Auswahl (und damit das Ziel der Tasten) bleibt
      if (t !== this._idx && !this._grid) { this._idx = t; this._expired = false; this._rebuildCamera(); }
      else if (!this._live && this._visible && !document.hidden) { this._expired = false; this._startLive(); }
    });
  },

  /* Bei Erkennung zur Kamera springen (auto_switch) bzw. die Erkennung im Bild zeigen (detection_badge): pro Kamera, sonst wie die Karte */
  _autoSwitch(cam) { return (cam && cam.auto_switch !== undefined ? cam.auto_switch : this._config.auto_switch) !== false; },
  _detBadge(cam) { return (cam && cam.detection_badge !== undefined ? cam.detection_badge : this._config.detection_badge) !== false; },

  /* Bestätigung im Design der Karte statt Browser-Fenster; liefert true/false */
  _ask(text, okLabel, danger) {
    const $ = this.$, box = $('dlg');
    // Der Dialog liegt außerhalb der Bildfläche: Vollbild-Ersatz beenden, sonst wäre er verdeckt
    if (this._pseudoFs) this._setPseudoFs(false);
    if (this._askDone) this._askDone(false);
    $('dtext').textContent = text;
    $('dtext').classList.remove('info');
    $('dno').hidden = false;
    $('dno').textContent = this._t('cancel');
    $('dyes').textContent = okLabel;
    $('dyes').classList.toggle('danger', !!danger);
    box.classList.add('show');
    return new Promise((resolve) => {
      const done = (v) => { box.classList.remove('show'); this._askDone = null; document.removeEventListener('keydown', key, true); resolve(v); };
      // Enter zählt nur im Dialog, nicht als Tastenwiederholung und nicht gleich nach dem Öffnen:
      // sonst bestätigt ein etwas zu lang gedrücktes Enter auf dem Knopf (Sirene, Türöffner) die Frage ungesehen
      const opened = performance.now();
      const early = () => performance.now() - opened < ASK_ENTER_DELAY;
      let spaceEarly = null;
      const key = (e) => {
        if (e.key === 'Escape') { done(false); return; }
        const inside = typeof e.composedPath === 'function' && e.composedPath().includes(box);
        // Tab bleibt zwischen den beiden Knöpfen, damit die Frage nicht ohne Fokus offen bleibt
        // Nur mit Fokus in der Karte: sonst bliebe Tab auf dem Rest der Seite gesperrt
        if (e.key === 'Tab' && typeof e.composedPath === 'function' && e.composedPath().includes(this)) {
          e.preventDefault();
          spaceEarly = null;
          ($('dno') === this.shadowRoot.activeElement ? $('dyes') : $('dno')).focus();
          return;
        }
        // Leertaste klickt erst beim Loslassen: zu früh gedrückt, wird dieser Klick verworfen
        if (e.key === ' ' && inside) { spaceEarly = e.repeat || early() ? e.composedPath()[0] : null; return; }
        if (e.key !== 'Enter' || !inside) return;
        // preventDefault verhindert auch, dass der Knopf im Dialog per Enter „geklickt“ wird
        if (e.repeat || early()) { e.preventDefault(); e.stopPropagation(); return; }
        // Enter auf „Abbrechen“ heißt Abbrechen
        done(e.composedPath()[0] !== $('dno'));
        e.preventDefault();
      };
      this._askDone = done;
      $('dno').onclick = () => done(false);
      // Nur der Tastatur-Klick (detail 0) zu der früh gedrückten Leertaste wird verworfen, ein Mausklick zählt immer
      $('dyes').onclick = (ev) => { const kb = !ev || ev.detail === 0; if (spaceEarly === $('dyes') && kb) { spaceEarly = null; return; } spaceEarly = null; done(true); };
      box.onclick = (e) => { if (e.target === box) done(false); };
      document.addEventListener('keydown', key, true);
      // Der Cursor steht auf „Abbrechen“: wer mit der Tastatur bestätigen will, wechselt bewusst auf den anderen Knopf
      $('dno').focus();
    });
  },

  /* Hinweis mit nur einem Knopf (z. B. Ergebnis von „Gegensprechen prüfen“); html stammt von der Karte selbst */
  _info(html) {
    const $ = this.$, box = $('dlg');
    if (this._pseudoFs) this._setPseudoFs(false);
    if (this._askDone) this._askDone(false);
    $('dtext').innerHTML = html;
    $('dtext').classList.add('info');
    $('dno').hidden = true;
    $('dyes').textContent = this._t('close');
    $('dyes').classList.remove('danger');
    box.classList.add('show');
    const done = () => { box.classList.remove('show'); this._askDone = null; document.removeEventListener('keydown', key, true); };
    const key = (e) => { if (!e.repeat && (e.key === 'Escape' || e.key === 'Enter')) done(); };
    this._askDone = done;
    $('dyes').onclick = done;
    box.onclick = (e) => { if (e.target === box) done(); };
    document.addEventListener('keydown', key, true);
    $('dyes').focus();
  },

  _toast(t) {
    const el = this.$('toast');
    el.style.setProperty('--c', t.color);
    el.classList.toggle('wrap', !!t.wrap);
    el.innerHTML = `<ha-icon icon="${t.icon}"></ha-icon><span>${esc(t.text)}</span>`;
    el.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => el.classList.remove('show'), (+this._config.alert_seconds || 8) * 1000);
  },

  /* Detailfenster von Home Assistant (mit Verlauf) für eine Entität öffnen */
  _moreInfo(entityId) {
    if (!entityId || !this._st(entityId)) return;
    this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId }, bubbles: true, composed: true }));
  },

  /* ---------- Steuerung ---------- */
  _call(domain, service, entity_id, data = {}) {
    return this._hass.callService(domain, service, { entity_id, ...data });
  },
};
