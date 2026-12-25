/* transitions.js — small homepage transitions: the pill that glides between tabs and the magnetic "Get in touch" button.
   The others live with the control they belong to: theme toggle squash and send button in script.js,
   PDF skeleton in pdf-core.js. Styles are in styles.css. */
(function () {
'use strict';

var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ─── 1. Pill glide ──────────────────────────────────────────
   One tinted layer covers the whole group and is clipped to the active item, so moving the pill only
   animates clip-path. Watching the class means it follows every way of switching tabs (links,
   command palette, back button) without those having to know about it. */
function initGlide(group, itemSel, activeSel) {
  if (!group) return;
  var items = group.querySelectorAll(itemSel);
  var pill = document.createElement('span');
  pill.className = 'glide-pill';
  pill.setAttribute('aria-hidden', 'true');
  group.insertBefore(pill, group.firstChild);
  group.classList.add('has-glide');
  var placed = false;

  function place(animate) {
    var on = group.querySelector(activeSel);
    if (!on || !on.offsetWidth) { pill.style.opacity = '0'; placed = false; return; }
    var x = on.offsetLeft, y = on.offsetTop;
    var glide = animate && placed;
    if (!glide) pill.style.transition = 'none';
    pill.style.clipPath = 'inset(' + y + 'px ' + (group.clientWidth - x - on.offsetWidth) + 'px ' +
      (group.clientHeight - y - on.offsetHeight) + 'px ' + x + 'px round 999px)';
    pill.style.opacity = '1';
    if (!glide) { void pill.offsetWidth; pill.style.transition = ''; }
    placed = true;
  }

  place(false);
  var classes = new MutationObserver(function () { place(true); });
  var sizes = new ResizeObserver(function () { place(false); });   // web font arriving, window resized, filters wrapping
  sizes.observe(group);
  items.forEach(function (it) {
    classes.observe(it, { attributes: true, attributeFilter: ['class'] });
    sizes.observe(it);
  });
}

/* ─── 2. Magnetic button ─────────────────────────────────────
   Leans a few pixels toward a nearby pointer and springs back. Uses `translate`, so it adds to the
   button's own :active scale instead of replacing it. */
function initMagnet(btn, area) {
  if (!btn || !area || reduced || !finePointer) return;
  var REACH = 48, MAX_X = 6, MAX_Y = 4, STIFF = 0.16, DAMP = 0.72;
  var px = 0, py = 0, near = false, x = 0, y = 0, vx = 0, vy = 0, raf = 0, last = 0;

  function step(now) {
    var k = last ? Math.min((now - last) / 16.67, 2) : 1;           // same speed on 60 and 144 Hz screens
    last = now;
    var tx = 0, ty = 0;
    if (near) {
      var r = btn.getBoundingClientRect();
      var hw = r.width / 2, hh = r.height / 2;
      var dx = px - (r.left - x + hw), dy = py - (r.top - y + hh);  // from where the button rests
      if (Math.abs(dx) < hw + REACH && Math.abs(dy) < hh + REACH) {
        tx = dx / (hw + REACH) * MAX_X;
        ty = dy / (hh + REACH) * MAX_Y;
      }
    }
    vx = (vx + (tx - x) * STIFF * k) * Math.pow(DAMP, k);
    vy = (vy + (ty - y) * STIFF * k) * Math.pow(DAMP, k);
    x += vx * k; y += vy * k;
    if (Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(vx) + Math.abs(vy) < 0.02) {
      x = tx; y = ty; vx = vy = 0; raf = 0; last = 0;
    } else {
      raf = requestAnimationFrame(step);
    }
    btn.style.translate = x || y ? x.toFixed(2) + 'px ' + y.toFixed(2) + 'px' : '';
  }
  function wake() { if (!raf) raf = requestAnimationFrame(step); }

  area.addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; near = true; wake(); }, { passive: true });
  area.addEventListener('pointerleave', function () { near = false; wake(); });
}

function boot() {
  initGlide(document.querySelector('.sn-links'), '.sn-link', '.sn-link.active');
  initGlide(document.querySelector('.proj-filters'), '.proj-filter-btn', '.proj-filter-btn.is-active');
  initMagnet(document.querySelector('.id-btn--primary'), document.getElementById('about'));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
}());
