import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CAM_STATES, launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

const ONE = { cameras: [{ name: 'Garten', prefix: 'garten' }], show_hub: false };
const state = (c) => c.run(() => {
  const k = window.__card, s = k._micStream, r = k.shadowRoot;
  const v = r.getElementById('pic').querySelector('ha-camera-stream').shadowRoot.querySelector('ha-web-rtc-player').shadowRoot.querySelector('video');
  return { mic: k._mic, sound: k._sound, track: s && s.microphoneTrack ? s.microphoneTrack.enabled : null, videoMuted: v.muted,
    ptt: r.getElementById('talk').classList.contains('pttmode'), speaking: r.getElementById('talk').classList.contains('speaking') };
});
const press = (c, type) => c.run((t) => window.__card.shadowRoot.querySelector('[data-id="talk"]').dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 1 })), type);

test('Push-to-Talk: Hörer startet mit Ton, Mikrofon stumm; halten = sprechen (Ton stumm), loslassen = zuhören', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: ONE });
  assert.equal((await c.info()).sound, false);
  await c.click('[data-id="talk"]');
  await wait(800);
  assert.deepEqual(await state(c), { mic: 'on', sound: true, track: false, videoMuted: false, ptt: true, speaking: false });
  await press(c, 'pointerdown');
  await wait(50);
  assert.deepEqual(await state(c), { mic: 'on', sound: true, track: true, videoMuted: true, ptt: true, speaking: true });
  await press(c, 'pointerup');
  await wait(50);
  assert.deepEqual(await state(c), { mic: 'on', sound: true, track: false, videoMuted: false, ptt: true, speaking: false });
  // Sprechknopf blau, Auflegeknopf rechts daneben; Auflegen: Ton wieder aus wie vorher
  const bar = await c.run(() => { const r = window.__card.shadowRoot, t = r.querySelector('[data-id="talk"]'), h = r.querySelector('[data-id="hangup"]');
    return { ptt: t.classList.contains('ptt'), right: !!h && h.getBoundingClientRect().left > t.getBoundingClientRect().right - 1 }; });
  assert.deepEqual(bar, { ptt: true, right: true });
  await c.click('[data-id="hangup"]');
  await wait(200);
  assert.deepEqual(await c.run(() => ({ mic: window.__card._mic, sound: window.__card._sound })), { mic: 'off', sound: false });
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('talk_mode: open – Mikrofon die ganze Zeit offen, kein Halte-Knopf', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { ...ONE, talk_mode: 'open' } });
  await c.click('[data-id="talk"]');
  await wait(800);
  const s = await state(c);
  assert.equal(s.track, true);
  assert.equal(s.ptt, false);
  assert.equal(s.sound, true);
  await c.close();
});

test('Start in der Rasteransicht (start_view: grid)', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten' }, { prefix: 'eingang' }], show_hub: false, start_view: 'grid' } });
  assert.equal(await c.run(() => window.__card._grid), true);
  await c.close();
});

test('Live-Limit pro Kamera; im Raster gilt das kürzeste', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten', live_timeout: 60 }, { prefix: 'eingang', live_timeout: 0 }], show_hub: false, live_timeout: 300 } });
  const lim = () => c.run(() => window.__card._liveTimeout());
  assert.equal(await lim(), 60);
  await c.run(() => window.__card._select(1));
  assert.equal(await lim(), 0);
  await c.run(() => window.__card._setGrid(true));
  assert.equal(await lim(), 60);
  await c.close();
});

/* Kamera mit zwei Objektiven */
const img = ['idle', { entity_picture: '/x.jpg' }];
const reg = (id, tk, dev = 'dH') => ({ entity_id: id, device_id: dev, platform: 'reolink', translation_key: tk });
const L = {
  'camera.hof_fliessend_objektiv_0': ['sub_lens_0', img], 'camera.hof_klar_objektiv_0': ['main_lens_0', img],
  'camera.hof_fliessend_objektiv_1': ['sub_lens_1', img],
};
const LH = { states: {}, entities: {}, devices: { dH: { name: 'Hof' } } };
Object.entries(L).forEach(([id, [tk, st]]) => { LH.states[id] = st; LH.entities[id] = reg(id, tk); });

