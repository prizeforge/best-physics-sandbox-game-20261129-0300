# Tumbleyard

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/prizeforge/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/prizeforge/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Tumbleyard — Build it, break it, topple the star.** A 2D physics sandbox that runs
offline in a desktop browser. A wobbly tower guards a golden star on a wooden platform:
drag the slingshot to fling wrecking balls at it, stack crates and planks into ramps and
bridges, roll wheels through the wreckage, or blow the whole thing up, and knock the star
into the glowing goal pit. Five balls per run in Challenge mode, and a bomb costs a ball.

Or open Sandbox mode and ignore the rules: stack, roll, and explode as much as you like,
with a gravity slider and wind to bend the physics live.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network, no
libraries: the game is plain static files under `game/`, with a hand-written 2D
rigid-body engine (circles and rotated boxes, SAT collision, sequential impulses with
friction, sleeping bodies, and a mouse spring for grabbing).

## How to play

- **Ball (1)** — drag from the slingshot to aim, release to throw. The dotted arc previews the flight.
- **Crate (2) / Plank (3) / Wheel (4)** — click to spawn and stack pieces; build a ramp to roll the star into the pit.
- **Bomb (5)** — click to plant it; it blows after a short fuse (costs one ball in Challenge).
- **Grab (6)** — drag pieces around. The star cannot be carried in Challenge: it has to be knocked in.
- **Erase (7)** — click a piece to remove it.
- **Gravity, Wind** — change the physics live, from moon gravity to double.
- **P** pause, **R** restart, **M** sound, **C** clear, **Space** pause.

Win by landing the star in the goal pit (500 points, plus 50 per ball left over); pieces that
tumble onto the dirt score 25 each. Lose by running out of balls with the star still standing.

## Layout

- `game/` — the playable game: `index.html`, `style.css`, and `src/` split by job
  (`config.js` tuning, `physics.js` the engine, `world.js` rules and scoring, `render.js`
  drawing, `audio.js` synthesized sound, `input.js` controls, `shots.js` screenshot scenes,
  `main.js` loop and HUD)
- `screenshots/` — real renders of the game, taken in headless Chromium
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `shots.json` — the four screenshot scenes

## Screenshots

The shots are staged by `game/src/shots.js` through `?shot=collapse|sandbox|win|title`:

```sh
node serve.ts
# then capture each ?shot= URL at 1280x720
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=sn67e14e&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
