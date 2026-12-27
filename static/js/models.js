/* models.js — a small working model of each project, drawn on a canvas. The projects list and every
   project page use the same ones: <div class="model" data-model="route"></div>.
   A model is a function (m, ui) that returns { tick, draw, click, move, leave }. `m` is its stage
   (context, size, colours, say), `ui` adds real buttons and selects under the picture, so everything
   works from the keyboard too. Only the model on screen runs, and with reduced motion nothing moves
   by itself. Where the numbers come from is noted at the top of each model. */
(function () {
'use strict';

var DATA = window.MODEL_DATA || {};
var MONO = "'JetBrains Mono', monospace", SANS = "Inter, system-ui, sans-serif";
var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
var MODELS = {}, stages = [];

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rnd(n) { return Math.floor(Math.random() * n); }
function pick(a) { return a[rnd(a.length)]; }
function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

/* ─── The stage every model stands on ───────────────────────── */
function Stage(root) {
  var def = MODELS[root.dataset.model];
  if (!def || root._stage) return root._stage;
  var m = this, view = el('div', 'model-view'), cv = el('canvas'), bar = el('div', 'model-bar');
  var say = el('p', 'model-say'), live = el('p', 'model-live'), ctl = el('div', 'model-ctl');
  root._stage = m; m.root = root; m.on = false; m.seen = false; m.t = 0; m.touched = false;
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', def.label);
  live.setAttribute('role', 'status');
  view.appendChild(cv); bar.appendChild(say); bar.appendChild(ctl);
  root.textContent = ''; root.appendChild(view); root.appendChild(bar); root.appendChild(live);
  m.c = cv.getContext('2d'); m.col = {};
  m.say = function (s) { if (say.textContent !== s) say.textContent = s; };

  // after a control is used, screen readers hear the new result (not every tick of a running model)
  function used(fn) { return function (v) { m.touched = true; fn(v); m.paint(); live.textContent = say.textContent; }; }
  var ui = {
    btn: function (label, fn) {
      var b = el('button', 'model-btn', label); b.type = 'button'; var f = used(fn);
      b.addEventListener('click', function () { f(); }); ctl.appendChild(b); return b;
    },
    select: function (label, options, value, fn) {
      var l = el('label', 'model-field'), s = el('select'), f = used(fn);
      l.appendChild(el('span', '', label));
      options.forEach(function (o) { var e = el('option', '', o[1]); e.value = o[0]; s.appendChild(e); });
      s.value = value; s.addEventListener('change', function () { f(s.value); });
      l.appendChild(s); ctl.appendChild(l); return s;
    },
    range: function (label, min, max, value, fn) {
      var l = el('label', 'model-field'), r = el('input'), out = el('b', '', String(value)), f = used(fn);
      r.type = 'range'; r.min = min; r.max = max; r.value = value;
      r.addEventListener('input', function () { out.textContent = r.value; f(+r.value); });
      l.appendChild(el('span', '', label)); l.appendChild(r); l.appendChild(out); ctl.appendChild(l); return r;
    }
  };
  m.model = null;
  m.make = function () { if (!m.model) m.model = def.make(m, ui); };

  m.colours = function () {
    var st = getComputedStyle(document.documentElement);
    ['paper', 'paper-2', 'paper-3', 'ink', 'ink-2', 'ink-3', 'rule', 'line', 'accent', 'accent-ink', 'accent-dim', 'danger'].forEach(function (k) {
      m.col[k.replace(/-(\w)/, function (_, x) { return x.toUpperCase(); })] = st.getPropertyValue('--color-' + k).trim();
    });
  };
  m.size = function () {
    var w = view.clientWidth, h = view.clientHeight, d = Math.min(window.devicePixelRatio || 1, 2);
    if (!w || !h) return false;
    if (m.W !== w || m.H !== h || m.d !== d) {
      m.W = w; m.H = h; m.d = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      m.small = w < 520;
    }
    return true;
  };
  m.paint = function () {
    if (!m.size()) return;
    m.make();
    m.c.setTransform(m.d, 0, 0, m.d, 0, 0); m.c.clearRect(0, 0, m.W, m.H);
    m.c.lineCap = 'butt'; m.c.setLineDash([]);
    m.model.draw(m.c, m.W, m.H);
  };
  m.text = function (s, x, y, o) {
    o = o || {}; var c = m.c;
    c.font = (o.weight || 400) + ' ' + (o.size || 11) + 'px ' + (o.sans ? SANS : MONO);
    c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'middle'; c.fillStyle = o.color || m.col.ink2;
    c.fillText(s, x, y);
  };

  function at(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  cv.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch' || !m.model || !m.model.move) return; var p = at(e); cv.style.cursor = m.model.move(p[0], p[1]) ? 'pointer' : ''; m.paint(); });
  cv.addEventListener('pointerleave', function () { if (m.model && m.model.leave) { m.model.leave(); m.paint(); } });
  cv.addEventListener('click', function (e) { if (!m.model || !m.model.click) return; var p = at(e); m.touched = true; m.model.click(p[0], p[1]); m.paint(); });

  var raf = 0, last = 0;
  function frame(now) {
    raf = 0;
    if (!m.running()) { last = 0; return; }
    var dt = last ? Math.min((now - last) / 1000, 0.05) : 0; last = now; m.t += dt;
    if (m.model.tick(dt) !== false) m.paint();
    raf = requestAnimationFrame(frame);
  }
  m.running = function () { return m.on && m.seen && !document.hidden && !reduced.matches && m.model && m.model.tick; };
  m.wake = function () { if (m.on && m.seen && (!m.model || !m.W)) m.paint(); if (!raf && m.running()) { last = 0; raf = requestAnimationFrame(frame); } };
  m.set = function (on) { m.on = on; if (on) { m.paint(); m.wake(); } };
  new ResizeObserver(function () { if (m.on) { m.paint(); m.wake(); } }).observe(view);
  new IntersectionObserver(function (es) { m.seen = es[es.length - 1].isIntersecting; m.wake(); }).observe(view);
  m.colours(); stages.push(m);
}

/* ─── Shared drawing ────────────────────────────────────────── */
function box(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function arrow(c, x1, y1, x2, y2, head, ka, kb) {  // a flat curve that arrives horizontally; ka and kb say how long it stays level at each end
  var w = x2 - x1, k = Math.max(18, w * 0.45);
  c.beginPath(); c.moveTo(x1, y1); c.bezierCurveTo(x1 + (ka ? w * ka : k), y1, x2 - (kb ? w * kb : k), y2, x2 - (head || 0), y2); c.stroke();
  if (head) { c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - head, y2 - head * 0.55); c.lineTo(x2 - head, y2 + head * 0.55); c.closePath(); c.fillStyle = c.strokeStyle; c.fill(); }
}

/* ─── OntarioDriveTestMap ───────────────────────────────────────
   A real 8.8 km Canotek road test (models-data.js). Each street carries the number of separate public
   accounts that name it. Fewer than the slider asks for: dashed, never drawn like a confirmed street. */
MODELS.route = { label: 'Map of a road test route. Streets enough people described are solid, the rest are dashed.', make: function (m, ui) {
  var need = 4, total = DATA.accounts, pos = 0, hover = -1, len = 0, near = 0;
  var runs = DATA.route.map(function (r) {
    var p = [], L = 0, at = [0];
    for (var i = 0; i < r[2].length; i += 2) p.push([r[2][i], r[2][i + 1]]);
    for (i = 1; i < p.length; i++) { L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); at.push(L); }
    var o = { name: r[0], n: r[1], p: p, at: at, L: L, from: len }; len += L; return o;
  });
  var named = {}; runs.forEach(function (r) { if (!named[r.name] || named[r.name].L < r.L) named[r.name] = r; });
  var tags = Object.keys(named).map(function (k) { return named[k]; }).sort(function (a, b) { return b.L - a.L; });
  function along(r, d) {
    for (var i = 1; i < r.at.length - 1 && r.at[i] < d; i++);
    var f = (d - r.at[i - 1]) / ((r.at[i] - r.at[i - 1]) || 1), a = r.p[i - 1], b = r.p[i];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  function scale() { return Math.min(m.W / 2500, m.H / 2230); }
  function said() {
    if (hover >= 0) { var r = runs[hover]; return r.name + ': ' + (r.n ? 'named in ' + r.n + ' of ' + total + ' accounts' : 'nobody named it, the software filled it in'); }
    var ok = 0; runs.forEach(function (r) { if (r.n >= need) ok += r.L; });
    return (ok / 1000).toFixed(1) + ' of ' + (len / 1000).toFixed(1) + ' km confirmed. Dashed parts are not.';
  }
  ui.range('People who must agree', 1, 9, need, function (v) { need = v; });
  return {
    tick: function (dt) { pos = (pos + dt * 260) % len; },
    move: function (x, y) {
      var s = scale(), px = (x - m.W / 2) / s, py = (y - m.H / 2) / s; hover = -1; near = 26 / s;
      runs.forEach(function (r, i) {
        for (var k = 1; k < r.p.length; k++) {
          var a = r.p[k - 1], b = r.p[k], vx = b[0] - a[0], vy = b[1] - a[1], t = clamp(((px - a[0]) * vx + (py - a[1]) * vy) / (vx * vx + vy * vy || 1), 0, 1);
          var d = Math.hypot(px - a[0] - vx * t, py - a[1] - vy * t); if (d < near) { near = d; hover = i; }
        }
      });
    },
    leave: function () { hover = -1; },
    draw: function (c, W, H) {
      var s = scale(), X = function (v) { return W / 2 + v * s; }, Y = function (v) { return H / 2 + v * s; };
      c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = m.col.line; c.lineWidth = m.small ? 1.25 : 2; c.beginPath();
      DATA.streets.forEach(function (q) { c.moveTo(X(q[0]), Y(q[1])); c.lineTo(X(q[2]), Y(q[3])); }); c.stroke();
      runs.forEach(function (r, i) {
        var ok = r.n >= need;
        c.beginPath(); r.p.forEach(function (p, k) { c[k ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1])); });
        c.setLineDash([]); c.lineCap = 'round'; c.strokeStyle = m.col.paper2; c.lineWidth = 9; c.stroke();
        c.lineCap = ok ? 'round' : 'butt'; c.setLineDash(ok ? [] : [6, 5]);
        c.strokeStyle = i === hover ? m.col.ink : ok ? m.col.accent : m.col.ink3; c.lineWidth = ok ? 4 : 2.5; c.stroke();
      });
      c.setLineDash([]);
      var used = [];
      tags.slice(0, m.small ? 3 : 7).forEach(function (r) {
        var p = along(r, r.L / 2), label = r.name + '  ' + r.n, w = label.length * 6.7 + 14, x = clamp(X(p[0]) - w / 2, 6, W - w - 6), y = clamp(Y(p[1]) - 11, 6, H - 28);
        if (used.some(function (u) { return x < u[0] + u[2] + 4 && x + w + 4 > u[0] && Math.abs(y - u[1]) < 25; })) return;
        used.push([x, y, w]);
        box(c, x, y, w, 22, 4); c.fillStyle = m.col.paper; c.fill(); c.strokeStyle = m.col.line; c.lineWidth = 1; c.stroke();
        m.text(label, x + 7, y + 11.5, { color: r.n >= need ? m.col.ink : m.col.ink3 });
      });
      var r = runs[0]; runs.forEach(function (q) { if (q.from <= pos) r = q; });
      var car = along(r, pos - r.from);
      c.beginPath(); c.arc(X(car[0]), Y(car[1]), 6, 0, 7); c.fillStyle = m.col.ink; c.fill(); c.lineWidth = 2; c.strokeStyle = m.col.paper; c.stroke();
      m.text('Streets © OpenStreetMap', W - 8, H - 10, { align: 'right', color: m.col.ink3 });
      m.say(said());
    }
  };
} };

/* ─── Home Media Server ─────────────────────────────────────────
   Who can reach what, straight from the table on the project page. No real port numbers here. */
MODELS.firewall = { label: 'Requests hitting the server\u2019s firewall. From the internet, only WireGuard lets anything through.', make: function (m, ui) {
  var DOORS = ['WireGuard', 'Jellyfin', 'Request site', 'Media programs', 'Command line', 'Remote desktop'];
  var FROM = { net: ['The internet', [0]], phone: ['My phone, over WireGuard', [1, 2, 3]], house: ['Inside the house', [1, 2, 3, 4, 5]] };
  var who = 'net', packets = [], lit = [0, 0, 0, 0, 0, 0], hit = [0, 0, 0, 0, 0, 0], next = 0, inn = 0, out = 0;
  function send(i) { packets.push({ i: i, x: 0 }); }
  function reset() { packets = []; inn = out = 0; next = 0; if (reduced.matches) for (var i = 0; i < 6; i++) packets.push({ i: i, x: open(i) ? 0.8 : 0.4 }); }
  function open(i) { return FROM[who][1].indexOf(i) >= 0; }
  ui.select('Coming from', [['net', 'The internet'], ['phone', 'My phone, over WireGuard'], ['house', 'Inside the house']], who, function (v) { who = v; reset(); });
  ui.btn('Try every door', function () { if (reduced.matches) reset(); else for (var i = 0; i < 6; i++) send(i); });
  reset();
  return {
    tick: function (dt) {
      next -= dt;
      if (next <= 0) { send(who === 'phone' ? 1 + rnd(3) : rnd(6)); next = 0.16 + Math.random() * 0.3; }
      for (var i = 0; i < 6; i++) { lit[i] = Math.max(0, lit[i] - dt * 1.6); hit[i] = Math.max(0, hit[i] - dt * 3); }
      packets = packets.filter(function (p) {
        p.x += dt * 0.62;
        if (p.x > 0.46 && !open(p.i)) { hit[p.i] = 1; out++; return false; }
        if (p.x >= 1) { lit[p.i] = 1; inn++; return false; }
        return true;
      });
    },
    draw: function (c, W, H) {
      var top = 34, gap = (H - top - 18) / 6, x0 = 14, xw = Math.round(W * 0.46), x1 = W - (m.small ? 122 : 190), src = [x0 + 6, H / 2 + 8];
      var y = function (i) { return top + gap * (i + 0.5); };
      function path(p) {
        var gate = who === 'phone' ? y(0) : y(p.i), f = p.x;
        if (f < 0.46) { var a = f / 0.46, e = a * a * (3 - 2 * a); return [src[0] + (xw - src[0]) * a, src[1] + (gate - src[1]) * e]; }
        var b = (f - 0.46) / 0.54, g = b * b * (3 - 2 * b); return [xw + (x1 - xw) * b, gate + (y(p.i) - gate) * g];
      }
      m.text(FROM[who][0], x0, 16, { color: m.col.ink });
      m.text(m.small ? 'Firewall' : 'The laptop\u2019s firewall', xw, 16, { align: 'center', color: m.col.ink });
      for (var i = 0; i < 6; i++) {
        var gate = who === 'phone' ? i === 0 : open(i);
        if (gate) { c.setLineDash([2, 5]); c.lineWidth = 1; c.strokeStyle = m.col.accent; c.beginPath(); c.moveTo(xw, y(i) - gap * 0.36); c.lineTo(xw, y(i) + gap * 0.36); c.stroke(); c.setLineDash([]); }
        else { c.fillStyle = hit[i] > 0 ? m.col.danger : m.col.ink; c.fillRect(xw - 2.5, y(i) - gap * 0.42, 5, gap * 0.84); }
        var ok = open(i), bw = W - x1 - 14, bh = Math.min(gap * 0.66, 34);
        box(c, x1, y(i) - bh / 2, bw, bh, 4); c.fillStyle = lit[i] > 0.05 ? m.col.accent : m.col.paper; c.fill(); c.lineWidth = 1; c.strokeStyle = ok ? m.col.accent : m.col.line; c.stroke();
        m.text(DOORS[i], x1 + 10, y(i) + 0.5, { color: lit[i] > 0.05 ? m.col.accentInk : ok ? m.col.ink : m.col.ink3 });
      }
      c.beginPath(); c.arc(src[0], src[1], 5, 0, 7); c.fillStyle = m.col.ink; c.fill();
      packets.forEach(function (p) { var q = path(p); c.fillStyle = open(p.i) ? m.col.accent : m.col.ink3; c.fillRect(q[0] - 3.5, q[1] - 3.5, 7, 7); });
      m.say(who === 'net' ? 'Only WireGuard answers.' + (out ? ' ' + out + (out === 1 ? ' knock' : ' knocks') + ' ignored so far.' : ' Everything else is ignored.')
        : who === 'phone' ? 'Through the tunnel, my phone can watch, request and manage media.' : 'At home, everything else is reachable too.');
    }
  };
} };

/* ─── Loan default network ──────────────────────────────────────
   The graph the rule-ordered search learned on German Credit: all 21 features, all 31 arrows, and the
   20 probabilities it gives for default (demo.py, cutoff 0.2). */
MODELS.network = { label: 'The learned network: 21 features joined by 31 arrows. Only two arrows point at default.', make: function (m, ui) {
  var COLS = [['age', 'status and sex', 'foreign worker', 'dependents'],
    ['checking account', 'savings', 'credit history', 'existing credits', 'employment', 'job', 'housing', 'property', 'residence', 'telephone', 'other plans'],
    ['purpose', 'credit amount', 'loan length', 'installment rate', 'other debtors'], ['default']];
  var EDGES = [['dependents', 'checking account'], ['foreign worker', 'checking account'], ['credit amount', 'loan length'], ['checking account', 'credit history'], ['property', 'purpose'], ['purpose', 'credit amount'], ['telephone', 'credit amount'], ['checking account', 'savings'], ['age', 'employment'], ['credit amount', 'installment rate'], ['loan length', 'installment rate'], ['age', 'status and sex'], ['property', 'other debtors'], ['checking account', 'other debtors'], ['employment', 'residence'], ['housing', 'residence'], ['housing', 'property'], ['job', 'property'], ['credit history', 'other plans'], ['housing', 'other plans'], ['age', 'housing'], ['status and sex', 'housing'], ['credit history', 'existing credits'], ['employment', 'job'], ['dependents', 'job'], ['status and sex', 'dependents'], ['age', 'dependents'], ['job', 'telephone'], ['age', 'telephone'], ['checking account', 'default'], ['loan length', 'default']];
  var P = { A11: [37.5, 26.7, 52.3, 35.7, 73.7], A12: [26.6, 42.9, 35.7, 52.9, 57.7], A13: [20.0, 42.9, 25.0, 50.0, 28.6], A14: [7.9, 6.5, 17.0, 15.8, 22.9] };
  var acct = 'A11', term = 4, shown = P.A11[4], hover = null, pos = {};
  ui.select('Checking account', [['A11', 'Overdrawn'], ['A12', '0 to 200 DM'], ['A13', '200 DM or more'], ['A14', 'None']], acct, function (v) { acct = v; if (reduced.matches) shown = P[acct][term]; });
  ui.select('Loan length', [[0, 'Up to 12 months'], [1, '13 to 15 months'], [2, '16 to 24 months'], [3, '25 to 30 months'], [4, 'Over 30 months']], term, function (v) { term = +v; if (reduced.matches) shown = P[acct][term]; });
  function hot(n) { return n === 'checking account' || n === 'loan length' || n === 'default'; }
  function find(x, y) { var b = null, d = 26; Object.keys(pos).forEach(function (n) { var q = Math.hypot(pos[n][0] - x, pos[n][1] - y); if (q < d) { d = q; b = n; } }); return b; }
  return {
    tick: function (dt) { var to = P[acct][term], d = to - shown; if (Math.abs(d) < 0.05) { if (shown === to) return false; shown = to; } else shown += d * Math.min(1, dt * 9); },
    move: function (x, y) { hover = find(x, y); },
    click: function (x, y) { hover = find(x, y); },
    leave: function () { hover = null; },
    draw: function (c, W, H) {
      var top = m.small ? 14 : 34, xs = m.small ? [0.06, 0.24, 0.5, 0.79] : [0.05, 0.27, 0.55, 0.83];
      COLS.forEach(function (col, k) {
        var span = H - top - 14, step = Math.min(span / col.length, 74), y0 = top + (span - step * col.length) / 2;
        col.forEach(function (n, i) { pos[n] = [W * xs[k] + (k === 1 && i % 2 ? (m.small ? 12 : 26) : 0), y0 + step * (i + 0.5)]; });
      });
      if (!m.small) ['Fixed traits', 'Financial history', 'Loan terms', 'Outcome'].forEach(function (s, k) { m.text(s, W * xs[k] - 6, 16, { color: m.col.ink3 }); });
      EDGES.forEach(function (e) {
        var a = pos[e[0]], b = pos[e[1]], main = e[1] === 'default', on = hover && (e[0] === hover || e[1] === hover);
        c.strokeStyle = on ? m.col.ink : main ? m.col.accent : m.col.line; c.lineWidth = on || main ? 2 : 1;
        if (e[0] === 'checking account' && main) arrow(c, a[0] + 6, a[1], b[0] - 7, b[1], 8, 0.92, 0.16);
        else if (b[0] - a[0] > 40) arrow(c, a[0] + 6, a[1], b[0] - 7, b[1], main || on ? 8 : 0);
        else { var bend = 16 + Math.abs(b[1] - a[1]) * 0.12; c.beginPath(); c.moveTo(a[0] - 5, a[1]); c.bezierCurveTo(a[0] - bend, a[1], b[0] - bend, b[1], b[0] - 5, b[1]); c.stroke(); }
      });
      Object.keys(pos).forEach(function (n) {
        var p = pos[n]; c.beginPath(); c.arc(p[0], p[1], hot(n) ? 6 : 4, 0, 7); c.fillStyle = n === hover ? m.col.ink : hot(n) ? m.col.accent : m.col.ink3; c.fill();
        if (n === 'default' || (m.small && !hot(n) && n !== hover)) return;
        var w = n.length * 6.7 + 6, lx = p[0] + 11; if (m.small && n === 'loan length') lx = p[0] - w / 2;
        var ly = m.small && n === 'loan length' ? p[1] + 16 : p[1];
        c.fillStyle = m.col.paper2; c.fillRect(lx - 2, ly - 8, w, 16); m.text(n, lx + 1, ly + 0.5, { color: hot(n) || n === hover ? m.col.ink : m.col.ink3 });
      });
      var d = pos['default'], bw = Math.min(W - d[0] - 14, 130), bx = d[0] - 6;
      m.text(shown.toFixed(1) + '%', bx, d[1] - 36, { size: m.small ? 19 : 34, weight: 700, sans: true, color: m.col.ink });
      m.text(m.small ? 'default' : 'chance of default', bx, d[1] + 24, { color: m.col.ink2 });
      c.fillStyle = m.col.paper3; c.fillRect(bx, d[1] + 40, bw, 6); c.fillStyle = shown >= 20 ? m.col.danger : m.col.accent; c.fillRect(bx, d[1] + 40, bw * shown / 100, 6);
      c.fillStyle = m.col.ink; c.fillRect(bx + bw * 0.2, d[1] + 36, 1.5, 14); m.text(m.small ? '20%' : 'cutoff 20%', bx + bw * 0.2, d[1] + 60, { color: m.col.ink3 });
      var v = P[acct][term];
      m.say(hover && !hot(hover) ? 'Changing \u201c' + hover + '\u201d can\u2019t move the answer once the account and loan length are known.' : v.toFixed(1) + '% chance of default, so the loan is ' + (v >= 20 ? 'flagged.' : 'approved.'));
    }
  };
} };

/* ─── RPi Packet Analyzer ───────────────────────────────────────
   One DNS question for github.com, built byte by byte with real checksums. The MAC addresses are made up. */
MODELS.packet = { label: 'The 70 bytes of one DNS packet, decoded field by field.', make: function (m, ui) {
  function u16(v) { return [v >> 8 & 255, v & 255]; }
  function sum(b) { var s = 0; for (var i = 0; i < b.length; i += 2) s += b[i] * 256 + (b[i + 1] || 0); while (s >> 16) s = (s & 65535) + (s >> 16); return ~s & 65535; }
  var src = [10, 0, 0, 249], dst = [10, 0, 0, 1], name = [];
  ['github', 'com'].forEach(function (p) { name.push(p.length); p.split('').forEach(function (ch) { name.push(ch.charCodeAt(0)); }); }); name.push(0);
  var dns = [].concat(u16(0x7a2b), u16(0x0100), u16(1), u16(0), u16(0), u16(0), name, u16(1), u16(1));
  var udp = [].concat(u16(43941), u16(53), u16(8 + dns.length), [0, 0]);
  var us = sum([].concat(src, dst, [0, 17], u16(udp.length + dns.length), udp, dns)); udp[6] = us >> 8; udp[7] = us & 255;
  var ip = [].concat([0x45, 0], u16(20 + udp.length + dns.length), u16(0x1c46), u16(0x4000), [64, 17, 0, 0], src, dst), is = sum(ip); ip[10] = is >> 8; ip[11] = is & 255;
  var bytes = [].concat([2, 0, 0x5e, 0x10, 0, 1, 2, 0, 0x5e, 0x10, 0, 0xf9, 8, 0], ip, udp, dns);
  var hex = function (v) { return (v < 16 ? '0' : '') + v.toString(16); };
  var F = [[0, 6, 'Ethernet', 'To', 'the router'], [6, 6, 'Ethernet', 'From', 'a laptop'], [12, 2, 'Ethernet', 'Carries', 'IPv4'],
    [14, 1, 'IPv4', 'Version and header size', '4, 20 bytes'], [15, 1, 'IPv4', 'Priority', 'normal'], [16, 2, 'IPv4', 'Length', '56 bytes'], [18, 2, 'IPv4', 'ID', '7238'], [20, 2, 'IPv4', 'Flags', 'don\u2019t split'], [22, 1, 'IPv4', 'Hops left', '64'], [23, 1, 'IPv4', 'Carries', 'UDP'], [24, 2, 'IPv4', 'Checksum', 'correct'], [26, 4, 'IPv4', 'From', '10.0.0.249'], [30, 4, 'IPv4', 'To', '10.0.0.1'],
    [34, 2, 'UDP', 'From port', '43941'], [36, 2, 'UDP', 'To port', '53, which is DNS'], [38, 2, 'UDP', 'Length', '36 bytes'], [40, 2, 'UDP', 'Checksum', 'correct'],
    [42, 2, 'DNS', 'Question ID', '31275'], [44, 2, 'DNS', 'Flags', 'a question, look it up for me'], [46, 2, 'DNS', 'Questions', '1'], [48, 6, 'DNS', 'Answers so far', '0'], [54, 12, 'DNS', 'Name', 'github.com'], [66, 2, 'DNS', 'Asking for', 'an IPv4 address'], [68, 2, 'DNS', 'Class', 'internet']];
  var cur = 21, wait = 2.4, cell = [0, 0, 0, 0], tabs = [];
  function go(i) { cur = (i + F.length) % F.length; }
  function which(x, y) { var k = Math.floor((x - cell[0]) / cell[2]), r = Math.floor((y - cell[1]) / cell[3]), b = r * 16 + k; if (k < 0 || k > 15 || r < 0 || b >= bytes.length) return -1; for (var i = 0; i < F.length; i++) if (b >= F[i][0] && b < F[i][0] + F[i][1]) return i; return -1; }
  function layer(x, y) { for (var i = 0; i < tabs.length; i++) if (y > tabs[i][2] && y < tabs[i][2] + 26 && x > tabs[i][0] && x < tabs[i][0] + tabs[i][1]) return tabs[i][3]; return -1; }
  ui.btn('Previous', function () { go(cur - 1); }); ui.btn('Next field', function () { go(cur + 1); });
  return {
    tick: function (dt) { if (m.touched) return false; wait -= dt; if (wait > 0) return false; wait = 1.5; go(cur + 1); },
    move: function (x, y) { var i = which(x, y); if (i >= 0) { m.touched = true; go(i); return true; } return layer(x, y) >= 0; },
    click: function (x, y) { var i = which(x, y); if (i < 0) i = layer(x, y); if (i >= 0) go(i); },
    draw: function (c, W, H) {
      var f = F[cur], pad = m.small ? 10 : 24, cw = Math.min((W - pad * 2) / 16, 64), foot = m.small ? 62 : 96, ch = clamp((H - 46 - foot) / 5, 22, 58), x0 = (W - cw * 16) / 2, y0 = 44;
      cell = [x0, y0, cw, ch]; tabs = [];
      var tx = x0; ['Ethernet', 'IPv4', 'UDP', 'DNS'].forEach(function (l) {
        var on = f[2] === l, w = l.length * 7.4 + 20, first = 0; while (F[first][2] !== l) first++;
        m.text(l, tx + 2, 21, { size: 12, weight: on ? 500 : 400, color: on ? m.col.accent : m.col.ink3 }); if (on) { c.fillStyle = m.col.accent; c.fillRect(tx + 2, 32, l.length * 7.2, 2); }
        tabs.push([tx, w, 8, first]); tx += w;
      });
      bytes.forEach(function (b, i) {
        var x = x0 + (i % 16) * cw, y = y0 + Math.floor(i / 16) * ch, on = i >= f[0] && i < f[0] + f[1], own = F.some(function (q) { return q[2] === f[2] && i >= q[0] && i < q[0] + q[1]; });
        if (on) { c.fillStyle = m.col.accent; c.fillRect(x, y + 1, cw + 0.5, ch - 2); }
        m.text(hex(b), x + cw / 2, y + ch / 2 + 1, { align: 'center', size: m.small ? 11 : cw > 44 ? 17 : 13, color: on ? m.col.accentInk : own ? m.col.ink : m.col.ink3 });
      });
      var by = y0 + ch * 5 + (m.small ? 14 : 24);
      m.text(f[2] + ', ' + f[3].toLowerCase(), x0 + 2, by, { size: 12, color: m.col.ink2 });
      m.text(f[4], x0 + 2, by + (m.small ? 23 : 34), { size: m.small ? 17 : 28, weight: 700, sans: true, color: m.col.ink });
      m.say((f[1] === 1 ? 'Byte ' + f[0] : 'Bytes ' + f[0] + ' to ' + (f[0] + f[1] - 1)) + ' of 70. ' + f[2] + ', ' + f[3].toLowerCase() + ': ' + f[4] + '.');
    }
  };
} };

/* ─── ESP32 Tamagotchi ──────────────────────────────────────────
   The board's own sprites, screen colours and drain rates (BoardPet index.html and pet.py). */
MODELS.pet = { label: 'A pixel dragon on a small green screen, walking around.', make: function (m, ui) {
  var ADULT = ['.....#...#................', '.....#...#.......#........', '....#######.....###.......', '...###E####....#####......', '..##########..#######.....', '.###########.#########....', '#############.##########..', '.#.#.#.#####.....########.', '..........####.....#######', '...........####....#####..', '...........###############', '...........##############.', '............############.#', '............#.####..###..#', '...........##.####.###..#.', '..........###.###..###.##.', '..........###.###.###.....'];
  var ICON = { heart: ['.#.#.', '#####', '#####', '.###.', '..#..'], sick: ['.###.', '#.#.#', '#####', '.#.#.'], cloud: ['.##..', '####.', '#####', '.....', '#.#.#'], z: ['###', '..#', '.#.', '#..', '###'], meat: ['.##.', '####', '####', '.##.', '..#.', '..#.'], poop: ['..#..', '.##..', '.###.', '#####'], pill: ['.##.', '####', '#..#', '.##.'], star: ['..#..', '.###.', '#####', '.###.', '#.#.#'], note: ['..##', '..#.', '..#.', '###.', '##..'] };
  var EYES = { open: [[0, -1], [0, 0]], happy: [[-1, 0], [0, -1], [1, 0]], sad: [[-1, -1], [0, 0], [1, 0]], sleep: [[-1, 0], [0, 0], [1, 0]], sick: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]] };
  var s = { hunger: 80, happy: 80, energy: 90, clean: 100, poops: 0, acc: 0, zero: 0, sick: false, asleep: false };
  var beat = 0, frame = 0, x = null, face = -1, act = null, acts = 0, note = '';
  function step(dt) {                                                 // pet.py _step, seconds
    var slow = s.asleep ? 0.25 : 1, H = 3600;
    s.hunger = clamp(s.hunger - 100 * dt / (8 * H) * slow, 0, 100); s.happy = clamp(s.happy - 100 * dt / (10 * H) * slow * (s.sick ? 2 : 1), 0, 100); s.clean = clamp(s.clean - 100 * dt / (24 * H) * slow, 0, 100);
    if (s.asleep) { s.energy = clamp(s.energy + 100 * dt / (6 * H), 0, 100); if (s.energy >= 100) s.asleep = false; }
    else { s.energy = clamp(s.energy - 100 * dt / (14 * H) * (s.sick ? 1.5 : 1), 0, 100); if (s.energy <= 0) s.asleep = true; }
    s.acc += dt * slow; while (s.acc >= 3 * H) { s.acc -= 3 * H; if (s.poops < 4) { s.poops++; s.clean = clamp(s.clean - 20, 0, 100); } }
    s.zero = Math.min(s.hunger, s.happy, s.energy, s.clean) <= 0 ? s.zero + dt : 0; if (s.zero >= H || s.poops >= 3) s.sick = true;
  }
  function mood() { return s.asleep ? 'sleep' : s.sick ? 'sick' : Math.min(s.hunger, s.happy, s.clean) < 30 ? 'sad' : s.happy > 60 ? 'happy' : 'open'; }
  function does(k, msg) { act = k; acts = 6; note = msg; }
  ui.btn('Feed', function () { if (s.asleep) { note = 'Asleep. Turn the lights on first.'; return; } s.hunger = clamp(s.hunger + 35, 0, 100); s.energy = clamp(s.energy + 5, 0, 100); does('meat', ''); });
  ui.btn('Play', function () { if (s.asleep) { note = 'Asleep. Turn the lights on first.'; return; } s.happy = clamp(s.happy + 25, 0, 100); s.energy = clamp(s.energy - 8, 0, 100); does('heart', ''); });
  ui.btn('Clean', function () { s.poops = 0; s.clean = 100; does('star', ''); });
  ui.btn('Medicine', function () { if (!s.sick) { note = 'Not sick, no medicine needed.'; return; } s.sick = false; s.zero = 0; if (s.poops > 2) s.poops = 0; ['hunger', 'happy', 'clean'].forEach(function (k) { s[k] = Math.max(s[k], 25); }); does('pill', ''); });
  var lights = ui.btn('Lights off', function () { s.asleep = !s.asleep; note = ''; });
  ui.btn('Unplug for 8 hours', function () { for (var i = 0; i < 480; i++) step(60); note = 'Back after 8 hours. '; act = null; });
  return {
    tick: function (dt) {
      step(dt * 30); beat += dt; if (beat < 0.45) return false; beat = 0; frame++; if (acts > 0 && !--acts) act = null;
      if (frame % 2 === 0 && !s.asleep && !s.sick && x !== null) { var d = pick([face, face, 0, -face]); if (d) face = d; x += d * 2; }
    },
    draw: function (c, W, H) {
      var p = Math.max(5, Math.floor(H / 29)), cols = Math.ceil(W / p), rows = Math.ceil(H / p), g = Math.max(1, Math.round(p * 0.12)), grid = {};
      var px = function (a, b, v) { if (v === 0) delete grid[a + ',' + b]; else grid[a + ',' + b] = [a, b]; };
      var blit = function (r, ox, oy, flip, eyes) {
        var w = r[0].length, X = function (i) { return ox + (flip ? w - 1 - i : i); };
        r.forEach(function (row, y) { row.split('').forEach(function (ch, i) { if (ch !== '.') px(X(i), oy + y); }); });
        if (eyes) r.forEach(function (row, y) { var i = row.indexOf('E'); if (i >= 0) EYES[eyes].forEach(function (e) { px(X(i) + (flip ? -e[0] : e[0]), oy + y + e[1], 0); }); });
      };
      var sw = 26, lo = 8, hi = cols - sw - 22; if (hi < lo) hi = lo = Math.max(1, Math.round((cols - sw - 14) / 2));
      if (x === null) x = Math.round((lo + hi) / 2); if (x <= lo) { x = lo; face = 1; } if (x >= hi) { x = hi; face = hi === lo ? -1 : -1; }
      var md = mood(), by = rows - 17 - 3, bob = s.asleep || reduced.matches ? 0 : frame % 2, flip = face > 0, head = flip ? x + sw - 10 : x + 3, mouth = flip ? x + sw + 1 : x - 5;
      blit(ADULT, x, by + bob, flip, act === 'heart' ? 'happy' : md);
      if (act) blit(ICON[act], act === 'meat' || act === 'pill' ? mouth : act === 'star' ? 4 + acts * 7 : head, act === 'star' ? 2 : act === 'heart' ? by - 7 - acts % 2 : by + 3);
      else if (md === 'sleep') { blit(ICON.z, head, by - 6); if (frame % 2) blit(ICON.z, head + 5, by - 10 < 0 ? 0 : by - 10); }
      else if (md === 'sick') blit(ICON.sick, head, by - 6); else if (md === 'sad') blit(ICON.cloud, head, by - 6 - bob); else if (md === 'happy' && frame % 6 < 2) blit(ICON.note, head, by - 6);
      for (var i = 0; i < Math.min(s.poops, 3); i++) blit(ICON.poop, cols - 8 - i * 6, rows - 7);
      c.fillStyle = s.asleep ? '#6f7b62' : '#b4c3a0'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(37,48,33,.07)';
      for (var b = 0; b < rows; b++) for (var a = 0; a < cols; a++) if (!grid[a + ',' + b]) c.fillRect(a * p, b * p, p - g, p - g);
      c.fillStyle = '#253021'; Object.keys(grid).forEach(function (k) { c.fillRect(grid[k][0] * p, grid[k][1] * p, p - g, p - g); });
      lights.textContent = s.asleep ? 'Lights on' : 'Lights off';
      m.say((note || (s.sick ? 'Sick. It needs medicine. ' : '')) + (note.slice(-1) === '.' ? '' : 'Full ' + Math.round(s.hunger) + ', happy ' + Math.round(s.happy) + ', energy ' + Math.round(s.energy) + ', clean ' + Math.round(s.clean) + '.'));
    }
  };
} };

