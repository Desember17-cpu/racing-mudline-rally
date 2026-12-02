// Screenshot scenes for the top-down variant: same pattern as the 3D game — play
// the real rules forward with the autopilot, same seed, same frame every time.
import { STEP } from './config.js';
import { EVENT_FINISH } from './rally.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render2d.js';

export function stageShot(name, rally) {
  rally.reset();
  if (name !== 'play' && name !== 'end') {
    // Cover: the car charging at the FINISH line — track + car + checkpoint counter +
    // speed readout + finish line in one frame.
    let guard = 0;
    while (rally.state.s < 2380 && guard < 200 / STEP) {
      rally.step(STEP, rally.autopilot());
      guard += 1;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  const limit = name === 'end' ? 400 : 42;
  for (let i = 0; i < limit / STEP; i += 1) {
    if (rally.step(STEP, rally.autopilot()) & EVENT_FINISH) break;
  }
  const over = rally.state.finished;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: rally.state.finishTime };
}
