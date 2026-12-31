import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CAM_STATES, launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

/* ---------- Wischen in der Wiedergabe ---------- */
const FILES = ['06:00:00 0:00:30 Person', '12:00:00 0:00:20 Vehicle', '18:00:00 0:00:20 Animal'];
const openPlay = async (extra = {}) => {
  const c = await openCard(browser, server, { config: { cameras: [{ name: 'Garten', prefix: 'garten', media_name: 'Garten' }], auto_live: false, show_hub: false, ...extra },
    hass: { states: CAM_STATES, mediaCameras: ['Garten'], files: FILES } });
  await c.click('#m-play');
  await wait(400);
  return c;
};
/* Wischbewegung mit einem Finger über die Bildmitte: dx Pixel waagrecht, dy senkrecht, in ms Dauer */
const swipe = (c, dx, dy = 0, ms = 150, type = 'touch') => c.run(async ([dx, dy, ms, type]) => {
  const st = window.__card.shadowRoot.getElementById('stage'), r = st.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 3;
  const ev = (t, px, py) => st.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: type, clientX: px, clientY: py, bubbles: true, composed: true }));
  ev('pointerdown', x, y);
  ev('pointermove', x + dx / 2, y + dy / 2);
  await new Promise((res) => setTimeout(res, ms));
  ev('pointermove', x + dx, y + dy);
  ev('pointerup', x + dx, y + dy);
  await new Promise((res) => setTimeout(res, 250));
}, [dx, dy, ms, type]);
const playing = async (c) => (await c.info()).playing;

test('Wischen in der Wiedergabe: links die neuere, rechts die ältere Aufnahme', async () => {
  const c = await openPlay();
  await c.run(() => window.__card._play(window.__card._visibleFiles[1]));
  await wait(300);
  assert.equal(await playing(c), '12:00:00');
  await swipe(c, -120);
  assert.equal(await playing(c), '18:00:00');
  await swipe(c, 120);
  assert.equal(await playing(c), '12:00:00');
  await swipe(c, 120);
  assert.equal(await playing(c), '06:00:00');
  // Am Ende der Liste: bleibt stehen
  await swipe(c, 120);
  assert.equal(await playing(c), '06:00:00');
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Wischen: kurze, senkrechte, langsame Bewegung, Maus oder gezoomtes Bild wechseln nicht; playback_order ändert die Richtung nicht', async () => {
  const c = await openPlay({ playback_order: 'oldest_first' });
  await c.run(() => window.__card._play(window.__card._visibleFiles[1]));
  await wait(300);
  await swipe(c, -30);
  await swipe(c, -60, 120);
  await swipe(c, -120, 0, 1000);
  await swipe(c, -120, 0, 150, 'mouse');
  assert.equal(await playing(c), '12:00:00');
  await c.run(() => { const k = window.__card; k._zoom.s = 2; k._applyZoom(); });
  await swipe(c, -120);
  assert.equal(await playing(c), '12:00:00');
  await c.run(() => window.__card._unzoom());
  await swipe(c, 120);
  assert.equal(await playing(c), '06:00:00', 'rechts = ältere, auch mit oldest_first');
  await c.close();
});

test('Wischen: beim Fischauge verschiebt Ziehen den Blick, die Aufnahme bleibt', async () => {
  const c = await openPlay({ cameras: [{ name: 'Garten', prefix: 'garten', media_name: 'Garten', fisheye: 'ceiling' }] });
  await c.run(() => window.__card._play(window.__card._visibleFiles[1]));
  await wait(300);
  const pan = () => c.run(() => window.__card._feView().pan);
  const before = await pan();
  await swipe(c, -120);
  assert.equal(await playing(c), '12:00:00');
  assert.notEqual(await pan(), before, 'Blick hat sich bewegt');
  await c.close();
});

/* ---------- Sehr breite Bilder (32:9) ---------- */
test('32:9: Bildfläche mindestens 160 px hoch, beim Klingeln 250 px – Anrufknöpfe ganz sichtbar', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten', aspect_ratio: '32:9' }], show_hub: false, auto_live: false } });
  await wait(200);
  const h = () => c.run(() => Math.round(window.__card.shadowRoot.getElementById('stage').getBoundingClientRect().height));
  assert.equal(await h(), 160);
  await c.run(() => window.__card._simRing(0));
  await wait(300);
  assert.equal(await h(), 250);
  const inside = await c.run(() => {
    const r = window.__card.shadowRoot, st = r.getElementById('stage').getBoundingClientRect();
    return [...r.querySelectorAll('.ring .rb > span')].filter((b) => b.offsetParent).every((b) => { const x = b.getBoundingClientRect(); return x.top >= st.top && x.bottom <= st.bottom; });
  });
  assert.ok(inside, 'Ablehnen/Annehmen innerhalb der Bildfläche');
  await c.close();
});

