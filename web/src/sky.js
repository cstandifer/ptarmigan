// The sky you see, the fair-weather clouds in it, and the sea of cloud (a temperature inversion) filling the valleys
// below the col. All three are look choices matched to Caitlin's own photos of the area (2026-12-12), not data:
// they do not change with the year. The light on the ground still comes from the sky model in main.js, unchanged.
//
// - Sky dome: a blue that deepens overhead, paler toward the horizon, brighter near the sun. Its horizon colour is the
//   haze (fog) colour, so far mountains fade into the sky without a seam.
// - Clouds above: a flat layer of drifting cumulus high over the peaks, drawn on the dome (no 3D cloud shapes).
// - Cloud sea: one flat sheet at a set height with a drifting, lumpy top, lit by the sun. It thins out where the
//   ground rises to meet it, read from the terrain heights, so it laps against the slopes instead of cutting them.
//   It reaches past the edges of the map, so the low edges of the world sit under cloud.

import * as THREE from 'three';

// Value noise and a few octaves of it (fbm), shared by both shaders.
const NOISE_GLSL = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  mat2 turn = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    sum += amp * vnoise(p);
    p = turn * p * 2.03 + 17.1;
    amp *= 0.5;
  }
  return sum;
}
`;

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunColour;
uniform vec3 uSunDir;
uniform vec3 uCam;
uniform float uTime;
uniform float uCloudBase;
uniform float uCloudCover;
uniform vec2 uWind;
varying vec3 vDir;
${NOISE_GLSL}
float cloudAt(vec2 p) {
  // Big lumps for where clouds are, small detail for their edges.
  float shape = fbm(p * 0.00022);
  float detail = fbm(p * 0.0016 + 3.7);
  float v = shape * 0.85 + detail * 0.25;
  return smoothstep(1.0 - uCloudCover, 1.0 - uCloudCover + 0.10, v);
}
void main() {
  vec3 dir = normalize(vDir);
  float up = clamp(dir.y, 0.0, 1.0);
  // Blue sky: pale at the horizon, deeper overhead (sharper in the first few degrees, as in the photos).
  vec3 col = mix(uHorizon, uZenith, pow(up, 0.45));
  // Brighter around the sun: a wide glow and a small bright disc.
  float toSun = max(dot(dir, uSunDir), 0.0);
  col += uSunColour * (0.10 * pow(toSun, 8.0) + 0.35 * pow(toSun, 64.0) + 6.0 * smoothstep(0.99985, 0.99993, toSun));

  // Clouds above: where the view ray meets a flat layer at uCloudBase metres.
  if (dir.y > 0.01) {
    float t = (uCloudBase - uCam.y) / dir.y;
    vec2 p = uCam.xz + dir.xz * t + uWind * uTime;
    float c = cloudAt(p);
    if (c > 0.001) {
      // Light from the sun side: a sample a little toward the sun is thinner where this cloud is lit.
      float towardSun = cloudAt(p + normalize(uSunDir.xz + 1e-4) * 260.0);
      float lit = clamp(1.0 - (towardSun - c) * 1.6, 0.35, 1.0);
      vec3 shade = mix(vec3(0.62, 0.66, 0.74), vec3(1.0), lit);
      shade += uSunColour * 0.25 * pow(toSun, 6.0); // silver edges near the sun
      // Far clouds fade into the haze at the horizon.
      float far = smoothstep(0.01, 0.18, dir.y);
      col = mix(col, mix(uHorizon * 1.05, shade, far), c * mix(0.25, 0.95, far));
    }
  }
  // Below the horizon (only seen past the far edge of the cloud sea): the same haze.
  col = mix(col, uHorizon, smoothstep(0.0, -0.02, dir.y));
  // Not tone mapped: the haze on the ground (three.js fog) is mixed in after tone mapping too, so the horizon
  // colour here and the haze colour on far slopes are the very same colour.
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

const SEA_VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`;

