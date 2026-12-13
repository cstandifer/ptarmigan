# Wings that fold along her sides and lift out on take-off, brake and fold on landing (Caitlin 2026-12-12).
# Run in Blender: opens ptarmigan_game_birds.blend, edits HenRig actions, adds hen_takeoff + hen_land, saves.
import bpy, math
from mathutils import Matrix, Vector, Quaternion
rig = bpy.data.objects['HenRig']
ad = rig.animation_data
for t in ad.nla_tracks: t.mute = True
pb = rig.pose.bones
WING = ['farm.L', 'fhand.L', 'farm.R', 'fhand.R']
GROUND = ['hen_idle', 'hen_walk', 'hen_peck', 'hen_freeze', 'hen_alarm', 'hen_lay', 'hen_settle_nest', 'hen_sit_nest',
          'hen_stand_nest', 'hen_turn_back', 'hen_lead_away']
STOW = dict(out=0.05, down=0.10, out2=0.0, down2=0.10, sx=0.22, sy=0.42)

def clear_pose():
    for b in pb: b.rotation_mode = 'XYZ'; b.rotation_euler = (0, 0, 0); b.scale = (1, 1, 1); b.location = (0, 0, 0)
def use(act, frame):
    ad.action = act; ad.action_slot = act.slots[0]
    bpy.context.scene.frame_set(int(frame)); bpy.context.view_layer.update()
def grab():
    return {b.name: (b.rotation_euler.to_quaternion(), Vector(b.location), Vector(b.scale)) for b in pb}
def sample(name, frame):
    use(bpy.data.actions[name], frame); g = grab(); ad.action = None; return g

def orient(Ydir, Xdir):
    Y = Vector(Ydir).normalized(); X = Vector(Xdir); X = (X - X.dot(Y) * Y).normalized(); Z = X.cross(Y)
    return Matrix((X, Y, Z)).transposed()
def stowed(cfg):
    """Pose of the four wing bones folded back along her flanks, as (quat, loc, scale)."""
    ad.action = None; clear_pose(); bpy.context.view_layer.update()
    out = {}
    for side, s in (('L', 1), ('R', -1)):
        farm, fh = pb['farm.' + side], pb['fhand.' + side]
        D = Matrix.Diagonal((cfg['sx'], cfg['sy'], cfg['sx'], 1))
        m = orient((s * cfg['out'], 1.0, -cfg['down']), (0, 0, s)).to_4x4(); m.translation = farm.head
        farm.matrix = m @ D; bpy.context.view_layer.update()
        m2 = orient((s * cfg['out2'], 1.0, -cfg['down2']), (0, 0, s)).to_4x4(); m2.translation = farm.tail
        fh.matrix = m2 @ D; bpy.context.view_layer.update()
        for b in (farm, fh): out[b.name] = (b.rotation_euler.to_quaternion(), Vector((0, 0, 0)), Vector(b.scale))
    clear_pose(); return out

def mix(A, B, t, bones=None):
    out = dict(A)
    for n in (bones or A.keys()):
        qa, la, sa = A[n]; qb, lb, sb = B[n]
        if qa.dot(qb) < 0: qb = -qb
        out[n] = (qa.slerp(qb, t), la.lerp(lb, t), sa.lerp(sb, t))
    return out
def over(A, B, bones):  # A with B's values for `bones`
    out = dict(A); out.update({n: B[n] for n in bones}); return out
ease = lambda t: t * t * (3 - 2 * t)

