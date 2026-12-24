// Two computers fighting each other over a bad connection. Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js');
const Rollback = require('../js/rollback.js');

const KINDS = ['evenfall', 'defeater'];
const step = (s, keys) => Sim.step(s, keys);
function fighter(seed, lean) { // presses keys like a busy player, mostly towards the other one
  let r = seed, held = 0;
  return () => { r = (r * 1103515245 + 12345) & 0x7fffffff; if ((r >> 8) % 7 === 0) held = (r >> 27) & 3 ? ((r >> 12) & 0x1f60) | lean : (r >> 12) & 0x1fff; return held; };
}
// ping: one way, in milliseconds. jitter: how much longer it can take. loss: how many messages never arrive.
function duel({ kinds = KINDS, seconds = 40, ping = 60, jitter = 30, loss = 0.1, delay = 2, late = 0, slow = 1, every = 1, wins = 3, during, seed = 5 }) {
  const options = { rules: { wins, cards: 1 }, seed: 77 };
  const make = (me) => Rollback.create({ id: 1, state: Sim.create(kinds, options), me, delay, step });
  const sides = [make(0), make(1)], press = [fighter(seed, Sim.IN.RIGHT), fighter(seed * 31, Sim.IN.LEFT)], mail = [[], []], keys = [new Array(delay).fill(0), new Array(delay).fill(0)];
  const clock = [0, late], shown = [[], []], stats = { waits: 0, worst: 0 };
  let r = 99;
  const ticks = [0, 0];
  const chance = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return (r >> 8) / (0x7fffffff >> 8); };
  for (let t = 0; t < seconds * 1000; t++) {
    sides.forEach((side, i) => {
      mail[i] = mail[i].filter((m) => { if (m.at > t) return true; side.receive(JSON.parse(m.text)); return false; });
      if (t < clock[i]) return;
      clock[i] = Math.max(clock[i], t - 100) + (1000 / 60) * side.pace() * (i ? slow : 1);
      const k = press[i](), { events, moved } = side.tick(k);
      if (moved) keys[i].push(k);
      shown[i].push(...events); if (!moved) stats.waits++;
      if (++ticks[i] % every === 0 && chance() >= loss) mail[1 - i].push({ at: t + ping + chance() * jitter, text: JSON.stringify(side.packet()) });
      if (during) during(sides, side.frame, i);
    });
    stats.worst = Math.max(stats.worst, Math.abs(sides[0].frame - sides[1].frame));
  }
  // The same keys without any connection in between.
  const plain = Sim.create(kinds, options), said = [], sure = Math.min(sides[0].frame, sides[1].frame) - 80;
  while (plain.frame < sure) said.push(...Sim.step(plain, [keys[0][plain.frame], keys[1][plain.frame]]));
  return { sides, plain, said, shown, stats, keys };
}
test('pausing over a bad connection stops both at the same step, and only the one who paused goes on', () => {
  const options = { rules: { wins: 3, cards: 0 }, seed: 9 }, P = Sim.PAUSE;
  const sides = [0, 1].map((me) => Rollback.create({ id: 1, state: Sim.create(KINDS, options), me, delay: 2, step })), press = [fighter(5, Sim.IN.RIGHT), fighter(8, Sim.IN.LEFT)], keys = [[0, 0], [0, 0]], mail = [[], []];
  // Player 2 pauses at 200, player 1 can't end it at 300, player 2 goes on at 400. Player 1 pauses at 700 while player 2 does too.
  const extra = [{ 300: P, 700: P, 800: P }, { 200: P, 400: P, 703: P }], seen = [new Set(), new Set()];
  for (let t = 0; t < 1200; t++) {
    sides.forEach((side, i) => {
      mail[i] = mail[i].filter((m) => { if (m.at > t) return true; side.receive(JSON.parse(m.text)); return false; });
      const k = (press[i]() & 0x1ff) | (extra[i][t] || 0);
      if (side.tick(k).moved) keys[i].push(k); else assert.ok(!extra[i][t], 'the key was read');
      if (side.now.paused) seen[i].add(side.now.paused);
      if (t % 7) mail[1 - i].push({ at: t + 4 + (t % 3), text: JSON.stringify(side.packet()) });
    });
    if (t === 390) assert.deepStrictEqual(sides.map((s) => s.now.paused), [2, 2]);
    if (t === 520) assert.deepStrictEqual(sides.map((s) => s.now.paused), [0, 0]);
    if (t === 780) assert.deepStrictEqual(sides.map((s) => s.now.paused), [1, 1]);
  }
  assert.ok(!sides[0].split && !sides[1].split, 'never out of step');
  const [a, b] = settle(sides), plain = Sim.create(KINDS, options);
  assert.strictEqual(a.frame, b.frame);
  assert.strictEqual(Rollback.sum(a), Rollback.sum(b));
  for (let n = 0; plain.frame < a.frame; n++) Sim.step(plain, [keys[0][n], keys[1][n]]);
  assert.strictEqual(Rollback.sum(plain), Rollback.sum(a), 'the same as without a connection');
});
// Lets every message arrive, so both can finish what they were guessing.
function settle(sides) { for (let n = 0; n < 3; n++) { sides[0].receive(sides[1].packet()); sides[1].receive(sides[0].packet()); } return sides.map((s) => s.sure); }