/* ─── Carleton Course Map ───────────────────────────────────────
   Real prerequisites from the map's own data. Where the calendar offers a choice, the CS course is used. */
MODELS.courses = { label: 'Carleton computer science courses joined by their prerequisites.', make: function (m, ui) {
  var C = { 'COMP 1405': ['Introduction to Computer Science I'], 'COMP 1406': ['Introduction to Computer Science II', 'COMP 1405'], 'COMP 1805': ['Discrete Structures I'], 'MATH 1104': ['Linear Algebra'],
    'COMP 2401': ['Introduction to Systems Programming', 'COMP 1406'], 'COMP 2402': ['Abstract Data Types and Algorithms', 'COMP 1406'], 'COMP 2404': ['Introduction to Software Engineering', 'COMP 2401'], 'COMP 2406': ['Fundamentals of Web Applications', 'COMP 1406'], 'COMP 2804': ['Discrete Structures II', 'COMP 1805'], 'COMP 2108': ['Applied Cryptography and Authentication', 'COMP 1406', 'COMP 2804'],
    'COMP 3000': ['Operating Systems', 'COMP 2401', 'COMP 2402'], 'COMP 3004': ['Object-Oriented Software Engineering', 'COMP 2401', 'COMP 2404', 'COMP 2406'], 'COMP 3005': ['Database Management Systems', 'COMP 1805', 'COMP 2402'], 'COMP 3007': ['Programming Paradigms', 'COMP 1805', 'COMP 2401', 'COMP 2402', 'COMP 2404', 'COMP 2406'], 'COMP 3105': ['Introduction to Machine Learning', 'COMP 2402', 'COMP 2404', 'COMP 2804', 'MATH 1104'], 'COMP 3106': ['Introduction to Artificial Intelligence', 'COMP 2402', 'COMP 2404', 'COMP 2804'], 'COMP 3804': ['Design and Analysis of Algorithms I', 'COMP 2402', 'COMP 2804'],
    'COMP 4004': ['Software Quality Assurance', 'COMP 3004'], 'COMP 4107': ['Neural Networks', 'COMP 3105', 'MATH 1104'], 'COMP 4108': ['Computer Systems Security', 'COMP 2108', 'COMP 3000'] };
  var ids = Object.keys(C), pos = {}, cur = 'COMP 4107', wait = 3.2, bw = 0, bh = 0, need, opens, tour = ['COMP 4107', 'COMP 1406', 'COMP 3005', 'COMP 4108', 'COMP 2804', 'COMP 3106'];
  function pre(id) { return C[id].slice(1); }
  function chain(id) { return pre(id).reduce(function (n, p) { return Math.max(n, 1 + chain(p)); }, 0); }
  function choose(id) {
    cur = id; need = {}; opens = {};
    (function up(x) { pre(x).forEach(function (p) { if (!need[p]) { need[p] = 1; up(p); } }); }(id));
    (function down(x) { ids.forEach(function (k) { if (pre(k).indexOf(x) >= 0 && !opens[k]) { opens[k] = 1; down(k); } }); }(id));
    sel.value = id;
  }
  var sel = ui.select('Course', ids.map(function (k) { return [k, k + ' ' + C[k][0]]; }), cur, function (v) { choose(v); });
  choose(cur);
  function find(x, y) { return ids.filter(function (k) { return Math.abs(pos[k][0] - x) < bw / 2 + 3 && Math.abs(pos[k][1] - y) < bh / 2 + 4; })[0]; }
  return {
    tick: function (dt) { if (m.touched) return false; wait -= dt; if (wait > 0) return false; wait = 3.2; choose(tour[(tour.indexOf(cur) + 1) % tour.length]); },
    move: function (x, y) { return !!find(x, y); },
    click: function (x, y) { var k = find(x, y); if (k) choose(k); },
    draw: function (c, W, H) {
      var cols = [[], [], [], []], top = 32; ids.forEach(function (k) { cols[+k[5] - 1].push(k); });
      bw = m.small ? 66 : Math.min(118, W * 0.17); bh = Math.min(30, (H - top - 10) / 7 - 8);
      cols.forEach(function (l, i) {
        var gap = (H - top - 8) / l.length, x = (m.small ? 15 : 24) + bw / 2 + i * (W - (m.small ? 22 : 48) - bw) / 3;
        m.text(m.small ? 'Year ' + (i + 1) : ['First year', 'Second year', 'Third year', 'Fourth year'][i], x - bw / 2, 15, { color: m.col.ink3 });
        l.forEach(function (k, j) { pos[k] = [x, top + gap * (j + 0.5)]; });
      });
      [0, 1].forEach(function (front) { ids.forEach(function (k) { pre(k).forEach(function (p) {
        var back = (need[p] || p === cur) && (need[k] || k === cur) && k !== p && (k === cur || need[k]) && !(p === cur), fwd = (p === cur || opens[p]) && opens[k];
        if (!!(back || fwd) !== !!front) return;
        c.strokeStyle = back ? m.col.accent : fwd ? m.col.ink2 : m.col.line; c.lineWidth = front ? 1.75 : 1; c.setLineDash(fwd ? [4, 4] : []);
        var a = pos[p], b = pos[k];
        if (b[0] - a[0] > 10) arrow(c, a[0] + bw / 2, a[1], b[0] - bw / 2, b[1], front ? 7 : 0);
        else { c.beginPath(); c.moveTo(a[0] - bw / 2, a[1]); c.bezierCurveTo(a[0] - bw / 2 - 18, a[1], b[0] - bw / 2 - 18, b[1], b[0] - bw / 2, b[1]); c.stroke(); }
      }); }); }); c.setLineDash([]);
      ids.forEach(function (k) {
        var p = pos[k], on = k === cur, hot = need[k] || opens[k]; box(c, p[0] - bw / 2, p[1] - bh / 2, bw, bh, 4);
        c.fillStyle = on ? m.col.accent : m.col.paper; c.fill(); c.lineWidth = 1; c.strokeStyle = on || need[k] ? m.col.accent : opens[k] ? m.col.ink2 : m.col.line; if (opens[k]) c.setLineDash([4, 4]); c.stroke(); c.setLineDash([]);
        m.text(k, p[0], p[1] + 0.5, { align: 'center', size: m.small ? 11 : 12, color: on ? m.col.accentInk : hot ? m.col.ink : m.col.ink3 });
      });
      var n = Object.keys(need).length, o = Object.keys(opens).length, t = chain(cur);
      m.say(C[cur][0] + '. ' + (n ? 'Needs ' + n + (n === 1 ? ' course' : ' courses') + ' first, at least ' + t + (t === 1 ? ' term.' : ' terms.') : 'Nothing needed first.') + (o ? ' Leads to ' + o + ' more here.' : ''));
    }
  };
} };

