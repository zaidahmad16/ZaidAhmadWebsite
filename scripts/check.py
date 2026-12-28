#!/usr/bin/env python3
"""Check the site before publishing it.   python3 scripts/check.py

  1. Every number the pages state about the records is worked out again from static/data.
  2. What's written in two places says the same thing (project list, skills, buttons, sitemap, share cards).
  3. Every link, file and #place exists, and every id is used once.
  4. Nothing private or left over is about to be published.

Prints what's wrong and exits with 1, or one line when all is well. Needs Python and Node, nothing else.
A new number in the copy gets a line in CLAIMS below."""
import collections, html, json, os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
wrong, done = [], 0


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def check(fine, what):
    global done
    done += 1
    if not fine:
        wrong.append(what)


def words(page):
    """The text of a page as a reader sees it, one line per block."""
    s = re.sub(r'<(script|style|svg)\b[\s\S]*?</\1>', '', page)
    s = re.sub(r'<br\s*/?>|</(p|li|h\d|dd|dt|td|th|figcaption|div|button|label|title)>', '\n', s)
    s = html.unescape(re.sub(r'<[^>]+>', '', s))
    return re.sub(r'[ \t\xa0]+', ' ', s)


data = {n: json.loads(read('static/data/%s.json' % n)) for n in ('signs', 'loans', 'courses', 'map', 'commits')}
listed = json.loads(subprocess.run(['node', '-e', 'global.window = {}; require(process.argv[1]); console.log(JSON.stringify(window.Site))',
                                    os.path.join(ROOT, 'static/js/projects.js')], capture_output=True, text=True, check=True).stdout)
pages = {'index.html': read('index.html')}
for name in sorted(os.listdir('projects')):
    if name.endswith('.html'):
        pages['projects/' + name] = read('projects/' + name)
text = {p: words(s) for p, s in pages.items()}

# ── 1. The records ───────────────────────────────────────────────────────────────────────────────────────────────
signs, loans, courses = data['signs'], data['loans'], data['courses']
verdicts = collections.Counter(signs['w'])                       # 0 is a real sign, 1 to 4 are the ways of being wrong
risk, bad = loans['risk'], [c == '1' for c in loans['bad']]


def cutoff(percent):
    """Turning down every loan at or above a risk: bad ones stopped, bad ones missed, good ones refused."""
    no = [r >= percent * 10 for r in risk]
    return sum(n and b for n, b in zip(no, bad)), sum(b and not n for n, b in zip(no, bad)), sum(n and not b for n, b in zip(no, bad))


half, fifth = cutoff(50), cutoff(20)
cheapest = min(range(5, 90, 5), key=lambda c: cutoff(c)[1] * 5 + cutoff(c)[2])
riskiest = [i for i, r in enumerate(risk) if r >= 600]

code = [s + ' %04d' % n for s, numbers in courses['subjects'] for n in numbers]
before = [p or [] for p in courses['pre']]
after = [[] for _ in code]
for k, p in enumerate(before):
    for q in p:
        after[q].append(k)


def reach(start, way):
    seen, todo = set(), [start]
    while todo:
        for q in way[todo.pop()]:
            if q not in seen and q != start:
                seen.add(q)
                todo.append(q)
    return len(seen)


sys.setrecursionlimit(10000)
depth, open_ = {}, set()


def chain(k):
    """How long the longest chain behind a course is, itself included. A few courses mention each other."""
    if k in depth:
        return depth[k]
    if k in open_:
        return 0
    open_.add(k)
    most = max([chain(q) for q in before[k]] or [0])
    open_.discard(k)
    depth[k] = most + 1
    return depth[k]


for k in range(len(code)):
    chain(k)
leads = [reach(k, after) for k in range(len(code))]
ml = code.index('COMP 3105')
HOME, ROAD, LOAN, COURSE = 'index.html', 'projects/ontario-drive-test-map.html', 'projects/loan-default-bayesian-network.html', 'projects/carleton-course-map.html'
NUMBER = r'([\d,]+)'

