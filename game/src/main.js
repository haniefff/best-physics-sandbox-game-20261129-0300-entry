// Tumbleworks boot and game loop. Fixed-step simulation (1/120 s), a render
// each animation frame, and a ?shot= mode that builds a fixed demo scene,
// runs it a fixed number of steps and freezes — so the screenshots are
// reproducible renders of the game's own code.
//
// The game object is exposed as window.__tumbleworks for automated checks:
// its world, score, pause state and a snapshot() helper that reports counts.

import { stepWorld, totalKineticEnergy, removeBody } from './physics.js';
import { createEmptyWorld, DEMO_SCENES, WORLD_W, WORLD_H } from './world.js';
import {
  drawBackdrop,
  drawTargetLine,
  drawBody,
  drawVelocityArrows,
  drawGhost,
  drawDragLine,
} from './render.js';
import { createEffects, updateEffects, drawEffects, burstImpact } from './effects.js';
import { createAudio, playThud } from './audio.js';
import { createInput, attachInput, applyDragSpring, ghostFor } from './input.js';
import { createChallenge, updateChallenge, startLevel } from './levels.js';
import {
  buildToolbar,
  buildLevelBar,
  refreshLevelBar,
  wireButtons,
  setStatusLine,
  setHud,
  showLevelClearCard,
  hideLevelClearCard,
} from './ui.js';

const STEP = 1 / 120;
const MAX_CHAOS_ENERGY = 900000;

function createGame(canvas) {
  const game = {
    canvas,
    ctx: canvas.getContext('2d'),
    world: createEmptyWorld(),
    input: createInput(),
    effects: createEffects(),
    audio: createAudio(),
    challenge: createChallenge(),
    score: 0,
    chaosLevel: 0,
    paused: false,
    showArrows: false,
    shotMode: null,
    statusText: 'Welcome to Tumbleworks! Pick a part and click the yard to build.',
    accumulator: 0,
    lastTime: 0,
    frame: 0,
  };
  return game;
}

// ---- game actions used by the UI and input ----

function gameActions(game) {
  game.setTool = (tool) => {
    game.input.tool = tool;
    game.refreshToolbar();
    const hints = {
      grab: 'Grab tool: drag parts to move or throw them.',
      block: 'Wood Block: click the yard to place a block. R rotates the preview.',
      plank: 'Plank: click to place a long beam. R rotates it.',
      ball: 'Ball: click to drop a bouncy ball.',
      wheel: 'Wheel: click to drop a wheel — it rolls!',
      heavy: 'Wrecker Ball: heavy! Drop it on a tower to smash it.',
      pin: 'Pin tool: click a part to bolt it in place, click again to free it.',
      erase: 'Eraser: click a part to remove it. Right-click works too.',
    };
    game.setStatus(hints[tool] ?? '');
  };

  game.refreshToolbar = () => {
    for (const button of document.querySelectorAll('.tool-btn')) {
      button.classList.toggle('active', button.dataset.tool === game.input.tool);
    }
  };

  game.setStatus = (text) => {
    game.statusText = text;
    setStatusLine(text);
  };

  game.togglePause = () => {
    game.paused = !game.paused;
    document.getElementById('btn-pause').textContent = game.paused ? '▶ Resume' : '⏸ Pause';
    game.setStatus(game.paused ? 'Paused — press Space to resume.' : 'Running!');
  };

  game.clearParts = () => {
    for (const b of [...game.world.bodies]) {
      if (b.kind !== 'ground') removeBody(game.world, b);
    }
    game.setStatus('Yard cleared. Build something new!');
  };

  game.toggleSound = () => {
    game.audio.muted = !game.audio.muted;
    document.getElementById('btn-sound').textContent = game.audio.muted
      ? '🔇 Sound off'
      : '🔊 Sound on';
  };

  game.toggleVelocityArrows = () => {
    game.showArrows = !game.showArrows;
    document.getElementById('btn-arrows').textContent = game.showArrows
      ? '➶ Arrows on'
      : '➶ Arrows off';
  };

  game.toggleHelp = () => {
    document.getElementById('help-overlay').classList.toggle('hidden');
  };

  game.toggleMode = () => {
    if (game.challenge.active) game.toFreeBuild();
    else startLevel(game, 0);
    refreshLevelBar(game);
  };

  game.toFreeBuild = () => {
    game.challenge.active = false;
    game.challenge.cleared = false;
    hideLevelClearCard();
    game.resetWorld();
    document.getElementById('btn-mode').textContent = '🏆 Challenge';
    game.setStatus('Free Build — no goals, just build and smash.');
    refreshLevelBar(game);
  };

  game.nextLevel = () => {
    hideLevelClearCard();
    const next = game.challenge.levelIndex + 1;
    if (next < 3) startLevel(game, next);
    else game.toFreeBuild();
    refreshLevelBar(game);
  };

  game.replayLevel = () => {
    hideLevelClearCard();
    startLevel(game, game.challenge.levelIndex);
    refreshLevelBar(game);
  };

  game.resetWorld = () => {
    game.world = createEmptyWorld();
    game.input.dragged = null;
    game.effects = createEffects();
  };

  game.onPartSpawned = () => {
    if (game.challenge.active && !game.challenge.cleared) {
      game.challenge.partsSpent++;
    }
  };

  game.showLevelClear = (score, stars, hasNext) => {
    showLevelClearCard(game, score, stars, hasNext);
  };
}

