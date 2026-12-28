/* models/stage.js — what every small working model stands on. <div class="model" data-model="pet"></div> becomes a canvas
   with a line of text and real buttons under it, so everything works from the keyboard too.

   The other files in this folder each add one model with Models.add(name, { label, make }).
     make(m, ui)   returns { tick, draw, click, move, leave, key }
     m             the canvas context, its size, the page's colours, m.say() for the line of text and m.text() to draw words
     ui            adds buttons, lists and sliders. ui.hold is a button to keep pressed, ui.over one that lies on the picture
   Both look up the French for what they are given. Words that change on the way there go through Site.say first.
   A model is made when it comes near the screen, runs only while it is on it, and with reduced motion nothing moves by
   itself. */
(function () {
'use strict';

var SANS = 'Inter, system-ui, sans-serif', MONO = "'JetBrains Mono', monospace";
var calm = matchMedia('(prefers-reduced-motion: reduce)');
var DEFS = {}, stages = [];

function rnd(n) { return Math.floor(Math.random() * n); }
function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

function Stage(root) {
  var def = DEFS[root.dataset.model], m = this, view = el('div', 'model-view'), cv = el('canvas'), bar = el('div', 'model-bar');
  var say = el('p', 'model-say'), live = el('p', 'model-live'), ctl = el('div', 'model-ctl');
  root.model = m; m.root = root; m.on = false; m.seen = false; m.t = 0; m.touched = false; m.model = null;
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', Site.say(def.label)); live.setAttribute('role', 'status');
  view.appendChild(cv); bar.append(say, ctl); root.replaceChildren(view, bar, live);
  m.c = cv.getContext('2d'); m.col = {};
  m.say = function (s, put) { s = Site.say(s, put); if (say.textContent !== s) say.textContent = s; };

  // after a control is used, screen readers hear the new result (not every tick of a running model)
  function used(fn) { return function (v) { m.touched = true; fn(v); m.paint(); live.textContent = say.textContent; }; }
  function field(label, control) { var l = el('label', 'model-field'); l.append(el('span', '', Site.say(label)), control); ctl.appendChild(l); return l; }
  var ui = {
    btn: function (label, fn) {
      var b = el('button', 'model-btn', Site.say(label)), f = used(fn); b.type = 'button';
      b.addEventListener('click', function () { f(); }); ctl.appendChild(b); return b;
    },
    /* One square fills for every step while it's held, and letting go ends it there. step(n) runs after each square and end(n)
       at the end. Enter and the space bar can be held too. A click that nobody held, from a screen reader, does all of it. */
    hold: function (label, most, step, end) {
      var b = el('button', 'model-btn model-hold', Site.say(label)), row = el('span'), n = 0, timer = 0, held = false; b.type = 'button'; row.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < most; i++) row.appendChild(el('i'));
      b.appendChild(row); ctl.appendChild(b);
      function show(k) { Array.prototype.forEach.call(row.children, function (s, at) { s.className = at < k ? 'is-on' : ''; }); }
      function next() { n++; step(n); m.paint(); if (n < most) show(n + 1); else stop(); }
      function begin() { if (held) return; held = m.touched = true; n = 0; step(0); m.paint(); show(1); timer = setInterval(next, Models.HOUR); }
      function stop() { if (!held) return; held = false; clearInterval(timer); show(0); end(n); m.paint(); live.textContent = say.textContent; }
      b.addEventListener('pointerdown', function (e) { if (e.button) return; b.setPointerCapture(e.pointerId); begin(); });
      ['pointerup', 'pointercancel', 'blur'].forEach(function (name) { b.addEventListener(name, stop); });
      b.addEventListener('keydown', function (e) { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (!e.repeat) begin(); });
      b.addEventListener('keyup', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stop(); } });
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });               // a long press on a phone
      b.addEventListener('click', function (e) { if (e.detail || held) return; step(0); for (var k = 1; k <= most; k++) step(k); end(most); m.paint(); live.textContent = say.textContent; });
      return b;
    },
    /* the picture says where it lies, with b.at(x, y, w, h) */
    over: function (label, fn) {
      var b = el('button', 'model-over'), f = used(fn), was = ''; b.type = 'button'; b.title = Site.say(label); b.setAttribute('aria-label', b.title);
      b.addEventListener('click', function () { f(); }); view.appendChild(b);
      b.at = function (x, y, w, h) { var now = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px'; if (now !== was) b.style.cssText = was = now; };
      return b;
    },
    select: function (label, options, value, fn) {
      var s = el('select'), f = used(fn);
      options.forEach(function (o) { var e = el('option', '', Site.say(o[1])); e.value = o[0]; s.appendChild(e); });
      s.value = value; s.addEventListener('change', function () { f(s.value); }); field(label, s); return s;
    },
    range: function (label, min, max, value, fn) {
      var r = el('input'), out = el('b', '', String(value)), f = used(fn);
      r.type = 'range'; r.min = min; r.max = max; r.value = value;
      r.addEventListener('input', function () { out.textContent = r.value; f(+r.value); }); field(label, r).appendChild(out); return r;
    }
  };

  m.colours = function () {
    var css = getComputedStyle(document.documentElement);
    ['paper', 'paper-2', 'paper-3', 'ink', 'ink-2', 'ink-3', 'rule', 'line', 'accent', 'accent-ink'].forEach(function (k) {
      m.col[k.replace(/-(\w)/, function (_, x) { return x.toUpperCase(); })] = css.getPropertyValue('--color-' + k).trim();
    });
  };
  function size() {
    var w = view.clientWidth, h = view.clientHeight, d = Math.min(window.devicePixelRatio || 1, 2);
    if (!w || !h) return false;
    if (m.W !== w || m.H !== h || m.d !== d) { m.W = w; m.H = h; m.d = d; m.small = w < 520; cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    return true;
  }
  m.paint = function () {
    if (!size()) return;
    if (!m.model) { m.model = def.make(m, ui); if (m.model.key) cv.tabIndex = 0; }
    m.c.setTransform(m.d, 0, 0, m.d, 0, 0); m.c.clearRect(0, 0, m.W, m.H); m.c.lineCap = 'butt'; m.c.setLineDash([]);
    m.model.draw(m.c, m.W, m.H);
  };
  m.font = function (o) { m.c.font = (o && o.weight || 400) + ' ' + (o && o.size || 13) + 'px ' + (o && o.mono ? MONO : SANS); };
  m.text = function (s, x, y, o) {
    var c = m.c; s = Site.say(s); m.font(o); c.textAlign = o && o.align || 'left'; c.textBaseline = 'middle'; c.fillStyle = o && o.color || m.col.ink2; c.fillText(s, x, y);
    return c.measureText(s).width;
  };

  function at(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  cv.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch' || !m.model || !m.model.move) return; var p = at(e); cv.style.cursor = m.model.move(p[0], p[1]) ? 'pointer' : ''; m.paint(); });
  cv.addEventListener('pointerleave', function () { if (m.model && m.model.leave) { m.model.leave(); m.paint(); } });
  cv.addEventListener('keydown', function (e) { if (!m.model || !m.model.key || e.ctrlKey || e.metaKey || e.altKey || !m.model.key(e.key)) return; e.preventDefault(); m.touched = true; m.paint(); live.textContent = say.textContent; });
  cv.addEventListener('click', function (e) { if (!m.model || !m.model.click) return; var p = at(e); m.touched = true; m.model.click(p[0], p[1]); m.paint(); });

  var raf = 0, last = 0;
  function running() { return m.on && m.seen && !document.hidden && !calm.matches && m.model && m.model.tick; }
  function frame(now) {
    raf = 0;
    if (!running()) { last = 0; return; }
    var dt = last ? Math.min((now - last) / 1000, 0.05) : 0; last = now; m.t += dt;
    if (m.model.tick(dt) !== false) m.paint();
    raf = requestAnimationFrame(frame);
  }
  m.wake = function () { if (m.on && m.seen && (!m.model || !m.W)) m.paint(); if (!raf && running()) { last = 0; raf = requestAnimationFrame(frame); } };
  m.set = function (on) { m.on = on; if (on) { m.paint(); m.wake(); } };
  new ResizeObserver(function () { if (m.on) { m.paint(); m.wake(); } }).observe(view);
  new IntersectionObserver(function (list) { m.seen = list[list.length - 1].isIntersecting; m.wake(); }).observe(view);
  m.colours(); stages.push(m);
}

var near = new IntersectionObserver(function (list) { list.forEach(function (e) { (e.target.model || new Stage(e.target) && e.target.model).set(e.isIntersecting); }); }, { rootMargin: '80px' });
window.Models = {
  HOUR: 220,                                                               // how long ui.hold takes for one square, in ms. site.css has it too.
  calm: calm, rnd: rnd, pick: function (a) { return a[rnd(a.length)]; }, clamp: function (v, a, b) { return v < a ? a : v > b ? b : v; },
  box: function (c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); },
  defs: DEFS,
  add: function (name, def) { DEFS[name] = def; document.querySelectorAll('.model[data-model="' + name + '"]').forEach(function (e) { near.observe(e); }); }
};

function all(fn) { return function () { stages.forEach(fn); }; }
document.addEventListener('visibilitychange', all(function (m) { m.wake(); }));
calm.addEventListener('change', all(function (m) { if (m.on) m.paint(); m.wake(); }));
new MutationObserver(all(function (m) { m.colours(); if (m.on) m.paint(); })).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
document.fonts.ready.then(all(function (m) { if (m.on) m.paint(); }));
}());
