/* snake.js — Snake in a garden by the Rideau Canal. A python catches computer mice that carry the letters of my name, and
   the seasons change while it spells. `snake` in the terminal loads it and gives it the window.
   snake/garden.js paints the garden, snake/animals.js draws the animals and snake/stage.js lights them. This file has the
   rules, the keys and what's written over the picture. */
(function () {
'use strict';

var G = window.SnakeGarden, A = window.SnakeAnimals, Light = window.SnakeStage, say = Site.say;
var WORD = 'ZAIDAHMAD', PACE = { slow: 6, normal: 8.4, fast: 12 }, SEASON = [0, 0, 1, 1, 2, 2, 3, 3, 3, 0];      // which season it is after that many letters
var DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };      // by where the key is, so W A S D works on any keyboard

var opts = null, box = null, ui = {}, cv, g2, img, pix, f, W, H, scale, night, calm, coarse, raf = 0, last = 0, T = 0, watch = null;
var backs = [], shown, season, ring = null, lamps = [];
var state = 'off', cells = [], at = 0, hold = false, grow = 0, queue = [], food = null, foodAge = 0, got = 0, time = 0, pace = 'normal', lumps = [], bits = [], over = null, blink = 3, quiet = false;

// ── what's kept for next time ──
function keep(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
function best() { try { return JSON.parse(keep('snakeBest') || '{}')[pace] || 0; } catch (e) { return 0; } }
function setBest(t) { var b; try { b = JSON.parse(keep('snakeBest') || '{}'); } catch (e) { b = {}; } b[pace] = t; keep('snakeBest', JSON.stringify(b)); }
function clock(t) { t = Math.floor(t); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }

// ── sound, a few notes and nothing to download ──
var ac = null;
function note(freq, at, dur, vol, type, to) {
  if (quiet) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    var t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol || 0.04, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch (e) { /* no sound then */ }
}
var SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
var SOUND = {
  start: function () { [523, 784].forEach(function (n, i) { note(n, i * 0.07, 0.1); }); },
  turn: function () { note(190, 0, 0.025, 0.012, 'triangle'); },
  eat: function () { note(SCALE[got - 1], 0, 0.09, 0.045); note(SCALE[got - 1] * 1.5, 0.07, 0.12, 0.035); note(150, 0.02, 0.09, 0.05, 'triangle', 70); },
  season: function () { [0, 1, 2, 3].forEach(function (i) { note(784 * Math.pow(1.122, i * 2), 0.16 + i * 0.05, 0.26, 0.018, 'triangle'); }); },
  crash: function () { note(170, 0, 0.22, 0.07, 'square', 60); note(110, 0.16, 0.3, 0.05, 'triangle', 50); },
  won: function () { [523, 659, 784, 1047, 988, 1047, 1319].forEach(function (n, i) { note(n, 0.12 + i * 0.1, 0.2, 0.045); }); }
};

// ── the size of everything. One pixel of the picture is a whole number of pixels on the screen ──
function measure() {
  var w = box.clientWidth, h = box.clientHeight, d = window.devicePixelRatio || 1, low = h < 420, small = w < 700, want = low ? 1.5 : w >= 1500 && h >= 820 ? 3 : 2, k = Math.max(1, Math.round(want * d));
  scale = k / d; W = Math.ceil(w / scale); H = Math.ceil(h / scale);
  var top = low ? Math.ceil(60 / scale) : small ? 46 : 48, side = small ? 8 : low ? 22 : 38, below = low ? 24 : small ? 46 : 44, c = Math.floor((W - side * 2) / 16), n = Math.floor((H - top - below) / 16);
  f = { x: Math.floor((W - c * 16) / 2), y: top, c: c, r: n };
  lamps = (small ? [0.6] : W > 620 ? [0.34, 0.5, 0.66] : [0.38, 0.62]).map(function (u) { return [Math.round(W * u), top - 4]; });
  cv.width = W; cv.height = H; cv.style.width = W * scale + 'px'; cv.style.height = H * scale + 'px';
  img = g2.createImageData(W, H); pix = new G.Pix(1, 1); pix.w = W; pix.h = H; pix.d = img.data; pix.mask = new Int32Array(W * H); pix.stamp = 0; backs = []; ring = null;
}
function back(s) { return backs[s] || (backs[s] = Light.back(W, H, f, s, night, { lamps: lamps, t: 0 })); }
function show(s) { season = s; var b = back(s); shown = new G.Pix(1, 1); shown.w = W; shown.h = H; shown.d = new Uint8ClampedArray(b.d); shown.light = b.light; pix.light = b.light; }
function ready() { [1, 2, 3, 0].forEach(function (s, i) { setTimeout(function () { if (state !== 'off') back(s); }, 160 + i * 140); }); }          // the others while nobody is waiting for them

// ── the rules ──
function fresh(y) { var l = [], x = Math.min(5, f.c - 5), i; for (i = 0; i < 6; i++) l.push([x + 1 - i, y]); return l; }
function free(x, y) { return x >= 0 && y >= 0 && x < f.c && y < f.r; }
function body(x, y, tail) { for (var i = 1; i < cells.length - (tail ? 0 : 1); i++) if (cells[i][0] === x && cells[i][1] === y) return true; return false; }
function heading() { return [cells[0][0] - cells[1][0], cells[0][1] - cells[1][1]]; }
function place() {
  var list = [], x, y, h = cells[0]; if (state === 'start') list = room(h, function (x, y) { return free(x, y) && !body(x, y, true) && !hidden(x, y); }, true).filter(function (c) { return c[0] > 0 && c[1] > 0 && c[0] < f.c - 1 && c[1] < f.r - 1 && Math.abs(c[0] - h[0]) + Math.abs(c[1] - h[1]) > 5; });
  else for (y = 1; y < f.r - 1; y++) for (x = 1; x < f.c - 1; x++) if (!body(x, y, true) && Math.abs(x - h[0]) + Math.abs(y - h[1]) > 4) list.push([x, y]);
  if (!list.length) for (y = 0; y < f.r; y++) for (x = 0; x < f.c; x++) if (!body(x, y, true)) list.push([x, y]);
  food = list[Math.floor(rnd() * list.length)]; foodAge = 0;
}
/* while the card is up, nothing worth watching happens under it */
function hidden(x, y) { if (state !== 'start') return false; var c = ui.card, w = c.offsetWidth, h = c.offsetHeight, px = (f.x + x * 16 + 8) * scale, py = (f.y + y * 16 + 8) * scale, left = (box.clientWidth - w) / 2, top = box.clientHeight / 2 - h * 0.46; return px > left - 24 && px < left + w + 24 && py > top - 24 && py < top + h + 40; }
var seed = 0; function rnd() { if (!seed) return Math.random(); seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
function reset() {
  cells = fresh(state === 'start' ? 1 : Math.floor(f.r / 2)); at = 0; hold = false; grow = 0; queue = []; got = 0; time = 0; lumps = []; bits = []; over = null; ring = null; show(0); place(); letters();
}
function step() {
  // the head has come to the edge of its square. Whatever is there decides what happens
  var n = cells[0], eat = food && n[0] === food[0] && n[1] === food[1];
  if (!free(n[0], n[1]) || body(n[0], n[1], hold)) return crash(n);
  var gone = null; if (!hold) gone = cells.pop(); if (gone && season === 3) track(gone, cells[cells.length - 1]);
  hold = grow > 0; if (hold) grow--;
  var d = heading(); if (state === 'start') { if (eat) food = null; d = wander(n) || d; } else if (queue.length) d = queue.shift();
  cells.unshift([n[0] + d[0], n[1] + d[1]]); at -= 1;
  if (eat) ate(n);
}
function ate(n) {
  var x = f.x + n[0] * 16 + 8, y = f.y + n[1] * 16 + 8, i; got++; grow += 3; lumps.push(4); food = null;
  if (!calm) for (i = 0; i < 16; i++) { var a = i / 16 * 6.283, v = 34 + rnd() * 46; bits.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 26, g: 150, t: 0.45 + rnd() * 0.25, c: ['#ffffff', '#b3bcc7', '#6db3ea', '#ffd43b'][i & 3] }); }
  letters(x, y); if (state === 'play') SOUND.eat();
  var s = SEASON[got]; if (s !== season) { turnTo(s, x, y); if (state === 'play') SOUND.season(); }
  if (got === WORD.length) { if (state === 'start') setTimeout(function () { if (state === 'start') reset(); }, 1600); else won(); } else place();
}
function crash(n) {
  if (state === 'start') return reset();
  over = n[1] < 0 ? 'You ran into the flower bed.' : n[1] >= f.r ? 'You ran into the railing.' : n[0] < 0 || n[0] >= f.c ? 'You ran into the hedge.' : 'You bit your own tail.';
  at = 1; state = 'over'; SOUND.crash(); var d = heading(), h = spot(); if (!calm) for (var i = 0; i < 12; i++) bits.push({ x: h[0] + d[0] * 9, y: h[1] + d[1] * 9, vx: -d[0] * 40 + (rnd() - 0.5) * 120, vy: -d[1] * 40 + (rnd() - 0.5) * 120, g: 60, t: 0.35 + rnd() * 0.3, c: i & 1 ? '#ffe873' : '#ffffff' });
  setTimeout(function () { if (state === 'over') card(); }, calm ? 0 : 620);
}
function won() { state = 'won'; var b = best(), t = Math.max(1, Math.floor(time)); over = !b || t < b ? 'best' : ''; if (over) setBest(t); SOUND.won(); setTimeout(function () { if (state === 'won') card(); }, calm ? 0 : 1500); }
function turn(d) {
  if (state !== 'play') return; var lastTurn = queue.length ? queue[queue.length - 1] : heading(); if (d[0] === lastTurn[0] && d[1] === lastTurn[1] || d[0] === -lastTurn[0] && d[1] === -lastTurn[1] && (queue.length || at > 0.42)) return;
  // early enough in a square the turn still happens in this one, so the snake does what the finger says
  var came = [cells[1][0] - cells[2][0], cells[1][1] - cells[2][1]]; if (!queue.length && at < 0.42 && !(d[0] === -came[0] && d[1] === -came[1])) { cells[0] = [cells[1][0] + d[0], cells[1][1] + d[1]]; SOUND.turn(); return; }
  if (d[0] === -lastTurn[0] && d[1] === -lastTurn[1]) return; if (queue.length < 2) { queue.push(d); SOUND.turn(); }
}
/* on the title card it plays by itself. The shortest way to the mouse, or anywhere that's free */
function wander(from) {
  var seen = {}, list = [[from[0], from[1], null]], i, k, c, d, n, way = heading(), most = -1, go = null; seen[from] = 1;
  function open(x, y) { return free(x, y) && !body(x, y, true) && !(x === from[0] && y === from[1]) && !hidden(x, y); }
  for (i = 0; food && i < list.length; i++) {
    c = list[i]; if (i && c[0] === food[0] && c[1] === food[1]) { while (c[2][2]) c = c[2]; return [c[0] - from[0], c[1] - from[1]]; }
    for (k = 0; k < 4; k++) { d = SIDES[(k + (c[0] >> 1) + i) & 3]; n = [c[0] + d[0], c[1] + d[1]]; if (!seen[n] && open(n[0], n[1])) { seen[n] = 1; list.push([n[0], n[1], c]); } }
  }
  // no way there. Straight on if that's free, or to the side with the most room
  for (k = 0; k < 4; k++) { d = SIDES[k]; n = [from[0] + d[0], from[1] + d[1]]; if (!open(n[0], n[1])) continue; c = room(n, open) + (d[0] === way[0] && d[1] === way[1] ? 6 : 0); if (c > most) { most = c; go = d; } }
  return go;
}
var SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
function room(from, open, all) { var seen = {}, list = [from], i, k, n; seen[from] = 1; for (i = 0; i < list.length && (all || i < 90); i++) for (k = 0; k < 4; k++) { n = [list[i][0] + SIDES[k][0], list[i][1] + SIDES[k][1]]; if (!seen[n] && open(n[0], n[1])) { seen[n] = 1; list.push(n); } } return all ? list : list.length; }

// ── the seasons. The new one spreads from the mouse that was just eaten ──
function turnTo(s, x, y) { if (calm) return show(s); ring = { s: s, x: x, y: y, r: 0, t: 0, was: season }; season = s; }
function spread(dt) {
  if (!ring) return; ring.t += dt; var b = back(ring.s), r = ring.r = 10 + ring.t * 120 + ring.t * ring.t * 620, y, h, a, z, o, jag; pix.light = b.light; shown.light = b.light;
  for (y = 0; y < H; y++) {                                                 // a circle made of blocks of 4, so its edge looks drawn
    o = (y >> 2) * 4 + 2; h = r * r - (o - ring.y) * (o - ring.y) * 1.25; if (h <= 0) continue; h = Math.round((Math.sqrt(h) + (G.hash(o, 3, 7) - 0.5) * 10) / 4) * 4; if (h <= 0) continue;
    a = Math.max(0, Math.floor(ring.x) - h); z = Math.min(W, Math.floor(ring.x) + h); if (z > a) shown.d.set(b.d.subarray((y * W + a) * 4, (y * W + z) * 4), (y * W + a) * 4);
  }
  for (a = 0; a < 7; a++) { z = Math.random() * 6.283; o = [['#fff0f3', '#f5bccf'], ['#8acb57', '#fff08a'], ['#ea6a2a', '#f6bd38'], ['#ffffff', '#dce8f5']][ring.s]; bits.push({ x: ring.x + Math.cos(z) * r, y: ring.y + Math.sin(z) * r * 0.9, vx: Math.cos(z) * 50, vy: Math.sin(z) * 40 - 14, g: 26, t: 0.5 + Math.random() * 0.5, c: o[a & 1], flat: true }); }
  if (r > Math.hypot(W, H)) { shown.d.set(b.d); ring = null; }
}
/* what the snake leaves behind in the snow */
function track(c, next) {
  if (ring) return; var x0 = f.x + c[0] * 16 + 8, y0 = f.y + c[1] * 16 + 8, dx = next[0] - c[0], dy = next[1] - c[1], i, k, L = shown.light;
  function mark(x, y, col) { x = Math.floor(x); y = Math.floor(y); if (x < f.x || y < f.y || x >= f.x + f.c * 16 || y >= f.y + f.r * 16) return; var o = (y * W + x) * 4, j = (y * W + x) * 3; shown.d[o] = col[0] * (L ? L[j] : 1); shown.d[o + 1] = col[1] * (L ? L[j + 1] : 1); shown.d[o + 2] = col[2] * (L ? L[j + 2] : 1); }
  for (i = 0; i <= 16; i++) for (k = -4; k <= 4; k++) { var x = x0 + dx * i + dy * k, y = y0 + dy * i + dx * k; if (Math.abs(k) === 4 && G.hash(x, y, 9) > 0.5) continue; mark(x, y, k * (dx ? 1 : -1) < -2 ? G.SNOW[0] : k * (dx ? 1 : -1) > 3 ? G.SNOW[4] : (i + k & 3) ? [201, 217, 235] : G.SNOW[1]); }
}

// ── one picture ──
var water = 0;
function spot() { var P = A.spine(cells.slice(0, 4), Math.min(at, 1), true)[0]; return [f.x + P[0], f.y + P[1]]; }
function draw() {
  if (!ring && season !== 3 && T - water > 0.13) { water = T; Light.water(shown, f, season, T); }
  pix.d.set(shown.d); pix.up = night ? 0.8 : 0; Light.alive(pix, f, season, night, calm ? 1 : T, calm);
  var m = food && [f.x + food[0] * 16 + 8, f.y + food[1] * 16 + 8], hop = foodAge < 0.3 && !calm ? Math.sin(foodAge / 0.3 * Math.PI) * 9 : 0;
  pix.stamp++; if (m) A.mouse(pix, m[0], m[1] - hop, WORD[got], calm ? 0 : T, night);
  pix.stamp++; var tongue = state === 'over' ? 0 : Math.max(0, Math.sin(T * 7.3)) * (Math.sin(T * 0.9) > 0.1 ? 1 : 0);
  A.snake(pix, f, cells, Math.min(at, 1), { grow: hold, lumps: lumps, look: m, hat: ring ? (ring.t > 0.12 ? ring.s : ring.was) : season, tongue: tongue, blink: blink < 0.12, dead: state === 'over' });
  bits.forEach(function (b) { var u = b.flat && Math.sin(T * 9 + b.x) > 0; pix.lit(b.x, b.y, b.c, !night || !b.flat); pix.lit(b.x + (u ? 0 : 1), b.y + (u ? 1 : 0), b.c, !night || !b.flat); if (!b.flat && b.t > 0.25) { pix.lit(b.x, b.y + 1, b.c, true); pix.lit(b.x + 1, b.y + 1, b.c, true); } });
  g2.putImageData(img, 0, 0);
}
function advance(dt) {
  T += dt; blink -= dt; if (blink < 0) blink = 2.2 + Math.random() * 3; foodAge += dt; spread(dt); if (state === 'won' && !calm && Math.random() < 0.6) petals(2);
  bits = bits.filter(function (b) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; return b.t > 0; }); lumps = lumps.map(function (l) { return l + dt * 95; }).filter(function (l) { return l < cells.length * 16; });
  if (state === 'play' || state === 'start' && !calm || state === 'won') {
    if (state === 'play') { time += dt; ui.time.textContent = clock(time); }
    var v = PACE[state === 'start' ? 'normal' : pace] * (1 + got * 0.025) * (state === 'won' ? 0.7 : 1), turns = (cells[1][0] - cells[2][0] !== cells[0][0] - cells[1][0]) ? 16 / 12.566 : 1; at += dt * v * turns;
    if (at >= 1) { if (state === 'won') stroll(); else step(); }
  }
}
function stroll() { var n = cells[0]; if (!hold) cells.pop(); hold = grow > 0; if (hold) grow--; var d = wander(n); if (!d) { at = 0.99; cells.push(cells[cells.length - 1]); return; } cells.unshift([n[0] + d[0], n[1] + d[1]]); at -= 1; }
function petals(n) { while (n--) bits.push({ x: Math.random() * W, y: -2, vx: 8 + Math.random() * 18, vy: 26 + Math.random() * 24, g: 0, t: 9, c: Math.random() < 0.5 ? '#ffd9e6' : '#f3a6c3', flat: true }); }
function frame(now) { raf = requestAnimationFrame(frame); var dt = Math.min(0.05, (now - last) / 1000); last = now; if (state === 'paused') return; advance(dt); draw(); }

