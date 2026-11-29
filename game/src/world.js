// The world: the yard, the tower, the rules. Physics lives in physics.js;
// this file decides what the game means: which mode is running, what the
// player is trying to do, what scores, and when the run is won or lost.
import {
  BODY_STYLE,
  BOMB_POWER,
  BOMB_RADIUS,
  DROPS_PER_RUN,
  GRAVITY,
  GROUND_Y,
  MATERIALS,
  MAX_BODIES,
  PIT,
  PLATFORM,
  SCORE_DROP_BONUS,
  SCORE_PIECE_FALL,
  SCORE_STAR,
  STEP,
  VIEW_W,
  WALL_L,
  WALL_R,
} from './config.js';
import { bodyAt, bodySpeed, createBody, stepBodies, wakeNear } from './physics.js';

export const EVENT_NONE = 0;
export const EVENT_SCORE = 1;
export const EVENT_WIN = 2;
export const EVENT_LOSE = 4;
export const EVENT_BOOM = 8;
export const EVENT_THUD = 16;
export const EVENT_POP = 32;

export const MODE_CHALLENGE = 'challenge';
export const MODE_SANDBOX = 'sandbox';

function staticBox(x, y, w, h) {
  return createBody('box', x, y, {
    hw: w / 2,
    hh: h / 2,
    isStatic: true,
    rest: 0.1,
    fric: 0.8,
    mat: 'stone',
  });
}

function spawnBody(world, kind, x, y, opts = {}) {
  const style = BODY_STYLE[kind];
  const mat = MATERIALS[style.mat];
  const body = createBody(
    style.kind,
    x,
    y,
    {
      r: style.r,
      hw: style.w / 2,
      hh: style.h / 2,
      density: mat.density,
      rest: mat.rest,
      fric: mat.fric,
      mat: style.mat,
      angle: opts.angle ?? 0,
      vx: opts.vx ?? 0,
      vy: opts.vy ?? 0,
      grain: world.random.next(),
      tower: !!opts.tower,
      star: kind === 'star',
    },
  );
  world.bodies.push(body);
  return body;
}

// The tower: a narrow one-wide column, six pieces tall, with the golden
// star crate on top. A column like this stands fine on its own but comes
// down the moment a wrecking ball clips it, which is the whole game. A
// little seeded jitter keeps every run from toppling the same way.
function buildTower(world) {
  const top = PLATFORM.y - PLATFORM.h / 2;
  const cx = PLATFORM.x + PLATFORM.w / 2;
  const j = () => world.random.range(-1, 1);
  spawnBody(world, 'crate', cx + j(), top - 31, { tower: true });
  spawnBody(world, 'crate', cx + j(), top - 93, { tower: true });
  spawnBody(world, 'plank', cx + j(), top - 134, { tower: true });
  spawnBody(world, 'crate', cx + j(), top - 175, { tower: true });
  spawnBody(world, 'plank', cx + j(), top - 216, { tower: true });
  spawnBody(world, 'star', cx + j(), top - 255, { tower: true });
}

export function createWorld(random) {
  const world = {
    random,
    bodies: [],
    particles: [],
    mode: MODE_CHALLENGE,
    score: 0,
    drops: DROPS_PER_RUN,
    won: false,
    lost: false,
    over: false,
    gravityScale: 1,
    windOn: false,
    time: 0,
    shake: 0,
    flash: 0,
    settleTimer: 0,
    star: null,
    dragBody: null,
    dragX: 0,
    dragY: 0,
    message: '',
    messageTimer: 0,
  };
  resetWorld(world, MODE_CHALLENGE);
  return world;
}

export function resetWorld(world, mode) {
  world.bodies = [];
  world.particles = [];
  world.mode = mode;
  world.score = 0;
  world.drops = DROPS_PER_RUN;
  world.won = false;
  world.lost = false;
  world.over = false;
  world.time = 0;
  world.shake = 0;
  world.flash = 0;
  world.settleTimer = 0;
  world.dragBody = null;
  world.message = '';
  world.messageTimer = 0;
  // The yard itself: floor, side walls, the platform and a backstop behind
  // the pit so a wild ball cannot leave the frame.
  world.bodies.push(staticBox(VIEW_W / 2, GROUND_Y + 40, VIEW_W + 200, 80));
  world.bodies.push(staticBox(WALL_L - 20, 360, 40, 720));
  world.bodies.push(staticBox(WALL_R + 20, 360, 40, 720));
  world.bodies.push(staticBox(PLATFORM.x + PLATFORM.w / 2, PLATFORM.y, PLATFORM.w, PLATFORM.h));
  // A tall backstop behind the pit, so a star blasted right lands in the
  // pit instead of flying out of the yard.
  world.bodies.push(staticBox(PIT.x + PIT.w + 14, GROUND_Y - 110, 28, 260));
  if (mode === MODE_CHALLENGE) {
    buildTower(world);
    world.star = world.bodies.find((b) => b.star);
  } else {
    world.star = null;
  }
}

