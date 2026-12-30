import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampView, fisheyeOptions, lookAt, viewBasis } from '../../src/fisheye.js';

const near = (a, b, msg) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${msg || ''} ${a} ≠ ${b}`));
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
/* Wo die Mitte des Blicks im quadratischen Kamerabild liegt (0–1, y nach unten) */
const centre = (pan, tilt, mount) => {
  const [x, y, z] = viewBasis({ pan, tilt }, mount).fwd, r = Math.acos(z) / (Math.PI / 2) / 2 / (Math.hypot(x, y) || 1);
  return [0.5 + x * r, 0.5 - y * r];
};

test('Optionen: aus, Startansicht je Montage, ungültige Werte', () => {
  assert.equal(fisheyeOptions({}), null);
  assert.equal(fisheyeOptions({ fisheye: false }), null);
  assert.equal(fisheyeOptions({ fisheye: 'off' }), null);
  assert.deepEqual(fisheyeOptions({ fisheye: 'wall' }).home, { pan: 0, tilt: 0, zoom: 1 });
  assert.equal(fisheyeOptions({ fisheye: 'desk' }).home.tilt, 45);
  assert.deepEqual(fisheyeOptions({ fisheye: 'ceiling', fisheye_tilt: -500, fisheye_zoom: 'x', fisheye_pan: null }).home, { pan: 0, tilt: -90, zoom: 1 });
});

test('Wand: Mitte, 45° rechts und 45° hoch liegen auf dem halben Radius', () => {
  const mount = 'wall';
  near(centre(0, 0, mount), [0.5, 0.5]);
  near(centre(45, 0, mount), [0.75, 0.5]);
  near(centre(0, 45, mount), [0.5, 0.25]);
});

test('Decke: senkrecht nach unten ist die Mitte, oben im Bild ist vorne, Osten rechts', () => {
  const mount = 'ceiling';
  near(centre(0, -90, mount), [0.5, 0.5]);
  near(centre(0, 0, mount), [0.5, 0]);
  near(centre(90, -45, mount), [0.75, 0.5]);
});

test('Tisch: senkrecht nach oben ist die Mitte, rechts/links gespiegelt zur Decke', () => {
  const mount = 'desk';
  near(centre(0, 90, mount), [0.5, 0.5]);
  near(centre(90, 45, mount), [0.25, 0.5]);
});

test('keine Spiegelung: die Achsen bilden in jeder Montage ein Rechtssystem wie das Kamerabild', () => {
  for (const m of ['ceiling', 'wall', 'desk']) {
    const { right: r, up: u, fwd: f } = viewBasis({ pan: 33, tilt: -21 }, m);
    const cross = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]];
    // x rechts, y oben, z von der Kamera weg: linkshändig, also rechts × oben = +vorne in diesen Koordinaten
    near(cross, f, m);
    assert.ok(Math.abs(dot(r, u)) < 1e-9 && Math.abs(dot(r, f)) < 1e-9);
  }
});

test('Grenzen: Decke dreht endlos, Horizont und Bildrand bleiben ausserhalb', () => {
  const ceil = fisheyeOptions({ fisheye: 'ceiling' }), wall = fisheyeOptions({ fisheye: 'wall' }), desk = fisheyeOptions({ fisheye: 'desk' });
  assert.equal(clampView({ pan: 190, tilt: -45, zoom: 1 }, ceil, 100, 100).pan, -170);
  near([clampView({ pan: 0, tilt: 30, zoom: 1 }, ceil, 100, 100).tilt], [-45]);
  assert.equal(clampView({ pan: 0, tilt: -120, zoom: 1 }, ceil, 100, 100).tilt, -90);
  near([clampView({ pan: 0, tilt: -30, zoom: 1 }, desk, 100, 100).tilt], [45]);
  near([clampView({ pan: 89, tilt: 0, zoom: 1 }, wall, 100, 100).pan], [45]);
  assert.equal(clampView({ pan: 0, tilt: 0, zoom: 99 }, wall).zoom, 8);
});

test('lookAt holt den angetippten Punkt in die Mitte', () => {
  for (const mount of ['ceiling', 'wall', 'desk']) {
    const o = fisheyeOptions({ fisheye: mount }), view = clampView({ pan: 10, tilt: o.home.tilt, zoom: 3 }, o, 400, 200);
    // Punkt 100 px rechts und 40 px über der Mitte; Brennweite 600 px
    const b = viewBasis(view, mount), ray = b.fwd.map((v, i) => v + b.right[i] / 6 + b.up[i] / 15), len = Math.hypot(...ray);
    near(viewBasis(lookAt(300, 60, 400, 200, view, o), mount).fwd, ray.map((v) => v / len), mount);
  }
});
