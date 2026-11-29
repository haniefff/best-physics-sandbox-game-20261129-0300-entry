// Tumbleworks physics engine: a small 2D rigid-body solver written from scratch.
// Bodies are circles or boxes. Each step applies gravity, integrates motion,
// finds contacts (circle-circle, circle-box, box-box by SAT) and resolves them
// with sequential impulses, friction and positional correction. Bodies that sit
// still for a while fall asleep so stacks stay calm instead of jittering.

export const GRAVITY = 1400; // px per second squared, y points down
export const SLEEP_SPEED = 14; // px/s below which a body starts dozing off
export const SLEEP_TIME = 0.45; // seconds of stillness before sleeping

let nextBodyId = 1;

/** Make a body. Circles take { r }, boxes take { w, h }. */
export function createBody(options) {
  const body = {
    id: nextBodyId++,
    shape: options.shape,
    x: options.x,
    y: options.y,
    angle: options.angle ?? 0,
    vx: 0,
    vy: 0,
    angVel: 0,
    restitution: options.restitution ?? 0.1,
    friction: options.friction ?? 0.5,
    kind: options.kind ?? 'wood',
    label: options.label ?? '',
    pinned: false,
    sleeping: false,
    sleepTimer: 0,
    // filled in below
    r: 0,
    hw: 0,
    hh: 0,
    mass: 0,
    invMass: 0,
    inertia: 0,
    invInertia: 0,
  };
  if (body.shape === 'circle') {
    body.r = options.r;
    body.mass = options.mass ?? Math.PI * body.r * body.r * 0.0012;
    body.inertia = (body.mass * body.r * body.r) / 2;
  } else {
    body.hw = options.w / 2;
    body.hh = options.h / 2;
    body.mass = options.mass ?? options.w * options.h * 0.0012;
    body.inertia = (body.mass * (options.w * options.w + options.h * options.h)) / 12;
  }
  applyMass(body);
  return body;
}

/** Recompute inverse mass/inertia after a pin or unpin. */
export function applyMass(body) {
  if (body.pinned) {
    body.invMass = 0;
    body.invInertia = 0;
  } else {
    body.invMass = body.mass > 0 ? 1 / body.mass : 0;
    body.invInertia = body.inertia > 0 ? 1 / body.inertia : 0;
  }
}

export function pinBody(body) {
  body.pinned = true;
  body.vx = 0;
  body.vy = 0;
  body.angVel = 0;
  body.sleeping = false;
  applyMass(body);
}

export function unpinBody(body) {
  body.pinned = false;
  applyMass(body);
  wakeBody(body);
}

export function wakeBody(body) {
  body.sleeping = false;
  body.sleepTimer = 0;
}

/** A fresh simulation world: a list of bodies plus the contacts found last step. */
export function createWorld() {
  return { bodies: [], contacts: [], time: 0 };
}

export function addBody(world, body) {
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  const i = world.bodies.indexOf(body);
  if (i >= 0) world.bodies.splice(i, 1);
}

// ---- geometry helpers (y points down, angles grow clockwise on screen) ----

function boxAxes(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { ux: c, uy: s, vx: -s, vy: c };
}

function boxCorners(body) {
  const a = boxAxes(body);
  const pts = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      pts.push({
        x: body.x + a.ux * sx * body.hw + a.vx * sy * body.hh,
        y: body.y + a.uy * sx * body.hw + a.vy * sy * body.hh,
      });
    }
  }
  return pts;
}

/** Radius of a box measured along a unit axis. */
function boxRadiusAlong(body, ax, ay) {
  const a = boxAxes(body);
  return (
    body.hw * Math.abs(a.ux * ax + a.uy * ay) +
    body.hh * Math.abs(a.vx * ax + a.vy * ay)
  );
}

/** 2D cross product of two vectors (a scalar). */
function cross(ax, ay, bx, by) {
  return ax * by - ay * bx;
}

// ---- contact detection ----

function contactCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const radii = a.r + b.r;
  if (distSq >= radii * radii) return null;
  const dist = Math.sqrt(distSq) || 0.0001;
  return [
    {
      ax: a,
      bx: b,
      px: a.x + (dx / dist) * a.r,
      py: a.y + (dy / dist) * a.r,
      nx: dx / dist,
      ny: dy / dist,
      penetration: radii - dist,
    },
  ];
}

function contactCircleBox(circle, box) {
  const a = boxAxes(box);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  // Circle centre in the box's local frame.
  const lx = dx * a.ux + dy * a.uy;
  const ly = dx * a.vx + dy * a.vy;
  const cx = Math.max(-box.hw, Math.min(box.hw, lx));
  const cy = Math.max(-box.hh, Math.min(box.hh, ly));
  const closestX = box.x + a.ux * cx + a.vx * cy;
  const closestY = box.y + a.uy * cx + a.vy * cy;
  let nx = circle.x - closestX;
  let ny = circle.y - closestY;
  let distSq = nx * nx + ny * ny;
  if (distSq >= circle.r * circle.r) return null;
  if (distSq < 1e-8) {
    // Centre is inside the box: push out along the least-penetration axis.
    const px = box.hw - Math.abs(lx);
    const py = box.hh - Math.abs(ly);
    if (px < py) {
      nx = lx >= 0 ? 1 : -1;
      ny = 0;
    } else {
      nx = 0;
      ny = ly >= 0 ? 1 : -1;
    }
    const wx = a.ux * nx + a.vx * ny;
    const wy = a.uy * nx + a.vy * ny;
    return [
      {
        ax: box,
        bx: circle,
        px: circle.x,
        py: circle.y,
        nx: wx,
        ny: wy,
        penetration: (px < py ? px : py) + circle.r,
      },
    ];
  }
  const dist = Math.sqrt(distSq);
  nx /= dist;
  ny /= dist;
  return [
    {
      ax: box,
      bx: circle,
      px: closestX,
      py: closestY,
      nx,
      ny,
      penetration: circle.r - dist,
    },
  ];
}

function contactBoxBox(a, b) {
  const axesA = boxAxes(a);
  const axesB = boxAxes(b);
  const axes = [
    [axesA.ux, axesA.uy],
    [axesA.vx, axesA.vy],
    [axesB.ux, axesB.uy],
    [axesB.vx, axesB.vy],
  ];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let minOverlap = Infinity;
  let minAxis = null;
  for (const [ax, ay] of axes) {
    const ra = boxRadiusAlong(a, ax, ay);
    const rb = boxRadiusAlong(b, ax, ay);
    const overlap = ra + rb - Math.abs(dx * ax + dy * ay);
    if (overlap < 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      minAxis = [ax, ay];
    }
  }
  // Normal points from A to B.
  let [nx, ny] = minAxis;
  if (dx * nx + dy * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact points: every corner of one box that lies inside the other.
  const points = [];
  const addIfInside = (corner, other, self) => {
    const o = boxAxes(other);
    const rx = corner.x - other.x;
    const ry = corner.y - other.y;
    const lx = rx * o.ux + ry * o.uy;
    const ly = rx * o.vx + ry * o.vy;
    if (Math.abs(lx) <= other.hw + 0.5 && Math.abs(ly) <= other.hh + 0.5) {
      // Penetration of this corner into the other box, measured to the face
      // it entered through: the box reaches rOther along the normal, and the
      // corner sits |d| from its centre along it.
      const rOther = boxRadiusAlong(other, nx, ny);
      const d = (corner.x - other.x) * nx + (corner.y - other.y) * ny;
      const pen = rOther - Math.abs(d);
      points.push({ x: corner.x, y: corner.y, pen: Math.max(pen, minOverlap * 0.5) });
    }
  };
  for (const c of boxCorners(a)) addIfInside(c, b, a);
  for (const c of boxCorners(b)) addIfInside(c, a, b);
  if (points.length === 0) {
    // Faces are flush but no corner is inside (rare): use the midpoint.
    points.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, pen: minOverlap });
  }
  // Keep at most two points, spread apart so planks rest flat.
  points.sort((p, q) => q.pen - p.pen);
  const kept = [points[0]];
  let bestSpread = -1;
  let bestIdx = -1;
  for (let i = 1; i < points.length; i++) {
    const d =
      (points[i].x - points[0].x) * (points[i].x - points[0].x) +
      (points[i].y - points[0].y) * (points[i].y - points[0].y);
    if (d > bestSpread) {
      bestSpread = d;
      bestIdx = i;
    }
  }
  if (bestIdx >= 0 && bestSpread > 25) kept.push(points[bestIdx]);
  return kept.map((p) => ({
    ax: a,
    bx: b,
    px: p.x,
    py: p.y,
    nx,
    ny,
    penetration: p.pen,
  }));
}

