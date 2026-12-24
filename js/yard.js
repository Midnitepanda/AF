// The yard: a place to try a new fighter before he goes in the game. It runs the real rules and the real drawing. The moves and their examples are in js/moves.js.
(function () {
  'use strict';
  const { IN, FIGHTERS, ONE } = Sim, { LISTS } = Moves, { LEFT: L, RIGHT: R, DOWN: D, JUMP: J, ROLL, LIGHT, HEAVY, BLOCK, SPECIAL: S } = IN;
  const KEYS = { KeyA: L, ArrowLeft: L, KeyD: R, ArrowRight: R, KeyW: J, ArrowUp: J, Space: J, KeyS: D, ArrowDown: D, KeyG: LIGHT, KeyH: HEAVY, KeyT: S, KeyR: BLOCK, KeyF: ROLL };
  const DUMMY = [
    ['stand', 'Stand still', () => 0],
    ['block', 'Block', (s, to) => BLOCK | to],
    ['jump', 'Jump', (s) => (s.frame % 70 < 14 ? J : 0)],
    ['attack', 'Attack', (s, to, gap) => { if (gap > 46) return to; const n = Math.floor(s.frame / 60) % 8; return s.frame % 60 ? 0 : (n % 4 === 3 ? HEAVY : LIGHT) | [0, to, D | to, 0, J | to, 0, to, to][n]; }],
    ['special', 'Use specials', (s, to) => { const n = Math.floor(s.frame / 95), at = s.frame % 95; if (at === 0) return n % 8 === 7 ? S | HEAVY | to : S | [to, D | to, J | to, BLOCK, 0][n % 5]; return at === 1 || at > 40 ? 0 : n % 5 === 4 && at < 30 ? S : 0; }],
  ];

  const $ = (id) => document.getElementById(id), make = (tag, text) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; return e; };
  const letters = (text) => Moves.say(text, (what) => ({ special: 'T', light: 'G', heavy: 'H', block: 'R', jump: 'W', up: 'W', down: 'S', right: 'D' })[what]);
  const held = new Set(), tapped = new Set();
  let me = LISTS[location.hash.slice(1).split('-')[0]] ? location.hash.slice(1).split('-')[0] : 'tribbles', SHOW = LISTS[me];
  let state, prev, view, pace = 1, foe = 'victor', dummy = 0, skin = 0, show = null, at = 0, free = false;

  function reset(demo) {
    state = Moves.scene(me, demo, foe);
    prev = structuredClone(state);
    if (view) { view.clear(); view.wear([skin, 0], ['', '']); }
  }
  function watch(demo, button) {
    show = demo; at = Moves.START; held.clear(); reset(demo);
    document.querySelectorAll('#moves button').forEach((b) => b.setAttribute('aria-pressed', b === button));
    $('told').hidden = false; $('told').textContent = [button.dataset.name, button.dataset.keys].filter(Boolean).join(': ');
  }
  function stop() { show = null; $('told').hidden = true; document.querySelectorAll('#moves button').forEach((b) => b.setAttribute('aria-pressed', false)); }
  function inputs() {
    let mine = 0, theirs = 0;
    if (show) {
      [mine, theirs] = Moves.press(show, at);
      if (++at > show.len) stop();
    } else {
      for (const k of [...held, ...tapped]) mine |= KEYS[k] || 0;
      const [a, b] = state.players, away = (a.x - b.x) / ONE;
      theirs = DUMMY[dummy][2](state, away < 0 ? L : R, Math.abs(away));
    }
    tapped.clear();
    return [mine, theirs];
  }
  function choices(box, list, first, pick) {
    list.forEach(([id, label]) => {
      const b = make('button', label); b.type = 'button'; b.setAttribute('aria-pressed', id === first);
      b.addEventListener('click', () => { [...box.children].forEach((o) => o.setAttribute('aria-pressed', o === b)); b.blur(); pick(id); });
      box.append(b);
    });
  }

  // Everything on the page that belongs to one fighter
  function meet() {
    stop(); $('moves').textContent = ''; $('skin').textContent = ''; skin = 0;
    for (const [title, list] of SHOW) {
      $('moves').append(make('h2', title));
      for (const [keys, name, text, demo] of list) {
        const b = make('button'); b.type = 'button'; b.dataset.name = name; b.dataset.keys = letters(keys); b.setAttribute('aria-pressed', false);
        b.append(make('i', letters(keys)), make('b', name), make('span', letters(text)));
        b.addEventListener('click', () => { b.blur(); watch(demo, b); });
        $('moves').append(b);
      }
    }
    choices($('skin'), Skins.SKINS[me].map((s, n) => [n, s.name]), 0, (n) => { skin = n; if (view) view.wear([skin, 0], ['', '']); });
  }
  meet();
  choices($('who'), Object.keys(LISTS).reverse().map((id) => [id, FIGHTERS[id].name]), me, (id) => { me = id; SHOW = LISTS[id]; meet(); reset(); });
  $('keys').append(...[['A D', 'run (twice: dash)'], ['W', 'jump'], ['S', 'down'], ['G', 'light'], ['H', 'heavy'], ['T', 'special'], ['R', 'block'], ['F', 'roll']].map(([k, what]) => { const s = make('span'); s.append(make('kbd', k), ' ' + what); return s; }));
  choices($('pace'), [[1, 'Normal'], [0.5, 'Half'], [0.2, 'Very slow']], 1, (v) => { pace = v; });
  choices($('foe'), Object.entries(FIGHTERS).map(([id, f]) => [id, f.name]), foe, (id) => { foe = id; stop(); reset(); });
  choices($('dummy'), DUMMY.map((d, n) => [n, d[1]]), 0, (n) => { dummy = n; });
  const toggle = (id, does) => $(id).addEventListener('click', (e) => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.blur(); does(on); });
  toggle('boxes', (on) => { if (view) view.show.boxes = on ? 1 : 0; });
  toggle('rest', (on) => { free = on; });
  $('reset').addEventListener('click', (e) => { e.currentTarget.blur(); stop(); reset(); });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !KEYS[e.code] || e.code === 'Space' && e.target.closest('button')) return;
    e.preventDefault();
    if (!e.repeat) { if (show) stop(); tapped.add(e.code); }
    held.add(e.code);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());

  function step() {
    prev = structuredClone(state);
    const events = Sim.step(state, inputs()), [a] = state.players;
    if (free) { for (let k = 0; k < 5; k++) a['cool' + k] = 0; a.energy = Sim.ENERGY; }
    view.react(events, state); view.tick(state);
    return events;
  }
  reset();
  Render.loadAll().then((art) => {
    view = Render.create($('game'), art); view.wear([skin, 0], ['', '']);
    const fit = () => view.size($('stage').clientWidth, $('stage').clientHeight);
    fit(); addEventListener('resize', fit);
    let last = performance.now(), owed = 0;
    const still = /still/.test(location.hash);
    function frame(now) {
      const each = 1000 / 60 / pace; owed = Math.min(owed + now - last, 100 / pace); last = now;
      while (owed >= each) { owed -= each; step(); }
      view.draw(prev, state, owed / each);
      if (!still) requestAnimationFrame(frame);
    }
    if (!still) requestAnimationFrame(frame);
    window.yard = { step, watch, get SHOW() { return SHOW; }, get state() { return state; }, draw: () => view.draw(prev, state, 1) }; // for tests
  }).catch((e) => { console.error(e); $('told').hidden = false; $('told').textContent = 'The pictures did not load. Refresh to try again.'; });
})();
