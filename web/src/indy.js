// Indy, Caitlin's own black-and-white collie, with the herd at the col.
// Her words (12-12): "i mostly think he will be nearby watching. We wont get to gameplay but Indy can notice the
// ptarmigan and follow [her] if [she] gets close." Model: her Meshy dog, rigged and animated in Blender
// (people-animals/dog/indy), real size 0.53 m at the shoulder, feet at y = 0, nose toward +Z.
//
// A herding dog with the cows at Balme is an ASSUMPTION: no source places one there (the 2026 alpage write-up names
// 30 cows and 20 heifers and no dog). It rests on Caitlin's own observation of herding dogs with cows in the valley.
// Every distance and time below is invented, not measured (expert review 12-12: no dog-on-ptarmigan distance exists
// for the Alps); they are game-designer and avian-expert judgement.
//
// Behaviour, one state at a time:
//   rest    stands at the edge of his part of the herd, watching the cows (idle clip; no lying down, her call 12-12)
//   patrol  every 45-75 s walks 20-40 m of the herd edge, then stands watching somewhere new
//   notice  the hen comes within 12 m while moving and in front of him, or 4 m while still: he stops, turns to her
//           and tilts his head (the moment a tester feels "he's looking at me")
//   follow  if she walks he circles out to her front-side and paces her there; if she stops he swings round to her
//           front (as herding dogs "head" stock) and eyes her, low; if she runs he trots behind and to one side instead (her call 12-12: "she moves too fast for that
//           to look natural"). 5 m off, never closer than 4 m
//   give up she flies (he watches her go and barks once), she stays still 7 s (the herder's whistle calls him off),
//           she gets 30 m away, 25 s pass, or he would be 40 m beyond the herd's edge
//   return  walks back to the herd; he won't notice her again for 90 s, nor in the first 30 s of a session
// Looking: while she is in his line of sight (within 30 m, not behind him) his neck and head turn to follow her,
// added on top of whatever clip plays (Caitlin 12-12: "his head should also follow the bird as it moves around and is
// in his line of site"). When she is past where his head can turn, he turns his body to her.
// He never touches her, and goes around rocks, buildings and cows.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const INDY = {
  file: new URL('../../world/exports/animals/indy.glb', import.meta.url).href,
  group: 'col',            // the herd he works with (year-layers herd group id)
  noticeMoving: 12,        // m, hen moving and in his front half [game designer; avian 10-15 m: assumption]
  noticeStill: 4,          // m, hen still: dogs see movement much better than still shapes [avian: 3-5 m, assumption]
  followGap: 5,            // m he keeps behind her [avian: closest about 5 m]
  minGap: 4,               // m he never comes closer than
  sideAngle: 0.9,          // rad off her tail, so he stays in the camera's view [game designer 45-60 deg]
  giveUpDistance: 30,      // m from him
  giveUpSeconds: 25,
  leash: 40,               // m beyond the herd's edge (the real col herd spreads ~30 m: measured from its middle he
                           // would barely leave his spot; year-layers thread 12-12)
  stillWhistle: 7,         // s of her standing still before the whistle calls him off
  cooldown: 90,            // s before he can notice her again
  quietStart: 30,          // s at the start of a session with no noticing (meet the cows first)
  patrolEvery: [45, 75],   // s standing watching between walks
  patrolLength: [20, 40],  // m walked per patrol
  edge: 6,                 // m outside the herd's spread where he waits
  // His speeds come from his clips, so his paws never slide (Caitlin 12-12: "indy moves faster than his legs would
  // imply"). Measured from the paws in each clip of the 12-12 v3 indy.glb (all four paws agree within ~3%; the gallop
  // within ~10%): stalk 0.27 m/s, walk 0.70, trot ('run') 1.70, gallop 3.6. A clip may play from 0.6x to maxRate x
  // its made speed, no faster, so his top speed is the gallop at 1.5x = 5.4 m/s.
  maxRate: 1.5,
  maxSpeed: 3.6 * 1.5,     // m/s his fastest: the gallop clip at maxRate (a working collie can go faster; judgement)
  runSpeed: 4,             // m/s: above this she counts as running, so he trots behind and drops back; below it he
                           // can gallop round her. The hen walks at 2.5 and runs at 8 (config.js)
  circleSpeed: 2.2,        // m/s round her while she stands still (a trot)
  flankAngle: 1.0,         // rad off her nose where he paces a walking hen, so he is in front-side and in view
  speed: { stalk: 0.27, walk: 0.70, run: 1.70, gallop: 3.6 }, // m/s each clip shows at normal rate [measured]
  // where he looks: yawMax/pitchUp/pitchDown = how far neck + head can turn (rad); share = how the turn splits over
  // neck1, neck2, head; rate = how fast he follows (1/s); range m; sight = half his field of view (rad; a dog sees
  // roughly 240 deg round, a general figure, not measured for Indy)
  look: { yawMax: 1.2, pitchUp: 0.9, pitchDown: 0.5, share: [0.3, 0.3, 0.4], rate: 5, range: 30, sight: 2.2, near: 12 }, // near: m within which he follows her all round [judgement]
  restClear: 10,           // m: a place he goes to wait is at least this far from her
  turnRate: 3.0,           // rad/s
  clear: 0.45,             // m kept from rocks and walls
  cowGap: 1.2,             // m kept from cows' middles (he may slip between them when boxed in)
  fade: 0.25,              // s between clips
};

