/* controls.js — the two charts you can change, wired to their controls. The home page and the project pages both use
   them, so each one only needs the right markup inside the element it is given. */
(function () {
'use strict';

/* a slider and three totals for the loan cutoff */
function cutoff(el, stage) {
  var slider = el.querySelector('input[type="range"]'), at = el.querySelector('[data-cut]');
  function tell(r) {
    slider.value = stage.cutoff(); at.textContent = Site.pct(r.cut); slider.setAttribute('aria-valuetext', Site.say('{risk}, cost {cost}', { risk: Site.pct(r.cut), cost: Site.num(r.cost) }));
    ['stopped', 'missed', 'refused'].forEach(function (k) { el.querySelector('[data-out="' + k + '"]').textContent = Stage.num(r[k]); });
  }
  slider.addEventListener('input', function () { stage.cutoff(+slider.value); });
  stage.on('cutoff', tell); tell(stage.outcomes[stage.cutoff()]);
}

/* A text box that searches a list. Arrow keys move, Enter picks, Escape puts the last choice back.
   items: { id, code, name }. `choose` gets the picked item. */
var made = 0;
function finder(el, items, choose) {
  var input = el.querySelector('input'), list = document.createElement('ul'), id = 'finder-' + ++made, found = [], at = -1, now = '';
  list.id = id; list.hidden = true; list.setAttribute('role', 'listbox'); el.appendChild(list);
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-controls', id);
  items.forEach(function (it) { it.key = (it.code + ' ' + it.code.replace(' ', '') + ' ' + it.name).toLowerCase(); });

  function search(text) {
    var words = text.toLowerCase().trim().split(/\s+/).filter(Boolean), start = [], rest = [];
    if (!words.length) return [];
    for (var i = 0; i < items.length && start.length < 40; i++) {
      var key = items[i].key;
      if (!words.every(function (w) { return key.indexOf(w) >= 0; })) continue;
      (key.indexOf(words.join(' ')) === 0 || items[i].code.slice(-4).indexOf(words[0]) === 0 || items[i].name.toLowerCase().indexOf(words.join(' ')) === 0 ? start : rest).push(items[i]);
    }
    return start.concat(rest).slice(0, 40);
  }
  function mark(k) {
    at = k; Array.prototype.forEach.call(list.children, function (li, n) { li.setAttribute('aria-selected', n === k); });
    if (k >= 0 && list.children[k]) { input.setAttribute('aria-activedescendant', list.children[k].id); list.children[k].scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
  }
  function shut() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); mark(-1); }
  function open() {
    found = search(input.value); list.textContent = '';
    found.forEach(function (it, n) {
      var li = document.createElement('li'), b = document.createElement('b'); li.id = id + '-' + n; li.setAttribute('role', 'option');
      b.textContent = it.code; li.appendChild(b); li.appendChild(document.createTextNode(it.name)); list.appendChild(li);
    });
    if (!found.length && input.value.trim()) { var none = document.createElement('li'); none.className = 'none'; none.textContent = Site.say('No course matches that.'); list.appendChild(none); }
    list.hidden = !list.children.length; input.setAttribute('aria-expanded', String(!list.hidden)); mark(found.length ? 0 : -1);
  }
  function pick(it) { if (!it) return; set(it); shut(); choose(it); }
  function set(it) { now = it.code + ' ' + it.name; input.value = now; }

  input.addEventListener('input', open);
  input.addEventListener('focus', function () { input.select(); });
  input.addEventListener('blur', function () { shut(); input.value = now; });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.hidden) open(); else mark((at + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % Math.max(1, found.length)); }
    else if (e.key === 'Enter' && !list.hidden) { e.preventDefault(); pick(found[at]); }
    else if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); shut(); input.value = now; input.select(); }
  });
  list.addEventListener('pointerdown', function (e) { e.preventDefault(); });          // keep the focus in the box
  list.addEventListener('click', function (e) { var li = e.target.closest('li'); if (li) pick(found[Array.prototype.indexOf.call(list.children, li)]); });
  return { set: set };
}

/* a course box, and what the course leads back and on to */
function course(el, stage) {
  var C = stage.records.courses, back = el.querySelector('[data-back]'), on = el.querySelector('[data-on]');
  var items = C.code.map(function (code, k) { return { id: k, code: code, name: C.name[k] }; });
  var box = finder(el.querySelector('.finder'), items, function (it) { stage.trace(it.id); });
  function tell(t) {
    box.set(items[t.course]);
    back.innerHTML = t.back ? Site.many(t.back, 'Its prerequisites lead back to <b>{n} course</b>.', 'Its prerequisites lead back to <b>{n} courses</b>.') : Site.say('It needs nothing first.');
    on.innerHTML = t.on ? Site.many(t.on, 'It leads on to <b>{n}</b> other.', 'It leads on to <b>{n}</b> more.') : Site.say('No other course mentions it.');
  }
  box.set(items[stage.trace()]); stage.on('trace', tell);
}

window.Controls = { cutoff: cutoff, course: course, finder: finder };
}());
