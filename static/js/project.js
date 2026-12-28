/* project.js — a project's own page: the chart at the top and its views, the list of sections, and pictures that open
   large. The other figures bring their own scripts (viz/plot.js, viz/forest.js, viz/gate.js and models/). */
(function () {
'use strict';

var root = document.documentElement;
function all(s, from) { return Array.prototype.slice.call((from || document).querySelectorAll(s)); }

/* ── The chart. Each view of it is a button with a few words under it, and sometimes something to change. ── */
var opening = document.querySelector('.pp-open[data-load]');
if (opening) {
  var host = opening.querySelector('.stage'), views = all('[data-view]', opening);
  Site.staged = Records.load(opening.dataset.load.split(' ')).then(function (R) {
    var stage = new Stage(host, R, {
      wide: 900, fade: true, get top() { return innerWidth >= 900 ? 64 : 0; },             // the bar is over it only on a wide screen
      area: function (W, H, wide) { return wide ? Stage.beside(W, H) : { x: 20, y: 38, w: W - 40, h: H - 94 }; }
    });
    function show(v) {
      views.forEach(function (o) { o.setAttribute('aria-pressed', String(o === v)); });
      if (stage.scene() !== v.dataset.view) stage.show(v.dataset.view);
    }
    views.forEach(function (v) {
      var more = v.nextElementSibling; v.addEventListener('click', function () { show(v); });
      if (more.querySelector('input[type="range"]')) Controls.cutoff(more, stage);
      if (more.querySelector('.finder')) Controls.course(more, stage);
    });
    Site.stage = stage;
    show(views[0]); root.dataset.ready = '';
    return stage;
  });
  Site.staged.catch(function (e) { console.warn(e); root.classList.remove('charts'); });      // the words are still all here
} else root.dataset.ready = '';

/* ── The list of sections marks the one being read. On a narrow screen it starts folded. ── */
var toc = document.querySelector('.pp-toc');
if (toc) {
  var wide = matchMedia('(min-width: 900px)'), links = all('a', toc), heads = links.map(function (a) { return document.getElementById(a.hash.slice(1)); }), waiting = false;
  var fold = function () { toc.open = wide.matches; }; fold(); wide.addEventListener('change', fold);
  var mark = function () {
    waiting = false; var now = -1;
    heads.forEach(function (h, k) { if (h.getBoundingClientRect().top < innerHeight * 0.36) now = k; });
    if (innerHeight + scrollY >= root.scrollHeight - 4) now = heads.length - 1;
    links.forEach(function (a, k) { if (k === now) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  };
  addEventListener('scroll', function () { if (!waiting) { waiting = true; requestAnimationFrame(mark); } }, { passive: true }); mark();
  links.forEach(function (a) { a.addEventListener('click', function () { if (!wide.matches) toc.open = false; }); });
}

/* ── Pictures that are bigger than the page shows them open large ── */
var large = null;
function look(img) {
  if (!large) {
    large = document.createElement('dialog'); large.className = 'large'; large.innerHTML = '<img alt=""><p></p><button class="btn btn--plain" type="button">Close</button>'; document.body.appendChild(large);
    large.addEventListener('click', function () { large.close(); }); large.addEventListener('close', function () { Site.lock('picture', false); });
  }
  var words = img.closest('figure').querySelector('figcaption'), big = large.querySelector('img'), text = large.querySelector('p');
  big.src = img.currentSrc || img.src; big.alt = img.alt; big.width = img.naturalWidth; big.height = img.naturalHeight; text.textContent = words ? words.textContent : ''; text.hidden = !words;
  Site.lock('picture', true); large.showModal();
}
function offer(img) {
  if (img.closest('.zoom') || img.naturalWidth < img.clientWidth * 1.15) return;
  var b = document.createElement('button'); b.type = 'button'; b.className = 'zoom'; b.setAttribute('aria-label', 'Open this picture large'); img.before(b); b.appendChild(img);
  b.addEventListener('click', function () { look(img); });
}
all('.pp-main figure img').forEach(function (img) { if (img.complete && img.naturalWidth) offer(img); else img.addEventListener('load', function () { offer(img); }); });
}());
