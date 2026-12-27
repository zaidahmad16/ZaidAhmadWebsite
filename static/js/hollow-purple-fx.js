/* hollow-purple-fx.js — the build-up to the Hollow Purple clip, drawn over the page on one WebGL canvas.
   Blue and Red appear in the middle of the screen. Every square on the page spirals into one of the two and circles it,
   and the squares that weren't on show come in from outside the screen. Then both open into bubbles of sky, which merge
   and fill the screen. That sky is the clip's next shot.
     HollowPurpleFX.play({ into, squares: { n, buffer, left, top }, sky, video, wide, shot, duration, clock, first, done }) → { stop }
     buffer is a Field's own: x, y and size as floats and then the colour as four bytes, for each square. `shot` is when the
     clip gets to its sky, in seconds, and `wide` that the clip fills the screen. clock() is how many seconds have gone by. */
(function () {
'use strict';

/* The squares. r is three random numbers for each one, so no two take the same way in. */
var SQUARES = [
  'precision highp float;',
  'attribute vec2 p; attribute float s; attribute vec4 c; attribute vec3 r;',
  'uniform vec2 uRes, uAt, uBlue, uRed; uniform float uK, uTime, uBlueR, uRedR, uFront, uFade; varying vec4 v;',
  'void main(){',
  '  float hidden = step(c.a, 0.02), far = length(uRes);',
  '  vec2 q = mix((p + uAt) * uK, 0.5 * uRes + far * (0.55 + 0.25 * r.y) * vec2(cos(6.2832 * r.x), sin(6.2832 * r.x)), hidden);',
  '  float red = step(mix(0.94, 0.58, clamp(q.y / uRes.y, 0.0, 1.0)), r.z);',           // Red gets more of the ones low down
  '  vec2 o = mix(uBlue, uRed, red), d = q - o; float R = mix(uBlueR, uRedR, red), dist = length(d);',
  '  float t0 = 0.12 + 1.15 * length(q - 0.5 * uRes) / far + 0.5 * r.y, T = 0.95 + 0.5 * r.x;',   // the closest leave first
  '  float t = max(uTime - t0, 0.0), k = clamp(t / T, 0.0, 1.0), e = k * k * (3.0 - 2.0 * k);',
  '  float a = atan(d.y, d.x) + (1.0 - 2.0 * red) * (3.1 + 1.7 * r.z) * t * e;',
  '  float ring = R * (1.22 + 1.5 * r.x * r.x) + 3.0 * uK;',
  '  vec2 w = mix(dist, ring, e) * vec2(cos(a), sin(a) * mix(1.0, 0.27, e));',          // a flat ring, seen from the side
  '  float tilt = e * mix(-0.38, 0.46, red), front = step(0.0, sin(a)) * step(0.6, e);',
  '  q = o + vec2(cos(tilt) * w.x - sin(tilt) * w.y, sin(tilt) * w.x + cos(tilt) * w.y);',
  '  float al = mix(mix(c.a, 0.0, hidden), 0.95, e) * uFade;',
  '  vec3 glow = mix(mix(vec3(0.16, 0.42, 1.0), vec3(0.62, 0.84, 1.0), r.y), mix(vec3(0.95, 0.14, 0.22), vec3(1.0, 0.6, 0.55), r.y), red);',
  '  v = vec4(mix(mix(c.rgb, vec3(0.5), hidden), glow, e) * al, al);',
  '  gl_PointSize = max(1.0, mix(mix(s, 2.0, hidden), 1.4 + 1.8 * r.x, e) * uK);',
  '  gl_Position = front == uFront ? vec4(q.x / uRes.x * 2.0 - 1.0, 1.0 - q.y / uRes.y * 2.0, 0.0, 1.0) : vec4(2.0, 2.0, 0.0, 1.0);',
  '}'].join('\n');
var FLAT = 'precision mediump float; varying vec4 v; void main(){ gl_FragColor = v; }';

/* The two balls, their light, and the bubbles */
var SCREEN = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
var BALLS = [
  'precision highp float;',
  'uniform sampler2D uSky, uClip; uniform vec2 uRes, uSkySize, uClipSize, uBlue, uRed; uniform float uLive, uWide, uBlueR, uRedR, uBub, uBubB, uBubR, uTime, uBalls;',
  'mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }',
  'vec3 sky(vec2 q){ float s = max(uRes.x / uSkySize.x, uRes.y / uSkySize.y); return texture2D(uSky, clamp((q - 0.5 * uRes) / (uSkySize * s) + 0.5, 0.0, 1.0)).rgb; }',      // fills the screen
  'vec3 clip(vec2 q){',                                                                // sits where the video will be, with sky around it until the end
  '  vec2 r = uRes / uClipSize, uv = (q - 0.5 * uRes) / (uClipSize * (uWide > 0.5 ? max(r.x, r.y) : min(r.x, r.y))) + 0.5;',
  '  return uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 ? sky(q) * (1.0 - smoothstep(0.7, 1.0, uBub)) : texture2D(uClip, uv).rgb;',
  '}',
  'float join(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }',
  'void main(){',
  '  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y), dB = p - uBlue, dR = p - uRed;',
  '  float S = min(uRes.x, uRes.y), rB = length(dB), rR = length(dR), al = 0.0; vec3 col = vec3(0.0);',
  '  if (uBalls > 0.0) {',
  '    float gB = exp(-max(rB - uBlueR, 0.0) / (0.55 * uBlueR + 1.0));',
  '    col += vec3(0.25, 0.55, 1.0) * gB * 0.85 * uBalls; al = max(al, gB * 0.55 * uBalls);',
  '    if (rB < uBlueR) {',                                                              // Blue is glass with the sky turning in it
  '      vec2 n = dB / uBlueR; float z = sqrt(max(1.0 - dot(n, n), 0.0));',
  '      vec3 c = sky(uBlue + rot(uTime * 2.2) * n * uBlueR * 3.0 / (0.6 + z)) * vec3(0.55, 0.8, 1.25) + vec3(0.05, 0.12, 0.35);',
  '      c = mix(vec3(0.02, 0.12, 0.55), c, smoothstep(0.0, 0.55, z)) + pow(max(1.0 - length(n - vec2(-0.35, -0.42)) * 2.2, 0.0), 2.5) * 0.9;',
  '      float m = uBalls * (1.0 - smoothstep(0.92, 1.0, length(n))); col = mix(col, c, m); al = mix(al, 1.0, m);',
  '    }',
  '    float gR = exp(-max(rR - uRedR, 0.0) / (0.5 * uRedR + 1.0));',
  '    col += vec3(1.0, 0.25, 0.3) * gR * 0.75 * uBalls; al = max(al, gR * 0.5 * uBalls);',
  '    if (rR < uRedR) {',
  '      vec2 n = dR / uRedR; float z = sqrt(max(1.0 - dot(n, n), 0.0));',
  '      vec3 c = mix(vec3(0.45, 0.0, 0.06), vec3(1.0, 0.35, 0.4), z) + vec3(0.25, 0.05, 0.1) * sin(atan(n.y, n.x) * 3.0 + uTime * 5.0) * z;',
  '      c += pow(max(1.0 - length(n - vec2(-0.3, -0.38)) * 2.4, 0.0), 2.5) * 0.9;',
  '      float m = uBalls * (1.0 - smoothstep(0.9, 1.0, length(n))); col = mix(col, c, m); al = mix(al, 1.0, m);',
  '    }',
  '  }',
  '  if (uBub > 0.0) {',                                                                 // bubbles that merge through a soft neck
  '    float d = join(rB - uBubB, rR - uBubR, 0.22 * S), rim = 0.035 * S;',
  '    vec2 c = rB - uBubB < rR - uBubR ? uBlue : uRed, dc = p - c;',
  '    float swirl = (1.0 - uBub) * 3.2 * exp(-length(dc) / (0.35 * S)), lens = smoothstep(-rim * 2.5, 0.0, d);',
  '    vec2 sp = mix(c + rot(swirl + uTime * 0.6 * (1.0 - uBub)) * dc * (1.0 - 0.18 * lens), p, smoothstep(0.7, 1.0, uBub));',
  '    vec3 s = (uLive > 0.5 ? clip(sp) : sky(sp)) + vec3(0.55, 0.8, 1.0) * smoothstep(-rim, 0.0, d) * 0.7;',
  '    float inside = 1.0 - smoothstep(-1.5, 1.5, d), halo = exp(-abs(d) / (0.02 * S)) * 0.35 * (1.0 - uBub);',
  '    col = mix(col, s, inside) + vec3(0.4, 0.7, 1.0) * halo; al = max(mix(al, 1.0, inside), halo);',
  '  }',
  '  gl_FragColor = vec4(min(col, vec3(al + 0.6)), clamp(al, 0.0, 1.0));',
  '}'].join('\n');

function part(t, a, b) { t = (t - a) / (b - a); return t < 0 ? 0 : t > 1 ? 1 : t; }
function both(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
function mix(a, b, k) { return a + (b - a) * k; }

function program(gl, vertex, fragment) {
  var p = gl.createProgram(), u = {};
  [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(function (q) {
    var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  });
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  for (var i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { var name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
  return { p: p, u: u };
}
function texture(gl, unit, source) {
  var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
}

function play(o) {
  var canvas = document.createElement('canvas'), gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) throw new Error('no WebGL');
  canvas.className = 'viewer-fx'; canvas.setAttribute('aria-hidden', 'true');
  var W = innerWidth, H = innerHeight, k = Math.min(window.devicePixelRatio || 1, 1.5), over = false, raf = 0, begun = false;
  canvas.width = Math.round(W * k); canvas.height = Math.round(H * k);
  var squares = program(gl, SQUARES, FLAT), balls = program(gl, SCREEN, BALLS), many = o.squares ? o.squares.n : 14000;

  function buffer(data) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
  var records = buffer(o.squares ? o.squares.buffer : new ArrayBuffer(many * 16)), random = new Float32Array(many * 3); for (var i = 0; i < random.length; i++) random[i] = Math.random();
  random = buffer(random); var corners = buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  function attribute(p, name, b, count, type, unit, stride, at) { var l = gl.getAttribLocation(p.p, name); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, count, type, unit, stride, at); return l; }
  function drawSquares(front, fade) {
    gl.useProgram(squares.p); gl.uniform1f(squares.u.uFront, front); gl.uniform1f(squares.u.uFade, fade);
    var used = [attribute(squares, 'p', records, 2, gl.FLOAT, false, 16, 0), attribute(squares, 's', records, 1, gl.FLOAT, false, 16, 8), attribute(squares, 'c', records, 4, gl.UNSIGNED_BYTE, true, 16, 12), attribute(squares, 'r', random, 3, gl.FLOAT, false, 12, 0)];
    gl.drawArrays(gl.POINTS, 0, many); used.forEach(function (l) { gl.disableVertexAttribArray(l); });
  }
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); texture(gl, 0, o.sky); texture(gl, 1, new ImageData(2, 2));
  gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(squares.p); gl.uniform2f(squares.u.uRes, canvas.width, canvas.height); gl.uniform1f(squares.u.uK, k); gl.uniform2f(squares.u.uAt, o.squares ? o.squares.left : 0, o.squares ? o.squares.top : 0);
  gl.useProgram(balls.p); gl.uniform2f(balls.u.uRes, canvas.width, canvas.height); gl.uniform1f(balls.u.uWide, o.wide ? 1 : 0); gl.uniform1i(balls.u.uSky, 0); gl.uniform1i(balls.u.uClip, 1); gl.uniform2f(balls.u.uSkySize, o.sky.naturalWidth, o.sky.naturalHeight);
  o.into.prepend(canvas);

  var cw = canvas.width, ch = canvas.height, r0 = Math.max(16, Math.min(48, Math.min(W, H) * 0.056)) * k, most = Math.hypot(cw, ch) * 1.15, SKY = o.shot + 0.02;
  function frame() {
    if (over) return;
    var t = o.clock(), a = both(part(t, 0, 0.4)), rise = both(part(t, 0.4, 2.4)), open = SKY - 0.05;
    var bubB = Math.pow(part(t, open, o.duration - 0.05), 2), bubR = Math.pow(part(t, open + 0.1, o.duration - 0.05), 2), film = o.video, live = film && film.readyState > 1 && film.currentTime >= SKY;
    var blueR = r0 * a * mix(1, 2.6, rise) * (1 + 0.05 * Math.sin(t * 9)), redR = r0 * 0.62 * a * mix(1, 1.6, rise) * (1 + 0.05 * Math.cos(t * 11)), blueY = ch * mix(0.45, 0.29, rise), redY = ch * mix(0.57, 0.75, rise);
    if (live) try { gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, film); } catch (e) { live = false; }

    [squares, balls].forEach(function (q) {
      gl.useProgram(q.p); gl.uniform2f(q.u.uBlue, cw / 2, blueY); gl.uniform2f(q.u.uRed, cw / 2, redY); gl.uniform1f(q.u.uBlueR, blueR); gl.uniform1f(q.u.uRedR, redR); gl.uniform1f(q.u.uTime, t);
    });
    gl.clear(gl.COLOR_BUFFER_BIT);
    drawSquares(0, 1);                                                    // behind the balls
    gl.useProgram(balls.p); attribute(balls, 'p', corners, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(balls.u.uLive, live ? 1 : 0); if (live) gl.uniform2f(balls.u.uClipSize, film.videoWidth, film.videoHeight);
    gl.uniform1f(balls.u.uBub, bubB); gl.uniform1f(balls.u.uBubB, mix(blueR * 0.9, most, bubB)); gl.uniform1f(balls.u.uBubR, mix(redR * 0.9, most, bubR)); gl.uniform1f(balls.u.uBalls, a * (1 - part(t, SKY, SKY + 0.25)));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (t < SKY + 0.2) drawSquares(1, 1 - part(t, open, SKY + 0.2));      // in front of them
    if (!begun) { begun = true; if (o.first) o.first(); }
    if (t >= o.duration) { over = true; if (o.done) o.done(); return; }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return { stop: function () { var lose = gl.getExtension('WEBGL_lose_context'); over = true; cancelAnimationFrame(raf); canvas.remove(); if (lose) lose.loseContext(); } };
}

window.HollowPurpleFX = { play: play };
}());
