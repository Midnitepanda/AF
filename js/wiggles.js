// Mr. Wiggles' specials, and his shield. How to read them: see specials.js, which adds them to everyone else's.
//
// He is always playing fetch with himself. While the shield is out (p.bare) he runs faster and blocks badly.
//   shield.act: 0 flying out, 1 coming home, 2 hanging in the air, 3 spiked down at someone.
(function (root) {
  'use strict';

  const WOLF = 390; // how long the full moon lasts
  const PUP_REST = 420; // how long Little Brother stays away after a hit

  function build(K, { mid, mine, toward2, settle, inside, away }) {
    const { ONE, px, div, clamp, toward, IN, FIGHTERS, MAP } = K;
    const shieldOf = (c) => mine(c, 'shield')[0];
    const near = (a, x, y, far) => Math.abs(a.x - x) + Math.abs(a.y - y) < far * ONE;
    const hop = (p, v) => { p.vy = -px(v); p.ground = 0; p.coyote = 0; };

    const SPECIALS = {
      fetch: {
        name: 'Fetch', total: 26, cool: 200,
        pick: (c) => (c.p.wolf ? 'pounce' : !c.p.bare ? 'fetch' : shieldOf(c) ? 'recall' : null),
        run(c) {
          const { p, t } = c;
          if (!p.ground && t < 12) p.vy = Math.min(p.vy, px(0.6));
          if (t !== 9) return;
          const tilt = (c.input & IN.DOWN ? 1 : 0) - (c.input & IN.JUMP ? 1 : 0); // hold up or down to aim
          c.spawn('shield', p.x + p.face * 14 * ONE, mid(p), { vx: p.face * px(tilt ? 8.4 : 10), vy: tilt * px(5) });
          p.bare = 1; p.fed = 0;
          c.fx('throw');
        },
      },
      // Tap: the shield comes home. Keep holding: he goes to it.
      recall: {
        name: 'Good boy', total: 18, free: 1, follow: 1,
        run(c) {
          const { p, t } = c, o = shieldOf(c);
          if (!p.ground) p.vy = Math.min(p.vy, px(0.8));
          if (p.stage || !o) return;
          if (t >= 9) { c.go('leap'); return; }
          if (!(c.input & IN.SPECIAL)) { p.stage = 1; o.act = 1; o.done = 0; o.age = 1; c.fx('whistle'); }
        },
      },
      leap: {
        name: 'Go get it', total: 60, free: 1, follow: 1,
        hits: [{ at: [6, 60], box: [-18, 26, -4, 36], damage: 50, stun: 38, push: [0.8, 5.6] }],
        run(c) {
          const { p, t } = c, o = shieldOf(c);
          c.hang(); p.drop = 2;
          if (!o) { c.end(); return; }
          if (t < 6) { p.vx = 0; p.vy = 0; p.face = away(p, o); return; }
          if (t === 6) { c.fx('dash', { dir: p.face }); p.ground = 0; p.coyote = 0; }
          if (near(o, p.x, mid(p), 18) || t > 44) {
            o.life = o.age; hop(p, 5); p.vx = div(p.vx, 4); p.drop = 0; p.airJumps = Math.max(p.airJumps, 1); p.airUsed = 0; c.fx('catch'); c.end(); return;
          }
          [p.vx, p.vy] = toward2(o.x - p.x, o.y - mid(p), px(12));
        },
      },
      zoomies: {
        name: 'Zoomies', total: 120, cool: 270,
        // stage 0 runs, 1 skids around, 2 stops. charge counts the turns.
        hits: [{ stage: 0, at: [7, 38], box: [-10, 32, 0, 30], damage: 34, stun: 34, push: [0.7, 4.6] }],
        run(c) {
          const { p, t } = c;
          if (p.stage === 0) {
            if (t < 7) return;
            if (t === 7) c.fx('dust');
            p.vx = p.face * px(p.wolf ? 7 : 6);
            if (c.press & IN.JUMP) { p.buffer = 0; c.go('bite'); return; }
            if (c.dir === -p.face && p.charge < 2 && t > 10) { p.stage = 1; p.time = 0; p.charge++; c.fx('skid'); return; }
            if (t >= 38 || p.wall === p.face) { p.stage = 2; p.time = 0; c.fx('skid'); }
          } else if (p.stage === 1) {
            p.vx = toward(p.vx, 0, px(0.8));
            if (t === 9) { p.face = -p.face; p.stage = 0; p.time = 6; p.bits = 0; }
          } else { p.vx = toward(p.vx, 0, px(0.5)); if (t >= 12) c.end(); }
        },
      },
      bite: {
        name: 'Flying bite', total: 34, cool: 240,
        hits: [{ at: [4, 18], box: [-4, 36, 0, 36], damage: 62, stun: 42, push: [2.4, -6.4], bounce: 1 }],
        run(c) {
          const { p, t } = c;
          if (t === 1) { hop(p, 5.2); p.vx = p.face * px(6.4); c.fx('dust'); }
          if (t < 18) p.vx = p.face * px(6);
        },
      },
      fang: {
        name: 'Rising fang', total: 44, cool: 240, rises: 1, safe: [2, 6],
        hits: [
          { stage: 0, at: [5, 16], box: [-16, 32, 0, 62], damage: 64, stun: 40, push: [0.5, 7] },
          { stage: 1, at: [2, 12], box: [-24, 28, -4, 54], damage: 46, stun: 40, push: [0.5, 5.6] },
        ],
        run(c) {
          const { p, t } = c, o = shieldOf(c);
          if (!p.stage && t === 5) { hop(p, 8.2); p.vx = p.face * px(1.3); c.fx('dust'); }
          // Kicks off the shield: he goes up, the shield goes down.
          if (!p.stage && t > 6 && o && o.act !== 1 && near(o, p.x, mid(p), 40)) {
            p.stage = 1; p.time = 0; p.bits = 0; hop(p, 8.4); p.airJumps = Math.max(p.airJumps, 1); p.airUsed &= ~3;
            Object.assign(o, { act: 3, vx: p.face * px(1.4), vy: px(11), done: 0 });
            c.fx('kickoff'); return;
          }
          if (p.stage && t >= 26) c.end();
        },
      },
      dig: {
        name: 'Dig', total: 200, cool: 300,
        hits: [{ stage: 1, at: [1, 10], box: [-22, 22, -4, 52], damage: 76, stun: 44, push: [0.4, 7.6], out: 1 }],
        run(c) {
          const { p, t } = c;
          if (p.stage) { p.vx = toward(p.vx, 0, px(0.2)); if (t >= 26) c.end(); return; }
          if (t < 12) { p.vx = 0; if (t % 4 === 1) c.fx('scoop'); return; }
          if (t === 12) { p.hidden = 1; p.wantFor = 0; c.fx('under'); if (p.c_hole) c.spawn('hole', p.x, p.y - 3 * ONE, {}); }
          // Under the floor. The mound of dirt shows where he is.
          p.vx = c.dir * px(4.8);
          if (c.dir) p.face = c.dir;
          const next = p.x + p.vx;
          if (p.ground === 2 && !K.floorBetween(next, p.y, p.y) || p.ground === 1 && K.groundAt(next) > MAP.ground * ONE || p.ground === 3 && next > (MAP.cliffTop.x1 - 6) * ONE) p.vx = 0;
          if (p.ground && t < 78 && !(t > 22 && c.press & (IN.SPECIAL | IN.JUMP | IN.LIGHT | IN.HEAVY))) return;
          p.hidden = 0; p.stage = 1; p.time = 0; p.wantFor = 0; p.buffer = 0; p.vx >>= 2; hop(p, 7.6); c.fx('burst');
        },
      },
      // In the air: a nosedive that goes straight into the floor.
      nosedive: {
        name: 'Nosedive', total: 100, cool: 300,
        hits: [{ at: [9, 99], box: [-16, 20, -14, 24], damage: 52, stun: 42, push: [0.6, -7.6], bounce: 1, out: 1 }],
        run(c) {
          const { p, t } = c;
          c.hang();
          if (t < 9) { p.vy = -px(1); p.vx = toward(p.vx, 0, px(0.4)); return; }
          p.vy = px(10); p.vx = p.face * px(2);
          if (p.ground) { c.go('dig'); p.time = 11; }
        },
      },
      howl: {
        name: 'Howl', total: 44, cool: 300,
        run(c) {
          const { p, t } = c, o = shieldOf(c);
          c.hover(); p.vx = toward(p.vx, 0, px(0.5));
          if (t !== 14) return;
          c.spawn('bark', p.x + p.face * 8 * ONE, mid(p), {}); c.fx('howl');
          if (p.c_pack) for (const n of [0, 1]) c.spawn('pack', inside(p.x - p.face * (40 + n * 46) * ONE), (MAP.ground - 15) * ONE, { vx: p.face * px(6.6), wait: 8 + n * 12, slot: n });
          if (o) { o.rung = 30; c.spawn('bell', o.x, o.y, {}); } // the shield rings along
        },
      },
      pounce: {
        name: 'Pounce', total: 34, cool: 70, follow: 0,
        hits: [{ at: [7, 20], box: [-8, 40, -4, 40], damage: 70, stun: 40, push: [2.2, 5] }],
        run(c) {
          const { p, t } = c;
          if (t < 6) p.vx = 0;
          if (t === 6) { hop(p, 3.6); p.vx = p.face * px(9); c.fx('dash', { dir: p.face }); }
          if (t > 6 && t < 18) p.vx = p.face * px(8.4);
        },
      },
      moonrise: {
        name: 'Full moon', total: 72, safe: [1, 60], isSuper: 1,
        run(c) {
          const { p, t } = c;
          c.hang(); p.vx = 0; p.vy = 0;
          if (t === 6) c.spawn('fullmoon', 282 * ONE, 66 * ONE, {});
          if (t !== 40) return;
          become(c.s, p, c.spawn); c.fx('transform');
        },
      },
    };

    // The wolf comes out.
    function become(s, p, spawn) {
      const i = s.players.indexOf(p);
      for (const o of s.things) if (o.maker === i && (o.type === 'shield' || o.type === 'dropped')) o.life = o.age;
      if (!p.wolf) Object.assign(p, { tameQuick: p.quick, tamePower: p.power, tameReach: p.reach, tameRests: p.rests });
      Object.assign(p, { wolf: WOLF, quick: div(p.tameQuick * 74, 100), power: div(p.tamePower * 112, 100), reach: p.tameReach + 8, rests: p.tameRests >> 1, cool0: 0, cool1: 0, cool2: 0, cool3: 0, cool4: 0 });
      spawn('bark', p.x, mid(p), { big: 1, damage: 90, w: 60, h: 46 });
    }

    const THINGS = {
      shield: {
        w: 10, h: 10, life: 900, most: 1, clash: 1, keep: 1, hit: { damage: 36, stun: 26, push: [2, 2.4] },
        broken(k) { k.spawn('dropped', k.o.x, k.o.y, { vx: k.o.vx < 0 ? px(1.6) : -px(1.6), vy: -px(5) }); },
        step(k) {
          const { o, me, foe } = k;
          if (o.rung) o.rung--;
          if (o.act === 1) {
            const dx = me.x - o.x, dy = mid(me) - o.y, speed = Math.min(px(12), px(3) + o.age * 110);
            [o.vx, o.vy] = toward2(dx, dy, speed);
            o.x += o.vx; o.y += o.vy; o.hot = 0;
            // Brings whoever it hits back to him.
            if (!o.done && k.live && k.over(foe)) {
              const r = k.hurt({ damage: 42, stun: 36, push: [Math.abs(dx) > 70 * ONE ? 6.4 : 3, 3.6], any: 1 }, dx > 0 ? 1 : -1);
              if (r) o.done = 1;
              if (r === 'hit' || r === 'break') me.fed = 1;
              if (r === 'parry') { o.life = o.age; THINGS.shield.broken(k); return; }
            }
            if (Math.abs(dx) + Math.abs(dy) < 20 * ONE) { o.life = o.age; k.fx('catch'); }
            return;
          }
          if (o.act === 2) { // hangs there, turning, until he wants it back
            o.vx = 0; o.vy = 0; o.hot = 0;
            if (o.age > 560) { o.act = 1; o.done = 0; o.age = 1; }
            return;
          }
          const more = me.c_rubber && o.d1 < 3 && o.age < 150; // Rubber Shield
          o.hot = 1; o.x += o.vx; o.y += o.vy;
          const y = o.y >> 8, lo = (K.leftAt(y) + 11) * ONE, hi = (K.rightAt(y) - 11) * ONE, floor = (MAP.ground - 12) * ONE;
          if (o.x < lo && o.vx < 0 || o.x > hi && o.vx > 0) { o.x = clamp(o.x, lo, hi); o.vx = more ? -o.vx : -div(o.vx * 3, 5); o.d1++; o.done = 0; k.fx('clang'); }
          if (o.y < (MAP.ceiling + 12) * ONE) { o.y = (MAP.ceiling + 12) * ONE; o.vy = more ? -o.vy : 0; o.d1++; }
          if (o.act === 3) {
            if (o.y >= floor) { o.y = floor; o.act = 0; o.age = 12; o.vy = -px(4); k.fx('clang'); }
            return;
          }
          if (o.y > floor) { o.y = floor; o.vy = more ? -o.vy : 0; o.d1++; }
          if (o.age > 10 && !more) { o.vx = toward(o.vx, 0, px(0.7)); o.vy = toward(o.vy, 0, px(0.35)); }
          if (!o.vx && !o.vy) o.act = 2;
        },
        onHit(k, r) { const { o } = k; if (r === 'hit' || r === 'break') k.me.fed = 1; if (o.act !== 3 && r === 'parry') { o.life = o.age; THINGS.shield.broken(k); } }, // otherwise it goes right through, so it ends up behind them
      },
      // Knocked out of the air by an attack. He has to go and get it.
      dropped: {
        w: 9, h: 5, life: 420, most: 1,
        step(k) {
          const { o, me } = k, y = o.y >> 8;
          if (!o.stuck) { o.vy = Math.min(o.vy, px(7)); if (o.vy < 0) { o.vy += px(0.35); o.y += o.vy; } else settle(k); o.x = clamp(o.x + o.vx, (K.leftAt(y) + 10) * ONE, (K.rightAt(y) - 10) * ONE); }
          if (o.age > 20 && !me.stun && k.over(me)) { o.life = o.age; k.fx('catch'); }
        },
      },
      bark: {
        w: 40, h: 32, life: 16, most: 2, keep: 1, from: 1, to: 7, hit: { damage: 44, stun: 34, push: [6.2, 3.8], out: 1, splat: 1 },
        step(k) { if (k.o.age < 7) hush(k); },
      },
      bell: { w: 38, h: 34, life: 26, most: 1, keep: 1, from: 9, to: 15, hit: { damage: 38, stun: 34, push: [3.4, 5], out: 1 }, step(k) { if (k.o.age === 9) k.fx('bell'); if (k.o.age > 8 && k.o.age < 16) hush(k); } },
      fullmoon: { w: 1, h: 1, life: WOLF + 34, most: 1 },
      // Wet Dog
      drop: {
        w: 3, h: 3, life: 70, most: 8, clash: 1, hit: { damage: 9, stun: 14, push: [1, 1.6], multi: 1 },
        step(k) { const { o } = k, y = o.y >> 8; o.vy += px(0.24); o.x += o.vx; o.y += o.vy; if (y > MAP.ground - 3 || o.x < K.leftAt(y) * ONE || o.x > K.rightAt(y) * ONE) o.life = o.age; },
      },
      // Holes in the Yard: roots whoever stands in it.
      hole: {
        w: 11, h: 3, life: 540, most: 2, clash: 1,
        step(k) {
          const { o, foe } = k;
          if (o.age < 20 || !foe.ground || foe.wasRooted || !k.live || !k.over(foe)) return;
          if (k.hurt({ damage: 18, stun: 20, push: [0, 0], root: 1, any: 1 }, foe.face)) { o.life = o.age; k.fx('under'); }
        },
      },
      // Little Brother. act: 0 follows him, 1 runs for the shield, 2 jumps at the enemy.
      pup: {
        w: 7, h: 7, life: 0, most: 1, clash: 1,
        step(k) {
          const { o, s, me, foe } = k, foot = o.y + o.h * ONE, y = o.y >> 8, lost = s.things.find((q) => q.type === 'dropped' && q.maker === o.maker && q.stuck);
          if (o.act !== 2) o.act = lost ? 1 : 0;
          const goal = lost || (Math.abs(foe.x - o.x) < 70 * ONE && Math.abs(foe.y - foot) < 40 * ONE ? foe : { x: me.x - me.face * 24 * ONE, y: me.y }), dx = goal.x - o.x;
          if (o.act !== 2) {
            o.vx = toward(o.vx, Math.abs(dx) < 10 * ONE ? 0 : (dx > 0 ? 1 : -1) * px(lost ? 4.6 : 3.2), px(0.4));
            if (dx) o.face = dx > 0 ? 1 : -1;
          }
          o.vy = Math.min(o.vy + px(0.42), px(8));
          o.x = clamp(o.x + o.vx, (K.leftAt(y) + 8) * ONE, (K.rightAt(y) - 8) * ONE);
          const floor = K.floorBetween(o.x, foot, foot + o.vy), ground = foot + o.vy >= MAP.ground * ONE && K.groundAt(o.x) === MAP.ground * ONE, low = o.x <= (K.leftAt((foot >> 8) + 4) + 8) * ONE;
          if (o.y > (MAP.ground + 50) * ONE) { o.x = me.x; o.y = me.y - 40 * ONE; o.vy = 0; } // fell off the map: back to his big brother
          o.stuck = o.vy >= 0 && (ground || floor || low) ? 1 : 0;
          if (o.stuck) { if (ground || floor) o.y = ((ground ? MAP.ground : floor.y) - o.h) * ONE; o.vy = 0; if (o.act === 2 && o.age - o.held > 4) o.act = 0; } else o.y += o.vy;
          if (lost && Math.abs(dx) < 14 * ONE && Math.abs(lost.y - o.y) < 16 * ONE) { // Fetched! It flies back to his big brother.
            lost.life = lost.age; k.spawn('shield', o.x, o.y - 6 * ONE, { act: 1, vx: 1 }); k.fx('whistle'); return;
          }
          const high = goal.y < foot - 30 * ONE, near = Math.abs(foe.x - o.x) < 46 * ONE && Math.abs(mid(foe) - o.y) < 40 * ONE;
          if (o.stuck && !o.act && near && k.live && !foe.stun && o.age - o.held > 130) { o.act = 2; o.held = o.age; o.done = 0; o.vx = away(o, foe) * px(4.4); o.vy = -px(3.6); o.face = away(o, foe); } else if (o.stuck && high && o.age % 24 === 0) o.vy = -px(8.4);
          if (o.act === 2 && !o.done && k.over(foe) && k.hurt({ damage: 24, stun: 22, push: [0.8, 2.4] }, o.face)) o.done = 1;
        },
      },
      // Call of the Pack
      pack: {
        w: 15, h: 13, life: 110, most: 2, clash: 1, keep: 1, hit: { damage: 32, stun: 34, push: [2.6, 4.2] },
        step(k) { const { o } = k, y = o.y >> 8; if (o.age < 8 + o.slot * 12) return; o.time = 8 + (o.age % 30); o.x += o.vx; if (o.x < (K.leftAt(y) + 12) * ONE || o.x > (K.rightAt(y) - 12) * ONE) o.life = o.age; },
      },
    };
    // The noise breaks shots and traps, and sends the dung ball back.
    function hush(k) {
      const { o, s } = k;
      s.things = s.things.filter((q) => {
        if (q.maker === o.maker || Math.abs(q.x - o.x) > (o.w + q.w) * ONE || Math.abs(q.y - o.y) > (o.h + q.h) * ONE || q.ride) return true;
        if (q.type === 'dung' && !k.foe.trapped) { q.owner = o.maker; q.hot = 1; q.age = 0; q.wait = 10; q.vx = away(o, q) * px(7); q.vy = -px(2); return true; }
        return !K.breakable(q.type);
      });
    }

    // Once per step: whether he has his shield, turning back into a dog, and what his cards do on their own.
    function tend(s, i, say, spawn) {
      const p = s.players[i], out = s.things.some((o) => o.maker === i && (o.type === 'shield' || o.type === 'dropped' || o.type === 'glob' && o.stuck)) || s.players[1 - i].ate ? 1 : 0;
      if (p.caught) p.caught--;
      if (p.bare && !out && !p.wolf) {
        p.caught = 14;
        if (p.c_good && p.fed && p.health > 0) { p.health = Math.min(p.maxHealth, p.health + 28); say('heal'); } // Good Boy
        p.fed = 0;
      }
      p.bare = out;
      if (p.c_wet && p.move && p.time === 4 && K.moveOf(p.kind, p.move).id === 'air') for (const v of [-5, -3, -1, 1, 3, 5]) spawn('drop', p.x + v * 3 * ONE, mid(p) - 6 * ONE, { vx: px(v), vy: -px(5 - Math.abs(v) * 0.5) });
      if (p.c_pup) {
        const here = s.things.some((o) => o.maker === i && o.type === 'pup');
        if (p.pup && !here) { p.pup = 0; p.pupRest = PUP_REST; }
        if (p.pupRest) p.pupRest--; else if (!here && s.phase < 2) { p.pup = 1; spawn('pup', p.x - p.face * 20 * ONE, p.y - 7 * ONE, {}); }
      }
      if (p.c_last && !p.howled && !p.wolf && !p.stun && !p.move && p.health > 0 && p.health * 4 < p.maxHealth && s.phase === 1) { // Last Howl
        p.howled = 1; p.mercy = Math.max(p.mercy, 30); become(s, p, spawn); spawn('fullmoon', 282 * ONE, 66 * ONE, {}); say('fx', { fx: 'transform' });
      }
      if (!p.wolf || --p.wolf) return;
      Object.assign(p, { quick: p.tameQuick, power: p.tamePower, reach: p.tameReach, rests: p.tameRests });
      say('calm');
    }

    return { SPECIALS, THINGS, tend, slots: [['fetch', 'fetch'], ['zoomies', 'bite'], ['fang', 'fang'], ['dig', 'nosedive'], ['howl', 'howl']], super: 'moonrise' };
  }

  const api = { build, WOLF };
  if (typeof module !== 'undefined') module.exports = api; else root.Wiggles = api;
})(typeof self !== 'undefined' ? self : this);
