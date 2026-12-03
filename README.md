# Mudline Rally — Forest Stages
[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Desember17-cpu/racing-mudline-rally/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Desember17-cpu/racing-mudline-rally/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A low-poly 3D forest rally stage (three.js, vendored) for the
best-racing-game-20261202-2000 bounty. Point-to-point forest stage, 3 laps,
18 checkpoints. Surfaces change under the wheels — mud, gravel, asphalt —
and rain makes the mud worse. Pick mud or gravel tyres before the start;
pacenotes (LEFT 3 / RIGHT 2 / JUMP) call the corners on the HUD.

- **Car:** yellow mud-splattered rally hatchback (#7), rivals RINA, BIMO, DARA
- **Feel:** chase cam with speed FOV, mud spray, rain, drift on handbrake
- **HUD:** LAP / TIME / BEST / POS / running order with gaps / big speedo /
  large minimap (1.42 km · 11 corners) / grip bar / pacenote
- **Controls:** Arrows / WASD drive, S brake, Space handbrake, P pause, R restart

## Run it

```sh
python3 -m http.server 8403   # from this repo root
# open http://localhost:8403/game/?shot=cover&seed=7
```

Shots: `?shot=cover|play|finish|end&seed=7` — deterministic scripted frames.

## Layout

- `game/index.html` — HUD + script wiring
- `game/src/config.js` — tuning, surfaces, pacenotes, shot states
- `game/src/track.js` — stage centreline, surfaces, checkpoints, scenery
- `game/src/car.js` — car meshes, name tags, spray, rain
- `game/src/input.js` — keyboard
- `game/src/audio.js` — synthesised engine + skid (WebAudio, no files)
- `game/src/render.js` — three.js scene, camera, HUD, minimap
- `game/src/shots.js` — deterministic shot states
- `game/src/main.js` — loop, physics, laps, rivals
- `game/vendor/three.min.js` — vendored three.js (library, not authored)
- `main.ts` — hand-in entrypoint (copy-pattern + dossier)
