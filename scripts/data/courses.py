#!/usr/bin/env python3
"""Carleton's undergraduate courses and the course codes their prerequisites mention.

A mention isn't always a requirement ("COMP 2402 or SYSC 2100"), so the page only ever says that a
course's prerequisites mention another one.

    python3 scripts/data/courses.py <CarletonCourseMap>        writes static/data/courses.json
"""
import collections
import json
import os
import re
import sys

SITE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PROJECT = os.path.abspath(os.path.expanduser(sys.argv[1]))
CODE = re.compile(r'\b([A-Z]{3,4})\s?(\d{4})\b')

courses = {}
for department in json.load(open(PROJECT + '/data/courses.json')):
    for c in department['courses']:
        courses.setdefault(c['code'], c)
codes = sorted(courses)
index = {c: i for i, c in enumerate(codes)}

subjects = collections.OrderedDict()
for c in codes:
    subject, number = c.split()
    subjects.setdefault(subject, []).append(int(number))
mentions = []
for c in codes:
    found = {f'{a} {b}' for a, b in CODE.findall(courses[c]['prerequisites'] or '')} - {c}
    mentions.append(sorted(index[m] for m in found if m in index) or 0)

out = dict(subjects=[[s, n] for s, n in subjects.items()], names=[re.sub(r'\s+', ' ', courses[c]['name']) for c in codes], pre=mentions)
with open(SITE + '/static/data/courses.json', 'w') as f:
    json.dump(out, f, separators=(',', ':'), ensure_ascii=False)
print(len(codes), 'courses in', len(subjects), 'subjects,', sum(len(m) for m in mentions if m), 'mentions')
