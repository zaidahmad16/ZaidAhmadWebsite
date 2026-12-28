#!/usr/bin/env python3
"""Check the site before publishing it.   python3 scripts/check.py

  1. Every number the pages state about the records is worked out again from static/data.
  2. What's written in two places says the same thing (project list, skills, buttons, sitemap, share cards).
  3. Every link, file and #place exists, and every id is used once.
  4. Nothing private or left over is about to be published.
  5. The pages keep the shape and the look that design.md describes.
  6. Every sentence has its French, and the pages in fr/ are the ones french.py makes of it.

Prints what's wrong and exits with 1, or one line when all is well. Needs Python and Node, nothing else.
A new number in the copy gets a line in CLAIMS below."""
import glob
import collections, html, json, os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.dont_write_bytecode = True
import french                                                         # scripts/french.py, which makes the pages in fr/
wrong, done = [], 0


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def check(fine, what):
    global done
    done += 1
    if not fine:
        wrong.append(what)
    return bool(fine)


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
both = {**pages, **{'fr/' + p: read('fr/' + p) for p in french.PAGES if os.path.exists('fr/' + p)}}      # with the French ones
text = {p: words(s) for p, s in both.items()}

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
    (HOME, 'a catalogue of ' + NUMBER + ' courses', len(code)),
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
    (COURSE, 'a catalogue of ' + NUMBER + ' courses', len(code)),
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
    check(p.get('topics') and p['topics'] in french.books['scripts'], '%s needs topics in projects.js, and their French in scripts/french/scripts.txt, so that search finds it' % p['name'])
    if not page:
        continue
    check(re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', ' ', re.search(r'<h1[^>]*>([\s\S]*?)</h1>', page).group(1)))).strip() == p['name'], '%s has a different name at the top' % path)
    check('<loc>https://zaidahmad.dev/projects/%s</loc>' % p['id'] in sitemap, '%s is missing from sitemap.xml' % path)
    place = p['id'] if p['at'] == 'smaller' else p['at']                 # where the menu goes on the home page
    check('id="%s"' % place in home, 'The menu goes to #%s for %s, which is not on the home page' % (place, p['name']))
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
histories = [name for name, _ in data['commits']]
year = max(day for _, days in data['commits'] for day in days)[:4]
for name in histories:
    check(name in [p['id'] for p in projects] + ['ccss', 'website'], 'static/data/commits.json has %s, which is not a project' % name)
for p in projects:
    if 'code' in p and str(p['year']) == year:
        check(p['id'] in histories, '%s is missing from the commit chart. Run scripts/data/commits.py with it.' % p['name'])

for path, page in both.items():
    here = 'https://zaidahmad.dev/' + (path[:-len(HOME)] if path.endswith(HOME) else path[:-5])
    check('<link rel="canonical" href="%s">' % here in page, '%s has the wrong canonical address' % path)
    if 'fr/' + path in both or path.startswith('fr/'):                  # each page says where the other language is
        ours = here.replace('/fr/', '/')
        for lang, there in (('en', ours), ('fr', ours.replace('.dev/', '.dev/fr/')), ('x-default', ours)):
            check(page.count('<link rel="alternate" hreflang="%s" href="%s">' % (lang, there)) == 1, '%s should say that its %s address is %s' % (path, lang, there))
        check(sitemap.count('<loc>%s</loc>' % here) == 1, 'sitemap.xml should have %s once' % here)
    check('<html lang="%s"' % ('fr-CA' if path.startswith('fr/') else 'en') in page, '%s says it is in another language' % path)
    for tag in ('<title>', 'name="description"', 'property="og:title"', 'property="og:description"', 'property="og:image:alt"'):
        check(page.count(tag) == 1, '%s needs exactly one %s' % (path, tag))
    card = re.search(r'property="og:image" content="https://zaidahmad\.dev/([^"?]+)', page)
    check(card and os.path.exists(card.group(1)), '%s has no share card' % path)

# ── 3. Links, files, places and versions ─────────────────────────────────────────────────────────────────────────
ids = {p: re.findall(r'\sid="([^"]+)"', s) for p, s in both.items()}
versions = collections.defaultdict(set)
for path, page in both.items():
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


def git(*what):
    said = subprocess.run(['git', *what], capture_output=True, text=True, errors='replace')
    return said.stdout if said.returncode == 0 else ''


# A stylesheet or script that changed since what's live needs a new number, so nobody is left with the old one
changed = set(git('diff', '--name-only', 'origin/main', '--', 'static', 'tokens.css').split())
online = {file: number for path in both for file, number in re.findall(r'(?:href|src)="(?:\.\./)*([^"?]+\.(?:css|js))\?v=(\w+)"', git('show', 'origin/main:' + path))}
for file, seen in versions.items():
    check(file not in changed or online.get(file) not in seen, '%s changed since it went live. Raise its ?v=%s on every page that loads it.' % (file, online.get(file)))
numbers = [re.search(r'var V = (\d+)', s) for s in (git('show', 'origin/main:static/js/site.js'), read('static/js/site.js'))]
later = [f for f in changed if "'%s'" % f in read('static/js/site.js') or f.startswith('static/js/pb/')]
check(not numbers[0] or not later or numbers[0].group(1) != numbers[1].group(1), 'These load later and changed since they went live, so raise V in static/js/site.js: ' + ', '.join(sorted(later)))
for path in re.findall(r"'(static/[\w./-]+\.(?:js|css))'", read('static/js/site.js')):
    check(os.path.exists(path), 'site.js loads %s, which does not exist' % path)

# ── 4. What must not go out ──────────────────────────────────────────────────────────────────────────────────────
ignored = read('.assetsignore').split('\n')
for name in os.listdir('.'):
    if name.endswith('.md') or name in ('scripts', 'wrangler.jsonc'):
        check(name in ignored or '*' + os.path.splitext(name)[1] in ignored, '%s would be published. Add it to .assetsignore.' % name)
for path, page in both.items():
    check('\u2014' not in text[path], '%s has a long dash in its text' % path)
    check(not re.search(r'\b(lorem|TODO|FIXME|XXX)\b', page), '%s still has a placeholder in it' % path)
    check(not re.search(r'<script[^>]+src="https?:', page), '%s loads a script from another site' % path)
if shutil.which('pdftotext'):
    for name in sorted(os.listdir('static/docs')):
        if name.endswith('.pdf'):
            inside = subprocess.run(['pdftotext', 'static/docs/' + name, '-'], capture_output=True, text=True).stdout
            check(not re.search(r'(?<![\d.])1\d{8}(?!\d)', inside), 'static/docs/%s has a nine digit number in it, which could be a student number' % name)

# ── 5. The shape and the look ──────────────────────────────────────────────────────────────────────────────


def plain(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s))).strip()


