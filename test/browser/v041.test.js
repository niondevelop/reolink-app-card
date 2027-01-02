import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CAM_STATES, launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

const PRIV = 'switch.garten_privacy_mode';
const view = (c) => c.run(() => {
  const k = window.__card, r = k.shadowRoot;
  return { live: k._live, stream: !!r.getElementById('pic').querySelector('ha-camera-stream'),
    hint: r.getElementById('privov').style.display !== 'none', play: r.getElementById('bigplay').style.display !== 'none' };
});

test('grid: false – kein Absturz beim nächsten Zustandswechsel mit offenem Raster', async () => {
  const states = { ...CAM_STATES, 'camera.hof_standardauflosung': ['idle', { entity_picture: '/x.jpg' }] };
  const c = await openCard(browser, server, { hass: { states }, config: { cameras: [{ prefix: 'garten' }, { prefix: 'eingang', grid: false }, { prefix: 'hof' }], show_hub: false, auto_live: true } });
  await c.run(() => window.__card._setGrid(true));
  await wait(300);
  assert.equal(await c.run(() => window.__card._pics[1]), null);
  // Zustandswechsel einer beobachteten Entität: setzt hass auf allen Livebildern
  await c.run(() => window.setState('camera.hof_standardauflosung', 'idle', { entity_picture: '/y.jpg' }));
  await wait(200);
  assert.deepEqual(c.errors, []);
  assert.equal(await c.run(() => window.__card._grid), true);
  await c.close();
});

test('Privatsphäre-Modus an: kein Stream, kein Standbild, Hinweis mit Ausschalten; danach startet Live wieder', async () => {
  const states = { ...CAM_STATES, [PRIV]: ['on', {}] };
  const c = await openCard(browser, server, { hass: { states }, config: { cameras: [{ name: 'Garten', prefix: 'garten' }], show_hub: false, auto_live: true } });
  assert.deepEqual(await view(c), { live: false, stream: false, hint: true, play: false });
  assert.equal(await c.run(() => !!window.__card._snaps[0]), false, 'kein Standbild laden');
  const btn = await c.run(() => { const b = window.__card.shadowRoot.querySelector('[data-id="privacy"]'); return b && { on: b.classList.contains('on'), icon: b.querySelector('ha-icon').getAttribute('icon') }; });
  assert.deepEqual(btn, { on: true, icon: 'mdi:eye-off' });
  await c.click('#priv-off');
  assert.ok((await c.rec()).calls.includes(`switch.turn_off ${PRIV}`));
  await c.run((id) => window.setState(id, 'off'), PRIV);
  await wait(300);
  // Kurz warten, bis die Kamera bereit ist: Hinweis „schaltet ein“, noch kein Stream
  assert.deepEqual(await view(c), { live: false, stream: false, hint: true, play: false });
  await wait(3200);
  assert.deepEqual(await view(c), { live: true, stream: true, hint: false, play: false });
  assert.equal(await c.run(() => !!window.__card._snaps[0]), true);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Privatsphäre-Modus wird eingeschaltet, während Live läuft: Stream endet', async () => {
  const states = { ...CAM_STATES, [PRIV]: ['off', {}] };
  const c = await openCard(browser, server, { hass: { states }, config: { cameras: [{ name: 'Garten', prefix: 'garten' }], show_hub: false, auto_live: true } });
  assert.equal((await view(c)).stream, true);
  await c.click('[data-id="privacy"]');
  // Einschalten erst nach der Rückfrage
  await wait(50);
  assert.ok(!(await c.rec()).calls.includes(`switch.turn_on ${PRIV}`));
  await c.click('#dyes');
  await wait(50);
  assert.ok((await c.rec()).calls.includes(`switch.turn_on ${PRIV}`));
  await c.run((id) => window.setState(id, 'on'), PRIV);
  await wait(200);
  assert.deepEqual(await view(c), { live: false, stream: false, hint: true, play: false });
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Privatsphäre-Modus im Raster: Kachel zeigt Hinweis ohne Stream, die anderen laufen', async () => {
  const states = { ...CAM_STATES, [PRIV]: ['on', {}] };
  const c = await openCard(browser, server, { hass: { states }, config: { cameras: [{ prefix: 'garten' }, { prefix: 'eingang' }], show_hub: false, auto_live: true, start_view: 'grid' } });
  await wait(300);
  const cells = () => c.run(() => [...window.__card.shadowRoot.querySelectorAll('#grid .cell')].map((x) => ({ priv: x.classList.contains('priv'), stream: !!x.querySelector('.pic ha-camera-stream') })));
  assert.deepEqual(await cells(), [{ priv: true, stream: false }, { priv: false, stream: true }]);
  // Zustandswechsel mit leerem Eintrag in der Liste der Livebilder: kein Fehler
  await c.run((id) => window.setState(id, 'off'), PRIV);
  await wait(3400);
  assert.deepEqual(await cells(), [{ priv: false, stream: true }, { priv: false, stream: true }]);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Ohne Privatsphäre-Schalter kein Knopf', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten' }], show_hub: false } });
  assert.equal(await c.run(() => !!window.__card.shadowRoot.querySelector('[data-id="privacy"]')), false);
  await c.close();
});

