/* sql.js — the SQL part of the home page. Any result with an id column pulls its squares out of the chart. */
(function () {
'use strict';

var step = document.getElementById('sql'), box = step.querySelector('textarea'), run = step.querySelector('.sql .btn'), note = step.querySelector('.sql-note'), out = step.querySelector('.rows'), list = step.querySelector('.examples');

var EXAMPLES = [
  ['Loans it got badly wrong', 'SELECT id, amount, months, purpose, risk\nFROM loans\nWHERE paid_back = 0 AND risk < 0.1'],
  ['Busiest prerequisites', 'SELECT id, code, name, opens\nFROM courses\nORDER BY opens DESC\nLIMIT 25'],
  ['Signs on Walkley Road', "SELECT id, street, video, second\nFROM signs\nWHERE street = 'Walkley Road'"],
  ['Long loans for used cars', "SELECT id, amount, months, risk, paid_back\nFROM loans\nWHERE purpose = 'a used car' AND months > 30"]
];

/* the numbers behind each chart further up the page */
var CHARTS = {
  verdicts: 'SELECT verdict, count(*) AS readings\nFROM signs\nGROUP BY verdict\nORDER BY readings DESC',
  streets: "SELECT street, count(*) AS readings,\n  count(DISTINCT video) AS videos\nFROM signs\nWHERE verdict = 'real' AND centre = 'Walkley'\nGROUP BY street\nORDER BY readings DESC",
  colliston: "SELECT id, video, second, read_as, street\nFROM signs\nWHERE street = 'Colliston Crescent'",
  risk: 'SELECT CAST(risk * 20 + 1e-9 AS INT) * 5 AS percent,\n  count(*) AS loans, sum(1 - paid_back) AS went_bad\nFROM loans\nGROUP BY percent',
  cutoff: 'WITH RECURSIVE line(cutoff) AS (\n  SELECT 5 UNION ALL\n  SELECT cutoff + 5 FROM line WHERE cutoff < 85)\nSELECT cutoff,\n  sum(risk * 100 < cutoff AND NOT paid_back) AS missed,\n  sum(risk * 100 >= cutoff AND paid_back) AS refused,\n  sum(risk * 100 < cutoff AND NOT paid_back) * 5\n    + sum(risk * 100 >= cutoff AND paid_back) AS cost\nFROM line, loans\nGROUP BY cutoff ORDER BY cost'
};
function chain(code) {
  return "WITH RECURSIVE back(code) AS (\n  SELECT '" + code + "' UNION\n  SELECT mentions FROM prerequisites\n  JOIN back ON course = code)\nSELECT id, code, name, depth\nFROM courses JOIN back USING (code)\nORDER BY depth";
}

function cell(row, tag, text) { var c = document.createElement(tag); c.textContent = text === null ? 'null' : text; if (typeof text === 'number') c.className = 'n'; row.appendChild(c); return c; }
function draw(r) {
  var id = r.columns.indexOf('id'), t = document.createElement('table'), head = t.createTHead().insertRow(), body = t.createTBody(), n = r.total;
  r.columns.forEach(function (c, k) { var th = cell(head, 'th', c); th.scope = 'col'; if (typeof (r.rows[0] || [])[k] === 'number') th.className = 'n'; });
  r.rows.slice(0, 100).forEach(function (v) { var row = body.insertRow(); v.forEach(function (x) { cell(row, 'td', x); }); if (id >= 0) row.dataset.i = v[id]; });
  out.textContent = ''; out.hidden = !n; if (n) { out.appendChild(t); out.scrollTop = 0; }
  note.textContent = !r.columns.length ? 'Done. That query doesn\u2019t return rows.' : (n === 1 ? '1 row' : n.toLocaleString('en') + ' rows') + ' in ' + (r.ms < 10 ? r.ms.toFixed(1) : Math.round(r.ms)) + ' ms.' + (n > 100 ? ' Showing the first 100.' : '') + (id < 0 && n ? ' Select id as well to see the squares.' : '');
  if (Site.stage) Site.stage.light(id >= 0 ? r.rows.map(function (v) { return v[id]; }) : null);
}
function query() {
  if (!DB.started()) note.textContent = 'Starting the database\u2026';
  run.disabled = true;
  return DB.query(box.value).then(draw, function (e) { out.hidden = true; note.textContent = /^(That took|The database)/.test(e.message) ? e.message : 'SQLite says ' + e.message + '.'; }).then(function () { run.disabled = false; });
}
function ask(sql) { box.value = sql; box.rows = Math.min(11, Math.max(4, sql.split('\n').length)); return query(); }

EXAMPLES.forEach(function (x) {
  var li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.className = 'quiet'; b.textContent = x[0];
  b.addEventListener('click', function () { ask(x[1]); }); li.appendChild(b); list.appendChild(li);
});
box.value = EXAMPLES[0][1]; box.rows = 4;
run.addEventListener('click', query);
box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); query(); } });

/* pointing at a row points at its square */
out.addEventListener('pointerover', function (e) { var r = e.target.closest('tr[data-i]'); if (r && Site.stage && Site.stage.scene() === 'pick') Site.stage.point(+r.dataset.i); });
out.addEventListener('pointerleave', function () { if (Site.stage) Site.stage.point(-1); });

/* "See the query" under a chart brings its SQL here */
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-query]'); if (!b) return;
  var name = b.dataset.query, C = Site.stage.records.courses;
  asked = true; step.scrollIntoView({ block: 'center' }); ask(name === 'chain' ? chain(C.code[Site.stage.trace()]) : CHARTS[name]); box.focus({ preventScroll: true });
});

/* the first time someone gets here, the first example runs by itself */
var asked = false;
function first(scene) { if (scene === 'pick' && !asked) { asked = true; query(); } }
Site.staged.then(function (stage) { stage.on('scene', first); first(stage.scene()); }, function () {});
}());
