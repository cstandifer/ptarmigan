// Rocks the bird cannot walk through (Caitlin, 2026-12-08: "the bird runs through rocks and trees. these need to act
// like obstacles. be precise", and her pick B: low rocks the bird hops onto, taller ones block it). Second pass, same
// day: judged spot by spot, not rock by rock, so a sloping boulder can be climbed from its low side ("can it hop up on
// the shorter side?"), and the bird walks over packed scree stones instead of through them.
//
// Each rock near the bird is read from its real shape, placed exactly as it is drawn (ground-detail.js rocksNear):
// its triangles are laid onto a 3 cm grid seen from above, keeping the highest point in each square. The highest of
// those grids and the terrain is the surface the bird walks on. Then, as the bird moves:
//   - Ahead of its front edge, the surface is followed for half a metre until it turns gentle (no steeper than
//     MAX_SLOPE_DEG). If that rise is STEP_UP or less, the bird hops up; more, and the way is blocked.
//   - Anything beside the bird standing more than STEP_UP above its feet blocks too, so it slides along tall faces.
//   - Going down is always allowed: the bird drops off a rock (bird.js lets it fall).
// Add ?obstacles to the address to see it: red dots where the surface is out of reach from where the bird stands,
// yellow where it stands on rock it can reach.

import * as THREE from 'three';

const CELL = 0.03;          // size of the grid squares, metres
const STEP_UP = 0.4;        // the highest hop up (her pick B: "about 40 cm")
const MAX_SLOPE_DEG = 35;   // rock steeper than this can't be walked up, only hopped or jumped (Caitlin 12-08: 45 -> 35
                            // once the jump came in, so big boulders need the jump)
const AIR_CLEAR = 0.1;      // in the air, the bird passes over rock up to this far above its feet (it lifts them)
const LOOK_M = 0.5;         // how far ahead a climb is followed
const NEAR_M = 3;           // rocks are looked up within this distance of the bird
const MAX_STEP = 0.04;      // longest single move checked, so a running bird can't skip through a thin fin
const BUCKET = 0.5;         // rocks are filed in squares of this size, so a look-up checks only the few nearby
const SLIDE_ANGLES = [20, 40, 60, 80].map((d) => THREE.MathUtils.degToRad(d));
const MAX_RISE = Math.tan(THREE.MathUtils.degToRad(MAX_SLOPE_DEG));

