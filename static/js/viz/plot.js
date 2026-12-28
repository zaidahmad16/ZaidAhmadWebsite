/* plot.js — charts inside the write-ups. Each one is drawn from the table in its figure, so the numbers are in the page
   and only drawn here. The table stays, folded under the chart.

   <figure class="plot" data-plot="…"> with a table and a caption
     lines    the first column is x, every other column a line. th[data-at] is the row its name goes next to.
     ranges   name, value, then low and high once or twice. A row with a single cell starts a new group. For a table that
              has a value and its range in one cell, data-groups="2:Title|4:Title" says which columns to draw.
     bars     name, value
     squares  name, how many are blue, how many there are. Without a table, data-lit out of data-n.
   data-x names the x axis, data-min and data-max bound the values, data-on on a row or column makes it the blue one. */
(function () {
'use strict';

var NS = 'http://www.w3.org/2000/svg', say = Site.say, num = Site.num;
function make(tag, attributes, parent, text) {
  var e = document.createElementNS(NS, tag); for (var k in attributes) if (attributes[k] !== undefined) e.setAttribute(k, attributes[k]);
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
function text(cell) { return Site.french ? cell.textContent.replace(/(\d),(?=\d)/g, '$1.') : cell.textContent; }      // 0,83 is 0.83 in French
function number(cell) { return cell && /\d/.test(cell.textContent) ? parseFloat(text(cell).replace(/[^\d.\u2212-]/g, '').replace('\u2212', '-')) : null; }
function numbers(cell) { return (text(cell).match(/\d+(\.\d+)?/g) || []).map(parseFloat); }
function rowsOf(table) { return Array.prototype.slice.call(table.querySelectorAll('tbody tr')); }
function svgFor(W, H) { return make('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true' }); }
function step(from, to, most) { var s = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500].filter(function (v) { return (to - from) / v <= most; })[0] || 1, l = []; for (var v = Math.ceil(from / s - 1e-9) * s; v <= to + 1e-9; v += s) l.push(Math.round(v * 100) / 100); return l; }

var DRAW = {
  lines: function (f, table, W) {
    var small = W < 560, H = small ? 260 : 330, L = 36, R = 14, T = 14, B = 52, heads = Array.prototype.slice.call(table.querySelectorAll('thead th')).slice(1), data = rowsOf(table).map(function (r) { return Array.prototype.map.call(r.cells, number); });
    var lo = data[0][0], hi = data[data.length - 1][0], top = +f.dataset.max || 1, x = function (v) { return L + (v - lo) / (hi - lo) * (W - L - R); }, y = function (v) { return H - B - v / top * (H - B - T); }, svg = svgFor(W, H);
    step(0, top, small ? 3 : 5).forEach(function (v) { make('path', { d: 'M' + L + ' ' + (Math.round(y(v)) + 0.5) + 'H' + (W - R), 'class': 'grid' }, svg); make('text', { x: L - 10, y: y(v) + 4.5, 'text-anchor': 'end' }, svg, num(v)); });
    step(lo, hi, small ? 4 : 6).forEach(function (v) { make('text', { x: x(v), y: H - B + 21, 'text-anchor': 'middle' }, svg, num(v)); });
    make('text', { x: L, y: H - 6 }, svg, f.dataset.x);
    var mark = f.querySelector('[data-mark]'); if (mark) { var at = x(+mark.dataset.mark); make('path', { d: 'M' + at + ' ' + T + 'V' + (H - B), 'class': 'mark' }, svg); make('text', { x: at + 9, y: T + 12, 'class': 'strong' }, svg, mark.dataset.label); }
    heads.map(function (h, k) { return [h, k + 1]; }).sort(function (a, b) { return a[0].hasAttribute('data-on') - b[0].hasAttribute('data-on'); }).forEach(function (q) {
      var on = q[0].hasAttribute('data-on'), k = q[1], cls = on ? ' on' : k % 2 ? ' two' : '', row = data[+q[0].dataset.at || 0];
      make('path', { d: data.map(function (r, n) { return (n ? 'L' : 'M') + x(r[0]).toFixed(1) + ' ' + y(r[k]).toFixed(1); }).join(''), 'class': 'line' + cls }, svg);
      data.forEach(function (r) { make('rect', { x: x(r[0]) - 3.5, y: y(r[k]) - 3.5, width: 7, height: 7, 'class': 'dot' + cls }, svg); });
      make('text', { x: x(row[0]) + 11, y: y(row[k]) - 9, 'class': 'name' + cls }, svg, q[0].textContent);
    });
    var cross = make('path', { 'class': 'cross', visibility: 'hidden' }, svg);
    f.near = function (px) {                                              // everything measured at the nearest x
      var best = data.reduce(function (a, b) { return Math.abs(x(b[0]) - px) < Math.abs(x(a[0]) - px) ? b : a; }); cross.setAttribute('d', 'M' + x(best[0]) + ' ' + T + 'V' + (H - B)); cross.setAttribute('visibility', 'visible');
      return [x(best[0]), T, f.dataset.short + ' ' + num(best[0], 2), heads.map(function (h, k) { return h.textContent + ' ' + num(best[k + 1], 2); }).join('<br>')];
    };
    f.away = function () { cross.setAttribute('visibility', 'hidden'); };
    return svg;
  },

  ranges: function (f, table, W) {
    var small = W < 560, rows = [], L = small ? 0 : 208, R = 56, row = small ? 44 : 32, head = 34, y = 0, min = +f.dataset.min, max = +f.dataset.max, digits = f.dataset.digits === undefined ? 2 : +f.dataset.digits, spots = [], ends;
    function show(v) { return num(v, digits); }
    if (f.dataset.groups) f.dataset.groups.split('|').forEach(function (g) {
      var at = parseInt(g, 10); rows.push({ title: g.slice(g.indexOf(':') + 1) }); rowsOf(table).forEach(function (r) { rows.push({ name: r.cells[0].textContent, v: numbers(r.cells[at]), on: r.hasAttribute('data-on') }); });
    }); else rowsOf(table).forEach(function (r) { rows.push(r.cells.length === 1 ? { title: r.cells[0].textContent } : { name: r.cells[0].textContent, v: Array.prototype.slice.call(r.cells, 1).map(number), on: r.hasAttribute('data-on') }); });
    var H = rows.reduce(function (h, r) { return h + (r.title ? head + (h ? 14 : 0) : row); }, 0) + 50, svg = svgFor(W, H), x = function (v) { return L + 4 + (v - min) / (max - min) * (W - L - R - 8); }, grid = make('g', {}, svg);
    rows.forEach(function (r) {
      if (r.title) { y += y ? 14 : 0; make('text', { x: 0, y: y + 16, 'class': 'strong' }, svg, r.title); y += head; return; }
      var v = r.v, mid = y + (small ? 31 : row / 2), cls = r.on ? ' on' : '', word = r.on ? 'strong' : 'label';
      make('text', { x: 0, y: small ? y + 15 : mid + 4.5, 'class': word }, svg, r.name);
      if (v.length > 4) make('path', { d: 'M' + x(v[3]) + ' ' + mid + 'H' + x(v[4]), 'class': 'thin' + cls }, svg);
      if (v.length > 2) make('path', { d: 'M' + x(v[1]) + ' ' + mid + 'H' + x(v[2]), 'class': 'thick' + cls }, svg);
      make('rect', { x: x(v[0]) - 5, y: mid - 5, width: 10, height: 10, 'class': 'dot' + cls }, svg);
      make('text', { x: W, y: mid + 4.5, 'text-anchor': 'end', 'class': word }, svg, show(v[0]));
      spots.push([y, y + row, x(v[0]), mid, r.name, show(v[0]) + (v.length > 2 ? '<br>' + say('{low} to {high}', { low: show(v[1]), high: show(v[2]) }) : '') + (v.length > 4 ? '<br>' + say('{low} to {high} at worst', { low: show(v[3]), high: show(v[4]) }) : '')]); y += row;
    });
    ends = y; step(min, max, small ? 4 : 7).forEach(function (v) { make('path', { d: 'M' + (Math.round(x(v)) + 0.5) + ' ' + head * 0.75 + 'V' + (ends + 4), 'class': 'grid' }, grid); make('text', { x: x(v), y: ends + 22, 'text-anchor': 'middle' }, svg, num(v)); });
    make('text', { x: L + 4, y: ends + 44 }, svg, f.dataset.x);
    f.near = function (px, py) { var s = spots.filter(function (s) { return py >= s[0] && py < s[1]; })[0]; return s ? [s[2], s[3] - 4, s[4], s[5]] : null; };
    return svg;
  },

  bars: function (f, table, W) {
    var small = W < 560, rows = rowsOf(table), L = small ? 0 : 236, row = small ? 52 : 40, H = rows.length * row, svg = svgFor(W, H), most = Math.max.apply(null, rows.map(function (r) { return number(r.cells[1]); }));
    rows.forEach(function (r, k) {
      var v = number(r.cells[1]), on = r.hasAttribute('data-on'), y = k * row, w = Math.max(2, v / most * (W - L)), top = small ? y + 25 : y + 9, inside = w > 130;
      make('text', { x: 0, y: small ? y + 16 : y + 25, 'class': on ? 'strong' : 'label' }, svg, r.cells[0].textContent);
      make('rect', { x: L, y: top, width: w, height: 22, 'class': 'length' + (on ? ' on' : '') }, svg);
      make('text', { x: inside ? L + w - 9 : L + w + 9, y: top + 16, 'text-anchor': inside ? 'end' : 'start', 'class': inside ? 'in' + (on ? ' on' : '') : 'strong' }, svg, r.cells[1].textContent);
    });
    return svg;
  },

  squares: function (f, table, W) {
    var small = W < 560, rows = table ? rowsOf(table).map(function (r) { return [r.cells[0].textContent, number(r.cells[1]), number(r.cells[2])]; }) : [['', +f.dataset.lit, +f.dataset.n]];
    var L = table && !small ? 160 : 0, head = table && small ? 24 : 0, most = Math.max.apply(null, rows.map(function (r) { return r[2]; })), p = table ? Math.max(12, Math.min(16, Math.floor((W - L - 80) / most))) : small ? 8 : 10;
    var z = p - (table ? 3 : 2), y = 0, across = Math.floor((W - L - (table ? 80 : 0)) / p), d = ['', ''], svg = svgFor(W, 10);
    rows.forEach(function (r) {
      var down = Math.ceil(r[2] / across);
      if (r[0]) { make('text', { x: 0, y: y + 14, 'class': 'label' }, svg, r[0]); y += head; make('text', { x: L + Math.min(across, r[2]) * p + 8, y: y + 12, 'class': 'strong' }, svg, say('{n} of {all}', { n: r[1], all: r[2] })); }
      for (var i = 0; i < r[2]; i++) d[i < r[1] ? 1 : 0] += 'M' + (L + (i % across) * p) + ' ' + (y + Math.floor(i / across) * p) + 'h' + z + 'v' + z + 'h-' + z + 'z';
      y += down * p + (table ? 16 : 0);
    });
    make('path', { d: d[0], 'class': 'unit' }, svg); make('path', { d: d[1], 'class': 'unit on' }, svg);
    y -= table ? 16 : 0; svg.setAttribute('height', y); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + y);
    return svg;
  }
};

