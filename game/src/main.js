// Boot and the one loop: input every frame, the rally advances in fixed 1/60 s steps,
// the renderer paints what is there. Screens: title (tyre choice) → countdown → play
// → paused / over (results). ?seed=N fixes the stage. ?shot=start|play|end stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { STEP, TYRES } from './config.js';
import { createRandom } from './random.js';
import { createTrack } from './track.js';
import { createRally, EVENT_CHECKPOINT, EVENT_FINISH } from './rally.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_TYRE_GRAVEL, ACTION_TYRE_MUD, createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  createRenderer, SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const COUNTDOWN_MS = 3000;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;
const tyreParam = params.get('tyre');
const initialTyre = tyreParam === 'mud' ? 'mud' : 'gravel';

const canvas = document.getElementById('game');
const track = createTrack(seed);
let rally = createRally(track, initialTyre, seed);
const renderer = createRenderer(canvas, track, seed);
const audio = createAudio();
let tyre = initialTyre;

// The rally sim closes over its tyre, so a tyre change rebuilds the sim.
function rebuildRally() {
  rally = createRally(track, tyre, seed);
}

function runShot(name) {
  renderer.hideOverlay();
  renderer.hideCountdown();
  const scene = stageShot(name, rally);
  if (scene.screen === SCREEN_OVER) {
    const st = rally.state;
    renderer.showOverlay(
      'over',
      'STAGE COMPLETE',
      `<p>FINISH — ${renderer.fmtTime(st.finishTime)}</p>`
      + `<p>Checkpoints 6/6 · Position ${st.rank}/4 · Mud ${Math.round(st.mud * 100)}%</p>`
      + `<p>Tyres ${TYRES[tyre].label} · Rain all stage</p>`,
    );
  }
  let painted = 0;
  function paint() {
    renderer.draw(rally, scene.screen, TYRES[tyre].label, STEP);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let countdownStart = 0;
  let lastCount = '';
  let accumulator = 0;
  let last = performance.now();

  function titleBody() {
    return `<p>One forest stage. 2.4 km of mud, gravel and asphalt in the rain.</p>`
      + `<p>Choose your tyres — <b>1</b> GRAVEL or <b>2</b> MUD — then press <b>Enter</b> or click to start.</p>`
      + `<p>Tyres now: <b>${TYRES[tyre].label}</b> — gravel grips gravel, mud grips mud, rain makes mud slicker.</p>`
      + `<p>Arrows / WASD to drive · S to brake · Space handbrake · P pause.</p>`
      + `<p>Beat the clock through 6 checkpoints. Three rivals are already out there.</p>`;
  }

  function showTitle() {
    screen = SCREEN_TITLE;
    renderer.showOverlay('title', 'MUDLINE RALLY — FOREST STAGES', titleBody());
  }

  function startCountdown() {
    screen = SCREEN_COUNTDOWN;
    countdownStart = performance.now();
    lastCount = '';
    audio.start();
  }

  function endGame() {
    screen = SCREEN_OVER;
    const st = rally.state;
    const splits = st.splits.map((t, i) => `CP${i + 1} ${renderer.fmtTime(t)}`).join(' · ');
    renderer.showOverlay(
      'over',
      'STAGE COMPLETE',
      `<p>FINISH — <b>${renderer.fmtTime(st.finishTime)}</b> · Position ${st.rank}/4</p>`
      + `<p>${splits}</p>`
      + `<p>Tyres ${TYRES[tyre].label} · Mud on the car ${Math.round(st.mud * 100)}%</p>`
      + `<p>Press Enter to run it again.</p>`,
    );
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_TYRE_GRAVEL) {
      tyre = 'gravel';
      rebuildRally();
      if (screen === SCREEN_TITLE) renderer.showOverlay('title', 'MUDLINE RALLY — FOREST STAGES', titleBody());
    }
    if (actions & ACTION_TYRE_MUD) {
      tyre = 'mud';
      rebuildRally();
      if (screen === SCREEN_TITLE) renderer.showOverlay('title', 'MUDLINE RALLY — FOREST STAGES', titleBody());
    }
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) {
      rally.reset();
      startCountdown();
    } else if (actions & ACTION_CONFIRM && screen === SCREEN_OVER) {
      rally.reset();
      showTitle();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      renderer.showOverlay('paused', 'PAUSED', '<p>Press P or Enter to keep driving.</p>');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      renderer.hideOverlay();
    }
  }

  function step() {
    if (screen === SCREEN_COUNTDOWN) return;
    const events = rally.step(STEP, input.drive());
    if (events & EVENT_FINISH) endGame();
    audio.update(rally.state.speed, input.drive().handbrake, screen === SCREEN_PLAY);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_COUNTDOWN) {
      const elapsed = now - countdownStart;
      const count = elapsed < 1000 ? '3' : elapsed < 2000 ? '2' : elapsed < COUNTDOWN_MS ? '1' : 'GO!';
      if (count !== lastCount) {
        lastCount = count;
        renderer.showCountdown(count);
      }
      if (elapsed >= COUNTDOWN_MS + 400) {
        renderer.hideCountdown();
        screen = SCREEN_PLAY;
      }
    } else if (screen === SCREEN_TITLE) {
      // Attract mode: rivals cruise the stage behind the title.
      rally.step(STEP, { steer: 0, throttle: 0, brake: 0, handbrake: 0 });
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(rally, screen, TYRES[tyre].label, STEP);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      renderer.showOverlay('paused', 'PAUSED', '<p>Press P or Enter to keep driving.</p>');
    }
  });

  showTitle();
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
