[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/udinudin893/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/udinudin893/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Backyard Cup — Five-a-Side

An original top-down five-a-side soccer game that runs in a desktop browser
from static files, with no build step and no network requests. Two invented
clubs — the Embers and the Mariners — play a two-minute match on a striped
rec-ground pitch: passing, pressing, shooting, stamina, a keeper who dives,
a crowd that reacts to goals, and a full-time whistle with a result report.

## Play it

```
node serve.ts
```

then open http://localhost:8080 in desktop Chrome. Click or press Enter to
kick off. You play the Embers (red):

- Move: WASD or arrow keys
- Sprint: Shift (watch the stamina gauge — tired legs lose their top gear)
- Pass: J, or right-click toward the team-mate you want
- Shoot: hold K, Space or the left mouse button to charge, release to fire
- After full time: R plays again

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged.
- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/` — the game itself, one job per file:
  - `config.js` — pitch geometry, teams, physics and match length
  - `random.js` — a seeded RNG so staged scenes are reproducible
  - `input.js` — keyboard and mouse state
  - `audio.js` — WebAudio-synth sound: crowd bed, kicks, whistle, cheers
  - `ball.js` — ball physics, posts, boundaries and goal detection
  - `players.js` — footballer movement, facing and stamina
  - `ai.js` — pressing, support runs, carrier decisions, the keepers
  - `match.js` — score, clock and the title/kickoff/play/goal/full-time flow
  - `render.js` — the pitch, kits, scoreboard, banners and result report
  - `shots.js` — staged screenshot scenes (`?shot=attack` and friends)
  - `main.js` — boot and the frame loop
- `screenshots/` — four renders of the game taken from those scenes.

## Hand it in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

writes `out/game`, `out/screenshots` and `out/dossier.json`.
