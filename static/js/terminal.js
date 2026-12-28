/* terminal.js — the terminal's window, prompt and printing. What the commands do is in term-commands.js. It opens in the
   middle of any page on fastfetch, keeps what it printed until the page is closed, and lends its screen to Snake and htop.
   Opened with openPortfolioTerm(), from the bar, search or Ctrl+Shift+L. */
(function () {
'use strict';

var say = Site.say, many = Site.many, COMMANDS = TermCommands.all, MOST = 240, LONGEST = 1500;    // lines from one command, and letters in one line
var win, body, out, line, who, input, path;
var past = recall(), asked = [], step = -1, draft = '', busy = null, sub = null, skip = null, closing = 0;

function make(parent, tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (parent) parent.appendChild(e); return e; }
function recall() { try { return JSON.parse(sessionStorage.getItem('typed')) || []; } catch (e) { return []; } }
function lines() { return sub ? asked : past; }                            // SQL has a history of its own
function remember(text) {
  var l = lines(); if (l[l.length - 1] !== text) l.push(text); if (l.length > 100) l.shift();
  step = -1; if (sub) return;
  try { sessionStorage.setItem('typed', JSON.stringify(past)); } catch (e) { /* only for this page then */ }
}

/* ── The window ── */
function build() {
  win = make(document.body, 'dialog', 'term'); win.setAttribute('aria-label', say('Terminal'));
  var top = make(win, 'div', 'term-top'); path = make(top, 'p');
  function tool(cls, name, d, act) { var b = make(top, 'button', cls); b.type = 'button'; b.title = say(name); b.setAttribute('aria-label', say(name)); b.innerHTML = '<svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; b.addEventListener('click', act); return b; }
  tool('term-full', 'Full screen', 'M2.5 5.5v-3h3M12.5 9.5v3h-3M9.5 2.5h3v3M5.5 12.5h-3v-3', function () { this.setAttribute('aria-pressed', String(win.classList.toggle('is-full'))); if (!playing()) input.focus({ preventScroll: true }); });
  tool('', 'Close', 'M3.5 3.5l8 8M11.5 3.5l-8 8', close);
  body = make(win, 'div', 'term-body'); body.id = 'term-body'; body.tabIndex = -1; body.autofocus = true;     // or a phone puts a ring around Close
  out = make(body, 'div', 'term-out'); out.setAttribute('role', 'log'); out.setAttribute('aria-label', say('What the terminal printed'));
  line = make(body, 'form', 'term-line'); who = make(line, 'label'); who.htmlFor = 'term-input';
  input = make(line, 'input'); input.id = 'term-input'; input.type = 'text'; input.autocomplete = 'off'; input.spellcheck = false; input.enterKeyHint = 'go';
  input.setAttribute('autocapitalize', 'none'); input.setAttribute('autocorrect', 'off'); input.setAttribute('aria-label', say('Command'));
  prompt();

  line.addEventListener('submit', function (e) { e.preventDefault(); var t = input.value; input.value = ''; run(t); });
  input.addEventListener('keydown', onKey);
  win.addEventListener('cancel', function (e) { e.preventDefault(); if (!playing()) close(); });
  win.addEventListener('close', function () { if (!win.open) Site.lock('terminal', false); });
  win.addEventListener('pointerdown', function (e) { var r = win.getBoundingClientRect(); if (e.target === win && !playing() && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) close(); });
  win.addEventListener('click', function (e) {
    var b = e.target.closest('[data-run]');
    if (b && !busy) {                                                     // printed at one prompt, clicked at another
      if (sub && !('sub' in b.dataset)) { sub = null; prompt(); }
      run((!sub && 'sub' in b.dataset ? 'sql ' : '') + b.dataset.run);
    }
    if (b) return;
    if (playing() || e.target.closest('a, button, input') || !e.target.closest('.term-body') || String(getSelection())) return;
    input.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', function (e) {                     // anything skips the wait, Ctrl+C stops a query
    if (!win.open) return;
    if (skip) { e.preventDefault(); skip(); } else if (busy && !playing() && e.ctrlKey && e.key.toLowerCase() === 'c' && !String(getSelection())) { e.preventDefault(); busy.stop(); }
  });
  out.addEventListener('pointerdown', function () { if (skip) skip(); });
  if (window.visualViewport) visualViewport.addEventListener('resize', fit);
}
/* what it opens on: fastfetch, and what else there is to try */
function hello() {
  var here = make(out, 'div'); echo('fastfetch'); here.replaceWith(out.lastChild);
  print(COMMANDS.fastfetch.run([], null, term));
  print([[say('Try one of these.')]].concat([
    ['train', 'teach a small neural network the loans and watch it learn'], ['sql', 'ask the 17,691 records a question'], ['ls projects', 'my projects as files'], ['htop', 'the projects as running processes'], ['snake', 'catch the mice and spell my name'], ['help', 'everything else']
  ].map(function (c) { return [{ t: c[0], run: c[0] }, { t: say(c[1]), c: 'dim', col: 14 }]; })));
}
/* keep the prompt above an on-screen keyboard */
function fit() {
  if (!win.open) return;
  var v = window.visualViewport, covered = v && v.scale === 1 && document.documentElement.clientHeight - v.height > 120;
  win.style.height = covered ? v.height + 'px' : ''; win.style.top = covered ? v.offsetTop + 'px' : ''; if (covered) body.scrollTop = body.scrollHeight;
}
/* `command` is run right away, for search. It's the button instead when one was pressed. */
function open(command) {
  var fresh = !win; if (fresh) build();
  if (closing) { clearTimeout(closing); closing = 0; win.classList.remove('is-closing'); }
  if (!win.open) { win.showModal(); Site.grows(win, command); Site.lock('terminal', true); }
  if (fresh && typeof command !== 'string') hello();
  if (!matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true });     // no keyboard over a phone until it's wanted
  if (typeof command === 'string') { if (sub) { sub = null; prompt(); } run(command); }
}
function close(then) {
  if (!win || !win.open || closing) { if (typeof then === 'function') then(); return; }
  if (playing()) busy.stop();
  var moves = Site.moves(); win.classList.toggle('at-once', !moves); win.classList.add('is-closing');
  closing = setTimeout(function () { closing = 0; win.classList.remove('is-closing'); win.close(); Site.lock('terminal', false); win.style.height = win.style.top = ''; if (typeof then === 'function') then(); }, moves ? 130 : 0);
}

/* ── Printing ── */
function part(parent, p) {
  if (typeof p === 'string') { parent.append(p); return; }
  if (p.node) { parent.append(p.node); return; }
  if (p.col && p.col > 16 && win.clientWidth < 640) { make(parent, 'span', (p.c || '') + ' under', p.t); return; }
  if (p.col) { parent.append(' '.repeat(Math.max(2, p.col - parent.textContent.length))); parent.className = 'hangs'; parent.style.setProperty('--col', p.col + 'ch'); }
  if (p.href) { var a = make(parent, 'a', p.c, p.t); a.href = p.href; if (!/^mailto:/.test(p.href) && p.href.indexOf(Site.root) !== 0) { a.target = '_blank'; a.rel = 'noopener'; } }
  else if (p.run) { var b = make(parent, 'button', p.c, p.t); b.type = 'button'; b.dataset.run = p.run; if (sub) b.dataset.sub = ''; }
  else make(parent, 'span', p.c, p.t);
}
function print(lines, cls, block) {
  if (!lines || !lines.length) return null;
  block = block || make(null, 'div', 'term-block' + (lines.table ? ' is-table' : '') + (cls ? ' ' + cls : ''));
  lines.slice(0, MOST).forEach(function (l) {
    var d = make(block, 'div'); if (typeof l === 'string') l = l.length > LONGEST ? [l.slice(0, LONGEST), { t: ' ' + many(l.length - LONGEST, 'and {n} more character', 'and {n} more characters'), c: 'dim' }] : [l];
    l.forEach(function (p) { part(d, p); }); if (!d.hasChildNodes() || !(d.textContent || d.firstElementChild)) d.textContent = ' ';
  });
  if (lines.length > MOST) make(block, 'div', 'dim', many(lines.length - MOST, 'and {n} more line', 'and {n} more lines'));
  out.appendChild(block); return block;
}
function prompt() {
  path.textContent = 'zaid@portfolio: ' + TermCommands.at();
  who.textContent = ''; if (sub) who.textContent = sub.prompt; else { make(who, 'span', 'term-who', 'zaid@portfolio:'); make(who, 'b', '', TermCommands.at()); who.append('$'); }
}
function echo(text) { var b = make(out, 'div', 'term-block term-typed'), d = make(b, 'div'); Array.prototype.forEach.call(who.childNodes, function (n) { d.append(n.cloneNode(true)); }); d.append(' '); make(d, 'b', '', text); return b; }
/* a long answer is read from its first line, a short one leaves the prompt in view */
function settle(from) {
  if (body.scrollHeight - from.offsetTop > body.clientHeight) body.scrollTop = from.offsetTop - 12; else body.scrollTop = body.scrollHeight;
}

/* ── Running what was typed ── */
function words(s) { var l = [], m, find = /"([^"]*)"|'([^']*)'|(\S+)/g; while ((m = find.exec(s))) l.push(m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3]); return l; }
function pipes(s) {                                                       // a | in quotes and SQL's || are not pipes
  var l = [''], quote = '', k, c;
  for (k = 0; k < s.length; k++) {
    c = s[k]; if (quote) { if (c === quote) quote = ''; } else if (c === '"' || c === "'") quote = c;
    if (c === '|' && !quote && s[k + 1] !== '|' && s[k - 1] !== '|') l.push(''); else l[l.length - 1] += c;
  }
  return l;
}
function apart(a, b) {                                                    // how many letters are different, swapped ones count once
  var row = [], i, j, was, up; if (a !== b && a.split('').sort().join() === b.split('').sort().join()) return 1; for (j = 0; j <= b.length; j++) row[j] = j;
  for (i = 1; i <= a.length; i++) { was = row[0]; row[0] = i; for (j = 1; j <= b.length; j++) { up = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, was + (a[i - 1] === b[j - 1] ? 0 : 1)); was = up; } }
  return row[b.length];
}
function unknown(text, name) {
  var near = TermCommands.names().map(function (n) { return [apart(name, n), n]; }).sort(function (a, b) { return a[0] - b[0]; })[0], guess = near[0] <= (name.length > 4 ? 2 : 1) ? near[1] : null;
  if (TermCommands.knows(text)) guess = 'open ' + text;
  return [[say('There\u2019s no command called {name}.', { name: name }) + ' '].concat(guess ? [say('Did you mean') + ' ', { t: guess, run: guess }, '?'] : [say('Try') + ' ', { t: 'help', run: 'help' }, '.'])];
}
var term = {
  print: print, part: part, going: function () { return false; }, close: close, leave: close, run: run, history: function () { return past.slice(); }, clear: function () { out.textContent = ''; },
  /* its own prompt until `answer` gives null */
  ask: function (text, answer, more) { sub = { prompt: text, answer: answer, more: more }; },
  /* one line at a time, unless a key says get on with it */
  slowly: function (lines, wait) {
    return new Promise(function (done) {
      var k = 0, timer = 0, block;
      function one() { block = print([lines[k++]], '', block); }
      function next() { if (k < lines.length) { one(); body.scrollTop = body.scrollHeight; timer = setTimeout(next, wait); } else finish(); }
      function finish() { clearTimeout(timer); skip = null; while (k < lines.length) one(); body.scrollTop = body.scrollHeight; done(); }
      skip = finish; if (Site.calm.matches) finish(); else next();
    });
  },
  /* give the screen to a program. start(body, done), then over(result, term). */
  app: function (start, over) {
    var app = { app: true, stop: function () { [window.TermSnake, window.TermHtop].forEach(function (a) { if (a && a.running()) a.stop(); }); end(); } };
    function end(result) { if (busy !== app) return; busy = null; ready(); if (over && result) over(result, term); body.scrollTop = body.scrollHeight; }
    busy = app; start(body, end);
    var screen = body.querySelector('.ts-root'); if (screen) { screen.tabIndex = -1; screen.focus({ preventScroll: true }); }
  }
};
function playing() { return !!(busy && busy.app); }
function ready() { line.classList.remove('is-waiting'); prompt(); if (win.open && !closing && !matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true }); }

