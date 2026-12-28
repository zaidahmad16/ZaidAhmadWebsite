/* pb/mesh.js — the shape of N's throne room. One unit is one floor tile. x goes right, y up, and the throne is at
   negative z. The dragon has already come through the wall, so the light falls in where the throne stood.
   Every surface is cut into small squares, because the light on it is stored per corner, in
   static/images/pb/light.png. Change something here and scripts/hall-light.cjs has to work the light out again. */
(function (root) {
'use strict';
var A = root.PB.art;
var WATER = -1.5, BED = -2.9, TOP = 14, DAIS = 1.76, FAR = -14.5, HOLE = { x: -0.2, y: 4.7, z: FAR };

function hash(a, b, s) { var n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(s | 0, 1440662683); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function mix(a, b, t) { return a.map(function (v, i) { return v + (b[i] - v) * t; }); }

// how far the hole reaches at this angle, ragged all the way round
function holeR(t) { return 3.05 + 0.42 * Math.sin(3 * t + 0.8) + 0.3 * Math.sin(5 * t + 2.1) + 0.2 * Math.sin(11 * t); }
function inHole(x, y, grow) { var dx = x - HOLE.x, dy = (y - HOLE.y) / 1.12; return Math.hypot(dx, dy) < holeR(Math.atan2(dy, dx)) + (grow || 0) || (y < HOLE.y - 1.5 && Math.abs(dx) < 2.1 + (grow || 0)); }

function build() {
  var pos = [], nor = [], uv = [], lay = [], idx = [], occ = [];

  // four corners a b c d in a circle, seen from the front in the order that makes the normal point at you
  function quad(a, b, c, d, layer, ta, tb, tc, td, cell, n) {
    var L = typeof layer === 'string' ? A.layer(layer) : layer; cell = cell || 0.5;
    n = n || norm(cross(sub(b, a), sub(d, a)));
    var lu = Math.max(Math.hypot.apply(null, sub(b, a)), Math.hypot.apply(null, sub(c, d))), lv = Math.max(Math.hypot.apply(null, sub(d, a)), Math.hypot.apply(null, sub(c, b)));
    var nu = Math.max(1, Math.round(lu / cell)), nv = Math.max(1, Math.round(lv / cell)), base = pos.length / 3;
    for (var j = 0; j <= nv; j++) for (var i = 0; i <= nu; i++) {
      var u = i / nu, v = j / nv, p = mix(mix(a, b, u), mix(d, c, u), v), t = mix(mix(ta, tb, u), mix(td, tc, u), v);
      pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); uv.push(t[0], t[1]); lay.push(L);
    }
    for (var y = 0; y < nv; y++) for (var x = 0; x < nu; x++) { var k = base + y * (nu + 1) + x; idx.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); }
    occ.push([a, b, c, d, n, L, base, nu, nv]);
  }
  // a flat piece of floor, its texture fixed to the world so that tiles line up
  function flat(x0, z0, x1, z1, y, layer, cell, s) { s = s || 0.25; quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], layer, [x0 * s, z1 * s], [x1 * s, z1 * s], [x1 * s, z0 * s], [x0 * s, z0 * s], cell); }
  // an upright piece from (x0,z0) to (x1,z1), its front on your right as you walk along it
  function wall(x0, z0, x1, z1, y0, y1, layer, o) {
    o = o || {}; var len = Math.hypot(x1 - x0, z1 - z0), s = 0.25, u0 = o.u || 0, v0 = o.v == null ? -y1 * s : o.v, v1 = v0 + (y1 - y0) * s;
    quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], layer, [u0, v1], [u0 + len * s, v1], [u0 + len * s, v0], [u0, v0], o.cell);
  }
  function box(x, y, z, w, h, d, layer, turn, tilt, cell) {
    var c = Math.cos(turn || 0), s = Math.sin(turn || 0), ct = Math.cos(tilt || 0), st = Math.sin(tilt || 0);
    function P(i, j, k) { var px = i * w / 2, py = j * h / 2, pz = k * d / 2, qx = px * ct - py * st, qy = px * st + py * ct; return [x + qx * c + pz * s, y + qy, z - qx * s + pz * c]; }
    var q = 0.25, f = hash(x * 31, z * 17, 5);
    function T(a, b) { return [[f, f], [f + a * q, f], [f + a * q, f + b * q], [f, f + b * q]]; }
    function face(a, b, e, g, m, n) { var t = T(m, n); quad(a, b, e, g, layer, t[3], t[2], t[1], t[0], cell || 0.8); }
    face(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), w, h); face(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), w, h);
    face(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), d, h); face(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), d, h);
    face(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), w, d);
  }
  // the gold band along a line of corners, joined at an angle, `w` wide, inside on the left
  function band(pts, y, w, closed) {
    var n = pts.length, inner = pts.map(function (p, i) {
      function dir(a, b) { var l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
      var a = i > 0 ? dir(pts[i - 1], p) : null, b = i < n - 1 ? dir(p, pts[i + 1]) : null, x = p[0], z = p[1];
      if (a) { x += a[1] * w; z += -a[0] * w; } if (b && (!a || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 1e-6)) { x += b[1] * w; z += -b[0] * w; }
      return [x, z];
    });
    for (var i = 0; i < n - 1; i++) {
      var a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
      var U = function (p) { return ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) * 0.25; };
      quad([a[0], y, a[1]], [b[0], y, b[1]], [inner[i + 1][0], y, inner[i + 1][1]], [inner[i][0], y, inner[i][1]], 'border', [0, 0], [l * 0.25, 0], [U(inner[i + 1]), 0.25], [U(inner[i]), 0.25], 0.5, [0, 1, 0]);
    }
  }

  // ── the floor where they fight ──
  var R = [[2.8, -5.4], [4.2, -5.4], [4.2, -3.9], [5.8, -3.9], [5.8, 5.2], [4.2, 5.2], [4.2, 12]];
  flat(-4.2, -5.4, 4.2, -3.9, 0, 'floor', 0.35); flat(-5.8, -3.9, 5.8, 5.2, 0, 'floor', 0.35); flat(-4.2, 5.2, 4.2, 12, 0, 'floor', 0.6);
  var right = R.slice().reverse(), left = R.map(function (p) { return [-p[0], p[1]]; });
  band(right, 0.02, 0.95); band(left, 0.02, 0.95);
  for (var i = 0; i < R.length - 1; i++) {
    wall(R[i + 1][0], R[i + 1][1], R[i][0], R[i][1], BED, 0.02, 'side', { v: 0 });
    wall(-R[i][0], R[i][1], -R[i + 1][0], R[i + 1][1], BED, 0.02, 'side', { v: 0 });
  }

  // ── the steps, with the carpet over the middle ──
  var S = 8, rise = DAIS / S, run = 0.4, z0 = -5.4;
  for (var k = 0; k < S; k++) {
    var y = k * rise, z = z0 - k * run;
    [[-2.8, -2], [2, 2.8]].forEach(function (e) {
      quad([e[0], y, z], [e[1], y, z], [e[1], y + rise, z], [e[0], y + rise, z], 'stair', [0, 0.125], [0.2, 0.125], [0.2, 0.07], [0, 0.07], 0.5);
      quad([e[0], y + rise, z], [e[1], y + rise, z], [e[1], y + rise, z - run], [e[0], y + rise, z - run], 'stair', [0, 0.06], [0.2, 0.06], [0.2, 0], [0, 0], 0.5);
    });
    var v = k * (rise + run) * 0.25;
    quad([-2, y, z], [2, y, z], [2, y + rise, z], [-2, y + rise, z], 'carpet', [0, -v], [1, -v], [1, -v - rise * 0.25], [0, -v - rise * 0.25], 0.5);
    quad([-2, y + rise, z], [2, y + rise, z], [2, y + rise, z - run], [-2, y + rise, z - run], 'carpet', [0, -v - rise * 0.25], [1, -v - rise * 0.25], [1, -v - (rise + run) * 0.25], [0, -v - (rise + run) * 0.25], 0.5);
  }
  var z1 = z0 - S * run;
  [-1, 1].forEach(function (s) {      // the sloping gold edges beside the steps
    var x0 = s * 2.8, x1 = s * 3.7, a = [x0, 0.3, z0 + 0.1], b = [x1, 0.3, z0 + 0.1], c = [x1, DAIS + 0.3, z1], d = [x0, DAIS + 0.3, z1], len = Math.hypot(DAIS, z1 - z0) * 0.25;
    if (s > 0) quad(b, c, d, a, 'border', [0, 0], [len, 0], [len, 0.25], [0, 0.25], 0.5); else quad(d, c, b, a, 'border', [len, 0.25], [len, 0], [0, 0], [0, 0.25], 0.5);
    quad(s > 0 ? [x0, 0, z0 + 0.1] : [x1, 0, z0 + 0.1], s > 0 ? [x1, 0, z0 + 0.1] : [x0, 0, z0 + 0.1], s > 0 ? b : a, s > 0 ? a : b, 'border', [0, 0.25], [0.225, 0.25], [0.225, 0.18], [0, 0.18], 0.5);
    if (s > 0) quad([x1, BED, z0 + 0.1], [x1, BED, z1], c, b, 'side', [0, 0.8], [0.8, 0.8], [0.8, -0.35], [0, 0], 0.5); else quad([x1, BED, z1], [x1, BED, z0 + 0.1], b, c, 'side', [0.8, 0.8], [0, 0.8], [0, 0], [0.8, -0.35], 0.5);
    if (s > 0) quad([x0, 0, z1], [x0, 0, z0 + 0.1], a, d, 'stair', [0, 0.5], [0.8, 0.5], [0.8, 0.4], [0, 0], 0.5); else quad([x0, 0, z0 + 0.1], [x0, 0, z1], d, a, 'stair', [0, 0.5], [0.8, 0.5], [0.8, 0], [0, 0.4], 0.5);
  });

  // ── where the throne stood ──
  flat(-6.2, FAR, 6.2, z1, DAIS, 'floor', 0.45);
  quad([-2, DAIS + 0.015, z1], [2, DAIS + 0.015, z1], [2, DAIS + 0.015, FAR], [-2, DAIS + 0.015, FAR], 'carpet', [0, 0], [1, 0], [1, (FAR - z1) * 0.25], [0, (FAR - z1) * 0.25], 0.45);
  band([[6.2, FAR], [6.2, z1], [3.7, z1]].reverse().map(function (p) { return p; }).reverse().slice().reverse(), DAIS + 0.02, -0.95);
  band([[-3.7, z1], [-6.2, z1], [-6.2, FAR]].reverse(), DAIS + 0.02, -0.95);
  wall(3.7, z1, 6.2, z1, BED, DAIS + 0.02, 'side', { v: 0 }); wall(-6.2, z1, -3.7, z1, BED, DAIS + 0.02, 'side', { v: 0 });
  wall(6.2, z1, 6.2, FAR, BED, DAIS + 0.02, 'side', { v: 0 }); wall(-6.2, FAR, -6.2, z1, BED, DAIS + 0.02, 'side', { v: 0 });

  // ── the far wall, block by block, so that the hole has thick broken edges ──
  for (var r = Math.round(BED / 0.5); r < TOP / 0.5; r++) for (var c = -7; c <= 6; c++) {
    var bx = c + (r & 1 ? 0.5 : 0), by = r * 0.5, cx = bx + 0.5, cy = by + 0.25;
    if (by < DAIS - 0.6 || inHole(cx, cy)) continue;
    var near = inHole(cx, cy, 1.15), dz = near ? (hash(c, r, 3) - 0.35) * 0.35 : 0, zf = FAR + dz, u0 = (c + (r & 1 ? 0.5 : 0)) * 0.25, vv = -r * 0.125;
    quad([bx, by, zf], [bx + 1, by, zf], [bx + 1, by + 0.5, zf], [bx, by + 0.5, zf], 'stone', [u0, vv], [u0 + 0.25, vv], [u0 + 0.25, vv - 0.125], [u0, vv - 0.125], 0.5);
    if (near) {
      var zb = FAR - 1.3;
      quad([bx + 1, by, zf], [bx + 1, by, zb], [bx + 1, by + 0.5, zb], [bx + 1, by + 0.5, zf], 'rock', [0, 0.125], [0.3, 0.125], [0.3, 0], [0, 0], 0.7);
      quad([bx, by, zb], [bx, by, zf], [bx, by + 0.5, zf], [bx, by + 0.5, zb], 'rock', [0, 0.125], [0.3, 0.125], [0.3, 0], [0, 0], 0.7);
      quad([bx, by + 0.5, zf], [bx + 1, by + 0.5, zf], [bx + 1, by + 0.5, zb], [bx, by + 0.5, zb], 'rock', [0, 0.3], [0.25, 0.3], [0.25, 0], [0, 0], 0.7);
      quad([bx, by, zb], [bx + 1, by, zb], [bx + 1, by, zf], [bx, by, zf], 'rock', [0, 0.3], [0.25, 0.3], [0.25, 0], [0, 0], 0.7);
    }
  }

  // pointed arches in front of it, each made of two arcs. The hole has broken the smallest
  function arch(w, spring, wide, deep, zf, cut) {
    [-1, 1].forEach(function (s) {
      var rad = 2 * w, n = 22, pts = [[s * w, DAIS], [s * w, (DAIS + spring) / 2], [s * w, spring]];
      for (var i = 1; i <= n; i++) { var t = i / n * Math.acos(0.5); pts.push([s * (rad * Math.cos(t) - w), spring + rad * Math.sin(t)]); }
      var len = 0;
      for (var j = 0; j < pts.length - 1; j++) {
        var a = pts[j], b = pts[j + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), l0 = len; len += l;
        if (a[1] > TOP || (cut && inHole((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.35))) continue;
        function off(p, q, e) { var m = j + q === 0 ? [0, 1] : null, A0 = pts[Math.max(0, j + q - 1)], B0 = pts[Math.min(pts.length - 1, j + q + 1)], ex = B0[0] - A0[0], ey = B0[1] - A0[1], el = Math.hypot(ex, ey); return m && !m ? p : [p[0] + ey / el * e, p[1] - ex / el * e]; }
        var h = wide / 2, a0 = off(a, 0, -h), a1 = off(a, 0, h), b0 = off(b, 1, -h), b1 = off(b, 1, h), za = zf + deep, U0 = l0 * 0.25, U1 = len * 0.25;
        quad([a0[0], a0[1], za], [a1[0], a1[1], za], [b1[0], b1[1], za], [b0[0], b0[1], za], 'rib', [U0, 0], [U0, wide * 0.25], [U1, wide * 0.25], [U1, 0], 0.5, [0, 0, 1]);
        quad([a1[0], a1[1], za], [a1[0], a1[1], zf], [b1[0], b1[1], zf], [b1[0], b1[1], za], 'rib', [U0, 0], [U0, deep * 0.25], [U1, deep * 0.25], [U1, 0], 0.6);
        quad([a0[0], a0[1], zf], [a0[0], a0[1], za], [b0[0], b0[1], za], [b0[0], b0[1], zf], 'rib', [U0, deep * 0.25], [U0, 0], [U1, 0], [U1, deep * 0.25], 0.6);
      }
    });
  }
  arch(5.6, 4.2, 0.9, 0.75, FAR, false); arch(4.35, 3.8, 0.6, 0.45, FAR, true); arch(3.1, 3.4, 0.5, 0.3, FAR, true);

  // ── the walls on both sides of it, with banners, and the long walls ──
  [-1, 1].forEach(function (s) {
    var x0 = s * 6.2, x1 = s * 11.5, zf = FAR + 1.1;
    if (s > 0) { wall(x0, zf, x1, zf, BED, TOP, 'wall'); wall(x0, FAR, x0, zf, DAIS, TOP, 'rib', { cell: 0.6 }); wall(x1, zf, x1, 14, BED, TOP, 'wall', { cell: 0.8 }); }
    else { wall(x1, zf, x0, zf, BED, TOP, 'wall'); wall(x0, zf, x0, FAR, DAIS, TOP, 'rib', { cell: 0.6 }); wall(x1, 14, x1, zf, BED, TOP, 'wall', { cell: 0.8 }); }
    [2.2, 9.4].forEach(function (y) {
      if (s > 0) { wall(x0, zf + 0.12, x1, zf + 0.12, y, y + 1, 'frieze', { v: 0 }); wall(x1 - 0.12, zf, x1 - 0.12, 14, y, y + 1, 'frieze', { v: 0, cell: 0.8 }); }
      else { wall(x1, zf + 0.12, x0, zf + 0.12, y, y + 1, 'frieze', { v: 0 }); wall(x1 + 0.12, 14, x1 + 0.12, zf, y, y + 1, 'frieze', { v: 0, cell: 0.8 }); }
    });
    var b0 = s > 0 ? 6.28 : -7.72;
    quad([b0, 3.1, zf + 0.3], [b0 + 1.44, 3.1, zf + 0.3], [b0 + 1.44, 6.7, zf + 0.22], [b0, 6.7, zf + 0.22], 'banner', [0, 1], [0.5, 1], [0.5, 0], [0, 0], 0.5);
  });
  flat(-11.5, FAR, 11.5, 14, TOP, 'ceil', 1.2); occ.pop();
  quad([-11.5, TOP, FAR], [11.5, TOP, FAR], [11.5, TOP, 14], [-11.5, TOP, 14], 'ceil', [0, 0], [5.75, 0], [5.75, 7], [0, 7], 1.2);

  // ── columns standing in the water ──
  [-10.4, -5.6, -0.8, 4].forEach(function (z) {
    [-7.6, 7.6].forEach(function (x) {
      function drum(r0, r1, y0, y1, layer, v0, v1, seg, cell) {
        for (var i = 0; i < seg; i++) {
          var a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2, u0 = i / seg, u1 = (i + 1) / seg;
          function P(t, r, y) { return [x + Math.sin(t) * r, y, z + Math.cos(t) * r]; }
          quad(P(a, r0, y0), P(b, r0, y0), P(b, r1, y1), P(a, r1, y1), layer, [u0, v1], [u1, v1], [u1, v0], [u0, v0], cell || 0.7);
        }
      }
      drum(1.12, 1.12, BED, -0.9, 'ring', 0.4, 0.75, 14); drum(1.12, 0.86, -0.9, -0.55, 'ring', 0, 0.14, 14); drum(0.86, 0.78, -0.55, -0.2, 'ring', 0.25, 0.4, 14);
      drum(0.78, 0.7, -0.2, 11.6, 'column', -2.9, 0, 14, 0.9); drum(0.7, 1.05, 11.6, 12.4, 'ring', 0, 0.25, 14); drum(1.05, 1.05, 12.4, TOP, 'ring', 0.5, 0.9, 14);
    });
  });

  flat(-11.5, FAR + 1.1, 11.5, 14, BED, 'pool', 0.8);

  // ── what the wall left behind ──
  var bits = [[-3.1, -13.4, 0.9, 0.5, 0.7], [-2.3, -12.7, 0.5, 0.35, 0.45], [2.9, -13.3, 1.0, 0.55, 0.6], [2.2, -12.4, 0.6, 0.4, 0.5], [3.7, -12.6, 0.7, 0.45, 0.9], [-4.3, -12.6, 1.1, 0.6, 0.7], [1.5, -13.8, 0.8, 0.5, 0.6], [-1.4, -13.9, 0.7, 0.4, 0.5],
    [-0.6, -11.8, 0.35, 0.25, 0.3], [0.9, -10.9, 0.45, 0.3, 0.35], [-1.9, -10.2, 0.4, 0.28, 0.4], [4.6, -10.4, 0.6, 0.4, 0.5], [-5.2, -10.2, 0.55, 0.4, 0.5]];
  bits.forEach(function (b, i) { box(b[0], DAIS + b[3] * 0.42, b[1], b[2], b[3], b[4], i % 3 === 1 ? 'rock' : 'stone', hash(i, 1, 9) * 3, (hash(i, 2, 9) - 0.5) * 0.7); });
  [[-3.3, -4.6, 0.7, 0.42, 0.5], [-3.95, -3.2, 0.42, 0.3, 0.36], [5.15, -0.4, 0.62, 0.4, 0.48], [3.55, -4.5, 0.34, 0.24, 0.3], [-4.9, 1.9, 0.5, 0.32, 0.4], [5.0, 1.2, 0.36, 0.24, 0.3], [-4.75, -1.4, 0.26, 0.2, 0.24]].forEach(function (b, i) { box(b[0], b[3] * 0.42, b[1], b[2], b[3], b[4], i % 2 ? 'stone' : 'rock', hash(i, 3, 9) * 3, (hash(i, 4, 9) - 0.5) * 0.8); });
  [[-8.9, -8.2, 1.4, 0.9, 1.1], [9.4, -7.4, 1.6, 1.0, 1.2], [-6.9, -3.0, 0.9, 0.7, 0.8], [6.9, -2.8, 1.0, 0.7, 0.8], [-9.6, -3.2, 1.2, 0.8, 0.9]].forEach(function (b, i) { box(b[0], WATER - 0.05, b[1], b[2], b[3], b[4], i % 2 ? 'stone' : 'rock', hash(i, 5, 9) * 3, (hash(i, 6, 9) - 0.5) * 0.9); });

  // the throne, thrown aside, a gold fan leaning on the rubble
  (function () {
    var cx = 3.75, cz = -11.3, turn = -0.55, c = Math.cos(turn), s = Math.sin(turn), lean = -0.3;
    function P(x, y, z) { var yy = y * Math.cos(lean) - x * Math.sin(lean) * 0.6, xx = x * Math.cos(lean) + y * Math.sin(lean) * 0.6; return [cx + xx * c + z * s, DAIS + yy + 0.1, cz - xx * s + z * c]; }
    function slab(x0, y0, x1, y1, z0, z1, tw) {
      quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), 'throne', [0, 0.5], [tw, 0.5], [tw, 0], [0, 0], 0.6);
      quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), 'throne', [0, 0.5], [0.1, 0.5], [0.1, 0], [0, 0], 0.6);
      quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), 'throne', [0, 0.5], [0.1, 0.5], [0.1, 0], [0, 0], 0.6);
      quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), 'throne', [0, 0.1], [tw, 0.1], [tw, 0], [0, 0], 0.6);
    }
    slab(-0.95, 0, 0.95, 0.55, -0.6, 0.6, 0.5); slab(-1.15, 0, -0.85, 1.05, -0.6, 0.55, 0.1); slab(0.85, 0, 1.15, 1.05, -0.6, 0.55, 0.1);
    for (var i = -3; i <= 3; i++) {
      var a = i * 0.13, h = 2.9 - Math.abs(i) * 0.28, w = 0.16, bx = i * 0.26;
      var tl = [bx + Math.sin(a) * h - w, 0.5 + Math.cos(a) * h], tr = [bx + Math.sin(a) * h + w, 0.5 + Math.cos(a) * h], tip = [bx + Math.sin(a) * (h + 0.32), 0.5 + Math.cos(a) * (h + 0.32)];
      quad(P(bx - w, 0.5, -0.45), P(bx + w, 0.5, -0.45), P(tr[0], tr[1], -0.45), P(tl[0], tl[1], -0.45), 'throne', [0, 0.6], [0.125, 0.6], [0.125, 0], [0, 0], 0.6);
      quad(P(tl[0], tl[1], -0.45), P(tr[0], tr[1], -0.45), P(tip[0], tip[1], -0.45), P(tip[0], tip[1], -0.45), 'throne', [0, 0.1], [0.125, 0.1], [0.06, 0], [0.06, 0], 0.6);
    }
  })();

  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), lay: new Uint8Array(lay), idx: new Uint32Array(idx), occ: occ };
}
root.PB.mesh = { build: build, inHole: inHole, holeR: holeR, HOLE: HOLE, WATER: WATER, BED: BED, DAIS: DAIS, FAR: FAR, TOP: TOP };
})(typeof window !== 'undefined' ? window : globalThis);
