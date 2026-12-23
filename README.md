# Law of the Wild

A two-player animal fighting game for the browser. This version tests movement only: running, jumping, wall bounces and rolls, with plain blocks as the fighters.

**Play:** open `index.html` in a browser.

| | Run | Jump | Drop or fall fast | Roll |
| --- | --- | --- | --- | --- |
| Player 1 | A D | W or Space | S | F |
| Player 2 | ← → | ↑ | ↓ | / or . |

T starts the practice ball, and R starts over.

**Files**
- `js/sim.js`: the rules, and every number that changes how a fighter feels (at the top). Whole numbers only, so online play can work later.
- `js/render.js`: the drawing.
- `js/main.js`: keyboard, menus and the game loop.

**Test:** `node --test`
