# Law of the Wild

A two-player animal fighting game for the browser. So far: movement, rolls, attacks, combos, blocking, throws, rounds, and five specials and a super for each of the four fighters.

**Play:** open `index.html` in a browser. The page lists every move under the game.

| | Run | Jump | Down | Roll | Light | Heavy | Block | Special |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Player 1 | A D | W or Space | S | F | G | H | R | T |
| Player 2 | ← → | ↑ | ↓ | / or pad 0 | . or pad 1 | , or pad 2 | M or pad 3 | L or pad 5 |

- **Specials:** the special button alone, or with left/right, jump, down or block. Many do something else when pressed again or held.
- **Energy:** hitting and getting hit fills three parts. Rolling in the middle of a move costs one part and stops the move (a wild cancel). Heavy + special spends all three on a super.
- **Block + light** throws. **Hold heavy** to charge it: a full charge breaks a block, and so do three quick heavies. **Down, forward, heavy** does the big move. **Enter** starts over.

**Files**
- `js/sim.js`: the rules, and the numbers for how fighters and normal attacks feel (`FIGHTERS` and `MOVES`). Whole numbers only, so online play can work later.
- `js/specials.js`: every special and super, and the things they leave in the arena.
- `js/render.js`: the drawing and effects.
- `js/main.js`: keyboard, menus and the game loop.
- `assets/`: the map, the fighters and the dung ball.

**Test:** `node --test`
