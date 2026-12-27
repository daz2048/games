# Heroes of Might and Magic III

An unofficial single-player browser prototype (version 0.1) inspired by the
adventure map and tactical battles of *Heroes of Might and Magic III*. This
project uses original assets and is not the commercial game. Capture the
borderland watchtower before losing your entire army.

## Play

Open [index.html](./index.html), or run `python3 scripts/game-server.py start`
from the repository root and visit
[the game on localhost](http://localhost:8765/heroes-of-mam/0.1/).
No installation, account, or external assets are required.

Open **First expedition: how to play** below the board for a quick guide to
routes, recruitment and combat, or leave it collapsed and play immediately.

- **Adventure:** Click a neighboring map tile or use the direction buttons.
  Head east to fight through the guard post, or take the southern road for gold.
  To use gold, return to the outpost and recruit Wardens or Slingers. End Day
  refreshes your movement budget. The watchtower is guarded on both routes.
- **Battle:** The highlighted stack can move once and then attack, attack
  without moving, or end its turn. Wardens attack adjacent enemies; Slingers
  can attack up to three hexes away. Click highlighted empty hexes to move or
  highlighted enemy stacks to attack. The attack forecast shows the damage,
  troops lost, and HP left for each target in range. With a keyboard, tab to
  the destination or target list, choose an option, then activate Move or
  Attack. The turn order shows which living stack acts now and which come
  next. Neutral stacks act automatically.
- **Battle recap:** Expand the recap below the board to review recent moves,
  attacks, troop losses, and the outcome. It stays available on the map
  until the next battle or restart.
- **Outcome:** Surviving unit counts carry over after each victory; surviving
  units start the next battle at full health. Restart Expedition starts over.
  There is no save.
- **Shortcuts:** F or the Fullscreen button toggles fullscreen in supported
  browsers. H or the Games Menu link returns to the hub.

The [games homepage](../../index.html) lists this as an unofficial prototype.
Polish in-game localization, mobile playtesting and release polish are separate work.

## Test

From the repository root: `node --test scripts/test_borderland_tactics.js`.
