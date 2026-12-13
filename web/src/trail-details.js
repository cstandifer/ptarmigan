// Small things along the paths, by era (thread "Build trails that grow over time", 2026-12-12, Caitlin's pick C):
// painted waymarks on rocks, cairns, and two signposts at the col. Positions come from data/trail_details.json
// (data/scripts/build_trails.py: every 70 m along the TMB line near the pass, each tagged with the country it is in;
// cairns every 160 m on old paths above 2,250 m). Spacing and positions are a look choice; the eras are below with
// where each comes from. Review 2026-12-12: marks only on the TMB, French and Swiss styles differ.
import * as THREE from 'three';

// When each kind shows. Sources: research/findings/2026-12-12-trails.md.
export const DETAIL_ERAS = {
  // French side: GR marks, a white bar over a red bar (FFRandonnee); GR Tour du Mont Blanc marked 1951 to 1952 (S24,
  // S434). From 1952.
  waymarksFr: [[1952, Infinity]],
  // Swiss side: white-red-white mountain path marks. Their start at Balme is not known; 1952, to match the French
  // side, is an assumption.
  waymarksCh: [[1952, Infinity]],
  // Cairns on high paths: no date known; old practice, so in every year (assumption).
  cairns: [[-Infinity, Infinity]],
  // Swiss yellow signposts: national standard from 1934, taken down in the war (S435). When Balme got its first post
  // is not known: 1946 is an assumption.
  swissPost: [[1946, Infinity]],
  // A wooden TMB signpost on the French side: date unknown, 1980 is an assumption.
  frenchPost: [[1980, Infinity]],
};
const shown = (eras, year) => eras.some(([a, b]) => year >= a && year < b);

// Where the two signposts stand, metres from the pass (x east, y north). By the refuge on the Swiss side, and on the
// French side of the col where the path comes up from Le Tour. Look choice, not surveyed.
const SWISS_POST = [-4, 44];
const FRENCH_POST = [-48, 26];

function stripeTexture(colours) {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 24;
  const g = c.getContext('2d');
  colours.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, (i * 24) / colours.length, 8, 24 / colours.length); });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export async function createTrailDetails({ terrain, url }) {
  const data = await (await fetch(url)).json();
  const group = new THREE.Group();
  group.name = 'trail-details';
  const ground = (x, y) => terrain.heightAt(x, -y) ?? 0;
  const rnd = (x, y, k) => { const s = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a867e, roughness: 0.95 });
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);

  // Waymarks: a low rock with paint on the side facing the path. French side: white bar over red bar (GR). Swiss
  // side: white-red-white (mountain path).
  const paintGeo = new THREE.PlaneGeometry(0.16, 0.12);
  const paintFr = new THREE.MeshStandardMaterial({ map: stripeTexture(['#f2f0ea', '#c8202a']), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
  const paintCh = new THREE.MeshStandardMaterial({ map: stripeTexture(['#f2f0ea', '#c8202a', '#f2f0ea']), roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  function markSet(list, paintMat) {
    const set = new THREE.Group();
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, Math.max(1, list.length));
    const paints = new THREE.InstancedMesh(paintGeo, paintMat, Math.max(1, list.length));
    rocks.count = paints.count = list.length;
    list.forEach(([x, y], i) => {
      const h = ground(x, y), s = 0.28 + 0.15 * rnd(x, y, 1);
      e.set(rnd(x, y, 2) * 0.4, rnd(x, y, 3) * 6.28, rnd(x, y, 4) * 0.4);
      m.compose(new THREE.Vector3(x, h + s * 0.35, -y), q.setFromEuler(e), new THREE.Vector3(s * 1.3, s * 0.8, s));
      rocks.setMatrixAt(i, m);
      // The paint faces a random-ish direction round the rock; at walking height it reads as a mark on the stone.
      const a = rnd(x, y, 5) * 6.28;
      e.set(0, a, 0);
      m.compose(new THREE.Vector3(x + Math.sin(a) * s * 1.05, h + s * 0.45, -y + Math.cos(a) * s * 1.05), q.setFromEuler(e), new THREE.Vector3(1, 1, 1));
      paints.setMatrixAt(i, m);
    });
    set.add(rocks, paints);
    group.add(set);
    return set;
  }
  const marksFr = markSet(data.waymarks.filter((w) => w[2] !== 'ch'), paintFr);
  const marksCh = markSet(data.waymarks.filter((w) => w[2] === 'ch'), paintCh);

  // Cairns: five stones, getting smaller up the stack.
  const cairns = new THREE.InstancedMesh(rockGeo, rockMat, data.cairns.length * 5);
  data.cairns.forEach(([x, y], i) => {
    let h = ground(x, y);
    for (let k = 0; k < 5; k++) {
      const s = 0.32 - k * 0.05;
      e.set(rnd(x, y, 10 + k) * 0.5, rnd(x, y, 20 + k) * 6.28, 0);
      m.compose(new THREE.Vector3(x + (rnd(x, y, 30 + k) - 0.5) * 0.12, h + s * 0.6, -y + (rnd(x, y, 40 + k) - 0.5) * 0.12),
        q.setFromEuler(e), new THREE.Vector3(s * 1.2, s * 0.7, s));
      cairns.setMatrixAt(i * 5 + k, m);
      h += s * 1.1;
    }
  });
  group.add(cairns);

  // Swiss signpost: grey metal pole with yellow pointer plates (the national standard colour since 1934).
  const swiss = new THREE.Group();
  {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 8), new THREE.MeshStandardMaterial({ color: 0x9a9c9e, metalness: 0.6, roughness: 0.5 }));
    pole.position.y = 1.15;
    swiss.add(pole);
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.6 });
    [[2.05, 0.6], [1.85, -1.1], [1.65, 2.3]].forEach(([y, a]) => {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.15, 0.02), plateMat);
      plate.position.set(Math.cos(a) * 0.33, y, -Math.sin(a) * 0.33);
      plate.rotation.y = a;
      swiss.add(plate);
    });
    swiss.position.set(SWISS_POST[0], ground(...SWISS_POST), -SWISS_POST[1]);
  }
  group.add(swiss);

  // French TMB post: a squared wooden post with a pale board.
  const french = new THREE.Group();
  {
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.9 });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.7, 0.1), wood);
    post.position.y = 0.85;
    french.add(post);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.03), new THREE.MeshStandardMaterial({ color: 0xd9cfb4, roughness: 0.85 }));
    board.position.set(0.18, 1.45, 0);
    french.add(board);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.11), paintFr);
    band.position.y = 1.15;
    french.add(band);
    french.position.set(FRENCH_POST[0], ground(...FRENCH_POST), -FRENCH_POST[1]);
    french.rotation.y = 0.8;
  }
  group.add(french);

  let lastYear = null;
  function update(year) {
    const y = Math.floor(year);
    if (y === lastYear) return;
    lastYear = y;
    marksFr.visible = shown(DETAIL_ERAS.waymarksFr, y);
    marksCh.visible = shown(DETAIL_ERAS.waymarksCh, y);
    cairns.visible = shown(DETAIL_ERAS.cairns, y);
    swiss.visible = shown(DETAIL_ERAS.swissPost, y);
    french.visible = shown(DETAIL_ERAS.frenchPost, y);
  }
  return { group, update };
}
