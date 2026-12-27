/* grid.js — skills against the places I used them. The projects double as the full list of them. Picking a skill keeps
   the rows that use it and says which they are. The table turns on its side on a narrow screen. */
(function () {
'use strict';

var host = document.querySelector('#skills .grid'), said = document.createElement('p'), picked = null, sideways = null;
var places = Site.projects.concat(Site.jobs.filter(function (j) { return j.key === 'ircc' || j.key === 'ccss'; }));
var skills = []; Site.skills.forEach(function (g, n) { g.list.forEach(function (s, k) { skills.push({ name: s[0], used: s[1].split(' '), group: n, first: k === 0 }); }); });
function has(skill, place) { return skill.used.indexOf(place.key) >= 0; }

function add(parent, tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
function skillHead(row, s, k, scope) {
  var th = add(row, 'th', 'skill' + (s.first ? ' first' : '')), b = add(th, 'button', '', s.name); th.scope = scope; b.type = 'button'; b.dataset.skill = k; b.setAttribute('aria-pressed', String(picked === k));
}
function placeHead(row, p, scope) {
  var th = add(row, 'th', 'place'), a = add(th, 'a', '', scope === 'row' ? (p.at && p.from ? p.short : p.name) : p.short); th.scope = scope; a.href = p.from ? '#' + p.id : 'projects/' + p.id + '.html';
  if (scope === 'row') add(th, 'span', '', p.from ? p.name : String(p.year));
}
function cell(row, s, k, p) {
  var td = add(row, 'td', s.first ? 'first' : ''); td.dataset.s = k; td.dataset.p = p.key; td.dataset.g = s.group;
  if (has(s, p)) { td.classList.add('on'); add(add(td, 'i'), 'span', 'sr', 'yes'); }
}

function draw() {
  var t = document.createElement('table'), head = t.createTHead(), row, body, groups;
  t.className = 'uses' + (sideways ? ' uses--tall' : '');
  if (!sideways) {
    groups = head.insertRow(); groups.className = 'groups'; add(groups, 'td');
    Site.skills.forEach(function (g) { var th = add(groups, 'th', 'first', g.group); th.colSpan = g.list.length; th.scope = 'colgroup'; });
    row = head.insertRow(); row.className = 'names'; add(row, 'td'); skills.forEach(function (s, k) { skillHead(row, s, k, 'col'); });
    body = t.createTBody();
    places.forEach(function (p) { row = body.insertRow(); row.dataset.p = p.key; placeHead(row, p, 'row'); skills.forEach(function (s, k) { cell(row, s, k, p); }); });
  } else {
    row = head.insertRow(); row.className = 'names'; add(row, 'td'); places.forEach(function (p) { placeHead(row, p, 'col'); });
    skills.forEach(function (s, k) {
      if (s.first) { body = t.createTBody(); groups = body.insertRow(); groups.className = 'groups'; var th = add(groups, 'th', '', Site.skills[s.group].group); th.colSpan = places.length + 1; th.scope = 'rowgroup'; }
      row = body.insertRow(); row.dataset.s = k; skillHead(row, s, k, 'row'); places.forEach(function (p) { cell(row, s, k, p); });
    });
  }
  host.textContent = ''; add(host, 'div', 'uses-wrap').appendChild(t); host.appendChild(said); fit(); mark();
}
/* every skill gets the same width, plus a little room where a group starts */
function fit() {
  var t = host.querySelector('table'), W = host.clientWidth, name = W < 1100 ? 212 : 236, step, cols;
  cols = t.querySelector('colgroup') || t.insertBefore(document.createElement('colgroup'), t.firstChild); cols.textContent = '';
  if (sideways) { t.style.setProperty('--dot', '12px'); add(cols, 'col').style.width = '146px'; places.forEach(function () { add(cols, 'col'); }); return; }
  step = Math.min(42, Math.floor((W - name - Site.skills.length * 14) / skills.length)); t.style.setProperty('--dot', Math.round(step * 0.55) + 'px');
  [name].concat(skills.map(function (s) { return step + (s.first ? 14 : 0); })).forEach(function (w) { add(cols, 'col').style.width = w + 'px'; });
  t.style.width = name + skills.length * step + Site.skills.length * 14 + 'px';
}

/* `at` is what the pointer or the keyboard is on, { s, p }, and wins over the picked skill */
function mark(at) {
  var t = host.querySelector('table'), s = at && at.s !== undefined ? at.s : at && at.p ? null : picked, p = at && at.p, sk = s === null || s === undefined ? null : skills[s];
  t.classList.toggle('is-marked', !!(sk || p));
  Array.prototype.forEach.call(t.querySelectorAll('td[data-s]'), function (td) {
    var mine = (!sk || +td.dataset.s === +s) && (!p || td.dataset.p === p); td.classList.toggle('lit', !!(sk || p) && mine);
  });
  Array.prototype.forEach.call(t.querySelectorAll('.place'), function (th, k) { th.classList.toggle('lit', p ? places[k].key === p : !!sk && has(sk, places[k])); });
  Array.prototype.forEach.call(t.querySelectorAll('.skill'), function (th, k) { th.classList.toggle('lit', sk ? k === +s : !!p && skills[k].used.indexOf(p) >= 0); });
}
function say() {
  if (picked === null) { said.textContent = 'Pick a skill to see where I used it.'; return; }
  var s = skills[picked], in_ = places.filter(function (p) { return has(s, p); }), names = in_.map(function (p) { return p.from ? 'my time at ' + p.short : p.name; });
  said.innerHTML = ''; add(said, 'b', '', s.name); said.append(' is in ' + (names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0]) + '.');
}

host.addEventListener('click', function (e) {
  var b = e.target.closest('button[data-skill]'); if (!b) return;
  picked = picked === +b.dataset.skill ? null : +b.dataset.skill;
  Array.prototype.forEach.call(host.querySelectorAll('button[data-skill]'), function (x) { x.setAttribute('aria-pressed', String(picked === +x.dataset.skill)); });
  mark(); say();
});
function spot(e) {
  var x = e.target.closest('td[data-s], th.skill, th.place'); if (!x) return null;
  if (x.matches('td')) return x.classList.contains('on') ? { s: +x.dataset.s, p: x.dataset.p } : null;
  if (x.matches('.skill')) return { s: +x.firstChild.dataset.skill };
  return { p: places[Array.prototype.indexOf.call(host.querySelectorAll('.place'), x)].key };
}
host.addEventListener('pointerover', function (e) { if (e.pointerType === 'mouse') mark(spot(e)); });
host.addEventListener('pointerleave', function () { mark(); });

said.className = 'uses-said'; said.setAttribute('role', 'status'); say();
new ResizeObserver(function () { var s = host.clientWidth < 900; if (s !== sideways) { sideways = s; draw(); } else fit(); }).observe(host);

/* so search and the terminal can send people to a skill */
Site.pickSkill = function (name) {
  var k = skills.findIndex(function (s) { return s.name.toLowerCase() === name.toLowerCase(); }); if (k < 0) return false;
  picked = k; draw(); say(); document.getElementById('skills').scrollIntoView(); return true;
};
function address() { skills.forEach(function (s) { if (location.hash === '#' + Site.skillId(s.name)) Site.pickSkill(s.name); }); }     // #skill-python
addEventListener('hashchange', address); address();
}());
