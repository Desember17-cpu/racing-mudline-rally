// Mudline Rally — cars: low-poly rally hatchbacks, name tags, mud spray
// and rain. Builds meshes only; placement lives in render.js / main.js.
(function (global) {
  'use strict';

  function canvasTexture(w, h, draw) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  // A rally hatchback from boxes: body, cabin, spoiler, wheels, mud on the
  // lower body (brown patches that grow as the stage goes on).
  function buildCar(bodyColor, opts) {
    opts = opts || {};
    var g = new THREE.Group();
    var bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.55, metalness: 0.25 });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.85 });
    var glassMat = new THREE.MeshStandardMaterial({ color: 0x9fd4e8, roughness: 0.15, metalness: 0.6 });

    var body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.62, 4.1), bodyMat);
    body.position.y = 0.62; body.castShadow = true; g.add(body);
    var nose = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 0.7), bodyMat);
    nose.position.set(0, 0.52, 2.1); nose.castShadow = true; g.add(nose);
    var cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 2.0), glassMat);
    cabin.position.set(0, 1.18, -0.25); cabin.castShadow = true; g.add(cabin);
    var roof = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 2.1), bodyMat);
    roof.position.set(0, 1.48, -0.25); g.add(roof);
    var spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.09, 0.5), darkMat);
    spoiler.position.set(0, 1.28, -1.95); g.add(spoiler);
    var strutL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.4, 0.09), darkMat);
    strutL.position.set(-0.7, 1.05, -1.95); g.add(strutL);
    var strutR = strutL.clone(); strutR.position.x = 0.7; g.add(strutR);
    // Headlights + tail strip.
    var lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffe27a, emissiveIntensity: 0.7 });
    var lampL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), lampMat);
    lampL.position.set(-0.6, 0.62, 2.47); g.add(lampL);
    var lampR = lampL.clone(); lampR.position.x = 0.6; g.add(lampR);
    var tailMat = new THREE.MeshStandardMaterial({ color: 0xd21f1f, emissive: 0x8f1010, emissiveIntensity: 0.5 });
    var tail = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 0.08), tailMat);
    tail.position.set(0, 0.66, -2.08); g.add(tail);
    // Wheels.
    var wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.3, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    var wheelPos = [[-0.95, 2.9 - 1.45], [0.95, 1.45], [-0.95, -1.45], [0.95, -1.45]];
    var wheels = [];
    for (var w = 0; w < 4; w++) {
      var wheel = new THREE.Mesh(wheelGeo, darkMat);
      wheel.position.set(wheelPos[w][0], 0.36, wheelPos[w][1] === 1.45 ? 1.45 : -1.45);
      wheel.position.z = w < 2 ? 1.45 : -1.45;
      wheel.castShadow = true;
      g.add(wheel); wheels.push(wheel);
    }
    // Race number on the roof + mud splatter low on the body.
    if (opts.number) {
      var numTex = canvasTexture(128, 128, function (ctx) {
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 128, 128);
        ctx.fillStyle = '#111111'; ctx.font = '900 84px Arial';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(opts.number, 64, 70);
      });
      var num = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85),
        new THREE.MeshStandardMaterial({ map: numTex, roughness: 0.6 }));
      num.rotation.x = -Math.PI / 2; num.position.set(0, 1.54, -0.25); g.add(num);
    }
    if (opts.mud) {
      var mudMat = new THREE.MeshStandardMaterial({ color: 0x5a3d22, roughness: 1 });
      for (var m = 0; m < 7; m++) {
        var s = 0.16 + ((m * 37) % 10) / 40;
        var patch = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.7, 0.06), mudMat);
        patch.position.set(-0.9 + ((m * 53) % 18) / 10, 0.35 + ((m * 29) % 6) / 18, 2.06);
        g.add(patch);
      }
    }
    g.userData.wheels = wheels;
    return g;
  }

  // Floating name tag above a rival (canvas sprite, always faces camera).
  function buildNameTag(text, accent) {
    var tex = canvasTexture(256, 72, function (ctx, w, h) {
      ctx.fillStyle = 'rgba(8,14,10,0.78)';
      ctx.fillRect(4, 6, w - 8, h - 12);
      ctx.strokeStyle = accent; ctx.lineWidth = 5; ctx.strokeRect(4, 6, w - 8, h - 12);
      ctx.fillStyle = '#ffffff'; ctx.font = '900 40px Arial';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2 + 2);
    });
    var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    spr.scale.set(3.4, 0.95, 1);
    spr.renderOrder = 20;
    return spr;
  }

  // Roadside board texture ("BRAKE EARLY!" etc.) on a plane.
  function buildBoardTexture(lines, bg, fg) {
    return canvasTexture(512, 256, function (ctx, w, h) {
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 14; ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 74px Arial';
      ctx.fillText(lines[0], w / 2, lines.length > 1 ? 88 : 128);
      if (lines.length > 1) {
        ctx.font = '900 84px Arial';
        ctx.fillText(lines[1], w / 2, 182);
      }
    });
  }

  // Checker texture for the finish gantry banner.
  function buildCheckerTexture() {
    return canvasTexture(512, 128, function (ctx, w, h) {
      var s = 32;
      for (var y = 0; y < h / s; y++) {
        for (var x = 0; x < w / s; x++) {
          ctx.fillStyle = (x + y) % 2 ? '#111111' : '#ffffff';
          ctx.fillRect(x * s, y * s, s, s);
        }
      }
      ctx.fillStyle = '#ffd21f'; ctx.font = '900 64px Arial';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('FINISH', w / 2, h / 2 + 2);
      ctx.strokeStyle = '#ffd21f'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, w - 8, h - 8);
    });
  }

  // Mud spray: brown points that burst behind the rear wheels.
  function buildSpray(count) {
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array(count * 3);
    var vel = [];
    for (var i = 0; i < count; i++) {
      pos[i * 3] = 0; pos[i * 3 + 1] = -10; pos[i * 3 + 2] = 0;
      vel.push({ x: 0, y: 0, z: 0, life: 0 });
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({ color: 0x6b4a26, size: 0.26, transparent: true, opacity: 0.8 });
    var points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    return { points: points, vel: vel, count: count };
  }

  // Rain: white streaks falling in a box around the camera.
  function buildRain(count, area) {
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array(count * 3);
    var rnd = (function (seed) {
      var a = seed;
      return function () {
        a = (a + 0x6D2B79F5) | 0;
        var t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    })(99);
    for (var i = 0; i < count; i++) {
      pos[i * 3] = (rnd() - 0.5) * area;
      pos[i * 3 + 1] = rnd() * 40;
      pos[i * 3 + 2] = (rnd() - 0.5) * area;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({ color: 0xcfe4ff, size: 0.14, transparent: true, opacity: 0.55 });
    var points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    return points;
  }

  global.MUDLINE_CAR = {
    buildCar: buildCar, buildNameTag: buildNameTag,
    buildBoardTexture: buildBoardTexture, buildCheckerTexture: buildCheckerTexture,
    buildSpray: buildSpray, buildRain: buildRain
  };
})(typeof window !== 'undefined' ? window : globalThis);
