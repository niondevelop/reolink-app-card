/* Fischauge entzerren: Blickrichtung → Kamerastrahl → Bildpunkt (reine Mathematik) und WebGL-Zeichner.
   Linsenmodell: äquidistant (Abstand von der Bildmitte proportional zum Winkel zur Linsenachse), wie bei fast allen
   Überwachungskameras mit 180° (z. B. Reolink FE-W / FE-P). Koordinaten der Linse: x rechts, y oben im Bild, z = Achse. */

export const FE_MOUNTS = ['ceiling', 'wall', 'desk'];
export const FE_ZOOM = [0.6, 8];

const RAD = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d, a, b) => (v === undefined || v === null || v === '' || Number.isNaN(+v) ? d : clamp(+v, a, b));

/* Optionen einer Kamera (fisheye, fisheye_…) lesen; null = kein Fischauge */
export function fisheyeOptions(c) {
  if (!c || !c.fisheye) return null;
  const mount = c.fisheye === true ? 'ceiling' : String(c.fisheye).toLowerCase();
  if (!FE_MOUNTS.includes(mount)) return null;
  return {
    mount,
    half: num(c.fisheye_fov, 180, 90, 240) / 2 * RAD,
    x: num(c.fisheye_x, 50, 0, 100) / 100,
    y: num(c.fisheye_y, 50, 0, 100) / 100,
    r: num(c.fisheye_radius, 100, 20, 250) / 100,
    home: {
      pan: num(c.fisheye_pan, 0, -180, 180),
      tilt: num(c.fisheye_tilt, mount === 'wall' ? 0 : mount === 'desk' ? 45 : -45, -90, 90),
      zoom: num(c.fisheye_zoom, 1, FE_ZOOM[0], FE_ZOOM[1]),
    },
  };
}

/* Brennweite in Pixeln der Ausgabe: bei Zoom 1 sieht die längere Seite 90° */
export const focalPx = (zoom, w, h) => (Math.max(w, h) / 2) * zoom;

/* Blick begrenzen, damit möglichst kein Bereich ausserhalb des Bildkreises erscheint. Decke und Tisch drehen endlos. */
export function clampView(v, o, w = 16, h = 9) {
  const zoom = clamp(v.zoom, FE_ZOOM[0], FE_ZOOM[1]), f = focalPx(zoom, w, h), half = o.half / RAD;
  const hx = Math.atan(w / 2 / f) / RAD, hy = Math.atan(h / 2 / f) / RAD;
  let { pan, tilt } = v;
  if (o.mount === 'wall') {
    const px = Math.max(0, half - hx), py = clamp(half - hy, 0, 90);
    pan = clamp(pan, -px, px); tilt = clamp(tilt, -py, py);
  } else {
    pan = ((((pan + 180) % 360) + 360) % 360) - 180;
    // Rand des Bildkreises über (Decke) bzw. unter (Tisch) dem Horizont
    const edge = clamp(half - 90 - hy, -90, 90);
    tilt = o.mount === 'ceiling' ? clamp(tilt, -90, edge) : clamp(tilt, -edge, 90);
  }
  return { pan, tilt, zoom };
}

/* Achsen des Blicks (rechts, oben, vorne) in Koordinaten der Linse.
   Welt: Ost, oben, Nord; pan 0 = Nord, positiv nach rechts; tilt positiv nach oben.
   Decke und Tisch: Norden ist der obere Rand des Kamerabilds. */
export function viewBasis({ pan, tilt }, mount) {
  const p = pan * RAD, t = tilt * RAD, sp = Math.sin(p), cp = Math.cos(p), st = Math.sin(t), ct = Math.cos(t);
  const lens = mount === 'ceiling' ? ([e, u, n]) => [e, n, -u] : mount === 'desk' ? ([e, u, n]) => [-e, n, u] : (v) => v;
  return { right: lens([cp, 0, -sp]), up: lens([-sp * st, ct, -cp * st]), fwd: lens([sp * ct, st, cp * ct]) };
}

/* Strahl der Linse → Bildpunkt der Quelle (0–1, y nach unten); null ausserhalb des Bildkreises */
export function rayToUv([x, y, z], o, sw, sh) {
  const len = Math.hypot(x, y, z), th = Math.acos(clamp(z / len, -1, 1));
  if (th > o.half) return null;
  const xy = Math.hypot(x, y) || 1, k = (th / o.half) * o.r * Math.min(sw, sh) / 2 / xy;
  return [o.x + x * k / sw, o.y - y * k / sh];
}

