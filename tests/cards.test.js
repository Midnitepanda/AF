// Dashes, parries, match settings and upgrade cards. Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js');
const Cards = require('../js/cards.js');
const { IN, ONE, FIGHTERS, MAP, M } = Sim;
const { LEFT, RIGHT, DOWN, JUMP, ROLL, LIGHT, HEAVY, BLOCK, SPECIAL } = IN;
const KINDS = Object.keys(FIGHTERS);

// Two fighters `gap` apart. cards: [player 1's, player 2's]. at(s): changes the start. Inputs are functions of the step and the state.
function duel(kinds, o) {
  const s = Sim.create(kinds, { practice: true, cards: (o.cards || [[], []]).map((list) => list.map((c) => (Array.isArray(c) ? c : [c, 1, 0]))) });
  s.players[0].x = 230 * ONE; s.players[1].x = (230 + (o.gap || 32)) * ONE;
  if (o.at) o.at(s, s.players[0], s.players[1]);
  const events = [];
  for (let i = 0; i < o.frames; i++) {
    for (const e of Sim.step(s, [o.one ? o.one(i, s) : 0, o.two ? o.two(i, s) : 0])) events.push(Object.assign({ i }, e));
    if (o.each) o.each(i, s, s.players[0], s.players[1]);
  }
  return { s, p: s.players[0], q: s.players[1], events, of: (type, player) => events.filter((e) => e.type === type && (player === undefined || e.player === player)) };
}
const press = (...pairs) => (i) => pairs.reduce((v, [from, bits, length]) => (i >= from && i < from + (length || 1) ? v | bits : v), 0);
const air = (p, high) => Object.assign(p, { y: (MAP.ground - high) * ONE, ground: 0, coyote: 0 });

for (const kind of KINDS) {
  test(`${kind}: tapping a direction twice dashes, holding it or tapping slowly does not`, () => {
    const far = (one) => { const r = duel([kind, 'victor'], { frames: 24, gap: 200, one }); return [r.p.x - 230 * ONE, r.of('dash').length]; };
    const [dash, n] = far(press([0, RIGHT, 2], [5, RIGHT, 19])), [run, none] = far(press([0, RIGHT, 24])), [, slow] = far(press([0, RIGHT, 2], [20, RIGHT, 4]));
    assert.deepStrictEqual([n, none, slow], [1, 0, 0]);
    assert.ok(dash > run + 15 * ONE, `dash ${dash >> 8}, run ${run >> 8}`);
    const up = duel([kind, 'victor'], { frames: 40, gap: 200, at: (s, p) => air(p, 120), one: press([0, RIGHT], [4, RIGHT], [30, RIGHT], [34, RIGHT]) });
    assert.strictEqual(up.of('dash').length, 1, 'one dash per jump');
  });
}
test('a dash follows a hit, but not a blocked attack, and only twice in one combo', () => {
  const go = press([0, LIGHT], [6, RIGHT], [9, RIGHT]);
  const hit = duel(['victor', 'victor'], { frames: 60, one: go }), block = duel(['victor', 'victor'], { frames: 16, one: go, two: () => BLOCK });
  assert.strictEqual(hit.of('dash').length, 1);
  assert.ok(hit.of('dash')[0].i < 14, 'cuts the attack short');
  assert.strictEqual(block.of('dash').length, 0);
  const next = duel(['victor', 'victor'], { frames: 40, one: press([0, LIGHT], [6, RIGHT], [9, RIGHT], [16, LIGHT]) });
  assert.ok(next.p.x < next.q.x && next.of('hit').length === 2, 'stops in front of them, close enough to hit again');
});
for (const kind of KINDS) {
  test(`${kind}: tapping block in time parries a light and a heavy, and leaves time to hit back`, () => {
    for (const [button, foe] of [[LIGHT, 'victor'], [HEAVY, 'defeater'], [LIGHT, 'narendra']]) {
      const lands = duel([foe, kind], { frames: 40, one: press([0, button]) }).of('hit')[0].i;
      const r = duel([foe, kind], { frames: 60, one: press([0, button]), two: press([lands - 3, BLOCK, 2], [lands + 4, LIGHT, 1]) });
      assert.strictEqual(r.of('parry', 1).length, 1, `parries ${foe}`);
      assert.strictEqual(r.of('hit', 1).length, 0);
      assert.strictEqual(r.q.guard, r.q.guardMax);
      assert.ok(r.of('hit', 0).length, `hits ${foe} back`);
      const late = duel([foe, kind], { frames: 40, one: press([0, button]), two: press([lands - 14, BLOCK, 2]) });
      if (lands >= 14) assert.strictEqual(late.of('hit', 1).length, 1, 'too early is a hit');
    }
  });
}
test('a parry stops projectiles and works from behind, but not against throws', () => {
  const bolt = duel(['narendra', 'victor'], { frames: 60, gap: 120, one: press([0, SPECIAL]), two: (i, s) => (s.things.some((o) => o.type === 'bolt' && s.players[1].x - o.x < 40 * ONE) ? BLOCK : 0) });
  assert.deepStrictEqual([bolt.of('parry').length, bolt.of('hit').length, bolt.s.things.length], [1, 0, 0]);
  const back = duel(['victor', 'victor'], { frames: 30, at: (s, p, q) => { q.face = 1; }, one: press([0, LIGHT]), two: press([3, BLOCK, 2]) });
  assert.strictEqual(back.of('parry').length, 1);
  const grab = duel(['victor', 'victor'], { frames: 40, gap: 24, one: press([0, LIGHT | BLOCK]), two: press([2, BLOCK, 30]) });
  assert.strictEqual(grab.of('throw').length, 1);
  const mash = duel(['victor', 'victor'], { frames: 200, one: (i) => (i % 26 === 0 ? LIGHT : 0), two: (i) => (i % 6 < 2 ? BLOCK : 0) });
  assert.ok(mash.of('parry').length < 6, 'mashing block does not parry everything');
});

