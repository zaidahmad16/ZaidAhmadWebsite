/* rows.js — the live picture beside each project. Each one loads only its own records, and is built when it comes near
   the screen. */
(function () {
'use strict';

function room(left, top, right, bottom) { return function (W, H) { return { x: left, y: top, w: W - left - right, h: H - top - bottom }; }; }

var CHARTS = {
  road: { needs: ['signs', 'map'], scene: 'route', options: { plain: true, wide: 560, area: room(18, 18, 18, 18) } },
  loan: { needs: ['loans'], scene: 'cutoff', options: { plain: true, wide: 560, area: room(24, 34, 24, 6) }, controls: 'cutoff' },
  course: { needs: ['courses'], scene: 'trace', options: { wide: 1e4, area: room(22, 22, 22, 44) }, controls: 'course' }
};
var made = {};

function make(name) {
  if (made[name]) return made[name];
  var chart = CHARTS[name], host = document.querySelector('[data-chart="' + name + '"]');
  return (made[name] = Records.load(chart.needs).then(function (R) {
    var stage = new Stage(host, R, chart.options);
    if (chart.controls) Controls[chart.controls](host.closest('figure'), stage);
    return stage;
  }));
}

/* It is made a little before it is needed, and only plays once enough of it can be seen */
Object.keys(CHARTS).forEach(function (name) {
  var host = document.querySelector('[data-chart="' + name + '"]');
  new IntersectionObserver(function (e, o) { if (e[e.length - 1].isIntersecting) { o.disconnect(); make(name).catch(function (err) { console.warn(err); }); } }, { rootMargin: '900px 0px' }).observe(host);
  new IntersectionObserver(function (e, o) {
    if (!e[e.length - 1].isIntersecting) return; o.disconnect();
    make(name).then(function (stage) { stage.show(CHARTS[name].scene); }, function () { host.closest('figure').hidden = true; });
  }, { threshold: 0.3 }).observe(host);
});

/* #comp-3105 goes to that course in the graph */
function address() {
  var m = /^#([a-z]{4})-(\d{4})$/.exec(location.hash); if (!m) return;
  make('course').then(function (stage) {
    var k = stage.records.courses.code.indexOf(m[1].toUpperCase() + ' ' + m[2]); if (k < 0) return;
    document.getElementById('courses').scrollIntoView(); stage.trace(k);
  });
}
addEventListener('hashchange', address); address();
}());
