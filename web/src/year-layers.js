// Year layers at Col de Balme: ski lifts, buildings, tracks, cows and the two groups of people.
// Everything comes from data/year-layers.json (lines and footprints from IGN BD TOPO, years from the
// year-layers design). This file only decides how each thing looks and how it comes and goes.
//
// How things appear (Caitlin's pick E, 2026-12-08):
// - Lifts and buildings: a bare-earth scar shows for a year, then the thing pops in.
// - Removals: the thing goes and its scar fades out over a few years.
// - Tracks: start narrow and widen; cows: the herd grows or shrinks one animal at a time.
// - A one-liner for each change (the events in the data file, shown by main.js).
//
// Shapes are built in code from the design sheets (lattice portals, towers, tube masts, button-lift poles,
// stone-and-wood sheds). The refuge and the 1958 top hut are meant to be replaced by Blender models later.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

// Look settings. Sizes in metres. Colours are design choices, picked from the reference images where we have them
// (design sheets 3 and 4, year-layers/2026-12-07-design-sheets.md).
const LIFT_LOOKS = {
  // 1958: box-lattice steel "goalpost" portals, 2-seat side-boarding chairs.
  chair1958: { pylon: 'portal', height: 9, arm: 4.2, color: '#7d8082', carrier: 'chair2', carrierColor: '#36424d', spacing: 34, station: 'hut' },
  // 1967: tall tapered lattice towers, red 4-seat Weber cabins.
  cabin1967: { pylon: 'tower', height: 14, arm: 5, color: '#5f6366', carrier: 'cabin', carrierColor: '#b8312a', spacing: 48, station: 'hut' },
  // 1992 and the future lifts: tubular single masts (Doppelmayr), 4-seat chairs.
  chair1992: { pylon: 'mast', height: 11, arm: 5.2, color: '#c3c7ca', carrier: 'chair4', carrierColor: '#2d3a44', spacing: 26, station: 'uni' },
  // Drag lifts: thin tube pylons with a short cross-arm (sheet 4).
  tow: { pylon: 'pole', height: 5, arm: 1.6, color: '#6d6f70', carrier: null, spacing: 0, station: 'drag' },
  tbar: { pylon: 'pole', height: 7.5, arm: 2.4, color: '#d9a21b', carrier: 'tbar', carrierColor: '#8a8d90', spacing: 14, station: 'drag' },
  button: { pylon: 'pole', height: 7.5, arm: 2.4, color: '#d9a21b', carrier: 'button', carrierColor: '#8a8d90', spacing: 12, station: 'drag' },
  button_short: { pylon: 'pole', height: 7.5, arm: 2.4, color: '#d9a21b', carrier: 'button', carrierColor: '#8a8d90', spacing: 12, station: 'drag', dropLast: true },
};

const BUILDING_LOOKS = {
  // Refuge stand-ins until the Blender model (sheet 1): shallow gable (about 27°), chimney, door facing the pass,
  // about 7 window bays per floor.
  hotel1864: { wall: '#cfc9bc', roof: '#5b5d60', storeys: 2, pitch: 27, chimney: true, door: true, windows: 7, shutter: '#4a4038' },
  refuge1952: { wall: '#c9c6bf', roof: '#6d7276', storeys: 2, pitch: 27, chimney: true, door: true, windows: 7, shutter: '#a3302a' },
  refuge2019: { wall: '#efede8', roof: '#3f4143', storeys: 2, pitch: 27, chimney: true, door: true, windows: 7, shutter: '#b8394a', solar: true },
  // French "Pavilion" (sheet 2): wooden chalet on a stone base, shallow red roof.
  pavilion: { wall: '#8a6440', base: '#8b857a', roof: '#9e3a2c', storeys: 1, pitch: 22, chimney: true, door: true, windows: 3, shutter: '#5a3e28' },
  inn_stone: { wall: '#8f897d', base: '#7e786d', roof: '#66645f', storeys: 2, pitch: 27, chimney: true, door: true, windows: 6, shutter: '#4a4038' },
  inn_stone_empty: { wall: '#837d72', base: '#77716a', roof: '#5e5a55', storeys: 2, pitch: 27, door: true, windows: 6, shutter: '#3e3830', sag: true },
  pavilion_empty: { wall: '#7d7466', base: '#837d72', roof: '#7a5048', storeys: 1, pitch: 22, door: true, windows: 3, shutter: '#4a4238', sag: true },
  // Alpage cow-sheds (sheet 5): low stone base, wooden upper part, shallow roof, a door on the long side.
  cowshed: { wall: '#7b5a3c', base: '#6f695f', roof: '#4f4c49', storeys: 1, low: true, pitch: 20, door: true, windows: 1, shutter: '#3a2a1e' },
  cowshed_weathered: { wall: '#6e6457', base: '#6a655c', roof: '#5f5a55', storeys: 1, low: true, pitch: 20, door: true, windows: 1, shutter: '#3a342e', sag: true },
  barn: { wall: '#7b5a3c', base: '#6f695f', roof: '#4a4744', storeys: 1, pitch: 22, door: 'wide', windows: 2, shutter: '#3a2a1e' },
  // 1958 top hut: small chalet with a pitched roof (Blender prop later).
  lifthut1958: { wall: '#7e5b3b', base: '#77726a', roof: '#5b5048', storeys: 1, low: true, pitch: 32, door: true, windows: 1, shutter: '#3a2a1e' },
  station: { wall: '#a9acae', roof: '#6c7074', storeys: 1, flat: true, door: 'wide' },
};

const SCAR_COLOR = '#7a6248';
const TRACK_COLOR = { gravel: '#9a8a6c', cart: '#85765c' };
const ROAD_LIFT = 0.12; // decals sit this far above the ground so they don't flicker

// Shared bits of geometry.
const unitBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

// Standard (PBR) materials, so stand-ins take the same sky light as the terrain (scene.environment in main.js).
function mat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra });
}

// A material that can fade (scars, footings, tracks).
function fadeMat(color) {
  return new THREE.MeshStandardMaterial({
    color, roughness: 1, metalness: 0, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

// Points spread evenly along a polyline, by distance. Returns [{x, z, ax, az}] where (ax, az) is the direction.
function along(line, count) {
  const seg = [];
  let total = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const d = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
    seg.push(d);
    total += d;
  }
  const out = [];
  for (let k = 0; k < count; k++) {
    let t = count === 1 ? 0 : (k / (count - 1)) * total;
    let i = 0;
    while (i < seg.length - 1 && t > seg[i]) { t -= seg[i]; i++; }
    const f = seg[i] ? Math.min(t / seg[i], 1) : 0;
    const [x0, z0] = line[i];
    const [x1, z1] = line[i + 1];
    const len = seg[i] || 1;
    out.push({ x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f, ax: (x1 - x0) / len, az: (z1 - z0) / len });
  }
  return { points: out, total };
}

// A flat ribbon that follows the ground (tracks, lift scars).
function ribbon(line, width, heightAt, step = 4) {
  const dense = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [x0, z0] = line[i];
    const [x1, z1] = line[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step));
    for (let k = 0; k < n; k++) dense.push([x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n]);
  }
  dense.push(line[line.length - 1]);
  const pos = [];
  const idx = [];
  for (let i = 0; i < dense.length; i++) {
    const a = dense[Math.max(0, i - 1)];
    const b = dense[Math.min(dense.length - 1, i + 1)];
    let dx = b[0] - a[0];
    let dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;
    for (const s of [-0.5, 0.5]) {
      const x = dense[i][0] - dz * s * width;
      const z = dense[i][1] + dx * s * width;
      pos.push(x, heightAt(x, z) + ROAD_LIFT, z);
    }
    if (i > 0) {
      const o = (i - 1) * 2;
      idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// A flat patch under a footprint ring (building scars, footings).
function patch(ring, heightAt, grow = 2) {
  const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length;
  const cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  const shape = new THREE.Shape(ring.map(([x, z]) => {
    const dx = x - cx;
    const dz = z - cz;
    const d = Math.hypot(dx, dz) || 1;
    return new THREE.Vector2(x + (dx / d) * grow, -(z + (dz / d) * grow));
  }));
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)) + ROAD_LIFT);
  g.computeVertexNormals();
  return g;
}

// Oriented box around a footprint: centre, length along the long side, width, and angle.
function footprintBox(ring) {
  const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length;
  const cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % ring.length];
    const ang = Math.atan2(z1 - z0, x1 - x0);
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const [x, z] of ring) {
      const u = (x - cx) * c + (z - cz) * s;
      const v = -(x - cx) * s + (z - cz) * c;
      minU = Math.min(minU, u); maxU = Math.max(maxU, u); minV = Math.min(minV, v); maxV = Math.max(maxV, v);
    }
    const area = (maxU - minU) * (maxV - minV);
    if (!best || area < best.area) {
      const mu = (minU + maxU) / 2;
      const mv = (minV + maxV) / 2;
      best = { area, ang, len: maxU - minU, wid: maxV - minV, x: cx + mu * c - mv * s, z: cz + mu * s + mv * c };
    }
  }
  if (best.wid > best.len) { [best.len, best.wid] = [best.wid, best.len]; best.ang += Math.PI / 2; }
  return best;
}

// ---- Geometry helpers -------------------------------------------------------------------------------------------

// Merge parts into one geometry with vertex colours: parts are [geometry, colour] (colour may be null = white).
// Keeps each pylon, carrier or building to one draw call.
function mergeParts(parts) {
  const pos = [];
  const nor = [];
  const col = [];
  const idx = [];
  let offset = 0;
  const c = new THREE.Color();
  for (const [g0, colour] of parts) {
    const g = g0.index ? g0 : g0.toNonIndexed();
    const p = g.attributes.position;
    const n = g.attributes.normal;
    c.set(colour || '#ffffff');
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push(c.r, c.g, c.b);
    }
    if (g.index) for (const i of g.index.array) idx.push(i + offset);
    else for (let i = 0; i < p.count; i++) idx.push(i + offset);
    offset += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setIndex(idx);
  return out;
}
const mergeBoxes = (geos) => mergeParts(geos.map((g) => [g, null]));
const vmat = (extra = {}) => mat('#ffffff', { vertexColors: true, ...extra });

// A box from point a to point b (a strut, leg or brace), thickness t.
const Y = new THREE.Vector3(0, 1, 0);
function bar(a, b, t) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const g = new THREE.BoxGeometry(t, len, t);
  const q = new THREE.Quaternion().setFromUnitVectors(Y, B.clone().sub(A).normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  return g;
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
const cyl = (r0, r1, h, x = 0, y = 0, z = 0, seg = 10) => new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y + h / 2, z);
// A sheave (pulley wheel) lying in the line's plane: axis across the line (local x).
const sheave = (r, x, y, z) => new THREE.CylinderGeometry(r, r, 0.12, 12).rotateZ(Math.PI / 2).translate(x, y, z);

// ---- Lift pylons (local frame: x across the line, y up, z along the line) ----------------------------------------

