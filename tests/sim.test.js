// Run with: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js');
const { IN, ONE, FIGHTERS, MAP } = Sim;

// Runs player 1 with inputs from a function of the frame number.
function run(kind, frames, input, setup) {
  const s = Sim.create([kind, 'victor'], false);
  if (setup) setup(s.players[0], s);
  const events = [];
  for (let i = 0; i < frames; i++) events.push(...Sim.step(s, [input(i, s.players[0]), 0]).filter((e) => e.player === 0));
  return { p: s.players[0], s, events };
}

test('the same inputs always give the same fight, in whole numbers', () => {
  const play = () => {
    const s = Sim.create(['evenfall', 'defeater'], true);
    let seed = 7;
    for (let i = 0; i < 20000; i++) {
      if (i % 5 === 0) seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      Sim.step(s, [(seed >> 8) & 31, (seed >> 16) & 31]);
      for (const p of s.players) {
        for (const [k, v] of Object.entries(p)) if (k !== 'kind') assert.ok(Number.isInteger(v), `${k} is ${v}`);
        assert.ok(p.x > 0 && p.x < MAP.width * ONE && p.y <= MAP.ground * ONE && p.y >= MAP.ceiling * ONE, 'stays in the arena');
      }
    }
    return JSON.stringify(s);
  };
  assert.strictEqual(play(), play());
});

for (const kind of Object.keys(FIGHTERS)) {
  test(`${kind}: one jump reaches a low platform, and down drops off it`, () => {
    const up = run(kind, 90, (i) => (i < 40 ? IN.JUMP : 0), (p) => { p.x = 163 * ONE; });
    assert.strictEqual(up.p.ground, 2);
    assert.strictEqual(up.p.y, 169 * ONE);
    const down = run(kind, 180, (i) => (i < 40 ? IN.JUMP : i === 100 ? IN.DOWN : 0), (p) => { p.x = 163 * ONE; });
    assert.strictEqual(down.p.ground, 1);
  });
  test(`${kind}: bounces off both walls`, () => {
    for (const [x, dir] of [[90, IN.LEFT], [450, IN.RIGHT]]) {
      const r = run(kind, 120, (i, p) => dir | (i < 10 ? IN.JUMP : p.wall && !(p.prev & IN.JUMP) ? IN.JUMP : 0), (p) => { p.x = x * ONE; });
      assert.ok(r.events.some((e) => e.type === 'wall'), `no bounce at ${x}`);
    }
  });
  test(`${kind}: a roll goes through the ball, standing still does not`, () => {
    const ball = (p, s) => { Object.assign(s.ball, { on: 1, x: p.x + 70 * ONE, y: p.y - 15 * ONE, vx: -4 * ONE, vy: 0 }); };
    const roll = run(kind, 20, (i) => (i === 0 ? IN.ROLL | IN.RIGHT : 0), ball);
    assert.deepStrictEqual([roll.p.hits, roll.p.dodges], [0, 1]);
    const still = run(kind, 20, () => 0, ball);
    assert.deepStrictEqual([still.p.hits, still.p.dodges], [1, 0]);
  });
}

test('evenfall glides while jump is held', () => {
  const start = (p) => { p.x = 280 * ONE; p.y = 50 * ONE; p.ground = 0; p.airJumps = 0; };
  const glide = run('evenfall', 40, () => IN.JUMP, start), fall = run('evenfall', 40, () => 0, start);
  assert.ok(glide.p.y < fall.p.y);
});