/* ─── Kernel patch ──────────────────────────────────────────────
   54 and 1020 Mbps, the measured speeds. Downloads run ten times faster than real time. */
MODELS.speed = { label: 'The same 1 GB file downloading before and after the fix.', make: function (m, ui) {
  var SPEED = 10, BITS = 8000, t = reduced.matches ? 14.81 : 0;
  ui.btn('Start again', function () { t = reduced.matches ? 14.81 : 0; });
  return {
    tick: function (dt) { t += dt; if (t > 148.1 / SPEED + 2.5) t = 0; },
    draw: function (c, W, H) {
      var pad = m.small ? 16 : 36, real = Math.min(t * SPEED, 148.1), bh = m.small ? 22 : 34;
      [['Before', 54], ['After', 1020]].forEach(function (r, i) {
        var y = H * (i ? 0.6 : 0.18), files = real * r[1] / BITS, whole = Math.floor(files + 0.001), part = i ? files - whole : Math.min(1, files);
        m.text(r[0], pad, y, { size: 13, sans: true, weight: 600, color: m.col.ink }); m.text(r[1] + ' Mbps', W - pad, y, { size: 13, align: 'right', color: i ? m.col.accent : m.col.ink2 });
        c.fillStyle = m.col.paper3; c.fillRect(pad, y + 18, W - pad * 2, bh); c.fillStyle = i ? m.col.accent : m.col.ink3; c.fillRect(pad, y + 18, (W - pad * 2) * part, bh);
        m.text(i ? whole + (whole === 1 ? ' file' : ' files') + ' of 1 GB finished' : whole ? 'First file finished' : 'First file, ' + Math.floor(part * 100) + '%', pad, y + 18 + bh + 18, { size: 12 });
      });
      m.say(Math.round(real) + ' seconds of downloading, shown ten times faster.');
    }
  };
} };

