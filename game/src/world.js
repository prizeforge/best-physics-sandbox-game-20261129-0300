// Tumbleyard world: the level, the rules, scoring, bombs and particles.
// Owns the body list and everything the game mode decides.

import { WORLD, LEVEL, CHALLENGE, COLORS, SLINGSHOT } from './config.js';
import { makeBody, makeBox, makeCircle, bodySpeed, explodeAt } from './physics.js';

export function createWorld() {
  return {
    bodies: [],
    particles: [],
    ballsLeft: CHALLENGE.balls,
    ballsUsed: 0,
    score: 0,
    best: 0,
    mode: 'challenge',
    gravityScale: 1,
    wind: 0,
    time: 0,
    star: null,
    activeBall: null,
    settleTimer: 0,
    message: 'Knock the star into the pit!',
    flashes: [],
  };
}

export function buildStatics(world) {
  const g = WORLD.groundTop;
  // Ground left of the pit, ground right of the pit, pit floor, pit walls are the ground edges.
  world.bodies.push(makeBox(WORLD.pitLeft / 2, g + 50, WORLD.pitLeft, 100, {
    kind: 'ground', isStatic: true, color: COLORS.dirt, fric: 0.9, rest: 0,
  }));
  const rightW = WORLD.width - WORLD.pitRight;
  world.bodies.push(makeBox(WORLD.pitRight + rightW / 2, g + 50, rightW, 100, {
    kind: 'ground', isStatic: true, color: COLORS.dirt, fric: 0.9, rest: 0,
  }));
  const pitW = WORLD.pitRight - WORLD.pitLeft;
  world.bodies.push(makeBox(WORLD.pitLeft + pitW / 2, WORLD.pitFloor + 14, pitW, 28, {
    kind: 'pitfloor', isStatic: true, color: '#5d7a44', fric: 0.9, rest: 0,
  }));
  // Invisible side walls keep pieces in the yard.
  world.bodies.push(makeBox(-30, 360, 60, 720, { kind: 'wall', isStatic: true, color: '#000', fric: 0.4, rest: 0.2 }));
  world.bodies.push(makeBox(WORLD.width + 30, 360, 60, 720, { kind: 'wall', isStatic: true, color: '#000', fric: 0.4, rest: 0.2 }));
  // The wooden platform the tower stands on.
  world.bodies.push(makeBox(LEVEL.platformX, LEVEL.platformY, LEVEL.platformW, LEVEL.platformH, {
    kind: 'platform', isStatic: true, color: COLORS.platform, fric: 0.8, rest: 0,
  }));
  // Legs under the platform so it reads as a built structure.
  world.bodies.push(makeBox(LEVEL.platformX - 140, LEVEL.platformY + 72, 22, 120, {
    kind: 'platform', isStatic: true, color: '#8a5424', fric: 0.8, rest: 0,
  }));
  world.bodies.push(makeBox(LEVEL.platformX + 140, LEVEL.platformY + 72, 22, 120, {
    kind: 'platform', isStatic: true, color: '#8a5424', fric: 0.8, rest: 0,
  }));
}

export function buildTower(world) {
  const c = LEVEL.crate;
  const top = LEVEL.platformY - LEVEL.platformH / 2;
  const cx = LEVEL.platformX;
  const rows = [
    [cx - c - 4, cx, cx + c + 4],
    [cx - c / 2 - 2, cx + c / 2 + 2],
    [cx],
  ];
  for (let r = 0; r < rows.length; r++) {
    for (const x of rows[r]) {
      const y = top - c / 2 - r * c;
      world.bodies.push(makeBox(x, y, c, c, {
        kind: 'crate', mass: 2.2, color: COLORS.crate, fric: 0.7, rest: 0.05,
      }));
    }
  }
  const starY = top - rows.length * c - LEVEL.starSize / 2;
  const star = makeBox(cx, starY, LEVEL.starSize, LEVEL.starSize, {
    kind: 'star', mass: 1.6, color: COLORS.star, fric: 0.5, rest: 0.1,
  });
  world.bodies.push(star);
  world.star = star;
  // A couple of planks lying flat on the dirt, so the first shot has
  // something to smash without the tower starting broken.
  world.bodies.push(makeBox(320, WORLD.groundTop - LEVEL.plankH / 2, LEVEL.plankW, LEVEL.plankH, {
    kind: 'plank', mass: 1.4, color: COLORS.plank, fric: 0.6, rest: 0.1,
  }));
  world.bodies.push(makeBox(930, WORLD.groundTop - LEVEL.plankH / 2, LEVEL.plankW, LEVEL.plankH, {
    kind: 'plank', mass: 1.4, color: COLORS.plank, fric: 0.6, rest: 0.1,
  }));
}

