#!/usr/bin/env python3
"""My own commits in 2026. The dates of all of them go to the experience chart, and the newest ones with a message that
says something go to `git log` in the terminal.

    python3 scripts/data/commits.py <name>=<repo> [<name>=<repo> ...]          writes static/data/commits.json and log.json

The messages are shown exactly as they are on GitHub. Ones about projects that are no longer on the site, and ones that
say nothing ("update7", "test"), stay out. Read log.json before publishing it.
"""
import json
import os
import re
import subprocess
import sys

SITE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
AUTHOR, YEAR, NEWEST = 'zaid', '2026', 30
SAYS_NOTHING = re.compile(r'(\w+(\([\w-]+\))?:+ ?)?(updated?|test|typo|clean(ed|up)?|cleanuped|file|bug|initial|expanded)\b', re.I)
LEFT_OUT = re.compile(r'kernel|duely|syllabus|salah|co-op|owner|ultra|bio$|departments|studies|date alerts|harden|\brmp\b|\bcv\b|\benv\b|\bops\b|\.env|security\b(?! filter)', re.I)


def says_something(subject):
    return len(subject.split()) > 2 and len(subject) < 125 and subject[0].isalnum() and not SAYS_NOTHING.match(subject) and not LEFT_OUT.search(subject)


dates, logs = [], []
for arg in sys.argv[1:]:
    name, repo = arg.split('=', 1)
    git = ['git', '-C', os.path.expanduser(repo)]
    log = subprocess.run(git + ['log', '--all', '--no-merges', '--format=%an|%ad|%h|%s', '--abbrev=7', '--date=short'], capture_output=True, text=True, check=True).stdout
    mine = [line.split('|', 3)[1:] for line in log.splitlines() if line.lower().startswith(AUTHOR)]
    mine = [c for c in mine if c[0].startswith(YEAR)]
    dates.append([name, sorted(c[0] for c in mine)])

    # only commits that anyone can open on GitHub
    public = set()
    for branch in ('origin/HEAD', 'origin/main', 'origin/master'):
        public |= set(subprocess.run(git + ['log', '--no-merges', '--format=%h', '--abbrev=7', branch, '--'], capture_output=True, text=True).stdout.split())
    url = subprocess.run(git + ['remote', 'get-url', 'origin'], capture_output=True, text=True, check=True).stdout.strip().removesuffix('.git')
    shown = []
    for date, commit, subject in sorted(mine, key=lambda c: c[0], reverse=True):
        if commit in public and says_something(subject) and subject not in [s[2] for s in shown]:
            shown.append([commit, date, subject])
    logs.append([name, url, shown[:NEWEST]])
    print(f'{name:32s}{len(dates[-1][1]):4d} commits, {len(shown[:NEWEST]):3d} in the log')

for file, data in (('commits', dates), ('log', logs)):
    with open(f'{SITE}/static/data/{file}.json', 'w') as f:
        json.dump(data, f, separators=(',', ':'), ensure_ascii=False)
