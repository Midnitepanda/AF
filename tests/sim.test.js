// Run with: node --test tests/*.test.js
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
// press([step, buttons, how long], ...)
const press = (...pairs) => (i) => pairs.reduce((v, [from, bits, length]) => (i >= from && i < from + (length || 1) ? v | bits : v), 0);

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
// Basic attacks: light or heavy with a direction.
const L = IN.LIGHT, H = IN.HEAVY, UP = IN.JUMP, DOWN = IN.DOWN, FWD = IN.RIGHT, BACK = IN.LEFT;
// Player 1 does `one` with player 2 standing `gap` pixels away, middle to middle.
function basic(kind, gap, frames, one, more) {
  const o = more || {};
  return duel([kind, o.foe || 'victor'], frames, (i, s) => {
    if (i === 0) { s.players[1].x = s.players[0].x + gap * ONE; Object.assign(s.players[0], o.me); Object.assign(s.players[1], o.them); }
    return one(i, s) | 0;
  }, o.two);
}
const first = (r) => (r.of('hit')[0] || {}).move;
const high = (up) => ({ y: (MAP.ground - up) * ONE, ground: 0, coyote: 0 });

test('each direction does its own attack, on the ground and in the air', () => {
  for (const kind of Object.keys(FIGHTERS)) {
    const does = (bits, me) => { let id = 0; basic(kind, 200, 6, (i, s) => { id = s.players[0].move || id; return i === 0 ? bits : 0; }, { me }); return id; };
    assert.deepStrictEqual([L, L | FWD, L | UP, L | DOWN].map((b) => does(b)), [M.L1, M.SIDE, M.UP, M.DOWN]);
    assert.deepStrictEqual([H, H | FWD, H | UP, H | DOWN].map((b) => does(b)), [M.HEAVY, M.HEAVY_SIDE, M.HEAVY_UP, M.HEAVY_DOWN]);
    assert.deepStrictEqual([L, L | FWD, L | UP, L | DOWN].map((b) => does(b, high(90))), [M.AIR, M.AIR_SIDE, M.AIR_UP, M.AIR_DOWN]);
    assert.deepStrictEqual([H, H | FWD, H | UP, H | DOWN].map((b) => does(b, high(90))), [M.AIRHEAVY, M.AIRHEAVY_SIDE, M.AIRHEAVY_UP, M.AIRHEAVY_DOWN]);
    assert.strictEqual(does(L | BACK, Object.assign(high(90), { vx: 2 * ONE })), M.AIR_BACK);
  }
});
test('jump or down pressed just before or after the button still gives the ground attack', () => {
  for (const wait of [1, 2, 3]) for (const [bit, id] of [[UP, M.UP], [DOWN, M.DOWN]]) {
    for (const [a, b] of [[bit, L], [L, bit]]) {
      const p = basic('victor', 200, 6, (i) => (i === 0 ? a : i < wait ? (a === L ? 0 : a) : a === L ? b : a | b), { me: { x: 380 * ONE, y: 169 * ONE, ground: 2 } }).s.players[0];
      assert.deepStrictEqual([p.move, p.ground, p.y], [id, 2, 169 * ONE], `${bit} ${wait}`);
    }
  }
  // Holding jump a little longer is a real jump, then an up attack in the air.
  const p = basic('victor', 200, 14, (i) => (i < 12 ? UP | (i === 9 ? L : 0) : 0)).s.players[0];
  assert.deepStrictEqual([p.move, p.ground], [M.AIR_UP, 0]);
});
test('long attacks reach far and push away, attacks that launch are shorter', () => {
  const reach = (kind, id) => { const b = Sim.areaOf({ kind, x: 0, y: 0, face: 1 }, id); return b.x1 - (FIGHTERS[kind].w >> 1); };
  for (const kind of Object.keys(FIGHTERS)) {
    for (const id of [M.L1, M.L2, M.L3, M.SIDE, M.HEAVY, M.HEAVY_SIDE, M.AIR_SIDE, M.AIR_BACK]) assert.ok(reach(kind, id) >= 30, `${kind} ${id}`);
    for (const [far, near] of [[M.SIDE, M.DOWN], [M.SIDE, M.UP], [M.HEAVY_SIDE, M.HEAVY_UP], [M.HEAVY_SIDE, M.HEAVY_DOWN], [M.AIR_SIDE, M.AIR_UP]]) {
      assert.ok(reach(kind, far) > reach(kind, near), `${kind} ${far} ${near}`);
      assert.ok(Sim.moveOf(kind, near).push[1] > Sim.moveOf(kind, far).push[1], `${kind} ${far} ${near}`);
    }
    assert.strictEqual(first(basic(kind, 60, 20, press([0, L | FWD]))), M.SIDE);
  }
});
test('up and down attacks start juggles for everyone', () => {
  for (const kind of Object.keys(FIGHTERS)) for (const start of [L | UP, L | DOWN, H | UP, H | DOWN]) {
    // Land it, jump after them, then hit them in the air.
    const r = basic(kind, 34, 80, (i, s) => {
      const p = s.players[0];
      if (i === 0) return start;
      if (p.move && p.ground) return p.landed && i % 2 ? UP : 0;
      return !p.ground && !p.move && i % 2 ? L | (start === (H | UP) ? UP : 0) : 0;
    });
    assert.ok(Math.max(0, ...r.of('hit').map((e) => e.combo)) >= 2, `${kind} ${start}`);
  }
});
test('a spike sends them down and roots them, a stomp bounces you', () => {
  for (const kind of Object.keys(FIGHTERS)) {
    const spike = basic(kind, 6, 70, press([0, H | DOWN]), { me: high(110), them: high(90) });
    assert.strictEqual(first(spike), M.AIRHEAVY_DOWN, kind);
    assert.deepStrictEqual([spike.of('root').length, spike.of('bounce').length], [1, 0], kind);
    const floor = basic(kind, 0, 70, press([0, H | DOWN]), { me: high(40), them: {} });
    assert.ok(!floor.of('hit').length || floor.of('root').length === 1, `${kind}: also when they stand on the floor`);
    const stomp = basic(kind, 0, 60, (i, s) => (s.players[0].y > (MAP.ground - 80) * ONE && !s.players[0].move && i < 40 && i % 2 ? L | DOWN : 0), { me: high(90) });
    assert.strictEqual(first(stomp), M.AIR_DOWN, kind);
  }
  let up = 0;
  basic('victor', 0, 40, (i, s) => { up = Math.min(up, s.players[0].vy); return i === 8 ? L | DOWN : 0; }, { me: high(70) });
  assert.ok(up < -3 * ONE);
});
test('a side heavy sticks them to the wall', () => {
  const r = basic('victor', 40, 60, press([0, H | FWD]), { me: { x: 430 * ONE }, them: { x: 470 * ONE } });
  assert.strictEqual(r.of('splat').length, 1);
});
test('a throw goes the way you hold', () => {
  const go = (bits) => { const q = basic('victor', 30, 9, (i) => (i === 0 ? L | IN.BLOCK : bits)).s.players[1]; return [Math.sign(q.vx), Math.sign(q.vy)]; };
  assert.deepStrictEqual([go(0), go(BACK), go(DOWN)].map((v) => v.join()), ['1,-1', '-1,-1', '1,-1']);
  const height = (bits) => { let top = 999; basic('victor', 30, 50, (i, s) => { top = Math.min(top, s.players[1].y / ONE); return i === 0 ? L | IN.BLOCK : i < 9 ? bits : 0; }); return top; };
  assert.ok(height(UP) < height(0) - 20);
});
test('each light works once per string, and mashing with forward held still flows', () => {
  const r = basic('victor', 34, 90, (i) => FWD | (i % 2 ? 0 : L));
  assert.deepStrictEqual(r.of('hit').slice(0, 3).map((e) => [e.move, e.combo]), [[M.SIDE, 1], [M.L2, 2], [M.L3, 3]]);
  const mix = basic('victor', 32, 60, (i, s) => { const p = s.players[0]; return i % 2 ? 0 : !p.move ? (i ? 0 : L) : !p.landed ? 0 : p.move === M.L1 ? L | DOWN : p.move === M.DOWN ? L | UP : p.move === M.UP ? H | UP : 0; });
  assert.deepStrictEqual(mix.of('hit').slice(0, 3).map((e) => e.move), [M.L1, M.DOWN, M.UP]);
});
test('a sweep and then a side heavy is not the big move', () => {
  const r = basic('victor', 200, 45, press([0, L | DOWN], [2, DOWN, 3], [5, FWD, 40], [26, H]));
  assert.deepStrictEqual(r.of('swing').length, 2);
  assert.strictEqual(r.s.players[0].move, M.HEAVY_SIDE);
});
test('a match ends when someone wins three rounds', () => {
  const s = Sim.create(['victor', 'narendra'], { rules: { cards: 0 } });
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

// Specials: the button with a direction. Player 1 starts at `from` with player 2 `gap` away.
const S = IN.SPECIAL, fwd = S | IN.RIGHT, up = S | IN.JUMP, down = S | IN.DOWN, block = S | IN.BLOCK, both = S | IN.HEAVY;
function special(kind, o) {
  return duel([kind, o.foe || 'victor'], o.frames || 90, (i, s) => {
    if (i === 0) {
      const [p, q] = s.players;
      p.x = 262 * ONE; q.x = (262 + o.gap) * ONE;
      if (o.high) Object.assign(p, { y: (MAP.ground - o.high) * ONE, ground: 0, coyote: 0 });
      Object.assign(p, o.me);
    }
    return o.one(i, s) | 0;
  }, o.two);
}
const hitsBy = (r, name) => r.events.filter((e) => ['hit', 'break'].includes(e.type) && e.player === 1 && (e.thing === name || e.move === M[name])).length;
const things = (r, type) => r.s.things.filter((o) => o.type === type).length;

test('every fighter has five specials and a super, and each one ends by itself', () => {
  for (const kind of Object.keys(FIGHTERS)) {
    for (const bits of [S, fwd, up, down, block, both]) for (const high of [0, 90]) {
      const r = special(kind, { gap: 60, high, frames: 260, one: press([0, bits]), me: { energy: Sim.ENERGY } });
      assert.strictEqual(r.of(bits === both ? 'super' : 'special').length, 1, `${kind} ${bits} starts`);
      assert.strictEqual(r.s.players[0].move, 0, `${kind} ${bits} ends`);
    }
  }
});
test('Victor: the clone copies his attacks, and he can swap with it', () => {
  const r = special('victor', { gap: 30, one: press([0, S], [30, IN.LIGHT]) });
  assert.strictEqual(hitsBy(r, 'clone'), 1);
  const swap = special('victor', { gap: 200, frames: 80, one: press([0, S], [25, IN.LEFT, 25], [55, S]) });
  assert.ok(Math.abs(swap.s.players[0].x - 262 * ONE) < 3 * ONE);
});
test('Victor: silent cut goes through them and back again', () => {
  const once = special('victor', { gap: 50, one: press([0, fwd]) }), twice = special('victor', { gap: 50, one: press([0, fwd], [24, S]) });
  assert.ok(once.s.players[0].x > once.s.players[1].x);
  assert.strictEqual(hitsBy(once, 'cut'), 4); assert.ok(hitsBy(twice, 'cut') >= 7);
});
test('Victor: still water turns a hit around', () => {
  const r = special('victor', { gap: 30, one: press([0, down]), two: press([2, IN.LIGHT]) });
  assert.strictEqual(r.of('counter').length, 1); assert.strictEqual(hitsBy(r, 'answer'), 1);
  assert.strictEqual(r.of('hit').filter((e) => e.player === 0).length, 0);
});
test('Victor: knives stick and blow up on the second press', () => {
  const r = special('victor', { gap: 60, one: press([0, block], [45, block]) });
  assert.ok(hitsBy(r, 'kunai') && hitsBy(r, 'boom')); assert.strictEqual(things(r, 'kunai'), 0);
});
test('Evenfall: the orb goes where you steer it and blows up when you let go', () => {
  const r = special('evenfall', { gap: 220, frames: 60, one: press([0, S, 45], [12, IN.JUMP, 30]) });
  const o = special('evenfall', { gap: 220, frames: 40, one: press([0, S, 45], [12, IN.JUMP, 30]) }).s.things.find((q) => q.type === 'moon');
  assert.ok(o.y < 190 * ONE); assert.strictEqual(things(r, 'moon'), 0);
});
test('Evenfall: her spells change the mines they touch', () => {
  const up = IN.JUMP | S, high = (r) => { const o = r.s.things.find((q) => q.type === 'rune'); return MAP.ground * ONE - o.y; };
  const plain = special('evenfall', { gap: 200, frames: 110, one: press([0, down]) }), thrown = special('evenfall', { gap: 200, frames: 110, one: press([0, down], [40, up]) });
  assert.ok(high(thrown) > high(plain) + 60 * ONE, 'Updraft throws it up'); assert.strictEqual(thrown.s.things.find((q) => q.type === 'rune').vy, 0);
  const drag = special('evenfall', { gap: 240, frames: 100, one: press([0, down], [40, S, 40], [52, S | IN.RIGHT, 28]) }).s.things.filter((q) => q.type === 'rune');
  const still = plain.s.things.find((q) => q.type === 'rune');
  assert.strictEqual(drag.length, 1); assert.ok(drag[0].x > still.x + 60 * ONE, 'Moon orb takes it along');
  const hit = (keys) => hitsBy(special('evenfall', { gap: 110, frames: 130, one: press(...keys, [40, S, 60], [52, S | IN.RIGHT, 48]) }), 'boom');
  assert.deepStrictEqual([hit([]), hit([[0, down]])], [1, 2], 'and the mine goes off when the orb hits');
  const most = (keys) => { let n = 0; special('evenfall', { gap: 200, frames: 140, one: (i, s) => { n = Math.max(n, s.things.filter((q) => q.type === 'feather').length); return press(...keys)(i, s); } }); return n; };
  assert.strictEqual(most([[40, fwd]]), 5); assert.ok(most([[0, down], [40, fwd]]) > 5, 'feathers split');
});
test('Evenfall: feathers wait, then find the enemy; a mine launches them; warp goes to the mine', () => {
  assert.ok(hitsBy(special('evenfall', { gap: 100, one: press([0, fwd]) }), 'feather') >= 3);
  assert.strictEqual(hitsBy(special('evenfall', { gap: 90, frames: 160, one: press([0, down]), two: (i) => (i > 45 ? IN.LEFT : 0) }), 'boom'), 1);
  const warp = special('evenfall', { gap: 200, frames: 110, one: press([0, down], [25, IN.LEFT, 30], [70, block]) });
  assert.ok(Math.abs(warp.s.players[0].x - 284 * ONE) < 4 * ONE); assert.strictEqual(things(warp, 'rune'), 0);
});
test('Dung Defeater: the ball grows, is lost by throwing, and comes back at him from a light attack', () => {
  assert.strictEqual(special('defeater', { gap: 200, one: press([0, S, 70]) }).s.players[0].ball, 3);
  const r = special('defeater', { gap: 120, frames: 120, one: press([0, S]), two: (i, s) => { const o = s.things[0]; return o && s.players[1].x - o.x < 84 * ONE && i % 2 ? IN.LIGHT : 0; } });
  assert.ok(r.of('knock').length); assert.ok(r.of('hit').some((e) => e.player === 0 && e.thing === 'dung'));
  const heavy = special('defeater', { gap: 160, frames: 120, one: press([0, S]), two: (i, s) => { const o = s.things[0]; return o && s.players[1].x - o.x < 112 * ONE && !s.players[1].move ? IN.HEAVY : 0; } });
  assert.strictEqual(heavy.of('crumble').length, 1);
});
test('Dung Defeater: the shell soaks up hits and gives them back, but not throws', () => {
  const r = special('defeater', { gap: 28, one: press([0, block]), two: press([4, IN.LIGHT]) });
  assert.strictEqual(r.of('absorb').length, 1); assert.strictEqual(hitsBy(r, 'shock'), 1);
  assert.strictEqual(special('defeater', { gap: 28, one: press([0, block]), two: press([2, IN.LIGHT | IN.BLOCK]) }).of('throw').length, 1);
});
test('Narendra: silk pays for bolts, webs and nests, and hits give it back', () => {
  const left = (bits, silk, gap) => special('narendra', { gap: gap || 230, frames: 20, one: press([0, bits]), me: { silk } }).s.players[0].silk;
  assert.deepStrictEqual([left(S, 6), left(down, 6), left(block, 6)], [4, 4, 2]);
  assert.strictEqual(left(S, 1), 1);
  assert.strictEqual(left(S, 6, 60), 5); assert.strictEqual(left(IN.LIGHT, 0, 30), 2);
});
test('Narendra: a charged ballista pins to the wall, and the silk line reels them in', () => {
  const r = special('narendra', { gap: 150, one: press([0, S, 45]) });
  assert.strictEqual(hitsBy(r, 'spear'), 1); assert.strictEqual(r.of('splat').length, 1);
  const line = special('narendra', { gap: 120, frames: 40, one: press([0, fwd]) });
  assert.ok(line.s.players[1].x - line.s.players[0].x < 45 * ONE);
});
test('a web slows whoever walks in, and breaks when hit', () => {
  const walk = (bits) => special('narendra', { gap: 110, frames: 60, one: press([0, bits]), two: (i) => (i > 20 ? IN.LEFT : 0) }).s.players[1].x;
  assert.ok(walk(down) - walk(0) > 25 * ONE);
  assert.strictEqual(things(special('narendra', { gap: 75, frames: 60, one: press([0, down]), two: press([25, IN.LIGHT]) }), 'web'), 0);
});
test('a wild cancel stops any move for one part of energy, and a super needs all three', () => {
  const r = special('defeater', { gap: 200, frames: 12, one: press([0, down], [6, IN.ROLL]), me: { energy: 150 } });
  assert.strictEqual(r.of('wild').length, 1); assert.deepStrictEqual([r.s.players[0].move, r.s.players[0].energy], [0, 50]);
  for (const kind of Object.keys(FIGHTERS)) {
    assert.strictEqual(special(kind, { gap: 60, one: press([0, both]), me: { energy: 299 } }).of('super').length, 0);
    const sup = special(kind, { gap: 60, frames: 230, one: press([0, both]), me: { energy: 300 } });
    if (kind === 'wiggles') { assert.ok(sup.s.players[0].wolf > 0, 'the full moon turns him into a wolf'); continue; } // his super is what he does next
    if (kind === 'bogwick') { assert.ok(sup.of('hit').length && sup.s.players[0].swim && sup.s.players[1].wade, 'a wave, and then he swims while they wade'); continue; }
    assert.ok(sup.of('hit').concat(sup.of('break')).reduce((n, e) => n + e.damage, 0) > 180, `${kind} super hurts`);
  }
});
test('specials follow a normal hit, and down + special works on a platform', () => {
  const r = duel(['narendra', 'victor'], 60, (i, s) => (i === 0 ? IN.LIGHT : s.players[0].landed && i % 2 ? S : 0));
  assert.ok(r.of('hit').some((e) => e.thing === 'bolt' && e.combo >= 2));
  const p = special('evenfall', { gap: 200, frames: 16, high: 0, one: press([0, IN.DOWN, 8], [3, S]), me: { x: 380 * ONE, y: 169 * ONE, ground: 2 } }).s.players[0];
  assert.deepStrictEqual([p.ground, p.move], [2, M.rune]);
});
test('no fight gets stuck, and nobody is held in a combo for long', () => {
  const kinds = Object.keys(FIGHTERS);
  let seed = 3, longest = 0;
  const roll = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };
  for (const a of kinds) for (const b of kinds) {
    const s = Sim.create([a, b]), held = [0, 0], left = [0, 0], stuck = [0, 0];
    for (let i = 0; i < 4000; i++) {
      for (const j of [0, 1]) if (--left[j] <= 0) { held[j] = roll(4) ? roll(512) : 0; left[j] = 2 + roll(12); }
      Sim.step(s, held.slice());
      s.players.forEach((p, j) => { stuck[j] = p.stun && p.health > 0 ? stuck[j] + 1 : 0; longest = Math.max(longest, stuck[j]); });
      assert.ok(s.things.length < 40);
    }
  }
  assert.ok(longest < 300, `${longest} steps`);
});

test('each special rests after use, a second press for its follow-up does not', () => {
  const follows = { fetch: 'recall', clone: 'swap', cut: 'cut', kunai: 'snap', ball: 'scoop', lift: 'drill', knock: 'swat' };
  for (const kind of Object.keys(FIGHTERS)) {
    [S, fwd, up, down, block].forEach((bits, slot) => {
      let again = 0;
      const r = special(kind, { gap: 230, frames: 120, one: (i, s) => { const p = s.players[0]; if (i === 0) return bits; if (i > 6 && !p.move && p.ground && !again) again = i; return again === i && i ? bits : 0; } });
      const used = r.of('special').map((e) => Sim.MOVES[e.move].id), first = Sim.SLOTS[kind][slot][0];
      assert.ok(again && r.of('cooling').length === 1 || used[1] === follows[first], `${kind}: ${first} rests (${used})`);
    });
  }
  const back = special('evenfall', { gap: 230, frames: 420, one: press([0, down], [60, down], [300, down]) });
  assert.strictEqual(back.of('special').length, 2); assert.strictEqual(back.of('cooling').length, 1);
});
test('Evenfall: warping to a mine blows up the mine and the spot they left', () => {
  const warp = press([0, down], [25, IN.LEFT, 30], [70, block]);
  const booms = special('evenfall', { gap: 200, frames: 110, one: warp }).events.filter((e) => e.type === 'fade' && e.thing === 'boom').map((e) => e.x / ONE);
  assert.strictEqual(booms.length, 2); assert.ok(Math.abs(booms[0] - booms[1]) > 60);
  const near = special('evenfall', { gap: 200, frames: 110, one: (i, s) => { if (i === 69) s.players[1].x = s.players[0].x - 24 * ONE; return warp(i, s); } });
  assert.strictEqual(hitsBy(near, 'boom'), 1);
});
test('Narendra: slamming someone into a web wraps them up, and mashing gets them out sooner', () => {
  const wrapped = (two) => {
    const r = duel(['narendra', 'victor'], 300, (i, s) => {
      const [p, q] = s.players;
      if (i === 0) { p.x = 250 * ONE; q.x = 420 * ONE; }
      if (i === 30) { p.x = 250 * ONE; q.x = 285 * ONE; s.things[0].x = 340 * ONE; }
      return i === 1 ? down : i === 31 ? IN.HEAVY | IN.RIGHT : 0;
    }, two);
    assert.strictEqual(r.of('cocoon').length, 1); assert.strictEqual(r.of('free').length, 1); assert.strictEqual(things(r, 'web'), 0);
    return r;
  };
  const inside = (r) => r.events.indexOf(r.of('free')[0]) - r.events.indexOf(r.of('cocoon')[0]);
  let held = 0, mashed = 0;
  assert.ok(inside(wrapped((i, s) => { if (s.players[1].cocoon) held++; return 0; })) > 0);
  wrapped((i, s) => { if (s.players[1].cocoon) mashed++; return s.players[1].cocoon && i % 8 < 4 ? IN.LIGHT : 0; });
  assert.ok(held > 150 && mashed < held * 0.55, `${held} steps still, ${mashed} mashing`);
});
test('every fighter has an animation for every move, and no pose is ever broken', () => {
  const Acting = require('../js/acting.js');
  for (const kind of Object.keys(FIGHTERS)) {
    for (const m of Sim.MOVES.filter((q) => q && !q.special && q.id !== 'super')) assert.ok(Acting.acts[kind].moves[m.id], `${kind} ${m.id}`);
    for (const id of new Set(Sim.SLOTS[kind].flat().concat(Sim.SUPERS[kind]))) if (id) assert.ok(Acting.acts[kind].specials[id], `${kind} ${id}`);
    const s = Sim.create([kind, 'narendra'], { practice: true }), actor = Acting.create();
    let seed = 11;
    for (let i = 0; i < 6000; i++) {
      if (i % 6 === 0) seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      Sim.step(s, [(seed >> 8) & 511, (seed >> 16) & 511]);
      actor.step(s.players[0], s);
      if (i % 3 === 0) assert.ok(actor.pose(s.players[0], 0.5).v.every(Number.isFinite), `${kind} at ${i}`);
    }
  }
});

test('either player can pause, the fight stands still, and only that player goes on', () => {
  for (const who of [0, 1]) {
    const s = Sim.create(['victor', 'evenfall'], { seed: 1 }), press = (i, key = Sim.PAUSE) => Sim.step(s, i ? [0, key] : [key, 0]);
    const wait = (n) => { for (let k = 0; k < n; k++) Sim.step(s, [0, 0]); };
    while (s.phase !== 1) wait(1);
    wait(20);
    const fight = () => { const { paused, back, pausing, ...rest } = s; return JSON.stringify(rest); }, before = fight();
    for (let k = 0; k < 30; k++) press(who); // held down: still one press
    assert.strictEqual(s.paused, who + 1);
    for (const key of Object.values(IN)) { press(0, key); press(1, key); }
    wait(100); press(1 - who); wait(2);
    assert.strictEqual(s.paused, who + 1, 'the other player can not go on');
    press(who);
    assert.strictEqual(s.paused, 0);
    assert.strictEqual(s.back, Sim.BACK);
    wait(Sim.BACK);
    assert.strictEqual(fight(), before, 'nothing moved, also not while everyone gets ready');
    wait(1);
    assert.notStrictEqual(fight(), before);
  }
});
test('pausing again while everyone gets ready works, practice goes on at once, and a finished match can not be paused', () => {
  const s = Sim.create(['victor', 'evenfall'], { seed: 1 }), p = Sim.create(['victor', 'evenfall'], { practice: true }), tap = (q, keys) => { Sim.step(q, keys); Sim.step(q, [0, 0]); };
  tap(s, [Sim.PAUSE, 0]); tap(s, [Sim.PAUSE, 0]);
  assert.ok(s.back > 0);
  tap(s, [0, Sim.PAUSE]);
  assert.deepStrictEqual([s.paused, s.back], [2, 0]);
  tap(p, [Sim.PAUSE, 0]); assert.strictEqual(p.paused, 1);
  tap(p, [Sim.PAUSE, 0]); assert.deepStrictEqual([p.paused, p.back], [0, 0]);
  const end = Sim.create(['victor', 'evenfall'], { seed: 1 });
  end.phase = 3; tap(end, [Sim.PAUSE, 0]);
  assert.strictEqual(end.paused, 0);
});

// The intro before round 1, and the longer end of a match
test('the intro comes before round 1 only, holds both fighters still, and needs both players to skip it', () => {
  const s = Sim.create(['evenfall', 'bogwick'], { rules: { cards: 0 } }), at = s.players.map((p) => p.x), go = (n, keys) => { for (let i = 0; i < n; i++) Sim.step(s, keys); };
  go(5, [IN.LIGHT, IN.LIGHT]); // still held from the menu
  assert.deepStrictEqual([s.phase, s.skip], [5, [0, 0]]);
  go(1, [0, 0]); go(30, [IN.LIGHT | IN.RIGHT, 0]);
  assert.deepStrictEqual([s.phase, s.skip, s.players.map((p) => p.x)], [5, [1, 0], at]);
  go(1, [0, IN.LIGHT]);
  assert.strictEqual(s.phase, 0);
  const t = Sim.create(['evenfall', 'bogwick'], { rules: { cards: 0, wins: 2 } }), seen = [];
  for (let i = 0; i < 4000 && t.phase !== 3; i++) { if (t.phase === 1) t.players[1].health = 0; Sim.step(t, [0, 0]); if (seen[seen.length - 1] !== t.phase) seen.push(t.phase); }
  assert.deepStrictEqual(seen, [5, 0, 1, 2, 0, 1, 2, 3]);
  assert.strictEqual(Sim.create(['victor', 'victor'], { practice: true }).phase, 1);
});

// What a friend found while testing (24 December)
const hold = (s) => { const q = s.players[1]; return q.rooted || q.cocoon || q.pinned; };
test('nobody can be rooted, stuck or wrapped up again right after being held', () => {
  // Spiked into the floor twice: only the first one roots.
  const spike = (rest) => basic('victor', 6, 70, press([0, H | DOWN]), { me: high(110), them: { ...high(90), holdRest: rest } });
  assert.deepStrictEqual([spike(0).of('root').length, spike(110).of('root').length], [1, 0]);
  assert.ok(spike(110).of('hit').length, 'it still hurts');
  const wall = (rest) => basic('victor', 40, 60, press([0, H | FWD]), { me: { x: 430 * ONE }, them: { x: 470 * ONE, holdRest: rest } }).of('splat').length;
  assert.deepStrictEqual([wall(0), wall(110)], [1, 0]);
  // The rest starts when the hold ends, and runs out.
  const s = Sim.create(['victor', 'victor'], { practice: true }), q = s.players[1];
  Object.assign(q, { rooted: 40, stun: 40 });
  let held = 0; while (hold(s)) { Sim.step(s, [0, 0]); held++; }
  assert.ok(held >= 39 && q.holdRest >= Sim.HOLD_REST - 1);
  for (let i = 0; i < Sim.HOLD_REST; i++) Sim.step(s, [0, 0]);
  assert.strictEqual(q.holdRest, 0);
});
test('a dream puts nobody to sleep who was just held', () => {
  const nap = (rest) => { let slept = 0; const r = special('tribbles', { gap: 60, frames: 160, one: (i, s) => { if (rest) s.players[1].holdRest = 60; if (s.things.some((o) => o.type === 'dream' && o.act)) slept = 1; return i < 64 ? down : 0; } }); return [slept, r.of('hit').length > 0]; };
  assert.deepStrictEqual([nap(0), nap(1)], [[1, true], [0, true]]);
});
test('up + special works from the ground without a jump, however up is pressed', () => {
  for (const kind of Object.keys(FIGHTERS)) {
    const slot = Sim.SLOTS[kind][2][0];
    for (const [what, keys] of Object.entries({ together: press([0, IN.UP | S]), held: press([0, IN.UP, 40], [30, S]), jumpKey: press([0, IN.JUMP, 5], [2, S]) })) {
      const r = special(kind, { gap: 200, frames: 40, one: keys }), use = r.of('special');
      assert.strictEqual(use.length && Sim.MOVES[use[0].move].id, slot, `${kind} ${what}`);
      assert.strictEqual(use[0].y, MAP.ground * ONE, `${kind} ${what} starts on the ground`);
      if (what !== 'jumpKey') assert.strictEqual(r.of('jump').length, 0);
    }
  }
});
test('up that does not jump: never a jump, but it picks attacks and steers the orb', () => {
  const still = run('victor', 60, () => IN.UP);
  assert.deepStrictEqual([still.p.ground, still.events.some((e) => e.type === 'jump')], [1, false]);
  const does = (bits, me) => { let id = 0; basic('victor', 200, 6, (i, s) => { id = s.players[0].move || id; return i === 0 ? bits : 0; }, { me }); return id; };
  assert.deepStrictEqual([does(L | IN.UP), does(H | IN.UP), does(L | IN.UP, high(90)), does(H | IN.UP | FWD, high(90))], [M.UP, M.HEAVY_UP, M.AIR_UP, M.AIRHEAVY_UP]);
  assert.ok(special('evenfall', { gap: 220, frames: 40, one: press([0, S, 45], [12, IN.UP, 30]) }).s.things.find((q) => q.type === 'moon').y < 190 * ONE);
});
test('Evenfall: a mine goes off when the enemy hits it, but without its stored spell, and that tornado is small', () => {
  const smack = (cards) => special('evenfall', { gap: 62, frames: 70, one: press([0, down]), two: press([40, H]), }).events.concat([]);
  assert.ok(smack().some((e) => e.type === 'fade' && e.thing === 'boom'));
  const stored = (hit) => { let seen = null, boom = 0; special('evenfall', { gap: hit ? 62 : 90, frames: 160, one: (i, s) => { s.players[0].c_store = 1; seen = seen || s.things.find((o) => o.type === 'tornado') || null; boom = boom || s.things.some((o) => o.type === 'boom'); return i === 0 ? down : 0; }, two: hit ? press([40, H]) : (i) => (i > 45 ? IN.LEFT : 0) }); return [boom, seen]; };
  const [boom, none] = stored(true), [, own] = stored(false);
  assert.ok(boom); assert.strictEqual(none, null);
  assert.ok(own.h < Sim.THINGS.tornado.h && own.w < Sim.THINGS.tornado.w && own.life < Sim.THINGS.tornado.life);
});
test('Narendra: the silk line goes through his webs, wraps up whoever it pulls through, and still reaches a web', () => {
  for (const flip of [0, 1]) { // also when he is player 2
    const kinds = flip ? ['victor', 'narendra'] : ['narendra', 'victor'];
    const line = (rest) => { const s = Sim.create(kinds, { practice: true }), p = s.players[flip], q = s.players[1 - flip], ev = [];
      p.x = 230 * ONE; p.face = 1; q.x = 345 * ONE;
      for (let i = 0; i < 100; i++) {
        if (i === 30) { p.x = 230 * ONE; s.things[0].x = 285 * ONE; q.x = 345 * ONE; q.holdRest = rest; }
        const keys = i === 0 ? down | IN.RIGHT : i === 31 ? fwd : 0;
        ev.push(...Sim.step(s, flip ? [0, keys] : [keys, 0]));
      }
      return { ev, p, q }; };
    const a = line(0), b = line(300);
    assert.strictEqual(a.ev.filter((e) => e.type === 'cocoon').length, 1); assert.strictEqual(a.p.move, 0);
    assert.strictEqual(b.ev.filter((e) => e.type === 'cocoon').length, 0);
    assert.ok(Math.abs(b.q.x - b.p.x) < 60 * ONE, 'someone who was just held is still pulled in');
  }
  const alone = special('narendra', { gap: 230, frames: 110, one: (i, s) => { s.players[1].x = 60 * ONE; return i === 0 ? down : i === 30 ? fwd : 0; }, me: { x: 200 * ONE } });
  assert.ok(alone.s.players[0].x > 215 * ONE, 'pulled to the web');
});
test('Victor: swapping with the clone rests half a second', () => {
  const r = special('victor', { gap: 200, frames: 120, one: press([0, S], [30, S], [48, S], [62, S]) });
  assert.strictEqual(r.of('special').filter((e) => e.move === M.swap).length, 2); assert.strictEqual(r.of('cooling').length, 1);
});
