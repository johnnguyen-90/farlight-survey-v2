// Keyboard + mouse → the shared controls shape the simulation reads.
// Also click-to-course: clicking the map lays in a course to that point,
// clicking a site targets the site itself.

export function createControls() {
  return {
    thrust: false, left: false, right: false, brake: false,
    scan: false, survey: false,
    buy1: false, buy2: false, buy3: false, buy4: false,
    launch: false, restart: false, mute: false,
  };
}

const KEYMAP = {
  KeyW: 'thrust', ArrowUp: 'thrust',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyS: 'brake', ArrowDown: 'brake',
  KeyE: 'scan',
  KeyF: 'survey',
};

export function bindInput(canvas, controls, hooks) {
  // hooks: { onLaunch, onRestart, onMute, onClick(worldX, worldY), onBuy(key) }
  const down = (e) => {
    const field = KEYMAP[e.code];
    if (field) { controls[field] = true; e.preventDefault(); return; }
    if (e.code === 'Enter' || e.code === 'Space') { controls.launch = true; e.preventDefault(); return; }
    if (e.code === 'KeyR') { controls.restart = true; return; }
    if (e.code === 'KeyM') { controls.mute = true; return; }
    if (e.code === 'Digit1') { controls.buy1 = true; return; }
    if (e.code === 'Digit2') { controls.buy2 = true; return; }
    if (e.code === 'Digit3') { controls.buy3 = true; return; }
    if (e.code === 'Digit4') { controls.buy4 = true; return; }
  };
  const up = (e) => {
    const field = KEYMAP[e.code];
    if (field) controls[field] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
    const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
    if (hooks && hooks.onClick) hooks.onClick(sx, sy);
  });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

// Edge-triggered one-shot flags (launch / restart / mute / buy) are
// consumed by main.js each frame so a held key does not repeat them.
export function consumeFlag(controls, name) {
  if (controls[name]) { controls[name] = false; return true; }
  return false;
}
