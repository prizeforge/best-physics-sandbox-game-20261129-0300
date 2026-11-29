// A small hand-written 2D rigid-body engine: circles and rotated boxes,
// gravity, SAT collision, sequential impulses with friction, and a mouse
// spring for grabbing. No library: every line here is the game's own.
//
// Units are pixels, seconds and (for mass) density * area. The solver runs
// a few impulse iterations per step and then pushes overlapping bodies apart;
// it is tuned for a toy that stays stable when a tower of crates collapses,
// not for a bridge simulator.

let nextId = 1;

export function createBody(kind, x, y, opts = {}) {
  const mat = opts.mat || 'wood';
  const density = opts.density ?? 0.0016;
  let mass;
  let inertia;
  if (kind === 'circle') {
    mass = density * Math.PI * opts.r * opts.r;
    inertia = 0.5 * mass * opts.r * opts.r;
  } else {
    mass = density * 4 * opts.hw * opts.hh;
    inertia = (mass * (4 * opts.hw * opts.hw + 4 * opts.hh * opts.hh)) / 12;
  }
  const isStatic = !!opts.isStatic;
  return {
    id: nextId++,
    kind,
    x,
    y,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    angle: opts.angle ?? 0,
    av: opts.av ?? 0,
    r: opts.r ?? 0,
    hw: opts.hw ?? 0,
    hh: opts.hh ?? 0,
    mass: isStatic ? 0 : mass,
    invMass: isStatic ? 0 : 1 / mass,
    invI: isStatic ? 0 : 1 / inertia,
    rest: opts.rest ?? 0.2,
    fric: opts.fric ?? 0.5,
    isStatic,
    mat,
    tower: !!opts.tower,
    star: !!opts.star,
    scored: false,
    dead: false,
    // Sleep state: a body that has sat still for a while freezes in place,
    // so a tall stack stays standing instead of jittering itself apart.
    // A fast impact, a bomb, a drag or an erase wakes it again.
    still: 0,
    asleep: false,
    // Render-only: a per-body wobble seed so identical crates do not look cloned.
    grain: opts.grain ?? Math.random(),
  };
}

export function wakeBody(b) {
  if (!b) return;
  b.asleep = false;
  b.still = 0;
}

export function wakeNear(bodies, x, y, radius) {
  for (const b of bodies) {
    if (b.asleep && Math.hypot(b.x - x, b.y - y) < radius) wakeBody(b);
  }
}

function bodyVertices(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.hw;
  const hh = b.hh;
  return [
    { x: b.x + (-hw * c - -hh * s), y: b.y + (-hw * s + -hh * c) },
    { x: b.x + (hw * c - -hh * s), y: b.y + (hw * s + -hh * c) },
    { x: b.x + (hw * c - hh * s), y: b.y + (hw * s + hh * c) },
    { x: b.x + (-hw * c - hh * s), y: b.y + (-hw * s + hh * c) },
  ];
}

// Project a box's vertices on an axis; returns [min, max].
function projectBox(b, ax, ay) {
  const verts = bodyVertices(b);
  let min = Infinity;
  let max = -Infinity;
  for (const v of verts) {
    const d = v.x * ax + v.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max];
}

function pointInBox(px, py, b) {
  const c = Math.cos(-b.angle);
  const s = Math.sin(-b.angle);
  const dx = px - b.x;
  const dy = py - b.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return Math.abs(lx) <= b.hw && Math.abs(ly) <= b.hh;
}

// --- Collision tests. Each returns { nx, ny, pen, points: [{x, y}] } or
// null. The normal always points from A toward B. A box resting on a box
// gets TWO contact points, one at each end of the shared edge: with a
// single centred point the normal impulse torques the box and the stack
// walks itself apart one contact at a time. ---

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const rSum = a.r + b.r;
  if (distSq >= rSum * rSum || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  return { nx, ny, pen: rSum - dist, points: [{ x: a.x + nx * a.r, y: a.y + ny * a.r }] };
}

