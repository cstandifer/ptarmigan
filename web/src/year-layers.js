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
// All shapes here are stand-ins: simple boxes, posts and lines in roughly the right size and colour.
// The refuge and the 1958 top hut are meant to be replaced by Blender models later.

import * as THREE from 'three';

// Look settings. Sizes in metres. Colours are design choices, picked from the reference images where we have them.
const LIFT_LOOKS = {
  // 1958: lattice "goalpost" pylons, 2-seat chairs (design sheet 3).
  chair1958: { pylon: 'portal', height: 9, color: '#7d7f80', carrier: 'chair', carrierColor: '#3c4a57', spacing: 32 },
  // 1967: tall lattice towers, red 4-seat cabins.
  cabin1967: { pylon: 'tower', height: 13, color: '#5f6366', carrier: 'cabin', carrierColor: '#b8312a', spacing: 45 },
  // 1992 and the future lifts: tube masts with a cross-arm, 4-seat chairs.
  chair1992: { pylon: 'mast', height: 11, color: '#c9ccce', carrier: 'chair', carrierColor: '#2d3a44', spacing: 26 },
  // Drag lifts: short single poles, one cable.
  tow: { pylon: 'pole', height: 5, color: '#6d6f70', carrier: null, spacing: 0 },
  tbar: { pylon: 'pole', height: 7, color: '#d9a21b', carrier: null, spacing: 0 },
  button: { pylon: 'pole', height: 7, color: '#d9a21b', carrier: null, spacing: 0 },
  button_short: { pylon: 'pole', height: 7, color: '#d9a21b', carrier: null, spacing: 0, dropLast: true },
};

const BUILDING_LOOKS = {
  hotel1864: { wall: '#cfc9bc', roof: '#55575a', storeys: 2 },
  refuge1952: { wall: '#ece9e1', roof: '#4b4d50', storeys: 2, trim: '#a3302a' },
  refuge2019: { wall: '#efede8', roof: '#3f4143', storeys: 2, trim: '#a3302a', solar: true },
  pavilion: { wall: '#8a6440', roof: '#9e3a2c', storeys: 1 },
  pavilion_empty: { wall: '#6b5844', roof: '#6e4a40', storeys: 1 },
  cowshed: { wall: '#6f695f', roof: '#4a4744', storeys: 1, low: true },
  barn: { wall: '#7b5a3c', roof: '#4a4744', storeys: 1 },
  lifthut1958: { wall: '#7e5b3b', roof: '#5b5048', storeys: 1, low: true },
  station: { wall: '#a9acae', roof: '#6c7074', storeys: 1, flat: true },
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

// A building: walls, a gable roof along the long side (or a flat roof), and a few details by look.
function buildingMesh(ring, height, look, heightAt) {
  const L = BUILDING_LOOKS[look];
  const box = footprintBox(ring);
  const group = new THREE.Group();
  // Sit on the lowest corner so no wall floats on a slope.
  const c = Math.cos(box.ang);
  const s = Math.sin(box.ang);
  let base = Infinity;
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = box.x + (u * box.len / 2) * c - (v * box.wid / 2) * s;
    const z = box.z + (u * box.len / 2) * s + (v * box.wid / 2) * c;
    base = Math.min(base, heightAt(x, z));
  }
  const wallH = L.flat ? Math.max(height, 3) : (L.low ? 2.4 : 3 * L.storeys);
  const walls = new THREE.Mesh(unitBox, mat(L.wall));
  walls.scale.set(box.len, wallH + 1.5, box.wid); // 1.5 m sinks into the slope
  walls.position.set(0, -1.5, 0);
  group.add(walls);

  if (L.flat) {
    const roof = new THREE.Mesh(unitBox, mat(L.roof));
    roof.scale.set(box.len + 0.4, 0.3, box.wid + 0.4);
    roof.position.y = wallH;
    group.add(roof);
  } else {
    const rise = Math.min(box.wid * 0.35, 3.5);
    const half = box.wid / 2 + 0.4;
    const shape = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]);
    const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: box.len + 0.6, bevelEnabled: false });
    roofGeo.translate(0, 0, -(box.len + 0.6) / 2).rotateY(Math.PI / 2);
    const roof = new THREE.Mesh(roofGeo, mat(L.roof));
    roof.position.y = wallH;
    group.add(roof);
    if (L.solar) {
      const panel = new THREE.Mesh(unitBox, mat('#1f2c44'));
      const tilt = Math.atan2(rise, half);
      panel.scale.set(box.len * 0.6, 0.08, half * 0.7);
      panel.rotation.x = tilt;
      panel.position.set(0, wallH + rise * 0.45, half * 0.45);
      group.add(panel);
    }
  }
  if (L.trim) {
    // Window shutters as a stripe of red squares on the long sides.
    const n = Math.max(2, Math.floor(box.len / 3));
    const shutter = new THREE.InstancedMesh(unitBox, mat(L.trim), n * 2 * L.storeys);
    const m = new THREE.Matrix4();
    let k = 0;
    for (let st = 0; st < L.storeys; st++) {
      for (let i = 0; i < n; i++) {
        for (const side of [-1, 1]) {
          m.compose(
            new THREE.Vector3(-box.len / 2 + (i + 0.5) * (box.len / n), 0.9 + st * 3, side * (box.wid / 2 + 0.03)),
            new THREE.Quaternion(), new THREE.Vector3(1.1, 1.2, 0.08));
          shutter.setMatrixAt(k++, m);
        }
      }
    }
    group.add(shutter);
  }
  group.position.set(box.x, base, box.z);
  group.rotation.y = -box.ang;
  return group;
}

