// Tumbleworks world building: the yard (floor and walls), the parts a player
// can spawn, the fixed demo scenes used for screenshots, and the challenge
// levels. Coordinates are canvas pixels, 1280 x 720, y pointing down.

import { createBody, createWorld, addBody, pinBody } from './physics.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const FLOOR_Y = 660;
export const TARGET_LINE_Y = 560;

export const PART_DEFS = {
  block: { shape: 'box', w: 64, h: 64, kind: 'wood', label: 'Wood Block' },
  plank: { shape: 'box', w: 150, h: 18, kind: 'plank', label: 'Plank' },
  ball: { shape: 'circle', r: 26, kind: 'ball', label: 'Ball' },
  wheel: { shape: 'circle', r: 32, kind: 'wheel', label: 'Wheel', friction: 0.25, restitution: 0.35 },
  heavy: { shape: 'circle', r: 34, kind: 'heavy', label: 'Wrecker Ball', mass: 90, restitution: 0.05 },
  crate: { shape: 'box', w: 56, h: 56, kind: 'target', label: 'Target Crate' },
};

/** The yard: a floor and two side walls, all static. */
export function buildYard(world) {
  const floor = createBody({
    shape: 'box',
    x: WORLD_W / 2,
    y: FLOOR_Y + 30,
    w: WORLD_W + 200,
    h: 60,
    kind: 'ground',
    friction: 0.8,
  });
  pinBody(floor);
  addBody(world, floor);
  for (const x of [-30, WORLD_W + 30]) {
    const wall = createBody({
      shape: 'box',
      x,
      y: WORLD_H / 2,
      w: 60,
      h: WORLD_H + 200,
      kind: 'ground',
      friction: 0.6,
    });
    pinBody(wall);
    addBody(world, wall);
  }
  return floor;
}

/** Spawn one part at (x, y) with an optional angle. */
export function spawnPart(world, type, x, y, angle = 0) {
  const def = PART_DEFS[type];
  if (!def) return null;
  const body = createBody({
    shape: def.shape,
    x,
    y,
    angle,
    w: def.w,
    h: def.h,
    r: def.r,
    mass: def.mass,
    kind: def.kind,
    label: def.label,
    friction: def.friction,
    restitution: def.restitution,
  });
  addBody(world, body);
  return body;
}

function stackTower(world, baseX, baseY, floors, crateRow = -1) {
  // baseY is the centre of the bottom blocks: pass FLOOR_Y - 32 so their
  // bottoms rest exactly on the floor instead of sinking into it.
  const tops = [];
  // One floor is a 64 px block plus an 18 px plank: 82 px, so nothing spawns
  // interpenetrating the floor below it.
  for (let f = 0; f < floors; f++) {
    const y = baseY - f * 82;
    spawnPart(world, 'block', baseX - 34, y, 0);
    spawnPart(world, 'block', baseX + 34, y, 0);
    const top = spawnPart(world, 'plank', baseX, y - 41, 0);
    if (f === crateRow) {
      const crate = spawnPart(world, 'crate', baseX, y - 78, 0);
      tops.push(crate);
    }
    tops.push(top);
  }
  return tops;
}

/** A bridge across two pillars, for the cover scene. */
function buildBridge(world, x, y) {
  spawnPart(world, 'block', x - 150, y, 0);
  spawnPart(world, 'block', x - 150, y - 66, 0);
  spawnPart(world, 'block', x + 150, y, 0);
  spawnPart(world, 'block', x + 150, y - 66, 0);
  spawnPart(world, 'plank', x - 150, y - 108, 0);
  spawnPart(world, 'plank', x + 150, y - 108, 0);
  spawnPart(world, 'plank', x, y - 118, 0.06);
  spawnPart(world, 'plank', x, y - 136, -0.05);
  spawnPart(world, 'ball', x - 60, y - 170, 0);
  spawnPart(world, 'wheel', x + 70, y - 175, 0);
}

/** A little cart: two wheels joined visually by a plank on top. */
function buildCart(world, x, y) {
  spawnPart(world, 'wheel', x - 45, y, 0);
  spawnPart(world, 'wheel', x + 45, y, 0);
  spawnPart(world, 'plank', x, y - 40, 0);
  spawnPart(world, 'block', x, y - 82, 0);
  spawnPart(world, 'ball', x + 110, y - 30, 0);
}

