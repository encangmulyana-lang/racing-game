// Keyboard + pointer input. Keys are tracked by code; the game reads a
// normalised control object each step: steer -1..1, throttle 0..1, brake,
// handbrake, plus edge-triggered actions (confirm / restart / pause).
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered, consumed by the game each step
  const input = {
    steer: 0,
    throttle: 0,
    brake: 0,
    handbrake: false,
    confirm: false,
    restart: false,
    pause: false,
    pointer: { x: 0, y: 0, down: false, clicked: false },
  };

  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  };
  const up = (e) => keys.delete(e.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => keys.clear());

  const toLocal = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  };
  canvas.addEventListener('pointermove', (e) => {
    const p = toLocal(e);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toLocal(e);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    input.pointer.down = true;
    input.pointer.clicked = true;
  });
  window.addEventListener('pointerup', () => {
    input.pointer.down = false;
  });

  // Read the current control state and consume edge-triggered actions.
  input.poll = () => {
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    input.steer = (right ? 1 : 0) - (left ? 1 : 0);
    input.throttle = keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0;
    input.brake = keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0;
    input.handbrake = keys.has('Space');
    input.confirm = pressed.has('Enter') || pressed.has('Space') || input.pointer.clicked;
    input.restart = pressed.has('KeyR');
    input.pause = pressed.has('KeyP') || pressed.has('Escape');
    pressed.clear();
    input.pointer.clicked = false;
    return input;
  };

  // A scripted control object (for the screenshot autopilot): same shape.
  input.scripted = (steer, throttle, brake, handbrake) => ({
    steer,
    throttle,
    brake,
    handbrake: !!handbrake,
    confirm: false,
    restart: false,
    pause: false,
    pointer: input.pointer,
  });
  return input;
}
