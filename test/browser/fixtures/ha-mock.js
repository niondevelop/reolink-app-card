/* Nachbildung der Teile von Home Assistant, die die Karte verwendet (nur für Tests).
   - ha-icon, ha-card: einfache Platzhalter
   - picture-entity → hui-image → ha-camera-stream → ha-web-rtc-player: verhält sich wie im echten Frontend
     (Stummschaltung, Neuverbinden, Mikrofon an/aus, Ereignisse microphone-changed / stream-type-changed / streams)
   - makeHass(): hass-Objekt mit Zuständen, Register, callService/callWS und Medienquelle
   Steuerung über window.__T (Optionen) und Aufzeichnung über window.__R (Aufrufe, Ereignisse). */
window.__T = window.__T || {};
window.__R = { calls: [], svc: [], ws: [], events: [], msgs: [], resolved: [], hls: [], toggles: 0, connects: 0, lastMuted: null };
const fire = (el, type, detail) => el.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));

customElements.define('ha-icon', class extends HTMLElement {});
/* wie in Home Assistant: Anzeige über :host, damit die Karte sie mit eigenem CSS überschreiben kann */
customElements.define('ha-card', class extends HTMLElement { constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = '<style>:host{display:block}</style><slot></slot>'; } });

customElements.define('ha-web-rtc-player', class extends HTMLElement {
  constructor() { super(); this.microphoneState = 'off'; this.muted = true; this._eid = undefined; this.updateComplete = Promise.resolve(true); this.attachShadow({ mode: 'open' }).innerHTML = '<video></video>';
    // Player ab Home Assistant 2026.12 (__T.newPlayer): öffentliches videoElement, Tonspur immer dabei
    if (window.__T.newPlayer) Object.defineProperty(this, 'videoElement', { get: () => this.shadowRoot.querySelector('video') });
  }
  get entityid() { return this._eid; }
  set entityid(v) {
    if (v === this._eid) return;
    // Neu verbinden beendet ein laufendes Mikrofon (wie der echte Player)
    if (this.microphoneState !== 'off') { this.microphoneState = 'off'; fire(this, 'microphone-changed', { state: 'off' }); }
    this._eid = v;
    if (v && window.__T.privatePlayer) this._startWebRtc();
    if (v) {
      window.__R.connects++;
      window.__R.lastMuted = this.muted;
      setTimeout(() => fire(this, 'streams', { hasVideo: true, hasAudio: !this.muted && window.__T.hasAudio !== false }), 30);
    }
  }
  /* Interne Funktionen wie im echten Player (nur mit __T.privatePlayer): Verbindung mit oder ohne Sprechkanal */
  async _startWebRtc(track) {
    (window.__R.starts = window.__R.starts || []).push(!!track);
    this._microphoneSender = undefined;
    if (track) { this._localReturnAudioTrack = track; this._microphoneConnecting = true; this._fireMicrophoneChanged(); }
    await new Promise((r) => setTimeout(r, 20));
    if (track) {
      window.__R.senderTrack = 'silent';
      this._microphoneSender = { replaceTrack: async (t) => { window.__R.senderTrack = t ? 'mic' : null; } };
    }
  }
  _fireMicrophoneChanged() { fire(this, 'microphone-changed', { state: this._localReturnAudioTrack ? 'on' : this._microphoneConnecting ? 'connecting' : 'off' }); }
});

