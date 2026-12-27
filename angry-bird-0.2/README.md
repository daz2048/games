# Angry Bird 0.2

Slingshot physics puzzle from Ekipa spod Lipy. Pull back the sling, launch the birds and topple the wild boars' towers. The cast is original and based on the Podlasie forest. All artwork is generated in code and all sounds are synthesised; no Angry Birds assets are used.

Version 0.2 plays the same as [0.1](../angry-bird-0.1/README.md), with new 3D graphics. It is the default development target for Angry Bird on the `feature/angry-birds` branch; keep 0.1 gameplay unchanged.

## Play

Open this directory's `index.html` in a browser with the full repository present, or visit http://localhost:8765/angry-bird-0.2/ after starting the repository game server:

```sh
python3 scripts/game-server.py start
```

Drag the bird back and release. A dotted path previews the first part of the flight. Tap or click during flight to use the bird's power.
Alternatively, use the arrow keys to pull the bird and Space to launch; press Space again during flight to use its power. Click the playfield if focus has moved to a toolbar button.

- **Hoopoe:** no power. **Kingfisher:** splits into three. **Swallow:** speed boost. **Eagle-owl:** explodes and pushes nearby blocks and boars.
- **Golden Wasteland** is level 1000. It is open from the start, through the gold button in the level menu or `?level=1000` in the address. It has every special boar, Titan, the Boar King, the Mega Boar and the M Pig, the treasure bird's rival, and an army of 100 more boars with a boss in every ten. Every boar has 99,999,999 HP, so hits there are worth millions: `WASTELAND` in `game.js` sets how many each kind takes. The M Pig hovers, recovers a little and calls the next wave after each shot, and shoots at the treasure bird, which has six hearts there. When he falls, the Mega Boar takes over the shooting. In simulated play neither ordinary birds nor an unsteered treasure bird ever won; steering and dodging is the way through.
- **Special boars** appear from level 11, one new kind every five levels: Soldier (twice as tough), Golden (20 extra coins if you win), Bubble (soaks up the first hit), Bomb (explodes when defeated), Ice (slides), Balloon (floats down safely), Bouncy (bounces and survives falls) and Doctor (heals the other boars after each shot, but not bosses).
- **Treasure bird:** a golden capercaillie with a jewelled crown and tail, gold sunglasses, a diamond pendant, a velvet cape, a halo, wings of light, orbiting planets and a galaxy behind it. Press **M** to load it instead of the bird on the slingshot, and again to switch back. After launch it acts on its own: it flies around, chooses between laser eyes, homing fireballs, ice breath, tornado, meteors and a black hole, and swoops through its targets. To help, hold the mouse button to steer and shoot yourself, or pick a weapon with **1** to **6** or the buttons at the top; it uses that one for four seconds. Meanwhile 40 boars rain from the sky. It gains a power level every nine knockouts, grows and fires more weapons at once, up to all six, and finally faces the Mega Boar. After that, after a minute at most, or when you press Space or **M**, it uses every bird's power at once. It blows a wind blast, drops an exploding egg and freezes time for a moment and splits into fifteen puffed-up golden birds that chase the boars, drill through up to eight blocks each and explode where they land. Then comes the Golden Storm: every block turns to gold, lightning defeats every boar and diamonds rain down. On Judgement Day a giant treasure bird as tall as the screen flies through everything behind a beam of light, and the Big Bang ends it: a black hole swallows the scenery and a supernova brings it back. Except in the last level, one shot always clears the level with three stars, bosses included. Pressing M while an ordinary bird is flying turns that bird into the treasure bird, ready to fly. It is free, uses up one bird like any other shot, multiplies the score by ten and pays three times the coins.
- Wood, stone and glass have different strength and weight, and crack in two stages before breaking. Birds, explosions and moving blocks hurt boars. A short fall does not, but landing from three boar heights or more is fatal, a falling log or slab at least 100 units long crushes a boar, and a boar pushed off the screen counts as defeated; big boars in acorn caps are tougher.
- There are 1000 levels. Every 25th level has its own boss, 40 in all, with a health bar and armour that falls off at half health. A falling log hurts a boss but does not defeat it at once.
- The setting changes every five levels, going round 24 of them: meadow, autumn forest, sunset hills, moonlit night, dark forest, snowy valley, sunny beach, golden desert, candy land, haunted woods, wild jungle, volcano, under the sea, cherry blossom, crystal cave, savanna, moon base, mushroom valley, misty swamp, northern lights, neon city, cloud kingdom, stormy hills and golden kingdom.
- Stars depend on birds left: 3 stars with at least half of the birds unused, 2 with at least one, otherwise 1. A level unlocks when the previous one is cleared.
- **P** pause, **R** restart, **S** sound, **B** skin shop, **F** fullscreen, **H** / **Esc** games menu. The fullscreen button also toggles fullscreen in supported browsers. Switching tabs pauses automatically.