function findContacts(world) {
  const contacts = [];
  const bodies = world.bodies;
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      if (a.invMass === 0 && b.invMass === 0) continue;
      if (a.sleeping && b.sleeping) continue;
      let found = null;
      if (a.shape === 'circle' && b.shape === 'circle') found = contactCircleCircle(a, b);
      else if (a.shape === 'circle') found = contactCircleBox(a, b);
      else if (b.shape === 'circle') found = contactCircleBox(b, a);
      else found = contactBoxBox(a, b);
      if (found) contacts.push(...found);
    }
  }
  return contacts;
}

// ---- impulse solver ----

function applyImpulse(contact, nx, ny, magnitude) {
  const { ax, bx, px, py } = contact;
  const rax = px - ax.x;
  const ray = py - ax.y;
  const rbx = px - bx.x;
  const rby = py - bx.y;
  ax.vx -= nx * magnitude * ax.invMass;
  ax.vy -= ny * magnitude * ax.invMass;
  ax.angVel -= cross(rax, ray, nx * magnitude, ny * magnitude) * ax.invInertia;
  bx.vx += nx * magnitude * bx.invMass;
  bx.vy += ny * magnitude * bx.invMass;
  bx.angVel += cross(rbx, rby, nx * magnitude, ny * magnitude) * bx.invInertia;
}

function solveContact(contact) {
  const { ax, bx, px, py, nx, ny } = contact;
  const rax = px - ax.x;
  const ray = py - ax.y;
  const rbx = px - bx.x;
  const rby = py - bx.y;
  // Relative velocity at the contact point: v + (angular velocity x r).
  const relVelocity = () => ({
    x: bx.vx - ax.vx - bx.angVel * rby + ax.angVel * ray,
    y: bx.vy - ax.vy + bx.angVel * rbx - ax.angVel * rax,
  });
  const massAlong = (ux, uy) => {
    const raCross = cross(rax, ray, ux, uy);
    const rbCross = cross(rbx, rby, ux, uy);
    return (
      ax.invMass +
      bx.invMass +
      raCross * raCross * ax.invInertia +
      rbCross * rbCross * bx.invInertia
    );
  };
  // Normal impulse, accumulated across the solver's iterations and clamped
  // so a contact never pulls bodies together: this is what keeps a stack
  // from slowly rotating and sinking apart.
  const rel = relVelocity();
  const velAlongNormal = rel.x * nx + rel.y * ny;
  const normalMass = massAlong(nx, ny);
  if (normalMass === 0) return;
  const restitution = Math.min(ax.restitution, bx.restitution);
  const bounce = velAlongNormal < -60 ? -velAlongNormal * restitution : 0;
  // Baumgarte bias: a penetrating contact wants to separate at this speed,
  // so a tall stack stops sinking instead of resting on positional fixes.
  const desiredVel = (contact.bias ?? 0) + bounce;
  const targetJn = (desiredVel - velAlongNormal) / normalMass;
  const oldJn = contact.jnAccum ?? 0;
  const newJn = Math.max(0, oldJn + targetJn);
  contact.jnAccum = newJn;
  applyImpulse(contact, nx, ny, newJn - oldJn);
  // Friction, from the post-impulse velocity, clamped by mu * normal impulse.
  const relAfter = relVelocity();
  const tx = -ny;
  const ty = nx;
  const tangentMass = massAlong(tx, ty);
  if (tangentMass === 0) return;
  const velAlongTangent = relAfter.x * tx + relAfter.y * ty;
  const targetJt = -velAlongTangent / tangentMass;
  const mu = Math.sqrt(ax.friction * bx.friction);
  const oldJt = contact.jtAccum ?? 0;
  const newJt = Math.max(-mu * newJn, Math.min(mu * newJn, oldJt + targetJt));
  contact.jtAccum = newJt;
  applyImpulse(contact, tx, ty, newJt - oldJt);
}

