/* search.js — Ctrl+K. Finds projects, places on the home page, jobs, skills, every course in the calendar and the few things
   the site can do. The arrow keys move, Enter goes, Ctrl+Enter goes in a new tab. */
(function () {
'use strict';

var root = document.documentElement, win, input, list, note, top, glass, items = null, shown = [], at = -1, closing = 0, courses = null, by = null;
var ORDER = ['Projects', 'On this site', 'Do something', 'Experience', 'Skills', 'Courses'], MOST = { Courses: 8, Skills: 6 };

var say = Site.say, home = Site.placeUrl;
function make(parent, tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (parent) parent.appendChild(e); return e; }
function plain(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u2019/g, "'").replace(/\s+/g, ' '); }      // without capitals and accents, so experience finds Expérience

/* ── What can be found ──   { group, name, note, also: more words that find it, href or run, first: shown before typing } */
function build() {
  var l = [], places = Site.projects.concat(Site.jobs), copy = document.querySelector('[data-copy]'), other = document.querySelector('.bar-lang');
  function add(group, name, note, also, act, first) { l.push(Object.assign({ group: group, name: say(name), note: say(note), also: [name, also].concat([].concat(also).map(function (w) { return say(w); })).join(' '), first: first }, typeof act === 'string' ? { href: act } : { run: act })); }      // in French the English words find it too
  Site.projects.forEach(function (p) {
    var used = Site.skills.reduce(function (w, g) { return w.concat(g.list.filter(function (k) { return k[1].split(' ').indexOf(p.key) >= 0; }).map(function (k) { return k[0]; })); }, []);
    add('Projects', p.name, p.line, [p.short, String(p.year), p.topics].concat(used), Site.projectUrl(p), true);
    if (p.live) add('Projects', say('{name}, live site', p), p.live.replace('https://', ''), p.short, p.live);
    if (p.code) add('Projects', say('{name}, code', p), 'GitHub', p.short + ' repo source', p.code);
    if (p.report) add('Projects', say('{name}, report', p), 'PDF', p.short + ' paper write-up', function () { var a = make(null, 'a'); a.href = Site.root + 'static/docs/' + p.report; a.dataset.pdfTitle = say('{name}, project report', p); Site.open('pdf', a); });
  });
  [['Projects', 'work', 'work portfolio', true], ['Experience', 'experience', 'jobs work education school commits', true], ['Skills', 'skills', 'tools stack', true], ['Ask the data in SQL', 'sql', 'database query sqlite', true],
    ['Contact', 'contact', 'email hire internship message form', true], ['Smaller projects', 'smaller', 'dragon ds ghost server']
  ].forEach(function (s) { add('On this site', s[0], '', s[2], home(s[1]), s[3]); });
  Site.jobs.forEach(function (j) { add('Experience', j.name, j.at, j.short, home(j.id)); });
  Site.skills.forEach(function (g) { g.list.forEach(function (s) {
    add('Skills', s[0], s[1].split(' ').map(function (k) { return places.filter(function (p) { return p.key === k; })[0].short; }).join(', '), [g.group, g.topics], home(Site.skillId(s[0])));
  }); });
  add('Do something', 'Open the resume', 'PDF', 'cv', function () { Site.open('resume'); }, true);
  add('Do something', 'Open the terminal', 'Ctrl Shift L', 'shell command line bash', function () { Site.open('terminal'); }, true);
  add('Do something', 'Train a neural network', 'in the terminal, on 1,000 loans', 'machine learning model ai train', function () { Site.open('terminal', 'train'); }, true);
  add('Do something', root.getAttribute('data-theme') === 'dark' ? 'Switch to light mode' : 'Switch to dark mode', '', 'theme dark light', Site.toggleTheme, true);
  if (other) add('Do something', Site.french ? 'Read this page in English' : 'Lire cette page en fran\u00e7ais', '', 'french francais english anglais language langue', function () { other.click(); });
  if (copy) add('Do something', 'Copy my email address', copy.dataset.copy, 'contact mail', function () { copy.click(); });
  [['snake', 'Play Snake', 'catch the mice and spell my name'], ['htop', 'Open htop', 'my projects as running processes'], ['pokemon', 'Battle N', 'the last battle of Pok\u00e9mon Black', 'pokemon game'], ['nullion', 'Play Nullion', 'my computer science trivia game', 'segfault']].forEach(function (g) {
    add('Do something', g[1], g[2], (g[3] || '') + ' ' + say('game easter egg hidden') + ' ' + g[0], function () { if (g[0] === 'snake' || g[0] === 'htop') Site.open('terminal', g[0]); else Site.open(g[0]); });
  });
  l.forEach(function (i) { i.low = plain(i.name); i.keys = plain(i.name + ' ' + i.note + ' ' + i.also + ' ' + say(i.group)); });
  return l;
}
/* the courses are a bigger file, so they join in once somebody types */
function loadCourses() {
  if (!courses) courses = Site.load(['static/js/viz/records.js']).then(function () { return Records.load(['courses']); }).then(function (R) {
    var C = R.courses; courses.list = C.code.map(function (code, k) {
      var n = C.next[k].length, low = (code + ' ' + C.name[k]).toLowerCase();
      return { group: 'Courses', name: code, note: C.name[k], low: low, code: code.replace(' ', '').toLowerCase(), keys: low + ' ' + code.replace(' ', '').toLowerCase(), weight: n, href: home(code.toLowerCase().replace(' ', '-')) };
    });
    if (win.open) search();
  }, function () { courses = null; });
}

/* ── Looking ──   Courses come last unless it's a course code, because there are 3,218 of them and only a few of everything else */
function score(it, words, all) {
  if (!words.every(function (w) { return it.keys.indexOf(w) >= 0; })) return 0;
  if (it.code) return it.code.indexOf(all.replace(' ', '')) === 0 ? 80 : it.low.indexOf(' ' + all) >= 0 ? 6 : words.every(function (w) { return it.low.indexOf(' ' + w) >= 0; }) ? 4 : 2;
  if (it.low === all) return 100;
  if (it.low.indexOf(all) === 0) return 80;
  if ((' ' + it.low).indexOf(' ' + all) >= 0) return 60;
  return words.every(function (w) { return (' ' + it.low).indexOf(' ' + w) >= 0; }) ? 40 : words.every(function (w) { return (' ' + it.keys).indexOf(' ' + w) >= 0; }) ? 20 : 8;
}
function find(text) {
  var all = plain(text.trim()), words = all.split(' '), groups = {}, best = {};
  if (!all) return items.filter(function (i) { return i.first; });
  items.concat(courses && courses.list || []).forEach(function (i) {
    var s = score(i, words, all); if (!s) return;
    (groups[i.group] = groups[i.group] || []).push([s, i]); best[i.group] = Math.max(best[i.group] || 0, s);
  });
  return Object.keys(groups).sort(function (a, b) { return best[b] - best[a] || ORDER.indexOf(a) - ORDER.indexOf(b); }).reduce(function (l, g) {
    return l.concat(groups[g].sort(function (a, b) { return b[0] - a[0] || (b[1].weight || 0) - (a[1].weight || 0); }).slice(0, MOST[g] || 12).map(function (x) { return x[1]; }));
  }, []);
}
function search() {
  var group = null, box; shown = find(input.value); list.textContent = '';
  shown.forEach(function (it, k) {
    if (it.group !== group) { group = it.group; box = make(list, 'div', 'search-group'); box.setAttribute('role', 'group'); var h = make(box, 'p', '', say(group)); h.id = 'search-' + k + '-group'; box.setAttribute('aria-labelledby', h.id); }
    var e = make(box, it.href ? 'a' : 'div', 'search-item'); if (it.href) { e.href = it.href; e.tabIndex = -1; } e.id = 'search-' + k; e.setAttribute('role', 'option');
    make(e, 'b', '', it.name); if (it.note) make(e, 'span', '', it.note);
  });
  note.textContent = !shown.length ? say('Nothing matches that.') : input.value.trim() ? '' : say('Type to look through {n} projects, every skill and 3,218 courses.', { n: Site.projects.length }); note.hidden = !note.textContent;
  input.setAttribute('aria-expanded', String(!!shown.length)); mark(shown.length ? 0 : -1); list.scrollTop = 0;
}
function mark(k, seen) {
  var was = list.querySelector('[aria-selected="true"]'), e = document.getElementById('search-' + k); at = k;
  if (was) was.removeAttribute('aria-selected');
  if (!e) { input.removeAttribute('aria-activedescendant'); return; }
  e.setAttribute('aria-selected', 'true'); input.setAttribute('aria-activedescendant', e.id);
  if (!seen) e.scrollIntoView({ block: 'nearest' }); if (!k && !seen) list.scrollTop = 0;
}
function choose(k, away) {
  var it = shown[k]; if (!it) return;
  var out = it.href && !/^#/.test(it.href) && it.href.indexOf(Site.root) !== 0;
  if (it.href && (away || out)) { window.open(it.href, '_blank', 'noopener'); if (!away) close(); return; }
  close(function () {
    if (it.run) it.run(); else if (location.hash === it.href) { dispatchEvent(new HashChangeEvent('hashchange')); var e = document.getElementById(it.href.slice(1)); if (e) e.scrollIntoView(); } else location.href = it.href;
  });
}

/* ── The panel ── */
function start() {
  win = make(document.body, 'dialog', 'search'); win.setAttribute('aria-label', say('Search'));
  top = make(win, 'div', 'search-top'); glass = document.querySelector('.bar [data-open="search"] svg').cloneNode(true); top.appendChild(glass); input = make(top, 'input'); input.type = 'text'; input.placeholder = say('Search projects, skills and courses'); input.autocomplete = 'off'; input.spellcheck = false; input.enterKeyHint = 'go';
  input.setAttribute('aria-label', say('Search the site')); input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-controls', 'search-list'); input.setAttribute('autocapitalize', 'none');
  var shut = make(top, 'button', 'quiet', say('Close')); shut.type = 'button'; shut.addEventListener('click', function () { close(); });
  list = make(win, 'div', 'search-list'); list.id = 'search-list'; list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', say('Results'));
  note = make(win, 'p', 'search-note'); note.setAttribute('role', 'status');
  input.addEventListener('input', function () { if (input.value.trim()) loadCourses(); search(); });
  input.addEventListener('keydown', function (e) {
    var n = shown.length; if (!n && e.key !== 'Escape') return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mark((at + (e.key === 'ArrowDown' ? 1 : -1) + n) % n); }
    else if (e.key === 'PageDown' || e.key === 'PageUp') { e.preventDefault(); mark(Math.max(0, Math.min(n - 1, at + (e.key === 'PageDown' ? 6 : -6)))); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(at, e.ctrlKey || e.metaKey); }
  });
  list.addEventListener('pointermove', function (e) { var i = e.target.closest('.search-item'); if (i && e.pointerType === 'mouse') mark(+i.id.slice(7), true); });
  list.addEventListener('click', function (e) { var i = e.target.closest('.search-item'); if (!i) return; if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); choose(+i.id.slice(7)); });
  win.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
  win.addEventListener('close', function () { if (!win.open) Site.lock('search', false); });      // this comes a moment late, and by then it can be open again
  win.addEventListener('pointerdown', function (e) { var r = win.getBoundingClientRect(); if (e.target === win && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) close(); });
}
/* Pressed in the bar, the magnifying glass slides along the bar and leaves the field behind it, and then the list rolls
   out. It goes back the same way. From the menu on a phone it only rolls down, and Ctrl+K has it there at once. */