function collideCircleBox(circle, box) {
  // Work in the box's local frame, where the closest point is a clamp.
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const cx = Math.max(-box.hw, Math.min(box.hw, lx));
  const cy = Math.max(-box.hh, Math.min(box.hh, ly));
  const inside = cx === lx && cy === ly;
  const cc = Math.cos(box.angle);
  const ss = Math.sin(box.angle);
  const wx = box.x + cx * cc - cy * ss;
  const wy = box.y + cx * ss + cy * cc;
  if (inside) {
    // The centre is inside the box: push out along the shallowest axis.
    const px = box.hw - Math.abs(lx);
    const py = box.hh - Math.abs(ly);
    let nx;
    let ny;
    let pen;
    if (px < py) {
      const sign = lx >= 0 ? 1 : -1;
      nx = cc * sign;
      ny = ss * sign;
      pen = px + circle.r;
    } else {
      const sign = ly >= 0 ? 1 : -1;
      nx = -ss * sign;
      ny = cc * sign;
      pen = py + circle.r;
    }
    return { nx, ny, pen, points: [{ x: wx, y: wy }] };
  }
  const ddx = circle.x - wx;
  const ddy = circle.y - wy;
  const distSq = ddx * ddx + ddy * ddy;
  if (distSq >= circle.r * circle.r || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  return { nx: ddx / dist, ny: ddy / dist, pen: circle.r - dist, points: [{ x: wx, y: wy }] };
}

function collideBoxBox(a, b) {
  const axes = [];
  for (const box of [a, b]) {
    const c = Math.cos(box.angle);
    const s = Math.sin(box.angle);
    axes.push([c, s]);
    axes.push([-s, c]);
  }
  let bestPen = Infinity;
  let bestNx = 0;
  let bestNy = 0;
  for (const [ax, ay] of axes) {
    const [minA, maxA] = projectBox(a, ax, ay);
    const [minB, maxB] = projectBox(b, ax, ay);
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return null;
    if (overlap < bestPen) {
      bestPen = overlap;
      // The normal points from A to B along this axis.
      const dcx = (b.x - a.x) * ax + (b.y - a.y) * ay;
      const sign = dcx >= 0 ? 1 : -1;
      bestNx = ax * sign;
      bestNy = ay * sign;
    }
  }
  // Contact points: every vertex of either box that lies inside the other,
  // reduced to the two extreme ones along the contact tangent, so a face
  // resting on a face is held at both ends, not balanced on one point.
  const found = [];
  for (const v of bodyVertices(a)) {
    if (pointInBox(v.x, v.y, b)) found.push({ x: v.x, y: v.y });
  }
  for (const v of bodyVertices(b)) {
    if (pointInBox(v.x, v.y, a)) found.push({ x: v.x, y: v.y });
  }
  let points;
  if (found.length === 0) {
    points = [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }];
  } else if (found.length === 1) {
    points = found;
  } else {
    const tx = -bestNy;
    const ty = bestNx;
    let minP = found[0];
    let maxP = found[0];
    let minD = Infinity;
    let maxD = -Infinity;
    for (const p of found) {
      const d = p.x * tx + p.y * ty;
      if (d < minD) {
        minD = d;
        minP = p;
      }
      if (d > maxD) {
        maxD = d;
        maxP = p;
      }
    }
    points = minP === maxP ? [minP] : [minP, maxP];
  }
  return { nx: bestNx, ny: bestNy, pen: bestPen, points };
}

export function collide(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return collideCircleCircle(a, b);
  if (a.kind === 'circle' && b.kind === 'box') {
    const c = collideCircleBox(a, b);
    return c ? { nx: -c.nx, ny: -c.ny, pen: c.pen, points: c.points } : null;
  }
  if (a.kind === 'box' && b.kind === 'circle') return collideCircleBox(b, a);
  return collideBoxBox(a, b);
}

// --- Impulse solver ---

function applyImpulse(body, ix, iy, px, py) {
  if (body.invMass === 0 || body.asleep) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.av += body.invI * (rx * iy - ry * ix);
}

// Effective inverse mass: a sleeping body behaves as a static one until woken.
function effInvMass(b) {
  return b.asleep ? 0 : b.invMass;
}

