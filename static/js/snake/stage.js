/* stage.js — puts the garden, the light and everything that moves into one picture. */
(function () {
'use strict';

var G = window.SnakeGarden, A = window.SnakeAnimals, Pix = G.Pix, hash = G.hash;

// pixels that know the light where they land. `self` marks something that shines by itself
Pix.prototype.lit = function (x, y, c, self) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; if (typeof c === 'string') c = G.hx(c); var i = y * this.w + x, L = this.light, d = this.d, k = i * 4; if (L && !self) { var u = this.up || 0, v = 1 - u; d[k] = c[0] * (L[i * 3] * v + 0.93 * u); d[k + 1] = c[1] * (L[i * 3 + 1] * v + 0.90 * u); d[k + 2] = c[2] * (L[i * 3 + 2] * v + 1.0 * u); } else { d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; } d[k + 3] = 255; };
Pix.prototype.dim = function (x, y, a) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; var k = (y * this.w + x) * 4, d = this.d, m = this.mask; if (m) { if (m[k >> 2] === this.stamp) return; m[k >> 2] = this.stamp; } d[k] *= a; d[k + 1] *= a; d[k + 2] *= a * 0.5 + 0.5 * Math.min(1, a + 0.12); };
Pix.prototype.map2 = function (rows, x, y, key) { for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) { var c = key[rows[j][i]]; if (c) this.lit(x + i, y + j, c); } };
Pix.prototype.glow = function (x, y, c, a) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; var k = (y * this.w + x) * 4, d = this.d; d[k] += c[0] * a; d[k + 1] += c[1] * a; d[k + 2] += c[2] * a; };