test('Objektiv-Pfeil: wechselt zwischen Objektiv 0 und 2. Objektiv (Stufe) bzw. zur Kachel des anderen Objektivs', async () => {
  let c = await openCard(browser, server, { hass: LH, config: { cameras: [{ entity: 'camera.hof_fliessend_objektiv_0' }], show_hub: false } });
  const q = () => c.run(() => window.__card._quality);
  const shown = () => c.run(() => window.__card.shadowRoot.getElementById('lens').style.display !== 'none');
  assert.equal(await shown(), true);
  const before = await q();
  await c.click('#lens');
  assert.equal(await q(), 'tele');
  await c.click('#lens');
  assert.equal(await q(), before);
  await c.close();
  c = await openCard(browser, server, { hass: LH, config: { cameras: [{ entity: 'camera.hof_fliessend_objektiv_0' }, { entity: 'camera.hof_fliessend_objektiv_1' }], show_hub: false } });
  await c.click('#lens');
  assert.equal(await c.run(() => window.__card._idx), 1);
  await c.click('#lens');
  assert.equal(await c.run(() => window.__card._idx), 0);
  await c.close();
});

test('Ohne zweites Objektiv kein Pfeil', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: ONE });
  assert.equal(await c.run(() => window.__card.shadowRoot.getElementById('lens').style.display), 'none');
  await c.close();
});

test('Sensoren nur vom selben Gerät: fremder „Garten Batterie“-Sensor wird nicht genommen', async () => {
  const hass = {
    states: { 'camera.garten_fliessend': img, 'sensor.garten_batterie': ['12', {}] },
    entities: { 'camera.garten_fliessend': reg('camera.garten_fliessend', 'sub', 'dG'), 'sensor.garten_batterie': { entity_id: 'sensor.garten_batterie', device_id: 'zigbee1', platform: 'zha' } },
    devices: { dG: { name: 'Garten' }, zigbee1: { name: 'Garten Sensor' } },
  };
  const c = await openCard(browser, server, { hass, config: { cameras: [{ entity: 'camera.garten_fliessend' }], show_hub: false } });
  const r = await c.run(() => ({ bat: window.__card._batteryIcon(window.__card._cam), warn: window.__card.shadowRoot.getElementById('warns').textContent }));
  assert.equal(r.bat, null);
  assert.equal(r.warn.includes('12'), false);
  await c.close();
});

test('Präfix aus neuer deutscher Entitäts-ID (…_fliessendes_objektiv_0)', async () => {
  const hass = {
    states: { 'camera.terrasse_fliessendes_objektiv_0': img, 'camera.flur_klar': img },
    entities: { 'camera.terrasse_fliessendes_objektiv_0': reg('camera.terrasse_fliessendes_objektiv_0', 'sub_lens_0', 'dT'), 'camera.flur_klar': reg('camera.flur_klar', 'main', 'dF') },
    devices: { dT: { name: 'Terrasse' }, dF: { name: 'Flur' } },
  };
  const c = await openCard(browser, server, { hass, config: { cameras: [{ prefix: 'terrasse_fliessendes_objektiv_0' }], show_hub: false } });
  const r = await c.run(() => ({ prefix: window.__card._cam.prefix }));
  assert.equal(r.prefix, 'terrasse');
  await c.close();
});

