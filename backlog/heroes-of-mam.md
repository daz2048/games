# Heroes of Might and Magic III: improvement backlog

Scope: the [unofficial browser game](../heroes-of-mam/0.1/README.md), not a
recreation of the original game's art, maps, text, music or code. Keep original
assets, static hosting, and the dependency-free map-to-battle loop. Keep
proposals separate from verified features.

## Current baseline

Version 0.1 has one hero, one outpost, a direct and a supply route, two
encounters, two troop types, deterministic combat, and victory/defeat/restart.
Pointer and keyboard play, the two routes, and fullscreen have been verified in
Chrome. There are no saves, campaigns, rival heroes, spells, or multiplayer.

## P0: make 0.1 easier to learn and finish

| ID | Improvement | Done when |
| --- | --- | --- |
| HOMM-01 | **Attack forecast.** Show exact damage, projected troop losses, and remaining HP for every legal target beside the attack controls. | The forecast appears when a target comes in range, hides when there are none, and matches resolution for chip damage, casualties and lethal hits. No combat balance changes. |
| HOMM-02 | **Turn order and battle recap.** List the current and upcoming living stacks with side, type and count. Keep recent enemy moves, attacks and losses readable instead of replacing the only message. | After a stack dies it drops from the queue. Players can still review the last enemy actions after selecting a move, and the recap records the outcome once. |
| HOMM-03 | **First-expedition guidance.** Explain the goal, travel budget, short route versus supply route, how to recruit, and that a stack can move before attacking. Keep help dismissible. | A new player can explain the tradeoff and complete a battle without opening the README. Returning players can skip the guidance. |
| HOMM-04 | **Map inspection and recruitment feedback.** Identify terrain and objectives before movement, show travel cost and why a recruit is unavailable. | Inspecting a tile spends no moves; players can distinguish an empty cache, a cleared post, a blocked tile, and a still-guarded objective. |
| HOMM-05 | **Outcome and restart UX.** Summarize days, troops lost, gold used, and surviving army. Confirm restart when it would discard progress. | Victory and defeat produce distinct summaries; canceling restart changes nothing; a confirmed restart clears map and battle progress. |
| HOMM-06 | **Accessible board and controls.** Improve visible focus, offer a text equivalent for key board state, distinguish sides and forecast markers by shape/text as well as color, and review status announcements. | A keyboard-only and a screen-reader playthrough can recruit, fight and win without the canvas. No keyboard trap when entering battle, opening help or toggling fullscreen. |
| HOMM-07 | **English/Polish UI.** Localize controls, game messages and help using one catalogue with matching keys and placeholders. | Switching languages preserves the expedition, translated layouts fit, and new string coverage is checked. Do after HOMM-02 through HOMM-05 settle player text. |
| HOMM-08 | **Desktop and touch release checks.** Test Chrome, Safari and Firefox on desktop and a narrow touch viewport. Run both routes with new players. | Both routes are discoverable and winnable, controls work without accidental moves, no horizontal scrolling at 320 CSS px, and the solo scenario meets the 10-15 minute goal in observed first runs. |
| HOMM-09 | **Regression checks in CI.** Add game rules tests and verify the hub link, help, preview and dependencies under a `/games/` path. | A missing asset, broken relative link or changed rule fails a focused check before deployment. Keep the existing no-build Pages deployment. |

**Release gate:** Verify the keyboard and pointer paths, both victories, defeat,
restart, and the English/Polish player text before calling 0.1 a release
candidate. Keep playtest evidence separate from automated rule-test results.

## P1: expand strategic and tactical choices

| ID | Improvement | Done when |
| --- | --- | --- |
| HOMM-10 | **Route planning.** Preview the shortest legal path, travel cost and days required. Stop a planned move on an unexpected encounter. | The preview and actual movement agree; neither can cross an obstacle or overspend the day's movement. |
| HOMM-11 | **Tactical movement previews.** Show hex distance, movement path and which enemies a legal destination would put in range. | The preview matches the same reachability and attack rules that enforce the command, including occupied hexes. Depends on HOMM-01. |
| HOMM-12 | **Battlefield terrain and cover.** Trial blocking obstacles and one cover rule; show their effects on movement, ranged attacks and forecasts. | Legal hexes and targets reflect terrain, the modifier is explained, and fixtures account for both sides. Depends on HOMM-11. |
| HOMM-13 | **More meaningful actions.** Try defend, wait or another bounded alternative to pass before adding reactions or a morale system. | Each new action has an opportunity cost, deterministic turn order and clear preview. No stack can gain extra turns by waiting repeatedly. Depends on HOMM-02. |
| HOMM-14 | **Troop variety and recruitment.** Add a role such as a scout or shield unit; introduce limited stock and explain prices and replenishment. | New troops create a tradeoff rather than replacing both existing roles. The original two-troop scenario can still be completed. |
| HOMM-15 | **Better guard AI.** Plan legal progress around blockers, prefer a useful attack over marching toward the nearest stack blindly, and make ties reproducible. | Fixtures demonstrate progress around occupied hexes and rational target selection; no change bypasses the player's action rules. Rebalance both routes afterward. |
| HOMM-16 | **Difficulty and balance fixtures.** Record outcomes for direct and supplied play; tune starting armies, objective guards and gold. | Both routes win under a documented strategy on normal difficulty, the supplied route preserves more units, and settings do not change rules invisibly. |
| HOMM-17 | **Map objects and economy.** Add a neutral site and one renewable income source before adding multiple currencies. | The map shows what can be claimed, when income arrives, and why spending on one choice delays another. |
| HOMM-18 | **Outpost development.** Trial two mutually competing upgrades, such as recruitment versus scouting. | Costs and unlocks are visible, repeated purchases are prevented, and the game has a usable path without every upgrade. Depends on HOMM-17. |
| HOMM-19 | **Hero progression and abilities.** Add a small choice after a victory; trial one original ability with a visible charge limit. | Benefits and costs are explained in the relevant forecast, charges reset only as documented, and no ability creates an unwinnable state. |

