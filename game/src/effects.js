// Tumbleworks effects: dust puffs and wood chips on hard impacts, a short
// screen shake for the heaviest hits, and floating score text. All particles
// are plain data — no images, no libraries.

export function createEffects() {
  return { particles: [], shake: 0, floaters: [] };
}

/** Spawn dust + chips at a contact point; strength follows impact speed. */
export function burstImpact(effects, x, y, speed, kind = 'dust') {
  const count = Math.min(14, 2 + Math.floor(speed / 60));
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spread = 30 + Math.random() * speed * 0.25;
    effects.particles.push({
      x,
      y,
      vx: Math.cos(angle) * spread,
      vy: Math.sin(angle) * spread - 40,
      life: 0.5 + Math.random() * 0.4,
      age: 0,
      size: 3 + Math.random() * (kind === 'wood' ? 5 : 4),
      kind,
    });
  }
  if (speed > 500) effects.shake = Math.min(10, (speed - 500) / 60);
}

/** Floating text that rises and fades, e.g. "+100" on a crate going down. */
export function burstFloater(effects, x, y, text, color = '#2e7d32') {
  effects.floaters.push({ x, y, text, color, age: 0, life: 1.2 });
}

export function updateEffects(effects, dt) {
  for (const p of effects.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    p.vx *= 0.98;
  }
  effects.particles = effects.particles.filter((p) => p.age < p.life);
  for (const f of effects.floaters) {
    f.age += dt;
    f.y -= 34 * dt;
  }
  effects.floaters = effects.floaters.filter((f) => f.age < f.life);
  if (effects.shake > 0) effects.shake = Math.max(0, effects.shake - dt * 26);
}

export function drawEffects(ctx, effects) {
  for (const p of effects.particles) {
    const alpha = 1 - p.age / p.life;
    ctx.fillStyle =
      p.kind === 'wood'
        ? `rgba(160, 110, 55, ${alpha.toFixed(3)})`
        : `rgba(190, 170, 130, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1 - p.age / p.life * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px system-ui, sans-serif';
  for (const f of effects.floaters) {
    const alpha = 1 - f.age / f.life;
    ctx.fillStyle = f.color;
    ctx.globalAlpha = alpha;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.restore();
}
