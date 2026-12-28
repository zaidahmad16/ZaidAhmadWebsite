/* scenes.js — every chart made of squares.

   Stage(host, records, options) puts its layers inside one element: a canvas under the squares, the squares, a canvas
   over them, and text labels. A scene only says where each square goes and what is drawn around them. field.js moves
   the squares there from wherever they are. The home page has one for each picture (home/open.js, viz/pictures.js, home/ask.js) and
   project pages switch between scenes with buttons (project.js). A page may load only some of the records, and then only
   their scenes work.

   options.area(W, H, wide)     the rectangle charts may fill, by default the whole element
   options.boxes()              three rectangles for the opening, one for each kind of record
   options.wide                 width from which there is room for labels at the side
   options.top                  room at the top that labels keep out of
   options.plain                true for the home page, where nobody has read anything yet: no counts, no odd street, no
                                cost line
   options.fade                 true to fade the map out to the left, where a project page has its text */
(function () {
'use strict';

var calm = matchMedia('(prefers-reduced-motion: reduce)'), say = Site.say, num = Site.num, pct = Site.pct;
var SANS = 'Inter, system-ui, sans-serif';
var idle = window.requestIdleCallback ? function (f) { requestIdleCallback(f, { timeout: 2000 }); } : function (f) { setTimeout(f, 60); };

function add(parent, tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; parent.appendChild(e); return e; }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
function css(rgb, alpha) { return 'rgba(' + rgb + ',' + (alpha === undefined ? 1 : alpha) + ')'; }
/* a random looking number that is always the same for the same square */
function noise(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

/* ── The page's colours as numbers, read again when the theme changes ── */
var colours = null, stages = [];
function readColours() {
  if (colours) return colours;
  var px = add(document.createElement('div'), 'canvas').getContext('2d', { willReadFrequently: true }), tokens = getComputedStyle(document.documentElement);
  colours = {};
  ['paper', 'ink', 'ink-2', 'ink-3', 'rule', 'line', 'accent'].forEach(function (k) {
    px.clearRect(0, 0, 1, 1); px.fillStyle = tokens.getPropertyValue('--color-' + k).trim(); px.fillRect(0, 0, 1, 1);
    colours[k.replace('-', '')] = Array.prototype.slice.call(px.getImageData(0, 0, 1, 1).data, 0, 3);
  });
  colours.dark = document.documentElement.getAttribute('data-theme') === 'dark';
  colours.quiet = colours.dark ? 0.5 : 0.42;                              // how strong a square is when it isn't the point
  return colours;
}
new MutationObserver(function () { colours = null; stages.forEach(function (s) { s.redraw(); }); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

var ACCOUNT = ['Overdrawn', 'Under 200 marks', '200 marks or more', 'No account here'];
var LENGTH = ['Up to 12 months', '13 to 15', '16 to 24', '25 to 30', 'Over 30'], LENGTH_SHORT = ['\u226412', '13\u201315', '16\u201324', '25\u201330', '30+'];
var MISSED = 'Colliston Crescent';                                        // read by nine cameras, on no route
var STEPS = 18;                                                           // risk bars, 5% each

function Stage(host, R, options) {
var o = options || {}, S = R.signs, L = R.loans, C = R.courses, M = R.map, N = R.n, LOANS = R.firstLoan, COURSES = R.firstCourse;
var under = add(host, 'canvas').getContext('2d'), marks = add(host, 'canvas', 'marks'), over = add(host, 'canvas').getContext('2d');
var labels = add(host, 'div', 'labels'), grip = add(host, 'div', 'grip'), tag = add(grip, 'b'), ring = add(host, 'div', 'ring'), tip = add(host, 'div', 'tip');
var F = new Field(marks, N), W = 0, H = 0, D = 1, U = 1, wide = true, now = null, col, i;
var cut = 10, course = C.code.indexOf('COMP 3105'), lit = null, litSay = '', lines = [], heard = {}, scene = {}, dragging = false, fresh = true;
[under.canvas, marks, over.canvas, labels, grip, ring, tip].forEach(function (e) { e.setAttribute('aria-hidden', 'true'); });
grip.hidden = ring.hidden = tip.hidden = true;

function emit(name, data) { (heard[name] || []).forEach(function (f) { f(data); }); }
function area() { return o.area ? o.area(W, H, wide) : { x: 0, y: 0, w: W, h: H }; }
/* D is real pixels to one CSS pixel for the squares. Lines are drawn with fewer on a phone, where they would cost the most. */
function density() { return Math.min(window.devicePixelRatio || 1, host.clientWidth < 700 ? 3 : 2); }
function whole(v) { return Math.max(1, Math.round(v * D)) / D; }                    // a size that is a whole number of real pixels
function seam(p) { return p >= 3 ? whole(1) : Math.max(1, Math.round(p * D / 5)) / D; }             // the gap between squares p apart, never so wide that they fade away
function size() {
  W = host.clientWidth; H = host.clientHeight; D = density(); U = Math.min(D, 2); wide = W >= (o.wide || 760); cams = {};
  F.size(W, H, D);
  [under, over].forEach(function (c) { c.canvas.width = Math.round(W * U); c.canvas.height = Math.round(H * U); });
}
function label(html, x, y, cls) {
  var e = add(labels, 'div', 'lab ' + (cls || '')); e.innerHTML = say(html); e.style.left = Math.round(x) + 'px'; e.style.top = Math.round(y) + 'px';
  return e;
}
function hide(i) { F.put(i, F.x[i] - F.s[i] / 2, F.y[i] - F.s[i] / 2, 1, col.ink3, 0); }
function only(from, to) { for (var i = 0; i < N; i++) if (i < from || i >= to) hide(i); }

/* Puts labels near their marks, clear of each other and, where it can, of the squares.
   items: { text, at: [[x, y], …], cls }. The first ones get the best places. */
var meter = add(document.createElement('div'), 'canvas').getContext('2d');
var AROUND = [[10, -0.5], [-10, -0.5], [0, -9], [0, 9], [9, -5], [9, 5], [-9, -5], [-9, 5], [26, -0.5], [-26, -0.5], [0, -26], [0, 26]];
function place(items, box) {
  var taken = [], crowd = {}, cell = function (x, y) { return (x >> 3) + ',' + (y >> 3); };
  for (var i = 0; i < N; i++) if (F.c1[i * 4 + 3] > 0) { var c = cell(F.x1[i], F.y1[i]); crowd[c] = (crowd[c] || 0) + 1; }
  meter.font = '500 13px ' + SANS;
  items.forEach(function (it) {
    var w = meter.measureText(it.text.replace(/<[^>]+>/g, '')).width + 14, h = 21, best = null;
    it.at.forEach(function (p) {
      AROUND.forEach(function (a, k) {
        var x = p[0] + (a[0] > 0 ? a[0] : a[0] < 0 ? a[0] - w : -w / 2), y = p[1] + (a[1] === -0.5 ? -h / 2 : a[1] > 0 ? a[1] : a[1] - h), cost = k * 0.4;
        if (x < box.x || y < box.y || x + w > box.x + box.w || y + h > box.y + box.h) return;
        if (taken.some(function (t) { return x < t[0] + t[2] + 5 && x + w + 5 > t[0] && y < t[1] + t[3] + 3 && y + h + 3 > t[1]; })) return;
        for (var gx = x >> 3; gx <= (x + w) >> 3; gx++) for (var gy = y >> 3; gy <= (y + h) >> 3; gy++) cost += (crowd[gx + ',' + gy] || 0) * 1.5;
        if (!best || cost < best[0]) best = [cost, x, y];
      });
    });
    if (best) { taken.push([best[1], best[2], w, h]); label(it.text, best[1], best[2], it.cls); }
  });
}

/* ═══ Everything at once: courses by subject, loans by risk, street names by minute of video ═══ */
var bySubject = C.subjects.map(function () { return []; });
for (i = 0; i < C.n; i++) bySubject[C.subject[i]].push(COURSES + i);
bySubject.sort(function (a, b) { return a.length - b.length; });
var byRisk = []; for (i = 0; i < STEPS; i++) byRisk.push([]);
for (i = 0; i < L.n; i++) byRisk[Math.min(STEPS - 1, Math.floor(L.risk[i] * 20 + 1e-9))].push(i);
var longest = S.videos.reduce(function (m, v) { return Math.max(m, v.frames); }, 1);
var MINE = /^(COMP|MATH|STAT)$/;                                          // the subjects I take
var hot = function (i) { return i < LOANS ? !S.why[i] : i < COURSES ? L.bad[i - LOANS] : MINE.test(C.subjects[C.subject[i - COURSES]]); };

/* All three kinds in one row, for the answers to a query. Quieter still once some are picked. */
function skyline(b, dim) {
  var floor = b.y + b.h, p, gap, slots, minutes, x, k, i;
  function low(list) { return Math.ceil((list || []).length / 2) * p <= b.h; }
  for (k = Math.floor(6 * D); k > 0; k--) {                               // the biggest squares that fit
    p = k / D; gap = Math.max(10, p * 8); x = [b.x, b.x + bySubject.length * 2 * p + gap]; x.push(x[1] + STEPS * 2 * p + gap);
    slots = Math.floor((b.x + b.w - x[2]) / p / 2); if (slots < 20) continue;
    minutes = []; for (i = 0; i < S.n; i++) { var m = Math.min(slots - 1, Math.floor(S.second[i] / longest * slots)); (minutes[m] = minutes[m] || []).push(i); }
    if ([bySubject, byRisk, minutes].every(function (group) { return group.every(low); })) break;
  }
  var s = p > 1.5 ? p - seam(p) : p;
  function stack(list, left) {
    (list || []).forEach(function (i, n) {
      F.put(i, left + (n % 2) * p, floor - (Math.floor(n / 2) + 1) * p, s, col.ink3, col.quiet * (dim ? 0.4 : 0.7) + col.quiet * 0.5 * noise(i));
    });
  }
  bySubject.forEach(function (l, n) { stack(l, x[0] + n * 2 * p); });
  byRisk.forEach(function (l, n) { stack(l.map(function (i) { return LOANS + i; }), x[1] + n * 2 * p); });
  for (k = 0; k < slots; k++) stack(minutes[k], x[2] + k * 2 * p);
  return { x: x, floor: floor, p: p, gap: gap };
}
function baseline(r, b) {
  under.fillStyle = css(col.line);
  r.x.forEach(function (left, k) { under.fillRect(left, r.floor + 3, (k < 2 ? r.x[k + 1] - r.gap : b.x + b.w) - left, 1); });
}

/* ═══ The opening. Each kind of record stands on the floor of its own box, blue ones at the bottom so that their share
   shows at a glance. Boxes hold very different numbers, so each has its own size of square. ═══ */
function heap(b, columns, gap) {                                          // columns(p) gives lists of records for squares p apart
  var p, groups, step, across, floor = b.y + b.h;
  function fits(space) { across = Math.floor((step - space) / p + 1e-6); return across > 0 && groups.every(function (l) { return Math.ceil((l || []).length / across) * p <= b.h; }); }
  for (p = whole(12); p >= 1 / D; p -= 1 / D) { groups = columns(p); step = b.w / groups.length; if (fits(gap) || fits(0)) break; }
  var s = p < 2 || p * D < 2.5 ? p : p - seam(p);                         // gaps too fine to see would only wash the colour out
  groups.forEach(function (l, g) {
    (l || []).sort(function (m, n) { return hot(n) - hot(m); }).forEach(function (i, n) {
      var on = hot(i); F.put(i, b.x + g * step + (n % across) * p, floor - (Math.floor(n / across) + 1) * p, s, on ? col.accent : col.ink3, on ? 1 : col.quiet * (0.62 + 0.6 * noise(i)));
    });
  });
  under.fillStyle = css(col.ink3); under.fillRect(b.x, Math.round(floor) + 3, b.w, 1);
}
scene.heaps = function () {
  var b = o.boxes();
  heap(b[0], function (p) {
    var n = Math.floor(b[0].w / p / 2), list = []; list.length = n;
    for (var i = 0; i < S.n; i++) { var m = Math.min(n - 1, Math.floor(S.second[i] / longest * n)); (list[m] = list[m] || []).push(i); }
    return Array.from(list);
  }, 0);
  heap(b[1], function () { return byRisk.map(function (l) { return l.map(function (i) { return LOANS + i; }); }); }, 3);
  heap(b[2], function () { return bySubject.map(function (l) { return l.slice(); }); }, 1);
};

/* ═══ Road tests. One lane per video, time runs down, one square for each second with a street name ═══ */
function lanes() {
  var b = area(), room = wide ? Math.max(0, 58 - b.x) : 0; b.x += room; b.w -= room;            // for the minutes down the side
  var V = S.videos, gap = wide ? 20 : 6, width = (b.w - gap * 3) / V.length, p = 0, across = 0, x = [], at = b.x, q;
  for (q = whole(4); q >= 1.5 && !p; q -= 1 / D) if (Math.floor((width - 2) / q) >= 3 && longest / Math.floor((width - 2) / q) * q <= b.h) { p = q; across = Math.max(3, Math.ceil(longest * q / b.h)); }
  if (!p) { p = whole(width > 9 ? 2 : 1); across = Math.max(2, Math.floor((width - 1.5) / p)); }
  var row = Math.max(across, longest * p / b.h);                          // seconds in one row of a lane
  V.forEach(function (v, k) { if (k && v.centre !== V[k - 1].centre) at += gap; x[k] = at; at += width; });
  under.fillStyle = css(col.rule, col.dark ? 0.5 : 0.45);
  V.forEach(function (v, k) { under.fillRect(Math.round(x[k]), b.y, across * p, Math.ceil(v.frames / row) * p); });
  Records.CENTRES.forEach(function (name, c) { if (wide || c !== 2) label(name.replace(' ', '<br>'), x[V.findIndex(function (v) { return v.centre === c; })], b.y - 6, 'up'); });
  if (wide) [0, 10, 20, 30].forEach(function (m) { label(m ? m + ' min' : 'start', b.x - 12, b.y + m * 60 / row * p - 9, 'end faint'); });
  return { p: p, at: function (i) { var t = S.second[i]; return [x[S.video[i]] + Math.floor((t % row) / row * across) * p, b.y + Math.floor(t / row) * p]; } };
}
scene.read = function () {
  var g = lanes(); only(0, S.n);
  for (var i = 0; i < S.n; i++) { var q = g.at(i); F.put(i, q[0], q[1], g.p, col.ink2, col.dark ? 0.85 : 0.8); }
};
scene.sift = function () {
  var g = lanes(); only(0, S.n);
  for (var i = 0; i < S.n; i++) {
    var q = g.at(i);
    if (S.why[i]) { F.put(i, q[0] + (noise(i) - 0.5) * 90, H + 20 + noise(i + 7) * 80, g.p, col.ink3, 0); F.fall[i] = 1; }
    else F.put(i, q[0] - 1, q[1] - 1, g.p + 2, col.accent, 1);
  }
};

/* The same readings again, sorted by what became of them */
var FATE = [[1, 'from the wrong Winchester, the one in England'], [2, 'from maps drawn over the video'], [3, 'from logos that never left the screen'], [4, 'on streets that don\u2019t connect'], [0, 'real signs']];
scene.verdicts = function () {
  var b = area(), title = wide ? 23 : 19, gap = wide ? 20 : 11, kinds = [[], [], [], [], []], y = b.y, p, across, i; only(0, S.n);
  for (i = 0; i < S.n; i++) kinds[S.why[i]].push(i);
  for (p = whole(8); p > whole(1); p -= 1 / D) {
    across = Math.floor(b.w / p); var spare = b.h - kinds.reduce(function (h, l) { return h + title + gap + Math.ceil(l.length / across) * p; }, -gap);
    if (spare >= 0) { gap += Math.min(22, spare / 4); break; }
  }
  FATE.forEach(function (f) {
    var list = kinds[f[0]], real = !f[0]; label('<b>' + num(list.length) + '</b> ' + say(f[1]), b.x, y); y += title;
    list.forEach(function (i, n) { F.put(i, b.x + (n % across) * p, y + Math.floor(n / across) * p, p > 3 ? p - 1 : p - 1 / D, real ? col.accent : col.ink3, real ? 1 : col.quiet); });
    y += Math.ceil(list.length / across) * p + gap;
  });
};

/* ── The map, seen through a camera that can move. Metres from the test centre, north up. ── */
var roads = null, routes = null, cams = {}, camFrom = null;
var VIEW = { map: [-1700, -3150, 1500, 3500], mapNarrow: [-1400, -600, 1300, 3300], route: [-620, 1500, 1330, 3220] };
function openMap() {
  if (roads) return;
  roads = {}; routes = [];
  Object.keys(M.roads).forEach(function (k) {
    var p = roads[k] = new Path2D();
    M.roads[k].forEach(function (l) { p.moveTo(l[0], l[1]); for (var i = 2; i < l.length; i += 2) p.lineTo(l[i], l[i + 1]); });
  });
  M.routes.forEach(function (r) {
    var pts = [], far = 0, q = r.line;
    for (var i = 0; i < q.length; i += 2) { if (i) far += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]); pts.push([q[i], q[i + 1], far]); }
    routes.push({ pts: pts, length: far });
  });
}
function camera(name) {
  if (cams[name]) return cams[name];
  var v = VIEW[name === 'map' && !wide ? 'mapNarrow' : name], b = area(), k = Math.min(b.w / (v[2] - v[0]), (H - (wide ? 150 : 60)) / (v[3] - v[1]));
  return (cams[name] = { k: k, x: b.x + b.w / 2 - (v[0] + v[2]) / 2 * k, y: H / 2 + (wide ? 14 : 0) + (v[1] + v[3]) / 2 * k });
}
function X(cam, m) { return cam.x + m * cam.k; }
function Y(cam, m) { return cam.y - m * cam.k; }
function strokeRoads(ctx, cam, kinds) {
  ctx.setTransform(cam.k * U, 0, 0, -cam.k * U, cam.x * U, cam.y * U); ctx.lineCap = ctx.lineJoin = 'round';
  kinds.forEach(function (k) {
    ctx.strokeStyle = css(k === 1 ? col.line : col.rule); ctx.lineWidth = (k === 1 ? 2 : k === 2 ? 1.5 : 1) * Math.max(1, Math.sqrt(cam.k / 0.13)) / cam.k;
    ctx.stroke(roads[k]);
  });
  ctx.setTransform(U, 0, 0, U, 0, 0);
}
/* Side streets are too many to draw on every frame, so each view keeps a picture of them. While the camera moves only
   the main roads are drawn live, and the side streets fade out and back in. */
function sideStreets(cam) {
  if (!cam.side) {
    openMap(); cam.side = document.createElement('canvas'); cam.side.width = under.canvas.width; cam.side.height = under.canvas.height;
    strokeRoads(cam.side.getContext('2d'), cam, [4, 3]);
  }
  return cam.side;
}
function drawMap(cam, from, to, e, seconds) {
  under.setTransform(U, 0, 0, U, 0, 0); under.clearRect(0, 0, W, H);
  [[from, 1 - e / 0.3], [to, from ? (e - 0.7) / 0.3 : 1]].forEach(function (q) {
    if (!q[0] || q[1] <= 0) return;
    var z = cam.k / q[0].k; under.globalAlpha = Math.min(1, q[1]);
    under.drawImage(sideStreets(q[0]), cam.x - q[0].x * z, cam.y - q[0].y * z, W * z, H * z); under.globalAlpha = 1;
  });
  strokeRoads(under, cam, [2, 1]); fade(under);
  over.setTransform(U, 0, 0, U, 0, 0); over.clearRect(0, 0, W, H);
  if (!seconds) return;
  over.lineCap = over.lineJoin = 'round'; over.strokeStyle = css(col.ink); over.lineWidth = 2;
  routes.forEach(function (r) {                                           // each one drawn like a pen would
    var end = r.length * Math.min(1, seconds / 3); over.beginPath();
    for (var i = 0; i < r.pts.length; i++) {
      var q = r.pts[i], x = q[0], y = q[1];
      if (q[2] > end) { var a = r.pts[i - 1], f = (end - a[2]) / (q[2] - a[2]); x = a[0] + (q[0] - a[0]) * f; y = a[1] + (q[1] - a[1]) * f; }
      over[i ? 'lineTo' : 'moveTo'](X(cam, x), Y(cam, y));
      if (q[2] > end) break;
    }
    over.stroke();
  });
  fade(over);
}
function fade(ctx) {
  if (!wide || !o.fade) return;
  var x = area().x, g = ctx.createLinearGradient(x - 60, 0, x + 60, 0); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent');   // the words end 68px before the chart
  ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = g; ctx.fillRect(0, 0, x + 60, H); ctx.globalCompositeOperation = 'source-over';
}
/* Every kept reading from a Walkley video, stacked along the street it names. Only the street is known, not the spot,
   so they are spread evenly. `clear` keeps the middle free for a route line. */
function pile(cam, pitch, clear) {
  var streets = {}, left = area().x;
  for (var i = 0; i < N; i++) {
    if (i < S.n && !S.why[i] && S.videos[S.video[i]].centre === 0 && M.streets[S.street[i]]) (streets[S.street[i]] = streets[S.street[i]] || []).push(i);
    else hide(i);
  }
  Object.keys(streets).forEach(function (k) {
    var pts = M.streets[k].pts, slots = [], next = pitch / 2, colour = clear && !o.plain && M.streets[k].name === MISSED ? col.ink : col.accent;
    for (var j = 2; j < pts.length; j += 2) {
      var ax = X(cam, pts[j - 2]), ay = Y(cam, pts[j - 1]), bx = X(cam, pts[j]), by = Y(cam, pts[j + 1]), d = Math.hypot(bx - ax, by - ay);
      if (!d || Math.hypot(pts[j] - pts[j - 2], pts[j + 1] - pts[j - 1]) > 190) continue;      // a gap in the street
      while (next <= d) { slots.push([ax + (bx - ax) * next / d, ay + (by - ay) * next / d, (ay - by) / d, (bx - ax) / d]); next += pitch; }
      next -= d;
    }
    if (!slots.length) slots.push([X(cam, pts[0]), Y(cam, pts[1]), 0, 1]);
    streets[k].forEach(function (i, n) {
      var s = slots[n % slots.length], row = Math.floor(n / slots.length), side = row % 2 ? 1 : -1, z = pitch - 1;
      var off = side * (clear ? clear + Math.floor(row / 2) * pitch : Math.ceil(row / 2) * pitch);
      F.put(i, s[0] + s[2] * off - z / 2, s[1] + s[3] * off - z / 2, z, colour, wide && o.fade ? Math.max(0, Math.min(1, (s[0] - left + 60) / 120)) : 1);
    });
  });
  return streets;
}
function nameStreets(cam, streets, most, special) {
  var isSpecial = function (k) { return special && !o.plain && M.streets[k].name === MISSED; };
  var order = Object.keys(streets).sort(function (a, b) { return isSpecial(b) - isSpecial(a) || streets[b].length - streets[a].length; });
  place(order.slice(0, most).map(function (k) {
    var p = M.streets[k].pts, last = p.length / 2 - 1, at = [];
    for (var j = 0; j <= 8; j++) { var m = Math.round(j / 8 * last) * 2; at.push([X(cam, p[m]), Y(cam, p[m + 1])]); }
    return { text: esc(M.streets[k].name.replace(/ (Road|Drive|Crescent|Avenue|Street|Private|Place|Lane)$/, '')) + (o.plain ? '' : ' <i>' + streets[k].length + '</i>'), at: at, cls: isSpecial(k) ? 'tag hot' : 'tag' };
  }), { x: area().x - 10, y: (o.top || 0) + 8, w: W - area().x - 6, h: H - (o.top || 0) - 46 });
  label('Streets \u00a9 OpenStreetMap contributors', W - (wide ? 28 : 12), H - 26, 'end faint');
}
scene.map = function () { var c = camera('map'); openMap(); nameStreets(c, pile(c, wide ? 4 : 3), wide ? 9 : 5); };
scene.route = function () { var c = camera('route'); openMap(); nameStreets(c, pile(c, wide ? 6 : 4, wide ? 6 : 4), wide ? 10 : 5, true); };

/* ═══ Loans. Blue ones went bad ═══ */
function loan(i, x, y, s) { var bad = L.bad[i]; F.put(LOANS + i, x, y, s, bad ? col.accent : col.ink3, bad ? 1 : col.quiet + 0.06); }
function badFirst(a, b) { return L.bad[b] - L.bad[a]; }
scene.loans = function () {
  var b = area(), rows = 25, p = Math.floor(Math.min(b.h / (rows + 2), (b.w - 40) / 40)), s = p - Math.max(1, Math.round(p * 0.15)), count = [0, 0];
  var y = b.y + (b.h - rows * p) / 2 + 8, x = [b.x, b.x + 28 * p + (wide ? 40 : 12)]; only(LOANS, COURSES);
  for (var i = 0; i < L.n; i++) { var k = L.bad[i], n = count[k]++; loan(i, x[k] + Math.floor(n / rows) * p, y + (n % rows) * p, s); }
  label(say('<b>{n}</b> were paid back', { n: count[0] }), x[0], y - 30); label(say('<b>{n}</b> went bad', { n: count[1] }), x[1], y - 30);
};
scene.answers = function () {                                             // the model's 20 answers, over the loans each one covers
  var b = area(), side = wide ? 132 : 0, w = (b.w - side) / 5, h = (b.h - 28) / 4, box = {}, p, per, i; only(LOANS, COURSES);
  for (i = 0; i < L.n; i++) { var k = L.account[i] + '-' + L.length[i]; (box[k] = box[k] || []).push(i); }
  var fullest = Object.keys(box).reduce(function (m, k) { return Math.max(m, box[k].length); }, 0);
  for (p = 12; p > 2; p -= wide ? 1 : 1 / D) { per = Math.floor((w - 14) / p); if (per > 3 && Math.ceil(fullest / per) * p <= h - (wide ? 44 : 42)) break; }
  (w > 112 ? LENGTH : LENGTH_SHORT).forEach(function (t, c) { label(t, b.x + side + c * w + 1, b.y - 4, 'faint'); });
  if (w <= 112) label('Length of the loan in months', b.x + side + 1, b.y - 25, 'faint');
  ACCOUNT.forEach(function (name, r) {
    var y = b.y + 24 + r * h; under.fillStyle = css(col.rule); under.fillRect(b.x, Math.round(y), b.w, 1);
    label(name, b.x, y + (wide ? 11 : 2), wide ? '' : 'faint');
    LENGTH.forEach(function (_, c) {
      var x = b.x + side + c * w; label('<b>' + pct(Math.round(L.answers[r][c] * 100)) + '</b>', x + 1, y + (wide ? 8 : 18), wide ? 'big' : '');
      (box[r + '-' + c] || []).sort(badFirst).forEach(function (i, n) { loan(i, x + (n % per) * p, y + (wide ? 38 : 37) + Math.floor(n / per) * p, p - seam(p)); });
    });
  });
};
/* What turning down every loan at or above a risk does. A bad loan costs five times a lost customer. */
function outcome(step) {
  var r = { cut: step * 5, stopped: 0, missed: 0, refused: 0 };
  for (var i = 0; i < L.n; i++) { var no = L.risk[i] * 20 + 1e-9 >= step; if (L.bad[i]) r[no ? 'stopped' : 'missed']++; else if (no) r.refused++; }
  r.cost = r.missed * 5 + r.refused;
  return r;
}
var outcomes = []; for (i = 1; i < STEPS; i++) outcomes[i] = L.n ? outcome(i) : null;
var cheapest = outcomes.reduce(function (m, r, k) { return r && (!m || r.cost < outcomes[m].cost) ? k : m; }, 0);
function bars(gap) {
  var b = area(), across = wide ? 4 : 3, w = (b.w - gap * 2) / STEPS, p = Math.max(2, Math.min(Math.floor((w - (wide ? 6 : 2)) / across), 10)), floor = b.y + b.h - (o.plain ? 40 : wide ? 132 : 72); only(LOANS, COURSES);
  while (Math.ceil(byRisk.reduce(function (m, l) { return Math.max(m, l.length); }, 0) / across) * p > floor - b.y) p--;
  var x = function (k) { return b.x + k * w + (k >= cut ? gap * 2 : 0); };
  byRisk.forEach(function (l, k) { l.slice().sort(badFirst).forEach(function (i, n) { loan(i, x(k) + (n % across) * p, floor - (Math.floor(n / across) + 1) * p, p > 4 ? p - 2 : p - 1); }); });
  under.fillStyle = css(col.line); under.fillRect(b.x, floor + 3, b.w, 1);
  var end = -1; [0, 4, 8, 12, 16].forEach(function (k) { if (x(k) > end) end = x(k) + label(o.plain && !k ? '0% risk' : pct(k * 5), x(k), floor + 11, 'faint').offsetWidth + 8; });
  return { b: b, x: x, w: w, floor: floor, gap: gap };
}
scene.risk = function () { var r = bars(0); label('Chance of default according to the model', r.b.x, r.floor + 34, 'faint'); };
/* The line to drag, with its tag and the two words beside it, goes after the step it was moved to on a spring. The faster it
   goes, the further the tag leans back. On the keyboard, and when the chart has only just been drawn, it's there at once. */
var sides = ['Approve', 'Turn down'].map(function (t, k) { var e = add(grip, 'span', k ? 'lab' : 'lab end'); e.textContent = say(t); e.style.left = (k ? 34 : -34) + 'px'; return e; });
var line = { x: 0, y: 0, to: 0, speed: 0, last: 0, frame: 0 };
function pull(x, y) {
  line.to = x; line.y = y; if (fresh || !Site.moves()) { line.x = x; line.speed = 0; }
  if (!line.frame) swing(line.last = performance.now());
}
function swing(t) {
  var dt = Math.min(0.05, Math.max(0, t - line.last) / 1000) / 8, there; line.last = t;
  for (var k = 0; k < 8; k++) { line.speed += ((line.to - line.x) * 620 - line.speed * 36) * dt; line.x += line.speed * dt; }
  there = Math.abs(line.to - line.x) < 0.2 && Math.abs(line.speed) < 6; if (there) { line.x = line.to; line.speed = 0; }
  grip.style.transform = 'translate(' + line.x.toFixed(2) + 'px,' + line.y + 'px)';
  tag.style.transform = there ? '' : 'rotate(' + Math.max(-16, Math.min(16, line.speed * -0.02)).toFixed(2) + 'deg)';
  line.frame = there ? 0 : requestAnimationFrame(swing);
}
var cutAt = null;
scene.cutoff = function () {
  var r = bars(wide ? 10 : 5), x = Math.round(r.x(cut) - r.gap), h = wide ? 58 : 30, top = r.floor + (wide ? 58 : 34), best = cut === cheapest;
  grip.hidden = false; tag.textContent = pct(cut * 5); sides[0].hidden = sides[1].hidden = !wide;
  grip.style.setProperty('--tall', Math.round(r.floor - r.b.y) + 'px'); pull(x, Math.round(r.b.y - 6));
  cutAt = function (px) { return Math.max(1, Math.min(STEPS - 1, Math.round((px - r.b.x - r.gap) / r.w))); };
  if (o.plain) { emit('cutoff', outcomes[cut]); return; }
  var least = outcomes[cheapest].cost, most = Math.max(outcomes[1].cost, outcomes[STEPS - 1].cost);
  var cx = function (k) { return r.b.x + k * r.w + r.gap; }, cy = function (k) { return top + h - (outcomes[k].cost - least) / (most - least) * h * 0.92 - 4; };
  under.strokeStyle = css(col.ink3); under.lineWidth = 2; under.lineJoin = 'round'; under.beginPath();
  for (var k = 1; k < STEPS; k++) under[k > 1 ? 'lineTo' : 'moveTo'](cx(k), cy(k));
  under.stroke();
  [[7, col.paper], [5, best ? col.accent : col.ink]].forEach(function (d) { under.beginPath(); under.arc(cx(cut), cy(cut), d[0], 0, 7); under.fillStyle = css(d[1]); under.fill(); });
  var text = label(say(best ? 'Cost to the bank <b>{n}</b>, the lowest there is' : 'Cost to the bank <b>{n}</b>', { n: num(outcomes[cut].cost) }), cx(cut) + 12, cy(cut) + 10);
  if (text.offsetLeft + text.offsetWidth > W - 12) { text.style.left = W - 12 - text.offsetWidth + 'px'; }
  emit('cutoff', outcomes[cut]);
};

/* What the model said against what happened. Loans it gave about the same risk stand together, at the share of them that
   went bad. On the line, the two are the same number. */
var said = [];
for (i = 0; i < L.n; i++) { var tenth = Math.min(6, Math.floor(L.risk[i] * 10 + 1e-9)), g = said[tenth] = said[tenth] || { list: [], sum: 0, bad: 0 }; g.list.push(i); g.sum += L.risk[i]; g.bad += L.bad[i]; }
scene.honest = function () {
  var b = area(), left = b.x + (wide ? 52 : 34), floor = b.y + b.h - (wide ? 62 : 50), w = b.x + b.w - left - (wide ? 0 : 10), h = floor - b.y, top = 0.82, p = wide ? 5 : 3; only(LOANS, COURSES);
  var x = function (v) { return left + v / top * w; }, y = function (v) { return floor - v / top * h; }, told = function (a, b) { return say('Said {a}%, was {b}%', { a: a, b: b }); };
  under.fillStyle = css(col.rule);
  [0, 0.2, 0.4, 0.6, 0.8].forEach(function (v) {
    under.fillRect(left, Math.round(y(v)), w, 1); label(pct(Math.round(v * 100)), left - 9, y(v) - 9, 'end faint'); label(pct(Math.round(v * 100)), x(v), floor + 9, 'faint');
  });
  label('What the model said', left, floor + 32); label('How many went bad', left, b.y - 27);
  under.strokeStyle = css(col.ink3); under.lineWidth = 1.25; under.beginPath(); under.moveTo(x(0), y(0)); under.lineTo(x(top), y(top)); under.stroke();
  meter.font = '500 13px ' + SANS; var half = meter.measureText(told('00', '00')).width / 2 + 7;
  var items = said.map(function (g, k) {
    var across = Math.ceil(Math.sqrt(g.list.length)), down = Math.ceil(g.list.length / across), mean = g.sum / g.list.length, share = g.bad / g.list.length, x0 = Math.round(x(mean) - across * p / 2), y0 = Math.round(y(share) - down * p / 2);
    g.list.sort(badFirst).forEach(function (i, n) { loan(i, x0 + (n % across) * p, y0 + (down - 1 - Math.floor(n / across)) * p, p - 1); });
    under.clearRect(x0 - 2, y0 - 2, across * p + 3, down * p + 3);         // the line stays behind them
    return { text: told(Math.round(mean * 100), Math.round(share * 100)), at: [[x0 + across * p, y0 + down * p - 8], [x0 + across * p, y0 + 8], [Math.min(x0 + across * p / 2, b.x + b.w + 6 - half), y0 + down * p]], cls: k === 6 ? 'tag hot' : 'tag' };
  });
  place(wide ? items : [items[6], items[0], items[3]], { x: left, y: b.y - 6, w: b.x + b.w - left + 8, h: floor - b.y });
};

/* ═══ Courses, in columns by how long the chain of prerequisites behind them is ═══ */
var byDepth = [], spot = [];
for (i = 0; i < C.n; i++) (byDepth[C.depth[i]] = byDepth[C.depth[i]] || []).push(i);
byDepth.forEach(function (l) { l.sort(function (a, b) { return C.subject[a] - C.subject[b] || a - b; }); });
function columns(strength) {
  var b = area(); if (!o.plain) b.h = Math.min(b.h, H - 54 - b.y);          // two lines of words go under them
  var first = wide ? 12 : 8, across = wide ? 4 : 3, rows = Math.ceil(byDepth[1].length / first), p = Math.max(1.5, Math.floor(b.h / (rows + 2) * D) / D);
  if (rows * p > b.h) p = Math.floor(b.h / rows * D) / D;
  var s = p > 2 ? p - 1 : p, mid = b.y + b.h / 2, x1 = b.x + first * p, step = (b.w - first * p - across * p) / 13.2; only(COURSES, N);
  byDepth.forEach(function (l, d) {
    var w = d === 1 ? first : across, h = Math.ceil(l.length / w), x = d === 1 ? b.x : x1 + (d - 1) * step;
    l.forEach(function (k, n) { spot[k] = [x + (n % w) * p, mid + (Math.floor(n / w) - h / 2) * p]; F.put(COURSES + k, spot[k][0], spot[k][1], s, col.ink3, strength); });
  });
  return { b: b, s: s, step: step, x1: x1, bottom: mid + rows / 2 * p };
}
function link(a, b, colour, width, z) {
  var m = (b[0] - a[0]) / 2; under.strokeStyle = colour; under.lineWidth = width; under.beginPath();
  under.moveTo(a[0] + z, a[1] + z); under.bezierCurveTo(a[0] + m, a[1] + z, b[0] - m, b[1] + z, b[0] + z, b[1] + z); under.stroke();
}
scene.graph = function () {
  var r = columns(col.dark ? 0.8 : 0.7), z = r.s / 2, deepest = byDepth.length - 1;
  C.pre.forEach(function (l, k) { l.forEach(function (q) { link(spot[q], spot[k], css(col.accent, col.dark ? 0.1 : 0.09), 1, z); }); });
  for (var d = 1; d <= deepest; d += wide ? 1 : deepest - 1) label(String(d), d === 1 ? r.b.x : r.x1 + (d - 1) * r.step, r.bottom + 12, 'faint');
  label(wide ? 'Courses in the chain, counting the last one' : 'Courses in the chain', r.b.x, r.bottom + 34, 'faint');
};
scene.trace = function () {
  var r = columns(col.quiet * 0.65), z = r.s / 2, back = C.chain(course, 'pre'), on = C.chain(course, 'next'), after = {};
  on.forEach(function (k) { after[k] = true; });
  on.forEach(function (k) { C.pre[k].forEach(function (q) { if (q === course || after[q]) link(spot[q], spot[k], css(col.ink3, on.length > 60 ? 0.18 : 0.45), 1, z); }); });
  back.concat(course).forEach(function (k) { C.pre[k].forEach(function (q) { link(spot[q], spot[k], css(col.accent, 0.8), 1.25, z); }); });
  on.forEach(function (k) { F.put(COURSES + k, spot[k][0] - 1, spot[k][1] - 1, r.s + 2, col.ink, 1); });
  back.forEach(function (k) { F.put(COURSES + k, spot[k][0] - 2, spot[k][1] - 2, r.s + 4, col.accent, 1); });
  F.put(COURSES + course, spot[course][0] - 5, spot[course][1] - 5, r.s + 10, col.accent, 1);
  label('Needs nothing first', r.b.x, r.bottom + 12, 'faint'); label(wide ? 'The end of a chain 14 courses long' : 'A chain of 14', r.b.x + r.b.w, r.bottom + 12, 'end faint');
  back.sort(function (a, b) { return C.pre[course].indexOf(b) - C.pre[course].indexOf(a) || C.next[b].length - C.next[a].length; });
  place([course].concat(back).slice(0, wide ? 22 : 7).map(function (k) { return { text: C.code[k], at: [[spot[k][0] + z, spot[k][1] + z]], cls: k === course ? 'tag hot' : 'tag' }; }),
    { x: Math.max(0, r.b.x - 40), y: (o.top || 0) + 8, w: W - Math.max(0, r.b.x - 40) - 12, h: H - (o.top || 0) - 26 });
  emit('trace', { course: course, code: C.code[course], name: C.name[course], back: back.length, on: on.length });
};

/* Every course as big as the number of others that lead back to it. The biggest come first, in rows, and smaller ones
   stand on top of each other where a row has room left. */
var reach = null;
function reaches() {
  if (!reach) { reach = []; for (var k = 0; k < C.n; k++) reach[k] = C.chain(k, 'next').length; }
  return reach;
}
scene.reach = function () {
  var b = area(), r = reaches(), order = reach.map(function (_, k) { return k; }).filter(function (k) { return r[k]; }).sort(function (a, b) { return r[b] - r[a] || a - b; });
  var none = C.n - order.length, u, spots, y, tiny = whole(wide ? 3 : 2), step = tiny + whole(1), across = Math.floor(b.w / step), foot = Math.ceil(none / across) * step + (wide ? 34 : 28), limit = F.biggest / D; only(COURSES, N);
  function pack() {
    var x = b.x, tall = 0, colW = 0, used = 0, gap = wide ? 3 : 2, row = [], c = 0; spots = []; y = b.y;
    function spread() { var rest = b.x + b.w - x - colW; row.forEach(function (q) { q[1] += Math.round(rest * q[4] / Math.max(1, c)); }); }       // a full row reaches the right edge
    return order.every(function (k) {
      var z = Math.max(tiny, Math.round(u * Math.sqrt(r[k])));
      if (!tall) { tall = colW = z; used = 0; }
      else if (used + gap + z <= tall) used += gap;
      else if (x + colW + gap + z > b.x + b.w) { spread(); x = b.x; y += tall + gap; tall = colW = z; used = c = 0; row = []; }
      else { x += colW + gap; colW = z; used = 0; c++; }
      row.push(spots[spots.push([k, x, y + used, z, c]) - 1]); used += z;
      return y + tall <= b.y + b.h - foot;
    });
  }
  for (u = Math.min(wide ? 7 : 5, limit / Math.sqrt(r[order[0]])); u > 0.4; u -= 0.05) if (pack()) break;
  spots.forEach(function (q) {
    var k = q[0], math = C.subjects[C.subject[k]] === 'MATH'; F.put(COURSES + k, q[1], q[2], q[3], math ? col.accent : col.ink3, math ? 1 : col.quiet + 0.1);
    if (q[3] >= 48) label('<b>' + C.code[k].replace(' ', '<br>') + '</b>' + (q[3] >= 62 ? '<br>' + r[k] : ''), q[1] + 6, q[2] + 4, math ? 'on' : 'over');
  });
  y = b.y + b.h - foot + (wide ? 27 : 23); label(say('<b>{n}</b> lead nowhere else', { n: num(none) }), b.x, y - (wide ? 22 : 20));
  for (var n = 0, c = 0; c < C.n; c++) if (!r[c]) { F.put(COURSES + c, b.x + (n % across) * step, y + Math.floor(n / across) * step, tiny, col.ink3, col.quiet); n++; }
};

/* ═══ The answer to a query: the opening charts again, with the chosen records pulled out ═══ */
scene.pick = function () {
  var b = area(), low = Math.round(b.h * (b.h < 400 ? 0.42 : wide ? 0.56 : 0.5)), p = wide ? 30 : 18, per, r;
  function base() { r = skyline({ x: b.x, y: b.y + b.h - low - 26, w: b.w, h: low }, !!lit); }
  base(); if (r.p < 2 && wide && b.h >= 400) { low = Math.round(b.h * 0.7); base(); }     // a short window gives the chart more of its height
  baseline(r, b);
  var free = 0; ['courses', 'loans', 'signs'].forEach(function (t, k) { var e = label('<code>' + t + '</code>', Math.max(r.x[k], free), r.floor + 10, 'faint'); free = e.offsetLeft + e.offsetWidth + 10; });
  if (!lit || !lit.length) return;
  for (; p > 1; p--) { per = Math.floor(b.w / p); if (Math.ceil(lit.length / per) * p <= b.h - low - (b.h < 400 ? 66 : 90)) break; }
  lit.forEach(function (i, k) { F.put(i, b.x + (k % per) * p, b.y + 28 + Math.floor(k / per) * p, p > 2 ? p - Math.max(1, Math.round(p * 0.14)) : p, col.accent, 1); });
  label('<b>' + num(lit.length) + '</b> ' + say(litSay), b.x, b.y);
};

/* ═══ Every record in one block, with words written in it. write() gives the words and sizes the host. ═══ */
var block = null;
function write(text, tall) {
  lines = text; W = host.clientWidth; D = density();
  var p = Math.max(1, Math.round(Math.sqrt(W * tall / N) * D) / D), across = Math.floor(W / p), down = Math.ceil(N / across), fine = 4, on = [];
  var ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), px; ctx.canvas.width = across * fine; ctx.canvas.height = down * fine;
  var font = function (z) { ctx.font = '700 ' + z + 'px ' + SANS; }; font(100);
  var widest = lines.reduce(function (m, t) { return Math.max(m, ctx.measureText(t).width); }, 1), z = Math.min(across * fine * 0.955 / widest * 100, down * fine * 0.9 / lines.length);
  font(z); ctx.textBaseline = 'alphabetic'; ctx.textAlign = lines.length > 1 ? 'left' : 'center';
  lines.forEach(function (t, k) { ctx.fillText(t, lines.length > 1 ? across * fine * 0.02 : across * fine / 2, down * fine / 2 + (k - (lines.length - 1) / 2) * z * 1.06 + z * 0.29); });
  px = ctx.getImageData(0, 0, across * fine, down * fine).data;
  for (var k = 0; k < N; k++) {                                           // a square is lit when the letter covers half of it
    var cx = k % across, cy = Math.floor(k / across), sum = 0;
    for (var a = 0; a < fine; a++) for (var c = 0; c < fine; c++) sum += px[((cy * fine + a) * across * fine + cx * fine + c) * 4 + 3];
    on[k] = sum > fine * fine * 128;
  }
  block = { p: p, across: across, down: down, on: on }; host.style.height = down * p + 'px'; size(); if (!now) scatter();
}
scene.block = function () { fill(''); };
scene.written = function () { fill('ink'); };
scene.lit = function () { fill('accent'); };
function fill(colour) {
  var g = block, s = g.p > 2 ? g.p - 1 : g.p > 1 ? g.p - 0.5 : g.p;
  for (var i = 0; i < N; i++) {
    var on = colour && g.on[i];
    F.put(i, (i % g.across) * g.p, Math.floor(i / g.across) * g.p, s, on ? col[colour] : col.ink3, on ? 1 : col.quiet * (0.55 + noise(i) * 0.4));
  }
}

/* ═══ Going from one scene to another ═══ */
var TIME = { heaps: 1100, sift: 950, route: 1300, cutoff: 260, trace: 420, pick: 700, block: 1000, written: 240, lit: 160 };
var FALLS = [0, 150, 750, 1350, 1950];                                    // when each kind of wrong reading drops
var WAIT = {
  heaps: function (i) { return noise(i) * 700; },
  read: function (i) { return i < S.n ? S.second[i] * 0.22 + noise(i) * 160 : 0; },
  sift: function (i) { return i < S.n && S.why[i] ? FALLS[S.why[i]] + noise(i) * 420 : 0; },
  map: function (i) { return noise(i) * 420; },
  loans: function (i) { return noise(i) * (i >= LOANS && i < COURSES ? 420 : 160); },
  answers: function (i) { return noise(i) * 280; },
  risk: function (i) { return noise(i) * 280; },
  verdicts: function (i) { return i < S.n ? noise(i) * 380 : 0; },
  honest: function (i) { return noise(i) * 280; },
  reach: function (i) { return noise(i) * 420; },
  graph: function (i) { return i >= COURSES ? C.depth[i - COURSES] * 55 + noise(i) * 140 : 0; },
  pick: function (i) { return noise(i) * 400; },
  block: function (i) { return noise(i) * 500; },
  written: function (i) { return (i % block.across) / block.across * 900; },
  lit: function (i) { return (i % block.across) / block.across * 420; }
};
function show(id, still) {
  var from = now, again = from === id, onMap = id === 'map' || id === 'route'; still = still || calm.matches;
  now = id; col = readColours(); host.dataset.scene = id; labels.textContent = ''; labels.classList.toggle('now', again || still); fresh = still || !again;
  tip.hidden = ring.hidden = grip.hidden = true; covers(-1); F.fall.fill(0); F.onframe = F.busy = null;
  [under, over].forEach(function (c) { c.setTransform(U, 0, 0, U, 0, 0); c.clearRect(0, 0, W, H); });
  camFrom = !again && onMap && (from === 'map' || from === 'route') ? camera(from) : null;
  over.canvas.hidden = id !== 'route'; labels.style.setProperty('--late', camFrom ? '1080ms' : '420ms');     // street names wait for the map to stop
  scene[id]();
  if (onMap) {
    var began = performance.now(), hold = camFrom ? 1200 : 700, a = camFrom, b = camera(id);
    var frame = function (e, t) {
      var cam = a ? { k: a.k + (b.k - a.k) * e, x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e } : b;
      drawMap(cam, a, b, e, id === 'route' ? Math.max(0, Math.min(3, (t - began - hold) / 1000)) : 0);
    };
    F.onframe = frame; if (id === 'route' && !still) F.busy = function (t) { return t - began < hold + 3050; };
    if (still) frame(1, Infinity); else frame(0, began);
  }
  if (!again) { under.canvas.classList.remove('in'); if (!camFrom && !still) { void under.canvas.offsetWidth; under.canvas.classList.add('in'); } }
  if (still) F.jump(); else F.go(TIME[id] || 900, camFrom || again ? null : WAIT[id]);
  if (!again) emit('scene', id);
  prepare({ sift: 'map', map: 'route' }[id]);
}
/* Draw the next view's side streets while nothing is moving, so arriving there doesn't drop a frame */
function prepare(name) {
  if (!name || !M) return;
  (function later() { setTimeout(function () { if (cams[name] && cams[name].side) return; if (performance.now() < F.end + 100) later(); else idle(function () { if (now) { col = readColours(); sideStreets(camera(name)); } }); }, 400); }());
}

/* ── Pointing at a square says what it is. A mouse gets the words right beside it. When a finger did it, or the page by
   itself, the words stay off the opening's bars: under them where the page is narrow, else above them with a line down. ── */
var covered = -1; function covers(k) { if (k !== covered) emit('covers', covered = k); }       // which box has the words lying over its end labels
function point(i, clear) {
  if (i < 0) { tip.hidden = ring.hidden = true; covers(-1); return; }
  var t = R.tell(i), z = Math.max(9, F.s[i] + 6), title, w, h, x, y, b, best, kind = i < LOANS ? 0 : i < COURSES ? 1 : 2; if (now === 'reach') t[1] = reach[i - COURSES] ? Site.many(reach[i - COURSES], '{n} other course leads back to it.', '{n} other courses lead back to it.') : say('No other courses lead back to it.');
  tip.textContent = ''; title = add(tip, 'b'); title.textContent = t[0]; if (t[2]) add(title, 'i').textContent = ' ' + t[2]; add(tip, 'span').textContent = t[1];
  tip.style.visibility = 'hidden'; tip.hidden = ring.hidden = false;
  ring.style.cssText = 'width:' + z + 'px;height:' + z + 'px;transform:translate(' + (F.x[i] - z / 2) + 'px,' + (F.y[i] - z / 2) + 'px)';
  w = tip.offsetWidth; h = tip.offsetHeight; x = inside(F.x[i] - w / 2); y = F.y[i] - h - 14;
  function inside(x) { return Math.max(12, Math.min(W - w - 12, x)); }
  function bars(x) { for (var k = 0, top = F.y[i]; k < N; k++) if (F.x[k] > x - 6 && F.x[k] < x + w + 6 && F.y[k] < top && F.y[k] >= b.y) top = F.y[k]; return top; }
  if (clear && now === 'heaps') {
    b = o.boxes()[kind];
    if (!wide) y = b.y + b.h + 8;
    else {                                                                // over the square, or to the side of it where the bars are lower
      best = bars(x); [F.x[i] - 16, F.x[i] - w + 16].map(inside).forEach(function (side) { var top = bars(side); if (top > best + 14) { best = top; x = side; } });
      y = Math.max(b.y - 6, Math.min(y, best - h - 12));
    }
  } else if (y < (o.top || 0) + 6 && !o.loose) y = F.y[i] + 16;
  covers(clear && !wide && now === 'heaps' ? kind : -1);
  x = Math.round(x); y = Math.round(y); tip.style.setProperty('--line', Math.max(0, clear && wide ? Math.round(F.y[i] - z / 2) - y - h : 0) + 'px'); tip.style.setProperty('--at', Math.round(F.x[i] - x) + 'px');
  tip.style.transform = 'translate(' + x + 'px,' + y + 'px)'; tip.style.visibility = '';                       // measured first, shown once it's in place
}
function where(e) { var r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
host.addEventListener('pointermove', function (e) {
  var p = where(e);
  if (dragging) { setCut(cutAt(p[0])); return; }
  if (e.pointerType === 'touch' || !now) return;
  var i = e.target.closest('a') ? -1 : F.near(p[0], p[1], 12);
  if (i >= 0) emit('pointed'); point(i);
});
host.addEventListener('pointerleave', function () { point(-1); });
host.addEventListener('click', function (e) { if (!matchMedia('(hover: none)').matches || !now || e.target.closest('a')) return; var p = where(e); emit('pointed'); point(F.near(p[0], p[1], 22), true); });

/* ── The cutoff, by dragging the line itself ── */
function setCut(k) { if (k !== cut) { cut = k; if (now === 'cutoff') show('cutoff'); else emit('cutoff', outcomes[cut]); } }
host.addEventListener('pointerdown', function (e) {
  var p = where(e); if (now !== 'cutoff' || e.target.closest('a') || p[0] < area().x - 10) return;
  host.setPointerCapture(e.pointerId); dragging = true; setCut(cutAt(p[0]));
});
['pointerup', 'pointercancel'].forEach(function (n) { host.addEventListener(n, function () { dragging = false; }); });

/* ── Start: loose squares everywhere ── */
function scatter() {
  for (var i = 0; i < N; i++) {
    F.x[i] = noise(i) * W; F.y[i] = noise(i + 0.5) * H; F.s[i] = 2;
    F.c[i * 4] = col.ink3[0]; F.c[i * 4 + 1] = col.ink3[1]; F.c[i * 4 + 2] = col.ink3[2]; F.c[i * 4 + 3] = 0.5;
  }
  F.paint();
}
col = readColours(); size(); scatter();
new ResizeObserver(function () {
  if (host.clientWidth === W && host.clientHeight === H && density() === D) return;
  emit('resize'); size(); if (now) show(now, true); else F.paint();
}).observe(host);

var stage = {
  field: F, records: R, show: show, point: point, write: write, outcomes: outcomes, falls: FALLS,
  scene: function () { return now; },
  redraw: function () { cams = {}; if (now) show(now, true); },
  cutoff: function (step) { if (step === undefined) return cut; setCut(Math.max(1, Math.min(STEPS - 1, step))); },
  trace: function (k) { if (k === undefined) return course; if (k >= 0 && k !== course) { course = k; if (now === 'trace') show('trace'); } },
  /* every square falls off the page, and then they come back */
  drop: function () {
    if (!now || calm.matches) return;
    var was = now; col = readColours(); labels.textContent = ''; tip.hidden = ring.hidden = grip.hidden = over.canvas.hidden = true; F.onframe = F.busy = null; under.clearRect(0, 0, W, H);
    for (var i = 0; i < N; i++) { F.x1[i] = F.x[i]; F.y1[i] = H + 20 + noise(i) * 200; F.s1[i] = F.s[i]; for (var k = i * 4; k < i * 4 + 4; k++) F.c1[k] = F.c[k]; }
    F.fall.fill(1); F.go(1100, function (i) { return noise(i + 0.3) * 600; });
    setTimeout(function () { if (now === was) { now = null; show(was); } }, 2400);
  },
  /* loose, and back into place */
  showing: function () { var r = host.getBoundingClientRect(); return !!now && r.bottom > innerHeight * 0.3 && r.top < innerHeight * 0.7; },
  light: function (ids, what) { lit = ids && ids.filter(function (i) { return i >= 0 && i < N; }); litSay = what || 'selected'; if (now === 'pick') show('pick'); },
  on: function (name, f) { (heard[name] = heard[name] || []).push(f); return stage; }
};
stages.push(stage);
host.stage = stage;
return stage;
}

/* The home page and the project pages both have a column of text on the left, and charts take the rest */
function gutter(W) { return Math.max(20, W * 0.045); }
Stage.gutter = gutter;
Stage.beside = function (W, H) {
  var g = gutter(W), x = Math.max(g + Math.min(W * 0.31, Math.max(400, W * 0.25)) + 68, W * 0.37);
  return { x: x, y: 108, w: W - x - g, h: H - 160 };
};

Stage.noise = noise; Stage.num = num; Stage.colours = readColours; Stage.css = css; Stage.calm = calm;
window.Stage = Stage;
}());
