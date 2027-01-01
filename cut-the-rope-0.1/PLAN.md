# Cut the Rope 0.1: implementation plan

## Goal

A browser rope-physics puzzle for the games site. Cut the ropes, swing the honey candy into the
baby bison's (żubr) mouth and collect three stars on the way. 3D graphics, 150 levels in 6 worlds,
English and Polish, at least matching Angry Bird 0.2 in polish.

All art, characters, sounds and level layouts are original and made in code. Nothing is copied from
ZeptoLab's Cut the Rope.

## Decisions (confirmed)

| Topic | Choice |
|---|---|
| Name and folder | Cut the Rope, `cut-the-rope-0.1/` |
| Mascot | Baby bison (żubr) |
| Levels | 150 hand-designed, each proven beatable with 3 stars by a solver |
| Language | English and Polish with an in-game switch |
| Branch | `cut-the-rope`, worktree `../games-cut-the-rope`, PR into `main` (not merged by me) |

## Quality bar (parity with Angry Bird 0.2)

- Three.js r180 3D view from `../minecraft/shared/vendor/three/0.180.0/`, with a simpler 2D
  fallback when WebGL or modules are unavailable (including `file://`) or the context is lost.
- No build step, backend or external requests. Synthesised Web Audio sounds.
- Level menu by world, stars, unlocking, coins and a skin shop, saved in `localStorage`.
- Pause, restart, sound, fullscreen, games-menu shortcut, auto-pause on tab switch.
- Mouse, touch and keyboard. Reduced-motion support. Automatic quality scaling on slow devices.

## Architecture

The rules live in a pure, deterministic, fixed-step engine with no DOM access. The game, both
renderers, the tests and the solver all use that one engine.

| File in `cut-the-rope-0.1/` | Responsibility |
|---|---|
| `index.html`, `style.css` | Shell, panels, shop dialog, 960×540 playfield |
| `engine.js` | Verlet rope and candy physics, mechanics, win and loss rules |
| `levels.js` | Level data and reference solutions, generated from `scripts/cut_the_rope_levels/` |
| `game.js` | Loop, input, screens, progress, saves |
| `i18n.js` | All interface text in `en` and `pl` |
| `audio.js` | Sound effects and gentle music |
| `skins.js` | Shop items shared by 2D and 3D |
| `draw2d.js` | 2D fallback, plus swipe trail, hints and particles in both views |
| `view3d.js`, `models3d.js`, `themes3d.js` | 3D scene, bison and props, worlds |
| `README.md`, `PLAN.md` | Player and developer notes, this plan with progress |

Scripts: `scripts/test_cut_the_rope.js` (tests), `scripts/build_cut_the_rope_levels.js` (builds and checks
levels from the designs in `scripts/cut_the_rope_levels/`). The builder replaced the planned separate
solver: it places the bison and stars on the route of each design's moves, and can search unknown timings.

Engine, level and skin files are classic scripts that also work with Node `require`, as in Angry
Bird. 3D modules are loaded with a dynamic import. All files share one `?v=` cache number.

## Game design

**Core:** swipe across a rope to cut it. The candy swings and falls under gravity. Feed it to the
bison to clear the level. It is lost if it leaves the screen or hits a hazard. Stars collected on
the way are the level rating.

| World | Setting | New mechanics | Levels |
|---|---|---|---|
| 1 | Sunny clearing | Ropes, swinging, timing, several ropes | 1–25 |
| 2 | Białowieża forest | Bubbles (float up, tap to pop), bellows (tap to puff) | 26–50 |
| 3 | Biebrza marshes | Thorns, auto-ropes that grab a passing candy | 51–75 |
| 4 | Night village | Spiders creeping down ropes, pins that slide on rails | 76–100 |
| 5 | Winter | Bouncy mushrooms, winches that reel rope, moving thorns | 101–125 |
| 6 | Magic grove | Paired hollow logs (teleport), gravity switch, everything mixed | 126–150 |

Each world teaches its mechanic in easy levels, combines it with earlier ones and ends with a
harder finale.

