// The bosses of the campaign: who they are, how they fight, and the attacks only they have.
//
// Start one with match rules: Sim.create([you, 'victor'], { rules: { ...Boss.rules('wiggles'), map } }). Player 2 becomes the boss
// and moves by itself, inside the rules, so send 0 for its buttons. The match ends like any other, after the boss's long defeat.
//
// Hits hurt a boss but don't stop it. Every hit also wears it down, and once poise is used up it staggers for a while: that's when to go all in.
// Below half health it gets angry: shorter rests, and the attacks with rage: 1 or more join in.
// Like sim.js, this must stay exact: whole numbers only, no Math.random(), no clock. How it all looks is in boss-art.js.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', Attacks = node ? require('./attacks.js') : root.Attacks, Skins = node ? require('./skins.js') : root.Skins;
  // soul: the fighter who was taken over. size: how much bigger than that. fall: how long the defeat takes, after the K.O.
  // plan: [attack, from, to, weight, rage]. from and to: how far away you are, in map pixels. high: also when you're far above.
  const LIST = [
    { id: 'wiggles', chapter: 1, name: 'Mr. Wiggles', title: 'The Moonbitten Knight', kind: 'wigglesBoss', soul: 'wiggles', map: 0, size: 1.65, health: 2900, poise: 420, rest: 74, speed: 58, fall: 560, high: 'bossPounce', plan: [['bossPounce', 40, 400, 3, 0], ['bossRush', 60, 500, 3, 0], ['bossBite', 0, 60, 5, 0], ['bossFangs', 30, 500, 2, 0], ['bossShields', 80, 500, 3, 1]] },
    { id: 'bogwick', chapter: 2, name: 'Bogwick', title: 'The Drowned Mage', kind: 'bogwickBoss', soul: 'bogwick', map: 1, size: 1.75, health: 3400, poise: 460, rest: 70, speed: 50, fall: 560, high: 'bossRain', plan: [['bossTongue', 0, 190, 4, 0], ['bossHops', 40, 500, 3, 0], ['bossRain', 0, 500, 2, 0], ['bossBubbles', 60, 500, 3, 0], ['bossTide', 0, 500, 3, 1]] },
    { id: 'tribbles', chapter: 3, name: 'Tribbles', title: 'The Nightmare', kind: 'tribblesBoss', soul: 'tribbles', map: 2, size: 1.8, health: 3800, poise: 480, rest: 66, speed: 62, fall: 560, high: 'bossPaws', plan: [['bossPaws', 0, 500, 4, 0], ['bossSwipe', 0, 80, 5, 0], ['bossYarn', 50, 500, 3, 0], ['bossSurf', 60, 500, 3, 0], ['bossDream', 0, 500, 3, 1]] },
    { id: 'hollow', chapter: 4, name: 'King Hollow', title: 'First Guardian of the Wild', kind: 'hollow', soul: '', map: 3, size: 1, health: 4600, poise: 620, rest: 62, speed: 52, fall: 900, high: 'hollowLights', plan: [['hollowClaw', 0, 90, 5, 0], ['hollowRoots', 30, 500, 3, 0], ['hollowLights', 50, 500, 3, 0], ['hollowCharge', 80, 500, 3, 0], ['hollowMoon', 0, 500, 3, 1], ['hollowDrain', 0, 500, 2, 2]] },
  ];
  const of = (id) => LIST.find((b) => b.id === id) || null, byKind = (kind) => LIST.find((b) => b.kind === kind) || null;
  const rules = (id) => ({ boss: id, wins: 1, cards: 0, start: 0 });
  // Added so that lists of all fighters and all skins don't show the bosses.
  const tuck = (o, key, value) => Object.defineProperty(o, key, { value, enumerable: false });

  function fighters(FIGHTERS, BIG, px) {
    for (const b of LIST) {
      const f = FIGHTERS[b.soul] || { w: 34, h: 76, run: px(2.4), groundAccel: px(0.4), airAccel: px(0.2), gravity: px(0.3), jump: px(7), airJump: px(6), airJumps: 0, maxFall: px(8), rollSpeed: px(4), rollFrames: 20, rollSafe: 1, rollRest: 10, glide: 0, dash: px(6), dashFrames: 9 };
      const n = Math.round(b.size * 100), up = (v) => Math.trunc((v * n) / 100);
      tuck(FIGHTERS, b.kind, Object.assign({}, f, { name: b.name, boss: b.id, speed: 100, power: 100, reach: 6, health: b.health, w: up(f.w), h: up(f.h), run: Math.trunc((f.run * b.speed) / 100), slide: 0, gravity: px(0.32), maxFall: px(9) }));
      tuck(BIG, b.kind, BIG[b.soul || 'victor']); tuck(Attacks.OF, b.kind, Attacks.OF[b.soul || 'victor']);
    }
  }
  // Taken over: the fighter's own colors, drained and gone violet.
  const HAUNTED = { base: '#5a2cc0', light: '#b98aff', dark: '#1c1038', magic: '#8a4cff', hot: '#efe2ff', night: '#0a0618' };
  for (const b of LIST) if (b.soul) tuck(Skins.SKINS, b.kind, [{ name: 'Taken over', look: HAUNTED, haunts: 1 }]);

  // ---- The attacks. run(c): once per step, c.t = steps since it began. See specials.js ----
  function build(K) {
    const { ONE, px, div, clamp, MAP, FIGHTERS } = K, mid = (p) => p.y - ((FIGHTERS[p.kind].h * ONE) >> 1);
    const toward2 = (dx, dy, speed) => { const x = dx >> 4, y = dy >> 4, len = Math.max(1, Math.floor(Math.sqrt(x * x + y * y))); return [div(x * speed, len), div(y * speed, len)]; };
    const floor = () => MAP.ground * ONE, sides = () => (MAP.deck ? [MAP.deck.x0 + 14, MAP.deck.x1 - 14] : [50, 490]), inside = (x) => clamp(x, sides()[0] * ONE, sides()[1] * ONE);
    const face = (c) => { c.p.face = c.foe.x >= c.p.x ? 1 : -1; };
    const angry = (c) => c.p.health * 2 < c.p.maxHealth, worst = (c) => c.p.health * 4 < c.p.maxHealth;
    // Shows where it will come up first, then it does. skin: how boss-art.js draws it.
    const spike = (c, x, wait, skin, more) => c.spawn('spike', inside(x), floor() - 20 * ONE, Object.assign({ delay: wait, skin }, more));
    const drop = (c, x, wait, skin, more) => c.spawn('drop0', inside(x), -20 * ONE, Object.assign({ delay: wait, skin }, more));
    const wave = (c, dir, skin, v) => c.spawn('ripple', c.p.x + dir * 20 * ONE, floor() - 9 * ONE, { vx: dir * px(v || 3.6), skin });
    const orb = (c, dx, dy, v, skin, more) => { const y = c.p.y - div(FIGHTERS[c.p.kind].h * ONE * 2, 3), [vx, vy] = toward2(dx, dy, px(v)); c.spawn('orb', c.p.x + c.p.face * 14 * ONE, y, Object.assign({ vx, vy, skin }, more)); };
    // Jumps to where you are. Gives back 1 on the step it lands.
    function leap(c, at, speed) {
      const { p } = c;
      if (c.t < at) { face(c); return 0; }
      if (c.t === at) { p.vy = -px(speed); p.ground = 0; p.coyote = 0; p.marked = 1; p.vx = clamp(div(inside(c.foe.x) - p.x, div(speed * 2 * 100, 32)), -px(6), px(6)); c.fx('bossJump'); return 0; }
      if (p.marked && !p.ground) { p.drop = 2; return 0; }
      if (p.marked && p.ground) { p.marked = 0; p.vx = 0; return 1; }
      return 0;
    }
    // Runs across the whole map, and is dizzy for a moment where it ends.
    function charge(c, at, speed, skin) {
      const { p } = c, [a, b] = sides(), w = (FIGHTERS[p.kind].w >> 1) + 6;
      if (c.t < at) { face(c); if (c.t === 4) c.fx('bossTell', { skin }); return; }
      if (p.stage === 0) { p.stage = 1; p.time = at; p.bits = 0; c.fx('bossJump'); }
      if (p.stage === 1) {
        p.vx = p.face * px(speed);
        const end = p.face > 0 ? p.x >= (b - w) * ONE : p.x <= (a + w) * ONE;
        if (end || p.wall || c.t > at + 110) { p.stage = 2; p.time = 200; p.vx = 0; c.fx('bossCrash', { skin }); }
      }
    }
    const HIT = (damage, x, y, more) => Object.assign({ damage, stun: 34, push: [x, y] }, more);
    const SPECIALS = {
      // ---------------------------------------------------------------- Mr. Wiggles
      bossPounce: { name: 'Pounce', total: 260, hits: [{ stage: 1, at: [0, 259], box: [-26, 26, -4, 40], ...HIT(110, 3, 5) }],
        run(c) { const { p } = c; if (p.stage < 2) { if (c.t === 28) p.stage = 1; if (leap(c, 28, 7)) { p.stage = 2; p.time = 200; c.fx('bossSlam'); wave(c, 1, 'dirt'); wave(c, -1, 'dirt'); if (angry(c)) for (const d of [-60, 60]) spike(c, p.x + d * ONE, 24, 'fang'); } } if (p.stage === 2 && c.t > 238) c.end(); } },
      bossRush: { name: 'Shield charge', total: 290, hits: [{ stage: 1, at: [0, 199], box: [-6, 34, 0, 46], ...HIT(120, 5, 4.5) }], run(c) { charge(c, 34, 6.4, 'shield'); if (c.p.stage === 2 && c.t > 270) c.end(); } },
      bossBite: { name: 'Bite', total: 74, hits: [{ at: [22, 26], box: [0, 58, 0, 46], ...HIT(70, 1.4, 0) }, { at: [40, 45], box: [0, 66, 0, 54], ...HIT(90, 4, 5) }], run(c) { if (c.t < 16) face(c); if (c.t === 20 || c.t === 38) { c.p.vx = c.p.face * px(4.2); c.fx('bossSwing'); } } },
      bossFangs: { name: 'Fangs of the moon', total: 120, run(c) { if (c.t === 1) face(c); if (c.t === 26) c.fx('bossHowl'); if (c.t >= 28 && c.t < 28 + 7 * 7 && (c.t - 28) % 7 === 0) spike(c, c.p.x + c.p.face * (44 + ((c.t - 28) / 7) * 40) * ONE, 26, 'fang'); if (angry(c) && c.t === 80) spike(c, c.foe.x, 34, 'fang'); } },
      bossShields: { name: 'Three shields', total: 96, run(c) { if (c.t < 24) face(c); if (c.t === 24 || c.t === 38 || c.t === 52) { orb(c, c.foe.x - c.p.x, mid(c.foe) - mid(c.p), 4.6, 'shield'); c.fx('bossCast'); } } },
      // ---------------------------------------------------------------- Bogwick
      bossTongue: { name: 'Long lick', total: 84, hits: [{ at: [30, 38], box: [10, 190, 14, 40], ...HIT(100, -3.4, 3) }], run(c) { if (c.t < 20) face(c); if (c.t === 6) c.fx('bossTell', { skin: 'tongue' }); if (c.t === 30) c.fx('bossTongue'); } },
      bossHops: { name: 'Three hops', total: 300, hits: [0, 1, 2].map((n) => ({ stage: n + 1, at: [0, 299], box: [-26, 26, -4, 36], ...HIT(90, 3, 5) })),
        run(c) { const { p } = c; if (!p.again) p.again = 1; if (c.t === 22) p.stage = p.again; if (leap(c, 22, 6)) { c.fx('bossSlam'); wave(c, 1, 'water', 3); wave(c, -1, 'water', 3); p.stage = 0; if (p.again < 3) { p.again++; p.time = 6; } else { p.stage = 9; p.time = 230; } } if (p.stage === 9 && c.t > 280) c.end(); } },
      bossRain: { name: 'Poison rain', total: 150, run(c) { if (c.t === 20) c.fx('bossHowl'); if (c.t > 20 && c.t < 120 && c.t % (angry(c) ? 11 : 15) === 0) drop(c, c.t % 2 ? c.foe.x : (sides()[0] + ((c.t * 71 + (c.p.x >> 8)) % (sides()[1] - sides()[0]))) * ONE, 34, 'poison'); } },
      bossBubbles: { name: 'Swamp bubbles', total: 100, run(c) { if (c.t < 22) face(c); if (c.t >= 24 && c.t < 72 && c.t % 12 === 0) { orb(c, c.p.face * 100, ((c.t / 12) % 2 ? 26 : -20), 2.7, 'bubble', { seek: 1 }); c.fx('bossCast'); } } },
      bossTide: { name: 'High tide', total: 130, run(c) { if (c.t === 4) c.fx('bossTell', { skin: 'tide' }); if (c.t === 40 || c.t === 66 || c.t === 92) { c.fx('bossSlam'); wave(c, 1, 'water', 4.2); wave(c, -1, 'water', 4.2); } } },
      // ---------------------------------------------------------------- Tribbles
      bossPaws: { name: 'Paws from above', total: 130, run(c) { if (c.t === 10) c.fx('bossTell', { skin: 'paw' }); const n = angry(c) ? 22 : 30; if (c.t >= 20 && c.t < 110 && (c.t - 20) % n === 0) drop(c, c.foe.x + c.foe.vx * 14, 32, 'paw', { w: 24, h: 18, damage: 105 }); } },
      bossSwipe: { name: 'Swat', total: 80, hits: [{ at: [20, 25], box: [-6, 72, 0, 50], ...HIT(75, 1.6, 0) }, { at: [44, 50], box: [-10, 84, 0, 70], ...HIT(100, 5.4, 5) }], run(c) { if (c.t < 18) face(c); if (c.t === 20 || c.t === 44) c.fx('bossSwing'); } },
      bossYarn: { name: 'Hairballs', total: 96, run(c) { if (c.t < 24) face(c); if (c.t === 26 || c.t === 48 || c.t === 70) { const x = c.foe.x - c.p.x, y = mid(c.foe) - mid(c.p); for (const d of angry(c) ? [-50, 0, 50] : [-28, 28]) orb(c, x, y + d * ONE, 3.6, 'yarn'); c.fx('bossCast'); } } },
      bossSurf: { name: 'Cushion crash', total: 290, hits: [{ stage: 1, at: [0, 199], box: [-20, 36, 0, 50], ...HIT(110, 5, 5) }], run(c) { charge(c, 36, 7, 'cushion'); if (c.p.stage === 2 && c.t > 262) c.end(); } },
      bossDream: { name: 'Bad dream', total: 170, run(c) { if (c.t === 14) c.fx('bossHowl'); if (c.t === 30 || c.t === 80 || c.t === 130) { const [a, b] = sides(), gap = (c.foe.x >> 8) + (c.t === 80 ? -50 : 50); for (let x = a + 10; x < b; x += 44) if (Math.abs(x - gap) > 34) drop(c, x * ONE, 44, 'box', { w: 13, h: 13, damage: 80 }); } } },
      // ---------------------------------------------------------------- King Hollow
      hollowClaw: { name: 'Taking hands', total: 100, hits: [{ at: [22, 27], box: [-4, 72, 0, 78], ...HIT(75, 1.6, 0) }, { at: [42, 47], box: [-4, 80, 0, 78], ...HIT(75, 1.6, 0) }, { at: [68, 74], box: [-10, 86, 0, 104], ...HIT(115, 4.6, 6.4) }], run(c) { if (c.t < 18 || c.t > 50 && c.t < 60) face(c); if (c.t === 20 || c.t === 40 || c.t === 66) { c.p.vx = c.p.face * px(3.6); c.fx('bossSwing', { big: c.t === 66 ? 1 : 0 }); } } },
      hollowRoots: { name: 'Dead forest', total: 130, run(c) { if (c.t === 8) c.fx('bossTell', { skin: 'root' }); if (c.t === 28) c.fx('bossSlam'); if (c.t >= 30 && c.t < 86 && (c.t - 30) % 7 === 0) { const d = 34 + ((c.t - 30) / 7) * 38; spike(c, c.p.x + d * ONE, 26, 'root'); spike(c, c.p.x - d * ONE, 26, 'root'); } if (angry(c) && (c.t === 92 || c.t === 108)) spike(c, c.foe.x, 32, 'root'); } },
      hollowLights: { name: 'Stolen lights', total: 130, run(c) { if (c.t < 26) face(c); if (c.t >= 30 && c.t < 100 && c.t % 10 === 0) { orb(c, c.foe.x - c.p.x, mid(c.foe) - c.p.y + 50 * ONE + ((c.t / 10) % 3 - 1) * 44 * ONE, 3.4, 'light', { seek: angry(c) ? 1 : 0 }); c.fx('bossCast'); } } },
      hollowCharge: { name: 'Crown of branches', total: 290, hits: [{ stage: 1, at: [0, 199], box: [-10, 48, 0, 74], ...HIT(130, 5, 6) }], run(c) { charge(c, 40, 7.4, 'antler'); if (c.p.stage === 2 && c.t === 202 && angry(c)) for (const d of [70, 130, 190]) spike(c, c.p.x - c.p.face * d * ONE, 20 + d / 10 | 0, 'root'); if (c.p.stage === 2 && c.t > 268) c.end(); } },
      hollowMoon: { name: 'Hollow moon', total: 180, run(c) { if (c.t === 12) c.fx('bossHowl'); const n = worst(c) ? 13 : 18; if (c.t >= 30 && c.t < 150 && (c.t - 30) % n === 0) drop(c, c.foe.x + c.foe.vx * 10, 30, 'beam', { w: 13, h: 120, damage: 95 }); } },
      // Pulls you in, then lets go of all of it. Get away, or up.
      hollowDrain: { name: 'Take everything', total: 210, isSuper: 0, hits: [{ at: [128, 136], box: [-105, 105, 0, 110], ...HIT(190, 6, 7), out: 1 }],
        run(c) { const { p, foe } = c; if (c.t === 6) c.fx('bossTell', { skin: 'drain' }); if (c.t > 24 && c.t < 112 && !foe.roll && !foe.dash && foe.health > 0) foe.x = inside(foe.x + (p.x > foe.x ? 1 : -1) * px(1.05)); if (c.t === 128) { c.fx('bossBlast'); } if (c.t < 112) p.vx = 0; } },
    };
    const poke = (damage, x, y) => ({ damage, stun: 32, push: [x, y] });
    const THINGS = {
      spike: { w: 10, h: 20, life: 90, most: 24, hit: poke(85, 0.8, 6), keep: 1, step({ o }) { o.hot = o.age >= o.delay && o.age < o.delay + 12 ? 1 : 0; o.life = o.delay + 26; } },
      drop0: { w: 9, h: 11, life: 200, most: 24, hit: poke(75, 1.4, 4.4), keep: 1,
        step(k) {
          const { o } = k; o.hot = 0;
          if (o.age < o.delay) return;
          if (o.skin === 'beam') { o.y = floor() - o.h * ONE; o.hot = o.age < o.delay + 12 ? 1 : 0; o.life = o.delay + 20; if (o.age === o.delay) k.fx('bossDrop', { skin: o.skin, y: floor() }); return; }
          if (o.stuck) return;
          o.hot = 1; o.vy = Math.min(o.vy + px(0.55), px(9)); o.y += o.vy;
          if (o.y >= floor() - o.h * ONE) { o.y = floor() - o.h * ONE; o.vy = 0; o.stuck = 1; o.life = o.age + 12; k.fx('bossDrop', { skin: o.skin, y: floor() }); }
        } },
      ripple: { w: 10, h: 9, life: 150, most: 8, hit: poke(70, 2, 4.6), keep: 1, step({ o }) { o.x += o.vx; const [a, b] = sides(); if (o.x < a * ONE || o.x > b * ONE) o.life = Math.min(o.life, o.age + 1); } },
      orb: { w: 8, h: 8, life: 200, most: 16, clash: 1, hit: poke(60, 2.4, 3), 
        step({ o, foe }) { if (o.seek && o.age < 90) { const [x, y] = toward2(foe.x - o.x, mid(foe) - o.y, px(0.09)); o.vx = clamp(o.vx + x, -px(3.2), px(3.2)); o.vy = clamp(o.vy + y, -px(3.2), px(3.2)); } o.x += o.vx; o.y += o.vy; if (o.x < 0 || o.x > MAP.width * ONE || o.y > floor() || o.y < -40 * ONE) o.life = Math.min(o.life, o.age + 1); } },
    };
    for (const m of Object.values(SPECIALS)) { m.cool = 0; m.boss = 1; }
    return { SPECIALS, THINGS };
  }

  // ---- What it does next. Gives back the buttons it holds, and starts attacks by itself through begin(name) ----
  function dice(s, n) { s.boss.luck = (Math.imul(s.boss.luck, 1103515245) + 12345) & 0x7fffffff; return (s.boss.luck >> 8) % n; }
  const fresh = (id, seed) => ({ id, luck: (seed ^ 0x2f6b1) & 0x7fffffff, wait: 60, last: '', poise: of(id).poise, down: 0, rage: 0 });
  function think(s, i, { IN, ONE, begin }) {
    const p = s.players[i], foe = s.players[1 - i], b = of(s.boss.id), q = s.boss;
    p.holdRest = 2; p.burn = Math.min(p.burn, 121); // nothing can wrap up or root something this big
    if (s.phase !== 1 || p.health <= 0) return 0;
    const rage = p.health * 4 < p.maxHealth ? 2 : p.health * 2 < p.maxHealth ? 1 : 0;
    if (rage > q.rage) { q.rage = rage; q.wait = 20; return -1; } // it roars: see sim.js
    if (p.move || p.stun || p.lag || !p.ground) return 0;
    const gap = Math.abs(foe.x - p.x) / ONE, to = foe.x > p.x ? IN.RIGHT : IN.LEFT;
    if (q.wait > 0) { q.wait--; return gap > 46 ? to : 0; }
    const high = p.y - foe.y > 80 * ONE;
    let list = b.plan.filter(([name, from, end, , need]) => gap >= from && gap <= end && need <= rage && name !== q.last);
    if (high) list = b.plan.filter(([name]) => name === b.high || name === 'hollowMoon' && rage || name === 'bossDream' && rage);
    if (!list.length) list = [b.plan[0]];
    let n = dice(s, list.reduce((sum, a) => sum + a[3], 0)), k = 0;
    while (n >= list[k][3]) n -= list[k++][3];
    q.last = list[k][0]; q.wait = Math.trunc((b.rest * (100 - rage * 22)) / 100) + dice(s, 24);
    p.face = foe.x > p.x ? 1 : -1;
    begin(p, q.last);
    return 0;
  }
  const api = { LIST, of, byKind, rules, kind: (id) => of(id).kind, brain: () => ({ press: () => 0 }), fighters, build, think, fresh, STAGGER: 130 };
  if (node) module.exports = api; else root.Boss = api;
})(typeof self !== 'undefined' ? self : this);
