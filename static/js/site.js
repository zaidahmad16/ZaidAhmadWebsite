/* site.js — what every page needs: the theme button, the bar and its menu, and the parts that are only fetched when
   somebody asks for them (search, the terminal and its games, the resume, PDF reports). */
(function () {
'use strict';

var root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
var ROOT = new URL('../../', document.currentScript.src).href;            // the site's own folder, from any page
var HOME = !!document.querySelector('[data-home]');
var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

/* ── Files that wait until they are needed ── */
var V = 30, got = {};                                                     // raise it when any of these files change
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
  terminal: { files: ['static/css/terminal.css', 'static/css/term-apps.css', 'static/js/term-screen.js', 'static/js/snake.js', 'static/js/htop.js', 'static/js/db.js', 'static/js/term-net.js', 'static/js/term-art.js', 'static/js/term-commands.js', 'static/js/terminal.js'], open: 'openPortfolioTerm' },
  resume: { files: ['static/css/viewer.css', 'static/js/viewer.js', 'static/js/viz/field.js', 'static/js/hollow-purple-fx.js', 'static/js/resume.js'], open: 'openResume' },
  pdf: { files: ['static/css/viewer.css', 'static/js/viewer.js'], open: 'openPdf' },
  pokemon: { files: ['static/css/pokemon-battle.css'].concat(['data', 'engine', 'audio', 'scene', 'fx', 'menu'].map(function (n) { return 'static/js/pb/' + n + '.js'; }), 'static/js/pokemon-battle.js'), open: 'startPokemonBattle' },
  nullion: { files: ['static/js/nullion.js'], open: 'startNullion' }
};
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

/* Hold the page still under whatever covers it, without it moving by the width of the scrollbar. Everybody has their own
   lock, because one panel often opens while another is still closing. */
var locks = {};
function lock(who, on) {
  if (on && !root.classList.contains('locked')) root.style.setProperty('--sb', innerWidth - root.clientWidth + 'px');
  if (on) locks[who] = true; else delete locks[who];
  root.classList.toggle('locked', Object.keys(locks).length > 0);
}

/* ── Where things are ── */
function projectUrl(p) { return ROOT + 'projects/' + p.id + '.html'; }
function chapterUrl(p) { return (HOME ? '' : ROOT) + '#' + (p.at === 'smaller' ? p.id : p.at); }

/* ── The bar, and the menu under it ── */
var bar = $('.bar'), menu, opener = null;
function scrolled() { bar.classList.toggle('is-down', window.scrollY > 8); }
addEventListener('scroll', scrolled, { passive: true }); scrolled();

function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
function buildMenu() {
  menu = document.createElement('div'); menu.className = 'menu'; menu.id = 'menu'; menu.hidden = true;
  menu.innerHTML = '<ul class="menu-projects">' + Site.projects.map(function (p) {
    return '<li><a href="' + (HOME ? chapterUrl(p) : projectUrl(p)) + '"><b>' + esc(p.name) + '</b><span>' + esc(p.line) + '</span></a></li>';
  }).join('') + '</ul><ul class="menu-rest"><li><a href="' + (HOME ? '' : ROOT) + '#experience">Experience</a></li><li><a href="' + (HOME ? '' : ROOT) + '#skills">Skills</a></li><li><a href="' + (HOME ? '' : ROOT) + '#contact">Contact</a></li><li><a href="' + ROOT + 'static/docs/ZaidAhmadResume.pdf">Resume</a></li>' +
    '<li><button type="button" data-open="search">Search</button></li><li><button type="button" data-open="terminal">Terminal</button></li></ul>';
  bar.after(menu);
}
function closeMenu(back) {
  if (!opener) return;
  var was = opener; opener = null; menu.hidden = true; menu.classList.remove('is-in'); root.classList.remove('menu-open');
  $$('[data-menu]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
  if (back) was.focus();
}
function openMenu(by) {
  if (!menu) buildMenu();
  opener = by; menu.hidden = false; menu.classList.add('is-in'); root.classList.add('menu-open'); by.setAttribute('aria-expanded', 'true');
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

/* ── Links and buttons that open one of the parts ── */
function openers(e) { return e.target.closest('[data-open], a[href$="ZaidAhmadResume.pdf"]:not([download]):not([target]), a.pdf-view-link'); }
function nameOf(a) { return a.dataset.open || (/ZaidAhmadResume\.pdf$/.test(a.getAttribute('href')) ? 'resume' : 'pdf'); }
document.addEventListener('click', function (e) {
  if (opener && e.target.closest('.menu a, .menu button')) closeMenu();
  var a = openers(e); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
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

Site.root = ROOT; Site.home = HOME; Site.calm = calm; Site.load = load; Site.open = open; Site.lock = lock; Site.toggleTheme = toggleTheme; Site.theme = theme;
Site.projectUrl = projectUrl; Site.chapterUrl = chapterUrl;
Site.skillId = function (name) { return 'skill-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'); };

/* zaidahmad.dev/?nullion goes straight to the game (it was called Segfault first). A refresh doesn't bring it back. */
var asked = new URLSearchParams(location.search);
if (asked.has('nullion') || asked.has('segfault')) {
  asked.delete('nullion'); asked.delete('segfault');
  history.replaceState(history.state, '', location.pathname + (String(asked) ? '?' + asked : '') + location.hash); open('nullion');
}
}());
