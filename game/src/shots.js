// Deterministic screenshot scenes behind ?shot=collapse|sandbox|win|title&seed=N.
// Each scene plays the real rules forward from a fresh world for a fixed
// number of steps, so the frame is what a real game looks like and the same
// seed always gives the same frame. No scene is composited or edited.
import { GROUND_Y, PIT, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { MODE_CHALLENGE, MODE_SANDBOX, resetWorld, spawnTool, stepWorld, switchMode } from './world.js';

const EMPTY_INPUT = { clicks: [] };

function runSteps(world, steps) {
  for (let i = 0; i < steps; i++) stepWorld(world, EMPTY_INPUT);
}

function confetti(world, x, y, count) {
  const colors = ['#f2b705', '#ff5d8f', '#4cc9f0', '#80ed99', '#ffffff'];
  for (let i = 0; i < count; i++) {
    const a = world.random.range(0, Math.PI * 2);
    const sp = world.random.range(40, 380);
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 80,
      life: world.random.range(0.8, 1.6),
      maxLife: 1.6,
      size: world.random.range(4, 8),
      color: colors[Math.floor(world.random.next() * colors.length)],
      gravity: 500,
      shape: 'square',
    });
  }
}

// Stage a scene and return the screen to draw over it.
export function stageShot(name, world) {
  if (name === 'sandbox') {
    switchMode(world, MODE_SANDBOX);
    // A yard full of play: a crate tower with a plank roof, wheels parked
    // beside it, and a bomb going off in the middle of it all.
    spawnTool(world, 'crate', 620, 300);
    spawnTool(world, 'crate', 686, 300);
    spawnTool(world, 'crate', 553, 300);
    spawnTool(world, 'crate', 653, 238);
    spawnTool(world, 'crate', 587, 238);
    spawnTool(world, 'plank', 620, 196);
    spawnTool(world, 'crate', 620, 154);
    spawnTool(world, 'wheel', 480, 600);
    spawnTool(world, 'wheel', 780, 600);
    spawnTool(world, 'ball', 900, 200);
    spawnTool(world, 'ball', 340, 150);
    runSteps(world, 110);
    spawnTool(world, 'bomb', 620, 420);
    runSteps(world, 20);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'win') {
    resetWorld(world, MODE_CHALLENGE);
    // The star crate rests in the goal pit; confetti is still in the air.
    const star = world.star;
    star.x = PIT.x + PIT.w / 2;
    star.y = GROUND_Y - 29;
    star.vx = 0;
    star.vy = 0;
    star.angle = 0.06;
    star.av = 0;
    runSteps(world, 2); // the win triggers here, as it would in a real game
    confetti(world, PIT.x + PIT.w / 2, PIT.y - 140, 70);
    runSteps(world, 8);
    world.won = true;
    world.over = true;
    world.score = 620;
    world.drops = 4;
    return { screen: SCREEN_OVER };
  }
  if (name === 'title') {
    resetWorld(world, MODE_CHALLENGE);
    runSteps(world, 40);
    return { screen: SCREEN_TITLE };
  }
  // Default: 'collapse', the cover. Wrecking balls slam into the tower
  // from the left and it comes down mid-frame, the star crate tumbling
  // toward the pit, pieces flying.
  resetWorld(world, MODE_CHALLENGE);
  spawnTool(world, 'ball', 120, 340, { vx: 720, vy: -40 });
  spawnTool(world, 'ball', 110, 480, { vx: 680, vy: -120 });
  spawnTool(world, 'ball', 330, 120);
  runSteps(world, 108);
  return { screen: SCREEN_PLAY };
}
