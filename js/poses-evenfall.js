// How Evenfall moves: always in the air, slashing with her wings. Her bigger attacks grow blades of moonlight,
// and when she casts, she floats on a glowing rune platform (disc).
// How to read a pose: see puppet.js. How the lists work: see acting.js.
(function (root) {
  'use strict';
  const quills = (side) => [0, 1, 2, 3, 4, 5].map((i) => `quill${side}${i}`).concat(`wing${side}`), WF = quills('F'), WB = quills('B'), BOTH = WB.concat(WF);
  // Both wings alike: the direction of the front one, how stretched, and how far the feathers fan out.
  const wings = (angle, size, fan) => ({ wingF: [angle, size || 1], wingB: [-180 - angle, size || 1], fanF: fan || 0, fanB: fan || 0 });
  const trailing = { tail: 128, footF: 140, footB: 146 };
  const wrap = { wingF: [118, 0.86], wingB: [62, 0.86], fanF: -10, fanB: -10, footF: 90, footB: 90 };

  const poses = {
    idle: { len: 64, keys: [{ up: 3, ...wings(-46, 1, 1), tail: 90 }, { up: 6, ...wings(-22, 1.02, -3), head: [0, 0, 1], tail: 93 }] },
    run: { len: 52, keys: [
      { up: 4, body: 20, head: -14, ...wings(-66, 1, 4), ...trailing }, { up: 7, body: 22, head: -14, ...wings(-6, 1.1, 2), ...trailing },
      { up: 9, body: 22, head: -14, ...wings(34, 1, -5), ...trailing }, { up: 6, body: 20, head: -14, ...wings(-20, 0.86, -8), ...trailing },
    ] },
    rise: { body: 6, head: -4, ...wings(34, 1, -6), tail: 98, footF: 100, footB: 104 },
    fall: { body: 2, head: 6, ...wings(-62, 1, 3), tail: 78, footF: 82, footB: 86 },
    airjump: { len: 16, keys: [{ ...wings(-72, 1.05, 5) }, { up: 3, ...wings(16, 1.2, 4), tail: 100 }, { up: 3, ...wings(48, 1, -6), tail: 104, footF: 104, footB: 106 }, { ...wings(-10, 0.9, -6) }] },
    glide: { len: 44, keys: [{ body: 14, head: -8, ...wings(-22, 1.16, 3), ...trailing }, { up: 1, body: 14, head: -8, ...wings(-14, 1.18, 3), ...trailing }] },
    wall: { body: -14, head: 12, wingF: [-70, 0.9], wingB: [-150, 1], footF: [10, 1.6], footB: [30, 1.4], tail: 100 },
    roll: { keys: [wrap], spin: 1, front: BOTH },
    block: { len: 50, keys: [{ up: 2, body: -4, head: [4, 0, 4], wingF: [104, 0.95], wingB: [44, 0.95], fanF: -5, fanB: -5 }, { up: 3, body: -4, head: [4, 0, 4], wingF: [108, 0.95], wingB: [48, 0.95], fanF: -5, fanB: -5 }], front: BOTH },
    // Folds her wings back and shoots forward like a dart
    dash: { len: 10, once: 1, keys: [{ go: -3, up: 5, body: -10, head: 6, ...wings(-70, 1.1, 6) }, { go: 6, up: 6, body: 66, head: -52, wingF: [-192, 1.25], wingB: [-174, 1.25], fanF: -9, fanB: -9, tail: [178, 1.3], footF: 176, footB: 180 }, { go: 6, up: 6, body: 60, head: -48, wingF: [-200, 1.2], wingB: [-180, 1.2], fanF: -8, fanB: -8, tail: [174, 1.2], footF: 170, footB: 176 }] },
    // Slaps it aside with one open wing
    parry: { len: 15, once: 1, front: WF, keys: [{ go: -1, up: 3, body: -10, head: [8, 0, 3], wingF: [120, 0.9], wingB: [-160, 1], fanF: -6 }, { go: 6, up: 5, body: 8, head: -10, wingF: [-24, 1.45], wingB: [-190, 1.05], fanF: 7, tail: 112 }, { go: 5, up: 6, body: 2, head: -8, wingF: [-84, 1.35], wingB: [-196, 1.05], fanF: 9, tail: 108 }, { go: 2, up: 5, ...wings(-60, 1.1, 5) }] },
    land: { body: [4, 0, 9], head: [4, 0, 6], ...wings(-4, 0.95, -4), footF: 80, footB: 100, tail: [90, 0.7] },
    hurt: { up: 2, body: -22, head: -18, wingF: [-10, 0.95], wingB: [-96, 0.95], fanF: 7, fanB: 7, footF: 60, footB: 70, tail: 66 },
    launched: { ...wings(-70, 0.95, 5), body: -4, head: -16, footF: 70, footB: 106 },
    pinned: { len: 8, keys: [{ ...wings(-34, 1.05, 6), body: -4, head: 16 }, { ...wings(-30, 1.05, 7), body: -2, head: 20 }] },
    ko: { turn: -92, up: -7, wingF: [-50, 1], wingB: [-160, 0.9], fanF: 4, fanB: -6, head: -14, footF: 60, footB: 100 },
    win: { len: 56, keys: [{ up: 8, disc: 1, body: -4, head: -6, ...wings(-70, 1.1, 5), tail: 90 }, { up: 11, disc: 1, body: -4, head: -4, ...wings(-52, 1.14, 6), tail: 92 }] },
    cocoon: { len: 10, keys: [{ ...wrap, up: 0, body: 4 }, { ...wrap, up: 0, body: -4 }] },

    moves: {
      // Near wing, far wing, then both at once
      light1: [{ go: -2, body: -8, wingF: [-112, 0.9], wingB: [-150, 0.95], fanF: -4 }, { go: 8, body: 14, head: -10, wingF: [-6, 1.42], wingB: [-170, 0.95], fanF: -6, tail: 116 }, { go: 7, body: 14, head: -10, wingF: [24, 1.3], wingB: [-174, 0.95], fanF: -8, tail: 116 }, { trail: ['wingF'], front: WF }],
      light2: [{ go: -1, body: -4, wingF: [30, 0.9], wingB: [-172, 1], fanB: -4 }, { go: 9, body: 16, head: -12, wingF: [70, 0.9], wingB: [-4, 1.5], fanB: -6, tail: 116 }, { go: 8, body: 16, head: -12, wingF: [80, 0.9], wingB: [28, 1.4], fanB: -8, tail: 116 }, { trail: ['wingB'], front: WB }],
      light3: [{ go: -3, up: 6, body: -14, wingF: [-116, 1], wingB: [-134, 1], fanF: 4, fanB: 4, bladeF: 0.2 }, { go: 11, up: 3, body: 20, head: -16, wingF: [-20, 1.1], wingB: [10, 1.4], bladeF: 0.66, fanF: -6, fanB: -6, ...trailing }, { go: 10, up: 3, body: 22, head: -16, wingF: [20, 1.1], wingB: [40, 1.3], bladeF: 0.66, fanF: -8, fanB: -8, ...trailing }, { trail: ['bladeF', 'wingB'], front: BOTH }],
      // Lunges behind a blade of moonlight
      side: [{ go: -8, body: -12, wingF: [-112, 0.9], wingB: [-190, 0.9], bladeF: 0.2 }, { go: 13, body: 26, head: -20, wingF: [-34, 1.02], wingB: [-196, 1.1], bladeF: 1, fanF: -7, ...trailing }, { go: 12, body: 26, head: -20, wingF: [-28, 1], wingB: [-196, 1.1], bladeF: 0.95, fanF: -7, ...trailing }, { trail: ['bladeF'], front: WF }],
      up: [{ up: 0, body: [4, 0, 6], head: 4, ...wings(52, 0.95, -6) }, { up: 9, head: -10, ...wings(-86, 1.6, -5), tail: 90 }, { up: 9, head: -8, ...wings(-100, 1.5, -7), tail: 90 }, { trail: ['wingF', 'wingB'], front: BOTH, at: 1.35 }],
      // Drops onto her back and rakes with her talons
      down: [{ go: -2, up: 0, turn: 14, ...wings(-70, 0.95, 3), footF: 100, footB: 110 }, { go: 9, up: -5, turn: -62, head: 24, wingF: [-64, 1], wingB: [-160, 1.05], fanF: 3, fanB: 3, footF: [84, 3.4], footB: [100, 3], tail: 80 }, { go: 8, up: -4, turn: -74, head: 26, wingF: [-60, 1], wingB: [-160, 1.05], fanF: 3, fanB: 3, footF: [62, 3.2], footB: [84, 3], tail: 80 }, { trail: ['feet'], front: ['footF', 'footB'] }],
      // Scoops up from below
      heavy: [{ go: -4, up: 0, body: [16, 0, 8], head: -4, wingF: [96, 1], wingB: [-170, 0.9], bladeF: 0.3, fanF: -6 }, { go: 8, up: 7, body: -10, head: -6, wingF: [-62, 1.05], wingB: [-196, 1.1], bladeF: 0.92, fanF: -6, tail: 110 }, { go: 6, up: 9, body: -14, head: -4, wingF: [-120, 1.05], wingB: [-200, 1.1], bladeF: 0.92, fanF: -6, tail: 114 }, { trail: ['bladeF'], front: WF, big: 1, long: 13 }],
      // The longest blade in the game
      heavyside: [{ go: -11, up: 7, body: -20, head: 14, wingF: [-160, 1], wingB: [-190, 0.95], bladeF: 0.7, fanF: 2 }, { go: 18, up: 3, body: 28, head: -22, wingF: [-42, 1.1], wingB: [-200, 1.2], bladeF: 1.25, fanF: -7, ...trailing }, { go: 17, up: 2, body: 32, head: -24, wingF: [6, 1.1], wingB: [-204, 1.2], bladeF: 1.2, fanF: -7, ...trailing }, { trail: ['bladeF'], front: WF, big: 1, long: 14 }],
      // Two blades close over her head like scissors
      heavyup: [{ up: 0, body: [0, 0, 9], head: 6, ...wings(40, 1, 2), bladeF: 0.4, bladeB: 0.4 }, { up: 12, head: -8, ...wings(-100, 1.1, -7), bladeF: 1.15, bladeB: 1.15, tail: [90, 1.2] }, { up: 14, head: -8, ...wings(-134, 1.1, -7), bladeF: 1.15, bladeB: 1.15, tail: [90, 1.2] }, { trail: ['bladeF', 'bladeB'], front: BOTH, big: 1, long: 13, at: 1.5 }],
      // Beats both wings into the floor
      heavydown: [{ up: 16, body: -4, head: -4, ...wings(-84, 1.1, 5), bladeF: 0.3, bladeB: 0.3, footF: 100, footB: 80 }, { up: 0, body: [0, 0, 12], head: [6, 0, 7], ...wings(-10, 1.1, -7), bladeF: 0.82, bladeB: 0.82, tail: [90, 0.6], footF: [60, 0.8], footB: [120, 0.8] }, { up: 1, body: [0, 0, 11], head: [6, 0, 6], ...wings(-4, 1.05, -7), bladeF: 0.74, bladeB: 0.74, tail: [90, 0.6], footF: [60, 0.8], footB: [120, 0.8] }, { trail: ['bladeF', 'bladeB'], front: BOTH, big: 1, long: 12 }],

      // Pirouette
      air: [0, 0, 0, { trail: ['wingF', 'wingB'], long: 7, keys: [[0, 'rest'], [0.7, { ...wrap, turn: -20 }], [1, { turn: 10, ...wings(-20, 1.25, -4) }, 'in'], [2.1, { turn: 370, ...wings(-20, 1.25, -4) }, 'line'], [3, 'rest', 'both']] }],
      airside: [{ go: -3, turn: -14, body: -8, wingF: [-130, 1], wingB: [-170, 1], bladeF: 0.3 }, { go: 8, turn: 12, body: 10, head: -14, wingF: [-32, 1.05], wingB: [-196, 1.1], bladeF: 0.86, fanF: -7, ...trailing }, { go: 7, turn: 18, body: 12, head: -16, wingF: [22, 1.05], wingB: [-200, 1.1], bladeF: 0.86, fanF: -7, ...trailing }, { trail: ['bladeF'], front: WF }],
      // Whips the far wing around from underneath
      airback: [{ go: -3, turn: 18, body: 10, head: -12, wingF: [-60, 0.9], wingB: [176, 1], bladeB: 0.3 }, { go: 9, turn: -8, body: -6, wingF: [-120, 1], wingB: [44, 1.1], bladeB: 0.82, fanB: -7, ...trailing }, { go: 7, turn: -20, body: -10, wingF: [-130, 1], wingB: [-20, 1.1], bladeB: 0.82, fanB: -7, ...trailing }, { trail: ['bladeB'], front: WB, big: 1 }],
      // Backflip, talons first
      airup: [0, 0, 0, { trail: ['feet', 'tail'], front: ['footF', 'footB'], keys: [[0, 'rest'], [0.7, { turn: 24, body: 6, ...wings(-50, 0.95, 2), footF: 110, footB: 116 }], [1, { turn: -50, up: 4, ...wings(-70, 1.05, 3), footF: [80, 2.4], footB: [96, 2.4], tail: [90, 1.4] }, 'in'], [1.6, { turn: -190, up: 13, ...wings(-60, 1.1, 3), footF: [80, 3.2], footB: [96, 3.2], tail: [88, 1.5] }, 'line'], [2.1, { turn: -290, up: 8, ...wings(-50, 1.1, 3), footF: [84, 2.4], footB: [96, 2.4], tail: [90, 1.3] }, 'line'], [2.5, { turn: -360, ...wings(-20, 1, 0) }, 'line'], [3, 'rest', 'both']] }],
      // Kneads with her talons, one after the other
      airdown: [0, 0, 0, { trail: ['feet', 'feetB'], front: ['footF', 'footB'], keys: [[0, 'rest'], [0.7, { up: 5, ...wings(-76, 1.05, 4), footF: [90, 0.7], footB: [90, 0.7] }], [1.15, { up: -7, ...wings(-60, 1.1, 5), footF: [84, 4.6], footB: [100, 1.2], tail: 100 }, 'in'], [1.55, { up: -5, ...wings(-70, 1.1, 5), footF: [84, 1.4], footB: [96, 4.6], tail: 96 }, 'both'], [2, { up: -7, ...wings(-60, 1.1, 5), footF: [84, 4.6], footB: [100, 1.4], tail: 100 }, 'both'], [3, 'rest', 'both']] }],
      airheavy: [0, 0, 0, { trail: ['bladeF', 'bladeB'], big: 1, long: 6, keys: [[0, 'rest'], [0.75, { ...wrap, turn: -60 }], [1, { turn: 0, ...wings(-26, 1.1, -6), bladeF: 0.66, bladeB: 0.66 }, 'in'], [2.15, { turn: 710, ...wings(-26, 1.1, -6), bladeF: 0.66, bladeB: 0.66 }, 'line'], [2.5, { turn: 720, ...wrap }], [3, 'rest', 'both']] }],
      // Both blades together, straight down in front
      airheavyside: [{ go: -6, up: 5, turn: -30, head: 14, wingF: [-150, 1.1], wingB: [-176, 1.1], bladeF: 0.8, bladeB: 0.5 }, { go: 10, turn: 20, body: 10, head: -18, wingF: [-36, 1.1], wingB: [6, 1.2], bladeF: 1, bladeB: 0.7, fanF: -7, fanB: -7, ...trailing }, { go: 8, turn: 30, body: 14, head: -20, wingF: [36, 1.1], wingB: [70, 1.1], bladeF: 1, bladeB: 0.7, fanF: -7, fanB: -7, ...trailing }, { trail: ['bladeF'], front: BOTH, big: 1, long: 13 }],
      airheavyup: [0, 0, 0, { trail: ['bladeF', 'bladeB'], front: BOTH, big: 1, long: 9, keys: [[0, 'rest'], [0.75, { up: -2, body: 4, ...wings(56, 0.95, -4), bladeF: 0.3, bladeB: 0.3 }], [1.2, { up: 9, wide: 1, ...wings(-104, 1.1, -7), bladeF: 1.05, bladeB: 1.05, tail: [90, 1.3] }, 'in'], [1.55, { up: 11, wide: -0.7, ...wings(-90, 1.1, -7), bladeF: 1.05, bladeB: 1.05, tail: [90, 1.3] }, 'line'], [2, { up: 10, wide: 1, ...wings(-112, 1.1, -7), bladeF: 1.05, bladeB: 1.05, tail: [90, 1.3] }, 'line'], [3, 'rest', 'both']] }],
      // Folds up and stoops, beak first
      airheavydown: [{ up: 10, turn: -20, ...wings(-80, 1.1, 5) }, { up: -8, turn: 172, head: [0, 0, -8], ...wings(66, 1.15, -7), bladeF: 0.3, bladeB: 0.3, footF: 90, footB: 90, tail: [90, 1.3] }, { up: -8, turn: 180, head: [0, 0, -8], ...wings(74, 1.2, -9), bladeF: 0.3, bladeB: 0.3, footF: 90, footB: 90, tail: [90, 1.3] }, { trail: ['beak'], big: 1, long: 13 }],

      // Swoops with talons out
      big: [{ go: -8, up: 9, turn: 20, ...wings(-84, 1.1, 5), footF: 110, footB: 116 }, { go: 13, up: 2, turn: -44, head: 24, wingF: [-70, 1.15], wingB: [-150, 1.2], fanF: 5, fanB: 5, footF: [66, 3.8], footB: [80, 3.6], tail: 120 }, { go: 13, up: 3, turn: -52, head: 28, wingF: [-60, 1.15], wingB: [-144, 1.2], fanF: 5, fanB: 5, footF: [66, 3.6], footB: [80, 3.4], tail: 120 }, { trail: ['feet'], front: ['footF', 'footB'], big: 1, long: 15 }],
      throw: [{ up: 5, turn: 10, ...wings(-76, 1, 3), footF: 90, footB: 100 }, { go: 6, up: 3, turn: -34, head: 18, wingF: [-60, 1.05], wingB: [-140, 1.1], footF: [60, 2.6], footB: [76, 2.6] }, { go: 0, up: 9, turn: -120, head: 10, wingF: [-30, 1.15], wingB: [-150, 1.15], fanF: 5, fanB: 5, footF: [80, 2.4], footB: [96, 2.4] }, { front: ['footF', 'footB'], cut: [0.7, 2.6] }],
    },

    specials: {
      // Gathers the orb between her wings, then conducts it like an orchestra
      moon: { loop: [22, 196, 56], front: WF, keys: [[0, 'rest'], [6, { up: 7, disc: 1, body: -6, head: 4, wingF: [30, 0.95], wingB: [-250, 0.95], fanF: -5, fanB: -5 }], [10, { up: 8, disc: 1, go: 3, body: 10, head: -8, wingF: [-14, 1.2], wingB: [-120, 1.05], fanF: 4 }, 'in'], [22, { up: 9, disc: 1, body: 6, head: -6, wingF: [-30, 1.12], wingB: [-140, 1.05], fanF: 5, fanB: 3 }, 'both'], [36, { up: 11, disc: 1, body: 4, head: -4, wingF: [4, 1.14], wingB: [-110, 1.05], fanF: 3, fanB: 5 }, 'both'], [50, { up: 10, disc: 1, body: 7, head: -7, wingF: [-50, 1.12], wingB: [-160, 1.05], fanF: 6, fanB: 2 }, 'both'], [64, { up: 8, disc: 1, body: 4, head: -4, wingF: [-10, 1.14], wingB: [-126, 1.05], fanF: 3, fanB: 5 }, 'both'], [78, { up: 9, disc: 1, body: 6, head: -6, wingF: [-30, 1.12], wingB: [-140, 1.05], fanF: 5, fanB: 3 }, 'both']] },
      moon1: { front: WF, keys: [[0, { up: 9, disc: 1, body: -4, wingF: [-70, 1], wingB: [-120, 1], fanF: 3 }], [4, { up: 7, disc: 0.8, body: 8, wingF: [10, 1.15], wingB: [-170, 1.05], fanF: 6 }], [12, 'rest', 'both']] },
      // Hugs herself, then throws every feather outward
      feathers: { front: BOTH, cut: [0, 7], keys: [[0, 'rest'], [6, { ...wrap, up: 9, disc: 1, body: 8, head: 8 }], [9, { up: 11, disc: 1, body: -10, head: -10, ...wings(-34, 1.4, 10), tail: 84 }, 'in'], [16, { up: 10, disc: 1, body: -8, head: -8, ...wings(-20, 1.2, 8), tail: 86 }], [26, 'rest', 'both']] },
      // Spins and drags the wind up with her
      gale: { trail: ['wingF', 'wingB'], long: 7, keys: [[0, 'rest'], [4, { up: 0, disc: 0.6, body: [6, 0, 8], ...wings(56, 1, -4) }], [7, { up: 6, disc: 1, wide: 1, ...wings(-60, 1.3, 2) }, 'in'], [10, { up: 9, wide: 0.45, disc: 0.8, ...wings(-76, 1.3, 2), tail: [90, 1.2] }, 'line'], [10.01, { up: 9, wide: -0.45, disc: 0.8, ...wings(-76, 1.3, 2), tail: [90, 1.2] }], [13, { up: 9, wide: -1, disc: 0.5, ...wings(-80, 1.25, 2), tail: [90, 1.2] }, 'line'], [16, { up: 7, wide: -0.45, ...wings(-50, 1.1, 2) }, 'line'], [16.01, { up: 7, wide: 0.45, ...wings(-50, 1.1, 2) }], [19, { up: 5, wide: 1, ...wings(-20, 1.05, 0) }, 'line'], [24, 'rest', 'both']] },
      // Draws the rune in the air with one wingtip, then sets it down
      rune: { trail: ['wingF'], cut: [1, 9], long: 12, front: WF, keys: [[0, 'rest'], [2, { up: 7, disc: 1, body: 4, wingF: [-96, 0.95], fanF: -7, wingB: [-150, 1] }], [4, { up: 8, disc: 1, body: 6, wingF: [-30, 1.2], fanF: -7, wingB: [-156, 1] }, 'line'], [6, { up: 8, disc: 1, body: 8, wingF: [30, 1.1], fanF: -7, wingB: [-160, 1] }, 'line'], [8, { up: 8, disc: 1, body: 4, wingF: [-40, 0.85], fanF: -7, wingB: [-160, 1] }, 'line'], [10, { up: 7, disc: 1, body: 14, head: -6, wingF: [44, 1.3], fanF: -4, wingB: [-176, 1.05] }, 'in'], [14, { up: 7, disc: 0.9, body: 12, head: -6, wingF: [40, 1.25], fanF: 2, wingB: [-176, 1.05] }], [21, 'rest', 'both']] },
      // Closes her wings around herself and is gone, then opens them somewhere else
      warp: { front: BOTH, cut: [0, 10], keys: [[0, 'rest'], [4, { ...wrap, up: 6, disc: 1 }], [6.9, { ...wrap, up: 14, wide: 0.2, tall: 1.3, disc: 0.4 }, 'in'], [7, { ...wrap, up: 14, wide: 0.2, tall: 1.3 }], [10, { ...wrap, up: 6, disc: 0.8 }], [13, { up: 6, disc: 1, body: -4, ...wings(-40, 1.25, 7) }, 'in'], [20, 'rest', 'both']] },
      // Pulls the night down
      nightfall: { keys: [[0, 'rest'], [6, { ...wrap, up: 4, disc: 1.2, head: 12 }], [18, { up: 10, disc: 1.6, body: -6, head: -10, ...wings(-96, 1.3, 4), bladeF: 0.7, bladeB: 0.7 }, 'both'], [21, { up: 12, disc: 1.7, body: -8, head: -12, ...wings(-104, 1.35, 5), bladeF: 0.8, bladeB: 0.8 }, 'line'], [24, { up: 7, disc: 1.9, body: 6, head: 6, ...wings(-14, 1.45, 9), bladeF: 0.5, bladeB: 0.5 }, 'in'], [34, { up: 8, disc: 1.5, body: 2, head: 2, ...wings(-20, 1.3, 8), bladeF: 0.2, bladeB: 0.2 }], [44, 'rest', 'both']] },
    },
  };
  if (typeof module !== 'undefined') module.exports = { evenfall: poses }; else (root.Poses = root.Poses || {}).evenfall = poses;
})(typeof self !== 'undefined' ? self : this);