// Plays a match where player 1 always wins, choosing cards with `pick`.
function match(rules, seed, pick, frames) {
  const s = Sim.create(['victor', 'narendra'], { rules, seed }), picks = [], rounds = [];
  for (let i = 0; i < (frames || 20000) && s.phase !== 3; i++) {
    if (s.phase === 1) { s.players[1].x = s.players[0].x + 30 * ONE; s.players[1].health = 1; s.players[1].mercy = 0; }
    if (s.phase === 4) { const v = JSON.stringify([s.round, s.pick.map((q) => [q.left, q.offers, q.lost])]); if (picks[picks.length - 1] !== v) picks.push(v); }
    if (!rounds.includes(s.round)) rounds.push(s.round);
    Sim.step(s, s.phase === 4 ? [pick(i, 0), pick(i, 1)] : [i % 4 ? 0 : LIGHT, 0]);
  }
  return { s, picks: picks.map((v) => JSON.parse(v)), rounds };
}
const chooser = (i) => (i % 9 === 4 ? LIGHT : 0);
test('match settings: rounds to win, health, cards per round, who gets them, and cards at the start', () => {
  const three = match({}, 5, chooser);
  assert.deepStrictEqual([three.s.wins, three.s.cards.map((c) => c.reduce((n, q) => n + q[1], 0)), three.rounds], [[3, 0], [2, 2], [1, 2, 3]]);
  assert.ok(three.picks.every(([, [a, b]]) => a.offers === undefined && !a[2] && b[2]), 'the loser gets the better odds');
  const two = match({ wins: 2, cards: 3, choice: 4, loserOnly: 1, start: 1 }, 5, chooser);
  assert.deepStrictEqual([two.s.wins, two.s.cards.map((c) => c.reduce((n, q) => n + q[1], 0)), two.rounds], [[2, 0], [1, 4], [0, 1, 2]]);
  assert.strictEqual(two.picks[0][1][0][1].length, 4);
  assert.deepStrictEqual(match({ wins: 5, cards: 0 }, 5, chooser).s.wins, [5, 0]);
  assert.strictEqual(Sim.create(['victor', 'victor'], { rules: { health: 150 } }).players[0].health, 1830);
});
test('cards: the same seed gives the same cards, all different, and never another fighter’s', () => {
  assert.deepStrictEqual(match({}, 9, chooser), match({}, 9, chooser));
  assert.notDeepStrictEqual(match({}, 9, chooser).picks, match({}, 10, chooser).picks);
  const seen = [[0, 0, 0, 0], [0, 0, 0, 0]];
  for (const kind of KINDS) for (const luck of [0, 1, 2]) {
    const s = Sim.create([kind, kind], { rules: { luck }, seed: 77 });
    for (let n = 0; n < 1500; n++) {
      const list = Cards.offer(s, 0, n % 2 === 1);
      assert.strictEqual(new Set(list).size, 3);
      for (const id of list) { const c = Cards.CARDS[id]; assert.ok(!c.kind || c.kind === kind); if (!luck) seen[n % 2][c.tier]++; if (luck === 2) assert.ok(c.tier > 1); }
    }
  }
  const share = seen.map((list) => list.map((n) => Math.round((n / (KINDS.length * 2250)) * 100)));
  [[60, 28, 10, 2], [45, 30, 19, 6]].forEach((want, k) => want.forEach((v, t) => assert.ok(Math.abs(share[k][t] - v) <= 2, `${share[k]}`)));
});
test('skipping a card gives one hand with no commons and something rare after the next round, to whoever skipped', () => {
  const RIGHT3 = [0, RIGHT, 0, RIGHT, 0, RIGHT, 0], s = Sim.create(['victor', 'narendra'], { rules: { start: 2 }, seed: 3 });
  for (const v of RIGHT3) Sim.step(s, [v, 0]);
  assert.strictEqual(s.pick[0].at, 3);
  for (let i = 0; i < 20; i++) Sim.step(s, [0, 0]);
  Sim.step(s, [LIGHT, 0]); // skips with the keys, then takes a card
  assert.deepStrictEqual([s.lucky, s.pick[0].left, s.pick[0].lucky, s.cards[0]], [[1, 0], 1, 0, []]);
  Sim.step(s, [0, 0]); Sim.step(s, [1 << Sim.PICK_BIT, 1 << (Sim.PICK_BIT + 3)]);
  Sim.step(s, [0, 0]); Sim.step(s, [0, 1 << (Sim.PICK_BIT + 3)]); // player 2 skips both with the mouse
  assert.deepStrictEqual([s.phase, s.lucky, s.cards.map((c) => c.length)], [5, [1, 2], [1, 0]]);
  for (let i = 0; i < 800 && s.phase !== 4; i++) { if (s.phase === 1) s.players[1].health = 0; Sim.step(s, [0, 0]); }
  assert.deepStrictEqual([s.pick.map((q) => q.lucky), s.lucky], [[1, 1], [0, 0]]);
  for (const q of s.pick) { const tiers = q.offers.map((id) => Cards.CARDS[id].tier); assert.ok(Math.min(...tiers) > 0 && Math.max(...tiers) > 1, `${tiers}`); }
  for (let n = 0; n < 400; n++) for (const kind of [0, 1]) { const tiers = Cards.offer(s, kind, 0, 1).map((id) => Cards.CARDS[id].tier); assert.ok(Math.min(...tiers) > 0 && Math.max(...tiers) > 1); }
});
test('cards: clicking a card takes it, and Stored Spell asks which spell', () => {
  const s = Sim.create(['evenfall', 'victor'], { rules: { start: 1 }, seed: 1 });
  s.pick[0].offers = ['hide', 'store', 'claws'];
  Sim.step(s, [0, 0]);
  Sim.step(s, [1 << (Sim.PICK_BIT + 1), 1 << Sim.PICK_BIT]);
  assert.deepStrictEqual([s.pick[0].asking, s.pick[1].left, s.phase], ['store', 0, 4]);
  Sim.step(s, [0, 0]); Sim.step(s, [1 << (Sim.PICK_BIT + 2), 0]);
  assert.deepStrictEqual([s.phase, s.round, s.cards[0], s.players[0].c_store], [5, 1, [['store', 1, 3]], 3]);
});
test('every card is complete, and 82 of them make a pool of 7 common, 12 uncommon and 7 for each fighter', () => {
  const tiers = [0, 0, 0, 0];
  for (const c of Object.values(Cards.CARDS)) { tiers[c.tier]++; assert.ok(c.name && c.text && c.most); assert.strictEqual(c.tier > 1, !!c.kind); }
  assert.deepStrictEqual(tiers, [7, 12, 36, 27]);
  for (const kind of KINDS) assert.strictEqual(Object.values(Cards.CARDS).filter((c) => c.kind === kind).length, 7);
});

