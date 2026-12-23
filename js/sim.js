// The rules of the fight, with no drawing and no keyboard code.
//
// For online play, the same inputs must always give the same fight on every
// computer. So everything here uses whole numbers only, never Math.random()
// or the clock. One step is 1/60 of a second.
// Positions and speeds are stored in 1/256 of a map pixel (the map is 564 x 270).
(function (root) {
  'use strict';

  const ONE = 256;
  const px = (n) => Math.round(n * ONE); // only for the constants below
  const IN = { LEFT: 1, RIGHT: 2, DOWN: 4, JUMP: 8, ROLL: 16 };

  const FIGHTERS = {
    victor: {
      name: 'Victor', w: 28, h: 35, run: px(2.9), groundAccel: px(0.42), airAccel: px(0.26),
      gravity: px(0.305), jump: px(6.7), airJump: px(6.1), airJumps: 1, maxFall: px(6),
      rollSpeed: px(4.4), rollFrames: 26, rollSafe: 16, rollRest: 10, glide: 0,
    },
    evenfall: {
      name: 'Evenfall', w: 18, h: 26, run: px(2.6), groundAccel: px(0.36), airAccel: px(0.3),
      gravity: px(0.26), jump: px(6.3), airJump: px(4.9), airJumps: 3, maxFall: px(5),
      rollSpeed: px(4.2), rollFrames: 20, rollSafe: 11, rollRest: 12, glide: px(0.9),
    },
    defeater: {
      name: 'Dung Defeater', w: 28, h: 32, run: px(2.1), groundAccel: px(0.28), airAccel: px(0.18),
      gravity: px(0.36), jump: px(7.25), airJump: px(6.3), airJumps: 1, maxFall: px(7.5),
      rollSpeed: px(3.1), rollFrames: 32, rollSafe: 21, rollRest: 14, glide: 0,
    },
    narendra: {
      name: 'Narendra', w: 28, h: 20, run: px(3.1), groundAccel: px(0.55), airAccel: px(0.24),
      gravity: px(0.32), jump: px(6.9), airJump: px(6), airJumps: 1, maxFall: px(6.5),
      rollSpeed: px(5.2), rollFrames: 18, rollSafe: 9, rollRest: 10, glide: 0,
    },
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

  const div = (a, b) => Math.trunc(a / b);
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
    };
  }
  function create(kinds, ball) {
    return {
      frame: 0,
      players: [makePlayer(kinds[0], 200, 1), makePlayer(kinds[1], 360, -1)],
      ball: { on: ball ? 1 : 0, x: 280 * ONE, y: 60 * ONE, vx: px(2.3), vy: px(1.7) },
    };
  }
  function isSafe(p) {
    const f = FIGHTERS[p.kind];
    const done = f.rollFrames - p.roll;
    return p.roll > 0 && done >= 2 && done < 2 + f.rollSafe;
  }

  function stepPlayer(p, i, input, events) {
    const f = FIGHTERS[p.kind];
    const say = (type) => events.push({ type, player: i, x: p.x, y: p.y, dir: p.face });
    const hit = input & ~p.prev;
    p.prev = input;
    for (const t of ['buffer', 'rest', 'wallLock', 'drop', 'hitWait', 'dodgeWait']) if (p[t]) p[t]--;
    if (p.ground) p.coyote = COYOTE; else if (p.coyote) p.coyote--;
    if (hit & IN.JUMP) p.buffer = BUFFER;
    const dir = (input & IN.RIGHT ? 1 : 0) - (input & IN.LEFT ? 1 : 0);

    if (p.stun) {
      p.stun--;
      if (p.ground) p.vx = toward(p.vx, 0, FRICTION >> 1);
    } else if (p.roll) {
      p.roll--;
      // Full speed first, then slow down over the last third.
      p.vx = p.rollDir * f.rollSpeed;
      if (p.roll * 3 < f.rollFrames) p.vx = div(p.vx * (p.roll * 3 + f.rollFrames), f.rollFrames * 2);
      if (!p.roll) p.rest = f.rollRest;
    } else {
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

    // Falling
    if (!p.ground) {
      p.vy += p.roll ? f.gravity >> 1 : f.gravity;
      let limit = p.fast ? FAST_FALL : f.maxFall;
      if (f.glide && (input & IN.JUMP) && !p.fast && !p.roll && !p.stun) limit = f.glide;
      if (p.wall && dir === p.wall && !p.fast && !p.roll && !p.stun) limit = Math.min(limit, WALL_SLIDE);
      if (p.vy > limit) p.vy = limit;
    }

    move(p, f, say);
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
      if (!was) say('land');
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
      if (isSafe(p)) {
        if (!p.dodgeWait && !p.hitWait) { p.dodges++; events.push({ type: 'dodge', player: i, x: p.x, y: p.y, dir: p.face }); }
        p.dodgeWait = 30;
      } else if (!p.hitWait && !p.dodgeWait) {
        p.hits++; p.hitWait = 50; p.stun = 20; p.roll = 0; p.ground = 0; p.coyote = 0; p.fast = 0; p.rising = 0;
        p.vx = (b.vx > 0 ? 1 : -1) * px(4); p.vy = -px(3.6);
        events.push({ type: 'hit', player: i, x: p.x, y: p.y, dir: p.face });
      }
    });
  }

  function step(s, inputs) {
    const events = [];
    s.frame++;
    s.players.forEach((p, i) => stepPlayer(p, i, inputs[i] | 0, events));
    stepBall(s, events);
    return events;
  }

  const api = { ONE, IN, FIGHTERS, MAP, BALL_R, create, makePlayer, step, isSafe };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(typeof self !== 'undefined' ? self : this);