customElements.define('ha-camera-stream', class extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = '<ha-web-rtc-player></ha-web-rtc-player>'; }
  get player() { return this.shadowRoot.querySelector('ha-web-rtc-player'); }
  get muted() { return this._muted !== false; }
  set muted(v) { this._muted = !!v; this.player.muted = !!v; }
  get updateComplete() { return Promise.resolve(true); }
  get microphoneTrack() { return this._track; }
  /* Ab Home Assistant 2026.12: videoElement und requestPictureInPicture am Kamera-Player */
  get videoElement() { return window.__T.newPlayer ? this.player.videoElement : undefined; }
  async requestPictureInPicture() { window.__R.pip = (window.__R.pip || 0) + 1; }
  /* Direkt eingesetzt (wie in der Advanced Camera Card): Entität aus stateObj */
  set stateObj(v) { this._stateObj = v; window.__R.streamEntity = v && v.entity_id; }
  get stateObj() { return this._stateObj; }
  connectedCallback() {
    window.__R.streamEls = (window.__R.streamEls || 0) + 1;
    this.player.entityid = (this._stateObj && this._stateObj.entity_id) || 'camera.test';
    setTimeout(() => fire(this, 'stream-type-changed', { type: window.__T.streamType || 'web_rtc' }), 50);
  }
  async toggleMicrophone() {
    window.__R.toggles++;
    const p = this.player;
    if (p.microphoneState !== 'off') {
      p.microphoneState = 'off';
      if (this._track) this._track.stop();
      this._track = null;
      fire(this, 'microphone-changed', { state: 'off' });
      return;
    }
    p.microphoneState = 'connecting';
    fire(this, 'microphone-changed', { state: 'connecting' });
    await new Promise((r) => setTimeout(r, 200));
    if (window.__T.denyMic) { p.microphoneState = 'off'; fire(this, 'microphone-changed', { state: 'denied' }); return; }
    const ac = new AudioContext();
    const osc = ac.createOscillator(), dest = ac.createMediaStreamDestination();
    osc.connect(dest); osc.start();
    this._track = dest.stream.getAudioTracks()[0];
    p.microphoneState = 'on';
    fire(this, 'microphone-changed', { state: 'on' });
  }
});
customElements.define('hui-image', class extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = '<ha-camera-stream muted></ha-camera-stream>'; }
});
customElements.define('hui-picture-entity-card', class extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = '<hui-image></hui-image>'; }
});
/* HLS-Player von Home Assistant: wird wie im echten Frontend erst mit der Livebild-Karte geladen */
function defineHlsPlayer() {
  if (customElements.get('ha-hls-player')) return;
  customElements.define('ha-hls-player', class extends HTMLElement {
    constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = '<video></video>'; this.updateComplete = Promise.resolve(true); }
    set url(u) { this._url = u; window.__R.hls.push(u); }
    get url() { return this._url; }
  });
}
window.loadCardHelpers = async () => ({
  createCardElement: (cfg) => { defineHlsPlayer(); const e = document.createElement('hui-picture-entity-card'); e.cfg = cfg; return e; },
});

/* Medienquelle: ein Tag (heute) je Kamera mit den Clips aus opts.files */
function media(opts, id) {
  const d = new Date();
  // Lokale Ordner („Meine Medien“): opts.localMedia = { 'media-source://media_source/local/…': [Einträge] }
  if (opts.localMedia && opts.localMedia[id]) return { children: opts.localMedia[id] };
  if (id === 'media-source://reolink') return { children: (opts.mediaCameras || []).map((t, i) => ({ ...(typeof t === 'object' ? t : { title: t }), media_content_id: `R|${i}`, can_expand: true })) };
  // Mit opts.resolutions wie die Reolink-Integration: erst „Low/High resolution“, dann die Tage
  if (opts.resolutions && /^R\|\d+$/.test(id)) {
    return { children: [
      { title: 'Low resolution', media_content_id: `${id}|RES|sub`, can_expand: true },
      { title: 'High resolution', media_content_id: `${id}|RES|main`, can_expand: true },
      ...(opts.telephoto ? [{ title: 'Telephoto low resolution', media_content_id: `${id}|RES|autotrack_sub`, can_expand: true }, { title: 'Telephoto high resolution', media_content_id: `${id}|RES|autotrack_main`, can_expand: true }] : []),
    ] };
  }
  // opts.days: so viele Tage (heute, gestern, …), jeder mit denselben Clips; Standard 1
  if (/^R\|\d+(\|RES\|\w+)?$/.test(id)) return { children: Array.from({ length: opts.days || 1 }, (_, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - k))
    .map((x) => ({ title: `${x.getFullYear()}/${x.getMonth() + 1}/${x.getDate()}`, media_content_id: `${id}|${x.getFullYear()}|${x.getMonth() + 1}|${x.getDate()}`, can_expand: true })) };
  // opts.filesByCam = { 0: […], 1: […] }: eigene Clips je Eintrag der Medienquelle (z. B. je Objektiv)
  const cam = String(id).match(/^R\|(\d+)/);
  const list = opts.filesByCam && cam && opts.filesByCam[cam[1]] ? opts.filesByCam[cam[1]] : opts.files;
  return { children: (list || []).map((file, i) => ({
    media_content_id: `${id}|f${i}`, can_play: true, ...(typeof file === 'string' ? { title: file } : file),
  })) };
}