// One lift in one look: pylons, cable, carriers, and simple stations at both ends.
function liftMesh(lift, look, heightAt) {
  const L = LIFT_LOOKS[look];
  const group = new THREE.Group();
  const n = lift.pylons + 2;
  const { points } = along(lift.line, n);
  const pylonPts = points.slice(1, L.dropLast ? -2 : -1);
  const matPylon = mat(L.color);

  // Pylons as instances of one shape per look.
  let geo;
  if (L.pylon === 'portal') {
    // Two legs and a crossbar, spread across the line.
    const parts = [
      new THREE.BoxGeometry(0.35, L.height, 0.35).translate(-1.6, L.height / 2, 0),
      new THREE.BoxGeometry(0.35, L.height, 0.35).translate(1.6, L.height / 2, 0),
      new THREE.BoxGeometry(4, 0.35, 0.35).translate(0, L.height, 0),
    ];
    geo = mergeBoxes(parts);
  } else if (L.pylon === 'tower') {
    geo = mergeBoxes([
      new THREE.CylinderGeometry(0.5, 1.4, L.height, 4).translate(0, L.height / 2, 0),
      new THREE.BoxGeometry(5, 0.4, 0.5).translate(0, L.height, 0),
    ]);
  } else if (L.pylon === 'mast') {
    geo = mergeBoxes([
      new THREE.CylinderGeometry(0.35, 0.45, L.height, 10).translate(0, L.height / 2, 0),
      new THREE.BoxGeometry(5, 0.35, 0.4).translate(0, L.height, 0),
    ]);
  } else {
    geo = new THREE.CylinderGeometry(0.15, 0.2, L.height, 6).translate(0, L.height / 2, 0);
  }
  const pylons = new THREE.InstancedMesh(geo, matPylon, Math.max(1, pylonPts.length));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const tops = [];
  pylonPts.forEach((p, i) => {
    const y = heightAt(p.x, p.z) - 0.3;
    q.setFromAxisAngle(up, -Math.atan2(p.az, p.ax) + Math.PI / 2);
    m.compose(new THREE.Vector3(p.x, y, p.z), q, new THREE.Vector3(1, 1, 1));
    pylons.setMatrixAt(i, m);
    tops.push(new THREE.Vector3(p.x, y + L.height, p.z));
  });
  pylons.count = pylonPts.length;
  group.add(pylons);

  // Stations at the two ends (small boxes; the top huts that matter are buildings in the data file).
  const ends = [points[0], points[points.length - 1]];
  const stationH = L.pylon === 'pole' ? 3 : 5;
  const cableEnds = ends.map((p) => new THREE.Vector3(p.x, heightAt(p.x, p.z) + stationH - 0.5, p.z));
  for (const p of ends) {
    const st = new THREE.Mesh(unitBox, mat('#8d9093'));
    st.scale.set(L.pylon === 'pole' ? 2 : 6, stationH, L.pylon === 'pole' ? 2 : 4);
    st.position.set(p.x, heightAt(p.x, p.z) - 0.5, p.z);
    st.rotation.y = -Math.atan2(p.az, p.ax);
    group.add(st);
  }

  // Cable through the pylon tops.
  const cablePts = [cableEnds[0], ...tops, ...(L.dropLast ? [] : [cableEnds[1]])];
  const cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints(cablePts), new THREE.LineBasicMaterial({ color: '#2b2b2b' }));
  group.add(cable);

  // Carriers hanging below the cable, still in summer before 1992 (assumption A5), moving after.
  if (L.carrier) {
    const curve = new THREE.CatmullRomCurve3(cablePts, false, 'centripetal');
    const len = curve.getLength();
    const count = Math.floor(len / L.spacing);
    const cGeo = L.carrier === 'cabin'
      ? new THREE.BoxGeometry(1.6, 1.8, 1.6).translate(0, -2.2, 0)
      : mergeBoxes([new THREE.BoxGeometry(2, 0.15, 0.7).translate(0, -2.2, 0), new THREE.BoxGeometry(0.08, 2, 0.08).translate(0, -1.2, 0)]);
    const carriers = new THREE.InstancedMesh(cGeo, mat(L.carrierColor), count);
    group.add(carriers);
    group.userData.carriers = { mesh: carriers, curve, count };
  }
  return group;
}

