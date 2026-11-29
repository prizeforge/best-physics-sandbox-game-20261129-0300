// Tumbleyard input: mouse and touch controls for every tool, plus the
// keyboard shortcuts. The canvas reports pointer positions in world pixels.

import { SLINGSHOT, WORLD } from './config.js';
import { pointInBody } from './physics.js';

const TOOL_KEYS = { 1: 'ball', 2: 'crate', 3: 'plank', 4: 'wheel', 5: 'bomb', 6: 'grab', 7: 'erase' };

export function createInput(canvas, game) {
  const input = {
    tool: 'ball',
    mouse: { x: 0, y: 0, down: false },
    aiming: false,
    aimPoint: { x: SLINGSHOT.x, y: SLINGSHOT.y },
    grabbed: null,
    grabOffset: { x: 0, y: 0 },
    mouseTrail: [],
  };

  function toWorld(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * WORLD.width,
      y: ((e.clientY - rect.top) / rect.height) * WORLD.height,
    };
  }

  function topBodyAt(x, y) {
    const bodies = game.world.bodies;
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i];
      if (b.dead || b.isStatic) continue;
      if (pointInBody(b, x, y)) return b;
    }
    return null;
  }

  function launchFromAim() {
    const dx = SLINGSHOT.x - input.aimPoint.x;
    const dy = SLINGSHOT.y - input.aimPoint.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 12) return false;
    const vx = dx * SLINGSHOT.power;
    const vy = dy * SLINGSHOT.power;
    return game.tryLaunch(vx, vy);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!game.canPlay()) return;
    game.unlockSound();
    const p = toWorld(e);
    input.mouse = { x: p.x, y: p.y, down: true };
    input.mouseTrail = [{ x: p.x, y: p.y, t: performance.now() }];
    canvas.setPointerCapture(e.pointerId);
    const tool = input.tool;
    if (tool === 'ball') {
      const d = Math.hypot(p.x - SLINGSHOT.x, p.y - SLINGSHOT.y);
      if (d < 90) {
        input.aiming = true;
        input.aimPoint = { x: p.x, y: p.y };
      } else {
        game.status('Drag from the slingshot to aim. Click near the ball to grab it.');
      }
      return;
    }
    if (tool === 'grab') {
      const b = topBodyAt(p.x, p.y);
      if (b && game.canGrab(b)) {
        input.grabbed = b;
        input.grabOffset = { x: b.x - p.x, y: b.y - p.y };
        b.sleeping = false;
        b.sleepTimer = 0;
      }
      return;
    }
    if (tool === 'erase') {
      const b = topBodyAt(p.x, p.y);
      if (b) game.eraseBody(b);
      return;
    }
    game.placeTool(tool, p.x, p.y);
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = toWorld(e);
    input.mouse = { x: p.x, y: p.y, down: input.mouse.down };
    input.mouseTrail.push({ x: p.x, y: p.y, t: performance.now() });
    if (input.mouseTrail.length > 6) input.mouseTrail.shift();
    if (input.aiming) {
      let dx = p.x - SLINGSHOT.x;
      let dy = p.y - SLINGSHOT.y;
      const dist = Math.hypot(dx, dy);
      if (dist > SLINGSHOT.maxPull) {
        dx = (dx / dist) * SLINGSHOT.maxPull;
        dy = (dy / dist) * SLINGSHOT.maxPull;
      }
      input.aimPoint = { x: SLINGSHOT.x + dx, y: SLINGSHOT.y + dy };
    }
    if (input.grabbed) {
      const b = input.grabbed;
      const tx = p.x + input.grabOffset.x;
      const ty = p.y + input.grabOffset.y;
      b.vx = (tx - b.x) * 14;
      b.vy = (ty - b.y) * 14;
      b.av *= 0.7;
      b.sleeping = false;
    }
  });

  function endPointer(e) {
    if (input.aiming) {
      input.aiming = false;
      const ok = launchFromAim();
      if (!ok) game.status('That pull was too short to throw. Pull further back.');
    }
    input.grabbed = null;
    input.mouse.down = false;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const key = e.key.toLowerCase();
    if (TOOL_KEYS[e.key]) {
      game.setTool(TOOL_KEYS[e.key]);
      return;
    }
    if (key === 'p' || key === 'escape') game.togglePause();
    else if (key === 'r') game.restart();
    else if (key === 'm') game.toggleSound();
    else if (key === 'c') game.clearSpawned();
    else if (key === ' ') {
      e.preventDefault();
      game.togglePause();
    }
  });

  return input;
}

// Velocity the slingshot would give for the current pull.
export function launchVelocity(aimPoint) {
  return {
    x: (SLINGSHOT.x - aimPoint.x) * SLINGSHOT.power,
    y: (SLINGSHOT.y - aimPoint.y) * SLINGSHOT.power,
  };
}
