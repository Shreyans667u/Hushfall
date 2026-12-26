export function createInput(canvas, yaw = 0) {
  const state = { yaw, pitch: -.18, jump: false, run: false, x: 0, y: 0 };
  const keys = new Set(), stick = document.getElementById('stick'), jump = document.getElementById('jump');
  let move = null, look = null, sx = 0, sy = 0;

  addEventListener('keydown', e => { if (e.target.tagName === 'SELECT') return; keys.add(e.code); if (e.code === 'Space') { e.preventDefault(); state.jump = true; } });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  jump.addEventListener('pointerdown', () => state.jump = true);

  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch' && e.clientX < innerWidth / 2 && !move) {
      move = { id: e.pointerId, x: e.clientX, y: e.clientY };
      Object.assign(stick.style, { display: 'block', left: e.clientX + 'px', top: e.clientY + 'px' });
    } else look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointermove', e => {
    if (move?.id === e.pointerId) {
      sx = Math.max(-1, Math.min(1, (e.clientX - move.x) / 50));
      sy = Math.max(-1, Math.min(1, (e.clientY - move.y) / 50));
    } else if (look?.id === e.pointerId) {
      state.yaw -= (e.clientX - look.x) * .005;
      state.pitch = Math.max(-.8, Math.min(.45, state.pitch - (e.clientY - look.y) * .004));
      look.x = e.clientX; look.y = e.clientY;
    }
  });
  const end = e => {
    if (move?.id === e.pointerId) { move = null; sx = sy = 0; stick.style.display = 'none'; }
    if (look?.id === e.pointerId) look = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  state.read = () => {
    const k = (a, b) => keys.has(a) || keys.has(b) ? 1 : 0;
    state.x = sx + k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    state.y = sy + k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
    state.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(sx, sy) > .95;
    return state;
  };
  return state;
}
