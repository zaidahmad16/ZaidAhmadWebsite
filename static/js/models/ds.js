/* models/ds.js — the Nintendo DS card.
   main.c again: 64 random bars, counting sort writing one per step, over an 8 pixel grid. The bottom
   screen is the card's own picture, without its old graduation date. */
(function () {
'use strict';

var rnd = Models.rnd, box = Models.box, calm = Models.calm;

Models.add('ds', { label: 'Two DS screens. One sorts coloured bars, the other is the business card.', make: function (m, ui) {
  var off = document.createElement('canvas'), o = off.getContext('2d'), card = new Image(), bars, sorted, done, hold, acc = 0, top = [0, 0, 0, 0];
  off.width = 256; off.height = 192;
  function shuffle() {
    bars = []; for (var i = 0; i < 64; i++) bars.push([rnd(152), 'rgb(' + rnd(31) * 8 + ',' + rnd(31) * 8 + ',' + rnd(31) * 8 + ')']);
    sorted = bars.map(function (b) { return b[0]; }).sort(function (a, b) { return a - b; }); done = 0; hold = 1.4;
    if (calm.matches) { bars.forEach(function (b, i) { b[0] = sorted[i]; }); done = 64; }
  }
  shuffle(); card.onload = function () { m.paint(); }; card.src = Site.root + 'static/images/ds-card.png';
  ui.btn('Shuffle', shuffle);
  return {
    tick: function (dt) {
      if (done >= 64) { hold -= dt; if (hold < 0) shuffle(); else return false; return; }
      acc += dt; if (acc < 0.045) return false; acc = 0; bars[done][0] = sorted[done]; done++;
    },
    click: function (x, y) { if (x > top[0] && x < top[0] + top[2] && y > top[1] && y < top[1] + top[3]) shuffle(); },
    move: function (x, y) { return x > top[0] && x < top[0] + top[2] && y > top[1] && y < top[1] + top[3]; },
    draw: function (c, W, H) {
      o.fillStyle = '#000'; o.fillRect(0, 0, 256, 192); o.fillStyle = '#181818';
      for (var i = 0; i < 256; i += 8) o.fillRect(i, 0, 1, 192); for (i = 0; i < 192; i += 8) o.fillRect(0, i, 256, 1);
      bars.forEach(function (b, k) { o.fillStyle = b[1]; o.fillRect(k * 4, 192 - b[0], 4, b[0]); });
      var rim = m.small ? 7 : 16, gap = rim * 2.5, over = H > 400 || H > W * 0.78;       // one over the other like the real thing, or side by side where it's low
      var s = over ? Math.min((W - rim * 2) / 256, (H - rim * 2 - gap - 2) / 384) : Math.min((W - rim * 6) / 512, (H - rim * 4) / 192), w = 256 * s, h = 192 * s;
      var at = over ? [[(W - w) / 2, rim + 1], [(W - w) / 2, rim + 1 + h + gap]] : [[W / 2 - w - gap / 2, (H - h) / 2], [W / 2 + gap / 2, (H - h) / 2]];
      top = [at[0][0], at[0][1], w, h]; c.imageSmoothingEnabled = c.getTransform().a * s < 2; c.imageSmoothingQuality = 'high';
      at.forEach(function (p, k) {
        var x = p[0], y = p[1];
        box(c, x - rim, y - rim, w + rim * 2, h + rim * 2, rim * 0.7); c.fillStyle = m.col.paper3; c.fill(); c.strokeStyle = m.col.line; c.lineWidth = 1; c.stroke();
        c.fillStyle = '#000'; c.fillRect(x, y, w, h); if (!k) c.drawImage(off, x, y, w, h); else if (card.complete && card.naturalWidth) c.drawImage(card, x, y, w, h);
      });
      m.say(done >= 64 ? 'Sorted. Next set coming up.' : 'Counting sort, bar {n} of 64.', { n: done });
    }
  };
} });
}());
