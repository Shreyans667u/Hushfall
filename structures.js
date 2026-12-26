import * as THREE from 'three';
import { HOUSE, TOWER } from './config.js';

const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...extra });

export function createStructures(scene, height) {
  const group = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1);
  const plaster = mat('#d9ccae'), timber = mat('#4a3022'), tile = mat('#8e3f34'), stone = mat('#8d8a86'),
    glow = mat('#2a1a08', { emissive: '#ffb454', emissiveIntensity: 2.5 }), bronze = mat('#b88a3e', { metalness: .85, roughness: .35 });
  const add = (parent, geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz);
    o.castShadow = o.receiveShadow = true; parent.add(o); return o;
  };

  const house = new THREE.Group(); house.position.set(HOUSE.x, height(HOUSE.x, HOUSE.z), HOUSE.z); group.add(house);
  add(house, box, stone, 0, .25, 0, 6.4, .5, 5);
  add(house, box, plaster, 0, 2, 0, 6, 3, 4.6);
  for (const x of [-3, -1, 1, 3]) for (const z of [-2.32, 2.32]) add(house, box, timber, x, 2, z, .18, 3, .1);
  for (const y of [.6, 2.2, 3.45]) for (const z of [-2.33, 2.33]) add(house, box, timber, 0, y, z, 6.15, .16, .1);
  const gable = new THREE.Shape([new THREE.Vector2(-2.9, 0), new THREE.Vector2(2.9, 0), new THREE.Vector2(0, 2.3)]);
  const roof = new THREE.ExtrudeGeometry(gable, { depth: 6.7, bevelEnabled: false }).translate(0, 0, -3.35).rotateY(Math.PI / 2);
  add(house, roof, tile, 0, 3.5, 0);
  add(house, box, stone, 1.8, 5, -.8, .6, 1.8, .6);
  add(house, box, timber, 0, 1.45, 2.36, 1.1, 1.9, .1);
  for (const x of [-2, 2]) { add(house, box, glow, x, 1.45, 2.36, .8, .9, .06); add(house, box, timber, x, 1.45, 2.4, .08, .95, .05); }

  const tower = new THREE.Group(); tower.position.set(TOWER.x, height(TOWER.x, TOWER.z), TOWER.z); group.add(tower);
  const rows = 22, around = 16, blocks = new THREE.InstancedMesh(box, mat('#ffffff'), rows * around);
  const o = new THREE.Object3D(), shade = new THREE.Color();
  for (let r = 0; r < rows; r++) for (let i = 0; i < around; i++) {
    const a = (i + (r % 2) * .5) / around * Math.PI * 2, n = r * around + i;
    o.position.set(Math.sin(a) * 2.2, r * .5 + .25, Math.cos(a) * 2.2);
    o.rotation.y = a; o.scale.set(.86, .48, .5); o.updateMatrix();
    blocks.setMatrixAt(n, o.matrix);
    blocks.setColorAt(n, shade.setHSL(.09, .06, .42 + ((n * 37) % 13) / 90));
  }
  blocks.castShadow = blocks.receiveShadow = true; tower.add(blocks);
  add(tower, new THREE.CylinderGeometry(2.7, 2.7, .3, 24), stone, 0, 11.15, 0);
  for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) add(tower, box, timber, x, 12.6, z, .3, 2.7, .3);
  add(tower, new THREE.ConeGeometry(3, 2.6, 4), tile, 0, 15.2, 0).rotation.y = Math.PI / 4;
  add(tower, box, timber, 0, 13.8, 0, 3.4, .25, .25);
  // The great bell, stopped halfway through its swing.
  const bell = new THREE.Group(); bell.position.set(0, 13.7, 0); bell.rotation.z = .6; tower.add(bell);
  const profile = [[.95, 0], [.78, .2], [.6, .9], [.42, 1.25], [0, 1.35]].map(([x, y]) => new THREE.Vector2(x, y));
  add(bell, new THREE.LatheGeometry(profile, 28), bronze, 0, -1.5, 0).material.side = THREE.DoubleSide;
  scene.add(group);

  const collide = p => {
    const dx = p.x - HOUSE.x, dz = p.z - HOUSE.z, ox = 3.5 - Math.abs(dx), oz = 2.8 - Math.abs(dz);
    if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx || 1) * ox; else p.z += Math.sign(dz || 1) * oz; }
    const tx = p.x - TOWER.x, tz = p.z - TOWER.z, d = Math.hypot(tx, tz);
    if (d < 2.8 && d > 0) { p.x = TOWER.x + tx / d * 2.8; p.z = TOWER.z + tz / d * 2.8; }
  };
  return { group, collide };
}
