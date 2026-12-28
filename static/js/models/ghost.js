/* models/ghost.js — the ghost hunting simulation, played as the ghost.
   Willow House at night, with the 13 rooms, their doors, the 24 kinds of ghost and every number from the C project. In C
   the ghost and each hunter are threads that sleep, act and sleep again. Here each one does the same and asks for the same
   locks in the same order. Only the pace is slower, so it can be followed.

   The house is drawn by scripts/art/house.py and arrives as house.js. The light is worked out for every pixel of it.
   <div class="model" data-model="ghost" data-locks> shows who holds which room, and can switch the lock order off. */
(function () {
'use strict';

var rnd = Models.rnd, pick = Models.pick, clamp = Models.clamp, calm = Models.calm, say = Site.say;
var LIMIT = 15;                                                           // too scared, or too bored, in defs.h
var NAMES = ['Ari', 'Bo', 'Cy', 'Dee'];
var CLUES = ['an electric field', 'floating orbs', 'a radio voice', 'a cold spot', 'handprints', 'writing', 'an infrared shape'];
var TOOLS = ['EMF reader', 'orb camera', 'radio', 'thermometer', 'UV light', 'notebook', 'infrared camera'];
/* the rooms in the middle of a sentence, in the order they have in house.js */
var THE = ['the van', 'the hallway', 'the master bedroom', 'the boy\u2019s bedroom', 'the bathroom', 'the basement', 'the basement hallway', 'the right storage room', 'the left storage room', 'the kitchen', 'the living room', 'the garage', 'the utility room'];
var KINDS = { Poltergeist: [4, 3, 5], Mimic: [4, 3, 2], Hantu: [4, 3, 1], Jinn: [4, 3, 0], Phantom: [4, 6, 2], Banshee: [4, 6, 1], Goryo: [4, 6, 0], Bully: [4, 5, 2], Myling: [4, 5, 0], Obake: [4, 1, 0], Yurei: [3, 6, 1], Oni: [3, 6, 0],
  Moroi: [3, 5, 2], Revenant: [3, 5, 1], Shade: [3, 5, 0], Onryo: [3, 2, 1], Twin: [3, 2, 0], Deogen: [6, 5, 2], Thaye: [6, 5, 1], Yokai: [6, 2, 1], Wraith: [6, 2, 0], Raiju: [6, 1, 0], Mare: [5, 2, 1], Spirit: [5, 2, 0] };

/* ── The small pictures ── */
var ICONS = [
  '...##..|..##...|.####..|...##..|..##...|.##....|.#.....', '.##....|#..#...|#..#.#.|.##.#.#|.....#.|..#....|.......', '####...|....#..|##...#.|..#..#.|...#..#|##.#..#|##.#..#', '...#...|.#.#.#.|..###..|#######|..###..|.#.#.#.|...#...',
  '..#.#..|#.#.#..|#.#.#.#|#.###.#|.#####.|.####..|..###..', '.....##|....###|...###.|..###..|.###...|.##....|#......', '#.#.#.#|.......|#.#.#.#|.......|#.#.#.#|.......|#.#.#.#'
].map(function (s) { return s.split('|'); });
/* C cap, c its peak, H hair, S skin, k eyes, J jacket, j its shadow, G pack, L torch, P trousers, B boots */
var BODY = {
  down: ['..CCCC..|.CCCCCC.|.cccccc.|.SkSSkS.|.SSSSSS.|..jJJj..|.JJJJJJ.|SJJJJJJL|SjJJJJjL', '..PPPP..|..P..P..|.BB..BB.', '..PPPP..|..P..BB.|.BB.....', '..PPPP..|.BB..P..|.....BB.'],
  up: ['..CCCC..|.CCCCCC.|.CCCCCC.|.HHHHHH.|..HHHH..|..JJJJ..|.JGGGGJ.|JJGGGGJJ|SjGGGGjS', '..PPPP..|..P..P..|.BB..BB.', '..PPPP..|..P..BB.|.BB.....', '..PPPP..|.BB..P..|.....BB.'],
  side: ['..CCCC..|.CCCCCC.|.CCCCccc|.HHSkS..|.HHSSS..|..JJJ...|.GJJJJ..|.GJJJSSL|.GjJJj..', '..PPP...|..P.P...|..BBBB..', '..PPPP..|.PP..P..|BB...BB.', '..PPP...|...PP...|..BBB...']
};
var COATS = [['#d5584b', '#9e372e'], ['#e3b445', '#a97c22'], ['#5da768', '#3a7547'], ['#a681d8', '#6f4fa3']], SKINS = ['#c98f68', '#f0c7a0', '#8a5a3c', '#e2ac7d'], HAIRS = ['#33241b', '#6b4527', '#1f1a1c', '#8c5a2c'];
/* W light, w shade, k eyes */
var GHOST = {
  calm: '....WWWWW....|...WWWWWWW...|..WWWWWWWWw..|..WWkWWWkWw..|..WWkWWWkWw..|..WWWWWWWWw..|.WWWWWWWWWww.|.WWWWWWWWWww.|.WWWWWWWWWww.',
  loud: '....WWWWW....|...WWWWWWW...|..WWWWWWWWw..|..WkkWWWkkw..|W.WkkWWWkkw.w|WWWWWWWWWWwww|WWWWWkkkWWwww|.WWWWkkkWWww.|.WWWWkkkWWww.',
  tired: '....WWWWW....|...WWWWWWW...|..WWWWWWWWw..|..WWWWWWWWw..|..WkkWWWkkw..|..WWWWWWWWw..|.WWWWWkWWWww.|.WWWWWWWWWww.|.WWWWWWWWWww.',
  hem: ['.WWWWWWWWWww.|.WWWWWWWWWww.|.WWW.WWW.www.|..WW..WW..w..|..W...W...w..', '.WWWWWWWWWww.|.WWWWWWWWWww.|.WW.WWWW.www.|.WW..WWW..ww.|..W...W...w..', '.WWWWWWWWWww.|.WWWWWWWWWww.|.WWWW.WWWwww.|..WWW..WW.ww.|...W...W...w.']
};
var LOCK = '..###..|.#...#.|.#...#.|#######|###.###|###.###|#######'.split('|');
function hex(s) { return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]; }
function rows(s) { return s.split('|'); }

/* ── The house, unpacked once for every copy on the page ── */
var house;
function unpack(h) {
  var W = h.w, H = h.h, n = W * H, i, k = 0, code = {}, seen = {}, count = 0, order = [];
  var out = { w: W, h: H, rooms: h.rooms, doors: h.doors, red: new Uint8Array(n), green: new Uint8Array(n), blue: new Uint8Array(n), base: new Uint8Array(n), from: new Uint16Array(n), stops: new Uint8Array(n), wall: new Uint8Array(n), own: new Uint8Array(n), things: h.things };
  h.owner.split(' ').forEach(function (r) { r = r.split('*'); for (var c = +(r[1] || 1); c--;) out.own[k++] = +r[0]; });
  for (i = 35; i < 127; i++) if (i !== 92 && i !== 39) order.push(String.fromCharCode(i));                  // the same letters, in the same order, as house.py
  for (i = 0x100; i < 0x400; i++) order.push(String.fromCharCode(i));
  for (i = 0; i < h.shades.length / 6; i++) code[order[i]] = hex('#' + h.shades.substr(i * 6, 6));
  for (i = 0; i < n; i++) {
    var c = code[h.art[i]], t = h.things[out.own[i]], kind = t[0], y = i / W | 0, x = i % W;
    out.red[i] = c[0]; out.green[i] = c[1]; out.blue[i] = c[2];
    var flat = kind === 'floor', built = /^(top|face|window|glass|picture|mirror|pipes|coats|cupboard|tools|panel|lamp|porch|rail)$/.test(kind);
    out.wall[i] = built ? 1 : 0;
    out.stops[i] = flat ? 0 : kind === 'top' ? 2 : built ? 2 : y > t[1] - (t[2] === 2 ? 5 : 9) ? t[2] : 0;   // a tall cupboard only stands on its lowest rows
    out.base[i] = flat || built ? 0 : t[1];
    out.from[i] = (kind === 'top' || flat ? y : t[2] === 2 || built ? Math.min(H - 1, t[1] + 1) : y) * W + x;   // where a pixel takes its light from: the floor in front of it
  }
  out.near = h.rooms.map(function (_, r) { return h.doors.filter(function (d) { return d[0] === r || d[1] === r; }).map(function (d) { return d[0] === r ? d[1] : d[0]; }); });
  function solid(x, y) { var j = y * W + x, t = h.things[out.own[j]]; return out.wall[j] || (t[2] && y > t[1] - 5); }
  function clear(a, b) { for (var m = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), 1) * 2, q = 0; q <= m; q++) if (solid(Math.round(a[0] + (b[0] - a[0]) * q / m), Math.round(a[1] + (b[1] - a[1]) * q / m))) return false; return true; }
  out.route = function (room, a, b) { var hub = h.rooms[room][4]; return !hub || clear([Math.round(a[0]), Math.round(a[1])], b) ? [b] : hub[0] === null ? [[a[0], hub[1]], [b[0], hub[1]], b] : [hub, b]; };
  out.toward = function (a, b) {                                         // the next room on the shortest way
    var q = [[a]], been = {}; been[a] = 1;
    while (q.length) { var p = q.shift(), l = p[p.length - 1]; if (l === b) return p[1]; out.near[l].forEach(function (r) { if (!been[r]) { been[r] = 1; q.push(p.concat(r)); } }); }
  };
  out.van = { rows: h.van, col: {} }; Object.keys(h.vanColours).forEach(function (k) { out.van.col[k] = hex(h.vanColours[k]); });
  return out;
}

