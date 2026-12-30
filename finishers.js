// The second, sillier final move of every piece. Each one is drawn from its time alone, like fighters.js.
// name: for the menu    title: the two lines of the banner    hit: when the big blow lands    time: how long it runs
// cues: [second, sound, detail]    draw(t, foe): the scene, always from left to right    words(t, turn, edge): text, never mirrored
const Finishers = (() => {
  const { W, H, FLOOR, box, disc, text, boom, debris, spark, shadow, stamp, poses, mix, clamp, part, dojo, icon, red, ice, crowd, speedLines, flat, foreground, bars, canvas } = Fighters.kit;
  const LEAD = .85, step = (t, rate = 12) => Math.floor(t * rate) % 2, green = { top: '#eaffdf', bottom: '#5fd86a', edge: '#0f4a2a' };
  // Turns are cut into eight, like hand-drawn frames.
  const turn8 = a => Math.round(a / .785) * .785;
  const body = (letter, pose, x, up = 0, look = {}) => { if (up < 150) shadow(x, Math.max(6, 20 - up * .1)); stamp(letter, pose, poses[pose], x, up, look); };
  const run = t => step(t, 14) ? 'run1' : 'run2';
  // The owner of the arcade: his own pixel portrait on a running, punching body.
  const sizes = { leg: 15, torso: 19 };
  function yogi(pose, x, up = 0, face = 1, ghost = '') {
    const p = poses[pose], g = canvas(), drop = Math.max(Math.cos(p[5]) + Math.cos(p[6]), Math.cos(p[7]) + Math.cos(p[8])) * sizes.leg, nx = x + face * Math.sin(p[0]) * sizes.torso, ny = FLOOR - up - drop - 2 - Math.cos(p[0]) * sizes.torso;
    body('N', pose, x, up, { face, headless: true, ...ghost && { ghost } });
    const head = ghost ? null : family[0]?.figure(); if (!head) return;
    g.save(); g.imageSmoothingEnabled = false; g.translate(Math.round(nx), Math.round(ny)); if (face < 0) g.scale(-1, 1); g.drawImage(head, 0, 0, 40, 28, -21, -25, 40, 28); g.restore();
  }
  // Bits that fly off, land, and slide over the floor until they stop.
  function slide(age, x, count, colors) {
    if (age < 0) return;
    for (let i = 0; i < count; i++) {
      const r = n => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); }, way = r(1) < .5 ? -1 : 1, fast = 60 + r(2) * 190, rise = 90 + r(3) * 190, land = rise / 230 + .28, floor = FLOOR + 2 + r(4) * 22, size = 2 + Math.floor(r(5) * 5), color = colors[i % colors.length];
      const air = Math.min(age, land), high = 46 + rise * air - 230 * air * air, after = Math.max(0, age - land), glide = fast * .85 * (1 - Math.exp(-after * 2.6)) / 2.6, px = x + way * (fast * air + glide);
      if (after > 0) { const long = Math.min(26, fast * .16 * Math.exp(-after * 2.6)); box('#ffe9b0', way > 0 ? px - long : px + size, floor + size - 1, long, 1); box(color, px, floor, size, size); box('#ffffff', px, floor, 1, 1); }
      else box(color, px, Math.min(floor, FLOOR - high), size, size);
    }
  }
  const bits = ['#93d5ef', '#647dc2', '#3f7f86', '#ffe45e', '#ff5f6d', '#ffffff'], FX = 226;

  const list = {
    // --- King: he turns into the owner, tackles, and throws ten punches. ---
    k: {
      name: 'Te Cagaste, Güey', title: ['¡TE CAGASTE,', 'GÜEY!'], hit: 3.7, time: 5.9,
      cues: [[.42, 'smash', .6], [.45, 'rise'], [.95, 'roll'], [.6, 'line'], [1.42, 'smash', 1], ...Array.from({ length: 10 }, (_, i) => [1.75 + i * .15, 'jab', 1 + i % 8]), [3.4, 'windup'], [3.7, 'smash', 2], [3.95, 'cheer', 2], [4.15, 'laugh']],
      draw(t, foe) {
        const x = t < .9 ? 98 : mix(98, 196, part(t, .9, 1.35)), lying = t > 1.42 && t < 3.3;
        if (t < 3.7) {
          if (lying) { const n = Math.floor((t - 1.75) / .15), jolt = t > 1.75 && t < 3.25 ? (n % 2 ? 2 : -2) : 0; body(foe, 'fall', FX + 6 + jolt, 0, { face: -1, mood: 'hurt', spin: -.785 }); }
          else body(foe, t < 1.42 ? t > .5 ? 'shock' : 'idle' : 'hurt', FX + (t > 3.3 ? Math.round(Math.sin(t * 60)) : 0), 0, { face: -1, mood: t < .5 ? 'mad' : t > 3.3 ? 'hurt' : 'shock' });
        }
        if (t < .46) body('K', t > .2 ? 'win' : 'idle', 98 + (t > .2 ? Math.round(Math.sin(t * 90)) * 2 : 0), 0, { white: t > .34 && step(t, 20) && !progress.settings.calm ? 1 : 0 });
        else if (t < .9) yogi(t < .7 ? 'win' : 'brace', 98);
        else if (t < 1.35) { for (let i = 3; i > 0; i--) yogi(run(t - i * .03), x - i * 13, 0, 1, ['#ffe45e', '#ff8a3c', '#c42f45'][i - 1]); yogi(run(t), x); }
        else if (t < 1.62) yogi('dive', mix(196, FX - 6, part(t, 1.35, 1.5)), 16 * (1 - part(t, 1.42, 1.6)));
        else if (t < 3.3) { const n = Math.floor((t - 1.75) / .15); yogi(t < 1.75 || (t - 1.75) % .15 < .06 ? 'hammer' : 'hammer2', FX - 22, 5); if (t > 1.75 && t < 3.25) spark((t - 1.75) % .15, 0, FX + 14 + n % 3 * 6, FLOOR - 16 - n % 2 * 7, 1.2); }
        else yogi(t < 3.62 ? 'crouch' : t < 4.5 ? 'upper2' : 'win', FX - 32, t > 3.62 && t < 4.2 ? Math.sin(part(t, 3.62, 4.2) * Math.PI) * 26 : 0);
        boom(t, .42, 98, 112, 1.1); boom(t, 3.7, FX, 108, 2.4); boom(t, 3.85, FX + 22, 88, 1.2); slide(t - 3.7, FX, 70, bits);
        return t > 3.7 && t < 4.1 ? 9 : t > 1.42 && t < 1.6 ? 6 : t > 1.75 && t < 3.25 ? 2 : 0;
      },
      words(t, turn, edge) {
        // The owner says it himself: voices.js, on the 'line' cue. The laugh comes after the blast.
        if (t > .6 && t < 1.75) { const big = edge ? 1 : 2; text('¡TE CAGASTE,', 160, 40, big + (t % .16 < .08 && t < .9 ? 1 : 0), {}); if (t > 1.1) text('GÜEY!', 160, 66, big + 1, red); }
        if (t > 1.75 && t < 3.25) { const n = Math.floor((t - 1.75) / .15); text(String(n + 1), turn(FX - 100), 60, 5, red); text('POOF!', turn(FX + [-30, 26, 0][n % 3]), 82 - n % 2 * 16, 2, ice); }
        if (t > 3.7 && t < 4.5) text('KA-POOF!', 160, 48, edge ? 3 : 4, {});
      }
    },
    // --- Pawn: strolls past, pulls down the trousers, and kicks. ---
    p: {
      name: 'En Pants-ant', title: ['EXCUSE ME,', 'SIR...'], hit: 3.05, time: 4.9,
      cues: [[.1, 'hop'], [.4, 'hop'], [.7, 'hop'], [1.35, 'nope'], [1.4, 'boo'], [1.95, 'windup'], [2.1, 'smash', 1], [2.45, 'land', 'r'], [2.75, 'land', 'r'], [3.05, 'smash', 2], [3.3, 'cheer', 2]],
      draw(t, foe) {
        const me = t < 1.1 ? mix(98, 262, part(t, 0, 1.1)) : 262, up = t < 1.1 ? Math.abs(Math.sin(t * 9)) * 5 : 0;
        // Kicked away, off both walls, and head first into the floor.
        const path = [[2.1, FX, 0], [2.45, 50, 70], [2.75, 276, 96], [3.05, 150, 0]]; let i = 0; while (i < 3 && t >= path[i + 1][0]) i++;
        const a = path[i], b = path[Math.min(3, i + 1)], k = part(t, a[0], b[0]);
        if (t < 2.1) body(foe, t < 1.35 ? 'idle' : t < 1.7 ? 'shock' : 'fold', FX, 0, { face: t < 1.35 && t > .6 ? 1 : -1, mood: t < 1.35 ? 'mad' : 'shock', bare: t >= 1.35 });
        else if (t < 3.05) stamp(foe, 'tuck', poses.tuck, mix(a[1], b[1], k), mix(a[2], b[2], k), { spin: turn8(t * 22), mood: 'shock', bare: true });
        else if (t < 4.15) { shadow(150, 22); stamp(foe, step(t, 9) ? 'run1' : 'run2', poses[step(t, 9) ? 'run1' : 'run2'], 150, -26, { spin: 3.142, bare: true }); box('#3a1722', 128, FLOOR, 44, 34); box('#1d1020', 134, FLOOR, 32, 4); }
        body('P', t < 1.1 ? run(t * .7) : t < 1.35 ? 'crouch' : t < 1.9 ? 'win' : t < 2.1 ? 'brace' : t < 2.4 ? 'kick' : t < 3.1 ? 'idle' : 'win', me, up, { face: t < 1.1 ? 1 : -1, mood: t < 1.9 || t > 3 ? 'happy' : 'mad' });
        if (t < 1.1) for (let n = 0; n < 3; n++) { const q = (t * 1.6 + n / 3) % 1; box('#ffe45e', me + 12 + q * 16, 98 - q * 26, 3, 3); box('#ffe45e', me + 14 + q * 16, 90 - q * 26, 1, 9); }
        boom(t, 2.1, FX, 122, .9); boom(t, 2.45, 44, 90, .7); boom(t, 2.75, 282, 64, .7); debris(t, 3.05, 150, 146, 50, ['#6a4a3a', '#8c6248', '#4a2a22'], { speed: 170, size: 5, lift: 1.4 }); boom(t, 4.15, 150, 122, 2); slide(t - 4.15, 150, 40, bits);
        return t > 3.05 && t < 3.3 || t > 4.15 && t < 4.4 ? 8 : 0;
      },
      words(t, turn) { if (t > .3 && t < 1.1) text('LA LA LA...', turn(mix(110, 250, part(t, 0, 1.1))), 72, 1, ice); if (t > 1.35 && t < 2) text('OOPS!', turn(FX), 62, 3, red); if (t > 3.3 && t < 4.1) text('BLUB?', turn(150), 84, 2, ice); }
    },
    // --- Knight: a rodeo on the rival's shoulders, then a pile driver. ---
    n: {
      name: 'Reverse Rodeo', title: ['HORSE RIDES', 'YOU!'], hit: 3, time: 4.7,
      cues: [[.05, 'hop'], [.4, 'land', 'n'], [.5, 'voice', ['n', 1]], [.8, 'hop'], [1.15, 'hop'], [1.5, 'hop'], [1.85, 'hop'], [2.2, 'hop'], [2.45, 'windup'], [3, 'smash', 2], [3.25, 'cheer', 2]],
      draw(t, foe) {
        const wild = part(t, .4, .7), x = t < .4 ? FX : 176 + Math.cos(t * 5) * 62 * wild + (1 - wild) * 40, way = Math.sin(t * 5) > 0 ? -1 : 1, buck = Math.abs(Math.sin(t * 11)) * 9;
        if (t < .4) { body(foe, 'shock', FX, 0, { face: -1, mood: 'shock' }); body('N', 'flip', mix(98, FX, part(t, .05, .4)), Math.sin(part(t, .05, .4) * 1.9) * 66, {}); }
        else if (t < 2.45) { shadow(x, 24); stamp(foe, run(t), poses[run(t)], x, buck, { face: way, mood: 'shock' }); stamp('N', step(t, 5) ? 'win' : 'crouch', poses[step(t, 5) ? 'win' : 'crouch'], x, buck + 46, { face: way, mood: 'happy' }); if (step(t, 8)) box('#ffffff', x - way * 24, FLOOR - 6, 8, 4); }
        else if (t < 3) { const k = part(t, 2.45, 2.8), fall = part(t, 2.8, 3) ** 2, up = 96 * Math.sin(k * 1.57) * (1 - fall), px = mix(200, 160, k); shadow(160, 14 + fall * 20); stamp(foe, 'shock', poses.shock, px, up - 6, { spin: 3.142, mood: 'shock' }); stamp('N', 'tuck', poses.tuck, px, up + 34, { mood: 'mad' }); }
        else { const age = t - 3; if (age < 1) flat(160, () => stamp(foe, 'hurt', poses.hurt, 160, 0, { mood: 'hurt' }), Math.sin(age * 20) * .15 * (1 - age)); body('N', age < .3 ? 'crouch' : 'win', 160 + (age < .3 ? 0 : 44), age < .3 ? 14 : 0, { mood: 'happy' }); boom(t, 4, 160, 140, 1.6); slide(t - 4, 160, 36, bits); }
        boom(t, 3, 160, 132, 2); debris(t, 3, 160, 146, 50, ['#8c6248', '#6a4a3a', '#ffe45e'], { speed: 200, size: 5, lift: 1.5 });
        return t > 3 && t < 3.3 ? 9 : t > .4 && t < 2.45 ? 1 : 0;
      },
      words(t) { if (t > .55 && t < 2.4) text(['YEE-HAW!', 'GIDDY UP!', 'WHOA!'][Math.floor((t - .55) / .65) % 3], 160, 34, 3); if (t > 3 && t < 3.9) text('8 SECONDS!', 160, 48, 3, green); }
    },
    // --- Bishop: folds the rival into a ball and goes bowling. ---
    b: {
      name: 'Holy Roller', title: ['BOWLING', 'NIGHT!'], hit: 2.35, time: 4.4,
      cues: [[.3, 'swing', true], [.5, 'land', 'p'], [.7, 'land', 'p'], [.9, 'land', 'p'], [1.35, 'windup'], [1.6, 'roll'], [1.7, 'tension'], [2.35, 'smash', 2], [2.45, 'castle'], [2.7, 'cheer', 2], [2.75, 'win']],
      draw(t, foe) {
        const rolled = t > 1.6, bx = rolled ? mix(126, 250, part(t, 1.6, 2.35)) : 126, pins = [[250, 0], [266, 1], [282, 2], [258, 3], [274, 4]];
        for (let y = 0; y < 3; y++) box(['#c79a62', '#e6c48a', '#c79a62'][y], 0, FLOOR + 2 + y * 9, W, 8);
        for (const [x, i] of pins) if (t < 2.35) body('p', 'idle', x, i > 2 ? 5 : 0, { face: -1, mood: t > 1.6 ? 'shock' : 'mad' }); else { const age = t - 2.35; if (age < 1.2) stamp('p', 'fall', poses.fall, x + (i - 1.6) * 70 * age, Math.max(0, (190 + i * 26) * age - 210 * age * age), { spin: turn8(age * (9 + i)), mood: 'shock' }); }
        if (t < .5) body(foe, t < .3 ? 'idle' : 'fold', 140, 0, { face: -1, mood: t < .3 ? 'mad' : 'shock' });
        else if (t < 2.35) { const s = rolled ? turn8((t - 1.6) * 24) % 6.28 : 0; shadow(bx, 16); stamp(foe, 'tuck', poses.tuck, bx + 20 * Math.sin(s), rolled ? 20 * Math.cos(s) - 18 : t < 1.1 ? step(t, 10) * 3 : 8, { spin: s, mood: 'shock' }); }
        body('B', t < .3 ? 'brace' : t < 1.1 ? step(t, 10) ? 'hammer' : 'hammer2' : t < 1.4 ? 'aim' : t < 1.6 ? 'upper' : t < 2.35 ? 'sweep' : 'win', t < 1.1 ? 108 : 98, 0, { mood: t > 2.35 ? 'happy' : 'mad' });
        if (rolled && t < 2.35) for (let i = 1; i < 6; i++) box('#ffffff', bx - 14 - i * 11, FLOOR - 6 - i % 3 * 9, 8, 2);
        boom(t, 2.35, 262, 118, 2.2); boom(t, 2.5, 284, 98, 1.2); slide(t - 2.35, 262, 50, bits);
        return t > 2.35 && t < 2.7 ? 9 : rolled && t < 2.35 ? 1 : 0;
      },
      words(t, turn, edge) { if (t > .45 && t < 1.1) text('FOLD. FOLD. FOLD.', 160, 52, 1, ice); if (t > 1.65 && t < 2.35) text('...', 160, 48, 4); if (t > 2.4 && t < 3.8) { text('X', 160 - 60, 44, 4, red); text('X', 160, 44, 4, red); text('X', 160 + 60, 44, 4, red); text('STRIKE!', 160, 82, edge ? 3 : 4); } }
    },
    // --- Rook: grabs the feet, spins, and lets go. ---
    r: {
      name: 'Tower Airlines', title: ['NOW', 'BOARDING!'], hit: 4.05, time: 5.7,
      cues: [[.3, 'land', 'r'], [.5, 'swing', true], [.9, 'swing', true], [1.2, 'swing', true], [1.45, 'swing', true], [1.65, 'swing', true], [1.85, 'swing', true], [2.05, 'power'], [2.75, 'blip', 3], [3.2, 'rewind'], [4.05, 'smash', 2], [4.3, 'cheer', 2]],
      draw(t, foe) {
        const cx = 160, spin = t < .5 ? 0 : (t - .5) ** 2 * 7.4, a = spin, flown = t > 2.05;
        const them = () => { if (t < .3) body(foe, 'idle', FX, 0, { face: -1, mood: 'shock' }); else if (t < .5) body(foe, 'fall', mix(FX, 214, part(t, .3, .5)), 4, { mood: 'shock' }); else if (!flown) { const px = cx + Math.cos(a) * 62; shadow(px, 12); stamp(foe, 'fall', poses.fall, px, 34 + Math.sin(a) * -10, { face: Math.cos(a) > 0 ? 1 : -1, spin: -1.571, mood: 'shock' }); } };
        const mine = () => body('R', t < .3 ? 'dash' : t < .5 ? 'crouch' : !flown ? 'aim' : t < 3.4 ? 'win' : t < 4.05 ? 'shock' : 'win', t < .3 ? mix(98, cx, part(t, 0, .3)) : cx, 0, { face: t > .5 && !flown ? Math.cos(a) > 0 ? 1 : -1 : 1, mood: flown ? 'happy' : 'mad' });
        if (t > .5 && !flown) for (let i = 0; i < 26; i++) { const b = a - i * .11; box(i < 9 ? '#ffffff' : '#7de8ff', cx + Math.cos(b) * 74, FLOOR - 52 + Math.sin(b) * 12, 4 - i * .1, 2); }
        if (Math.sin(a) < 0) { them(); mine(); } else { mine(); them(); }
        if (flown && t < 2.75) { const k = part(t, 2.05, 2.75), s = 1 - k * .8; stamp(foe, 'fall', poses.fall, mix(210, 272, k), mix(40, 128, k), { spin: turn8(k * 14), scale: Math.max(.25, Math.round(s * 8) / 8), mood: 'shock' }); }
        const star = part(t, 2.75, 3.1); if (star > 0 && star < 1) { const s = Math.sin(star * Math.PI) * 14; box('#fff', 274 - s, 22, s * 2, 2); box('#fff', 273, 23 - s, 2, s * 2); disc('#ffe45e', 274, 23, s * .3); }
        if (t > 3.6 && t < 4.05) { const k = part(t, 3.6, 4.05); shadow(236, 10 + k * 18); stamp(foe, 'shock', poses.shock, 236, 170 * (1 - k * k), { spin: 3.142, mood: 'shock' }); }
        boom(t, 4.05, 236, 128, 2.3); debris(t, 4.05, 236, 146, 50, ['#8c6248', '#6a4a3a', '#4a2a22'], { speed: 200, size: 5, lift: 1.5 }); slide(t - 4.05, 236, 50, bits);
        return t > 4.05 && t < 4.4 ? 10 : t > 1.3 && !flown ? 2 : 0;
      },
      words(t, turn) { if (t > .55 && t < 2.05) text('ROUND ' + (Math.floor((t - .5) ** 2 * 7.4 / 6.283) + 1) + '!', 160, 42, 3); if (t > 2.05 && t < 2.8) text('BYE!', turn(110), 52, 4, ice); if (t > 3.2 && t < 4) text('...ARRIVALS', turn(210), 40, 2, green); }
    },
    // --- Queen: twelve slaps and a blown kiss. ---
    q: {
      name: 'Kiss Goodbye', title: ['TWELVE SLAPS,', 'ONE KISS!'], hit: 3.35, time: 5,
      cues: [[0, 'swing', true], ...Array.from({ length: 12 }, (_, i) => [.35 + i * .13, 'jab', 1 + i % 8]), [2.3, 'select'], [2.6, 'combo', 4], [3.35, 'smash', 2], [3.6, 'cheer', 2]],
      draw(t, foe) {
        const n = Math.floor((t - .35) / .13), slaps = t > .35 && n < 12, x = t < .3 ? mix(98, 190, part(t, 0, .3)) : t < 2.1 ? 190 : mix(190, 118, part(t, 2.1, 2.35));
        if (t < 3.35) body(foe, slaps ? n % 2 ? 'reel' : 'fold' : t < .35 ? 'idle' : 'shock', FX + (slaps ? (n % 2 ? 3 : -3) : t > 1.9 ? Math.round(Math.sin(t * 8) * 4) : 0), 0, { face: slaps && n % 2 ? 1 : -1, mood: t < .35 ? 'mad' : t > 2.6 ? 'happy' : 'hurt' });
        body('Q', t < .3 ? 'dash' : slaps ? (t - .35) % .13 < .065 ? 'punch' : 'upper' : t < 2.35 ? 'flip' : t < 2.6 ? 'brace' : t < 3.35 ? 'aim' : 'win', x, t > 2.1 && t < 2.35 ? 16 : 0, { mood: t > 2.3 ? 'happy' : 'mad' });
        if (slaps) spark((t - .35) % .13, 0, FX - 4, 92, 1.1, '#ff9cc4');
        if (t > 2.6 && t < 3.35) { const k = part(t, 2.6, 3.35), hx = mix(136, FX, k), hy = 92 + Math.sin(k * 9) * 7, s = 5 + step(t, 6); disc('#ff4b8b', hx - s * .7, hy, s); disc('#ff4b8b', hx + s * .7, hy, s); for (let i = 0; i <= s * 1.7; i++) box('#ff4b8b', hx - s * 1.7 + i, hy + i * .95, (s * 1.7 - i) * 2 + 1, 1); box('#ffffff', hx - s, hy - 2, 2, 2); }
        boom(t, 3.35, FX, 108, 2.4); debris(t, 3.35, FX, 108, 70, ['#ff4b8b', '#ff9cc4', '#ffffff'], { speed: 220, life: 1.6, size: 6, lift: 1.7 }); slide(t - 3.35, FX, 40, ['#ff4b8b', '#ff9cc4', ...bits]);
        return t > 3.35 && t < 3.7 ? 9 : slaps ? 1 : 0;
      },
      words(t, turn) { if (t > .35 && t < 1.95) text(String(Math.min(12, Math.floor((t - .35) / .13) + 1)), turn(120), 58, 5, red); if (t > 2.6 && t < 3.3) text('MWAH!', turn(130), 60, 3, { top: '#ffffff', bottom: '#ff4b8b', edge: '#5c1036' }); }
    }
  };
  const time = piece => LEAD + list[piece].time;
  function cues(piece) { const take = piece === 'k' ? Voices.pick() : 0; return list[piece].cues.map(([at, name, detail]) => [at + LEAD, name, name === 'line' || name === 'laugh' ? take : detail]); }
  function draw(piece, { foe, mirror, edge }, real) {
    const move = list[piece], t = real - LEAD, g = canvas(), turn = x => mirror ? W - x : x, done = t >= move.hit, hero = piece.toUpperCase(), calm = progress.settings.calm;
    g.drawImage(dojo(), 0, 0); crowd(real, done ? 'w' : '');
    g.save(); if (mirror) { g.translate(W, 0); g.scale(-1, 1); }
    let shake = 0;
    if (t < 0) { g.globalAlpha = .8; box('#0a0512', 0, 0, W, H); g.globalAlpha = 1; speedLines(real, '#c42f45', 34); body(foe, 'idle', FX, 0, { face: -1 }); body(hero, 'brace', 98); } else shake = move.draw(t, foe);
    g.restore(); foreground(real, done); bars(...(mirror ? [foe, hero] : [hero, foe]), ...(mirror ? [done ? 0 : .4, .7] : [.7, done ? 0 : .4]), 0, edge);
    if (t < 0) {
      const k = part(real, 0, .2) * (1 - part(real, .72, LEAD)), wide = W * k; box('#3a0a20', 0, 56, wide, 68); box('#ffe45e', 0, 54, wide, 3); box('#ffe45e', 0, 123, wide, 3);
      if (k > .9) { const size = line => Math.min(4, Math.floor((edge ? 226 : 300) / (line.length * 6 + 2))); text(move.title[0], 160, 76, Math.max(1, Math.min(3, size(move.title[0])))); text(move.title[1], 160, 104, Math.max(1, size(move.title[1])), red); }
    } else move.words(t, turn, edge);
    if (done && t < move.hit + .05 && !calm) { g.globalCompositeOperation = 'difference'; box('#fff', 0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
    return calm ? 0 : shake;
  }
  return { list, time, cues, draw };
})();