export function switchMode(world, mode) {
  resetWorld(world, mode);
}

function addParticles(world, x, y, count, opts) {
  for (let i = 0; i < count; i++) {
    const a = world.random.range(0, Math.PI * 2);
    const sp = world.random.range(opts.minSpeed ?? 60, opts.maxSpeed ?? 320);
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp + (opts.vx ?? 0),
      vy: Math.sin(a) * sp + (opts.vy ?? -80),
      life: world.random.range(0.4, opts.life ?? 0.9),
      maxLife: opts.life ?? 0.9,
      size: world.random.range(3, opts.size ?? 7),
      color: opts.colors[Math.floor(world.random.next() * opts.colors.length)],
      gravity: opts.gravity ?? 500,
      shape: opts.shape ?? 'square',
    });
  }
}

export function explode(world, x, y) {
  wakeNear(world.bodies, x, y, BOMB_RADIUS + 120);
  for (const b of world.bodies) {
    if (b.isStatic || b.dead) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const d = Math.hypot(dx, dy);
    if (d > BOMB_RADIUS || d === 0) continue;
    const force = BOMB_POWER * (1 - d / BOMB_RADIUS) + 180;
    b.vx += (dx / d) * force;
    b.vy += (dy / d) * force - 160;
    b.av += world.random.range(-4, 4);
  }
  addParticles(world, x, y, 42, {
    colors: ['#ff9f1c', '#ff5d3b', '#ffd23f', '#6b6b6b', '#3a3a3a'],
    maxSpeed: 520,
    life: 0.8,
    size: 9,
  });
  addParticles(world, x, y, 18, {
    colors: ['#fff3b0', '#ffd23f'],
    maxSpeed: 200,
    life: 0.5,
    size: 5,
    shape: 'circle',
  });
  world.shake = 14;
  world.flash = 0.5;
}

function starInPit(world) {
  const s = world.star;
  if (!s || s.dead) return false;
  // The star counts when it has come to rest over the pit, even if it is
  // perched on the rubble of the tower: low, slow and above the pit floor.
  // A star merely flying over the pit at speed does not count.
  return (
    s.x > PIT.x + 10 &&
    s.x < PIT.x + PIT.w - 10 &&
    s.y > PIT.y - 110 &&
    s.y < PIT.y + 10 &&
    bodySpeed(s) < 150
  );
}

function anyBodyMoving(world) {
  // 60 px/s is effectively still for a game over check: a crate rocking
  // on a corner at 35 px/s must not hold the run open forever.
  for (const b of world.bodies) {
    if (!b.isStatic && !b.dead && bodySpeed(b) > 60) return true;
  }
  return false;
}

export function spawnTool(world, tool, x, y, opts = {}) {
  if (world.over) return false;
  if (tool === 'bomb') {
    // A bomb costs a ball in a challenge: one currency for every weapon.
    if (world.mode === MODE_CHALLENGE) {
      if (world.drops <= 0) {
        world.message = 'Out of wrecking balls!';
        world.messageTimer = 1.6;
        return false;
      }
      world.drops -= 1;
    }
    explode(world, x, y);
    return true;
  }
  if (tool === 'grab' || tool === 'erase') return false;
  // Keep the yard readable: the oldest loose piece goes when the cap hits.
  const dynamic = world.bodies.filter((b) => !b.isStatic && !b.dead && !b.star);
  if (world.bodies.filter((b) => !b.dead).length >= MAX_BODIES && dynamic.length > 0) {
    dynamic[0].dead = true;
  }
  if (world.mode === MODE_CHALLENGE && tool === 'ball') {
    if (world.drops <= 0) {
      world.message = 'Out of wrecking balls!';
      world.messageTimer = 1.6;
      return false;
    }
    world.drops -= 1;
  }
  const body = spawnBody(world, tool, x, y, {
    angle: world.random.range(-0.12, 0.12),
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
  });
  wakeNear(world.bodies, x, y, 140);
  addParticles(world, x, y, 8, {
    colors: ['#ffffff', '#c8d2de'],
    maxSpeed: 120,
    life: 0.4,
    size: 4,
    shape: 'circle',
    gravity: 0,
  });
  return body;
}