# where, the words around the number, and what the number has to be
CLAIMS = [
    (HOME, NUMBER + ' street names a program read', len(signs['s'])),
    (HOME, NUMBER + ' of them were real signs', verdicts['0']),
    (HOME, 'street signs in ' + NUMBER + ' dashcam videos', len(signs['videos'])),
    (HOME, NUMBER + '% of its readings that were wrong', int(100 - 100 * verdicts['0'] / len(signs['s']))),
    (HOME, NUMBER + r' loans\. The blue ones', len(risk)),
    (HOME, NUMBER + ' of them were never paid back', sum(bad)),
    (HOME, NUMBER + ' courses. The blue ones', len(code)),
    (HOME, 'the ' + NUMBER + ' links between them', sum(map(len, before))),
    (HOME, 'a calendar of ' + NUMBER + ' courses', len(code)),
    (HOME, 'That stops ' + NUMBER + ' bad loans', half[0]),
    (HOME, 'lets ' + NUMBER + ' through', half[1]),
    (HOME, 'turns away ' + NUMBER + ' good customers', half[2]),
    (HOME, 'lead back to ' + NUMBER + ' courses', reach(ml, before)),
    (HOME, 'leads on to ' + NUMBER + ' more', reach(ml, after)),
    (ROAD, 'street signs in ' + NUMBER + ' dashcam videos', len(signs['videos'])),
    (ROAD, NUMBER + ' videos of practice drives', len(signs['videos'])),
    (ROAD, 'It thought so ' + NUMBER + ' times', len(signs['s'])),
    (ROAD, NUMBER + '% weren.t road signs', int(100 - 100 * verdicts['0'] / len(signs['s']))),
    (LOAN, 'These ' + NUMBER + ' loans|made these ' + NUMBER + ' loans', len(risk)),
    (LOAN, 'The ' + NUMBER + ' blue ones were never paid back', sum(bad)),
    (LOAN, 'about the ' + NUMBER + ' riskiest loans', len(riskiest)),
    (LOAN, 'where it said ' + NUMBER + '%', round(sum(risk[i] for i in riskiest) / len(riskiest) / 10)),
    (LOAN, NUMBER + '% risk or more. That stops', cheapest),
    (LOAN, 'That stops ' + NUMBER + ' of the', fifth[0]),
    (LOAN, 'and turns away ' + NUMBER + ' good customers', fifth[2]),
    (COURSE, 'a calendar of ' + NUMBER + ' courses', len(code)),
    (COURSE, 'programs and ' + NUMBER + ' courses today', len(code)),
    (COURSE, 'a chain ' + NUMBER + ' courses long', max(depth.values())),
    (COURSE, 'lead back to ' + NUMBER + ' courses', reach(ml, before)),
    (COURSE, 'leads on to ' + NUMBER + ' more', reach(ml, after)),
    (COURSE, 'Precalculus is first with ' + NUMBER, max(leads)),
    (COURSE, 'Another ' + NUMBER + ' lead nowhere else', sum(not n for n in leads)),
    ('README.md', NUMBER + ' of them, with one small square', len(signs['s']) + len(risk) + len(code)),
    ('static/js/term-commands.js', NUMBER + ' records a question', len(signs['s']) + len(risk) + len(code)),
    ('static/js/term-commands.js', NUMBER + ' street names', len(signs['s'])),
    ('static/js/term-commands.js', 'street names, ' + NUMBER + ' courses', len(code)),
]
for where, around, value in CLAIMS:
    found = [next(g for g in m.groups() if g) for m in re.finditer(around, text.get(where) or read(where))]
    check(found, '%s no longer says "%s". Update CLAIMS in scripts/check.py.' % (where, around.replace(NUMBER, '#')))
    for f in found:
        check(int(f.replace(',', '')) == value, '%s says %s in "%s", the data says %s' % (where, f, around.replace(NUMBER, '#'), format(value, ',')))
check(code[leads.index(max(leads))] == 'MATH 0005' and all(code[k].startswith('MATH') for k in sorted(range(len(code)), key=lambda k: -leads[k])[:11]),
      'The eleven courses that lead to the most are no longer all math')

