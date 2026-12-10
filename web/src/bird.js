// The stand-in ptarmigan: a few simple shapes, walked with the keyboard.
// It follows the real ground (terrain.heightAt) and stays inside the terrain's walkable bounds.

import * as THREE from 'three';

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

export function createBird(config, terrain) {
  const mesh = buildBird();
  // The shapes above are about 2.6 units long; scale them to the bird's real length in metres.
  mesh.scale.setScalar(config.birdLength / 2.6);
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
    const bob = move !== 0 ? Math.abs(Math.sin(stepPhase * 6)) * 0.03 : 0;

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
