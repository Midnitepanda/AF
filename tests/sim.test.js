// Run with: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js');
const { IN, ONE, FIGHTERS, MAP, M } = Sim;

// Runs player 1 with inputs from a function of the frame number.
function run(kind, frames, input, setup) {
  const s = Sim.create([kind, 'victor'], { practice: true });
  if (setup) setup(s.players[0], s);
  const events = [];
  for (let i = 0; i < frames; i++) events.push(...Sim.step(s, [input(i, s.players[0]), 0]).filter((e) => e.player === 0));
  return { p: s.players[0], s, events };
}

test('the same inputs always give the same fight, in whole numbers', () => {
  const play = (kinds) => {
    const s = Sim.create(kinds, { practice: true, ball: true });
    let seed = 7;
    for (let i = 0; i < 20000; i++) {
      if (i % 5 === 0) seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      Sim.step(s, [(seed >> 8) & 511, (seed >> 16) & 511]);
      for (const p of s.players) {
        for (const [k, v] of Object.entries(p)) if (k !== 'kind') assert.ok(Number.isInteger(v), `${k} is ${v}`);
        for (const o of s.things) for (const v of Object.values(o)) if (typeof v !== 'string') assert.ok(Number.isInteger(v), `${o.type} has ${v}`);
        assert.ok(p.x > 0 && p.x < MAP.width * ONE && p.y <= MAP.ground * ONE && p.y >= MAP.ceiling * ONE, 'stays in the arena');
      }
    }
    return JSON.stringify(s);
  };
  for (const kinds of [['evenfall', 'defeater'], ['narendra', 'victor']]) assert.strictEqual(play(kinds), play(kinds));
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

// Two fighters next to each other. Each input is a function of the frame and the state.
function duel(kinds, frames, one, two, options) {
  const s = Sim.create(kinds, options || { practice: true });
  s.players[0].x = 260 * ONE; s.players[1].x = 292 * ONE;
  const events = [];
  for (let i = 0; i < frames; i++) events.push(...Sim.step(s, [one(i, s), two ? two(i, s) : 0]));
  return { s, events, of: (type) => events.filter((e) => e.type === type) };
}
const tap = (bit, every) => (i) => (i % every === 0 ? bit : 0);
const guard = () => IN.BLOCK;

for (const a of Object.keys(FIGHTERS)) for (const b of Object.keys(FIGHTERS)) {
  test(`${a} vs ${b}: light, light, light, heavy, jump, air attack is one combo`, () => {
    const plan = (i, s) => {
      const p = s.players[0];
      if (i % 2) return 0;
      if (!p.move && p.ground) return i < 5 ? IN.LIGHT : 0;
      if (p.move && p.move < M.L3) return IN.LIGHT;
      if (p.move === M.L3) return IN.HEAVY;
      if (p.move === M.HEAVY) return p.landed ? IN.JUMP : 0;
      return IN.LIGHT | IN.RIGHT;
    };
    const r = duel([a, b], 130, plan);
    const best = Math.max(0, ...r.of('hit').map((e) => e.combo));
    assert.ok(best >= 5, `only ${best} hits`);
  });
}
test('blocking stops lights, throws ignore it', () => {
  const full = FIGHTERS.victor.health;
  const light = duel(['victor', 'victor'], 40, tap(IN.LIGHT, 20), guard);
  assert.ok(light.of('block').length && !light.of('hit').length);
  assert.strictEqual(light.s.players[1].health, full);
  assert.strictEqual(duel(['victor', 'victor'], 30, (i) => (i === 0 ? IN.LIGHT | IN.BLOCK : 0), guard).of('throw').length, 1);
});
test('a guard breaks on the third quick heavy, or on one charged heavy', () => {
  for (const kind of Object.keys(FIGHTERS)) {
    const near = (press) => (i, s) => { s.players[1].x = s.players[0].x + 30 * ONE; return press(i); };
    const quick = duel([kind, 'victor'], 200, near(tap(IN.HEAVY, 60)), guard).events.filter((e) => e.type === 'block' || e.type === 'break').map((e) => e.type);
    assert.deepStrictEqual(quick.slice(0, 3), ['block', 'block', 'break'], kind);
    const held = duel([kind, 'victor'], 80, near((i) => (i < 60 ? IN.HEAVY : 0)), guard);
    assert.deepStrictEqual([held.of('block').length, held.of('break').length], [0, 1], kind);
    const early = duel([kind, 'victor'], 80, near((i) => (i < 30 ? IN.HEAVY : 0)), guard);
    assert.deepStrictEqual([early.of('block').length, early.of('break').length], [1, 0], kind);
  }
});
test('a worn guard comes back after a rest', () => {
  const s = Sim.create(['victor', 'victor'], { practice: true });
  s.players[1].guard = 1; s.players[1].guardWait = 120;
  for (let i = 0; i < 110; i++) Sim.step(s, [0, 0]);
  assert.strictEqual(s.players[1].guard, 1);
  for (let i = 0; i < 90; i++) Sim.step(s, [0, 0]);
  assert.strictEqual(s.players[1].guard, Sim.GUARD);
});
test('a roll goes through an attack', () => {
  const r = duel(['victor', 'victor'], 14, (i) => (i === 0 ? IN.LIGHT : 0), (i) => (i === 0 ? IN.ROLL | IN.RIGHT : 0));
  assert.strictEqual(r.of('hit').length, 0);
});
test('down, forward, heavy does the big move for everyone', () => {
  for (const kind of Object.keys(FIGHTERS)) {
    const r = duel([kind, 'victor'], 45, (i) => [IN.DOWN, IN.DOWN, IN.DOWN | IN.RIGHT, IN.RIGHT, IN.RIGHT | IN.HEAVY][i] | 0);
    assert.ok(r.of('hit').some((e) => e.move === M.BIG), kind);
  }
});
test('steering moves you further the longer the combo is', () => {
  const drift = (combo) => {
    const s = Sim.create(['victor', 'victor'], { practice: true }), q = s.players[1];
    Object.assign(q, { y: 100 * ONE, ground: 0, stun: 30, combo, vx: 0, vy: 0 });
    for (let i = 0; i < 20; i++) Sim.step(s, [0, IN.LEFT]);
    return 360 * ONE - q.x;
  };
  assert.ok(drift(8) > drift(2) * 2 && drift(2) > 0);
});
test('a match ends when someone wins three rounds', () => {
  const s = Sim.create(['victor', 'narendra']);
  let kos = 0;
  for (let i = 0; i < 6000 && s.phase !== 3; i++) {
    if (s.phase === 1) { s.players[1].x = s.players[0].x + 30 * ONE; s.players[1].health = 1; }
    kos += Sim.step(s, [i % 4 ? 0 : IN.LIGHT, 0]).filter((e) => e.type === 'ko').length;
  }
  assert.deepStrictEqual([s.phase, s.wins, kos], [3, [3, 0], 3]);
});
test('two attacks landing at the same moment both count', () => {
  const r = duel(['victor', 'victor'], 20, (i) => (i === 0 ? IN.LIGHT : 0), (i) => (i === 0 ? IN.LIGHT : 0));
  assert.deepStrictEqual(r.of('hit').map((e) => e.player).sort(), [0, 1]);
});

// Specials. Player 2 stands far enough away that only the special can reach.
const S = IN.SPECIAL, BS = IN.SPECIAL | IN.BLOCK;
const at = (gap, more) => (i, s) => { if (i === 0) { s.players[1].x = s.players[0].x + gap * ONE; Object.assign(s.players[0], more); } };
function special(kind, frames, gap, one, two, more) {
  const place = at(gap, more);
  return duel([kind, 'victor'], frames, (i, s) => { place(i, s); return one(i, s); }, two);
}
const once = (bits, until) => (i) => (i <= (until || 0) ? bits : 0);
const thingHits = (r, type) => r.events.filter((e) => e.type === 'hit' && e.thing === type).length;

test('stars, orbs, bolts and thrown dung hit from far away', () => {
  for (const [kind, type] of [['victor', 'star'], ['evenfall', 'orb'], ['narendra', 'bolt'], ['defeater', 'dung']]) {
    assert.strictEqual(thingHits(special(kind, 90, 90, once(S)), type), 1, type);
    assert.strictEqual(thingHits(special(kind, 90, 90, once(S), guard), type), 0, `${type} is blocked`);
  }
});
test('a roll goes through a star', () => {
  const r = special('victor', 60, 90, once(S), (i) => (i === 14 ? IN.ROLL | IN.LEFT : 0));
  assert.strictEqual(thingHits(r, 'star'), 0);
});
test('shadow step passes the enemy and comes out facing them', () => {
  const { p1, p2 } = (({ s }) => ({ p1: s.players[0], p2: s.players[1] }))(special('victor', 30, 45, once(BS)));
  assert.ok(p1.x > p2.x); assert.strictEqual(p1.face, -1);
});
test('a held orb is bigger, and Evenfall hovers while casting', () => {
  const big = special('evenfall', 200, 120, once(S, 65)), small = special('evenfall', 200, 120, once(S));
  const dmg = (r) => r.of('hit')[0].damage;
  assert.ok(dmg(big) > dmg(small));
  const air = duel(['evenfall', 'victor'], 40, (i, s) => { if (i === 0) Object.assign(s.players[0], { y: 120 * ONE, ground: 0, coyote: 0 }); return S; });
  assert.ok(air.s.players[0].y < 130 * ONE);
});
test('a spell trap waits, then launches whoever touches it, and can be destroyed', () => {
  const walk = special('evenfall', 160, 120, once(BS), (i) => (i > 50 ? IN.LEFT : 0));
  assert.strictEqual(thingHits(walk, 'trap'), 1);
  const smash = special('evenfall', 80, 60, once(BS), (i) => (i === 25 ? IN.LIGHT : 0));
  assert.strictEqual(smash.s.things.length, 0); assert.strictEqual(thingHits(smash, 'trap'), 0);
});
test('the dung ball grows when held, and is lost when thrown or hit hard', () => {
  const grown = special('defeater', 90, 150, once(S, 80));
  assert.strictEqual(grown.s.players[0].ball, 3); assert.strictEqual(grown.s.things.length, 0);
  assert.strictEqual(special('defeater', 20, 200, once(S)).s.players[0].ball, 0);
  const lost = special('defeater', 40, 30, () => 0, once(IN.HEAVY));
  assert.strictEqual(lost.s.players[0].ball, 0);
  assert.strictEqual(special('defeater', 60, 200, once(S), null, { ball: 0 }).s.players[0].ball, 1);
});
test('a light attack sends the dung ball back at the beetle, and a heavy breaks it', () => {
  const play = (bit) => special('defeater', 120, 150, once(S), (i, s) => {
    const o = s.things[0], q = s.players[1];
    return o && q.x - o.x < (bit === IN.LIGHT ? 60 : 105) * ONE && i % 2 ? bit : 0;
  });
  const back = play(IN.LIGHT);
  assert.ok(back.of('knock').length); assert.ok(back.of('hit').some((e) => e.player === 0 && e.thing === 'dung'));
  const broken = play(IN.HEAVY);
  assert.strictEqual(broken.of('crumble').length, 1); assert.strictEqual(broken.s.things.length, 0);
});
test('silk: bolts cost one, hits give half back, melee gives one, and empty means no bolt', () => {
  assert.strictEqual(special('narendra', 40, 90, once(S)).s.players[0].silk, 5);
  assert.strictEqual(special('narendra', 40, 90, once(S), null, { silk: 1 }).s.things.length, 0);
  assert.strictEqual(special('narendra', 20, 30, once(IN.LIGHT), null, { silk: 0 }).s.players[0].silk, 2);
});
test('a web slows whoever walks in, and breaks when hit', () => {
  const walk = (one) => special('narendra', 60, 90, one, (i) => (i > 25 ? IN.LEFT : 0)).s.players;
  const [a, b] = walk(once(BS)), [, free] = walk(() => 0);
  assert.ok(b.x - free.x > 25 * ONE, 'slowed'); assert.ok(b.x > a.x);
  assert.strictEqual(special('narendra', 60, 75, once(BS), (i) => (i === 25 ? IN.LIGHT : 0)).s.things.length, 0);
});
test('specials follow a normal hit', () => {
  const r = duel(['narendra', 'victor'], 60, (i, s) => (i === 0 ? IN.LIGHT : s.players[0].landed && i % 2 ? S : 0));
  assert.ok(r.of('hit').some((e) => e.thing === 'bolt' && e.combo >= 2));
});
