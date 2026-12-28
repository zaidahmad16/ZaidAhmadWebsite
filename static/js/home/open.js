/* open.js — the top of the home page. The records of the three biggest projects, each kind standing in its own box under
   a sentence that says what it is. The chart itself is in viz/scenes.js. */
(function () {
'use strict';

var root = document.documentElement, row = document.querySelector('.heaps-row'), host = row.querySelector('.stage');
var boxes = Array.prototype.slice.call(row.querySelectorAll('.heap-box')), links = row.querySelectorAll('h2 a'), ends = row.querySelectorAll('.heap-ends');

function within(e) { var r = e.getBoundingClientRect(), h = host.getBoundingClientRect(); return { x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height }; }

/* Site.staged is a promise for the finished chart, for the scripts that come after this one */
Site.staged = Records.load().then(function (R) {
  var stage = new Stage(host, R, { boxes: function () { return boxes.map(within); } }), S = R.signs, L = R.loans, C = R.courses;

  /* Pointing at a square says what it is. Until a visitor tries it, the page does it for them now and then. */
  function middle(from, to, test) { var l = []; for (var i = from; i < to; i++) if (test(i)) l.push(i); return l[l.length >> 1]; }
  var examples = [
    middle(0, S.n, function (i) { return !S.why[i] && S.second[i] > 1440; }),
    middle(R.firstLoan, R.firstCourse, function (i) { var k = i - R.firstLoan; return !L.bad[k] && L.risk[k] > 0.7; }),
    R.firstCourse + C.code.indexOf('COMP 3106'),
    middle(0, S.n, function (i) { return S.why[i] === 1 && S.second[i] > 600; })
  ], turn = 0, timer = 0, pointed = false;
  function onScreen(i) { var y = host.getBoundingClientRect().top + stage.field.y[i]; return y > 100 && y < innerHeight - (row.clientWidth < 760 ? 76 : 0); }          // a narrow page has the words under it
  function tour(first) {
    clearTimeout(timer); if (pointed) return;
    timer = setTimeout(function () {
      if (!document.hidden && !root.classList.contains('locked')) for (var k = 0; k < examples.length; k++) { var i = examples[turn++ % examples.length]; if (onScreen(i)) { stage.point(i, true); break; } }
      timer = setTimeout(function () { stage.point(-1); tour(); }, 4200);
    }, first || 2600);
  }
  stage.on('pointed', function () { pointed = true; clearTimeout(timer); });
  stage.on('scene', function () { tour(Site.calm.matches ? 300 : 2300); });
  stage.on('resize', function () { if (!pointed) stage.point(-1); });
  stage.on('covers', function (k) { ends.forEach(function (e, n) { e.classList.toggle('off', n === k); }); });

  /* a click on a chart goes to its project */
  function under(e) { var x = e.clientX; return boxes.findIndex(function (b) { var r = b.getBoundingClientRect(); return x >= r.left - 8 && x <= r.right + 8; }); }
  host.addEventListener('click', function (e) { var k = under(e); if (k >= 0 && matchMedia('(hover: hover)').matches) links[k].click(); });

  Site.stage = stage; root.dataset.ready = '';
  setTimeout(function () { if (!stage.scene()) stage.show('heaps'); }, 300);                  // a moment to see them loose
  return stage;
});
Site.staged.catch(function (e) {                                          // no data or no drawing: the words are still all here
  console.warn(e); root.classList.remove('charts');
  if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
});
}());
