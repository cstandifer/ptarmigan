# Repaints the ground photo where today's tracks, paths, pads and buildings were painted out, so it reads as turf
# (thread "Build trails that grow over time", 2026-12-12). Caitlin: "there are open patches of grass where the trail
# eventually is (from satelite images). I'd like our own grass to cover that". Close up the grass blades already
# cover those patches; from further away the flat olive paint showed (tracks were painted out 24 m wide). The trails
# themselves are drawn on top by year (web/src/trails.js).
#
# Run from the repo root:  python3 data/scripts/refill_painted_ground.py
# Needs numpy, scipy and Pillow. Rewrites world/exports/terrain.glb in place (near and core ground pictures only;
# keeps a copy of the old file as world/exports/terrain.before-refill.glb, which is not committed).
# In:  the near picture (2,500 m, 8192 px) and core picture (8,000 m, 4096 px) inside terrain.glb;
#      world/exports/terrain_heights/changes_near_1m.u8 (value 1 = human feature painted out);
#      world/source/terrain/layers/human_features_today.geojson (for the core picture, drawn with each feature's
#      painted width, buffer_m).
# How: inside the painted areas the colour comes from the nearest unpainted ground, smoothed over a few metres
# (a guess of the turf there, not a measurement), plus fine texture borrowed from unpainted ground a few tens of
# metres away so it does not read as flat paint.
import io, json, os, shutil, struct
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None
ROOT = os.getcwd()
GLB = os.path.join(ROOT, 'world/exports/terrain.glb')


def read_glb(path):
    b = open(path, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]
    js = json.loads(b[20:20 + jl])
    o = 20 + jl
    bl = struct.unpack('<I', b[o:o + 4])[0]
    return js, bytearray(b[o + 8:o + 8 + bl])


def write_glb(path, js, views):
    """views: list of bytes, one per bufferView, in order."""
    out = bytearray()
    for i, v in enumerate(views):
        while len(out) % 4: out.append(0)
        js['bufferViews'][i]['byteOffset'] = len(out)
        js['bufferViews'][i]['byteLength'] = len(v)
        out += v
    while len(out) % 4: out.append(0)
    js['buffers'][0]['byteLength'] = len(out)
    jb = json.dumps(js, separators=(',', ':')).encode()
    while len(jb) % 4: jb += b' '
    total = 12 + 8 + len(jb) + 8 + len(out)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, total))
        f.write(struct.pack('<I4s', len(jb), b'JSON')); f.write(jb)
        f.write(struct.pack('<I4s', len(out), b'BIN\x00')); f.write(out)


