// The player's bird: the summer hen, walked with the keyboard. A few simple shapes stand in until the model loads.
// It follows the real ground (terrain.heightAt) and stays inside the terrain's walkable bounds.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The summer hen (world/source/bird/), made in Meshy from Caitlin's photos. She is the main character and the
// default bird (Caitlin, 2026-12-10: "yes summer hen is the main character"). ?bird=stand-in shows the old shapes.
const NEW_BIRD_URL = '../world/exports/bird/ptarmigan_hen.glb'; // summer hen from her Meshy model, ~21.7k triangles (budget not set yet)
const NEW_BIRD_LENGTH = 0.355; // metres, bill tip to tail tip as exported from Blender
const params = new URLSearchParams(location.search);
const useNewBird = params.get('bird') !== 'stand-in';
// Review aid: ?anim=peck loops one clip (names: idle walk peck freeze flush fly lay
// settle_nest sit_nest stand_nest alarm lead_away turn_back). Without it: idle when still, walk when moving.
const reviewClip = params.get('anim');
// Review aid: ?cock=show puts the summer cock 1.2 m ahead of the start, looping his display.
const COCK_URL = '../world/exports/bird/ptarmigan_cock.glb';
const showCock = params.get('cock') === 'show';
// Review aid: ?chicks=show lines up four chicks at growing sizes beside the start, each looping a clip
// (chick clips: idle walk run peck freeze peep flutter huddle). Chick model is about 6.5 cm tall at scale 1.
const CHICK_URL = '../world/exports/bird/ptarmigan_chick.glb';
const showChicks = params.get('chicks') === 'show';
// The same review also adds one teenage bird (her second Meshy model), about 20 cm tall at scale 1
// (clips: idle walk run peck freeze alarm fly glide flush turn_back).
const TEEN_URL = '../world/exports/bird/ptarmigan_teen.glb';

// Brood growth (Caitlin's pick 12-08: overlap the sizes and swap). growth runs 0 (just hatched) to 1 (teen grown).
// The chick model grows from 6.5 to 11 cm, then the teen model takes over at the same 11 cm and grows to 20 cm,
// so the swap happens with no jump in size. Heights are real-world metres before the hen's world scale.
const CHICK_HEIGHT = 0.065, TEEN_HEIGHT = 0.20, SWAP_HEIGHT = 0.11, SWAP_AT = 0.5;
export function broodStage(growth) {
  const g = THREE.MathUtils.clamp(growth, 0, 1);
  if (g < SWAP_AT) {
    const h = THREE.MathUtils.lerp(CHICK_HEIGHT, SWAP_HEIGHT, g / SWAP_AT);
    return { model: 'chick', scale: h / CHICK_HEIGHT };
  }
  const h = THREE.MathUtils.lerp(SWAP_HEIGHT, TEEN_HEIGHT, (g - SWAP_AT) / (1 - SWAP_AT));
  return { model: 'teen', scale: h / TEEN_HEIGHT };
}

function buildBird() {
  const bird = new THREE.Group();
  const plumage = new THREE.MeshLambertMaterial({ color: '#e9e4da' });
  const dark = new THREE.MeshLambertMaterial({ color: '#2a2622' });
  const red = new THREE.MeshLambertMaterial({ color: '#c8322a' });

  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), plumage);
  body.scale.set(1, 0.8, 1.3);
  body.position.y = 1;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), plumage);
  head.position.set(0, 1.7, 1);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 6), dark);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 1.65, 1.55);

  // The red comb above the eye.
  const comb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.25), red);
  comb.position.set(0, 2.05, 1.05);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.5), dark);
  tail.position.set(0, 1.1, -1.3);

  bird.add(body, head, beak, comb, tail);
  return bird;
}

