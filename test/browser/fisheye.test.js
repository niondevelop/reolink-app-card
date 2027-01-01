import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

const STATES = { 'camera.garten_standardauflosung': ['idle', { entity_picture: '/x.jpg' }], 'camera.eingang_standardauflosung': ['idle', { entity_picture: '/y.jpg' }] };
const cfg = (fe = {}, rest = {}) => ({ cameras: [{ name: 'Garten', prefix: 'garten', fisheye: 'ceiling', fisheye_tilt: -30, ...fe }, { name: 'Eingang', prefix: 'eingang' }], auto_live: false, show_hub: false, ...rest });

/* Deckenkamera in einem Raum, unabhängig vom Code der Karte berechnet: oben im Bild Norden (rot), rechts Osten (grün),
   unten Süden (blau), links Westen (gelb), Boden grau. Läuft im Browser und liefert eine Daten-URL. */
const room = () => {
  const n = 512, cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d'), im = g.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n * 2 - 1, y = 1 - (j + 0.5) / n * 2, r = Math.hypot(x, y), k = (j * n + i) * 4;
    im.data[k + 3] = 255;
    if (r > 1) continue;
    const th = r * Math.PI / 2, e = x / r * Math.sin(th), no = y / r * Math.sin(th), down = Math.cos(th);
    const wall = 2 / Math.max(Math.abs(e), Math.abs(no));
    const c = 1.2 / down < wall ? [128, 128, 128] : Math.abs(no) > Math.abs(e) ? (no > 0 ? [255, 0, 0] : [0, 0, 255]) : (e > 0 ? [0, 255, 0] : [255, 255, 0]);
    im.data.set(c, k);
  }
  g.putImageData(im, 0, 0);
  return cv;
};
const NAMES = { '255,0,0': 'Nord', '0,255,0': 'Ost', '0,0,255': 'Süd', '255,255,0': 'West', '128,128,128': 'Boden', '0,0,0': 'schwarz' };

