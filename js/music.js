// The music: calm in the menus, a stomping groove while you choose a fighter, war drums in a fight. tools/make-music.py writes the files.
(function (root) {
  'use strict';
  const { Sound } = root, { context } = Sound;
  // How long each piece is before it comes around again, in seconds: beats * 60 / tempo. The files go on a little longer,
  // so the loop can jump from FROM + length back to FROM, where the music is exactly the same.
  const PIECES = { menu: 160 * 60 / 84, select: 128 * 60 / 112, fight: 256 * 60 / 150 }, FROM = 0.5;
  let wanted = '', level = 1, now = null; // now: { name, source, gain } of what's playing

  function fade(gain, to, seconds) { gain.gain.cancelScheduledValues(context.currentTime); gain.gain.setTargetAtTime(to, context.currentTime, seconds / 3); }
  function begin(name, buffer) {
    if (wanted !== name || (now && now.name === name)) return; // something else was asked for while it loaded
    quiet();
    const source = context.createBufferSource(), gain = context.createGain();
    Object.assign(source, { buffer, loop: true, loopStart: FROM, loopEnd: FROM + PIECES[name] });
    gain.gain.value = 0; source.connect(gain); gain.connect(Sound.music); source.start();
    now = { name, source, gain }; fade(gain, level, { fight: 0.1, select: 0.3 }[name] || 1.5);
    for (const other of Object.keys(PIECES)) Sound.load(`assets/music/${other}.mp3`); // so a fight doesn't start in silence
  }
  function quiet() {
    if (!now) return;
    fade(now.gain, 0, 0.8); now.source.stop(context.currentTime + 1.5); now = null;
  }
  // Called for every picture: which piece should play, and how loud (1 is normal)
  function play(name, loud = 1) {
    if (!context) return;
    if (loud !== level) { level = loud; if (now) fade(now.gain, level, 0.4); }
    if (name === wanted) return;
    wanted = name;
    Sound.load(`assets/music/${name}.mp3`).then((buffer) => { if (buffer) begin(name, buffer); });
  }
  root.Music = { play, get now() { return now && now.name; } };
})(self);