function pylonGeometry(L) {
  const h = L.height;
  const a = L.arm / 2;
  const parts = [];
  const steel = L.color;
  if (L.pylon === 'portal') {
    // Two box-lattice legs (four corner angles each, with rungs and X braces) joined by a lattice crossbar.
    for (const sx of [-1.7, 1.7]) {
      const w = 0.35;
      const corners = [[-w, -w], [w, -w], [w, w], [-w, w]];
      for (const [cx, cz] of corners) parts.push([bar([sx + cx, 0, cz], [sx + cx * 0.6, h, cz * 0.6], 0.07), steel]);
      for (let y = 0; y < h; y += 1.2) {
        parts.push([bar([sx - w, y, -w], [sx + w, y + 1.2, -w], 0.04), steel]);
        parts.push([bar([sx - w, y, w], [sx + w, y + 1.2, w], 0.04), steel]);
        parts.push([box(2 * w, 0.05, 0.05, sx, y, -w), steel]);
        parts.push([box(2 * w, 0.05, 0.05, sx, y, w), steel]);
      }
    }
    parts.push([box(L.arm, 0.12, 0.12, 0, h - 0.6, -0.25), steel], [box(L.arm, 0.12, 0.12, 0, h - 0.6, 0.25), steel]);
    parts.push([box(L.arm, 0.12, 0.12, 0, h, -0.25), steel], [box(L.arm, 0.12, 0.12, 0, h, 0.25), steel]);
    for (let x = -a; x < a; x += 0.7) parts.push([bar([x, h - 0.6, 0], [x + 0.7, h, 0], 0.05), steel]);
  } else if (L.pylon === 'tower') {
    // Four tapering legs with horizontal rings and X bracing, a head frame and arm.
    const b0 = 1.6;
    const b1 = 0.45;
    const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const at = (y, i) => { const s = b0 + (b1 - b0) * (y / h); return [legs[i][0] * s, y, legs[i][1] * s]; };
    for (let i = 0; i < 4; i++) parts.push([bar(at(0, i), at(h, i), 0.12), steel]);
    const step = 1.75;
    for (let y = 0; y < h - 0.1; y += step) {
      const y2 = Math.min(h, y + step);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        parts.push([bar(at(y2, i), at(y2, j), 0.06), steel]);
        parts.push([bar(at(y, i), at(y2, j), 0.04), steel]);
        parts.push([bar(at(y, j), at(y2, i), 0.04), steel]);
      }
    }
    parts.push([box(L.arm, 0.35, 0.5, 0, h, 0), steel]);
    parts.push([bar([-a + 0.3, h, 0], [0, h + 1.2, 0], 0.1), steel], [bar([a - 0.3, h, 0], [0, h + 1.2, 0], 0.1), steel]);
  } else if (L.pylon === 'mast') {
    // Tube mast on a concrete footing, cross-arm, sheave trains at both ends, a ladder.
    parts.push([box(1.6, 0.6, 1.6, 0, -0.3, 0), '#9a9890']);
    parts.push([cyl(0.38, 0.5, h, 0, 0, 0, 14), steel]);
    parts.push([box(L.arm, 0.4, 0.4, 0, h, 0), steel]);
    for (const sx of [-a + 0.2, a - 0.2]) {
      parts.push([box(0.18, 0.18, 2.2, sx, h - 0.35, 0), '#53585c']);
      for (const z of [-0.8, -0.27, 0.27, 0.8]) parts.push([sheave(0.2, sx, h - 0.35, z), '#2c3033']);
    }
    for (let y = 0.5; y < h; y += 0.35) parts.push([box(0.4, 0.03, 0.03, 0, y, -0.5), '#8d9296']);
    parts.push([box(0.03, h - 0.4, 0.03, -0.2, 0.4, -0.5), '#8d9296'], [box(0.03, h - 0.4, 0.03, 0.2, 0.4, -0.5), '#8d9296']);
  } else {
    // Drag lift: a thin tube, a short cross-arm to one side, one sheave on each side.
    parts.push([box(0.8, 0.4, 0.8, 0, -0.2, 0), '#9a9890']);
    parts.push([cyl(0.13, 0.17, h, 0, 0, 0, 8), steel]);
    parts.push([box(L.arm, 0.14, 0.14, 0, h - 0.2, 0), steel]);
    for (const sx of [-a, a]) parts.push([sheave(0.25, sx, h - 0.45, 0), '#2c3033']);
  }
  return mergeParts(parts);
}

// Carriers hang from (0, 0, 0) on the cable, local frame as above.
function carrierGeometry(L) {
  const c = L.carrierColor;
  const grey = '#6c7175';
  if (L.carrier === 'cabin') {
    // Weber 4-seat cabin: red box, a pale window band, a hanger arm and grip.
    return mergeParts([
      [box(0.12, 1.4, 0.12, 0, -1.4, 0), grey],
      [box(0.5, 0.15, 0.3, 0, -0.1, 0), grey],
      [box(1.5, 0.95, 1.6, 0, -3.2, 0), c],
      [box(1.52, 0.55, 1.62, 0, -2.25, 0), '#cfd8dc'],
      [box(1.4, 0.15, 1.5, 0, -1.7, 0), c],
    ]);
  }
  if (L.carrier === 'chair2' || L.carrier === 'chair4') {
    const w = L.carrier === 'chair2' ? 1.15 : 2.2;
    return mergeParts([
      [box(0.08, 2.2, 0.08, 0, -2.2, 0), grey],
      [box(w, 0.08, 0.08, 0, -2.2, 0), grey],
      [box(w, 0.1, 0.55, 0, -2.4, 0.15), c],
      [box(w, 0.6, 0.08, 0, -2.35, -0.1), c],
      [box(w, 0.05, 0.05, 0, -1.75, 0.5), grey], // safety bar
    ]);
  }
  if (L.carrier === 'tbar') {
    return mergeParts([[box(0.06, 2.2, 0.06, 0, -2.6, 0), c], [box(1.1, 0.07, 0.07, 0, -2.6, 0), c]]);
  }
  if (L.carrier === 'button') {
    // Telescopic pole with a round platter at the bottom (Poma button lift).
    return mergeParts([
      [box(0.05, 2.4, 0.05, 0, -2.6, 0), c],
      [new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12).translate(0, -2.6, 0), '#e2e2e2'],
    ]);
  }
  return null;
}

// Stations, local frame: x across the line, z along it (+z toward the other end).
function stationGeometry(L, top) {
  if (L.station === 'uni') {
    // Low steel return station (Doppelmayr "Uni"): a long canopy over a big bull-wheel.
    return mergeParts([
      [box(1.2, 3.5, 1.2, 0, 0, 0), '#9a9890'],
      [new THREE.CylinderGeometry(2.6, 2.6, 0.25, 24).translate(0, 4.3, 0), '#3b4044'],
      [box(6.4, 0.5, 11, 0, 4.6, top ? 1.5 : -1.5), '#b9bdc0'],
      [box(6.6, 0.12, 11.2, 0, 5.1, top ? 1.5 : -1.5), '#c9302c'],
      [box(1.2, 2.4, 1.2, 2.6, 0, top ? 4 : -4), '#9a9890'],
      [box(1.2, 2.4, 1.2, -2.6, 0, top ? 4 : -4), '#9a9890'],
      [box(2.4, 2.5, 2.2, 3.6, 0, top ? -2 : 2), '#a9acae'],
    ]);
  }
  if (L.station === 'hut') {
    // 1958 and 1967 terminals: an open drive frame over the bull-wheel (the top hut is its own building).
    return mergeParts([
      [box(0.4, 4.5, 0.4, -2, 0, 0), L.color], [box(0.4, 4.5, 0.4, 2, 0, 0), L.color],
      [box(4.6, 0.4, 0.6, 0, 4.5, 0), L.color],
      [new THREE.CylinderGeometry(2.1, 2.1, 0.2, 20).translate(0, 4.2, top ? 1.5 : -1.5), '#3b4044'],
    ]);
  }
  // Drag lifts: an engine hut at the bottom, a pulley frame at the top (sheet 4).
  if (top) {
    return mergeParts([
      [bar([-1.4, 0, -0.8], [0, 4.6, 0], 0.18), L.color], [bar([1.4, 0, -0.8], [0, 4.6, 0], 0.18), L.color],
      [bar([0, 0, 1.2], [0, 4.6, 0], 0.18), L.color],
      [new THREE.CylinderGeometry(1.2, 1.2, 0.15, 18).translate(0, 4.4, 0), '#2c3033'],
    ]);
  }
  return mergeParts([
    [box(3.4, 2.6, 2.8, -3, 0, -1), '#8d7a62'],
    [new THREE.BoxGeometry(3.8, 0.2, 3.2).rotateX(0.18).translate(-3, 2.85, -1), '#5b5048'],
    [bar([-0.8, 0, 0], [0, 4.2, 0.4], 0.2), L.color], [bar([0.8, 0, 0], [0, 4.2, 0.4], 0.2), L.color],
    [new THREE.CylinderGeometry(1.2, 1.2, 0.15, 18).translate(0, 4.1, 0.4), '#2c3033'],
  ]);
}

// Cable from a to b with a slight sag (about 2% of the span at mid-span), as points.
function sagged(a, b, out) {
  const span = a.distanceTo(b);
  const n = Math.max(2, Math.ceil(span / 10));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const p = a.clone().lerp(b, t);
    p.y -= 4 * 0.02 * span * t * (1 - t);
    out.push(p);
  }
}

// One lift in one look: pylons, two cables (up and down), carriers on both, stations at both ends.
function liftMesh(lift, look, heightAt) {
  const L = LIFT_LOOKS[look];
  const group = new THREE.Group();
  const n = lift.pylons + 2;
  const { points } = along(lift.line, n);
  const pylonPts = points.slice(1, L.dropLast ? -2 : -1);
  const rotFor = (p) => new THREE.Quaternion().setFromAxisAngle(Y, Math.atan2(p.ax, p.az));

  const pylons = new THREE.InstancedMesh(pylonGeometry(L), vmat(), Math.max(1, pylonPts.length));
  const m = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1);
  const tops = [];
  pylonPts.forEach((p, i) => {
    const y = heightAt(p.x, p.z);
    m.compose(new THREE.Vector3(p.x, y, p.z), rotFor(p), one);
    pylons.setMatrixAt(i, m);
    tops.push({ p, y: y + L.height - (L.pylon === 'mast' || L.pylon === 'pole' ? 0.45 : 0) });
  });
  pylons.count = pylonPts.length;
  group.add(pylons);

  // Stations: bottom is the first point of the line, top the last (IGN lines run in either direction, so the
  // higher end is the top).
  const ends = [points[0], points[points.length - 1]];
  const hi = heightAt(ends[0].x, ends[0].z) > heightAt(ends[1].x, ends[1].z) ? 0 : 1;
  const stationTop = L.station === 'uni' ? 4.3 : L.station === 'hut' ? 4.2 : 4.2;
  ends.forEach((p, k) => {
    const g = stationGeometry(L, k === hi);
    const st = new THREE.Mesh(g, vmat());
    // Face the station along the line, pointing toward the other end.
    const dir = k === 0 ? p : { ax: -p.ax, az: -p.az };
    st.quaternion.copy(rotFor(dir));
    st.position.set(p.x, heightAt(p.x, p.z) - 0.2, p.z);
    group.add(st);
  });

  // Two cables, one at each end of the cross-arm.
  const sides = [-1, 1].map((s) => {
    const off = (p, w) => [p.x + p.az * s * w, p.z - p.ax * s * w];
    const pts = [];
    const [x0, z0] = off(ends[0], L.arm / 2);
    pts.push(new THREE.Vector3(x0, heightAt(ends[0].x, ends[0].z) + stationTop, z0));
    for (const t of tops) {
      const [x, z] = off(t.p, L.arm / 2);
      sagged(pts[pts.length - 1], new THREE.Vector3(x, t.y, z), pts);
    }
    if (!L.dropLast) {
      const [x1, z1] = off(ends[1], L.arm / 2);
      sagged(pts[pts.length - 1], new THREE.Vector3(x1, heightAt(ends[1].x, ends[1].z) + stationTop, z1), pts);
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#262626' })));
    return pts;
  });

  // Carriers on both cables. Drag lifts only carry poles on the uphill side.
  const cGeo = carrierGeometry(L);
  if (cGeo) {
    const carriers = [];
    sides.forEach((pts, k) => {
      if ((L.carrier === 'tbar' || L.carrier === 'button') && k === 1) return;
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      const count = Math.floor(curve.getLength() / L.spacing);
      const mesh = new THREE.InstancedMesh(cGeo, vmat(), Math.max(1, count));
      group.add(mesh);
      carriers.push({ mesh, curve, count, dir: k === 0 ? 1 : -1 });
    });
    group.userData.carriers = carriers;
  }
  return group;
}

// ---- Buildings ---------------------------------------------------------------------------------------------------

