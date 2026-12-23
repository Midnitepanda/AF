// Keyboard, menus and the 60-steps-a-second loop.
(function () {
  'use strict';
  const { IN, FIGHTERS } = Sim;
  const KEYS = {
    KeyA: [0, IN.LEFT], KeyD: [0, IN.RIGHT], KeyS: [0, IN.DOWN], KeyW: [0, IN.JUMP], Space: [0, IN.JUMP], KeyF: [0, IN.ROLL],
    ArrowLeft: [1, IN.LEFT], ArrowRight: [1, IN.RIGHT], ArrowDown: [1, IN.DOWN], ArrowUp: [1, IN.JUMP], Slash: [1, IN.ROLL], Period: [1, IN.ROLL],
  };
  const held = new Set();
  const tapped = new Set(); // so a very quick tap between two steps still counts
  const kinds = ['victor', 'evenfall'];
  let state, prev, ballOn = false;
  const $ = (id) => document.getElementById(id);

  function reset() { state = Sim.create(kinds, ballOn); prev = structuredClone(state); scores(); }
  function inputs() {
    const r = [0, 0];
    for (const k of [...held, ...tapped]) r[KEYS[k][0]] |= KEYS[k][1];
    tapped.clear();
    return r;
  }
  function setBall(on) {
    ballOn = on;
    const fresh = Sim.create(kinds, on).ball;
    state.ball = fresh; prev.ball = structuredClone(fresh);
    for (const p of state.players) { p.hits = 0; p.dodges = 0; }
    $('ball').setAttribute('aria-pressed', on); $('ball').textContent = on ? 'Stop the practice ball' : 'Throw in a practice ball';
    scores();
  }
  function scores() {
    state.players.forEach((p, i) => { $('score' + i).textContent = ballOn ? `Rolled through ${p.dodges}, hit ${p.hits}` : ''; });
  }

  const overlay = $('start');
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyR' && !e.repeat) return reset();
    if (e.code === 'KeyT' && !e.repeat) return setBall(!ballOn);
    if (!KEYS[e.code]) return;
    if (e.code === 'Space' && e.target.closest('button')) e.target.blur();
    e.preventDefault(); held.add(e.code); if (!e.repeat) tapped.add(e.code); overlay.hidden = true;
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());
  overlay.addEventListener('click', () => { overlay.hidden = true; });

  document.querySelectorAll('.pick').forEach((box) => {
    const i = Number(box.dataset.player);
    for (const [id, f] of Object.entries(FIGHTERS)) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = f.name; b.style.setProperty('--c', Render.LOOK[id].base);
      b.setAttribute('aria-pressed', kinds[i] === id);
      b.addEventListener('click', () => {
        kinds[i] = id;
        box.querySelectorAll('button').forEach((o) => o.setAttribute('aria-pressed', o === b));
        b.blur(); reset();
      });
      box.append(b);
    }
  });
  $('ball').addEventListener('click', (e) => { setBall(!ballOn); e.currentTarget.blur(); });
  $('reset').addEventListener('click', (e) => { reset(); e.currentTarget.blur(); });

  reset();
  const img = new Image();
  img.onload = () => {
    const view = Render.create($('game'), img);
    const STEP = 1000 / 60;
    let last = performance.now(), owed = 0;
    function frame(now) {
      owed = Math.min(owed + now - last, 100); last = now;
      while (owed >= STEP) {
        prev = structuredClone(state);
        const events = Sim.step(state, inputs());
        view.react(events); view.tick(state);
        if (events.some((e) => e.type === 'hit' || e.type === 'dodge')) scores();
        owed -= STEP;
      }
      view.draw(prev, state, owed / STEP);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };
  img.onerror = () => { overlay.textContent = 'The map picture did not load. Refresh to try again.'; };
  img.src = 'assets/first-map.png';
  window.game = { get state() { return state; } }; // for tests
})();
