// shots.js — deterministic screenshot poses. ?shot=start|play|finish|end&seed=<n>
// A shot freezes the world at one exact race state: same seed, same pixels.
// No wall-clock time, no Math.random here — everything derives from the seed.
(function (global) {
  "use strict";
  var C = global.MudConfig;

  function parseQuery() {
    var q = {};
    var s = window.location.search.replace(/^\?/, "");
    s.split("&").forEach(function (pair) {
      var kv = pair.split("=");
      if (kv[0]) q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || "");
    });
    return q;
  }

  // Fixed race states per shot. Speeds are in km/h; gaps in seconds.
  // progress = fraction of the whole 3-lap race (lap-1 = 0..1/3, lap 2 = 1/3..2/3).
  var SHOTS = {
    start:  { lap: 1, lapFrac: 0.002, speedKmh: 0,   lateral: 0,    tyre: "MUD", checkpoint: 0, timeMs: 0,       bestMs: null,  pos: 4, pacenote: { text: "RIGHT 4", dir: -1 }, brakeWarning: false, finalLap: false, order: [["RINA", 0], ["BIMO", 0.0], ["DARA", 0.0], ["YOU", 0.0]] },
    play:   { lap: 2, lapFrac: 0.44,  speedKmh: 172, lateral: -1.2, tyre: "MUD", checkpoint: 8, timeMs: 83500, bestMs: 58100, pos: 3, pacenote: { text: "LEFT 3", dir: 1 }, brakeWarning: false, finalLap: false, order: [["RINA", 0], ["BIMO", 0.25], ["YOU", 0.5], ["DARA", 2.9]] },
    play2:  { lap: 2, lapFrac: 0.58,  speedKmh: 148, lateral: 2.1,  tyre: "MUD", checkpoint: 9, timeMs: 91600, bestMs: 58100, pos: 3, pacenote: { text: "RIGHT 2", dir: -1 }, brakeWarning: true, finalLap: false, order: [["RINA", 0], ["BIMO", 0.3], ["YOU", 0.6], ["DARA", 2.7]] },
    finish: { lap: 3, lapFrac: 0.965, speedKmh: 186, lateral: 0.6,  tyre: "MUD", checkpoint: 17, timeMs: 172000, bestMs: 58100, pos: 2, pacenote: { text: "LEFT 3", dir: 1 }, brakeWarning: false, finalLap: true, order: [["RINA", 0], ["YOU", 0.3], ["BIMO", 1.5], ["DARA", 3.4]] },
    end:    { lap: 3, lapFrac: 1.0,   speedKmh: 0,   lateral: 0,    tyre: "MUD", checkpoint: 18, timeMs: 175400, bestMs: 58100, pos: 2, pacenote: { text: "LEFT 3", dir: 1 }, brakeWarning: false, finalLap: false, order: [["RINA", 0], ["YOU", 1.9], ["BIMO", 3.4], ["DARA", 6.2]] }
  };

  // Rival offsets (seconds ahead of the player) per shot, deterministic.
  var RIVAL_GAPS = {
    start: [0.0, 0.0, 0.0],
    play: [-0.5, -0.25, 2.4],
    play2: [-0.6, -0.3, 2.1],
    finish: [-0.3, 1.2, 3.1],
    end: [1.9, 3.4, 6.2]
  };

  function shotState(shot, seed, trackLength) {
    // Seed 2 of "play" is the mud-corner pose (second play screenshot).
    var key = (shot === "play" && seed === 2) ? "play2" : shot;
    var spec = SHOTS[key] || SHOTS.play;
    var gaps = RIVAL_GAPS[key] || RIVAL_GAPS.play;
    var lapDist = spec.lapFrac * trackLength;
    var total = (spec.lap - 1) * trackLength + lapDist;
    var surface = global.MudTrack.surfaceAt(spec.lapFrac);
    var order = spec.order.map(function (row, i) {
      return { pos: i + 1, name: row[0], gap: row[1], isPlayer: row[0] === "YOU" };
    });
    var rng = global.MudRng.mulberry32(global.MudRng.hashSeed("mudline-rivals-" + seed + "-" + shot));
    var rivals = C.rivals.map(function (r, i) {
      // Gap seconds -> metres at ~45 m/s, plus a seeded lateral slot.
      var ahead = -gaps[i] * 46;
      var lateral = (i === 0 ? 1.6 : i === 1 ? -1.9 : 2.4) + (rng() - 0.5) * 0.4;
      return {
        name: r.name, color: r.color,
        s: total + ahead, lateral: lateral,
        progress: ((total + ahead) / (C.laps * trackLength))
      };
    });
    return {
      shot: shot, seed: seed,
      s: total, lap: spec.lap, lapDist: lapDist, lapFrac: spec.lapFrac,
      speedKmh: spec.speedKmh, lateral: spec.lateral,
      surface: surface, tyre: spec.tyre,
      timeMs: spec.timeMs, bestMs: spec.bestMs,
      pos: spec.pos, checkpoint: spec.checkpoint,
      pacenote: spec.pacenote, brakeWarning: spec.brakeWarning,
      finalLap: spec.finalLap,
      order: order, rivals: rivals,
      progress: total / (C.laps * trackLength),
      drift: shot === "play2" ? 1.6 : 1.0,
      phase: shot === "end" ? "results" : shot === "start" ? "title" : "racing"
    };
  }

  global.MudShots = { parseQuery: parseQuery, shotState: shotState, SHOTS: SHOTS };
})(window);
