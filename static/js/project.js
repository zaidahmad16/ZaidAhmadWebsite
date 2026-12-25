/* project.js — the "On this page" list on project pages: folded away on small screens, and it marks
   the section you are reading. */
(function () {
'use strict';
var toc = document.querySelector('.pp-toc');
if (!toc) return;
var wide = window.matchMedia('(min-width: 1000px)');
function fold() { toc.open = wide.matches; }
fold(); wide.addEventListener('change', fold);

var links = Array.prototype.slice.call(toc.querySelectorAll('a'));
var heads = links.map(function (a) { return document.getElementById(a.hash.slice(1)); });
var queued = false;
function mark() {
  queued = false;
  var now = -1, end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  heads.forEach(function (h, i) { if (h.getBoundingClientRect().top < window.innerHeight * 0.35) now = i; });
  if (end) now = heads.length - 1;
  links.forEach(function (a, i) { if (i === now) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
}
window.addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true });
mark();
}());