/* ─── Nintendo DS card ──────────────────────────────────────────
   main.c again: 64 random bars, counting sort writing one per step, over an 8 pixel grid. The bottom
   screen is the card's own picture, without its old graduation date. */
MODELS.ds = { label: 'Two DS screens. The left one sorts coloured bars, the right one is the business card.', make: function (m, ui) {
  var off = document.createElement('canvas'), o = off.getContext('2d'), card = new Image(), bars, sorted, done, hold, acc = 0, top = [0, 0, 0, 0];
  off.width = 256; off.height = 192;
  function shuffle() {
    bars = []; for (var i = 0; i < 64; i++) bars.push([rnd(152), 'rgb(' + rnd(31) * 8 + ',' + rnd(31) * 8 + ',' + rnd(31) * 8 + ')']);
    sorted = bars.map(function (b) { return b[0]; }).sort(function (a, b) { return a - b; }); done = 0; hold = 1.4;
    if (reduced.matches) { bars.forEach(function (b, i) { b[0] = sorted[i]; }); done = 64; }
  }
  shuffle(); card.onload = function () { m.paint(); }; card.src = (document.querySelector('.proj-page') ? '../' : '') + 'static/images/ds-card.png';
  ui.btn('Shuffle', shuffle);
  return {
    tick: function (dt) {
      if (done >= 64) { hold -= dt; if (hold < 0) shuffle(); else return false; return; }
      acc += dt; if (acc < 0.045) return false; acc = 0; bars[done][0] = sorted[done]; done++;
    },
    click: function (x, y) { if (x > top[0] && x < top[0] + top[2] && y > top[1] && y < top[1] + top[3]) shuffle(); },
    move: function (x, y) { return x > top[0] && x < top[0] + top[2] && y > top[1] && y < top[1] + top[3]; },
    draw: function (c, W, H) {
      o.fillStyle = '#000'; o.fillRect(0, 0, 256, 192); o.fillStyle = '#181818';
      for (var i = 0; i < 256; i += 8) o.fillRect(i, 0, 1, 192); for (i = 0; i < 192; i += 8) o.fillRect(0, i, 256, 1);
      bars.forEach(function (b, k) { o.fillStyle = b[1]; o.fillRect(k * 4, 192 - b[0], 4, b[0]); });
      var rim = m.small ? 7 : 16, s = Math.min((W - rim * 6) / 512, (H - rim * 4) / 192), w = 256 * s, h = 192 * s, y = (H - h) / 2, xl = W / 2 - w - rim * 1.25, xr = W / 2 + rim * 1.25;
      top = [xl, y, w, h]; c.imageSmoothingEnabled = c.getTransform().a * s < 2; c.imageSmoothingQuality = 'high';
      [xl, xr].forEach(function (x, k) {
        box(c, x - rim, y - rim, w + rim * 2, h + rim * 2, rim * 0.7); c.fillStyle = m.col.paper3; c.fill(); c.strokeStyle = m.col.line; c.lineWidth = 1; c.stroke();
        c.fillStyle = '#000'; c.fillRect(x, y, w, h); if (!k) c.drawImage(off, x, y, w, h); else if (card.complete && card.naturalWidth) c.drawImage(card, x, y, w, h);
      });
      m.say(done >= 64 ? 'Sorted. Next set coming up.' : 'Counting sort, bar ' + done + ' of 64.');
    }
  };
} };

