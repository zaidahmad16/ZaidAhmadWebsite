#!/usr/bin/env python3
"""Street names read off dashcam video, for the road test charts.

Every reading goes through the drive test project's own filters, so each one is either kept or thrown
out for one reason. Only the street, the second and the reason are written. No video titles, links or
raw text recognition output leave the project.

    python3 scripts/data/signs.py <OntarioDriveTestMap>        writes static/data/signs.json
"""
import collections
import json
import math
import os
import sqlite3
import sys

SITE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PROJECT = os.path.abspath(os.path.expanduser(sys.argv[1]))
OSM = PROJECT + '/data/osm.db'
sys.path[:0] = [PROJECT + '/extraction', PROJECT + '/common']
import ocr_traces                                   # noqa: E402  the project's filters
from streetnames import key, load_known             # noqa: E402

CENTRES = ['walkley', 'canotek', 'smithsfalls', 'winchester']
RUNS = [('walkley', 'G2', 'walkley_ocr_g2.json'), ('walkley', 'G', 'walkley_ocr_g.json'), ('canotek', '', 'canotek_ocr.json'),
        ('smithsfalls', '', 'smithsfalls_ocr_refixed.json'), ('winchester', '', 'winchester_ocr.json')]
KEPT, WRONG_COUNTRY, MAP_ON_SCREEN, TOO_LONG, NO_JUNCTION = range(5)
REASON = {KEPT: 'kept', WRONG_COUNTRY: 'wrong country', MAP_ON_SCREEN: 'map on screen', TOO_LONG: 'on screen too long', NO_JUNCTION: 'no junction'}


def spans(sightings):
    out = collections.defaultdict(list)
    for t, length, street in sightings:
        out[street].append((t, t + length - 1))
    return lambda street, t: any(a <= t <= b for a, b in out.get(street, ()))


def readings():
    """All readings as (video, second, street, reason), and the videos they came from."""
    load_known(OSM)
    graph = ocr_traces.Graph(OSM)
    videos, rows = [], []
    for centre, licence, name in RUNS:
        for run in json.load(open(f'{PROJECT}/data/raw/{name}')).values():
            hits, v = run['hits'], len(videos)
            videos.append((CENTRES.index(centre), licence, run['frames'], len(hits)))
            seen = ocr_traces.sightings(hits, 15.0, 3)
            passed, brief = spans(ocr_traces.validate(seen, graph)[0]), spans(seen)
            for h in hits:
                streets, t = [key(s) for s in h['streets']], h['t']
                good = [s for s in streets if passed(s, t)]
                if centre == 'winchester':
                    why = WRONG_COUNTRY             # every one of these videos is from Winchester, England
                elif len(streets) > 3:
                    why = MAP_ON_SCREEN
                elif good:
                    why = KEPT
                else:
                    why = NO_JUNCTION if any(brief(s, t) for s in streets) else TOO_LONG
                rows.append((v, int(t), good[0] if why == KEPT else streets[0], why))
    return videos, rows


def full_names(streets, kept):
    """The real street behind each kept reading: the one with that name nearest its test centre."""
    db = sqlite3.connect(f'file:{OSM}?mode=ro', uri=True)
    centre = {name: (lat, lon) for name, lat, lon in db.execute('select centre_id, lat, lon from centres')}
    near = collections.defaultdict(list)
    for name, lat, lon in db.execute('select s.name, j.lat, j.lon from junction_streets s join junctions j using(node_id)'):
        near[key(name)].append((name, lat, lon))
    full = {}
    for i, where in kept.items():
        lat0, lon0 = centre[CENTRES[where.most_common(1)[0][0]]]
        score = collections.Counter()
        for name, lat, lon in near.get(streets[i], near.get(key(streets[i]), [])):
            km = math.hypot((lat - lat0) * 111, (lon - lon0) * 78.5)
            if km < 14:
                score[name] += 1 / (1 + km)
        if score:
            full[str(i)] = score.most_common(1)[0][0]
    return full


videos, rows = readings()
order = sorted(range(len(videos)), key=lambda v: videos[v][:3])
place = {old: new for new, old in enumerate(order)}
rows = sorted((place[v], t, s, w) for v, t, s, w in rows)
videos = [videos[v] for v in order]
streets = [s for s, _ in collections.Counter(r[2] for r in rows).most_common()]
index = {s: i for i, s in enumerate(streets)}

gaps, video, last = [], -1, 0                       # seconds since the reading before it in the same video
for v, t, _, _ in rows:
    if v != video:
        video, last = v, 0
    gaps.append(t - last)
    last = t

kept = collections.defaultdict(collections.Counter)
for v, _, s, w in rows:
    if w == KEPT:
        kept[index[s]][videos[v][0]] += 1

out = dict(videos=[list(v) for v in videos], streets=streets, dt=gaps, s=[index[r[2]] for r in rows], w=''.join(str(r[3]) for r in rows), full=full_names(streets, kept))
with open(SITE + '/static/data/signs.json', 'w') as f:
    json.dump(out, f, separators=(',', ':'), ensure_ascii=False)
print(len(videos), 'videos,', sum(v[2] for v in videos), 'frames,', len(rows), 'readings')
print({REASON[w]: n for w, n in sorted(collections.Counter(r[3] for r in rows).items())})
