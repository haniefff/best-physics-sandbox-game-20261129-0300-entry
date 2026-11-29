// Tumbleworks rendering: everything the player sees, drawn on one canvas.
// Warm workshop look — blueprint-paper sky, wooden floor, soft shadows, wood
// parts with grain lines, metal balls with a highlight, red target crates
// with a star. Parts get a slight bevel so they read as solid objects.

import { WORLD_W, WORLD_H, FLOOR_Y, TARGET_LINE_Y } from './world.js';

const SKY_TOP = '#f7ead2';
const SKY_BOTTOM = '#e8d3ae';
const FLOOR_COLOR = '#8a5a33';
const FLOOR_DARK = '#6f4525';

const KIND_STYLE = {
  wood: { fill: '#c98f4e', edge: '#8a5f2c', grain: '#a9743a' },
  plank: { fill: '#d9a860', edge: '#96682f', grain: '#b98344' },
  ball: { fill: '#4f7ec2', edge: '#2f5487', shine: '#9dbfe8' },
  wheel: { fill: '#3d3d46', edge: '#1d1d22', shine: '#7d7d8c', hub: '#c9c9d4' },
  heavy: { fill: '#5c5c66', edge: '#2a2a30', shine: '#9a9aa6', hub: '#e8b13c' },
  target: { fill: '#c0392b', edge: '#7d1f14', grain: '#e67e6b' },
  ground: { fill: FLOOR_COLOR, edge: FLOOR_DARK },
};

/** Paint the backdrop: sky gradient, faint grid, sun, hills and the floor. */
export function drawBackdrop(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(1, SKY_BOTTOM);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Faint blueprint grid.
  ctx.strokeStyle = 'rgba(120, 90, 40, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_W; x += 80) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, FLOOR_Y);
  }
  for (let y = 0; y <= FLOOR_Y; y += 80) {
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_W, y);
  }
  ctx.stroke();

  // Sun and soft hills.
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.arc(1120, 90, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(1120, 90, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#d9bd85';
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y);
  ctx.quadraticCurveTo(320, 560, 640, FLOOR_Y);
  ctx.quadraticCurveTo(960, 580, WORLD_W, FLOOR_Y);
  ctx.closePath();
  ctx.fill();

  // Wooden floor with grain lines.
  ctx.fillStyle = FLOOR_COLOR;
  ctx.fillRect(0, FLOOR_Y, WORLD_W, WORLD_H - FLOOR_Y);
  ctx.strokeStyle = FLOOR_DARK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y);
  ctx.lineTo(WORLD_W, FLOOR_Y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(111, 69, 37, 0.55)';
  ctx.lineWidth = 1;
  for (let x = 40; x < WORLD_W; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, FLOOR_Y + 6);
    ctx.lineTo(x, WORLD_H);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y + 28);
  ctx.lineTo(WORLD_W, FLOOR_Y + 28);
  ctx.stroke();
}

/** The red dashed line targets must fall below in challenge mode. */
export function drawTargetLine(ctx) {
  ctx.save();
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.moveTo(0, TARGET_LINE_Y);
  ctx.lineTo(WORLD_W, TARGET_LINE_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#c0392b';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TARGET LINE — knock every red crate below this line', 16, TARGET_LINE_Y - 10);
  ctx.restore();
}

function drawWoodGrain(ctx, body, style) {
  ctx.strokeStyle = style.grain;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-body.hw + 8, -body.hh / 3);
  ctx.lineTo(body.hw - 8, -body.hh / 3);
  ctx.moveTo(-body.hw + 8, body.hh / 3);
  ctx.lineTo(body.hw - 8, body.hh / 3);
  ctx.stroke();
}

function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(angle) * rad;
    const py = y + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffe9a8';
  ctx.fill();
}

