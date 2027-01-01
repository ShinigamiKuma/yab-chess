// The opponents of the Crown Run: who they are, how they think, what they say, and how they look.
// `brain` feeds Engine.choose. `taste` bends sound chess toward a personality, in centipawns.
const cast = [
  { id: 'pip', name: 'PIP', title: 'Learned chess yesterday', arena: 'dojo', brain: { depth: 1, noise: 150, slip: .3, taste: { p: 25 } },
    intro: 'A pigeon taught me the rules. We should be fine.', win: 'Wait. I won? The pigeon was RIGHT?', lose: 'I’m telling the pigeon about this.',
    hurt: ['Hey! I was using that!', 'That one had a name.', 'Ow. Ow ow ow.'], hit: ['Yoink!', 'Mine now!', 'Bonk!'], check: ['Is that check? That’s check!'], checked: ['Eep!', 'My king is SHY.'] },
  { id: 'granny', name: 'GRANNY GAMBIT', title: 'Gives you candy. Takes your queen', arena: 'dojo', brain: { depth: 2, noise: 110, slip: .16, taste: { capture: 40, check: 30, p: 10 } },
    intro: 'Sit down, dear. This will only hurt a lot.', win: 'There, there. Have a biscuit.', lose: 'Oh, well played! Now do my dishes.',
    hurt: ['I meant to do that, dear.', 'Generous, aren’t I?', 'Take it. I baked plenty.'], hit: ['Manners, dear!', 'Snip snip.', 'Granny needed that.'], check: ['Eyes up, sweetie. Check.'], checked: ['Ooh, cheeky!', 'My hip!'] },
  { id: 'kuro', name: 'SENSEI KURO', title: 'Master of the Underground Dojo', arena: 'dojo', boss: true, brain: { depth: 2, noise: 60, slip: .09, taste: { n: 8, b: 8 } },
    intro: 'The board is quiet. Your mind is not.', win: 'You looked at my pieces. You should have looked at my patience.', lose: 'The student has cracked the floor. Good.',
    hurt: ['A leaf falls.', 'Noted.', 'You strike well.'], hit: ['Too slow.', 'An open door.', 'Breathe out.'], check: ['Your king stands in the rain.'], checked: ['Interesting.', 'Hm.'] },
  { id: 'dj', name: 'DJ ZUGZWANG', title: 'Every move makes it worse', arena: 'neon', brain: { depth: 3, noise: 60, slip: .06, taste: { capture: 15, r: 10 } },
    intro: 'This beat drops when your rook does.', win: 'Aaaand that’s the encore!', lose: 'You remixed me. Respect.',
    hurt: ['Skipped a beat!', 'That was my best sample!', 'Rude solo.'], hit: ['Drop it!', 'Bass. Boosted.', 'Scratch THAT.'], check: ['Checkin’ the mic. Check.'], checked: ['Feedback! Feedback!', 'Turn it down!'] },
  { id: 'vexa', name: 'VEXA VOLT', title: 'All gas. No brakes. No pawns left', arena: 'neon', brain: { depth: 3, time: 900, noise: 35, slip: .025, taste: { hunt: 25, check: 20, q: 6 } },
    intro: 'I don’t defend. I just finish first.', win: 'Checkered flag, baby!', lose: 'Fine. Best two out of ninety-nine.',
    hurt: ['Just paint damage!', 'I have MORE.', 'Pit stop!'], hit: ['Vrrrrrm!', 'Roadkill.', 'Eat sparks!'], check: ['Knock knock, your majesty!'], checked: ['Swerving!', 'Whoa, whoa!'] },
  { id: 'exe', name: 'KNIGHT.EXE', title: 'Neon champion, version 8.8', arena: 'neon', boss: true, brain: { depth: 4, time: 1200, noise: 14, taste: { n: 14 } },
    intro: 'LOADING: YOUR DEFEAT. 64 OF 64 SQUARES SCANNED.', win: 'HUMAN.EXE HAS STOPPED RESPONDING.', lose: 'ERROR 404: KING NOT FOUND.',
    hurt: ['PACKET LOST.', 'REROUTING.', 'UNEXPECTED INPUT.'], hit: ['DELETED.', 'IN AN L SHAPE.', 'RECYCLE BIN: +1.'], check: ['KING LOCATED.'], checked: ['FIREWALL! FIREWALL!', 'ALERT.'] },
  { id: 'tick', name: 'TICK & TOCK', title: 'Two brains. One of them works', arena: 'clock', brain: { depth: 5, time: 1600, noise: 8, taste: { capture: 8 } },
    intro: '“We trade.” “We ALWAYS trade.” “Even when it’s bad?” “Especially then.”', win: '“We won!” “I won.” “WE won.”', lose: '“That was your move.” “That was YOUR move!”',
    hurt: ['“Told you.” “You did not!”', '“Was that ours?”', '“Sprung!”'], hit: ['“Fair trade!”', '“Tick!” “Tock!”', '“Sold!”'], check: ['“Ding!” “Dong!”'], checked: ['“Panic?” “Panic.”'] },
  { id: 'brass', name: 'BARONESS BRASS', title: 'Owns the building. And the chair', arena: 'clock', brain: { depth: 7, time: 900 },
    intro: 'You may keep your shoes on. You won’t be here long.', win: 'Do close the door behind you.', lose: 'I shall have this board melted down.',
    hurt: ['You’ll be invoiced.', 'How very common.', 'I have a spare.'], hit: ['Repossessed.', 'Rent is due.', 'That’s going on the wall.'], check: ['Bow, darling.'], checked: ['The AUDACITY.', 'Guards!'] },
  { id: 'father', name: 'THE CLOCKFATHER', title: 'Has never once been late', arena: 'clock', boss: true, brain: { depth: 10, time: 1300 },
    intro: 'I knew how this ended before you sat down.', win: 'Right on schedule.', lose: 'For the first time in nine hundred years... I need a minute.',
    hurt: ['Accounted for.', 'Eleven seconds early.', 'As planned.'], hit: ['Your time is up.', 'Tick.', 'Inevitable.'], check: ['It is later than you think.'], checked: ['Impossible timing.', 'Hm. A gear slipped.'] },
  { id: 'house', name: 'THE HOUSE', title: 'It built this arcade. It never loses', arena: 'void', boss: true, brain: { depth: 14, time: 1900 },
    intro: 'EVERY COIN YOU EVER DROPPED LED HERE.', win: 'INSERT COIN TO CONTINUE BEING WRONG.', lose: 'NO. NO. I MAKE THE RULES. I MAKE THE R',
    hurt: ['THAT WAS BAIT.', 'I ALLOWED THAT.', 'GLITCH. ONLY A GLITCH.'], hit: ['THE HOUSE COLLECTS.', 'THANK YOU FOR PLAYING.', 'NO REFUNDS.'], check: ['GAME OVER IS A PLACE. YOU ARE NEAR IT.'], checked: ['TILT. TILT.', 'WHO GAVE YOU THAT MOVE?'] },
  // The gate king. Locked in Crown Run until the other eleven star signs are cleared (see `gateOpen` in game.js).
  // Plan: rooks on open files, so he takes the file and then the squares in front of your king. Play-tested only with the synthetic gate.
  { id: 'taurus', name: 'TAURUS', title: 'The gate king. Beat the other eleven signs first', arena: 'clock', boss: true, gate: 'legends', brain: { depth: 4, time: 1400, noise: 8, slip: .02, plan: 'taurus' },
    intro: 'Patience is a move too. Show me your plan.', win: 'The gate holds. Good preparation.', lose: 'Come back when you have all twelve.',
    hurt: ['A well-timed break.', 'Noted, and respected.', 'Again, then.'], hit: ['The file is mine.', 'Closed gate.', 'Held.'], check: ['Your king is in the open.'], checked: ['Correct.', 'Hm. Fair.'] }
];
const sparring = [
  { id: '1', name: 'ROOKIE', title: 'Makes honest mistakes', brain: { depth: 2, noise: 110, slip: .2 }, level: 1 },
  { id: '2', name: 'CONTENDER', title: 'Punishes loose pieces', brain: { depth: 3, noise: 30, slip: .03 }, level: 2 },
  { id: '3', name: 'VETERAN', title: 'Sees it coming', brain: { depth: 7, time: 700 }, level: 3 },
  { id: '4', name: 'NIGHTMARE', title: 'The full engine. Good luck', brain: { depth: 20, time: 1800 }, level: 3 }
];
const beltNames = { white: ['WHITE BELT', 'Mate in 1'], green: ['GREEN BELT', 'Win a piece'], red: ['RED BELT', 'Mate in 2'], black: ['BLACK BELT', 'Mate in 3'] };

