// Keyboard, menus and the 60-steps-a-second loop.
(function () {
  'use strict';
  const { IN, FIGHTERS, ONE } = Sim;
  const KEYS = {
    KeyA: [0, IN.LEFT], KeyD: [0, IN.RIGHT], KeyS: [0, IN.DOWN], KeyW: [0, IN.JUMP], Space: [0, IN.JUMP],
    KeyF: [0, IN.ROLL], KeyG: [0, IN.LIGHT], KeyH: [0, IN.HEAVY], KeyR: [0, IN.BLOCK], KeyT: [0, IN.SPECIAL],
    ArrowLeft: [1, IN.LEFT], ArrowRight: [1, IN.RIGHT], ArrowDown: [1, IN.DOWN], ArrowUp: [1, IN.JUMP],
    Slash: [1, IN.ROLL], Period: [1, IN.LIGHT], Comma: [1, IN.HEAVY], KeyM: [1, IN.BLOCK], KeyL: [1, IN.SPECIAL],
    Numpad0: [1, IN.ROLL], Numpad1: [1, IN.LIGHT], Numpad2: [1, IN.HEAVY], Numpad3: [1, IN.BLOCK], Numpad5: [1, IN.SPECIAL],
  };
  // What the practice dummy presses. `to` is the direction of player 1.
  const DUMMY = {
    stand: { name: 'Stands still', press: () => 0 },
    block: { name: 'Blocks', press: (s, to) => IN.BLOCK | to },
    jump: { name: 'Jumps', press: (s) => (s.frame % 70 < 14 ? IN.JUMP : 0) },
    attack: {
      name: 'Attacks',
      // One attack a second, a different one each time.
      press(s, to, gap) {
        if (gap > 46) return to;
        const n = Math.floor(s.frame / 60) % 8;
        return s.frame % 60 ? 0 : (n % 4 === 3 ? IN.HEAVY : IN.LIGHT) | [0, to, IN.DOWN | to, 0, IN.JUMP | to, 0, to, to][n];
      },
    },
    special: {
      name: 'Uses specials',
      press(s, to) {
        const n = Math.floor(s.frame / 95), at = s.frame % 95;
        if (at === 0) return n % 8 === 7 ? IN.SPECIAL | IN.HEAVY | to : IN.SPECIAL | [to, IN.DOWN | to, IN.JUMP | to, IN.BLOCK, 0][n % 5];
        return at === 1 || at > 40 ? 0 : n % 5 === 4 && at < 30 ? IN.SPECIAL : 0;
      },
    },
  };
  // How to use each special, in the order of Sim.SLOTS, then the super.
  const HOW = {
    victor: [
      'leaves a clone that copies your lights and heavies. Press again to swap places with it',
      'dash through them; the cuts open a moment later. Press again to go back, up to 3 times',
      'spin upward and drag them with you',
      'let them hit you: a log takes the hit and you strike from behind. In the air: a belly dive that cracks the ground',
      'throw 3 tagged knives that stick to anything. Press again to blow them up',
      'vanish and cut from every side, then drop from the sky',
    ],
    evenfall: [
      'hold it to fly the orb yourself with the arrows, let go to blow it up',
      '5 feathers stop in the air, then all dart at them',
      'a tornado that lifts you and traps them',
      'a mine that launches whoever touches it, up to 3, on the ground or in the air',
      'warp to the mine nearest them. It blows up, and so does the spot you left. With no mine, blink the way you hold',
      'night falls: every mine goes off and moonbeams hunt them while you keep fighting',
    ],
    defeater: [
      'tap to throw, hold to grow it. At full size it burns. With no ball, makes a new one',
      'ride the ball over them. Press again to kick it ahead, or jump to leave it rolling. With no ball, a horn rush',
      'horn launcher that tosses the ball up, so it lands on them later',
      'rock spikes burst out on both sides. In the air: crash down on the ball',
      'soak up hits, then blast all of it back',
      'a giant ball flattens the whole field',
    ],
    narendra: [
      'tap for a quick bolt. Hold to aim up or down; fully charged it pierces and pins them to the wall. 1 silk',
      'reel them in, or pull yourself to a wall or web',
      'spin up on a thread. Press again to drill back down',
      'a sticky web, on the ground or in the air. Slam them into it and it wraps them up. It also gives you your jumps back. 1 silk',
      'a small ballista that shoots by itself. 2 silk',
      'a beam across the whole field that pins them to the wall',
    ],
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
  function help(i) {
    const kind = kinds[i], [special, fwd, up, down, block, heavy] = i ? ['L', '← or →', '↑', '↓', 'M', ','] : ['T', 'A or D', 'W', 'S', 'R', 'H'];
    const keys = [special, `${fwd} + ${special}`, `${up} + ${special}`, `${down} + ${special}`, `${block} + ${special}`, `${heavy} + ${special}`];
    const names = [...Sim.SLOTS[kind].map(([ground, air]) => (ground === air ? Sim.SPECIALS[ground].name : `${Sim.SPECIALS[ground].name} / ${Sim.SPECIALS[air].name}`)), `Super: ${Sim.SPECIALS[Sim.SUPERS[kind]].name}`];
    $('how' + i).replaceChildren(...names.map((name, k) => {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'), key = document.createElement('b');
      key.textContent = keys[k]; dt.append(key, ` ${name}`); dd.textContent = HOW[kind][k][0].toUpperCase() + HOW[kind][k].slice(1) + '.';
      row.append(dt, dd);
      return row;
    }));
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
    choices(box, Object.entries(FIGHTERS).map(([id, f]) => [id, f.name, Render.LOOK[id].base]), kinds[i], (id) => { kinds[i] = id; help(i); reset(); });
    help(i);
  });
  choices($('dummy'), Object.entries(DUMMY).map(([id, d]) => [id, d.name]), dummy, (id) => { dummy = id; });
  $('alone').addEventListener('click', (e) => { e.currentTarget.blur(); start(true); });
  $('versus').addEventListener('click', (e) => { e.currentTarget.blur(); start(false); });
  $('back').addEventListener('click', (e) => { e.currentTarget.blur(); menu('Law of the Wild'); });
  $('reset').addEventListener('click', (e) => { e.currentTarget.blur(); reset(); });

  reset();
  Render.loadAll().then((art) => {
    view = Render.create($('game'), art);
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
        view.react(events, state); view.tick(state);
        if (state.phase === 3) menu(`${FIGHTERS[state.players[state.winner].kind].name} wins the match!`);
      }
      view.draw(prev, state, playing ? owed / STEP : 1);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }).catch(() => { $('menuTitle').textContent = 'The pictures did not load. Refresh to try again.'; });
  window.game = { get state() { return state; } }; // for tests
})();
