# Tumbleyard

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/prizeforge/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/prizeforge/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Tumbleyard — Build it, break it, topple the star.** A physics sandbox in the browser: a wobbly tower guards a golden star crate on a wooden platform. Drag to throw wrecking balls at it, stack crates and planks into ramps and bridges, roll wheels through the wreckage, or blow the whole thing up — and knock the star into the glowing goal pit. Ten balls per run, and a bomb costs a ball too. Pieces that fall off the platform score; the star is worth 500, plus a bonus for every ball left over.

Or ignore the challenge entirely: switch to Sandbox and stack, roll and explode as much as you like, with a gravity slider, wind, and no rules at all.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network: the game is plain static files under `game/`, with a hand-written 2D rigid-body engine (circles and rotated boxes, SAT collision, sequential impulses with friction, sleeping bodies, and a mouse spring for grabbing).

## How to play

- **Drag with the Ball tool** — throw a wrecking ball (slingshot: pull back, release). Click without dragging to drop it straight down.
- **Crate / Plank / Wheel** — click to spawn and stack pieces; build a ramp to roll the star into the pit.
- **Bomb** — click to blow things apart (costs one ball in a challenge).
- **Grab** — drag pieces around. The star crate cannot be carried in a challenge: it has to be knocked in.
- **Erase** — click a piece to remove it.
- **Gravity slider, Wind** — change the physics live, from moon gravity to double.
- **P** pause, **R** restart, **M** sound, **C** clear, **1–7** tools.

The HUD shows score, best score, balls left, and the goal. Win by landing the star crate in the goal pit; lose by running out of balls with the star still standing.

## Layout

- `game/` — the playable game: `index.html`, `style.css`, and `src/` split by job (`config.js` tuning, `physics.js` the engine, `world.js` rules and scoring, `render.js` drawing, `audio.js` synthesized sound, `input.js` controls, `shots.js` deterministic screenshot scenes, `main.js` loop)
- `screenshots/` — real renders of the game, taken in headless Chromium
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `shots.json` — the four screenshot scenes and their seeds

## Screenshots

The shots are deterministic stills of the real game, staged by `game/src/shots.js` through `?shot=collapse|sandbox|win|title&seed=7`:

```sh
node serve.ts
# then capture each ?shot= URL at 1280x720
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=sn67e14e&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
