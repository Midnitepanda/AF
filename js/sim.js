// The rules of the fight, with no drawing and no keyboard code.
//
// For online play, the same inputs must always give the same fight on every
// computer. So everything here uses whole numbers only, never Math.random()
// or the clock. One step is 1/60 of a second.
// Positions and speeds are stored in 1/256 of a map pixel (the map is 564 x 270).
(function (root) {
  'use strict';

  const ONE = 256;
  const div = (a, b) => Math.trunc(a / b);
  const px = (n) => Math.round(n * ONE); // only for the constants below
  const IN = { LEFT: 1, RIGHT: 2, DOWN: 4, JUMP: 8, ROLL: 16, LIGHT: 32, HEAVY: 64, BLOCK: 128, SPECIAL: 256 };

  const FIGHTERS = {
    victor: {
      name: 'Victor', speed: 100, power: 110, reach: 0, health: 1050,
      w: 28, h: 35, run: px(2.9), groundAccel: px(0.42), airAccel: px(0.26),
      gravity: px(0.305), jump: px(6.7), airJump: px(6.1), airJumps: 1, maxFall: px(6),
      rollSpeed: px(4.4), rollFrames: 26, rollSafe: 16, rollRest: 10, glide: 0,
    },
    evenfall: {
      name: 'Evenfall', speed: 88, power: 88, reach: 2, health: 900,
      w: 18, h: 26, run: px(2.6), groundAccel: px(0.36), airAccel: px(0.3),
      gravity: px(0.26), jump: px(6.3), airJump: px(4.9), airJumps: 3, maxFall: px(5),
      rollSpeed: px(4.2), rollFrames: 20, rollSafe: 11, rollRest: 12, glide: px(0.9),
    },
    defeater: {
      name: 'Dung Defeater', speed: 125, power: 135, reach: 3, health: 1150,
      w: 28, h: 32, run: px(2.1), groundAccel: px(0.28), airAccel: px(0.18),
      gravity: px(0.36), jump: px(7.25), airJump: px(6.3), airJumps: 1, maxFall: px(7.5),
      rollSpeed: px(3.1), rollFrames: 32, rollSafe: 21, rollRest: 14, glide: 0,
    },
    narendra: {
      name: 'Narendra', speed: 95, power: 92, reach: 6, health: 900,
      w: 28, h: 20, run: px(3.1), groundAccel: px(0.55), airAccel: px(0.24),
      gravity: px(0.32), jump: px(6.9), airJump: px(6), airJumps: 1, maxFall: px(6.5),
      rollSpeed: px(5.2), rollFrames: 18, rollSafe: 9, rollRest: 10, glide: 0,
    },
  };

  // Every attack. Times are in steps (60 a second).
  // start: wind-up, on: when it can hit, end: recovery. push: how the enemy flies (forward, up).
  // box: how far forward it starts and ends from the edge of the body, then its low and high edge
  // as a percentage of body height.
  const MOVES = [
    null,
    { id: 'light1', start: 4, on: 3, end: 9, damage: 32, stun: 17, push: [1, 0], step: 1.4, box: [-6, 17, 40, 85] },
    { id: 'light2', start: 5, on: 3, end: 10, damage: 32, stun: 18, push: [1, 0], step: 1.8, box: [-6, 19, 25, 75] },
    { id: 'light3', start: 7, on: 3, end: 15, damage: 48, stun: 22, push: [1.2, 0], step: 2.4, box: [-6, 22, 30, 95] },
    { id: 'heavy', start: 12, on: 4, end: 20, damage: 80, stun: 38, push: [0.9, 6.4], step: 2.2, box: [-8, 23, 0, 150], breaks: 1 },
    { id: 'air', start: 5, on: 4, end: 9, damage: 34, stun: 24, push: [1.1, 3.4], step: 0, box: [-8, 18, -10, 95], air: 1 },
    { id: 'airheavy', start: 9, on: 4, end: 16, damage: 80, stun: 28, push: [4.6, -2.5], step: 0, box: [-8, 21, -30, 100], air: 1, breaks: 1 },
    { id: 'big', start: 15, on: 7, end: 22, damage: 135, stun: 40, push: [5.4, 5], step: 4.2, box: [-14, 26, -5, 125], breaks: 1 },
    { id: 'throw', start: 6, on: 2, end: 22, damage: 95, stun: 30, push: [4.2, 4.4], step: 1, box: [-10, 11, 10, 90], grabs: 1 },
    // Special moves. One without a box makes something happen when its wind-up ends.
    { id: 'star', start: 9, on: 1, end: 13, special: 1 },
    { id: 'shadowstep', start: 5, on: 7, end: 9, special: 1 },
    { id: 'orb', start: 12, on: 1, end: 14, special: 1, hovers: 1 },
    { id: 'trap', start: 14, on: 1, end: 12, special: 1, hovers: 1 },
    { id: 'throwball', start: 8, on: 1, end: 12, special: 1 },
    { id: 'slam', start: 13, on: 4, end: 19, damage: 60, stun: 34, push: [2.4, 5.4], step: 0, box: [-58, 24, -5, 90], breaks: 1, special: 1 },
    { id: 'newball', start: 34, on: 1, end: 6, special: 1 },
    { id: 'bolt', start: 6, on: 1, end: 9, special: 1 },
    { id: 'web', start: 11, on: 1, end: 13, special: 1 },
  ];
  const M = { L1: 1, L2: 2, L3: 3, HEAVY: 4, AIR: 5, AIRHEAVY: 6, BIG: 7, THROW: 8,
    STAR: 9, STEP: 10, ORB: 11, TRAP: 12, THROWBALL: 13, SLAM: 14, NEWBALL: 15, BOLT: 16, WEB: 17, SPECIAL: 98, SPECIAL2: 99 };
  // Each fighter's two specials: the special button, and block + special.
  const SPECIALS = {
    victor: { name: 'Ninja star', name2: 'Shadow step', moves: [M.STAR, M.STEP] },
    evenfall: { name: 'Moon orb', name2: 'Spell trap', moves: [M.ORB, M.TRAP] },
    defeater: { name: 'Dung ball', name2: 'Ball slam', moves: [M.THROWBALL, M.SLAM] },
    narendra: { name: 'Bolt', name2: 'Web', moves: [M.BOLT, M.WEB] },
  };
  // Things that fly or lie around. w and h are half sizes. life is how long they last.
  // most: how many one player can have out. The oldest goes when a new one is made.
  const THINGS = {
    star: { w: 5, h: 4, speed: px(6.6), life: 80, most: 2, damage: 36, stun: 20, push: [1.6, 0] },
    orb: { w: 7, h: 7, speed: px(2.7), life: 170, most: 1, damage: 60, stun: 26, push: [1.6, 3.8] },
    trap: { w: 10, h: 10, speed: 0, life: 1200, most: 2, damage: 85, stun: 42, push: [0.4, 6.6] },
    bolt: { w: 7, h: 3, speed: px(9), life: 60, most: 4, damage: 30, stun: 15, push: [1.2, 0] },
    web: { w: 8, h: 24, speed: 0, life: 540, most: 3 },
    dung: { w: 8, h: 8, speed: px(5.4), life: 0, most: 1, damage: 45, stun: 26, push: [3, 3.8] },
  };
  const TRAP_READY = 36, WEB_HOLD = 75, ORB_FULL = 45, HOVER = 100;
  const SILK = 6; // stored in halves: a bolt or a web costs 2, a melee hit gives 2, a bolt that hits gives 1
  const BALL_MAX = 3, BALL_GROW = 26;
  const ballSize = (n) => 5 + n * 3; // half its width
  // What makes each fighter's big move (down, forward, heavy) their own.
  const BIG = {
    victor: { name: 'Belly flop', rise: px(5.2) },
    evenfall: { name: 'Night swoop', rise: px(3), fast: 1 },
    defeater: { name: 'Horn charge', armor: 1 },
    narendra: { name: 'Leg lance', reach: 14 },
  };
  // A guard holds until it has blocked this many heavy or big moves. A fully charged heavy breaks it in one.
  const GUARD = 3, GUARD_WAIT = 120, GUARD_REFILL = 60;
  // Hold heavy on the ground to charge it. It's full after CHARGE steps and lets go by itself at CHARGE_MAX.
  const CHARGE = 36, CHARGE_MAX = 80;
  const isCharged = (p) => p.move === M.HEAVY && p.charge >= CHARGE;
  const WINS_NEEDED = 3, READY = 80, KO_TIME = 130;
  // Later hits in a combo do less damage, so no combo lasts forever.
  const damageScale = (n) => Math.max(30, 100 - (n - 1) * 8);
  const timing = (kind, m) => {
    const speed = FIGHTERS[kind].speed, t = (n) => Math.max(1, div(n * speed + 50, 100));
    return { start: t(m.start), on: m.on, end: t(m.end) };
  };

  // Shapes measured from assets/first-map.png.
  const MAP = {
    width: 564, height: 270, ground: 238, ceiling: 30,
    platforms: [
      { x0: 125, x1: 201, y: 169 },
      { x0: 350, x1: 426, y: 169 },
      { x0: 233, x1: 318, y: 112 },
      { x0: 439, x1: 508, y: 142 },
    ],
    cliffTop: { x1: 41, y0: 98, y1: 113 },
    // [height on screen, how far the wall reaches]
    leftWall: [[113, 41], [164, 55], [178, 58], [185, 56], [200, 42], [211, 28], [229, 20], [238, 16]],
    rightWall: [[0, 508], [217, 508], [238, 491]],
  };

  const COYOTE = 6, BUFFER = 7, WALL_LOCK = 9;
  const WALL_PUSH = px(3.7), WALL_JUMP = px(6.2), WALL_SLIDE = px(1.4);
  const FRICTION = px(0.38), FAST_FALL = px(8.5);
  const BALL_R = 9;

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  function toward(v, target, step) {
    return v < target ? Math.min(v + step, target) : Math.max(v - step, target);
  }
  function wallAt(table, y) {
    if (y <= table[0][0]) return table[0][1];
    for (let i = 1; i < table.length; i++) {
      const [y0, x0] = table[i - 1], [y1, x1] = table[i];
      if (y <= y1) return x0 + div((x1 - x0) * (y - y0), y1 - y0);
    }
    return table[table.length - 1][1];
  }
  // Top of the cliff at x, in 1/256 pixels.
  function cliffY(x) {
    const c = MAP.cliffTop;
    return c.y0 * ONE + div(clamp(x, 0, c.x1 * ONE) * (c.y1 - c.y0), c.x1);
  }

  function makePlayer(kind, x, face) {
    return {
      kind, x: x * ONE, y: MAP.ground * ONE, vx: 0, vy: 0, face,
      ground: 1, // 0 air, 1 solid ground, 2 floating platform, 3 cliff top
      coyote: 0, buffer: 0, airJumps: FIGHTERS[kind].airJumps, airRoll: 1,
      roll: 0, rollDir: 0, rest: 0, wall: 0, wallLock: 0, drop: 0, fast: 0, rising: 0,
      stun: 0, hitWait: 0, dodgeWait: 0, hits: 0, dodges: 0, prev: 0,
      health: FIGHTERS[kind].health, move: 0, time: 0, landed: 0, want: 0, wantFor: 0, airHits: 0,
      block: 0, guard: GUARD, guardWait: 0, charge: 0, combo: 0, launched: 0, mercy: 0, lag: 0, downFor: 0, motion: 0, motionDir: 0, calm: 0, best: 0,
      silk: SILK, ball: 1, hover: HOVER, stepRest: 0, webbed: 0, // for the specials
    };
  }
  // options.practice: no rounds, and health comes back. options.ball: the practice ball.
  function create(kinds, options) {
    const o = options || {};
    return {
      frame: 0, practice: o.practice ? 1 : 0,
      phase: o.practice ? 1 : 0, // 0 get ready, 1 fight, 2 knocked out, 3 match over
      timer: READY, round: 1, wins: [0, 0], winner: -1,
      players: [makePlayer(kinds[0], 200, 1), makePlayer(kinds[1], 360, -1)],
      things: [],
      ball: { on: o.ball ? 1 : 0, x: 280 * ONE, y: 60 * ONE, vx: px(2.3), vy: px(1.7) },
    };
  }
  function isSafe(p) {
    if (p.move === M.STEP) return inShadow(p);
    const f = FIGHTERS[p.kind];
    const done = f.rollFrames - p.roll;
    return p.roll > 0 && done >= 2 && done < 2 + f.rollSafe;
  }

  function inShadow(p) {
    const t = timing(p.kind, MOVES[M.STEP]);
    return p.move === M.STEP && p.time >= t.start && p.time < t.start + MOVES[M.STEP].on;
  }
  function stepPlayer(s, i, input, events) {
    const p = s.players[i];
    const f = FIGHTERS[p.kind];
    const say = (type) => events.push({ type, player: i, kind: p.kind, x: p.x, y: p.y, dir: p.face });
    const hit = input & ~p.prev;
    p.prev = input;
    for (const t of ['buffer', 'rest', 'wallLock', 'drop', 'hitWait', 'dodgeWait', 'mercy', 'lag', 'downFor', 'motion', 'wantFor', 'stepRest', 'webbed']) if (p[t]) p[t]--;
    if (p.ground) p.coyote = COYOTE; else if (p.coyote) p.coyote--;
    if (hit & IN.JUMP) p.buffer = BUFFER;
    const dir = (input & IN.RIGHT ? 1 : 0) - (input & IN.LEFT ? 1 : 0);

    readAttack(p, input, hit, dir);
    // A worn guard comes back once nothing has hit it for a while.
    if (p.guardWait) p.guardWait--;
    else if (p.guard < GUARD) { p.guard++; p.guardWait = GUARD_REFILL; }

    if (p.stun) {
      p.stun--;
      p.buffer = 0;
      if (p.ground) p.vx = toward(p.vx, 0, FRICTION >> 1);
      else {
        // The longer the combo, the more the player being hit can steer.
        const steer = 3 * Math.min(p.combo, 12);
        p.vx = clamp(p.vx + dir * steer, -px(6), px(6));
        if (input & IN.DOWN) p.vy += steer; else if (input & IN.JUMP) p.vy -= steer;
      }
      if (!p.stun) { p.combo = 0; p.launched = 0; }
    } else if (p.lag) {
      if (p.ground) p.vx = toward(p.vx, 0, FRICTION);
    } else if (p.move) {
      stepMove(s, i, f, input, dir, say);
    } else if (p.roll) {
      p.roll--;
      // Full speed first, then slow down over the last third.
      p.vx = p.rollDir * f.rollSpeed;
      if (p.roll * 3 < f.rollFrames) p.vx = div(p.vx * (p.roll * 3 + f.rollFrames), f.rollFrames * 2);
      if (!p.roll) p.rest = f.rollRest;
    } else if (p.wantFor) {
      p.block = 0;
      startMove(s, i, dir, say);
    } else if ((input & IN.BLOCK) && p.ground && !(hit & IN.ROLL)) {
      if (dir) p.face = dir;
      p.block = 1;
      p.vx = toward(p.vx, 0, FRICTION);
      p.buffer = 0;
    } else {
      p.block = 0;
      if (dir && !p.wallLock) p.face = dir;
      const accel = p.ground ? f.groundAccel : p.wallLock ? 0 : f.airAccel;
      if (dir) p.vx = toward(p.vx, dir * f.run, accel);
      else p.vx = toward(p.vx, 0, p.ground ? FRICTION : f.airAccel >> 2);

      if ((hit & IN.DOWN) && p.ground === 2) { p.drop = 10; p.ground = 0; p.coyote = 0; }

      if ((hit & IN.ROLL) && !p.rest && (p.ground || p.airRoll)) {
        if (!p.ground) { p.airRoll = 0; p.vy = Math.min(p.vy, 0) >> 1; }
        p.rollDir = dir || p.face;
        p.face = p.rollDir;
        p.roll = f.rollFrames;
        p.rising = 0;
        p.fast = 0;
        say('roll');
      } else if (p.buffer) {
        if (p.coyote) {
          p.vy = -f.jump; p.ground = 0; p.coyote = 0; p.buffer = 0; p.rising = 1; p.fast = 0;
          say('jump');
        } else if (p.wall) {
          p.vx = -p.wall * WALL_PUSH; p.vy = -WALL_JUMP; p.face = -p.wall;
          p.wallLock = WALL_LOCK; p.buffer = 0; p.rising = 1; p.fast = 0; p.airRoll = 1;
          say('wall');
        } else if (p.airJumps) {
          p.airJumps--; p.vy = -f.airJump; p.buffer = 0; p.rising = 1; p.fast = 0;
          if (dir) p.vx = dir * f.run;
          say('airjump');
        }
      }
      // Letting go of jump early makes a shorter hop.
      if (p.rising && !(input & IN.JUMP) && p.vy < 0) { p.vy = p.vy >> 1; p.rising = 0; }
      if (p.vy >= 0) p.rising = 0;
      if ((hit & IN.DOWN) && !p.ground && p.vy > -px(1) && !p.drop) p.fast = 1;
    }

    // Falling. Evenfall hangs in the air while casting, for a limited time per jump.
    if (inShadow(p)) p.vy = 0;
    else if (!p.ground && p.move && MOVES[p.move].hovers && p.hover) { p.hover--; p.vy = toward(p.vy, 0, px(1)); }
    else if (!p.ground) {
      p.vy += p.roll ? f.gravity >> 1 : f.gravity;
      let limit = p.stun ? px(7) : p.fast ? FAST_FALL : f.maxFall;
      if (f.glide && (input & IN.JUMP) && !p.fast && !p.roll && !p.stun) limit = f.glide;
      if (p.wall && dir === p.wall && !p.fast && !p.roll && !p.stun) limit = Math.min(limit, WALL_SLIDE);
      if (p.vy > limit) p.vy = limit;
    }

    move(p, f, say);
  }

  // Works out which attack was asked for. It's remembered for a few steps so combos flow.
  function readAttack(p, input, hit, dir) {
    if (hit & IN.DOWN) p.downFor = 16;
    if (dir && p.downFor && (hit & (IN.LEFT | IN.RIGHT))) { p.motion = 12; p.motionDir = dir; }
    let want = 0;
    if (hit & IN.SPECIAL) want = input & IN.BLOCK ? M.SPECIAL2 : M.SPECIAL;
    else if ((hit & IN.LIGHT) && (input & IN.BLOCK)) want = M.THROW;
    else if (hit & IN.HEAVY) want = p.motion ? M.BIG : M.HEAVY;
    else if (hit & IN.LIGHT) want = M.L1;
    if (want) { p.want = want; p.wantFor = 9; }
  }
  function startMove(s, i, dir, say) {
    const p = s.players[i];
    let id = p.want;
    if (id >= M.SPECIAL) {
      id = SPECIALS[p.kind].moves[id - M.SPECIAL];
      if (p.kind === 'defeater' && !p.ball) id = M.NEWBALL;
      const busy = p.kind === 'narendra' && p.silk < 2 || id === M.STEP && p.stepRest ||
        id === M.ORB && s.things.some((o) => o.type === 'orb' && o.owner === i);
      if (busy) { p.wantFor = 0; say('empty'); return; }
    } else if (!p.ground) id = id === M.BIG ? M.BIG : id === M.HEAVY ? M.AIRHEAVY : M.AIR;
    if (id === M.BIG) { p.face = p.motionDir; p.motion = 0; } else if (dir) p.face = dir;
    if (id === M.AIR && p.airHits >= 4) { p.wantFor = 0; return; }
    if (id === M.AIR) p.airHits++;
    p.move = id; p.time = 0; p.charge = 0; p.landed = 0; p.wantFor = 0; p.rising = 0; p.fast = 0;
    say('swing');
  }
  function stepMove(s, i, f, input, dir, say) {
    const p = s.players[i];
    const m = MOVES[p.move], t = timing(p.kind, m), big = p.move === M.BIG ? BIG[p.kind] : null;
    if (p.move === M.HEAVY && p.time === Math.max(1, t.start - 4) && (input & IN.HEAVY) && p.charge < CHARGE_MAX) {
      p.charge++;
      if (p.charge === CHARGE) say('charged');
    } else if (p.move === M.ORB && p.time === t.start - 2 && (input & IN.SPECIAL) && p.charge < ORB_FULL + 30) {
      // Hold special for a bigger orb.
      p.charge++;
      if (p.charge === ORB_FULL) say('charged');
    } else if (p.move === M.THROWBALL && p.time === 3 && (input & IN.SPECIAL)) {
      // Hold special to pack more dung on the ball. A quick tap throws it.
      p.charge++;
      if (p.charge > 9 && (p.charge - 9) % BALL_GROW === 0 && p.ball < BALL_MAX) { p.ball++; say('grow'); }
    } else if (p.move === M.THROWBALL && p.time === 3 && p.charge > 9) {
      p.move = 0; return;
    } else p.time++;
    if (m.special && p.time === t.start) useSpecial(s, i, f, say);
    if (inShadow(p)) { p.vx = p.face * px(13); return; }
    if (p.move === M.STEP && p.time === t.start + m.on) {
      p.vx = p.face * px(1); p.stepRest = 50;
      const foe = s.players[1 - i];
      p.face = foe.x > p.x ? 1 : -1; // comes out facing the enemy
      say('appear');
    }
    if (p.ground) p.vx = toward(p.vx, 0, FRICTION);
    else if (dir && !big) p.vx = toward(p.vx, dir * f.run, f.airAccel >> 1);
    if (p.time === Math.max(1, t.start - 3) && m.step) {
      p.vx = p.face * div(px(m.step) * (big && big.fast ? 135 : 100), 100);
      if (big && big.rise) { p.vy = -big.rise; p.ground = 0; p.coyote = 0; }
    }
    // Once a hit lands you can go straight into the next attack.
    if (p.landed && p.time > t.start) {
      const next = p.want;
      // Any normal hit can lead into a special.
      if (p.wantFor && next >= M.SPECIAL && !m.special && p.move !== M.BIG && p.move !== M.THROW) {
        p.move = 0; startMove(s, i, dir, say); return;
      }
      if (p.wantFor && p.ground) {
        let go = 0;
        if (next === M.L1 && p.move < M.L3) go = p.move + 1;
        else if (next === M.HEAVY && p.move <= M.L3) go = M.HEAVY;
        else if (next === M.BIG && p.move <= M.HEAVY) go = M.BIG;
        if (go) { if (go === M.BIG) { p.face = p.motionDir; p.motion = 0; } p.move = go; p.time = 0; p.charge = 0; p.landed = 0; p.wantFor = 0; say('swing'); return; }
      } else if (p.wantFor && p.move === M.AIR && next !== M.THROW) {
        p.move = 0; startMove(s, i, 0, say); return;
      }
      // Jump after a launcher or an air hit to chase them.
      if (p.buffer && (p.move === M.HEAVY && p.ground || p.move === M.AIR && p.airJumps)) {
        if (!p.ground) p.airJumps--;
        p.vy = -(p.ground ? f.jump : f.airJump); p.ground = 0; p.coyote = 0; p.buffer = 0; p.rising = 0; p.move = 0; p.airHits = 0;
        p.vx = p.face * (f.run >> 1);
        say('jump'); return;
      }
    }
    if (p.time >= t.start + t.on + t.end) p.move = 0;
  }
  function useSpecial(s, i, f, say) {
    const p = s.players[i], front = p.face * ((f.w >> 1) + 4) * ONE, mid = p.y - ((f.h * ONE) >> 1);
    if (p.move === M.STAR) {
      // In the air it flies down at an angle.
      addThing(s, i, 'star', p.x + front, mid, { vy: p.ground ? 0 : px(3) });
    } else if (p.move === M.ORB) {
      addThing(s, i, 'orb', p.x + front, mid, p.charge >= ORB_FULL ? { size: 2, w: 11, h: 11 } : {});
    } else if (p.move === M.TRAP) {
      addThing(s, i, 'trap', p.x + p.face * 26 * ONE, p.ground ? p.y - 10 * ONE : mid, {});
    } else if (p.move === M.BOLT) {
      p.silk -= 2; addThing(s, i, 'bolt', p.x + front, mid, {});
    } else if (p.move === M.WEB) {
      p.silk -= 2;
      addThing(s, i, 'web', p.x + p.face * 38 * ONE, p.ground ? p.y - THINGS.web.h * ONE : mid, {});
    } else if (p.move === M.THROWBALL) {
      dropBall(s, i, p.face * THINGS.dung.speed, -px(2.6), 1);
    } else if (p.move === M.NEWBALL) {
      s.things = s.things.filter((o) => o.type !== 'dung' || o.maker !== i);
      p.ball = 1; say('grow'); return;
    } else if (p.move === M.STEP) { say('vanish'); return; }
    say('cast');
  }
  function addThing(s, owner, type, x, y, more) {
    const d = THINGS[type], p = s.players[owner];
    const mine = s.things.filter((o) => o.type === type && o.maker === owner);
    if (mine.length >= d.most) s.things.splice(s.things.indexOf(mine[0]), 1);
    const o = Object.assign({ type, owner, maker: owner, x, y, vx: p.face * d.speed, vy: 0, w: d.w, h: d.h, age: 0, life: d.life, size: 1, hot: 1, wait: 0, held: 0 }, more);
    const reach = o.w * ONE;
    o.x = clamp(o.x, wallAt(MAP.leftWall, Math.max(113, o.y >> 8)) * ONE + reach, wallAt(MAP.rightWall, o.y >> 8) * ONE - reach);
    s.things.push(o);
    return o;
  }
  // The dung ball leaves the beetle. hot: it can hurt someone.
  function dropBall(s, i, vx, vy, hot) {
    const p = s.players[i], r = ballSize(p.ball), f = FIGHTERS[p.kind];
    addThing(s, i, 'dung', p.x + p.face * (f.w >> 1) * ONE, p.y - ((f.h * ONE) >> 1), { vx, vy, hot, size: p.ball, w: r, h: r });
    p.ball = 0;
  }
  const overlaps = (o, x0, y0, x1, y1) => (o.x >> 8) + o.w >= x0 && (o.x >> 8) - o.w <= x1 && (o.y >> 8) + o.h >= y0 && (o.y >> 8) - o.h <= y1;

  function stepThings(s, events, live) {
    const gone = new Set();
    const say = (type, o, player, extra) => events.push(Object.assign({ type, player, x: o.x, y: o.y, dir: o.vx < 0 ? -1 : 1, thing: o.type }, extra));
    // Attacks can hit things too.
    if (live) s.players.forEach((p, i) => {
      const b = hitBox(p);
      if (!b) return;
      for (const o of s.things) {
        if (o.wait || gone.has(o) || !overlaps(o, b.x0, b.y0, b.x1, b.y1)) continue;
        if (o.type === 'dung') {
          if (i !== o.maker && MOVES[p.move].breaks) { gone.add(o); say('crumble', o, i); continue; }
          o.owner = i; o.hot = 1; o.wait = 14; o.age = 0;
          o.vx = p.face * px(6.4); o.vy = -px(2.8);
          say('knock', o, i);
        } else if (o.owner !== i) { gone.add(o); say('crumble', o, i); }
      }
    });
    for (const o of s.things) {
      if (gone.has(o)) continue;
      const d = THINGS[o.type], foe = 1 - o.owner, q = s.players[foe], g = FIGHTERS[q.kind];
      o.age++;
      if (o.wait) o.wait--;
      if (o.life && o.age >= o.life) { gone.add(o); say('fade', o, o.owner); continue; }
      if (o.type === 'orb') {
        // Drifts toward the enemy's height.
        const aim = q.y - ((g.h * ONE) >> 1);
        o.vy = toward(o.vy, clamp(aim - o.y, -px(0.9), px(0.9)), px(0.05));
      }
      if (o.type === 'dung') rollBall(s, o);
      else {
        o.x += o.vx; o.y += o.vy;
        const y = o.y >> 8;
        if (d.speed && (o.x < wallAt(MAP.leftWall, Math.max(113, y)) * ONE || o.x > wallAt(MAP.rightWall, y) * ONE || y > MAP.ground)) { gone.add(o); say('fade', o, o.owner); continue; }
      }
      // The beetle picks his ball back up by touching it once it's calm, or his own throw after a moment.
      const maker = s.players[o.maker];
      if (o.type === 'dung' && !maker.ball && !maker.stun && o.age > 24 && (!o.hot || o.owner === o.maker)) {
        const f = FIGHTERS[maker.kind], x = maker.x >> 8, y = maker.y >> 8;
        if (overlaps(o, x - (f.w >> 1), y - f.h, x + (f.w >> 1), y)) { maker.ball = o.size; gone.add(o); say('pickup', o, o.maker); continue; }
      }
      if (!live || !o.hot || q.health <= 0 || q.mercy) continue;
      const x = q.x >> 8, y = q.y >> 8;
      if (!overlaps(o, x - (g.w >> 1), y - g.h, x + (g.w >> 1), y)) continue;
      if (isSafe(q)) continue;
      if (o.type === 'web') {
        // Sticky: you crawl until you hit the web or it tears.
        q.vx = clamp(q.vx, -px(0.45), px(0.45)); q.vy = clamp(q.vy, -px(0.6), px(0.4));
        q.fast = 0; q.rising = 0; q.webbed = 2;
        if (++o.held > WEB_HOLD) { gone.add(o); say('crumble', o, foe); }
        continue;
      }
      if (o.wait || o.type === 'trap' && o.age < TRAP_READY) continue;
      const face = o.vx ? (o.vx > 0 ? 1 : -1) : q.x >= o.x ? 1 : -1;
      const scale = o.type === 'dung' ? 1 + o.size : o.size === 2 ? 3 : 2; // in halves
      const m = Object.assign({}, d, { damage: div(d.damage * scale, 2), breaks: o.type === 'dung' && o.size === BALL_MAX ? 1 : 0 });
      const before = events.length;
      land(s, events, { by: o.owner, m, id: 0, thing: o.type, face, blocked: q.block && q.face === -face, x: o.x, y: o.y });
      if (o.type === 'bolt' && events[before].type !== 'block') gainSilk(s.players[o.owner], 1);
      if (o.type === 'dung') { o.vx = -div(o.vx, 3); o.vy = -px(3); o.hot = 0; o.age = 0; } else gone.add(o);
    }
    s.things = s.things.filter((o) => !gone.has(o));
  }
  function gainSilk(p, n) { if (p.kind === 'narendra') p.silk = Math.min(SILK, p.silk + n); }
  function rollBall(s, o) {
    const r = o.h * ONE, from = o.y + r;
    o.vy = Math.min(o.vy + px(0.28), px(7));
    o.x += o.vx; o.y += o.vy;
    const y = clamp(o.y >> 8, 113, MAP.ground), lo = wallAt(MAP.leftWall, y) * ONE + r, hi = wallAt(MAP.rightWall, y) * ONE - r;
    if (o.x < lo) { o.x = lo; o.vx = Math.abs(div(o.vx * 3, 5)); }
    if (o.x > hi) { o.x = hi; o.vx = -Math.abs(div(o.vx * 3, 5)); }
    if (o.y - r < MAP.ceiling * ONE) { o.y = MAP.ceiling * ONE + r; o.vy = Math.abs(o.vy); }
    if (o.vy < 0) return;
    const top = platformAt(o.x, 0, from, o.y + r), floor = o.y + r >= MAP.ground * ONE ? MAP.ground * ONE : top ? top.y * ONE : 0;
    if (!floor) return;
    o.y = floor - r;
    o.vy = o.vy > px(1.6) ? -div(o.vy, 2) : 0;
    o.vx = toward(o.vx, 0, px(0.05));
    if (Math.abs(o.vx) < px(1.4)) o.hot = 0;
  }

  // The area an attack can hit right now, in whole map pixels, or null.
  function hitBox(p) {
    if (!p.move || !MOVES[p.move].box) return null;
    const m = MOVES[p.move], t = timing(p.kind, m), f = FIGHTERS[p.kind];
    if (p.time < t.start || p.time >= t.start + t.on) return null;
    return areaOf(p, m, f);
  }
  function areaOf(p, m, f) {
    const half = f.w >> 1, x = p.x >> 8, y = p.y >> 8;
    const extra = f.reach + (p.move === M.BIG ? BIG[p.kind].reach | 0 : 0);
    const near = half + m.box[0], far = half + m.box[1] + extra;
    return {
      x0: p.face > 0 ? x + near : x - far, x1: p.face > 0 ? x + far : x - near,
      y0: y - div(f.h * m.box[3], 100), y1: y - div(f.h * m.box[2], 100),
    };
  }
  function strike(s, events) {
    // Look at both players first, so two attacks at the same moment both count.
    const hits = [];
    s.players.forEach((p, i) => {
      const q = s.players[1 - i], b = hitBox(p), g = FIGHTERS[q.kind];
      if (!b || p.landed || isSafe(q) || q.mercy || q.health <= 0) return;
      const x = q.x >> 8, y = q.y >> 8, half = g.w >> 1;
      if (b.x1 < x - half || b.x0 > x + half || b.y1 < y - g.h || b.y0 > y) return;
      if (MOVES[p.move].grabs && (!q.ground || q.stun)) return;
      hits.push([p, q, i, p.move, isCharged(p), p.face, q.block && q.face === -p.face]);
    });
    for (const [p, q, i, id, charged, face, blocked] of hits) {
      let m = MOVES[id];
      if (id === M.SLAM) m = Object.assign({}, m, { damage: div(m.damage * (1 + p.ball), 2) });
      p.landed = 1;
      const before = events.length;
      land(s, events, { by: i, m, id, charged, face, blocked, x: (q.x + p.x) >> 1, y: q.y - ((FIGHTERS[q.kind].h * ONE) >> 1) });
      if (events[before].type === 'block') p.vx = -face * px(1);
      else gainSilk(p, 2);
    }
  }
  // Someone gets hit, by an attack or by a thing. Always adds one event first.
  function land(s, events, { by: i, m, id, thing, charged, face, blocked, x, y }) {
    const p = s.players[i], q = s.players[1 - i], f = FIGHTERS[p.kind];
    const say = (type, extra) => events.push(Object.assign({ type, player: 1 - i, x, y, dir: face, move: id, thing }, extra));
    const guarding = blocked && !m.grabs;
    if (guarding && m.breaks) { q.guard = charged ? 0 : q.guard - 1; q.guardWait = GUARD_WAIT; }
    const broke = guarding && q.guard <= 0;
    if (guarding && !broke) {
      q.lag = m.breaks ? 13 : 9; q.vx = face * px(m.breaks ? 2.6 : 1.8);
      say('block', { heavy: m.breaks | 0 }); return;
    }
    if (broke) { q.guard = GUARD; q.guardWait = 0; }
    q.combo++;
    let damage = div(div(m.damage * f.power, 100) * damageScale(q.combo), 100);
    if (charged) damage = div(damage * 3, 2);
    if (broke) damage >>= 1;
    q.health = Math.max(0, q.health - damage);
    q.calm = 0; q.block = 0;
    p.best = Math.max(p.best, q.combo);
    // Dung Defeater doesn't flinch in the middle of a horn charge.
    if (q.move === M.BIG && BIG[q.kind].armor && !m.grabs && q.health > 0) { q.combo = 0; say('armor', { damage }); return; }
    // A strong hit or a throw knocks the dung ball loose.
    if (q.kind === 'defeater' && q.ball && (m.breaks || m.grabs)) dropBall(s, 1 - i, face * px(1.5), -px(4), 0);
    q.stun = broke ? 42 : Math.max(8, m.stun - Math.max(0, q.combo - 6) * 2);
    q.move = 0; q.roll = 0; q.lag = 0; q.fast = 0; q.rising = 0; q.wantFor = 0; q.face = -face;
    q.vx = face * px(broke ? 1 : m.push[0]);
    if (!broke && (m.push[1] || !q.ground)) {
      q.vy = -px(m.push[1] || 2.4); q.ground = 0; q.coyote = 0; q.launched = 1;
    }
    if (q.health <= 0) { q.stun = 200; q.vx = face * px(5); q.vy = -px(5); q.ground = 0; q.launched = 1; }
    say(broke ? 'break' : m.grabs ? 'throw' : 'hit', { damage, combo: q.combo });
  }
  // Rounds: get ready, fight until someone drops, first to three.
  function referee(s, events) {
    const [a, b] = s.players;
    if (s.practice) {
      for (const p of s.players) if (!p.stun && ++p.calm > 45) p.health = FIGHTERS[p.kind].health;
      return;
    }
    if (s.phase === 1 && (a.health <= 0 || b.health <= 0)) {
      s.phase = 2; s.timer = KO_TIME;
      s.winner = a.health > 0 ? 0 : b.health > 0 ? 1 : -1; // both down: nobody scores
      if (s.winner >= 0) s.wins[s.winner]++;
      events.push({ type: 'ko', player: s.winner, x: a.x, y: a.y, dir: 1 });
    } else if (s.phase === 0 || s.phase === 2) {
      if (--s.timer > 0) return;
      if (s.phase === 0) { s.phase = 1; events.push({ type: 'fight', player: 0, x: 0, y: 0, dir: 1 }); }
      else if (s.winner >= 0 && s.wins[s.winner] >= WINS_NEEDED) s.phase = 3;
      else {
        s.round++; s.phase = 0; s.timer = READY; s.winner = -1;
        s.players = [makePlayer(a.kind, 200, 1), makePlayer(b.kind, 360, -1)];
        s.things = [];
      }
    }
  }

  function move(p, f, say) {
    const half = (f.w * ONE) >> 1;
    const oldY = p.y;
    const aboveCliff = oldY <= cliffY(p.x) + 3 * ONE;
    p.x += p.vx;
    if (!p.ground) p.y += p.vy;

    // Walls
    p.wall = 0;
    const feet = p.y >> 8, head = feet - f.h;
    let left = 0;
    if (!aboveCliff) for (const y of [feet, feet - (f.h >> 1), head]) if (y >= 113) left = Math.max(left, wallAt(MAP.leftWall, y));
    const right = Math.min(wallAt(MAP.rightWall, feet), wallAt(MAP.rightWall, head));
    const minX = left * ONE + half, maxX = right * ONE - half;
    const touching = 2 * ONE;
    if (p.x <= minX + touching) {
      if (p.x < minX) { p.x = Math.min(minX, p.x + 8 * ONE); bump(p, 1); }
      if (left) p.wall = -1;
    } else if (p.x >= maxX - touching) {
      if (p.x > maxX) { p.x = maxX; bump(p, -1); }
      p.wall = 1;
    }
    if (p.y < MAP.ceiling * ONE) { p.y = MAP.ceiling * ONE; if (p.vy < 0) p.vy = 0; }

    // Floors
    const was = p.ground;
    let land = 0, floor = 0;
    const onCliff = aboveCliff && p.x < MAP.cliffTop.x1 * ONE + (half >> 1);
    if (was) {
      if (was === 1) { land = 1; floor = MAP.ground * ONE; }
      else if (was === 3 && onCliff) { land = 3; floor = cliffY(p.x); }
      else if (was === 2 && platformAt(p.x, half, p.y, p.y)) { land = 2; floor = p.y; }
    } else if (p.vy >= 0) {
      if (p.y >= MAP.ground * ONE) { land = 1; floor = MAP.ground * ONE; }
      else if (onCliff && p.y >= cliffY(p.x)) { land = 3; floor = cliffY(p.x); }
      else if (!p.drop) {
        const hit = platformAt(p.x, half, oldY, p.y);
        if (hit) { land = 2; floor = hit.y * ONE; }
      }
    }
    p.ground = land;
    if (land) {
      p.y = floor; p.vy = 0; p.fast = 0; p.wall = 0;
      p.airJumps = f.airJumps; p.airRoll = 1;
      p.airHits = 0; p.hover = HOVER;
      if (!was) {
        say('land');
        if (p.move && MOVES[p.move].air) { p.move = 0; p.lag = 5; }
        // After being knocked down you get a moment to stand up.
        if (p.stun && p.launched && p.health > 0) { p.stun = 0; p.combo = 0; p.launched = 0; p.lag = 12; p.mercy = 24; p.vx >>= 1; }
      }
    }
  }
  function platformAt(x, half, from, to) {
    for (const s of MAP.platforms) {
      if (from <= s.y * ONE && to >= s.y * ONE && x > s.x0 * ONE - (half >> 1) && x < s.x1 * ONE + (half >> 1)) return s;
    }
    return null;
  }
  // Someone who was hit bounces off a wall. Everyone else just stops.
  function bump(p, away) {
    if (p.vx * away >= 0) return;
    p.vx = p.stun ? -div(p.vx * 3, 4) : 0;
  }

  // A practice ball to test rolls on. It's for training only.
  function stepBall(s, events) {
    const b = s.ball;
    if (!b.on) return;
    b.x += b.vx; b.y += b.vy;
    if (b.x < 70 * ONE && b.vx < 0 || b.x > 496 * ONE && b.vx > 0) b.vx = -b.vx;
    if (b.y < 45 * ONE && b.vy < 0 || b.y > (MAP.ground - BALL_R) * ONE && b.vy > 0) b.vy = -b.vy;
    s.players.forEach((p, i) => {
      const f = FIGHTERS[p.kind];
      const dx = Math.abs(b.x - p.x) >> 8, dy = Math.abs(b.y - (p.y - ((f.h * ONE) >> 1))) >> 8;
      if (dx > (f.w >> 1) + BALL_R - 2 || dy > (f.h >> 1) + BALL_R - 2) return;
      if (p.mercy) return;
      if (isSafe(p)) {
        if (!p.dodgeWait && !p.hitWait) { p.dodges++; events.push({ type: 'dodge', player: i, x: p.x, y: p.y, dir: p.face }); }
        p.dodgeWait = 30;
      } else if (!p.hitWait && !p.dodgeWait) {
        p.hits++; p.hitWait = 50; p.stun = 20; p.roll = 0; p.move = 0; p.lag = 0; p.block = 0; p.ground = 0; p.coyote = 0; p.fast = 0; p.rising = 0;
        p.vx = (b.vx > 0 ? 1 : -1) * px(4); p.vy = -px(3.6);
        events.push({ type: 'hit', player: i, x: p.x, y: p.y, dir: p.face });
      }
    });
  }

  function step(s, inputs) {
    const events = [];
    s.frame++;
    const live = s.phase === 1;
    s.players.forEach((p, i) => stepPlayer(s, i, live ? inputs[i] | 0 : 0, events));
    if (live) strike(s, events);
    stepThings(s, events, live);
    stepBall(s, events);
    referee(s, events);
    return events;
  }

  const api = { SPECIALS, THINGS, TRAP_READY, SILK, ORB_FULL, ballSize, inShadow, ONE, IN, FIGHTERS, MOVES, M, BIG, MAP, BALL_R, WINS_NEEDED, GUARD, CHARGE, isCharged, create, makePlayer, step, isSafe, hitBox, areaOf, timing };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(typeof self !== 'undefined' ? self : this);
