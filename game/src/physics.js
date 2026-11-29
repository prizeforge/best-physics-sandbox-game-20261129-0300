// Tumbleyard physics: a small hand-written 2D rigid-body engine.
// Circles and rotated boxes, SAT collision, sequential impulses with
// friction, Baumgarte positional correction, and sleeping bodies.
// No libraries, no network, just arithmetic.

import { PHYSICS } from './config.js';

let nextId = 1;

export function makeBody(opts) {
  const b = {
    id: nextId++,
    shape: opts.shape || 'box',
    kind: opts.kind || 'crate',
    x: opts.x || 0,
    y: opts.y || 0,
    vx: opts.vx || 0,
    vy: opts.vy || 0,
    angle: opts.angle || 0,
    av: opts.av || 0,
    w: opts.w || 0,
    h: opts.h || 0,
    r: opts.r || 0,
    mass: opts.mass || 1,
    rest: opts.rest ?? 0.15,
    fric: opts.fric ?? 0.55,
    color: opts.color || '#b5773a',
    isStatic: !!opts.isStatic,
    scored: false,
    sleepTimer: 0,
    sleeping: false,
    dead: false,
    bornAt: opts.bornAt ?? 0,
  };
  if (b.shape === 'circle') {
    b.inertia = 0.5 * b.mass * b.r * b.r;
  } else {
    b.inertia = (b.mass * (b.w * b.w + b.h * b.h)) / 12;
  }
  b.invMass = b.isStatic ? 0 : 1 / b.mass;
  b.invInertia = b.isStatic ? 0 : 1 / b.inertia;
  return b;
}

export function makeBox(x, y, w, h, opts = {}) {
  return makeBody({ shape: 'box', x, y, w, h, ...opts });
}

export function makeCircle(x, y, r, opts = {}) {
  return makeBody({ shape: 'circle', x, y, r, ...opts });
}

export function bodySpeed(b) {
  return Math.hypot(b.vx, b.vy);
}

export function bodyCorners(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  const pts = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  return pts.map(([lx, ly]) => ({
    x: b.x + lx * c - ly * s,
    y: b.y + lx * s + ly * c,
  }));
}

export function boxAxes(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return [
    { x: c, y: s },
    { x: -s, y: c },
  ];
}

function projectBox(b, axis) {
  const corners = bodyCorners(b);
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const d = p.x * axis.x + p.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function projectCircle(b, axis) {
  const c = b.x * axis.x + b.y * axis.y;
  return { min: c - b.r, max: c + b.r };
}

function closestPointOnBox(b, px, py) {
  const c = Math.cos(-b.angle);
  const s = Math.sin(-b.angle);
  const dx = px - b.x;
  const dy = py - b.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const cx = Math.max(-b.w / 2, Math.min(b.w / 2, lx));
  const cy = Math.max(-b.h / 2, Math.min(b.h / 2, ly));
  const wc = Math.cos(b.angle);
  const ws = Math.sin(b.angle);
  return { x: b.x + cx * wc - cy * ws, y: b.y + cx * ws + cy * wc, local: { x: cx, y: cy } };
}

// Find the contacts between two bodies. Returns null or
// { nx, ny, pen, points: [{ px, py }, ...] } with a unit normal pointing
// from A to B. Box pairs report up to two points (the ends of the real
// footprint) so stacks rest level instead of seesawing on one point.
export function findContact(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return circleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') {
    const c = circleBox(a, b);
    if (!c) return null;
    return { nx: -c.nx, ny: -c.ny, pen: c.pen, points: [{ px: c.px, py: c.py }] };
  }
  if (a.shape === 'box' && b.shape === 'circle') {
    const c = circleBox(b, a);
    if (!c) return null;
    return { nx: c.nx, ny: c.ny, pen: c.pen, points: [{ px: c.px, py: c.py }] };
  }
  return boxBox(a, b);
}

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (dist >= minDist || dist === 0) return null;
  return {
    nx: dx / dist,
    ny: dy / dist,
    pen: minDist - dist,
    points: [{ px: (a.x + b.x) / 2, py: (a.y + b.y) / 2 }],
  };
}

