#!/usr/bin/env python3
"""Make the French site in fr/ out of the English one.

  python3 scripts/french.py             write fr/ and the French for the scripts, and list what has no French yet
  python3 scripts/french.py --check     write nothing, and say what is missing or out of date

Nobody edits fr/ by hand. The English page has the markup and scripts/french/ has the words, in pairs like this one.

  I wrote a [Bayesian network] from <b>scratch</b>.
  => J'ai écrit un [réseau bayésien] à partir de <b>zéro</b>.

  - A dotted word is in [square brackets]. What its note says is a pair of its own.
  - Tags have no attributes. They are matched by their order, so when French wants another order, say which one it is,
    as in <a:2>. For a dotted word that is [2:word].
  - Numbers have to be the same in both. Write them the French way, as in 13 473 and 0,83.
  - A row of names with commas between them needs no pair when every name in it has one.
  - Type a plain space and a plain apostrophe. The script puts in the curly ones and the spaces that can't break a line.

shared.txt has what is on more than one page, and same.txt has the names that don't change. scripts.txt is for the text in
static/js. A script gets its French with Site.say('the English'), so every phrase in there has to be in a script, letter
for letter.
"""
import difflib, glob, html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE, WORDS, NB = 'https://zaidahmad.dev/', 'scripts/french/', '\u00a0'
os.chdir(ROOT)
PAGES = ['index.html'] + [p for p in sorted(glob.glob('projects/*.html')) if 'linux-kernel-patch' not in p]
FILE = {p: 'home' if p == 'index.html' else os.path.basename(p)[:-5] for p in PAGES}
LATER = ('snake', 'htop', 'term-', 'terminal', 'pokemon', 'pb/')                      # scripts that wait until somebody opens them

TOKEN = re.compile(r'<!--.*?-->|<(?:script|style|pre|svg)\b.*?</(?:script|style|pre|svg)>|<[^>]+>|[^<]+', re.S)
INLINE = {'a', 'abbr', 'b', 'strong', 'em', 'i', 'span', 'code', 'kbd', 'small', 'sub', 'sup', 'br', 'cite', 'q', 'time', 'svg'}
SAID = re.compile(r'(?<=\s)(alt|aria-label|title|placeholder|data-(?:by|pdf-title|x|short|label|groups))="([^"]*[^\W\d_][^"]*)"')
TOLD = re.compile(r'(<meta\s+(?:name|property)="(?:description|og:title|og:description|og:image:alt|twitter:title|twitter:description)"\s+content=")([^"]*)(")')
LETTER = re.compile(r'[^\W\d_]')
problems = []


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def name(tag):
    m = re.match(r'</?([a-zA-Z0-9]+)', tag)
    return m.group(1).lower() if m else ''


# ── The pieces of a page ─────────────────────────────────────────────────────────────────────────────────────────


def pieces(page):
    """(start, end) of every piece of text on a page. A piece is a sentence or two with the inline tags inside it."""
    row, out = [], []
    for m in TOKEN.finditer(page):
        item = (m.start(), m.end(), m.group(0))
        if not item[2].startswith('<') or name(item[2]) in INLINE:
            row.append(item)
        else:
            cut(row, out)
            row = []
    cut(row, out)
    return sorted(out)


def pairs(row):
    """For every tag in a row, where its other half is"""
    open_, other = [], {}
    for k, (_, _, t) in enumerate(row):
        if not t.startswith('<') or name(t) in ('br', 'svg'):
            continue
        if not t.startswith('</'):
            open_.append(k)
        elif open_ and name(row[open_[-1]][2]) == name(t):
            other[k] = open_[-1]
            other[open_.pop()] = k
    return other


def has_words(row):
    return any(LETTER.search(re.sub(r'&\w+;', '', t)) for _, _, t in row if not t.startswith('<'))


def cut(row, out):
    other, part = pairs(row), []
    for k, item in enumerate(row):                                  # a tag that ends in another row is a border
        if item[2].startswith('<') and name(item[2]) not in ('br', 'svg') and k not in other:
            piece(part, out)
            part = []
        else:
            part.append(item)
    piece(part, out)


