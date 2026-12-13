# Builds the French pavilion at the Col de Balme: a summer-only wooden inn on the French side,
# in use 1850-1860, a ruin 1861-1863 (see data/year-layers.json french_pavilion).
# What the sources give: built of wood ("en bois", lease 1840), a red roof (Dumas 1832, via S112),
# "la batisse de bois devient ruine" 1861 (blog, S113), still listed by Baedeker 1863 (S411).
# Everything else is a DESIGN GUESS modelled on mid-1800s Savoy alpine chalets: rubble stone base,
# walls of stacked horizontal planks with crossed corner ends, vertical boards in the gables, a shallow
# gable roof (22 deg) with deep overhangs on purlins, red-painted roof boards, small shuttered windows,
# a stone chimney, a bench by the door. Size from the footprint guess in year-layers.json (10 x 7 m, ~5 m tall).
#
# Frame: +x east, +y north, z up, origin = middle of the block at ground level (same as the refuge and inn).
# Collections: Pav_Common (stone base, chimney, steps, dark core), Pav_Look_inuse, Pav_Look_ruin.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix

L, W = 10.0, 7.0
BASE_TOP = 0.8              # top of the stone base = floor of the timber storey
EAVE = 3.2                  # top of the timber walls
PITCH = math.radians(22)
RIDGE = EAVE + (W / 2) * math.tan(PITCH)
OH_E, OH_G = 0.75, 0.85     # eave and gable overhangs
PLANK = 0.22                # height of one wall plank
T = 0.12                    # wall plank thickness
M = bpy.data.materials

def mat_copy(src, name, lo, hi, rough=None):
    m = M.get(name) or M[src].copy(); m.name = name
    for n in m.node_tree.nodes:
        if n.type == 'VALTORGB':
            n.color_ramp.elements[0].color = (*lo, 1); n.color_ramp.elements[-1].color = (*hi, 1)
        if n.type == 'BSDF_PRINCIPLED' and rough is not None: n.inputs['Roughness'].default_value = rough
    return m