// A building from its footprint: optional stone base, walls, gable roof (or flat), door, windows with shutters,
// chimney, solar panels; "sag" bends the roof ridge a little for an empty or weathered building.
function buildingMesh(ring, height, look, heightAt) {
  const L = BUILDING_LOOKS[look];
  const fp = footprintBox(ring);
  const c = Math.cos(fp.ang);
  const s = Math.sin(fp.ang);
  // Sit the floor on the uphill side so no wall is buried in the slope; a stone
  // foundation fills down to the lowest corner (as alpine buildings on slopes do).
  let lo = Infinity;
  let hi = -Infinity;
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const x = fp.x + (u * fp.len / 2) * c - (v * fp.wid / 2) * s;
    const z = fp.z + (u * fp.len / 2) * s + (v * fp.wid / 2) * c;
    const h = heightAt(x, z);
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
  }
  const base = hi + 0.15;
  const drop = base - lo + 0.6;
  const len = fp.len;
  const wid = fp.wid;
  const wallH = L.flat ? Math.max(height, 3) : (L.low ? 2.6 : 3 * L.storeys);
  const parts = [];
  parts.push([box(len, wallH, wid, 0, 0, 0), L.wall]);
  parts.push([box(len + 0.12, drop + (L.base ? 1.3 : 0.25), wid + 0.12, 0, -drop, 0), L.base || '#8b857a']);

  if (L.flat) {
    parts.push([box(len + 0.4, 0.3, wid + 0.4, 0, wallH, 0), L.roof]);
  } else {
    const half = wid / 2 + 0.5;
    const rise = half * Math.tan(((L.pitch || 25) * Math.PI) / 180);
    const slope = Math.hypot(half, rise);
    const tilt = Math.atan2(rise, half);
    for (const side of [-1, 1]) {
      const g = new THREE.BoxGeometry(len + 0.8, 0.16, slope);
      g.rotateX(side * tilt).translate(0, wallH + rise / 2, (side * half) / 2);
      if (L.sag) {
        // Pull the middle of the ridge down a little.
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - 0.35 * (1 - (2 * p.getX(i) / (len + 0.8)) ** 2));
        g.computeVertexNormals();
      }
      parts.push([g, L.roof]);
    }
    // Gable ends.
    const gable = new THREE.Shape([new THREE.Vector2(-wid / 2, 0), new THREE.Vector2(wid / 2, 0), new THREE.Vector2(0, rise * (wid / 2) / half)]);
    for (const end of [-1, 1]) {
      const g = new THREE.ShapeGeometry(gable).rotateY(end * Math.PI / 2).translate(end * len / 2, wallH, 0);
      parts.push([g, L.wall]);
    }
    if (L.chimney) parts.push([box(0.7, rise + 1.1, 0.7, len * 0.28, wallH, -0.6), '#77736d']);
    if (L.solar) {
      const g = new THREE.BoxGeometry(len * 0.6, 0.08, slope * 0.6).rotateX(tilt).translate(0, wallH + rise * 0.5 + 0.12, half * 0.5);
      parts.push([g, '#1f2c44']);
    }
  }
  // Door on the +z long side (for the refuge, the side toward the pass), windows with shutters along both sides.
  if (L.door) {
    const dw = L.door === 'wide' ? Math.min(3.2, len * 0.4) : 1.1;
    parts.push([box(dw, 2.1, 0.1, L.door === 'wide' ? 0 : -len * 0.12, 0, wid / 2 + 0.03), '#3b2a1c']);
  }
  const bays = L.windows || 0;
  for (let st = 0; st < (bays ? L.storeys : 0); st++) {
    for (let i = 0; i < bays; i++) {
      const x = -len / 2 + (i + 0.5) * (len / bays);
      for (const side of [-1, 1]) {
        if (side === 1 && st === 0 && L.door && L.door !== 'wide' && Math.abs(x + len * 0.12) < 1.2) continue;
        const y = (L.low ? 1.3 : 1.0) + st * 3;
        const z = side * (wid / 2 + 0.04);
        parts.push([box(0.8, 1.0, 0.06, x, y, z), '#2a2e33']);
        parts.push([box(0.4, 1.1, 0.06, x - 0.62, y - 0.05, z), L.shutter]);
        parts.push([box(0.4, 1.1, 0.06, x + 0.62, y - 0.05, z), L.shutter]);
      }
    }
  }
  const mesh = new THREE.Mesh(mergeParts(parts), vmat());
  mesh.position.set(fp.x, base, fp.z);
  mesh.rotation.y = -fp.ang;
  return mesh;
}


// Looks that come from Blender models (baked PBR maps: albedo, roughness, normal) instead of code boxes.
// Blender buildings: GLB file, the model's full plan in its own frame (Blender x = east, y = north;
// lean-tos and sheds included, plus a strip by the door), the main block size for the foundation, and a
// gravel apron (or null). Measured from refuge.blend.
const REFUGE_PLAN = { x0: -14.2, x1: 13.0, y0: -6.2, y1: 7.6 };
const INN_PLAN = { x0: -8.7, x1: 11.8, y0: -5.6, y1: 4.7 };
const PAV_PLAN = { x0: -5.9, x1: 5.9, y0: -4.8, y1: 4.3 };
const MODEL_LOOKS = {
  hotel1864: { file: 'refuge_1864.glb', plan: REFUGE_PLAN, block: [20.9, 10.3], plinth: 0.6, apron: { x0: 10.4, x1: 13.0, y0: -2.5, y1: 2.5 } },
  refuge1952: { file: 'refuge_1952.glb', plan: REFUGE_PLAN, block: [20.9, 10.3], plinth: 0.6, apron: { x0: 10.4, x1: 13.0, y0: -3.5, y1: 3.5 } },
  refuge2019: { file: 'refuge_2019.glb', plan: REFUGE_PLAN, block: [20.9, 10.3], plinth: 0.6, apron: { x0: 10.4, x1: 13.0, y0: -6.2, y1: 4.0 } },
  inn_stone: { file: 'second_inn_stone.glb', plan: INN_PLAN, block: [17.0, 9.0], plinth: 3.0, apron: null },
  inn_stone_empty: { file: 'second_inn_empty.glb', plan: INN_PLAN, block: [17.0, 9.0], plinth: 3.0, apron: null },
  pavilion: { file: 'pavilion_inuse.glb', plan: PAV_PLAN, block: [10.1, 7.1], plinth: 2.5, apron: null },
  pavilion_empty: { file: 'pavilion_ruin.glb', plan: PAV_PLAN, block: [10.1, 7.1], plinth: 2.5, apron: null },
};
const MODEL_BASE = new URL('../../world/exports/buildings/', import.meta.url);
const gltfLoader = new GLTFLoader();

// Cow models: file, scale to 1.30 m at the withers (Abondance; cows design doc 12-11), the walk clip, and how fast
// that clip's hooves move backward while on the ground, in m/s at scale 1 (measured 12-11, median of the 8 foot bones).
// The clip is played at the speed where that matches the cow's own speed, so hooves don't slide (Caitlin 12-11: the cows
// "moonwalk"). cattle_Fwalk is the calmer walk; the black cow's "Walking" clip slides its feet inside the clip itself.
// The brown cow only has "Walking".
const COW_MODELS = {
  spotted: { file: 'cow-spotted.glb', scale: 1.07, walk: 'cattle_Fwalk', stance: 0.70, mouth: 0.24 },
  black: { file: 'cow-black.glb', scale: 1.13, walk: 'cattle_Fwalk', stance: 0.74, mouth: 0.25 },
  brown: { file: 'cow-brown.glb', scale: 1.06, walk: 'Walking', stance: 1.26, mouth: 0.23 },
  white_grey: { file: 'cow-white-grey.glb', scale: 1.06, walk: 'cattle_Fwalk', stance: 0.72, mouth: 0.23 },
};
const COW_BASE = new URL('../../world/exports/animals/', import.meta.url);
const COW_SPEED = 0.7;      // m/s along the ground, an easy grazing walk [judgement]

// Grazing (Caitlin 12-12: "less meandering around and more grazing"; then "brown is like inside the grass and
// black just looks like shes draping her head like shes sad"). None of the cow files has a grazing clip, so the
// head is lowered in code on top of whatever clip plays: the neck base slides down-forward (shift, m at model
// scale) and swings down (neck), the upper neck (mid) and the head (head) turn so the muzzle reaches forward to
// the grass tops (~12 cm above the hooves) with the face about 60 deg below level, not tucked under.
// Degrees, searched and checked on side renders 12-12. The black cow's neck is rigged differently (no neck_02,
// its neck skin follows the chest) and every way down looked hanging, so it does not graze.
// 12-12 later (her "makes the neck part all stretched out when she eats"): the neck slide is halved to 0.15 m,
// so the muzzle stops at the grass tops (~20 cm above the hooves) instead of reaching the ground.
// 12-12 afternoon (her "white cow and brown cow i notice down dip low enough to eat"): the reach comes from
// bending, not sliding. A slide of 0.2-0.25 m reached the ground but stretched the shoulders (her 12-12 16:47
// "back to this stretched look"), so the slide is back at 0.15 and the chest tilt and neck/head bend do the rest:
// nose 6-12 cm above the soil (down in the grass), face ~65-70 deg down, muzzle 0.2-0.5 m ahead of the hooves.
// Bending the neck alone tucked the head between the legs.
const GRAZE = {
  spotted: { shift: 0.15, chest: 22, neck: 75, mid: -30, head: -25 },
  brown: { shift: 0.15, chest: 30, neck: 60, mid: -10, head: -10 },
  white_grey: { shift: 0.15, chest: 22, neck: 75, mid: -30, head: -25 },
};
const GRAZE_RATE = 0.7;     // head moves between up and down in ~1.5 s [judgement]
const _gq = new THREE.Quaternion(), _gr = new THREE.Quaternion(), _ga = new THREE.Vector3(), _gm = new THREE.Matrix4(), _go = new THREE.Vector3();
const SIDE = new THREE.Vector3(1, 0, 0), UPAX = new THREE.Vector3(0, 1, 0);

// Turn a bone about one of the cow's own axes (model X = side, model Y = up) by ang radians.
function pitchBone(root, bone, ang, axis = SIDE) {
  if (!bone || !ang) return;
  root.getWorldQuaternion(_gr);
  bone.parent.getWorldQuaternion(_gq);
  _ga.copy(axis).applyQuaternion(_gr).applyQuaternion(_gq.invert());
  bone.quaternion.premultiply(_gq.setFromAxisAngle(_ga, ang));
  bone.updateMatrixWorld(true);
}

// Slide a bone down and forward in the cow's own frame (dist in model metres).
function shiftBone(root, bone, dist) {
  if (!bone || !dist) return;
  bone.parent.updateWorldMatrix(true, false);
  _gm.copy(bone.parent.matrixWorld).invert();
  const s = root.scale.x;
  _ga.set(0, -0.6 * dist * s, 0.8 * dist * s).applyQuaternion(root.getWorldQuaternion(_gr)).add(root.getWorldPosition(_go)).applyMatrix4(_gm);
  _go.copy(root.getWorldPosition(_go)).applyMatrix4(_gm);
  bone.position.add(_ga.sub(_go));
  bone.updateMatrixWorld(true);
}