## P2: content, continuity, and presentation

| ID | Improvement | Done when |
| --- | --- | --- |
| HOMM-20 | **Scenario data.** Separate maps, encounters, economy, and objectives from rules. Validate coordinates, identifiers, and paths to the goal. | The existing scenario runs from data unchanged. Invalid data reports the scenario and field rather than opening a broken game. |
| HOMM-21 | **Second scenario and objective variety.** Add one original map with a different win condition, then consider linked missions. | The new scenario changes the player's strategy, not just the map layout. Both scenarios use the same rules. Depends on HOMM-20. |
| HOMM-22 | **Local save and restore.** Add explicit Continue, a versioned save schema and a visible error for corrupt, incompatible, or unavailable storage. | Reload restores the supported game state exactly. Starting over or opening another game version does not silently destroy an existing save. Depends on HOMM-20. |
| HOMM-23 | **Rival expedition and fog of war.** Start with one rival and one contestable objective. Make visible information and enemy turn boundaries explicit. | The rival uses normal moves and economy, hidden contacts are not leaked by previews, and both sides can achieve the objective. Depends on HOMM-10, HOMM-17 and HOMM-21. |
| HOMM-24 | **Art and map legibility.** Replace placeholder letters with original icons and troop silhouettes; retain labels and a high-contrast mode. | Hero, guards, objective, reachable hexes and targets remain distinct at narrow widths and without color cues. Track asset provenance. |
| HOMM-25 | **Animations and sound.** Show troop movement and hit feedback in the actual order of events. Make original audio opt-in. | Visuals never change a result, input is protected while an action resolves, and reduced motion and mute remain usable. Depends on HOMM-02. |
| HOMM-26 | **Zoom, pan and larger maps.** Add only after a scenario needs them. Keep tactical information legible and support equivalent keyboard navigation. | Hit testing matches the viewport at every supported zoom, controls remain reachable, and no redraw loop runs while the board is idle. |
| HOMM-27 | **Performance and input reliability.** Profile representative large maps, long battles and narrow screens before optimizing. | Repeated restart does not accumulate listeners, action timings are measured on the target device, and resize/fullscreen does not misalign pointer hit zones. |
| HOMM-28 | **Replay and developer fixtures.** Capture a scenario ID and sequence of valid actions for reproducible bug reports and balance checks. | Running the same command log reproduces the same final state; an invalid command identifies the failing step. Depends on HOMM-20. |
| HOMM-29 | **Versioned release flow.** Keep a playable 0.1 link when introducing the next incompatible release; document controls, compatibility and save changes. | Each version loads on localhost and Pages without borrowing mutable game code or storage keys from another release. |

## P3: revisit after the core is proven

| ID | Improvement | Done when |
| --- | --- | --- |
| HOMM-30 | **Map editor and import/export.** Start from a versioned scenario format, reuse validation, and preview the map before accepting it. | A map can round-trip through a file without losing rules data. Invalid content is rejected with an actionable error. Depends on HOMM-20 and HOMM-21. |
| HOMM-31 | **Procedural maps and seeded challenges.** Try a small parameterized map generator before a full campaign generator. | Every tested seed produces reachable objectives and at least one viable route; the seed is visible and reproducible. Depends on HOMM-20 and HOMM-28. |
| HOMM-32 | **Hotseat.** Add local turn handoff and fair starting conditions only after rival turns and save rules are stable. | Two people can finish without seeing hidden information during handoff. Depends on HOMM-22 and HOMM-23. |
| HOMM-33 | **Online mode feasibility.** Compare asynchronous play, live play and staying offline. Decide separately on hosting, privacy and session recovery. | Online mode remains out of scope until requirements and upkeep are approved and a local multiplayer prototype proves the rules. Depends on HOMM-32. |

## Work log

- **Done: HOMM-01, attack forecast.** The forecast and actual attack use one
  calculation. Rule tests cover chip damage, casualties and lethal hits.
  Chrome verification confirmed that the list follows legal targets as stacks
  move and take turns, at both desktop and 320 CSS px widths.
- **Done: HOMM-02, turn order and battle recap.** The queue shows who acts
  now and skips defeated stacks. The most recent 12 recap entries stay
  available after the battle until the next encounter or restart. Verified
  with rule tests and a keyboard playthrough at desktop and 320 CSS px widths.
- **Done: HOMM-03, first-expedition guidance.** A skippable guide below
  the board explains both routes, recruitment and move-then-attack. Chrome
  walkthroughs verified both routes and completed battles at desktop and
  320 CSS px widths. First-time human playtesting remains part of HOMM-08.
- **Next:** HOMM-04, map inspection and recruitment feedback. Work through the remaining
  P0 items before expanding the rules or starting larger content systems.
