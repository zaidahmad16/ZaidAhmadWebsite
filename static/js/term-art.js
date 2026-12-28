/* term-art.js — the pictures in the terminal, drawn in small dots the way terminal plots are, eight to a letter.
   The surface beside fastfetch is real. It's how wrong a small neural network is about the loans, for 2,304 ways to set its
   weights (scripts/data/surface.cjs), and the white dot goes downhill on it, which is how a model learns.
     TermArt.surface(parent)                 turns slowly, and stops while nobody can see it
     var c = TermArt.chart(parent, passes);  c.add(learned, unseen);  c.draw()
     TermArt.spark(numbers), TermArt.bar(share, colour), TermArt.swatches()       for a line of text */
(function () {
'use strict';

var say = Site.say;
var PITCH = 3, TINTS = ['#26668b', '#3f8bac', '#57aec1', '#7fcddb', '#a8ebf2'], LOW = [47, 116, 153], MIDDLE = [87, 174, 193], HIGH = [214, 246, 250], PAPER = [12, 19, 24], WHITE = [255, 255, 255], DIM = '#8a9eac';

/* A colour the way a picture's pixels hold it. `share` is how far it is from the background towards `rgb`. */
function ink(rgb, share) { var v = rgb.map(function (q, i) { return Math.round(PAPER[i] + (q - PAPER[i]) * (share === undefined ? 1 : share)); }); return (255 << 24 | v[2] << 16 | v[1] << 8 | v[0]) >>> 0; }

/* A grid of dots, `cols` by `rows`, that stays even whatever the screen's scale is. The dots are the pixels of a tiny
   picture. It's drawn large, and then the gaps are cut out of it. */
function Dots(parent, cols, rows, label) {
  var c = document.createElement('canvas'), g = c.getContext('2d'), k = Math.max(1, Math.min(3, window.devicePixelRatio || 1)), step = Math.round(PITCH * k), size = Math.max(1, Math.round(step * 2 / 3));
  var small = document.createElement('canvas'), gaps = document.createElement('canvas'), h = small.getContext('2d'), picture, pixels, holes;
  small.width = cols; small.height = rows; picture = h.createImageData(cols, rows); pixels = new Uint32Array(picture.data.buffer);
  gaps.width = gaps.height = step; gaps.getContext('2d').fillRect(0, 0, size, size); holes = g.createPattern(gaps, 'repeat');
  c.width = cols * step; c.height = rows * step; c.style.width = c.width / k + 'px'; c.className = 'term-art'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); parent.appendChild(c);
  return {
    canvas: c, pixels: pixels, clear: function () { pixels.fill(0); },
    put: function (x, y, colour) { if (x >= 0 && y >= 0 && x < cols && y < rows) pixels[y * cols + x] = colour; },
    show: function () {
      h.putImageData(picture, 0, 0); g.imageSmoothingEnabled = false; g.globalCompositeOperation = 'copy'; g.drawImage(small, 0, 0, c.width, c.height);
      g.globalCompositeOperation = 'destination-in'; g.fillStyle = holes; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over';
    },
    text: function (x, y, text, colour, side) { g.font = '400 ' + Math.round(12 * k) + 'px "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace'; g.textBaseline = 'middle'; g.textAlign = side || 'left'; g.fillStyle = colour; g.fillText(text, x * step, y * step); }
  };
}

/* ── The surface ── */
var heights = null;
function load() {
  return heights || (heights = fetch(Site.root + 'static/data/surface.json?v=1').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    var z = d.wrong.map(function (v) { return Math.log(v); }), lo = Math.min.apply(null, z), hi = Math.max.apply(null, z), n = d.side;       // on a log scale, or the slopes hide the bottom
    z = z.map(function (v) { return (v - lo) / (hi - lo); });
    return function (x, y) {                                              // both from -1 to 1
      x = Math.max(0, Math.min(n - 1.001, (x + 1) / 2 * (n - 1))); y = Math.max(0, Math.min(n - 1.001, (y + 1) / 2 * (n - 1)));
      var i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, k = j * n + i; return (z[k] * (1 - a) + z[k + 1] * a) * (1 - b) + (z[k + n] * (1 - a) + z[k + n + 1] * a) * b;
    };
  }).catch(function (e) { heights = null; throw e; }));
}
function tone(h) { var a = h < 0.5 ? LOW : MIDDLE, b = h < 0.5 ? MIDDLE : HIGH, t = h < 0.5 ? h * 2 : h * 2 - 1; return a.map(function (v, k) { return v + (b[k] - v) * t; }); }
function surface(parent) {
  var W = 116, R = 82, LINES = 14, FINE = 90, WIDE = 39.4, TALL = 50, SHADES = 40, dots = Dots(parent, W, R, say('A bowl drawn in dots, turning slowly, with a white dot rolling to the bottom of it'));
  var near = new Float32Array(W * R), tall = new Float32Array(W * R), lit = new Uint8Array(W * R), T = Math.sin(0.62), U = Math.cos(0.62), z, turn = 0.5, c, s, ball, trail, seen = false, going = false, last = 0;
  var fill = [], mesh = [], line = [], faint = [], X, Y, D, k;            // [x, y, height] for every point, since only the angle changes
  for (k = 0; k <= SHADES; k++) { line.push(ink(tone(k / SHADES))); faint.push(ink(tone(k / SHADES), 0.15)); }
  function points() {
    var i, j, a, b, f = [], m = [];
    for (j = -FINE; j <= FINE; j++) for (i = -FINE; i <= FINE; i++) { a = i / FINE; b = j / FINE; f.push(a, b, z(a, b)); }
    for (i = 0; i <= LINES; i++) for (j = 0; j <= 260; j++) { a = i / LINES * 2 - 1; b = j / 130 - 1; m.push(a, b, z(a, b), b, a, z(b, a)); }
    fill = new Float32Array(f); mesh = new Float32Array(m);
  }
  function drop() { var a = Math.random() * 6.28; ball = { x: Math.cos(a) * 0.93, y: Math.sin(a) * 0.93, vx: 0, vy: 0, still: 0 }; trail = []; }
  function step() {                                                       // downhill, keeping a little of the speed it had
    var e = 0.03, x = ball.x, y = ball.y, was = z(x, y); ball.vx = ball.vx * 0.87 - (z(x + e, y) - z(x - e, y)) / (2 * e) * 0.0032; ball.vy = ball.vy * 0.87 - (z(x, y + e) - z(x, y - e)) / (2 * e) * 0.0032;
    ball.x += ball.vx; ball.y += ball.vy; trail.push([x, y]); if (trail.length > 60) trail.shift();
    ball.still = Math.abs(was - z(ball.x, ball.y)) < 0.0005 ? ball.still + 1 : 0; if (ball.still > 50) drop();
  }
  /* where a point lands on the dots, in X and Y, and how near it is, in D */
  function place(x, y, h) { var v = x * s + y * c, d = 1 / (1 - v * 0.18); X = Math.round(W / 2 + (x * c - y * s) * d * WIDE); Y = Math.round(R * 0.575 + v * d * T * WIDE - (h - 0.45) * U * TALL * d); D = v * U + h * T; return X >= 0 && Y >= 0 && X < W && Y < R; }
  function mark(x, y, big, colour) { if (!place(x, y, z(x, y)) || near[Y * W + X] > D + 0.12) return; for (var i = 0; i < big; i++) for (var j = 0; j < big; j++) dots.put(X + i - (big >> 1), Y + j - big + 1, colour); }
  function draw() {
    var n, k; c = Math.cos(turn); s = Math.sin(turn); near.fill(-9); lit.fill(0); dots.clear();
    for (n = 0; n < fill.length; n += 3) if (place(fill[n], fill[n + 1], fill[n + 2])) { k = Y * W + X; if (D > near[k]) { near[k] = D; tall[k] = fill[n + 2]; } }
    for (n = 0; n < mesh.length; n += 3) if (place(mesh[n], mesh[n + 1], mesh[n + 2])) { k = Y * W + X; if (D >= near[k] - 0.05) { lit[k] = 1; tall[k] = mesh[n + 2]; } }
    for (k = 0; k < near.length; k++) if (near[k] > -9) dots.pixels[k] = (lit[k] ? line : faint)[Math.round(tall[k] * SHADES)];
    for (n = 0; n < trail.length; n++) mark(trail[n][0], trail[n][1], 1, ink(WHITE, 0.4 + 0.55 * n / trail.length));
    mark(ball.x, ball.y, 3, ink(WHITE)); dots.show();
  }
  function frame(now) {
    if (!seen || !dots.canvas.isConnected) { going = false; return; }
    if (now - last > 48) { last = now; turn += 0.009; step(); draw(); }
    requestAnimationFrame(frame);
  }
  load().then(function (f) {
    z = f; points(); drop(); for (var k = 0; k < (Site.calm.matches ? 70 : 1); k++) step(); draw(); if (Site.calm.matches) return;
    new IntersectionObserver(function (l) { seen = l[l.length - 1].isIntersecting; if (seen && !going) { going = true; requestAnimationFrame(frame); } }).observe(dots.canvas);
  }).catch(function () { parent.remove(); });
}