// Bones the grazing pose touches, with their clip-free rest values, so the pose never piles up frame on frame.
// Skin fixes made at load, on the model's one shared geometry (Caitlin 12-12: "the bell morphs to a blob. it
// should just dangle"; the chest "looking amorphic" on the walk; the collar stretched). In these Meshy rigs the
// bell and the lower collar are skinned to a chain of bones that hangs off the HEAD, mixed with the chest and
// neck, so they smear whenever the head moves; the brisket between the front legs is skinned to the legs.
// - Bell (her 07:16: "the bells need to be separate from the body of the cow ... remember that gravity exists and
//   these bells should dangle"): the bell's triangles (picked by place: under the collar, in front of the chest;
//   sizes read off the models 12-12) are cut out of the cow's skin into a solid piece of their own. It hangs from
//   a point on the bottom of the collar and swings as a pendulum under gravity (swingBell), kept outside the
//   neck, the chest and the ground.
// - Collar: weights on the head-hung chain move to the neck bones the same vertex already uses.
// - Chest: between the front legs, above the elbows, most of the leg weight moves to the chest bone.
const BELL = { spotted: { top: 0.10 }, brown: { top: 0.09 }, black: { top: 0.10 }, white_grey: { top: 0.10 } };
const STRAP_BONE = /^(jaw|jaw_01|head_01|head_02|head_03|head_04)$/; // the chain the bell + collar hang on
const bellCut = {};
// The collar band on each model (Caitlin 12-12: "like the bell it needs to be treated separate from the skin of
// the cow"): a slab across the neck, centre c (x = the head's x), facing n, half as thick as hw, read off renders
// of each model with the band marked 12-12. White's and black's plain leather bands curve, so there the slab is
// widened to `wide` for skin in the leather's colour.
const COLLAR = {
  spotted: { c: [0.3, 0.45], n: [0, 0.26, 0.97], hw: 0.05 },
  brown: { c: [0.3, 0.445], n: [0, 0.24, 0.97], hw: 0.045 },
  white_grey: { c: [0.3, 0.425], n: [0, 0.36, 0.93], hw: 0.025, wide: 0.09, leather: (r, g, b) => Math.max(r, g, b) < 100 },
  black: { c: [0.33, 0.455], n: [0, 0.36, 0.93], hw: 0.025, wide: 0.08, leather: (r, g, b) => r > 100 && r - b > 25 },
};
const COLLAR_FEATHER = 0.015; // fur this close to the band follows it half way, so the seam doesn't tear
// what fur looks like on each cow's colour map (r, g, b 0-255), so the bell cut leaves it on the cow
const FUR = {
  spotted: (r, g, b) => (r > 170 && g > 160 && b > 150 && r - b < 40) || (r > 120 && r - b > 70 && g < r * 0.6),
  brown: (r, g, b) => r > 120 && r - b > 35 && g > r * 0.6 && Math.abs(r - g) > 12,
  white_grey: (r, g, b) => r > 165 && g > 165 && b > 160 && Math.max(r, g, b) - Math.min(r, g, b) < 30,
};
// read a texture's pixels at a mesh vertex's uv (glTF maps are not flipped)
function texReader(tex, ch = 0) {
  const img = tex && tex.image;
  if (!img || !img.width) return Object.assign(() => 0, { ok: false, rgb: () => [0, 0, 0] });
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
  const px = cx.getImageData(0, 0, img.width, img.height).data, w = img.width, h = img.height;
  const at = (UV, i) => { const x = Math.min(w - 1, Math.max(0, Math.floor(UV.getX(i) * w))), y = Math.min(h - 1, Math.max(0, Math.floor(UV.getY(i) * h))); return (y * w + x) * 4; };
  const f = (UV, i) => px[at(UV, i) + ch] / 255;
  f.ok = true; f.rgb = (UV, i) => { const o = at(UV, i); return [px[o], px[o + 1], px[o + 2]]; };
  return f;
}   // per colour: the bell cut out of the skin, hung as its own piece

function fixSkin(scene, colour) {
  let mesh = null;
  scene.traverse((o) => { if (!mesh && o.isSkinnedMesh) mesh = o; });
  if (!mesh) return;
  scene.updateMatrixWorld(true);
  const sk = mesh.skeleton, names = sk.bones.map((b) => b.name);
  const idx = (n) => names.indexOf(n);
  const head = sk.bones[idx('head')], hw = new THREE.Vector3(); head.getWorldPosition(hw);
  // white-grey: head_01/02 are collar, head_05/07 are face; only the bones listed are treated as strap
  const strap = names.map((n) => STRAP_BONE.test(n) && !(colour !== 'white_grey' && /^head_0/.test(n)));
  const legs = names.map((n) => /^(clavicle|frontUpr)/.test(n));
  const chest = idx('chest'), neckFallback = idx('neck1') >= 0 ? idx('neck1') : idx('neck_01');
  const geo = mesh.geometry, P = geo.attributes.position, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  const G = ['X', 'Y', 'Z', 'W'], v = new THREE.Vector3(), sm = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const top = (BELL[colour] || BELL.spotted).top;
  // bell centre line: the lowest skin in front of the chest near the midline
  let bx = 0, bz = 0, bn = 0, ybot = 1;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld); if (Math.abs(v.x - hw.x) < 0.08 && v.z > 0.38 && v.y > -0.3 && v.y < top) ybot = Math.min(ybot, v.y); }
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld); if (Math.abs(v.x - hw.x) < 0.08 && v.z > 0.38 && v.y < ybot + 0.05 && v.y > -0.3) { bx += v.x; bz += v.z; bn++; } }
  bx /= bn; bz /= bn;
  const inBell = (p) => Math.abs(p.x - bx) < 0.14 && p.z > 0.37 && p.y < top && p.y >= ybot - 0.03; // roomy: what is not metal is sorted out below
  // the bone the bell hangs from: what the collar skin just above the bell top mostly follows (not the strap chain)
  const pull = new Float32Array(sk.bones.length);
  const W = [0, 0, 0, 0], I = [0, 0, 0, 0];
  const read = (i) => { for (let k = 0; k < 4; k++) { W[k] = SW['get' + G[k]](i); I[k] = SI['get' + G[k]](i); } };
  const write = (i) => { const t = W[0] + W[1] + W[2] + W[3] || 1; for (let k = 0; k < 4; k++) { SW['set' + G[k]](i, W[k] / t); SI['set' + G[k]](i, I[k]); } };
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld);
    if (Math.abs(v.x - bx) < 0.1 && v.y > top && v.y < top + 0.08 && v.z > 0.37) { read(i); for (let k = 0; k < 4; k++) if (!strap[I[k]]) pull[I[k]] += W[k]; }
  }
  // the bell hangs from the collar, and the collar rides on the neck (12-12: picking the bone by the skin above
  // the bell chose the chest, so the bell stayed put when she bent down to eat)
  const collarBone = idx('neck_02') >= 0 ? idx('neck_02') : neckFallback;
  void pull;
  const hinge = new THREE.Vector3(bx, top, bz);
  // the collar band: 1 inside it, falling to 0 over COLLAR_FEATHER beside it, below the bell top nothing
  const CB = COLLAR[colour], bandN = CB ? new THREE.Vector3(...CB.n).normalize() : null, bandC = CB ? new THREE.Vector3(hw.x, CB.c[0], CB.c[1]) : null;
  const albedoC = CB && CB.leather ? texReader(mesh.material.map) : null, _bd = new THREE.Vector3();
  // the bell hangs from the front of the band, at the bell top (brown's first guess sat 7 cm back, inside her chest)
  if (CB) hinge.z = bandC.z - bandN.y * (top - bandC.y) / bandN.z;
  const inBand = (p, i) => {
    if (!CB || p.y <= top) return 0;
    _bd.subVectors(p, bandC); const d = Math.abs(_bd.dot(bandN)); if (_bd.addScaledVector(bandN, -_bd.dot(bandN)).length() > 0.4) return 0;
    if (d < CB.hw) return 1;
    if (albedoC && albedoC.ok && d < CB.wide) { const [r, g, b] = albedoC.rgb(geo.attributes.uv, i); if (CB.leather(r, g, b)) return 1; }
    return d < CB.hw + COLLAR_FEATHER ? 0.5 * (1 - (d - CB.hw) / COLLAR_FEATHER) : 0;
  };
  const toGeom = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
  let nb = 0, ns = 0, nc = 0;
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld);
    read(i);
    if (inBell(v)) nb++; // the bell itself is cut out below; skin left at its edge still gets the collar fix
    // the short hanger between the collar and the bell rides with the collar, so it can't stretch into streaks
    if (Math.abs(v.x - bx) < 0.08 && v.y >= top && v.y < top + 0.08 && v.z > 0.42 && v.z < 0.6) { W[0] = 1; I[0] = collarBone; W[1] = W[2] = W[3] = 0; I[1] = I[2] = I[3] = 0; write(i); ns++; continue; }
    // the collar band itself is stiff: all of it rides on the neck bone it sits on, so it never stretches
    const band = inBand(v, i);
    if (band >= 1) { W[0] = 1; I[0] = collarBone; W[1] = W[2] = W[3] = 0; I[1] = I[2] = I[3] = 0; write(i); ns++; continue; }
    // collar: strap-chain weight goes to the neck bone the collar sits on
    let sw = 0;
    for (let k = 0; k < 4; k++) if (strap[I[k]]) { sw += W[k]; I[k] = collarBone; }
    if (sw > 0) { write(i); ns++; read(i); }
    if (band > 0) { // fur just beside the band: part way onto the collar bone
      let ci = I.indexOf(collarBone); if (ci < 0 || W[ci] === 0) { ci = 0; for (let j = 1; j < 4; j++) if (W[j] < W[ci]) ci = j; }
      for (let j = 0; j < 4; j++) if (j !== ci) W[j] *= 1 - band;
      W[ci] = (I[ci] === collarBone ? W[ci] * (1 - band) : 0) + band; I[ci] = collarBone; write(i); read(i);
    }
    // chest: between the front legs, above the elbows
    if (chest >= 0 && v.z > 0.15 && v.y > -0.32) {
      const k = 0.8 * sm((0.2 - Math.abs(v.x - hw.x)) / 0.12) * sm((v.y + 0.32) / 0.15);
      if (k > 0.01) {
        let moved = 0, ci = -1;
        for (let j = 0; j < 4; j++) { if (legs[I[j]]) { moved += W[j] * k; W[j] *= 1 - k; } if (I[j] === chest && W[j] > 0) ci = j; }
        if (moved > 0) {
          if (ci < 0) { let lo = 0; for (let j = 1; j < 4; j++) if (W[j] < W[lo]) lo = j; moved += W[lo]; I[lo] = chest; W[lo] = 0; ci = lo; }
          W[ci] += moved; write(i); nc++;
        }
      }
    }
  }
  SI.needsUpdate = true; SW.needsUpdate = true;
  // cut the bell: triangles with all three corners in the bell leave the skin and become their own geometry,
  // in model metres with the hinge at the origin
  const index = geo.index ? geo.index.array : Array.from({ length: P.count }, (_, i) => i);
  const keep = [], bellTris = [];
  const isBell = new Uint8Array(P.count);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld); isBell[i] = inBell(v) ? 1 : 0; }
  // the box also catches chest skin (12-12: brown's cut bell dragged shards of fur along). The bell is the metal
  // in the box: read the model's own metal and colour maps, keep metal triangles and the dark inside of the bell
  // within the metal's reach, and leave fur on the cow.
  const UVa = geo.attributes.uv, mat = mesh.material;
  const metal = texReader(mat.metalnessMap, 2), albedo = texReader(mat.map);
  const triMetal = (a, b, c) => (metal(UVa, a) + metal(UVa, b) + metal(UVa, c)) / 3;
  const fur = FUR[colour] || FUR.spotted;
  const isFur = (a) => { const [r, g, b] = albedo.rgb(UVa, a); return fur(r, g, b); };
  const box = [], lo = new THREE.Vector3(9, 9, 9), hi = new THREE.Vector3(-9, -9, -9), cen3 = new THREE.Vector3();
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t], b = index[t + 1], c = index[t + 2];
    if (!(isBell[a] && isBell[b] && isBell[c])) { keep.push(a, b, c); continue; }
    const m = UVa && metal.ok ? triMetal(a, b, c) : 1;
    box.push([t, m]);
    if (m > 0.4) for (const k of [a, b, c]) { v.fromBufferAttribute(P, k).applyMatrix4(mesh.matrixWorld); lo.min(v); hi.max(v); }
  }
  lo.subScalar(0.01); hi.addScalar(0.01);
  for (const [t, m] of box) {
    const a = index[t], b = index[t + 1], c = index[t + 2];
    cen3.set(0, 0, 0); for (const k of [a, b, c]) cen3.add(v.fromBufferAttribute(P, k).applyMatrix4(mesh.matrixWorld)); cen3.divideScalar(3);
    const inMetal = cen3.x > lo.x && cen3.x < hi.x && cen3.y > lo.y && cen3.y < hi.y && cen3.z > lo.z && cen3.z < hi.z;
    const backEdge = cen3.z < lo.z + 0.04; // where the bell touches the chest: fur there stays on the cow
    // fur reads as no metal at all (0-2 %); faint metal (brown's pale bell rim, 12-12) is still bell
    const bell = m > 0.3 || (inMetal && !(backEdge && m < 0.1 && albedo.ok && isFur(a) && isFur(b) && isFur(c)));
    (bell ? bellTris : keep).push(a, b, c);
  }
  let bellData = null;
  if (bellTris.length) {
    geo.setIndex(keep);
    const N = geo.attributes.normal, UV = geo.attributes.uv, nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const pos = new Float32Array(bellTris.length * 3), nor = new Float32Array(bellTris.length * 3), uv = new Float32Array(bellTris.length * 2);
    const cen = new THREE.Vector3(), n = new THREE.Vector3();
    bellTris.forEach((vi, k) => {
      v.fromBufferAttribute(P, vi).applyMatrix4(mesh.matrixWorld); cen.add(v); v.sub(hinge); pos.set([v.x, v.y, v.z], k * 3);
      if (N) { n.fromBufferAttribute(N, vi).applyMatrix3(nm).normalize(); nor.set([n.x, n.y, n.z], k * 3); }
      if (UV) uv.set([UV.getX(vi), UV.getY(vi)], k * 2);
    });
    cen.divideScalar(bellTris.length);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (N) bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); else bg.computeVertexNormals();
    if (UV) bg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    let r = 0; for (let k = 0; k < pos.length; k += 3) r = Math.max(r, Math.hypot(pos[k] - (cen.x - hinge.x), pos[k + 1] - (cen.y - hinge.y), pos[k + 2] - (cen.z - hinge.z)));
    // sized from where the bell hangs straight down under the collar point, the way gravity holds it
    const R0 = Math.min(r, 0.12), chestC = new THREE.Vector3(hw.x, 0.0, 0.05);
    const hang = hinge.clone(); hang.y -= cen.distanceTo(hinge);
    const chestR = Math.max(0.08, hang.distanceTo(chestC) - R0 - 0.06); // room for the chest rolling on the walk
    const n0 = new THREE.Vector3(), seg = new THREE.Vector3(), near = new THREE.Vector3();
    sk.bones[idx('neck_01')].getWorldPosition(n0); seg.subVectors(hw, n0);
    near.copy(n0).addScaledVector(seg, Math.max(0, Math.min(1, cen.clone().sub(n0).dot(seg) / seg.lengthSq())));
    near.copy(n0).addScaledVector(seg, Math.max(0, Math.min(1, hang.clone().sub(n0).dot(seg) / seg.lengthSq())));
    const neckR = Math.max(0.04, Math.min(0.15, hang.distanceTo(near) - R0 - 0.02));
    bellData = {
      geometry: bg, material: mesh.material,
      hinge: hinge.clone().applyMatrix4(toGeom), collar: sk.bones[collarBone].name, // hinge in skin (geometry) space
      restDir: cen.clone().sub(hinge).normalize(), length: cen.distanceTo(hinge), radius: R0,
      // the chest as a ball tied to the chest bone and the neck as a tube, both sized so the bell just clears
      // them where it hangs in the model: they only push when it swings back into the cow (12-12: a fixed-size
      // ball held the hanging bell inside it, and the two fought every frame)
      chestPt: chestC.clone().applyMatrix4(toGeom), chestR, neckR,
    };
  }
  return { bell: nb, collar: ns, chest: nc, bellData };
}