// ---- demo scenes: fixed builds the ?shot= modes run, then freeze mid-motion ----

export const DEMO_SCENES = {
  /** Cover: bridge + tower mid-collapse, wrecker ball swinging in. */
  cover(world) {
    buildBridge(world, 470, FLOOR_Y - 32);
    stackTower(world, 950, FLOOR_Y - 32, 4, 2);
    buildCart(world, 250, FLOOR_Y - 32);
    const wrecker = spawnPart(world, 'heavy', 820, 180, 0);
    wrecker.vx = -260;
    wrecker.vy = 120;
    const ball = spawnPart(world, 'ball', 620, 120, 0);
    ball.vx = 180;
    ball.vy = 60;
    return { steps: 55, caption: 'cover' };
  },
  /** A tower caught mid-collapse with balls raining on it. */
  collapse(world) {
    stackTower(world, 640, FLOOR_Y - 32, 5, 3);
    buildBridge(world, 250, FLOOR_Y - 32);
    const wrecker = spawnPart(world, 'heavy', 640, 90, 0);
    wrecker.vy = 40;
    for (let i = 0; i < 4; i++) {
      const b = spawnPart(world, 'ball', 560 + i * 55, 60 + i * 20, 0);
      b.vy = 80 + i * 30;
    }
    return { steps: 72, caption: 'collapse' };
  },
  /** A fresh build on the yard: cart, ramp and a neat little tower. */
  build(world) {
    buildCart(world, 330, FLOOR_Y - 32);
    stackTower(world, 700, FLOOR_Y - 32, 3, 1);
    spawnPart(world, 'plank', 1000, FLOOR_Y - 35, -0.35);
    spawnPart(world, 'ball', 1080, FLOOR_Y - 90, 0);
    spawnPart(world, 'wheel', 950, FLOOR_Y - 130, 0);
    return { steps: 30, caption: 'build' };
  },
  /** Pure chaos: balls and a wrecker dropped on a tall tower. */
  chaos(world) {
    stackTower(world, 640, FLOOR_Y - 32, 6, 4);
    buildBridge(world, 260, FLOOR_Y - 32);
    for (let i = 0; i < 6; i++) {
      const b = spawnPart(world, 'ball', 480 + i * 60, 40 + (i % 3) * 40, 0);
      b.vy = 100 + i * 25;
    }
    const wrecker = spawnPart(world, 'heavy', 900, 60, 0);
    wrecker.vx = -320;
    return { steps: 95, caption: 'chaos' };
  },
};

// ---- challenge levels ----

/** Each level: a name, a hint, and a builder that places the tower. */
export const LEVELS = [
  {
    name: 'First Timber',
    hint: 'Knock both red crates off the perch. Drop a wrecker ball from above!',
    build(world) {
      stackTower(world, 640, FLOOR_Y - 32, 3, 1);
    },
  },
  {
    name: 'Twin Towers',
    hint: 'Two towers, four crates. A rolling wheel can topple a tower sideways.',
    build(world) {
      stackTower(world, 480, FLOOR_Y - 32, 4, 2);
      stackTower(world, 820, FLOOR_Y - 32, 4, 1);
      spawnPart(world, 'ball', 650, 300, 0);
    },
  },
  {
    name: 'The Keep',
    hint: 'Five floors high. Bring it all down — every crate must fall below the red line.',
    build(world) {
      stackTower(world, 640, FLOOR_Y - 32, 5, 3);
      buildBridge(world, 280, FLOOR_Y - 32);
      spawnPart(world, 'plank', 1020, FLOOR_Y - 35, -0.3);
    },
  },
];

/** A target crate counts as down when it falls below the red line. */
export function targetCratesDown(world) {
  let down = 0;
  let total = 0;
  for (const b of world.bodies) {
    if (b.kind !== 'target') continue;
    total++;
    if (b.y > TARGET_LINE_Y) down++;
  }
  return { down, total };
}

export function createEmptyWorld() {
  const world = createWorld();
  buildYard(world);
  return world;
}
