// How Bogwick moves: he squats, waits, and then all of him goes at once. Legs that fold up small and open up very long,
// a throat that puffs, a staff he leans on, and a tongue that is quicker than his hands.
// How to read a pose: see puppet.js. How the lists work: see acting.js. The tongue itself is drawn in bogwick-art.js.
(function (root) {
  'use strict';
  const STAFF = { trail: ['staff'] }, BIG = { trail: ['staff'], big: 1, long: 13 }, legs = ['legF', 'footF', 'legB', 'footB'], near = ['armF', 'foreF', 'staff', 'drop'];
  const tucked = { body: [24, 0, 8], head: [14, -4, 8], armF: 70, foreF: 20, staff: [-120, 0.8], armB: 80, foreB: 40, FF: [-10, -18, 20], FB: [12, -18, 10] };
  const spread = { armF: 190, foreF: 170, staff: 200, armB: -40, foreB: -60, FF: [30, -16, -40], FB: [-30, -10, 50], jaw: 18 };
  // One long line, from his hands to his toes
  const leap = { body: [38, 6, 0], head: [-26, 4, 0], armB: [0, 1.2], foreB: [-6, 1.2], FF: [-44, 2, 70], FB: [-58, -6, 80] };
  const lick = { body: [16, 5, 6], head: [-12, 6, 0], jaw: 30, armF: 110, foreF: 90, staff: -120, armB: 120, foreB: 70, FF: [10, 0, 0], FB: [-14, 0, 0] };
  const ball = (much) => ({ body: [0, 0, 8, much], head: [10, -10, 16, 1], throat: [0, -4, 6, 1.9], armF: 90, foreF: 160, staff: [-140, 0.8], armB: 60, foreB: 10, FF: [-4, -20, 0], FB: [10, -20, 0] });
  const flat = { body: [74, 12, 14], head: [-66, 12, 0], armB: [4, 1.3], foreB: [0, 1.3], armF: 178, foreF: 186, staff: -170, FF: [-62, -4, 80], FB: [-74, -8, 84] };

  const poses = {
    base: {},
    // Leans on the staff. The throat goes in and out.
    idle: { len: 92, keys: [{ throat: [0, 0, 0, 1] }, { body: [2, 0, 2], head: [1, 0, 1], throat: [4, 0, 1, 1.28] }, { body: [1, 0, 1], throat: [0, 0, 0, 0.98] }] },
    // Hops: fold, push, fly, reach for the floor
    run: { len: 62, keys: [
      { body: [18, 2, 12], head: [-8, 0, 2], armF: 60, foreF: 10, staff: -60, armB: 60, foreB: 20, FF: [10, 0, 0], FB: [-2, 0, 0] },
      { up: 3, go: 3, body: [34, 5, -2], head: [-24, 3, 0], armF: 36, foreF: -6, staff: -50, armB: 20, foreB: 0, FF: [-26, 0, 40], FB: [-38, 0, 46] },
      { up: 9, body: [30, 4, -2], head: [-20, 2, 0], armF: 40, foreF: -10, staff: -64, armB: 10, foreB: -10, FF: [-34, -8, 66], FB: [-46, -12, 74] },
      { up: 5, body: [14, 0, 3], head: -6, armF: 56, foreF: 6, staff: -76, armB: 40, foreB: 10, FF: [20, -8, -14], FB: [8, -10, 0] },
    ] },
    rise: { ...leap, body: [10, 2, -4], head: [-12, 2, 0], armF: 60, foreF: 30, staff: -110, armB: -30, foreB: -50, FF: [-10, 16, 50], FB: [-20, 14, 60] },
    // Fingers and toes wide open, cloak up
    fall: { len: 30, keys: [{ body: [6, 0, 0], head: 8, armF: 30, foreF: -20, staff: -100, armB: -20, foreB: -40, FF: [22, -14, -20], FB: [-16, -14, 26] }, { body: [6, 0, 1], head: 9, armF: 34, foreF: -12, staff: -94, armB: -10, foreB: -30, FF: [18, -11, -14], FB: [-20, -11, 30] }] },
    // Kicks off a drop of water
    airjump: { len: 20, keys: [{ ...tucked }, { up: 3, ...leap, body: [-6, 0, -6], head: -10, armF: 80, foreF: 60, staff: -130, armB: -70, foreB: -80, FF: [-4, 20, 60], FB: [-12, 18, 70] }, { up: 2, body: 0, armF: 60, foreF: 20, staff: -110, armB: -40, foreB: -60, FF: [6, 4, 20], FB: [-10, 6, 40] }] },
    // Sticks to it, as frogs do
    wall: { body: [-20, 6, 0], head: [22, 0, 0], armF: 120, foreF: 100, staff: -100, armB: [-40, 1.2], foreB: [-10, 1.1], FF: [22, -26, -84], FB: [26, -8, -70] },
    roll: { keys: [tucked], spin: 1 },
    // A dome of water behind the staff
    block: { len: 60, front: near, keys: [{ body: [-4, -4, 12], head: [6, -2, 6], armF: [10, 1], foreF: [-20, 0.9], staff: [-96, 1], armB: 0, foreB: -30, FF: [8, 0, 0], FB: [-10, 0, 0] }, { body: [-4, -4, 13], head: [7, -2, 7], armF: [12, 1], foreF: [-18, 0.9], staff: [-94, 1], armB: 4, foreB: -26, FF: [8, 0, 0], FB: [-10, 0, 0] }] },
    dash: { len: 12, once: 1, keys: [{ go: -4, body: [30, -2, 12], head: -10, armF: 80, foreF: 40, staff: -150, armB: 60, foreB: 20, FF: [-6, 0, 0], FB: [-12, 0, 0] }, { go: 6, up: 4, ...leap, body: [58, 8, 4], head: [-46, 8, 0], armF: 170, foreF: 180, staff: -182 }, { go: 5, up: 2, body: [36, 4, 6], head: [-26, 4, 0], armF: 120, foreF: 100, staff: -170, armB: 20, foreB: 0, FF: [6, -10, 10], FB: [-20, -6, 40] }] },
    // Twirls the staff through it
    parry: { len: 15, once: 1, front: near, keys: [{ body: [-10, -4, 4], armF: -40, foreF: -60, staff: 170, jaw: 6, FF: [6, 0, 0], FB: [-10, 0, 0] }, { go: 4, body: [8, 0, 0], armF: [-20, 1.2], foreF: [-20, 1.2], staff: [20, 1.1], FF: [14, 0, 0], FB: [-10, 0, 10] }, { go: 4, body: [2, 0, 0], armF: [-10, 1.2], foreF: [-20, 1.2], staff: [270, 1.1], throat: [0, 0, 0, 1.4], FF: [14, 0, 0], FB: [-10, 0, 10] }, { go: 1, staff: 277, FF: [8, 0, 0], FB: [-6, 0, 0] }] },
    land: { body: [16, 0, 18], head: [0, 0, 5], armF: 70, foreF: 10, staff: -84, armB: 70, foreB: 30, throat: [0, 0, 0, 1.3], FF: [14, 0, 0], FB: [-10, 0, 0] },
    hurt: { body: [-24, -6, 2], head: [-16, 0, 0], jaw: 26, armF: 40, foreF: -10, staff: -50, armB: -10, foreB: 10, FF: [12, -4, -18], FB: [-4, 0, 0], hat: [-10, -2, -6] },
    launched: { ...spread, body: -6, head: -14, hat: [-14, -4, -10] },
    pinned: { len: 8, keys: [{ ...spread, body: -8, head: 14 }, { ...spread, body: -6, head: 18, armB: -34, foreB: -54, armF: 186, foreF: 166 }] },
    // On his back, legs up, tongue out
    ko: { turn: -94, up: -5, body: 4, head: [-16, 0, 0], jaw: 34, grip: 0, armF: [20, 1], foreF: [60, 0.9], armB: [0, 1], foreB: [40, 0.9], FF: [22, -14, -60], FB: [6, -24, -30], hat: [-24, -10, -8] },
    // Sings
    win: { len: 44, keys: [{ body: [-8, -2, 8], head: [-14, 0, 2], jaw: 2, throat: [0, 4, 4, 2.1], armF: 34, foreF: -20, staff: -86, armB: 60, foreB: 70 }, { body: [-10, -2, 5], head: [-24, 0, 0], jaw: 30, throat: [0, 0, 0, 1.1], armF: 30, foreF: -24, staff: -88, armB: -10, foreB: -40 }] },
    cocoon: { len: 10, keys: [{ body: [3, 0, 2], armF: 80, foreF: 70, staff: 250, armB: 90, foreB: 110, FF: [-8, 0, 0], FB: [10, 0, 0] }, { body: [-3, 0, 2], armF: 86, foreF: 74, staff: 254, armB: 86, foreB: 106, FF: [-8, 0, 0], FB: [10, 0, 0] }] },

    moves: {
      // Staff down, staff up, then a palm full of water
      light1: [{ go: -2, body: [-10, -2, 0], armF: -30, foreF: -70, staff: -150 }, { go: 7, body: [16, 3, 3], head: -8, armF: [14, 1.3], foreF: [10, 1.3], staff: [4, 0.8], FF: [14, 0, 0], FB: [-10, 0, 10] }, { go: 6, body: [18, 3, 5], head: -8, armF: [40, 1.2], foreF: [40, 1.2], staff: [44, 0.8], FF: [14, 0, 0], FB: [-10, 0, 10] }, STAFF],
      light2: [{ go: 1, body: [16, 0, 6], armF: 90, foreF: 90, staff: [100, 0.9], FF: [8, 0, 0] }, { go: 9, body: [4, 3, 0], head: -8, armF: [0, 1.4], foreF: [-16, 1.3], staff: [-20, 0.9], FF: [18, 0, 0], FB: [-10, 0, 14] }, { go: 8, body: [-8, 0, -2], armF: [-50, 1.2], foreF: [-70, 1.2], staff: [-110, 0.9], FF: [18, 0, 0], FB: [-10, 0, 14] }, STAFF],
      light3: [{ go: -4, body: [-16, -4, 6], orb: 1, armB: 170, foreB: 210, armF: 80, foreF: 40, staff: -70, FF: [-4, -6, -10] }, { go: 13, body: [22, 7, 3], head: -16, orb: 1, armB: [2, 1.7], foreB: [-4, 1.6], armF: 150, foreF: 170, staff: -170, jaw: 10, FF: [28, 0, 0], FB: [-24, 0, 26] }, { go: 12, body: [18, 6, 3], head: -12, armB: [6, 1.5], foreB: [0, 1.4], armF: 146, foreF: 166, staff: -172, FF: [28, 0, 0], FB: [-24, 0, 26] }, { trail: ['orb'], big: 1, front: ['armB', 'foreB', 'orb'] }],
      // The tongue, like a whip. He has to lean back first
      side: [{ go: -5, body: [-18, -4, 6], head: [-10, -4, 0], jaw: 4, throat: [0, 0, 0, 1.7], armF: 90, foreF: 70, staff: -120, armB: 110, foreB: 60, FF: [6, 0, 0], FB: [-8, 0, 0] }, { go: 6, ...lick }, { go: 4, ...lick, body: [10, 3, 4], jaw: 20 }, { at: 1.1 }],
      // Hooks them under the chin
      up: [{ body: [16, 0, 14], head: 2, armF: 80, foreF: 50, staff: [60, 0.9] }, { up: 4, body: [-10, 0, -6], head: -20, armF: [-60, 1.4], foreF: [-80, 1.4], staff: [-88, 1.05], armB: 110, foreB: 80, FF: [4, 0, 0], FB: [-6, 0, 20] }, { up: 2, body: [-14, 0, -2], head: -14, armF: [-110, 1.2], foreF: [-130, 1.2], staff: [-150, 1], armB: 100, foreB: 70 }, { ...STAFF, at: 1.4 }],
      // Down on his hands, one long leg all the way around
      down: [0, 0, 0, { trail: ['footF'], front: ['legF', 'footF'], keys: [[0, 'rest'], [0.7, { go: -2, body: [30, 0, 18], head: [-10, 0, 4], armF: 90, foreF: 70, staff: -160, armB: 80, foreB: 70, FF: [-34, -4, 20], FB: [6, 0, 0] }], [1.2, { go: 6, body: [-30, -8, 20], head: 22, armF: 150, foreF: 120, staff: -160, armB: 120, foreB: 90, FF: [56, -3, -16], FB: [-6, 0, 0] }, 'in'], [2.1, { go: 6, body: [-26, -6, 18], head: 18, armF: 146, foreF: 116, staff: -156, armB: 116, foreB: 90, FF: [46, -10, -24], FB: [-4, 0, 0] }], [3, 'rest', 'both']] }],
      // From a deep squat, up through them
      heavy: [{ go: -4, body: [30, 0, 20], head: -6, armF: 110, foreF: 130, staff: [160, 1], armB: 60, foreB: 30, throat: [0, 0, 0, 1.4], FF: [8, 0, 0], FB: [-8, 0, 0] }, { go: 10, up: 9, body: [-4, 6, -6], head: -16, armF: [-14, 1.6], foreF: [-30, 1.5], staff: [-40, 1.2], armB: 120, foreB: 100, jaw: 16, FF: [2, 14, 50], FB: [-10, 14, 60] }, { go: 8, up: 11, body: [-20, 4, -6], head: -18, armF: [-90, 1.4], foreF: [-110, 1.3], staff: [-134, 1.2], armB: 120, foreB: 100, FF: [2, 16, 56], FB: [-10, 16, 66] }, BIG],
      // Plants the staff and swings both legs through, feet first
      heavyside: [0, 0, 0, { trail: ['footF', 'footB'], big: 1, long: 12, front: legs, keys: [[0, 'rest'], [0.55, { go: -8, body: [20, -2, 16], head: -4, armF: [20, 1.1], foreF: [10, 1.1], staff: -90, armB: 30, foreB: 10, FF: [-8, 0, 0], FB: [-14, 0, 0] }], [0.78, { go: -9, body: [24, -2, 19], head: -6, armF: [20, 1.1], foreF: [10, 1.1], staff: -90, armB: 30, foreB: 10, FF: [-8, 0, 0], FB: [-14, 0, 0] }, 'line'], [1.15, { go: 13, up: 13, turn: -52, body: [-4, 0, 0], head: [34, 0, 0], armF: [140, 1.4], foreF: [130, 1.4], staff: [-60, 1], armB: 150, foreB: 130, jaw: 12, FF: [30, 30, 10], FB: [16, 34, 14] }, 'in'], [2, { go: 14, up: 10, turn: -44, body: [-2, 0, 0], head: [30, 0, 0], armF: [140, 1.3], foreF: [130, 1.3], staff: -60, armB: 150, foreB: 130, FF: [26, 26, 10], FB: [14, 28, 14] }], [3, 'rest', 'both']] }],
      // Calls a spout up out of the staff
      heavyup: [{ body: [16, 0, 18], head: 4, armF: 60, foreF: 40, staff: [-60, 0.9], armB: 70, foreB: 40, throat: [0, 0, 0, 1.6] }, { up: 5, body: [-8, 0, -8], head: [-30, 0, 0], armF: [-74, 1.7], foreF: [-86, 1.7], staff: [-90, 1.1], armB: [-100, 1.4], foreB: [-90, 1.3], jaw: 24, FF: [6, 0, 10], FB: [-8, 0, 20] }, { up: 2, body: [-8, 0, -4], head: -22, armF: [-74, 1.5], foreF: [-84, 1.5], staff: [-88, 1.1], armB: [-110, 1.2], foreB: [-90, 1.2], FF: [6, 0, 0], FB: [-8, 0, 10] }, { ...BIG, at: 1.3 }],
      // Drives the butt of the staff into the floor
      heavydown: [{ up: 12, body: [-10, 0, -6], head: -10, armF: [-70, 1.3], foreF: [-60, 1.3], staff: [-88, 1.1], armB: [-60, 1.3], foreB: [-40, 1.3], FF: [6, -16, 10], FB: [-6, -16, 20] }, { up: 0, wide: 1.06, body: [18, 2, 20], head: [2, 0, 5], armF: [30, 1.2], foreF: [20, 1.1], staff: [-90, 1.05], armB: [30, 1.2], foreB: [16, 1.2], jaw: 14, FF: [26, 0, 0], FB: [-24, 0, 0] }, { body: [16, 2, 17], head: [2, 0, 4], armF: [30, 1.1], foreF: [20, 1.1], staff: -90, armB: [30, 1.1], foreB: [16, 1.1], FF: [26, 0, 0], FB: [-24, 0, 0] }, { trail: ['butt', 'staff'], big: 1, long: 11 }],

      // Whirls like a top, staff out
      air: [0, 0, 0, { trail: ['staff'], long: 7, keys: [[0, 'rest'], [0.7, { ...tucked }], ...[1, 1.25, 1.5, 1.75, 2].map((at, k) => [at, { wide: k % 2 ? -1 : 1, body: [4, 0, 4], armF: [0, 1.3], foreF: [0, 1.3], staff: [0, 0.7], armB: [180, 1.2], foreB: [180, 1.2], FF: [8, -14, 0], FB: [4, -16, 10] }, 'line']), [3, 'rest', 'both']] }],
      airside: [{ ...tucked, turn: -10, go: -2 }, { go: 8, turn: -58, body: 4, head: 34, armF: 150, foreF: 130, staff: -190, armB: 130, foreB: 100, FF: [24, 30, 10], FB: [-2, -2, 20] }, { go: 6, turn: -48, body: 6, head: 28, armF: 146, foreF: 126, staff: -188, armB: 126, foreB: 100, FF: [18, 24, 10], FB: [-2, -6, 20] }, { trail: ['footF'], front: ['legF', 'footF'] }],
      // Both legs, straight back. This is what they are for
      airback: [{ ...tucked, go: 3, body: [40, 0, 6], head: -20 }, { go: -5, turn: 20, body: [56, 10, 0], head: [-50, 4, 0], armF: 60, foreF: 20, staff: -40, armB: [20, 1.2], foreB: [0, 1.2], jaw: 10, FF: [-76, -30, 84], FB: [-60, -42, 88] }, { go: -4, turn: 16, body: [50, 8, 0], head: [-46, 4, 0], armF: 64, foreF: 24, staff: -44, armB: 30, foreB: 10, FF: [-60, -28, 74], FB: [-46, -36, 78] }, { trail: ['footF', 'footB'], front: legs, big: 1 }],
      // Spins the staff over his hat
      airup: [0, 0, 0, { trail: ['staff', 'butt'], long: 6, front: near, keys: [[0, 'rest'], [0.7, { body: [6, 0, 6], armF: [-60, 1.2], foreF: [-80, 1.3], staff: -200, FF: [4, -12, 0], FB: [-6, -12, 20] }], [1, { up: 3, body: [-4, 0, -2], head: -14, armF: [-80, 1.6], foreF: [-90, 1.7], staff: -120, FF: [4, 4, 30], FB: [-8, 4, 40] }, 'in'], [2, { up: 4, body: [-6, 0, -4], head: -16, armF: [-84, 1.6], foreF: [-90, 1.7], staff: 240, FF: [2, 6, 40], FB: [-10, 6, 50] }, 'line'], [3, 'rest', 'both']] }],
      // Hops on their head, more than once if he can
      airdown: [0, 0, 0, { trail: ['footF', 'footB'], long: 7, front: legs, keys: [[0, 'rest'], [0.75, { up: 8, body: [10, 0, 8], head: [10, 0, 5], armF: 0, foreF: -40, staff: -110, armB: -20, foreB: -50, FF: [2, -26, 0], FB: [4, -26, 0] }], [1.1, { up: 9, body: [0, 0, -4], head: 6, armF: -20, foreF: -60, staff: -110, armB: -60, foreB: -70, FF: [6, 22, 10], FB: [-4, 24, 10] }, 'in'], [2, { up: 8, body: [2, 0, -2], head: 8, armF: -14, foreF: -54, staff: -108, armB: -50, foreB: -66, FF: [6, 20, 10], FB: [-4, 22, 10] }], [3, 'rest', 'both']] }],
      // Rolls over with a ring of water around him
      airheavy: [0, 0, 0, { trail: ['staff', 'orb'], big: 1, long: 8, keys: [[0, 'rest'], [0.75, { ...tucked, turn: -50, orb: 1 }], [1, { turn: 0, orb: 1, armF: [0, 1.3], foreF: [0, 1.3], staff: [0, 0.9], armB: [180, 1.4], foreB: [180, 1.4], FF: [6, -14, 10], FB: [4, -16, 10] }, 'in'], [2.15, { turn: 540, orb: 1, armF: [0, 1.3], foreF: [0, 1.3], staff: [0, 0.9], armB: [180, 1.4], foreB: [180, 1.4], FF: [6, -14, 10], FB: [4, -16, 10] }, 'line'], [2.6, { turn: 720, ...tucked }], [3, 'rest', 'both']] }],
      airheavyside: [{ go: -7, up: 3, turn: -30, ...tucked, armF: [-120, 1.1], foreF: [-140, 1.1], staff: [-170, 1] }, { go: 12, turn: -78, up: 4, body: 8, head: 40, armF: 160, foreF: 160, staff: -184, armB: 150, foreB: 150, jaw: 14, FF: [16, 36, 6], FB: [2, 38, 6] }, { go: 9, turn: -66, up: 3, body: 8, head: 36, armF: 156, foreF: 156, staff: -184, armB: 146, foreB: 146, FF: [14, 28, 8], FB: [2, 30, 8] }, { trail: ['footF', 'footB'], front: legs, big: 1, long: 13 }],
      // A backflip, heels first
      airheavyup: [0, 0, 0, { trail: ['footF', 'footB'], big: 1, long: 12, front: legs, keys: [[0, 'rest'], [0.8, { ...tucked, turn: 24 }], [1.3, { up: 6, turn: -150, body: 0, head: 20, armF: 130, foreF: 110, staff: 160, armB: 120, foreB: 100, FF: [14, 26, 20], FB: [2, 28, 24] }, 'in'], [2, { up: 4, turn: -290, body: 6, armF: 100, foreF: 80, staff: 200, FF: [6, 4, 20], FB: [0, 2, 24] }], [2.5, { turn: -360, ...tucked }], [3, 'rest', 'both']] }],
      // Straight down on the end of his staff
      airheavydown: [{ up: 12, body: [10, 0, 6], head: 6, armF: [-60, 1.2], foreF: [-80, 1.2], staff: [-240, 0.9], armB: -40, foreB: -60, FF: [0, -24, 0], FB: [8, -24, 0] }, { up: 9, body: [18, 0, 0], head: [14, 0, 2], armF: [80, 1.3], foreF: [90, 1.4], staff: [92, 1.1], armB: 60, foreB: 80, jaw: 14, FF: [-14, -20, 30], FB: [-22, -26, 50] }, { up: 7, body: [18, 0, 2], head: [14, 0, 2], armF: [80, 1.2], foreF: [90, 1.3], staff: [92, 1.05], armB: 60, foreB: 80, FF: [-12, -18, 30], FB: [-20, -24, 50] }, { ...BIG, front: near }],

      // Leap frog: over he goes, knees in their face
      big: [{ go: -8, body: [30, -4, 22], head: [-12, 0, 2], armF: 60, foreF: 10, staff: -90, armB: 70, foreB: 40, throat: [0, 0, 0, 1.7], FF: [4, 0, 0], FB: [-6, 0, 0] }, { go: 12, up: 6, body: [30, 8, -2], head: [-24, 4, 0], armF: 170, foreF: 180, staff: -182, armB: [6, 1.3], foreB: [0, 1.3], jaw: 20, FF: [40, -26, -30], FB: [-50, 6, 74] }, { go: 12, up: 5, body: [26, 8, 0], head: [-20, 4, 0], armF: 166, foreF: 176, staff: -180, armB: [10, 1.2], foreB: [4, 1.2], jaw: 14, FF: [34, -20, -20], FB: [-46, 4, 70] }, { trail: ['footF', 'hatTip'], big: 1, long: 12 }],
      // Tongue around them, round and round, gone
      throw: [0, 0, 0, { keys: [[0, 'rest'], [0.7, { go: 2, body: [14, 2, 6], jaw: 14, armF: 100, foreF: 80, staff: -120, armB: [10, 1.3], foreB: [0, 1.3], FF: [12, 0, 0], FB: [-10, 0, 0] }], [1.2, { go: 7, ...lick }, 'in'], [1.7, { go: 2, body: [-24, -4, 4], head: [-30, 0, 0], jaw: 28, armF: 80, foreF: 40, staff: -60, armB: 60, foreB: 20, FF: [16, 0, 0], FB: [-12, 0, 0] }, 'both'], [2.2, { go: 8, body: [30, 6, 8], head: [-6, 4, 2], jaw: 24, armF: 120, foreF: 100, staff: -140, armB: 120, foreB: 70, FF: [20, 0, 0], FB: [-18, 0, 14] }, 'in'], [3, 'rest', 'both']] }],
    },

    specials: {
      tongue: { keys: [[0, 'rest'], [5, { go: -4, body: [-16, -4, 8], head: [-8, -4, 0], jaw: 4, throat: [0, 0, 0, 1.8], armF: 90, foreF: 70, staff: -120, armB: 110, foreB: 60, FF: [6, 0, 0], FB: [-8, 0, 0] }], [8, { go: 5, ...lick }, 'in'], [230, { go: 5, ...lick }]], live: aimed },
      tongue1: { keys: [[0, { go: 5, ...lick }], [6, { go: 4, ...lick, body: [22, 6, 8] }], [10, { go: -5, body: [-24, -4, 8], head: [-14, 0, 0], jaw: 28, armF: 60, foreF: 10, staff: -70, armB: 40, foreB: 0, FF: [18, 0, -6], FB: [-10, 0, 0] }], [36, { go: -6, body: [-26, -4, 9], head: [-16, 0, 0], jaw: 28, armF: 60, foreF: 10, staff: -70, armB: 40, foreB: 0, FF: [18, 0, -6], FB: [-10, 0, 0] }]] },
      // Hangs from it. The legs go wherever the rest of him just was
      tongue2: { keys: [[0, { body: [-10, 0, 0], head: [-40, 0, 0], jaw: 26, armF: 100, foreF: 80, staff: 120, armB: 60, foreB: 40, FF: [-4, 12, 40], FB: [-14, 14, 50] }], [230, { body: [-10, 0, 0], head: [-40, 0, 0], jaw: 26, armF: 100, foreF: 80, staff: 120, armB: 60, foreB: 40, FF: [-4, 12, 40], FB: [-14, 14, 50] }]],
        live(v, at, p) { const lean = Math.max(-46, Math.min(46, ((p.tx - p.x) / 256) * p.face)), go = (p.vx / 256) * p.face; v[at.turn] += lean; v[at.FF] += go * 6; v[at.FB] += go * 4; v[at.FF + 1] -= Math.abs(go) * 1.4; } },
      tongue3: { keys: [[0, { ...leap, jaw: 26, armF: 170, foreF: 180, staff: -180 }], [60, { ...leap, jaw: 26, armF: 170, foreF: 180, staff: -180 }]] },
      tongue4: { trail: ['footF', 'footB'], front: legs, keys: [[0, { ...tucked, jaw: 26 }], [4, { turn: -58, up: 6, body: 4, head: 36, jaw: 26, armF: 160, foreF: 150, staff: -184, armB: 150, foreB: 140, FF: [20, 34, 8], FB: [4, 36, 8] }, 'in'], [60, { turn: -62, up: 6, body: 4, head: 38, jaw: 26, armF: 160, foreF: 150, staff: -184, armB: 150, foreB: 140, FF: [20, 34, 8], FB: [4, 36, 8] }]] },
      tongue5: { keys: [[0, { go: 4, ...lick, jaw: 24 }], [7, { body: [-4, 0, 3], jaw: 2, throat: [0, 0, 0, 1.4], armF: 60, foreF: 20, staff: -90 }], [10, 'rest', 'both']] },

      slide: { keys: [[0, 'rest'], [5, { go: -5, body: [26, -2, 18], head: -6, armF: 110, foreF: 100, staff: -160, armB: 60, foreB: 10, FF: [-4, 0, 0], FB: [-10, 0, 0] }], [8, { go: 4, up: 3, ...flat }, 'in']] },
      slide1: { trail: ['staff'], long: 6, keys: [[0, { go: 4, up: 2, ...flat }], [4, { up: -1, wide: 1.06, ...flat }], [34, { up: -1, ...flat }]], live(v, at, p, clock) { v[at.FF + 1] += Math.sin(clock * 0.9) * 7; v[at.FB + 1] -= Math.sin(clock * 0.9) * 7; } }, // kicks along
      slide2: { trail: ['hatTip'], keys: [[0, { up: 2, body: [20, 0, 4], head: -10, ...tucked }], [6, { turn: 26, up: 4, ...flat }, 'in'], [100, { turn: 26, up: 4, ...flat }]] },
      slide3: { keys: [[0, { up: -1, ...flat }], [6, { up: 3, body: [30, 2, 14], head: -20, armB: [50, 1.2], foreB: [60, 1.2], armF: 120, foreF: 60, staff: -100, FF: [-10, -4, 20], FB: [-6, 0, 10] }], [12, 'rest', 'both']] },

      cannon: { keys: [[0, 'rest'], [4, { body: [26, 0, 22], head: [-6, 0, 4], armF: 80, foreF: 30, staff: -90, armB: 70, foreB: 40, FF: [8, 0, 0], FB: [-6, 0, 0] }], [8, { ...leap, up: 3, body: [-4, 0, -6], head: -20, armF: [-60, 1.3], foreF: [-80, 1.2], staff: -96, armB: [-80, 1.3], foreB: [-90, 1.2], FF: [-4, 24, 70], FB: [-14, 26, 76] }, 'in'], [18, { turn: 180, up: 4, ...tucked }, 'line'], [27, { turn: 360, up: 4, ...ball(1.3) }, 'line'], [170, { turn: 360, up: 4, ...ball(1.3) }]], live: puff },
      cannon1: { trail: ['hatTip'], big: 1, long: 9, cut: [6, 999], keys: [[0, { up: 4, ...ball(1.4) }], [5, { up: 7, wide: 1.1, tall: 0.9, ...ball(1.4) }], [8, { up: 3, wide: 0.94, tall: 1.08, ...ball(1.4) }, 'in'], [160, { up: 3, wide: 0.94, tall: 1.08, ...ball(1.4) }]], live: puff },
      cannon2: { keys: [[0, { wide: 1.25, tall: 0.72, ...ball(1.4) }], [6, { body: [14, 0, 20], head: [0, 0, 6], jaw: 24, armF: 60, foreF: 0, staff: -80, armB: 160, foreB: 170, FF: [24, 0, 0], FB: [-20, 0, 0] }], [13, { body: [0, 0, 6], head: [-10, 0, 0], jaw: 16, armF: 40, foreF: -10, staff: -84, armB: 60, foreB: 40, FF: [12, 0, 0], FB: [-8, 0, 0] }], [20, 'rest', 'both']] },

      // Stirs the air, and lifts
      lily: { trail: ['staff'], keys: [[0, 'rest'], [5, { body: [18, 2, 12], head: -4, orb: 1, armF: [50, 1.1], foreF: [60, 1.1], staff: [60, 0.8], armB: 60, foreB: 60, FF: [8, 0, 0], FB: [-6, 0, 0] }], [10, { up: 1, body: [-8, 0, -2], head: -14, orb: 1, armF: [-10, 1.4], foreF: [-30, 1.4], staff: [-50, 1], armB: [-40, 1.4], foreB: [-60, 1.3], jaw: 10, FF: [10, 0, 0], FB: [-8, 0, 10] }, 'in'], [17, { body: [-6, 0, 0], head: -10, armF: [-20, 1.3], foreF: [-36, 1.3], staff: [-64, 1], armB: [-50, 1.2], foreB: [-70, 1.2], FF: [10, 0, 0], FB: [-8, 0, 6] }], [24, 'rest', 'both']] },
      // Breathes in as if the whole swamp has to fit
      gulp: { keys: [[0, 'rest'], [4, { go: 3, body: [10, 2, 6], head: [-8, 6, 0], jaw: 44, armF: 130, foreF: 100, staff: -110, armB: 130, foreB: 90, FF: [14, 0, 0], FB: [-14, 0, 0] }], [32, { go: 2, body: [-6, 0, 4, 1.08], head: [-16, 4, -2], jaw: 48, throat: [0, 0, 2, 1.5], armF: 140, foreF: 110, staff: -114, armB: 140, foreB: 100, FF: [14, 0, 0], FB: [-14, 0, 0] }, 'line'], [60, { body: 0 }]], live(v, at, p, clock) { v[at.head] += Math.sin(clock * 1.6) * 2.4; } },
      gulp1: { keys: [[0, { go: 2, body: [-6, 0, 4], head: [-16, 4, -2], jaw: 44, armF: 140, foreF: 110, staff: -114, armB: 140, foreB: 100, FF: [14, 0, 0], FB: [-14, 0, 0] }], [4, { body: [8, 0, 10], head: [10, 0, 8], jaw: 0, throat: [0, 4, 4, 2.2], armF: 70, foreF: 20, staff: -86, armB: 80, foreB: 100, FF: [8, 0, 0], FB: [-8, 0, 0] }, 'in'], [12, 'rest', 'both']] },
      spit: { front: ['jaw', 'head', 'hat', 'hat2', 'hat3'], keys: [[0, 'rest'], [6, { go: -5, body: [-22, -6, 6], head: [-18, -4, 0], jaw: 0, throat: [0, 4, 4, 2.4], armF: 60, foreF: 20, staff: -70, armB: 70, foreB: 40, FF: [8, 0, 0], FB: [-10, 0, 0] }], [9, { go: 6, body: [26, 6, 6], head: [-18, 8, 0], jaw: 44, armF: 150, foreF: 130, staff: -150, armB: 160, foreB: 150, FF: [18, 0, 0], FB: [-18, 0, 10] }, 'in'], [16, { go: 0, body: [8, 2, 4], head: [-8, 4, 0], jaw: 26, armF: 120, foreF: 90, staff: -120, armB: 110, foreB: 80, FF: [14, 0, 0], FB: [-14, 0, 0] }], [28, 'rest', 'both']] },
      // Lifts the staff, and the swamp comes up with it
      flood: { trail: ['staff'], big: 1, keys: [[0, 'rest'], [8, { body: [24, 0, 20], head: [4, 0, 4], orb: 1, armF: [50, 1], foreF: [40, 1], staff: [-60, 0.9], armB: [60, 1], foreB: [70, 1], throat: [0, 0, 0, 1.6] }], [28, { up: 12, body: [-6, 0, -4], head: -16, orb: 1, armF: [-60, 1.5], foreF: [-80, 1.5], staff: [-90, 1.15], armB: [-110, 1.5], foreB: [-90, 1.4], throat: [0, 0, 0, 1.9], FF: [2, 10, 40], FB: [-8, 10, 50] }, 'both'], [34, { up: 0, body: [22, 2, 20], head: [-4, 0, 2], jaw: 34, armF: [30, 1.3], foreF: [20, 1.2], staff: [-90, 1.05], armB: [150, 1.3], foreB: [170, 1.3], FF: [26, 0, 0], FB: [-24, 0, 0] }, 'in'], [54, { body: [18, 2, 16], head: -4, jaw: 24, armF: [30, 1.2], foreF: [20, 1.1], staff: -90, armB: [150, 1.2], foreB: [170, 1.2], FF: [26, 0, 0], FB: [-24, 0, 0] }], [66, 'rest', 'both']] },
    },

    // Whatever he is doing: something in his belly shows, and his jaw jumps when he croaks.
    always(v, at, p, clock, name) {
      if (p.belly) { const s = at.throat + 3, big = p.belly === 2 ? 1.9 : 1.55; if (v[s] < big) v[s] = big + Math.sin(clock * 0.3) * 0.07; v[at.throat + 1] += 3; v[at.throat + 2] += 3; }
      if (p.swim && (name === 'rise' || name === 'fall')) { // frog kicks
        const k = Math.sin(clock * 0.28); v[at.body] += 34; v[at.head] -= 26; v[at.FF] -= 20 + k * 22; v[at.FB] -= 26 + k * 22; v[at.FF + 1] -= k * 6; v[at.FB + 1] -= k * 6;
      }
    },
  };
  // Looks where he's aiming.
  function aimed(v, at, p) { const tilt = (p.prev & 4 ? 1 : 0) - (p.prev & 8 ? 1 : 0); v[at.head] += tilt * 24; v[at.body] += tilt * 8; }
  // The longer he holds a cannonball, the rounder he gets.
  function puff(v, at, p, clock) { const k = p.charge / 40; v[at.body + 3] += k * 0.4; v[at.throat + 3] += k * 0.6; if (p.charge > 30) v[at.go] += Math.sin(clock * 2.4); }

  if (typeof module !== 'undefined') module.exports = { bogwick: poses }; else (root.Poses = root.Poses || {}).bogwick = poses;
})(typeof self !== 'undefined' ? self : this);
