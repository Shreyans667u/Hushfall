import * as THREE from 'three';

export function heightAt(noise) {
  return (x, z) => {
    const d = Math.hypot(x, z);
    return noise.fbm(x * .014, z * .014) * Math.min(1, d / 40) * 7
      + noise.fbm(x * .08, z * .08, 2) * .25
      + Math.max(0, d - 75) * .24 * (1 + noise.simplex(x * .03, z * .03) * .5);
  };
}

export function createTerrain(scene, noise, height) {
  const geo = new THREE.PlaneGeometry(360, 360, 220, 220).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = [];
  const a = new THREE.Color('#3f6b25'), b = new THREE.Color('#86a83c'), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, height(x, z));
    c.lerpColors(a, b, THREE.MathUtils.clamp(noise.fbm(x * .05, z * .05) + .5, 0, 1));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }));
  mesh.receiveShadow = true;
  scene.add(mesh);
}

export function createGrass(scene, noise, height, count) {
  const blade = new THREE.PlaneGeometry(.09, .6, 1, 3).translate(0, .3, 0);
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
      vec3 off = vec3(wind*.1 + push.x, -length(push)*.5, wind*.06 + push.y) * position.y * position.y / .36;
      transformed += off * mat3(instanceMatrix) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);`);
    // Cheap subsurface scattering: blades glow softly when the sun is behind them.
    s.fragmentShader = 'uniform vec3 uSunView;\n' + s.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * pow(max(dot(-normalize(vViewPosition), uSunView), 0.), 4.) * .6;`);
  };

  const size = 12, per = Math.floor(count / 64), o = new THREE.Object3D();
  for (let gx = -4; gx < 4; gx++) for (let gz = -4; gz < 4; gz++) {
    const chunk = new THREE.InstancedMesh(blade, mat, per);
    for (let i = 0; i < per; i++) {
      const x = (gx + noise.rnd()) * size, z = (gz + noise.rnd()) * size;
      o.position.set(x, height(x, z), z);
      o.rotation.y = noise.rnd() * Math.PI;
      o.scale.setScalar(.6 + noise.rnd() * .7 + Math.max(0, noise.simplex(x * .1, z * .1)) * .5);
      o.updateMatrix(); chunk.setMatrixAt(i, o.matrix);
    }
    chunk.computeBoundingSphere();
    chunk.receiveShadow = true;
    scene.add(chunk);
  }
  return uniforms;
}
