// How Narendra moves: he walks on eight legs and really plants each foot, stabs with the front ones like lances,
// and uses the ballista on his back for everything else. When he shoots, his whole body turns to aim it.
// How to read a pose: see puppet.js. How the lists work: see acting.js.
// Legs: L2 and L3 are in front, L0 and L1 behind, L5 and L4 the near ones in front and behind.
(function (root) {
  'use strict';
  const stand = { plant: 1 };
  const down = { L0: [18, 16], L1: [14, 24], L2: [-18, 16], L3: [-14, 24], L4: [4, 26], L5: [-4, 26] };
  const spreadUp = { L0: [-14, -34], L1: [-16, -14], L2: [14, -34], L3: [16, -14], L4: [-10, 0], L5: [10, 0] };
  const curl = { L0: [46, -34], L1: [36, -16], L2: [-46, -34], L3: [-36, -16], L4: [16, -8], L5: [-16, -8], ballista: [-90, 0.62] };
  const star = { L0: [-34, -40], L1: [-22, 14], L2: [34, -40], L3: [22, 14], L4: [-6, 40], L5: [6, 40] };
  // Braced: back legs dug in, weight low
  const brace = { L0: [-22, 0], L1: [-16, 0], L4: [-10, 0], L2: [6, 0], L3: [8, 0], L5: [12, 0] };
  const behind = { L0: [10, 20], L1: [12, 34], L2: [-34, 26], L3: [-24, 36], L4: [2, 44], L5: [-10, 44] };
  const fired = { loaded: 0, pull: -0.4 };

  const poses = {
    base: {},
    idle: { len: 70, keys: [{ ...stand }, { ...stand, body: [0, 0, 3.5], head: [0, 0, 1], ballista: -88, fangF: -8, fangB: 8, bowF: 2, bowB: -2 }] },
    run: { len: 30, keys: [{ ...stand, body: [7, 0, 2], head: -4, ballista: -84 }, { ...stand, body: [4, 0, -4], head: -3, ballista: -92 }] },
    rise: { ...down, body: [5, 0, -2], head: -6 },
    fall: { ...spreadUp, body: [-3, 0, 0], head: 8, bowF: -8, bowB: 8 },
    airjump: { len: 14, keys: [{ ...spreadUp }, { ...down, up: 2, L4: [4, 40], L5: [-4, 40] }, { ...down, up: 2 }, { ...down }] },
    // Climbs like a spider should
    wall: { go: 4, turn: -90, head: 12, L0: [-6, 4], L1: [-4, 2], L2: [6, 4], L3: [4, 2] },
    // Wall Crawler: hugs the wall and climbs hand over hand. go and turn put the feet on the wall behind him.
    cling: { len: 16, keys: [{ go: -6, turn: 90, head: -14, L0: [-6, 4], L1: [-4, 2], L2: [6, 4], L3: [4, 2] }], live(v, slot, p, clock) { const move = p.vy ? 1 : 0, way = p.vy > 0 ? 1 : -1; for (let i = 0; i < 6; i++) { const a = clock * 0.55 * way + (i % 2 ? Math.PI : 0); v[slot['L' + i]] += Math.cos(a) * 9 * move; v[slot['L' + i] + 1] -= Math.max(0, Math.sin(a)) * 8 * move; } } },
    // Flat to the ground, all the legs shoving at once
    dash: { len: 10, once: 1, keys: [{ go: -4, body: [-6, -2, 10], head: 4, ...brace, ballista: -110 }, { go: 6, up: 1, body: [12, 4, 8], head: -10, L0: [-46, -4], L1: [-40, 4], L2: [30, -16], L3: [24, -10], L4: [-38, 0], L5: [20, -14], ballista: [-160, 0.9] }, { go: 6, up: 2, body: [14, 4, 6], head: -10, L0: [-40, -12], L1: [-46, -2], L2: [36, -8], L3: [18, -16], L4: [-44, -6], L5: [26, -8], ballista: [-164, 0.9] }] },
    // Crosses two front legs under the hit and throws it upward
    parry: { len: 15, once: 1, keys: [{ go: -2, ...brace, body: [-4, -4, 8], head: 6, L2: [20, -24], L3: [30, -10], ballista: -104 }, { go: 5, ...brace, body: [-16, 2, -6], head: 4, L2: [56, -96], L3: [40, -112], L5: [16, -10], ballista: -118 }, { go: 4, ...brace, body: [-20, 0, -8], head: 8, L2: [26, -128], L3: [66, -118], L5: [16, -14], ballista: -124 }, { go: 1, ...brace, body: [-8, 0, -2], head: 4, L2: [24, -60], L3: [30, -50], ballista: -100 }] },
    roll: { keys: [curl], spin: 1 },
    block: { len: 60, keys: [{ ...brace, body: [-12, -6, 4], head: 8, ballista: -108, L2: [-26, -70], L3: [-4, -84], L5: [14, -30] }, { ...brace, body: [-11, -6, 5], head: 8, ballista: -106, L2: [-24, -66], L3: [-6, -88], L5: [14, -28] }] },
    land: { ...stand, body: [0, 0, 14], head: [0, 0, 4], bowF: 10, bowB: -10 },
    hurt: { body: [-24, -6, -2], head: -14, ballista: -124, L0: [-8, 0], L2: [20, -50], L3: [26, -30], L5: [16, -14], fangF: -20, fangB: 20 },
    launched: { ...star, body: -6, head: -10, fangF: -20, fangB: 20, bowF: 12, bowB: -12 },
    pinned: { len: 8, keys: [{ ...star, body: -4, head: 12 }, { ...star, body: 4, head: 16, L0: [-30, -46], L2: [30, -46] }] },
    // On his back, legs curled over him
    ko: { len: 30, keys: [{ ...curl, turn: 176, up: 1, ballista: [-150, 0.6], L4: [10, 6], L5: [-10, 6] }, { ...curl, turn: 180, up: 1, ballista: [-150, 0.6], L4: [16, -4], L5: [-16, -4], L2: [-40, -26] }] },
    win: { len: 44, keys: [{ body: [-14, 0, -4], head: 8, ballista: -100, L2: [-6, -120], L3: [6, -96] }, { body: [-14, 0, -1], head: 8, ballista: -96, L2: [14, -104], L3: [-14, -118] }] },
    cocoon: { len: 10, keys: [{ ...curl, body: 5 }, { ...curl, body: -5 }] },

    moves: {
      // One leg, another leg, then both like scythes
      light1: [{ go: -2, body: [-8, 0, 0], L2: [-24, -52], ballista: -98 }, { go: 7, body: [10, 4, 0], head: -8, L2: [80, -34], L3: [6, 0], ballista: -84 }, { go: 6, body: [8, 4, 0], head: -8, L2: [70, -28], L3: [6, 0], ballista: -84 }, { trail: ['leg2'] }],
      light2: [{ go: -1, body: [8, 0, 4], L3: [6, -6], L2: [-4, -8] }, { go: 7, body: [-4, 4, -4], head: -4, L3: [98, -56], L2: [10, 0], ballista: -96 }, { go: 6, body: [-10, 4, -4], head: -4, L3: [72, -98], L2: [10, 0], ballista: -102 }, { trail: ['leg3'] }],
      light3: [{ go: -4, body: [-24, 0, -8], head: 10, L2: [-6, -128], L3: [14, -122], L5: [4, -20], ballista: -116 }, { go: 10, body: [18, 6, 2], head: -10, L2: [92, -26], L3: [98, -8], ballista: -76 }, { go: 9, body: [20, 6, 4], head: -10, L2: [76, 0], L3: [80, 0], ballista: -74 }, { trail: ['leg2', 'leg3'], long: 11 }],
      // The longest poke of all
      side: [{ go: -8, body: [-16, -6, 4], head: 6, ...brace, L2: [-40, -56], L3: [-26, -46], ballista: -110 }, { go: 13, body: [22, 10, 2], head: -14, L0: [-14, 0], L1: [-20, 0], L2: [156, -46], L3: [120, -30], ballista: -66 }, { go: 12, body: [20, 10, 2], head: -14, L0: [-14, 0], L1: [-20, 0], L2: [140, -42], L3: [106, -28], ballista: -68 }, { trail: ['leg2', 'leg3'], long: 11 }],
      // Front and back legs close over his head
      up: [{ body: [0, 0, 14], head: [0, 0, 4], L0: [-20, -14], L2: [20, -14] }, { up: 4, body: [0, 0, -16], L0: [36, -214], L2: [-36, -214], L1: [-6, 0], L3: [6, 0] }, { up: 4, body: [0, 0, -14], L0: [70, -196], L2: [-70, -196], L1: [-6, 0], L3: [6, 0] }, { trail: ['leg0', 'leg2'], at: 1.4 }],
      // Reaches out along the floor and hooks them in
      down: [{ go: -2, body: [-6, -4, 12], head: 4, L2: [10, -30], L3: [0, -14] }, { go: 4, body: [16, 6, 14], head: -10, L2: [126, -4], L3: [108, 0], ballista: -80 }, { go: 0, body: [-10, -6, 10], head: 0, L2: [-10, -2], L3: [0, 0], ballista: -104 }, { trail: ['leg2', 'leg3'], at: 1.1 }],
      // Digs both front legs under and heaves
      heavy: [{ go: -5, body: [24, 0, 12], head: 4, L2: [16, -2], L3: [26, 0], L0: [-8, 0], ballista: -70 }, { go: 10, up: 1, body: [-8, 6, -8], head: -8, L2: [96, -84], L3: [106, -60], ballista: -106 }, { go: 6, up: 3, body: [-28, 0, -12], head: 4, L2: [36, -178], L3: [60, -160], L5: [6, -16], ballista: -124 }, { trail: ['leg2', 'leg3'], big: 1, long: 13 }],
      // Lowers the ballista like a lance and rams
      heavyside: [{ go: -12, ...brace, body: [18, -10, 8], head: -6, ballista: [-14, 0.9], pull: 1.5 }, { go: 20, body: [40, 14, 4], head: -26, ballista: [0, 1.75], bowF: -30, bowB: 30, pull: 0, L0: [-60, 0], L1: [-54, 0], L4: [-34, 0], L2: [12, 0], L3: [20, 0], L5: [14, 0] }, { go: 19, body: [36, 14, 4], head: -24, ballista: [0, 1.6], bowF: -24, bowB: 24, pull: 0.2, L0: [-60, 0], L1: [-54, 0], L4: [-34, 0], L2: [12, 0], L3: [20, 0], L5: [14, 0] }, { trail: ['bolt'], big: 1, long: 14 }],
      // Stands up on every leg and spears straight up
      heavyup: [{ body: [0, 0, 22], head: [0, 0, 4], ballista: [-90, 0.7], pull: 1.5, bowF: 12, bowB: -12 }, { up: 5, body: [0, 0, -46], ballista: [-90, 2.1], pull: 0, bowF: -34, bowB: 34, L0: [26, 0], L1: [20, 0], L2: [-26, 0], L3: [-20, 0], L4: [10, 0], L5: [-10, 0] }, { up: 5, body: [0, 0, -44], ballista: [-90, 2], pull: 0.2, bowF: -28, bowB: 28, L0: [26, 0], L1: [20, 0], L2: [-26, 0], L3: [-20, 0], L4: [10, 0], L5: [-10, 0] }, { trail: ['bolt', 'bow1', 'bow2'], big: 1, long: 14 }],
      // Rears up tall, then drives every leg into the ground
      heavydown: [{ body: [0, 0, -50], head: 6, L0: [40, -70], L1: [24, 0], L2: [-40, -70], L3: [-24, 0], L4: [8, 0], L5: [-8, 0], bowF: -14, bowB: 14 }, { body: [0, 0, 20], head: [0, 0, 6], L0: [-120, 0], L1: [-74, 0], L2: [120, 0], L3: [74, 0], bowF: 20, bowB: -20 }, { body: [0, 0, 17], head: [0, 0, 5], L0: [-112, 0], L1: [-70, 0], L2: [112, 0], L3: [70, 0], bowF: 12, bowB: -12 }, { trail: ['leg0', 'leg2'], big: 1, long: 12 }],

      // Pinwheel of legs
      air: [0, 0, 0, { trail: ['leg0', 'leg2', 'leg5'], long: 6, keys: [[0, 'rest'], [0.7, { ...curl, turn: -20 }], [1, { ...star, turn: 0, L0: [-60, -50], L2: [60, -50], L4: [-14, 70], L5: [14, 70] }, 'in'], [2.1, { ...star, turn: 360, L0: [-60, -50], L2: [60, -50], L4: [-14, 70], L5: [14, 70] }, 'line'], [3, 'rest', 'both']] }],
      // Kicks out with four legs
      airside: [{ ...curl, go: -3, turn: 20 }, { go: 9, turn: -36, head: 14, L2: [96, 14], L3: [96, 34], L5: [96, 46], L4: [40, 40], L0: [-20, -20], L1: [-14, 0] }, { go: 8, turn: -30, head: 12, L2: [84, 10], L3: [84, 28], L5: [84, 40], L4: [34, 36], L0: [-20, -20], L1: [-14, 0] }, { trail: ['leg2', 'leg3', 'leg5'] }],
      // Whirls around and bucks like a horse
      airback: [0, 0, 0, { trail: ['leg0', 'leg1'], big: 1, long: 11, keys: [[0, 'rest'], [0.7, { ...curl, wide: 0.7 }], [0.98, { ...curl, wide: 0.4 }, 'line'], [1, { ...curl, wide: -0.4 }], [1.3, { go: 9, wide: -1, turn: 26, head: -8, L0: [-84, -6], L1: [-92, 20], L4: [-60, 30], L2: [-20, 10], L3: [-16, 16], L5: [-10, 20], ballista: -60 }, 'in'], [2, { go: 8, wide: -1, turn: 22, head: -8, L0: [-74, -6], L1: [-80, 18], L4: [-54, 28], L2: [-20, 10], L3: [-16, 16], L5: [-10, 20], ballista: -64 }], [2.4, { ...curl, wide: -0.4 }, 'line'], [2.41, { ...curl, wide: 0.4 }], [3, 'rest', 'both']] }],
      // Turns over and kicks at the sky with all eight
      airup: [{ ...curl, turn: 40 }, { up: 6, turn: 180, head: 20, L0: [20, 86], L1: [20, 100], L2: [-20, 86], L3: [-20, 100], L4: [8, 110], L5: [-8, 110], ballista: [-90, 0.7] }, { up: 6, turn: 200, head: 20, L0: [10, 80], L1: [14, 94], L2: [-10, 80], L3: [-14, 94], L4: [6, 104], L5: [-6, 104], ballista: [-90, 0.7] }, { trail: ['leg4', 'leg5', 'leg2'], at: 1.3 }],
      // Stitches downward, legs in turn
      airdown: [0, 0, 0, { trail: ['leg4', 'leg5', 'leg3'], keys: [[0, 'rest'], [0.7, { ...spreadUp, up: 5, L4: [6, -20], L5: [-6, -20], L3: [-10, -20], L1: [10, -20] }], [1.12, { ...spreadUp, L4: [16, 104], L3: [-30, 96], L5: [-8, -10], L1: [6, -10] }, 'in'], [1.4, { ...spreadUp, L4: [6, -10], L3: [-10, -10], L5: [-16, 104], L1: [30, 96] }, 'both'], [1.7, { ...spreadUp, L4: [16, 104], L3: [-30, 96], L5: [-8, -10], L1: [6, -10] }, 'both'], [2, { ...spreadUp, L4: [6, -10], L3: [-10, -10], L5: [-16, 104], L1: [30, 96] }, 'both'], [3, 'rest', 'both']] }],
      // Two turns with legs and ballista stretched out
      airheavy: [0, 0, 0, { trail: ['leg4', 'leg5', 'bolt'], big: 1, long: 6, keys: [[0, 'rest'], [0.75, { ...curl, turn: -50 }], [1, { ...star, turn: 0, ballista: [-90, 1.5], L4: [-30, 90], L5: [30, 90] }, 'in'], [2.15, { ...star, turn: 700, ballista: [-90, 1.5], L4: [-30, 90], L5: [30, 90] }, 'line'], [2.5, { ...curl, turn: 720 }], [3, 'rest', 'both']] }],
      // Turns himself into a flying bolt
      airheavyside: [{ ...curl, go: -7, up: 2, turn: 76, ballista: [-90, 0.85], pull: 1.6 }, { ...behind, go: 14, turn: 90, head: -10, ballista: [-90, 1.7], bowF: -34, bowB: 34, pull: 0 }, { ...behind, go: 12, turn: 92, head: -10, ballista: [-90, 1.55], bowF: -28, bowB: 28, pull: 0.2 }, { trail: ['bolt', 'bow1', 'bow2'], big: 1, long: 13 }],
      airheavyup: [0, 0, 0, { trail: ['bolt', 'bow1', 'bow2'], big: 1, long: 10, keys: [[0, 'rest'], [0.75, { ...spreadUp, body: [0, 0, 12], ballista: [-90, 0.7], pull: 1.6 }], [1.2, { ...down, up: 10, wide: 1, body: [0, 0, -10], ballista: [-90, 1.9], pull: 0, bowF: -30, bowB: 30 }, 'in'], [1.5, { ...down, up: 11, wide: 0.4, body: [0, 0, -10], ballista: [-90, 1.9], pull: 0, bowF: -30, bowB: 30 }, 'line'], [1.75, { ...down, up: 11, wide: 0.5, body: [0, 0, -10], ballista: [-90, 1.9], pull: 0, bowF: -30, bowB: 30 }, 'line'], [2, { ...down, up: 10, wide: 1, body: [0, 0, -10], ballista: [-90, 1.8], pull: 0, bowF: -24, bowB: 24 }, 'line'], [3, 'rest', 'both']] }],
      // Turns right over and drops point first
      airheavydown: [{ ...curl, up: 10, turn: 60, ballista: [-90, 0.8], pull: 1.6 }, { ...behind, up: -2, turn: 180, head: 10, ballista: [-90, 1.95], pull: 0, bowF: -36, bowB: 36 }, { ...behind, up: -2, turn: 182, head: 10, ballista: [-90, 1.85], pull: 0.1, bowF: -30, bowB: 30 }, { trail: ['bolt', 'bow1', 'bow2'], big: 1, long: 13 }],

      // Every front leg at once
      big: [{ go: -8, ...brace, body: [-26, -8, 0], head: 10, L2: [-50, -80], L3: [-30, -64], L5: [-10, -40], ballista: -120 }, { go: 14, body: [26, 12, 2], head: -16, L0: [-20, 0], L1: [-26, 0], L4: [-20, 0], L2: [150, -66], L3: [156, -36], L5: [160, -10], ballista: -60 }, { go: 13, body: [24, 12, 2], head: -16, L0: [-20, 0], L1: [-26, 0], L4: [-20, 0], L2: [136, -60], L3: [142, -32], L5: [146, -8], ballista: -62 }, { trail: ['leg2', 'leg3', 'leg5'], big: 1, long: 13 }],
      throw: [{ go: -2, body: [-6, 0, 2], L2: [-10, -40], L3: [0, -30] }, { go: 7, body: [14, 6, 2], head: -10, L2: [44, -50], L3: [50, -16], ballista: -84 }, { go: 0, body: [-34, -4, -10], head: 8, L2: [-40, -160], L3: [-24, -164], L5: [6, -14], ballista: -130 }, { cut: [0.7, 2.6] }],
    },

    specials: {
      // Turns to aim, draws the string, and lets go. The bolt really leaves
      ballista: { keys: [[0, 'rest'], [4, { ...brace, aim: 1, pull: 1.7, bowF: 10, bowB: -10, body: [0, -4, 4] }], [6, { ...brace, aim: 1, pull: 1.8, bowF: 12, bowB: -12, body: [0, -6, 4] }, 'line'], [7, { ...brace, ...fired, aim: 1, bowF: -16, bowB: 16, body: [0, -12, 4] }, 'line'], [10, { ...brace, ...fired, aim: 1, go: -4, bowF: -6, bowB: 6, body: [-6, -14, 2] }], [16, { ...brace, ...fired, aim: 0.8, body: [0, -4, 2] }, 'both'], [24, 'rest', 'both']] },
      ballista1: { keys: [[5, { ...brace, aim: 1, pull: 1.8, bowF: 12, bowB: -12, body: [0, -6, 4] }], [6, { ...brace, aim: 1, pull: 1.8, bowF: 12, bowB: -12, body: [0, -6, 4] }, 'line'], [7, { ...brace, ...fired, aim: 1, bowF: -16, bowB: 16, body: [0, -12, 4] }, 'line'], [10, { ...brace, ...fired, aim: 1, go: -5, bowF: -6, bowB: 6, body: [-8, -14, 2] }], [16, { ...brace, ...fired, aim: 0.8, body: [0, -4, 2] }, 'both'], [24, 'rest', 'both']] },
      // Shoots a line, then hauls on it leg over leg, or flies along it
      line: { keys: [[0, 'rest'], [6, { ...brace, aim: 1, pull: 1.7, bowF: 10, bowB: -10 }], [7, { ...brace, ...fired, aim: 1, bowF: -16, bowB: 16, body: [0, -8, 2] }, 'line'], [20, { ...brace, ...fired, aim: 1 }], [70, { ...brace, ...fired, aim: 1 }, 'line']] },
      line1: { loop: [0, 40, 10], keys: [[0, { ...brace, ...fired, aim: 0.8, body: [-16, -8, 4], L2: [30, -60], L3: [-20, -44] }], [5, { ...brace, ...fired, aim: 0.8, body: [-22, -10, 2], L2: [-30, -44], L3: [44, -60] }, 'both'], [10, { ...brace, ...fired, aim: 0.8, body: [-16, -8, 4], L2: [30, -60], L3: [-20, -44] }, 'both']] },
      line2: { keys: [[0, { ...fired, aim: 0.7, body: 10 }], [4, { ...behind, ...fired, aim: 1 }], [40, { ...behind, ...fired, aim: 1, L4: [2, 56], L5: [-10, 30] }, 'both']] },
      line3: { keys: [[0, { ...brace, ...fired, aim: 0.8 }], [14, 'rest', 'both']] },
      // Winds himself up his own thread
      lift: { loop: [6, 26, 8], trail: ['leg0', 'leg2'], cut: [5, 27], long: 7, keys: [[0, 'rest'], [4, { body: [0, 0, 20], ballista: [-90, 0.8] }], [6, { up: 2, wide: 1, L0: [-40, -30], L2: [40, -30], L1: [-24, 10], L3: [24, 10], L4: [6, 40], L5: [-6, 40] }], [8, { up: 2, wide: 0.45, L0: [-40, -50], L2: [40, -20], L1: [-24, 20], L3: [24, 0], L4: [6, 40], L5: [-6, 40] }, 'line'], [8.01, { up: 2, wide: -0.45, L0: [-40, -50], L2: [40, -20], L1: [-24, 20], L3: [24, 0], L4: [6, 40], L5: [-6, 40] }], [10, { up: 2, wide: -1, L0: [-40, -30], L2: [40, -30], L1: [-24, 10], L3: [24, 10], L4: [6, 40], L5: [-6, 40] }, 'line'], [12, { up: 2, wide: -0.45, L0: [-40, -20], L2: [40, -50], L1: [-24, 0], L3: [24, 20], L4: [6, 40], L5: [-6, 40] }, 'line'], [12.01, { up: 2, wide: 0.45, L0: [-40, -20], L2: [40, -50], L1: [-24, 0], L3: [24, 20], L4: [6, 40], L5: [-6, 40] }], [14, { up: 2, wide: 1, L0: [-40, -30], L2: [40, -30], L1: [-24, 10], L3: [24, 10], L4: [6, 40], L5: [-6, 40] }, 'line'], [28, { ...star, up: 3 }], [36, 'rest', 'both']] },
      // Flips over and screws himself into the ground, point first
      drill: { loop: [7, 79, 6], trail: ['bolt', 'leg0', 'leg2'], cut: [6, 80], long: 6, keys: [[0, { ...curl, turn: 0 }], [6, { ...curl, turn: 180, ballista: [-90, 1.2] }, 'both'], [7, { ...behind, turn: 180, wide: 1, ballista: [-90, 1.5], bowF: -30, bowB: 30 }], [10, { ...behind, turn: 180, wide: 0.45, ballista: [-90, 1.5], bowF: -30, bowB: 30 }, 'line'], [13, { ...behind, turn: 180, wide: 1, ballista: [-90, 1.5], bowF: -30, bowB: 30 }, 'line']] },
      drill1: { keys: [[0, { ...star, turn: 180, up: 4, ballista: [-90, 0.8] }], [8, { ...curl, turn: 300, up: 6 }, 'line'], [13, { turn: 360, body: [0, 0, 14] }, 'line'], [18, 'rest', 'both']] },
      // Rears up and knits a web between his front legs
      web: { trail: ['leg2', 'leg3'], cut: [1, 11], long: 8, keys: [[0, 'rest'], [3, { body: [-26, -6, -8], head: 8, L2: [-10, -120], L3: [30, -70], L5: [10, -30], ballista: -120 }], [5, { body: [-24, -6, -8], head: 8, L2: [40, -80], L3: [-6, -130], L5: [24, -40], ballista: -118 }, 'line'], [7, { body: [-24, -6, -8], head: 8, L2: [0, -128], L3: [40, -76], L5: [10, -30], ballista: -118 }, 'line'], [10, { go: 5, body: [8, 4, 0], head: -6, L2: [78, -110], L3: [90, -30], L5: [70, -14], ballista: -86 }, 'in'], [14, { go: 5, body: [8, 4, 0], head: -6, L2: [72, -106], L3: [84, -28], L5: [64, -12], ballista: -86 }], [22, 'rest', 'both']] },
      // Sets a second ballista down in front of him
      nest: { keys: [[0, 'rest'], [6, { body: [-20, -4, -6], head: 6, L2: [-40, -96], L3: [-26, -100], ballista: [-120, 0.9] }], [12, { go: 3, body: [30, 6, 8], head: -8, L2: [30, -16], L3: [44, -10], ballista: [-10, 1.1], loaded: 0 }, 'in'], [18, { go: 3, body: [28, 6, 7], head: -8, L2: [30, -14], L3: [44, -8], ballista: [-16, 1], loaded: 0 }], [26, 'rest', 'both']] },
      // Everything he has goes through one shot
      royal: { keys: [[0, 'rest'], [8, { ...brace, aim: 1, pull: 1.4, bowF: 6, bowB: -6, ballista: [-90, 1.1] }], [26, { ...brace, aim: 1, pull: 2.3, bowF: 24, bowB: -24, ballista: [-90, 1.35], body: [0, -10, 5] }, 'both'], [28, { ...brace, ...fired, aim: 1, go: -4, bowF: -24, bowB: 24, ballista: [-90, 1.4], body: [0, -16, 5] }, 'in'], [56, { ...brace, ...fired, aim: 1, go: -4, bowF: -20, bowB: 20, ballista: [-90, 1.4], body: [0, -18, 5] }, 'line'], [58, { ...brace, ...fired, aim: 1, go: -9, bowF: -34, bowB: 34, ballista: [-90, 1.5], body: [-6, -22, 4] }, 'in'], [70, { ...brace, ...fired, aim: 1, go: -6, ballista: [-90, 1.1], body: [0, -10, 4] }], [84, 'rest', 'both']], live: (v, at, p, clock) => { if (p.time > 14 && p.time < 62) { v[at.go] += Math.sin(clock * 2.3); v[at.up] += Math.cos(clock * 1.7) * 0.7; } } },
    },
  };
  if (typeof module !== 'undefined') module.exports = { narendra: poses }; else (root.Poses = root.Poses || {}).narendra = poses;
})(typeof self !== 'undefined' ? self : this);
