# Development backlog

Planning documents and explicitly recorded prototype progress, not release claims.

## Homepage banner simulations

- [x] Zombie defense: small automatic squad shooting approaching zombies.
- [x] Original Mario-style platformer: a character runs, jumps and collects coins.
- [x] Flappy-style scene: a bird automatically flies through scrolling pipes.
- [x] Archers, Castle Duel, Minecraft Building, Space Invaders, Pong, Racing and Breakout scenes.

Keep these optional decorative banner styles silent and legible, with static
reduced-motion alternatives and animation paused when not visible.

## Homepage Minecraft news

- [ ] Automate refresh and publication of the Minecraft news and video feeds.
  The panel, [feed generator](../scripts/update_minecraft_news.py), and
  [Pages workflow](../.github/workflows/pages.yml) are implemented locally.
  Manual refresh remains necessary until the workflow reaches `main` and an
  administrator migrates Pages to GitHub Actions.
  - **Hosted rollout pending; previously blocked by org-pol.** Track acceptance
    checks and related hosted automation in the
    [hosted automation backlog](./hosted-automation.md).

## Minecraft 0.3: creative voxel sandbox

- [Active 0.3 release plan and historical voxel assessment](./voxel-sandbox-backlog.md)

Updated 2026-11-12. Confirmed 0.3 scope: desktop Mac, standalone Chrome stable,
creative exploration/building and reliable local saving. Mobile, survival,
crafting and multiplayer are later projects, not release blockers. Priorities:
verify migration edge cases, protect/restore creations, polish core controls
and complete the local and hosted release checks.

The [0.3 release](../klocki-podlasia-0.3/) has an expanded world, music and local
saving. Migration of an existing Chrome Incognito save was verified, including
the seed, position and selected material; migration edge cases and the remaining
browser/release checks still need verification. Original 0.1 estimates and results
are historical context, not 0.3 evidence. Implementation, tool installation and
publication are not authorized by the plan alone.

## Heroes of Might and Magic III (unofficial prototype 0.1)

- [Detailed improvement backlog and release gates](./heroes-of-mam.md)

**Status:** The [standalone scenario](../heroes-of-mam/0.1/README.md) is
implemented. This original browser strategy game is inspired by the adventure
map, army building and tactical battles of *Heroes of Might and Magic III*.
Use original names, units, maps, art, audio and interface; do not copy or import
the reference game's assets, text, maps or code.

**First playable goal:** A 10-15 minute solo scenario. Move one hero around a
small, fixed adventure map with a daily movement budget. Choose whether to spend
moves collecting gold for recruits or take a shorter route with a weaker army.
Recruit melee and ranged units at the starting outpost, fight neutral guards in
turn-based hex battles, and win by capturing the guarded watchtower. Battle
losses carry back to the map. Losing the entire army ends the scenario.

| Milestone | Done when |
|---|---|
| 1. Map-to-battle prototype (implemented) | Enter a guard encounter, move and attack on a hex board, and return to the same map tile with the surviving army. Neutral stacks use deterministic AI. |
| 2. Complete scenario (implemented) | End Day restores movement; a one-time gold cache pays for recruits. The direct route risks more losses than the supply route. Capture, defeat and restart are available. |
| 3. Release candidate (pending) | First-time players can finish without developer help in roughly 10-15 minutes. Playtest the full scenario on desktop and add Polish in-game text. |

**Implementation:** The game has its own [version folder](../heroes-of-mam/0.1/).
It uses browser JavaScript, Canvas 2D and HTML controls with no build step, backend
or new dependency. Node tests cover movement, the economy, turn order and battle
results carrying back to the map. Preview through the
[repo's local game server](../scripts/game-server.py). The [games hub](../index.html)
lists the game as an unofficial prototype.

**Defer:** Rival heroes on the adventure map, full town building, spells,
campaigns, saves, hotseat and online play. Prove the map-to-battle loop before
adding any of these.

## Worms Armageddon 1999 · 0.2 (3D revamp)

- [Detailed plan, milestones, test strategy and progress log](./worms-0.2-plan.md)

**Status:** in progress on branch `feature/worms-3d` (campaign, 3D game and site integration built 2026-12-31 to 2027-01-01; playtesting and AI work continue). A new `worms-0.2/` release with
perspective 3D graphics, six worlds, a 30-level campaign, a 13-tool arsenal and a stronger computer
opponent, held to the Angry Bird 0.2 quality bar. [Version 0.1](../worms-0.1/README.md) stays
unchanged. Use original names, art and audio only.

## Fully editable ragdoll archery game

- [Feasibility, effort, Mac setup and Copilot responsibilities](./ragdoll-archery-assessment.md)
- [Game scope, architecture and build/release plan](./ragdoll-archery-design.md)
- [Implementation backlog with dependencies and acceptance tests](./ragdoll-archery-backlog.md)

Start with the assessment, then approve the physics/Web feasibility spike.
Do not install tooling or create a Unity project solely because these plans exist.

The existing [root backlog](../BACKLOG.md) covers other games and remains separate.
[Archers 0.4](../archers-0.4/) remains the current editable JavaScript game.
[Ragdoll Archers](../ragdoll-archers/) remains the frozen vanilla reference.

## Status and decisions

Initial assessment: 2026-11-09. No Unity implementation has been started.

Recommended, not yet approved:

1. Build an original game **using Unity**, not a new game engine.
2. Use Unity 6 LTS, C#, 2D physics and an orthographic camera.
3. Keep the Unity source and browser export separate from existing game versions.
4. Prove an active ragdoll and a deployed browser duel before funding more content.
5. Launch desktop-first; add mobile and local multiplayer after the core is stable.

The exact Unity patch, project name, production feature list and reference test
devices must be selected at implementation kickoff. Estimates are planning ranges,
not delivery commitments.