// Where a point stuck to one bone of a skinned mesh is in the world right now (p in the mesh's own space).
const _sp = new THREE.Matrix4();
// glTF skins are 'attached': the mesh's own move is already in the bone, and three only refreshes
// bindMatrixInverse when the scene is drawn, so leave the mesh matrices out (12-12: using them pinned the bell
// to where the cow stood at the last draw)
function skinPoint(mesh, bone, boneInverse, p, out) {
  out.copy(p).applyMatrix4(mesh.bindMatrix).applyMatrix4(boneInverse).applyMatrix4(bone.matrixWorld);
  if (mesh.bindMode !== 'attached') out.applyMatrix4(mesh.bindMatrixInverse).applyMatrix4(mesh.matrixWorld);
  return out;
}

// The bell as a pendulum: its middle is a weight on a rod from the collar hinge, moved by gravity and by the
// hinge being carried about, losing a little speed every step (air, the strap), then pushed out of the neck,
// the chest and the ground. Its turn follows the rod. A hard swing is counted as a clang, for when the game
// has sound (Caitlin 12-12: "you should hear a bell ... when these dips and walking around happen").
const BELL_G = 9.81, BELL_DAMP = 0.985, CLANG_SPEED = 0.15, BELL_VMAX = 2.5;
const BELL_CONE = 70 * Math.PI / 180, COS_CONE = Math.cos(BELL_CONE), SIN_CONE = Math.sin(BELL_CONE);
const _ds = new THREE.Vector3();
function distSeg(p, a, b) { _ds.subVectors(b, a); const t = Math.max(0, Math.min(1, _ds.dot(_seg2.subVectors(p, a)) / (_ds.lengthSq() || 1))); return _seg2.copy(a).addScaledVector(_ds, t).distanceTo(p); }
const _seg2 = new THREE.Vector3();
const _h = new THREE.Vector3(), _c1 = new THREE.Vector3(), _c2 = new THREE.Vector3(), _d = new THREE.Vector3(), _seg = new THREE.Vector3();
const _hk = new THREE.Vector3(), _hk0 = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _rd = new THREE.Vector3();
function pushOut(p, a, b, r) { // keep p at least r from segment a-b
  _seg.subVectors(b, a); const t = Math.max(0, Math.min(1, _d.subVectors(p, a).dot(_seg) / (_seg.lengthSq() || 1)));
  _d.copy(a).addScaledVector(_seg, t); const away = p.clone().sub(_d), dist = away.length();
  if (dist < r && dist > 1e-6) p.copy(_d).addScaledVector(away, r / dist);
}
function swingBell(c, dt, heightAt) {
  const B = c.rig && c.rig.bellRig; if (!B || dt <= 0) return;
  const s = c.rig.root.scale.x, L = B.data.length * s, R = B.data.radius * s;
  skinPoint(B.mesh, B.collar, B.collarInv, B.data.hinge, _h);
  if (!B.p) { B.p = _h.clone(); B.p.y -= L; B.pp = B.p.clone(); B.fast = false; }
  const steps = Math.min(8, Math.ceil(dt / (1 / 120)));
  const h = dt / steps;
  skinPoint(B.mesh, B.chest, B.chestInv, B.data.chestPt, _c1);
  B.neck0.getWorldPosition(_c2);
  const headP = B.head.getWorldPosition(new THREE.Vector3());
  const chestR = B.data.chestR * s + R, neckR = B.data.neckR * s + R;
  // the collar moves through the frame, not in one jump, so the weight is pulled along smoothly
  if (!B.hp) B.hp = _h.clone();
  let rel = 0;
  for (let k = 0; k < steps; k++) {
    _hk0.lerpVectors(B.hp, _h, k / steps); _hk.lerpVectors(B.hp, _h, (k + 1) / steps);
    // damping acts on the swing, not on the cow carrying the bell along (else a walking cow's bell trails back)
    const hv = _seg2.subVectors(_hk, _hk0);
    _d.subVectors(B.p, B.pp).sub(hv).multiplyScalar(BELL_DAMP).add(hv);
    B.pp.copy(B.p);
    B.p.add(_d); B.p.y -= BELL_G * h * h;
    for (let it = 0; it < 2; it++) {
      _d.subVectors(B.p, _hk); B.p.copy(_hk).addScaledVector(_d.normalize(), L);
      // a body part only pushes the bell when the collar point is outside it: when the neck bends, the chest
      // can close over the collar, and pushing then flung the bell over the top (12-12 test)
      if (_hk.distanceTo(_c1) > chestR) pushOut(B.p, _c1, _c1, chestR);
      if (distSeg(_hk, _c2, headP) > neckR) pushOut(B.p, _c2, headP, neckR);
      const g = heightAt(B.p.x, B.p.z) + R; if (B.p.y < g && _hk.y > g) B.p.y = g;
    }
    _d.subVectors(B.p, _hk).normalize();
    // a heavy bell on a short strap never swings past BELL_CONE from hanging straight down
    if (-_d.y < COS_CONE) { const hz = Math.hypot(_d.x, _d.z) || 1; _d.set(_d.x / hz * SIN_CONE, -COS_CONE, _d.z / hz * SIN_CONE); }
    B.p.copy(_hk).addScaledVector(_d, L);
    // and never moves faster than a hard knock against the collar
    _d.subVectors(B.p, B.pp).sub(_seg.subVectors(_hk, _hk0));
    const vmax = BELL_VMAX * h; if (_d.length() > vmax) B.pp.copy(B.p).sub(_seg).sub(_d.setLength(vmax));
    _seg.subVectors(_hk, _hk0);
    // how fast the bell swings against its own collar
    rel = Math.max(rel, _d.subVectors(B.p, B.pp).sub(_seg.subVectors(_hk, _hk0)).length() / h);
  }
  B.hp.copy(_h);
  // clang: that swing passing CLANG_SPEED after being slower, at most every 0.2 s. Kept as a count and a time
  // for the sound system to come.
  B.since = (B.since || 0) + dt; c.bellSwing = rel;
  if (rel > CLANG_SPEED && !B.fast && B.since > 0.2) { c.bellClangs = (c.bellClangs || 0) + 1; c.bellClangAt = performance.now(); B.since = 0; }
  B.fast = rel > CLANG_SPEED;
  // place the solid bell: hinge at the collar point, turned so its rest line points along the rod
  _q1.setFromAxisAngle(UPAX, c.heading);
  _rd.copy(B.data.restDir).applyQuaternion(_q1);
  _q2.setFromUnitVectors(_rd, _d.subVectors(B.p, _h).normalize()).multiply(_q1);
  const m = c.rig.root;
  B.obj.position.copy(m.worldToLocal(_h.clone()));
  B.obj.quaternion.copy(m.getWorldQuaternion(_q1).invert().multiply(_q2));
}

function grazeRig(m, colour) {
  const find = (...names) => { for (const n of names) { let hit = null; m.traverse((o) => { if (!hit && o.isBone && o.name === n) hit = o; }); if (hit) return hit; } return null; };
  const rig = {
    spec: GRAZE[colour] || null, root: m, jaw: find('jaw_chew'),
    ears: [find('earL_01', 'ear.L_01', 'earL'), find('earR_01', 'ear.R_01', 'earR')].filter(Boolean),
    chest: find('chest'), clav: [find('clavicle.L', 'clavicleL'), find('clavicle.R', 'clavicleR')].filter(Boolean),
    neck: find('neck_01'), mids: ['neck_02', 'neck1'].map((n) => find(n)).filter(Boolean), head: find('head'),
  };

  rig.bones = [rig.chest, ...rig.clav, rig.neck, ...rig.mids, rig.head, rig.jaw, ...rig.ears].filter(Boolean);
  rig.rest = rig.bones.map((b) => [b.position.clone(), b.quaternion.clone()]);
  const bd = bellCut[colour];
  if (bd) {
    let mesh = null; m.traverse((o) => { if (!mesh && o.isSkinnedMesh) mesh = o; });
    const bi = (n) => mesh.skeleton.bones.findIndex((b) => b.name === n);
    const obj = new THREE.Mesh(bd.geometry, bd.material);
    obj.castShadow = true; obj.receiveShadow = true;
    m.add(obj);
    rig.bellRig = {
      data: bd, mesh, obj,
      collar: mesh.skeleton.bones[bi(bd.collar)], collarInv: mesh.skeleton.boneInverses[bi(bd.collar)],
      chest: mesh.skeleton.bones[bi('chest')], chestInv: mesh.skeleton.boneInverses[bi('chest')],
      neck0: rig.neck, head: rig.head,
    };
  }
  return rig;
}