function drawBodyShape(ctx, body) {
  const style = KIND_STYLE[body.kind] ?? KIND_STYLE.wood;
  ctx.fillStyle = style.fill;
  ctx.strokeStyle = style.edge;
  ctx.lineWidth = 3;
  if (body.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Shine, spokes for wheels, a bolt for the wrecker ball.
    if (style.shine) {
      ctx.fillStyle = style.shine;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(-body.r * 0.35, -body.r * 0.4, body.r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (body.kind === 'wheel') {
      ctx.strokeStyle = style.edge;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.moveTo(Math.cos(a) * body.r * 0.35, Math.sin(a) * body.r * 0.35);
        ctx.lineTo(Math.cos(a) * (body.r - 4), Math.sin(a) * (body.r - 4));
      }
      ctx.stroke();
      ctx.fillStyle = style.hub;
      ctx.beginPath();
      ctx.arc(0, 0, body.r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    if (body.kind === 'heavy') {
      ctx.fillStyle = style.hub;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const w = body.hw * 2;
    const h = body.hh * 2;
    ctx.beginPath();
    ctx.roundRect(-body.hw, -body.hh, w, h, 5);
    ctx.fill();
    ctx.stroke();
    if (body.kind === 'wood' || body.kind === 'plank') drawWoodGrain(ctx, body, style);
    if (body.kind === 'target') drawStar(ctx, 0, 0, Math.min(body.hw, body.hh) * 0.55);
  }
}

/** One body, with a soft shadow and a pin bolt when it is pinned. */
export function drawBody(ctx, body) {
  // Soft shadow on the floor.
  if (body.y < FLOOR_Y + 40 && body.kind !== 'ground') {
    const height = Math.max(0, FLOOR_Y - body.y);
    const alpha = Math.max(0.05, 0.22 - height / 1800);
    const spread = (body.shape === 'circle' ? body.r : body.hw) + 8;
    ctx.fillStyle = `rgba(60, 35, 10, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(body.x, FLOOR_Y + 4, spread, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.sleeping) ctx.globalAlpha = 0.92;
  drawBodyShape(ctx, body);
  ctx.restore();
  if (body.pinned && body.kind !== 'ground') {
    ctx.fillStyle = '#2c2c34';
    ctx.beginPath();
    ctx.arc(body.x, body.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e8ef';
    ctx.beginPath();
    ctx.arc(body.x, body.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Velocity arrows over moving bodies, toggled with G. */
export function drawVelocityArrows(ctx, world) {
  ctx.save();
  ctx.strokeStyle = 'rgba(30, 90, 160, 0.85)';
  ctx.fillStyle = 'rgba(30, 90, 160, 0.85)';
  ctx.lineWidth = 3;
  for (const b of world.bodies) {
    if (b.invMass === 0 || b.sleeping) continue;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < 60) continue;
    const scale = Math.min(70, speed * 0.12);
    const ex = b.x + (b.vx / speed) * scale;
    const ey = b.y + (b.vy / speed) * scale;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    const ang = Math.atan2(b.vy, b.vx);
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - Math.cos(ang - 0.45) * 10, ey - Math.sin(ang - 0.45) * 10);
    ctx.lineTo(ex - Math.cos(ang + 0.45) * 10, ey - Math.sin(ang + 0.45) * 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The ghost outline that previews where a part will spawn. */
export function drawGhost(ctx, ghost) {
  if (!ghost) return;
  ctx.save();
  ctx.translate(ghost.x, ghost.y);
  ctx.rotate(ghost.angle);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = ghost.overlap ? '#c0392b' : '#2e7d32';
  ctx.strokeStyle = ghost.overlap ? '#7d1f14' : '#1b4d1f';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (ghost.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, ghost.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.roundRect(-ghost.hw, -ghost.hh, ghost.hw * 2, ghost.hh * 2, 5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** The spring line from the mouse to a dragged part. */
export function drawDragLine(ctx, fromX, fromY, toX, toY) {
  ctx.save();
  ctx.strokeStyle = 'rgba(40, 40, 50, 0.7)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();
  ctx.restore();
}