function circleBox(circle, box) {
  const closest = closestPointOnBox(box, circle.x, circle.y);
  const dx = circle.x - closest.x;
  const dy = circle.y - closest.y;
  const dist = Math.hypot(dx, dy);
  if (dist >= circle.r) return null;
  if (dist === 0) {
    // The center is inside the box (the closest point is the center
    // itself): push out along the smallest local axis.
    const lx = closest.local.x;
    const ly = closest.local.y;
    const px = box.w / 2 - Math.abs(lx);
    const py = box.h / 2 - Math.abs(ly);
    const c = Math.cos(box.angle);
    const s = Math.sin(box.angle);
    let nx;
    let ny;
    let pen;
    if (px < py) {
      nx = (lx >= 0 ? 1 : -1) * c;
      ny = (lx >= 0 ? 1 : -1) * s;
      pen = px + circle.r;
    } else {
      nx = (ly >= 0 ? 1 : -1) * -s;
      ny = (ly >= 0 ? 1 : -1) * c;
      pen = py + circle.r;
    }
    return { nx, ny, pen, px: circle.x, py: circle.y };
  }
  return {
    nx: dx / dist,
    ny: dy / dist,
    pen: circle.r - dist,
    px: closest.x,
    py: closest.y,
  };
}

function boxBox(a, b) {
  const axes = [...boxAxes(a), ...boxAxes(b)];
  let minPen = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectBox(a, axis);
    const pb = projectBox(b, axis);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < minPen) {
      minPen = overlap;
      bestAxis = axis;
    }
  }
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * bestAxis.x + dy * bestAxis.y < 0) {
    bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
  }
  // Contact point: average the corners of each box that lie inside the
  // other one, so a resting box is pushed at its real footprint instead of
  // at a corner picked by tie-breaking (which torques stacks apart).
  // When no corner is inside (an edge crossing), fall back to the midpoint
  // of the deepest vertices on each side.
  const ca = bodyCorners(a);
  const cb = bodyCorners(b);
  const eps = 4;
  const insideA = ca.filter((p) => pointInBox(b, p.x, p.y, eps));
  const insideB = cb.filter((p) => pointInBox(a, p.x, p.y, eps));
  const pts = [...insideA, ...insideB];
  let points;
  if (pts.length > 0) {
    // Keep the two points furthest apart along the contact tangent: the
    // ends of the footprint, which is what holds a box level.
    const tx = -bestAxis.y;
    const ty = bestAxis.x;
    let minP = pts[0];
    let maxP = pts[0];
    let minD = Infinity;
    let maxD = -Infinity;
    for (const p of pts) {
      const d = p.x * tx + p.y * ty;
      if (d < minD) { minD = d; minP = p; }
      if (d > maxD) { maxD = d; maxP = p; }
    }
    points = [{ px: minP.x, py: minP.y }];
    if (Math.hypot(maxP.x - minP.x, maxP.y - minP.y) > 2) {
      points.push({ px: maxP.x, py: maxP.y });
    }
  } else {
    let deepA = ca[0];
    let deepB = cb[0];
    let bestA = -Infinity;
    let bestB = -Infinity;
    for (const p of ca) {
      const d = p.x * bestAxis.x + p.y * bestAxis.y;
      if (d > bestA) { bestA = d; deepA = p; }
    }
    for (const p of cb) {
      const d = -(p.x * bestAxis.x + p.y * bestAxis.y);
      if (d > bestB) { bestB = d; deepB = p; }
    }
    // Clamp the fallback point into the faces' real overlap along the
    // tangent, so it never lands outside the footprint and torques the pair.
    let px = (deepA.x + deepB.x) / 2;
    let py = (deepA.y + deepB.y) / 2;
    const tx = -bestAxis.y;
    const ty = bestAxis.x;
    const proj = (p) => p.x * tx + p.y * ty;
    const lo = Math.max(Math.min(...ca.map(proj)), Math.min(...cb.map(proj)));
    const hi = Math.min(Math.max(...ca.map(proj)), Math.max(...cb.map(proj)));
    const d = Math.max(lo, Math.min(hi, proj({ x: px, y: py })));
    const along = d - proj({ x: px, y: py });
    px += tx * along;
    py += ty * along;
    points = [{ px, py }];
  }
  return {
    nx: bestAxis.x,
    ny: bestAxis.y,
    pen: minPen,
    points,
  };
}

