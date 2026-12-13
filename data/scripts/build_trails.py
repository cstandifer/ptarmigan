# Builds the trail maps and lists for web/src/trails.js and web/src/trail-details.js
# (thread "Build trails that grow over time", 2026-12-12). Run from the repo root:  python3 data/scripts/build_trails.py
# Needs numpy and Pillow.
# In:  world/source/terrain/layers/human_features_today.geojson (today's OpenStreetMap paths and tracks, metres from the
#      pass), world/exports/terrain_heights/core_10m.u16 (heights, to split high from valley ways),
#      data/trails_aerial_dates.json (contrast of each high vehicle track on dated aerial photos),
#      data/trails_foot_dates.json (the same for every foot path, 1952 and 1970 photos),
#      data/trails_tmb_osm.txt (today's Tour du Mont Blanc line, OpenStreetMap),
#      data/trails_border.json (the Franco-Swiss border line, swisstopo).
# Out: world/exports/terrain_heights/trails_dist_{near_1m,core_4m}.png  distance to the nearest trail centre line,
#        16 steps a metre, 255 = 16 m or more;
#      world/exports/terrain_heights/trails_class_{near_1m,core_4m}.png  class of that nearest line (0 = none);
#      data/trails_ways.json  every way with its class and why;  data/trail_details.json  waymark and cairn spots.
# The classes and their widths by year are in data/trails.json (edited by hand, not written here).
# Dating rules (review 2026-12-12): a photo shows a way when its centre is 15 or more grey levels brighter than the
# ground 9 m either side. A high track counts as "seen in 1970" only when every 1970 photo that covers it shows it
# (the IGN 1970 photo alone also picks up foot paths). Foot paths: on the TMB line = busy class; others are dated by
# the 1952 and 1970 photos; a path no photo can measure (forest, shade, villages) keeps the old class.
import json, math, os
import numpy as np
from PIL import Image

ROOT = os.getcwd()
HEIGHTS = os.path.join(ROOT, 'world/exports/terrain_heights')
MAXD = 16.0
KEEP = {'way_path': 'foot', 'way_footway': 'foot', 'way_steps': 'foot', 'way_pedestrian': 'foot',
        'way_track': 'vehicle', 'way_service': 'vehicle', 'way_unclassified': 'vehicle'}

# Heights of the core grid, for each way's mean height.
info = json.load(open(os.path.join(HEIGHTS, 'info.json')))
g = [x for x in info['grids'] if x['name'] == 'core_10m'][0]
core_h = g['min_m'] + np.fromfile(os.path.join(HEIGHTS, 'core_10m.u16'), '<u2').reshape(800, 800).astype(float) / 65535 * (g['max_m'] - g['min_m'])
def height(x, y):
    c, r = int((x + 4000) / 10), int((2000 - y) / 10)
    return core_h[r, c] if 0 <= r < 800 and 0 <= c < 800 else None

segs = []
for f in json.load(open(os.path.join(ROOT, 'world/source/terrain/layers/human_features_today.geojson')))['features']:
    k = f['properties']['kind']
    if k not in KEEP or f['geometry']['type'] != 'LineString': continue
    pts = f['geometry']['coordinates']
    if not any(-4000 <= x <= 4000 and -6000 <= y <= 2000 for x, y in pts): continue
    hs = [h for h in (height(x, y) for x, y in pts) if h is not None]
    segs.append(dict(kind=KEEP[k], pts=pts, hmean=float(np.mean(hs)) if hs else None))

dates = json.load(open(os.path.join(ROOT, 'data/trails_aerial_dates.json')))['tracks']
key = lambda s: '%.1f,%.1f,%.1f,%.1f' % (s['pts'][0][0], s['pts'][0][1], s['pts'][-1][0], s['pts'][-1][1])

# Worn patches that are not along one line: the ground round the refuge door, and the path junction about 80 m north
# of it (both seen on the swisstopo aerials, 1970 to 2025). Centres by eye from the OSM data.
# The refuge apron lies east and south of the building on the 1999 to 2023 photos, so it is a short line there.
APRONS = [dict(kind='apron', name='refuge apron', cls=10, pts=[[-12, 28], [-1, 33]]),
          dict(kind='apron', name='path junction', cls=11, pts=[[15, 110], [15.1, 110]])]

V = lambda v: v is not None and v >= 15

def track_class(c):
    """Class of a high vehicle track from its photo contrasts (see the dating rules at the top)."""
    if V(c.get('fr1952')): return 4, 'seen 1952'
    in70 = [c.get(k) for k in ('ch1970', 'fr1970') if c.get(k) is not None]
    if in70 and all(V(v) for v in in70): return 5, 'seen on every 1970 photo'
    if V(c.get('fr2004')) or V(c.get('ch2023')): return 6, 'first seen 2004 or 2023'
    return 8, 'not visible on any photo'

