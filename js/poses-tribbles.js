// How Tribbles moves: he doesn't. The cushion does the traveling, the paws come out by themselves, and he hardly wakes up for any of it.
// How to read a pose: see puppet.js. How the lists work: see acting.js. The giant paws are drawn in tribbles-art.js.
(function (root) {
  'use strict';
  const paws = ['armF', 'foreF'], feet = ['legF', 'shinF'], both = ['armB', 'foreB', 'armF', 'foreF'];
  // Curled up, nose under tail
  const loaf = { body: [16, 0, -4], head: [34, -8, 12], hat: [10, 0, 0], armF: 70, foreF: 140, armB: 70, foreB: 140, legF: 40, shinF: 10, legB: 40, shinB: 10, tail1: 60, tail2: 10, cape2: 150 };
  // Chin on the paws
  const curl = { body: [4, 0, 2, 0.98], head: [12, 2, 14], hat: [4, 0, 0], armF: 34, foreF: 4, armB: 20, foreB: 0, tail1: 166, tail2: 40, cape2: 150 };
  // Leaning back like it's a sofa, paws on his belly, feet up
  const belly = { body: [-52, 6, 0], head: [38, 2, 6], hat: [6, 0, 0], armF: 30, foreF: -20, armB: 40, foreB: -30, legF: [-14, 1.15], shinF: [-34, 1.1], legB: [6, 1.15], shinB: [-50, 1.1], tail1: 150, tail2: 100, cape2: 130 };
  // Stretched out, claws first
  const pounce = { ride: 1, body: [10, 6, -8], head: [-14, 6, 0], awake: 1, armF: [-4, 1.7], foreF: [0, 1.5], armB: [-14, 1.7], foreB: [-6, 1.5], legF: [150, 1.3], shinF: [165, 1.5], legB: [158, 1.3], shinB: [170, 1.5], tail1: 178, tail2: 170, cape2: 176 };
  const spooked = { awake: 1, jaw: 22, body: [-6, 0, -20, 1.24], head: [-10, 0, -4], armF: [96, 1.5], foreF: [84, 1.4], armB: [70, 1.5], foreB: [80, 1.4], legF: [110, 1.5], shinF: [90, 1.5], legB: [80, 1.4], shinB: [90, 1.4], tail1: [-120, 1.1], tail2: [-92, 1.6], hat: [-8, -4, -14], cape2: -160 };

  const poses = {
    base: { up: 4 },
    // Snores
    idle: { len: 130, keys: [{ body: [0, 0, 0, 1], head: [0, 0, 0] }, { up: 5.4, body: [0, 0, -1, 1.05], head: [-3, 0, -1], tail2: -104 }, { up: 4.6, body: [0, 0, 0, 1.01], head: [5, 0, 2], tail2: -88 }] },
    // Leans, and the cushion goes
    run: { len: 90, keys: [{ up: 4, cush: 7, body: [6, 0, 0], head: [2, 2, 0], tail1: -164, tail2: -150, cape2: 172 }, { up: 6, cush: 10, body: [8, 0, -1], head: [6, 2, 1], tail1: -172, tail2: -168, cape2: 184 }] },
    rise: { up: 3, cush: -14, body: [-8, 0, 1], head: [6, 0, 2], tail1: 150, tail2: 120, cape2: 120 },
    fall: { len: 40, keys: [{ up: 4, cush: 6, body: [2, 0, -3], head: [-4, 0, -2], armF: 20, foreF: 0, tail1: -120, tail2: -100, cape2: -160 }, { up: 4, cush: 3, body: [0, 0, -4], head: [-4, 0, -2], armF: 14, foreF: -8, tail1: -114, tail2: -84, cape2: -166 }] },
    // Rolls over and gets comfortable up here
    float: { len: 110, keys: [{ up: 4, ...belly }, { up: 6, ...belly, body: [-54, 6, -1, 1.05], head: [44, 2, 7], shinF: [-60, 1.1], shinB: [-26, 1.1], tail2: 130 }] },
    airjump: { len: 22, keys: [{ up: 0, wide: 1.1, tall: 0.86 }, { up: 7, cush: [360, 0, 0], body: [-4, 0, -8], head: -4 }, { up: 4, cush: 360 }] },
    wall: { body: [-10, 0, -4], cush: -80, head: 14, armF: [-30, 1.2], foreF: [-20, 1.2], armB: [-50, 1.2], foreB: [-40, 1.2], tail1: 140, tail2: 100 },
    roll: { up: 2, ride: 0, ...loaf, spin: 1 },
    // Hides behind the cushion
    block: { len: 80, front: ['cush'], keys: [{ up: 1, cush: [-82, 40, -30], body: [-4, -10, 10], head: [8, -6, 6], armF: 10, foreF: -10 }, { up: 1, cush: [-80, 40, -31], body: [-4, -10, 10, 1.03], head: [11, -6, 7], armF: 12, foreF: -8 }] },
    dash: { len: 12, once: 1, keys: [{ go: -4, cush: -12, body: [-10, -4, 0], head: -8 }, { go: 6, wide: 1.14, cush: 12, body: [16, 4, 2], head: [10, 4, 2], tail1: 178, tail2: 176, cape2: 178, hat2: -20, hat3: -30 }, { go: 3, cush: 4, body: 4, tail1: -170, tail2: -160 }] },
    parry: { len: 15, once: 1, front: paws, keys: [{ body: [-12, -4, -2], armF: -90, foreF: -110, head: -8 }, { go: 4, awake: 1, body: [8, 2, 0], armF: [-10, 1.6], foreF: [-10, 1.4] }, { go: 3, awake: 1, armF: [20, 1.3], foreF: [30, 1.2] }, { awake: 0 }] },
    land: { up: 1, wide: 1.1, tall: 0.86, cush: 0, head: [4, 0, 4] },
    hurt: { awake: 1, go: -2, cush: -16, body: [-18, -6, -6], head: [-20, -2, 0], jaw: 20, armF: -20, foreF: -40, armB: -40, foreB: -60, tail1: -150, tail2: [-120, 1.3], hat: [-14, -4, -8] },
    launched: { ...belly, awake: 1, ride: 0, body: [-30, 0, 0], head: [10, 0, 0], jaw: 18, armF: [-14, 1.2], foreF: 10, armB: [160, 1.2], foreB: 190, legF: 60, shinF: 30, legB: 90, shinB: 70 },
    pinned: { len: 8, keys: [{ awake: 1, ride: 0, ...spooked, body: [-10, 0, 0, 1.1] }, { awake: 1, ride: 0, ...spooked, body: [-6, 0, 0, 1.1], head: -4 }] },
    // Goes back to sleep on the floor
    ko: { up: -4, ride: 0, ...curl, hat: [22, 0, 4], jaw: 14 },
    win: { len: 90, keys: [{ up: 5, ...belly, awake: 0 }, { up: 8, ...belly, body: [-58, 6, -2, 1.08], head: [30, 2, 2], jaw: 34, armF: [-16, 1.5], foreF: [-80, 1.7], armB: [-34, 1.6], foreB: [-90, 1.8] }] },
    cocoon: { len: 10, keys: [{ up: 2, ...loaf, ride: 0 }, { up: 2, ...loaf, ride: 0, body: [20, 0, -4] }] },

    moves: {
      // Bap. Bap. BapBapBap.
      light1: [{ armF: -40, foreF: -80, body: [-4, -1, 0] }, { go: 5, body: [6, 3, 0], armF: [0, 2.2], foreF: [8, 2.4] }, { go: 4, body: [5, 2, 0], armF: [20, 1.4], foreF: [50, 1.3] }, { front: paws, trail: ['pawF'], long: 6 }],
      light2: [{ armB: -50, foreB: -90, armF: 50, body: [4, 0, 0] }, { go: 7, body: [-3, 4, -2], armB: [-2, 2], foreB: [6, 2.1], armF: 60 }, { go: 6, body: [0, 3, 0], armB: [20, 1.4], foreB: [50, 1.3] }, { front: ['armB', 'foreB'], trail: ['pawB'], long: 6 }],
      light3: [0, 0, 0, { front: both, trail: ['pawF', 'pawB'], long: 5, big: 1, keys: [[0, 'rest'], [0.6, { go: -3, body: [-14, -3, -2], head: -4, awake: 1, armF: -70, foreF: -100, armB: -60, foreB: -90 }], [1, { go: 8, awake: 1, body: [10, 4, 0], armF: [-14, 2.2], foreF: [0, 2.2], armB: -70, foreB: -90 }, 'in'], [1.3, { go: 9, awake: 1, body: [6, 4, -2], armB: [-8, 2], foreB: [4, 2], armF: -60, foreF: -90 }], [1.65, { go: 10, awake: 1, body: [12, 5, 0], armF: [4, 2.3], foreF: [10, 2.2], armB: -50, foreB: -80 }], [2, { go: 10, body: [8, 5, 0], armB: [12, 1.8], foreB: [24, 1.6], armF: [30, 1.4], foreF: [50, 1.3] }], [3, 'rest', 'both']] }],
      // Turns his back on you. The tail does the rest
      side: [{ wide: 0.2, body: [0, 0, 0], tail1: 160, tail2: 90 }, { go: 6, wide: -1, body: [-6, 0, 0], tail1: [176, 2], tail2: [182, 2.1] }, { go: 5, wide: -1, tail1: [190, 1.5], tail2: [230, 1.4] }, { trail: ['tail'], at: 1.15 }],
      // Both paws up, like asking for something
      up: [{ body: [10, 0, 6], armF: 80, foreF: 40 }, { up: 8, body: [-34, 0, -4], head: -14, armF: [-22, 1.6], foreF: [-80, 2.1], armB: [-34, 1.7], foreB: [-86, 2.2] }, { up: 6, body: [-28, 0, -2], head: -10, armF: [-12, 1.5], foreF: [-60, 1.7], armB: [-24, 1.5], foreB: [-70, 1.7] }, { front: paws, trail: ['pawF', 'pawB'], at: 1.3 }],
      // The tail again, under your feet
      down: [0, 0, 0, { trail: ['tail', 'cush'], keys: [[0, 'rest'], [0.7, { cush: -8, body: [6, 0, 2], tail1: 120, tail2: 90 }], [1.2, { go: 4, up: 1, wide: -1, cush: 8, tail1: [160, 1.6], tail2: [172, 1.8] }, 'in'], [2, { go: 3, up: 1, wide: -1, tail1: [150, 1.5], tail2: [140, 1.5] }], [3, 'rest', 'both']] }],
      // Moves one paw in his sleep. Somewhere above him a much bigger one does the same
      heavy: [{ up: 3, body: [8, 0, 4], head: 8, armF: [96, 1.2], foreF: [110, 1.1] }, { up: 8, body: [-14, 0, -4], head: -8, armF: [-18, 1.7], foreF: [-76, 2] }, { up: 7, body: [-10, 0, -2], head: -6, armF: [-24, 1.6], foreF: [-92, 1.8] }, { front: paws }],
      heavyside: [{ go: -4, up: 5, body: [-16, -4, -2], head: -4, armF: [-140, 1.4], foreF: [-170, 1.3] }, { go: 5, up: 4, body: [12, 4, 0], head: 4, armF: [0, 1.9], foreF: [6, 1.7] }, { go: 4, body: [10, 3, 0], armF: [16, 1.7], foreF: [40, 1.4] }, { front: paws }],
      heavyup: [{ up: 2, body: [12, 0, 6], head: 8, armF: 90, foreF: 80, armB: 80, foreB: 80 }, { up: 9, ...belly, body: [-60, 4, -14], armF: [-20, 1.7], foreF: [-82, 2.2], armB: [-34, 1.8], foreB: [-88, 2.2] }, { up: 8, ...belly, body: [-60, 4, -13], armF: [-14, 1.5], foreF: [-60, 1.7] }, { front: both, at: 1.3 }],
      heavydown: [{ up: 14, cush: 0, body: [-20, 0, -8], head: -10, armF: [-20, 1.7], foreF: [-86, 2], armB: [-34, 1.7], foreB: [-94, 2] }, { up: 0, wide: 1.16, tall: 0.82, body: [6, 0, 2], head: 10, armF: [20, 1.6], foreF: [40, 1.4], armB: [10, 1.6], foreB: [40, 1.4] }, { up: 1, wide: 1.08, tall: 0.9, head: 8, armF: [26, 1.4], foreF: [40, 1.3] }, { front: both }],

      // Spins around on the cushion
      air: [0, 0, 0, { trail: ['tail', 'pawF'], long: 6, keys: [[0, 'rest'], [0.7, loaf], ...[1, 1.25, 1.5, 1.75, 2].map((at, k) => [at, { wide: k % 2 ? -1 : 1, tail1: [176, 1.4], tail2: [182, 1.4], armF: [0, 1.5], foreF: [0, 1.4] }, 'line']), [3, 'rest', 'both']] }],
      airside: [{ go: -2, body: [-12, 0, 0], armF: -90, foreF: -110 }, { go: 7, body: [14, 4, 0], cush: 10, armF: [-4, 1.9], foreF: [8, 1.8] }, { go: 6, body: [12, 4, 0], armF: [20, 1.6], foreF: [40, 1.5] }, { front: paws, trail: ['pawF'] }],
      // Bunny kick
      airback: [0, 0, 0, { trail: ['footF', 'footB'], big: 1, front: ['legB', 'shinB', ...feet], keys: [[0, 'rest'], [0.7, { ...belly, body: [-60, 0, -4], legF: 60, shinF: 200, legB: 80, shinB: 200 }], [1, { go: -5, wide: -1, body: [-50, -4, -6], head: 20, awake: 1, armF: 30, foreF: -40, legF: [10, 2.1], shinF: [0, 2.2], legB: [60, 1], shinB: [180, 1] }, 'in'], [1.5, { go: -5, wide: -1, body: [-50, -4, -6], head: 20, awake: 1, armF: 30, foreF: -40, legB: [6, 2.1], shinB: [0, 2.2], legF: [60, 1], shinF: [180, 1] }], [2, { go: -5, wide: -1, body: [-50, -4, -6], head: 20, awake: 1, armF: 30, foreF: -40, legF: [10, 1.7], shinF: [0, 1.7], legB: [14, 1.6], shinB: [4, 1.7] }], [3, 'rest', 'both']] }],
      airup: [{ ...belly, up: 2 }, { up: 8, ...belly, body: [-60, 4, -6], head: 24, armF: [-18, 1.6], foreF: [-78, 2], armB: [-34, 1.7], foreB: [-86, 2], legF: [-70, 1.5], shinF: [-80, 1.5] }, { up: 6, ...belly, armF: [-10, 1.4], foreF: [-50, 1.5] }, { trail: ['pawF', 'footF'], front: paws, at: 1.3 }],
      // Lands the cushion on their head
      airdown: [0, 0, 0, { trail: ['cush', 'cushB'], long: 6, keys: [[0, 'rest'], [0.75, { up: 10, cush: [0, 0, -10], body: [0, 0, -12], head: -6 }], [1.1, { up: 0, cush: [0, 0, 6], wide: 1.12, tall: 0.86, body: [0, 0, 2], head: [6, 0, 3] }, 'in'], [2, { up: 2, wide: 1.06, tall: 0.92 }], [3, 'rest', 'both']] }],
      airheavy: [0, 0, 0, { trail: ['cush', 'cushB'], big: 1, long: 8, keys: [[0, 'rest'], [0.75, { turn: -40, ...loaf }], [1, { turn: 0, ...loaf }, 'in'], [2.15, { turn: 600, ...loaf }, 'line'], [2.6, { turn: 720, ...loaf }], [3, 'rest', 'both']] }],
      airheavyside: [{ go: -4, turn: -14, body: [-14, -2, 0], armF: [-130, 1.4], foreF: [-160, 1.3] }, { go: 6, turn: 10, body: [12, 4, 0], armF: [0, 1.9], foreF: [6, 1.8] }, { go: 5, turn: 6, body: [10, 4, 0], armF: [20, 1.6], foreF: [40, 1.5] }, { front: paws }],
      airheavyup: [{ up: 0, ...belly }, { up: 8, ...belly, body: [-60, 4, -8], armF: [-20, 1.7], foreF: [-82, 2.2], armB: [-34, 1.8], foreB: [-88, 2.2] }, { up: 6, ...belly, armF: [-14, 1.5], foreF: [-60, 1.7] }, { front: both }],
      airheavydown: [{ up: 10, body: [-16, 0, -6], armF: [-26, 1.6], foreF: [-90, 1.8] }, { up: 6, body: [22, 4, -4], head: [10, 2, 0], cush: 14, armF: [70, 1.9], foreF: [86, 1.7] }, { up: 5, body: [18, 4, -3], head: [8, 2, 0], cush: 10, armF: [70, 1.6], foreF: [80, 1.5] }, { front: paws }],

      // Stands up for once: surfs
      big: [{ go: -7, cush: -16, body: [-18, -4, 0], head: -6 }, { go: 10, up: 5, awake: 1, cush: 12, body: [-34, -6, -22], head: [24, 4, 0], armF: [-10, 1.5], foreF: [-20, 1.4], armB: [170, 1.4], foreB: [190, 1.4], legF: [70, 1.5], shinF: [40, 1.2], legB: [100, 1.5], shinB: [60, 1.2], tail1: 178, tail2: 190, cape2: 178 }, { go: 9, up: 5, awake: 1, cush: 8, body: [-30, -6, -20], head: [20, 4, 0], armF: [-6, 1.4], foreF: [-10, 1.4], armB: [174, 1.4], foreB: [184, 1.4], legF: [74, 1.4], shinF: [40, 1.2], legB: [100, 1.4], shinB: [60, 1.2], tail1: 178, tail2: 190, cape2: 178 }, { trail: ['cush', 'cushB', 'hatTip'], big: 1, long: 12 }],
      // A hug. Then the back legs
      throw: [0, 0, 0, { front: [...feet, ...paws], trail: ['footF'], keys: [[0, 'rest'], [0.7, { go: 2, body: [-10, 0, 0], armF: [-30, 1.4], foreF: [-10, 1.4], armB: [-40, 1.4], foreB: [-10, 1.4] }], [1.2, { go: 9, awake: 1, body: [-40, 4, -6], head: 30, armF: [-20, 1.5], foreF: [30, 1.3], armB: [-30, 1.5], foreB: [20, 1.3], legF: [40, 1.2], shinF: [160, 1] }, 'in'], [1.6, { go: 7, awake: 1, body: [-50, 2, -8], head: 34, armF: [-20, 1.4], foreF: [30, 1.3], legF: [16, 1.6], shinF: [4, 1.6], legB: [60, 1], shinB: [180, 1] }], [2, { go: 7, awake: 1, body: [-50, 2, -8], head: 34, armF: [-20, 1.4], foreF: [30, 1.3], legB: [16, 1.6], shinB: [4, 1.6], legF: [60, 1], shinF: [180, 1] }], [2.3, { go: 5, awake: 1, body: [-56, 0, -8], head: 30, armF: -60, foreF: -30, legF: [6, 1.9], shinF: [0, 1.9], legB: [12, 1.9], shinB: [2, 1.9] }, 'in'], [3, 'rest', 'both']] }],
    },

    specials: {
      // Waves a paw, without looking
      knock: { front: paws, keys: [[0, 'rest'], [5, { body: [4, 0, 2], head: 6, armF: 90, foreF: 60 }], [9, { up: 6, body: [-8, 0, -2], head: -4, armF: [-14, 1.6], foreF: [-70, 1.7] }, 'in'], [16, { up: 5, armF: [-30, 1.4], foreF: [-20, 1.3] }], [24, 'rest', 'both']] },
      // Opens one eye, looks at you, and pushes it off
      swat: { front: paws, trail: ['pawF'], keys: [[0, 'rest'], [4, { awake: 1, body: [-8, -2, 0], head: 0, armF: [-90, 1.2], foreF: [-130, 1.1] }], [9, { awake: 1, go: 4, body: [10, 3, 0], head: 2, armF: [-10, 1.8], foreF: [4, 1.6] }, 'in'], [15, { awake: 1, go: 3, armF: [14, 1.5], foreF: [40, 1.3] }], [22, 'rest', 'both']] },
      // Wide awake now
      laser: { keys: [[0, 'rest'], [6, { awake: 1, body: [-4, 0, -2], head: [-6, 2, -2], armF: 60, foreF: 20, tail1: -120, tail2: -60 }], [160, { awake: 1, body: [-4, 0, -2], head: [-6, 2, -2], armF: 60, foreF: 20, tail1: -120, tail2: -60 }]], live(v, at, p, clock) { v[at.head] += Math.max(-24, Math.min(28, Math.atan2((p.ty - p.y) / 256 + 16, Math.abs(p.tx - p.x) / 256 + 8) * 40)); v[at.tail2] += Math.sin(clock * 0.5) * 30; } },
      laser1: { keys: [[0, { awake: 1, body: [16, 0, 2], head: [-10, 6, 6], armF: 40, foreF: 10, tail1: -130, tail2: -90 }], [9, { awake: 1, body: [18, -3, 2], head: [-12, 6, 8], armF: 40, foreF: 10, tail1: -130, tail2: -90 }]], live(v, at, p, clock) { v[at.body] += Math.sin(clock * 1.7) * 7; v[at.body + 1] += Math.sin(clock * 1.7) * 5; v[at.tail2] += Math.sin(clock * 1.1) * 40; } },
      laser2: { front: both, trail: ['pawF', 'pawB', 'hatTip'], big: 1, long: 11, keys: [[0, { go: -4, ...pounce, armF: 40, foreF: 20 }], [3, { ...pounce }, 'in'], [60, { ...pounce }]], live(v, at, p) { v[at.turn] += (Math.atan2(p.vy, Math.abs(p.vx) + 1) * 180) / Math.PI; } },
      // Cucumber
      spook: { trail: ['tail'], keys: [[0, 'rest'], [3, { up: 1, tall: 0.86, awake: 1, head: -6 }], [6, { up: 6, ...spooked, cush: [20, 0, 30] }, 'in'], [18, { up: 8, ...spooked, cush: [-10, 0, 14] }], [27, { up: 5, awake: 1, body: [-2, 0, -4, 1.08], tail2: [-92, 1.3] }], [44, 'rest', 'both']], live(v, at, p, clock) { if (p.time > 4 && p.time < 20) v[at.go] += Math.sin(clock * 2.6) * 1.4; } },
      nap: { keys: [[0, 'rest'], [8, { up: 2, ...curl }], [200, { up: 2, ...curl }]], live(v, at, p, clock) { v[at.body + 3] += Math.sin(clock * 0.09) * 0.05 + p.charge / 700; } },
      nap1: { keys: [[0, { up: 2, ...curl }], [5, { up: 5, body: [-16, -2, -4], head: [-26, 0, 0], jaw: 34, armF: 60, foreF: 20 }], [9, { up: 4, go: 3, body: [6, 2, 0], head: [-10, 4, 0], jaw: 40 }, 'in'], [20, 'rest', 'both']] },
      box: { front: paws, keys: [[0, 'rest'], [4, { up: 6, body: [-10, 0, -4], armF: [-80, 1.3], foreF: [-60, 1.3] }], [8, { up: 3, body: [10, 2, 0], head: 6, armF: [30, 1.5], foreF: [50, 1.3] }, 'in'], [20, 'rest', 'both']] },
      mail: { trail: ['pawF', 'pawB'], front: both, big: 1, keys: [[0, 'rest'], [3, { up: 12, ...pounce, turn: 60 }], [4, { up: 0, tall: 0.4, ...loaf }, 'in'], [11, { up: -4, tall: 0.6, ...loaf }], [14, { up: 6, awake: 1, ride: 1, body: [-40, 0, -8], head: [10, 0, 0], jaw: 16, armF: [-70, 1.8], foreF: [-60, 1.6], armB: [-110, 1.8], foreB: [-120, 1.6], legF: 90, shinF: 80, legB: 100, shinB: 90 }, 'in'], [22, { up: 5, awake: 1, body: [-20, 0, -4], armF: [-30, 1.4], foreF: [0, 1.4], armB: [-60, 1.4], foreB: [-60, 1.4] }], [34, 'rest', 'both']] },
      // Wakes up
      lives: { big: 1, keys: [[0, 'rest'], [12, { up: 3, ...curl }], [20, { up: 16, awake: 1, body: [-24, 0, -10, 1.06], head: [6, 0, -4], armF: [100, 1.3], foreF: [90, 1.2], armB: [80, 1.3], foreB: [90, 1.2], legF: [100, 1.2], shinF: [70, 1.1], legB: [90, 1.2], shinB: [70, 1.1], tail1: [-120, 1.2], tail2: [-92, 1.4], cape2: -170, hat: [-4, 0, -6] }, 'in'], [76, { up: 20, awake: 1, body: [-26, 0, -12, 1.06], head: [8, 0, -4], armF: [-20, 1.7], foreF: [-86, 2.2], armB: [80, 1.3], foreB: [90, 1.2], legF: [100, 1.2], shinF: [70, 1.1], legB: [90, 1.2], shinB: [70, 1.1], tail1: [-120, 1.2], tail2: [-92, 1.4], cape2: -170, hat: [-4, 0, -6] }], [90, { up: 6, awake: 1, body: [8, 2, 0], head: 0, armF: [40, 1.8], foreF: [60, 1.6], tail1: -150, tail2: -120 }, 'in'], [102, { up: 4, awake: 0, body: [4, 0, 2], head: [10, 0, 3], jaw: 26 }], [112, 'rest', 'both']] },
    },

    // The card Wide Awake
    always(v, at, p) { if (p.c_awake && p.health > 0 && p.health * 3 < p.maxHealth) v[at.awake] = 1; },
  };

  if (typeof module !== 'undefined') module.exports = { tribbles: poses }; else (root.Poses = root.Poses || {}).tribbles = poses;
})(typeof self !== 'undefined' ? self : this);
