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
  assert.ok((await c.rec()).calls.includes(`switch.toggle ${PRIV}`));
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