// ── what's written over it ──
function make(tag, cls, into, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (into) into.appendChild(e); return e; }
var ICON = {
  sound: ['............', '.....#...#..', '....##....#.', '...###.#..#.', '.#####..#..#', '.#####..#..#', '.#####..#..#', '.#####..#..#', '...###.#..#.', '....##....#.', '.....#...#..', '............'],
  quiet: ['............', '.....#......', '....##......', '...###.#...#', '.#####..#.#.', '.#####...#..', '.#####...#..', '.#####..#.#.', '...###.#...#', '....##......', '.....#......', '............'],
  pause: ['............', '..###..###..', '..###..###..', '..###..###..', '..###..###..', '..###..###..', '..###..###..', '..###..###..', '..###..###..', '..###..###..', '..###..###..', '............'],
  go: ['............', '..##........', '..####......', '..######....', '..########..', '..##########', '..##########', '..########..', '..######....', '..####......', '..##........', '............'],
  close: ['............', '.##......##.', '.###....###.', '..###..###..', '...######...', '....####....', '....####....', '...######...', '..###..###..', '.###....###.', '.##......##.', '............']
};
function icon(name, b) { var c = b.querySelector('canvas') || make('canvas', '', b), g = c.getContext('2d'); c.width = c.height = 12; g.fillStyle = getComputedStyle(b).color; ICON[name].forEach(function (r, y) { for (var x = 0; x < 12; x++) if (r[x] === '#') g.fillRect(x, y, 1, 1); }); }
function tool(name, label, act) { var b = make('button', 'sn-tool', ui.tools); b.type = 'button'; b.setAttribute('aria-label', say(label)); b.title = say(label); icon(name, b); b.addEventListener('click', act); return b; }
function build() {
  box = make('div', 'sn ts-root', opts.body); box.setAttribute('role', 'group'); box.setAttribute('aria-label', say('Snake. Arrow keys turn, P pauses, Q quits.')); cv = make('canvas', 'sn-garden', box); cv.setAttribute('aria-hidden', 'true'); g2 = cv.getContext('2d', { alpha: false });
  ui.name = make('div', 'sn-name', box); ui.name.setAttribute('role', 'img'); ui.letters = WORD.split('').map(function (l) { return make('span', '', ui.name, l); });
  ui.tools = make('div', 'sn-tools', box); ui.time = make('span', 'sn-time', ui.tools, '0:00');
  ui.sound = tool(quiet ? 'quiet' : 'sound', 'Sound', mute); ui.sound.classList.add('is-sound'); ui.pause = tool('pause', 'Pause', pause); ui.pause.classList.add('is-pause'); tool('close', 'Quit', function () { exit(false); });
  ui.card = make('div', 'sn-card', box); ui.card.setAttribute('aria-live', 'polite');
}
function letters(x, y) {
  ui.letters.forEach(function (e, i) { e.className = i < got ? 'is-got' : i === got ? 'is-next' : ''; }); ui.name.setAttribute('aria-label', say('{done} of {all} letters', { done: got, all: WORD.length }));
  if (x === undefined || calm || !got || state === 'start') return; var to = ui.letters[got - 1], a = box.getBoundingClientRect(), r = to.getBoundingClientRect(), fly = make('b', 'sn-fly', box, WORD[got - 1]);          // the letter goes up to its place in the name
  fly.animate([{ transform: 'translate(' + x * scale + 'px,' + y * scale + 'px) translate(-50%,-50%)' }, { transform: 'translate(' + (r.left - a.left + r.width / 2) + 'px,' + (r.top - a.top + r.height / 2) + 'px) translate(-50%,-50%) scale(0.667)' }], { duration: 420, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' }).onfinish = function () { fly.remove(); };
}
/* how far it got, in one sentence */
function so() { var left = WORD.length - got; return !got ? '' : !left ? say('You spelled my name in {time}.', { time: clock(time) }) : say(left === 1 ? 'You spelled {word}. One letter to go.' : 'You spelled {word}. {n} letters to go.', { word: WORD.slice(0, got), n: left }); }
function button(text, cls, act) { var b = make('button', 'sn-btn ' + (cls || ''), ui.row, say(text)); b.type = 'button'; b.addEventListener('click', act); return b; }
function card() {
  var c = ui.card; c.textContent = ''; box.dataset.state = state; ui.pause.disabled = state !== 'play' && state !== 'paused'; if (state === 'play') return;
  function line(cls, text, put) { return make('p', cls, c, say(text, put)); }
  if (state === 'start') {
    line('sn-title', 'Snake'); line('', 'Catch the mice in order and spell my name.');
    var s = make('div', 'sn-pace', c); s.setAttribute('role', 'radiogroup'); s.setAttribute('aria-label', say('Speed'));
    [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']].forEach(function (p) { var b = make('button', p[0] === pace ? 'is-on' : '', s, say(p[1])); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', p[0] === pace); b.addEventListener('click', function () { pace = p[0]; keep('snakePace', pace); card(); }); });
    ui.row = make('div', 'sn-row', c); button('Play', 'is-main', play); line('sn-small', coarse ? 'Swipe to turn.' : 'Arrow keys to turn, P to pause.'); if (best()) line('sn-small', 'Your best time is {time}.', { time: clock(best()) });
  } else if (state === 'paused') { line('sn-title', 'Paused'); ui.row = make('div', 'sn-row', c); button('Keep playing', 'is-main', pause); button('Quit', '', function () { exit(false); }); }
  else if (state === 'over') { line('sn-title', over); make('p', '', c, so() || say('The first letter is Z.')); ui.row = make('div', 'sn-row', c); button('Play again', 'is-main', play); button('Quit', '', function () { exit(false); }); }
  else if (state === 'won') { make('p', 'sn-title', c, so()); if (over === 'best') line('', 'That\u2019s your best time.'); else line('', 'Your best time is {time}.', { time: clock(best()) }); ui.row = make('div', 'sn-row', c); button('Open my resume', 'is-main', function () { exit(true); }); button('Play again', '', play); }
  if (!coarse) { var m = c.querySelector('.is-main'); if (m) m.focus({ preventScroll: true }); }
}
function play() { state = 'play'; card(); reset(); SOUND.start(); box.tabIndex = -1; box.focus({ preventScroll: true }); }
function pause() { if (state === 'play') state = 'paused'; else if (state === 'paused') { state = 'play'; last = performance.now(); } else return; icon(state === 'paused' ? 'go' : 'pause', ui.pause); card(); if (state === 'play') box.focus({ preventScroll: true }); }
function mute() { quiet = !quiet; keep('snakeMute', quiet ? '1' : '0'); icon(quiet ? 'quiet' : 'sound', ui.sound); }

