// YearsTell's design drawing of a Toyota RAV4, drawn live so it can turn.
// script.js loads this file only when YearsTell's section is near, and only when motion is welcome.
// Everyone else sees images/car.webp, which is one frame of the same drawing.

const RAD = Math.PI / 180;
const HEIGHT = 67;              // inches, the car's own height
const TILT = 24;                // degrees the viewer looks down
const WIDE = 186, TALL = 124;   // inches of paper across and down: the car fits in it at every angle the page uses

const pause = () => new Promise((go) => setTimeout(go));    // a breath between two steps, so scrolling stays smooth

// car.bin is gzip: point positions, triangles and lines in 1/100 inch, stored as small differences.
async function unpack(url) {
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`car.bin answered ${reply.status}`);
  const bytes = new Uint8Array(await new Response(reply.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const [points, outline, triangles, bold, fine] = new Uint32Array(bytes.buffer.slice(0, 20));
  let at = 20;
  const unsigned = (n) => {
    const out = new Int32Array(n);
    for (let i = 0; i < n; i++) out[i] = bytes[at + i] | (bytes[at + n + i] << 8);
    at += 2 * n;
    return out;
  };
  const signed = (n) => unsigned(n).map((v) => (v >>> 1) ^ -(v & 1));

  const pos = new Int16Array(points * 3);
  const step = signed(pos.length);
  for (let k = 0, j = 0; k < 3; k++) for (let i = k, v = 0; i < pos.length; i += 3) pos[i] = v += step[j++];

  const index = new Uint32Array(triangles * 3);
  const back = unsigned(index.length);
  for (let i = 0, top = 0; i < index.length; i++) { index[i] = top - back[i]; if (!back[i]) top++; }

  await pause();
  const lines = (n) => {
    const d = signed(n * 6), out = new Int16Array(n * 6), last = [0, 0, 0];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const a = last[k] + d[k * n + i];
      out[6 * i + k] = a;
      out[6 * i + 3 + k] = last[k] = a + d[(3 + k) * n + i];
    }
    return out;
  };
  return { pos, index, outline: outline * 3, bold: lines(bold), fine: lines(fine) };
}

// One soft normal per point, so the outline can be the body itself, pushed out a little.
function normals(pos, index, count) {
  const sum = new Float32Array(pos.length), out = new Int8Array(pos.length);
  for (let t = 0; t < count; t += 3) {
    const a = 3 * index[t], b = 3 * index[t + 1], c = 3 * index[t + 2];
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const p of [a, b, c]) { sum[p] += nx; sum[p + 1] += ny; sum[p + 2] += nz; }
  }
  for (let i = 0; i < sum.length; i += 3) {
    const n = Math.hypot(sum[i], sum[i + 1], sum[i + 2]) || 1;
    for (let k = 0; k < 3; k++) out[i + k] = Math.round((sum[i + k] / n) * 127);
  }
  return out;
}

const FILL = `#version 300 es
in vec3 p; in vec3 n; uniform mat4 m; uniform float push;
void main() { gl_Position = m * vec4(p + n * push, 1.); }`;
const LINE = `#version 300 es
in vec2 corner; in vec3 a; in vec3 b; uniform mat4 m; uniform vec2 size; uniform float width;
void main() {
  vec4 A = m * vec4(a, 1.), B = m * vec4(b, 1.);
  vec2 d = normalize((B.xy - A.xy) * size + 1e-6), side = vec2(-d.y, d.x);
  vec4 P = mix(A, B, corner.x);
  P.xy += (side * corner.y + d * (corner.x - .5) * .6) * width / size;
  gl_Position = P;
}`;
const INK = `#version 300 es
precision mediump float; uniform vec4 ink; out vec4 o;
void main() { o = vec4(ink.rgb * ink.a, ink.a); }`;

function program(gl, vertex, fragment) {
  const p = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const s = gl.createShader(kind);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'the car could not be drawn');
  const where = {};
  return { p, u: (name) => (where[name] ??= gl.getUniformLocation(p, name)) };
}

// The drawing takes its colours from the page's own tokens.
function colour(name) {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  c.fillRect(0, 0, 1, 1);
  return [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => v / 255);
}

