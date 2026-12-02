// The forest stage: centreline curve, road ribbon, trees, rocks, bridge, puddles,
// checkpoint flags and the finish gantry — plus the pacenote list the co-driver reads.
import {
  CENTRE_POINTS, SURFACE_BANDS, BRIDGE, PUDDLES, JUMP, CHECKPOINTS,
  ROAD_HALF, PALETTE, STAGE_LENGTH,
} from './config.js';
import { createRandom } from './random.js';

const SAMPLE_STEP = 4; // metres between ribbon samples
const TREE_COUNT = 520;
const ROCK_COUNT = 90;

// Hand-authored calls the co-driver makes at fixed stage points.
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
  if (kind === 'mud') return PALETTE.mud;
  if (kind === 'asphalt') return PALETTE.asphalt;
  return PALETTE.gravel;
}

// Curvature-based corner notes: where the centreline bends hard, the co-driver calls it.
function cornerNotes(curve) {
  const notes = [];
  const step = 10;
  let prevAngle = null;
  for (let s = 0; s < STAGE_LENGTH - step; s += step) {
    const a = curve.getTangentAt(s / STAGE_LENGTH);
    const b = curve.getTangentAt((s + step) / STAGE_LENGTH);
    const angleA = Math.atan2(a.x, -a.z);
    const angleB = Math.atan2(b.x, -b.z);
    let turn = angleB - angleA;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const deg = (turn * 180) / Math.PI;
    if (Math.abs(deg) > 7) {
      const severity = Math.abs(deg) > 16 ? 2 : Math.abs(deg) > 11 ? 3 : 4;
      const dir = deg > 0 ? 'RIGHT' : 'LEFT';
      const last = notes[notes.length - 1];
      if (!last || s - last.at > 60) notes.push({ at: s + 30, text: `${dir} ${severity}` });
    }
    prevAngle = angleA;
  }
  return notes;
}

