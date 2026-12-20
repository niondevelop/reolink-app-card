import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CAM_STATES, TWO_CAMS, launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

/* ---------- Zoombare Zeitleiste ---------- */
const FILES = ['06:00:00 0:00:30 Person', '12:00:00 0:00:20 Vehicle', '12:20:00 0:00:20 Animal', '18:00:00 0:00:20 Animal'];
const openPlay = async (extra = {}, files = FILES) => {
  const c = await openCard(browser, server, {
    config: { cameras: [{ name: 'Garten', prefix: 'garten', media_name: 'Garten' }], auto_live: false, show_hub: false, ...extra },
    hass: { states: CAM_STATES, mediaCameras: ['Garten'], files },
  });
  await c.click('#m-play');
  await wait(400);
  return c;
};
const bar = (c) => c.run(() => { const b = window.__card.shadowRoot.getElementById('tlbar').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
const tl = (c) => c.run(() => {
  const k = window.__card, r = k.shadowRoot;
  return {
    view: { t0: k._tlv().t0, span: k._tlv().span },
    labels: [...r.querySelectorAll('#tlh span')].map((s) => s.textContent),
    segs: r.querySelectorAll('#tlbar i').length,
    reset: !r.getElementById('tlreset').hidden,
  };
});

test('Zeitleiste: ganzer Tag wie bisher beschriftet, Mausrad zoomt um den Zeiger, Knopf zeigt wieder den Tag', async () => {
  const c = await openPlay();
  let s = await tl(c);
  assert.deepEqual(s.labels, ['0', '6', '12', '18', '24']);
  assert.equal(s.segs, 4);
  assert.equal(s.reset, false);
  const b = await bar(c);
  await c.page.mouse.move(b.x + b.w / 2, b.y + b.h / 2);
  for (let i = 0; i < 6; i++) { await c.page.mouse.wheel(0, -300); await wait(30); }
  s = await tl(c);
  assert.ok(s.view.span < 3600, `Ausschnitt ${s.view.span} s`);
  assert.ok(s.view.t0 < 43200 && s.view.t0 + s.view.span > 43200, 'Mittag bleibt unter dem Zeiger');
  assert.ok(s.labels.every((l) => /^\d\d:\d\d$/.test(l)), s.labels.join());
  assert.equal(s.reset, true);
  assert.ok(s.segs >= 1 && s.segs < 4, 'nur Clips im Ausschnitt');
  // Nicht weiter als 5 Minuten
  for (let i = 0; i < 20; i++) await c.page.mouse.wheel(0, -500);
  await wait(50);
  assert.equal((await tl(c)).view.span, 300);
  await c.click('#tlreset');
  s = await tl(c);
  assert.deepEqual(s.view, { t0: 0, span: 86400 });
  assert.deepEqual(s.labels, ['0', '6', '12', '18', '24']);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Zeitleiste: gezoomt verschiebt Ziehen den Ausschnitt, Tippen spielt weiterhin den Clip an der Stelle', async () => {
  const c = await openPlay();
  await c.run(() => { const k = window.__card; const v = k._tlv(); v.t0 = 11 * 3600; v.span = 2 * 3600; k._drawTimeline(); });
  const b = await bar(c);
  // Ziehen nach links: spätere Zeit
  await c.page.mouse.move(b.x + b.w * 0.8, b.y + b.h / 2);
  await c.page.mouse.down();
  await c.page.mouse.move(b.x + b.w * 0.3, b.y + b.h / 2, { steps: 5 });
  await c.page.mouse.up();
  await wait(100);
  const s = await tl(c);
  assert.ok(s.view.t0 > 11 * 3600, `t0 ${s.view.t0}`);
  assert.equal((await c.info()).playing, null, 'Ziehen startet keinen Clip');
  // Tippen auf die Stelle 12:20 im Ausschnitt
  const x = b.x + ((12 * 3600 + 20 * 60 - s.view.t0) / s.view.span) * b.w;
  await c.page.mouse.click(x, b.y + b.h / 2);
  await wait(200);
  assert.equal((await c.info()).playing, '12:20:00');
  await c.close();
});

test('Zeitleiste: zwei Finger zoomen, neuer Tag zeigt wieder den ganzen Tag', async () => {
  const c = await openPlay();
  const b = await bar(c);
  await c.run(({ x, y, w }) => {
    const el = window.__card.shadowRoot.getElementById('tlbar');
    const ev = (type, id, cx) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: cx, clientY: y + 5, bubbles: true }));
    const mid = x + w / 2;
    ev('pointerdown', 1, mid - 20); ev('pointerdown', 2, mid + 20);
    for (let d = 20; d <= 160; d += 20) { ev('pointermove', 1, mid - d); ev('pointermove', 2, mid + d); }
    ev('pointerup', 1, mid - 160); ev('pointerup', 2, mid + 160);
  }, b);
  await wait(100);
  let s = await tl(c);
  assert.ok(s.view.span < 86400 / 4, `Ausschnitt ${s.view.span}`);
  assert.equal((await c.info()).playing, null, 'Zoomen startet keinen Clip');
  // Anderer Tag: wieder ganzer Tag
  await c.run(() => { const k = window.__card; k._days.push({ ...k._days[0] }); k._dayIdx = 1; k._loadFiles(); });
  await wait(300);
  s = await tl(c);
  assert.equal(s.view.span, 86400);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Zeitleiste: läuft der Clip aus dem Ausschnitt, rückt der Ausschnitt nach', async () => {
  const c = await openPlay();
  await c.run(() => { const k = window.__card; const v = k._tlv(); v.t0 = 0; v.span = 3600; k._drawTimeline(); });
  await c.run(() => { const k = window.__card; k._play(k._visibleFiles.find((f) => f.time === '18:00:00')); });
  await wait(300);
  const s = await tl(c);
  assert.ok(s.view.t0 <= 18 * 3600 && s.view.t0 + s.view.span >= 18 * 3600, `t0 ${s.view.t0}`);
  assert.equal(await c.run(() => window.__card.shadowRoot.getElementById('ph').style.display), '');
  await c.close();
});

