// Saffron's specials: a fox who fights in masks. How to read them: see specials.js, which adds them to everyone else's.
//
//   p.mask: 0 none, 1 the Oni, 2 the Ghost. Each special has a version for each of them.
//   Oni: slower, stronger, and heavies shrug off hits (see land in sim.js). Ghost: every hit lands again a moment later (haunt).
//   p.ownQuick, p.ownPower: Saffron's numbers without a mask. p.echoed: this attack already left a haunt.
//   What the cards add: look for c_ and the card's id (js/cards.js).
(function (root) {
  'use strict';
  const LATE = 34; // how long a ghost waits to hit again

  function build(K, { mid, mine, toward2, inside, away }) {
    const { ONE, px, div, clamp, toward, IN, MAP } = K;
    const lift = (p, v) => { p.vy = -px(v); p.ground = 0; p.coyote = 0; };
    const refresh = (p) => { p.airJumps = Math.max(p.airJumps, 1); p.airUsed = 0; p.airHits = 0; };
    const by = (...names) => (c) => names[c.p.mask];
    const off = (o) => { const y = o.y >> 8; return o.x < K.leftAt(y) * ONE || o.x > K.rightAt(y) * ONE || y > MAP.ground || y < MAP.ceiling - 10; };
    function wear(p, mask) {
      if (!p.mask) { p.ownQuick = p.quick; p.ownPower = p.power; }
      p.mask = mask;
      p.quick = mask === 1 ? div(p.ownQuick * 118, 100) : p.ownQuick;
      p.power = mask === 1 ? div(p.ownPower * 125, 100) : mask === 2 ? div(p.ownPower * 82, 100) : p.ownPower;
    }

    const SPECIALS = {
      // The old mask flies off, turns around and comes back.
      mask: {
        name: 'Change masks', total: 20, cool: 80, free: 1,
        run(c) {
          const { p, t } = c;
          c.hover();
          if (t !== 7) return;
          const old = p.mask;
          wear(p, (old + 1) % 3);
          for (const v of p.c_sleight ? [-2, 2] : [0]) c.spawn('mask', p.x + p.face * 12 * ONE, mid(p) - 6 * ONE, { act: old, vx: p.face * px(8.6), vy: px(v), damage: [24, 52, 28][old] });
          if (p.c_quickchange) p.mercy = Math.max(p.mercy, 14);
          c.fx('masked', { act: p.mask });
        },
      },
      // Bare: three steps, one press each
      dance: {
        name: 'Fan dance', total: 26, cool: 200, safe: [2, 7],
        pick: by('dance', 'charge', 'drift'),
        hits: [{ at: [4, 11], box: [-16, 26, -4, 36], damage: 30, stun: 30, push: [0.8, 3], out: 1 }],
        run(c) {
          const { p, t } = c;
          c.hang(); p.vy = 0;
          if (t === 3) c.fx('dash', { dir: p.face });
          p.vx = t < 3 ? 0 : t < 11 ? p.face * px(10.5) : toward(p.vx, 0, px(1.2));
          if (c.press & IN.SPECIAL && t > 4) p.again = 1;
          if (p.again && t >= 13 && p.charge < 2) { const n = p.charge + 1; p.face = c.dir || away(p, c.foe); c.go('dance', 0); p.charge = n; p.again = 0; }
        },
      },
      charge: {
        name: 'Oni charge', total: 44, cool: 240, armor: [2, 28],
        hits: [{ at: [10, 27], box: [-10, 34, -4, 42], damage: 88, stun: 42, push: [6.6, 3.6], splat: 1, breaks: 1 }],
        run(c) { const { p, t } = c; if (t === 9) c.fx('stamp'); if (t < 9) p.vx = -p.face * px(0.8); else if (t < 28) p.vx = p.face * px(6.2); },
      },
      // Straight through them. They feel it later
      drift: {
        name: 'Ghost walk', total: 30, cool: 220, safe: [2, 20],
        run(c) {
          const { p, t, foe } = c;
          c.hang(); p.vy = 0;
          p.vx = t < 3 ? 0 : t < 19 ? p.face * px(8) : toward(p.vx, 0, px(1.4));
          if (!p.marked && t > 3 && t < 20 && Math.abs(foe.x - p.x) < 20 * ONE && Math.abs(foe.y - p.y) < 40 * ONE) { p.marked = 1; c.spawn('haunt', foe.x, mid(foe), { damage: 66, act: 1 }); c.fx('chilled', { x: foe.x, y: mid(foe) }); }
        },
      },
      flip: {
        name: 'Tail flip', total: 36, cool: 230, rises: 1, safe: [1, 5],
        pick: by('flip', 'uproot', 'waft'),
        hits: [{ at: [4, 9], box: [-26, 32, -4, 48], damage: 34, stun: 32, push: [0.6, 6.4], out: 1 }, { at: [13, 18], box: [-28, 28, -8, 50], damage: 34, stun: 34, push: [1.6, 5], out: 1 }],
        run(c) { const { p, t } = c; if (t === 4) { lift(p, 7.4); c.fx('fan'); } if (t > 4) p.vx = toward(p.vx, c.dir * px(2.6), px(0.3)); if (t > 28) c.end(); },
      },
      uproot: {
        name: 'Oni uproot', total: 46, cool: 260, rises: 1, armor: [2, 14],
        hits: [{ at: [11, 17], box: [-12, 42, -2, 76], damage: 98, stun: 46, push: [0.6, 8.2], breaks: 1 }],
        run(c) { const { p, t } = c; if (t === 11) { c.fx('stamp'); lift(p, 4.2); } if (t < 11) p.vx = 0; },
      },
      waft: {
        name: 'Ghost rise', total: 40, cool: 240, rises: 1, safe: [3, 24],
        hits: [{ at: [25, 30], box: [-30, 30, -14, 44], damage: 52, stun: 36, push: [1.6, 5], out: 1 }],
        run(c) {
          const { p, t } = c;
          c.hang();
          if (t === 3) { p.ground = 0; p.coyote = 0; p.hidden = 1; c.fx('vanish'); }
          p.vy = t < 3 ? 0 : t < 22 ? -px(5) : 0; p.vx = t > 3 && t < 22 ? c.dir * px(4) : 0;
          if (t === 24) { p.hidden = 0; refresh(p); p.face = away(p, c.foe); c.fx('vanish'); }
        },
      },
      flames: {
        name: 'Foxfire', total: 26, cool: 270,
        pick: by('flames', 'stomper', 'sink'),
        run(c) { const { p, t } = c; c.hover(); if (t !== 9) return; const n = p.c_kindling ? 5 : 3; for (let k = 0; k < n; k++) c.spawn('flame', p.x, mid(p), { slot: k, size: n }); c.fx('lit'); },
      },
      stomper: {
        name: 'Oni stomp', total: 42, cool: 280, armor: [2, 16],
        run(c) {
          const { p, t } = c;
          if (!p.ground && t < 16) { c.hang(); p.vy = t < 6 ? 0 : px(10); p.vx = 0; if (t === 15) p.time = 14; return; }
          if (t !== 16) return;
          c.fx('crater');
          for (const g of [-1, 1]) for (let k = 0; k < 3; k++) c.spawn('blaze', inside(p.x + g * (22 + k * 26) * ONE), p.y - 17 * ONE, { wait: k * 5, slot: k * 5 });
        },
      },
      sink: {
        name: 'Behind you', total: 46, cool: 280, safe: [6, 26],
        hits: [{ at: [28, 33], box: [-12, 36, -4, 46], damage: 60, stun: 38, push: [1, 6], breaks: 1 }],
        run(c) {
          const { p, t, foe } = c;
          if (t < 28) { c.hang(); p.vx = 0; p.vy = 0; }
          if (t === 7) { p.hidden = 1; c.fx('vanish'); }
          if (t === 22) { p.face = foe.face; p.x = inside(foe.x - foe.face * 24 * ONE); p.y = foe.y; p.ground = 0; p.coyote = 0; p.face = away(p, foe); }
          if (t === 26) { p.hidden = 0; c.fx('vanish'); }
        },
      },
      // Takes a third of their energy, and keeps their specials away for longer
      pocket: {
        name: 'Pickpocket', total: 32, cool: 260,
        run(c) {
          const { p, t, foe } = c;
          if (t === 6) p.vx = p.face * px(6);
          if (t < 7 || t > 12 || p.marked || Math.abs(foe.y - p.y) > 30 * ONE || (foe.x - p.x) * p.face < -10 * ONE || (foe.x - p.x) * p.face > 38 * ONE) return;
          const r = c.hurt({ damage: 26, stun: 26, push: [1.4, 3.2] }, p.face);
          if (!r) return;
          p.marked = 1;
          if (r !== 'hit' && r !== 'break') return;
          const got = Math.min(100, foe.energy);
          foe.energy -= got; p.energy = Math.min(300, p.energy + Math.max(20, got));
          for (let k = 0; k < 5; k++) if (foe['cool' + k]) foe['cool' + k] += 60;
          if (p.c_pockets) p.health = Math.min(p.maxHealth, p.health + 50);
          c.fx('stole', { x: foe.x, y: mid(foe) });
        },
      },
      masque: {
        name: 'Masquerade', total: 118, safe: [1, 112], isSuper: 1,
        run(c) {
          const { p, t, foe } = c, n = t - 26;
          c.hang(); p.vx = 0; p.vy = 0;
          if (t === 20) c.fx('masque');
          if (n >= 0 && n < 54 && n % 9 === 0) { const k = div(n, 9), way = k % 2 ? -1 : 1; c.spawn('double', foe.x - way * 88 * ONE, foe.y - 18 * ONE, { act: k % 3, vx: way * px(11) }); }
          if (t === 92) c.spawn('bonfire', foe.x, Math.min(foe.y, MAP.ground * ONE) - 40 * ONE, {});
        },
      },
    };

    const THINGS = {
      mask: {
        w: 9, h: 9, life: 74, most: 2, clash: 1, keep: 1, hit: { damage: 30, stun: 28, push: [1.2, 3.4] },
        step(k) {
          const { o, me } = k;
          if (o.age < 26) o.vx = toward(o.vx, 0, px(0.34));
          else { const [vx, vy] = toward2(me.x - o.x, mid(me) - o.y, px(8)); o.vx = vx; o.vy = vy; if (o.age === 26) o.done = 0; if (k.over(me)) o.life = o.age; }
          o.x += o.vx; o.y += o.vy;
        },
        onHit(k, r) {
          if (r !== 'hit' && r !== 'break') return;
          if (k.o.act === 2) k.spawn('haunt', k.foe.x, mid(k.foe), { damage: 30 });
          if (k.me.c_encore) for (let n = 1; n < 5; n++) k.me['cool' + n] = 0; // Encore
        },
      },
      // What the Ghost mask leaves behind: the same hit, late
      haunt: {
        w: 10, h: 14, life: LATE + 8, most: 4,
        step(k) {
          const { o, foe } = k;
          o.x = foe.x; o.y = mid(foe);
          if (o.age !== LATE) return;
          k.fx('late', { act: o.act });
          k.hurt({ damage: o.damage, stun: 28, push: o.act ? [1, 5.4] : [0.6, 3.4], any: 1 }, o.face);
        },
      },
      flame: {
        w: 6, h: 6, life: 170, most: 6, clash: 1, hit: { damage: 20, stun: 22, push: [0.8, 2.8], multi: 1 },
        step(k) {
          const { o, me, foe } = k, go = 34 + o.slot * 9, SPOT = [[26, 0], [8, -28], [-22, -16], [-22, 16], [8, 24]][o.slot % 5];
          if (o.age < go) { o.x += (me.x + SPOT[0] * ONE - o.x) >> 2; o.y += (mid(me) + SPOT[1] * ONE - o.y) >> 2; return; }
          if (o.age === go) { const [vx, vy] = toward2(foe.x - o.x, mid(foe) - o.y, px(6.4)); o.vx = vx; o.vy = vy; }
          o.x += o.vx; o.y += o.vy;
          if (off(o)) o.life = o.age;
        },
      },
      blaze: { w: 11, h: 17, life: 34, most: 6, keep: 1, hit: { damage: 34, stun: 34, push: [1, 5.8] } },
      double: { w: 14, h: 18, life: 18, most: 6, keep: 1, hit: { damage: 25, stun: 30, push: [0, 0.6], hold: 1, multi: 1, quiet: 1 }, step(k) { k.o.x += k.o.vx; } },
      bonfire: { w: 40, h: 46, life: 26, most: 1, keep: 1, from: 6, to: 12, hit: { damage: 116, stun: 50, push: [2, 7.6], breaks: 1, quiet: 1, out: 1 }, step(k) { if (k.o.age === 6) k.fx('bonfire'); } },
    };

    function tend(s, i, say, spawn) {
      const p = s.players[i], foe = s.players[1 - i];
      if (p.c_quickchange && p.cool0 > 1) p.cool0--;
      if (!p.hitIt) { p.echoed = 0; return; }
      if (p.echoed || !p.move) return;
      p.echoed = 1;
      const m = K.moveOf(p.kind, p.move);
      if (m.special) return;
      if (p.mask === 2 || p.mask === 1 && p.c_twofaced) spawn('haunt', foe.x, mid(foe), { damage: div(m.damage * 55, 100) });
      if (p.c_ninetails && m.breaks) spawn('flame', p.x, mid(p), { slot: s.frame % 5, size: 1 });
    }
    return { SPECIALS, THINGS, tend, slots: [['mask', 'mask'], ['dance', 'dance'], ['flip', 'flip'], ['flames', 'flames'], ['pocket', 'pocket']], super: 'masque' };
  }
  const api = { build, LATE };
  if (typeof module !== 'undefined') module.exports = api; else root.Fox = api;
})(typeof self !== 'undefined' ? self : this);