for (const [name, how] of Object.entries({
  'a good connection': { ping: 15, jitter: 5, loss: 0, delay: 1 },
  'a far friend with lost messages': { ping: 70, jitter: 40, loss: 0.15 },
  'a relay': { ping: 120, jitter: 60, loss: 0.05, delay: 3, every: 2 },
  'a slower computer that starts late': { ping: 60, late: 300, slow: 1.03, kinds: ['narendra', 'victor'] },
})) {
  test(`both sides see the same fight over ${name}`, () => {
    const { sides, stats, plain, keys } = duel(how);
    assert.ok(!sides[0].split && !sides[1].split, 'never out of step');
    assert.ok(sides[0].frame > 40 * 60 * 0.9, `keeps going: ${sides[0].frame} steps`);
    assert.ok(stats.waits < 60, `hardly ever waits: ${stats.waits}`);
    // Play the rest without a connection too: the end must be exactly the same.
    const [a, b] = settle(sides), early = a.frame < b.frame ? a : b;
    while (plain.frame < early.frame) Sim.step(plain, [keys[0][plain.frame], keys[1][plain.frame]]);
    assert.strictEqual(Rollback.sum(plain), Rollback.sum(early));
    assert.ok(early.round > 1 || early.things.length || early.players.some((p) => p.health < p.maxHealth), 'they really fought');
  });
}
test('nearly everything that happens is shown once, not twice', () => {
  const { shown, said } = duel({ ping: 60, jitter: 20, loss: 0.05, seconds: 45 });
  const kinds = new Set(['hit', 'throw', 'break', 'block', 'jump', 'land', 'roll', 'dash', 'special']), count = (list) => list.filter((e) => kinds.has(e.type)).length;
  const real = count(said);
  assert.ok(real > 60, `${real} things happened`);
  for (const list of shown) assert.ok(Math.abs(count(list) - real) <= real * 0.2, `${count(list)} shown, ${real} real`);
});
test('waits when your friend is gone, and goes on when they are back', () => {
  const options = { seed: 3 }, make = (me) => Rollback.create({ id: 1, state: Sim.create(KINDS, options), me, delay: 2, step });
  const a = make(0), b = make(1);
  for (let i = 0; i < 100; i++) a.tick(Sim.IN.RIGHT);
  assert.strictEqual(a.frame, 2 + Rollback.AHEAD);
  assert.strictEqual(a.tick(0).moved, false);
  for (let i = 0; i < 200; i++) { b.receive(a.packet()); a.receive(b.packet()); a.tick(0); b.tick(0); }
  assert.ok(a.frame > 150 && b.frame > 150);
  const [x, y] = settle([a, b]);
  if (x.frame === y.frame) assert.strictEqual(Rollback.sum(x), Rollback.sum(y));
  assert.ok(!a.split && !b.split);
});
test('if the two fights ever differ, one side is sent over and they match again', () => {
  let broken = false, fixed = 0;
  const { sides } = duel({
    seconds: 30, wins: 7,
    during([a, b], frame, i) {
      if (i === 1 && frame === 400 && !broken) { broken = true; for (const p of b.now.players) p.health -= 7; for (const s of [b.sure]) for (const p of s.players) p.health -= 7; }
      if (i === 0 && a.split) { fixed++; b.load(JSON.parse(JSON.stringify(a.rescue()))); }
    },
  });
  assert.ok(broken && fixed >= 1 && fixed < 5, `fixed ${fixed} times`);
  const [x, y] = settle(sides), sides2 = x.frame === y.frame ? [x, y] : null;
  assert.ok(!sides[0].split);
  if (sides2) assert.strictEqual(Rollback.sum(x), Rollback.sum(y));
});
test('bad messages are ignored', () => {
  const a = Rollback.create({ id: 1, state: Sim.create(KINDS, { seed: 3 }), me: 0, delay: 2, step });
  for (const bad of [null, 5, {}, { id: 2 }, { id: 1, f: 1, n: 1, s: 0, k: 'x' }, { id: 1, f: -1, n: 0, s: 0, k: [] }, { id: 1, f: 1, n: 1, s: 2, k: ['a'] }]) a.receive(bad);
  a.receive({ id: 1, f: 1, n: 999, s: 2, k: [1e9] });
  for (let i = 0; i < 5; i++) a.tick(0);
  a.load({ id: 1 });
  assert.strictEqual(a.frame, 5);
});

test('someone who watches sees exactly the same fight, also when they come in late', () => {
  const { sides, plain } = duel({ ping: 60, loss: 0.1 });
  for (const side of sides) {
    const late = Rollback.watch({ id: 1, state: Sim.create(KINDS, { rules: { wins: 3, cards: 1 }, seed: 77 }), step });
    const { f, runs } = side.keysFrom(0), half = side.keysFrom(f - 50);
    assert.ok(runs.length < f / 2 && half.runs.reduce((n, r) => n + r[0], 0) === 50);
    late.add(JSON.parse(JSON.stringify(runs)));
    while (late.frame < plain.frame) assert.ok(late.tick().moved);
    assert.strictEqual(late.frame, plain.frame);
    assert.strictEqual(Rollback.sum(late.now), Rollback.sum(plain));
  }
});
