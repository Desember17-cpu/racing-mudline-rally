// Mudline Rally — track: forest stage centreline, surfaces, checkpoints,
// pacenote lookup and deterministic scenery placement. No rendering here.
(function (global) {
  'use strict';
  var CFG = global.MUDLINE_CONFIG;

  // Small seeded RNG so every run places the same trees and rocks.
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Forest loop control points (x, z). A lumpy kidney shape: long muddy
  // finish straight on the east side, twisty gravel in the north woods.
  var CONTROL = [
    [0, -190], [95, -185], [175, -140], [215, -70], [190, 5],
    [150, 70], [170, 140], [95, 185], [0, 195], [-95, 170],
    [-165, 110], [-185, 10], [-150, -90], [-55, -175]
  ];

  var SAMPLES = 480;
  var pts = [];
  var i, j, t, p;
  // Catmull-Rom sampling by hand (no THREE dependency in this file).
  function catmull(p0, p1, p2, p3, u) {
    var u2 = u * u, u3 = u2 * u;
    return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
  }
  for (i = 0; i < CONTROL.length; i++) {
    for (j = 0; j < SAMPLES / CONTROL.length; j++) {
      t = j / (SAMPLES / CONTROL.length);
      var a = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
      var b = CONTROL[i];
      var c = CONTROL[(i + 1) % CONTROL.length];
      var d = CONTROL[(i + 2) % CONTROL.length];
      var x = catmull(a[0], b[0], c[0], d[0], t);
      var z = catmull(a[1], b[1], c[1], d[1], t);
      // Gentle hills: east side low (mud), north ridge higher (gravel).
      var y = 3.2 * Math.sin(x * 0.011 + 1.2) + 2.0 * Math.cos(z * 0.013) + 1.5;
      pts.push({ x: x, y: y, z: z });
    }
  }

  // Tangents and cumulative length, so u maps to real distance.
  var cum = [0];
  for (i = 1; i <= pts.length; i++) {
    var q0 = pts[i - 1], q1 = pts[i % pts.length];
    var dx = q1.x - q0.x, dy = q1.y - q0.y, dz = q1.z - q0.z;
    cum.push(cum[i - 1] + Math.sqrt(dx * dx + dy * dy + dz * dz));
  }
  var totalLen = cum[pts.length];

  function pointAt(u) {
    u = ((u % 1) + 1) % 1;
    var dist = u * totalLen;
    var lo = 0, hi = cum.length - 1;
    while (lo < hi - 1) {
      var mid = (lo + hi) >> 1;
      if (cum[mid] <= dist) lo = mid; else hi = mid;
    }
    var seg = cum[lo + 1] - cum[lo] || 1;
    var f = (dist - cum[lo]) / seg;
    var A = pts[lo % pts.length], B = pts[(lo + 1) % pts.length];
    var x = A.x + (B.x - A.x) * f, y = A.y + (B.y - A.y) * f, z = A.z + (B.z - A.z) * f;
    // Tangent from the next sample, normalised on the ground plane.
    var C = pts[(lo + 2) % pts.length];
    var tx = C.x - A.x, tz = C.z - A.z;
    var tl = Math.sqrt(tx * tx + tz * tz) || 1;
    tx /= tl; tz /= tl;
    return { x: x, y: y, z: z, tx: tx, tz: tz, nx: -tz, nz: tx };
  }

  function surfaceAt(u) {
    u = ((u % 1) + 1) % 1;
    for (var s = 0; s < CFG.surfaces.length; s++) {
      var sv = CFG.surfaces[s];
      if (u >= sv.from && u < sv.to) return sv;
    }
    return CFG.surfaces[CFG.surfaces.length - 1];
  }

  function pacenoteAt(u) {
    u = ((u % 1) + 1) % 1;
    var best = CFG.pacenotes[CFG.pacenotes.length - 1];
    for (var k = 0; k < CFG.pacenotes.length; k++) {
      if (CFG.pacenotes[k].at >= u) { best = CFG.pacenotes[k]; break; }
    }
    return best;
  }

  // Checkpoints: 6 per lap, evenly spaced, named CHECK 1..18 over the race.
  var checkpoints = [];
  for (i = 0; i < CFG.laps * CFG.checkpointsPerLap; i++) {
    checkpoints.push({ index: i + 1, u: (i % CFG.checkpointsPerLap) / CFG.checkpointsPerLap + 0.5 / CFG.checkpointsPerLap, lap: Math.floor(i / CFG.checkpointsPerLap) + 1 });
  }

  // Scenery: trees and rocks scattered OFF the track, seeded and fixed.
  function scatter(count, minLat, maxLat, minR, maxR) {
    var rnd = mulberry32(CFG.seed + count);
    var out = [];
    var guard = 0;
    while (out.length < count && guard++ < count * 40) {
      var u = rnd();
      var pt = pointAt(u);
      var lat = (rnd() < 0.5 ? -1 : 1) * (minLat + rnd() * (maxLat - minLat));
      var x = pt.x + pt.nx * lat, z = pt.z + pt.nz * lat;
      var r = Math.sqrt(x * x + z * z);
      if (r < minR || r > maxR) continue;
      out.push({ x: x, z: z, y: 0, s: 0.8 + rnd() * 0.9, rot: rnd() * Math.PI * 2, u: u });
    }
    return out;
  }
  var trees = scatter(CFG.treeCount, 13, 90, 0, 320);
  var rocks = scatter(CFG.rockCount, 10, 60, 0, 300);

  // Minimap polyline (normalised x/z of the centreline).
  var mapPts = pts.map(function (q) { return { x: q.x, z: q.z }; });

  global.MUDLINE_TRACK = {
    pointAt: pointAt, surfaceAt: surfaceAt, pacenoteAt: pacenoteAt,
    checkpoints: checkpoints, trees: trees, rocks: rocks, mapPts: mapPts,
    totalLen: totalLen, samples: pts
  };
})(typeof window !== 'undefined' ? window : globalThis);
