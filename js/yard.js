// The yard: a place to try a new fighter before he goes in the game. It runs the real rules and the real drawing.
(function () {
  'use strict';
  const { IN, FIGHTERS, ONE } = Sim, { LEFT: L, RIGHT: R, DOWN: D, JUMP: J, ROLL, LIGHT, HEAVY, BLOCK, SPECIAL: S } = IN;
  const KEYS = { KeyA: L, ArrowLeft: L, KeyD: R, ArrowRight: R, KeyW: J, ArrowUp: J, Space: J, KeyS: D, ArrowDown: D, KeyG: LIGHT, KeyH: HEAVY, KeyT: S, KeyR: BLOCK, KeyF: ROLL };
  // Every move, and the buttons that show it: [from step, to step, buttons]. gap: how far away the other fighter stands. them: what the other one presses.
  const tap = (at, bits, long = 4) => [at, at + long, bits], throwIt = [tap(0, S)];
  const LISTS = {};
  LISTS.wiggles = [
    ['Specials', [
      ['T', 'Fetch', 'Throws the shield. It hangs there, turning. Tap again and it flies back, bringing them along.', { gap: 74, keys: [...throwIt, tap(75, S, 3)], len: 150 }],
      ['T, then hold T', 'Go get it', 'He leaps to the shield himself, sword in his teeth, through whoever is in between.', { gap: 74, keys: [...throwIt, tap(75, S, 20)], len: 150 }],
      ['D + T', 'Zoomies', 'Sprints on all fours. Press the other way to skid around, up to twice.', { gap: 70, keys: [[0, 24, R], tap(1, S), [34, 60, L], [68, 90, R]], len: 140 }],
      ['D + T, then W', 'Flying bite', 'Jump out of the zoomies: he clamps on and slams them down. Also works in the air.', { gap: 110, keys: [[0, 20, R], tap(1, S), tap(18, J)], len: 100 }],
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
      ['Back + G', 'Back legs', 'Kicks out behind him.', { gap: -40, keys: [[0, 5, J], tap(10, L | LIGHT)], len: 80 }],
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
  const hold = (at, long, bits = S) => [at, at + long, bits];
  LISTS.bogwick = [
    ['Specials', [
      ['T', 'Tongue', 'Yanks them to him. Hold W or S to aim up or down.', { gap: 100, keys: [tap(0, S), tap(27, J | LIGHT)], len: 90 }],
      ['Hold T', 'Special delivery', 'Hold it and he goes to them, feet first.', { gap: 110, keys: [hold(0, 24)], len: 90 }],
      ['T, then W', 'Swing', 'Grab a platform and hold on. Let go to fly off, or jump, or attack.', { at: 150, gap: 96, keys: [hold(0, 76), [3, 20, J], [22, 46, R], [46, 76, L]], len: 120 }],
      ['T on a shot', 'Tongue snack', 'The tongue eats shots and traps too.', { foe: 'narendra', gap: 150, keys: [tap(8, S), tap(60, BLOCK | S)], them: [tap(0, S)], len: 120 }],
      ['D + T', 'Belly slide', 'Leaves slime behind. Run on it and you slip.', { gap: 70, keys: [tap(0, R | S)], them: [[70, 190, L]], len: 200 }],
      ['D + T, then W', 'Slide and leap', 'Jump keeps all that speed.', { gap: 170, keys: [tap(0, R | S), tap(24, J), [28, 50, R], tap(40, R | LIGHT)], len: 90 }],
      ['W + T', 'Cannonball', 'Up, puff, drop.', { gap: 20, keys: [tap(0, J | S)], len: 90 }],
      ['Hold W + T', 'Big cannonball', 'The longer, the bigger. Steer with left and right.', { gap: 60, keys: [hold(0, 80, J | S), [10, 40, R]], len: 130 }],
      ['S + T', 'Lily pad', 'He bounces on it. It sinks under everyone else.', { gap: 130, keys: [tap(0, D | S), [22, 34, J], [22, 36, R]], len: 130 }],
      ['S + T in the air', 'Step in the air', 'Opens right under his feet.', { gap: 90, keys: [[0, 12, J], tap(26, D | S)], len: 100 }],
      ['S + T, then W + T', 'Double cannonball', 'Land on the pad and he goes back up, for a bigger one.', { gap: 40, keys: [tap(0, D | S), [16, 40, R], tap(42, J | S)], len: 160 }],
      ['R + T', 'Gulp', 'Swallows the shot. Again: spits it back, bigger.', { foe: 'narendra', gap: 170, keys: [hold(12, 18, BLOCK | S), tap(62, BLOCK | S)], them: [tap(0, S)], len: 120 }],
      ['Hold R + T', 'Mouthful of water', 'Nothing to eat? Then he drinks.', { gap: 110, keys: [hold(0, 40, BLOCK | S), tap(62, BLOCK | S)], len: 110 }],
      ['H + T', 'The flood', 'His super. He swims (hold W to go up), everyone else wades.', { gap: 90, keys: [tap(0, HEAVY | S), [80, 130, J | R], [130, 170, R], tap(180, S), [230, 300, L | J], tap(320, J | S)], them: [[100, 420, L]], len: 470 }],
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
      ['D + G', 'Long kick', '', { gap: 60, keys: [[0, 8, J], [6, 24, R], tap(16, R | LIGHT)], len: 80 }],
      ['Back + G', 'Kick off', 'Both legs, straight back.', { gap: -40, keys: [[0, 5, J], tap(10, L | LIGHT)], len: 80 }],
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
      ['Hold W + T', 'Airmail', 'Two crows carry you. Let go to come down feet first.', { gap: 90, keys: [hold(0, 50, J | S), [14, 44, R]], len: 120 }],
      ['S + T', 'Appointment', 'A giant quill lands there a little later.', { gap: 34, keys: [tap(0, D | S)], len: 130 }],
      ['R + T, then a hit', 'Postpone', 'The hit waits. Land one of your own and they pay for it.', { gap: 34, keys: [tap(0, BLOCK | S), tap(70, LIGHT), tap(90, LIGHT)], them: [tap(4, HEAVY)], len: 150 }],
      ['H + T', 'Final notice', 'The super. The whole mail at once.', { gap: 100, keys: [tap(0, HEAVY | S)], len: 200 }],
    ]],
  ];
  LISTS.tribbles = [
    ['Specials', [
      ['T', 'Knock it off', 'Puts something in the air. Always in this order: vase, cactus, fishbowl, anvil. T again and a giant paw knocks it at them.', { gap: 110, keys: [tap(0, S), tap(34, S)], len: 90 }],
      ['T, T, then a direction', 'The cactus', 'A direction right after the second T aims it. The cactus lands on its feet and stays there.', { gap: 120, item: 1, keys: [tap(0, S), tap(36, S), hold(37, 14, D)], them: [[60, 150, L]], len: 170 }],
      ['T, then T', 'The fishbowl', 'Soaks them, so they are slow for a while.', { gap: 110, item: 2, keys: [tap(0, S), tap(34, S)], them: [[60, 150, L]], len: 150 }],
      ['T, T, then S', 'The anvil', 'Breaks a block. Get above them first.', { gap: 30, item: 3, keys: [[0, 50, J], tap(16, S), tap(52, S), [53, 68, D]], len: 120 }],
      ['Hold D + T', 'Laser pointer', 'Steer the red dot with the arrows. Let go, and he can not help himself.', { gap: 130, keys: [hold(0, 34), [0, 30, R]], len: 100 }],
      ['Hold D + T, then W', 'Laser pointer, up', 'The dot goes anywhere.', { gap: 60, them: [[4, 30, J]], keys: [hold(0, 8, R | S), hold(8, 9, J | S)], len: 90 }],
      ['W + T', 'Spooked', 'Straight up with all his hair on end. Nothing hits him at first.', { gap: 24, keys: [tap(0, J | S)], len: 80 }],
      ['Hold S + T', 'Cat nap', 'Heals a little. Let go and his dream floats after them. Get caught, and you sleep until someone hits you.', { gap: 100, keys: [hold(0, 64, D | S), [112, 150, R], tap(152, J | HEAVY)], len: 210 }],
      ['R + T, twice', 'If I fits', 'A box here, a box there. Next to one of them, R + T again: in here, out there.', { gap: 130, keys: [tap(0, BLOCK | S), [24, 66, R], tap(96, BLOCK | S), tap(130, BLOCK | S)], len: 200 }],
      ['Two boxes and a shot', 'Return to sender', 'What flies into one box comes out of the other, at them.', { foe: 'narendra', gap: 190, keys: [tap(0, BLOCK | S), [24, 40, L], [40, 44, R], tap(96, BLOCK | S)], them: [tap(134, S)], len: 220 }],
      ['H + T', 'Nine lives', 'His super. He wakes up.', { gap: 90, keys: [tap(0, HEAVY | S)], len: 170 }],
    ]],
    ['Getting around', [
      ['Hold W in the air', 'Stay up here', 'Floats at exactly that height. The little stars show how long he can.', { gap: 170, keys: [[0, 100, J], [20, 60, R], [60, 95, L]], len: 150 }],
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
      ['Back + G', 'Bunny kick', '', { gap: -34, keys: [[0, 5, J], tap(10, L | LIGHT)], len: 80 }],
      ['W + G', 'All four paws', '', { gap: 12, them: [[0, 12, J]], keys: [[4, 9, J], tap(12, J | LIGHT)], len: 70 }],
      ['S + G', 'Cushion bounce', 'Lands on their head, and off again.', { gap: 34, keys: [[0, 12, J | R], [12, 18, R], [20, 30, L], tap(32, D | LIGHT, 8)], len: 110 }],
      ['H', 'Tumble', '', { gap: 24, keys: [[0, 5, J], tap(8, HEAVY)], len: 80 }],
      ['D + H', 'Big swipe', 'Sticks them to a wall.', { gap: 54, keys: [[0, 6, J], [6, 20, R], tap(8, R | HEAVY)], len: 90 }],
      ['W + H', 'Big high five', '', { gap: 12, them: [[0, 12, J]], keys: [[4, 9, J], tap(12, J | HEAVY)], len: 80 }],
      ['S + H', 'Squash', 'A paw from the sky. Plants them in the floor.', { gap: 34, keys: [[0, 12, J | R], [12, 18, R], [20, 30, L], tap(26, D | HEAVY)], len: 110 }],
    ]],
    ['Combos', [
      ['', 'Sweet dreams, anvil', 'Asleep is a good time to drop something on them.', { gap: 70, item: 3, keys: [hold(0, 64, D | S), tap(104, S), tap(140, S)], len: 200 }],
      ['', 'Reach, high five, swipe', '', { gap: 16, keys: [tap(0, J | LIGHT), tap(12, J | HEAVY), tap(44, J), tap(52, R | HEAVY)], len: 120 }],
    ]],
  ];
  const DUMMY = [
    ['stand', 'Stand still', () => 0],
    ['block', 'Block', (s, to) => BLOCK | to],
    ['jump', 'Jump', (s) => (s.frame % 70 < 14 ? J : 0)],
    ['attack', 'Attack', (s, to, gap) => { if (gap > 46) return to; const n = Math.floor(s.frame / 60) % 8; return s.frame % 60 ? 0 : (n % 4 === 3 ? HEAVY : LIGHT) | [0, to, D | to, 0, J | to, 0, to, to][n]; }],
    ['special', 'Use specials', (s, to) => { const n = Math.floor(s.frame / 95), at = s.frame % 95; if (at === 0) return n % 8 === 7 ? S | HEAVY | to : S | [to, D | to, J | to, BLOCK, 0][n % 5]; return at === 1 || at > 40 ? 0 : n % 5 === 4 && at < 30 ? S : 0; }],
  ];

  const $ = (id) => document.getElementById(id), make = (tag, text) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; return e; };
  const held = new Set(), tapped = new Set();
  let me = LISTS[location.hash.slice(1).split('-')[0]] ? location.hash.slice(1).split('-')[0] : 'tribbles', SHOW = LISTS[me];
  let state, prev, view, pace = 1, foe = 'victor', dummy = 0, skin = 0, show = null, at = 0, free = false;

  function reset(demo) {
    state = Sim.create([me, demo && demo.foe || foe], { practice: true, seed: 1 });
    const [a, b] = state.players;
    a.energy = b.energy = Sim.ENERGY;
    if (demo) { const { gap, at: from = 235 } = demo; a.x = from * ONE; b.x = (from + gap) * ONE; b.face = gap < 0 ? 1 : -1; a.item = demo.item || 0; }
    prev = structuredClone(state);
    if (view) { view.clear(); view.wear([skin, 0], ['', '']); }
  }
  function watch(demo, button) {
    show = demo; at = -14; held.clear(); reset(demo);
    document.querySelectorAll('#moves button').forEach((b) => b.setAttribute('aria-pressed', b === button));
    $('told').hidden = false; $('told').textContent = [button.dataset.name, button.dataset.keys].filter(Boolean).join(': ');
  }
  function stop() { show = null; $('told').hidden = true; document.querySelectorAll('#moves button').forEach((b) => b.setAttribute('aria-pressed', false)); }
  function inputs() {
    let mine = 0, theirs = 0;
    if (show) {
      for (const [from, to, bits] of show.keys) if (at >= from && at < to) mine |= bits;
      for (const [from, to, bits] of show.them || []) if (at >= from && at < to) theirs |= bits;
      if (++at > show.len) stop();
    } else {
      for (const k of [...held, ...tapped]) mine |= KEYS[k] || 0;
      const [a, b] = state.players, away = (a.x - b.x) / ONE;
      theirs = DUMMY[dummy][2](state, away < 0 ? L : R, Math.abs(away));
    }
    tapped.clear();
    return [mine, theirs];
  }
  function choices(box, list, first, pick) {
    list.forEach(([id, label]) => {
      const b = make('button', label); b.type = 'button'; b.setAttribute('aria-pressed', id === first);
      b.addEventListener('click', () => { [...box.children].forEach((o) => o.setAttribute('aria-pressed', o === b)); b.blur(); pick(id); });
      box.append(b);
    });
  }

  // Everything on the page that belongs to one fighter
  function meet() {
    stop(); $('moves').textContent = ''; $('skin').textContent = ''; skin = 0;
    for (const [title, list] of SHOW) {
      $('moves').append(make('h2', title));
      for (const [keys, name, text, demo] of list) {
        const b = make('button'); b.type = 'button'; b.dataset.name = name; b.dataset.keys = keys; b.setAttribute('aria-pressed', false);
        b.append(make('i', keys), make('b', name), make('span', text));
        b.addEventListener('click', () => { b.blur(); watch(demo, b); });
        $('moves').append(b);
      }
    }
    choices($('skin'), Skins.SKINS[me].map((s, n) => [n, s.name]), 0, (n) => { skin = n; if (view) view.wear([skin, 0], ['', '']); });
  }
  meet();
  choices($('who'), Object.keys(LISTS).reverse().map((id) => [id, FIGHTERS[id].name]), me, (id) => { me = id; SHOW = LISTS[id]; meet(); reset(); });
  $('keys').append(...[['A D', 'run (twice: dash)'], ['W', 'jump'], ['S', 'down'], ['G', 'light'], ['H', 'heavy'], ['T', 'special'], ['R', 'block'], ['F', 'roll']].map(([k, what]) => { const s = make('span'); s.append(make('kbd', k), ' ' + what); return s; }));
  choices($('pace'), [[1, 'Normal'], [0.5, 'Half'], [0.2, 'Very slow']], 1, (v) => { pace = v; });
  choices($('foe'), Object.entries(FIGHTERS).map(([id, f]) => [id, f.name]), foe, (id) => { foe = id; stop(); reset(); });
  choices($('dummy'), DUMMY.map((d, n) => [n, d[1]]), 0, (n) => { dummy = n; });
  const toggle = (id, does) => $(id).addEventListener('click', (e) => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.blur(); does(on); });
  toggle('boxes', (on) => { if (view) view.show.boxes = on ? 1 : 0; });
  toggle('rest', (on) => { free = on; });
  $('reset').addEventListener('click', (e) => { e.currentTarget.blur(); stop(); reset(); });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !KEYS[e.code] || e.code === 'Space' && e.target.closest('button')) return;
    e.preventDefault();
    if (!e.repeat) { if (show) stop(); tapped.add(e.code); }
    held.add(e.code);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());

  function step() {
    prev = structuredClone(state);
    const events = Sim.step(state, inputs()), [a] = state.players;
    if (free) { for (let k = 0; k < 5; k++) a['cool' + k] = 0; a.energy = Sim.ENERGY; }
    view.react(events, state); view.tick(state);
    return events;
  }
  reset();
  Render.loadAll().then((art) => {
    view = Render.create($('game'), art); view.wear([skin, 0], ['', '']);
    const fit = () => view.size($('stage').clientWidth, $('stage').clientHeight);
    fit(); addEventListener('resize', fit);
    let last = performance.now(), owed = 0;
    const still = /still/.test(location.hash);
    function frame(now) {
      const each = 1000 / 60 / pace; owed = Math.min(owed + now - last, 100 / pace); last = now;
      while (owed >= each) { owed -= each; step(); }
      view.draw(prev, state, owed / each);
      if (!still) requestAnimationFrame(frame);
    }
    if (!still) requestAnimationFrame(frame);
    window.yard = { step, watch, get SHOW() { return SHOW; }, get state() { return state; }, draw: () => view.draw(prev, state, 1) }; // for tests
  }).catch((e) => { console.error(e); $('told').hidden = false; $('told').textContent = 'The pictures did not load. Refresh to try again.'; });
})();
