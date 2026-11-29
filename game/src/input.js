// Tumbleworks input: mouse and keyboard. Click empty space to spawn the
// selected part, drag a part to move or throw it (a soft spring pulls it to
// the mouse, so heavy parts lag and feel heavy), right-click or the eraser
// deletes a part, the pin tool pins and unpins. A ghost outline previews
// exactly where a part will land.

import { bodyAtPoint, pinBody, unpinBody, wakeBody, removeBody } from './physics.js';
import { spawnPart, PART_DEFS, WORLD_W, WORLD_H } from './world.js';
import { ensureAudio, playClick } from './audio.js';

export const TOOLS = ['grab', 'block', 'plank', 'ball', 'wheel', 'heavy', 'pin', 'erase'];

export function createInput() {
  return {
    tool: 'block',
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    mouseIn: false,
    ghostAngle: 0,
    dragged: null,
    dragLocalX: 0,
    dragLocalY: 0,
    dragMoved: false,
    eraseHover: null,
  };
}

/** The part a build tool would spawn at the mouse, for the ghost preview. */
export function ghostFor(input) {
  if (!input.mouseIn) return null;
  const def = PART_DEFS[input.tool];
  if (!def) return null;
  return {
    shape: def.shape,
    x: input.mouseX,
    y: input.mouseY,
    angle: input.ghostAngle,
    r: def.r ?? 0,
    hw: (def.w ?? 0) / 2,
    hh: (def.h ?? 0) / 2,
    overlap: false,
  };
}

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  // The canvas is letterboxed (object-fit: contain), so map through the
  // displayed content rect, not the element's full box.
  const scale = Math.min(rect.width / WORLD_W, rect.height / WORLD_H);
  const contentW = WORLD_W * scale;
  const contentH = WORLD_H * scale;
  const offsetX = (rect.width - contentW) / 2;
  const offsetY = (rect.height - contentH) / 2;
  return {
    x: ((event.clientX - rect.left - offsetX) / scale),
    y: ((event.clientY - rect.top - offsetY) / scale),
  };
}

/** The spring that drags a grabbed part toward the mouse each step. */
export function applyDragSpring(input, dt) {
  const body = input.dragged;
  if (!body || !input.mouseDown) return;
  const px = body.x + Math.cos(body.angle) * input.dragLocalX - Math.sin(body.angle) * input.dragLocalY;
  const py = body.y + Math.sin(body.angle) * input.dragLocalX + Math.cos(body.angle) * input.dragLocalY;
  const stiffness = 60;
  const damping = 10;
  const fx = (input.mouseX - px) * stiffness * body.mass - body.vx * damping * body.mass * 0.12;
  const fy = (input.mouseY - py) * stiffness * body.mass - body.vy * damping * body.mass * 0.12;
  const mass = body.mass;
  body.vx += (fx / mass) * dt;
  body.vy += (fy / mass) * dt;
  const torque =
    (px - body.x) * fy - (py - body.y) * fx;
  body.angVel += (torque / body.inertia) * dt * 0.4;
  body.angVel *= 0.995;
  wakeBody(body);
}

export function attachInput(game) {
  const canvas = game.canvas;
  const input = game.input;

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(canvas, event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseIn = true;
    if (input.dragged) {
      const moved =
        Math.hypot(p.x - input.dragStartX, p.y - input.dragStartY) > 6;
      if (moved) input.dragMoved = true;
    }
    if (input.tool === 'erase') {
      input.eraseHover = bodyAtPoint(game.world, p.x, p.y);
    }
  });

  canvas.addEventListener('mouseleave', () => {
    input.mouseIn = false;
    input.eraseHover = null;
  });

  canvas.addEventListener('mousedown', (event) => {
    ensureAudio(game.audio);
    const p = canvasPoint(canvas, event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    input.dragStartX = p.x;
    input.dragStartY = p.y;
    input.dragMoved = false;
    if (event.button === 2) {
      eraseAt(game, p.x, p.y);
      return;
    }
    if (event.button !== 0) return;
    const hit = bodyAtPoint(game.world, p.x, p.y);
    if (input.tool === 'erase') {
      eraseAt(game, p.x, p.y);
      return;
    }
    if (input.tool === 'pin') {
      if (hit && hit.kind !== 'ground') {
        if (hit.pinned) unpinBody(hit);
        else pinBody(hit);
        playClick(game.audio);
      }
      return;
    }
    if (input.tool === 'grab') {
      if (hit && hit.kind !== 'ground' && !hit.pinned) {
        startDrag(input, hit, p.x, p.y);
      }
      return;
    }
    // A build tool: spawn on empty space, drag a part it lands on.
    if (hit && hit.kind !== 'ground' && !hit.pinned) {
      startDrag(input, hit, p.x, p.y);
      return;
    }
    const body = spawnPart(game.world, input.tool, p.x, p.y, input.ghostAngle);
    if (body) {
      game.onPartSpawned();
      playClick(game.audio);
    }
  });

  canvas.addEventListener('mouseup', () => {
    input.mouseDown = false;
    input.dragged = null;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
    const keys = { 1: 'grab', 2: 'block', 3: 'plank', 4: 'ball', 5: 'wheel', 6: 'heavy', 7: 'pin', 8: 'erase' };
    if (keys[event.key]) {
      game.setTool(keys[event.key]);
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      game.togglePause();
    } else if (event.key === 'r' || event.key === 'R') {
      input.ghostAngle += Math.PI / 12;
    } else if (event.key === 'c' || event.key === 'C') {
      game.clearParts();
    } else if (event.key === 'g' || event.key === 'G') {
      game.toggleVelocityArrows();
    } else if (event.key === 'h' || event.key === 'H') {
      game.toggleHelp();
    }
  });
}

function startDrag(input, body, x, y) {
  input.dragged = body;
  const dx = x - body.x;
  const dy = y - body.y;
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  input.dragLocalX = dx * c - dy * s;
  input.dragLocalY = dx * s + dy * c;
  wakeBody(body);
}

function eraseAt(game, x, y) {
  const hit = bodyAtPoint(game.world, x, y);
  if (hit && hit.kind !== 'ground') {
    removeBody(game.world, hit);
    playClick(game.audio);
    game.setStatus(`Removed a ${hit.label || hit.kind}.`);
  }
}