/* ─── Ghost hunt ────────────────────────────────────────────────
   Willow House from house.c (13 rooms, same doors) and the 24 ghost types from defs.h. A thread has to
   hold both rooms to walk between them. The hunters' walking is simplified. */
MODELS.ghost = { label: 'Floor plan of a 13 room house with a ghost and four hunters moving through it.', make: function (m, ui) {
  var R = [['Van', 0, 2, 'Van'], ['Hallway', 1, 2, 'Hall'], ['Master Bedroom', 1, 0, 'Master'], ['Boy\u2019s Bedroom', 0, 0, 'Boy\u2019s'], ['Bathroom', 2, 0, 'Bath'], ['Basement', 1, 4, 'Bsmt'], ['Basement Hallway', 2, 4, 'B. hall'], ['Right Storage', 3, 4, 'R. store'], ['Left Storage', 3, 3, 'L. store'], ['Kitchen', 2, 2, 'Kitchen'], ['Living Room', 3, 2, 'Living'], ['Garage', 3, 1, 'Garage'], ['Utility Room', 3, 0, 'Utility']];
  var DOORS = [[0, 1], [1, 2], [1, 3], [1, 4], [1, 9], [1, 5], [5, 6], [6, 7], [6, 8], [9, 10], [9, 11], [11, 12]];
  var EV = ['EMF', 'orbs', 'radio', 'cold', 'fingerprints', 'writing', 'infrared'];
  var G = { Poltergeist: [4, 3, 5], 'the Mimic': [4, 3, 2], Hantu: [4, 3, 1], Jinn: [4, 3, 0], Phantom: [4, 6, 2], Banshee: [4, 6, 1], Goryo: [4, 6, 0], Bullies: [4, 5, 2], Myling: [4, 5, 0], Obake: [4, 1, 0], Yurei: [3, 6, 1], Oni: [3, 6, 0], Moroi: [3, 5, 2], Revenant: [3, 5, 1], Shade: [3, 5, 0], Onryo: [3, 2, 1], 'the Twins': [3, 2, 0], Deogen: [6, 5, 2], Thaye: [6, 5, 1], Yokai: [6, 2, 1], Wraith: [6, 2, 0], Raiju: [6, 1, 0], Mare: [5, 2, 1], Spirit: [5, 2, 0] };
  var near = R.map(function (_, i) { return DOORS.filter(function (d) { return d.indexOf(i) >= 0; }).map(function (d) { return d[0] === i ? d[1] : d[0]; }); });
  var th, evid, found, kind, ticks, waits, locks, wait, lure = -1, over, boxes = [], paused = false;
  function fresh() {
    kind = pick(Object.keys(G)); found = []; evid = {}; ticks = waits = 0; locks = {}; wait = 0; over = 0; lure = -1;
    th = [{ g: 1, at: 1 + rnd(12), from: 0, f: 1 }]; th[0].from = th[0].at;
    for (var i = 1; i < 5; i++) th.push({ id: i, at: 0, from: 0, f: 1, dev: (i * 2 + rnd(2)) % 7 });
  }
  function toward(a, b) { var q = [[a]], seen = {}; seen[a] = 1; while (q.length) { var p = q.shift(), l = p[p.length - 1]; if (l === b) return p[1]; near[l].forEach(function (n) { if (!seen[n]) { seen[n] = 1; q.push(p.concat(n)); } }); } }
  function step() {
    ticks++; locks = {};
    th.slice().sort(function () { return Math.random() - 0.5; }).forEach(function (t) {
      t.from = t.at; t.f = 1; t.wait = false;
      if (t.g) {
        if (Math.random() < 0.45) evid[t.at] = pick(G[kind]);
        if (lure === t.at) lure = -1; if (lure < 0 && Math.random() < 0.45) return;
      } else if (evid[t.at] !== undefined) {
        if (evid[t.at] === t.dev) { if (found.indexOf(t.dev) < 0) found.push(t.dev); delete evid[t.at]; }
        else if (Math.random() < 0.5) { t.dev = evid[t.at]; return; }
      }
      var to = t.g && lure >= 0 ? toward(t.at, lure) : pick(near[t.at]); if (to === undefined || (t.g && to === 0)) return;
      var a = Math.min(t.at, to), b = Math.max(t.at, to);              // lowest room first, the same order for every thread
      if (locks[a] || locks[b]) { t.wait = true; waits++; return; }
      locks[a] = locks[b] = t.g ? 'g' : t.id; t.at = to; t.f = 0;
    });
    if (found.length >= 3) over = 4;
  }
  function find(x, y) { for (var i = 1; i < boxes.length; i++) { var b = boxes[i]; if (x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3]) return i; } return -1; }
  fresh(); if (reduced.matches) for (var k = 0; k < 12; k++) { step(); th.forEach(function (t) { t.f = 1; }); if (over) fresh(); }
  if (reduced.matches) ui.btn('Next tick', function () { step(); th.forEach(function (t) { t.f = 1; }); });
  else { var pb = ui.btn('Pause', function () { paused = !paused; pb.textContent = paused ? 'Carry on' : 'Pause'; }); }
  ui.btn('New ghost', function () { fresh(); });
  return {
    tick: function (dt) {
      if (paused) return false;
      th.forEach(function (t) { t.f = Math.min(1, t.f + dt * 2.4); });
      if (over) { over -= dt; if (over <= 0) fresh(); return; }
      wait += dt; if (wait > 0.75) { wait = 0; step(); }
    },
    move: function (x, y) { return find(x, y) > 0; },
    click: function (x, y) { var i = find(x, y); if (i > 0) lure = i; },
    draw: function (c, W, H) {
      var padx = m.small ? 8 : 22, bw = Math.min(150, (W - padx * 2) / 4 - (m.small ? 10 : 26)), bh = Math.min(H / 5 - (m.small ? 12 : 16), 58), n = m.small ? 3 : 0;
      boxes = R.map(function (r) { return [padx + r[1] * (W - padx * 2 - bw) / 3, 8 + r[2] * (H - 16 - bh) / 4, bw, bh]; });
      var mid = function (i) { return [boxes[i][0] + bw / 2, boxes[i][1] + bh / 2]; };
      c.lineWidth = 2; c.strokeStyle = m.col.line; DOORS.forEach(function (d) { var a = mid(d[0]), b = mid(d[1]); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); });
      boxes.forEach(function (b, i) {
        var held = locks[i] && th.some(function (t) { return t.f < 1 && (t.at === i || t.from === i); });
        box(c, b[0], b[1], bw, bh, 4); c.fillStyle = held ? m.col.paper3 : m.col.paper; c.fill(); c.lineWidth = held ? 2 : 1; c.strokeStyle = held ? m.col.accent : lure === i ? m.col.ink : m.col.line; c.stroke();
        m.text(R[i][n], b[0] + 7, b[1] + 11, { color: held ? m.col.ink : m.col.ink3 });
        if (evid[i] !== undefined) { var ex = b[0] + bw - 9, ey = b[1] + bh - 9; c.fillStyle = m.col.accent; c.beginPath(); c.moveTo(ex, ey - 5); c.lineTo(ex + 5, ey); c.lineTo(ex, ey + 5); c.lineTo(ex - 5, ey); c.closePath(); c.fill(); }
      });
      var r = m.small ? 6 : 10;
      th.forEach(function (t, i) {
        var a = mid(t.from), b = mid(t.at), e = t.f * t.f * (3 - 2 * t.f), x = a[0] + (b[0] - a[0]) * e + (i - 2) * (r * 2.15), y = a[1] + (b[1] - a[1]) * e + bh * 0.17;
        c.beginPath();
        if (t.g) { c.arc(x, y - 1, r, Math.PI, 0); c.lineTo(x + r, y + r); c.lineTo(x + r / 2, y + r * 0.55); c.lineTo(x, y + r); c.lineTo(x - r / 2, y + r * 0.55); c.lineTo(x - r, y + r); c.closePath(); c.fillStyle = m.col.accent; c.fill(); c.fillStyle = m.col.accentInk; c.fillRect(x - r * 0.45, y - r * 0.3, r * 0.3, r * 0.4); c.fillRect(x + r * 0.2, y - r * 0.3, r * 0.3, r * 0.4); }
        else { c.arc(x, y, r, 0, 7); c.fillStyle = m.col.ink; c.fill(); m.text(String(t.id), x, y + 0.5, { align: 'center', size: m.small ? 9 : 12, weight: 500, color: m.col.paper }); }
      });
      var can = Object.keys(G).filter(function (g) { return found.every(function (f) { return G[g].indexOf(f) >= 0; }); });
      m.say(found.length >= 3 ? 'Found ' + found.map(function (f) { return EV[f]; }).join(', ') + '. It\u2019s ' + can[0] + '.' : 'Tick ' + ticks + ', ' + waits + ' waits, 0 deadlocks. ' + (found.length ? 'Found ' + found.map(function (f) { return EV[f]; }).join(' and ') + ', so ' + can.length + ' of 24 ghosts fit.' : 'No evidence yet.'));
    }
  };
} };

/* ─── Boot ──────────────────────────────────────────────────── */
function mount(root) { return root._stage || new Stage(root) && root._stage; }
window.Models = { mount: mount };
function all(fn) { stages.forEach(fn); }
function wakeAll() { all(function (m) { m.wake(); }); }
document.addEventListener('visibilitychange', wakeAll);
reduced.addEventListener('change', function () { all(function (m) { if (m.on) m.paint(); }); wakeAll(); });
new MutationObserver(function () { all(function (m) { m.colours(); if (m.on) m.paint(); }); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { all(function (m) { if (m.on) m.paint(); }); });
document.querySelectorAll('.proj-page .model').forEach(function (r) { var s = mount(r); if (s) s.set(true); });
}());
