/* Fischauge entzerren: Blickrichtung → Strahl der Linse → Bildpunkt.
   Linsenmodell äquidistant: Abstand von der Bildmitte proportional zum Winkel zur Linsenachse.
   Achsen der Linse: x rechts und y oben im Bild, z in Blickrichtung der Kamera. */

export const FE_MOUNTS = ['ceiling', 'wall', 'desk'];
export const FE_ZOOM = [0.6, 8];

const RAD = Math.PI / 180;
const TILT = { ceiling: -45, wall: 0, desk: 45 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* Optionen fisheye und fisheye_… einer Kamera; null = kein Fischauge */
export function fisheyeOptions(c) {
  if (!FE_MOUNTS.includes(c.fisheye)) return null;
  const num = (k, def, a, b) => clamp(Number.isFinite(+c[`fisheye_${k}`]) ? +c[`fisheye_${k}`] : def, a, b);
  return {
    mount: c.fisheye,
    half: num('fov', 180, 90, 240) / 2 * RAD,
    x: num('x', 50, 0, 100) / 100,
    y: num('y', 50, 0, 100) / 100,
    r: num('radius', 100, 20, 250) / 100,
    home: { pan: num('pan', 0, -180, 180), tilt: num('tilt', TILT[c.fisheye], -90, 90), zoom: num('zoom', 1, ...FE_ZOOM) },
  };
}

/* Brennweite in Pixeln: bei Zoom 1 zeigt die längere Seite 90° */
export const focalPx = (zoom, w, h) => (Math.max(w, h) / 2) * zoom;

/* Blick so begrenzen, dass der Rand des Bildkreises ausserhalb bleibt. Decke und Tisch drehen endlos. */
export function clampView({ pan, tilt, zoom }, { mount, half }, w, h) {
  zoom = clamp(zoom, ...FE_ZOOM);
  const f = focalPx(zoom, w, h);
  const maxPan = Math.max(0, (half - Math.atan(w / 2 / f)) / RAD), maxTilt = (half - Math.atan(h / 2 / f)) / RAD;
  if (mount === 'wall') {
    const t = clamp(maxTilt, 0, 90);
    return { pan: clamp(pan, -maxPan, maxPan), tilt: clamp(tilt, -t, t), zoom };
  }
  const edge = clamp(maxTilt - 90, -90, 90);
  return { pan: ((pan + 540) % 360 + 360) % 360 - 180, tilt: mount === 'ceiling' ? clamp(tilt, -90, edge) : clamp(tilt, -edge, 90), zoom };
}

/* Achsen des Blicks in Koordinaten der Linse. Welt: Ost, oben, Nord; pan positiv nach rechts, tilt nach oben.
   Bei Decke und Tisch liegt Norden am oberen Rand des Kamerabilds; bei der Wand sind Welt und Linse gleich. */
export function viewBasis({ pan, tilt }, mount) {
  const sp = Math.sin(pan * RAD), cp = Math.cos(pan * RAD), st = Math.sin(tilt * RAD), ct = Math.cos(tilt * RAD);
  const lens = { ceiling: ([e, u, n]) => [e, n, -u], wall: (v) => v, desk: ([e, u, n]) => [-e, n, u] }[mount];
  return { right: lens([cp, 0, -sp]), up: lens([-sp * st, ct, -cp * st]), fwd: lens([sp * ct, st, cp * ct]) };
}

/* Blick, der den Punkt x/y der Ausgabe in die Mitte holt */
export function lookAt(x, y, w, h, view, o) {
  const { right, up, fwd } = viewBasis(view, 'wall'), f = focalPx(view.zoom, w, h);
  const [e, u, n] = fwd.map((v, i) => v + right[i] * (x - w / 2) / f + up[i] * (h / 2 - y) / f);
  return clampView({ pan: Math.atan2(e, n) / RAD, tilt: Math.atan2(u, Math.hypot(e, n)) / RAD, zoom: view.zoom }, o, w, h);
}

const VERT = 'attribute vec2 p; varying vec2 q; void main() { q = p; gl_Position = vec4(p, 0.0, 1.0); }';
const FRAG = `precision highp float;
varying vec2 q; uniform sampler2D tex; uniform vec3 right, up, fwd; uniform vec2 extent, centre, radius; uniform float halfAngle;
void main() {
  vec3 d = fwd + right * q.x * extent.x + up * q.y * extent.y;
  float len = length(d.xy), angle = atan(len, d.z);
  vec2 uv = centre + d.xy / max(len, 1e-6) * vec2(1.0, -1.0) * radius * angle / halfAngle;
  bool inside = angle <= halfAngle && uv == clamp(uv, 0.0, 1.0);
  gl_FragColor = vec4(inside ? texture2D(tex, uv).rgb : vec3(0.0), 1.0);
}`;

/* Zeichnet ein Video oder Bild entzerrt in ein eigenes Canvas. Wirft einen Fehler, wenn WebGL fehlt oder der
   Browser das Bild nicht auslesen lässt (fremder Server). */
export class Dewarper {
  constructor() {
    this.canvas = document.createElement('canvas');
    const gl = this.gl = this.canvas.getContext('webgl', { alpha: false, antialias: false });
    if (!gl) throw new Error('WebGL');
    const prog = this.prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
    });
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('WebGL');
    gl.useProgram(prog);
    // Ein Dreieck, das die ganze Fläche bedeckt
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    ['WRAP_S', 'WRAP_T'].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }

  /* src: Video, Bild oder null (noch keins: das letzte bleibt stehen); key ändert sich mit jedem neuen Einzelbild */
  render(src, key, view, o) {
    const { gl, canvas } = this, dpr = Math.min(2, window.devicePixelRatio);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    const fresh = src && (src !== this.src || key !== this.key), sig = [w, h, view.pan, view.tilt, view.zoom].join();
    if (fresh) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
      this.src = src; this.key = key;
      this.size = [src.videoWidth || src.naturalWidth, src.videoHeight || src.naturalHeight];
    }
    if (!this.src || (!fresh && sig === this.sig)) return;
    this.sig = sig;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const set = (type, name, ...v) => gl[`uniform${type}`](gl.getUniformLocation(this.prog, name), ...v);
    const f = focalPx(view.zoom, w, h), r = o.r * Math.min(...this.size) / 2;
    Object.entries(viewBasis(view, o.mount)).forEach(([name, v]) => set('3f', name, ...v));
    set('2f', 'extent', w / 2 / f, h / 2 / f);
    set('2f', 'centre', o.x, o.y);
    set('2f', 'radius', r / this.size[0], r / this.size[1]);
    set('1f', 'halfAngle', o.half);
    gl.viewport(0, 0, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.classList.add('ok');
  }

  /* WebGL-Kontexte sind knapp: sofort freigeben, nicht erst beim Aufräumen des Browsers */
  destroy() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.canvas.remove();
  }
}
