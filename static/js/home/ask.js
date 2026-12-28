/* ask.js — questions about the records, answered by a real database in the page. Each one is a plain question, the SQL
   that answers it, and a sentence made from the result. The squares behind the answer are pulled out of the chart. */
(function () {
'use strict';

var band = document.getElementById('sql'), box = band.querySelector('textarea'), run = band.querySelector('.sql .btn'), note = band.querySelector('.sql-note');
var answer = band.querySelector('.answer'), host = band.querySelector('.stage'), out = band.querySelector('.rows'), list = band.querySelector('.questions'), stage = null;

var say = Site.say, num = Site.num, pct = Site.pct;

/* tell(rows, total) is the answer. A question without ids in its result names the squares it is about in `about`. */
var QUESTIONS = [
  { ask: 'Which loans fooled my model?', sql: 'SELECT id, amount, months, purpose, risk\nFROM loans\nWHERE paid_back = 0 AND risk < 0.1\nORDER BY risk',
    tell: function (r, n) { return say('{n} loans looked safe, with a risk under 10%, and were never paid back.', { n: num(n) }); }, unit: 'loans it got wrong' },
  { ask: 'Do longer loans go bad more often?', sql: "SELECT CASE WHEN months <= 12 THEN '" + say('1 year or less') + "'\n    WHEN months <= 24 THEN '" + say('up to 2 years') + "'\n    WHEN months <= 36 THEN '" + say('up to 3 years') + "'\n    ELSE '" + say('over 3 years') + "' END AS length,\n  count(*) AS loans,\n  round(100.0 * sum(paid_back = 0) / count(*)) AS percent_bad\nFROM loans\nGROUP BY length\nORDER BY percent_bad",
    tell: function (r) { return say('Yes. {long} of loans over three years went bad, against {short} of the ones for a year or less.', { long: pct(r[r.length - 1][2]), short: pct(r[0][2]) }); },
    about: function () { return 'SELECT id FROM loans WHERE months > 36 AND paid_back = 0'; }, unit: 'long loans that went bad' },
  { ask: 'Which course do the most others ask for?', sql: 'SELECT id, code, name, opens\nFROM courses\nORDER BY opens DESC\nLIMIT 25',
    tell: function (r) { return say('{code}, {name}. The prerequisites of {n} other courses mention it.', { code: r[0][1], name: r[0][2], n: num(r[0][3]) }); }, unit: 'busiest prerequisites' },
  { ask: 'Where does the longest chain of courses end?', sql: 'WITH RECURSIVE back(code) AS (\n  SELECT code FROM (SELECT code FROM courses\n    ORDER BY depth DESC LIMIT 1)\n  UNION SELECT mentions FROM prerequisites\n  JOIN back ON course = code)\nSELECT id, code, name, depth\nFROM courses JOIN back USING (code)\nORDER BY depth DESC',
    tell: function (r, n) { return say('At {code}, {name}. It is {deep} courses deep, and its prerequisites lead back to {n} others.', { code: r[0][1], name: r[0][2], deep: r[0][3], n: num(n - 1) }); }, unit: 'courses on the way there' },
  { ask: 'Which street did the cameras read most?', sql: "SELECT street, count(*) AS times,\n  count(DISTINCT video) AS videos\nFROM signs\nWHERE verdict = 'real'\nGROUP BY street\nORDER BY times DESC",
    tell: function (r) { return say('{street}. Its signs were read {n} times across {videos} videos.', { street: r[0][0], n: num(r[0][1]), videos: r[0][2] }); },
    about: function (r) { return "SELECT id FROM signs WHERE verdict = 'real' AND street = '" + r[0][0].replace(/'/g, "''") + "'"; }, unit: 'readings of it' }
];

function cell(row, tag, text) { var c = document.createElement(tag); c.textContent = text === null ? 'null' : text; if (typeof text === 'number') c.className = 'n'; row.appendChild(c); return c; }
/* The answers to these questions are in the page's language. A query somebody wrote shows what the database holds. */
function table(r, ours) {
  var id = r.columns.indexOf('id'), t = document.createElement('table'), head = t.createTHead().insertRow(), body = t.createTBody();
  r.columns.forEach(function (c, k) { if (k === id) return; var name = c.replace(/_/g, ' '), th = cell(head, 'th', ours ? say(name) : name); th.scope = 'col'; if (typeof (r.rows[0] || [])[k] === 'number') th.className = 'n'; });
  r.rows.slice(0, 100).forEach(function (v) { var row = body.insertRow(); v.forEach(function (x, k) { if (k !== id) { var td = cell(row, 'td', x); if (ours && Site.french) td.textContent = typeof x === 'number' ? num(x) : say(x); } }); if (id >= 0) row.dataset.i = v[id]; });
  out.hidden = !r.total; out.removeAttribute('aria-busy');
  if (r.total && blank) { out.insertBefore(t, blank); handOver(t); } else { out.textContent = ''; blank = null; if (r.total) out.appendChild(t); }
  out.scrollTop = 0;
}
function pull(ids, unit) { if (stage) stage.light(ids, unit); }

/* ── Until SQLite is here the table is there already, with one square for each letter. Then the squares turn into the answer,
   left to right and a little later on every row. ── */
var LETTERS = [[6, 6, 7, 4], [5, 2, 9, 5], [4, 2, 9, 5], [4, 2, 10, 5], [4, 2, 9, 5]], blank = document.createElement('table');
LETTERS.forEach(function (row, k) {
  var tr = blank.insertRow(); tr.style.setProperty('--k', k);
  row.forEach(function (n, c) { var td = tr.insertCell(), i = document.createElement('i'); if (c !== 2) td.className = 'n'; i.style.setProperty('--n', n); td.appendChild(i); });
});
blank.className = 'blank'; blank.setAttribute('aria-hidden', 'true'); out.appendChild(blank); out.hidden = false; out.setAttribute('aria-busy', 'true');
function handOver(t) {
  var was = blank, high = t.rows[0].offsetHeight, most = LETTERS.length - 1, seen = [], left = [], k; blank = null;
  if (!Site.moves()) { was.remove(); return; }
  function edge(x, side) {
    return 'polygon(' + side + ' 0, ' + LETTERS.map(function (_, n) { var at = Math.max(0, Math.min(100, x - n * 10)) + '% '; return at + n * high + 'px, ' + at + (n < most ? (n + 1) * high + 'px' : '100%'); }).join(', ') + ', ' + side + ' 100%)';
  }
  for (k = 0; k <= 16; k++) { var x = k / 16 * (100 + most * 10); seen.push({ clipPath: edge(x, '0%') }); left.push({ clipPath: edge(x, '100%') }); }
  t.animate(seen, 480); was.classList.add('is-over'); was.animate(left, 480).onfinish = function () { was.remove(); };
}

var turn = 0;
function query(q) {
  var mine = ++turn; if (!DB.started()) note.textContent = say('Starting the database\u2026');
  run.disabled = true;
  return DB.query(box.value).then(function (r) {
    if (mine !== turn) return;
    var id = r.columns.indexOf('id'), n = r.total;
    table(r, !!q);
    answer.textContent = q && n ? q.tell(r.rows, n) : !r.columns.length ? say('Done. That query doesn\u2019t return rows.') : Site.many(n, '{n} row.', '{n} rows.');
    note.textContent = say('It took {n} ms.', { n: num(r.ms, r.ms < 10 ? 1 : 0) }) + (n > 100 ? ' ' + say('Showing the first 100 rows.') : '') + (id < 0 && n && !q ? ' ' + say('Select id as well to see the squares.') : '');
    if (id >= 0) pull(r.rows.map(function (v) { return v[id]; }), q ? q.unit : 'selected');
    else if (q && q.about && n) return DB.query(q.about(r.rows)).then(function (more) { if (mine === turn) pull(more.rows.map(function (v) { return v[0]; }), q.unit); });
    else pull(null);
  }).catch(function (e) {
    if (mine !== turn) return;
    out.hidden = true; out.textContent = ''; blank = null; answer.textContent = say('That didn\u2019t run.'); note.textContent = e.ours ? e.message : say('SQLite says {what}.', { what: e.message });
  }).then(function () { if (mine === turn) run.disabled = false; });
}

var buttons = QUESTIONS.map(function (q) {
  var li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = say(q.ask); b.setAttribute('aria-pressed', 'false');
  b.addEventListener('click', function () { pick(q); }); li.appendChild(b); list.appendChild(li);
  return b;
});
var dot = Site.glide(list, function (b) { return [0, (b.height - 9) / 2, 9, 9]; });
function press(k) { buttons.forEach(function (b, n) { b.setAttribute('aria-pressed', String(n === k)); }); dot(buttons[k] || null); }
function pick(q) { press(QUESTIONS.indexOf(q)); box.value = q.sql; return query(q); }
box.value = QUESTIONS[0].sql;
box.addEventListener('input', function () { press(-1); });
run.addEventListener('click', function () { var k = QUESTIONS.findIndex(function (q) { return q.sql === box.value; }); query(QUESTIONS[k]); });
box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run.click(); } });

/* pointing at a row points at its square */
out.addEventListener('pointerover', function (e) { var r = e.target.closest('tr[data-i]'); if (r && stage) stage.point(+r.dataset.i); });
out.addEventListener('pointerleave', function () { if (stage) stage.point(-1); });

/* nothing is fetched until someone gets here, and then the first question answers itself */
new IntersectionObserver(function (e, o) {
  if (!e[e.length - 1].isIntersecting) return; o.disconnect();
  Site.staged.then(function (first) {
    stage = new Stage(host, first.records, { wide: 560, area: function (W, H) { return { x: 18, y: 14, w: W - 36, h: H - 22 }; } });
    stage.show('pick'); pick(QUESTIONS[0]);
  }, function () {});
}, { rootMargin: '120px 0px' }).observe(host);
}());
