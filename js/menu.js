// The main menu: the slanted buttons, the box with skins, the bars at the top and bottom, and the forest behind it all.
//
// Everything is measured in big pixels, --p in the page's styles, so the menu looks the same on every screen.
(function (root) {
  'use strict';
  const { ONE, FIGHTERS, M, MOVES, moveOf, timing } = root.Sim, { Puppet, Acting, Skins, Forest, Profile } = root;
  const $ = (id) => document.getElementById(id);
  const KINDS = Object.keys(FIGHTERS), INK = '#0e0f0a';
  // id, and what the bottom bar says about it
  const HINTS = {
    campaign: 'Follow the letters from Sunrise Meadow to the Moonlit Castle.',
    local: 'Fight a friend on this computer, fight a bot, or practice alone.',
    online: 'Fight friends on other computers. With three or more, play a tournament.',
    options: 'Change music, sounds, keys, controllers and more.',
    dev: 'Change damage, speed, jump and more, and try it right away.',
    shop: 'Buy skins with the coins you win. Q and E change the fighter, or L and R on a controller.',
    locker: 'All your fighters and skins, and how to get the rest. Q and E change the fighter, or L and R on a controller.',
    skins: 'Left and right change the skin. Q and E change the fighter, or L and R on a controller.',
    setup: 'Choose the rules, then start. After that you pick the fighters.',
  };
  const TITLES = { home: 'Main menu', campaign: 'Campaign', setup: 'Local', select: 'Choose your fighter', online: 'Online', options: 'Options', shop: 'Shop', locker: 'Locker' };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch (e) { /* not allowed here */ } };
  const load = (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  // A name is only ever shown as text. This keeps it short and on one line.
  const cleanName = (v) => (typeof v === 'string' ? v.replace(/[\p{C}\p{Z}]+/gu, ' ').trim().slice(0, 12).trim() : '');

  // ---- Shapes in big pixels, as pictures for the page's styles ----
  function picture(w, h, color) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = color(x, y); if (v) { g.fillStyle = v; g.fillRect(x, y, 1, 1); } }
    return `url(${c.toDataURL()})`;
  }
  // The slanted bar from Alex's drawing. The edges go up in steps, because they are pixels too.
  function bar(BW, BH, SLANT, { fill, top, low, accent }) {
    return picture(BW, BH, (x, y) => {
      const off = Math.round((SLANT * y) / (BH - 1)), a = SLANT - off, b = BW - 1 - off; // this row goes from a to b
      if (x < a || x > b) return null;
      if (y < 2 || y >= BH - 2 || x < a + 4 || x > b - 4) return INK;
      if (accent && x > BW - SLANT - 1) return x < BW - SLANT + 1 ? INK : accent; // the corner that sticks out
      return y === 2 ? top : y === 3 && (x + y) % 2 && !accent ? top : y >= BH - 4 ? low : fill;
    });
  }
  // A box with two corners cut off
  function box(w, h, cut, { fill, top, low }) {
    return picture(w, h, (x, y) => {
      const d = Math.min(x + (h - 1 - y), w - 1 - x + y) - cut; // how far inside the cut corners
      if (d < 0) return null;
      if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2 || d < 3) return INK;
      return y === 2 || x === 2 && y < h / 2 ? top : y >= h - 4 ? low : fill;
    });
  }

  // A list of slanted buttons: one is always chosen, by pointing at it or with keys.
  function list(nav, chosen) {
    const all = [...nav.querySelectorAll('button')], seen = () => all.filter((b) => !b.hidden);
    let now = all[0];
    function choose(b, focus) {
      if (b !== now && root.Effects) root.Effects.play('menu-move', 0.8);
      now = b;
      for (const q of all) q.classList.toggle('on', q === b);
      chosen(b);
      if (focus) b.focus({ preventScroll: true });
    }
    for (const b of all) {
      b.addEventListener('pointermove', (e) => { if (b !== now && (e.movementX || e.movementY)) choose(b); }); // only a mouse that really moves
      b.addEventListener('focus', () => { if (b !== now) choose(b); });
    }
    return {
      get now() { return now; },
      first() { choose(seen()[0]); },
      again() { choose(now); },
      move(d) { const s = seen(); choose(s[(s.indexOf(now) + d + s.length) % s.length], true); },
      press() { if (now.hidden) choose(seen()[0]); else now.click(); },
    };
  }

  // game: go(name) opens something, back() is Esc, worn(kind, skin) hears about a new skin.
  function create(game) {
    const css = document.documentElement.style, forest = Forest.create($('forest'));
    let P = 0, where = 'home', still = false;
    const green = { fill: '#214629', top: '#4c8052', low: '#183520' }, bright = { fill: '#f5f3e6', top: '#ffffff', low: '#d9d5bf', accent: '#df8a2c' };
    css.setProperty('--slab', bar(168, 15, 28, green)); css.setProperty('--slab-on', bar(168, 15, 28, bright));
    css.setProperty('--slim', bar(104, 15, 22, green)); css.setProperty('--slim-on', bar(104, 15, 22, bright));
    const arrow = (color) => picture(7, 9, (x, y) => (x > 6 - Math.abs(y - 4) * 1.5 ? null : color));
    css.setProperty('--arrow', arrow('#f3f1e2')); css.setProperty('--arrow-on', arrow('#df8a2c'));
    css.setProperty('--coin', picture(9, 9, (x, y) => { const d = Math.hypot(x - 4, y - 4); return d > 4.4 ? null : d > 3.3 ? INK : x === 4 && y > 2 && y < 6 ? '#a86c10' : x + y < 6 ? '#fff0a0' : '#f0b83a'; }));
    const purse = () => { $('coins').textContent = Profile.coins; }; Profile.on(purse); purse();
    css.setProperty('--crate', box(118, 122, 12, { fill: '#4a3220', top: '#7a5835', low: '#38251a' }));

    function size() {
      const w = innerWidth, h = innerHeight, narrow = w < 700;
      P = Math.max(2, Math.floor(narrow ? w / 180 : Math.min(w / 314, h / 168)));
      css.setProperty('--p', P + 'px');
      forest.size(w, h, Math.max(3, P));
      $('skinView').width = 102 * P; $('skinView').height = 76 * P;
    }

    // ---- The big buttons ----
    const hint = (id) => { $('hint').textContent = HINTS[id] || ''; };
    const buttons = list($('buttons'), (b) => hint(b.dataset.go));
    $('buttons').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { b.blur(); game.go(b.dataset.go); } });

    // ---- Skins ----
    const worn = Object.fromEntries(KINDS.map((k) => [k, 0]));
    try { const old = JSON.parse(load('law-skins')) || {}; for (const k of KINDS) if (Profile.owns(k, old[k])) worn[k] = old[k]; } catch (e) { /* nothing saved */ }
    let kind = KINDS.includes(load('law-shown')) ? load('law-shown') : 'victor', doll = null, actor = Acting.create(), p = null, clock = 0;
    const boulder = new Image(); boulder.src = 'assets/boulder.png';
    function wear(k, n) {
      worn[k] = n; save('law-skins', JSON.stringify(worn));
      if (k === kind) tell();
      game.worn(k, n);
    }
    function tell() {
      const list = Skins.SKINS[kind];
      $('skinWho').textContent = FIGHTERS[kind].name; $('skinName').textContent = list[worn[kind]].name;
      $('skinDots').replaceChildren(...list.map((_, n) => n).filter((n) => Profile.owns(kind, n)).map((n) => { const d = document.createElement('i'); if (n === worn[kind]) d.className = 'on'; return d; }));
      $('skinDots').setAttribute('aria-label', `Skin ${worn[kind] + 1} of ${list.length}`);
    }
    // Only the skins you own. The locker shows the others
    function turnSkin(d) { const all = Skins.SKINS[kind].length; let n = worn[kind]; do n = (n + d + all) % all; while (!Profile.owns(kind, n)); wear(kind, n); hint('skins'); }
    function turnFighter(d) { kind = KINDS[(KINDS.indexOf(kind) + d + KINDS.length) % KINDS.length]; save('law-shown', kind); p = null; tell(); hint('skins'); }
    document.querySelectorAll('#skins button').forEach((b) => b.addEventListener('click', () => (b.dataset.turn === 'skin' ? turnSkin : turnFighter)(Number(b.dataset.d))));
    $('skins').addEventListener('pointerenter', () => hint('skins'));
    $('skins').addEventListener('pointerleave', () => buttons.again());

    const SHOW = [M.L2, M.DOWN]; // now and then they show an attack: the ones that stay inside the box
    function act() { // one step of the fighter in the box
      clock++;
      if (!p) { p = root.Sim.makePlayer(kind, 0, 1); actor = Acting.create(); clock = 0; }
      if (p.move) {
        const t = timing(kind, moveOf(kind, p.move), 100);
        if (++p.time >= t.start + t.on + t.end) { p.move = 0; p.time = 0; }
      } else if (clock % 230 === 150) { p.move = SHOW[Math.floor(clock / 230) % SHOW.length]; p.time = 0; }
      actor.step(p, { phase: 1, players: [p, p], frame: clock });
    }
    function paint() {
      const c = $('skinView'), g = c.getContext('2d'), look = Skins.look(kind, worn[kind]), W = 102, H = 76, x = W / 2, y = 66;
      if (!p) act();
      if (!doll) doll = Puppet.create(1.55);
      g.setTransform(P, 0, 0, P, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = false;
      g.fillStyle = '#17251a'; g.fillRect(0, 0, W, H);
      // Soft light in their color, and dust in it
      const light = (cx, cy, r, color, a) => { const q = g.createRadialGradient(cx, cy, 0, cx, cy, r); q.addColorStop(0, color); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(0, 0, W, H); g.globalAlpha = 1; };
      light(x, 34, 56, look.light, 0.5); light(x, 40, 30, look.hot, 0.28 + 0.05 * Math.sin(clock * 0.04));
      for (let k = 0; k < 9; k++) { g.globalAlpha = 0.5 + 0.4 * Math.sin(clock * 0.05 + k * 2); g.fillStyle = look.hot; g.fillRect(Math.round((k * 37 + Math.sin(clock * 0.01 + k) * 5) % W), Math.round((((k * 23 - clock * 0.09) % 62) + 62) % 62), 1, 1); } g.globalAlpha = 1;
      // A tree stump to stand on
      const oval = (cy, rx, ry, color) => { g.fillStyle = color; for (let v = -ry; v <= ry; v++) { const half = Math.round(rx * Math.sqrt(1 - (v * v) / ((ry + 0.4) * (ry + 0.4)))); g.fillRect(x - half, cy + v, half * 2, 1); } };
      g.fillStyle = INK; g.fillRect(x - 40, y, 80, 20); for (let k = -39; k < 39; k += 1) { g.fillStyle = k < -18 ? '#7a5835' : (k * 7) % 11 < 3 ? '#38251a' : k > 20 ? '#4a3220' : '#5f4229'; g.fillRect(x + k, y, 1, 20); }
      oval(y, 40, 6, INK); oval(y, 38, 5, '#a87c4a'); oval(y, 30, 4, '#c79a62'); oval(y, 26, 3, '#a87c4a'); oval(y, 15, 2, '#c79a62'); oval(y, 11, 1, '#a87c4a');
      g.globalAlpha = 0.35; oval(y, kind === 'evenfall' ? 13 : 24, 2, '#1c120a'); g.globalAlpha = 1;
      const { v, front } = actor.pose(p, 1);
      if (kind === 'defeater' && boulder.complete && boulder.naturalWidth) g.drawImage(boulder, x - 47, y - 23, 25, 25);
      doll.draw(kind, v, 1, front, worn[kind]);
      Skins.drawMotes(g, kind, worn[kind], clock, x, y);
      g.drawImage(doll.canvas, x - Puppet.OX + (kind === 'defeater' ? 6 : 0), y - Puppet.OY + 1);
      if (doll.glows) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; g.drawImage(doll.glow, x - Puppet.OX, y - Puppet.OY + 1); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
    }

    // ---- Name ----
    const field = $('name'); field.value = cleanName(load('law-name'));
    field.addEventListener('change', () => { field.value = cleanName(field.value); save('law-name', field.value); });
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter') field.blur(); });

    // ---- Screens ----
    function show(name) {
      where = name;
      $('home').hidden = !name; $('arena').hidden = !!name;
      if (!name) return;
      $('where').textContent = TITLES[name];
      for (const id of ['mainMenu', 'campaign', 'setup', 'select', 'online', 'options', 'wares']) $(id).hidden = id !== ({ home: 'mainMenu', shop: 'wares', locker: 'wares' }[name] || name);
      $('toHome').hidden = name === 'home'; hint(name);
      if (name === 'home') buttons.again();
      scrollTo(0, 0); size();
    }
    // What the big buttons and the skins do with keys, and with a controller
    const DOES = {
      up: () => buttons.move(-1), down: () => buttons.move(1), left: () => turnSkin(-1), right: () => turnSkin(1),
      before: () => turnFighter(-1), after: () => turnFighter(1), yes: () => buttons.press(),
    };
    const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', KeyQ: 'before', KeyE: 'after', Enter: 'yes' };
    addEventListener('keydown', (e) => {
      if (!where || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input')) return;
      if (e.code === 'Escape' && where !== 'home') { game.back(); return; }
      if (where !== 'home') return;
      if (!KEYS[e.code] || (e.code === 'Enter' && e.target.closest('button'))) return;
      e.preventDefault(); DOES[KEYS[e.code]]();
    });
    addEventListener('resize', size);
    size(); tell(); buttons.first();

    let owed = 0, last = 0, time = 0;
    return {
      HINTS, show, worn, wear, cleanName, save, load, hint(text) { $('hint').textContent = text; }, tell,
      press(what) { if (DOES[what]) DOES[what](); },
      get where() { return where; },
      get name() { return cleanName(field.value); },
      set still(on) { still = on; },
      // Once per picture while the menu is open
      frame(now) {
        const past = Math.min(100, now - last); last = now;
        if (!still) time += past / 1000;
        forest.draw(time);
        if (where !== 'home') return;
        owed += past;
        while (owed >= 1000 / 60) { owed -= 1000 / 60; act(); }
        paint();
      },
    };
  }
  root.Menu = { create, list, cleanName };
})(self);