test('Objektiv beim Start (lens: 1): Pfeil wechselt zum ersten Objektiv und zurück', async () => {
  const c = await openCard(browser, server, { hass: LH, config: { cameras: [{ entity: 'camera.hof_fliessend_objektiv_0', lens: 1 }], show_hub: false } });
  const sd = () => c.run(() => window.__card._e('cam_sd'));
  assert.equal(await sd(), 'camera.hof_fliessend_objektiv_1');
  assert.notEqual(await c.run(() => window.__card.shadowRoot.getElementById('lens').style.display), 'none');
  await c.click('#lens');
  assert.equal(await sd(), 'camera.hof_fliessend_objektiv_0');
  await c.click('#lens');
  assert.equal(await sd(), 'camera.hof_fliessend_objektiv_1');
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Wiedergabe aus einem lokalen Ordner (media_folder), auch für Kameras anderer Hersteller', async () => {
  const L = 'media-source://media_source/local/kuna/front';
  const f = (title, id) => ({ title, media_content_id: `${L}/${id || title}`, can_play: true, media_class: 'video' });
  const today = new Date(), p = (n) => String(n).padStart(2, '0');
  const ymd = `${today.getFullYear()}-${p(today.getMonth() + 1)}-${p(today.getDate())}`;
  const hass = {
    states: { 'camera.kuna_front': img },
    localMedia: {
      [L]: [f(`${ymd}_14-30-05_person.mp4`), f('20240105_080910.mp4'), { title: '2024-01-06', media_content_id: `${L}/2024-01-06`, can_expand: true }, { title: '2023', media_content_id: `${L}/2023`, can_expand: true }, f('ohne_zeit.mp4')],
      [`${L}/2024-01-06`]: [f('clip_07-15-00.mp4', '2024-01-06/a')],
      [`${L}/2023`]: [{ title: '11', media_content_id: `${L}/2023/11`, can_expand: true }],
      [`${L}/2023/11`]: [{ title: '30', media_content_id: `${L}/2023/11/30`, can_expand: true }],
      [`${L}/2023/11/30`]: [f('183000.mp4', '2023/11/30/183000.mp4')],
    },
  };
  const c = await openCard(browser, server, { hass, config: { cameras: [{ name: 'Kuna', entity: 'camera.kuna_front', media_folder: '/media/kuna/front' }], show_hub: false, auto_live: false } });
  assert.equal(await c.run(() => window.__card._hasPlayback()), true);
  await c.click('#m-play');
  await wait(400);
  const r = await c.run(() => ({ days: window.__card._days.map((d) => (d.date ? d.date.toDateString() : d.node.title)),
    files: window.__card._files.map((x) => [x.time, x.type]) }));
  assert.equal(r.days.length, 5);
  assert.equal(r.days[0], today.toDateString());
  assert.equal(r.days[3], new Date(2023, 10, 30).toDateString());
  assert.equal(r.days[4], 'Ohne Datum');
  assert.deepEqual(r.files, [['14:30:05', 'person']]);
  // Tagesordner: Uhrzeit aus dem Dateinamen, Datum aus dem Ordner
  await c.run(() => { window.__card._dayIdx = 1; return window.__card._loadFiles(); });
  assert.deepEqual(await c.run(() => window.__card._files.map((x) => x.time)), ['07:15:00']);
  // Ordner Jahr/Monat/Tag, Uhrzeit ohne Trennzeichen
  await c.run(() => { window.__card._dayIdx = 3; return window.__card._loadFiles(); });
  assert.deepEqual(await c.run(() => window.__card._files.map((x) => x.time)), ['18:30:00']);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('talk_app: Hörer öffnet die Reolink-App statt Gegensprechen', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { ...ONE, cameras: [{ name: 'Garten', prefix: 'garten', talk_app: true, talk_url: 'app://com.mcu.reolink' }] } });
  await c.run(() => { window.__links = []; window.__card._openLink = (u) => window.__links.push(u); });
  await c.click('[data-id="talk"]');
  await wait(200);
  assert.deepEqual(await c.run(() => ({ links: window.__links, mic: window.__card._mic })), { links: ['app://com.mcu.reolink'], mic: 'off' });
  await c.close();
});

test('Manuelle Aufnahme: Name und Hinweis beim Einschalten', async () => {
  const c = await openCard(browser, server, { hass: { states: { ...CAM_STATES, 'switch.garten_manuelle_aufzeichnung': ['off', {}] } }, config: ONE });
  const b = await c.run(() => window.__card.shadowRoot.querySelector('[data-id="rec"]').title);
  assert.equal(b, 'Manuelle Aufnahme');
  await c.click('[data-id="rec"]');
  await wait(100);
  const i = await c.info();
  assert.match(i.toast, /bis du sie wieder ausschaltest/);
  assert.ok((await c.rec()).calls.some((x) => x.startsWith('switch.toggle switch.garten_manuelle_aufzeichnung')));
  await c.close();
});

test('Wiedergabe: „Reolink playback error“ in hoher Auflösung → niedrige, sonst verständlicher Hinweis', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: ONE });
  await c.page.route('**/broken*.mp4', (r) => r.fulfill({ status: 400, contentType: 'text/plain', body: 'Reolink playback error while getting mp4: Server disconnected' }));
  const r = await c.run(() => new Promise((res) => {
    const k = window.__card, v = k.shadowRoot.getElementById('video');
    k._playing = { start: 0, node: {} }; k._res = { used: 'high', low: {} };
    k._setPlayQ = (q) => res({ q });
    v.src = '/broken1.mp4';
  }));
  assert.deepEqual(r, { q: 'low' });
  const t = await c.run(() => new Promise((res) => {
    const k = window.__card, v = k.shadowRoot.getElementById('video');
    k._res = { used: 'low', low: {} };
    v.src = '/broken2.mp4';
    setTimeout(() => res(k.shadowRoot.getElementById('toast').textContent), 1500);
  }));
  assert.match(t, /Verbindung beendet/);
  await c.close();
});

test('Raster: gewählte Kamera gross (grid_focus)', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten' }, { prefix: 'eingang' }], show_hub: false, start_view: 'grid', grid_focus: true } });
  await wait(300);
  const r = await c.run(() => { const g = window.__card.shadowRoot.getElementById('grid'), sel = g.querySelector('.cell.sel'); return { full: Math.abs(sel.getBoundingClientRect().width - g.getBoundingClientRect().width) < 2, first: sel.getBoundingClientRect().top <= Math.min(...[...g.querySelectorAll('.cell')].map((x) => x.getBoundingClientRect().top)) }; });
  assert.deepEqual(r, { full: true, first: true });
  await c.close();
});

