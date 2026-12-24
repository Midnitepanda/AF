# Law of the Wild

A two-player animal fighting game for the browser. So far: movement, rolls, dashes, light and heavy attacks for every direction, combos, blocking, parries, throws, five specials and a super for each of the nine fighters, matches where you pick upgrade cards between rounds, full screen fights with a pause menu, controllers, computer opponents, online rooms and tournaments, and a main menu with skins, options and a dev mode.

**Play:** https://midnitepanda.github.io/AF/, or open `index.html` in a browser. The pause menu lists every move.

| | Run | Up, and jump | Jump | Down | Roll | Light | Heavy | Block | Special | Pause |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Player 1 | A D | W | Space | S | F | G | H | R | T | Esc |
| Player 2 | ← → | ↑ | K | ↓ | / or pad 0 | . or pad 1 | , or pad 2 | M or pad 3 | L or pad 5 | P |
| Controller | stick or cross | up | A | down | RT or RB | X | Y | LT or LB | B | Start |

- **Dash:** tap left or right twice, also right after a hit lands to stay on them. **Parry:** tap block just before a hit lands.
- **Menu:** arrow keys or W and S choose a button, Enter opens. Skins are put on in the locker, or while choosing a fighter. Fighters you haven't freed yet are dark shapes everywhere. The keys and buttons in the table can be changed under Options.
- **Choosing a fighter:** comes after Start, and online after Choose your fighter. Left and right look at a fighter, up and down change the skin, light or Enter chooses, heavy changes your mind. The mouse works too. If both want the same fighter, the frame splits in two.
- **Pausing:** both players can pause, and only whoever paused goes on. The pause menu has every move, card and key, and in practice also the fighters, the dummy and cards to try. Fights fill the screen; Options can turn real full screen off.
- **Controllers:** press any button on one and it's there. One controller goes to player 2, two controllers to one player each; the Local screen can change that. Alone or online, it's always yours. Controllers work in every menu too: A chooses, B goes back.
- **Online:** press Online and create a room, then send the link to a friend. Online, both halves of the keyboard work for your own fighter.
- **Bots:** under Local, choose an easy, medium or hard bot instead of a friend. First you pick your fighter, then who you fight. All keys and controllers are yours.
- **Tournaments:** up to 8 people can join one room. With three or more, the host starts a tournament. Fights are always one against one: winners play winners, losers play losers, and two losses put you out. Whoever waits can watch.
- **Intros and finishers:** before round 1 both fighters come in and have a word, and predators and their prey have a bit more to say. If both players press light, the fight starts right away. The last hit of a match ends in the winner's own finisher.
- **Matches:** choose the rounds, cards, luck and health before you start. After each round both players pick a card with left/right and light, or with the mouse. Skipping gives better cards after the next round; on a controller that's B. In practice you can try every card.
- **Maps:** choose one under Map before you start, or Random for a different one each match. In the Sunken Swamp the water rises and sinks and slows whoever stands in it. In the Amber Treetops there's a gap at both ends of the big branch: falling costs health, and the leaves throw you back up. In the Moonlit Castle three strong hits on the chandelier bring it down on whoever is under it. Practice uses the map you chose last.
- **Up:** jumps too, unless you turn off "Up makes you jump" under Options. Then only the jump button jumps, and up is just a direction for attacks and specials.
- **Attacks:** light and heavy change with the direction you hold: none, left/right, up (jump) or down, on the ground and in the air. Long attacks push the enemy away; up and down start juggles but are shorter.
- **Specials:** the special button alone, or with left/right, up, down or block. Many do something else when pressed again or held. Each one rests after use; the boxes at the bottom of the screen show when it's ready.
- **Cocoon:** an attack that sticks people to a wall also wraps them up if Narendra has a web behind them, and so does pulling them through one with the silk line. Press any buttons fast to get out. After any hold (cocoon, root, wall, sleep) only a super can hold you again for 2 seconds.
- **Energy:** hitting and getting hit fills three parts. Rolling in the middle of a move costs one part and stops the move (a wild cancel). Heavy + special spends all three on a super.
- **Block + light** throws, and up, down or back as you grab chooses where they go. **Down + heavy in the air** roots them to the ground for a moment. **Hold heavy** to charge it: a full charge breaks a block, and so do three quick heavies. **Down, forward, heavy** does the big move. **Enter** starts practice over.
- **Watch moves:** in the pause menu of practice and dev mode, and as Watch every move under Local. Up and down go through every move of a fighter while an example plays, left and right jump to the next group, Q and E (LB and RB) change the fighter, and Enter (A) is slow motion. Start on a controller, or the Practice button, takes that fighter into practice. Locked fighters aren't shown.
- **Dev mode:** sliders and typed commands change damage, speed, jump, gravity and more while you play. Type `help` for the list. It never counts online.

