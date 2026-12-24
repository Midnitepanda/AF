// What you can change under Options: keys, screen shake, soft light, the moving forest and full screen.
(function (root) {
  'use strict';
  const { IN } = root.Sim;
  const ACTIONS = [['left', 'Left', IN.LEFT], ['right', 'Right', IN.RIGHT], ['jump', 'Jump', IN.JUMP], ['down', 'Down', IN.DOWN], ['light', 'Light attack', IN.LIGHT], ['heavy', 'Heavy attack', IN.HEAVY], ['special', 'Special', IN.SPECIAL], ['block', 'Block', IN.BLOCK], ['roll', 'Roll', IN.ROLL]];
  const NORMAL = [
    { left: 'KeyA', right: 'KeyD', jump: 'KeyW', down: 'KeyS', light: 'KeyG', heavy: 'KeyH', special: 'KeyT', block: 'KeyR', roll: 'KeyF' },
    { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', down: 'ArrowDown', light: 'Period', heavy: 'Comma', special: 'KeyL', block: 'KeyM', roll: 'Slash' },
  ];
  // These work too, as long as you don't use them for something else.
  const ALSO = { Space: [0, IN.JUMP], Numpad0: [1, IN.ROLL], Numpad1: [1, IN.LIGHT], Numpad2: [1, IN.HEAVY], Numpad3: [1, IN.BLOCK], Numpad5: [1, IN.SPECIAL] };
  const SIGNS = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Slash: '/', Period: '.', Comma: ',', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl' };
  const sign = (code) => SIGNS[code] || code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
  const LIST = [
    ['shake', 'Screen shake', [[1, 'Full'], [0.5, 'Half'], [0, 'Off']]],
    ['light', 'Soft light', [[1, 'On'], [0, 'Off']]],
    ['moving', 'Moving forest', [[1, 'On'], [0, 'Off']]],
  ];

  // game: make, choices, save, load from the page, and changed() for whenever something is different.
  function create(game) {
    const $ = (id) => document.getElementById(id), { make } = game;
    const values = { shake: 1, light: 1, moving: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1 }, keys = NORMAL.map((k) => ({ ...k }));
    let map = {}, asking = null; // asking: [player, action, button] while it waits for a key
    try {
      const old = JSON.parse(game.load('law-options')) || {};
      for (const [id, , list] of LIST) if (list.some(([v]) => v === old[id])) values[id] = old[id];
      if (Array.isArray(old.keys)) keys.forEach((mine, i) => { for (const [id] of ACTIONS) if (old.keys[i] && /^[A-Z][A-Za-z0-9]{1,20}$/.test(old.keys[i][id])) mine[id] = old.keys[i][id]; });
    } catch (e) { /* nothing saved */ }
    function build() {
      map = { ...ALSO };
      keys.forEach((mine, i) => ACTIONS.forEach(([id, , bit]) => { map[mine[id]] = [i, bit]; }));
    }
    function changed() { build(); game.save('law-options', JSON.stringify({ ...values, keys })); game.changed(); }

    function draw() {
      $('optList').replaceChildren(...LIST.map(([id, label, list]) => {
        const row = make('div'), box = make('div', undefined, 'pick2');
        game.choices(box, list, values[id], (v) => { values[id] = v; changed(); });
        row.append(make('h3', label), box);
        return row;
      }), full());
      $('optKeys').replaceChildren(...keys.map((mine, i) => {
        const side = make('div'), dl = make('div', undefined, 'keys');
        for (const [id, label] of ACTIONS) {
          const b = make('button', sign(mine[id])); b.type = 'button'; b.setAttribute('aria-label', `${label}, player ${i + 1}: ${sign(mine[id])}`);
          b.addEventListener('click', () => { if (asking) asking[2].textContent = sign(keys[asking[0]][asking[1]]); asking = [i, id, b]; b.textContent = 'Press a key'; });
          const row = make('label', label, 'key'); row.append(b); dl.append(row);
        }
        side.append(make('h3', `Keys of player ${i + 1}`), dl);
        return side;
      }));
    }
    function full() {
      const row = make('div'), box = make('div', undefined, 'pick2'), can = document.fullscreenEnabled;
      if (can) game.choices(box, [[1, 'On'], [0, 'Off']], document.fullscreenElement ? 1 : 0, (on) => { const done = on ? document.documentElement.requestFullscreen() : document.fullscreenElement && document.exitFullscreen(); if (done) done.catch(() => {}).then(draw); });
      else box.append(make('p', 'Not possible on this page.'));
      row.append(make('h3', 'Full screen'), box);
      return row;
    }
    addEventListener('keydown', (e) => {
      if (!asking) return;
      e.preventDefault(); e.stopPropagation();
      const [i, id] = asking; asking = null;
      if (e.code !== 'Escape' && e.code !== 'Enter' && e.code) {
        // If that key was used for something else, the two trade places.
        keys.forEach((mine) => { for (const other of Object.keys(mine)) if (mine[other] === e.code) mine[other] = keys[i][id]; });
        keys[i][id] = e.code; changed();
      }
      draw();
    }, true);
    document.addEventListener('fullscreenchange', () => { if (!$('options').hidden) draw(); });
    $('optNormal').addEventListener('click', () => { keys.forEach((mine, i) => Object.assign(mine, NORMAL[i])); Object.assign(values, { shake: 1, light: 1, moving: 1 }); changed(); draw(); });
    build();
    return { values, draw, get keys() { return map; }, sign: (i, id) => sign(keys[i][id]), stop() { asking = null; } };
  }
  root.Options = { create };
})(self);
