// Mudline Rally — keyboard input. Arrows/WASD drive, S brakes,
// Space handbrakes, P pauses, R restarts. Mouse clicks the HUD-free canvas.
(function (global) {
  'use strict';

  var keys = {};
  var pressed = {};

  function code(e) {
    return e.code || e.key;
  }

  window.addEventListener('keydown', function (e) {
    var c = code(e);
    if (!keys[c]) pressed[c] = true;
    keys[c] = true;
    if (c === 'ArrowUp' || c === 'ArrowDown' || c === 'ArrowLeft' ||
        c === 'ArrowRight' || c === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { keys[code(e)] = false; });
  window.addEventListener('blur', function () { keys = {}; });

  function read() {
    var steer = 0;
    if (keys.ArrowLeft || keys.KeyA) steer -= 1;
    if (keys.ArrowRight || keys.KeyD) steer += 1;
    return {
      steer: steer,
      throttle: !!(keys.ArrowUp || keys.KeyW),
      brake: !!(keys.ArrowDown || keys.KeyS),
      handbrake: !!keys.Space,
      pause: !!pressed.KeyP,
      restart: !!pressed.KeyR
    };
  }

  function endFrame() { pressed = {}; }

  global.MUDLINE_INPUT = { read: read, endFrame: endFrame };
})(typeof window !== 'undefined' ? window : globalThis);
