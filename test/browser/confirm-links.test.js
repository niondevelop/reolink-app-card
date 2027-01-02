import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CAM_STATES, launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

/* Rückfragen mit der Tastatur, Rückfrage beim Privatsphäre-Modus, Direktlinks auf das zweite Objektiv */
const img = ['idle', { entity_picture: '/x.jpg' }];
const HASS = { states: { 'camera.haustur_standardauflosung': img, 'siren.haustur_sirene': ['off', {}], 'switch.haustur_privacy_mode': ['off', {}] } };
const CFG = { cameras: [{ name: 'Haustür', prefix: 'haustur' }], auto_live: false, show_hub: false };
const sirenCalls = async (c) => (await c.rec()).calls.filter((x) => x.startsWith('siren.'));
const focused = (c) => c.run(() => { const a = window.__card.shadowRoot.activeElement; return a && a.id; });
const dialog = (c) => c.run(() => window.__card.shadowRoot.getElementById('dlg').classList.contains('show'));
const focusBtn = (c, id) => c.run((i) => window.__card.shadowRoot.querySelector(`#ctrls [data-id="${i}"]`).focus(), id);

test('Gehaltenes Enter auf dem Sirenen-Knopf bestätigt die Rückfrage nicht; Cursor steht auf „Abbrechen“', async () => {
  const c = await openCard(browser, server, { config: CFG, hass: HASS });
  await focusBtn(c, 'siren');
  // Erster Tastendruck öffnet die Frage, die Wiederholungen der gehaltenen Taste dürfen sie nicht beantworten
  await c.page.keyboard.down('Enter');
  await wait(50);
  for (let k = 0; k < 5; k++) { await c.page.keyboard.down('Enter'); await wait(120); }
  await c.page.keyboard.up('Enter');
  assert.equal(await dialog(c), true);
  assert.deepEqual(await sirenCalls(c), []);
  assert.equal(await focused(c), 'dno');
  // Enter auf „Abbrechen“ bricht ab
  await c.page.keyboard.press('Enter');
  await wait(50);
  assert.equal(await dialog(c), false);
  assert.deepEqual(await sirenCalls(c), []);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Enter auf „Auslösen“ bestätigt – aber erst kurz nach dem Öffnen', async () => {
  const c = await openCard(browser, server, { config: CFG, hass: HASS });
  await c.click('#ctrls [data-id="siren"]');
  await wait(20);
  await c.run(() => window.__card.shadowRoot.getElementById('dyes').focus());
  await c.page.keyboard.press('Enter'); // zu früh: ignoriert
  await wait(50);
  assert.equal(await dialog(c), true);
  assert.deepEqual(await sirenCalls(c), []);
  await wait(450);
  await c.page.keyboard.press('Enter');
  await wait(50);
  assert.equal(await dialog(c), false);
  assert.deepEqual(await sirenCalls(c), ['siren.turn_on siren.haustur_sirene']);
  await c.close();
});

test('Enter außerhalb des Dialogs beantwortet die Frage nicht, Escape bricht ab', async () => {
  const c = await openCard(browser, server, { config: CFG, hass: HASS });
  await c.click('#ctrls [data-id="siren"]');
  await wait(500);
  await c.run(() => { const i = document.createElement('input'); i.id = 'outside'; document.body.append(i); i.focus(); });
  await c.page.keyboard.press('Enter');
  await wait(50);
  assert.equal(await dialog(c), true);
  assert.deepEqual(await sirenCalls(c), []);
  await c.page.keyboard.press('Escape');
  await wait(50);
  assert.equal(await dialog(c), false);
  assert.deepEqual(await sirenCalls(c), []);
  await c.close();
});