def piece(row, out):
    if not has_words(row):
        return
    while True:                                                     # leave out spaces, icons and empty tags at both ends
        other = pairs(row)
        for end in (0, len(row) - 1):
            t = row[end][2]
            if end in other and not has_words(row[min(end, other[end]):max(end, other[end]) + 1]):
                row = row[other[end] + 1:] if end == 0 else row[:other[end]]
                break
            if not t.strip() or name(t) == 'svg' and t.startswith('<'):
                row = row[1:] if end == 0 else row[:-1]
                break
        else:
            break
    k, side_by_side = 0, []
    while k < len(row):                                             # links next to each other are a piece each
        if k in other:
            side_by_side.append((k, other[k]))
            k = other[k]
        elif row[k][2].strip() and not row[k][2].startswith('<svg'):
            out.append((row[0][0], row[-1][1]))
            return
        k += 1
    for a, b in side_by_side:
        piece(row[a + 1:b], out)


def short(s):
    """A piece the way it's written in scripts/french/"""
    s = re.sub(r'<abbr class="means"[^>]*>(.*?)</abbr>', r'[\1]', s, flags=re.S)
    s = re.sub(r'<svg.*?</svg>', '<svg>', s, flags=re.S)
    s = re.sub(r'<(\w+)\s[^>]*>', r'<\1>', s)
    s = re.sub(r'&(lt|gt|amp);', r'&amp;\1;', s)
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()


def everything(page):
    """Every piece of text and every attribute that needs French, in the order of the page"""
    out = [(a, short(page[a:b])) for a, b in pieces(page)]
    for m in TOKEN.finditer(page):
        if re.match(r'<(?!!|script|style|/)', m.group(0)):
            tag = re.match(r'<[^>]+>', m.group(0)).group(0)
            out += [(m.start() + a.start(), short(a.group(2))) for a in SAID.finditer(tag)]
            out += [(m.start(), short(a.group(2))) for a in TOLD.finditer(tag)]
    return list(dict.fromkeys(s for _, s in sorted(out, key=lambda x: x[0])))


# ── The words ────────────────────────────────────────────────────────────────────────────────────────────────────


def dictionary(path):
    out, english = {}, None
    for n, line in enumerate(read(path).split('\n') if os.path.exists(path) else [], 1):
        line = line.strip()
        if line.startswith('=>'):
            if not english:
                problems.append('%s line %d has French with no English above it' % (path, n))
            elif english in out:
                problems.append('%s has this twice: %s' % (path, english))
            else:
                out[english] = line[2:].strip()
            english = None
        elif line and not line.startswith('#'):
            if english:
                problems.append('%s has no French under: %s' % (path, english))
            english = line
    return out


books = {f: dictionary(WORDS + f + '.txt') for f in ['shared', 'scripts'] + list(FILE.values())}
same = set(read(WORDS + 'same.txt').split('\n')) if os.path.exists(WORDS + 'same.txt') else set()
pool = {}
for f, book in books.items():
    if f != 'scripts':
        pool.update({k: v for k, v in book.items() if k not in pool})
used, missing = set(), {}


def typo(s):
    """What printed French asks for. Code stays as it was typed."""
    out = []
    for part in re.split(r'(<code[^>]*>.*?</code>)', s):
        if not part.startswith('<code'):
            part = part.replace("'", '\u2019').replace('« ', '«' + NB)
            part = re.sub(r'(?<=\d) (?=\d{3}(?!\d))| (?=[%$€:»])', NB, part)
            part = re.sub(r'(?<=\d) (?=(?:km|m|cm|To|Go|Mo|Ko|ko|Gio|Mio|Kio|kb/s|Mbit/s|Mo/s|MHz|GHz|W|kWh|h|min|s|ms|px|secondes?|minutes?|heures?|jours?|mois|ans?|marks)(?![\w\']))|(?<=\d h) (?=\d)|(?<=\$) (?=CA|US)|(?<=\b[A-Z]{4}) (?=\d{4}\b)', NB, part)
        out.append(part)
    return ''.join(out)


