// Tumbleyard render: draws the yard, the bodies, the slingshot, particles
// and the aiming guides on a 1280x720 canvas. All art is drawn in code.

import { WORLD, SLINGSHOT, COLORS } from './config.js';
import { bodyCorners } from './physics.js';

let skyGrad = null;
let groundGrad = null;

function gradients(ctx) {
  if (skyGrad) return;
  skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  skyGrad.addColorStop(0, '#7ec3e8');
  skyGrad.addColorStop(0.55, '#a8d8f0');
  skyGrad.addColorStop(0.75, '#f6e3b4');
  skyGrad.addColorStop(1, '#e8c98f');
  groundGrad = ctx.createLinearGradient(0, WORLD.groundTop, 0, WORLD.height);
  groundGrad.addColorStop(0, '#7fae5a');
  groundGrad.addColorStop(0.12, '#6d8a4f');
  groundGrad.addColorStop(0.13, '#7a5a38');
  groundGrad.addColorStop(1, '#5d4226');
}

export function drawScene(ctx, world, view) {
  gradients(ctx);
  drawSky(ctx, world);
  drawHills(ctx);
  drawGround(ctx, world);
  drawPit(ctx, world);
  drawPlatformShadow(ctx);
  for (const b of world.bodies) {
    if (b.dead) continue;
    if (b.kind === 'wall') continue;
    drawBody(ctx, b, world);
  }
  drawSlingshot(ctx, view);
  drawParticles(ctx, world);
  drawFlashes(ctx, world);
  drawAimGuide(ctx, view);
  drawGhost(ctx, view);
}

