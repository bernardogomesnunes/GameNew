// The sun's shadow (render/SunShadows.js): when a new picture is taken, where the sun stands, the slow-phone switch, and what casts.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { SunShadows, SHADOW_REACH, SLOW_S } from '../src/render/SunShadows.js';
import { gradeRenderer, TONE_MAPPING } from '../src/render/atmosphere.js';

let f = 0;
const ok = (name, good) => { console.log(`${good ? 'PASS' : 'FAIL'} ${name}`); if (!good) f++; };
const make = (coarse = true) => {
  const renderer = { shadowMap: {} }, scene = new THREE.Scene(), sun = new THREE.DirectionalLight();
  scene.add(sun);
  return { renderer, sun, s: new SunShadows(renderer, scene, sun, { coarse }) };
};
const noon = new THREE.Vector3(0.2, 1, 0.3).normalize(), here = new THREE.Vector3(10, 100, 10);

{
  const { renderer, sun, s } = make();
  ok('three does not take the picture every frame', renderer.shadowMap.autoUpdate === false && sun.shadow.autoUpdate === false);
  ok('the first frame takes one', s.update(here, noon, 1, 1000) && sun.shadow.needsUpdate && renderer.shadowMap.needsUpdate);
  ok('standing still takes no more', !s.update(here, noon, 1, 5000) && s.taken === 1);
  ok('a few steps take no more', !s.update(here.clone().add({ x: 3, y: 0, z: 0 }), noon, 1, 6000));
  ok('the sun stays where the picture was taken from', sun.target.position.equals(here));
  ok('six blocks on, a new one', s.update(here.clone().add({ x: 6, y: 0, z: 0 }), noon, 1, 7000));
  ok('a block changed near you: a new one, soon', !s.update(here.clone().add({ x: 6, y: 0, z: 0 }), noon, 2, 7050) && s.update(here.clone().add({ x: 6, y: 0, z: 0 }), noon, 2, 7200));
  ok('the sun crept on: a new one', s.update(here.clone().add({ x: 6, y: 0, z: 0 }), new THREE.Vector3(0.3, 1, 0.3).normalize(), 2, 9000));
  const low = new THREE.Vector3(1, 0.05, 0).normalize();
  ok('no shadow from a sun on the horizon', !s.update(here, low, 3, 12000) && sun.shadow.intensity === 0);
  ok('the light still comes from the sun then', sun.position.clone().sub(sun.target.position).normalize().distanceTo(low) < 1e-6);
}
{
  const { renderer, sun, s } = make();
  s.set(false);
  ok('turned off, nothing is cast or taken', !renderer.shadowMap.enabled && !sun.castShadow && !s.update(here, noon, 1, 1000));
  s.set(true);
  ok('turned on again, a picture is taken at once', s.update(here, noon, 1, 1100));
  const slow = { enabled: true, index: 0, frameMs: 45 };
  let off = 0;
  for (let t = 0; t < SLOW_S + 1; t += 0.5) if (s.tooSlow(0.5, slow)) off = t;
  ok(`slow for ${SLOW_S} s at the lowest resolution: off`, off > 0);
  ok('a short stutter is not enough', !s.tooSlow(0.5, { ...slow, frameMs: 16 }) && !s.tooSlow(0.5, slow));
  ok('a chosen resolution is never overruled', !Array.from({ length: 40 }).some(() => s.tooSlow(0.5, { ...slow, enabled: false })));
  ok('a phone covers less ground than a computer', SHADOW_REACH.coarse < SHADOW_REACH.fine);
}
{
  gradeRenderer({});
  const pars = THREE.ShaderChunk.tonemapping_pars_fragment;
  ok('the tone mapping is ours and takes nothing off a dark colour', TONE_MAPPING === THREE.CustomToneMapping && /vec3 CustomToneMapping\( vec3 color \) \{\s*const float START/.test(pars)
    && !/CustomToneMapping\( vec3 color \) \{ return color; \}/.test(pars));
  ok('shadows fade out before the edge of the picture', /smoothstep\( 0\.72, 1\.0/.test(THREE.ShaderChunk.shadowmap_pars_fragment));
  const mesher = readFileSync(new URL('../src/world/ChunkMesher.js', import.meta.url), 'utf8');
  ok('water and glass throw no shadow', /mesh\.castShadow = !deep && !isTransparent\(key\)/.test(mesher));
  const far = readFileSync(new URL('../src/render/FarTerrain.js', import.meta.url), 'utf8');
  ok('the far land keeps the low mist under its own patch', /mist\.call\(mat, shader, renderer\)/.test(far));
}
process.exit(f ? 1 : 0);
