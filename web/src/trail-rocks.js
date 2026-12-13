// Stones, slabs, big rocks, steps and roots along the paths (thread "Build trails that grow over time", 2026-12-12).
// Caitlin: "the trail up to col du balme is very very rocky. lower down in treeline there are lots of roots too";
// "Throw in a mix of big rocks here and there and slab rock among the extra rocky parts" (look: her photo 6275 near
// the Col du Bonhomme, not Balme); "contour to the trail, not to flat".
//
// What is placed, near the bird only (tiles of TILE_M, out to DRAW_M):
// - loose stones, 5 to 30 cm, half sunk in the bare tread. More where the path is rocky, more as the years wear it.
// - slabs: flat pale plates set into the tread on the extra rocky stretches, tilted with the ground.
// - big rocks, 0.4 to 1 m, here and there beside and in the path on the rocky stretches.
// - steps: stones laid across steep foot paths (on the Valais mule paths, slabs set across the path, S431), and
//   drainage bars at a slant on gentler stretches.
// - roots across foot paths where a forest tree stands beside them in the shown year (vegetation.js forestNear).
// Where the stretches are rocky comes from the ground under the path (scree and rock share from the ground types),
// its slope, its height and a slow noise that makes stretches: a look choice [ASSUMPTION], not surveyed. Tracks
// (graded gravel) and the worn aprons get few. Every piece knows the years it shows (the shader hides it otherwise):
// it appears once the path's bare tread reaches it (data/trails.json), plus a delay that is shorter where it is rocky.
// Every stone tilts with the ground under it.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash, noise2 } from './ground-types.js';
import { sampleKeys } from './trails.js';

const TILE_M = 16;
const DRAW_M = 70; // stones fade out from FADE_M to DRAW_M from the bird
const FADE_M = 55;
const BUILD_MS = 3;
const KEEP_TILES = 160;
const FIRST = 1850, LAST = 2100;
const FOOT = new Set([1, 2, 7, 12, 13]);
const TRACK = new Set([3, 4, 5, 6, 8]);
// How rocky each kind of path can get: foot paths fully, tracks (graded, gravel) and worn aprons much less.
const kindRock = (cls) => (FOOT.has(cls) ? 1 : TRACK.has(cls) ? 0.3 : 0.45);

// ---- shapes

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// A broken stone: a ball cut by a few flat planes, gently lumpy. Same idea as the ground's stones (ground-detail.js).
function brokenStone(seed, detail, cuts, flatTop = false) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('normal').deleteAttribute('uv'));
  const r = rng(seed * 7919 + 31);
  const planes = Array.from({ length: cuts }, () => ({ n: new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(), at: 0.45 + 0.35 * r() }));
  if (flatTop) planes.push({ n: new THREE.Vector3(0, 1, 0), at: 0.55 }, { n: new THREE.Vector3(0, -1, 0), at: 0.6 });
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(0.9 + 0.2 * r());
    for (const { n, at } of planes) { const out = v.dot(n) - at; if (out > 0) v.addScaledVector(n, -out); }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
// A root: a bent tube 1 m long along x, about 1 unit thick before scaling, thinning at both ends.
function rootGeometry(seed) {
  const r = rng(seed * 104729 + 3);
  const pts = [];
  // Both ends dip into the soil; the middle arches a little over the tread.
  for (let i = 0; i <= 5; i++) { const u = i / 5; pts.push(new THREE.Vector3(u - 0.5, 0.25 * Math.sin(Math.PI * u) - 0.35 + (r() - 0.5) * 0.12, (r() - 0.5) * 0.35)); }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.5, 6, false);
  const p = g.attributes.position, v = new THREE.Vector3();
  const curve = new THREE.CatmullRomCurve3(pts);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const t = Math.min(1, Math.max(0, v.x + 0.5));
    const c = curve.getPoint(t);
    const k = 0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.5; // thinner at the ends
    v.sub(c).multiplyScalar(k).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

const STONE_SHAPES = 6, SLAB_SHAPES = 4, BIG_SHAPES = 4, ROOT_SHAPES = 3;

// ---- material: hides a piece outside its years, fades pieces out toward the edge of the drawn ring

