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
const STEP_UP = 0.1;        // the highest step up when walking (her pick B was 40 cm; 2026-12-11 she asked for no walking
                            // up rocks without a jump, so only pebbles and thin edges; Space hops or flies onto the rest)
const MAX_SLOPE_DEG = 25;   // rock steeper than this can't be walked up, only hopped or jumped (Caitlin 12-08: 45 -> 35
                            // once the jump came in, so big boulders need the jump; 12-11 35 -> 25 with her ok, once rock
                            // is judged against her feet)
const ON_ROCK_STEP = 0.15;  // on top of a rock she landed on, the biggest step up while walking over it
const AIR_CLEAR = 0.1;      // in the air, the bird passes over rock up to this far above its feet (it lifts them)
const LOOK_M = 0.5;         // how far ahead a climb is followed
const NEAR_M = 3;           // rocks are looked up within this distance of the bird
const MAX_STEP = 0.04;      // longest single move checked, so a running bird can't skip through a thin fin
const BUCKET = 0.5;         // rocks are filed in squares of this size, so a look-up checks only the few nearby
const SLIDE_ANGLES = [20, 40, 60, 80].map((d) => THREE.MathUtils.degToRad(d));
const MAX_RISE = Math.tan(THREE.MathUtils.degToRad(MAX_SLOPE_DEG));

const HEAD = 0.3;           // her height: something whose underside is higher than this above her feet (a roof's eaves)
                            // doesn't touch her, so she walks under it (buildings, 2026-12-11)

