// Top-down map of the same forest stage: the centreline is sampled from the same
// control points with a small Catmull-Rom sampler written here (no library), and the
// renderer draws it as a coloured ribbon — mud brown, gravel tan, asphalt grey.
import {
  CENTRE_POINTS, SURFACE_BANDS, BRIDGE, PUDDLES, JUMP, CHECKPOINTS,
  ROAD_HALF, STAGE_LENGTH,
} from './config.js';
import { createRandom } from './random.js';

const FIXED_NOTES = [
  { at: 60, text: 'START — GRAVEL, FLAT OUT' },
  { at: 300, text: 'MUD AHEAD — EASY' },
  { at: 330, text: 'BRIDGE — KEEP STRAIGHT' },
  { at: 480, text: 'MUD CLIMB — STAY IN RUTS' },
  { at: 900, text: 'GRAVEL RIDGE — FAST' },
  { at: 1180, text: 'JUMP — FLAT' },
  { at: 1500, text: 'MUD — PUDDLES' },
  { at: 2050, text: 'ASPHALT — PUSH' },
  { at: 2320, text: 'FINISH — 80 METRES' },
];

function surfaceAtDistance(s) {
  for (const band of SURFACE_BANDS) {
    if (s >= band.from && s < band.to) return band.kind;
  }
  return 'gravel';
}

function surfaceColour(kind) {
  if (kind === 'mud') return '#6b4a2a';
  if (kind === 'asphalt') return '#3c3f45';
  return '#8d8578';
}

// One Catmull-Rom segment between p1 and p2, with p0/p3 as neighbours.
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function createTrack2d(seed) {
  const rng = createRandom(seed);
  // Sample the spline densely, then resample by arc length every 4 m.
  const dense = [];
  const pts = CENTRE_POINTS.map(([x, , z]) => [x, z]);
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[Math.max(i - 1, 0)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(i + 2, pts.length - 1)];
    for (let k = 0; k < 20; k += 1) dense.push(catmull(p0, p1, p2, p3, k / 20));
  }
  dense.push(pts[pts.length - 1]);
  const samples = [{ x: dense[0][0], z: dense[0][1], s: 0 }];
  let acc = 0;
  for (let i = 1; i < dense.length; i += 1) {
    const dx = dense[i][0] - dense[i - 1][0];
    const dz = dense[i][1] - dense[i - 1][1];
    acc += Math.hypot(dx, dz);
    if (acc >= 4) {
      samples.push({ x: dense[i][0], z: dense[i][1], s: samples[samples.length - 1].s + acc });
      acc = 0;
    }
  }
  const total = samples[samples.length - 1].s;

  // Trees and rocks, seeded, kept off the ribbon.
  const trees = [];
  for (let i = 0; i < 420; i += 1) {
    const s = rng() * STAGE_LENGTH;
    const side = rng() > 0.5 ? 1 : -1;
    const lateral = side * (11 + rng() * 55);
    const p = pointAt(s, lateral);
    trees.push({ x: p.x, z: p.z, r: 2.2 + rng() * 2.4, shade: rng() });
  }
  const rocks = [];
  for (let i = 0; i < 70; i += 1) {
    const s = rng() * STAGE_LENGTH;
    const side = rng() > 0.5 ? 1 : -1;
    const p = pointAt(s, side * (7.5 + rng() * 3));
    rocks.push({ x: p.x, z: p.z, r: 0.8 + rng() * 1.6 });
  }

  function sampleAt(s) {
    const clamped = Math.max(0, Math.min(s, total - 0.01));
    let lo = 0;
    let hi = samples.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].s <= clamped) lo = mid;
      else hi = mid;
    }
    const a = samples[lo];
    const b = samples[Math.min(lo + 1, samples.length - 1)];
    const f = (clamped - a.s) / Math.max(b.s - a.s, 0.001);
    return {
      x: a.x + (b.x - a.x) * f,
      z: a.z + (b.z - a.z) * f,
      tx: (b.x - a.x) / Math.max(b.s - a.s, 0.001),
      tz: (b.z - a.z) / Math.max(b.s - a.s, 0.001),
    };
  }

  function pointAt(s, lateral = 0) {
    const p = sampleAt(s);
    const len = Math.hypot(p.tx, p.tz) || 1;
    return { x: p.x + (-p.tz / len) * lateral, z: p.z + (p.tx / len) * lateral, y: 0 };
  }

  function tangentAt(s) {
    const p = sampleAt(s);
    const len = Math.hypot(p.tx, p.tz) || 1;
    return { x: p.tx / len, y: 0, z: p.tz / len };
  }

  // Corner notes from the sampled tangents.
  const notes = [...FIXED_NOTES];
  for (let s = 0; s < STAGE_LENGTH - 20; s += 10) {
    const a = sampleAt(s);
    const b = sampleAt(s + 20);
    const angA = Math.atan2(a.tx, -a.tz);
    const angB = Math.atan2(b.tx, -b.tz);
    let turn = angB - angA;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const deg = (turn * 180) / Math.PI;
    if (Math.abs(deg) > 7) {
      const severity = Math.abs(deg) > 16 ? 2 : Math.abs(deg) > 11 ? 3 : 4;
      const dir = deg > 0 ? 'RIGHT' : 'LEFT';
      const last = notes[notes.length - 1];
      if (!last || s - last.at > 60) notes.push({ at: s + 30, text: `${dir} ${severity}` });
    }
  }
  notes.sort((a, b) => a.at - b.at);

  return {
    samples, trees, rocks, notes, total,
    surfaceAt: surfaceAtDistance,
    surfaceColour,
    pointAt,
    tangentAt,
    roadHalf: ROAD_HALF,
    bridge: BRIDGE,
    puddles: PUDDLES,
    jump: JUMP,
    checkpoints: CHECKPOINTS,
    stageLength: STAGE_LENGTH,
  };
}
