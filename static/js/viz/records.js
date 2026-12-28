/* records.js — every record behind the charts, unpacked from static/data into plain arrays. A record gets one number
   and keeps it in every chart: street names first, then loans, then courses. db-worker.js uses this file too. */
(function (scope) {
'use strict';

var DATA = new URL('../../data/', scope.document ? document.currentScript.src : scope.location.href.replace(/[^/]*$/, 'viz/')).href;
var VERSION = '?v=1';
var files = {};

function get(name) {
  return files[name] || (files[name] = fetch(DATA + name + '.json' + VERSION).then(function (r) {
    if (!r.ok) throw new Error(name + '.json: ' + r.status);
    return r.json();
  }).catch(function (e) { delete files[name]; throw e; }));
}

var CENTRES = ['Walkley', 'Canotek', 'Smiths Falls', 'Winchester'];
var VERDICTS = ['real', 'wrong country', 'map on screen', 'logo on screen', 'no junction'];
var ACCOUNTS = ['overdrawn', 'under 200', '200 or more', 'none'];
var LONGEST = [12, 15, 24, 30, Infinity];                                 // the model's five loan lengths, in months

/* street names read off dashcam video, at most one a second */
function unpackSigns(file) {
  var g = { n: 0, videos: [], video: [], second: [], street: [], why: [], read: [], full: {} };
  if (!file) return g;
  g.n = file.s.length; g.videos = file.videos.map(function (v) { return { centre: v[0], frames: v[2], readings: v[3] }; });
  g.street = file.s; g.read = file.streets; g.full = file.full;
  for (var i = 0, v = 0, left = file.videos[0][3], t = 0; i < g.n; i++) {
    while (!left) { left = file.videos[++v][3]; t = 0; }
    t += file.dt[i]; left--;
    g.video[i] = v; g.second[i] = t; g.why[i] = +file.w[i];
  }
  g.name = function (i) { return g.why[i] ? null : g.full[g.street[i]]; };
  return g;
}

/* loans, each with the risk given by a model that never saw it */
function unpackLoans(file) {
  var l = { n: 0, risk: [], bad: [], months: [], amount: [], account: [], length: [], purpose: [], purposes: [], answers: [] };
  if (!file) return l;
  l.n = file.risk.length;
  ['months', 'amount', 'purpose', 'purposes', 'answers'].forEach(function (k) { l[k] = file[k]; });
  for (var i = 0; i < l.n; i++) {
    l.risk[i] = file.risk[i] / 1000; l.bad[i] = +file.bad[i]; l.account[i] = +file.account[i] - 1;
    l.length[i] = LONGEST.findIndex(function (m) { return file.months[i] <= m; });
  }
  return l;
}

/* courses, and which other courses their prerequisites mention */
function unpackCourses(file) {
  var c = { n: 0, code: [], name: [], subject: [], subjects: [], pre: [], next: [], depth: [] }, open = [];
  if (!file) return c;
  file.subjects.forEach(function (s, k) {
    c.subjects.push(s[0]);
    s[1].forEach(function (number) { c.code.push(s[0] + ' ' + String(number).padStart(4, '0')); c.subject.push(k); c.next.push([]); });
  });
  c.n = c.code.length; c.name = file.names; c.pre = file.pre.map(function (p) { return p || []; });
  c.pre.forEach(function (p, k) { p.forEach(function (q) { c.next[q].push(k); }); });
  /* how long the longest chain of mentions behind a course is, itself included. A few courses mention each other. */
  function depth(k) {
    if (c.depth[k]) return c.depth[k];
    if (open[k]) return 0;
    open[k] = true;
    var most = c.pre[k].reduce(function (m, p) { return Math.max(m, depth(p)); }, 0);
    open[k] = false;
    return (c.depth[k] = most + 1);
  }
  for (var i = 0; i < c.n; i++) depth(i);
  /* every course reachable from one, backwards (pre) or forwards (next) */
  c.chain = function (from, way) {
    var seen = {}, list = [];
    (function walk(k) { c[way][k].forEach(function (q) { if (!seen[q] && q !== from) { seen[q] = true; list.push(q); walk(q); } }); }(from));
    return list;
  };
  return c;
}

var WHY = ['', 'Thrown out. It came from the wrong Winchester, the one in England.', 'Thrown out. It came from a map drawn over the video.', 'Thrown out. It came from a logo that never left the screen.', 'Thrown out. That street doesn\u2019t meet the ones around it.'];

function pack(files) {
  var S = unpackSigns(files.signs), L = unpackLoans(files.loans), C = unpackCourses(files.courses);
  var R = { signs: S, loans: L, courses: C, map: files.map, firstLoan: S.n, firstCourse: S.n + L.n, n: S.n + L.n + C.n };
  R.kind = function (i) { return i < R.firstLoan ? 'sign' : i < R.firstCourse ? 'loan' : 'course'; };
  R.tell = function (i) {                                                 // about one record: a title, a sentence, and a few words that go beside the title
    var say = scope.Site.say, many = scope.Site.many;                     // only a page asks, never the database
    if (i < R.firstLoan) {
      var at = Math.floor(S.second[i] / 60), when = at ? many(at, '{n} minute in', '{n} minutes in') : say('in the first minute');
      return S.why[i] ? [say('Read as \u201c{name}\u201d', { name: S.read[S.street[i]] }), say(WHY[S.why[i]]), when] : [S.name(i), say('A real sign, so I kept it.'), when];
    }
    if (i < R.firstCourse) {
      var n = i - R.firstLoan;
      return [say('{amount} marks for {what}', { amount: scope.Site.num(L.amount[n]), what: say(L.purposes[L.purpose[n]]) }),
        say(L.bad[n] ? 'My model said {risk} risk. It went bad.' : 'My model said {risk} risk. It was paid back.', { risk: scope.Site.pct(Math.round(L.risk[n] * 100)) }), say('over {n} months', { n: L.months[n] })];
    }
    var k = i - R.firstCourse, before = C.pre[k].length, after = C.next[k].length;
    return [C.code[k] + ' ' + C.name[k], (before ? many(before, 'Its prerequisites mention {n} course', 'Its prerequisites mention {n} courses') : say('Needs nothing first')) + (after ? many(after, ', and {n} other mentions it.', ', and {n} others mention it.') : '.')];
  };
  return R;
}

/* Records.load() for everything, or only what a page needs: Records.load(['loans']) */
var ALL = ['signs', 'loans', 'courses', 'map'], packed = {};
scope.Records = {
  CENTRES: CENTRES, VERDICTS: VERDICTS, ACCOUNTS: ACCOUNTS,
  load: function (kinds) {
    kinds = kinds || ALL; var key = kinds.join();
    return packed[key] || (packed[key] = Promise.all(kinds.map(get)).then(function (got) {
      var files = {}; kinds.forEach(function (k, i) { files[k] = got[i]; });
      return pack(files);
    }).catch(function (e) { delete packed[key]; throw e; }));
  }
};
}(self));
