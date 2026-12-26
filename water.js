import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { LAKE } from './config.js';

// Seamless ripple normal map, generated in code.
function ripples(n = 128) {
  const data = new Uint8Array(n * n * 4), v = new THREE.Vector3();
  const waves = [[1, 2], [3, 1], [-2, 3], [4, -3], [-5, -1], [2, 6]];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    v.set(0, 0, 1);
    waves.forEach(([x, y], k) => {
      const c = Math.cos(2 * Math.PI * (x * i + y * j) / n + k * 1.7) * .32 / Math.hypot(x, y);
      v.x -= c * x * .5; v.y -= c * y * .5;
    });
    v.normalize();
    data.set([v.x * 127 + 128, v.y * 127 + 128, v.z * 127 + 128, 255], (j * n + i) * 4);
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function createLake(scene, sunDir, reflect) {
  const normals = ripples(), geo = new THREE.CircleGeometry(LAKE.r, 72);
  let mesh;
  if (reflect) {
    const res = Math.round(Math.max(innerWidth, innerHeight) * reflect);
    mesh = new Water(geo, { textureWidth: res, textureHeight: res, waterNormals: normals, sunDirection: sunDir,
      sunColor: 0xffd9a8, waterColor: 0x17444c, distortionScale: 1.2, fog: true });
    mesh.material.uniforms.size.value = 3;
  } else {
    normals.repeat.set(4, 4);
    mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#2b6470', roughness: .08, normalMap: normals, transparent: true, opacity: .88 }));
  }
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(LAKE.x, LAKE.y, LAKE.z);
  scene.add(mesh);
  return dt => {
    if (reflect) mesh.material.uniforms.time.value += dt * .35;
    else { normals.offset.x += dt * .012; normals.offset.y += dt * .008; }
  };
}