def bake(name, keys, nframes):
    """keys: list of (frame, pose); poses between keys eased; keyed every frame."""
    act = bpy.data.actions.get(name)
    if act: bpy.data.actions.remove(act)
    act = bpy.data.actions.new(name); act.use_fake_user = True
    ad.action = act
    prev = {}
    for f in range(1, nframes + 1):
        for i in range(len(keys) - 1):
            if keys[i][0] <= f <= keys[i + 1][0]: break
        (fa, A), (fb, B) = keys[i], keys[i + 1]
        P = mix(A, B, ease((f - fa) / max(1, fb - fa)))
        for n, (q, l, s) in P.items():
            b = pb[n]
            e = q.to_euler('XYZ', prev[n]) if n in prev else q.to_euler('XYZ'); prev[n] = e
            b.rotation_euler = e; b.location = l; b.scale = s
            for path in ('rotation_euler', 'location', 'scale'): b.keyframe_insert(path, frame=f, group=n)
    ad.action = None
    for t in [t for t in ad.nla_tracks if t.name == name]: ad.nla_tracks.remove(t)
    tr = ad.nla_tracks.new(); tr.name = name; tr.strips.new(name, 1, act); tr.mute = True
    return act

# 1) ground clips: wings stowed along the flanks instead of shrunk to a point at the shoulder
ST = stowed(STOW)
for an in GROUND:
    a = bpy.data.actions[an]
    for L in a.layers:
        for strip in L.strips:
            for cb in strip.channelbags:
                for fc in cb.fcurves:
                    for n in WING:
                        if fc.data_path == f'pose.bones["{n}"].scale': val = ST[n][2][fc.array_index]
                        elif fc.data_path == f'pose.bones["{n}"].rotation_euler': val = ST[n][0].to_euler('XYZ')[fc.array_index]
                        else: continue
                        for k in fc.keyframe_points: k.co[1] = val; k.handle_left[1] = val; k.handle_right[1] = val
                    fc.update()

IDLE = over(sample('hen_idle', 1), ST, WING)
FLY_UP = sample('hen_fly', 1)     # wings raised, start of a downstroke
FLY_DN = sample('hen_fly', 4)     # end of the downstroke
GLIDE = sample('hen_glide', 1)
# lifting: wrists raised out from her sides, hand still folded back (half-way between stowed and raised for the arm)
LIFT = over(mix(IDLE, FLY_UP, 0.5), {**mix(ST, FLY_UP, 0.55, ['farm.L', 'farm.R'])}, ['farm.L', 'farm.R'])
LIFT = over(LIFT, {n: (ST[n][0], ST[n][1], ST[n][2].lerp(Vector((1, 1, 1)), 0.5)) for n in ['fhand.L', 'fhand.R']}, ['fhand.L', 'fhand.R'])

# 2) take-off, 0.5 s: lift from the sides, open up, first downstroke, back up into the fly cycle
bake('hen_takeoff', [(1, IDLE), (10, LIFT), (18, FLY_UP), (25, FLY_DN), (30, FLY_UP)], 30)

# 3) landing, 0.75 s: from the glide, two short braking beats with wings forward, touch down, fold back along her sides
def fwd(P, amt, raise_=0.0):  # sweep the arms forward (and up) for braking
    Q = dict(P)
    for n, s in (('farm.L', 1), ('farm.R', -1)):
        q, l, sc = P[n]
        Q[n] = (q @ Quaternion((0, 0, 1), -s * amt) @ Quaternion((1, 0, 0), raise_), l, sc)
    return Q
BRAKE_UP = over(GLIDE, fwd(FLY_UP, 0.35), WING)
BRAKE_DN = over(GLIDE, fwd(mix(FLY_UP, FLY_DN, 0.6), 0.35), WING)
TOUCH = over(mix(GLIDE, IDLE, 0.7), fwd(GLIDE, 0.2, 0.35), WING)
HALF = over(IDLE, mix(GLIDE, ST, 0.55, WING), WING)
bake('hen_land', [(1, GLIDE), (7, BRAKE_UP), (13, BRAKE_DN), (19, BRAKE_UP), (25, TOUCH), (34, HALF), (45, IDLE)], 45)

ad.action = None
for t in ad.nla_tracks: t.mute = False
bpy.ops.wm.save_mainfile()
print('BUILD OK')