export function resetWorld(world, mode) {
  world.bodies = [];
  world.particles = [];
  world.flashes = [];
  world.ballsLeft = mode === 'sandbox' ? Infinity : CHALLENGE.balls;
  world.ballsUsed = 0;
  world.score = 0;
  world.mode = mode;
  world.time = 0;
  world.activeBall = null;
  world.settleTimer = 0;
  world.message = mode === 'sandbox'
    ? 'Sandbox: build anything. No rules, no balls to count.'
    : 'Knock the star into the pit!';
  buildStatics(world);
  buildTower(world);
}

export function spawnCrate(world, x, y) {
  const b = makeBox(x, y, LEVEL.crate, LEVEL.crate, {
    kind: 'crate', mass: 2.2, color: COLORS.crate, fric: 0.7, rest: 0.05,
  });
  world.bodies.push(b);
  return b;
}

export function spawnPlank(world, x, y) {
  const b = makeBox(x, y, LEVEL.plankW, LEVEL.plankH, {
    kind: 'plank', mass: 1.4, color: COLORS.plank, fric: 0.6, rest: 0.1,
  });
  world.bodies.push(b);
  return b;
}

export function spawnWheel(world, x, y) {
  const b = makeCircle(x, y, LEVEL.wheelR, {
    kind: 'wheel', mass: 1.8, color: COLORS.wheel, fric: 0.35, rest: 0.35,
  });
  world.bodies.push(b);
  return b;
}

export function spawnBomb(world, x, y) {
  const b = makeCircle(x, y, 20, {
    kind: 'bomb', mass: 1.2, color: COLORS.bomb, fric: 0.5, rest: 0.2,
  });
  b.fuse = 1.6;
  world.bodies.push(b);
  return b;
}

export function launchBall(world, vx, vy) {
  const ball = makeCircle(SLINGSHOT.x, SLINGSHOT.y, SLINGSHOT.ballRadius, {
    kind: 'ball', mass: 6, color: COLORS.ball, fric: 0.4, rest: 0.15,
  });
  ball.vx = vx;
  ball.vy = vy;
  ball.bornAt = world.time;
  world.bodies.push(ball);
  world.activeBall = ball;
  world.ballsUsed++;
  if (world.mode === 'challenge') world.ballsLeft--;
  return ball;
}

export function detonate(world, bomb) {
  bomb.dead = true;
  explodeAt(world.bodies, bomb.x, bomb.y, 190, 1050);
  burst(world, bomb.x, bomb.y, 46, ['#ff9d2e', '#ff5a2e', '#ffd34d', '#6b6f7a'], 340);
  world.flashes.push({ x: bomb.x, y: bomb.y, r: 30, life: 0.22, max: 0.22 });
  return true;
}

export function burst(world, x, y, count, colors, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.25 + Math.random() * 0.75);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - speed * 0.25,
      life: 0.45 + Math.random() * 0.55,
      max: 1,
      size: 2 + Math.random() * 4.5,
      color: colors[(Math.random() * colors.length) | 0],
      grav: 500,
      shape: Math.random() < 0.3 ? 'rect' : 'dot',
      angle: Math.random() * Math.PI,
      av: (Math.random() - 0.5) * 12,
    });
  }
}

