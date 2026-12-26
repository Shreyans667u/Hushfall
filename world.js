import * as THREE from 'three';
import { SEED, LAKE, HOUSE, TOWER } from './config.js';

const SIZE = 360, CELLS = 240, STEP = SIZE / CELLS, ROW = CELLS + 1;
const mix = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;

// One heightfield shared by the mesh, grass, Ira, camera and water.
export function createHeightfield(noise) {
  const base = (x, z) => {
    const d = Math.hypot(x, z);
    return noise.fbm(x * .014, z * .014) * Math.min(1, d / 40) * 7 + noise.fbm(x * .08, z * .08, 2) * .25
      + Math.max(0, d - 75) * .24 * (1 + noise.simplex(x * .03, z * .03) * .5);
  };
  const shaped = (x, z) => {
    let h = base(x, z);
    for (const [s, r] of [[HOUSE, 6], [TOWER, 4]])
      h = mix(h, base(s.x, s.z), 1 - smooth(Math.hypot(x - s.x, z - s.z), r, r + 6));
    const d = Math.hypot(x - LAKE.x, z - LAKE.z), bed = LAKE.y + .25 - 2.2 * Math.max(0, 1 - (d / LAKE.r) ** 2);
    return mix(h, bed, 1 - smooth(d, LAKE.r, LAKE.r + 10));
  };
  const data = new Float32Array(ROW * ROW);
  for (let j = 0; j < ROW; j++) for (let i = 0; i < ROW; i++) data[j * ROW + i] = shaped(i * STEP - SIZE / 2, j * STEP - SIZE / 2);
  // Interpolates on the same triangles that PlaneGeometry draws.
  const sample = (x, z) => {
    const gx = THREE.MathUtils.clamp((x + SIZE / 2) / STEP, 0, CELLS - .001), gz = THREE.MathUtils.clamp((z + SIZE / 2) / STEP, 0, CELLS - .001);
    const i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, k = j * ROW + i;
    const a = data[k], d = data[k + 1], b = data[k + ROW], c = data[k + ROW + 1];
    return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
  };
  sample.data = data;
  return sample;
}

export function createTerrain(scene, noise, height) {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, CELLS, CELLS).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = [];
  const a = new THREE.Color('#3f6b25'), b = new THREE.Color('#86a83c'), sand = new THREE.Color('#9a865c'), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = height.data[i];
    pos.setY(i, y);
    c.lerpColors(a, b, THREE.MathUtils.clamp(noise.fbm(x * .05, z * .05) + .5, 0, 1));
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 2) c.lerp(sand, 1 - smooth(y, LAKE.y + .1, LAKE.y + .6));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }));
  mesh.receiveShadow = true;
  scene.add(mesh);
}

const blocked = (x, z) => Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r
  || (Math.abs(x - HOUSE.x) < 3.6 && Math.abs(z - HOUSE.z) < 2.9) || Math.hypot(x - TOWER.x, z - TOWER.z) < 2.8;

export function createGrass(scene, noise, height, count) {
  const blade = new THREE.PlaneGeometry(.14, .65, 1, 3).translate(0, .325, 0);
  const p = blade.attributes.position, uv = blade.attributes.uv, col = [];
  const root = new THREE.Color('#315a1c'), tip = new THREE.Color('#a9c94c'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = uv.getY(i);
    p.setX(i, p.getX(i) * (1 - t * .9));
    c.lerpColors(root, tip, t); col.push(c.r, c.g, c.b);
    blade.attributes.normal.setXYZ(i, 0, 1, 0);
  }
  blade.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));

  const uniforms = { uTime: { value: 0 }, uPlayer: { value: new THREE.Vector3() }, uSunView: { value: new THREE.Vector3() } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .85 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'uniform float uTime; uniform vec3 uPlayer;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 base = instanceMatrix[3].xyz;
      float wind = sin(uTime*1.7 + base.x*.35 + base.z*.27) + .5*sin(uTime*3.1 + base.x*.9);
      vec2 away = base.xz - uPlayer.xz; float d = length(away);
      vec2 push = away / max(d,.001) * smoothstep(1.4, 0., d) * .55;
      vec3 off = vec3(wind*.1 + push.x, -length(push)*.5, wind*.06 + push.y) * position.y * position.y / .42;
      transformed += off * mat3(instanceMatrix) / max(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), .0001);`);
    s.fragmentShader = 'uniform vec3 uSunView;\n' + s.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * pow(max(dot(-normalize(vViewPosition), uSunView), 0.), 4.) * .6;`);
  };

  const size = 12, per = Math.floor(count / 64), o = new THREE.Object3D();
  const chunks = Array.from({ length: 64 }, () => {
    const m = new THREE.InstancedMesh(blade, mat, per);
    m.receiveShadow = true; scene.add(m);
    return m;
  });
  function fill(chunk, gx, gz) {
    // Seeded by chunk coordinates, so a chunk always looks the same when you return.
    let s = (Math.imul(gx, 73856093) ^ Math.imul(gz, 19349663) ^ SEED) >>> 0;
    const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < per; i++) {
      const x = (gx + rnd()) * size, z = (gz + rnd()) * size;
      o.position.set(x, height(x, z), z);
      o.rotation.y = rnd() * Math.PI;
      o.scale.setScalar(blocked(x, z) ? 0 : .6 + rnd() * .7 + Math.max(0, noise.simplex(x * .1, z * .1)) * .5);
      o.updateMatrix(); chunk.setMatrixAt(i, o.matrix);
    }
    chunk.instanceMatrix.needsUpdate = true;
    chunk.computeBoundingSphere();
    chunk.userData.key = gx + ',' + gz;
  }
  let centre = '';
  uniforms.update = (x, z) => {
    const cx = Math.floor(x / size), cz = Math.floor(z / size);
    if (centre === cx + ',' + cz) return;
    centre = cx + ',' + cz;
    const want = new Map();
    for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) want.set((cx + i) + ',' + (cz + j), [cx + i, cz + j]);
    const free = chunks.filter(m => !want.delete(m.userData.key));
    for (const [gx, gz] of want.values()) fill(free.pop(), gx, gz);
  };
  uniforms.centre = () => centre;
  return uniforms;
}