// ── keys and fingers ──
function onKey(e) {
  if (state === 'off' || e.ctrlKey || e.metaKey || e.altKey) return; var k = e.key.length === 1 ? e.key.toLowerCase() : e.key, d = DIRS[e.code] || DIRS[k], onButton = document.activeElement && document.activeElement.closest && document.activeElement.closest('.sn button');
  if (k === 'Escape' || k === 'q' && !d) exit(false); else if (k === 'm') mute();
  else if (d && state === 'play') turn(d); else if (d && state === 'paused') { pause(); turn(d); }
  else if (d && state === 'start') { var l = ['slow', 'normal', 'fast']; pace = l[Math.max(0, Math.min(2, l.indexOf(pace) + d[0] - d[1]))]; keep('snakePace', pace); card(); }
  else if ((k === 'p' || k === ' ' && !onButton) && (state === 'play' || state === 'paused')) pause();
  else if ((k === 'Enter' || k === ' ') && !onButton && state !== 'play') { var m = ui.card.querySelector('.is-main'); if (m) m.click(); }
  else return; e.preventDefault(); e.stopImmediatePropagation();
}
var finger = null;
function onDown(e) { if (e.pointerType === 'mouse' || e.target.closest('button')) return; finger = [e.clientX, e.clientY, e.pointerId]; }
function onMove(e) { if (!finger || e.pointerId !== finger[2]) return; var x = e.clientX - finger[0], y = e.clientY - finger[1]; if (Math.max(Math.abs(x), Math.abs(y)) < 16) return; turn(Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]); finger = [e.clientX, e.clientY, e.pointerId]; }        // without lifting it, so the next turn can follow right away
function onUp() { finger = null; }
function onAway() { if (document.hidden && state === 'play') pause(); }
/* a game goes on in a window of another size when everything still fits on the lawn */
function onSize() {
  if (Math.ceil(box.clientWidth / scale) === W && Math.ceil(box.clientHeight / scale) === H) return;
  measure(); var fits = cells.slice(1).concat(food ? [food] : []).every(function (c) { return free(c[0], c[1]); }), going = state === 'play' || state === 'paused';
  if (state === 'start' || going && !fits) { state = 'start'; card(); reset(); } else { show(season); if (!fits) { cells = fresh(1); at = 0; } if (state === 'play') pause(); }
  ready(); draw();
}