Models.add('ghost', { label: 'A house at night, seen from above. Four hunters with torches look for clues in 13 rooms, and you are the ghost.', make: function (m, ui) {
  var locks = m.root.hasAttribute('data-locks'), playing = false, lights = 0, bright = false, ordered = true, T = 0;
  var ghost, hunters, all = [], rooms, kind, file, solved, over, goal, van, waits, taken, stuck, puffs, hover = -1;
  var world, S = 1, D = 1, ox = 0, oy = 0;                                // art pixel size, and where the house starts

  /* ── The rules ── */
  function being(o) { return Object.assign({ at: 0, x: 0, y: 0, look: 0, face: 'down', flip: false, path: [], speed: 34, then: null, sleep: 0, holds: [], wants: -1, bored: 0, fear: 0, out: '', gone: false, foot: 0, seed: Math.random() * 9 }, o); }
  function fresh() {
    kind = pick(Object.keys(KINDS)); file = []; solved = false; over = null; goal = -1; waits = taken = 0; stuck = null; puffs = [];
    rooms = house.rooms.map(function () { return { by: null, queue: [], clues: {} }; });
    ghost = being({ ghost: true, at: 1 + rnd(12), speed: 50 }); var g = house.rooms[ghost.at][2][0]; ghost.x = g[0]; ghost.y = g[1]; rest(ghost, 1.2);
    hunters = NAMES.map(function (name, i) { var p = house.rooms[0][2][i]; return being({ name: name, id: i, x: p[0], y: p[1], tool: i, crumbs: [], back: false, hidden: 1.1 + i * 0.22, look: -1.6 }); });
    hunters.forEach(function (h) { rest(h, h.hidden + 0.5 + Math.random() * 0.4); });
    all = [ghost].concat(hunters); van = { x: -46, v: 0, leaving: false };
    if (calm.matches) { van.x = 0; hunters.forEach(function (h) { h.hidden = 0; }); }
  }
  function rest(t, s, then) { t.sleep = s; t.then = then || function () { act(t); }; }
  function go(t, path, then) { t.path = path; t.then = then; }
  function pause() { return 0.38 + Math.random() * 0.26; }
  function door(a, b) { return house.doors.find(function (d) { return (d[0] === a && d[1] === b) || (d[0] === b && d[1] === a); }); }
  function company(r) { return hunters.filter(function (h) { return !h.out && h.at === r && !h.hidden; }); }
  function spot(r, t) { var free = house.rooms[r][2].filter(function (p) { return all.every(function (o) { return o === t || o.gone || o.at !== r || Math.abs(o.x - p[0]) + Math.abs(o.y - p[1]) > 7; }); }); return pick(free.length ? free : house.rooms[r][2]); }

  /* a room's semaphore. Whoever comes while it is taken waits in line. */
  function take(t, r, then) {
    if (!rooms[r].by) { rooms[r].by = t; t.holds.push(r); t.wants = -1; taken++; then(); return; }
    t.wants = r; waits++; rooms[r].queue.push([t, then]); look();
  }
  function free(t) {
    var held = t.holds; t.holds = [];
    held.forEach(function (r) { rooms[r].by = null; });
    held.forEach(function (r) { var next = !rooms[r].by && rooms[r].queue.shift(); if (next) take(next[0], r, next[1]); });
  }
  function look() {                                                       // is somebody waiting for somebody who waits for them?
    all.forEach(function (t) { var chain = [t], o = t; while (o && o.wants >= 0 && chain.length < 7) { o = rooms[o.wants].by; if (o === t) { stuck = stuck || { t: T, text: chain.map(function (t) { return say('{who} holds {room} and waits for {other}.', { who: t.ghost ? say('The ghost') : t.name, room: say(THE[t.holds[0]]), other: say(THE[t.wants]) }); }).join(' ') }; return; } if (chain.indexOf(o) >= 0) return; chain.push(o); } });
  }
  function move(t, to, done) {
    var from = t.at, d = door(from, to), mine = d[0] === from ? d[2] : d[3], theirs = d[0] === from ? d[3] : d[2];
    go(t, house.route(from, [t.x, t.y], mine), function () {
      take(t, ordered ? Math.min(from, to) : from, function () {          // lowest room first, the same order for everyone
        rest(t, locks ? 0.3 : 0.06, function () { take(t, ordered ? Math.max(from, to) : to, function () {
          t.at = to; go(t, [d[4], theirs], function () { free(t); (done || function () { go(t, house.route(to, [t.x, t.y], spot(to, t)), function () { rest(t, pause()); }); })(); });
        }); });
      });
    });
  }

  function act(t) { if (over) return; if (t.ghost) haunt(t); else hunt(t); }
  function haunt(g) {
    var near = company(g.at).length, a;
    if (playing && goal >= 0 && goal !== g.at) {
      if (near) g.bored = 0; else if (++g.bored >= LIMIT) return bored(g);
      return move(g, house.toward(g.at, goal), goal === house.toward(g.at, goal) ? null : function () { act(g); });
    }
    goal = -1;
    if (near) { g.bored = 0; if (rnd(2)) leave(g); }
    else {
      if (++g.bored >= LIMIT) return bored(g);
      a = rnd(3); if (!a) leave(g); else if (a === 2 && !playing) return move(g, pick(house.near[g.at]));
    }
    rest(g, pause() + 0.2);
  }
  function bored(g) { g.out = 'bored'; g.gone = true; puff(g.x, g.y - 8); if (playing) end(false, 'You got bored and left.', 'Nobody came near you for a while. Go and find them next time.'); }
  function leave(g) {                                                     // one of its three kinds of evidence, at random
    var i = rnd(3), r = rooms[g.at], c = KINDS[kind][i]; if (r.clues[c]) return;
    var p = house.rooms[g.at][3][i]; r.clues[c] = { x: p[0], y: p[1], t: T };
  }
  function hunt(h) {
    if (!ghost.gone && ghost.at === h.at) { h.fear++; h.bored = 0; h.fright = T; } else h.bored++;
    if (h.fear >= LIMIT) return quit(h, 'scared');
    if (h.bored >= LIMIT) return quit(h, 'bored');
    if (h.at === 0) {
      h.crumbs = []; h.back = false; if (solved) return quit(h, 'solved');
      var old = h.tool; while (h.tool === old) h.tool = rnd(7);
      h.crumbs.push(0); return move(h, house.near[0][0]);
    }
    if (h.back) return move(h, h.crumbs.length ? h.crumbs.pop() : pick(house.near[h.at]));
    if (rnd(2)) return collect(h);
    h.crumbs.push(h.at); move(h, pick(house.near[h.at]));
  }
  function collect(h) {
    var c = rooms[h.at].clues[h.tool];
    if (!c) { if (rnd(100) < 10) h.back = true; h.seek = T + 0.7; return rest(h, 0.7); }
    go(h, house.route(h.at, [h.x, h.y], [c.x, c.y]), function () {
      if (rooms[h.at].clues[h.tool] !== c) return rest(h, pause());       // somebody else was faster
      delete rooms[h.at].clues[h.tool]; puffs.push({ x: c.x, y: c.y, t: T, icon: h.tool }); h.found = T;
      if (file.indexOf(h.tool) < 0) file.push(h.tool); if (file.length >= 3) solved = true;
      h.back = true; h.bored = 0; rest(h, 0.7);
    });
  }
  /* their thread ends here. What follows is only the walk back to the van. */
  function quit(h, why) {
    h.out = why; if (why === 'solved') return end(false, say('They worked out that you\u2019re {kind}.', { kind: an(kind) }), 'Three clues were enough. Keep them away from what you leave behind.');
    h.speed = why === 'scared' ? 84 : 30; var path = [], r = h.at, p = [h.x, h.y];
    while (r !== 0) { var n = house.toward(r, 0), d = door(r, n), a = d[0] === r ? d[2] : d[3], b = d[0] === r ? d[3] : d[2]; path = path.concat(house.route(r, p, a), [d[4], b]); p = b; r = n; }
    go(h, path.concat([[37, 95]]), function () { h.gone = true; if (hunters.every(function (o) { return o.gone; })) end(true, 'They all gave up. The house is yours.', say('{scared} ran away scared and {bored} got bored.', { scared: count('scared'), bored: count('bored') })); });
  }
  function count(why) { return hunters.filter(function (h) { return h.out === why; }).length; }
  function an(k) { return Site.french ? say(k) : (/^[AEIOU]/.test(k) ? 'an ' : 'a ') + k; }       // the French ones come with their article
  function end(win, title, text) { over = { win: win, title: say(title), text: say(text), t: T }; van.leaving = win; }
  function puff(x, y) { puffs.push({ x: x, y: y, t: T }); }

  function update(dt) {
    T += dt; lights += ((bright || (over && !over.win && !ghost.gone) ? 1 : 0) - lights) * Math.min(1, dt * 7);
    if (van.leaving) { if (T - over.t > 0.7) { van.v -= dt * 46; van.x += van.v * dt; } } else if (van.x < 0) van.x = Math.min(0, van.x + dt * Math.max(8, -van.x * 3.4));
    if (over && !(over.win === false && hunters.some(function (h) { return h.path.length && h.out; }))) { if (!playing && T - over.t > 5) fresh(); return; }
    if (stuck && T - stuck.t > 16) return fresh();
    all.forEach(function (t) {
      if (t.gone) return;
      if (t.hidden) { t.hidden = Math.max(0, t.hidden - dt); }
      var want = t.look, p = t.path[0];
      if (p) {
        var dx = p[0] - t.x, dy = p[1] - t.y, l = Math.hypot(dx, dy), s = t.speed * dt * (t.back && !t.out ? 1.3 : 1) * (t.ghost && playing ? 1.35 : 1);
        if (l > 0.5) { want = Math.atan2(dy, dx); if (Math.abs(dx) > Math.abs(dy) * 0.8) { t.face = 'side'; t.flip = dx < 0; } else t.face = dy > 0 ? 'down' : 'up'; }
        t.foot += s; if (s >= l) { t.x = p[0]; t.y = p[1]; t.path.shift(); if (!t.path.length) { var f = t.then; t.then = null; if (f) f(); } } else { t.x += dx / l * s; t.y += dy / l * s; }
      } else {
        t.foot = 0;
        if (t.wants < 0 && t.sleep > 0) { t.sleep -= dt; if (t.sleep <= 0) { var g = t.then; t.then = null; if (g) g(); } }
        if (!t.ghost) want = !ghost.gone && ghost.at === t.at ? Math.atan2(ghost.y - t.y, ghost.x - t.x) : t.look + Math.cos(T * 2.1 + t.seed) * dt * 2.2;
      }
      var turn = Math.atan2(Math.sin(want - t.look), Math.cos(want - t.look)); t.look += turn * Math.min(1, dt * 9);
      if (!p && !t.ghost) { var a = Math.atan2(Math.sin(t.look), Math.cos(t.look)); if (Math.abs(a) < 0.8 || Math.abs(a) > 2.35) { t.face = 'side'; t.flip = Math.abs(a) > 1.57; } else t.face = a > 0 ? 'down' : 'up'; }
    });
  }

  /* ── The light ── */
  function build(W, H) {
    var d = m.d, s = Math.max(1, Math.floor(Math.min(W * d / house.w, H * d / house.h))), w = Math.ceil(W * d / s), h = Math.ceil(H * d / s), n = w * h, x, y, i, j;
    if (world && world.w === w && world.h === h && S === s) return;
    S = s; D = d; ox = Math.floor((w - house.w) / 2); oy = Math.floor((h - house.h) / 2);
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var c = cv.getContext('2d');
    world = { w: w, h: h, cv: cv, c: c, image: c.createImageData(w, h), r: new Uint8Array(n), g: new Uint8Array(n), b: new Uint8Array(n), base: new Int16Array(n), from: new Uint32Array(n), stops: new Uint8Array(n), night: new Float32Array(n), shine: new Uint8Array(n), warm: new Float32Array(n), cool: new Float32Array(n), soft: new Float32Array(n), moon: new Float32Array(n) };
    var hash = function (a, b, k) { var v = Math.imul(a + 900, 374761393) + Math.imul(b + 900, 668265263) + k * 1013; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) & 0xffff) / 65535; };
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x; var a = x - ox, b = y - oy, inside = a >= 0 && b >= 0 && a < house.w && b < house.h;
      world.from[i] = i; world.night[i] = 1;
      if (inside) {
        j = b * house.w + a; world.r[i] = house.red[j]; world.g[i] = house.green[j]; world.b[i] = house.blue[j]; world.stops[i] = house.stops[j]; world.base[i] = house.base[j] ? house.base[j] + oy : 0;
        world.from[i] = ((house.from[j] / house.w | 0) + oy) * w + house.from[j] % house.w + ox; world.shine[i] = ['glass', 'screen', 'static', 'fire', 'porch'].indexOf(house.things[house.own[j]][0]) + 1;
      } else {                                                            // the garden, darker the further out, with the driveway running through it
        var away = Math.max(-a, a - house.w + 1, -b, b - house.h + 1), drive = a < 0 && b >= 90 && b < 107, k = hash(a, b, 1), q = hash(Math.floor(a / 5), Math.floor(b / 4), 2);
        var col = drive ? (k > 0.5 ? [104, 107, 115] : [96, 99, 108]) : k > 0.9 ? [79, 122, 68] : k < 0.12 ? [60, 98, 56] : q > 0.5 ? [69, 109, 61] : [65, 103, 58];
        world.r[i] = col[0]; world.g[i] = col[1]; world.b[i] = col[2]; world.night[i] = clamp(1.02 - away / 46, 0.2, 1);
      }
    }
    house.things.forEach(function (t, id) {                               // moonlight on the floor under each window
      if (t[0] !== 'glass') return; var x0 = 1e9, x1 = 0, k;
      for (k = 0; k < house.own.length; k++) if (house.own[k] === id) { x0 = Math.min(x0, k % house.w); x1 = Math.max(x1, k % house.w); }
      for (var row = 0; row < 15; row++) for (k = x0; k <= x1; k++) { var px = k + Math.round(row * 0.55), py = 13 + row; if (house.own[py * house.w + px] !== undefined && !house.wall[py * house.w + px]) world.moon[(py + oy) * w + px + ox] = 0.26 * (1 - row / 22); }
    });
  }
  /* a torch: rays that stop at walls and tall things, and lose half their light over a table */
  function torch(x, y, dir, wide, reach, power) {
    var w = world.w, h = world.h, warm = world.warm, stops = world.stops, n = Math.ceil(wide * reach * 1.5), i, r, a, edge, cx, cy, px, py, k, v, left;
    for (i = -n; i <= n; i++) {
      a = i / n; edge = 1 - Math.pow(Math.abs(a), 3) * 0.75; cx = Math.cos(dir + a * wide); cy = Math.sin(dir + a * wide); left = 1;
      for (r = 3; r < reach; r++) {
        px = x + cx * r | 0; py = y + cy * r | 0; if (px < 0 || py < 0 || px >= w || py >= h) break;
        k = py * w + px; if (stops[k] === 2) break; if (stops[k] === 1) left *= 0.94;
        v = power * edge * left * (1 - (r / reach) * (r / reach)); if (v > warm[k]) warm[k] = v;
      }
    }
  }
  function pool(buf, x, y, r, power, room) {
    var w = world.w, h = world.h, q = room === undefined ? null : house.rooms[room][1], x0 = Math.max(0, x - r | 0), x1 = Math.min(w - 1, x + r | 0), y0 = Math.max(0, y - r | 0), y1 = Math.min(h - 1, y + r | 0), i, j, v;
    if (q) { x0 = Math.max(x0, (room ? q[0] : 0) + ox); x1 = Math.min(x1, q[2] + ox); y0 = Math.max(y0, q[1] + oy); y1 = Math.min(y1, q[3] + oy); }
    for (j = y0; j <= y1; j++) for (i = x0; i <= x1; i++) { v = 1 - ((i - x) * (i - x) + (j - y) * (j - y)) / (r * r); if (v > 0) { v *= power; if (v > buf[j * w + i]) buf[j * w + i] = v; } }
  }
  function blur() {
    var a = world.warm, b = world.soft, w = world.w, n = a.length, i;
    for (i = 1; i < n - 1; i++) b[i] = (a[i - 1] + a[i] * 2 + a[i + 1]) * 0.25;
    for (i = w; i < n - w; i++) a[i] = (b[i - w] + b[i] * 2 + b[i + w]) * 0.25;
  }
  var STEPS = 9, MESH = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (v) { return (v / 16 - 0.47) / 9; });
  function compose() {
    var W = world, d = W.image.data, w = W.w, n = d.length / 4, i, j, k, a, c, r, g, b, v, L = lights, flick = 0.62 + 0.3 * Math.abs(Math.sin(T * 4.3) * Math.sin(T * 1.9 + 1)), fire = 0.86 + 0.14 * Math.sin(T * 9) * Math.sin(T * 5.3), glow = [0, 0.8, 0.96, flick, fire, 1], over1 = hover >= 0 ? house.rooms[hover][1] : null, hx0, hx1, hy0, hy1;
    if (over1) { hx0 = (hover ? over1[0] : 0) + ox; hx1 = over1[2] + ox; hy0 = over1[1] - (hover ? 9 : 10) + oy; hy1 = over1[3] + oy; }
    for (i = 0, j = 0; i < n; i++, j += 4) {
      k = W.from[i]; a = W.warm[k]; c = W.cool[k] + W.moon[i]; v = W.night[i];
      if (a > 0.02) a = Math.round((a + MESH[(i % w & 3) + ((i / w & 3) << 2)]) * STEPS) / STEPS;          // light falls off in steps, like the rest of the drawing
      r = 0.17 * v + a * 1.04 + c * 0.42; g = 0.2 * v + a * 0.95 + c * 0.58; b = 0.35 * v + a * 0.76 + c * 1.02;
      if (over1 && k >= hy0 * w) { var hx = i % w, hy = i / w | 0; if (hx >= hx0 && hx <= hx1 && hy >= hy0 && hy <= hy1) { r += 0.13; g += 0.16; b += 0.24; } }
      if (L > 0.01) { v = W.night[i]; r += (v - r) * L * (r < v ? 1 : 0); g += (v * 0.98 - g) * L * (g < v ? 1 : 0); b += (v * 0.95 - b) * L * (b < v ? 1 : 0); }
      if (W.shine[i]) { v = glow[W.shine[i]]; if (r < v) r = v; if (g < v) g = v; if (b < v) b = v; }
      d[j] = W.r[i] * r; d[j + 1] = W.g[i] * g; d[j + 2] = W.b[i] * b; d[j + 3] = 255;
    }
  }

  /* ── Things that move ── */
  function dot(x, y, col, r, g, b, alpha, feet) {
    x += ox; y += oy; if (x < 0 || y < 0 || x >= world.w || y >= world.h) return;
    var i = y * world.w + x, d = world.image.data, j = i * 4; if (feet !== undefined && world.base[i] > feet + oy) return;              // behind a sofa
    alpha = alpha === undefined ? 1 : alpha; d[j] += (col[0] * r - d[j]) * alpha; d[j + 1] += (col[1] * g - d[j + 1]) * alpha; d[j + 2] += (col[2] * b - d[j + 2]) * alpha;
  }
  function stamp(art, x, y, cols, o) {
    o = o || {}; var r = o.r || 1, g = o.g || 1, b = o.b || 1, w = art[0].length;
    art.forEach(function (row, j) { for (var i = 0; i < w; i++) { var c = cols[row[o.flip ? w - 1 - i : i]]; if (c) dot(x + i, y + j, c, r, g, b, o.alpha, o.feet); } });
  }
  function lightAt(x, y, least) { var i = (Math.round(y) + oy) * world.w + Math.round(x) + ox, a = world.warm[i] || 0, c = world.cool[i] || 0, L = lights; var v = { r: 0.2 + a * 1.04 + c * 0.42, g: 0.23 + a * 0.95 + c * 0.58, b: 0.36 + a * 0.76 + c }; ['r', 'g', 'b'].forEach(function (k) { v[k] = Math.max(v[k], least, L); }); return v; }
  var WHITE = [236, 240, 250], BLUE = [122, 165, 255], INK = [14, 16, 26], coats = COATS.map(function (c, i) { return { C: hex(c[0]), c: hex(c[1]), J: hex(c[0]), j: hex(c[1]), H: hex(HAIRS[i]), S: hex(SKINS[i]), k: [28, 24, 30], G: [92, 98, 112], L: [250, 244, 214], P: [58, 66, 92], B: [38, 34, 40] }; });
  function person(h) {
    var x = Math.round(h.x), y = Math.round(h.y), moving = h.path.length > 0, f = moving ? 2 + (Math.floor(h.foot / 4) % 2) : 1, set = BODY[h.face], v = lightAt(x, y, 0.55), shake = !ghost.gone && ghost.at === h.at && !h.out ? Math.round(Math.sin(T * 34 + h.seed) * 0.62) : 0;
    v.feet = y; v.flip = h.face === 'side' && h.flip; for (var i = -3; i < 4; i++) { dot(x + i, y, INK, 1, 1, 1, 0.42, y); if (Math.abs(i) < 3) dot(x + i, y + 1, INK, 1, 1, 1, 0.3, y); }
    stamp(rows(set[0]).concat(rows(set[f])), x - 4 + shake, y - 11 - (moving && f === 3 ? 1 : 0), coats[h.id], v);
  }
  function overhead(h) {                                                  // how scared they are, and what they can pick up
    if (h.out || !h.at || h.hidden) { if (h.out === 'scared' && !h.gone) stamp(['#', '#', '#', '.', '#'], Math.round(h.x), Math.round(h.y) - 18, { '#': WHITE }); return; }
    var x = Math.round(h.x), y = Math.round(h.y) - 14, danger = KINDS[kind].indexOf(h.tool) >= 0, i, j;
    if (h.fear) { for (i = -5; i < 6; i++) for (j = 0; j < 3; j++) dot(x + i, y + j - 1, INK, 1, 1, 1, 0.85); for (i = 0; i < Math.round(h.fear / LIMIT * 9); i++) dot(x - 4 + i, y, BLUE, 1, 1, 1); y -= 4; }
    var fill = danger ? BLUE : [226, 230, 240];
    for (j = -1; j < 10; j++) for (i = -1; i < 10; i++) { var edge = i < 0 || j < 0 || i > 8 || j > 8; if (!((i <= 0 || i >= 8) && (j <= 0 || j >= 8))) dot(x - 4 + i, y - 10 + j, edge ? INK : fill, 1, 1, 1, edge ? 0.7 : 1); }
    dot(x - 1, y - 1, fill, 1, 1, 1); dot(x, y - 1, fill, 1, 1, 1); dot(x + 1, y - 1, fill, 1, 1, 1); dot(x, y, fill, 1, 1, 1);
    stamp(ICONS[h.tool], x - 3, y - 9, { '#': INK });
  }
  function spectre(g) {
    var bob = Math.round(Math.sin(T * 2.6) * 1.2), x = Math.round(g.x), y = Math.round(g.y), scare = company(g.at).length > 0 && !over, mood = scare ? 'loud' : g.bored >= 10 ? 'tired' : 'calm';
    for (var i = -4; i < 5; i++) dot(x + i, y + 1, INK, 1, 1, 1, 0.34, y);
    stamp(rows(GHOST[mood]).concat(rows(GHOST.hem[Math.floor(T * 5) % 3])), x - 6, y - 15 + bob, { W: [226, 236, 255], w: [150, 182, 250], k: [20, 26, 58] }, { alpha: 0.9, flip: g.path.length ? g.flip : false });
  }
  function clue(c, icon) {
    var up = Math.round(Math.sin(T * 2.2 + c.x) * 0.7), art = ICONS[icon];
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { stamp(art, c.x - 3 + d[0], c.y - 6 + up + d[1], { '#': INK }, { alpha: 0.5 }); });
    stamp(art, c.x - 3, c.y - 6 + up, { '#': T - c.t < 0.3 ? WHITE : BLUE });
  }

  function paintHouse() {
    var W = world; W.warm.fill(0); W.cool.fill(0);
    pool(W.warm, 47 + ox, 80 + oy, 24, 0.5, 0); pool(W.warm, 97 + ox, 90 + oy, 23, 0.42 + 0.06 * Math.sin(T * 9) * Math.sin(T * 5.3), 5); pool(W.cool, 29 + ox, 18 + oy, 15, 0.34, 3);
    pool(W.cool, 119 + ox, 17 + oy, 27, 0.2 + 0.24 * Math.abs(Math.sin(T * 4.3) * Math.sin(T * 1.9 + 1)), 10);
    if (!van.leaving && van.x > -4) pool(W.cool, 36 + ox, 97 + oy, 13, 0.34, 0);
    if (van.v < 0 || van.x < 0) torch(van.x + 2 + ox, 96 + oy, van.leaving ? Math.PI : 0, 0.32, van.leaving ? 60 : 6, 0.9);
    hunters.forEach(function (h) {
      if (h.gone || h.hidden) return; var scared = !ghost.gone && ghost.at === h.at && !h.out, on = scared ? 0.72 + 0.28 * Math.sin(T * 9 + h.seed) * Math.sin(T * 4) : 1;
      pool(W.warm, h.x + ox, h.y - 2 + oy, 9, 0.3, h.at); if (h.out === 'bored') return;
      torch(h.x + ox, h.y - 3 + oy, h.look, 0.46, 54, 0.98 * on);
    });
    blur();
    if (!ghost.gone) pool(W.cool, ghost.x + ox, ghost.y - 4 + oy, 19, 0.55);
    rooms.forEach(function (r) { Object.keys(r.clues).forEach(function (k) { pool(W.cool, r.clues[k].x + ox, r.clues[k].y - 2 + oy, 8, 0.36); }); });
    compose();
    if (locks) rooms.forEach(function (r, i) { if (r.by) frame(i, r.by.ghost ? WHITE : BLUE); });
    rooms.forEach(function (r) { Object.keys(r.clues).forEach(function (k) { clue(r.clues[k], +k); }); });
    var order = all.filter(function (t) { return !t.gone && !t.hidden; }).concat([{ van: true, y: 103 }]).sort(function (a, b) { return a.y - b.y; });
    order.forEach(function (t) { if (t.van) stamp(house.van.rows, Math.round(van.x) + 1, 82, house.van.col, lightAt(37, 104, 0.5)); else if (t.ghost) spectre(t); else person(t); });
    hunters.forEach(function (h) { if (!h.gone) overhead(h); });
    puffs = puffs.filter(function (p) { return T - p.t < 0.9; });
    puffs.forEach(function (p) { var a = (T - p.t) / 0.9; if (p.icon === undefined) for (var i = 0; i < 9; i++) dot(Math.round(p.x + Math.cos(i * 0.7) * a * 12), Math.round(p.y + Math.sin(i * 0.7) * a * 9 - a * 5), WHITE, 1, 1, 1, 1 - a); else stamp(ICONS[p.icon], p.x - 3, Math.round(p.y - 7 - a * 16), { '#': WHITE }, { alpha: 1 - a * a }); });
    W.c.putImageData(W.image, 0, 0);
  }
  function frame(i, col) {                                                // a held room, with a small padlock
    var q = house.rooms[i][1], x0 = i ? q[0] : 0, x, y; for (x = x0; x <= q[2]; x++) { dot(x, q[1], col, 1, 1, 1, 0.9); dot(x, q[3], col, 1, 1, 1, 0.9); } for (y = q[1]; y <= q[3]; y++) { dot(x0, y, col, 1, 1, 1, 0.9); dot(q[2], y, col, 1, 1, 1, 0.9); }
    for (y = 0; y < 9; y++) for (x = 0; x < 9; x++) dot(q[2] - 9 + x, q[1] + 1 + y, INK, 1, 1, 1, 0.8); stamp(LOCK, q[2] - 8, q[1] + 2, { '#': col });
  }

  /* the name of the room you point at. It sits on the top edge, and moves along the edges when somebody's head is there */
  var tag = { room: -1, at: 0 }, SPOTS = [[0.5, 0], [0.5, 1], [0, 0], [1, 0], [0, 1], [1, 1]];
  function nameTag(c, W, H) {
    var name = say(house.rooms[hover][0]), q = house.rooms[hover][1], k = S / D, left = ((hover ? q[0] : 0) + ox) * k, room = (q[2] + ox) * k - left, w, now, p;
    m.font({ size: 13, weight: 600 }); w = c.measureText(name).width + 14;
    function place(i) { return [clamp(room > w ? left + w / 2 + (room - w) * SPOTS[i][0] : left + room / 2, w / 2 + 4, W - w / 2 - 4), clamp(((SPOTS[i][1] ? q[3] + 6 : q[1] - 5) + oy) * k, 13, H - 13)]; }
    function covers(i) {                                                  // 0 nobody, 1 a hunter, 2 the ghost
      var p = place(i); return all.reduce(function (worst, t) { var hit = !t.gone && !t.hidden && Math.abs((t.x + ox) * k - p[0]) < w / 2 + 6 * k && (t.y + 1 + oy) * k > p[1] - 10 && (t.y - (t.ghost ? 16 : 28) + oy) * k < p[1] + 10; return hit ? Math.max(worst, t.ghost ? 2 : 1) : worst; }, 0);
    }
    if (tag.room !== hover) tag = { room: hover, at: 0 }; now = covers(tag.at); SPOTS.forEach(function (s, i) { if (now && covers(i) < now) { tag.at = i; now = covers(i); } });
    p = place(tag.at); c.fillStyle = 'rgb(9 10 16 / 0.82)'; c.fillRect(p[0] - w / 2, p[1] - 10, w, 20); m.text(name, p[0], p[1] + 0.5, { size: 13, weight: 600, align: 'center', color: '#fff' });
  }

  /* ── The words beside the house, where there's room ── */
  var LIGHT = '#eceef6', DIM = '#a4abc0', ACCENT = '#7aa5ff';
  function pips(c, x, y, n, col) { for (var i = 0; i < LIMIT; i++) { c.fillStyle = i < n ? col : 'rgb(255 255 255 / 0.13)'; c.fillRect(x + i * 8, y, 6, 6); } }
  function small(c, art, x, y, s, cols) { art.forEach(function (row, j) { for (var i = 0; i < row.length; i++) if (cols[row[i]]) { c.fillStyle = 'rgb(' + cols[row[i]] + ')'; c.fillRect(x + i * s, y + j * s, s, s); } }); }
  function doing(h) {
    if (h.out) return { scared: 'Ran away scared', bored: 'Got bored and left', solved: 'Back with the answer' }[h.out];
    if (locks) return h.wants >= 0 ? say('Waits for {room}', { room: short(h.wants) }) : h.holds.length ? say(h.holds.length > 1 ? 'Holds {room} and {other}' : 'Holds {room}', { room: short(h.holds[0]), other: h.holds.length > 1 ? short(h.holds[1]) : '' }) : h.path.length ? 'Walking' : 'Asleep';
    return h.back ? 'Back to the van' : h.at ? say('Has the {tool}', { tool: say(TOOLS[h.tool]) }) : 'In the van';
  }
  function short(r) { return Site.french ? say(THE[r]) : house.rooms[r][0].replace(' Bedroom', '').replace(' Room', '').replace('Basement Hallway', 'Lower hall').replace('Right Storage', 'Right store').replace('Left Storage', 'Left store'); }
  function beside(c, W, H) {
    var room = ox * S / D, x = 22, y = Math.max(34, H / 2 - 210), right = W - room + 18; if (room < 172) return;
    m.text(locks ? 'Five threads' : 'The hunters', x, y, { size: 15, weight: 600, color: LIGHT });
    (locks ? all : hunters).forEach(function (h, i) {
      var t = y + 36 + i * (locks ? 72 : 92), off = h.out || h.gone; c.globalAlpha = off ? 0.5 : 1;
      if (h.ghost) small(c, rows(GHOST.calm), x, t - 10, 2, { W: [226, 236, 255], w: [150, 182, 250], k: [20, 26, 58] }); else small(c, rows(BODY.down[0]).slice(0, 7), x, t - 9, 3, coats[h.id]);
      m.text(h.ghost ? 'You' : h.name, x + 34, t - 2, { size: 14, weight: 600, color: LIGHT }); if (!h.ghost || locks) wrap(say(doing(h)), room - x - 42, 13).forEach(function (l, k) { m.text(l, x + 34, t + 16 + k * 17, { size: 13, color: h.wants >= 0 ? LIGHT : DIM }); });
      if (!locks) { m.text('Fear', x, t + 38, { size: 12, color: DIM }); pips(c, x + 42, t + 35, h.fear, ACCENT); m.text('Bored', x, t + 53, { size: 12, color: DIM }); pips(c, x + 42, t + 50, h.bored, '#8d94a8'); }
      c.globalAlpha = 1;
    });
    if (locks) { m.text(Site.num(taken), right, y, { size: 15, weight: 600, color: LIGHT }); m.text('locks taken', right, y + 20, { color: DIM }); m.text(String(waits), right, y + 54, { size: 15, weight: 600, color: LIGHT }); m.text('times somebody waited', right, y + 74, { color: DIM }); m.text(stuck ? '1' : '0', right, y + 108, { size: 15, weight: 600, color: stuck ? ACCENT : LIGHT }); m.text(stuck ? 'deadlock' : 'deadlocks', right, y + 128, { color: DIM }); return; }
    wrap(say('You\u2019re {kind}', { kind: an(kind) }), room - 26, 15, 600).forEach(function (l, k, all) { m.text(l, right, y - (all.length - 1 - k) * 19, { size: 15, weight: 600, color: LIGHT }); }); m.text('You leave behind', right, y + 24, { color: DIM });
    KINDS[kind].forEach(function (k, i) { small(c, ICONS[k], right, y + 42 + i * 26, 2, { '#': BLUE }); m.text(clueName(k), right + 24, y + 49 + i * 26, { size: 13.5, color: LIGHT }); });
    m.text('Bored', right, y + 134, { size: 12, color: DIM }); pips(c, right, y + 146, ghost.bored, '#8d94a8');
    m.text('What they know', right, y + 194, { size: 15, weight: 600, color: LIGHT });
    for (var i = 0; i < 3; i++) { var k = file[i], b = y + 216 + i * 28; if (k === undefined) { c.fillStyle = 'rgb(255 255 255 / 0.13)'; c.fillRect(right, b, 14, 14); } else small(c, ICONS[k], right, b, 2, { '#': WHITE }); m.text(k === undefined ? 'nothing yet' : clueName(k), right + 24, b + 7, { size: 13.5, color: k === undefined ? DIM : LIGHT }); }
    var fit = Object.keys(KINDS).filter(function (g) { return file.every(function (f) { return KINDS[g].indexOf(f) >= 0; }); }).length;
    m.text(fit === 1 ? 'Only one ghost fits' : say('{n} of 24 ghosts fit', { n: fit }), right, y + 314, { size: 13, color: DIM });
  }
  function clueName(k) { return say(CLUES[k].replace(/^an? /, '')); }
  function banner(c, W, H) {
    if (!over && !stuck) return; var s = stuck ? 'Deadlock' : over.title, t = stuck ? circle() + ' ' + say('Neither can go on, and soon nobody can.') : over.text, age = T - (stuck || over).t, y, wide = Math.min(W, 560), size = m.small ? 16 : 20;
    if (age < 0.4) return; c.globalAlpha = Math.min(1, (age - 0.4) * 5); c.fillStyle = 'rgb(9 10 16 / 0.92)';
    var lines = wrap(t, wide - 40, 14), high = 50 + lines.length * 20; y = H - high / 2 - (W > wide ? 18 : 0); c.fillRect((W - wide) / 2, y - high / 2, wide, high); m.text(s, W / 2, y - high / 2 + 24, { size: size, weight: 600, align: 'center', color: '#fff' });
    lines.forEach(function (l, i) { m.text(l, W / 2, y - high / 2 + 50 + i * 20, { size: 14, align: 'center', color: '#c3c8d8' }); }); c.globalAlpha = 1;
  }
  function circle() { return stuck.text; }
  function wrap(s, w, size, weight) { var out = [], line = ''; m.font({ size: size, weight: weight }); s.split(' ').forEach(function (k) { if (m.c.measureText(line + k).width > w && line) { out.push(line.trim()); line = ''; } line += k + ' '; }); out.push(line.trim()); return out; }
  function status() {
    var left = hunters.filter(function (h) { return !h.out; }).length;
    if (locks) return m.say(stuck ? circle() : ordered ? 'Whoever goes through a door holds both rooms. Everyone takes the lower numbered room first, so nobody can block each other for good.' : 'Now everyone takes the room they are in first. Wait for two of them to meet at a door.');
    if (over) return m.say(over.title + ' ' + over.text);
    if (!playing) return m.say(matchMedia('(hover: none)').matches ? 'You\u2019re the ghost. Tap a room to go there.' : 'You\u2019re the ghost. Click a room to go there.');
    m.say(ghost.bored >= 9 ? 'You\u2019re getting bored. Find somebody.' : solved ? 'They have all three clues. Stop them before they reach the van.' : file.length ? 'They have {n} of the 3 clues they need, and {left}.' : 'Stay close to a hunter to scare them off.',
      { n: file.length, left: say(['nobody is still inside', 'one hunter is still inside', 'two hunters are still inside', 'three hunters are still inside', 'all four hunters are still inside'][left]) });
  }

  function find(x, y) {
    if (!house || !world) return -1; var a = x * D / S - ox, b = y * D / S - oy, r = -1;
    house.rooms.forEach(function (q, i) { q = q[1]; if (a >= (i ? q[0] - 1 : 0) && a <= q[2] + 1 && b >= q[1] - 10 && b <= q[3] + 1) r = i; }); return r;
  }
  function send(r) {
    if (over) return; playing = true; if (ghost.gone) return fresh(); goal = r; ghost.bored = Math.min(ghost.bored, 8);
    if (!ghost.path.length && ghost.wants < 0 && !ghost.holds.length) rest(ghost, 0.01);
    if (calm.matches) skip(1.1);
  }
  function skip(s) { while (s > 0) { update(0.05); s -= 0.05; } }
  function again() { fresh(); if (calm.matches) skip(1.5); }

  if (locks) {
    var same = ui.btn('Same order', function () { ordered = true; press(); again(); }), own = ui.btn('Own room first', function () { ordered = false; press(); again(); });
    var press = function () { same.setAttribute('aria-pressed', ordered); own.setAttribute('aria-pressed', !ordered); }; press();
  } else {
    ui.btn('New game', function () { if (house) { playing = true; again(); } });
    var lamp = ui.btn('Lights on', function () { bright = !bright; lamp.textContent = say(bright ? 'Lights off' : 'Lights on'); if (calm.matches) lights = bright ? 1 : 0; });
  }
  if (calm.matches) ui.btn('Next turn', function () { if (house) { if (over && T - over.t > 1) again(); skip(0.8); } });

  function start() { house = house || unpack(window.WillowHouse); fresh(); if (locks || calm.matches) skip(calm.matches ? 9 : 2); if (m.model) { m.paint(); m.wake(); } }
  if (window.WillowHouse) start(); else Site.load(['static/js/models/house.js']).then(start, function () { m.say('The house didn\u2019t load. Try again in a moment.'); });
  return {
    tick: function (dt) { if (!house) return false; update(dt); },
    move: function (x, y) { hover = locks || over ? -1 : find(x, y); return hover >= 0; },
    leave: function () { hover = -1; },
    click: function (x, y) { if (locks) return; if (over) { if (T - over.t > 1) { playing = true; again(); } return; } var r = find(x, y); if (r >= 0) send(r); },
    key: function (k) {                                                   // the arrows go to the next room in that direction
      var d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k]; if (over && house && !locks && (k === 'Enter' || k === ' ')) { playing = true; again(); return true; } if (!d || locks || !house || over) return false;
      var at = goal >= 0 ? goal : ghost.at, mid = function (r) { var q = house.rooms[r][1]; return [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]; }, a = mid(at), best = -1, most = 0.2;
      house.near[at].forEach(function (r) { var b = mid(r), dx = b[0] - a[0], dy = b[1] - a[1], v = (dx * d[0] + dy * d[1]) / Math.hypot(dx, dy); if (v > most) { most = v; best = r; } });
      if (best >= 0) send(best); return true;
    },
    test: function () { return { step: update, all: all, over: over, stuck: stuck, file: file, send: send, rooms: rooms, playing: function (v) { playing = v; }, order: function (v) { ordered = v; }, fresh: fresh, waits: waits }; },
    draw: function (c, W, H) {
      if (!house) { c.fillStyle = '#0d0f18'; c.fillRect(0, 0, W, H); return; }
      build(W, H); paintHouse(); c.imageSmoothingEnabled = false; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(world.cv, 0, 0, world.w * S, world.h * S); c.setTransform(m.d, 0, 0, m.d, 0, 0); c.imageSmoothingEnabled = true;
      beside(c, W, H);
      if (hover >= 0 && !over) nameTag(c, W, H);
      banner(c, W, H); status();
    }
  };
} });
}());
