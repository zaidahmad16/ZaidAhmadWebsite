/* animals.js — the python, the mice it hunts, and what else moves in the garden. Drawn into the same pixels as the
   garden, so a snake on its way round a corner is still made of whole pixels. */
(function () {
'use strict';

var G = window.SnakeGarden, ramp = G.ramp;
var BLUE = ramp(['#142c4a', '#24527d', '#3776ab', '#5c9bd1', '#9accf0']), GOLD = ramp(['#8a5c0c', '#cf961a', '#ffd43b', '#ffe873', '#fff7c4']), DARK = [15, 27, 48];

// ── the way it lies. cells[0] is where the head is going, f how far along it is, 0 to 1 ──
// Every square is crossed from the middle of one side to the middle of another, straight or in a quarter circle.
function spine(cells, f, grow) {
  var out = [], s = 0, n = cells.length;
  for (var k = 1; k < n; k++) {
    var a = cells[k - 1], c = cells[k], b = cells[Math.min(n - 1, k + 1)], ex = a[0] - c[0], ey = a[1] - c[1], ix = c[0] - b[0], iy = c[1] - b[1]; if (k === n - 1) { ix = ex; iy = ey; }
    var cx = c[0] * 16 + 8, cy = c[1] * 16 + 8, straight = ix === ex && iy === ey, len = straight ? 16 : 12.566, from = k === 1 ? f : 1, to = k === n - 1 && !grow ? f : 0;
    for (var q = from * len; q >= to * len - 1e-6; q -= 0.5) {
      var u = q / len, x, y, tx, ty;
      if (straight) { x = cx + ex * (u - 0.5) * 16; y = cy + ey * (u - 0.5) * 16; tx = ex; ty = ey; }
      else { var ox = cx + (ex - ix) * 8, oy = cy + (ey - iy) * 8, t = u * Math.PI / 2; x = ox - ex * 8 * Math.cos(t) + ix * 8 * Math.sin(t); y = oy - ey * 8 * Math.cos(t) + iy * 8 * Math.sin(t); tx = ix * Math.cos(t) + ex * Math.sin(t); ty = iy * Math.cos(t) + ey * Math.sin(t); }
      out.push([x, y, tx, ty, s]); s += 0.5;
    }
  }
  return out;
}
function wide(s, L, lumps) { var w = 5.4; if (s < 12) w = 4.7 + s * 0.06; var tail = L - s; if (tail < 34) w = Math.min(w, 0.7 + Math.pow(Math.max(0, tail) / 34, 0.72) * 4.7); if (lumps) lumps.forEach(function (l) { var d = (s - l) / 7; w += 2.4 * Math.exp(-d * d); }); return w; }
// scales. Gold saddles down the back, small gold marks low on the sides
function skin(s, d, r) {
  var m = ((s % 21) + 21) % 21 - 10.5, e = Math.abs(d) / r, g = Math.abs(m) / 6.8, sad = g * g + (e / 0.66) * (e / 0.66);
  if (sad < 0.62) return GOLD; if (sad < 1.05) return null;                    // null is the dark rim around a saddle
  var m2 = ((s + 10.5) % 21 + 21) % 21 - 10.5; if (e > 0.52 && Math.abs(m2) < 2.1) return GOLD; return BLUE;
}
function snake(p, f0, cells, f, o) {
  o = o || {}; var P = spine(cells, f, o.grow), L = P[P.length - 1][4], i, q, d; if (!P.length) return null;
  function at(k) { return [f0.x + P[k][0], f0.y + P[k][1]]; }
  for (i = P.length - 1; i >= 0; i -= 1) { q = at(i); var w0 = wide(P[i][4], L, o.lumps); for (var a = -w0; a <= w0; a += 0.5) p.dim(q[0] + P[i][3] * -a + 2, q[1] + P[i][2] * a + 4, 0.74); }
  for (i = P.length - 1; i >= 0; i -= 1) { q = at(i); var w1 = wide(P[i][4], L, o.lumps) + 1; for (d = -w1; d <= w1; d += 0.5) p.lit(q[0] - P[i][3] * d, q[1] + P[i][2] * d, DARK); }
  for (i = P.length - 1; i >= 0; i--) {
    q = at(i); var s = P[i][4], r = wide(s, L, o.lumps); if (s < 3) continue;
    for (d = -r; d <= r; d += 0.5) { var nx = -P[i][3] * d / r, ny = P[i][2] * d / r, nz = Math.sqrt(Math.max(0, 1 - (d / r) * (d / r))), l = nx * -0.46 + ny * -0.62 + nz * 0.62, R = skin(s, d, r), k = Math.max(0, Math.min(4, Math.floor(l * 3.5 + 1.15 + (((Math.floor(s / 2) + Math.floor(d / 2)) & 1) ? 0.16 : -0.16)))); p.lit(q[0] + nx * r, q[1] + ny * r, R ? R[k] : BLUE[Math.max(0, k - 2)]); }
  }
  return head(p, f0, P, o);
}
function head(p, f0, P, o) {
  var h = P[0], x = f0.x + h[0], y = f0.y + h[1], tx = h[2], ty = h[3], nx = -ty, ny = tx, u, d, tone;
  if (o.tongue) { var tl = 5 + o.tongue * 4; for (u = 9; u < 9 + tl; u += 0.5) p.lit(x + tx * u, y + ty * u, '#e2325c'); for (u = 0; u < 3; u += 0.5) { p.lit(x + tx * (9 + tl + u) + nx * u * 0.8, y + ty * (9 + tl + u) + ny * u * 0.8, '#e2325c'); p.lit(x + tx * (9 + tl + u) - nx * u * 0.8, y + ty * (9 + tl + u) - ny * u * 0.8, '#e2325c'); } }
  function prof(u) { return u > 10.6 ? -1 : u > 7 ? 5.9 - (u - 7) * (u - 7) * 0.22 : u > -1 ? 7.2 - Math.pow((u - 1) / 8, 2) * 1.6 : 7.1 - (-1 - u) * 0.34; }
  for (var pass = 0; pass < 2; pass++) for (u = -7; u <= 11.5; u += 0.5) { var w = prof(Math.min(u, 10.5)) + (pass ? 0 : 1); if (pass && u > 10.5) continue; for (d = -w; d <= w; d += 0.5) {
    var px = x + tx * u + nx * d, py = y + ty * u + ny * d; if (!pass) { p.lit(px, py, DARK); continue; }
    var a = d / w, b = Math.max(0, u - 3) / 9, l = (nx * a + tx * b) * -0.46 + (ny * a + ty * b) * -0.62 + Math.sqrt(Math.max(0, 1 - a * a - b * b * 0.8)) * 0.62; tone = Math.max(0, Math.min(4, Math.floor(l * 3.5 + 1.25)));
    var mark = Math.abs(d) < 2.1 + (u < 2 ? (2 - u) * 0.34 : 0) - (u > 5 ? (u - 5) * 0.5 : 0), rim = !mark && Math.abs(d) < 3.3 + (u < 2 ? (2 - u) * 0.34 : 0) - (u > 5 ? (u - 5) * 0.5 : 0); p.lit(px, py, mark ? GOLD[tone] : rim ? BLUE[Math.max(0, tone - 1)] : BLUE[tone]); } }
  [-1, 1].forEach(function (k) { p.lit(x + tx * 9.4 + nx * k * 1.8, y + ty * 9.4 + ny * k * 1.8, DARK); });
  var gx = tx, gy = ty; if (o.look) { var ax = o.look[0] - x, ay = o.look[1] - y, al = Math.hypot(ax, ay) || 1; gx = ax / al * 0.75 + tx * 0.45; gy = ay / al * 0.75 + ty * 0.45; }
  [-1, 1].forEach(function (k) { eye(x + tx * 2.6 + nx * k * 4.7, y + ty * 2.6 + ny * k * 4.7 - 1); });
  function eye(ex, ey) {
    ex = Math.round(ex); ey = Math.round(ey); var i, j, r; for (j = -3; j <= 3; j++) for (i = -3; i <= 3; i++) { r = i * i + j * j; if (r < 13) p.lit(ex + i, ey + j, DARK); }
    if (o.blink) { for (j = -2; j <= 2; j++) for (i = -2; i <= 2; i++) if (i * i + j * j < 7) p.lit(ex + i, ey + j, j === 0 ? DARK : BLUE[j < 0 ? 3 : 2]); return; }
    for (j = -2; j <= 2; j++) for (i = -2; i <= 2; i++) if (i * i + j * j < 7) p.lit(ex + i, ey + j, j === 2 || i === 2 ? '#cfd9e6' : '#ffffff', true);
    if (o.dead) { [[-1, -1], [0, 0], [1, 1], [1, -1], [-1, 1]].forEach(function (z) { p.lit(ex + z[0], ey + z[1], DARK, true); }); return; }
    var lx = Math.max(-1, Math.min(1, Math.round(gx * 1.3))), ly = Math.max(-1, Math.min(1, Math.round(gy * 1.3))); for (j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) if (Math.abs(i) + Math.abs(j) < 2 || (i > -1 && j > -1)) p.lit(ex + lx + i, ey + ly + j, '#0d1424', true); p.lit(ex + lx - 1, ey + ly - 1, '#ffffff', true);
  }
  if (o.hat != null) hat(p, Math.round(x - tx * 6.5), Math.round(y - ty * (ty < 0 ? 8 : 6) - (ty > 0.5 ? 1 : 2)), o.hat);
  return { x: x, y: y, tx: tx, ty: ty };
}
var HAT = [
  { rows: ['.....ppp.....', '....pPPPp....', '....pPPPp....', '.pppqPPPqppp.', 'pPPPpqPqpPPPp', 'pPPPPyyyPPPPp', '.pPPqyoyqPPp.', '..ppqyyyqpp..', '..pPPqpqPPp..', '.pPPPp.pPPPp.', '.pPPp...pPPp.', '..pp.....pp..'], key: { p: '#d4608f', q: '#ee9cbb', P: '#ffd3e2', y: '#ffd83a', o: '#e08a12' }, dy: -6 },
  { rows: ['......hhhhh......', '.....hssssmh.....', '....hssssssmh....', '....rrrrrrrrr....', '....RRRRRRRRR....', '..hhssssssssmmo..', 'hhssssssssssssmmo', 'ohsssssssssssmmoo', '..ooommmmmmmooo..', '.....ooooooo.....'], key: { h: '#fff0b8', s: '#f0d080', m: '#cfa552', o: '#8d672c', r: '#e2382f', R: '#a81f22' }, dy: -7 },
  { rows: ['......r......', '.....rRr.....', '..r..rRr..r..', '..rr.rRr.rr..', 'r.rRrrRrrRr.r', 'rrrRRrRrRRrrr', '.rRRRRRRRRRr.', '..rrRRRRRrr..', '.rRRRrRrRRRr.', '.rrrr.R.rrrr.', '......R......', '......d......'], key: { r: '#c5271a', R: '#ff6a35', d: '#8a3a12' }, dy: -7 },
  { rows: ['.....www.....', '....wwwwg....', '....wwwgg....', '....rRrrd....', '...rRRrrrd...', '..rRRrrrrrd..', '..wwwwwwwgg..', '..wwwwwwwgg..', '.rRRrrrrrrdd.', '.RrRrRrrdrdd.', '.RrRrRrrdrdd.', '.rdrdrdrdddd.'], key: { w: '#ffffff', g: '#bccbe0', r: '#d92f2e', R: '#ff7a6c', d: '#8f181f' }, dy: -9 },
];
function hat(p, x, y, s) { var h = HAT[s], w = h.rows[0].length; for (var j = -1; j <= h.rows.length; j++) for (var i = -1; i <= w; i++) { var c = h.rows[j] && h.rows[j][i]; if (c && c !== '.') continue; var near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (q) { var z = h.rows[j + q[1]] && h.rows[j + q[1]][i + q[0]]; return z && z !== '.'; }); if (near) p.lit(x - (w >> 1) + i, y + h.dy + j, DARK); } h.rows.forEach(function (r, j) { for (var i = 0; i < r.length; i++) if (h.key[r[i]]) p.lit(x - (w >> 1) + i, y + h.dy + j, h.key[r[i]]); }); }

// ── what it hunts, a computer mouse with a letter on its back ──
var FONT = { Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'], A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'], D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'], H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'] };
var MOUSE = ['...ooooooo...', '.oohwwdwwmoo.', '.ohwwbbbwwmo.', 'ohwwwbBbwwwmo', 'ohwwwbBbwwwmo', 'ohwwwbbbwwwmo', 'odddddddddddo', 'ohwwwwwwwwwmo', 'ohwwwwwwwwwmo', 'ohwwwwwwwwwmo', 'ohwwwwwwwwwmo', 'ohwwwwwwwwwmo', 'ohwwwwwwwwwmo', 'ohwwwwwwwwmmo', 'ommwwwwwwwmmo', '.ommwwwwmmmo.', '..oommmmmoo..', '....ooooo....'];
function mouse(p, x, y, ch, t, night) {
  if (night) for (var gy = -15; gy <= 15; gy++) for (var gx = -18; gx <= 18; gx++) { var gd = Math.sqrt(gx * gx / 324 + gy * gy / 225); if (gd < 1) p.glow(x + gx, y + gy + 3, [255, 26, 34], Math.floor(Math.pow(1 - gd, 1.25) * 6 + G.dith(x + gx, y + gy) * 0.9) / 6 * 0.95); }
  var b = Math.round(Math.sin(t * 3) * 1), i, j, X = x - 6, Y = y - 10 - b; for (j = -2; j <= 2; j++) for (i = -7; i <= 7; i++) if (i * i / 49 + j * j / 5 < 1) p.dim(x + i + 1, y + 8 + j, 0.68);
  for (i = 0; i < 15; i++) { var cx = X + 6 + Math.sin(i * 0.52 + t * 4.5) * (0.6 + i * 0.17), cy = Y - i * 0.62; p.lit(cx, cy, DARK); p.lit(cx + 1, cy, DARK); if (i > 1) p.lit(cx, cy - 1, '#5b6674'); }
  p.lit(X + 6 + Math.sin(7.8 + t * 4.5) * 3.1, Y - 10, '#aab4c0', true);
  MOUSE.forEach(function (r, j) { for (var i = 0; i < r.length; i++) { var c = { o: DARK, h: '#ffffff', w: '#e9edf1', m: '#b3bcc7', d: '#8e98a5', b: '#24527d', B: '#6db3ea' }[r[i]]; if (c) p.lit(X + i, Y + j, c, r[i] === 'B'); } });
  if (ch) FONT[ch].forEach(function (r, j) { for (var i = 0; i < 5; i++) if (r[i] === '#') p.lit(X + 4 + i, Y + 8 + j, '#12233d'); });
}

