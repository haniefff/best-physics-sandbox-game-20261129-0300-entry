// Tumbleworks UI: wires the toolbar buttons, the mode switch, the level
// bar, the help overlay and the level-clear card to the game. The toolbar is
// plain HTML above the canvas so it stays crisp and readable in screenshots.

import { TOOLS } from './input.js';
import { LEVELS } from './world.js';
import { startLevel } from './levels.js';

const TOOL_LABELS = {
  grab: 'Grab',
  block: 'Wood Block',
  plank: 'Plank',
  ball: 'Ball',
  wheel: 'Wheel',
  heavy: 'Wrecker',
  pin: 'Pin',
  erase: 'Erase',
};

export function buildToolbar(game) {
  const bar = document.getElementById('toolbar');
  bar.innerHTML = '';
  for (const tool of TOOLS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tool-btn';
    button.dataset.tool = tool;
    button.textContent = TOOL_LABELS[tool];
    button.title = toolHint(tool);
    button.addEventListener('click', () => game.setTool(tool));
    bar.appendChild(button);
  }
  game.refreshToolbar();
}

function toolHint(tool) {
  switch (tool) {
    case 'grab': return 'Grab and throw parts (1)';
    case 'block': return 'Spawn a wood block (2)';
    case 'plank': return 'Spawn a plank (3)';
    case 'ball': return 'Spawn a ball (4)';
    case 'wheel': return 'Spawn a wheel (5)';
    case 'heavy': return 'Spawn a heavy wrecker ball (6)';
    case 'pin': return 'Pin a part in place, or unpin it (7)';
    case 'erase': return 'Delete a part (8)';
    default: return tool;
  }
}

export function buildLevelBar(game) {
  const bar = document.getElementById('level-bar');
  bar.innerHTML = '';
  LEVELS.forEach((level, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'level-btn';
    button.dataset.level = String(i);
    button.textContent = `${i + 1}. ${level.name}`;
    button.addEventListener('click', () => startLevel(game, i));
    bar.appendChild(button);
  });
}

export function refreshLevelBar(game) {
  for (const button of document.querySelectorAll('.level-btn')) {
    const i = Number(button.dataset.level);
    const stars = game.challenge.stars[i];
    const active = game.challenge.active && game.challenge.levelIndex === i;
    button.classList.toggle('active', active);
    button.textContent = `${i + 1}. ${LEVELS[i].name}${stars ? ` ${'★'.repeat(stars)}` : ''}`;
  }
}

export function wireButtons(game) {
  document.getElementById('btn-pause').addEventListener('click', () => game.togglePause());
  document.getElementById('btn-clear').addEventListener('click', () => game.clearParts());
  document.getElementById('btn-sound').addEventListener('click', () => game.toggleSound());
  document.getElementById('btn-arrows').addEventListener('click', () => game.toggleVelocityArrows());
  document.getElementById('btn-help').addEventListener('click', () => game.toggleHelp());
  document.getElementById('btn-mode').addEventListener('click', () => game.toggleMode());
  document.getElementById('help-close').addEventListener('click', () => game.toggleHelp());
  document.getElementById('clear-next').addEventListener('click', () => game.nextLevel());
  document.getElementById('clear-replay').addEventListener('click', () => game.replayLevel());
  document.getElementById('clear-free').addEventListener('click', () => game.toFreeBuild());
}

export function setStatusLine(text) {
  document.getElementById('status-line').textContent = text;
}

/** The HUD numbers under the toolbar: parts, chaos, score. */
export function setHud(game) {
  const parts = game.world.bodies.filter((b) => b.kind !== 'ground').length;
  document.getElementById('hud-parts').textContent = `Parts: ${parts}`;
  const chaos = Math.round(game.chaosLevel * 100);
  document.getElementById('hud-chaos').textContent = `Chaos: ${chaos}%`;
  document.getElementById('hud-score').textContent = `Score: ${game.score}`;
  const mode = game.challenge.active
    ? `Challenge: ${LEVELS[game.challenge.levelIndex].name}`
    : 'Free Build';
  document.getElementById('hud-mode').textContent = mode;
}

export function showLevelClearCard(game, score, stars, hasNext) {
  document.getElementById('clear-score').textContent = `+${score} points`;
  document.getElementById('clear-stars').textContent = '★'.repeat(stars);
  document.getElementById('clear-next').style.display = hasNext ? '' : 'none';
  document.getElementById('level-clear').classList.remove('hidden');
}

export function hideLevelClearCard() {
  document.getElementById('level-clear').classList.add('hidden');
}
