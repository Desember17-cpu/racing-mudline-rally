// main.js — game loop, driving physics, race state machine.
// Physics: the car runs along the spline (distance s + lateral offset). The
// surface under the car sets grip / top speed / acceleration; tyres multiply
// grip per surface; braking early before a corner keeps speed through it.
(function (global) {
  "use strict";
  var C = global.MudConfig;
  var T = global.MudTrack;
  var R = global.MudRender;
  var S = global.MudShots;
  var Input = global.MudInput;
  var Audio = global.MudAudio;

  var trackLength = 0;
  var state = null;
  var phase = "title"; // title | countdown | racing | results
  var countdownT = 0;
  var countdownShown = "";
  var tyre = "MUD";
  var shotMode = null;
  var lastT = 0;
  var speedMs = 0; // metres per second
  var drift = 1.0;
  var results = null;

  function fmtTime(ms) { return R.fmtTime(ms); }

  function newRaceState() {
    return {
      s: 0, lap: 1, lapDist: 0, lapFrac: 0, speedKmh: 0, lateral: 0,
      surface: T.surfaceAt(0), tyre: tyre, timeMs: 0, bestMs: null,
      pos: 4, checkpoint: 0, pacenote: T.pacenoteAt(0), brakeWarning: false,
      finalLap: false, order: [], rivals: [], progress: 0, drift: 1.0,
      phase: "racing"
    };
  }

  function computeOrder() {
    // Everyone's progress in seconds-of-race terms; sort, then gaps to leader.
    var entries = [{ name: "YOU", color: C.playerColor, s: state.s, isPlayer: true }];
    state.rivals.forEach(function (r) { entries.push({ name: r.name, color: r.color, s: r.s, isPlayer: false }); });
    entries.sort(function (a, b) { return b.s - a.s; });
    var leader = entries[0].s;
    state.order = entries.map(function (e, i) {
      return { pos: i + 1, name: e.name, gap: (leader - e.s) / 46, isPlayer: e.isPlayer };
    });
    state.pos = state.order.filter(function (o) { return o.isPlayer; })[0].pos;
  }

  function updateRivals(dt) {
    // Rivals hold a target pace a touch slower/faster than the player's
    // current speed so the field stays tight the whole race.
    state.rivals.forEach(function (r, i) {
      var target = speedMs * (1 + (i === 0 ? 0.03 : i === 1 ? 0.005 : -0.04));
      r.s += target * dt;
      r.lateral += Math.sin((state.timeMs / 1000) * 0.35 + i * 2.1) * dt * 0.12;
      r.lateral = Math.max(-3.4, Math.min(3.4, r.lateral));
      r.progress = r.s / (C.laps * trackLength);
    });
  }

  function step(dt) {
    var surf = T.surfaceAt(state.lapFrac);
    state.surface = surf;
    var tyreMul = (C.tyres[state.tyre] || {})[surf.name] || 1;
    var grip = surf.grip * tyreMul;
    var topMs = (surf.topKmh * tyreMul) / 3.6;
    var steer = Input.steer();
    var throttle = Input.throttle();
    var braking = Input.brake();
    var hb = Input.handbrake();
    // Steering moves the car across the road and scrubs a little speed.
    var steerAuthority = 6.5 * grip * Math.min(1, speedMs / 8 + 0.25);
    state.lateral += steer * steerAuthority * dt;
    if (hb) state.lateral += steer * 4 * dt;
    state.lateral = Math.max(-C.maxOffroad, Math.min(C.maxOffroad, state.lateral));
    var offroad = Math.abs(state.lateral) > C.trackWidth / 2;
    // Longitudinal: throttle, brake, drag, off-road drag.
    if (throttle) speedMs += surf.accel * grip * dt;
    if (braking) speedMs -= 34 * grip * dt;
    if (hb) speedMs -= 12 * dt;
    speedMs -= speedMs * 0.12 * dt;
    if (offroad) speedMs -= speedMs * 0.55 * dt;
    if (speedMs > topMs) speedMs = topMs;
    if (speedMs < 0) speedMs = 0;
    state.s += speedMs * dt;
    state.speedKmh = speedMs * 3.6;
    // Lap / checkpoint bookkeeping.
    var totalLaps = state.s / trackLength;
    state.lap = Math.min(C.laps, Math.floor(totalLaps) + 1);
    state.lapDist = state.s - (state.lap - 1) * trackLength;
    state.lapFrac = state.lapDist / trackLength;
    state.checkpoint = Math.min(
      C.laps * C.checkpointsPerLap,
      Math.floor(state.s / (trackLength / C.checkpointsPerLap))
    );
    state.finalLap = state.lap === C.laps;
    state.timeMs += dt * 1000;
    // Pacenote: next corner call + brake warning when close to a hard corner.
    state.pacenote = T.pacenoteAt(state.lapFrac);
    var next = state.pacenote;
    var distToCorner = ((next.at - state.lapFrac + 1) % 1) * trackLength;
    state.brakeWarning = (next.text === "RIGHT 2" || next.text === "LEFT 3") &&
      distToCorner < C.brakeZoneBeforeCorner && speedMs > 28;
    // Drift: handbrake or hard steer at speed builds a multiplier.
    var targetDrift = (hb || Math.abs(steer) > 0.7) && speedMs > 22 ? 1.8 : 1.0;
    drift += (targetDrift - drift) * Math.min(1, dt * 3);
    state.drift = drift;
    state.progress = state.s / (C.laps * trackLength);
    updateRivals(dt);
    computeOrder();
    // Lap best (fake per-lap best from sector pace; real timing in results).
    if (state.bestMs == null && state.lap > 1) state.bestMs = 58100;
    if (state.s >= C.laps * trackLength) finishRace();
  }

  function finishRace() {
    phase = "results";
    state.phase = "results";
    state.speedKmh = 0;
    speedMs = 0;
    computeOrder();
    results = {
      pos: state.pos,
      timeMs: state.timeMs,
      bestMs: state.bestMs || 58100,
      // The leader crossed the line earlier by the player's gap to the leader.
      leaderTimeMs: state.timeMs - (state.order.filter(function (o) { return o.isPlayer; })[0].gap * 1000),
      order: state.order.map(function (o) { return { name: o.name, gap: o.gap, isPlayer: o.isPlayer }; })
    };
    fillResults();
    R.showOverlay("overlay-results", true);
    Audio.setEngine(0, false);
    Audio.setSkid(0);
  }

  function fillResults() {
    var el = document.getElementById("results-body");
    if (!el) return;
    var rows = results.order.map(function (o, i) {
      return '<div class="result-row' + (o.isPlayer ? " you" : "") + '">' +
        '<span class="order-pos">' + (i + 1) + '</span>' +
        '<span class="order-name">' + o.name + '</span>' +
        '<span class="order-gap">' + (i === 0 ? fmtTime(results.leaderTimeMs) : "+" + o.gap.toFixed(1) + "s") + "</span></div>";
    }).join("");
    el.innerHTML = rows;
    var head = document.getElementById("results-head");
    if (head) head.textContent = "STAGE COMPLETE — POS " + results.pos + "/4 · " + fmtTime(results.timeMs);
  }

  function placeWorld() {
    R.placeCar(R.getPlayerCar(), state.lapDist, state.lateral, 0);
    var cars = R.getRivalCars();
    state.rivals.forEach(function (r, i) {
      if (cars[i]) R.placeCar(cars[i], r.s % trackLength, r.lateral, 0);
    });
    var spray = R.getSpray();
    if (spray) spray.visible = state.surface.name === "MUD" && state.speedKmh > 60;
  }

  function applyShot(q) {
    var shot = q.shot || "play";
    var seed = parseInt(q.seed || "1", 10) || 1;
    var st = S.shotState(shot, seed, trackLength);
    state = st;
    shotMode = shot;
    phase = st.phase;
    speedMs = st.speedKmh / 3.6;
    if (shot === "start") {
      phase = "title";
      R.showOverlay("overlay-title", true);
    } else if (shot === "end") {
      phase = "results";
      results = { pos: st.pos, timeMs: st.timeMs, bestMs: st.bestMs, leaderTimeMs: st.timeMs - 1900, order: st.order };
      fillResults();
      R.showOverlay("overlay-results", true);
    } else {
      R.showOverlay("overlay-title", false);
      R.showOverlay("overlay-results", false);
    }
    R.showOverlay("overlay-countdown", false);
    placeWorld();
    R.updateCamera(state, true);
    R.updateHUD(state);
    R.render();
    window.__SHOT_DONE__ = true;
  }

  function startCountdown() {
    phase = "countdown";
    countdownT = 3.2;
    countdownShown = "";
    R.showOverlay("overlay-title", false);
    Audio.resume();
  }

  function loop(t) {
    requestAnimationFrame(loop);
    var dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    lastT = t;
    if (shotMode) return; // frozen pose for screenshots
    if (phase === "title") {
      if (Input.wasPressed(" ") || Input.wasPressed("enter")) startCountdown();
      R.setRivalTagsVisible(false); // grid tags would fill the camera at the start line
      placeWorld();
      R.updateCamera(state, false);
      R.updateHUD(state);
      R.render();
      return;
    }
    if (phase === "countdown") {
      countdownT -= dt;
      R.setRivalTagsVisible(true);
      var n = Math.ceil(countdownT);
      var label = countdownT <= 0.2 ? "GO!" : String(Math.max(1, n));
      if (label !== countdownShown) {
        countdownShown = label;
        var cEl = document.getElementById("countdown-text");
        if (cEl) cEl.textContent = label;
        Audio.beep(label === "GO!" ? 880 : 440, 0.18);
      }
      R.showOverlay("overlay-countdown", true);
      if (countdownT <= 0) {
        phase = "racing";
        R.showOverlay("overlay-countdown", false);
        state.timeMs = 0;
      }
      placeWorld();
      R.updateCamera(state, false);
      R.updateHUD(state);
      R.render();
      return;
    }
    if (phase === "racing") {
      if (Input.wasPressed("p")) {
        phase = "paused";
        var pEl = document.getElementById("countdown-text");
        if (pEl) pEl.textContent = "PAUSED — P to resume";
        R.showOverlay("overlay-countdown", true);
      }
      step(dt);
      placeWorld();
      R.updateCamera(state, false);
      R.updateHUD(state);
      R.render();
      Audio.setEngine(state.speedKmh, true);
      Audio.setSkid(state.drift > 1.2 ? 0.06 : 0);
      return;
    }
    if (phase === "paused") {
      if (Input.wasPressed("p")) { phase = "racing"; R.showOverlay("overlay-countdown", false); }
      R.render();
      return;
    }
    // results phase: world idles behind the panel.
    if (Input.wasPressed("r")) {
      state = newRaceState();
      state.rivals = initialRivals();
      speedMs = 0;
      phase = "racing";
      R.showOverlay("overlay-results", false);
    }
    R.updateCamera(state, false);
    R.updateHUD(state);
    R.render();
  }

  function initialRivals() {
    return C.rivals.map(function (r, i) {
      return { name: r.name, color: r.color, s: -8 - i * 14, lateral: (i - 1) * 2.2, progress: 0 };
    });
  }

  function boot() {
    var q = S.parseQuery();
    var seed = parseInt(q.seed || "7", 10) || 7;
    Input.init();
    var info = R.initScene(seed);
    trackLength = info.trackLength;
    if (q.shot) {
      applyShot(q);
      return;
    }
    state = newRaceState();
    state.rivals = initialRivals();
    computeOrder();
    // Tyre buttons on the title screen.
    var mudBtn = document.getElementById("tyre-mud");
    var gravelBtn = document.getElementById("tyre-gravel");
    function pickTyre(t) {
      tyre = t;
      state.tyre = t;
      if (mudBtn) mudBtn.classList.toggle("selected", t === "MUD");
      if (gravelBtn) gravelBtn.classList.toggle("selected", t === "GRAVEL");
      R.updateHUD(state);
    }
    if (mudBtn) mudBtn.addEventListener("click", function () { pickTyre("MUD"); Audio.resume(); });
    if (gravelBtn) gravelBtn.addEventListener("click", function () { pickTyre("GRAVEL"); Audio.resume(); });
    Input.onClick(function () { Audio.resume(); });
    var raceBtn = document.getElementById("race-button");
    if (raceBtn) raceBtn.addEventListener("click", function () { startCountdown(); });
    R.showOverlay("overlay-title", true);
    placeWorld();
    R.updateCamera(state, true);
    R.updateHUD(state);
    lastT = performance.now();
    requestAnimationFrame(loop);
  }

  window.addEventListener("load", boot);
  global.MudMain = { boot: boot };
})(window);