function rockMaterial(uniforms, roughness) {
  const m = new THREE.MeshStandardMaterial({ roughness, metalness: 0, vertexColors: false, envMapIntensity: 0.3 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uYear = uniforms.uYear;
    shader.uniforms.uFocus = uniforms.uFocus;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aYears;\nuniform float uYear;\nuniform vec3 uFocus;\nvarying vec3 vRockPos;\nvarying float vRockLow;\nvarying float vRockBig;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    vec3 at = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float keep = step(aYears.x, uYear) * step(uYear, aYears.y) * (1.0 - smoothstep(${FADE_M.toFixed(1)}, ${DRAW_M.toFixed(1)}, distance(at.xz, uFocus.xz)));
    transformed *= keep;
    vRockPos = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
    vRockLow = smoothstep(-0.5, 0.45, position.y);
    vRockBig = smoothstep(0.25, 0.5, length(instanceMatrix[0].xyz)); // lichen only on stones bigger than about half a metre
  }`);
    // Weathered surface: blotches and grit in the stone's colour, darker toward its buried base (contact shadow).
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vRockPos;
varying float vRockLow;
varying float vRockBig;
float rkHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float rkNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(rkHash(i), rkHash(i + vec3(1,0,0)), f.x), mix(rkHash(i + vec3(0,1,0)), rkHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(rkHash(i + vec3(0,0,1)), rkHash(i + vec3(1,0,1)), f.x), mix(rkHash(i + vec3(0,1,1)), rkHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float blot = rkNoise(vRockPos * 4.0) * 0.6 + rkNoise(vRockPos * 17.0) * 0.4;
  float grit = rkHash(floor(vRockPos * 90.0));
  diffuseColor.rgb *= (0.78 + 0.36 * blot) * (0.9 + 0.2 * grit) * (0.6 + 0.4 * vRockLow);
  // Rust and ochre stains (iron in the schist, Caitlin's photo 6275), and lichen on the upper faces of the bigger
  // stones: pale grey-green crust and a few yellow-green spots.
  float rustW = smoothstep(0.66, 0.88, rkNoise(vRockPos * 2.3 + 7.0)) * 0.4;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.15, 0.9, 0.65), rustW);
  float lich = smoothstep(0.7, 0.85, rkNoise(vRockPos * 7.0 + 31.0)) * smoothstep(0.55, 0.9, vRockLow) * vRockBig;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.35, 0.25), lich * 0.45);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.38, 0.08), lich * step(0.93, rkHash(floor(vRockPos * 40.0))) * 0.8);`);
  };
  return m;
}

// ---- the trail maps on the CPU

function pixels(image) {
  const w = image.width, h = image.height;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const rgba = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = rgba[i * 4];
  return { w, h, a: out };
}

