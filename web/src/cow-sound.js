// Cowbells near the cows (Caitlin 12-12: "it should never be really loud but gets louder as you get closer to
// them"). Each herd plays one of two recordings as a loop from the herd's cow nearest the listener, placed in 3D:
// full (but capped) volume within NEAR metres, fading to silence at FAR metres. A cow near you that walks or dips
// her head knocks her bell (counted in year-layers.js swingBell), and the herd's sound swells a little for a moment.
// Browsers only play sound after a click or key press, so it starts on the first one. No switch of its own
// (Caitlin 12-12: "people can just turn sound off themselves").
// Recordings: Pixabay Content License (free use, no attribution needed; credited in README):
//   cowbells-mountain-298338.mp3: "Cow bells sound, mountain ambience", mind_out_of_office,
//     https://pixabay.com/sound-effects/nature-cow-bells-sound-mountain-ambience-298338/
//   cowbell-switzerland-396941.mp3: "Cowbell in Switzerland", seasonsriverside,
//     https://pixabay.com/sound-effects/film-special-effects-cowbell-in-switzerland-%E9%AB%98%E6%B8%85%E5%AE%9E%E5%BD%95%E7%91%9E%E5%A3%AB-396941/
// Both made mono, the first 0.1 s / 0.2 s cut (396941 fades in), the end blended into the start with a 3 s
// equal-power cross-fade so the loop has no dip or pause, and levelled to the same loudness (-26 LUFS) with one
// fixed gain (world/audio, 12-12). MP3 decoders may add a few ms of silence at either end, so that is cut on load.
import * as THREE from 'three';

const FILES = ['../../world/audio/cowbells-mountain-298338.mp3', '../../world/audio/cowbell-switzerland-396941.mp3'];
const MAX_VOLUME = 0.35; // the loudest it gets, right beside the herd [judgement: "never be really loud"]
const NEAR = 6, FAR = 150;  // metres: full volume inside NEAR, silent beyond FAR (linear fade between)
const SWELL = 0.5;          // a fresh bell knock nearby lifts the volume by up to half again
const SWELL_DECAY = 1.2;    // ... and that fades away over about a second
const KNOCK_REACH = 40;     // only knocks from cows this close to you count

export function createCowSound({ camera, herds }) {
  const listener = new THREE.AudioListener();
  camera.add(listener);
  const loader = new THREE.AudioLoader();
  const buffers = [];
  let started = false;
  const voices = herds.map((g, k) => {
    const a = new THREE.PositionalAudio(listener);
    a.setDistanceModel('linear'); a.setRefDistance(NEAR); a.setMaxDistance(FAR); a.setRolloffFactor(1);
    a.setLoop(true); a.setVolume(0);
    const holder = new THREE.Object3D(); holder.add(a);
    return { g, a, holder, file: k % FILES.length, swell: 0, knocks: 0, level: 0, at: null };
  });
  Promise.all(FILES.map((f) => loader.loadAsync(new URL(f, import.meta.url).href)))
    .then((bs) => { bs.forEach((b, i) => { buffers[i] = trimSilence(listener.context, b); }); startIfReady(); })
    .catch((e) => console.warn('Cowbell sound did not load:', e));

  function startIfReady() {
    if (!started || !buffers.length) return;
    voices.forEach((v, k) => {
      if (v.a.isPlaying || !buffers[v.file]) return;
      v.a.setBuffer(buffers[v.file]);
      v.a.offset = (k * 5.3) % buffers[v.file].duration; // herds don't start in step
      v.a.play();
    });
  }
  function start() {
    if (started) return;
    started = true;
    listener.context.resume();
    startIfReady();
  }
  addEventListener('keydown', start); addEventListener('pointerdown', start);

  const me = new THREE.Vector3(), cw = new THREE.Vector3(), bw = new THREE.Vector3();
  function update(dt, scene) {
    camera.getWorldPosition(me);
    for (const v of voices) {
      if (!v.holder.parent && scene) scene.add(v.holder);
      // the herd's nearest cow on screen carries the sound; new knocks from cows near you make it swell
      let best = null, bd = Infinity, knocks = 0;
      for (const c of v.g.cows) {
        if (!c.holder.visible) continue;
        c.holder.getWorldPosition(cw); // herds sit in the year-layers group, which may be moved
        const d = cw.distanceTo(me);
        if (d < bd) { bd = d; best = c; bw.copy(cw); }
        if (d < KNOCK_REACH) knocks += c.bellClangs || 0;
      }
      if (knocks > v.knocks) v.swell = Math.min(1, v.swell + 0.5 * (knocks - v.knocks));
      v.knocks = knocks;
      v.swell = Math.max(0, v.swell - SWELL_DECAY * dt);
      const want = best ? MAX_VOLUME * (1 + SWELL * v.swell) : 0;
      v.level += (want - v.level) * Math.min(1, dt * 3); // no sudden jumps when a herd appears
      v.a.setVolume(v.level);
      if (best) { // (v.holder sits straight in the scene, so world = its position)
        if (!v.at) v.at = bw.clone(); else v.at.lerp(bw, Math.min(1, dt * 2)); // glide when the nearest cow changes
        v.holder.position.copy(v.at); v.holder.position.y += 1;
      }
    }
  }
  return { update, voices, start };
}

// Cut the near-silent samples an MP3 decoder can leave at the start and end (encoder delay and padding), which
// would otherwise play as a tiny gap each time the loop comes round.
function trimSilence(ctx, b) {
  const d = b.getChannelData(0), q = 1e-4;
  let s = 0, e = d.length - 1;
  while (s < e && Math.abs(d[s]) < q) s++;
  while (e > s && Math.abs(d[e]) < q) e--;
  if (s === 0 && e === d.length - 1) return b;
  const out = ctx.createBuffer(b.numberOfChannels, e - s + 1, b.sampleRate);
  for (let ch = 0; ch < b.numberOfChannels; ch++) out.copyToChannel(b.getChannelData(ch).subarray(s, e + 1), ch);
  return out;
}
