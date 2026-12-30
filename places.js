// Where the stages of World 1 happen: a far layer that hardly moves, a near layer that slides faster, and the floor colors.
// Everything is painted once into small pictures. Pictures repeat sideways, so nothing may cross the edge.
const Places = (() => {
  const { W, disc } = Fighters.kit, made = {}, HIGH = 118;
  const rough = (a, b = 1) => { const n = Math.sin(a * 91.7 + b * 47.3) * 43758.5453; return n - Math.floor(n); };
  function layer(id, paint) {
    if (made[id]) return made[id];
    const canvas = made[id] = document.createElement('canvas'); canvas.width = W; canvas.height = HIGH; const c = canvas.getContext('2d');
    paint((color, x, y, w, h) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }, (color, x, y, r) => disc(color, x, y, r, c));
    return canvas;
  }
  function slide(c, picture, by) { const x = Math.round((by % W + W) % W); c.drawImage(picture, -x, 0); c.drawImage(picture, W - x, 0); }
  const sky = (fill, colors) => { const tall = Math.ceil(HIGH / colors.length); colors.forEach((color, i) => fill(color, 0, i * tall, W, tall + 1)); };

  const alleyFar = () => layer('alleyFar', (fill, ball) => {
    sky(fill, ['#100a2a', '#1a1140', '#2b1a56', '#452866', '#6d3a72', '#9a4f74']);
    for (let i = 0; i < 40; i++) fill('#e9defa', rough(i) * W, rough(i, 2) * 50, 1, 1);
    ball('#f6e7c0', 236, 24, 11); ball('#2b1a56', 231, 21, 10);
    for (let i = 0; i < 11; i++) { const x = i * 29 + 1, tall = 30 + rough(i, 5) * 40; fill('#1c1238', x, HIGH - tall, 27, tall); for (let y = HIGH - tall + 5; y < HIGH; y += 8) for (let k = 0; k < 3; k++) if (rough(i * 9 + k, y) > .55) fill('#ffcf6b', x + 4 + k * 8, y, 3, 4); }
  });
  const alleyNear = () => layer('alleyNear', (fill, ball) => {
    for (const [x, wide, top, wall, dark] of [[4, 112, 14, '#5a2f3e', '#472433'], [142, 96, 30, '#33415c', '#283449'], [252, 64, 6, '#4d3353', '#3c2741']]) {
      fill('#140d1a', x - 2, top - 2, wide + 4, HIGH); fill(wall, x, top, wide, HIGH); fill('#0f0a18', x - 2, top - 2, wide + 4, 4);
      for (let y = top + 6; y < HIGH; y += 5) for (let k = 0; k * 12 < wide - 8; k++) if (rough(k + x, y) > .6) fill(dark, x + 2 + k * 12 + y % 2 * 5, y, 7, 2);
      for (let k = 0; k < Math.floor(wide / 32); k++) for (let y = top + 10; y < 82; y += 30) { const lit = rough(k * 3 + x, y) > .45; fill('#140d1a', x + 8 + k * 32, y, 18, 20); fill(lit ? '#ffd27a' : '#1d2440', x + 10 + k * 32, y + 2, 14, 16); fill('#140d1a', x + 16 + k * 32, y + 2, 2, 16); if (lit) fill('#fff0bd', x + 10 + k * 32, y + 2, 6, 5); }
    }
    // A glowing pawn sign, a striped awning, a fence and some boxes.
    fill('#140d1a', 118, 34, 20, 30); fill('#2a1238', 119, 35, 18, 28); ball('#ff5fb8', 128, 43, 4); fill('#ff5fb8', 126, 46, 4, 8); fill('#ff5fb8', 122, 54, 12, 4); ball('#ffd0ea', 127, 42, 1.5);
    for (let k = 0; k < 8; k++) fill(k % 2 ? '#e8dccb' : '#c3382c', 150 + k * 9, 84, 9, 9); fill('#1a1020', 156, 93, 60, 25); fill('#ffb45e', 160, 96, 22, 14); fill('#7a3b2c', 190, 96, 18, 22);
    for (let x = 240; x < 318; x += 9) { fill('#2b1c2e', x, 92, 7, 26); fill('#40293f', x, 92, 2, 26); } fill('#2b1c2e', 238, 98, 80, 3);
    fill('#140d1a', 18, 97, 24, 21); fill('#6b7486', 20, 99, 20, 19); fill('#8b95a8', 18, 96, 24, 4); for (let k = 0; k < 4; k++) fill('#535b6b', 23 + k * 5, 102, 2, 14); fill('#7a4e2c', 50, 103, 18, 15); fill('#b07a45', 50, 103, 18, 3);
  });
  const bridgeFar = () => layer('bridgeFar', (fill, ball) => {
    sky(fill, ['#3b2160', '#6a2f6b', '#a83f63', '#dd6350', '#f79a4e', '#ffc873']);
    ball('#ffe9b0', 88, 58, 17); ball('#fffaf0', 88, 58, 13);
    for (let x = 0; x < W; x++) { const far = 62 - Math.abs(x % 160 - 80) * .32 - Math.abs(x % 64 - 32) * .2; fill('#7a3b66', x, far, 1, 60); const near = 76 - Math.abs((x + 50) % 107 - 53) * .22; fill('#4a2a58', x, near, 1, 50); }
    fill('#2a3f74', 0, 84, W, 34); for (let i = 0; i < 70; i++) { const y = 85 + rough(i, 3) * 32; fill(rough(i, 8) > .5 ? '#ffb45e' : '#5b7fc0', rough(i) * (W - 16), y, 4 + rough(i, 4) * 12, 1); } for (let y = 85; y < 116; y += 3) fill('#ffd98a', 88 - 11 + rough(y) * 8, y, 14, 1);
  });
  const bridgeNear = () => layer('bridgeNear', fill => {
    fill('#5e1c1c', 0, 92, W, 5); fill('#c3382c', 0, 90, W, 4); fill('#ff7a4a', 0, 90, W, 1); fill('#8c2a24', 0, 104, W, 3);
    for (let x = 0; x < W; x += 16) fill('#a32c25', x + 6, 94, 3, 24);
    for (let x = 0; x < W; x += 80) { fill('#5e1c1c', x + 34, 78, 12, 40); fill('#c3382c', x + 34, 78, 8, 40); fill('#ffce5a', x + 32, 74, 16, 5); fill('#8a5a1c', x + 32, 78, 16, 2); }
  });
  const yardFar = () => layer('yardFar', (fill, ball) => {
    sky(fill, ['#071427', '#0b2038', '#123250', '#1d4a64', '#2f6a78', '#4b8f8c']);
    for (let i = 0; i < 50; i++) fill('#dff6ff', rough(i, 7) * W, rough(i, 9) * 60, 1, 1);
    ball('#cfe8ee', 210, 34, 22); ball('#f6fdff', 208, 32, 18); ball('#cfe8ee', 214, 38, 4); ball('#cfe8ee', 202, 26, 3);
    for (const [mid, size] of [[70, 1], [286, .6]]) for (let floor = 0; floor < 4; floor++) { const wide = (62 - floor * 12) * size, y = HIGH - 22 * size - floor * 19 * size; fill('#0c1b30', mid - wide / 2 + 6, y, wide - 12, 24 * size); for (let i = 0; i < 6; i++) fill('#081222', mid - wide / 2 - 3 + i * 2, y - i, wide + 6 - i * 4, 1); fill('#ffc873', mid - 3, y + 5, 5, 6 * size); }
    for (let x = 0; x < W; x++) fill('#0c2233', x, 104 - Math.sin(x / W * Math.PI * 4) * 5, 1, 20);
  });
  const yardNear = () => layer('yardNear', (fill, ball) => {
    fill('#cfd6d4', 0, 86, W, 32); fill('#a9b4b6', 0, 104, W, 14); for (let x = 0; x < W; x += 40) fill('#8d989c', x, 86, 2, 32);
    fill('#101a2c', 0, 78, W, 9); for (let x = 0; x < W; x += 8) { ball('#2c3f5c', x + 4, 80, 4); fill('#46608a', x + 2, 77, 3, 1); }
    for (const [x, size] of [[52, 1], [214, 1.25]]) { fill('#3a2430', x - 3, 52, 7, 66); fill('#5a3a44', x - 3, 52, 2, 66); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 6 + i * 1.6 * size; ball(i % 3 ? '#e77fb0' : '#c4588f', x + Math.cos(a) * r, 46 + Math.sin(a) * r * .55, 9 * size); } for (let i = 0; i < 14; i++) { const a = i * 2.4 + 1, r = 4 + i * 1.6 * size; ball('#ffc4de', x - 2 + Math.cos(a) * r, 42 + Math.sin(a) * r * .5, 4 * size); } }
    for (const x of [128, 292]) { fill('#5d6a74', x - 4, 98, 9, 20); fill('#7f8d98', x - 8, 84, 17, 14); fill('#ffd98a', x - 4, 87, 9, 8); fill('#4a5660', x - 11, 80, 23, 5); fill('#4a5660', x - 5, 76, 11, 4); }
  });
  // The archer's sign, as real stars lie: a bow, a hand and a horse. Shared with nothing else.
  const sign = [[132, 52], [150, 40], [168, 48], [186, 34], [204, 44], [196, 64], [172, 68], [150, 62]], joins = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [2, 6], [1, 7]];
  const starFar = () => layer('starFar', (fill, ball) => {
    sky(fill, ['#05041a', '#0b0830', '#160f4a', '#291a68', '#4a2a86', '#7a4aa0']);
    for (let i = 0; i < 260; i++) { const x = rough(i, 11) * W, y = 14 + Math.sin(x * .0196) * 16 + 34 + (rough(i, 12) - .5) * 40 * rough(i, 13); fill(rough(i, 14) > .5 ? '#5b46b0' : '#8a5ac0', x, y, 2, 1); }
    for (let i = 0; i < 90; i++) fill(i % 5 ? '#dfe4ff' : '#ffe9a8', rough(i, 15) * W, rough(i, 16) * 96, 1 + (i % 11 === 0), 1 + (i % 11 === 0));
    for (const [a, b] of joins) { const [ax, ay] = sign[a], [bx, by] = sign[b], long = Math.hypot(bx - ax, by - ay); for (let d = 0; d < long; d += 3) fill('#7d6bd8', ax + (bx - ax) * d / long, ay + (by - ay) * d / long, 1, 1); }
    for (const [x, y] of sign) { fill('#ffe9a8', x - 3, y, 7, 1); fill('#ffe9a8', x, y - 3, 1, 7); ball('#ffffff', x, y, 1.5); }
    ball('#c9b8ff', 40, 30, 12); ball('#f1ebff', 38, 28, 10); fill('#8d78d0', 22, 31, 38, 2); fill('#e6dcff', 24, 30, 34, 1);
    for (let i = 0; i < 26; i++) ball(i % 3 ? '#6a4a9c' : '#8a66b8', rough(i, 17) * 280 + 20, 112 - rough(i, 18) * 9, 7 + rough(i, 19) * 9);
  });
  const starNear = () => layer('starNear', (fill, ball) => {
    for (let i = 0; i < 24; i++) ball(i % 2 ? '#b79cdc' : '#d8c4f0', rough(i, 21) * 286 + 17, 114 - rough(i, 22) * 5, 6 + rough(i, 23) * 7);
    for (const [x, top] of [[14, 6], [78, 40], [236, 40], [300, 6]]) { fill('#2a1f5c', x - 9, top, 18, HIGH - top); fill('#cfc6ea', x - 7, top + 6, 14, HIGH - top - 6); fill('#f4efff', x - 7, top + 6, 4, HIGH); fill('#9a8cc8', x + 3, top + 6, 1, HIGH); fill('#9a8cc8', x - 1, top + 6, 1, HIGH); fill('#e8b84a', x - 9, top, 18, 5); fill('#fff0b8', x - 9, top, 18, 1); fill('#e8b84a', x - 9, HIGH - 8, 18, 4); }
    ball('#ffb52e', 78, 32, 5); ball('#fff0a8', 78, 31, 3); ball('#ffb52e', 236, 32, 5); ball('#fff0a8', 236, 31, 3);
    fill('#2a1f5c', 92, 96, 130, 3); fill('#cfc6ea', 92, 98, 130, 4); for (let x = 98; x < 220; x += 12) { fill('#9a8cc8', x, 102, 5, 16); fill('#e8e0fa', x, 102, 2, 16); }
  });
  const place = (far, near, slow, more) => ({ ...more, draw(c, cam) { slide(c, far(), cam * slow); slide(c, near(), cam * .5); } });
  return {
    alley: place(alleyFar, alleyNear, .12, { floor: ['#262b3f', '#2f364c', '#39415a', '#444d68'], board: '#1c2032', trim: '#6b7698', top: '#100a2a' }),
    bridge: place(bridgeFar, bridgeNear, .08, { floor: ['#5a2422', '#6e2f28', '#823b2e', '#964a36'], board: '#3c1519', trim: '#ffb45e', top: '#3b2160', lanterns: true }),
    yard: place(yardFar, yardNear, .1, { floor: ['#5c6d72', '#69797c', '#778788', '#869694'], board: '#4a5a60', trim: '#cfd6d4', top: '#071427', petals: true }),
    archer: place(starFar, starNear, .1, { floor: ['#3a3170', '#4a3f88', '#5b4f9e', '#6f62b4'], board: '#2a2358', trim: '#e8b84a', top: '#05041a', stars: true })
  };
})();
