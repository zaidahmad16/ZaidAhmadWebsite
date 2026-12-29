/* site.js — what every page needs: the words in French, the theme button, the bar and its menu, and the parts that are only
   fetched when somebody asks for them (search, the terminal and its games, the resume, PDF reports). */
(function () {
'use strict';

var root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
var ROOT = new URL('../../', document.currentScript.src).href;            // the site's own folder, from any page
var HOME = !!document.querySelector('[data-home]'), FR = window.French, PAGES = ROOT + (FR ? 'fr/' : '');     // the French pages are in fr/
var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

/* ── French ──
   A page in fr/ is written in French, and loads french.js for the words the scripts add. Both are made by scripts/french.py.
   say() looks up a phrase, or gives it back when it has no French, and fills in each {name} from `put`. A name that code
   looks things up by stays English until the moment it's shown. */
function say(text, put) {
  var t = FR && (FR[text] || (window.FrenchMore || {})[text]) || text;
  return put ? t.replace(/\{(\w+)\}/g, function (all, k) { return k in put ? put[k] : all; }) : t;
}
function num(n, digits) { return Number(n).toLocaleString(FR ? 'fr-CA' : 'en', { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace(/^-(?=[0.,]+$)/, ''); }      // and never -0
function pct(n, digits) { return num(n, digits) + (FR ? '\u00a0%' : '%'); }
function many(n, one, more, put) { return say(n === 1 || FR && !n ? one : more, Object.assign({ n: num(n) }, put)); }      // none is singular in French
if (FR) Site.projects.concat(Site.jobs).forEach(function (p) { ['name', 'short', 'line'].concat(p.from ? 'at' : []).forEach(function (k) { if (p[k]) p[k] = say(p[k]); }); });      // a project's `at` is a place on the page, a job's is a name

/* ── Files that wait until they are needed ── */
var V = 32, got = {};                                                     // raise it when any of these files change
function fetchOne(path) {
  if (!got[path] && document.querySelector('script[src*="' + path + '"], link[href*="' + path + '"]')) got[path] = Promise.resolve();   // the page has it already
  return got[path] || (got[path] = new Promise(function (done, fail) {
    var css = /\.css$/.test(path), e = document.createElement(css ? 'link' : 'script');
    if (css) { e.rel = 'stylesheet'; e.href = ROOT + path + '?v=' + V; } else { e.async = false; e.src = ROOT + path + '?v=' + V; }
    e.onload = done; e.onerror = function () { delete got[path]; e.remove(); fail(new Error(path)); };
    document.head.appendChild(e);
  }));
}
function load(paths) { return Promise.all(paths.map(function (p) { return fetchOne(p); })); }

var PARTS = {
  search: { files: ['static/css/search.css', 'static/js/search.js'], open: 'openSearch' },
  terminal: { files: ['static/css/terminal.css', 'static/css/term-apps.css', 'static/js/term-screen.js', 'static/js/htop.js', 'static/js/db.js', 'static/js/term-net.js', 'static/js/term-art.js', 'static/js/term-commands.js', 'static/js/terminal.js'], open: 'openPortfolioTerm' },
  snake: { files: ['static/css/snake.css', 'static/js/snake/garden.js', 'static/js/snake/animals.js', 'static/js/snake/stage.js', 'static/js/snake.js'], open: 'TermSnake' },      // played in the terminal
  resume: { files: ['static/css/viewer.css', 'static/js/viewer.js', 'static/js/viz/field.js', 'static/js/hollow-purple-fx.js', 'static/js/resume.js'], open: 'openResume' },
  pdf: { files: ['static/css/viewer.css', 'static/js/viewer.js'], open: 'openPdf' },
  pokemon: { files: ['static/css/pokemon-battle.css'].concat(['data', 'engine', 'audio', 'art', 'mesh', 'gl', 'flat', 'show', 'moves', 'stage'].map(function (n) { return 'static/js/pb/' + n + '.js'; }), 'static/js/pokemon-battle.js'), open: 'startPokemonBattle' },
  nullion: { files: ['static/js/nullion.js'], open: 'startNullion' }
};
if (FR) ['terminal', 'pokemon'].forEach(function (n) { PARTS[n].files.unshift('static/js/french-more.js'); });
function part(name) { return load(PARTS[name].files).then(function () { return window[PARTS[name].open]; }); }
/* right away when it's all here, because sound may only start inside the click */
function open(name) {
  var args = Array.prototype.slice.call(arguments, 1), f = window[PARTS[name].open];
  return f ? Promise.resolve(f.apply(null, args)) : part(name).then(function (f) { return f.apply(null, args); });
}

/* ── Light and dark ── */
var context, tick;
function click() {                                                        // a few milliseconds of click
  try {
    context = context || new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') context.resume();
    if (!tick) {
      var n = Math.floor(context.sampleRate * 0.006), data; tick = context.createBuffer(1, n, context.sampleRate); data = tick.getChannelData(0);
      for (var i = 0; i < n; i++) data[i] = (Math.sin(2 * Math.PI * 3400 * i / n) * 0.6 + (Math.random() * 2 - 1) * 0.4) * Math.pow(1 - i / n, 3);
    }
    var source = context.createBufferSource(), gain = context.createGain();
    source.buffer = tick; gain.gain.value = 0.08; source.connect(gain); gain.connect(context.destination); source.start();
  } catch (e) { /* no sound then */ }
}
function dark() { return root.getAttribute('data-theme') === 'dark'; }
function theme(name) {
  if (name === 'dark') root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
  try { localStorage.setItem('theme', name); } catch (e) { /* not kept for next time */ }
  paintChrome();
}
function paintChrome() {
  var m = $('meta[name="theme-color"]'); if (m) m.content = dark() ? '#010101' : '#fcfcfc';
  $$('.theme-toggle').forEach(function (b) { b.setAttribute('aria-pressed', dark()); });
}
function toggleTheme() { theme(dark() ? 'light' : 'dark'); click(); }
$$('.theme-toggle').forEach(function (b) {
  b.addEventListener('click', function () {
    toggleTheme();
    if (!calm.matches && b.animate) b.animate([                           // pressed flat, up again, settled
      { transform: 'scale(1, 1)', easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }, { transform: 'scale(1.1, 0.8)', offset: 0.28, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
      { transform: 'scale(0.95, 1.07)', offset: 0.62, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' }, { transform: 'scale(1, 1)' }], { duration: 380 });
  });
});
paintChrome();

/* ── What may move ──
   Something that opens comes out of what was pressed. On the keyboard it's just there, because the tenth time an animation is
   only a wait, and the same for somebody who asked for less motion. */
var keys = false, OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
document.addEventListener('keydown', function () { keys = true; }, true);
document.addEventListener('pointerdown', function () { keys = false; }, true);
function moves() { return !keys && !calm.matches; }
/* a window grows from the middle of `a`, the link or button that was pressed. Its stylesheet has the animation. */
function grows(win, a) {
  var r = a && a.spot; win.classList.toggle('at-once', !moves());
  if (r && r.width) win.style.setProperty('--from', r.left + r.width / 2 - win.offsetLeft + 'px ' + (r.top + r.height / 2 - win.offsetTop) + 'px'); else win.style.removeProperty('--from');
}

/* One mark for a list of choices, which slides to the new one. Its front edge goes first and its back edge follows, so on
   the way it covers both. The mark lies over the whole list and is cut down to one choice. `place` turns a choice's box
   into the mark's [left, top, width, height] inside it. With `words` the mark has its own copy of them, and then they
   change colour right at its edge. Returns go(choice), and go(null) takes the mark away. */
function glide(list, place, round, words) {
  var mark = document.createElement('i'), TIME = 280, on = null, from, to, last, began = -TIME, run = null;
  mark.className = 'glide'; mark.setAttribute('aria-hidden', 'true'); list.appendChild(mark);
  (words || []).forEach(function (t) { var s = document.createElement('span'); s.textContent = t; mark.appendChild(s); });
  function whole(v, from) { var d = window.devicePixelRatio || 1; return Math.round((v + from) * d) / d - from; }     // on a real pixel, where the browser puts the button too
  function box(e) { var a = e.getBoundingClientRect(), b = mark.getBoundingClientRect(), p = place(a), x = a.left - b.left + p[0], y = a.top - b.top + p[1]; return [whole(x, b.left), whole(y, b.top), whole(x + p[2], b.left), whole(y + p[3], b.top)]; }
  function out(t) { return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 4); }
  function at(t) { return to.map(function (v, k) { return from[k] + (v - from[k]) * out((v < from[k]) === (k < 2) ? t * 1.6 : t * 1.4 - 0.4); }); }
  function cut(r) { return 'inset(' + [r[1], mark.offsetWidth - r[2], mark.offsetHeight - r[3], r[0]].map(function (v) { return v.toFixed(2) + 'px'; }).join(' ') + (round ? ' round ' + round + 'px' : '') + ')'; }
  function go(choice, still) {
    if (choice === on && !still) return;
    var t = (performance.now() - began) / TIME, was = !on ? null : t < 1 ? at(t) : box(on), steps = [], k;
    on = choice; began = -TIME; if (run) run.cancel(); run = null;
    if (!on) { mark.style.clipPath = ''; return; }
    to = box(on); mark.style.clipPath = last = cut(to); if (still || !was || !moves()) return;
    from = was; began = performance.now(); for (k = 0; k <= 14; k++) steps.push({ clipPath: cut(at(k / 14)) });
    run = mark.animate(steps, TIME);
  }
  function again() { if (on && cut(box(on)) !== last) go(on, true); }           // the list has a new shape
  new ResizeObserver(again).observe(list); if (document.fonts) document.fonts.ready.then(again);
  return go;
}

/* Hold the page still under whatever covers it, without it moving by the width of the scrollbar. Everybody has their own
   lock, because one panel often opens while another is still closing. */
var locks = {};
function lock(who, on) {
  if (on && !root.classList.contains('locked')) root.style.setProperty('--sb', innerWidth - root.clientWidth + 'px');
  if (on) locks[who] = true; else delete locks[who];
  root.classList.toggle('locked', Object.keys(locks).length > 0);
}

/* ── Where things are ── */
function projectUrl(p) { return PAGES + 'projects/' + p.id + '.html'; }
function placeUrl(id) { return (HOME ? '' : PAGES) + '#' + id; }
function chapterUrl(p) { return placeUrl(p.at === 'smaller' ? p.id : p.at); }

/* ── The bar, and the menu under it ── */
var bar = $('.bar'), menu, opener = null, rolling = null;
function scrolled() { bar.classList.toggle('is-down', window.scrollY > 8); }
addEventListener('scroll', scrolled, { passive: true }); scrolled();

function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
function buildMenu() {
  menu = document.createElement('div'); menu.className = 'menu'; menu.id = 'menu'; menu.hidden = true;
  menu.innerHTML = '<ul class="menu-projects">' + Site.projects.map(function (p) {
    return '<li><a href="' + (HOME ? chapterUrl(p) : projectUrl(p)) + '"><b>' + esc(p.name) + '</b><span>' + esc(p.line) + '</span></a></li>';
  }).join('') + '</ul><ul class="menu-rest">' + [[placeUrl('experience'), 'Experience'], [placeUrl('skills'), 'Skills'], [placeUrl('contact'), 'Contact'], [ROOT + 'static/docs/ZaidAhmadResume.pdf', 'Resume']].map(function (l) {
    return '<li><a href="' + l[0] + '">' + say(l[1]) + '</a></li>';
  }).join('') + [['search', 'Search'], ['terminal', 'Terminal']].map(function (b) { return '<li><button type="button" data-open="' + b[0] + '">' + say(b[1]) + '</button></li>'; }).join('') + '</ul>';
  bar.after(menu);
}
/* it opens out of the word that was pressed, and closes back into it */
function roll(by, opens) {
  var r = by.getBoundingClientRect(), ends = ['inset(0 ' + (menu.offsetWidth - r.right - 12) + 'px 100% ' + (r.left - 12) + 'px)', 'inset(0 0 0 0)'];
  if (rolling) rolling.cancel();
  rolling = moves() ? menu.animate({ clipPath: opens ? ends : ends.reverse() }, { duration: opens ? 220 : 130, easing: OUT }) : null;
  if (rolling && !opens) rolling.onfinish = function () { if (!opener) menu.hidden = true; }; else menu.hidden = !opens;
}
function closeMenu(back) {
  if (!opener) return;
  var was = opener; opener = null; roll(was, false); root.classList.remove('menu-open');
  $$('[data-menu]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
  if (back) was.focus();
}
function openMenu(by) {
  if (!menu) buildMenu();
  opener = by; menu.hidden = false; roll(by, true); root.classList.add('menu-open'); by.setAttribute('aria-expanded', 'true');
}
$$('[data-menu]').forEach(function (b) {                                  // a plain link until this script runs
  b.setAttribute('role', 'button'); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', 'menu');
  b.addEventListener('click', function (e) { e.preventDefault(); if (opener) closeMenu(); else openMenu(b); });
  b.addEventListener('keydown', function (e) {
    if (e.key === ' ') { e.preventDefault(); b.click(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!opener) openMenu(b); menu.querySelector('a').focus(); }
  });
});
document.addEventListener('keydown', function (e) {
  if (!opener) return;
  if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && menu.contains(document.activeElement)) {
    var items = Array.prototype.filter.call(menu.querySelectorAll('a, button'), function (i) { return i.offsetParent; }), at = items.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
    e.preventDefault(); if (at < 0) opener.focus(); else if (items[at]) items[at].focus();
  }
});
document.addEventListener('pointerdown', function (e) { if (opener && !e.target.closest('.menu, .bar')) closeMenu(); });
document.addEventListener('focusin', function (e) { if (opener && !e.target.closest('.menu, .bar')) closeMenu(); });

/* ── The other language opens at the part that's on the screen ── */
var other = $('.bar-lang');
if (other) other.addEventListener('click', function () {
  var here = $$('main section[id], main article[id], main h2[id]').filter(function (e) { return e.getBoundingClientRect().top < innerHeight * 0.4; }).pop();
  other.hash = here && scrollY > 200 ? here.id : '';
});

/* ── Links and buttons that open one of the parts ── */
function openers(e) { return e.target.closest('[data-open], a[href$="ZaidAhmadResume.pdf"]:not([download]):not([target]), a.pdf-view-link'); }
function nameOf(a) { return a.dataset.open || (/ZaidAhmadResume\.pdf$/.test(a.getAttribute('href')) ? 'resume' : 'pdf'); }
document.addEventListener('click', function (e) {
  var a = openers(e); if (a) a.spot = a.getBoundingClientRect();            // before the menu closes over it
  if (opener && e.target.closest('.menu a, .menu button')) closeMenu();
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
  e.preventDefault();
  open(nameOf(a), a).catch(function () { if (a.href) location.href = a.href; });
});
document.addEventListener('pointerover', function (e) { var a = openers(e); if (a && e.pointerType === 'mouse') part(nameOf(a)).catch(function () {}); });
document.addEventListener('keydown', function (e) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  var k = e.key.toLowerCase();
  if (k === 'k' && !e.shiftKey && !window.openSearch) { e.preventDefault(); open('search'); }
  if (k === 'l' && e.shiftKey && !window.openPortfolioTerm) { e.preventDefault(); open('terminal'); }
});

Site.root = ROOT; Site.home = HOME; Site.calm = calm; Site.moves = moves; Site.grows = grows; Site.glide = glide; Site.OUT = OUT; Site.load = load; Site.part = part; Site.open = open; Site.lock = lock; Site.toggleTheme = toggleTheme; Site.theme = theme;
Site.projectUrl = projectUrl; Site.placeUrl = placeUrl; Site.chapterUrl = chapterUrl;
Site.french = !!FR; Site.say = say; Site.num = num; Site.pct = pct; Site.many = many;
Site.skillId = function (name) { return 'skill-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'); };

/* zaidahmad.dev/?nullion goes straight to the game (it was called Segfault first). A refresh doesn't bring it back. */
var asked = new URLSearchParams(location.search);
if (asked.has('nullion') || asked.has('segfault')) {
  asked.delete('nullion'); asked.delete('segfault');
  history.replaceState(history.state, '', location.pathname + (String(asked) ? '?' + asked : '') + location.hash); open('nullion');
}
}());
