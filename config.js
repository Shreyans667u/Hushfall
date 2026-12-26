export const SEED = 1907;
export const SUN = [0.45, 0.55, -0.7];
export const WALK = 4.5, RUN = 8, LIMIT = 70;
export const PRESETS = {
  low:    { blades: 12000, dpr: 1,    shadow: 1024, bloom: false, samples: 0, fps: 30, reflect: 0 },
  medium: { blades: 32000, dpr: 1.25, shadow: 2048, bloom: true,  samples: 2, fps: 60, reflect: .25 },
  high:   { blades: 60000, dpr: 1.75, shadow: 4096, bloom: true,  samples: 4, fps: 60, reflect: .5 }
};
export const LAKE = { x: -18, z: -20, r: 13, y: 0 };
export const HOUSE = { x: 14, z: -15 }, TOWER = { x: 23, z: -34 };
const query = new URLSearchParams(location.search);
// Turn a system off with a link such as ?lake=0
export const FLAGS = Object.fromEntries(['lake', 'buildings', 'grassStream', 'shadowSnap'].map(k => [k, query.get(k) !== '0']));