def numbers(s):
    """A cell or label that is only numbers, written the French way"""
    s = re.sub(r'(?<=\d),(?=\d{3}(?!\d))', NB, s) if not re.search(r'\d\.\d+\.\d', s) else s
    s = re.sub(r'(?<=\d), (?=\d)', '; ', s) if '[' in s else s
    s = re.sub(r'(?<=\d)\.(?=\d)', ',', s) if not re.search(r'\d\.\d+\.\d', s) else s
    return re.sub(r'(?<=\d)%', NB + '%', s)


def figures(s, french):
    """The numbers in a sentence, to compare the two languages. 2:43 and 14 h 43 are the same time."""
    s = s.replace(NB, ' ')
    if french:
        s = re.sub(r'(?<=\d) (?=\d{3}(?!\d))', '', s)
        s = re.sub(r'(?<=\d),(?=\d)', '.', re.sub(r'(?<=\d) h (?=\d\d)', ':', s))
    else:
        s = re.sub(r'(?<=\d),(?=\d{3}(?!\d))', '', s)
    s = re.sub(r'\b(\d\d?):(?=\d\d)', lambda m: '%d:' % (int(m.group(1)) % 12), s)
    return sorted(re.findall(r'\d+(?:[.:]\d+)*', re.sub(r'[<\[]/?\w*:\d+(?=>)|(?<=\[)\d+(?=:)', '', s)))


def known(english):
    return english in same or english in pool


def say(english, page):
    """The French for a piece, or None"""
    if english in same or not LETTER.search(re.sub(r'&\w+;', '', english)) or re.fullmatch(r'\S+@\S+', english):
        return numbers(english)
    for book in (books[FILE[page]], pool):
        if english in book:
            used.add(english)
            return typo(book[english])
    parts = [re.fullmatch(r'(<\w+>|\[|)([^<>\[\]]+)(</\w+>|\]|)', x) for x in english.split(', ')]
    if len(parts) > 1 and all(parts) and all(known(m.group(2)) for m in parts):               # a row of names is put together from its names
        return ', '.join(m.group(1) + say(m.group(2), page) + m.group(3) for m in parts)
    missing.setdefault(page, [])
    if english not in missing[page]:
        missing[page].append(english)
    return None


# ── A French page ────────────────────────────────────────────────────────────────────────────────────────────────


def address(page, french):
    return SITE + ('fr/' if french else '') + ('' if page == 'index.html' else page[:-5])


def tag(t, page):
    """One tag of the English page on the French one"""
    def link(m):
        url = m.group(2)
        if re.match(r'[a-z]+:|#|/', url):
            return m.group(0)
        file = os.path.normpath(os.path.join(os.path.dirname(page), re.split(r'[?#]', url)[0]))
        return m.group(0) if file in PAGES else '%s"../%s"' % (m.group(1), url)

    def words(m):
        return '%s="%s"' % (m.group(1), html.escape(say(short(m.group(2)), page) or html.unescape(m.group(2)), quote=False).replace('"', '&quot;'))
    head = re.match(r'<[^>]+>', t).group(0)
    new = SAID.sub(words, re.sub(r'(\s(?:href|src|poster)=)"([^"]+)"', link, head))
    new = TOLD.sub(lambda m: m.group(1) + html.escape(say(short(m.group(2)), page) or html.unescape(m.group(2)), quote=False).replace('"', '&quot;') + m.group(3), new)
    if name(t) == 'link' and 'rel="canonical"' in t or 'property="og:url"' in t:
        new = new.replace('"%s"' % address(page, False), '"%s"' % address(page, True))
    if 'property="og:image"' in t:
        new = new.replace('static/images/og/', 'static/images/og/fr/')            # cards.py draws both
    if 'property="og:locale' in t:
        new = new.replace('en_CA', 'xx_CA').replace('fr_CA', 'en_CA').replace('xx_CA', 'fr_CA')
    return new + t[len(head):]


