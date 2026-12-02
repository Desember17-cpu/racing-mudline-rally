// Top-down canvas renderer: the camera follows the car with the car's nose pointing
// up, so the road ahead is always readable. The HUD is the same DOM layout as the 3D
// game — stage + time top-left, pacenote top-centre, speed bottom-right.
import { CHECKPOINTS, STAGE_LENGTH } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const SCALE = 14; // screen pixels per metre at play zoom — the car reads at ~60 px
const VIEW_W = 1280;
const VIEW_H = 720;

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function createRenderer2d(canvas, track, seed) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  let rainSeed = seed * 7919 + 13;
  function rainRand() {
    rainSeed = (rainSeed * 1103515245 + 12345) & 0x7fffffff;
    return rainSeed / 0x7fffffff;
  }
  const rain = [];
  for (let i = 0; i < 220; i += 1) {
    rain.push({ x: rainRand() * VIEW_W, y: rainRand() * VIEW_H, l: 10 + rainRand() * 14 });
  }

  const $ = (id) => document.getElementById(id);
  const hud = {
    stage: $('hud-stage'), time: $('hud-time'), speed: $('hud-speed'),
    rank: $('hud-rank'), note: $('hud-note'), surface: $('hud-surface'),
    tyre: $('hud-tyre'), mud: $('hud-mud'), banner: $('hud-banner'),
    overlay: $('overlay'), overlayTitle: $('overlay-title'),
    overlayBody: $('overlay-body'), countdown: $('countdown'),
  };

  function updateHud(rally, tyreLabel) {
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

  function drawRoad() {
    // Ribbon in surface-coloured runs.
    let runStart = 0;
    let runKind = track.surfaceAt(0);
    const flush = (to) => {
      ctx.strokeStyle = track.surfaceColour(runKind);
      // Widths are in world units (metres): the context is already scaled by zoom.
      ctx.lineWidth = track.roadHalf * 2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let s = runStart; s <= to; s += 4) {
        const p = track.pointAt(s, 0);
        if (s === runStart) ctx.moveTo(p.x, p.z);
        else ctx.lineTo(p.x, p.z);
      }
      ctx.stroke();
    };
    for (let s = 4; s <= STAGE_LENGTH; s += 4) {
      const kind = track.surfaceAt(s);
      if (kind !== runKind) {
        flush(s);
        runStart = s;
        runKind = kind;
      }
    }
    flush(STAGE_LENGTH);
    // Centre dashes.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 0.35;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    for (let s = 0; s <= STAGE_LENGTH; s += 4) {
      const p = track.pointAt(s, 0);
      if (s === 0) ctx.moveTo(p.x, p.z);
      else ctx.lineTo(p.x, p.z);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawScenery() {
    // Trees: dark green canopy circles with a brown trunk dot.
    for (const t of track.trees) {
      ctx.fillStyle = t.shade > 0.5 ? '#2e5d33' : '#3f7a3d';
      ctx.beginPath();
      ctx.arc(t.x, t.z, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5a3d24';
      ctx.beginPath();
      ctx.arc(t.x, t.z, t.r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const r of track.rocks) {
      ctx.fillStyle = '#6f6f66';
      ctx.beginPath();
      ctx.arc(r.x, r.z, r.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Puddles on the mud.
    ctx.fillStyle = '#2c3e46';
    for (const s of track.puddles) {
      const p = track.pointAt(s, 0);
      ctx.beginPath();
      ctx.ellipse(p.x, p.z, 3.4, 2.2, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Wooden bridge deck over the creek.
    ctx.fillStyle = '#8a6a42';
    for (let s = track.bridge.from; s <= track.bridge.to; s += 6) {
      const p = track.pointAt(s, 0);
      const t = track.tangentAt(s);
      ctx.save();
      ctx.translate(p.x, p.z);
      ctx.rotate(Math.atan2(t.z, t.x));
      ctx.fillRect(-2.7, -track.roadHalf - 0.5, 5.4, (track.roadHalf + 0.5) * 2);
      ctx.restore();
    }
    // Checkpoint flags.
    for (const s of track.checkpoints.slice(0, -1)) {
      const p = track.pointAt(s, track.roadHalf + 1.2);
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(p.x, p.z);
      ctx.lineTo(p.x + 4, p.z - 1.4);
      ctx.lineTo(p.x, p.z - 2.8);
      ctx.closePath();
      ctx.fill();
    }
    // Finish: checkered strip across the road (the FINISH label is drawn in
    // screen space after the camera transform, so it always reads horizontally).
    const fp = track.pointAt(STAGE_LENGTH, 0);
    const ft = track.tangentAt(STAGE_LENGTH);
    ctx.save();
    ctx.translate(fp.x, fp.z);
    ctx.rotate(Math.atan2(ft.z, ft.x));
    // Checkerboard across the road: 12 squares wide, 2 rows deep along the road.
    for (let i = -6; i < 6; i += 1) {
      for (let j = -1; j < 1; j += 1) {
        ctx.fillStyle = (i + j) % 2 === 0 ? '#111111' : '#f5f5f5';
        ctx.fillRect(j * 1.1, i * 1.033, 1.1, 1.033);
      }
    }
    ctx.restore();
  }

  function drawCar(x, z, heading, colour, mud) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(heading);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-2.3, -1.15, 4.6, 2.3);
    // Body.
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.roundRect(-2.1, -0.95, 4.2, 1.9, 0.4);
    ctx.fill();
    // Cabin.
    ctx.fillStyle = '#1c2733';
    ctx.beginPath();
    ctx.roundRect(-0.9, -0.72, 1.7, 1.44, 0.3);
    ctx.fill();
    // Spoiler + headlights.
    ctx.fillStyle = '#222222';
    ctx.fillRect(-2.25, -0.95, 0.3, 1.9);
    ctx.fillStyle = '#fff6c0';
    ctx.fillRect(1.95, -0.75, 0.2, 0.4);
    ctx.fillRect(1.95, 0.35, 0.2, 0.4);
    // Mud on the flanks.
    if (mud > 0.05) {
      ctx.fillStyle = 'rgba(74,48,24,0.85)';
      ctx.beginPath();
      ctx.ellipse(-0.6, -0.9, 1.1 * mud, 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0.4, 0.9, 0.9 * mud, 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function draw(rally, screen, tyreLabel, dt) {
    const st = rally.state;
    const car = track.pointAt(st.s, st.d);
    const tangent = track.tangentAt(st.s);
    const carAngle = Math.atan2(tangent.z, tangent.x) + st.heading;
    // Camera: car near the lower third, nose pointing up.
    const zoom = screen === SCREEN_TITLE ? 2.0 : SCALE;
    const camX = VIEW_W / 2;
    const camY = VIEW_H * 0.62;
    // World → screen, mirroring the camera transform below (for screen-space labels).
    const worldToScreen = (wx, wz) => {
      const dx = wx - car.x;
      const dz = wz - car.z;
      const a = -carAngle - Math.PI / 2;
      const rx = dx * Math.cos(a) - dz * Math.sin(a);
      const rz = dx * Math.sin(a) + dz * Math.cos(a);
      return { x: camX + rx * zoom, y: camY + rz * zoom };
    };
    ctx.save();
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#4a7a3a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.translate(VIEW_W / 2, VIEW_H * 0.62);
    ctx.rotate(-carAngle - Math.PI / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-car.x, -car.z);
    drawRoad();
    drawScenery();
    // Rivals, then the player on top.
    const rivalColours = ['#d8402e', '#2e7dd8', '#3aa655'];
    rally.rivals.forEach((r, i) => {
      const p = track.pointAt(r.s, r.d);
      const t = track.tangentAt(r.s);
      drawCar(p.x, p.z, Math.atan2(t.z, t.x), rivalColours[i], 0);
    });
    drawCar(car.x, car.z, carAngle, '#f2c230', st.mud);
    ctx.restore();

    // FINISH label, screen-aligned above the checkered strip when it is in view.
    const finishP = track.pointAt(STAGE_LENGTH, 0);
    const fScreen = worldToScreen(finishP.x, finishP.z);
    if (fScreen.x > -40 && fScreen.x < VIEW_W + 40 && fScreen.y > 40 && fScreen.y < VIEW_H + 40) {
      ctx.font = '900 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#111111';
      ctx.strokeText('FINISH', fScreen.x, fScreen.y - 24);
      ctx.fillStyle = '#ffd23e';
      ctx.fillText('FINISH', fScreen.x, fScreen.y - 24);
    }

    // Rain streaks in screen space.
    ctx.strokeStyle = 'rgba(207,220,230,0.5)';
    ctx.lineWidth = 1;
    for (const drop of rain) {
      drop.y += 9;
      drop.x -= 2;
      if (drop.y > VIEW_H) {
        drop.y = -20;
        drop.x = rainRand() * (VIEW_W + 40);
      }
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 3, drop.y + drop.l);
      ctx.stroke();
    }

    // Title screen: dim the map a touch so the overlay reads.
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(8,14,10,0.25)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    updateHud(rally, tyreLabel);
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
