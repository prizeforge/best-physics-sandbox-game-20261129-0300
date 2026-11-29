// Everything the eye sees: the yard, the sky, the bodies, the particles and
// the goal pit. The HUD and toolbar are DOM (see index.html); this file only
// paints the canvas, so a screenshot shows the game and its chrome together.
import { GROUND_Y, MATERIALS, PIT, PLATFORM, VIEW_H, VIEW_W } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CLOUDS = [
  { x: 120, y: 90, s: 1.0, v: 6 },
  { x: 480, y: 60, s: 0.7, v: 9 },
  { x: 820, y: 120, s: 1.2, v: 5 },
  { x: 1100, y: 70, s: 0.8, v: 8 },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStar(ctx, cx, cy, r, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawSky(ctx, world) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#7ec8e3');
  sky.addColorStop(0.55, '#a8dcf0');
  sky.addColorStop(0.8, '#ffe8b3');
  sky.addColorStop(1, '#ffd194');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Low sun, warm and big.
  const sun = ctx.createRadialGradient(1120, 130, 10, 1120, 130, 120);
  sun.addColorStop(0, 'rgba(255, 244, 190, 0.95)');
  sun.addColorStop(0.4, 'rgba(255, 214, 110, 0.55)');
  sun.addColorStop(1, 'rgba(255, 214, 110, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(980, 0, 300, 280);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(1120, 130, 42, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drift with the clock.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const c of CLOUDS) {
    const x = ((c.x + world.time * c.v) % (VIEW_W + 240)) - 120;
    ctx.beginPath();
    ctx.ellipse(x, c.y, 62 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 34 * c.s, c.y + 6, 44 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 36 * c.s, c.y + 7, 40 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills and a fence, so the yard feels like a place, not a void.
  ctx.fillStyle = '#8fc98a';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.quadraticCurveTo(320, 470, 640, 545);
  ctx.quadraticCurveTo(960, 610, VIEW_W, 520);
  ctx.lineTo(VIEW_W, GROUND_Y);
  ctx.lineTo(0, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6fae6b';
  ctx.beginPath();
  ctx.moveTo(0, 600);
  ctx.quadraticCurveTo(420, 540, 800, 600);
  ctx.quadraticCurveTo(1040, 630, VIEW_W, 585);
  ctx.lineTo(VIEW_W, GROUND_Y);
  ctx.lineTo(0, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9805a';
  for (let x = 30; x < VIEW_W; x += 90) {
    ctx.fillRect(x, 596, 8, 52);
  }
  ctx.fillRect(0, 606, VIEW_W, 6);
  ctx.fillRect(0, 626, VIEW_W, 6);
}

function drawGround(ctx, world) {
  // Dirt with a grass lip on top.
  ctx.fillStyle = '#8a6b46';
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = '#7a5c38';
  for (let i = 0; i < 90; i++) {
    const x = ((i * 137) % VIEW_W) + 7;
    const y = GROUND_Y + 14 + ((i * 53) % 52);
    ctx.fillRect(x, y, 5, 3);
  }
  ctx.fillStyle = '#69a84f';
  ctx.fillRect(0, GROUND_Y, VIEW_W, 14);
  ctx.fillStyle = '#4e8a3a';
  for (let x = 0; x < VIEW_W; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 14);
    ctx.lineTo(x + 6, GROUND_Y + 2);
    ctx.lineTo(x + 12, GROUND_Y + 14);
    ctx.closePath();
    ctx.fill();
  }
  // The wooden platform the tower stands on.
  const p = PLATFORM;
  ctx.fillStyle = '#8b5e34';
  ctx.fillRect(p.x - 6, p.y - p.h / 2, p.w + 12, p.h + 10);
  ctx.fillStyle = '#a9743f';
  ctx.fillRect(p.x, p.y - p.h / 2, p.w, p.h);
  ctx.fillStyle = '#7d5222';
  ctx.fillRect(p.x, p.y + p.h / 2 - 4, p.w, 4);
  ctx.fillStyle = '#5d3d1a';
  ctx.fillRect(p.x + 14, p.y + p.h / 2, 10, GROUND_Y - (p.y + p.h / 2));
  ctx.fillRect(p.x + p.w - 24, p.y + p.h / 2, 10, GROUND_Y - (p.y + p.h / 2));
}

function drawPit(ctx, world) {
  const pulse = 0.55 + 0.45 * Math.sin(world.time * 3);
  const glow = ctx.createRadialGradient(
    PIT.x + PIT.w / 2, PIT.y - 10, 10,
    PIT.x + PIT.w / 2, PIT.y - 10, 150,
  );
  glow.addColorStop(0, `rgba(242, 183, 5, ${0.5 * pulse})`);
  glow.addColorStop(1, 'rgba(242, 183, 5, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(PIT.x - 90, PIT.y - 160, PIT.w + 180, 180);
  // The recess itself, dark with a gold rim.
  ctx.fillStyle = '#3a2c17';
  roundRect(ctx, PIT.x, PIT.y - 26, PIT.w, 26, 6);
  ctx.fill();
  ctx.strokeStyle = '#f2b705';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Chevrons pointing down into the pit, and a label the player can read.
  // Both sit above the ground line, clear of the toolbar at the bottom.
  ctx.fillStyle = `rgba(255, 224, 102, ${0.65 + 0.35 * pulse})`;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ GOAL PIT ★', PIT.x + PIT.w / 2, PIT.y - 88);
  for (let i = 0; i < 3; i++) {
    const y = PIT.y - 76 + i * 9;
    ctx.beginPath();
    ctx.moveTo(PIT.x + PIT.w / 2 - 16, y);
    ctx.lineTo(PIT.x + PIT.w / 2, y + 6);
    ctx.lineTo(PIT.x + PIT.w / 2 + 16, y);
    ctx.lineTo(PIT.x + PIT.w / 2 + 16, y + 3);
    ctx.lineTo(PIT.x + PIT.w / 2, y + 9);
    ctx.lineTo(PIT.x + PIT.w / 2 - 16, y + 3);
    ctx.closePath();
    ctx.fill();
  }
  // The wooden backstop behind the pit, so a star blasted right has
  // something to land against instead of flying out of the yard.
  const bx = PIT.x + PIT.w;
  ctx.fillStyle = '#8b5e34';
  ctx.fillRect(bx - 2, 408, 32, GROUND_Y - 408);
  ctx.fillStyle = '#a9743f';
  ctx.fillRect(bx + 2, 412, 24, GROUND_Y - 412);
  ctx.fillStyle = '#7d5222';
  ctx.fillRect(bx + 2, 430, 24, 4);
  ctx.fillRect(bx + 2, 500, 24, 4);
  ctx.fillRect(bx + 2, 570, 24, 4);
}

function drawBody(ctx, b) {
  const mat = MATERIALS[b.mat];
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.kind === 'circle') {
    const grad = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, b.r * 0.1, 0, 0, b.r);
    grad.addColorStop(0, mat.light);
    grad.addColorStop(0.55, mat.fill);
    grad.addColorStop(1, mat.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (b.mat === 'rubber') {
      // A wheel: tyre ring, hub and spokes.
      ctx.fillStyle = '#1d2024';
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#565d66';
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c8d2de';
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * b.r * 0.58, Math.sin(a) * b.r * 0.58);
        ctx.stroke();
      }
      ctx.fillStyle = '#8d99a8';
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // A steel ball: a shine arc and a chain-link hint.
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, b.r * 0.72, Math.PI * 1.05, Math.PI * 1.55);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.arc(-b.r * 0.3, b.r * 0.35, 3, 0, Math.PI * 2);
      ctx.arc(b.r * 0.3, -b.r * 0.3, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const w = b.hw * 2;
    const h = b.hh * 2;
    const grad = ctx.createLinearGradient(0, -b.hh, 0, b.hh);
    grad.addColorStop(0, mat.light);
    grad.addColorStop(0.5, mat.fill);
    grad.addColorStop(1, mat.dark);
    ctx.fillStyle = grad;
    roundRect(ctx, -b.hw, -b.hh, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (b.star) {
      // The golden star crate: a big star on a gold box.
      ctx.fillStyle = '#fff3b0';
      drawStar(ctx, 0, -1, Math.min(b.hw, b.hh) * 0.72);
      ctx.fill();
      ctx.strokeStyle = '#b8860b';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (b.hh < 16) {
      // A plank: grain lines along its length.
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.lineWidth = 1.5;
      for (let i = -1; i <= 1; i++) {
        const y = (i * h) / 4 + (b.grain - 0.5) * 3;
        ctx.beginPath();
        ctx.moveTo(-b.hw + 6, y);
        ctx.lineTo(b.hw - 6, y + (b.grain - 0.5) * 4);
        ctx.stroke();
      }
    } else {
      // A crate: cross planks, grain and nails.
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.hw + 3, -b.hh + 3);
      ctx.lineTo(b.hw - 3, b.hh - 3);
      ctx.moveTo(b.hw - 3, -b.hh + 3);
      ctx.lineTo(-b.hw + 3, b.hh - 3);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      for (const [nx, ny] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath();
        ctx.arc(nx * (b.hw - 7), ny * (b.hh - 7), 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 6);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

function drawAim(ctx, ui) {
  if (!ui || !ui.aim) return;
  const { x0, y0, dx, dy } = ui.aim;
  const len = Math.hypot(dx, dy);
  const power = Math.min(1, len / 220);
  // The throw direction: away from the drag, with dotted flight dots.
  const ux = dx / len;
  const uy = dy / len;
  ctx.save();
  ctx.strokeStyle = `rgba(255, 210, 63, ${0.65 + 0.35 * power})`;
  ctx.lineWidth = 3 + power * 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0 + dx * 0.45, y0 + dy * 0.45);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 210, 63, 0.9)';
  for (let i = 1; i <= 5; i++) {
    const t = 0.55 + i * 0.09;
    ctx.beginPath();
    ctx.arc(x0 + dx * t, y0 + dy * t + i * i * 2.2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGhost(ctx, ui) {
  if (!ui || !ui.pointerInside || !ui.ghost) return;
  const g = ui.ghost;
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.translate(g.x, g.y);
  ctx.rotate(g.angle || 0);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#2b2b2b';
  ctx.lineWidth = 2;
  if (g.kind === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, g.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    roundRect(ctx, -g.hw, -g.hh, g.hw * 2, g.hh * 2, 4);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  // A dotted drop line so the player can aim the fall.
  ctx.save();
  ctx.strokeStyle = 'rgba(43, 43, 43, 0.5)';
  ctx.setLineDash([4, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(g.x, g.y + (g.kind === 'circle' ? g.r : g.hh) + 6);
  ctx.lineTo(g.x, GROUND_Y - 4);
  ctx.stroke();
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function draw(world, screen, ui) {
    ctx.save();
    if (world.shake > 0.5) {
      const s = world.shake;
      ctx.translate(Math.sin(world.time * 91) * s * 0.5, Math.cos(world.time * 83) * s * 0.5);
    }
    drawSky(ctx, world);
    drawGround(ctx, world);
    drawPit(ctx, world);
    for (const b of world.bodies) {
      if (b.isStatic || b.dead) continue;
      drawBody(ctx, b);
    }
    drawParticles(ctx, world);
    drawGhost(ctx, ui);
    drawAim(ctx, ui);
    // The drag spring: a line from the pointer to the grabbed piece.
    if (world.dragBody) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(world.dragX, world.dragY);
      ctx.lineTo(world.dragBody.x, world.dragBody.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
    // Bomb flash, fading out.
    if (world.flash > 0) {
      ctx.fillStyle = `rgba(255, 220, 130, ${world.flash * 0.45})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    // Title screen dims the yard behind the panel.
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(20, 40, 60, 0.25)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  return { draw };
}
