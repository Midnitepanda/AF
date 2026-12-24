// The maps: standing, falling, water, the chandelier, and that both sides of an online fight agree.
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js');
const Maps = require('../js/maps.js');
const { ONE, IN, FIGHTERS, MAP } = Sim, KINDS = Object.keys(FIGHTERS);
const [MEADOW, SWAMP, TREETOPS, CASTLE] = [0, 1, 2, 3];
const start = (map, kinds = ['victor', 'evenfall'], more) => { const s = Sim.create(kinds, { practice: true, rules: { map }, seed: 5, ...more }); return s; };
const run = (s, n, a = 0, b = 0) => { const all = []; for (let k = 0; k < n; k++) all.push(...Sim.step(s, [typeof a === 'function' ? a(k) : a, b])); return all; };
const put = (p, x, y, more) => Object.assign(p, { x: x * ONE, y: y * ONE, vx: 0, vy: 0, ground: 0 }, more);

test('a random map comes from the seed, and an unknown one becomes the first', () => {
  const at = (seed) => Sim.create(['victor', 'victor'], { rules: { map: Maps.RANDOM }, seed }).rules.map;
  assert.deepStrictEqual([0, 1, 2, 3, 4].map(at), [0, 1, 2, 3, 0]);
  assert.strictEqual(Sim.create(['victor', 'victor'], { rules: { map: 99 } }).rules.map, 0);
});

for (const [n, map] of Maps.LIST.entries()) test(`${map.name}: everyone can stand on every platform and stays between the walls`, () => {
  for (const kind of KINDS) for (const q of map.platforms) {
    const s = start(n, [kind, 'victor']); put(s.players[0], (q.x0 + q.x1) >> 1, q.y - 12); put(s.players[1], 282, map.ground);
    run(s, 60);
    if (!s.players[0].hover || kind !== 'tribbles') assert.strictEqual(s.players[0].y, q.y * ONE, `${kind} on ${q.y}`);
  }
  for (const way of [IN.LEFT, IN.RIGHT]) { const s = start(n); run(s, 200, way); assert.ok(s.players[0].x > 0 && s.players[0].x < 564 * ONE); }
});

test('treetops: a fall hurts, throws you back up, and never knocks you out', () => {
  const s = start(TREETOPS), p = s.players[0]; put(p, 90, 230); put(s.players[1], 400, 238);
  const before = p.health, events = run(s, 40);
  assert.strictEqual(events.filter((e) => e.type === 'fell').length, 1);
  assert.strictEqual(p.health, before - 70); assert.ok(p.y < 238 * ONE);
  put(p, 90, 290, { health: 20, vy: 5 * ONE }); run(s, 6); assert.strictEqual(p.health, 1);
});

test('treetops: whoever is thrown back can reach the branch again, and walking off it drops you', () => {
  for (const kind of KINDS) {
    const s = start(TREETOPS, [kind, 'victor']); put(s.players[0], 90, 290, { vy: ONE });
    run(s, 90, IN.RIGHT); assert.ok(s.players[0].y <= 238 * ONE, kind);
    const t = start(TREETOPS, [kind, 'victor']); assert.ok(run(t, 260, IN.LEFT).some((e) => e.type === 'fell'), kind);
  }
});

test('treetops: whoever is knocked out ends up on the branch', () => {
  for (const kind of KINDS) for (const x of [50, 90, 118, 446, 500]) for (const y of [120, 230, 285]) {
    const s = Sim.create(['victor', kind], { rules: { map: TREETOPS, wins: 1 }, seed: 3 }); while (s.phase !== 1) Sim.step(s, [0, 0]);
    put(s.players[0], 282, 238, { ground: 1 }); put(s.players[1], x, y, { health: 0, stun: 200, launched: 1, bounce: 1, vy: -5 * ONE, vx: (x < 282 ? -5 : 5) * ONE });
    run(s, 110); const q = s.players[1]; assert.ok(q.x > 105 * ONE && q.x < 459 * ONE && q.y <= 238 * ONE, `${kind} from ${x} ${y}: ${q.x / ONE} ${q.y / ONE}`);
  }
});

