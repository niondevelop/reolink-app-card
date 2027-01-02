import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

/* Wiedergabe: Objektiv wechseln zur selben Uhrzeit, Auflösung wechseln ohne Wettlauf */
const img = ['idle', { entity_picture: '/x.jpg' }];
const E = {
  'camera.hof_standardauflosung_objektiv_0': 'sub_lens_0', 'camera.hof_standardauflosung_objektiv_1': 'sub_lens_1',
  'binary_sensor.hof_person': 'person',
};
const states = {}, entities = {};
Object.entries(E).forEach(([id, tk]) => { states[id] = id.startsWith('camera') ? img : 'off'; entities[id] = { entity_id: id, device_id: 'dH', platform: 'reolink', translation_key: tk }; });
// Die Clips des zweiten Objektivs beginnen ein paar Sekunden später als die des ersten
const HASS = {
  states, entities, devices: { dH: { name: 'Hof', model: 'OMVI 3i PoE' } }, mediaCameras: ['Hof lens 0', 'Hof lens 1'],
  filesByCam: { 0: ['09:00:00 0:00:40 Person', '08:00:00 0:00:40 Person'], 1: ['09:00:00 0:00:30 Person', '08:00:02 0:00:40 Person'] },
};
const TWO = { cameras: [{ name: 'Hof weit', entity: 'camera.hof_standardauflosung_objektiv_0' }, { name: 'Hof Tele', entity: 'camera.hof_standardauflosung_objektiv_1' }], auto_live: false, show_hub: false };

/* Clip Nr. i antippen */
const play = async (c, i) => {
  await c.run((i) => window.__card.shadowRoot.querySelector(`#list .item[data-i="${i}"]`).click(), i);
  await wait(300);
};
/* Objektiv-Pfeil antippen, während der Clip bei pos Sekunden steht (Stelle nur für den Moment des Antippens) */
const lensAt = async (c, pos) => {
  await c.run((pos) => {
    const k = window.__card, v = k._vid();
    Object.defineProperty(v, 'currentTime', { configurable: true, get: () => pos, set: () => {} });
    k.shadowRoot.getElementById('lens').click();
    delete v.currentTime;
  }, pos);
  await wait(700);
};
const state = (c) => c.run(() => {
  const k = window.__card, r = k.shadowRoot;
  return { cam: k._cam.name, playing: k._playing ? k._playing.time : null, seek: k._detSeek, res: window.__R.resolved.at(-1), arrow: r.getElementById('lens').style.display !== 'none' };
});

