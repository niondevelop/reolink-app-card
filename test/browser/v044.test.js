import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CAM_STATES, launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

/* ---------- Start an der Erkennung (playback_start) ---------- */
const FILES = ['06:00:00 0:00:30 Person', '12:00:00 0:00:20 Vehicle', '18:00:00 0:01:00'];
const STATES = { ...CAM_STATES, 'binary_sensor.garten_person': 'off', 'binary_sensor.garten_bewegung': 'off' };
const openPlay = async (extra = {}, history = {}) => {
  const c = await openCard(browser, server, {
    config: { cameras: [{ name: 'Garten', prefix: 'garten', media_name: 'Garten' }], auto_live: false, show_hub: false, ...extra },
    hass: { states: STATES, mediaCameras: ['Garten'], files: FILES }, test: { history },
  });
  await c.click('#m-play');
  await wait(400);
  return c;
};
const playStart = (c, start) => c.run(async (s) => { const k = window.__card; await k._play(k._files.find((f) => f.start === s)); await new Promise((r) => setTimeout(r, 200)); return { seek: k._detSeek, hist: window.__R.hist || null }; }, start);

test('Start an der Erkennung: Clip springt 3 s vor die erste Erkennung aus dem Verlauf', async () => {
  const c = await openPlay({}, { 'binary_sensor.garten_person': [12, 20] });
  const r = await playStart(c, 6 * 3600);
  assert.equal(r.seek, 9);
  assert.deepEqual(r.hist.entity_ids, ['binary_sensor.garten_person']);
  // Zeitraum = der Clip (lokale Zeit des Tages + Startzeit, 30 s)
  const span = (Date.parse(r.hist.end_time) - Date.parse(r.hist.start_time)) / 1000;
  assert.equal(span, 30);
  assert.equal(new Date(r.hist.start_time).getHours(), 6);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Start an der Erkennung: ohne passenden Sensor Bewegung, ohne Treffer und bei Daueraufnahme am Anfang', async () => {
  let c = await openPlay({}, { 'binary_sensor.garten_bewegung': [8] });
  // Fahrzeug-Sensor fehlt: Bewegung zählt
  let r = await playStart(c, 12 * 3600);
  assert.deepEqual(r.hist.entity_ids, ['binary_sensor.garten_bewegung']);
  assert.equal(r.seek, 5);
  // Daueraufnahme ohne Erkennung: kein Verlauf, kein Sprung
  await c.run(() => { window.__R.hist = null; });
  r = await playStart(c, 18 * 3600);
  assert.equal(r.hist, null);
  assert.equal(r.seek, 0);
  await c.close();

  // Erkennung gleich am Anfang (Vorlauf schon im Clip): kein Sprung
  c = await openPlay({}, { 'binary_sensor.garten_person': [2] });
  assert.equal((await playStart(c, 6 * 3600)).seek, 0);
  await c.close();

  // playback_start: beginning schaltet es ab
  c = await openPlay({ playback_start: 'beginning' }, { 'binary_sensor.garten_person': [12] });
  r = await playStart(c, 6 * 3600);
  assert.equal(r.hist, null);
  assert.equal(r.seek, 0);
  assert.deepEqual(c.errors, []);
  await c.close();
});
