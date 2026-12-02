// Mudline Rally — every tuning number, colour and stage fact in one place.
// The stage is a point-to-point forest rally: one 2.4 km run, 6 checkpoints, finish gantry.
// Surfaces change along the run (mud / gravel / asphalt) and rain makes mud slicker.
export const STEP = 1 / 60;
export const STAGE_LENGTH = 2400; // metres of centreline
export const CHECKPOINTS = [400, 800, 1200, 1600, 2000, 2400];
export const ROAD_HALF = 5.2; // half width of the drivable ribbon, metres
export const START_GRID_SPACING = 9;

// Tyre choice before the start: each tyre grips differently per surface (1.0 = full grip).
export const TYRES = {
  gravel: { label: 'GRAVEL', mud: 0.62, gravel: 1.0, asphalt: 0.92 },
  mud: { label: 'MUD', mud: 1.0, gravel: 0.82, asphalt: 0.78 },
};

// Rain falls for the whole stage and cuts mud grip further.
export const RAIN_MUD_FACTOR = 0.78;
export const TOP_SPEED = 52; // m/s, ~187 km/h on asphalt with gravel tyres
export const ACCEL = 26;
export const BRAKE = 46;
export const OFFROAD_DRAG = 14;

// Rival field: 3 cars ahead on the same stage, close enough to race against.
export const RIVALS = [
  { name: 'FOX', colour: 0xd8402e, baseSpeed: 29.5, offset: -2.2 },
  { name: 'WREN', colour: 0x2e7dd8, baseSpeed: 28.4, offset: 2.0 },
  { name: 'OTTER', colour: 0x3aa655, baseSpeed: 27.2, offset: 0.4 },
];

export const PALETTE = {
  sky: 0x9db8c4,
  fog: 0xa8bcc2,
  grass: 0x4a7a3a,
  mud: 0x6b4a2a,
  gravel: 0x8d8578,
  asphalt: 0x3c3f45,
  trunk: 0x5a3d24,
  pine: 0x2e5d33,
  pineLight: 0x3f7a3d,
  wood: 0x8a6a42,
  carYellow: 0xf2c230,
  mudSplat: 0x4a3018,
  hudPanel: 'rgba(12, 20, 14, 0.72)',
  hudText: '#f4f1e6',
  hudAccent: '#ffd23e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

// Control points of the stage centreline (x = east, z = south, y = height).
// A winding forest run: start meadow, wooden bridge over the creek, mud climb, gravel ridge,
// asphalt descent to the finish meadow.
export const CENTRE_POINTS = [
  [0, 0, 0], [60, 0, -8], [130, 1, -30], [205, 2, -38], [280, 2, -18],
  [350, 3, -40], [420, 4, -90], [480, 6, -150], [540, 9, -185], [610, 13, -200],
  [680, 16, -170], [745, 18, -120], [800, 19, -60], [860, 17, -10], [930, 14, 30],
  [1000, 12, 20], [1070, 10, -25], [1140, 8, -75], [1210, 6, -60], [1280, 5, -10],
  [1350, 4, 40], [1420, 3, 30], [1490, 2, -20], [1560, 1, -70], [1630, 0, -60],
  [1700, 0, -10], [1770, 1, 35], [1840, 2, 20], [1910, 3, -30], [1980, 2, -75],
  [2050, 1, -60], [2120, 0, -15], [2190, 0, 30], [2260, 0, 10], [2330, 0, -25],
  [2400, 0, -5],
];

// Surface bands along the stage (distance in metres): mud / gravel / asphalt.
export const SURFACE_BANDS = [
  { from: 0, to: 300, kind: 'gravel' },
  { from: 300, to: 420, kind: 'mud' }, // creek approach + wooden bridge
  { from: 420, to: 900, kind: 'mud' }, // the mud climb
  { from: 900, to: 1500, kind: 'gravel' }, // ridge
  { from: 1500, to: 2050, kind: 'mud' }, // second mud stretch + puddles
  { from: 2050, to: 2400, kind: 'asphalt' }, // fast descent to the finish
];

export const BRIDGE = { from: 330, to: 400 }; // wooden bridge over the creek
export const PUDDLES = [520, 640, 1580, 1720, 1890]; // standing water on the mud
export const JUMP = { at: 1180 }; // crest jump on the ridge