# Today's TMB line, for the busy foot path class.
tmb = []
for line in open(os.path.join(ROOT, 'data/trails_tmb_osm.txt')):
    if line.startswith('#') or ':' not in line: continue
    pts = np.array([[float(v) for v in p.split(',')] for p in line.split(':', 1)[1].split()])
    if len(pts) > 1: tmb.append(np.stack([pts[:-1], pts[1:]], 1))
tmb = np.concatenate(tmb)
def tmb_share(pts):
    """Share of a way's length within 8 m of today's TMB line."""
    p = np.array(pts, float); S = []
    for a, b in zip(p[:-1], p[1:]):
        m = max(1, int(np.linalg.norm(b - a) / 5)); S += [a + (b - a) * i / m for i in range(m)]
    S = np.array(S + [p[-1]])[:, None]; A = tmb[:, 0][None]; B = tmb[:, 1][None]; d = B - A
    t = np.clip(((S - A) * d).sum(-1) / np.maximum((d * d).sum(-1), 1e-9), 0, 1)
    return float((np.linalg.norm(S - (A + t[..., None] * d), axis=-1).min(1) < 8).mean())

# Foot paths that a 1952 or 1970 photo shows, matched to our ways by their end points (OpenStreetMap read the same
# day). A path not in the list showed on no photo; narrow paths often don't, so its date is unknown.
foot = json.load(open(os.path.join(ROOT, 'data/trails_foot_dates.json')))['paths']
fends = np.array([[float(v) for v in k.split(',')] for k in foot]); fvals = list(foot.values())
def foot_contrast(s):
    a, b = s['pts'][0], s['pts'][-1]
    d1 = np.hypot(fends[:, 0] - a[0], fends[:, 1] - a[1]) + np.hypot(fends[:, 2] - b[0], fends[:, 3] - b[1])
    d2 = np.hypot(fends[:, 0] - b[0], fends[:, 1] - b[1]) + np.hypot(fends[:, 2] - a[0], fends[:, 3] - a[1])
    d = np.minimum(d1, d2); i = int(d.argmin())
    return fvals[i] if d[i] < 6 else None

def classify_why(s):
    if 'cls' in s: return s['cls'], s['name']
    high = (s['hmean'] or 0) >= 1500
    if s['kind'] == 'vehicle':
        if not high: return 3, 'valley lane'
        L = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(s['pts'][:-1], s['pts'][1:]))
        if L < 30: return 6, 'too short to measure, joins the measured tracks'
        if key(s) in dates: return track_class(dates[key(s)]['contrast'])
        return 8, 'not measured'
    if s.setdefault('tmb', tmb_share(s['pts'])) > 0.6: return 1, 'on the TMB line'
    old = 2 if high else 7
    c = s.setdefault('photo', foot_contrast(s))
    if c is None: return (13, 'on no photo: date unknown') if high else (7, 'valley path, not dated')
    if V(c.get('fr1952')): return old, 'seen 1952'
    if c.get('fr1952') is None: return old, 'seen 1970, no earlier photo covers it'
    return 12, 'first seen 1970'
_cw = {}
def classify(s):
    k = id(s)
    if k not in _cw: _cw[k] = classify_why(s)
    return _cw[k][0]

