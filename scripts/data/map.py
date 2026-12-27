#!/usr/bin/env python3
"""The streets, routes and road network behind the road test map, in metres from the Walkley test centre.

Roads come from OpenStreetMap, routes from the drive test project's hand checked file. A reading only
says which street it was, so each street gets a run of points along the part near a route and the page
spreads its readings evenly over them. Run signs.py first.

    python3 scripts/data/map.py <OntarioDriveTestMap>          writes static/data/map.json
"""
import collections
import json
import math
import os
import sys

import osmium

SITE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PROJECT = os.path.abspath(os.path.expanduser(sys.argv[1]))
sys.path.insert(0, PROJECT + '/common')
from streetnames import key, load_known             # noqa: E402

LAT0, LON0 = 45.352, -75.655
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110574
WEST, SOUTH, EAST, NORTH = -75.735, 45.312, -75.590, 45.394
CLASS = dict(motorway=1, trunk=1, primary=1, secondary=1, tertiary=2, motorway_link=3, trunk_link=3, primary_link=3, secondary_link=3, residential=4, unclassified=4, living_street=4)
ALIAS = {'airport': 'airport parkway'}


def metres(lon, lat):
    return (lon - LON0) * KX, (lat - LAT0) * KY


def simplify(p, tolerance):
    if len(p) < 3:
        return p
    a, b = p[0], p[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    length, worst, at = math.hypot(dx, dy), 0, 0
    for i in range(1, len(p) - 1):
        d = abs(dy * (p[i][0] - a[0]) - dx * (p[i][1] - a[1])) / length if length > 1e-6 else math.hypot(p[i][0] - a[0], p[i][1] - a[1])
        if d > worst:
            worst, at = d, i
    return [a, b] if worst <= tolerance else simplify(p[:at + 1], tolerance)[:-1] + simplify(p[at:], tolerance)


def flat(p):
    return [round(v) for q in p for v in q]


def walk(p, step):
    for a, b in zip(p, p[1:]):
        n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / step))
        for i in range(n):
            yield a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n
    yield p[-1]


load_known(PROJECT + '/data/osm.db')
roads = []
for way in osmium.FileProcessor(PROJECT + '/data/raw/Ottawa.osm.pbf').with_locations():
    if not way.is_way() or way.tags.get('highway') not in CLASS:
        continue
    pts = [(n.location.lon, n.location.lat) for n in way.nodes if n.location.valid()]
    if len(pts) > 1 and any(WEST < x < EAST and SOUTH < y < NORTH for x, y in pts):
        roads.append((CLASS[way.tags.get('highway')], way.tags.get('name', ''), [metres(*q) for q in pts]))

routes = []
for f in json.load(open(PROJECT + '/data/out/manual/walkley.geojson'))['features']:
    p = f['properties']
    routes.append(dict(cls=p['test_class'], n=p['family'] + 1, m=round(p['distance_m']), via=p['street_sequence'], line=[metres(*q) for q in f['geometry']['coordinates']]))

grid = collections.defaultdict(list)                # route points by 100 m square, for quick distance checks
for r in routes:
    for q in walk(r['line'], 20):
        grid[int(q[0] // 100), int(q[1] // 100)].append(q)


def near(q, d):
    cx, cy, k = int(q[0] // 100), int(q[1] // 100), int(d // 100) + 1
    return any(math.hypot(q[0] - a[0], q[1] - a[1]) <= d for i in range(cx - k, cx + k + 1) for j in range(cy - k, cy + k + 1) for a in grid.get((i, j), ()))


signs = json.load(open(SITE + '/static/data/signs.json'))
want, i = collections.Counter(), 0                  # kept readings per street on the Walkley videos
for centre, _, _, hits in signs['videos']:
    want.update(s for s, w in zip(signs['s'][i:i + hits], signs['w'][i:i + hits]) if centre == 0 and w == '0')
    i += hits

ways = collections.defaultdict(list)
for c, name, p in roads:
    if name and c != 3:
        ways[key(name)].append((name, p))

streets = {}
for s, n in want.most_common():
    street = signs['streets'][s]
    found = ways.get(street) or ways.get(ALIAS.get(street, street)) or []
    for reach in (30, 90, 200, 420):                # the part of the street closest to a route
        pts = [q for _, p in found for q in walk(p, 12) if near(q, reach)]
        if len(pts) > 6:
            break
    else:
        continue
    cx, cy = sum(q[0] for q in pts) / len(pts), sum(q[1] for q in pts) / len(pts)
    left = []                                       # one side of a divided road, a point every 34 m
    for q in sorted(pts):
        if all(math.hypot(q[0] - k[0], q[1] - k[1]) > 34 for k in left[-60:]):
            left.append(q)
    chain = [max(left, key=lambda q: math.hypot(q[0] - cx, q[1] - cy))]
    left.remove(chain[0])
    while left:                                     # in order along the street, from one end
        q = min(left, key=lambda k: math.hypot(k[0] - chain[-1][0], k[1] - chain[-1][1]))
        left.remove(q)
        chain.append(q)
    streets[str(s)] = dict(name=collections.Counter(w[0] for w in found).most_common(1)[0][0], pts=flat(chain))

out = dict(roads={str(k): [flat(simplify(p, 5 if k < 4 else 8)) for c, _, p in roads if c == k] for k in (1, 2, 3, 4)},
           routes=[dict(r, line=flat(simplify(r['line'], 3))) for r in routes], streets=streets)
with open(SITE + '/static/data/map.json', 'w') as f:
    json.dump(out, f, separators=(',', ':'), ensure_ascii=False)
print(len(roads), 'roads,', len(routes), 'routes,', sum(want[int(s)] for s in streets), 'of', sum(want.values()), 'readings placed on', len(streets), 'streets')