**Feel:** the bison watches the candy, opens its mouth when it is near, chews and celebrates on a
win and sulks on a loss. Ropes snap with particles, stars burst, the camera drifts gently.

**Extras**

- **Hint (T):** shows the next move from the level's reference solution.
- **Golden Żubr (M):** a free spectacle like Angry Bird's treasure bird. The bison turns gold,
  lassos the candy and every star, then fireworks. Always clears with three stars.
- **Shop (B):** about 30 bison outfits, 12 candy wrappers and 10 cutting trails, cosmetic only.
  Coins come from new stars and first clears.

**Controls:** swipe to cut, tap bubbles, bellows and switches, drag sliding pins and winches.
Keyboard: `1`–`9` cut a numbered rope, `Tab` select an object, `Space` use it, arrows move a
selected pin or winch, `R` restart, `P` pause, `S` sound, `B` shop, `T` hint, `M` Golden Żubr,
`L` language, `F` fullscreen, `H`/`Esc` games menu.

**Saves:** `localStorage/gry_cut_the_rope_0_1`. Invalid data is ignored and storage errors show a
warning without stopping play.

## Level verification

- The solver searches timed actions on the real engine and stores a 3-star solution per level.
- Tests replay every stored solution and require a win with 3 stars.
- No level may be won by doing nothing.
- Timed actions must still work when done 0.1 s early or late, so levels suit human reactions.
- No two levels share a layout, and nothing starts overlapping or off screen.
- Mechanics appear only from the world that introduces them.

## Phases

Each phase ends with tests, a browser check, a commit and a push.

0. **Plan:** commit `cut-the-rope-0.1/PLAN.md`.
1. **Engine:** ropes, candy, stars, bison, losses, unit tests.
2. **Playable 2D game:** shell, input, menus, saves, first levels of world 1.
3. **Solver and world 1:** all 25 levels verified.
4. **3D view:** bison, candy, ropes, stars, world 1 scenery, effects, 2D fallback.
5. **Worlds 2 and 3:** mechanics, 50 levels, scenery, tests.
6. **Worlds 4 and 5:** mechanics, 50 levels, scenery, tests.
7. **World 6:** mechanics, 25 levels, scenery, tests.
8. **Features:** audio, shop and skins, Polish, hint, Golden Żubr.
9. **Site:** homepage card and preview, `help.html` (EN and PL), `updates.html` article,
   `sitemap.xml`, `README.md`, game tests added to `.github/workflows/pages.yml`.
10. **Playtest:** drive all 150 levels in a real browser, screenshot each world, test mouse,
    touch, keyboard, narrow screens, fullscreen, saves, tab switching, 2D fallback, reduced motion
    and performance. Fix what turns up.
11. **Pull request:** open it into `main`.
12. **Review and improve:** independent code review and design critique of the PR, fix findings,
    play again, push.

## Definition of done

- All new tests and existing site checks pass.
- All 150 levels verified in the engine and played through in the browser.
- No console errors in 3D or 2D, in either language.
- PR open, reviewed, with findings fixed and pushed.

## Out of scope

Changes to other games, online leaderboards, accounts, level editor, merging or deploying.

## Progress

Updated in `cut-the-rope-0.1/PLAN.md` after each phase, so a later session can resume from it.

| Phase | State |
|---|---|
| 0 Plan | done |
| 1 Engine | done |
| 2 Playable 2D | done |
| 3 Level builder and world 1 | done |
| 4 3D view | done |
| 5 Worlds 2–3 | done |
| 6 Worlds 4–5 | done |
| 7 World 6 | done |
| 8 Features | done |
| 9 Site | done |
| 10 Playtest | done: all 150 levels beaten in Chromium with mouse and with touch |
| 11 PR | done: daz2048/games#29 |
| 12 Review | done: code review and gameplay critique, findings fixed. Failed levels still restart by themselves (by design). |

## Commit rules

Commits and pushes on `cut-the-rope` are authorised by the request. Check branch and worktree
before each one. No AI co-author trailer. No secrets.
