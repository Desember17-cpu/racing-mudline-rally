// Mudline Rally — Forest Stages: tuning constants and race data.
// Written fresh for R4. One file, one job: every number the game uses.
(function (global) {
  'use strict';

  var CONFIG = {
    title: 'Mudline Rally — Forest Stages',
    seed: 20261203,
    laps: 3,
    checkpointsPerLap: 6,
    trackHalfWidth: 7,
    trackLengthKm: 1.42,
    cornerCount: 11,

    // Surface bands along one lap (progress 0..1). Grip changes how the car feels.
    surfaces: [
      { from: 0.00, to: 0.30, name: 'ASPHALT', grip: 1.00, topKmh: 198, accel: 26, spray: 'DUST' },
      { from: 0.30, to: 0.60, name: 'GRAVEL',  grip: 0.78, topKmh: 176, accel: 20, spray: 'GRAVEL DUST' },
      { from: 0.60, to: 1.00, name: 'MUD',     grip: 0.60, topKmh: 172, accel: 15, spray: 'MUD SPRAY' }
    ],

    // Rain makes mud worse and gravel sketchy; asphalt barely notices.
    rainMudPenalty: 0.82,
    rainGravelPenalty: 0.92,

    // Tyre choice before the start (MUD picked for every shot in R4).
    tyres: {
      MUD:    { name: 'MUD',    mud: 1.12, gravel: 0.94, asphalt: 0.90 },
      GRAVEL: { name: 'GRAVEL', mud: 0.90, gravel: 1.10, asphalt: 0.97 }
    },
    chosenTyres: 'MUD',

    rivals: [
      { name: 'RINA', color: 0xd23b2e, body: '#d23b2e', pace: 0.995 },
      { name: 'BIMO', color: 0x2e6fd2, body: '#2e6fd2', pace: 0.985 },
      { name: 'DARA', color: 0x2fae5f, body: '#2fae5f', pace: 0.965 }
    ],
    player: { name: 'YOU', color: 0xf2c200, body: '#f2c200' },

    // Pacenotes along the stage (progress -> call). The corner after the
    // finish straight is a LEFT 3: brake early, keep left, mud on exit.
    pacenotes: [
      { at: 0.05, note: 'RIGHT 2',  dist: 90,  sub: '90 m · GRAVEL · EASY RIGHT' },
      { at: 0.22, note: 'LEFT 4',   dist: 140, sub: '140 m · ASPHALT · FLAT' },
      { at: 0.38, note: 'RIGHT 3',  dist: 110, sub: '110 m · GRAVEL · LOOSE' },
      { at: 0.52, note: 'JUMP',     dist: 80,  sub: '80 m · CREST · KEEP STRAIGHT' },
      { at: 0.68, note: 'LEFT 2',   dist: 100, sub: '100 m · MUD · TIGHT LEFT' },
      { at: 0.86, note: 'LEFT 3',   dist: 120, sub: '120 m · MUD AHEAD · KEEP LEFT' },
      { at: 0.95, note: 'FINISH',   dist: 60,  sub: '60 m · FINISH STRAIGHT · FLAT OUT' }
    ],

    // Deterministic shot states (autopilot). Cover is mid-race LAP 2/3 with
    // the finish gantry visible down the straight ahead.
    shots: {
      cover:  { lap: 2, u: 0.86, kmh: 172, pos: 3, surface: 'MUD',    note: 'LEFT 3',  time: '1:23.50', best: '0:58.10', cp: 11 },
      play:   { lap: 2, u: 0.45, kmh: 158, pos: 3, surface: 'GRAVEL', note: 'RIGHT 3', time: '1:02.18', best: '0:58.10', cp: 8 },
      finish: { lap: 3, u: 0.97, kmh: 184, pos: 2, surface: 'MUD',   note: 'FINISH',  time: '3:11.02', best: '0:58.10', cp: 17 },
      end:    { lap: 3, u: 0.02, kmh: 0,   pos: 2, surface: 'ASPHALT', note: 'FINISH',  time: '3:12.84', best: '0:58.10', cp: 18 }
    },

    // Running-order gaps per shot (seconds behind the leader).
    orderGaps: {
      cover:  [['RINA', 'LEADER'], ['BIMO', '+0.3s'], ['YOU', '+0.5s'], ['DARA', '+2.9s']],
      play:   [['RINA', 'LEADER'], ['YOU', '+0.4s'], ['BIMO', '+0.9s'], ['DARA', '+3.1s']],
      finish: [['RINA', 'LEADER'], ['YOU', '+1.8s'], ['BIMO', '+4.1s'], ['DARA', '+9.4s']],
      end:    [['RINA', '3:11.02'], ['YOU', '+1.82'], ['BIMO', '+4.10'], ['DARA', '+9.44']]
    },

    camera: { back: 11.5, height: 4.4, lookAhead: 20, fov: 62, fovFast: 71 },
    rainDrops: 900,
    treeCount: 150,
    rockCount: 42
  };

  global.MUDLINE_CONFIG = CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
