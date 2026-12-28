/* project.js — a project's own page: the chart that goes step by step, words that explain themselves, the list of
   sections, and pictures that open large. The other figures bring their own scripts (viz/pictures.js, viz/plot.js,
   viz/lender.js, viz/forest.js and models/). */
(function () {
'use strict';

var root = document.documentElement;
function all(s, from) { return Array.prototype.slice.call((from || document).querySelectorAll(s)); }

/* ── Step by step. Every step is a button with a few words under it, and the same squares move for each one. ── */
var steps = document.querySelector('.pp-steps[data-load]');
if (steps) {
  var host = steps.querySelector('.stage'), views = all('[data-view]', steps), begun = null, chosen = false, narrow = matchMedia('(max-width: 899px)');
  var number = Site.glide(steps.querySelector('.pp-views'), function (b) { return [0, (b.height - 24) / 2, 24, 24]; }); number(views[0]);
  var begin = function () {
    return begun || (begun = Records.load(steps.dataset.load.split(' ')).then(function (R) {
      var stage = new Stage(host, R, { wide: 560, fade: true, area: function (W, H, wide) { return wide ? { x: 26, y: 48, w: W - 52, h: H - 82 } : { x: 14, y: 36, w: W - 28, h: H - 66 }; } });
      function show(v) {
        chosen = true; views.forEach(function (o) { o.setAttribute('aria-pressed', String(o === v)); }); number(v);
        if (stage.scene() !== v.dataset.view) stage.show(v.dataset.view);
        if (!narrow.matches) return;                                      // the chart stays put on a phone, so what was tapped has to end up under it
        var under = host.getBoundingClientRect().bottom + 6, at = v.getBoundingClientRect().top; if (at < under || at > innerHeight - 160) scrollBy({ top: at - under, behavior: Site.calm.matches ? 'auto' : 'smooth' });
      }
      views.forEach(function (v, k) {
        var more = v.nextElementSibling, next = views[k + 1]; v.addEventListener('click', function () { show(v); });
        if (more.querySelector('input[type="range"]')) Controls.cutoff(more, stage);
        if (more.querySelector('.finder')) Controls.course(more, stage);
        if (!next) return;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn--plain btn--small'; b.textContent = 'Next step'; more.appendChild(b);
        b.addEventListener('click', function () { show(next); next.focus({ preventScroll: true }); });
      });
      Site.stage = stage; stage.start = function () { if (!chosen) stage.show(views[0].dataset.view); };
      return stage;
    }));
  };
  Site.staged = new Promise(function (done, fail) {
    new IntersectionObserver(function (e, o) { if (e[e.length - 1].isIntersecting) { o.disconnect(); begin().then(done, fail); } }, { rootMargin: '900px 0px' }).observe(steps);
  });
  new IntersectionObserver(function (e, o) { if (e[e.length - 1].isIntersecting) { o.disconnect(); begin().then(function (s) { s.start(); }, function () { /* told below */ }); } }, { threshold: 0.25 }).observe(host);
  Site.staged.catch(function (e) { console.warn(e); steps.classList.add('no-chart'); root.classList.remove('charts'); });      // the words are still all here
}
root.dataset.ready = '';

/* ── Words that explain themselves. <abbr class="means" title="what it means"> becomes a button that opens a small note. ── */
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
all('abbr.means').forEach(function (a) {
  var b = document.createElement('button'), over = 0; b.type = 'button'; b.className = 'means'; b.dataset.means = a.title; b.textContent = a.textContent; b.setAttribute('aria-expanded', 'false'); a.replaceWith(b); tie(b);
  b.addEventListener('click', function () { if (asked === b && !b.matches(':hover')) shut(); else explain(b); });
  b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') over = setTimeout(explain, 90, b); });
  b.addEventListener('pointerleave', function (e) { clearTimeout(over); if (e.pointerType === 'mouse') shut(); });
  b.addEventListener('blur', shut);
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
document.addEventListener('pointerdown', function (e) { if (asked && !asked.contains(e.target) && !note.contains(e.target)) shut(); });

/* ── The list of sections marks the one being read. On a narrow screen it starts folded. ── */
var toc = document.querySelector('.pp-toc');
if (toc) {
  var wide = matchMedia('(min-width: 900px)'), links = all('a', toc), heads = links.map(function (a) { return document.getElementById(a.hash.slice(1)); }), waiting = false;
  var here = Site.glide(toc.querySelector('ol'), function (a) { return [0, wide.matches ? 12 : 16, 8, 8]; });
  var fold = function () { toc.open = wide.matches; }; fold(); wide.addEventListener('change', fold);
  var mark = function () {
    waiting = false; var now = -1;
    heads.forEach(function (h, k) { if (h.getBoundingClientRect().top < innerHeight * 0.36) now = k; });
    if (innerHeight + scrollY >= root.scrollHeight - 4) now = heads.length - 1;
    links.forEach(function (a, k) { if (k === now) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); here(links[now] || null);
  };
  addEventListener('scroll', function () { if (!waiting) { waiting = true; requestAnimationFrame(mark); } }, { passive: true }); mark();
  links.forEach(function (a) { a.addEventListener('click', function () { if (!wide.matches) toc.open = false; }); });
}

/* ── A sample too wide for the page scrolls sideways, so the keyboard has to be able to reach it ── */
var samples = all('.pp-main pre, .pp-table-wrap');
function reach() {
  samples.forEach(function (e) {
    var wide = e.scrollWidth > e.clientWidth + 1; if (wide === (e.tabIndex === 0)) return;
    if (wide) { e.tabIndex = 0; e.setAttribute('role', 'group'); e.setAttribute('aria-label', (e.tagName === 'PRE' ? 'Sample' : 'Table') + ', scrolls sideways'); }
    else { e.removeAttribute('tabindex'); e.removeAttribute('role'); e.removeAttribute('aria-label'); }
  });
}
reach(); addEventListener('resize', reach); if (document.fonts) document.fonts.ready.then(reach);

/* ── Pictures that are bigger than the page shows them open large ── */
var large = null;
function look(img) {
  if (!large) {
    large = document.createElement('dialog'); large.className = 'large'; large.innerHTML = '<img alt=""><p></p><button class="btn btn--plain" type="button">Close</button>'; document.body.appendChild(large);
    large.addEventListener('click', function () { large.close(); }); large.addEventListener('close', function () { if (!large.open) Site.lock('picture', false); });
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
all('.pp-main figure img, .pp-show img').forEach(function (img) { if (img.complete && img.naturalWidth) offer(img); else img.addEventListener('load', function () { offer(img); }); });
}());
