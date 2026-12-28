/* pb/show.js — who stands where, how the camera frames them, the light of day and night, and the pencils that everything
   else draws with. What is drawn only depends on the time it is given. Nothing is remembered from one frame to the next,
   so a slow computer shows fewer frames and never a different fight. */
(function (root) {
'use strict';
var M = root.PB.mesh;

var LOOK = {
  day: { night: 0, key: [6.6, 6.4, 5.9], bounce: [4.7, 4.6, 4.3], amb: [0.05, 0.07, 0.085], beam: [3.3, 2.75, 1.75], sky: [1.7, 1.8, 1.8], body: [0.70, 0.71, 0.74], rim: [2.8, 2.5, 1.9], to: [-0.1543, 0.3903, -0.9076], sun: [-1.6, 9.4, -15], shade: 0.62, mirror: 0.42, bloom: 0.10, rays: 0.16 },
  night: { night: 1, key: [1.7, 2.5, 4.4], bounce: [1.2, 1.75, 3.0], amb: [0.028, 0.048, 0.08], beam: [0.7, 1.05, 1.85], sky: [0.4, 0.6, 1.1], body: [0.40, 0.47, 0.67], rim: [1.0, 1.45, 2.5], to: [0.1212, 0.3617, -0.9244], sun: [1.2, 9.2, -15], shade: 0.6, mirror: 0.4, bloom: 0.15, rays: 0.24 }
};

// ── small helpers. rnd gives the same number for the same two numbers, every time ──
function rnd(i, s) { var n = Math.imul(i + 1 | 0, 374761393) ^ Math.imul(s + 7 | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function cl(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function out(v) { v = 1 - cl(v); return 1 - v * v * v; }
function inn(v) { v = cl(v); return v * v * v; }
function io(v) { v = cl(v); return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }
function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function times(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function one(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

// ── where everyone stands, for a wide picture and for a tall one. One unit is one floor tile ──
var WIDE = { opp: [2.45, 0, -2.0], me: [-2.6, 0, 3.2], n: [4.75, 0, -3.3], eye: [-1.0, 3.3, 12.6], at: [0.36, 1.56, -3], fov: 27 };
var TALL = { opp: [1.5, 0, -2.4], me: [-1.45, 0, 2.6], n: [3.0, 0, -3.5], eye: [-0.7, 3.8, 13.2], at: [0.1, 1.25, -3], fov: 34 };
// `safe` is the part of the picture that nothing lies over. `flat` keeps the eye where the still picture was taken from
function frame(cam, w, h, safe, flat) {
  var sw = safe.r - safe.l, sh = safe.b - safe.t, a = sw / sh, k = flat ? 1 : cl((a - 0.85) / (1.75 - 0.85)), p = {}, half;
  Object.keys(WIDE).forEach(function (n) { p[n] = Array.isArray(WIDE[n]) ? mix(TALL[n], WIDE[n], k) : TALL[n] + (WIDE[n] - TALL[n]) * k; });
  half = Math.tan(p.fov * Math.PI / 360); if (flat && a < 1.75) half *= 1.75 / a; else if (a < 0.85) half *= 0.85 / a;      // very narrow, step back
  cam.fov = 2 * Math.atan(half * h / sh) * 180 / Math.PI; cam.eye = p.eye; cam.at = p.at;
  cam.shift = [((safe.l + safe.r) - w) / w, (h - (safe.t + safe.b)) / h];
  return p;
}

// ── the pencil case. Colours are light, so they may be brighter than white ──
function Case(cam, look) {
  this.cam = cam; this.look = look; this.b = []; this.l = []; this.orbs = []; this.lights = []; this.shake = 0; this.dim = 0;
  this.flash = [0, 0, 0]; this.wave = null; this.skyFlash = 0; this.home = null; this.self = null; this.tint = null; this.bend = null;
}
Case.prototype.bit = function (p, s, c, a, solid) { if (a > 0.004 && s > 0) this.b.push(p[0], p[1], p[2], s, c[0], c[1], c[2], a, solid || 0); };
Case.prototype.line = function (p, q, w0, w1, c, a) {
  if (a <= 0.004) return;
  var e = this.cam.eye, s = one(cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [e[0] - p[0], e[1] - p[1], e[2] - p[2]])), o = this.l;
  function P(z, w, k) { o.push(z[0] + s[0] * w * k, z[1] + s[1] * w * k, z[2] + s[2] * w * k, c[0], c[1], c[2], a, k); }
  P(p, w0, -1); P(p, w0, 1); P(q, w1, 1); P(p, w0, -1); P(q, w1, 1); P(q, w1, -1);
};
// one of the shapes the graphics chip draws, see `orb` in pb/gl.js
Case.prototype.orb = function (kind, at, w, h, amt, seed, more) {
  if (amt <= 0.004 || w <= 0 || h <= 0) return;
  var o = { kind: kind, at: at, size: [w, h], amt: amt, seed: seed || 0 }; for (var k in more) o[k] = more[k]; this.orbs.push(o);
};
// a beam or a breath from p to q, always with its flat side to the camera
Case.prototype.beam = function (kind, p, q, wide, amt, age, seed) {
  var d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], r = one(d), mid = mix(p, q, 0.5), e = this.cam.eye, u = one(cross(r, [e[0] - mid[0], e[1] - mid[1], e[2] - mid[2]]));
  if (u[1] < 0) u = times(u, -1); this.orb(kind, mid, Math.hypot(d[0], d[1], d[2]) / 2, wide, amt, seed, { right: r, up: u, age: age });
};
Case.prototype.star = function (at, size, age, hue, seed) { if (age > 0 && age < 1) this.orb(10, at, size, size, 1, seed, { age: age, hue: hue }); };
// dust takes the light of the hall it hangs in
Case.prototype.puff = function (at, size, age, seed, dark) { if (age > 0 && age < 1) this.orb(11, at, size, size * 0.86, cl(age * 9), seed, { age: age, hue: [0.95, 0.88, 0.74].map(function (v, i) { return v * this.look.body[i] * (1 - (dark || 0)); }, this) }); };
Case.prototype.light = function (at, r, c) { if (this.lights.length < 3) this.lights.push({ at: at, r: r, c: c }); };
// a bolt from p to q, bent at every joint. It takes a new shape when `seed` changes
Case.prototype.bolt = function (p, q, n, bend, w, c, a, seed) {
  var prev = p, len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), i, u, m, k;
  for (i = 1; i <= n; i++) { u = i / n; m = mix(p, q, u); k = i < n ? bend * len * Math.sin(Math.PI * Math.min(1, u * 1.4 + 0.1)) : 0; m = [m[0] + (rnd(i, seed) - 0.5) * k, m[1] + (rnd(i, seed + 31) - 0.5) * k * 0.5, m[2] + (rnd(i, seed + 67) - 0.5) * k]; this.line(prev, m, w * (1.15 - 0.4 * (u - 1 / n)), w * (1.15 - 0.4 * u), c, a); prev = m; }
};
// a ring lying on the floor
Case.prototype.ring = function (at, r, w, c, a) {
  for (var i = 0, n = 44, x, y; i < n; i++) { x = i / n * Math.PI * 2; y = (i + 1) / n * Math.PI * 2; this.line([at[0] + Math.cos(x) * r, at[1], at[2] + Math.sin(x) * r], [at[0] + Math.cos(y) * r, at[1], at[2] + Math.sin(y) * r], w, w, c, a); }
};
// sparks that fly out of one spot and fall. `v` is how long ago it happened
Case.prototype.burst = function (at, v, n, o) {
  for (var i = 0, u, a, d, y, chip; i < n; i++) {
    u = v / (o.life * (0.5 + rnd(i, o.seed) * 0.7)); if (u <= 0 || u >= 1) continue;
    chip = o.chips && i % o.chips === 0; a = rnd(i, o.seed + 1) * 6.283; d = o.speed * (0.25 + rnd(i, o.seed + 2)) * v * (1 - 0.35 * u); y = at[1] + (o.up * rnd(i, o.seed + 3) + (chip ? 1.5 : 0)) * v - (chip ? 8.5 : o.fall || 0) * v * v;
    this.bit([at[0] + Math.cos(a) * d, Math.max(0.05, y), at[2] + Math.sin(a) * d * 0.8], chip ? 0.09 + 0.07 * rnd(i, o.seed + 4) : (o.size || 0.055) * (0.8 + rnd(i, o.seed + 4)) * (1 - u * 0.5), chip ? this.stone(i) : o.c[i % o.c.length], chip ? 1 : 1 - u * u, chip ? 1 : 0);
  }
};
// sparks that run together into one spot, between 0 and `end` seconds
Case.prototype.gather = function (at, t, end, n, far, c, seed) {
  for (var i = 0, u, a, b, d; i < n; i++) { u = (t - rnd(i, seed) * (end - 0.34)) / 0.34; if (u <= 0 || u >= 1) continue; a = rnd(i, seed + 1) * 6.283 + u * 1.6; b = (rnd(i, seed + 2) - 0.5) * 2.4; d = (1 - u * u) * far * (0.6 + 0.6 * rnd(i, seed + 3)); this.bit([at[0] + Math.cos(a) * d, at[1] + b * d * 0.5, at[2] + Math.sin(a) * d * 0.7], 0.045 + 0.05 * rnd(i, seed + 4), c[i % c.length], cl(u * 4)); }
};
Case.prototype.stone = function (i) { var b = this.look.body, s = [0.78, 0.58, 1][i % 3] * 0.76; return [b[0] * s, b[1] * s * 0.92, b[2] * s * 0.74]; };

// a Poké Ball, seven pixels wide. It turns in steps, like everything drawn in pixels
var BALL = ['..rrr..', '.rrrrr.', 'rrkkkrr', 'kkkwkkk', 'wwkkkww', '.wwwww.', '..www..'];
Case.prototype.ball = function (p, turn, open) {
  var R = this.cam.right, U = this.cam.up, b = this.look.body, k = Math.max(0.55, b[1]), C = { r: [0.95 * k, 0.05 * k, 0.05 * k], w: [1.1 * k, 1.1 * k, 1.15 * k], k: [0.02, 0.02, 0.03] }, s = Math.round(turn * 8) / 8 * Math.PI * 2, c = Math.cos(s), n = Math.sin(s), Z = 0.058, y, x, u, v;
  for (y = 0; y < 7; y++) for (x = 0; x < 7; x++) { if (BALL[y][x] === '.') continue; u = (x - 3) * Z; v = (3 - y) * Z + (open ? (y < 3 ? open : -open) * 0.25 : 0); var a = u * c - v * n, d = u * n + v * c; this.bit([p[0] + R[0] * a + U[0] * d, p[1] + R[1] * a + U[1] * d, p[2] + R[2] * a + U[2] * d], Z * 1.35, C[BALL[y][x]], 1, 1); }
};

// ── what always floats about, dust in the sunbeam and a little of each dragon's own element ──
var FIRE = [[7, 5.4, 2.6], [5.6, 2.6, 0.4], [3.8, 1.1, 0.12], [2.2, 0.45, 0.06]], VOLT = [[4.4, 6.6, 8.4], [1.2, 3.4, 8], [0.4, 1.6, 6]];
function air(g, t, who) {
  var i, to = g.look.to, beam = times(g.look.beam, 0.42);
  for (i = 0; i < 230; i++) {
    var x = -6.5 + rnd(i, 51) * 13.5 + Math.sin(t * 0.13 + i) * 0.5, y = 0.15 + ((rnd(i, 52) * 8.5 + t * 0.045 * (0.4 + rnd(i, 53))) % 8.5), z = -12 + rnd(i, 54) * 19 + Math.cos(t * 0.11 + i * 2) * 0.5, k = (M.FAR - z) / to[2];
    if (M.inHole(x + to[0] * k, y + to[1] * k, -0.15)) g.bit([x, y, z], 0.022 + 0.022 * rnd(i, 55), beam, 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.7 + i * 5.1), 2));
  }
  who.forEach(function (w, n) {
    if (w.key === 'reshiram') for (i = 0; i < 16; i++) { var u = (t * (0.22 + 0.16 * rnd(i, 61)) + rnd(i, 62)) % 1; g.bit([w.at[0] + (rnd(i, 63) - 0.5) * 3.1 + Math.sin(t * 1.3 + i) * 0.16, w.at[1] + 0.2 + u * 3.4, w.at[2] + (rnd(i, 64) - 0.3) * 1.2], 0.045 * (1 - u * 0.5), FIRE[1 + i % 3], 0.8 * Math.sin(u * Math.PI)); }
    else for (i = 0; i < 3; i++) { var s = Math.floor(t * 2.6 + i * 0.37), ph = (t * 2.6 + i * 0.37) % 1; if (ph > 0.34 || rnd(s, 70 + i + n) > 0.62) continue; var a = rnd(s, 71 + i) * 6.283, p = [w.at[0] + Math.cos(a) * 1.0, w.at[1] + 0.7 + rnd(s, 72 + i) * 2, w.at[2] + 0.3]; g.bolt(p, [p[0] + Math.cos(a) * 0.36, p[1] + (rnd(s, 73 + i) - 0.5) * 0.9, p[2]], 7, 1.7, 0.011, VOLT[1], 1 - ph / 0.34, s * 7 + i); }
  });
}

root.PB.show = { LOOK: LOOK, FIRE: FIRE, VOLT: VOLT, Case: Case, frame: frame, air: air, ease: { out: out, inn: inn, io: io, cl: cl }, rnd: rnd, mix: mix, add: add, times: times, one: one };
})(window);
