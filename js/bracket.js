// Who plays whom in a tournament. Every fight is one against one.
//
// Winners play winners and losers play losers. Your first loss moves you to the
// losers' side, and the second one puts you out. The best of the losers' side
// plays the best of the winners' side in the final. If the winners' side loses
// that one, both have lost once, so one last fight decides it.
//
// Only the results are kept. Everything else is worked out from them, so every
// computer that has the same results shows the same bracket.
(function (root) {
  'use strict';
  const LEAST = 3, MOST = 8;
  // Each fight: id, side (W winners, L losers, F final), column, and where its two players come from:
  // a number (a place in the draw), or W or L with the id of an earlier fight (its winner or loser).
  const SMALL = [
    ['W1a', 'W', 0, 0, 3], ['W1b', 'W', 0, 1, 2],
    ['W2a', 'W', 1, 'W:W1a', 'W:W1b'], ['L1a', 'L', 0, 'L:W1a', 'L:W1b'],
    ['L2a', 'L', 1, 'W:L1a', 'L:W2a'],
    ['F1', 'F', 0, 'W:W2a', 'W:L2a'], ['F2', 'F', 1, 'W:F1', 'L:F1'],
  ];
  const BIG = [
    ['W1a', 'W', 0, 0, 7], ['W1b', 'W', 0, 3, 4], ['W1c', 'W', 0, 1, 6], ['W1d', 'W', 0, 2, 5],
    ['W2a', 'W', 1, 'W:W1a', 'W:W1b'], ['W2b', 'W', 1, 'W:W1c', 'W:W1d'],
    ['L1a', 'L', 0, 'L:W1a', 'L:W1b'], ['L1b', 'L', 0, 'L:W1c', 'L:W1d'],
    ['L2a', 'L', 1, 'W:L1a', 'L:W2b'], ['L2b', 'L', 1, 'W:L1b', 'L:W2a'], // crossed, so the same two don't meet again right away
    ['W3a', 'W', 2, 'W:W2a', 'W:W2b'], ['L3a', 'L', 2, 'W:L2a', 'W:L2b'],
    ['L4a', 'L', 3, 'W:L3a', 'L:W3a'],
    ['F1', 'F', 0, 'W:W3a', 'W:L4a'], ['F2', 'F', 1, 'W:F1', 'L:F1'],
  ];

  // n: how many people play, numbered from 0 in the order of the draw. results: { fight id: 0 or 1, for who won }.
  // gone: the numbers of people who left; whoever has to play them wins.
  // Gives every fight as { id, side, column, who: [a, b], from, winner, state }. A player is a number, -1 for nobody, or null while not known yet.
  // state: wait (for earlier fights), ready (can be played now), done, or skip (nobody has to play it).
  function plan(n, results, gone = []) {
    const list = (n <= 4 ? SMALL : BIG).map(([id, side, column, ...from]) => ({ id, side, column, from, who: [null, null], winner: null, state: 'wait' }));
    const by = Object.fromEntries(list.map((m) => [m.id, m])), out = (p) => p < 0 || gone.includes(p);
    let champion = null;
    for (const m of list) {
      m.who = m.from.map((f) => {
        if (typeof f === 'number') return f < n ? f : -1;
        const [what, id] = f.split(':'), q = by[id];
        return q.winner === null ? null : q.who[what === 'W' ? q.winner : 1 - q.winner];
      });
      const [a, b] = m.who;
      if (a === null || b === null) continue;
      // The last fight is only needed when the winners' side lost its first.
      if (m.id === 'F2' && by.F1.winner === 0) { m.state = 'skip'; m.winner = 0; continue; }
      if (results[m.id] === 0 || results[m.id] === 1) { m.winner = results[m.id]; m.state = 'done'; }
      else if (out(a) || out(b)) { m.winner = out(a) && !out(b) ? 1 : 0; m.state = a < 0 || b < 0 ? 'skip' : 'done'; m.walkover = true; }
      else m.state = 'ready';
    }
    if (by.F2.winner !== null) champion = by.F2.who[by.F2.winner];
    return { fights: list, champion };
  }
  // How often someone has lost, and whether they still have a fight to come.
  function losses(fights, p) { return fights.filter((m) => m.state === 'done' && m.who[1 - m.winner] === p).length; }
  // The first, second and third place, once it's over.
  function podium({ fights, champion }) {
    if (champion === null) return [];
    const by = Object.fromEntries(fights.map((m) => [m.id, m])), lost = (m) => m.who[1 - m.winner], last = by.L4a || by.L2a;
    return [champion, by.F1.who.find((p) => p !== champion), lost(last)].filter((p) => p !== undefined && p >= 0);
  }
  const NAMES = { W: "Winners' final", L: "Losers' final" };
  // What a fight is called
  function title(n, m) {
    if (m.side === 'F') return m.id === 'F1' ? 'Grand final' : 'Last fight';
    const end = n <= 4 ? 1 : m.side === 'W' ? 2 : 3;
    return m.column === end ? NAMES[m.side] : `Round ${m.column + 1}`;
  }

  const api = { plan, losses, podium, title, LEAST, MOST };
  if (typeof module !== 'undefined') module.exports = api; else root.Bracket = api;
})(typeof self !== 'undefined' ? self : this);
