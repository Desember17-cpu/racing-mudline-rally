// Mudline Rally — main loop: arcade rally physics, laps, checkpoints,
// rival AI, rain and spray. Shot mode freezes a scripted frame; live mode
// is a playable 3-lap forest stage with tyre and surface grip.
(function (global) {
  'use strict';
  var CFG = global.MUDLINE_CONFIG;
  var TRACK = global.MUDLINE_TRACK;
  var RENDER = global.MUDLINE_RENDER;
  var INPUT = global.MUDLINE_INPUT;
  var SHOTS = global.MUDLINE_SHOTS;
  var AUDIO = global.MUDLINE_AUDIO;

  var state = null;
  var clock = { last: 0 };

  function freshState() {
    return {
      shotKey: '', lap: 1, u: 0.0, lat: 0, kmh: 0, pos: 4,
      time: 0, best: 0, cp: 0, cpPassed: [], finished: false,
      countdown: 3.2, phase: 'countdown', paused: false,
      surface: 'ASPHALT', note: 'RIGHT 2', yaw: 0,
      rivals: CFG.rivals.map(function (r, i) {
        return { u: 0.004 + i * 0.003, lat: -3 + i * 2.2, kmh: 0, pace: r.pace };
      })
    };
  }

  function fmtTime(sec) {
    var m = Math.floor(sec / 60), s = sec - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
  }

  function applyShotState() {
    var shot = SHOTS.shotState();
    state.shotKey = shot.shotKey;
    state.lap = shot.lap; state.u = shot.u; state.lat = shot.lat;
    state.kmh = shot.kmh; state.pos = shot.pos;
    state.surface = shot.surface; state.note = shot.note;
    state.cp = shot.cp; state.phase = 'race'; state.countdown = 0;
    state.time = parseTime(shot.time); state.best = parseTime(shot.best);
    state.rivals = shot.rivals.map(function (r, i) {
      return { u: r.u, lat: r.lat, kmh: r.kmh, pace: CFG.rivals[i].pace };
    });
    if (shot.shotKey === 'finish') {
      state.phase = 'finish';
      showBanner('FINAL LAP', 'FINISH 60 m · FLAT OUT');
    }
    if (shot.shotKey === 'end') {
      state.phase = 'done';
      state.finished = true;
      document.getElementById('results').style.display = 'block';
      document.getElementById('hint').style.display = 'none';
    }
  }

  function parseTime(str) {
    var parts = str.split(':');
    return parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
  }

  function showBanner(big, small) {
    var b = document.getElementById('banner');
    document.getElementById('banner-big').textContent = big;
    document.getElementById('banner-small').textContent = small;
    b.style.display = 'block';
  }

  function tyreFactor(surfaceName) {
    var t = CFG.tyres[CFG.chosenTyres];
    if (surfaceName === 'MUD') return t.mud;
    if (surfaceName === 'GRAVEL') return t.gravel;
    return t.asphalt;
  }

  function step(dt) {
    var input = INPUT.read();
    if (input.pause) state.paused = !state.paused;
    if (input.restart && state.phase === 'done') { state = freshState(); return; }
    if (state.paused || state.phase === 'done') { INPUT.endFrame(); return; }

    if (state.phase === 'countdown') {
      state.countdown -= dt;
      var cd = document.getElementById('countdown');
      cd.style.display = 'block';
      var n = Math.ceil(state.countdown);
      cd.textContent = state.countdown > 0.2 ? String(Math.max(1, n)) : 'GO!';
      if (state.countdown <= -0.6) {
        state.phase = 'race';
        cd.style.display = 'none';
      }
      INPUT.endFrame();
      return;
    }

    var sv = TRACK.surfaceAt(state.u);
    var grip = sv.grip * tyreFactor(sv.name);
    if (sv.name === 'MUD') grip *= CFG.rainMudPenalty;
    if (sv.name === 'GRAVEL') grip *= CFG.rainGravelPenalty;
    state.surface = sv.name;

    // Player physics: throttle, brake, steering, off-track drag.
    var topMs = sv.topKmh * grip / 3.6;
    if (input.throttle) state.kmh += sv.accel * grip * dt * 3.6;
    else state.kmh -= 6 * dt * 3.6;
    if (input.brake) state.kmh -= 42 * dt * 3.6;
    if (input.handbrake) state.kmh -= 18 * dt * 3.6;
    if (Math.abs(state.lat) > CFG.trackHalfWidth - 0.6) state.kmh -= 26 * dt * 3.6;
    state.kmh = Math.max(0, Math.min(state.kmh, Math.max(60, topMs * 3.6)));
    var steerAuthority = 0.9 * (0.35 + 0.65 * Math.min(1, state.kmh / 120));
    state.lat += input.steer * steerAuthority * (state.kmh / 3.6) * dt * 0.22;
    state.lat = Math.max(-CFG.trackHalfWidth - 2.5, Math.min(CFG.trackHalfWidth + 2.5, state.lat));
    state.yaw = input.steer * -0.12 + (input.handbrake ? input.steer * -0.25 : 0);
    state.u = (state.u + (state.kmh / 3.6) * dt / TRACK.totalLen) % 1;

    // Lap + checkpoint bookkeeping.
    var totalCp = state.lap * CFG.checkpointsPerLap;
    var passed = Math.floor(state.u * CFG.checkpointsPerLap) + (state.lap - 1) * CFG.checkpointsPerLap;
    if (state.u < 0.02 && state.kmh > 30 && state.lap < CFG.laps && state.time > 5) {
      // crossed the line: new lap (guarded by time so the start is not a lap)
    }
    state.cp = Math.min(18, passed);
    state.time += dt;

    // Rivals: follow the spline at their pace, wobbling across the lane.
    for (var i = 0; i < state.rivals.length; i++) {
      var r = state.rivals[i];
      var rsv = TRACK.surfaceAt(r.u);
      var rTop = rsv.topKmh * r.pace / 3.6;
      var target = Math.min(rTop, (state.kmh / 3.6) * 0.98 + 2);
      r.kmh += (target * 3.6 - r.kmh) * Math.min(1, dt * 0.8);
      r.u = (r.u + (r.kmh / 3.6) * dt / TRACK.totalLen) % 1;
      r.lat = Math.sin(state.time * 0.7 + i * 2.1) * 2.4;
    }

    // Position from progress: count rivals ahead of the player.
    var ahead = 0;
    for (var k = 0; k < state.rivals.length; k++) {
      var rel = (state.rivals[k].u - state.u + 1) % 1;
      if (rel > 0 && rel < 0.5) ahead++;
    }
    state.pos = ahead + 1;

    // Pacenote: the next call ahead of the player.
    var pn = TRACK.pacenoteAt(state.u);
    state.note = pn.note;

    // Finish: after lap 3 the line ends the stage.
    if (state.lap === CFG.laps && state.u > 0.995 && !state.finished) {
      state.finished = true;
      state.phase = 'done';
      showBanner('FINISH', 'STAGE COMPLETE');
      setTimeout(function () {
        document.getElementById('results').style.display = 'block';
        document.getElementById('banner').style.display = 'none';
      }, 1200);
    }
    // Lap counting on line cross (u wrapped past 0 while racing).
    if (state._prevU !== undefined && state.u < state._prevU - 0.5 && state.phase === 'race' && state.time > 10) {
      if (state.lap < CFG.laps) {
        state.lap++;
        if (state.lap === CFG.laps) showBanner('FINAL LAP', 'FINISH AHEAD · FLAT OUT');
      }
    }
    state._prevU = state.u;

    var skidding = input.handbrake && state.kmh > 60;
    AUDIO.update(state.kmh, skidding, state.phase === 'race');
    INPUT.endFrame();
  }

  function present(dt, time) {
    // Place meshes.
    RENDER.placeCar(RENDER.playerMesh, state.u, state.lat, state.yaw);
    for (var i = 0; i < state.rivals.length; i++) {
      var r = state.rivals[i];
      RENDER.placeCar(RENDER.rivalMeshes[i], r.u, r.lat, 0);
    }
    RENDER.updateCamera(state.u, state.lat, state.kmh, dt);
    RENDER.updateSpray(state.u, state.lat, state.kmh, state.surface, dt, time);
    RENDER.setHUD({
      lap: state.lap, u: state.u, kmh: state.kmh, pos: state.pos,
      surface: state.surface, note: state.note, cp: state.cp,
      time: fmtTime(state.time), best: fmtTime(state.best || 58.10),
      shotKey: state.shotKey || 'cover'
    });
    RENDER.render();
  }

  function boot() {
    RENDER.init();
    state = freshState();
    var shotMode = SHOTS.isShot();
    if (shotMode) {
      applyShotState();
      // Fixed deterministic warm-up: 90 steps of spray/rain settling.
      for (var s = 0; s < 90; s++) {
        RENDER.placeCar(RENDER.playerMesh, state.u, state.lat, 0);
        for (var i = 0; i < state.rivals.length; i++) {
          RENDER.placeCar(RENDER.rivalMeshes[i], state.rivals[i].u, state.rivals[i].lat, 0);
        }
        RENDER.updateCamera(state.u, state.lat, state.kmh, 1 / 60);
        RENDER.updateSpray(state.u, state.lat, state.kmh, state.surface, 1 / 60, s / 60);
      }
      present(1 / 60, 1.5);
      // Debug readout for headless verification (title is dumpable).
      try {
        var cam = RENDER.debugCamera();
        document.title = 'DBG cam=' + cam.pos.map(function (v) { return v.toFixed(1); }).join(',') +
          ' look=' + cam.look.map(function (v) { return v.toFixed(1); }).join(',') +
          ' kids=' + cam.kids + ' u=' + state.u.toFixed(3);
      } catch (err) { document.title = 'DBG_ERR ' + err.message; }
      // Keep presenting every frame (state frozen): a single synchronous
      // render inside the load handler never reaches the compositor in
      // headless screenshots, so the frame must be re-painted by rAF.
      clock.last = performance.now();
      (function shotLoop(now) {
        requestAnimationFrame(shotLoop);
        var dt = Math.min(0.05, (now - clock.last) / 1000);
        clock.last = now;
        present(dt, now / 1000);
      })(clock.last);
      return;
    }
    clock.last = performance.now();
    (function loop(now) {
      requestAnimationFrame(loop);
      var dt = Math.min(0.05, (now - clock.last) / 1000);
      clock.last = now;
      step(dt);
      present(dt, now / 1000);
    })(clock.last);
  }

  window.addEventListener('load', boot);
  if (document.readyState === 'complete') boot();
})(typeof window !== 'undefined' ? window : globalThis);
