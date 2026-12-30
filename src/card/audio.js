/* Ton des Livebilds und Gegensprechen (Zwei-Wege-Audio) – Methoden der Klasse ReolinkAppCard */
import { REOLINK_CHROME, REOLINK_COMPANION } from '../constants.js';
import { SND_EVENTS, deepFind, esc } from '../util.js';

export default {
  /* Gegensprechen einschalten, sobald bekannt ist, ob es geht (Abfrage bei Home Assistant läuft evtl. noch) */
  async _talkWhenReady() {
    for (let n = 0; n < 40; n++) {
      if (!this._live || this._mic !== 'off') return;
      if (this._talkReason() !== 'wait') { this._toggleTalk(); return; }
      await new Promise((r) => setTimeout(r, 250));
    }
  },

  /* ---------- Ton des Livebilds ----------
     Die picture-entity-Karte startet den Stream immer stumm, und der WebRTC-Player lässt die Tonspur dann ganz weg.
     Zum Einschalten wird der Player deshalb ohne Stummschaltung neu verbunden. */
  async _applySound() {
    const tok = (this._sndTok = Symbol());
    // Browser spielen Ton erst nach einer Interaktion mit der Seite ab, sonst bliebe das Livebild schwarz
    const ua = navigator.userActivation;
    if (this._sound && ua && !ua.hasBeenActive) {
      if (!this._sndWait) {
        // Auf Touchgeräten zählt erst das Loslassen als Interaktion, darum auf pointerup/click/keydown warten
        this._sndWait = () => { this._sndStopWait(); setTimeout(() => { if (this._sound) this._applySound(); }, 0); };
        SND_EVENTS.forEach((t) => window.addEventListener(t, this._sndWait, true));
      }
      return;
    }
    for (let n = 0; n < 100; n++) {
      if (tok !== this._sndTok || !this._live || this._grid) return;
      const s = deepFind(this.$('pic'), 'ha-camera-stream');
      if (s) {
        const want = !this._sound;
        if (s.muted === want) return;
        s.muted = want;
        const p = s.shadowRoot && s.shadowRoot.querySelector('ha-web-rtc-player');
        // Nur beim Einschalten neu verbinden, und nur wenn der Player schon ohne Ton verbunden ist.
        // Ab Home Assistant 2026.12 hat der Player die Tonspur immer (erkennbar an videoElement): kein Neuaufbau nötig.
        if (!want && p && p.entityid && !('videoElement' in p)) {
          const talking = this._mic !== 'off' && !this._appSession && !this._talkStarting;
          await s.updateComplete;
          const id = p.entityid;
          p.entityid = undefined;
          await p.updateComplete;
          p.entityid = id;
          if (talking) { this._setMic('off'); setTimeout(() => this._toggleTalk(), 300); }
        }
        return;
      }
      // Anfangs schnell nachsehen, damit der Player möglichst gleich mit Ton startet statt neu zu verbinden
      await new Promise((r) => setTimeout(r, n < 40 ? 25 : 200));
    }
  },

  _sndStopWait() {
    if (!this._sndWait) return;
    SND_EVENTS.forEach((t) => window.removeEventListener(t, this._sndWait, true));
    this._sndWait = null;
  },

  /* ---------- Gegensprechen über Home Assistant (Zwei-Wege-Audio, Labs-Funktion ab 2026.11) ----------
     Das Livebild läuft über den WebRTC-Player von Home Assistant; die Karte schaltet dort nur das Mikrofon zu.
     Ohne HTTPS sperren Browser das Mikrofon. Die Companion-App kann es dann selbst senden, sofern sie das unterstützt. */
  get _talkEnt() { const w = this._qEntity(this._quality); return this._st(w) ? w : this._e('cam_sd'); },

  get _appMic() {
    const ext = this._hass && this._hass.auth && this._hass.auth.external;
    return !window.isSecureContext && !!(ext && ext.config && ext.config.webrtc && ext.config.webrtc.hasCameraMicrophoneStream);
  },

  _talkLegacy() { return !!(this._cam.talk_url || this._config.talk_url); },

  /* Option talk_app (Karte oder pro Kamera): Der Hörer öffnet immer die Reolink-App, z. B. bei Akku-Kameras am Home Hub,
     bei denen Home Assistant Zwei-Wege-Audio meldet, der Ton aber nicht an der Kamera ankommt */
  _talkApp(cam = this._cam) { const v = cam && cam.talk_app !== undefined ? cam.talk_app : this._config.talk_app; return v === true; },

  /* Kann die Kamera Zwei-Wege-Audio und WebRTC? (undefined = wird noch abgefragt; Antwort 1 Minute zwischengespeichert)
     Wie das Kamerafenster von Home Assistant zählt die Fähigkeit der Kamera, nicht welcher Player gerade sichtbar ist:
     solange WebRTC noch lädt, zeigt Home Assistant HLS an und schaltet das Mikrofon trotzdem auf den WebRTC-Player. */
  _talkCaps(ent) {
    if (!ent || !this._hass || !this._hass.callWS) return { twa: false, webrtc: false };
    const c = this._twa[ent];
    if (c && (c.p || Date.now() - c.t < 60000)) return c.v;
    this._twa[ent] = { v: c ? c.v : undefined, p: true };
    this._hass.callWS({ type: 'camera/capabilities', entity_id: ent })
      .then((r) => ({ twa: !!(r && r.two_way_audio), webrtc: !r || !Array.isArray(r.frontend_stream_types) || r.frontend_stream_types.includes('web_rtc') }),
        () => ({ twa: false, webrtc: false }))
      .then((v) => { this._twa[ent] = { v, t: Date.now() }; if (!c || !c.v || c.v.twa !== v.twa || c.v.webrtc !== v.webrtc) this._update(); });
    return c ? c.v : undefined;
  },

  /* ---------- Gegensprechen vorbereiten (Option talk_prepare) ----------
     Home Assistant baut beim ersten Sprechen die ganze Verbindung neu auf (über go2rtc, ffmpeg und den Hub bis zur
     Kamera); das dauert bei Reolink oft viele Sekunden. Steht die Verbindung schon mit einem Sprechkanal, setzt der
     Player das Mikrofon dagegen nur noch ein. Die Karte öffnet das Livebild darum mit einem stummen Sprechkanal:
     ohne Mikrofon, ohne Rückfrage im Browser und nur, solange das Livebild läuft.
     Nutzt eine interne Funktion des Players von Home Assistant; fehlt sie, bleibt alles wie ohne die Option. */
  _talkPrepWanted(cam = this._cam) {
    const v = cam && cam.talk_prepare !== undefined ? cam.talk_prepare : this._config.talk_prepare;
    return v === true && !this._appMic && window.isSecureContext && typeof RTCPeerConnection !== 'undefined';
  },

  /* Nur bei Kameras mit Zwei-Wege-Audio und WebRTC (Antwort von Home Assistant max. 1,5 s abwarten) */
  async _talkPrepOk(ent) {
    for (let n = 0; n < 15; n++) {
      const c = this._talkCaps(ent);
      if (c !== undefined) return c.twa && c.webrtc;
      await new Promise((r) => setTimeout(r, 100));
    }
    return false;
  },

  _talkPrep(stream) {
    stream.__racPrep = true;
    customElements.whenDefined('ha-web-rtc-player').then((P) => {
      const proto = P && P.prototype;
      if (!proto || proto.__racPrepPatched || typeof proto._startWebRtc !== 'function') return;
      const orig = proto._startWebRtc;
      proto.__racPrepPatched = true;
      proto._startWebRtc = async function startWebRtc(track, ...rest) {
        const root = this.getRootNode && this.getRootNode();
        const host = root && root.host;
        if (track || !host || !host.__racPrep || typeof AudioContext === 'undefined') return orig.call(this, track, ...rest);
        let silent;
        try {
          const ac = new AudioContext();
          silent = ac.createMediaStreamDestination().stream.getAudioTracks()[0];
          ac.close().catch(() => {});
        } catch (_) { return orig.call(this, track, ...rest); }
        this.__racPrepping = true;
        try {
          await orig.call(this, silent, ...rest);
        } finally {
          // Sprechkanal leer lassen: nichts wird gesendet, der Player meldet das Mikrofon als aus
          if (this._localReturnAudioTrack === silent) {
            this._localReturnAudioTrack = undefined;
            this._microphoneConnecting = false;
          }
          silent.stop();
          if (this._microphoneSender) this._microphoneSender.replaceTrack(null).catch(() => {});
          this.__racPrepping = false;
          if (typeof this._fireMicrophoneChanged === 'function') this._fireMicrophoneChanged();
        }
      };
    });
  },

  /* Warum Gegensprechen gerade nicht geht – null heisst: bereit */
  /* Anderer Stream derselben Kamera, über den Gegensprechen geht, wenn der gewählte es nicht kann
     (z. B. nur „Flüssig“ hat Zwei-Wege-Audio). undefined = wird noch abgefragt, null = keiner */
  _talkAlt() {
    let pending = false;
    for (const q of this._qAvail()) {
      const ent = this._qEntity(q);
      if (ent === this._talkEnt) continue;
      const c = this._talkCaps(ent);
      if (c === undefined) { pending = true; continue; }
      if (c.twa && c.webrtc) return q;
    }
    return pending ? undefined : null;
  },

  /* Fähigkeiten frisch bei Home Assistant abfragen (für „Gegensprechen prüfen“, max. 3 s) */
  async _capsNow(ent) {
    const c = this._twa[ent];
    if (c && !c.p) delete this._twa[ent];
    for (let n = 0; n < 30; n++) {
      const v = this._talkCaps(ent);
      if (v !== undefined) return v;
      await new Promise((r) => setTimeout(r, 100));
    }
    return { twa: false, webrtc: false };
  },

  /* „Gegensprechen prüfen“: zeigt, was für das Gegensprechen fehlt (HTTPS, Mikrofon, Streams mit Zwei-Wege-Audio) */
  async _checkTalk() {
    const t = (k, v) => this._t(k, v), rows = [], add = (ok, text) => rows.push([ok, text]);
    const app = !!this._appMic;
    if (this._talkApp()) add(null, t('chk_app'));
    if (this._snapOnly()) add(false, t('talk_na_nostream'));
    else {
      // Verbindung: HTTPS (Browser bzw. Ansicht der App stellt das Mikrofon), HTTP in der Companion-App (die App sendet es
      // selbst, sofern sie es kann) oder HTTP im Browser (geht nicht)
      const inApp = !!(this._hass && this._hass.auth && this._hass.auth.external);
      if (window.isSecureContext) add(true, t('chk_https_ok'));
      else if (app) add(true, t('chk_http_app'));
      else add(false, t(inApp ? 'chk_http_oldapp' : 'chk_http_browser'));
      add(null, t(app ? 'chk_how_app' : this._ptt ? 'chk_how_ptt' : 'chk_how_open'));
      let perm = 'unknown';
      if (!app) { try { perm = (await navigator.permissions.query({ name: 'microphone' })).state || 'unknown'; } catch (_) { /* nicht unterstützt */ } }
      if (!['granted', 'prompt', 'denied'].includes(perm)) perm = 'unknown';
      add(app || perm === 'granted' ? true : perm === 'denied' ? false : null, t(app ? 'chk_mic_app' : `chk_mic_${perm}`));
      const qs = this._qAvail();
      const list = qs.length ? qs.map((q) => [this._qLabel(q), this._qEntity(q)]) : [[this._cam.name, this._talkEnt]];
      let any = false;
      for (const [name, ent] of list) {
        const c = await this._capsNow(ent);
        if (c.twa && c.webrtc) any = true;
        add(c.twa && c.webrtc, `${esc(name)}: ${t('chk_twa')} ${c.twa ? '✓' : '✗'} · WebRTC ${c.webrtc ? '✓' : '✗'}`);
      }
      if (!any) add(false, t('talk_na_feature'));
      else {
        const why = this._talkReason();
        if (why === 'switch') add(true, t('talk_via', { q: this._qLabel(this._talkAlt()) }));
        else if (!why) add(true, t('chk_ready'));
      }
    }
    const icon = (ok) => (ok === true ? 'mdi:check-circle' : ok === false ? 'mdi:close-circle' : 'mdi:information');
    const cls = (ok) => (ok === true ? 'ok' : ok === false ? 'bad' : 'meh');
    this._info(`<b>${esc(t('talk_check'))}</b><ul class="chk">${rows.map(([ok, x]) => `<li class="${cls(ok)}"><ha-icon icon="${icon(ok)}"></ha-icon><span>${x}</span></li>`).join('')}</ul>`);
    return rows;
  },

  _talkReason() {
    if (this._snapOnly()) return 'nostream';
    const caps = this._talkCaps(this._talkEnt);
    if (caps === undefined) return 'wait';
    if (!caps.twa) {
      const alt = this._talkAlt();
      if (alt === undefined) return 'wait';
      if (alt) return 'switch';
      return 'feature';
    }
    if (!window.isSecureContext && !this._appMic) return 'https';
    if (!caps.webrtc) return 'webrtc';
    return null;
  },

  async _toggleTalk() {
    if (this._mic !== 'off') { this._hangUp(); return; }
    if (this._talkApp()) { this._talk(); return; }
    let why = this._talkReason();
    // Gewählter Stream ohne Zwei-Wege-Audio, ein anderer der Kamera kann es: für das Gespräch dorthin wechseln
    if (why === 'switch') {
      const q = this._talkAlt();
      this._quality = q;
      this._expired = false;
      const pic = this._live ? this._makePic() : null;
      if (!pic) this._startLive();
      this._talkQ = q; // nach _makePic setzen: dessen _micReset löscht es sonst gleich wieder
      this._toast({ text: this._t('talk_via', { q: this._qLabel(q) }), color: '#636366', icon: 'mdi:phone', wrap: true });
      this._update();
      // Erst den neuen Player abwarten, sonst würde das Mikrofon noch am alten Stream eingeschaltet
      if (pic) await pic;
      why = null;
    }
    if (why) {
      if (why !== 'wait') this._toast({ text: this._t(`talk_na_${why}`), color: '#636366', icon: 'mdi:phone-off', wrap: true });
      return;
    }
    // Gespräch mit Ton: den Ton der Kamera einschalten, beim Auflegen wieder wie vorher
    if (!this._sound) { this._sound = true; this._talkSoundOn = true; }
    // Erst das Livebild starten (ersetzt den Player), dann das Mikrofon zuschalten
    if (!this._live) { this._expired = false; this._startLive(); }
    // Gleich „verbindet“ zeigen (Hörer pulsiert), auch während der Ton noch eingeschaltet wird
    const req = ++this._micReq;
    this._setMic('connecting');
    if (this._appMic) { this._startAppMic(req); return; }
    this._talkStarting = true;
    try { await this._applySound(); } finally { this._talkStarting = false; }
    if (req !== this._micReq) return; // inzwischen abgebrochen
    const stream = await this._findStream(req);
    if (req !== this._micReq) return;
    if (!stream) {
      this._setMic('off');
      this._toast({ text: this._t('talk_failed'), color: '#636366', icon: 'mdi:phone-off', wrap: true });
      return;
    }
    this._micStream = stream;
    stream.toggleMicrophone();
  },

  /* Warten, bis der WebRTC-Player von Home Assistant im Livebild bereit ist (max. 15 s) */
  async _findStream(req) {
    for (let n = 0; n < 75; n++) {
      if (req !== this._micReq) return null;
      const s = deepFind(this.$('pic'), 'ha-camera-stream');
      if (s && typeof s.toggleMicrophone === 'function' && s.shadowRoot && s.shadowRoot.querySelector('ha-web-rtc-player')) return s;
      await new Promise((r) => setTimeout(r, 200));
    }
    return null;
  },

  async _startAppMic(req) {
    const ext = this._hass.auth.external;
    try {
      const r = await ext.sendMessage({ type: 'webrtc/stream/start', payload: { stream_type: 'microphone', entity_id: this._talkEnt } });
      if (req !== this._micReq) { ext.fireMessage({ type: 'webrtc/stream/stop', payload: { session_id: r.session_id } }); return; }
      this._appSession = r.session_id;
      this._setMic('on');
    } catch (e) {
      if (req !== this._micReq) return;
      this._setMic('off');
      this._toast({ text: `${this._t('talk_failed')}${e && e.message ? `: ${e.message}` : ''}`, color: '#636366', icon: 'mdi:phone-off', wrap: true });
    }
  },

  /* Die App hat die Mikrofon-Verbindung selbst beendet */
  _handleAppStop(e) {
    if (!this._appSession || !e.detail || e.detail.session_id !== this._appSession) return;
    this._appSession = null;
    this._setMic('off');
    if (e.detail.code && e.detail.code !== 'interrupted') {
      this._toast({ text: `${this._t('talk_failed')}${e.detail.message ? `: ${e.detail.message}` : ''}`, color: '#636366', icon: 'mdi:phone-off', wrap: true });
    }
  },

  _hangUp() {
    if (this._appSession || this._appMic) { this._micReset(); this._talkQBack(); return; }
    this._pttEnd();
    const s = this._micStream;
    this._micReq++;
    this._micStream = null;
    const p = s && s.isConnected && s.shadowRoot && s.shadowRoot.querySelector('ha-web-rtc-player');
    if (p && (p.microphoneState === 'on' || p.microphoneState === 'connecting')) s.toggleMicrophone();
    this._setMic('off');
    this._talkQBack();
  },

  /* Nach dem Gespräch zurück zur gewählten Qualität (falls für das Gespräch gewechselt wurde) */
  _talkQBack() {
    if (!this._talkQ) return;
    this._talkQ = null;
    if (this._ensureQ() && this._live) this._makePic();
    this._update();
  },

  /* Gegensprechen sofort beenden, z. B. wenn das Livebild stoppt oder die Kamera wechselt */
  _micReset() {
    this._micReq = (this._micReq || 0) + 1;
    this._talkQ = null;
    if (this._appSession) {
      try { this._hass.auth.external.fireMessage({ type: 'webrtc/stream/stop', payload: { session_id: this._appSession } }); } catch (_) { /* ignorieren */ }
      this._appSession = null;
    }
    this._pttEnd();
    this._micStream = null;
    if (this._mic && this._mic !== 'off') this._setMic('off');
  },

  /* ---------- Push-to-Talk (Option talk_mode, Standard ptt) ----------
     Während des Gesprächs ist das Mikrofon stumm; gedrückt halten zum Sprechen, loslassen zum Zuhören.
     Beim Sprechen ist der Ton der Kamera stumm: so kann sich nichts aufschaukeln (Rückkopplung). */
  /* Video des Livebilds: ab Home Assistant 2026.12 über videoElement, sonst im Player suchen */
  _liveVideo(root = this.$ && this.$('pic')) {
    const s = deepFind(root, 'ha-camera-stream');
    return (s && 'videoElement' in s ? s.videoElement : null) || deepFind(root, 'video');
  },

  get _ptt() { return this._config.talk_mode !== 'open' && !this._appSession && !this._appMic; },

  _pttSet(on) {
    this._pttDown = !!on;
    this._pttApply();
    if (this._built) this._update();
  },

  /* Mikrofon und Ton der Kamera passend zu „gedrückt“ bzw. „losgelassen“ schalten */
  _pttApply() {
    const s = this._micStream, tr = s && s.microphoneTrack;
    const speak = !this._ptt || !!this._pttDown;
    if (tr) tr.enabled = speak;
    const v = this._liveVideo();
    if (v && this._ptt) v.muted = speak || !this._sound;
  },

  /* Gespräch vorbei: Mikrofon wieder freigeben, Ton wie vorher (automatisch eingeschalteten Ton wieder aus) */
  _pttEnd() {
    this._pttDown = false;
    const v = this._liveVideo();
    if (v && this._ptt) v.muted = !this._sound;
    if (this._talkSoundOn) { this._talkSoundOn = false; this._sound = false; this._applySound(); }
  },

  _setMic(state) {
    if (state === 'denied') {
      this._toast({ text: this._t('talk_denied'), color: '#636366', icon: 'mdi:microphone-off', wrap: true });
      state = 'off';
    }
    const prev = this._mic;
    this._mic = state;
    if (state === 'on' && prev !== 'on') {
      this._pttApply();
      this._talkSince = Date.now();
      clearInterval(this._talkTick);
      this._talkTick = setInterval(() => this._talkLabel(), 1000);
      this._startMeter();
    } else if (state !== 'on') {
      clearInterval(this._talkTick);
      this._stopMeter();
    }
    if (this._built) this._update();
  },

  _talkLabel() {
    const l = this.$('talk-l');
    if (!l) return;
    if (this._mic === 'connecting') { l.textContent = this._t('talk_connecting'); return; }
    const sec = Math.max(0, Math.floor((Date.now() - (this._talkSince || Date.now())) / 1000));
    // Push-to-Talk: oben steht, was zu tun ist („Halten zum Sprechen“) bzw. dass gerade gesprochen wird
    const what = this._ptt ? this._t(this._pttDown ? 'ptt_speaking' : 'ptt_hold') : this._t('talking');
    l.textContent = `${what} · ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  },

  /* Pegelanzeige des eigenen Mikrofons */
  _startMeter() {
    this._stopMeter();
    const track = this._micStream && this._micStream.microphoneTrack;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!track || !AC) return;
    try {
      const ctx = new AC();
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      ctx.createMediaStreamSource(new MediaStream([track])).connect(an);
      const buf = new Uint8Array(an.fftSize);
      const loop = () => {
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) { const d = (buf[i] - 128) / 128; sum += d * d; }
        this.style.setProperty('--lvl', Math.min(1, Math.sqrt(sum / buf.length) * 5).toFixed(2));
        this._meterRaf = requestAnimationFrame(loop);
      };
      this._meterCtx = ctx;
      loop();
    } catch (_) { this._stopMeter(); }
  },

  _stopMeter() {
    cancelAnimationFrame(this._meterRaf);
    if (this._meterCtx) { this._meterCtx.close().catch(() => {}); this._meterCtx = null; }
    this.style.removeProperty('--lvl');
  },

  /* Alternativ (Option talk_url): Reolink-App öffnen. Reolink bietet keinen Deep-Link auf eine bestimmte Kamera */
  _talk() {
    const ua = navigator.userAgent;
    const android = /android/i.test(ua);
    const companion = android && (/Home ?Assistant/i.test(ua) || !!window.externalApp);
    const url = this._cam.talk_url || this._config.talk_url
      || (companion ? REOLINK_COMPANION : android ? REOLINK_CHROME : null);
    if (!url) { this._toast({ text: this._t('no_talk_url'), color: '#636366', icon: 'mdi:link-off', wrap: true }); return; }
    this._stopLive();
    this._openLink(url);
  },
};