function pointInBox(b, px, py, eps) {
  const c = Math.cos(-b.angle);
  const s = Math.sin(-b.angle);
  const dx = px - b.x;
  const dy = py - b.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return Math.abs(lx) <= b.w / 2 + eps && Math.abs(ly) <= b.h / 2 + eps;
}

function velocityAt(b, px, py) {
  const rx = px - b.x;
  const ry = py - b.y;
  return { x: b.vx - b.av * ry, y: b.vy + b.av * rx };
}

function applyImpulse(b, ix, iy, px, py) {
  if (b.isStatic) return;
  const lin = Math.hypot(ix, iy) * b.invMass;
  b.vx += ix * b.invMass;
  b.vy += iy * b.invMass;
  const rx = px - b.x;
  const ry = py - b.y;
  const ang = b.invInertia * (rx * iy - ry * ix);
  b.av += ang;
  // Only a real hit wakes a sleeping body. The tiny impulses that hold a
  // resting stack up every substep must not wake it, or nothing ever sleeps
  // and the stack creeps forever.
  if (lin > 25 || Math.abs(ang) > 0.6) {
    b.sleeping = false;
    b.sleepTimer = 0;
  }
}

export function resolveContactVelocity(a, b, contact, onImpact) {
  const { nx, ny, points } = contact;
  let loudest = 0;
  let loudestPoint = points[0];
  for (const { px, py } of points) {
    const va = velocityAt(a, px, py);
    const vb = velocityAt(b, px, py);
    const rvx = vb.x - va.x;
    const rvy = vb.y - va.y;
    const vn = rvx * nx + rvy * ny;
    const rxA = px - a.x;
    const ryA = py - a.y;
    const rxB = px - b.x;
    const ryB = py - b.y;
    const rnA = rxA * ny - ryA * nx;
    const rnB = rxB * ny - ryB * nx;
    const massSum = a.invMass + b.invMass + rnA * rnA * a.invInertia + rnB * rnB * b.invInertia;
    if (massSum === 0) continue;

    if (vn < 0) {
      const rest = vn < -120 ? Math.max(a.rest, b.rest) : 0;
      const j = -(1 + rest) * vn / massSum;
      const ix = j * nx;
      const iy = j * ny;
      applyImpulse(a, -ix, -iy, px, py);
      applyImpulse(b, ix, iy, px, py);
      if (-vn > loudest) {
        loudest = -vn;
        loudestPoint = { px, py };
      }

      // Friction from the tangent direction.
      const tx = -ny;
      const ty = nx;
      const vax = velocityAt(a, px, py);
      const vbx = velocityAt(b, px, py);
      const vt = (vbx.x - vax.x) * tx + (vbx.y - vax.y) * ty;
      const mu = Math.sqrt(a.fric * b.fric);
      let jt = -vt / massSum;
      const maxFriction = j * mu;
      jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
      applyImpulse(a, -jt * tx, -jt * ty, px, py);
      applyImpulse(b, jt * tx, jt * ty, px, py);
    }
  }
  if (onImpact && loudest > 140) onImpact(loudest, loudestPoint.px, loudestPoint.py, a, b);
}

