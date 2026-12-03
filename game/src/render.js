// render.js — three.js scene, chase camera, rain, minimap and the HUD.
// The HUD is DOM (crisp at any size); the world is three.js low-poly forest.
(function (global) {
  "use strict";
  var C = global.MudConfig;
  var T = global.MudTrack;
  var Car = global.MudCar;

  var renderer, scene, camera, curve, trackLength;
  var playerCar, rivalCars = [], rivalTags = [], spray, rain, rainPos;
  var camPos = null, camLook = null;
  var minimapCache = null;

  function el(id) { return document.getElementById(id); }

  function initScene(seed) {
    var canvas = el("game-canvas");
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8fa3b0);
    scene.fog = new THREE.Fog(0x8fa3b0, 60, 320);
    camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 900);
    var hemi = new THREE.HemisphereLight(0xcfd8de, 0x3d4a2f, 1.05);
    scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff0d0, 1.1);
    sun.position.set(80, 140, 40);
    scene.add(sun);
    curve = T.buildCurve();
    trackLength = curve.getLength();
    scene.add(T.buildRoad(curve, trackLength));
    scene.add(T.buildEdgeLines(curve));
    T.buildGantries(curve, scene);
    T.buildBrakeBoards(curve, scene);
    T.scatterForest(curve, scene, seed);
    // Rain: points in a box that follows the camera.
    var N = C.rainDrops;
    rainPos = new Float32Array(N * 3);
    var rng = global.MudRng.mulberry32(global.MudRng.hashSeed("mudline-rain-" + seed));
    for (var i = 0; i < N; i++) {
      rainPos[i * 3] = (rng() - 0.5) * 120;
      rainPos[i * 3 + 1] = rng() * 40;
      rainPos[i * 3 + 2] = (rng() - 0.5) * 120;
    }
    var rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
    rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xcfe0ea, size: 0.28, transparent: true, opacity: 0.65 }));
    rain.frustumCulled = false;
    scene.add(rain);
    // Cars.
    playerCar = Car.buildCar(C.playerColor, { mud: 0.9, number: 7 });
    scene.add(playerCar);
    spray = Car.buildSpray(70, seed);
    playerCar.add(spray);
    rivalCars = [];
    rivalTags = [];
    C.rivals.forEach(function (r, i) {
      var c = Car.buildCar(r.color, { mud: 0.4 + i * 0.2, number: i + 2 });
      rivalTags.push(Car.addNameTag(c, r.name, r.color));
      scene.add(c);
      rivalCars.push(c);
    });
    camPos = new THREE.Vector3(0, 8, -14);
    camLook = new THREE.Vector3(0, 1, 0);
    window.addEventListener("resize", function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
    buildMinimapCache();
    return { curve: curve, trackLength: trackLength };
  }

  // Place a car mesh at distance s along the lap with a lateral offset.
  function placeCar(car, s, lateral, extraYaw) {
    var u = (((s % trackLength) + trackLength) % trackLength) / trackLength;
    var p = curve.getPointAt(u);
    var tan = curve.getTangentAt(u).normalize();
    var side = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
    var pos = p.clone().addScaledVector(side, lateral);
    pos.y = p.y + 0.05;
    car.position.copy(pos);
    var yaw = Math.atan2(tan.x, tan.z) + (extraYaw || 0);
    car.rotation.set(0, yaw, 0);
    return { point: p, tangent: tan };
  }

  function updateCamera(state, snap) {
    var u = (((state.lapDist % trackLength) + trackLength) % trackLength) / trackLength;
    var p = curve.getPointAt(u);
    var tan = curve.getTangentAt(u).normalize();
    var side = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
    var back = p.clone().addScaledVector(tan, -11.5).addScaledVector(side, -state.lateral * 0.45);
    back.y = p.y + 4.6;
    var look = p.clone().addScaledVector(tan, 16).addScaledVector(side, state.lateral * 0.5);
    look.y = p.y + 1.4;
    if (snap) { camPos.copy(back); camLook.copy(look); }
    else {
      camPos.lerp(back, 0.12);
      camLook.lerp(look, 0.18);
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    // Speed feel: wider FOV when fast.
    var targetFov = 62 + Math.min(14, state.speedKmh / 16);
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov += (targetFov - camera.fov) * 0.1;
      camera.updateProjectionMatrix();
    }
    // Rain follows the camera.
    if (rain) {
      rain.position.set(camera.position.x, 0, camera.position.z);
      var arr = rain.geometry.attributes.position.array;
      for (var i = 0; i < C.rainDrops; i++) {
        arr[i * 3 + 1] -= 0.35;
        if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 40;
      }
      rain.geometry.attributes.position.needsUpdate = true;
    }
  }

  function buildMinimapCache() {
    var pts = [];
    for (var i = 0; i < 160; i++) {
      var p = curve.getPointAt(i / 160);
      pts.push({ x: p.x, z: p.z });
    }
    var xs = pts.map(function (q) { return q.x; });
    var zs = pts.map(function (q) { return q.z; });
    minimapCache = {
      pts: pts,
      minX: Math.min.apply(null, xs), maxX: Math.max.apply(null, xs),
      minZ: Math.min.apply(null, zs), maxZ: Math.max.apply(null, zs)
    };
  }

  function drawMinimap(state) {
    var cv = el("minimap");
    if (!cv || !minimapCache) return;
    var ctx = cv.getContext("2d");
    var W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "rgba(8,12,8,0.72)";
    ctx.fillRect(0, 0, W, H);
    var pad = 10;
    var sx = (W - pad * 2) / (minimapCache.maxX - minimapCache.minX);
    var sz = (H - pad * 2) / (minimapCache.maxZ - minimapCache.minZ);
    var s = Math.min(sx, sz);
    function X(x) { return pad + (x - minimapCache.minX) * s + (W - pad * 2 - (minimapCache.maxX - minimapCache.minX) * s) / 2; }
    function Z(z) { return pad + (z - minimapCache.minZ) * s + (H - pad * 2 - (minimapCache.maxZ - minimapCache.minZ) * s) / 2; }
    ctx.strokeStyle = "#e8e4d2";
    ctx.lineWidth = 3;
    ctx.beginPath();
    minimapCache.pts.forEach(function (q, i) { if (i === 0) ctx.moveTo(X(q.x), Z(q.z)); else ctx.lineTo(X(q.x), Z(q.z)); });
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = "#f2c200";
    ctx.lineWidth = 2;
    ctx.beginPath();
    var fp = curve.getPointAt(0);
    ctx.arc(X(fp.x), Z(fp.z), 4, 0, Math.PI * 2);
    ctx.stroke();
    function dot(progress, color, r) {
      var u = (((progress % 1) + 1) % 1);
      var p = curve.getPointAt(u);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(X(p.x), Z(p.z), r, 0, Math.PI * 2);
      ctx.fill();
    }
    state.rivals.forEach(function (r) { dot(r.progress, "#" + ("000000" + r.color.toString(16)).slice(-6), 3.5); });
    dot(state.progress, "#f2c200", 5);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    var pp = curve.getPointAt((((state.progress % 1) + 1) % 1));
    ctx.arc(X(pp.x), Z(pp.z), 6.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  function fmtTime(ms) {
    if (ms == null) return "--:--.-";
    var t = Math.max(0, ms) / 1000;
    var m = Math.floor(t / 60);
    var s = t - m * 60;
    return m + ":" + (s < 10 ? "0" : "") + s.toFixed(2);
  }
  function fmtGap(gap) {
    if (gap <= 0.001) return "LEADER";
    return "+" + gap.toFixed(1) + "s";
  }

  // Push the whole race state into the DOM HUD. Called every frame and in shots.
  function updateHUD(state) {
    var lapEl = el("hud-lap");
    if (lapEl) lapEl.textContent = "STAGE 1/1 · LAP " + state.lap + "/" + C.laps;
    var cp = el("hud-checkpoint");
    if (cp) cp.textContent = "CHECKPOINT " + state.checkpoint + "/" + (C.laps * C.checkpointsPerLap);
    var tm = el("hud-time");
    if (tm) tm.textContent = "TIME " + fmtTime(state.timeMs);
    var bs = el("hud-best");
    if (bs) bs.textContent = "BEST " + fmtTime(state.bestMs);
    var pn = el("hud-pacenote-text");
    if (pn) pn.textContent = (state.pacenote.dir < 0 ? "◀ " : state.pacenote.dir > 0 ? "▶ " : "") + state.pacenote.text;
    var br = el("hud-brake");
    if (br) br.style.visibility = state.brakeWarning ? "visible" : "hidden";
    var ps = el("hud-pos");
    if (ps) ps.textContent = "POS " + state.pos + "/" + (C.rivals.length + 1);
    var sf = el("hud-surface");
    if (sf) sf.textContent = "SURFACE " + state.surface.name;
    var ty = el("hud-tyres");
    if (ty) ty.textContent = "TYRES " + state.tyre;
    var gr = el("hud-grip-fill");
    if (gr) gr.style.width = Math.round(state.surface.grip * 100) + "%";
    var sp = el("hud-speed-num");
    if (sp) sp.textContent = Math.round(state.speedKmh);
    var dr = el("hud-drift");
    if (dr) dr.textContent = state.drift > 1.01 ? "DRIFT x" + state.drift.toFixed(1) : (state.surface.name === "MUD" ? "MUD SPRAY" : "");
    var list = el("hud-order-list");
    if (list) {
      var html = "";
      state.order.forEach(function (o) {
        html += '<div class="order-row' + (o.isPlayer ? " you" : "") + '"><span class="order-pos">' + o.pos + '</span>' +
          '<span class="order-name">' + o.name + '</span><span class="order-gap">' + fmtGap(o.gap) + '</span></div>';
      });
      list.innerHTML = html;
    }
    var fin = el("hud-final");
    if (fin) fin.style.visibility = state.lap === C.laps && state.finalLap ? "visible" : "hidden";
    drawMinimap(state);
  }

  function setRivalTagsVisible(v) {
    rivalTags.forEach(function (t) { t.visible = v; });
  }

  function showOverlay(id, show) {
    var o = el(id);
    if (o) o.style.display = show ? "flex" : "none";
  }

  function render() {
    if (renderer && scene && camera) renderer.render(scene, camera);
  }

  global.MudRender = {
    initScene: initScene, placeCar: placeCar, updateCamera: updateCamera,
    updateHUD: updateHUD, render: render, showOverlay: showOverlay,
    getTrackLength: function () { return trackLength; },
    getPlayerCar: function () { return playerCar; },
    getRivalCars: function () { return rivalCars; },
    setRivalTagsVisible: setRivalTagsVisible,
    getSpray: function () { return spray; },
    fmtTime: fmtTime
  };
})(window);