// ---- simulation ----

function handleImpacts(game, contacts) {
  for (const c of contacts) {
    if (c.penetration < 0.5) continue;
    const relVx = c.bx.vx - c.ax.vx;
    const relVy = c.bx.vy - c.ax.vy;
    const impact = Math.abs(relVx * c.nx + relVy * c.ny);
    if (impact < 120) continue;
    const kind = c.ax.kind === 'wood' || c.ax.kind === 'plank' || c.bx.kind === 'wood' || c.bx.kind === 'plank'
      ? 'wood'
      : 'dust';
    burstImpact(game.effects, c.px, c.py, impact, kind);
    if (impact > 200) playThud(game.audio, impact);
  }
}

function stepGame(game, dt) {
  applyDragSpring(game.input, dt);
  const contacts = stepWorld(game.world, dt);
  handleImpacts(game, contacts);
  updateEffects(game.effects, dt);
  updateChallenge(game);
  game.chaosLevel = Math.min(1, totalKineticEnergy(game.world) / MAX_CHAOS_ENERGY);
}

// ---- rendering ----

function render(game) {
  const ctx = game.ctx;
  ctx.save();
  if (game.effects.shake > 0.5) {
    ctx.translate(
      (Math.random() - 0.5) * game.effects.shake,
      (Math.random() - 0.5) * game.effects.shake,
    );
  }
  drawBackdrop(ctx);
  if (game.challenge.active) drawTargetLine(ctx);
  for (const b of game.world.bodies) {
    if (b.kind === 'ground') continue;
    drawBody(ctx, b);
  }
  drawEffects(ctx, game.effects);
  if (game.showArrows) drawVelocityArrows(ctx, game.world);
  const ghost = ghostFor(game.input);
  if (ghost) drawGhost(ctx, ghost);
  if (game.input.dragged && game.input.mouseDown) {
    drawDragLine(ctx, game.input.mouseX, game.input.mouseY, game.input.dragged.x, game.input.dragged.y);
  }
  ctx.restore();
  drawHudBar(ctx, game);
  setHud(game);
}

/** Top-left in-canvas panel: title, mode and live counts. */
function drawHudBar(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(255, 251, 240, 0.88)';
  ctx.strokeStyle = 'rgba(120, 90, 40, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(10, 10, 330, 74, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4a2f14';
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('TUMBLEWORKS', 22, 38);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#6b4a22';
  const parts = game.world.bodies.filter((b) => b.kind !== 'ground').length;
  const moving = game.world.bodies.filter((b) => !b.sleeping && b.invMass !== 0).length;
  ctx.fillText(
    `${game.challenge.active ? 'Challenge' : 'Free Build'}  ·  ${parts} parts  ·  ${moving} moving`,
    22,
    62,
  );
  ctx.restore();
  if (game.paused) {
    ctx.save();
    ctx.fillStyle = 'rgba(40, 25, 5, 0.45)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press Space to resume', WORLD_W / 2, WORLD_H / 2);
    ctx.restore();
  }
}

// ---- ?shot= mode: fixed scene, fixed steps, frozen frame ----

function runShotMode(game, name) {
  const scene = DEMO_SCENES[name];
  if (!scene) return false;
  game.shotMode = name;
  game.world = createEmptyWorld();
  const { steps } = scene(game.world);
  for (let i = 0; i < steps; i++) stepGame(game, STEP);
  updateEffects(game.effects, 0.05);
  render(game);
  document.title = `Tumbleworks — ${name} shot`;
  return true;
}

// ---- boot ----

function boot() {
  const canvas = document.getElementById('game');
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
  const game = createGame(canvas);
  gameActions(game);
  buildToolbar(game);
  buildLevelBar(game);
  wireButtons(game);
  attachInput(game);
  setStatusLine(game.statusText);

  // A starter scene so the yard is never empty on first open.
  const demo = DEMO_SCENES.build(game.world);
  for (let i = 0; i < demo.steps; i++) stepWorld(game.world, STEP);

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot && runShotMode(game, shot)) {
    exposeForChecks(game);
    return;
  }

  game.lastTime = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - game.lastTime) / 1000);
    game.lastTime = now;
    game.frame++;
    if (!game.paused) {
      game.accumulator += dt;
      while (game.accumulator >= STEP) {
        stepGame(game, STEP);
        game.accumulator -= STEP;
      }
    }
    render(game);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  exposeForChecks(game);
}

/** Small inspection handle for automated QA (read-only state, no cheats). */
function exposeForChecks(game) {
  window.__tumbleworks = {
    game,
    snapshot() {
      const bodies = game.world.bodies;
      return {
        bodies: bodies.length,
        parts: bodies.filter((b) => b.kind !== 'ground').length,
        moving: bodies.filter((b) => !b.sleeping && b.invMass !== 0).length,
        sleeping: bodies.filter((b) => b.sleeping).length,
        score: game.score,
        paused: game.paused,
        mode: game.challenge.active ? 'challenge' : 'free',
        shot: game.shotMode,
        status: game.statusText,
        errors: window.__tumbleworksErrors ?? [],
      };
    },
  };
}

window.__tumbleworksErrors = [];
window.addEventListener('error', (event) => {
  window.__tumbleworksErrors.push(String(event.message ?? event.error));
});

boot();
