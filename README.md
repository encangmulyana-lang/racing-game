[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/encangmulyana-lang/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/encangmulyana-lang/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Sunset Grand Prix — a top-down circuit racer

Entry for make.fun bounty `best-racing-game-20261202-2000` — make the best racing game. Top 50 share $100.

## The game

A complete top-down 2D circuit racer that plays offline in a desktop browser from static files. Drive the yellow car around a 12-corner circuit for 3 laps against three AI rivals (VEX, NOVA, ORIN).

- **The circuit**: a closed loop with a fast start straight, a sweeping east side, a top straight and a tight left-hand complex — recognisable from a single screenshot, with kerbs, a dashed centre line and a checkered start/finish line.
- **Driving**: arcade physics — acceleration, braking and reverse, speed-sensitive steering, handbrake drift (Space), grass run-off that slows you down, and a barrier beyond it. Skid marks, dust and sparks sell the speed.
- **Race**: 3-2-1 countdown, lap counter, live position, speed readout (km/h), lap and best-lap times, a progress bar and a minimap. Final lap callout, then a results table and restart (R).
- **Controls**: Arrow keys / WASD to drive, Space to drift, P to pause, Enter or click to start, R to race again. Mouse works on the title and finish screens.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no dependencies — `game/` is plain static files.

## Screenshots

`?shot=start`, `?shot=play` and `?shot=end` render deterministic scenes of the real game (same seed, same frame every time); `shots.json` lists them. The three screenshots in `screenshots/` are real renders of this code, taken in headless Chromium at 1280x720.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json`, the summary the judge reads, using the vendored `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `main.ts` — the entry program (copies the game, builds the dossier)
- `serve.ts` — tiny static server for local play
- `game/` — the playable game (`index.html` + `src/`: config, track spline, input, race simulation, renderer, screenshot scenes)
- `screenshots/` — 3 real renders (start, mid-race, finish)
- `shots.json` — the screenshot scenes
- `vendor/makefun-game.ts` — the make.fun game library, copied from the kit unchanged
