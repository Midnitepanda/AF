// Every move of every fighter, each with a short example that plays it: for the showcase in the game (js/showcase.js) and for the yard (js/yard.js).
//
// LISTS[fighter] is a list of [title, moves], and a move is [buttons, name, what it does, example].
//   In buttons and texts, T is special, G light, H heavy, R block, J jump, W up, S down and D forward. say() turns them into the buttons of whoever reads them.
//   An example has keys: [from step, to step, buttons], len: how long it runs, and gap: how far away the other fighter stands (negative: behind).
//   It can also have them: what the other one presses, foe: who that is, at: where our fighter starts, and set: what is different about our fighter at the start.
// A new fighter needs a list here. tests/moves.test.js says which moves are missing.
(function (root) {
  'use strict';
  const { IN, ONE, ENERGY, FIGHTERS, create } = typeof module !== 'undefined' ? require('./sim.js') : root.Sim;
  const { LEFT: L, RIGHT: R, DOWN: D, JUMP: J, LIGHT, HEAVY, ROLL, BLOCK, SPECIAL: S } = IN;
  const tap = (at, bits, long = 4) => [at, at + long, bits], hold = (at, long, bits = S) => [at, at + long, bits], throwIt = [tap(0, S)];

  // The attacks that work the same for everyone. A fighter gives each one a name, a text, and what is different about the example.
  const GROUND = [
    ['G G G', { gap: 34, keys: [tap(0, LIGHT), tap(11, LIGHT), tap(23, LIGHT)], len: 75 }],
    ['D + G', { gap: 50, keys: [tap(0, R | LIGHT)], len: 60 }],
    ['W + G', { gap: 18, keys: [tap(0, J | LIGHT)], len: 70 }],
    ['S + G', { gap: 30, keys: [tap(0, D | LIGHT)], len: 70 }],
    ['H', { gap: 32, keys: [tap(0, HEAVY)], len: 80 }],
    ['D + H', { gap: 52, keys: [tap(0, R | HEAVY)], len: 90 }],
    ['W + H', { gap: 18, keys: [tap(0, J | HEAVY)], len: 90 }],
    ['S + H', { gap: 30, keys: [tap(0, D | HEAVY)], len: 90 }],
    ['S, D + H', { gap: 60, keys: [[0, 3, D], [3, 10, R], tap(6, R | HEAVY)], len: 90 }],
    ['R + G', { gap: 26, keys: [tap(0, BLOCK | LIGHT)], len: 90 }],
  ];
  const AIR = [
    ['G', { gap: 22, keys: [[0, 5, J], tap(8, LIGHT)], len: 70 }],
    ['D + G', { gap: 50, keys: [[0, 4, J], [4, 18, R], tap(8, R | LIGHT)], len: 70 }],
    ['Back + G', { gap: -14, keys: [[0, 4, J], [0, 10, R], tap(10, L | LIGHT)], len: 80 }],
    ['W + G', { gap: 14, them: [[0, 12, J]], keys: [[4, 9, J], tap(12, J | LIGHT)], len: 70 }],
    ['S + G', { gap: 60, keys: [[0, 12, J | R], [12, 24, R], tap(26, D | LIGHT, 8)], len: 90 }],
    ['H', { gap: 26, keys: [[0, 5, J], tap(8, HEAVY)], len: 80 }],
    ['D + H', { gap: 46, keys: [[0, 6, J], [6, 20, R], tap(8, R | HEAVY)], len: 90 }],
    ['W + H', { gap: 14, them: [[0, 12, J]], keys: [[4, 9, J], tap(12, J | HEAVY)], len: 80 }],
    ['S + H', { gap: 44, keys: [[0, 12, J | R], [12, 20, R], tap(19, D | HEAVY)], len: 100 }],
  ];
  const named = (basic, own) => own.map(([name, text, more], n) => [basic[n][0], name, text, { ...basic[n][1], ...more }]);
  const attacks = (ground, air) => [['Attacks on the ground', named(GROUND, ground)], ['Attacks in the air', named(AIR, air)]];

  const LISTS = {};
  LISTS.wiggles = [
    ['Specials', [
      ['T', 'Fetch', 'Throws the shield. It hangs there, turning. Tap again and it flies back, bringing them along.', { gap: 74, keys: [...throwIt, tap(75, S, 3)], len: 150 }],
      ['T, then hold T', 'Go get it', 'He leaps to the shield himself, sword in his teeth, through whoever is in between.', { gap: 74, keys: [...throwIt, tap(75, S, 20)], len: 150 }],
      ['D + T', 'Zoomies', 'Sprints on all fours. Press the other way to skid around, up to twice.', { gap: 70, keys: [[0, 24, R], tap(1, S), [34, 60, L], [68, 90, R]], len: 140 }],
      ['D + T, then J', 'Flying bite', 'Jump out of the zoomies: he clamps on and slams them down. Also works in the air.', { gap: 110, keys: [[0, 20, R], tap(1, S), tap(18, J)], len: 100 }],
      ['W + T', 'Rising fang', 'Spins upward behind his sword.', { gap: 26, keys: [tap(0, J | S)], len: 90 }],
      ['T, then W + T', 'Shield kick', 'Rising fang near the shield: he kicks off it, goes higher, and spikes it down at them.', { gap: 130, keys: [...throwIt, [28, 80, R], tap(84, J | S)], len: 170 }],
      ['S + T', 'Dig', 'Goes under. Steer with left and right, press T to burst out.', { gap: 90, keys: [tap(0, D | S), [14, 32, R], tap(33, S)], len: 110 }],
      ['S + T in the air', 'Nosedive', 'Dives nose first, straight through the floor.', { gap: 60, keys: [[0, 14, J], tap(24, D | S), [48, 64, R], tap(66, S)], len: 130 }],
      ['R + T', 'Howl', 'Pushes them away and breaks shots and traps.', { gap: 34, keys: [tap(0, BLOCK | S)], len: 90 }],
      ['T, then R + T', 'Howl and bell', 'The shield rings along, wherever it is.', { gap: 130, keys: [...throwIt, tap(60, BLOCK | S)], len: 140 }],
      ['H + T', 'Full moon', 'His super. The wolf is faster, stronger, and T is a pounce.', { gap: 70, keys: [tap(0, HEAVY | S), tap(92, S), tap(136, LIGHT), tap(148, LIGHT), tap(160, LIGHT), tap(176, HEAVY | R), tap(224, BLOCK | S)], len: 300 }],
    ]],
    ['Attacks on the ground', [
      ['G G G', 'Lights', 'Cut down, cut up, then the shield in the teeth.', { gap: 34, keys: [tap(0, LIGHT), tap(11, LIGHT), tap(23, LIGHT)], len: 75 }],
      ['D + G', 'Lunge', 'Everything behind the point.', { gap: 50, keys: [tap(0, R | LIGHT)], len: 60 }],
      ['W + G', 'Rainbow cut', 'Starts a juggle.', { gap: 18, keys: [tap(0, J | LIGHT)], len: 70 }],
      ['S + G', 'Spin and sweep', 'Turns his back and takes their legs.', { gap: 32, keys: [tap(0, D | LIGHT)], len: 70 }],
      ['H', 'Skyward cut', 'Hold it to charge.', { gap: 32, keys: [tap(0, HEAVY)], len: 80 }],
      ['D + H', 'Full turn', 'All the way around, blade last.', { gap: 50, keys: [tap(0, R | HEAVY)], len: 90 }],
      ['W + H', 'Shield up', 'A battering ram straight overhead.', { gap: 18, keys: [tap(0, J | HEAVY)], len: 90 }],
      ['S + H', 'Plant the sword', 'Hits on both sides.', { gap: 30, keys: [tap(0, D | HEAVY)], len: 90 }],
      ['S, D + H', 'Shield charge', 'His big move: head down, all of him behind it.', { gap: 60, keys: [[0, 3, D], [3, 10, R], tap(6, R | HEAVY)], len: 90 }],
      ['R + G', 'Chew toy', 'Grabs them with his teeth, shakes them and lets go.', { gap: 26, keys: [tap(0, BLOCK | LIGHT)], len: 90 }],
    ]],
    ['Attacks in the air', [
      ['G', 'Shake dry', 'You know the one.', { gap: 22, keys: [[0, 5, J], tap(8, LIGHT)], len: 70 }],
      ['D + G', 'Flying cut', '', { gap: 46, keys: [[0, 6, J], [6, 20, R], tap(10, R | LIGHT)], len: 70 }],
      ['Back + G', 'Back legs', 'Kicks out behind him.', { gap: -20, keys: [[0, 4, J], [0, 10, R], tap(10, L | LIGHT)], len: 80 }],
      ['W + G', 'Snap', 'Sword in his teeth, straight up.', { gap: 14, them: [[0, 12, J]], keys: [[4, 9, J], tap(12, J | LIGHT)], len: 70 }],
      ['S + G', 'Dig on their head', '', { gap: 60, keys: [[0, 12, J | R], [12, 24, R], tap(26, D | LIGHT, 8)], len: 90 }],
      ['H', 'Cartwheel', 'Sword and shield, all the way around.', { gap: 26, keys: [[0, 5, J], tap(8, HEAVY)], len: 80 }],
      ['D + H', 'Big chop', 'Sticks them to a wall.', { gap: 46, keys: [[0, 6, J], [6, 20, R], tap(8, R | HEAVY)], len: 90 }],
      ['W + H', 'Corkscrew', '', { gap: 16, keys: [[0, 6, J], tap(10, J | HEAVY)], len: 80 }],
      ['S + H', 'Pogo', 'Rides the sword down and plants them in the floor.', { gap: 44, keys: [[0, 12, J | R], [12, 20, R], tap(19, D | HEAVY)], len: 100 }],
    ]],
    ['Combos', [
      ['', 'Fetch, bring them back, launch', '', { gap: 60, keys: [...throwIt, tap(75, S, 3), tap(96, J | LIGHT), tap(106, J), tap(112, LIGHT), tap(126, J | HEAVY)], len: 190 }],
      ['', 'Cut, sweep, zoomies', '', { gap: 34, keys: [tap(0, LIGHT), tap(11, D | LIGHT), tap(20, R | S), [21, 40, R]], len: 110 }],
      ['', 'Block, parry, move', 'Just his stances.', { gap: 110, keys: [[0, 40, BLOCK], [50, 90, R], tap(92, ROLL), [120, 150, L], tap(152, L, 3), tap(158, L, 3)], len: 190 }],
    ]],
  ];
  LISTS.bogwick = [
    ['Specials', [
      ['T', 'Tongue', 'Yanks them to him. Hold W or S to aim up or down.', { gap: 100, keys: [tap(0, S), tap(27, J | LIGHT)], len: 90 }],
      ['Hold T', 'Special delivery', 'Hold it and he goes to them, feet first.', { gap: 110, keys: [hold(0, 24)], len: 90 }],
      ['T, then W', 'Swing', 'Grab a platform and hold on. Let go to fly off, or jump, or attack.', { at: 150, gap: 96, keys: [hold(0, 76), [3, 20, J], [22, 46, R], [46, 76, L]], len: 120 }],
      ['T on a shot', 'Tongue snack', 'The tongue eats shots and traps too.', { foe: 'narendra', gap: 150, keys: [tap(8, S), tap(60, BLOCK | S)], them: [tap(0, S)], len: 120 }],
      ['D + T', 'Belly slide', 'Leaves slime behind. Run on it and you slip.', { gap: 70, keys: [tap(0, R | S)], them: [[70, 190, L]], len: 200 }],
      ['D + T, then J', 'Slide and leap', 'Jump keeps all that speed.', { gap: 120, keys: [tap(0, R | S), tap(24, J), [28, 50, R], tap(40, R | LIGHT)], len: 90 }],
      ['W + T', 'Cannonball', 'Up, puff, drop.', { gap: 20, keys: [tap(0, J | S)], len: 90 }],
      ['Hold W + T', 'Big cannonball', 'The longer, the bigger. Steer with left and right.', { gap: 60, keys: [hold(0, 80, J | S), [10, 40, R]], len: 130 }],
      ['S + T', 'Lily pad', 'He bounces on it. It sinks under everyone else.', { gap: 130, keys: [tap(0, D | S), [22, 34, J], [22, 36, R]], len: 130 }],
      ['S + T in the air', 'Step in the air', 'Opens right under his feet.', { gap: 90, keys: [[0, 12, J], tap(26, D | S)], len: 100 }],
      ['S + T, then W + T', 'Double cannonball', 'Land on the pad and he goes back up, for a bigger one.', { gap: 40, keys: [tap(0, D | S), [16, 40, R], tap(42, J | S)], len: 160 }],
      ['R + T', 'Gulp', 'Swallows the shot. Again: spits it back, bigger.', { foe: 'narendra', gap: 170, keys: [hold(12, 18, BLOCK | S), tap(62, BLOCK | S)], them: [tap(0, S)], len: 120 }],
      ['Hold R + T', 'Mouthful of water', 'Nothing to eat? Then he drinks.', { gap: 110, keys: [hold(0, 40, BLOCK | S), tap(62, BLOCK | S)], len: 110 }],
      ['H + T', 'The flood', 'His super. He swims (hold J to go up), everyone else wades.', { gap: 90, keys: [tap(0, HEAVY | S), [80, 130, J | R], [130, 170, R], tap(180, S), [230, 300, L | J], tap(320, J | S)], them: [[100, 420, L]], len: 470 }],
    ]],
    ['Attacks on the ground', [
      ['G G G', 'Lights', 'Staff down, staff up, then a palm full of water.', { gap: 34, keys: [tap(0, LIGHT), tap(11, LIGHT), tap(23, LIGHT)], len: 75 }],
      ['D + G', 'Tongue whip', 'Leans back, and there it is.', { gap: 62, keys: [tap(0, R | LIGHT)], len: 60 }],
      ['W + G', 'Hook', 'Under the chin. Starts a juggle.', { gap: 18, keys: [tap(0, J | LIGHT)], len: 70 }],
      ['S + G', 'Long leg', 'All the way around, low.', { gap: 32, keys: [tap(0, D | LIGHT)], len: 70 }],
      ['H', 'Frog punch', 'From a deep squat. Hold it to charge.', { gap: 32, keys: [tap(0, HEAVY)], len: 80 }],
      ['D + H', 'Double kick', 'Hangs on his staff and swings both legs through.', { gap: 54, keys: [tap(0, R | HEAVY)], len: 90 }],
      ['W + H', 'Spout', 'Water straight up.', { gap: 18, keys: [tap(0, J | HEAVY)], len: 90 }],
      ['S + H', 'Plant the staff', 'Hits on both sides.', { gap: 30, keys: [tap(0, D | HEAVY)], len: 90 }],
      ['S, D + H', 'Leap frog', 'His big move: all legs.', { gap: 64, keys: [[0, 3, D], [3, 10, R], tap(6, R | HEAVY)], len: 90 }],
      ['R + G', 'Swing and spit', 'Tongue around them, around he goes, and off they fly.', { gap: 26, keys: [tap(0, BLOCK | LIGHT)], len: 90 }],
    ]],
    ['Attacks in the air', [
      ['G', 'Whirl', '', { gap: 22, keys: [[0, 5, J], tap(8, LIGHT)], len: 70 }],
      ['D + G', 'Long kick', '', { gap: 60, keys: [[0, 4, J], [4, 18, R], tap(8, R | LIGHT)], len: 80 }],
      ['Back + G', 'Kick off', 'Both legs, straight back.', { gap: -18, keys: [[0, 4, J], [0, 10, R], tap(10, L | LIGHT)], len: 80 }],
      ['W + G', 'Staff twirl', 'Over his hat.', { gap: 14, them: [[0, 12, J]], keys: [[4, 9, J], tap(12, J | LIGHT)], len: 70 }],
      ['S + G', 'Hop on their head', 'And off again.', { gap: 60, keys: [[0, 12, J | R], [12, 26, R], tap(30, D | LIGHT, 8)], len: 100 }],
      ['H', 'Water wheel', '', { gap: 26, keys: [[0, 5, J], tap(8, HEAVY)], len: 80 }],
      ['D + H', 'Dropkick', 'Sticks them to a wall.', { gap: 46, keys: [[0, 6, J], [6, 20, R], tap(8, R | HEAVY)], len: 90 }],
      ['W + H', 'Backflip', 'Heels first.', { gap: 14, them: [[0, 12, J]], keys: [[4, 9, J], tap(12, J | HEAVY)], len: 80 }],
      ['S + H', 'Stake', 'Down on the end of his staff. Plants them in the floor.', { gap: 50, keys: [[0, 12, J | R], [12, 24, R], tap(24, D | HEAVY)], len: 110 }],
    ]],
    ['Combos', [
      ['', 'Tongue, hook, juggle, dropkick', '', { gap: 100, keys: [tap(0, S), tap(27, J | LIGHT), tap(38, J), tap(43, LIGHT), tap(56, R | HEAVY)], len: 130 }],
      ['', 'Knock them onto a pad', 'They bounce, and he is waiting.', { gap: 20, keys: [tap(0, D | S), tap(25, HEAVY), tap(74, J | LIGHT)], len: 150 }],
      ['', 'Block, roll, hop about', 'Just how he moves.', { gap: 150, keys: [[0, 40, BLOCK], [50, 100, R], tap(102, ROLL), [130, 160, L], tap(162, L, 3), tap(168, L, 3), [190, 210, J], tap(222, J)], len: 280 }],
    ]],
  ];
  LISTS.fox = [
    ['Without a mask', [
      ['D + T, three times', 'Fan dance', 'A dash with both fans, then two more, each one your way.', { gap: 70, keys: [tap(0, R | S), tap(8, S), tap(22, S)], len: 90 }],
      ['W + T', 'Tail flip', 'Three tails, twice around.', { gap: 24, keys: [tap(0, J | S)], len: 80 }],
      ['S + T', 'Foxfire', 'Three flames circle you, then fly at them.', { gap: 120, keys: [tap(0, D | S)], len: 170 }],
      ['R + T', 'Pickpocket', 'Takes their energy, and their specials rest longer.', { gap: 46, keys: [tap(0, BLOCK | S)], len: 80 }],
      ['T', 'Change masks', 'Puts on the next mask and throws the old one. It comes back.', { gap: 120, keys: [tap(0, S)], len: 110 }],
      ['H + T', 'Masquerade', 'The super. All three at once.', { gap: 90, keys: [tap(0, HEAVY | S)], len: 190 }],
    ]],
    ['In the Oni mask', [
      ['T, then D + T', 'Oni charge', 'Sticks them to a wall.', { gap: 150, keys: [tap(0, S), tap(40, R | S)], len: 130 }],
      ['T, then W + T', 'Uproot', 'Rips them out of the ground.', { gap: 34, keys: [tap(0, S), tap(60, J | S)], len: 130 }],
      ['T, then S + T', 'Oni stomp', 'Sets the floor on fire on both sides.', { gap: 60, keys: [tap(0, S), tap(60, D | S)], len: 140 }],
    ]],
    ['In the Ghost mask', [
      ['T T, then D + T', 'Ghost walk', 'Right through them. They feel it later.', { gap: 70, keys: [tap(0, S), tap(84, S), tap(120, R | S)], len: 210 }],
      ['T T, then W + T', 'Ghost rise', 'Gone, and back above them.', { gap: 40, keys: [tap(0, S), tap(84, S), tap(120, J | S)], len: 190 }],
      ['T T, then S + T', 'Behind you', 'Sinks away and comes up behind them.', { gap: 140, keys: [tap(0, S), tap(84, S), tap(120, D | S)], len: 200 }],
    ]],
  ];
  LISTS.crow = [
    ['Specials', [
      ['T', 'Letter', 'Sticks to them, opens after 2 seconds and repeats the last hit you landed.', { gap: 110, keys: [tap(0, S)], len: 180 }],
      ['T, a hit, then T', 'Read it now', 'Opens the letter early, for less.', { gap: 36, keys: [tap(0, S), tap(40, HEAVY), tap(90, S)], len: 140 }],
      ['D + T', 'Murder of crows', 'Bursts into birds and flies where you hold.', { gap: 60, keys: [tap(0, R | S), [1, 26, R]], len: 80 }],
      ['Hold W + T', 'Airmail', 'Two crows carry you. Let go to come down feet first.', { gap: 90, keys: [hold(0, 30, J | S), [14, 30, R]], len: 110 }],
      ['S + T', 'Appointment', 'A giant quill lands there a little later.', { gap: 34, keys: [tap(0, D | S)], len: 130 }],
      ['R + T, then a hit', 'Postpone', 'The hit waits. Land one of your own and they pay for it.', { gap: 34, keys: [tap(0, BLOCK | S), tap(70, LIGHT), tap(90, LIGHT)], them: [tap(4, HEAVY)], len: 150 }],
      ['H + T', 'Final notice', 'The super. The whole mail at once.', { gap: 100, keys: [tap(0, HEAVY | S)], len: 200 }],
    ]],
  ];
  LISTS.tribbles = [
    ['Specials', [
      ['T', 'Knock it off', 'Puts something in the air. Always in this order: vase, cactus, fishbowl, anvil. T again and a giant paw knocks it at them.', { gap: 110, keys: [tap(0, S), tap(34, S)], len: 90 }],
      ['T, T, then a direction', 'The cactus', 'A direction right after the second T aims it. The cactus lands on its feet and stays there.', { gap: 120, set: { item: 1 }, keys: [tap(0, S), tap(36, S), hold(37, 14, D)], them: [[60, 150, L]], len: 170 }],
      ['T, then T', 'The fishbowl', 'Soaks them, so they are slow for a while.', { gap: 110, set: { item: 2 }, keys: [tap(0, S), tap(34, S)], them: [[60, 150, L]], len: 150 }],
      ['T, T, then S', 'The anvil', 'Breaks a block. Get above them first.', { gap: 30, set: { item: 3 }, keys: [[0, 50, J], tap(16, S), tap(52, S), [53, 68, D]], len: 120 }],
      ['Hold D + T', 'Laser pointer', 'Steer the red dot with the arrows. Let go, and he can not help himself.', { gap: 130, keys: [hold(0, 34), [0, 30, R]], len: 100 }],
      ['Hold D + T, then W', 'Laser pointer, up', 'The dot goes anywhere.', { gap: 60, them: [[4, 30, J]], keys: [hold(0, 8, R | S), hold(8, 9, J | S)], len: 90 }],
      ['W + T', 'Spooked', 'Straight up with all his hair on end. Nothing hits him at first.', { gap: 24, keys: [tap(0, J | S)], len: 80 }],
      ['Hold S + T', 'Cat nap', 'Heals a little. Let go and his dream floats after them. Get caught, and you sleep until someone hits you.', { gap: 100, keys: [hold(0, 64, D | S), [112, 150, R], tap(152, J | HEAVY)], len: 210 }],
      ['R + T, twice', 'If I fits', 'A box here, a box there. Next to one of them, R + T again: in here, out there.', { gap: 50, keys: [tap(0, BLOCK | S), [24, 66, R], tap(96, BLOCK | S), tap(130, BLOCK | S)], len: 200 }],
      ['Two boxes and a shot', 'Return to sender', 'What flies into one box comes out of the other, at them.', { foe: 'narendra', gap: 190, keys: [tap(0, BLOCK | S), [24, 40, L], [40, 44, R], tap(96, BLOCK | S)], them: [tap(134, S)], len: 220 }],
      ['H + T', 'Nine lives', 'His super. He wakes up.', { gap: 90, keys: [tap(0, HEAVY | S)], len: 170 }],
    ]],
    ['Getting around', [
      ['Hold J in the air', 'Stay up here', 'Floats at exactly that height. The little stars show how long he can.', { gap: 170, keys: [[0, 100, J], [20, 60, R], [60, 95, L]], len: 150 }],
      ['', 'Drift, roll, dash, block', 'The cushion does the walking.', { gap: 190, keys: [[0, 40, R], [40, 80, L], tap(86, ROLL), tap(124, R, 3), tap(130, R, 3), [160, 200, BLOCK]], len: 215 }],
    ]],
    ['Attacks on the ground', [
      ['G G G', 'Bap bap bap', 'Quicker than anyone.', { gap: 30, keys: [tap(0, LIGHT), tap(9, LIGHT), tap(19, LIGHT)], len: 75 }],
      ['D + G', 'Tail', 'Turns his back on them.', { gap: 46, keys: [tap(0, R | LIGHT)], len: 60 }],
      ['W + G', 'Reach', 'Both paws up. Starts a juggle.', { gap: 16, keys: [tap(0, J | LIGHT)], len: 70 }],
      ['S + G', 'Trip', 'The tail again, under their feet.', { gap: 30, keys: [tap(0, D | LIGHT)], len: 70 }],
      ['H', 'Scoop', 'He moves a paw in his sleep, and a much bigger one does the same.', { gap: 36, keys: [tap(0, HEAVY)], len: 80 }],
      ['D + H', 'Swipe', 'Claws out.', { gap: 64, keys: [tap(0, R | HEAVY)], len: 90 }],
      ['W + H', 'High five', '', { gap: 16, keys: [tap(0, J | HEAVY)], len: 90 }],
      ['S + H', 'Making biscuits', 'One paw, two paws, from above.', { gap: 32, keys: [tap(0, D | HEAVY)], len: 90 }],
      ['S, D + H', 'Cushion surf', 'His big move. Stands up for once.', { gap: 64, keys: [[0, 3, D], [3, 10, R], tap(6, R | HEAVY)], len: 90 }],
      ['R + G', 'Belly rub', 'It was a trap.', { gap: 24, keys: [tap(0, BLOCK | LIGHT)], len: 90 }],
    ]],
    ['Attacks in the air', [
      ['G', 'Spin', '', { gap: 22, keys: [[0, 5, J], tap(8, LIGHT)], len: 70 }],
      ['D + G', 'Long bap', '', { gap: 44, keys: [[0, 6, J], [6, 20, R], tap(10, R | LIGHT)], len: 70 }],
      ['Back + G', 'Bunny kick', '', { gap: -34, keys: [[0, 4, J], [0, 10, R], tap(10, L | LIGHT)], len: 80 }],
      ['W + G', 'All four paws', '', { gap: 12, them: [[0, 12, J]], keys: [[4, 9, J], tap(12, J | LIGHT)], len: 70 }],
      ['S + G', 'Cushion bounce', 'Lands on their head, and off again.', { gap: 34, keys: [[0, 12, J | R], [12, 18, R], [20, 30, L], tap(32, D | LIGHT, 8)], len: 110 }],
      ['H', 'Tumble', '', { gap: 24, keys: [[0, 5, J], tap(8, HEAVY)], len: 80 }],
      ['D + H', 'Big swipe', 'Sticks them to a wall.', { gap: 54, keys: [[0, 6, J], [6, 20, R], tap(8, R | HEAVY)], len: 90 }],
      ['W + H', 'Big high five', '', { gap: 12, them: [[0, 12, J]], keys: [[4, 9, J], tap(12, J | HEAVY)], len: 80 }],
      ['S + H', 'Squash', 'A paw from the sky. Plants them in the floor.', { gap: 34, keys: [[0, 12, J | R], [12, 18, R], [20, 30, L], tap(26, D | HEAVY)], len: 110 }],
    ]],
    ['Combos', [
      ['', 'Sweet dreams, anvil', 'Asleep is a good time to drop something on them.', { gap: 70, set: { item: 3 }, keys: [hold(0, 64, D | S), tap(104, S), tap(140, S)], len: 200 }],
      ['', 'Reach, high five, swipe', '', { gap: 16, keys: [tap(0, J | LIGHT), tap(12, J | HEAVY), tap(44, J), tap(52, R | HEAVY)], len: 120 }],
    ]],
  ];
  LISTS.victor = [
    ['Specials', [
      ['T', 'Shadow clone', 'Leaves a clone that copies your lights and heavies.', { gap: 34, keys: [tap(0, S), tap(40, LIGHT), tap(51, LIGHT), tap(80, HEAVY)], len: 140 }],
      ['T, then T', 'Shadow swap', 'Trades places with the clone, at most twice a second.', { gap: 34, keys: [tap(0, S), [24, 64, L], tap(74, S), tap(90, HEAVY)], len: 150 }],
      ['D + T', 'Silent cut', 'Dashes through them. The cuts open a moment later.', { gap: 70, keys: [tap(0, R | S)], len: 80 }],
      ['D + T, then T T', 'Silent cut, three times', 'Press again to go back through them, twice.', { gap: 70, keys: [tap(0, R | S), tap(20, S), tap(46, S)], len: 130 }],
      ['W + T', 'Bamboo cyclone', 'Spins upward and drags them along.', { gap: 22, keys: [tap(0, J | S)], len: 90 }],
      ['S + T, then a hit', 'Still water', 'Let them hit you: a log takes it, and you strike from behind.', { gap: 34, keys: [tap(4, D | S)], them: [tap(0, HEAVY)], len: 100 }],
      ['S + T in the air', 'Meteor belly', 'Drops belly first and cracks the ground.', { gap: 20, keys: [[0, 14, J], tap(24, D | S)], len: 110 }],
      ['R + T', 'Tag kunai', 'Three knives that stick to anything, also to them.', { gap: 90, keys: [tap(0, BLOCK | S)], len: 100 }],
      ['R + T, twice', 'Detonate', 'Blows up every knife you threw.', { gap: 90, keys: [tap(0, BLOCK | S), tap(50, BLOCK | S)], len: 120 }],
      ['H + T', 'Hundred shadows', 'The super. Vanishes, cuts from every side and drops from the sky.', { gap: 90, keys: [tap(0, HEAVY | S)], len: 200 }],
    ]],
    ...attacks([
      ['Lights', 'Jab, a rising cut, then one from overhead.'],
      ['Thrust', 'Straight from the hip.'],
      ['Moon cut', 'A circle over his head. Starts a juggle.'],
      ['Leg sweep', 'The longest sweep there is.'],
      ['Uppercut', 'With the whole belly behind it. Hold it to charge.'],
      ['Quick draw', 'The sword comes from behind his back.'],
      ['Flash kick', 'Over backwards, foot first.'],
      ['Panda stomp', 'Both fists and the belly. Hits on both sides.'],
      ['Belly flop', 'His big move.'],
      ['Heave', 'Grabs with both arms and throws. Hold up, down or back to choose where.'],
    ], [
      ['Sword spin', ''],
      ['Flying kick', ''],
      ['Heel behind', 'Kicks whoever is behind him.'],
      ['Overhead cut', 'Keeps a juggle going.'],
      ['Stamp', 'One foot, then the other, and off again.'],
      ['Double spin', 'Two whole turns, sword and heel.'],
      ['Big chop', 'Sticks them to a wall.'],
      ['Corkscrew', 'Up behind the sword.'],
      ['Belly drop', 'Plants them in the floor.'],
    ]),
    ['Combos', [
      ['', 'Sweep, moon cut, jump, moon cut', '', { gap: 28, keys: [tap(0, D | LIGHT), tap(14, J | LIGHT), tap(30, J), tap(38, J | LIGHT)], len: 110 }],
    ]],
  ];
  LISTS.evenfall = [
    ['Specials', [
      ['Hold T', 'Moon orb', 'Fly it yourself with the arrows. Let go to blow it up.', { gap: 130, keys: [hold(0, 46), [11, 46, R]], len: 100 }],
      ['Hold T, any way', 'Moon orb, the long way', 'It goes wherever you steer it.', { gap: 110, keys: [hold(0, 78), [11, 30, J], [28, 62, R], [58, 78, D]], len: 130 }],
      ['D + T', 'Razor feathers', 'Five feathers stop in the air, then all dart at them.', { gap: 130, keys: [tap(0, R | S)], len: 110 }],
      ['W + T', 'Updraft', 'A tornado that lifts you and traps them.', { gap: 14, keys: [tap(0, J | S)], len: 140 }],
      ['S + T', 'Rune mine', 'Launches whoever touches it. You can have three.', { gap: 110, keys: [tap(0, D | S)], them: [[40, 110, L]], len: 150 }],
      ['S + T, then W + T', 'Mine and updraft', 'The tornado throws your mine up into the air, and it stays there.', { gap: 90, keys: [tap(0, D | S), tap(40, J | S)], len: 160 }],
      ['S + T, then hold T', 'Mine and moon orb', 'The orb takes the mine along. If it hits, both go off. Let go early and the mine stays there.', { gap: 110, keys: [tap(0, D | S), hold(40, 60), [52, 100, R]], len: 140 }],
      ['S + T, then D + T', 'Mine and feathers', 'Every feather that touches your mine becomes two.', { gap: 110, keys: [tap(0, D | S), tap(40, R | S)], len: 150 }],
      ['S + T in the air', 'Mine in the air', 'It stays right where you put it.', { gap: 34, keys: [[0, 12, J], tap(16, D | S), [40, 70, L]], them: [[60, 74, J]], len: 140 }],
      ['S + T, then R + T', 'Owl warp', 'Warps to the mine nearest them. It blows up, and so does the spot you left.', { gap: 50, keys: [tap(0, D | S), [24, 60, L], tap(80, BLOCK | S)], len: 140 }],
      ['R + T without a mine', 'Blink', 'A short hop the way you hold.', { gap: 40, keys: [[0, 12, R], tap(4, R | BLOCK | S), tap(30, HEAVY)], len: 90 }],
      ['H + T', 'Total nightfall', 'The super. Every mine goes off and moonbeams hunt them while you keep fighting.', { gap: 110, keys: [tap(0, HEAVY | S)], len: 260 }],
    ]],
    ...attacks([
      ['Lights', 'Near wing, far wing, then both.'],
      ['Moon blade', 'Lunges behind a blade of moonlight.'],
      ['Wing clap', 'Both wings overhead. Starts a juggle.'],
      ['Talon rake', 'Drops on her back and rakes.'],
      ['Scoop', 'From below. Hold it to charge.'],
      ['Long blade', 'Reaches very far.'],
      ['Scissors', 'Two blades close over her head.'],
      ['Wing beat', 'Both wings into the floor. Hits on both sides.'],
      ['Swoop', 'Her big move, talons out.'],
      ['Snatch', 'Grabs and throws. Hold up, down or back to choose where.'],
    ], [
      ['Pirouette', ''],
      ['Air blade', ''],
      ['Far wing', 'Hits whoever is behind her.'],
      ['Backflip', 'Talons first. Keeps a juggle going.'],
      ['Kneading', 'Talons on their head, and off again.'],
      ['Blade whirl', 'Both blades, all the way around.'],
      ['Twin blades', 'Sticks them to a wall.'],
      ['Rising blades', ''],
      ['Stoop', 'Folds up and drops beak first. Plants them in the floor.'],
    ]),
    ['Combos', [
      ['', 'Rake, wing clap, jump, backflip', '', { gap: 28, keys: [tap(0, D | LIGHT), tap(14, J | LIGHT), tap(30, J), tap(38, J | LIGHT)], len: 110 }],
    ]],
  ];
  LISTS.defeater = [
    ['Specials', [
      ['T', 'Dung ball', 'Throws the ball.', { gap: 120, keys: [tap(0, S)], len: 100 }],
      ['Hold T, then T', 'Bigger dung ball', 'Hold it and the ball grows. At full size it burns. Then throw it.', { gap: 120, keys: [hold(0, 56), tap(154, S)], len: 250 }],
      ['T without a ball', 'New dung ball', 'Digs up a new one.', { gap: 120, set: { ball: 0 }, keys: [tap(0, S), tap(60, S)], len: 150 }],
      ['D + T', 'Dung roller', 'Rides the ball over them.', { gap: 70, keys: [tap(0, R | S)], len: 110 }],
      ['D + T, then T', 'Kick it ahead', 'Special again sends the ball flying.', { gap: 150, keys: [tap(0, R | S), tap(20, S)], len: 100 }],
      ['D + T, then J', 'Jump off', 'The ball rolls on without you.', { gap: 150, keys: [tap(0, R | S), tap(22, J)], len: 110 }],
      ['D + T without a ball', 'Horn rush', 'Then it has to be the horn.', { gap: 70, set: { ball: 0 }, keys: [tap(0, R | S)], len: 90 }],
      ['W + T', 'Horn geyser', 'Launches them and tosses the ball up, so it lands on them later.', { gap: 28, keys: [tap(0, J | S)], len: 130 }],
      ['S + T', 'Quake', 'Rock spikes on both sides. The bigger the ball, the taller.', { gap: 50, keys: [tap(0, D | S)], len: 90 }],
      ['S + T in the air', 'Boulder crash', 'Comes down on the ball.', { gap: 40, keys: [[0, 14, J], tap(24, D | S)], len: 110 }],
      ['R + T', 'Jade shell', 'Soaks up hits, then blasts all of it back.', { gap: 34, keys: [tap(0, BLOCK | S)], them: [tap(4, LIGHT), tap(15, LIGHT)], len: 110 }],
      ['H + T', 'World roller', 'The super. A giant ball flattens the whole field.', { gap: 120, keys: [tap(0, HEAVY | S)], len: 200 }],
    ]],
    ...attacks([
      ['Lights', 'Claw jab, a backhand, then a hammer blow.'],
      ['Straight punch', 'With his whole weight behind it.', { gap: 46 }],
      ['Horn toss', 'Front to back. Starts a juggle.'],
      ['Floor rake', 'Takes their legs.'],
      ['Dig and heave', 'The horn goes in low. Hold it to charge.'],
      ['Ram', 'Head down.'],
      ['Horn rocket', 'Throws higher than anyone.'],
      ['Ground crack', 'Both claws. Hits on both sides.'],
      ['Horn charge', 'His big move.'],
      ['Suplex', 'Grabs and throws. Hold up, down or back to choose where.'],
    ], [
      ['Shell spin', ''],
      ['Haymaker', ''],
      ['Shell slam', 'Opens his shell on whoever is behind him.'],
      ['Horn flick', 'Keeps a juggle going.'],
      ['Two feet', 'Stamps on their head, and off again.', { gap: 54, keys: [[0, 12, J | R], [12, 19, R], tap(20, D | LIGHT, 8)] }],
      ['Claw and horn', 'All the way around.'],
      ['Double fist', 'Overhead and down. Sticks them to a wall.'],
      ['Shell launch', 'The shell snaps open and up he goes.'],
      ['Horn drop', 'Plants them in the floor.', { keys: [[0, 12, J | R], [12, 14, R], tap(14, D | HEAVY)] }],
    ]),
    ['Combos', [
      ['', 'Rake, horn toss, geyser', '', { gap: 28, keys: [tap(0, D | LIGHT), tap(14, J | LIGHT), tap(28, J | S)], len: 130 }],
    ]],
  ];
  LISTS.narendra = [
    ['Specials', [
      ['T', 'Ballista', 'A quick bolt. Costs 1 silk.', { gap: 140, keys: [tap(0, S)], len: 80 }],
      ['Hold T', 'Pinning shot', 'Fully charged, it pierces and pins them to the wall. Hold W or S to aim.', { gap: 130, keys: [hold(0, 44)], len: 130 }],
      ['D + T', 'Silk line', 'Reels them in.', { gap: 120, keys: [tap(0, R | S), tap(44, LIGHT)], len: 100 }],
      ['D + T at a wall', 'Silk swing', 'Pulls himself to a wall or a web.', { at: 180, gap: 130, keys: [tap(0, L | S)], len: 100 }],
      ['W + T', 'Silk lift', 'Spins up on a thread.', { gap: 20, keys: [tap(0, J | S)], len: 90 }],
      ['W + T, then T', 'Fang drill', 'Special again drills back down.', { gap: 20, keys: [tap(0, J | S), tap(18, S)], len: 120 }],
      ['S + T, then D + H', 'Web', 'On the ground or in the air. Slam them into it and it wraps them up. Costs 1 silk.', { gap: 26, keys: [tap(0, D | S), tap(26, R | HEAVY)], len: 150 }],
      ['S + T in the air', 'Web in the air', 'Touching one gives him his jumps back.', { gap: 170, keys: [[0, 12, J], tap(16, D | S), [30, 60, R], tap(44, J, 14)], len: 120 }],
      ['S + T, then D + T', 'Cocoon', 'Pull them through a web: the same thing.', { gap: 110, keys: [tap(0, D | S), tap(30, R | S)], len: 150 }],
      ['R + T', 'Ballista nest', 'A small ballista that shoots by itself. Costs 2 silk.', { gap: 150, keys: [tap(0, BLOCK | S)], len: 210 }],
      ['H + T', 'Royal ballista', 'The super. A beam across the whole field that pins them to the wall.', { gap: 130, keys: [tap(0, HEAVY | S)], len: 150 }],
    ]],
    ...attacks([
      ['Lights', 'One leg, another leg, then two like scythes.'],
      ['Long poke', 'The longest poke of all.'],
      ['Scythes', 'The legs close over his head. Starts a juggle.'],
      ['Hook', 'Along the floor. Drags them in.'],
      ['Heave', 'Both front legs under them. Hold it to charge.'],
      ['Lance', 'The ballista, held like one.'],
      ['Tower', 'Stands up on every leg and spears straight up.'],
      ['Eight stakes', 'Every leg into the ground. Hits on both sides.'],
      ['All legs', 'His big move.'],
      ['Toss', 'Grabs and throws. Hold up, down or back to choose where.'],
    ], [
      ['Pinwheel', ''],
      ['Four-leg kick', ''],
      ['Buck', 'Kicks out behind him like a horse.', { gap: -24 }],
      ['Sky kick', 'Turns over and kicks with all eight.'],
      ['Stitches', 'Leg after leg on their head, and off again.', { gap: 52 }],
      ['Double wheel', 'Legs and ballista, twice around.'],
      ['Living bolt', 'He is the arrow. Sticks them to a wall.'],
      ['Up and over', ''],
      ['Needle', 'Point first. Plants them in the floor.'],
    ]),
    ['Combos', [
      ['', 'Hook, scythes, silk lift, drill', '', { gap: 28, keys: [tap(0, D | LIGHT), tap(14, J | LIGHT), tap(28, J | S), tap(46, S)], len: 150 }],
    ]],
  ];
  LISTS.fox.push(...attacks([
    ['Lights', 'One fan, the other fan, then around once with both.', { gap: 28 }],
    ['Long step', 'Goes further than you think.'],
    ['Fan toss', 'Starts a juggle.'],
    ['Three tails', 'Across the floor, on both sides.', { gap: 26 }],
    ['Fan lift', 'From a crouch. Hold it to charge.'],
    ['Both fans', 'A long step and a wide swing.'],
    ['Sky fan', ''],
    ['Fans down', 'Hits on both sides.'],
    ['Whirlwind', 'Her big move. Fans and tails.'],
    ['Dance partner', 'Grabs and throws. Hold up, down or back to choose where.'],
  ], [
    ['Fan spin', ''],
    ['Fan slice', ''],
    ['Back kick', 'Hits whoever is behind her.'],
    ['Somersault kick', 'Keeps a juggle going.'],
    ['Tiptoe', 'On their head, and off again.'],
    ['Fan wheel', 'All the way around.'],
    ['Fan slam', 'Sticks them to a wall.'],
    ['Rising fan', ''],
    ['Dive', 'Plants them in the floor.'],
  ]));
  LISTS.crow.push(...attacks([
    ['Lights', 'Sign here, here, and here.'],
    ['Quill thrust', 'Best at the very tip.'],
    ['Flourish', 'Overhead. Starts a juggle.'],
    ['Coat sweep', 'The coat takes their legs.'],
    ['Upstroke', 'Hold it to charge.'],
    ['Long signature', 'Slow, and reaches very far.'],
    ['Exclamation mark', 'Straight up.'],
    ['Full circle', 'Quill and coat. Hits on both sides.'],
    ['Last word', 'His big move.'],
    ['Return to sender', 'Grabs and throws. Hold up, down or back to choose where.'],
  ], [
    ['Coat spin', ''],
    ['Quill jab', ''],
    ['Back claw', 'Hits whoever is behind him.', { gap: -16 }],
    ['Underline, overhead', 'Keeps a juggle going.'],
    ['Perch', 'On their head, and off again.'],
    ['Ink circle', 'All the way around.'],
    ['Cross it out', 'Sticks them to a wall.'],
    ['Upward stroke', ''],
    ['Stamp', 'Point first. Plants them in the floor.'],
  ]));

  // A fight for one example. rival: who stands there, when the example doesn't say.
  function scene(kind, demo = {}, rival = kind === 'victor' ? 'evenfall' : 'victor') {
    const s = create([kind, demo.foe || rival], { practice: true, seed: 1 }), [a, b] = s.players, { gap, at = 235 } = demo;
    a.energy = b.energy = ENERGY;
    if (gap) { a.x = at * ONE; b.x = (at + gap) * ONE; b.face = gap < 0 ? 1 : -1; }
    return Object.assign(a, demo.set), s;
  }
  // What both press at step t of an example
  const held = (keys = [], t) => keys.reduce((bits, [from, to, b]) => (t >= from && t < to ? bits | b : bits), 0);
  const START = -14; // an example begins a moment before step 0, so you see where both stand
  const press = (demo, t) => [held(demo.keys, t), held(demo.them, t)];
  // The buttons in a text, by the names name(what) gives them
  const LETTERS = { T: 'special', G: 'light', H: 'heavy', R: 'block', J: 'jump', W: 'up', S: 'down', D: 'right' };
  const say = (text, name) => text.replace(/\b[TGHRJWSD]\b/g, (c) => name(LETTERS[c]));

  const api = { LISTS, FIGHTERS: Object.keys(FIGHTERS).filter((k) => LISTS[k]), START, scene, press, say };
  if (typeof module !== 'undefined') module.exports = api; else root.Moves = api;
})(typeof self !== 'undefined' ? self : this);
