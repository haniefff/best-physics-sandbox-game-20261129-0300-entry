// Tumbleworks challenge mode: three knock-down levels, each a tower with red
// target crates. A crate counts when it falls below the red target line.
// Score rewards few parts spent and fast clears, and each cleared level
// earns stars.

import { LEVELS, targetCratesDown } from './world.js';
import { burstFloater } from './effects.js';
import { playChime } from './audio.js';

export function createChallenge() {
  return {
    active: false,
    levelIndex: 0,
    partsSpent: 0,
    startedAt: 0,
    cleared: false,
    clearAt: 0,
    downSeen: 0,
    stars: [0, 0, 0],
  };
}

/** Start (or restart) a level: rebuild its tower in a fresh world. */
export function startLevel(game, index) {
  const challenge = game.challenge;
  challenge.active = true;
  challenge.levelIndex = index;
  challenge.partsSpent = 0;
  challenge.startedAt = performance.now();
  challenge.cleared = false;
  challenge.clearAt = 0;
  challenge.downSeen = 0;
  game.resetWorld();
  LEVELS[index].build(game.world);
  document.getElementById('btn-mode').textContent = '🧱 Free Build';
  game.setStatus(`${LEVELS[index].name} — ${LEVELS[index].hint}`);
}

/** Score for a clear: 100 per crate, minus parts, plus a time bonus. */
export function scoreForClear(challenge, totalCrates, elapsedMs) {
  const timeBonus = Math.max(0, 300 - Math.floor(elapsedMs / 1000) * 5);
  return totalCrates * 100 - challenge.partsSpent * 10 + timeBonus;
}

function starsForClear(challenge, totalCrates, elapsedMs) {
  if (challenge.partsSpent <= totalCrates + 1 && elapsedMs < 45000) return 3;
  if (challenge.partsSpent <= totalCrates + 4 && elapsedMs < 90000) return 2;
  return 1;
}

/** Call every frame: watch crates fall, celebrate, and mark the clear. */
export function updateChallenge(game) {
  const challenge = game.challenge;
  if (!challenge.active || challenge.cleared) return;
  const { down, total } = targetCratesDown(game.world);
  if (down > challenge.downSeen) {
    challenge.downSeen = down;
    for (const b of game.world.bodies) {
      if (b.kind === 'target' && b.y > 560) {
        burstFloater(game.effects, b.x, b.y - 30, '+100', '#c0392b');
      }
    }
    game.setStatus(`Target down! ${down} of ${total} crates below the line.`);
  }
  if (total > 0 && down >= total) {
    challenge.cleared = true;
    challenge.clearAt = performance.now();
    const elapsed = challenge.clearAt - challenge.startedAt;
    const score = scoreForClear(challenge, total, elapsed);
    const stars = starsForClear(challenge, total, elapsed);
    challenge.stars[challenge.levelIndex] = Math.max(
      challenge.stars[challenge.levelIndex],
      stars,
    );
    game.score += score;
    playChime(game.audio);
    const level = LEVELS[challenge.levelIndex];
    const next = challenge.levelIndex + 1;
    game.setStatus(
      `Level clear! ${level.name} — ${'★'.repeat(stars)} +${score} pts` +
        (next < LEVELS.length ? ' — next level unlocked!' : ' — all levels cleared!'),
    );
    game.showLevelClear(score, stars, next < LEVELS.length);
  }
}
