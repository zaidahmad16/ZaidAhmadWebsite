/* models/ghost.js — the ghost hunting simulation.
   Willow House from house.c (13 rooms, same doors) and the 24 ghost types from defs.h. A thread has to
   hold both rooms to walk between them. The hunters' walking is simplified. */
(function () {
'use strict';

var rnd = Models.rnd, pick = Models.pick, box = Models.box, calm = Models.calm;

Models.add('ghost', { label: 'Floor plan of a 13 room house with a ghost and four hunters moving through it.', make: function (m, ui) {
  var R = [['Van', 0, 2, 'Van'], ['Hallway', 1, 2, 'Hall'], ['Master Bedroom', 1, 0, 'Master'], ['Boy\u2019s Bedroom', 0, 0, 'Boy\u2019s'], ['Bathroom', 2, 0, 'Bath'], ['Basement', 1, 4, 'Bsmt'], ['Basement Hallway', 2, 4, 'B. hall'], ['Right Storage', 3, 4, 'R. store'], ['Left Storage', 3, 3, 'L. store'], ['Kitchen', 2, 2, 'Kitchen'], ['Living Room', 3, 2, 'Living'], ['Garage', 3, 1, 'Garage'], ['Utility Room', 3, 0, 'Utility']];
  var DOORS = [[0, 1], [1, 2], [1, 3], [1, 4], [1, 9], [1, 5], [5, 6], [6, 7], [6, 8], [9, 10], [9, 11], [11, 12]];
  var EV = ['EMF', 'orbs', 'radio', 'cold', 'fingerprints', 'writing', 'infrared'];
  var G = { Poltergeist: [4, 3, 5], 'the Mimic': [4, 3, 2], Hantu: [4, 3, 1], Jinn: [4, 3, 0], Phantom: [4, 6, 2], Banshee: [4, 6, 1], Goryo: [4, 6, 0], Bullies: [4, 5, 2], Myling: [4, 5, 0], Obake: [4, 1, 0], Yurei: [3, 6, 1], Oni: [3, 6, 0], Moroi: [3, 5, 2], Revenant: [3, 5, 1], Shade: [3, 5, 0], Onryo: [3, 2, 1], 'the Twins': [3, 2, 0], Deogen: [6, 5, 2], Thaye: [6, 5, 1], Yokai: [6, 2, 1], Wraith: [6, 2, 0], Raiju: [6, 1, 0], Mare: [5, 2, 1], Spirit: [5, 2, 0] };
  var near = R.map(function (_, i) { return DOORS.filter(function (d) { return d.indexOf(i) >= 0; }).map(function (d) { return d[0] === i ? d[1] : d[0]; }); });
  var th, evid, found, kind, ticks, waits, locks, wait, lure = -1, over, boxes = [], paused = false;
  function fresh() {
    kind = pick(Object.keys(G)); found = []; evid = {}; ticks = waits = 0; locks = {}; wait = 0; over = 0; lure = -1;
    th = [{ g: 1, at: 1 + rnd(12), from: 0, f: 1 }]; th[0].from = th[0].at;
    for (var i = 1; i < 5; i++) th.push({ id: i, at: 0, from: 0, f: 1, dev: (i * 2 + rnd(2)) % 7 });
  }
  function toward(a, b) { var q = [[a]], seen = {}; seen[a] = 1; while (q.length) { var p = q.shift(), l = p[p.length - 1]; if (l === b) return p[1]; near[l].forEach(function (n) { if (!seen[n]) { seen[n] = 1; q.push(p.concat(n)); } }); } }
  function step() {
    ticks++; locks = {};
    th.slice().sort(function () { return Math.random() - 0.5; }).forEach(function (t) {
      t.from = t.at; t.f = 1; t.wait = false;
      if (t.g) {
        if (Math.random() < 0.45) evid[t.at] = pick(G[kind]);
        if (lure === t.at) lure = -1;
        if (lure < 0 && (Math.random() < 0.45 || th.some(function (h) { return !h.g && h.at === t.at; }))) return;          // it only wanders when it's alone
      } else if (evid[t.at] !== undefined) {
        if (evid[t.at] === t.dev) { if (found.indexOf(t.dev) < 0) found.push(t.dev); delete evid[t.at]; }
        else if (Math.random() < 0.5) { t.dev = evid[t.at]; return; }
      }
      var to = t.g && lure >= 0 ? toward(t.at, lure) : pick(near[t.at]); if (to === undefined || (t.g && to === 0)) return;
      var a = Math.min(t.at, to), b = Math.max(t.at, to);              // lowest room first, the same order for every thread
      if (locks[a] || locks[b]) { t.wait = true; waits++; return; }
      locks[a] = locks[b] = t.g ? 'g' : t.id; t.at = to; t.f = 0;
    });
    if (found.length >= 3) over = 4;
  }
  function find(x, y) { for (var i = 1; i < boxes.length; i++) { var b = boxes[i]; if (x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3]) return i; } return -1; }
  fresh(); if (calm.matches) for (var k = 0; k < 12; k++) { step(); th.forEach(function (t) { t.f = 1; }); if (over) fresh(); }
  if (calm.matches) ui.btn('Next tick', function () { step(); th.forEach(function (t) { t.f = 1; }); });
  else { var pb = ui.btn('Pause', function () { paused = !paused; pb.textContent = paused ? 'Carry on' : 'Pause'; }); }
  ui.btn('New ghost', function () { fresh(); });
  return {
    tick: function (dt) {
      if (paused) return false;
      th.forEach(function (t) { t.f = Math.min(1, t.f + dt * 2.4); });
      if (over) { over -= dt; if (over <= 0) fresh(); return; }
      wait += dt; if (wait > 0.75) { wait = 0; step(); }
    },
    move: function (x, y) { return find(x, y) > 0; },
    click: function (x, y) { var i = find(x, y); if (i > 0) lure = i; },
    draw: function (c, W, H) {
      var padx = m.small ? 8 : 22, bw = Math.min(150, (W - padx * 2) / 4 - (m.small ? 10 : 26)), bh = Math.min(H / 5 - (m.small ? 12 : 16), 58), n = m.small ? 3 : 0;
      boxes = R.map(function (r) { return [padx + r[1] * (W - padx * 2 - bw) / 3, 8 + r[2] * (H - 16 - bh) / 4, bw, bh]; });
      var mid = function (i) { return [boxes[i][0] + bw / 2, boxes[i][1] + bh / 2]; };
      c.lineWidth = 2; c.strokeStyle = m.col.line; DOORS.forEach(function (d) { var a = mid(d[0]), b = mid(d[1]); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); });
      boxes.forEach(function (b, i) {
        var held = locks[i] && th.some(function (t) { return t.f < 1 && (t.at === i || t.from === i); });
        box(c, b[0], b[1], bw, bh, 4); c.fillStyle = held ? m.col.paper3 : m.col.paper; c.fill(); c.lineWidth = held ? 2 : 1; c.strokeStyle = held ? m.col.accent : lure === i ? m.col.ink : m.col.line; c.stroke();
        m.text(R[i][n], b[0] + 7, b[1] + 11, { color: held ? m.col.ink : m.col.ink3 });
        if (evid[i] !== undefined) { var ex = b[0] + bw - 9, ey = b[1] + bh - 9; c.fillStyle = m.col.accent; c.beginPath(); c.moveTo(ex, ey - 5); c.lineTo(ex + 5, ey); c.lineTo(ex, ey + 5); c.lineTo(ex - 5, ey); c.closePath(); c.fill(); }
      });
      var r = m.small ? 6 : 10;
      th.forEach(function (t, i) {
        var a = mid(t.from), b = mid(t.at), e = t.f * t.f * (3 - 2 * t.f), x = a[0] + (b[0] - a[0]) * e + (i - 2) * (r * 2.15), y = a[1] + (b[1] - a[1]) * e + bh * 0.17;
        c.beginPath();
        if (t.g) { c.arc(x, y - 1, r, Math.PI, 0); c.lineTo(x + r, y + r); c.lineTo(x + r / 2, y + r * 0.55); c.lineTo(x, y + r); c.lineTo(x - r / 2, y + r * 0.55); c.lineTo(x - r, y + r); c.closePath(); c.fillStyle = m.col.accent; c.fill(); c.fillStyle = m.col.accentInk; c.fillRect(x - r * 0.45, y - r * 0.3, r * 0.3, r * 0.4); c.fillRect(x + r * 0.2, y - r * 0.3, r * 0.3, r * 0.4); }
        else { c.arc(x, y, r, 0, 7); c.fillStyle = m.col.ink; c.fill(); m.text(String(t.id), x, y + 0.5, { align: 'center', size: m.small ? 10 : 12, weight: 600, color: m.col.paper }); }
      });
      var can = Object.keys(G).filter(function (g) { return found.every(function (f) { return G[g].indexOf(f) >= 0; }); });
      m.say(found.length >= 3 ? 'Found ' + found.map(function (f) { return EV[f]; }).join(', ') + '. It\u2019s ' + can[0] + '.' : 'Tick ' + ticks + ', ' + waits + ' waits, 0 deadlocks. ' + (found.length ? 'Found ' + found.map(function (f) { return EV[f]; }).join(' and ') + ', so ' + can.length + ' of 24 ghosts fit.' : 'No evidence yet.'));
    }
  };
} });
}());