export function confetti(world, x, y) {
  const colors = ['#ffd34d', '#ff8c42', '#7ec850', '#5ab8e6', '#ff6b9d'];
  for (let i = 0; i < 90; i++) {
    world.particles.push({
      x: x + (Math.random() - 0.5) * 220,
      y: y - Math.random() * 120,
      vx: (Math.random() - 0.5) * 160,
      vy: -60 - Math.random() * 220,
      life: 1.2 + Math.random() * 1.4,
      max: 2.6,
      size: 4 + Math.random() * 5,
      color: colors[(Math.random() * colors.length) | 0],
      grav: 320,
      shape: 'rect',
      angle: Math.random() * Math.PI,
      av: (Math.random() - 0.5) * 10,
    });
  }
}

export function dustPuff(world, x, y, n) {
  for (let i = 0; i < n; i++) {
    world.particles.push({
      x: x + (Math.random() - 0.5) * 24,
      y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 90,
      vy: -20 - Math.random() * 70,
      life: 0.4 + Math.random() * 0.4,
      max: 0.8,
      size: 3 + Math.random() * 5,
      color: '#cbb98f',
      grav: 140,
      shape: 'dot',
      angle: 0,
      av: 0,
    });
  }
}

export function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle += p.av * dt;
    if (p.y > WORLD.groundTop + 2 && p.vy > 0) {
      p.y = WORLD.groundTop + 2;
      p.vy *= -0.3;
      p.vx *= 0.7;
    }
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const f of world.flashes) f.life -= dt;
  world.flashes = world.flashes.filter((f) => f.life > 0);
}

export function updateBombs(world, dt, onDetonate) {
  for (const b of [...world.bodies]) {
    if (b.dead || b.kind !== 'bomb') continue;
    b.fuse -= dt;
    if (b.fuse <= 0) {
      detonate(world, b);
      if (onDetonate) onDetonate(b);
    }
  }
  world.bodies = world.bodies.filter((b) => !b.dead);
}

// Rubble points: a tower piece that ends up on the dirt scores once.
export function scoreRubble(world) {
  for (const b of world.bodies) {
    if (b.dead || b.isStatic || b.scored) continue;
    if (b.kind !== 'crate' && b.kind !== 'plank' && b.kind !== 'wheel') continue;
    if (b.y > WORLD.groundTop - 30 && (b.x < WORLD.pitLeft - 20 || b.x > WORLD.pitRight + 20)) {
      b.scored = true;
      world.score += CHALLENGE.rubblePoints;
    }
  }
}

export function starInPit(world) {
  const s = world.star;
  if (!s || s.dead) return false;
  return s.x > WORLD.pitLeft + 18 && s.x < WORLD.pitRight - 18 && s.y > WORLD.groundTop + 6;
}

export function allSettled(world) {
  for (const b of world.bodies) {
    if (b.isStatic || b.dead) continue;
    if (!b.sleeping && bodySpeed(b) > 32) return false;
  }
  return true;
}

// Returns 'won', 'lost', or null. Only the challenge mode can end.
export function checkEnd(world) {
  if (world.mode !== 'challenge') return null;
  if (starInPit(world)) return 'won';
  const ballGone = !world.activeBall || world.activeBall.dead || world.activeBall.y > WORLD.height + 80;
  if (world.ballsLeft <= 0 && ballGone && allSettled(world)) {
    world.settleTimer += 1 / 60;
    if (world.settleTimer > 0.9) return 'lost';
  } else {
    world.settleTimer = 0;
  }
  return null;
}

export function clearSpawned(world) {
  const keep = new Set(['ground', 'pitfloor', 'wall', 'platform', 'star']);
  world.bodies = world.bodies.filter((b) => b.isStatic || keep.has(b.kind) || b.kind === 'ball');
  // Rebuild the tower pieces that were cleared away with the rubble.
  // The old star goes too, so the fresh tower brings exactly one star.
  const hasTower = world.bodies.some((b) => b.kind === 'crate');
  if (!hasTower) {
    world.bodies = world.bodies.filter((b) => b.kind !== 'star');
    world.star = null;
    buildTower(world);
  }
}

export function removeBody(world, body) {
  if (body.kind === 'star') return false;
  if (body.isStatic) return false;
  body.dead = true;
  world.bodies = world.bodies.filter((b) => !b.dead);
  return true;
}
