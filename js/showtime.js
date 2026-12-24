// The show around a fight: the intro before round 1, the big K.O., and the finisher that ends a match.
//
// The rules only know how long it all takes (INTRO, KO_TIME and FINISH in js/sim.js). Everything here is drawing: it makes a copy
// of both fighters, moves the copies around like actors, and never touches the fight itself.
//   LINES: what they say to each other. To change a joke, change it there. HUNTS: who hunts whom.
//   ARRIVE, LUNGE, FINISH: how each fighter comes in, goes for their prey, and ends a match.
//   A new fighter without any of these walks in, says '...', and wins with a plain K.O.
// Times are in steps, 60 a second. cue(n, does): does something once, at step n.
(function (root) {
  'use strict';
  const { ONE, M, MOVES, FIGHTERS, INTRO, KO_TIME, matchWon } = root.Sim, { ID } = root.Attacks, TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), part = (t, a, b) => clamp((t - a) / (b - a)), out = (u) => 1 - (1 - u) * (1 - u), both = (u) => u * u * (3 - 2 * u), arc = (u) => Math.sin(Math.PI * clamp(u));
  const play = (name, loud, pitch) => { if (root.Effects) root.Effects.play(name, loud, pitch); };

  // Predators and their prey: it changes what they say and do before the fight, never the fight.
  const HUNTS = { evenfall: ['bogwick', 'defeater', 'narendra'], bogwick: ['defeater', 'narendra'], tribbles: ['evenfall', 'bogwick', 'narendra', 'defeater', 'crow'], fox: ['crow', 'evenfall', 'bogwick'], wiggles: ['tribbles', 'fox'], crow: ['bogwick', 'defeater', 'narendra'], narendra: ['defeater'] };
  const hunts = (a, b) => !!HUNTS[a] && HUNTS[a].includes(b);
  // 'who starts, who answers': the lines, one pair for each time they might meet. The hunter always starts.
  const LINES = {
    'victor evenfall': [['You fly quietly. For a bird.', 'You breathe loudly. For a ninja.']],
    'defeater victor': [['Out of my way, big one. The ball rolls.', "I'm a ninja. I roll too."]],
    'narendra victor': [['Eight legs. One arrow. No mistakes.', 'Two legs. One belly. No worries.']],
    'wiggles victor': [['Halt! Are you a bear, or a very big cow?', "Tonight I'm a shadow. A wide one."]],
    'bogwick victor': [["You'd never fit on my lily pad.", "You'd fit under me just fine."]],
    'tribbles victor': [['Zzz... soft... huge... pillow...', "I'm not a pillow. Come closer and check."]],
    'evenfall wiggles': [['The moon belongs to me, little wolf.', 'Then why does it answer when I howl?']],
    'wiggles defeater': [['A ball! Throw it! Throw it!', "It's not that kind of ball."]],
    'narendra wiggles': [['Sit. Stay. My webs will help.', 'Good dogs fetch. Nice arrows you have there.']],
    'wiggles bogwick': [['I buried a bone in your swamp once.', 'I know. I ate it.']],
    'fox victor': [['Nice belt. Is it yours?', "It was. Where did it go?"]],
    'fox defeater': [['I steal gold, jewels and hearts. Not that.', 'Good. It bites back.']],
    'fox narendra': [['A spider with a crown? I know a buyer.', 'You would steal from a queen? Bold. Sticky, but bold.']],
    'fox tribbles': [['What a comfy cushion. Shame if it vanished.', 'Zzz... touch it... and vanish with it...']],
    'crow victor': [['A letter for the large gentleman.', 'Is it a menu?']],
    'crow evenfall': [['You are up late, owl.', 'So is your bad news.']],
    'crow wiggles': [['Kindly do not bark at the postman.', "I can't help it. It's the law."]],
    // Hunters and prey
    'fox crow': [['Something shiny in that bag, birdie?', 'Only your final notice.'], ['Drop the cheese. Works every time.', 'I have read that fable, madam. I sent it.']],
    'fox evenfall': [['Come down, owl. I only want to talk.', "Your tails say 'dinner'."], ['Which of my masks do you like best?', 'The one lying on the ground.']],
    'fox bogwick': [['A frog in a leaf hat. That is a wrapped snack.', "Poison center. Didn't you read the label?"], ['Hop to the left. No, my other plate.', "I'll hop on your head, fox."]],
    'wiggles fox': [['Thief! Halt! Is that MY bone?', 'Your bone? It was in my pocket.'], ['I smell a fox. And mischief. And ham.', 'Two out of three. I ate the ham.']],
    'crow bogwick': [['Sign here, here, and lie down there.', 'I ate the pen.'], ['Your appointment is now, Mr. Bogwick.', "I'm a frog. I don't do calendars."]],
    'crow defeater': [['A parcel this round needs extra stamps.', 'Touch it and you need extra wings.'], ['Beetles are due on Thursdays. You are late.', 'The ball goes when the ball goes.']],
    'crow narendra': [['I regret to inform you that you are lunch.', 'Return to sender.'], ['Eight legs, and none of them signed.', 'Come closer, postman. My web takes deliveries.']],
    'tribbles crow': [['Birdie with a hat... ek-ek-ek...', 'I do not deliver to cats.'], ['Paper! I will sit on all of it.', 'Those are confidential, sir.']],
    'evenfall bogwick': [['I can hear your heart from here, little frog.', "That's my stomach. You look filling."], ["Owls eat frogs. It's nothing personal.", "Frogs flood forests. It's a little personal."]],
    'evenfall defeater': [['Crunchy outside. Soft inside. I remember.', "That was my cousin. I don't crunch."], ['Beetles should stay under the leaves at night.', 'Come down here and say that, bird.']],
    'evenfall narendra': [['Such a big spider. Enough for two nights.', 'Big spiders catch birds. Look it up.'], ['I see every thread, spider. Even in the dark.', 'Every one? Then check your left wing.']],
    'bogwick defeater': [['A beetle! And you brought a snack.', 'That is NOT a snack.'], ['My tongue is faster than your legs, beetle.', 'My horn is harder than your tongue.']],
    'bogwick narendra': [['Spiders tickle on the way down.', "Arrows don't."], ['Eight legs. One for every day of the week.', 'Open wide, frog. I\'m loaded.']],
    'tribbles evenfall': [['Zzz... birdie... ek-ek-ek... zzz...', "It's dreaming about me. I hate it."], ["Oh. A bird. Now I'm awake.", "You're one feather away from regret."]],
    'tribbles bogwick': [['It hops. I have to hit it. Sorry.', "Paws off. I'm poisonous, you know."], ['Zzz... something wet... something jumping...', 'Nobody move. Let the cat sleep.']],
    'tribbles narendra': [['You have string. Give me the string.', "It's not string. It's a royal web."], ['Eight legs to chase? Best day ever.', "One more step, kitten, and you're a cocoon."]],
    'tribbles defeater': [['A round thing. On a floor. It has to roll away.', 'Touch the ball and lose the paw.'], ['Zzz... bug... zzz... crunchy bug...', 'Wake up, cat. You should see this coming.']],
    'wiggles tribbles': [['CAT! Cat cat cat cat cat!', 'Five more minutes...'], ['By my honor, I must chase you up a tree.', "I'm on a flying cushion. Good luck."]],
    'narendra defeater': [['A beetle that walks right into my web. Lovely.', "Webs break. Dung doesn't."], ["I'll wrap you up and save you for winter.", "Others tried. They're in the ball now."]],
    // Two of the same
    'victor victor': [['My shadow clone looks a bit off today.', 'Funny. Mine talks too much.']],
    'evenfall evenfall': [['Two owls. One night.', "Then I'll take your half."]],
    'defeater defeater': [['Nice ball.', "Mine's bigger."]],
    'narendra narendra': [['This web has room for one.', 'Then start packing.']],
    'wiggles wiggles': [['You smell just like me!', 'YOU smell just like ME!']],
    'bogwick bogwick': [['Are you my reflection?', 'Then why am I better looking?']],
    'tribbles tribbles': [['Zzz...', 'Zzz...']],
    'fox fox': [['Nice mask. Whose face is it?', 'Yours. I took it this morning.']],
    'crow crow': [['I have a letter for you.', 'How odd. I have the same one for you.']],
  };
  // Bosses always start.
  const BOSS_LINES = {
    wiggles: ['The moon called. I answered. I always answer.', "That's not your voice, Wiggles. Hold on."],
    bogwick: ['Everything sinks. You will too.', "I've come to pull you out."],
    tribbles: ['Zzz... the dream has teeth now...', 'Wake up, little cat.'],
    hollow: ['I wrote the Law. I may break it.', 'Then I will hold you to it.'],
  };
  const VOICE = { wigglesBoss: ['growl', 1, 0.7], bogwickBoss: ['croak', 1, 0.6], tribblesBoss: ['meow', 1, 0.55], hollow: ['night', 1, 0.8], victor: ['growl', 0.5, 1.15], evenfall: ['feathers', 0.8, 0.9], defeater: ['growl', 0.7, 0.72], narendra: ['web', 0.7, 0.9], wiggles: ['growl', 0.6, 1.35], bogwick: ['croak', 0.8, 1], tribbles: ['meow', 0.7, 0.95], fox: ['growl', 0.45, 1.6], crow: ['feathers', 0.8, 0.75] };
  const TITLE = { victor: 'Cut from the shadows', evenfall: 'Lights out', defeater: 'Rolled flat', narendra: 'Gift wrapped', wiggles: 'Buried like a bone', bogwick: 'Swallowed whole', tribbles: 'Off the shelf', fox: 'Now you see me', crow: 'Final delivery' };
  const special = (id) => MOVES.findIndex((m) => m && m.id === id && m.special);
  const act = (p, id, time, stage = 0) => { p.move = special(id); p.time = Math.max(1, Math.round(time)); p.stage = stage; };

  // When things happen in the intro
  const IN_BY = 66, SPEAK = [70, 192], TALK = 120, JUMP = 74, REACH = 40; // JUMP: how far into their line a hunter goes for it, for REACH steps
  // The last K.O. first plays out by itself, then the finisher begins.
  const THEN = 66, CALL = 200;

  function create(T) {
    const { g, lit, burst, ring, line, flash, say, jolt, punch, poly, outline, ngon, rock, strand, crater, paw } = T;
    let fell = null; // a boss is going down: what boss-art.js wants the screen to do
    let now = null, before = null, key = '', last = 0, drawn = [], cam = null, dark = 0, night = '#000', order = [0, 1], words = [];
    function clear() { fell = null; if (T.boss) T.boss.clear(); now = before = cam = null; key = ''; last = 0; drawn = []; dark = 0; }

    // Which part of the show this is, and how far along
    function sceneOf(s) {
      if (s.practice) return null;
      if (s.phase === 5) return ['intro', INTRO - s.timer];
      if (s.phase === 2 || s.phase === 3) return matchWon(s) ? ['end', s.phase === 3 ? root.Sim.finish(s) : (root.Sim.finish(s)) - s.timer] : ['ko', KO_TIME - s.timer];
      return null;
    }
    // Moves an actor, in map pixels
    const go = (p, x, y) => { p.x += Math.round(x * ONE); p.y += Math.round(y * ONE); if (y) p.ground = 0; };
    const smoke = (x, y, c) => { burst(x, y - 14, 24, ['#2a1846', '#4a2a78', c.dark], { speed: 2.6, glow: 0, size: 5, grav: -0.03, life: 30, drag: 0.88 }); burst(x, y - 14, 12, [c.hot, c.magic], { speed: 3.2, life: 18 }); play('smoke', 0.6); };
    const dust = (x, y, n) => burst(x, y, n || 12, ['#e8f6c8', '#cfe0b0'], { speed: 2.4, glow: 0, angle: -Math.PI / 2, spread: 2.8, life: 18 });
    const dirt = ['#7a4a22', '#a8743c', '#4c2d2c'];

    // ---- How they come in: from step 0 to IN_BY, and then they stand in their place ----
    const ARRIVE = {
      // Closer with every puff of smoke
      victor(p, t, cue, d, x, y, c) {
        const at = [[4, -130], [19, -66], [34, 0]], n = at.filter(([from]) => t >= from).length - 1;
        at.forEach(([from, off]) => cue(from, () => smoke(x + d * off, y, c)));
        if (n < 0 || (n < 2 && t > at[n][0] + 11)) { p.hidden = 1; return; }
        go(p, d * at[n][1], 0); if (t < 46) p.show = 'land';
      },
      evenfall(p, t, cue, d, x, y, c) {
        const u = 1 - out(part(t, 0, 60));
        if (u > 0) { go(p, -d * 170 * u, -150 * u * u - 1); p.show = 'glide'; p.vx = d * ONE * 2; if (t % 4 === 0) drawn.push(() => burst(p.x / ONE, p.y / ONE - 14, 1, [c.light, '#dba066'], { speed: 0.6, grav: 0.02, size: 3, life: 34 })); }
        cue(2, () => play('flap', 0.8)); cue(26, () => play('flap', 0.6));
        cue(60, () => { dust(x, y); ring(x, y, 4, 34, 14, c.hot, 0.3, 2); play('land', 0.4); });
      },
      // Rides in on the ball
      defeater(p, t, cue, d, x, y) {
        const u = 1 - out(part(t, 0, 58));
        if (u > 0) { go(p, -d * 250 * u, 0); p.ball = Math.max(3, p.ball); act(p, 'roller', 10 + (t % 36)); p.vx = d * ONE * 4; }
        cue(2, () => play('ball-roll', 0.8)); cue(58, () => { dust(x, y, 18); jolt(4); play('land', 0.8, 0.8); });
      },
      // Comes down on a thread
      narendra(p, t, cue, d, x, y) {
        const u = 1 - out(part(t, 2, 56));
        if (u > 0) { go(p, 0, -200 * u - 1); p.show = 'fall'; drawn.push(() => strand(p.x / ONE, p.y / ONE - 16, p.x / ONE, -60, '#ffffff', 1)); }
        cue(2, () => play('thread', 0.8)); cue(56, () => { dust(x, y); play('land', 0.6, 1.2); });
      },
      // Runs in and only just stops in time
      wiggles(p, t, cue, d, x, y) {
        const u = 1 - part(t, 0, 40), over = 26 * arc(part(t, 40, 62));
        if (t < 40) { go(p, -d * 260 * u, 0); act(p, 'zoomies', 8 + (t % 24)); p.vx = d * ONE * 6; } else if (t < 62) { go(p, d * over, 0); p.show = 'land'; if (t % 3 === 0) drawn.push(() => dust(p.x / ONE + d * 8, y, 3)); }
        cue(2, () => play('dash', 0.8)); cue(20, () => play('dash', 0.6, 1.1)); cue(40, () => play('skid', 0.8));
      },
      bogwick(p, t, cue, d, x, y) {
        const u = clamp(t / 60) * 3, n = Math.floor(u), f = u - n;
        if (t < 60) { go(p, -d * 170 * (1 - u / 3), -46 * arc(f) - 0.5); p.vy = (f - 0.5) * 8 * ONE; p.vx = d * ONE * 2; p.show = f < 0.5 ? 'rise' : 'fall'; }
        for (const k of [1, 2, 3]) cue(k * 20, () => { const at = x - d * 170 * (1 - k / 3); burst(at, y, 12, ['#5ce8ff', '#e4fdff'], { speed: 2.8, angle: -Math.PI / 2, spread: 1.8, grav: 0.2, life: 22 }); play('plop', 0.7, 0.9 + k * 0.1); });
      },
      // Nobody told him there's a fight
      tribbles(p, t, cue, d) {
        const u = 1 - both(part(t, 0, 64));
        if (u > 0) { go(p, -d * 130 * u, -74 * u - 1 + Math.sin(t * 0.09) * 3 * u); p.show = 'float'; }
        cue(4, () => play('purr', 0.8));
      },
      // Three masks spin in. She is behind the last one
      fox(p, t, cue, d, x, y, c) {
        if (t < 52) {
          p.hidden = 1; const u = 1 - out(part(t, 0, 46));
          drawn.push(() => { for (const k of [0, 1, 2]) { const q = t * 0.13 + (k * TAU) / 3, X = x - d * 210 * u + Math.cos(q) * (10 + 20 * u), Y = y - 24 - 60 * arc(u) + Math.sin(q) * (8 + 12 * u); if (k) T.foxArt.face(k, X, Y, t * 0.3 * d, 1.1); burst(X, Y, 1, k ? [c.hot] : [c.magic, c.light], { speed: 0.7, life: 20, grav: -0.03 }); } });
        } else if (t < 62) p.show = 'land';
        cue(2, () => play('shield-throw', 0.7, 1.2)); cue(26, () => play('cast', 0.5, 1.2));
        cue(52, () => { ring(x, y - 18, 4, 44, 14, c.hot, 1, 3); burst(x, y - 18, 30, [c.magic, c.hot, '#e02c48'], { speed: 4, life: 26 }); play('smoke', 0.8, 1.2); play('clang', 0.4, 1.5); });
      },
      // The crows bring him, one by one
      crow(p, t, cue, d, x, y, c) {
        if (t < 48) {
          p.hidden = 1;
          drawn.push(() => { for (let k = 0; k < 9; k++) { const u = 1 - out(part(t, k * 2, 34 + k * 1.6)), a = k * 1.7 + t * 0.12; T.crowArt.bird(x - d * 260 * u + Math.cos(a) * (6 + 14 * u), y - 24 - 90 * u + Math.sin(a) * 15, d, t + k * 4, 1); } });
        } else if (t < 60) p.show = 'fall';
        cue(2, () => play('flap', 0.8)); cue(22, () => play('flap', 0.8, 0.9));
        cue(48, () => { burst(x, y - 24, 30, ['#0e1220', '#3c4866', c.light], { speed: 3.4, life: 36, grav: 0.04, glow: 0, size: 3 }); play('feathers', 1, 0.8); });
      },
    };

    // ---- A hunter goes for the prey, w from 0 to 1, and thinks better of it. x, y: the prey's feet ----
    const LUNGE = {
      evenfall(p, w, cue, d, far) { go(p, d * (far - 14) * arc(w), -56 * Math.sin(TAU * w) ** 2 - 1); p.show = 'glide'; if (w > 0.5) p.face = -d; cue(4, () => play('dash-magic', 0.7)); cue(20, () => play('swing-blade', 0.8)); },
      bogwick(p, w, cue, d, far) {
        act(p, 'tongue', 9); const r = arc(w) ** 0.6 * (far - 22), y = p.y / ONE - 20;
        p.tx = p.x + Math.round(d * Math.max(13, r) * ONE); p.ty = Math.round(y * ONE); cue(2, () => play('tongue', 1)); cue(30, () => play('slurp', 0.7));
      },
      tribbles(p, w, cue, d, far, x, y, c) {
        act(p, 'laser', Math.min(9, w * 40), 1); p.tx = Math.round((x - d * 30) * ONE); p.ty = Math.round((y - 2) * ONE);
        const fall = part(w, 0.3, 0.5), gone = 1 - part(w, 0.75, 1);
        drawn.push(() => paw(x - d * 30, y - 13 - 70 * (1 - fall * fall), 14, Math.PI / 2, c, gone * part(w, 0.05, 0.25), 1));
        cue(20, () => { ring(x - d * 30, y, 4, 44, 14, c.hot, 0.28, 3); dust(x - d * 30, y, 18); jolt(7); play('paw', 1, 0.9); });
      },
      wiggles(p, w, cue, d, far) { go(p, d * (far - 24) * arc(w), 0); act(p, 'zoomies', 8 + ((w * 40) % 24)); if (w > 0.5) p.face = -d; p.vx = p.face * ONE * 6; cue(2, () => play('growl', 1, 1.2)); cue(20, () => play('skid', 0.9)); },
      narendra(p, w, cue, d, far, x, y) { act(p, 'ballista', 5); drawn.push(() => strand(p.x / ONE + d * 14, p.y / ONE - 16, p.x / ONE + d * (14 + (far - 20) * out(part(w, 0, 0.4))), y - 14, '#ffffff', 2)); cue(3, () => play('web', 1)); cue(22, () => play('thread', 0.9)); },
    };

    LUNGE.fox = (p, w, cue, d, far, x, y, c) => { // a pounce, and she lands behind them with something in her hands
      go(p, d * (far + 24) * both(part(w, 0, 0.45)) * (1 - both(part(w, 0.6, 1))), -40 * Math.abs(Math.sin(TAU * w)) - 1); p.show = 'airjump'; if (w > 0.45) p.face = -d;
      cue(4, () => play('dash-magic', 0.8, 1.2)); cue(16, () => { play('catch', 0.8, 1.2); burst(x, y - 18, 10, ['#ffca48', c.hot], { speed: 3 }); });
    };
    LUNGE.crow = (p, w, cue, d, far, x, y) => { // two birds go and have a look
      p.show = 'win'; const u = arc(w); drawn.push(() => { for (const k of [0, 1, 2]) T.crowArt.bird(p.x / ONE + d * (12 + (far - 20) * Math.min(1, u * (1 + k * 0.1))), y - 34 - k * 9 + Math.sin(w * 20 + k) * 4, w < 0.5 ? d : -d, w * 60 + k * 4, 1.1); });
      cue(3, () => play('flap', 1)); cue(20, () => play('feathers', 0.8, 1.2));
    };

    // ---- How each fighter ends a match. w: the winner, l: the loser, f: steps since the finisher began ----
    // d: the way from the winner to the loser. x, y: the loser's feet. c: the winner's colors.
    const squash = (p, wide, tall) => { p.squash = [wide, tall]; };
    const FINISH = {
      // Gone in smoke, three cuts from nowhere, back where he was. Then the cuts open
      victor(w, l, f, cue, d, x, y, c) {
        const hits = [[14, -1, ID.light2, 0.3], [27, 1, ID.heavyside, -0.5], [40, -1, ID.light3, 1.1]], home = [w.x / ONE, w.y / ONE];
        cue(4, () => smoke(...home, c));
        for (const [from, side, move, tilt] of hits) {
          if (f >= from && f < from + 9) { w.x = Math.round((x + side * d * 26) * ONE); w.y = l.y; w.ground = 1; w.face = -side * d; w.move = move; w.time = 5 + f - from; }
          cue(from + 2, () => { line(x, y - 14, tilt, 150, 9, '#ffffff', 4); play('swing-blade', 1); jolt(3); });
        }
        if (f >= 4 && f < 54 && !hits.some(([from]) => f >= from && f < from + 9)) w.hidden = 1;
        cue(54, () => smoke(...home, c));
        if (f >= 54) { w.face = -d; w.show = f < 78 ? 'block' : 'win'; }
        cue(76, () => { for (const [, , , a] of hits) { line(x, y - 20, a, 260, 22, c.magic, 16); line(x, y - 20, a, 240, 16, '#ffffff', 6); } flash(x, y - 16, 170, c.magic, 16); burst(x, y - 16, 60, ['#ffffff', c.hot, c.magic], { speed: 8, life: 34, size: 3 }); jolt(16); punch(0.06); play('cut-heavy', 1); play('crater', 0.8); });
        if (f >= 76 && f < 122) { go(l, 0, -84 * arc(part(f, 76, 122)) - 1); l.show = 'launched'; }
        cue(122, () => { dust(x, y, 20); jolt(5); play('land', 1, 0.8); });
      },
      // One beam of the moon, straight down
      evenfall(w, l, f, cue, d, x, y, c) {
        w.show = 'win'; w.face = d; dark = 0.78 * (1 - part(f, 110, 130));
        const on = part(f, 30, 36) * (1 - part(f, 92, 104));
        if (f > 6 && f < 30) drawn.push(() => { lit.globalAlpha = 0.3 + 0.4 * (f % 2); lit.fillStyle = c.light; lit.fillRect(Math.round(x), -60, 1, y + 60); lit.globalAlpha = 1; ring(x, y, 34 - f, 4, 6, c.light, 0.3, 1); });
        if (on > 0) drawn.push(() => { for (const [k, color] of [[1.5, c.dark], [1, c.magic], [0.66, c.hot], [0.3, '#ffffff']]) { const wide = 26 * on * k + Math.sin(f * 1.3) * 1.5; lit.globalAlpha = 0.24; lit.fillStyle = color; lit.fillRect(Math.round(x - wide), -60, Math.round(wide * 2), Math.round(y + 60)); } lit.globalAlpha = 1; });
        if (f > 36 && f < 104) { go(l, 0, -40 * out(part(f, 36, 60)) * (1 - part(f, 92, 104) ** 2) - 1); l.show = 'pinned'; if (f % 2) burst(x + (Math.random() - 0.5) * 60, y - Math.random() * 120, 2, ['#d8f2ff', c.light, '#dba066'], { speed: 1, size: 3, grav: 0.03, life: 40 }); if (f < 92) jolt(3); }
        cue(4, () => play('night', 1)); cue(30, () => { play('beam', 1); flash(x, y - 20, 200, c.magic, 18); jolt(16); punch(0.05); }); cue(104, () => { dust(x, y, 20); play('land', 1); jolt(5); });
      },
      // The ball always comes back down
      defeater(w, l, f, cue, d, x, y, c) {
        w.show = 'win'; w.face = d;
        const r = 38, fall = part(f, 10, 38), roll = Math.max(0, f - 66), away = d * roll * roll * 0.07;
        if (f > 10 && Math.abs(away) < 600) drawn.push(() => { rock(g, x + away, y - r - 330 * (1 - fall * fall) + 5 * (1 - part(roll, 0, 20)), r, (away / r) + (f < 38 ? f * 0.1 : 0)); if (f < 38) { const k = 1 - fall; lit.globalAlpha = 0.7; lit.strokeStyle = c.magic; lit.lineWidth = 2; lit.beginPath(); lit.ellipse(x, y, 20 + 30 * k, 5 + 6 * k, 0, 0, TAU); lit.stroke(); lit.globalAlpha = 1; } });
        if (f >= 38) { l.show = 'ko'; squash(l, 1.35, 0.24 + 0.1 * Math.sin(f * 0.8) * (1 - part(f, 90, 120)) * part(f, 80, 90)); }
        cue(12, () => play('dive', 1)); cue(38, () => { crater(x, y, c, 1); flash(x, y - 20, 200, c.magic, 16); play('crater-big', 1); play('slam', 0.8); }); cue(66, () => play('ball-roll', 1));
        if (roll && f % 3 === 0 && Math.abs(away) < 300) burst(x + away, y, 3, dirt, { speed: 2.6, angle: -Math.PI / 2, spread: 2, glow: 0, grav: 0.2, size: 3 });
      },
      // Hung up for later
      narendra(w, l, f, cue, d, x, y) {
        w.face = d; if (f < 22) act(w, 'web', Math.min(12, f)); else w.show = 'win';
        const up = 78 * both(part(f, 34, 78)), sway = Math.sin((f - 34) * 0.07) * 9 * part(f, 40, 80), shot = part(f, 6, 16);
        if (f > 6 && f < 34) drawn.push(() => { for (const v of [-22, -14, -6]) strand(w.x / ONE + d * 12, w.y / ONE - 16, w.x / ONE + d * 12 + (x - w.x / ONE - d * 12) * shot, w.y / ONE - 16 + (y + v - w.y / ONE + 16) * shot, '#ffffff', 1); });
        if (f >= 16) { go(l, sway, -up); l.show = 'cocoon'; l.wrapped = 1; }
        if (f >= 30) drawn.push(() => strand(l.x / ONE, l.y / ONE - FIGHTERS[l.kind].h - 2, x, -60, '#ffffff', 2));
        cue(6, () => play('web', 1)); cue(16, () => { burst(x, y - 14, 34, ['#ffffff', '#dfe6f4'], { speed: 4 }); ring(x, y - 14, 46, 8, 14, '#ffffff', 1, 3); jolt(8); play('cocoon', 1); }); cue(34, () => play('thread', 1)); cue(78, () => { jolt(4); play('struggle', 0.8); });
      },
      // He's a good dog. He knows what to do with things he wants to keep
      wiggles(w, l, f, cue, d, x, y) {
        const home = [w.x, w.y], run = both(part(f, 4, 26)), to = (x - d * 24) * ONE, deep = part(f, 34, 80), h = FIGHTERS[l.kind].h;
        w.face = d; w.x = Math.round(home[0] + (to - home[0]) * run); w.y = Math.round(home[1] + (l.y - home[1]) * run); w.ground = 1;
        if (f < 26) { act(w, 'zoomies', 8 + (f % 24)); w.vx = d * ONE * 6; if (Math.abs(home[1] - l.y) > 8 * ONE) w.y -= Math.round(40 * arc(run) * ONE); } else if (f < 84) act(w, 'dig', 3 + ((f >> 1) % 5)); else act(w, 'howl', Math.min(30, f - 84));
        if (f >= 84 && f > 132) { w.move = 0; w.show = 'win'; }
        l.show = 'ko'; if (f > 34) { l.under = y; l.y += Math.round(deep * (h * 0.7 + 8) * ONE); l.ground = 1; }
        if (f > 30 && f < 82 && f % 2) burst(x - d * 8, y, 4, dirt, { speed: 5.4, angle: -Math.PI / 2 - d * 0.75, spread: 0.7, glow: 0, grav: 0.22, size: 3, life: 34 });
        const pile = out(part(f, 40, 88));
        if (pile > 0) drawn.push(() => {
          const a = 30 * pile, b = 15 * pile;
          poly(g, [[x - a - 2, y + 1], [x - a * 0.6, y - b * 0.7], [x - a * 0.1, y - b - 1], [x + a * 0.5, y - b * 0.8], [x + a + 2, y + 1]], '#1c100c'); poly(g, [[x - a, y], [x - a * 0.56, y - b * 0.6], [x - a * 0.1, y - b], [x + a * 0.46, y - b * 0.7], [x + a, y]], '#7a4a22'); poly(g, [[x - a * 0.8, y - 1], [x - a * 0.5, y - b * 0.6], [x - a * 0.1, y - b], [x, y - b * 0.4]], '#a8743c');
          if (f > 84) { const s = out(part(f, 84, 92)), top = y - b - 15 * s, bone = (more, color) => { poly(g, [[x - 2 - more, y - b + 3], [x - 2 - more, top], [x + 2 + more, top], [x + 2 + more, y - b + 3]], color); for (const k of [-3, 3]) poly(g, ngon(x + k, top, 3 + more, 8, 0.2), color); }; bone(1.2, '#1c100c'); bone(0, '#fff6dc'); }
        });
        cue(4, () => play('dash', 1)); for (const n of [30, 42, 54, 66, 78]) cue(n, () => { play('dig', 0.9); jolt(2); }); cue(84, () => { play('pop', 0.9, 0.8); }); cue(94, () => { play('howl', 1); ring(w.x / ONE, y - 24, 4, 90, 26, T.look.hot, 1, 3); });
      },
      // Down in one. He doesn't like the taste
      bogwick(w, l, f, cue, d, x, y, c) {
        const mx = w.x / ONE + d * 11, my = w.y / ONE - 20, h = FIGHTERS[l.kind].h, full = f >= 32 && f < 96, tx = x, ty = y - h / 2;
        w.face = d;
        if (f < 32) {
          act(w, 'tongue', 9); const back = part(f, 14, 32) ** 2, reach = f < 14 ? part(f, 6, 13) : 1 - back, X = mx + (tx - mx) * reach, Y = my + (ty - my) * reach;
          w.tx = Math.round(X * ONE); w.ty = Math.round(Y * ONE); // the tongue itself is drawn in bogwick-art.js
          if (f >= 14) { l.x = Math.round(X * ONE); l.y = Math.round((Y + h / 2 * (1 - back * 0.7)) * ONE); l.ground = 0; l.show = 'launched'; squash(l, 1 - back * 0.7, 1 - back * 0.7); }
        } else if (full) { l.hidden = 1; w.show = 'win'; const k = Math.sin(f * 0.5) * 0.05 * (1 - part(f, 32, 60)) + (f > 84 ? Math.sin(f * 2.4) * 0.06 : 0); squash(w, 1.5 + k, 1.16 - k); } else {
          const u = part(f, 96, 126); act(w, 'spit', Math.min(30, 6 + f - 96)); if (f > 126) { w.move = 0; w.show = 'win'; }
          if (u < 1) { l.x = Math.round((mx + (x - mx) * u) * ONE); l.y = Math.round((my + (y - my) * u - 60 * arc(u)) * ONE); l.ground = 0; l.show = 'launched'; if (f % 2) burst(l.x / ONE, l.y / ONE - 12, 3, ['#5ce8ff', '#e4fdff', '#1f86c8'], { speed: 1.6, grav: 0.15, size: 3 }); } else l.show = 'ko';
        }
        cue(6, () => play('tongue', 1)); cue(14, () => { play('tongue-stick', 1); burst(tx, ty, 14, ['#ff6a88', '#ffd6dd'], { speed: 3 }); jolt(4); }); cue(32, () => { play('gulp', 1, 0.85); ring(mx, my, 24, 4, 12, c.hot, 1, 3); });
        cue(62, () => { say(mx + d * 20, my - 26, 'Burp!', '#b9e070', 60); play('croak-big', 0.9, 1.1); jolt(5); });
        cue(96, () => { play('spit', 1, 0.8); play('splash', 1); burst(mx, my, 30, ['#5ce8ff', '#e4fdff', '#1f86c8'], { speed: 6, angle: d > 0 ? -0.5 : Math.PI + 0.5, spread: 0.9, grav: 0.2, size: 3 }); jolt(8); });
        cue(126, () => { play('splash', 1, 0.85); play('squelch', 0.8); burst(x, y, 40, ['#5ce8ff', '#e4fdff', '#1f86c8'], { speed: 5, angle: -Math.PI / 2, spread: 2.2, grav: 0.24, size: 3, life: 34 }); jolt(6); });
      },
      // A tap. Another tap. And off you go
      tribbles(w, l, f, cue, d, x, y, c) {
        w.face = d; if (f < 74) act(w, 'swat', 4 + (f % 30 < 8 ? 0 : 3)); else w.show = f < 100 ? 'idle' : 'win';
        const tap = (n) => out(part(f, n, n + 4)), push = 7 * tap(24) + 9 * tap(42), fly = Math.max(0, f - 68), swing = f < 58 ? 0 : f < 68 ? -34 * out(part(f, 58, 66)) : -34 + 74 * out(part(f, 68, 73));
        const reach = 12 * (arc(part(f, 18, 30)) + arc(part(f, 36, 48))), at = x + d * (push - 46 + reach + swing), show = part(f, 4, 14) * (1 - part(f, 84, 100));
        if (show > 0) drawn.push(() => paw(at, y - 18, 18, d > 0 ? 0 : Math.PI, c, show, f > 58 && f < 80));
        if (!fly) go(l, d * push, 0); else { go(l, d * (push + fly * 13), -fly * 7 + fly * fly * 0.05); l.show = 'launched'; if (Math.abs(l.x / ONE - x) > 620) l.hidden = 1; }
        for (const n of [24, 42]) cue(n, () => { play('bap', 1); jolt(2); burst(x, y - 14, 6, [c.hot, c.light], { speed: 2 }); });
        cue(68, () => { play('paw', 1, 0.8); play('hit-heavy', 1); jolt(16); punch(0.06); flash(x, y - 16, 160, c.magic, 14); ring(x, y - 16, 6, 90, 18, '#ffffff', 1, 5); for (const v of [-10, 0, 10]) line(x + d * 90, y - 20 + v - 20, -0.5 * d, 220, 14, v ? c.magic : '#ffffff', 7); burst(x, y - 16, 40, [c.hot, c.magic, '#ffffff'], { speed: 7, angle: d > 0 ? -0.5 : Math.PI + 0.5, spread: 1 }); });
        cue(96, () => { play('glass', 1); jolt(5); const edge = d > 0 ? 540 : 24; say(clamp(edge, 60, 500), 40, 'Crash!', '#ffffff', 60); burst(edge, 30, 30, ['#ffffff', '#c8f4ff', c.light], { speed: 5, grav: 0.18, life: 40, size: 3 }); });
        cue(116, () => { say(w.x / ONE, w.y / ONE - 48, 'Oops.', c.light, 56); play('meow', 0.9); });
      },
      // All three of her take a turn. Nobody sees who did it, and then the fire goes up
      fox(w, l, f, cue, d, x, y, c) {
        const home = [w.x / ONE, w.y / ONE], turns = [[12, -1, 0, ID.heavyside], [28, 1, 1, ID.heavy], [44, -1, 2, ID.heavyside]];
        const turn = turns.find(([from]) => f >= from && f < from + 13);
        if (turn) { const [from, side, mask, move] = turn, u = part(f, from, from + 13); w.x = Math.round((x + side * d * (46 - 80 * out(u))) * ONE); w.y = l.y; w.ground = 1; w.face = -side * d; w.mask = mask; w.move = move; w.time = 6 + f - from; } else if (f >= 8 && f < 66) w.hidden = 1;
        else if (f >= 66) { w.mask = 0; w.face = f < 104 ? -d : d; w.show = f < 104 ? 'idle' : 'win'; }
        cue(8, () => { burst(...home, 24, [c.magic, c.hot], { speed: 3, life: 26, grav: -0.04 }); play('smoke', 0.8, 1.3); });
        for (const [from, side, mask] of turns) cue(from + 5, () => { const tint = [c.magic, '#e02c48', '#d8f4ff'][mask]; line(x, y - 16, side * 0.4, 190, 12, tint, 9); line(x, y - 16, side * 0.4, 170, 9, '#ffffff', 3); ring(x, y - 16, 5, 50, 13, tint, 1, 3); jolt(5); play('cut-heavy', 0.9, 1 + mask * 0.1); });
        if (f >= 60 && f < 132) drawn.push(() => { for (const k of [0, 1, 2]) { const u = part(f, 60, 90), a = f * 0.12 + (k * TAU) / 3, r = 46 * (1 - u * 0.8); if (f < 92) T.foxArt.face(k ? k : 1 + (f >> 3) % 2, x + Math.cos(a) * r, y - 26 + Math.sin(a) * r * 0.5, 0, 1); } });
        cue(92, () => { flash(x, y - 20, 200, c.magic, 20); for (const [r, q] of [[110, c.hot], [80, '#e02c48'], [50, c.magic]]) ring(x, y - 20, 6, r, 22, q, 1, 4); burst(x, y - 8, 90, [c.magic, c.hot, c.light, '#e02c48'], { speed: 8, angle: -Math.PI / 2, spread: 1.8, life: 46, grav: -0.02, size: 4 }); jolt(18); punch(0.07); play('boom-big', 1); play('burn', 1, 0.8); });
        if (f >= 92 && f < 130) { go(l, 0, -100 * arc(part(f, 92, 130)) - 1); l.show = 'launched'; }
        cue(130, () => { dust(x, y, 20); jolt(5); play('land', 1, 0.8); });
        cue(112, () => { say(w.x / ONE, w.y / ONE - 48, "Wasn't me.", c.light, 60); play('pop', 0.6, 1.4); });
      },
      // He bows. Then the whole mail comes at once, and the last letter is a quill the size of a tree
      crow(w, l, f, cue, d, x, y, c) {
        w.face = d; w.show = 'win'; if (f > 30 && f < 92) act(w, 'notice', 20 + (f - 30) * 0.6);
        if (f > 34 && f < 88) drawn.push(() => { for (let k = 0; k < 16; k++) { const u = part(f, 34 + k * 2, 56 + k * 2); if (u > 0 && u < 1) { const a = k * 2.4; T.crowArt.letter(x + Math.cos(a) * 150 * (1 - u), y - 14 - 170 * (1 - u) * Math.abs(Math.sin(a) * 0.5 + 0.6), a + f * 0.3, 1.1, now ? now.players.findIndex((p) => p.x === w.x && p.kind === w.kind) : 0); } } });
        if (f < 92) for (let k = 0; k < 4; k++) drawn.push(() => T.crowArt.bird(x + Math.cos(f * 0.06 + k * 1.6) * 74, y - 96 + Math.sin(f * 0.1 + k) * 12, Math.sin(f * 0.06 + k * 1.6) > 0 ? -1 : 1, f + k * 5, 1.2));
        for (let k = 0; k < 6; k++) cue(56 + k * 5, () => { play('bap', 0.7, 1.1 + k * 0.08); jolt(2); burst(x, y - 16, 8, ['#f2eada', '#ffffff', '#e8485a'], { speed: 3.4, life: 30, grav: 0.08, glow: 0, size: 3 }); });
        const fall = part(f, 92, 100) ** 2, gone = 1 - part(f, 140, 160);
        if (f >= 92 && gone > 0) drawn.push(() => T.crowArt.pen(x, y - 330 * (1 - fall), 1.6, c, gone));
        if (f >= 86 && f < 100) drawn.push(() => ring(x, y, 40, 8, 6, '#e8485a', 0.2, 2));
        cue(4, () => play('feathers', 0.8, 0.8)); cue(86, () => play('bell', 0.9, 0.7));
        cue(100, () => { flash(x, y - 24, 210, c.magic, 20); ring(x, y, 6, 150, 24, c.hot, 0.24, 5); crater(x, y, c, 1); burst(x, y - 8, 80, ['#f2eada', '#ffffff', '#b8ac98', '#e8485a'], { speed: 8, angle: -Math.PI / 2, spread: 2.4, life: 54, grav: 0.12, glow: 0, size: 3 }); jolt(20); punch(0.08); play('crater-big', 1); play('spike', 1, 0.7); });
        if (f >= 100 && f < 144) { go(l, d * 46 * part(f, 100, 128), -60 * arc(part(f, 100, 128)) - 1); l.show = 'launched'; } else if (f >= 128) go(l, d * 46, 0);
        cue(128, () => { dust(x + d * 46, y, 16); jolt(4); play('land', 1, 0.8); });
        cue(134, () => { say(w.x / ONE, w.y / ONE - 54, 'Delivered.', '#f2eada', 60); play('card', 0.8, 0.9); });
      },
    };

    // Once per step, before anything else looks at the fighters. Gives back the fight with the actors in it, or null when there's no show.
    function step(s) {
      const scene = sceneOf(s);
      if (!scene) { if (key) clear(); return null; }
      const [name, t] = scene, id = [name, s.round, s.players.map((p) => p.kind)].join();
      if (id !== key || t < last - 60) { clear(); key = id; last = t - 1; if (name === 'intro') meet(s); }
      if (t > last + 12) last = t - 1; // someone who watches came in late
      const from = last, cue = (n, does, start = 0) => { if (from < n + start && t >= n + start) does(); };
      last = Math.max(last, t); // online, the fight sometimes goes back a few steps
      drawn = []; dark = 0; cam = null;
      const cast = { ...s, players: s.players.map((p) => ({ ...p, prev: 0 })) }, [a, b] = cast.players;
      if (name === 'intro') {
        cast.players.forEach((p, i) => {
          const c = T.lookOf(s, i), x = p.x / ONE, y = p.y / ONE, d = p.face;
          if (t < IN_BY) { if (ARRIVE[p.kind]) ARRIVE[p.kind](p, t, cue, d, x, y, c); else { go(p, -d * 200 * (1 - part(t, 0, 60)), 0); p.vx = d * ONE * 3; p.show = 'run'; } }
        });
        const n = t < SPEAK[0] ? -1 : t < SPEAK[1] ? 0 : 1;
        if (n < 0) { cam = { x: (a.x + b.x) / 2 / ONE, y: Math.min(s.players[0].y, s.players[1].y) / ONE - 50, z: 1.12 }; } else {
          const i = order[n], p = cast.players[i], q = cast.players[1 - i], u = t - SPEAK[n], x = p.x / ONE, y = p.y / ONE, d = p.face, jumps = n === 0 && hunts(p.kind, q.kind) && LUNGE[p.kind];
          cue(SPEAK[n] + 4, () => { play(...(VOICE[p.kind] || ['menu-move', 0.6])); ring(x, y - 16, 6, 44, 18, T.lookOf(s, i).hot, 1, 2); });
          if (u < (jumps ? JUMP - 4 : 84)) p.show = 'win';
          cam = { x: x + d * 22, y: y - 34, z: 1.9 };
          if (jumps && u >= JUMP) {
            const w = (u - JUMP) / REACH, far = Math.abs(q.x - p.x) / ONE, fx = q.x / ONE, fy = q.y / ONE;
            cam = { x: (x + fx) / 2, y: y - 40, z: 1.5 };
            if (w < 1) LUNGE[p.kind](p, w, (at, does) => cue(at, does, SPEAK[n] + JUMP), d, far, fx, fy, T.lookOf(s, i));
            cue(SPEAK[n] + JUMP + 14, () => { say(fx, fy - FIGHTERS[q.kind].h - 12, '!', '#ffffff', 80); play('jump', 0.8); });
            const back = part(w, 0.35, 0.8); if (back > 0 && back < 1) { go(q, -q.face * 8 * arc(back), -16 * arc(back)); q.show = 'hurt'; }
          }
          if (n === 1 && u > TALK - 6) cam = null;
        }
      } else {
        const i = s.winner, k = part(t, 0, 10), falls = i < 0 ? null : cast.players[1 - i];
        if (t < THEN) { if (falls) cam = { x: falls.x / ONE, y: falls.y / ONE - 20, z: 1 + 0.4 * k * (1 - part(t, 44, THEN)) }; } else if (name === 'end') {
          const w = cast.players[i], l = falls, x = l.x / ONE, y = l.y / ONE, d = l.x === w.x ? w.face : l.x > w.x ? 1 : -1, c = T.lookOf(s, i), f = t - THEN;
          T.look = c;
          if (!w.stun) { w.move = 0; w.lag = 0; w.block = 0; }
          const at = [w.x / ONE, w.y / ONE];
          fell = s.boss && i === 0 && T.boss ? T.boss.fall(s, w, l, f, (n, does) => cue(n, does, THEN), d, x, y, c, drawn, (p, k, q, ...more) => (ARRIVE[p.kind] ? ARRIVE[p.kind](p, k, q, ...more) : 0)) : null;
          if (fell) { cam = fell.cam; dark = fell.dark; night = fell.night; } else if (FINISH[w.kind]) FINISH[w.kind](w, l, f, (n, does) => cue(n, does, THEN), d, x, y, c); else w.show = 'win';
          const near = Math.abs(x - at[0]) + 130, z = clamp(564 / near, 1.12, 1.6);
          if (!fell) cam = t < CALL ? { x: (x + at[0]) / 2, y: (y + at[1]) / 2 - 46, z } : { x: w.x / ONE, y: w.y / ONE - 34, z: 1.8 };
          if (dark && !fell) night = c.night;
        }
        words = [];
      }
      before = now || cast; now = cast;
      return cast;
    }
    // Who starts, and with which words
    function meet(s) {
      if (s.boss) { order = [1, 0]; words = BOSS_LINES[s.boss.id]; return; }
      const [a, b] = s.players.map((p) => p.kind), first = LINES[`${a} ${b}`], list = first || LINES[`${b} ${a}`] || [['...', '...']];
      order = first || !LINES[`${b} ${a}`] ? [0, 1] : [1, 0];
      words = list[(s.seed >> 9) % list.length];
    }

    // ---- What's on the screen on top of it all. o: the big canvas, W and H: its size, look: both fighters' colors ----
    function strip(o, y, h, slant, W, color) { o.fillStyle = color; o.beginPath(); o.moveTo(0, y + slant); o.lineTo(W, y - slant); o.lineTo(W, y - slant + h); o.lineTo(0, y + slant + h); o.fill(); }
    // Rays from whoever just went down, behind the fighters
    function rays(o, s, at, Z) {
      const scene = sceneOf(s);
      if (!scene || scene[0] === 'intro' || scene[1] > 40 || s.winner < 0) return;
      const t = scene[1], c = T.lookOf(s, s.winner), [x, y] = at[1 - s.winner], a = 1 - part(t, 16, 40);
      o.globalAlpha = 0.72 * a; o.fillStyle = c.night; o.fillRect(-400, -800, 4000, 3000);
      for (let k = 0; k < 14; k++) { const q = (k * TAU) / 14 + t * 0.012, w = 0.1 + 0.05 * (k % 3); o.globalAlpha = (k % 2 ? 0.5 : 0.8) * a; o.fillStyle = k % 2 ? c.base : c.magic; o.beginPath(); o.moveTo(x * Z, (y - 16) * Z); o.lineTo(x * Z + Math.cos(q - w) * 3200, (y - 16) * Z + Math.sin(q - w) * 3200); o.lineTo(x * Z + Math.cos(q + w) * 3200, (y - 16) * Z + Math.sin(q + w) * 3200); o.fill(); }
      o.globalAlpha = 1;
    }
    // A line that always fits
    function fit(o, line_, size, W) { o.font = `${Math.round(size * 1.3)}px "Jersey 10", "Pixelify Sans", monospace`; const wide = o.measureText(line_.toUpperCase()).width; return wide > W ? (size * W) / wide : size; }
    function screen(o, s, W, H, text, skip) {
      const scene = sceneOf(s);
      if (!scene) return;
      const [name, t] = scene, colors = [0, 1].map((i) => T.lookOf(s, i)), kinds = s.players.map((p) => p.kind), called = kinds.map((k) => FIGHTERS[k].name), INK = '#0e0f0a';
      if (name === 'intro') {
        const k = out(part(t, 0, 14)) * (1 - part(t, INTRO - 14, INTRO)), low = 216 * k, high = 84 * k;
        strip(o, high - 400, 400, -14, W, INK); strip(o, H - low, 500, 14, W, INK);
        const pair = hunts(kinds[0], kinds[1]) ? 0 : hunts(kinds[1], kinds[0]) ? 1 : -1, tag = (i) => (pair < 0 ? '' : pair === i ? 'Predator' : 'Prey'), mark = (i) => (pair === i ? '#ff6a4a' : '#a8f08a');
        if (t < SPEAK[0]) {
          for (const i of [0, 1]) {
            const u = 1 - out(part(t, 6 + i * 8, 22 + i * 8)), x = i ? W - 70 + u * 1100 : 70 - u * 1100, side = i ? 'right' : 'left';
            text(called[i], x, H - 52, 104, colors[i].light, side); if (tag(i)) text(tag(i), x, H - 156, 46, mark(i), side);
          }
          if (t > 26) text('VS', W / 2, H - 52, 104 + 90 * (1 - out(part(t, 26, 34))), '#ffd27a');
        } else {
          const n = t < SPEAK[1] ? 0 : 1, i = order[n], u = t - SPEAK[n], all = words[n] || '', side = i ? 'right' : 'left', x = i ? W - 70 : 70, size = fit(o, all, 84, W - 160);
          if (t < INTRO - 10) text(called[i] + (tag(i) ? `, ${tag(i).toLowerCase()}` : ''), x, H - 142, 50, tag(i) ? mark(i) : colors[i].light, side);
          if (t < INTRO - 10) { // typed from the left, also on the right side
            o.font = `${Math.round(size * 1.3)}px "Jersey 10", "Pixelify Sans", monospace`;
            text(all.slice(0, Math.max(0, Math.floor(u * 1.4))), i ? x - o.measureText(all.toUpperCase()).width : x, H - 50, size, '#ffffff', 'left');
          }
        }
        if (skip && t > 20 && t < INTRO - 10) text(s.skip[0] || s.skip[1] ? 'Waiting for both to skip' : `${skip} to skip`, W - 40, 52, 34, '#b8b49a', 'right');
        return;
      }
      if (s.phase === 3) return;
      const mid = W / 2, y = Math.round(H * 0.46), c = s.winner < 0 ? '#ffd27a' : colors[s.winner].hot;
      if (t < 58) {
        const slam = 1 + 1.8 * (1 - part(t, 0, 8)) ** 2, fade = 1 - part(t, 48, 58); o.globalAlpha = fade;
        text('K.O.', mid, y + 90, 330 * slam, t % 6 < 3 && t < 24 ? '#ffffff' : c); if (s.winner < 0) text('Both of you!', mid, y + 190, 80, '#ffffff'); o.globalAlpha = 1;
        return;
      }
      if (name === 'ko') { text(s.winner < 0 ? 'Double knockout' : called[s.winner] + ' wins the round', mid, y, 120, '#ffd27a'); return; }
      if (fell) { if (fell.going) text(fell.going, mid, H - 120, 80, '#d9b8ff'); if (fell.named) text(fell.named, mid, Math.round(H * 0.24), 150, '#ffd27a'); return; }
      const w = s.winner, ate = hunts(kinds[w], kinds[1 - w]), bit = hunts(kinds[1 - w], kinds[w]);
      if (t > THEN + 4 && t < CALL) { const k = out(part(t, THEN + 4, THEN + 16)) * (1 - part(t, CALL - 10, CALL)); o.globalAlpha = k; text(TITLE[kinds[w]] || '', mid, H - 150, 90, c); o.globalAlpha = 1; }
      if (t >= CALL) {
        const k = 1 + 0.8 * (1 - part(t, CALL, CALL + 8)) ** 2;
        text(called[w] + ' wins!', mid, Math.round(H * 0.26), 170 * k, '#ffd27a'); if (ate || bit) text(ate ? 'Dinner is served' : 'The prey bites back', mid, Math.round(H * 0.26) + 90, 64, '#ffffff');
      }
    }
    return {
      step, clear, rays, screen,
      get now() { return now; }, get before() { return before; }, get cam() { return cam; }, get dark() { return dark; }, get night() { return night; },
      front() { for (const does of drawn) does(); },
      // The bars of the fight step aside for the intro and the finisher
      quiet(s) { const q = sceneOf(s); return !!q && (q[0] === 'intro' || (q[0] === 'end' && q[1] >= THEN)); },
    };
  }
  root.Showtime = { create, LINES, HUNTS };
})(self);
