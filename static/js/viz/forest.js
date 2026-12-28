/* forest.js — an Isolation Forest you can play with, on the packet analyzer's page.
   Every tree cuts the points at random, over and over, until the blue one is alone. A point far from the others needs
   few cuts. The points are examples made up here with a fixed seed, and the figure says so. The trees are real: random
   axis, random place between the lowest and highest point left, 100 of them, each on 64 of the points. */
(function () {
'use strict';

var box = document.querySelector('.forest');
if (!box || !document.documentElement.classList.contains('charts')) return;
var canvas = box.querySelector('canvas'), c = canvas.getContext('2d'), handle = box.querySelector('.forest-point'), tabs = box.querySelector('.tabs'), told = box.querySelector('[data-say]'), again = box.querySelector('[data-again]'), say = Site.say;
var TREES = 100, SAMPLE = 64, LAST = 15;                                   // the last pile holds every tree that needed 15 cuts or more
var PLACES = [['On its own', 0.84, 0.86], ['At the edge', 0.50, 0.66], ['In the crowd', 0.27, 0.24]];
var W, H, D, plot, piles, colour = {}, at = { x: PLACES[0][1], y: PLACES[0][2] }, tree = 0, shown = 0, timer = 0, dragging = false, seen = false, played = 0;

/* ── The example points: one crowd of quiet minutes, a looser one of busy minutes, and a few strays ── */
function random(seed) { return function () { seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var rnd = random(3106), px = [], py = [];
function bell() { return Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.28318 * rnd()); }
function crowd(n, x, y, sx, sy, lean) { for (var k = 0; k < n; k++) { var a = bell(), b = bell(), u = x + a * sx, v = y + b * sy + a * lean; if (u > 0.02 && u < 0.98 && v > 0.02 && v < 0.98) { px.push(u); py.push(v); } } }
crowd(150, 0.26, 0.24, 0.075, 0.07, 0.03); crowd(74, 0.6, 0.42, 0.095, 0.085, 0.035); crowd(9, 0.5, 0.5, 0.24, 0.24, 0);
var N = px.length;

/* ── The trees. Each has its own points and its own luck, so moving the blue point a little changes little. ── */
var samples = [], luck = [], DEEP = 40;
(function () {
  for (var t = 0; t < TREES; t++) {
    var all = px.map(function (_, i) { return i; }), pick = new Uint8Array(SAMPLE), l = new Float32Array(DEEP * 2);
    for (var k = 0; k < SAMPLE; k++) { var j = k + Math.floor(rnd() * (N - k)), v = all[j]; all[j] = all[k]; pick[k] = v; }
    for (k = 0; k < DEEP * 2; k++) l[k] = rnd();
    samples.push(pick); luck.push(l);
  }
}());
var left = new Uint8Array(SAMPLE);
/* how many cuts until (x, y) is alone in tree t. `cuts` collects them when it's given. */
function alone(t, x, y, cuts) {
  var n = SAMPLE, l = luck[t], d = 0; left.set(samples[t]);
  while (n && d < DEEP) {
    var x0 = x, x1 = x, y0 = y, y1 = y, i, v, m = 0;
    for (i = 0; i < n; i++) { v = px[left[i]]; if (v < x0) x0 = v; else if (v > x1) x1 = v; v = py[left[i]]; if (v < y0) y0 = v; else if (v > y1) y1 = v; }
    var side = l[d * 2] < 0.5, low = side ? x0 : y0, high = side ? x1 : y1; if (high === low) { side = !side; low = side ? x0 : y0; high = side ? x1 : y1; if (high === low) break; }
    var where = low + l[d * 2 + 1] * (high - low), p = side ? px : py, over = (side ? x : y) >= where;
    for (i = 0; i < n; i++) if (p[left[i]] >= where === over) left[m++] = left[i];
    n = m; d++; if (cuts) cuts.push([side, where, over]);
  }
  return d;
}
function mean(x, y, skip) { var s = 0; for (var t = 0; t < TREES; t += skip || 1) s += alone(t, x, y); return s / Math.ceil(TREES / (skip || 1)); }
var others = px.map(function (x, i) { return mean(x, py[i]); });           // the same number for every example point

/* ── The shading behind: how many cuts a point would need anywhere on the plot, worked out a few rows at a time ── */
var ACROSS = 0, DOWN = 0, field, ready = 0, shading = 0;
function grid() {                                                         // square cells, so a new shape needs new ones
  var a = Math.max(20, Math.round(plot.w / 12)), d = Math.max(16, Math.round(plot.h / 12)); if (a === ACROSS && d === DOWN) return;
  ACROSS = a; DOWN = d; field = new Float32Array(a * d); ready = 0; cancelAnimationFrame(shading); shading = requestAnimationFrame(shade);
}
function shade() {
  var until = performance.now() + 7;
  while (ready < DOWN && performance.now() < until) { for (var k = 0; k < ACROSS; k++) field[ready * ACROSS + k] = mean((k + 0.5) / ACROSS, 1 - (ready + 0.5) / DOWN, 2); ready++; }
  draw(); if (ready < DOWN) shading = requestAnimationFrame(shade);
}

/* ── Drawing ── */
function readColours() { var css = getComputedStyle(document.documentElement); ['paper', 'ink', 'ink-2', 'ink-3', 'rule', 'line', 'accent'].forEach(function (k) { colour[k] = css.getPropertyValue('--color-' + k).trim(); }); }
function size() {
  W = canvas.clientWidth; H = canvas.clientHeight; D = Math.min(window.devicePixelRatio || 1, 2); canvas.width = Math.round(W * D); canvas.height = Math.round(H * D);
  var under = W < 560 ? 140 : 168; plot = { x: 0, y: 0, w: W, h: H - under - 26 }; piles = { x: 0, y: H - under + 8, w: W, h: under - 54 }; grid();
}
function X(v) { return plot.x + v * plot.w; }
function Y(v) { return plot.y + (1 - v) * plot.h; }
function font(z, w) { c.font = (w || 400) + ' ' + z + 'px Inter, system-ui, sans-serif'; }
function square(x, y, z) { c.fillRect(Math.round((x - z / 2) * D) / D, Math.round((y - z / 2) * D) / D, z, z); }

var cuts = [], counts = [], average = 0;
function work() {
  cuts = []; counts = []; average = 0; alone(tree, at.x, at.y, cuts);
  for (var t = 0; t < TREES; t++) { var n = alone(t, at.x, at.y); average += n / TREES; var k = Math.min(LAST, n); (counts[k] = counts[k] || []).push(t); }
}
function draw() {
  var cw = plot.w / ACROSS, ch = plot.h / DOWN, z = Math.max(2, Math.min(cw, ch) - 1.5), b = { x0: 0, x1: 1, y0: 0, y1: 1 }, small = W < 560, k, r;
  c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H);
  c.fillStyle = colour.accent;
  for (r = 0; r < ready; r++) for (k = 0; k < ACROSS; k++) { var v = Math.max(0, Math.min(1, (10.5 - field[r * ACROSS + k]) / 7)); if (v > 0.03) { c.globalAlpha = v * v * 0.34 + 0.02; square(plot.x + (k + 0.5) * cw, plot.y + (r + 0.5) * ch, z); } }
  c.globalAlpha = 1;
  for (k = 0; k < shown && k < cuts.length; k++) {                        // cuts so far, each one across what was left
    var q = cuts[k]; c.fillStyle = colour.ink;
    if (q[0]) { c.fillRect(Math.round(X(q[1])), Y(b.y1), 1, Y(b.y0) - Y(b.y1)); b[q[2] ? 'x0' : 'x1'] = q[1]; } else { c.fillRect(X(b.x0), Math.round(Y(q[1])), X(b.x1) - X(b.x0), 1); b[q[2] ? 'y0' : 'y1'] = q[1]; }
  }
  if (shown) {                                                            // everything that was cut away fades
    c.fillStyle = colour.paper; c.globalAlpha = 0.62; c.beginPath(); c.rect(plot.x, plot.y, plot.w, plot.h); c.rect(X(b.x0), Y(b.y1), X(b.x1) - X(b.x0), Y(b.y0) - Y(b.y1)); c.fill('evenodd'); c.globalAlpha = 1;
  }
  for (k = 0; k < N; k++) { var in_ = px[k] >= b.x0 && px[k] < b.x1 && py[k] >= b.y0 && py[k] < b.y1; c.fillStyle = colour['ink-2']; c.globalAlpha = shown && !in_ ? 0.34 : 0.9; square(X(px[k]), Y(py[k]), small ? 4 : 5); }
  c.globalAlpha = 1; c.strokeStyle = colour.ink; c.lineWidth = 2;
  if (shown) c.strokeRect(Math.round(X(b.x0)) + 1, Math.round(Y(b.y1)) + 1, Math.max(12, Math.round(X(b.x1) - X(b.x0)) - 1), Math.max(12, Math.round(Y(b.y0) - Y(b.y1)) - 1));
  c.fillStyle = colour.paper; square(X(at.x), Y(at.y), 19); c.fillStyle = colour.accent; square(X(at.x), Y(at.y), 15);

  c.textBaseline = 'middle'; font(13); c.fillStyle = colour['ink-3']; c.textAlign = 'right'; c.fillText(say('more packets \u2192'), W, plot.h + 15); c.textAlign = 'left';
  c.fillStyle = colour.paper; c.fillRect(0, 0, c.measureText(say('\u2191 more ports')).width + 8, 24); c.fillStyle = colour['ink-3']; c.fillText(say('\u2191 more ports'), 0, 10);

  /* one square per tree, piled up by how many cuts it needed */
  var slot = piles.w / LAST, per = small ? 3 : 4, t = small ? 6 : 10, floor = piles.y + piles.h;
  while (counts.some(function (l) { return l && Math.ceil(l.length / per) * t > piles.h; }) && per < 12) per++;
  c.fillStyle = colour.line; c.fillRect(piles.x, floor + 2, piles.w, 1); c.textBaseline = 'alphabetic';
  for (k = 1; k <= LAST; k++) {
    var x = piles.x + (k - 1) * slot;
    (counts[k] || []).forEach(function (of, n) { var mine = of === tree; c.fillStyle = mine ? colour.ink : colour.accent; c.fillRect(Math.round(x + (n % per) * t), floor - (Math.floor(n / per) + 1) * t + 1, t - 1, t - 1); });
    if (!small || k % 2) { c.fillStyle = colour['ink-3']; c.fillText(k + (k === LAST ? '+' : ''), x, floor + 19); }
  }
  c.fillStyle = colour['ink-3']; c.fillText(say('Splits needed by each of the 100 trees'), 0, floor + 40);
}

/* ── What it says ── */
var said = '';
function tell(live) {
  var fewer = others.filter(function (o) { return o < average; }).length, odd = fewer < N * 0.05, on = { n: Site.num(average, 1) };
  var text = say('It took <b>{n} splits</b> on average.', on) + ' ' + say(fewer === N ? 'All {all} example points took fewer, so it looks normal.' : fewer > N / 2 ? '{few} of the {all} example points took fewer, so it looks normal.' :
    !fewer ? 'None of the {all} example points took fewer, so it looks unusual.' : fewer === 1 ? 'Only one of the {all} example points took fewer, so it looks unusual.' :
    odd ? 'Only {few} of the {all} example points took fewer, so it looks unusual.' : 'Only {few} of the {all} example points took fewer.', { few: fewer, all: N });
  if (text !== said) told.innerHTML = said = text;
  handle.style.transform = 'translate(' + (X(at.x) - 22) + 'px,' + (Y(at.y) - 22) + 'px)';
  handle.setAttribute('aria-label', say('The blue point. Arrow keys move it.') + (live ? '' : ' ' + Site.many(cuts.length, 'Alone after {n} split in this tree, {mean} on average.', 'Alone after {n} splits in this tree, {mean} on average.', { mean: on.n })));
}
function cut() {                                                          // one more cut, until it's alone
  clearTimeout(timer);
  if (Site.calm.matches) shown = cuts.length; else if (shown < cuts.length) { shown++; timer = setTimeout(cut, shown > 7 ? 130 : 260); }
  draw();
}
function restart(wait) { clearTimeout(timer); shown = 0; work(); tell(); draw(); if (Site.calm.matches) cut(); else if (seen) timer = setTimeout(cut, wait === undefined ? 380 : wait); }
var line = Site.glide(tabs, function (b) { return [0, b.height - 2, b.width, 2]; }), choices = [], going = null;     // going is the choice it's on its way to
function mark() {
  var on = going; choices.forEach(function (b, k) { if (!going && at.x === PLACES[k][1] && at.y === PLACES[k][2]) on = b; });
  choices.forEach(function (b) { b.setAttribute('aria-pressed', String(b === on)); }); line(on);
}
function move(x, y, live) { at.x = Math.max(0.015, Math.min(0.985, x)); at.y = Math.max(0.02, Math.min(0.98, y)); mark(); if (live) { clearTimeout(timer); shown = 0; work(); tell(true); draw(); } else restart(); }
function travel(p, b) {                                                   // over to one of the three places
  var from = { x: at.x, y: at.y }, began = performance.now(); clearTimeout(timer);
  if (Site.calm.matches) { move(p[1], p[2]); return; }
  going = b;
  (function step(now) {
    if (going !== b) return;
    var k = Math.min(1, (now - began) / 420), e = 1 - Math.pow(1 - k, 3); if (dragging || k === 1) going = null;
    if (k < 1 && !dragging) { move(from.x + (p[1] - from.x) * e, from.y + (p[2] - from.y) * e, true); requestAnimationFrame(step); } else if (!dragging) move(p[1], p[2]);
  }(began));
}

PLACES.forEach(function (p) { var b = document.createElement('button'); b.type = 'button'; b.textContent = say(p[0]); b.addEventListener('click', function () { played = 9; travel(p, b); }); choices.push(b); tabs.appendChild(b); });
again.addEventListener('click', function () { tree = (tree + 7) % TREES; restart(120); });
function spot(e) { var r = canvas.getBoundingClientRect(); return [(e.clientX - r.left - plot.x) / plot.w, 1 - (e.clientY - r.top - plot.y) / plot.h]; }
box.querySelector('.forest-view').addEventListener('pointerdown', function (e) {
  var s = spot(e); if (s[1] < -0.02 || (e.pointerType === 'touch' && e.target !== handle) || e.button) return;
  e.preventDefault(); handle.focus({ preventScroll: true }); dragging = true; handle.setPointerCapture(e.pointerId); move(s[0], s[1], true);
});
handle.addEventListener('pointermove', function (e) { if (dragging) { var s = spot(e); move(s[0], s[1], true); } });
['pointerup', 'pointercancel'].forEach(function (n) { handle.addEventListener(n, function () { if (dragging) { dragging = false; restart(); } }); });
canvas.addEventListener('click', function (e) { if (matchMedia('(hover: none)').matches) { var s = spot(e); if (s[1] > 0) move(s[0], s[1]); } });
handle.addEventListener('keydown', function (e) {
  var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return;
  e.preventDefault(); var by = e.shiftKey ? 0.08 : 0.02; move(at.x + d[0] * by, at.y + d[1] * by);
});

readColours(); size(); work(); mark(); tell(); draw();
new IntersectionObserver(function (e) { var on = e[e.length - 1].isIntersecting; if (on && !seen) { seen = true; restart(700); } }, { threshold: 0.25 }).observe(canvas);
new ResizeObserver(function () { size(); tell(true); draw(); }).observe(canvas);
new MutationObserver(function () { readColours(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
document.fonts.ready.then(draw);
}());