# ── 2. The same thing in two places ──────────────────────────────────────────────────────────────────────────────
projects, skills = listed['projects'], listed['skills']
home, sitemap = pages[HOME], read('sitemap.xml')
short = {x['key']: x['short'] for x in projects + listed['jobs']}
for p in projects:
    path = 'projects/%s.html' % p['id']
    page = pages.get(path)
    check(page, '%s is in projects.js but has no page' % p['name'])
    if not page:
        continue
    check(re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', ' ', re.search(r'<h1[^>]*>([\s\S]*?)</h1>', page).group(1)))).strip() == p['name'], '%s has a different name at the top' % path)
    check('<loc>https://zaidahmad.dev/projects/%s</loc>' % p['id'] in sitemap, '%s is missing from sitemap.xml' % path)
    check('id="%s"' % p['at'] in home, 'projects.js puts %s at #%s, which is not on the home page' % (p['name'], p['at']))
    check('href="projects/%s.html"' % p['id'] in home, 'The home page has no link to %s' % path)
    for kind in ('live', 'code'):
        if kind in p:
            check(p[kind] in page, '%s has no link to %s' % (path, p[kind]))
            check(p[kind] in home, 'The home page has no link to %s' % p[kind])
    if 'report' in p:
        check(os.path.exists('static/docs/' + p['report']), 'static/docs/%s is missing' % p['report'])
        check(p['report'] in page and p['report'] in home, '%s is not linked from both pages' % p['report'])
    check(len(re.findall(r'<a [^>]*class="[^"]*pp-next', page)) == 1 or 'pp-next' in page, '%s has no next project' % path)

table = re.search(r'<[^>]+id="skills"[\s\S]*?</section>', home).group(0)
rows = [(html.unescape(re.sub('<[^>]+>', '', a)).strip(), [html.unescape(re.sub('<[^>]+>', '', x)).strip() for x in re.split(r',\s*', b)])
        for a, b in re.findall(r'<dt[^>]*>([\s\S]*?)</dt>\s*<dd[^>]*>([\s\S]*?)</dd>', table)]
check(rows == [(n, [short[k] for k in used.split()]) for g in skills for n, used in g['list']],
      'The skills on the home page and in projects.js differ: ' + ', '.join(sorted({a for a, b in rows} ^ {n for g in skills for n, _ in g['list']}) or ['same names, different places or order']))
check(len(data['commits']) == len(projects), 'static/data/commits.json has %d projects. Run scripts/data/commits.py.' % len(data['commits']))

for path, page in pages.items():
    here = 'https://zaidahmad.dev/' + ('' if path == HOME else path[:-5])
    check('<link rel="canonical" href="%s">' % here in page, '%s has the wrong canonical address' % path)
    for tag in ('<title>', 'name="description"', 'property="og:title"', 'property="og:description"', 'property="og:image:alt"'):
        check(page.count(tag) == 1, '%s needs exactly one %s' % (path, tag))
    card = re.search(r'property="og:image" content="https://zaidahmad\.dev/([^"?]+)', page)
    check(card and os.path.exists(card.group(1)), '%s has no share card' % path)

# ── 3. Links, files, places and versions ─────────────────────────────────────────────────────────────────────────
ids = {p: re.findall(r'\sid="([^"]+)"', s) for p, s in pages.items()}
versions = collections.defaultdict(set)
for path, page in pages.items():
    twice = [i for i, n in collections.Counter(ids[path]).items() if n > 1]
    check(not twice, '%s uses these ids twice: %s' % (path, ', '.join(twice)))
    folder = os.path.dirname(path)
    for link in re.findall(r'\s(?:href|src|poster)="([^"]+)"', page):
        if re.match(r'(https?:|mailto:|data:)', link):
            continue
        file, _, place = html.unescape(link).partition('#')
        file, _, version = file.partition('?v=')
        target = path if not file else os.path.normpath(os.path.join(folder, file)) if not file.startswith('/') else file[1:] or HOME
        if target in ('.', ''):
            target = HOME
        if os.path.isdir(target):
            target = os.path.join(target, 'index.html')
        check(os.path.exists(target), '%s links to %s, which does not exist' % (path, link))
        if place and target in ids:
            check(place in ids[target], '%s links to #%s, which is not on %s' % (path, place, target))
        if re.search(r'\.(css|js)$', target):
            versions[target].add(version)
    for img in re.findall(r'<img\b[^>]*>', page):
        check(' alt=' in img, '%s has a picture without alt text: %s' % (path, img[:90]))
        check(' width=' in img and ' height=' in img, '%s has a picture without a size: %s' % (path, img[:90]))
for file, seen in versions.items():
    check(len(seen) == 1, '%s is loaded with different versions: %s' % (file, ', '.join(sorted(seen))))
for path in re.findall(r"'(static/[\w./-]+\.(?:js|css))'", read('static/js/site.js')):
    check(os.path.exists(path), 'site.js loads %s, which does not exist' % path)

# ── 4. What must not go out ──────────────────────────────────────────────────────────────────────────────────────
ignored = read('.assetsignore').split('\n')
for name in os.listdir('.'):
    if name.endswith('.md') or name in ('scripts', 'wrangler.jsonc'):
        check(name in ignored, '%s would be published. Add it to .assetsignore.' % name)
for path, page in pages.items():
    check('\u2014' not in text[path], '%s has a long dash in its text' % path)
    check(not re.search(r'\b(lorem|TODO|FIXME|XXX)\b', page), '%s still has a placeholder in it' % path)
    check(not re.search(r'<script[^>]+src="https?:', page), '%s loads a script from another site' % path)
if shutil.which('pdftotext'):
    for name in sorted(os.listdir('static/docs')):
        if name.endswith('.pdf'):
            inside = subprocess.run(['pdftotext', 'static/docs/' + name, '-'], capture_output=True, text=True).stdout
            check(not re.search(r'(?<![\d.])1\d{8}(?!\d)', inside), 'static/docs/%s has a nine digit number in it, which could be a student number' % name)

for w in wrong:
    print('-', w)
print('%d of %d checks failed' % (len(wrong), done) if wrong else 'All %d checks passed' % done)
sys.exit(1 if wrong else 0)
