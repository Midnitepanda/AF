// The looks of each fighter. The first one is how they were drawn; the others only change colors, never the fight.
//
// look: the colors of their magic and of everything they leave in the arena. base, light and dark are the main ones.
// swap: old color: new color, for the body parts in rigs.js. 'head #cdd6f2' changes that color only on the head.
// To add a skin, add an entry at the end of a fighter's list. The menu, the shop, the locker, both ways to play and online all use these lists.
// id: how it is saved, so never change it. price: what it costs in the shop. boss: how to win it, for skins that aren't sold.
// Without a price or a boss it belongs to everyone. fx: what floats around whoever wears it, see motes.
(function (root) {
  'use strict';
  const SKINS = {
    victor: [
      { id: 'shadow', name: 'Shadow ninja', look: { base: '#7a32d0', light: '#b678ff', dark: '#431a80', magic: '#a24bff', hot: '#f0c8ff', night: '#1a0636' } },
      {
        id: 'red-panda', name: 'Red panda', look: { base: '#c4501a', light: '#ff9a4a', dark: '#5e1f10', magic: '#ff7a2a', hot: '#ffe6b0', night: '#2a0e04' },
        swap: {
          '#12132a': '#1a0c0e', '#22264a': '#35171a', '#3a4070': '#5a2a22', '#5c66a0': '#8a4632', // dark fur
          '#8a93c4': '#a23e16', '#cdd6f2': '#dc6a26', '#ffffff': '#ffa657', // the rest of the fur
          'head #8a93c4': '#d8a878', 'head #cdd6f2': '#f6e0c0', 'head #ffffff': '#fffaf0',
          '#431a80': '#173a2a', '#7a32d0': '#2c6e48', '#b678ff': '#74c47e', '#ecd6ff': '#ffe9b0', // cloth and eyes
        },
      },
    ],
    evenfall: [
      { id: 'night', name: 'Night owl', look: { base: '#2c62d8', light: '#7cb8ff', dark: '#162e78', magic: '#3f8cff', hot: '#d8f2ff', night: '#040a2c' } },
      {
        id: 'snowy', name: 'Snowy owl', look: { base: '#1f8a96', light: '#8ff0ea', dark: '#0d4650', magic: '#38d4d0', hot: '#eaffff', night: '#04222a' },
        swap: {
          '#3a1f40': '#55637f', '#6e3c4a': '#8c9dbb', '#a4654e': '#cbd8ea', '#dba066': '#ffffff', '#d6b898': '#b4c2d8', '#fff0d4': '#ffffff', // feathers
          '#162e78': '#0d4650', '#2c62d8': '#1f8a96', '#7cb8ff': '#8ff0ea', '#a8f0ff': '#ffe9a8', // robe
          '#3f8cff': '#38d4d0', '#d8f2ff': '#eaffff', '#ffb63d': '#6a7690',
        },
      },
    ],
    defeater: [
      { id: 'jade', name: 'Jade beetle', look: { base: '#0f6b58', light: '#2fb58c', dark: '#052a26', magic: '#22e08c', hot: '#e2ffb8', night: '#04201c' } },
      {
        id: 'golden', name: 'Golden scarab', look: { base: '#a86c10', light: '#ffce4a', dark: '#43270a', magic: '#ffb41e', hot: '#fff4c0', night: '#241602' },
        swap: {
          '#052a26': '#3a2008', '#0a463c': '#74450e', '#0f6b58': '#b87a16', '#2fb58c': '#ffcf48', // shell
          '#c98a34': '#1f5f9a', '#ffd878': '#6cc0f0', '#17262e': '#251a30', '#2e4650': '#4a3658', '#ffe14a': '#8ff0ff', // horn, claws, belly
          '#6fd8a8': '#ffdc80', '#c8f8dc': '#fff4c8', '#4fb890': '#e6b44a',
        },
      },
    ],
    narendra: [
      { id: 'royal', name: 'Royal red', look: { base: '#ab2744', light: '#f0585c', dark: '#4a1030', magic: '#ff4a3a', hot: '#ffe09a', night: '#2c0614' } },
      {
        id: 'widow', name: 'Black widow', look: { base: '#5a1a2c', light: '#ff5468', dark: '#16101e', magic: '#ff2448', hot: '#ffd4da', night: '#14020a' },
        swap: {
          '#2c0c2a': '#07070d', '#6a1638': '#191922', '#ab2744': '#2e2e40', '#f0585c': '#62627e', // body
          '#ffcf6a': '#ff2a40', '#b87838': '#8e1626', '#6e3a28': '#2a2430', '#fff27a': '#ff5a5a', '#ffd23a': '#ffb0b0', // marks, ballista, eyes
        },
      },
    ],
    wiggles: [
      { id: 'good', name: 'Good knight', look: { base: '#c98a20', light: '#ffd76a', dark: '#5a2c12', magic: '#ffb52e', hot: '#fff4cc', night: '#1a1230' } },
      {
        id: 'black', name: 'Black knight', look: { base: '#a01c34', light: '#ff8a80', dark: '#3a0a1a', magic: '#ff3c4a', hot: '#ffe0d8', night: '#18060e' },
        swap: {
          '#38425e': '#15131d', '#6d7ea2': '#2c2838', '#aebfdb': '#4c4660', '#f0f6ff': '#8a84a4', // armor
          '#182458': '#240a14', '#2c48ac': '#5a1626', '#a8691a': '#5c6478', '#ffca48': '#b8c4d8', '#fff0b0': '#ffffff', // cape and trim
          'head #ffca48': '#ff5a4a', 'sword #6d7ea2': '#7a8094', 'sword #f0f6ff': '#dfe4f0', 'bite #6d7ea2': '#7a8094', 'bite #f0f6ff': '#dfe4f0',
        },
      },
    ],
    bogwick: [
      { id: 'fire', name: 'Fire dart', look: { base: '#d8561a', light: '#ff9c3c', dark: '#4a1a10', magic: '#38c8f0', hot: '#d8fbff', night: '#0c1830' } },
      {
        id: 'blue', name: 'Blue poison', look: { base: '#2468d8', light: '#7cc0ff', dark: '#101c48', magic: '#c050ff', hot: '#f4dcff', night: '#160c30' },
        swap: {
          '#8f2f14': '#123078', '#ea6420': '#2468d8', '#ff9c3c': '#58a8ff', '#ffd592': '#c4e8ff', '#ffb25c': '#8cc4f4', // body
          '#14204c': '#15131f', '#294a9e': '#2f2b42', '#5f8ce6': '#5b5678', '#a9c8ff': '#a49cc4', // legs and arms
          '#17321f': '#3c1420', '#2d6636': '#8a2a30', '#5ea348': '#d8583a', '#b9e070': '#ffb45a', '#e8432a': '#ffca48', '#ff9c80': '#fff0b0', // autumn leaves
          '#1f86c8': '#7a2cd0', '#5ce8ff': '#c878ff', '#e4fdff': '#fbeaff', // the water
        },
      },
    ],
    tribbles: [
      { id: 'dream', name: 'Dream gray', look: { base: '#b83a86', light: '#ff9ad2', dark: '#3c1440', magic: '#ff5cb8', hot: '#ffe4f4', night: '#1c0a28' } },
      {
        id: 'midnight', name: 'Midnight', look: { base: '#1f8a68', light: '#8affc8', dark: '#0c2c2c', magic: '#2ee8a0', hot: '#e0fff0', night: '#04181a' },
        swap: {
          '#20212c': '#0c0b14', '#3a3c4a': '#1c1a28', '#595d6e': '#322e46', '#8a90a4': '#5a5478', // fur
          '#5a1c5c': '#0c3a3a', '#a0347c': '#167058', '#e060a8': '#34b48a', '#ffb8dc': '#a8ffd4', // nightcap
          '#2c4420': '#4a2408', '#56783a': '#9a5a14', '#8cb052': '#dc9c30', '#c4dc84': '#ffdc84', // cushion
          '#ff5cb8': '#2ee8a0', '#ffe4f4': '#e0fff0', '#ffb02e': '#b0ff5a', '#fff0a8': '#f4ffd0',
        },
      },
    ],
    fox: [
      { id: 'foxfire', name: 'Foxfire', look: { base: '#148f98', light: '#7af8e8', dark: '#0c3a4c', magic: '#28e8d4', hot: '#e0fffa', night: '#06202c' } },
      {
        id: 'silver', name: 'Silver fox', look: { base: '#b02c5c', light: '#ff9ac0', dark: '#4a1030', magic: '#ff4a88', hot: '#ffe4ee', night: '#24061a' },
        swap: {
          '#7a2412': '#3c4258', '#d4521c': '#8088a4', '#ff8a34': '#b8c2d8', '#ffbe6e': '#e4eaf6', '#c8a894': '#a8b0c4', '#fbeedd': '#ffffff', // fur
          '#1a1640': '#2a0c1c', '#2f2c78': '#5c1a38', '#5552b8': '#98385c', // cloth
          '#0f8f98': '#b01c5c', '#3ff0dc': '#ff5c98', '#e0fffa': '#ffe4ee', // fire
        },
      },
    ],
    crow: [
      { id: 'bad-news', name: 'Bad news', look: { base: '#5a6484', light: '#d0d6e6', dark: '#1a2034', magic: '#c4d2ff', hot: '#ffffff', night: '#0a0c16' } },
      {
        id: 'white-raven', name: 'White raven', look: { base: '#a87a28', light: '#ffe08a', dark: '#3a2410', magic: '#ffc84a', hot: '#fff8dc', night: '#1a1006' },
        swap: {
          '#0e1220': '#6a7088', '#20283e': '#b4bccc', '#3c4866': '#eef0f8', '#7484a8': '#ffffff', // feathers and coat
          '#4a0c1c': '#1c2a4c', '#a01c30': '#34569c', '#e8485a': '#6c9cf0', // seals and trim
        },
      },
    ],
    hollow: [{ name: 'The Hollow King', look: { base: '#5a2cc0', light: '#b98aff', dark: '#1c1038', magic: '#7a3cf0', hot: '#efe2ff', night: '#0a0618' } }],
  };
  const has = (kind, n) => Object.hasOwn(SKINS, kind) && Number.isInteger(n) && n >= 0 && n < SKINS[kind].length;
  const look = (kind, n) => SKINS[kind][has(kind, n) ? n : 0].look;
  // Someone who was taken over: what's left of a color once the magic is drained out of it.
  function haunt(hex) {
    if (['#3a2c44', '#5c4668', '#d9b8ff'].includes(hex)) return hex; // the mark: antlers and eyes, see rigs.js
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), l = (c[0] * 3 + c[1] * 6 + c[2]) / 2550, to = [22 + 208 * l, 12 + 200 * l, 44 + 211 * l];
    return '#' + c.map((v, i) => Math.round(v * 0.34 + to[i] * 0.66).toString(16).padStart(2, '0')).join('');
  }
  // The color a body part has in this skin.
  function color(kind, n, part, hex) {
    if (has(kind, n) && SKINS[kind][n].haunts) return haunt(hex);
    const swap = has(kind, n) && SKINS[kind][n].swap;
    return swap ? swap[`${part} ${hex}`] || swap[hex] || hex : hex;
  }

  // ---- The skins in the shop, and the ones bosses drop ----
  // The colors of each fighter in groups, so a new skin only names its new colors.
  const PARTS = {
    victor: { fur: '#12132a #22264a #3a4070 #5c66a0', coat: '#8a93c4 #cdd6f2 #ffffff', cloth: '#431a80 #7a32d0 #b678ff #ecd6ff' },
    evenfall: { wings: '#3a1f40 #6e3c4a #a4654e #dba066', chest: '#d6b898 #fff0d4', robe: '#162e78 #2c62d8 #7cb8ff #a8f0ff', magic: '#3f8cff #d8f2ff', beak: '#ffb63d' },
    defeater: { shell: '#052a26 #0a463c #0f6b58 #2fb58c', horn: '#c98a34 #ffd878', claws: '#17262e #2e4650', belly: '#4fb890 #6fd8a8 #c8f8dc', eyes: '#ffe14a' },
    narendra: { body: '#2c0c2a #6a1638 #ab2744 #f0585c', gold: '#6e3a28 #b87838 #ffcf6a', eyes: '#ffd23a #fff27a' },
    wiggles: { armor: '#38425e #6d7ea2 #aebfdb #f0f6ff', cape: '#182458 #2c48ac', trim: '#a8691a #ffca48 #fff0b0', plume: '#7a1530 #cf2c3e' },
    bogwick: { body: '#8f2f14 #ea6420 #ff9c3c #ffd592 #ffb25c', legs: '#14204c #294a9e #5f8ce6 #a9c8ff', leaves: '#17321f #2d6636 #5ea348 #b9e070', cap: '#e8432a #ff9c80', water: '#1f86c8 #5ce8ff #e4fdff' },
    tribbles: { fur: '#20212c #3a3c4a #595d6e #8a90a4', hat: '#5a1c5c #a0347c #e060a8 #ffb8dc', cushion: '#2c4420 #56783a #8cb052 #c4dc84', magic: '#ff5cb8 #ffe4f4', eyes: '#ffb02e #fff0a8' },
    fox: { fur: '#7a2412 #d4521c #ff8a34 #ffbe6e #c8a894 #fbeedd', cloth: '#1a1640 #2f2c78 #5552b8', fire: '#0f8f98 #3ff0dc #e0fffa' },
    crow: { feathers: '#0e1220 #20283e #3c4866 #7484a8', trim: '#4a0c1c #a01c30 #e8485a' },
  };
  // look: base light dark magic hot night, in that order.
  function add(kind, id, name, look, dye, more) {
    const [base, light, dark, magic, hot, night] = look.split(' '), swap = {};
    for (const [part, colors] of Object.entries(dye)) { const to = colors.split(' '); PARTS[kind][part].split(' ').forEach((hex, n) => { swap[hex] = to[n]; }); }
    SKINS[kind].push({ id, name, look: { base, light, dark, magic, hot, night }, swap, ...more });
  }
  add('victor', 'blossom', 'Cherry blossom', '#d84a86 #ffa6cc #6a1c44 #ff6aa8 #ffe6f0 #2c0a1c', { cloth: '#8a2452 #e0508c #ff9cc4 #fff0f6', fur: '#2a1420 #4a2438 #704058 #a06a84', coat: '#d8a8bc #f8dce6 #ffffff' }, { price: 100 });
  add('victor', 'frost', 'Frost ninja', '#2a86c0 #9ae4ff #12406a #4ac8ff #f0fcff #04182c', { fur: '#16304a #2a5478 #4684a8 #78b8d4', coat: '#9cc8e0 #dcf4ff #ffffff', cloth: '#e0ecf4 #ffffff #ffffff #8ff0ff' }, { price: 250 });
  add('victor', 'phantom', 'Phantom flame', '#1a7a8a #5cffe8 #0a2c3c #1ee8d0 #e0fffa #021418', { fur: '#05060c #0c1018 #182230 #2a4050', coat: '#1a3440 #2c5a64 #58a8a8', cloth: '#0a5a60 #18c8b8 #7cfff0 #ffffff' }, { price: 800, fx: { shape: 'flame', colors: ['#1ee8d0', '#5cffe8', '#e0fffa'] } });
  add('evenfall', 'barn', 'Barn owl', '#a86a24 #ffd08a #4e2c10 #ffa83e #fff0d0 #201004', { wings: '#5a3a1c #96682e #cc9a4e #f0cc88', chest: '#e8d8c0 #ffffff', robe: '#3c2412 #7a4c22 #b88040 #ffe0a0', magic: '#ffa83e #fff0d0' }, { price: 100 });
  add('evenfall', 'sunset', 'Sunset owl', '#d8486a #ffa878 #6a1c50 #ff6a5a #ffe8c8 #2a0820', { wings: '#4a1850 #8a2c68 #d0506c #ff9a6a', chest: '#ffb890 #ffe8c8', robe: '#5a1c5c #b83878 #ff8a6a #fff0a0', magic: '#ff6a5a #ffe8c8' }, { price: 250 });
  add('evenfall', 'storm', 'Stormcaller', '#4a5a86 #ffe85a #1a2038 #ffd81e #fffbd0 #080c1c', { wings: '#10131f #22283c #3a4460 #60709a', chest: '#8490b0 #c8d2ea', robe: '#14182c #2a3358 #ffd81e #fffbd0', magic: '#ffd81e #fffbd0', beak: '#ffe85a' }, { price: 800, fx: { shape: 'bolt', colors: ['#ffd81e', '#fff27a', '#ffffff'] } });
  add('defeater', 'ladybug', 'Ladybug', '#c42a24 #ff7a5a #3a0c10 #ff4a30 #ffe8d0 #200406', { shell: '#3a080c #84161a #cc2c26 #ff6a4a', horn: '#1a1a24 #4a4a5c', claws: '#0c0c14 #262630', belly: '#4a4654 #6e6a7c #b0acbe', eyes: '#ffffff' }, { price: 100 });
  add('defeater', 'deep-sea', 'Deep sea', '#1c4aa8 #5cc8f0 #0a1a4a #2aa8ff #dcf8ff #040c28', { shell: '#0a1440 #14307a #1e56b8 #48b4ec', horn: '#c8486a #ff9aa8', claws: '#101c3c #28407a', belly: '#4a98c0 #7accdc #d0f8f8', eyes: '#ffb0c0' }, { price: 250 });
  add('defeater', 'magma', 'Magma beetle', '#d8481a #ffb03a #3a120a #ff6a1a #fff0b0 #1c0602', { shell: '#0e0a0c #1e1618 #362626 #ff7a1e', horn: '#e04a10 #ffd04a', claws: '#120c0e #30201e', belly: '#8a2a10 #e05a18 #ffc04a', eyes: '#fff6c0' }, { price: 800, fx: { shape: 'ember', colors: ['#ff6a1a', '#ffb03a', '#fff0b0'] } });
  add('narendra', 'peacock', 'Peacock spider', '#1a7ab0 #4ae0d0 #14285a #1ec8e0 #ffe6b0 #061428', { body: '#12184a #1a4a90 #1e8ab8 #4ae0c8', gold: '#8a2c1a #e8642a #ffb04a', eyes: '#ffb04a #fff0a0' }, { price: 100 });
  add('narendra', 'ghost', 'Ghost silk', '#8a94b8 #eef2ff #3c4468 #b8c8ff #ffffff #101428', { body: '#4c5474 #8c96b8 #ccd4ea #ffffff', gold: '#5a5c8a #8a90d0 #c0c8ff', eyes: '#8a9cff #dce4ff' }, { price: 250 });
  add('narendra', 'venom', 'Venom queen', '#3a8a1a #a8ff4a #14300e #7aff1e #f2ffd0 #081802', { body: '#08100c #14241a #24402a #4a8a3a', gold: '#2a5a14 #6ad01e #c4ff5a', eyes: '#7aff1e #f2ffd0' }, { price: 800, fx: { shape: 'bubble', colors: ['#7aff1e', '#c4ff5a', '#f2ffd0'] } });
  add('wiggles', 'forest', 'Forest knight', '#2e7a3a #9ae07a #12341c #5ae05a #f0ffd8 #06180c', { cape: '#143a20 #2c7a40', armor: '#3a3c2c #6e7450 #a8ae80 #e6ecc0', plume: '#7a4a14 #d88a2a' }, { price: 100 });
  add('wiggles', 'royal', 'Royal guard', '#7a3ac0 #d8a4ff #30145a #b05aff #f6e8ff #14062a', { cape: '#34125c #7a30b8', armor: '#5c5a78 #9a98b8 #d4d2e8 #ffffff', plume: '#5a2090 #b060f0' }, { price: 250 });
  add('wiggles', 'sun', 'Sun paladin', '#e0a01e #fff08a #7a3c0c #ffd02a #ffffff #2a1602', { armor: '#8a5410 #d89a24 #ffd85a #fffbd8', cape: '#b8b0a0 #ffffff', trim: '#c0481a #ff8a2a #ffe0a0', plume: '#c86a10 #ffe04a' }, { price: 800, fx: { shape: 'glint', colors: ['#ffd02a', '#fff08a', '#ffffff'] } });
  add('bogwick', 'strawberry', 'Strawberry', '#d8284a #ff8a9a #4a0c1c #ff5a7a #ffe8ec #24040c', { body: '#7a1024 #d8284a #ff5a6e #ffc0c8 #ff8a98', legs: '#181624 #302c44 #5a5678 #a09cc0' }, { price: 100 });
  add('bogwick', 'moss', 'Moss king', '#4a8a2a #b8e06a #1c3410 #5ae0a0 #eaffe0 #0a1a06', { body: '#24481a #4a8a2a #7ec042 #dcf0a0 #a8d868', legs: '#3a2614 #6a4a28 #9a7444 #d0b080', leaves: '#5a2c50 #9a4c80 #e080b0 #ffc8e0', cap: '#ffd84a #fff4b0' }, { price: 250 });
  add('bogwick', 'spirit', 'Swamp spirit', '#5a7ae0 #c0f0ff #1c2458 #8ab0ff #ffffff #0a0e2c', { body: '#3a4aa0 #6a90e8 #a0d0ff #f0fcff #c8ecff', legs: '#241c60 #4a40a8 #8a80e8 #d0c8ff', leaves: '#1a3a5a #2a7a9a #5ad0d8 #c8fff0', cap: '#ffb0f0 #ffe8ff', water: '#6a5ae0 #b0c0ff #ffffff' }, { price: 800, fx: { shape: 'wisp', colors: ['#8ab0ff', '#c0f0ff', '#ffffff'] } });
  add('tribbles', 'ginger', 'Ginger', '#d8782a #ffc27a #5a2a10 #ff9a3a #fff0dc #241004', { fur: '#5a2810 #a8521c #e08434 #ffbc70', hat: '#1c4a5a #2c8aa0 #5ac8d0 #c0fff4', cushion: '#4a1c1c #8a3434 #c85a4a #ffa890' }, { price: 100 });
  add('tribbles', 'snow', 'Snow cat', '#5a8ad8 #c8e8ff #203c70 #7ac0ff #ffffff #0a1630', { fur: '#8a94b0 #c0c8dc #e8eef8 #ffffff', hat: '#1c3470 #3464b8 #70a8f0 #d0ecff', cushion: '#702040 #b03a60 #e87898 #ffc8d8', magic: '#7ac0ff #ffffff', eyes: '#3aa0ff #c8f0ff' }, { price: 250 });
  add('tribbles', 'starry', 'Starry night', '#5a3ac8 #b8a0ff #1a1050 #8a6aff #fff4c0 #08041e', { fur: '#080820 #14143c #242860 #4a50a0', hat: '#1c1050 #3a28a0 #7a60f0 #ffe88a', cushion: '#3a1458 #6a2890 #a850d0 #e8a8ff', magic: '#8a6aff #fff4c0', eyes: '#ffe04a #fffbd0' }, { price: 800, fx: { shape: 'star', colors: ['#ffe88a', '#b8a0ff', '#ffffff'] } });
  add('fox', 'arctic', 'Arctic fox', '#3a78c8 #b8e4ff #1a3464 #6ac4ff #ffffff #081428', { fur: '#5a6c8c #a8bcd8 #dce8f6 #ffffff #a8b8d0 #ffffff', cloth: '#0c2a4a #1c5488 #4a94cc', fire: '#2a7ac8 #6ac4ff #f0faff' }, { price: 100 });
  add('fox', 'midnight', 'Midnight thief', '#6a3ac8 #c8a4ff #1c1040 #9a5aff #f4e8ff #0c0620', { fur: '#0c0a1a #221c3c #3c3462 #6a5c98 #4a4070 #a898d0', cloth: '#3a0c24 #7a1c44 #c0406c', fire: '#6a2cc8 #b070ff #f4e8ff' }, { price: 250 });
  add('fox', 'festival', 'Lantern festival', '#d8482a #ffd05a #5a1214 #ffa02a #fff4c8 #240806', { fur: '#5a1a10 #b8401c #f07a30 #ffb45a #d8a878 #fff4dc', cloth: '#4a0a14 #a01c24 #e84a34', fire: '#d8681a #ffc83a #fffbd8' }, { price: 800, fx: { shape: 'flame', colors: ['#ffc83a', '#ff7a2a', '#fff4c8'] } });
  add('crow', 'magpie', 'Magpie', '#1a7a9a #8ae8ff #0c2c40 #2ac0f0 #f0fcff #04141c', { feathers: '#0a141c #14384c #1c6480 #f0f8ff', trim: '#0c2c40 #1a7a9a #5ad0f0' }, { price: 100 });
  add('crow', 'plague', 'Plague doctor', '#5a8a2a #c8f07a #20341a #8ae03a #f4ffd8 #0a1406', { feathers: '#14120e #342e22 #5a5038 #9a8c64', trim: '#1c3410 #4a8a1c #a0e04a' }, { price: 250 });
  add('crow', 'last-post', 'Last post', '#5a6ad8 #c8d8ff #14184a #7a94ff #ffffff #060820', { feathers: '#080a24 #181e50 #303c8c #8ca0f0', trim: '#2a1050 #6a30c0 #b080ff' }, { price: 800, fx: { shape: 'wisp', colors: ['#c8d8ff', '#7a94ff', '#ffffff'] } });
  // Won, not sold: how they looked while the villain had them
  const CURSED = '#7a2a8a #e08aff #240c34 #c83aff #ffd8ff #12041c', smoke = { shape: 'smoke', colors: ['#3a1450', '#7a2a8a', '#c83aff'] };
  add('wiggles', 'cursed', 'Cursed knight', CURSED, { armor: '#120c1c #2a1c3c #4a3466 #8a68b0', cape: '#2c0838 #5a1470', trim: '#5a1a70 #c83aff #ffd8ff', plume: '#5a1a70 #c83aff' }, { boss: 'Beat him in chapter 1', fx: smoke });
  add('bogwick', 'cursed', 'Cursed frog', CURSED, { body: '#241834 #443058 #6a5080 #a890b8 #8a70a0', legs: '#120a1c #281a38 #503868 #8a70a0', leaves: '#1c0c28 #3c1c50 #7a2a8a #c83aff', cap: '#c83aff #ffd8ff', water: '#5a1a70 #c83aff #ffd8ff' }, { boss: 'Beat him in chapter 2', fx: smoke });
  add('tribbles', 'cursed', 'Cursed dreamer', CURSED, { fur: '#0e0a16 #241a34 #40305a #6a5488', hat: '#1c0828 #4a1460 #8a2ab0 #e08aff', cushion: '#1c1424 #3a2c48 #5c4a70 #8a78a0', magic: '#c83aff #ffd8ff', eyes: '#e04aff #ffd8ff' }, { boss: 'Beat him in chapter 3', fx: smoke });

  // What floats around a fighter in a rare skin, at step t: a list of [x, y, wide, tall, color, how bright]. 0, 0 is between their feet.
  function motes(kind, n, t) {
    const fx = has(kind, n) && SKINS[kind][n].fx;
    if (!fx) return [];
    const list = [], { shape, colors } = fx, frac = (v) => v - Math.floor(v);
    for (let k = 0; k < 12; k++) {
      const u = frac(t * 0.012 + k * 0.383), lap = Math.floor(t * 0.012 + k * 0.383), side = frac(Math.sin((k + lap * 7) * 12.99) * 43758.5) * 2 - 1, color = colors[k % 3], x = side * 21, up = -u * 58;
      if (shape === 'flame') { const r = Math.round(5 * (1 - u)), out = (side < 0 ? -1 : 1) * (14 + Math.abs(side) * 14); list.push([out * (1 - u * 0.35) + Math.sin(t * 0.12 + k) * 2, up * 1.05, r + 1, r + 3, color, 1 - u * u]); }
      else if (shape === 'ember') list.push([x + Math.sin(t * 0.05 + k * 2) * 4, up, 1 + (k % 2), 1 + (k % 2), color, 1 - u * u]);
      else if (shape === 'bubble') { const r = 2 + (k % 3), a = 1 - u * u, bx = x * 0.9 + Math.sin(t * 0.06 + k) * 2, by = up * 0.8; list.push([bx, by - r, r, 1, color, a], [bx, by + r, r, 1, color, a], [bx - r, by, 1, r, color, a], [bx + r, by, 1, r, color, a]); }
      else if (shape === 'glint' || shape === 'star') { const a = Math.sin(u * Math.PI), y = shape === 'star' ? -4 - frac(k * 0.618 + lap * 0.31) * 56 : up, r = Math.round(a * (k % 3 ? 2 : 4)); list.push([x, y, r * 2 + 1, 1, color, a], [x, y, 1, r * 2 + 1, color, a]); }
      else if (shape === 'wisp') { const q = t * 0.03 + k * 0.52, far = 23 + Math.sin(t * 0.02 + k) * 3; list.push([Math.cos(q) * far, -26 + Math.sin(q) * 9 + Math.sin(t * 0.015 + k * 2) * 16, 2 + (k % 2), 2 + (k % 2), color, 0.45 + 0.4 * Math.sin(q)]); }
      else if (shape === 'smoke') { const r = 3 + Math.round(u * 4); list.push([side * 16 + Math.sin(t * 0.03 + k) * 4, up * 0.7, r, r, color, 0.55 * (1 - u)]); }
      else if (shape === 'bolt' && k < 8 && u < 0.2) { let px = side * 27, py = -4 - k * 6; for (let j = 0; j < 9; j++) { const go = frac(Math.sin((k * 9 + lap * 5 + j) * 7.7) * 9437) > 0.5 ? 1 : -1; list.push([px, py, 2, 2, color, 1]); px += go * 2; py += 2; } }
    }
    return list;
  }
  function drawMotes(g, kind, n, t, x, y) {
    for (const [a, b, w, h, color, bright] of motes(kind, n, t)) { g.globalAlpha = Math.max(0, bright); g.fillStyle = color; g.fillRect(Math.round(x + a - w / 2), Math.round(y + b - h / 2), w, h); }
    g.globalAlpha = 1;
  }

  const api = { SKINS, has, look, color, motes, drawMotes };
  if (typeof module !== 'undefined') module.exports = api; else root.Skins = api;
})(typeof self !== 'undefined' ? self : this);
