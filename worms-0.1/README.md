# Worms Armageddon 1999

An unofficial 2D browser prototype inspired by the 1999 Worms Armageddon game.
Two teams of two fight on destructible terrain. Play locally on one device or
against the computer; the last team standing wins.

## Play

Open `index.html` in a browser, or start the repository game server with
`python3 scripts/game-server.py start` and visit `/worms-0.1/`. Choose a mode.
Choose Moonlit Island for a gentler field or Twin Cliffs for high ledges, sheltered
bowls, rock overhangs and a gap above the water. Restart keeps the selected map.

- Arrow keys move and aim; W jumps. Select the launcher with 1, the timed,
  bouncing grenade with 2, or the shotgun with 3. Hold Space to charge and
  release it to fire. The shotgun fires at fixed power on release.
- The shotgun hits the first character in its short, straight line of fire,
  including a teammate. It deals up to 35 damage and knockback, is stopped by
  terrain, and does not carve it. One shot ends the turn; the computer can use
  it when a target is in range.
- Touch controls below the battlefield provide the same actions. Hold the fire
  button and release it to shoot. Landscape orientation is recommended on
  phones. Turns last 45 seconds.
- Falling in water eliminates a character. Blasts remove terrain and can hurt
  or push either team. Large falls cause damage. Simultaneous elimination is
  a draw.
- Wind changes each turn, from calm to strength 3 left or right. It curves
  launcher shots, including the computer's; grenades and shotgun shots are
  unaffected. Check the wind indicator before aiming. The power indicator
  fills while charging, and the timer changes colour in its final 10 seconds.
- Team health stays visible during play. The camera button defaults to a
  full-map view and can switch to following the active character, projectile
  and impact, zooming out slightly for projectiles. With reduced motion
  enabled, the camera stays on the full map and animated damage, shotgun and
  blast effects are suppressed.
- Each character has a name and a health value above them; team colours and
  the turn marker help identify who is acting.
- P or the Pause button pauses; returning to a hidden tab requires resuming.
  F or the fullscreen button toggles fullscreen in supported browsers. H
  returns to the games menu. Restart starts the current mode again. Sound is
  off until enabled.

The prototype has two battlefields, three weapons, no saves, no network play
and no campaign. Its 3D art takes visual cues from the 1999 reference: stacked
rock silhouettes, shaded cliff faces, banded water and high-contrast team
labels. The models, textures and sounds are original.
Both renderers use the same procedural rock texture, clipped to the
destructible terrain; distant scenery is decorative and has no collision.

When served over HTTP(S), the game uses the repository's pinned Three.js
renderer on WebGL 2. The orthographic side view uses the same coordinates and
destructible terrain mask as the 2D simulation. Opening the page from disk,
missing WebGL or losing the graphics context uses the Canvas 2D fallback
without ending the match. Reduced motion freezes the decorative waves and
suppresses explosion rings. No backend, build step or external assets are
required.

## Test

Run `node --test scripts/test_island_skirmish.js scripts/test_worms_presentation.js`
from the repository root.
Check keyboard and touch play, both modes, display sizes and sound in a browser
as well; the unit tests do not replace playtesting.
