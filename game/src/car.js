// The rally cars: a low-poly hatchback built from boxes, cylinders and wedges.
// Mud splatter (dark patches on the lower body) grows as the car drives through mud.
import { PALETTE } from './config.js';

function box(w, h, d, colour, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color: colour }),
  );
  mesh.position.set(x, y, z);
  return mesh;
}

// A hatchback, facing -Z (three.js forward for our chase camera math).
export function buildRallyCar(colour, withMud = true) {
  const car = new THREE.Group();
  const body = box(1.9, 0.62, 4.1, colour, 0, 0.62, 0);
  car.add(body);
  // Cabin + windows: dark glasshouse, slightly narrower.
  car.add(box(1.62, 0.55, 2.1, 0x1c2733, 0, 1.18, -0.25));
  // Roof + rally light bar.
  car.add(box(1.66, 0.08, 2.14, colour, 0, 1.48, -0.25));
  car.add(box(1.1, 0.14, 0.3, 0xf5f5f5, 0, 1.56, 0.9));
  // Spoiler on the tail.
  car.add(box(1.8, 0.07, 0.42, 0x222222, 0, 1.28, -1.95));
  car.add(box(0.12, 0.4, 0.3, 0x222222, -0.7, 1.05, -1.95));
  car.add(box(0.12, 0.4, 0.3, 0x222222, 0.7, 1.05, -1.95));
  // Headlights + tail lights.
  car.add(box(0.42, 0.16, 0.06, 0xfff6c0, -0.6, 0.72, 2.06));
  car.add(box(0.42, 0.16, 0.06, 0xfff6c0, 0.6, 0.72, 2.06));
  car.add(box(1.7, 0.14, 0.06, 0xd8402e, 0, 0.72, -2.06));
  // Number plate.
  car.add(box(0.7, 0.22, 0.05, 0xf5f5f5, 0, 0.5, -2.08));

  // Wheels: dark cylinders turned on their sides, with pale hubs.
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 12);
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
  const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.34, 8);
  const hubMat = new THREE.MeshLambertMaterial({ color: 0xc9c9c9 });
  const wheels = [];
  for (const [x, z] of [[-0.92, 1.35], [0.92, 1.35], [-0.92, -1.35], [0.92, -1.35]]) {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.42, z);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(x, 0.42, z);
    car.add(wheel, hub);
    wheels.push(wheel);
  }

  // Mud splatter patches on the flanks and tail: hidden at first, scaled up with mud driving.
  const splats = [];
  if (withMud) {
    const splatMat = new THREE.MeshLambertMaterial({ color: PALETTE.mudSplat });
    const spots = [
      [-0.97, 0.55, 0.9, 0.5, 0.7], [0.97, 0.5, 0.6, 0.6, 0.8], [-0.97, 0.45, -0.9, 0.7, 0.6],
      [0.97, 0.55, -1.2, 0.5, 0.7], [0, 0.45, -2.08, 1.2, 0.5], [-0.5, 0.9, 2.06, 0.8, 0.4],
    ];
    for (const [x, y, z, w, h] of spots) {
      const splat = new THREE.Mesh(new THREE.PlaneGeometry(w, h), splatMat);
      splat.position.set(x, y, z);
      if (Math.abs(x) > 0.9) splat.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2;
      else splat.rotation.y = z > 0 ? 0 : Math.PI;
      splat.scale.setScalar(0.01);
      car.add(splat);
      splats.push(splat);
    }
  }

  return { group: car, wheels, splats };
}

// Grow the mud on the body: `amount` 0..1 (0 = clean, 1 = caked).
export function setMud(car, amount) {
  const a = Math.max(0, Math.min(amount, 1));
  for (const splat of car.splats) splat.scale.setScalar(0.01 + a * 0.99);
}
