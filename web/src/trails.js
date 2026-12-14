// Paths, tracks and worn ground that grow with the years (thread "Build trails that grow over time", 2026-12-12;
// Caitlin's pick C: ground wear map plus details). Research: research/findings/2026-12-12-trails.md.
//
// Where: every path and track in today's OpenStreetMap data inside the core box (world/source/terrain/layers/
// human_features_today.geojson), plus the worn patch by the refuge. The base ground has all of them painted out
// (option A, 2026-11-29), so before a trail's date our own grass covers it.
// When: each way belongs to a class (data/trails.json). A class says when it starts and how wide its bare tread and
// its trodden edge are in each year. Vehicle tracks up high were dated by measuring them on dated aerial photos
// (swisstopo SWISSIMAGE 1970 to 2023, IGN 1952 to 2023); foot paths and valley lanes are labelled assumptions.
// How: four small greyscale maps hold, for every ground square, the distance to the nearest trail centre line and
// that trail's class. The ground shader (terrain.js) paints dirt where a square is inside the class's tread for the
// year; the grass and flowers (ground-detail.js) step aside there. Edges wander with noise, so nothing is ruled.
import * as THREE from 'three';

export const MAX_CLASSES = 16;
// Bump when the trail maps in world/exports/terrain_heights are rebuilt, so browsers fetch the new ones.
const TRAIL_MAPS_VERSION = '2026-12-12c';

// Shared by the ground and the grass: filled once the maps load. params: one vec4 per class for the current year:
// x = half width of bare tread (m), y = half width of trodden edge (m), z = freshness (1 raw soil, 0 grey gravel),
// w = twin ruts (1: two wheel ruts with grass down the middle, as on a little-used track; 0: one bare tread). A class with x = y = 0 is not there yet: our grass covers it.
// The atlas: near maps at the left (1 m squares), core maps beside them (4 m squares), forest years under the core.
const NEAR_N = 2500, CORE_N = 2000, FOREST_N = 400;
const ATLAS_W = NEAR_N + CORE_N, ATLAS_H = NEAR_N;
export const trailUniforms = {
  // One picture holds every trail map (see buildAtlas below). The ground shader already uses 14 pictures and many
  // graphics cards allow 16 in all; with five separate trail pictures the near ground did not draw at all on those
  // cards (Caitlin's Mac, 2026-12-14).
  trailAtlas: { value: null },
  trailOn: { value: 0 },
  trailYear: { value: 2000 },
  trailForestOn: { value: 0 },
  trailParams: { value: Array.from({ length: MAX_CLASSES }, () => new THREE.Vector4()) },
};