// ------------------------------------------------------------------ What the shared cards do
test('common cards change the numbers they say', () => {
  const base = Sim.makePlayer('victor', 200, 1), all = Sim.makePlayer('victor', 200, 1, [['hide', 2], ['claws', 1], ['feet', 1], ['strikes', 2], ['reach', 1], ['heart', 1], ['stone', 2], ['breath', 2], ['cloud', 1]]);
  assert.deepStrictEqual([all.maxHealth, all.health, all.guard, all.jumps - base.jumps, all.airDashes, all.quick, all.rests, all.charm], [Math.trunc(base.maxHealth * 1.16), Math.trunc(base.maxHealth * 1.16), 5, 1, 2, 80, 60, 125]);
  const hurt = (cards) => { const r = duel(['victor', 'victor'], { frames: 60, cards: [cards, []], one: press([0, HEAVY]) }); return [r.of('hit')[0].damage, r.of('hit')[0].i, r.p.energy]; };
  const [d0, t0, e0] = hurt([]), [d1] = hurt(['claws']), [, t1] = hurt([['strikes', 3]]), [, , e1] = hurt(['heart']);
  assert.ok(d1 > d0 && t1 < t0 && e1 > e0, `${[d0, d1, t0, t1, e0, e1]}`);
  const reach = (cards) => duel(['victor', 'victor'], { frames: 60, gap: 80, cards: [cards, []], one: press([0, LIGHT]) }).of('hit').length;
  let gap = 40; while (duel(['victor', 'victor'], { frames: 40, gap, one: press([0, LIGHT]) }).of('hit').length) gap++;
  assert.strictEqual(duel(['victor', 'victor'], { frames: 40, gap: gap + 6, cards: [[['reach', 2]], []], one: press([0, LIGHT]) }).of('hit').length, 1, `${reach([])}`);
});
test('Ember Paw burns after the second light, and can’t finish someone off', () => {
  const string = press([0, LIGHT], [10, LIGHT], [20, LIGHT]);
  const r = duel(['victor', 'victor'], { frames: 200, cards: [['ember'], []], one: string, at: (s, p, q) => { s.practice = 0; s.phase = 1; } });
  assert.ok(r.of('burn').length >= 6);
  const low = duel(['victor', 'victor'], { frames: 200, at: (s, p, q) => { s.practice = 0; s.phase = 1; q.burn = 121; q.health = 5; } });
  assert.deepStrictEqual([low.q.health, low.s.phase], [1, 1]);
});
test('Frost Roll slows whoever hits the ice copy, without stopping them', () => {
  const r = duel(['victor', 'victor'], { frames: 60, cards: [['frost'], []], one: press([0, ROLL | LEFT]), two: press([14, LEFT | LIGHT]) });
  assert.strictEqual(r.of('chill', 1).length, 1);
  assert.ok(r.of('chill')[0].i < 40 && !r.q.stun);
  const ran = (chill) => { const w = duel(['victor', 'victor'], { frames: 60, gap: 60, two: () => RIGHT, at: (s, p, q) => { q.chill = chill; } }); return w.q.x - 290 * ONE; };
  assert.ok(ran(110) < ran(0) * 0.65, `${[ran(110), ran(0)]}`);
  // One swing that hits the ice and a dung ball together
  const both = duel(['victor', 'defeater'], { frames: 30, cards: [['frost'], []], one: press([0, ROLL | LEFT]), two: press([14, LEFT | LIGHT]), at: (s, p, q) => { q.ball = 0; }, each: (i, s) => { const ice = s.things.find((o) => o.type === 'ice'); if (i === 13 && ice) s.things.push(Object.assign({}, ice, { type: 'dung', x: ice.x, w: 8, h: 8 })); } });
  assert.strictEqual(both.of('chill', 1).length, 1);
});
test('Thunder Drop strikes someone in the air, and Echo Charm repeats a heavy', () => {
  const go = (cards, high) => duel(['victor', 'victor'], { frames: 90, cards: [cards, []], one: press([0, HEAVY]), at: (s, p, q) => { if (high) air(q, 60); } });
  assert.strictEqual(go(['thunder'], 1).of('hit').filter((e) => e.thing === 'thunder').length, 1);
  assert.strictEqual(go(['thunder'], 0).of('hit').filter((e) => e.thing === 'thunder').length, 0);
  assert.strictEqual(go(['echo'], 0).of('hit').filter((e) => e.thing === 'echo').length, 1);
});
test('Cursed Bell hits harder and takes away block and parry', () => {
  const r = duel(['victor', 'victor'], { frames: 40, cards: [['bell'], ['bell']], one: press([0, LIGHT]), two: () => BLOCK });
  const plain = duel(['victor', 'victor'], { frames: 40, one: press([0, LIGHT]) });
  assert.ok(r.of('hit', 1).length === 1 && r.of('hit')[0].damage > plain.of('hit')[0].damage * 1.25);
});

test('Thorn Coat, Hungry Bite and Mirror Fur', () => {
  const block = (cards) => duel(['victor', 'victor'], { frames: 30, cards: [[], cards], one: press([0, HEAVY]), two: () => BLOCK, at: (s) => { s.practice = 0; s.phase = 1; } });
  assert.deepStrictEqual([block([]).p.health - block(['thorns']).p.health, block(['thorns']).of('prick', 0).length], [26, 1]);
  const bite = duel(['victor', 'victor'], { frames: 40, gap: 24, cards: [['leech'], []], one: press([0, LIGHT | BLOCK]), at: (s, p) => { s.practice = 0; s.phase = 1; p.health = 500; } });
  assert.strictEqual(bite.p.health, 545);
  const parry = (cards) => { const lands = duel(['victor', 'victor'], { frames: 40, one: press([0, LIGHT]) }).of('hit')[0].i; return duel(['victor', 'victor'], { frames: 40, cards: [[], cards], one: press([0, LIGHT]), two: press([lands - 3, BLOCK, 2]) }).of('hit', 0).filter((e) => e.thing === 'crescent').length; };
  assert.deepStrictEqual([parry([]), parry(['mirror'])], [0, 1]);
});
test('Bramble Dash slows them, and Boulder Drop pops up whoever stands near', () => {
  const bramble = duel(['victor', 'victor'], { frames: 90, gap: 40, cards: [['bramble'], []], one: press([0, LEFT, 2], [5, LEFT, 2]), two: () => LEFT, at: (s, p) => { p.x = 250 * ONE; } });
  assert.strictEqual(bramble.of('hit', 1).filter((e) => e.thing === 'bramble').length, 1);
  const drop = (cards) => duel(['victor', 'victor'], { frames: 60, gap: 45, cards: [cards, []], at: (s, p) => air(p, 80), one: press([1, DOWN, 2]) }).of('hit', 1).filter((e) => e.thing === 'stomp').length;
  assert.deepStrictEqual([drop([]), drop(['stomp'])], [0, 1]);
});

