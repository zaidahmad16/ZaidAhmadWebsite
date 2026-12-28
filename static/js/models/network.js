/* models/network.js — the graph my search learned on German Credit with the ordering rule, all 21 facts and 31 arrows,
   and the 20 probabilities it can give for default (the project's demo.py, cutoff 20%). */
(function () {
'use strict';

var calm = Models.calm, say = Site.say;
var COLS = [['age', 'status and sex', 'foreign worker', 'dependents'],
  ['checking account', 'savings', 'credit history', 'existing credits', 'employment', 'job', 'housing', 'property', 'residence', 'telephone', 'other plans'],
  ['purpose', 'credit amount', 'loan length', 'installment rate', 'other debtors'], ['default']];
var EDGES = [['dependents', 'checking account'], ['foreign worker', 'checking account'], ['credit amount', 'loan length'], ['checking account', 'credit history'], ['property', 'purpose'], ['purpose', 'credit amount'], ['telephone', 'credit amount'], ['checking account', 'savings'], ['age', 'employment'], ['credit amount', 'installment rate'], ['loan length', 'installment rate'], ['age', 'status and sex'], ['property', 'other debtors'], ['checking account', 'other debtors'], ['employment', 'residence'], ['housing', 'residence'], ['housing', 'property'], ['job', 'property'], ['credit history', 'other plans'], ['housing', 'other plans'], ['age', 'housing'], ['status and sex', 'housing'], ['credit history', 'existing credits'], ['employment', 'job'], ['dependents', 'job'], ['status and sex', 'dependents'], ['age', 'dependents'], ['job', 'telephone'], ['age', 'telephone'], ['checking account', 'default'], ['loan length', 'default']];
var P = [[37.5, 26.7, 52.3, 35.7, 73.7], [26.6, 42.9, 35.7, 52.9, 57.7], [20.0, 42.9, 25.0, 50.0, 28.6], [7.9, 6.5, 17.0, 15.8, 22.9]], CUTOFF = 20;

Models.add('network', { label: 'The learned network. 21 facts joined by 31 arrows, and only two of the arrows point at default.', make: function (m, ui) {
  var account = 0, months = 4, shown = P[0][4], hover = null, pos = {}, lines = { purpose: [''] }, heads = ['Fixed traits', 'Financial history', 'Loan terms', 'Outcome'];
  function set() { if (calm.matches) shown = P[account][months]; }
  ui.select('Checking account', [[0, 'Overdrawn'], [1, 'Under 200 marks'], [2, '200 marks or more'], [3, 'No account here']], account, function (v) { account = +v; set(); });
  ui.select('Loan length', [[0, 'Up to 12 months'], [1, '13 to 15 months'], [2, '16 to 24 months'], [3, '25 to 30 months'], [4, 'Over 30 months']], months, function (v) { months = +v; set(); });
  function hot(n) { return n === 'checking account' || n === 'loan length' || n === 'default'; }
  function find(x, y) { var best = null, least = 24; Object.keys(pos).forEach(function (n) { var q = Math.hypot(Math.max(0, Math.abs(pos[n][0] + pos[n][2] / 2 - x) - pos[n][2] / 2), pos[n][1] - y); if (q < least) { least = q; best = n; } }); return best; }
  /* A curve that leaves and arrives level. `over` is the name it has to pass above, and it only comes down once it can. */
  function line(c, x1, y1, x2, y2, head, over) {
    var from = x1, k = Math.max(18, (x2 - x1) * 0.45), out = x1 + k, back = x2 - k;
    if (over) for (; ; from += 10) {
      var w = x2 - from, clear = true; back = x2 - Math.max(22, Math.min(w * 0.12, 60)); out = back + w * 0.17;
      for (var t = 0.05; t < 1; t += 0.05) { var u = 1 - t, x = u * u * u * from + 3 * u * u * t * out + 3 * u * t * t * back + t * t * t * x2, y = y1 + (y2 - y1) * (3 * t * t - 2 * t * t * t); if (x > over[0] - 14 && x < over[0] + over[2] + 10 && y > over[1] - 20 - (lines.purpose.length - 1) * 8) clear = false; }
      if (clear || w < 60) break;
    }
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(from, y1); c.bezierCurveTo(out, y1, back, y2, x2 - head, y2); c.stroke();
    if (head) { c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - head, y2 - head * 0.55); c.lineTo(x2 - head, y2 + head * 0.55); c.closePath(); c.fillStyle = c.strokeStyle; c.fill(); }
  }
  /* Where the columns start. Every name gets the room it needs, and what's left is shared out between the columns. When
     there's too little, the names on the outside go on two lines. */
  function long(s, o) { m.font(o); return m.c.measureText(s).width; }
  function halves(s) { var w = s.split(' '), best = [s]; for (var k = 1; k < w.length; k++) { var two = [w.slice(0, k).join(' '), w.slice(k).join(' ')], most = Math.max(long(two[0]), long(two[1])); if (most < Math.max.apply(null, best.map(function (t) { return long(t); }))) best = two; } return best; }
  function starts(W, two) {
    var need = COLS.map(function (list, k) {
      if (k === 3) return Math.max(long(Site.pct(88.8, 1), { size: 36, weight: 700 }), long(say('chance of default')), long(say(heads[3])));
      return list.reduce(function (most, n, i) { lines[n] = two && k !== 1 && !hot(n) ? halves(say(n)) : [say(n)]; return Math.max(most, 16 + side(k, i) + Math.max.apply(null, lines[n].map(function (t) { return long(t, { weight: hot(n) ? 600 : 400 }); }))); }, long(say(heads[k])));
    }), left = 32, gap = (W - left - need[0] - need[1] - need[2] - Math.max(need[3], Math.min(140, W * 0.2))) / 3;
    if (gap < 24 && !two) return starts(W, true);
    return [left, left + need[0] + gap, left + need[0] + need[1] + gap * 2, left + need[0] + need[1] + need[2] + gap * 3];
  }
  function side(k, i) { return k === 1 && i % 2 ? (m.small ? 12 : 26) : 0; }
  return {
    tick: function (dt) { var to = P[account][months], d = to - shown; if (Math.abs(d) < 0.05) { if (shown === to) return false; shown = to; } else shown += d * Math.min(1, dt * 9); },
    move: function (x, y) { hover = find(x, y); },
    click: function (x, y) { hover = find(x, y); },
    leave: function () { hover = null; },
    draw: function (c, W, H) {
      var top = m.small ? 6 : 34, xs = m.small ? [0.07 * W, 0.22 * W, 0.47 * W, 0.76 * W] : starts(W);
      m.font();
      COLS.forEach(function (list, k) {
        var span = H - top - 8, step = Math.min(span / list.length, k === 2 && !m.small ? 62 : 82), y0 = top + (span - step * list.length) / 2;
        list.forEach(function (n, i) { pos[n] = [xs[k] + 5 + side(k, i), y0 + step * (i + 0.5), m.small || k === 3 ? 8 : Math.max.apply(null, lines[n].map(function (t) { return c.measureText(t).width; })) + 14]; });
      });
      if (!m.small) heads.forEach(function (s, k) { m.text(s, xs[k], 10, { color: m.col.ink3 }); });
      EDGES.forEach(function (e) {
        var a = pos[e[0]], b = pos[e[1]], main = e[1] === 'default', on = hover && (e[0] === hover || e[1] === hover);
        c.strokeStyle = on ? m.col.ink : main ? m.col.accent : m.col.line; c.lineWidth = on || main ? 2 : 1;
        if (e[0] === 'checking account' && main) line(c, a[0] + 6, a[1], b[0] - 7, b[1], 8, pos.purpose);
        else if (b[0] - a[0] > 40) line(c, a[0] + 6, a[1], b[0] - 7, b[1], main || on ? 8 : 0);
        else { var bend = Math.min(16 + Math.abs(b[1] - a[1]) * 0.12, (a[0] - 2) / 0.76); c.beginPath(); c.moveTo(a[0] - 5, a[1]); c.bezierCurveTo(a[0] - bend, a[1], b[0] - bend, b[1], b[0] - 5, b[1]); c.stroke(); }
      });
      Object.keys(pos).forEach(function (n) {
        var p = pos[n], z = hot(n) ? 11 : 7, low = m.small && n === 'loan length', w; c.fillStyle = n === hover ? m.col.ink : hot(n) ? m.col.accent : m.col.ink3; c.fillRect(p[0] - z / 2, p[1] - z / 2, z, z);
        if (n === 'default' || (m.small && !hot(n) && n !== hover)) return;
        var l = m.small ? [say(n)] : lines[n], o = { weight: hot(n) ? 600 : 400, color: hot(n) || n === hover ? m.col.ink : m.col.ink2 }; m.font(o); w = Math.max.apply(null, l.map(function (t) { return c.measureText(t).width; }));
        var x = low ? p[0] - w / 2 : p[0] + 11, y = (low ? p[1] + 17 : p[1]) - (l.length - 1) * 8;
        c.fillStyle = m.col.paper; c.fillRect(x - 3, y - 9, w + 6, l.length * 16 + 2); l.forEach(function (t, k) { m.text(t, x, y + 0.5 + k * 16, o); });
      });
      var d = pos['default'], w = Math.min(W - d[0] - 4, 140), x = d[0] - 5, v = P[account][months];
      m.text(Site.pct(shown, 1), x, d[1] - 34, { size: m.small ? 20 : 36, weight: 700, color: m.col.ink });
      m.text(m.small ? 'default' : 'chance of default', x, d[1] + 22);
      c.fillStyle = m.col.paper3; c.fillRect(x, d[1] + 40, w, 8); c.fillStyle = m.col.accent; c.fillRect(x, d[1] + 40, w * shown / 100, 8);
      c.fillStyle = m.col.ink; c.fillRect(x + w * CUTOFF / 100, d[1] + 35, 1.5, 18); m.text(m.small ? Site.pct(CUTOFF) : 'cutoff 20%', x + w * CUTOFF / 100, d[1] + 64, { color: m.col.ink3 });
      if (hover && !hot(hover)) m.say('Changing \u201c{fact}\u201d can\u2019t move the answer once the account and loan length are known.', { fact: say(hover) });
      else m.say(v >= CUTOFF ? '{risk} chance of default, so the loan is flagged.' : '{risk} chance of default, so the loan is approved.', { risk: Site.pct(v, 1) });
    }
  };
} });
}());
