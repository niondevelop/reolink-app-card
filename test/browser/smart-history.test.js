import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

/* Zonen und Linien aus dem Sensor-Verlauf (smart_from_history): Kamera mit zwei Objektiven, Linie im Bild des weiten
   Objektivs. Die Kamera vermerkt „Crossline“ nur an dessen Aufnahmen; die Aufnahmen des zweiten Objektivs bekommen
   „smart“ aus dem Verlauf der Linien-Sensoren des Geräts. */
const H = 3600;
const img = ['idle', { entity_picture: '/x.jpg' }];
const E = {
  'camera.hof_standardauflosung_objektiv_0': 'sub_lens_0', 'camera.hof_standardauflosung_objektiv_1': 'sub_lens_1',
  'binary_sensor.hof_person': 'person',
  'binary_sensor.hof_person_grenzlinie_zaun': 'crossline_person',
};
const states = {}, entities = {};
Object.entries(E).forEach(([id, tk]) => { states[id] = id.startsWith('camera') ? img : 'off'; entities[id] = { entity_id: id, device_id: 'dH', platform: 'reolink', translation_key: tk }; });
// Drei Clips des zweiten Objektivs: 08:00 mit Linie (Verlauf), 09:00 ohne, 10:00 schon von der Kamera als Crossline vermerkt
const FILES = ['10:00:00 0:00:40 Person Crossline', '09:00:00 0:00:40 Person', '08:00:00 0:00:40 Person'];
const HASS = { states, entities, devices: { dH: { name: 'Hof', model: 'OMVI 3i PoE' } }, mediaCameras: ['Hof lens 0', 'Hof lens 1'], files: FILES };
const CFG = { cameras: [{ entity: 'camera.hof_standardauflosung_objektiv_1' }], auto_live: false, show_hub: false };

const open = async (extra = {}, history = { 'binary_sensor.hof_person_grenzlinie_zaun': [8 * H + 10] }) => {
  const c = await openCard(browser, server, { config: { ...CFG, ...extra }, hass: HASS, test: { history } });
  await c.click('#m-play');
  await wait(700);
  return c;
};
const items = (c) => c.run(() => window.__card._visibleFiles.map((f) => `${f.time} ${f.types.join('+')}`));

test('smart_from_history: Clip des zweiten Objektivs bekommt „smart“, wenn die Linie des Geräts angeschlagen hat', async () => {
  const c = await open();
  assert.deepEqual(await items(c), ['10:00:00 person+smart', '09:00:00 person', '08:00:00 person+smart']);
  // Ein Verlaufsabruf für den ganzen Tag, nur mit den Zonen- und Linien-Sensoren
  const h = await c.run(() => window.__R.hist);
  assert.deepEqual(h.entity_ids, ['binary_sensor.hof_person_grenzlinie_zaun']);
  assert.equal(new Date(h.start_time).getHours(), 0);
  // Person bleibt die Hauptart (Farbe in Liste und Zeitleiste)
  assert.deepEqual(await c.run(() => window.__card._visibleFiles.map((f) => f.type)), ['person', 'person', 'person']);
  // Filter „Smart“ zeigt beide Clips mit Linie, auch auf der Zeitleiste
  await c.run(() => { window.__card._filter = 'smart'; window.__card._update(); });
  assert.deepEqual(await items(c), ['10:00:00 person+smart', '08:00:00 person+smart']);
  assert.equal(await c.run(() => window.__card.shadowRoot.querySelectorAll('#tlbar i').length), 2);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('smart_from_history: false oder ohne Verlauf bleibt alles wie bisher; detections ohne „smart“', async () => {
  const same = ['10:00:00 person+smart', '09:00:00 person', '08:00:00 person'];
  let c = await open({ smart_from_history: false });
  assert.deepEqual(await items(c), same);
  assert.equal(await c.run(() => window.__R.hist || null), null);
  await c.close();
  c = await open({}, {});
  assert.deepEqual(await items(c), same);
  await c.close();
  // Detections ohne „smart“: der Clip mit Linie bleibt in der Liste, weil er auch eine Person enthält
  c = await open({ detections: ['person'] });
  assert.deepEqual(await items(c), ['10:00:00 person+smart', '09:00:00 person', '08:00:00 person+smart']);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('smart_from_history: Bewegung bleibt erhalten, Clips ohne Erkennung bleiben unverändert', async () => {
  const hass = { ...HASS, files: ['08:00:00 0:00:40 Motion', '07:00:00 0:00:40'] };
  const c = await openCard(browser, server, { config: CFG, hass, test: { history: { 'binary_sensor.hof_person_grenzlinie_zaun': [8 * H + 5, 7 * H + 20] } } });
  await c.click('#m-play');
  await wait(700);
  assert.deepEqual(await items(c), ['08:00:00 smart+motion', '07:00:00 other']);
  // Filter Bewegung findet den Clip weiterhin
  await c.run(() => { window.__card._filter = 'motion'; window.__card._update(); });
  assert.deepEqual(await items(c), ['08:00:00 smart+motion']);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('smart_from_history: Linie kurz vor Clipbeginn zählt nicht', async () => {
  const c = await open({}, { 'binary_sensor.hof_person_grenzlinie_zaun': [8 * H - 10] });
  assert.deepEqual(await items(c), ['10:00:00 person+smart', '09:00:00 person', '08:00:00 person']);
  await c.close();
});

test('smart_from_history: gilt nur für das zweite Objektiv – Objektiv 0 fragt keinen Verlauf ab', async () => {
  const c = await openCard(browser, server, {
    config: { cameras: [{ entity: 'camera.hof_standardauflosung_objektiv_0' }], auto_live: false, show_hub: false },
    hass: HASS, test: { history: { 'binary_sensor.hof_person_grenzlinie_zaun': [8 * H + 10] } },
  });
  await c.click('#m-play');
  await wait(700);
  assert.deepEqual(await items(c), ['10:00:00 person+smart', '09:00:00 person', '08:00:00 person']);
  assert.equal(await c.run(() => window.__R.hist || null), null);
  assert.deepEqual(c.errors, []);
  await c.close();
});