const rnd = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function createIndy({ heightAt, herds, solidsNear = () => [], onEvent = () => {} }) {
  const group = new THREE.Group();
  group.name = 'indy';
  group.visible = false;
  let rocksNear = null;
  const dog = { x: 0, z: 0, heading: 0, state: 'rest', t: 0, timer: 10, home: null, path: [], placed: false,
    clock: 0, cool: 0, stuck: 0, stuckAt: null, vel: 0, gait: null, legs: 0, eyeing: false, still: 0, seen: 0, flewAt: null, barked: false, tilted: false };
  const hen = { x: 0, z: 0, px: null, pz: null, speed: 0, air: false, dir: 0 };
  let mixer = null, act = {}, current = null, model = null, lookBones = null;
  const look = { yaw: 0, pitch: 0 }; // how far his neck and head are turned toward her now
  let lookBase = null; // the clip's own neck/head pose this frame, before the look is added

  new GLTFLoader().loadAsync(INDY.file).then((gltf) => {
    model = gltf.scene;
    model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    group.add(model);
    mixer = new THREE.AnimationMixer(model);
    for (const a of gltf.animations) {
      const action = mixer.clipAction(a);
      if (['crouch', 'lie', 'bark', 'head_tilt'].includes(a.name)) { action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; }
      act[a.name] = action;
    }
    lookBones = ['neck1', 'neck2', 'head'].map((n) => model.getObjectByName(n));
    play('idle', 0);
  });

  function play(name, fade = INDY.fade) {
    const next = act[name];
    if (!next || next === current) return;
    next.reset().play();
    next.timeScale = 1;
    if (current) current.crossFadeTo(next, fade, false);
    current = next;
  }
  const done = (name) => act[name] && current === act[name] && act[name].time >= act[name].getClip().duration - 1e-3;

  // his part of the herd: the visible cows that share the centre he works at
  function herdNow() {
    const g = herds.find((h) => h.id === INDY.group);
    if (!g) return null;
    const live = g.cows.filter((c) => c.holder.visible);
    if (!live.length) return null;
    if (!dog.home || !live.some((c) => c.centre === dog.home)) {
      // pick the centre nearest the hen when he first appears
      const centres = [...new Set(live.map((c) => c.centre))];
      dog.home = centres.reduce((a, b) => (Math.hypot(a[0] - hen.x, a[1] - hen.z) <= Math.hypot(b[0] - hen.x, b[1] - hen.z) ? a : b));
      dog.placed = false;
    }
    const mine = live.filter((c) => c.centre === dog.home);
    let x = 0, z = 0, r = 0;
    for (const c of mine) { x += c.x; z += c.z; }
    x /= mine.length; z /= mine.length;
    for (const c of mine) r = Math.max(r, Math.hypot(c.x - x, c.z - z));
    return { x, z, r: Math.max(r, 6), cows: live };
  }

  // obstacles: same shapes the cows use (rocks taller than 30 cm, standing buildings, other animals)
  const boxes = new Map(), _b = new THREE.Box3(), _m = new THREE.Matrix4();
  function boxOf(it, isRock) {
    let b = boxes.get(it.id);
    if (b === undefined) {
      if (!it.geometry.boundingBox) it.geometry.computeBoundingBox();
      _b.copy(it.geometry.boundingBox).applyMatrix4(it.place ? _m.copy(it.place()) : _m.identity());
      const cx = (_b.min.x + _b.max.x) / 2, cz = (_b.min.z + _b.max.z) / 2;
      b = isRock && _b.max.y - heightAt(cx, cz) < 0.3 ? null : { x0: _b.min.x, x1: _b.max.x, z0: _b.min.z, z1: _b.max.z };
      boxes.set(it.id, b);
    }
    return b;
  }
  const hits = (b, x, z, m) => b && x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m;
  let avoidHen = false; // while patrolling or going back he walks round her, never past her within minGap
  function clear(x, z, cows) {
    if (avoidHen && Math.hypot(hen.x - x, hen.z - z) < INDY.minGap) return false;
    if (rocksNear) for (const it of rocksNear(x, z, 1.5)) if (it.id[0] !== 'p' && hits(boxOf(it, true), x, z, INDY.clear)) return false;
    for (const it of solidsNear(x, z, 3)) if (hits(boxOf(it, false), x, z, INDY.clear)) return false;
    for (const c of cows || []) if (Math.hypot(c.x - x, c.z - z) < INDY.cowGap) return false;
    return true;
  }
  function spotNear(x, z, cows) {
    if (clear(x, z, cows)) return [x, z];
    for (let r = 1; r < 15; r++) for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, xx = x + Math.sin(a) * r, zz = z + Math.cos(a) * r;
      if (clear(xx, zz, cows)) return [xx, zz];
    }
    return [x, z];
  }

  // walk toward (tx, tz) at speed; turn smoothly; sidestep anything in the way. Returns distance left.
  function steer(tx, tz, speed, dt, cows) {
    const dx = tx - dog.x, dz = tz - dog.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return d;
    let want = Math.atan2(dx, dz);
    const look = 0.6;
    if (!clear(dog.x, dog.z, cows)) cows = null; // already squeezed among cows: let him walk out
    let found = false;
    for (const herd of cows ? [cows, null] : [null]) { // boxed in by cows: slip between them
      for (let k = 0; k < 9 && !found; k++) {
        const a = want + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.45;
        if ([0.04, 0.25, look].every((r) => clear(dog.x + Math.sin(a) * r, dog.z + Math.cos(a) * r, herd))) { want = a; found = true; cows = herd; }
      }
      if (found) break;
    }
    turnTo(want, dt);
    // move along where he faces, slower while turning hard
    const align = Math.max(0, Math.cos(angDiff(want, dog.heading)));
    const step = Math.min(d, speed * dt * align);
    const nx = dog.x + Math.sin(dog.heading) * step, nz = dog.z + Math.cos(dog.heading) * step;
    if (clear(nx, nz, cows)) { dog.x = nx; dog.z = nz; }
    return d - step;
  }
  // move toward (tx, tz) at up to spd, closing faster the further off he is; the clip follows the speed
  let _dt = 0;
  function pace(tx, tz, spd, h, stalking = false) {
    const far = Math.hypot(tx - dog.x, tz - dog.z);
    let v = Math.min(spd, INDY.maxSpeed, far < 0.3 ? 0 : spd <= INDY.speed.stalk * INDY.maxRate ? spd : spd * Math.min(1, 0.4 + far / 4));
    // kept inside what the clip for that speed can show (0.6x to maxRate x its own speed)
    const S = INDY.speed, M = INDY.maxRate;
    const want = stalking && v <= S.stalk * M ? 'stalk' : v <= S.walk * M ? 'walk' : v <= S.run * M ? 'run' : 'gallop';
    if (v > 0) v = Math.max(S[want] * (want === 'walk' && !stalking ? 0.5 : 0.6), Math.min(S[want] * M, v));
    const x0 = dog.x, z0 = dog.z;
    const left = steer(tx, tz, v, _dt, h.cows);
    const moved = Math.hypot(dog.x - x0, dog.z - z0);
    // blocked (a rock or wall between him and his spot, which his simple steering can't get round): count it
    if (v > 0 && moved < 0.2 * v * _dt) dog.stuck += _dt; else dog.stuck = Math.max(0, dog.stuck - _dt);
    gaitFrom(moved / _dt, stalking);
    return left;
  }
  // The legs follow how fast he ACTUALLY moved this moment, not how fast he meant to (Caitlin 12-12: "hes running in
  // place" when a rock, a cow or a hard turn held him back; year-layers 18:32). Standing still = idle. A clip is kept
  // while his speed stays inside what it can show (0.6x to maxRate x), so it doesn't flicker between gaits.
  // The low stalk walk is only for creeping up on her (Caitlin 12-12: "he crouches at like nothing. That should only
  // happen when he stalks the bird"); any other slow step is a slow walk.
  function gaitFrom(u, stalking) {
    const S = INDY.speed, M = INDY.maxRate;
    dog.vel += (u - dog.vel) * Math.min(1, _dt * 6);
    const w = dog.vel;
    dog.legs = 0;
    if (w < (stalking ? S.stalk * 0.6 : 0.15)) { if (!dog.turnStep && current !== act.idle && current !== act.head_tilt) play('idle', 0.3); return; }
    const lo = (g) => S[g] * (g === 'walk' && !stalking ? 0.2 : 0.6);
    let g = dog.gait;
    const ok = g && current === act[g] && w >= lo(g) && w <= S[g] * M && (g !== 'stalk' || stalking);
    if (!ok) g = stalking && w <= S.stalk * M ? 'stalk' : w <= S.walk * M ? 'walk' : w <= S.run * M ? 'run' : 'gallop';
    dog.gait = g;
    play(g);
    const rate = Math.max(g === 'walk' && !stalking ? 0.2 : 0.6, Math.min(M, w / S[g]));
    if (act[g]) act[g].timeScale = rate;
    dog.legs = S[g] * rate; // ground speed his paws show (for tests)
  }
  function turnTo(a, dt) {
    const diff = angDiff(a, dog.heading), max = INDY.turnRate * dt;
    dog.heading += Math.max(-max, Math.min(max, diff));
  }

  function restSpot(h, near = false) {
    // near: wait on the side of the herd he is already on (after a chase), else anywhere round the edge
    // never right next to her (in a test he walked back to a still hen and stood 1.8 m off her)
    const r = h.r + INDY.edge;
    let a = 0;
    for (let i = 0; i < 12; i++) {
      a = near ? Math.atan2(dog.x - h.x, dog.z - h.z) + rnd(-0.8, 0.8) * (1 + i * 0.3) : Math.random() * Math.PI * 2;
      if (hen.px === null || Math.hypot(h.x + Math.sin(a) * r - hen.x, h.z + Math.cos(a) * r - hen.z) > INDY.restClear) break;
    }
    return spotNear(h.x + Math.sin(a) * r, h.z + Math.cos(a) * r, h.cows);
  }
  function planPatrol(h) {
    // a stretch of the herd edge, 20-40 m long, then a new place to wait
    const len = rnd(...INDY.patrolLength), r = h.r + INDY.edge;
    let a = Math.atan2(dog.x - h.x, dog.z - h.z);
    const dir = Math.random() < 0.5 ? 1 : -1, steps = Math.max(2, Math.round(len / 8));
    dog.path = [];
    for (let i = 0; i < steps; i++) {
      a += dir * (len / steps) / r;
      dog.path.push(spotNear(h.x + Math.sin(a) * r, h.z + Math.cos(a) * r, h.cows));
    }
  }
  function go(state) {
    dog.state = state;
    dog.t = 0;
    dog.stuck = 0; dog.stuckAt = null;
    onEvent(state, { x: dog.x, z: dog.z });
  }

  function update(dt, henPos, henAirborne = false, henHeading = null) {
    if (!dt) return; // paused or a slider jump: hold the pose
    _dt = dt;
    dog.clock += dt;
    const h0 = dog.heading, x0 = dog.x, z0 = dog.z;
    // the hen: where she is and how fast she moves
    hen.x = henPos.x; hen.z = henPos.z; hen.air = henAirborne;
    if (hen.px !== null) hen.speed = hen.speed * 0.8 + 0.2 * (Math.hypot(hen.x - hen.px, hen.z - hen.pz) / dt);
    if (hen.px !== null && Math.hypot(hen.x - hen.px, hen.z - hen.pz) > 0.004) hen.dir = Math.atan2(hen.x - hen.px, hen.z - hen.pz);
    hen.px = hen.x; hen.pz = hen.z;

    const h = herdNow();
    group.visible = !!h;
    if (!h) { dog.home = null; dog.state = 'rest'; return; }
    if (!dog.placed || Math.hypot(dog.x - h.x, dog.z - h.z) > 150) {
      // first appearance (or the herd moved under a slider jump): stand at the herd's edge
      [dog.x, dog.z] = restSpot(h);
      dog.heading = Math.atan2(h.x - dog.x, h.z - dog.z);
      dog.placed = true; dog.state = 'rest'; dog.timer = rnd(...INDY.patrolEvery);
      if (act.idle) play('idle', 0);
    }
    dog.t += dt;
    dog.cool -= dt;
    const dx = hen.x - dog.x, dz = hen.z - dog.z, dist = Math.hypot(dx, dz), toHen = Math.atan2(dx, dz);
    const moving = hen.speed > 0.3;
    // in his line of sight: close enough and not behind him
    // close by (within look.near) he hears and keeps track of her even behind him (Caitlin 12-12: "whenever the bird
    // is close indy's head should follow the bird around")
    const inSight = dist < INDY.look.near || (dist < INDY.look.range && Math.abs(angDiff(toHen, dog.heading)) < INDY.look.sight);
    avoidHen = (dog.state === 'patrol' || dog.state === 'return') && !hen.air;

    // can he notice her now?
    if ((dog.state === 'rest' || dog.state === 'patrol') && dog.clock > INDY.quietStart && dog.cool <= 0 && !hen.air) {
      const inFront = Math.abs(angDiff(toHen, dog.heading)) < Math.PI / 2;
      if ((moving && inFront && dist < INDY.noticeMoving) || dist < INDY.noticeStill) {
        go('notice'); dog.tilted = false; dog.seen = 0;
      }
    }

    switch (dog.state) {
      case 'rest': {
        if (current !== act.idle) play('idle', 0.4);
        // faces the cows; if she is in sight but past where his head can turn, he turns his body to her
        if (inSight && Math.abs(angDiff(toHen, dog.heading)) > INDY.look.yawMax * 0.9) turnTo(toHen, dt * 0.5);
        else if (!inSight) turnTo(Math.atan2(h.x - dog.x, h.z - dog.z), dt * 0.3);
        dog.timer -= dt;
        if (dog.timer <= 0) { planPatrol(h); go('patrol'); play('walk'); }
        break;
      }
      case 'patrol': {
        // a patrol point right by her is dropped (in a test, a patrol during the 90 s cooldown passed 1.1 m from her)
        if (dog.path.length > 1 && Math.hypot(dog.path[0][0] - hen.x, dog.path[0][1] - hen.z) < INDY.minGap + 1) dog.path.shift();
        const [tx, tz] = dog.path[0];
        if (pace(tx, tz, INDY.speed.walk, h) < 0.4 || dog.t > 120 || dog.stuck > 2) { // blocked: skip that point (year-layers 18:32)
          dog.path.shift(); dog.t = 0; dog.stuck = 0;
          if (!dog.path.length) { go('rest'); dog.timer = rnd(...INDY.patrolEvery); play('idle', 0.4); }
        }
        break;
      }
      case 'notice': {
        // stand, turn to her, tilt the head once
        turnTo(toHen, dt);
        if (!dog.tilted && Math.abs(angDiff(toHen, dog.heading)) < 0.3 && dog.t > 0.5) { play('head_tilt'); dog.tilted = true; }
        else if (!dog.tilted && current !== act.idle) play('idle', 0.4); // gets up
        if (hen.air) { dog.flewAt = 0; go('watchfly'); }
        else if (dog.tilted && (done('head_tilt') || dog.t > 3.5)) { go('follow'); dog.still = 0; }
        break;
      }
      case 'follow': {
        if (!dog.eyeing) dog.seen += dt; // while he eyes her, the whistle decides when he stops
        if (hen.air) { dog.flewAt = 0; dog.barked = false; go('watchfly'); break; }
        const fromHerd = Math.hypot(dog.x - h.x, dog.z - h.z);
        if (dist > INDY.giveUpDistance || dog.seen > INDY.giveUpSeconds || fromHerd > h.r + INDY.leash) { giveUp(); break; }
        dog.still = moving ? 0 : dog.eyeing ? dog.still + dt : dog.still; // counts once he is in front of her
        if (dog.still > INDY.stillWhistle) { onEvent('whistle', { x: dog.x, z: dog.z }); giveUp(); break; }
        dog.eyeing = false;
        const facing = henHeading ?? hen.dir, around = Math.atan2(dog.x - hen.x, dog.z - hen.z); // where he is, seen from her
        // Real game speeds (year-layers thread 12-12): the hen WALKS at 2.5 m/s and RUNS at 8 m/s, so "running" starts
        // above runSpeed 4, and to get round a walking hen he must move faster than she does (pace() picks the clip
        // and speeds it up to match, so his feet keep up with the ground).
        if (dog.stuck > 1.5 && !dog.stuckAt) dog.stuckAt = [hen.x, hen.z];
        if (dog.stuckAt && (hen.speed > INDY.runSpeed || Math.hypot(hen.x - dog.stuckAt[0], hen.z - dog.stuckAt[1]) > 3)) { dog.stuckAt = null; dog.stuck = 0; }
        if (dog.stuckAt) {
          // can't get round to his spot: stands where he is, turned to her, until she moves on (year-layers 12-12).
          // No crouch here: he only drops low when he is stalking her, in front of her (Caitlin 12-12)
          turnTo(toHen, dt);
          if (current !== act.idle) play('idle', 0.3);
        } else if (hen.speed > INDY.runSpeed) {
          // she runs: trot behind her and to the side he is already on (she soon outruns him and he gives up)
          dog.tilted2 = false;
          const back = facing + Math.PI, side = angDiff(around, back) >= 0 ? 1 : -1, a = back + side * INDY.sideAngle;
          pace(hen.x + Math.sin(a) * INDY.followGap, hen.z + Math.cos(a) * INDY.followGap, INDY.maxSpeed, h);
        } else if (moving) {
          // she walks: circle out round her to her front-side and pace her there, the side he is already on
          dog.tilted2 = false;
          const side = angDiff(around, facing) >= 0 ? 1 : -1, gap = angDiff(facing + side * INDY.flankAngle, around);
          const a = around + Math.sign(gap) * Math.min(Math.abs(gap), 0.6); // work round her a bit at a time
          pace(hen.x + Math.sin(a) * INDY.followGap, hen.z + Math.cos(a) * INDY.followGap,
            Math.abs(gap) > 0.5 ? INDY.maxSpeed : hen.speed * 1.1 + 0.5, h);
        } else {
          // she stops: swing round to her front at 5 m, then drop low and "eye" her
          const gap = angDiff(facing, around);
          if (Math.abs(gap) > 0.3) {
            dog.tilted2 = false;
            const a = around + Math.sign(gap) * Math.min(Math.abs(gap), 0.6);
            pace(hen.x + Math.sin(a) * INDY.followGap, hen.z + Math.cos(a) * INDY.followGap, Math.abs(gap) > 0.8 ? INDY.circleSpeed : INDY.speed.walk * INDY.maxRate, h);
          } else {
            const sx = hen.x + Math.sin(facing) * INDY.followGap, sz = hen.z + Math.cos(facing) * INDY.followGap;
            if (Math.hypot(sx - dog.x, sz - dog.z) > 0.6) {
              // creeps in low only when that takes him toward her (he faces her as he stalks); else a slow walk
              const toward = Math.abs(angDiff(Math.atan2(sx - dog.x, sz - dog.z), toHen)) < 0.6;
              pace(sx, sz, INDY.speed.stalk, h, toward);
            }
            else {
              dog.eyeing = true;
              turnTo(toHen, dt);
              if (dog.still > 2 && !dog.tilted2) { play('head_tilt'); dog.tilted2 = true; }
              else if (Math.abs(angDiff(toHen, dog.heading)) > 0.3) { if (current !== act.idle && current !== act.head_tilt) play('idle', 0.3); } // turns first
              else if (current === act.head_tilt && done('head_tilt')) play('crouch');
              else if (current !== act.crouch && current !== act.head_tilt) play('crouch');
            }
          }
        }
        if (Math.hypot(hen.x - dog.x, hen.z - dog.z) < INDY.minGap) {
          // never closer than the gap: push back along the line
          const k = INDY.minGap / Math.hypot(hen.x - dog.x, hen.z - dog.z);
          dog.x = hen.x + (dog.x - hen.x) * k; dog.z = hen.z + (dog.z - hen.z) * k;
        }
        break;
      }
      case 'watchfly': {
        // she flew: stop dead, watch her go, one bark, then home
        turnTo(toHen, dt);
        dog.flewAt += dt;
        if (dog.flewAt < 1.5) { if (current !== act.idle) play('idle'); }
        else if (!dog.barked) { play('bark'); dog.barked = true; onEvent('bark', { x: dog.x, z: dog.z }); }
        else if (done('bark') || dog.flewAt > 3.5) giveUp();
        break;
      }
      case 'return': {
        const [tx, tz] = dog.path[0];
        // trots home from far off, walks the last stretch
        const home = Math.hypot(tx - dog.x, tz - dog.z);
        if (pace(tx, tz, home > 12 ? INDY.speed.run : INDY.speed.walk * 1.2, h) < 0.4 || dog.t > 120 || dog.stuck > 2) { go('rest'); dog.timer = rnd(...INDY.patrolEvery); play('idle', 0.4); }
        break;
      }
    }

    // turning on the spot steps his feet round instead of pivoting on planted paws (Caitlin 12-12: "he pivots on the
    // ground when i run around him without moving his legs"): while he turns faster than ~0.35 rad/s and hardly moves,
    // the walk plays at the speed his paws travel round (front paws ~0.3 m from his middle); it stops below 0.2 rad/s.
    dog.turnW = (dog.turnW || 0) * 0.75 + 0.25 * Math.abs(angDiff(dog.heading, h0)) / dt;
    const movedNow = Math.hypot(dog.x - x0, dog.z - z0) / dt;
    const canStep = current !== act.crouch && current !== act.bark && current !== act.stalk;
    if (movedNow < 0.15 && canStep && dog.turnW > (dog.turnStep ? 0.2 : 0.35)) {
      dog.turnStep = true;
      play('walk', 0.2);
      act.walk.timeScale = Math.max(0.45, Math.min(1.2, 0.3 * dog.turnW / INDY.speed.walk));
      dog.legs = 0;
    } else if (dog.turnStep) {
      dog.turnStep = false;
      if (movedNow < 0.15 && current === act.walk) play('idle', 0.3);
    }
    // he is only ever crouched while eyeing her from in front, facing her (Caitlin 12-12)
    if (current === act.crouch && !(dog.state === 'follow' && dog.eyeing && Math.abs(angDiff(toHen, dog.heading)) < 0.5)) play('idle', 0.3);
    // pose: on the ground, facing his heading, gently tilted with the slope
    const y = heightAt(dog.x, dog.z);
    group.position.set(dog.x, y, dog.z);
    const f = 0.4, ahead = heightAt(dog.x + Math.sin(dog.heading) * f, dog.z + Math.cos(dog.heading) * f);
    const behind = heightAt(dog.x - Math.sin(dog.heading) * f, dog.z - Math.cos(dog.heading) * f);
    group.rotation.set(0, 0, 0);
    group.rotateY(dog.heading);
    group.rotateX(-Math.atan2(ahead - behind, 2 * f) * 0.8);
    // undo last frame's look first: three's mixer only rewrites a bone when its clip value changes, so on a still
    // neck the turn would otherwise pile up frame after frame
    if (lookBase) lookBones.forEach((b, i) => b.quaternion.copy(lookBase[i]));
    if (mixer) mixer.update(dt);
    if (lookBones && lookBones.every(Boolean)) lookBase = lookBones.map((b, i) => (lookBase ? lookBase[i].copy(b.quaternion) : b.quaternion.clone()));
    // head and neck follow her while she is in his line of sight (Caitlin 12-12: "his head should also follow the
    // bird as it moves around and is in his line of site"), added on top of whatever clip is playing
    if (lookBones && lookBones.every(Boolean)) {
      const L = INDY.look, rel = angDiff(toHen, dog.heading);
      let ty = 0, tp = 0;
      if (inSight) {
        ty = Math.max(-L.yawMax, Math.min(L.yawMax, rel));
        const up = Math.atan2((henPos.y ?? y) + 0.1 - (y + 0.5), Math.max(dist, 0.5));
        tp = Math.max(-L.pitchDown, Math.min(L.pitchUp, up));
      }
      const k = Math.min(1, L.rate * dt);
      look.yaw += (ty - look.yaw) * k; look.pitch += (tp - look.pitch) * k;
      applyLook(look.yaw, look.pitch);
    }
  }
  const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _ax = new THREE.Vector3();
  function applyLook(yaw, pitch) {
    group.updateMatrixWorld(true);
    const hd = dog.heading + yaw; // pitch about the axis across where his nose points after the turn
    const right = new THREE.Vector3(Math.cos(hd), 0, -Math.sin(hd)); // + turns the nose down
    lookBones.forEach((b, i) => {
      const s = INDY.look.share[i];
      b.parent.getWorldQuaternion(_pq).invert();
      _q.setFromAxisAngle(_ax.set(0, 1, 0).applyQuaternion(_pq), yaw * s); b.quaternion.premultiply(_q);
      _q.setFromAxisAngle(_ax.copy(right).applyQuaternion(_pq), -pitch * s); b.quaternion.premultiply(_q);
      b.updateMatrixWorld(true);
    });
  }


  function giveUp() {
    dog.cool = INDY.cooldown;
    const h = herdNow();
    dog.path = h ? [restSpot(h, true)] : [[dog.x, dog.z]];
    dog.tilted2 = false;
    go('return');
    play('walk');
  }

  return {
    group,
    update,
    setRocks: (fn) => { rocksNear = fn; boxes.clear(); },
    state: () => ({ ...dog, path: undefined, clip: current ? current.getClip().name : null, ts: current ? current.timeScale : 0, look: { ...look } }),
  };
}