function start(o) {
  if (state !== 'off') return; opts = o; over = null; got = 0; calm = matchMedia('(prefers-reduced-motion: reduce)').matches; coarse = matchMedia('(pointer: coarse)').matches; night = document.documentElement.getAttribute('data-theme') === 'dark'; quiet = keep('snakeMute') === '1'; pace = PACE[keep('snakePace')] ? keep('snakePace') : 'normal';
  o.body.classList.add('ts-on'); build();
  if (!g2) { box.remove(); o.body.classList.remove('ts-on'); return o.onExit({ said: say('This browser can\u2019t draw the game.') }); }
  measure(); state = 'start'; card(); reset(); draw(); ready();
  document.addEventListener('keydown', onKey, true); document.addEventListener('visibilitychange', onAway); box.addEventListener('pointerdown', onDown); box.addEventListener('pointermove', onMove); box.addEventListener('pointerup', onUp); box.addEventListener('pointercancel', onUp);
  watch = new ResizeObserver(onSize); watch.observe(box); last = performance.now(); raf = requestAnimationFrame(frame);
}
function exit(done) {
  if (state === 'off') return; var r = { resume: done, said: state === 'start' ? '' : so() }; state = 'off'; cancelAnimationFrame(raf); watch.disconnect(); document.removeEventListener('keydown', onKey, true); document.removeEventListener('visibilitychange', onAway);
  box.remove(); opts.body.classList.remove('ts-on'); box = null; backs = []; shown = img = pix = null; var cb = opts.onExit; opts = null; if (cb) cb(r);
}

window.TermSnake = { start: start, stop: function () { exit(false); }, running: function () { return state !== 'off'; } };
}());