const SEA_FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uGround;
uniform vec4 uGroundBox; // min x, min z, size x, size z of the ground-height picture
uniform float uTop;
uniform float uShore;
uniform float uTime;
uniform vec2 uWind;
uniform vec3 uSunDir;
uniform vec3 uSunColour;
uniform vec3 uShadow;
uniform vec3 uHorizon;
uniform float uOpacity; // 1 for the cloud sea itself, lower for the thin mist just above it
uniform float uSeed;
varying vec3 vWorld;
${NOISE_GLSL}
float lumps(vec2 p) {
  // Billows a few hundred metres across on broad swells, as the top of a cloud sea looks from above.
  float swell = fbm(p * 0.00045);
  float billow = 1.0 - abs(2.0 * vnoise(p * 0.0035 + 4.1) - 1.0);
  return swell * 0.65 + billow * 0.35;
}
void main() {
  #include <logdepthbuf_fragment>
  vec2 p = vWorld.xz + uWind * uTime + uSeed;
  float h = lumps(p);
  // A slope for the lumpy top from two nearby samples, so the sun lights one side of each billow.
  float e = 60.0;
  vec3 n = normalize(vec3((h - lumps(p + vec2(e, 0.0))) * 5.0, 1.0, (h - lumps(p + vec2(0.0, e))) * 5.0));
  float sun = clamp(dot(n, uSunDir), 0.0, 1.0);
  // Mostly bright white in the sun; soft blue-grey only in the hollows. Brighter than 1 before tone mapping so the
  // sunlit top comes out as white as the snow on the peaks.
  vec3 col = mix(uShadow, vec3(1.0), smoothstep(0.25, 0.85, sun * 0.7 + h * 0.5)) * uSunColour * 1.35;

  // How far the ground lies below the cloud top here. Outside the map the ground counts as far below.
  vec2 uv = (vWorld.xz - uGroundBox.xy) / uGroundBox.zw;
  float ground = (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? -1e4 : texture2D(uGround, uv).r;
  float depth = uTop - ground;
  // Cloud is thin where the ground comes up near its top, and ragged there, then solid over the valleys.
  float alpha = smoothstep(-uShore * 0.3, uShore, depth + (h - 0.5) * uShore * 1.6);
  alpha *= alpha; // fades in softly from the shore
  alpha *= uOpacity * mix(1.0, smoothstep(0.25, 0.75, h), step(uOpacity, 0.99)); // the mist comes in patches
  if (alpha < 0.01) discard;
  // Seen from below (only if the camera dips under the cloud): a dull grey underside.
  if (!gl_FrontFacing) col = uShadow * 0.8;
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

// look: config.sky. sunDir: unit vector toward the sun. heightAt(x, z): ground height in metres (0 outside the map).
export function createSky({ look, sunDir, heightAt, groundBox }) {
  const group = new THREE.Group();
  const horizon = new THREE.Color(look.horizon);
  const sunColour = new THREE.Color(look.sunColour);
  const wind = new THREE.Vector2(look.windEast, look.windSouth);

  // Sky dome around the camera.
  const skyUniforms = {
    uZenith: { value: new THREE.Color(look.zenith) },
    uHorizon: { value: horizon },
    uSunColour: { value: sunColour },
    uSunDir: { value: sunDir.clone() },
    uCam: { value: new THREE.Vector3() },
    uTime: { value: 0 },
    uCloudBase: { value: look.cloudBaseM },
    uCloudCover: { value: look.cloudCover },
    uWind: { value: wind },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1000, 48, 24),
    new THREE.ShaderMaterial({ uniforms: skyUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  group.add(dome);

  // Ground heights under the cloud sea, as a small picture: 256 x 256 samples over the map plus a margin.
  const N = 256;
  const heights = new Float32Array(N * N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = groundBox.minX + ((i + 0.5) / N) * groundBox.sizeX;
      const z = groundBox.minZ + ((j + 0.5) / N) * groundBox.sizeZ;
      const h = heightAt(x, z);
      heights[j * N + i] = h > 0 ? h : -1e4;
    }
  }
  const groundTex = new THREE.DataTexture(heights, N, N, THREE.RedFormat, THREE.FloatType);
  groundTex.magFilter = THREE.LinearFilter;
  groundTex.minFilter = THREE.LinearFilter;
  groundTex.needsUpdate = true;

  const seaUniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uGround: { value: null },
    uGroundBox: { value: new THREE.Vector4(groundBox.minX, groundBox.minZ, groundBox.sizeX, groundBox.sizeZ) },
    uTop: { value: look.seaTopM },
    uShore: { value: look.seaShoreM },
    uTime: { value: 0 },
    uWind: { value: new THREE.Vector2() },
    uSunDir: { value: new THREE.Vector3() },
    uSunColour: { value: new THREE.Color() },
    uShadow: { value: new THREE.Color(look.seaShadow) },
    uHorizon: { value: new THREE.Color() },
    uOpacity: { value: 1 },
    uSeed: { value: 0 },
  }]);
  seaUniforms.uGround.value = groundTex;
  seaUniforms.uWind.value = wind.clone().multiplyScalar(look.seaWindShare);
  seaUniforms.uSunDir.value.copy(sunDir);
  seaUniforms.uSunColour.value.copy(sunColour);
  seaUniforms.uHorizon.value.copy(horizon);
  const makeSheet = (top, shore, opacity, seed) => {
    const uniforms = THREE.UniformsUtils.clone(seaUniforms);
    uniforms.uGround.value = groundTex;
    uniforms.uTop.value = top;
    uniforms.uShore.value = shore;
    uniforms.uOpacity.value = opacity;
    uniforms.uSeed.value = seed;
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(look.seaSizeM, look.seaSizeM).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms, vertexShader: SEA_VERT, fragmentShader: SEA_FRAG,
        transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
      }),
    );
    sheet.position.y = top;
    sheet.visible = look.seaOn;
    group.add(sheet);
    return sheet;
  };
  // The cloud sea, and a thin patchy mist a little above it, so where it meets the slopes it frays into wisps
  // rather than ending in one clean line.
  const sheets = [
    makeSheet(look.seaTopM, look.seaShoreM, 1, 0),
    makeSheet(look.seaTopM + look.mistAboveM, look.seaShoreM * 1.5, look.mistOpacity, 5000),
  ];
  sheets[0].renderOrder = 1;
  sheets[1].renderOrder = 2;
  for (const sheet of sheets) sheet.visible = look.inversion === 'sheet';

  // Or: a few banks of valley cloud, like Caitlin's gondola photo. Each bank is a cluster of soft cloud puffs (flat
  // pictures that always face the camera) sitting low in a valley, lit from above: white tops, grey undersides.
  const banks = look.inversion === 'banks' ? makeBanks(look.banks, heightAt, groundBox) : null;
  if (banks) group.add(banks.group);

  return {
    group,
    // Keep the dome on the camera and move the clouds. t: seconds since start.
    update(camera, t) {
      dome.position.copy(camera.position);
      skyUniforms.uCam.value.copy(camera.position);
      skyUniforms.uTime.value = t;
      for (const sheet of sheets) sheet.material.uniforms.uTime.value = t;
      if (banks) banks.update(t);
    },
  };
}

