// Keyboard, menus and the 60-steps-a-second loop.
(function () {
  'use strict';
  const { IN, FIGHTERS, ONE } = Sim;
  const KEYS = {
    KeyA: [0, IN.LEFT], KeyD: [0, IN.RIGHT], KeyS: [0, IN.DOWN], KeyW: [0, IN.JUMP], Space: [0, IN.JUMP],
    KeyF: [0, IN.ROLL], KeyG: [0, IN.LIGHT], KeyH: [0, IN.HEAVY], KeyR: [0, IN.BLOCK],
    ArrowLeft: [1, IN.LEFT], ArrowRight: [1, IN.RIGHT], ArrowDown: [1, IN.DOWN], ArrowUp: [1, IN.JUMP],
    Slash: [1, IN.ROLL], Period: [1, IN.LIGHT], Comma: [1, IN.HEAVY], KeyM: [1, IN.BLOCK],
    Numpad0: [1, IN.ROLL], Numpad1: [1, IN.LIGHT], Numpad2: [1, IN.HEAVY], Numpad3: [1, IN.BLOCK],
  };
  // What the practice dummy presses. `to` is the direction of player 1.
  const DUMMY = {
    stand: { name: 'Stands still', press: () => 0 },
    block: { name: 'Blocks', press: (s, to) => IN.BLOCK | to },
    jump: { name: 'Jumps', press: (s) => (s.frame % 70 < 14 ? IN.JUMP : 0) },
    attack: {
      name: 'Attacks',
      press: (s, to, gap) => (gap > 34 ? to : s.frame % 55 === 0 ? IN.LIGHT | to : s.frame % 165 === 30 ? IN.HEAVY | to : 0),
    },
  };
  const held = new Set();
  const tapped = new Set(); // so a very quick tap between two steps still counts
  const kinds = ['victor', 'evenfall'];
  let state, prev, view, practice = true, dummy = 'stand', playing = false;
  const $ = (id) => document.getElementById(id);

  function reset() {
    state = Sim.create(kinds, { practice }); prev = structuredClone(state);
    if (view) view.clear();
  }
  function inputs() {
    const r = [0, 0];
    for (const k of [...held, ...tapped]) r[KEYS[k][0]] |= KEYS[k][1];
    tapped.clear();
    if (practice) {
      const [a, b] = state.players, away = (a.x - b.x) / ONE;
      r[1] = DUMMY[dummy].press(state, away < 0 ? IN.LEFT : IN.RIGHT, Math.abs(away));
    }
    return r;
  }
  function press(buttons, on) { buttons.forEach((b) => b.setAttribute('aria-pressed', b === on)); }
  function choices(box, list, first, pick) {
    for (const [id, label, color] of list) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', id === first);
      if (color) b.style.setProperty('--c', color);
      b.addEventListener('click', () => { press([...box.children], b); b.blur(); pick(id); });
      box.append(b);
    }
  }
  function start(alone) {
    practice = alone; playing = true;
    $('menu').hidden = true; $('dummy').hidden = !alone; $('keys2').hidden = alone;
    $('who2').textContent = alone ? 'Training dummy' : 'Player 2';
    reset();
  }
  function menu(title) {
    playing = false; held.clear();
    $('menuTitle').textContent = title; $('menu').hidden = false;
  }

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !playing) return;
    if (e.code === 'Enter' && !e.repeat && !e.target.closest('button')) return reset();
    if (!KEYS[e.code]) return;
    if (e.target.closest('button')) e.target.blur();
    e.preventDefault(); held.add(e.code); if (!e.repeat) tapped.add(e.code);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());

  document.querySelectorAll('.pick').forEach((box) => {
    const i = Number(box.dataset.player);
    choices(box, Object.entries(FIGHTERS).map(([id, f]) => [id, f.name, Render.LOOK[id].base]), kinds[i], (id) => { kinds[i] = id; reset(); });
  });
  choices($('dummy'), Object.entries(DUMMY).map(([id, d]) => [id, d.name]), dummy, (id) => { dummy = id; });
  $('alone').addEventListener('click', (e) => { e.currentTarget.blur(); start(true); });
  $('versus').addEventListener('click', (e) => { e.currentTarget.blur(); start(false); });
  $('back').addEventListener('click', (e) => { e.currentTarget.blur(); menu('Law of the Wild'); });
  $('reset').addEventListener('click', (e) => { e.currentTarget.blur(); reset(); });

  reset();
  const img = new Image();
  img.onload = () => {
    view = Render.create($('game'), img);
    const STEP = 1000 / 60;
    let last = performance.now(), owed = 0;
    function frame(now) {
      owed = Math.min(owed + now - last, 100); last = now;
      while (owed >= STEP) {
        owed -= STEP;
        if (!playing) continue;
        prev = structuredClone(state);
        const events = Sim.step(state, inputs());
        if (state.round !== prev.round) prev = structuredClone(state);
        view.react(events); view.tick(state);
        if (state.phase === 3) menu(`${FIGHTERS[state.players[state.winner].kind].name} wins the match!`);
      }
      view.draw(prev, state, playing ? owed / STEP : 1);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };
  img.onerror = () => { $('menuTitle').textContent = 'The map picture did not load. Refresh to try again.'; };
  img.src = 'assets/first-map.png';
  window.game = { get state() { return state; } }; // for tests
})();
