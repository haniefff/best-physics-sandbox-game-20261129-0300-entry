# Tumbleworks — Physics Sandbox: design

## The game
A 2D physics sandbox in a desktop browser. The player builds structures from
parts, then knocks them down, rolls balls through them, and takes on small
knock-down challenges. Everything is drawn on one canvas; the toolbar is plain
HTML buttons above it. No library, no network, no build step: vanilla JS
modules under `game/src/`, one custom physics engine written from scratch.

## The physics engine (`physics.js`)
Bodies are circles or boxes with position, angle, velocity, angular velocity,
mass, restitution and friction. Each fixed step (1/120 s, two substeps per
frame) runs: apply gravity, integrate, then collide and resolve.

- circle–circle: distance test, normal from centres.
- circle–box: closest point on the box to the circle centre.
- box–box: separating-axis test on the four face normals, smallest overlap wins.
- Resolution: impulse along the contact normal with restitution, a tangent
  friction impulse clamped by `mu * normalImpulse`, and a small positional
  correction so stacks do not sink. Two contact points per box pair when the
  overlap region is wide, so planks rest flat instead of tipping.
- Sleeping: a body whose speed stays tiny for a while sleeps (skipped by the
  solver) until something touches it or the player grabs it. This is what
  makes tall stacks stand still instead of jittering apart.
- Ground and walls are static boxes. A pinned body is static too, drawn with
  a bolt marker; unpinning restores its mass.

## Tools and controls (`input.js`, `ui.js`)
- Build tools: Wood Block, Plank, Ball, Wheel, Heavy Ball (wrecker), Pin.
- Click empty space with a build tool: spawn the part there. Drag a part:
  move it (a soft spring pulls it to the mouse, so heavy parts lag and feel
  heavy). Drag with the Grab tool to throw parts. Right-click / Eraser tool
  deletes a part. Click a pinned part with the Pin tool to unpin it.
- Keyboard: `1–6` pick a tool, `Space` pause, `R` rotate the ghost preview
  15°, `C` clear, `G` toggle velocity arrows, `H` toggle help.
- A ghost outline follows the mouse and shows exactly where the part will
  land, with a red tint when the spot overlaps another part.

## Modes (`levels.js`)
- **Free Build**: an empty yard with a floor and two walls. Build anything,
  knock it over, start again. A parts counter and a "chaos meter" (total
  kinetic energy) sit in the corner.
- **Challenge**: three levels, each a pre-built tower with red target crates.
  Knock every target crate off its perch (below the red dashed line, or off
  the platform) using as few parts as you can. Score = targets down, minus
  parts spent, plus a time bonus. Clearing a level unlocks the next; the
  level-select bar shows stars earned.

## Feel and polish (`effects.js`, `audio.js`)
- Dust puffs and a few flying chips on hard impacts, scaled by impact speed.
- A short screen shake on the heaviest hits only.
- Velocity arrows (toggle) so the player can see which way things are moving.
- Sound is synthesised with WebAudio (a filtered noise thud whose pitch and
  volume follow impact speed, a soft click on spawn, a chime on level clear).
  No audio files. A mute button sits in the toolbar; sound starts only after
  the first click, as browsers require.

## Look (`render.js`)
Warm workshop look: a pale blueprint-paper sky, a wooden floor with grain
lines, soft shadows under parts, wood parts with plank lines and end grain,
metal balls with a highlight, red target crates with a star. Parts are drawn
with a slight bevel so they read as solid objects, not flat rectangles.

## Screenshots
The game reads `?shot=` from the URL: `cover`, `collapse`, `build`, `chaos`.
Each one builds a fixed scene, runs the simulation a fixed number of steps,
and freezes at a moment that shows parts mid-motion, so the screenshots are
reproducible renders of the game's own code.

## Files
- `game/index.html` — page shell, toolbar, canvas.
- `game/src/main.js` — boot, game loop, mode switching.
- `game/src/physics.js` — bodies, collision, solver, sleeping.
- `game/src/world.js` — scene building, demo scenes, challenge levels.
- `game/src/render.js` — all canvas drawing.
- `game/src/input.js` — mouse, keyboard, drag spring, ghost preview.
- `game/src/effects.js` — dust, chips, screen shake, floating score text.
- `game/src/audio.js` — WebAudio thuds, clicks, chimes.
- `game/src/levels.js` — challenge level definitions and scoring.
- `game/src/ui.js` — toolbar wiring, HUD, level select, help overlay.
- `main.ts` — copies `game/` and `screenshots/` to the output dir and
  writes `dossier.json` with the kit's `buildDossier`.
