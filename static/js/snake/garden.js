/* garden.js — the garden by the Rideau Canal, drawn pixel by pixel for each of the four seasons. Seen from above at a
   slant, so everything has a front. One lawn square is 16 pixels. Nothing here is loaded, every leaf is worked out. */
(function () {
'use strict';

function hx(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function hash(x, y, s) { var n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1440662683); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function noise(x, y, s) { var a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(a, b, s) * (1 - u) + hash(a + 1, b, s) * u) * (1 - v) + (hash(a, b + 1, s) * (1 - u) + hash(a + 1, b + 1, s) * u) * v; }
function ramp(list) { return list.map(hx); }
var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function dith(x, y) { return (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16; }

function Pix(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
Pix.prototype.px = function (x, y, c, a) {
  x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; var i = (y * this.w + x) * 4, d = this.d; if (typeof c === 'string') c = hx(c);
  if (a == null || a >= 1 || !d[i + 3]) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a == null ? 255 : Math.max(d[i + 3], a * 255); } else { d[i] += (c[0] - d[i]) * a; d[i + 1] += (c[1] - d[i + 1]) * a; d[i + 2] += (c[2] - d[i + 2]) * a; }
};
Pix.prototype.rect = function (x, y, w, h, c, a) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) this.px(x + i, y + j, c, a); };
Pix.prototype.map = function (rows, x, y, key) { for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) { var c = key[rows[j][i]]; if (c) this.px(x + i, y + j, c); } };
Pix.prototype.shade = function (x, y, rx, ry, a) { for (var j = -ry; j <= ry; j++) for (var i = -rx; i <= rx; i++) { var d = (i * i) / (rx * rx) + (j * j) / (ry * ry); if (d < 1 && (d < 0.72 || dith(x + i, y + j) > (d - 0.72) / 0.28)) this.px(x + i, y + j, [14, 24, 52], a); } };

// ── the four seasons ──
var S = [
  { name: 'spring', grass: ramp(['#4a8f35', '#62a83e', '#74b948', '#8acb57', '#a9de72']), leaf: [ramp(['#7d3a5c', '#b35f86', '#dd8dae', '#f5bccf', '#fff0f3']), ramp(['#24552f', '#3a7d35', '#5ba63c', '#88cb52', '#bce97a']), ramp(['#8c5a78', '#c08fae', '#e6bcd2', '#f9e1ea', '#ffffff'])], fir: ramp(['#0f322c', '#174a3a', '#21654a', '#328158', '#55a26e']), hedge: ramp(['#1f4a2c', '#2f6e34', '#46903d', '#69b34c', '#97d265']), water: ramp(['#1d5672', '#276e8e', '#3488a8', '#55a9c2', '#a4dbe4']) },
  { name: 'summer', grass: ramp(['#2f7a3a', '#3f9142', '#4da24a', '#62b554', '#86cc6a']), leaf: [ramp(['#123c2b', '#1d5d38', '#2f8044', '#52a34f', '#86c964']), ramp(['#17452a', '#246a35', '#3b8e41', '#63b14d', '#9ad468']), ramp(['#0f3a33', '#185a44', '#287b52', '#479d60', '#7cc47c'])], fir: ramp(['#0d2c29', '#144237', '#1d5c46', '#2b7856', '#4a986b']), hedge: ramp(['#173f2a', '#235f34', '#35813d', '#55a34a', '#80c55f']), water: ramp(['#174f74', '#206893', '#2c83b0', '#4ba5cb', '#a0dcec']) },
  { name: 'autumn', grass: ramp(['#567a35', '#6f9640', '#83a94a', '#9cbd5a', '#c2d67c']), leaf: [ramp(['#571318', '#8d1f1c', '#c33c1f', '#ea6a2a', '#ffa548']), ramp(['#70400f', '#a86314', '#da9020', '#f6bd38', '#ffe585']), ramp(['#651f12', '#9e3a15', '#d3641b', '#f3942f', '#ffc768'])], fir: ramp(['#112e2a', '#1b4437', '#295d45', '#3b7652', '#5d9465']), hedge: ramp(['#4b2718', '#79401b', '#a4611f', '#cb8a2e', '#e8b54e']), water: ramp(['#26495f', '#345f76', '#46788c', '#6b98a5', '#b4cfcf']) },
  { name: 'winter', grass: ramp(['#a9bfdc', '#ccdcee', '#dfeaf6', '#eff6fc', '#ffffff']), leaf: [ramp(['#39424f', '#525b69', '#6f7886', '#dfeaf6', '#ffffff'])], fir: ramp(['#10322f', '#1a483d', '#286150', '#3f7e66', '#6a9e83']), hedge: ramp(['#1d4236', '#2b5c46', '#3f7757', '#dfeaf6', '#ffffff']), water: ramp(['#86b0d0', '#a5c8e0', '#bfdaec', '#d8ebf6', '#f6fcff']) },
];
var SNOW = ramp(['#9db5d6', '#bfd2e8', '#dce8f5', '#f1f7fd', '#ffffff']), STONE = ramp(['#4d5562', '#6d7683', '#8f98a4', '#b4bbc3', '#d9dde0']), BARK = ramp(['#2f2320', '#4a362c', '#6b4f3c', '#8d6d52', '#ad8d6c']), IRON = ramp(['#14171d', '#232830', '#39414d', '#5b6674']);