function makeCheckeredTexture(label) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const g = c.getContext('2d');
  if (label) {
    // Finish banner: yellow field, black FINISH text, checkered top and bottom edges.
    g.fillStyle = '#ffd23e';
    g.fillRect(0, 0, 512, 96);
    const cell = 16;
    for (let x = 0; x < 32; x += 1) {
      g.fillStyle = x % 2 === 0 ? '#111111' : '#f5f5f5';
      g.fillRect(x * cell, 0, cell, 16);
      g.fillStyle = x % 2 === 0 ? '#f5f5f5' : '#111111';
      g.fillRect(x * cell, 80, cell, 16);
    }
    g.fillStyle = '#111111';
    g.font = '900 52px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 256, 50);
  } else {
    // Ground strip: plain checkerboard.
    const cell = 32;
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 16; x += 1) {
        g.fillStyle = (x + y) % 2 === 0 ? '#111111' : '#f5f5f5';
        g.fillRect(x * cell, y * cell, cell, cell);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTrack(seed) {
  const rng = createRandom(seed);
  const pts = CENTRE_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35);
  const group = new THREE.Group();
  const samples = Math.floor(STAGE_LENGTH / SAMPLE_STEP);

  // ---- road ribbon (vertex-coloured per surface band) + darker shoulder ----
  function ribbon(half, lift, colourFn) {
    const positions = [];
    const colours = [];
    const indices = [];
    const col = new THREE.Color();
    for (let i = 0; i <= samples; i += 1) {
      const s = i * SAMPLE_STEP;
      const u = Math.min(s / STAGE_LENGTH, 1);
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const nx = -t.z;
      const nz = t.x;
      const len = Math.hypot(nx, nz) || 1;
      const ox = (nx / len) * half;
      const oz = (nz / len) * half;
      positions.push(p.x - ox, p.y + lift, p.z - oz, p.x + ox, p.y + lift, p.z + oz);
      col.setHex(colourFn(s));
      colours.push(col.r, col.g, col.b, col.r, col.g, col.b);
      if (i > 0) {
        const a = (i - 1) * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  }
  group.add(ribbon(ROAD_HALF + 1.6, 0.01, () => 0x3d5c2e)); // shoulder
  group.add(ribbon(ROAD_HALF, 0.06, (s) => surfaceColour(surfaceAtDistance(s)))); // road, coloured by surface

  // ---- forest floor ----
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(2600, 700),
    new THREE.MeshLambertMaterial({ color: PALETTE.grass }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(1200, -0.15, -40);
  group.add(floor);

  // ---- creek under the bridge ----
  const creek = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 26),
    new THREE.MeshLambertMaterial({ color: 0x3f6d8e }),
  );
  creek.rotation.x = -Math.PI / 2;
  const creekAt = curve.getPointAt(BRIDGE.from / STAGE_LENGTH);
  creek.position.set(creekAt.x, 0.03, creekAt.z + 40);
  group.add(creek);

  // ---- wooden bridge deck + rails ----
  const bridgeGroup = new THREE.Group();
  const deckMat = new THREE.MeshLambertMaterial({ color: PALETTE.wood });
  for (let s = BRIDGE.from; s <= BRIDGE.to; s += 6) {
    const u = s / STAGE_LENGTH;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF * 2 + 1, 0.25, 5.4), deckMat);
    plank.position.set(p.x, p.y + 0.12, p.z);
    plank.rotation.y = Math.atan2(t.x, t.z);
    bridgeGroup.add(plank);
  }
  group.add(bridgeGroup);

  // ---- puddles: dark still water on the mud stretches ----
  const puddleMat = new THREE.MeshLambertMaterial({ color: 0x2c3e46 });
  for (const s of PUDDLES) {
    const u = s / STAGE_LENGTH;
    const p = curve.getPointAt(u);
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(3.2 + rng() * 1.6, 18), puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(p.x + (rng() - 0.5) * 4, p.y + 0.09, p.z + (rng() - 0.5) * 4);
    group.add(puddle);
  }

  // ---- trees: instanced trunks + two stacked cones, seeded placement off the road ----
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 6);
  const coneGeo = new THREE.ConeGeometry(2.6, 7, 7);
  const cone2Geo = new THREE.ConeGeometry(1.8, 5, 7);
  const trunkMat = new THREE.MeshLambertMaterial({ color: PALETTE.trunk });
  const pineMat = new THREE.MeshLambertMaterial({ color: PALETTE.pine });
  const pine2Mat = new THREE.MeshLambertMaterial({ color: PALETTE.pineLight });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, TREE_COUNT);
  const cones = new THREE.InstancedMesh(coneGeo, pineMat, TREE_COUNT);
  const cones2 = new THREE.InstancedMesh(cone2Geo, pine2Mat, TREE_COUNT);
  const dummy = new THREE.Object3D();
  let placed = 0;
  let guard = 0;
  while (placed < TREE_COUNT && guard < TREE_COUNT * 30) {
    guard += 1;
    const s = rng() * STAGE_LENGTH;
    const side = rng() > 0.5 ? 1 : -1;
    const lateral = side * (13 + rng() * 51);
    // Keep the finish approach clear so the gantry reads in the cover shot.
    if (s > 2240 && Math.abs(lateral) < 24) continue;
    const u = s / STAGE_LENGTH;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const x = p.x + -t.z * lateral;
    const z = p.z + t.x * lateral;
    const scale = 0.8 + rng() * 0.9;
    dummy.position.set(x, p.y + 1.6 * scale, z);
    dummy.scale.setScalar(scale);
    dummy.rotation.y = rng() * Math.PI * 2;
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    dummy.position.y = p.y + (3.2 + 3.5) * scale;
    dummy.updateMatrix();
    cones.setMatrixAt(placed, dummy.matrix);
    dummy.position.y = p.y + (3.2 + 6.5) * scale;
    dummy.updateMatrix();
    cones2.setMatrixAt(placed, dummy.matrix);
    placed += 1;
  }
  group.add(trunks, cones, cones2);

  // ---- rocks along the edges ----
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x6f6f66 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
  for (let i = 0; i < ROCK_COUNT; i += 1) {
    const s = rng() * STAGE_LENGTH;
    const side = rng() > 0.5 ? 1 : -1;
    const lateral = side * (7.5 + rng() * 3);
    const u = s / STAGE_LENGTH;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    dummy.position.set(p.x + -t.z * lateral, p.y + 0.4, p.z + t.x * lateral);
    dummy.scale.setScalar(0.5 + rng() * 1.4);
    dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  group.add(rocks);

  // ---- checkpoint flags (orange pennants) ----
  const flagMat = new THREE.MeshLambertMaterial({ color: 0xff7a1a, side: THREE.DoubleSide });
  const poleMat = new THREE.MeshLambertMaterial({ color: 0xd8d8d8 });
  for (const s of CHECKPOINTS.slice(0, -1)) {
    const u = s / STAGE_LENGTH;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.4, 6), poleMat);
    pole.position.set(p.x + -t.z * (ROAD_HALF + 1.2), p.y + 2.2, p.z + t.x * (ROAD_HALF + 1.2));
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9), flagMat);
    flag.position.set(pole.position.x + 0.8, p.y + 3.8, pole.position.z);
    group.add(pole, flag);
  }

  // ---- finish gantry: posts + checkered FINISH banner + checkered ground strip ----
  const finishU = 1;
  const finishP = curve.getPointAt(finishU);
  const finishT = curve.getTangentAt(finishU);
  const gantry = new THREE.Group();
  const postMat = new THREE.MeshLambertMaterial({ color: 0x222222 });
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), postMat);
    post.position.set(finishP.x + -finishT.z * side * (ROAD_HALF + 1.5), finishP.y + 3.5, finishP.z + finishT.x * side * (ROAD_HALF + 1.5));
    gantry.add(post);
  }
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_HALF * 2 + 3, 1.6),
    new THREE.MeshLambertMaterial({ map: makeCheckeredTexture('FINISH'), side: THREE.DoubleSide }),
  );
  banner.position.set(finishP.x, finishP.y + 6.2, finishP.z);
  // Front face toward the approaching car (rotation.y + PI vs the tangent).
  banner.rotation.y = Math.atan2(finishT.x, finishT.z) + Math.PI;
  gantry.add(banner);
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_HALF * 2 + 2, 2.2),
    new THREE.MeshLambertMaterial({ map: makeCheckeredTexture('') }),
  );
  strip.rotation.x = -Math.PI / 2;
  strip.rotation.z = Math.atan2(finishT.x, finishT.z);
  strip.position.set(finishP.x, finishP.y + 0.1, finishP.z);
  gantry.add(strip);
  group.add(gantry);

  // ---- start line strip ----
  const startP = curve.getPointAt(0);
  const startT = curve.getTangentAt(0);
  const startStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_HALF * 2 + 2, 2.2),
    new THREE.MeshLambertMaterial({ map: makeCheckeredTexture('') }),
  );
  startStrip.rotation.x = -Math.PI / 2;
  startStrip.rotation.z = Math.atan2(startT.x, startT.z);
  startStrip.position.set(startP.x, startP.y + 0.1, startP.z);
  group.add(startStrip);

  const notes = [...FIXED_NOTES, ...cornerNotes(curve)].sort((a, b) => a.at - b.at);

  return {
    group,
    curve,
    notes,
    surfaceAt: surfaceAtDistance,
    pointAt(s, lateral = 0) {
      const u = Math.max(0, Math.min(s / STAGE_LENGTH, 1));
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      return new THREE.Vector3(p.x + -t.z * lateral, p.y, p.z + t.x * lateral);
    },
    tangentAt(s) {
      return curve.getTangentAt(Math.max(0, Math.min(s / STAGE_LENGTH, 1)));
    },
  };
}