// moonlight everywhere, warm pools under the lamps, in steps like the rest
function nightLight(w, h, s, lamps) {
  var L = new Float32Array(w * h * 3), b = s === 3 ? [0.29, 0.38, 0.62] : [0.27, 0.36, 0.62];
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var v = 0; lamps.forEach(function (l) { var dx = (x - l[0]) / 88, dy = (y - l[1] - 4) / 62, d = Math.sqrt(dx * dx + dy * dy); v = Math.max(v, 1 - d); }); v = Math.max(0, Math.min(1, v)); v = Math.floor(v * v * (3 - 2 * v) * 6 + G.dith(x, y)) / 6; var i = (y * w + x) * 3; L[i] = b[0] + v * 0.80; L[i + 1] = b[1] + v * 0.52; L[i + 2] = b[2] + v * 0.06; }
  return L;
}
function back(w, h, f, s, night, o) { var p = G.paint(w, h, f, s, Object.assign({ night: night }, o)), L = night ? nightLight(w, h, s, o.lamps || []) : null; if (L) { for (var i = 0; i < w * h; i++) { p.d[i * 4] *= L[i * 3]; p.d[i * 4 + 1] *= L[i * 3 + 1]; p.d[i * 4 + 2] *= L[i * 3 + 2]; } p.light = L; (o.lamps || []).forEach(function (l) { p.light = null; G.lamp(p, l[0], l[1], s, true); p.light = L; for (var a = -13; a <= 13; a++) for (var b = -13; b <= 13; b++) { var d = Math.sqrt(a * a + b * b); if (d < 13 && d > 4) p.glow(l[0] + a, l[1] - 35 + b, [255, 200, 110], Math.floor((1 - d / 13) * 4 + G.dith(a + 40, b + 40) * 0.8) / 4 * 0.42); } }); } return p; }
function water(p, f, s, t) { var y0 = f.y + f.r * 16 + 17, w = p.w, h = p.h; if (h <= y0) return; var q = strip && strip.w === w && strip.h === h ? strip : (strip = new Pix(w, h)), L = p.light; G.canal(q, y0 - 3, s, t, f); for (var i = y0 * w; i < w * h; i++) { var k = i * 4; if (L) { p.d[k] = q.d[k] * L[i * 3]; p.d[k + 1] = q.d[k + 1] * L[i * 3 + 1]; p.d[k + 2] = q.d[k + 2] * L[i * 3 + 2]; } else { p.d[k] = q.d[k]; p.d[k + 1] = q.d[k + 1]; p.d[k + 2] = q.d[k + 2]; } } }
var strip = null;
function alive(p, f, s, night, t, calm) {
  var w = p.w, h = p.h, B = f.y + f.r * 16, i, x, y, cy = B + 24; p.stamp = (p.stamp || 0) + 1;
  if (h - B > 30) { if (s === 3) { [[0.22, ['#c8342c', '#ffffff'], 1], [0.27, ['#2d6fb0', '#e8b13a'], 1], [0.66, ['#2f8a5a', '#d8322c'], -1]].forEach(function (q, k) { x = ((q[0] * w + q[2] * t * 11) % (w + 30) + w + 30) % (w + 30) - 15; A.skater(p, Math.floor(x), cy - 6 + k * 5, t, q[1], q[2] < 0); }); } else { x = (w * 0.3 + t * 5) % (w + 40) - 20; A.duck(p, Math.floor(x), cy + 1, t, true); for (i = 0; i < 3; i++) A.duck(p, Math.floor(x - 9 - i * 8), cy + 4 + (i & 1), t + i, true, true); if (s === 1) A.canoe(p, Math.floor(w * 0.68 - (t * 7) % (w * 0.9)), cy - 4, t); } }
  if (night && s === 1) for (i = 0; i < 26; i++) { var on = Math.sin(t * 1.6 + i * 2.4); if (on < 0.1) continue; x = hash(i, 1, 131) * w + Math.sin(t * 0.5 + i) * 9; y = 20 + hash(i, 2, 131) * (B - 20) + Math.cos(t * 0.4 + i * 1.7) * 7; p.lit(x, y, '#f4ff9a', true); for (var a = -4; a <= 4; a++) for (var b = -4; b <= 4; b++) { var d = Math.sqrt(a * a + b * b); if (d > 0.5 && d < 4.4) p.glow(x + a, y + b, [190, 230, 70], (1 - d / 4.4) * 0.34 * on); } }
  if (!night && s < 2) [[0.2, 0.3, ['#ffffff', '#ffe27a']], [0.62, 0.55, ['#ff9a3c', '#26180f']], [0.8, 0.2, ['#8ec5ff', '#3776ab']]].forEach(function (q, k) { A.butterfly(p, q[0] * w + Math.sin(t * 0.7 + k) * 26, q[1] * h + Math.cos(t * 1.1 + k * 2) * 15, t + k, q[2]); });
  if (calm) return;
  // what comes down from above
  var n = [34, 0, 40, 150][s]; for (i = 0; i < n; i++) { var sp = s === 3 ? 12 + hash(i, 3, 137) * 16 : 9 + hash(i, 3, 137) * 9; x = (hash(i, 1, 137) * (w + 40) + t * (s === 3 ? -5 : 7) + Math.sin(t * 1.3 + i) * 7 + (w + 40) * 9) % (w + 40) - 20; y = (hash(i, 2, 137) * h + t * sp) % h; if (s === 3) { p.lit(x, y, '#ffffff'); if (i % 4 === 0) { p.lit(x + 1, y, '#ffffff'); p.lit(x, y + 1, '#ffffff'); p.lit(x + 1, y + 1, '#dce8f5'); } } else if (s === 0) { p.lit(x, y, '#ffd9e6'); if (Math.sin(t * 5 + i) > 0) p.lit(x + 1, y, '#f3a6c3'); } else { var c = G.FALL[i & 3], fl = Math.sin(t * 4 + i) > 0; p.lit(x, y, c[1]); p.lit(x + (fl ? 1 : 0), y + (fl ? 0 : 1), c[0]); p.lit(x - (fl ? 1 : 0), y - (fl ? 0 : 1), c[1]); p.lit(x, y + 1, c[0]); } }
}

window.SnakeStage = { back: back, alive: alive, water: water };
}());
