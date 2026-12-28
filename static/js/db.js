/* db.js — the page's side of the database. Nothing is fetched until the first query. The SQL part of the home page and
   the terminal both use it.
     DB.query('SELECT …').then(({ columns, rows, total, ms }) => …)
   It rejects with SQLite's own message, or with one of the page's, and that one has `ours`. */
(function () {
'use strict';

var HERE = document.currentScript.src, LIMIT = 6000;                      // a query gets this long, in ms
var worker = null, waiting = {}, last = 0, started = false;

function stop(message) {
  if (worker) worker.terminate(); worker = null; started = false;
  Object.keys(waiting).forEach(function (id) { var e = new Error(message); e.ours = true; clearTimeout(waiting[id].timer); waiting[id].fail(e); });
  waiting = {};
}
function limit(id) {
  var w = waiting[id]; if (!w || w.timer) return;
  w.timer = setTimeout(function () { stop(Site.say('That took over {n} seconds, so I stopped it.', { n: LIMIT / 1000 })); }, LIMIT);
}
function start() {
  worker = new Worker(HERE.replace(/db\.js/, 'db-worker.js'));
  worker.onmessage = function (e) {
    var m = e.data;
    if (m.ready) { started = true; Object.keys(waiting).forEach(limit); return; }
    if (m.broken) { broken(); return; }
    var w = waiting[m.id]; if (!w) return;
    clearTimeout(w.timer); delete waiting[m.id];
    if (m.error) w.fail(new Error(m.error)); else w.done(m);
  };
  worker.onerror = broken;
}
function broken() { stop(Site.say('The database couldn\u2019t start here.')); }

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
