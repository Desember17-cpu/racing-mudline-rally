// input.js — keyboard (arrows / WASD) + mouse clicks for menus and tyre choice.
// One tiny state object; main.js reads it every frame. No listeners leak:
// init() is safe to call once at boot.
(function (global) {
  "use strict";
  var keys = {};
  var pressed = {};
  var clickHandlers = [];

  function key(e) { return (e.key || "").toLowerCase(); }

  function onKeyDown(e) {
    var k = key(e);
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].indexOf(k) !== -1) e.preventDefault();
    if (!keys[k]) pressed[k] = true;
    keys[k] = true;
  }
  function onKeyUp(e) { keys[e.key.toLowerCase()] = false; }

  function init() {
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", function () { keys = {}; });
    document.addEventListener("mousedown", function (e) {
      for (var i = 0; i < clickHandlers.length; i++) clickHandlers[i](e.clientX, e.clientY);
    });
  }
  function down(k) { return !!keys[k]; }
  function wasPressed(k) { var v = !!pressed[k]; pressed[k] = false; return v; }
  function clearPressed() { pressed = {}; }
  function steer() {
    var s = 0;
    if (keys["arrowleft"] || keys["a"]) s -= 1;
    if (keys["arrowright"] || keys["d"]) s += 1;
    return s;
  }
  function throttle() {
    if (keys["arrowup"] || keys["w"]) return 1;
    return 0;
  }
  function brake() {
    if (keys["arrowdown"] || keys["s"]) return 1;
    return 0;
  }
  function handbrake() { return !!keys[" "]; }
  function onClick(fn) { clickHandlers.push(fn); }

  global.MudInput = {
    init: init, down: down, wasPressed: wasPressed, clearPressed: clearPressed,
    steer: steer, throttle: throttle, brake: brake, handbrake: handbrake, onClick: onClick
  };
})(window);
