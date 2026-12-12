# Builds the second stone inn at the Col de Balme (stood 1864-1945, empty 1946-1959; assumption years,
# see data/year-layers.json second_inn). Shape from the Ferrand photo (before 1926, public domain, S423):
# a long two-storey whitewashed stone block with a low-pitched stone-slab roof, four windows upstairs on
# the south side, three windows and a door downstairs, a chimney at the west end and a low lean-to on the
# east end toward the Hotel Suisse. Size from the Swiss map footprint (about 17 x 9 m). Window positions,
# heights and the roof pitch are read off the photo: GUESSES, not measured.
#
# Run inside refuge.blend (it reuses the refuge materials). Makes a scene "SecondInn" with collections
# Inn_Common, Inn_Look_stone, Inn_Look_empty. Frame: +x east, +y north, z up, origin = middle of the block
# at ground level (same as the refuge).
import bpy, bmesh, math, random
from mathutils import Vector

L, W, EAVE, PITCH = 17.0, 9.0, 5.5, math.radians(22)
RIDGE = EAVE + (W / 2) * math.tan(PITCH)
RECESS = 0.3
M = bpy.data.materials
WALL = 'Render_inn'   # copy of the refuge's peeling render, set to peel less (made in make_wall_material)

def make_wall_material():
    m = M.get(WALL)
    if m is None:
        m = M['Render_grey'].copy(); m.name = WALL
    # the peel mask: stone shows where (noise - 0.035 z) passes this range; higher = less peeled
    rng = m.node_tree.nodes['Map Range.002']
    rng.inputs[1].default_value, rng.inputs[2].default_value = 0.53, 0.56
    # near-black matte for holes in the empty inn's roof (the dark attic seen through missing slabs)
    v = M.get('Inn_void') or M.new('Inn_void'); v.use_nodes = True
    b = v.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (0.012, 0.011, 0.01, 1); b.inputs['Roughness'].default_value = 1.0
    return m

def scene():
    sc = bpy.data.scenes.get('SecondInn') or bpy.data.scenes.new('SecondInn')
    src = bpy.data.scenes['Scene']
    sc.world = src.world
    sc.render.engine = src.render.engine
    for name in ['Inn_Common', 'Inn_Look_stone', 'Inn_Look_empty', 'Inn_Context']:
        col = bpy.data.collections.get(name)
        if col:
            for o in list(col.objects): bpy.data.objects.remove(o, do_unlink=True)
        else:
            col = bpy.data.collections.new(name)
        if col.name not in sc.collection.children: sc.collection.children.link(col)
    return sc

def obj(name, bm, col, mats):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(M[m])
    o = bpy.data.objects.new(name, me); bpy.data.collections[col].objects.link(o)
    return o

