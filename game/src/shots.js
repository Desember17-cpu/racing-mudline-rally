// Mudline Rally — deterministic shots: ?shot=cover|play|finish|end&seed=<n>
// Each shot freezes the race at a scripted state, then advances a FIXED
// number of simulation steps from a seeded start, so the same URL always
// renders the same frame. No wall-clock randomness in shot mode.
(function (global) {
  'use strict';
  var CFG = global.MUDLINE_CONFIG;

  function params() {
    var q = new URLSearchParams(window.location.search);
    return { shot: q.get('shot') || '', seed: parseInt(q.get('seed') || '7', 10) || 7 };
  }

  function isShot() { return !!params().shot; }
  function shotKey() {
    var s = params().shot;
    if (s === 'start') return 'cover';
    if (s === 'play') return 'play';
    if (s === 'end') return 'end';
    if (s === 'finish') return 'finish';
    return s || 'cover';
  }

  // Scripted state for a shot: lap, progress, speed, rivals, HUD strings.
  function shotState() {
    var key = shotKey();
    var base = CFG.shots[key] || CFG.shots.cover;
    var seed = params().seed;
    // Rivals sit just ahead / behind the player, in their lanes.
    var rivals = [
      { u: (base.u + 0.014) % 1, lat: -2.6, kmh: base.kmh - 6 },   // RINA ahead left
      { u: (base.u + 0.007) % 1, lat: 2.2, kmh: base.kmh - 3 },    // BIMO ahead right
      { u: (base.u - 0.025 + 1) % 1, lat: 0.5, kmh: base.kmh - 12 } // DARA behind
    ];
    if (key === 'finish') {
      // Player has just passed BIMO: POS 2, BIMO alongside on the right.
      rivals[1] = { u: (base.u + 0.0015) % 1, lat: 3.0, kmh: base.kmh - 2 };
      rivals[2] = { u: (base.u - 0.03 + 1) % 1, lat: -1.5, kmh: base.kmh - 14 };
    }
    if (key === 'end') {
      rivals = [
        { u: (base.u + 0.02) % 1, lat: -2.6, kmh: 0 },
        { u: (base.u - 0.008 + 1) % 1, lat: 2.4, kmh: 0 },
        { u: (base.u - 0.02 + 1) % 1, lat: 0.5, kmh: 0 }
      ];
    }
    return {
      shotKey: key, seed: seed,
      lap: base.lap, u: base.u, kmh: base.kmh, pos: base.pos,
      surface: base.surface, note: base.note,
      time: base.time, best: base.best, cp: base.cp,
      lat: 0.6, rivals: rivals
    };
  }

  global.MUDLINE_SHOTS = { params: params, isShot: isShot, shotKey: shotKey, shotState: shotState };
})(typeof window !== 'undefined' ? window : globalThis);
