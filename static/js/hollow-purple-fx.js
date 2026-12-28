/* hollow-purple-fx.js — what leads into the Hollow Purple clip, drawn over the page on one WebGL canvas.
   Squares spread from the button that was clicked, and in them is the clip's own sky, already turning. Blue comes down out
   of the top and Red up from below, past the viewer and away into the sky. All of it slows into the exact picture the clip
   shows 3.2 seconds in, at the clip's own speed, so the clip can take over without anything on the screen changing.
   scripts/art/sky.py made the two pictures from that frame.
     HollowPurpleFX.play({ into, sky, marbles, from: [x, y], lead, clock, view, full, done }) → { stop }
     `lead` is how many seconds it all takes, clock() how many are left (below zero once the clip has taken over), and
     view(left) where the clip is on the screen: x, y, w and h, in pixels. `full` is called once the page is covered. */
(function () {
'use strict';

var CELL = 26, SPREAD = 0.46, JITTER = 0.1, GROW = 0.26, OUT = 0.24;      // the squares: their size in pixels, and seconds to cross the screen, apart from each other, to grow, and for the clip to show through at the end

var VERTEX = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
var PICTURE = [
  'precision highp float;',
  'uniform sampler2D uSky, uBalls; uniform vec2 uRes, uFrom, uTurn; uniform vec4 uWin; uniform vec3 uBlue, uRed;',
  'uniform float uCell, uFar, uSince, uScale, uZoom, uAlpha;',
  'const vec2 C = vec2(1048.0, 630.0);',                                               // what the clip's sky turns around, in the clip's own pixels
  'float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }',
  'vec4 ball(vec2 at, vec3 b, float side){',                                           // its middle and how far it reaches
  '  vec2 q = (at - b.xy) / b.z; if (max(abs(q.x), abs(q.y)) > 0.99) return vec4(0.0);',
  '  return texture2D(uBalls, vec2((q.x * 0.5 + 0.5 + side) * 0.5, q.y * 0.5 + 0.5));',
  '}',
  'void main(){',
  '  vec2 f = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y), cell = floor(f / uCell), mid = (cell + 0.5) * uCell, d = abs(f - mid);',
  '  float k = clamp((uSince - length(mid - uFrom) / uFar * ' + SPREAD.toFixed(2) + ' - hash(cell) * ' + JITTER.toFixed(2) + ') / ' + GROW.toFixed(2) + ', 0.0, 1.0); k = 1.0 - (1.0 - k) * (1.0 - k) * (1.0 - k);',
  '  float shown = k >= 1.0 ? 1.0 : k <= 0.0 ? 0.0 : clamp(uCell * 0.5 * k - max(d.x, d.y) + 0.5, 0.0, 1.0); if (shown <= 0.0) { gl_FragColor = vec4(0.0); return; }',
  '  vec2 v = ((f - uWin.xy - uWin.zw * 0.5) / uScale + vec2(960.0, 540.0) - C) / uZoom;',
  '  vec2 at = C + vec2(v.x * uTurn.x + v.y * uTurn.y, v.y * uTurn.x - v.x * uTurn.y);',
  '  vec3 c = texture2D(uSky, (at + vec2(128.0, 200.0)) / vec2(2176.0, 1480.0)).rgb;',
  '  vec4 b = ball(at, uBlue, 0.0), r = ball(at, uRed, 1.0); c = c * (1.0 - b.a) + b.rgb; c = c * (1.0 - r.a) + r.rgb;',
  '  vec2 in2 = step(uWin.xy, f) * step(f, uWin.xy + uWin.zw); c *= in2.x * in2.y;',    // black around the clip on a tall screen
  '  gl_FragColor = vec4(c, 1.0) * shown * uAlpha;',
  '}'].join('\n');

function program(gl) {
  var p = gl.createProgram(), u = {};
  [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, PICTURE]].forEach(function (q) {
    var s = gl.createShader(q[0]); gl.shaderSource(s, q[1]); gl.compileShader(s); gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  });
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  for (var i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { var name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
  gl.useProgram(p); return u;
}
function texture(gl, unit, picture, small) {                              // `small` pictures are drawn at a fraction of their size, so they need smaller copies
  gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  if (small) gl.generateMipmap(gl.TEXTURE_2D);
  [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, small ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
}

/* Everything as it is `s` seconds before the clip takes over. At zero it is the clip's own frame, moving the way the clip
   does. The numbers near zero were measured there: 24 degrees a second, and both marbles closing in by a fifth. */
function scene(s, lead) {
  var k = Math.max(0, Math.min(1, s / lead)), far = k * k * k, turn = s <= 0 ? -24 * s : -(3 * s + 7 * lead * (1 - Math.pow(1 - k, 3)));
  function marble(x, y, half, near, off, big) { var r = 1 + near * s + off * far; return [1048 + (x - 1048) * r, 630 + (y - 630) * r, half * (1 + big[0] * s + big[1] * far)]; }
  return { turn: turn * Math.PI / 180, zoom: s <= 0 ? 1 - 0.05 * s : 1 + 0.35 * far, blue: marble(969, 170, 152, 0.2, 0.62, [0.12, 1.7]), red: marble(958, 935, 66, 0.2, 0.62, [0, 3.2]) };
}

function play(o) {
  var canvas = document.createElement('canvas'), gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) throw new Error('no WebGL');
  canvas.className = 'viewer-fx'; canvas.setAttribute('aria-hidden', 'true');
  var u = program(gl), begun = 0, covered = false, over = false, W, H, k;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(gl.getAttribLocation(gl.getParameter(gl.CURRENT_PROGRAM), 'p'), 2, gl.FLOAT, false, 0, 0);
  texture(gl, 0, o.sky); texture(gl, 1, o.marbles, true); gl.uniform1i(u.uSky, 0); gl.uniform1i(u.uBalls, 1);

  function size() {
    if (W === innerWidth && H === innerHeight) return;
    W = innerWidth; H = innerHeight; k = Math.min(window.devicePixelRatio || 1, 1.5); canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform2f(u.uFrom, o.from[0] * k, o.from[1] * k); gl.uniform1f(u.uCell, CELL * k);
    gl.uniform1f(u.uFar, Math.hypot(Math.max(o.from[0], W - o.from[0]), Math.max(o.from[1], H - o.from[1])) * k);
  }
  function frame(now) {
    if (over) return;
    if (!begun) begun = now;
    var since = (now - begun) / 1000, left = Math.min(o.lead, o.clock()), q = scene(left, o.lead), v = o.view(Math.max(0, left)); size();
    gl.uniform1f(u.uSince, since); gl.uniform2f(u.uTurn, Math.cos(q.turn), Math.sin(q.turn)); gl.uniform1f(u.uZoom, q.zoom); gl.uniform3fv(u.uBlue, q.blue); gl.uniform3fv(u.uRed, q.red);
    gl.uniform4f(u.uWin, v[0] * k, v[1] * k, v[2] * k, v[3] * k); gl.uniform1f(u.uScale, Math.max(v[2] / 1920, v[3] / 1080) * k); gl.uniform1f(u.uAlpha, left < 0 ? Math.max(0, 1 + left / OUT) : 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!covered && since > SPREAD + JITTER + GROW) { covered = true; o.full(); }
    if (left < -OUT) { stop(); o.done(); return; }
    requestAnimationFrame(frame);
  }
  function stop() { if (over) return; over = true; canvas.remove(); var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); }
  o.into.append(canvas); requestAnimationFrame(frame);
  return { stop: stop };
}

window.HollowPurpleFX = { play: play };
}());