export function createTrailRocks({ terrain, types, trails }) {
  const group = new THREE.Group();
  group.name = 'trail-rocks';
  const uniforms = { uYear: { value: 2000 }, uFocus: { value: new THREE.Vector3() } };
  if (!trails.maps) return { group, update() {}, rocksNear: () => [], setForest() {} };
  const rgb = (image) => {
    const w = image.width, h = image.height;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    return { w, h, a: ctx.getImageData(0, 0, w, h).data };
  };
  const near = { off: rgb(trails.maps.offNear), cls: pixels(trails.maps.classNear), x0: -1250, z0: -1000, cell: 1 };
  const core = { off: rgb(trails.maps.offCore), cls: pixels(trails.maps.classCore), x0: -4000, z0: -2000, cell: 4 };
  near.span = near.cls.w * near.cell; core.span = core.cls.w * core.cell;

  // Distance across the nearest path's line (m) and that path's class, the same way the ground draws it (trails.js
  // trTap): each of the four nearest squares knows the offset to its nearest point on a line; the closest wins.
  function trailAt(x, z) {
    let m = near;
    let u = (x - m.x0) / m.span, v = (z - m.z0) / m.span;
    if (u <= 0 || u >= 1 || v <= 0 || v >= 1) {
      m = core; u = (x - m.x0) / m.span; v = (z - m.z0) / m.span;
      if (u <= 0 || u >= 1 || v <= 0 || v >= 1) return null;
    }
    const W = m.cls.w, cell = m.cell, reach = 1.45 * cell + 0.3;
    const fx = u * W - 0.5, fz = v * W - 0.5;
    const ix = Math.max(0, Math.min(W - 2, Math.floor(fx))), iz = Math.max(0, Math.min(W - 2, Math.floor(fz)));
    let best = 99, cls = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const k = (iz + j) * W + ix + i;
      const o = m.off.a;
      if (o[k * 4 + 2] > 127) continue;
      const ox = (o[k * 4] - 128) / 8, oz = (o[k * 4 + 1] - 128) / 8;
      const qx = m.x0 + (ix + i + 0.5) * cell + ox, qz = m.z0 + (iz + j + 0.5) * cell + oz;
      const len = Math.hypot(ox, oz) || 1e-4;
      const d = Math.max(Math.abs(((x - qx) * ox + (z - qz) * oz) / len), Math.hypot(x - qx, z - qz) - reach);
      if (d < best) { best = d; cls = m.cls.a[k]; }
    }
    if (best >= 99) return null;
    return { d: best, cls };
  }

  // Widths by year per class (data/trails.json): the widest bare half-width it ever has, and the first year its bare
  // half-width reaches a distance.
  const keysOf = new Map(trails.data.classes.map((c) => [c.id, c.keys]));
  const maxBare = new Map();
  for (const [id, keys] of keysOf) {
    let mb = 0;
    for (let y = FIRST; y <= LAST; y += 2) mb = Math.max(mb, sampleKeys(keys, y)[0]);
    maxBare.set(id, mb);
  }
  const maxTrod = new Map();
  for (const [id, keys] of keysOf) {
    let mt = 0;
    for (let y = FIRST; y <= LAST; y += 2) mt = Math.max(mt, sampleKeys(keys, y)[1]);
    maxTrod.set(id, mt);
  }
  const firstMemo = new Map();
  function firstYear(cls, need) {
    const q = Math.round(need * 20);
    const key = cls * 1000 + q;
    if (firstMemo.has(key)) return firstMemo.get(key);
    const keys = keysOf.get(cls);
    let found = Infinity;
    if (keys) for (let y = FIRST - 2; y <= LAST; y += 2) { if (sampleKeys(keys, Math.max(y, -1e9))[0] >= q / 20) { found = y; break; } }
    // Before the clock's first year counts as always.
    if (found <= FIRST) found = -1e4;
    firstMemo.set(key, found);
    return found;
  }

  // How rocky the ground is at a spot, 0 to 1 [ASSUMPTION, a look choice]: scree and rock under it, steep ground and
  // height raise it; a slow noise makes stretches, so a path runs rocky for a while, then grassy.
  const slopeAt = (x, z) => {
    const gx = terrain.heightAt(x + 1, z) - terrain.heightAt(x - 1, z), gz = terrain.heightAt(x, z + 1) - terrain.heightAt(x, z - 1);
    return Math.atan(Math.hypot(gx, gz) / 2) * 180 / Math.PI;
  };
  function rockiness(x, z) {
    const w = types.weightsAt(x, z);
    const h = terrain.heightAt(x, z);
    const stretch = noise2(x / 70, z / 70, 411) * 0.7 + noise2(x / 23, z / 23, 412) * 0.3;
    const r = 0.15 + 1.1 * Math.min(1, w.scree + w.rock) + 0.35 * THREE.MathUtils.smoothstep(slopeAt(x, z), 10, 28)
      + 0.15 * THREE.MathUtils.smoothstep(h, 1800, 2300) + 0.9 * (stretch - 0.5);
    return THREE.MathUtils.clamp(r, 0, 1);
  }

  // Along-path direction at a point: the direction along which the distance stays smallest (8 test directions).
  function pathDir(x, z) {
    let best = 0, bestD = Infinity;
    const r = 2;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
      const p = trailAt(x + cx, z + cz), q = trailAt(x - cx, z - cz);
      if (!p || !q) continue;
      const s = p.d + q.d;
      if (s < bestD) { bestD = s; best = a; }
    }
    return best;
  }
  // Step from a point down the distance to the path centre line (a few steps of the distance's slope).
  function toCentre(x, z) {
    for (let k = 0; k < 3; k++) {
      const t = trailAt(x, z);
      if (!t || t.d < 0.05) break;
      const gx = (trailAt(x + 0.5, z)?.d ?? t.d) - (trailAt(x - 0.5, z)?.d ?? t.d);
      const gz = (trailAt(x, z + 0.5)?.d ?? t.d) - (trailAt(x, z - 0.5)?.d ?? t.d);
      const g = Math.hypot(gx, gz);
      if (g < 1e-3) break;
      x -= (gx / g) * t.d; z -= (gz / g) * t.d;
    }
    return [x, z];
  }

  // ---- shapes and materials
  const stoneGeo = Array.from({ length: STONE_SHAPES }, (_, i) => brokenStone(i + 1, 1, 6));
  const slabGeo = Array.from({ length: SLAB_SHAPES }, (_, i) => brokenStone(i + 20, 2, 5, true));
  const bigGeo = Array.from({ length: BIG_SHAPES }, (_, i) => brokenStone(i + 40, 3, 8));
  const rootGeo = Array.from({ length: ROOT_SHAPES }, (_, i) => rootGeometry(i + 60));
  const stoneMat = rockMaterial(uniforms, 0.97);
  const rootMat = rockMaterial(uniforms, 0.85);

  // ---- placing: each piece is { kind, shape, x, z, scale [x,y,z], yaw, sink, tiltTo (0 flat .. 1 ground), from, to, colour }
  const up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), qt = new THREE.Quaternion();
  const pos = new THREE.Vector3(), scl = new THREE.Vector3();
  function placement(p) {
    const e = 0.4;
    nrm.set(terrain.heightAt(p.x - e, p.z) - terrain.heightAt(p.x + e, p.z), 2 * e, terrain.heightAt(p.x, p.z - e) - terrain.heightAt(p.x, p.z + e)).normalize();
    nrm.lerp(up, 1 - p.tiltTo).normalize();
    q.setFromUnitVectors(up, nrm);
    qy.setFromAxisAngle(up, p.yaw);
    q.multiply(qy);
    if (p.lean) q.multiply(qt.setFromAxisAngle(new THREE.Vector3(1, 0, 0), p.lean));
    pos.set(p.x, terrain.heightAt(p.x, p.z) - p.sink, p.z);
    scl.set(p.scale[0], p.scale[1], p.scale[2]);
    return new THREE.Matrix4().compose(pos, q, scl);
  }
  // Colours in sRGB (as a photo would show them): pale tan-grey stone, like the tread in Caitlin's TMB photos.