// GLSL shared by the ground and the grass. trailAt(g, px) returns vec4(bare 0..1, trodden 0..1, freshness, rim 0..1)
// at a ground point; px is how many metres one screen pixel covers there (0 in the grass vertex shader). A tread
// narrower than a pixel is drawn one pixel wide and a little fainter, so far paths still read as a pale line, as real
// ones do (Caitlin's TMB photos, 2026-12-12). It carries its own small hash noise, so the grass shader can use it.
export const TRAIL_GLSL = `
uniform sampler2D trailAtlas;
// One square of the atlas, by its pixel position (nearest filter, so squares never bleed into each other).
vec4 trTex(vec2 p) { return texture2D(trailAtlas, (p + 0.5) / vec2(${ATLAS_W}.0, ${ATLAS_H}.0)); }
uniform float trailOn;
uniform float trailYear;
uniform float trailForestOn;
uniform vec4 trailParams[${MAX_CLASSES}];
float trHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float trNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(trHash(i), trHash(i + vec2(1.0, 0.0)), u.x), mix(trHash(i + vec2(0.0, 1.0)), trHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
// One class's look at distance d. Split out so the class can be blended across the edge between two classes.
// Which kind of path the nearest line is (set by trailAt): 1 on a vehicle track, 1 on worn ground round the refuge.
float trTrack = 0.0;
float trApron = 0.0;
vec4 trailOne(int ci, float d, vec2 g, float px) {
  if (ci <= 0 || ci >= ${MAX_CLASSES}) return vec4(0.0);
  vec4 p = trailParams[0];
  for (int i = 1; i < ${MAX_CLASSES}; i++) { if (i == ci) p = trailParams[i]; }
  if (p.y <= 0.0) return vec4(0.0);
  // Wandering edges: the tread narrows and widens a little along its length, and frays at the rim.
  // Slow noise for the width (no gaps along a narrow path), quick noise only for the frayed rim.
  float n = trNoise(g * 0.07) * 0.7 + trNoise(g * 0.31) * 0.3;
  float rim = trNoise(g * 2.3) - 0.5;
  float bareW = p.x * (0.8 + 0.4 * n) + rim * 0.25 * p.x;
  float edgeW = p.y * (0.85 + 0.3 * n) + rim * 0.3;
  // Seen from far, keep the tread at least about a pixel wide, and let it fade a little instead of vanishing. Never
  // under 0.45 m: the distance map has 1 m squares, so a thinner line would break into dashes.
  float visW = max(max(bareW, px * 0.9), 0.45);
  float ink = sqrt(clamp(bareW / max(visW, 1e-4), 0.0, 1.0));
  float bare = p.x > 0.0 ? (1.0 - smoothstep(visW * 0.6, visW + 0.08 + px * 0.5, d)) * ink : 0.0;
  // Twin ruts: grass back down the middle of a little-used track.
  bare *= 1.0 - p.w * (1.0 - smoothstep(bareW * 0.16, bareW * 0.36, d)) * step(0.6, bareW);
  // The worn lip just outside the tread (darker, where the turf is cut).
  float lip = p.x > 0.0 ? smoothstep(visW * 0.75, visW + 0.05, d) * (1.0 - smoothstep(visW + 0.05, visW + 0.3 + px, d)) * ink : 0.0;
  float trod = 1.0 - smoothstep(edgeW * 0.55, edgeW + 0.25, d);
  return vec4(bare, trod, p.z, lip);
}
// The four nearest squares of a map, each with its own class and its own distance across its line: the square holds
// the offset to its nearest point on the line (trails_off_*.png), and the distance is measured across the line there,
// which stays exact between squares. Blended by position, so class edges are smooth (no saw-tooth where an apron meets
// a track) and narrow paths keep their width on the 4 m map (2026-12-12).
float trTap(vec4 e, vec2 centre, vec2 g, float reach) {
  if (e.b > 0.5) return 99.0; // no path within 15 m
  vec2 o = (e.rg * 255.0 - 128.0) / 8.0;
  vec2 q = centre + o;
  vec2 n = o / max(length(o), 1e-4);
  // Across the line; never more than a little past where the square's own nearest point is (so lines end).
  return max(abs(dot(g - q, n)), length(g - q) - reach);
}
// base is where the map sits in the atlas (its top-left pixel); each atlas pixel holds the offset (red, green), the
// "no path near" flag (blue) and the class (alpha).
vec4 trailBlend(vec2 base, vec2 uv, float size, vec2 origin, float cell, vec2 g, float px) {
  vec2 t = uv * size - 0.5;
  vec2 i0 = clamp(floor(t), vec2(0.0), vec2(size - 2.0));
  vec2 f = clamp(t - i0, 0.0, 1.0);
  vec2 c0 = origin + (i0 + 0.5) * cell;
  float reach = 1.45 * cell + 0.3;
  vec4 e00 = trTex(base + i0), e10 = trTex(base + i0 + vec2(1.0, 0.0));
  vec4 e01 = trTex(base + i0 + vec2(0.0, 1.0)), e11 = trTex(base + i0 + vec2(1.0, 1.0));
  int k00 = int(e00.a * 255.0 + 0.5);
  int k10 = int(e10.a * 255.0 + 0.5);
  int k01 = int(e01.a * 255.0 + 0.5);
  int k11 = int(e11.a * 255.0 + 0.5);
  if (k00 == 0 && k10 == 0 && k01 == 0 && k11 == 0) return vec4(0.0);
  float d00 = trTap(e00, c0, g, reach);
  float d10 = trTap(e10, c0 + vec2(cell, 0.0), g, reach);
  float d01 = trTap(e01, c0 + vec2(0.0, cell), g, reach);
  float d11 = trTap(e11, c0 + vec2(cell, cell), g, reach);
  int kn = k00; float dn = d00;
  if (d10 < dn) { dn = d10; kn = k10; }
  if (d01 < dn) { dn = d01; kn = k01; }
  if (d11 < dn) { dn = d11; kn = k11; }
  trTrack = (kn == 3 || kn == 4 || kn == 5 || kn == 6 || kn == 8) ? 1.0 : 0.0;
  trApron = (kn == 10 || kn == 11) ? 1.0 : 0.0;
  return mix(mix(trailOne(k00, d00, g, px), trailOne(k10, d10, g, px), f.x),
             mix(trailOne(k01, d01, g, px), trailOne(k11, d11, g, px), f.x), f.y);
}
vec4 trailAt(vec2 g, float px) {
  trTrack = 0.0; trApron = 0.0;
  if (trailOn < 0.5) return vec4(0.0);
  vec2 nuv = (g + vec2(1250.0, 1000.0)) / 2500.0;
  vec2 cuv = (g + vec2(4000.0, 2000.0)) / 8000.0;
  if (all(greaterThan(nuv, vec2(0.0))) && all(lessThan(nuv, vec2(1.0)))) {
    return trailBlend(vec2(0.0, 0.0), nuv, ${NEAR_N}.0, vec2(-1250.0, -1000.0), 1.0, g, px);
  } else if (all(greaterThan(cuv, vec2(0.0))) && all(lessThan(cuv, vec2(1.0)))) {
    return trailBlend(vec2(${NEAR_N}.0, 0.0), cuv, ${CORE_N}.0, vec2(-4000.0, -2000.0), 4.0, g, px);
  }
  return vec4(0.0);
}
// Is this 20 m square forest this year? (0 to 1; the forest years sit in their own corner of the atlas.)
float trForestAt(vec2 i) {
  vec2 fy = trTex(vec2(${NEAR_N}.0, ${CORE_N}.0) + i).rg * 250.0 + 1850.0;
  return smoothstep(fy.x - 8.0, fy.x + 8.0, trailYear) * (1.0 - smoothstep(fy.y - 8.0, fy.y + 8.0, trailYear));
}
// The colour of a path's surface (linear), from Caitlin's TMB photos (2026-12-13, measured: worn tread sRGB about
// 74-107 / 72-97 / 48-71, a warm olive-brown; darker brown fresh soil and hut aprons; tan with rust and ochre among
// rocks; pale gravel only in sun on wide treads). Patches, not stripes: soil, worn tread, tan and pale gravel mixed
// by slow noise, with grit, small stones and dark wet spots. fresh: how new the soil is (trailParams z).
// Before about 1950 the paths are mostly dark soil and turf; the worn olive-brown and the stones grow with use.
vec3 trailSurface(vec2 g, float fresh, float px) {
  // Albedos are set brighter than the photo values: in the game's light our grass shows about 25% brighter and much
  // bluer than in her photos, and her tread is about 1.3 times as bright as her grass (calibrated 2026-12-13).
  vec3 worn  = vec3(0.470, 0.288, 0.113);  // shows like her worn olive-brown tread
  vec3 soil  = vec3(0.230, 0.135, 0.060);  // dark soil, fresh or wet, hut aprons
  vec3 tan   = vec3(0.590, 0.375, 0.152);  // dry tan dust among the stones
  vec3 rust  = vec3(0.480, 0.230, 0.080);  // rust and ochre stains (6275)
  vec3 grav  = vec3(0.610, 0.478, 0.292);  // pale gravel, tracks and sunny tread
  float use = smoothstep(1880.0, 2000.0, trailYear);
  float big = trNoise(g * 0.23), mid = trNoise(g * 0.9 + 17.0), small = trNoise(g * 3.1 + 5.0);
  vec3 c = mix(soil, worn, 0.35 + 0.65 * use);
  c = mix(c, soil, smoothstep(0.5, 0.1, big) * 0.55);                    // dark soil patches
  c = mix(c, tan, smoothstep(0.55, 0.9, big) * (0.4 + 0.4 * use));        // dry tan patches
  c = mix(c, rust, smoothstep(0.72, 0.95, mid) * 0.55 * (1.0 - trTrack));  // rust and ochre stains
  vec3 trackCol = vec3(0.480, 0.345, 0.175); // packed warm tan gravel of a vehicle track (between her 6256 and 6289)
  c = mix(c, trackCol, trTrack * (0.5 + 0.3 * mid));
  c = mix(c, grav, smoothstep(0.8, 0.97, trNoise(g * 0.5 + 3.0)) * 0.6 * use * (1.0 - trApron)); // pale sunny patches
  c = mix(c, soil, trApron * 0.45);                                       // hut apron: trampled dark ground
  c = mix(c, soil * 1.1, fresh * 0.6);                                    // freshly dug
  float wet = smoothstep(0.86, 0.96, trNoise(g * 0.6 + 41.0)) * (0.4 + 0.6 * trTrack);
  c *= 1.0 - wet * 0.35;                                                   // damp hollows, ruts
  // Fine patterns use the position wrapped every 64 m: far from the pass the plain numbers get too big for the
  // noise and it smears into streaks.
  vec2 gf = mod(g, 64.0);
  float grit = trNoise(gf * 9.0) * 0.5 + trNoise(gf * 31.0) * 0.3 + trHash(floor(gf * 70.0)) * 0.2;
  c *= 0.84 + 0.32 * grit;
  // Small stones: pale beige and a few dark ones.
  float pebble = step(0.8, trNoise(gf * 11.0)) * step(0.45, trNoise(gf * 31.0));
  c = mix(c, vec3(0.60, 0.49, 0.32) * (0.8 + 0.4 * small), pebble * (0.3 + 0.4 * use));
  c = mix(c, soil * 0.7, step(0.9, trNoise(gf * 8.7 + 9.0)) * 0.5);
  // In the forest (vegetation.js forestYearsTexture, this year): a dark warm brown, damp and shaded, with rusty needle
  // litter in fine streaks and few pale stones (Caitlin 2026-12-13: "In the forest it's a dark warm, lovely brown.
  // You can smell the pine needles").
  if (trailForestOn > 0.5) {
    // The four nearest 20 m squares of the forest years, each judged for this year, then blended (soft edges).
    vec2 ft = (g + vec2(4000.0, 2000.0)) / 20.0 - 0.5;
    vec2 fi = clamp(floor(ft), vec2(0.0), vec2(${FOREST_N - 2}.0));
    vec2 ff = clamp(ft - fi, 0.0, 1.0);
    float inForest = mix(mix(trForestAt(fi), trForestAt(fi + vec2(1.0, 0.0)), ff.x),
                         mix(trForestAt(fi + vec2(0.0, 1.0)), trForestAt(fi + vec2(1.0, 1.0)), ff.x), ff.y);
    if (inForest > 0.0) {
      vec3 duff = vec3(0.300, 0.125, 0.045) * (0.8 + 0.4 * mid) * (0.85 + 0.3 * grit);
      // Needle litter: short thin rusty needles lying every way (three turned layers), thicker in drifts; from
      // further off they blur into a rusty cast.
      float needles = 0.0;
      for (int k = 0; k < 3; k++) {
        float a = 0.35 + 1.05 * float(k);
        vec2 nq = vec2(gf.x * cos(a) - gf.y * sin(a), gf.x * sin(a) + gf.y * cos(a)) + 7.3 * float(k);
        needles = max(needles, smoothstep(0.7, 0.8, trNoise(nq * vec2(150.0, 20.0))));
      }
      needles = mix(needles, 0.3, smoothstep(0.006, 0.03, px)) * (0.45 + 1.1 * big);
      duff = mix(duff, vec3(0.52, 0.215, 0.06) * (0.8 + 0.4 * small), clamp(needles, 0.0, 1.0) * 0.7);
      duff = mix(duff, c, pebble * 0.3);
      c = mix(c, duff, inForest * (1.0 - 0.25 * trTrack));
    }
  }
  // From far off a path reads paler than it does underfoot (dry dust in the sun; her 6268 and 6285).
  c *= 1.0 + 0.2 * smoothstep(0.15, 1.5, px);
  return c;
}`;

