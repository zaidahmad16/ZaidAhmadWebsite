/* term-commands.js — what can be typed in the terminal. Every command works on something real. The files are the write-ups
   on this site and the data its charts are drawn from, `sql` asks a real database, and `git log` lists commits that are
   on GitHub. terminal.js owns the window, the prompt and the printing.

   A command is { does, how, run(args, input, term, raw), more(args) }.
     run     returns lines, or a promise for them. `input` is what the command before a | printed.
     more    the words Tab can finish at this place
   A line is a string or a list of parts: 'text' or { t: text, c: class, run: command when clicked, href: link }.
   A part with `col` starts in that column, or under the name on a phone. */
(function () {
'use strict';

function fail(text) { return new Error(text); }
function text(line) { return typeof line === 'string' ? line : line.map(function (p) { return p.t === undefined ? p : (p.col ? '  ' : '') + p.t; }).join(''); }
function dim(t) { return { t: t, c: 'dim' }; }
function col(n, t) { return { t: t, c: 'dim', col: n }; }
function pad(s, n) { s = String(s); return s.length < n ? s + ' '.repeat(n - s.length) : s; }
function num(n) { return n.toLocaleString('en'); }
function say(e) { return e.textContent.replace(/\s+/g, ' ').trim(); }
function flat(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, ''); }
function get(path, how) { return fetch(Site.root + path).then(function (r) { if (!r.ok) throw fail('That file didn\u2019t load.'); return r[how || 'text'](); }, function () { throw fail('That file didn\u2019t load. Are you offline?'); }); }
function once(f) { var got; return function () { return got || (got = f().catch(function (e) { got = null; throw e; })); }; }
function page(html) { return new DOMParser().parseFromString(html, 'text/html'); }

/* ═══ Files ═══ */
var DATA = {
  'signs.json': 'every street name the camera read in 53 videos', 'loans.json': '1,000 loans and the risk my model gave each one',
  'courses.json': '3,218 courses and their prerequisites', 'map.json': 'streets around two test centres and the routes on them', 'commits.json': 'the date of every commit in 2026', 'log.json': 'my latest commits'
};
function long(iso) { return new Date(iso + 'T12:00').toLocaleDateString('en-CA', { month: 'long', year: 'numeric' }); }
var homePage = once(function () { return Site.home ? Promise.resolve(document) : get('index.html').then(page); });

/* a project's README is its page on this site, read as text */
function readme(p) {
  return get('projects/' + p.id + '.html').then(function (html) {
    var doc = page(html), out = [], main = doc.querySelector('.pp-main'), links = [{ t: 'write-up', href: Site.projectUrl(p) }];
    if (p.live) links.push('   ', { t: p.live.replace('https://', ''), href: p.live });
    if (p.code) links.push('   ', { t: 'code', href: p.code });
    out.push([{ t: '# ' + say(doc.querySelector('h1')), c: 'strong' }], '', say(doc.querySelector('.pp-lead')), '', links);
    Array.prototype.forEach.call(main ? main.querySelectorAll('h2, h3, p, li, pre, tr') : [], function (e) {
      if (e.closest('figure') || (e.matches('p') && e.closest('li, td'))) return;
      if (e.matches('h2, h3')) out.push('', [{ t: (e.matches('h2') ? '## ' : '### ') + say(e), c: 'strong' }], '');
      else if (e.matches('pre')) e.textContent.replace(/\n+$/, '').split('\n').forEach(function (l) { out.push([dim('    ' + l)]); });
      else if (e.matches('tr')) out.push('  ' + Array.prototype.map.call(e.cells, say).join('  |  '));
      else if (say(e)) { if (e.matches('p') && out[out.length - 1] !== '') out.push(''); out.push((e.matches('li') ? '- ' : '') + say(e)); }
    });
    return out;
  });
}
function experience() {
  return homePage().then(function (doc) {
    var out = [];
    Site.jobs.forEach(function (j) {
      var e = doc.getElementById(j.id), said = e && e.querySelector('p:last-of-type');
      out.push([{ t: j.name, c: 'strong' }, ', ' + j.at], [dim(long(j.from) + ' to ' + (j.to ? long(j.to) : 'now'))]);
      if (said) out.push(say(said));
      out.push('');
    });
    return out.slice(0, -1);
  });
}
function skills() {
  var out = [], places = Site.projects.concat(Site.jobs);
  Site.skills.forEach(function (g) {
    out.push([{ t: g.group, c: 'strong' }]);
    g.list.forEach(function (s) {
      var used = s[1].split(' ').map(function (k) { return places.filter(function (p) { return p.key === k; })[0].short; }).join(', ');
      out.push(['  ', { t: s[0], run: 'open ' + s[0] }, col(26, used)]);
    });
    out.push('');
  });
  return out.slice(0, -1);
}
/* the links under the form on the home page, so they are only written down once */
function contact() {
  return homePage().then(function (doc) {
    var out = [], mail = doc.querySelector('#contact a[href^="mailto:"]');
    out.push([dim(pad('Email', 11)), { t: say(mail), href: mail.getAttribute('href') }]);
    Array.prototype.forEach.call(doc.querySelectorAll('#contact .links a[href^="http"]'), function (a) { out.push([dim(pad(a.firstChild.textContent.trim(), 11)), { t: a.getAttribute('href').replace('https://', ''), href: a.getAttribute('href') }]); });
    out.push([dim(pad('Form', 11)), { t: 'open contact', run: 'open contact' }]);
    return out;
  });
}

/* A folder is an object. A file is a function that gives its lines, with `about`, `address` and `run` where they help. */
function file(read, more) { return Object.assign(function () { return Promise.resolve().then(read); }, more); }
var HOME = { projects: {}, data: {}, 'experience.txt': file(experience), 'skills.txt': file(skills), 'contact.txt': file(contact) };
HOME['resume.pdf'] = file(function () { throw fail('That\u2019s a PDF. Try open resume.'); }, { address: 'static/docs/ZaidAhmadResume.pdf', run: 'open resume' });
Site.projects.forEach(function (p) { HOME.projects[p.id] = { 'README.md': file(function () { return readme(p); }) }; });
Object.keys(DATA).forEach(function (n) {
  HOME.data[n] = file(function () { return get('static/data/' + n + '?v=1').then(function (t) { return t.trimEnd().split('\n'); }); }, { address: 'static/data/' + n, about: DATA[n] });
});

var at = [];                                                              // the folder we are in, as a list of names
function where(path) {                                                    // '../data/loans.json' becomes ['data', 'loans.json']
  var names = /^[~/]/.test(path) ? [] : at.slice();
  path.replace(/^~/, '').replace(/^\/home\/zaid/, '').split('/').forEach(function (n) { if (n === '..') names.pop(); else if (n && n !== '.') names.push(n); });
  return names;
}
function look(names) { return names.reduce(function (d, n) { return d && typeof d === 'object' && Object.prototype.hasOwnProperty.call(d, n) ? d[n] : null; }, HOME); }
function short(names) { return ['~'].concat(names).join('/'); }

/* paths that could finish what has been typed, folders with a slash after them */
function paths(typed, only) {
  typed = typed || '';
  var cut = typed.lastIndexOf('/') + 1, dir = look(where(typed.slice(0, cut) || '.'));
  if (!dir || typeof dir === 'function') return [];
  return Object.keys(dir).filter(function (n) { return !only || typeof dir[n] === 'object'; }).map(function (n) { return typed.slice(0, cut) + n + (typeof dir[n] === 'object' ? '/' : ''); });
}
function last(args) { return args[args.length - 1]; }
function files(args) { return paths(last(args)); }
function folders(args) { return paths(last(args), true); }

/* the project somebody means by a few letters of its name */
function project(words) {
  var w = flat(words || ''); if (w.length < 2) return null;
  function find(test) { return Site.projects.filter(test)[0]; }
  return find(function (p) { return flat(p.id) === w || flat(p.name) === w || flat(p.short) === w || p.key === w; }) ||
    find(function (p) { return flat(p.id).indexOf(w) >= 0 || flat(p.name).indexOf(w) >= 0 || flat(p.short).indexOf(w) >= 0; }) || null;
}

/* the lines of the named files, or what came through the | */
function lines(names, input) {
  if (!names.length) { if (input) return Promise.resolve(input); throw fail('Which file? Try ls.'); }
  return Promise.all(names.map(function (n) {
    var w = where(n), f = look(w), p = typeof f === 'function' ? null : project(last(w) || '');
    if (p && (!f || w[0] === 'projects')) f = HOME.projects[p.id]['README.md'];
    if (!f) throw fail(n + ' isn\u2019t here. Try ls.');
    if (typeof f === 'object') throw fail(n + ' is a folder. Try ls ' + n + '.');
    return f();
  })).then(function (all) { return Array.prototype.concat.apply([], all); });
}
/* -5, -n 5 and -n5 all mean five */
function options(args, usual) {
  var n = usual, rest = [];
  args.forEach(function (a, k) {
    var m = /^-n?(\d+)$/.exec(a);
    if (m) n = +m[1]; else if (/^\d+$/.test(a) && args[k - 1] === '-n') n = +a; else if (a[0] !== '-') rest.push(a);
  });
  return { n: n, rest: rest };
}

/* ═══ Commands ═══ */
var C = {};
function add(names, does, how, run, more) { names.split(' ').forEach(function (n, k) { C[n] = { name: n, does: does, how: how, run: run, more: more, extra: !does || k > 0 }; }); }
function names() { return Object.keys(C).filter(function (n) { return !C[n].extra; }); }

var GROUPS = [['Files', 'ls cd cat head tail grep wc'], ['Look around', 'open sql git theme fastfetch'], ['Play', 'htop snake pokemon nullion'], ['The rest', 'pwd history clear date echo whoami exit']];
add('help', 'what you can type', 'help [command]', function (args) {
  if (args[0]) {
    var c = C[args[0]]; if (!c) throw fail('There\u2019s no command called ' + args[0] + '.');
    return [[{ t: c.how, c: 'strong' }, dim(c.does ? '   ' + c.does : '')]];
  }
  var out = [];
  GROUPS.forEach(function (g) {
    out.push([{ t: g[0], c: 'strong' }]);
    g[1].split(' ').forEach(function (n) { out.push(['  ', { t: C[n].how, run: C[n].how.replace(/ [[<].*/, '') }, col(27, C[n].does)]); });
    out.push('');
  });
  out.push([dim('Tab finishes a word, the up arrow brings back a command, and | sends one command into the next.')], [dim('For example  '), { t: 'git log -100 | grep fix | wc', run: 'git log -100 | grep fix | wc' }]);
  return out;
}, function (args) { return args.length < 2 ? names() : []; });

add('ls', 'what is in a folder', 'ls [folder]', function (args) {
  var typed = args.filter(function (a) { return a[0] !== '-'; })[0] || '.', way = where(typed), d = look(way), p = d ? null : project(typed);
  if (p) { way = ['projects', p.id]; d = look(way); }
  if (!d) throw fail(typed + ' isn\u2019t here.');
  if (typeof d === 'function') return [last(way)];
  var list = Object.keys(d), wide = list.reduce(function (m, n) { return Math.max(m, n.length); }, 0) + 4, base = way.join('/') === at.join('/') ? '' : short(way) + '/';
  return list.map(function (n) {
    var folder = typeof d[n] === 'object', about = d[n].about || (way[0] === 'projects' && folder && project(n).line) || (way.length ? '' : { projects: 'the write-up of each project', data: 'what the charts are drawn from' }[n]) || '';
    return [{ t: n + (folder ? '/' : ''), c: folder ? 'strong' : '', run: d[n].run || (folder ? 'ls ' : 'cat ') + base + n }].concat(about ? col(wide, about) : []);
  });
}, folders);
add('cd', 'go to a folder', 'cd [folder]', function (args) {
  var way = args[0] ? where(args[0]) : [], d = look(way), p = d ? null : project(args[0]);
  if (p) { way = ['projects', p.id]; d = look(way); }
  if (!d) throw fail(args[0] + ' isn\u2019t here.');
  if (typeof d === 'function') throw fail(args[0] + ' is a file. Try cat ' + args[0] + '.');
  at = way; return [];
}, folders);
add('pwd', 'the folder you are in', 'pwd', function () { return [short(at).replace('~', '/home/zaid')]; });
add('cat', 'read a file', 'cat <file>', function (args, input) { return lines(args, input); }, files);
add('head', 'the first lines of a file', 'head [-5] <file>', function (args, input) { var o = options(args, 10); return lines(o.rest, input).then(function (l) { return l.slice(0, o.n); }); }, files);
add('tail', 'the last lines of a file', 'tail [-5] <file>', function (args, input) { var o = options(args, 10); return lines(o.rest, input).then(function (l) { return o.n ? l.slice(-o.n) : []; }); }, files);
add('wc', 'count lines, words and letters', 'wc <file>', function (args, input) {
  return lines(options(args).rest, input).then(function (l) {
    var all = l.map(text).join('\n'), words = all.split(/\s+/).filter(Boolean).length;
    return [[[l.length, 'line'], [words, 'word'], [all.length, 'letter']].map(function (c) { return num(c[0]) + ' ' + c[1] + (c[0] === 1 ? '' : 's'); }).join(', ')];
  });
}, files);
add('sort', '', 'sort <file>', function (args, input) {
  return lines(options(args).rest, input).then(function (l) { l = l.slice().sort(function (a, b) { return text(a).localeCompare(text(b), 'en', { numeric: true }); }); return args.indexOf('-r') >= 0 ? l.reverse() : l; });
}, files);

/* grep looks through what came before the |, a file, or every write-up on the site */
function light(line, find) {                                              // the same line with the word picked out
  var out = [];
  (typeof line === 'string' ? [line] : line).forEach(function (p) {
    var o = p.t === undefined ? { t: p } : p, s = o.t, low = s.toLowerCase(), from = 0, k;
    while ((k = low.indexOf(find, from)) >= 0) { out.push(Object.assign({}, o, { t: s.slice(from, k) }), Object.assign({}, o, { t: s.slice(k, k + find.length), c: 'found' })); from = k + find.length; }
    out.push(Object.assign({}, o, { t: s.slice(from) }));
  });
  return out.filter(function (p) { return p.t; });
}
function around(line, find) {                                             // a long paragraph, cut down to the part that matters
  var s = text(line), k = s.toLowerCase().indexOf(find), a = Math.max(0, k - 70), b = Math.min(s.length, k + find.length + 90);
  if (s.length < 180) return line;
  if (a) a = Math.min(k, s.indexOf(' ', a) + 1);
  if (b < s.length) b = Math.max(k + find.length, s.lastIndexOf(' ', b));
  return (a ? '\u2026 ' : '') + s.slice(a, b) + (b < s.length ? ' \u2026' : '');
}
add('grep', 'find a word in every write-up', 'grep <word> [file]', function (args, input) {
  args = args.filter(function (a) { return a[0] !== '-'; });
  var find = (args[0] || '').toLowerCase(), named = args.slice(1);
  if (!find) throw fail('What should I look for? Try grep postgres.');
  function hits(l) { return l.filter(function (x) { return text(x).toLowerCase().indexOf(find) >= 0; }); }
  if (input || named.length) return lines(named, input).then(function (l) { return hits(l).map(function (x) { return light(around(x, find), find); }); });
  return Promise.all(Site.projects.map(function (p) { return readme(p).then(hits); })).then(function (all) {
    var out = [];
    all.forEach(function (h, k) {
      if (!h.length) return;
      if (out.length) out.push('');
      out.push([{ t: Site.projects[k].name, c: 'strong', run: 'open ' + Site.projects[k].id }]);
      h.slice(0, 4).forEach(function (x) { out.push(['  '].concat(light(around(x, find), find))); });
      if (h.length > 4) out.push([dim('  and ' + (h.length - 4) + ' more')]);
    });
    if (!out.length) throw fail('None of the write-ups mention \u201c' + args[0] + '\u201d.');
    return out;
  });
}, function (args) { return args.length > 1 ? files(args) : []; });

/* ── open ── */
var PLACES = { contact: 'contact', experience: 'experience', skills: 'skills', sql: 'sql', 'road tests': 'road-tests', loans: 'loans', courses: 'courses', 'smaller builds': 'nintendo-ds' };
function skill(words) {
  var w = flat(words), found = null;
  Site.skills.forEach(function (g) { g.list.forEach(function (s) { if (flat(s[0]) === w || (!found && w.length > 2 && flat(s[0]).indexOf(w) >= 0)) found = s[0]; }); });
  return found;
}
function home(hash) { return (Site.home ? '' : Site.root) + '#' + hash; }
function go(term, address, note) {
  term.leave(function () { if (location.hash === address) dispatchEvent(new HashChangeEvent('hashchange')); else location.href = address; });
  return [[dim(note)]];
}
function tab(address, name) { window.open(address, '_blank', 'noopener'); return [[dim(name + ' is open in a new tab.')]]; }
function course(words, term) {
  var code = words.toUpperCase().replace(/^([A-Z]{4})\s*(\d{4})$/, '$1 $2');
  return DB.query("SELECT name FROM courses WHERE code = '" + code + "'").then(function (r) {
    if (!r.total) throw fail(code + ' isn\u2019t in Carleton\u2019s undergraduate calendar.');
    return go(term, home(code.toLowerCase().replace(' ', '-')), code + ' ' + r.rows[0][0] + '.');
  });
}
add('open', 'a project, a course, a skill or a part of the page', 'open <name>', function (args, input, term) {
  var words = args.join(' ').trim(), w = flat(words), how = /\s(live|site|code|github)$/i.exec(words), way = where(words), f = look(way), p, address, s;
  if (!w) return ['open course map', 'open course map live', 'open COMP 3105', 'open python', 'open resume', 'open contact'].map(function (c) { return [{ t: c, run: c }]; });
  if (/^(resume|cv|resumepdf)$/.test(w)) { term.leave(function () { Site.open('resume'); }); return [[dim('Opening the resume.')]]; }
  if (w === 'github') return tab('https://github.com/zaidahmad16', 'GitHub');
  if (w === 'linkedin') return tab('https://linkedin.com/in/zaid-ahmad-ba9b10224', 'LinkedIn');
  if (PLACES[words.toLowerCase()]) return go(term, home(PLACES[words.toLowerCase()]), 'Going to ' + words.toLowerCase() + '.');
  if (typeof f === 'function' && f.address) return tab(Site.root + f.address, last(way));
  if (/^[a-z]{4}\s*\d{4}$/i.test(words)) return course(words, term);
  p = project(how ? words.slice(0, how.index) : /README/.test(last(way)) ? way[way.length - 2] : last(way) || words);
  if (p && how) {
    address = /live|site/i.test(how[1]) ? p.live : p.code;
    if (!address) throw fail(p.name + (/live|site/i.test(how[1]) ? ' has no live site.' : ' has no public code.'));
    return tab(address, p.name);
  }
  if (p) return go(term, Site.projectUrl(p), 'Opening ' + p.name + '.');
  s = skill(words); if (s) return go(term, home(Site.skillId(s)), 'Where I\u2019ve used ' + s + '.');
  throw fail('I don\u2019t know what ' + words + ' is. Try a project, a skill, or a course like COMP 3105.');
}, function (args) {
  var p = args.length > 1 && project(args.slice(0, -1).join(' '));
  if (args.length > 1) return p ? [p.live && 'live', p.code && 'code'].filter(Boolean) : [];
  var names = Site.projects.map(function (q) { return q.id; }).concat(Object.keys(PLACES).filter(function (n) { return n.indexOf(' ') < 0; }), 'resume', 'github', 'linkedin');
  if ((args[0] || '').length > 1) Site.skills.forEach(function (g) { g.list.forEach(function (s) { if (s[0].indexOf(' ') < 0) names.push(s[0].toLowerCase()); }); });
  return names;
});

/* ── sql ── */
function table(r) {
  var most = 30, took = (r.ms < 10 ? r.ms.toFixed(1) : Math.round(r.ms)) + ' ms', rows, wide;
  if (!r.columns.length) return [[dim('Done in ' + took + '. That query doesn\u2019t return rows.')]];
  rows = r.rows.slice(0, most).map(function (v) { return v.map(function (x) { return x === null ? 'null' : typeof x === 'number' && x % 1 ? String(+x.toFixed(4)) : String(x).replace(/\s+/g, ' ').slice(0, 60); }); });
  wide = r.columns.map(function (c, k) { return rows.reduce(function (m, v) { return Math.max(m, v[k].length); }, c.length); });
  function put(v, k) { return typeof (r.rows[0] || [])[k] === 'number' ? ' '.repeat(wide[k] - v.length) + v : k === wide.length - 1 ? v : pad(v, wide[k]); }
  return Object.assign([[{ t: r.columns.map(put).join('  '), c: 'strong' }]].concat(rows.map(function (v) { return v.map(put).join('  '); }),
    [[dim((r.total === 1 ? '1 row' : num(r.total) + ' rows') + ' in ' + took + (r.total > most ? ', the first ' + most + ' shown' : ''))]]), { table: true });
}
function ask(sql) { return DB.query(sql).then(table, function (e) { throw fail(/^(That took|The database)/.test(e.message) ? e.message : 'SQLite says ' + e.message + '.'); }); }
var TABLES = ['signs', 'loans', 'courses', 'prerequisites'];
function meta(line) {                                                     // the sqlite commands that start with a dot
  var w = line.replace(/;$/, '').trim().split(/\s+/);
  if (w[0] === '.tables') return DB.query(TABLES.map(function (t) { return "SELECT '" + t + "', count(*) FROM " + t; }).join(' UNION ALL ')).then(function (r) {
    return r.rows.map(function (v) { return [{ t: v[0], run: 'SELECT * FROM ' + v[0] + ' LIMIT 5' }, col(16, num(v[1]) + ' rows')]; });
  });
  if (w[0] === '.schema') return DB.query("SELECT name, sql FROM sqlite_master WHERE type = 'table'").then(function (r) {
    var l = r.rows.filter(function (v) { return !w[1] || v[0] === w[1]; });
    if (!l.length) throw fail('There\u2019s no table called ' + w[1] + '.');
    return l.map(function (v) { return v[1].replace(/^CREATE TABLE /, ''); });
  });
  if (w[0] === '.help') return Promise.resolve([[{ t: '.tables', run: '.tables' }, col(10, 'the tables')], [{ t: '.schema', run: '.schema' }, col(10, 'their columns')], [{ t: '.quit', run: '.quit' }, col(10, 'back to the terminal')]]);
  return Promise.reject(fail('I only know .tables, .schema, .help and .quit.'));
}
function one(line) { return line[0] === '.' ? meta(line) : ask(line); }
var FIRST = 'SELECT code, name, opens FROM courses ORDER BY opens DESC LIMIT 5';
add('sql sqlite3', 'ask the 17,691 records a question', 'sql [query]', function (args, input, term, raw) {
  var q = raw.replace(/^\s*\w+\s*/, '').replace(/^(["'])([\s\S]*)\1$/, '$2').trim();
  if (q) return one(q);
  term.ask('sqlite>', function (l) { return /^\.?(quit|exit|q);?$/i.test(l) ? null : one(l); }, 'SELECT FROM WHERE GROUP BY ORDER LIMIT JOIN count avg sum .tables .schema .help .quit'.split(' ').concat(TABLES));
  return [['This is SQLite, running in the page. ', { t: '.tables', run: '.tables' }, ' lists the tables and ', { t: '.quit', run: '.quit' }, ' leaves.'], [{ t: FIRST, run: FIRST }]];
});

/* ── git ── */
var log = once(function () { return get('static/data/log.json?v=1', 'json'); });
add('git', 'my latest commits', 'git log [project]', function (args) {
  if (args[0] !== 'log') throw fail(args[0] ? 'Only git log works here.' : 'Try git log.');
  var o = options(args.slice(1), 15), words = o.rest.join(' '), p = words ? project(words) : at[0] === 'projects' && at[1] ? project(at[1]) : null;
  return log().then(function (repos) {
    var name = p ? p.id : words, some = name ? repos.filter(function (r) { return r[0] === name || flat(r[0]).indexOf(flat(name)) >= 0; }) : repos, list = [], wide;
    some.forEach(function (r) { r[2].forEach(function (c) { list.push({ repo: r[0], url: r[1] + '/commit/' + c[0], id: c[0], date: c[1], says: c[2] }); }); });
    if (!list.length) throw fail('There\u2019s no history here for ' + (p ? p.name : words) + '.');
    list.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }); list = list.slice(0, o.n);
    wide = some.length > 1 ? list.reduce(function (m, c) { return Math.max(m, c.repo.length); }, 0) + 2 : 0;
    return list.map(function (c) { return [{ t: c.id, href: c.url }, dim('  ' + c.date + '  ' + (wide ? pad(c.repo, wide) : '')), c.says]; });
  });
}, function (args) { return args.length < 2 ? ['log'] : Site.projects.map(function (p) { return p.id; }).concat('website', 'ccss'); });

/* ── The rest ── */
function isDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }
add('theme', 'light or dark', 'theme [light|dark]', function (args) {
  if (args[0] && !/^(light|dark)$/.test(args[0])) throw fail('It\u2019s light or dark.');
  if (args[0]) Site.theme(args[0]); else Site.toggleTheme();
  return [];
}, function () { return ['light', 'dark']; });
add('date', 'the time for you and for me', 'date', function () {
  var o = { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }, now = new Date();
  var here = now.toLocaleString('en-CA', o), there = now.toLocaleString('en-CA', Object.assign({ timeZone: 'America/Toronto' }, o));
  return here === there ? [here] : [here + ' for you', there + ' in Ottawa'];
});
add('echo', 'say it back', 'echo <words>', function (args) { return [args.join(' ')]; });
add('whoami', 'who I am', 'whoami', function () { return ['Zaid Ahmad, computer science student at Carleton University, AI and machine learning stream.', 'Looking for a data science internship for summer 2027.']; });
add('history', 'what you have typed', 'history', function (args, input, term) { return term.history().map(function (h, k, l) { return [dim(' '.repeat(String(l.length).length - String(k + 1).length) + (k + 1) + '  '), { t: h, run: h }]; }); });
add('clear', 'an empty screen', 'clear', function (args, input, term) { term.clear(); return []; });
add('exit quit', 'close the terminal', 'exit', function (args, input, term) { term.close(); return []; });

/* the site's icon in half blocks, taken from the outline of the real one */
function icon() {
  var ctx = document.createElement('canvas').getContext('2d'), shape = new Path2D('M4 6H19.5L28 26H4V21.5L12.5 10H4ZM16.8 11.5L9.5 22H21.3Z'), out = [], x, y, row, a, b;
  function on(cx, cy) { return ctx.isPointInPath(shape, cx + 0.5, cy + 0.5, 'evenodd'); }
  for (y = 6; y < 26; y += 2) { row = ''; for (x = 4; x < 28; x++) { a = on(x, y); b = on(x, y + 1); row += a && b ? '\u2588' : a ? '\u2580' : b ? '\u2584' : ' '; } out.push(row); }
  return out;
}
function browser() {
  var u = navigator.userAgent, find = /(Firefox|Edg|OPR|Chrome|Version)\/(\d+)/g, got = {}, m;
  while ((m = find.exec(u))) got[m[1]] = m[2];
  var name = got.Firefox ? 'Firefox ' + got.Firefox : got.Edg ? 'Edge ' + got.Edg : got.OPR ? 'Opera ' + got.OPR : got.Chrome ? 'Chrome ' + got.Chrome : got.Version ? 'Safari ' + got.Version : 'unknown';
  var os = /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iOS' : /Mac OS X/.test(u) ? 'macOS' : /Windows/.test(u) ? 'Windows' : /CrOS/.test(u) ? 'ChromeOS' : /Linux/.test(u) ? 'Linux' : '';
  return name + (os ? ' on ' + os : '');
}
function span(ms) {
  var s = Math.round(ms / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60);
  function n(k, w) { return k + ' ' + w + (k === 1 ? '' : 's'); }
  return h ? n(h, 'hour') + ' ' + n(m % 60, 'minute') : m ? n(m, 'minute') + ' ' + n(s % 60, 'second') : n(s, 'second');
}
add('fastfetch neofetch', 'facts about this page', 'fastfetch', function () {
  return get('static/data/commits.json?v=1', 'json').then(function (repos) {
    var commits = repos.reduce(function (n, r) { return n + r[1].length; }, 0), art = icon(), out = [];
    var info = [[{ t: 'zaid@portfolio', c: 'strong' }], ''].concat([
      ['Site', 'plain HTML, CSS and JavaScript on Cloudflare'], ['Browser', browser()], ['Window', innerWidth + ' by ' + innerHeight], ['Theme', isDark() ? 'dark' : 'light'],
      ['Uptime', span(performance.now())], ['Records', '17,691 in the charts'], ['Projects', String(Site.projects.length)], ['Commits', num(commits) + ' in 2026']
    ].map(function (f) { return [dim(pad(f[0], 11)), f[1]]; }));
    if (innerWidth < 640) return art.map(function (a) { return [{ t: a, c: 'art' }]; }).concat('', info);
    for (var k = 0; k < Math.max(art.length, info.length); k++) out.push([{ t: art[k] || ' '.repeat(24), c: 'art' }, '     '].concat(info[k] || ''));
    return out;
  });
});

/* ── Games ── */
var GAMES = {
  snake: { about: 'eat the letters of my name', size: 42, play: function (term) { term.app(function (body, done) { TermSnake.start({ body: body, onExit: done }); }, snakeOver); } },
  pokemon: { about: 'the last battle of Pok\u00e9mon Black', size: 649, play: function (term) { term.leave(function () { Site.open('pokemon'); }); } },
  nullion: { about: 'my computer science trivia game', size: 700, play: function (term) { term.leave(function () { Site.open('nullion'); }); } }
};
function snakeOver(r, term) {
  if (!r.won) return term.print([[dim('Score ' + r.score + ', best ' + r.best + ' on level ' + r.level + '.  '), { t: 'snake', run: 'snake' }, dim('  plays again')]]);
  term.slowly(['Setting up zaid-ahmad (2027.05) ...', [{ t: 'zaid-ahmad is installed.', c: 'strong' }], 'Looking for a data science internship for summer 2027.', [dim('Opening the resume.')]], 420).then(function () { term.leave(function () { Site.open('resume'); }); });
}
/* apt, quicker than the real one. Any key skips the wait. */
function install(name, term) {
  var g = GAMES[name], size = num(g.size) + ' kB';
  return term.slowly(['Reading package lists... Done', 'Building dependency tree... Done', 'The following NEW packages will be installed:', '  ' + name, 'Need to get ' + size + ' of archives.', 'Get:1 zaidahmad.dev ' + name + ' [' + size + ']', 'Unpacking ' + name + ' ...', 'Setting up ' + name + ' ...'], 190).then(function () { g.play(term); return []; });
}
Object.keys(GAMES).forEach(function (n) { add(n, GAMES[n].about, n, function (args, input, term) { return install(n, term); }); });
C.segfault = Object.assign({}, C.nullion, { extra: true });               // its first name
add('htop top', 'my projects as running processes', 'htop', function (args, input, term) {
  term.app(function (body, done) { TermHtop.start({ body: body, onExit: done, navigate: function (href) { term.leave(function () { location.href = href; }); } }); });
  return [];
});

function apt(args, term) {
  var name = args[1] === 'segfault' ? 'nullion' : args[1];
  if (args[0] !== 'install') throw fail('Only apt install works here.');
  if (!GAMES[name]) throw fail('Unable to locate package ' + (name || '') + '. There\u2019s snake, pokemon and nullion.');
  return install(name, term);
}
add('apt', '', 'sudo apt install <game>', function () { throw fail('That needs sudo. Try sudo apt install snake.'); });
add('sudo', '', 'sudo <command>', function (args, input, term, raw) {
  if (args[0] === 'apt' || args[0] === 'apt-get') return apt(args.slice(1), term);
  if (C[args[0]] && args[0] !== 'sudo') return C[args[0]].run(args.slice(1), input, term, raw.replace(/^\s*sudo\s+/, ''));
  throw fail('zaid is not in the sudoers file.');
}, function (args) { return args.length < 2 ? ['apt'] : args.length < 3 ? ['install'] : args[1] === 'install' ? Object.keys(GAMES) : []; });

/* rm -rf / drops every square off the page, and then they come back */
add('rm', '', 'rm <file>', function (args, input, term) {
  var all = args.some(function (a) { return /^-\w*r/i.test(a); }) && args.some(function (a) { return /^(\/|~|\*|\/\*)$/.test(a); }), stage = Site.stage;
  if (!all) throw fail('These files are read only.');
  if (!stage || !stage.drop || !stage.showing()) throw fail('It is dangerous to operate recursively on /. Use --no-preserve-root to override this failsafe.');
  term.leave(stage.drop); return [[dim('Removing 17,691 records.')]];
});
add('man', '', 'man <command>', function (args) { return C.help.run(args); }, function () { return names(); });

window.TermCommands = {
  all: C, names: names, at: function () { return short(at); },
  knows: function (words) { return !!(project(words) || skill(words) || PLACES[words.toLowerCase()] || /^([a-z]{4}\s*\d{4}|resume|github|linkedin)$/i.test(words)); }
};
}());