// ------------------------------------------------------------------ What the fighters' own cards do
test('Victor: Trick Clone blows up on whoever breaks it, and Shadow Blade needs a full charge', () => {
  const trick = (cards) => duel(['victor', 'victor'], { frames: 90, gap: 30, cards: [cards, []], one: press([0, SPECIAL], [24, LEFT, 40]), two: press([60, LEFT | LIGHT]) }).of('hit', 1).filter((e) => e.thing === 'boom').length;
  assert.deepStrictEqual([trick([]), trick(['doll'])], [0, 1]);
  const blade = (hold) => duel(['victor', 'victor'], { frames: 150, gap: 200, cards: [['blade'], []], one: (i) => (i < hold ? HEAVY : 0) }).of('hit', 1).filter((e) => e.thing === 'crescent').length;
  assert.deepStrictEqual([blade(60), blade(4)], [1, 0]);
});
test('Evenfall: Razor Swoop goes through them once, and Twin Moons fly mirrored', () => {
  const dive = (cards) => { const r = duel(['evenfall', 'victor'], { frames: 24, gap: 50, cards: [cards, []], at: (s, p, q) => { air(p, 60); air(q, 60); }, one: press([0, RIGHT], [4, RIGHT]) }); return r.of('hit', 1).filter((e) => e.thing === 'swoop').length; };
  assert.deepStrictEqual([dive([]), dive(['swoop'])], [0, 1]);
  let moons = [];
  duel(['evenfall', 'victor'], { frames: 60, gap: 250, cards: [['twins'], []], one: () => SPECIAL | RIGHT, each: (i, s) => { if (i === 50) moons = s.things.filter((o) => o.type === 'moon').map((o) => Math.sign(o.vx)); } });
  assert.deepStrictEqual(moons, []); // holding right is another special
  duel(['evenfall', 'victor'], { frames: 60, gap: 250, cards: [['twins'], []], one: (i) => (i < 12 ? SPECIAL : SPECIAL | RIGHT), each: (i, s) => { if (i === 40) moons = s.things.filter((o) => o.type === 'moon').map((o) => Math.sign(o.vx)); } });
  assert.deepStrictEqual(moons, [1, -1]);
});
test('Dung Defeater: Fertilizer grows a flower that heals, and Fault Line reaches the wall', () => {
  const bloom = duel(['defeater', 'victor'], { frames: 200, gap: 70, cards: [['bloom'], []], one: (i, s) => (i === 0 ? SPECIAL : i > 60 ? RIGHT : 0), at: (s, p) => { s.practice = 0; s.phase = 1; p.health = 600; } });
  assert.strictEqual(bloom.p.health, 655);
  const quake = (cards) => duel(['defeater', 'victor'], { frames: 130, gap: 250, cards: [cards, []], one: press([0, DOWN | SPECIAL]), at: (s, p) => { p.x = 200 * ONE; } }).of('hit', 1).filter((e) => e.thing === 'pillar').length;
  assert.strictEqual(quake([]), 0);
  assert.ok(quake(['fault']) >= 1);
});
test('Narendra: Venom Tip poisons on a full charge, and Marionette keeps them close until they hit back', () => {
  const venom = (hold) => { const r = duel(['narendra', 'victor'], { frames: 100, gap: 120, cards: [['venom'], []], one: (i) => (i < hold ? SPECIAL : 0) }); return [r.q.venom, r.q.burn > 0]; };
  assert.deepStrictEqual([venom(60), venom(2)], [[1, true], [0, false]]);
  const run = (cards) => { let far = 0; duel(['narendra', 'victor'], { frames: 260, gap: 90, cards: [cards, []], one: press([0, RIGHT | SPECIAL]), two: (i) => (i > 90 ? RIGHT : 0), each: (i, s, p, q) => { if (i > 120 && i < 250) far = Math.max(far, (q.x - p.x) >> 8); } }); return far; };
  assert.ok(run([]) > 160 && run(['puppet']) <= 110, `${[run([]), run(['puppet'])]}`);
});
test('Victor: Endless Water, Belly Bounce, Bamboo Grove', () => {
  const still = (cards) => duel(['victor', 'victor'], { frames: 40, cards: [cards, []], one: press([0, DOWN | SPECIAL]), two: press([2, LEFT | LIGHT]) });
  assert.ok(still(['water']).of('counter').length === 1 && still(['water']).p.cool3 === 0 && still([]).p.cool3 > 0);
  let most = 0;
  const belly = duel(['victor', 'victor'], { frames: 260, gap: 10, cards: [['belly'], []], at: (s, p) => air(p, 90), one: (i) => DOWN | (i % 3 ? 0 : SPECIAL), each: (i, s, p) => { most = Math.max(most, p.bellies); } });
  assert.ok(most >= 2 && most <= 3, `${most} bounces`);
  assert.ok(belly.of('hit', 1).length >= 2);
  const grove = duel(['victor', 'victor'], { frames: 240, gap: 160, cards: [['grove'], []], one: press([0, JUMP | SPECIAL]), two: (i) => (i > 60 ? LEFT : 0) });
  assert.strictEqual(grove.of('hit').filter((e) => e.thing === 'grove').length, 1);
});
test('Victor: Shadow Panda repeats the last hit after a roll, and the log saves him once', () => {
  const shade = duel(['victor', 'victor'], { frames: 90, gap: 30, cards: [['shade'], []], one: press([0, ROLL | LEFT]) });
  assert.strictEqual(shade.of('hit').filter((e) => e.thing === 'echo').length, 1);
  const r = duel(['victor', 'victor'], { frames: 90, cards: [[], ['lastlog']], one: (i) => (i === 0 || i === 70 ? LIGHT : 0), at: (s, p, q) => { s.practice = 0; s.phase = 1; q.health = 1; }, each: (i, s, p, q) => { if (i === 68) { q.health = 1; q.mercy = 0; q.x = p.x + p.face * 26 * ONE; q.y = p.y; } } });
  assert.deepStrictEqual([r.of('saved').length, r.of('ko').length], [1, 1]);
});
test('Evenfall: each stored spell comes out of the mine', () => {
  ['tornado', 'feather', 'beam'].forEach((type, n) => {
    const seen = new Set();
    duel(['evenfall', 'victor'], { frames: 140, gap: 90, cards: [[['store', 1, n + 1]], []], one: press([0, DOWN | SPECIAL]), two: (i) => (i > 40 ? LEFT : 0), each: (i, s) => s.things.forEach((o) => seen.add(o.type)) });
    assert.ok(seen.has(type) && seen.has('boom'), `${type}: ${[...seen]}`);
  });
});
test('Evenfall: Tripwire, Falling Feathers, Pitch Black and Round Trip', () => {
  const mines = (s, p, places) => places.forEach((x) => { s.things.push(Object.assign({}, blank, { type: 'rune', x: x * ONE, y: 214 * ONE, w: 11, h: 11, age: 40, life: 1500 })); });
  const blank = { owner: 0, maker: 0, vx: 0, vy: 0, face: 1, size: 1, damage: 0, hot: 1, wait: 0, held: 0, done: 0, stuck: 0, burst: 0, d1: 0, d2: 0, q1: 0, q2: 0, act: 0, time: 0, zap: 0 };
  const wire = (cards) => duel(['evenfall', 'victor'], { frames: 100, gap: 60, cards: [cards, []], at: (s, p, q) => { mines(s, p, [240, 360]); q.x = 300 * ONE; } }).of('hit').filter((e) => e.thing === 'rune').length;
  assert.deepStrictEqual([wire([]), wire(['wire']) >= 1], [0, true]);
  const when = duel(['evenfall', 'victor'], { frames: 700, gap: 60, cards: [['wire'], []], at: (s, p) => mines(s, p, [240, 360]), each: (i, s, p, q) => { q.x = 300 * ONE; q.y = MAP.ground * ONE; } }).of('hit').filter((e) => e.thing === 'rune');
  assert.ok(when.length > 3 && when.every((e) => Sim.wireOn(e.i + 1)), 'only while it is lit');
  let quills = 0;
  duel(['evenfall', 'victor'], { frames: 90, gap: 150, cards: [['molt'], []], at: (s, p) => air(p, 180), one: () => JUMP, each: (i, s) => { quills = Math.max(quills, s.things.filter((o) => o.type === 'quill').length); } });
  assert.ok(quills >= 2);
  const most = (cards) => duel(['evenfall', 'victor'], { frames: 700, gap: 200, cards: [cards, []], one: (i) => (i % 100 === 0 ? DOWN | SPECIAL : 0), each: (i, s, p) => { p.cool3 = 0; p.x += (i % 100 === 50 ? 1 : 0) * 10 * ONE; } }).s.things.filter((o) => o.type === 'rune').length;
  assert.deepStrictEqual([most([]), most(['dark'])], [3, 5]);
  const trip = (cards) => duel(['evenfall', 'victor'], { frames: 30, gap: 200, cards: [cards, []], at: (s, p) => mines(s, p, [330]), one: press([0, BLOCK], [1, BLOCK | SPECIAL]) });
  const a = trip([]), b = trip(['trip']);
  assert.deepStrictEqual([a.s.things.filter((o) => o.type === 'rune').length, b.s.things.filter((o) => o.type === 'rune').length], [0, 1]);
  assert.ok(b.p.cool4 < a.p.cool4 * 0.6);
});
test('Dung Defeater: Magnet Dung, Snowball, Hidden Wings and Dung Meteor', () => {
  const lost = (cards) => duel(['defeater', 'victor'], { frames: 240, gap: -150, cards: [cards, []], one: press([0, SPECIAL]), at: (s, p) => { p.face = 1; } }).p.ball;
  assert.deepStrictEqual([lost([]), lost(['magnet']) > 0], [0, true]);
  assert.ok(duel(['defeater', 'victor'], { frames: 150, gap: -150, cards: [['snow'], []], one: () => RIGHT }).p.ball > 1);
  let top = [999, 999];
  [[], ['flight']].forEach((cards, k) => duel(['defeater', 'victor'], { frames: 140, gap: 200, cards: [cards, []], one: () => JUMP, each: (i, s, p) => { top[k] = Math.min(top[k], p.y >> 8); } }));
  assert.ok(top[1] < top[0] - 40, `${top}`);
  const comet = duel(['defeater', 'victor'], { frames: 160, gap: 200, cards: [['comet'], []], at: (s, p) => { p.ball = 3; }, one: press([0, SPECIAL]) });
  assert.ok(comet.of('hit', 1).some((e) => e.thing === 'boom' && e.damage > 100));
});
test('Dung Defeater: Rolled Up sticks them in the ball, throwing it hurts, and mashing gets out', () => {
  const roll = (two, throws) => duel(['defeater', 'victor'], { frames: 260, gap: 50, cards: [['rolled'], []], one: (i, s) => (i === 0 ? RIGHT | SPECIAL : throws && s.players[1].trapped && !s.players[0].move && i % 3 === 0 ? SPECIAL : 0), two });
  const thrown = roll(null, 1);
  assert.strictEqual(thrown.of('trapped', 1).length, 1);
  assert.ok(thrown.of('hit', 1).some((e) => e.thing === 'dung' && e.damage > 90), 'the crash hurts');
  assert.strictEqual(thrown.q.trapped, 0);
  const wait = roll(null, 0).of('free')[0].i, mash = roll((i) => (i > 20 && i % 6 < 3 ? LIGHT : 0), 0);
  assert.ok(mash.of('free')[0].i < wait - 40 && mash.p.ball === 0 && mash.q.trapped === 0);
});
test('Narendra: Wall Crawler hangs on, climbs, shoots from the wall and lets go', () => {
  const on = (one, cards) => duel(['narendra', 'victor'], { frames: 90, gap: 40, cards: [cards || ['climb'], []], at: (s, p) => { p.x = 480 * ONE; air(p, 60); }, one });
  const hang = on((i) => (i < 20 ? RIGHT : 0));
  assert.strictEqual(hang.p.cling, 1);
  const up = on((i) => (i < 20 ? RIGHT : i < 60 ? JUMP : 0)), none = on((i) => (i < 20 ? RIGHT : 0), []);
  assert.ok(up.p.y < hang.p.y - 60 * ONE);
  assert.ok(none.p.ground);
  const shot = on((i) => (i < 20 ? RIGHT : i === 40 ? SPECIAL : 0));
  assert.ok(shot.p.cling && shot.of('fx').some((e) => e.fx === 'cast') && shot.p.y === hang.p.y);
  assert.strictEqual(on((i) => (i < 20 ? RIGHT : i > 40 ? LEFT : 0)).p.cling, 0);
});
test('Narendra: Sticky Bolts, Little Ones, Royal Loom and Royal Guard', () => {
  const things = (o) => { const seen = {}; const r = duel(['narendra', 'victor'], Object.assign({ each: (i, s) => s.things.forEach((t) => { seen[t.type] = Math.max(seen[t.type] | 0, s.things.filter((q) => q.type === t.type).length); }) }, o)); return Object.assign(r, { seen }); };
  assert.strictEqual(things({ frames: 80, gap: -100, cards: [['sticky'], []], one: press([0, SPECIAL]) }).seen.web, 1);
  const brood = things({ frames: 260, gap: 70, cards: [['brood'], []], one: press([0, DOWN | SPECIAL]), two: (i) => (i % 50 === 30 ? LEFT | LIGHT : 0) });
  assert.strictEqual(brood.seen.spider, 3);
  assert.ok(brood.of('hit', 1).some((e) => e.thing === 'spider'));
  const pull = (cards) => things({ frames: 90, gap: 120, cards: [cards, []], one: press([0, DOWN | SPECIAL]) }).q.x;
  assert.ok(pull(['loom']) < pull([]) - 30 * ONE);
  const back = things({ frames: 560, gap: 140, cards: [['back'], []], one: (i) => (i === 0 ? BLOCK : i === 1 ? BLOCK | SPECIAL : i > 60 && i < 80 ? LEFT : 0) });
  const nest = back.s.things.find((o) => o.type === 'nest');
  assert.ok(nest && Math.abs(nest.x - back.p.x) < 20 * ONE);
  const hits = [];
  things({ frames: 200, gap: 34, cards: [['back'], []], one: (i) => (i === 0 ? BLOCK : i === 1 ? BLOCK | SPECIAL : 0), two: press([70, LEFT | LIGHT], [160, LEFT | LIGHT]), each: (i, s) => { s.players[1].x = s.players[0].x + 34 * ONE; if (i === 60 || i === 110 || i === 199) hits.push(s.things.filter((o) => o.type === 'nest').length); } });
  assert.deepStrictEqual(hits, [1, 1, 0], 'two hits knock it off');
});