function effInvI(b) {
  return b.asleep ? 0 : b.invI;
}

function solveContact(a, b, contact) {
  const { nx, ny, px, py } = contact;
  const rax = px - a.x;
  const ray = py - a.y;
  const rbx = px - b.x;
  const rby = py - b.y;
  // Relative velocity at the contact point, including rotation.
  const rvx = b.vx + -b.av * rby - (a.vx + -a.av * ray);
  const rvy = b.vy + b.av * rbx - (a.vy + a.av * rax);
  const vn = rvx * nx + rvy * ny;
  const raCn = rax * ny - ray * nx;
  const rbCn = rbx * ny - rby * nx;
  const massSum =
    effInvMass(a) + effInvMass(b) + raCn * raCn * effInvI(a) + rbCn * rbCn * effInvI(b);
  if (massSum === 0) return;
  // Restitution only for a real impact, so resting stacks do not jitter.
  // The bias is taken from the first iteration's approach speed.
  if (contact.vn0 === undefined) {
    contact.vn0 = vn;
    contact.rest = vn < -45 ? Math.max(a.rest, b.rest) : 0;
  }
  // The target separating velocity: the larger of the Baumgarte push that
  // closes the penetration over the next few steps and the restitution
  // bounce of a real impact. A resting contact aims for a small outward
  // drift, never a jump, so the stack never separates and free-falls.
  const targetVn = Math.max(contact.bias ?? 0, -contact.rest * contact.vn0);
  let jn = (targetVn - vn) / massSum;
  const accN = Math.max(0, contact.accN + jn);
  jn = accN - contact.accN;
  contact.accN = accN;
  // A hard hit wakes both bodies, so an impact on a sleeping stack
  // propagates: the body it lands on wakes, and the impulse it passes
  // down wakes the next one. A resting contact's impulse is far smaller.
  if (jn > 350) {
    wakeBody(a);
    wakeBody(b);
  }
  applyImpulse(a, -jn * nx, -jn * ny, px, py);
  applyImpulse(b, jn * nx, jn * ny, px, py);
  // Friction, clamped by Coulomb's law against the accumulated normal impulse.
  const tx = -ny;
  const ty = nx;
  const rvx2 = b.vx + -b.av * rby - (a.vx + -a.av * ray);
  const rvy2 = b.vy + b.av * rbx - (a.vy + a.av * rax);
  const vt = rvx2 * tx + rvy2 * ty;
  const raCt = rax * ty - ray * tx;
  const rbCt = rbx * ty - rby * tx;
  const massT = effInvMass(a) + effInvMass(b) + raCt * raCt * effInvI(a) + rbCt * rbCt * effInvI(b);
  if (massT === 0) return;
  const mu = Math.sqrt(a.fric * b.fric);
  let jt = -vt / massT;
  const accT = Math.max(-mu * accN, Math.min(mu * accN, contact.accT + jt));
  jt = accT - contact.accT;
  contact.accT = accT;
  applyImpulse(a, -jt * tx, -jt * ty, px, py);
  applyImpulse(b, jt * tx, jt * ty, px, py);
}

function correctPosition(a, b, contact) {
  // A safety net for deep overlaps (a spawn inside another body), not the
  // main de-penetration: the solver's velocity bias does that gently.
  const totalInv = effInvMass(a) + effInvMass(b);
  if (totalInv === 0) return;
  const percent = 0.2;
  const slop = 1.0;
  const push = (Math.max(contact.pen - slop, 0) / totalInv) * percent;
  a.x -= contact.nx * push * effInvMass(a);
  a.y -= contact.ny * push * effInvMass(a);
  b.x += contact.nx * push * effInvMass(b);
  b.y += contact.ny * push * effInvMass(b);
}

