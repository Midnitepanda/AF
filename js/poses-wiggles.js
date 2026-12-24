// How Mr. Wiggles moves: a proper knight, until he forgets himself and is a dog. Sword in one paw, shield on the other,
// ears that fly, a tail that gives him away, and the sword in his teeth when he needs all four legs.
// How to read a pose: see puppet.js. How the lists work: see acting.js.
(function (root) {
  'use strict';
  const guard = ['armB', 'foreB', 'shield'], sword = { trail: ['sword'] }, SWORD = { trail: ['sword'], big: 1, long: 13 };
  const hold = { armB: 40, foreB: -4 }; // shield in front of him
  const back = { armB: 120, foreB: 60 }; // shield tucked in while the sword works
  // On all fours with the sword in his teeth
  const paws = { grip: 0, mouth: 1, body: [58, 5, 10], head: [-54, 8, -4], jaw: 8 };
  const tuck = { body: [30, 0, 8], head: [24, -4, 8], armF: 60, foreF: 140, sword: [150, 0.8], armB: 70, foreB: 20, FF: [-14, -20, 30], FB: [14, -20, 10], tail: 170 };
  const spread = { armF: 200, foreF: 170, sword: 150, armB: -30, foreB: -60, FF: [14, -10, -30], FB: [-14, -10, 30], jaw: 12 };
  const howl = { body: [-14, -2, 0], head: [-44, -2, 4], jaw: 22, armF: 130, foreF: 150, sword: 170, armB: 150, foreB: 100, FF: [8, 0, 0], FB: [-8, 0, 0] };
  const gallop = (reach) => reach
    ? { ...paws, up: 4, body: [50, 9, 2], head: [-48, 9, -4], armF: [20, 1.3], foreF: [28, 1.2], armB: [8, 1.3], foreB: [18, 1.2], FF: [-46, -16, 60], FB: [-30, -18, 70], tail: 190 }
    : { ...paws, up: 1, body: [66, 0, 4], head: [-58, 7, 0], armF: [116, 1.1], foreF: [140, 1], armB: [100, 1.1], foreB: [130, 1], FF: [22, -6, -20], FB: [30, -3, -10], tail: 215 };

  const poses = {
    base: { armF: 130, foreF: 53, sword: 160, ...hold },
    // Stands to attention. The tail doesn't.
    idle: { len: 80, keys: [{}, { body: [1, 0, 2.5], head: [2, 0, 1.5], armF: 133, foreF: 58, sword: 163, armB: 44, foreB: 0 }] },
    run: { len: 48, keys: [
      { body: [16, 2, 3], head: -10, armF: 130, foreF: 100, sword: 170, armB: 60, foreB: 10, FF: [16, 0, -16], FB: [-14, -8, 40] },
      { up: 2, body: [13, 2, -3], head: -8, armF: 124, foreF: 96, sword: 176, armB: 54, foreB: 4, FF: [-8, 0, 0], FB: [14, -14, 10] },
      { body: [16, 2, 3], head: -10, armF: 116, foreF: 90, sword: 170, armB: 48, foreB: -4, FF: [-34, -8, 40], FB: [38, 0, -16] },
      { up: 2, body: [13, 2, -3], head: -8, armF: 124, foreF: 96, sword: 176, armB: 54, foreB: 4, FF: [-10, -14, 10], FB: [12, 0, 0] },
    ] },
    rise: { body: [6, 0, -2], head: -8, armF: 150, foreF: 120, sword: 130, armB: -20, foreB: -40, FF: [0, -14, 24], FB: [-8, -2, 46] },
    // Ears up, paddling a little
    fall: { len: 26, keys: [{ body: [4, 0, 0], head: 10, armF: 190, foreF: 160, sword: 140, armB: -20, foreB: -50, FF: [6, -10, -14], FB: [-6, -12, 24] }, { body: [4, 0, 0], head: 10, armF: 184, foreF: 150, sword: 134, armB: -10, foreB: -40, FF: [0, -14, 4], FB: [0, -8, 14] }] },
    // Stamps on his own shield in the air
    airjump: { len: 20, keys: [{ ...tuck, held: 1, armB: [96, 1.5], foreB: [92, 1.4] }, { up: 2, body: -6, head: -14, armB: [110, 1.4], foreB: [100, 1.3], armF: 220, foreF: 240, sword: 250, FF: [-2, 6, 20], FB: [6, 4, 20] }, { turn: 180, ...tuck }, { turn: 360 }] },
    wall: { body: [-10, 4, 0], head: 8, armF: 150, foreF: 110, sword: 120, armB: -50, foreB: -20, FF: [10, -18, -60], FB: [14, -4, -36] },
    roll: { keys: [tuck], spin: 1 },
    // Gets his whole self behind the shield, and only looks over the edge
    block: { len: 60, front: guard, keys: [{ body: [12, -5, 15], head: [4, -5, 6], armB: [8, 1.15], foreB: [-14, 1.05], armF: 150, foreF: 110, sword: 150, FF: [10, 0, 0], FB: [-12, 0, 6] }, { body: [12, -5, 16], head: [5, -5, 7], armB: [10, 1.15], foreB: [-12, 1.05], armF: 152, foreF: 112, sword: 152, FF: [10, 0, 0], FB: [-12, 0, 6] }] },
    // Drops to all fours for three bounds
    dash: { len: 12, once: 1, keys: [{ go: -3, ...gallop(0) }, { go: 6, ...gallop(1) }, { go: 5, ...gallop(0) }] },
    // Bats it away with the shield, like a ball
    parry: { len: 15, once: 1, front: guard, keys: [{ body: [-8, -4, 5], armB: 130, foreB: 60, armF: 140, foreF: 110, sword: 150, FF: [8, 0, 0], FB: [-10, 0, 0] }, { go: 5, body: [14, 2, 0], head: -10, armB: [-26, 1.4], foreB: [-36, 1.3], armF: 160, foreF: 140, sword: 170, FF: [18, 0, 0], FB: [-12, 0, 10] }, { go: 4, body: [4, 0, -2], head: -8, armB: [-80, 1.2], foreB: [-90, 1.1], armF: 160, foreF: 130, sword: 170, jaw: 10, FF: [16, 0, 0], FB: [-10, 0, 6] }, { go: 1, armB: 10, foreB: -20, FF: [8, 0, 0], FB: [-6, 0, 0] }] },
    land: { body: [12, 0, 13], head: [6, 0, 5], armF: 120, foreF: 100, sword: 160, armB: 70, foreB: 30, FF: [9, 0, 0], FB: [-9, 0, 0] },
    hurt: { body: [-18, -5, 2], head: [-18, 0, 0], jaw: 16, armF: 60, foreF: 20, sword: -20, armB: 10, foreB: 30, FF: [8, -4, -18], FB: [-4, 0, 0], tail: 120 },
    launched: { ...spread, body: -6, head: -14 },
    pinned: { len: 8, keys: [{ ...spread, body: -8, head: 14 }, { ...spread, body: -6, head: 18, armB: -24, foreB: -54, armF: 196, foreF: 166 }] },
    // Rolls over and plays dead
    ko: { turn: -92, up: -4, body: 6, head: [-20, 0, 0], jaw: 20, armF: [40, 1], foreF: [70, 0.9], grip: 0, armB: [20, 1], foreB: [70, 0.9], FF: [-6, -8, -30], FB: [8, -10, 20], tail: 180 },
    // Sits, throws his head back and pants, tail going
    win: { len: 34, keys: [{ body: [-10, -4, 13], head: [-20, 0, 2], jaw: 14, armF: [70, 1.2], foreF: [80, 1.2], sword: 176, armB: [70, 1], foreB: [84, 1.1], FF: [14, 0, 0], FB: [10, 0, 0], tail: 200 }, { body: [-10, -4, 12], head: [-24, 0, 0], jaw: 22, armF: [70, 1.2], foreF: [80, 1.2], sword: 176, armB: [70, 1], foreB: [84, 1.1], FF: [14, 0, 0], FB: [10, 0, 0], tail: 260 }] },
    cocoon: { len: 10, keys: [{ body: [3, 0, 2], armF: 80, foreF: 70, sword: 90, armB: 90, foreB: 110, FF: [-8, 0, 0], FB: [10, 0, 0] }, { body: [-3, 0, 2], armF: 86, foreF: 74, sword: 94, armB: 86, foreB: 106, FF: [-8, 0, 0], FB: [10, 0, 0] }] },

    moves: {
      // Cut down, cut back up, then the shield in the teeth
      light1: [{ go: -2, body: [-8, -2, 2], ...back, armF: -110, foreF: -80, sword: -110 }, { go: 7, body: [14, 2, 2], head: -10, ...back, armF: [10, 1.4], foreF: [16, 1.3], sword: [20, 1.2], FF: [14, 0, 0], FB: [-6, -2, 14] }, { go: 6, body: [14, 2, 4], head: -10, ...back, armF: [50, 1.2], foreF: [60, 1.2], sword: [76, 1.1], FF: [14, 0, 0], FB: [-6, -2, 14] }, sword],
      light2: [{ go: 1, body: [14, 0, 6], ...back, armF: 100, foreF: 110, sword: 130, FF: [8, 0, 0] }, { go: 9, body: [4, 2, 0], head: -8, ...back, armF: [14, 1.5], foreF: [-8, 1.3], sword: [-14, 1.3], FF: [18, 0, 0], FB: [-10, 0, 14] }, { go: 8, body: [-6, 0, -2], head: -4, ...back, armF: [-50, 1.3], foreF: [-80, 1.2], sword: [-110, 1.2], FF: [18, 0, 0], FB: [-10, 0, 14] }, sword],
      light3: [{ go: -4, body: [-18, -4, 6], armB: 150, foreB: 90, armF: 130, foreF: 110, sword: 150, FF: [-4, -8, -10] }, { go: 13, body: [22, 6, 3], head: -18, armB: [0, 1.7], foreB: [-4, 1.6], armF: 170, foreF: 180, sword: 184, FF: [26, 0, 0], FB: [-16, -2, 26] }, { go: 12, body: [18, 5, 3], head: -14, armB: [4, 1.5], foreB: [0, 1.4], armF: 166, foreF: 176, sword: 180, FF: [26, 0, 0], FB: [-16, -2, 26] }, { trail: ['shield'], front: guard }],
      // A lunge with everything behind the point
      side: [{ go: -9, body: [-14, -4, 7], head: 6, armB: 10, foreB: -20, armF: 172, foreF: 20, sword: [0, 1], FF: [-6, -6, -12], FB: [-8, 0, 0] }, { go: 15, body: [26, 6, 7], head: -20, armB: 150, foreB: 130, armF: [0, 1.8], foreF: [0, 1.6], sword: [0, 1.35], FF: [36, 0, 0], FB: [-28, 0, 26] }, { go: 14, body: [23, 5, 7], head: -18, armB: 146, foreB: 126, armF: [2, 1.7], foreF: [0, 1.5], sword: [2, 1.25], FF: [36, 0, 0], FB: [-28, 0, 26] }, sword],
      // Throws the sword arm over in a rainbow
      up: [{ body: [10, 0, 11], head: 4, ...back, armF: 10, foreF: 20, sword: [30, 1] }, { up: 3, body: [-8, 0, -4], head: -22, ...back, armF: [-88, 1.5], foreF: [-90, 1.4], sword: [-92, 1.3], jaw: 10, FB: [4, 0, 0] }, { up: 1, body: [-12, 0, 0], head: -14, ...back, armF: [-150, 1.2], foreF: [-160, 1.2], sword: [-170, 1.2] }, { ...sword, at: 1.4 }],
      // Turns his back and sweeps with the tail end: low spin, one leg out
      down: [0, 0, 0, { trail: ['footF'], front: ['legF', 'footF'], keys: [[0, 'rest'], [0.7, { go: -2, body: [30, -2, 16], head: [-10, 0, 4], armF: 120, foreF: 100, sword: 180, armB: 80, foreB: 90, FF: [-30, 0, 0], FB: [4, 0, 0] }], [1, { go: 4, wide: 0.3, body: [34, 0, 17], head: -10, armF: 120, foreF: 100, sword: 180, armB: 80, foreB: 90, FF: [30, -1, -10], FB: [6, 0, 0] }, 'in'], [1.5, { go: 9, body: [-26, -8, 18], head: 20, armF: 150, foreF: 120, sword: 176, armB: 110, foreB: 96, FF: [42, -2, -22], FB: [-4, 0, 0] }, 'line'], [2.2, { go: 8, body: [-22, -6, 16], head: 14, armF: 146, foreF: 116, sword: 176, armB: 110, foreB: 96, FF: [34, -6, -22], FB: [-2, 0, 0] }], [3, 'rest', 'both']] }],
      // Sword from the floor to the sky
      heavy: [{ go: -5, body: [28, -2, 14], head: -8, armB: 20, foreB: -10, armF: 150, foreF: 150, sword: [165, 1.1], FF: [6, 0, 0], FB: [-8, 0, 0] }, { go: 10, up: 5, body: [-6, 6, -5], head: -16, ...back, armF: [-20, 1.6], foreF: [-40, 1.5], sword: [-50, 1.5], jaw: 12, FF: [10, -2, 0], FB: [-4, 8, 50] }, { go: 8, up: 7, body: [-18, 4, -6], head: -20, ...back, armF: [-84, 1.5], foreF: [-104, 1.4], sword: [-124, 1.4], FF: [4, 6, 30], FB: [-4, 8, 60] }, SWORD],
      // Spins all the way around and brings the blade through at the end
      heavyside: [0, 0, 0, { ...SWORD, keys: [[0, 'rest'], [0.55, { go: -12, body: [-20, -4, 11], head: 16, armB: -6, foreB: -20, armF: 190, foreF: 200, sword: [206, 1.2], FF: [-8, 0, 0], FB: [-12, 0, 0] }], [0.75, { go: -12, body: [-22, -4, 12], head: 18, armB: -6, foreB: -20, armF: 192, foreF: 202, sword: [208, 1.2], FF: [-8, 0, 0], FB: [-12, 0, 0] }, 'line'], [0.9, { go: 0, up: 4, wide: -1, body: [10, 0, 2], armF: [180, 1.3], foreF: [180, 1.3], sword: [180, 1.3], armB: 90, foreB: 70, FF: [4, -14, 20], FB: [4, -10, 20] }, 'in'], [1.15, { go: 18, body: [28, 6, 8], head: -22, armB: 160, foreB: 140, armF: [6, 1.8], foreF: [2, 1.6], sword: [-2, 1.5], FF: [40, 0, 0], FB: [-32, 0, 28] }, 'line'], [2, { go: 18, body: [34, 6, 11], head: -26, armB: 164, foreB: 144, armF: [44, 1.4], foreF: [54, 1.3], sword: [70, 1.3], FF: [40, 0, 0], FB: [-32, 0, 28] }], [3, 'rest', 'both']] }],
      // Shield up like a battering ram, straight overhead
      heavyup: [{ up: 0, body: [20, -2, 17], head: [-10, 0, 4], armB: [80, 0.9], foreB: [30, 0.9], armF: 130, foreF: 120, sword: 160, FF: [6, 0, 0], FB: [-6, 0, 0] }, { up: 14, body: [-8, 0, -6], head: [-26, -2, 4], armB: [-88, 2.1], foreB: [-90, 2], armF: [120, 1.2], foreF: 110, sword: [120, 1.1], jaw: 12, FF: [-2, 8, 50], FB: [6, 10, 50] }, { up: 9, body: [-6, 0, -4], head: -20, armB: [-94, 1.8], foreB: [-90, 1.7], armF: 120, foreF: 110, sword: 120, FF: [-2, 8, 40], FB: [6, 8, 40] }, { trail: ['shield'], front: guard, big: 1, long: 14, at: 1.4 }],
      // Drives the sword into the floor with both paws and all his weight
      heavydown: [{ up: 13, body: [-10, 0, -4], head: [-10, 0, 0], armF: [-60, 1.2], foreF: [-80, 1.1], sword: [90, 1], armB: -70, foreB: -90, FF: [0, -14, 20], FB: [4, -14, 30] }, { up: 0, body: [22, 2, 18], head: [4, 2, 6], armF: [34, 1.4], foreF: [60, 1.2], sword: [90, 0.55], armB: [40, 1.2], foreB: [70, 1], FF: [22, 0, 0], FB: [-20, 0, 0], wide: 1.06 }, { up: 0, body: [22, 2, 16], head: [8, 2, 4], armF: [34, 1.3], foreF: [60, 1.2], sword: [90, 0.6], armB: [40, 1.2], foreB: [70, 1], FF: [22, 0, 0], FB: [-20, 0, 0] }, { trail: ['sword'], big: 1, long: 12 }],

      // Shakes himself dry
      air: [0, 0, 0, { trail: ['earTip', 'tail'], long: 6, keys: [[0, 'rest'], [0.7, { ...tuck, body: [10, 0, 4], head: 6 }], ...[1, 1.2, 1.4, 1.6, 1.8, 2].map((at, k) => [at, { wide: k % 2 ? -0.75 : 1, body: [k % 2 ? 14 : -10, 0, 0], head: [k % 2 ? -34 : 34, 0, 0], jaw: 12, armF: k % 2 ? 200 : 140, foreF: k % 2 ? 210 : 150, sword: k % 2 ? 200 : 160, armB: k % 2 ? -20 : 40, foreB: k % 2 ? -30 : 30, earF: k % 2 ? 40 : 160, earB: k % 2 ? 150 : 20, FF: [6, -10, 10], FB: [-6, -10, 20], tail: k % 2 ? 120 : 240 }, 'line']), [3, 'rest', 'both']] }],
      airside: [{ body: [-10, 0, 4], ...back, armF: -120, foreF: -100, sword: -140, FF: [-4, -14, 10], FB: [4, -12, 20] }, { go: 6, turn: 8, body: [16, 2, 0], head: -16, ...back, armF: [6, 1.6], foreF: [10, 1.4], sword: [14, 1.3], FF: [10, -10, 0], FB: [-14, -6, 50] }, { go: 5, turn: 10, body: [18, 2, 0], head: -16, ...back, armF: [60, 1.3], foreF: [80, 1.2], sword: [100, 1.2], FF: [8, -10, 0], FB: [-14, -6, 50] }, sword],
      // Kicks out behind with both legs, like a dog done with the grass
      airback: [{ ...tuck, go: 3, body: [40, 0, 4], head: -20 }, { go: -4, turn: 16, body: [56, 10, 0], head: [-50, 4, 0], armF: [60, 1.1], foreF: [40, 1.1], sword: 20, armB: [50, 1.1], foreB: [30, 1.1], jaw: 10, FF: [-68, -30, 80], FB: [-40, -40, 84] }, { go: -3, turn: 12, body: [50, 8, 0], head: [-46, 4, 0], armF: 70, foreF: 50, sword: 30, armB: 60, foreB: 40, FF: [-56, -28, 70], FB: [-32, -34, 76] }, { trail: ['footF', 'footB'], front: ['legF', 'footF', 'legB', 'footB'], big: 1 }],
      // Snaps at something above him
      airup: [{ body: [16, 0, 5], head: [20, 0, 4], armF: 120, foreF: 100, sword: 160, armB: 60, foreB: 20, FF: [0, -14, 10], FB: [4, -14, 20] }, { up: 5, body: [-20, 0, -4], head: [-62, 2, -6, 1.15], jaw: 28, grip: 0, mouth: 1, bite: [-90, 1.15], armF: 150, foreF: 140, armB: 130, foreB: 120, FF: [2, 4, 30], FB: [-6, 0, 50] }, { up: 3, body: [-16, 0, -2], head: [-56, 0, -4], jaw: 0, grip: 0, mouth: 1, bite: [-110, 1.1], armF: 150, foreF: 140, armB: 130, foreB: 120, FF: [2, 2, 30], FB: [-6, 0, 50] }, { trail: ['bite'], at: 1.3 }],
      // Digs on their head
      airdown: [0, 0, 0, { trail: ['pawF', 'pawB'], long: 7, front: ['armB', 'foreB', 'armF', 'foreF'], keys: [[0, 'rest'], [0.7, { ...paws, up: 5, FF: [-20, -24, 40], FB: [0, -20, 40] }], ...[1, 1.2, 1.4, 1.6, 1.8, 2].map((at, k) => [at, { ...paws, up: 6, body: [64, 0, 4], head: [-20, 6, 0], armF: k % 2 ? [40, 1.2] : [100, 1.8], foreF: k % 2 ? [150, 1] : [96, 1.8], armB: k % 2 ? [100, 1.8] : [40, 1.2], foreB: k % 2 ? [96, 1.8] : [150, 1], FF: [-26, -24, 50], FB: [-6, -22, 50] }, 'line']), [3, 'rest', 'both']] }],
      // A cartwheel of sword and shield
      airheavy: [0, 0, 0, { trail: ['sword', 'shield'], big: 1, long: 7, keys: [[0, 'rest'], [0.75, { ...tuck, turn: -40 }], [1, { turn: 0, armF: [180, 1.5], foreF: [180, 1.4], sword: [180, 1.3], armB: [0, 1.5], foreB: [0, 1.4], FF: [4, -14, 20], FB: [2, -14, 20] }, 'in'], [2.15, { turn: 540, armF: [180, 1.5], foreF: [180, 1.4], sword: [180, 1.3], armB: [0, 1.5], foreB: [0, 1.4], FF: [4, -14, 20], FB: [2, -14, 20] }, 'line'], [2.6, { turn: 720, ...tuck }], [3, 'rest', 'both']] }],
      airheavyside: [{ go: -6, up: 3, turn: -26, body: -16, head: 12, armF: [-130, 1.2], foreF: [-150, 1.2], sword: [-170, 1.3], armB: -40, foreB: -60, FF: [-4, -18, 20], FB: [-8, -8, 50] }, { go: 11, turn: 18, body: 18, head: -20, armF: [4, 1.7], foreF: [8, 1.5], sword: [12, 1.6], armB: 150, foreB: 130, jaw: 12, FF: [10, -14, 10], FB: [-12, -8, 60] }, { go: 8, turn: 30, body: 20, head: -20, armF: [60, 1.4], foreF: [80, 1.3], sword: [96, 1.4], armB: 150, foreB: 130, FF: [6, -14, 20], FB: [-12, -8, 60] }, SWORD],
      airheavyup: [0, 0, 0, { ...SWORD, keys: [[0, 'rest'], [0.75, { body: [22, 0, 9], head: 4, armF: 130, foreF: 120, sword: 140, armB: 60, foreB: 20, FF: [-4, -14, 20], FB: [6, -14, 20] }], [1.2, { up: 8, body: [-4, 0, -4], head: -18, armF: [-88, 1.7], foreF: [-90, 1.6], sword: [-90, 1.6], armB: 110, foreB: 96, FF: [-8, 6, 40], FB: [8, 10, 40] }, 'in'], [1.6, { up: 10, wide: -1, body: [-4, 0, -4], head: -18, armF: [-92, 1.7], foreF: [-90, 1.6], sword: [-90, 1.6], armB: 110, foreB: 96, FF: [-8, 6, 40], FB: [8, 10, 40] }, 'line'], [2, { up: 8, wide: 1, body: [-4, 0, -4], head: -18, armF: [-88, 1.7], foreF: [-90, 1.6], sword: [-90, 1.5], armB: 110, foreB: 96, FF: [-8, 6, 40], FB: [8, 10, 40] }, 'line'], [3, 'rest', 'both']] }],
      // Rides the sword down like a pogo stick
      airheavydown: [{ up: 10, body: [-8, 0, -2], head: [6, 0, 0], armF: [-40, 1.1], foreF: [-60, 1], sword: [90, 1], armB: -60, foreB: -80, FF: [0, -20, 20], FB: [8, -20, 20] }, { up: 5, body: [20, 0, 2], head: [16, 2, 2], armF: [50, 1.2], foreF: [80, 1.3], sword: [90, 1.8], armB: [60, 1.1], foreB: [84, 1], FF: [-10, -22, 30], FB: [18, -22, 10], wide: 0.94, tall: 1.05 }, { up: 4, body: [18, 0, 3], head: [16, 2, 3], armF: [50, 1.2], foreF: [80, 1.3], sword: [90, 1.6], armB: [60, 1.1], foreB: [84, 1], FF: [-10, -20, 30], FB: [18, -20, 10] }, { trail: ['sword'], big: 1, long: 12 }],

      // Shield charge: head down, all of him behind it
      big: [{ go: -9, body: [-10, -6, 12], head: 10, armB: [20, 1], foreB: [-20, 1], armF: 180, foreF: 190, sword: 200, FF: [10, 0, 0], FB: [-14, 0, 0] }, { go: 15, body: [40, 6, 11], head: [-20, 0, 4], armB: [-2, 1.7], foreB: [-6, 1.5], armF: [186, 1.2], foreF: [190, 1.1], sword: [184, 1.1], FF: [30, 0, 0], FB: [-40, -4, 50] }, { go: 14, body: [36, 5, 10], head: [-18, 0, 4], armB: [2, 1.6], foreB: [-2, 1.4], armF: [184, 1.2], foreF: [188, 1.1], sword: [184, 1.1], FF: [30, 0, 0], FB: [-40, -6, 60] }, { trail: ['shield'], front: guard, big: 1, long: 14 }],
      // Grabs them with his teeth, shakes them like a toy, and lets go
      throw: [0, 0, 0, { front: ['head', 'jaw', 'earF'], cut: [0.7, 2.7], keys: [[0, 'rest'], [0.8, { go: -2, body: [4, 0, 8], head: [10, -2, 2], jaw: 26, armF: 130, foreF: 100, sword: 160, armB: 110, foreB: 70 }], [1.1, { go: 9, body: [34, 6, 6], head: [-24, 6, 0, 1.1], jaw: 26, armF: 170, foreF: 150, sword: 180, armB: 120, foreB: 90, FF: [18, 0, 0] }, 'in'], ...[1.9, 2.1, 2.25, 2.4].map((at, k) => [at, { go: 8, body: [24 + (k % 2) * 8, 4, 6], head: [k % 2 ? 16 : -44, 4, 0], jaw: 0, armF: 160, foreF: 140, sword: 176, armB: 120, foreB: 90, FF: [18, 0, 0], tail: k % 2 ? 130 : 240 }, 'line']), [2.6, { go: 5, body: [-22, -4, 2], head: [-40, 0, -4], jaw: 20, armF: 150, foreF: 120, sword: 170, armB: 120, foreB: 90, FF: [16, 0, 0], FB: [-10, 0, 0] }], [3, 'rest', 'both']] }],
    },

    specials: {
      // Winds up like a discus thrower, a full turn, and lets it fly
      fetch: { trail: ['shield'], cut: [5, 9], big: 1, front: guard, keys: [[0, 'rest'], [5, { go: -4, body: [-20, -4, 10], head: 14, armB: [176, 1.2], foreB: [170, 1.2], armF: 60, foreF: 20, sword: 0, FF: [-2, -8, 0], FB: [-10, 0, 0] }], [7, { go: 1, wide: -0.9, body: [6, 0, 6], armB: [170, 1.3], foreB: [170, 1.3], armF: 140, foreF: 120, sword: 160, FF: [8, -8, 0] }, 'line'], [9.5, { go: 8, body: [24, 6, 3], head: -20, armB: [0, 1.9], foreB: [0, 1.7], armF: 170, foreF: 180, sword: 190, jaw: 14, FF: [26, 0, 0], FB: [-18, -4, 34] }, 'line'], [16, { go: 8, body: [28, 6, 4], head: -26, armB: [20, 1.5], foreB: [30, 1.4], armF: 166, foreF: 176, sword: 186, jaw: 16, FF: [26, 0, 0], FB: [-18, -6, 40] }], [26, 'rest', 'both']] },
      // Two claws to his lips: a whistle
      recall: { keys: [[0, 'rest'], [4, { body: [4, 0, 5], head: [6, 0, 0], armB: [-40, 1.1], foreB: [-70, 1.3], FF: [6, 0, 0] }], [9, { body: [10, 2, 9], head: [2, 0, 0], armB: [-36, 1.1], foreB: [-70, 1.3], armF: 140, foreF: 120, sword: 160, FF: [8, 0, 0], FB: [-8, 0, 6] }, 'line'], [18, 'rest', 'both']] },
      recall1: { keys: [[0, { armB: [-40, 1.1], foreB: [-70, 1.3] }], [9, { body: [-4, 0, 0], head: [-10, 0, 0], jaw: 10, armB: [-40, 1.1], foreB: [-72, 1.3] }], [13, { body: [-6, 0, 0], head: [-8, 0, 0], jaw: 14, armB: [-30, 1.5], foreB: [-30, 1.4] }], [18, 'rest', 'both']] },
      // Crouches, wiggles his behind, then goes
      leap: { trail: ['bite'], cut: [5.5, 60], long: 12, big: 1, keys: [[0, { ...gallop(0), up: 0, body: [50, -4, 15], head: [-52, 4, 0], armF: [70, 1], foreF: [100, 0.8], armB: [60, 1], foreB: [96, 0.8], FF: [4, 0, 0], FB: [4, 0, 0] }], [5, { ...gallop(0), go: -4, up: 0, body: [42, -8, 17], head: [-46, 2, 0], armF: [40, 1.1], foreF: [60, 1], armB: [30, 1.1], foreB: [54, 1], FF: [0, 0, 0], FB: [0, 0, 0], tail: 250 }], [8, { ...gallop(1), turn: -8 }, 'in'], [60, { ...gallop(1), turn: -4 }, 'line']] },

      // Gallops with the sword in his teeth
      zoomies: { trail: ['bite'], cut: [7, 40], long: 10, loop: [7, 200, 12], keys: [[0, 'rest'], [4, { ...gallop(0), go: -5, up: 0, body: [48, -6, 15], head: [-50, 4, 0], armF: [50, 1.1], foreF: [70, 1], armB: [40, 1.1], foreB: [64, 1], FF: [2, 0, 0], FB: [2, 0, 0] }], [7, gallop(0)], [13, gallop(1), 'both'], [19, gallop(0), 'both']] },
      // Skids on all four paws, back end sliding past the front
      zoomies1: { keys: [[0, gallop(0)], [3, { ...paws, go: -3, body: [34, -8, 14], head: [-40, 2, 0], armF: [30, 1.3], foreF: [44, 1.3], armB: [24, 1.3], foreB: [40, 1.3], FF: [22, 0, -10], FB: [16, 0, -10], tail: 130, jaw: 14 }], [6, { ...paws, wide: 0.35, body: [44, 0, 12], head: [-46, 4, 0], armF: [70, 1.2], foreF: [80, 1.1], armB: [70, 1.2], foreB: [80, 1.1], FF: [6, 0, 0], FB: [6, 0, 0] }, 'line'], [9, { ...gallop(0), wide: -0.8 }, 'line']] },
      zoomies2: { keys: [[0, gallop(0)], [5, { ...paws, go: -3, body: [30, -8, 14], head: [-38, 2, 0], armF: [30, 1.3], foreF: [44, 1.3], armB: [24, 1.3], foreB: [40, 1.3], FF: [22, 0, -10], FB: [16, 0, -10], tail: 130 }], [12, 'rest', 'both']] },
      // Springs jaws first and clamps down
      bite: { trail: ['bite'], cut: [3, 18], big: 1, long: 12, keys: [[0, { ...gallop(0) }], [4, { ...gallop(1), turn: -14, head: [-56, 10, -6, 1.1], jaw: 30 }, 'in'], [12, { ...gallop(1), turn: 10, head: [-44, 12, -4, 1.1], jaw: 26 }, 'line'], [16, { ...gallop(1), turn: 24, body: [44, 6, 2], head: [-20, 12, 0, 1.1], jaw: -4, armF: [80, 1], foreF: [110, 1], armB: [70, 1], foreB: [100, 1] }, 'in'], [34, 'rest', 'both']] },

      // Corkscrews up behind the point of the sword
      fang: { ...SWORD, cut: [4, 17], keys: [[0, 'rest'], [4, { body: [26, 0, 17], head: [-6, 0, 4], armB: 60, foreB: 20, armF: 130, foreF: 130, sword: 140, FF: [6, 0, 0], FB: [-6, 0, 0] }], [7, { up: 4, body: [-6, 2, -5], head: -22, armB: 110, foreB: 90, armF: [-70, 1.7], foreF: [-80, 1.6], sword: [-86, 1.6], jaw: 14, FF: [-2, 8, 50], FB: [6, 10, 50] }, 'in'], [11, { up: 4, wide: -1, body: [-6, 2, -5], head: -22, armB: 110, foreB: 90, armF: [-96, 1.7], foreF: [-92, 1.6], sword: [-90, 1.6], jaw: 14, FF: [-2, 8, 50], FB: [6, 10, 50] }, 'line'], [16, { up: 4, wide: 1, body: [-8, 2, -4], head: -20, armB: 110, foreB: 90, armF: [-100, 1.6], foreF: [-110, 1.5], sword: [-120, 1.4], FF: [-2, 8, 50], FB: [6, 10, 50] }, 'line'], [26, { ...tuck, body: [10, 0, 2], head: 0 }], [44, 'rest', 'both']] },
      // Plants both feet on the shield, then flips over with the sword out
      fang1: { ...SWORD, cut: [2, 15], keys: [[0, { body: [20, 0, 12], head: -10, armF: 200, foreF: 190, sword: 180, armB: 160, foreB: 150, FF: [0, 4, 0], FB: [6, 4, 0] }], [3, { up: 2, body: [-10, 0, -6], head: -20, armF: [230, 1.2], foreF: [230, 1.2], sword: [220, 1.3], armB: -40, foreB: -60, FF: [-4, 14, 20], FB: [6, 14, 20] }, 'in'], [13, { turn: -360, ...tuck, armF: [150, 1.4], foreF: [160, 1.4], sword: [170, 1.5] }, 'line'], [26, { turn: -360 }, 'both']] },

      // Dirt flies out between his back legs
      dig: { trail: ['pawF', 'pawB'], cut: [2, 12], long: 6, front: ['armB', 'foreB', 'armF', 'foreF'], keys: [[0, 'rest'], [3, { ...paws, body: [60, 0, 14], head: [-34, 6, 0], armF: [60, 1.3], foreF: [70, 1.3], armB: [100, 1.1], foreB: [140, 1] }], ...[5, 7, 9].map((at, k) => [at, { ...paws, up: -k * 5, body: [66, 0, 15], head: [-20, 6, 2], armF: k % 2 ? [50, 1.3] : [110, 1.2], foreF: k % 2 ? [64, 1.4] : [150, 1.2], armB: k % 2 ? [110, 1.2] : [50, 1.3], foreB: k % 2 ? [150, 1.2] : [64, 1.4], FF: [-4, 0, 0], FB: [-4, 0, 0], tail: 240 }, 'line']), [12, { ...paws, turn: 60, up: -22, body: [66, 0, 0], head: [-10, 6, 0], armF: 60, foreF: 60, armB: 60, foreB: 60, FF: [-30, -20, 60], FB: [-20, -20, 60] }, 'in']] },
      // Out of the ground like a cork, spinning, dirt everywhere
      dig1: { trail: ['sword'], cut: [0, 12], big: 1, long: 13, keys: [[0, { up: -14, tall: 1.2, wide: 0.8, body: -4, head: [-30, 0, 0], armF: [-88, 1.4], foreF: [-90, 1.4], sword: [-90, 1.4], armB: 100, foreB: 90, FF: [-8, 10, 60], FB: [8, 10, 60] }], [4, { up: 4, tall: 1.12, wide: -0.9, body: -4, head: [-30, 0, 0], jaw: 20, armF: [-88, 1.6], foreF: [-90, 1.6], sword: [-90, 1.5], armB: 100, foreB: 90, FF: [-8, 10, 60], FB: [8, 10, 60] }, 'in'], [8, { up: 5, wide: 1, body: -8, head: [-30, 0, 0], jaw: 20, armF: [-94, 1.6], foreF: [-92, 1.6], sword: [-92, 1.5], armB: 100, foreB: 90, FF: [-8, 10, 60], FB: [8, 10, 60] }, 'line'], [15, { turn: -20, ...spread, body: -10, head: -20 }], [26, 'rest', 'both']] },
      // Ears back, straight down, nose first
      nosedive: { trail: ['nose'], cut: [8, 99], big: 1, long: 12, loop: [12, 999, 10], keys: [[0, 'rest'], [6, { up: 6, turn: -30, ...tuck, head: -10 }], [10, { turn: 140, wide: 1, body: [-20, 0, 0], head: [-14, 0, -4], armF: [100, 1.2], foreF: [96, 1.2], sword: 90, grip: 0, armB: [96, 1.2], foreB: [92, 1.2], held: 1, FF: [-18, 6, 60], FB: [2, 8, 60] }, 'in'], [12, { turn: 150, body: [-20, 0, 0], head: [-14, 0, -4], armF: [100, 1.2], foreF: [96, 1.2], grip: 0, armB: [96, 1.2], foreB: [92, 1.2], FF: [-18, 6, 60], FB: [2, 8, 60] }], [17, { turn: 150, wide: -1, body: [-20, 0, 0], head: [-14, 0, -4], armF: [100, 1.2], foreF: [96, 1.2], grip: 0, armB: [96, 1.2], foreB: [92, 1.2], FF: [-18, 6, 60], FB: [2, 8, 60] }, 'line'], [22, { turn: 150, body: [-20, 0, 0], head: [-14, 0, -4], armF: [100, 1.2], foreF: [96, 1.2], grip: 0, armB: [96, 1.2], foreB: [92, 1.2], FF: [-18, 6, 60], FB: [2, 8, 60] }, 'line']] },

      // Breathes all the way in, chest out, and lets go with his whole body
      howl: { keys: [[0, 'rest'], [10, { body: [18, -2, 12], head: [26, -2, 4], jaw: 0, armF: 110, foreF: 130, sword: 170, armB: 70, foreB: 100, FF: [4, 0, 0], FB: [-6, 0, 0] }], [12, { body: [18, -2, 13], head: [28, -2, 5], jaw: 0, armF: 110, foreF: 130, sword: 170, armB: 70, foreB: 100, FF: [4, 0, 0], FB: [-6, 0, 0] }, 'line'], [15, { ...howl, up: 2, tall: 1.06 }, 'in'], [30, { ...howl, head: [-50, -2, 4], jaw: 28 }, 'line'], [44, 'rest', 'both']], live(v, slot, p, clock, u) { if (u > 14 && u < 32) { v[slot.head] += Math.sin(clock * 2.4) * 3; v[slot.jaw] += Math.sin(clock * 1.9) * 5; } } },

      pounce: { trail: ['sword', 'shield'], cut: [6, 21], big: 1, long: 13, front: ['armB', 'foreB'], keys: [[0, 'rest'], [5, { go: -6, body: [40, -6, 15], head: [-36, 0, 0], armF: 150, foreF: 120, armB: 130, foreB: 100, FF: [6, 0, 0], FB: [-8, 0, 0], jaw: 14 }], [9, { turn: -10, body: [30, 6, 0], head: [-26, 4, 0], jaw: 26, armF: [-60, 1.6], foreF: [-40, 1.5], armB: [-50, 1.6], foreB: [-30, 1.5], FF: [-24, -8, 60], FB: [-36, -10, 60] }, 'in'], [15, { turn: 14, body: [40, 8, 2], head: [-30, 4, 0], jaw: 10, armF: [30, 1.6], foreF: [50, 1.5], armB: [36, 1.6], foreB: [56, 1.5], FF: [-24, -8, 60], FB: [-36, -10, 60] }, 'in'], [22, { turn: 6, body: [30, 4, 2], head: -20, armF: [90, 1.2], foreF: [110, 1.2], armB: [80, 1.2], foreB: [100, 1.2], FF: [-4, -8, 20], FB: [-14, -8, 40] }], [34, 'rest', 'both']] },

      // Kneels to the moon like a knight, then it takes him
      moonrise: { front: [], keys: [[0, 'rest'], [8, { body: [18, -2, 17], head: [18, 0, 4], armF: [60, 1.1], foreF: [86, 1], sword: [90, 0.7], armB: 80, foreB: 40, FF: [14, 0, 0], FB: [-12, 0, 20] }], [20, { body: [20, -2, 18], head: [24, 0, 5], armF: [60, 1.1], foreF: [86, 1], sword: [90, 0.7], armB: 80, foreB: 40, FF: [14, 0, 0], FB: [-12, 0, 20] }, 'line'], [34, { up: 8, body: [30, 0, 4], head: [40, 0, 4], armF: 130, foreF: 40, sword: 120, armB: 140, foreB: 30, FF: [-4, 6, 40], FB: [4, 6, 40] }, 'both'], [40, { up: 12, body: [36, 0, 4], head: [44, 0, 4], armF: 140, foreF: 20, armB: 150, foreB: 10, FF: [-4, 6, 40], FB: [4, 6, 40] }, 'line'], [44, { up: 12, body: [-24, 0, -4], head: [-50, 0, 0], jaw: 30, armF: [210, 1.4], foreF: [170, 1.3], armB: [-20, 1.4], foreB: [-50, 1.3], FF: [16, 6, 20], FB: [-14, 6, 40] }, 'in'], [62, { up: 6, body: [-20, 0, -4], head: [-54, 0, 0], jaw: 34, armF: [204, 1.4], foreF: [160, 1.3], armB: [-14, 1.4], foreB: [-44, 1.3], FF: [16, 2, 10], FB: [-14, 2, 20] }, 'line'], [72, 'rest', 'both']],
        live(v, slot, p, clock, u) { if (u > 22 && u < 40) v[slot.go] += Math.sin(clock * 2.7) * (u - 22) * 0.16; } }, // shaking harder and harder
    },

    // Runs on top of every pose: what he carries, how fast the tail goes, and the wolf.
    always(v, slot, p, clock, name) {
      const wolf = p.wolf > 0, happy = p.caught || name === 'win' ? 30 : p.bare ? 20 : 9;
      if (!p.stun) v[slot.tail] += Math.sin(clock * (p.caught || name === 'win' ? 1 : 0.42)) * happy;
      if (p.bare) v[slot.held] = 0;
      v[slot.shield] = -v[slot.body] - v[slot.armB] - v[slot.foreB]; // the paw on it stays upright
      if (p.caught && !p.move) { const k = p.caught / 14; v[slot.armB] -= 50 * k; v[slot.go] -= 4 * k * k; v[slot.head] -= 14 * k; v[slot.jaw] += 14 * k; }
      if (!wolf) return;
      v[slot.knight] = 0; v[slot.wolf] = 1; v[slot.held] = 0; v[slot.grip] = 0; v[slot.mouth] = 0;
      v[slot.wide] *= 1.14; v[slot.tall] *= 1.1;
      v[slot.body] += 9; v[slot.head] -= 5; v[slot.jaw] += 5;
    },
    // A wolf has no sword: the claws leave the trails.
    swapTip: (p, tip) => (p.wolf > 0 ? { sword: 'clawF', shield: 'clawB', bite: 'fang' }[tip] || tip : p.bare && tip === 'shield' ? 'pawB' : tip),
  };

  if (typeof module !== 'undefined') module.exports = { wiggles: poses }; else (root.Poses = root.Poses || {}).wiggles = poses;
})(typeof self !== 'undefined' ? self : this);
