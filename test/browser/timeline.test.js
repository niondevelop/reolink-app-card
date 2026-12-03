import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { CAM_STATES, launch, openCard, startServer, wait } from './helpers.js';

let browser, server;
before(async () => { server = await startServer(); browser = await launch(); });
after(async () => { await browser.close(); await server.close(); });

const FILES = ['06:00:00 0:00:30 Person', '12:00:00 0:00:20 Vehicle', '18:00:00 0:00:20 Animal'];
const open = async () => {
  const c = await openCard(browser, server, { config: { cameras: [{ name: 'Garten', prefix: 'garten', media_name: 'Garten' }], auto_live: false, show_hub: false },
    hass: { states: CAM_STATES, mediaCameras: ['Garten'], files: FILES } });
  await c.click('#m-play');
  await wait(400);
  return c;
};
const clickAt = async (c, hour) => {
  const r = await c.run(() => { const b = window.__card.shadowRoot.getElementById('tlbar').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
  await c.page.mouse.click(r.x + (r.w * hour) / 24, r.y + r.h / 2);
  await wait(200);
};

test('Tippen auf eine Lücke der Zeitleiste spielt den nächsten Clip, der laufende ist markiert', async () => {
  const c = await open();
  await clickAt(c, 9);
  assert.equal((await c.info()).playing, '12:00:00');
  const marked = await c.run(() => [...window.__card.shadowRoot.querySelectorAll('#tlbar i.cur')].length);
  assert.equal(marked, 1);
  assert.equal(await c.run(() => window.__card.shadowRoot.getElementById('ph').style.display), '');
  await clickAt(c, 23);
  assert.equal((await c.info()).playing, '18:00:00');
  await c.close();
});

test('Tastenkürzel: Leertaste startet, Pfeile wechseln den Clip', async () => {
  const c = await open();
  await c.run(() => window.__card.shadowRoot.getElementById('stage').focus());
  await c.run(() => window.__card.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, composed: true })));
  await wait(200);
  assert.equal((await c.info()).playing, '18:00:00');
  await c.run(() => window.__card.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, composed: true })));
  await wait(200);
  assert.equal((await c.info()).playing, '12:00:00');
  await c.run(() => window.__card.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, composed: true })));
  await wait(200);
  assert.equal((await c.info()).playing, '18:00:00');
  await c.close();
});

test('Vorschaubilder: nur sichtbare Zeilen laden, beim Scrollen abbrechen', async () => {
  const files = Array.from({ length: 40 }, (_, i) => ({
    title: `12:${String(i).padStart(2, '0')}:00 0:00:20 Person`,
    ...(i !== 38 && { thumbnail: `/api/reolink/thumbnail/test/${i}` }),
  }));
  const c = await openCard(browser, server, {
    config: { cameras: [{ prefix: 'garten', media_name: 'Garten' }], auto_live: false, show_hub: false },
    hass: { states: CAM_STATES, mediaCameras: ['Garten'], files },
  });
  try {
    await c.run(() => {
      window.__thumbs = { started: [], aborted: [] };
      window.__card._hass.fetchWithAuth = (path, { signal }) => {
        window.__thumbs.started.push(path);
        if (path.endsWith('/0')) {
          const canvas = document.createElement('canvas');
          return new Promise((resolve) => canvas.toBlob((blob) => resolve(new Response(blob))));
        }
        if (+path.split('/').pop() < 15) return Promise.resolve(new Response(null, { status: 404 }));
        return new Promise((resolve, reject) => signal.addEventListener('abort', () => {
          window.__thumbs.aborted.push(path);
          reject(signal.reason);
        }, { once: true }));
      };
    });
    await c.click('#m-play');
    await c.page.waitForFunction(() => window.__thumbs.started.length === 3);
    assert.ok((await c.run(() => window.__thumbs.started)).every((path) => +path.split('/').pop() > 25));
    assert.equal(await c.page.locator('reolink-app-card .item[data-i="1"] img').count(), 0);
    await c.run(() => {
      const list = window.__card.shadowRoot.getElementById('list');
      list.scrollTop = list.scrollHeight;
      list.scrollIntoView({ block: 'end' });
    });
    await c.page.locator('reolink-app-card img.loaded[data-thumbnail$="/0"]').waitFor({ state: 'attached', timeout: 5000 });
    // Mit Vorschaubild bleibt das farbige Symbol klein unten rechts (Abzeichen), ohne Vorschaubild wie bisher
    const badge = await c.run(() => { const img = window.__card.shadowRoot.querySelector('img.loaded[data-thumbnail$="/0"]'), ei = img.parentElement, ic = ei.querySelector('ha-icon');
      const a = ei.getBoundingClientRect(), b = ic.getBoundingClientRect();
      return { thumb: ei.classList.contains('thumb'), icon: !!ic.getAttribute('icon'), corner: b.right > a.right - 6 && b.bottom > a.bottom - 6 && b.width < a.width / 2 }; });
    assert.deepEqual(badge, { thumb: true, icon: true, corner: true });
    const failed = c.page.locator('reolink-app-card .item').filter({ hasText: '12:01:00' });
    assert.equal(await failed.locator('.ei.thumb').count(), 0);
    assert.ok((await c.run(() => window.__thumbs.started)).includes('/api/reolink/thumbnail/test/1'));
    assert.equal(await failed.locator('.ei img[src]').count(), 0);
    assert.ok(await failed.locator('.ei ha-icon').getAttribute('icon'));
    assert.equal(await failed.locator('.ei img').evaluate((image) => getComputedStyle(image).opacity), '0');
    assert.equal(await c.run(() => window.__thumbs.aborted.length), 3);
    assert.deepEqual(c.errors, []);
  } finally { await c.close(); }
});