// Portraits are 32 by 32 pixels, drawn from rectangles. `r` paints and `m` paints both sides at once.
const faces = {
  pip(r, m) { r('#4c8a5a', 6, 25, 20, 7); r('#e8b48a', 9, 11, 14, 14); m('#e8b48a', 7, 16, 2, 4); r('#c9582f', 8, 6, 16, 6); r('#c9582f', 12, 4, 9, 3); r('#e87a3f', 12, 6, 7, 2); m('#fff', 11, 15, 4, 4); m('#1d1526', 13, 16, 2, 3); r('#8a3a34', 13, 21, 6, 2); r('#fff', 14, 21, 2, 1); m('#d98860', 10, 20, 2, 1); r('#8d96a8', 22, 1, 7, 5); r('#ccd3df', 24, 0, 4, 3); r('#f0a33c', 29, 2, 2, 1); r('#1d1526', 26, 1, 1, 1); },
  granny(r, m) { r('#8c4a78', 5, 25, 22, 7); r('#fff', 12, 25, 8, 2); r('#f0c8a4', 9, 10, 14, 15); r('#d9d6e6', 7, 6, 18, 6); r('#eceaf5', 11, 2, 10, 5); m('#d9d6e6', 6, 9, 3, 8); m('#7ad0ff', 10, 14, 5, 5); m('#eafaff', 11, 15, 3, 3); m('#1d1526', 12, 16, 1, 2); r('#c98c3f', 15, 15, 2, 1); r('#b0392f', 13, 21, 6, 1); m('#d49a7a', 10, 20, 1, 2); r('#ff4b5f', 21, 3, 4, 3); r('#ffd34d', 22, 4, 1, 1); },
  kuro(r, m) { r('#1c1a26', 4, 24, 24, 8); r('#c3382c', 14, 24, 4, 8); r('#c99468', 9, 9, 14, 16); r('#17141f', 8, 4, 16, 6); r('#17141f', 14, 1, 4, 4); r('#c3382c', 8, 9, 16, 2); m('#17141f', 10, 14, 5, 1); m('#1d1526', 11, 16, 3, 1); r('#e6e2ea', 11, 20, 10, 2); r('#e6e2ea', 13, 22, 6, 6); m('#e6e2ea', 10, 21, 2, 3); r('#a3543f', 21, 11, 1, 6); },
  dj(r, m) { r('#2b1c5c', 5, 25, 22, 7); r('#8a5640', 9, 9, 14, 16); r('#ed6cc7', 8, 3, 16, 6); r('#ed6cc7', 12, 1, 10, 4); r('#ff9de0', 14, 2, 5, 2); r('#4ffbe0', 8, 14, 16, 5); r('#0e2a3f', 9, 15, 14, 3); r('#fff', 10, 15, 3, 1); m('#20203a', 5, 11, 4, 9); m('#4ffbe0', 5, 13, 1, 5); r('#20203a', 7, 4, 18, 2); r('#fff', 13, 21, 6, 2); r('#5c2f22', 13, 23, 6, 1); },
  vexa(r, m) { r('#c22f4d', 5, 25, 22, 7); r('#fff', 14, 25, 4, 7); r('#f2cda6', 9, 9, 14, 16); r('#ffe14f', 7, 5, 18, 6); r('#ffe14f', 17, 1, 9, 6); r('#ffe14f', 5, 8, 4, 12); r('#fff6b0', 12, 5, 8, 2); m('#1d1526', 10, 13, 5, 1); m('#fff', 11, 15, 4, 3); m('#c22f4d', 13, 15, 2, 3); r('#8a2436', 13, 21, 7, 2); r('#fff', 14, 21, 5, 1); r('#4ffbe0', 9, 19, 3, 1); r('#4ffbe0', 10, 20, 1, 2); },
  exe(r, m) { r('#141a3d', 3, 25, 26, 7); r('#2a3470', 8, 8, 16, 18); r('#2a3470', 5, 13, 6, 9); r('#3d4a9c', 9, 8, 14, 3); m('#3d4a9c', 9, 3, 3, 6); r('#4ffbe0', 9, 13, 14, 3); r('#fff', 17, 13, 3, 3); r('#0c1030', 6, 18, 14, 5); for (let i = 0; i < 5; i++) r(i % 2 ? '#ed6cc7' : '#4ffbe0', 7 + i * 3, 19, 1, 3); r('#ed6cc7', 24, 9, 2, 14); m('#4ffbe0', 5, 28, 4, 1); },
  tick(r, m) { r('#4f6a72', 2, 25, 13, 7); r('#a24f34', 17, 25, 13, 7); for (const [x, c, d] of [[2, '#e6b45a', '#8a5a22'], [17, '#c9d2d8', '#5f6b74']]) { r(d, x, 9, 13, 16); r(c, x + 1, 10, 11, 14); r('#fff8e0', x + 2, 12, 9, 9); r('#1d1526', x + 4, 14, 1, 3); r('#1d1526', x + 8, 14, 1, 3); r(d, x + 5, 6, 3, 3); r('#1d1526', x + 4, 19 - (x > 9), 5, 1); } r('#1d1526', 20, 13, 3, 1); r('#ffce75', 13, 28, 6, 2); },
  brass(r, m) { r('#5c2a4f', 3, 24, 26, 8); r('#e8bd62', 11, 23, 10, 3); r('#f0d0b0', 10, 9, 12, 15); r('#7a2f3f', 7, 5, 18, 6); m('#7a2f3f', 6, 8, 4, 12); r('#e8bd62', 9, 3, 14, 3); m('#e8bd62', 9, 0, 2, 4); r('#e8bd62', 15, 0, 2, 4); r('#ff4b5f', 15, 4, 2, 1); m('#1d1526', 11, 14, 4, 1); m('#3f8a6a', 12, 16, 2, 2); r('#e8bd62', 17, 14, 6, 1); r('#e8bd62', 17, 14, 1, 5); r('#e8bd62', 22, 14, 1, 5); r('#e8bd62', 17, 19, 6, 1); r('#b02a48', 14, 21, 4, 1); r('#5c2430', 19, 21, 1, 1); },
  father(r, m) { r('#171419', 2, 24, 28, 8); r('#e6dfd0', 13, 24, 6, 8); r('#8a1f2b', 14, 25, 4, 3); r('#171419', 7, 1, 18, 6); r('#a2683a', 7, 6, 18, 2); r('#171419', 4, 8, 24, 2); r('#d9a54a', 8, 10, 16, 15); r('#fff4d6', 10, 11, 12, 12); for (const [x, y] of [[15, 11], [21, 16], [15, 22], [10, 16]]) r('#8a5a22', x, y, 2, 1); m('#1d1526', 12, 15, 2, 2); r('#1d1526', 15, 14, 1, 4); r('#1d1526', 16, 17, 3, 1); r('#5a3a1c', 12, 19, 8, 2); m('#5a3a1c', 11, 20, 2, 2); },
  house(r, m) { r('#2a0f38', 3, 2, 26, 30); r('#5b1a63', 1, 0, 30, 6); r('#ffce5a', 5, 2, 22, 2); r('#0c0518', 5, 8, 22, 16); m('#ff2d78', 7, 11, 6, 2); m('#ff2d78', 8, 13, 5, 2); m('#fff', 11, 12, 1, 2); r('#ff2d78', 9, 20, 14, 1); for (let i = 0; i < 7; i++) r('#ff2d78', 9 + i * 2, 21 - i % 2 * 2, 1, 1); r('#5b1a63', 3, 25, 26, 4); r('#ff4b5f', 7, 26, 3, 2); r('#4ffbe0', 12, 26, 3, 2); r('#ffd34d', 17, 26, 3, 2); r('#17081f', 23, 25, 2, 3); },
  taurus(r, m) { r('#2a1c14', 2, 25, 28, 7); r('#7a2b22', 7, 8, 18, 18); m('#e8b04a', 4, 2, 3, 7); r('#e8b04a', 8, 4, 16, 3); for (let i = 0; i < 4; i++) r('#e8b04a', 9 + i * 4, 1, 2, 3); m('#fff6c0', 9, 14, 4, 3); m('#1d1526', 11, 15, 2, 2); r('#55606f', 12, 21, 8, 2); r('#ffce5a', 14, 22, 4, 1); }
};
function drawFace(canvas, id, backdrop = '#241a33') {
  if (id === 'you') id = myFace();
  // The four real portraits keep every pixel, at their own size.
  const real = family[/^f\d$/.test(id) ? id[1] : -1];
  canvas.classList.toggle('real', Boolean(real));
  if (real) {
    if (!real.image.complete) { real.image.addEventListener('load', () => drawFace(canvas, id), { once: true }); return; }
    canvas.width = canvas.height = 40; const c = canvas.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(real.image, 0, 0); return;
  }
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const r = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  const m = (color, x, y, w, h) => { r(color, x, y, w, h); r(color, 32 - x - w, y, w, h); };
  r(backdrop, 0, 0, 32, 32);
  ctx.globalAlpha = .18;
  for (let i = -32; i < 32; i += 8) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(i, 32); ctx.lineTo(i + 32, 0); ctx.lineTo(i + 36, 0); ctx.lineTo(i + 4, 32); ctx.fill(); }
  ctx.globalAlpha = 1;
  if (People.valid(id)) People.draw(ctx, id, 16, 57);
  else if (faces[id]) faces[id](r, m);
  else { const letter = { 1: 'p', 2: 'n', 3: 'r', 4: 'q', w: 'K', b: 'k' }[id], sprite = document.createElement('canvas'); paintIcon(sprite, letter); ctx.drawImage(sprite, 7, 6); }
}

