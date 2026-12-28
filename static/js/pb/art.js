/* pb/art.js — the textures of N's throne room, drawn pixel by pixel. 32 pixels are one floor tile, the same size
   of pixel as the dragons. Every texture is 128 by 128, repeats without a seam, and becomes one layer of the hall. */
(function (root) {
'use strict';

var N = 128;
var NAMES = ['floor', 'border', 'carpet', 'side', 'wall', 'column', 'ring', 'stone', 'rib', 'pool', 'banner', 'stair', 'rock', 'ceil', 'throne', 'frieze'];

function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function hash(x, y, s) { var n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647 - 58); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function mod(a, n) { return ((a % n) + n) % n; }

function Tex() { this.d = new Uint8Array(N * N * 4); }
Tex.prototype.px = function (x, y, c, a) {
  x = mod(Math.floor(x), N); y = mod(Math.floor(y), N);
  var i = (y * N + x) * 4, d = this.d, p = typeof c === 'string' ? rgb(c) : c;
  if (a == null || a >= 1) { d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; } else for (var k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k] + (p[k] - d[i + k]) * a);
  d[i + 3] = 255;
};
Tex.prototype.cut = function (x, y) { this.d[(mod(y, N) * N + mod(x, N)) * 4 + 3] = 0; };
Tex.prototype.rect = function (x, y, w, h, c, a) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) this.px(x + i, y + j, c, a); };
Tex.prototype.map = function (s, x, y, key) { s.forEach(function (r, j) { for (var i = 0; i < r.length; i++) if (key[r[i]]) this.px(x + i, y + j, key[r[i]]); }, this); };

// smooth noise that repeats every `per` cells over the 128 pixels
function noise(x, y, per, s) {
  var fx = x / N * per, fy = y / N * per, x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  function h(i, j) { return hash(mod(i, per), mod(j, per), s); }
  return (h(x0, y0) * (1 - u) + h(x0 + 1, y0) * u) * (1 - v) + (h(x0, y0 + 1) * (1 - u) + h(x0 + 1, y0 + 1) * u) * v;
}