test('Objektiv-Pfeil in der Wiedergabe: eigene Kachel je Objektiv, gleiche Uhrzeit, Clip beginnt 2 s später', async () => {
  const c = await openCard(browser, server, { config: TWO, hass: HASS });
  await c.click('#m-play');
  await wait(500);
  await play(c, 1);
  let s = await state(c);
  assert.equal(s.arrow, true, 'Pfeil auch in der Wiedergabe');
  await lensAt(c, 12); // 08:00:00 + 12 s = 08:00:12
  s = await state(c);
  assert.equal(s.cam, 'Hof Tele');
  assert.equal(s.playing, '08:00:02');
  assert.equal(s.seek, 10); // 08:00:12 im Clip ab 08:00:02
  assert.match(s.res, /^R\|1\|.*\|f1$/);
  // Und zurück: wieder 08:00:12 im Clip des ersten Objektivs
  await lensAt(c, 10);
  s = await state(c);
  assert.equal(s.cam, 'Hof weit');
  assert.equal(s.playing, '08:00:00');
  assert.equal(s.seek, 12);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Objektiv-Pfeil in der Wiedergabe: ohne passenden Clip Hinweis statt stillem Abbruch', async () => {
  const hass = { ...HASS, filesByCam: { 0: ['08:00:00 0:00:40 Person'], 1: ['12:00:00 0:00:40 Person'] } };
  const c = await openCard(browser, server, { config: TWO, hass });
  await c.click('#m-play');
  await wait(500);
  await play(c, 0);
  await lensAt(c, 5);
  const s = await state(c);
  assert.equal(s.cam, 'Hof Tele');
  assert.equal(s.playing, null);
  assert.match((await c.info()).toast || '', /keinen Clip/);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Objektiv-Pfeil in der Wiedergabe: nächster Clip in der Nähe startet an seiner Erkennung', async () => {
  // Stelle 08:00:50 liegt nach dem Ende des Clips 08:00:00–08:00:40, der Tele-Clip beginnt 08:01:10
  const hass = { ...HASS, filesByCam: { 0: ['08:00:00 0:00:40 Person'], 1: ['08:01:10 0:00:30 Person'] } };
  const c = await openCard(browser, server, { config: TWO, hass });
  await c.click('#m-play');
  await wait(500);
  await play(c, 0);
  await lensAt(c, 50);
  const s = await state(c);
  assert.equal(s.cam, 'Hof Tele');
  assert.equal(s.playing, '08:01:10');
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Eine Kachel mit lens: 1: Pfeil wechselt in der Wiedergabe zum ersten Objektiv, gleiche Uhrzeit', async () => {
  const cfg = { cameras: [{ name: 'Hof Tele', entity: 'camera.hof_standardauflosung_objektiv_0', lens: 1 }], auto_live: false, show_hub: false };
  const c = await openCard(browser, server, { config: cfg, hass: HASS });
  await c.click('#m-play');
  await wait(500);
  await play(c, 1);
  await lensAt(c, 20); // Tele-Clip 08:00:02 + 20 s = 08:00:22
  const s = await state(c);
  assert.equal(s.playing, '08:00:00');
  assert.equal(s.seek, 22);
  assert.match(s.res, /^R\|0\|/);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Schnell „Hoch“ und dann „Niedrig“: die langsamere ältere Antwort überschreibt die neuere nicht', async () => {
  const hass = { ...HASS, resolutions: true };
  const cfg = { cameras: [{ name: 'Hof weit', entity: 'camera.hof_standardauflosung_objektiv_0' }], auto_live: false, show_hub: false };
  const c = await openCard(browser, server, { config: cfg, hass });
  await c.click('#m-play');
  await wait(500);
  const r = await c.run(async () => {
    const k = window.__card, orig = k._hass.callWS.bind(k._hass);
    // Die hohe Auflösung antwortet langsam
    k._hass.callWS = async (m) => { if (m.type === 'media_source/browse_media' && /RES\|main$/.test(m.media_content_id)) await new Promise((res) => setTimeout(res, 400)); return orig(m); };
    k._setPlayQ('high');
    await new Promise((res) => setTimeout(res, 20));
    k._setPlayQ('low');
    await new Promise((res) => setTimeout(res, 900));
    return { q: k._playQ, used: k._res && k._res.used, stored: localStorage.getItem('reolink-app-card-play-q') };
  });
  assert.equal(r.q, 'low');
  assert.equal(r.used, 'low');
  assert.deepEqual(c.errors, []);
  await c.close();
});

/* Mehrere Tage: der Tag des laufenden Clips bleibt erhalten */
const dayOf = (res) => (String(res).match(/\|(\d{4}\|\d{1,2}\|\d{1,2})\|f\d+$/) || [])[1];
const ymd = (k) => { const d = new Date(); d.setDate(d.getDate() - k); return `${d.getFullYear()}|${d.getMonth() + 1}|${d.getDate()}`; };

test('Clip von gestern, schnell „Hoch“ und „Niedrig“: gleicher Tag, gleicher Clip, gleiche Stelle', async () => {
  const hass = { ...HASS, resolutions: true, days: 2 };
  const cfg = { cameras: [{ name: 'Hof weit', entity: 'camera.hof_standardauflosung_objektiv_0' }], auto_live: false, show_hub: false };
  const c = await openCard(browser, server, { config: cfg, hass });
  await c.click('#m-play');
  await wait(500);
  await c.run(() => window.__card.shadowRoot.querySelectorAll('.day')[1].click());
  await wait(400);
  await play(c, 1); // gestern 08:00:00
  assert.equal(dayOf((await state(c)).res), ymd(1));
  await c.run(() => {
    const k = window.__card, v = k._vid();
    Object.defineProperty(v, 'currentTime', { configurable: true, get: () => 15, set: () => {} });
    k._setPlayQ('high');
    delete v.currentTime;
    k._setPlayQ('low'); // während „Hoch“ noch lädt
  });
  await wait(900);
  const s = await state(c);
  assert.equal(dayOf(s.res), ymd(1), 'nicht auf heute springen');
  assert.equal(s.playing, '08:00:00');
  assert.equal(s.seek, 15);
  assert.match(s.res, /RES\|sub\|/);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Anderen Tag angetippt, während der Clip weiterläuft: Pfeil bleibt beim Tag des Clips', async () => {
  const c = await openCard(browser, server, { config: TWO, hass: { ...HASS, days: 2 } });
  await c.click('#m-play');
  await wait(500);
  await play(c, 1); // heute 08:00:00
  await c.run(() => window.__card.shadowRoot.querySelectorAll('.day')[1].click());
  await wait(400);
  await lensAt(c, 12);
  const s = await state(c);
  assert.equal(s.cam, 'Hof Tele');
  assert.equal(dayOf(s.res), ymd(0));
  assert.equal(s.playing, '08:00:02');
  assert.equal(s.seek, 10);
  await c.close();
});