// A small seeded random number generator, so the banks sit in the same places on every visit.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One soft cloud puff picture: many overlapping round blobs, brighter on top, with a soft ragged outline.
function puffTexture(rand) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  // Wispy: many small, faint blobs strung out sideways, thinning toward the ends.
  for (let i = 0; i < 90; i++) {
    const along = (rand() - 0.5) * 2;
    const x = size / 2 + along * size * 0.38;
    const y = size / 2 + (rand() - 0.5) * size * 0.28 * (1 - Math.abs(along) * 0.6) - 4;
    const br = size * (0.04 + rand() * 0.09) * (1 - Math.abs(along) * 0.5);
    const blob = g.createRadialGradient(x, y, 0, x, y, br);
    blob.addColorStop(0, 'rgba(255,255,255,0.42)');
    blob.addColorStop(0.5, 'rgba(255,255,255,0.18)');
    blob.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = blob;
    g.beginPath();
    g.arc(x, y, br, 0, Math.PI * 2);
    g.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// look: config.sky.banks. Bank centres go where the valley floor is low enough, within reach of the col.
function makeBanks(look, heightAt, groundBox) {
  const rand = seeded(look.seed);
  const group = new THREE.Group();
  const textures = [0, 1, 2, 3].map(() => puffTexture(rand));

  // Low valley floor within the ring around the col, on a coarse grid.
  const spots = [];
  for (let x = -look.reachM; x <= look.reachM; x += 250) {
    for (let z = -look.reachM; z <= look.reachM; z += 250) {
      const d = Math.hypot(x, z);
      if (d < look.nearestM || d > look.reachM) continue;
      if (x < groundBox.minX || z < groundBox.minZ || x > groundBox.minX + groundBox.sizeX || z > groundBox.minZ + groundBox.sizeZ) continue;
      const h = heightAt(x, z);
      if (h > 0 && h < look.floorBelowM) spots.push({ x, z, h });
    }
  }
  // Pick bank centres spread apart.
  // Pick bank centres spread apart and spread around the compass, so every valley seen from the col can get one.
  const centres = [];
  const bearing = (s) => Math.atan2(s.x, s.z);
  for (let tries = 0; tries < 6000 && centres.length < look.count && spots.length; tries++) {
    const want = (centres.length / look.count) * Math.PI * 2 - Math.PI;
    const near = spots.filter((s) => Math.abs(Math.atan2(Math.sin(bearing(s) - want), Math.cos(bearing(s) - want))) < Math.PI / look.count);
    const pool = near.length && tries < 3000 ? near : spots;
    const s = pool[Math.floor(rand() * pool.length)];
    if (centres.every((c) => Math.hypot(c.x - s.x, c.z - s.z) > look.spacingM)) centres.push(s);
  }

  const bankGroups = [];
  for (const c of centres) {
    const bank = new THREE.Group();
    bank.position.set(c.x, 0, c.z);
    const top = c.h + look.depthM; // the bank fills the valley from its floor up to here
    for (let i = 0; i < look.puffsPerBank; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * look.radiusM;
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r * 1.3;
      const ground = heightAt(c.x + px, c.z + pz);
      const size = look.puffMinM + rand() * (look.puffMaxM - look.puffMinM);
      // Puffs rest on the valley air, not inside the slopes: skip any whose middle would be in the ground.
      const y = Math.max(c.h + size * 0.15, top - rand() * look.depthM * 0.8);
      if (ground > y - size * 0.12) continue;
      const height01 = (y - c.h) / look.depthM; // 0 at the bottom of the bank, 1 at its top
      const shade = THREE.MathUtils.lerp(look.under, look.over, Math.min(1, height01 * 1.2));
      const m = new THREE.SpriteMaterial({
        map: textures[Math.floor(rand() * textures.length)],
        color: new THREE.Color(shade, shade, shade * 1.03),
        transparent: true,
        depthWrite: false,
        fog: true,
        opacity: look.opacity * (0.7 + rand() * 0.3),
        rotation: (rand() - 0.5) * 0.3,
      });
      const puff = new THREE.Sprite(m);
      puff.position.set(px, y, pz);
      puff.scale.set(size * 2.4, size, 1); // wide and low, like valley cloud
      puff.userData.phase = rand() * Math.PI * 2;
      bank.add(puff);
    }
    group.add(bank);
    bankGroups.push(bank);
  }
  console.info(`Cloud banks: ${bankGroups.length} banks, ${bankGroups.reduce((n, b) => n + b.children.length, 0)} puffs`);

  return {
    group,
    // Each bank sways slowly up and down its valley and the puffs breathe a little, so it reads as moving air.
    update(t) {
      bankGroups.forEach((bank, i) => {
        bank.position.y = Math.sin(t * 0.02 + i) * 25;
        for (const puff of bank.children) {
          puff.position.x += Math.sin(t * 0.05 + puff.userData.phase) * 0.15;
          puff.material.rotation += 0.00003 * Math.sin(puff.userData.phase);
        }
      });
    },
  };
}
