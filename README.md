# Mudline Rally — Forest Stages
[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Desember17-cpu/racing-mudline-rally/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Desember17-cpu/racing-mudline-rally/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A rain-soaked forest rally game built with three.js (vendored) and plain
JavaScript. One forest stage, three laps, six checkpoints per lap, four cars
on stage.

## The race

The stage surface changes under your wheels: **asphalt** (fast, grippy),
**gravel** (loose, medium grip) and **mud** (slow, slippery — and it gets
worse in the rain). Before the start you pick **MUD** or **GRAVEL** tyres;
each tyre is best on its own surface and costs grip everywhere else.

Pacenotes call the corners ahead — `LEFT 3`, `RIGHT 2`, `JUMP` — and the
`BRAKE EARLY!` boards mark the hard corners. Brake early, carry speed
through the corner, and the drift multiplier pays you back on the exit.

## Controls

- **Arrows / WASD** — drive and steer
- **S / ↓** — brake
- **Space** — handbrake (drift)
- **P** — pause
- **R** — race again (results screen)
- **Mouse** — tyre choice and menus

## HUD

LAP and checkpoint, TIME and BEST lap, POS in the field, surface + tyre +
grip bar, pacenote, running order with gaps, minimap, and a big speed readout.

## Play

Open `game/index.html` in a desktop browser. No network needed — every asset
is inside `game/`.

Deterministic screenshots: `game/index.html?shot=play&seed=1` (mid-race),
`?shot=play&seed=2` (mud corner), `?shot=finish&seed=3` (final lap),
`?shot=end&seed=4` (results), `?shot=start&seed=1` (grid).

## Build

`node main.ts` copies `game/` and `screenshots/` into `MAKEFUN_OUTPUT_DIR`
(default `/output`) and writes `dossier.json` there.
