# Worms Armageddon 1999

An unofficial 2D browser prototype inspired by the 1999 Worms Armageddon game.
Two teams of two fight on destructible terrain. Play locally on one device or
against the computer; the last team standing wins.

## Play

Open `index.html` in a browser, or start the repository game server with
`python3 scripts/game-server.py start` and visit `/worms-0.1/`. Choose a mode.

- Arrow keys move and aim; W jumps. Select the launcher with 1 or the timed,
  bouncing grenade with 2. Hold Space to charge and release it to fire.
- Touch controls below the battlefield provide the same actions. Hold the fire
  button and release it to shoot. Landscape orientation is recommended on
  phones. Turns last 45 seconds.
- Falling in water eliminates a character. Blasts remove terrain and can hurt
  or push either team. Large falls cause damage. Simultaneous elimination is
  a draw.
- P or the Pause button pauses; returning to a hidden tab requires resuming.
  F or the fullscreen button toggles fullscreen in supported browsers. H
  returns to the games menu. Restart starts the current mode again. Sound is
  off until enabled.

The prototype has one island, two weapons, no wind, no saves, no network play
and no campaign. Its 3D art takes visual cues from the 1999 reference: stacked
rock silhouettes, shaded cliff faces, banded water and high-contrast team
labels. The models, textures and sounds are original.

When served over HTTP(S), the game uses the repository's pinned Three.js
renderer on WebGL 2. The orthographic side view uses the same coordinates and
destructible terrain mask as the 2D simulation. Opening the page from disk,
missing WebGL or losing the graphics context uses the Canvas 2D fallback
without ending the match. Reduced motion freezes the decorative waves and
suppresses explosion rings. No backend, build step or external assets are
required.

## Test

Run `node --test scripts/test_island_skirmish.js` from the repository root.
Check keyboard and touch play, both modes, display sizes and sound in a browser
as well; the unit tests do not replace playtesting.