def inside(pattern, page):
    found = re.search(pattern, page)
    return found.group(0) if found else ''


FACTS = ['What it does', 'Problem', 'What I did', 'Result', 'Who and when', 'Made with']      # only the first may be left out
by_file, after_it = {p['id'] + '.html': p for p in projects}, {}
top_bar = inside(r'<header class="bar">[\s\S]*?</header>', pages.get('projects/%s.html' % projects[0]['id'], ''))
for p in projects:
    path = 'projects/%s.html' % p['id']
    page = pages.get(path)
    if not page:
        continue
    facts = [plain(x) for x in re.findall(r'<dt>(.*?)</dt>', inside(r'<dl class="pp-facts">[\s\S]*?</dl>', page))]
    check(facts in (FACTS, FACTS[1:]), '%s should have these facts in this order: %s. It has: %s' % (path, ', '.join(FACTS), ', '.join(facts)))
    check(plain(inside(r'<p class="pp-lead">.*?</p>', page)), '%s has no sentence under its name that says what it is' % path)
    ours = top_bar.replace('fr/projects/%s.html' % projects[0]['id'], 'fr/' + path)              # its link to French goes to the same page
    check(inside(r'<header class="bar">[\s\S]*?</header>', page) == ours, '%s has a different bar at the top than the other project pages' % path)
    if 'pp-main' in page:
        sections = [(i, plain(t)) for i, t in re.findall(r'<h2 id="([^"]+)"[^>]*>([\s\S]*?)</h2>', page[page.index('pp-main'):])]
        contents = [(i, plain(t)) for i, t in re.findall(r'<a href="#([^"]+)">([\s\S]*?)</a>', inside(r'<details class="pp-toc[\s\S]*?</details>', page))]
        check(contents == sections or (not contents and len(sections) < 3), '%s has a list of contents that differs from its headings' % path)
    following = re.search(r'<a class="pp-next" href="([^"]+)"><span>Next project</span><div><b>(.*?)</b><span>(.*?)</span>', page)
    if check(following and following.group(1) in by_file, '%s has no next project that is in projects.js' % path):
        q = by_file[following.group(1)]
        after_it[p['id']] = q['id']
        check((plain(following.group(2)), plain(following.group(3))) == (q['name'], q['line']), '%s describes the next project differently than projects.js' % path)
