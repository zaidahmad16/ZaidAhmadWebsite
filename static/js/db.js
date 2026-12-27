/* db.js — the page's side of the database. Nothing is fetched until the first query. The SQL part of the home page and
   the terminal both use it.
     DB.query('SELECT …').then(({ columns, rows, total, ms }) => …)   rejects with SQLite's own message */
(function () {
'use strict';

var HERE = document.currentScript.src, LIMIT = 6000;                      // a query gets this long, in ms
var worker = null, waiting = {}, last = 0, started = false;

function stop(message) {
  if (worker) worker.terminate(); worker = null; started = false;
  Object.keys(waiting).forEach(function (id) { clearTimeout(waiting[id].timer); waiting[id].fail(new Error(message)); });
  waiting = {};
}
function limit(id) {
  var w = waiting[id]; if (!w || w.timer) return;
  w.timer = setTimeout(function () { stop('That took over ' + LIMIT / 1000 + ' seconds, so I stopped it.'); }, LIMIT);
}
function start() {
  worker = new Worker(HERE.replace(/db\.js/, 'db-worker.js'));
  worker.onmessage = function (e) {
    var m = e.data;
    if (m.ready) { started = true; Object.keys(waiting).forEach(limit); return; }
    if (m.broken) { stop('The database couldn\u2019t start here.'); return; }
    var w = waiting[m.id]; if (!w) return;
    clearTimeout(w.timer); delete waiting[m.id];
    if (m.error) w.fail(new Error(m.error)); else w.done(m);
  };
  worker.onerror = function () { stop('The database couldn\u2019t start here.'); };
}

window.DB = {
  started: function () { return started; },
  query: function (sql) {
    if (!worker) start();
    return new Promise(function (done, fail) {
      var id = ++last; waiting[id] = { done: done, fail: fail }; worker.postMessage({ id: id, sql: sql }); if (started) limit(id);
    });
  }
};
}());
