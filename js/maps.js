// The arenas: where you can stand, where the walls are, and what moves in each one.
//
// To add one, put it at the end of LIST and draw its picture with tools/draw-maps.py. A match knows its map by its
// place in the list (rules.map), so never change the order. Whole numbers only, like everything in sim.js.
(function (root) {
  'use strict';
  const RANDOM = -1; // rules.map: the match picks one by its own seed, so both computers get the same map

  // Heights and widths are in map pixels. platforms: you can jump up through them and drop down.
  // leftWall, rightWall: [height on screen, how far the wall reaches]. wallTop: above this the left side is open.
  // cliffTop: the slope on top of the left cliff. deck: the ground only goes from here to here, and beside it you fall.
  // water, lamp: what moves, see below.
  const COMMON = { width: 564, height: 270, ground: 238, ceiling: 30, wallTop: -400, cliffTop: null, deck: null, water: null, lamp: null };
  const LIST = [
    {
      name: 'Sunrise Meadow', picture: 'first-map-tall', // measured from assets/first-map-tall.png
      platforms: [{ x0: 125, x1: 201, y: 169 }, { x0: 350, x1: 426, y: 169 }, { x0: 233, x1: 318, y: 112 }, { x0: 439, x1: 508, y: 142 }],
      wallTop: 113, cliffTop: { x1: 41, y0: 98, y1: 113 },
      leftWall: [[113, 41], [164, 55], [178, 58], [185, 56], [200, 42], [211, 28], [229, 20], [238, 16]],
      rightWall: [[0, 508], [217, 508], [238, 491]],
    },
    {
      name: 'Sunken Swamp', picture: 'swamp',
      platforms: [{ x0: 40, x1: 142, y: 146 }, { x0: 422, x1: 524, y: 146 }, { x0: 230, x1: 334, y: 182 }, { x0: 237, x1: 327, y: 104 }],
      leftWall: [[0, 40], [35, 44], [105, 36], [170, 44], [195, 43], [210, 45], [225, 50], [238, 55]],
      rightWall: [[0, 521], [12, 520], [82, 528], [152, 520], [195, 521], [210, 518], [225, 513], [238, 507]],
      // Steps it stays low, rises, stays high and sinks again. deep: how high it gets, just below the stump.
      water: { low: 480, rise: 300, high: 420, sink: 240, deep: 46, slow: 66 },
    },
    {
      name: 'Amber Treetops', picture: 'treetops',
      platforms: [{ x0: 190, x1: 374, y: 164 }, { x0: 114, x1: 190, y: 112 }, { x0: 376, x1: 484, y: 112 }, { x0: 36, x1: 86, y: 192 }, { x0: 478, x1: 528, y: 192 }],
      leftWall: [[0, 38], [40, 41], [118, 35], [196, 41], [275, 35]],
      rightWall: [[0, 523], [68, 529], [146, 523], [225, 529], [302, 523]],
      deck: { x0: 120, x1: 444, fall: 296, hurt: 70, toss: 2560 }, // fall: how far down before the leaves throw you back. toss: how hard, in 1/256 pixels
    },
    {
      name: 'Moonlit Castle', picture: 'castle',
      platforms: [{ x0: 44, x1: 130, y: 168 }, { x0: 434, x1: 520, y: 168 }, { x0: 222, x1: 342, y: 128 }], // the last one is the chandelier
      leftWall: [[0, 45]], rightWall: [[0, 519]],
      // hits: strong hits it takes. shake: steps of warning. lies: how long it stays down. bottom: how far below its ring the candles reach.
      lamp: { x: 282, y: 128, half: 60, bottom: 20, hits: 3, shake: 34, lies: 100, damage: 105 },
    },
  ].map((m) => Object.assign({}, COMMON, m));

  // How deep the water is after so many steps of fighting, in 1/256 pixels
  function depth(w, time) {
    const t = time % (w.low + w.rise + w.high + w.sink), deep = w.deep * 256;
    if (t < w.low) return 0;
    if (t < w.low + w.rise) return Math.trunc((deep * (t - w.low)) / w.rise);
    if (t < w.low + w.rise + w.high) return deep;
    return Math.trunc((deep * (w.low + w.rise + w.high + w.sink - t)) / w.sink);
  }
  // Which map a match is on. seed: only for a random one.
  const choose = (map, seed) => (map === RANDOM ? seed % LIST.length : LIST[map] ? map : 0);

  const api = { LIST, RANDOM, depth, choose };
  if (typeof module !== 'undefined') module.exports = api; else root.Maps = api;
})(typeof self !== 'undefined' ? self : this);
