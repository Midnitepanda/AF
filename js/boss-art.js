// Everything only the bosses leave on the screen: what they throw and grow, and the long show when they go down. The rules are in boss.js.
(function (root) {
  'use strict';
  const { ONE, FIGHTERS, MAP } = root.Sim, { Boss, Puppet, Acting, Skins } = root, TAU = Math.PI * 2;
  const play = (name, loud, pitch) => { if (root.Effects) root.Effects.play(name, loud, pitch); };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), part = (t, a, b) => clamp((t - a) / (b - a)), out = (u) => 1 - (1 - u) * (1 - u), arc = (u) => Math.sin(Math.PI * clamp(u));
  const V = ['#ffffff', '#efe2ff', '#b98aff', '#7a3cf0'], EARTH = ['#7a4a22', '#a8743c', '#4c2d2c'], WATER = ['#5ce8ff', '#e4fdff', '#1f86c8'], POISON = ['#b8ff7a', '#5ad04a', '#1c6a3a'];
  // The magic that was taken from each part of the wild, and goes home at the end
  const HOME = [['#ffe98a', '#a8f08a', '#ff9ac0', '#ffffff'], ['#5ce8ff', '#a8f0c8', '#ffffff', '#d8ff9a'], ['#ffb45a', '#ffe08a', '#ff8a5a', '#ffffff'], ['#cfe4ff', '#ffd27a', '#ff9ad2', '#a8f08a', '#5ce8ff', '#ffffff']];

  function create(T) {
    const { g, lit, burst, ring, line, flash, say, jolt, punch, poly, outline, ngon, crater, rnd, pick, add, now } = T;
    const glow = (x, y, r, color, a) => { lit.globalAlpha = a; poly(lit, ngon(x, y, r, 12, 0), color); lit.globalAlpha = 1; };

    function effect(e, x, y, look, me) {
      const b = Boss.byKind(me.kind), feet = me.y / ONE, big = !!b;
      switch (e.fx) {
        case 'bossTell': ring(x, y, 70, 14, 22, look.hot, 1, 3); flash(x, y, 90, look.magic, 18); play(e.skin === 'paw' ? 'growl' : 'charged', 0.9, 0.7); return 1;
        case 'bossJump': burst(x, feet, 26, ['#e8f6c8', '#cfe0b0', look.light], { speed: 4, glow: 0, angle: -Math.PI / 2, spread: 2.6, size: 3 }); ring(x, feet, 6, 60, 14, look.light, 0.28, 3); jolt(6); play('dash', 1, 0.7); return 1;
        case 'bossSlam': crater(x, feet, look, 1); play('crater-big', 0.9); return 1;
        case 'bossCrash': crater(x + e.dir * 20, feet, look); burst(x + e.dir * 30, y, 30, ['#ffffff', look.hot, ...EARTH], { speed: 5, grav: 0.2, size: 3 }); say(x, y - 50, 'Dizzy!', '#ffd27a', 54); jolt(18); play('crater', 1); return 1;
        case 'bossHowl': say(x, y - 54, b && b.id === 'tribbles' ? 'Mrrrow!' : b && b.id === 'bogwick' ? 'Croooak!' : b && b.id === 'wiggles' ? 'Awoooo!' : 'Give it back.', look.hot, 60); for (const k of [0, 1, 2]) ring(x, y - 16, 6, 70 + k * 44, 18 + k * 6, k % 2 ? look.magic : look.hot, 1, 3); jolt(9); play(b && b.id === 'tribbles' ? 'meow' : b && b.id === 'bogwick' ? 'croak-big' : 'howl', 1, 0.66); return 1;
        case 'bossSwing': line(x + e.dir * 34, y, e.big ? -1.2 * e.dir : 0.2 * e.dir, 130, 12, look.magic, 10); line(x + e.dir * 34, y, e.big ? -1.2 * e.dir : 0.2 * e.dir, 110, 8, '#ffffff', 4); jolt(4); play('swing-blade', 1, 0.75); return 1;
        case 'bossCast': burst(x + e.dir * 18, y - 10, 16, V, { speed: 4, angle: e.dir > 0 ? 0 : Math.PI, spread: 1.4 }); ring(x + e.dir * 18, y - 10, 4, 30, 10, look.hot); play('cast', 0.8, 0.8); return 1;
        case 'bossTongue': play('tongue', 1, 0.7); jolt(5); return 1;
        case 'bossDrop': ring(x, e.y / ONE, 4, e.skin === 'paw' ? 60 : 36, 14, look.hot, 0.28, 3); burst(x, e.y / ONE, 20, e.skin === 'poison' ? POISON : e.skin === 'box' ? ['#c98a4a', '#e8b878', '#8a5a3c'] : V, { speed: 4.4, angle: -Math.PI / 2, spread: 2.4, grav: 0.2, size: 3 }); jolt(e.skin === 'poison' ? 2 : 6); play(e.skin === 'paw' ? 'paw' : e.skin === 'poison' ? 'splash' : e.skin === 'beam' ? 'beam' : 'cardboard', 0.7); return 1;
        case 'bossBlast': for (const k of [0, 1, 2]) ring(x, y, 8, 110 + k * 26, 20 + k * 7, V[k], 1, 6); flash(x, y, 320, look.magic, 26); burst(x, y, 90, V, { speed: 10, life: 44, size: 3 }); jolt(26); punch(0.08); play('boom-big', 1); return 1;
        case 'bossRage': say(x, y - 60, e.n > 1 ? 'No more!' : 'It gets angry!', '#d9b8ff', 72); flash(x, y, 260, look.magic, 26); for (const k of [0, 1, 2]) ring(x, y, 10, 90 + k * 50, 20 + k * 8, V[k + 1], 1, 5); burst(x, y, 70, V, { speed: 8, life: 40, size: 3 }); jolt(22); punch(0.06); play('growl', 1, 0.5); return 1;
      }
      return big ? 0 : 0;
    }
    // Once per step, for a boss
    function follow(p, x, y, c, m, s) {
      const f = FIGHTERS[p.kind], q = s.boss, mood = q ? q.rage : 0, w = f.w / 2;
      if (s.frame % (mood ? 2 : 5) === 0) add({ x: x + rnd(-w, w), y: y - rnd(0, f.h), vx: rnd(-0.3, 0.3), vy: -rnd(0.4, 1.5), life: 34, color: pick(V), grav: 0, drag: 1, glow: 1, size: 2 });
      if (p.stun && p.health > 0 && s.phase === 1 && s.frame % 10 === 0) ring(x, y - f.h - 6, 14, 20, 12, '#ffd27a', 0.3, 2);
      if (m && m.id === 'hollowDrain' && p.time > 20 && p.time < 118) for (let k = 0; k < 4; k++) { const a = rnd(0, TAU), r = rnd(90, 210); add({ x: x + Math.cos(a) * r, y: y - 46 + Math.sin(a) * r * 0.6, vx: -Math.cos(a) * r / 22, vy: -Math.sin(a) * r * 0.6 / 22, life: 21, color: pick([...HOME[3], ...V]), grav: 0, drag: 1, glow: 1, size: 3 }); }
      if (m && /Charge|Rush|Surf/.test(m.id) && p.stage === 1) { burst(x, y, 3, EARTH, { speed: 4, angle: p.face > 0 ? -2.6 : -0.5, spread: 0.8, glow: 0, grav: 0.2, size: 3 }); jolt(3); }
    }
    // Drawn over the boss: the tongue, and where the drain will hit
    function over(p, x, y) {
      const m = p.move && root.Sim.MOVES[p.move], t = p.time;
      if (!m) return;
      if (m.id === 'bossTongue' && t > 26 && t < 48) { const r = t < 32 ? part(t, 26, 31) : 1 - part(t, 38, 48), X = x + p.face * 20, Y = y - 28, L = 172 * r * p.face; poly(g, [[X, Y - 6], [X + L, Y - 7], [X + L + p.face * 9, Y], [X + L, Y + 7], [X, Y + 5]], '#3a0a20'); poly(g, [[X, Y - 4], [X + L, Y - 5], [X + L + p.face * 7, Y], [X + L, Y + 5], [X, Y + 3]], '#ff6a88'); poly(g, [[X, Y - 4], [X + L, Y - 5], [X + L, Y - 2], [X, Y - 2]], '#ffc2cc'); }
      if (m.id === 'bossTongue' && t > 6 && t < 27 && now() % 4 < 2) { lit.globalAlpha = 0.5; lit.fillStyle = '#ff6a88'; lit.fillRect(Math.min(x, x + p.face * 190), y - 29, 190, 2); lit.globalAlpha = 1; }
      if (m.id === 'hollowDrain' && t > 20 && t < 128) { lit.globalAlpha = 0.25 + 0.5 * part(t, 20, 128) * (now() % 6 < 3 ? 1 : 0.6); outline(lit, ngon(x, y - 46, 112, 22, now() * 0.01), '#b98aff', 2); outline(lit, ngon(x, y - 46, 112 * (1 - part(t, 20, 128)), 22, 0), '#ffffff', 2); lit.globalAlpha = 1; }
    }

    function thing(o, x, y, c) {
      const f = now(), base = y + o.h, d = o.vx < 0 ? -1 : 1;
      if (o.type === 'spike') {
        const up = o.age < o.delay ? 0 : arc(clamp((o.age - o.delay + 6) / 32)) ** 0.5, dark = o.skin === 'fang' ? '#6a62a0' : '#3a2c44', light = o.skin === 'fang' ? '#f4f0fa' : '#8a708e';
        if (!up || o.age < o.delay) { const k = o.age / o.delay; lit.globalAlpha = 0.4 + 0.5 * k * (f % 4 < 2 ? 1 : 0.5); lit.fillStyle = '#b98aff'; lit.fillRect(Math.round(x - 11 * k), Math.round(base) - 1, Math.round(22 * k), 2); lit.globalAlpha = 1; if (f % 3 === 0) burst(x + rnd(-9, 9), base, 1, ['#b98aff', ...EARTH], { speed: 1.6, angle: -Math.PI / 2, spread: 0.6, glow: 0 }); return 1; }
        if (o.age === o.delay) { burst(x, base, 5, EARTH, { speed: 4, angle: -Math.PI / 2, spread: 1.6, grav: 0.2, glow: 0, size: 3 }); play('crack', 0.35); }
        const h = 46 * up, at = (pts) => pts.map(([u, v]) => [x + u, base + 1 - v * h]);
        poly(g, at([[-12, 0], [-5, 0.55], [1, 1.06], [7, 0.5], [12, 0]]), '#0c1024'); poly(g, at([[-10, 0], [-3, 0.55], [1, 1], [5, 0.5], [10, 0]]), dark); poly(g, at([[-10, 0], [-3, 0.55], [1, 1], [-1, 0.4], [-2, 0]]), light);
        if (o.skin === 'root') { poly(g, at([[-3, 0.5], [-14, 0.82], [-5, 0.62]]), light); poly(g, at([[4, 0.4], [14, 0.72], [4, 0.55]]), dark); glow(x + 13, base - 0.72 * h + 3, 3, '#b98aff', 0.9); }
        return 1;
      }
      if (o.type === 'drop0') {
        const floor = MAP.ground, wait = o.age < o.delay, r = o.w + 4;
        if (wait) { const k = o.age / o.delay; lit.globalAlpha = 0.35 + 0.5 * k * (f % 6 < 3 ? 1 : 0.5); lit.strokeStyle = '#ff9ad2'; lit.lineWidth = 2; lit.beginPath(); lit.ellipse(x, floor, r * (1.5 - k * 0.5), r * 0.3, 0, 0, TAU); lit.stroke(); if (o.skin === 'beam') lit.fillRect(Math.round(x), -54, 1, floor + 54); lit.globalAlpha = 1; return 1; }
        if (o.skin === 'beam') { const k = 1 - part(o.age, o.delay + 10, o.delay + 20); for (const [q, color] of [[1.5, '#3a1a78'], [1, '#7a3cf0'], [0.6, '#efe2ff'], [0.3, '#ffffff']]) { const w = o.w * q * k; lit.fillStyle = color; lit.fillRect(Math.round(x - w), -54, Math.round(w * 2), floor + 54); } return 1; }
        if (o.skin === 'paw') { if (T.paw) T.paw(x, y - 4, 22, Math.PI / 2, c, o.stuck ? 1 - part(o.age, o.life - 10, o.life) : 1, 1); return 1; }
        if (o.stuck) return 1;
        if (o.skin === 'box') { g.fillStyle = '#0c1024'; g.fillRect(Math.round(x) - 14, Math.round(y) - 14, 28, 28); g.fillStyle = '#c98a4a'; g.fillRect(Math.round(x) - 13, Math.round(y) - 13, 26, 26); g.fillStyle = '#e8b878'; g.fillRect(Math.round(x) - 13, Math.round(y) - 13, 26, 6); g.fillStyle = '#8a5a3c'; g.fillRect(Math.round(x) - 2, Math.round(y) - 13, 4, 26); return 1; }
        poly(g, [[x, y - 16], [x + 8, y + 2], [x + 4, y + 10], [x - 4, y + 10], [x - 8, y + 2]], '#0c2a1c'); poly(g, [[x, y - 13], [x + 6, y + 2], [x + 3, y + 8], [x - 3, y + 8], [x - 6, y + 2]], '#5ad04a'); poly(lit, [[x - 1, y - 8], [x + 2, y + 2], [x - 3, y + 4]], '#b8ff7a'); return 1;
      }
      if (o.type === 'ripple') {
        const colors = o.skin === 'water' ? ['#1f86c8', '#5ce8ff', '#e4fdff'] : ['#4c2d2c', '#a8743c', '#efe2ff'], h = 24 + Math.sin(f * 0.8) * 3;
        poly(g, [[x - d * 18, base + 1], [x - d * 4, base - h * 0.6], [x + d * 6, base - h], [x + d * 14, base - h * 0.6], [x + d * 9, base + 1]], '#0c1024'); poly(g, [[x - d * 16, base], [x - d * 3, base - h * 0.5], [x + d * 6, base - h + 2], [x + d * 7, base]], colors[0]); poly(g, [[x - d * 4, base], [x + d * 6, base - h + 2], [x + d * 12, base - h * 0.6], [x + d * 7, base]], colors[1]); poly(lit, [[x + d * 2, base - h * 0.8], [x + d * 6, base - h + 1], [x + d * 13, base - h * 0.58], [x + d * 7, base - h * 0.7]], colors[2]);
        if (f % 2) burst(x, base, 1, colors, { speed: 2.6, angle: -Math.PI / 2, spread: 1.6, grav: 0.18, glow: 0, size: 3 }); return 1;
      }
      if (o.type === 'orb') {
        const a = f * 0.25;
        if (o.skin === 'shield') { glow(x, y, 13, '#7a3cf0', 0.5); poly(g, ngon(x, y, 10, 12, 0), '#0c1024'); poly(g, ngon(x, y, 9, 12, 0), '#8f7ab8'); poly(g, ngon(x, y, 6, 12, 0), '#2a1a58'); poly(lit, ngon(x, y, 5, 3, a), '#d9b8ff'); } else if (o.skin === 'bubble') { const r = 10 + Math.sin(f * 0.2) * 1.4; glow(x, y, r, '#1c6a3a', 0.6); outline(lit, ngon(x, y, r, 14, 0), '#b8ff7a', 2); g.fillStyle = '#ffffff'; g.fillRect(Math.round(x) - 5, Math.round(y) - 5, 3, 3); } else if (o.skin === 'yarn') { poly(g, ngon(x, y, 10, 11, a), '#0c1024'); poly(g, ngon(x, y, 9, 11, a), '#5c4668'); for (const k of [0, 1, 2]) { g.strokeStyle = k % 2 ? '#b98aff' : '#d9b8ff'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 8, 3, a + k, 0, TAU); g.stroke(); } } else { glow(x, y, 12, '#7a3cf0', 0.7); glow(x, y, 7, '#efe2ff', 1); outline(lit, ngon(x, y, 12, 4, a), '#b98aff', 1); }
        if (f % 2) burst(x, y, 1, o.skin === 'bubble' ? POISON : V, { speed: 0.5, grav: 0, life: 18 }); return 1;
      }
      return 0;
    }

    // ---- How a boss goes down. f: steps since the K.O. ended, w: the winner, l: the boss, x, y: the boss's feet ----
    let shards = [], doll = null;
    const HITS = { victor: 'heavyside', evenfall: 'heavyup', defeater: 'heavyside', narendra: 'heavyside', wiggles: 'heavyside', bogwick: 'heavyside', tribbles: 'heavyside' };
    // Breaks the drawing of someone into pieces that fly apart
    function shatter(kind, pose, face, x, y) {
      doll = doll || Puppet.create(); doll.draw(kind, pose, face, null, 0);
      const C = 9, copy = document.createElement('canvas'); copy.width = Puppet.W; copy.height = Puppet.H; const ctx = copy.getContext('2d', { willReadFrequently: true }); ctx.drawImage(doll.canvas, 0, 0);
      const data = ctx.getImageData(0, 0, Puppet.W, Puppet.H).data; shards = [];
      for (let v = 0; v + C <= Puppet.H; v += C) for (let u = 0; u + C <= Puppet.W; u += C) {
        let full = 0; for (let k = 0; k < C * C; k += 5) if (data[((v + ((k / C) | 0)) * Puppet.W + u + (k % C)) * 4 + 3]) full++;
        if (!full) continue;
        const dx = u + C / 2 - Puppet.OX, dy = v + C / 2 - Puppet.OY + 40, a = Math.atan2(dy, dx) + rnd(-0.4, 0.4), n = rnd(2, 7);
        shards.push({ pic: copy, u, v, C, x: x + u - Puppet.OX, y: y + v - Puppet.OY, vx: Math.cos(a) * n, vy: Math.sin(a) * n - 2.5, life: rnd(60, 120), floor: y - 3 });
      }
    }
    function pieces() { for (const q of shards) if (q.life > 0) { g.globalAlpha = Math.min(1, q.life / 24); g.drawImage(q.pic, q.u, q.v, q.C, q.C, Math.round(q.x), Math.round(q.y), q.C, q.C); g.globalAlpha = 1; } }
    function drift() { for (const q of shards) { q.x += q.vx; q.y += q.vy; q.vy += 0.2; q.vx *= 0.985; if (q.y > q.floor) { q.y = q.floor; q.vy *= -0.4; q.vx *= 0.7; } if (--q.life > 0 && q.life < 40 && Math.random() < 0.1) add({ x: q.x + 4, y: q.y + 4, vx: 0, vy: -1, life: 30, color: pick(V), grav: -0.02, drag: 1, glow: 1, size: 2 }); } }
    // Light breaking out through the cracks: more and longer, k from 0 to 1
    function leaks(x, y, k, seed, colors = V) { const n = Math.ceil(k * 13); for (let i = 0; i < n; i++) { const a = seed + i * 2.4, L = (30 + ((i * 47) % 90)) * k * (0.85 + 0.15 * Math.sin(now() * 0.5 + i)), w = 0.05 + 0.05 * k; lit.globalAlpha = 0.35 + 0.4 * k; poly(lit, [[x, y], [x + Math.cos(a - w) * L * 1.6, y + Math.sin(a - w) * L * 1.6], [x + Math.cos(a + w) * L * 1.6, y + Math.sin(a + w) * L * 1.6]], colors[i % colors.length]); } lit.globalAlpha = 1; }
    // The magic goes home: it streams out over the whole map, and the ground blooms where it lands
    function rush(x, y, k, colors) { for (let i = 0; i < 9 * (1 - k * 0.6); i++) { const a = rnd(-Math.PI, 0), v = rnd(3, 11); add({ x, y, vx: Math.cos(a) * v * 1.5, vy: Math.sin(a) * v, life: rnd(50, 90), color: pick(colors), grav: 0.09, drag: 0.985, glow: 1, size: pick([2, 3, 3, 4]) }); } }
    function bloom(x, y, k, colors) {
      const lo = MAP.deck ? MAP.deck.x0 + 6 : 34, hi = MAP.deck ? MAP.deck.x1 - 6 : 506;
      for (let n = 0; n < 44; n++) { const u = lo + ((hi - lo) * (n + 0.5 + Math.sin(n * 7) * 0.3)) / 44, up = out(part(k * 1.5 - Math.abs(u - x) / 460, 0, 0.3)); if (up <= 0) continue; const h = (5 + ((n * 13) % 9)) * up, s = Math.sin(now() * 0.05 + n) * 1.2; g.fillStyle = '#2c6a34'; g.fillRect(Math.round(u), Math.round(MAP.ground - h), 1, Math.round(h)); g.fillStyle = '#7ed65a'; g.fillRect(Math.round(u) + 1, Math.round(MAP.ground - h * 0.6), 2, 1); poly(g, ngon(u + s, MAP.ground - h, 2.6 * up, 5, n), colors[n % colors.length]); }
      lit.globalAlpha = 0.5 * (1 - k); lit.fillStyle = colors[0]; const r = 520 * k; lit.fillRect(Math.round(x - r), MAP.ground - 2, Math.round(r * 2), 3); lit.globalAlpha = 1;
    }
    // A small, ordinary deer
    function deer(x, y, d, step, up) {
      const at = (pts, color, m = g) => poly(m, pts.map(([u, v]) => [x + u * d, y + v]), color), k = (n) => (step ? Math.sin(step * 0.3 + n) * 3 : 0), nod = up ? 0 : 5;
      for (const [grow, main, light, leg] of [[1, '#0c1024', '#0c1024', '#0c1024'], [0, '#a8683c', '#d89a5c', '#7a4a2c']]) {
        const G = grow; for (const [u, n] of [[-8, 0], [-5, 3], [6, 2], [9, 5]]) at([[u - 1 - G, -11], [u + 1.4 + G, -11], [u + 1 + k(n) + G, G ? 1 : 0], [u - 0.6 + k(n) - G, G ? 1 : 0]], leg);
        at([[-12 - G, -15], [-9, -20 - G], [7, -19 - G], [12 + G, -16], [10, -10 + G], [-10, -10 + G]], main); at([[-9, -19], [7, -18], [4, -16], [-8, -16]], light);
        at([[6 - G, -18], [10, -28 + nod - G], [14 + G, -27 + nod], [12 + G, -15]], main); at([[8 - G, -30 + nod - G], [14, -32 + nod - G], [22 + G, -27 + nod], [21 + G, -25 + nod + G], [12, -25 + nod + G]], main); at([[9 - G, -31 + nod], [4 - G, -35 + nod - G], [10 + G, -33 + nod]], light);
      }
      at([[-12, -17], [-16, -20], [-12, -14]], '#ffffff'); g.fillStyle = '#0c1024'; g.fillRect(Math.round(x + 14 * d), Math.round(y - 30 + nod), 1, 1); g.fillRect(Math.round(x + 21 * d), Math.round(y - 27 + nod), 1, 1); for (const [u, v] of [[-6, -17], [-1, -18], [3, -16], [-3, -15]]) { g.fillStyle = '#fff0d4'; g.fillRect(Math.round(x + u * d), Math.round(y + v), 1, 1); }
    }

    // Gives back what the camera and the light do. drawn: things to draw in front. arrive: the freed fighter's entrance, from showtime.js.
    function fall(s, w, l, f, cue, d, x, y, c, drawn, arrive) {
      const b = Boss.byKind(l.kind), h = FIGHTERS[l.kind].h, mid = y - h * 0.55, king = b.id === 'hollow', home = HOME[b.chapter - 1], BREAK = king ? 380 : 200, FREE = BREAK + (king ? 170 : 130);
      const wx = w.x / ONE, wy = w.y / ONE, hit = 44;
      drift(); drawn.push(pieces);
      l.show = 'hurt'; l.stun = 0; l.move = 0; l.face = -d; l.ground = 1;
      // 1. The final blow: one last jump, right through
      const go = clamp(part(f, 14, hit)), side = f > hit ? 1 : -1;
      if (f >= 14 && f < BREAK + 60) {
        const back = f < hit ? 0 : out(part(f, hit, hit + 24)), X = f < hit ? wx + (x - d * 22 - wx) * go * go : x + d * (22 + 76 * back), lo = MAP.deck ? MAP.deck.x0 + 18 : 60, hi = MAP.deck ? MAP.deck.x1 - 18 : 480;
        w.x = Math.round(clamp(X, lo, hi) * ONE); w.y = Math.round((f < hit ? wy + (y - 20 - wy) * go - 50 * arc(go) : y - 20 * (1 - back)) * ONE); w.ground = f > hit + 24 ? 1 : 0; w.face = f < hit + 24 ? d : -d;
        w.show = f < hit - 8 ? 'rise' : undefined; if (f >= hit - 8 && f < hit + 18) { w.move = root.Attacks.ID[HITS[w.kind] || 'heavyside']; w.time = Math.min(30, 6 + f - hit + 8); w.show = undefined; } else { w.move = 0; if (f > hit) w.show = f < hit + 40 ? 'land' : 'block'; }
        if (side > 0 && w.show === 'block') w.face = -d;
      } else if (f >= BREAK + 60) { w.x = Math.round(clamp(x + d * 98, MAP.deck ? MAP.deck.x0 + 18 : 60, MAP.deck ? MAP.deck.x1 - 18 : 480) * ONE); w.y = Math.round(y * ONE); w.ground = 1; w.face = -d; w.show = f > FREE + 90 ? 'win' : 'idle'; }
      cue(14, () => play('dash', 1)); cue(hit, () => { for (const a of [-0.5, 0.4]) { line(x, mid, a, 420, 22, c.magic, 18); line(x, mid, a, 400, 16, '#ffffff', 7); } flash(x, mid, 260, '#ffffff', 12); flash(x, mid, 320, c.magic, 24); burst(x, mid, 70, ['#ffffff', c.hot, c.magic, ...V], { speed: 9, life: 40, size: 3 }); jolt(22); punch(0.08); play('hit-heavy', 1); play('cut-heavy', 1); play('crater', 0.8); });
      // 2. It breaks from the inside
      const k = part(f, hit + 20, BREAK), shake = k * 2.4;
      if (f < BREAK) {
        l.x += Math.round(Math.sin(f * 2.1) * shake * ONE); if (!king) { l.y -= Math.round(26 * out(part(f, 110, BREAK)) * ONE); if (f > 110) l.show = 'launched'; }
        if (king && f > 250) { l.show = 'win'; l.y -= Math.round(18 * out(part(f, 250, BREAK)) * ONE); }
        const cx = l.x / ONE, cy = l.y / ONE - h * 0.55; if (f > hit + 20) drawn.push(() => leaks(cx, cy, k, f * 0.006, k > 0.7 ? [...home, '#ffffff'] : V));
        if (f > hit + 20 && f % 6 === 0) burst(cx + rnd(-20, 20), cy + rnd(-20, 20), 4, V, { speed: 3 });
      }
      const cracks = king ? [] : [80, 120, 160]; cracks.forEach((n, i) => cue(n, () => { play('crack', 1, 1.1 - i * 0.12); jolt(6 + i * 3); burst(x, y - h - 8, 14, ['#3a2c44', '#5c4668', '#8a708e'], { speed: 4, glow: 0, grav: 0.2, size: 4, life: 40 }); flash(x, mid, 80 + i * 30, '#b98aff', 10); }));
      if (king) { // the lights in his antlers go home, one by one
        for (let n = 0; n < 6; n++) cue(90 + n * 26, () => { const u = x + (n % 2 ? 1 : -1) * (14 + n * 3), v = y - h - 14 + (n % 3) * 7; play('glass', 0.8, 0.9 + n * 0.08); ring(u, v, 3, 44, 16, home[n % home.length], 1, 3); flash(u, v, 90, home[n % home.length], 14); burst(u, v, 34, [home[n % home.length], '#ffffff'], { speed: 5, grav: -0.05, life: 60, size: 3 }); jolt(5); });
        cue(110, () => say(x, y - h - 34, 'I only wanted to stay.', '#d9b8ff', 54)); cue(262, () => { say(x, y - h - 40, 'Take only... what you need.', '#ffffff', 58); play('night', 1); }); cue(330, () => { play('crack', 1, 0.7); jolt(12); flash(x, mid, 200, '#ffffff', 14); });
      }
      // 3. Apart
      cue(BREAK, () => {
        shatter(l.kind, Acting.acts[l.kind][king ? 'win' : 'launched'].keys[0], -d, x, y - (king ? 18 : 26));
        flash(x, mid, 460, '#ffffff', 22); flash(x, mid, 520, home[0], 40); for (let n = 0; n < 5; n++) ring(x, mid, 8, 130 + n * 70, 26 + n * 9, n % 2 ? home[n % home.length] : '#ffffff', 1, 7); burst(x, mid, 160, [...home, '#ffffff'], { speed: 13, life: 70, size: 4, grav: 0.05 }); jolt(34); punch(0.12); play('boom-big', 1); play('crater-big', 1); play('glass', 1);
      });
      if (f >= BREAK) {
        l.hidden = 1; const long = king ? 220 : 130, r = part(f, BREAK, BREAK + long);
        if (r < 1) rush(x, mid, r, home); drawn.push(() => bloom(x, y, r, home));
        if (f < FREE) { const q = 1 - part(f, BREAK + 60, FREE); drawn.push(() => { glow(x, mid, 20 + 6 * Math.sin(f * 0.2), home[0], 0.35 * q); glow(x, mid, 11, '#ffffff', 0.8 * q); }); }
      }
      cue(BREAK + 30, () => { play('calm', 1); say(clamp(x, 110, 454), mid - 50, 'The magic goes home', home[0], 60); });
      // 4. Who was inside
      if (f >= FREE) {
        const t = f - FREE;
        if (!king) { l.hidden = 0; l.kind = b.soul; l.health = l.maxHealth; l.show = t > 70 ? 'win' : undefined; l.vx = 0; l.vy = 0; if (t < 66) arrive(l, t, (n, does) => cue(FREE + n, does), -d, x, y, Skins.look(b.soul, 0)); } else {
          const walk = Math.max(0, t - 130), way = x < 282 ? 1 : -1; drawn.push(() => { glow(x + way * walk * 0.7, y - 16, 26, '#fff0c8', 0.18); deer(x + way * walk * 0.7, y, way, walk, t > 50); });
        }
        cue(FREE + 2, () => { ring(x, y, 6, 90, 24, '#ffffff', 0.3, 4); flash(x, y - 20, 150, home[0], 20); });
      }
      const dark = f < BREAK ? 0.3 + 0.48 * part(f, hit, hit + 60) : 0.78 * (1 - part(f, BREAK, BREAK + 60));
      const cam = f < hit + 30 ? { x: (w.x / ONE + x) / 2, y: mid - 8, z: 1.35 } : f < BREAK ? { x, y: mid, z: 1.35 + 0.5 * k } : f < FREE ? { x: 282, y: 135, z: 1 } : { x, y: y - 40, z: king ? 1.5 : 1.7 };
      return { cam, dark, night: '#0a0618', named: f >= FREE + 60 ? (king ? 'The wild is free' : `${b.name} is free!`) : '', going: f > hit + 60 && f < BREAK - 10 ? b.title : '' };
    }
    return { effect, follow, over, thing, fall, clear() { shards = []; } };
  }
  root.BossArt = { create };
})(self);
