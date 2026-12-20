import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

const img = ['idle', { entity_picture: '/x.jpg' }];
const PTZ = ['left', 'right', 'up', 'down', 'stop', 'zoom_in', 'zoom_out'];
const STATES = {
  'camera.garten_standardauflosung': img, 'camera.eingang_standardauflosung': img,
  'input_boolean.klingel': 'off', 'binary_sensor.garten_besucher': 'off',
  ...Object.fromEntries(PTZ.map((k) => [`button.eingang_ptz_${k}`, 'unknown'])),
  'select.eingang_ptz_preset': ['Tor', { options: ['Tor', 'Garage', 'Weg'] }],
};
const CFG = { cameras: [{ name: 'Garten', prefix: 'garten' }, { name: 'Eingang', prefix: 'eingang', doorbell: 'input_boolean.klingel' }], auto_live: false, show_hub: false, doorbell_timeout: 2 };
const open = () => openCard(browser, server, { config: CFG, hass: { states: STATES } });
const tap = (c, id) => c.run((i) => window.__card.shadowRoot.getElementById(i).click(), id);

test('zweckentfremdeter Schalter klingelt; ablehnen beendet den Anruf', async () => {
  const c = await open();
  assert.equal((await c.info()).ringing, false);
  await c.run(() => window.setState('input_boolean.klingel', 'on'));
  await wait(300);
  let i = await c.info();
  assert.equal(i.ringing, true);
  assert.equal(i.cam, 'Eingang');
  assert.equal(i.live, true);
  await tap(c, 'ring-no');
  await wait(200);
  i = await c.info();
  assert.equal(i.ringing, false);
  assert.equal(i.mic, 'off');
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('annehmen startet das Gegensprechen', async () => {
  const c = await open();
  await c.run(() => window.setState('input_boolean.klingel', 'on'));
  await wait(300);
  await tap(c, 'ring-yes');
  await wait(1200);
  const i = await c.info();
  assert.equal(i.ringing, false);
  assert.equal(i.mic, 'on');
  await c.close();
});

test('Reolink-Besuchersensor klingelt automatisch und läuft ab', async () => {
  const c = await open();
  await c.run(() => window.setState('binary_sensor.garten_besucher', 'on'));
  await wait(300);
  const i = await c.info();
  assert.equal(i.ringing, true);
  assert.equal(i.cam, 'Garten');
  await wait(2300);
  assert.equal((await c.info()).ringing, false);
  await c.close();
});

test('PTZ nur bei Kameras mit PTZ-Entitäten; halten, stoppen, zoomen, Position', async () => {
  const c = await open();
  const hasPtz = () => c.run(() => !!window.__card.shadowRoot.querySelector('[data-id="ptz"]'));
  assert.equal(await hasPtz(), false);
  await c.run(() => window.__card._select(1));
  await wait(300);
  assert.equal(await hasPtz(), true);
  await c.click('[data-id="ptz"]');
  await wait(200);
  const center = (k) => c.run((key) => { const r = window.__card.shadowRoot.querySelector(`[data-k="${key}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, k);
  await c.page.mouse.move(...await center('ptz_left'));
  await c.page.mouse.down(); await wait(600); await c.page.mouse.up(); await wait(100);
  await c.page.mouse.move(...await center('ptz_zoom_in'));
  await c.page.mouse.down(); await c.page.mouse.up(); await wait(400);
  await c.run(() => [...window.__card.shadowRoot.querySelectorAll('.chip')].find((x) => x.dataset.o === 'Garage').click());
  const calls = (await c.rec()).calls;
  assert.ok(calls.includes('button.press button.eingang_ptz_left'));
  assert.ok(calls.includes('button.press button.eingang_ptz_stop'));
  assert.ok(calls.includes('button.press button.eingang_ptz_zoom_in'));
  assert.ok(calls.includes('select.select_option select.eingang_ptz_preset Garage'));
  await c.close();
});

test('ptz_speed: Bewegung mit Geschwindigkeit über reolink.ptz_move, pro Kamera vor der Karte; Stopp und Knöpfe ohne Unterstützung wie bisher', async () => {
  const st = { ...STATES, ...Object.fromEntries(['left', 'right', 'up', 'down'].map((k) => [`button.eingang_ptz_${k}`, ['unknown', { supported_features: 2 }]])) };
  const run = async (cfg) => {
    const c = await openCard(browser, server, { config: cfg, hass: { states: st } });
    await c.run(() => window.__card._select(1));
    await wait(300);
    await c.click('[data-id="ptz"]');
    await wait(200);
    const center = (k) => c.run((key) => { const r = window.__card.shadowRoot.querySelector(`[data-k="${key}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, k);
    for (const k of ['ptz_left', 'ptz_zoom_in']) {
      await c.page.mouse.move(...await center(k));
      await c.page.mouse.down(); await wait(300); await c.page.mouse.up(); await wait(400);
    }
    const calls = (await c.rec()).calls;
    await c.close();
    return calls;
  };
  let calls = await run({ ...CFG, ptz_speed: 5 });
  assert.ok(calls.includes('reolink.ptz_move button.eingang_ptz_left speed=5'));
  assert.ok(!calls.includes('button.press button.eingang_ptz_left'));
  assert.ok(calls.includes('button.press button.eingang_ptz_stop'));
  assert.ok(calls.includes('button.press button.eingang_ptz_zoom_in'));
  calls = await run({ ...CFG, ptz_speed: 5, cameras: [CFG.cameras[0], { ...CFG.cameras[1], ptz_speed: 2 }] });
  assert.ok(calls.includes('reolink.ptz_move button.eingang_ptz_left speed=2'));
  calls = await run(CFG);
  assert.ok(calls.includes('button.press button.eingang_ptz_left'));
  assert.ok(!calls.some((x) => x.startsWith('reolink.')));
});

test('doorbell_fit: cover füllt beim Klingeln die Fläche, danach wieder das ganze Bild; pro Kamera', async () => {
  const fit = (c) => c.run(() => { const k = window.__card, p = k._pics[0]; return { el: p && p.fitMode, cls: k.shadowRoot.getElementById('stage').classList.contains('fitcover') }; });
  let c = await openCard(browser, server, { config: { ...CFG, doorbell_fit: 'cover' }, hass: { states: STATES } });
  await c.run(() => window.setState('input_boolean.klingel', 'on'));
  await wait(500);
  assert.deepEqual(await fit(c), { el: 'cover', cls: true });
  await tap(c, 'ring-no');
  await wait(300);
  assert.equal((await fit(c)).cls, false);
  await c.close();
  // Ohne Option: ganzes Bild; Kamera mit eigener Angabe
  c = await openCard(browser, server, { config: CFG, hass: { states: STATES } });
  await c.run(() => window.setState('input_boolean.klingel', 'on'));
  await wait(500);
  assert.deepEqual(await fit(c), { el: 'contain', cls: false });
  await c.close();
  c = await openCard(browser, server, { config: { ...CFG, cameras: [CFG.cameras[0], { ...CFG.cameras[1], doorbell_fit: 'cover' }] }, hass: { states: STATES } });
  await c.run(() => window.setState('input_boolean.klingel', 'on'));
  await wait(500);
  assert.deepEqual(await fit(c), { el: 'cover', cls: true });
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Schnellantworten: Liste in der Anrufansicht und in der Knopfleiste, Tipp spielt die Ansage ab', async () => {
  const st = { ...STATES, 'select.eingang_schnellantwort_abspielen': ['unknown', { options: ['Bitte Paket vor die Tür legen', 'Komme gleich'] }] };
  const c = await openCard(browser, server, { config: CFG, hass: { states: st } });
  const ids = () => c.run(() => [...window.__card.shadowRoot.querySelectorAll('#ctrls [data-id]')].map((b) => b.dataset.id));
  // Garten hat keine Schnellantworten
  assert.ok(!(await ids()).includes('reply'));
  await c.run(() => window.setState('input_boolean.klingel', 'on'));
  await wait(400);
  const ring = () => c.run(() => { const r = window.__card.shadowRoot; return { btn: r.getElementById('ring-rep').style.display !== 'none', open: r.getElementById('ring-list').classList.contains('open'), opts: [...r.querySelectorAll('#ring-list .qopt')].map((b) => b.textContent.trim()) }; });
  assert.deepEqual(await ring(), { btn: true, open: false, opts: [] });
  await tap(c, 'ring-rep');
  await wait(100);
  assert.deepEqual(await ring(), { btn: true, open: true, opts: ['Bitte Paket vor die Tür legen', 'Komme gleich'] });
  await c.run(() => window.__card.shadowRoot.querySelector('#ring-list .qopt[data-k="1"]').click());
  await wait(200);
  assert.ok((await c.rec()).calls.includes('select.select_option select.eingang_schnellantwort_abspielen Komme gleich'));
  assert.equal((await ring()).open, false);
  assert.match(await c.run(() => window.__card.shadowRoot.getElementById('toast').textContent), /Komme gleich/);
  // Klingeln läuft weiter (man kann noch annehmen oder ablehnen)
  assert.equal((await c.info()).ringing, true);
  await tap(c, 'ring-no');
  await wait(200);
  // Knopfleiste der Klingel
  assert.ok((await ids()).includes('reply'));
  await c.click('[data-id="reply"]');
  await wait(100);
  assert.equal(await c.run(() => window.__card.shadowRoot.getElementById('rmenu').classList.contains('open')), true);
  await c.run(() => window.__card.shadowRoot.querySelector('#rmenu .qopt[data-k="0"]').click());
  await wait(200);
  assert.ok((await c.rec()).calls.includes('select.select_option select.eingang_schnellantwort_abspielen Bitte Paket vor die Tür legen'));
  assert.equal(await c.run(() => window.__card.shadowRoot.getElementById('rmenu').classList.contains('open')), false);
  assert.deepEqual(c.errors, []);
  await c.close();
});
