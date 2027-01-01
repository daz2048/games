# Worms Armageddon 1999 · 0.2 — 3D revamp plan

Branch `feature/worms-3d` (worktree `../games-worms-3d`). Planned 2026-12-31.

Scope: a new, much larger release, `worms-0.2/`, built on the lessons of
[0.1](../worms-0.1/README.md). It must match or beat the polish of
[Angry Bird 0.2](../angry-bird-0.2/README.md): real perspective 3D graphics, themed worlds, a level
campaign with stars and coins, rich effects, a saved profile, a fallback renderer and tests.
Version 0.1 stays playable and unchanged as the archived prototype.

This is a plan, not a release claim. Items are ticked only when they are implemented **and**
verified (tests or a recorded playtest). See the [progress log](#12-progress-log) at the end.

## 1. Goals

1. **Professional presentation.** Toy-like glossy 3D characters, a diorama-style destructible island,
   animated water, sky, scenery, particles, shadows, camera work, sound and a polished UI.
2. **Multiple levels.** A 30-level campaign in six worlds with bosses, varied objectives, stars,
   coins and unlockable cosmetics, plus a configurable skirmish mode with random maps.
3. **Deeper, fairer gameplay.** A 12-tool arsenal, crates, barrels, mines, wind, hazards, sudden
   death, a much better computer opponent with three difficulties.
4. **Robust and accessible.** Keyboard, mouse and touch; reduced motion; colour-independent team
   markers; 2D fallback; lost-context recovery; safe storage; no backend or build step.
5. **Proven.** Rules and level data covered by Node tests (including headless AI-vs-AI playthroughs
   of every level), plus recorded browser playtests, before and after the pull request.

### Non-goals

Online multiplayer, a level editor, free-roam 3D movement (gameplay stays on a side-view plane, like
Angry Bird 0.2), mobile-first redesign, importing any third-party art, audio, names or code.

## 2. Decisions and assumptions

The request left these open; they were decided autonomously and are easy to revisit.

| Topic | Decision |
|---|---|
| Location | New `worms-0.2/`; `worms-0.1/` untouched. Matches the Angry Bird 0.1 → 0.2 pattern. |
| Title | Keep "Worms Armageddon 1999" and the *unofficial prototype* wording from 0.1; tag the release "0.2 · 3D". All art, sounds and names are original. A rename is a cheap follow-up if wanted. |
| "3D" | True perspective 3D rendering of a side-view plane. Physics and aiming stay 2D so play is readable and testable. The terrain is a real extruded slab: the camera shows depth, wall faces and parallax. |
| Modules | ES modules only (Three.js is ESM). `file:` shows a clear "use the local server" message as Minecraft 0.5 does; WebGL failure switches to a compact 2D view. |
| Three.js | Reuse the pinned r180 under `../minecraft/shared/vendor/three/0.180.0/`; no new dependencies, no build step. |
| Cast | Original "wormlings" in teal, coral, gold and violet teams, with hats. Names and flavour come from Podlasie (bison, birch, pine, Białowieża). |
| Storage | `localStorage['gry_worms_0_2']`, separate from 0.1 (which had no saves). Invalid data is ignored; storage errors warn and never block play. |
| Language | English UI, matching Angry Bird 0.2. Hub copy is Polish like the rest of the hub. |
| Cache busting | Every import and script uses the same `?v=` token; a test enforces it. |

## 3. Quality bar: Angry Bird 0.2 parity checklist

| Angry Bird 0.2 has | Worms 0.2 must have |
|---|---|
| Off-axis perspective camera, fog, ACES tone mapping, soft shadows | Perspective camera rig with follow/overview/free-look, fog, ACES, soft shadows that track the action |
| Adaptive quality ladder (pixel ratio, then shadows) | Same ladder, plus particle and prop budgets; measured frame time drives it |
| 24 themed settings with sky, scenery, drift particles | 6 worlds, each with its own sky, sun/moon, clouds, scenery set, ambient life, water/lava style and mood |
| Detailed toy materials, procedural canvas textures | Glossy skinned worm bodies, textured terrain shader, detailed weapons, crates, barrels, mines, graves |
| Debris, smoke, explosions, shake, score pop-ups | Same families, plus scorching craters, splashes, shock rings, light flashes, kill banners |
| 1000 levels, bosses, stars, coins | 30 levels, 6 bosses, stars, coins, sequential unlocks, `?level=` shortcut |
| Shop with 68 skins and birds | Wardrobe with 12 hats and 6 team palettes, bought with coins |
| Pause, restart, sound, fullscreen, help | Same, plus settings panel, tutorial hints, attract-mode title screen |
| 2D fallback, lost-context handling | Same |
| Node tests for data and rules | Node tests for rules, AI, levels and save data; headless playthroughs |
| Hub card, README, help, updates | Same, following [player-updates](../runbooks/player-updates.md) |

## 4. Product specification

### 4.1 Modes

- **Campaign:** world menu → level briefing (objective, bonus goals, enemies) → match → result with
  stars and coins. A level unlocks when the previous one is cleared; a world opens with the previous boss.
- **Skirmish:** 2–4 teams (human or computer with Easy/Normal/Hard), 1–4 wormlings each, map choice
  (every world's recipes, Moonlit Island and Twin Cliffs from 0.1, or Random with a visible seed),
  turn time, health, crate rate, sudden death and weapon preset (Classic, Everything, Explosive, Minimal).
- **Title screen:** a live AI-vs-AI "attract" match behind the menu on a random world.

### 4.2 Core rules

- Turn-based. Teams alternate; each team rotates its wormlings and skips fallen ones. 45 s per turn
  (levels may override). The timer pauses once a weapon is fired.
- After an attack the shooter gets a **4 s retreat** (move, no attacks). The turn then waits until
  everything is still (and fuses/mines in play have resolved), applies end-of-turn effects, then passes.
- **Damage:** blast damage falls off with distance; impulses push wormlings, crates and barrels.
  Falls above a threshold hurt; water or lava is instant defeat; leaving the world sides is defeat.
  Friendly fire is on. Defeated wormlings leave a gravestone (or sink in water with bubbles).
- **Wind** changes each turn from −5 to +5, affecting rockets, seekers, air-strike bombs, falling
  crates and the ambient particles. It is visible in the HUD and in the world (flags, leaves, clouds).
- **Sudden death** (default turn 20 for skirmish, per level otherwise): the sea rises each turn.
- **Crates** parachute in at turn start (health +30, ammo, or a tool). **Barrels** explode and chain.
  **Mines** arm after 1.5 s and trigger when a wormling is near. Hazards in levels are placed by data.
- **Slippery and low-gravity worlds** change friction and gravity per level.
- Simultaneous elimination is a draw (skirmish) or a loss (campaign).

### 4.3 Arsenal

Original names; every item needs a 3D model (in-hand and in-flight), an icon, a sound, AI support and tests.

| Id | Name | Use | Behaviour |
|---|---|---|---|
| `rocket` | Rocket Launcher | aim + charge | Wind-curved rocket, explodes on contact. Unlimited. |
| `grenade` | Frag Grenade | aim + charge | Bounces; fuse 1–5 s (`[` `]`), default 3. |
| `shotgun` | Scatter Gun | aim | Two instant shots, short range, stopped by terrain, does not carve. |
| `cluster` | Seed Bomb | aim + charge | Bounces, splits into five bomblets at the fuse. |
| `dynamite` | Powder Keg | drop | Placed at the feet, 4 s fuse, huge blast. Retreat matters. |
| `mine` | Trip Mine | drop | Arms after 1.5 s, triggers on proximity. |
| `seeker` | Seeker Missile | click target + fire | Homes towards the marked point. |
| `airstrike` | Stork Raid | click target | Five bombs along the wind-drifted line. |
| `bison` | Bison Charge | aim | A bison runs along the ground (climbs slopes) and explodes on contact or after 6 s. |
| `haymaker` | Haymaker | instant | Melee: damage plus a strong upward-outward shove. |
| `drill` | Burrow Drill | instant | Tunnels forward along the aim for ~3 s; no damage, high utility. |
| `warp` | Warp | click target | Teleports to a safe, empty spot; ends the turn. |
| `plank` | Plank | click target | Adds a solid bridge segment; rotate with the aim keys. |

Ammo comes from the level or skirmish preset and from crates. Skip turn is a button, not a weapon.

### 4.4 Worlds and campaign (30 levels)

Six worlds, five levels each; every fifth level is a boss. Each level has two **bonus goals**; stars =
1 for winning + 1 per bonus goal met. Goal types: no wormling lost, win within N turns, finish with
≥ P % team health, use at most N shots, knock ≥ N enemies into the sea, collect ≥ N crates.

| World (look) | Mechanic | Levels |
|---|---|---|
| 1 Podlasie Meadows (day, birch, windmill) | basics, wind | 1 Fresh Start (tutorial duel) · 2 Thunder Hill (wind, grenade) · 3 Supply Run (collect 3 crates) · 4 Barrel Bash (shot-limited targets) · 5 **Mole King** |
| 2 Białowieża Forest (dusk, pine, fog, fireflies) | cluster, mines, bison | 6 Mushroom Trail · 7 Hollow Oak (caves, mines) · 8 Bison Pass (river) · 9 Long Night (survive 8 turns) · 10 **Forest Warden** |
| 3 Amber Dunes (golden hour, mesas, cactus) | dynamite, air strike, strong wind | 11 Mesa Duel · 12 Dynamite Alley · 13 Oasis Raid (crates) · 14 Sandstorm (wind ±6) · 15 **Sand Pharaoh** |
| 4 Frozen Peaks (night, aurora, snow) | ice friction, planks | 16 Slippery Slopes · 17 Ice Bridge · 18 Avalanche (targets) · 19 Aurora Brawl (3 teams) · 20 **Frost Giant** |
| 5 Forge of Fire (lava, embers, basalt) | lava hazard, rising lava, warp | 21 Lava Lakes · 22 Rising Heat · 23 Ember Raid (crates, mines) · 24 Foundry (barrel chains) · 25 **Lava Wyrm** |
| 6 Moon Base (stars, Earth, domes) | low gravity, seeker | 26 Low Gravity 101 · 27 Crater Rim · 28 Dish Defence (targets) · 29 Eclipse (4v4, hard) · 30 **The Overworm** |

Objective types: `eliminate`, `crates`, `survive`, `targets`, `boss` (an eliminate variant with a giant,
knockback-resistant wormling and a health bar). Level data declares terrain recipe and seed, spawn
anchors, hazards, teams, arsenal, wind and gravity ranges, turn time, objective and bonus goals,
and an optional tutorial hint script.

Economy: coins = 10 base + 5 per bonus goal + 3 per enemy knocked out, +20 for a first clear, +100
for a first boss clear. Wardrobe: 12 hats (bandana, beanie, helmet, crown, wizard, pirate, viking,
chef, flower crown, party, cowboy, astronaut) at 40–300 coins; 6 team palettes (colour-blind-safe
set included). Cosmetics never change gameplay.

### 4.5 Controls

- Keyboard: ←/→ move and face, ↑/↓ aim, **W**/Enter jump (Shift+W high back-jump), hold **Space** to
  charge and release to fire (auto-fires at full), 1–9/0 weapon slots, **Q**/**E** or the wheel cycle
  weapons, `[` `]` fuse, **Tab** skips the turn (with confirmation), **C** cycles camera
  (follow / overview / free), **P** pause, **S** sound, **M** music, **F** fullscreen, **H** games menu, **R** restart.
- Mouse: moving aims, hold left button to charge and release to fire, click to place targets
  (warp, raid, seeker, plank), right-drag to look around, wheel for zoom (Ctrl) or weapon cycling.
- Touch: on-screen movement/aim/fire/weapon buttons; tap the map for targets; drag to pan the camera.
  Controls show only on coarse pointers (and can be forced in settings).
- Aim assist (off / short / long dotted preview) defaults to short for early levels.

### 4.6 HUD and screens

Team bars with banners and shape markers, big turn timer ring, wind gauge, weapon bar with icons and
ammo, charge meter and angle readout, floating names/health/damage numbers, announcer banners
("Direct hit!", "Splash!", "Last stand!"), message log, mini-map in the corner on large worlds.
Screens: title (attract mode), campaign map, briefing, skirmish setup, settings, wardrobe, pause,
result (stars, coins, replay/next), help link. All overlays are keyboard-reachable with managed focus.

### 4.7 Audio

All sound is synthesised with Web Audio and starts only after interaction: explosions, launches,
bounces, splashes, voices (blip speech per wormling), UI, jingles. Generative music per world
(stretch), with separate Sound and Music toggles.

### 4.8 Settings and accessibility

Quality (Auto/High/Medium/Low), reduced motion (follows the OS; overridable: no shake, cinematics,
camera drift or ambient motion), aim assist, colour-blind markers (shapes + patterns), touch controls,
show FPS. Every announcement has a text equivalent in an `aria-live` region. No flash above three per second.

## 5. Technical architecture

### 5.1 Stack and constraints

ES modules, Three.js r180 core only (no addons: shape/merge helpers are local), Canvas 2D for the
HUD overlay and fallback, Web Audio, `localStorage`. Static hosting, relative URLs under `/games/`.

### 5.2 Layout

```
worms-0.2/
  index.html  style.css  README.md  package.json   (type: module; tests via node --test)
  main.js                         bootstrap, error handling, version token
  sim/    rng terrain mapgen weapons match physics ai objectives levels campaign save
  render/ view3d camera-rig terrain-field terrain3d sky3d water3d themes3d scenery3d ambient3d
          models3d hats3d effects3d labels2d shapes3d view2d
  ui/     screens hud input icons audio settings wardrobe tutorial
  tests/  *.test.js
```

### 5.3 Simulation (pure, deterministic, Node-tested)

- Fixed 60 Hz step, seeded RNG in the match; everything JSON-friendly except terrain typed arrays.
  Entities keep previous positions so the renderer interpolates smoothly at any refresh rate.
- **Terrain:** byte mask at 1 unit per cell (0 air, 1 dirt, 2 scorched, 3 bedrock, 4 plank); jagged
  carving, scorch rings, circle probes with contact normals; dirty rectangles for the renderer.
- **Characters:** kinematic walking with step-up and slope limits, ballistic mode with
  reflection/friction/restitution after knockback, fall damage, water/lava/edge defeat, per-level
  friction and gravity. **Projectiles:** shared stepper with per-weapon behaviour, sub-steps for tunnelling safety.
- **Turn engine:** phases `ready → aiming → action → retreat → settling → resolution`, input through one
  `Input` object used by humans and the AI alike; events (`fire`, `explosion`, `damage`, `death`, `splash`,
  `bounce`, `crate`, …) drained by the controller for effects and sound.
- **Objectives** evaluate after every resolution; bonus goals are tracked live and finalised for stars.
- **AI:** samples shots with the sim's own stepper for every weapon it can use, walks to better positions,
  aims and charges visibly through the normal input, with difficulty-scaled error, patience and weapon choice.
  Work is time-sliced so the page never stalls.
- **Map generation:** layered primitives (noise ridges, plateaus, islands, arches, bridges, caves,
  floating rocks), cellular smoothing, speck removal, bedrock, indestructible parts, safe-spawn search.
  Levels pin recipe + seed + anchors; skirmish uses recipes with a displayed seed.

### 5.4 Terrain pipeline

1. The 1-unit mask is the single source of truth for physics.
2. A half-resolution field stores signed distance and material class; it is recomputed only inside the
   dirty rectangle (local exact distance transform) and uploaded as one RG8 texture.
3. The front face is a single quad whose `MeshStandardMaterial` is extended with `onBeforeCompile`: it
   discards outside the surface with a smooth anti-aliased edge, and shades grass/snow/sand tops,
   dirt strata, rocky undersides, bedrock and scorch from the field gradient and world-space detail
   textures, so lighting, shadows and fog still come from Three.js.
4. Marching squares over the smoothed field builds extruded **side walls** in 128-unit chunks (only dirty
   chunks rebuild), giving the island real depth seen through the perspective camera.
5. Scenery on the top surface detaches and falls when the ground under it is carved away.

The sea is a surface shader plus a translucent water curtain in front of the slab (the aquarium look), with lava as a variant.

### 5.5 Rendering

- Camera rig: pure state machine with follow, overview, free-look, impact hold, turn-change pans,
  clamping to the world, shake and a gentle sway (all disabled by reduced motion).
- Lights: key sun with a shadow frustum following the focus, hemisphere fill, rim; per-world sky dome,
  sun/moon disc, stars, clouds, fog and exposure. A small pool of point lights for blast flashes.
- Wormling: skinned tube body (bend, wobble, squash and stretch), 3D eyes that track the aim, brows and
  mouth for expressions, hat, in-hand weapon, name/health overlay, team shape marker, gravestone.
- Effects: GPU point particles for smoke, sparks, dust, splash, embers, snow; instanced debris coloured
  by the terrain; shock rings; trails; ambient life (birds, butterflies, fireflies, fish).
- Quality ladder driven by measured frame time: pixel ratio → shadows → particles/props.
- HUD overlay canvas draws labels, damage numbers and target reticles so they stay crisp.

### 5.6 Fallbacks and robustness

`view2d.js` shares the view interface (`render`, `resize`, `dispose`) and draws sky, terrain, water,
wormlings and projectiles on Canvas 2D. It is used when WebGL2 is unavailable, when the context is lost
(without ending the match), or when modules fail. Opening from disk shows a clear message. An error
boundary shows a recoverable message instead of a blank page. Pause on tab hidden/blur.

### 5.7 Save data

```json
{ "v": 1, "coins": 0, "levels": { "1": { "stars": 3, "best": { "turns": 5 } } },
  "wardrobe": { "owned": ["bandana"], "hat": "bandana", "palette": 0 },
  "settings": { "quality": "auto", "sound": true, "music": true, "motion": "auto",
                "assist": "short", "touch": "auto", "markers": true, "fps": false },
  "skirmish": { "teams": 2, "size": 3, "map": "island", "turn": 45, "seed": 1 } }
```

Validated on load (types, ranges, known ids); anything invalid is dropped to defaults.

## 6. Delivery plan

Each milestone ends with: tests green, a recorded browser check where visual, an updated
progress log, a commit and a push. The game stays loadable at every commit.

### M0 · Plan
- [x] This document, linked from the [backlog index](./README.md). Branch and worktree created.

### M1 · Simulation core
- [x] Scaffolding: `worms-0.2/` files, `package.json`, test runner, seeded RNG. (The version-token test arrives with the page in M2.)
- [x] Terrain, jagged carve, probes/normals, dirty rectangles.
- [x] Map generator with recipes and safe spawns; ports of Moonlit Island and Twin Cliffs. (Five recipes so far: island, cliffs, archipelago, valley, caverns; more arrive in M4.)
- [x] Wormling physics (walk, jump, slide, fall, bounce, drown) and projectile stepper.
- [x] Weapons: rocket, grenade, shotgun; explosions, knockback, damage events. (All 13 tools, crates, barrels, mines and sudden death were implemented in the simulation at this stage.)
- [x] Turn engine with retreat, wind, timers, teams, results; input object shared with the AI. (The retreat is a timer inside the `action` phase rather than a separate phase.)
- [x] Baseline AI (rocket/grenade/shotgun) and tests, including headless AI-vs-AI matches.

### M2 · 3D vertical slice (first playable)
- [x] `index.html`/`style.css`/`main.js`; WebGL bootstrap, lost-context handling, `file:` message.
- [x] Terrain field + front-face shader + chunked walls + scorch; dirty updates.
- [x] Sea (surface + curtain), sky dome, sun, clouds, fog, tone mapping, shadows.
- [x] Wormling model and animations; weapon models; labels overlay.
- [x] Camera rig; keyboard/mouse input; basic HUD; skirmish vs computer playable on one world.
- [x] Explosion, smoke, debris and splash effects; basic synthesised sound.

### M3 · Arsenal and objects
- [x] Cluster, dynamite, mine, haymaker, drill, bison, seeker, air strike, warp, plank (simulation, models, icons).
- [x] Crates with parachutes, barrels, mines in levels, gravestones, sudden death, lava variant.
- [x] Weapon bar with icons/ammo, targeting mode, fuse control, aim assist.
- [x] AI support for the tools it can judge (rocket, grenade, scatter gun, seed bomb, keg with a run-away plan, bison, haymaker; raid and seeker on Hard); planning is incremental, so no tick costs more than about 9 ms. Three difficulties. (Mine, drill, warp and plank stay player tools: the computer has no good way to value them.)

### M4 · Worlds and scenery
- [x] Theme system (sky, light, fog, palettes, water, drift) and six themes.
- [x] Scenery sets and top-surface placement with detach/fall; ambient life per world.
- [x] Per-world terrain recipes (mesas, peaks, craters, forge, river added to the original five).
- [x] Review of every theme at desktop and narrow sizes (screenshots of each world, the 2D fallback and a 390 px frame).

### M5 · Campaign
- [x] Level data for 30 levels, objectives, bonus goals, stars, coins, unlock rules.
- [x] Boss wormlings (scale, knockback resistance, health bar) and minion logic.
- [x] Save/load module with validation; `?level=` shortcut.
- [x] Tests: every level validates and builds. `tools/balance.mjs` lets the computer play the campaign and report win rates.

### M6 · Experience polish
- [x] Title attract mode, campaign map, briefing, skirmish setup, settings, pause, result screens.
- [x] Tutorial hints for levels 1–3; announcer banners. (Kill and last-stand cinematics are not in.)
- [x] Touch controls and narrow layouts; focus management; screen-reader announcements. Seeker, raid, warp and plank also work from the keyboard.
- [x] Wardrobe (12 hats, 6 palettes); `view2d.js` fallback. (Music per world is not in.)

### M7 · Integration and docs
- [x] Hub card (with 0.1 under "older versions"), preview art, root README, `worms-0.2/README.md`.
- [x] `help.html` section, `updates.html` article, `.player-guide` link, backlog index.
- [x] `scripts/test_player_help.py` passes; 0.1 tests still pass.
- [x] Fullscreen and H shortcuts verified in the browser.

### M8 · Pull request, review and hardening
- [x] Pull request opened against `main` (#30); `main` moved on (Cut the Rope) and has been merged in.
- [x] Self-review pass of the diff (an independent code review agent was also run); fixes committed.
- [ ] Extended playtest rounds (see §7); every bug logged, fixed, retested; pushed regularly.
- [ ] Final re-run of all tests and a clean-clone smoke check.

## 7. Testing and playtest strategy

**Automated (Node, from the repository root):**
`node --test worms-0.2/tests/*.test.js`, plus the existing suites and
`python3 -B -m unittest scripts/test_player_help.py`.

- Terrain, carving, probes, SDF and marching squares; physics invariants (no tunnelling, no sinking).
- Each weapon's behaviour, blast radius, knockback, ammo and turn rules; wind; sudden death.
- Turn engine: rotation, skipped fallen wormlings, draws, timeouts, no stalls.
- AI: finds shots, copes with no-shot situations, difficulty ordering, time-slicing.
- Levels: schema, spawns on safe ground, hazards in bounds, objectives satisfiable, **headless AI
  playthrough of all 30 levels** within a turn cap with deterministic seeds.
- Campaign/save: unlock order, stars/coins arithmetic, invalid-save recovery.
- Camera rig clamping; version-token consistency; no cross-version imports.

**Browser playtests** (integrated browser / Playwright against a local no-cache server), logged in the progress log:

- Console is clean on load and during play in each world; no errors on resize, fullscreen, pause, restart.
- Screenshot sweep: every world at 1280×720, 1920×1080 and 390×844 (touch), plus title and result screens.
- Scripted matches: keyboard, mouse and touch input; every weapon fired at least once; crate, barrel, mine,
  water, lava and gravestone paths; boss fights; campaign progression and save reload.
- Robustness: context loss and restore (`WEBGL_lose_context`), tab hide/show, reduced motion, forced 2D
  fallback, `file:` message, blocked storage, 5× CPU throttle for the quality ladder.
- Performance: frame-time samples in each world; no per-frame allocation growth after repeated restarts.
- Exploratory rounds after the PR: "break it" sessions per feature area; every finding is reproduced,
  fixed with a regression test where possible, and recorded.

## 8. Integration and release checklist

Follows the [player updates runbook](../runbooks/player-updates.md):

1. Hub card for 0.2 using the Angry Bird card pattern, with 0.1 under "Older versions"; Polish copy; preview SVG in `menu-previews/`.
2. `help.html`: Worms section with controls, modes, saves and limitations; anchor linked from a
   `.player-guide` link (`target="_blank" rel="noopener"`) in the game's start/pause screens.
3. `updates.html`: dated article with a stable ID, player-visible changes and limitations.
4. Root `README.md` entry, `worms-0.2/README.md`, `backlog/README.md` link.
5. Verify hub, help, updates and in-game links on desktop and a narrow viewport. Do not claim deployment
   from a branch push alone.

## 9. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Terrain shader/mesh complexity | Build it first (M2); keep a simple alpha-plane + wall-quad fallback path and unit-test the field maths separately. |
| AI too weak or too slow | Reuse the sim stepper for sampling, time-slice the work, test difficulty ordering and no-stall behaviour. |
| Level quality (procedural terrain) | Pin seeds and anchors; validate by tests; review contact sheets; headless playthroughs. |
| Performance on low-end GPUs | Quality ladder, instanced debris, point-sprite particles, shadow frustum tracking, chunked terrain updates. |
| Scope creep | Milestone gates; stretch items are marked; the game is shippable after M5. |
| Name/IP exposure | Original names, art and sounds only; unofficial wording kept. |

## 10. Stretch (only after M7)

Generative music per world, Grapple/jetpack tools, replay of the last kill, more hats, extra worlds,
colour-blind patterns on terrain markers, gamepad support.

## 11. Working agreement

- Commit small, verified increments with clear messages; push regularly. Do not rewrite shared history.
- Keep 0.1 and the other games untouched except the hub, help, updates, README and backlog integration.
- Never add a Copilot co-author trailer to commits (repository owner preference).
- Do not post PR or Jira session summaries unless the owner asks.
- Raise the pull request when M1–M7 are done, then review and playtest it again (M8).

## 12. Progress log

- 2026-12-31: plan written and committed (M0).
- 2026-12-31: M2 vertical slice playable in the browser (WebGL): shaded destructible slab terrain with extruded walls,
  sea, sky and ridges, skinned wormlings with bandanas and tools, projectiles, explosions with scorched craters, debris,
  splashes, HUD, keyboard/mouse/touch input, synthesised sound, and an AI-vs-AI attract mode behind the menu. Modules load
  through an import map with per-file `?v=` tokens (`npm run importmap`). Three full human/AI turns ran with a clean console
  at ~120 fps (59 draw calls). Note for playtesting: the screenshot tool can lag one capture behind, so take two.
- 2026-12-31: M1 simulation core done: terrain, five map recipes, physics, 13 tools, crates, barrels, mines,
  turn engine, baseline AI. 59 Node tests pass (`node --test worms-0.2/tests/*.test.js`), including AI-vs-AI
  matches on every recipe, determinism and a hard-beats-easy check. Found and fixed while testing: standable
  spots overlapped slopes, matches that were already decided waited for the turn timer, ice friction was too weak.
- 2027-01-01: campaign and integration. 30 levels (six worlds, five bosses plus the final one), five objective kinds,
  bonus goals, stars, coins, validated save data, 12 hats and 6 team colours, campaign map, briefing, result, wardrobe,
  settings and skirmish setup screens, tutorial hints, objective and boss HUD. Hub card with 0.1 under "Older versions",
  help section, release article and READMEs. 92 Node tests pass. `tools/balance.mjs` shows the computer winning about
  half of the early levels on Normal and failing the boss levels, and it runs all 30 levels without errors.
  Found and fixed on the way: the menu overflowed short windows, a missing import broke the briefing screen, and the first
  tutorial hint was skipped because the opening turn event is consumed at match creation.
- 2027-01-01 (review and playtest round 1): PR #30 opened. Walked through every tool in the browser (13 captures), the
  menu, campaign, briefing, result, wardrobe, settings and skirmish screens, 2D fallback, touch buttons, blocked storage,
  reduced motion, resizing and fullscreen. Bugs found and fixed: the briefing threw because of a missing import; the boss bar
  and tutorial hint overlapped the turn timer and team names (moved into the turn box); team names wrapped in the HUD; the
  narrow HUD clipped the wind gauge; the air raid camera lost the falling bombs (now frames the ground below); an astronaut
  helmet floated above the wormling; the void sea looked busy; a target barrel could start under the player's wormling (objects
  now keep 44 units from every start); quitting a level opened the wrong world on the map; an unknown `?level=` left a blank
  page; Escape did not pause in a level; four tools could not be used without a mouse (keyboard marker added) and an invalid
  target gave no feedback (now a banner). The computer gained seed bombs, kegs, bison, punches, raids and seekers, with
  incremental planning. `main` gained Cut the Rope while this was open: merged, with both games kept in the hub, help and notes.
- 2027-01-01 (review round 2, independent code review): 13 findings reproduced and fixed, each with a regression test that fails
  on the old code where the behaviour is simulated: the shot-limit loss fired while the last shot's barrel was still fizzing
  (now judged when the turn resolves); trip mines disappeared after 14 s and a level mine's kill threw in `kill()` (mines now
  live until they go off and belong to nobody; they also keep 90 units from every start); bosses spawned inside the ground;
  the 2D fallback had no mouse or touch input (canvas hidden); the pause panel could not be operated from the keyboard;
  a touch drag fired click-to-target tools (drag now pans, tap marks); a seeker mark on touch showed "Not there"; "Next level"
  left the finished match and HUD alive; another level's bonus goals could linger in the HUD; easy computers could aim past 90
  degrees and stall a turn; computers walked off islands and drowned; keyboard focus was lost in the wardrobe and on world tabs.
  105 Node tests pass.
- 2027-01-01 (balance): `tools/balance.mjs --difficulty=hard` lets a Hard computer play the player's side as a stand-in for a
  skilled player. It wins levels 1-8 almost every time (mostly three stars) and 50-100 % of the boss levels; the first version of
  the final boss won 0 of 4, so The Overworm was softened (480 to 400 hp, scale 2.4 to 2.3, knockback resistance 2 to 1.8) and
  now falls in 4 of 8. A Normal computer as the player wins about half of the early levels. Tutorial hints now play in
  sequence from the start of the level, so a new player learns to fire during the first turn.
- 2027-01-01 (review round 3, simulation fuzz): a second independent review fuzzed 520 seeds of every recipe and 60 AI runs of the
  campaign and found one confirmed bug and several leads. Fixed: Frozen Peaks with 3-4 big teams could not place every wormling
  in a team's own stretch (a stretch that was one narrow ledge) and the Play button did nothing; placement now falls back to the
  whole battlefield and a skirmish retries other seeds and shows a message if it still fails. Leads followed up: a plank laid over
  a wormling buried it in solid ground (it could not walk away until hit); planks now lift whatever they cover, and any wormling
  found inside terrain is lifted out. The reported airborne-stuck wormlings could not be reproduced (slots narrower than a
  wormling only make it rest on top). 109 Node tests pass, including one that starts every recipe with 4x4 teams.
- 2027-01-01 (review round 4, renderer): the same reviewer then covered the renderer in a real browser. Fixed: every match load
  leaked the sun's 2048 px shadow map (one GPU texture per Play, Restart or attract rollover; `light.dispose()` was missing);
  the automatic quality sampler counted frames twice and only stepped down below about 21 fps (it now steps down at 24 ms
  average, verified at 16, 30 and 40 ms per frame); hat geometries were never freed. Restarting one level ten times now leaves the
  renderer at a steady 45 geometries and 11 textures. No exceptions were found for any weapon event, death cause, crate, grave,
  target, boss, context loss, 2D view or extreme viewport size.
