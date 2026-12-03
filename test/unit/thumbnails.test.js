import { test } from 'node:test';
import assert from 'node:assert/strict';
import { observeThumbnails } from '../../src/card/thumbnails.js';

function setup(t, count, paused = false) {
  const clock = t.mock.timers;
  clock.enable({ apis: ['setTimeout'] });
  let observer;
  globalThis.IntersectionObserver = class {
    constructor(notify) { this.notify = notify; observer = this; }
    observe() {}
    disconnect() { this.disconnected = true; }
  };
  t.after(() => { delete globalThis.IntersectionObserver; });

  const images = Array.from({ length: count }, () => ({ hasAttribute: () => false }));
  const requests = [];
  const loader = observeThumbnails(images, (image, signal) =>
    new Promise((finish) => requests.push({ image, signal, finish })), paused);
  t.after(() => loader.dispose());
  const change = (...entries) => observer.notify(entries.map(([index, isIntersecting]) => ({
    target: images[index], isIntersecting,
  })));
  return { clock, observer, images, requests, loader, change };
}

test('Schnelles Scrollen lädt nur Zeilen, die nach der Pause noch sichtbar sind', (t) => {
  const { clock, images, requests, change } = setup(t, 3);
  change([0, true]);
  clock.tick(100);
  change([0, false], [1, true]);
  clock.tick(100);
  change([1, false], [2, true]);
  clock.tick(149);
  assert.equal(requests.length, 0);
  clock.tick(1);
  assert.deepEqual(requests.map(({ image }) => image), [images[2]]);
});

test('Erneut sichtbare Zeile lädt erst nach Abschluss ihrer abgebrochenen Anfrage', async (t) => {
  const { clock, images, requests, change } = setup(t, 4);
  change([0, true], [1, true], [2, true]);
  clock.tick(150);
  change([0, false], [0, true], [3, true]);
  assert.equal(requests[0].signal.aborted, true);
  clock.tick(150);
  requests[1].finish();
  await Promise.resolve();
  assert.equal(requests[3].image, images[3]);
  requests[0].finish();
  await Promise.resolve();
  assert.equal(requests[4].image, images[0]);
  assert.equal(requests[4].signal.aborted, false);
});

test('Beim Entfernen werden laufende und wartende Anfragen nicht wieder gestartet', async (t) => {
  const { clock, observer, requests, loader, change } = setup(t, 5, true);
  change([0, true], [1, true], [2, true], [3, true]);
  clock.tick(150);
  assert.equal(requests.length, 0);
  loader.resume();
  clock.tick(150);
  assert.equal(requests.length, 3);
  loader.dispose();
  assert.equal(observer.disconnected, true);
  assert.ok(requests.every(({ signal }) => signal.aborted));
  requests.forEach(({ finish }) => finish());
  change([4, true]); // bereits zugestellter Callback des alten Observers
  await Promise.resolve();
  clock.tick(150);
  assert.equal(requests.length, 3);
});
