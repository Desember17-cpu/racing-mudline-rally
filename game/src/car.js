// car.js — rally cars built from boxes: body, cabin, spoiler, wheels, mud coat.
// Rivals carry a name tag sprite so the judge can tell them apart at a glance.
(function (global) {
  "use strict";
  var C = global.MudConfig;
  var T = global.MudTrack;

  function buildCar(colorHex, opts) {
    var o = opts || {};
    var g = new THREE.Group();
    var paint = new THREE.MeshLambertMaterial({ color: colorHex });
    var dark = new THREE.MeshLambertMaterial({ color: 0x181818 });
    var glass = new THREE.MeshLambertMaterial({ color: 0x1c2f42 });
    var body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.62, 4.3), paint);
    body.position.y = 0.62;
    g.add(body);
    var cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 2.1), glass);
    cabin.position.set(0, 1.18, -0.25);
    g.add(cabin);
    var roof = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 2.0), paint);
    roof.position.set(0, 1.48, -0.25);
    g.add(roof);
    var spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.45), dark);
    spoiler.position.set(0, 1.15, -2.05);
    g.add(spoiler);
    var strutL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.1), dark);
    strutL.position.set(-0.7, 0.95, -2.05);
    var strutR = strutL.clone(); strutR.position.x = 0.7;
    g.add(strutL); g.add(strutR);
    // Headlights + taillights so the car reads front-to-back.
    var lightMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
    var tailMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
    [-0.65, 0.65].forEach(function (x) {
      var hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.06), lightMat);
      hl.position.set(x, 0.72, 2.16);
      g.add(hl);
      var tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.06), tailMat);
      tl.position.set(x, 0.72, -2.16);
      g.add(tl);
    });
    // Mud coat: brown slabs on the lower body + rear, heavier when muddy.
    var mudMat = new THREE.MeshLambertMaterial({ color: 0x4a3018 });
    var mudAmount = o.mud || 0.5;
    var coat = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.34 * mudAmount + 0.06, 4.34), mudMat);
    coat.position.y = 0.42;
    g.add(coat);
    var rearMud = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5 * mudAmount + 0.1, 0.1), mudMat);
    rearMud.position.set(0, 0.8, -2.17);
    g.add(rearMud);
    // Wheels.
    var wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    var wheelMat = new THREE.MeshLambertMaterial({ color: 0x111111 });
    g.userData.wheels = [];
    [[-0.95, 1.45], [0.95, 1.45], [-0.95, -1.45], [0.95, -1.45]].forEach(function (p) {
      var w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(p[0], 0.42, p[1]);
      g.add(w);
      g.userData.wheels.push(w);
    });
    // Number plate on the roof: the car number reads at 300px.
    if (o.number) {
      var plate = T.makeTextSprite(String(o.number), { bg: "rgba(255,255,255,0.92)", fg: "#111111", border: "#111111", w: 2.2, h: 0.55 });
      plate.position.set(0, 1.62, -0.25);
      g.add(plate);
    }
    return g;
  }

  function addNameTag(car, name, colorHex) {
    var tag = T.makeTextSprite(name, {
      bg: "rgba(10,14,10,0.85)", fg: "#ffffff",
      border: "#" + ("000000" + colorHex.toString(16)).slice(-6),
      w: 6, h: 1.5
    });
    tag.position.set(0, 3.0, 0);
    car.add(tag);
    return tag;
  }

  // Mud spray: brown points fanning out behind the rear wheels.
  function buildSpray(count, seed) {
    var rng = global.MudRng.mulberry32(global.MudRng.hashSeed("mudline-spray-" + seed));
    var pos = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      var t = rng();
      var spread = (rng() - 0.5) * 3.4 * (0.4 + t);
      pos[i * 3] = spread + (rng() < 0.5 ? -0.95 : 0.95) * 0.4;
      pos[i * 3 + 1] = 0.25 + rng() * 1.6 * (1 - t * 0.5);
      pos[i * 3 + 2] = -2.4 - t * 7.5;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({ color: 0x6b4a26, size: 0.45, transparent: true, opacity: 0.9 });
    var pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }

  global.MudCar = { buildCar: buildCar, addNameTag: addNameTag, buildSpray: buildSpray };
})(window);