const open = async (config = cfg(), extra = {}) => {
  const c = await openCard(browser, server, { config, hass: { states: STATES, ...extra } });
  const png = Buffer.from((await c.run(`(${room})().toDataURL()`)).split(',')[1], 'base64');
  await c.page.route(/\/[xy]\.jpg/, (r) => r.fulfill({ contentType: 'image/png', body: png }));
  await c.run(() => { const k = window.__card; k._loadSnap(0, true); k._loadSnap(1, true); k._update(); });
  await wait(300);
  // Farbe an einer Stelle (0–1) des entzerrten Bilds; gleich nach dem Zeichnen auslesen (WebGL leert danach den Puffer)
  c.at = async (x, y, idx = 0) => {
    const rgb = await c.run(([a, b, i]) => {
      const k = window.__card, cam = k._cams[i], s = k._feSurf && k._feSurf.get(cam);
      if (!s) return null;
      s.sig = ''; cancelAnimationFrame(k._feRaf); k._feFrame();
      const t = document.createElement('canvas'); t.width = s.canvas.width; t.height = s.canvas.height;
      const g = t.getContext('2d'); g.drawImage(s.canvas, 0, 0);
      return [...g.getImageData(Math.floor(a * t.width), Math.floor(b * t.height), 1, 1).data].slice(0, 3);
    }, [x, y, idx]);
    return rgb && (NAMES[rgb.join()] || rgb.join());
  };
  c.view = () => c.run(() => window.__card._feView());
  c.stage = () => c.run(() => { const r = window.__card.shadowRoot.getElementById('stage').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  return c;
};
/* Laufendes Video mit dem Raum als Bild in ein Video-Element geben */
const feed = (c, sel) => c.run(`(() => { const cv = (${room})(); const g = cv.getContext('2d'); setInterval(() => g.drawImage(cv, 0, 0), 40);
  const v = ${sel}; v.muted = true; v.srcObject = cv.captureStream(25); return v.play().catch(() => {}); })()`);

test('Decke: Vorschaubild entzerrt, richtig herum und nicht gespiegelt; Schwenken dreht durch den Raum', async () => {
  const c = await open(cfg({ fisheye_zoom: 0.7 }));
  assert.equal(await c.at(0.5, 0.1), 'Nord');
  assert.equal(await c.at(0.5, 0.95), 'Boden');
  assert.equal(await c.at(0.01, 0.1), 'West');
  assert.equal(await c.at(0.99, 0.1), 'Ost');
  await c.run(() => window.__card._feSet({ pan: 90 }));
  assert.equal(await c.at(0.5, 0.1), 'Ost');
  assert.equal(await c.at(0.99, 0.1), 'Süd');
  await c.run(() => window.__card._feSet({ pan: 0, tilt: -90 }));
  assert.equal(await c.at(0.5, 0.5), 'Boden');
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Ziehen, Mausrad, Doppeltipp und Zurücksetzen', async () => {
  const c = await open(cfg({ fisheye_zoom: 2 }));
  const [x, y, w, h] = await c.stage(), start = await c.view();
  await c.page.mouse.move(x + w * 0.3, y + h * 0.4);
  await c.page.mouse.down(); await c.page.mouse.move(x + w * 0.3 + 100, y + h * 0.4 + 30, { steps: 5 }); await c.page.mouse.up();
  const v = await c.view();
  assert.ok(v.pan < start.pan - 5, 'nach rechts ziehen schaut nach links');
  assert.ok(v.tilt > start.tilt + 2, 'nach unten ziehen schaut nach oben');
  await c.page.mouse.wheel(0, -100);
  await wait(50);
  assert.ok((await c.view()).zoom > 2);
  const btn = (id) => c.run((i) => window.__card.shadowRoot.getElementById(i).style.display !== 'none', id);
  assert.equal(await btn('unzoom'), true);
  await c.click('#unzoom');
  assert.deepEqual(await c.view(), start);
  assert.equal(await btn('unzoom'), false);
  await wait(400);
  await c.page.mouse.dblclick(x + w * 0.8, y + h / 2);
  assert.ok((await c.view()).zoom === 4 && (await c.view()).pan > 5);
  await wait(400);
  await c.page.mouse.dblclick(x + w * 0.3, y + h * 0.4);
  assert.deepEqual(await c.view(), start);
  await c.close();
});

test('Steuerkreuz bewegt den Blick ohne Dienstaufruf', async () => {
  const c = await open();
  await c.click('[data-id="ptz"]');
  await wait(100);
  const hold = async (k, ms) => {
    const [x, y] = await c.run((d) => { const r = window.__card.shadowRoot.querySelector(`[data-k="${d}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, k);
    await c.page.mouse.move(x, y); await c.page.mouse.down(); await wait(ms); await c.page.mouse.up(); await wait(50);
  };
  await hold('ptz_right', 400);
  const a = (await c.view()).pan;
  assert.ok(a > 8 && a < 45, `pan ${a}`);
  await wait(150);
  assert.equal((await c.view()).pan, a, 'nach dem Loslassen steht der Blick');
  await hold('ptz_zoom_in', 200);
  assert.ok((await c.view()).zoom > 1.05);
  await hold('ptz_left', 50);
  assert.ok((await c.view()).pan < a);
  await c.click('#pstop');
  assert.equal((await c.view()).pan, 0);
  assert.deepEqual((await c.rec()).calls, []);
  await c.close();
});

test('Originalbild umschalten; Kamera ohne fisheye bleibt wie bisher', async () => {
  const c = await open();
  const has = () => wait(50).then(() => c.run(() => ({ fe: !!window.__card.shadowRoot.querySelector('.media canvas.fe'), ptz: !!window.__card.shadowRoot.querySelector('[data-id="ptz"]'), btn: window.__card.shadowRoot.getElementById('fe-raw').style.display !== 'none' })));
  assert.deepEqual(await has(), { fe: true, ptz: true, btn: true });
  await c.click('#fe-raw');
  assert.deepEqual(await has(), { fe: false, ptz: false, btn: true });
  await c.click('#fe-raw');
  assert.deepEqual(await has(), { fe: true, ptz: true, btn: true });
  await c.run(() => window.__card._select(1));
  assert.deepEqual(await has(), { fe: false, ptz: false, btn: false });
  await c.close();
});

test('Livebild: das Video des Players wird entzerrt, nach dem Stoppen das neue Vorschaubild', async () => {
  const c = await open(cfg({ fisheye_pan: 90 }));
  await c.run(() => window.__card._startLive());
  await wait(200);
  await feed(c, 'window.__card._liveVideo()');
  await wait(800);
  assert.equal(await c.run(() => { const k = window.__card; return k._feSurf.get(k._cam).src === k._liveVideo(); }), true);
  assert.equal(await c.at(0.5, 0.1), 'Ost');
  await c.run(() => window.__card._stopLive());
  await wait(300);
  assert.equal(await c.run(() => { const k = window.__card; return k._feSurf.get(k._cam).src === k.$('prev'); }), true);
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Aufnahme: entzerrt über dem Video, die Bedienleiste des Videos bleibt frei; danach ohne Reste', async () => {
  const c = await open(cfg(), { mediaCameras: ['Garten'], files: ['08:00:00 0:00:30 Person'] });
  await c.run(() => { const k = window.__card; k.$('video').style.opacity = '0.9'; k._playing = { time: '08:00', start: 0, dur: 30, types: ['person'] }; k._update(); });
  await feed(c, "window.__card.$('video')");
  await wait(500);
  assert.equal(await c.at(0.5, 0.1), 'Nord');
  const m = await c.run(() => { const k = window.__card, h = (e) => e.getBoundingClientRect(); return { cv: h(k.shadowRoot.querySelector('.fe')).bottom, v: h(k.$('video')).top, vh: h(k.$('video')).height }; });
  assert.ok(Math.abs(m.cv - m.v) < 1 && m.vh === 56, JSON.stringify(m));
  // Originalbild während der Aufnahme: das Video bekommt seine eigene Darstellung zurück
  await c.click('#fe-raw');
  await wait(100);
  assert.equal(await c.run(() => window.__card.$('video').style.cssText), 'opacity: 0.9;');
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Raster: nur die Fischaugen-Kachel wird entzerrt; dieselbe Kamera zweimal mit eigener Blickrichtung', async () => {
  const c = await open({ ...cfg(), cameras: [{ name: 'A', prefix: 'garten', fisheye: 'ceiling', fisheye_tilt: -25 }, { name: 'B', prefix: 'eingang' }, { name: 'C', prefix: 'garten', fisheye: 'ceiling', fisheye_tilt: -25, fisheye_pan: 180 }] });
  await c.run(() => { window.__card._setGrid(true); window.__card._loadSnap(2, true); });
  await wait(300);
  assert.equal(await c.run(() => window.__card.shadowRoot.querySelectorAll('.cell canvas.fe').length), 2);
  assert.equal(await c.at(0.5, 0.1, 0), 'Nord');
  assert.equal(await c.at(0.5, 0.1, 2), 'Süd');
  await c.close();
});

test('ohne WebGL: Hinweis und Originalbild, kein Fehler', async () => {
  const c = await openCard(browser, server, { config: cfg(), hass: { states: STATES } });
  await c.run(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await c.run((k) => window.__card.setConfig(k), cfg());
  await wait(300);
  assert.match((await c.info()).toast, /entzerren/);
  assert.equal(await c.run(() => !!window.__card.shadowRoot.querySelector('canvas.fe')), false);
  assert.equal(await c.run(() => window.__card.$('fe-raw').style.display), 'none');
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Karte aushängen gibt WebGL frei, wieder einhängen zeigt das Bild erneut', async () => {
  const c = await open();
  await c.run(() => { window.__p = window.__card.parentNode; window.__card.remove(); });
  assert.equal(await c.run(() => window.__card._feSurf.size), 0);
  await c.run(() => window.__p.appendChild(window.__card));
  await wait(200);
  assert.equal(await c.at(0.5, 0.1), 'Nord');
  await c.close();
});

test('verlorener WebGL-Kontext: die Zeichenfläche wird neu aufgebaut', async () => {
  const c = await open();
  await c.run(() => { const k = window.__card; k._feSurf.get(k._cam).gl.getExtension('WEBGL_lose_context').loseContext(); });
  await wait(100);
  await c.run(() => window.__card._update());
  await wait(200);
  assert.equal(await c.at(0.5, 0.1), 'Nord');
  assert.deepEqual(c.errors, []);
  await c.close();
});

test('Aufnahme als HLS: das entzerrte Bild liegt über dem Player von Home Assistant, seine Bedienleiste bleibt frei', async () => {
  const c = await open(cfg(), { mediaCameras: ['Garten'], files: ['08:00:00 0:00:40 Person'], hls: true });
  await c.click('#m-play');
  await wait(400);
  await c.run(() => window.__card.shadowRoot.querySelector('#list .item').click());
  await wait(400);
  await feed(c, 'window.__card._vid()');
  await wait(400);
  assert.equal(await c.at(0.5, 0.1), 'Nord');
  // Das Canvas nimmt sonst keine Zeiger an und wäre für elementFromPoint unsichtbar
  const top = await c.run(() => {
    const k = window.__card, r = k.$('stage').getBoundingClientRect(), at = (y) => k.shadowRoot.elementFromPoint(r.x + r.width * 0.3, y).localName;
    k.shadowRoot.querySelector('.fe').style.pointerEvents = 'auto';
    return [at(r.y + r.height * 0.4), at(r.bottom - 10)];
  });
  assert.deepEqual(top, ['canvas', 'ha-hls-player']);
  await c.close();
});