// Chewing (Caitlin 12-12: "properly chewing on grass"). The Meshy rigs' "jaw" bones only swing the bell, so no
// cow has a lower jaw. At load a jaw bone is added under the head, hinged below the ear, and the chin and cheek
// skin below the mouth line (mouth: height in the model as loaded, read off side renders 12-12) follows it,
// fading in over 3.5 cm down and 10 cm forward from the hinge. Cows chew with the mouth nearly shut, grinding
// the lower jaw side to side.
const JAW_HINGE_Z = 0.66;   // m forward of the model origin, just behind the cheek [read off side renders]
function addJaw(scene, mouthY) {
  let mesh = null;
  scene.traverse((o) => { if (!mesh && o.isSkinnedMesh) mesh = o; });
  if (!mesh) return;
  scene.updateMatrixWorld(true);
  const sk = mesh.skeleton, hi = sk.bones.findIndex((b) => b.name === 'head');
  if (hi < 0) return;
  const head = sk.bones[hi];
  const earBone = sk.bones.map((b) => /ear/i.test(b.name));
  const hw = new THREE.Vector3(); head.getWorldPosition(hw);
  const toBind = new THREE.Matrix4().copy(mesh.matrixWorld).invert().premultiply(mesh.bindMatrix);
  const hinge = new THREE.Vector3(hw.x, mouthY + 0.07, JAW_HINGE_Z);
  const local = hinge.clone().applyMatrix4(toBind).applyMatrix4(sk.boneInverses[hi]);
  const jaw = new THREE.Bone(); jaw.name = 'jaw_chew'; jaw.position.copy(local); head.add(jaw);
  const inv = new THREE.Matrix4().makeTranslation(-local.x, -local.y, -local.z).multiply(sk.boneInverses[hi]);
  const ji = sk.bones.length;
  const geo = mesh.geometry, P = geo.attributes.position, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  const G = ['X', 'Y', 'Z', 'W'], v = new THREE.Vector3(), sm = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  let moved = 0;
  for (let i = 0; i < P.count; i++) {
    let best = 0, bi = 0;
    for (let k = 0; k < 4; k++) { const w = SW['get' + G[k]](i); if (w > best) { best = w; bi = SI['get' + G[k]](i); } }
    v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld);
    // only the face: in front of the hinge, above the bell, not an ear (the face skin is weighted to the neck
    // bones in some of these rigs, so it is picked by place, not by bone)
    if (v.y < 0.08 || earBone[bi] || Math.abs(v.x - hw.x) > 0.2) continue;
    const w = sm((mouthY - v.y) / 0.035) * sm((v.z - JAW_HINGE_Z) / 0.1);
    if (w < 0.01) continue;
    // the jaw takes the weakest of the four slots; the others share what is left
    let lo = 0; for (let k = 1; k < 4; k++) if (SW['get' + G[k]](i) < SW['get' + G[lo]](i)) lo = k;
    let rest = 0; for (let k = 0; k < 4; k++) if (k !== lo) rest += SW['get' + G[k]](i);
    for (let k = 0; k < 4; k++) if (k !== lo) SW['set' + G[k]](i, rest > 0 ? SW['get' + G[k]](i) / rest * (1 - w) : 0);
    SI['set' + G[lo]](i, ji); SW['set' + G[lo]](i, w);
    moved++;
  }
  SI.needsUpdate = true; SW.needsUpdate = true;
  mesh.bind(new THREE.Skeleton([...sk.bones, jaw], [...sk.boneInverses, inv]), mesh.bindMatrix);
  return moved;
}

// Jaw motion. amount 0..1; fast (grazing, ~1.3 chews/s) or slow (cud, ~1 chew/s). Small numbers: a chewing
// cow's mouth barely opens; the grind side to side is what shows.
function chew(rig, amount, t, phase, slow) {
  if (!rig.jaw || amount < 0.01) return;
  const d = Math.PI / 180, f = slow ? 6.3 : 8.2, a = t * f + phase;
  pitchBone(rig.root, rig.jaw, (1 + Math.sin(a)) * 0.5 * 6 * d * amount);
  pitchBone(rig.root, rig.jaw, Math.cos(a) * 6 * d * amount, UPAX);
}

// Resting (Caitlin 12-12, card: "Stand still to chew cud"): a cow stops grazing for a while and stands chewing
// the cud: head level and a touch lower than alert, ears relaxed out to the side, slow chewing in runs of about
// 40 s with a few seconds' pause to swallow and bring up the next mouthful [judgement, cud cycles ~40-60 chews].
// r: 0..1 how rested.
function applyRest(rig, r, t, phase) {
  if (r < 0.001) return;
  const d = Math.PI / 180, e = r * r * (3 - 2 * r);
  pitchBone(rig.root, rig.neck, 6 * d * e);
  pitchBone(rig.root, rig.head, Math.sin(t * 0.3 + phase) * 2 * d * e, UPAX); // a slow, drowsy sway
  // ears droop outward; now and then one flicks (flies)
  rig.ears.forEach((ear, k) => {
    const flick = Math.max(0, Math.sin(t * 0.9 + phase * (k + 2))) ** 20 * 25 * d;
    pitchBone(rig.root, ear, (k ? 1 : -1) * (14 * d * e + flick), new THREE.Vector3(0, 0, 1));
  });
}
const CUD_CYCLE = 44, CUD_PAUSE = 4; // s

// w: 0 head up .. 1 head down; t: seconds.
function applyGraze(rig, w, t, phase) {
  if (w < 0.001 || !rig.spec) return;
  const g = rig.spec, d = Math.PI / 180, e = w * w * (3 - 2 * w); // smoothstep
  pitchBone(rig.root, rig.chest, g.chest * d * e);
  for (const c of rig.clav) pitchBone(rig.root, c, -g.chest * d * e);
  shiftBone(rig.root, rig.neck, g.shift * e);
  pitchBone(rig.root, rig.neck, g.neck * d * e);
  // the muzzle sweeps slowly left and right across the grass
  pitchBone(rig.root, rig.neck, Math.sin(t * 0.45 + phase) * 9 * d * e, UPAX);
  for (const b of rig.mids) pitchBone(rig.root, b, g.mid * d * e / rig.mids.length);
  // a short tug up every couple of seconds, as if tearing a mouthful
  const tug = Math.max(0, Math.sin(t * 2.6 + phase)) ** 6 * 5 * d * e;
  pitchBone(rig.root, rig.head, g.head * d * e - tug);
}

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}


const GRAVEL = new THREE.Color('#77715f'), EARTH = new THREE.Color('#4f5034'), GRASS = new THREE.Color('#3c4a26');

// A levelled terrace with a gravel apron, blended into the slope by an embankment. Built in the
// building group's frame. Where the slope is higher than the floor, the pad dips under the terrain
// (a dug-in terrace); where it is lower, the embankment shows.
function terracePad(g, base, heightAt, apron, plan, gravelOnly = false) {
  const M = gravelOnly ? 0.4 : 2.0, step = 0.25;
  const { x0, x1, y0, y1 } = plan;
  const nx = Math.round((x1 - x0 + 2 * M) / step) + 1, ny = Math.round((y1 - y0 + 2 * M) / step) + 1;
  const pos = new Float32Array(nx * ny * 3), col = new Float32Array(nx * ny * 3);
  g.updateMatrixWorld(true);
  const v = new THREE.Vector3(), c = new THREE.Color();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const bx = x0 - M + i * step, by = y0 - M + j * step;
    const dx = Math.max(x0 - bx, 0, bx - x1), dy = Math.max(y0 - by, 0, by - y1);
    const d = Math.hypot(dx, dy);
    v.set(bx, 0, -by); g.localToWorld(v);
    const h = heightAt(v.x, v.z) - base;          // terrain relative to the floor
    const t = Math.min(1, d / M), k = t * t * (3 - 2 * t);
    const y = h * k + 0.03 - 0.12 * k;             // floor + 3 cm, sinking 9 cm under the terrain at the edge
    const k3 = (i + j * nx) * 3;
    pos[k3] = bx; pos[k3 + 1] = y; pos[k3 + 2] = -by;
    const inApron = apron && bx > apron.x0 && bx < apron.x1 && by > apron.y0 && by < apron.y1;
    // gravel apron; trodden grass on the rest of the terrace; plain grass on the bank
    if (d === 0) c.copy(inApron || gravelOnly ? GRAVEL : EARTH);
    else c.copy(EARTH).lerp(GRASS, Math.min(1, d / 0.8));
    const n = Math.sin(bx * 12.9898 + by * 78.233) * 43758.5453; const jit = 0.92 + 0.12 * (n - Math.floor(n));
    col[k3] = c.r * jit; col[k3 + 1] = c.g * jit; col[k3 + 2] = c.b * jit;
  }
  const idx = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = i + j * nx; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  m.receiveShadow = true;
  m.userData.walkable = true; // ground she walks on, not an obstacle (solidsNear leaves it out)
  return m;
}

// The platform for one building: its plan plus a 1 m walk-round, at the average height of the natural ground
// over that area (so the uphill side is dug out and the downhill side filled about equally), easing back into the
// slope over 6 m. The 6 m and 1 m are choices, not measured.
function buildingPad(ring, plan, heightAt) {
  const fp = footprintBox(ring);
  let ang = fp.ang;
  if (Math.cos(ang) < 0) ang += Math.PI;
  const c = Math.cos(ang), s = Math.sin(ang);
  const pad = { x: fp.x, z: fp.z, ang, x0: plan.x0 - 1, x1: plan.x1 + 1, y0: plan.y0 - 1, y1: plan.y1 + 1, blend: 6 };
  let sum = 0, n = 0;
  for (let u = 0; u <= 6; u++) for (let w = 0; w <= 4; w++) {
    const bx = pad.x0 + (u / 6) * (pad.x1 - pad.x0), by = pad.y0 + (w / 4) * (pad.y1 - pad.y0);
    sum += heightAt(fp.x + bx * c + by * s, fp.z + bx * s - by * c); n++;
  }
  pad.level = sum / n;
  return pad;
}

// A placed group for a Blender building. It shows the code look until the GLB has arrived;
// the GLB is fetched only when asked (userData.ensure), so eras load as the clock reaches them.
function modelLook(ring, look, height, heightAt) {
  const spec = MODEL_LOOKS[look];
  const MODEL_PLAN = spec.plan;
  const fp = footprintBox(ring);
  let ang = fp.ang;
  if (Math.cos(ang) < 0) ang += Math.PI; // keep the door gable toward the east
  const g = new THREE.Group();
  g.position.set(fp.x, 0, fp.z);
  g.rotation.y = -ang;
  g.updateMatrixWorld(true);
  // Floor level from the whole plan (lean-to and terrace included), not just the main block.
  let lo = Infinity, hi = -Infinity;
  const v = new THREE.Vector3();
  for (let u = 0; u <= 4; u++) for (let w = 0; w <= 2; w++) {
    const bx = MODEL_PLAN.x0 + (u / 4) * (MODEL_PLAN.x1 - MODEL_PLAN.x0);
    const by = MODEL_PLAN.y0 + (w / 2) * (MODEL_PLAN.y1 - MODEL_PLAN.y0);
    v.set(bx, 0, -by); g.localToWorld(v);
    const h = heightAt(v.x, v.z);
    lo = Math.min(lo, h); hi = Math.max(hi, h);
  }
  // Level the floor between high and low (a dug-in terrace, as alpine inns sit).
  const base = Math.max(hi - 0.55, (hi + lo) / 2);
  g.position.y = base;
  g.updateMatrixWorld(true);
  if (base - lo > spec.plinth - 0.6 + 0.05) {
    // a stone foundation under the main block (only where the model's own stone plinth is too short) where the slope falls away
    const f = new THREE.Mesh(new THREE.BoxGeometry(spec.block[0], base - lo + 0.6, spec.block[1]), new THREE.MeshStandardMaterial({ color: 0x4d4740, roughness: 0.97 }));
    f.position.y = -(base - lo + 0.6) / 2;
    g.add(f);
  }
  if (spec.apron) g.add(terracePad(g, base, heightAt, null, spec.apron, true));
  // Stand-in until the model arrives: the old code building, placed in world space.
  const wrap = new THREE.Group();
  const fallback = buildingMesh(ring, height, look, heightAt);
  wrap.add(fallback, g);
  const model = new THREE.Group();
  model.visible = false;
  g.add(model);
  let asked = false;
  wrap.userData.ensure = () => {
    if (asked) return;
    asked = true;
    gltfLoader.loadAsync(new URL(spec.file, MODEL_BASE).href).then((gltf) => {
      gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      model.add(gltf.scene);
      model.visible = true;
      fallback.visible = false;
      wrap.userData.version = 1; // solidsNear rebuilds this building's collision shape
    }).catch((e) => console.warn('Building model failed, keeping the code look:', look, e.message));
  };
  return wrap;
}

