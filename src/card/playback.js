/* Wiedergabe der SD-Karten-Aufnahmen – Methoden der Klasse ReolinkAppCard */
import { DET, EVT, EVT_ORDER, PANEL_STORE, PLAY_Q_STORE, SPEEDS } from '../constants.js';

/* Zeitleiste: ganzer Tag, kleinster Ausschnitt (5 Minuten) und mögliche Abstände der Beschriftung */
const TL_DAY = 86400, TL_MIN = 300;
// Aufnahmen ab dieser Länge (Sekunden) werden anhand des Sensor-Verlaufs in Ereignisse aufgeteilt
const SPLIT_MIN = 600;
const TL_STEPS = [21600, 10800, 7200, 3600, 1800, 900, 600, 300, 120, 60];
import { LOCALES } from '../i18n.js';
import { esc } from '../util.js';
import { observeThumbnails } from './thumbnails.js';

/* Höchstgröße beim Vorladen (iPhone/iPad), der ganze Clip liegt im Speicher */
const PRELOAD_MAX = 150 * 1024 * 1024;

export default {
  /* Passende Aufnahme zum Zeitpunkt der Meldung suchen und abspielen */
  _pickEvent() {
    const t = this._pendingEvent;
    if (!t || !Array.isArray(this._files) || !Array.isArray(this._days)) return;
    const day = this._days[this._dayIdx], when = new Date(t * 1000);
    const sameDay = day && day.date && day.date.toDateString() === when.toDateString();
    const sec = when.getHours() * 3600 + when.getMinutes() * 60 + when.getSeconds();
    const all = this._files.flatMap((f) => f.segs || [f]);
    let best = sameDay ? all.find((f) => f.start <= sec + 10 && f.start + Math.max(f.dur, 30) >= sec - 10) : null;
    // Sonst: Aufnahme, die kurz vor oder bis 2 Minuten nach der Meldung beginnt
    if (!best && sameDay) best = all.filter((f) => f.start >= sec - 60 && f.start <= sec + 120).sort((x, y) => Math.abs(x.start - sec) - Math.abs(y.start - sec))[0];
    // Nach mehreren Versuchen oder bei älteren Meldungen: nächstgelegene Aufnahme innerhalb von 10 Minuten
    const recent = Date.now() / 1000 - t < 300 && (this._eventTries || 0) < 3;
    if (!best && sameDay && !recent) {
      const near = all.map((f) => ({ f, d: Math.abs(f.start - sec) })).sort((x, y) => x.d - y.d)[0];
      if (near && near.d <= 600) best = near.f;
    }
    if (best) { this._pendingEvent = null; this._filter = 'all'; this._play(best); return; }
    // Kurz nach der Meldung nimmt die Kamera oft noch auf – etwas später nochmals nachsehen
    if (recent) {
      this._eventTries = (this._eventTries || 0) + 1;
      this._toast({ text: this._t('ev_wait'), color: '#636366', icon: 'mdi:timer-sand', wrap: true });
      clearTimeout(this._eventT);
      this._eventT = setTimeout(async () => {
        if (!this._pendingEvent || !this._eventsShown()) return;
        await this._loadDays();
      }, 15000);
      return;
    }
    this._pendingEvent = null;
    this._toast({ text: this._t('ev_missing'), color: '#636366', icon: 'mdi:filmstrip-off', wrap: true });
  },

  /* Aufnahmen sichtbar: Wiedergabe-Reiter oder Ereignisse in der Seitenleiste */
  _eventsShown() { return this._mode === 'play' || (!!this._side && this._panelNow() === 'events'); },

  /* Inhalt der Seitenleiste; ohne Aufnahmen gibt es keine Ereignisse, dann bleibt sie zu */
  _panelNow() {
    const p = this._panel || 'events';
    if (p === 'events' && !this._hasPlayback()) return 'none';
    // Ohne Einstellungen (z. B. Kamera eines anderen Herstellers): Ereignisse, sonst zugeklappt
    if (p === 'settings' && !this._hasSettings()) return this._hasPlayback() ? 'events' : 'none';
    return p;
  },

  _setPanel(p) {
    this._panel = p;
    try { localStorage.setItem(PANEL_STORE, p); } catch (_) { /* privater Modus o. ä. */ }
    this._update();
  },

  /* ---------- Wiedergabe (Reolink-Medienquelle) ---------- */
  _browse(id) { return this._hass.callWS({ type: 'media_source/browse_media', media_content_id: id }); },

  /* Eintrag einer Kamera in der Reolink-Medienquelle: über das Gerät (das Vorschaubild verweist auf die Kamera-Entität),
     sonst über den Namen. Kameras mit zwei Objektiven erscheinen als „Name lens 0“ und „Name lens 1“. */
  _mediaNodeOf(kids, cam = this._cam, lens = 0) {
    const reg = (this._hass && this._hass.entities) || {};
    this._devIndex(cam);
    const lensRe = / lens (\d)$/i;
    const t = (k) => String(k.title || '').toLowerCase();
    const pickLens = (list) => list.find((k) => (t(k).match(lensRe) || [0, '0'])[1] === String(lens)) || (lens === 0 ? list[0] : null);
    const devOf = (k) => { const m = String(k.thumbnail || '').match(/camera_proxy\/(camera\.[^?/]+)/); return m && reg[m[1]] && reg[m[1]].device_id; };
    const byDev = cam._devId ? kids.filter((k) => devOf(k) === cam._devId) : [];
    if (byDev.length) return pickLens(byDev);
    const want = String(cam.media_name || '').toLowerCase();
    const named = kids.filter((k) => t(k) === want || t(k).replace(lensRe, '') === want);
    if (named.length) return pickLens(named);
    if (lens) return null;
    return kids.find((k) => t(k).includes(want) || want.includes(t(k))) || null;
  },

  async _findCameraNode(lens = 0) {
    const root = await this._browse('media-source://reolink');
    this._mediaKids = root.children || [];
    return this._mediaNodeOf(this._mediaKids, this._cam, lens);
  },

  /* Einmal nachsehen, welche Kameras Home Assistant mit Aufnahmen anbietet (weckt keine Kamera) */
  async _loadMediaRoot() {
    try {
      const root = await this._browse('media-source://reolink');
      this._mediaKids = root.children || [];
    } catch (_) {
      this._mediaKids = null; // unbekannt: Wiedergabe wie bisher anbieten
    }
    this._update();
  },

  /* Hat die Kamera Aufnahmen in Home Assistant? Direkt eingebundene Klingeln z. B. erscheinen nicht in der Reolink-Medienquelle */
  _hasPlayback(cam = this._cam) {
    if (this._config.playback === false || cam.playback === false) return false;
    // Eigener Ordner mit Aufnahmen: auch bei Kameras anderer Hersteller
    if (cam.media_folder) return true;
    if (this._foreign(cam)) return false;
    if (!Array.isArray(this._mediaKids)) return true;
    return !!this._mediaNodeOf(this._mediaKids, cam);
  },

  /* Auflösungsebene der Reolink-Medienquelle: „Low resolution“ (…|sub) und „High resolution“ (…|main) */
  _resNodes(kids) {
    const txt = (k) => `${k.media_content_id} ${k.title}`;
    const plain = kids.filter((k) => !/autotrack|telephoto/i.test(txt(k)));
    return {
      low: plain.find((k) => /\|sub(\||$)|low|niedrig|basse|fluent/i.test(txt(k))) || null,
      high: plain.find((k) => /\|main(\||$)|high|hoch|haute|clear/i.test(txt(k))) || null,
      // Tele der TrackMix an Hub/NVR: eigener Ordner „Telephoto low resolution“ (…|autotrack_sub)
      tele: kids.find((k) => /\|autotrack_sub(\||$)|telephoto low/i.test(txt(k))) || null,
      teleHigh: kids.find((k) => /\|autotrack_main(\||$)|telephoto high/i.test(txt(k))) || null,
    };
  },

  /* Niedrige oder hohe Auflösung wählen, dauerhaft auf diesem Gerät merken.
     Tag und laufender Clip (samt Stelle) bleiben erhalten. */
  async _setPlayQ(q, keep = true) {
    if (!['low', 'high', 'tele'].includes(q)) return;
    if (keep) try { localStorage.setItem(PLAY_Q_STORE, q); } catch (_) { /* privater Modus o. ä. */ }
    if (q === this._playQ) return;
    this._playQ = q;
    const day = Array.isArray(this._days) && this._days[this._dayIdx] ? this._days[this._dayIdx].date : null;
    const v = this._vid();
    const resume = this._playing ? { start: (this._playing.file || this._playing).start, at: v.currentTime || 0 } : null;
    if (!this._eventsShown()) { this._days = null; this._update(); return; }
    await this._loadDays({ day, resume });
  },

  async _loadDays(opts = {}) {
    const camIdx = this._idx;
    this._days = 'loading'; this._files = null; this._update();
    try {
      // Aufnahmen aus einem eigenen Ordner (media_folder), z. B. heruntergeladene Clips einer anderen Kamera
      if (this._cam.media_folder) {
        const days = await this._folderDays();
        if (camIdx !== this._idx) return;
        this._res = null;
        await this._setDays(days, opts, camIdx);
        return;
      }
      const camNode = await this._findCameraNode();
      if (!camNode) throw new Error(this._t('cam_not_found'));
      // Direkt eingebundene TrackMix/Duo: zweites Objektiv als eigener Eintrag „Name lens 1“
      const lens1 = this._mediaNodeOf(this._mediaKids || [], this._cam, 1);
      // Kachel für ein weiteres Objektiv (lens: 1): immer dessen Aufnahmen, ohne Umschalter zum anderen Objektiv
      // Aufnahmen des gerade gezeigten Objektivs (Startobjektiv lens, ggf. mit dem Pfeil gewechselt)
      const curLens = this._cam._lensNow !== undefined ? this._cam._lensNow : this._cam.lens;
      const own = curLens ? this._mediaNodeOf(this._mediaKids || [], this._cam, curLens) : null;
      // TrackMix an Hub/NVR: kein eigener Eintrag fürs 2. Objektiv, sondern ein Tele-Ordner unter der Kamera
      const teleOwn = !own && curLens === 1;
      const useLens1 = !own && !teleOwn && !this._lensSplit(this._cam) && this._playQ === 'tele' && lens1;
      let node = await this._browse((own || (useLens1 ? lens1 : camNode)).media_content_id);
      let kids = node.children || [];
      // Auflösungsebene (falls vorhanden): gewählte Auflösung, sonst die andere
      let res = null;
      if (kids.length && kids.every((k) => k.can_expand) && !kids.some((k) => this._dayOf(k))) {
        res = this._resNodes(kids);
        if (teleOwn) {
          // Nur die Tele-Ordner zur Wahl; ohne Tele-Ordner keine (falschen) Aufnahmen des anderen Objektivs
          if (!res.tele) throw new Error(this._t('cam_not_found'));
          res = { low: res.tele, high: res.teleHigh || null, tele: null };
        } else if (own || this._lensSplit(this._cam)) { res.tele = null; res.teleFolder = false; } else if (lens1) res.tele = lens1; else if (res.tele) res.teleFolder = true;
        const pick = useLens1 ? (res.low || res.high || kids[0]) : (this._playQ !== 'tele' && res[this._playQ]) || (this._playQ === 'tele' && res.tele) || res.low || res.high || kids[0];
        res.used = useLens1 || pick === res.tele ? 'tele' : pick === res.high ? 'high' : 'low';
        node = await this._browse(pick.media_content_id);
        kids = node.children || [];
      }
      if (camIdx !== this._idx) return;
      this._res = res;
      const days = kids.filter((k) => k.can_expand).map((k) => ({ node: k, date: this._dayOf(k) }))
        .sort((a, b) => (b.date ? b.date.getTime() : 0) - (a.date ? a.date.getTime() : 0));
      await this._setDays(days, opts, camIdx);
    } catch (e) {
      if (camIdx !== this._idx) return;
      this._days = { error: e.message || String(e) };
      this._update();
    }
  },

  /* ---------- Aufnahmen aus einem lokalen Ordner (Kameraoption media_folder) ----------
     Home Assistant stellt Ordner unter /media als Medienquelle bereit („Meine Medien“). Datum und Uhrzeit eines Clips
     kommen aus dem Dateinamen (z. B. 2026-12-01_14-30-05.mp4, 20261201_143005.mp4 oder Unix-Zeit), sonst aus dem
     Ordnernamen (Tagesordner 2026-12-01). Clips ohne erkennbares Datum stehen unter „Ohne Datum“. */
  _folderId(f) {
    const s = String(f || '').trim();
    if (/^media-source:\/\//.test(s)) return s;
    return `media-source://media_source/local/${s.replace(/^\/?media\//, '').replace(/^\/+|\/+$/g, '')}`;
  },

  _stampOf(name) {
    const s = String(name || '');
    let m = s.match(/(20\d{2})[-_.]?([01]\d)[-_.]?([0-3]\d)[T _-]?([0-2]\d)[-_.:h]?([0-5]\d)[-_.:m]?([0-5]\d)/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
    m = s.match(/(?:^|\D)(1[5-9]\d{8})(\d{3})?(?:\D|$)/);
    return m ? new Date(+m[1] * 1000) : null;
  },

  /* Tag aus verschachtelten Ordnern im Pfad, z. B. …/2026/12/01 */
  _pathDay(id) {
    const m = String(id || '').match(/(20\d{2})\/(\d{1,2})\/(\d{1,2})(?:\/|$)/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  },

  async _folderDays() {
    const found = [];
    const walk = async (id, depth, folderDay) => {
      const node = await this._browse(id);
      for (const k of node.children || []) {
        if (k.can_expand) { if (depth < 4) await walk(k.media_content_id, depth + 1, this._dayOf(k) || this._pathDay(k.media_content_id) || folderDay); continue; }
        if (!k.can_play) continue;
        let d = this._stampOf(k.title);
        if (!d && folderDay) {
          // Uhrzeit im Dateinamen: 14-30-05, 14_30_05, 14.30.05, 14:30:05, 14h30m05 oder 143005
          const tm = String(k.title).match(/([0-2]\d)[-_.:h]([0-5]\d)[-_.:m]([0-5]\d)/) || String(k.title).match(/(?:^|\D)([0-2]\d)([0-5]\d)([0-5]\d)(?:\D|$)/);
          d = new Date(folderDay.getFullYear(), folderDay.getMonth(), folderDay.getDate(), tm ? +tm[1] : 0, tm ? +tm[2] : 0, tm ? +tm[3] : 0);
        }
        found.push({ k, d });
      }
    };
    await walk(this._folderId(this._cam.media_folder), 0, null);
    const byDay = new Map();
    found.forEach((x) => { const key = x.d ? x.d.toDateString() : ''; if (!byDay.has(key)) byDay.set(key, []); byDay.get(key).push(x); });
    const pad = (n) => String(n).padStart(2, '0');
    return [...byDay.entries()].map(([key, list]) => ({
      node: { title: key ? '' : this._t('no_date') },
      date: key ? new Date(key) : null,
      local: list.map(({ k, d }) => {
        const types = EVT_ORDER.filter((t) => t !== 'other' && EVT[t].re.test(k.title));
        return { node: k, start: d ? d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() : 0, dur: 0,
          type: types[0] || 'other', types: types.length ? types : ['other'],
          time: d ? `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` : String(k.title) };
      }),
    })).sort((a, b) => (b.date ? b.date.getTime() : -1) - (a.date ? a.date.getTime() : -1));
  },

  /* Tage übernehmen, den gewünschten Tag wählen und dessen Clips laden */
  async _setDays(days, opts, camIdx) {
    if (camIdx !== this._idx) return;
    this._days = days;
    this._dayIdx = 0;
    if (opts.day) {
      const k = days.findIndex((d) => d.date && d.date.toDateString() === opts.day.toDateString());
      if (k >= 0) this._dayIdx = k;
    }
    if (this._pendingEvent) {
      const want = new Date(this._pendingEvent * 1000).toDateString();
      const k = days.findIndex((d) => d.date && d.date.toDateString() === want);
      if (k >= 0) this._dayIdx = k;
    }
    this._renderDays();
    if (days.length) await this._loadFiles();
    else this._update();
    if (opts.resume && camIdx === this._idx) this._resumeClip(opts.resume);
    if (this._pendingEvent && camIdx === this._idx) this._pickEvent();
  },

  /* Hohe Auflösung ohne Bild (z. B. H.265 in Chrome unter Linux: nur der Ton läuft):
     auf die niedrige Auflösung ausweichen, an derselben Stelle weiter. Die gespeicherte Wahl bleibt. */
  _checkVideo(err) {
    const v = this.$ && this.$('video');
    // Ladefehler der Reolink-Integration (z. B. „Server disconnected“: die Kamera hat die Verbindung beim Herunterladen
    // beendet). Home Assistant antwortet dann mit einem Fehler und dem Text „Reolink playback error …“.
    if (err && v && this._playing && !this._hls && v.error && v.error.code !== 3
      && !/NO_SUPPORTED_STREAMS|DECODE|codec/i.test(v.error.message || '')) { this._checkPlayError(v.getAttribute('src')); return; }
    if (!v || !this._playing || this._hls || !this._res || this._res.used !== 'high' || !this._res.low) return;
    if (err) {
      // Nur Codec-Fehler (Clip ohne Tonspur, Video nicht dekodierbar), keine Netzwerk- oder Ladefehler
      const e = v.error;
      if (!e || !(e.code === 3 || /NO_SUPPORTED_STREAMS|DECODE|codec/i.test(e.message || ''))) return;
    } else if (v.videoWidth > 0) return;
    this._toast({ text: this._t('hq_unsupported'), color: '#636366', icon: 'mdi:video-off-outline', wrap: true });
    this._setPlayQ('low', false);
  },

  /* Antwort von Home Assistant ansehen: bei „Reolink playback error“ in hoher Auflösung auf die niedrige ausweichen,
     sonst verständlich melden. Andere Fehler bleiben wie bisher still (der Player zeigt sie selbst). */
  async _checkPlayError(url) {
    if (!url || /^blob:/.test(url)) return;
    const playing = this._playing;
    let text = '';
    try {
      const r = await fetch(url, { headers: { Range: 'bytes=0-0' }, credentials: 'same-origin' });
      if (r.ok) return;
      text = await r.text();
    } catch (_) { return; }
    if (playing !== this._playing || !/reolink playback/i.test(text)) return;
    if (this._res && this._res.used === 'high' && this._res.low) {
      this._toast({ text: this._t('play_fallback_low'), color: '#636366', icon: 'mdi:video-off-outline', wrap: true });
      this._setPlayQ('low', false);
    } else this._toast({ text: this._t('play_failed_hint'), color: '#636366', icon: 'mdi:alert-circle-outline', wrap: true });
  },

  /* Nach dem Wechsel der Auflösung denselben Clip an derselben Stelle weiterspielen */
  _resumeClip({ start, at }) {
    const f = Array.isArray(this._files) && this._files.find((x) => x.start === start);
    if (!f) { this._stopPlayback(); return; }
    this._play(f, { noSeek: true }).then(() => {
      const v = this._vid();
      if (!v || !(at > 0)) return;
      const seek = () => { v.removeEventListener('loadedmetadata', seek); try { v.currentTime = at; } catch (_) { /* ignorieren */ } };
      if (v.readyState >= 1) seek(); else v.addEventListener('loadedmetadata', seek);
    });
  },

  _dayOf(k) {
    const m = String(k.media_content_id).match(/(\d{4})\|(\d{1,2})\|(\d{1,2})(?:\||$)/)
      || String(k.title).match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    const d = String(k.title).match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    return d ? new Date(+d[3], +d[2] - 1, +d[1]) : null;
  },

  async _loadFiles() {
    const day = this._days[this._dayIdx];
    const token = (this._filesToken = Symbol());
    // Ordner (media_folder): die Clips des Tages sind schon gelesen
    if (day.local) {
      this._files = day.local.map((f) => ({ ...f, segs: null })).sort((a, b) => b.start - a.start);
      this._renderDays(); this._update(); this._splitFiles(token).then(() => this._smartFiles(token)).catch(() => { /* Ohne Verlauf bleiben die Clips, wie sie sind */ }); return;
    }
    this._files = 'loading'; this._renderDays(); this._update();
    try {
      const node = await this._browse(day.node.media_content_id);
      if (token !== this._filesToken) return;
      this._files = (node.children || []).filter((k) => k.can_play).map((k) => this._parseFile(k))
        .sort((a, b) => b.start - a.start);
    } catch (e) {
      if (token !== this._filesToken) return;
      this._files = { error: e.message || String(e) };
    }
    this._update();
    this._splitFiles(token).then(() => this._smartFiles(token)).catch(() => { /* Ohne Verlauf bleiben die Clips, wie sie sind */ });
  },

  /* Kennung eines Eintrags: Clip oder ein Ereignis darin (aufgeteilte Daueraufnahme) */
  _fkey(f) { return f ? f.key || f.node.media_content_id : null; },

  /* ---------- Lange Aufnahmen in Ereignisse aufteilen (Option split_recordings, Standard an) ----------
     Bei Daueraufnahme speichert z. B. der Home Hub Pro Dateien von etwa 60 Minuten; die Integration nennt nur die
     Erkennungsarten, die irgendwo in der Datei vorkommen. Der Verlauf der Erkennungssensoren in Home Assistant sagt,
     wann genau: daraus werden einzelne Ereignisse mit Uhrzeit, Art und Länge, die direkt an ihre Stelle springen.
     Gilt für jede Kamera mit Aufnahmen (Reolink oder media_folder) und Erkennungssensoren (bei anderen über entities:).
     Ohne Sensoren oder ohne Verlauf (älter als die Aufbewahrung des Recorders) bleibt die Datei ein Eintrag. */
  async _splitFiles(token) {
    if (this._config.split_recordings === false || !Array.isArray(this._files) || !this._hass || !this._hass.callWS) return;
    const day = this._days && this._days[this._dayIdx];
    if (!day || !day.date) return;
    const files = this._files;
    // Länge der Clips aus einem Ordner: unbekannt; bei lückenlos aufeinanderfolgenden Dateien der Abstand zum nächsten
    if (day.local) {
      const asc = [...files].sort((a, b) => a.start - b.start);
      const gaps = asc.slice(1).map((f, i) => f.start - asc[i].start).filter((g) => g > 0);
      const med = gaps.length >= 2 ? [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)] : 0;
      const regular = med >= 300 && med <= 3900 && gaps.every((g) => g <= med * 1.5);
      asc.forEach((f, i) => { f.span = f.dur || (regular ? (asc[i + 1] ? asc[i + 1].start - f.start : med) : 0); });
    } else files.forEach((f) => { f.span = f.dur; });
    const long = files.filter((f) => f.span >= SPLIT_MIN);
    if (!long.length) return;
    const SENSOR = { visitor: 'doorbell', det_person: 'person', det_vehicle: 'vehicle', det_animal: 'animal', det_motion: 'motion' };
    const ids = {};
    Object.entries(SENSOR).forEach(([k, type]) => { const id = this._e(k); if (this._st(id)) ids[id] = type; });
    if (!Object.keys(ids).length) return;
    const d = day.date, t0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const tEnd = Math.min(Date.now(), t0 + TL_DAY * 1000 + 3600000);
    let r;
    try {
      r = await this._hass.callWS({ type: 'history/history_during_period', start_time: new Date(t0).toISOString(), end_time: new Date(tEnd).toISOString(),
        entity_ids: Object.keys(ids), include_start_time_state: true, significant_changes_only: false, minimal_response: true, no_attributes: true });
    } catch (_) { return; }
    if (token !== this._filesToken || this._files !== files) return;
    // Zeiten „an“ je Sensor, in Sekunden ab Mitternacht
    const on = [];
    Object.entries(ids).forEach(([id, type]) => {
      let from = null;
      ((r && r[id]) || []).forEach((h) => {
        const ts = (Math.max(t0, (h.lu ?? h.lc ?? 0) * 1000) - t0) / 1000;
        if (h.s === 'on') { if (from === null) from = ts; } else if (from !== null) { on.push({ type, s: from, e: ts }); from = null; }
      });
      if (from !== null) on.push({ type, s: from, e: (tEnd - t0) / 1000 });
    });
    if (!on.length) return;
    const pad = (n) => String(n).padStart(2, '0');
    const hms = (t) => `${pad(Math.floor(t / 3600))}:${pad(Math.floor((t % 3600) / 60))}:${pad(Math.floor(t % 60))}`;
    long.forEach((f) => {
      const fe = f.start + f.span;
      const parts = on.filter((p) => p.e > f.start && p.s < fe).map((p) => ({ type: p.type, s: Math.max(f.start, p.s), e: Math.min(fe, Math.max(p.e, p.s + 1)) }))
        .sort((a, b) => a.s - b.s);
      // Überlappende oder dicht folgende Erkennungen (bis 5 s Abstand) sind ein Ereignis
      const groups = [];
      parts.forEach((p) => {
        const g = groups[groups.length - 1];
        if (g && p.s <= g.e + 5) { g.e = Math.max(g.e, p.e); g.types.add(p.type); } else groups.push({ s: p.s, e: p.e, types: new Set([p.type]) });
      });
      if (!groups.length) return;
      f.segs = groups.map((g) => {
        // Bewegung nur nennen, wenn sonst nichts erkannt wurde
        let types = EVT_ORDER.filter((t) => g.types.has(t));
        if (types.length > 1) types = types.filter((t) => t !== 'motion');
        const s = Math.floor(g.s);
        return { node: f.node, file: f, key: `${f.node.media_content_id}#${s}`, at: s - f.start, start: s, dur: Math.max(1, Math.round(g.e - g.s)),
          type: types[0], types, time: hms(s) };
      }).reverse();
    });
    this._splitV = (this._splitV || 0) + 1;
    this._update();
  },

  /* ---------- Zonen und Linien aus dem Sensor-Verlauf ergänzen (Option smart_from_history, Standard an) ----------
     Im Titel eines Clips nennt die Integration nur, was die Kamera an genau dieser Aufnahme vermerkt hat. Bei Kameras mit
     zwei Objektiven (z. B. OMVI, TrackMix, Duo) liegen Linien und Zonen im Bild des ersten (weiten) Objektivs, und die
     Integration legt ihre Sensoren nur dafür an; die Aufnahmen des zweiten Objektivs tragen dann kein Smart-Ereignis,
     obwohl die Sensoren des Geräts zur selben Zeit angeschlagen haben. Gilt deshalb nur, wenn die Wiedergabe das zweite
     (bzw. ein weiteres) Objektiv zeigt. Der Verlauf dieser Sensoren ergänzt „smart“ bei jedem Clip (bzw. Ereignis einer
     aufgeteilten Daueraufnahme) mit einer Erkennung, in dessen Zeitraum eine Zone oder Linie aktiv war. Schon vermerkte
     Arten bleiben alle erhalten, es kommt nur „smart“ dazu; Clips ganz ohne Erkennung (z. B. Daueraufnahme) bleiben,
     wie sie sind. */
  async _smartFiles(token) {
    if (this._config.smart_from_history === false || !Array.isArray(this._files) || !this._hass || !this._hass.callWS) return;
    const cam = this._cam;
    const lens = cam && cam._lensNow !== undefined ? cam._lensNow : cam && cam.lens;
    if (!(lens >= 1)) return;
    const day = this._days && this._days[this._dayIdx];
    if (!day || !day.date) return;
    const files = this._files;
    const want = (x) => !x.types.includes('smart') && !x.types.includes('other');
    const entries = files.flatMap((f) => f.segs || [f]).filter(want);
    if (!entries.length) return;
    const ids = this._zoneSensors(cam).map((z) => z.id);
    if (!ids.length) return;
    const d = day.date, t0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const tEnd = Math.min(Date.now(), t0 + TL_DAY * 1000 + 3600000);
    let r;
    try {
      r = await this._hass.callWS({ type: 'history/history_during_period', start_time: new Date(t0).toISOString(), end_time: new Date(tEnd).toISOString(),
        entity_ids: ids, include_start_time_state: true, significant_changes_only: false, minimal_response: true, no_attributes: true });
    } catch (_) { return; }
    if (token !== this._filesToken || this._files !== files || this._cam !== cam) return;
    // Zeiten „an“ aller Zonen und Linien, in Sekunden ab Mitternacht
    const on = [];
    ids.forEach((id) => {
      let from = null;
      ((r && r[id]) || []).forEach((h) => {
        const ts = (Math.max(t0, (h.lu ?? h.lc ?? 0) * 1000) - t0) / 1000;
        if (h.s === 'on') { if (from === null) from = ts; } else if (from !== null) { on.push({ s: from, e: ts }); from = null; }
      });
      if (from !== null) on.push({ s: from, e: (tEnd - t0) / 1000 });
    });
    if (!on.length) return;
    let changed = false;
    entries.forEach((x) => {
      // Ohne bekannte Länge (Clips aus einem Ordner) zählt eine Minute ab Beginn
      const len = x.dur || x.span || 60;
      if (!on.some((p) => p.e > x.start && p.s <= x.start + len)) return;
      const set = new Set([...x.types, 'smart']);
      x.types = EVT_ORDER.filter((t) => set.has(t));
      x.type = x.types[0];
      changed = true;
    });
    if (!changed) return;
    this._splitV = (this._splitV || 0) + 1;
    this._update();
  },

  _parseFile(k) {
    const t = String(k.title);
    const tm = t.match(/(\d{1,2}):(\d{2}):(\d{2})/);
    const start = tm ? (+tm[1]) * 3600 + (+tm[2]) * 60 + (+tm[3]) : 0;
    const rest = tm ? t.slice(t.indexOf(tm[0]) + tm[0].length) : t;
    const dm = rest.match(/(\d{1,2}):(\d{2}):(\d{2})/);
    const dur = dm ? (+dm[1]) * 3600 + (+dm[2]) * 60 + (+dm[3]) : 0;
    const tagText = dm ? rest.slice(rest.indexOf(dm[0]) + dm[0].length) : rest;
    const types = EVT_ORDER.filter((key) => key !== 'other' && EVT[key].re.test(tagText));
    return { node: k, start, dur, type: types[0] || 'other', types: types.length ? types : ['other'],
      time: tm ? `${tm[1].padStart(2, '0')}:${tm[2]}:${tm[3]}` : t };
  },

  get _visibleFiles() {
    if (!Array.isArray(this._files)) return [];
    // Option detections: nur Clips mit einer gewünschten Erkennung; Clips ohne Erkennung (z. B. Daueraufnahme) bleiben
    const ok = this._detAllowed();
    return this._files.flatMap((f) => f.segs || [f]).filter((f) => (!ok || f.type === 'other' || f.types.some((t) => ok.has(t)))
      && (this._filter === 'all' || f.types.includes(this._filter)));
  },

  _observeThumbnails() {
    const images = this.$('list').querySelectorAll('img[data-thumbnail]');
    if (!images.length || this._thumbnailLoader) return;
    this._thumbnailLoader = observeThumbnails(images, (image, signal) => this._loadThumbnail(image, signal), !!this._thumbnailHold);
  },

  async _loadThumbnail(image, signal) {
    try {
      const response = await this._hass.fetchWithAuth(image.dataset.thumbnail, { signal });
      if (!response.ok) return;
      const blob = await response.blob();
      if (signal.aborted || !blob.type.startsWith('image/')) return;
      image.src = URL.createObjectURL(blob);
    } catch (_) { /* Bei Fehlern oder Abbruch bleibt das Ereignissymbol sichtbar. */ }
  },

  _clearThumbnails() {
    this._thumbnailLoader?.dispose();
    this._thumbnailLoader = null;
    this.$('list').querySelectorAll('img[data-thumbnail][src]').forEach((image) => {
      URL.revokeObjectURL(image.src);
      image.removeAttribute('src');
      image.classList.remove('loaded');
      image.parentElement.classList.remove('thumb');
    });
  },

  _holdThumbnails() {
    this._releaseThumbnailHold();
    const hold = (this._thumbnailHold = new AbortController());
    this._thumbnailLoader?.pause();
    return hold;
  },

  _releaseThumbnailHold(hold = this._thumbnailHold) {
    if (!hold || this._thumbnailHold !== hold) return;
    hold.abort();
    this._thumbnailHold = null;
    this._thumbnailLoader?.resume();
  },

  _resumeThumbnailsAfterStart(video, hold) {
    const { signal } = hold;
    if (signal.aborted) return;
    if (video && !video.paused && video.readyState >= 3) {
      this._releaseThumbnailHold(hold);
      return;
    }
    const release = () => this._releaseThumbnailHold(hold);
    const timer = setTimeout(release, 10000);
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    video?.addEventListener('playing', release, { once: true, signal });
    video?.addEventListener('error', release, { once: true, signal });
  },

  /* Aktives Videoelement: eigenes <video> oder das im HLS-Player von Home Assistant */
  _vid() {
    const inner = this._hls && this._hls.shadowRoot && this._hls.shadowRoot.querySelector('video');
    return inner || this.$('video');
  },

  /* Clips als HLS-Wiedergabeliste (ab Home Assistant 2026.12 alle Reolink-Aufnahmen, vorher direkt eingebundene
     Kameras) immer mit dem HLS-Player von Home Assistant abspielen: Er nutzt in Safari (auch iPhone/iPad) das
     eingebaute HLS, sonst hls.js. Im eigenen <video> würde das Vorladen auf iOS nur die Wiedergabeliste laden. */
  _needsHlsPlayer(r) {
    return /mpegurl/i.test(r.mime_type || '') || /\.m3u8(\?|$)/i.test(r.url || '');
  },

  async _hlsPlayerReady() {
    if (customElements.get('ha-hls-player')) return true;
    try {
      // Der HLS-Player gehört zum Kamera-Stream von Home Assistant; die Livebild-Karte lädt ihn nach
      const helpers = await window.loadCardHelpers();
      helpers.createCardElement({ type: 'picture-entity', entity: this._e('cam_sd') || this._cam.entity || 'camera.none', camera_view: 'live' });
    } catch (_) { /* ignorieren */ }
    return Promise.race([customElements.whenDefined('ha-hls-player').then(() => true), new Promise((r) => setTimeout(() => r(false), 8000))]);
  },

  async _playHls(url, file) {
    if (!(await this._hlsPlayerReady())) throw new Error('HLS');
    if (this._playing !== file) return;
    this._removeHls();
    this.$('video').removeAttribute('src');
    const el = document.createElement('ha-hls-player');
    el.className = 'hls';
    el.hass = this._hass;
    el.controls = true; el.autoPlay = true; el.playsInline = true;
    el.fitMode = 'contain';
    el.url = url;
    this.$('media').appendChild(el);
    this._hls = el;
    this.$('stage').classList.add('hls');
    if (el.updateComplete) await el.updateComplete;
    const v = this._vid();
    if (v && v !== this.$('video')) {
      // Nur unser Vollbild-Knopf: das Vollbild des Android-Videoplayers flackert in der Companion-App
      try { if (v.controlsList) v.controlsList.add('nofullscreen'); } catch (_) { /* ignorieren */ }
      v.playbackRate = this._speed;
      v.addEventListener('loadedmetadata', () => { v.playbackRate = this._speed; });
      v.addEventListener('ended', () => { if (this._config.autoplay_next) this._playNext(true); });
      v.addEventListener('timeupdate', () => this._updatePlayhead());
      return v;
    }
  },

  _removeHls() {
    if (this._hls) { this._hls.remove(); this._hls = null; }
    if (this.$) this.$('stage').classList.remove('hls');
  },

  /* Option playback_start: den Clip an der ersten Erkennung starten statt am Anfang (wie in der Reolink-App).
     Den Zeitpunkt liefert der Verlauf der Erkennungssensoren in Home Assistant; die Kamera nimmt meist schon ein
     paar Sekunden vorher auf, darum 3 s davor beginnen. Ohne Treffer (oder Daueraufnahme) bleibt es beim Anfang.
     Liefert die Sekunden ab Clipbeginn, 0 = am Anfang. */
  async _detectionAt(file) {
    if (this._config.playback_start === 'beginning' || !file || !(file.dur > 0) || !this._hass || !this._hass.callWS) return 0;
    const day = Array.isArray(this._days) && this._days[this._dayIdx];
    if (!day || !day.date) return 0;
    const SENSOR = { doorbell: 'visitor', person: 'det_person', vehicle: 'det_vehicle', animal: 'det_animal', motion: 'det_motion' };
    const types = file.types.filter((t) => t !== 'other');
    if (!types.length) return 0;
    let keys = [...new Set(types.map((t) => SENSOR[t]).filter(Boolean))];
    const have = (k) => this._st(this._e(k));
    if (!keys.some(have)) keys = ['det_motion'];
    const ids = keys.filter(have).map((k) => this._e(k));
    if (!ids.length) return 0;
    const d = day.date;
    const t0 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, file.start).getTime();
    let r;
    try {
      r = await this._hass.callWS({ type: 'history/history_during_period', start_time: new Date(t0).toISOString(), end_time: new Date(t0 + file.dur * 1000).toISOString(),
        entity_ids: ids, include_start_time_state: true, significant_changes_only: false, minimal_response: true, no_attributes: true });
    } catch (_) { return 0; }
    let first = null;
    ids.forEach((id) => ((r && r[id]) || []).forEach((h) => {
      if (!h || h.s !== 'on') return;
      const ts = Math.max(t0, (h.lu ?? h.lc ?? 0) * 1000);
      if (first === null || ts < first) first = ts;
    }));
    if (first === null) return 0;
    const at = Math.floor((first - t0) / 1000) - 3;
    return at >= 2 && at < file.dur - 2 ? at : 0;
  },

  /* Zur Erkennung springen, sobald der Clip läuft – nicht, wenn inzwischen ein anderer läuft oder schon weiter gespult wurde */
  async _seekDetection(det, seq) {
    const at = await det;
    if (!(at > 0) || seq !== this._playSeq) return;
    this._detSeek = at;
    // HLS-Player von Home Assistant: dessen <video> entsteht erst nach dem Laden
    for (let n = 0; n < 30 && this._hls && !(this._hls.shadowRoot && this._hls.shadowRoot.querySelector('video')); n++) {
      await new Promise((r) => setTimeout(r, 100));
      if (seq !== this._playSeq) return;
    }
    const v = this._vid();
    if (!v) return;
    const go = () => {
      v.removeEventListener('loadedmetadata', go);
      if (seq !== this._playSeq || v.currentTime > at) return;
      try { v.currentTime = at; } catch (_) { /* ignorieren */ }
    };
    if (v.readyState >= 1) go(); else v.addEventListener('loadedmetadata', go);
  },

  async _play(file, opts = {}) {
    // Derselbe Clip lädt gerade: erneutes Antippen nicht als neuen Start werten
    if (this._playing === file && this._dlAbort) return;
    // Jeder Aufruf hat ein eigenes Kennzeichen: ein späterer Aufruf (auch für denselben Clip) oder Beenden macht ihn ungültig
    const seq = (this._playSeq = Symbol('play'));
    const hold = this._holdThumbnails();
    this._stopLive(true);
    this._resetZoom();
    this._playing = file;
    this._detSeek = 0;
    this._update();
    // Erkennung gleich parallel im Verlauf suchen, gesprungen wird erst, wenn der Clip läuft
    const det = opts.noSeek ? null : opts.at !== undefined ? Promise.resolve(opts.at)
      : file.file ? Promise.resolve(Math.max(0, file.at - 3)) : this._detectionAt(file);
    try {
      const r = await this._hass.callWS({ type: 'media_source/resolve_media', media_content_id: file.node.media_content_id, expires: 3600 });
      if (seq !== this._playSeq) return;
      this._playUrl = this._hass.hassUrl(r.url);
      if (this._needsHlsPlayer(r)) {
        const video = await this._playHls(this._playUrl, file);
        this._resumeThumbnailsAfterStart(video, hold);
      } else {
        this._removeHls();
        const v = this.$('video');
        // iPhone/iPad: Die Wiedergabe-URL der Reolink-Integration beantwortet keine Range-Anfragen, ohne die iOS
        // kein MP4 abspielt. Dann den Clip erst ganz laden und aus dem Speicher abspielen (Option playback_preload).
        const src = this._preloadClips() ? await this._preload(this._playUrl, seq) : this._playUrl;
        if (seq !== this._playSeq) return;
        v.src = src;
        v.playbackRate = this._speed;
        this._resumeThumbnailsAfterStart(v, hold);
        const p = v.play();
        if (p && p.catch) p.catch(() => this._releaseThumbnailHold(hold));
      }
      if (det) this._seekDetection(det, seq);
    } catch (e) {
      this._releaseThumbnailHold(hold);
      if (seq !== this._playSeq) return; // inzwischen anderer Clip oder beendet (Laden abgebrochen)
      this._playing = null;
      if (e && e.name === 'AbortError') { if (this.$) this.$('preload').hidden = true; this._update(); return; }
      this._toast({ text: `${this._t('play_error')}: ${e.message || e}`, color: '#636366', icon: 'mdi:alert-circle-outline', wrap: true });
    }
    this._update();
  },

  /* Laufende Stelle auf der Zeitleiste; ist sie im gezoomten Ausschnitt nicht zu sehen, rückt der Ausschnitt nach */
  _updatePlayhead() {
    const ph = this.$ && this.$('ph');
    if (!ph) return;
    const f = this._playing, v = this._vid();
    if (!f) { ph.style.display = 'none'; return; }
    const at = (f.file ? f.file.start : f.start) + ((v && v.currentTime) || 0), tv = this._tlv();
    if (tv.span < TL_DAY && at >= 0 && at <= TL_DAY && (at < tv.t0 || at > tv.t0 + tv.span)) {
      tv.t0 = this._tlClamp(at - tv.span * 0.1, tv.span);
      this._drawTimeline();
      return;
    }
    ph.style.display = '';
    ph.style.left = `${(((at - tv.t0) / tv.span) * 100).toFixed(3)}%`;
  },

  /* ---------- Zoombare Zeitleiste ----------
     Mausrad oder zwei Finger zoomen zwischen Tag, Stunden und Minuten (bis 5 Minuten), Ziehen verschiebt den
     Ausschnitt, Tippen spielt den Clip an dieser Stelle. Der Ausschnitt gilt für den gewählten Tag der Kamera. */
  _tlv() {
    const key = `${this._idx}|${this._dayIdx}`;
    if (!this._tlView || this._tlView.key !== key) this._tlView = { key, t0: 0, span: TL_DAY };
    return this._tlView;
  },

  _tlClamp(t0, span) { return Math.min(TL_DAY - span, Math.max(0, t0)); },

  /* Ausschnitt zoomen (factor < 1 vergrössert) um die Stelle frac (0–1) der Leiste */
  _tlZoom(factor, frac) {
    const tv = this._tlv();
    const at = tv.t0 + frac * tv.span;
    const span = Math.min(TL_DAY, Math.max(TL_MIN, tv.span * factor));
    if (span === tv.span) return false;
    tv.span = span;
    tv.t0 = this._tlClamp(at - frac * span, span);
    this._drawTimeline();
    return true;
  },

  _tlReset() {
    const tv = this._tlv();
    tv.t0 = 0; tv.span = TL_DAY;
    this._drawTimeline();
  },

  _drawTimeline() {
    const bar = this.$ && this.$('tlbar');
    if (!bar) return;
    const files = this._tlFiles || [], tv = this._tlv();
    const cur = this._fkey(this._playing);
    // Aufgeteilte Daueraufnahmen: die ganze Datei blass im Hintergrund (Tippen spielt an dieser Stelle), die Ereignisse darüber
    const parents = (this._tlParents = [...new Set(files.map((f) => f.file).filter(Boolean))]);
    const inView = (f, len) => !(f.start + Math.max(len, 1) < tv.t0 || f.start > tv.t0 + tv.span);
    const pos = (f, len) => `left:${(((f.start - tv.t0) / tv.span) * 100).toFixed(3)}%;width:${Math.max(0.35, (len / tv.span) * 100).toFixed(3)}%`;
    bar.innerHTML = parents.map((p, j) => (inView(p, p.span) ? `<i class="cont" data-p="${j}" style="${pos(p, p.span)}"></i>` : '')).join('') + files.map((f, i) => {
      if (f.start + Math.max(f.dur, 1) < tv.t0 || f.start > tv.t0 + tv.span) return '';
      const l = (((f.start - tv.t0) / tv.span) * 100).toFixed(3);
      const w = Math.max(0.35, (f.dur / tv.span) * 100).toFixed(3);
      return `<i data-i="${i}" class="${this._fkey(f) === cur ? 'cur' : ''}" style="left:${l}%;width:${w}%;background:${EVT[f.type].color}"></i>`;
    }).join('') + '<b class="ph" id="ph"></b>';
    bar.classList.toggle('zoomed', tv.span < TL_DAY);
    if (this.$('tl')) this.$('tl').classList.toggle('zoomed', tv.span < TL_DAY);
    const reset = this.$('tlreset');
    if (reset) { reset.hidden = tv.span >= TL_DAY; reset.title = this._t('tl_all'); }
    this._drawTicks();
    this._bindTimeline(bar);
    this._updatePlayhead();
  },

  /* Beschriftung: ganze Tage wie bisher 0 6 12 18 24, gezoomt Stunden oder Minuten */
  _drawTicks() {
    const box = this.$('tlh');
    if (!box) return;
    const tv = this._tlv();
    const step = TL_STEPS.find((s) => tv.span / s >= 3) || TL_STEPS[TL_STEPS.length - 1];
    const lbl = (t) => {
      const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60);
      return step >= 3600 && tv.span >= 6 * 3600 ? String(h) : `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    };
    let html = '';
    for (let t = Math.ceil(tv.t0 / step) * step; t <= tv.t0 + tv.span + 0.5; t += step) {
      const pct = ((t - tv.t0) / tv.span) * 100;
      const cls = pct < 4 ? 'first' : pct > 96 ? 'last' : '';
      html += `<span class="${cls}" style="left:${pct.toFixed(3)}%">${lbl(t)}</span>`;
    }
    box.innerHTML = html;
  },

  /* Zeiger und Mausrad auf der Zeitleiste (einmal pro Leiste) */
  _bindTimeline(bar) {
    if (bar._racTl) return;
    bar._racTl = true;
    const frac = (x) => { const r = bar.getBoundingClientRect(); return r.width ? Math.min(1, Math.max(0, (x - r.left) / r.width)) : 0; };
    bar.addEventListener('wheel', (e) => {
      const tv = this._tlv();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        if (tv.span >= TL_DAY) return;
        e.preventDefault();
        tv.t0 = this._tlClamp(tv.t0 + (e.deltaX / (bar.getBoundingClientRect().width || 1)) * tv.span, tv.span);
        this._drawTimeline();
        return;
      }
      // Ganzer Tag und weiter herauszoomen: die Seite scrollt normal
      if (e.deltaY > 0 && tv.span >= TL_DAY) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      this._tlZoom(Math.exp(e.deltaY * unit * 0.0025), frac(e.clientX));
    }, { passive: false });

    const pts = new Map();
    let down = null, pinch = null;
    bar.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pts.set(e.pointerId, e.clientX);
      try { bar.setPointerCapture(e.pointerId); } catch (_) { /* ignorieren */ }
      const tv = this._tlv();
      if (pts.size === 1) down = { x: e.clientX, i: e.target && e.target.dataset ? e.target.dataset.i : undefined, p: e.target && e.target.dataset ? e.target.dataset.p : undefined, t0: tv.t0, moved: false };
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { dist: Math.max(10, Math.abs(a - b)), span: tv.span, at: tv.t0 + frac((a + b) / 2) * tv.span };
        if (down) down.moved = true;
      }
    });
    bar.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, e.clientX);
      const tv = this._tlv();
      if (pts.size >= 2 && pinch) {
        const [a, b] = [...pts.values()];
        const span = Math.min(TL_DAY, Math.max(TL_MIN, pinch.span * (pinch.dist / Math.max(10, Math.abs(a - b)))));
        tv.span = span;
        tv.t0 = this._tlClamp(pinch.at - frac((a + b) / 2) * span, span);
        this._drawTimeline();
        return;
      }
      if (!down) return;
      const dx = e.clientX - down.x;
      if (!down.moved && Math.abs(dx) > 6) down.moved = true;
      if (down.moved && tv.span < TL_DAY) {
        tv.t0 = this._tlClamp(down.t0 - (dx / (bar.getBoundingClientRect().width || 1)) * tv.span, tv.span);
        this._drawTimeline();
      }
    });
    const end = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size) return;
      const d = down;
      down = null;
      if (!d || d.moved || e.type !== 'pointerup') return;
      const files = this._tlFiles || [];
      // Tippen auf einen Clip spielt ihn, auf eine leere Stelle den nächsten ab dieser Uhrzeit (sonst den letzten davor)
      if (d.i !== undefined && files[+d.i]) { this._play(files[+d.i]); return; }
      const tv = this._tlv();
      const t = tv.t0 + frac(e.clientX) * tv.span;
      const p = d.p !== undefined && (this._tlParents || [])[+d.p];
      if (p) { this._play(p, { at: Math.max(0, Math.floor(t - p.start)) }); return; }
      const byTime = [...files].sort((a, b) => a.start - b.start);
      const f = byTime.find((x) => x.start + x.dur >= t) || byTime[byTime.length - 1];
      if (f) this._play(f);
    };
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
  },

  /* Zeitlich späterer Clip (die Liste ist absteigend sortiert, „nächster Clip“ ist der ältere) */
  _playNewer() {
    const files = this._visibleFiles;
    const i = files.findIndex((f) => this._playing && this._fkey(f) === this._fkey(this._playing));
    if (i > 0) this._play(files[i - 1]);
  },

  /* Im Clip springen (Knöpfe 5 s zurück/vor); am Anfang bzw. kurz vor dem Ende stehen bleiben, ohne Wechsel zum nächsten Clip */
  _skip(d) {
    const v = this._vid();
    if (!this._playing || !v) return;
    const end = Number.isFinite(v.duration) && v.duration > 0 ? Math.max(0, v.duration - 0.25) : Infinity;
    try { v.currentTime = Math.min(end, Math.max(0, (v.currentTime || 0) + d)); } catch (_) { /* ignorieren */ }
  },

  /* Zeitlich früherer Clip (unabhängig von playback_order) */
  _playOlder() {
    const files = this._visibleFiles;
    const i = files.findIndex((f) => this._playing && this._fkey(f) === this._fkey(this._playing));
    if (i >= 0 && files[i + 1]) this._play(files[i + 1]);
  },

  /* Tastenkürzel in der Wiedergabe: Leertaste Pause/Weiter, ←/→ vorheriger/nächster Clip, Umschalt+←/→ 10 Sekunden */
  _playbackKey(e) {
    if (!this._eventsShown() || e.altKey || e.ctrlKey || e.metaKey) return;
    const tgt = e.composedPath()[0];
    if (tgt && /^(INPUT|TEXTAREA|SELECT)$/.test(tgt.tagName)) return;
    const v = this._vid();
    if (e.key === ' ' || e.key === 'k') {
      if (tgt && tgt.tagName === 'BUTTON' && e.key === ' ') return;
      if (!this._playing) { const f = this._visibleFiles[0]; if (f) this._play(f); } else if (v.paused) v.play().catch(() => {}); else v.pause();
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      if (!this._playing) return;
      if (e.shiftKey) v.currentTime = Math.max(0, v.currentTime + (e.key === 'ArrowRight' ? 10 : -10));
      else if (e.key === 'ArrowRight') this._playNewer(); else this._playNext();
    } else return;
    e.preventDefault();
  },

  /* Option playback_order (Karte oder pro Kamera): 'oldest_first' spielt als nächsten Clip den neueren, also in
     zeitlicher Reihenfolge; Standard ist der ältere (die Liste steht mit dem neuesten Clip oben) */
  _chrono(cam = this._cam) {
    const v = cam && cam.playback_order !== undefined ? cam.playback_order : this._config.playback_order;
    return v === 'oldest_first';
  },

  /* Nächster Clip in Abspielrichtung (null, wenn es keinen gibt) */
  _nextFile() {
    const files = this._visibleFiles;
    const i = files.findIndex((f) => this._playing && this._fkey(f) === this._fkey(this._playing));
    if (i < 0) return null;
    return files[i + (this._chrono() ? -1 : 1)] || null;
  },

  _playNext(auto) {
    const f = this._nextFile();
    if (f) this._play(f);
    else if (auto) this._stopPlayback();
  },

  _cycleSpeed() {
    this._speed = SPEEDS[(SPEEDS.indexOf(this._speed) + 1) % SPEEDS.length];
    this._vid().playbackRate = this._speed;
    this._update();
  },

  _download() {
    if (!this._playUrl || !this._playing) return;
    const day = this._days && this._days[this._dayIdx] && this._days[this._dayIdx].date;
    const d = day ? `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}` : '';
    this._openLink(this._playUrl, `${this._cam.name}_${d}_${this._playing.time.replace(/:/g, '-')}.mp4`);
  },

  /* Clips vorab ganz laden? Option playback_preload: true/false, sonst automatisch auf iPhone/iPad */
  _preloadClips() {
    const o = this._config.playback_preload;
    if (o === true || o === false) return o;
    const ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  },

  /* Clip ganz herunterladen (mit Fortschritt) und als Blob-URL zurückgeben; ein Wechsel des Clips bricht ab */
  async _preload(url, seq) {
    this._dropBlob();
    const ac = new AbortController();
    this._dlAbort = ac;
    const box = this.$('preload'), bar = this.$('preload-b'), txt = this.$('preload-t');
    const show = (done, total) => {
      box.hidden = false;
      txt.textContent = total ? `${this._t('loading_clip')} ${Math.round((done / total) * 100)} %` : `${this._t('loading_clip')} ${(done / 1048576).toFixed(1)} MB`;
      bar.style.width = total ? `${Math.min(100, (done / total) * 100)}%` : '30%';
    };
    try {
      show(0, 0);
      const resp = await fetch(url, { signal: ac.signal, credentials: 'same-origin' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const total = +resp.headers.get('content-length') || 0;
      const parts = [];
      let done = 0;
      if (resp.body && resp.body.getReader) {
        const rd = resp.body.getReader();
        for (;;) {
          const { value, done: end } = await rd.read();
          if (end) break;
          parts.push(value); done += value.length; show(done, total);
          // Ganzer Clip liegt im Speicher: sehr lange Clips in hoher Auflösung könnten iOS den Tab beenden lassen
          if (done > (this._preloadMax || PRELOAD_MAX)) throw new Error(this._t('clip_too_big'));
        }
      } else parts.push(new Uint8Array(await resp.arrayBuffer()));
      if (seq !== this._playSeq) return '';
      this._blobUrl = URL.createObjectURL(new Blob(parts, { type: resp.headers.get('content-type') || 'video/mp4' }));
      return this._blobUrl;
    } finally {
      if (this._dlAbort === ac) { this._dlAbort = null; box.hidden = true; }
    }
  },

  _dropBlob() {
    if (this._dlAbort) { this._dlAbort.abort(); this._dlAbort = null; }
    if (this._blobUrl) { URL.revokeObjectURL(this._blobUrl); this._blobUrl = null; }
  },

  _stopPlayback(silent) {
    const v = this.$ && this._vid();
    if (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (_) { /* ignorieren */ } }
    this._playSeq = null;
    this._releaseThumbnailHold();
    this._dropBlob();
    if (this.$) this.$('preload').hidden = true;
    this._removeHls();
    if (!this._playing) return;
    this._playing = null; this._playUrl = null;
    if (!silent) { this._update(); this._autoLive(); }
  },

  /* Filter-Chips: Person, Fahrzeug, Tier, Bewegung immer; seltenere Typen (Klingeln, Paket …) nur, wenn sie am Tag vorkommen */
  _renderFilters() {
    const box = this.$('filters');
    // Arten der Clips und der Ereignisse aufgeteilter Daueraufnahmen
    const seen = new Set(Array.isArray(this._files) ? this._files.flatMap((f) => [f, ...(f.segs || [])]).flatMap((f) => f.types) : []);
    const ok = this._detAllowed();
    if (ok && this._filter !== 'all' && !ok.has(this._filter)) this._filter = 'all';
    const keys = ['all', ...EVT_ORDER.filter((k) => k !== 'other' && (!ok || ok.has(k)) && (DET.includes(k) || seen.has(k) || this._filter === k))];
    const sig = `${keys.join()}|${this._lang}`;
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    box.innerHTML = '';
    keys.forEach((k) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.dataset.k = k;
      b.innerHTML = k === 'all' ? `<span>${this._t('all')}</span>` : `<ha-icon icon="${EVT[k].icon}"></ha-icon><span>${this._t(`evt_${k}`)}</span>`;
      b.onclick = () => { this._filter = k; this._update(); };
      box.appendChild(b);
    });
  },

  _renderDays() {
    const box = this.$('days');
    box.innerHTML = '';
    if (!Array.isArray(this._days)) return;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const loc = LOCALES[this._lang];
    this._days.forEach((d, i) => {
      const b = document.createElement('button');
      b.className = 'day' + (i === this._dayIdx ? ' sel' : '');
      let top = '', bot = d.node.title;
      if (d.date) {
        const diff = Math.round((today - d.date) / 864e5);
        top = diff === 0 ? this._t('today') : diff === 1 ? this._t('yesterday') : d.date.toLocaleDateString(loc, { weekday: 'short' });
        bot = d.date.toLocaleDateString(loc, { day: '2-digit', month: '2-digit' });
      }
      b.innerHTML = `<small>${esc(top)}</small><b>${esc(bot)}</b>`;
      b.onclick = () => { if (i !== this._dayIdx) { this._dayIdx = i; this._loadFiles(); } };
      box.appendChild(b);
    });
  },

  _updatePlayPane() {
    const $ = this.$;
    // Umschalter Niedrig/Hoch(/Tele) nur, wenn es etwas zu wählen gibt
    const r = this._res || {};
    const avail = { low: !!r.low, high: !!r.high, tele: !!r.tele };
    const show = Object.values(avail).filter(Boolean).length > 1;
    $('pqrow').style.display = show ? '' : 'none';
    if (show) {
      $('pq-l').textContent = this._t('play_res');
      $('pq').querySelectorAll('button').forEach((b) => {
        b.style.display = avail[b.dataset.q] ? '' : 'none';
        // „Telephoto“-Ordner gibt es nur bei der TrackMix, sonst richtet sich der Name nach dem Modell (Tele / 2. Objektiv)
        b.textContent = b.dataset.q === 'tele' ? (r.teleFolder ? this._t('q_tele') : this._qLabel('tele')) : this._t(`play_res_${b.dataset.q}`);
        b.classList.toggle('sel', b.dataset.q === r.used);
      });
    }
    this._renderFilters();
    this.shadowRoot.querySelectorAll('.chip').forEach((b) => b.classList.toggle('sel', b.dataset.k === this._filter));
    const list = $('list'), bar = $('tlbar');
    const msg = (t) => { this._clearThumbnails(); this._tlFiles = []; list.dataset.sig = ''; bar.dataset.sig = ''; list.innerHTML = `<div class="msg">${t}</div>`; bar.innerHTML = ''; };
    const spin = '<ha-circular-progress indeterminate size="small"></ha-circular-progress>';
    if (this._days === 'loading' || this._days === null) return msg(`${spin} ${this._t('loading')}`);
    if (this._days.error) return msg(`${this._t('error')}: ${esc(this._days.error)}`);
    if (!this._days.length) return msg(this._t('no_rec'));
    if (this._files === 'loading' || this._files === null) return msg(`${spin} ${this._t('loading_day')}`);
    if (this._files.error) return msg(`${this._t('error')}: ${esc(this._files.error)}`);

    const files = this._visibleFiles;
    const cur = this._fkey(this._playing);
    const sig = `${this._idx}|${this._dayIdx}|${this._filter}|${files.length}|${this._lang}|${this._splitV || 0}`;
    const timelineSig = `${sig}|${cur || ''}`;
    if (bar.dataset.sig === timelineSig) return;
    bar.dataset.sig = timelineSig;
    this._tlFiles = files;
    this._drawTimeline();

    // Clipwechsel behalten die Zeilen, die Scrollposition und bereits geladene Vorschaubilder.
    if (list.dataset.sig === sig) {
      const previous = list.querySelector('.item.sel');
      previous?.classList.remove('sel');
      previous?.querySelector('.ep').setAttribute('icon', 'mdi:play-circle-outline');
      const selected = cur ? list.querySelector(`.item[data-i="${files.findIndex((f) => this._fkey(f) === cur)}"]`) : null;
      selected?.classList.add('sel');
      selected?.querySelector('.ep').setAttribute('icon', 'mdi:play-circle');
      return;
    }
    list.dataset.sig = sig;
    this._clearThumbnails();
    if (!files.length) { list.innerHTML = `<div class="msg">${this._t('no_filter')}</div>`; return; }
    // Vorschaubilder der Aufnahmen (ab Home Assistant 2026.12); Option thumbnails: false zeigt nur die Symbole
    const thumbs = this._config.thumbnails !== false;
    list.innerHTML = files.map((f, i) => {
      const e = EVT[f.type];
      const sel = !!this._playing && this._fkey(this._playing) === this._fkey(f);
      const d = f.dur ? `${Math.floor(f.dur / 60)}:${String(f.dur % 60).padStart(2, '0')}` : '';
      return `<button class="item${sel ? ' sel' : ''}" data-i="${i}">
        <span class="ei" style="--c:${e.color}"><ha-icon icon="${e.icon}"></ha-icon>${thumbs && f.node.thumbnail?.startsWith('/api/reolink/thumbnail/') ? `<img alt="" data-thumbnail="${esc(f.node.thumbnail)}">` : ''}</span>
        <span class="et"><b>${esc(f.time)}</b><small>${f.types.map((t) => this._t(`evt_${t}`)).join(' · ')}</small></span>
        <span class="ed">${d}</span>
        <ha-icon class="ep" icon="${sel ? 'mdi:play-circle' : 'mdi:play-circle-outline'}"></ha-icon></button>`;
    }).join('');
    list.querySelectorAll('.item').forEach((el) => { el.onclick = () => this._play(files[+el.dataset.i]); });
    list.querySelectorAll('img[data-thumbnail]').forEach((image) => {
      // Mit Vorschaubild bleibt das farbige Ereignissymbol klein unten rechts im Bild
      image.onload = () => { const on = image.hasAttribute('src'); image.classList.toggle('loaded', on); image.parentElement.classList.toggle('thumb', on); };
    });
    this._observeThumbnails();
  },
};
