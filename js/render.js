// Draws the fight. It only reads the state, so it can never change the result.
(function (root) {
  'use strict';
  const { ONE, FIGHTERS, MAP, BALL_R, isSafe } = root.Sim;
  const LOOK = {
    victor: { base: '#7a32d0', light: '#b678ff', dark: '#431a80' },
    evenfall: { base: '#2c62d8', light: '#7cb8ff', dark: '#162e78' },
    defeater: { base: '#0f6b58', light: '#2fb58c', dark: '#052a26' },
    narendra: { base: '#ab2744', light: '#f0585c', dark: '#4a1030' },
  };
  const Z = 4; // the map picture has 4 screen pixels for each map pixel

  function create(canvas, mapImage) {
    canvas.width = MAP.width * Z; canvas.height = MAP.height * Z;
    const out = canvas.getContext('2d');
    const small = document.createElement('canvas');
    small.width = MAP.width; small.height = MAP.height;
    const g = small.getContext('2d');
    let bits = [], ghosts = [], squash = [0, 0];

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
        if (e.type === 'hit') dust(x, y - 14, 18, '#ff6b4a');
      }
    }
    function tick(s) {
      bits = bits.filter((b) => { b.x += b.vx; b.y += b.vy; b.vy += 0.05; return --b.life > 0; });
      ghosts = ghosts.filter((q) => --q.life > 0);
      squash = squash.map((v) => (v > 0 ? v - 1 : v < 0 ? v + 1 : 0));
      for (const p of s.players) if (p.roll && s.frame % 3 === 0) ghosts.push({ kind: p.kind, x: p.x / ONE, y: p.y / ONE, life: 9 });
    }

    function block(p, i, x, y) {
      const f = FIGHTERS[p.kind], c = LOOK[p.kind];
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
      const L = Math.round(x - w / 2), T = Math.round(y - h);
      g.fillStyle = '#0c1024'; g.fillRect(L - 1, T - 1, w + 2, h + 2);
      g.fillStyle = p.stun ? '#ffffff' : c.base; g.fillRect(L, T, w, h);
      g.fillStyle = c.light; g.fillRect(L, T, w, 3); g.fillRect(p.face > 0 ? L + w - 3 : L, T, 3, h);
      g.fillStyle = c.dark; g.fillRect(L, T + h - 4, w, 4);
      const ex = p.face > 0 ? L + w - 14 : L + 5;
      g.fillStyle = '#fff6d8'; g.fillRect(ex, T + 9, 4, 5); g.fillRect(ex + 6, T + 9, 4, 5);
      g.fillStyle = '#0c1024'; g.fillRect(ex + (p.face > 0 ? 2 : 0), T + 10, 2, 3); g.fillRect(ex + 6 + (p.face > 0 ? 2 : 0), T + 10, 2, 3);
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
      for (const b of bits) { g.fillStyle = b.color; g.fillRect(Math.round(b.x), Math.round(b.y), b.life > 12 ? 2 : 1, b.life > 12 ? 2 : 1); }
      let ball = null;
      if (s.ball.on) {
        ball = [mix(prev.ball.x, s.ball.x), mix(prev.ball.y, s.ball.y)];
        g.fillStyle = '#4a1408'; g.beginPath(); g.arc(ball[0], ball[1], BALL_R + 1, 0, 7); g.fill();
        g.fillStyle = '#ff6b3a'; g.beginPath(); g.arc(ball[0], ball[1], BALL_R, 0, 7); g.fill();
        g.fillStyle = '#ffd27a'; g.fillRect(Math.round(ball[0]) - 4, Math.round(ball[1]) - 5, 4, 3);
      }

      out.imageSmoothingEnabled = true;
      out.drawImage(mapImage, 0, 0, canvas.width, canvas.height);
      out.imageSmoothingEnabled = false;
      out.drawImage(small, 0, 0, canvas.width, canvas.height);
      // Soft light on top of the big pixels
      out.globalCompositeOperation = 'lighter';
      s.players.forEach((p, i) => { if (isSafe(p)) glow(at[i][0], at[i][1] - 16, 44, LOOK[p.kind].light, 0.55); });
      if (ball) glow(ball[0], ball[1], 40, '#ff8a4a', 0.5);
      out.globalCompositeOperation = 'source-over';
      out.font = '700 34px "Pixelify Sans", monospace'; out.textAlign = 'center'; out.lineWidth = 8; out.strokeStyle = '#0c1024';
      s.players.forEach((p, i) => {
        const y = (at[i][1] - FIGHTERS[p.kind].h - 8) * Z;
        out.strokeText('P' + (i + 1), at[i][0] * Z, y); out.fillStyle = i ? '#ffd27a' : '#ffffff'; out.fillText('P' + (i + 1), at[i][0] * Z, y);
      });
    }
    function glow(x, y, r, color, a) {
      const q = out.createRadialGradient(x * Z, y * Z, 0, x * Z, y * Z, r * Z);
      q.addColorStop(0, color); q.addColorStop(1, 'rgba(0,0,0,0)');
      out.globalAlpha = a; out.fillStyle = q; out.fillRect((x - r) * Z, (y - r) * Z, r * 2 * Z, r * 2 * Z); out.globalAlpha = 1;
    }
    return { draw, react, tick };
  }
  root.Render = { create, LOOK };
})(self);