test('Privatsphäre einschalten fragt nach, Ausschalten nicht', async () => {
  const c = await openCard(browser, server, { config: CFG, hass: HASS });
  const priv = async () => (await c.rec()).calls.filter((x) => x.startsWith('switch.'));
  await c.click('#ctrls [data-id="privacy"]');
  await wait(50);
  assert.equal(await dialog(c), true);
  assert.match(await c.run(() => window.__card.shadowRoot.getElementById('dtext').textContent), /Privatsphäre-Modus bei „Haustür“ einschalten\?/);
  await c.click('#dno');
  await wait(50);
  assert.deepEqual(await priv(c), []);
  await c.click('#ctrls [data-id="privacy"]');
  await wait(50);
  await c.click('#dyes');
  await wait(50);
  assert.deepEqual(await priv(c), ['switch.turn_on switch.haustur_privacy_mode']);
  await c.run(() => window.setState('switch.haustur_privacy_mode', 'on'));
  await wait(100);
  await c.click('#ctrls [data-id="privacy"]');
  await wait(50);
  assert.equal(await dialog(c), false);
  assert.deepEqual(await priv(c), ['switch.turn_on switch.haustur_privacy_mode', 'switch.turn_off switch.haustur_privacy_mode']);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Schloss (ohne danger): Cursor auf „Abbrechen“, Leertaste gleich nach dem Öffnen zählt nicht, Tab bleibt im Dialog', async () => {
  const hass = { states: { ...HASS.states, 'lock.haustuer': ['locked', { friendly_name: 'Haustür' }] } };
  const c = await openCard(browser, server, { config: { ...CFG, buttons: ['talk', { entity: 'lock.haustuer' }] }, hass });
  const lockCalls = async () => (await c.rec()).calls.filter((x) => x.startsWith('lock.'));
  const id = await c.run(() => window.__card.shadowRoot.querySelector('#ctrls [aria-label="Haustür"]').dataset.id);
  await focusBtn(c, id);
  await c.page.keyboard.press('Enter');
  await wait(30);
  assert.equal(await dialog(c), true);
  assert.equal(await focused(c), 'dno');
  // Tab: auf „Ja“, nochmals Tab: zurück auf „Abbrechen“ (nicht aus dem Dialog heraus)
  await c.page.keyboard.press('Tab');
  assert.equal(await focused(c), 'dyes');
  await c.page.keyboard.press(' '); // noch innerhalb der Sperrzeit
  await wait(30);
  assert.deepEqual(await lockCalls(), []);
  await c.page.keyboard.press('Tab');
  assert.equal(await focused(c), 'dno');
  await c.page.keyboard.press('Tab');
  await wait(450);
  await c.page.keyboard.press(' ');
  await wait(50);
  assert.deepEqual(await lockCalls(), ['lock.unlock lock.haustuer']);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Offene Rückfrage sperrt Tab nicht für den Rest der Seite; früher Space ohne Klick blockiert die Maus nicht', async () => {
  const c = await openCard(browser, server, { config: CFG, hass: HASS });
  await c.run(() => { ['a', 'b'].forEach((n) => { const i = document.createElement('input'); i.id = n; document.body.append(i); }); });
  await c.click('#ctrls [data-id="siren"]');
  await wait(30);
  // früher Space auf „Auslösen“, vor dem Loslassen weg mit Tab
  await c.run(() => window.__card.shadowRoot.getElementById('dyes').focus());
  await c.page.keyboard.down(' ');
  await c.page.keyboard.press('Tab');
  await c.page.keyboard.up(' ');
  await c.run(() => document.getElementById('a').focus());
  await c.page.keyboard.press('Tab');
  assert.equal(await c.run(() => document.activeElement.id), 'b');
  await wait(450);
  const box = await c.run(() => { const r = window.__card.shadowRoot.getElementById('dyes').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await c.page.mouse.click(box.x, box.y);
  await wait(50);
  assert.deepEqual(await sirenCalls(c), ['siren.turn_on siren.haustur_sirene']);
  await c.close();
});

test('Privatsphäre wird während der Rückfrage anderswo eingeschaltet: „Einschalten“ schaltet nicht wieder aus', async () => {
  const c = await openCard(browser, server, { config: CFG, hass: HASS });
  await c.click('#ctrls [data-id="privacy"]');
  await wait(50);
  await c.run(() => window.setState('switch.haustur_privacy_mode', 'on'));
  await wait(50);
  await c.click('#dyes');
  await wait(50);
  assert.deepEqual((await c.rec()).calls.filter((x) => x.startsWith('switch.')), ['switch.turn_on switch.haustur_privacy_mode']);
  await c.close();
});

/* Ein Gerät mit zwei Objektiven als zwei Kacheln */
const E = { 'camera.hof_standardauflosung_objektiv_0': 'sub_lens_0', 'camera.hof_standardauflosung_objektiv_1': 'sub_lens_1', 'camera.hof_schnappschusse_objektiv_1': 'snapshots_sub_lens_1' };
const LSTATES = { ...CAM_STATES }, LENT = {};
Object.entries(E).forEach(([id, tk]) => { LSTATES[id] = img; LENT[id] = { entity_id: id, device_id: 'dH', platform: 'reolink', translation_key: tk }; });
const LHASS = { states: LSTATES, entities: LENT, devices: { dH: { name: 'Hof' } } };
const link = async (query, cameras) => {
  const c = await openCard(browser, server, { query, config: { cameras, auto_live: false, show_hub: false }, hass: LHASS, wait: 900 });
  const r = { cam: (await c.info()).cam, events: (await c.rec()).events, errors: c.errors };
  await c.close();
  return r;
};
const WEIT = { name: 'Hof weit', entity: 'camera.hof_standardauflosung_objektiv_0' };

test('rac_cam mit der Entität von Objektiv 1 öffnet die Tele-Kachel (lens: 1 und entity …_objektiv_1)', async () => {
  let r = await link('?rac=live&rac_cam=camera.hof_standardauflosung_objektiv_1', [WEIT, { name: 'Hof Tele', entity: 'camera.hof_standardauflosung_objektiv_0', lens: 1 }]);
  assert.equal(r.cam, 'Hof Tele');
  assert.deepEqual(r.events.at(-1).data, { action: 'live', camera: 'hof', lens: 1 });
  r = await link('?rac=live&rac_cam=camera.hof_standardauflosung_objektiv_1', [WEIT, { name: 'Hof Tele', entity: 'camera.hof_standardauflosung_objektiv_1' }]);
  assert.equal(r.cam, 'Hof Tele');
  // Schnappschuss-Entität des zweiten Objektivs (wie in den Blueprints)
  r = await link('?rac=live&rac_cam=camera.hof_schnappschusse_objektiv_1', [WEIT, { name: 'Hof Tele', entity: 'camera.hof_standardauflosung_objektiv_1' }]);
  assert.equal(r.cam, 'Hof Tele');
  assert.deepEqual(r.errors, []);
});

test('rac_cam mit der Entität von Objektiv 0 bleibt auf der Weitwinkel-Kachel, auch wenn die Tele-Kachel dieselbe Entität nutzt', async () => {
  let r = await link('?rac=live&rac_cam=camera.hof_standardauflosung_objektiv_0', [{ name: 'Hof Tele', entity: 'camera.hof_standardauflosung_objektiv_0', lens: 1 }, WEIT]);
  assert.equal(r.cam, 'Hof weit');
  assert.deepEqual(r.events.at(-1).data, { action: 'live', camera: 'hof' });
  // Name hat Vorrang
  r = await link('?rac=live&rac_cam=hof%20tele', [WEIT, { name: 'Hof Tele', entity: 'camera.hof_standardauflosung_objektiv_0', lens: 1 }]);
  assert.equal(r.cam, 'Hof Tele');
});

test('TrackMix an Hub/NVR: Link mit dem Tele-Stream öffnet die Tele-Kachel', async () => {
  const reg = { 'camera.hof_fluent': 'sub', 'camera.hof_telephoto_fluent': 'telephoto_sub' };
  const states = { ...CAM_STATES }, entities = {};
  Object.entries(reg).forEach(([id, tk]) => { states[id] = img; entities[id] = { entity_id: id, device_id: 'dT', platform: 'reolink', translation_key: tk }; });
  const c = await openCard(browser, server, { query: '?rac=live&rac_cam=camera.hof_telephoto_fluent', wait: 900,
    config: { cameras: [{ name: 'Hof weit', entity: 'camera.hof_fluent' }, { name: 'Hof Tele', entity: 'camera.hof_fluent', lens: 1 }], auto_live: false, show_hub: false },
    hass: { states, entities, devices: { dT: { name: 'Hof' } } } });
  assert.equal((await c.info()).cam, 'Hof Tele');
  assert.deepEqual((await c.rec()).events.at(-1).data, { action: 'live', camera: 'hof', lens: 1 });
  assert.deepEqual(c.errors, []);
  await c.close();
});