**Files**
- `js/sim.js`: the rules, and the numbers for how fighters move (`FIGHTERS`). Whole numbers only, so an online fight is the same on both computers.
- `js/maps.js`: every map: its platforms, walls, and the numbers for what moves in it. What the water, the gaps and the chandelier do is in `js/sim.js`. `tools/draw-maps.py`: draws the maps and their small pictures (it needs numpy and pillow).
- `js/attacks.js`: every light and heavy attack, with its reach, speed and knockback, and what each fighter does differently.
- `js/bot.js`: the computer opponents. They press the same buttons as a player and see everything a moment late. `LEVELS` has the numbers for easy, medium and hard, and `USE` says when each special is a good idea: a new fighter needs an entry there for each of theirs. Bots only play on one computer, so they don't have to give the same result every time.
- `js/cards.js`: every upgrade card, its odds, and the normal match settings.
- `js/icons.js`: the picture on each card.
- `js/specials.js`: every special and super, and the things they leave in the arena.
- `js/wiggles.js`: Mr. Wiggles' specials and what his cards add. `js/wiggles-art.js`: their effects.
- `js/bogwick.js`: Bogwick's specials and what his cards add. `js/bogwick-art.js`: their effects.
- `js/tribbles.js`: Tribbles' specials and what his cards add. `js/tribbles-art.js`: their effects.
- `js/fox.js`: Saffron's masks, specials and what her cards add. `js/fox-art.js`: their effects.
- `js/crow.js`: Omen's specials and what his cards add. `js/crow-art.js`: their effects.
- `js/moves.js`: every move of every fighter, with a short example that plays it. A new fighter needs a list there; `tests/moves.test.js` says which moves are missing. `js/showcase.js`: the showcase that plays them in the game.
- `yard.html` and `js/yard.js`: a page to try all of them in, with the same examples.
- `js/rigs.js`: the fighters, cut into body parts that can move.
- `js/poses-*.js`: each fighter's animations, one entry for every move. Change these to change how a move looks.
- `js/puppet.js`: draws a fighter in a pose, as pixels.
- `js/acting.js`: picks which animation plays and blends between them.
- `js/render.js`: the map, effects, health bars and everything else on screen.
- `js/showtime.js`: the intros, the K.O. and the finishers. What fighters say to each other is in `LINES` at the top.
- `js/stage.js`: what fighters and their entrances are drawn with. The fighter screen and the main menu, where they come by one after the other, both use it.
- `js/skins.js`: the colors of every skin. Add a skin here and it shows up everywhere.
- `js/menu.js`: the main menu. `js/forest.js`: the forest behind it.
- `js/select.js`: the fighter screen. `js/entrances.js`: how each fighter shows off there. A fighter without an entrance only lights up.
- `js/effects.js`: which sound plays when, for fights and menus. The sounds are in `assets/sounds/`, and `python3 tools/make-sounds.py` makes them (it needs numpy and ffmpeg).
- `js/audio.js`: loads sounds and sets how loud the music and the effects are.
- `js/music.js`: which music plays when. `tools/make-music.py`: the notes of the music, and what turns them into `assets/music/`.
- `js/options.js`: music and sound volume, keys, controller buttons, screen shake, light. `js/dev.js`: dev mode.
- `js/pause.js`: the pause menu. The pause itself is in `js/sim.js`, so it works online.
- `js/pad.js`: reads controllers, names their buttons, and moves the cursor through the menus.
- `js/main.js`: keyboard, who has which controller, the match screens and the game loop.
- `js/bracket.js`: who plays whom in a tournament.
- `js/online.js`: online rooms, getting ready, tournaments, watching, and opening the newest version of the game by itself.
- `js/link.js`: connects the computers in a room, directly or through free public relays.
- `js/rollback.js`: runs the fight on both computers and corrects it when your friend's keys arrive late.
- `assets/`: the maps, the dung ball and the music. `CREDITS.md`: where the sounds come from.

**Test:** `node --test tests/*.test.js`

**Online, for whoever changes the code:** both computers run the same fight from the same keys, so everything in `sim.js`, `maps.js`, `attacks.js`, `specials.js` and `cards.js` has to give exactly the same result every time: whole numbers, no `Math.random()`, no clock. A new script goes in the list at the bottom of `index.html`. There is no version number to change.
