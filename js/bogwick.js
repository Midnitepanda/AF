// Bogwick's specials: a frog mage with a very long tongue. How to read them: see specials.js, which adds them to everyone else's.
//
//   tongue, p.stage: 0 shooting out, 1 has someone, 2 swinging, 3 pulling himself to a wall, 4 flying at them, 5 rolling it back in.
//   p.tx, p.ty: where the tip of the tongue is.   p.rope: how long it is while he swings.
//   p.belly: 0 empty, 1 full of water, 2 full of someone's shot.   p.ate: 1 when that was Mr. Wiggles' shield.
//   p.swim and p.wade: in the flood, for Bogwick and for everyone else.
(function (root) {
  'use strict';

  const FLOOD = 400, DEEP = 62; // how long the water stays, and how high it gets
  const FULL = 40; // the longest you can hold a cannonball
  const SNACK = 420, HATCH = 330; // Midnight Snack and Tadpoles: how long until the next one
  // A circle in 16 steps, for the tadpoles
  const ROUND = [256, 237, 181, 98, 0, -98, -181, -237, -256, -237, -181, -98, 0, 98, 181, 237];

  function build(K, { mid, mine, toward2, inside }) {
    const { ONE, px, div, clamp, toward, IN, FIGHTERS, MAP } = K;
    const TASTY = (o) => o.type !== 'pup' && !o.ride && (o.type === 'dung' || K.breakable(o.type));
    const lift = (p, v) => { p.vy = -px(v); p.ground = 0; p.coyote = 0; };
    const refresh = (p) => { p.airJumps = Math.max(p.airJumps, 1); p.airUsed = 0; p.airHits = 0; };

    // Swallows the first enemy shot or trap that touches the box. Says if there was one.
    function eat(s, i, x0, x1, y0, y1) {
      const p = s.players[i];
      if (p.trapped || p.belly) return 0;
      const o = s.things.find((q) => q.maker !== i && TASTY(q) && q.x + q.w * ONE >= x0 && q.x - q.w * ONE <= x1 && q.y + q.h * ONE >= y0 && q.y - q.h * ONE <= y1);
      if (!o) return 0;
      s.things = s.things.filter((q) => q !== o);
      o.hot = 0; o.done = 1;
      p.belly = 2; p.ate = o.type === 'shield' || o.type === 'dropped' ? 1 : 0;
      return 1;
    }

    const SPECIALS = {
      // Tap to pull, hold to go there.
      tongue: {
        name: 'Tongue', total: 230, cool: 190, pulls: 1,
        hits: [
          { stage: 2, at: [8, 230], box: [-14, 14, -2, 26], damage: 46, stun: 34, push: [3.2, 4.4], out: 1 },
          { stage: 4, at: [2, 60], box: [-10, 22, -4, 30], damage: 52, stun: 38, push: [1.2, 5.8] },
        ],
        run(c) {
          const { p, t, foe } = c, held = c.input & IN.SPECIAL;
          if (p.stage === 0) {
            c.hang(); p.vx = toward(p.vx, 0, px(0.5)); p.vy = toward(p.vy, 0, px(0.6));
            if (t === 7) {
              const tilt = (c.input & IN.DOWN ? 1 : 0) - (c.input & IN.JUMP ? 1 : 0); // hold up or down to aim
              p.tx = p.x + p.face * 12 * ONE; p.ty = mid(p) - 4 * ONE;
              c.spawn('tongue', p.tx, p.ty, { vx: p.face * px(tilt ? 7.6 : 13), vy: tilt * px(10.6) });
              c.fx('lick');
            }
            if (t > 8 && !mine(c, 'tongue').length) { p.stage = 5; p.time = 0; }
          } else if (p.stage === 1) { // got someone
            c.hang(); p.vx = 0; p.vy = 0; p.tx = foe.x; p.ty = mid(foe);
            if (!foe.stun || foe.trapped) { p.stage = 5; p.time = 0; return; }
            if (t < 7) { foe.vx = 0; foe.vy = -px(0.7); foe.ground = 0; foe.coyote = 0; return; }
            if (t === 7 && held) { p.stage = 4; p.time = 0; p.bits = 0; c.fx('spring'); return; }
            if (Math.abs(foe.x - p.x) > 30 * ONE && t < 36) {
              const [vx, vy] = toward2(p.x + p.face * 22 * ONE - foe.x, p.y - foe.y, px(10));
              foe.vx = vx; foe.vy = vy - px(0.4); foe.ground = 0; foe.coyote = 0;
            } else { foe.vx = 0; foe.vy = -px(3); foe.ground = 0; foe.coyote = 0; foe.stun = Math.max(foe.stun, 26); c.fx('slurp'); c.end(); }
          } else if (p.stage === 2) swing(c, held);
          else if (p.stage === 3) { // to the wall
            c.hang(); p.ground = 0; p.coyote = 0; p.drop = 2;
            const dx = p.tx - p.x, dy = p.ty - mid(p);
            [p.vx, p.vy] = toward2(dx, dy, px(10.5));
            if (Math.abs(dx) + Math.abs(dy) < 24 * ONE || t > 40 || t > 3 && p.wall) { p.vx = 0; p.vy = -px(2.4); refresh(p); c.end(); }
          } else if (p.stage === 4) { // feet first
            c.hang(); p.ground = 0; p.coyote = 0; p.drop = 2; p.tx = foe.x; p.ty = mid(foe);
            if (p.bits & 2 || t > 40 || !foe.stun) { lift(p, 4.6); p.vx = -p.face * px(1.2); p.drop = 0; refresh(p); c.end(); return; }
            foe.vx = 0; foe.vy = -px(0.7); foe.ground = 0; foe.coyote = 0;
            [p.vx, p.vy] = toward2(foe.x - p.x, foe.y - p.y, px(11.5));
          } else { if (!p.ground) p.vy = Math.min(p.vy, px(1)); if (t > 9) c.end(); }
        },
      },
      slide: {
        name: 'Belly slide', total: 120, cool: 250,
        // stage 0 ducks, 1 slides, 2 dives in the air, 3 gets up
        hits: [
          { stage: 1, at: [1, 34], box: [-6, 28, 0, 20], damage: 48, stun: 36, push: [1.2, 5] },
          { stage: 2, at: [5, 100], box: [-4, 24, -4, 22], damage: 40, stun: 32, push: [1.8, 3.6] },
        ],
        run(c) {
          const { p, t } = c;
          if (p.stage === 0) {
            if (!p.ground) { p.stage = 2; p.time = 0; p.vy = -px(2); return; }
            p.vx = 0;
            if (t >= 7) { p.stage = 1; p.time = 0; c.fx('splat'); }
          } else if (p.stage === 1) {
            p.vx = p.face * px(t < 22 ? 6.6 : 6.6 - (t - 22) * 0.25);
            if (p.ground && t % 7 === 2) c.spawn('slime', p.x - p.face * 8 * ONE, p.y - 2 * ONE, { act: t % 3 });
            if (c.press & IN.JUMP) { p.buffer = 0; lift(p, 7); p.vx = p.face * px(4.6); refresh(p); c.fx('spring'); c.end(); return; }
            if (t > 8 && c.press & (IN.LIGHT | IN.HEAVY)) { c.end(); return; }
            if (t >= 34 || p.wall === p.face) { p.stage = 3; p.time = 0; }
          } else if (p.stage === 2) {
            c.hang();
            if (t < 5) { p.vy = -px(1.4); return; }
            p.vx = p.face * px(5.6); p.vy = px(6);
            if (p.ground) { p.stage = 1; p.time = 0; p.bits = 0; c.fx('splat'); }
          } else { p.vx = toward(p.vx, 0, px(0.5)); if (t >= 12) c.end(); }
        },
      },
      cannon: {
        name: 'Cannonball', total: 170, cool: 270, rises: 1, safe: [2, 6],
        // stage 0 goes up and puffs up, 1 comes down, 2 climbs out of the splash. charge: how big he is.
        hits: [
          { stage: 0, at: [5, 14], box: [-14, 16, 0, 40], damage: 28, stun: 30, push: [0.3, 6.4] },
          { stage: 1, at: [6, 160], box: [-17, 17, -12, 24], damage: 52, stun: 42, push: [0.4, -7.4], bounce: 1, out: 1 },
        ],
        run(c) {
          const { p, t } = c;
          if (p.stage === 2) { p.vx = toward(p.vx, 0, px(0.5)); if (t >= 20) c.end(); return; }
          if (p.stage === 1) {
            c.hang();
            if (t < 6) { p.vx = 0; p.vy = -px(0.6); return; }
            p.vx = c.dir * px(1.6); p.vy = px(8.6) + p.charge * 14;
            if (!p.ground) return;
            const more = p.charge + (p.swim ? 14 : 0), w = 30 + more, h = 22 + (more >> 1);
            c.spawn('splash', p.x, p.y - h * ONE, { w, h, damage: 54 + more });
            c.fx('splash', { big: more });
            if (p.c_high) for (const way of [-1, 1]) c.spawn('wave', p.x + way * 20 * ONE, p.y - 13 * ONE, { vx: way * px(5.4) }); // High Tide
            p.stage = 2; p.time = 0; p.charge = 0; return;
          }
          if (t < 5) { p.vx = 0; return; }
          if (t === 5) { lift(p, 8.4); c.fx('spring'); }
          p.vx = toward(p.vx, c.dir * px(2.6), px(0.4));
          if (t < 14 || p.vy < -px(1)) return;
          c.hang(); p.vy = 0;
          if (c.input & IN.SPECIAL && p.charge < FULL) { p.charge++; if (p.charge === FULL) c.fx('puffed'); return; }
          p.stage = 1; p.time = 0;
        },
      },
      lily: {
        name: 'Lily pad', total: 24, cool: 280,
        run(c) {
          const { p, t } = c;
          if (!p.ground && t < 9) p.vy = Math.min(p.vy, px(0.4));
          if (t !== 9) return;
          // From the ground it floats up in front of him, in the air it opens right under his feet.
          const x = p.ground ? inside(p.x + p.face * 34 * ONE) : p.x, y = p.ground ? p.y - 46 * ONE : p.y + 9 * ONE;
          c.spawn('pad', x, Math.min(y, (MAP.ground - 14) * ONE), {}); c.fx('sprout', { x, y });
        },
      },
      gulp: {
        name: 'Gulp', total: 60, cool: 150,
        pick: (c) => (c.p.belly ? 'spit' : 'gulp'),
        run(c) {
          const { p, t } = c;
          c.hover(); p.vx = toward(p.vx, 0, px(0.5));
          if (p.stage) { if (t >= 12) c.end(); return; }
          if (t < 4) return;
          const y = mid(p), near = p.x - p.face * 6 * ONE, far = p.x + p.face * 46 * ONE;
          if (eat(c.s, c.i, Math.min(near, far), Math.max(near, far), y - 28 * ONE, y + 22 * ONE)) { p.stage = 1; p.time = 0; c.fx('gulp', { big: 1 }); return; }
          if (t >= 32) { p.belly = 1; p.stage = 1; p.time = 0; c.fx('gulp'); return; } // nothing to eat, so water it is
          if (t >= 18 && !(c.input & IN.SPECIAL)) c.end();
        },
      },
      spit: {
        name: 'Spit', total: 28, follow: 1,
        run(c) {
          const { p, t } = c;
          c.hover();
          if (t !== 9) return;
          const big = p.belly === 2 ? 1 : 0, tilt = (c.input & IN.DOWN ? 1 : 0) - (c.input & IN.JUMP ? 1 : 0);
          // Three Courses: a smaller one above and below it
          for (const way of p.c_feast ? [-1, 1, 0] : [0]) {
            const side = way ? 1 : 0, r = big ? 13 : 8;
            c.spawn('glob', p.x + p.face * 16 * ONE, mid(p) - 6 * ONE, { vx: p.face * px(big ? 9.4 : 7.6), vy: tilt * px(4.6) - px(0.6) + way * px(2.6), w: side ? r - 3 : r, h: side ? r - 3 : r, damage: div(big ? 92 : 48, side + side + 1), act: big, stuck: side ? 0 : p.ate });
          }
          p.belly = 0; p.ate = 0; p.vx = -p.face * px(big ? 3.4 : 1.6);
          c.fx('spit', { big });
        },
      },
      flood: {
        name: 'The flood', total: 66, safe: [1, 56], isSuper: 1,
        run(c) {
          const { p, t } = c;
          c.hang(); p.vx = 0; p.vy = 0;
          if (t !== 34) return;
          c.spawn('flood', 282 * ONE, MAP.ground * ONE, {});
          for (const way of [-1, 1]) c.spawn('tide', p.x + way * 14 * ONE, (MAP.ground - 30) * ONE, { vx: way * px(7.6) });
          c.fx('flood');
        },
      },
    };

    // On the end of his tongue, like a stone on a string. Let go of special, or jump or attack, to fly off.
    function swing(c, held) {
      const { p, t } = c;
      c.hang(); p.ground = 0; p.coyote = 0; p.drop = 2;
      const least = clamp((MAP.ground - 20) * ONE - p.ty, 34 * ONE, 110 * ONE);
      if (p.rope > least) p.rope = Math.max(least, p.rope - px(3));
      p.vy += px(0.34); p.vx += c.dir * px(0.24);
      let dx = p.x + p.vx - p.tx, dy = mid(p) + p.vy - p.ty;
      const far = Math.floor(Math.sqrt(dx * dx + dy * dy));
      if (far > p.rope) {
        dx = div(dx * p.rope, far); dy = div(dy * p.rope, far);
        p.vx = clamp(p.tx + dx - p.x, -px(9), px(9)); p.vy = clamp(p.ty + dy - mid(p), -px(9), px(9));
      }
      if (Math.abs(p.vx) > px(1)) p.face = p.vx > 0 ? 1 : -1;
      const jumped = c.press & IN.JUMP;
      if (!(t > 10 && !held || jumped || c.press & (IN.LIGHT | IN.HEAVY) || p.wall || t > 210)) return;
      p.buffer = 0; p.drop = 0; p.vx = clamp(div(p.vx * 5, 4), -px(8), px(8)); p.vy = Math.min(p.vy, 0) - px(jumped ? 4.4 : 2.6);
      refresh(p); c.fx('letgo'); c.end();
    }

    const THINGS = {
      tongue: {
        w: 6, h: 6, life: 13, most: 1, clash: 1, hit: { damage: 24, stun: 44, push: [0, 1.6] },
        step(k) {
          const { o, me, s } = k, from = o.y;
          if (me.stun || me.stage || !me.move) { o.life = o.age; return; }
          o.x += o.vx; o.y += o.vy; me.tx = o.x; me.ty = o.y;
          const stick = (stage, x, y) => { me.tx = x; me.ty = y; me.stage = stage; me.time = 0; me.bits = 0; o.life = o.age; k.fx('stick', { x, y }); };
          const hang = (x, y) => { // anything that is too low to swing from, he just pulls himself to
            const dx = x - me.x, dy = y - mid(me);
            me.rope = Math.max(34 * ONE, Math.floor(Math.sqrt(dx * dx + dy * dy)));
            me.vx = me.face * Math.max(Math.abs(me.vx), px(4.4));
            stick(y > (MAP.ground - 54) * ONE ? 3 : 2, x, y);
          };
          if (eat(s, o.maker, o.x - 8 * ONE, o.x + 8 * ONE, o.y - 8 * ONE, o.y + 8 * ONE)) { o.life = o.age; k.fx('gulp', { big: 1, x: me.x, y: mid(me) }); return; }
          const pad = s.things.find((q) => q.type === 'pad' && q.maker === o.maker && Math.abs(q.x - o.x) < (q.w + 6) * ONE && Math.abs(q.y - o.y) < 11 * ONE);
          if (pad) { hang(pad.x, pad.y); pad.zap = 12; return; }
          const y = o.y >> 8, floor = K.floorBetween(o.x, Math.min(from, o.y), Math.max(from, o.y));
          if (floor && o.vy < 0) { hang(o.x, floor.y * ONE); return; }
          if (o.x < K.leftAt(y) * ONE || o.x > K.rightAt(y) * ONE) { stick(3, clamp(o.x, 14 * ONE, 508 * ONE), Math.min(o.y, (MAP.ground - 16) * ONE)); return; }
          if (y >= MAP.ground || floor) o.life = o.age;
        },
        onHit(k, r) { const { me } = k; if ((r === 'hit' || r === 'break') && !me.stun) { me.stage = 1; me.time = 0; } },
      },
      // Runners slip on it. Standing still or rolling is safe.
      slime: {
        w: 11, h: 3, life: 300, most: 8,
        step(k) {
          const { o, foe } = k;
          if (o.age < 8 || foe.slip || !k.live || !foe.ground || foe.stun || Math.abs(foe.vx) < px(1.2) || !k.over(foe)) return;
          const way = foe.vx > 0 ? 1 : -1;
          if (!k.hurt({ damage: 16, stun: 30, push: [1.8, 3.2], any: 1 }, way)) return;
          foe.slip = 100; o.life = o.age; k.fx('slip');
        },
      },
      pad: {
        w: 17, h: 3, life: 480, most: 2, clash: 1,
        step(k) {
          const { o, me, foe } = k, top = o.y - o.h * ONE;
          if (o.zap) o.zap--;
          const lands = (p) => !p.ground && p.vy >= 0 && p.health > 0 && Math.abs(p.x - o.x) < (o.w + 7) * ONE && p.y >= top && p.y - p.vy <= top + px(3);
          const id = me.move ? K.moveOf(me.kind, me.move).id : '';
          if (o.age > 1 && !me.stun && id !== 'tongue' && !(me.prev & IN.DOWN && !me.move) && lands(me)) {
            me.y = top; me.fast = 0; me.rising = 0; me.vy = -px(7.8); refresh(me); o.zap = 14;
            // A cannonball goes straight back up, and comes down bigger.
            if (id === 'cannon' && me.stage === 1) { me.stage = 0; me.time = 6; me.bits = 1; me.vy = -px(8.6); me.charge = Math.min(FULL, me.charge + 20); }
            k.fx('boing', { x: me.x, y: top });
          }
          if (me.c_snap && o.age > 24 && !o.wait && k.live && !k.safe(foe) && Math.abs(foe.x - o.x) < 34 * ONE && Math.abs(mid(foe) - o.y) < 34 * ONE && k.hurt({ damage: 40, stun: 34, push: [1.4, 5], any: 1 }, foe.x < o.x ? -1 : 1)) { // Snapping Lily
            o.wait = 110; o.zap = 14; k.fx('chomp'); return;
          }
          if (o.age < 10 || !lands(foe) || foe.cocoon || foe.trapped) return;
          if (foe.stun) { foe.y = top; foe.vy = -px(6.6); foe.bounce = 0; foe.launched = 1; o.life = o.age; k.fx('boing', { x: foe.x, y: top }); return; }
          // It can't carry anyone else.
          foe.y = top; foe.vy = px(0.9); foe.fast = 0; foe.coyote = 3; o.y += px(0.9);
          if (++o.held > 30) { o.life = o.age; k.fx('plop'); }
        },
      },
      glob: {
        w: 8, h: 8, life: 110, most: 4, clash: 1, hit: { damage: 48, stun: 34, push: [3.6, 3.6], splat: 1 },
        step(k) {
          const { o } = k, y0 = o.y; o.vy = Math.min(o.vy + px(0.07), px(6)); o.x += o.vx; o.y += o.vy;
          const y = o.y >> 8;
          if (y > MAP.ground - 4 || y < MAP.ceiling || o.x < K.leftAt(y) * ONE || o.x > K.rightAt(y) * ONE || o.vy > 0 && K.floorBetween(o.x, y0, o.y)) o.life = o.age;
        },
        broken(k) { burst(k); }, onHit(k) { burst(k); }, onEnd(k) { burst(k); },
      },
      splash: { w: 30, h: 22, life: 20, most: 2, keep: 1, from: 1, to: 7, hit: { damage: 54, stun: 40, push: [2.6, 6.2], out: 1 } },
      tide: {
        w: 16, h: 30, life: 90, most: 2, keep: 1, hit: { damage: 105, stun: 46, push: [5.4, 5.6], breaks: 1, quiet: 1 },
        step(k) { const { o } = k; o.x += o.vx; if (o.x < (K.leftAt(200) - 10) * ONE || o.x > (K.rightAt(200) + 10) * ONE) o.life = o.age; },
      },
      // High Tide
      wave: {
        w: 11, h: 13, life: 34, most: 2, keep: 1, hit: { damage: 38, stun: 34, push: [2.8, 4.6] },
        step(k) { const { o } = k, y = o.y >> 8; o.x += o.vx; if (o.x < K.leftAt(y) * ONE || o.x > K.rightAt(y) * ONE) o.life = o.age; },
      },
      // Midnight Snack: wanders about, now and then changing its mind.
      fly: {
        w: 6, h: 6, life: 0, most: 1, clash: 1,
        step(k) {
          const { o, me, s } = k, turn = (o.age >> 4) * 7 + o.slot, y = o.y >> 8;
          o.vx = toward(o.vx, ROUND[turn & 15] * 2, px(0.12)); o.vy = toward(o.vy, ROUND[(turn * 5 + 3) & 15], px(0.12));
          o.x = clamp(o.x + o.vx, (K.leftAt(y) + 30) * ONE, (K.rightAt(y) - 30) * ONE); o.y = clamp(o.y + o.vy, 90 * ONE, 222 * ONE);
          const lick = s.things.find((q) => q.type === 'tongue' && q.maker === o.maker);
          if (me.health <= 0 || me.stun || !k.over(me) && !(lick && Math.abs(lick.x - o.x) < 16 * ONE && Math.abs(lick.y - o.y) < 16 * ONE)) return;
          me.health = Math.min(me.maxHealth, me.health + 70); o.life = o.age; k.fx('yum');
        },
      },
      // Tadpoles. slot: which side of him it swims on.
      tad: {
        w: 5, h: 5, life: 0, most: 2, clash: 1,
        step(k) {
          const { o, me, foe, s } = k, at = s.frame + o.slot * 64, n = (at >> 3) & 15, u = at & 7, on = (q) => ROUND[q & 15] * (8 - u) + ROUND[(q + 1) & 15] * u;
          const x = me.x + on(n) * 4, y = mid(me) + on(n + 12) * 2; // 32 to the sides, 16 up and down
          o.vx = clamp(x - o.x, -px(9), px(9)); o.vy = clamp(y - o.y, -px(9), px(9)); o.x += o.vx; o.y += o.vy;
          if (o.age < 20 || !k.live || me.health <= 0) return;
          const shot = s.things.find((q) => q.maker !== o.maker && q.type !== 'dung' && TASTY(q) && (q.vx || q.vy) && Math.abs(q.x - o.x) < (q.w + 12) * ONE && Math.abs(q.y - o.y) < (q.h + 12) * ONE);
          if (shot && shot.type !== 'shield') { s.things = s.things.filter((q) => q !== shot); shot.hot = 0; shot.done = 1; o.life = o.age; k.fx('pop'); return; }
          if (!foe.stun && k.over(foe) && k.hurt({ damage: 20, stun: 18, push: [0.8, 1.8], multi: 1 }, foe.x < me.x ? -1 : 1)) { o.life = o.age; k.fx('pop'); }
        },
      },
      // time: how deep it is now
      flood: {
        w: 1, h: 1, life: FLOOD, most: 1,
        step(k) {
          const { o, me, foe } = k;
          o.time = Math.max(0, Math.min(DEEP, o.age * 2, (FLOOD - o.age) * 2));
          const top = (MAP.ground - o.time) * ONE;
          if (mid(me) > top) me.swim = 2;
          if (mid(foe) > top) foe.wade = 2;
        },
      },
    };
    // Mr. Wiggles gets his shield back.
    function dropShield(spawn, foe, x, y, vx) { spawn('dropped', x, y, { owner: foe, maker: foe, vx, vy: -px(4) }); }
    function burst(k) {
      const { o } = k;
      if (o.burst) return;
      o.burst = 1; k.fx('wet', { big: o.act });
      if (o.stuck) dropShield(k.spawn, 1 - o.maker, o.x, o.y, o.vx < 0 ? px(1) : -px(1));
    }

    // Once per step
    function tend(s, i, say, spawn) {
      const p = s.players[i], foe = s.players[1 - i], floor = p.ground ? p.y - 2 * ONE : 0;
      if (p.c_ooze && p.ground && (p.roll && p.roll % 7 === 3 || !p.stood)) spawn('slime', p.x, floor, { act: p.roll % 3 }); // Swamp Feet
      p.stood = p.ground ? 1 : 0;
      if (p.c_snack && s.phase < 2) {
        if (s.things.some((o) => o.type === 'fly' && o.maker === i)) p.snackRest = SNACK;
        else if (p.snackRest) p.snackRest--; else spawn('fly', inside(p.x + (p.x > 282 * ONE ? -150 : 150) * ONE), 150 * ONE, { slot: s.frame & 15 });
      }
      if (p.c_tads && s.phase < 2) for (const slot of [0, 1]) {
        const rest = 'tad' + slot;
        if (s.things.some((o) => o.type === 'tad' && o.maker === i && o.slot === slot)) p[rest] = HATCH;
        else if (p[rest]) p[rest]--; else spawn('tad', p.x, mid(p), { slot });
      }
      if (p.swim) {
        p.swim--;
        if (p.prev & IN.JUMP && !p.stun && !p.move && !p.roll && p.vy > -px(3)) p.vy -= px(0.6); // hold jump to swim up
        for (const n of ['cool0', 'cool1', 'cool2', 'cool3', 'cool4']) if (p[n]) p[n]--; // his magic comes back faster in the water
      }
      if (foe.wade) foe.wade--;
      if (foe.slip) foe.slip--;
      if (p.stun && p.ate) { p.ate = 0; p.belly = 0; dropShield(spawn, 1 - i, p.x, mid(p), 0); say('fx', { fx: 'wet' }); } // hit in the stomach
    }

    return { SPECIALS, THINGS, tend, slots: [['tongue', 'tongue'], ['slide', 'slide'], ['cannon', 'cannon'], ['lily', 'lily'], ['gulp', 'gulp']], super: 'flood' };
  }

  const api = { build, FLOOD, DEEP };
  if (typeof module !== 'undefined') module.exports = api; else root.Bogwick = api;
})(typeof self !== 'undefined' ? self : this);