// Returns { draw(yaw) } once the car is ready. Throws when this browser cannot draw it.
export async function mount(canvas) {
  // On a computer that would have to draw this without a graphics chip, the still picture is the better one.
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, failIfMajorPerformanceCaveat: true });
  if (!gl) throw new Error('no fast WebGL 2 here');
  const car = await unpack(new URL('car.bin', import.meta.url));
  await pause();
  const soft = normals(car.pos, car.index, car.outline);
  await pause();
  const fill = program(gl, FILL, INK), line = program(gl, LINE, INK);
  const paper = colour('--yt-paper'), pencil = colour('--yt-accent');

  const buffer = (data, kind = gl.ARRAY_BUFFER) => { gl.bindBuffer(kind, gl.createBuffer()); gl.bufferData(kind, data, gl.STATIC_DRAW); };
  const feed = (prog, name, size, type, norm, stride, offset, each) => {
    const l = gl.getAttribLocation(prog.p, name);
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, size, type, norm, stride, offset);
    if (each) gl.vertexAttribDivisor(l, 1);
  };
  const body = gl.createVertexArray();
  gl.bindVertexArray(body);
  buffer(car.pos); feed(fill, 'p', 3, gl.SHORT, false, 0, 0);
  buffer(soft); feed(fill, 'n', 3, gl.BYTE, true, 0, 0);
  buffer(car.index, gl.ELEMENT_ARRAY_BUFFER);
  const strokes = (data) => {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    buffer(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1])); feed(line, 'corner', 2, gl.FLOAT, false, 0, 0);
    buffer(data);
    feed(line, 'a', 3, gl.SHORT, false, 12, 0, true);
    feed(line, 'b', 3, gl.SHORT, false, 12, 6, true);
    return { v, n: data.length / 6 };
  };
  const bold = strokes(car.bold), fine = strokes(car.fine);

  return {
    draw(yaw) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (!w || !h || gl.isContextLost()) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const fit = Math.min(w / WIDE, h / TALL);            // pixels per inch
      const pen = dpr * Math.min(2, Math.max(1, fit / dpr / 4.4));   // lines grow with the drawing on big screens
      const s = (2 * fit) / 100, sx = s / w, sy = s / h, sz = 1 / 40000, up = -HEIGHT * 46;
      const cy = Math.cos(yaw * RAD), siy = Math.sin(yaw * RAD), ce = Math.cos(TILT * RAD), se = Math.sin(TILT * RAD);
      const m = new Float32Array([
        cy * sx, siy * se * sy, siy * ce * sz, 0,
        0, ce * sy, -se * sz, 0,
        siy * sx, -cy * se * sy, -cy * ce * sz, 0,
        0, up * ce * sy, -up * se * sz, 1,
      ]);

      gl.viewport(0, 0, w, h);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      // The outline: the body's far side, pushed out 1.5 px. Then the body itself in the paper's colour.
      gl.useProgram(fill.p);
      gl.uniformMatrix4fv(fill.u('m'), false, m);
      gl.bindVertexArray(body);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.uniform1f(fill.u('push'), (1.5 * pen * 100) / fit);
      gl.uniform4f(fill.u('ink'), ...pencil, 1);
      gl.drawElements(gl.TRIANGLES, car.outline, gl.UNSIGNED_INT, 0);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 3);
      gl.uniform1f(fill.u('push'), 0);
      gl.uniform4f(fill.u('ink'), ...paper, 1);
      gl.drawElements(gl.TRIANGLES, car.index.length, gl.UNSIGNED_INT, 0);
      gl.disable(gl.POLYGON_OFFSET_FILL);

      // The pencil lines: what the body hides stays as a faint trace.
      gl.useProgram(line.p);
      gl.uniformMatrix4fv(line.u('m'), false, m);
      gl.uniform2f(line.u('size'), w, h);
      gl.depthMask(false);
      const put = (set, width, alpha, test) => {
        gl.depthFunc(test);
        gl.uniform1f(line.u('width'), width * pen);
        gl.uniform4f(line.u('ink'), ...pencil, alpha);
        gl.bindVertexArray(set.v);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, set.n);
      };
      put(bold, 0.6, 0.16, gl.GREATER);
      put(bold, 1.3, 1, gl.LEQUAL);
      put(fine, 0.75, 0.75, gl.LEQUAL);
    },
  };
}