test('Doppeltipp auf den Pfeil: zurück beim ersten Objektiv an derselben Stelle', async () => {
  const c = await openCard(browser, server, { config: TWO, hass: HASS });
  await c.click('#m-play');
  await wait(500);
  await play(c, 1);
  await c.run(() => {
    const k = window.__card, v = k._vid();
    Object.defineProperty(v, 'currentTime', { configurable: true, get: () => 12, set: () => {} });
    k.shadowRoot.getElementById('lens').click();
    delete v.currentTime;
    k.shadowRoot.getElementById('lens').click(); // gleich noch einmal, während die Tele-Aufnahmen laden
  });
  await wait(900);
  const s = await state(c);
  assert.equal(s.cam, 'Hof weit');
  assert.equal(s.playing, '08:00:00');
  assert.equal(s.seek, 12);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Eine Kachel, Stufe „2. Objektiv“ der Aufnahmen: Pfeil wechselt hin und zurück an derselben Stelle', async () => {
  // Ein Gerät, in der Medienquelle als „Hof lens 0“ und „Hof lens 1“; die Kachel zeigt beide über die Stufe der Wiedergabe
  const hass = { ...HASS, resolutions: true, filesByCam: undefined, files: ['09:00:00 0:00:30 Person', '08:00:00 0:00:40 Person'] };
  const cfg = { cameras: [{ name: 'Hof', entity: 'camera.hof_standardauflosung_objektiv_0' }], auto_live: false, show_hub: false };
  const c = await openCard(browser, server, { config: cfg, hass });
  await c.click('#m-play');
  await wait(500);
  await play(c, 1);
  assert.equal((await state(c)).arrow, true);
  await lensAt(c, 7);
  let s = await state(c);
  assert.match(s.res, /^R\|1\|/);
  assert.equal(await c.run(() => window.__card._playQ), 'tele');
  assert.equal(s.playing, '08:00:00');
  assert.equal(s.seek, 7);
  await lensAt(c, 9);
  s = await state(c);
  assert.match(s.res, /^R\|0\|RES\|sub\|/);
  assert.equal(s.seek, 9);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Objektivwechsel, anders geschnittene Clips: gleicher Start, aber die Stelle liegt im nächsten Clip', async () => {
  const hass = { ...HASS, filesByCam: { 0: ['08:00:00 0:01:00 Person'], 1: ['08:00:30 0:00:30 Person', '08:00:00 0:00:20 Person'] } };
  const c = await openCard(browser, server, { config: TWO, hass });
  await c.click('#m-play');
  await wait(500);
  await play(c, 0);
  await lensAt(c, 40); // 08:00:40 liegt hinter dem Tele-Clip 08:00:00 (20 s), im Clip ab 08:00:30
  const s = await state(c);
  assert.equal(s.playing, '08:00:30');
  assert.equal(s.seek, 10);
  await c.close();
});

test('Laden der anderen Aufnahmen schlägt fehl: danach ist der Pfeil im Livebild wieder da', async () => {
  const c = await openCard(browser, server, { config: TWO, hass: HASS });
  await c.click('#m-play');
  await wait(500);
  await play(c, 1);
  await c.run(() => {
    const k = window.__card, orig = k._hass.callWS.bind(k._hass);
    k._hass.callWS = async (m) => { if (m.type === 'media_source/browse_media' && /^R\|1/.test(m.media_content_id || '')) throw new Error('boom'); return orig(m); };
  });
  await lensAt(c, 5);
  assert.equal(await c.run(() => !!window.__card._days.error), true);
  await c.run(() => { const k = window.__card; k._setMode('live'); k._select(0); });
  await wait(400);
  assert.equal((await state(c)).arrow, true);
  await c.close();
});
