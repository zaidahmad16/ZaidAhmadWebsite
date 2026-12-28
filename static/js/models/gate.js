/* models/gate.js — who can reach what on the media server. Squares are requests, and the wall drops the ones it should. */
(function () {
'use strict';

var DOORS = ['Encrypted door', 'Films and shows', 'Request page', 'Downloads', 'Command line', 'Remote desktop'];
var SENDERS = [
  { name: 'A stranger', open: [0], say: 'One encrypted door answers a stranger. The rest is dropped without a reply.' },
  { name: 'My phone', open: [1, 2, 3], say: 'Once my phone is through that door, it can watch and ask for things.' },
  { name: 'At home', open: [1, 2, 3, 4, 5], say: 'Only a computer in the house can change anything.' }
];

Models.add('gate', {
  label: 'Requests moving towards six parts of the media server, and a wall that stops the ones that aren\u2019t allowed',
  make: function (m, ui) {
    var who = SENDERS[0], sent = [], next = 0, size = '', buttons;
    function opens(k) { return who.open.indexOf(k) >= 0; }
    function rowOf(k) { var pad = m.small ? 20 : 34; return pad + (m.H - pad * 2) * k / (DOORS.length - 1); }
    function names() {                                                    // where the list on the right starts
      m.font({ size: m.small ? 13 : 15, weight: 500 });
      return m.W - DOORS.reduce(function (most, d) { return Math.max(most, Math.ceil(m.c.measureText(Site.say(d)).width) + 4); }, m.small ? 116 : 142);
    }
    function wall() { return Math.round(names() * (m.small ? 0.6 : 0.62)); }
    function pick(s) {
      who = s; sent = sent.filter(function (p) { return p.x < wall() - 20 && !p.hit; }); m.say(s.say);
      buttons.forEach(function (b, k) { b.setAttribute('aria-pressed', String(SENDERS[k] === s)); });
      if (Models.calm.matches) still();
    }
    /* without motion, a still of the same thing: some got through and the rest are stuck at the wall */
    function still() {
      sent = []; DOORS.forEach(function (_, k) { [0, 1, 2].forEach(function (n) { sent.push({ door: k, x: opens(k) ? wall() + (names() - 14 - wall()) * (n + 1) / 4 : wall() - 9 - n * 13, y: rowOf(k), alpha: 1 }); }); });
    }
    buttons = SENDERS.map(function (s) { return ui.btn(s.name, function () { pick(s); }); });
    pick(who);

    return {
      tick: function (dt) {
        var x = wall(); next -= dt;
        if (next <= 0) { next = m.small ? 0.19 : 0.13; var door = Models.rnd(DOORS.length); sent.push({ door: door, x: -8, y: rowOf(door), speed: (m.small ? 130 : 210) + Math.random() * 80, drop: 0, alpha: 1 }); }
        sent = sent.filter(function (p) {
          if (p.hit) { p.drop += 900 * dt; p.x -= 26 * dt; p.y += p.drop * dt; p.alpha -= dt * 1.5; return p.alpha > 0 && p.y < m.H + 10; }
          p.x += p.speed * dt;
          if (!opens(p.door) && p.x > x - 9) { p.x = x - 9; p.hit = true; p.drop = -90; }
          if (p.x > names() - 24) p.alpha -= dt * 7;
          return p.alpha > 0;
        });
      },
      draw: function (c, W, H) {
        if (Models.calm.matches && size !== W + ' ' + H) { size = W + ' ' + H; still(); }       // a still has to be laid out again when its frame changes
        var x = wall(), end = names(), top = 0, col = m.col;
        DOORS.forEach(function (name, k) {
          var y = Math.round(rowOf(k)), on = opens(k);
          c.fillStyle = col.rule; c.fillRect(0, y, on ? end - 12 : x - 5, 1);
          m.text(name, end, y + 0.5, { size: m.small ? 13 : 15, weight: 500, color: on ? col.ink : col.ink3 });
        });
        c.fillStyle = col.ink2;
        DOORS.forEach(function (_, k) { if (!opens(k)) return; var y = Math.round(rowOf(k)); c.fillRect(x - 4, top, 8, y - 12 - top); top = y + 12; });
        c.fillRect(x - 4, top, 8, H - top);
        sent.forEach(function (p) { c.globalAlpha = Math.max(0, p.alpha); c.fillStyle = opens(p.door) ? col.accent : col.ink3; c.fillRect(Math.round(p.x) - 4, Math.round(p.y) - 4, 8, 8); });
        c.globalAlpha = 1;
      }
    };
  }
});
}());
