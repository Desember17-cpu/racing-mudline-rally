// config.js — one place for every tunable number of Mudline Rally.
// Surfaces change grip, top speed and spray; tyres are picked before the race.
(function (global) {
  "use strict";
  var CONFIG = {
    title: "Mudline Rally",
    subtitle: "FOREST STAGES",
    laps: 3,
    checkpointsPerLap: 6,
    trackWidth: 11,
    roadSegments: 600,
    // Surface bands along one lap, by fraction of lap distance. Order matters.
    surfaces: [
      { from: 0.00, to: 0.18, name: "ASPHALT", color: 0x3a3d42, grip: 1.00, topKmh: 196, accel: 26 },
      { from: 0.18, to: 0.38, name: "GRAVEL",  color: 0x8a7a5c, grip: 0.82, topKmh: 182, accel: 22 },
      { from: 0.38, to: 0.62, name: "MUD",     color: 0x5d4126, grip: 0.62, topKmh: 178, accel: 18 },
      { from: 0.62, to: 0.80, name: "GRAVEL",  color: 0x8a7a5c, grip: 0.82, topKmh: 182, accel: 22 },
      { from: 0.80, to: 0.92, name: "MUD",     color: 0x5d4126, grip: 0.62, topKmh: 178, accel: 18 },
      { from: 0.92, to: 1.00, name: "ASPHALT", color: 0x3a3d42, grip: 1.00, topKmh: 196, accel: 26 }
    ],
    // Tyre choice: each tyre is best on its own surface, worst off it.
    tyres: {
      MUD:    { MUD: 1.00, GRAVEL: 0.88, ASPHALT: 0.80 },
      GRAVEL: { MUD: 0.78, GRAVEL: 1.00, ASPHALT: 0.92 }
    },
    // Pacenotes along the lap: fraction -> corner call shown on the HUD.
    pacenotes: [
      { at: 0.06, text: "RIGHT 4", dir: -1 },
      { at: 0.22, text: "LEFT 3", dir: 1 },
      { at: 0.41, text: "LEFT 3", dir: 1 },
      { at: 0.50, text: "RIGHT 2", dir: -1 },
      { at: 0.58, text: "JUMP", dir: 0 },
      { at: 0.70, text: "LEFT 4", dir: 1 },
      { at: 0.85, text: "RIGHT 2", dir: -1 },
      { at: 0.95, text: "LEFT 3", dir: 1 }
    ],
    rivals: [
      { name: "RINA", color: 0xd23b2e, gap: 0.4 },
      { name: "BIMO", color: 0x2e6fd2, gap: 1.1 },
      { name: "DARA", color: 0xe8e8e8, gap: 2.4 }
    ],
    playerColor: 0xf2c200,
    playerName: "YOU",
    rainDrops: 900,
    treeCount: 340,
    rockCount: 60,
    bushCount: 140,
    maxOffroad: 5.2,
    brakeZoneBeforeCorner: 90
  };
  global.MudConfig = CONFIG;
})(window);
