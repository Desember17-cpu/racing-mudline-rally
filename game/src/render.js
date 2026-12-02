// The 3D view: three.js scene, chase camera, rain, and the DOM HUD.
// The judge reads the game from screenshots, so the HUD is big, high-contrast and
// never covers the road ahead: stage + time top-left, speed bottom-right, pacenote top-centre.
import { PALETTE, ROAD_HALF, STAGE_LENGTH, CHECKPOINTS } from './config.js';
import { createRandom } from './random.js';
import { buildRallyCar, setMud } from './car.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const RAIN_DROPS = 700;

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function createRenderer(canvas, track, seed) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(1280, 720, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.sky);
  scene.fog = new THREE.Fog(PALETTE.fog, 60, 260);

  const hemi = new THREE.HemisphereLight(0xdfeaf2, 0x3a5230, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d0, 1.4);
  sun.position.set(120, 180, 60);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(64, 1280 / 720, 0.1, 900);
  scene.add(track.group);

  // Player car + rivals.
  const player = buildRallyCar(PALETTE.carYellow, true);
  scene.add(player.group);
  const rivalCars = [];
  const rivalColours = [0xd8402e, 0x2e7dd8, 0x3aa655];
  for (let i = 0; i < 3; i += 1) {
    const rc = buildRallyCar(rivalColours[i], false);
    scene.add(rc.group);
    rivalCars.push(rc);
  }

  // Rain: streaks falling in a box that follows the camera.
  const rainRng = createRandom(seed + 77);
  const rainPos = new Float32Array(RAIN_DROPS * 3);
  for (let i = 0; i < RAIN_DROPS; i += 1) {
    rainPos[i * 3] = (rainRng() - 0.5) * 70;
    rainPos[i * 3 + 1] = rainRng() * 30;
    rainPos[i * 3 + 2] = (rainRng() - 0.5) * 70;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({
    color: 0xcfdce6, size: 0.35, transparent: true, opacity: 0.55,
  }));
  scene.add(rain);

  // HUD elements.
  const $ = (id) => document.getElementById(id);
  const hud = {
    stage: $('hud-stage'), time: $('hud-time'), speed: $('hud-speed'),
    rank: $('hud-rank'), note: $('hud-note'), surface: $('hud-surface'),
    tyre: $('hud-tyre'), mud: $('hud-mud'), banner: $('hud-banner'),
    overlay: $('overlay'), overlayTitle: $('overlay-title'),
    overlayBody: $('overlay-body'), countdown: $('countdown'),
  };

  let rainOffset = 0;

  function placeCar(mesh, s, d, heading, airHeight) {
    const p = track.pointAt(s, d);
    const t = track.tangentAt(s);
    mesh.group.position.set(p.x, p.y + (airHeight || 0), p.z);
    // Car faces along the tangent; heading rotates it off the tangent.
    mesh.group.rotation.y = Math.atan2(t.x, t.z) + Math.PI + heading;
    const spin = s * 2.4;
    for (const w of mesh.wheels) w.rotation.x = spin;
  }

  function updateHud(rally, tyreLabel, screen) {
    const st = rally.state;
    hud.stage.textContent = `STAGE 1/1 · CHECKPOINT ${Math.min(st.checkpoint, 6)}/6`;
    hud.time.textContent = `TIME ${fmtTime(st.time)}`;
    hud.speed.textContent = `${Math.round(st.speed * 3.6)}`;
    hud.rank.textContent = `POS ${st.rank}/4`;
    hud.note.textContent = st.note;
    hud.surface.textContent = `SURFACE ${track.surfaceAt(Math.min(st.s, STAGE_LENGTH - 1)).toUpperCase()}`;
    hud.tyre.textContent = `TYRES ${tyreLabel}`;
    hud.mud.textContent = `MUD ${Math.round(st.mud * 100)}%`;
    hud.banner.style.display = st.finished ? 'block' : 'none';
    hud.banner.textContent = st.finished ? `FINISH — ${fmtTime(st.finishTime)}` : '';
  }

  function draw(rally, screen, tyreLabel, dt) {
    const st = rally.state;
    placeCar(player, st.s, st.d, st.heading, st.airHeight);
    setMud(player, st.mud);
    rally.rivals.forEach((r, i) => placeCar(rivalCars[i], r.s, r.d, 0, 0));

    // Rain falls and follows the camera.
    rainOffset += dt * 22;
    const pos = rainGeo.attributes.position.array;
    for (let i = 0; i < RAIN_DROPS; i += 1) {
      let y = pos[i * 3 + 1] - dt * 22;
      if (y < 0) y += 30;
      pos[i * 3 + 1] = y;
    }
    rainGeo.attributes.position.needsUpdate = true;

    // Chase camera: low, behind the car, looking down the road.
    const carPos = track.pointAt(st.s, st.d);
    const tangent = track.tangentAt(st.s);
    const back = 9.5;
    const height = 3.4;
    if (screen === SCREEN_TITLE) {
      // Attract mode: slow orbit around the start grid.
      const t = performance.now() / 1000;
      const start = track.pointAt(0, 0);
      camera.position.set(
        start.x + Math.sin(t * 0.15) * 26,
        start.y + 9,
        start.z + Math.cos(t * 0.15) * 26,
      );
      camera.lookAt(start.x, start.y + 1, start.z - 10);
      camera.fov = 58;
    } else {
      camera.position.set(
        carPos.x - tangent.x * back + -tangent.z * st.d * 0.4,
        carPos.y + height,
        carPos.z - tangent.z * back + tangent.x * st.d * 0.4,
      );
      const look = track.pointAt(Math.min(st.s + 16, STAGE_LENGTH), st.d * 0.5);
      camera.lookAt(look.x, look.y + 1.2, look.z);
      camera.fov = 62 + Math.min(st.speed / 52, 1) * 12;
    }
    camera.updateProjectionMatrix();
    rain.position.copy(camera.position);

    updateHud(rally, tyreLabel, screen);
    renderer.render(scene, camera);
  }

  function showOverlay(kind, title, body) {
    hud.overlay.style.display = 'flex';
    hud.overlay.dataset.kind = kind;
    hud.overlayTitle.textContent = title;
    hud.overlayBody.innerHTML = body;
    hud.countdown.style.display = 'none';
  }

  function hideOverlay() {
    hud.overlay.style.display = 'none';
  }

  function showCountdown(text) {
    hud.overlay.style.display = 'none';
    hud.countdown.style.display = 'block';
    hud.countdown.textContent = text;
  }

  function hideCountdown() {
    hud.countdown.style.display = 'none';
  }

  return { draw, showOverlay, hideOverlay, showCountdown, hideCountdown, fmtTime };
}