## Coins, skins and birds

Clearing a level pays 4 coins per boar and 5 per star, plus 10 on the first clear and 100 for beating a boss the first time. The shop has 68 skins, from bunny ears to a little sun; all but Classic cost 15 to 600 coins. Skins also change the trail colour and never change physics.

The shop's Birds tab sells six birds for 380 to 500 coins, about ten levels of earnings each. The one you take along joins every level as an extra first bird: White Stork (drops an exploding egg), Woodpecker (drills through blocks), Bullfinch (puffs up), Raven (wind blast), Falcon (dives at the nearest boar) and Firebird (biggest explosion).

## Technology

Phaser 3 with Matter physics from the shared `../mario-0.3/vendor/phaser.min.js` (see its `PHASER-LICENSE.txt`); keep that path available when deploying. No build step, backend or external scripts. Three.js r180 from `../minecraft/shared/vendor/three/0.180.0/` draws the game in 3D; keep that path available too.

- `view3d.js` owns the renderer and camera, `models3d.js` the cast, blocks and slingshot, `treasure3d.js` the treasure bird's outfit, `themes3d.js` the settings (palettes in `biomes3d.js`, trees and landmarks in `scenery3d.js`), `effects3d.js` debris, smoke and explosions, and `shapes3d.js` shared geometry helpers.
- Phaser runs all physics, input and rules on a flat plane. The camera maps that plane exactly to the 960x540 playfield, so aiming is the same in both views. Debris is visual only.
- In code and level data the birds keep their 0.1 keys: `red` hoopoe, `blue` kingfisher, `yellow` swallow, `black` eagle-owl, `treasure` capercaillie; `pig` is a boar.
- If WebGL or the 3D modules are unavailable, including when the page is opened from disk, the game uses simpler 2D drawings of the same cast. A lost graphics context switches to 2D without interrupting the level.
- Only the three most recently shown settings stay in memory. The 2D view keeps one backdrop.
- Skins live in `skins.js`. Most are lists of simple shapes that both the 3D and 2D views draw.
- Special boars and the bosses of levels 25, 75, 125 and so on live in `boars.js`; the bosses of levels 200, 250 and so on live in `bosses.js`, both in level order. Levels 151-1000 use `LATER_STRUCTURES` in `levels.js`; changing `STRUCTURES` or `MORE_NAMES` would also change the older levels.
- Shop birds, their prices and their looks live in `flock.js`; their powers are in `shopPower` in `game.js`.
- `index.html` and the modules load every file with the same `?v=` number, so browsers never mix old and new files. Raise it everywhere when any of them changes.
- Slow devices automatically get a lower resolution, then no shadows.

Level layouts live in `levels.js`: each object rests on whatever is below it, so layouts stay valid when sizes change. Levels 1-20 and the first three bosses are written by hand, with an extra side building on 6-20; the rest combine structures such as huts, towers and bridges from fixed seeds, so they are the same on every visit. After changing a structure, a size or the seeds, play-test those levels again: `RESEEDED` lists the layouts that were replaced for being too hard or too easy, and `BOAR_SEEDS` does the same for the choice of special boars. Sound effects are synthesised with the Web Audio API and start only after interaction. Reduced-motion settings skip the giant bird and the black hole and disable screen shake, camera drift, idle movement, drifting scenery and star animation.

Progress, coins, skins, birds and the sound setting use `localStorage/gry_angry_bird_0_2`, separate from 0.1. Version 0.2 starts fresh without importing or changing 0.1 saves. Invalid saved data is ignored; storage errors show a warning and do not stop play.

## Tests

```sh
node --test scripts/test_angry_bird.js
```

The tests cover level data, star rules, key gameplay and UI regressions, the 3D camera mapping and the 2D fallback. Physics and rendering can also be checked by playing in a browser.
