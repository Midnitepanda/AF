// The looks of each fighter. The first one is how they were drawn; the others only change colors, never the fight.
//
// look: the colors of their magic and of everything they leave in the arena. base, light and dark are the main ones.
// swap: old color: new color, for the body parts in rigs.js. 'head #cdd6f2' changes that color only on the head.
// To add a skin, add an entry to a fighter's list. The menu, both ways to play and online all use these lists.
(function (root) {
  'use strict';
  const SKINS = {
    victor: [
      { name: 'Shadow ninja', look: { base: '#7a32d0', light: '#b678ff', dark: '#431a80', magic: '#a24bff', hot: '#f0c8ff', night: '#1a0636' } },
      {
        name: 'Red panda', look: { base: '#c4501a', light: '#ff9a4a', dark: '#5e1f10', magic: '#ff7a2a', hot: '#ffe6b0', night: '#2a0e04' },
        swap: {
          '#12132a': '#1a0c0e', '#22264a': '#35171a', '#3a4070': '#5a2a22', '#5c66a0': '#8a4632', // dark fur
          '#8a93c4': '#a23e16', '#cdd6f2': '#dc6a26', '#ffffff': '#ffa657', // the rest of the fur
          'head #8a93c4': '#d8a878', 'head #cdd6f2': '#f6e0c0', 'head #ffffff': '#fffaf0',
          '#431a80': '#173a2a', '#7a32d0': '#2c6e48', '#b678ff': '#74c47e', '#ecd6ff': '#ffe9b0', // cloth and eyes
        },
      },
    ],
    evenfall: [
      { name: 'Night owl', look: { base: '#2c62d8', light: '#7cb8ff', dark: '#162e78', magic: '#3f8cff', hot: '#d8f2ff', night: '#040a2c' } },
      {
        name: 'Snowy owl', look: { base: '#1f8a96', light: '#8ff0ea', dark: '#0d4650', magic: '#38d4d0', hot: '#eaffff', night: '#04222a' },
        swap: {
          '#3a1f40': '#55637f', '#6e3c4a': '#8c9dbb', '#a4654e': '#cbd8ea', '#dba066': '#ffffff', '#d6b898': '#b4c2d8', '#fff0d4': '#ffffff', // feathers
          '#162e78': '#0d4650', '#2c62d8': '#1f8a96', '#7cb8ff': '#8ff0ea', '#a8f0ff': '#ffe9a8', // robe
          '#3f8cff': '#38d4d0', '#d8f2ff': '#eaffff', '#ffb63d': '#6a7690',
        },
      },
    ],
    defeater: [
      { name: 'Jade beetle', look: { base: '#0f6b58', light: '#2fb58c', dark: '#052a26', magic: '#22e08c', hot: '#e2ffb8', night: '#04201c' } },
      {
        name: 'Golden scarab', look: { base: '#a86c10', light: '#ffce4a', dark: '#43270a', magic: '#ffb41e', hot: '#fff4c0', night: '#241602' },
        swap: {
          '#052a26': '#3a2008', '#0a463c': '#74450e', '#0f6b58': '#b87a16', '#2fb58c': '#ffcf48', // shell
          '#c98a34': '#1f5f9a', '#ffd878': '#6cc0f0', '#17262e': '#251a30', '#2e4650': '#4a3658', '#ffe14a': '#8ff0ff', // horn, claws, belly
          '#6fd8a8': '#ffdc80', '#c8f8dc': '#fff4c8', '#4fb890': '#e6b44a',
        },
      },
    ],
    narendra: [
      { name: 'Royal red', look: { base: '#ab2744', light: '#f0585c', dark: '#4a1030', magic: '#ff4a3a', hot: '#ffe09a', night: '#2c0614' } },
      {
        name: 'Black widow', look: { base: '#5a1a2c', light: '#ff5468', dark: '#16101e', magic: '#ff2448', hot: '#ffd4da', night: '#14020a' },
        swap: {
          '#2c0c2a': '#07070d', '#6a1638': '#191922', '#ab2744': '#2e2e40', '#f0585c': '#62627e', // body
          '#ffcf6a': '#ff2a40', '#b87838': '#8e1626', '#6e3a28': '#2a2430', '#fff27a': '#ff5a5a', '#ffd23a': '#ffb0b0', // marks, ballista, eyes
        },
      },
    ],
    wiggles: [
      { name: 'Good knight', look: { base: '#c98a20', light: '#ffd76a', dark: '#5a2c12', magic: '#ffb52e', hot: '#fff4cc', night: '#1a1230' } },
      {
        name: 'Black knight', look: { base: '#a01c34', light: '#ff8a80', dark: '#3a0a1a', magic: '#ff3c4a', hot: '#ffe0d8', night: '#18060e' },
        swap: {
          '#38425e': '#15131d', '#6d7ea2': '#2c2838', '#aebfdb': '#4c4660', '#f0f6ff': '#8a84a4', // armor
          '#182458': '#240a14', '#2c48ac': '#5a1626', '#a8691a': '#5c6478', '#ffca48': '#b8c4d8', '#fff0b0': '#ffffff', // cape and trim
          'head #ffca48': '#ff5a4a', 'sword #6d7ea2': '#7a8094', 'sword #f0f6ff': '#dfe4f0', 'bite #6d7ea2': '#7a8094', 'bite #f0f6ff': '#dfe4f0',
        },
      },
    ],
    bogwick: [
      { name: 'Fire dart', look: { base: '#d8561a', light: '#ff9c3c', dark: '#4a1a10', magic: '#38c8f0', hot: '#d8fbff', night: '#0c1830' } },
      {
        name: 'Blue poison', look: { base: '#2468d8', light: '#7cc0ff', dark: '#101c48', magic: '#c050ff', hot: '#f4dcff', night: '#160c30' },
        swap: {
          '#8f2f14': '#123078', '#ea6420': '#2468d8', '#ff9c3c': '#58a8ff', '#ffd592': '#c4e8ff', '#ffb25c': '#8cc4f4', // body
          '#14204c': '#15131f', '#294a9e': '#2f2b42', '#5f8ce6': '#5b5678', '#a9c8ff': '#a49cc4', // legs and arms
          '#17321f': '#3c1420', '#2d6636': '#8a2a30', '#5ea348': '#d8583a', '#b9e070': '#ffb45a', '#e8432a': '#ffca48', '#ff9c80': '#fff0b0', // autumn leaves
          '#1f86c8': '#7a2cd0', '#5ce8ff': '#c878ff', '#e4fdff': '#fbeaff', // the water
        },
      },
    ],
    tribbles: [
      { name: 'Dream gray', look: { base: '#b83a86', light: '#ff9ad2', dark: '#3c1440', magic: '#ff5cb8', hot: '#ffe4f4', night: '#1c0a28' } },
      {
        name: 'Midnight', look: { base: '#1f8a68', light: '#8affc8', dark: '#0c2c2c', magic: '#2ee8a0', hot: '#e0fff0', night: '#04181a' },
        swap: {
          '#20212c': '#0c0b14', '#3a3c4a': '#1c1a28', '#595d6e': '#322e46', '#8a90a4': '#5a5478', // fur
          '#5a1c5c': '#0c3a3a', '#a0347c': '#167058', '#e060a8': '#34b48a', '#ffb8dc': '#a8ffd4', // nightcap
          '#2c4420': '#4a2408', '#56783a': '#9a5a14', '#8cb052': '#dc9c30', '#c4dc84': '#ffdc84', // cushion
          '#ff5cb8': '#2ee8a0', '#ffe4f4': '#e0fff0', '#ffb02e': '#b0ff5a', '#fff0a8': '#f4ffd0',
        },
      },
    ],
    fox: [
      { name: 'Foxfire', look: { base: '#148f98', light: '#7af8e8', dark: '#0c3a4c', magic: '#28e8d4', hot: '#e0fffa', night: '#06202c' } },
      {
        name: 'Silver fox', look: { base: '#b02c5c', light: '#ff9ac0', dark: '#4a1030', magic: '#ff4a88', hot: '#ffe4ee', night: '#24061a' },
        swap: {
          '#7a2412': '#3c4258', '#d4521c': '#8088a4', '#ff8a34': '#b8c2d8', '#ffbe6e': '#e4eaf6', '#c8a894': '#a8b0c4', '#fbeedd': '#ffffff', // fur
          '#1a1640': '#2a0c1c', '#2f2c78': '#5c1a38', '#5552b8': '#98385c', // cloth
          '#0f8f98': '#b01c5c', '#3ff0dc': '#ff5c98', '#e0fffa': '#ffe4ee', // fire
        },
      },
    ],
    crow: [
      { name: 'Bad news', look: { base: '#5a6484', light: '#d0d6e6', dark: '#1a2034', magic: '#c4d2ff', hot: '#ffffff', night: '#0a0c16' } },
      {
        name: 'White raven', look: { base: '#a87a28', light: '#ffe08a', dark: '#3a2410', magic: '#ffc84a', hot: '#fff8dc', night: '#1a1006' },
        swap: {
          '#0e1220': '#6a7088', '#20283e': '#b4bccc', '#3c4866': '#eef0f8', '#7484a8': '#ffffff', // feathers and coat
          '#4a0c1c': '#1c2a4c', '#a01c30': '#34569c', '#e8485a': '#6c9cf0', // seals and trim
        },
      },
    ],
  };
  const has = (kind, n) => Object.hasOwn(SKINS, kind) && Number.isInteger(n) && n >= 0 && n < SKINS[kind].length;
  const look = (kind, n) => SKINS[kind][has(kind, n) ? n : 0].look;
  // The color a body part has in this skin.
  function color(kind, n, part, hex) {
    const swap = has(kind, n) && SKINS[kind][n].swap;
    return swap ? swap[`${part} ${hex}`] || swap[hex] || hex : hex;
  }
  const api = { SKINS, has, look, color };
  if (typeof module !== 'undefined') module.exports = api; else root.Skins = api;
})(typeof self !== 'undefined' ? self : this);
