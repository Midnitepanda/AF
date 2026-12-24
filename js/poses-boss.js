// How the bosses move. A fighter who was taken over keeps their own poses, and gets new timelines made out of them.
// King Hollow has poses of his own: slow, upright and patient, until he isn't. How to read a pose: see puppet.js.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', all = node ? Object.assign({}, require('./poses-wiggles.js'), require('./poses-bogwick.js'), require('./poses-tribbles.js')) : root.Poses, out = {};
  // 'heavy.1' is the second pose of that attack, 'idle' the first pose of standing still
  function possessed(soul, lines) {
    const set = all[soul], pose = (name) => { const [a, n] = name.split('.'); return set.moves[a] ? set.moves[a][n || 0] : set[a].keys ? set[a].keys[(n || 0) % set[a].keys.length] : set[a]; };
    const specials = {};
    for (const [id, keys] of Object.entries(lines)) specials[id] = { keys: keys.map(([at, name, ease]) => [at, name === 'rest' ? 'rest' : pose(name), ease]) };
    out[soul + 'Boss'] = Object.assign({}, set, { specials });
  }
  const run = (id, n, len = 6) => Array.from({ length: 34 }, (_, k) => [k * len + n, `${id}.${k % 2 ? 2 : 0}`, 'both']);
  possessed('wiggles', {
    bossPounce: [[0, 'rest'], [20, 'land'], [28, 'land']], bossPounce1: [[28, 'rise'], [40, 'rise'], [60, 'heavydown.0'], [80, 'heavydown.0']], bossPounce2: [[200, 'land'], [225, 'land'], [240, 'rest', 'both']],
    bossRush: [[0, 'rest'], [14, 'block'], [34, 'block.1']], bossRush1: run('dash', 34), bossRush2: [[200, 'hurt'], [250, 'hurt'], [270, 'rest', 'both']],
    bossBite: [[0, 'rest'], [16, 'side.0'], [23, 'side.1', 'in'], [30, 'side.2'], [36, 'heavyside.0'], [42, 'heavyside.1', 'in'], [52, 'heavyside.2'], [74, 'rest', 'both']],
    bossFangs: [[0, 'rest'], [18, 'win'], [30, 'win.1'], [80, 'win'], [100, 'win.1'], [120, 'rest', 'both']],
    bossShields: [[0, 'rest'], [20, 'light3.0'], [25, 'light3.1', 'in'], [34, 'light3.0'], [39, 'light3.1', 'in'], [48, 'light3.0'], [53, 'light3.1', 'in'], [70, 'light3.2'], [96, 'rest', 'both']],
  });
  possessed('bogwick', {
    bossTongue: [[0, 'rest'], [22, 'side.0'], [30, 'side.1', 'in'], [40, 'side.1'], [60, 'side.2'], [84, 'rest', 'both']],
    bossHops: [[0, 'land'], [22, 'land'], [28, 'rise'], [60, 'fall']], bossHops1: [[22, 'rise'], [60, 'fall']], bossHops2: [[22, 'rise'], [60, 'fall']], bossHops3: [[22, 'rise'], [60, 'fall']], bossHops9: [[230, 'land'], [262, 'land'], [282, 'rest', 'both']],
    bossRain: [[0, 'rest'], [18, 'heavyup.0'], [26, 'heavyup.1', 'in'], [120, 'heavyup.1'], [150, 'rest', 'both']],
    bossBubbles: [[0, 'rest'], [20, 'heavyside.0'], [25, 'heavyside.1', 'in'], [72, 'heavyside.1'], [100, 'rest', 'both']],
    bossTide: [[0, 'rest'], [30, 'heavydown.0'], [40, 'heavydown.1', 'in'], [58, 'heavydown.0'], [66, 'heavydown.1', 'in'], [84, 'heavydown.0'], [92, 'heavydown.1', 'in'], [130, 'rest', 'both']],
  });
  possessed('tribbles', {
    bossPaws: [[0, 'rest'], [16, 'heavyup.0'], [24, 'heavydown.1', 'in'], [44, 'heavyup.0'], [54, 'heavydown.1', 'in'], [74, 'heavyup.0'], [84, 'heavydown.1', 'in'], [130, 'rest', 'both']],
    bossSwipe: [[0, 'rest'], [16, 'side.0'], [22, 'side.1', 'in'], [30, 'side.2'], [40, 'heavyside.0'], [46, 'heavyside.1', 'in'], [58, 'heavyside.2'], [80, 'rest', 'both']],
    bossYarn: [[0, 'rest'], [20, 'light3.0'], [27, 'light3.1', 'in'], [42, 'light3.0'], [49, 'light3.1', 'in'], [64, 'light3.0'], [71, 'light3.1', 'in'], [96, 'rest', 'both']],
    bossSurf: [[0, 'rest'], [18, 'land'], [36, 'land']], bossSurf1: [[36, 'dash'], [46, 'dash.1'], [300, 'dash.1']], bossSurf2: [[200, 'hurt'], [246, 'hurt'], [262, 'rest', 'both']],
    bossDream: [[0, 'rest'], [20, 'win'], [150, 'win'], [170, 'rest', 'both']],
  });

  const claws = (a, b) => ({ armF: a, foreF: b }), far = (a, b) => ({ armB: a, foreB: b });
  const lunge = { FF: [26, 0, 0], FB: [-22, 0, 14] }, reach = { ...claws([-10, 1.5], [0, 1.4]), ...far(120, 80) }, wide = { ...claws(-30, -60), ...far(210, 240) }, kneel = { body: [16, 0, 26], head: [14, 0, 0], ...claws(80, 70), ...far(100, 60), FF: [16, 0, 0], FB: [-20, 0, 16] };
  out.hollow = {
    base: { ...claws(74, 26), ...far(118, 62) },
    idle: { len: 150, keys: [{}, { body: [2, 0, 3], head: [-2, 0, 1.5], ...claws(78, 34), ...far(114, 56), moon: [0, 0, 0, 1.12] }] },
    run: { len: 62, keys: [{ body: [8, 2, 2], head: -4, FF: [20, 0, -10], FB: [-16, -8, 26], ...claws(96, 60) }, { up: 1, body: [6, 2, -2], head: -4, FF: [0, 0, 0], FB: [10, -14, 8], ...claws(84, 40) }, { body: [8, 2, 2], head: -4, FF: [-24, -8, 26], FB: [30, 0, -10], ...claws(66, 20) }, { up: 1, body: [6, 2, -2], head: -4, FF: [-2, -14, 8], FB: [8, 0, 0], ...claws(80, 34) }] },
    rise: { body: -4, ...wide, FF: [0, -10, 20], FB: [-6, -4, 30] }, fall: { body: 6, ...wide, FF: [6, -8, -10], FB: [-6, -12, 20] }, land: { ...kneel },
    block: { ...claws(-60, -80), ...far(-40, -70) }, wall: {}, roll: { body: 30 }, dash: { ...reach, ...lunge, body: 24 }, parry: { ...claws(-60, -80) },
    // On one knee, holding his chest
    hurt: { len: 46, keys: [{ ...kneel, foreF: 200, moon: [0, 0, 0, 0.8] }, { ...kneel, body: [19, 0, 28], foreF: 206, head: [20, 0, 1], moon: [0, 0, 0, 0.62] }] },
    launched: { ...wide, body: -14, head: -20 }, pinned: { ...wide, body: -10, head: -16 }, cocoon: {},
    ko: { ...kneel, body: [34, 4, 36], head: [30, 0, 4], ...claws(90, 90), ...far(90, 90) },
    win: { len: 90, keys: [{ body: [-6, 0, 0], head: -14, ...wide }, { body: [-8, 0, 1], head: -18, ...claws(-36, -66), ...far(216, 246), moon: [0, 0, 0, 1.3] }] },
    moves: {},
    specials: {
      hollowClaw: { trail: ['claw'], big: 1, long: 14, keys: [[0, 'rest'], [18, { body: [-10, -4, 2], ...claws(200, 230) }], [23, { go: 8, body: [16, 4, 4], ...reach, ...lunge }, 'in'], [36, { go: 6, body: [4, 0, 2], ...claws(120, 150), ...far(-120, -90) }], [43, { go: 12, body: [20, 4, 6], ...claws(130, 110), ...far([0, 1.6], [6, 1.5]), ...lunge }, 'in'], [62, { body: [-14, -4, 10], ...claws(100, 120), ...far(120, 130) }], [70, { go: 10, up: 3, body: [-4, 4, -6], head: -12, ...claws([-70, 1.5], [-80, 1.4]), ...far(-100, -80), ...lunge }, 'in'], [80, { go: 8, body: [-4, 2, -2], ...claws(-90, -100), ...lunge }], [100, 'rest', 'both']] },
      hollowRoots: { keys: [[0, 'rest'], [22, { body: [-8, 0, -4], head: -12, ...claws(-80, -90), ...far(-100, -90) }], [28, { body: [30, 4, 24], head: 6, ...claws([70, 1.2], [84, 1.3]), ...far([80, 1.2], [90, 1.3]), ...lunge }, 'in'], [100, { body: [28, 4, 24], head: 8, ...claws([72, 1.2], [86, 1.3]), ...far([80, 1.2], [90, 1.3]), ...lunge }], [130, 'rest', 'both']] },
      hollowLights: { keys: [[0, 'rest'], [26, { body: [-6, 0, 0], head: [16, 0, 0], ...wide }], [32, { body: [8, 2, 0], head: [20, 2, 2], ...claws([0, 1.2], [-10, 1.2]), ...far(200, 220) }, 'in'], [104, { body: [6, 2, 0], head: [16, 2, 2], ...claws([-4, 1.2], [-14, 1.2]), ...far(200, 220) }], [130, 'rest', 'both']] },
      hollowCharge: { keys: [[0, 'rest'], [22, { go: -8, body: [20, -4, 10], head: [50, 0, 6], ...claws(120, 150), ...far(150, 170), FB: [-20, 0, 10] }], [40, { go: -10, body: [24, -6, 12], head: [54, 0, 6], ...claws(124, 154), ...far(154, 174), FB: [-26, 0, 14] }]] },
      hollowCharge1: { trail: ['antler'], big: 1, long: 12, keys: Array.from({ length: 30 }, (_, k) => [40 + k * 5, { up: k % 2 ? 3 : 0, body: [40, 6, 8], head: [46, 4, 4], ...claws(160, 180), ...far(170, 190), FF: k % 2 ? [30, 0, -10] : [-30, -8, 30], FB: k % 2 ? [-26, -8, 30] : [34, 0, -10] }, 'both']) },
      hollowCharge2: { keys: [[200, { ...kneel, head: 34 }], [250, kneel], [270, 'rest', 'both']] },
      hollowMoon: { keys: [[0, 'rest'], [24, { body: [-14, 0, 0], head: -30, ...wide, moon: [0, 0, 0, 1.6] }], [150, { body: [-12, 0, 1], head: -34, ...claws(-50, -80), ...far(230, 260), moon: [0, 0, 0, 1.4] }], [180, 'rest', 'both']] },
      hollowDrain: { keys: [[0, 'rest'], [26, { body: [10, 0, 8], head: 14, ...claws([10, 1.2], [-20, 1.2]), ...far([170, 1.2], [200, 1.2]), moon: [0, 0, 0, 0.6] }], [112, { up: 4, body: [18, 0, 12], head: 22, ...claws(100, 200), ...far(100, 0), moon: [0, 0, 0, 0.3] }], [130, { up: 10, body: [-16, 0, -8], head: -26, ...wide, moon: [0, 0, 0, 2.1] }, 'in'], [160, { up: 6, body: [-10, 0, -4], head: -20, ...wide, moon: [0, 0, 0, 1.5] }], [210, 'rest', 'both']] },
    },
  };
  if (node) module.exports = out; else Object.assign(root.Poses, out);
})(typeof self !== 'undefined' ? self : this);
