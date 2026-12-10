// The stand-in ptarmigan: a few simple shapes, walked with the keyboard.
// It follows the real ground (terrain.heightAt) and stays inside the terrain's walkable bounds.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The Blender bird (world/source/bird/), traced from a reference photo. Grey test version for now;
// shown only with ?bird=new so the stand-in stays the default until Caitlin approves it.
const NEW_BIRD_URL = '../world/exports/bird/ptarmigan_hen.glb'; // summer hen from her Meshy model, ~21.7k triangles (budget not set yet)
const NEW_BIRD_LENGTH = 0.355; // metres, bill tip to tail tip as exported from Blender
const params = new URLSearchParams(location.search);
const useNewBird = params.get('bird') === 'new';
// Review aid: ?bird=new&anim=peck loops one clip (names: idle walk peck freeze flush fly lay
// settle_nest sit_nest stand_nest alarm lead_away turn_back). Without it: idle when still, walk when moving.
const reviewClip = params.get('anim');
// Review aid: ?bird=new&cock=show puts the summer cock 1.2 m ahead of the start, looping his display.
const COCK_URL = '../world/exports/bird/ptarmigan_cock.glb';
const showCock = params.get('cock') === 'show';
// Review aid: ?bird=new&chicks=show lines up four chicks at growing sizes beside the start, each looping a clip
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

  // Ignore keys while the year slider has focus, so arrows don't move both.
  window.addEventListener('keydown', (e) => { if (e.target.tagName !== 'INPUT') keys.add(e.code); });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  const pressed = (...codes) => codes.some((c) => keys.has(c));

  mesh.position.set(config.birdStart.x, 0, config.birdStart.z);

  function update(dt) {
    const turn = (pressed('ArrowLeft', 'KeyA') ? 1 : 0) - (pressed('ArrowRight', 'KeyD') ? 1 : 0);
    const move = (pressed('ArrowUp', 'KeyW') ? 1 : 0) - (pressed('ArrowDown', 'KeyS') ? 1 : 0);
    const speed = pressed('ShiftLeft', 'ShiftRight') ? config.birdRunSpeed : config.birdWalkSpeed;

    heading += turn * config.birdTurnSpeed * dt;
    const x = mesh.position.x + Math.sin(heading) * move * speed * dt;
    const z = mesh.position.z + Math.cos(heading) * move * speed * dt;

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

    mesh.position.y = terrain.heightAt(mesh.position.x, mesh.position.z) + bob;
    mesh.rotation.y = heading;
  }

  return { mesh, update, heading: () => heading };
}
