/* experience.js — 2026 as a chart. A square is a commit to a project on this site, stacked by week, and the jobs run
   underneath to the same scale. Jobs that started earlier or are still going run off the edges of the page. */
(function () {
'use strict';

var figure = document.querySelector('.year'), NS = 'http://www.w3.org/2000/svg', DAY = 864e5, WEEK = 7 * DAY;
var FROM = Date.UTC(2026, 0, 1), TO = Date.UTC(2027, 0, 1), MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var DATA = ['ontario-drive-test-map', 'carleton-course-map', 'loan-default-bayesian-network', 'rpi-packet-analyzer'];
var NAMED = ['carleton-course-map', 'ontario-drive-test-map', 'loan-default-bayesian-network', 'website'];      // these get a label
var NAMES = { ccss: 'CCSS course graph', website: 'This website' };
Site.projects.forEach(function (p) { NAMES[p.id] = p.short; });

function make(tag, attributes, parent, text) {
  var e = document.createElementNS(NS, tag); for (var k in attributes) e.setAttribute(k, attributes[k]);
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

fetch(Site.root + 'static/data/commits.json?v=1').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (file) {
  var weeks = [], most = 0, total = 0, caption = document.createElement('figcaption'), plot = document.createElement('div'), tip = document.createElement('div'), width = 0;
  file.forEach(function (p) { p[1].forEach(function (day) { var w = Math.floor((Date.parse(day) - FROM) / WEEK); (weeks[w] = weeks[w] || []).push({ of: p[0], day: day }); total++; }); });
  function rank(c) { var d = DATA.indexOf(c.of); return d < 0 ? 9 : d; }
  weeks.forEach(function (w) { w.sort(function (a, b) { return rank(a) - rank(b) || (a.of < b.of ? -1 : a.of > b.of ? 1 : 0); }); most = Math.max(most, w.length); });
  caption.textContent = 'Each square is one of the ' + total + ' commits I made to these projects in 2026, stacked by week. Data projects are blue, and the jobs run underneath.';
  tip.className = 'tip'; tip.hidden = true; figure.append(caption, plot); plot.appendChild(tip);

  function draw() {
    width = plot.clientWidth; if (!width) return;
    var small = width < 700, x = function (t) { return (t - FROM) / (TO - FROM) * width; }, week = x(FROM + WEEK), z, per;
    for (z = small ? 4 : 10; z > 2; z--) { per = Math.floor(week / z); if (per && Math.ceil(most / per) * z <= (small ? 200 : 270)) break; }
    var floor = Math.ceil(most / per) * z + 6, row = small ? 32 : 36, edge = figure.getBoundingClientRect().left, height = floor + 36 + Site.jobs.length * row, old = plot.querySelector('svg');
    var svg = make('svg', { width: width, height: height, viewBox: '0 0 ' + width + ' ' + height, role: 'group', 'aria-label': 'Commits by week in 2026, above a bar for each job' });

    weeks.forEach(function (list, w) {
      list.forEach(function (c, n) {
        make('rect', { x: Math.round(w * week) + (n % per) * z, y: floor - (Math.floor(n / per) + 1) * z, width: z - 1, height: z - 1, 'class': DATA.indexOf(c.of) >= 0 ? 'c on' : 'c', style: '--w:' + w, 'data-w': w, 'data-n': n }, svg);
      });
    });
    var taken = [];
    function top(w) { return floor - Math.ceil((weeks[w] || []).length / per) * z; }
    NAMED.forEach(function (name) {                                       // beside that project's busiest week, or above it where the next weeks are in the way
      var best = -1, count = 0, text, wide, x0, y0, room;
      weeks.forEach(function (list, w) { var n = list.filter(function (c) { return c.of === name; }).length; if (n > count) { count = n; best = w; } });
      if (small && name === 'website') return;
      text = make('text', { x: 0, y: 0, 'class': 'name' }, svg, NAMES[name]); wide = NAMES[name].length * 6.8;
      x0 = Math.round(best * week); y0 = top(best) + 11;
      room = function (a, b) {
        if (b > width || taken.some(function (t) { return a < t[1] + 8 && b > t[0] - 8 && Math.abs(y0 - t[2]) < 16; })) return false;
        for (var w = Math.max(0, Math.floor(a / week)); w <= Math.min(52, Math.floor(b / week)); w++) if (w !== best && top(w) < y0 + 6) return false;
        return true;
      };
      var right = x0 + per * z + 7;
      if (room(right - 3, right + wide)) x0 = right;
      else if (x0 > wide && room(x0 - 7 - wide, x0 - 4)) x0 -= 7 + wide;
      else { for (var w = best; w <= Math.min(51, Math.floor((x0 + wide) / week)); w++) y0 = Math.min(y0, top(w) + 1); y0 -= 8; x0 = Math.min(x0, width - wide); }
      text.setAttribute('x', x0); text.setAttribute('y', y0); taken.push([x0, x0 + wide, y0]);
    });
    make('path', { d: 'M0 ' + (floor + 2.5) + 'H' + width, 'class': 'axis' }, svg);
    MONTHS.forEach(function (m, k) { if (!small || k % 3 === 0) make('text', { x: x(Date.UTC(2026, k, 1)), y: floor + 21, 'class': 'month' }, svg, k ? m : m + ' 2026'); });

    Site.jobs.forEach(function (j, k) {
      var start = Date.parse(j.from), end = j.to ? Date.parse(j.to) + DAY : Infinity, a = start < FROM ? -edge : x(start), b = end > TO ? width + edge : x(end), y = floor + 34 + k * row, inside = Math.max(a, 0) + (start < FROM ? 0 : 11);
      var link = make('a', { href: '#' + j.id, 'class': 'job', 'data-job': j.id }, svg);
      make('rect', { x: a, y: y, width: b - a, height: row - 6 }, link);
      var name = make('text', { x: inside, y: y + (row - 6) / 2 + 4.5 }, link, small ? j.short : j.name + ', ' + j.short);
      make('text', { x: width, y: y + (row - 6) / 2 + 4.5, 'text-anchor': 'end', 'class': 'when' }, link, start < FROM ? (j.to ? '2024 to 2029' : small ? 'Since 2025' : 'Since September 2025') : '');
      link.fits = function () { if (start >= FROM && name.getComputedTextLength() > b - a - 20) { name.setAttribute('x', a - 8); name.setAttribute('text-anchor', 'end'); } };
    });
    if (old) old.replaceWith(svg); else plot.prepend(svg);
    Array.prototype.forEach.call(svg.querySelectorAll('.job'), function (l) { l.fits(); });
  }
  draw(); document.fonts.ready.then(draw);
  new ResizeObserver(function () { if (Math.abs(plot.clientWidth - width) > 1) draw(); }).observe(plot);

  /* the squares land week by week the first time the chart is seen */
  if (!Site.calm.matches) {
    new IntersectionObserver(function (e, o) { if (!e[e.length - 1].isIntersecting) return; o.disconnect(); figure.classList.add('lands'); setTimeout(function () { figure.classList.remove('lands'); }, 1700); }, { threshold: 0.35 }).observe(plot);
  }

  plot.addEventListener('pointermove', function (e) {
    var c = e.target.dataset && e.target.dataset.w ? weeks[e.target.dataset.w][e.target.dataset.n] : null; tip.hidden = !c; if (!c) return;
    var d = c.day.split('-'), box = plot.getBoundingClientRect(), half = 0;
    tip.innerHTML = '<b></b><span></span>'; tip.firstChild.textContent = NAMES[c.of] || c.of; tip.lastChild.textContent = Number(d[2]) + ' ' + MONTHS[d[1] - 1] + ' ' + d[0]; half = tip.offsetWidth / 2;
    tip.style.transform = 'translate(' + Math.round(Math.max(0, Math.min(box.width - half * 2, e.clientX - box.left - half))) + 'px,' + Math.round(e.clientY - box.top - tip.offsetHeight - 14) + 'px)';
  });
  plot.addEventListener('pointerleave', function () { tip.hidden = true; });

  /* a job's words and its bar point at each other */
  function pair(id, on) { Array.prototype.forEach.call(document.querySelectorAll('.job[data-job="' + id + '"], .jobs #' + id), function (e) { e.classList.toggle('is-on', on); }); }
  ['pointerover', 'pointerout', 'focusin', 'focusout'].forEach(function (type) {
    document.getElementById('experience').addEventListener(type, function (e) { var j = e.target.closest('.job, .jobs article'); if (j) pair(j.dataset.job || j.id, type === 'pointerover' || type === 'focusin'); });
  });
}).catch(function () { figure.remove(); });
}());