// ── the others ──
function duck(p, x, y, t, flip, small) { var r = small ? ['.yy...', '.yyo..', 'yyyy..', '.yyyyy', '..yyy.'] : ['..gg.....', '.gGgg....', 'oogkg....', '..www..b.', '..cbbbbbb', '..cbBBbb.', '...bbbb..'], k = small ? { y: '#ffe27a', o: '#ef8a2a' } : { g: '#1e6b4a', G: '#39a06e', k: '#0d1220', o: '#f0a52a', w: '#f2f4f6', c: '#8a5534', b: '#8d857c', B: '#b9b0a4' }, w = r[0].length, by = Math.round(Math.sin(t * 2 + x) * 0.6); r.forEach(function (q, j) { for (var i = 0; i < w; i++) { var c = k[q[flip ? w - 1 - i : i]]; if (c) p.lit(x + i, y + j + by, c); } }); for (var i = 0; i < w + 4; i++) if ((i + Math.floor(t * 5)) % 3) p.lit(x + (flip ? -i + w : i), y + r.length + by, '#cfeaf0'); }
function canoe(p, x, y, t) { var d = Math.sin(t * 2.4) > 0; p.map2(['............ss..................', '...........shhs.................', '............hh..................', '...........bbbb.................', '..........bBbbbb................', '..........bbbbbb................', 'r.........bbbbbb..............rr', 'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrR', '.RrrrrrrrrrrrrrrrrrrrrrrrrrrrrR.', '..RRrrrrrrrrrrrrrrrrrrrrrrrrRR..', '....RRRRRRRRRRRRRRRRRRRRRRRR....'], x, y, { s: '#e8c06a', h: '#d9a27c', b: '#2d6fb0', B: '#5d9fdb', r: '#d8322c', R: '#8f1a1c' }); for (var i = 0; i < 9; i++) p.lit(x + 17 + (d ? i * 0.5 : -i * 0.2), y + 2 + i, '#b98a52'); for (i = 0; i < 38; i++) if ((i + Math.floor(t * 4)) % 5 > 1) p.lit(x - 3 + i, y + 11, '#cfeaf0'); }
function skater(p, x, y, t, c, flip) { var st = Math.sin(t * 3.2 + x) > 0, rows = ['...tt...', '..tttt..', '..whhw..', '...hh...', '..cccc..', '.cccccc.', 'c.cccc.c', '..cccc..', '..kkkk..', st ? '..kk.kk.' : '..kkkk..', st ? '.kk...kk' : '...kk...', st ? '.i.....i' : '...iii..'], k = { t: c[1], w: '#ffffff', h: '#e0ac86', c: c[0], k: '#26324a', i: '#5b6674' }; for (var i = -4; i < 5; i++) p.dim(x + 4 + i, y + 12, 0.82); rows.forEach(function (q, j) { for (var i = 0; i < 8; i++) { var z = k[q[flip ? 7 - i : i]]; if (z) p.lit(x + i, y + j, z); } }); }
function butterfly(p, x, y, t, c) { var o = Math.abs(Math.sin(t * 11)) > 0.4; [[-1, 0], [-2, -1], [1, 0], [2, -1], [-1, -1], [1, -1]].forEach(function (q) { if (!o && Math.abs(q[0]) > 1) return; p.lit(x + q[0], y + q[1], Math.abs(q[0]) > 1 ? c[1] : c[0]); }); p.lit(x, y, '#26180f'); p.lit(x, y - 1, '#26180f'); }

window.SnakeAnimals = { spine: spine, snake: snake, mouse: mouse, duck: duck, canoe: canoe, skater: skater, butterfly: butterfly };
}());