export function createObstacles({ terrain, groundDetail, birdRadius }) {
  const records = new Map(); // rock id -> { box, grid } (grid made when first needed)
  let buckets = new Map();
  let nearAt = null;
  const v = new THREE.Vector3();

  function record(rock) {
    let r = records.get(rock.id);
    if (r) return r;
    const matrix = rock.place();
    const g = rock.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    // A quick outer box from the shape's box corners; the exact grid waits until the bird comes inside it.
    const box = new THREE.Box3().copy(g.boundingBox).applyMatrix4(matrix);
    r = { rock, matrix, box, grid: null };
    records.set(rock.id, r);
    return r;
  }

  // Lay the rock's triangles onto the grid from above, keeping the highest point in each square.
  function makeGrid(r) {
    const g = r.rock.geometry;
    const pos = g.attributes.position;
    const n = pos.count;
    const w = new Float32Array(n * 3);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(r.matrix);
      w[i * 3] = v.x; w[i * 3 + 1] = v.y; w[i * 3 + 2] = v.z;
      if (v.x < minX) minX = v.x; if (v.x > maxX) maxX = v.x;
      if (v.z < minZ) minZ = v.z; if (v.z > maxZ) maxZ = v.z;
    }
    const nx = Math.ceil((maxX - minX) / CELL) + 1, nz = Math.ceil((maxZ - minZ) / CELL) + 1;
    const top = new Float32Array(nx * nz).fill(-Infinity);
    const index = g.index ? g.index.array : null;
    const tris = index ? index.length / 3 : n / 3;
    for (let t = 0; t < tris; t++) {
      const a = index ? index[t * 3] : t * 3, b = index ? index[t * 3 + 1] : t * 3 + 1, c = index ? index[t * 3 + 2] : t * 3 + 2;
      const ax = w[a * 3], ay = w[a * 3 + 1], az = w[a * 3 + 2];
      const bx = w[b * 3], by = w[b * 3 + 1], bz = w[b * 3 + 2];
      const cx = w[c * 3], cy = w[c * 3 + 1], cz = w[c * 3 + 2];
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < 1e-12) continue; // seen edge-on from above: its neighbours cover it
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - minX) / CELL)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - minX) / CELL));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - minZ) / CELL)), j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz, cz) - minZ) / CELL));
      for (let j = j0; j <= j1; j++) {
        const pz = minZ + j * CELL;
        for (let i = i0; i <= i1; i++) {
          const px = minX + i * CELL;
          const l1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / det;
          const l2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / det;
          const l3 = 1 - l1 - l2;
          if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
          const y = l1 * ay + l2 * by + l3 * cy;
          const k = j * nx + i;
          if (y > top[k]) top[k] = y;
        }
      }
    }
    r.grid = { minX, minZ, nx, nz, top };
  }

  // The top of rock r at (x, z), or -Infinity where it isn't.
  function topOf(r, x, z) {
    if (x < r.box.min.x || x > r.box.max.x || z < r.box.min.z || z > r.box.max.z) return -Infinity;
    if (!r.grid) makeGrid(r);
    const g = r.grid;
    // Blended between the four nearest squares, so a slope reads as a slope, not as steps; at the rock's edge
    // (a neighbour with no rock) the nearest square is used.
    const fx = (x - g.minX) / CELL, fz = (z - g.minZ) / CELL;
    const i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i + 1 >= g.nx || j + 1 >= g.nz) {
      const ni = Math.round(fx), nj = Math.round(fz);
      return ni < 0 || nj < 0 || ni >= g.nx || nj >= g.nz ? -Infinity : g.top[nj * g.nx + ni];
    }
    const k = j * g.nx + i, a = g.top[k], b = g.top[k + 1], c = g.top[k + g.nx], d = g.top[k + g.nx + 1];
    if (a === -Infinity || b === -Infinity || c === -Infinity || d === -Infinity) {
      return g.top[Math.round(fz) * g.nx + Math.round(fx)];
    }
    const u = fx - i, w = fz - j;
    return (a * (1 - u) + b * u) * (1 - w) + (c * (1 - u) + d * u) * w;
  }

  // Look up the rocks around the bird again once it has moved half a metre, filed by square. Forget far ones.
  const bucketKey = (i, j) => i * 100003 + j;
  function refresh(x, z) {
    if (nearAt && Math.hypot(x - nearAt.x, z - nearAt.z) < 0.5) return;
    nearAt = { x, z };
    const near = groundDetail.rocksNear(x, z, NEAR_M).map(record);
    buckets = new Map();
    for (const r of near) {
      for (let j = Math.floor(r.box.min.z / BUCKET); j <= Math.floor(r.box.max.z / BUCKET); j++) {
        for (let i = Math.floor(r.box.min.x / BUCKET); i <= Math.floor(r.box.max.x / BUCKET); i++) {
          const k = bucketKey(i, j);
          if (!buckets.has(k)) buckets.set(k, []);
          buckets.get(k).push(r);
        }
      }
    }
    if (records.size > 3000) {
      const keep = new Set(near);
      for (const [id, r] of records) if (!keep.has(r)) records.delete(id);
    }
  }

  // The surface at (x, z): the terrain, or the top of a rock standing on it.
  function surface(x, z) {
    let y = terrain.heightAt(x, z);
    const list = buckets.get(bucketKey(Math.floor(x / BUCKET), Math.floor(z / BUCKET)));
    if (list) for (const r of list) { const t = topOf(r, x, z); if (t > y) y = t; }
    return y;
  }

  // Where the bird's feet are at (x, z): the highest surface under its middle, so it sits on a stone it overlaps
  // rather than sinking into it.
  const FOOT = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4) * birdRadius * 0.7, Math.sin((k * Math.PI) / 4) * birdRadius * 0.7]);
  function standAt(x, z) {
    let y = surface(x, z);
    for (const [ox, oz] of FOOT) y = Math.max(y, surface(x + ox, z + oz));
    return y;
  }

  // Can the bird, feet at height `feet`, go one step to (x, z) heading along (dx, dz) (unit)?
  const RING = Array.from({ length: 16 }, (_, k) => [Math.cos((k * Math.PI) / 8) * birdRadius, Math.sin((k * Math.PI) / 8) * birdRadius]);
  const SAMPLE = 0.03, WINDOW = 0.09;
  // How far the highest spot under the bird's outline stands above a hop from its feet (0 or less: all in reach).
  function excess(x, z, feet, reach = STEP_UP) {
    let e = -Infinity;
    for (const [ox, oz] of RING) e = Math.max(e, surface(x + ox, z + oz) - feet - reach);
    return e;
  }
  // `wedged`: the bird already touches something out of reach (it stepped down beside a face, or a rock appeared
  // around it). Then any step that leaves less of it out of reach is allowed, so it can always get free.
  // `air`: the bird is in a jump, feet at `feet`; it may pass over anything up to AIR_CLEAR below them, no climbing.
  function canGo(x, z, dx, dz, feet, wedged = 0, air = false) {
    // Nothing beside or ahead may stand more than a hop above the feet.
    const e = excess(x, z, feet, air ? AIR_CLEAR : STEP_UP);
    if (wedged > 0) return e < wedged;
    if (e > 0) return false;
    if (air) return true;
    // Ahead of the front edge, follow the surface until it turns gentle: that rise is the hop.
    const fx = x + dx * birdRadius, fz = z + dz * birdRadius;
    // Steepness is read over WINDOW (two samples), so one flat grid square on a steep face doesn't count as a ledge.
    const hs = [surface(fx, fz)];
    for (let d = SAMPLE; d <= LOOK_M + WINDOW; d += SAMPLE) hs.push(surface(fx + dx * d, fz + dz * d));
    const span = Math.round(WINDOW / SAMPLE);
    for (let k = 0; k + span < hs.length; k++) {
      if (hs[k] - feet > STEP_UP) return false;
      if (hs[k + span] - hs[k] <= MAX_RISE * WINDOW) return true; // gentle (or going down) from here: reachable
    }
    return false;
  }

  return {
    // Where the bird stands at (x, z): the terrain or the top of a rock.
    surfaceAt(x, z) {
      refresh(x, z);
      return standAt(x, z);
    },
    // Move from (x, z) by (dx, dz), stopping where the way up is too high and sliding along. Returns [x, z].
    // airFeet: the height of the bird's feet while it is in a jump (bird.js), or undefined on the ground.
    move(x, z, dx, dz, airFeet) {
      const air = airFeet !== undefined;
      refresh(x, z);
      const len = Math.hypot(dx, dz);
      if (len < 1e-9) return [x, z];
      const steps = Math.ceil(len / MAX_STEP);
      const sx = dx / steps, sz = dz / steps, ux = dx / len, uz = dz / len;
      const feetHere = () => (air ? airFeet : standAt(x, z));
      let feet = feetHere();
      for (let s = 0; s < steps; s++) {
        const wedged = Math.max(0, excess(x, z, feet, air ? AIR_CLEAR : STEP_UP));
        if (canGo(x + sx, z + sz, ux, uz, feet, wedged, air)) { x += sx; z += sz; feet = feetHere(); continue; }
        // Blocked: try turning the step a little, then more, to either side, shortened as it turns, so the bird
        // slides along the stone's edge instead of sticking to it.
        let moved = false;
        for (const a of SLIDE_ANGLES) {
          const c = Math.cos(a), sn = Math.sin(a);
          for (const side of [1, -1]) {
            const rx = ux * c - uz * sn * side, rz = ux * sn * side + uz * c;
            const tx = sx * c - sz * sn * side, tz = sx * sn * side + sz * c;
            if (canGo(x + tx * c, z + tz * c, rx, rz, feet, wedged, air)) { x += tx * c; z += tz * c; moved = true; break; }
          }
          if (moved) break;
        }
        if (!moved) break;
        feet = feetHere();
      }
      return [x, z];
    },
    // The ?obstacles check view: dots on a 4 cm grid around (x, z), wherever rock stands above the terrain.
    // Red: more than a hop above the bird's feet (out of reach from here); yellow: rock it can reach or stands on.
    debugPoints(x, z, radius = 2.5, step = 0.04) {
      refresh(x, z);
      const feet = standAt(x, z);
      const pos = [], col = [];
      for (let pz = z - radius; pz <= z + radius; pz += step) {
        for (let px = x - radius; px <= x + radius; px += step) {
          const ground = terrain.heightAt(px, pz);
          const t = surface(px, pz);
          if (t <= ground + 0.01) continue;
          const high = t - feet > STEP_UP;
          pos.push(px, t + 0.01, pz);
          col.push(1, high ? 0.1 : 0.85, 0.1);
        }
      }
      return { pos, col };
    },
  };
}
