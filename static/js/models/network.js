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
  var account = 0, months = 4, shown = P[0][4], hover = null, pos = {};
  function set() { if (calm.matches) shown = P[account][months]; }
  ui.select('Checking account', [[0, 'Overdrawn'], [1, 'Under 200 marks'], [2, '200 marks or more'], [3, 'No account here']], account, function (v) { account = +v; set(); });
  ui.select('Loan length', [[0, 'Up to 12 months'], [1, '13 to 15 months'], [2, '16 to 24 months'], [3, '25 to 30 months'], [4, 'Over 30 months']], months, function (v) { months = +v; set(); });
  function hot(n) { return n === 'checking account' || n === 'loan length' || n === 'default'; }
  function find(x, y) { var best = null, least = 24; Object.keys(pos).forEach(function (n) { var q = Math.hypot(Math.max(0, Math.abs(pos[n][0] + pos[n][2] / 2 - x) - pos[n][2] / 2), pos[n][1] - y); if (q < least) { least = q; best = n; } }); return best; }
  function line(c, x1, y1, x2, y2, head, ka, kb) {                        // a flat curve that arrives level. ka and kb say how long it stays level at each end.
    var w = x2 - x1, k = Math.max(18, w * 0.45); c.beginPath(); c.moveTo(x1, y1); c.bezierCurveTo(x1 + (ka ? w * ka : k), y1, x2 - (kb ? w * kb : k), y2, x2 - head, y2); c.stroke();
    if (head) { c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - head, y2 - head * 0.55); c.lineTo(x2 - head, y2 + head * 0.55); c.closePath(); c.fillStyle = c.strokeStyle; c.fill(); }
  }
  return {
    tick: function (dt) { var to = P[account][months], d = to - shown; if (Math.abs(d) < 0.05) { if (shown === to) return false; shown = to; } else shown += d * Math.min(1, dt * 9); },
    move: function (x, y) { hover = find(x, y); },
    click: function (x, y) { hover = find(x, y); },
    leave: function () { hover = null; },
    draw: function (c, W, H) {
      var top = m.small ? 6 : 34, xs = m.small ? [0.07, 0.22, 0.47, 0.76] : [0.045, 0.245, 0.555, 0.82];
      m.font();
      COLS.forEach(function (list, k) {
        var span = H - top - 8, step = Math.min(span / list.length, 82), y0 = top + (span - step * list.length) / 2;
        list.forEach(function (n, i) { pos[n] = [W * xs[k] + 5 + (k === 1 && i % 2 ? (m.small ? 12 : 26) : 0), y0 + step * (i + 0.5), m.small ? 8 : c.measureText(say(n)).width + 14]; });
      });
      if (!m.small) ['Fixed traits', 'Financial history', 'Loan terms', 'Outcome'].forEach(function (s, k) { m.text(s, W * xs[k], 10, { color: m.col.ink3 }); });
      EDGES.forEach(function (e) {
        var a = pos[e[0]], b = pos[e[1]], main = e[1] === 'default', on = hover && (e[0] === hover || e[1] === hover);
        c.strokeStyle = on ? m.col.ink : main ? m.col.accent : m.col.line; c.lineWidth = on || main ? 2 : 1;
        if (e[0] === 'checking account' && main) line(c, a[0] + 6, a[1], b[0] - 7, b[1], 8, 0.92, 0.16);
        else if (b[0] - a[0] > 40) line(c, a[0] + 6, a[1], b[0] - 7, b[1], main || on ? 8 : 0);
        else { var bend = Math.min(16 + Math.abs(b[1] - a[1]) * 0.12, (a[0] - 2) / 0.76); c.beginPath(); c.moveTo(a[0] - 5, a[1]); c.bezierCurveTo(a[0] - bend, a[1], b[0] - bend, b[1], b[0] - 5, b[1]); c.stroke(); }
      });
      Object.keys(pos).forEach(function (n) {
        var p = pos[n], z = hot(n) ? 11 : 7, low = m.small && n === 'loan length', w; c.fillStyle = n === hover ? m.col.ink : hot(n) ? m.col.accent : m.col.ink3; c.fillRect(p[0] - z / 2, p[1] - z / 2, z, z);
        if (n === 'default' || (m.small && !hot(n) && n !== hover)) return;
        m.font({ weight: hot(n) ? 600 : 400 }); w = c.measureText(say(n)).width; var x = low ? p[0] - w / 2 : p[0] + 11, y = low ? p[1] + 17 : p[1];
        c.fillStyle = m.col.paper; c.fillRect(x - 3, y - 9, w + 6, 18); m.text(n, x, y + 0.5, { weight: hot(n) ? 600 : 400, color: hot(n) || n === hover ? m.col.ink : m.col.ink2 });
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
