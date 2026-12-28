/* field.js — draws thousands of squares and moves them.
   Positions, sizes and colours live in plain arrays. A move is a tween from wherever each square is right now, so
   it can be interrupted at any point, and WebGL only paints the result (a 2D canvas does it where there is no
   WebGL). Nothing runs while nothing moves. */
(function () {
'use strict';

var VERTEX = 'attribute vec2 p;attribute float s;attribute vec4 c;uniform vec2 u;uniform float d;varying vec4 v;' +
  'void main(){gl_Position=vec4(p.x/u.x*2.-1.,1.-p.y/u.y*2.,0.,1.);gl_PointSize=s*d;v=c;}';
var FRAGMENT = 'precision mediump float;varying vec4 v;void main(){gl_FragColor=vec4(v.rgb*v.a,v.a);}';

function ease(k) { return k <= 0 ? 0 : k >= 1 ? 1 : k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; }

function Field(canvas, n) {
  var f = this, floats = function (k) { return new Float32Array(n * (k || 1)); };
  f.canvas = canvas; f.n = n; f.W = f.H = 0; f.d = 1;
  f.x = floats(); f.y = floats(); f.s = floats(); f.c = floats(4);          // where each square is now: centre, size, rgba
  f.x0 = floats(); f.y0 = floats(); f.s0 = floats(); f.c0 = floats(4);      // where this move started
  f.x1 = floats(); f.y1 = floats(); f.s1 = floats(); f.c1 = floats(4);      // where it is going
  f.wait = floats();                                                        // how long each one holds back, in ms
  f.fall = new Uint8Array(n);                                               // 1 for squares that drop instead of glide
  f.start = 0; f.time = 1; f.end = 0; f.raf = 0;
  f.onframe = null;                                                         // (progress 0 to 1, now) after every frame
  f.busy = null;                                                            // (now) true to keep frames coming
  f.gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  f.biggest = f.gl ? f.gl.getParameter(f.gl.ALIASED_POINT_SIZE_RANGE)[1] : 4096;      // the largest square it can draw, in real pixels
  if (!f.gl) { f.flat = canvas.getContext('2d'); return; }
  f.setup();
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', function () { f.setup(); f.paint(); });
}

Field.prototype.setup = function () {
  var f = this, gl = f.gl, program = gl.createProgram();
  [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(function (q) {
    var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); gl.attachShader(program, s);
  });
  gl.linkProgram(program); gl.useProgram(program);
  f.size_ = gl.getUniformLocation(program, 'u'); f.scale_ = gl.getUniformLocation(program, 'd');
  f.buffer = new ArrayBuffer(f.n * 16); f.floats = new Float32Array(f.buffer); f.bytes = new Uint8Array(f.buffer);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, f.buffer, gl.DYNAMIC_DRAW);
  [['p', 2, gl.FLOAT, false, 0], ['s', 1, gl.FLOAT, false, 8], ['c', 4, gl.UNSIGNED_BYTE, true, 12]].forEach(function (a) {
    var at = gl.getAttribLocation(program, a[0]); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, a[1], a[2], a[3], 16, a[4]);
  });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
};

Field.prototype.size = function (W, H, d) {
  this.W = W; this.H = H; this.d = d;
  this.canvas.width = Math.round(W * d); this.canvas.height = Math.round(H * d);
};

/* Say where square i should end up: its top left corner, snapped to real pixels so it is sharp when it stops */
Field.prototype.put = function (i, x, y, size, rgb, alpha) {
  var d = this.d, s = Math.max(1, Math.round(size * d)) / d, j = i * 4;
  this.x1[i] = Math.round(x * d) / d + s / 2; this.y1[i] = Math.round(y * d) / d + s / 2; this.s1[i] = s;
  this.c1[j] = rgb[0]; this.c1[j + 1] = rgb[1]; this.c1[j + 2] = rgb[2]; this.c1[j + 3] = alpha === undefined ? 1 : alpha;
};

/* Move everything there over `time` ms, each square after its own wait. `burst` starts fast and only slows down. */
Field.prototype.go = function (time, waitOf, burst) {
  var longest = 0; this.burst = burst;
  this.x0.set(this.x); this.y0.set(this.y); this.s0.set(this.s); this.c0.set(this.c);
  for (var i = 0; i < this.n; i++) { var w = waitOf ? waitOf(i) : 0; this.wait[i] = w; if (w > longest) longest = w; }
  this.start = performance.now(); this.time = Math.max(1, time); this.end = this.start + time + longest;
  this.wake();
};

