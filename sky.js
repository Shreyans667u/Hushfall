import * as THREE from 'three';

function skyMesh(sun, radius) {
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uSun: { value: sun }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `
      uniform vec3 uSun; uniform float uTime; varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y); }
      float fbm(vec2 p){ float v = 0., a = .5; for(int i=0;i<5;i++){ v += a*noise(p); p *= 2.03; a *= .5; } return v; }
      void main(){
        vec3 d = normalize(vDir);
        vec3 col = mix(vec3(.48,.62,.78), vec3(.09,.23,.55), pow(max(d.y,0.), .55));
        float s = max(dot(d, uSun), 0.);
        col += vec3(1.,.72,.42) * (pow(s, 12.)*.25 + pow(s, 900.)*6.);
        float c = smoothstep(.5,.8, fbm(d.xz/(d.y+.25)*1.6 + uTime*.008)) * smoothstep(0.,.2,d.y);
        col = mix(col, vec3(.9,.85,.82), c*.8);
        gl_FragColor = vec4(col, 1.);
      }`
  }));
}

export function createSky(renderer, scene, sun) {
  const sky = skyMesh(sun, 500);
  scene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(skyMesh(sun, 50));
  scene.environment = pmrem.fromScene(envScene, 0, 0.1, 100).texture;
  scene.environmentIntensity = 0.7;
  pmrem.dispose();
  return sky;
}

// Exponential fog that is thicker near the ground.
export function heightFog(scene) {
  const c = THREE.ShaderChunk;
  c.fog_pars_vertex = `#ifdef USE_FOG
    varying float vFogDepth; varying float vFogY;
  #endif`;
  c.fog_vertex = `#ifdef USE_FOG
    vFogDepth = -mvPosition.z;
    vec4 fw = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      fw = instanceMatrix * fw;
    #endif
    vFogY = (modelMatrix * fw).y;
  #endif`;
  c.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor; uniform float fogDensity; varying float vFogDepth; varying float vFogY;
  #endif`;
  c.fog_fragment = `#ifdef USE_FOG
    float fogF = 1. - exp(-fogDensity * vFogDepth * (1. + 1.8 * exp(-max(vFogY, 0.) * .2)));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(fogF, 0., 1.));
  #endif`;
  scene.fog = new THREE.FogExp2(new THREE.Color(0.42, 0.55, 0.72), 0.0055);
}
