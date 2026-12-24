// The forest behind the menus: layers of trees that slide past slowly, with mist, light and falling leaves.
// Everything is drawn once into long strips that repeat, in big pixels. Only the soft light is smooth.
(function (root) {
  'use strict';
  const L = 480; // how long a strip is before it repeats, in big pixels
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const pack = (hex) => { const [r, g, b] = rgb(hex); return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0; };
  // From the back to the front. speed: big pixels per second. ground: where the floor starts, from the bottom.
  const LAYERS = [
    { seed: 11, speed: 1.2, trees: 26, thick: 3, ground: 62, crown: 58, bush: 5, trunk: ['#6d8664', '#7d9671', '#61795a'], leaf: ['#78946c', '#87a378', '#6a8661'], soil: ['#7d966c', '#738c64'] },
    { seed: 23, speed: 2.6, trees: 15, thick: 6, ground: 46, crown: 50, bush: 8, trunk: ['#55604a', '#6a7555', '#464f3f'], leaf: ['#567650', '#688a5b', '#466346'], soil: ['#5f7850', '#546b48'] },
    { seed: 5, speed: 5, trees: 9, thick: 11, ground: 28, crown: 38, bush: 11, trunk: ['#4d3a29', '#6a5036', '#38291f'], leaf: ['#35563a', '#477048', '#27432f'], soil: ['#4a5a34', '#3f4c2e'], vines: 1, detail: 1 },
  ];

  function chance(seed) { let s = seed * 7919 + 1; return (a, b) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return a + (s / 4294967296) * (b - a); }; }

  function strip(o, H) {
    const c = document.createElement('canvas'), ctx = c.getContext('2d'); c.width = L; c.height = H;
    const image = ctx.createImageData(L, H), px = new Uint32Array(image.data.buffer), rnd = chance(o.seed);
    const colors = {}, dot = (x, y, hex) => { y = Math.round(y); if (y < 0 || y >= H) return; px[y * L + ((Math.round(x) % L) + L) % L] = colors[hex] || (colors[hex] = pack(hex)); };
    // A lumpy ball of leaves, lighter toward the upper left.
    function leaves(cx, cy, r, flat, [mid, light, dark]) {
      const lumps = Array.from({ length: 7 }, () => rnd(0.72, 1.12));
      for (let y = -r; y <= r; y++) for (let x = -Math.ceil(r * flat); x <= r * flat; x++) {
        const u = x / flat, d = Math.hypot(u, y), a = ((Math.atan2(y, u) / 6.2832 + 1) % 1) * 7, k = Math.floor(a), edge = r * (lumps[k % 7] + (lumps[(k + 1) % 7] - lumps[k % 7]) * (a - k));
        if (d > edge - rnd(0, 1.6)) continue;
        const lit = (-u - y * 1.5) / r + rnd(-0.55, 0.55);
        dot(cx + x, cy + y, lit > 0.72 ? light : lit < -0.6 ? dark : mid);
      }
    }
    const floor = (x) => H - o.ground + Math.sin((x / L) * 6.2832 * 3) * 2.4 + Math.sin((x / L) * 6.2832 * 7 + 1) * 1.4;
    for (let x = 0; x < L; x++) for (let y = Math.round(floor(x)); y < H; y++) dot(x, y, y - floor(x) < 1.5 ? o.leaf[1] : rnd(0, 1) < 0.12 ? o.soil[1] : o.soil[0]);
    const [bark, barkLight, barkDark] = o.trunk;
    for (let n = 0; n < o.trees; n++) {
      const x0 = ((n + rnd(0.15, 0.85)) * L) / o.trees, w = o.thick * rnd(0.75, 1.25), bend = rnd(-5, 5), wave = rnd(0, 6), foot = floor(x0) + 2, lean = rnd(-0.03, 0.03);
      const at = (y) => x0 + Math.sin(y * 0.03 + wave) * bend * 0.5 + (foot - y) * lean;
      for (let y = -2; y < foot + 2; y++) {
        const up = foot - y, half = (w / 2) * (1 + Math.max(0, 1 - up / (o.thick * 1.4)) ** 2 * 0.9) * (0.82 + 0.18 * Math.min(1, y / 60)), mid = at(y);
        for (let x = Math.ceil(mid - half); x <= mid + half; x++) {
          const u = (x - mid) / half, grain = o.detail && Math.sin(x * 1.9 + Math.sin(y * 0.16 + x) * 1.6) > 0.72;
          dot(x, y, u < -0.45 && !grain ? barkLight : u > 0.4 || grain ? barkDark : bark);
        }
        if (o.detail && rnd(0, 1) < 0.2 && up > 8) dot(mid - half + rnd(0, 2), y, '#6f8f4a'); // moss
      }
      // Branches, with leaves at the end
      for (let b = 0; b < 3; b++) {
        const y0 = rnd(o.crown * 0.7, o.crown * 1.7), d = b % 2 ? 1 : -1, len = o.thick * rnd(1.2, 2.6) + 5;
        for (let k = 0; k < len; k++) for (let t = 0; t < Math.max(1, (o.thick / 5) * (1 - k / len)); t++) dot(at(y0) + d * (w / 2 + k), y0 - k * 0.55 + t, bark);
        leaves(at(y0) + d * (w / 2 + len), y0 - len * 0.55, o.thick * 0.5 + rnd(3, 6), 1.5, o.leaf);
      }
    }
    // The roof of leaves along the top
    for (let n = 0; n < 34; n++) leaves((n * L) / 34 + rnd(-6, 6), rnd(-8, o.crown * 0.42), rnd(9, 9 + o.crown * 0.26), 1.35, o.leaf);
    if (o.vines) for (let n = 0; n < 16; n++) { const x = rnd(0, L), end = o.crown * 0.4 + rnd(8, 44), w = rnd(0, 6); for (let y = 0; y < end; y++) { const X = x + Math.sin(y * 0.09 + w) * 2; dot(X, y, o.leaf[2]); if (y % 5 === 2) { dot(X + 1, y, o.leaf[1]); dot(X - 1, y + 1, o.leaf[0]); dot(X + 2, y, o.leaf[0]); } } }
    // Bushes, grass and mushrooms on the floor
    for (let n = 0; n < o.bush * 2; n++) { const x = rnd(0, L); leaves(x, floor(x) + 1, o.thick * 0.5 + rnd(2, 6), 1.7, o.leaf); }
    for (let n = 0; n < 150; n++) { const x = rnd(0, L), y = floor(x) + rnd(-1, 6), h = rnd(2, 3 + o.thick * 0.3); for (let k = 0; k < h; k++) dot(x + (k * k * 0.06) * (n % 2 ? 1 : -1), y - k, k > h * 0.6 ? o.leaf[1] : o.leaf[0]); }
    if (o.detail) for (let n = 0; n < 9; n++) {
      const x = rnd(0, L), y = floor(x) + rnd(4, 14), k = rnd(0, 1) < 0.5 ? 2 : 3;
      for (let v = 0; v < 4; v++) for (let u = -1; u <= 0; u++) dot(x + u, y - v, u ? '#e8dcc0' : '#b8a888');
      for (let v = 0; v < k; v++) for (let u = -k + v * 0.7; u <= k - v * 0.7; u++) dot(x + u, y - 4 - v, u < -0.5 ? '#c9763a' : '#9c4e26');
    }
    ctx.putImageData(image, 0, 0);
    return c;
  }
  // Dark ferns at the very bottom, close to you
  function ferns(H) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), rnd = chance(77), tall = 40; c.width = L; c.height = tall;
    for (let n = 0; n < 34; n++) {
      const x = (n * L) / 34 + rnd(-4, 4), size = rnd(12, 30);
      for (let f = 0; f < 6; f++) {
        const a = -Math.PI / 2 + (f - 2.5) * 0.42 + rnd(-0.1, 0.1);
        for (let k = 0; k < size; k++) {
          const px = x + Math.cos(a) * k, py = tall + 4 + Math.sin(a) * k + (k * k) / size * 0.42, w = Math.sin((k / size) * 3.1) * 3.6;
          for (const off of [0, L, -L]) { g.fillStyle = f % 2 ? '#1c3022' : '#243b29'; g.fillRect(Math.round(px + off), Math.round(py), 1, 1); if (k % 2) { g.fillRect(Math.round(px + off - w / 2), Math.round(py - 1), Math.ceil(w), 1); } }
        }
      }
    }
    return c;
  }

  // canvas: covers the whole window. draw(time) paints it, with time in seconds.
  function create(canvas) {
    const out = canvas.getContext('2d');
    let W = 0, H = 0, P = 4, strips = [], front = null, mist = null, motes = [];
    function size(w, h, p) {
      if (w === W && h === H && p === P && strips.length) return;
      const rows = Math.ceil(h / p);
      if (rows !== Math.ceil(H / P) || !strips.length) { strips = LAYERS.map((o) => strip(o, rows)); front = ferns(rows); }
      W = canvas.width = w; H = canvas.height = h; P = p;
      mist = LAYERS.map((o, i) => { const y = H - (o.ground + 34) * P, q = out.createLinearGradient(0, y, 0, y + 62 * P); q.addColorStop(0, 'rgba(178,190,138,0)'); q.addColorStop(0.55, `rgba(178,190,138,${[0.5, 0.36, 0.12][i]})`); q.addColorStop(1, 'rgba(150,160,110,0)'); return q; });
      const rnd = chance(3);
      motes = Array.from({ length: 34 }, (_, k) => ({ x: rnd(0, 1), y: rnd(0.12, 0.95), wave: rnd(0, 6), speed: rnd(0.4, 1), leaf: k % 5 === 0, r: rnd(5, 11) }));
    }
    function across(img, off, y, h) {
      const x = -Math.round((((off % L) + L) % L) * P);
      for (let k = x; k < W; k += L * P) out.drawImage(img, k, y, L * P, h);
    }
    function draw(time) {
      if (!strips.length) return;
      const sky = out.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#6d8a62'); sky.addColorStop(0.45, '#a9b98a'); sky.addColorStop(0.75, '#b9c096'); sky.addColorStop(1, '#8a9468');
      out.globalCompositeOperation = 'source-over'; out.globalAlpha = 1; out.fillStyle = sky; out.fillRect(0, 0, W, H);
      out.imageSmoothingEnabled = false;
      strips.forEach((img, i) => {
        across(img, time * LAYERS[i].speed, 0, img.height * P);
        out.fillStyle = mist[i]; out.fillRect(0, 0, W, H);
        if (i === 1) rays(time);
      });
      // Ferns sway a little: each row is moved on its own.
      const y0 = H - front.height * P;
      for (let y = 0; y < front.height; y += 2) {
        const sway = Math.sin(time * 0.9 + y * 0.05) * (1 - y / front.height) * 2.2, x = -Math.round(((((time * 8.5 + sway) % L) + L) % L) * P);
        for (let k = x; k < W; k += L * P) out.drawImage(front, 0, y, L, 2, k, y0 + y * P, L * P, 2 * P);
      }
      for (const m of motes) {
        const y = m.leaf ? ((m.y + time * 0.018 * m.speed) % 1.05) * H : m.y * H + Math.sin(time * 0.5 * m.speed + m.wave) * 9 * P;
        const x = ((((m.x * W - time * 7 * m.speed * P * 0.5 + Math.sin(time * 0.8 + m.wave) * 6 * P) % (W + 40)) + W + 40) % (W + 40)) - 20;
        if (m.leaf) { out.fillStyle = m.wave > 3 ? '#a8743c' : '#8a9a4a'; const open = Math.sin(time * 2.4 + m.wave) > 0; out.fillRect(Math.round(x), Math.round(y), (open ? 3 : 2) * P, P); out.fillRect(Math.round(x) + P, Math.round(y) + P, (open ? 2 : 1) * P, P); continue; }
        const a = 0.35 + 0.35 * Math.sin(time * 1.3 * m.speed + m.wave * 2), q = out.createRadialGradient(x, y, 0, x, y, m.r * P);
        q.addColorStop(0, `rgba(255,240,170,${a * 0.55})`); q.addColorStop(1, 'rgba(255,240,170,0)');
        out.globalCompositeOperation = 'lighter'; out.fillStyle = q; out.fillRect(x - m.r * P, y - m.r * P, m.r * 2 * P, m.r * 2 * P);
        out.globalCompositeOperation = 'source-over'; out.fillStyle = `rgba(255,250,214,${0.4 + a * 0.6})`; out.fillRect(Math.round(x), Math.round(y), P, P);
      }
      // Faded, and darker toward the edges, so the menu is what you look at.
      out.fillStyle = 'rgba(38,48,30,.34)'; out.fillRect(0, 0, W, H);
      const edge = out.createRadialGradient(W * 0.5, H * 0.5, H * 0.35, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
      edge.addColorStop(0, 'rgba(18,22,12,0)'); edge.addColorStop(1, 'rgba(18,22,12,.5)'); out.fillStyle = edge; out.fillRect(0, 0, W, H);
    }
    // Sunlight that falls through the leaves
    function rays(time) {
      out.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 6; k++) {
        const x = (((k * 0.21 + 0.06 - time * 0.0016) % 1.3) + 1.3) % 1.3 * W, w = (18 + (k % 3) * 12) * P, a = 0.13 + 0.06 * Math.sin(time * 0.35 + k * 1.7), q = out.createLinearGradient(0, 0, 0, H * 0.92);
        q.addColorStop(0, `rgba(255,238,170,${a})`); q.addColorStop(1, 'rgba(255,238,170,0)');
        out.fillStyle = q; out.beginPath(); out.moveTo(x, 0); out.lineTo(x + w, 0); out.lineTo(x + w * 1.5 - H * 0.42, H); out.lineTo(x - w * 0.5 - H * 0.42, H); out.fill();
      }
      out.globalCompositeOperation = 'source-over';
    }
    return { size, draw };
  }
  root.Forest = { create };
})(self);
