// Mr. Wiggles' specials, and his shield. How to read them: see specials.js, which adds them to everyone else's.
//
// He is always playing fetch with himself. While the shield is out (p.bare) he runs faster and blocks badly.
//   shield.act: 0 flying out, 1 coming home, 2 hanging in the air, 3 spiked down at someone.
(function (root) {
  'use strict';

  const WOLF = 390; // how long the full moon lasts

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
          p.bare = 1;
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
          if (t === 12) { p.hidden = 1; p.wantFor = 0; c.fx('under'); }
          // Under the floor. The mound of dirt shows where he is.
          p.vx = c.dir * px(4.8);
          if (c.dir) p.face = c.dir;
          const next = p.x + p.vx;
          if (p.ground === 2 && !K.floorBetween(next, p.y, p.y) || p.ground === 3 && next > (MAP.cliffTop.x1 - 6) * ONE) p.vx = 0;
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
          for (const o of [...mine(c, 'shield'), ...mine(c, 'dropped')]) o.life = o.age;
          if (!p.wolf) p.tame = [p.quick, p.power, p.reach, p.rests];
          const [quick, power, reach, rests] = p.tame;
          Object.assign(p, { wolf: WOLF, quick: div(quick * 74, 100), power: div(power * 112, 100), reach: reach + 8, rests: rests >> 1, cool0: 0, cool1: 0, cool2: 0, cool3: 0, cool4: 0 });
          c.spawn('bark', p.x, mid(p), { big: 1, damage: 90, w: 60, h: 46 }); c.fx('transform');
        },
      },
    };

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
          o.hot = 1; o.x += o.vx; o.y += o.vy;
          const y = o.y >> 8, lo = (K.leftAt(y) + 11) * ONE, hi = (K.rightAt(y) - 11) * ONE, floor = (MAP.ground - 12) * ONE;
          if (o.x < lo && o.vx < 0 || o.x > hi && o.vx > 0) { o.x = clamp(o.x, lo, hi); o.vx = -div(o.vx * 3, 5); o.done = 0; k.fx('clang'); }
          if (o.y < (MAP.ceiling + 12) * ONE) { o.y = (MAP.ceiling + 12) * ONE; o.vy = 0; }
          if (o.act === 3) {
            if (o.y >= floor) { o.y = floor; o.act = 0; o.age = 12; o.vy = -px(4); k.fx('clang'); }
            return;
          }
          if (o.y > floor) { o.y = floor; o.vy = 0; }
          if (o.age > 10) { o.vx = toward(o.vx, 0, px(0.7)); o.vy = toward(o.vy, 0, px(0.35)); }
          if (!o.vx && !o.vy) o.act = 2;
        },
        onHit(k, r) { const { o } = k; if (o.act !== 3 && r === 'parry') { o.life = o.age; THINGS.shield.broken(k); } }, // otherwise it goes right through, so it ends up behind them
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

    // Once per step: whether he has his shield, and turning back into a dog.
    function tend(s, i) {
      const p = s.players[i], out = s.things.some((o) => o.maker === i && (o.type === 'shield' || o.type === 'dropped')) ? 1 : 0;
      if (p.caught) p.caught--;
      if (p.bare && !out && !p.wolf) p.caught = 14;
      p.bare = out;
      if (!p.wolf || --p.wolf) return 0;
      [p.quick, p.power, p.reach, p.rests] = p.tame; p.tame = 0;
      return 1;
    }

    return { SPECIALS, THINGS, tend, slots: [['fetch', 'fetch'], ['zoomies', 'bite'], ['fang', 'fang'], ['dig', 'nosedive'], ['howl', 'howl']], super: 'moonrise' };
  }

  const api = { build, WOLF };
  if (typeof module !== 'undefined') module.exports = api; else root.Wiggles = api;
})(typeof self !== 'undefined' ? self : this);