/* Be there already */
Field.prototype.jump = function () {
  cancelAnimationFrame(this.raf); this.raf = 0; this.end = 0;
  this.x.set(this.x1); this.y.set(this.y1); this.s.set(this.s1); this.c.set(this.c1);
  this.paint();
  if (this.onframe) this.onframe(1, Infinity);
};

Field.prototype.wake = function () {
  var f = this;
  if (f.raf) return;
  f.raf = requestAnimationFrame(function frame(now) {
    f.raf = 0;
    var more = f.step(now) || (f.busy && f.busy(now));
    f.paint();
    if (f.onframe) f.onframe(ease((now - f.start) / f.time), now);
    if (more && !f.raf) f.raf = requestAnimationFrame(frame);
  });
};

Field.prototype.step = function (now) {
  var x = this.x, y = this.y, s = this.s, c = this.c, x0 = this.x0, y0 = this.y0, s0 = this.s0, c0 = this.c0, x1 = this.x1, y1 = this.y1, s1 = this.s1, c1 = this.c1;
  for (var i = 0, j = 0, t = now - this.start; i < this.n; i++, j += 4) {
    var k = (t - this.wait[i]) / this.time; k = k < 0 ? 0 : k > 1 ? 1 : k;
    var e = this.burst ? 1 - Math.pow(1 - k, 4) : k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2;
    if (this.fall[i]) {
      x[i] = x0[i] + (x1[i] - x0[i]) * k; y[i] = y0[i] + (y1[i] - y0[i]) * k * k;
      c[j + 3] = c0[j + 3] * (k < 0.8 ? 1 : 1 - (k - 0.8) * 5);
    } else {
      x[i] = x0[i] + (x1[i] - x0[i]) * e; y[i] = y0[i] + (y1[i] - y0[i]) * e;
      c[j + 3] = c0[j + 3] + (c1[j + 3] - c0[j + 3]) * e;
    }
    s[i] = s0[i] + (s1[i] - s0[i]) * e;
    c[j] = c0[j] + (c1[j] - c0[j]) * e; c[j + 1] = c0[j + 1] + (c1[j + 1] - c0[j + 1]) * e; c[j + 2] = c0[j + 2] + (c1[j + 2] - c0[j + 2]) * e;
  }
  return now < this.end;
};

Field.prototype.paint = function () {
  if (!this.gl) { this.drawTo(this.flat, this.d, 0, 0); return; }
  var gl = this.gl, x = this.x, y = this.y, s = this.s, c = this.c, floats = this.floats, bytes = this.bytes;
  for (var i = 0, j = 0, k = 12; i < this.n; i++, j += 4, k += 16) {
    floats[j] = x[i]; floats[j + 1] = y[i]; floats[j + 2] = s[i];
    bytes[k] = c[j]; bytes[k + 1] = c[j + 1]; bytes[k + 2] = c[j + 2]; bytes[k + 3] = c[j + 3] * 255;
  }
  gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  gl.uniform2f(this.size_, this.W, this.H); gl.uniform1f(this.scale_, this.d);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.buffer); gl.drawArrays(gl.POINTS, 0, this.n);
};

/* The squares as they are now, on any 2D canvas, with (left, top) as its corner */
Field.prototype.drawTo = function (ctx, d, left, top) {
  var c = this.c, last = '';
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.setTransform(d, 0, 0, d, -left * d, -top * d);
  for (var i = 0, j = 0; i < this.n; i++, j += 4) {
    if (c[j + 3] < 0.01) continue;
    var colour = 'rgba(' + (c[j] | 0) + ',' + (c[j + 1] | 0) + ',' + (c[j + 2] | 0) + ',' + c[j + 3].toFixed(2) + ')', s = this.s[i];
    if (colour !== last) ctx.fillStyle = last = colour;
    ctx.fillRect(this.x[i] - s / 2, this.y[i] - s / 2, s, s);
  }
};

/* The visible square closest to a point, or -1 */
Field.prototype.near = function (px, py, reach) {
  var best = -1, least = reach * reach;
  for (var i = 0; i < this.n; i++) {
    if (this.c[i * 4 + 3] < 0.05) continue;
    var z = this.s[i] / 2, dx = Math.max(0, Math.abs(this.x[i] - px) - z), dy = Math.max(0, Math.abs(this.y[i] - py) - z), q = dx * dx + dy * dy;      // from its edge, since some are large
    if (q < least) { least = q; best = i; }
  }
  return best;
};

Field.ease = ease;
window.Field = Field;
}());
