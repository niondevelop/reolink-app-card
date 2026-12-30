import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampView, fisheyeOptions, lookAt, pixelRay, rayToUv, viewBasis } from '../../src/fisheye.js';

const near = (a, b, msg) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${msg || ''} ${a} ≠ ${b}`));
const centre = (view, c, sw = 1000, sh = 1000) => rayToUv(viewBasis(view, c.fisheye).fwd, fisheyeOptions(c), sw, sh);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);

test('Optionen: aus, true = Decke, Startansicht je Montage, ungültige Werte', () => {
  assert.equal(fisheyeOptions({}), null);
  assert.equal(fisheyeOptions({ fisheye: false }), null);
  assert.equal(fisheyeOptions({ fisheye: 'off' }), null);
  assert.equal(fisheyeOptions({ fisheye: true }).mount, 'ceiling');
  assert.deepEqual(fisheyeOptions({ fisheye: 'wall' }).home, { pan: 0, tilt: 0, zoom: 1 });
  assert.equal(fisheyeOptions({ fisheye: 'desk' }).home.tilt, 45);
  assert.deepEqual(fisheyeOptions({ fisheye: 'ceiling', fisheye_tilt: -500, fisheye_zoom: 'x' }).home, { pan: 0, tilt: -90, zoom: 1 });
});

test('Wand: Mitte, 45° rechts und 45° hoch liegen auf dem halben Radius', () => {
  const c = { fisheye: 'wall' };
  near(centre({ pan: 0, tilt: 0 }, c), [0.5, 0.5]);
  near(centre({ pan: 45, tilt: 0 }, c), [0.75, 0.5]);
  near(centre({ pan: 0, tilt: 45 }, c), [0.5, 0.25]);
});

test('Decke: senkrecht nach unten ist die Mitte, oben im Bild ist vorne, Osten rechts', () => {
  const c = { fisheye: 'ceiling' };
  near(centre({ pan: 0, tilt: -90 }, c), [0.5, 0.5]);
  near(centre({ pan: 0, tilt: 0 }, c), [0.5, 0]);
  near(centre({ pan: 90, tilt: -45 }, c), [0.75, 0.5]);
});

test('Tisch: senkrecht nach oben ist die Mitte, rechts/links gespiegelt zur Decke', () => {
  const c = { fisheye: 'desk' };
  near(centre({ pan: 0, tilt: 90 }, c), [0.5, 0.5]);
  near(centre({ pan: 90, tilt: 45 }, c), [0.25, 0.5]);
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

test('Bildkreis: 16:9-Quelle, Mitte und Grösse einstellbar, ausserhalb kein Bild', () => {
  near(centre({ pan: 45, tilt: 0 }, { fisheye: 'wall' }, 1600, 900), [0.5 + 225 / 1600, 0.5]);
  near(centre({ pan: 45, tilt: 0 }, { fisheye: 'wall', fisheye_x: 40, fisheye_radius: 50 }), [0.525, 0.5]);
  assert.equal(centre({ pan: 80, tilt: 0 }, { fisheye: 'wall', fisheye_fov: 140 }), null);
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
    const ray = pixelRay(300, 60, 400, 200, view, mount), len = Math.hypot(...ray);
    near(viewBasis(lookAt(300, 60, 400, 200, view, o), mount).fwd, ray.map((v) => v / len), mount);
  }
});
