// Input: keyboard (arrows / WASD), mouse click on menus, touch buttons.
// Actions are edge-triggered bits the main loop consumes once per frame.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_TYRE_GRAVEL = 4;
export const ACTION_TYRE_MUD = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;

  function keyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'Digit1') actions |= ACTION_TYRE_GRAVEL;
    if (event.code === 'Digit2') actions |= ACTION_TYRE_MUD;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }
  function keyUp(event) {
    keys.delete(event.code);
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    // Steering -1..1, throttle 0/1, brake 0/1, handbrake 0/1.
    drive() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0;
      const right = keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0;
      const up = keys.has('ArrowUp') || keys.has('KeyW');
      const down = keys.has('ArrowDown') || keys.has('KeyS');
      return {
        steer: right - left,
        throttle: up ? 1 : 0,
        brake: down ? 1 : 0,
        handbrake: keys.has('Space') ? 1 : 0,
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
