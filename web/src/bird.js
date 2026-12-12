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
const BIRD_SKY_LIGHT = 0.5;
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
  const standIn = buildBird();
  // The shapes above are about 2.6 units long; scale them to the bird's real length in metres.
  standIn.scale.setScalar(config.birdLength / 2.6);
  mesh.add(standIn);
  if (useNewBird) {
    new GLTFLoader().loadAsync(NEW_BIRD_URL).then((gltf) => {
      const model = litBySun(gltf.scene);
      model.scale.setScalar(config.birdLength / NEW_BIRD_LENGTH);
      mesh.remove(standIn);
      mesh.add(model, contactShadow());
      mixer = new THREE.AnimationMixer(model);
      for (const clip of gltf.animations) actions[clip.name.replace(/^hen_/, '')] = mixer.clipAction(clip);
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
  let mixer = null;
  const actions = {};
  let current = null;
  function play(name) {
    const next = actions[name];
    if (!next || current === next) return;
    next.reset().play();
    if (current) current.crossFadeTo(next, 0.2, false);
    current = next;
  }

  const keys = new Set();
  let heading = config.birdStart.heading;
  let stepPhase = 0;
  let obstacles = null; // rocks the bird can't walk through (web/src/obstacles.js), set once the ground detail loads
  let lift = 0;         // how far the bird stands above the terrain, on top of a rock
  let fall = 0;         // speed of a drop off a rock, metres per second
  // The flutter jump (Space, Caitlin 2026-12-08: "a jump button (space) to get on taller rocks like the boulder"):
  // a short hop-flight forward. Its top is birdJumpHeight above the feet; in the air the feet clear rock up to 10 cm
  // below them (obstacles.js AIR_CLEAR), so it lands on rocks up to about 1.2 m higher. Taller ones it bumps and drops.
  let air = null;       // { y, vy } while in the air: feet height and upward speed
  let jumpAsked = false;
  const GRAVITY = 14;   // a little stronger than real, so the jump is quick (a game choice)
  const jumpSpeed = Math.sqrt(2 * GRAVITY * config.birdJumpHeight);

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
    if (jumpAsked && !air && obstacles) air = { y: mesh.position.y, vy: jumpSpeed };
    jumpAsked = false;
    // In the air the bird keeps going forward at the jump's own pace, unless the player holds back.
    const step = air ? (move < 0 ? -1 : 1) * config.birdJumpForward * dt : move * speed * dt;
    let x = mesh.position.x + Math.sin(heading) * step;
    let z = mesh.position.z + Math.cos(heading) * step;
    if (obstacles) [x, z] = obstacles.move(mesh.position.x, mesh.position.z, x - mesh.position.x, z - mesh.position.z, air ? air.y : undefined);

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
        play(move !== 0 ? 'walk' : 'idle');
        if (actions.walk) actions.walk.timeScale = speed / config.birdWalkSpeed;
      }
      mixer.update(dt);
    }
    if (cockMixer) cockMixer.update(dt);
    for (const m of chickMixers) m.update(dt);

    // On a rock the bird stands on its top. Going up is a quick hop (about a tenth of a second for 40 cm); off a
    // higher drop it falls (a flutter down), small steps down it just follows.
    const ground = terrain.heightAt(mesh.position.x, mesh.position.z);
    const want = obstacles ? obstacles.surfaceAt(mesh.position.x, mesh.position.z) - ground : 0;
    if (air) {
      air.vy -= GRAVITY * dt;
      air.y += air.vy * dt;
      // Landed: on the way down and at (or below) whatever is under the bird now.
      if (air.vy < 0 && air.y <= ground + want) { air = null; lift = want; fall = 0; }
      else { mesh.position.y = air.y; mesh.rotation.y = heading; return; }
    }
    if (want >= lift) { lift = Math.min(want, lift + 4 * dt); fall = 0; }
    else if (lift - want < 0.05) { lift = want; fall = 0; }
    else { fall += 6 * dt; lift = Math.max(want, lift - fall * dt); }
    mesh.position.y = ground + lift + bob;
    mesh.rotation.y = heading;
  }

  return { mesh, update, heading: () => heading, airborne: () => !!air, setObstacles: (o) => { obstacles = o; } };
}