// Merge a few simple geometries into one (keeps instanced pylons to one draw call).
function mergeBoxes(parts) {
  const pos = [];
  const nor = [];
  const idx = [];
  let offset = 0;
  for (const g0 of parts) {
    const g = g0;
    const p = g.attributes.position;
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); }
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i++) idx.push(ix[i] + offset);
    offset += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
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

export async function createYearLayers({ url, terrain }) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  const data = await response.json();
  const heightAt = terrain.heightAt;
  const A = data.appearance;
  const group = new THREE.Group();
  group.name = 'year-layers';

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
      looks[era.look] = buildingMesh(b.ring, b.height_m, era.look, heightAt);
      looks[era.look].visible = false;
      group.add(looks[era.look]);
    }
    const scar = new THREE.Mesh(patch(b.ring, heightAt), fadeMat(SCAR_COLOR));
    scar.visible = false;
    group.add(scar);
    // A footing stays where a building is gone for good (the French inn, assumption A1).
    let footing = null;
    if (b.id === 'french_pavilion') {
      footing = buildingMesh(b.ring, 0.5, 'cowshed', heightAt);
      footing.children.forEach((c, i) => { if (i > 0) c.visible = false; });
      footing.children[0].scale.y = 2.0; // walls only, 0.5 m above ground
      footing.visible = false;
      group.add(footing);
    }
    items.push({ kind: 'building', id: b.id, eras: b.eras, looks, scar, footing });
  }

  // Tracks: a ribbon per segment; width grows from narrow to full over a few years, then holds.
  const tracks = data.tracks.map((t) => {
    const meshes = [0.35, 0.65, 1].map((f) => {
      const mesh = new THREE.Mesh(ribbon(t.line, t.width_m * f, heightAt), fadeMat(TRACK_COLOR[t.kind]));
      mesh.visible = false;
      group.add(mesh);
      return mesh;
    });
    return { ...t, meshes };
  });

  // Cows: up to the biggest herd, as instances; the count steps toward each era's number.
  const herd = data.herd;
  const maxCows = Math.max(...herd.eras.map((e) => e.cows));
  const cowGeo = mergeBoxes([
    new THREE.BoxGeometry(2.1, 1.0, 0.8).translate(0, 1.0, 0),
    new THREE.BoxGeometry(0.55, 0.5, 0.45).translate(1.25, 1.25, 0),
    ...[[-0.8, -0.28], [-0.8, 0.28], [0.8, -0.28], [0.8, 0.28]].map(([x, z]) => new THREE.BoxGeometry(0.16, 0.6, 0.16).translate(x, 0.3, z)),
  ]);
  const cows = new THREE.InstancedMesh(cowGeo, mat('#ffffff'), maxCows);
  // Abondance: red-brown with white; older herds a mix of browns (breed unknown before 2003).
  const cowColours = ['#8a3b22', '#7b4a2e', '#9a5a36', '#5e3a26'];
  const cowState = [];
  for (let i = 0; i < maxCows; i++) {
    const centre = herd.pasture_centres[i % herd.pasture_centres.length];
    const r = Math.sqrt(Math.random()) * herd.spread_m;
    const a = Math.random() * Math.PI * 2;
    cowState.push({ x: centre[0] + Math.cos(a) * r, z: centre[1] + Math.sin(a) * r, heading: Math.random() * Math.PI * 2, phase: Math.random() * 100 });
    cows.setColorAt(i, new THREE.Color(cowColours[i % cowColours.length]));
  }
  cows.count = 0;
  group.add(cows);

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

    // Lifts: carriers stand still before 1992 (assumption A5) and move after.
    if (live && it.kind === 'lift') {
      const c = it.looks[live].userData.carriers;
      if (c) {
        const moving = era.summer_running || Math.floor(year) >= 1992;
        const shift = moving ? (performance.now() / 1000) * 0.004 : 0;
        const m = new THREE.Matrix4();
        for (let i = 0; i < c.count; i++) {
          const u = ((i / c.count) + shift) % 1;
          m.makeTranslation(c.curve.getPointAt(u));
          c.mesh.setMatrixAt(i, m);
        }
        c.mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  let herdCount = 0;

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

    // Herd: the count walks toward the era's number, so the whole herd changes over fade_years game years.
    const era = eraAt(herd.eras, year);
    const target = era ? era.cows : 0;
    const perSecond = maxCows / (A.fade_years * 12); // 12 real seconds per game year at 5 years a minute
    if (dt === 0) herdCount = target; // a jump on the slider snaps
    else herdCount += Math.max(-perSecond * dt, Math.min(perSecond * dt, target - herdCount));
    const n = Math.round(herdCount);
    for (let i = 0; i < n; i++) {
      const c = cowState[i];
      // Slow grazing walk.
      c.phase += dt;
      c.heading += Math.sin(c.phase * 0.3 + i) * 0.2 * dt;
      c.x += Math.cos(c.heading) * 0.15 * dt;
      c.z += Math.sin(c.heading) * 0.15 * dt;
      quat.setFromAxisAngle(up, -c.heading);
      matrix.compose(new THREE.Vector3(c.x, heightAt(c.x, c.z), c.z), quat, one);
      cows.setMatrixAt(i, matrix);
    }
    cows.count = n;
    cows.instanceMatrix.needsUpdate = true;
    if (cows.instanceColor) cows.instanceColor.needsUpdate = true;

    soldiers.visible = year >= P.soldiers.from && year < P.soldiers.to + 1;
    tables.visible = year >= P.tables.from;
  }

  return { group, update, events: data.events.map((e) => ({ ...e, path: e.path || 'both' })), credits: data.credits };
}
