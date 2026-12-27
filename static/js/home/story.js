/* story.js — the top of the home page. One set of squares stands behind the text, and whichever step is being read
   decides how they are arranged. The scenes themselves are in viz/scenes.js. */
(function () {
'use strict';

var root = document.documentElement, host = document.querySelector('.story .stage');
var steps = Array.prototype.slice.call(document.querySelectorAll('[data-step]')), texts = steps.map(function (s) { return s.querySelector('.step-text'); });
var NARROW = 900;

function gutter(W) { return Math.max(20, W * 0.045); }
var layout = {
  wide: NARROW, top: 64, fade: true,
  /* right of the text, or the whole width of the chart on a narrow screen */
  area: function (W, H, wide) {
    if (!wide) return { x: 20, y: 94, w: W - 40, h: H - 128 };
    var g = gutter(W), x = Math.max(g + Math.min(W * 0.31, Math.max(400, W * 0.25)) + 68, W * 0.37);
    return { x: x, y: 108, w: W - x - g, h: H - 160 };
  },
  skyline: function (W, H, wide) {
    var g = gutter(W), from = host.getBoundingClientRect(), lines = Array.prototype.map.call(texts[0].children, function (line) {
      var range = document.createRange(), box; range.selectNodeContents(line); box = range.getBoundingClientRect();
      return { right: box.right - from.left, bottom: box.bottom - from.top };
    });
    /* columns keep clear of the text above them */
    function clear(x) { return lines.reduce(function (y, l) { return l.right > x || !wide ? Math.max(y, l.bottom + (wide ? 18 : 14)) : y; }, 0); }
    return { x: g, y: 96, w: W - g * 2, h: H - 96 - (wide ? 112 : 40), clear: clear, caption: wide ? 104 : 52 };
  }
};

/* The step being read is the last one whose text has come up far enough. The first change waits only until any of
   the next text shows, because the opening chart fills the page. */
function reading() {
  var at = 0, line = innerHeight * (innerWidth >= NARROW ? 0.84 : 0.92);
  texts.forEach(function (t, k) { if (k && t.getBoundingClientRect().top < (k === 1 ? innerHeight : line)) at = k; });
  return steps[at].dataset.step;
}

/* Site.staged is a promise for the finished chart, for the scripts that come after this one */
Site.staged = Records.load().then(function (R) {
  var stage = new Stage(host, R, layout), S = R.signs, L = R.loans, C = R.courses;
  function check() { var s = reading(); if (s !== stage.scene()) stage.show(s); }
  addEventListener('scroll', check, { passive: true });
  Controls.cutoff(document.querySelector('[data-cutoff]'), stage);
  Controls.course(document.querySelector('[data-course]'), stage);

  /* Pointing at a square says what it is. Until a visitor tries it, the opening does it for them now and then. */
  function find(from, to, test) { var l = []; for (var i = from; i < to; i++) if (test(i)) l.push(i); return l; }
  function middle(l) { return l[l.length >> 1]; }
  var examples = [
    middle(find(0, S.n, function (i) { return S.name(i) === 'Baycrest Drive'; })),
    middle(find(R.firstLoan, R.firstCourse, function (i) { var k = i - R.firstLoan; return L.bad[k] && L.risk[k] < 0.12 && L.amount[k] > 3000; })),
    R.firstCourse + C.code.indexOf('COMP 3106'),
    middle(find(0, S.n, function (i) { return S.why[i] === 1 && S.second[i] > 600; }))
  ], turn = 0, timer = 0, pointed = false;
  function tour(first) {
    clearTimeout(timer);
    if (pointed || stage.scene() !== 'all' || innerHeight < 600) return;
    timer = setTimeout(function () {
      if (!document.hidden && !root.classList.contains('locked') && window.scrollY < innerHeight / 2) stage.point(examples[turn++ % examples.length]);
      timer = setTimeout(function () { stage.point(-1); tour(); }, 4200);
    }, first || 2600);
  }
  stage.on('pointed', function () { pointed = true; clearTimeout(timer); });
  stage.on('scene', function () { tour(Site.calm.matches ? 300 : 2300); });
  stage.on('resize', function () { if (!pointed) stage.point(-1); });

  /* #comp-3105 goes to that course in the graph */
  function address() {
    var m = /^#([a-z]{4})-(\d{4})$/.exec(location.hash), k = m ? C.code.indexOf(m[1].toUpperCase() + ' ' + m[2]) : -1; if (k < 0) return;
    document.querySelector('[data-step="trace"]').scrollIntoView({ block: 'center' }); stage.trace(k); check();
  }
  addEventListener('hashchange', address); address();

  Site.stage = stage;
  if (reading() === 'all') setTimeout(function () { if (!stage.scene()) check(); }, 350); else check();   // a moment to see them loose
  root.dataset.ready = '';
  return stage;
});
Site.staged.catch(function (e) {                                          // no data or no drawing: the words are still all here
  console.warn(e); root.classList.remove('charts');
  if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
});
}());
