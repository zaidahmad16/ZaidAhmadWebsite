/* models/pet.js — the ESP32 dragon, playable.
   The board's own sprites, screen colours and drain rates (BoardPet index.html and pet.py). */
(function () {
'use strict';

var clamp = Models.clamp, pick = Models.pick, calm = Models.calm;

Models.add('pet', { label: 'A pixel dragon on a small green screen, walking around.', make: function (m, ui) {
  var ADULT = ['.....#...#................', '.....#...#.......#........', '....#######.....###.......', '...###E####....#####......', '..##########..#######.....', '.###########.#########....', '#############.##########..', '.#.#.#.#####.....########.', '..........####.....#######', '...........####....#####..', '...........###############', '...........##############.', '............############.#', '............#.####..###..#', '...........##.####.###..#.', '..........###.###..###.##.', '..........###.###.###.....'];
  var ICON = { heart: ['.#.#.', '#####', '#####', '.###.', '..#..'], sick: ['.###.', '#.#.#', '#####', '.#.#.'], cloud: ['.##..', '####.', '#####', '.....', '#.#.#'], z: ['###', '..#', '.#.', '#..', '###'], meat: ['.##.', '####', '####', '.##.', '..#.', '..#.'], poop: ['..#..', '.##..', '.###.', '#####'], pill: ['.##.', '####', '#..#', '.##.'], star: ['..#..', '.###.', '#####', '.###.', '#.#.#'], note: ['..##', '..#.', '..#.', '###.', '##..'] };
  var EYES = { open: [[0, -1], [0, 0]], happy: [[-1, 0], [0, -1], [1, 0]], sad: [[-1, -1], [0, 0], [1, 0]], sleep: [[-1, 0], [0, 0], [1, 0]], sick: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]] };
  var s = { hunger: 80, happy: 80, energy: 90, clean: 100, poops: 0, acc: 0, zero: 0, sick: false, asleep: false };
  var beat = 0, frame = 0, x = null, face = -1, act = null, acts = 0, note = '';
  function step(dt) {                                                 // pet.py _step, seconds
    var slow = s.asleep ? 0.25 : 1, H = 3600;
    s.hunger = clamp(s.hunger - 100 * dt / (8 * H) * slow, 0, 100); s.happy = clamp(s.happy - 100 * dt / (10 * H) * slow * (s.sick ? 2 : 1), 0, 100); s.clean = clamp(s.clean - 100 * dt / (24 * H) * slow, 0, 100);
    if (s.asleep) { s.energy = clamp(s.energy + 100 * dt / (6 * H), 0, 100); if (s.energy >= 100) s.asleep = false; }
    else { s.energy = clamp(s.energy - 100 * dt / (14 * H) * (s.sick ? 1.5 : 1), 0, 100); if (s.energy <= 0) s.asleep = true; }
    s.acc += dt * slow; while (s.acc >= 3 * H) { s.acc -= 3 * H; if (s.poops < 4) { s.poops++; s.clean = clamp(s.clean - 20, 0, 100); } }
    s.zero = Math.min(s.hunger, s.happy, s.energy, s.clean) <= 0 ? s.zero + dt : 0; if (s.zero >= H || s.poops >= 3) s.sick = true;
  }
  function mood() { return s.asleep ? 'sleep' : s.sick ? 'sick' : Math.min(s.hunger, s.happy, s.clean) < 30 ? 'sad' : s.happy > 60 ? 'happy' : 'open'; }
  function does(k, msg) { act = k; acts = 6; note = msg; }
  ui.btn('Feed', function () { if (s.asleep) { note = 'Asleep. Turn the lights on first.'; return; } s.hunger = clamp(s.hunger + 35, 0, 100); s.energy = clamp(s.energy + 5, 0, 100); does('meat', ''); });
  ui.btn('Play', function () { if (s.asleep) { note = 'Asleep. Turn the lights on first.'; return; } s.happy = clamp(s.happy + 25, 0, 100); s.energy = clamp(s.energy - 8, 0, 100); does('heart', ''); });
  ui.btn('Clean', function () { s.poops = 0; s.clean = 100; does('star', ''); });
  ui.btn('Medicine', function () { if (!s.sick) { note = 'Not sick, no medicine needed.'; return; } s.sick = false; s.zero = 0; if (s.poops > 2) s.poops = 0; ['hunger', 'happy', 'clean'].forEach(function (k) { s[k] = Math.max(s[k], 25); }); does('pill', ''); });
  var lights = ui.btn('Lights off', function () { s.asleep = !s.asleep; note = ''; });
  ui.btn('Unplug for 8 hours', function () { for (var i = 0; i < 480; i++) step(60); note = 'Back after 8 hours. '; act = null; });
  return {
    tick: function (dt) {
      step(dt * 30); beat += dt; if (beat < 0.45) return false; beat = 0; frame++; if (acts > 0 && !--acts) act = null;
      if (frame % 2 === 0 && !s.asleep && !s.sick && x !== null) { var d = pick([face, face, 0, -face]); if (d) face = d; x += d * 2; }
    },
    draw: function (c, W, H) {
      var p = Math.max(5, Math.floor(H / 29)), cols = Math.ceil(W / p), rows = Math.ceil(H / p), g = Math.max(1, Math.round(p * 0.12)), grid = {};
      var px = function (a, b, v) { if (v === 0) delete grid[a + ',' + b]; else grid[a + ',' + b] = [a, b]; };
      var blit = function (r, ox, oy, flip, eyes) {
        var w = r[0].length, X = function (i) { return ox + (flip ? w - 1 - i : i); };
        r.forEach(function (row, y) { row.split('').forEach(function (ch, i) { if (ch !== '.') px(X(i), oy + y); }); });
        if (eyes) r.forEach(function (row, y) { var i = row.indexOf('E'); if (i >= 0) EYES[eyes].forEach(function (e) { px(X(i) + (flip ? -e[0] : e[0]), oy + y + e[1], 0); }); });
      };
      var sw = 26, lo = 8, hi = cols - sw - 22; if (hi < lo) hi = lo = Math.max(1, Math.round((cols - sw - 14) / 2));
      if (x === null) x = Math.round((lo + hi) / 2); if (x <= lo) { x = lo; face = 1; } if (x >= hi) { x = hi; face = hi === lo ? -1 : -1; }
      var md = mood(), by = rows - 17 - 3, bob = s.asleep || calm.matches ? 0 : frame % 2, flip = face > 0, head = flip ? x + sw - 10 : x + 3, mouth = flip ? x + sw + 1 : x - 5;
      blit(ADULT, x, by + bob, flip, act === 'heart' ? 'happy' : md);
      if (act) blit(ICON[act], act === 'meat' || act === 'pill' ? mouth : act === 'star' ? 4 + acts * 7 : head, act === 'star' ? 2 : act === 'heart' ? by - 7 - acts % 2 : by + 3);
      else if (md === 'sleep') { blit(ICON.z, head, by - 6); if (frame % 2) blit(ICON.z, head + 5, by - 10 < 0 ? 0 : by - 10); }
      else if (md === 'sick') blit(ICON.sick, head, by - 6); else if (md === 'sad') blit(ICON.cloud, head, by - 6 - bob); else if (md === 'happy' && frame % 6 < 2) blit(ICON.note, head, by - 6);
      for (var i = 0; i < Math.min(s.poops, 3); i++) blit(ICON.poop, cols - 8 - i * 6, rows - 7);
      c.fillStyle = s.asleep ? '#6f7b62' : '#b4c3a0'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(37,48,33,.07)';
      for (var b = 0; b < rows; b++) for (var a = 0; a < cols; a++) if (!grid[a + ',' + b]) c.fillRect(a * p, b * p, p - g, p - g);
      c.fillStyle = '#253021'; Object.keys(grid).forEach(function (k) { c.fillRect(grid[k][0] * p, grid[k][1] * p, p - g, p - g); });
      lights.textContent = s.asleep ? 'Lights on' : 'Lights off';
      m.say((note || (s.sick ? 'Sick. It needs medicine. ' : '')) + (note.slice(-1) === '.' ? '' : 'Full ' + Math.round(s.hunger) + ', happy ' + Math.round(s.happy) + ', energy ' + Math.round(s.energy) + ', clean ' + Math.round(s.clean) + '.'));
    }
  };
} });
}());
