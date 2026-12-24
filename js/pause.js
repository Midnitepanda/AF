// The pause menu: the same slanted buttons as the main menu, and a page with everything about the fight next to them.
// The pause itself is part of the fight (Sim.PAUSE in js/sim.js), so online it stops both computers at the same step.
(function (root) {
  'use strict';
  const { IN } = root.Sim, $ = (id) => document.getElementById(id);
  const HINTS = {
    on: 'Go back to the fight.', wait: 'Whoever paused goes on. You can look around until then.',
    practice: 'Fighters, skins, what the dummy does, and cards to try. YES to change them.',
    watch: 'See every move of a fighter, one by one.',
    moves: 'Left and right change the page. YES, then up and down to scroll.', cards: 'What both of you have, and every card there is. YES, then up and down to scroll.', options: 'Music, sounds, keys, controllers, screen shake, light and full screen. YES to change them.',
    again: 'Start over from the beginning.', out: 'Leave this fight and go back to the main menu.', back: 'Stop watching and go back to the room.',
    reading: 'Up and down scroll. NO goes back.', choosing: 'YES presses a button. NO goes back.',
  };

  // game: go(name) for the buttons that do something, page(name) just before a page is shown, answers() for the names of the keys for yes and no, watching() for a fight between two others, and the cursor from js/pad.js.
  // Pages with buttons get the cursor, the others scroll.
  function create(game) {
    let open = false, boss = true, reading = false; // reading: the keys are for the page, not for the list next to it
    const { cursor } = game, WAY = { [IN.JUMP]: 'up', [IN.DOWN]: 'down', [IN.LEFT]: 'left', [IN.RIGHT]: 'right' };
    const choosing = () => reading && ['practice', 'options'].includes(list.now.dataset.do);
    const box = $('pausePage'), pages = [...box.querySelectorAll('[data-page]')], tabs = [...document.querySelectorAll('#moveTabs button')];
    const list = root.Menu.list($('pauseList'), (b) => {
      const name = b.dataset.do, page = pages.find((q) => q.dataset.page === name);
      pages.forEach((q) => { q.hidden = q !== page; });
      box.hidden = !page; box.scrollTop = 0;
      read(false);
      if (page && open) game.page(name);
    });
    function read(on) {
      const was = reading;
      reading = on && !box.hidden; box.classList.toggle('reading', reading);
      if (choosing()) cursor.open(box); else if (was) cursor.close();
      hint();
    }
    function hint() {
      const name = list.now.dataset.do;
      const [yes, no] = game.answers(), text = reading ? HINTS[choosing() ? 'choosing' : 'reading'] : HINTS[name === 'on' && !boss ? 'wait' : name === 'out' && game.watching() ? 'back' : name];
      $('pauseHint').textContent = text.replace('YES', yes).replace('NO', no);
    }
    function tab(n) {
      const to = tabs[(n + tabs.length) % tabs.length];
      tabs.forEach((b) => { b.setAttribute('aria-pressed', b === to); $(b.dataset.tab).hidden = b !== to; });
      box.scrollTop = 0;
    }
    const turn = (d) => { if (list.now.dataset.do === 'moves') tab(tabs.findIndex((b) => b.getAttribute('aria-pressed') === 'true') + d); };
    tabs.forEach((b, n) => b.addEventListener('click', () => { tab(n); b.blur(); }));
    tab(0);
    $('pauseList').addEventListener('click', (e) => {
      const b = e.target.closest('button'), name = b && b.dataset.do;
      if (!b) return;
      if (['on', 'watch', 'again', 'out'].includes(name)) { if (name !== 'on' || boss) { b.blur(); game.go(name); } } else if (e.detail === 0) read(!reading); // 0: pressed with a key
    });
    return {
      get open() { return open; }, hint,
      // title: who paused. mine: this player may go on.
      show(title, mine) {
        open = true; boss = mine;
        $('pauseWho').textContent = title; $('pauseList').querySelector('[data-do=on]').firstChild.data = mine ? 'Continue' : 'Waiting';
        $('pause').hidden = false; list.first();
      },
      hide() { open = false; read(false); $('pause').hidden = true; },
      // One step back: out of the page, or back to the fight
      back() { if (reading) read(false); else if (boss) game.go('on'); },
      // One of the pausing player's buttons, or Enter
      key(bit) {
        if (bit === IN.UP) bit = IN.JUMP;
        if (choosing()) {
          if (WAY[bit]) cursor.move(WAY[bit]); else if (bit === IN.LIGHT) cursor.press(); else if (bit === IN.HEAVY) read(false);
        } else if (reading && (bit === IN.JUMP || bit === IN.DOWN)) box.scrollBy({ top: bit === IN.DOWN ? 110 : -110 });
        else if (bit === IN.JUMP) list.move(-1); else if (bit === IN.DOWN) list.move(1);
        else if (bit === IN.LEFT) turn(-1); else if (bit === IN.RIGHT) turn(1);
        else if (bit === IN.LIGHT || bit === IN.HEAVY) list.press();
      },
    };
  }
  root.Pause = { create };
})(self);
