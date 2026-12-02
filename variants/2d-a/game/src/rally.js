// The rally simulation: one car on the stage centreline, fixed 1/60 s steps.
// State is distance-along-track `s`, lateral offset `d` and heading relative to the
// track tangent — the car never leaves the ribbon's maths, so physics is cheap and
// deterministic. Grip comes from surface × tyre × rain; mud cakes the car.
import {
  STEP, STAGE_LENGTH, CHECKPOINTS, ROAD_HALF, TYRES, RAIN_MUD_FACTOR,
  TOP_SPEED, ACCEL, BRAKE, OFFROAD_DRAG, RIVALS, JUMP,
} from './config.js';

export const EVENT_CHECKPOINT = 1;
export const EVENT_FINISH = 2;

function gripFor(surface, tyre) {
  const base = TYRES[tyre][surface] ?? 0.8;
  return surface === 'mud' ? base * RAIN_MUD_FACTOR : base;
}

export function createRally(track, tyre, seed) {
  const state = {
    s: 0,
    d: 0,
    heading: 0,
    speed: 0,
    time: 0,
    checkpoint: 0, // next checkpoint index
    splits: [],
    finished: false,
    finishTime: 0,
    mud: 0,
    offroad: false,
    air: 0, // seconds airborne over the jump crest
    airHeight: 0,
    rank: 4,
    note: 'START — GRAVEL, FLAT OUT',
  };
  const rivals = RIVALS.map((r, i) => ({
    ...r,
    s: 25 + i * 18,
    d: r.offset,
    speed: r.baseSpeed,
    phase: seed * 0.7 + i * 1.9,
  }));

  function reset() {
    state.s = 0;
    state.d = 0;
    state.heading = 0;
    state.speed = 0;
    state.time = 0;
    state.checkpoint = 0;
    state.splits = [];
    state.finished = false;
    state.finishTime = 0;
    state.mud = 0;
    state.offroad = false;
    state.air = 0;
    state.airHeight = 0;
    state.rank = 4;
    state.note = 'START — GRAVEL, FLAT OUT';
    rivals.forEach((r, i) => {
      r.s = 25 + i * 18;
      r.d = r.offset;
      r.speed = r.baseSpeed;
    });
  }

  function surfaceAhead(s, look) {
    return track.surfaceAt(Math.min(s + look, STAGE_LENGTH - 1));
  }

  // Steer toward the centreline and brake before sharp corners: the shot autopilot.
  function autopilot() {
    const look = 18;
    const ahead = track.pointAt(state.s + look, 0);
    const here = track.pointAt(state.s, state.d);
    const tangent = track.tangentAt(state.s);
    // Lateral error of the lookahead point, measured across the tangent.
    const dx = ahead.x - here.x;
    const dz = ahead.z - here.z;
    const lateralError = dx * -tangent.z + dz * tangent.x;
    const steer = Math.max(-1, Math.min(1, (lateralError - state.d * 0.4) * 0.35 - state.heading * 2.2));
    // Brake when the road bends hard ahead.
    const t1 = track.tangentAt(state.s + 30);
    const t2 = track.tangentAt(state.s + 70);
    const bend = Math.abs(Math.atan2(t2.x, -t2.z) - Math.atan2(t1.x, -t1.z));
    const wantBrake = bend > 0.22 && state.speed > 26;
    return { steer, throttle: wantBrake ? 0 : 1, brake: wantBrake ? 1 : 0, handbrake: 0 };
  }

  function step(dt, drive) {
    if (state.finished) return 0;
    const surface = track.surfaceAt(state.s);
    const grip = gripFor(surface, tyre);
    state.offroad = Math.abs(state.d) > ROAD_HALF;
    const effGrip = state.offroad ? grip * 0.35 : grip;

    // Longitudinal: engine, brakes, drag, off-road drag.
    const top = TOP_SPEED * (0.55 + 0.45 * effGrip);
    if (drive.throttle) state.speed += ACCEL * effGrip * dt;
    if (drive.brake) state.speed -= BRAKE * dt;
    state.speed -= (0.25 * state.speed + 0.006 * state.speed * state.speed) * dt;
    if (state.offroad) state.speed -= OFFROAD_DRAG * dt;
    if (drive.handbrake) state.speed -= 18 * dt;
    if (state.speed > top) state.speed = top;
    if (state.speed < 0) state.speed = 0;

    // Steering: heading relative to the tangent, eased back toward straight.
    const steerAuthority = 1.7 * (state.speed / (state.speed + 9)) * (0.6 + 0.4 * effGrip);
    state.heading += drive.steer * steerAuthority * dt * (drive.handbrake ? 1.6 : 1);
    state.heading *= Math.max(0, 1 - 0.9 * dt);
    if (Math.abs(state.heading) > 0.9) state.heading = Math.sign(state.heading) * 0.9;

    // Advance along the track and across it.
    state.s += Math.cos(state.heading) * state.speed * dt;
    state.d += Math.sin(state.heading) * state.speed * dt;
    if (Math.abs(state.d) > ROAD_HALF + 6) {
      state.d = Math.sign(state.d) * (ROAD_HALF + 6);
      state.heading *= -0.4;
    }

    // Jump crest: airborne briefly when fast over the ridge crest.
    if (state.air > 0) {
      state.air -= dt;
      state.airHeight = Math.sin((1 - Math.max(state.air, 0) / 0.55) * Math.PI) * 1.6;
      if (state.air <= 0) state.airHeight = 0;
    } else if (Math.abs(state.s - JUMP.at) < 4 && state.speed > 30) {
      state.air = 0.55;
    }

    // Mud cakes the body on mud stretches (faster in the rain).
    if (surface === 'mud') state.mud = Math.min(1, state.mud + dt * 0.03);

    state.time += dt;

    // Rivals cruise the stage on their own pace, slowing on mud.
    for (const r of rivals) {
      const rs = track.surfaceAt(r.s);
      const pace = r.baseSpeed * (rs === 'mud' ? 0.88 : rs === 'gravel' ? 0.96 : 1.0);
      r.speed += (pace * (1 + 0.05 * Math.sin(state.time * 0.25 + r.phase)) - r.speed) * dt * 0.5;
      r.s += r.speed * dt;
      if (r.s > STAGE_LENGTH) r.s = STAGE_LENGTH;
    }
    state.rank = 1 + rivals.filter((r) => r.s > state.s).length;

    // Co-driver note: the next call within 120 m ahead.
    let note = state.note;
    for (const n of track.notes) {
      if (n.at > state.s - 10 && n.at < state.s + 120) {
        note = n.text;
        break;
      }
    }
    state.note = note;

    // Checkpoints + finish.
    let events = 0;
    if (state.checkpoint < CHECKPOINTS.length && state.s >= CHECKPOINTS[state.checkpoint]) {
      state.splits.push(state.time);
      state.checkpoint += 1;
      events |= EVENT_CHECKPOINT;
    }
    if (state.s >= STAGE_LENGTH) {
      state.s = STAGE_LENGTH;
      state.finished = true;
      state.finishTime = state.time;
      events |= EVENT_FINISH;
    }
    return events;
  }

  return { state, rivals, reset, step, autopilot, surfaceAhead };
}