round_trip = [projects[0]['id']]
while after_it.get(round_trip[-1]) not in [None] + round_trip:
    round_trip.append(after_it[round_trip[-1]])
check(len(round_trip) == len(projects), 'Following "Next project" misses: ' + ', '.join(p['name'] for p in projects if p['id'] not in round_trip))

for row in re.findall(r'<article class="row"[\s\S]*?</article>', home):
    check([plain(x) for x in re.findall(r'<dt>(.*?)</dt>', row)] == ['Problem', 'What I did', 'Result', 'Made with'], 'The home page row "%s" should say Problem, What I did, Result and Made with' % plain(inside(r'<h3>.*?</h3>', row)))
how_many = dict(zip(('two', 'three', 'four', 'five', 'six', 'seven', 'eight'), range(2, 9)))
said = re.search(r'play with all (\w+)', text[HOME])
check(said and how_many.get(said.group(1)) == len(re.findall(r'<article', inside(r'<div class="four">[\s\S]*?\n  </div>', home))), 'The home page says how many smaller projects there are, and it is not the number shown')

# a figure only works when the page also loads what draws it
NEEDS = [('class="btn', ['buttons']), ('class="means"', ['means']), ('data-plot=', ['viz/plot']), ('data-lender', ['viz/lender', 'viz/records']), ('class="hills', ['viz/hills']), ('class="forest', ['viz/forest']),
         ('data-chart=', ['viz/field', 'viz/records', 'viz/scenes', 'viz/controls', 'viz/pictures']), ('data-load=', ['viz/field', 'viz/records', 'viz/scenes', 'viz/controls'])]
styles = {f: re.sub(r'/\*[\s\S]*?\*/|mask(?:-image)?:[^;}]*', '', read('static/css/%s.css' % f)) for f in ('site', 'home', 'project')}      # a mask only fades an edge
scripted = ' '.join(read(os.path.join(d, f)) for d, _, names in os.walk('static/js') for f in names if f.endswith('.js'))
styled = {f: set(re.findall(r'\.([a-zA-Z][\w-]*)', s)) for f, s in styles.items()}
for path, page in both.items():
    front = path.endswith(HOME)
    needed = ['theme', 'projects', 'site'] + ([] if front else ['project']) + (['french'] if path.startswith('fr/') else []) + [n for mark, names in NEEDS if mark in page for n in names]
    needed += [n for m in re.findall(r'data-model="(\w+)"', page) for n in ('models/stage', 'models/' + m)]
    for name in dict.fromkeys(needed):
        check(re.search(r'<script src="(\.\./)*static/js/%s\.js' % name, page), '%s needs static/js/%s.js' % (path, name))
    check(not re.search(r'\sstyle="|<style\b', page), '%s has styles of its own. Use what is in static/css.' % path)
    check(not re.search(r'<[^>]+\son[a-z]+="', page), '%s has a script inside a tag, which the site\'s own rules (_headers) block' % path)
    for drawn in re.findall(r'<figure\b[\s\S]*?</figure>|<section class="pp-steps[\s\S]*?</section>', page):                      # what's black in the light is white in the dark
        said = re.search(r'\b(noire?s?|blan(?:c|che)s?)\b' if path.startswith('fr/') else r'\b(black|white)\b', ' '.join([words(drawn)] + re.findall(r'aria-label="([^"]*)"', drawn)), re.I)
        check('<img' in drawn or not said, '%s calls something in a chart %s, which is only true in one theme. Say bold, grey or blue' % (path, said.group(1) if said else ''))
    for says, word in re.findall(r'<abbr class="means" title="([^"]*)">([\s\S]*?)</abbr>', page):
        says = html.unescape(says)
        check(re.search(r'[\w%\u201d\u00bb]\.$', says) and not re.search(r'[<:;\u2013\u2014]', says), '%s should explain "%s" in plain sentences: %s' % (path, plain(word), says))
    known = styled['site'] | styled['home' if front else 'project']
    unknown = sorted({c for names in re.findall(r'\sclass="([^"]*)"', page) for c in names.split() if c not in known and c not in scripted})
    check(not unknown, '%s uses classes that no stylesheet has: %s' % (path, ', '.join(unknown)))