test('Vorschaubilder: Clipstart bricht laufende Anfragen ab und hat Vorrang', async () => {
  const c = await openCard(browser, server, {
    config: { cameras: [{ prefix: 'garten', media_name: 'Garten' }], auto_live: false, show_hub: false },
    hass: {
      states: CAM_STATES, mediaCameras: ['Garten'],
      files: FILES.map((title, i) => ({ title, thumbnail: `/api/reolink/thumbnail/test/${i}` })),
    },
  });
  try {
    await c.run(() => {
      const hass = window.__card._hass;
      const callWS = hass.callWS.bind(hass);
      window.__thumbs = { started: 0, aborted: 0 };
      hass.fetchWithAuth = (_path, { signal }) => {
        window.__thumbs.started++;
        return new Promise((_resolve, reject) => signal.addEventListener('abort', () => {
          window.__thumbs.aborted++;
          reject(signal.reason);
        }, { once: true }));
      };
      hass.callWS = (args) => args.type === 'media_source/resolve_media'
        ? new Promise((resolve) => { window.__finishResolve = () => resolve(callWS(args)); }) : callWS(args);
    });
    await c.click('#m-play');
    await c.page.waitForFunction(() => window.__thumbs.started === 3);
    await c.click('#list .item');
    assert.deepEqual(await c.run(() => window.__thumbs), { started: 3, aborted: 3 });
    await wait(250);
    assert.equal(await c.run(() => window.__thumbs.started), 3);
    await c.run(() => window.__finishResolve());
    await c.page.waitForFunction(() => window.__thumbs.started > 3);
    assert.deepEqual(c.errors, []);
  } finally { await c.close(); }
});

test('thumbnails: false zeigt nur die Symbole', async () => {
  const c = await openCard(browser, server, {
    config: { cameras: [{ prefix: 'garten', media_name: 'Garten' }], auto_live: false, show_hub: false, thumbnails: false },
    hass: { states: CAM_STATES, mediaCameras: ['Garten'], files: FILES.map((title, i) => ({ title, thumbnail: `/api/reolink/thumbnail/test/${i}` })) },
  });
  await c.click('#m-play');
  await wait(400);
  assert.equal(await c.run(() => window.__card.shadowRoot.querySelectorAll('#list img[data-thumbnail]').length), 0);
  assert.ok(await c.run(() => window.__card.shadowRoot.querySelectorAll('#list .ei ha-icon').length) > 0);
  await c.close();
});
