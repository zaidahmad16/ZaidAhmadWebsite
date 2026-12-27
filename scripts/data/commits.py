#!/usr/bin/env python3
"""The dates of my own commits in 2026, for the experience chart. Dates only, no messages.

    python3 scripts/data/commits.py <name>=<repo> [<name>=<repo> ...]          writes static/data/commits.json
"""
import json
import os
import subprocess
import sys

SITE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
AUTHOR, YEAR = 'zaid', '2026'

out = []
for arg in sys.argv[1:]:
    name, repo = arg.split('=', 1)
    log = subprocess.run(['git', '-C', os.path.expanduser(repo), 'log', '--all', '--no-merges', '--format=%an|%ad', '--date=short'], capture_output=True, text=True, check=True).stdout
    mine = [line.split('|')[1] for line in log.splitlines() if line.lower().startswith(AUTHOR)]
    out.append([name, sorted(d for d in mine if d.startswith(YEAR))])
    print(f'{name:32s}{len(out[-1][1]):4d}')
with open(SITE + '/static/data/commits.json', 'w') as f:
    json.dump(out, f, separators=(',', ':'))