/* Punkt der Ausgabe (Pixel) → Strahl der Linse */
export function pixelRay(px, py, w, h, view, mount) {
  const b = viewBasis(view, mount), f = focalPx(view.zoom, w, h), x = (px - w / 2) / f, y = (h / 2 - py) / f;
  return b.fwd.map((v, i) => v + b.right[i] * x + b.up[i] * y);
}

/* Blick, der einen Punkt der Ausgabe in die Mitte holt */
export function lookAt(px, py, w, h, view, o) {
  const b = viewBasis(view, 'wall'), f = focalPx(view.zoom, w, h), x = (px - w / 2) / f, y = (h / 2 - py) / f;
  const [e, u, n] = b.fwd.map((v, i) => v + b.right[i] * x + b.up[i] * y);
  return clampView({ pan: Math.atan2(e, n) / RAD, tilt: Math.atan2(u, Math.hypot(e, n)) / RAD, zoom: view.zoom }, o, w, h);
}

const VERT = 'attribute vec2 p; varying vec2 q; void main() { q = p; gl_Position = vec4(p, 0.0, 1.0); }';
const FRAG = `precision highp float;
varying vec2 q; uniform sampler2D tex; uniform vec3 R, U, F; uniform vec2 ext, c, rad; uniform float hf;
void main() {
  vec3 d = normalize(F + R * q.x * ext.x + U * q.y * ext.y);
  float xy = length(d.xy), th = atan(xy, d.z);
  vec2 uv = c + (xy > 1e-6 ? d.xy / xy : vec2(0.0)) * vec2(1.0, -1.0) * rad * (th / hf);
  bool ok = th <= hf && all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)));
  gl_FragColor = ok ? vec4(texture2D(tex, uv).rgb, 1.0) : vec4(0.0, 0.0, 0.0, 1.0);
}`;

/* Zeichnet eine Quelle (Video oder Bild) entzerrt in ein Canvas. Wirft einen Fehler, wenn es kein WebGL gibt. */
export class Dewarper {
  constructor(canvas) {
    this.canvas = canvas;
    this.lost = false;
    // Verlorener Kontext (z. B. Gerät im Hintergrund): die Karte baut einen neuen Zeichner
    canvas.addEventListener('webglcontextlost', () => { this.lost = true; });
    const gl = this.gl = canvas.getContext('webgl', { alpha: false, antialias: false });
    if (!gl) throw new Error('WebGL');
    const prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
    });
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('WebGL');
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(gl.getAttribLocation(prog, 'p'));
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]
      .forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    this.u = Object.fromEntries(['R', 'U', 'F', 'ext', 'c', 'rad', 'hf'].map((k) => [k, gl.getUniformLocation(prog, k)]));
    this.max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.sw = 0; this.sh = 0;
  }

  /* Neues Einzelbild übernehmen. Wirft einen Fehler, wenn der Browser das Bild nicht auslesen lässt (fremder Server). */
  upload(src) {
    const gl = this.gl, w = src.videoWidth || src.naturalWidth, h = src.videoHeight || src.naturalHeight;
    if (!w || !h) return false;
    let pic = src;
    if (Math.max(w, h) > this.max) {
      const k = this.max / Math.max(w, h);
      pic = this.tmp = this.tmp || document.createElement('canvas');
      pic.width = Math.floor(w * k); pic.height = Math.floor(h * k);
      pic.getContext('2d').drawImage(src, 0, 0, pic.width, pic.height);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pic);
    this.sw = w; this.sh = h;
    return true;
  }

  draw(view, o) {
    const gl = this.gl, u = this.u, w = this.canvas.width, h = this.canvas.height;
    if (!this.sw || !w || !h) return;
    const b = viewBasis(view, o.mount), f = focalPx(view.zoom, w, h), r = o.r * Math.min(this.sw, this.sh) / 2;
    gl.viewport(0, 0, w, h);
    gl.uniform3fv(u.R, b.right); gl.uniform3fv(u.U, b.up); gl.uniform3fv(u.F, b.fwd);
    gl.uniform2f(u.ext, w / 2 / f, h / 2 / f);
    gl.uniform2f(u.c, o.x, o.y);
    gl.uniform2f(u.rad, r / this.sw, r / this.sh);
    gl.uniform1f(u.hf, o.half);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  destroy() {
    const x = this.gl && this.gl.getExtension('WEBGL_lose_context');
    if (x && !this.lost) x.loseContext();
    this.lost = true;
  }
}
