// Draws the fight. It only reads the state, so it can never change the result.
//
// Three layers make the look: big pixels (small), glowing big pixels (lit), and a soft blur of the
// glowing ones on top. Anything drawn on `lit` shines by itself.
// The fighters are drawn from moving parts: acting.js picks the pose and puppet.js turns it into pixels.
(function (root) {
  'use strict';
  const { ONE, FIGHTERS, MOVES, moveOf, M, THINGS, MAP, BALL_R, CHARGE, SUPERS, SILK, BALL_MAX, ENERGY, AIM, COCOON, TRAPPED, ROOT, WIRE, ballSize, areas, isCharged, isSafe, areaOf, timing, within, groundAt } = root.Sim;
  const { LIST } = root.Maps, { Puppet, Acting, Icons, Skins, WigglesArt, BogwickArt, TribblesArt, FoxArt, CrowArt, BossArt, Showtime } = root;
  const Z = 4, W = MAP.width, H = MAP.height; // the map picture has 4 screen pixels for each map pixel
  const UP = 54, FULL = H + UP + 32, LEAST = 250; // the picture has 54 more rows at the top and 32 at the bottom, for taller screens
  const INK = '#0e0f0a', EMPTY = '#2b1b10';
  const TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[(Math.random() * list.length) | 0];

  function load(src) {
    return new Promise((ok, no) => { const img = new Image(); img.onload = () => ok(img); img.onerror = no; img.src = src; });
  }
  async function loadAll() {
    const names = [...LIST.map((m) => m.picture), 'boulder', 'chandelier'];
    const list = await Promise.all(names.map((n) => load(`assets/${n}.png`)));
    return Object.fromEntries(names.map((n, i) => [n, list[i]]));
  }

  function create(canvas, art) {
    let rows = H, first = 0; // how many rows of the map fit on this screen, and the first one
    canvas.width = W * Z; canvas.height = rows * Z;
    const out = canvas.getContext('2d');
    const layer = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
    const [small, g] = layer(W, FULL), [litCanvas, lit] = layer(W, FULL), [blur, soft] = layer(W >> 2, FULL >> 2);
    g.imageSmoothingEnabled = lit.imageSmoothingEnabled = false;

    let where = [[0, 0], [0, 0]], shades = new Map(), booms = []; // where the fighters are drawn, the ghosts that repeat their attacks, and the latest explosions
    let you = -1; // online: which fighter is yours
    let skins = [0, 0], names = ['', '']; // what each player wears, and calls themselves
    const show = { shake: 1, light: 1, boxes: 0, bars: 1, skip: '' }; // skip: the button that skips the intro. from the options and dev mode. bars: 0 while the pause menu covers them
    const lookOf = (s, i) => Skins.look(s.players[i].kind, skins[i]);
    let bits, ghosts, words, sparks, rings, lines, flashes, cracks, combo, shown, said, shake, dark, night, cut, cam, white, rests, denied, wobble, actors, clones, frame = 0;
    let stage = null; // intros and finishers, see js/showtime.js
    function clear() {
      if (stage) stage.clear();
      bits = []; ghosts = []; words = []; sparks = []; rings = []; lines = []; flashes = []; cracks = [];
      combo = [null, null]; shown = [1, 1]; said = [null, null]; white = [0, 0]; wobble = [0, 0]; denied = [null, null]; shake = 0;
      rests = [0, 1].map(() => [0, 1, 2, 3, 4].map(() => ({ full: 1, was: 0, flash: 0 }))); // how long each special rests
      actors = [Acting.create(), Acting.create()]; clones = [Acting.create(), Acting.create()]; dark = 0; night = '#000'; cut = null;
      cam = { x: W / 2, y: first + rows / 2, z: 1, punch: 0, low: 0 }; shades = new Map(); booms = [];
    }
    clear();

    // Two fighters, and a third for clones and other pictures
    const dolls = [Puppet.create(), Puppet.create(), Puppet.create()], [spare, tint] = layer(Puppet.W, Puppet.H), used = [];
    const put = (ctx, img, x, y) => ctx.drawImage(img, Math.round(x) - Puppet.OX, Math.round(y) - Puppet.OY);
    // A one-color copy of a doll, for flashes and afterimages
    function tinted(doll, color, onto) {
      const t = onto ? onto.getContext('2d') : tint;
      t.globalCompositeOperation = 'copy'; t.drawImage(doll.canvas, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = color; t.fillRect(0, 0, Puppet.W, Puppet.H);
      return t.canvas;
    }

    // ---- Effects you can add ----
    function burst(x, y, n, colors, o) {
      const q = Object.assign({ speed: 3, life: 22, grav: 0.08, drag: 0.94, glow: 1, size: 2, dir: 0, spread: TAU, angle: 0 }, o);
      for (let i = 0; i < n; i++) {
        const a = q.angle + rnd(-0.5, 0.5) * q.spread, v = q.speed * rnd(0.25, 1);
        bits.push({ x: x + rnd(-2, 2), y: y + rnd(-2, 2), vx: Math.cos(a) * v + q.dir, vy: Math.sin(a) * v, life: q.life * rnd(0.5, 1.1), color: pick(colors), grav: q.grav, drag: q.drag, glow: q.glow, size: q.size });
      }
    }
    const ring = (x, y, from, to, life, color, flat, w) => rings.push({ x, y, from, to, life, max: life, color, flat: flat || 1, w: w || 2 });
    const line = (x, y, angle, len, life, color, w) => lines.push({ x, y, angle, len, life, max: life, color, w: w || 5 });
    const flash = (x, y, r, color, life) => flashes.push({ x, y, r, color, life, max: life });
    const say = (x, y, text, color, size) => words.push({ x, y, text, color, life: 48, size: size || 40 });
    const jolt = (n) => { shake = Math.max(shake, n); };
    const punch = (n) => { cam.punch = Math.max(cam.punch, n); };
    const dirt = ['#7a4a22', '#a8743c', '#4c2d2c', '#5a8a3c'];
    function ghost(doll, x, y, color, life, strength) {
      ghosts.push({ x, y, life, max: life, strength: strength || 0.6, pic: tinted(doll, color, used.pop() || layer(Puppet.W, Puppet.H)[0]) });
    }
    function crater(x, y, look, big) {
      const n = big ? 2 : 1;
      jolt(8 + n * 6); punch(0.03 * n);
      ring(x, y, 6, 58 + n * 26, 20, look.hot, 0.28, 3); ring(x, y, 2, 40 + n * 20, 26, look.magic, 0.28, 4);
      flash(x, y - 6, 70 + n * 30, look.magic, 12);
      burst(x, y, 22 * n, dirt, { speed: 5.5, angle: -Math.PI / 2, spread: 2.4, grav: 0.24, glow: 0, size: 3, life: 36 });
      burst(x, y, 18 * n, [look.hot, look.magic], { speed: 6, angle: -Math.PI / 2, spread: 2.8, grav: 0.16, life: 26 });
      const rays = [];
      for (let k = 0; k < 7; k++) { const d = (k - 3) / 3; rays.push([[0, 0], [d * rnd(14, 22) * n, rnd(1, 4)], [d * rnd(28, 46) * n, rnd(2, 9)]]); }
      cracks.push({ x, y, rays, life: 70, max: 70, color: look.magic });
    }
    function explosion(o, look) {
      const x = o.x / ONE, y = o.y / ONE, r = o.w;
      const fire = o.tint ? ['#ffffff', look.hot, look.light, look.magic] : o.big ? ['#ffffff', look.hot, look.magic, '#c98a34'] : ['#ffffff', '#ffe08a', '#ff8a3a', look.magic];
      flash(x, y, r * 3.4, fire[2], 14); flash(x, y, r * 1.6, '#ffffff', 6);
      ring(x, y, 4, r * 1.5, 14, fire[1], 1, 4); ring(x, y, 2, r * 1.15, 20, look.magic, 1, 3);
      burst(x, y, 20 + r, fire, { speed: r / 6, size: 3, life: 26, grav: 0.02, drag: 0.9 });
      burst(x, y, 14, ['#2a2036', '#4a3a55'], { speed: r / 12, size: 4, life: 38, grav: -0.03, glow: 0 });
      if (o.up) for (let k = 0; k < 5; k++) line(x + rnd(-14, 14), y - 20, -Math.PI / 2, rnd(50, 110), 14, fire[1], 4);
      jolt(o.big ? 20 : 7); punch(o.big ? 0.06 : 0.015);
    }

    const fumes = (p) => (p.venom ? ['#d8ffb0', '#7ed65a', '#3c9a3a'] : ['#ffe08a', '#ff8a3a', '#e8432a']);

    // ---- The map itself ----
    const wet = (x, y, n) => { burst(x, y, n, ['#d6fad6', '#7fd6be', '#2f8f88'], { speed: 3.4, angle: -Math.PI / 2, spread: 1.8, grav: 0.18, glow: 0, size: 3, life: 26 }); ring(x, y, 4, 26, 14, '#d6fad6', 0.25, 2); };
    // The castle's chandelier hangs behind the fighters.
    function lamp(o, was, t) {
      const y = 98 + Math.round((was.down + (o.down - was.down) * t) / ONE), sway = o.act === 1 ? Math.round(Math.sin(frame * 1.7) * 2) : o.wait > 28 ? Math.round(Math.sin(o.wait * 1.5)) : 0;
      g.fillStyle = INK; g.fillRect(281, -UP, 3, UP + y + 5); g.fillStyle = '#c08a3a';
      for (let k = y + 4; k > -UP; k -= 6) g.fillRect(280, k - 3, 5, 3);
      g.drawImage(art.chandelier, 218 + sway, y);
      if (o.act === 3) return; // the candles went out
      for (const d of [-56, -38, -20, 20, 38, 56]) { const x = 282 + d + sway, f = 1 + 0.18 * Math.sin(frame * 0.21 + d); lit.globalAlpha = 0.9; lit.fillStyle = '#ffb04a'; lit.fillRect(x - 1, y + 45, 3, 3); lit.globalAlpha = 0.16 * f; poly(lit, ngon(x, y + 47, 9, 10, 0), '#ffb04a'); lit.globalAlpha = 1; }
    }
    // The swamp's water is in front of them.
    function water(depth) {
      const level = MAP.ground - depth / ONE, top = [];
      if (depth <= 0) return;
      for (let u = 0; u <= W; u += 6) top.push([u, level + Math.sin(u * 0.045 + frame * 0.05) * 1.8 + Math.sin(u * 0.11 - frame * 0.035) * 1.1]);
      poly(g, [...top, [W, FULL], [0, FULL]], '#267876', 0.46);
      const wave = (down, color, alpha) => { g.globalAlpha = alpha; g.fillStyle = color; for (let u = 0; u < W; u += 2) { const k = u / 6 | 0, [, a] = top[k], b = top[k + 1][1]; g.fillRect(u, Math.round(a + ((b - a) * (u % 6)) / 6) + down, 2, 1); } g.globalAlpha = 1; };
      wave(0, '#d6fad6', 0.95); wave(3, '#6ed6be', 0.6);
      for (let n = 0; n < 12; n++) { const u = ((n * 53 + frame * (0.12 + (n % 3) * 0.06)) % (W + 40)) - 20, v = level + 9 + ((n * 17) % 40); if (v < 296) { g.globalAlpha = 0.28; g.fillStyle = '#beF0c8'; g.fillRect(Math.round(u), Math.round(v), 10 + (n % 4) * 4, 1); } }
      g.globalAlpha = 1;
    }

    // ---- What happened this step ----
    function react(events, s) {
      for (const e of events) {
        const x = e.x / ONE, y = e.y / ONE, who = s.players[e.player], look = lookOf(s, who ? e.player : 0);
        const by = who ? lookOf(s, 1 - e.player) : look; // for hits: the attacker's colors
        const puff = (n, dir) => burst(x, y, n, ['#e8f6c8', '#cfe0b0'], { speed: 1.6, glow: 0, grav: 0.02, life: 16, angle: -Math.PI / 2, spread: 2.6, dir: dir || 0 });
        switch (e.type) {
          case 'jump': puff(8); break;
          case 'land': puff(7); break;
          case 'airjump': actors[e.player].airjump(); ring(x, y, 3, 18, 12, look.hot, 0.35); burst(x, y, 6, [look.light], { speed: 1.6, life: 14 }); break;
          case 'wall': burst(x - e.dir * 12, y - 14, 12, ['#ffe0a0', '#ffffff'], { speed: 2.4, dir: e.dir, life: 14 }); break;
          case 'roll': puff(8, -e.dir); break;
          case 'dash': puff(9, -e.dir * 1.4); line(x - e.dir * 16, y - 13, 0, 74, 9, look.light, 4); line(x - e.dir * 8, y - 5, 0, 52, 7, '#ffffff', 2); break;
          case 'parry': say(x, y - 30, 'Parry!', '#ffffff', 52); ring(x, y, 2, 20, 9, '#ffffff', 1, 2); burst(x, y, 14, ['#ffffff', look.hot, look.light], { speed: 4, life: 14 }); jolt(3); break;
          case 'chill': say(x, y - 44, 'Slowed!', '#dffaff', 48); ring(x, y - 14, 34, 6, 12, '#8fe4ff', 1, 3); burst(x, y - 14, 26, ['#dffaff', '#8fe4ff', '#ffffff'], { speed: 3.6, size: 3, life: 26 }); jolt(4); break;
          case 'root': say(x, y - 58, 'Rooted!', '#c6f08a', 52); ring(x, y, 4, 40, 14, '#c6f08a', 0.3, 3); burst(x, y, 22, dirt, { speed: 4.4, angle: -Math.PI / 2, spread: 2.2, grav: 0.24, glow: 0, size: 3, life: 28 }); jolt(8); break;
          case 'prick': white[e.player] = 2; burst(x, y - 14, 12, ['#ffe9a8', '#7ed65a', '#ffffff'], { speed: 3.4, dir: e.dir * 2, life: 16 }); break;
          case 'heal': say(x, y - 40, 'Yum!', '#a8f08a', 44); burst(x, y - 14, 16, ['#a8f08a', '#e2ffb8', '#ff9ac0'], { speed: 1.8, grav: -0.05, size: 3, life: 30 }); ring(x, y - 14, 26, 6, 14, '#a8f08a', 1, 2); break;
          case 'burn': burst(x, y - 14, 6, fumes(who), { speed: 1.6, grav: -0.06, size: 3, life: 20 }); break;
          case 'trapped': wobble[e.player] = 14; say(x, y - 44, 'Rolled up!', '#e2ffb8', 52); burst(x, y - 14, 34, dirt, { speed: 4.6, glow: 0, size: 4, life: 30 }); ring(x, y - 14, 46, 8, 14, by.hot, 1, 3); jolt(10); punch(0.02); break;
          case 'tumble': white[e.player] = 2; burst(x, y - 14, 7, dirt, { speed: 2.6, glow: 0, size: 3 }); jolt(2); break;
          case 'saved': say(who.x / ONE, who.y / ONE - 46, 'Just a log!', '#f0c8ff', 64); effect({ fx: 'smoke', player: e.player }, x, y, look, s); effect({ fx: 'smoke', player: e.player }, who.x / ONE, who.y / ONE - 16, look, s); ring(who.x / ONE, who.y / ONE - 16, 4, 60, 18, '#ffffff', 1, 3); jolt(9); punch(0.05); break;
          case 'dodge': burst(x, y - 14, 16, ['#a8f0ff'], {}); break;
          case 'block': burst(x, y, e.heavy ? 14 : 7, ['#a8f0ff', '#ffffff'], { speed: 3, dir: e.dir }); ring(x, y, 3, e.heavy ? 26 : 15, 9, '#a8f0ff'); if (e.heavy) jolt(4); break;
          case 'charged': case 'armor': ring(x, y - (e.type === 'charged' ? 14 : 0), 24, 6, 10, '#ffd27a'); burst(x, y - 10, 12, ['#ffd27a', '#ffffff'], {}); if (e.type === 'armor') say(x, y - 24, 'Armor!', '#6fe0b8'); break;
          case 'counter': say(x, y - 30, 'Counter!', '#f0c8ff', 64); ring(x, y, 4, 60, 18, '#ffffff', 1, 3); flash(x, y, 90, '#a24bff', 12); jolt(8); punch(0.05); break;
          case 'absorb': ring(x, y, 34, 8, 12, '#22e08c', 1, 3); burst(x, y, 12, ['#e2ffb8', '#22e08c'], { speed: 2.4 }); break;
          case 'fell': white[e.player] = 2; burst(x, y, 34, ['#ffd873', '#f3a544', '#d9743a', '#b04a36'], { speed: 6, angle: -Math.PI / 2, spread: 1.7, grav: 0.14, glow: 0, size: 4, life: 44 }); line(x, y - 60, -Math.PI / 2, 130, 14, '#ffe9a8', 5); if (e.damage) say(x, y - 70, `-${e.damage}`, '#ffd873', 48); jolt(7); break;
          case 'wade': wet(x, y, 12); break;
          case 'rattle': burst(x, y, 12, ['#ffe08a', '#c08a3a', '#ffffff'], { speed: 3.4, grav: 0.16, life: 22 }); ring(x, y, 4, 30, 10, '#ffe08a', 1, 2); jolt(3 + e.n); break;
          case 'snapped': burst(x, 34, 20, ['#c08a3a', '#ffe08a'], { speed: 3, grav: 0.2, glow: 0, size: 3, life: 30 }); jolt(5); break;
          case 'crashed': ring(x, MAP.ground, 6, 120, 20, '#ffe08a', 0.24, 4); flash(x, MAP.ground - 10, 150, '#ffb04a', 14); burst(x, MAP.ground - 6, 50, ['#ffe08a', '#c08a3a', '#ff9a3a', '#8d95cc'], { speed: 6.4, angle: -Math.PI / 2, spread: 2.8, grav: 0.2, size: 3, life: 40 }); jolt(16); punch(0.04); break;
          case 'splat': ring(x, y - 14, 4, 44, 14, '#ffffff', 1, 3); burst(x, y - 14, 26, ['#ffffff', '#cfd8e8'], { speed: 4 }); jolt(12); punch(0.03); break;
          case 'bounce': ring(x, y, 4, 40, 14, '#ffffff', 0.3, 3); puff(18); jolt(7); break;
          case 'wild': ring(x, y - 16, 4, 64, 18, look.hot, 1, 4); ring(x, y - 16, 4, 44, 24, look.magic, 1, 3); flash(x, y - 16, 80, look.light, 12); say(x, y - 44, 'Wild cancel!', look.hot, 44); ghost(dolls[e.player], x, who.y / ONE, look.light, 22, 0.9); punch(0.03); break;
          case 'super': cut = { kind: who.kind, look, skin: skins[e.player], side: e.player, name: MOVES[e.move].name, life: 64, max: 64 }; flash(x, y - 16, 120, look.magic, 20); ring(x, y - 16, 70, 4, 18, look.hot, 1, 4); jolt(8); break;
          case 'special': said[e.player] = { name: MOVES[e.move].name, life: 60 }; break;
          case 'cooling': denied[e.player] = { slot: e.slot, life: 18 }; break;
          case 'cocoon': wobble[e.player] = 14; ring(x, y - 12, 44, 8, 14, '#ffffff', 1, 3); burst(x, y - 12, 30, ['#ffffff', '#dfe6f4', by.light], { speed: 4 }); jolt(9); break;
          case 'mash': wobble[e.player] = 7; burst(x, y - 12, 5, ['#ffffff', '#dfe6f4'], { speed: 2.6, size: 3, life: 20, glow: 0 }); jolt(1.5); break;
          case 'free': ring(x, y - 12, 6, 46, 14, '#ffffff', 1, 3); burst(x, y - 12, 34, ['#ffffff', '#dfe6f4', '#cfd8e8'], { speed: 4.6, size: 4, life: 34, glow: 0 }); jolt(6); break;
          case 'calm': dog.calm(x, y, look); break;
          case 'empty': if (who.kind === 'wiggles') say(x, y - 40, 'Go fetch!', look.hot); if (who.kind === 'narendra') say(x, y - 34, 'Out of silk!', '#ffb0a8'); break;
          case 'crumble': burst(x, y, 22, e.thing === 'dung' ? dirt : e.thing === 'ice' ? ['#dffaff', '#8fe4ff', '#ffffff'] : [by.light, look.light, '#ffffff'], { speed: 3.2, glow: e.thing === 'dung' ? 0 : 1, size: 3 }); break;
          case 'knock': burst(x, y, 14, ['#ffe9a8', '#ffffff'], { dir: e.dir * 2 }); ring(x, y, 3, 24, 10, '#ffe9a8'); jolt(4); break;
          case 'pickup': burst(x, y, 8, dirt, { speed: 1.6, glow: 0 }); break;
          case 'ko': {
            const down = e.player < 0 ? [0, 1] : [1 - e.player];
            jolt(24); punch(0.1);
            for (const i of down) { const q = s.players[i], u = q.x / ONE, v = q.y / ONE - 16, c = e.player < 0 ? lookOf(s, i) : lookOf(s, e.player); flash(u, v, 200, '#ffffff', 12); flash(u, v, 260, c.magic, 24); ring(u, v, 6, 150, 26, '#ffffff', 1, 6); ring(u, v, 4, 100, 34, c.magic, 1, 5); burst(u, v, 60, ['#ffffff', c.hot, c.magic], { speed: 9, life: 40, size: 3 }); for (const a of [-0.5, 0.35]) { line(u, v, a, 420, 18, c.hot, 9); line(u, v, a, 380, 13, '#ffffff', 4); } }
            break;
          }
          case 'break': say(x, y - 28, 'Guard broken!', '#ffd27a', 52); ring(x, y, 4, 50, 16, '#ffd27a', 1, 4); burst(x, y, 26, ['#a8f0ff', '#ffffff'], { speed: 5, size: 3 }); break;
          case 'throw': say(x, y - 28, 'Thrown!', '#ffd27a'); break;
          case 'stagger': say(x, y - 60, 'Staggered! Go!', '#ffd27a', 72); ring(x, y, 8, 110, 24, '#ffd27a', 1, 5); flash(x, y, 160, '#ffd27a', 16); burst(x, y, 40, ['#ffd27a', '#ffffff'], { speed: 7, size: 3, life: 30 }); jolt(14); punch(0.04); break;
        }
        if (e.type === 'fx') effect(e, x, y, look, s);
        if (e.type === 'hit' && !e.damage) burst(x, y - 14, 18, ['#ff6b4a'], {});
        if (e.damage && e.type !== 'armor') {
          white[e.player] = e.multi ? 1 : 3;
          const way = e.move && MOVES[e.move].push; // which way a basic attack sends them
          const size = e.hard ? 21 : e.multi ? 9 : 14;
          // The spark sits on whoever was hit, so it doesn't hide the attack.
          const from = s.players[1 - e.player], hx = Math.abs(who.x - from.x) < 90 * ONE ? who.x / ONE - (who.x > from.x ? 1 : -1) * FIGHTERS[who.kind].w * 0.3 : x;
          sparks.push({ x: hx + rnd(-3, 3), y: y + rnd(-3, 3), life: e.hard ? 10 : 7, size, turn: rnd(0, 1), color: by.hot });
          burst(hx, y, e.hard ? 26 : e.multi ? 6 : 12, ['#ffffff', by.hot, by.magic], { speed: e.hard ? 6 : 3.6, dir: e.dir * 1.6, life: 18 });
          if (e.hard) { ring(hx, y, 4, 34, 12, by.hot, 1, 3); line(hx, y, way ? Math.atan2(-way[1], way[0] * e.dir) : rnd(-0.5, 0.5), 90, 9, '#ffffff', 4); punch(0.018); }
          if (way && way[1] < 0) { say(x, y - 26, 'Spike!', by.hot, 48); for (const d of [-9, 0, 9]) line(x + d, y + 14, Math.PI / 2, 70, 12, d ? by.magic : '#ffffff', 5); jolt(12); }
          flash(hx, y, size * 1.7, by.magic, 7);
          jolt(e.hard ? 9 : e.multi ? 2 : 4);
          if (e.thing === 'swoop') { line(hx, y, 0, 130, 12, by.magic, 9); line(hx, y, 0, 110, 9, '#ffffff', 3); }
          if (e.combo > 1) combo[1 - e.player] = { n: e.combo, life: 80, pop: 6 };
        }
      }
    }
    function effect(e, x, y, look, s) {
      const me = s.players[e.player], feet = y + FIGHTERS[me.kind].h / 2;
      if (boss && boss.effect(e, x, y, look, me)) return;
      if (own[me.kind] && own[me.kind].effect(e, x, y, look, me)) return;
      switch (e.fx) {
        case 'smoke':
          burst(x, y, 26, ['#2a1846', '#4a2a78', '#7a32d0'], { speed: 2.6, glow: 0, size: 5, grav: -0.03, life: 30, drag: 0.88 });
          burst(x, y, 14, [look.hot, look.magic], { speed: 3.4, life: 18 }); ring(x, y, 4, 30, 12, look.light); break;
        case 'dash': line(x + e.dir * 60, y + 2, 0, 190, 14, look.magic, 9); line(x + e.dir * 60, y + 2, 0, 170, 9, '#ffffff', 3); ring(x, y, 4, 26, 10, look.hot, 1.6); jolt(3); break;
        case 'slash': {
          const a = e.big ? -0.7 * e.dir : (e.n * 1.7) % 3.1;
          line(x, y, a, e.big ? 170 : 110, e.big ? 16 : 12, look.magic, e.big ? 14 : 8); line(x, y, a, e.big ? 150 : 95, e.big ? 11 : 8, '#ffffff', e.big ? 5 : 3);
          burst(x, y, e.big ? 20 : 8, ['#ffffff', look.hot, look.magic], { speed: 5, angle: a, spread: 0.5 });
          // Shadows of him strike from both sides, each with a real attack
          if (e.shadow) for (const d of [-1, 1]) {
            const cutting = Acting.acts[me.kind].moves[pick(['light2', 'light3', 'side', 'heavyside'])];
            dolls[2].draw(me.kind, cutting.keys[3][1], -d, cutting.front, skins[e.player]); ghost(dolls[2], x + Math.cos(a) * 46 * d, y + 16 + Math.sin(a) * 40 * d, look.magic, 12, 0.75);
          }
          jolt(e.big ? 8 : 3); break;
        }
        case 'dust': ring(x, feet, 4, 40, 14, look.hot, 0.3, 3); burst(x, feet, 16, ['#e8f6c8', '#cfe0b0'], { speed: 3, glow: 0, angle: -Math.PI / 2, spread: 3 }); break;
        case 'stance': ring(x, y, 40, 10, 14, look.hot); ring(x, feet, 4, 34, 22, look.light, 0.3); break;
        case 'crater': crater(x, me.ground === 2 || me.ground === 3 ? me.y / ONE : MAP.ground, look, e.big); break;
        case 'cast': burst(x + e.dir * 16, y, e.big ? 26 : 10, [look.hot, look.magic], { speed: e.big ? 6 : 3, angle: e.dir > 0 ? 0 : Math.PI, spread: 1.2 }); ring(x + e.dir * 16, y, 3, e.big ? 34 : 15, 10, look.light); if (e.big) jolt(9); break;
        case 'feathers': burst(x, y, 24, ['#d8f2ff', '#7cb8ff', '#dba066'], { speed: 3.4, size: 3, grav: 0.03, life: 34 }); ring(x, y, 34, 3, 12, look.hot); ring(x, y, 3, 34, 16, look.magic); break;
        case 'woke': ring(x, y, 6, 30, 14, look.hot, 1, 3); burst(x, y, 12, [look.hot, look.magic, '#ffffff'], { speed: 3, life: 20 }); break; // a spell touched a mine
        case 'grow': burst(x, feet - 6, 18, dirt, { speed: 3, glow: 0, size: 3 }); ring(x, feet - 8, 26, 8, 10, look.hot); jolt(3); break;
        case 'kick': ring(x + e.dir * 18, y, 4, 40, 12, look.hot, 1.4, 3); line(x + e.dir * 50, y, 0, 120, 9, '#ffffff', 5); jolt(e.big ? 16 : 8); break;
        case 'geyser': for (let k = 0; k < 6; k++) line(x + e.dir * rnd(4, 26), y - 18, -Math.PI / 2 + rnd(-0.12, 0.12), rnd(70, 130), rnd(9, 16), pick([look.hot, look.magic, '#ffffff']), rnd(3, 7)); crater(x + e.dir * 12, feet, look); break;
        case 'rock': burst(x, MAP.ground, 9, dirt, { speed: 4, angle: -Math.PI / 2, spread: 1.4, grav: 0.24, glow: 0, size: 3, life: 28 }); burst(x, y, 6, [look.hot, look.magic], { speed: 4, angle: -Math.PI / 2, spread: 1 }); jolt(4); break;
        case 'shock': ring(x, y, 6, 74, 18, look.hot, 1, 5); ring(x, y, 6, 58, 24, look.magic, 1, 4); flash(x, y, 130, look.magic, 14); burst(x, y, 34, [look.hot, look.magic, '#ffffff'], { speed: 7 }); jolt(6 + e.size / 14); punch(0.04); break;
        case 'thread': line(x, y - 80, -Math.PI / 2, 170, 14, '#ffffff', 2); burst(x, y, 10, ['#ffffff'], { speed: 2.4 }); break;
        case 'stomp': ring(x, y + 8, 6, 52, 14, look.hot, 0.28, 4); burst(x, y + 6, 22, dirt, { speed: 4.6, angle: -Math.PI / 2, spread: 2.6, grav: 0.24, glow: 0, size: 3, life: 28 }); jolt(7); break;
        case 'heal': say(x, y - 24, 'Yum!', '#a8f08a', 44); burst(x, y, 20, ['#a8f08a', '#ff9ac0', '#ffd878'], { speed: 2.4, grav: -0.04, size: 3, life: 30 }); ring(x, y, 28, 6, 14, '#a8f08a', 1, 2); break;
        case 'snap': say(x, y - 14, 'Ballista broken!', '#ffb0a8', 44); burst(x, y, 26, ['#b87838', '#6e3a28', '#ffcf6a'], { speed: 4.6, glow: 0, size: 3, grav: 0.2, life: 34 }); jolt(6); break;
        case 'thunder': flash(x, MAP.ground, 130, '#ffe98a', 10); ring(x, MAP.ground, 4, 44, 14, '#ffe98a', 0.3, 3); burst(x, MAP.ground - 2, 18, ['#ffffff', '#ffe98a', '#8fb4ff'], { speed: 5, angle: -Math.PI / 2, spread: 2.6, life: 18 }); jolt(7); break;
        case 'charged': ring(x, y, 36, 6, 12, look.hot, 1, 3); flash(x, y, 60, look.magic, 10); break;
        case 'rumble': jolt(6); burst(x, MAP.ground, 6, dirt, { speed: 5, angle: -Math.PI / 2, spread: 2, grav: 0.24, glow: 0, size: 3, life: 30 }); break;
      }
    }

    // ---- Things that move on their own, once per step ----
    function tick(s) {
      frame++;
      s = (stage && stage.step(s)) || s;
      const age = (list) => list.filter((q) => --q.life > 0);
      words = words.filter((w) => { w.y -= 0.35; return --w.life > 0; });
      sparks = age(sparks); rings = age(rings); lines = age(lines); flashes = age(flashes); cracks = age(cracks);
      ghosts = ghosts.filter((q) => --q.life > 0 || (used.push(q.pic), false));
      if (bits.length > 900) bits.splice(0, bits.length - 900);
      bits = bits.filter((b) => { b.x += b.vx; b.y += b.vy; b.vy += b.grav; b.vx *= b.drag; b.vy *= b.drag; return --b.life > 0; });
      combo = combo.map((c) => { if (c && c.pop) c.pop--; return c && --c.life > 0 ? c : null; });
      said = said.map((c) => (c && --c.life > 0 ? c : null));
      white = white.map((v) => Math.max(0, v - 1));
      wobble = wobble.map((v) => Math.max(0, v - 1)); denied = denied.map((q) => (q && --q.life > 0 ? q : null));
      if (shake) shake = shake > 1 ? shake * 0.86 : 0;
      cam.punch *= 0.86;
      if (cut && --cut.life <= 0) cut = null;
      shown = shown.map((v, i) => { const h = healthOf(s.players[i]); return v < h ? h : s.players[i].stun ? v : Math.max(h, v - 0.012); });

      // Supers turn the lights down.
      const star = s.players.find((p) => p.move && MOVES[p.move].isSuper), sky = s.things.find((o) => o.type === 'night'), ball = s.things.find((o) => o.type === 'world');
      if (star) night = lookOf(s, s.players.indexOf(star)).night; else if (sky) night = lookOf(s, sky.maker).night;
      const owl = s.players.findIndex((p) => p.c_dark), pitch = s.phase < 3 && owl >= 0; // Evenfall's Pitch Black
      if (pitch && !star && !sky) night = lookOf(s, owl).night;
      const moon = s.things.find((o) => o.type === 'fullmoon');
      if (moon && !star) night = lookOf(s, moon.maker).night;
      const want = sky ? 0.78 : star ? 0.7 : moon ? 0.42 : pitch ? 0.6 : ball ? 0.45 : stage ? stage.dark : 0;
      if (stage && stage.dark) night = stage.night;
      dark += (want - dark) * 0.12;
      const cue = stage && stage.cam;
      const tz = cue ? cue.z : star ? 1.1 : 1, tx = cue ? cue.x : star ? (s.players[0].x + s.players[1].x) / 2 / ONE : W / 2, ty = cue ? cue.y : star ? star.y / ONE - 30 : first + rows / 2;
      cam.z += (tz - cam.z) * 0.1; cam.x += (tx - cam.x) * 0.1; cam.y += (ty - cam.y) * 0.1;
      cam.low += ((cue ? H + 32 - first - rows : 0) - cam.low) * 0.1; // an intro may look a little further down, because of the bar with the words

      s.players.forEach((p, i) => {
        actors[i].step(p, s);
        rests[i].forEach((r, k) => { const left = p['cool' + k]; if (left > r.was) r.full = left; if (!left && r.was) r.flash = 16; r.was = left; if (r.flash) r.flash--; });
        follow(p, i, s);
      });
      for (const o of s.things) trail(o, s);
    }
    // Each fighter's ongoing effects
    function follow(p, i, s) {
      const x = p.x / ONE, y = p.y / ONE, f = FIGHTERS[p.kind], c = lookOf(s, i), m = p.move ? MOVES[p.move] : null, mid = y - f.h / 2;
      const speed = Math.hypot(p.vx, p.vy) / ONE;
      if (p.roll && s.frame % 3 === 0) ghost(dolls[i], x, y, c.light, 10, 0.4);
      if (p.dash && s.frame % 2) ghost(dolls[i], x, y, c.light, 9, 0.4);
      if (p.burn && s.frame % 3 === 0) burst(x + rnd(-f.w / 2, f.w / 2), y - rnd(0, f.h), 1, fumes(p), { speed: 0.6, grav: -0.08, size: 4, life: 18 });
      if (p.chill && s.frame % 5 === 0) burst(x + rnd(-f.w / 2, f.w / 2), y - rnd(0, f.h), 1, ['#dffaff', '#8fe4ff', '#ffffff'], { speed: 0.3, grav: 0.03, size: 2, life: 22 });
      if (p.flying && s.frame % 3 === 0) burst(x - p.face * 8, y - 16, 2, ['#bff6dc', c.light], { speed: 1.8, angle: Math.PI / 2, spread: 1.2, life: 14, glow: 0 });
      if (p.energy >= ENERGY && s.frame % 5 === 0) bits.push({ x: x + rnd(-14, 14), y: y - rnd(0, 8), vx: 0, vy: -rnd(0.6, 1.4), life: 26, color: pick([c.hot, c.magic]), grav: 0, drag: 1, glow: 1, size: 2 });
      if (p.stun && p.launched && speed > 3 && s.frame % 2 === 0) burst(x, mid, 2, ['#ffffff', '#cfe0ff'], { speed: 0.6, life: 14, glow: 0 });
      if (p.kind === 'wiggles') { if (p.wolf && speed > 2 && s.frame % 3 === 0) ghost(dolls[i], x, y, '#5ab4ff', 12, 0.3); }
      if (boss && i && s.boss) boss.follow(p, x, y, c, m, s);
      if (own[p.kind]) own[p.kind].follow(p, x, y, c, m, s);
      if (!m) return;
      if (!m.special) { if (p.time === timing(p.kind, moveOf(p.kind, p.move), p.quick).start) strike(p, c); return; }
      if (p.hidden) return;
      if (speed > 6 && s.frame % 2) ghost(dolls[i], x, y, c.magic, 12, 0.42);
      switch (m.id) {
        case 'cyclone':
          if (p.time > 5 && p.time < 31) {
            if (p.time % 4 === 0) rings.push({ x, y: y - 4, from: 16, to: 38, life: 14, max: 14, color: pick([c.hot, c.magic, '#9be86a']), flat: 0.28, w: 2 });
            burst(x + rnd(-24, 24), y + rnd(-34, 0), 2, ['#9be86a', '#4fae4a', c.hot], { speed: 2, size: 3, life: 20 });
          } break;
        case 'meteor': case 'crash': if (!p.stage && p.time > 8) { burst(x, mid - 10, 6, m.id === 'meteor' ? ['#ffffff', c.hot, c.magic, '#ff8a3a'] : ['#e2ffb8', c.magic, '#c98a34'], { speed: 2.4, angle: -Math.PI / 2, spread: 1.1, grav: -0.05, size: 4, life: 20 }); } break;
        case 'still': if (p.time < 26 && p.time % 6 === 0) ring(x, mid, 30, 14, 12, c.light); break;
        case 'moon': case 'feathers': case 'rune': case 'nightfall': if (s.frame % 2) burst(x, mid, 2, [c.hot, c.magic, '#dba066'], { speed: 1.8, life: 22, grav: 0.02 }); break;
        case 'ball': if (p.charge > 8 && s.frame % 3 === 0) burst(x - p.face * 14, y - 4, 3, dirt.concat(c.magic), { speed: 2.4, glow: 0, angle: -Math.PI / 2, spread: 2 }); break;
        case 'roller': if (p.time > 7 && p.time < 48) { burst(x, y, 4, dirt, { speed: 3.4, angle: p.face > 0 ? -2.4 : -0.7, spread: 0.9, glow: 0, grav: 0.2, size: 3 }); burst(x, y - 3, 2, [c.hot, c.magic], { speed: 3 }); jolt(2); } break;
        case 'lift': case 'drill':
          if (p.time % 4 === 0) rings.push({ x, y, from: 22, to: 10, life: 12, max: 12, color: pick([c.hot, c.magic]), flat: 0.4, w: 2 });
          burst(x, y, 2, ['#ffffff', c.hot, c.magic], { speed: 3.4, life: 14 }); break;
        case 'ballista': if (p.charge > 8 && s.frame % 2) { const a = rnd(0, TAU), r = 26; bits.push({ x: x + p.face * 10 + Math.cos(a) * r, y: mid + Math.sin(a) * r, vx: -Math.cos(a) * 1.7, vy: -Math.sin(a) * 1.7, life: 14, color: c.hot, grav: 0, drag: 1, glow: 1, size: 2 }); } break;
        case 'royal':
          if (p.time < 27) for (let k = 0; k < 3; k++) { const a = rnd(0, TAU), r = rnd(40, 70); bits.push({ x: x + p.face * 14 + Math.cos(a) * r, y: mid + Math.sin(a) * r, vx: -Math.cos(a) * r / 16, vy: -Math.sin(a) * r / 16, life: 15, color: pick([c.hot, c.magic, '#ffffff']), grav: 0, drag: 1, glow: 1, size: 3 }); }
          else if (p.time < 61) { jolt(7); for (let k = 0; k < 6; k++) bits.push({ x: x + p.face * rnd(14, 420), y: mid + rnd(-18, 18), vx: p.face * rnd(4, 10), vy: rnd(-1, 1), life: 16, color: pick([c.hot, c.magic, '#ffffff']), grav: 0, drag: 0.98, glow: 1, size: 3 }); }
          break;
        case 'hundred': case 'world': if (p.time < 24) burst(x, y, 3, [c.hot, c.magic], { speed: 4, angle: -Math.PI / 2, spread: 1, grav: -0.05 }); break;
      }
    }
    // A clone acts like a fighter who only ever attacks.
    const shadow = (o, s) => ({ ...s.players[o.maker], face: o.face, x: o.x, y: o.y + o.h * ONE, vx: 0, vy: 0, ground: 1, move: o.act, time: o.time, roll: 0, stun: 0, lag: 0, block: 0, charge: 0, cocoon: 0, stage: 0, health: 1, dash: 0, parried: 0, cling: 0, flying: 0, quick: 100 });
    const packShape = (o, s) => ({ ...shadow(o, s), wolf: 99, bare: 0, caught: 0, face: o.vx < 0 ? -1 : 1, vx: o.vx, move: M.zoomies });
    // Online, the fight sometimes goes back a few steps and starts again from a copy, so things are told apart by when and where they began.
    const born = (o, s) => [o.type, o.maker, s.frame - o.age].join();
    function shade(o, s) {
      const key = born(o, s);
      if (!shades.has(key)) { if (shades.size > 30) shades.delete(shades.keys().next().value); shades.set(key, Acting.create()); }
      return shades.get(key);
    }
    function firstSeen(o, s) {
      const at = s.frame - o.age, near = you < 0 ? 0 : 8;
      if (booms.some((b) => b.maker === o.maker && Math.abs(b.at - at) <= near && Math.abs(b.x - o.x) + Math.abs(b.y - o.y) < near * 4 * ONE + 1)) return false;
      booms.push({ maker: o.maker, at, x: o.x, y: o.y });
      if (booms.length > 40) booms.shift();
      return true;
    }
    function trail(o, s) {
      const x = o.x / ONE, y = o.y / ONE, c = lookOf(s, o.maker);
      const dots = (n, colors, more) => burst(x, y, n, colors, Object.assign({ speed: 1, life: 18, grav: 0.01, dir: 0 }, more));
      if (dog.trail(o, x, y, c) || frog.trail(o, x, y) || cat.trail(o, x, y) || fox.trail(o, x, y) || crow.trail(o, x, y)) return;
      switch (o.type) {
        case 'boom': if (firstSeen(o, s)) explosion(o, c); break;
        case 'clone': {
          if (s.frame % 5 === 0) dots(1, [c.dark, c.magic], { speed: 0.8, grav: -0.04 });
          if (s.players[o.maker].c_doll && s.frame % 6 === 0) burst(x + o.face * 5, y - o.h - 2, 2, ['#ffe08a', '#ff8a3a'], { speed: 1, life: 14 }); // a burning fuse
          clones[o.maker].step(shadow(o, s), s); break;
        }
        case 'echo': { shade(o, s).step(shadow(o, s), s); if (s.frame % 4 === 0) dots(1, [c.light, '#ffffff'], { speed: 0.6, grav: -0.03 }); break; }
        case 'pack': shade(o, s).step(packShape(o, s), s); if (s.frame % 2 === 0) dots(1, ['#ffffff', '#8fe4ff', '#5ab4ff'], { speed: 0.8, grav: -0.03 }); break; // Call of the Pack
        case 'ice': if (o.age < 3 || !shades.has(born(o, s))) shade(o, s).step(shadow(o, s), s); if (s.frame % 9 === 0) burst(x + rnd(-o.w, o.w), y + rnd(-o.h, o.h), 1, ['#ffffff', '#dffaff'], { speed: 0.3, grav: 0.02, life: 20 }); break;
        case 'grove': if (o.stuck && o.age < 40 && s.frame % 3 === 0) burst(x + rnd(-10, 10), y + o.h, 2, ['#9be86a', '#4fae4a', ...dirt], { speed: 2, angle: -Math.PI / 2, spread: 1.6, glow: 0 }); break;
        case 'comet': if (o.age < 20 || o.age > 54) dots(6, ['#ffe08a', '#ff8a3a', '#e2ffb8', '#22e08c'], { size: 5, speed: 2, grav: -0.04, life: 24 }); break;
        case 'kunai': if (!o.stuck) dots(1, [c.light], { life: 10 }); else if (o.age % 10 === 0) dots(2, ['#ff8a3a'], {}); break;
        case 'moon': dots(3, [c.hot, c.magic, '#ffffff'], { life: 26 }); if (o.age % 8 === 0) ring(x, y, 4, 15, 14, c.magic); break;
        case 'feather': if (Math.abs(o.vx) + Math.abs(o.vy) > 5 * ONE) { dots(2, [c.hot, c.magic], { speed: 0.4, life: 14 }); } break;
        case 'tornado': for (let k = 0; k < 2; k++) bits.push({ x: x + rnd(-o.w - 1, o.w + 1), y: y + rnd(4 - o.h, o.h - 2), vx: rnd(-2, 2), vy: -rnd(1.4, 3.4), life: 20, color: pick(['#d8f2ff', '#7cb8ff', '#dba066']), grav: 0, drag: 1, glow: 1, size: 2 }); break;
        case 'rune': if (o.age === 30) { ring(x, y, 24, 8, 12, c.hot); } if (o.held || o.vy) dots(2, [c.hot, c.magic], { life: 18 }); if (s.frame % 14 === 0) dots(1, [c.light], { grav: -0.04 }); break;
        case 'beam': if (o.age === 17) { jolt(8); flash(x, MAP.ground, 80, c.magic, 12); ring(x, MAP.ground, 4, 46, 16, c.hot, 0.3, 3); } if (o.age >= 17 && o.age < 26) { burst(x, MAP.ground - 2, 6, ['#ffffff', c.hot, c.magic], { speed: 5, angle: -Math.PI / 2, spread: 2.4 }); } break;
        case 'dung': if (o.hot && o.size === BALL_MAX) dots(4, ['#ffe08a', '#ff8a3a', '#e2ffb8', '#22e08c'], { size: 4, speed: 1.6, grav: -0.06 }); else if (o.hot) dots(1, dirt, { glow: 0 }); break;
        case 'spear': dots(4, ['#ffffff', c.hot, c.magic], { life: 22 }); if (o.age % 3 === 0) ring(x, y, 3, 18, 12, c.hot, 2.2); break;
        case 'bolt': dots(1, [c.hot, c.magic], { life: 12, speed: 0.5 }); break;
        case 'world': dots(5, dirt.concat('#22e08c'), { speed: 5, size: 4, glow: 0, grav: 0.1 }); break;
      }
    }
    // Dust and cracks where a low or heavy attack meets the floor. The attack itself is all in the pose.
    function strike(p, c) {
      const m = moveOf(p.kind, p.move), a = areaOf(p, p.move), x = p.x / ONE, feet = p.y / ONE, reach = (p.face > 0 ? a.x1 : a.x0) - x;
      if (!p.ground || !(m.flat || m.charges)) return;
      burst(x + reach * 0.6, feet, m.charges ? 12 : 7, p.kind === 'defeater' ? dirt : ['#e8f6c8', '#cfe0b0'], { speed: m.charges ? 3.2 : 2.2, glow: 0, angle: -Math.PI / 2, spread: 2.2, grav: 0.14, life: 20 });
      if (p.move === M.HEAVY_DOWN) { crater(x, feet, c); jolt(6); }
    }

    // ---- Drawing the fighters ----
    const healthOf = (p) => p.health / p.maxHealth;
    const clampNum = (v, a, b) => Math.max(a, Math.min(b, v));
    // The path of a sword, claw, horn, wing or leg: a thin ribbon behind it that closes up.
    function ribbons(list, c, a) {
      const runs = new Map();
      for (const q of list) { const id = q.tip + q.run; if (!runs.has(id)) runs.set(id, []); runs.get(id).push(q); }
      for (const run of runs.values()) {
        if (run.length < 3) continue;
        const edge = (size) => run.map((q) => [q.x, q.y]).concat(run.slice().reverse().map((q) => { const w = (q.life / q.max) * size * (q.wide ? 1 : 0.8); return [q.x + (q.bx - q.x) * w, q.y + (q.by - q.y) * w]; }));
        poly(g, edge(0.62), c.magic, 0.7 * a); poly(g, edge(0.26), c.hot, 0.9 * a); poly(lit, edge(0.4), c.magic, 0.25 * a);
      }
    }
    // What Evenfall stands on while she casts: a turning ring of runes.
    function platform(x, y, size, c) {
      const r = 19 * Math.min(1.8, size), a = Math.min(1, size), flat = 0.32, spin = frame * 0.05, at = (th, k) => [x + Math.cos(th) * r * k, y + Math.sin(th) * r * k * flat];
      const loop = (ctx, k, color, w) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(x, y, r * k, r * k * flat, 0, 0, TAU); ctx.stroke(); };
      g.globalAlpha = a * 0.6; g.fillStyle = c.dark; g.beginPath(); g.ellipse(x, y, r, r * flat, 0, 0, TAU); g.fill(); g.globalAlpha = a;
      loop(g, 1, c.magic, 2); loop(g, 0.66, c.magic, 1);
      for (const turn of [spin, spin + Math.PI / 4]) { g.strokeStyle = c.light; g.lineWidth = 1; g.beginPath(); for (let k = 0; k < 4; k++) { const [u, v] = at(turn + (k * Math.PI) / 2, 0.66); if (k) g.lineTo(u, v); else g.moveTo(u, v); } g.closePath(); g.stroke(); }
      g.fillStyle = c.hot;
      for (let k = 0; k < 8; k++) { const [u, v] = at((k * TAU) / 8 - spin * 1.6, 0.84); g.fillRect(Math.round(u), Math.round(v) - (k % 2), 2 - (k % 2), 1 + (k % 2)); }
      g.globalAlpha = 1; lit.globalAlpha = a * 0.28; loop(lit, 1, c.magic, 2);
      // Light rises off it
      for (let k = 0; k < 5; k++) { const [u, v] = at((k * TAU) / 5 + spin * 2, 0.9), h = 3 + ((frame * 0.4 + k * 5) % 9); lit.globalAlpha = a * 0.7 * (1 - h / 13); lit.fillStyle = c.light; lit.fillRect(Math.round(u), Math.round(v - h), 1, 3); }
      lit.globalAlpha = 1;
    }
    // Wrapped in silk. Threads snap as they fight their way out.
    function cocoon(p, i, x, y) {
      const f = FIGHTERS[p.kind], left = Math.min(1, p.cocoon / COCOON), w = f.w / 2 + 6, h = f.h / 2 + 5, X = x + Math.sin(frame * 1.9) * wobble[i] * 0.5, Y = y - f.h / 2 + 1, tilt = Math.sin(frame * 1.3) * wobble[i] * 0.02;
      const at = (u, v) => [X + u * w - v * tilt * h, Y + v * h + u * tilt * w], egg = (k) => ngon(0, 0, k, 14, 0.2).map(([u, v]) => at(u * (1 - Math.max(0, -v) * 0.16), v));
      poly(g, egg(1.06), '#0c1024', 0.5 + left * 0.4); poly(g, egg(1), '#aab4d0', 0.3 + left * 0.55); poly(g, egg(0.9).map(([u, v]) => [u - 1.5, v - 1.5]), '#e6ecfa', 0.25 + left * 0.55);
      const n = 11;
      for (let k = 0; k < n; k++) {
        if (((k * 7) % n) / n > left + 0.12) continue; // this thread has snapped
        const v = -0.86 + (1.72 * k) / (n - 1), half = Math.sqrt(Math.max(0, 1 - v * v)), lean = k % 2 ? 0.2 : -0.2;
        for (const [ctx, color, off] of [[g, '#7c86a8', 1], [g, '#ffffff', 0], [lit, '#ffffff', 0]]) { ctx.globalAlpha = ctx === lit ? 0.3 : 1; ctx.strokeStyle = color; ctx.lineWidth = 1; const a = at(-half, v - lean), b = at(half, v + lean); ctx.beginPath(); ctx.moveTo(a[0], a[1] + off); ctx.quadraticCurveTo(X, Y + v * h + 3 + off, b[0], b[1] + off); ctx.stroke(); ctx.globalAlpha = 1; }
      }
    }
    function rock(ctx, x, y, r, turn) {
      const img = art.boulder, k = (r * 2) / 22;
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(turn); ctx.scale(k, k); ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore();
    }
    // Rolled Up: arms, legs and a head sticking out of the ball.
    function stuckInBall(p, i, s, doll) {
      const owner = s.players[1 - i], o = s.things.find((q) => q.type === 'dung' && q.maker === 1 - i), f = FIGHTERS[p.kind], r = ballSize(BALL_MAX), rolling = owner.move && MOVES[owner.move].id === 'roller' && owner.time > 7 && owner.time < 50;
      const [ox, oy] = where[1 - i], x = o ? o.x / ONE : rolling ? ox : ox - owner.face * (FIGHTERS[owner.kind].w / 2 + r * 0.45), y = o ? o.y / ONE : oy - r, turn = x / r + Math.sin(frame * 1.7) * wobble[i] * 0.04;
      g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(turn); g.drawImage(doll.canvas, -Puppet.OX, -Puppet.OY + Math.round(f.h / 2)); g.restore();
      rock(g, x, y, r * 0.86, turn);
    }
    // A fighter-shaped statue of ice.
    function ice(x, y, w, h, a) {
      const pts = [[-w, -h * 0.2], [-w * 0.7, -h * 0.8], [-w * 0.1, -h], [w * 0.7, -h * 0.84], [w, -h * 0.3], [w * 0.94, h], [-w * 0.94, h]].map(([u, v]) => [x + u, y + v]);
      poly(g, pts, '#5ac4f0', 0.42 * a); outline(g, pts, '#dffaff', 1);
      poly(g, [[x - w * 0.7, y - h * 0.1], [x - w * 0.5, y - h * 0.66], [x - w * 0.2, y - h * 0.8], [x - w * 0.5, y + h * 0.4]], '#ffffff', 0.55 * a);
      poly(lit, pts, '#8fe4ff', 0.12 * a);
    }
    // Rooted: vines that come up around the legs and hold on.
    function roots(x, y, w, grow) {
      for (const [ctx, color, thick, off] of [[g, '#0c1024', 4, 0], [g, '#4c7a34', 2, 0], [g, '#9be86a', 1, -1]]) for (let k = 0; k < 4; k++) {
        const from = x + (k - 1.5) * w * 0.8, d = k < 2 ? 1 : -1, h = (12 + (k % 2) * 6) * grow;
        ctx.strokeStyle = color; ctx.lineWidth = thick; ctx.beginPath(); ctx.moveTo(from - d * 3, y + 1 + off);
        ctx.quadraticCurveTo(from - d * 5, y - h * 0.7 + off, from + d * w * 0.5 * grow, y - h + off); ctx.quadraticCurveTo(from + d * w * 0.9, y - h * 1.1 + off, from + d * w * 0.8, y - h * 0.6 + off); ctx.stroke();
      }
    }
    const lifts = [0, 0]; // how far above their feet each one is drawn
    function fighter(p, i, x, y, t, s) {
      const f = FIGHTERS[p.kind], c = lookOf(s, i), m = p.move ? MOVES[p.move] : null, id = m && m.id, mid = y - f.h / 2, doll = dolls[i];
      const { v, front } = actors[i].pose(p, t), at = Puppet.rigs[p.kind].slot, r = ballSize(p.ball), carries = p.kind === 'defeater' && p.ball;
      const rides = carries && ((id === 'roller' && p.time > 7 && p.time < 50) || (id === 'crash' && !p.stage && p.time > 7)), holds = carries && !rides && !p.stun && ((id === 'ball' && p.time < 8) || (id === 'crash' && !p.stage));
      if (rides) v[at.up] += r * 2 - 2;
      if (p.squash) { v[at.wide] *= p.squash[0]; v[at.tall] *= p.squash[1]; }
      lifts[i] = v[at.up];
      const solved = doll.draw(p.kind, v, p.face, front, skins[i]);
      if (p.kind === 'wiggles') dog.under(p, x, y, c);
      if (p.hidden) { if (p.kind === 'crow') own.crow.flock(p, x, y); return; } // his birds are all there is of him
      if (p.trapped) { lifts[i] = 0; stuckInBall(p, i, s, doll); return; }
      // A thread holds her to the wall while she attacks from it.
      if (p.cling && m) strand(x, mid, x + p.wall * (f.w / 2 + 4), mid - 10, '#ffffff', 1);
      ribbons(actors[i].trails, c, 1);
      if (v[at.disc] > 0.05) platform(x, y - v[at.up] + 3, v[at.disc], c);
      if (carries && !holds) {
        if (rides) rock(g, x, y - r, r, id === 'roller' ? x / r : frame * 0.2 * p.face);
        else if (id === 'geyser' && p.time < 8) rock(g, x + p.face * 14, y - r, r, 0);
        else if (!p.roll) rock(g, x - p.face * (f.w / 2 + r * 0.45), y - r, r, x / r);
      }
      // A bright edge in the player's color when the super is ready
      if (p.energy >= ENERGY && (!p.roll || !isSafe(p))) { g.globalAlpha = 0.9; const e = tinted(doll, i ? '#ffd27a' : '#ffffff'); for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1]]) put(g, e, x + dx, y + dy); g.globalAlpha = 1; }
      // Rolling through attacks and shrugging them off show as a colored edge, so the body stays easy to see.
      const tough = m && within(m.armor, p.time) && !p.stage, edge = isSafe(p) ? c.hot : tough ? '#22e08c' : null;
      if (edge) { const e = tinted(doll, edge); for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) put(g, e, x + dx, y + dy); }
      if (!p.cocoon && !p.wrapped) Skins.drawMotes(g, p.kind, skins[i], frame, x, y - v[at.up]);
      put(g, doll.canvas, x, y);
      if (doll.glows) { lit.globalAlpha = 0.75; put(lit, doll.glow, x, y); lit.globalAlpha = 1; }
      if (holds) { const [u, w] = Puppet.tip(p.kind, solved, 'claw'); rock(g, x + u, Math.min(y - r, y + w - (id === 'crash' ? r : 0)), r, 0); }
      if (p.kind === 'bogwick' || p.kind === 'tribbles' || p.kind === 'crow') {
        const [u, w] = Puppet.tip(p.kind, solved, { bogwick: 'mouth', tribbles: 'hatTip', crow: 'hat' }[p.kind]), basic = m && m.box ? Object.assign(timing(p.kind, moveOf(p.kind, p.move), p.quick), { far: Math.abs((p.face > 0 ? areaOf(p, p.move).x1 : areaOf(p, p.move).x0) - p.x / ONE) }) : null;
        own[p.kind].over(p, x, y, [x + u, y + w], s, basic);
      }
      if (p.cocoon || p.wrapped) cocoon(p.wrapped ? { ...p, cocoon: COCOON } : p, i, x, y);
      if (p.chill) { // frost on their feet, and a cold shine
        const a = Math.min(1, p.chill / 20);
        for (let k = -2; k <= 2; k++) { const u = x + k * (f.w / 5), tall = 7 - Math.abs(k) + (k & 1) * 3; poly(g, [[u - 3, y + 1], [u + k, y - tall], [u + 3, y + 1]], '#5ac4f0', 0.8 * a); poly(g, [[u - 2, y + 1], [u + k, y - tall + 1], [u, y + 1]], '#dffaff', 0.9 * a); }
        lit.globalAlpha = 0.16 * a; put(lit, tinted(doll, '#8fe4ff'), x, y); lit.globalAlpha = 1;
      }
      if (p.rooted) roots(x, y, f.w / 2 + 3, Math.min(1, (ROOT - p.rooted) / 5, p.rooted / 5));
      if (white[i]) put(g, tinted(doll, '#ffffff'), x, y);
      const shine = (color, a) => { lit.globalAlpha = a; put(lit, tinted(doll, color), x, y); lit.globalAlpha = 1; };
      if (isSafe(p)) shine(c.light, 0.12);
      else if (p.mercy % 6 > 2 && !p.parried) shine('#ffffff', 0.35);
      if (m && p.charge && !m.special) shine(isCharged(p) ? '#ffd27a' : c.magic, 0.15 + 0.35 * Math.min(1, p.charge / CHARGE));
      if (tough) shine('#22e08c', 0.07 + 0.04 * Math.sin(frame));
      if (m && m.isSuper && p.time < 26) shine(c.hot, 0.12 + 0.12 * Math.sin(frame * 0.8));

      if (p.block) {
        // One piece of shield for each heavy it can still take
        const sx = x + p.face * (f.w / 2 + 6), color = p.lag ? '#ffffff' : p.guard === 1 ? '#ff8a5a' : '#6fd0ff';
        for (let k = 0; k < p.guard; k++) {
          const top = y - f.h - 3 + ((f.h + 6) / p.guardMax) * (p.guardMax - 1 - k), hh = (f.h + 6) / p.guardMax - 2, d = p.face * 4;
          poly(lit, [[sx, top], [sx + d, top + 1], [sx + d, top + hh - 1], [sx, top + hh], [sx - d * 0.6, top + hh / 2]], color, 0.85);
        }
      }
      if (!m || !m.special) return;
      if (m.id === 'shell') {
        const on = within(m.absorb, p.time), r = 25 + Math.sin(frame * 0.5), pts = hexagon(x, mid, r, 0.52);
        if (on) { poly(lit, pts, '#0f6b58', 0.5 + Math.min(0.4, p.stored / 300)); outline(lit, pts, '#e2ffb8', 2); outline(lit, hexagon(x, mid, r * 0.62, 0), '#22e08c', 1); }
      }
      if (m.id === 'still' && within(m.counter, p.time)) { outline(lit, hexagon(x, mid, 26, frame * 0.05), c.light, 1); lit.globalAlpha = 0.5; lit.fillStyle = c.hot; lit.fillRect(Math.round(x) - 22, Math.round(mid), 44, 1); lit.globalAlpha = 1; }
      if (m.id === 'ballista' && !p.stage && p.charge > 6) {
        const [ax, ay] = AIM[p.aim], big = p.charge >= 30;
        for (let k = 26; k < 300; k += big ? 5 : 9) { lit.fillStyle = big ? c.hot : c.magic; lit.globalAlpha = Math.max(0, 1 - k / 300); lit.fillRect(Math.round(x + p.face * ax / 256 * k), Math.round(mid - 3 + ay / 256 * k), 3, 1); }
        lit.globalAlpha = 1;
      }
      if (m.id === 'line' && p.stage < 3) {
        const h = s.things.find((o) => o.type === 'hook' && o.maker === i), foe = s.players[1 - i];
        const to = p.stage === 1 ? [foe.x / ONE, foe.y / ONE - 14] : p.stage === 2 ? [p.tx / ONE, p.ty / ONE] : h ? [h.x / ONE, h.y / ONE] : null;
        if (to) { const [u, w] = Puppet.tip(p.kind, solved, 'mount'); strand(x + u, y + w, to[0], to[1], '#ffffff', 2); }
      }
      if (m.id === 'lift' && p.time > 4 && p.time < 26) strand(x, mid - 22, x + p.face * 10, 0, '#ffffff', 1);
      if (m.id === 'royal') {
        const from = x + p.face * 22, dir = p.face, end = dir > 0 ? W : 0;
        if (p.time < 27) { lit.fillStyle = c.magic; lit.globalAlpha = 0.6; lit.fillRect(Math.min(from, end), Math.round(mid), Math.abs(end - from), 1); lit.globalAlpha = 1; ball2(from, mid, p.time * 0.35, c.hot); } else if (p.time < 64) {
          const w = p.time < 57 ? 13 + Math.sin(frame * 1.7) * 3 : Math.max(1, 26 - (p.time - 57) * 4), X = Math.min(from, end), L = Math.abs(end - from);
          for (const [k, color, a] of [[1.5, c.dark, 0.9], [1.15, c.magic, 0.9], [0.62, c.hot, 1], [0.28, '#ffffff', 1]]) { lit.globalAlpha = a; lit.fillStyle = color; lit.fillRect(X, Math.round(mid - w * k), L, Math.round(w * k * 2)); }
          lit.globalAlpha = 1; ball2(from + dir * 6, mid, w * 1.15, c.hot); ball2(from + dir * 6, mid, w * 0.7, '#ffffff');
        }
      }
    }
    // ---- Shapes ----
    function poly(ctx, pts, color, a) { const was = ctx.globalAlpha; ctx.globalAlpha = was * (a === undefined ? 1 : a); ctx.fillStyle = color; ctx.beginPath(); pts.forEach(([u, v], k) => (k ? ctx.lineTo(u, v) : ctx.moveTo(u, v))); ctx.closePath(); ctx.fill(); ctx.globalAlpha = was; }
    function outline(ctx, pts, color, w) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([u, v], k) => (k ? ctx.lineTo(u, v) : ctx.moveTo(u, v))); ctx.closePath(); ctx.stroke(); }
    const hexagon = (x, y, r, a) => Array.from({ length: 6 }, (_, k) => [x + Math.cos(a + (k * TAU) / 6) * r, y + Math.sin(a + (k * TAU) / 6) * r]);
    const ngon = (x, y, r, n, a) => Array.from({ length: n }, (_, k) => [x + Math.cos(a + (k * TAU) / n) * r, y + Math.sin(a + (k * TAU) / n) * r]);
    const ball2 = (x, y, r, color) => poly(lit, ngon(x, y, r, 10, 0), color);
    // Everything only Mr. Wiggles, Bogwick or Tribbles draws is in wiggles-art.js, bogwick-art.js and tribbles-art.js.
    const kit = { g, lit, burst, ring, line, flash, say, jolt, punch, poly, outline, ngon, ball2, crater, pick, rnd, skinOf: (i) => skins[i], add: (b) => bits.push(b), now: () => frame };
    const dog = WigglesArt.create(kit), frog = BogwickArt.create(kit), cat = TribblesArt.create(kit), fox = FoxArt.create(kit), crow = CrowArt.create(kit), own = { wiggles: dog, bogwick: frog, tribbles: cat, fox, crow }, boss = BossArt ? BossArt.create({ ...kit, paw: cat.paw }) : null;
    if (Showtime) stage = Showtime.create({ ...kit, rock, strand, paw: cat.paw, foxArt: fox, crowArt: crow, lookOf, boss });
    function strand(x0, y0, x1, y1, color, w) {
      lit.strokeStyle = color; lit.lineWidth = w; lit.beginPath(); lit.moveTo(x0, y0);
      const n = 7; for (let k = 1; k <= n; k++) lit.lineTo(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n + (k < n ? Math.sin(frame * 0.9 + k * 2) * 1.6 : 0));
      lit.stroke();
    }
    function thing(o, x, y, s) {
      const X = Math.round(x), Y = Math.round(y), me = s.players[o.maker], c = lookOf(s, o.maker), left = o.life - o.age;
      if (boss && boss.thing(o, x, y, c)) return;
      if (dog.thing(o, x, y, c, me, left) || frog.thing(o, x, y, c, me, left) || cat.thing(o, x, y, c, me, left) || fox.thing(o, x, y, c, me, left) || crow.thing(o, x, y, c, me, left)) return;
      switch (o.type) {
        case 'clone': {
          const { v, front } = clones[o.maker].pose(shadow(o, s), 1), doll = dolls[2], a = left < 90 && frame % 8 < 4 ? 0.35 : 0.9;
          ribbons(clones[o.maker].trails, c, 0.7);
          doll.draw(me.kind, v, o.face, front, skins[o.maker]);
          g.globalAlpha = a; put(g, tinted(doll, '#2a1050'), x, y + o.h); g.globalAlpha = 1;
          lit.globalAlpha = 0.16 + 0.06 * Math.sin(frame * 0.2); put(lit, tinted(doll, c.magic), x, y + o.h); lit.globalAlpha = 1; break;
        }
        case 'echo': case 'ice': case 'pack': {
          const actor = shades.get(born(o, s)), frost = o.type === 'ice', doll = dolls[2], feet = y + o.h;
          if (!actor) break;
          const { v, front } = actor.pose(o.type === 'pack' ? packShape(o, s) : shadow(o, s), 1), a = Math.min(1, o.age / 6) * Math.min(1, left / 10);
          ribbons(actor.trails, c, 0.6); doll.draw(me.kind, v, o.face, front, skins[o.maker]);
          if (frost) { g.globalAlpha = 0.95; put(g, tinted(doll, '#4a9cd8'), x, feet); g.globalAlpha = 0.5; put(g, doll.canvas, x, feet); g.globalAlpha = 1; ice(x, y, o.w + 6, o.h + 4, left < 24 && frame % 6 < 3 ? 0.4 : 1); break; }
          if (o.type === 'pack') { g.globalAlpha = 0.6 * a; put(g, tinted(doll, '#2a4a9c'), x, feet); g.globalAlpha = 0.4 * a; put(g, doll.canvas, x, feet); g.globalAlpha = 1; lit.globalAlpha = 0.34 * a; put(lit, tinted(doll, '#8fe4ff'), x, feet); lit.globalAlpha = 1; break; }
          g.globalAlpha = 0.55 * a; put(g, tinted(doll, c.dark), x, feet); g.globalAlpha = 0.45 * a; put(g, doll.canvas, x, feet); g.globalAlpha = 1;
          lit.globalAlpha = 0.22 * a; put(lit, tinted(doll, c.light), x, feet); lit.globalAlpha = 1; break;
        }
        case 'thunder': {
          if (o.age < 13) { lit.globalAlpha = 0.25 + 0.4 * (frame % 2); lit.fillStyle = '#8fb4ff'; lit.fillRect(X, 26, 1, MAP.ground - 26); lit.globalAlpha = 1; break; }
          const pts = [[x, 14]]; for (let k = 1; k < 9; k++) pts.push([x + (k % 2 ? 1 : -1) * rnd(3, 10), 14 + k * 24]); pts.push([x, MAP.ground]);
          const a = Math.max(0, 1 - (o.age - 16) / 12); lit.lineJoin = 'miter';
          for (const [w, color] of [[8, '#3f5cc8'], [5, '#ffe98a'], [2, '#ffffff']]) { lit.globalAlpha = a; lit.strokeStyle = color; lit.lineWidth = w; lit.beginPath(); pts.forEach(([u, v], k) => (k ? lit.lineTo(u, v) : lit.moveTo(u, v))); lit.stroke(); }
          lit.globalAlpha = 1; break;
        }
        case 'grove': {
          const up = Math.min(1, o.age / 16) * Math.min(1, left / 12), base = y + o.h, sway = Math.sin(frame * 0.07) + (o.wait > 56 ? Math.sin(frame) * 3 : 0);
          [[-8, 30], [1, 40], [9, 33]].forEach(([u, tall], n) => {
            const h = tall * up, X0 = Math.round(x + u);
            for (let k = 0; k < h; k += 1) { const off = Math.round(sway * (k / 30) ** 2 * (n + 1) * 0.6), node = k % 9 === 8; g.fillStyle = '#12132a'; g.fillRect(X0 + off - 1, Math.round(base - k), 6, 1); g.fillStyle = node ? '#2c6a34' : '#4fae4a'; g.fillRect(X0 + off, Math.round(base - k), 4, 1); if (!node) { g.fillStyle = '#9be86a'; g.fillRect(X0 + off, Math.round(base - k), 1, 1); } }
            const tx = X0 + sway * (n + 1) * 0.6, ty = base - h; if (up > 0.7) { poly(g, [[tx + 2, ty + 6], [tx + 12, ty - 1], [tx + 5, ty + 10]], '#b6f07a'); poly(g, [[tx + 2, ty + 14], [tx - 8, ty + 8], [tx, ty + 18]], '#7ed65a'); }
          });
          break;
        }
        case 'bramble': {
          const up = Math.min(1, o.age / 8) * Math.min(1, left / 12), base = y + o.h;
          for (const [color, thick, off] of [['#0c1024', 4, 0], ['#4c7a34', 2, 0], ['#7ed65a', 1, -1]]) { g.strokeStyle = color; g.lineWidth = thick; g.beginPath(); for (const [u, w] of [[-15, 16], [-4, 18], [3, 13]]) { g.moveTo(x + u, base + 1 + off); g.quadraticCurveTo(x + u + w * 0.5, base - 18 * up + off, x + u + w, base + 1 + off); } g.stroke(); }
          for (const [u, v, d] of [[-12, 5, -1], [-6, 9, 1], [1, 5, -1], [6, 9, 1], [12, 5, 1]]) poly(g, [[x + u - 1, base - v * up], [x + u + 2, base - v * up], [x + u + d * 3, base - v * up - 4]], '#ffe9a8');
          break;
        }
        case 'crescent': {
          const d = o.vx < 0 ? -1 : 1, h = o.h + 2, bow = (k, w) => { const pts = []; for (let n = 0; n <= 8; n++) { const v = -1 + n / 4; pts.push([x + d * (k + (1 - v * v) * w), y + v * h]); } return pts; };
          poly(lit, bow(-6, 16).concat(bow(-6, 4).reverse()), c.magic, 0.9); poly(lit, bow(-3, 12).concat(bow(-3, 6).reverse()), c.hot, 0.95); poly(g, bow(-6, 15).concat(bow(-6, 9).reverse()), '#ffffff', 0.85); break;
        }
        case 'flower': {
          const up = Math.min(1, o.age / 16), base = y + o.h, sway = Math.sin(frame * 0.06 + o.x) * 1.4, X0 = x + sway, Y0 = base - 15 * up;
          if (left < 90 && frame % 10 < 4) break;
          g.strokeStyle = '#0c1024'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, base); g.lineTo(X0, Y0); g.stroke(); g.strokeStyle = '#4fae4a'; g.lineWidth = 1; g.stroke();
          poly(g, [[x, base - 4], [x + 7, base - 9 * up], [x + 2, base - 2]], '#7ed65a'); poly(g, ngon(X0, Y0, 6.4 * up, 5, frame * 0.01), '#0c1024');
          for (let k = 0; k < 5; k++) { const a = (k * TAU) / 5 + frame * 0.01; poly(g, ngon(X0 + Math.cos(a) * 3.4 * up, Y0 + Math.sin(a) * 3.4 * up, 2.4 * up, 6, 0), k % 2 ? '#ff9ac0' : '#ffc4d8'); }
          poly(g, ngon(X0, Y0, 2 * up, 6, 0), '#ffd878'); if (o.age > 24) { lit.globalAlpha = 0.2 + 0.1 * Math.sin(frame * 0.1); ball2(X0, Y0, 8, '#ff9ac0'); lit.globalAlpha = 1; } break;
        }
        case 'quill': poly(g, [[x, y - 8], [x + 3, y - 3], [x + 1, y + 7], [x, y + 9], [x - 3, y - 2]], '#12132a'); poly(g, [[x, y - 7], [x + 2, y - 3], [x, y + 7], [x - 2, y - 2]], '#e0a468'); poly(lit, [[x - 1, y + 1], [x + 1, y + 1], [x, y + 9]], c.hot, 0.8); break;
        case 'spider': {
          const d = o.vx < 0 ? -1 : 1, hop = o.vy < 0;
          for (let k = 0; k < 6; k++) { const side = k < 3 ? -1 : 1, n = k % 3, step = hop ? 0 : Math.sin(frame * 0.7 + k * 2.1) * 1.6; g.strokeStyle = '#4a1030'; g.lineWidth = 1; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + side * (4 + n), Y - 4 + n + (hop ? 3 : 0)); g.lineTo(X + side * (5 + n * 1.6) + step, Y + 4); g.stroke(); }
          poly(g, ngon(x, y - 1, 4.4, 8, 0.3), '#12132a'); poly(g, ngon(x, y - 1, 3.4, 8, 0.3), '#ab2744'); g.fillStyle = '#f0585c'; g.fillRect(X - 1, Y - 4, 2, 1); g.fillStyle = '#ffe09a'; g.fillRect(X + d, Y - 1, 1, 1); g.fillRect(X + d * 3, Y - 1, 1, 1); break;
        }
        case 'comet': {
          if (o.age >= 20 && o.age < 200) { // where it will land
            const hot = o.age > 44 ? frame % 4 < 2 : frame % 10 < 6, r = 30 - Math.min(14, (o.age - 20) * 0.45);
            if (hot) { lit.strokeStyle = '#ff8a3a'; lit.lineWidth = 2; lit.beginPath(); lit.ellipse(x, MAP.ground, r, r * 0.26, 0, 0, TAU); lit.stroke(); poly(lit, [[x - 5, MAP.ground - 22], [x + 5, MAP.ground - 22], [x, MAP.ground - 12]], '#ff8a3a'); }
          }
          if (y < -20) break;
          if (o.vy > 0) { poly(lit, [[x - 13, y], [x - 4, y - 74], [x, y - 40], [x + 6, y - 90], [x + 13, y]], '#ff8a3a', 0.8); poly(lit, [[x - 8, y], [x, y - 50], [x + 8, y]], '#ffe08a', 0.9); }
          rock(g, x, y, o.w, frame * 0.3); break;
        }
        case 'log': g.save(); g.translate(X, Y); g.rotate(o.age * 0.08); g.fillStyle = '#12132a'; g.fillRect(-7, -15, 14, 30); g.fillStyle = '#7fae4a'; g.fillRect(-6, -14, 12, 28); g.fillStyle = '#b6dc72'; g.fillRect(-6, -14, 4, 28); g.fillStyle = '#4c7a34'; for (const v of [-6, 4]) g.fillRect(-6, v, 12, 2); g.restore(); break;
        case 'kunai': {
          const a = o.stuck ? 0.9 : Math.atan2(o.vy, o.vx), hot = o.stuck && frame % (left < 40 ? 6 : 14) < (left < 40 ? 3 : 5);
          g.save(); g.translate(X, Y); g.rotate(a); poly(g, [[-9, -2], [2, -4], [10, 0], [2, 4], [-9, 2]], '#12132a'); poly(g, [[-2, -2.5], [8, 0], [-2, 2.5]], '#dfe8ff'); g.fillStyle = '#ffe9a8'; g.fillRect(-8, -3, 5, 7); g.fillStyle = '#c23a2a'; g.fillRect(-7, -1, 3, 3); g.restore();
          if (hot) { lit.fillStyle = '#ff6a2a'; lit.fillRect(X - 4, Y - 4, 8, 8); } break;
        }
        case 'moon':
          ball2(x, y, 11 + Math.sin(frame * 0.5), c.magic); ball2(x, y, 8, c.hot);
          poly(g, ngon(x, y, 8, 10, 0), '#d8f2ff'); poly(g, ngon(x + 3, y - 2, 6, 9, 0), '#3f8cff'); outline(lit, ngon(x, y, 15, 4, frame * 0.12), c.light, 1); if (o.steer) outline(lit, ngon(x, y, 19, 4, -frame * 0.09), c.hot, 1); break;
        case 'feather': {
          const foe = s.players[1 - o.maker], still = Math.abs(o.vx) + Math.abs(o.vy) < ONE, a = still ? Math.atan2(foe.y - 14 * ONE - o.y, foe.x - o.x) : Math.atan2(o.vy, o.vx);
          const at = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, y + Math.sin(a) * u + Math.cos(a) * v];
          poly(g, [at(-9, 0), at(-2, -4), at(10, 0), at(-2, 4)], '#162e78'); poly(lit, [at(-8, 0), at(-1, -3), at(10, 0), at(-1, 3)], still ? c.light : c.hot); poly(lit, [at(-7, 0), at(8, -0.8), at(8, 0.8)], '#ffffff'); break;
        }
        case 'tornado': {
          const grow = Math.min(1, o.age / 10) * Math.min(1, left / 14);
          for (let k = 0; k < 9; k++) {
            const u = k / 8, r = (6 + u * 16) * grow * o.w / 15, yy = y + (o.h - 2) * (1 - 2 * u), off = Math.sin(frame * 0.35 + k * 0.8) * 4;
            lit.globalAlpha = 0.85 - u * 0.3; lit.strokeStyle = k % 3 === frame % 3 ? '#ffffff' : k % 2 ? c.light : c.magic; lit.lineWidth = 3;
            lit.beginPath(); lit.ellipse(x + off, yy, r, r * 0.3, 0, frame * 0.5 + k, frame * 0.5 + k + 4.2); lit.stroke();
          }
          lit.globalAlpha = 1; break;
        }
        case 'rune': {
          const on = o.age >= 30, r = on ? 11 : (11 * o.age) / 30, col = on ? c.light : c.dark;
          // In Pitch Black a mine is only a glint now and then.
          if (me.c_dark && o.age > 40) { if ((o.age + (X % 7) * 19) % 150 < 7) { lit.fillStyle = c.light; lit.fillRect(X - 2, Y, 5, 1); lit.fillRect(X, Y - 2, 1, 5); } break; }
          if (on && me.c_store) { const spell = ['#dba066', '#d8f2ff', '#ffffff'][me.c_store - 1]; for (let k = 0; k < 3; k++) { const a = frame * 0.09 + (k * TAU) / 3; lit.fillStyle = spell; lit.fillRect(Math.round(x + Math.cos(a) * 15) - 1, Math.round(y + Math.sin(a) * 15) - 1, 3, 3); } }
          outline(lit, ngon(x, y, r, 4, frame * 0.04), col, 2); outline(lit, ngon(x, y, r, 4, -frame * 0.04), col, 1);
          if (on) { ball2(x, y, 3 + Math.sin(frame * 0.15), c.hot); lit.fillStyle = c.light; lit.fillRect(X, Y - 6, 1, 12); lit.fillRect(X - 6, Y, 12, 1); } break;
        }
        case 'night': {
          const a = Math.min(1, o.age / 16) * Math.min(1, left / 20); lit.globalAlpha = a;
          ball2(x, y, 40, '#1c3f90'); ball2(x, y, 34, '#8fc4ff'); ball2(x, y, 31, '#e8f6ff'); lit.globalAlpha = a * 0.5;
          for (const [u, v, r] of [[-10, -8, 6], [8, 6, 8], [12, -14, 4]]) poly(g, ngon(x + u, y + v, r, 8, 0), '#7a9cd8');
          lit.globalAlpha = a; outline(lit, ngon(x, y, 48, 8, frame * 0.02), c.light, 1); outline(lit, ngon(x, y, 54, 4, -frame * 0.03), c.magic, 1); lit.globalAlpha = 1; break;
        }
        case 'beam': {
          const w = o.age < 17 ? 1 : Math.max(0, 11 - Math.max(0, o.age - 22) * 1.6);
          if (o.age < 17) { lit.globalAlpha = 0.35 + 0.4 * (frame % 2); lit.fillStyle = c.light; lit.fillRect(X, 30, 1, MAP.ground - 30); outline(lit, [[x - 14, MAP.ground - 1], [x, MAP.ground - 5], [x + 14, MAP.ground - 1], [x, MAP.ground + 3]], c.light, 1); lit.globalAlpha = 1; } else for (const [k, col] of [[1.5, '#1c3f90'], [1, c.magic], [0.66, c.hot], [0.35, '#ffffff']]) { lit.fillStyle = col; lit.fillRect(Math.round(x - w * k), 0, Math.round(w * k * 2), MAP.ground); }
          break;
        }
        case 'dung': if (s.players[1 - o.maker].trapped) break; rock(g, x, y, o.w, x / o.w); if (o.hot) { lit.globalAlpha = o.size === BALL_MAX ? 0.45 : 0.2; ball2(x, y, o.w + 1, o.size === BALL_MAX ? '#ff7a2a' : '#0f6b58'); lit.globalAlpha = 1; } break;
        case 'world': rock(g, x, y, o.w, x / o.w); outline(lit, ngon(x, y, o.w + 2, 12, x / o.w), c.magic, 2); lit.globalAlpha = 0.18; ball2(x, y, o.w, c.magic); lit.globalAlpha = 1; break;
        case 'pillar': {
          if (o.h < 1) break;
          const base = (o.base || o.y) / ONE, top = base - o.h * 2, lean = o.side * 6;
          poly(g, [[x - 12, base + 1], [x - 7 + lean * 0.5, top + o.h], [x + lean, top - 2], [x + 8 + lean * 0.4, top + o.h * 0.8], [x + 12, base + 1]], '#0c1024');
          poly(g, [[x - 10, base], [x - 5 + lean * 0.5, top + o.h], [x + lean, top + 2], [x + 1, base]], '#8a5a3c'); poly(g, [[x + 1, base], [x + lean, top + 2], [x + 6 + lean * 0.4, top + o.h * 0.9], [x + 10, base]], '#4c2d2c');
          lit.strokeStyle = c.magic; lit.lineWidth = 1; lit.beginPath(); lit.moveTo(x - 3, base); lit.lineTo(x + 2, base - o.h * 0.6); lit.lineTo(x - 1 + lean * 0.5, base - o.h * 1.1); lit.lineTo(x + lean, top + 5); lit.stroke(); break;
        }
        case 'shock': { const r = 10 + o.age * 6; outline(lit, hexagon(x, y, r, 0.52), c.hot, 3); outline(lit, hexagon(x, y, r * 0.75, 0), c.magic, 2); break; }
        case 'bolt': case 'spear': {
          const a = Math.atan2(o.vy, o.vx), n = o.type === 'spear' ? 2 : o.small ? 0.8 : 1, at = (u, v) => [x + (Math.cos(a) * u - Math.sin(a) * v) * n, y + (Math.sin(a) * u + Math.cos(a) * v) * n];
          poly(g, [at(-10, -2), at(6, -2), at(6, 2), at(-10, 2)], '#4a1030'); poly(lit, [at(-22, 0), at(4, -2), at(4, 2)], c.magic); poly(lit, [at(-12, 0), at(4, -1), at(4, 1)], c.hot); poly(g, [at(4, -4), at(12, 0), at(4, 4)], '#ffffff'); poly(lit, [at(4, -4), at(12, 0), at(4, 4)], c.hot, 0.6); break;
        }
        case 'hook': poly(lit, ngon(x, y, 5, 5, frame * 0.4), '#ffffff'); break;
        case 'web': {
          // Royal Loom: threads reach for whoever is near.
          const foe = s.players[1 - o.maker], fy = foe.y / ONE - 14;
          if (me.c_loom && !foe.cocoon && Math.abs(foe.x / ONE - x) < 150 && Math.abs(fy - y) < 70) for (const v of [-8, 0, 8]) { lit.globalAlpha = 0.4; strand(x, y + v, foe.x / ONE, fy + v * 0.6, '#ffd8d0', 1); lit.globalAlpha = 1; }
          const { w, h } = o, a = left < 90 && o.age % 10 < 5 ? 0.35 : 1, grow = Math.min(1, o.age / 7), sway = Math.sin(frame * 0.08) * 1.5 + (o.held ? rnd(-1.5, 1.5) : 0);
          const rim = [[-w - 3, -h * 0.75], [0, -h - 3], [w + 3, -h * 0.75], [w + 1, 0], [w + 3, h * 0.75], [0, h], [-w - 3, h * 0.75], [-w - 1, 0]].map(([u, v]) => [u * grow, v * grow]);
          for (const [ctx, much] of [[g, 0.9], [lit, 0.22]]) {
            ctx.globalAlpha = a * much; for (const k of [1, 0.72, 0.46, 0.22]) outline(ctx, rim.map(([u, v]) => [x + u * k + sway * (1 - k), y + v * k]), k === 1 ? '#ffffff' : '#ffd8d0', 1);
            ctx.beginPath(); for (const [u, v] of rim) { ctx.moveTo(x + sway, y); ctx.lineTo(x + u, y + v); } ctx.strokeStyle = o.held ? c.magic : '#ffffff'; ctx.stroke(); ctx.globalAlpha = 1;
          }
          break;
        }
        case 'nest': {
          const soon = o.age % 64, d = o.face, blink = left < 90 && frame % 8 < 4;
          if (blink) break;
          poly(g, [[x - 10, y + 9], [x - 3, y], [x + 3, y], [x + 10, y + 9]], '#0c1024'); poly(g, [[x - 8, y + 8], [x - 2, y + 1], [x + 2, y + 1], [x + 8, y + 8]], '#b87838');
          g.save(); g.translate(X, Y - 3); g.scale(d, 1); g.fillStyle = '#0c1024'; g.fillRect(-10, -3, 22, 6); g.fillStyle = '#6e3a28'; g.fillRect(-9, -2, 20, 4); poly(g, [[4, -10], [8, -6], [8, 6], [4, 10], [5, 0]], '#ffcf6a');
          if (o.ride && o.held) { g.strokeStyle = '#0c1024'; g.lineWidth = 1; g.beginPath(); g.moveTo(-6, -4); g.lineTo(-3, 0); g.lineTo(-6, 3); g.moveTo(5, -8); g.lineTo(3, -3); g.lineTo(7, 2); g.stroke(); } // one more hit breaks it
          g.restore();
          lit.globalAlpha = soon > 28 && soon < 48 ? (soon - 28) / 20 : 0.15; ball2(x + d * 10, y - 3, 4, c.hot); lit.globalAlpha = 1; break;
        }
      }
    }

    // ---- One picture ----
    function draw(prev, s, t) {
      const real = s, acting = stage && stage.now && s.phase > 1 && s.phase !== 4 && !s.practice;
      if (acting) { prev = stage.before; s = stage.now; }
      const mix = (a, b) => (a + (b - a) * t) / ONE;
      root.Sim.useMap(s);
      for (const ctx of [g, lit]) { ctx.setTransform(1, 0, 0, 1, 0, UP); ctx.globalAlpha = 1; ctx.clearRect(0, -UP, W, FULL); }
      for (const c of cracks) { lit.strokeStyle = c.color; lit.globalAlpha = Math.min(1, c.life / 40) * 0.9; lit.lineWidth = 1; lit.beginPath(); for (const r of c.rays) { r.forEach(([u, v], k) => (k ? lit.lineTo(c.x + u, c.y + v) : lit.moveTo(c.x + u, c.y + v))); } lit.stroke(); lit.globalAlpha = 1; }
      const at = s.players.map((p, i) => { const q = prev.players[i], jump = Math.abs(p.x - q.x) > 40 * ONE; return jump ? [p.x / ONE, p.y / ONE] : [mix(q.x, p.x), mix(q.y, p.y)]; });
      where = at;
      if (MAP.lamp) lamp(s.lamp, prev.lamp, t);
      s.players.forEach((p, i) => {
        if (p.hidden || p.trapped || groundAt(at[i][0] * ONE) > MAP.ground * ONE) return;
        // A shadow shows where you'd land on the ground.
        g.fillStyle = 'rgba(8,24,20,.4)';
        const w = Math.max(8, FIGHTERS[p.kind].w + 6 - (MAP.ground - at[i][1]) / 8);
        g.fillRect(Math.round(at[i][0] - w / 2), MAP.ground, Math.round(w), 2);
      });
      for (const q of ghosts) { const k = q.life / q.max; g.globalAlpha = k * q.strength; put(g, q.pic, q.x, q.y); }
      g.globalAlpha = 1;
      lit.globalAlpha = g.globalAlpha = 1;
      const spots = s.things.map((o) => (o.ride ? [o, at[o.maker][0] - s.players[o.maker].face * 9, at[o.maker][1] - FIGHTERS[s.players[o.maker].kind].h - 13] : [o, (o.x - o.vx * (1 - t)) / ONE, (o.y - o.vy * (1 - t)) / ONE])), behind = { clone: 1, night: 1, fullmoon: 1, web: 1, rune: 1, nest: 1, grove: 1, ice: 1, slime: 1, pad: 1 };
      // Tripwire: the line between mines
      s.players.forEach((p, i) => {
        if (!p.c_wire) return;
        const mines = spots.filter(([o]) => o.type === 'rune' && o.maker === i && o.age >= 30), c = lookOf(s, i);
        const beat = s.frame % (WIRE * 2), on = beat < WIRE, soon = on ? beat > WIRE - 24 : beat > WIRE * 2 - 24; // about to go out, or to come back
        for (let k = 1; k < mines.length; k++) {
          const [o, x0, y0] = mines[k - 1], [, x1, y1] = mines[k], hot = o.zap > 30;
          if (!on && !hot) { // only a few sparks where it was
            if (p.c_dark) continue;
            for (let n = 1; n < 12; n++) if (soon ? (frame + n) % 6 < 3 : (n * 5 + (frame >> 3)) % 12 < 2) { lit.globalAlpha = soon ? 0.7 : 0.35; lit.fillStyle = c.light; lit.fillRect(Math.round(x0 + ((x1 - x0) * n) / 12) - 1, Math.round(y0 + ((y1 - y0) * n) / 12), 3, 1); }
            lit.globalAlpha = 1; continue;
          }
          lit.globalAlpha = hot ? 1 : p.c_dark ? 0.12 : soon && frame % 6 < 3 ? 0.15 : 0.55 + 0.15 * Math.sin(frame * 0.2 + k); strand(x0, y0, x1, y1, hot ? '#ffffff' : c.magic, hot ? 4 : 2); if (!p.c_dark) strand(x0, y0, x1, y1, c.hot, 1); lit.globalAlpha = 1;
        }
      });
      for (const [o, x, y] of spots) if (behind[o.type]) thing(o, x, y, s);
      // Marionette: the thread between them
      s.players.forEach((p, i) => { if (!p.tied) return; const q = 1 - i; lit.globalAlpha = p.tied < 60 && frame % 8 < 4 ? 0.3 : 0.85; strand(at[q][0], at[q][1] - FIGHTERS[s.players[q].kind].h * 0.6, at[i][0], at[i][1] - FIGHTERS[p.kind].h * 0.6, '#ffffff', 1); lit.globalAlpha = 1; });
      // Whoever is attacking is drawn in front.
      const order = s.players[0].move && !s.players[1].move ? [1, 0] : [0, 1];
      for (const i of order) {
        const deep = s.players[i].under; // being buried: nothing shows below here
        if (deep) for (const ctx of [g, lit]) { ctx.save(); ctx.beginPath(); ctx.rect(0, -UP, W, deep + UP); ctx.clip(); }
        fighter(s.players[i], i, at[i][0], at[i][1], t, s);
        if (deep) for (const ctx of [g, lit]) ctx.restore();
      }
      if (boss && s.boss && !acting) boss.over(s.players[1], at[1][0], at[1][1]);
      if (acting) stage.front();
      for (const [o, x, y] of spots) if (!behind[o.type]) thing(o, x, y, s);
      for (const q of rings) { const k = 1 - q.life / q.max, r = q.from + (q.to - q.from) * (1 - (1 - k) * (1 - k)); lit.globalAlpha = 1 - k * k; lit.strokeStyle = q.color; lit.lineWidth = Math.max(1, q.w * (1 - k)); lit.beginPath(); lit.ellipse(q.x, q.y, Math.max(0.5, r), Math.max(0.5, r * q.flat), 0, 0, TAU); lit.stroke(); }
      for (const q of lines) { const k = q.life / q.max, L = (q.len / 2) * (1.1 - k * 0.2), w = (q.w / 2) * k, cx = Math.cos(q.angle), sy = Math.sin(q.angle); poly(lit, [[q.x - cx * L, q.y - sy * L], [q.x - sy * w, q.y + cx * w], [q.x + cx * L, q.y + sy * L], [q.x + sy * w, q.y - cx * w]], q.color, Math.min(1, k * 1.6)); }
      for (const q of sparks) {
        const pts = [], k = q.life / 10;
        for (let j = 0; j < 16; j++) { const a = q.turn + (j * Math.PI) / 8, r = q.size * (j % 2 ? 0.3 : j % 4 ? 0.62 : 1) * (0.6 + 0.4 * k); pts.push([q.x + Math.cos(a) * r, q.y + Math.sin(a) * r]); }
        poly(lit, pts, q.color, Math.min(1, k * 1.6)); poly(g, pts.map(([u, v]) => [q.x + (u - q.x) * 0.6, q.y + (v - q.y) * 0.6]), '#ffffff', Math.min(1, k * 1.6));
      }
      lit.globalAlpha = 1;
      for (const b of bits) { const ctx = b.glow ? lit : g, n = Math.max(1, Math.round(b.size * Math.min(1, b.life / 12))); ctx.fillStyle = b.color; ctx.fillRect(Math.round(b.x - n / 2), Math.round(b.y - n / 2), n, n); }
      if (s.ball.on) { const x = mix(prev.ball.x, s.ball.x), y = mix(prev.ball.y, s.ball.y); poly(g, ngon(x, y, BALL_R, 10, 0), '#ff6b3a'); ball2(x, y, BALL_R - 3, '#ff8a4a'); }

      if (MAP.water) water(mix(prev.water, s.water) * ONE);

      // Put it together, through a camera that leans in on big moments
      const z = cam.z + cam.punch, vw = W / z, vh = rows / z;
      const left = clampNum(cam.x - vw / 2, 0, W - vw) + (Math.random() - 0.5) * shake * 0.5 * show.shake, top = clampNum(cam.y - vh / 2, first, first + rows - vh + cam.low) + (Math.random() - 0.5) * shake * 0.5 * show.shake;
      out.setTransform(1, 0, 0, 1, 0, 0); out.globalAlpha = 1; out.globalCompositeOperation = 'source-over';
      out.fillStyle = INK; out.fillRect(0, 0, canvas.width, canvas.height);
      out.setTransform(z, 0, 0, z, -left * Z * z, -top * Z * z);
      out.imageSmoothingEnabled = true; out.drawImage(art[MAP.picture], 0, -UP * Z, W * Z, FULL * Z);
      if (dark > 0.01) { out.globalAlpha = dark; out.fillStyle = night; out.fillRect(-20, -UP * Z - 20, W * Z + 40, FULL * Z + 40); out.globalAlpha = 1; }
      if (acting) stage.rays(out, real, at, Z);
      out.imageSmoothingEnabled = false; out.drawImage(small, 0, -UP * Z, W * Z, FULL * Z);
      out.globalCompositeOperation = 'lighter';
      out.drawImage(litCanvas, 0, -UP * Z, W * Z, FULL * Z);
      // The blur of the glowing layer is the soft light.
      if (show.light) {
      soft.globalCompositeOperation = 'copy'; soft.imageSmoothingEnabled = true; soft.drawImage(litCanvas, 0, 0, W >> 2, FULL >> 2);
      out.imageSmoothingEnabled = true; out.globalAlpha = 0.85; out.drawImage(blur, 0, -UP * Z, W * Z, FULL * Z); out.globalAlpha = 0.4; out.drawImage(blur, -12, -UP * Z - 12, W * Z + 24, FULL * Z + 24); out.globalAlpha = 1;
      }
      for (const q of flashes) glow(q.x, q.y, q.r, q.color, (q.life / q.max) * 0.7);
      out.globalCompositeOperation = 'source-over';
      const quiet = acting && stage.quiet(real);
      if (!quiet) s.players.forEach((p, i) => {
        if (p.hidden) return;
        const up = Math.max(0, lifts[i]) + (s.things.some((o) => o.ride && o.maker === i) ? 24 : 0);
        if (p.cocoon) {
          const px = at[i][0] * Z, py = (at[i][1] - FIGHTERS[p.kind].h - (p.trapped ? 40 : 22)) * Z, w = 180;
          text('Mash any button!', px, py - wobble[i], 46 + wobble[i] * 2, frame % 16 < 8 ? '#ffffff' : '#ffd27a');
          out.fillStyle = '#0c1024'; out.fillRect(px - w / 2 - 5, py + 12, w + 10, 20); out.fillStyle = '#ffffff'; out.fillRect(px - w / 2, py + 17, Math.round(w * Math.min(1, p.cocoon / (p.trapped ? TRAPPED : COCOON))), 10);
          return;
        }
        text(you < 0 ? 'P' + (i + 1) : i === you ? 'You' : 'Friend', at[i][0] * Z, (at[i][1] - FIGHTERS[p.kind].h - 14 - up) * Z, 34, i ? '#ffd27a' : '#ffffff');
      });
      if (show.boxes) boxes(s);
      for (const w of words) text(w.text, w.x * Z, w.y * Z, w.size, w.color);
      out.setTransform(1, 0, 0, 1, 0, 0);
      if (cut) banner();
      if (show.bars && !quiet) hud(real);
      if (show.bars && acting) stage.screen(out, real, canvas.width, canvas.height, text, show.skip);
    }
    // Dev mode: bodies in blue, attacks in red, everything else that can hurt in orange.
    function boxes(s) {
      const box = (b, color) => { out.lineWidth = 3; out.strokeStyle = color; out.globalAlpha = 0.25; out.fillStyle = color; out.fillRect(b.x0 * Z, b.y0 * Z, (b.x1 - b.x0) * Z, (b.y1 - b.y0) * Z); out.globalAlpha = 1; out.strokeRect(b.x0 * Z, b.y0 * Z, (b.x1 - b.x0) * Z, (b.y1 - b.y0) * Z); };
      s.players.forEach((p) => { const f = FIGHTERS[p.kind], x = p.x / ONE, y = p.y / ONE; box({ x0: x - f.w / 2, x1: x + f.w / 2, y0: y - f.h, y1: y }, isSafe(p) ? '#ffffff' : '#5aa8ff'); for (const a of areas(p)) box(a.box, '#ff4a3a'); });
      for (const o of s.things) if (THINGS[o.type].hit || o.type === 'dung') box({ x0: o.x / ONE - o.w, x1: o.x / ONE + o.w, y0: o.y / ONE - o.h, y1: o.y / ONE + o.h }, o.hot && !o.done ? '#ff9d3a' : '#8a8f98');
    }
    // The strip that announces a super. The fight keeps going behind it.
    function banner() {
      const k = 1 - cut.life / cut.max, c = cut.look, open = Math.min(1, k * 7) * Math.min(1, (1 - k) * 6), y = canvas.height * 0.31, h = 210 * open, dir = cut.side ? -1 : 1, doll = dolls[2];
      if (h < 4) return;
      out.save(); out.beginPath(); out.moveTo(0, y - h / 2 + 40); out.lineTo(canvas.width, y - h / 2 - 40); out.lineTo(canvas.width, y + h / 2 - 40); out.lineTo(0, y + h / 2 + 40); out.closePath(); out.clip();
      out.globalAlpha = 0.88; out.fillStyle = c.dark; out.fillRect(0, 0, canvas.width, canvas.height); out.globalAlpha = 0.55; out.fillStyle = c.magic;
      for (let j = 0; j < 14; j++) out.fillRect(((j * 313 + frame * 46 * dir) % (canvas.width + 500) + canvas.width + 500) % (canvas.width + 500) - 400, y - 130 + ((j * 71) % 260), 380, 6 + (j % 3) * 5);
      out.globalAlpha = 1; out.imageSmoothingEnabled = false;
      const n = 13, px = (cut.side ? canvas.width - 520 : 520) + dir * k * 120;
      const act = Acting.acts[cut.kind].specials[SUPERS[cut.kind]];
      doll.draw(cut.kind, act.keys[{ victor: 1, evenfall: 3, defeater: 3, narendra: 2, wiggles: 2, bogwick: 2, tribbles: 2, fox: 3, crow: 3 }[cut.kind]][1], 1, act.front, cut.skin);
      out.translate(px, y - 10); out.scale(dir * n, n); out.drawImage(doll.canvas, -Puppet.OX, -Puppet.OY + { victor: 26, evenfall: 32, defeater: 32, narendra: 18, wiggles: 22, bogwick: 24, tribbles: 24, fox: 26, crow: 32 }[cut.kind]); out.restore();
      text(cut.name, canvas.width / 2 + dir * 190 - dir * k * 60, y + 36, 120, c.hot);
    }
    function text(t, x, y, size, color, align) {
      t = String(t).toUpperCase();
      out.font = `${Math.round(size * 1.3)}px "Jersey 10", "Pixelify Sans", monospace`; out.textAlign = align || 'center';
      out.lineWidth = size / 4; out.lineJoin = 'round'; out.strokeStyle = INK;
      out.strokeText(t, x, y); out.fillStyle = color; out.fillText(t, x, y);
    }
    // A slanted bar made of big pixels, like the buttons in the menu. lean: how much further right its top is than its bottom.
    function slab(x, y, w, h, color, lean) {
      out.fillStyle = color;
      for (let r = 0; r < h; r += Z) out.fillRect(Math.round((x + lean * (0.5 - (r + 2) / h)) / Z) * Z, y + r, w, Math.min(Z, h - r));
    }
    // One box for each special: the direction that uses it, and how long until it's ready again.
    function rest(x, y, k, left, flash, no, c) {
      const S = 54, sx = x + (no ? Math.sin(no * 1.6) * 5 : 0), m = sx + S / 2, n = y + S / 2, ready = left <= 0;
      out.fillStyle = no ? '#ff5a4a' : flash ? '#ffffff' : INK; out.fillRect(sx, y, S, S);
      out.fillStyle = EMPTY; out.fillRect(sx + 5, y + 5, S - 10, S - 10);
      const h = Math.round((S - 10) * (1 - Math.max(0, left)));
      out.fillStyle = ready ? c.base : c.dark; out.fillRect(sx + 5, y + S - 5 - h, S - 10, h);
      out.fillStyle = ready ? '#ffffff' : '#8f8468';
      const tri = (dx, dy) => { out.beginPath(); out.moveTo(m + dx * 17, n + dy * 17); out.lineTo(m + dx * 5 - dy * 10, n + dy * 5 + dx * 10); out.lineTo(m + dx * 5 + dy * 10, n + dy * 5 - dx * 10); out.fill(); };
      if (k === 0) out.fillRect(m - 7, n - 7, 14, 14);
      if (k === 1) { tri(1, 0); tri(-1, 0); }
      if (k === 2) { tri(0, -1); out.fillRect(m - 4, n - 6, 8, 20); }
      if (k === 3) { tri(0, 1); out.fillRect(m - 4, n - 14, 8, 20); }
      if (k === 4) { out.beginPath(); out.moveTo(m - 13, n - 14); out.lineTo(m + 13, n - 14); out.lineTo(m + 13, n + 2); out.lineTo(m, n + 16); out.lineTo(m - 13, n + 2); out.fill(); }
    }
    function hud(s) {
      const BW = 860, BH = 44, Y = 36, box = (x, y, w, h, color) => { out.fillStyle = color; out.fillRect(x, y, w, h); };
      s.players.forEach((p, i) => {
        const c = lookOf(s, i), x = i ? canvas.width - 40 - BW : 40, h = healthOf(p), side = i ? 'right' : 'left', edge = i ? x + BW : x;
        const way = i ? -1 : 1, lean = 40 * way; // both sides mirror each other
        const bar = (part, color, y = Y, h = BH) => { const w = Math.round((BW * part) / Z) * Z; slab(i ? x : x + BW - w, y, w, h, color, lean * (h / BH) ); };
        slab(x - 12, Y - 8, BW + 24, BH + 16, INK, lean * 1.36);
        bar(1, EMPTY); bar(shown[i], '#fff6d8'); bar(h, h < 0.25 ? '#ff5a4a' : c.light);
        slab(x - way * 14, Y + BH - 12, BW, 12, 'rgba(0,0,0,.2)', lean * 0.27); slab(x + way * 18, Y, BW, 4, 'rgba(255,255,255,.35)', 0);
        text(FIGHTERS[p.kind].name + (names[i] ? ` (${names[i]})` : i === you ? ' (you)' : ''), edge, Y + BH + 52, 44, '#ffffff', side);
        if (!s.practice) for (let k = 0; k < s.rules.wins; k++) {
          const px = i ? x + k * 44 : x + BW - 32 - k * 44;
          slab(px - 6, Y + BH + 18, 44, 40, INK, 20 * way); slab(px, Y + BH + 24, 32, 28, k < s.wins[i] ? '#f0a13c' : '#4a3220', 14 * way);
        }
        // Silk or dung ball size, under the name
        const pips = p.kind === 'narendra' ? [SILK / 2, p.silk / 2, '#ffffff'] : p.kind === 'defeater' ? [BALL_MAX, p.ball, '#c98a4a'] : null;
        if (pips) for (let k = 0; k < pips[0]; k++) {
          const px = i ? x + BW - 46 - k * 54 : x + k * 54, py = Y + BH + 74, fill = clampNum(pips[1] - k, 0, 1);
          box(px, py, 46, 26, INK); box(px + 5, py + 5, 36, 16, '#4a3220'); box(px + 5, py + 5, 36 * fill, 16, pips[2]);
        }
        // The cards they have
        const cards = s.cards[i], size = Math.min(52, Math.floor((BW - 190) / Math.max(1, cards.length)) - 6);
        out.imageSmoothingEnabled = false;
        cards.forEach(([id, n], k) => {
          const px = i ? x + k * (size + 6) : x + BW - size - k * (size + 6), py = Y + BH + 70;
          out.drawImage(Icons.icon(id), px, py, size, size);
          if (n > 1) text('×' + n, px + size - 6, py + size + 6, 26, '#ffffff');
        });
        // Energy, in three parts, along the bottom
        const full = p.energy >= ENERGY, ew = 200, ey = canvas.height - 62;
        for (let k = 0; k < 3; k++) {
          const px = i ? canvas.width - 40 - ew - k * (ew + 14) : 40 + k * (ew + 14), fill = clampNum((p.energy - k * 100) / 100, 0, 1), w = Math.round(((ew - 16) * fill) / Z) * Z;
          slab(px, ey - 2, ew, 36, INK, 20 * way); slab(px + 8, ey + 6, ew - 16, 20, EMPTY, 11 * way);
          slab(i ? px + ew - 8 - w : px + 8, ey + 6, w, 20, full ? (frame % 20 < 10 ? '#ffffff' : c.hot) : fill >= 1 ? c.light : c.base, 11 * way);
        }
        if (!s.boss || !i) rests[i].forEach((r, k) => rest(i ? canvas.width - 40 - 656 - 54 - k * 62 : 40 + 656 + k * 62, ey - 11, k, p['cool' + k] / r.full, r.flash, denied[i] && denied[i].slot === k ? denied[i].life : 0, c));
        if (full) text('Super ready', i ? canvas.width - 40 : 40, ey - 14, 36, c.hot, side);
        if (combo[i]) { text(combo[i].n + ' hits', edge, 290, 84 + combo[i].pop * 6, c.hot, side); }
        if (said[i]) { out.globalAlpha = Math.min(1, said[i].life / 14); text(said[i].name, edge, 346, 40, '#ffffff', side); out.globalAlpha = 1; }
      });
      const mid = canvas.width / 2, high = Math.round(canvas.height * 0.44);
      text(s.practice ? 'Practice' : s.phase === 4 ? 'Choose cards' : 'Round ' + s.round, mid, 76, 46, '#ffffff');
      if (s.phase === 0) text(s.timer > 30 ? 'Round ' + s.round : 'Fight!', mid, high, 170, '#ffd27a');
      if (s.back && !s.paused) text(s.back > 20 ? 'Ready?' : 'Go!', mid, high, 170, '#ffd27a');
    }
    function glow(x, y, r, color, a) {
      const q = out.createRadialGradient(x * Z, y * Z, 0, x * Z, y * Z, r * Z);
      q.addColorStop(0, color); q.addColorStop(1, 'rgba(0,0,0,0)');
      out.globalAlpha = Math.max(0, a); out.fillStyle = q; out.fillRect((x - r) * Z, (y - r) * Z, r * 2 * Z, r * 2 * Z); out.globalAlpha = 1;
    }
    // Fits the picture to a space on the page: taller screens show more sky and more ground, very wide ones a little less sky.
    function size(w, h) {
      if (!w || !h) return;
      const want = Math.max(LEAST, Math.min(FULL, Math.round((W * h) / w))), more = want - H, scale = Math.min(w / W, h / want);
      canvas.style.width = Math.ceil(W * scale) + 'px'; canvas.style.height = Math.ceil(want * scale) + 'px';
      if (want === rows) return;
      rows = want; first = more > 0 ? -Math.round((more * UP) / (FULL - H)) : -more;
      canvas.height = rows * Z; cam.y = first + rows / 2;
    }
    // What each player looks like and is called: [skin, skin], [name, name]
    function wear(looks, called) { skins = looks.slice(); names = (called || ['', '']).slice(); }
    return { draw, react, tick, clear, wear, size, show, set you(i) { you = i; } };
  }
  root.Render = { create, loadAll };
})(self);