def grain_mat(name, lo, hi, scale, rough, bump=0.25, dirt=None):
    """Weathered wood: noise stretched along the board (scale = per-axis frequency), dark streaks, bump grain."""
    m = M.get(name)
    if m: M.remove(m)
    m = M.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; Lk = nt.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale
    Lk.new(tc.outputs['Object'], mp.inputs['Vector'])
    n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 1.0; n1.inputs['Detail'].default_value = 8; n1.inputs['Roughness'].default_value = 0.6
    n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 0.08; n2.inputs['Detail'].default_value = 2
    Lk.new(mp.outputs['Vector'], n1.inputs['Vector']); Lk.new(tc.outputs['Object'], n2.inputs['Vector'])
    mx = N.new('ShaderNodeMix'); mx.data_type = 'FLOAT'; mx.inputs['Factor'].default_value = 0.45
    Lk.new(n1.outputs['Fac'], mx.inputs['A']); Lk.new(n2.outputs['Fac'], mx.inputs['B'])
    cr = N.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements
    e[0].position, e[1].position = 0.3, 0.7; e[0].color = (*lo, 1); e[1].color = (*hi, 1)
    Lk.new(mx.outputs['Result'], cr.inputs['Fac']); Lk.new(cr.outputs['Color'], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.01
    Lk.new(n1.outputs['Fac'], bp.inputs['Height']); Lk.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m

def materials():
    # weathered larch: sun-browned on the outside, darker in the grain (colours are a judgement, no photo)
    grain_mat('Wood_pav', (0.055, 0.036, 0.022), (0.15, 0.10, 0.06), (1.2, 1.2, 30), 0.8, 0.3)       # horizontal planks
    grain_mat('Wood_pav_v', (0.06, 0.042, 0.028), (0.16, 0.115, 0.072), (25, 25, 1.2), 0.8, 0.3)      # vertical boards, doors
    grain_mat('Wood_pav_grey', (0.07, 0.06, 0.048), (0.15, 0.13, 0.105), (25, 25, 1.2), 0.85, 0.3)     # shutters, bench
    grain_mat('Roof_red', (0.13, 0.022, 0.014), (0.27, 0.05, 0.03), (1.0, 18, 18), 0.8, 0.2)           # red paint on boards
    grain_mat('Roof_red_faded', (0.13, 0.055, 0.04), (0.25, 0.11, 0.08), (1.0, 18, 18), 0.9, 0.35)
    grain_mat('Pav_stone', (0.05, 0.047, 0.042), (0.13, 0.122, 0.11), (4, 4, 4), 0.9, 0.6)              # step slabs

def scene():
    sc = bpy.context.scene
    for name in ['Pav_Common', 'Pav_Look_inuse', 'Pav_Look_ruin']:
        col = bpy.data.collections.get(name)
        if col:
            for o in list(col.objects): bpy.data.objects.remove(o, do_unlink=True)
        else:
            col = bpy.data.collections.new(name)
        if col.name not in sc.collection.children: sc.collection.children.link(col)
    return sc

def obj(name, bm, col, mats):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(M[m])
    o = bpy.data.objects.new(name, me); bpy.data.collections[col].objects.link(o)
    return o

def hexa(bm, pts, mi):
    """8 points: (x0,y0,z0),(x0,y0,z1),(x0,y1,z0),(x0,y1,z1),(x1,...) order as in box()."""
    vs = [bm.verts.new(p) for p in pts]
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    for f in F:
        try: bm.faces.new([vs[i] for i in f]).material_index = mi
        except ValueError: pass
    return vs

def box(bm, x0, x1, y0, y1, z0, z1, mi=0, xf=None):
    pts = [Vector((x, y, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    if xf: pts = [xf(p) for p in pts]
    return hexa(bm, pts, mi)

# Openings: (wall, centre along wall, bottom z, width, height, kind). South wall faces -y (the mule path side).
OPEN = [('S', -3.1, 1.55, 0.6, 0.72, 'win'), ('S', -1.0, 1.55, 0.6, 0.72, 'win'), ('S', 1.3, BASE_TOP, 0.95, 1.85, 'door'),
        ('S', 3.4, 1.55, 0.6, 0.72, 'win'), ('N', 0.0, 1.6, 0.5, 0.6, 'win'), ('E', 0.0, 1.55, 0.6, 0.72, 'win'),
        ('W', 0.0, 3.55, 0.45, 0.45, 'win')]

def wall_frame(w):
    """(start point of the wall's outer face at z=0, along unit, outward normal, wall length)."""
    if w == 'S': return Vector((-L / 2, -W / 2, 0)), Vector((1, 0, 0)), Vector((0, -1, 0)), L
    if w == 'N': return Vector((L / 2, W / 2, 0)), Vector((-1, 0, 0)), Vector((0, 1, 0)), L
    if w == 'E': return Vector((L / 2, -W / 2, 0)), Vector((0, 1, 0)), Vector((1, 0, 0)), W
    return Vector((-L / 2, W / 2, 0)), Vector((0, -1, 0)), Vector((-1, 0, 0)), W

def slab(bm, p, u, n, a0, a1, z0, z1, d0, d1, mi, z1b=None):
    """Box along wall u from a0..a1, height z0..z1 (z1b = top at a1 for slanted tops), depth d0..d1 outward."""
    pts = []
    for a, zt in ((a0, z1), (a1, z1 if z1b is None else z1b)):
        for d in (d0, d1):
            for z in (z0, zt):
                q = p + u * a + n * d; pts.append(Vector((q.x, q.y, z)))
    return hexa(bm, pts, mi)

def openings_on(w):
    return [(c, z, wd, ht, k) for ww, c, z, wd, ht, k in OPEN if ww == w]

def walls(look):
    """Stacked planks, gaps cut for openings; corner ends cross and stick out (log-chalet corners)."""
    rnd = random.Random(3 if look == 'inuse' else 4)
    bm = bmesh.new(); ruin = look == 'ruin'
    rows = int(round((EAVE - BASE_TOP) / PLANK))
    for w in 'SNEW':
        p, u, n, length = wall_frame(w)
        ops = openings_on(w)
        long = w in 'SN'
        for r in range(rows):
            z0 = BASE_TOP + r * PLANK; z1 = z0 + PLANK - 0.006
            # long walls and end walls sit half a plank apart, as in a real notched log corner
            if not long: z0 += PLANK / 2; z1 += PLANK / 2
            if z1 > EAVE + 0.05: continue
            cuts = []
            for c, oz, wd, ht, k in ops:
                lc = c + length / 2
                if z1 > oz and z0 < oz + ht: cuts.append((lc - wd / 2 - 0.05, lc + wd / 2 + 0.05))
            segs, a = [], -0.18
            for c0, c1 in sorted(cuts):
                segs.append((a, c0)); a = c1
            segs.append((a, length + 0.18))
            off = rnd.uniform(-0.012, 0.012)
            for a0, a1 in segs:
                if a1 - a0 < 0.05: continue
                if ruin and rnd.random() < 0.05 and 0.6 < r < rows - 1: continue   # a few planks gone
                slab(bm, p, u, n, a0, a1, z0, z1, -T + off, off, 0)
        if not long:   # sole plate: closes the half-plank gap under the end walls
            slab(bm, p, u, n, -0.05, length + 0.05, BASE_TOP, BASE_TOP + PLANK / 2, -T, 0.0, 0)
        else:          # top plate: closes the half-plank gap at the top of the long walls
            slab(bm, p, u, n, -0.18, length + 0.18, BASE_TOP + rows * PLANK, EAVE + PLANK / 2, -T, 0.0, 0)
        # gable boards: vertical boards on the east and west ends, up to the roof line
        if not long:
            bw = 0.24
            k = int(length / bw)
            for i in range(k):
                a0 = i * bw; a1 = a0 + bw - 0.012
                def top(a): return EAVE + (W / 2 - abs(a - W / 2)) * math.tan(PITCH)
                if ruin and rnd.random() < 0.12: continue
                cuts = [(c + length / 2, oz, wd, ht) for c, oz, wd, ht, kk in ops if oz > EAVE - 0.1]
                skip = any(a1 > cc - wd / 2 - 0.04 and a0 < cc + wd / 2 + 0.04 for cc, oz, wd, ht in cuts)
                if skip:
                    for cc, oz, wd, ht in cuts:
                        slab(bm, p, u, n, a0, a1, EAVE, oz - 0.04, -0.05, 0.0, 1)
                        slab(bm, p, u, n, a0, a1, oz + ht + 0.04, top(a0), -0.05, 0.0, 1, top(a1))
                    continue
                slab(bm, p, u, n, a0, a1, EAVE, top(a0), -0.05, 0.0, 1, top(a1))
            # cover strip where the gable boards meet the plank wall
            slab(bm, p, u, n, -0.1, length + 0.1, EAVE - 0.06, EAVE + 0.06, 0.0, 0.05, 0)
    obj('Pav_Walls_' + look, bm, 'Pav_Look_' + look, ['Wood_pav', 'Wood_pav_v'])

def core():
    """Dark inner block: shows only through gaps, broken planks and empty openings."""
    bm = bmesh.new()
    box(bm, -L / 2 + T + 0.02, L / 2 - T - 0.02, -W / 2 + T + 0.02, W / 2 - T - 0.02, BASE_TOP, EAVE + 0.02, 0)
    obj('Pav_Core', bm, 'Pav_Common', ['Inn_void'])

def base():
    """Rubble stone base. Runs 2.5 m down so it can show where the game sets the house on a slope."""
    bm = bmesh.new(); box(bm, -L / 2 - 0.06, L / 2 + 0.06, -W / 2 - 0.06, W / 2 + 0.06, -2.5, BASE_TOP, 0)
    obj('Pav_Base', bm, 'Pav_Common', ['Plinth_rubble'])
    # stone steps up to the door
    bm = bmesh.new()
    c = [o for o in OPEN if o[5] == 'door'][0][1]
    rs = random.Random(2)
    for i in range(4):
        j = rs.uniform(-0.06, 0.06)
        box(bm, c - 0.72 + j, c + 0.75 + j, -W / 2 - 0.35 - 0.3 * (3 - i) - rs.uniform(0, 0.05), -W / 2 - 0.05, -1.2, BASE_TOP - 0.2 * (3 - i) - 0.02, 0,
            xf=lambda q, a=rs.uniform(-0.04, 0.04): Matrix.Rotation(a, 3, 'Z') @ (q - Vector((c, -W / 2, 0))) + Vector((c, -W / 2, 0)))
    obj('Pav_Steps', bm, 'Pav_Common', ['Pav_stone'])
    # chimney: rubble stack at the west end, through the north slope, slab cap
    bm = bmesh.new(); cx, cy = -L / 2 + 1.2, 1.0
    box(bm, cx - 0.35, cx + 0.35, cy - 0.35, cy + 0.35, EAVE - 0.5, RIDGE + 0.75, 0)
    box(bm, cx - 0.46, cx + 0.46, cy - 0.46, cy + 0.46, RIDGE + 0.75, RIDGE + 0.83, 1)
    obj('Pav_Chimney', bm, 'Pav_Common', ['Plinth_rubble', 'Pav_stone'])

def openings(look):
    rnd = random.Random(9); ruin = look == 'ruin'
    bm = bmesh.new()
    for w in 'SNEW':
        p, u, n, length = wall_frame(w)
        for idx, (c, z, wd, ht, k) in enumerate(openings_on(w)):
            a = c + length / 2
            # frame
            for a0, a1, z0, z1 in ((a - wd / 2 - 0.07, a - wd / 2, z - 0.07, z + ht + 0.07), (a + wd / 2, a + wd / 2 + 0.07, z - 0.07, z + ht + 0.07),
                                   (a - wd / 2 - 0.07, a + wd / 2 + 0.07, z + ht, z + ht + 0.08), (a - wd / 2 - 0.1, a + wd / 2 + 0.1, z - 0.08, z)):
                slab(bm, p, u, n, a0, a1, z0, z1, -T - 0.02, 0.03, 1)
            if k == 'win':
                if not ruin:      # small panes: glass + a cross bar
                    slab(bm, p, u, n, a - wd / 2, a + wd / 2, z, z + ht, -T + 0.02, -T + 0.04, 2)
                    slab(bm, p, u, n, a - 0.02, a + 0.02, z, z + ht, -T + 0.04, -T + 0.07, 1)
                    slab(bm, p, u, n, a - wd / 2, a + wd / 2, z + ht / 2 - 0.02, z + ht / 2 + 0.02, -T + 0.04, -T + 0.07, 1)
                # shutters: open flat on the wall; ruin: most gone, one hanging off a hinge
                for side in (-1, 1):
                    if ruin and (idx + (side > 0) + len(w)) % 3 != 0: continue
                    a0 = a + wd / 2 + 0.08 if side > 0 else a - wd / 2 - 0.08 - wd / 2
                    if ruin:
                        vs = slab(bm, p, u, n, a0, a0 + wd / 2, z, z + ht, 0.03, 0.06, 3)
                        piv = p + u * (a0 if side > 0 else a0 + wd / 2) + n * 0.05 + Vector((0, 0, z + ht))
                        R = Matrix.Rotation(math.radians(24 * side), 3, n)
                        for v in vs: v.co = R @ (v.co - piv) + piv
                    else:
                        slab(bm, p, u, n, a0, a0 + wd / 2, z, z + ht, 0.03, 0.06, 3)
                        for zz in (z + 0.12, z + ht - 0.18):   # two cross battens
                            slab(bm, p, u, n, a0 + 0.03, a0 + wd / 2 - 0.03, zz, zz + 0.06, 0.06, 0.08, 3)
            else:
                if not ruin:      # plank door, slightly ajar
                    for i in range(5):
                        b0 = a - wd / 2 + i * wd / 5
                        slab(bm, p, u, n, b0 + 0.004, b0 + wd / 5 - 0.004, z, z + ht, -T + 0.01 + 0.008 * (i % 2), -T + 0.06, 4)
                    for zz in (z + 0.25, z + ht - 0.35):
                        slab(bm, p, u, n, a - wd / 2 + 0.05, a + wd / 2 - 0.05, zz, zz + 0.1, -T + 0.06, -T + 0.085, 4)
                else:             # door gone; one board leaning against the wall beside it
                    vs = slab(bm, p, u, n, a + wd / 2 + 0.2, a + wd / 2 + 0.42, 0.0, 1.9, 0.02, 0.05, 4)
                    piv = p + u * (a + wd / 2 + 0.3) + Vector((0, 0, 0.0))
                    R = Matrix.Rotation(math.radians(-14), 3, u)
                    for v in vs: v.co = R @ (v.co - piv) + piv
    obj('Pav_Openings_' + look, bm, 'Pav_Look_' + look, ['Wood_pav', 'Wood_pav_v', 'Glass_dark', 'Wood_pav_grey', 'Wood_pav_v'])

def sag(look, x):
    """Ruin: the ridge dips toward the middle and the west half more (where the roof gave way)."""
    if look != 'ruin': return 0.0
    return -0.32 * math.exp(-((x + 1.2) / 2.6) ** 2)

def roof(look):
    """Purlins on the gable walls, board deck, overlapping red boards in rows, verge boards."""
    rnd = random.Random(21 if look == 'inuse' else 22); ruin = look == 'ruin'
    bm = bmesh.new()
    run = W / 2 + OH_E; slope = run / math.cos(PITCH)
    X0, X1 = -L / 2 - OH_G, L / 2 + OH_G
    def at(s, t, x, up=0.0):
        """Point on slope side s (-1 south, +1 north), t metres up from the eave edge, lifted 'up' off the deck."""
        y = s * (run - t * math.cos(PITCH)); z = EAVE - OH_E * math.tan(PITCH) + t * math.sin(PITCH)
        k = t / slope
        nrm = Vector((0, s * math.sin(PITCH), math.cos(PITCH)))
        return Vector((x, y, z + sag(look, x) * k)) + nrm * up
    # purlins (eave, middle, ridge) running the full length, ends showing past the gables
    for s in (-1, 1):
        for t in (slope * 0.13, slope * 0.55):
            pts = []
            for x in (X0 + 0.05, X1 - 0.05):
                for dy in (-0.09, 0.09):
                    for dz in (-0.2, 0.0):
                        q = at(s, t, x); pts.append(Vector((x, q.y + dy, q.z + dz - 0.02)))
            hexa(bm, pts, 2)
    pts = []
    for x in (X0 + 0.05, X1 - 0.05):
        for dy in (-0.1, 0.1):
            for dz in (-0.24, -0.02):
                pts.append(Vector((x, dy, RIDGE + sag(look, x) + dz)))
    hexa(bm, pts, 2)
    # deck: one board surface each side (Soffit underneath; in the ruin a dark void shows through holes)
    NX = 12
    holes = [(-1, -2.2, 0.35, 2.4, 1.6), (-1, 0.4, 0.55, 1.2, 0.9), (1, -3.0, 0.5, 1.4, 1.0)] if ruin else []
    def in_hole(s, x, k):
        return any(hs == s and abs(x - hx) < hw / 2 and abs(k * slope - hk * slope) < hh / 2 for hs, hx, hk, hw, hh in holes)
    for s in (-1, 1):
        for i in range(NX):
            xa = X0 + (X1 - X0) * i / NX; xb = X0 + (X1 - X0) * (i + 1) / NX
            for j in range(6):
                ka, kb = j / 6, (j + 1) / 6
                if in_hole(s, (xa + xb) / 2, (ka + kb) / 2): continue
                v = [bm.verts.new(at(s, ka * slope, xa)), bm.verts.new(at(s, ka * slope, xb)),
                     bm.verts.new(at(s, kb * slope, xb)), bm.verts.new(at(s, kb * slope, xa))]
                f = bm.faces.new(v if s < 0 else list(reversed(v))); f.material_index = 1
                v2 = [bm.verts.new(q.co - Vector((0, 0, 0.04))) for q in v]
                f = bm.faces.new(list(reversed(v2)) if s < 0 else v2); f.material_index = 1
    nr = int((X1 - X0 - 0.3) / 0.9) + 1
    for i in range(nr):
        xr = X0 + 0.15 + i * (X1 - X0 - 0.3) / (nr - 1)
        for s in (-1, 1):
            pts = []
            for xx in (xr - 0.06, xr + 0.06):
                for tt in (-0.05, slope):
                    for up in (-0.2, -0.04):
                        pts.append(at(s, tt, xx, up))
            hexa(bm, pts, 2)
    # covering: overlapping boards in rows (red paint), each ~0.5-1.1 m wide
    ROW = 0.32
    rows = int(slope / ROW) + 1
    for s in (-1, 1):
        for r in range(rows):
            t0 = r * ROW; t1 = min(t0 + ROW + 0.1, slope + 0.02)
            x = X0 - rnd.uniform(0, 0.3)
            while x < X1:
                w = rnd.uniform(0.5, 1.1); xa, xb = max(x, X0), min(x + w, X1)
                x += w
                if xb - xa < 0.08: continue
                k = (t0 + t1) / 2 / slope
                if in_hole(s, (xa + xb) / 2, k): continue
                if ruin and rnd.random() < 0.10: continue
                lift0 = 0.02 + 0.02 * (r % 2); th = 0.025; tw = rnd.uniform(-0.015, 0.015)
                j0 = rnd.uniform(-0.035, 0.02) if r else 0.0
                if ruin: tw *= 3
                pts = []
                for xx in (xa + 0.006, xb - 0.006):
                    for tt, up in ((t0 + j0, lift0 + 0.03), (t1, lift0)):
                        for dz in (0.0, th):
                            pts.append(at(s, tt, xx, up + dz + tw * (xx - xa)))
                # reorder to box(): x, then y (tt), then z
                hexa(bm, pts, 0)
    # ridge cap boards
    for i in range(int((X1 - X0) / 0.6) + 1):
        xa = X0 + i * 0.6; xb = min(xa + 0.62, X1)
        if ruin and i % 5 == 2: continue
        for s in (-1, 1):
            pts = []
            for xx in (xa, xb):
                for tt in (slope - 0.32, slope + 0.02):
                    for dz in (0.06, 0.09):
                        pts.append(at(s, tt, xx, dz))
            hexa(bm, pts, 0)
    # verge boards on both gables
    for xg in (X0, X1):
        for s in (-1, 1):
            pts = []
            for dx in (-0.03, 0.03):
                for tt in (0.0, slope):
                    for up in (-0.16, 0.08):
                        pts.append(at(s, tt, xg + dx, up))
            hexa(bm, pts, 2)
    obj('Pav_Roof_' + look, bm, 'Pav_Look_' + look, ['Roof_red' if not ruin else 'Roof_red_faded', 'Soffit_wood', 'Wood_pav_v'])

def bench_and_debris(look):
    bm = bmesh.new()
    if look == 'inuse':
        # bench on the south wall, east of the door (a guess: a bench for people coming up the mule path)
        x0 = 2.25; y = -W / 2 - 0.06
        box(bm, x0, x0 + 1.7, y - 0.4, y, 0.42, 0.47, 0)
        for xx in (x0 + 0.15, x0 + 1.45):
            box(bm, xx, xx + 0.1, y - 0.35, y - 0.05, 0.0, 0.42, 0)
    else:
        # fallen roof boards on the ground below the hole (south side)
        rnd = random.Random(5)
        for i in range(7):
            x = rnd.uniform(-3.5, 0.5); y = -W / 2 - rnd.uniform(0.6, 2.2); a = rnd.uniform(-0.6, 0.6)
            R = Matrix.Rotation(a, 3, 'Z'); c = Vector((x, y, 0))
            box(bm, -0.45, 0.45, -0.1, 0.1, -0.02, 0.01, 1, xf=lambda p, R=R, c=c: R @ p + c)
    obj('Pav_Extras_' + look, bm, 'Pav_Look_' + look, ['Wood_pav_grey', 'Roof_red_faded'])

def build():
    sc = scene(); materials()
    base(); core()
    for look in ('inuse', 'ruin'):
        walls(look); openings(look); roof(look); bench_and_debris(look)
    return sc

build()
