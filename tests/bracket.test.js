// Who plays whom in a tournament. Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const Bracket = require('../js/bracket.js');

// Plays a whole tournament. pick(m) says who wins: 0 or 1. leave(count) may give someone who leaves after that many fights.
function run(n, pick, leave = () => null) {
  const results = {}, gone = [], played = [];
  for (let i = 0; i < 40; i++) {
    const now = Bracket.plan(n, results, gone), next = now.fights.find((m) => m.state === 'ready');
    if (!next) return { ...now, played, gone };
    const quits = leave(played.length);
    if (quits !== null && !gone.includes(quits)) { gone.push(quits); continue; }
    results[next.id] = pick(next); played.push({ who: next.who, winner: results[next.id], side: next.side, id: next.id });
  }
  throw new Error('never ends');
}

for (let n = Bracket.LEAST; n <= Bracket.MOST; n++) {
  test(`${n} people: everyone but the champion loses exactly twice`, () => {
    for (let seed = 1; seed < 400; seed++) {
      let r = seed;
      const { champion, played, fights } = run(n, () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return (r >> 16) & 1; });
      const lost = new Array(n).fill(0);
      for (const m of played) {
        const [a, b] = m.who;
        assert.ok(a !== b && a >= 0 && b >= 0 && a < n && b < n, `${m.id}: ${m.who}`);
        // Winners meet winners and losers meet losers; only the final mixes them.
        if (m.side === 'W') assert.deepStrictEqual([lost[a], lost[b]], [0, 0]);
        if (m.side === 'L') assert.deepStrictEqual([lost[a], lost[b]], [1, 1]);
        lost[m.who[1 - m.winner]]++;
      }
      assert.ok(lost[champion] < 2);
      lost.forEach((k, p) => { if (p !== champion) assert.strictEqual(k, 2, `${p} lost ${k} times`); });
      lost.forEach((k, p) => assert.strictEqual(Bracket.losses(fights, p), k));
      assert.strictEqual(new Set(Bracket.podium({ fights, champion })).size, 3);
    }
  });
}
test('people who leave lose their fights, and the rest can finish', () => {
  for (let n = 3; n <= 8; n++) for (let who = 0; who < n; who++) for (let when = 0; when < 2 * n - 2; when++) {
    const { champion, played } = run(n, (m) => (m.who[0] * 7 + when) % 2, (k) => (k === when ? who : null));
    assert.ok(champion !== null && champion !== who, `${n} people, ${who} leaves after ${when}: ${champion}`);
    assert.ok(played.slice(when).every((m) => !m.who.includes(who)));
  }
});
test('the last fight is only played when the winners\' side loses the final', () => {
  assert.ok(!run(4, (m) => 0).played.some((m) => m.id === 'F2'));
  assert.ok(run(4, (m) => (m.id === 'F1' ? 1 : 0)).played.some((m) => m.id === 'F2'));
});
