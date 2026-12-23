// Draws the fight. It only reads the state, so it can never change the result.
(function (root) {
  'use strict';
  const { ONE, FIGHTERS, MAP, BALL_R, WINS_NEEDED, MOVES, GUARD, CHARGE, isCharged, SILK, TRAP_READY, ORB_FULL, ballSize, inShadow, isSafe, hitBox, areaOf, timing } = root.Sim;
  const LOOK = {
    victor: { base: '#7a32d0', light: '#b678ff', dark: '#431a80' },
    evenfall: { base: '#2c62d8', light: '#7cb8ff', dark: '#162e78' },
    defeater: { base: '#0f6b58', light: '#2fb58c', dark: '#052a26' },
    narendra: { base: '#ab2744', light: '#f0585c', dark: '#4a1030' },
  };
  const THING_LIGHT = { star: '#d9d2f0', orb: '#a8c8ff', trap: '#7cb8ff', bolt: '#ffd27a', web: '#ffffff', dung: '#a8743c' };
  const Z = 4; // the map picture has 4 screen pixels for each map pixel

  function create(canvas, mapImage) {
    canvas.width = MAP.width * Z; canvas.height = MAP.height * Z;
    const out = canvas.getContext('2d');
    const small = document.createElement('canvas');
    small.width = MAP.width; small.height = MAP.height;
    const g = small.getContext('2d');
    let bits = [], ghosts = [], squash = [0, 0], words = [], combo = [null, null], shown = [1, 1], shake = 0, sparks = [];

    function dust(x, y, n, color, push) {
      for (let i = 0; i < n; i++) {
        const life = 12 + Math.random() * 12;
        bits.push({ x: x + (Math.random() - 0.5) * 16, y: y - Math.random() * 3, vx: (Math.random() - 0.5) * 2 + (push || 0), vy: -Math.random() * 1.2, life, color });
      }
    }
    function react(events) {
      for (const e of events) {
        const x = e.x / ONE, y = e.y / ONE;
        if (e.type === 'jump') { squash[e.player] = 6; dust(x, y, 7, '#e8f6c8'); }
        if (e.type === 'airjump') { squash[e.player] = 6; dust(x, y, 8, '#ffffff'); }
        if (e.type === 'wall') { squash[e.player] = 6; dust(x - e.dir * 12, y - 14, 10, '#ffe0a0', e.dir); }
        if (e.type === 'land') { squash[e.player] = -6; dust(x, y, 6, '#e8f6c8'); }
        if (e.type === 'roll') dust(x, y, 8, '#e8f6c8', -e.dir);
        if (e.type === 'dodge') dust(x, y - 14, 16, '#a8f0ff');
        if (e.type === 'hit' && !e.damage) dust(x, y - 14, 18, '#ff6b4a');
        if (e.type === 'block') { dust(x, y, 8, '#a8f0ff', e.dir); sparks.push({ x, y, life: 7, size: 10, color: '#a8f0ff' }); }
        if (e.type === 'charged') { dust(x, y - 14, 16, '#ffd27a'); sparks.push({ x, y: y - 16, life: 8, size: 20, color: '#ffd27a' }); }
        if (e.type === 'vanish' || e.type === 'appear') dust(x, y - 14, 22, '#b678ff');
        if (e.type === 'cast') dust(x + e.dir * 14, y - 14, 6, '#fff6d8', e.dir);
        if (e.type === 'fade') dust(x, y, 6, THING_LIGHT[e.thing]);
        if (e.type === 'crumble') dust(x, y, 24, THING_LIGHT[e.thing]);
        if (e.type === 'knock') { dust(x, y, 10, '#ffe9a8', e.dir); sparks.push({ x, y, life: 7, size: 13, color: '#fff6d8' }); }
        if (e.type === 'grow') { dust(x + e.dir * 14, y - 4, 12, '#c98a4a'); squash[e.player] = -4; }
        if (e.type === 'pickup') dust(x, y, 8, '#c98a4a');
        if (e.type === 'empty' && e.kind === 'narendra') say(x, y - 30, 'Out of silk!', '#ffb0a8');
        if (e.type === 'armor') say(x, y - 20, 'Shrugged off!', '#6fe0b8');
        if (e.type === 'break') say(x, y - 24, 'Guard broken!', '#ffd27a');
        if (e.type === 'throw') say(x, y - 24, 'Thrown!', '#ffd27a');
        if (e.damage) {
          const heavy = e.damage > 60;
          dust(x, y, heavy ? 24 : 12, '#ffe9a8', e.dir * 1.5);
          sparks.push({ x, y, life: heavy ? 10 : 7, size: heavy ? 22 : 13, color: '#fff6d8' });
          shake = Math.max(shake, heavy ? 8 : 3);
          if (e.combo > 1) combo[1 - e.player] = { n: e.combo, life: 70 };
        }
        if (e.type === 'ko') shake = 18;
      }
    }
    function say(x, y, text, color) { words.push({ x, y, text, color, life: 45 }); }
    function clear() { bits = []; ghosts = []; words = []; sparks = []; combo = [null, null]; shown = [1, 1]; shake = 0; }
    function tick(s) {
      words = words.filter((w) => { w.y -= 0.4; return --w.life > 0; });
      sparks = sparks.filter((q) => --q.life > 0);
      combo = combo.map((c) => (c && --c.life > 0 ? c : null));
      if (shake) shake--;
      shown = shown.map((v, i) => { const h = healthOf(s.players[i]); return v < h ? h : s.players[i].stun ? v : Math.max(h, v - 0.012); });
      bits = bits.filter((b) => { b.x += b.vx; b.y += b.vy; b.vy += 0.05; return --b.life > 0; });
      ghosts = ghosts.filter((q) => --q.life > 0);
      squash = squash.map((v) => (v > 0 ? v - 1 : v < 0 ? v + 1 : 0));
      for (const p of s.players) if (p.roll && s.frame % 3 === 0) ghosts.push({ kind: p.kind, x: p.x / ONE, y: p.y / ONE, life: 9 });
    }

    const healthOf = (p) => p.health / FIGHTERS[p.kind].health;
    // The swinging limb: pulled back in the wind-up, then thrown out to the exact spot that can hit.
    function limb(p, x, y) {
      if (!MOVES[p.move].box) { cast(p, x, y); return; }
      const m = MOVES[p.move], f = FIGHTERS[p.kind], c = LOOK[p.kind], t = timing(p.kind, m), face = p.face;
      const a = areaOf(p, m, f), ox = Math.round(x) - (p.x >> 8), oy = Math.round(y) - (p.y >> 8);
      const x0 = a.x0 + ox, x1 = a.x1 + ox, y0 = a.y0 + oy, y1 = a.y1 + oy, mid = (y0 + y1) >> 1;
      if (p.time < t.start) {
        const bx = Math.round(x - face * (f.w / 2 + 3 * p.time / t.start)) - 4;
        g.fillStyle = '#0c1024'; g.fillRect(bx - 1, mid - 5, 10, 10); g.fillStyle = c.light; g.fillRect(bx, mid - 4, 8, 8);
      } else if (hitBox(p)) {
        const tip = face > 0 ? x1 : x0, root = face > 0 ? x0 : x1, bend = Math.min(16, (y1 - y0) / 2);
        // A curved slash that covers the whole hit area
        shape([[root, y0], [tip - face * 8, y0], [tip, y0 + bend], [tip, y1 - bend], [tip - face * 8, y1], [root, y1], [tip - face * 9, mid]], '#fff6d8', 0);
        shape([[root, y0 + 3], [tip - face * 10, y0 + 3], [tip - face * 4, mid], [tip - face * 10, y1 - 3], [root, y1 - 3], [tip - face * 12, mid]], c.light, 0);
      } else {
        const left = 1 - (p.time - t.start - t.on) / t.end, len = Math.max(2, (x1 - x0) * 0.7 * left), sx = face > 0 ? x + f.w / 2 : x - f.w / 2 - len;
        g.fillStyle = '#0c1024'; g.fillRect(Math.round(sx) - 1, mid - 4, Math.round(len) + 2, 8);
        g.fillStyle = c.base; g.fillRect(Math.round(sx), mid - 3, Math.round(len), 6);
      }
    }
    // A hand held out in front while casting or throwing
    function cast(p, x, y) {
      const f = FIGHTERS[p.kind], c = LOOK[p.kind], t = timing(p.kind, MOVES[p.move]), out2 = p.time < t.start ? 2 : 7;
      const hx = Math.round(x + p.face * (f.w / 2 + out2)) - 3, hy = Math.round(y - f.h * 0.6) - 3;
      g.fillStyle = '#0c1024'; g.fillRect(hx - 1, hy - 1, 8, 8); g.fillStyle = c.light; g.fillRect(hx, hy, 6, 6);
    }
    function dungBall(x, y, r, turn) {
      const pts = [];
      for (let k = 0; k < 9; k++) { const a = turn + (k * Math.PI * 2) / 9, rr = r * (k % 2 ? 1 : 0.9); pts.push([Math.round(x + Math.cos(a) * rr), Math.round(y + Math.sin(a) * rr)]); }
      shape(pts, '#2a1608', 2); shape(pts, '#7a4a22', 0);
      g.fillStyle = '#a8743c';
      for (const [a, d] of [[0, 0.55], [2.2, 0.5], [4.2, 0.6]]) g.fillRect(Math.round(x + Math.cos(turn + a) * r * d) - 1, Math.round(y + Math.sin(turn + a) * r * d) - 1, 3, 3);
    }
    function thing(o, x, y, frame) {
      const X = Math.round(x), Y = Math.round(y), mine = o.owner ? '#ffd27a' : '#ffffff';
      if (o.type === 'star') {
        const pts = [];
        for (let k = 0; k < 8; k++) { const a = frame * 0.5 + (k * Math.PI) / 4, r = k % 2 ? 2 : 7; pts.push([X + Math.cos(a) * r, Y + Math.sin(a) * r]); }
        shape(pts, '#241a3c', 2); shape(pts, '#d9d2f0', 0);
      } else if (o.type === 'orb') {
        const r = o.w;
        shape([[X - r, Y], [X - r * 0.6, Y - r * 0.8], [X, Y - r], [X + r * 0.7, Y - r * 0.7], [X + r, Y], [X + r * 0.7, Y + r * 0.7], [X, Y + r], [X - r * 0.6, Y + r * 0.8]], '#5a8cf0', 0);
        g.fillStyle = '#e8f2ff'; g.fillRect(X - 3, Y - 4, 5, 5);
      } else if (o.type === 'trap') {
        const on = o.age >= TRAP_READY, r = on ? 9 : Math.max(2, Math.round((9 * o.age) / TRAP_READY)), a0 = frame * 0.03;
        const pts = [0, 1, 2, 3].map((k) => [Math.round(X + Math.cos(a0 + (k * Math.PI) / 2) * r), Math.round(Y + Math.sin(a0 + (k * Math.PI) / 2) * r)]);
        g.strokeStyle = on ? '#7cb8ff' : '#40609a'; g.lineWidth = 2; g.beginPath(); pts.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.stroke();
        g.fillStyle = on ? mine : '#40609a'; g.fillRect(X - 2, Y - 2, 4, 4);
      } else if (o.type === 'bolt') {
        const d = o.vx < 0 ? -1 : 1;
        g.fillStyle = '#4a1030'; g.fillRect(X - 9, Y - 2, 18, 4); g.fillStyle = '#ffd27a'; g.fillRect(X - 8, Y - 1, 16, 2);
        shape([[X + d * 5, Y - 4], [X + d * 12, Y], [X + d * 5, Y + 4]], '#f0585c', 0);
      } else if (o.type === 'web') {
        const { w, h } = o, fading = o.life - o.age < 90 && o.age % 10 < 5;
        g.globalAlpha = fading ? 0.35 : 0.9; g.strokeStyle = o.held ? '#ffd8d0' : '#ffffff'; g.lineWidth = 1; g.beginPath();
        const rim = [[-w, -h * 0.7], [0, -h], [w, -h * 0.7], [w, h * 0.7], [0, h], [-w, h * 0.7]];
        for (const k of [1, 0.6, 0.28]) rim.forEach(([a, b], j) => { const px = X + a * k + 0.5, py = Y + b * k + 0.5; if (j) g.lineTo(px, py); else g.moveTo(px, py); if (j === 5) g.lineTo(X + rim[0][0] * k + 0.5, Y + rim[0][1] * k + 0.5); });
        for (const [a, b] of rim) { g.moveTo(X + 0.5, Y + 0.5); g.lineTo(X + a + 0.5, Y + b + 0.5); }
        g.stroke(); g.globalAlpha = 1;
      } else dungBall(x, y, o.w, x / o.w);
    }
    function block(p, i, x, y) {
      if (inShadow(p)) return; // gone in a puff of smoke
      const f = FIGHTERS[p.kind], c = LOOK[p.kind];
      if (p.kind === 'defeater' && p.ball && !p.roll) { const r = ballSize(p.ball); dungBall(x - p.face * (f.w / 2 + r * 0.5), y - r, r, x / r); }
      let w = f.w - squash[i], h = f.h + squash[i];
      if (p.roll) {
        const r = Math.min(f.w, f.h) * 0.5, turn = ((f.rollFrames - p.roll) / f.rollFrames) * Math.PI * 2 * p.rollDir;
        const pts = [];
        for (let k = 0; k < 8; k++) { const a = turn + (k * Math.PI) / 4; pts.push([Math.round(x + Math.cos(a) * r), Math.round(y - r + Math.sin(a) * r)]); }
        shape(pts, isSafe(p) ? '#ffffff' : '#0c1024', 2);
        shape(pts, isSafe(p) ? c.light : c.base, 0);
        g.fillStyle = c.dark; g.fillRect(Math.round(x + Math.cos(turn) * r * 0.5) - 2, Math.round(y - r + Math.sin(turn) * r * 0.5) - 2, 4, 4);
        return;
      }
      if (p.stun && p.launched) { const q = w; w = h; h = q; } // knocked off their feet
      const L = Math.round(x - w / 2), T = Math.round(y - h);
      g.fillStyle = '#0c1024'; g.fillRect(L - 1, T - 1, w + 2, h + 2);
      g.fillStyle = p.stun && p.stun % 6 > 2 ? '#ffffff' : p.lag || p.mercy % 6 > 2 ? c.light : c.base; g.fillRect(L, T, w, h);
      g.fillStyle = c.light; g.fillRect(L, T, w, 3); g.fillRect(p.face > 0 ? L + w - 3 : L, T, 3, h);
      g.fillStyle = c.dark; g.fillRect(L, T + h - 4, w, 4);
      const ex = p.face > 0 ? L + w - 14 : L + 5;
      g.fillStyle = '#fff6d8'; g.fillRect(ex, T + 9, 4, 5); g.fillRect(ex + 6, T + 9, 4, 5);
      g.fillStyle = '#0c1024'; g.fillRect(ex + (p.face > 0 ? 2 : 0), T + 10, 2, 3); g.fillRect(ex + 6 + (p.face > 0 ? 2 : 0), T + 10, 2, 3);
      if (p.block) {
        const sx = Math.round(x + p.face * (w / 2 + 4)) - 2;
        g.fillStyle = '#0c1024'; g.fillRect(sx - 1, T - 3, 6, h + 4);
        // One piece of shield for each heavy it can still take
        const piece = (h + 2) / GUARD;
        g.fillStyle = p.lag ? '#ffffff' : p.guard === 1 ? '#ff8a5a' : '#a8f0ff';
        for (let k = GUARD - p.guard; k < GUARD; k++) g.fillRect(sx, Math.round(T - 2 + k * piece), 4, Math.round(piece) - 1);
      }
      if (p.move) limb(p, x, y);
    }
    function shape(pts, color, grow) {
      g.fillStyle = color; g.beginPath();
      pts.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b)));
      g.closePath(); g.fill();
      if (grow) { g.strokeStyle = color; g.lineWidth = grow; g.stroke(); }
    }

    function draw(prev, s, t) {
      const mix = (a, b) => (a + (b - a) * t) / ONE;
      g.clearRect(0, 0, small.width, small.height);
      for (const q of ghosts) {
        const f = FIGHTERS[q.kind];
        g.globalAlpha = q.life / 20; g.fillStyle = LOOK[q.kind].light;
        g.fillRect(Math.round(q.x - f.w / 2) + 3, Math.round(q.y - f.h) + 6, f.w - 6, f.h - 6);
      }
      g.globalAlpha = 1;
      const at = s.players.map((p, i) => [mix(prev.players[i].x, p.x), mix(prev.players[i].y, p.y)]);
      s.players.forEach((p, i) => {
        // A shadow shows where you'd land on the ground.
        g.fillStyle = 'rgba(8,24,20,.35)';
        const w = Math.max(8, FIGHTERS[p.kind].w - (MAP.ground - at[i][1]) / 8);
        g.fillRect(Math.round(at[i][0] - w / 2), MAP.ground, Math.round(w), 2);
      });
      s.players.forEach((p, i) => block(p, i, at[i][0], at[i][1]));
      for (const o of s.things) thing(o, (o.x - o.vx * (1 - t)) / ONE, (o.y - o.vy * (1 - t)) / ONE, s.frame);
      for (const q of sparks) {
        const r1 = q.size, r2 = q.size * 0.35, pts = [];
        for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, rr = k % 2 ? r2 : r1 * (k % 4 ? 0.65 : 1); pts.push([Math.round(q.x + Math.cos(a) * rr), Math.round(q.y + Math.sin(a) * rr)]); }
        g.globalAlpha = Math.min(1, q.life / 5); shape(pts, q.color, 0); g.globalAlpha = 1;
      }
      for (const b of bits) { g.fillStyle = b.color; g.fillRect(Math.round(b.x), Math.round(b.y), b.life > 12 ? 2 : 1, b.life > 12 ? 2 : 1); }
      let ball = null;
      if (s.ball.on) {
        ball = [mix(prev.ball.x, s.ball.x), mix(prev.ball.y, s.ball.y)];
        g.fillStyle = '#4a1408'; g.beginPath(); g.arc(ball[0], ball[1], BALL_R + 1, 0, 7); g.fill();
        g.fillStyle = '#ff6b3a'; g.beginPath(); g.arc(ball[0], ball[1], BALL_R, 0, 7); g.fill();
        g.fillStyle = '#ffd27a'; g.fillRect(Math.round(ball[0]) - 4, Math.round(ball[1]) - 5, 4, 3);
      }

      out.imageSmoothingEnabled = true;
      const jolt = () => Math.round((Math.random() - 0.5) * shake) * Z / 2;
      out.drawImage(mapImage, 0, 0, canvas.width, canvas.height);
      out.imageSmoothingEnabled = false;
      out.drawImage(small, shake ? jolt() : 0, shake ? jolt() : 0, canvas.width, canvas.height);
      // Soft light on top of the big pixels
      out.globalCompositeOperation = 'lighter';
      s.players.forEach((p, i) => { if (isSafe(p)) glow(at[i][0], at[i][1] - 16, 44, LOOK[p.kind].light, 0.55); });
      s.players.forEach((p, i) => { if (p.move && p.charge) glow(at[i][0], at[i][1] - 16, 20 + 26 * Math.min(1, p.charge / CHARGE), isCharged(p) ? '#ffd27a' : LOOK[p.kind].light, isCharged(p) ? 0.9 : 0.5); });
      for (const o of s.things) {
        const c = { orb: '#5a8cf0', trap: '#3a78f0', bolt: '#ff8a4a' }[o.type];
        if (c && (o.type !== 'trap' || o.age >= TRAP_READY)) glow(o.x / ONE, o.y / ONE, o.w * 3.4, c, 0.6);
      }
      s.players.forEach((p, i) => { if (p.move && MOVES[p.move].id === 'orb') glow(at[i][0] + p.face * 16, at[i][1] - 16, 14 + 16 * Math.min(1, p.charge / ORB_FULL), '#7cb8ff', 0.8); });
      for (const q of sparks) glow(q.x, q.y, q.size * 2.4, '#ffd27a', q.life / 14);
      if (ball) glow(ball[0], ball[1], 40, '#ff8a4a', 0.5);
      out.globalCompositeOperation = 'source-over';
      out.font = '700 34px "Pixelify Sans", monospace'; out.textAlign = 'center'; out.lineWidth = 8; out.strokeStyle = '#0c1024';
      s.players.forEach((p, i) => {
        const y = (at[i][1] - FIGHTERS[p.kind].h - 8) * Z;
        out.strokeText('P' + (i + 1), at[i][0] * Z, y); out.fillStyle = i ? '#ffd27a' : '#ffffff'; out.fillText('P' + (i + 1), at[i][0] * Z, y);
      });
      for (const w of words) text(w.text, w.x * Z, w.y * Z, 40, w.color);
      hud(s);
    }
    function text(t, x, y, size, color, align) {
      out.font = `700 ${size}px "Pixelify Sans", monospace`; out.textAlign = align || 'center';
      out.lineWidth = size / 4; out.lineJoin = 'round'; out.strokeStyle = '#0c1024';
      out.strokeText(t, x, y); out.fillStyle = color; out.fillText(t, x, y);
    }
    function hud(s) {
      const W = 860, H = 44, Y = 34;
      s.players.forEach((p, i) => {
        const c = LOOK[p.kind], x = i ? canvas.width - 40 - W : 40, h = healthOf(p);
        const bar = (part, color) => { const w = Math.round(W * part); out.fillStyle = color; out.fillRect(i ? x : x + W - w, Y, w, H); };
        out.fillStyle = '#0c1024'; out.fillRect(x - 8, Y - 8, W + 16, H + 16);
        bar(1, '#3a2230'); bar(shown[i], '#fff6d8'); bar(h, h < 0.25 ? '#ff5a4a' : c.light);
        out.fillStyle = 'rgba(0,0,0,.18)'; out.fillRect(x, Y + H - 12, W, 12);
        text(FIGHTERS[p.kind].name, i ? x + W : x, Y + H + 52, 44, '#ffffff', i ? 'right' : 'left');
        if (!s.practice) for (let k = 0; k < WINS_NEEDED; k++) {
          const px = i ? x + k * 44 : x + W - 32 - k * 44;
          out.fillStyle = '#0c1024'; out.fillRect(px - 5, Y + H + 17, 42, 42);
          out.fillStyle = k < s.wins[i] ? '#ffd27a' : '#40505c'; out.fillRect(px + 1, Y + H + 23, 30, 30);
        }
        // Silk or dung ball size, under the name
        const pips = p.kind === 'narendra' ? [SILK / 2, p.silk / 2, '#ffffff'] : p.kind === 'defeater' ? [3, p.ball, '#c98a4a'] : null;
        if (pips) for (let k = 0; k < pips[0]; k++) {
          const px = i ? x + W - 46 - k * 54 : x + k * 54, py = Y + H + 74, fill = Math.max(0, Math.min(1, pips[1] - k));
          out.fillStyle = '#0c1024'; out.fillRect(px, py, 46, 26);
          out.fillStyle = '#40505c'; out.fillRect(px + 5, py + 5, 36, 16);
          out.fillStyle = pips[2]; out.fillRect(px + 5, py + 5, 36 * fill, 16);
        }
        if (combo[i]) text(combo[i].n + ' hits', i ? x + W : x, 280, 84, '#ffd27a', i ? 'right' : 'left');
      });
      const mid = canvas.width / 2;
      text(s.practice ? 'Practice' : 'Round ' + s.round, mid, 76, 46, '#ffffff');
      if (s.phase === 0) text(s.timer > 30 ? 'Round ' + s.round : 'Fight!', mid, 480, 170, '#ffd27a');
      if (s.phase === 2) text(s.winner < 0 ? 'Double knockout!' : FIGHTERS[s.players[s.winner].kind].name + ' wins the round', mid, 480, 120, '#ffd27a');
    }
    function glow(x, y, r, color, a) {
      const q = out.createRadialGradient(x * Z, y * Z, 0, x * Z, y * Z, r * Z);
      q.addColorStop(0, color); q.addColorStop(1, 'rgba(0,0,0,0)');
      out.globalAlpha = a; out.fillStyle = q; out.fillRect((x - r) * Z, (y - r) * Z, r * 2 * Z, r * 2 * Z); out.globalAlpha = 1;
    }
    return { draw, react, tick, clear };
  }
  root.Render = { create, LOOK };
})(self);
