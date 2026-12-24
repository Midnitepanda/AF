// The campaign's screens: the world map, the talking scenes, and choosing a card after a win. The levels and the story are in js/campaign.js.
// One thing at a time fills the screen. Keys and controllers come in through press(), the mouse through the buttons.
(function (root) {
  'use strict';
  const { FIGHTERS, makePlayer } = root.Sim, { Campaign, Worldmap, Puppet, Acting, Cards, Skins, Maps } = root, { LEVELS, CHAPTERS, SCENES } = Campaign;
  const $ = (id) => document.getElementById(id), KEY = 'law-campaign';
  const NAMES = { fox: 'The fox', crow: 'Omen', hollow: 'King Hollow', letter: 'A letter', '': '' }; // until, or unless, a fighter brings its own name

  // game: menu, make, picture(card), show() opens this screen, fight(n), choose(kind, done) opens the fighter screen, home(), still()
  function create(game) {
    const { menu, make } = game, save = Campaign.restore(menu.load(KEY));
    const canvas = $('journeyView'), g = canvas.getContext('2d'), dolls = [Puppet.create(1.5), Puppet.create(1.5)], small = Puppet.create(0.5), places = {};
    let W = 314, H = 130; // the picture in big pixels: at least this much, and more when the window has room
    // Fills everything between the two bars. One big pixel is always a whole number of the screen's own.
    function size() {
      const box = $('campaign'), w = box.clientWidth, h = box.clientHeight, [lw, lh] = Worldmap.LEAST, dpr = root.devicePixelRatio || 1;
      if (!w || !h) return;
      const q = Math.max(1, Math.floor(Math.min(w / lw, h / lh) * dpr)) / dpr;
      W = Math.max(lw, Math.ceil(w / q)); H = Math.max(lh, Math.ceil(h / q));
      canvas.width = W; canvas.height = H; canvas.style.width = `${W * q}px`; canvas.style.height = `${H * q}px`; box.style.setProperty('--q', `${q}px`);
      Worldmap.size(W, H);
      nodes.forEach((b, n) => { const [x, y] = Worldmap.spot(n); b.style.left = `${x * q}px`; b.style.top = `${y * q}px`; });
      if (view !== 'map' || walker) paint();
    }
    let resized = 0;
    new ResizeObserver(() => { clearTimeout(resized); resized = setTimeout(size, 80); }).observe($('campaign'));
    let view = 'map', at = 0, low = false, scene = null, line = 0, then = null, picked = 0, asking = '', clock = 0, last = 0, owed = 0, actors = [null, null], walker = null;
    const keep = () => menu.save(KEY, JSON.stringify(save)), now = () => Math.min(save.won, LEVELS.length - 1);
    const nameOf = (id) => { const b = root.Boss && root.Boss.LIST.find((q) => q.id === id); return id === 'you' ? FIGHTERS[save.kind].name : FIGHTERS[id] ? FIGHTERS[id].name : (b && b.name) || NAMES[id] || id; };
    const person = (kind) => ({ kind, p: makePlayer(kind, 0, 1), actor: Acting.create() });

    // Fighters that came to the game after you won their chapter are yours too.
    CHAPTERS.slice(0, Math.floor(save.won / 5)).forEach((c) => c.frees.forEach((id) => { if (FIGHTERS[id] && root.Profile) root.Profile.unlock(id); }));

    // ---- The world map ----
    const nodes = LEVELS.map((l, n) => {
      const b = make('button');
      b.type = 'button'; b.setAttribute('aria-label', `${l.id} ${l.name}`);
      b.addEventListener('pointerenter', () => point(n)); b.addEventListener('focus', () => point(n));
      b.addEventListener('click', () => { b.blur(); point(n); enter(n); });
      $('journeyNodes').append(b);
      return b;
    });
    function point(n) { if (n > now()) return; at = n; low = false; tell(); }
    function tell() {
      if (view !== 'map') return;
      const L = LEVELS[at], held = Campaign.cardsFor(save, at).reduce((sum, h) => sum + h[1], 0);
      $('where').textContent = `Chapter ${L.chapter + 1}: ${CHAPTERS[L.chapter].name}`;
      $('hint').textContent = low ? 'Choose who you travel with.' : `${L.id} ${L.name}. ${Campaign.about(save, at, nameOf)}${held ? ` Cards: ${held}.` : ''}`;
      $('journeyWho').textContent = `Fighter: ${FIGHTERS[save.kind].name}`; $('journeyWho').classList.toggle('on', low);
      nodes.forEach((b, n) => { b.disabled = n > now(); });
    }
    function map() {
      show('map'); low = false; walker = person(save.kind);
      if (save.offers) return offer(map);
      tell();
    }
    function enter(n) {
      if (n > now()) return;
      if (save.offers) return offer(() => enter(n));
      talk(LEVELS[n].id, () => game.fight(n));
    }
    function change() { game.choose(save.kind, (id) => { if (id) { save.kind = id; if (save.offers && save.offers.some((c) => Cards.CARDS[c].kind && Cards.CARDS[c].kind !== id)) save.offers = save.offers.filter((c) => !Cards.CARDS[c].kind || Cards.CARDS[c].kind === id); if (save.offers && !save.offers.length) save.offers = null; keep(); } open(); }); }

    // ---- Talking ----
    // Plays a scene, if there is one with this name, and goes on.
    function talk(id, after, more = []) {
      const s = SCENES[id];
      if (!s && !more.length) return after();
      scene = { place: s ? s.place : LEVELS[at].chapter, free: 1, possessed: !!s && !s.free && id !== 'start', lines: [...(s ? s.lines : []), ...more] }; line = 0; then = after; actors = [person(save.kind), null];
      show('talk'); $('where').textContent = id === 'start' ? 'The first letter' : LEVELS[at].name; say();
    }
    function say() {
      const [who, text] = scene.lines[line];
      if (FIGHTERS[who] && (!actors[1] || actors[1].kind !== who)) actors[1] = person(who); else if (who && who !== 'you' && who !== 'letter' && !FIGHTERS[who]) actors[1] = { kind: who };
      $('talkWho').textContent = nameOf(who); $('talkWho').hidden = !who; $('talkText').textContent = text; $('talk').className = who === 'letter' ? 'letter' : who ? '' : 'teller';
      $('hint').textContent = game.keys(); $('talkNext').textContent = line + 1 < scene.lines.length ? 'Next' : 'Go on';
    }
    function next() { if (++line < scene.lines.length) return say(); done(); }
    function done() { const f = then; then = null; scene = null; f(); }

    // ---- Choosing a card ----
    function offer(after) { show('cards'); then = after; picked = 0; asking = ''; hand(); }
    function hand() {
      const list = asking ? Cards.CARDS[asking].choices.map((c) => [asking, c.name, c.text]) : save.offers.map((id) => [id, Cards.CARDS[id].name, Cards.CARDS[id].text]);
      $('where').textContent = asking ? 'Which spell goes in your mines?' : 'Choose a card'; $('hint').textContent = `You keep it until the end of chapter ${Campaign.chapterOf(save) + 1}.`;
      $('journeyCards').replaceChildren(...list.map(([id, name, text], n) => {
        const c = Cards.CARDS[id], b = make('button', undefined, `card t${c.tier}${n === picked ? ' on' : ''}`), have = Cards.count(save.held, id);
        b.type = 'button'; b.append(game.picture(id), make('strong', name), make('small', Cards.TIERS[c.tier] + (have ? `, you have ${have}` : '')), make('span', text));
        b.addEventListener('click', () => { picked = n; take(); });
        return b;
      }));
    }
    function take() {
      const id = asking || save.offers[picked];
      if (!asking && Cards.CARDS[id].choices) { asking = id; picked = 0; return hand(); }
      Campaign.take(save, id, asking ? picked + 1 : 0); keep(); done();
    }

    // ---- Drawing ----
    function show(name) { view = name; $('journeyNodes').hidden = $('journeyWho').hidden = name !== 'map'; $('talk').hidden = name !== 'talk'; $('journeyCards').hidden = name !== 'cards'; }
    const place = (n) => { if (!places[n]) { places[n] = new Image(); places[n].src = `assets/${Maps.LIST[n].picture}-small.jpg`; } return places[n]; };
    function backdrop(n) {
      const img = place(n);
      g.globalAlpha = 1; g.fillStyle = '#0e0f0a'; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = true;
      if (img.complete && img.naturalWidth) { const k = Math.min(img.naturalWidth / W, img.naturalHeight / H), w = W * k, h = H * k; g.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) * 0.7, w, h, 0, 0, W, H); }
      g.fillStyle = 'rgba(14,15,10,.42)'; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = false;
    }
    // The King, as long as nobody has a picture of him: antlers and two cold eyes in the dark
    function shadow(x, y) {
      const dot = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x + a), Math.round(y + b), w, h); };
      for (let k = 0; k < 46; k++) { const w = 9 + Math.max(0, k - 14) * 0.9; dot(-w, k - 46, w * 2, 1, '#07070f'); }
      for (const s of [-1, 1]) for (const [a0, b0, a1, b1] of [[4, -45, 13, -62], [13, -62, 11, -78], [10, -56, 22, -66], [22, -66, 25, -76], [13, -62, 19, -72]]) for (let k = 0; k <= 16; k++) dot(s * (a0 + ((a1 - a0) * k) / 16), b0 + ((b1 - b0) * k) / 16, 2, 2, '#b9b2cf');
      for (const s of [-1, 1]) dot(s * 4 - 1, -38, 3, 2, clock % 200 < 6 ? '#07070f' : '#c9a6ff');
    }
    function glow(x, y, r, color, a) { const q = g.createRadialGradient(x, y, 1, x, y, r); q.addColorStop(0, color); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
    function step() { clock++; for (const a of view === 'map' ? [walker] : actors) if (a && a.p) a.actor.step(a.p, { phase: 1, players: [a.p, a.p], frame: clock }); }
    // taken: under the King's spell, so everything about them is cold and violet
    const tint = document.createElement('canvas'), tg = tint.getContext('2d'); tint.width = Puppet.W; tint.height = Puppet.H;
    function figure(doll, a, x, y, face, skin, taken) {
      const { v, front } = a.actor.pose(a.p, 1); doll.draw(a.kind, v, face, front, skin);
      if (!taken) { g.drawImage(doll.canvas, x - Puppet.OX, y - Puppet.OY + 1); return; }
      tg.globalCompositeOperation = 'source-over'; tg.globalAlpha = 1; tg.clearRect(0, 0, Puppet.W, Puppet.H); tg.drawImage(doll.canvas, 0, 0);
      tg.globalCompositeOperation = 'source-atop'; tg.globalAlpha = 0.42 + 0.1 * Math.sin(clock * 0.05); tg.fillStyle = '#5a2fc0'; tg.fillRect(0, 0, Puppet.W, Puppet.H);
      g.drawImage(tint, x - Puppet.OX, y - Puppet.OY + 1);
    }
    function paint() {
      if (view === 'map') {
        Worldmap.draw(g, { won: save.won, at: low ? -1 : at, time: game.still() ? 0 : clock / 60 });
        const [x, y] = Worldmap.spot(at);
        if (walker) figure(small, walker, x, y, 1, menu.worn[save.kind]);
      } else if (view === 'talk') {
        backdrop(scene.place);
        const who = scene.lines[line][0], feet = H - 42; // just behind the box with the words
        [actors[1], actors[0]].forEach((a, k) => {
          if (!a) return;
          const me = k === 1, x = Math.round(W / 2 + (me ? -1 : 1) * Math.min(W * 0.27, 130)), on = me ? who === 'you' : who === a.kind;
          g.globalAlpha = 1;
          if (!me && scene.possessed) glow(x, feet - 30, 60, '#8a5cff', 0.8 + 0.12 * Math.sin(clock * 0.06)); else if (on) glow(x, feet - 26, 44, Skins.SKINS[a.kind] ? Skins.look(a.kind, 0).light : '#8a5cff', 0.35);
          g.globalAlpha = on || !who ? 1 : 0.55;
          if (!me) dolls[0].zoom = a.kind === 'hollow' ? 0.95 : 1.5; // the King is so tall that his head wouldn't fit
          if (a.p) figure(dolls[k], a, x, feet, me ? 1 : -1, me ? menu.worn[a.kind] : 0, !me && scene.possessed); else shadow(x, feet + 2);
          g.globalAlpha = 1;
        });
      } else backdrop(Campaign.chapterOf(save));
    }

    function open() { at = now(); game.show(); size(); if (!save.met) return talk('start', () => { save.met = 1; keep(); map(); }); map(); }
    const api = {
      save, open,
      // Back from a fight, to the map
      back() { game.show(); size(); map(); },
      // You won level n: saves it, and returns what the end of the fight says about it
      won(n) {
        const first = n === save.won, { Profile } = root, L = LEVELS[n], freed = Campaign.win(save, n);
        keep();
        const got = (Profile && Profile.earn && Profile.earn({ from: 'campaign', level: L.id, won: true, boss: L.boss || '' })) || {}, joined = freed.filter((id) => FIGHTERS[id]);
        if (Profile && Profile.unlock) joined.forEach((id) => Profile.unlock(id));
        api.after = () => { at = n; game.show(); size(); talk(`${L.id} won`, () => { at = now(); map(); }, first ? joined.map((id) => ['', `${FIGHTERS[id].name} joins you! You can play as them everywhere now.`]) : []); };
        return [got.coins ? `${got.coins} coins` : '', got.skin ? `New skin: ${got.skin}` : ''].filter(Boolean).join('. ');
      },
      lost(n) { const { Profile } = root, got = (Profile && Profile.earn && Profile.earn({ from: 'campaign', level: LEVELS[n].id, won: false, boss: LEVELS[n].boss || '' })) || {}; return got.coins ? `${got.coins} coins for trying` : ''; },
      after() {},
      // up, down, left, right, yes or no, from keys and controllers
      press(what) {
        const side = what === 'left' ? -1 : what === 'right' ? 1 : 0;
        if (view === 'talk') { if (what === 'yes') next(); else if (what === 'no' || what === 'start') done(); return; }
        if (view === 'cards') {
          const n = $('journeyCards').children.length;
          if (side) { picked = (picked + side + n) % n; hand(); } else if (what === 'yes') take(); else if (what === 'no') { if (asking) { asking = ''; picked = 0; hand(); } else game.home(); }
          return;
        }
        if (what === 'no') game.home();
        else if (what === 'up' || what === 'down') { low = !low; tell(); }
        else if (side && !low) { point(Math.max(0, Math.min(now(), at + side))); if (root.Effects) root.Effects.play('menu-move', 0.8); }
        else if (what === 'yes' || what === 'start') { if (low) change(); else enter(at); }
      },
      frame(time) { owed += Math.min(100, time - last); last = time; while (owed >= 1000 / 60) { owed -= 1000 / 60; step(); } paint(); },
      get view() { return view; }, // for tests
    };
    $('journeyWho').addEventListener('click', (e) => { e.currentTarget.blur(); change(); });
    $('journeyWho').addEventListener('pointerenter', () => { low = true; tell(); });
    $('talkNext').addEventListener('click', (e) => { e.currentTarget.blur(); next(); }); $('talkSkip').addEventListener('click', (e) => { e.currentTarget.blur(); done(); });
    return api;
  }
  root.Journey = { create };
})(self);