def fill(english, page):
    """A piece of the English page with its words in French and its own tags around them"""
    key = short(english)
    french = say(key, page)
    if french is None:
        return english
    real, notes = {}, []
    for t in re.findall(r'<abbr class="means"[^>]*>|<svg.*?</svg>|<[^/][^>]*>', english, re.S):
        (notes if 'class="means"' in t else real.setdefault(name(t), [])).append(tag(t, page))
    turn, note, taken = {}, [0], []

    def dotted(m):
        note[0] = int(m.group(1)) if m.group(1) else note[0] + 1
        taken.append(('[', note[0]))
        return notes[note[0] - 1] + m.group(2) + '</abbr>' if note[0] <= len(notes) else m.group(0)

    def opened(m):
        n, which = m.group(1), m.group(2)
        turn[n] = int(which) if which else turn.get(n, 0) + 1
        taken.append((n, turn[n]))
        return real[n][turn[n] - 1] if n in real and turn[n] <= len(real[n]) else m.group(0)
    out = re.sub(r'&(?!(?:lt|gt|amp);)', '&amp;', french)
    out = re.sub(r'<(\w+)(?::(\d))?>', opened, out)
    out = re.sub(r'\[(?:(\d):)?([^\]]+)\]', dotted, out) if notes else out
    want = [('[', k + 1) for k in range(len(notes))] + [(n, k + 1) for n in real for k in range(len(real[n]))]
    if sorted(want) != sorted(taken):
        problems.append('%s: the French has other tags or dotted words than the English: %s' % (page, key))
    if figures(re.sub(r'<[^>]*>', ' ', key), False) != figures(re.sub(r'<[^>]*>', ' ', french), True):
        problems.append('%s: the numbers differ: %s => %s' % (page, key, french))
    return out


def translate(path):
    page, out, at = read(path), [], 0

    def between(s):
        def one(m):
            t = m.group(0)
            if t.startswith('<!'):
                return t
            return tag(t, path) if t.startswith('<') and not t.startswith('</') else t if t.startswith('<') else numbers(t)
        return TOKEN.sub(one, s)
    for a, b in pieces(page):
        s = page[a:b]
        out += [between(page[at:a]), s[:len(s) - len(s.lstrip())], fill(s.strip(), path), s[len(s.rstrip()):]]              # the spaces around it stay
        at = b
    s = ''.join(out + [between(page[at:])])
    s = s.replace('<html lang="en">', '<html lang="fr-CA">\n<!-- Made from %s by scripts/french.py. Change that page and scripts/french/, not this one. -->' % path, 1)
    up = '../' * (path.count('/') + 1)
    s = re.sub(r'<a class="bar-link bar-lang"[^>]*>.*?</a>', '<a class="bar-link bar-lang" href="%s%s" hreflang="en" lang="en"><span>English</span><span aria-hidden="true">EN</span></a>' % (up, path), s)
    projects = '<script src="%sstatic/js/projects.js' % up
    if s.count(projects) != 1:
        problems.append('%s does not load projects.js' % path)
    return s.replace(projects, '<script src="%sstatic/js/french.js?v=1"></script>\n%s' % (up, projects), 1)


# ── The text in the scripts ──────────────────────────────────────────────────────────────────────────────────────


def spoken(s):
    """A script's text with its escapes written out"""
    return re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m.group(1), 16)), s).replace("\\'", "'").replace('\\"', '"')


def asked(s):
    """Every phrase a script hands straight to something that looks up its French"""
    out = []
    for m in re.finditer(r'(?<![.\w])(?:fail|mixed|tell)\(|\b(?:say|many|msg|btn|hold|over|select|range|m\.text)\(', s):
        depth, k = 1, m.end()
        while depth and k < len(s) and not s.startswith('function', k):                      # what is inside a function is found by itself
            c = s[k]
            if c in '\'"':
                e = k + 1
                while s[e] != c:
                    e += 2 if s[e] == '\\' else 1
                if depth == 1 and not re.search(r'[=!]=\s*$', s[:k]):
                    out.append(spoken(s[k + 1:e]))
                k = e
            depth += (c in '([{') - (c in ')]}')
            if c == ',' and depth == 1 and m.group() == 'msg(':                               # the battle's messages have more after the text
                break
            k += 1
    return out


