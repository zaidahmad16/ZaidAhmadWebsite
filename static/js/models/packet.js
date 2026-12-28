/* models/packet.js — the 70 bytes of one DNS question for github.com, built here byte by byte with real checksums.
   The MAC addresses are made up. */
(function () {
'use strict';

var clamp = Models.clamp;
function u16(v) { return [v >> 8 & 255, v & 255]; }
function sum(b) { var s = 0; for (var i = 0; i < b.length; i += 2) s += b[i] * 256 + (b[i + 1] || 0); while (s >> 16) s = (s & 65535) + (s >> 16); return ~s & 65535; }
var src = [10, 0, 0, 249], dst = [10, 0, 0, 1], name = [];
['github', 'com'].forEach(function (p) { name.push(p.length); p.split('').forEach(function (ch) { name.push(ch.charCodeAt(0)); }); }); name.push(0);
var dns = [].concat(u16(0x7a2b), u16(0x0100), u16(1), u16(0), u16(0), u16(0), name, u16(1), u16(1));
var udp = [].concat(u16(43941), u16(53), u16(8 + dns.length), [0, 0]);
var us = sum([].concat(src, dst, [0, 17], u16(udp.length + dns.length), udp, dns)); udp[6] = us >> 8; udp[7] = us & 255;
var ip = [].concat([0x45, 0], u16(20 + udp.length + dns.length), u16(0x1c46), u16(0x4000), [64, 17, 0, 0], src, dst), is = sum(ip); ip[10] = is >> 8; ip[11] = is & 255;
var bytes = [].concat([2, 0, 0x5e, 0x10, 0, 1, 2, 0, 0x5e, 0x10, 0, 0xf9, 8, 0], ip, udp, dns);
/* first byte, how many, which layer, what it is, what it says */
var F = [[0, 6, 'Ethernet', 'To', 'the router'], [6, 6, 'Ethernet', 'From', 'a laptop'], [12, 2, 'Ethernet', 'Carries', 'IPv4'],
  [14, 1, 'IPv4', 'Version and header size', '4, 20 bytes'], [15, 1, 'IPv4', 'Priority', 'normal'], [16, 2, 'IPv4', 'Length', '56 bytes'], [18, 2, 'IPv4', 'ID', '7238'], [20, 2, 'IPv4', 'Flags', 'don\u2019t split'], [22, 1, 'IPv4', 'Hops left', '64'], [23, 1, 'IPv4', 'Carries', 'UDP'], [24, 2, 'IPv4', 'Checksum', 'correct'], [26, 4, 'IPv4', 'From', '10.0.0.249'], [30, 4, 'IPv4', 'To', '10.0.0.1'],
  [34, 2, 'UDP', 'From port', '43941'], [36, 2, 'UDP', 'To port', '53, which is DNS'], [38, 2, 'UDP', 'Length', '36 bytes'], [40, 2, 'UDP', 'Checksum', 'correct'],
  [42, 2, 'DNS', 'Question ID', '31275'], [44, 2, 'DNS', 'Flags', 'a question, look it up for me'], [46, 2, 'DNS', 'Questions', '1'], [48, 6, 'DNS', 'Answers so far', '0'], [54, 12, 'DNS', 'Name', 'github.com'], [66, 2, 'DNS', 'Asking for', 'an IPv4 address'], [68, 2, 'DNS', 'Class', 'internet']];
var LAYERS = ['Ethernet', 'IPv4', 'UDP', 'DNS'];

Models.add('packet', { label: 'The 70 bytes of one DNS packet, decoded field by field.', make: function (m, ui) {
  var now = 21, wait = 2.4, cell = [0, 0, 0, 0], tabs = [];
  function go(i) { now = (i + F.length) % F.length; }
  function which(x, y) {
    var k = Math.floor((x - cell[0]) / cell[2]), r = Math.floor((y - cell[1]) / cell[3]), b = r * 16 + k; if (k < 0 || k > 15 || r < 0 || b >= bytes.length) return -1;
    for (var i = 0; i < F.length; i++) if (b >= F[i][0] && b < F[i][0] + F[i][1]) return i;
    return -1;
  }
  function layer(x, y) { for (var i = 0; i < tabs.length; i++) if (y < 34 && x > tabs[i][0] && x < tabs[i][0] + tabs[i][1]) return tabs[i][2]; return -1; }
  ui.btn('Previous', function () { go(now - 1); }); ui.btn('Next field', function () { go(now + 1); });
  return {
    tick: function (dt) { if (m.touched) return false; wait -= dt; if (wait > 0) return false; wait = 1.5; go(now + 1); },
    move: function (x, y) { var i = which(x, y); if (i >= 0) { m.touched = true; go(i); return true; } return layer(x, y) >= 0; },
    click: function (x, y) { var i = which(x, y); if (i < 0) i = layer(x, y); if (i >= 0) go(i); },
    draw: function (c, W, H) {
      var f = F[now], foot = m.small ? 74 : 100, cw = Math.min(W / 16, 60), ch = clamp((H - 50 - foot) / 5, 24, 52), x = 0;
      cell = [0, 46, cw, ch]; tabs = [];
      LAYERS.forEach(function (l) {                                       // which header the lit bytes belong to
        var on = f[2] === l, first = F.findIndex(function (q) { return q[2] === l; }), w = m.text(l, x, 12, { size: 14, weight: 500, color: on ? m.col.ink : m.col.ink3 });
        if (on) { c.fillStyle = m.col.accent; c.fillRect(x, 27, w, 2); } tabs.push([x - 8, w + 16, first]); x += w + 22;
      });
      bytes.forEach(function (b, i) {
        var bx = (i % 16) * cw, by = 46 + Math.floor(i / 16) * ch, on = i >= f[0] && i < f[0] + f[1], own = F.some(function (q) { return q[2] === f[2] && i >= q[0] && i < q[0] + q[1]; });
        c.fillStyle = on ? m.col.accent : own ? m.col.paper3 : m.col.paper2; c.fillRect(bx, by, cw - 2, ch - 2);
        m.text((b < 16 ? '0' : '') + b.toString(16), bx + cw / 2 - 1, by + ch / 2, { mono: true, align: 'center', size: cw > 40 ? 15 : cw > 26 ? 12.5 : 11, color: on ? m.col.accentInk : own ? m.col.ink : m.col.ink3 });
      });
      var y = 46 + ch * 5 + (m.small ? 16 : 24);
      m.text(f[2] + ', ' + Site.say(f[3]).toLowerCase(), 0, y, { size: 14 }); m.text(f[4], 0, y + (m.small ? 25 : 34), { size: m.small ? 19 : 28, weight: 650, color: m.col.ink });
      m.say(f[1] === 1 ? 'Byte {from} of 70.' : 'Bytes {from} to {to} of 70.', { from: f[0], to: f[0] + f[1] - 1 });
    }
  };
} });
}());
