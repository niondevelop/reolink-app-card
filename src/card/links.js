/* Direktlinks (?rac=live|event|talk), z. B. aus Push-Mitteilungen – Methoden der Klasse ReolinkAppCard */
import { lensOf, prefixOf } from '../entities.js';
import { runningChannel, setTestWanted } from '../channel.js';

export default {
  /* ---------- Direktlink, z. B. aus einer Push-Mitteilung ----------
     ?rac=live&rac_cam=kamera_eingang            → Kamera wählen und live starten
     ?rac=event&rac_cam=kamera_eingang&rac_t=…   → Aufnahme zu diesem Zeitpunkt (Unix-Sekunden) abspielen
     ?rac=talk&rac_cam=kamera_eingang            → live starten und gleich das Gegensprechen einschalten (z. B. „Annehmen“)
     ?rac_channel=test | stable                  → in diesem Browser die Testversion ein- bzw. ausschalten (siehe channel.js) */
  _handleLink() {
    if (!this._built || !this._hass || !this.isConnected) return;
    let q;
    try { q = new URLSearchParams(window.location.search); } catch (_) { return; }
    if (this._handleChannel(q)) return;
    const mode = q.get('rac');
    if (!['live', 'event', 'talk'].includes(mode)) return;
    const want = String(q.get('rac_cam') || '').trim().toLowerCase();
    const i = want ? this._linkCam(want) : 0;
    if (i < 0) return; // gehört zu einer anderen Karte auf der Seite
    const t = +q.get('rac_t') || Math.floor(Date.now() / 1000);
    ['rac', 'rac_cam', 'rac_t'].forEach((k) => q.delete(k));
    const qs = q.toString();
    try { history.replaceState(history.state, '', `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`); } catch (_) { /* ignorieren */ }
    // Home Assistant mitteilen, dass die Mitteilung beantwortet wurde (z. B. damit ein „Anruf“ aufhört zu klingeln).
    // Ereignisse dürfen nur Administratoren auslösen; sonst wird es still übersprungen.
    try {
      const r = this._hass.callWS({ type: 'fire_event', event_type: 'reolink_app_card', event_data: { action: mode, camera: this._cams[i].prefix, ...(this._cams[i].lens ? { lens: this._cams[i].lens } : {}) } });
      if (r && r.catch) r.catch(() => {});
    } catch (_) { /* ignorieren */ }
    if (this._grid) this._setGrid(false);
    if (i !== this._idx) { this._idx = i; this._rebuildCamera(); }
    this._expired = false;
    try { this.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) { /* ignorieren */ }
    if (mode === 'event') {
      this._pendingEvent = t; this._eventTries = 0;
      this._days = null; this._files = null;
      this._setMode('play');
    } else {
      this._linkLive = true;
      this._linkTalk = mode === 'talk';
      if (this._linkTalk && this._live) { this._linkTalk = false; this._talkWhenReady(); }
      this._setMode('live');
    }
  },

  /* Kachel zu rac_cam (klein geschrieben): erst genau Entität, Name oder Präfix, dann dasselbe Gerät.
     Zeigen zwei Kacheln dasselbe Gerät (zwei Objektive), entscheidet das Objektiv der angefragten Entität:
     „…_objektiv_1“ bzw. eine Entität des zweiten Objektivs öffnet die Tele-Kachel, nicht die erste des Geräts; -1 = keine */
  _linkCam(want) {
    const cams = this._cams, reg = (this._hass && this._hass.entities) || {};
    const is = (x) => x && String(x).toLowerCase() === want;
    const named = cams.findIndex((c) => is(c.name) || is(c.media_name));
    if (named >= 0) return named;
    const tk = String((reg[want] && reg[want].translation_key) || '').match(/_lens_(\d)$/);
    const lens = tk ? +tk[1] : lensOf(want);
    const idx = (ok) => cams.map((c, k) => (ok(c) ? k : -1)).filter((k) => k >= 0);
    const ent = idx((c) => is(c.entity));
    const same = idx((c) => is(c.entity) || is(c.prefix) || prefixOf(want) === c.prefix || (c._devId && reg[want] && reg[want].device_id === c._devId));
    const fit = (list) => list.find((k) => (cams[k].lens || 0) === lens);
    const hit = [fit(ent), fit(same), ent[0], same[0]].find((k) => k !== undefined);
    return hit !== undefined ? hit : -1;
  },

  /* ?rac_channel=test schaltet die Testversion ein (nur für Administratoren), ?rac_channel=stable aus.
     Lädt die Seite neu, wenn dadurch eine andere Version laufen soll; true = erledigt */
  _handleChannel(q) {
    const want = q.get('rac_channel');
    if (want !== 'test' && want !== 'stable') return false;
    q.delete('rac_channel');
    const qs = q.toString();
    try { history.replaceState(history.state, '', `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`); } catch (_) { /* ignorieren */ }
    if (want === 'test' && !(this._hass.user && this._hass.user.is_admin)) return false;
    setTestWanted(want === 'test');
    const now = runningChannel();
    if (now !== (want === 'test' ? 'test' : 'stable')) { location.reload(); return true; }
    return false;
  },
};