// ── grass, mown in squares so the lawn tells you where you can go ──
function lawn(p, s, f) {
  var g = S[s].grass;
  for (var y = 0; y < p.h; y++) for (var x = 0; x < p.w; x++) {
    var on = x >= f.x && y >= f.y && x < f.x + f.c * 16 && y < f.y + f.r * 16, cx = Math.floor((x - f.x) / 16), cy = Math.floor((y - f.y) / 16), n = noise(x / 13, y / 9, 3) * 0.6 + noise(x / 5, y / 4, 5) * 0.4, k;
    if (on) { var A = g[2], C = (cx + cy) & 1 ? 0.42 : 0.04, D = n > 0.66 && dith(x, y) < (n - 0.66) * 2 ? 0.16 : 0; p.px(x, y, [A[0] + (g[1][0] - A[0]) * (C + D), A[1] + (g[1][1] - A[1]) * (C + D), A[2] + (g[1][2] - A[2]) * (C + D)]); continue; }
    k = 1.45 + (n - 0.5) * 1.5 + (dith(x, y) - 0.5) * 0.7; p.px(x, y, g[Math.max(0, Math.min(4, Math.floor(k)))]);
  }
  // blades and tufts, thicker away from the lawn
  for (var i = 0; i < p.w * p.h / 34; i++) {
    var tx = Math.floor(hash(i, 1, 9) * p.w), ty = Math.floor(hash(i, 2, 9) * p.h), inside = tx > f.x && ty > f.y && tx < f.x + f.c * 16 && ty < f.y + f.r * 16, q = hash(i, 3, 9); if (inside && (q > 0.3 || i % 3)) continue;
    var dk = g[inside ? 1 : 0], lt = g[inside ? 3 : 2];
    if (s === 3) { if (q < 0.2) { p.px(tx, ty, SNOW[1]); p.px(tx + 1, ty, SNOW[1]); p.px(tx, ty - 1, SNOW[4]); } continue; }
    if (q < 0.16) { p.px(tx, ty, dk); p.px(tx, ty - 1, lt); p.px(tx + 2, ty, dk); p.px(tx + 2, ty - 1, lt); p.px(tx + 1, ty, dk); } else if (q < 0.3) { p.px(tx, ty, lt); p.px(tx, ty - 1, lt); } else { p.px(tx, ty, dk); p.px(tx + 1, ty - 1, dk); }
  }
  // the few things that grow on it
  for (i = 0; i < p.w * p.h / 420; i++) {
    var x2 = Math.floor(hash(i, 4, 9) * p.w), y2 = Math.floor(hash(i, 5, 9) * p.h), r = hash(i, 6, 9), onLawn = x2 > f.x - 2 && y2 > f.y - 2 && x2 < f.x + f.c * 16 + 2 && y2 < f.y + f.r * 16 + 2; if (onLawn && i % 4) continue;
    if (s === 0) { var c = r < 0.45 ? ['#fff3a0', '#ffd23c'] : r < 0.8 ? ['#ffffff', '#f7d34a'] : ['#f6bcd4', '#e27aa6']; p.px(x2, y2 - 1, c[0]); p.px(x2 - 1, y2, c[0]); p.px(x2 + 1, y2, c[0]); p.px(x2, y2 + 1, c[0]); p.px(x2, y2, c[1]); }
    else if (s === 1 && r < 0.4) { p.px(x2, y2, '#ffffff'); p.px(x2 + 1, y2, '#e8f0d8'); }
    else if (s === 2) leafOn(p, x2, y2, i);
  }
}
var FALL = [['#c33c1f', '#ea6a2a'], ['#da9020', '#f6bd38'], ['#8d1f1c', '#c33c1f'], ['#a86314', '#da9020']];
function leafOn(p, x, y, i) { var c = FALL[i & 3]; p.px(x, y, c[1]); p.px(x + 1, y, c[0]); p.px(x, y + 1, c[0]); if (i % 3) { p.px(x - 1, y, c[1]); p.px(x, y - 1, c[1]); } }

