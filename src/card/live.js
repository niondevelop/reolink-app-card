/* Livebild: Qualität, Stream, Raster, Schnappschüsse, Zoom – Methoden der Klasse ReolinkAppCard */
import { Q, Q_ALIAS, Q_CAM_STORE, Q_ORDER, Q_STORE } from '../constants.js';
import { deepFind, esc } from '../util.js';

/* Erstes Video-Element, auch in eingebetteten Shadow-DOMs (Player von Home Assistant) */
function findVideo(root, depth = 0) {
  if (!root || depth > 8) return null;
  const v = root.querySelector && root.querySelector('video');
  if (v) return v;
  for (const el of root.querySelectorAll ? root.querySelectorAll('*') : []) {
    const hit = el.shadowRoot && findVideo(el.shadowRoot, depth + 1);
    if (hit) return hit;
  }
  return null;
}

const STALL_MS = 6000; // so lange ohne Fortschritt gilt das Livebild als stehengeblieben

export default {
  /* ---------- Qualität ---------- */
  _normQ(q) { q = Q_ALIAS[String(q).toLowerCase()] || String(q).toLowerCase(); return Q[q] ? q : 'fluent'; },

  _qEntity(q, cam = this._cam) { return this._e({ fluent: 'cam_sd', balanced: 'cam_bal', clear: 'cam_hd', tele: 'cam_tele' }[q], cam); },

  /* Bezeichnung der Stufe: „Tele“ bei der TrackMix, „2. Objektiv“ bei anderen Kameras mit zwei Objektiven (Duo) */
  _qLabel(q, cam = this._cam) {
    if (q !== 'tele') return this._t(Q[q].key);
    const dev = this._hass && this._hass.devices && cam._devId && this._hass.devices[cam._devId];
    const idx = this._devIndex(cam) || {};
    const tele = idx['camera:telephoto_sub'] || /trackmix/i.test((dev && (dev.model || dev.name)) || '');
    return this._t(tele ? 'q_tele' : 'q_lens2');
  },

  _qAvail() { return this._foreign() ? [] : Q_ORDER.filter((q) => this._st(this._qEntity(q))); },

  /* Gewünschte Qualität der Kamera: ihre eigene Wahl auf diesem Gerät, sonst die zuletzt gewählte bzw. default_quality */
  _qKey(cam = this._cam) { return `${cam.entity || cam.prefix}|${cam.lens || 0}`; },

  _qWant(cam = this._cam) {
    const own = cam && this._qCams && this._qCams[this._qKey(cam)];
    return own && Q[own] ? own : this._qStart || 'fluent';
  },

  /* Qualität der gewählten Kamera einstellen. Fehlt ihr die gewünschte Stufe, läuft vorübergehend die nächst
     niedrigere (sonst die erste vorhandene) – die Wahl selbst bleibt gespeichert und gilt wieder, sobald es geht. */
  _ensureQ() {
    // Während eines Gesprächs über einen anderen Stream (siehe _toggleTalk) nicht zurückwechseln
    if (this._talkQ) return false;
    const a = this._qAvail();
    if (!a.length) return false;
    const want = this._qWant();
    let q = want;
    if (!a.includes(want)) {
      const lower = a.filter((x) => x !== 'tele' && Q_ORDER.indexOf(x) <= Q_ORDER.indexOf(want));
      q = lower.length ? lower[lower.length - 1] : a[0];
    }
    if (q === this._quality) return false;
    this._quality = q;
    return true;
  },

  _setQuality(q) {
    this._qOpen = false;
    // Im Raster nur die gewählte Kachel neu aufbauen, nicht alle Streams
    if (q !== this._quality) { this._quality = q; if (this._live) { if (this._grid) this._swapCell(this._idx); else this._makePic(); } }
    // Für diese Kamera merken; die zuletzt gewählte Stufe gilt auch für Kameras ohne eigene Wahl
    this._qCams = { ...(this._qCams || {}), [this._qKey()]: q };
    if (q !== 'tele') this._qStart = q;
    try {
      localStorage.setItem(Q_CAM_STORE, JSON.stringify(this._qCams));
      if (q !== 'tele') localStorage.setItem(Q_STORE, q);
    } catch (_) { /* privater Modus o. ä. */ }
    this._update();
  },

  /* ---------- Bild: Live-Stream oder letzter Schnappschuss ---------- */
  /* Entität für das Livebild: gewählte Qualität, sonst Flüssig; null, wenn die Kamera keinen Video-Stream hat */
  _streamEnt(cam = this._cam, q = cam === this._cam ? this._quality : 'fluent') {
    const want = this._qEntity(q, cam);
    if (this._st(want)) return want;
    const sd = this._e('cam_sd', cam);
    return this._st(sd) ? sd : null;
  },

  /* Kamera ohne Video-Stream, nur mit Schnappschüssen (z. B. Akku-Klingel ohne Hub) */
  _snapOnly(cam = this._cam) {
    return !this._streamEnt(cam) && !!(this._st(this._e('snap', cam)) || this._st(this._e('snap_hd', cam)));
  },

  /* Livebild einer Kamera: Player von Home Assistant, oder bei Kameras ohne Video-Stream eine eigene Bildfolge (MJPEG),
     die wie das Standbild das ganze Bild zeigt (der Player von Home Assistant schneidet sie zu) */
  async _liveEl(cam) {
    const ent = this._streamEnt(cam);
    if (ent || !this._snapOnly(cam)) return this._liveCard(ent || this._e('cam_sd', cam));
    const id = this._st(this._e('snap', cam)) ? this._e('snap', cam) : this._e('snap_hd', cam);
    const img = document.createElement('img');
    img.className = 'mjpeg';
    img.alt = '';
    img.src = this._hass.hassUrl(`/api/camera_proxy_stream/${id}?token=${this._st(id).attributes.access_token}`);
    return img;
  },

  /* Livebild: Player von Home Assistant (ha-camera-stream) direkt einsetzen, wie das Kamerafenster von Home Assistant.
     Ohne den Umweg über eine Bildentitäts-Karte startet der Stream schneller, und Ton ein/aus braucht keine neue Verbindung,
     wenn er schon beim Start gewünscht ist. Fehlt der Player (noch nicht geladen), dient die Bildentitäts-Karte als Rückfall. */
  async _liveCard(entity) {
    if (await this._streamReady()) {
      const el = document.createElement('ha-camera-stream');
      el.hass = this._hass;
      el.stateObj = this._st(entity);
      // Mit Ton erst, wenn der Browser es erlaubt (nach dem ersten Antippen), sonst bliebe das Bild schwarz
      const ua = navigator.userActivation;
      el.muted = !(this._sound && (!ua || ua.hasBeenActive));
      el.fitMode = this._fitNow();
      el.controls = false;
      el.dataset.entity = entity;
      // Gegensprechen vorbereiten: Verbindung gleich mit (stummem) Sprechkanal, damit das Mikrofon später sofort da ist
      if (this._talkPrepWanted() && (await this._talkPrepOk(entity))) this._talkPrep(el);
      return el;
    }
    const helpers = await window.loadCardHelpers();
    const el = helpers.createCardElement({
      type: 'picture-entity', entity, show_name: false, show_state: false,
      camera_view: 'live', fit_mode: 'contain', tap_action: { action: 'none' }, hold_action: { action: 'none' },
    });
    el.hass = this._hass;
    return el;
  },

  /* Player-Modul von Home Assistant einmal vorab laden (beim Aufbau der Karte, nicht erst beim Start des Livebilds).
     Home Assistant lädt ha-camera-stream erst mit einer Kamera-Karte; darum einmal eine Bildentitäts-Karte erzeugen. */
  _streamReady() {
    if (customElements.get('ha-camera-stream')) return Promise.resolve(true);
    if (!this._streamLoad) {
      this._streamLoad = (async () => {
        try {
          const helpers = window.loadCardHelpers && await window.loadCardHelpers();
          const cam = this._cams.map((c) => this._streamEnt(c)).find(Boolean);
          if (helpers && cam) helpers.createCardElement({ type: 'picture-entity', entity: cam, camera_view: 'live' });
          await Promise.race([customElements.whenDefined('ha-camera-stream'), new Promise((r) => setTimeout(r, 4000))]);
        } catch (_) { /* Rückfall auf die Bildentitäts-Karte */ }
        return !!customElements.get('ha-camera-stream');
      })();
    }
    return this._streamLoad;
  },

  async _makePic() {
    const token = (this._picToken = Symbol());
    if (this._live) this._t0 = performance.now();
    const host = this.$('pic'), grid = this.$('grid');
    this._pics = [];
    this._micReset();
    this._streamType = null;
    this._lvState = 'connecting';
    this._watchLive();
    if (!this._live) { host.innerHTML = ''; this._renderGrid([]); return; }
    if (this._grid) {
      // Kameras im Privatsphäre-Modus liefern kein Bild: ihre Kachel zeigt nur den Hinweis
      const els = await Promise.all(this._cams.map((c, i) => (this._inGrid(i) && !this._privBlocked(c) ? this._liveEl(c) : null)));
      if (token !== this._picToken) return;
      host.innerHTML = '';
      this._pics = els;
      this._renderGrid(els);
    } else {
      const el = await this._liveEl(this._cam);
      if (token !== this._picToken) return;
      grid.innerHTML = '';
      host.innerHTML = '';
      host.appendChild(el);
      this._pics = [el];
      if (this._sound) this._applySound();
    }
  },

  /* Kachel im Raster wählen: Livebild bleibt, Tasten, PTZ und Qualität gelten für diese Kamera */
  _gridSelect(i) {
    if (i === this._idx) return;
    const old = this._idx, qBefore = this._quality;
    this._idx = i;
    this._ptzOpen = false; this._qOpen = false; this._rOpen = false;
    this._ensureQ();
    this._loadSnap(i);
    // Aufnahmen und Ereignisse gehören zur gewählten Kamera
    this._days = null; this._files = null; this._dayIdx = 0;
    if (this._eventsShown()) this._loadDays();
    // Die gewählte Kamera läuft in der gewählten Qualität, die übrigen flüssig: nur alte und neue Kachel tauschen
    if (this._live && (qBefore !== 'fluent' || this._quality !== 'fluent')) { this._swapCell(old); this._swapCell(i); }
    this._update();
  },

  /* Livebild einer Rasterkachel neu aufbauen (z. B. andere Qualität), die übrigen Kacheln laufen weiter */
  async _swapCell(i) {
    if (!this._grid || !this._live || !this._inGrid(i) || this._privBlocked(this._cams[i])) return;
    const token = this._picToken;
    const el = await this._liveEl(this._cams[i]);
    if (token !== this._picToken || !this._grid || this._privBlocked(this._cams[i])) return;
    const pic = this.$('grid').querySelector(`.cell[data-i="${i}"] .pic`);
    if (!pic) return;
    pic.innerHTML = '';
    pic.appendChild(el);
    this._pics[i] = el;
  },

  /* Kleine Kameras neben der grossen nur, wenn das Raster breit genug ist (sonst darunter) */
  _gridSide() {
    const grid = this.$('grid');
    if (grid) grid.classList.toggle('side', !!grid.dataset.side && grid.clientWidth >= 400);
  },

  _renderGrid(liveEls) {
    const grid = this.$('grid');
    grid.innerHTML = '';
    if (!this._grid) return;
    // Spalten: Option grid_columns (1–4), sonst automatisch (bis 4 Kameras 2, darüber 3)
    const gc = Math.round(+this._config.grid_columns);
    const shown = this._cams.filter((_, i) => this._inGrid(i)).length;
    grid.style.setProperty('--cols', gc >= 1 && gc <= 4 ? gc : shown > 4 ? 3 : shown > 1 ? 2 : 1);
    // Option grid_focus: die gewählte Kamera oben in voller Breite, die übrigen klein darunter
    grid.classList.toggle('focus', this._config.grid_focus === true);
    // grid_focus_position right/left: die kleinen in einer Spalte neben der grossen (ab 5 kleinen in mehreren),
    // so breit, dass sie zusammen etwa so hoch sind wie die grosse; auf schmalen Karten wie bisher darunter
    const pos = this._config.grid_focus === true && ['left', 'right'].includes(this._config.grid_focus_position) && shown > 1 ? this._config.grid_focus_position : '';
    if (pos) {
      const k = shown - 1, sc = Math.ceil(k / 4), rows = Math.ceil(k / sc);
      grid.style.setProperty('--rows', rows);
      grid.style.setProperty('--gtc', pos === 'right' ? `${rows}fr repeat(${sc}, 1fr)` : `repeat(${sc}, 1fr) ${rows}fr`);
      grid.style.setProperty('--selc', pos === 'right' ? '1 / 2' : '-2 / -1');
    }
    grid.dataset.side = pos;
    this._gridSide();
    this._cams.forEach((c, i) => {
      if (!this._inGrid(i)) return; // grid: false – nicht im Raster, startet dort keinen Stream
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.i = i;
      cell.tabIndex = 0;
      cell.setAttribute('role', 'button');
      cell.setAttribute('aria-label', c.name);
      const snap = this._snaps[i];
      cell.innerHTML = `<img class="prev${snap ? ' ok' : ''}" alt="" ${snap ? `src="${esc(snap.url)}"` : ''}><div class="pic"></div>
        <span class="cpriv"><ha-icon icon="mdi:eye-off"></ha-icon>${esc(this._t('privacy'))}</span>
        <span class="cl"><span class="dot"></span>${esc(c.name)}<span class="cb"></span><span class="cst" hidden></span></span>`;
      if (liveEls[i]) { cell.querySelector('.pic').appendChild(liveEls[i]); this._cellState(cell, 'connecting'); }
      cell.querySelector('.cst').onclick = (e) => { if (cell.dataset.st !== 'stalled') return; e.stopPropagation(); this._reconnect(i); };
      const pv = cell.querySelector('.prev');
      pv.addEventListener('load', () => this._natSize(i, pv.naturalWidth, pv.naturalHeight));
      // Erster Tipp wählt die Kachel (Tasten wirken auf sie), ein weiterer Tipp auf die gewählte öffnet sie gross
      cell.onclick = () => { if (i === this._idx) { this._setGrid(false); this._rebuildCamera(); } else this._gridSelect(i); };
      cell.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); cell.onclick(); } };
      grid.appendChild(cell);
    });
    this._update();
  },

  /* Schnappschuss einmalig laden (statt ständig neu abzufragen) – weckt die Akkukamera nur bei Bedarf */
  _loadSnap(i, force) {
    const cam = this._cams[i];
    if (!cam || !this._hass) return;
    if (this._snaps[i] && !force) return;
    // Privatsphäre-Modus: die Kamera liefert kein Bild (sonst Fehler 500 und Wartezeit)
    if (this._privBlocked(cam)) return;
    const snapId = this._st(this._e('snap', cam)) ? this._e('snap', cam) : this._e('cam_sd', cam);
    const s = this._st(snapId);
    if (!s || !s.attributes.entity_picture) return;
    const base = this._hass.hassUrl(s.attributes.entity_picture);
    this._snaps[i] = { url: `${base}${base.includes('?') ? '&' : '?'}t=${Date.now()}`, time: new Date() };
    if (i === this._idx) this.$('prev').src = this._snaps[i].url;
    const cell = this.$('grid').querySelector(`.cell[data-i="${i}"] .prev`);
    if (cell) { cell.src = this._snaps[i].url; cell.classList.add('ok'); }
  },

  /* ---------- Zweites Objektiv ---------- */
  /* Wohin der Objektiv-Pfeil im Bild wechselt: zur Kachel des anderen Objektivs desselben Geräts (lens),
     sonst zwischen der Stufe „Tele“/„2. Objektiv“ und der zuletzt gewählten Stufe des ersten Objektivs */
  _lensAlt() {
    if (this._grid || this._foreign()) return null;
    // In der Wiedergabe (Modus „Aufnahmen“ oder Panel mit laufendem Clip) wechselt der Pfeil zu den Aufnahmen
    // des anderen Objektivs, zur selben Uhrzeit
    // (auch während ein vorheriger Wechsel noch lädt: _spotPending)
    const play = this._mode === 'play' || !!this._playing || !!this._spotPending;
    if (!play && this._mode !== 'live') return null;
    // Clip läuft, aber die Seitenleiste zeigt keine Ereignisse (z. B. Einstellungen): nichts, wohin der Pfeil springen könnte
    if (play && !this._eventsShown()) return null;
    const c = this._cam, key = this._devKey(c);
    const other = this._cams.findIndex((x, j) => j !== this._idx && this._devKey(x) === key && (x.lens || 0) !== (c.lens || 0));
    if (other >= 0) return { idx: other };
    // Kamera mit Startobjektiv (lens): zwischen diesem und dem ersten Objektiv wechseln
    if (c.lens) return { flip: true };
    // Wiedergabe: Stufe „2. Objektiv“ der Aufnahmen (Ordner bzw. Eintrag des zweiten Objektivs)
    if (play) {
      if (!this._res || !this._res.tele) return null;
      if (this._playQ !== 'tele') return { pq: 'tele' };
      return { pq: this._lensBackPQ && this._lensBackPQ !== 'tele' ? this._lensBackPQ : (this._res.low ? 'low' : 'high') };
    }
    const avail = this._qAvail();
    if (!avail.includes('tele')) return null;
    if (this._quality !== 'tele') return { q: 'tele' };
    const back = this._lensBackQ && avail.includes(this._lensBackQ) ? this._lensBackQ : avail.find((q) => q !== 'tele');
    return back ? { q: back } : null;
  },

  _toggleLens() {
    const a = this._lensAlt();
    if (!a) return;
    // Wiedergabe: nach dem Wechsel am selben Tag und zur selben Uhrzeit weiterspielen
    if (a.pq) { if (a.pq === 'tele') this._lensBackPQ = this._playQ; this._setPlayQ(a.pq, false); return; }
    if (this._mode === 'play' || this._playing || this._spotPending) this._resumeNext = this._playbackSpot();
    if (a.idx !== undefined) { this._select(a.idx); return; }
    if (a.flip) {
      const c = this._cam, cur = c._lensNow !== undefined ? c._lensNow : c.lens;
      c._lensNow = cur === c.lens ? 0 : c.lens;
      this._rebuildCamera();
      return;
    }
    if (a.q === 'tele') this._lensBackQ = this._quality;
    this._setQuality(a.q);
  },

  /* ---------- Live ---------- */
  /* Live-Limit in Sekunden (0 = keins): pro Kamera (live_timeout bei der Kamera), sonst das der Karte.
     Im Raster gilt das kürzeste Limit der Kameras, damit Akku-Kameras nicht länger laufen als gewollt. */
  _liveTimeout() {
    const of = (c) => { const v = c && c.live_timeout !== undefined && c.live_timeout !== '' ? +c.live_timeout : +this._config.live_timeout; return v > 0 ? v : 0; };
    if (!this._grid) return of(this._cam);
    const lim = this._cams.filter((_, i) => this._inGrid(i)).map(of).filter((v) => v > 0);
    return lim.length ? Math.min(...lim) : 0;
  },

  /* live_timeout_mode: 'fixed' (Standard) zählt ab dem Start des Livebilds, 'idle' ab der letzten Bedienung der Karte */
  _idleMode() { return this._config.live_timeout_mode === 'idle'; },

  /* Einmal pro Karte: Tippen, Klicken, Tasten, Scrollen/Zoomen irgendwo in der Karte schiebt im Modus idle das Ende hinaus.
     Die Ereignisse sind composed und kommen aus dem Shadow-DOM beim Host an; das Ende wird nur nach hinten verschoben. */
  _bindIdle() {
    if (this._idleBound) return;
    this._idleBound = true;
    const bump = () => {
      if (!this._idleMode() || !this._live || !this._liveEnds) return;
      const t = this._liveTimeout();
      if (!(t > 0)) return;
      const next = Date.now() + t * 1000;
      if (next > this._liveEnds) { this._liveEnds = next; this._updateTimer(); }
    };
    for (const ev of ['pointerdown', 'touchstart', 'keydown', 'wheel']) this.addEventListener(ev, bump, { capture: true, passive: true });
  },

  _startLive() {
    // Einzelansicht einer Kamera im Privatsphäre-Modus: kein Stream (der Hinweis im Bild bietet das Ausschalten an)
    if (!this._grid && this._privBlocked()) { this._linkLive = false; if (this._live) this._stopLive(true); this._update(); return; }
    this._linkLive = false;
    if (this._linkTalk) { this._linkTalk = false; setTimeout(() => this._talkWhenReady(), 0); }
    if (this._playing) this._stopPlayback(true);
    this._live = true;
    const t = this._liveTimeout();
    this._liveEnds = t > 0 ? Date.now() + t * 1000 : 0;
    this._bindIdle();
    clearInterval(this._tick);
    if (this._liveEnds) {
      this._tick = setInterval(() => {
        // Beim Gegensprechen läuft das Livebild nicht ab: mindestens 60 s Rest, im Modus idle so viel wie das Live-Limit
        const keep = this._idleMode() ? this._liveTimeout() * 1000 : 60000;
        if (this._mic !== 'off' && keep > 0 && this._liveEnds - Date.now() < keep) this._liveEnds = Date.now() + keep;
        if (Date.now() >= this._liveEnds) { this._expired = true; this._stopLive(); }
        else this._updateTimer();
      }, 1000);
    }
    this._makePic();
    this._update();
  },

  /* ---------- Zustand des Livebilds (LIVE nur, wenn das Video wirklich läuft) ----------
     'connecting': noch kein Bild; 'live': das Video läuft weiter; 'stalled': seit STALL_MS kein Fortschritt */
  _liveState(el) {
    if (!el) return 'connecting';
    if (el.tagName === 'IMG') return el.naturalWidth > 0 ? 'live' : 'connecting';
    // Auch im eigenen Shadow-DOM des Elements suchen (Player bzw. Bildentitäts-Karte)
    const find = (sel) => (el.shadowRoot && deepFind(el.shadowRoot, sel)) || deepFind(el, sel);
    const s = el.tagName === 'HA-CAMERA-STREAM' ? el : find('ha-camera-stream');
    const v = (s && 'videoElement' in s && s.videoElement) || find('video');
    if (!v) { const img = find('img'); return img && img.naturalWidth > 0 ? 'live' : 'connecting'; }
    this._prog = this._prog || new WeakMap();
    const now = Date.now(), ct = v.currentTime;
    let p = this._prog.get(el);
    // Neues Video-Element (z. B. nach Neuverbinden im Player): von vorne beginnen
    if (!p || p.v !== v) { p = { v, ct, at: 0 }; this._prog.set(el, p); return 'connecting'; }
    if (ct !== p.ct && v.readyState >= 2) { p.ct = ct; p.at = now; return 'live'; }
    if (!p.at) return 'connecting';
    return now - p.at > STALL_MS ? 'stalled' : 'live';
  },

  /* Jede Sekunde prüfen; geändert wird nur, was sich ändert (Abzeichen bzw. Hinweis in der Rasterkachel) */
  _watchLive() {
    clearInterval(this._healthT);
    if (!this._live) return;
    this._healthT = setInterval(() => this._checkLive(), 1000);
  },

  _checkLive() {
    if (!this._live || !this.$) return;
    if (this._grid) {
      this.$('grid').querySelectorAll('.cell').forEach((cell) => {
        const i = +cell.dataset.i, st = this._pics[i] ? this._liveState(this._pics[i]) : null;
        this._cellState(cell, st);
      });
      return;
    }
    const st = this._liveState(this._pics[0]);
    if (st !== this._lvState) { this._lvState = st; this._update(); }
  },

  _cellState(cell, st) {
    if (cell.dataset.st === (st || '')) return;
    cell.dataset.st = st || '';
    const box = cell.querySelector('.cst');
    if (!box) return;
    box.hidden = !st || st === 'live';
    box.innerHTML = st === 'stalled' ? `<ha-icon icon="mdi:refresh"></ha-icon>${esc(this._t('live_stalled'))}`
      : st === 'connecting' ? esc(this._t('live_connecting')) : '';
    box.title = st === 'stalled' ? this._t('live_reconnect') : '';
    box.classList.toggle('act', st === 'stalled');
  },

  /* Stehengebliebenes Livebild neu verbinden (Abzeichen bzw. Hinweis in der Kachel antippen) */
  _reconnect(i) {
    if (!this._live) return;
    if (this._grid) {
      const cell = this.$('grid').querySelector(`.cell[data-i="${i}"]`);
      if (cell) this._cellState(cell, 'connecting');
      this._swapCell(i);
    } else this._makePic();
    this._update();
  },

  _stopLive(silent) {
    clearInterval(this._tick);
    clearInterval(this._healthT);
    if (!this._live) return;
    this._live = false;
    this._makePic();
    // Kamera ist gerade wach: aktuelles Bild als Vorschau übernehmen
    if (this._grid) this._cams.forEach((_, i) => this._loadSnap(i, true));
    else this._loadSnap(this._idx, true);
    if (!silent) this._update();
  },

  /* Vollbild: Fullscreen-API (auch mit webkit-Präfix). Das iPhone kennt sie nur für Video-Elemente:
     dort das Video des Livebilds bzw. der Wiedergabe im iOS-Player, sonst die Bildfläche über den ganzen Bildschirm */
  _fullscreen() {
    const el = this.$('stage'), doc = document;
    if (!this._fsListen) { this._fsListen = () => this._update(); ['fullscreenchange', 'webkitfullscreenchange'].forEach((t) => doc.addEventListener(t, this._fsListen)); }
    if (doc.fullscreenElement || doc.webkitFullscreenElement) { (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc); return; }
    if (this._pseudoFs) { this._setPseudoFs(false); return; }
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) {
      try { const p = req.call(el); if (p && p.catch) p.catch(() => this._fsFallback()); } catch (_) { this._fsFallback(); }
      return;
    }
    this._fsFallback();
  },

  _fsFallback() {
    const v = this._playing ? this._vid() : this._liveVideo() || findVideo(this.$('pic'));
    // Fischauge: der iOS-Player würde das runde Originalbild zeigen
    if (!this._feStage() && v && v.webkitEnterFullscreen && v.readyState > 0) {
      try { v.webkitEnterFullscreen(); return; } catch (_) { /* weiter mit der Bildfläche */ }
    }
    this._setPseudoFs(true);
  },

  /* Bildfläche über den ganzen Bildschirm (ohne Fullscreen-API); Steuerung im Bild bleibt erhalten */
  /* Bildfläche über den ganzen Bildschirm. Wo möglich in der obersten Ebene (Popover): dort stören weder
     Container mit transform/filter noch die Kopfleiste. Escape beendet; die Seite dahinter scrollt nicht. */
  _setPseudoFs(on) {
    on = !!on;
    if (on === !!this._pseudoFs) return;
    this._pseudoFs = on;
    const st = this.$ && this.$('stage');
    if (st) {
      st.classList.toggle('pseudofs', on);
      if (typeof st.showPopover === 'function') {
        try {
          if (on) { st.setAttribute('popover', 'manual'); st.showPopover(); } else { if (st.matches(':popover-open')) st.hidePopover(); st.removeAttribute('popover'); }
        } catch (_) { st.removeAttribute('popover'); /* ohne Popover: nur CSS (sonst bliebe die Bühne unsichtbar) */ }
      }
    }
    const root = document.documentElement;
    if (on) {
      this._fsOverflow = root.style.overflow;
      root.style.overflow = 'hidden';
      this._fsKey = (e) => { if (e.key === 'Escape') this._setPseudoFs(false); };
      document.addEventListener('keydown', this._fsKey);
    } else {
      root.style.overflow = this._fsOverflow || '';
      if (this._fsKey) document.removeEventListener('keydown', this._fsKey);
      this._fsKey = null;
    }
    if (this.$) this._update();
  },

  /* Beim Abhängen der Karte: Vollbild-Ersatz beenden und Listener am Dokument entfernen */
  _fsCleanup() {
    this._setPseudoFs(false);
    if (this._fsListen) ['fullscreenchange', 'webkitfullscreenchange'].forEach((t) => document.removeEventListener(t, this._fsListen));
    this._fsListen = null;
  },

  /* ---------- Bild im Bild ----------
     Ab Home Assistant 2026.12 öffnet der Player jeden Stream (auch MJPEG) im Bild-im-Bild-Fenster;
     sonst das Video selbst, wo der Browser es kann. */
  _pipAvailable() {
    if (!this._live || this._grid || this._playing || !document.pictureInPictureEnabled) return false;
    const s = deepFind(this.$('pic'), 'ha-camera-stream');
    return !!(s && (typeof s.requestPictureInPicture === 'function' || this._liveVideo()));
  },

  async _pip() {
    try {
      if (document.pictureInPictureElement) { await document.exitPictureInPicture(); return; }
      const s = deepFind(this.$('pic'), 'ha-camera-stream');
      if (s && typeof s.requestPictureInPicture === 'function') await s.requestPictureInPicture();
      else { const v = this._liveVideo(); if (v) await v.requestPictureInPicture(); }
    } catch (e) {
      this._toast({ text: `${this._t('pip_failed')}${e && e.message ? `: ${e.message}` : ''}`, color: '#636366', icon: 'mdi:picture-in-picture-bottom-right', wrap: true });
    }
  },

  /* ---------- Digitaler Zoom ---------- */
  _setupZoom() {
    const stage = this.$('stage'), media = this.$('media');
    const pts = new Map();
    let pinch = null, pan = null, tap = 0, moved = false, swipe = null;
    const rect = () => stage.getBoundingClientRect();
    const scale = () => (this._feStage() ? this._feView().zoom : this._zoom.s);
    const zoomAt = (s, px, py) => {
      if (this._feStage()) { this._feSet({ zoom: s }); return; }
      const z = this._zoom;
      delete z.cx; delete z.cy; // ab jetzt von Hand gezoomt
      s = Math.min(5, Math.max(1, s));
      z.x = px - (px - z.x) * (s / z.s);
      z.y = py - (py - z.y) * (s / z.s);
      z.s = s;
      this._applyZoom();
    };
    stage.addEventListener('pointerdown', (e) => {
      // Buttons und die Video-Bedienleiste unten nicht für Zoom/Verschieben abfangen
      if (this._grid || e.target.closest('button, #badge.act') || (this._playing && e.clientY > rect().bottom - 56)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = false;
      // Wischen in der Wiedergabe: ein Finger, nicht gezoomt; beim Fischauge verschiebt Ziehen den Blick
      swipe = pts.size === 1 && this._playing && this._zoom.s === 1 && !this._feStage() && e.pointerType !== 'mouse' ? { x: e.clientX, y: e.clientY, t: Date.now() } : null;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const r = rect();
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s: scale(), mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top };
        pan = null;
      } else if (this._feStage() || this._zoom.s > 1) {
        pan = { x: e.clientX, y: e.clientY, zx: this._zoom.x, zy: this._zoom.y };
        try { stage.setPointerCapture(e.pointerId); } catch (_) { /* ignorieren */ }
      }
    });
    stage.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      const p = pts.get(e.pointerId);
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) moved = true;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        zoomAt(pinch.s * (d / pinch.d), pinch.mx, pinch.my);
      } else if (pan && this._feStage()) {
        this._feDrag(e.clientX - pan.x, e.clientY - pan.y);
        pan.x = e.clientX; pan.y = e.clientY;
      } else if (pan) {
        delete this._zoom.cx; delete this._zoom.cy;
        this._zoom.x = pan.zx + (e.clientX - pan.x);
        this._zoom.y = pan.zy + (e.clientY - pan.y);
        this._applyZoom();
      }
    });
    const up = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size) swipe = null; // zweiter Finger: Zoomen, kein Wischen
      if (!pts.size) {
        pan = null;
        // Waagrecht gewischt (deutlich, nicht zu langsam): nach links die neuere, nach rechts die ältere Aufnahme
        if (swipe && e.type === 'pointerup') {
          const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
          if (Math.abs(dx) >= 50 && Math.abs(dx) > 1.5 * Math.abs(dy) && Date.now() - swipe.t < 800 && this._playing) {
            swipe = null; tap = 0;
            if (dx < 0) this._playNewer(); else this._playOlder();
            return;
          }
        }
        swipe = null;
        if (!moved) {
          const now = Date.now();
          if (now - tap < 320) {
            const r = rect();
            if (this._feStage()) this._feTap(e.clientX - r.left, e.clientY - r.top);
            else if (this._zoom.s > 1) this._unzoom(); else zoomAt(2.5, e.clientX - r.left, e.clientY - r.top);
            tap = 0;
          } else tap = now;
        }
      }
    };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', (e) => {
      if (this._grid || (!e.ctrlKey && !this._zoomed())) return;
      e.preventDefault();
      const r = rect();
      zoomAt(scale() * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
  },

  /* Weicht der Ausschnitt vom ganzen Bild bzw. beim Fischauge von der Startansicht ab? */
  _zoomed() { return this._feStage() ? !!this._cam.feView : this._zoom.s > 1; },

  _applyZoom() {
    const z = this._zoom, stage = this.$('stage');
    const w = stage.clientWidth, h = stage.clientHeight;
    // Voreingestellter Ausschnitt der Kamera: Mittelpunkt in Prozent des Bildes, auch nach Grössenänderung
    if (z.cx !== undefined && w) { z.x = w / 2 - w * z.s * z.cx / 100; z.y = h / 2 - h * z.s * z.cy / 100; }
    if (z.s <= 1.001) { z.s = 1; z.x = 0; z.y = 0; }
    z.x = Math.min(0, Math.max(w - w * z.s, z.x));
    z.y = Math.min(0, Math.max(h - h * z.s, z.y));
    // Entzerrtes Fischauge: gezoomt wird im Blick, nicht die Bildfläche
    const fe = this._feStage(), on = this._zoomed();
    this.$('media').style.transform = fe || !on ? '' : `translate(${z.x}px, ${z.y}px) scale(${z.s})`;
    stage.classList.toggle('zoomed', fe || on);
    const zp = this.$('zoompill');
    zp.textContent = on ? `${(fe ? this._feView().zoom : z.s).toFixed(1)}×` : '';
    zp.style.display = on ? '' : 'none';
    this.$('unzoom').style.display = on ? '' : 'none';
  },

  /* Ausgangsbild: voreingestellter Zoom der Kamera (Optionen zoom, zoom_x, zoom_y), sonst das ganze Bild */
  _defaultZoom(cam = this._cam) {
    const s = Math.min(4, Math.max(1, +(cam && cam.zoom) || 1));
    if (s <= 1) return { s: 1, x: 0, y: 0 };
    const pct = (v) => Math.min(100, Math.max(0, v === undefined || v === '' || isNaN(+v) ? 50 : +v));
    return { s, x: 0, y: 0, cx: pct(cam.zoom_x), cy: pct(cam.zoom_y) };
  },

  _resetZoom() { this._zoom = this._defaultZoom(); if (this._built) this._applyZoom(); },

  /* Herauszoomen: zurück zum voreingestellten Ausschnitt; ist er schon gezeigt, das ganze Bild */
  _unzoom() {
    if (this._feStage()) { this._feSet(); return; }
    const d = this._defaultZoom(), z = this._zoom;
    const atDefault = d.s > 1 && z.cx !== undefined && Math.abs(z.s - d.s) < 0.01;
    this._zoom = atDefault ? { s: 1, x: 0, y: 0 } : d;
    if (this._built) this._applyZoom();
  },

  _openLink(url, download) {
    const a = document.createElement('a');
    a.href = url; a.target = '_blank'; a.rel = 'noreferrer';
    if (download) a.download = download;
    a.style.display = 'none';
    this.shadowRoot.appendChild(a);
    a.click();
    a.remove();
  },

  _stamp() { return new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-'); },

  _snapshot() {
    const want = this._qEntity(this._quality);
    const id = this._st(want) ? want : this._e('cam_sd');
    const s = this._st(id);
    if (!s) return;
    this._openLink(this._hass.hassUrl(`/api/camera_proxy/${id}?token=${s.attributes.access_token}`), `${this._cam.name}_${this._stamp()}.jpg`);
  },
};