function run(text) {
  text = text.trim();
  if (busy) return;
  var from = echo(text); if (!text) { settle(from); return; }
  remember(text);
  var job = { stop: function () { if (busy === job) { busy = null; print([[{ t: say('Stopped.'), c: 'dim' }]]); ready(); } } }, first = words(text)[0].toLowerCase(), work;
  busy = job; line.classList.add('is-waiting'); term.going = function () { return busy === job; }; term.follow = function () { body.scrollTop = body.scrollHeight; };
  if (sub) work = Promise.resolve().then(function () { var a = sub.answer(text); if (a === null) sub = null; return a; });
  else if (/^(select|with)$/.test(first)) work = Promise.resolve().then(function () { return COMMANDS.sql.run([], null, term, 'sql ' + text); });
  else work = pipes(text).reduce(function (before, one) {                 // each command gets what the last one printed
    return before.then(function (input) {
      var w = words(one), name = (w[0] || '').toLowerCase(), c = COMMANDS.hasOwnProperty(name) && COMMANDS[name];
      if (!name) return input;
      if (!c) return unknown(text, name);
      return Promise.resolve(c.run(w.slice(1), input, term, one)).then(function (lines) { if (lines && input && input.table) lines.table = true; return lines || []; });
    });
  }, Promise.resolve());
  work.then(function (lines) { if (busy === job) print(lines); }, function (e) { if (busy === job) print([e.message], 'is-wrong'); }).then(function () {
    if (busy !== job) return;                                             // stopped, or a game has the screen now
    busy = null; if (!out.contains(from)) from = out; ready(); settle(from);
  });
}

