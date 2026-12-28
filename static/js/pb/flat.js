/* pb/flat.js — the same fight for a browser that has no WebGL 2, or no graphics chip to run it on. The hall is a still
   picture taken from where the camera always stands, and the rest is drawn on a plain canvas. It takes the same orders
   as pb/gl.js, so pb/stage.js doesn't have to know which of the two it has. */
(function (root) {
'use strict';
var FOV = 64;                                              // how much of the hall the two square pictures show, in degrees
// the colours of the shapes the graphics chip would draw, from the middle out
var ORB = [['#fff3c4', '#ffc13d', '#f0641a'], ['#ffe9a8', '#ffb02e', '#e8541a'], ['#e8f8ff', '#58b8ff', '#1f5cf0'], ['#ffe9a0', '#e9b84a', '#e9b84a'], ['#d8f0ff', '#58a8f0', '#58a8f0'], ['#e6dcff', '#8f6cf0', '#4a32b8'], null, ['#fff6d8', '#ffc840', '#f07020'], ['#e6dcff', '#8f6cf0', '#4a32b8'], null, null, null];

function create(canvas) {
  var g = canvas.getContext('2d'); if (!g) return null;
  var cam = { eye: [0, 3, 12.5], at: [0, 1.6, -3], fov: 32, shift: [0, 0], right: [1, 0, 0], up: [0, 1, 0] }, W = 1, H = 1, back = null, tmp = document.createElement('canvas'), tg = tmp.getContext('2d'), front, asp = 1;

  function one(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function aim() { front = one([cam.at[0] - cam.eye[0], cam.at[1] - cam.eye[1], cam.at[2] - cam.eye[2]]); cam.right = one(cross(front, [0, 1, 0])); cam.up = cross(cam.right, front); asp = W / H; }
  // where a point of the hall lands on the canvas, and how many pixels one tile is there
  function to(p) {
    var d = [p[0] - cam.eye[0], p[1] - cam.eye[1], p[2] - cam.eye[2]], z = Math.max(0.3, dot(d, front)), k = 1 / Math.tan(cam.fov * Math.PI / 360) / z;
    return { x: (dot(d, cam.right) * k / asp + cam.shift[0]) * W / 2 + W / 2, y: H / 2 - (dot(d, cam.up) * k + cam.shift[1]) * H / 2, k: k * H / 2, z: z };
  }
  function project(p) { var q = to(p); return [q.x / W, q.y / H, q.z]; }
  // light brighter than white, brought down to what a canvas can show
  function rgb(c, a) { return 'rgba(' + c.slice(0, 3).map(function (v) { return Math.round(255 * Math.pow(v * 1.15 / (1 + v), 0.45)); }).join(',') + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; }

  function sprite(q, st) {
    var c = q.cell, f = Math.floor(q.frame) % c.n, p = to(q.at), w = c.w / 32 * p.k * q.wide, h = c.h / 32 * p.k * q.tall, s = to([q.at[0], 0, q.at[2]]); if (q.alpha === 0 || w < 1 || h < 1) return;
    g.fillStyle = 'rgba(0,0,0,.34)'; g.beginPath(); g.ellipse(s.x, s.y, w * 0.38, w * 0.07, 0, 0, 7); g.fill();
    tmp.width = c.w; tmp.height = c.h; tg.drawImage(q.sheet, f % c.cols * (c.w + 8) + 4, Math.floor(f / c.cols) * (c.h + 8) + 4, c.w, c.h, 0, 0, c.w, c.h); tg.globalCompositeOperation = 'source-atop';
    var d = 0.75 * st.dim + (st.night ? 0.22 : 0); if (d > 0.02) { tg.fillStyle = 'rgba(4,8,20,' + d + ')'; tg.fillRect(0, 0, c.w, c.h); }
    if (q.tint && q.tint[3] > 0.02) { tg.fillStyle = rgb(q.tint, q.tint[3]); tg.fillRect(0, 0, c.w, c.h); } tg.globalCompositeOperation = 'source-over';
    g.imageSmoothingEnabled = false; g.drawImage(tmp, p.x - w / 2, p.y - h, w, h);
  }
  function orb(o) {
    var p = to(o.at), w = o.size[0] * p.k, h = o.size[1] * p.k, c = ORB[o.kind], a = Math.min(1, o.amt), G, i;
    if (o.kind === 7 || o.kind === 8) {                      // a beam or a breath, from where it starts to where it is by now
      var r = o.right, L = o.size[0], end = Math.min(1, o.age) * 2 - 1, from = to([o.at[0] - r[0] * L, o.at[1] - r[1] * L, o.at[2] - r[2] * L]), till = to([o.at[0] + r[0] * L * end, o.at[1] + r[1] * L * end, o.at[2] + r[2] * L * end]), over = Math.max(0, o.age - 1);
      for (i = 2; i >= 0; i--) { var wide = o.size[1] * [0.4, 0.75, 1.1][i] * (1 - over), x = till.x - from.x, y = till.y - from.y, l = Math.hypot(x, y) || 1, n = [-y / l, x / l], a0 = wide * from.k * (o.kind === 8 ? 0.18 : 0.7), a1 = wide * till.k * (o.kind === 8 ? 1 : 0.7); g.fillStyle = c[i]; g.globalAlpha = a * [0.95, 0.75, 0.5][i]; g.beginPath(); g.moveTo(from.x + n[0] * a0, from.y + n[1] * a0); g.lineTo(till.x + n[0] * a1, till.y + n[1] * a1); g.lineTo(till.x - n[0] * a1, till.y - n[1] * a1); g.lineTo(from.x - n[0] * a0, from.y - n[1] * a0); g.fill(); }
    } else if (o.kind === 3 || o.kind === 4) {
      g.globalAlpha = a * 0.42; g.fillStyle = c[1]; g.fillRect(p.x - w, p.y - h, w * 2, h * 2); g.globalAlpha = a; g.strokeStyle = c[0]; g.lineWidth = Math.max(2, p.k * 0.05); g.strokeRect(p.x - w, p.y - h, w * 2, h * 2); g.lineWidth = 1; g.globalAlpha = a * 0.6; g.beginPath(); for (i = 1; i < 8; i++) { g.moveTo(p.x - w + w * i / 4, p.y - h); g.lineTo(p.x - w + w * i / 4, p.y + h); g.moveTo(p.x - w, p.y - h + h * i / 4); g.lineTo(p.x + w, p.y - h + h * i / 4); } g.stroke();
    } else if (o.kind === 6) { g.globalAlpha = a; g.strokeStyle = rgb(o.hue || [3.4, 1.3, 3.2], 1); g.lineWidth = Math.max(2, w * 0.1); g.beginPath(); g.ellipse(p.x, p.y, w * 0.82, h * 0.82, 0, 0, 7); g.stroke(); }
    else if (o.kind === 9) { g.globalAlpha = a * (1 - Math.max(0, o.age - 0.6) * 2); g.strokeStyle = '#fff'; g.lineWidth = Math.max(3, w * 0.09); for (i = 0; i < 3; i++) { var k = Math.max(0, Math.min(1, o.age * 3.4 - i * 0.34)), X = p.x + (i - 1) * w * 0.4; if (!k) continue; g.beginPath(); g.moveTo(X + w * 0.6, p.y - h * 0.95); g.quadraticCurveTo(X + w * 0.35, p.y, X + w * (0.6 - 1.12 * k), p.y + h * (1.9 * k - 0.95)); g.stroke(); } }
    else if (o.kind === 10) { g.globalAlpha = a * (1 - o.age); g.fillStyle = '#fff'; g.beginPath(); for (i = 0; i < 16; i++) { var an = i / 16 * 6.283 + o.seed, R = w * Math.min(1, o.age * 3) * (i % 2 ? 0.22 : 0.75 + 0.25 * (i % 4 / 2)); g.lineTo(p.x + Math.cos(an) * R, p.y + Math.sin(an) * R); } g.fill(); }
    else if (o.kind === 11) { g.globalAlpha = 0.55 * (1 - o.age); g.fillStyle = rgb(o.hue, 1); g.beginPath(); g.ellipse(p.x, p.y, w * 0.8, h * 0.8, 0, 0, 7); g.fill(); }
    else { G = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(1, w)); G.addColorStop(0, c[0]); G.addColorStop(0.4, c[1]); G.addColorStop(0.75, c[2]); G.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a * 0.9; g.fillStyle = G; g.save(); g.translate(p.x, p.y); g.scale(1, h / w); g.translate(-p.x, -p.y); g.fillRect(p.x - w, p.y - w, w * 2, w * 2); g.restore(); }
    g.globalAlpha = 1;
  }

  function draw(st) {
    aim(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#05080c'; g.fillRect(0, 0, W, H);
    if (back) { var k = Math.tan(FOV * Math.PI / 360) / Math.tan(cam.fov * Math.PI / 360) * H, x = W / 2 + cam.shift[0] * W / 2, y = H / 2 - cam.shift[1] * H / 2; g.imageSmoothingEnabled = true; g.drawImage(back, x - k / 2, y - k / 2, k, k); }
    if (st.dim) { g.fillStyle = 'rgba(2,5,14,' + 0.7 * st.dim + ')'; g.fillRect(0, 0, W, H); }
    st.sprites.slice().sort(function (a, b) { return a.at[2] - b.at[2]; }).forEach(function (q) { sprite(q, st); });
    st.orbs.forEach(orb); var i, p, q, l = st.lines, b = st.bits; g.globalCompositeOperation = 'lighter';
    for (i = 0; i < l.length; i += 48) { g.fillStyle = rgb([l[i + 3], l[i + 4], l[i + 5]], l[i + 6]); g.beginPath(); [0, 8, 16, 40].forEach(function (o) { p = to([l[i + o], l[i + o + 1], l[i + o + 2]]); g.lineTo(p.x, p.y); }); g.fill(); }
    for (i = 0; i < b.length; i += 9) { p = to([b[i], b[i + 1], b[i + 2]]); q = Math.max(1.5, b[i + 3] * p.k); g.globalCompositeOperation = b[i + 8] ? 'source-over' : 'lighter'; g.fillStyle = rgb([b[i + 4], b[i + 5], b[i + 6]], b[i + 7]); g.fillRect(p.x - q / 2, p.y - q / 2, q, q); }
    g.globalCompositeOperation = 'source-over'; if (st.fade < 1) { g.fillStyle = 'rgba(0,0,0,' + (1 - st.fade) + ')'; g.fillRect(0, 0, W, H); }
  }
  return { flat: true, cam: cam, aim: aim, project: project, draw: draw, sheet: function (i) { return i; }, setLight: function (i) { back = i; }, ready: function () { return Promise.resolve(); }, free: function () {},
    size: function (w, h) { W = canvas.width = Math.max(16, Math.round(w)); H = canvas.height = Math.max(16, Math.round(h)); } };
}
root.PB.flat = { create: create, FOV: FOV };
})(window);
