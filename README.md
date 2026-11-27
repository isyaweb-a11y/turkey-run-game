# Turkey Run — The Great Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/isyaweb-a11y/turkey-run-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/isyaweb-a11y/turkey-run-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Thanksgiving is coming, and one turkey has decided not to be dinner. **Turkey Run** is a
side-scrolling escape game: run 2,000 metres from the farmyard, through the barn, and out
of the kitchen while the farmer chases you with his pitchfork.

## How to play

- **SPACE / ↑ / W / click** — jump
- **↓ / S** — slide (duck under the swinging copper pots)
- **→ / D / Shift** — sprint (faster, but the farmer gains while you dawdle)
- **P / ESC** — pause, **M** — sound on/off

Jump the fences, pumpkins and hay bales. Dodge the carving knives as they fall and stick
in the ground. Time your jump over the oven's flame jets. Slide under the pots — never
jump into one. Eat corn to pull away from the farmer and feathers for a speed boost; a
slice of pie restores a life. Stumble and the farmer closes in — let him reach you and
it's dinner time. Cover 2,000m and the turkey escapes to the woods.

## The game

- `game/` — the playable game as static files: `index.html` plus `src/*.js`, no build step,
  no network. Open it with any static server, e.g. `python3 -m http.server` in `game/`.
- `game/src/` — one file per job: `config.js` (tuning and palette), `random.js` (seeded
  RNG), `input.js` (keyboard and pointer), `audio.js` (synthesised WebAudio sounds),
  `world.js` (rules, spawning, physics, the farmer's chase, the three stages),
  `render.js` (all the drawing), `shots.js` (the deterministic screenshot scenes),
  `main.js` (the loop and the screens).
- `screenshots/` — four real renders of the game's own code: title, farmyard run, kitchen
  run, and the escaped end screen.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and
  writes `dossier.json` with the kit's `vendor/makefun-game.ts` library.

Sound is synthesised live with WebAudio — no audio files are shipped.

## Run it

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Screenshot scenes (deterministic, same seed gives the same frame):

```sh
# open http://localhost:8080/?shot=start&seed=1   (title)
# open http://localhost:8080/?shot=play&seed=1    (farmyard run)
# open http://localhost:8080/?shot=kitchen&seed=1 (kitchen run)
# open http://localhost:8080/?shot=end&seed=1     (escaped end screen)
```

## Entry

- Competition: [Make the best turkey escape game](https://make.fun/bounty/turkey-run-game-01)
- License: MIT