// Width table for one class in one year: linear between its key years, nothing before the first.
// Keys are [year, bare, trodden, freshness, ruts]; ruts may be left out (0).
export function sampleKeys(keys, year) {
  if (!keys.length || year < keys[0][0]) return [0, 0, 0, 0];
  const v = (k) => [k[1], k[2], k[3], k[4] ?? 0];
  for (let i = keys.length - 1; i >= 0; i--) {
    if (year >= keys[i][0]) {
      const a = keys[i], b = keys[i + 1];
      if (!b) return v(a);
      const t = (year - a[0]) / (b[0] - a[0]), va = v(a), vb = v(b);
      return va.map((x, j) => x + (vb[j] - x) * t);
    }
  }
  return [0, 0, 0, 0];
}

// Packs the class and offset maps of both grids into one picture: red and green = offset to the line, blue = "no
// path near", alpha = class. The pictures themselves are read through a canvas (they are fully opaque).
function buildAtlas(classNear, offNear, classCore, offCore) {
  const data = new Uint8Array(ATLAS_W * ATLAS_H * 4);
  const pixels = (img) => {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    return ctx.getImageData(0, 0, img.width, img.height).data;
  };
  const put = (cls, off, n, x0) => {
    if (cls.width !== n || cls.height !== n || off.width !== n || off.height !== n) throw new Error('trail map size is not ' + n);
    const cp = pixels(cls), op = pixels(off);
    for (let y = 0; y < n; y++) {
      let k = (y * ATLAS_W + x0) * 4, j = y * n * 4;
      for (let x = 0; x < n; x++, k += 4, j += 4) {
        data[k] = op[j]; data[k + 1] = op[j + 1]; data[k + 2] = op[j + 2]; data[k + 3] = cp[j];
      }
    }
  };
  put(classNear, offNear, NEAR_N, 0);
  put(classCore, offCore, CORE_N, NEAR_N);
  // Forest corner starts as "never forest" (first year 2100, last year 1850) until setForestYears fills it.
  for (let y = 0; y < FOREST_N; y++) for (let x = 0; x < FOREST_N; x++) data[((CORE_N + y) * ATLAS_W + NEAR_N + x) * 4] = 255;
  const t = new THREE.DataTexture(data, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = false;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

export async function createTrails({ heightsUrl, dataUrl }) {
  const data = await (await fetch(`${dataUrl}?v=${TRAIL_MAPS_VERSION}`)).json();
  const loader = new THREE.TextureLoader();
  const load = (file, linear) => loader.loadAsync(`${heightsUrl}/${file}?v=${TRAIL_MAPS_VERSION}`).then((t) => {
    t.colorSpace = THREE.NoColorSpace;
    t.flipY = false; // row 0 of the picture is the north edge, which is v = 0 here
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.generateMipmaps = false;
    t.minFilter = t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
    t.needsUpdate = true;
    return t;
  });
  let atlas = null;
  let maps = null; // the four maps' pictures, for the stones along the paths (trail-rocks.js)
  try {
    const [dn, cn, dc, cc, on, oc] = await Promise.all([
      load('trails_dist_near_1m.png', true), load('trails_class_near_1m.png', false),
      load('trails_dist_core_4m.png', true), load('trails_class_core_4m.png', false),
      load('trails_off_near_1m.png', false), load('trails_off_core_4m.png', false)]);
    atlas = buildAtlas(cn.image, on.image, cc.image, oc.image);
    trailUniforms.trailAtlas.value = atlas;
    trailUniforms.trailOn.value = 1;
    maps = { distNear: dn.image, classNear: cn.image, distCore: dc.image, classCore: cc.image, offNear: on.image, offCore: oc.image };
  } catch (e) {
    console.warn('No trail maps:', e.message);
  }

  let lastYear = null;
  function update(year) {
    if (year === lastYear) return;
    lastYear = year;
    trailUniforms.trailYear.value = year;
    for (const c of data.classes) {
      const [bare, trod, fresh, ruts] = sampleKeys(c.keys, year);
      trailUniforms.trailParams.value[c.id].set(bare, trod, fresh, ruts);
    }
  }
  // For the HUD or the details: which classes are showing in a year (bare or trodden > 0).
  const showing = (year) => data.classes.filter((c) => sampleKeys(c.keys, year)[1] > 0).map((c) => c.id);
  // vegetation.js forestYearsTexture(), once the forest is placed.
  // The years are copied into the atlas's forest corner (red = first forest year, green = last).
  const setForestYears = (t) => {
    const src = t?.image;
    if (!atlas || !src || src.width !== FOREST_N || src.height !== FOREST_N) { console.warn('Forest years not used for the paths: unexpected size'); return; }
    const out = atlas.image.data;
    for (let y = 0; y < FOREST_N; y++) {
      for (let x = 0; x < FOREST_N; x++) {
        const k = ((CORE_N + y) * ATLAS_W + NEAR_N + x) * 4, j = (y * FOREST_N + x) * 4;
        out[k] = src.data[j]; out[k + 1] = src.data[j + 1];
      }
    }
    atlas.needsUpdate = true;
    trailUniforms.trailForestOn.value = 1;
  };
  return { update, showing, data, maps, setForestYears };
}
