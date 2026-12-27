/* db-worker.js — SQLite in a worker, so a query that never ends can be stopped without freezing the page. The tables
   are filled from the same records the squares are drawn from, and `id` is the number of the square. */
'use strict';
importScripts('../vendor/sqljs/sql-wasm.js', 'viz/records.js?v=1');

var TABLES = 'CREATE TABLE signs(id INTEGER PRIMARY KEY, video INT, centre TEXT, second INT, read_as TEXT, street TEXT, verdict TEXT);' +
  'CREATE TABLE loans(id INTEGER PRIMARY KEY, amount INT, months INT, purpose TEXT, account TEXT, risk REAL, paid_back INT);' +
  'CREATE TABLE courses(id INTEGER PRIMARY KEY, code TEXT, subject TEXT, level INT, name TEXT, depth INT, opens INT);' +
  'CREATE TABLE prerequisites(course TEXT, mentions TEXT);';

function fill(db, table, rows) {
  if (!rows.length) return;
  var q = db.prepare('INSERT INTO ' + table + ' VALUES(' + rows[0].map(function () { return '?'; }).join() + ')');
  rows.forEach(function (r) { q.run(r); }); q.free();
}
var ready = Promise.all([initSqlJs({ locateFile: function (f) { return '../vendor/sqljs/' + f; } }), Records.load(['signs', 'loans', 'courses'])]).then(function (got) {
  var db = new got[0].Database(), R = got[1], S = R.signs, L = R.loans, C = R.courses, links = [];
  function rows(n, row) { var l = []; for (var i = 0; i < n; i++) l.push(row(i)); return l; }
  C.pre.forEach(function (p, k) { p.forEach(function (m) { links.push([C.code[k], C.code[m]]); }); });
  db.run(TABLES + 'BEGIN');
  fill(db, 'signs', rows(S.n, function (i) { return [i, S.video[i] + 1, Records.CENTRES[S.videos[S.video[i]].centre], S.second[i], S.read[S.street[i]], S.name(i), Records.VERDICTS[S.why[i]]]; }));
  fill(db, 'loans', rows(L.n, function (i) { return [R.firstLoan + i, L.amount[i], L.months[i], L.purposes[L.purpose[i]], Records.ACCOUNTS[L.account[i]], L.risk[i], 1 - L.bad[i]]; }));
  fill(db, 'courses', rows(C.n, function (i) { return [R.firstCourse + i, C.code[i], C.subjects[C.subject[i]], Number(C.code[i].slice(-4, -3)) * 1000, C.name[i], C.depth[i], C.next[i].length]; }));
  fill(db, 'prerequisites', links);
  db.run('COMMIT');
  return db;
});

var MOST = 20000;                                                         // rows sent back, more than there are squares
onmessage = function (e) {
  ready.then(function (db) {
    var began = performance.now(), result = db.exec(e.data.sql), last = result[result.length - 1], ms = performance.now() - began;
    postMessage({ id: e.data.id, ms: ms, changed: db.getRowsModified(), columns: last ? last.columns : [], total: last ? last.values.length : 0, rows: last ? last.values.slice(0, MOST) : [] });
  }).catch(function (err) { postMessage({ id: e.data.id, error: String(err.message || err) }); });
};
ready.then(function () { postMessage({ ready: true }); }, function (err) { postMessage({ broken: String(err.message || err) }); });
