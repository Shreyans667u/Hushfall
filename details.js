import * as THREE from 'three';
import { createNoise } from './noise.js';
import { LAKE, HOUSE, TOWER, SEED } from './config.js';

export function createDetails(scene, height) {
  const { rnd } = createNoise(SEED + 1), o = new THREE.Object3D(), color = new THREE.Color(), time = { value: 0 };
  const std = (c, extra) => new THREE.MeshStandardMaterial({ color: c, roughness: .9, ...extra });
  const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const put = (mesh, i, x, y, z, sx, sy = sx, ry = 0) => { o.position.set(x, y, z); o.scale.set(sx, sy, sx); o.rotation.set(0, ry, 0); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); };
  const far = (x, z, s, d) => Math.hypot(x - s.x, z - s.z) > d;
  const free = (x, z) => Math.hypot(x, z) > 11 && far(x, z, LAKE, 16) && far(x, z, HOUSE, 10) && far(x, z, TOWER, 8) && far(x, z, { x: 2, z: -24 }, 13);

  const spots = [];
  while (spots.length < 150) {
    const a = rnd() * 6.283, r = 18 + rnd() * 95, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (free(x, z)) spots.push([x, z, .7 + rnd() * .7]);
  }
  const trunks = inst(new THREE.CylinderGeometry(.16, .3, 2.6, 7).translate(0, 1.3, 0), std('#6b4a32'), spots.length);
  const leafMat = std('#ffffff', { flatShading: true });
  leafMat.onBeforeCompile = s => {
    s.uniforms.uTime = time;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n transformed.x += sin(uTime*1.4 + instanceMatrix[3].x + position.y*2.) * .07;');
  };
  const leaves = inst(new THREE.IcosahedronGeometry(1, 1), leafMat, spots.length * 5);
  spots.forEach(([x, z, s], i) => {
    const y = height(x, z);
    put(trunks, i, x, y - .1, z, s);
    for (let k = 0; k < 5; k++) {
      put(leaves, i * 5 + k, x + (rnd() - .5) * 2 * s, y + (2.4 + rnd() * 1.6) * s, z + (rnd() - .5) * 2 * s, (.75 + rnd() * .55) * s, (.65 + rnd() * .4) * s, rnd() * 6);
      leaves.setColorAt(i * 5 + k, color.setHSL(.22 + rnd() * .09, .5, .26 + rnd() * .14));
    }
  });

  const flowers = inst(new THREE.IcosahedronGeometry(.07, 0), std('#ffffff', { emissive: '#222222' }), 900);
  const stones = inst(new THREE.DodecahedronGeometry(.35), std('#8a877f', { flatShading: true }), 90);
  for (let i = 0; i < 990; i++) {
    const a = rnd() * 6.283, r = 4 + Math.sqrt(rnd()) * 55, x = Math.cos(a) * r, z = Math.sin(a) * r, ok = far(x, z, LAKE, 12.5) && far(x, z, HOUSE, 4.5) && far(x, z, TOWER, 3.5);
    if (i < 900) { put(flowers, i, x, height(x, z) + .3, z, ok ? .7 + rnd() : 0); flowers.setColorAt(i, color.set(['#fff6e8', '#ffd24a', '#e88ac0', '#9db4ff'][i % 4])); }
    else put(stones, i - 900, x, height(x, z), z, ok ? .4 + rnd() : 0, .3 + rnd() * .5, rnd() * 6);
  }

  // Birds the Hush caught mid-flight.
  const wing = new THREE.BoxGeometry(.6, .04, .18).translate(.3, 0, 0);
  for (let i = 0; i < 9; i++) {
    const bird = new THREE.Group(); bird.position.set(LAKE.x + rnd() * 18 - 6, 6 + rnd() * 5, LAKE.z + rnd() * 14 - 7); bird.rotation.y = 1 + rnd() * .5;
    for (const side of [0, 1]) { const w = new THREE.Mesh(wing, std('#e9e7e2')); w.rotation.set(0, side * Math.PI, .5); bird.add(w); }
    scene.add(bird);
  }

  const nib = new THREE.Group();
  nib.add(new THREE.Mesh(new THREE.SphereGeometry(.11, 16, 12), std('#000000', { emissive: '#ffc766', emissiveIntensity: 3.5 })));
  for (const ry of [0, Math.PI / 2]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(.16, .012, 6, 24), std('#6d5326', { metalness: .8, roughness: .4 })); ring.rotation.y = ry; nib.add(ring); }
  scene.add(nib);

  return {
    update(t, p, ry) {
      time.value = t;
      nib.position.lerp(o.position.set(p.x - Math.cos(ry) * .9, p.y + 1.95 + Math.sin(t * 2.3) * .09, p.z + Math.sin(ry) * .9), .08);
      nib.rotation.y = t;
    },
    collide(p) {
      for (const [x, z, s] of spots) {
        const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), min = .35 + .3 * s;
        if (d < min && d > 0) { p.x = x + dx / d * min; p.z = z + dz / d * min; }
      }
    }
  };
}
