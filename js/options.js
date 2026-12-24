// What you can change under Options: music, sound effects, keys, controller buttons, screen shake, soft light, the moving forest and full screen.
(function (root) {
  'use strict';
  const { IN, PAUSE } = root.Sim, { NAMES } = root.Pad;
  const ACTIONS = [['left', 'Left', IN.LEFT], ['right', 'Right', IN.RIGHT], ['jump', 'Jump', IN.JUMP], ['down', 'Down', IN.DOWN], ['light', 'Light attack', IN.LIGHT], ['heavy', 'Heavy attack', IN.HEAVY], ['special', 'Special', IN.SPECIAL], ['block', 'Block', IN.BLOCK], ['roll', 'Roll', IN.ROLL], ['pause', 'Pause', PAUSE]];
  const NORMAL = [
    { left: 'KeyA', right: 'KeyD', jump: 'KeyW', down: 'KeyS', light: 'KeyG', heavy: 'KeyH', special: 'KeyT', block: 'KeyR', roll: 'KeyF', pause: 'Escape' },
    { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', down: 'ArrowDown', light: 'Period', heavy: 'Comma', special: 'KeyL', block: 'KeyM', roll: 'Slash', pause: 'KeyP' },
  ];
  // Controllers, by the browser's numbers for the buttons (js/pad.js has their names). The stick and the cross always move.
  const PAD = { jump: 0, light: 2, heavy: 3, special: 1, block: 6, roll: 7, pause: 9 }, PAD_ALSO = { 4: 'block', 5: 'roll' };
  const MOVES = { left: IN.LEFT, right: IN.RIGHT, up: IN.JUMP, down: IN.DOWN }, ARROWS = { left: '←', right: '→', up: '↑', down: '↓' };
  // These work too, as long as you don't use them for something else.
  const ALSO = { Space: [0, IN.JUMP], Numpad0: [1, IN.ROLL], Numpad1: [1, IN.LIGHT], Numpad2: [1, IN.HEAVY], Numpad3: [1, IN.BLOCK], Numpad5: [1, IN.SPECIAL] };
  const SIGNS = { Escape: 'Esc', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Slash: '/', Period: '.', Comma: ',', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl' };
  const sign = (code) => SIGNS[code] || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
  const LOUD = [[1, 'Full'], [0.6, 'Medium'], [0.3, 'Low'], [0, 'Off']];
  const LIST = [
    ['music', 'Music', LOUD],
    ['sounds', 'Sound effects', LOUD],
    ['shake', 'Screen shake', [[1, 'Full'], [0.5, 'Half'], [0, 'Off']]],
    ['light', 'Soft light', [[1, 'On'], [0, 'Off']]],
    ['moving', 'Moving forest', [[1, 'On'], [0, 'Off']]],
    ['full', 'Full screen', [[1, 'In fights'], [2, 'Always'], [0, 'Never']]],
  ];

  // game: make, choices, save, load from the page, and changed() for whenever something is different.
  function create(game) {
    const $ = (id) => document.getElementById(id), { make } = game;
    const values = { music: 0.6, sounds: 1, shake: 1, light: 1, full: 1, moving: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1 }, keys = NORMAL.map((k) => ({ ...k })), pad = { ...PAD };
    let map = {}, buttons = {}, shape = 'xbox', asking = null; // asking: [player, action, button] while it waits for a key. For a controller, the player is 'pad'
    try {
      const old = JSON.parse(game.load('law-options')) || {};
      for (const [id, , list] of LIST) if (list.some(([v]) => v === old[id])) values[id] = old[id];
      if (Array.isArray(old.keys)) keys.forEach((mine, i) => { for (const [id] of ACTIONS) if (old.keys[i] && /^[A-Z][A-Za-z0-9]{1,20}$/.test(old.keys[i][id])) mine[id] = old.keys[i][id]; });
      const theirs = old.pad && Object.keys(PAD).map((id) => old.pad[id]);
      if (theirs && theirs.every((b) => Number.isInteger(b) && b >= 0 && b < 12) && new Set(theirs).size === theirs.length) for (const id of Object.keys(PAD)) pad[id] = old.pad[id];
    } catch (e) { /* nothing saved */ }
    function build() {
      map = { ...ALSO };
      for (const later of [0, 1]) keys.forEach((mine, i) => ACTIONS.forEach(([id, , bit]) => { if ((id !== 'pause') === !!later) map[mine[id]] = [i, bit]; })); // a key you chose for a move wins from pause
      buttons = { ...MOVES };
      for (const [b, id] of Object.entries(PAD_ALSO)) buttons[b] = IN[id.toUpperCase()];
      for (const [id, , bit] of ACTIONS) if (id in pad) buttons[pad[id]] = bit;
    }
    function changed() { build(); game.save('law-options', JSON.stringify({ ...values, keys, pad })); game.changed(); }

    const name = (i, id, kind = shape) => (i === 'pad' ? ARROWS[id] || NAMES[kind][pad[id]] : sign(keys[i][id]));
    function column(i, title, ids, ask) {
      const side = make('div'), dl = make('div', undefined, 'keys');
      for (const [id, label] of ids) {
        const b = make('button', name(i, id)); b.type = 'button'; b.setAttribute('aria-label', `${label}, ${i === 'pad' ? 'controller' : 'player ' + (i + 1)}: ${name(i, id)}`);
        b.addEventListener('click', () => { if (asking) asking[2].textContent = name(asking[0], asking[1]); asking = [i, id, b]; b.textContent = ask; });
        const row = make('label', label, 'key'); row.append(b); dl.append(row);
      }
      side.append(make('h3', title), dl);
      return side;
    }
    function draw() {
      $('optList').replaceChildren(...LIST.map(([id, label, list]) => {
        const row = make('div'), box = make('div', undefined, 'pick2');
        game.choices(box, list, values[id], (v) => { values[id] = v; changed(); });
        row.append(make('h3', label), box);
        return row;
      }));
      const both = column('pad', 'Controllers', ACTIONS.filter(([id]) => id in pad), 'Press a button');
      both.append(make('p', 'The stick or the cross moves, and up jumps too.'));
      $('optKeys').replaceChildren(...keys.map((_, i) => column(i, `Keys of player ${i + 1}`, ACTIONS, 'Press a key')), both);
    }
    // A button on a controller, while Options asks for one. Anything that isn't a possible button stops asking.
    function press(b) {
      const [i, id] = asking; asking = null;
      if (i === 'pad' && Number.isInteger(b)) {
        for (const other of Object.keys(pad)) if (pad[other] === b) pad[other] = pad[id]; // trading places, like keys
        pad[id] = b; changed();
      }
      draw();
    }
    addEventListener('keydown', (e) => {
      if (!asking) return;
      e.preventDefault(); e.stopPropagation();
      const [i, id] = asking; asking = null;
      if (i !== 'pad' && e.code && e.code !== 'Enter' && (e.code !== 'Escape' || id === 'pause')) {
        // If that key was used for something else, the two trade places.
        keys.forEach((mine) => { for (const other of Object.keys(mine)) if (mine[other] === e.code) mine[other] = keys[i][id]; });
        keys[i][id] = e.code; changed();
      }
      draw();
    }, true);
    $('optNormal').addEventListener('click', () => { keys.forEach((mine, i) => Object.assign(mine, NORMAL[i])); Object.assign(pad, PAD); Object.assign(values, { music: 0.6, sounds: 1, shake: 1, light: 1, moving: 1, full: 1 }); changed(); draw(); });
    build();
    return {
      values, draw, press,
      get keys() { return map; }, // key: [player, what it does]
      get buttons() { return buttons; }, // the same for a controller, without the player
      sign: name, // what the key for something is called. For a controller: 'pad', what it does, and the kind of controller
      get asking() { return !!asking; },
      set shape(kind) { shape = kind; }, // which names controller buttons have
      stop() { if (asking) { asking = null; draw(); } },
    };
  }
  root.Options = { create };
})(self);