// ── a tree is a pile of round clumps, each one lit from the upper left and broken up into leaves ──
function crown(p, cx, cy, clumps, R, snow) {
  var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; clumps.forEach(function (c) { x0 = Math.min(x0, c[0] - c[2]); x1 = Math.max(x1, c[0] + c[2]); y0 = Math.min(y0, c[1] - c[2]); y1 = Math.max(y1, c[1] + c[2]); });
  for (var y = Math.floor(y0) - 2; y <= y1 + 2; y++) for (var x = Math.floor(x0) - 2; x <= x1 + 2; x++) {
    var best = -1e9, who = null, edge = 1e9;
    for (var i = 0; i < clumps.length; i++) { var c = clumps[i], jag = (noise((cx + x) / 2.3, (cy + y) / 2.3, 21 + i) - 0.5) * 3.4, dx = x - c[0], dy = (y - c[1]) * 1.08, d = Math.sqrt(dx * dx + dy * dy) + jag; if (d < c[2]) { var z = Math.sqrt(c[2] * c[2] - Math.max(0, d) * Math.max(0, d)) + c[3]; if (z > best) { best = z; who = c; edge = c[2] - d; } } }
    if (!who) continue;
    var nx = (x - who[0]) / who[2], ny = (y - who[1]) / who[2], leaf = hash(Math.floor((cx + x + (cy + y & 1)) / 2), cy + y, 27), l = 0.50 - nx * 0.40 - ny * 0.62 + (leaf - 0.5) * 0.42 + who[3] * 0.012;
    if (edge < 1.3 && ny > -0.25) l -= 0.34; if (y > y1 - (y1 - y0) * 0.26) l -= 0.16;
    var k = Math.max(0, Math.min(4, Math.floor(l * 5 + (dith(cx + x, cy + y) - 0.5) * 0.55))), col = R[k];
    if (snow && ny < -0.05 && leaf > 0.24) col = SNOW[Math.min(4, k + 1)];
    p.px(cx + x, cy + y, col);
  }
}
function trunk(p, x, y, w, h) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) { var fl = j > h - 3 ? 1 : 0; for (var e = -fl; e <= fl; e++) p.px(x - (w >> 1) + i + e, y - j, BARK[Math.max(0, Math.min(4, Math.floor(3.4 - i * 3.6 / w + (hash(x + i, (y - j) >> 1, 31) - 0.5) * 1.5)))]); } }
function tree(p, x, y, size, R, seed) {
  p.shade(x + Math.round(size * 0.35), y + 1, Math.round(size * 1.15), Math.round(size * 0.42), 0.26); trunk(p, x, y, Math.max(4, Math.round(size * 0.26)), Math.round(size * 0.9));
  var c = [], n = 11; for (var i = 0; i < n; i++) { var a = i / n * 6.283 + hash(i, seed, 41), r = size * (0.52 + 0.26 * hash(i, seed, 43)); c.push([Math.cos(a) * r * 1.12, Math.sin(a) * r * 0.86, size * (0.40 + 0.18 * hash(i, seed, 47)), -Math.sin(a) * 1.5 + hash(i, seed, 45) * 3]); }
  c.push([-size * 0.12, -size * 0.2, size * 0.62, 4], [size * 0.3, size * 0.1, size * 0.5, 3], [-size * 0.38, size * 0.14, size * 0.46, 5], [size * 0.02, -size * 0.52, size * 0.46, 7]);
  crown(p, x, Math.round(y - size * 1.42), c, R);
}
// in winter the maples are bare, with snow lying along the top of every branch
function bare(p, x, y, size, seed) {
  p.shade(x + 5, y + 1, Math.round(size * 0.9), Math.round(size * 0.3), 0.18); var lines = [];
  (function grow(ax, ay, ang, len, w, d, id) { var bx = ax + Math.cos(ang) * len, by = ay + Math.sin(ang) * len; lines.push([ax, ay, bx, by, w]); if (d <= 0) return; var k = d > 3 ? 2 : 2 + (hash(id, seed, 51) > 0.55 ? 1 : 0); for (var i = 0; i < k; i++) { var sp = (i - (k - 1) / 2) * (0.62 + 0.25 * hash(id + i, seed, 53)) + (hash(id + i, seed, 55) - 0.5) * 0.35; grow(bx, by, ang + sp - (Math.cos(ang) * 0.06), len * (0.70 + 0.14 * hash(id + i, seed, 57)), Math.max(1, w * 0.68), d - 1, id * 3 + i + 1); } })(x, y, -Math.PI / 2, size * 0.62, Math.max(3, size * 0.2), 5, 1);
  lines.forEach(function (l) { var n = Math.ceil(Math.hypot(l[2] - l[0], l[3] - l[1]) * 2); for (var i = 0; i <= n; i++) { var u = i / n, lx = l[0] + (l[2] - l[0]) * u, ly = l[1] + (l[3] - l[1]) * u, w = Math.max(1, Math.round(l[4] * (1 - u * 0.3))); for (var q = 0; q < w; q++) p.px(lx - w / 2 + q, ly, BARK[w > 1 ? Math.max(0, Math.min(3, 3 - Math.floor(q * 3 / w))) : 1]); if (Math.abs(l[2] - l[0]) > Math.abs(l[3] - l[1]) * 0.5) p.px(lx, ly - 1, SNOW[4]); } });
  for (var j = -3; j <= 3; j++) p.px(x + j, y, SNOW[3]);
}
// firs keep their needles, three to five skirts one above the other
function fir(p, x, y, h, R, seed, snow) {
  p.shade(x + 4, y + 1, Math.round(h * 0.36), Math.round(h * 0.13), 0.26); trunk(p, x, y, 4, Math.round(h * 0.2)); var T = 5;
  for (var t = 0; t < T; t++) { var y0 = y - h * 0.12 - (T - 1 - t) * h * 0.17 - h * 0.28, y1 = y - h * 0.12 - (T - 1 - t) * h * 0.155, wb = h * (0.13 + 0.066 * t);
    for (var yy = Math.floor(y0); yy <= y1; yy++) { var u = (yy - y0) / (y1 - y0), w = wb * (0.16 + 0.84 * u); for (var xx = -Math.ceil(w) - 1; xx <= w + 1; xx++) { var jag = (hash(x + xx, seed + t, 61) - 0.5) * 3.2; if (Math.abs(xx) > w || yy > y1 - 2 + jag) continue; var l = 0.62 - xx / wb * 0.42 - (u > 0.72 ? (u - 0.72) * 1.5 : 0) + (hash(x + xx, yy, 63) - 0.5) * 0.36, k = Math.max(0, Math.min(4, Math.floor(l * 5))), c = R[k]; if (snow && u < 0.60 + 0.24 * hash(x + xx, t + seed, 65) && u > 0.06 && xx / wb < 0.72) c = SNOW[Math.max(1, Math.min(4, k + 1))]; p.px(x + xx, yy, c); } } }
}
// a clipped hedge that runs down the picture, so most of what shows is its flat top
function hedge(p, x, y, w, h, s) {
  var R = S[s].hedge, f = 9; for (var j = 3; j < h + 3; j++) for (var i = w; i < w + 3; i++) p.px(x + i, y + j, [14, 24, 52], 0.26);
  for (j = 0; j < h; j++) for (i = 0; i < w; i++) {
    var top = j < h - f, n = hash(Math.floor((x + i + (y + j & 1)) / 2), y + j, 71), l = top ? 0.62 - (i / w - 0.4) * 0.34 : 0.26 - (j - h + f) / f * 0.16; l += (n - 0.5) * 0.42; if (i === 0 || i === w - 1) l -= 0.2; if (j < 2) l += 0.16; if ((i === 0 || i === w - 1) && (j === 0 || j === h - 1)) continue;
    var k = Math.max(0, Math.min(4, Math.floor(l * 5))), c = R[k]; if (s === 3) c = top && i > 0 ? SNOW[Math.max(1, Math.min(4, k + 1))] : R[Math.min(2, k)]; p.px(x + i, y + j, c);
  }
}