function drawSky(ctx, world) {
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Sun with a soft halo.
  const sx = 1090;
  const sy = 92;
  const halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 110);
  halo.addColorStop(0, 'rgba(255, 236, 160, 0.95)');
  halo.addColorStop(0.4, 'rgba(255, 220, 110, 0.35)');
  halo.addColorStop(1, 'rgba(255, 220, 110, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 120, sy - 120, 240, 240);
  ctx.fillStyle = '#ffdf6b';
  ctx.beginPath();
  ctx.arc(sx, sy, 38, 0, Math.PI * 2);
  ctx.fill();
  // Slow drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + world.time * (6 + i * 3)) % 1500) - 110;
    const cy = 70 + i * 42;
    cloud(ctx, cx, cy, 1 + (i % 2) * 0.3);
  }
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 46 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 34 * s, y + 6 * s, 34 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 36 * s, y + 7 * s, 30 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHills(ctx) {
  ctx.fillStyle = '#8fb573';
  ctx.beginPath();
  ctx.moveTo(0, WORLD.groundTop);
  ctx.quadraticCurveTo(220, 520, 480, WORLD.groundTop);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7ba665';
  ctx.beginPath();
  ctx.moveTo(820, WORLD.groundTop);
  ctx.quadraticCurveTo(1010, 545, 1280, WORLD.groundTop);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx, world) {
  const g = WORLD.groundTop;
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, g, WORLD.pitLeft, WORLD.height - g);
  ctx.fillRect(WORLD.pitRight, g, WORLD.width - WORLD.pitRight, WORLD.height - g);
  // Grass tufts and pebbles for texture.
  ctx.strokeStyle = 'rgba(60, 110, 50, 0.7)';
  ctx.lineWidth = 2;
  for (let x = 24; x < WORLD.width; x += 46) {
    if (x > WORLD.pitLeft - 10 && x < WORLD.pitRight + 10) continue;
    const sway = Math.sin(world.time * 1.4 + x) * 2;
    ctx.beginPath();
    ctx.moveTo(x, g);
    ctx.lineTo(x + sway - 3, g - 9);
    ctx.moveTo(x + 6, g);
    ctx.lineTo(x + 6 + sway + 3, g - 11);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (let x = 40; x < WORLD.width; x += 90) {
    if (x > WORLD.pitLeft - 10 && x < WORLD.pitRight + 10) continue;
    ctx.beginPath();
    ctx.ellipse(x, g + 46 + (x % 3) * 8, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPit(ctx, world) {
  const pulse = 0.5 + Math.sin(world.time * 2.4) * 0.25;
  const glow = ctx.createLinearGradient(0, WORLD.groundTop, 0, WORLD.pitFloor);
  glow.addColorStop(0, `rgba(255, 211, 77, ${0.25 + pulse * 0.3})`);
  glow.addColorStop(1, 'rgba(255, 140, 66, 0.12)');
  ctx.fillStyle = glow;
  ctx.fillRect(WORLD.pitLeft, WORLD.groundTop, WORLD.pitRight - WORLD.pitLeft, WORLD.pitFloor - WORLD.groundTop);
  ctx.fillStyle = '#4c3a22';
  ctx.fillRect(WORLD.pitLeft, WORLD.pitFloor, WORLD.pitRight - WORLD.pitLeft, WORLD.height - WORLD.pitFloor);
  ctx.strokeStyle = `rgba(255, 211, 77, ${0.65 + pulse * 0.35})`;
  ctx.lineWidth = 4;
  ctx.strokeRect(WORLD.pitLeft + 2, WORLD.groundTop + 2, WORLD.pitRight - WORLD.pitLeft - 4, WORLD.pitFloor - WORLD.groundTop - 2);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GOAL PIT', (WORLD.pitLeft + WORLD.pitRight) / 2, WORLD.groundTop + 24);
  drawStarGlyph(ctx, (WORLD.pitLeft + WORLD.pitRight) / 2, WORLD.pitFloor - 22, 15, '#ffd34d', 0.9);
}

function drawPlatformShadow(ctx) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(640, WORLD.groundTop + 8, 230, 12, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBody(ctx, b, world) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.shape === 'circle') {
    drawCircleBody(ctx, b, world);
  } else {
    ctx.rotate(b.angle);
    if (b.kind === 'star') drawStarBox(ctx, b);
    else if (b.kind === 'crate') drawCrate(ctx, b);
    else if (b.kind === 'plank') drawPlank(ctx, b);
    else drawPlainBox(ctx, b);
  }
  ctx.restore();
}

function drawCircleBody(ctx, b, world) {
  if (b.kind === 'wheel') {
    ctx.fillStyle = '#20242e';
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#454c5c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, b.r - 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(b.angle);
    ctx.strokeStyle = '#8a93a5';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
      ctx.lineTo(Math.cos(a) * (b.r - 6), Math.sin(a) * (b.r - 6));
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.wheelHub;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (b.kind === 'bomb') {
    const blink = b.fuse !== undefined && b.fuse < 0.6 ? (Math.sin(world.time * 30) > 0 ? '#ff5a2e' : '#ffd34d') : '#ffd34d';
    ctx.fillStyle = '#1d1f26';
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(-6, -7, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a6b3a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -b.r + 2);
    ctx.quadraticCurveTo(8, -b.r - 10, 14, -b.r - 8);
    ctx.stroke();
    ctx.fillStyle = blink;
    ctx.beginPath();
    ctx.arc(15, -b.r - 9, 4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Wrecking ball: dark iron with a shine and a rivet ring.
  ctx.fillStyle = '#333945';
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#565f73';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, b.r - 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-8, -9, 9, 6, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d2129';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrate(ctx, b) {
  const hw = b.w / 2;
  const hh = b.h / 2;
  ctx.fillStyle = b.color;
  ctx.fillRect(-hw, -hh, b.w, b.h);
  ctx.strokeStyle = COLORS.crateDark;
  ctx.lineWidth = 3;
  ctx.strokeRect(-hw + 1.5, -hh + 1.5, b.w - 3, b.h - 3);
  ctx.beginPath();
  ctx.moveTo(-hw, -hh);
  ctx.lineTo(hw, hh);
  ctx.moveTo(hw, -hh);
  ctx.lineTo(-hw, hh);
  ctx.stroke();
  ctx.fillStyle = COLORS.crateLight;
  ctx.fillRect(-hw + 4, -hh + 4, b.w - 8, 6);
  ctx.fillStyle = '#5e3a17';
  for (const [nx, ny] of [[-hw + 7, -hh + 7], [hw - 7, -hh + 7], [-hw + 7, hh - 7], [hw - 7, hh - 7]]) {
    ctx.beginPath();
    ctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlank(ctx, b) {
  const hw = b.w / 2;
  const hh = b.h / 2;
  ctx.fillStyle = b.color;
  ctx.fillRect(-hw, -hh, b.w, b.h);
  ctx.strokeStyle = '#8a5424';
  ctx.lineWidth = 2;
  ctx.strokeRect(-hw + 1, -hh + 1, b.w - 2, b.h - 2);
  ctx.strokeStyle = 'rgba(90, 50, 15, 0.55)';
  ctx.beginPath();
  ctx.moveTo(-hw + 8, 0);
  ctx.lineTo(hw - 8, 0);
  ctx.stroke();
}

function drawPlainBox(ctx, b) {
  const hw = b.w / 2;
  const hh = b.h / 2;
  ctx.fillStyle = b.color;
  ctx.fillRect(-hw, -hh, b.w, b.h);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-hw + 1, -hh + 1, b.w - 2, b.h - 2);
  if (b.kind === 'platform') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(-hw, -hh, b.w, 5);
  }
}

function drawStarBox(ctx, b) {
  const hw = b.w / 2;
  const hh = b.h / 2;
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, hw + 18);
  glow.addColorStop(0, 'rgba(255, 211, 77, 0.55)');
  glow.addColorStop(1, 'rgba(255, 211, 77, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-hw - 18, -hh - 18, b.w + 36, b.h + 36);
  ctx.fillStyle = COLORS.star;
  ctx.fillRect(-hw, -hh, b.w, b.h);
  ctx.strokeStyle = COLORS.starDark;
  ctx.lineWidth = 3;
  ctx.strokeRect(-hw + 1.5, -hh + 1.5, b.w - 3, b.h - 3);
  drawStarGlyph(ctx, 0, 1, hw - 10, '#fff3c4', 1);
}

export function drawStarGlyph(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSlingshot(ctx, view) {
  const { x, y } = SLINGSHOT;
  ctx.strokeStyle = '#6b4423';
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(x, y + 58);
  ctx.lineTo(x, y + 8);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x, y + 12);
  ctx.lineTo(x - 16, y - 14);
  ctx.moveTo(x, y + 12);
  ctx.lineTo(x + 16, y - 14);
  ctx.stroke();
  if (view.aiming) {
    const p = view.aimPoint;
    ctx.strokeStyle = '#3a2a12';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 16, y - 14);
    ctx.lineTo(p.x, p.y);
    ctx.moveTo(x + 16, y - 14);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.fillStyle = '#333945';
    ctx.beginPath();
    ctx.arc(p.x, p.y, SLINGSHOT.ballRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x - 8, p.y - 9, 9, 6, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (view.ballReady) {
    ctx.fillStyle = '#333945';
    ctx.beginPath();
    ctx.arc(x, y - 8, SLINGSHOT.ballRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x - 8, y - 17, 9, 6, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAimGuide(ctx, view) {
  if (!view.aiming || !view.launchVel) return;
  const { x, y } = SLINGSHOT;
  let px = view.aimPoint.x;
  let py = view.aimPoint.y;
  let vx = view.launchVel.x;
  let vy = view.launchVel.y;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 16; i++) {
    vy += 1500 * 0.055;
    px += vx * 0.055;
    py += vy * 0.055;
    if (px < 0 || px > WORLD.width || py > WORLD.height) break;
    ctx.globalAlpha = 0.9 - i * 0.05;
    ctx.beginPath();
    ctx.arc(px, py, 4.5 - i * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, view) {
  if (!view.ghost || view.ghost.tool === 'ball' || view.ghost.tool === 'grab' || view.ghost.tool === 'erase') return;
  const { x, y, tool, ok } = view.ghost;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = ok ? '#ffffff' : '#ff5a5a';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (tool === 'crate') ctx.strokeRect(x - 27, y - 27, 54, 54);
  if (tool === 'plank') ctx.strokeRect(x - 75, y - 9, 150, 18);
  if (tool === 'wheel') {
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (tool === 'bomb') {
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(p.life / p.max, 0);
    ctx.fillStyle = p.color;
    if (p.shape === 'rect') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFlashes(ctx, world) {
  for (const f of world.flashes) {
    const t = f.life / f.max;
    ctx.save();
    ctx.globalAlpha = t * 0.8;
    const grad = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, f.r * (2 - t));
    grad.addColorStop(0, 'rgba(255, 240, 180, 0.95)');
    grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r * (2 - t), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