test('Home Assistant 2026.12: Ton ohne Neuaufbau der Verbindung, Bild-im-Bild-Knopf', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: ONE, test: { newPlayer: true } });
  await wait(300);
  const before = (await c.rec()).connects;
  await c.click('#snd');
  await wait(400);
  const r = await c.run(() => ({ sound: window.__card._sound, muted: window.__card.shadowRoot.getElementById('pic').querySelector('ha-camera-stream').muted }));
  assert.deepEqual(r, { sound: true, muted: false });
  assert.equal((await c.rec()).connects, before, 'keine neue Verbindung');
  assert.notEqual(await c.run(() => window.__card.shadowRoot.getElementById('pip').style.display), 'none');
  await c.click('#pip');
  await wait(50);
  assert.equal((await c.rec()).pip, 1);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Ältere Home-Assistant-Versionen: Ton schaltet weiterhin mit Neuaufbau ein', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: ONE });
  await wait(300);
  const before = (await c.rec()).connects;
  await c.click('#snd');
  await wait(400);
  assert.ok((await c.rec()).connects > before);
  await c.close();
});

test('grid: false – Kamera bleibt in der Liste, startet im Raster aber keinen Stream', async () => {
  const states = { ...CAM_STATES, 'camera.hof_standardauflosung': img };
  const c = await openCard(browser, server, { hass: { states }, config: { cameras: [{ prefix: 'garten', grid: false }, { prefix: 'eingang' }, { prefix: 'hof' }], show_hub: false } });
  await c.run(() => window.__card._setGrid(true));
  await wait(300);
  const r = await c.run(() => { const k = window.__card, g = k.shadowRoot.getElementById('grid');
    return { cells: [...g.querySelectorAll('.cell')].map((x) => +x.dataset.i), streams: k._pics.filter(Boolean).length, idx: k._idx, tabs: k.shadowRoot.querySelectorAll('#tabs button').length }; });
  assert.deepEqual(r, { cells: [1, 2], streams: 2, idx: 1, tabs: 3 });
  await c.close();
});

test('Akku-Temperatur in °F: umgerechnet verglichen, mit °F angezeigt', async () => {
  const st = (v) => ({ ...CAM_STATES, 'sensor.garten_batterietemperatur': [String(v), { unit_of_measurement: '°F', device_class: 'temperature' }] });
  const warn = async (v) => { const c = await openCard(browser, server, { hass: { states: st(v) }, config: ONE }); await wait(200); const t = await c.run(() => window.__card.shadowRoot.getElementById('warns').textContent); await c.close(); return t; };
  assert.equal((await warn(50)).includes('warm'), false, '50 °F = 10 °C: keine Warnung');
  assert.match(await warn(120), /120 °F/);
  assert.match(await warn(5), /kalt.*5 °F/);
});

test('default_view: grid ist ein zweiter Name für start_view', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten' }, { prefix: 'eingang' }], show_hub: false, default_view: 'grid' } });
  assert.equal(await c.run(() => window.__card._grid), true);
  await c.close();
});

test('Verbindungsaufbau: Hörer bleibt und pulsiert, erst danach Sprech- und Auflegeknopf; Tipp bricht ab', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: ONE });
  await c.click('[data-id="talk"]');
  await wait(60);
  const conn = await c.run(() => { const r = window.__card.shadowRoot, t = r.querySelector('[data-id="talk"]');
    return { mic: window.__card._mic, connecting: t.classList.contains('connecting'), icon: t.querySelector('ha-icon').getAttribute('icon'), hangup: !!r.querySelector('[data-id="hangup"]') }; });
  assert.deepEqual(conn, { mic: 'connecting', connecting: true, icon: 'mdi:phone', hangup: false });
  await wait(700);
  const on = await c.run(() => { const r = window.__card.shadowRoot, t = r.querySelector('[data-id="talk"]');
    return { mic: window.__card._mic, connecting: t.classList.contains('connecting'), ptt: t.classList.contains('ptt'), hangup: !!r.querySelector('[data-id="hangup"]') }; });
  assert.deepEqual(on, { mic: 'on', connecting: false, ptt: true, hangup: true });
  await c.click('[data-id="hangup"]');
  await wait(100);
  // Abbrechen während des Verbindens
  await c.click('[data-id="talk"]');
  await wait(60);
  await c.click('[data-id="talk"]');
  await wait(700);
  assert.equal(await c.run(() => window.__card._mic), 'off');
  assert.deepEqual(c.errors, []);
  await c.close();
});