// The low stone footing left where a building is gone for good (the second inn, gone by 1968).
function footingMesh(ring, heightAt) {
  // A broken line of low rubble walls that follows the ground (20-45 cm high, gaps where stones were
  // carried off). Height and gaps are an assumption: no photo of the site after 1968.
  const fp = footprintBox(ring);
  const c = Math.cos(fp.ang), s = Math.sin(fp.ang);
  const parts = [];
  const t = 0.5, seg = 0.55;
  const edges = [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]];
  let k = 0;
  for (const [u0, v0, u1, v1] of edges) {
    const a0 = [u0 * fp.len / 2, v0 * fp.wid / 2], a1 = [u1 * fp.len / 2, v1 * fp.wid / 2];
    const len = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]);
    const n = Math.max(1, Math.round(len / seg));
    const horiz = Math.abs(a1[0] - a0[0]) > 0.1;
    for (let i = 0; i < n; i++, k++) {
      const r = Math.sin(k * 12.9898) * 43758.5453, rnd = r - Math.floor(r);
      if (rnd < 0.22) continue; // a gap
      const f = (i + 0.5) / n;
      const lu = a0[0] + (a1[0] - a0[0]) * f, lv = a0[1] + (a1[1] - a0[1]) * f;
      const x = fp.x + lu * c - lv * s, z = fp.z + lu * s + lv * c;
      const h = 0.06 + 0.3 * ((rnd * 3.7) % 1);
      const y = heightAt(x, z);
      const tt = t * (0.7 + 0.5 * ((rnd * 5.3) % 1)), off = 0.12 * (((rnd * 9.1) % 1) - 0.5);
      const gb = horiz ? box(len / n + 0.04, h + 0.5, tt, 0, 0, off) : box(tt, h + 0.5, len / n + 0.04, off, 0, 0);
      gb.rotateY(-fp.ang + 0.15 * (((rnd * 11.3) % 1) - 0.5)); gb.translate(x, y - 0.5, z);
      const shade = 0.85 + 0.25 * ((rnd * 7) % 1);
      const col = new THREE.Color('#47443c').multiplyScalar(shade);
      parts.push([gb, '#' + col.getHexString()]);
    }
  }
  return new THREE.Mesh(mergeParts(parts), vmat());
}

// Stand-in people: a body and a head.
function person(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 1.1, 8).translate(0, 0.55, 0), mat(color));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6).translate(0, 1.27, 0), mat('#d8b89a'));
  g.add(body, head);
  return g;
}

// Which era of a list holds a year (eras are inclusive whole years).
function eraAt(eras, year) {
  const y = Math.floor(year);
  return eras.find((e) => y >= e.from && y <= e.to) || null;
}

const carrierM = new THREE.Matrix4();
const carrierQ = new THREE.Quaternion();
const carrierS = new THREE.Vector3(1, 1, 1);