function unfold(shut) {
  if (!Site.moves()) return 0;
  var W = win.offsetWidth, H = win.offsetHeight, time = shut ? 170 : 300, whole = 'inset(0px 0px 0px 0px round 6px)', way = ['inset(0px 0px 100% 0px round 6px)', whole], glide;
  if (by) {
    var x = by.left + by.width / 2, y = by.top + by.height / 2, g = glass.getBoundingClientRect(), left = x - win.offsetLeft - 19, up = Math.max(0, y - win.offsetTop - 19);
    way = ['inset(' + up + 'px ' + (W - left - 38) + 'px ' + (H - up - 38) + 'px ' + left + 'px round 6px)', 'inset(0px 0px ' + (H - top.offsetHeight) + 'px 0px round 6px)', whole];
    glide = ['translate(' + (x - g.left - g.width / 2) + 'px, ' + (y - g.top - g.height / 2) + 'px)', 'none'];
    glass.animate({ transform: shut ? glide.reverse() : glide }, { duration: time * 0.6, delay: shut ? time * 0.4 : 0, fill: shut ? 'both' : 'none', easing: Site.OUT });
  }
  win.animate({ clipPath: shut ? way.reverse() : way, offset: by ? [0, shut ? 0.4 : 0.6, 1] : [0, 1], easing: Site.OUT }, { duration: time, fill: shut ? 'forwards' : 'none' });
  return time;
}
/* `a` is the button that was pressed, when it was one */
function open(a) {
  if (window.closePortfolioTerm) { var term = document.querySelector('dialog.term[open]'); if (term) { window.closePortfolioTerm(open); return; } }
  if (!win) start();
  if (closing) { clearTimeout(closing); opened(); }
  var fresh = !win.open; win.classList.toggle('at-once', !Site.moves());
  if (fresh) { by = a && a.spot && a.closest('.bar') ? a.spot : null; win.classList.toggle('in-bar', !!by); win.showModal(); Site.lock('search', true); }
  items = build(); input.value = ''; search(); input.focus(); if (fresh) unfold();
}
function opened() { closing = 0; win.classList.remove('is-closing'); win.getAnimations({ subtree: true }).forEach(function (m) { m.cancel(); }); }      // whole again
function close(then) {
  if (!win.open || closing) return;
  win.classList.toggle('at-once', !Site.moves()); win.classList.add('is-closing');
  var time = unfold(true); if (time) closing = setTimeout(end, time); else end();
  function end() { opened(); win.close(); Site.lock('search', false); if (then) then(); }
}
document.addEventListener('keydown', function (e) {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); if (win && win.open && !closing) close(); else open(); }
});
window.openSearch = open;
}());
