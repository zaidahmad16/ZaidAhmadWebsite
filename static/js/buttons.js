/* buttons.js — a button fills with small squares from the spot you point at and empties towards where you leave. From the
   keyboard it fills from the middle, and a finger fills it for as long as it is down. The colours are in site.css. */
(function () {
'use strict';

var calm = matchMedia('(prefers-reduced-motion: reduce)'), KINDS = '.btn, .model-btn', TIME = 230, CELL = 6;

function noise(i) { var x = Math.sin(i * 57.3 + 12.9) * 43758.5453; return x - Math.floor(x); }

function Fill(b) {
  var cv = document.createElement('canvas'), c = cv.getContext('2d'), W = 0, H = 0, D = 1, cols = 0, rows = 0, when = [], at = 0, to = 0, raf = 0, last = 0;
  this.go = function () { /* a browser that draws nothing */ }; if (!c) return;
  cv.className = 'fill'; cv.setAttribute('aria-hidden', 'true');
  function stay() { if (cv.parentNode !== b) b.prepend(cv); }
  new MutationObserver(stay).observe(b, { childList: true });             // a label that changes takes the canvas with it, so it's put back

  function size() {
    stay();
    var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(window.devicePixelRatio || 1, 2); if (w === W && h === H && d === D) return;
    W = w; H = h; D = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); cols = Math.ceil(w / CELL); rows = Math.ceil(h / CELL);
  }
  /* when each square comes, 0 to 1, by how far it is from (x, y) with a little disorder */
  function aim(x, y) {
    var far = Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y)) || 1;
    for (var k = 0; k < cols * rows; k++) when[k] = Math.hypot((k % cols + 0.5) * CELL - x, (Math.floor(k / cols) + 0.5) * CELL - y) / far * 0.68 + noise(k) * 0.2;
  }
  function draw() {
    c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); if (!at) return;
    c.fillStyle = getComputedStyle(b).getPropertyValue('--fill').trim();
    if (at === 1) { c.fillRect(0, 0, W, H); return; }
    for (var k = 0; k < cols * rows; k++) {
      var z = Math.min(1, (at - when[k]) / 0.12) * CELL; if (z <= 0) continue;
      c.fillRect((k % cols) * CELL + (CELL - z) / 2, Math.floor(k / cols) * CELL + (CELL - z) / 2, z, z);
    }
  }
  function frame(now) {
    raf = 0; var d = Math.min(40, now - last || 16) / TIME; last = now;
    at = to > at ? Math.min(to, at + d) : Math.max(to, at - d); draw();
    if (at !== to) raf = requestAnimationFrame(frame);
  }
  this.go = function (full, x, y) {
    if (full && (b.disabled || b.getAttribute('aria-disabled') === 'true' || b.getAttribute('aria-pressed') === 'true')) return;
    size(); aim(x === undefined ? W / 2 : x, y === undefined ? H / 2 : y); to = full ? 1 : 0; b.classList.toggle('is-full', full);
    if (calm.matches) { at = to; draw(); } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
}

function fill(b) { return b.filler || (b.filler = new Fill(b)); }
function spot(b, e) { var r = b.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function button(t) { return t.closest && t.closest(KINDS); }
function on(name, f) { document.addEventListener(name, f, true); }

on('pointerover', function (e) { var b = button(e.target); if (!b || e.pointerType !== 'mouse' || b.contains(e.relatedTarget)) return; var p = spot(b, e); fill(b).go(true, p[0], p[1]); });
on('pointerout', function (e) { var b = button(e.target); if (!b || e.pointerType !== 'mouse' || b.contains(e.relatedTarget)) return; var p = spot(b, e); fill(b).go(false, p[0], p[1]); });
on('pointerdown', function (e) { var b = button(e.target); if (!b || e.pointerType === 'mouse') return; var p = spot(b, e); fill(b).go(true, p[0], p[1]); b.held = p; });
['pointerup', 'pointercancel'].forEach(function (n) { on(n, function (e) { var b = button(e.target); if (b && b.held) { var p = b.held; b.held = null; setTimeout(function () { fill(b).go(false, p[0], p[1]); }, 160); } }); });
on('focusin', function (e) { var b = button(e.target); if (b && b.matches(':focus-visible')) fill(b).go(true); });
on('focusout', function (e) { var b = button(e.target); if (b && b.filler && !b.matches(':hover')) fill(b).go(false); });
}());