test('Mr. Wiggles: Good Boy, Rubber Shield, Wet Dog and Holes in the Yard', () => {
  const real = (s, p) => { s.practice = 0; s.phase = 1; p.health = 600; }, fetch = press([0, SPECIAL, 3], [75, SPECIAL, 3]);
  const good = (cards, gap) => duel(['wiggles', 'victor'], { frames: 130, gap, cards: [cards, []], one: fetch, at: real }).p.health;
  assert.deepStrictEqual([good([], 70), good(['good'], 70), good(['good'], 300)], [600, 628, 600]);
  const hits = (cards) => duel(['wiggles', 'victor'], { frames: 200, gap: 70, cards: [cards, []], one: press([0, SPECIAL, 3]) }).of('hit', 1).filter((e) => e.thing === 'shield').length;
  assert.ok(hits(['rubber']) > hits([]), `${hits(['rubber'])}`);
  const wet = (cards) => duel(['wiggles', 'victor'], { frames: 80, gap: 60, cards: [cards, []], one: press([0, LIGHT]), at: (s, p) => air(p, 60) }).of('hit', 1).filter((e) => e.thing === 'drop').length;
  assert.strictEqual(wet([]), 0); assert.ok(wet(['wet']) > 0);
  const hole = (cards) => duel(['wiggles', 'victor'], { frames: 140, gap: 60, cards: [cards, []], one: press([0, DOWN | SPECIAL], [14, LEFT, 60]), two: (i) => (i > 40 ? LEFT : 0) }).of('root', 1).length;
  assert.deepStrictEqual([hole([]), hole(['hole'])], [0, 1]);
});
test('Mr. Wiggles: Little Brother fetches and goes away after a hit, the pack runs, and Last Howl comes once', () => {
  const pups = (s) => s.things.filter((o) => o.type === 'pup').length;
  const fetch = duel(['wiggles', 'victor'], { frames: 260, gap: 300, cards: [['pup'], []], one: press([0, SPECIAL, 3]), each: (i, s) => { const o = s.things.find((q) => q.type === 'shield'); if (i === 40) Object.assign(o, { type: 'dropped', w: 9, h: 5, life: 420, age: 0, act: 0, stuck: 0 }); } });
  assert.deepStrictEqual([fetch.p.bare, pups(fetch.s), fetch.of('fx').some((e) => e.thing === 'pup' && e.fx === 'whistle')], [0, 1, true]);
  let gone = 1;
  const hit = duel(['wiggles', 'victor'], { frames: 520, gap: 200, cards: [['pup'], []], each: (i, s) => { if (i === 10) s.things = s.things.filter((o) => o.type !== 'pup'); if (i === 300) gone = pups(s); } });
  assert.deepStrictEqual([gone, pups(hit.s)], [0, 1]);
  const pack = (cards) => duel(['wiggles', 'victor'], { frames: 120, gap: 160, cards: [cards, []], one: press([0, BLOCK | SPECIAL]) }).of('hit', 1).filter((e) => e.thing === 'pack').length;
  assert.strictEqual(pack([]), 0); assert.ok(pack(['pack']) >= 1);
  const last = duel(['wiggles', 'victor'], { frames: 500, gap: 200, cards: [['last'], []], at: (s, p) => { s.practice = 0; s.phase = 1; p.health = 200; } });
  assert.deepStrictEqual([last.of('fx').filter((e) => e.fx === 'transform').length, last.of('calm').length, last.p.wolf], [1, 1, 0]);
});
test('Bogwick: Midnight Snack, Swamp Feet, Snapping Lily and Do Not Lick', () => {
  const real = (s, p) => { s.practice = 0; s.phase = 1; p.health = 600; }, count = (s, type) => s.things.filter((o) => o.type === type).length;
  const frog = (cards, o) => duel(['bogwick', 'victor'], Object.assign({ gap: 60, cards: [cards, []] }, o));
  const snack = frog(['snack'], { frames: 200, gap: 200, at: real, each: (i, s) => { const o = s.things.find((q) => q.type === 'fly'); if (i === 150) { o.x = s.players[0].x; o.y = s.players[0].y - 14 * ONE; } } });
  assert.deepStrictEqual([snack.p.health, count(snack.s, 'fly')], [670, 0]);
  const roll = (cards) => count(frog(cards, { frames: 40, gap: 200, one: press([2, IN.ROLL]) }).s, 'slime');
  assert.strictEqual(roll([]), 0); assert.ok(roll(['ooze']) >= 2);
  const bite = (cards) => frog(cards, { frames: 60, gap: 44, one: press([0, DOWN | SPECIAL]) }).of('fx').filter((e) => e.fx === 'chomp').length;
  assert.deepStrictEqual([bite([]), bite(['snap'])], [0, 1]);
  const lick = (cards) => frog(cards, { frames: 40, gap: 30, two: press([0, LIGHT]) }).of('burn', 1).length;
  assert.strictEqual(lick([]), 0); assert.ok(lick(['toxin']) > 0);
});
test('Bogwick: Three Courses, High Tide and Tadpoles', () => {
  const most = (cards, type, one, frames) => { let n = 0; duel(['bogwick', 'victor'], { frames, gap: 200, cards: [cards, []], one, each: (i, s) => { n = Math.max(n, s.things.filter((o) => o.type === type).length); } }); return n; };
  const spit = (i) => (i < 40 || i >= 60 && i < 63 ? BLOCK | SPECIAL : 0), jump = press([0, IN.JUMP | SPECIAL]);
  assert.deepStrictEqual([most([], 'glob', spit, 80), most(['feast'], 'glob', spit, 80)], [1, 3]);
  assert.deepStrictEqual([most([], 'wave', jump, 90), most(['high'], 'wave', jump, 90)], [0, 2]);
  const shot = (cards) => duel(['bogwick', 'narendra'], { frames: 80, gap: 160, cards: [cards, []], two: press([30, SPECIAL]) });
  const plain = shot([]), kept = shot(['tads']);
  assert.ok(plain.of('hit', 0).length > 0); assert.strictEqual(kept.of('hit', 0).length, 0);
  assert.strictEqual(kept.s.things.filter((o) => o.type === 'tad').length, 1);
});
test('Tribbles: Top Shelf, Extra Fluffy, Hot Dot and Sweet Dreams', () => {
  const cat = (cards, o) => duel(['tribbles', 'victor'], Object.assign({ gap: 90, cards: [cards, []] }, o)), S = SPECIAL;
  const swats = (cards) => cat(cards, { frames: 70, one: press([0, S], [30, S]) }).of('fx').filter((e) => e.fx === 'swat').length;
  assert.deepStrictEqual([swats([]), swats(['shelf'])], [1, 2]);
  const up = (cards) => { let n = 0; cat(cards, { frames: 260, gap: 200, one: () => IN.JUMP, each: (i, s) => { n += s.players[0].drifting; } }); return n; };
  assert.deepStrictEqual([up([]), up(['fluff'])], [80, 160]);
  const dot = (cards) => cat(cards, { frames: 60, gap: 60, one: (i) => (i < 60 ? S | (i < 9 ? IN.RIGHT : 0) : 0) }).of('fx').filter((e) => e.fx === 'singe').length;
  assert.strictEqual(dot([]), 0); assert.ok(dot(['hotdot']) > 0);
  const dream = (cards) => { let n = 0; const r = cat(cards, { frames: 260, gap: 50, at: (s, p) => { s.practice = 0; s.phase = 1; p.health = 600; }, one: (i) => (i < 20 ? DOWN | S : 0), each: (i, s) => { n += s.things.some((o) => o.type === 'dream' && o.act) ? 1 : 0; } }); return [n, r.p.health]; };
  const [short, plain] = dream([]), [long, healed] = dream(['sweet']);
  assert.ok(short > 0 && long > short && healed > plain);
});
test('Tribbles: Stray Cats, Moving Day and Wide Awake', () => {
  const most = (cards, type, o) => { let n = 0; duel(['tribbles', 'victor'], Object.assign({ gap: 40, cards: [cards, []], each: (i, s) => { n = Math.max(n, s.things.filter((q) => q.type === type).length); } }, o)); return n; };
  const paw = { frames: 50, one: press([0, IN.HEAVY]) }, boxes = { frames: 200, gap: 220, one: press([0, BLOCK | SPECIAL], [96, BLOCK | SPECIAL], [130, BLOCK | SPECIAL]) };
  assert.deepStrictEqual([most([], 'kin', paw), most(['strays'], 'kin', paw)], [0, 1]);
  assert.deepStrictEqual([most([], 'spring', boxes), most(['moving'], 'spring', boxes)], [0, 2]);
  const rest = (health) => duel(['tribbles', 'victor'], { frames: 60, gap: 200, cards: [['awake'], []], one: press([0, IN.JUMP | SPECIAL]), at: (s, p) => { s.practice = 0; s.phase = 1; p.health = health; } }).p.cool2;
  assert.ok(rest(1000) - rest(200) > 40);
});
test('Saffron: masks change the specials, and all seven cards', () => {
  const fox = (cards, o) => duel(['fox', 'victor'], Object.assign({ gap: 60, frames: 90, cards: [cards, []] }, o)), S = SPECIAL, names = (r) => r.events.filter((e) => e.type === 'fx' && e.player === 0).map((e) => e.fx);
  const wear = (mask) => (s, p) => { p.mask = mask; }, most = (cards, type, o) => { let n = 0; fox(cards, Object.assign({ each: (i, s) => { n = Math.max(n, s.things.filter((q) => q.type === type).length); } }, o)); return n; };
  assert.deepStrictEqual([0, 1, 2].map((m) => { const r = fox([], { frames: 12, one: press([0, RIGHT | S]), at: wear(m) }); return Sim.MOVES[r.p.move].id; }), ['dance', 'charge', 'drift']);
  for (const m of [0, 1, 2]) for (const [bits, slot] of [[RIGHT, 1], [JUMP, 2], [DOWN, 3]]) assert.ok(fox([], { frames: 3, one: press([0, bits | S]), at: wear(m) }).p['cool' + slot] > 100, `mask ${m} slot ${slot} rests`);
  assert.ok(names(fox([], { frames: 120, gap: 30, one: press([0, LIGHT]), at: wear(2) })).includes('chilled') || most([], 'haunt', { gap: 30, one: press([0, LIGHT]), at: wear(2) }) === 1, 'a ghost hit lands again');
  const steps = fox([], { frames: 110, gap: 300, one: (i) => (i % 6 === 0 ? RIGHT | S : 0) }); assert.strictEqual(names(steps).filter((n) => n === 'dash').length, 3, 'three steps and no more');
  assert.deepStrictEqual([most([], 'flame', { one: press([0, DOWN | S]) }), most(['kindling'], 'flame', { one: press([0, DOWN | S]) })], [3, 5]);
  assert.deepStrictEqual([most([], 'mask', { gap: 200, one: press([0, S]) }), most(['sleight'], 'mask', { gap: 200, one: press([0, S]) })], [1, 2]);
  const oni = { gap: 34, one: press([0, LIGHT]), at: wear(1) }; assert.deepStrictEqual([most([], 'haunt', oni), most(['twofaced'], 'haunt', oni)], [0, 1]);
  const heavy = { gap: 34, one: press([0, HEAVY]) }; assert.deepStrictEqual([most([], 'flame', heavy), most(['ninetails'], 'flame', heavy)], [0, 1]);
  const rob = (cards) => { const r = fox(cards, { frames: 40, gap: 30, one: press([0, BLOCK | S]), at: (s, p, q) => { s.practice = 0; s.phase = 1; p.health = 500; p.energy = 0; q.energy = 200; } }); assert.ok(names(r).includes('stole')); return [r.p.health, r.p.energy >= 100]; };
  assert.deepStrictEqual([rob([]), rob(['pockets'])], [[500, true], [550, true]]);
  const change = (cards) => fox(cards, { frames: 2, gap: 200, one: press([0, S]) }).p.cool0; assert.ok(change(['quickchange']) < change([]));
  const again = (cards) => fox(cards, { frames: 40, gap: 60, one: press([0, S]), at: (s, p) => { s.practice = 0; s.phase = 1; p.cool3 = 200; } }).p.cool3; assert.ok(again([]) > 100); assert.strictEqual(again(['encore']), 0);
});
test('Omen: letters, appointments, the bill for Postpone, and all seven cards', () => {
  const crow = (cards, o) => duel(['crow', 'victor'], Object.assign({ gap: 60, frames: 160, cards: [cards, []] }, o)), S = SPECIAL, names = (r) => r.events.filter((e) => e.type === 'fx' && e.player === 0), when = (r, fx) => (names(r).find((e) => e.fx === fx) || { i: -1 }).i;
  const most = (cards, type, o) => { let n = 0; crow(cards, Object.assign({ each: (i, s) => { n = Math.max(n, s.things.filter((q) => q.type === type).length); } }, o)); return n; };
  const plain = crow([], { one: press([0, S]) }), fast = crow(['express'], { one: press([0, S]) });
  assert.ok(when(plain, 'opened') > 100 && when(fast, 'opened') > 0 && when(fast, 'opened') < when(plain, 'opened') - 30);
  const early = crow([], { one: press([0, S], [50, S]) }); assert.ok(when(early, 'opened') > 0 && when(early, 'opened') < 70, 'read it now');
  const inside = (cards) => names(crow(cards, { frames: 400, one: press([0, S]) })).filter((e) => e.fx === 'opened').length; assert.ok(inside(['chainmail']) > inside([]));
  const book = { gap: 200, one: press([0, DOWN | S]) }; assert.deepStrictEqual([most([], 'date', book), most(['booked'], 'date', book)], [1, 2]);
  const murder = { gap: 200, one: press([0, RIGHT | S]) }; assert.deepStrictEqual([most([], 'bird', murder), most(['straggler'], 'bird', murder)], [0, 1]);
  const heavy = { gap: 34, one: press([0, HEAVY]) }; assert.deepStrictEqual([most([], 'bird', heavy), most(['flock'], 'bird', heavy)], [0, 1]);
  const owe = (cards, hit) => crow(cards, { frames: 330, gap: 34, one: press([0, BLOCK | S], ...(hit ? [[60, LIGHT], [90, LIGHT]] : [])), two: press([4, HEAVY]), at: (s) => { s.practice = 0; s.phase = 1; } });
  const kept = owe([], false), lost = owe(['forgiven'], false), paid = owe([], true), more = owe(['interest'], true);
  assert.ok(when(kept, 'owed') > 0); assert.ok(kept.p.health < kept.p.maxHealth, 'the bill came'); assert.strictEqual(lost.p.health, lost.p.maxHealth);
  assert.ok(when(paid, 'paid') > 0); assert.strictEqual(paid.p.health, paid.p.maxHealth); assert.ok(more.q.health < paid.q.health);
});
test('fights with every card stay exact, in whole numbers, inside the arena, and never get stuck', () => {
  const play = (kinds, seed) => {
    const own = (kind) => Cards.LIST.filter((id) => !Cards.CARDS[id].kind || Cards.CARDS[id].kind === kind).filter((id) => id !== 'bell').map((id) => [id, Cards.CARDS[id].most, Cards.CARDS[id].choices ? 1 + seed % 3 : 0]);
    const s = Sim.create(kinds, { rules: { wins: 2, choice: 4 }, seed, cards: kinds.map(own) });
    const held = [0, 0];
    for (let i = 0; i < 15000 && s.phase !== 3; i++) {
      if (i % 5 === 0) seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      Sim.step(s, [(seed >> 8) & 511, (seed >> 16) & 511]);
      s.players.forEach((p, n) => {
        for (const [k, v] of Object.entries(p)) if (k !== 'kind') assert.ok(Number.isInteger(v), `${k} is ${v}`);
        assert.ok(p.x > 0 && p.x < MAP.width * ONE && p.y <= MAP.ground * ONE && p.y >= MAP.ceiling * ONE, `${p.kind} left the arena`);
        held[n] = p.stun || p.cocoon ? held[n] + 1 : 0;
        assert.ok(held[n] < 900, `${p.kind} was held for ${held[n]} steps`);
      });
      for (const o of s.things) for (const v of Object.values(o)) if (typeof v !== 'string') assert.ok(Number.isInteger(v), `${o.type} has ${v}`);
    }
    return JSON.stringify(s);
  };
  for (const a of KINDS) for (const b of KINDS) assert.strictEqual(play([a, b], 31), play([a, b], 31));
});