export function resolveContactPosition(a, b, contact) {
  const { nx, ny, pen, points } = contact;
  // Push the pair apart so stacks settle instead of sinking.
  // Split the push across the points so two contacts do not shove twice.
  const correction = Math.max(pen - PHYSICS.slop, 0) * PHYSICS.positionCorrection / points.length / (a.invMass + b.invMass || 1);
  if (!a.isStatic) {
    a.x -= nx * correction * a.invMass;
    a.y -= ny * correction * a.invMass;
  }
  if (!b.isStatic) {
    b.x += nx * correction * b.invMass;
    b.y += ny * correction * b.invMass;
  }
}

export function pointInBody(b, px, py) {
  if (b.shape === 'circle') {
    return Math.hypot(px - b.x, py - b.y) <= b.r;
  }
  const c = Math.cos(-b.angle);
  const s = Math.sin(-b.angle);
  const dx = px - b.x;
  const dy = py - b.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
}

export function stepWorld(bodies, dt, gravityScale, wind, onImpact) {
  const sub = PHYSICS.substeps;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const b of bodies) {
      if (b.isStatic || b.dead || b.sleeping) continue;
      b.vy += PHYSICS.gravity * gravityScale * h;
      b.vx += wind * h;
      const drag = 1 - PHYSICS.airDrag * h;
      b.vx *= drag;
      b.vy *= drag;
      b.av *= 1 - PHYSICS.angularDrag * h;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > PHYSICS.maxSpeed) {
        b.vx *= PHYSICS.maxSpeed / sp;
        b.vy *= PHYSICS.maxSpeed / sp;
      }
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.av * h;
    }
    // Collect every contact first, then solve velocities over several
    // iterations: a single left-to-right pass biases two-point contacts
    // (the first point's impulse always spins the body into the second),
    // which walks stacks apart. Iterating converges the pair.
    const contacts = [];
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (a.dead) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.dead) continue;
        if (a.isStatic && b.isStatic) continue;
        if (a.sleeping && b.sleeping) continue;
        const contact = findContact(a, b);
        if (contact) {
          contacts.push({ a, b, contact });
          if (a.sleeping && bodySpeed(b) > 60) a.sleeping = false;
          if (b.sleeping && bodySpeed(a) > 60) b.sleeping = false;
        }
      }
    }
    for (let iter = 0; iter < 8; iter++) {
      for (const { a, b, contact } of contacts) {
        resolveContactVelocity(a, b, contact, iter === 0 ? onImpact : null);
      }
    }
    for (const { a, b, contact } of contacts) {
      resolveContactPosition(a, b, contact);
    }
    for (const b of bodies) {
      if (b.isStatic || b.dead) continue;
      if (b.sleeping) {
        // Contacts still nudge sleeping bodies; keep their stored velocity
        // at zero so nothing wakes up with a stale shove.
        b.vx = 0;
        b.vy = 0;
        b.av = 0;
        continue;
      }
      if (bodySpeed(b) < PHYSICS.sleepSpeed && Math.abs(b.av) < PHYSICS.sleepAngular) {
        b.sleepTimer += h;
        if (b.sleepTimer > PHYSICS.sleepTime) {
          b.sleeping = true;
          b.vx = 0;
          b.vy = 0;
          b.av = 0;
        }
      } else {
        b.sleepTimer = 0;
      }
    }
  }
}

export function explodeAt(bodies, x, y, radius, power, onBlast) {
  for (const b of bodies) {
    if (b.isStatic || b.dead) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > radius + Math.max(b.r, b.w / 2)) continue;
    const fall = 1 - Math.min(dist / radius, 1);
    const push = power * (0.35 + 0.65 * fall);
    const nx = dist === 0 ? 0 : dx / dist;
    const ny = dist === 0 ? -1 : dy / dist;
    b.sleeping = false;
    b.sleepTimer = 0;
    b.vx += nx * push;
    b.vy += (ny * push - push * 0.45);
    b.av += (Math.random() - 0.5) * 9 * fall;
    if (onBlast) onBlast(b, fall);
  }
}