/* ---------- 0.4.2 ---------- */

test('Bedienpanel: Hörer bleibt auch mit eigener Liste in der Mitte', async () => {
  const states = { ...CAM_STATES, 'siren.garten_sirene': ['off', {}], 'light.garten_flutlicht': ['off', {}], 'switch.garten_manuelle_aufzeichnung': ['off', {}] };
  const c = await openCard(browser, server, { hass: { states }, config: { cameras: [{ prefix: 'garten' }], show_hub: false, auto_live: false, buttons: ['talk', 'light', 'rec', 'snap', 'siren'] } });
  const sides = await c.run(() => [...window.__card.shadowRoot.querySelectorAll('#ctrls .side')].map((s) => [...s.querySelectorAll('.tbn')].map((b) => b.dataset.id)));
  assert.deepEqual(sides, [['light', 'rec'], ['snap', 'siren']]);
  await c.close();
});

const SVG = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#456"/></svg>`;
const withPic = async (c, w, h) => {
  await c.page.route('**/ar.svg*', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG(w, h) }));
  await c.run(() => { window.setState('camera.garten_standardauflosung', 'idle', { entity_picture: '/ar.svg' }); window.__card._loadSnap(0, true); });
  await wait(300);
};
const ratio = (c, sel = '#stage') => c.run((s) => { const r = window.__card.shadowRoot.querySelector(s).getBoundingClientRect(); return Math.round((r.width / r.height) * 100) / 100; }, sel);

test('aspect_ratio: auto übernimmt das Format der Kamera (4:3), Standard bleibt 16:9', async () => {
  let c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten', aspect_ratio: 'auto' }], show_hub: false, auto_live: false } });
  assert.equal(await ratio(c), 1.78, 'ohne bekanntes Bild 16:9');
  await withPic(c, 400, 300);
  assert.equal(await ratio(c), 1.33);
  assert.deepEqual(c.errors, []);
  await c.close();
  // ohne Option: 16:9, auch bei einem 4:3-Bild
  c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten' }], show_hub: false, auto_live: false } });
  await withPic(c, 400, 300);
  assert.equal(await ratio(c), 1.78);
  await c.close();
});

test('aspect_ratio fest (4:3) für die Karte; im Raster nur die grosse Kachel (grid_focus)', async () => {
  const c = await openCard(browser, server, { hass: { states: CAM_STATES }, config: { cameras: [{ prefix: 'garten' }, { prefix: 'eingang' }], show_hub: false, auto_live: false, aspect_ratio: '4:3', grid_focus: true } });
  assert.equal(await ratio(c), 1.33);
  await c.run(() => window.__card._setGrid(true));
  await wait(200);
  assert.equal(await ratio(c, '.cell.sel'), 1.33);
  assert.equal(await ratio(c, '.cell:not(.sel)'), 1.78);
  await c.close();
});
