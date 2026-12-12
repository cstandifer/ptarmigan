# Lowers the refuge ridge (Caitlin 12-11: "the roof is maybe too tall ... or too pointed").
# Check against the 2019 photo of the east gable (o_0, CC BY 2.0): roof rise / wall height there is about 0.61;
# the model had 4.0 / 5.7 = 0.70. New ridge 9.2 m (rise 3.5 m, pitch about 34 deg instead of 37.6 deg).
# The IGN building height gave 9.7 m; this is a judgement from the photo, so it is marked as such.
# Run once in refuge.blend (Scene). Roof parts move with the roof plane; gable walls are squeezed;
# the chimney, oculus and attic window move without changing shape.
import bpy

EAVE, HALF = 5.7, 5.2
OLD_RISE, NEW_RISE = 4.0, 3.5
T0, T1 = OLD_RISE / HALF, NEW_RISE / HALF
RIGID = ('Chimney', 'Oculus', 'AtticWin')

def R(y, t): return EAVE + (HALF - abs(y)) * t

def new_z(y, z):
    r0 = R(y, T0)
    if z >= r0 - 0.02:                      # on or above the roof plane
        return z + (R(y, T1) - r0)
    if z > EAVE and r0 > EAVE:              # inside the gable triangle
        return EAVE + (z - EAVE) * (R(y, T1) - EAVE) / (r0 - EAVE)
    return z

def run():
    done = []
    for c in ['Common', 'Look_1864', 'Look_1952', 'Look_2019']:
        for o in bpy.data.collections[c].objects:
            if o.type != 'MESH': continue
            mw = o.matrix_world; inv = mw.inverted()
            ws = [mw @ v.co for v in o.data.vertices]
            if max(w.z for w in ws) <= EAVE - 0.6: continue
            if max(abs(w.x) for w in ws) > 11.2 and min(w.x for w in ws) < -11.2 and o.name.startswith('LeanTo'): continue
            if o.name.startswith(RIGID):
                cy = sum(w.y for w in ws) / len(ws); cz = sum(w.z for w in ws) / len(ws)
                dz = new_z(cy, cz) - cz
                for v, w in zip(o.data.vertices, ws): w.z += dz; v.co = inv @ w
            else:
                for v, w in zip(o.data.vertices, ws):
                    if abs(w.x) > 11.0: continue          # lean-to and sheds beyond the main block
                    w.z = new_z(w.y, w.z); v.co = inv @ w
            o.data.update(); done.append(o.name)
    return done

reshaped = run()
