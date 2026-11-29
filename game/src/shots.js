// Tumbleyard screenshot scenes: deterministic setups the maker captures
// through ?shot=collapse|sandbox|win|title. Each one stages the real game
// and lets it run a beat so the picture shows motion, not a still life.

import { WORLD, LEVEL, SLINGSHOT } from './config.js';
import { makeBox, makeCircle, explodeAt } from './physics.js';
import { spawnCrate, spawnPlank, spawnWheel, burst, confetti, detonate } from './world.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = parseInt(params.get('seed') || '7', 10) || 7;
  return { shot, seed };
}

// Stage a scene, then return how many milliseconds the page should run
// before the screenshot is taken.
export function setupShot(game, name, seed) {
  const world = game.world;
  const rand = mulberry32(seed);
  if (name === 'title') {
    game.showTitle();
    scatterRubble(game, rand, 5);
    return 400;
  }
  if (name === 'sandbox') {
    game.startMode('sandbox');
    buildSandboxYard(game, rand);
    return 1100;
  }
  if (name === 'win') {
    game.startMode('challenge');
    // Drop the star straight into the pit and celebrate.
    world.star.x = (WORLD.pitLeft + WORLD.pitRight) / 2;
    world.star.y = WORLD.pitFloor - 30;
    world.star.vx = 0;
    world.star.vy = 0;
    world.star.angle = 0.1;
    world.score = 685;
    confetti(world, (WORLD.pitLeft + WORLD.pitRight) / 2, WORLD.groundTop - 60);
    game.winGame(true);
    return 700;
  }
  // collapse: the cover. A ball smashes the tower mid-flight while a bomb
  // goes off at its base, so the frame catches the wreck in motion.
  game.startMode('challenge');
  const ball = makeCircle(300, 430, SLINGSHOT.ballRadius, {
    kind: 'ball', mass: 6, color: '#3a414d', fric: 0.4, rest: 0.15,
  });
  ball.vx = 780;
  ball.vy = -60;
  world.bodies.push(ball);
  world.activeBall = ball;
  const bomb = makeCircle(LEVEL.platformX - 120, LEVEL.platformY - 60, 20, {
    kind: 'bomb', mass: 1.2, color: '#22242a', fric: 0.5, rest: 0.2,
  });
  bomb.fuse = 0.25;
  world.bodies.push(bomb);
  scatterRubble(game, rand, 4);
  return 950;
}

function scatterRubble(game, rand, count) {
  const world = game.world;
  for (let i = 0; i < count; i++) {
    const x = 320 + rand() * 560;
    const y = WORLD.groundTop - 30 - rand() * 40;
    const kind = i % 3;
    let b;
    if (kind === 0) b = spawnCrate(world, x, y);
    else if (kind === 1) b = spawnPlank(world, x, y);
    else b = spawnWheel(world, x, y);
    b.angle = (rand() - 0.5) * 1.2;
    b.vx = (rand() - 0.5) * 120;
    b.av = (rand() - 0.5) * 4;
  }
}

function buildSandboxYard(game, rand) {
  const world = game.world;
  // A plank ramp from the platform down to the dirt.
  const ramp = makeBox(880, 560, 260, 18, {
    kind: 'plank', mass: 1.4, angle: 0.35, color: '#c98f4e', fric: 0.6, rest: 0.1,
  });
  world.bodies.push(ramp);
  // A little crate pyramid beside the tower.
  const c = LEVEL.crate;
  const baseY = WORLD.groundTop - c / 2;
  for (const [x, y] of [[300, baseY], [356, baseY], [328, baseY - c - 2]]) {
    const b = spawnCrate(world, x, y);
    b.angle = (rand() - 0.5) * 0.08;
  }
  // Wheels rolling down the ramp and across the dirt.
  const w1 = spawnWheel(world, 800, 480);
  w1.vx = 260;
  w1.av = 6;
  const w2 = spawnWheel(world, 420, WORLD.groundTop - 30);
  w2.vx = 190;
  w2.av = 5;
  // A ball resting on the slingshot, ready to throw.
  const ball = makeCircle(420, 300, SLINGSHOT.ballRadius, {
    kind: 'ball', mass: 6, color: '#3a414d', fric: 0.4, rest: 0.15,
  });
  ball.vx = 320;
  ball.vy = 40;
  world.bodies.push(ball);
  burst(world, 640, 420, 12, ['#cbb98f', '#d99a55'], 120);
}