export function eraseAt(world, x, y) {
  const b = bodyAt(world.bodies, x, y);
  if (!b) return false;
  if (b.star && world.mode === MODE_CHALLENGE) {
    world.message = 'The star crate cannot be erased in a challenge!';
    world.messageTimer = 1.8;
    return false;
  }
  b.dead = true;
  wakeNear(world.bodies, b.x, b.y, 180);
  addParticles(world, b.x, b.y, 10, {
    colors: ['#d9a05b', '#7d5222'],
    maxSpeed: 160,
    life: 0.5,
    size: 5,
    gravity: 300,
  });
  return true;
}

export function clearLoose(world) {
  for (const b of world.bodies) {
    if (!b.isStatic && !b.star) b.dead = true;
  }
  world.particles = [];
  if (world.mode === MODE_CHALLENGE) {
    // Clearing rebuilds the tower: it is a fresh attempt, not a shortcut.
    resetWorld(world, MODE_CHALLENGE);
  }
}

// One fixed step. `input` carries the frame's clicks and the pointer.
export function stepWorld(world, input) {
  let events = EVENT_NONE;
  world.time += STEP;
  if (world.messageTimer > 0) world.messageTimer -= STEP;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - STEP * 30);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - STEP * 1.4);

  for (const click of input.clicks) {
    if (click.tool === 'erase') {
      if (eraseAt(world, click.x, click.y)) events |= EVENT_POP;
    } else if (click.tool === 'grab') {
      // Grab is handled live by the pointer, not by a click.
    } else {
      const made = spawnTool(world, click.tool, click.x, click.y);
      if (made === true) events |= EVENT_BOOM;
      else if (made) events |= EVENT_POP;
    }
  }
  for (const launch of input.launches ?? []) {
    const made = spawnTool(world, 'ball', launch.x, launch.y, { vx: launch.vx, vy: launch.vy });
    if (made) events |= EVENT_POP;
  }

  const wind = world.windOn ? Math.sin(world.time * 0.7) * 160 : 0;
  const drag = world.dragBody
    ? { body: world.dragBody, x: world.dragX, y: world.dragY }
    : null;
  const { hardest } = stepBodies(world.bodies, STEP, {
    gravity: GRAVITY * world.gravityScale,
    wind,
    drag,
  });
  if (hardest > 26) events |= EVENT_THUD;

  // Particles drift and fade.
  for (const p of world.particles) {
    p.life -= STEP;
    p.vy += p.gravity * STEP;
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  world.bodies = world.bodies.filter((b) => !b.dead);

  if (!world.over && world.mode === MODE_CHALLENGE) {
    // A tower piece scores the moment it lands on the grass, off the platform.
    for (const b of world.bodies) {
      if (b.tower && !b.star && !b.scored && !b.isStatic) {
        const offPlatform =
          b.y > PLATFORM.y + 90 || b.x < PLATFORM.x - 40 || b.x > PLATFORM.x + PLATFORM.w + 40;
        if (offPlatform) {
          b.scored = true;
          world.score += SCORE_PIECE_FALL;
          events |= EVENT_SCORE;
        }
      }
    }
    if (starInPit(world)) {
      world.won = true;
      world.over = true;
      world.score += SCORE_STAR + world.drops * SCORE_DROP_BONUS;
      events |= EVENT_WIN;
      for (let i = 0; i < 90; i++) {
        addParticles(world, PIT.x + PIT.w / 2, PIT.y - 120, 1, {
          colors: ['#f2b705', '#ff5d8f', '#4cc9f0', '#80ed99', '#ffffff'],
          minSpeed: 40,
          maxSpeed: 380,
          life: 1.6,
          size: 7,
        });
      }
    } else if (world.drops <= 0) {
      // Out of balls: the run ends once everything has settled.
      if (!anyBodyMoving(world)) {
        world.settleTimer += STEP;
        if (world.settleTimer > 1.2) {
          world.lost = true;
          world.over = true;
          events |= EVENT_LOSE;
        }
      } else {
        world.settleTimer = 0;
      }
    }
  }
  return events;
}

export function goalText(world) {
  if (world.mode === MODE_SANDBOX) return 'Free play: build anything, break everything';
  if (world.won) return 'Star secured! The yard is yours.';
  if (world.lost) return 'Out of balls and the star never fell. Try again!';
  return `Topple the star crate into the glowing pit — ${world.drops} ball${world.drops === 1 ? '' : 's'} left`;
}

export function towerStanding(world) {
  let standing = 0;
  let total = 0;
  for (const b of world.bodies) {
    if (b.tower && !b.star) {
      total++;
      if (b.y < PLATFORM.y + 40 && b.x > PLATFORM.x - 20 && b.x < PLATFORM.x + PLATFORM.w + 20) standing++;
    }
  }
  return { standing, total };
}
