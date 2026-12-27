# Angry Bird 0.2

Slingshot physics puzzle from Ekipa spod Lipy. Pull back the sling, launch the birds and topple the wild boars' towers. The cast is original and based on the Podlasie forest. All artwork is generated in code and all sounds are synthesised; no Angry Birds assets are used.

Version 0.2 plays the same as [0.1](../angry-bird-0.1/README.md), with new 3D graphics. It is the default development target for Angry Bird on the `feature/angry-birds` branch; keep 0.1 unchanged.

## Play

Open this directory's `index.html` in a browser with the full repository present, or visit http://localhost:8765/angry-bird-0.2/ after starting the repository game server:

```sh
python3 scripts/game-server.py start
```

Drag the bird back and release. A dotted path previews the first part of the flight. Tap or click during flight to use the bird's power.
Alternatively, use the arrow keys to pull the bird and Space to launch; press Space again during flight to use its power. Click the playfield if focus has moved to a toolbar button.

- **Hoopoe:** no power. **Kingfisher:** splits into three. **Swallow:** speed boost. **Eagle-owl:** explodes and pushes nearby blocks and boars.
- Wood, stone and glass have different strength and weight, and crack in two stages before breaking. Boars are defeated by impacts and falls; big boars in acorn caps are tougher.
- Every five levels have their own setting: meadow, autumn forest, sunset hills and moonlit night.
- Stars depend on birds left: 3 stars with at least half of the birds unused, 2 with at least one, otherwise 1. A level unlocks when the previous one is cleared.
- **P** pause, **R** restart, **S** sound, **B** skin shop, **H** / **Esc** games menu. Switching tabs pauses automatically.

## Coins and skins

Clearing a level pays 4 coins per boar and 5 per star, plus 10 on the first clear. Eight cosmetic skins (hats, shades, halo, crown) cost 15 to 120 coins. Skins also change the trail colour and never change physics.

## Technology

Phaser 3 with Matter physics from the shared `../mario-0.3/vendor/phaser.min.js` (see its `PHASER-LICENSE.txt`); keep that path available when deploying. No build step, backend or external scripts. Three.js r180 from `../minecraft/shared/vendor/three/0.180.0/` draws the game in 3D; keep that path available too.

- `view3d.js` owns the renderer and camera, `models3d.js` the cast, blocks and slingshot, `themes3d.js` the four settings, `effects3d.js` debris, smoke and explosions, and `shapes3d.js` shared geometry helpers.
- Phaser runs all physics, input and rules on a flat plane. The camera maps that plane exactly to the 960x540 playfield, so aiming is the same in both views. Debris is visual only.
- In code and level data the birds keep their 0.1 keys: `red` hoopoe, `blue` kingfisher, `yellow` swallow, `black` eagle-owl; `pig` is a boar.
- If WebGL or the 3D modules are unavailable, including when the page is opened from disk, the game uses simpler 2D drawings of the same cast. A lost graphics context switches to 2D without interrupting the level.
- Slow devices automatically get a lower resolution, then no shadows.

Level layouts live in `levels.js`: each object rests on whatever is below it, so layouts stay valid when sizes change. Sound effects are synthesised with the Web Audio API and start only after interaction. Reduced-motion settings disable screen shake, camera drift, idle movement, drifting scenery and star animation.

Progress, coins, skins and the sound setting use `localStorage/gry_angry_bird_0_2`, separate from 0.1. Version 0.2 starts fresh without importing or changing 0.1 saves. Invalid saved data is ignored; storage errors show a warning and do not stop play.

## Tests

```sh
node --test scripts/test_angry_bird.js
```

The tests cover level data, star rules, key gameplay and UI regressions, the 3D camera mapping and the 2D fallback. Physics and rendering can also be checked by playing in a browser.