window.makeHass = (opts = {}) => {
  const st = (state, attributes = {}) => ({ state, attributes });
  const states = {};
  // Wie in Home Assistant enthält jeder Zustand seine entity_id
  Object.entries(opts.states || {}).forEach(([id, v]) => { states[id] = { entity_id: id, ...(Array.isArray(v) ? st(v[0], v[1] || {}) : st(v)) }; });
  const hass = {
    language: opts.language || 'de', locale: { language: opts.language || 'de' }, themes: {},
    states, entities: opts.entities || {}, devices: opts.devices || {},
    user: { is_admin: !opts.noAdmin },
    hassUrl: (x) => x,
    auth: opts.appMic ? { external: { config: { webrtc: { hasCameraMicrophoneStream: true } },
      sendMessage: async (m) => { window.__R.msgs.push(m); await new Promise((r) => setTimeout(r, 100)); return { session_id: 'S1' }; },
      fireMessage: (m) => window.__R.msgs.push(m) } } : {},
    callService: async (domain, service, data) => { window.__R.svc.push({ domain, service, data }); window.__R.calls.push(`${domain}.${service} ${data.entity_id}${data.option ? ' ' + data.option : ''}${data.value !== undefined ? ' ' + data.value : ''}${data.speed !== undefined ? ' speed=' + data.speed : ''}`); },
    callWS: async (m) => {
      window.__R.ws.push(m.type);
      if (m.type === 'camera/capabilities') return { frontend_stream_types: window.__T.noWebRtc ? ['hls'] : ['hls', 'web_rtc'], two_way_audio: Array.isArray(opts.twoWay) ? opts.twoWay.includes(m.entity_id) : opts.twoWay !== false };
      if (m.type === 'fire_event') { if (opts.noAdmin) throw new Error('Unauthorized'); window.__R.events.push({ type: m.event_type, data: m.event_data }); return {}; }
      if (m.type === 'media_source/resolve_media') {
        window.__R.resolved.push(m.media_content_id);
        // Direkt eingebundene Kamera ohne MP4-Dateien: Home Assistant liefert einen HLS-Stream
        return opts.hls ? { url: '/api/hls/T1/playlist.m3u8', mime_type: 'application/x-mpegURL' } : { url: '/clip.mp4', mime_type: 'video/mp4' };
      }
      if (m.type === 'media_source/browse_media') return media(opts, m.media_content_id);
      // Verlauf der Erkennungssensoren (Start an der Erkennung): test.history = { entity_id: [Sekunden ab Clipbeginn, …] }
      if (m.type === 'history/history_during_period') {
        window.__R.hist = m;
        const t0 = Date.parse(m.start_time) / 1000, out = {};
        Object.entries(window.__T.history || {}).forEach(([id, secs]) => { if (m.entity_ids.includes(id)) out[id] = [{ s: 'off', lu: t0 - 100 }, ...secs.flatMap((x) => [{ s: 'on', lu: t0 + x }, { s: 'off', lu: t0 + x + 5 }])]; });
        return out;
      }
      return {};
    },
  };
  return hass;
};

/* Karte einhängen und hass setzen; liefert das Element */
window.mountCard = (config, hassOpts) => {
  const c = document.createElement('reolink-app-card');
  c.setConfig(config);
  document.getElementById('wrap').appendChild(c);
  window.__hass = window.makeHass(hassOpts);
  c.hass = window.__hass;
  window.__card = c;
  return c;
};

/* Zustand einer Entität ändern, wie Home Assistant es tut (neues hass-Objekt) */
window.setState = (id, state, attributes) => {
  const h = window.__hass;
  window.__hass = { ...h, states: { ...h.states, [id]: { state, attributes: attributes || (h.states[id] || {}).attributes || {} } } };
  window.__card.hass = window.__hass;
};

/* Kurzer Blick in die Karte für die Tests */
window.cardInfo = () => {
  const c = window.__card, r = c.shadowRoot;
  const toast = r.getElementById('toast');
  const talk = r.querySelector('[data-id="talk"]');
  return {
    cam: c._cam.name, mode: c._mode, live: c._live, mic: c._mic, sound: c._sound,
    playing: c._playing ? c._playing.time : null,
    talkClass: talk ? talk.className : null,
    toast: toast.classList.contains('show') ? toast.textContent.trim() : null,
    ringing: r.getElementById('stage').classList.contains('ringing'),
    dialog: r.getElementById('dlg').classList.contains('show') ? r.getElementById('dtext').textContent : null,
  };
};