GRIDS = {'near_1m': dict(x0=-1250, y1=1000, cell=1.0, n=2500), 'core_4m': dict(x0=-4000, y1=2000, cell=4.0, n=2000)}
for name, gr in GRIDS.items():
    n, cell = gr['n'], gr['cell']
    dist = np.full((n, n), MAXD, np.float32); cls = np.zeros((n, n), np.uint8)
    # Offset from each square's centre to its nearest point on the line (scene x east, z south), and the line's
    # normal there: the ground and stones measure the distance across the line from it, which stays exact between
    # squares (a blended distance does not: narrow paths vanished on the 4 m map, 2026-12-12).
    offx = np.zeros((n, n), np.float32); offz = np.zeros((n, n), np.float32)
    for s in segs + APRONS:
        c = classify(s)
        for (ax, ay), (bx, by) in zip(s['pts'][:-1], s['pts'][1:]):
            c0 = max(0, int((min(ax, bx) - MAXD - gr['x0']) / cell)); c1 = min(n - 1, int((max(ax, bx) + MAXD - gr['x0']) / cell) + 1)
            r0 = max(0, int((gr['y1'] - max(ay, by) - MAXD) / cell)); r1 = min(n - 1, int((gr['y1'] - min(ay, by) + MAXD) / cell) + 1)
            if c0 > c1 or r0 > r1: continue
            X, Y = np.meshgrid(gr['x0'] + (np.arange(c0, c1 + 1) + 0.5) * cell, gr['y1'] - (np.arange(r0, r1 + 1) + 0.5) * cell)
            dx, dy = bx - ax, by - ay; L2 = dx * dx + dy * dy
            t = np.clip(((X - ax) * dx + (Y - ay) * dy) / L2, 0, 1) if L2 > 0 else 0
            qx = ax + t * dx; qy = ay + t * dy
            d = np.hypot(X - qx, Y - qy).astype(np.float32)
            ox = (qx - X).astype(np.float32); oz = -(qy - Y).astype(np.float32)
            # On the line itself the offset has no direction: point it one step along the segment's normal.
            L = math.sqrt(L2) if L2 > 0 else 1.0
            on = d < 0.15
            ox = np.where(on, -dy / L * 0.125, ox); oz = np.where(on, -dx / L * 0.125, oz)
            sub = dist[r0:r1 + 1, c0:c1 + 1]; csub = cls[r0:r1 + 1, c0:c1 + 1]
            oxs = offx[r0:r1 + 1, c0:c1 + 1]; ozs = offz[r0:r1 + 1, c0:c1 + 1]
            better = d < sub; sub[better] = d[better]; csub[better] = c; oxs[better] = ox[better]; ozs[better] = oz[better]
    Image.fromarray(np.clip(dist * 16, 0, 255).astype(np.uint8)).save(os.path.join(HEIGHTS, f'trails_dist_{name}.png'), optimize=True)
    Image.fromarray(cls).save(os.path.join(HEIGHTS, f'trails_class_{name}.png'), optimize=True)
    # Offsets in eighths of a metre around 128 (range about 16 m either way); blue 255 = no path within 15 m.
    enc = lambda v: np.clip(np.round(v * 8 + 128), 0, 255).astype(np.uint8)
    off = np.stack([enc(offx), enc(offz), np.where(dist >= 15, 255, 0).astype(np.uint8)], -1)
    Image.fromarray(off, 'RGB').save(os.path.join(HEIGHTS, f'trails_off_{name}.png'), optimize=True)

ways = []
for s in segs:
    w = dict(cls=classify(s), kind=s['kind'], height_m=round(s['hmean']) if s['hmean'] else None,
             start=[round(v, 1) for v in s['pts'][0]], end=[round(v, 1) for v in s['pts'][-1]])
    w['why'] = _cw[id(s)][1]
    ways.append(w)
json.dump(ways, open(os.path.join(ROOT, 'data/trails_ways.json'), 'w'), separators=(',', ':'))

# Waymarks every 70 m along the TMB line inside the near box, a step to one side, each with the country it stands in
# (French GR marks and Swiss mountain path marks differ); cairns every 160 m on old high paths above 2,250 m.
border = sorted(json.load(open(os.path.join(ROOT, 'data/trails_border.json')))['line'], key=lambda p: p[1])
def country(x, y):
    """'ch' east of the traced border, 'fr' west of it."""
    bx = float(np.interp(y, [p[1] for p in border], [p[0] for p in border]))
    return 'ch' if x > bx else 'fr'
def along(pts, step, offset=0.0):
    out, acc = [], -offset
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        L = math.hypot(bx - ax, by - ay)
        if L == 0: continue
        t = 0.0
        while acc + (L - t) >= step:
            t += step - acc; acc = 0.0
            out.append((ax + (bx - ax) * t / L, ay + (by - ay) * t / L, (bx - ax) / L, (by - ay) / L))
        acc += L - t
    return out
details = {'waymarks': [], 'cairns': []}
for i, s in enumerate(segs):
    if classify(s) not in (1, 2): continue
    inbox = lambda x, y: -1200 <= x <= 1200 and -1450 <= y <= 950
    if classify(s) == 1:
        for x, y, dx, dy in along(s['pts'], 70.0, offset=(i * 13) % 70):
            if not inbox(x, y): continue
            side = 1 if int(x * 7 + y * 3) % 2 else -1
            details['waymarks'].append([round(x + dy * side * 1.4, 1), round(y - dx * side * 1.4, 1), country(x, y)])
    if (s['hmean'] or 0) >= 2250:
        for x, y, dx, dy in along(s['pts'], 160.0, offset=(i * 37) % 160):
            if not inbox(x, y): continue
            details['cairns'].append([round(x - dy * 1.8, 1), round(y + dx * 1.8, 1)])
json.dump(details, open(os.path.join(ROOT, 'data/trail_details.json'), 'w'), separators=(',', ':'))
import collections
print(collections.Counter(w['cls'] for w in ways))
print('ways', len(ways), 'waymarks', len(details['waymarks']), 'cairns', len(details['cairns']))