var DRAW = {
  // cream marble with rosy clouds, thin grey joints and a small diamond where four tiles meet
  floor: function (t) {
    var base = ['#efe4d0', '#f4ebda', '#f8f1e3', '#fbf6ea'], rose = ['#eed6c5', '#f1ddcd', '#f5e6d8'];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var tx = x >> 5, ty = y >> 5, lx = x & 31, ly = y & 31, k = hash(tx, ty, 7);
      var n = noise(x + tx * 37, y + ty * 53, 8, 3) * 0.6 + noise(x + ty * 29, y, 16, 5) * 0.4 + (k - 0.5) * 0.22;
      var c = base[Math.max(0, Math.min(3, Math.floor(n * 4.6 - 0.35)))];
      var r = noise(x - y * 0.5 + tx * 61, y + tx * 17, 8, 11);
      if (r > 0.62 && lx > 2 && ly > 2 && lx < 30 && ly < 30) c = rose[r > 0.76 ? 0 : r > 0.69 ? 1 : 2];
      if (Math.abs(noise(x + ty * 41, y + tx * 23, 8, 19) - 0.5) < 0.012 && k > 0.35) c = '#e2d2bd';     // a thin vein
      t.px(x, y, c);
      if (lx === 1 || ly === 1) t.px(x, y, '#fffbf1');
      if (lx === 31 || ly === 31) t.px(x, y, '#dccfb9');
      if (lx === 0 || ly === 0) t.px(x, y, '#aba58f');
    }
    var d = ['...o...', '..olo..', '.olglo.', 'olgwgso', '.osgso.', '..oso..', '...o...'];
    for (var j = 0; j < 4; j++) for (var i = 0; i < 4; i++) t.map(d, i * 32 - 3, j * 32 - 3, { o: '#8f8a72', l: '#f3ebcf', g: '#d8cba0', w: '#fff8dc', s: '#b9ad84' });
  },

  // the gold band around the floor. Across, from the outer edge to the inner one
  border: function (t) {
    var rows = ['#fff4cf', '#f0e2b4', '#d9ca97', '#b3a26c', '#8d7d4b', '#6f6238', '#a8975f'];
    for (var x = 0; x < N; x++) {
      for (var y = 0; y < 128; y++) {
        var v = y & 31, c;
        if (v < 7) c = rows[v];
        else if (v < 24) c = v === 7 ? '#fbf0c0' : v === 23 ? '#dcc987' : '#f1e2a6';
        else c = ['#a8975f', '#6f6238', '#8d7d4b', '#c3b27a', '#e6d8a8', '#fff6d8', '#e9dcb4', '#b5a77e'][v - 24];
        t.px(x, y, c);
      }
    }
    var ring = ['...ooo...', '..ohhho..', '.oh...so.', 'oh.....so', 'oh..d..so', 'oh.....so', '.oh...so.', '..ossso..', '...ooo...'], dot = ['.o.', 'ogo', '.o.'];
    for (var j = 0; j < 4; j++) for (var i = 0; i < 8; i++) {
      t.map(ring, i * 16 + 1, j * 32 + 11, { o: '#a08c4c', h: '#fff9dd', s: '#cdb871', d: '#b8a15a' });
      t.map(dot, i * 16 + 12, j * 32 + 14, { o: '#b39d5a', g: '#fff3bd' });
    }
  },

  // four tiles across, a blue field between two orange chains
  carpet: function (t) {
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var e = Math.min(x, 127 - x), c;
      if (e < 2) c = '#2a120c'; else if (e < 3) c = '#6b2f17'; else if (e < 5) c = e === 3 ? '#e39a56' : '#c06d33'; else if (e < 6) c = '#5a2612';
      else if (e < 21) c = ((x + y) & 1) ? '#101d3e' : '#0d1836';
      else if (e < 23) c = e === 21 ? '#c06d33' : '#0b1b45';
      else {
        var n = noise(x, y, 16, 41), w = ((x >> 1) + (y >> 1)) & 1;
        c = n > 0.66 ? (w ? '#2c5cb4' : '#2857ab') : n > 0.36 ? (w ? '#2552a4' : '#224c9b') : (w ? '#1f478f' : '#1d4288');
      }
      t.px(x, y, c);
    }
    var ring = ['...ooooo...', '..ohhhhho..', '.oho...oso.', 'oho.....oso', 'oh...h...so', 'oh..hdh..so', 'oh...h...so', 'oho.....oso', '.oho...oso.', '..ossssso..', '...ooooo...'];
    var k = { o: '#8a4420', h: '#f3b06a', s: '#cc7637', d: '#fff0c8' }, dot = ['.o.', 'oho', '.o.'];
    for (var j = 0; j < 8; j++) {
      t.map(ring, 8, j * 16 + 1, k); t.map(ring, 109, j * 16 + 1, k);
      t.map(dot, 12, j * 16 + 13, k); t.map(dot, 113, j * 16 + 13, k);
    }
  },

  // the platform's side, fluted stone that goes green where the water reaches
  side: function (t) {
    var f = ['#0d2226', '#16343a', '#23525a', '#30707a', '#2a626b', '#1f4a52', '#153239', '#0b1c20'];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var c = rgb(f[(x & 15) >> 1]);
      if (y > 60) { var g = Math.min(1, (y - 60) / 40); c = [c[0] * (1 - g) + 12 * g, c[1] * (1 - g * 0.2) + 14 * g, c[2] * (1 - g * 0.45)]; }
      if (y < 12) c = rgb(['#fff4cf', '#d9ca97', '#8d7d4b', '#4d4a34', '#c3b27a', '#8d7d4b', '#1c2a26', '#2a626b', '#3b7f89', '#23525a', '#12292d', '#0b1c20'][y]);
      if (y > 14 && hash(x >> 1, y >> 1, 23) > 0.93) c = [c[0] * 0.8, c[1] * 0.82, c[2] * 0.84];
      t.px(x, y, c);
    }
  },

  // the side walls, four tiles wide, a pilaster and a sunken panel
  wall: function (t) {
    var pil = ['#0c1d28', '#17384a', '#28566d', '#35708a', '#2f6680', '#24506a', '#1a3d52', '#10293a'];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var c;
      if (x < 32) { var q = x & 7; c = pil[q]; if (x < 2 || x > 29) c = x === 0 || x === 31 ? '#091620' : '#3b7793'; }
      else {
        var lx = x - 32, m = Math.min(lx, 95 - lx);
        if (m < 3) c = ['#0a1822', '#1b3f54', '#2c5e78'][m];
        else if (m < 6) c = '#0e2432';
        else { var r = (lx - 6) % 12; c = r < 2 ? '#0c1f2c' : r < 4 ? '#17384c' : r < 9 ? '#1d465d' : '#143245'; }
      }
      if (hash(x >> 1, y >> 1, 31) > 0.95) c = '#0f2a3a';
      t.px(x, y, c);
      if (y === 127 || y === 63) t.px(x, y, '#0a1822', 0.7);
      if (y === 0 || y === 64) t.px(x, y, '#3d7c98', 0.45);
    }
  },

  // sixteen flutes around a pale column
  column: function (t) {
    var f = ['#8ea486', '#b9c8a8', '#dfe5c6', '#f6f6df', '#fdfbe8', '#eef0d4', '#cfd9b8', '#a3b796'];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var c = f[x & 7];
      if (hash(x >> 1, y >> 2, 37) > 0.955) c = f[Math.max(0, (x & 7) - 2)];
      if (y === 96) c = '#7d9179'; if (y === 97) c = '#fdfbe8';
      t.px(x, y, c);
    }
  },

  // mouldings for the foot and head of a column, eight pixels to a ring
  ring: function (t) {
    var p = ['#fff8d8', '#efe3b0', '#d3c388', '#a8965a', '#7b6c3c', '#c9b97d', '#f6ebbd', '#8d7d4b', '#fdfae6', '#eceacb', '#d2d6b4', '#a7b594', '#7f947b', '#c4cfad', '#eef0d6', '#8ea486'];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) t.px(x, y, p[(y >> 1) & 15]);
  },

  // the far wall, big pale blocks
  stone: function (t) {
    var b = ['#e9dfca', '#f0e7d4', '#f5eddc', '#f9f3e5'];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var row = y >> 4, off = (row & 1) * 16, bx = mod(x - off, N) >> 5, lx = mod(x - off, 32), ly = y & 15;
      var n = noise(x, y, 16, 51) * 0.7 + hash(bx, row, 53) * 0.45;
      var c = b[Math.max(0, Math.min(3, Math.floor(n * 4)))];
      if (ly === 15 || lx === 31) c = '#c9bda3'; else if (ly === 0 || lx === 0) c = '#fffaf0'; else if (ly === 14 || lx === 30) c = '#ddd1ba';
      if (hash(x, y, 57) > 0.992) c = '#d3c6ac';
      t.px(x, y, c);
    }
  },

  // the ribs of the pointed arches, lines along the length
  rib: function (t) {
    var p = ['#fffbf0', '#f7efdd', '#e9dfc8', '#c9bd9c', '#8f8769', '#b7ad8c', '#f3ead4', '#fffbf0', '#efe6d0', '#d5caac', '#a1987a', '#6f694f', '#bdb393', '#f0e7d0', '#fdf7e8', '#d9ceb2'];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) { t.px(x, y, p[(y >> 1) & 15]); if ((x & 31) === 0) t.px(x, y, '#a1987a', 0.55); if ((x & 31) === 1) t.px(x, y, '#fffbf0', 0.6); }
  },

  // cobbles under the water, with a few bright specks
  pool: function (t) {
    var c = ['#0f3a37', '#154740', '#1b4e3d', '#24604e', '#2d735c', '#1a5a4c'], pts = [], G = 8, S = N / G;
    for (var j = 0; j < G; j++) for (var i = 0; i < G; i++) pts.push([(i + 0.18 + hash(i, j, 61) * 0.64) * S, (j + 0.18 + hash(i, j, 67) * 0.64) * S, i, j]);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var a = 1e9, b = 1e9, who = null;
      pts.forEach(function (p) {
        var dx = Math.abs(x - p[0]), dy = Math.abs(y - p[1]); if (dx > 64) dx = N - dx; if (dy > 64) dy = N - dy;
        var d = Math.sqrt(dx * dx + dy * dy * 1.25); if (d < a) { b = a; a = d; who = p; } else if (d < b) b = d;
      });
      var e = b - a, k = Math.floor(hash(who[2], who[3], 71) * 6), col = c[k];
      if (e < 1.6) col = '#061d1e'; else if (e < 3) col = '#0a2b2a';
      else if (e < 4.6) col = mod(y - who[1] + 64, N) < 64 ? c[Math.min(5, k + 1)] : '#0e3532';
      else if (hash(x >> 1, y >> 1, 73) > 0.9) col = c[Math.max(0, k - 1)];
      t.px(x, y, col);
    }
  },

  // navy cloth with a gold hem and Team Plasma's shield, and a swallowtail at the bottom
  banner: function (t) {
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var u = x & 63, f = Math.sin(u * 0.33) * 0.5 + 0.5, c = f > 0.72 ? '#17549a' : f > 0.38 ? '#114583' : '#0c386e';
      var m = Math.min(u, 63 - u), low = 127 - Math.abs(u - 31.5) * 0.62;
      if (y < 5) c = ['#fff0b8', '#d9c27a', '#a88e48', '#6d5a28', '#03162c'][y];
      if (m === 2 || m === 3) c = m === 2 ? '#c9ad62' : '#8f7636';
      t.px(x, y, c);
      if (y > low - 4 && y <= low) t.px(x, y, y > low - 2 ? '#8f7636' : '#d9c27a');
      if (y > low) t.cut(x, y);
    }
    var s = [
      '..wwwwwwwwwwwwwbbbbbbbbbbbbb..', '.wwwwwwwwwwwwwwbbbbbbbbbbbbbb.', 'wwwwwttttttttttttttttbbbbbbbbb', 'wwwwwwtttttttttttttttttbbbbbbb', 'wwwwwwwwwwttttbbbbbbtttttbbbbb',
      'wwwwwwwwwwttttbbbbbbbbttttbbbb', 'wwwwwwwwwtttttbbbbbbbbttttbbbb', 'wwwwwwwwwttttbbbbbbbbbttttbbbb', 'wtttttttttttttttttttttttttttbb', '.wttttttttttttttttttttttbbbbb.',
      '.wwwwwwwwtttwtttttttttbbbbbbb.', '.wwwwwwwttttwwbbbbbbbbbbbbbbb.', '..wwwwwwtttwwwbbbbbbbbbbbbbb..', '..wwwwwttttwwwbbttbbbbbbbbbb..', '...wwwwtttwwwwbbtttbbbbbbbb...', '...wwwttttwwwwbbbtttbbbbbbb...',
      '....wwtttwwwwwbbbbtttbbbbb....', '.....ttttwwwwwbbbbbttbbbb.....', '......ttwwwwwwbbbbbbbbbb......', '.......wwwwwwwbbbbbbbbb.......', '........wwwwwwbbbbbbbb........', '..........wwwwbbbbbb..........', '............wwbbbb............', '..............bb..............'];
    [17, 81].forEach(function (x) { t.map(s, x, 46, { w: '#c9ccd2', b: '#02060e', t: '#1fa3c8' }); });
  },

  stair: function (t) {
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var v = y & 15, n = noise(x, y, 16, 81), c = n > 0.6 ? '#f3ead6' : n > 0.35 ? '#ebe1cb' : '#e2d6bd';
      if (v === 0) c = '#fffaf0'; if (v === 1) c = '#f8f1e0'; if (v === 14) c = '#cbbf9f'; if (v === 15) c = '#8f8769';
      t.px(x, y, c);
    }
  },

  rock: function (t) {
    var b = ['#6f6a58', '#8f8871', '#b1a88d', '#cfc5a8', '#e6dcc2'];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var n = noise(x, y, 8, 91) * 0.55 + noise(x, y, 32, 93) * 0.45, c = b[Math.max(0, Math.min(4, Math.floor(n * 6 - 0.6)))];
      if (Math.abs(noise(x, y, 8, 97) - 0.5) < 0.02) c = '#565242';
      t.px(x, y, c);
    }
  },

  ceil: function (t) {
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var m = Math.min(x & 63, 63 - (x & 63), y & 63, 63 - (y & 63));
      t.px(x, y, m < 2 ? '#07131b' : m < 5 ? '#1d4256' : m < 7 ? '#0c1f2c' : m < 9 ? '#27546c' : ((x ^ y) & 15) ? '#102a3a' : '#183a4d');
    }
  },

  // gold fan of the throne's back
  throne: function (t) {
    var f = ['#8a6a24', '#c49a3c', '#e8c566', '#fbe69a', '#fff6c8', '#f3d878', '#d1a848', '#a07c2e'];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) { var c = f[(x >> 1) & 7]; if ((y & 31) < 3) c = ['#fff6c8', '#d1a848', '#7a5c1e'][y & 31]; t.px(x, y, c); }
  },

  // the carved band that runs along the walls
  frieze: function (t) {
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var v = y & 31, u = x & 31, c;
      if (v < 5) c = ['#c9c39c', '#8f8b67', '#55573f', '#1c2d33', '#3d7c98'][v];
      else if (v > 26) c = ['#0c1f2c', '#3d7c98', '#6d6d50', '#b3ae86', '#5b5c42'][v - 27];
      else {
        var a = Math.abs(u - 15.5), b = Math.abs(v - 15.5), r = Math.max(a * 0.8, b);
        c = r < 2.5 ? '#7fa7a6' : r < 4.5 ? '#12303e' : r < 6.5 ? '#4f8596' : r < 8 ? '#12303e' : (u + v) % 8 < 2 ? '#1a4256' : '#153648';
      }
      t.px(x, y, c);
    }
  },
};

root.PB = root.PB || {};
root.PB.art = {
  size: N, names: NAMES,
  layer: function (n) { return NAMES.indexOf(n); },
  // all layers under each other, ready for a texture array
  make: function () {
    var out = new Uint8Array(N * N * 4 * NAMES.length);
    NAMES.forEach(function (n, i) { var t = new Tex(); DRAW[n](t); out.set(t.d, i * N * N * 4); });
    return out;
  },
};
})(typeof window !== 'undefined' ? window : globalThis);
