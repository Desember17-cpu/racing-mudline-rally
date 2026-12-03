// rng.js — deterministic seeded random (mulberry32). No Math.random anywhere
// in scene building or shot states: the same seed must rebuild the same forest.
(function (global) {
  "use strict";
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashSeed(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function range(rng, lo, hi) { return lo + rng() * (hi - lo); }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; }
  global.MudRng = { mulberry32: mulberry32, hashSeed: hashSeed, range: range, pick: pick };
})(window);
