import * as THREE from 'three';

const AT = { x: 2, z: -24 };
const ui = (tag, css, html = '') => { const e = document.createElement(tag); e.style.cssText = css; e.innerHTML = html; document.body.append(e); return e; };
const button = 'font:16px Georgia,serif;color:#fff;background:#243049dd;border:1px solid #fff9;cursor:pointer;';

export function createChapter(scene, camera, canvas, height, ira) {
  const opt = { sound: true, flash: true, shake: !matchMedia('(prefers-reduced-motion: reduce)').matches };
  let playing = false, stop = 0, quake = 0, done = false, hinted = false, audio, lineTimer = 0, endIn = 0;
  const pending = [], pieces = [], y0 = height(AT.x, AT.z), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: .95, flatShading: true, ...extra });
  const mesh = (geo, mat, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

  // The rockfall, frozen halfway down.
  const rockMat = std('#8b8a92'), cutMat = std('#d8d0c2', { side: THREE.DoubleSide });
  const whole = new THREE.DodecahedronGeometry(1), half = new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), cap = new THREE.CircleGeometry(1, 8).rotateX(Math.PI / 2);
  const rocks = [[-2.6, 1.2, 1.1], [0, 1.5, 1], [2.5, 1.3, 1.2], [-1.4, 2.9, .9], [1.2, 2.8, 1], [3, 3.6, .7], [-3, 3.3, .8], [0, 4.2, .85], [1.8, 4.9, .6]].map(([x, y, r], i) => {
    const m = mesh(whole, rockMat); m.position.set(AT.x + x, y0 + y, AT.z + Math.sin(i * 2) * .5); m.scale.setScalar(r); m.rotation.set(i, i * 2, 0); return m;
  });

  const bram = new THREE.Group(); bram.position.set(AT.x, y0, AT.z - 1.6); scene.add(bram);
  const coat = std('#8d939c', { flatShading: false }), skin = std('#b4b6ba', { flatShading: false });
  mesh(new THREE.CapsuleGeometry(.38, .75, 6, 12), coat, bram).position.y = .8;
  mesh(new THREE.SphereGeometry(.27, 16, 12), skin, bram).position.y = 1.75;
  const thaw = on => { coat.color.set(on ? '#7a4b2c' : '#8d939c'); skin.color.set(on ? '#c58a62' : '#b4b6ba'); };

  const dustGeo = new THREE.BufferGeometry(), N = 400, pos = new Float32Array(N * 3).fill(-999), vel = new Float32Array(N * 3);
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#e6dccb', size: .22, transparent: true, opacity: .75, depthWrite: false }));
  dust.frustumCulled = false; scene.add(dust);
  let next = 0, dustLife = 0;
  const puff = (p, n) => { dustLife = 2.5; while (n--) { const i = next = (next + 1) % N; pos.set([p.x, p.y, p.z], i * 3); vel.set([Math.random() * 4 - 2, Math.random() * 2, Math.random() * 4 - 2], i * 3); } };

  const tone = (f, len, type = 'sine', vol = .15, to = f) => {
    if (!opt.sound || !audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(audio.destination); o.start(); o.stop(t + len);
  };
  const wind = () => {
    const b = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate), d = b.getChannelData(0);
    let last = 0; for (let i = 0; i < d.length; i++) d[i] = last = (last + .02 * (Math.random() * 2 - 1)) / 1.02;
    const s = audio.createBufferSource(), g = audio.createGain(); s.buffer = b; s.loop = true; g.gain.value = .3; s.connect(g).connect(audio.destination); s.start();
  };

  const sub = ui('div', 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(120px + env(safe-area-inset-bottom));width:min(80vw,520px);text-align:center;text-shadow:0 1px 4px #000;pointer-events:none;font-size:17px');
  sub.setAttribute('aria-live', 'polite');
  const say = text => { sub.textContent = text; lineTimer = 7; };
  const gale = ui('button', button + 'position:fixed;right:20px;bottom:calc(112px + env(safe-area-inset-bottom));width:72px;height:72px;border-radius:50%', 'Gale');
  const rewind = ui('button', button + 'position:fixed;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top));padding:12px 18px;border-radius:12px;display:none', 'Rewind');
  const pad = ui('canvas', 'position:fixed;inset:0;width:100%;height:100%;display:none;touch-action:none;cursor:crosshair');
  const g2 = pad.getContext('2d');
  let from = null;
  const arm = () => { if (!playing || done) return; pad.width = innerWidth; pad.height = innerHeight; pad.style.display = 'block'; from = null; say('Drag a line across the stones.'); tone(700, .2, 'sine', .08, 1400); };
  const disarm = () => { pad.style.display = 'none'; from = null; };
  gale.onclick = arm;
  addEventListener('keydown', e => { if (e.code === 'KeyE' || e.code === 'Digit1') arm(); if (e.code === 'Escape') disarm(); });
  pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY }; };
  pad.onpointermove = e => {
    if (!from) return;
    g2.clearRect(0, 0, pad.width, pad.height);
    g2.strokeStyle = '#fff6dc'; g2.lineWidth = 6; g2.lineCap = 'round'; g2.shadowColor = '#ffc45c'; g2.shadowBlur = 24;
    g2.beginPath(); g2.moveTo(from.x, from.y); g2.lineTo(e.clientX, e.clientY); g2.stroke();
  };
  pad.onpointerup = e => { if (from) slice(from, { x: e.clientX, y: e.clientY }); disarm(); };
  pad.onpointercancel = disarm;

  function slice(a, b) {
    const h = innerHeight / 2, dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
    if (len < 900) return;
    const hits = rocks.filter(r => {
      if (r.userData.cut || r.position.distanceTo(ira.position) > 24) return false;
      v.copy(r.position).project(camera);
      if (v.z > 1) return false;
      const px = (v.x + 1) * innerWidth / 2, py = (1 - v.y) * h, t = THREE.MathUtils.clamp(((px - a.x) * dx + (py - a.y) * dy) / len, 0, 1);
      const radius = r.scale.x / (camera.position.distanceTo(r.position) * Math.tan(camera.fov * Math.PI / 360)) * h;
      return Math.hypot(px - a.x - dx * t, py - a.y - dy * t) < radius;
    });
    tone(1800, .35, 'sawtooth', .08, 120);
    if (!hits.length) return say('Nib: You cut some air. Get closer and cross a stone.');
    const ray = p => new THREE.Vector3(p.x / innerWidth * 2 - 1, 1 - p.y / h, .5).unproject(camera).sub(camera.position);
    const n = ray(a).cross(ray(b)).normalize(); if (n.y < 0) n.negate();
    hits.forEach(r => r.userData.cut = true);
    pending.push({ t: .9, hits, n }); stop = .25; rewind.style.display = 'block';
  }

  function split({ hits, n }) {
    for (const r of hits) {
      r.visible = false; puff(r.position, 30);
      for (const s of [1, -1]) {
        const part = new THREE.Group(); mesh(half, rockMat, part); mesh(cap, cutMat, part);
        part.position.copy(r.position); part.scale.copy(r.scale); part.quaternion.setFromUnitVectors(up, v.copy(n).multiplyScalar(s));
        scene.add(part);
        pieces.push({ part, v: n.clone().multiplyScalar(s * 1.6).add({ x: Math.random() - .5, y: 0, z: Math.random() - .5 }), spin: s * (.5 + Math.random()) });
      }
    }
    tone(90, .6, 'triangle', .3, 35); quake = .35;
    const left = rocks.filter(r => !r.userData.cut).length;
    if (left) say(`Nib: Not bad. ${left} still hanging.`); else endIn = 2;
  }

  function finish(quiet) {
    done = true; thaw(true); rewind.style.display = 'block'; gale.style.display = 'none';
    try { localStorage.setItem('hushfall-ch1', '1'); } catch {}
    if (quiet) return;
    say('Bram: Was I about to be flattened? …Ira? Those are your brother’s marks.');
    [220, 440, 523, 660].forEach((f, i) => tone(f, 5, 'sine', .14 / (i + 1)));
    const card = ui('div', 'position:fixed;left:50%;top:22%;transform:translateX(-50%);text-align:center;text-shadow:0 2px 8px #000;pointer-events:none;white-space:nowrap', '<div style="font-size:28px">Chapter 1 complete</div>The Unfinished Chime');
    setTimeout(() => card.remove(), 7000);
  }

  rewind.onclick = () => {
    pieces.splice(0).forEach(p => scene.remove(p.part)); pending.length = 0; endIn = 0; done = false;
    rocks.forEach(r => { r.visible = true; r.userData.cut = false; });
    thaw(false); rewind.style.display = 'none'; gale.style.display = 'block';
    try { localStorage.removeItem('hushfall-ch1'); } catch {}
    say('Nib: Again? Fine. Time is flexible today.');
  };

  const title = ui('div', 'position:fixed;inset:0;z-index:5;background:linear-gradient(#141c33ee,#141c3377);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:16px', `
    <div style="font-size:48px;letter-spacing:6px">HUSHFALL</div><div>Chapter 1: The Unfinished Chime</div>
    <button id="play" style="${button}font-size:20px;padding:12px 40px;border-radius:30px">Play</button>
    <label><input type="checkbox" data-k="sound" checked> Sound</label>
    <label><input type="checkbox" data-k="flash" checked> Impact flash</label>
    <label><input type="checkbox" data-k="shake" ${opt.shake ? 'checked' : ''}> Camera shake</label>
    <div style="font-size:13px;max-width:360px">Move with the left side or WASD. Drag to look. Tap Gale (or press E), then drag a line.</div>`);
  title.querySelectorAll('input').forEach(i => i.onchange = () => opt[i.dataset.k] = i.checked);
  title.querySelector('#play').onclick = () => {
    title.remove(); playing = true;
    try { audio = new AudioContext(); audio.resume(); if (opt.sound) wind(); } catch {}
    say(done ? 'Nib: Bram is safe. Enjoy the colour.' : 'Nib: The miller is under that rockfall, straight ahead. It froze halfway down.');
  };

  try { if (localStorage.getItem('hushfall-ch1')) { rocks.forEach(r => { r.visible = false; r.userData.cut = true; }); finish(true); } } catch {}

  return {
    playing: () => playing,
    timeScale: () => stop > 0 ? 0 : 1,
    update(raw, dt) {
      stop -= raw;
      canvas.style.filter = stop > 0 && opt.flash ? 'grayscale(1) contrast(1.7) brightness(1.15)' : done ? 'none' : 'saturate(.65)';
      if ((lineTimer -= raw) < 0) sub.textContent = '';
      if (!hinted && playing && !done && Math.hypot(ira.position.x - AT.x, ira.position.z - AT.z) < 18) { hinted = true; say('Nib: Tap Gale and cut every stone. Your brother made that look easy.'); }
      for (let i = pending.length - 1; i >= 0; i--) if ((pending[i].t -= dt) <= 0) split(pending.splice(i, 1)[0]);
      for (const p of pieces) {
        p.v.y -= 12 * dt; p.part.position.addScaledVector(p.v, dt);
        const floor = height(p.part.position.x, p.part.position.z) + p.part.scale.x * .3;
        if (p.part.position.y < floor) {
          if (p.v.y < -4) puff(p.part.position, 12);
          p.part.position.y = floor; p.v.y *= -.2; p.v.x *= .8; p.v.z *= .8; p.spin *= .8;
        } else p.part.rotateX(p.spin * dt);
      }
      if (endIn > 0 && (endIn -= dt) <= 0) finish();
      if ((dustLife -= dt) > 0) { for (let i = 0; i < N * 3; i++) pos[i] += vel[i] * dt; dustGeo.attributes.position.needsUpdate = true; }
      dust.visible = dustLife > 0;
    },
    shake(dt) {
      if (quake <= 0) return;
      quake -= dt;
      if (opt.shake) camera.position.y += (Math.random() - .5) * quake * .4;
    }
  };
}