// One fixed step: gravity, drag spring, integrate, collide, solve.
export function stepBodies(bodies, dt, opts) {
  const gravity = opts.gravity;
  const wind = opts.wind ?? 0;
  const drag = opts.drag; // { body, x, y } or null
  if (drag && drag.body && drag.body.asleep) wakeBody(drag.body);
  for (const b of bodies) {
    if (b.isStatic || b.dead || b.asleep) continue;
    b.vy += gravity * dt;
    b.vx += wind * dt;
    // Gentle air drag so nothing spins or slides forever.
    b.vx *= 0.999;
    b.vy *= 0.9995;
    b.av *= 0.995;
    if (drag && drag.body === b) {
      const kx = (drag.x - b.x) * 42;
      const ky = (drag.y - b.y) * 42;
      b.vx += (kx - b.vx * 9) * dt;
      b.vy += (ky - b.vy * 9) * dt;
    }
  }
  for (const b of bodies) {
    if (b.isStatic || b.dead || b.asleep) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.av * dt;
    // A nearly still body gets extra damping, so a stack that has settled
    // stays settled instead of creeping apart one contact at a time.
    const speed = Math.hypot(b.vx, b.vy) + Math.abs(b.av) * 20;
    if (speed < 15) {
      b.vx *= 0.86;
      b.vy *= 0.86;
      b.av *= 0.86;
    }
    // Clamp runaway speeds so a bomb never fires a crate through a wall.
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 1500) {
      b.vx = (b.vx / sp) * 1500;
      b.vy = (b.vy / sp) * 1500;
    }
    if (Math.abs(b.av) > 14) b.av = Math.sign(b.av) * 14;
  }
  const contacts = [];
  const alive = bodies.filter((b) => !b.dead);
  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i];
      const b = alive[j];
      if (a.isStatic && b.isStatic) continue;
      // Cheap broad phase: bounding circles.
      const rr = (a.kind === 'circle' ? a.r : Math.hypot(a.hw, a.hh)) +
        (b.kind === 'circle' ? b.r : Math.hypot(b.hw, b.hh));
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      if (dx * dx + dy * dy > rr * rr) continue;
      const c = collide(a, b);
      if (c) {
        // Baumgarte bias: close the penetration at 20% per step, as a
        // velocity the solver aims for, so resting bodies never separate
        // and free-fall back onto each other.
        const bias = (0.2 * Math.max(c.pen - 0.5, 0)) / dt;
        for (const p of c.points) {
          contacts.push({ a, b, accN: 0, accT: 0, bias, nx: c.nx, ny: c.ny, pen: c.pen, px: p.x, py: p.y });
        }
      }
    }
  }
  // A fast body hitting a sleeping one wakes it, so a wrecking ball can
  // still bring a frozen tower down.
  for (const c of contacts) {
    if (c.a.asleep && !c.b.asleep && bodySpeed(c.b) > 80) wakeBody(c.a);
    if (c.b.asleep && !c.a.asleep && bodySpeed(c.a) > 80) wakeBody(c.b);
  }
  // Several light iterations settle stacks; impulses accumulate across
  // iterations and never reverse, so a stack converges instead of jittering.
  for (let iter = 0; iter < 12; iter++) {
    for (const c of contacts) solveContact(c.a, c.b, c);
  }
  let hardest = 0;
  for (const c of contacts) {
    correctPosition(c.a, c.b, c);
    hardest = Math.max(hardest, c.pen);
  }
  // Sleep: a body whose post-solve motion is tiny for half a second
  // freezes, and stays frozen until something fast wakes it.
  for (const b of bodies) {
    if (b.isStatic || b.dead || b.asleep) continue;
    const speed = Math.hypot(b.vx, b.vy) + Math.abs(b.av) * 20;
    if (speed < 12) {
      b.still += dt;
      if (b.still > 0.5) {
        b.asleep = true;
        b.vx = 0;
        b.vy = 0;
        b.av = 0;
      }
    } else {
      b.still = 0;
    }
  }
  return { contacts, hardest };
}

// The point-in-body test the grab and erase tools use.
export function bodyAt(bodies, x, y) {
  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i];
    if (b.dead || b.isStatic) continue;
    if (b.kind === 'circle') {
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy <= b.r * b.r) return b;
    } else if (pointInBox(x, y, b)) {
      return b;
    }
  }
  return null;
}

export function bodySpeed(b) {
  return Math.hypot(b.vx, b.vy);
}
