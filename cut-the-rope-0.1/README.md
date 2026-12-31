# Cut the Rope 0.1

A rope-physics puzzle from Ekipa spod Lipy. Cut the ropes, swing the honey drop into the baby bison's mouth and catch three stars on the way. All art is drawn in code and all sounds are synthesised; nothing from ZeptoLab's *Cut the Rope* is used.

## Play

Open this directory's `index.html` with the full repository present, or visit http://localhost:8765/cut-the-rope-0.1/ after starting the repository game server:

```sh
python3 scripts/game-server.py start
```

Swipe across a rope (or tap it) to cut it. Tap bellows, gravity crystals and bubbles; drag sliding pins and winch wheels. The interface is in English and Polish (`L` or the EN/PL button; the first visit follows the browser language).

| Key | Action |
|---|---|
| `1`–`9` | Cut a numbered rope |
| `Tab`, `Space` | Select and use bellows, crystals, bubbles, pins and winches |
| Arrows | Move the selected pin or winch |
| `T` | Hint: the game freezes at each move of the stored solution and highlights it |
| `M` | Golden Żubr: finishes the level with three stars |
| `R` `P` `S` `B` `L` `F` | Restart, pause, sound, shop, language, fullscreen |
| `H` / `Esc` | Games menu |

## Levels

150 levels in six worlds of 25: ropes; bubbles and bellows; thorns and grabbing rings; spiders and sliding pins; mushrooms, winches and moving thorns; hollow logs and gravity. Each level unlocks the next, and the first level of every world is always open. Progress, coins, shop items, language and sound use `localStorage/gry_cut_the_rope_0_1`; a broken save is ignored.

### Designing levels

Designs live in `scripts/cut_the_rope_levels/worldN.js`. A design is a layout plus the moves that solve it, as `[frame, move, index, value]` at 60 frames a second. Objects can be placed where the candy is at a given frame with `{ on: frame, dx, dy }`. The builder plays the moves on the real engine, puts the bison and the three stars on that route and writes `levels.js`:

```sh
node scripts/build_cut_the_rope_levels.js          # build and check all levels
node scripts/build_cut_the_rope_levels.js -h --full
```

It rejects a level unless the stored moves collect three stars, doing nothing neither wins nor collects a star, every move matters and works within a window of at least 0.2 s (0.15 s to keep all three stars), cutting every rope at once is not enough (intro levels are marked `easy`), a level that introduces a mechanic cannot be finished by cutting alone, and nothing overlaps the bison, a rope peg or another control. Do not edit `levels.js` by hand.

## Technology

No build step, backend or external requests to play. Three.js r180 comes from `../minecraft/shared/vendor/three/0.180.0/`; keep it available when deploying.

- `engine.js` holds all rules: a deterministic fixed-step simulation with no DOM access, shared by the game, the level builder and the tests.
- `game.js` runs screens, input, saving and the loop; `i18n.js` holds every text; `skins.js` the shop; `audio.js` sounds and music.
- `view3d.js`, `models3d.js` and `themes3d.js` draw in 3D. The camera maps the physics plane exactly onto the 960×540 playfield.
- `draw2d.js` draws the swipe trail, hints and particles on top of both views, and the whole scene when WebGL or modules are unavailable (including when opened from disk). A lost graphics context switches to 2D without interrupting the level.
- Every file is loaded with the same `?v=` number; raise it everywhere when any of them changes.
- Slow devices get a lower resolution, then no shadows. Reduced-motion settings stop camera drift, ambient movement, spinning stars and screen shake, and shorten the Golden Żubr.

Add `?test` to the address for automated play-testing hooks in `window.ropeTest`.

## Tests

```sh
node --test scripts/test_cut_the_rope.js
```

They cover the engine, every level's solution and fairness rules, the generated file matching its designs, and complete English and Polish texts.

## Limitations

Level solutions were produced by an automated search around hand-made layouts, so some levels have easier routes than the stored one. Progress stays in this browser. Planned scope and history are in [PLAN.md](PLAN.md).