// ── flower beds. Tulips in May, then what the city plants after them ──
var TULIP = [['#8f1420', '#d42a36', '#ff6a62'], ['#b56a08', '#f4b41f', '#ffe36a'], ['#a02562', '#e4568f', '#ffa3c0'], ['#b9c0cc', '#eef1f5', '#ffffff'], ['#5a2a86', '#8d4fc0', '#c590ea'], ['#b2400e', '#ef7a22', '#ffb45a']];
function tulip(p, x, y, c, g) { p.px(x, y, g[0]); p.px(x, y - 1, g[1]); p.px(x, y - 2, g[1]); p.px(x - 1, y - 1, g[2]); p.px(x - 2, y - 2, g[2]); p.px(x + 1, y, g[1]); p.px(x + 2, y - 1, g[1]); y -= 3; p.px(x - 1, y, c[0]); p.px(x, y, c[1]); p.px(x + 1, y, c[0]); p.px(x - 1, y - 1, c[2]); p.px(x, y - 1, c[1]); p.px(x + 1, y - 1, c[0]); p.px(x - 1, y - 2, c[2]); p.px(x, y - 2, c[1]); p.px(x + 1, y - 2, c[1]); p.px(x - 1, y - 3, c[1]); p.px(x + 1, y - 3, c[1]); }
function bed(p, x, y, w, rows, s, seed) {
  var g = S[s].hedge, h = rows * 5 + 5, i, r, soil = ramp(['#3a261d', '#543829', '#6d4b36']);
  for (var j = 0; j < h; j++) for (i = 0; i < w; i++) { if ((i === 0 || i === w - 1) && (j === 0 || j === h - 1)) continue; p.px(x + i, y + j, s === 3 ? SNOW[(j < 2 ? 4 : 3) - (hash(x + i, y + j, 81) > 0.8 ? 1 : 0)] : soil[hash(x + i, y + j, 81) > 0.7 ? 2 : j < 2 ? 0 : 1]); }
  for (i = 0; i < w; i += 1) p.px(x + i, y + h, s === 3 ? SNOW[0] : STONE[1 + (((x + i) >> 2) & 1)]), p.px(x + i, y + h - 1, s === 3 ? SNOW[4] : (x + i) % 5 === 0 ? STONE[1] : STONE[3]);
  for (r = 0; r < rows; r++) for (i = 2 + (r & 1) * 2; i < w - 2; i += s === 0 ? 4 : 5) {
    var gx = x + i, gy = y + 6 + r * 5, b = Math.floor((gx + r * 7 + seed * 13) / 26), n = hash(gx, gy, 83);
    if (s === 0) tulip(p, gx, gy, TULIP[Math.floor(hash(b, seed, 85) * 6)], g);
    else if (s === 1) { var c = [['#d8402c', '#ff7a4a'], ['#f3c02c', '#fff08a'], ['#e65a9a', '#ffb0d0'], ['#7f5ad0', '#b89af2'], ['#ffffff', '#fff3c0']][Math.floor(hash(b, seed, 87) * 5)]; [[-2, 0, 1], [2, 0, 1], [0, 1, 0], [-1, 1, 1], [1, 1, 0]].forEach(function (q) { p.px(gx + q[0], gy + q[1], g[q[2] + 1]); }); p.px(gx, gy - 1, c[1]); p.px(gx - 1, gy, c[0]); p.px(gx + 1, gy, c[0]); p.px(gx, gy, '#ffe98a'); p.px(gx, gy + 1, c[0]); p.px(gx - 1, gy - 1, c[0]); p.px(gx + 1, gy - 1, c[1]); }
    else if (s === 2) { if (n > 0.9) pumpkin(p, gx, gy + 1); else { var m = [['#8a4a10', '#d98a1e', '#ffd056'], ['#7a1f3a', '#b83a5a', '#ea7a8c'], ['#93340f', '#d8601e', '#ff9d4a']][Math.floor(hash(b, seed, 89) * 3)]; for (var q = -2; q <= 2; q++) for (var z = -2; z <= 1; z++) if (Math.abs(q) + Math.abs(z) < 4) p.px(gx + q, gy + z, m[Math.max(0, Math.min(2, Math.floor(1.6 - q * 0.35 - z * 0.45 + (hash(gx + q, gy + z, 91) - 0.5) * 1.6)))]); } }
    else if (n > 0.45) { p.px(gx, gy, BARK[2]); p.px(gx, gy - 1, BARK[2]); p.px(gx + (n > 0.7 ? 1 : -1), gy - 2, BARK[3]); p.px(gx, gy - 3, SNOW[4]); }
  }
}
function pumpkin(p, x, y) { p.map(['...ss..', '.oohoo.', 'ohhoohd', 'ohooood', '.ooood.'], x - 3, y - 4, { s: '#5c7a2c', h: '#ffb04a', o: '#ee7a1c', d: '#b14e10' }); }

