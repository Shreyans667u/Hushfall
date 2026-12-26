import * as THREE from 'three';

function material(color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .75 });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(.3,.42,.6) * pow(1. - saturate(dot(normalize(vViewPosition), normal)), 3.) * .55;`);
  };
  return m;
}

export function createIra(scene) {
  const root = new THREE.Group(), legs = [], arms = [];
  const coat = material('#2f6f73'), skin = material('#b87952'), hair = material('#2a1c22'),
    dark = material('#2b2d3a'), scarf = material('#d98a3d');
  const mark = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#bfffee', emissiveIntensity: 3 });
  const add = (parent, geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
  };
  add(root, new THREE.CylinderGeometry(.2, .36, .72, 16), coat, 0, 1.05, 0);
  add(root, new THREE.SphereGeometry(.2, 24, 16), skin, 0, 1.62, 0);
  add(root, new THREE.SphereGeometry(.225, 24, 16, 0, Math.PI * 2, 0, Math.PI * .6), hair, 0, 1.65, .03).rotation.x = .35;
  add(root, new THREE.CapsuleGeometry(.07, .34, 6, 12), hair, 0, 1.45, .2).rotation.x = .3;
  add(root, new THREE.TorusGeometry(.15, .06, 10, 24), scarf, 0, 1.42, 0).rotation.x = Math.PI / 2;
  const tail = add(root, new THREE.BoxGeometry(.14, .5, .04), scarf, .1, 1.18, .28);
  for (const side of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(side * .13, .75, 0); root.add(leg); legs.push(leg);
    add(leg, new THREE.CapsuleGeometry(.09, .52, 6, 12), dark, 0, -.38, 0);
    const arm = new THREE.Group(); arm.position.set(side * .28, 1.33, 0); arm.rotation.z = side * .12; root.add(arm); arms.push(arm);
    add(arm, new THREE.CapsuleGeometry(.07, .22, 6, 12), coat, 0, -.16, 0);
    add(arm, new THREE.CapsuleGeometry(.055, .24, 6, 12), skin, 0, -.45, 0);
    for (let i = 0; i < 5; i++) add(arm, new THREE.SphereGeometry(.014, 8, 6), mark, side * .056, -.34 - i * .05, 0);
  }
  const eyes = [-1, 1].map(s => add(root, new THREE.SphereGeometry(.027, 8, 6), hair, s * .07, 1.64, -.19));
  scene.add(root);
  let phase = 0;
  return {
    root,
    animate(dt, time, speed) {
      phase += dt * speed * 2.1;
      eyes.forEach(e => e.scale.y = time % 4 < .12 ? .15 : 1);
      const swing = Math.sin(phase) * Math.min(speed / 6, .9);
      legs[0].rotation.x = swing; legs[1].rotation.x = -swing;
      arms[0].rotation.x = -swing * .8; arms[1].rotation.x = swing * .8;
      tail.rotation.x = .1 + speed * .09 + Math.sin(time * 4) * .06;
    }
  };
}
