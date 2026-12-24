// The shop and the locker: a row of fighters, and a card for each skin of the one you're looking at.
//
// The shop has the skins with a price. The locker has all of them, and says how to get the ones you don't own.
(function (root) {
  'use strict';
  const { FIGHTERS, M, MOVES, moveOf, timing, makePlayer } = root.Sim, { Puppet, Acting, Skins, Profile } = root;
  const $ = (id) => document.getElementById(id), KINDS = Object.keys(FIGHTERS), INK = '#0e0f0a';
  const RARE = (s) => (s.boss ? ['Special', '#e08aff'] : !s.price ? ['Basic', '#cfc7ae'] : s.fx ? ['Rare, with effects', '#ffce4a'] : s.price > 200 ? ['Uncommon', '#7cc0ff'] : ['Common', '#9be86a']);

  // game: menu, make(tag, text, class), cursor, play(sound, loud, pitch)
  function create(game) {
    const { menu, make } = game;
    let at = 'shop', kind = KINDS[0], cards = [], sure = -1, clock = 0, owed = 0, last = 0; // sure: the skin you pressed once, so the next press buys it
    const boulder = new Image(); boulder.src = 'assets/boulder.png';
    const here = () => menu.where === 'shop' || menu.where === 'locker';

    const tabs = KINDS.map((k) => {
      const b = make('button', FIGHTERS[k].name); b.type = 'button';
      b.addEventListener('click', () => turnTo(k));
      $('shelf').append(b);
      return b;
    });
    function turnTo(k) { kind = k; menu.save('law-shown', k); sure = -1; game.play('menu-move', 0.8); draw(); menu.hint(menu.HINTS[at]); }
    // What a card says at the bottom, and what the bottom bar says about it
    function state(n) {
      const s = Skins.SKINS[kind][n], name = FIGHTERS[kind].name;
      if (Profile.owns(kind, n)) return menu.worn[kind] === n ? ['Wearing', `${name} wears this now.`] : ['Wear', 'You own this one. Press to wear it.'];
      if (s.boss) return ['Locked', 'This skin is locked.'];
      if (at === 'locker') return [`${s.price}`, `Costs ${s.price} coins. Press to see it in the shop.`];
      if (sure === n) return ['Buy it?', `Press again to buy ${s.name} for ${s.price} coins.`];
      return [`${s.price}`, Profile.coins < s.price ? `You need ${s.price - Profile.coins} more coins. Win fights against bots or online.` : `Press to buy ${s.name}.`];
    }
    function press(n) {
      const s = Skins.SKINS[kind][n];
      if (Profile.owns(kind, n)) { menu.wear(kind, n); game.play('pop', 0.8); }
      else if (at === 'locker' && s.price) { game.cursor.close(); menu.show('shop'); open('shop'); return; }
      else if (s.boss || Profile.coins < s.price) game.play('menu-move', 0.9, 0.7);
      else if (sure !== n) { sure = n; game.play('menu-move', 0.9); }
      else if (Profile.buy(kind, n) === 'yes') { sure = -1; menu.wear(kind, n); game.play('chosen', 0.9); cards.find((c) => c.n === n).white = 12; }
      tell(); menu.hint(state(n)[1]);
    }
    function draw() {
      const list = Skins.SKINS[kind].map((s, n) => [s, n]).filter(([s]) => at === 'locker' || s.price);
      cards = list.map(([s, n]) => {
        const button = make('button', undefined, 'skin'), view = make('canvas'), [rare, color] = RARE(s), does = make('b');
        view.width = at === 'shop' ? 88 : 43; view.height = 62;
        button.type = 'button'; button.style.setProperty('--c', color); button.append(view, make('span', s.name), make('i', rare), does);
        button.addEventListener('click', () => { button.blur(); press(n); });
        for (const type of ['pointerenter', 'focus']) button.addEventListener(type, () => menu.hint(state(n)[1]));
        return { n, button, view, does, doll: Puppet.create(at === 'shop' ? 1.2 : 0.85), actor: Acting.create(), p: makePlayer(kind, 0, 1), white: 0, hot: false };
      });
      $('goods').replaceChildren(...cards.map((c) => c.button)); $('goods').className = at;
      tell();
    }
    function tell() {
      tabs.forEach((b, i) => { b.setAttribute('aria-pressed', KINDS[i] === kind); b.classList.toggle('shut', !Profile.has(KINDS[i])); });
      for (const c of cards) {
        const s = Skins.SKINS[kind][c.n], mine = Profile.owns(kind, c.n);
        c.does.textContent = state(c.n)[0]; c.does.className = !mine && s.price && sure !== c.n ? 'coin' : '';
        c.button.classList.toggle('worn', mine && menu.worn[kind] === c.n); c.button.classList.toggle('dim', at === 'locker' && !mine);
      }
      $('shutFighter').hidden = Profile.has(kind); $('shutFighter').textContent = Profile.has(kind) ? '' : `${FIGHTERS[kind].name} is locked.`;
    }
    function open(name) { at = name; kind = KINDS.includes(menu.load('law-shown')) ? menu.load('law-shown') : KINDS[0]; sure = -1; last = performance.now(); draw(); }

    function step() {
      clock++;
      for (const c of cards) {
        const p = c.p, hot = c.button.matches(':hover, :focus-visible, .aim');
        if (hot && !c.hot) menu.hint(state(c.n)[1]);
        if (!hot && c.hot && sure === c.n) { sure = -1; tell(); }
        if (p.move) { const t = timing(kind, moveOf(kind, p.move), 100); if (++p.time >= t.start + t.on + t.end) { p.move = 0; p.time = 0; } }
        else if (hot && (!c.hot || clock % 110 === 0)) { p.move = clock % 220 < 110 ? M.L2 : M.DOWN; p.time = 0; }
        c.hot = hot; if (c.white) c.white--;
        c.actor.step(p, { phase: 1, players: [p, p], frame: clock });
      }
    }
    function paint(c) {
      const g = c.view.getContext('2d'), W = c.view.width, H = c.view.height, shut = !Profile.has(kind), look = shut ? { light: '#8a9088', dark: '#1d211c' } : Skins.look(kind, c.n), x = W >> 1, y = H - 8, { v, front } = c.actor.pose(c.p, 1);
      g.globalAlpha = 1; g.fillStyle = '#17251a'; g.fillRect(0, 0, W, H);
      const light = g.createRadialGradient(x, 32, 0, x, 32, W * 0.6); light.addColorStop(0, look.light); light.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = c.hot ? 0.75 : 0.45; g.fillStyle = light; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      g.fillStyle = INK; g.fillRect(0, y, W, 8); g.fillStyle = look.dark; g.fillRect(0, y + 1, W, 2);
      if (!shut) Skins.drawMotes(g, kind, c.n, clock, x, y);
      c.doll.draw(kind, v, 1, front, c.n); if (shut) Puppet.shade(c.doll);
      if (kind === 'defeater' && at === 'shop' && boulder.complete && boulder.naturalWidth) g.drawImage(boulder, x - 38, y - 19, 20, 20);
      g.drawImage(c.doll.canvas, x - Puppet.OX, y - Puppet.OY + 1);
      if (c.doll.glows && !shut) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; g.drawImage(c.doll.glow, x - Puppet.OX, y - Puppet.OY + 1); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
      if (c.white) { g.globalAlpha = c.white / 12; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    }
    // The arrow keys move the same cursor a controller does
    const WAYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
    addEventListener('keydown', (e) => {
      if (!here() || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input')) return;
      if (e.code === 'KeyQ' || e.code === 'KeyE') { e.preventDefault(); turn(e.code === 'KeyQ' ? -1 : 1); return; }
      if (e.code === 'Enter' && !e.target.closest('button') && !e.repeat) { e.preventDefault(); if (game.cursor.at) game.cursor.press(); return; }
      if (!WAYS[e.code]) return;
      e.preventDefault();
      if (game.cursor.at) game.cursor.move(WAYS[e.code]); else game.cursor.open($('home'));
    });
    function turn(d) { turnTo(KINDS[(KINDS.indexOf(kind) + d + KINDS.length) % KINDS.length]); if (game.cursor.at) game.cursor.open($('home')); }
    Profile.on(() => { if (here()) tell(); });

    return {
      open, turn,
      get here() { return here(); },
      frame(now) { owed += Math.min(100, now - last); last = now; while (owed >= 1000 / 60) { owed -= 1000 / 60; step(); } cards.forEach(paint); },
    };
  }
  root.Shop = { create };
})(self);