NOT_OURS = [('a colour of its own. Every colour comes from tokens.css', r'#(?!000\b)[0-9a-fA-F]{3,8}\b(?=[^{}]*[;}])|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\((?!0 0 0 /)'),
            ('a shadow', r'(?:box|text)-shadow:(?!\s*0 0 0 \d+px var\(--)|drop-shadow\('), ('a gradient', r'gradient\('), ('blurred glass', r'backdrop-filter|blur\('),
            ('capitals', r'text-transform:\s*uppercase'), ('another font', r'font-family:(?!\s*var\(--font-)|(?<![\w-])font:(?!\s*inherit)(?![^;}]*var\(--font-)'), ('corners rounder than 6px', r'border-radius:\s*(?:[7-9]|\d\d+)px'),
            ('a stripe down the side', r'border-(?:left|right):\s*(?:[3-9]|\d\d+)px')]
for name, s in styles.items():
    for what, pattern in NOT_OURS:
        found = re.search(pattern, s)
        check(not found, 'static/css/%s.css has %s: %s' % (name, what, s[max(0, found.start() - 30):found.end() + 25].strip() if found else ''))

# ── 6. The French ──────────────────────────────────────────────────────────────────────────────────────────────
made = french.make()
check(all('fr/' + p in made for p in french.PAGES) and len(french.PAGES) == len(pages) - 1, 'A page has no French version')              # the kernel page is only in English
for path, fresh in made.items():
    check(os.path.exists(path) and read(path) == fresh, '%s is out of date. Run python3 scripts/french.py' % path)
for path, sentences in french.missing.items():
    check(not sentences, '%s has %d sentences without French. python3 scripts/french.py --check lists them' % (path, len(sentences)))
for problem in french.problems:
    check(False, problem)

# apt in the terminal says how big a game is, in kB. The music isn't in it, because it only loads when somebody plays
terminal = read('static/js/term-commands.js')
for game, files in {'snake': ['static/css/snake.css', 'static/js/snake.js', 'static/js/snake/*', 'static/fonts/jersey10.woff2'],
                    'pokemon': ['static/css/pokemon-battle.css', 'static/js/pokemon-battle.js', 'static/js/pb/*', 'static/images/pb/*', 'static/audio/reshiram.mp3', 'static/audio/zekrom.mp3']}.items():
    size, said = sum(os.path.getsize(f) for g in files for f in glob.glob(g)) / 1000, re.search(r'\n  %s: \{.*?size: (\d+),' % game, terminal)
    check(said and abs(int(said.group(1)) - size) <= 2, 'The terminal says %s is %s kB, and it is %d' % (game, said and said.group(1), size))

for w in wrong:
    print('-', w)
print('%d of %d checks failed' % (len(wrong), done) if wrong else 'All %d checks passed' % done)
sys.exit(1 if wrong else 0)
