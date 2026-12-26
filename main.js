import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SEED, SUN, WALK, RUN, LIMIT, PRESETS, LAKE, FLAGS } from './config.js';
import { createNoise } from './noise.js';
import { createSky, heightFog } from './sky.js';
import { createHeightfield, createTerrain, createGrass } from './world.js';
import { createStructures } from './structures.js';
import { createLake } from './water.js';
import { createDetails } from './details.js';
import { createChapter } from './chapter.js';
import { createIra } from './ira.js';
import { createInput } from './input.js';

let save = {};
try { save = JSON.parse(localStorage.getItem('hushfall')) || {}; } catch {}
save = { ...save, v: 2 }; // version 1 saves keep their position
const store = () => { try { localStorage.setItem('hushfall', JSON.stringify(save)); } catch {} };

const touch = matchMedia('(pointer: coarse)').matches;
const auto = touch ? 'low' : (navigator.hardwareConcurrency >= 8 ? 'high' : 'medium');
const quality = PRESETS[save.q] || PRESETS[auto];
const menu = document.getElementById('q');
menu.value = PRESETS[save.q] ? save.q : 'auto';
menu.onchange = () => { save.q = menu.value; store(); location.reload(); };

const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);
renderer.debug.onShaderError = (gl, program, vs, fs) => {
  const log = gl.getShaderInfoLog(fs) || gl.getShaderInfoLog(vs) || gl.getProgramInfoLog(program);
  document.getElementById('err').textContent = 'Shader error: ' + log.slice(0, 300);
};

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .1, 900);
const sunDir = new THREE.Vector3(...SUN).normalize();
heightFog(scene);
const sky = createSky(renderer, scene, sunDir);
const sun = new THREE.DirectionalLight('#ffd9a8', 3);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(quality.shadow);
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, far: 160 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
scene.add(sun, sun.target);

const noise = createNoise(SEED), height = createHeightfield(noise);
createTerrain(scene, noise, height);
const grass = createGrass(scene, noise, height, quality.blades);
const ira = createIra(scene);
const buildings = FLAGS.buildings ? createStructures(scene, height) : null;
const lake = FLAGS.lake ? createLake(scene, sunDir, quality.reflect) : null;
grass.update(save.x || 0, save.z || 0);
// Axes of the shadow map, used to move it in whole texels so shadows do not shimmer.
const lightX = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(), lightY = sunDir.clone().cross(lightX);
const texel = 56 / quality.shadow, ray = new THREE.Raycaster(), back = new THREE.Vector3();
const dbg = document.getElementById('dbg');
document.getElementById('fps').onclick = () => dbg.hidden = !dbg.hidden;
ira.root.position.set(save.x || 0, 0, save.z || 0);
const input = createInput(renderer.domElement, save.yaw || 0);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality.samples }));
composer.addPass(new RenderPass(scene, camera));
if (quality.bloom) composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .5, .4, 1.1));
composer.addPass(new OutputPass());

let scale = 1;
function resize() {
  const ratio = Math.min(devicePixelRatio, quality.dpr) * scale;
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight);
  composer.setPixelRatio(ratio); composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const details = createDetails(scene, height);
const chapter = createChapter(scene, camera, renderer.domElement, height, ira.root);
const timer = new THREE.Timer();
timer.connect(document);
const ahead = new THREE.Vector3(), head = new THREE.Vector3();
let vy = 0, air = 0, frames = 0, since = 0;

renderer.setAnimationLoop(stamp => {
  timer.update(stamp);
  const raw = timer.getDelta(), dt = Math.min(raw, .05) * chapter.timeScale(), time = timer.getElapsed();
  const s = input.read(), p = ira.root.position;
  if (!chapter.playing()) { s.x = s.y = 0; s.jump = false; }
  const len = Math.hypot(s.x, s.y);
  let speed = 0;
  if (len > .1) {
    speed = (s.run ? RUN : WALK) * Math.min(1, len);
    const mx = (s.x * Math.cos(s.yaw) + s.y * Math.sin(s.yaw)) / len, mz = (s.y * Math.cos(s.yaw) - s.x * Math.sin(s.yaw)) / len;
    p.x += mx * speed * dt; p.z += mz * speed * dt;
    const turn = Math.atan2(-mx, -mz) - ira.root.rotation.y;
    ira.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12);
  }
  const d = Math.hypot(p.x, p.z);
  if (d > LIMIT) { p.x *= LIMIT / d; p.z *= LIMIT / d; }
  const lx = p.x - LAKE.x, lz = p.z - LAKE.z, ld = Math.hypot(lx, lz), shore = LAKE.r * .8;
  if (lake && ld < shore && ld > 0) { p.x = LAKE.x + lx / ld * shore; p.z = LAKE.z + lz / ld * shore; }
  buildings?.collide(p);
  details.collide(p);
  if (s.jump && air === 0) vy = 6;
  s.jump = false;
  vy -= 16 * dt; air = Math.max(0, air + vy * dt); if (air === 0) vy = 0;
  p.y = height(p.x, p.z) + air;
  ira.animate(dt, time, speed);

  ahead.set(-Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), -Math.cos(s.yaw) * Math.cos(s.pitch));
  head.copy(p).add({ x: Math.cos(s.yaw) * .6, y: 1.8, z: -Math.sin(s.yaw) * .6 });
  camera.position.copy(head).addScaledVector(ahead, -4.8);
  camera.position.y = Math.max(camera.position.y, height(camera.position.x, camera.position.z) + .5);
  if (buildings) {
    back.copy(camera.position).sub(head); const far = back.length();
    ray.set(head, back.normalize()); ray.far = far;
    const hit = ray.intersectObject(buildings.group)[0];
    if (hit) camera.position.copy(head).addScaledVector(back, Math.max(.8, hit.distance - .3));
  }
  camera.lookAt(head.addScaledVector(ahead, 8));
  details.update(time, p, ira.root.rotation.y);
  chapter.update(raw, dt);
  chapter.shake(dt);
  camera.updateMatrixWorld();

  const t = sun.target.position.copy(p);
  if (FLAGS.shadowSnap) for (const axis of [lightX, lightY]) { const d = p.dot(axis); t.addScaledVector(axis, Math.round(d / texel) * texel - d); }
  sun.position.copy(t).addScaledVector(sunDir, 70);
  if (FLAGS.grassStream) grass.update(p.x, p.z);
  lake?.(dt);
  sky.position.copy(camera.position); sky.material.uniforms.uTime.value = time;
  grass.uTime.value = time; grass.uPlayer.value.copy(p);
  grass.uSunView.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
  composer.render();

  frames++; since += raw;
  if (since >= 1) {
    const fps = frames / since;
    document.getElementById('fps').textContent = `${Math.round(fps)} FPS`;
    const next = fps < quality.fps * .85 ? Math.max(.6, scale - .1) : fps > quality.fps * .95 ? Math.min(1, scale + .05) : scale;
    if (next !== scale) { scale = next; resize(); }
    dbg.textContent = Object.entries(FLAGS).map(([k, v]) => `${k}: ${v ? 'on' : 'off'}`).join('\n') + `\ngrass centre: ${grass.centre()}\nrender scale: ${scale.toFixed(2)}`;
    Object.assign(save, { x: p.x, z: p.z, yaw: s.yaw }); store();
    frames = since = 0;
  }
});
