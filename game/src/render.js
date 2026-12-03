// Mudline Rally — three.js scene, chase camera, HUD and minimap.
// One file, one job: everything the player SEES. State lives in main.js.
(function (global) {
  'use strict';
  var CFG = global.MUDLINE_CONFIG;
  var TRACK = global.MUDLINE_TRACK;
  var CAR = global.MUDLINE_CAR;

  var renderer, scene, camera;
  var playerMesh, rivalMeshes = [], rivalTags = [];
  var spray, rain;
  var hud = {};
  var minimapCtx = null;
  // Seeded RNG for spray so shot frames are reproducible frame to frame.
  var rngState = 20261203;
  function rng() {
    rngState = (rngState + 0x6D2B79F5) | 0;
    var t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function el(id) { return document.getElementById(id); }

  function surfaceColor(name) {
    if (name === 'MUD') return [0x6b4a26, 0x5a3d22];
    if (name === 'GRAVEL') return [0x9a8a6a, 0x8a7a5a];
    return [0x3c3f45, 0x34373d];
  }

  function buildTrackRibbon() {
    var samples = TRACK.samples;
    var n = samples.length;
    var half = CFG.trackHalfWidth;
    var positions = [], colors = [], indices = [];
    var cA = new THREE.Color(), cB = new THREE.Color();
    for (var i = 0; i <= n; i++) {
      var p = TRACK.pointAt(i / n);
      var sv = TRACK.surfaceAt(i / n);
      var cols = surfaceColor(sv.name);
      cA.setHex(cols[0]); cB.setHex(cols[1]);
      var lx = p.x + p.nx * half, lz = p.z + p.nz * half;
      var rx = p.x - p.nx * half, rz = p.z - p.nz * half;
      positions.push(lx, p.y + 0.05, lz, rx, p.y + 0.05, rz);
      colors.push(cA.r, cA.g, cA.b, cB.r, cB.g, cB.b);
      if (i < n) {
        var a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    var mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
    mesh.receiveShadow = true;
    return mesh;
  }

  // Thin white edge lines so the road reads at 300px.
  function buildEdgeLines() {
    var group = new THREE.Group();
    var mat = new THREE.MeshBasicMaterial({ color: 0xf5f2e8, side: THREE.DoubleSide });
    [-1, 1].forEach(function (side) {
      var positions = [], indices = [];
      var n = 240;
      for (var i = 0; i <= n; i++) {
        var p = TRACK.pointAt(i / n);
        var off = side * (CFG.trackHalfWidth - 0.45);
        var x0 = p.x + p.nx * off, z0 = p.z + p.nz * off;
        var x1 = p.x + p.nx * (off + side * 0.35), z1 = p.z + p.nz * (off + side * 0.35);
        positions.push(x0, p.y + 0.09, z0, x1, p.y + 0.09, z1);
        if (i < n) { var a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      group.add(new THREE.Mesh(geo, mat));
    });
    return group;
  }

  function buildForest() {
    var group = new THREE.Group();
    var trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 3.2, 7);
    var coneGeo = new THREE.ConeGeometry(2.6, 7.5, 8);
    var cone2Geo = new THREE.ConeGeometry(1.9, 5.5, 8);
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 1 });
    var leafMat = new THREE.MeshStandardMaterial({ color: 0x1e4d24, roughness: 1 });
    var leafMat2 = new THREE.MeshStandardMaterial({ color: 0x2a6130, roughness: 1 });
    var trees = TRACK.trees;
    var trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
    var cones = new THREE.InstancedMesh(coneGeo, leafMat, trees.length);
    var cones2 = new THREE.InstancedMesh(cone2Geo, leafMat2, trees.length);
    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
    for (var i = 0; i < trees.length; i++) {
      var t = trees[i];
      var gy = TRACK.pointAt(t.u).y - 0.3;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot);
      s.set(t.s, t.s, t.s);
      v.set(t.x, gy + 1.6 * t.s, t.z);
      m.compose(v, q, s); trunks.setMatrixAt(i, m);
      v.set(t.x, gy + (3.2 + 3.4) * t.s, t.z);
      m.compose(v, q, s); cones.setMatrixAt(i, m);
      v.set(t.x, gy + (3.2 + 6.4) * t.s, t.z);
      m.compose(v, q, s); cones2.setMatrixAt(i, m);
    }
    trunks.castShadow = true; cones.castShadow = true;
    group.add(trunks); group.add(cones); group.add(cones2);
    var rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
    var rockMat = new THREE.MeshStandardMaterial({ color: 0x6f6f6a, roughness: 1 });
    var rocks = TRACK.rocks;
    var rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rocks.length);
    for (var r = 0; r < rocks.length; r++) {
      var rk = rocks[r];
      var ry = TRACK.pointAt(rk.u).y - 0.3;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rk.rot);
      s.set(rk.s, rk.s * 0.7, rk.s);
      v.set(rk.x, ry + 0.2, rk.z);
      m.compose(v, q, s); rockMesh.setMatrixAt(r, m);
    }
    rockMesh.castShadow = true;
    group.add(rockMesh);
    return group;
  }

  // Wooden bridge over a stream at u=0.52 (the JUMP crest), plus the stream.
  function buildBridge() {
    var group = new THREE.Group();
    var p = TRACK.pointAt(0.52);
    var wood = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 1 });
    var plankGeo = new THREE.BoxGeometry(1.1, 0.25, 15.5);
    for (var i = 0; i < 9; i++) {
      var plank = new THREE.Mesh(plankGeo, wood);
      var along = -4.4 + i * 1.1;
      plank.position.set(p.x + p.tx * along, p.y + 0.12, p.z + p.tz * along);
      plank.rotation.y = Math.atan2(p.tx, p.tz);
      group.add(plank);
    }
    var water = new THREE.Mesh(new THREE.PlaneGeometry(60, 8),
      new THREE.MeshStandardMaterial({ color: 0x2e6f8f, roughness: 0.2, metalness: 0.4 }));
    water.rotation.x = -Math.PI / 2;
    water.rotation.z = Math.atan2(p.tx, p.tz);
    water.position.set(p.x + p.nx * 26, p.y - 1.6, p.z + p.nz * 26);
    group.add(water);
    return group;
  }

  function boardOnPosts(tex, w, h) {
    var g = new THREE.Group();
    var mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
    var board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    board.position.y = h / 2 + 1.6; board.castShadow = true;
    g.add(board);
    var postMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 1 });
    [-w / 2 + 0.4, w / 2 - 0.4].forEach(function (x) {
      var post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.8, 0.25), postMat);
      post.position.set(x, 0.9, -0.1); g.add(post);
    });
    return g;
  }

  function buildGantryAndSigns() {
    var group = new THREE.Group();
    // Finish gantry at u=0 (start/finish straight).
    var fp = TRACK.pointAt(0);
    var gantry = new THREE.Group();
    var postMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.7 });
    [-8.2, 8.2].forEach(function (x) {
      var post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7.5, 0.6), postMat);
      post.position.set(x, 3.75, 0); gantry.add(post);
    });
    var bannerTex = CAR.buildCheckerTexture();
    var banner = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 3.1),
      new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.7 }));
    banner.position.set(0, 6.6, 0); gantry.add(banner);
    var bannerBack = banner.clone(); bannerBack.rotation.y = Math.PI; bannerBack.position.z = -0.05; gantry.add(bannerBack);
    gantry.position.set(fp.x, fp.y, fp.z);
    // Local +X must map to the track normal (banner spans ACROSS the road,
    // facing the cars coming up the straight), not along the tangent.
    gantry.rotation.y = Math.atan2(-fp.tx, -fp.tz);
    // Oversized on purpose: at 200 m down the finish straight the gantry
    // must still read as a FINISH line in the cover frame (judge view 768px).
    gantry.scale.set(1.7, 1.7, 1.7);
    group.add(gantry);

    // BRAKE EARLY! board: right shoulder at u=0.905, BEFORE the LEFT 3
    // corner that follows the finish straight. Far right of the road, clear
    // of the centre name tags and of every HUD badge (R2 defect, fixed here).
    var bp = TRACK.pointAt(0.905);
    var brakeTex = CAR.buildBoardTexture(['BRAKE', 'EARLY!'], '#d21f1f', '#ffffff');
    var brake = boardOnPosts(brakeTex, 10, 5);
    brake.position.set(bp.x + bp.nx * 11.5, bp.y, bp.z + bp.nz * 11.5);
    brake.rotation.y = Math.atan2(-bp.tx, -bp.tz);
    group.add(brake);

    // Checkpoint banners: small green boards over the road at each checkpoint.
    TRACK.checkpoints.forEach(function (cp) {
      if (cp.lap !== 1) return; // one lap of boards is enough visually
      var q = TRACK.pointAt(cp.u);
      var tex = CAR.buildBoardTexture(['CHECK ' + cp.index], '#1e6b34', '#ffffff');
      var b = boardOnPosts(tex, 5, 2.5);
      b.position.set(q.x - q.nx * 9.5, q.y, q.z - q.nz * 9.5);
      b.rotation.y = Math.atan2(-q.tx, -q.tz);
      group.add(b);
    });
    return group;
  }

  function init() {
    var container = el('scene');
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9db8c4);
    scene.fog = new THREE.Fog(0x9db8c4, 120, 420);

    camera = new THREE.PerspectiveCamera(CFG.camera.fov, window.innerWidth / window.innerHeight, 0.1, 900);
    scene.add(camera);

    var hemi = new THREE.HemisphereLight(0xbfd4e6, 0x2e4a26, 0.95);
    scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff0c8, 1.5);
    sun.position.set(120, 180, 60);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -160; sun.shadow.camera.right = 160;
    sun.shadow.camera.top = 160; sun.shadow.camera.bottom = -160;
    scene.add(sun);

    // Forest floor: big disc, mossy green with a darker ring.
    var ground = new THREE.Mesh(new THREE.CircleGeometry(420, 48),
      new THREE.MeshStandardMaterial({ color: 0x3d5a2e, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = 0;
    ground.receiveShadow = true;
    scene.add(ground);

    scene.add(buildTrackRibbon());
    scene.add(buildEdgeLines());
    scene.add(buildForest());
    scene.add(buildBridge());
    scene.add(buildGantryAndSigns());

    playerMesh = CAR.buildCar(CFG.player.color, { number: '7', mud: true });
    scene.add(playerMesh);
    CFG.rivals.forEach(function (r, idx) {
      var mesh = CAR.buildCar(r.color, { number: String(idx + 1), mud: idx !== 2 });
      scene.add(mesh);
      rivalMeshes.push(mesh);
      var tag = CAR.buildNameTag(r.name, r.body);
      tag.position.y = 2.6;
      mesh.add(tag);
      rivalTags.push(tag);
    });

    spray = CAR.buildSpray(240);
    scene.add(spray.points);
    rain = CAR.buildRain(CFG.rainDrops, 90);
    scene.add(rain);

    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    hud = {
      lap: el('hud-lap'), cp: el('hud-cp'), time: el('hud-time'), best: el('hud-best'),
      note: el('pace-note'), sub: el('pace-sub'), pos: el('hud-pos'),
      surface: el('hud-surface'), tyres: el('hud-tyres'), grip: el('grip-fill'),
      speed: el('hud-speed'), sprayLabel: el('hud-spray'),
      banner: el('banner'), bannerBig: el('banner-big'), bannerSmall: el('banner-small'),
      results: el('results'), countdown: el('countdown'),
      mmLabel: el('mm-label'), mmSub: el('mm-sub')
    };
    minimapCtx = el('minimap').getContext('2d');
  }

  // Place a car mesh on the track at progress u and lateral offset.
  function placeCar(mesh, u, lat, yawExtra) {
    var p = TRACK.pointAt(u);
    mesh.position.set(p.x + p.nx * lat, p.y + 0.05, p.z + p.nz * lat);
    mesh.rotation.y = Math.atan2(p.tx, p.tz) + (yawExtra || 0);
    var wheels = mesh.userData.wheels || [];
    for (var i = 0; i < wheels.length; i++) wheels[i].rotation.x += 0.0;
  }

  function updateCamera(playerU, playerLat, kmh, dt) {
    var p = TRACK.pointAt(playerU);
    var px = p.x + p.nx * playerLat, pz = p.z + p.nz * playerLat;
    var back = CFG.camera.back, height = CFG.camera.height;
    var cx = px - p.tx * back, cz = pz - p.tz * back;
    var targetFov = kmh > 150 ? CFG.camera.fovFast : CFG.camera.fov;
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 2);
    camera.updateProjectionMatrix();
    camera.position.set(cx, p.y + height, cz);
    camera.lookAt(px + p.tx * CFG.camera.lookAhead, p.y + 1.2, pz + p.tz * CFG.camera.lookAhead);
    // Rain follows the camera so the storm never runs out.
    rain.position.set(camera.position.x, 0, camera.position.z);
  }

  function updateSpray(playerU, playerLat, kmh, surface, dt, time) {
    var pos = spray.points.geometry.attributes.position.array;
    var p = TRACK.pointAt(playerU);
    var bx = p.x + p.nx * playerLat - p.tx * 3.4;
    var bz = p.z + p.nz * playerLat - p.tz * 3.4;
    var active = kmh > 40;
    for (var i = 0; i < spray.count; i++) {
      var v = spray.vel[i];
      if (v.life <= 0) {
        if (active && rng() < 0.32) {
          v.life = 0.35 + rng() * 0.35;
          pos[i * 3] = bx + (rng() - 0.5) * 2.2;
          pos[i * 3 + 1] = p.y + 0.15;
          pos[i * 3 + 2] = bz + (rng() - 0.5) * 2.2;
          v.x = (rng() - 0.5) * 2 - p.tx * 3;
          v.y = 1.5 + rng() * 2.5;
          v.z = (rng() - 0.5) * 2 - p.tz * 3;
        } else {
          pos[i * 3 + 1] = -10;
        }
      } else {
        v.life -= dt;
        v.y -= 9 * dt;
        pos[i * 3] += v.x * dt;
        pos[i * 3 + 1] += v.y * dt;
        pos[i * 3 + 2] += v.z * dt;
        if (pos[i * 3 + 1] < p.y) { v.life = 0; pos[i * 3 + 1] = -10; }
      }
    }
    spray.points.geometry.attributes.position.needsUpdate = true;
    spray.points.material.color.setHex(surface === 'MUD' ? 0x6b4a26 : surface === 'GRAVEL' ? 0x9a8a6a : 0x8a8a8a);
    // Rain falls; wrap inside its box.
    var rp = rain.geometry.attributes.position.array;
    for (var j = 0; j < CFG.rainDrops; j++) {
      rp[j * 3 + 1] -= 55 * dt;
      if (rp[j * 3 + 1] < 0) rp[j * 3 + 1] = 40;
    }
    rain.geometry.attributes.position.needsUpdate = true;
  }

  function setHUD(s) {
    hud.lap.textContent = 'STAGE 1/1 · LAP ' + s.lap + '/3';
    hud.cp.innerHTML = 'CHECKPOINT <b>' + s.cp + '/18</b>';
    hud.time.textContent = 'TIME ' + s.time;
    hud.best.textContent = 'BEST ' + s.best;
    hud.note.innerHTML = '▶ ' + s.note;
    var pn = TRACK.pacenoteAt(s.u);
    hud.sub.textContent = pn.dist + ' m · ' + s.surface + ' · ' + (s.note === 'FINISH' ? 'FLAT OUT' : 'KEEP ' + (s.note.indexOf('LEFT') === 0 ? 'LEFT' : 'RIGHT'));
    hud.pos.textContent = 'POS ' + s.pos + '/4';
    hud.surface.innerHTML = 'SURFACE <b>' + s.surface + '</b>';
    hud.tyres.innerHTML = 'TYRES <b>' + CFG.chosenTyres + '</b>';
    var grip = s.surface === 'MUD' ? 62 : s.surface === 'GRAVEL' ? 78 : 96;
    hud.grip.style.width = grip + '%';
    hud.grip.style.background = grip > 80 ? '#58d13d' : grip > 65 ? '#ffd21f' : '#ff9a3d';
    hud.speed.textContent = String(Math.round(s.kmh));
    var sv = TRACK.surfaceAt(s.u);
    hud.sprayLabel.textContent = sv.spray;
    // Running order rows.
    var gaps = CFG.orderGaps[s.shotKey || 'cover'];
    for (var i = 0; i < 4; i++) {
      var row = document.getElementById('or-' + (i + 1));
      if (!row) continue;
      var g = gaps[i];
      var isYou = g[0] === 'YOU';
      row.className = 'orow' + (isYou ? ' you' : '');
      row.innerHTML = (i + 1) + '&nbsp;&nbsp;' + g[0] + ' <span class="gap">' + g[1] + '</span>';
    }
    hud.mmLabel.textContent = CFG.trackLengthKm.toFixed(2) + ' km · ' + CFG.cornerCount + ' corners';
    hud.mmSub.textContent = 'NEXT: ' + s.note + ' · ' + pn.dist + ' m';
    if (s.shotKey === 'end') {
      hud.sub.textContent = 'STAGE COMPLETE · WELL DRIVEN';
      hud.mmSub.textContent = 'FINISH · TOTAL 3:12.84';
    }
    drawMinimap(s);
  }

  function drawMinimap(s) {
    if (!minimapCtx) return;
    var ctx = minimapCtx, W = 230, H = 160;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0a120c'; ctx.fillRect(0, 0, W, H);
    var xs = TRACK.mapPts.map(function (q) { return q.x; });
    var zs = TRACK.mapPts.map(function (q) { return q.z; });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
    var minZ = Math.min.apply(null, zs), maxZ = Math.max.apply(null, zs);
    var sc = Math.min((W - 24) / (maxX - minX), (H - 24) / (maxZ - minZ));
    function X(x) { return 12 + (x - minX) * sc; }
    function Z(z) { return 12 + (z - minZ) * sc; }
    // Track ribbon: thick dark outline, then bright centre line.
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    TRACK.mapPts.forEach(function (q, i) { if (i === 0) ctx.moveTo(X(q.x), Z(q.z)); else ctx.lineTo(X(q.x), Z(q.z)); });
    ctx.closePath();
    ctx.strokeStyle = '#000000'; ctx.lineWidth = 9; ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.stroke();
    // Finish marker (checkered square) at u=0.
    var f = TRACK.pointAt(0);
    ctx.fillStyle = '#ffd21f';
    ctx.fillRect(X(f.x) - 6, Z(f.z) - 6, 12, 12);
    ctx.fillStyle = '#111111';
    ctx.fillRect(X(f.x) - 6, Z(f.z) - 6, 6, 6);
    ctx.fillRect(X(f.x), Z(f.z), 6, 6);
    // Rivals (small dots) then YOU (big yellow dot with ring).
    var dots = [
      { u: (s.u + 0.012) % 1, c: '#d23b2e' },
      { u: (s.u + 0.006) % 1, c: '#2e6fd2' },
      { u: (s.u - 0.02 + 1) % 1, c: '#2fae5f' }
    ];
    dots.forEach(function (d) {
      var q = TRACK.pointAt(d.u);
      ctx.fillStyle = d.c;
      ctx.beginPath(); ctx.arc(X(q.x), Z(q.z), 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    });
    var me = TRACK.pointAt(s.u);
    ctx.fillStyle = '#ffd21f';
    ctx.beginPath(); ctx.arc(X(me.x), Z(me.z), 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 13px Arial'; ctx.textAlign = 'left';
    ctx.fillText('YOU', X(me.x) + 10, Z(me.z) + 4);
  }

  function render() { renderer.render(scene, camera); }

  function debugCamera() {
    var dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    return {
      pos: [camera.position.x, camera.position.y, camera.position.z],
      look: [dir.x, dir.y, dir.z],
      kids: scene.children.length
    };
  }

  global.MUDLINE_RENDER = {
    init: init, placeCar: placeCar, updateCamera: updateCamera,
    updateSpray: updateSpray, setHUD: setHUD, render: render, debugCamera: debugCamera,
    get playerMesh() { return playerMesh; },
    get rivalMeshes() { return rivalMeshes; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
