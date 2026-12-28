/* means.js — words that explain themselves. <abbr class="means" title="what it means"> becomes a button that opens a small
   note, by pointing at it, tapping it or pressing Enter. Without this script the title still shows on a computer. */
(function () {
'use strict';

var note = null, asked = null, shutAt = 0;
function shut() { if (!asked) return; asked.setAttribute('aria-expanded', 'false'); note.remove(); asked = null; shutAt = performance.now(); }
function explain(b) {
  if (asked === b) return; shut(); asked = b;
  if (!note) { note = document.createElement('span'); note.className = 'means-card'; note.id = 'means-card'; note.setAttribute('role', 'note'); }
  note.textContent = b.dataset.means; b.setAttribute('aria-expanded', 'true'); b.after(note);
  note.style.left = note.style.top = '0'; var at = b.getClientRects()[0], base = note.offsetParent.getBoundingClientRect(), w = note.offsetWidth, h = note.offsetHeight;
  var x = Math.max(16, Math.min(document.documentElement.clientWidth - w - 16, at.left)), below = at.bottom + 8 + h < innerHeight;
  note.style.left = x - base.left - note.offsetParent.clientLeft + 'px'; note.style.top = (below ? at.bottom + 8 : at.top - h - 8) - base.top + 'px';
  if (!Site.moves() || performance.now() - shutAt < 250) return;          // the next word along gets its note at once
  note.style.transformOrigin = at.left + at.width / 2 - x + 'px ' + (below ? 0 : h) + 'px';      // it grows out of the word
  note.animate([{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'none' }], { duration: 150, easing: Site.OUT });
}
/* A browser may break the line on both sides of a button, so the bracket before it and the comma after it are tied to it */
function tie(b) {
  var was = b.previousSibling, next = b.nextSibling, open = was && was.nodeType === 3 && /\S+$/.exec(was.data), close = next && next.nodeType === 3 && /^\S+/.exec(next.data); if (!open && !close) return;
  var t = document.createElement('span'); t.className = 'tie'; b.before(t); t.append(open ? open[0] : '', b, close ? close[0] : '');
  if (open) was.data = was.data.slice(0, -open[0].length); if (close) next.data = next.data.slice(close[0].length);
}
Array.prototype.forEach.call(document.querySelectorAll('abbr.means'), function (a) {
  var b = document.createElement('button'), over = 0; b.type = 'button'; b.className = 'means'; b.dataset.means = a.title; b.textContent = a.textContent; b.setAttribute('aria-expanded', 'false'); a.replaceWith(b); tie(b);
  b.addEventListener('click', function () { if (asked === b && !b.matches(':hover')) shut(); else explain(b); });
  b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') over = setTimeout(explain, 90, b); });
  b.addEventListener('pointerleave', function (e) { clearTimeout(over); if (e.pointerType === 'mouse') shut(); });
  b.addEventListener('blur', shut);
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
document.addEventListener('pointerdown', function (e) { if (asked && !asked.contains(e.target) && !note.contains(e.target)) shut(); });
}());
