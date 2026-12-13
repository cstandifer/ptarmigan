// Third-person camera that can pull back to a wide view of the whole range.
// zoom 0 is close behind the bird; zoom 1 is the wide valley view.

import * as THREE from 'three';

// How far above the ground the camera always stays, in metres. camera-glide.js uses the same value, so a flight
// ends exactly where the follow camera sits.
export const GROUND_CLEARANCE_M = 0.4;

export function createFollowCamera(aspect, wideView, groundAt = null) {
  // Units are metres; the far plane reaches the far mountains (the world is 36 km across).
  const camera = new THREE.PerspectiveCamera(55, aspect, 0.05, 80000);
  const close = new THREE.Vector3();
  const closeTarget = new THREE.Vector3();
  const target = new THREE.Vector3();
  const wanted = new THREE.Vector3();

  // Close view, in metres: a little behind and above a 40 cm bird.
  const behind = 2.2;
  const above = 1.1;
  const lookAhead = 1.5;
  const ease = 4;
  const zoomEase = 1.6;

  // The close camera follows a smoothed ground height under the bird, not the bird itself, so the bird's
  // walking bob and small bumps in the ground don't shake the view (Caitlin, 2026-11-29).
  const heightEase = 2.5;
  let smoothY = null;
  // In the air the camera rises a little with her (70% of her height above the ground), through the same smoothing,
  // so a flight stays in view without the walk bob coming back (Caitlin, 2026-12-11: "yes to camera").
  const groundUnder = (bird) => (groundAt ? groundAt(bird.position.x, bird.position.z) + 0.7 * (bird.userData.airLift || 0) : bird.position.y);

  let zoom = 1;        // start wide, for the opening shot
  let zoomGoal = 1;

  function update(bird, heading, dt) {
    zoom += (zoomGoal - zoom) * (1 - Math.exp(-zoomEase * dt));
    const ground = groundUnder(bird);
    // Small bumps are smoothed away; a big gap (running or gliding down a steep slope) is caught up quickly, so she
    // never drops out of the bottom of the view (Caitlin, 2026-12-11: "sometimes she disappears").
    const gap = smoothY === null ? 0 : Math.abs(ground - smoothY);
    const rate = heightEase + 25 * Math.max(0, gap - 0.3);
    smoothY = smoothY === null ? ground : smoothY + (ground - smoothY) * (1 - Math.exp(-rate * dt));

    wanted.set(
      bird.position.x - Math.sin(heading) * behind,
      smoothY + above,
      bird.position.z - Math.cos(heading) * behind,
    );
    close.lerp(wanted, 1 - Math.exp(-ease * dt));
    // Never let the close camera sink into a slope behind the bird.
    if (groundAt) close.y = Math.max(close.y, groundAt(close.x, close.z) + GROUND_CLEARANCE_M);
    closeTarget.set(
      bird.position.x + Math.sin(heading) * lookAhead,
      smoothY + 0.25,
      bird.position.z + Math.cos(heading) * lookAhead,
    );

    // Smooth blend between the close and wide poses.
    const t = THREE.MathUtils.smootherstep(zoom, 0, 1);
    camera.position.lerpVectors(close, wideView.position, t);
    target.lerpVectors(closeTarget, wideView.target, t);
    camera.lookAt(target);
  }

  function snap(bird, heading) {
    smoothY = groundUnder(bird);
    close.set(
      bird.position.x - Math.sin(heading) * behind,
      smoothY + above,
      bird.position.z - Math.cos(heading) * behind,
    );
    update(bird, heading, 0);
  }

  return {
    camera,
    update,
    snap,
    zoom: () => zoom,
    setZoomGoal: (z) => { zoomGoal = THREE.MathUtils.clamp(z, 0, 1); },
    zoomGoal: () => zoomGoal,
  };
}