test('swamp: the water waits for the fight, rises, slows you and sinks', () => {
  const w = Maps.LIST[SWAMP].water, s = Sim.create(['victor', 'evenfall'], { rules: { map: SWAMP }, seed: 1 });
  while (s.phase !== 1) { Sim.step(s, [0, 0]); assert.strictEqual(s.tide, 0); }
  run(s, w.low + w.rise + 10); assert.strictEqual(s.water, w.deep * ONE); assert.strictEqual(s.players[0].wet, 1);
  run(s, 30, IN.RIGHT); const slow = s.players[0].vx;
  run(s, w.high + w.sink); assert.strictEqual(s.water, 0); assert.strictEqual(s.players[0].wet, 0);
  put(s.players[0], 120, 238, { ground: 1 }); run(s, 30, IN.RIGHT); assert.ok(slow < s.players[0].vx);
});

test('castle: three strong hits bring the chandelier down on whoever is under it, and it goes back up', () => {
  const s = start(CASTLE), L = Maps.LIST[CASTLE].lamp, [p, q] = s.players, seen = [];
  put(q, 300, 238, { ground: 1 });
  const health = q.health, on = () => s.players[0].y === 128 * ONE;
  put(p, 250, 128, { ground: 2 });
  for (let k = 0; k < 900 && s.lamp.act < 2; k++) { if (!s.lamp.act) put(p, 282, 160); seen.push(...run(s, 1, k % 60 ? 0 : IN.HEAVY)); }
  assert.strictEqual(seen.filter((e) => e.type === 'rattle').length, L.hits);
  put(p, 100, 238, { ground: 1, move: 0 }); q.mercy = 0;
  const fall = run(s, 60); assert.ok(fall.some((e) => e.type === 'crashed')); assert.ok(fall.some((e) => e.type === 'hit' && e.thing === 'lamp')); assert.ok(q.health < health);
  put(p, 282, 120); run(s, 8); assert.ok(!on(), 'nobody stands where it was');
  run(s, 300); assert.deepStrictEqual([s.lamp.act, s.lamp.down], [0, 0]);
  put(p, 282, 120); run(s, 30); assert.ok(on());
});

test('castle: light attacks do nothing to the chandelier', () => {
  const s = start(CASTLE); for (let k = 0; k < 300; k++) { put(s.players[0], 282, 160); Sim.step(s, [k % 30 ? 0 : IN.LIGHT, 0]); }
  assert.strictEqual(s.lamp.hurt, 0);
});

for (const n of [SWAMP, TREETOPS, CASTLE]) test(`${Maps.LIST[n].name}: wild fights always come out the same, also with another map in between`, () => {
  KINDS.forEach((kind, a) => {
    const kinds = [kind, KINDS[(a + 3) % KINDS.length]], make = () => { const s = Sim.create(kinds, { rules: { map: n, wins: 5, cards: 2, start: 3 }, seed: a * 31 + n }); return s; };
    const one = make(), other = Sim.create(['victor', 'wiggles'], { rules: { map: (n + 1) % 4 }, seed: 9 });
    let two = make(), seed = a + n * 100, was = [0, 0];
    const dice = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) >> 8;
    for (let f = 0; f < 5000; f++) {
      if (f % 7 === 0) was = [0, 1].map(() => { let v = dice() & 0x1ff; if (dice() % 3) v &= ~IN.BLOCK; if (dice() % 2) v &= ~IN.DOWN; return v; });
      Sim.step(one, was); if (f % 5 === 0) Sim.step(other, was);
      if (f % 400 === 0) two = structuredClone(two);
      Sim.step(two, was);
      for (const p of one.players) {
        assert.ok(Number.isInteger(p.x) && Number.isInteger(p.y) && Number.isInteger(p.vx) && Number.isInteger(p.vy) && Number.isInteger(p.health), `${kinds} at ${f}`);
        assert.ok(p.x > 0 && p.x < 564 * ONE && p.y < 330 * ONE, `${kinds} left the map at ${f}: ${p.x / ONE} ${p.y / ONE}`);
      }
      if (f % 100 === 0) assert.deepStrictEqual(two, one);
    }
    assert.deepStrictEqual(two, one);
  });
});
