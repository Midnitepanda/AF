// The one place sound comes out of. js/music.js plays into Sound.music, and fight and menu sounds go into Sound.effects.
(function (root) {
  'use strict';
  const Context = root.AudioContext || root.webkitAudioContext, context = Context ? new Context() : null, kept = {};
  // Many hits can land at once on top of the music: this holds the loudest moments back so they don't crackle.
  const out = context && new DynamicsCompressorNode(context, { threshold: -8, knee: 8, ratio: 8, attack: 0.003, release: 0.2 });
  if (out) out.connect(context.destination);
  const bus = () => { if (!context) return null; const g = context.createGain(); g.connect(out); return g; };
  const effects = bus(), music = bus();
  // Browsers stay silent until the first key or click. While the tab is hidden, so is the sound.
  const wake = () => { if (context && context.state !== 'running' && !document.hidden) context.resume().catch(() => {}); };
  for (const type of ['keydown', 'pointerup', 'touchend', 'gamepadconnected']) root.addEventListener(type, wake, true);
  document.addEventListener('visibilitychange', () => { if (!context) return; if (document.hidden) context.suspend().catch(() => {}); else wake(); });

  // A sound file, ready to play, or null if it can't be loaded. keep: remember it for next time (long music is too big for that).
  function load(path, keep = true) {
    if (!context) return Promise.resolve(null);
    if (kept[path]) return kept[path];
    const file = fetch(path).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((data) => context.decodeAudioData(data)).catch(() => { delete kept[path]; return null; });
    if (keep) kept[path] = file;
    return file;
  }
  // Both from 0 to 1, from Options
  function volume(forEffects, forMusic) {
    if (!context) return;
    effects.gain.setTargetAtTime(forEffects, context.currentTime, 0.03);
    music.gain.setTargetAtTime(forMusic, context.currentTime, 0.03);
  }
  root.Sound = { context, effects, music, load, volume, wake };
})(self);
