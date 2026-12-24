# Law of the Wild

A two-player animal fighting game for the browser. So far: movement, rolls, dashes, light and heavy attacks for every direction, combos, blocking, parries, throws, five specials and a super for each of the four fighters, and matches where you pick upgrade cards between rounds.

**Play:** https://midnitepanda.github.io/AF/, or open `index.html` in a browser. The page lists every move under the game.

| | Run | Jump | Down | Roll | Light | Heavy | Block | Special |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Player 1 | A D | W or Space | S | F | G | H | R | T |
| Player 2 | ← → | ↑ | ↓ | / or pad 0 | . or pad 1 | , or pad 2 | M or pad 3 | L or pad 5 |

- **Dash:** tap left or right twice, also right after a hit lands to stay on them. **Parry:** tap block just before a hit lands.
- **Online:** press Play online and create a room, then send the link to a friend. Online, both halves of the keyboard work for your own fighter.
- **Matches:** choose the rounds, cards, luck and health before you start. After each round both players pick a card with left/right and light, or with the mouse. In practice you can try every card.
- **Attacks:** light and heavy change with the direction you hold: none, left/right, up (jump) or down, on the ground and in the air. Long attacks push the enemy away; up and down start juggles but are shorter.
- **Specials:** the special button alone, or with left/right, jump, down or block. Many do something else when pressed again or held. Each one rests after use; the boxes at the bottom of the screen show when it's ready.
- **Cocoon:** an attack that sticks people to a wall also wraps them up if Narendra has a web behind them. Press any buttons fast to get out.
- **Energy:** hitting and getting hit fills three parts. Rolling in the middle of a move costs one part and stops the move (a wild cancel). Heavy + special spends all three on a super.
- **Block + light** throws, and up, down or back as you grab chooses where they go. **Hold heavy** to charge it: a full charge breaks a block, and so do three quick heavies. **Down, forward, heavy** does the big move. **Enter** starts over.

**Files**
- `js/sim.js`: the rules, and the numbers for how fighters move (`FIGHTERS`). Whole numbers only, so an online fight is the same on both computers.
- `js/attacks.js`: every light and heavy attack, with its reach, speed and knockback, and what each fighter does differently.
- `js/cards.js`: every upgrade card, its odds, and the normal match settings.
- `js/icons.js`: the picture on each card.
- `js/specials.js`: every special and super, and the things they leave in the arena.
- `js/rigs.js`: the fighters, cut into body parts that can move.
- `js/poses-*.js`: each fighter's animations, one entry for every move. Change these to change how a move looks.
- `js/puppet.js`: draws a fighter in a pose, as pixels.
- `js/acting.js`: picks which animation plays and blends between them.
- `js/render.js`: the map, effects, health bars and everything else on screen.
- `js/main.js`: keyboard, menus and the game loop.
- `js/online.js`: online rooms, getting ready, and opening the newest version of the game by itself.
- `js/link.js`: connects two computers, directly or through free public relays.
- `js/rollback.js`: runs the fight on both computers and corrects it when your friend's keys arrive late.
- `assets/`: the map and the dung ball.

**Test:** `node --test tests/*.test.js`

**Online, for whoever changes the code:** both computers run the same fight from the same keys, so everything in `sim.js`, `attacks.js`, `specials.js` and `cards.js` has to give exactly the same result every time: whole numbers, no `Math.random()`, no clock. A new script goes in the list at the bottom of `index.html`. There is no version number to change.
