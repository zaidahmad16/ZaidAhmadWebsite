/* models/speed.js — the two download speeds.
   54 and 1020 Mbps, the measured speeds. Downloads run ten times faster than real time. */
(function () {
'use strict';

var calm = Models.calm;

Models.add('speed', { label: 'The same 1 GB file downloading before and after the fix.', make: function (m, ui) {
  var SPEED = 10, BITS = 8000, t = calm.matches ? 14.81 : 0;
  ui.btn('Start again', function () { t = calm.matches ? 14.81 : 0; });
  return {
    tick: function (dt) { t += dt; if (t > 148.1 / SPEED + 2.5) t = 0; },
    draw: function (c, W, H) {
      var pad = m.small ? 16 : 36, real = Math.min(t * SPEED, 148.1), bh = m.small ? 22 : 34;
      [['Before', 54], ['After', 1020]].forEach(function (r, i) {
        var y = H * (i ? 0.6 : 0.18), files = real * r[1] / BITS, whole = Math.floor(files + 0.001), part = i ? files - whole : Math.min(1, files);
        m.text(r[0], pad, y, { size: 13, sans: true, weight: 600, color: m.col.ink }); m.text(r[1] + ' Mbps', W - pad, y, { size: 13, align: 'right', color: i ? m.col.accent : m.col.ink2 });
        c.fillStyle = m.col.paper3; c.fillRect(pad, y + 18, W - pad * 2, bh); c.fillStyle = i ? m.col.accent : m.col.ink3; c.fillRect(pad, y + 18, (W - pad * 2) * part, bh);
        m.text(i ? whole + (whole === 1 ? ' file' : ' files') + ' of 1 GB finished' : whole ? 'First file finished' : 'First file, ' + Math.floor(part * 100) + '%', pad, y + 18 + bh + 18, { size: 12 });
      });
      m.say(Math.round(real) + ' seconds of downloading, shown ten times faster.');
    }
  };
} });
}());