// Warm beige-grey to tan (Caitlin 2026-12-13: our grey rocks looked wrong next to her photos), sRGB.
const warm = (light, h) => new THREE.Color().setRGB(light * (1.06 + 0.06 * h), light * (0.97 + 0.03 * h), light * (0.8 - 0.06 * h), THREE.SRGBColorSpace);

  const tileMemo = new Map();
  function piecesIn(tx, tz) {
    const key = tx * 100003 + tz;
    if (tileMemo.has(key)) return tileMemo.get(key);
    const list = [];
    const x0 = tx * TILE_M, z0 = tz * TILE_M;
    // Quick skip: no path within reach of the tile.
    let any = false;
    for (let sz = 0; sz <= 4 && !any; sz++) for (let sx = 0; sx <= 4 && !any; sx++) {
      const t = trailAt(x0 + sx * 4, z0 + sz * 4);
      if (t && t.cls > 0 && t.d < (maxBare.get(t.cls) ?? 0) + 4) any = true;
    }
    if (any) {
      const light = (x, z) => 0.5 + 0.28 * (types.rockLightness(x, z) * 0.5 + 0.5 * hash(Math.floor(x * 3), Math.floor(z * 3), 77));
      // Loose stones in the tread, on a 0.3 m grid.
      const S = 0.3;
      for (let iz = 0; iz < TILE_M / S; iz++) for (let ix = 0; ix < TILE_M / S; ix++) {
        const gx = Math.floor(x0 / S) + ix, gz = Math.floor(z0 / S) + iz;
        const x = (gx + hash(gx, gz, 501)) * S, z = (gz + hash(gx, gz, 502)) * S;
        const t = trailAt(x, z);
        if (!t || !keysOf.has(t.cls)) continue;
        const mb = maxBare.get(t.cls);
        if (t.d > mb * 0.9 + 0.1) continue;
        const R = rockiness(x, z) * kindRock(t.cls);
        if (hash(gx, gz, 503) > 0.05 + 0.85 * R * R) continue; // rocky stretches: the tread is mostly stone (Caitlin's photo 6275)
        const size = 0.03 + (0.05 + 0.14 * R) * hash(gx, gz, 504) ** 1.2; // a radius: 6 to 44 cm across
        const flat = 0.45 + 0.3 * hash(gx, gz, 505);
        // Appears once the bare tread reaches it, then after a wear delay (shorter where it is rocky).
        const from = firstYear(t.cls, t.d / 0.8) + (1 - R) * 50 * hash(gx, gz, 506);
        list.push({ kind: 'stone', shape: Math.floor(hash(gx, gz, 507) * STONE_SHAPES), x, z, scale: [size, size * flat, size * 0.85],
          yaw: hash(gx, gz, 508) * 6.283, sink: size * flat * 0.45, tiltTo: 1, lean: (hash(gx, gz, 509) - 0.5) * 0.5,
          from, to: 1e5, colour: warm(light(x, z), hash(gx, gz, 510)) });
      }
      // Slabs set in the tread on the rocky stretches, on a 1.3 m grid.
      const L = 1.3;
      for (let iz = 0; iz < Math.ceil(TILE_M / L); iz++) for (let ix = 0; ix < Math.ceil(TILE_M / L); ix++) {
        const gx = Math.floor(x0 / L) + ix, gz = Math.floor(z0 / L) + iz;
        const x = (gx + hash(gx, gz, 521)) * L, z = (gz + hash(gx, gz, 522)) * L;
        if (x < x0 || x >= x0 + TILE_M || z < z0 || z >= z0 + TILE_M) continue;
        const t = trailAt(x, z);
        if (!t || !keysOf.has(t.cls)) continue;
        const mb = maxBare.get(t.cls);
        if (t.d > mb * 0.85) continue;
        const R = rockiness(x, z) * kindRock(t.cls);
        if (R < 0.5 || hash(gx, gz, 523) > 1.4 * (R - 0.5)) continue;
        const w = Math.min(0.25 + 0.45 * hash(gx, gz, 524) ** 1.3, Math.max(0.22, sampleKeys(keysOf.get(t.cls), 2026)[0] * 1.15)), thick = 0.08 + 0.07 * hash(gx, gz, 525); // half-widths: 0.5 to 1.4 m across
        const dir = pathDir(x, z);
        const from = firstYear(t.cls, Math.max(0, t.d - w * 0.8)) + (1 - R) * 30 * hash(gx, gz, 526);
        list.push({ kind: 'slab', shape: Math.floor(hash(gx, gz, 527) * SLAB_SHAPES), x, z, scale: [w, thick, w * (0.55 + 0.35 * hash(gx, gz, 528))],
          yaw: -dir + (hash(gx, gz, 529) - 0.5) * 0.9, sink: thick * (0.55 - 0.3 * hash(gx, gz, 532)), tiltTo: 0.95, lean: (hash(gx, gz, 530) - 0.5) * 0.08,
          from, to: 1e5, colour: warm(light(x, z) + 0.06, hash(gx, gz, 531)), blocks: true });
      }
      // Big rocks here and there beside and in the path on the rocky stretches, on a 4 m grid. Beside the tread they
      // were always there; in the tread they show once wear lays them bare.
      const B = 4;
      for (let iz = 0; iz < TILE_M / B; iz++) for (let ix = 0; ix < TILE_M / B; ix++) {
        const gx = Math.floor(x0 / B) + ix, gz = Math.floor(z0 / B) + iz;
        const x = (gx + hash(gx, gz, 541)) * B, z = (gz + hash(gx, gz, 542)) * B;
        const t = trailAt(x, z);
        if (!t || !keysOf.has(t.cls)) continue;
        const mb = maxBare.get(t.cls);
        if (t.d > mb + 2.5) continue;
        const R = rockiness(x, z) * kindRock(t.cls);
        if (R < 0.4 || hash(gx, gz, 543) > 0.55 * (R - 0.4) / 0.6) continue;
        const size = 0.2 + 0.3 * hash(gx, gz, 544) ** 1.6; // a radius: 0.4 to 1 m across
        const inTread = t.d < mb;
        const from = inTread ? firstYear(t.cls, t.d) + 20 * hash(gx, gz, 545) : -1e4;
        const flat = 0.5 + 0.3 * hash(gx, gz, 546);
        list.push({ kind: 'big', shape: Math.floor(hash(gx, gz, 547) * BIG_SHAPES), x, z, scale: [size * 1.1, size * flat, size * 0.9],
          yaw: hash(gx, gz, 548) * 6.283, sink: size * flat * 0.35, tiltTo: 0.7, lean: (hash(gx, gz, 549) - 0.5) * 0.3,
          from, to: 1e5, colour: warm(light(x, z), hash(gx, gz, 550)), blocks: true });
      }
      // Built stone work across foot paths, by the path's grade, following the trail expert's review (research/reviews/
      // trails-steep-2026-12-12.md; S457 Swiss Wanderwege/ASTRA handbook, S458 USFS notebook, S459 UK pitching, S461 Ecrins):
      //   under 8%: nothing built;  8 to 20%: drainage bars at 35 to 45 deg, every ~15 m at 8% down to ~6 m at 20%;
      //   20 to 25%: check steps every 2 to 4 m;  25% and up: stone steps, rise 12 to 18 cm, a step per 0.45 m grid
      //   square along the path (a staircase), stone tops half way between level and the slope.
      // Stones bedded half to two thirds deep (documented). Paths over about 45% would zigzag: not drawn (the lines are
      // today's). Which stretches were built, and when, is an assumption: old builds on the mule paths (from the path's
      // start), repairs from 1990 on busy paths (some as late as 2025), the rest left unbuilt and worn (loose stones).
      const built = (x, z, cls) => {
        const b = noise2(x / 30, z / 30, 601);
        if (b > 0.66) return { from: -1e4, fresh: 0 };
        if (b > (cls === 1 ? 0.42 : 0.55)) return { from: 1990 + 35 * noise2(x / 9, z / 9, 602), fresh: 1 };
        return null;
      };
      const gradeAt = (x, z, dir) => {
        const ax = Math.cos(dir), az = Math.sin(dir);
        return Math.abs(terrain.heightAt(x + ax, z + az) - terrain.heightAt(x - ax, z - az)) / 2;
      };
      const stepStone = (gx, gz, salt, x, z, t, dir, kindOf) => {
        const half = Math.max(0.35, sampleKeys(keysOf.get(t.cls), 2026)[0]);
        const b = built(x, z, t.cls);
        const ageFrom = Math.max(b.from, firstYear(t.cls, 0.3));
        // Freshly laid stones are paler; old ones darker and greyer.
        const l = Math.min(0.95, light(x, z) * (b.fresh ? 1.12 : 0.92));
        if (kindOf === 'bar') {
          const proud = 0.08 + 0.05 * hash(gx, gz, salt + 1), h = 0.26;
          const yaw = -dir + Math.PI / 2 + (0.61 + 0.17 * hash(gx, gz, salt + 2)) * (hash(gx, gz, salt + 3) < 0.5 ? -1 : 1); // 35 to 45 deg off square
          return { kind: 'step', shape: Math.floor(hash(gx, gz, salt + 4) * SLAB_SHAPES), x, z, scale: [half + 0.25, h, 0.1 + 0.04 * hash(gx, gz, salt + 5)],
            yaw, sink: 0.55 * h - proud, tiltTo: 0.8, lean: 0, from: ageFrom, to: 1e5, colour: warm(l, hash(gx, gz, salt + 6)), blocks: true };
        }
        const rise = 0.12 + 0.06 * hash(gx, gz, salt + 1), h = 0.3;
        return { kind: 'step', shape: Math.floor(hash(gx, gz, salt + 4) * SLAB_SHAPES), x, z, scale: [half + 0.2, h, 0.12 + 0.05 * hash(gx, gz, salt + 5)],
          yaw: -dir + Math.PI / 2 + (hash(gx, gz, salt + 2) - 0.5) * 0.2, sink: 0.55 * h - rise, tiltTo: 0.5, lean: 0,
          from: ageFrom, to: 1e5, colour: warm(l, hash(gx, gz, salt + 6)), blocks: true };
      };
      const onCentre = (P, gx, gz) => {
        const cx = (gx + 0.5) * P, cz = (gz + 0.5) * P;
        if (cx < x0 || cx >= x0 + TILE_M || cz < z0 || cz >= z0 + TILE_M) return null;
        const t0 = trailAt(cx, cz);
        if (!t0 || !FOOT.has(t0.cls) || t0.d > P) return null;
        const [x, z] = toCentre(cx, cz);
        if (Math.floor(x / P) !== gx || Math.floor(z / P) !== gz) return null; // one per square of the grid
        const t = trailAt(x, z);
        if (!t || !FOOT.has(t.cls) || t.d > 0.3) return null;
        return { x, z, t };
      };
      // Bars and check steps on a 2 m grid.
      const P = 2;
      for (let iz = 0; iz < TILE_M / P; iz++) for (let ix = 0; ix < TILE_M / P; ix++) {
        const gx = Math.floor(x0 / P) + ix, gz = Math.floor(z0 / P) + iz;
        const c = onCentre(P, gx, gz);
        if (!c || !built(c.x, c.z, c.t.cls)) continue;
        const dir = pathDir(c.x, c.z), G = gradeAt(c.x, c.z, dir);
        if (G < 0.08 || G >= 0.25) continue;
        if (G < 0.2) {
          const spacing = 15 - (G - 0.08) / 0.12 * 9; // 15 m at 8% to 6 m at 20%
          if (hash(gx, gz, 571) > P / spacing) continue;
          list.push(stepStone(gx, gz, 580, c.x, c.z, c.t, dir, 'bar'));
        } else {
          if (hash(gx, gz, 572) > P / 3) continue; // every 2 to 4 m
          list.push(stepStone(gx, gz, 590, c.x, c.z, c.t, dir, 'step'));
        }
      }
      // Staircases on a 0.45 m grid where the grade is 25% or more and the stretch was built.
      const Q = 0.45;
      for (let iz = 0; iz < Math.ceil(TILE_M / Q); iz++) for (let ix = 0; ix < Math.ceil(TILE_M / Q); ix++) {
        const gx = Math.floor(x0 / Q) + ix, gz = Math.floor(z0 / Q) + iz;
        const cx = (gx + 0.5) * Q, cz = (gz + 0.5) * Q;
        const quick = trailAt(cx, cz);
        if (!quick || !FOOT.has(quick.cls) || quick.d > 0.8) continue;
        const c = onCentre(Q, gx, gz);
        if (!c || !built(c.x, c.z, c.t.cls)) continue;
        const dir = pathDir(c.x, c.z), G = gradeAt(c.x, c.z, dir);
        if (G < 0.25) continue;
        // Steps stay about a rise apart: on gentler stairs skip some squares (run = rise / grade).
        if (hash(gx, gz, 573) > Math.min(1, (Q * G) / 0.15)) continue;
        list.push(stepStone(gx, gz, 600, c.x, c.z, c.t, dir, 'step'));
      }
    }
    if (tileMemo.size > 4000) tileMemo.clear();
    tileMemo.set(key, list);
    return list;
  }

  // Roots: across foot paths in the forest (real forest trees from vegetation.js, never scrub), on a 1.5 m grid
  // snapped to the path. A root shows in the years a tree within 6 m of it stands (grown at least a third). Roots
  // cross the tread roughly square to it and stand 2 to 8 cm proud (trail expert: USFS notebook; height an assumption).
  let forestNear = null;
  function rootsIn(tx, tz) {
    const out = [];
    if (!forestNear) return out;
    const x0 = tx * TILE_M, z0 = tz * TILE_M;
    const trees = forestNear(x0 + TILE_M / 2, z0 + TILE_M / 2, TILE_M * 0.71 + 6);
    if (!trees.length) return out;
    const yearsOf = new Map();
    const treeYears = (tree) => {
      if (yearsOf.has(tree)) return yearsOf.get(tree);
      let from = Infinity, to = -Infinity;
      for (let y = FIRST; y <= LAST; y += 2) if (tree.grown(y) > 0.33) { from = Math.min(from, y); to = Math.max(to, y + 2); }
      const r = isFinite(from) ? [from <= FIRST ? -1e4 : from, to >= LAST ? 1e5 : to] : null;
      yearsOf.set(tree, r);
      return r;
    };
    const G = 1.5;
    for (let iz = 0; iz < Math.ceil(TILE_M / G); iz++) for (let ix = 0; ix < Math.ceil(TILE_M / G); ix++) {
      const gx = Math.floor(x0 / G) + ix, gz = Math.floor(z0 / G) + iz;
      const cx = (gx + 0.5) * G, cz = (gz + 0.5) * G;
      if (cx < x0 || cx >= x0 + TILE_M || cz < z0 || cz >= z0 + TILE_M) continue;
      const t0 = trailAt(cx, cz);
      if (!t0 || !FOOT.has(t0.cls) || t0.d > G) continue;
      const [x, z] = toCentre(cx, cz);
      if (Math.floor(x / G) !== gx || Math.floor(z / G) !== gz) continue;
      const t = trailAt(x, z);
      if (!t || !FOOT.has(t.cls) || t.d > 0.3) continue;
      let best = null, bd = 6;
      for (const tree of trees) { const dd = Math.hypot(tree.x - x, tree.z - z); if (dd < bd) { bd = dd; best = tree; } }
      if (!best || hash(gx, gz, 581) > 0.75 - bd * 0.07) continue;
      const yrs = treeYears(best);
      if (!yrs) continue;
      const dir = pathDir(x, z);
      const half = Math.max(0.35, sampleKeys(keysOf.get(t.cls), 2026)[0]);
      const len = 2 * half + 0.3 + 0.5 * hash(gx, gz, 582);
      const along = (hash(gx, gz, 583) - 0.5) * 0.8;
      const yaw = -dir + Math.PI / 2 + (hash(gx, gz, 584) - 0.5) * 0.6;
      const thick = 0.05 + 0.06 * hash(gx, gz, 585);
      out.push({ kind: 'root', shape: Math.floor(hash(gx, gz, 586) * ROOT_SHAPES), x: x + Math.cos(dir) * along, z: z + Math.sin(dir) * along,
        scale: [len, thick * 1.6, thick], yaw, sink: 0, tiltTo: 1, lean: 0, from: yrs[0], to: yrs[1],
        colour: new THREE.Color().setRGB(0.34 + 0.1 * hash(gx, gz, 587), 0.26, 0.18, THREE.SRGBColorSpace) });
    }
    return out;
  }

  // ---- tiles of instanced meshes
  const kinds = {
    stone: { geos: stoneGeo, mat: stoneMat },
    slab: { geos: slabGeo, mat: stoneMat },
    big: { geos: bigGeo, mat: stoneMat },
    step: { geos: slabGeo, mat: stoneMat },
    root: { geos: rootGeo, mat: rootMat },
  };
  function buildTile(tx, tz) {
    const g = new THREE.Group();
    const pieces = [...piecesIn(tx, tz), ...rootsIn(tx, tz)];
    const buckets = new Map();
    for (const p of pieces) {
      const k = `${p.kind === 'step' ? 'slab' : p.kind}|${p.shape}`;
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(p);
    }
    for (const [k, list] of buckets) {
      const [kind, shape] = k.split('|');
      const { geos, mat } = kinds[kind];
      const geo = geos[+shape].clone();
      const years = new Float32Array(list.length * 2);
      list.forEach((p, i) => { years[i * 2] = p.from; years[i * 2 + 1] = p.to; });
      geo.setAttribute('aYears', new THREE.InstancedBufferAttribute(years, 2));
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((p, i) => { mesh.setMatrixAt(i, placement(p)); mesh.setColorAt(i, p.colour); });
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      g.add(mesh);
    }
    return g;
  }

  const cache = new Map(), shown = new Set();
  let frame = 0, lastAt = null, wanted = [];
  function plan(x, z) {
    const list = [];
    const r = DRAW_M + 8;
    for (let tz = Math.floor((z - r) / TILE_M); tz <= Math.floor((z + r) / TILE_M); tz++) {
      for (let tx = Math.floor((x - r) / TILE_M); tx <= Math.floor((x + r) / TILE_M); tx++) {
        const cx = Math.max(tx * TILE_M, Math.min(x, (tx + 1) * TILE_M)), cz = Math.max(tz * TILE_M, Math.min(z, (tz + 1) * TILE_M));
        const d = Math.hypot(cx - x, cz - z);
        if (d <= r) list.push({ key: `${tx},${tz}`, tx, tz, d });
      }
    }
    return list.sort((a, b) => a.d - b.d);
  }

  let year = 2000;
  return {
    group,
    // vegetation.js forestNear(x, z, r), once the forest is placed (it is made after the trails).
    setForest(fn) { forestNear = fn; for (const t of cache.values()) group.remove(t.group); cache.clear(); shown.clear(); },
    // Call every frame with the bird's position and the clock's year.
    update(position, y) {
      year = y;
      uniforms.uYear.value = y;
      uniforms.uFocus.value.copy(position);
      frame++;
      if (!lastAt || Math.hypot(position.x - lastAt.x, position.z - lastAt.z) > 2) {
        lastAt = { x: position.x, z: position.z };
        wanted = plan(position.x, position.z);
        const keep = new Set(wanted.map((w) => w.key));
        for (const k of [...shown]) if (!keep.has(k)) { group.remove(cache.get(k).group); shown.delete(k); }
      }
      const start = performance.now();
      for (const w of wanted) {
        let t = cache.get(w.key);
        if (!t) {
          if (performance.now() - start > BUILD_MS) continue;
          t = { group: buildTile(w.tx, w.tz), used: frame };
          cache.set(w.key, t);
        }
        t.used = frame;
        if (!shown.has(w.key)) { group.add(t.group); shown.add(w.key); }
      }
      if (cache.size > KEEP_TILES) {
        const old = [...cache.entries()].filter(([k]) => !shown.has(k)).sort((a, b) => a[1].used - b[1].used);
        for (const [k, t] of old.slice(0, cache.size - KEEP_TILES)) { t.group.traverse((o) => { if (o.isInstancedMesh) { o.geometry.dispose(); o.dispose(); } }); cache.delete(k); }
      }
    },
    // The slabs, steps and big rocks within r m of (x, z) that are on the ground in the shown year, in the same form as
    // ground-detail.js rocksNear, for the bird's obstacle check (obstacles.js): id, geometry, place().
    rocksNear(x, z, r) {
      const out = [];
      for (let tz = Math.floor((z - r - 1.5) / TILE_M); tz <= Math.floor((z + r + 1.5) / TILE_M); tz++) {
        for (let tx = Math.floor((x - r - 1.5) / TILE_M); tx <= Math.floor((x + r + 1.5) / TILE_M); tx++) {
          piecesIn(tx, tz).forEach((p, i) => {
            if (!p.blocks || year < p.from || year > p.to) return;
            if (Math.hypot(p.x - x, p.z - z) > r + 1.5) return;
            const geometry = (p.kind === 'big' ? bigGeo : slabGeo)[p.shape];
            out.push({ id: `t${tx},${tz},${i}`, geometry, place: () => placement(p) });
          });
        }
      }
      return out;
    },
    // True where a tree or shrub must not stand: within a path's widest trodden half-width (any year) plus 0.5 m.
    // Used once when the forest and scrub are placed (vegetation.js), so it holds in every year [ASSUMPTION: paths
    // older than the trees; tracks cut later through forest are cleared in earlier years too].
    keepOut(x, z) {
      const t = trailAt(x, z);
      if (!t || !maxTrod.has(t.cls)) return false;
      return t.d < maxTrod.get(t.cls) + 0.5;
    },
    // For checking: the path, rockiness and grade at a spot.
    probe(x, z) { const t = trailAt(x, z); if (!t) return null; const dir = pathDir(x, z); const ax = Math.cos(dir), az = Math.sin(dir); return { ...t, R: rockiness(x, z), grade: Math.abs(terrain.heightAt(x + ax, z + az) - terrain.heightAt(x - ax, z - az)) / 2, dir }; },
    counts() {
      const c = {};
      for (const k of shown) cache.get(k).group.children.forEach((m) => { const n = m.geometry.attributes.aYears.array; let on = 0; for (let i = 0; i < m.count; i++) if (year >= n[i * 2] && year <= n[i * 2 + 1]) on++; c[m.material === rootMat ? 'roots' : 'stones'] = (c[m.material === rootMat ? 'roots' : 'stones'] ?? 0) + on; });
      return c;
    },
  };
}
