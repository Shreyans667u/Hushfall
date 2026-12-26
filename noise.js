export function createNoise(seed) {
  let s = seed >>> 0;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = rnd() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  const g = [[1,1],[-1,1],[1,-1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
  const F = 0.5 * (Math.sqrt(3) - 1), G = (3 - Math.sqrt(3)) / 6;
  function simplex(x, y) {
    const k = (x + y) * F, i = Math.floor(x + k), j = Math.floor(y + k), t = (i + j) * G;
    const x0 = x - i + t, y0 = y - j + t, a = x0 > y0 ? 1 : 0, b = 1 - a;
    let n = 0;
    for (const [dx, dy, ox, oy] of [[x0, y0, 0, 0], [x0 - a + G, y0 - b + G, a, b], [x0 - 1 + 2 * G, y0 - 1 + 2 * G, 1, 1]]) {
      const f = 0.5 - dx * dx - dy * dy;
      if (f > 0) { const h = g[p[((i + ox) + p[(j + oy) & 255]) & 255] & 7]; n += f ** 4 * (h[0] * dx + h[1] * dy); }
    }
    return 70 * n;
  }
  function fbm(x, y, octaves = 4) {
    let v = 0, a = 0.5, f = 1;
    while (octaves--) { v += a * simplex(x * f, y * f); a *= 0.5; f *= 2; }
    return v;
  }
  return { rnd, simplex, fbm };
}
