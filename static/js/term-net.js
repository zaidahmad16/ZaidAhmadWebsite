/* term-net.js — a small neural network and the 1,000 loans it learns from, for the terminal's `train`. One layer of hidden
   units, trained with Adam, written out in full. It learns from the same 800 loans as my Bayesian network and is scored on
   the same 200, which it never sees while it learns.
     var data = TermNet.loans(json), net = TermNet.make(data.wide, 8, seed);
     net.epoch(data);  net.loss(data, data.test);  net.auc(data, data.test)
   scripts/data/surface.cjs uses it too, to draw the surface the terminal opens with. */
(function () {
'use strict';

function random(seed) { return function () { var t = seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* Four facts about each loan as numbers: how long, how much, the account at the bank and what it's for. The last two are
   categories, so each gets a column per answer. */
function loans(d) {
  var n = d.bad.length, accounts = 4, purposes = d.purposes.length, wide = 2 + accounts + purposes, x = new Float64Array(n * wide), y = [], train = [], test = [], i;
  for (i = 0; i < n; i++) { y.push(+d.bad[i]); (d.test[i] === '1' ? test : train).push(i); x[i * wide + 1 + +d.account[i]] = 1; x[i * wide + 2 + accounts + d.purpose[i]] = 1; }
  [d.months, d.amount].forEach(function (list, k) {                       // on a log scale, and measured against the 800
    var l = list.map(Math.log), some = train.map(function (i) { return l[i]; }), mean = some.reduce(function (a, b) { return a + b; }) / some.length, sd = Math.sqrt(some.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / some.length);
    l.forEach(function (v, i) { x[i * wide + k] = (v - mean) / sd; });
  });
  return { x: x, y: y, wide: wide, train: train, test: test };
}

/* the same score from a list of [risk, went bad], where equal risks count half */
function rank(l) {
  var bad = 0, sum = 0, a, b, q; l.sort(function (a, b) { return a[0] - b[0]; });
  for (a = 0; a < l.length; a = b) { for (b = a; b < l.length && l[b][0] === l[a][0]; b++); for (q = a; q < b; q++) if (l[q][1]) { bad++; sum += (a + 1 + b) / 2; } }
  return (sum - bad * (bad + 1) / 2) / (bad * (l.length - bad));
}

function make(wide, hidden, seed) {
  var next = random(seed || 1), size = hidden * (wide + 1) + hidden + 1, w = new Float64Array(size), m = new Float64Array(size), v = new Float64Array(size), g = new Float64Array(size), h = new Float64Array(hidden), steps = 0, k, last = hidden * (wide + 1);
  function normal() { return Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(6.283185 * next()); }
  for (k = 0; k < last; k++) w[k] = (k + 1) % (wide + 1) ? normal() / Math.sqrt(wide) : 0;
  for (k = last; k < size - 1; k++) w[k] = normal() / Math.sqrt(hidden);

  function answer(d, i) {                                                 // the chance that loan i goes bad
    var o = w[size - 1], at = i * wide, j, q, s, row;
    for (j = 0; j < hidden; j++) { row = j * (wide + 1); s = w[row + wide]; for (q = 0; q < wide; q++) if (d.x[at + q]) s += w[row + q] * d.x[at + q]; h[j] = Math.tanh(s); o += w[last + j] * h[j]; }
    return 1 / (1 + Math.exp(-o));
  }
  /* once through the 800 loans in a new order, 32 at a time */
  function epoch(d, rate, decay) {
    var order = d.train.slice(), a, b, i, j, q, t, e, back, row;
    for (a = order.length - 1; a > 0; a--) { b = Math.floor(next() * (a + 1)); t = order[a]; order[a] = order[b]; order[b] = t; }
    for (a = 0; a < order.length; a += 32) {
      g.fill(0); b = Math.min(order.length, a + 32);
      for (t = a; t < b; t++) {
        i = order[t]; e = (answer(d, i) - d.y[i]) / (b - a); g[size - 1] += e;
        for (j = 0; j < hidden; j++) { g[last + j] += e * h[j]; back = e * w[last + j] * (1 - h[j] * h[j]); row = j * (wide + 1); g[row + wide] += back; for (q = 0; q < wide; q++) if (d.x[i * wide + q]) g[row + q] += back * d.x[i * wide + q]; }
      }
      steps++; e = rate * Math.sqrt(1 - Math.pow(0.999, steps)) / (1 - Math.pow(0.9, steps));
      for (k = 0; k < size; k++) { t = g[k] + decay * w[k]; m[k] = 0.9 * m[k] + 0.1 * t; v[k] = 0.999 * v[k] + 0.001 * t * t; w[k] -= e * m[k] / (Math.sqrt(v[k]) + 1e-8); }
    }
  }
  /* how wrong it is on average, in the units it learns from */
  function loss(d, some) { return some.reduce(function (s, i) { var p = Math.min(1 - 1e-9, Math.max(1e-9, answer(d, i))); return s - Math.log(d.y[i] ? p : 1 - p); }, 0) / some.length; }
  /* how often it gives a bad loan a higher chance than a good one */
  function auc(d, some) { return rank(some.map(function (i) { return [answer(d, i), d.y[i]]; })); }
  return { w: w, size: size, answer: answer, epoch: epoch, loss: loss, auc: auc };
}

(typeof window === 'object' ? window : module.exports).TermNet = { loans: loans, make: make, rank: rank };
}());