/* ── How training goes, one line for the loans it learns from and one for the loans it never sees ── */
function chart(parent, passes) {
  var narrow = parent.clientWidth < 620, W = Math.floor(Math.min(parent.clientWidth, 690) / PITCH), R = 62, L = 13, E = W - (narrow ? 2 : 38), B = R - 9, dots = Dots(parent, W, R, say('How wrong the network is after each pass')), learned = [], unseen = [], RULE = ink([87, 120, 140], 0.36);
  function draw() {
    var all = learned.concat(unseen), lo = Math.floor(Math.min.apply(null, all.concat(0.48)) * 20 + 0.0001) / 20, hi = Math.ceil(Math.max.apply(null, all.concat(0.6)) * 20 - 0.0001) / 20, gap = hi - lo > 0.61 ? 0.2 : hi - lo > 0.26 ? 0.1 : 0.05, top = narrow ? 8 : 3, marks = [], v, x;
    function Y(v) { return Math.round(B - (v - lo) / (hi - lo) * (B - top)); }
    dots.clear();
    for (v = Math.ceil(lo / gap - 0.001) * gap; v < hi + 0.001; v += gap) { marks.push(v); for (x = L; x <= E; x += 3) dots.put(x, Y(v), RULE); }
    [[learned, ink(MIDDLE)], [unseen, ink(WHITE)]].forEach(function (s) {
      var was = null, k, i, y, a, b;
      for (x = L; x <= E; x++) {
        k = (x - L) / (E - L) * (passes - 1); i = Math.floor(k); if (i > s[0].length - 1) break;
        a = s[0][i]; b = s[0][Math.min(i + 1, s[0].length - 1)]; y = Y(a + (b - a) * (k - i)); if (was === null) was = y;
        for (i = Math.min(y, was); i <= Math.max(y, was); i++) if (i === y || i !== was) dots.put(x, i, s[1]); was = y;
      }
    });
    dots.show();
    marks.forEach(function (v) { dots.text(L - 2, Y(v) + 0.5, Site.num(v, gap < 0.1 ? 2 : 1), DIM, 'right'); }); dots.text(L, R - 3, say('pass 1'), DIM); dots.text(E, R - 3, Site.num(passes), DIM, 'right');
    if (!learned.length) return;                                          // each line's name at its end, or above on a phone
    if (narrow) { dots.text(E, 2.5, say('never seen'), '#ffffff', 'right'); dots.text(E - 28, 2.5, say('learned from'), TINTS[2], 'right'); return; }
    var p = Y(learned[learned.length - 1]), q = Y(unseen[unseen.length - 1]), end = L + (E - L) * (learned.length - 1) / Math.max(1, passes - 1) + 3, m = (p + q) / 2;
    if (Math.abs(p - q) < 6) { q = m - 3 * (q > p ? -1 : 1); p = m + 3 * (q > m ? -1 : 1); }
    dots.text(end, p + 0.5, say('learned from'), TINTS[2]); dots.text(end, q + 0.5, say('never seen'), '#ffffff');
  }
  return { add: function (a, b) { learned.push(a); unseen.push(b); }, draw: draw };
}

/* ── In a line of text ── */
function span(cls) { var e = document.createElement('span'); e.className = cls; e.setAttribute('aria-hidden', 'true'); return e; }
function spark(numbers) { var e = span('term-spark'), most = Math.max.apply(null, numbers); numbers.forEach(function (n) { var i = document.createElement('i'); i.style.height = n ? Math.max(8, n / most * 100) + '%' : '1px'; e.appendChild(i); }); return e; }
function bar(share, colour) { var e = span('term-bar'), i = document.createElement('i'); i.style.width = share * 100 + '%'; i.style.background = colour; e.appendChild(i); return e; }
function swatches() { var e = span('term-swatches'); TINTS.concat('#ffffff').forEach(function (c) { var i = document.createElement('i'); i.style.background = c; e.appendChild(i); }); return e; }

window.TermArt = { surface: surface, chart: chart, spark: spark, bar: bar, swatches: swatches, tints: TINTS };
}());
