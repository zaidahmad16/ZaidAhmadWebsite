// The surface the terminal opens with: how wrong a small neural network is about the 800 loans it learns from, for 2,304
// ways to set its weights. The middle is where training left it. The two directions are random, each scaled to the size of
// the weights it changes, so a step to the side is as big a change as a step forward.
//   node scripts/data/surface.cjs       writes static/data/surface.json
const fs = require('fs'), path = require('path'), SITE = path.join(__dirname, '..', '..'), { TermNet } = require(SITE + '/static/js/term-net.js');
const loans = TermNet.loans(JSON.parse(fs.readFileSync(SITE + '/static/data/loans.json'))), SIDE = 48, HIDDEN = 4, REACH = 6, WIDE = loans.wide + 1;

let state = 7920; const next = () => (state = (state * 1664525 + 1013904223) >>> 0) / 4294967296, normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
const net = TermNet.make(loans.wide, HIDDEN, 1); for (let k = 0; k < 160; k++) net.epoch(loans, 0.003, 0.002);
const best = Float64Array.from(net.w), units = []; for (let j = 0; j <= HIDDEN; j++) units.push([j * WIDE, j < HIDDEN ? (j + 1) * WIDE : best.length]);
function direction() {
  const v = Float64Array.from(best, normal), size = (l, a, b) => Math.sqrt(l.slice(a, b).reduce((s, q) => s + q * q, 0));
  for (const [a, b] of units) { const k = size(best, a, b) / size(v, a, b); for (let q = a; q < b; q++) v[q] *= k; } return v;
}
const right = direction(), up = direction(), wrong = [];
for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
  const a = (x / (SIDE - 1) - 0.5) * REACH, b = (y / (SIDE - 1) - 0.5) * REACH; for (let q = 0; q < best.length; q++) net.w[q] = best[q] + a * right[q] + b * up[q]; wrong.push(net.loss(loans, loans.train));
}
fs.writeFileSync(SITE + '/static/data/surface.json', JSON.stringify({ side: SIDE, wrong: wrong.map(v => Math.round(v * 1000)) }));
console.log(wrong.length, 'settings, from', Math.min(...wrong).toFixed(3), 'to', Math.max(...wrong).toFixed(3));