def refill(img, mask, px_m):
    """img: HxWx3 uint8, mask: HxW bool (True = painted). px_m: metres a pixel."""
    H, W = mask.shape
    # Low-pass turf colour: nearest unpainted pixel, on a 4x smaller grid, then smoothed over about 3 m.
    k = 4
    small = np.asarray(Image.fromarray(img).resize((W // k, H // k), Image.BILINEAR)).astype(np.float32)
    msmall = np.asarray(Image.fromarray(mask.astype(np.uint8) * 255).resize((W // k, H // k), Image.BILINEAR)) > 20
    # Snow and bare rock (very bright) are not turf: never take the colour from them.
    bright = small.mean(-1) > 175
    _, (iy, ix) = ndimage.distance_transform_edt(msmall | bright, return_indices=True)
    near = small[iy, ix]
    sig = max(1.0, 3.0 / (px_m * k))
    low = np.stack([ndimage.gaussian_filter(near[..., c], sig) for c in range(3)], -1)
    low = np.asarray(Image.fromarray(np.clip(low, 0, 255).astype(np.uint8)).resize((W, H), Image.BILINEAR)).astype(np.float32)
    # Fine texture: the high-pass of unpainted ground, borrowed from a few tens of metres away.
    blur = np.asarray(Image.fromarray(img).filter(ImageFilter.GaussianBlur(radius=max(1.0, 2.5 / px_m)))).astype(np.float32)
    hp = img.astype(np.float32) - blur
    detail = np.zeros_like(hp); got = np.zeros(mask.shape, bool)
    for dx, dy in [(37, 11), (-29, 23), (13, -41), (-47, -17), (61, -7), (-11, 67), (83, 53), (-71, -59)]:
        sx, sy = int(round(dx / px_m)), int(round(dy / px_m))
        src_ok = np.roll(np.roll(~mask & (img.mean(-1) < 175), sy, 0), sx, 1)
        take = mask & ~got & src_ok
        if take.any():
            sh = np.roll(np.roll(hp, sy, 0), sx, 1)
            detail[take] = sh[take]; got |= take
    fill = np.clip(low + detail * 0.9, 0, 255)
    # Feather the edge over about a metre so no seam shows.
    alpha = ndimage.gaussian_filter(mask.astype(np.float32), max(0.6, 0.8 / px_m))[..., None]
    alpha = np.clip(alpha * 1.6, 0, 1) * (ndimage.binary_dilation(mask, iterations=max(1, int(1.5 / px_m)))[..., None])
    return np.clip(img * (1 - alpha) + fill * alpha, 0, 255).astype(np.uint8)


# Always start from the picture as it was before this script first ran.
backup = os.path.join(ROOT, 'world/exports/terrain.before-refill.glb')
if not os.path.exists(backup): shutil.copy(GLB, backup)
js, binb = read_glb(backup)
views = [bytes(binb[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]) for v in js['bufferViews']]
byname = {im['name']: im for im in js['images']}

# Near picture: 2,500 m square, x -1250..1250, north 1000..-1500 (row 0 = north). Mask: the 1 m changes grid.
im = byname['near_tex']
img = np.asarray(Image.open(io.BytesIO(views[im['bufferView']])).convert('RGB'))
N = img.shape[0]
ch = np.fromfile(os.path.join(ROOT, 'world/exports/terrain_heights/changes_near_1m.u8'), np.uint8).reshape(2500, 2500)
mask = np.asarray(Image.fromarray((ch == 1).astype(np.uint8) * 255).resize((N, N), Image.NEAREST)) > 0
mask = ndimage.binary_dilation(mask, iterations=2)
out = refill(img, mask, 2500 / N)
buf = io.BytesIO(); Image.fromarray(out).save(buf, 'JPEG', quality=88); views[im['bufferView']] = buf.getvalue()
print('near', N, round(mask.mean() * 100, 1), '% repainted')
del img, out, mask

# Core picture: 8,000 m square, x -4000..4000, north 2000..-6000. Mask drawn from the features and their widths.
im = byname['core_tex']
img = np.asarray(Image.open(io.BytesIO(views[im['bufferView']])).convert('RGB'))
C = img.shape[0]; s = C / 8000.0
mimg = Image.new('L', (C, C), 0); d = ImageDraw.Draw(mimg)
P = lambda x, y: ((x + 4000) * s, (2000 - y) * s)
for f in json.load(open(os.path.join(ROOT, 'world/source/terrain/layers/human_features_today.geojson')))['features']:
    b = f['properties']['buffer_m']; g = f['geometry']
    if b <= 0: continue
    if g['type'] == 'LineString':
        pts = [P(x, y) for x, y in g['coordinates']]
        d.line(pts, fill=255, width=max(1, int(round(2 * b * s))), joint='curve')
        for x, y in pts: d.ellipse([x - b * s, y - b * s, x + b * s, y + b * s], fill=255)
    elif g['type'] == 'Polygon':
        ring = [P(x, y) for x, y in g['coordinates'][0]]
        d.polygon(ring, fill=255); d.line(ring + ring[:1], fill=255, width=max(1, int(round(2 * b * s))))
    elif g['type'] == 'Point':
        x, y = P(*g['coordinates']); d.ellipse([x - b * s, y - b * s, x + b * s, y + b * s], fill=255)
mask = ndimage.binary_dilation(np.asarray(mimg) > 0, iterations=1)
out = refill(img, mask, 8000 / C)
buf = io.BytesIO(); Image.fromarray(out).save(buf, 'JPEG', quality=90); views[im['bufferView']] = buf.getvalue()
print('core', C, round(mask.mean() * 100, 1), '% repainted')

write_glb(GLB, js, views)
print('wrote', GLB, os.path.getsize(GLB))
