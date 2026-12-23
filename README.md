# Law of the Wild

A two-player animal fighting game for the browser. So far: movement, rolls, attacks, combos, specials, blocking, throws and rounds, with plain blocks as the fighters.

**Play:** open `index.html` in a browser.

| | Run | Jump | Down | Roll | Light | Heavy | Block | Special |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Player 1 | A D | W or Space | S | F | G | H | R | T |
| Player 2 | ← → | ↑ | ↓ | / or pad 0 | . or pad 1 | , or pad 2 | M or pad 3 | L or pad 5 |

Block + light throws. Block + special does the second special. Hold heavy to charge it: a full charge breaks a block, and so do three quick heavies. Down, forward, heavy does the big move. Enter starts over.

**Files**
- `js/sim.js`: the rules, and every number that changes how a fighter or an attack feels (`FIGHTERS`, `MOVES` and `THINGS`). Whole numbers only, so online play can work later.
- `js/render.js`: the drawing.
- `js/main.js`: keyboard, menus and the game loop.

**Test:** `node --test`
