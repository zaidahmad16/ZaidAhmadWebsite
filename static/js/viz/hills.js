/* hills.js — the quiet background. Contour lines of a surface that slowly changes shape, and squares that work their way
   down it one step at a time. A model learns the same way, with height standing for how wrong it still is.
   <canvas class="hills"></canvas> is all a page needs. Clicking an empty part of it drops another square. */
(function () {
'use strict';

var calm = matchMedia('(prefers-reduced-motion: reduce)');
var UNIT = 100, COARSE = 24, FINE = 4, CELL = COARSE / FINE, GAP = 0.155;  // px in one unit, px between samples, smooth steps between two of them, height between two lines
var STEP = 120, REDRAW = 70;                                              // ms for one step of a square, ms between two looks at the lines

function noise(i) { var x = Math.sin(i * 91.7 + 47.3) * 24634.6345; return x - Math.floor(x); }

function Hills(canvas) {
  var c = canvas.getContext('2d'), sheet = document.createElement('canvas'), s = sheet.getContext('2d'); if (!c || !s) return;
  var W = 0, H = 0, D = 1, cols, rows, high, wideC, tallC, rough, half, bumps = [], walkers = [], ink = '', accent = '', raf = 0, seen = false, drawn = -1e9, clock = 0, last = 0;

  /* one bump for every 150 by 150 px or so, on a loose grid, so there is always something to roll down */
  function build() {
    var across = Math.max(2, Math.round(W / 170)), down = Math.max(2, Math.round(H / 170)), n = 0; bumps = [];
    for (var j = 0; j < down; j++) for (var i = 0; i < across; i++, n++) {
      bumps.push({ x: (i + 0.5 + (noise(n) - 0.5) * 0.9) * W / across / UNIT, y: (j + 0.5 + (noise(n + 50) - 0.5) * 0.9) * H / down / UNIT,
        up: (n + j) % 2 ? 0.55 + noise(n + 9) * 0.75 : -0.5 - noise(n + 17) * 0.7, wide: 0.62 + noise(n + 31) * 0.72, turn: noise(n + 71) * 6.28, slow: 0.05 + noise(n + 5) * 0.06 });
    }
  }
  function height(x, y, t) {
    var sum = 0;
    for (var k = 0; k < bumps.length; k++) {
      var b = bumps[k], a = b.turn + t * b.slow, dx = x - b.x - Math.cos(a) * 0.3, dy = y - b.y - Math.sin(a * 1.3) * 0.3, q = (dx * dx + dy * dy) / (2 * b.wide * b.wide);
      if (q < 7) sum += b.up * Math.exp(-q);
    }
    return sum;
  }
  function slope(x, y, t) { var e = 0.02; return [(height(x + e, y, t) - height(x - e, y, t)) / (2 * e), (height(x, y + e, t) - height(x, y - e, t)) / (2 * e)]; }

  /* The surface is worked out every 24 px and rounded off in between (Catmull-Rom), which is what makes the lines smooth
     without asking for its height thousands of times. */
  var MIX = []; for (var m = 0; m < FINE; m++) { var u = m / FINE, uu = u * u, uuu = uu * u; MIX.push([(-u + 2 * uu - uuu) / 2, (2 - 5 * uu + 3 * uuu) / 2, (u + 4 * uu - 3 * uuu) / 2, (uuu - uu) / 2]); }
  function sample(t) {
    var i, j, w, at, a;
    for (j = 0; j < tallC; j++) for (i = 0; i < wideC; i++) rough[j * wideC + i] = height((i - 1) * COARSE / UNIT, (j - 1) * COARSE / UNIT, t);
    for (j = 0; j < tallC; j++) for (i = 0; i <= cols; i++) { w = MIX[i % FINE]; a = j * wideC + (i / FINE | 0); half[j * (cols + 1) + i] = rough[a] * w[0] + rough[a + 1] * w[1] + rough[a + 2] * w[2] + rough[a + 3] * w[3]; }
    for (j = 0; j <= rows; j++) { w = MIX[j % FINE]; at = (j / FINE | 0) * (cols + 1); for (i = 0; i <= cols; i++) { a = at + i; high[j * (cols + 1) + i] = half[a] * w[0] + half[a + cols + 1] * w[1] + half[a + 2 * (cols + 1)] * w[2] + half[a + 3 * (cols + 1)] * w[3]; } }
  }

  /* marching squares, straight onto a sheet that is laid under the squares */
  function contours(t) {
    var i, j, k; sample(t);
    s.setTransform(D, 0, 0, D, 0, 0); s.clearRect(0, 0, W, H); s.beginPath();
    for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) {
      var a = high[j * (cols + 1) + i], b = high[j * (cols + 1) + i + 1], d = high[(j + 1) * (cols + 1) + i], e = high[(j + 1) * (cols + 1) + i + 1], x = i * CELL, y = j * CELL;
      for (k = Math.ceil(Math.min(a, b, d, e) / GAP); k <= Math.max(a, b, d, e) / GAP; k++) {
        var L = k * GAP + 1e-6, p = [];
        if (a < L !== b < L) p.push(x + CELL * (L - a) / (b - a), y);
        if (b < L !== e < L) p.push(x + CELL, y + CELL * (L - b) / (e - b));
        if (d < L !== e < L) p.push(x + CELL * (L - d) / (e - d), y + CELL);
        if (a < L !== d < L) p.push(x, y + CELL * (L - a) / (d - a));
        for (var q = 0; q + 3 < p.length; q += 4) { s.moveTo(p[q], p[q + 1]); s.lineTo(p[q + 2], p[q + 3]); }
      }
    }
    s.globalAlpha = 0.85; s.strokeStyle = ink; s.lineWidth = 1; s.stroke(); s.globalAlpha = 1;
  }

  /* a new one starts at the highest of a few places picked at random, in the half that isn't faded out */
  function start(w, x, y) {
    if (x === undefined) {
      var best = -1e9;
      for (var k = 0; k < 14; k++) { var px = (0.34 + Math.random() * 0.62) * W / UNIT, py = (0.1 + Math.random() * 0.68) * H / UNIT, h = height(px, py, clock); if (h > best) { best = h; x = px; y = py; } }
    }
    w.x = w.fx = x; w.y = w.fy = y; w.vx = w.vy = 0; w.trail = []; w.f = 1; w.quiet = 0; w.fade = 1; w.leaving = false;
    return w;
  }
  function step(w) {
    var g = slope(w.x, w.y, clock), m;
    w.vx = w.vx * w.keep - g[0] * w.rate; w.vy = w.vy * w.keep - g[1] * w.rate; m = Math.hypot(w.vx, w.vy);
    if (m > 0.34) { w.vx *= 0.34 / m; w.vy *= 0.34 / m; }
    w.fx = w.x; w.fy = w.y; w.x += w.vx; w.y += w.vy; w.f = 0;
    if (m > 0.012) w.trail.push([w.fx, w.fy]); else w.quiet++;
    if (w.trail.length > 34) w.trail.shift();
    if (w.quiet > 16 || w.x < -0.3 || w.y < -0.3 || w.x > W / UNIT + 0.3 || w.y > H / UNIT + 0.3) w.leaving = true;
  }
  function advance(dt) {
    clock += dt / 1000;
    walkers = walkers.filter(function (w) {
      if (w.hold > 0) { w.hold -= dt; return true; }
      if (w.leaving) { w.fade -= dt / 700; if (w.fade > 0) return true; if (w.extra) return false; start(w); w.hold = 400 + Math.random() * 1400; return true; }
      w.f += dt / STEP; if (w.f >= 1) step(w);
      return true;
    });
  }
  function paint() {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); c.drawImage(sheet, 0, 0); c.setTransform(D, 0, 0, D, 0, 0); c.fillStyle = accent;
    walkers.forEach(function (w) {
      if (w.hold > 0) return;
      var n = w.trail.length, f = Math.min(1, w.f), e = f * f * (3 - 2 * f);
      w.trail.forEach(function (p, k) { c.globalAlpha = 0.62 * w.fade * (k + 1) / n; c.fillRect(p[0] * UNIT - 2, p[1] * UNIT - 2, 4, 4); });
      c.globalAlpha = w.fade; c.fillRect((w.fx + (w.x - w.fx) * e) * UNIT - 5, (w.fy + (w.y - w.fy) * e) * UNIT - 5, 10, 10);
    });
    c.globalAlpha = 1;
  }
  function frame(now) {
    raf = 0; var dt = Math.min(60, now - last || 16); last = now;
    advance(dt); if (now - drawn > REDRAW) { drawn = now; contours(clock); }
    paint(); go();
  }
  function go() { if (!raf && seen && !document.hidden && !calm.matches && W) raf = requestAnimationFrame(frame); }

  /* without motion, the same picture with every square already at the bottom */
  function still() { clock = 3; walkers.forEach(function (w) { start(w); w.hold = 0; for (var k = 0; k < 60 && !w.leaving; k++) step(w); w.leaving = false; w.f = 1; }); contours(clock); paint(); }
  function read() { var css = getComputedStyle(document.documentElement); ink = css.getPropertyValue('--color-line').trim(); accent = css.getPropertyValue('--color-accent').trim(); }
  function size() {
    var w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === W && h === H)) return;
    W = w; H = h; D = Math.min(window.devicePixelRatio || 1, 2); canvas.width = sheet.width = Math.round(W * D); canvas.height = sheet.height = Math.round(H * D);
    cols = Math.ceil(W / CELL); rows = Math.ceil(H / CELL); high = new Float32Array((cols + 1) * (rows + 1));
    wideC = Math.floor(cols / FINE) + 4; tallC = Math.floor(rows / FINE) + 4; rough = new Float32Array(wideC * tallC); half = new Float32Array((cols + 1) * tallC); build();
    /* each one learns at its own pace, and the ones that keep more of their speed overshoot */
    walkers = [[0.11, 0.3], [0.09, 0.72], [0.16, 0.12], [0.1, 0.55]].slice(0, W < 620 ? 2 : 4).map(function (q, k) { var one = start({ rate: q[0], keep: q[1] }); one.hold = k * 900; return one; });
    contours(clock); if (calm.matches) still(); else paint();
  }
  canvas.addEventListener('click', function (e) {
    var r = canvas.getBoundingClientRect(), one; if (walkers.length > 14 || calm.matches) return;
    one = start({ rate: 0.1, keep: 0.45, extra: true }, (e.clientX - r.left) / UNIT, (e.clientY - r.top) / UNIT); one.hold = 0; walkers.push(one);
  });

  read(); size();
  new ResizeObserver(function () { size(); go(); }).observe(canvas);
  new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; last = performance.now(); go(); }).observe(canvas);
  new MutationObserver(function () { read(); if (W) { contours(clock); paint(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  document.addEventListener('visibilitychange', function () { last = performance.now(); go(); });
  calm.addEventListener('change', function () { if (calm.matches) { cancelAnimationFrame(raf); raf = 0; still(); } else go(); });
}

document.querySelectorAll('canvas.hills').forEach(function (e) { new Hills(e); });
}());