// A chunky 5 by 7 arcade font for the logo and announcer calls.
const glyphs = Object.fromEntries(('¡00100000000010000100001000010000100 ,00000000000000000000001000010001000 Ü01010000001000110001100011000101110 A01110100011000111111100011000110001 B11110100011000111110100011000111110 C01110100011000010000100001000101110 D11110100011000110001100011000111110 E11111100001000011110100001000011111 F11111100001000011110100001000010000 G01110100011000010111100011000101111 H10001100011000111111100011000110001 I11111001000010000100001000010011111 J00111000100001000010000101001001100 K10001100101010011000101001001010001 L10000100001000010000100001000011111 M10001110111010110101100011000110001 N10001110011010110011100011000110001 O01110100011000110001100011000101110 P11110100011000111110100001000010000 Q01110100011000110001101011001001101 R11110100011000111110101001001010001 S01111100001000001110000010000111110 T11111001000010000100001000010000100 U10001100011000110001100011000101110 V10001100011000110001100010101000100 W10001100011000110101101011101110001 X10001100010101000100010101000110001 Y10001100010101000100001000010000100 Z11111000010001000100010001000011111 ' +
  '001110100011001110101110011000101110 100100011000010000100001000010001110 201110100010000100010001000100011111 311111000100010000010000011000101110 400010001100101010010111110001000010 511111100001111000001000011000101110 600110010001000011110100011000101110 711111000010001000100010000100001000 801110100011000101110100011000101110 901110100011000101111000010001001100 !00100001000010000100001000000000100 ?01110100010000100010001000000000100 -00000000000000011111000000000000000 +00000001000010011111001000010000000 .00000000000000000000000000110001100 \'00100001000010000000000000000000000 &01100100101010001000101011001001101').split(' ').map(entry => [entry[0], entry.slice(1)]));
function drawWords(canvas, text, { size = 6, top = '#fffbe0', bottom = '#ffb52e', edge = '#7a1f3d', dark = '#160b1c', depth = 1 } = {}) {
  const letters = [...text.toUpperCase()], cell = size, pad = 2;
  canvas.width = (letters.length * 6 - 1 + pad * 2) * cell;
  canvas.height = (7 + pad * 2 + depth) * cell;
  const ctx = canvas.getContext('2d');
  const each = draw => letters.forEach((letter, i) => [...(glyphs[letter] || '')].forEach((bit, n) => { if (bit === '1') draw((i * 6 + n % 5 + pad) * cell, (Math.floor(n / 5) + pad) * cell, Math.floor(n / 5)); }));
  ctx.fillStyle = dark; each((x, y) => ctx.fillRect(x - cell, y - cell, cell * 3, cell * (3 + depth)));
  ctx.fillStyle = edge; each((x, y) => ctx.fillRect(x, y, cell, cell * (1 + depth)));
  const mix = (a, b, t) => 'rgb(' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)).join() + ')';
  each((x, y, row) => { ctx.fillStyle = mix(top, bottom, row / 6); ctx.fillRect(x, y, cell, cell); });
}