// sources: more places to look for solid things, each (x, z, radius) => items shaped like rocksNear's
// ({ id, geometry, place() }); the year layers give the buildings standing this year (year-layers.js solidsNear).
export function createObstacles({ terrain, groundDetail, birdRadius, sources = [] }) {
  let head = Infinity; // things whose underside is above this height are skipped (see HEAD); Infinity = all count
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
    const bot = new Float32Array(nx * nz).fill(Infinity); // lowest point in each square: the underside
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
          if (y < bot[k]) bot[k] = y;
        }
      }
    }
    r.grid = { minX, minZ, nx, nz, top, bot };
  }

  // A building counts as a wall this much taller than it is, so she can neither walk, hop nor fly onto its roof
  // (Caitlin, 2026-12-13: "leave the roof bit out"); under its eaves (underside above her head) she still walks freely.
  const BUILDING_WALL = 100;
  function topOf(r, x, z) {
    const t = topRaw(r, x, z);
    if (!r.under || t === -Infinity) return t;
    return standing ? -Infinity : t + BUILDING_WALL; // never something to stand on, only a wall
  }
  let standing = false; // true while standAt works out where her feet are
  // The top of rock r at (x, z), or -Infinity where it isn't.
  function topRaw(r, x, z) {
    if (x < r.box.min.x || x > r.box.max.x || z < r.box.min.z || z > r.box.max.z) return -Infinity;
    if (!r.grid) makeGrid(r);
    const g = r.grid;
    // Blended between the four nearest squares, so a slope reads as a slope, not as steps; at the rock's edge
    // (a neighbour with no rock) the nearest square is used.
    const fx = (x - g.minX) / CELL, fz = (z - g.minZ) / CELL;
    if (r.under && head !== Infinity) {
      const ni = Math.round(fx), nj = Math.round(fz);
      if (ni >= 0 && nj >= 0 && ni < g.nx && nj < g.nz && g.bot[nj * g.nx + ni] > head) return -Infinity;
    }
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
    // Only buildings (from sources) use the underside: a rock's overhang still counts as rock, as before.
    const near = [...groundDetail.rocksNear(x, z, NEAR_M).map(record),
      ...sources.flatMap((f) => f(x, z, NEAR_M)).map((item) => { const r = record(item); r.under = true; return r; })];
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
  // Only close under her middle (3.5 cm): a wider ring let a rock beside her lift her, so she hovered off its side
  // (Caitlin, 2026-12-11: "the bird is hovering off the side of this rock").
  const FOOT = Array.from({ length: 4 }, (_, k) => [Math.cos((k * Math.PI) / 2) * birdRadius * 0.25, Math.sin((k * Math.PI) / 2) * birdRadius * 0.25]);
  // A toe on a rock's lip lifts her at most FOOT_LIFT above the ground under her middle, so she never stands on a
  // lip with her middle out over the drop (audit 2026-12-11: up to 28 cm of air under her middle).
  const FOOT_LIFT = 0.02;
  function standAt(x, z) {
    standing = true; // buildings never hold her up (no roof landing)
    const mid = surface(x, z);
    let y = mid;
    for (const [ox, oz] of FOOT) y = Math.max(y, surface(x + ox, z + oz));
    standing = false;
    return Math.min(y, mid + FOOT_LIFT);
  }

  // Can the bird, feet at height `feet`, go one step to (x, z) heading along (dx, dz) (unit)?
  const RING = Array.from({ length: 16 }, (_, k) => [Math.cos((k * Math.PI) / 8) * birdRadius, Math.sin((k * Math.PI) / 8) * birdRadius]);
  const SAMPLE = 0.03, WINDOW = 0.09;
  // How far the highest spot under the bird's outline stands above a hop from its feet (0 or less: all in reach).
  // Only rock can block her; bare ground never does, however steep (Caitlin, 2026-12-11: "She get's stuck on slopes
  // now too. That can't be a thing."). Rock is judged against her feet, as weight and grip work: a slab lying level
  // on a slope is level for her, however far its downhill edge stands above the ground below it (Caitlin, 2026-12-11:
  // "this rock is level technically since the ground is sloped, yet I can't walk across it").
  const rel = (px, pz) => surface(px, pz) - terrain.heightAt(px, pz);
  // ...and never counts for more than its own height above the ground it sits on, so a pebble up a steep slope ahead
  // of her is a pebble, not a wall (slope test 2026-12-11: a 4 cm stone 15 cm upslope stopped her dead).
  const rockAbove = (px, pz, feet) => { const r = rel(px, pz); return r > 0.01 ? Math.min(surface(px, pz) - feet, r) : -Infinity; };
  // Her outline plus points inside it, so a narrow spike of rock can't slip between the outline points under her
  // middle (audit 2026-12-11).
  const INNER = [[0, 0], ...Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4) * birdRadius * 0.5, Math.sin((k * Math.PI) / 4) * birdRadius * 0.5])];
  function innerExcess(x, z, feet, reach) {
    let e = -Infinity;
    for (const [ox, oz] of INNER) e = Math.max(e, rockAbove(x + ox, z + oz, feet) - reach);
    return e;
  }
  function excess(x, z, feet, reach = STEP_UP) {
    let e = -Infinity;
    for (const [ox, oz] of RING) e = Math.max(e, rockAbove(x + ox, z + oz, feet) - reach);
    for (const [ox, oz] of INNER) e = Math.max(e, rockAbove(x + ox, z + oz, feet) - reach);
    return e;
  }
  // `wedged`: the bird already touches something out of reach (it stepped down beside a face, or a rock appeared
  // around it). Then any step that leaves less of it out of reach is allowed, so it can always get free.
  // `air`: the bird is in a jump, feet at `feet`; it may pass over anything up to AIR_CLEAR below them, no climbing.
  // Which way the rock that is out of reach lies from (x, z): the sum of the ring points standing too high.
  function towardHigh(x, z, feet, reach) {
    let vx = 0, vz = 0;
    for (const [ox, oz] of RING) { const e = rockAbove(x + ox, z + oz, feet) - reach; if (e > 0) { vx += ox * e; vz += oz * e; } }
    return [vx, vz];
  }
  function canGo(x, z, dx, dz, feet, wedged = 0, air = false, reach = air ? AIR_CLEAR : STEP_UP, from = null) {
    // Nothing beside or ahead may stand more than a step above the feet.
    const e = excess(x, z, feet, reach);
    if (wedged > 0) {
      // Getting free never means stepping up onto rock under her middle that is out of reach (audit 2026-12-11: the
      // escape let her climb onto the lower part of a boulder beside a taller part). Rock already under her middle
      // (she just stepped off a lip) may stay there while she moves away from it, or she stalls at every edge.
      if (from) {
        const ie = innerExcess(x, z, feet, reach); if (ie > 0 && ie > innerExcess(from[0], from[1], feet, reach) + 1e-3) return false;
        const st = standAt(x, z); if (st - feet > reach && st > standAt(from[0], from[1]) + 1e-3) return false; // never stand higher out of reach
      }
      if (e < wedged) return true;
      // Also free to move along or away from the rock touching her, never toward it (audit 2026-12-11: stepping
      // down beside a rock she stuck, because every step along it raised the overlap a few millimetres).
      if (!from) return false;
      const [vx, vz] = towardHigh(from[0], from[1], feet, reach);
      return vx * (x - from[0]) + vz * (z - from[1]) <= 0;
    }
    if (e > 0) return false;
    if (air) return true;
    // Ahead of the front edge, follow the surface until it turns gentle: that rise is the hop.
    const fx = x + dx * birdRadius, fz = z + dz * birdRadius;
    // Steepness is read over WINDOW (two samples), so one flat grid square on a steep face doesn't count as a ledge.
    const hs = [], onRock = [], rels = [];
    for (let d = 0; d <= LOOK_M + WINDOW + 1e-9; d += SAMPLE) { const px = fx + dx * d, pz = fz + dz * d; hs.push(surface(px, pz)); const r = rel(px, pz); rels.push(r); onRock.push(r > 0.01); }
    const span = Math.round(WINDOW / SAMPLE);
    for (let k = 0; k + span < hs.length; k++) {
      if (!onRock[k]) return true;                    // back on bare ground: the ground never blocks
      if (Math.min(hs[k] - feet, rels[k]) > reach) return false;
      if (hs[k + span] - hs[k] <= MAX_RISE * WINDOW) return true; // gentle (or going down) from here: reachable
    }
    return false;
  }

  return {
    // Where the bird stands at (x, z): the terrain or the top of a rock.
    // feet: her feet's height now, if known; then things above her head (eaves she is under) don't count.
    surfaceAt(x, z, feet) {
      refresh(x, z);
      head = feet === undefined ? Infinity : feet + HEAD;
      const y = standAt(x, z);
      head = Infinity;
      return y;
    },
    // Move from (x, z) by (dx, dz), stopping where the way up is too high and sliding along. Returns [x, z].
    // airFeet: the height of the bird's feet while it is in a jump (bird.js), or undefined on the ground.
    // walkCeil: on foot, the highest she may stand above the terrain (bird.js: 25 cm, or just above the rock she last
    // landed on), so she can't walk up a boulder's side however gentle; the jump gets her up there.
    // perched: she hopped or flew onto the rock she is on. Then she walks freely over its top (steps up to
    // ON_ROCK_STEP); otherwise, from the ground, she can never walk onto rock more than STEP_UP above the terrain,
    // however gently it slopes (Caitlin, 2026-12-11: "this isnt a rock the bird should be able to get on without a hop").
    move(x, z, dx, dz, airFeet, perched = false, feetNow) {
      const air = airFeet !== undefined;
      const reach = air ? AIR_CLEAR : perched ? ON_ROCK_STEP : STEP_UP;
      // (The old rule "never onto rock more than 10 cm above the ground" is gone: rock is walkable when no edge is more
      // than STEP_UP above her feet and it climbs no steeper than MAX_SLOPE_DEG, so boulders with steep sides still
      // need a hop, and a slab level with her feet doesn't.)
      const tooHigh = () => false;
      refresh(x, z);
      const len = Math.hypot(dx, dz);
      if (len < 1e-9) return [x, z];
      const steps = Math.ceil(len / MAX_STEP);
      const sx = dx / steps, sz = dz / steps, ux = dx / len, uz = dz / len;
      const feetHere = () => (air ? airFeet : standAt(x, z));
      // feetNow: her feet's height before the move (bird.js), so eaves above her head are left out from the start.
      head = feetNow === undefined ? Infinity : feetNow + HEAD;
      let feet = feetHere();
      head = feet + HEAD;
      for (let s = 0; s < steps; s++) {
        const wedged = Math.max(0, excess(x, z, feet, reach));
        if (canGo(x + sx, z + sz, ux, uz, feet, wedged, air, reach, [x, z]) && !tooHigh(x + sx, z + sz)) { x += sx; z += sz; feet = feetHere(); head = feet + HEAD; continue; }
        // Blocked: try turning the step a little, then more, to either side, shortened as it turns, so the bird
        // slides along the stone's edge instead of sticking to it.
        let moved = false;
        for (const a of SLIDE_ANGLES) {
          const c = Math.cos(a), sn = Math.sin(a);
          for (const side of [1, -1]) {
            const rx = ux * c - uz * sn * side, rz = ux * sn * side + uz * c;
            const tx = sx * c - sz * sn * side, tz = sx * sn * side + sz * c;
            if (canGo(x + tx * c, z + tz * c, rx, rz, feet, wedged, air, reach, [x, z]) && !tooHigh(x + tx * c, z + tz * c)) { x += tx * c; z += tz * c; moved = true; break; }
          }
          if (moved) break;
        }
        if (!moved) break;
        feet = feetHere(); head = feet + HEAD;
      }
      head = Infinity;
      return [x, z];
    },
    // The ?obstacles check view: dots on a 4 cm grid around (x, z) wherever rock stands above the terrain, coloured
    // by what she can do from where she stands now (feet height `feet`, `perched` as in move):
    // green walk onto it, yellow hop (up to hopReach), orange fly (up to flyReach), red out of reach.
    debugPoints(x, z, { feet = null, perched = false, hopReach = 0.3, flyReach = 1.2 } = {}, radius = 2.5, step = 0.04) {
      refresh(x, z);
      if (feet === null) feet = standAt(x, z);
      const pos = [], col = [];
      for (let pz = z - radius; pz <= z + radius; pz += step) {
        for (let px = x - radius; px <= x + radius; px += step) {
          const ground = terrain.heightAt(px, pz);
          const t = surface(px, pz);
          if (t <= ground + 0.01) continue;
          const up = Math.min(t - feet, t - ground);
          const walk = up <= (perched ? ON_ROCK_STEP : STEP_UP);
          const c = walk ? [0.2, 0.85, 0.3] : up <= hopReach ? [1, 0.85, 0.1] : up <= flyReach ? [1, 0.5, 0.1] : [1, 0.1, 0.1];
          pos.push(px, t + 0.01, pz);
          col.push(...c);
        }
      }
      return { pos, col };
    },
    // For the auto-flap (bird.js): how far the highest rock in a short strip ahead of her stands above `feet`
    // (from her middle out to a quarter metre past her front edge, a little wider than her, so a stone at her shoulder
    // that slows her counts too).
    // Returns { rise: above her feet, height: above the terrain at that spot }.
    riseAhead(x, z, dx, dz, feet) {
      refresh(x, z);
      let rise = -Infinity, height = -Infinity;
      for (let d = 0; d <= birdRadius + 0.25; d += 0.03) {
        for (const side of [-1.1, -0.55, 0, 0.55, 1.1]) {
          const px = x + dx * d - dz * side * birdRadius, pz = z + dz * d + dx * side * birdRadius;
          const t = surface(px, pz);
          const h = t - terrain.heightAt(px, pz);
          if (h > 0.01) { rise = Math.max(rise, Math.min(t - feet, h)); height = Math.max(height, h); }
        }
      }
      return { rise, height };
    },
    // For the check view's readout: the surface under her middle and the plain terrain there.
    surfaceUnder(x, z) { refresh(x, z); return { surface: surface(x, z), terrain: terrain.heightAt(x, z) }; },
  };
}
