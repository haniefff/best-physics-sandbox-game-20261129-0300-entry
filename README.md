# best-physics-sandbox-game-20261129-0300-entry

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/haniefff/best-physics-sandbox-game-20261129-0300-entry/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/haniefff/best-physics-sandbox-game-20261129-0300-entry/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Tumbleworks** — a 2D physics sandbox game. Build towers, bridges and carts from wood blocks, planks, balls, wheels and a heavy wrecker ball, then knock them down. A custom physics engine written from scratch (gravity, circle/box collisions, stacking, friction, restitution, sleeping bodies), free-build mode plus three knock-down challenge levels, dust and impact effects, and synthesised WebAudio thuds. Runs offline in a desktop browser from static files.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and play with mouse and keyboard.

## How to play

- Pick a part in the toolbar, click the yard to place it. `R` rotates the preview.
- Drag any part to move or throw it. The Pin tool bolts a part in place; the Eraser removes it (or right-click).
- Challenge mode: knock every red target crate below the red line using as few parts as you can — fewer parts and faster clears earn more stars.
- Keys: `1`–`8` tools · `Space` pause · `R` rotate · `C` clear · `G` velocity arrows · `H` help.

## Layout

- `game/` — the game itself: `index.html` plus `src/` modules (`main.js`, `physics.js`, `world.js`, `render.js`, `input.js`, `effects.js`, `audio.js`, `levels.js`, `ui.js`). No libraries, no network.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to the output dir and writes `dossier.json`.
- `screenshots/` — 4 screenshots, real renders of the game (see `shots.json` for the `?shot=` scene each one shows).
- `DESIGN.md` — the design notes for this game.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
