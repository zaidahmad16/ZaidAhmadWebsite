/* proj-filter.js — the projects list. With a mouse and a wide window, pointing at a name (or tabbing to
   it) shows that project's working model beside the list. On smaller or touch screens every project
   shows its own. Also runs the filter buttons. */
(function () {
'use strict';
var rows = Array.prototype.slice.call(document.querySelectorAll('.proj-row'));
var btns = document.querySelectorAll('.proj-filter-btn');
var work = document.getElementById('work');
if (!rows.length || !window.Models) return;
var side = window.matchMedia('(min-width: 1000px) and (hover: hover)');
var KEY = 'proj', current = rows[0], timer = 0;
try { current = rows.filter(function (r) { return slug(r) === sessionStorage.getItem(KEY); })[0] || current; } catch (e) {}

function slug(r) { return r.querySelector('.proj-row-link').getAttribute('href'); }
function sync() {
  var open = work.classList.contains('page--active');
  rows.forEach(function (r) {
    var on = r === current;
    r.classList.toggle('is-on', on);
    var show = open && !r.classList.contains('is-hidden') && (!side.matches || on), box = r.querySelector('.model');
    if (show || box._stage) Models.mount(box).set(show);
  });
}
function choose(r) {
  clearTimeout(timer);
  if (r === current) return;
  current = r; sync();
  try { sessionStorage.setItem(KEY, slug(r)); } catch (e) {}
}

rows.forEach(function (r) {
  var link = r.querySelector('.proj-row-link');
  // On the way to the model the pointer often crosses other names, so moving right waits a little longer
  link.addEventListener('pointermove', function (e) {
    if (!side.matches || e.pointerType === 'touch' || r === current) return;
    clearTimeout(timer);
    timer = setTimeout(choose, e.movementX > Math.abs(e.movementY) ? 260 : 50, r);
  });
  link.addEventListener('pointerleave', function () { clearTimeout(timer); });
  link.addEventListener('focus', function () { if (link.matches(':focus-visible')) choose(r); });
  r.addEventListener('click', function (e) { if (e.target.closest('a')) choose(r); });
});

btns.forEach(function (btn) {
  btn.addEventListener('click', function () {
    var filter = btn.dataset.filter;
    btns.forEach(function (b) {
      b.classList.toggle('is-active', b === btn);
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
    });
    rows.forEach(function (r) { r.classList.toggle('is-hidden', filter !== 'all' && r.dataset.cat.split(' ').indexOf(filter) < 0); });
    if (current.classList.contains('is-hidden')) current = rows.filter(function (r) { return !r.classList.contains('is-hidden'); })[0] || current;
    sync();
  });
});

new MutationObserver(sync).observe(work, { attributes: true, attributeFilter: ['class'] });
side.addEventListener('change', sync);
sync();
}());
