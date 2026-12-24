// The showcase: every move of a fighter in a list, and the one you're on plays over and over next to it. The moves are in js/moves.js.
// Fighters you haven't unlocked aren't in it, and nothing says how many are missing.
(function (root) {
  'use strict';
  const { FIGHTERS } = root.Sim, { Moves, Profile } = root;
  const REST = 40, SLOW = 0.3; // steps between two times, and the speed of slow motion

  // game: make, the names of buttons (name), answers() for yes, no and start, turns() for the buttons that change the fighter,
  // play for the menu sound, start() when another example begins, back() and practice(kind) for leaving.
  function create(game) {
    const $ = (id) => document.getElementById(id), { make } = game;
    let kind = 'victor', rows = [], now = 0, at = 0, times = 0, slow = false; // times: how often this example was shown
    const mine = () => Moves.FIGHTERS.filter(Profile.has), move = () => rows[now].move;

    // The buttons in a text, as they are called on what you play with. For the list and the line above the fight they get a frame.
    const plain = (text) => Moves.say(text, game.name);
    function keys(text) {
      const out = make('span', undefined, 'keysOf');
      out.append(...text.split(/\b([TGHRJWSD])\b/).filter(Boolean).map((part) => (/^[TGHRJWSD]$/.test(part) ? make('b', plain(part)) : part)));
      return out;
    }
    function draw() {
      const list = Moves.LISTS[kind]; rows = [];
      $('showWho').textContent = FIGHTERS[kind].name;
      $('showList').replaceChildren(...list.flatMap(([title, moves], part) => [make('h3', title), ...moves.map((q) => {
        const b = make('button'), n = rows.length; b.type = 'button'; b.append(make('strong', q[1]), keys(q[0]));
        b.addEventListener('click', () => { b.blur(); choose(n); });
        rows.push({ move: q, b, part });
        return b;
      })]));
      const [yes, no, start] = game.answers(), [before, after] = game.turns();
      for (const [id, b, does] of [['showSlow', yes, 'Slow'], ['showTry', start, 'Practice'], ['showBack', no, 'Back']]) $(id).replaceChildren(...(b ? [make('b', b), ' '] : []), does);
      $('showLeft').textContent = before; $('showRight').textContent = after;
      document.querySelectorAll('.showTurn').forEach((d) => { d.hidden = mine().length < 2; });
    }
    function tell() {
      const [buttons, name, text] = move();
      rows.forEach(({ b }, n) => b.setAttribute('aria-pressed', n === now));
      $('showSlow').setAttribute('aria-pressed', slow);
      const line = make('div'); line.append(make('strong', name), buttons ? keys(buttons) : '');
      $('showTold').replaceChildren(line, ...(text ? [make('p', plain(text))] : []));
    }
    function choose(n) {
      now = (n + rows.length) % rows.length; at = Moves.START; times = 0;
      tell(); game.start();
      // The first one shows its title too
      if (now) rows[now].b.scrollIntoView({ block: 'nearest' }); else $('showList').scrollTop = 0;
    }
    function meet(id) { kind = id; draw(); choose(0); }
    function turn(d) { const all = mine(); if (all.length > 1) { game.play('menu-move', 0.8); meet(all[(all.indexOf(kind) + d + all.length) % all.length]); } }
    // To the start of the next group of moves, or of this one and then the one before
    function jump(d) {
      const { part } = rows[now], first = (p) => rows.findIndex((r) => r.part === p), last = rows[rows.length - 1].part;
      choose(first(d > 0 ? (part + 1) % (last + 1) : now > first(part) ? part : (part + last) % (last + 1)));
    }
    const flip = () => { slow = !slow; tell(); };
    const DOES = { up: () => step(-1), down: () => step(1), left: () => jump(-1), right: () => jump(1), before: () => turn(-1), after: () => turn(1), yes: flip, no: game.back, start: () => game.practice(kind) };
    function step(d) { game.play('menu-move', 0.8); choose(now + d); }
    for (const [id, does] of [['showBefore', 'before'], ['showAfter', 'after'], ['showSlow', 'yes'], ['showBack', 'no'], ['showTry', 'start']]) $(id).addEventListener('click', (e) => { e.currentTarget.blur(); DOES[does](); });

    return {
      get kind() { return kind; }, get now() { return move(); }, get count() { return rows.length; },
      open(id) { slow = false; meet(mine().includes(id) ? id : mine()[0]); },
      press(what) { if (DOES[what]) DOES[what](); },
      signs() { if (rows.length) { draw(); tell(); } }, // the buttons are called something else now
      scene: () => Moves.scene(kind, move()[3]),
      // What both fighters press at this step. After the last one, it starts again.
      inputs() { return Moves.press(move()[3], at++); },
      get over() { return at > move()[3].len + REST; },
      again() { at = Moves.START; times++; },
      get pace() { return slow ? SLOW : 1; },
      get loud() { return times < 2; }, // the same sound forever is no fun
    };
  }
  root.Showcase = { create };
})(self);
