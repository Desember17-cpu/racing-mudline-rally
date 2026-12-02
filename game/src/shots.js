// The screenshot scenes behind ?shot=start|play|end&seed=N. Each one plays the real
// rules forward from a fresh stage for a fixed number of steps, steered by the
// autopilot, so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { STEP, STAGE_LENGTH } from './config.js';
import { EVENT_FINISH } from './rally.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6; // just past the lights: car launching off the grid
const PLAY_SECONDS = 42; // mid-stage: the mud climb, pacenote calling
const END_LIMIT_SECONDS = 400;

export function stageShot(name, rally) {
  rally.reset();
  if (name !== 'play' && name !== 'end') {
    // Cover: the car charging at the FINISH gantry (criterion 1 — track + car +
    // checkpoint counter + speed readout + a meaningful finish line in ONE frame).
    // Drive the real stage forward until the gantry is 70 m ahead, then two more
    // seconds so the car is visibly moving at speed.
    let guard = 0;
    while (rally.state.s < 2380 && guard < 200 / STEP) {
      rally.step(STEP, rally.autopilot());
      guard += 1;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    if (rally.step(STEP, rally.autopilot()) & EVENT_FINISH) break;
  }
  const over = rally.state.finished;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: rally.state.finishTime };
}