Array.prototype.forEach.call(document.querySelectorAll('.plot'), function (f) {
  var table = f.querySelector('table'), view = document.createElement('div'), tip = document.createElement('div'), width = 0;
  view.className = 'plot-view'; tip.className = 'tip'; tip.hidden = true; f.prepend(view);
  if (table) {                                                            // the numbers themselves, one press away
    var fold = document.createElement('details'), sum = document.createElement('summary'), wrap = table.closest('.pp-table-wrap') || table; sum.textContent = say('Show the numbers');
    wrap.before(fold); fold.append(sum, wrap);
  }
  function draw() { var w = Math.floor(view.clientWidth); if (!w || w === width) return; width = w; view.replaceChildren(DRAW[f.dataset.plot](f, table, w), tip); tip.hidden = true; }
  new ResizeObserver(draw).observe(view); draw();
  view.addEventListener('pointermove', function (e) {
    if (!f.near) return;
    var r = view.getBoundingClientRect(), s = f.near(e.clientX - r.left, e.clientY - r.top); tip.hidden = !s; if (!s) return;
    tip.innerHTML = '<b></b><span></span>'; tip.firstChild.textContent = s[2]; tip.lastChild.innerHTML = s[3];
    var x = s[0] + 14 + tip.offsetWidth > width ? s[0] - 14 - tip.offsetWidth : s[0] + 14; tip.style.transform = 'translate(' + Math.round(Math.max(0, x)) + 'px,' + Math.round(s[1]) + 'px)';
  });
  view.addEventListener('pointerleave', function () { tip.hidden = true; if (f.away) f.away(); });
});
}());