// ── the canal ──
function canal(p, y, s, t, f) {
  var W = S[s].water, i, j, x;
  for (j = 0; y + j < p.h; j++) for (x = 0; x < p.w; x++) {
    var c;
    if (s === 3) { var sc = noise(x / 26, (y + j) / 5, 101), cr = Math.abs(noise(x / 9 + j * 0.1, j / 3.2, 103) - 0.5); c = W[sc > 0.62 ? 3 : sc > 0.36 ? 2 : 1]; if (cr < 0.018) c = W[4]; if (cr > 0.485 && sc < 0.5) c = W[0]; if (j < 3) c = W[0]; }
    else { var w = Math.sin(x * 0.16 + (y + j) * 0.9 + t * 1.3) + Math.sin(x * 0.07 - j * 1.4 - t * 0.9) * 1.2 + (noise(x / 7 + t * 0.6, j / 1.6, 105) - 0.5) * 2.6, k = 1.5 + j * 0.018 + w * 0.36; if (j < 4) k -= 1.1 - j * 0.2; c = W[Math.max(0, Math.min(3, Math.floor(k + (dith(x, y + j) - 0.5) * 0.5)))]; if (w > 2.5 && j > 3) c = W[4]; }
    p.px(x, y + j, c);
  }
  if (s === 2) for (i = 0; i < p.w / 9; i++) leafOn(p, (hash(i, 7, 107) * p.w + t * 3) % p.w, y + 5 + hash(i, 8, 107) * (p.h - y - 7), i);
}
// the stone edge of the canal and the railing on it
function edge(p, y, s) {
  for (var x = 0; x < p.w; x++) { for (var j = 0; j < 11; j++) { var b = Math.floor((x + (j > 5 ? 9 : 0)) / 18), lx = (x + (j > 5 ? 9 : 0)) % 18, k = j < 5 ? 3 : 1.6; k += (hash(b, j > 5 ? 1 : 0, 111) - 0.5) * 0.8 + (hash(x, y + j, 113) - 0.5) * 0.7; if (lx === 0 || j === 5) k = 0.5; if (j === 0) k = 4; if (j === 10) k = 0; p.px(x, y + j, s === 3 && j < 4 ? SNOW[j === 3 ? 1 : 4 - (hash(x, j, 115) > 0.85 ? 1 : 0)] : STONE[Math.max(0, Math.min(4, Math.floor(k)))]); } }
}
function rail(p, y, s) {
  for (var x = 0; x < p.w; x++) { p.px(x, y - 9, s === 3 ? SNOW[4] : IRON[3]); p.px(x, y - 8, IRON[2]); p.px(x, y - 4, IRON[1]); if (x % 4 === 2) { p.px(x, y - 7, IRON[1]); p.px(x, y - 6, IRON[1]); p.px(x, y - 5, IRON[1]); } if (x % 32 < 2) for (var j = 0; j < 11; j++) p.px(x, y - j, x % 32 === 0 ? IRON[3] : IRON[1]); if (x % 32 < 2 && s === 3) p.px(x, y - 11, SNOW[4]); }
}
function lamp(p, x, y, s, on) {
  p.shade(x + 2, y, 5, 2, 0.3); for (var j = 0; j < 30; j++) { p.px(x, y - j, IRON[2]); p.px(x + 1, y - j, IRON[0]); } p.rect(x - 1, y - 3, 4, 3, IRON[1]); p.rect(x - 2, y - 1, 6, 2, IRON[0]); p.rect(x - 1, y - 30, 4, 1, IRON[0]);
  var g = on ? ['#fff8dc', '#ffe7a0', '#ffd070'] : ['#ffffff', '#e8edf2', '#c3ccd6']; for (var a = -4; a <= 4; a++) for (var b = -4; b <= 4; b++) if (a * a + b * b < 19) p.px(x + 0.5 + a, y - 35 + b, g[a + b < -2 ? 0 : a + b < 3 ? 1 : 2]); if (s === 3) { p.rect(x - 2, y - 40, 5, 1, SNOW[4]); p.rect(x - 1, y - 41, 3, 1, SNOW[4]); }
}
// ── everything together. f is the lawn, { x, y, c, r } ──
function paint(w, h, f, s, o) {
  o = o || {}; var p = new Pix(w, h), L = S[s].leaf, R = f.x + f.c * 16, B = f.y + f.r * 16, i, x, list = []; lawn(p, s, f);
  // the lawn sits a step lower than the beds around it
  for (x = f.x - 1; x <= R; x++) { p.px(x, f.y - 1, S[s].grass[0]); p.px(x, B, S[s].grass[0]); } for (i = f.y - 1; i <= B; i++) { p.px(f.x - 1, i, S[s].grass[0]); p.px(R, i, S[s].grass[0]); }
  canal(p, B + 14, s, o.t || 0, f); edge(p, B + 6, s);
  function tr(x, y, z, k) { list.push([y, function () { if (s === 3) bare(p, x, y, z, x); else tree(p, x, y, z, L[k % L.length], x); }]); }
  function fr(x, y, z) { list.push([y, function () { fir(p, x, y, z, S[s].fir, x, s === 3); }]); }
  // behind the lawn
  var step = 58; for (i = -1; i * step < w + step; i++) { x = i * step + Math.floor(hash(i, 1, 121) * 18); if (hash(i, 2, 121) > 0.36) tr(x, f.y - 22 + Math.floor(hash(i, 3, 121) * 6), 17 + Math.floor(hash(i, 4, 121) * 6), i + 9); else fr(x, f.y - 20, 50 + Math.floor(hash(i, 4, 121) * 14)); }
  list.push([f.y - 16, function () { bed(p, f.x + 2, f.y - 16, f.c * 16 - 4, 2, s, 1); }]);
  // both sides, down to the water
  for (i = 0; i < Math.ceil((B - f.y) / 52); i++) { var y = f.y + 34 + i * 54; if (y > B - 2) break; if (f.x > 26) { if (i & 1) fr(Math.floor(f.x * 0.36), y, 54); else tr(Math.floor(f.x * 0.3), y, 18, i + 1); } if (w - R > 26) { if (i & 1) tr(R + Math.floor((w - R) * 0.7), y + 4, 18, i + 2); else fr(R + Math.floor((w - R) * 0.66), y - 6, 56); } }
  if (f.x > 14) list.push([B - 3, function () { hedge(p, f.x - 13, f.y - 8, 11, B - f.y + 10, s); }]);
  if (w - R > 14) list.push([B - 3, function () { hedge(p, R + 2, f.y - 8, 11, B - f.y + 10, s); }]);
  list.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (q) { q[1](); });
  rail(p, B + 10, s);
  (o.lamps || []).forEach(function (l) { lamp(p, l[0], l[1], s, o.night); });
  return p;
}
window.SnakeGarden = { Pix: Pix, paint: paint, canal: canal, lamp: lamp, hash: hash, dith: dith, hx: hx, ramp: ramp, SNOW: SNOW, FALL: FALL };
}());
