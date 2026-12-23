# Law of the Wild

A two-player animal fighting game for the browser. So far: movement, rolls, attacks, combos, blocking, throws and rounds, with plain blocks as the fighters.

**Play:** open `index.html` in a browser.

| | Run | Jump | Down | Roll | Light | Heavy | Block |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Player 1 | A D | W or Space | S | F | G | H | R |
| Player 2 | ← → | ↑ | ↓ | / or pad 0 | . or pad 1 | , or pad 2 | M or pad 3 |

Block + light throws. Hold heavy to charge it: a full charge breaks a block, and so do three quick heavies. Down, forward, heavy does the big move. Enter starts over.

**Files**
- `js/sim.js`: the rules, and every number that changes how a fighter or an attack feels (`FIGHTERS` and `MOVES`). Whole numbers only, so online play can work later.
- `js/render.js`: the drawing.
- `js/main.js`: keyboard, menus and the game loop.

**Test:** `node --test`
