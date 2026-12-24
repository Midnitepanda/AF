// What Saffron leaves in the arena: flying masks, foxfire, ghosts that hit late, and copies for the super. render.js calls these.
// Each function gives back 1 when it took care of something, so render.js doesn't look any further.
(function (root) {
  'use strict';
  const { Skins, Puppet } = root, { ONE, MAP } = root.Sim, { LATE } = root.Fox, TAU = Math.PI * 2, INK = '#0c0a18';
  function create(T) {
    const { g, lit, burst, ring, line, flash, say, jolt, punch, poly, outline, ngon, crater, rnd, pick, skinOf, add, now } = T;
    const look = (i) => Skins.look('fox', skinOf(i)), RED = '#e02c48', ICE = '#d8f4ff', TINT = ['', RED, ICE];
    const put = (x, y, a, k, pts) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([u, v]) => [x + (u * c - v * s) * k, y + (u * s + v * c) * k]); };
    // A flame that leans the way it goes
    function fire(x, y, r, c, a = -Math.PI / 2, n = 0) {
      const w = Math.sin(now() * 0.4 + n) * 0.16, P = [[-0.7, 0], [-0.5, -0.7], [0.4, -0.6], [1.5, w], [0.4, 0.6], [-0.5, 0.7]];
      poly(g, put(x, y, a, r * 1.2, P), INK); poly(g, put(x, y, a, r, P), c.base); poly(lit, put(x, y, a, r, P), c.magic, 0.8); poly(lit, put(x, y, a, r * 0.55, P), c.hot);
    }
    const ONI = [[-7, -6], [-5, -14], [-2, -8], [2, -8], [5, -14], [7, -6], [7, 3], [4, 8], [-4, 8], [-7, 3]], GHOST = [[-6, -7], [0, -10], [6, -7], [6, 2], [0, 10], [-6, 2]];
    function face(kind, x, y, a, k) {
      if (!kind) return;
      const S = kind === 1 ? ONI : GHOST; poly(g, put(x, y, a, k * 1.18, S), INK); poly(g, put(x, y, a, k, S), kind === 1 ? RED : ICE);
      if (kind === 1) for (const q of [-1, 1]) poly(g, put(x, y, a, k, [[q * 5, -14], [q * 7, -7], [q * 2.4, -8]]), '#ffca48');
      for (const q of [-1, 1]) poly(g, put(x, y, a, k, [[q * 1.4, -2], [q * 5, -4], [q * 4, 1]]), INK);
      poly(g, put(x, y, a, k, kind === 1 ? [[-4, 3], [4, 3], [3, 6], [-3, 6]] : [[-1.6, 3], [1.6, 3], [0, 7]]), INK);
    }
    const embers = (x, y, n, c, more) => burst(x, y, n, [c.hot, c.magic, c.light], Object.assign({ speed: 3, life: 24, grav: -0.05, size: 2 }, more));
    function effect(e, x, y, c, me) {
      const feet = me.y / ONE, d = e.dir || me.face;
      switch (e.fx) {
        case 'masked': { const tint = TINT[e.act] || c.light; ring(x, y - 8, 4, 34, 13, tint, 1, 3); burst(x, y - 8, 20, [tint, c.hot, '#ffffff'], { speed: 3.6, life: 22 }); jolt(3); return 1; }
        case 'fan': for (const v of [0, 1, 2]) line(x + (v - 1) * 12, feet - 8, -Math.PI / 2, 50, 12, v % 2 ? '#ffffff' : c.magic, 2); embers(x, feet, 14, c, { angle: -Math.PI / 2, spread: 1.6 }); return 1;
        case 'stamp': crater(x, feet, c); burst(x, feet, 16, ['#7a5a3a', RED, '#ffca48'], { speed: 4, angle: -Math.PI / 2, spread: 2.2, grav: 0.22, glow: 0 }); jolt(6); return 1;
        case 'vanish': burst(x, y, 26, [ICE, c.magic, '#ffffff'], { speed: 2.4, life: 32, grav: -0.03, size: 3 }); ring(x, y, 20, 3, 12, ICE, 1, 2); return 1;
        case 'chilled': ring(x, y, 24, 6, 14, ICE, 1, 2); return 1;
        case 'late': ring(x, y, 4, e.act ? 44 : 28, 13, ICE, 1, 3); line(x, y, rnd(-0.8, 0.8), 70, 10, '#ffffff', 3); burst(x, y, 16, [ICE, c.magic, '#ffffff'], { speed: 4 }); jolt(e.act ? 5 : 2); return 1;
        case 'lit': ring(x, y, 3, 32, 13, c.hot, 1, 2); embers(x, y, 18, c); return 1;
        case 'stole': say(x, y - 30, 'Mine!', '#ffca48', 50); for (let k = 0; k < 14; k++) add({ x, y, vx: -d * rnd(1, 4), vy: rnd(-3, 0), life: 30, color: pick(['#ffca48', '#fff0b0', c.hot]), grav: 0.1, drag: 1, glow: 1, size: 3 }); jolt(3); return 1;
        case 'masque': flash(x, y, 170, c.magic, 18); for (const [r, q] of [[120, c.hot], [90, RED], [60, ICE]]) ring(x, y, 6, r, 24, q, 1, 4); embers(x, y, 44, c, { speed: 6, life: 36 }); jolt(12); punch(0.05); return 1;
        case 'bonfire': flash(x, y, 220, c.magic, 20); ring(x, y, 8, 130, 22, c.hot, 1, 5); embers(x, y, 70, c, { speed: 8, angle: -Math.PI / 2, spread: 2.6, life: 44, size: 4 }); jolt(18); punch(0.08); return 1;
      }
      return 0;
    }
    function follow(p, x, y, c, m, s) {
      const id = m && m.id, dust = (color, more) => add(Object.assign({ x: x - p.face * rnd(12, 26), y: y - rnd(4, 30), vx: -p.face * rnd(0, 0.6), vy: -rnd(0.3, 1), life: 20, color, grav: -0.02, drag: 1, glow: 1, size: 2 }, more));
      if (!p.hidden && s.frame % (Math.abs(p.vx) > ONE ? 3 : 7) === 0) dust(p.mask === 1 ? pick([RED, '#ffca48']) : p.mask === 2 ? ICE : pick([c.hot, c.magic, c.light])); // the tails never go out
      if ((id === 'drift' || p.hidden) && s.frame % 2) dust(ICE, { x: x + rnd(-10, 10), size: 3 });
      if (id === 'charge' && p.time > 9 && p.time < 28) burst(x - p.face * 14, y, 2, [RED, '#ffca48', '#7a5a3a'], { speed: 2, angle: -Math.PI / 2, spread: 1.6, grav: 0.1 });
    }
    const MINE = { mask: 1, haunt: 1, flame: 1, blaze: 1, double: 1, bonfire: 1 };
    function trail(o, x, y) {
      if (!MINE[o.type]) return 0;
      const c = look(o.maker);
      if (o.type === 'flame' || o.type === 'mask' || o.type === 'double') burst(x, y, 1, o.act === 1 ? [RED, '#ffca48'] : o.act === 2 ? [ICE] : [c.hot, c.magic], { speed: 0.5, life: 18, grav: -0.03, size: 2 });
      return 1;
    }
    function over() {}
    let doll = null;
    function thing(o, x, y, c, me, left) {
      if (!MINE[o.type]) return 0;
      const f = now(); c = look(o.maker);
      switch (o.type) {
        case 'mask': if (o.act) face(o.act, x, y, o.age * 0.34 * (o.face || 1), 1.05); else fire(x, y, 9, c, Math.atan2(o.vy, o.vx)); break;
        case 'haunt': { const u = Math.min(1, o.age / LATE); if (u >= 1) break; const r = 26 - u * 20; lit.globalAlpha = 0.3 + u * 0.6; outline(lit, ngon(x, y, r, 6, f * 0.06), ICE, 1); lit.globalAlpha = 1; face(2, x, y - 26 - Math.sin(f * 0.2) * 2, 0, 0.55); break; }
        case 'flame': fire(x, y, 6 * Math.min(1, o.age / 6), c, o.vx || o.vy ? Math.atan2(o.vy, o.vx) : -Math.PI / 2, o.slot * 2); break;
        case 'blaze': { const u = Math.max(0, o.age - o.slot) / Math.max(1, o.life - o.slot), h = Math.sin(Math.min(1, u * 1.4) * Math.PI) * 24; if (h > 1) { poly(g, [[x - 9, y + 17], [x - 5, y + 17 - h * 0.6], [x, y + 17 - h], [x + 6, y + 17 - h * 0.5], [x + 9, y + 17]], '#8e1430'); poly(lit, [[x - 6, y + 17], [x - 2, y + 17 - h * 0.7], [x + 1, y + 17 - h * 0.9], [x + 6, y + 17]], RED); poly(lit, [[x - 3, y + 17], [x, y + 17 - h * 0.6], [x + 3, y + 17]], '#ffca48'); } break; }
        case 'double': {
          doll = doll || Puppet.create(1);
          doll.draw('fox', Puppet.pose('fox', { body: [30, 6, 2], head: -20, armF: [4, 1.3], foreF: [0, 1.2], armB: [-12, 1.2], foreB: [-10, 1.2], FF: [24, -8, -10], FB: [-32, -10, 50], tail1: 200, tail2: 186, tail3: 172, maskOni: o.act === 1 ? 1 : 0, maskGhost: o.act === 2 ? 1 : 0 }), o.vx < 0 ? -1 : 1, null, skinOf(o.maker));
          g.globalAlpha = Math.min(1, left / 5) * 0.9; g.drawImage(doll.canvas, Math.round(x) - Puppet.OX, Math.round(y + 18) - Puppet.OY); g.globalAlpha = 1; lit.globalAlpha = 0.6; lit.drawImage(doll.glow, Math.round(x) - Puppet.OX, Math.round(y + 18) - Puppet.OY); lit.globalAlpha = 1; break;
        }
        case 'bonfire': { const u = o.age / o.life, r = 40 * Math.min(1, o.age / 6) * (1 - Math.max(0, u - 0.5) * 1.6); for (let k = 0; k < 9; k++) { const a = (k * TAU) / 9 + f * 0.03; fire(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.42, c, -Math.PI / 2, k); } fire(x, y + 10, r * 0.9, c); break; }
      }
      return 1;
    }
    return { effect, follow, trail, over, thing, face };
  }
  root.FoxArt = { create };
})(self);
