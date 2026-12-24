// Computer opponents. A bot looks at the fight and answers with buttons, exactly like a player: it can't do anything
// you can't. It also sees everything a moment late, like people do, and how late depends on its level.
//
//   const bot = Bot.create({ level: 1, me: 1 });   level: a place in LEVELS. me: which player it is.
//   Sim.step(state, [yours, bot.press(state)]);    call it once per step
//
// It plays by the numbers in sim.js, attacks.js and the cards, so changing an attack needs no change here.
// A new fighter works right away with lights and heavies, and learns its specials from an entry for each one in USE.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', Sim = node ? require('./sim.js') : root.Sim, Attacks = node ? require('./attacks.js') : root.Attacks, Cards = node ? require('./cards.js') : root.Cards;
  const { IN, ONE, FIGHTERS, MOVES, M, MAP } = Sim, { LEFT, RIGHT, DOWN, JUMP, ROLL, LIGHT, HEAVY, BLOCK, SPECIAL } = IN;
  const BUTTONS = JUMP | DOWN | ROLL | LIGHT | HEAVY | BLOCK | SPECIAL;

  // react: how many steps late it sees you. think: steps between two decisions. The others are chances out of 100:
  // attack when you're in reach, combo to go on after a hit, special, block an attack it sees, guess that one is coming,
  // parry instead of blocking, roll away, steer while being hit, trap: see a trap, best: spend the super well.
  // noise: how often it picks a worse attack. mash: steps between presses when wrapped up.
  const LEVELS = [
    { name: 'Easy', react: 26, think: 24, attack: 42, combo: 28, special: 16, block: 14, guess: 2, parry: 0, roll: 5, steer: 0, trap: 20, best: 15, noise: 130, mash: 15 },
    { name: 'Medium', react: 17, think: 12, attack: 62, combo: 66, special: 30, block: 48, guess: 7, parry: 12, roll: 14, steer: 45, trap: 65, best: 45, noise: 60, mash: 8 },
    { name: 'Hard', react: 11, think: 6, attack: 82, combo: 95, special: 42, block: 80, guess: 12, parry: 40, roll: 22, steer: 95, trap: 92, best: 90, noise: 22, mash: 4 },
  ];

  const mine = (c, type) => c.s.things.filter((o) => o.type === type && o.maker === c.i);
  const close = (o, q, far) => Math.abs(o.x - q.x) < far * ONE && Math.abs(o.y - mid(q)) < far * ONE;
  const mid = (p) => p.y - ((FIGHTERS[p.kind].h * ONE) >> 1);
  const flat = (c, n) => Math.abs(c.dy) < n;
  // Buttons that point from x, y at the enemy
  const point = (c, x, y, near = 8) => {
    const dx = c.foe.x - x, dy = mid(c.foe) - y;
    return (Math.abs(dx) < near * ONE ? 0 : dx > 0 ? RIGHT : LEFT) | (Math.abs(dy) < near * ONE ? 0 : dy > 0 ? DOWN : JUMP);
  };

  // When each special is a good idea, and what to press while it runs.
  //   when(c): 0 for no, higher is better.   run(c, t): the buttons after the first press, t steps in.   combo: also right after a hit.
  //   far: how many map pixels it runs ahead, so it isn't used in front of a gap.
  //   c.gap: map pixels between both bodies. c.dy: how much higher the enemy stands. c.across: like gap, but from middle to middle.
  //   c.danger: an attack is on its way. c.shot: something flies at you. c.to: the direction of the enemy.
  const USE = {
    clone: { when: (c) => (c.gap > 60 ? 2 : 0) },
    swap: { when: (c) => (c.gap > 70 && mine(c, 'clone').some((o) => close(o, c.foe, 44)) ? 5 : 0) },
    cut: { far: 90, combo: 1, when: (c) => (flat(c, 26) && c.gap > 5 && c.gap < 115 ? 5 : 0), run: (c) => (c.p.marked === 2 && c.p.stage < 2 ? c.beat(SPECIAL, 4) : 0) },
    cyclone: { combo: 1, when: (c) => (c.gap < 14 && c.dy > -10 && c.dy < 60 ? 3 : 0) },
    still: { when: (c) => (c.danger ? 5 : 0) },
    meteor: { when: (c) => (c.dy < -30 && c.across < 34 ? 7 : 0) },
    kunai: { when: (c) => (c.gap > 40 && c.gap < 190 && flat(c, 46) ? 3 : 0) },
    snap: { when: (c) => (mine(c, 'kunai').some((o) => o.stuck === 2 || close(o, c.foe, 26)) ? 9 : 0) },

    moon: { when: (c) => (c.gap > 80 ? 4 : 0), run(c, t) { const o = mine(c, 'moon')[0]; return t < 12 ? SPECIAL : !o || c.p.stage || close(o, c.foe, 20) ? 0 : SPECIAL | point(c, o.x, o.y); } },
    feathers: { when: (c) => (c.gap > 40 ? (mine(c, 'rune').some((o) => o.age > 25 && (o.x - c.p.x) * c.p.face > 0 && close(o, c.p, 50)) ? 6 : 4) : 0) },
    gale: { when: (c) => (c.gap < 24 && c.dy > -10 && c.dy < 80 ? 3 : c.dy > 40 && c.across < 60 && mine(c, 'rune').some((o) => close(o, c.p, 26)) ? 4 : 0) },
    rune: { when: (c) => (c.gap > 40 && mine(c, 'rune').length < 3 ? 2.5 : 0) },
    warp: { when: (c) => (mine(c, 'rune').some((o) => o.age > 35 && close(o, c.foe, 46)) ? 6 : c.danger ? 1.5 : 0) },

    ball: { when: (c) => (c.gap > 40 && c.dy < 60 ? 4 : 0), run: (c) => (c.gap > 170 && c.p.ball < Sim.BALL_MAX && !c.p.stage ? SPECIAL : 0) },
    scoop: { when: (c) => (c.gap > 70 ? 5 : 0) },
    roller: { far: 190, combo: 1, when: (c) => (flat(c, 24) && c.gap > 5 && c.gap < 120 ? 4 : 0) },
    hornrush: { far: 95, combo: 1, when: (c) => (flat(c, 24) && c.gap > 5 && c.gap < 80 ? 4 : 0) },
    geyser: { combo: 1, when: (c) => (c.gap < 20 && c.dy > -5 && c.dy < 70 ? 3.5 : 0) },
    quake: { when: (c) => (flat(c, 20) && c.gap < 80 ? 3 : 0) },
    crash: { far: 60, when: (c) => (c.dy < -30 && c.across < 50 ? 6 : 0) },
    shell: { when: (c) => (c.danger || c.shot ? 4 : 0) },

    ballista: {
      when: (c) => (c.gap > 40 ? 5 : 0),
      // Hold it to aim, and a little longer for the big shot when there's time
      run(c) {
        const { p } = c, x = Math.abs(c.foe.x - p.x), y = mid(c.foe) - mid(p);
        const want = Sim.AIM.reduce((a, [ax, ay], n) => { const off = Math.abs(ay * x - y * ax); return off < a[0] ? [off, n] : a; }, [Infinity, 3])[1];
        if (p.stage) return 0;
        return p.aim !== want && p.charge < 60 ? SPECIAL | (want < p.aim ? JUMP : DOWN) : c.gap > 100 && p.charge < 31 ? SPECIAL : 0;
      },
    },
    line: { combo: 1, when: (c) => (flat(c, 18) && c.gap > 40 && c.gap < 150 ? 3.5 : 0) },
    lift: { combo: 1, when: (c) => (c.gap < 16 && c.dy > -10 && c.dy < 50 ? 3.5 : 0), run: (c, t) => (t > 15 && c.p.landed ? c.beat(SPECIAL, 3) : 0) },
    web: { when: (c) => (c.gap > 25 && c.gap < 100 && mine(c, 'web').length < 2 ? 2 : 0) },
    nest: { when: (c) => (c.gap > 110 && !mine(c, 'nest').length ? 3 : 0) },

    fetch: { when: (c) => (c.gap > 30 && c.gap < 200 && Math.abs(c.dy) < 26 + c.gap * 0.6 ? 4 : 0), run: (c, t) => (t > 10 || flat(c, 24) ? 0 : c.dy > 0 ? JUMP : DOWN) },
    recall: { when(c) { const o = mine(c, 'shield')[0]; return !o || o.act ? 0 : o.age > 70 || (o.x - c.foe.x) * (c.foe.x - c.p.x) > 0 ? 5 : 0; } },
    pounce: { far: 100, combo: 1, when: (c) => (flat(c, 30) && c.gap > 10 && c.gap < 110 ? 6 : 0) },
    zoomies: { far: 90, when: (c) => (flat(c, 20) && c.gap > 20 && c.gap < 150 ? 4 : 0), run: (c, t) => c.to | (t > 9 && c.gap > 15 && c.gap < 42 && c.ahead && c.luck < 50 ? c.beat(JUMP, 6) : 0) },
    bite: { far: 110, when: (c) => (c.gap > 10 && c.gap < 80 && c.dy > -40 && c.dy < 20 ? 4 : 0) },
    fang: { combo: 1, when: (c) => (c.gap < 18 && c.dy > -5 && c.dy < 60 ? 4 : 0) },
    dig: { when: (c) => (flat(c, 30) && c.gap > 40 && c.gap < 200 ? 3 : 0), run: (c, t) => (t < 14 || c.p.stage ? 0 : c.across < 14 && t > 23 ? c.beat(SPECIAL, 3) : c.to) },
    nosedive: { far: 40, when: (c) => (c.dy < -30 && c.across < 40 ? 5 : 0) },
    howl: { when: (c) => (c.shot ? 6 : c.gap < 40 ? 1.5 : 0) },

    tongue: { combo: 1, when: (c) => (flat(c, 20) && c.gap > 30 && c.gap < 130 ? 4 : 0), run: (c, t) => (c.p.stage === 2 ? (c.p.time < 26 ? SPECIAL | c.to : 0) : c.luck < 55 && t < 60 ? SPECIAL : 0) },
    slide: { far: 170, when: (c) => (c.gap > 20 && c.gap < 150 && (flat(c, 20) || !c.p.ground && c.dy < 0) ? 4 : 0), run: (c, t) => (t > 24 && c.p.hitIt && c.luck < 60 ? c.beat(JUMP, 6) : 0) },
    cannon: { combo: 1, when: (c) => (c.gap < 50 && c.dy > -40 && c.dy < 60 ? 3 : 0), run: (c, t) => (c.across < 8 ? 0 : c.to) | (t < 24 + c.luck / 4 ? SPECIAL : 0) },
    lily: { when: (c) => (c.gap > 60 && !mine(c, 'pad').length ? 0.8 : 0) },
    gulp: { when: (c) => (c.shot ? 7 : c.gap > 150 ? 1.5 : 0), run: (c) => (c.gap > 70 ? SPECIAL : 0) },
    spit: { when: (c) => (c.gap > 20 && Math.abs(c.dy) < 20 + c.gap * 0.4 ? 5 : 0), run: (c, t) => (t > 10 || flat(c, 24) ? 0 : c.dy > 0 ? JUMP : DOWN) },

    knock: { when: (c) => (c.gap > 30 ? 3.5 : 0) },
    swat: { when: (c) => (c.gap < 230 ? 7 : 0) },
    laser: { when: (c) => (c.gap > 30 && c.gap < 190 ? 4 : 0), run(c, t) { const { p } = c; return p.stage ? 0 : t < 12 || t < 60 && (Math.abs(p.tx - c.foe.x) > 12 * ONE || Math.abs(p.ty - mid(c.foe)) > 16 * ONE) ? SPECIAL | point(c, p.tx, p.ty) : 0; } },
    spook: { combo: 1, when: (c) => (c.gap < 12 && c.dy > -10 && c.dy < 50 ? 2.5 : 0) },
    nap: { when: (c) => (c.gap > 160 ? 3 : 0), run: (c) => (c.gap > 80 && c.p.charge < 60 ? SPECIAL : 0) },
    box: { when: (c) => (c.gap > 120 && mine(c, 'box').length < 2 ? 1.2 : 0) },
    mail: { when: (c) => (mine(c, 'box').some((o) => close(o, c.foe, 60) && Math.abs(o.x - c.p.x) > 40 * ONE) ? 6 : 0) },

    mask: { when: (c) => (c.gap > 30 && c.gap < 130 && Math.abs(c.dy) < 30 ? 3.5 : 0) },
    dance: { far: 90, combo: 1, when: (c) => (flat(c, 24) && c.gap < 90 ? 4 : 0), run: (c, t) => c.to | (t > 4 && c.p.landed ? c.beat(SPECIAL, 3) : 0) },
    charge: { far: 130, when: (c) => (flat(c, 24) && c.gap > 15 && c.gap < 110 ? 4 : 0) },
    drift: { far: 140, when: (c) => (flat(c, 24) && c.gap > 5 && c.gap < 100 ? 4 : 0) },
    flip: { combo: 1, when: (c) => (c.gap < 14 && c.dy > -5 && c.dy < 60 ? 3.5 : 0) },
    uproot: { combo: 1, when: (c) => (c.gap < 26 && c.dy > -5 && c.dy < 70 ? 3.5 : 0) },
    waft: { when: (c) => (c.danger || c.gap < 40 && c.dy > 50 ? 3 : 0), run: (c) => c.to },
    flames: { when: (c) => (c.gap > 50 ? 4 : 0) },
    stomper: { when: (c) => (flat(c, 20) && c.gap < 70 ? 3.5 : 0) },
    sink: { when: (c) => (c.gap > 40 ? 3.5 : 0) },
    pocket: { combo: 1, when: (c) => (flat(c, 16) && c.gap < 26 ? 3 : 0) },

    letter: { combo: 1, when: (c) => (c.gap > 20 && Math.abs(c.dy) < 26 + c.gap * 0.3 ? 5 : 0), run: (c, t) => (t > 10 || flat(c, 20) ? 0 : c.dy > 0 ? JUMP : DOWN) },
    unseal: { when: (c) => (c.foe.stun && c.gap < 60 ? 3 : 0) },
    murder: { far: 160, when: (c) => (c.gap > 20 && c.gap < 140 ? 3 : 0), run: (c) => c.to | (c.dy > 20 ? JUMP : c.dy < -20 ? DOWN : 0) },
    airmail: { when: (c) => (c.danger || c.dy > 60 ? 2.5 : 0), run: (c, t) => (c.p.stage || t > 20 && c.across < 20 && c.dy < -20 ? 0 : SPECIAL | c.to) },
    appoint: { combo: 1, when: (c) => (c.gap > 10 && c.gap < 70 ? 3.5 : 0) },
    postpone: { when: (c) => (c.danger || c.shot ? 5 : 0) },

    // The supers
    masque: { when: () => 1 },
    notice: { when: () => 1 },
    hundred: { when: (c) => (Math.abs(c.dy) < 34 && c.gap < 130 ? 1 : 0) },
    nightfall: { when: () => 1 },
    world: { when: (c) => (c.dy < 60 ? 1 : 0) },
    royal: { when: (c) => (c.dy > -14 && c.dy < 26 ? 1 : 0) },
    moonrise: { when: (c) => (c.p.wolf ? 0 : 1) },
    flood: { when: (c) => (c.p.swim ? 0 : 1) },
    lives: { when: () => 1 },
  };
  const SLOT_KEYS = [0, 0, JUMP, DOWN, BLOCK]; // with special. Slot 1 is the direction alone
  // Things that lie in wait. Everything else that can hurt is a shot.
  const TRAPS = new Set(['rune', 'web', 'bramble', 'grove', 'hole', 'slime', 'slop', 'box']);
  // Fighters who like to keep away, and how far
  const FAR = { evenfall: 110, narendra: 120, tribbles: 90, crow: 100 };

  // random: a function that gives numbers from 0 to 1. Pass your own to get the same fight every time.
  function create({ level = 1, me: i = 1, random = Math.random } = {}) {
    const L = LEVELS[level] || LEVELS[1], chance = (percent) => random() * 100 < percent, some = (a, b) => a + Math.floor(random() * (b - a + 1));
    let seen = [], act = null, since = 0, wait = 0, plan = 'in', planFor = 0, round = -1, steer = 0, lastX = 0, still = 0, card = null, luck = 0, chained = '', wasStunned = 0;
    const met = new Map(); // what it already decided about each attack and each shot it saw

    // ---- Looking ----
    // The enemy as they were a moment ago, moved on to where they should be by now
    function look(s) {
      const q = s.players[1 - i];
      seen.push({ kind: q.kind, x: q.x, y: q.y, vx: q.vx, vy: q.vy, ground: q.ground, move: q.move, time: q.time, charge: q.charge, stage: q.stage, block: q.block, stun: q.stun, lag: q.lag, roll: q.roll, mercy: q.mercy, face: q.face, hidden: q.hidden, quick: q.quick, reach: q.reach, born: s.frame - q.time });
      if (seen.length > L.react + 1) seen.shift();
      const old = seen[0], late = seen.length - 1, [x, y] = ahead(old, late);
      return Object.assign({}, old, { x, y, time: old.move ? old.time + late : 0, stun: Math.max(0, old.stun - late), late });
    }
    // Where someone will be in n steps
    function ahead(q, n) {
      let y = q.y;
      if (!q.ground) y = Math.min(q.y + q.vy * n + ((FIGHTERS[q.kind].gravity * n * n) >> 1), Math.max(q.y, MAP.ground * ONE));
      const slow = q.ground && !q.move && !q.stun ? 1 : 0.7;
      return [Math.max(20 * ONE, Math.min((MAP.width - 20) * ONE, q.x + q.vx * n * slow)), y];
    }
    function context(s, foe) {
      const p = s.players[i], f = FIGHTERS[p.kind], g = FIGHTERS[foe.kind], dx = foe.x - p.x;
      const c = {
        s, i, p, foe, luck, across: Math.abs(dx) / ONE, dy: (p.y - foe.y) / ONE, to: dx >= 0 ? RIGHT : LEFT, from: dx >= 0 ? LEFT : RIGHT, ahead: dx * p.face >= 0,
        // Press again and again
        beat: (bits, every) => (s.frame % every ? 0 : bits),
      };
      c.gap = Math.max(0, c.across - (f.w + g.w) / 2);
      c.danger = danger(c); c.shot = shot(c);
      return c;
    }
    const timesOf = (q, id) => Sim.timing(q.kind, Sim.moveOf(q.kind, id), q.quick);
    // The attack that is about to hit us, or null
    function danger(c) {
      const { foe, p } = c, m = foe.move && MOVES[foe.move];
      if (!m) return null;
      if (m.special) {
        if (!m.hits && !m.isSuper || foe.time > 45 || c.gap > 90 || c.dy > 90 || c.dy < -70) return null;
        return { id: foe.move, left: Math.max(0, 8 - foe.time), born: foe.born };
      }
      const t = timesOf(foe, foe.move), left = t.start - foe.time, box = Sim.areaOf(foe, foe.move), f = FIGHTERS[p.kind];
      if (left + t.on < 0) return null;
      const x = p.x >> 8, y = p.y >> 8, more = 14; // a little further than it reaches, because they lunge
      return x + f.w / 2 + more > box.x0 && x - f.w / 2 - more < box.x1 && y + more > box.y0 && y - f.h - more < box.y1 ? { id: foe.move, left, born: foe.born, grab: foe.move === M.THROW } : null;
    }
    // The enemy just missed, or is still getting up from something
    function open({ foe }) {
      const m = foe.move && MOVES[foe.move];
      if (foe.stun || foe.lag > foe.late) return foe.stun || foe.lag;
      if (!m || m.special) return 0;
      const t = timesOf(foe, foe.move), left = t.start + t.on + t.end - foe.time;
      return foe.time > t.start + t.on ? Math.max(0, left) : 0;
    }
    function shot({ s, p }) {
      const w = FIGHTERS[p.kind].w / 2, h = FIGHTERS[p.kind].h / 2, x = p.x / ONE, y = mid(p) / ONE;
      return s.things.find((o) => {
        if (o.owner === i || !o.hot || o.done || o.stuck || o.age < L.react && o.type !== 'dung' || TRAPS.has(o.type) || !(o.vx || o.vy)) return false;
        for (let n = 2; n <= 16; n += 2) if (Math.abs((o.x + (o.vx - p.vx) * n) / ONE - x) < o.w + w + 2 && Math.abs((o.y + o.vy * n) / ONE - y) < o.h + h + 2) return true;
        return false;
      }) || null;
    }

    // ---- Doing something that takes a while ----
    const start = (does) => { act = does; since = 0; };
    // Presses buttons once. A button that is still held has to be let go first.
    const tap = (bits, then) => { let sent = 0; start((c) => {
      if (sent) return then ? then(c, ++sent - 1) : null;
      const fresh = bits & (c.p.ground || bits & SPECIAL ? BUTTONS : BUTTONS & ~JUMP); // an up attack in the air only needs jump held, and letting go would cut the jump short
      if (c.p.prev & fresh) return bits & (LEFT | RIGHT) | (fresh & JUMP ? 0 : c.p.prev & JUMP);
      sent = 1; return bits;
    }); };
    const dash = (way) => start((c, t) => (t === 0 && c.p.prev & way ? 0 : t === 1 || t === 0 ? way : t === 2 ? 0 : t < 5 ? way : null));
    // Keeps blocking until the attack is over
    function guard(c, late, long) {
      start((k, t) => {
        if (t < late) return k.to;
        if (!k.p.ground || k.p.c_bell || t > late + long + 40) return null;
        return t < late + long || k.p.lag || k.danger || k.shot ? BLOCK | (k.shot && !k.danger ? (k.shot.vx > 0 ? LEFT : RIGHT) : k.to) : null;
      });
    }
    function roll(c, way) { tap(ROLL | way); }

    // ---- Attacks ----
    // Every light and heavy that is possible now, with the buttons for it
    function* attacks({ p, to }) {
      const names = p.ground ? ['light', 'heavy'] : ['airlight', 'airheavy'];
      for (const [n, button] of [LIGHT, HEAVY].entries()) for (const [way, keys] of [0, to, JUMP, DOWN].entries()) {
        const id = Attacks.PICK[names[n]][way === 1 && !p.ground && p.vx * (to === RIGHT ? 1 : -1) < -ONE ? 4 : way];
        yield { id, bits: button | keys };
      }
    }
    // Does this attack reach them if it starts now?
    function reaches(c, id, foe) {
      const { p } = c, m = Sim.moveOf(p.kind, id), t = timesOf(p, id), face = c.to === RIGHT ? 1 : -1, g = FIGHTERS[foe.kind];
      const [mx, my] = p.ground ? [p.x + face * m.step * ONE * 3, p.y] : ahead(p, t.start);
      for (const n of [t.start, t.start + t.on - 1]) {
        const [x, y] = ahead(foe, n), box = Sim.areaOf({ kind: p.kind, reach: p.reach, x: mx, y: my, face }, id), l = x / ONE - g.w / 2 + 2, r = x / ONE + g.w / 2 - 2;
        if (r >= box.x0 && l <= box.x1 && y / ONE >= box.y0 && y / ONE - g.h <= box.y1) return true;
      }
      return false;
    }
    function best(c, foe, time, allowed) {
      let top = null;
      for (const a of attacks(c)) {
        if (allowed && !allowed(a) || !reaches(c, a.id, foe)) continue;
        const m = Sim.moveOf(c.p.kind, a.id), t = timesOf(c.p, a.id);
        const safe = time >= t.start; // it lands before they can do anything about it
        let score = m.damage * (safe ? 1.2 : 0.6) - t.start * (safe ? 0.5 : 4) + (m.chase ? 22 : 0) + (foe.block && m.breaks ? 25 : 0) + random() * L.noise;
        if (!c.p.ground && m.lag) score -= m.lag;
        if (!top || score > top.score) top = { ...a, score, m };
      }
      return top;
    }
    // ---- Specials ----
    function specials(c, after) {
      const { s, p, foe } = c, list = [];
      Sim.SLOTS[p.kind].forEach((both, slot) => {
        let name = both[p.ground ? 0 : 1];
        if (Sim.SPECIALS[name].pick) name = Sim.SPECIALS[name].pick({ s, i, p, foe });
        const m = name && Sim.SPECIALS[name], use = USE[name];
        if (!m || !use || after && !use.combo || !m.follow && p['cool' + slot] || !p.ground && !m.free && (p.airUsed >> slot) & 1 || use.far && !solid(c, use.far)) return;
        const score = use.when(c) * (0.5 + random());
        if (score > 0) list.push({ slot, use, score, move: M[name] });
      });
      return list.sort((a, b) => b.score - a.score)[0] || null;
    }
    function cast(c, { slot, use }) {
      const run = (k, t) => { const m = MOVES[k.p.move]; return m && m.special ? (use.run ? use.run(k, t) : 0) : t < 3 ? 0 : null; };
      luck = random() * 100;
      if (slot || c.ahead) tap(SPECIAL | SLOT_KEYS[slot] | (slot ? c.to : 0), run);
      else start((k, t) => { if (!t) return k.to; tap(SPECIAL, run); return 0; }); // turn around first
    }
    function big(c) {
      const use = USE[Sim.SUPERS[c.p.kind]];
      if (c.p.energy < Sim.ENERGY || !use || !use.when(c) || c.foe.mercy || c.foe.roll) return false;
      tap(HEAVY | SPECIAL | c.to);
      return true;
    }

    // ---- Moving ----
    const over = (x) => { // the floors under x, from the top down
      const list = MAP.platforms.filter((q) => x > (q.x0 + 4) * ONE && x < (q.x1 - 4) * ONE).map((q) => q.y);
      if (!MAP.deck || x > MAP.deck.x0 * ONE && x < MAP.deck.x1 * ONE) list.push(MAP.ground);
      return list.sort((a, b) => a - b);
    };
    const under = (x, y) => over(x).find((v) => v * ONE >= y - 4 * ONE);
    // Would it land on something, holding this direction all the way down? sign: -1, 0 or 1
    function lands(p, sign) {
      if (!MAP.deck) return true;
      const f = FIGHTERS[p.kind];
      let { x, y, vx, vy } = p;
      for (let n = 0; n < 70 && y < (MAP.deck.fall - 20) * ONE; n++) {
        const from = y;
        vx = sign ? Math.max(-p.run, Math.min(p.run, vx + sign * f.airAccel)) : vx - Math.sign(vx) * Math.min(Math.abs(vx), f.airAccel >> 2);
        vy = Math.min(vy + f.gravity, f.maxFall); x += vx; y += vy;
        if (vy > 0 && over(x).some((v) => v * ONE >= from && v * ONE <= y)) return true;
      }
      return false;
    }
    // Is there still a floor this many map pixels ahead?
    const solid = ({ p, to }, far) => !MAP.deck || !!under(p.x + (to === RIGHT ? far : -far) * ONE, p.y);
    // Buttons to get to x, y: runs, jumps up to platforms, drops off them, and stays out of the gaps
    function walk(c, x, y) {
      const { p } = c;
      if (MAP.deck && !under(x, Math.min(y, MAP.ground * ONE))) x = Math.max(MAP.deck.x0 + 26, Math.min(MAP.deck.x1 - 26, x / ONE)) * ONE; // they're falling: wait at the edge
      const dx = x - p.x, way = Math.abs(dx) < 7 * ONE ? 0 : dx > 0 ? RIGHT : LEFT, sign = way === RIGHT ? 1 : way ? -1 : 0, up = p.y - y;
      const press = (bit) => (p.prev & bit ? 0 : bit);
      still = way && p.ground && Math.abs(p.x - lastX) < ONE / 2 ? still + 1 : 0; lastX = p.x;
      if (p.ground) {
        if (still > 12) { still = 0; return way | press(JUMP); }
        if (up > 30 * ONE && Math.abs(dx) < 130 * ONE) return way | press(JUMP);
        if (up < -20 * ONE && p.ground === 2 && Math.abs(dx) < 90 * ONE && under(p.x, p.y + 12 * ONE)) return way | press(DOWN);
        if (sign && !under(p.x + sign * 26 * ONE + p.vx * 4, p.y)) return over(x).length ? way | press(JUMP) : 0; // the edge of a gap
        return way;
      }
      // About to miss the floor: the other way, and jump if that isn't enough
      if (!lands(p, sign)) {
        const back = p.x < (MAP.width / 2) * ONE ? 1 : -1, bits = back > 0 ? RIGHT : LEFT, saved = lands(p, back);
        if (!saved && lands(p, -back)) return back > 0 ? LEFT : RIGHT;
        if (!saved && p.vy > -ONE && !p.airJumps && !p.airUsed) { const b = Sim.SLOTS[p.kind][2][1]; if (MOVES[M[b]].rises && !p.cool2) { tap(SPECIAL | JUMP | bits); return bits; } }
        return bits | (!saved && p.airJumps && p.vy > -ONE ? press(JUMP) : p.prev & JUMP && p.vy < 0 ? JUMP : 0);
      }
      const higher = up > 10 * ONE;
      return way | (p.vy < -ONE / 2 ? (higher || p.prev & JUMP && plan === 'jump' ? JUMP : 0) : higher && p.airJumps ? press(JUMP) : 0);
    }
    // A trap between us and them, or null
    const trapAhead = ({ s, p, to }) => s.things.find((o) => o.maker !== i && TRAPS.has(o.type) && !o.ride && (o.x - p.x) * (to === RIGHT ? 1 : -1) > 0 && Math.abs(o.x - p.x) < (o.w + 34) * ONE && Math.abs(o.y - mid(p)) < (o.h + 20) * ONE);

    function move(c) {
      const { s, p, foe } = c;
      if (MAP.lamp && s.lamp.act === 1 && Math.abs(p.x / ONE - MAP.lamp.x) < MAP.lamp.half + 16 && p.y > MAP.lamp.y * ONE && L.trap > 50) return p.x < MAP.lamp.x * ONE ? LEFT : RIGHT;
      if (--planFor <= 0) {
        planFor = some(L.think, L.think * 3 + 12);
        const shy = FAR[p.kind] && c.gap < FAR[p.kind] ? 24 : 0, r = random() * 100;
        plan = foe.mercy > foe.late || foe.roll ? 'out' : r < 10 + shy ? 'out' : r < 22 + shy ? 'jump' : r < 30 + shy && level ? 'hold' : r < 45 + shy && level && c.gap > 70 ? 'dash' : !level && r > 78 ? 'hold' : 'in';
      }
      const trap = p.ground && plan !== 'out' && trapAhead(c), seenIt = trap && decide(`trap${s.frame - trap.age}`, () => (chance(L.trap) ? 1 : 0));
      if (seenIt) { if (!(p.prev & JUMP)) return JUMP | c.to; }
      if (plan === 'dash') { plan = 'in'; if (p.ground && c.gap > 50 && !p.dashRest && solid(c, 95)) { dash(c.to); return 0; } }
      if (plan === 'hold') return 0;
      if (plan === 'out') { const away = p.x + (c.to === RIGHT ? -60 : 60) * ONE; return away < 70 * ONE || away > (MAP.width - 70) * ONE ? walk(c, foe.x, foe.y) : walk(c, away, p.y); }
      if (plan === 'jump' && p.ground && c.gap > 20 && c.gap < 120 && !(p.prev & JUMP)) return walk(c, foe.x, foe.y) | JUMP;
      // Stop just inside reach
      const near = c.gap < 14 && Math.abs(c.dy) < 26;
      return near ? (c.ahead ? 0 : c.to) : walk(c, foe.x, foe.y);
    }
    // One answer for everything it sees, so a bot doesn't get to try again every step
    function decide(key, how) {
      if (!met.has(key)) { if (met.size > 60) met.clear(); met.set(key, how()); }
      return met.get(key);
    }

    // ---- Deciding ----
    // After a hit lands: go on, or stop there
    function follow(c) {
      const { s, p } = c, foe = s.players[1 - i], m = MOVES[p.move], t = timesOf(p, p.move);
      if (p.landed !== 1 || p.time <= t.start) return 0;
      const key = `${s.frame - p.time}/${p.move}`;
      if (chained === key) return 0;
      chained = key;
      if (!p.hitIt) { // they blocked it
        if (level > 1 && m.breaks && p.energy >= Sim.WILD && p.energy < Sim.ENERGY && chance(25)) { roll(c, 0); return null; }
        if (!m.light || !chance(L.combo / 2)) return 0;
      } else if (!chance(L.combo)) return 0;
      const k = Object.assign({}, c, { foe, dy: (p.y - foe.y) / ONE, across: Math.abs(foe.x - p.x) / ONE });
      k.gap = Math.max(0, k.across - (FIGHTERS[p.kind].w + FIGHTERS[foe.kind].w) / 2);
      if (p.hitIt && foe.health > 0 && chance(L.best) && p.move !== M.THROW && big(k)) return null;
      const power = p.hitIt && p.move !== M.BIG && p.move !== M.THROW && chance(L.special + (m.breaks || p.move === M.L3 ? 40 : 0)) && specials(k, true);
      if (power) { cast(k, power); return null; }
      const next = m.light && best(k, foe, foe.stun, ({ id }) => {
        if (m.air) return id !== p.move;
        return id === M.L1 ? p.move !== M.L3 : !((p.used >> id) & 1);
      });
      if (next) { tap(next.bits); return null; }
      if (!p.hitIt) return 0;
      if (m.chase && foe.y < p.y - 34 * ONE && (p.ground || p.airJumps) && solid(k, 30)) { tap(JUMP | (k.across > 12 ? k.to : 0), (q, n) => (n < 9 ? JUMP | q.to : null)); return null; }
      if (level && k.gap > 24 && p.chased < 2 && solid(k, 80)) { dash(k.to); return null; }
      return 0;
    }
    function defend(c) {
      const { s, p, danger: d, shot: o } = c;
      if (d) {
        const what = decide(`hit${d.born}/${d.id}`, () => (chance(L.block) ? (chance(L.parry) ? 'parry' : chance(L.roll) || d.grab || p.guard <= 1 ? 'roll' : 'block') : chance(L.special / 2) ? 'special' : ''));
        if (!what || !what.length) return false;
        met.set(`hit${d.born}/${d.id}`, '');
        if (what === 'special') { const a = specials(c); if (a) { cast(c, a); return true; } return false; }
        if (!p.ground) { if (p.airRoll && !p.rest && what === 'roll') { roll(c, c.from); return true; } return false; }
        if (d.grab) { tap(JUMP | c.from); return true; }
        if (what === 'roll' && !p.rest) { roll(c, chance(60) ? c.to : c.from); return true; }
        guard(c, what === 'parry' ? Math.max(0, d.left - 4) : 0, 12);
        return true;
      }
      if (o) {
        const what = decide(`shot${o.type}${s.frame - o.age}`, () => (chance(L.block) ? (chance(L.roll) ? 'roll' : 'block') : ''));
        if (!what) return false;
        met.set(`shot${o.type}${s.frame - o.age}`, '');
        const a = chance(L.special) && specials(c);
        if (a && ['gulp', 'howl', 'shell'].some((n) => a.move === M[n])) { cast(c, a); return true; }
        if (p.ground && what === 'block') { guard(c, 0, 14); return true; }
        if (!p.rest && (p.ground || p.airRoll)) { roll(c, c.to); return true; }
      }
      return false;
    }
    function think(c) {
      const { p, foe } = c, free = open(c), sure = free > 0;
      if (!p.ground && !lands(p, 0)) return; // first back over a floor
      if (foe.mercy > foe.late + 4 || foe.hidden) return;
      if (chance(L.best / 5) && big(c)) return;
      // Someone who only blocks gets thrown, or a full charge
      if (foe.block && p.ground && chance(L.attack)) {
        if (c.gap < 14 && flat(c, 20)) { tap(BLOCK | LIGHT | c.to); return; }
        if (level && c.gap < 32 && flat(c, 20) && chance(30)) { tap(HEAVY | c.to, (k, t) => (t < 60 && !Sim.isCharged(k.p) && k.p.move ? HEAVY : null)); return; }
      }
      const a = best(c, foe, free);
      if (a && chance(sure ? L.attack + 15 : L.attack)) {
        if (p.ground && foe.ground && !sure && c.gap < 10 && flat(c, 16) && chance(16)) tap(BLOCK | LIGHT | c.to); else tap(a.bits);
        return;
      }
      if (chance(L.special)) { const b = specials(c); if (b) { cast(c, b); return; } }
      if (sure && level && !a && c.gap > 40 && c.gap < 110 && p.ground && !p.dashRest && flat(c, 20) && solid(c, 80)) { dash(c.to); return; }
      if (p.ground && c.gap < 50 && foe.ground && !free && chance(L.guess)) guard(c, 0, some(10, 26));
    }

    // ---- Between rounds: takes a moment, then a good card. Easy takes any. ----
    function choose(s) {
      const q = s.pick[i];
      if (!q.left) { card = null; return 0; }
      const key = `${s.round}/${q.left}/${q.asking}`;
      if (!card || card.key !== key) {
        const size = q.asking ? Cards.CARDS[q.asking].choices.length : q.offers.length;
        let at = some(0, Math.max(0, size - 1));
        if (!q.asking && level) at = q.offers.map((id, n) => [Cards.CARDS[id].tier + random() * (id === 'bell' ? 0 : 1.4), n]).sort((a, b) => b[0] - a[0])[0][1];
        card = { key, at, wait: some(50, 110) };
      }
      if (--card.wait > 0) return 0;
      card.wait = 9; // one press at a time
      return q.at === card.at ? LIGHT : RIGHT;
    }

    // The buttons for this step
    function press(s) {
      if (s.paused || s.back) return 0;
      if (s.phase === 5) return s.skip[1 - i] && s.timer % 2 ? LIGHT : 0; // it skips the intro when you do
      if (s.phase === 4) return choose(s);
      if (s.phase !== 1) { act = null; seen = []; return 0; }
      if (s.round !== round) { round = s.round; met.clear(); chained = ''; wait = some(4, 20); planFor = 0; }
      Sim.useMap(s);
      const c = context(s, look(s)), { p } = c;
      if (p.health <= 0) return 0;
      if (p.cocoon) { act = null; return s.frame % L.mash ? 0 : LIGHT; }
      if (p.stun) {
        if (!wasStunned) steer = chance(L.steer);
        wasStunned = 1; act = null; wait = 0;
        return steer ? c.from : 0;
      }
      if (wasStunned) { // back on its feet: blocks if they're still there
        wasStunned = 0;
        if (p.ground && c.gap < 40 && chance(L.block / 2)) guard(c, 0, some(8, 18));
      }
      if (act) {
        const mine = act, bits = act(c, since++);
        if (bits !== null) return bits;
        if (act === mine) act = null;
      }
      if (p.move && !MOVES[p.move].special) { const bits = follow(c); return bits === null ? go(c) : bits; }
      if (p.move || p.lag || p.roll || p.dash) return 0;
      if (defend(c)) return go(c);
      if (--wait <= 0) { wait = some(L.think >> 1, L.think + (L.think >> 1)); think(c); if (act) return go(c); }
      const bits = move(c);
      return act ? go(c) : bits;
    }
    const go = (c) => { const bits = act(c, since++); if (bits !== null) return bits; act = null; return 0; };
    return { press, get level() { return level; }, name: L.name };
  }

  const api = { create, LEVELS, USE };
  if (typeof module !== 'undefined') module.exports = api; else root.Bot = api;
})(typeof self !== 'undefined' ? self : this);
