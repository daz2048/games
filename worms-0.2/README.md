# Worms Armageddon 1999 0.2

An unofficial, original 3D turn-based artillery game from Ekipa spod Lipy. Teams of wormlings take turns on a
destructible island, and the last team standing wins. All artwork, models and sounds are generated in code.
Version [0.1](../worms-0.1/README.md) is unchanged.

## Play

0.2 uses ES modules, so it needs a web server; it does not run from a file. From the repository root:

```sh
python3 scripts/game-server.py start
```

then open http://localhost:8765/worms-0.2/. It needs a browser with WebGL; if 3D is unavailable or lost it
switches to a simpler 2D view (`?view=2d` forces it).

- **Campaign:** 30 levels in six worlds (Podlasie Meadows, Białowieża Forest, Amber Dunes, Frozen Peaks, Forge of
  Fire, Moon Base). Every fifth level is a boss. Objectives are *eliminate*, *collect crates*, *survive rounds*,
  *destroy targets* and *boss*; each level has two bonus goals. A win is one star and each bonus goal adds one.
  Clearing a level pays coins (10, +5 per bonus goal, +3 per knock-out; +20 the first time, +100 for a first boss
  clear) that buy 12 hats and 6 team colours in the Wardrobe. A level opens when the one before is cleared.
- **Skirmish:** 2–4 teams, 2–4 wormlings each, 10 battlefields, four tool presets, turn time, sudden death, crates
  and three computer levels. Two players share the keyboard.
- **Tools (13):** rocket launcher, frag grenade, scatter gun, seed bomb, powder keg, trip mine, seeker missile,
  Stork Raid, bison charge, haymaker, burrow drill, warp and plank. The campaign unlocks them world by world.
- **Keys:** arrows move and aim, `W`/`Enter` jump, `Backspace` or `Shift+W` high back-hop, hold `Space` to charge and
  release to fire, `X` skip turn, `1`–`9`/`Q`/`E` tools, `[` `]` fuse, `C` camera, `P`/`Esc` pause, `R` restart,
  `S` sound, `F` fullscreen, `H` games menu. Tools that need a target (seeker, Stork Raid, warp, plank) can be used
  from the keyboard: aim, set the distance with `[` `]` and press `Space`. Mouse: point to aim, hold left to charge, click to place targets,
  right-drag to look around, wheel to switch tools (`Ctrl`/`Shift` + wheel zooms).
- **Address shortcuts:** `?level=12` opens a campaign level, `?play=computer&theme=forge&map=forge&arsenal=everything`
  starts a skirmish, and `?view=2d` forces the 2D view.
- **Save data:** progress, coins, cosmetics and settings are kept in this browser under `gry_worms_0_2`. A damaged or
  outdated save is ignored, and blocked storage only turns saving off.

## Structure

```text
sim/      pure, deterministic simulation (no DOM): terrain, physics, weapons, turn engine, AI, levels, save data
render/   Three.js r180 (shared, pinned copy under minecraft/shared/vendor/): terrain field, models, effects, views
ui/       HUD, input, audio, menu screens
tests/    node:test suites for the simulation, campaign rules, geometry maths and the import map
tools/    import-map.mjs (keeps index.html in sync) and balance.mjs (lets the computer play the campaign)
```

The simulation is a 2D side view at 60 Hz with a seeded random generator and JSON-friendly state. The 3D renderer
maps it onto a play plane and never changes it, so a match can be replayed from its config and inputs.
Terrain is a one-unit material mask; a half-resolution signed-distance field drives the shaded front face and the
marching-squares side walls, and only the region that was hit is rebuilt.

Modules load through the import map in `index.html` (`#sim/...`, `#render/...`, `#ui/...`), each with a `?v=` cache
token. After adding or renaming a module, run `node tools/import-map.mjs --write` from this directory.

## Tests

```sh
cd worms-0.2
node --test tests/*.test.js          # simulation, campaign, AI, maths and import map
node tools/balance.mjs 1 2 3 --runs=3 # optional: the computer plays levels and reports win rates
```

The tests need only Node 20 or newer; there are no dependencies to install.