// drawTracks false leaves the track ribbons out: the trails layer (web/src/trails.js) draws every path and track by
// year on the ground itself, and the two would lie on top of each other. The track data stays in the file.
export async function createYearLayers({ url, terrain, drawTracks = true }) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  const data = await response.json();
  const heightAt = (x, z) => terrain.heightAt(x, z);
  const A = data.appearance;
  const group = new THREE.Group();
  group.name = 'year-layers';

  // Dig a level platform for each Blender building before anything is placed (see terrain.grade).
  if (terrain.grade) terrain.grade(data.buildings.filter((b) => b.eras.some((e) => MODEL_LOOKS[e.look])).map((b) => {
    const spec = MODEL_LOOKS[b.eras.find((e) => MODEL_LOOKS[e.look]).look];
    return buildingPad(b.ring, spec.plan, heightAt);
  }));

  // Things that come and go: each has eras of looks and one scar.
  const items = [];

  for (const lift of data.lifts) {
    const looks = {};
    for (const era of lift.eras) {
      if (era.look === 'gone' || looks[era.look]) continue;
      looks[era.look] = liftMesh(lift, era.look, heightAt);
      looks[era.look].visible = false;
      group.add(looks[era.look]);
    }
    const scar = new THREE.Mesh(ribbon(lift.line, 6, heightAt, 8), fadeMat(SCAR_COLOR));
    scar.visible = false;
    group.add(scar);
    items.push({ kind: 'lift', id: lift.id, eras: lift.eras, looks, scar });
  }

  for (const b of data.buildings) {
    const looks = {};
    for (const era of b.eras) {
      if (era.look === 'gone' || looks[era.look]) continue;
      looks[era.look] = MODEL_LOOKS[era.look] ? modelLook(b.ring, era.look, b.height_m, heightAt) : buildingMesh(b.ring, b.height_m, era.look, heightAt);
      looks[era.look].visible = false;
      group.add(looks[era.look]);
    }
    const scar = new THREE.Mesh(patch(b.ring, heightAt), fadeMat(SCAR_COLOR));
    scar.visible = false;
    group.add(scar);
    // A footing stays where a building is gone for good (the second inn, gone by 1968).
    let footing = null;
    if (b.id === 'second_inn') {
      footing = footingMesh(b.ring, heightAt);
      footing.visible = false;
      group.add(footing);
    }
    items.push({ kind: 'building', id: b.id, eras: b.eras, looks, scar, footing });
  }

  // Tracks: a ribbon per segment; width grows from narrow to full over a few years, then holds.
  const tracks = (drawTracks ? data.tracks : []).map((t) => {
    const meshes = [0.35, 0.65, 1].map((f) => {
      const mesh = new THREE.Mesh(ribbon(t.line, t.width_m * f, heightAt), fadeMat(TRACK_COLOR[t.kind]));
      mesh.visible = false;
      group.add(mesh);
      return mesh;
    });
    return { ...t, meshes };
  });

  // Cows: Caitlin's Meshy cows (made from her photos), one GLB per colour, cloned per animal with its own
  // skeleton. Each herd group draws its own count per era (a density sample; the era's "cows" is the alpage
  // head count for the one-liners). Colours are drawn from the group's mix, so each herd leans one way.
  const herd = data.herd;
  const herdGroup = new THREE.Group();
  herdGroup.name = 'cows';
  group.add(herdGroup);
  const rand = mulberry32(1877);
  const cowList = [];
  for (const g of herd.groups) {
    const max = Math.max(...g.counts);
    const mix = Object.entries(g.mix);
    g.live = 0;
    g.cows = [];
    for (let i = 0; i < max; i++) {
      const centre = g.centres[i % g.centres.length];
      const r = Math.sqrt(rand()) * g.spread_m, a = rand() * Math.PI * 2;
      let pick = rand(), colour = mix[0][0];
      for (const [c, w] of mix) { if (pick < w) { colour = c; break; } pick -= w; }
      const holder = new THREE.Group();
      holder.visible = false;
      herdGroup.add(holder);
      const cow = { holder, colour, centre, spread: g.spread_m, x: centre[0] + Math.cos(a) * r, z: centre[1] + Math.sin(a) * r,
        heading: rand() * Math.PI * 2, size: 1 + (rand() - 0.5) * 0.08, walking: false, timer: 2 + rand() * 80,
        tx: 0, tz: 0, mixer: null, idle: null, walk: null, rig: null,
        chewing: 1, resting: false, rest: 0, graze: 0, look: 5 + rand() * 20, t: rand() * 100, phase: rand() * 6.3 };
      cow.resting = !GRAZE[colour] || rand() < 0.3; cow.rest = cow.resting ? 1 : 0; cow.graze = !cow.resting && rand() < 0.8 ? 1 : 0;
      g.cows.push(cow);
      cowList.push(cow);
    }
  }
  for (const [colour, spec] of Object.entries(COW_MODELS)) {
    if (!cowList.some((c) => c.colour === colour)) continue;
    gltfLoader.loadAsync(new URL(spec.file, COW_BASE).href).then((gltf) => {
      const clip = (n) => gltf.animations.find((a) => a.name === n);
      // The models' origin is mid-body: measure the posed feet once and lift each cow so its hooves touch the ground.
      gltf.scene.updateMatrixWorld(true);
      const feet = new THREE.Box3().setFromObject(gltf.scene, true).min.y;
      bellCut[colour] = fixSkin(gltf.scene, colour)?.bellData || null;
      addJaw(gltf.scene, spec.mouth);
      for (const c of cowList.filter((k) => k.colour === colour)) {
        const m = cloneSkinned(gltf.scene);
        m.scale.setScalar(spec.scale * c.size);
        m.position.y = -feet * spec.scale * c.size;
        m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        c.holder.add(m);
        c.mixer = new THREE.AnimationMixer(m);
        c.walk = c.mixer.clipAction(clip(spec.walk));
        // The brown cow has no idle clip: it stands in the first frame of its walk.
        c.idle = clip('cattle_idle') ? c.mixer.clipAction(clip('cattle_idle')) : c.mixer.clipAction(clip('Walking').clone());
        if (!clip('cattle_idle')) c.idle.timeScale = 0;
        c.idle.play();
        c.idle.time = rand() * c.idle.getClip().duration;
        c.walk.timeScale = COW_SPEED / (spec.stance * spec.scale * c.size);
        c.rig = grazeRig(m, colour);
      }
    }).catch((e) => console.warn('Cow model failed:', colour, e.message));
  }

  // A cow mostly stands and grazes, head down, lifting it now and then to look around. Every 30-90 s it takes
  // a few steps (2-4 m) to fresh grass, drifting back toward the middle of its pasture if it strays.
  // It tilts with the slope so its feet stay on the ground.
  // What a cow keeps clear of. Rocks come from the ground detail (setRocks, after it is built); a rock lower
  // than 30 cm is stepped over. Footprints are the placed rock's box, cached by id.
  let rocksNear = null;
  const rockBox = new Map(), solidBox = new Map(), _rb = new THREE.Box3(), _rm = new THREE.Matrix4();
  const COW_CLEAR = 0.9, COW_GAP = 2.4; // m: half a cow's width plus a little; nose to nose / side by side [judgement]
  function boxOf(cache, it, isRock) {
    let b = cache.get(it.id);
    if (b === undefined) {
      if (!it.geometry.boundingBox) it.geometry.computeBoundingBox();
      _rb.copy(it.geometry.boundingBox).applyMatrix4(it.place ? _rm.copy(it.place()) : _rm.identity());
      const cx = (_rb.min.x + _rb.max.x) / 2, cz = (_rb.min.z + _rb.max.z) / 2;
      b = isRock && _rb.max.y - heightAt(cx, cz) < 0.3 ? null : { x0: _rb.min.x, x1: _rb.max.x, z0: _rb.min.z, z1: _rb.max.z };
      cache.set(it.id, b);
    }
    return b;
  }
  const hits = (b, x, z, m) => b && x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m;
  function spotClear(c, x, z) {
    if (rocksNear) for (const it of rocksNear(x, z, 1.5)) if (it.id[0] !== 'p' && hits(boxOf(rockBox, it, true), x, z, COW_CLEAR)) return false;
    for (const it of solidsNear(x, z, 3)) if (hits(boxOf(solidBox, it, false), x, z, COW_CLEAR + 0.2)) return false;
    for (const o of cowList) {
      if (o === c || !o.holder.visible) continue;
      if (Math.hypot(o.x - x, o.z - z) < COW_GAP) return false;
      if (o.walking && Math.hypot(o.tx - x, o.tz - z) < COW_GAP) return false;
    }
    return true;
  }
  // the whole step, every half metre, plus the cow's front end at the end of it
  function pathClear(c, tx, tz) {
    const d = Math.hypot(tx - c.x, tz - c.z), ux = (tx - c.x) / d, uz = (tz - c.z) / d;
    for (let s = 0.5; s <= d + 1.0; s += 0.5) {
      const x = c.x + ux * s, z = c.z + uz * s;
      // other cows only matter where this one ends up; rocks and walls along the whole way
      if (rocksNear) for (const it of rocksNear(x, z, 1.5)) if (it.id[0] !== 'p' && hits(boxOf(rockBox, it, true), x, z, COW_CLEAR)) return false;
      for (const it of solidsNear(x, z, 3)) if (hits(boxOf(solidBox, it, false), x, z, COW_CLEAR + 0.2)) return false;
    }
    return spotClear(c, tx, tz);
  }
  // a cow first shown standing in a rock or another cow moves to the nearest clear spot
  function settle(c) {
    if (spotClear(c, c.x, c.z)) return;
    for (let r = 1; r < 20; r += 1) for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
      if (spotClear(c, x, z)) { c.x = x; c.z = z; return; }
    }
  }

  function moveCow(c, dt) {
    if (!c.settled && rocksNear) { c.settled = true; settle(c); }
    // paused (or a slider jump): leave the pose as it is
    if (c.rig && dt > 0) c.rig.bones.forEach((b, i) => { b.position.copy(c.rig.rest[i][0]); b.quaternion.copy(c.rig.rest[i][1]); });
    if (c.mixer && dt > 0) c.mixer.update(dt);
    c.timer -= dt;
    if (c.timer <= 0) {
      c.walking = !c.walking;
      if (c.walking) {
        const step = 2 + rand() * 2;
        let a = rand() * Math.PI * 2;
        const ox = c.x - c.centre[0], oz = c.z - c.centre[1];
        if (Math.hypot(ox, oz) > c.spread * 0.8) a = Math.atan2(-ox, -oz) + (rand() - 0.5) * 1.2; // head back in
        // go around things (Caitlin 12-12: "they shouldnt be able to go through things ... they should just go
        // around them"): try turning further and further from the wanted way until the step is clear of
        // rocks, buildings and the other cows; if nothing is clear, stay put and graze on.
        let ok = false;
        for (let k = 0; k < 9 && !ok; k++) {
          const aa = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.6;
          if (pathClear(c, c.x + Math.sin(aa) * step, c.z + Math.cos(aa) * step)) { a = aa; ok = true; }
        }
        if (!ok) { a = null; c.walking = false; c.timer = 10 + rand() * 20; }
        else { c.tx = c.x + Math.sin(a) * step; c.tz = c.z + Math.cos(a) * step; }
        // turning on the spot is slow (0.8 rad/s): give the walk time for the turn as well as the step
        if (a !== null) {
          let turn = a - c.heading; turn = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
          c.timer = step / COW_SPEED + turn / 0.8;
          if (c.walk) { c.walk.reset().play(); c.idle.crossFadeTo(c.walk, 0.5, false); }
        }
      } else {
        // after a step: graze again, or now and then stand and chew the cud (the black cow only rests)
        c.resting = !GRAZE[c.colour] || rand() < 0.3;
        c.timer = c.resting ? 60 + rand() * 90 : 30 + rand() * 60;
        if (c.walk) { c.idle.reset().play(); c.walk.crossFadeTo(c.idle, 0.5, false); }
      }
    }
    // head: down while standing, up for 3-6 s every 10-25 s, up while walking
    c.look -= dt;
    if (c.look < -(3 + (c.phase % 3))) c.look = 10 + rand() * 15;
    const want = c.rig && c.rig.spec && !c.walking && !c.resting && c.look > 0 ? 1 : 0;
    c.rest += Math.max(-0.5 * dt, Math.min(0.5 * dt, (c.resting && !c.walking ? 1 : 0) - c.rest));
    c.graze += Math.max(-GRAZE_RATE * dt, Math.min(GRAZE_RATE * dt, want - c.graze));
    c.t += dt;
    // chewing whenever standing: quick bites with the head down, the mouthful chewed on with it up
    // resting: chew in runs, pausing a few seconds to swallow
    const swallow = c.resting && (c.t + c.phase * 7) % CUD_CYCLE > CUD_CYCLE - CUD_PAUSE;
    c.chewing += Math.max(-2 * dt, Math.min(2 * dt, (c.walking || swallow ? 0 : 1) - c.chewing));
    if (c.rig && dt > 0) {
      c.holder.updateWorldMatrix(true, true);
      applyGraze(c.rig, c.graze, c.t, c.phase);
      applyRest(c.rig, c.rest, c.t, c.phase);
      chew(c.rig, c.chewing, c.t, c.phase, c.resting);
      swingBell(c, dt, heightAt);
    }
    if (c.walking && dt > 0) {
      const want = Math.atan2(c.tx - c.x, c.tz - c.z);
      let d = want - c.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      c.heading += Math.max(-0.8 * dt, Math.min(0.8 * dt, d));
      // COW_SPEED is along the ground: on a slope the step over the map is shorter, so hooves keep pace uphill too.
      const sx = Math.sin(c.heading), sz = Math.cos(c.heading);
      const rise = (heightAt(c.x + sx * 0.9, c.z + sz * 0.9) - heightAt(c.x - sx * 0.9, c.z - sz * 0.9)) / 1.8;
      const flat = COW_SPEED / Math.sqrt(1 + rise * rise);
      c.x += sx * flat * dt;
      c.z += sz * flat * dt;
    }
    const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
    const hF = heightAt(c.x + fx * 0.9, c.z + fz * 0.9), hB = heightAt(c.x - fx * 0.9, c.z - fz * 0.9);
    c.holder.position.set(c.x, (hF + hB) / 2, c.z);
    c.holder.rotation.set(0, 0, 0);
    c.holder.rotateY(c.heading);
    c.holder.rotateX(-Math.atan2(hF - hB, 1.8));
  }

  // People: soldiers on the pass (1939-1945) and hikers at the refuge tables.
  const P = data.people;
  const soldiers = new THREE.Group();
  for (let i = 0; i < P.soldiers.count; i++) {
    const s = person(i === P.soldiers.count - 1 ? '#3d4a5c' : '#5b6340'); // last one: the border guard
    const a = (i / P.soldiers.count) * Math.PI * 2;
    const x = P.soldiers.at[0] + Math.cos(a) * 3;
    const z = P.soldiers.at[1] + Math.sin(a) * 3;
    s.position.set(x, heightAt(x, z), z);
    s.scale.y = i % 2 ? 0.7 : 1; // some sitting
    soldiers.add(s);
  }
  soldiers.visible = false;
  group.add(soldiers);

  const tables = new THREE.Group();
  const hikerColours = ['#d94f2a', '#2a7bd9', '#e0b323', '#2aa36b', '#9b3fb5', '#e0582a'];
  for (let i = 0; i < P.tables.count; i++) {
    const x = P.tables.at[0] + i * 4;
    const z = P.tables.at[1] + (i % 2) * 2.5;
    const y = heightAt(x, z);
    const table = new THREE.Mesh(unitBox, mat('#6e5137'));
    table.scale.set(2, 0.75, 0.8);
    table.position.set(x, y, z);
    tables.add(table);
    for (let h = 0; h < P.hikers.per_table; h++) {
      const p = person(hikerColours[(i * 2 + h) % hikerColours.length]);
      p.scale.y = 0.75; // sitting
      p.position.set(x + (h ? 0.5 : -0.5), y, z + (h ? 0.7 : -0.7));
      p.userData.hiker = true;
      tables.add(p);
    }
  }
  tables.visible = false;
  group.add(tables);

  // Scar-then-pop for a thing with eras. Returns nothing; sets visibility and scar opacity.
  function updateItem(it, year) {
    const era = eraAt(it.eras, year);
    const live = era && era.look !== 'gone' ? era.look : null;
    for (const [look, mesh] of Object.entries(it.looks)) mesh.visible = look === live;
    // Blender models load when their era is live or starts within the next 10 game years (2 real minutes).
    for (const e of it.eras) {
      const m = it.looks[e.look];
      if (m && m.userData.ensure && (e.look === live || (e.from > year && e.from - year <= 10))) m.userData.ensure();
    }

    // Scar before it first arrives, and fading after it is removed.
    const first = it.eras[0].from;
    const lastLive = [...it.eras].reverse().find((e) => e.look !== 'gone');
    const goneFrom = lastLive.to < 2100 ? lastLive.to + 1 : null;
    let scar = 0;
    if (year >= first - A.scar_years && year < first) scar = 1;
    if (goneFrom !== null && year >= goneFrom) {
      const t = (year - goneFrom) / A.removal_scar_years;
      if (t < 1) scar = 1 - t;
    }
    it.scar.visible = scar > 0.01;
    it.scar.material.opacity = scar * 0.85;
    if (it.footing) it.footing.visible = goneFrom !== null && year >= goneFrom;

    // Lifts: carriers stand still in summer before 1992 (assumption A5) and move after.
    if (live && it.kind === 'lift') {
      const cs = it.looks[live].userData.carriers;
      if (cs) {
        const moving = era.summer_running || Math.floor(year) >= 1992;
        const shift = moving ? (performance.now() / 1000) * 0.004 : 0;
        for (const c of cs) {
          for (let i = 0; i < c.count; i++) {
            const u = ((((i / c.count) + shift * c.dir) % 1) + 1) % 1;
            const p = c.curve.getPointAt(u);
            const t = c.curve.getTangentAt(u);
            carrierQ.setFromAxisAngle(Y, Math.atan2(t.x, t.z));
            carrierM.compose(p, carrierQ, carrierS);
            c.mesh.setMatrixAt(i, carrierM);
          }
          c.mesh.count = c.count;
          c.mesh.instanceMatrix.needsUpdate = true;
        }
      }
    }
  }


  function update(year, dt = 0) {
    for (const it of items) updateItem(it, year);

    // Tracks: grass until their year, then narrow, wider, full.
    for (const t of tracks) {
      const age = year - t.from;
      const step = age < 0 ? -1 : Math.min(2, Math.floor((age / A.track_widen_years) * 3));
      t.meshes.forEach((m, i) => {
        m.visible = i === step;
        m.material.opacity = Math.min(1, Math.max(0, age / A.fade_years + 0.3)) * 0.9;
      });
    }

    // Herds: each group's count walks toward its era number, so a herd changes over fade_years game years.
    const eraIdx = herd.eras.findIndex((e) => year >= e.from && year <= e.to);
    for (const g of herd.groups) {
      const target = eraIdx < 0 ? 0 : g.counts[eraIdx];
      const max = g.cows.length;
      const perSecond = max / (A.fade_years * 12); // 12 real seconds per game year at 5 years a minute
      if (dt === 0) g.live = target; // a jump on the slider snaps
      else g.live += Math.max(-perSecond * dt, Math.min(perSecond * dt, target - g.live));
      const n = Math.round(g.live);
      g.cows.forEach((c, i) => {
        c.holder.visible = i < n;
        if (i < n) moveCow(c, dt);
      });
    }

    soldiers.visible = year >= P.soldiers.from && year < P.soldiers.to + 1;
    tables.visible = year >= P.tables.from;
  }

  // Buildings as obstacles for the bird (Caitlin 12-11: "make sure the bird cant run through the walls of the building.
  // and if i flew and somehow could land on the roof, she can do that."). Items have the same shape as ground-detail's
  // rocksNear, so obstacles.js reads a building like a rock: { id, geometry, place() }. The geometry is the building as
  // it is drawn this year (the Blender model once loaded, else its code look), merged in world space, so place() is
  // the identity. Only what is standing now is returned; the 1855 pavilion blocks in 1855, not in 1900.
  const IDENTITY = new THREE.Matrix4();
  const solids = new Map(); // look object -> { key, item, box }
  function solidOf(id, look, obj) {
    let n = 0;
    obj.traverseVisible((o) => { if (o.isMesh) n++; });
    const key = `${id}:${look}:${obj.userData.version || 0}:${n}`;
    const old = solids.get(obj);
    if (old && old.key === key) return old;
    obj.updateWorldMatrix(true, true);
    const parts = [];
    obj.traverseVisible((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.walkable) return;
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
      const pos = new THREE.BufferGeometry().setAttribute('position', g.getAttribute('position').clone());
      pos.applyMatrix4(o.matrixWorld);
      parts.push(pos.getAttribute('position').array);
      g.dispose();
    });
    if (!parts.length) return null;
    const all = new Float32Array(parts.reduce((t, a) => t + a.length, 0));
    let k = 0;
    for (const a of parts) { all.set(a, k); k += a.length; }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(all, 3));
    geometry.computeBoundingBox();
    const s = { key, box: geometry.boundingBox, item: { id: key, geometry, place: () => IDENTITY } };
    solids.set(obj, s);
    return s;
  }
  function solidsNear(x, z, r) {
    const out = [];
    for (const it of items) {
      if (it.kind !== 'building') continue;
      const shown = Object.entries(it.looks).filter(([, o]) => o.visible);
      if (it.footing && it.footing.visible) shown.push(['footing', it.footing]);
      for (const [look, obj] of shown) {
        const s = solidOf(it.id, look, obj);
        if (!s || x + r < s.box.min.x || x - r > s.box.max.x || z + r < s.box.min.z || z - r > s.box.max.z) continue;
        out.push(s.item);
      }
    }
    return out;
  }

  const setRocks = (fn) => { rocksNear = fn; for (const c of cowList) c.settled = false; };
  return { group, update, solidsNear, setRocks, herds: herd.groups, events: data.events.map((e) => ({ ...e, path: e.path || 'both' })), credits: data.credits };
}
