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
- **Treasure bird:** a golden capercaillie with a jewelled crown and tail, gold sunglasses, a diamond pendant, a velvet cape, a halo and wings of light. Press **M** to load it instead of the bird on the slingshot, and again to switch back. Tap, or press Space or M, in flight to use every bird's power at once; otherwise the powers go off on the first thing it touches or when it flies past everything. It blows a wind blast, drops an exploding egg and splits into seven puffed-up golden birds that chase the boars, drill through up to eight blocks each and explode where they land. Then comes the Golden Storm: every block turns to gold, lightning defeats every boar and diamonds rain down. Judgement Day ends it: a beam of light sweeps everything away and finishes in a supernova. One shot always clears the level with three stars, bosses included. Pressing M while an ordinary bird is flying turns that bird into the treasure bird and uses its powers at once. It is free, uses up one bird like any other shot, and pays coins like any other three-star win.
- Wood, stone and glass have different strength and weight, and crack in two stages before breaking. Birds, explosions and moving blocks hurt boars. A short fall does not, but landing from three boar heights or more is fatal, a falling log or slab at least 100 units long crushes a boar, and a boar pushed off the screen counts as defeated; big boars in acorn caps are tougher.
- There are 150 levels. Levels 50, 100 and 150 have a boss with a health bar and armour that falls off at half health: the Iron Boar, the Crystal Boar and the Boar King. A falling log hurts a boss but does not defeat it at once.
- Every five levels have their own setting, 24 in all: meadow, autumn forest, sunset hills, moonlit night, dark forest, snowy valley, sunny beach, golden desert, candy land, haunted woods, wild jungle, volcano, under the sea, cherry blossom, crystal cave, savanna, moon base, mushroom valley, misty swamp, northern lights, neon city, cloud kingdom, stormy hills and golden kingdom.
- Stars depend on birds left: 3 stars with at least half of the birds unused, 2 with at least one, otherwise 1. A level unlocks when the previous one is cleared.
- **P** pause, **R** restart, **S** sound, **B** skin shop, **H** / **Esc** games menu. Switching tabs pauses automatically.

## Coins, skins and birds

Clearing a level pays 4 coins per boar and 5 per star, plus 10 on the first clear and 100 for beating a boss the first time. The shop has 38 skins, from bunny ears to a dragon; all but Classic cost 15 to 400 coins. Skins also change the trail colour and never change physics.

The shop's Birds tab sells six birds for 380 to 500 coins, about ten levels of earnings each. The one you take along joins every level as an extra first bird: White Stork (drops an exploding egg), Woodpecker (drills through blocks), Bullfinch (puffs up), Raven (wind blast), Falcon (dives at the nearest boar) and Firebird (biggest explosion).

## Technology

Phaser 3 with Matter physics from the shared `../mario-0.3/vendor/phaser.min.js` (see its `PHASER-LICENSE.txt`); keep that path available when deploying. No build step, backend or external scripts. Three.js r180 from `../minecraft/shared/vendor/three/0.180.0/` draws the game in 3D; keep that path available too.

- `view3d.js` owns the renderer and camera, `models3d.js` the cast, blocks and slingshot, `treasure3d.js` the treasure bird's outfit, `themes3d.js` the settings (palettes in `biomes3d.js`, trees and landmarks in `scenery3d.js`), `effects3d.js` debris, smoke and explosions, and `shapes3d.js` shared geometry helpers.
- Phaser runs all physics, input and rules on a flat plane. The camera maps that plane exactly to the 960x540 playfield, so aiming is the same in both views. Debris is visual only.
- In code and level data the birds keep their 0.1 keys: `red` hoopoe, `blue` kingfisher, `yellow` swallow, `black` eagle-owl, `treasure` capercaillie; `pig` is a boar.
- If WebGL or the 3D modules are unavailable, including when the page is opened from disk, the game uses simpler 2D drawings of the same cast. A lost graphics context switches to 2D without interrupting the level.
- Only the three most recently shown settings stay in memory. The 2D view keeps one backdrop.
- Skins live in `skins.js`. Most are lists of simple shapes that both the 3D and 2D views draw.
- Shop birds, their prices and their looks live in `flock.js`; their powers are in `shopPower` in `game.js`.
- `index.html` and the modules load every file with the same `?v=` number, so browsers never mix old and new files. Raise it everywhere when any of them changes.
- Slow devices automatically get a lower resolution, then no shadows.

Level layouts live in `levels.js`: each object rests on whatever is below it, so layouts stay valid when sizes change. Levels 1-20 and the bosses are written by hand, with an extra side building on 6-20; the rest combine structures such as huts, towers and bridges from fixed seeds, so they are the same on every visit. After changing a structure, a size or the seeds, play-test those levels again: `RESEEDED` lists the layouts that were replaced for being too hard. Sound effects are synthesised with the Web Audio API and start only after interaction. Reduced-motion settings disable screen shake, camera drift, idle movement, drifting scenery and star animation.

Progress, coins, skins, birds and the sound setting use `localStorage/gry_angry_bird_0_2`, separate from 0.1. Version 0.2 starts fresh without importing or changing 0.1 saves. Invalid saved data is ignored; storage errors show a warning and do not stop play.

## Tests

```sh
node --test scripts/test_angry_bird.js
```

The tests cover level data, star rules, key gameplay and UI regressions, the 3D camera mapping and the 2D fallback. Physics and rendering can also be checked by playing in a browser.