function correctPositions(contacts) {
  for (const c of contacts) {
    const { ax, bx } = c;
    const totalInv = ax.invMass + bx.invMass;
    if (totalInv === 0) continue;
    const slop = 0.5;
    const percent = 0.4;
    const correction = Math.max(c.penetration - slop, 0) * percent;
    const push = correction / totalInv;
    ax.x -= c.nx * push * ax.invMass;
    ax.y -= c.ny * push * ax.invMass;
    bx.x += c.nx * push * bx.invMass;
    bx.y += c.ny * push * bx.invMass;
  }
}

function updateSleep(world, dt) {
  for (const b of world.bodies) {
    if (b.pinned || b.invMass === 0) continue;
    const speedSq = b.vx * b.vx + b.vy * b.vy + (b.angVel * 40) * (b.angVel * 40);
    if (speedSq < SLEEP_SPEED * SLEEP_SPEED) {
      b.sleepTimer += dt;
      if (b.sleepTimer > SLEEP_TIME) b.sleeping = true;
    } else {
      b.sleepTimer = 0;
      b.sleeping = false;
    }
  }
}

/** Advance the world by dt seconds (call with a fixed dt, e.g. 1/120). */
export function stepWorld(world, dt) {
  world.time += dt;
  for (const b of world.bodies) {
    if (b.sleeping || b.invMass === 0) continue;
    b.vy += GRAVITY * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.angVel * dt;
    // Settling damping: slow bodies lose speed fast so stacks come to rest
    // instead of micro-jittering forever; fast bodies are barely affected.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < 120) {
      b.vx *= 0.98;
      b.vy *= 0.98;
    }
    if (Math.abs(b.angVel) < 1.5) b.angVel *= 0.95;
  }
  const contacts = findContacts(world);
  world.contacts = contacts;
  for (const c of contacts) {
    c.jnAccum = 0;
    c.jtAccum = 0;
    // Separation speed that unwinds penetration (Baumgarte beta 0.15).
    c.bias = Math.min(120, (0.15 * Math.max(0, c.penetration - 0.5)) / dt);
  }
  // Solve the lowest contacts first so support propagates upward through a
  // stack instead of depending on the order bodies were spawned in.
  contacts.sort((a, b) => b.py - a.py);
  for (let i = 0; i < 15; i++) {
    for (const c of contacts) solveContact(c);
  }
  correctPositions(contacts);
  updateSleep(world, dt);
  return contacts;
}

/** Total kinetic energy, used for the chaos meter. */
export function totalKineticEnergy(world) {
  let total = 0;
  for (const b of world.bodies) {
    if (b.invMass === 0) continue;
    total +=
      0.5 * b.mass * (b.vx * b.vx + b.vy * b.vy) +
      0.5 * b.inertia * b.angVel * b.angVel;
  }
  return total;
}

/** Point-in-body test for picking parts with the mouse. */
export function bodyAtPoint(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.shape === 'circle') {
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy <= (b.r + 6) * (b.r + 6)) return b;
    } else {
      const a = boxAxes(b);
      const dx = x - b.x;
      const dy = y - b.y;
      const lx = dx * a.ux + dy * a.uy;
      const ly = dx * a.vx + dy * a.vy;
      if (Math.abs(lx) <= b.hw + 6 && Math.abs(ly) <= b.hh + 6) return b;
    }
  }
  return null;
}