def box(bm, x0, x1, y0, y1, z0, z1, mi=0, rot=None, pivot=None):
    vs = [bm.verts.new((x, y, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    if rot is not None:
        ax, ang = rot
        from mathutils import Matrix
        R = Matrix.Rotation(ang, 3, ax); p = Vector(pivot)
        for v in vs: v.co = R @ (v.co - p) + p
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    for f in F:
        face = bm.faces.new([vs[i] for i in f]); face.material_index = mi
    return vs

# Openings: (wall, centre along wall, sill height, width, height, kind). South wall faces -y.
OPEN = [('S', -5.4, 3.4, 0.85, 1.2, 'win'), ('S', -1.8, 3.4, 0.85, 1.2, 'win'), ('S', 1.8, 3.4, 0.85, 1.2, 'win'), ('S', 5.4, 3.4, 0.85, 1.2, 'win'),
        ('S', -5.4, 0.95, 0.85, 1.2, 'win'), ('S', -1.8, 0.95, 0.85, 1.2, 'win'), ('S', 1.6, 0.1, 1.1, 2.1, 'door'), ('S', 5.4, 0.95, 0.85, 1.2, 'win'),
        ('N', -3.6, 3.4, 0.8, 1.1, 'win'), ('N', 3.6, 3.4, 0.8, 1.1, 'win'), ('N', 0.0, 1.0, 0.7, 0.9, 'win'),
        ('W', 0.0, 3.4, 0.8, 1.1, 'win'), ('E', -1.5, 3.4, 0.8, 1.1, 'win')]

def frame(w, c):
    """Wall frame: origin point on the wall face, outward normal, along-wall unit."""
    if w == 'S': return Vector((c, -W / 2, 0)), Vector((0, -1, 0)), Vector((1, 0, 0))
    if w == 'N': return Vector((-c, W / 2, 0)), Vector((0, 1, 0)), Vector((-1, 0, 0))
    if w == 'E': return Vector((L / 2, c, 0)), Vector((1, 0, 0)), Vector((0, 1, 0))
    return Vector((-L / 2, -c, 0)), Vector((-1, 0, 0)), Vector((0, -1, 0))

def quad_box(bm, p, n, u, a0, a1, z0, z1, d0, d1, mi):
    """Box spanning along u from a0..a1, z0..z1, depth along n from d0..d1 (d>0 outward)."""
    pts = []
    for a in (a0, a1):
        for d in (d0, d1):
            for z in (z0, z1):
                q = p + u * a + n * d; pts.append(bm.verts.new((q.x, q.y, z)))
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    for f in F:
        try:
            face = bm.faces.new([pts[i] for i in f]); face.material_index = mi
        except ValueError: pass

def body():
    bm = bmesh.new()
    prof = [(-W / 2, 0), (W / 2, 0), (W / 2, EAVE), (0, RIDGE), (-W / 2, EAVE)]
    a = [bm.verts.new((-L / 2, y, z)) for y, z in prof]
    b = [bm.verts.new((L / 2, y, z)) for y, z in prof]
    bm.faces.new(list(reversed(a))); bm.faces.new(b)
    for i in range(5):
        j = (i + 1) % 5; bm.faces.new([a[i], a[j], b[j], b[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj('Inn_Body', bm, 'Inn_Common', [WALL])
    # cut openings
    cut = bmesh.new()
    for w, c, z, wd, ht, k in OPEN:
        p, n, u = frame(w, c)
        quad_box(cut, p, n, u, -wd / 2, wd / 2, z, z + ht, -RECESS, 0.5, 0)
    bmesh.ops.recalc_face_normals(cut, faces=cut.faces)
    cme = bpy.data.meshes.new('Inn_cut'); cut.to_mesh(cme); cut.free()
    co = bpy.data.objects.new('Inn_cut', cme); bpy.data.collections['Inn_Common'].objects.link(co)
    md = o.modifiers.new('cut', 'BOOLEAN'); md.object = co; md.operation = 'DIFFERENCE'; md.solver = 'EXACT'
    dg = bpy.context.evaluated_depsgraph_get()
    me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); old = o.data; o.data = me2; bpy.data.meshes.remove(old)
    bpy.data.objects.remove(co, do_unlink=True)
    # plinth band
    # plinth runs 3 m down so it can show as a tall stone base where the game puts the inn on a slope
    bm = bmesh.new(); box(bm, -L / 2 - 0.08, L / 2 + 0.08, -W / 2 - 0.08, W / 2 + 0.08, -3.0, 0.5)
    obj('Inn_Plinth', bm, 'Inn_Common', ['Plinth_rubble'])

def openings(look):
    bm = bmesh.new(); rnd = random.Random(7)
    empty = look == 'empty'
    for idx, (w, c, z, wd, ht, k) in enumerate(OPEN):
        p, n, u = frame(w, c)
        if k == 'win':
            # stone sill, frame, glass (dark void when empty and broken)
            quad_box(bm, p, n, u, -wd / 2 - 0.06, wd / 2 + 0.06, z - 0.07, z, -0.05, 0.06, 2)
            if not (empty and idx % 3 == 0):
                quad_box(bm, p, n, u, -wd / 2, wd / 2, z, z + ht, -RECESS + 0.06, -RECESS + 0.1, 1)
                for a0 in (-wd / 2, -0.03, wd / 2 - 0.06):
                    quad_box(bm, p, n, u, a0, a0 + 0.06, z, z + ht, -RECESS + 0.1, -RECESS + 0.16, 3)
                for zz in (z, z + ht / 2 - 0.03, z + ht - 0.06):
                    quad_box(bm, p, n, u, -wd / 2, wd / 2, zz, zz + 0.06, -RECESS + 0.1, -RECESS + 0.16, 3)
            # shutters: open against the wall when in use; when empty some closed, some gone, one hanging
            for side in (-1, 1):
                if empty:
                    st = (idx + side) % 4
                    if st == 0: continue                       # gone
                    if st == 1:                                 # closed, flush in the opening
                        quad_box(bm, p, n, u, 0 if side > 0 else -wd / 2, wd / 2 if side > 0 else 0, z, z + ht, -0.04, 0.0, 4); continue
                a0 = wd / 2 + 0.02 if side > 0 else -wd / 2 - 0.02 - wd / 2
                quad_box(bm, p, n, u, a0, a0 + wd / 2, z - (0.25 if empty and (idx + side) % 4 == 2 else 0), z + ht - (0.25 if empty and (idx + side) % 4 == 2 else 0), 0.01, 0.05, 4)
        else:
            # stone steps down from the door: the game sets the inn on a slope, so the ground here can be 1 m lower
            for i in range(5):
                quad_box(bm, p, n, u, -wd / 2 - 0.15, wd / 2 + 0.15, -1.6, z - 0.18 * i, -0.3, 0.35 + 0.3 * i, 2)
            if empty:   # boarded: three planks across the opening
                for zz in (0.5, 1.1, 1.7):
                    quad_box(bm, p, n, u, -wd / 2 - 0.15, wd / 2 + 0.15, zz, zz + 0.22, 0.0, 0.04, 4)
                quad_box(bm, p, n, u, -wd / 2, wd / 2, z, z + ht, -RECESS + 0.05, -RECESS + 0.1, 5)
            else:
                for i in range(6):
                    a0 = -wd / 2 + i * wd / 6
                    quad_box(bm, p, n, u, a0 + 0.005, a0 + wd / 6 - 0.005, z, z + ht, -RECESS + 0.1 + 0.01 * (i % 2), -RECESS + 0.15, 4)
    obj('Inn_Openings_' + look, bm, 'Inn_Look_' + look, ['Glass_dark', 'Glass_dark', 'Sill', 'Frame_white', 'Wood_grey', 'Inn_void'])

def roof(look):
    """Overlapping stone slabs on battens, both slopes, ends over the gables. Empty: a patch of slabs gone."""
    bm = bmesh.new(); rnd = random.Random(11 if look == 'stone' else 12)
    OH_E, OH_G = 0.5, 0.35
    run = W / 2 + OH_E; slope = run / math.cos(PITCH)
    # deck (dark underlayer, also shows where slabs are missing)
    for s in (-1, 1):
        y0, z0 = s * (W / 2 + OH_E), EAVE - OH_E * math.tan(PITCH)
        v = [bm.verts.new((-L / 2 - OH_G, y0, z0)), bm.verts.new((L / 2 + OH_G, y0, z0)),
             bm.verts.new((L / 2 + OH_G, 0, RIDGE + 0.02)), bm.verts.new((-L / 2 - OH_G, 0, RIDGE + 0.02))]
        f = bm.faces.new(v if s < 0 else list(reversed(v))); f.material_index = 1
        # deck thickness edge at the eave
        e = [bm.verts.new((-L / 2 - OH_G, y0, z0 - 0.12)), bm.verts.new((L / 2 + OH_G, y0, z0 - 0.12))]
        f = bm.faces.new([v[0], v[1], e[1], e[0]] if s > 0 else [v[1], v[0], e[0], e[1]]); f.material_index = 1
    holes = []
    if look == 'empty':
        holes = [(-3.5, -1, 2.0, 1.6), (4.5, 1, 1.4, 1.1), (6.8, -1, 0.9, 0.8)]
    rows = int(slope / 0.36) + 1
    for s in (-1, 1):
        for r in range(rows):
            t = r * 0.36                   # distance up the slope from the eave
            x = -L / 2 - OH_G + rnd.uniform(0, 0.25) - 0.1
            while x < L / 2 + OH_G - 0.05:
                w = rnd.uniform(0.38, 0.62); h = rnd.uniform(0.42, 0.55); th = rnd.uniform(0.035, 0.06)
                skip = False
                for hx, hs, hw, hh in holes:
                    if hs == s and abs(x + w / 2 - hx) < hw * 0.9 and abs(t - slope * 0.45) < hh * rnd.uniform(0.7, 1.1): skip = True
                if look == 'empty' and rnd.random() < 0.04: skip = True
                if not skip:
                    yy = s * (W / 2 + OH_E - t * math.cos(PITCH)); zz = EAVE - OH_E * math.tan(PITCH) + t * math.sin(PITCH)
                    y_end = s * (W / 2 + OH_E - min(t + h, slope) * math.cos(PITCH))
                    # build the slab as a sloped box: bottom corners at (x, yy, zz), lifted by th
                    tilt = rnd.uniform(-0.04, 0.04)
                    xs = (x, min(x + w, L / 2 + OH_G))
                    hgt = min(h, slope - t)
                    ys = (yy, yy - s * hgt * math.cos(PITCH)); zs = (zz, zz + hgt * math.sin(PITCH))
                    lift = 0.02 + th + (r % 2) * 0.005
                    vv = []
                    for xi in xs:
                        for k in (0, 1):
                            for up in (0, lift):
                                vv.append(bm.verts.new((xi, ys[k] + s * up * math.sin(PITCH) * 0.0, zs[k] + up + tilt * (xi - x))))
                    F = [(0, 2, 6, 4), (1, 5, 7, 3), (0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6)]
                    for fi in F:
                        try:
                            fc = bm.faces.new([vv[i] for i in fi]); fc.material_index = 0
                        except ValueError: pass
                x += w + rnd.uniform(-0.04, 0.0)
    # ridge slabs
    for i in range(int((L + 2 * OH_G) / 0.5)):
        x = -L / 2 - OH_G + i * 0.5
        if look == 'empty' and i % 7 == 3: continue
        box(bm, x, x + 0.52, -0.28, 0.28, RIDGE + 0.04, RIDGE + 0.12, 0)
    # gable verge boards and soffit under the eaves
    for s in (-1, 1):
        box(bm, -L / 2 - OH_G, L / 2 + OH_G, s * (W / 2) - 0.02, s * (W / 2 + OH_E) , EAVE - OH_E * math.tan(PITCH) - 0.14, EAVE - OH_E * math.tan(PITCH) - 0.12, 2)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj('Inn_Roof_' + look, bm, 'Inn_Look_' + look, ['Roof_slabs', 'Inn_void' if look == 'empty' else 'Soffit_wood', 'Soffit_wood'])

LEAN = (L / 2, L / 2 + 3.2, -W / 2 + 0.6, W / 2 - 1.5)

def chimney_leanto():
    bm = bmesh.new()
    cx = -L / 2 + 1.4
    box(bm, cx - 0.4, cx + 0.4, 0.6, 1.4, RIDGE - 1.2, RIDGE + 1.0, 0)
    box(bm, cx - 0.5, cx + 0.5, 0.5, 1.5, RIDGE + 1.0, RIDGE + 1.1, 1)
    obj('Inn_Chimney', bm, 'Inn_Common', ['Chimney_render', 'Sill'])
    # low lean-to on the east end, toward the Hotel Suisse (seen in the photo between the two buildings)
    x0, x1, y0, y1 = LEAN
    bm = bmesh.new()
    box(bm, x0, x1, y0, y1, -3.0, 2.3, 0)
    obj('Inn_LeanTo', bm, 'Inn_Common', ['Stone_1864'])

def leanto_roof(look):
    x0, x1, y0, y1 = LEAN
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in [(x0, y0 - 0.3, 3.4), (x1 + 0.3, y0 - 0.3, 2.3), (x1 + 0.3, y1 + 0.3, 2.3), (x0, y1 + 0.3, 3.4)]]
    bm.faces.new(v)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.1)
    # triangle infill between the lean-to wall top and its roof, both sides
    for yy in (y0, y1):
        t = [bm.verts.new(p) for p in [(x0, yy, 2.3), (x1, yy, 2.3), (x0, yy, 3.4 - 0.05)]]
        bm.faces.new(t)
    o = obj('Inn_LeanTo_roof_' + look, bm, 'Inn_Look_' + look, ['Roof_slabs'])
    return o

def build():
    sc = scene()
    make_wall_material()
    body(); chimney_leanto()
    for look in ('stone', 'empty'):
        openings(look); roof(look); leanto_roof(look)
    return sc

if __name__ == '__main__' or True:
    built = build()
