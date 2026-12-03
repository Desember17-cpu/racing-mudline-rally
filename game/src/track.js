// track.js — forest stage: closed spline loop, surface-banded road ribbon,
// trees / rocks / bushes / gantries / brake boards, all seeded deterministic.
(function (global) {
  "use strict";
  var C = global.MudConfig;
  var R = global.MudRng;

  // Control points of the forest loop (x, y, z). A lap is ~1.3 km.
  var POINTS = [
    [0, 0, -165], [95, 2, -150], [155, 4, -105], [175, 6, -35],
    [145, 5, 35], [155, 3, 115], [95, 2, 165], [0, 1, 175],
    [-95, 3, 155], [-155, 5, 110], [-175, 7, 30], [-145, 6, -55],
    [-120, 3, -120], [-60, 1, -160]
  ];

  function buildCurve() {
    var pts = POINTS.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); });
    return new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.5);
  }

  function surfaceAt(frac) {
    var f = ((frac % 1) + 1) % 1;
    for (var i = 0; i < C.surfaces.length; i++) {
      var s = C.surfaces[i];
      if (f >= s.from && f < s.to) return s;
    }
    return C.surfaces[0];
  }

  // Next pacenote at or after this lap fraction (wraps to lap start).
  function pacenoteAt(frac) {
    var f = ((frac % 1) + 1) % 1;
    var best = null;
    for (var i = 0; i < C.pacenotes.length; i++) {
      if (C.pacenotes[i].at >= f - 0.005) { best = C.pacenotes[i]; break; }
    }
    return best || C.pacenotes[0];
  }

  function hexToRgb(hex) {
    return { r: ((hex >> 16) & 255) / 255, g: ((hex >> 8) & 255) / 255, b: (hex & 255) / 255 };
  }

  // Road ribbon: triangle strip following the spline, vertex-coloured by surface.
  function buildRoad(curve, length) {
    var N = C.roadSegments;
    var positions = new Float32Array((N + 1) * 2 * 3);
    var colors = new Float32Array((N + 1) * 2 * 3);
    var indices = [];
    var up = new THREE.Vector3(0, 1, 0);
    var half = C.trackWidth / 2;
    for (var i = 0; i <= N; i++) {
      var u = i / N;
      var p = curve.getPointAt(u);
      var tan = curve.getTangentAt(u).normalize();
      var side = new THREE.Vector3().crossVectors(tan, up).normalize();
      var surf = surfaceAt(u);
      var col = hexToRgb(surf.color);
      var L = p.clone().addScaledVector(side, -half); L.y += 0.05;
      var Rr = p.clone().addScaledVector(side, half); Rr.y += 0.05;
      positions.set([L.x, L.y, L.z, Rr.x, Rr.y, Rr.z], i * 6);
      // Darken the two wheel lines a touch so the driving line reads.
      colors.set([col.r * 0.92, col.g * 0.92, col.b * 0.92, col.r * 0.92, col.g * 0.92, col.b * 0.92], i * 6);
      if (i < N) {
        var a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    var mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    return new THREE.Mesh(geo, mat);
  }

  // Thin pale edge lines so the road edge reads at 300px wide.
  function buildEdgeLines(curve) {
    var group = new THREE.Group();
    var up = new THREE.Vector3(0, 1, 0);
    [-1, 1].forEach(function (sign) {
      var N = 240, pos = new Float32Array((N + 1) * 2 * 3), idx = [];
      var half = C.trackWidth / 2 - 0.35;
      for (var i = 0; i <= N; i++) {
        var u = i / N;
        var p = curve.getPointAt(u);
        var tan = curve.getTangentAt(u).normalize();
        var side = new THREE.Vector3().crossVectors(tan, up).normalize();
        var c = p.clone().addScaledVector(side, sign * half); c.y += 0.08;
        var c2 = p.clone().addScaledVector(side, sign * (half - 0.45)); c2.y += 0.08;
        pos.set([c.x, c.y, c.z, c2.x, c2.y, c2.z], i * 6);
        if (i < N) { var a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xe8e4d2 })));
    });
    return group;
  }

  function makeTextSprite(text, opts) {
    var o = opts || {};
    var c = document.createElement("canvas");
    c.width = 512; c.height = 128;
    var ctx = c.getContext("2d");
    ctx.fillStyle = o.bg || "rgba(10,14,10,0.82)";
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = o.border || "#f2c200";
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 504, 120);
    ctx.fillStyle = o.fg || "#ffffff";
    ctx.font = "bold 64px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 68);
    var tex = new THREE.CanvasTexture(c);
    var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    spr.scale.set(o.w || 14, o.h || 3.5, 1);
    return spr;
  }

  // FINISH gantry + checkered start line at s = 0, checkpoint posts at 1/6 steps.
  function buildGantries(curve, scene) {
    var up = new THREE.Vector3(0, 1, 0);
    function gantryAt(u, label, bannerColor) {
      var p = curve.getPointAt(u);
      var tan = curve.getTangentAt(u).normalize();
      var side = new THREE.Vector3().crossVectors(tan, up).normalize();
      var g = new THREE.Group();
      var postGeo = new THREE.BoxGeometry(0.7, 7.5, 0.7);
      var postMat = new THREE.MeshLambertMaterial({ color: 0x222222 });
      var left = new THREE.Mesh(postGeo, postMat);
      left.position.copy(p).addScaledVector(side, -C.trackWidth / 2 - 0.6); left.position.y = p.y + 3.75;
      var right = new THREE.Mesh(postGeo, postMat);
      right.position.copy(p).addScaledVector(side, C.trackWidth / 2 + 0.6); right.position.y = p.y + 3.75;
      var board = makeTextSprite(label, { bg: bannerColor, fg: label === "FINISH" ? "#111111" : "#ffffff", border: "#111111", w: 9.5, h: 1.9 });
      board.position.copy(p); board.position.y = p.y + 7.2;
      g.add(left); g.add(right); g.add(board);
      // Checkered line across the road.
      var line = new THREE.Mesh(
        new THREE.PlaneGeometry(C.trackWidth, 2.2),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      line.rotation.x = -Math.PI / 2;
      line.rotation.z = Math.atan2(tan.x, tan.z);
      line.position.copy(p); line.position.y = p.y + 0.09;
      g.add(line);
      scene.add(g);
    }
    gantryAt(0, "FINISH", "rgba(242,194,0,0.95)");
    for (var k = 1; k < C.checkpointsPerLap; k++) {
      gantryAt(k / C.checkpointsPerLap, "CHECK " + k, "rgba(20,40,20,0.92)");
    }
  }

  // "BRAKE EARLY!" boards placed just before the two hard corners.
  function buildBrakeBoards(curve, scene) {
    [0.47, 0.82].forEach(function (u) {
      var p = curve.getPointAt(u);
      var tan = curve.getTangentAt(u).normalize();
      var side = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
      var board = makeTextSprite("BRAKE EARLY!", { bg: "rgba(180,20,20,0.92)", fg: "#ffffff", border: "#ffffff", w: 12, h: 3 });
      board.position.copy(p).addScaledVector(side, C.trackWidth / 2 + 4);
      board.position.y = p.y + 3.2;
      scene.add(board);
      var post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.2, 0.4), new THREE.MeshLambertMaterial({ color: 0x333333 }));
      post.position.copy(board.position); post.position.y = p.y + 1.6;
      scene.add(post);
    });
  }

  function scatterForest(curve, scene, seed) {
    var rng = R.mulberry32(R.hashSeed("mudline-forest-" + seed));
    var length = curve.getLength();
    // Ground: big muddy-green disc under everything.
    var ground = new THREE.Mesh(
      new THREE.CircleGeometry(420, 48),
      new THREE.MeshLambertMaterial({ color: 0x4a5d33 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.15;
    scene.add(ground);
    // Trees: trunk + two cones, instanced for speed.
    var trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 3.2, 6);
    var coneGeo = new THREE.ConeGeometry(2.6, 7.5, 7);
    var cone2Geo = new THREE.ConeGeometry(1.9, 5.5, 7);
    var trunkMat = new THREE.MeshLambertMaterial({ color: 0x4a3220 });
    var leafMat = new THREE.MeshLambertMaterial({ color: 0x1e4d24 });
    var leafMat2 = new THREE.MeshLambertMaterial({ color: 0x2a6b2e });
    var trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, C.treeCount);
    var cones = new THREE.InstancedMesh(coneGeo, leafMat, C.treeCount);
    var cones2 = new THREE.InstancedMesh(cone2Geo, leafMat2, C.treeCount);
    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    var placed = 0, guard = 0;
    while (placed < C.treeCount && guard++ < 6000) {
      var u = rng();
      var p = curve.getPointAt(u);
      var tan = curve.getTangentAt(u).normalize();
      var side = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
      var off = (rng() < 0.5 ? -1 : 1) * R.range(rng, 10, 70);
      var pos = p.clone().addScaledVector(side, off);
      pos.y = p.y;
      var s = R.range(rng, 0.8, 1.7);
      sc.set(s, s * R.range(rng, 0.9, 1.3), s);
      m.compose(new THREE.Vector3(pos.x, pos.y + 1.6 * sc.y, pos.z), q, sc);
      trunks.setMatrixAt(placed, m);
      m.compose(new THREE.Vector3(pos.x, pos.y + (3.2 + 3.4) * sc.y, pos.z), q, sc);
      cones.setMatrixAt(placed, m);
      m.compose(new THREE.Vector3(pos.x, pos.y + (3.2 + 6.4) * sc.y, pos.z), q, sc);
      cones2.setMatrixAt(placed, m);
      placed++;
    }
    scene.add(trunks); scene.add(cones); scene.add(cones2);
    // Rocks + bushes near the road edge.
    var rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
    var rockMat = new THREE.MeshLambertMaterial({ color: 0x777777 });
    var rocks = new THREE.InstancedMesh(rockGeo, rockMat, C.rockCount);
    for (var i = 0; i < C.rockCount; i++) {
      var u2 = rng();
      var p2 = curve.getPointAt(u2);
      var t2 = curve.getTangentAt(u2).normalize();
      var s2 = new THREE.Vector3().crossVectors(t2, new THREE.Vector3(0, 1, 0)).normalize();
      var off2 = (rng() < 0.5 ? -1 : 1) * R.range(rng, 8, 26);
      var pos2 = p2.clone().addScaledVector(s2, off2);
      var rs = R.range(rng, 0.5, 1.8);
      sc.set(rs, rs * 0.7, rs);
      m.compose(new THREE.Vector3(pos2.x, p2.y + 0.3, pos2.z), q, sc);
      rocks.setMatrixAt(i, m);
    }
    scene.add(rocks);
    var bushGeo = new THREE.IcosahedronGeometry(1.4, 0);
    var bushMat = new THREE.MeshLambertMaterial({ color: 0x2f5b2a });
    var bushes = new THREE.InstancedMesh(bushGeo, bushMat, C.bushCount);
    for (var j = 0; j < C.bushCount; j++) {
      var u3 = rng();
      var p3 = curve.getPointAt(u3);
      var t3 = curve.getTangentAt(u3).normalize();
      var s3 = new THREE.Vector3().crossVectors(t3, new THREE.Vector3(0, 1, 0)).normalize();
      var off3 = (rng() < 0.5 ? -1 : 1) * R.range(rng, 7.5, 40);
      var pos3 = p3.clone().addScaledVector(s3, off3);
      var bs = R.range(rng, 0.6, 1.6);
      sc.set(bs, bs * 0.7, bs);
      m.compose(new THREE.Vector3(pos3.x, p3.y + 0.5, pos3.z), q, sc);
      bushes.setMatrixAt(j, m);
    }
    scene.add(bushes);
  }

  global.MudTrack = {
    buildCurve: buildCurve, surfaceAt: surfaceAt, pacenoteAt: pacenoteAt,
    buildRoad: buildRoad, buildEdgeLines: buildEdgeLines,
    buildGantries: buildGantries, buildBrakeBoards: buildBrakeBoards,
    scatterForest: scatterForest, makeTextSprite: makeTextSprite
  };
})(window);