test('16:9 bleibt unverändert (höher als die Mindesthöhe)', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten' }], show_hub: false, auto_live: false } });
  await wait(200);
  const r = await c.run(() => { const s = window.__card.shadowRoot.getElementById('stage').getBoundingClientRect(); return Math.round(s.width * 9 / 16) - Math.round(s.height); });
  assert.ok(Math.abs(r) <= 1, String(r));
  await c.close();
});

/* ---------- PTZ über onvif.ptz (nur mit ptz: onvif) ---------- */
test('ptz: onvif – Halten bewegt mit ContinuousMove, Loslassen stoppt; Reolink-Kamera daneben unverändert', async () => {
  const states = { ...CAM_STATES, 'camera.wohnzimmer_main': ['idle', { entity_picture: '/x.jpg' }] };
  const c = await openCard(browser, server, { hass: { states },
    config: { cameras: [{ name: 'Wohnzimmer', entity: 'camera.wohnzimmer_main', ptz: 'onvif' }, { name: 'Garten', prefix: 'garten' }], auto_live: false, show_hub: false, ptz_speed: 32 } });
  await wait(200);
  await c.click('[data-id="ptz"]');
  await wait(200);
  const keys = await c.run(() => [...window.__card.shadowRoot.querySelectorAll('#ptz [data-k]')].map((b) => b.dataset.k).sort());
  assert.deepEqual(keys, ['ptz_down', 'ptz_left', 'ptz_right', 'ptz_up', 'ptz_zoom_in', 'ptz_zoom_out']);
  const center = (k) => c.run((key) => { const r = window.__card.shadowRoot.querySelector(`[data-k="${key}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, k);
  await c.page.mouse.move(...await center('ptz_left'));
  await c.page.mouse.down(); await wait(300); await c.page.mouse.up(); await wait(400);
  await c.run(() => window.__card.shadowRoot.getElementById('pstop').click());
  const svc = await c.run(() => window.__R.svc.filter((x) => x.domain === 'onvif'));
  assert.deepEqual(svc.map((x) => x.data), [
    { entity_id: 'camera.wohnzimmer_main', move_mode: 'ContinuousMove', continuous_duration: 10, pan: 'LEFT', speed: 0.5 },
    { entity_id: 'camera.wohnzimmer_main', move_mode: 'Stop' },
    { entity_id: 'camera.wohnzimmer_main', move_mode: 'Stop' },
  ]);
  // Reolink-Kamera ohne ptz: onvif ruft nie onvif.ptz auf
  await c.run(() => { window.__R.svc.length = 0; window.__card._select(1); });
  await wait(300);
  assert.equal(await c.run(() => window.__card._onvif()), false);
  assert.deepEqual(c.errors, []);
  await c.close();
});

/* ---------- Erkennungen: im Bild zeigen und zur Kamera springen, pro Kamera ---------- */
const DS = { ...CAM_STATES, 'binary_sensor.garten_person': ['off', {}], 'binary_sensor.eingang_person': ['off', {}] };
const fireOn = (c, id) => c.run((e) => { const h = window.__card._hass; window.__card.hass = { ...h, states: { ...h.states, [e]: { ...h.states[e], state: 'on' } } }; }, id);
const detState = (c) => c.run(() => ({ idx: window.__card._idx, pills: window.__card.shadowRoot.querySelectorAll('#det .pill').length, toast: window.__card.shadowRoot.getElementById('toast').classList.contains('show') }));

test('detection_badge: false blendet die Erkennung im Bild aus (Karte und pro Kamera)', async () => {
  let c = await openCard(browser, server, { hass: { states: DS }, config: { cameras: [{ name: 'Garten', prefix: 'garten' }], show_hub: false, detection_badge: false } });
  await fireOn(c, 'binary_sensor.garten_person');
  await wait(300);
  assert.equal((await detState(c)).pills, 0);
  await c.close();
  // Karte aus, Kamera wieder an
  c = await openCard(browser, server, { hass: { states: DS }, config: { cameras: [{ name: 'Garten', prefix: 'garten', detection_badge: true }], show_hub: false, detection_badge: false } });
  await fireOn(c, 'binary_sensor.garten_person');
  await wait(300);
  assert.equal((await detState(c)).pills, 1);
  assert.equal(await c.run(() => window.__card._det(window.__card._cam).length), 1, 'Erkennung bleibt bekannt');
  await c.close();
});

test('auto_switch pro Kamera: Kamera mit auto_switch: false holt die Karte nicht, andere schon', async () => {
  const cams = [{ name: 'Garten', prefix: 'garten' }, { name: 'Eingang', prefix: 'eingang', auto_switch: false }];
  let c = await openCard(browser, server, { hass: { states: DS }, config: { cameras: cams, show_hub: false } });
  await fireOn(c, 'binary_sensor.eingang_person');
  await wait(300);
  assert.deepEqual(await detState(c), { idx: 0, pills: 0, toast: true }, 'bleibt beim Garten, Hinweis für Eingang');
  await c.close();
  // Karte aus, Kamera an: springt zu dieser Kamera
  c = await openCard(browser, server, { hass: { states: DS }, config: { cameras: [cams[0], { ...cams[1], auto_switch: true }], show_hub: false, auto_switch: false } });
  await fireOn(c, 'binary_sensor.eingang_person');
  await wait(300);
  assert.equal((await detState(c)).idx, 1);
  await c.close();
});

/* ---------- 5 Sekunden zurück / vor ---------- */
test('Wiedergabe: Knöpfe 5 s zurück / vor rechts im Bild; am Anfang und Ende kein Clipwechsel; nach dem Stopp versteckt', async () => {
  const c = await openPlay();
  const shown = () => c.run(() => getComputedStyle(window.__card.shadowRoot.getElementById('skip')).display !== 'none');
  await c.run(() => window.__card._play(window.__card._visibleFiles[1]));
  await wait(300);
  assert.equal(await shown(), true);
  const pos = await c.run(() => { const r = window.__card.shadowRoot.getElementById('skip').getBoundingClientRect(), s = window.__card.shadowRoot.getElementById('stage').getBoundingClientRect(); return { right: Math.round(s.right - r.right), inside: r.top > s.top && r.bottom < s.bottom - 56 }; });
  assert.deepEqual(pos, { right: 8, inside: true });
  // Abspielposition von Hand setzen (Testvideo), dann springen
  const at = (t) => c.run((x) => { const v = window.__card._vid(); Object.defineProperty(v, 'duration', { value: 20, configurable: true }); v.currentTime = x; }, t);
  const now = () => c.run(() => Math.round(window.__card._vid().currentTime * 100) / 100);
  await at(10);
  await c.click('#fwd5');
  assert.equal(await now(), 15);
  await c.click('#back5'); await c.click('#back5');
  assert.equal(await now(), 5);
  await c.click('#back5'); await c.click('#back5');
  assert.equal(await now(), 0);
  await at(18);
  await c.click('#fwd5');
  assert.equal(await now(), 19.75);
  assert.equal(await playing(c), '12:00:00', 'gleicher Clip');
  // Nach dem Stopp der Aufnahme verschwinden sie, wie Tempo und „Nächster Clip“
  await c.click('#stop');
  await wait(300);
  assert.equal(await shown(), false);
  assert.equal(await c.run(() => window.__card.shadowRoot.getElementById('speed').style.display), 'none');
  assert.deepEqual(c.errors, []);
  await c.close();
});

/* ---------- 32:9 geteilt ---------- */
test('aspect_ratio: split – Fläche 8:9, linke Hälfte oben, rechte unten; andere Kameras unverändert', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten', aspect_ratio: 'split' }, { prefix: 'eingang' }], show_hub: false, auto_live: false } });
  await wait(300);
  const r = await c.run(async () => {
    const k = window.__card, st = k.shadowRoot.getElementById('stage');
    // Testbild 32:9: links rot, rechts blau
    const src = document.createElement('canvas'); src.width = 320; src.height = 90;
    const x = src.getContext('2d'); x.fillStyle = '#f00'; x.fillRect(0, 0, 160, 90); x.fillStyle = '#00f'; x.fillRect(160, 0, 160, 90);
    const img = new Image(); img.src = src.toDataURL(); await img.decode();
    k._feSource = () => img;
    k._feKick();
    await new Promise((res) => setTimeout(res, 200));
    const cv = k.shadowRoot.querySelector('#media canvas.fe'), b = st.getBoundingClientRect();
    if (!cv) return { canvas: false };
    const px = (fy) => { const d = cv.getContext('2d').getImageData(Math.round(cv.width / 2), Math.round(cv.height * fy), 1, 1).data; return d[0] > 200 ? 'rot' : d[2] > 200 ? 'blau' : 'schwarz'; };
    return { canvas: true, ar: Math.round(b.width / b.height * 100) / 100, top: px(0.25), bottom: px(0.75) };
  });
  assert.deepEqual(r, { canvas: true, ar: 0.89, top: 'rot', bottom: 'blau' });
  await c.run(() => window.__card._select(1));
  await wait(300);
  const other = await c.run(() => { const k = window.__card, b = k.shadowRoot.getElementById('stage').getBoundingClientRect(); return { canvas: !!k.shadowRoot.querySelector('#media canvas.fe'), ar: Math.round(b.width / b.height * 100) / 100 }; });
  assert.deepEqual(other, { canvas: false, ar: 1.78 });
  assert.deepEqual(c.errors, []);
  await c.close();
});