/* ── Keys at the prompt ── */
function finish(text, options) {                                          // Tab
  var typed = /\S*$/.exec(text)[0], low = typed.toLowerCase(), list = options.filter(function (o) { return o.toLowerCase().indexOf(low) === 0; }), same;
  if (!list.length) return text;
  same = list.reduce(function (a, b) { var k = 0; while (k < a.length && k < b.length && a[k].toLowerCase() === b[k].toLowerCase()) k++; return a.slice(0, k); });
  if (list.length > 1 && same.length <= typed.length) { echo(input.value); print([list.join('   ')], 'dim'); body.scrollTop = body.scrollHeight; }
  return text.slice(0, text.length - typed.length) + (same.length >= typed.length ? same : typed) + (list.length === 1 && !/\/$/.test(same) ? ' ' : '');
}
function onKey(e) {
  var at = input.selectionStart, before = input.value.slice(0, at), after = input.value.slice(at), k = e.key.toLowerCase(), w, c;
  if (e.key === 'Tab' && !e.shiftKey && before.trim()) {
    e.preventDefault();
    if (sub) c = sub.more; else {
      w = pipes(before).pop().replace(/^\s*(sudo\s+(?!apt))?/, '').split(/\s+/); c = w.length < 2 ? TermCommands.names().concat('sudo') : COMMANDS[w[0].toLowerCase()]; if (w.length > 1) c = c && c.more ? c.more(w.slice(1)) : [];
    }
    before = finish(before, c); input.value = before + after; input.setSelectionRange(before.length, before.length);
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    var l = lines(); e.preventDefault(); if (!l.length) return;
    if (step < 0) draft = input.value;
    step = Math.max(-1, Math.min(l.length - 1, step + (e.key === 'ArrowUp' ? 1 : -1)));
    input.value = step < 0 ? draft : l[l.length - 1 - step];
  } else if (e.ctrlKey && !e.shiftKey && !e.altKey) {
    if (k === 'l') { e.preventDefault(); term.clear(); }
    else if (k === 'u') { e.preventDefault(); input.value = after; input.setSelectionRange(0, 0); }
    else if (k === 'c' && at === input.selectionEnd && !String(getSelection())) { e.preventDefault(); echo(input.value + '^C'); input.value = ''; step = -1; body.scrollTop = body.scrollHeight; }
    else if (k === 'd' && !input.value) { e.preventDefault(); if (sub) { sub = null; prompt(); } else close(); }
  }
}
document.addEventListener('keydown', function (e) {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'l') { e.preventDefault(); if (win && win.open) close(); else open(); }
});

window.openPortfolioTerm = open;
window.closePortfolioTerm = close;
}());