# the names and sentences of the battle are in tables, and its natures are lists that begin with a name
TABLE = re.compile(r"\b(?:name|short|about|hp|atk|def|spa|spd|spe): '((?:[^'\\]|\\.)*)'|\['([A-Z][a-z]+)'[\],]")


def scripts():
    """french.js for every French page, and french-more.js for the terminal and the games"""
    files = {f[len('static/js/'):]: read(f) for f in sorted(glob.glob('static/js/**/*.js', recursive=True)) if not os.path.basename(f).startswith('french')}
    plain = {f: spoken(s) for f, s in files.items()}
    plain['what the loans were for'] = read('static/data/loans.json')
    book, now, later = books['scripts'], {}, {}
    for english, french in book.items():
        where = [f for f, s in plain.items() if english in s or english.replace(' ', '_') in s]                  # a column of an answer is called percent_bad
        if not where:
            problems.append('scripts.txt has a phrase that no script says any more: ' + english)
        (later if where and all(f.startswith(LATER) for f in where) else now)[english] = typo(french) if english not in same else french
        if figures(re.sub(r'\{\w+\}', '', english), False) != figures(re.sub(r'\{\w+\}', '', french), True):
            problems.append('scripts.txt: the numbers differ: %s => %s' % (english, french))
        if sorted(re.findall(r'\{\w+\}', english)) != sorted(re.findall(r'\{\w+\}', french)):
            problems.append('scripts.txt: what goes in between the words differs: %s => %s' % (english, french))
    loaded = ''.join(read(p) for p in PAGES) + files['site.js']
    for f, s in files.items():
        for english in dict.fromkeys((asked(s) if f in loaded or f.startswith(LATER) else []) + ([spoken(a or b) for a, b in TABLE.findall(s)] if f == 'pb/data.js' else [])):
            if LETTER.search(english) and english not in book and english not in same:
                missing.setdefault('static/js/' + f, []).append(english)
    write = lambda what, var, words: '/* Made by scripts/french.py from scripts/french/scripts.txt. %s */\nwindow.%s = %s;\n' % (what, var, json.dumps(words, ensure_ascii=False, indent=0))
    return {'static/js/french.js': write('What the scripts say on a French page.', 'French', now),
            'static/js/french-more.js': write('What the terminal and the games say on a French page.', 'FrenchMore', later)}


def make():
    made = {'fr/' + p: translate(p) for p in PAGES}
    made.update(scripts())
    for f, book in books.items():
        if f != 'scripts':
            for english in book:
                if english not in used:
                    problems.append('%s%s.txt has a sentence that is on no page any more: %s' % (WORDS, f, english))
    return made


def report():
    old = [e for f, b in books.items() for e in b if e not in used]
    for page, sentences in missing.items():
        print('\n%s has %d without French.' % (page, len(sentences)))
        for s in sentences:
            near = difflib.get_close_matches(s, old, 1, 0.75)
            print('  ' + s + ('\n    it used to say: ' + near[0] if near else ''))
    for p in problems:
        print('- ' + p)
    return not missing and not problems


if __name__ == '__main__':
    made = make()
    if '--check' in sys.argv:
        stale = [p for p, s in made.items() if not os.path.exists(p) or read(p) != s]
        fine = report()
        if stale:
            print('Out of date, so run python3 scripts/french.py: ' + ', '.join(stale))
        sys.exit(0 if fine and not stale else 1)
    for p, s in made.items():
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'w', encoding='utf-8') as f:
            f.write(s)
    fine = report()
    print('%s%d files written' % ('' if fine else '\n', len(made)))
    sys.exit(0 if fine else 1)