/* ---------- Erkennungen einschränken (detections) ---------- */
const DSTATES = {
  ...CAM_STATES,
  'binary_sensor.garten_person': ['off', {}], 'binary_sensor.garten_fahrzeug': ['off', {}],
  'binary_sensor.eingang_person': ['off', {}], 'binary_sensor.eingang_fahrzeug': ['off', {}],
};
const TWO = (extra = {}, cams = [{}, {}]) => ({
  cameras: [{ name: 'Garten', prefix: 'garten', ...cams[0] }, { name: 'Eingang', prefix: 'eingang', ...cams[1] }],
  auto_live: false, auto_switch: true, show_hub: false, ...extra,
});

test('detections: Fahrzeug an einer Kamera nur für Personen gibt keinen Hinweis und keinen Sprung, Person schon', async () => {
  const c = await openCard(browser, server, { config: TWO({}, [{}, { detections: ['person'] }]), hass: { states: DSTATES } });
  await c.run(() => window.setState('binary_sensor.eingang_fahrzeug', 'on'));
  await wait(150);
  const i = await c.info();
  assert.equal(i.toast, null);
  assert.equal(await c.run(() => window.__card._cam.name), 'Garten');
  assert.equal(await c.run(() => window.__card.shadowRoot.getElementById('det').textContent.trim()), '');
  await c.run(() => window.setState('binary_sensor.eingang_person', 'on'));
  await wait(150);
  assert.equal(await c.run(() => window.__card._cam.name), 'Eingang');
  // Die andere Kamera ohne Einschränkung reagiert weiterhin auf Fahrzeuge
  await c.run(() => window.setState('binary_sensor.garten_fahrzeug', 'on'));
  await wait(150);
  assert.equal(await c.run(() => window.__card._cam.name), 'Garten');
  assert.match(await c.run(() => window.__card.shadowRoot.getElementById('det').textContent), /Fahrzeug|Vehicle/);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('detections für die Karte: Ereignisliste und Filter nur mit den gewählten Erkennungen, Clips ohne Erkennung bleiben', async () => {
  const c = await openPlay({ detections: ['person', 'animal'] }, [...FILES, '20:00:00 0:00:20 Motion', '21:00:00 0:00:20']);
  const s = await c.run(() => {
    const r = window.__card.shadowRoot;
    return {
      chips: [...r.querySelectorAll('#filters .chip')].map((b) => b.dataset.k),
      times: [...r.querySelectorAll('#list .item b')].map((b) => b.textContent),
    };
  });
  assert.deepEqual(s.chips, ['all', 'person', 'animal']);
  assert.deepEqual(s.times, ['21:00:00', '18:00:00', '12:20:00', '06:00:00']);
  assert.equal((await tl(c)).segs, 4);
  await c.close();
});

/* ---------- Uhrzeit in der Wiedergabe (playback_badge) ---------- */
test('playback_badge: false blendet die Uhrzeit des Clips aus, pro Kamera wieder einschaltbar', async () => {
  const badge = (c) => c.run(() => { const b = window.__card.shadowRoot.getElementById('badge'); return { text: b.textContent.trim(), shown: getComputedStyle(b).display !== 'none' }; });
  let c = await openPlay({ playback_badge: false });
  await c.run(() => { const k = window.__card; k._play(k._visibleFiles[0]); });
  await wait(300);
  assert.equal((await c.info()).playing, '18:00:00');
  assert.deepEqual(await badge(c), { text: '', shown: false });
  await c.close();

  c = await openCard(browser, server, {
    config: { cameras: [{ name: 'Garten', prefix: 'garten', media_name: 'Garten', playback_badge: true }], playback_badge: false, auto_live: false, show_hub: false },
    hass: { states: CAM_STATES, mediaCameras: ['Garten'], files: FILES },
  });
  await c.click('#m-play');
  await wait(400);
  await c.run(() => { const k = window.__card; k._play(k._visibleFiles[0]); });
  await wait(300);
  const b = await badge(c);
  assert.equal(b.shown, true);
  assert.match(b.text, /18:00:00/);
  await c.close();
});

/* ---------- Kroatisch ---------- */
test('Sprache Kroatisch: Karte und Editor', async () => {
  const c = await openCard(browser, server, { config: { cameras: [{ name: 'Garten', prefix: 'garten' }], auto_live: false, show_hub: false, language: 'hr' }, hass: { states: CAM_STATES } });
  const s = await c.run(() => { const r = window.__card.shadowRoot; return { live: r.getElementById('m-live').textContent.trim(), play: r.getElementById('m-play').textContent.trim() }; });
  assert.deepEqual(s, { live: 'Uživo', play: 'Reprodukcija' });
  await c.close();
  const d = await openCard(browser, server, { config: { cameras: [{ name: 'Garten', prefix: 'garten' }] }, hass: { states: CAM_STATES, language: 'hr' } });
  assert.equal(await d.run(() => window.__card._lang), 'hr');
  await d.close();
});

/* ---------- Slowenisch ---------- */
test('Sprache Slowenisch: Karte, Editor und Sprache von Home Assistant', async () => {
  const c = await openCard(browser, server, { config: { cameras: [{ name: 'Garten', prefix: 'garten' }], auto_live: false, show_hub: false, language: 'sl' }, hass: { states: CAM_STATES } });
  const s = await c.run(() => { const r = window.__card.shadowRoot; return { live: r.getElementById('m-live').textContent.trim(), play: r.getElementById('m-play').textContent.trim() }; });
  assert.deepEqual(s, { live: 'V živo', play: 'Posnetki' });
  await c.close();
  const d = await openCard(browser, server, { config: { cameras: [{ name: 'Garten', prefix: 'garten' }] }, hass: { states: CAM_STATES, language: 'sl' } });
  assert.equal(await d.run(() => window.__card._lang), 'sl');
  await d.close();
});

/* ---------- Polnisch ---------- */
test('Sprache Polnisch: Karte und Sprache von Home Assistant', async () => {
  const c = await openCard(browser, server, { config: { cameras: [{ name: 'Garten', prefix: 'garten' }], auto_live: false, show_hub: false, language: 'pl' }, hass: { states: CAM_STATES } });
  const live = await c.run(() => window.__card.shadowRoot.getElementById('m-live').textContent.trim());
  assert.equal(live, 'Na żywo');
  await c.close();
  const d = await openCard(browser, server, { config: { cameras: [{ name: 'Garten', prefix: 'garten' }] }, hass: { states: CAM_STATES, language: 'pl' } });
  assert.equal(await d.run(() => window.__card._lang), 'pl');
  await d.close();
});

/* ---------- LIVE nur, wenn das Video wirklich läuft ---------- */
// Video im (nachgebildeten) Player: läuft weiter, solange window.__run[i] gesetzt ist
const fakeVideos = (c) => c.run(() => {
  window.__ct = window.__ct || {};
  window.__run = window.__run || {};
  if (!window.__runT) window.__runT = setInterval(() => Object.keys(window.__run).forEach((k) => { if (window.__run[k]) window.__ct[k] += 0.2; }), 200);
  window.__card._pics.forEach((el, i) => {
    const s = el && (el.tagName === 'HA-CAMERA-STREAM' ? el : null);
    const v = s && s.player.shadowRoot.querySelector('video');
    if (!v || v.__fake) return;
    v.__fake = true;
    window.__ct[i] = 0;
    Object.defineProperty(v, 'readyState', { get: () => (window.__ct[i] > 0 ? 4 : 0) });
    Object.defineProperty(v, 'currentTime', { get: () => window.__ct[i] });
  });
});
const run = (c, i, on = true) => c.run(([k, v]) => { window.__run[k] = v; }, [i, on]);
// Letzten Fortschritt künstlich zurückdatieren, statt 6 Sekunden zu warten
const age = (c, i) => c.run((k) => { const p = window.__card._prog.get(window.__card._pics[k]); if (p && p.at) p.at -= 7000; }, i);

test('#41 Einzelansicht: Verbinde … bis das Video läuft, dann LIVE; ohne Fortschritt Stockt, antippen verbindet neu', async () => {
  const c = await openCard(browser, server, { config: { cameras: [{ name: 'Garten', prefix: 'garten' }], auto_live: true, show_hub: false, language: 'de' }, hass: { states: CAM_STATES } });
  await wait(500);
  const badge = () => c.run(() => { const b = window.__card.shadowRoot.getElementById('badge'); return { text: b.textContent.trim(), act: b.classList.contains('act') }; });
  assert.deepEqual(await badge(), { text: 'Verbinde …', act: false });
  await fakeVideos(c);
  await run(c, 0);
  await wait(2200);
  assert.deepEqual(await badge(), { text: 'LIVE', act: false });
  await run(c, 0, false);
  await wait(1100);
  assert.equal((await badge()).text, 'LIVE');
  await age(c, 0);
  await wait(1100);
  assert.deepEqual(await badge(), { text: 'Stockt', act: true });
  const before = (await c.rec()).connects;
  await c.click('#badge');
  await wait(400);
  assert.ok((await c.rec()).connects > before);
  assert.equal((await badge()).text, 'Verbinde …');
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('#41 Raster: Hinweis pro Kachel; Stockt antippen verbindet nur diese Kachel neu und öffnet sie nicht', async () => {
  const c = await openCard(browser, server, { config: { ...TWO_CAMS, start_view: 'grid', language: 'de' }, hass: { states: CAM_STATES } });
  await wait(600);
  const cells = () => c.run(() => [...window.__card.shadowRoot.querySelectorAll('#grid .cell')].map((x) => { const s = x.querySelector('.cst'); return s.hidden ? '' : s.textContent.trim(); }));
  assert.deepEqual(await cells(), ['Verbinde …', 'Verbinde …']);
  await fakeVideos(c);
  await run(c, 0); await run(c, 1);
  await wait(2200);
  assert.deepEqual(await cells(), ['', '']);
  await run(c, 1, false);
  await wait(1100);
  await age(c, 1);
  await wait(1100);
  assert.deepEqual(await cells(), ['', 'Stockt']);
  const before = (await c.rec()).connects;
  await c.run(() => window.__card.shadowRoot.querySelector('#grid .cell[data-i="1"] .cst').click());
  await wait(400);
  assert.equal((await c.rec()).connects, before + 1);
  assert.equal(await c.run(() => window.__card._grid), true);
  assert.deepEqual(await cells(), ['', 'Verbinde …']);
  assert.deepEqual(c.errors, []);
  await c.close();
});

/* ---------- Qualität pro Kamera merken ---------- */
test('#49 Qualität pro Kamera: Wechsel zu einer Kamera ohne „Klar“ vergisst die Wahl nicht; gespeichert pro Gerät', async () => {
  const states = { ...CAM_STATES, 'camera.garten_hochauflosung': ['idle', { entity_picture: '/x.jpg' }] };
  const cfg = { ...TWO_CAMS, auto_live: false };
  let c = await openCard(browser, server, { config: cfg, hass: { states } });
  const q = () => c.run(() => window.__card._quality);
  await c.run(() => window.__card._setQuality('clear'));
  assert.equal(await q(), 'clear');
  // Eingang hat kein „Klar“: vorübergehend Flüssig
  await c.run(() => window.__card._select(1));
  await wait(200);
  assert.equal(await q(), 'fluent');
  // Zurück zum Garten: wieder Klar
  await c.run(() => window.__card._select(0));
  await wait(200);
  assert.equal(await q(), 'clear');
  const stored = await c.run(() => localStorage.getItem('reolink-app-card:quality_cams'));
  assert.deepEqual(JSON.parse(stored), { 'garten|0': 'clear' });
  await c.close();
  // Neu geladen, Start auf dem Eingang mit eigener Wahl Flüssig: Garten bleibt Klar
  c = await openCard(browser, server, { config: cfg, hass: { states }, storage: { 'reolink-app-card:quality_cams': JSON.stringify({ 'garten|0': 'clear', 'eingang|0': 'fluent' }), 'reolink-app-card:quality': 'fluent' } });
  await wait(200);
  assert.equal(await q(), 'clear');
  await c.run(() => window.__card._select(1));
  await wait(200);
  assert.equal(await q(), 'fluent');
  await c.close();
});

test('#49 default_quality: clear gilt für Kameras ohne eigene Wahl, die nächstbeste Stufe, wenn „Klar“ fehlt', async () => {
  const states = { ...CAM_STATES, 'camera.garten_hochauflosung': ['idle', {}], 'camera.eingang_ausgewogen': ['idle', {}] };
  const c = await openCard(browser, server, { config: { ...TWO_CAMS, auto_live: false, default_quality: 'clear' }, hass: { states } });
  await wait(200);
  assert.equal(await c.run(() => window.__card._quality), 'clear');
  await c.run(() => window.__card._select(1));
  await wait(200);
  assert.equal(await c.run(() => window.__card._quality), 'balanced');
  await c.close();
});

/* ---------- Abspielrichtung (playback_order) ---------- */
const playingStart = (c) => c.run(() => window.__card._playing && window.__card._playing.start);
const playIdx = (c, i) => c.run((k) => window.__card._play(window.__card._visibleFiles[k]), i);
const nextVisible = (c) => c.run(() => window.__card.shadowRoot.getElementById('next').style.display !== 'none');

test('#52 Standard: nächster Clip ist der ältere; playback_order: oldest_first spielt in zeitlicher Reihenfolge', async () => {
  let c = await openPlay();
  const starts = await c.run(() => window.__card._visibleFiles.map((f) => f.start));
  // Liste: neuester Clip oben
  assert.ok(starts[0] > starts[1]);
  await playIdx(c, 1); await wait(300);
  await c.click('#next'); await wait(300);
  assert.equal(await playingStart(c), starts[2]);
  await c.close();

  c = await openPlay({ playback_order: 'oldest_first' });
  await playIdx(c, 1); await wait(300);
  await c.click('#next'); await wait(300);
  assert.equal(await playingStart(c), starts[0]);
  // Neuester Clip: kein „Nächster Clip“ mehr, Ende des Clips hält an
  assert.equal(await nextVisible(c), false);
  await c.run(() => window.__card._playNext(true)); await wait(200);
  assert.equal(await c.run(() => !!window.__card._playing), false);
  await c.close();

  // Pro Kamera vor der Karte
  c = await openPlay({ playback_order: 'oldest_first', cameras: [{ name: 'Garten', prefix: 'garten', media_name: 'Garten', playback_order: 'newest_first' }] });
  await playIdx(c, 1); await wait(300);
  await c.click('#next'); await wait(300);
  assert.equal(await playingStart(c), starts[2]);
  assert.deepEqual(c.errors, []);
  await c.close();
});