// Light the Blender birds like the terrain: half-strength sky light (main.js SKY_LIGHT_STRENGTH), no self-glow, and
// sun shadows on and from them, so the sun does the shaping (Caitlin, 2026-12-08: "they sort of glow weird").
// 2026-12-11: 0.5 -> 0.2. At 0.5 the sky light lit her evenly from every side, so she read as softly glowing against
// dark rock (Caitlin: "almost like she's glowing slightly"); fog, two-sided faces and the shadow patch made no difference.
const BIRD_SKY_LIGHT = 0.2;
function litBySun(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    for (const m of [].concat(o.material)) {
      m.envMapIntensity = BIRD_SKY_LIGHT;
      if (m.emissive) { m.emissive.setRGB(0, 0, 0); m.emissiveMap = null; m.emissiveIntensity = 0; }
      m.needsUpdate = true;
    }
  });
  return root;
}

// A soft dark patch under the feet. The scene has no real shadows, and a bird without one looks like it floats.
function contactShadow() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,0.25)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.32),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.004; m.renderOrder = 1;
  return m;
}

export function createBird(config, terrain) {
  const mesh = new THREE.Group();
  let henShadow = null; // her soft shadow patch; in the air it stays on the ground and shrinks (see update)
  const standIn = buildBird();
  // The shapes above are about 2.6 units long; scale them to the bird's real length in metres.
  standIn.scale.setScalar(config.birdLength / 2.6);
  mesh.add(standIn);
  if (useNewBird) {
    new GLTFLoader().loadAsync(NEW_BIRD_URL).then((gltf) => {
      const model = litBySun(gltf.scene);
      model.scale.setScalar(config.birdLength / NEW_BIRD_LENGTH);
      mesh.remove(standIn);
      henShadow = contactShadow();
      mesh.add(model, henShadow);
      mixer = new THREE.AnimationMixer(model);
      for (const clip of gltf.animations) actions[clip.name.replace(/^hen_/, '')] = mixer.clipAction(clip);
      // The hop's single wingbeat: her fly clip played once, sped up to fit inside a hop (about 0.35 s).
      for (const n of ['takeoff', 'land']) if (actions[n]) { actions[n].setLoop(THREE.LoopOnce, 1); actions[n].clampWhenFinished = true; }
      if (actions.fly) {
        const beat = actions.fly.getClip().clone(); beat.name = 'hen_hopflap';
        actions.hopflap = mixer.clipAction(beat).setLoop(THREE.LoopOnce, 1);
        actions.hopflap.timeScale = beat.duration / 0.35;
        // Calmer flight wingbeat (Caitlin, 2026-12-11: the flapping looked "harsh and aggresive"): the fly clip plays at
        // FLY_PACE of its speed (it was made at about 10 beats a second on 12-08).
        // Softer too (Caitlin, 2026-12-11: "can her flapping be a little slower and less aggressive too"): her wingbeat
        // is drawn FLY_SWING of the way from her open glide pose toward the full fly clip, so the wings swing less far.
        if (actions.glide) {
          const soft = softenClip(actions.fly.getClip(), actions.glide.getClip(), FLY_SWING);
          actions.fly = mixer.clipAction(soft);
        }
        actions.fly.timeScale = FLY_PACE;
      }
      play(reviewClip && actions[reviewClip] ? reviewClip : 'idle');
    }).catch((err) => console.warn('New bird failed to load; keeping the stand-in.', err));
  }
  const chickMixers = [];
  if (useNewBird && showChicks) {
    const loader = new GLTFLoader();
    Promise.all([loader.loadAsync(CHICK_URL), loader.loadAsync(TEEN_URL),
      import('three/addons/utils/SkeletonUtils.js')]).then(([chickG, teenG, { clone }]) => {
      const world = config.birdLength / NEW_BIRD_LENGTH; // same world scale as the hen
      const h = config.birdStart.heading;
      // Six growth stages side by side, smallest nearest the hen; the swap sits between the 3rd and 4th.
      [[0, 'walk'], [0.25, 'peck'], [0.49, 'idle'], [0.51, 'idle'], [0.75, 'peck'], [1, 'walk']].forEach(([growth, clipName], i) => {
        const stage = broodStage(growth);
        const g = stage.model === 'chick' ? chickG : teenG;
        const bird = litBySun(clone(g.scene));
        bird.scale.setScalar(world * stage.scale);
        const side = 0.25 + i * 0.16;
        const x = config.birdStart.x + Math.cos(h) * side, z = config.birdStart.z - Math.sin(h) * side;
        const holder = new THREE.Group();
        holder.position.set(x, terrain.heightAt(x, z), z);
        holder.rotation.y = h;
        holder.add(bird);
        (mesh.parent || mesh).add(holder);
        const mixer = new THREE.AnimationMixer(bird);
        const clip = g.animations.find((c) => c.name === stage.model + '_' + clipName);
        if (clip) mixer.clipAction(clip).play();
        chickMixers.push(mixer);
      });
    }).catch((err) => console.warn('Chicks or teen failed to load.', err));
  }
  let cockMixer = null;
  if (useNewBird && showCock) {
    new GLTFLoader().loadAsync(COCK_URL).then((gltf) => {
      const cock = litBySun(gltf.scene);
      cock.scale.setScalar(config.birdLength / NEW_BIRD_LENGTH);
      const h = config.birdStart.heading;
      const x = config.birdStart.x + Math.sin(h) * 1.2, z = config.birdStart.z + Math.cos(h) * 1.2;
      const holder = new THREE.Group();
      holder.position.set(x, terrain.heightAt(x, z), z);
      holder.rotation.y = h + Math.PI; // facing the hen
      holder.add(cock, contactShadow());
      (mesh.parent || mesh).add(holder);
      cockMixer = new THREE.AnimationMixer(cock);
      const display = gltf.animations.find((c) => c.name === 'cock_display');
      if (display) cockMixer.clipAction(display).play();
    }).catch((err) => console.warn('Cock failed to load.', err));
  }
  const FLY_PACE = 0.42; // 12-11 her "a little slower" (was 0.6): about 4 wingbeats a second
  const FLY_SWING = 0.65; // share of the fly clip's swing kept (1 = as made)
  // A copy of `clip` whose every key is pulled toward `toward`'s first pose: k = 1 keeps the clip, 0 holds that pose.
  function softenClip(clip, toward, k) {
    const out = clip.clone(); out.name = clip.name + '_soft';
    const base = new Map(toward.tracks.map((t) => [t.name, t]));
    const q = new THREE.Quaternion(), q0 = new THREE.Quaternion();
    for (const t of out.tracks) {
      const b = base.get(t.name); if (!b) continue;
      const n = t.getValueSize(), v = t.values, b0 = b.values.slice(0, n);
      for (let i = 0; i < v.length; i += n) {
        if (n === 4 && t.ValueTypeName === 'quaternion') {
          q0.fromArray(b0); q.fromArray(v, i); q0.slerp(q, k); q0.toArray(v, i);
        } else for (let j = 0; j < n; j++) v[i + j] = b0[j] + k * (v[i + j] - b0[j]);
      }
    }
    return out;
  }
  let mixer = null;
  const actions = {};
  let current = null;
  function play(name) {
    const next = actions[name];
    if (!next || current === next) return;
    next.reset().play();
    // Into and out of flight the blend is longer, so the wings ease open and shut instead of snapping. Take-off starts
    // from her folded wings and landing ends in them, so those blend quickly.
    const airy = (a) => a === actions.fly || a === actions.glide;
    const fade = next === actions.takeoff ? 0.12 : next === actions.land ? 0.2 : current === actions.takeoff ? 0.25 : current === actions.land ? 0.25 : airy(next) || airy(current) ? 0.35 : 0.2;
    if (current) current.crossFadeTo(next, fade, false);
    current = next;
  }

  const keys = new Set();
  let heading = config.birdStart.heading;
  let stepPhase = 0;
  let obstacles = null; // rocks the bird can't walk through (web/src/obstacles.js), set once the ground detail loads
  let lift = 0;         // how far the bird stands above the terrain, on top of a rock
  let fall = 0;         // speed of a drop off a rock, metres per second
  // In flight she leans forward, head and body tipped nose-down (Caitlin, 2026-12-11: "when she flies can her
  // head/body tilt a little more forward?"). Radians: flying, gliding; eased in and out.
  // 12-12 back to the middle lean (her pick, after trying 0.6 / 0.4); the rest comes from the neck below.
  const FLY_PITCH = 0.3, GLIDE_PITCH = 0.18;
  // In the air her neck reaches forward and down, head tipped back up so her bill points ahead (Caitlin, 2026-12-12:
  // "get the neck to bend over more aerodynamically"). Radians at full lean, about each bone's own side-to-side axis.
  const NECK_BEND = 0.7, HEAD_LIFT = 0.4;
  const SIDE_AXIS = new THREE.Vector3(1, 0, 0);
  const neckBones = {};
  let pitch = 0;
  // Wings lift out from her sides on take-off and fold back along them on landing (Caitlin, 2026-12-12: "more of a
  // natural rise from the sides of the body like it's beginning to lift and flap its wings - then same when it lands").
  const LAND_AHEAD = 0.25; // start the landing clip this far above whatever is under her, coming down, metres
  const LAND_TOUCH = 0.4;  // the landing clip's touch-down pose (frame 25 of 45 at 60 fps), seconds
  const LAND_HOLD = 0.6;   // on the ground, let the landing clip run this long before walking or standing, seconds
  let landT = -1;          // time since the landing clip started (-1: not landing)
  let prevWant = 0;        // last frame's height of the surface under her above the terrain
  function model3d(root) { root.traverse((o) => { if (o.isBone && (o.name === 'neck' || o.name === 'head')) neckBones[o.name] = o; }); }
  mesh.rotation.order = 'YXZ'; // turn (heading) first, then tip about her own side-to-side axis
  // On foot she can walk onto rock no more than 25 cm above the ground, or around the top of a rock she flew or
  // hopped onto (Caitlin, 2026-12-11: walking up a boulder like that "is un realistic").
  // perched: she hopped or flew onto the rock she is on, so she may walk over its top; walking alone never gets her
  // onto rock more than 10 cm up (obstacles.js move).
  let perched = false;
  // Jumping and flying (Space). Caitlin, 2026-12-08: "a jump button (space) to get on taller rocks like the boulder";
  // 2026-12-11: keep the running speed in a jump, "if space is held down [she] can do a little fly", the jump was
  // "way too high" with "such an agressive flap", and no walking up rocks without a jump.
  //   - Tap: a small hop, birdHopHeight up, wings just opening (glide pose). She keeps the speed she had.
  //   - Hold: after the hop she flaps (fly clip) up to birdFlyHeight above the ground and flies forward, for at most
  //     birdFlyTime seconds; then, or when Space is let go, she glides down. Real ptarmigan fly in short low bursts.
  // In the air her feet clear rock up to 10 cm below them (obstacles.js AIR_CLEAR); higher rock stops her.
  let air = null;       // { y, vy, speed, mode: 'hop' | 'fly' | 'glide', t } while in the air
  let jumpAsked = false;
  let rest = 0;         // seconds before she can fly again after a flight
  let groundSpeed = 0;  // signed forward speed on the ground last frame, carried into a jump
  const HOP_NUDGE = 0.8; // a hop with forward held goes at least this fast, m/s, so from standing against a rock she
                        // lands on it, not back where she was (audit 2026-12-11)
  const GRAVITY = 14;   // a little stronger than real, so the hop is quick (a game choice)
  const HOLD_TO_FLY = 0.25; // Space held this long in a hop turns it into a flight, seconds (a quick tap never flies)
  const GLIDE_SINK = 1.2;   // how fast she sinks in a glide, metres per second
  // Flight as an escape, not travel (game designer seat + Caitlin, 2026-12-11, game-design/2026-12-11-flight-game-designer.md):
  //   - the glide follows the slope: her height ABOVE THE GROUND shrinks, so downhill she sails down with it
  //     instead of ending metres up and out of the camera's view ("sometimes she disappears");
  //   - while gliding with forward held she gives single wingbeats to stay up ("a few single flaps to keep her
  //     self aloft"), until the flight has covered FLIGHT_CAP_M; then she only glides down;
  //   - a long flight costs her: a longer rest before the next one (later: louder and seen by predators; free-roam
  //     mode is meant to keep flight free, Caitlin's pick of the split).
  const FLIGHT_CAP_M = 60;  // longest flight, take-off to landing, metres (Caitlin, 2026-12-11)
  const FLAP_EVERY = 1.5, FLAP_LEN = 0.4, FLAP_LIFT = 0.6; // single wingbeats in a glide: seconds apart, seconds long, m/s up
  const MIN_SOAR = 0.5;     // in a long glide she flaps before dropping below this height above the ground, metres
  const LONG_FLIGHT_M = 20, LONG_REST = 4; // after a flight this long, rest this many seconds (else 1)
  let puff = null;          // grit puff where she just landed
  // Auto-flap (Caitlin, 2026-12-11: "for small enough things there's an automatic flap to get her over small obstacles
  // so the user doesnt have to initiate the hop"): with forward held, if rock no higher than AUTO_FLAP_MAX stops her
  // for AUTO_FLAP_AFTER seconds, she gives the same quick hop as a Space tap. Taller rock still needs Space.
  const AUTO_FLAP_MAX = 0.25, AUTO_FLAP_AFTER = 0.15;
  let blockedT = 0;
  let autoRise = null; // set by an auto-flap: the hop only goes this high plus a few centimetres, so it can't lift her onto a taller rock beyond

  // Ignore keys while the year slider has focus, so arrows don't move both.
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    keys.add(e.code);
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); jumpAsked = true; }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  const pressed = (...codes) => codes.some((c) => keys.has(c));

  mesh.position.set(config.birdStart.x, 0, config.birdStart.z);

  function update(dt) {
    const turn = (pressed('ArrowLeft', 'KeyA') ? 1 : 0) - (pressed('ArrowRight', 'KeyD') ? 1 : 0);
    const move = (pressed('ArrowUp', 'KeyW') ? 1 : 0) - (pressed('ArrowDown', 'KeyS') ? 1 : 0);
    const speed = pressed('ShiftLeft', 'ShiftRight') ? config.birdRunSpeed : config.birdWalkSpeed;

    heading += turn * config.birdTurnSpeed * dt;
    if (jumpAsked && !air && obstacles) {
      air = { y: mesh.position.y, vy: Math.sqrt(2 * GRAVITY * (autoRise !== null ? Math.min(config.birdHopHeight, autoRise + 0.06) : config.birdHopHeight)), speed: move > 0 ? Math.max(groundSpeed, HOP_NUDGE) : groundSpeed, mode: 'hop', t: 0,
        from: mesh.position.clone(), flapT: 0, auto: autoRise !== null };
    }
    jumpAsked = false; autoRise = null;
    rest = Math.max(0, rest - dt);
    if (air) {
      air.t += dt; air.age = (air.age ?? 0) + dt;
      const holding = pressed('Space');
      if (air.mode === 'hop' && holding && air.t > HOLD_TO_FLY && rest === 0) {
        air.mode = 'fly'; air.t = 0;
        air.speed = Math.max(air.speed, config.birdFlySpeed);
      } else if (air.mode === 'fly' && (!holding || air.t > config.birdFlyTime || air.dist > FLIGHT_CAP_M)) {
        air.mode = 'glide'; air.t = 0;
      }
      // Flying or gliding she can be steered: forward keeps her at flight speed, letting go of forward slows her
      // (so she can come down on a rock she is over), back nearly stops her.
      if (air.mode !== 'hop') {
        const goal = move > 0 ? Math.max(config.birdFlySpeed, air.carried ?? 0) : move < 0 ? 0.3 : 1.2;
        air.carried = Math.max(air.carried ?? 0, move > 0 ? air.speed : 0);
        air.speed += THREE.MathUtils.clamp(goal - air.speed, -8 * dt, 8 * dt);
      }
    }
    // On the ground she moves at walking or running speed; in the air at the speed she took off or flies with.
    const step = (air ? air.speed : move * speed) * dt;
    let x = mesh.position.x + Math.sin(heading) * step;
    let z = mesh.position.z + Math.cos(heading) * step;
    if (obstacles) [x, z] = obstacles.move(mesh.position.x, mesh.position.z, x - mesh.position.x, z - mesh.position.z, air ? air.y : undefined, perched, air ? air.y : mesh.position.y);
    // The speed she really made along her heading (less when a rock stops her), carried into a jump.
    if (dt > 0) groundSpeed = air ? 0 : ((x - mesh.position.x) * Math.sin(heading) + (z - mesh.position.z) * Math.cos(heading)) / dt;
    if (!air && obstacles && move > 0 && dt > 0 && groundSpeed < 0.5 * speed) {
      // Only onto rock rising no more than AUTO_FLAP_MAX above her feet, and only when that rock is what stops her.
      const { rise } = obstacles.riseAhead(x, z, Math.sin(heading), Math.cos(heading), mesh.position.y);
      blockedT = rise > 0.03 && rise <= AUTO_FLAP_MAX ? blockedT + dt : 0;
      if (blockedT >= AUTO_FLAP_AFTER) { jumpAsked = true; autoRise = Math.max(rise, 0); blockedT = 0; }
    } else if (dt > 0) blockedT = 0;

    // Stay inside the part of the world with detailed ground.
    const b = terrain.bounds;
    mesh.position.x = THREE.MathUtils.clamp(x, b.minX, b.maxX);
    mesh.position.z = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);

    // A small bob while walking.
    stepPhase += Math.abs(move) * speed * dt * 0.8;
    // The Blender bird bobs inside its own walk clip, so only the stand-in gets this one.
    const bob = move !== 0 && !mixer ? Math.abs(Math.sin(stepPhase * 6)) * 0.03 : 0;
    if (mixer) {
      if (!reviewClip) {
        // In a flutter jump she flaps (her flush burst), then walks or stands again on landing.
        // Hop and glide: wings open, no hard flapping (glide); flight: her calmer wingbeat (fly).
        // A tap: one quick wingbeat to get up onto something (Caitlin, 2026-12-11: "it should just be a quick flap").
        let airClip = air && (air.mode === 'hop' ? 'hopflap' : air.mode === 'fly' || air.flapping ? 'fly' : 'glide');
        if (air && actions.takeoff && actions.land) {
          // Coming down to land: not while flying, and not while Space is still held in a hop (she is about to fly).
          // If she climbs again the landing is called off (Caitlin, 2026-12-12: "sometimes ... she just hovers" with
          // her wings folded: the landing had started in a hop that then turned into flight).
          const aboutToFly = air.mode === 'hop' && pressed('Space') && rest === 0;
          const coming = air.mode !== 'fly' && !aboutToFly && air.vy <= 0 && air.age > 0.12 && (air.above ?? 1) - prevWant < LAND_AHEAD;
          if (landT >= 0 && (air.mode === 'fly' || air.vy > 0.5)) landT = -1;
          if (landT >= 0 || coming) airClip = 'land';
          else if (air.age < actions.takeoff.getClip().duration * 0.9) airClip = 'takeoff';
          else if (air.mode === 'hop') airClip = 'glide';
        }
        const landing = actions.land && landT >= 0 && (air || landT < LAND_HOLD);
        play(landing ? 'land' : airClip && actions[airClip] ? airClip : move !== 0 ? 'walk' : 'idle');
        landT = current === actions.land ? Math.max(0, landT) + dt : -1;
        // Until her feet touch, the landing holds at its touch-down pose, wings still spread (Caitlin, 2026-12-12: "she
        // floats without her wings out").
        if (air && current === actions.land && actions.land.time > LAND_TOUCH) actions.land.time = LAND_TOUCH;
        if (actions.walk) actions.walk.timeScale = speed / config.birdWalkSpeed;
      }
      // Undo last frame's neck bend first, in case a clip leaves those bones alone (it would pile up otherwise).
      for (const n of ['neck', 'head']) if (neckBones[n] && neckBones[n + 'Was']) neckBones[n].quaternion.copy(neckBones[n + 'Was']);
      mixer.update(dt);
      // Neck stretched forward in flight, in step with her lean (pitch eases in and out, so this does too).
      if (!neckBones.neck) model3d(mixer.getRoot());
      const k = pitch / FLY_PITCH;
      if (neckBones.neck && neckBones.head) {
        neckBones.neckWas = neckBones.neck.quaternion.clone(); neckBones.headWas = neckBones.head.quaternion.clone();
        if (k > 0.001) {
          neckBones.neck.rotateOnAxis(SIDE_AXIS, NECK_BEND * k);
          neckBones.head.rotateOnAxis(SIDE_AXIS, -HEAD_LIFT * k);
        }
      }
    }
    if (cockMixer) cockMixer.update(dt);
    for (const m of chickMixers) m.update(dt);

    // On a rock the bird stands on its top. Going up is a quick hop (about a tenth of a second for 40 cm); off a
    // higher drop it falls (a flutter down), small steps down it just follows.
    const ground = terrain.heightAt(mesh.position.x, mesh.position.z);
    // (her feet height is passed so a roof's eaves above her don't lift her onto the roof)
    const want = obstacles ? obstacles.surfaceAt(mesh.position.x, mesh.position.z, air ? air.y : mesh.position.y) - ground : 0;
    prevWant = want;
    if (air) {
      air.dist = Math.hypot(mesh.position.x - air.from.x, mesh.position.z - air.from.z);
      // Height above the terrain, kept from frame to frame (not worked out from air.y), so when the slope drops away
      // under her she drops with it rather than suddenly being higher.
      let above = air.above ?? air.y - ground;
      if (air.mode === 'hop') {
        air.vy -= GRAVITY * dt;
        above += air.vy * dt;
        // Off a steep drop a hop turns into a glide, so she never ends up far above the slope.
        if (above > config.birdFlyHeight + 0.3) { air.mode = 'glide'; air.t = 0; air.vy = 0; }
      } else if (air.mode === 'fly') {
        // Flying: climb toward birdFlyHeight above the ground under her, smoothly.
        air.vy = THREE.MathUtils.clamp((config.birdFlyHeight - above) * 4, -GLIDE_SINK, 2.5);
        above += air.vy * dt;
      } else {
        // Gliding: sink toward the ground beneath her, whatever the slope does. Holding forward she soars on with
        // single wingbeats until the flight cap while Space is held; let go and she glides down without flapping.
        // Only while Space is held (Caitlin, 2026-12-11: "if i let go of space though the bird should just float to the ground").
        const soaring = pressed('Space') && move > 0 && air.dist < FLIGHT_CAP_M;
        air.flapT += dt;
        if (soaring && !air.flapping && air.t > 1 && (air.flapT > FLAP_EVERY || above < MIN_SOAR)) { air.flapping = true; air.flapT = 0; }
        if (air.flapping && air.flapT > FLAP_LEN) air.flapping = false;
        air.vy = air.flapping ? FLAP_LIFT : Math.max(air.vy - GRAVITY * dt, -GLIDE_SINK);
        above = Math.min(above + air.vy * dt, config.birdFlyHeight);
      }
      air.above = above;
      air.y = ground + above;
      // Landed: on the way down and at (or below) whatever is under the bird now.
      if (air.vy <= 0 && above <= want) {
        const landedAuto = !!air.auto;
        rest = air.dist > LONG_FLIGHT_M ? LONG_REST : air.mode === 'hop' ? 0 : 1;
        if (air.mode !== 'hop' || air.t > 0.3) landingPuff(mesh.position.x, ground + want, mesh.position.z);
        air = null; lift = want; fall = 0; perched = want > 0.03 && !landedAuto;
      } else {
        const wantPitch = air.mode === 'fly' || air.flapping ? FLY_PITCH : air.mode === 'glide' ? GLIDE_PITCH : 0;
        pitch += THREE.MathUtils.clamp(wantPitch - pitch, -1.5 * dt, 1.5 * dt);
        mesh.position.y = air.y; mesh.rotation.y = heading; mesh.rotation.x = pitch;
        mesh.userData.airLift = above;
        shadowAt(above);
        return;
      }
    }
    if (want < 0.03) perched = false; // back on the ground
    // Steps up follow quickly (8 m/s: a 10 cm step in about 1/80 s), so running up rock she doesn't sink into it.
    if (want >= lift) { lift = Math.min(want, lift + 8 * dt); fall = 0; }
    else if (lift - want < 0.05) { lift = want; fall = 0; }
    else { fall += 6 * dt; lift = Math.max(want, lift - fall * dt); }
    mesh.position.y = ground + lift + bob;
    mesh.rotation.y = heading;
    pitch = Math.max(0, pitch - 3 * dt); mesh.rotation.x = pitch; // levels out quickly on landing
    mesh.userData.airLift = 0;
    shadowAt(0);
    if (puff) {
      puff.t += dt;
      const k = puff.t / 0.6;
      if (k >= 1) { puff.points.removeFromParent(); puff.points.geometry.dispose(); puff = null; }
      else {
        const p = puff.points.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          p.setXYZ(i, puff.dirs[i * 3] * k * 0.25, puff.dirs[i * 3 + 1] * k * 0.08 * (1 - k) * 4, puff.dirs[i * 3 + 2] * k * 0.25);
        }
        p.needsUpdate = true;
        puff.points.material.opacity = 0.8 * (1 - k);
      }
    }
  }

  // Her shadow patch stays on the ground under her in the air, smaller and fainter the higher she is, so the
  // player can judge where she will come down (game designer seat, 2026-12-11).
  function shadowAt(above) {
    if (!henShadow) return;
    henShadow.position.y = 0.004 - above;
    henShadow.scale.setScalar(1 / (1 + 1.2 * above));
    henShadow.material.opacity = 1 / (1 + 1.5 * above);
  }

  // A small puff of grit where she lands: a dozen pale specks thrown out low and fading in 0.6 s.
  function landingPuff(x, y, z) {
    if (puff) { puff.points.removeFromParent(); puff.points.geometry.dispose(); }
    const n = 14, dirs = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.5 + 0.5 * Math.random();
      dirs[i * 3] = Math.cos(a) * r; dirs[i * 3 + 1] = 0.5 + Math.random(); dirs[i * 3 + 2] = Math.sin(a) * r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    const points = new THREE.Points(g, new THREE.PointsMaterial({ color: '#b9b2a4', size: 0.025, transparent: true, opacity: 0.8, depthWrite: false }));
    points.position.set(x, y + 0.01, z);
    points.frustumCulled = false;
    (mesh.parent || mesh).add(points);
    puff = { points, dirs, t: 0 };
  }

  return { mesh, update, heading: () => heading, airborne: () => !!air,
    // For the ?obstacles readout.
    debugState: () => ({ perched, air: air ? air.mode : null }), setObstacles: (o) => { obstacles = o; } };
}
