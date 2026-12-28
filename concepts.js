// Fight Cam: three moving concepts for what captures could become. Nothing here touches a real match.
// Every frame is drawn from the time alone, at 320 by 180 pixels, on the board pieces' own artwork.
const Concepts = (() => {
  const W = 320, H = 180, FLOOR = 150;
  const sheet = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d'); };
  const layer = sheet(), ink = sheet(), backdrops = {}, words = {}, icons = {};
  let ctx, g, calm = false;

  // --- Small tools ---
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const part = (t, a, b) => clamp((t - a) / (b - a));
  const mix = (a, b, k) => a + (b - a) * k;
  const out = k => 1 - (1 - k) ** 3;
  const box = (color, x, y, w, h, to = g) => { to.fillStyle = color; to.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  function disc(color, x, y, r, to = g) { to.fillStyle = color; x = Math.round(x); y = Math.round(y); for (let i = -Math.floor(r); i <= r; i++) { const w = Math.floor(Math.sqrt(r * r - i * i)); to.fillRect(x - w, y + i, w * 2 + 1, 1); } }
  function text(line, x, y, size = 1, look = {}, align = .5) {
    const key = line + size + JSON.stringify(look);
    if (!words[key]) { words[key] = document.createElement('canvas'); drawWords(words[key], line, { size, ...look }); }
    g.drawImage(words[key], Math.round(x - words[key].width * align), Math.round(y - words[key].height / 2));
  }
  const ice = { top: '#f2fdff', bottom: '#48c8ff', edge: '#1c2f7a' }, red = { top: '#ffe3d6', bottom: '#ff4b4b', edge: '#5c1020' };
  function icon(letter) { if (!icons[letter]) { icons[letter] = document.createElement('canvas'); paintIcon(icons[letter], letter); } return icons[letter]; }
  // Hit stop: the clock freezes for a moment on every heavy blow.
  function freeze(t, stops) { for (const [at, length] of stops) { if (t < at) break; if (t < at + length) return at; t -= length; } return t; }

  // --- Effects ---
  function boom(t, at, x, y, size = 1) {
    const age = t - at;
    if (age < 0 || age > 1.1) return;
    if (age < .07 && !calm) disc('#ffffff', x, y, 34 * size);
    for (let i = 0; i < 15; i++) {
      const start = grain(i, 3, 1) * .22, k = (age - start) / .75;
      if (k < 0 || k > 1) continue;
      const angle = grain(i, 1, 1) * 6.283, far = (6 + grain(i, 2, 2) * 24) * size * out(k), px = x + Math.cos(angle) * far, py = y + Math.sin(angle) * far * .8 - k * 22 * size, r = (5 + grain(i, 5, 5) * 9) * size * (k < .25 ? k * 4 : 1 - (k - .25) * .75);
      const tones = k < .3 ? ['#ff9d2e', '#ffe45e', '#ffffff'] : k < .55 ? ['#d8432b', '#ff9d2e', '#ffe45e'] : ['#33232e', '#5b3f45', '#8a5a4c'];
      disc(tones[0], px, py, r); disc(tones[1], px - r * .15, py - r * .2, r * .68); disc(tones[2], px - r * .25, py - r * .35, r * .34);
    }
  }
  function debris(t, at, x, y, count, colors, { speed = 120, life = 1.2, size = 4, lift = 1 } = {}) {
    const age = t - at;
    if (age < 0 || age > life) return;
    for (let i = 0; i < count; i++) {
      const angle = grain(i, 7, 1) * 6.283, v = speed * (.3 + grain(i, 8, 2)), py = y + Math.sin(angle) * v * age * .5 - 90 * lift * age * (.4 + grain(i, 4, 9)) + 210 * age * age, s = size * (.5 + grain(i, 6, 6) * .8);
      box(colors[i % colors.length], x + Math.cos(angle) * v * age, Math.min(FLOOR + 6 + i % 8, py), s, s);
    }
  }
  function spark(t, at, x, y, size = 1, color = '#ffe45e') {
    const k = (t - at) / .16;
    if (k < 0 || k > 1) return;
    for (let i = 0; i < 8; i++) { const angle = i * .785 + .3, near = 5 * size * k, far = (i % 2 ? 13 : 24) * size * (.5 + k * .5); for (let d = near; d < far; d += 1.5) { const w = Math.max(1, (1 - d / far) * 6 * size); box(d < far * .5 ? '#ffffff' : color, x + Math.cos(angle) * d - w / 2, y + Math.sin(angle) * d - w / 2, w, w); } }
  }
  function slash(k, x, y, length, angle, color, width = 5) {
    if (k <= 0 || k >= 1) return;
    const from = clamp(k * 2 - 1), to = clamp(k * 2);
    for (let i = from; i < to; i += 1.5 / length) { const w = Math.sin(i * Math.PI) * width + 1, d = (i - .5) * length; box(color, x + Math.cos(angle) * d - w / 2, y + Math.sin(angle) * d - w / 2, w, w); }
  }
  function speedLines(t, color, count = 26) { for (let i = 0; i < count; i++) { const w = 30 + grain(i, 1, 3) * 80; box(color, W + 80 - ((t * (500 + grain(i, 2, 2) * 500) + i * 71) % (W + 160)), grain(i, 4, 4) * H, w, 1 + i % 2); } }

  // --- Fighters: jointed bodies with a chess piece for a head ---
  // A pose is lean, front arm, back arm, front leg, back leg. Angles start at straight down and grow forward.
  const poses = {
    idle: [.12, .7, 2.1, .35, 1.9, .4, -.1, -.35, -.6], run1: [.4, -.7, .5, .9, 1.9, 1, -.1, -.7, -1.5], run2: [.4, .9, 1.9, -.7, .5, -.6, -1.4, 1, 0],
    dash: [.75, -1, -.6, -1.2, -.7, 1.2, .3, -.9, -1.2], punch: [.4, 1.57, 1.57, -.6, .9, .75, .05, -.75, -.8], kick: [-.45, -.4, .8, -.9, .5, 1.75, 1.65, -.1, -.1],
    upper: [-.15, 2.9, 3, -.4, .7, .5, -.5, -.3, -.8], hurt: [-.55, .3, 1.2, -.3, .5, .6, .2, -.1, -.4], fall: [-1.35, -2.4, -2, -2, -1.7, 1.6, 1.2, 1.2, .8],
    dive: [.3, -1, -.6, -1.3, -.9, 1.25, 1.3, .7, -1.1], flip: [.9, .8, 1.9, .5, 1.7, 1.9, .2, 1.6, -.1], win: [-.05, 2.7, 3.2, .9, -.9, .35, 0, -.35, -.1],
    brace: [.25, 1.3, 2.4, 1.1, 2.3, .7, -.2, -.6, -.9], aim: [.12, 1.5, 1.57, 1.2, 1.8, .5, -.05, -.5, -.7], shock: [-.2, 2.4, 2.8, 2.2, 2.7, .25, 0, -.25, 0]
  };
  // Keys are [time, pose, x, height]. Movement is smooth, but poses only change 15 times a second, like hand-drawn frames.
  function act(t, keys) {
    let i = 0;
    while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const from = keys[i], to = keys[i + 1] || from, k = to === from ? 0 : part(t, from[0], to[0]), snap = out(Math.floor(k * (to[0] - from[0]) * 15 + 1e-6) / Math.max(1, (to[0] - from[0]) * 15));
    return { pose: poses[from[1]].map((v, n) => mix(v, poses[to[1]][n], snap)), x: mix(from[2], to[2], k), up: mix(from[3] || 0, to[3] || 0, k), name: from[1] };
  }
  const builds = {
    n: { head: 12, arm: 13, leg: 15, torso: 19, limb: 7, chest: 14, cloth: ['#8c1f33', '#c42f45', '#ef6a5f'], pants: ['#2b2340', '#463a66', '#6a5a94'], skin: ['#99624b', '#d99956', '#ffd681'], belt: '#ffe45e' },
    r: { head: 9, arm: 17, leg: 12, torso: 26, limb: 11, chest: 27, cloth: ['#33437e', '#5a72b8', '#93b4e6'], pants: ['#1d2450', '#33407a', '#5265a6'], skin: ['#3c4c8c', '#647dc2', '#93d5ef'], belt: '#d6f9ff' },
    p: { head: 6, arm: 9, leg: 9, torso: 13, limb: 6, chest: 12, cloth: ['#4f5a2c', '#7d8a42', '#aebb62'], pants: ['#5b4326', '#86683a', '#b08f55'], skin: ['#99624b', '#d99956', '#ffd681'], belt: '#5b3a22' },
    b: { head: 11, arm: 11, leg: 12, torso: 16, limb: 6, chest: 12, cloth: ['#33437e', '#5a72b8', '#93b4e6'], pants: ['#1d2450', '#33407a', '#5265a6'], skin: ['#3c4c8c', '#647dc2', '#93d5ef'], belt: '#ff5f6d' },
    q: { head: 9, arm: 13, leg: 17, torso: 18, limb: 5, chest: 12, cloth: ['#7a1f5a', '#b83a86', '#f07cc0'], pants: ['#5a1744', '#8c2a66', '#c85a9c'], skin: ['#99624b', '#d99956', '#ffd681'], belt: '#ffe45e' },
    k: { head: 11, arm: 11, leg: 9, torso: 22, limb: 8, chest: 28, cloth: ['#4d1230', '#8c1f3c', '#c93a4f'], pants: ['#d8d8e8', '#f4f4ff', '#ffffff'], skin: ['#3c4c8c', '#647dc2', '#93d5ef'], belt: '#ffe45e' }
  };
  function limb([x, y], angle, length, width, tones, to) {
    const end = [x + Math.sin(angle) * length, y + Math.cos(angle) * length];
    for (const [tone, w, dx, dy] of [[tones[0], width, 0, 0], [tones[1], width - 2, -.5, -.5], [tones[2], Math.max(1, width - 5), -1.5, -1.5]]) for (let i = 0; i <= length; i++) { const k = i / length; disc(tone, mix(x, end[0], k) + dx, mix(y, end[1], k) + dy, w / 2, to); }
    return end;
  }
  function fighter(letter, { pose, x, up = 0 }, { face = 1, mood = 'mad', white = 0, spin = 0, headless = false, bare = false, scale = 1, ghost = 0, gun = false } = {}) {
    const kind = letter.toLowerCase(), b = builds[kind], f = layer;
    f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, W, H); f.imageSmoothingEnabled = false;
    f.translate(Math.round(x), Math.round(FLOOR - up)); f.scale(face * scale, scale);
    if (spin) { f.translate(0, -34); f.rotate(spin); f.translate(0, 34); }
    const [lean, a1, a2, c1, c2, l1, l2, m1, m2] = pose, drop = Math.max(Math.cos(l1) + Math.cos(l2), Math.cos(m1) + Math.cos(m2)) * b.leg, hip = [0, -drop - 2], neck = [Math.sin(lean) * b.torso, hip[1] - Math.cos(lean) * b.torso];
    const cloth = bare ? b.skin : b.cloth, sleeve = kind === 'n' || bare ? b.skin : b.cloth, shoulder = [neck[0], neck[1] + 4], dim = tones => [tones[0], tones[0], tones[1]];
    const arm = (at, one, two, tones, fist) => { const elbow = limb(at, one, b.arm, b.limb, tones, f), hand = limb(elbow, two, b.arm * .8, b.limb - 1, tones, f); disc(fist[0], ...hand, b.limb * .72, f); disc(fist[1], hand[0] - 1, hand[1] - 1, b.limb * .5, f); return hand; };
    const leg = (one, two, tones) => { const knee = limb(hip, one, b.leg, b.limb + 1, tones, f), foot = limb(knee, two, b.leg, b.limb, bare ? b.skin : tones, f); box('#1d1526', foot[0] - 3, foot[1] - 2, b.limb + 5, 5, f); box('#4b3a58', foot[0] - 2, foot[1] - 2, b.limb + 1, 2, f); };
    // A scarf or cape trails behind.
    if (!bare && (kind === 'n' || kind === 'q' || kind === 'k')) for (let i = 0; i < (kind === 'n' ? 20 : 26); i++) { const w = kind === 'n' ? 5 : 8 + i * .3; box(i % 7 > 4 ? b.cloth[0] : b.cloth[1], neck[0] - 5 - i * (kind === 'n' ? 1.1 : .5) - lean * i * .8, neck[1] + 1 + i * (kind === 'n' ? .35 : 1) + Math.sin(clock * 11 - i * .4) * i * .13, w, 4, f); }
    arm([shoulder[0] - 3, shoulder[1]], c1, c2, dim(sleeve), b.skin);
    leg(m1, m2, dim(b.pants));
    limb([hip[0], hip[1] - 1], Math.PI + lean, 0, b.chest, cloth, f);
    limb(hip, Math.PI - lean, b.torso - 3, b.chest, cloth, f);
    if (kind === 'r') for (let i = 0; i < 6; i++) box(b.cloth[0], hip[0] + mix(0, neck[0], i / 6) - 11 + i % 2 * 5, hip[1] - i * 4, 9, 1, f);
    if (bare) { box(b.pants[1], hip[0] - b.chest / 2, hip[1] - 5, b.chest, 12, f); for (const [hx, hy] of [[-9, -2], [-1, 2], [6, -2]]) { box('#ff4b5f', hx, hip[1] + hy, 2, 2, f); box('#ff4b5f', hx + 3, hip[1] + hy, 2, 2, f); box('#ff4b5f', hx, hip[1] + hy + 1, 5, 2, f); box('#ff4b5f', hx + 1, hip[1] + hy + 3, 3, 1, f); } }
    else { box(b.belt, hip[0] - b.chest / 2, hip[1] - 3, b.chest, 3, f); if (kind === 'n') box(b.belt, hip[0] - 7, hip[1], 3, 9, f); }
    leg(l1, l2, b.pants);
    if (!headless) {
      const art = icon(letter), top = 21 - pieceArt[kind].length, tall = b.head + 1, size = 2, hx = neck[0] - 17 + (kind === 'n' ? 3 : 0), hy = neck[1] - tall * size + 3;
      f.save();
      if (kind === 'n') { f.translate(hx + 34, 0); f.scale(-1, 1); f.drawImage(art, 0, top, 17, tall, 0, hy, 34, tall * size); f.restore(); }
      else { f.drawImage(art, 0, top, 17, tall, hx, hy, 34, tall * size); f.restore(); }
      const eyeY = hy + { p: 5, r: 11, b: 14, q: 14, k: 17, n: 9 }[kind], eyes = kind === 'n' ? [neck[0] + 5] : [neck[0] - 2, neck[0] + 5];
      for (const ex of eyes) {
        if (mood === 'hurt') { for (let i = 0; i < 4; i++) { box('#1d1526', ex + i, eyeY + i, 1, 1, f); box('#1d1526', ex + 3 - i, eyeY + i, 1, 1, f); } continue; }
        const big = mood === 'shock' ? 2 : 0;
        box('#fff', ex - big / 2, eyeY - big / 2, 4 + big, 4 + big, f); box('#1d1526', ex + 2, eyeY + 1, 2, 2 + big / 2, f);
        if (mood === 'mad') box('#1d1526', ex - 1, eyeY - 2, 6, 2, f);
      }
      if (kind !== 'n') { if (mood === 'shock' || mood === 'hurt') box('#5c1020', neck[0], eyeY + 6, 6, 5, f); else box(mood === 'happy' ? '#fff' : '#1d1526', neck[0], eyeY + 6, 7, mood === 'happy' ? 3 : 1, f); }
      if (kind === 'p') { box('#4f5a2c', neck[0] - 10, hy + 1, 20, 4, f); box('#7d8a42', neck[0] - 9, hy - 1, 17, 4, f); }
    }
    const hand = arm(shoulder, a1, a2, sleeve, [b.skin[1], b.skin[2]]);
    if (gun) { box('#241c2c', hand[0] - 5, hand[1] - 4, 20, 5, f); box('#6d6a80', hand[0] - 4, hand[1] - 4, 18, 2, f); box('#5b3a22', hand[0] - 3, hand[1], 4, 5, f); }
    f.setTransform(1, 0, 0, 1, 0, 0);
    // A dark outline around the whole body, then the body itself.
    ink.clearRect(0, 0, W, H); ink.globalCompositeOperation = 'source-over'; ink.drawImage(f.canvas, 0, 0); ink.globalCompositeOperation = 'source-in';
    ink.fillStyle = ghost ? ghost : white ? '#fff' : '#140d1a'; ink.fillRect(0, 0, W, H);
    if (ghost) { g.globalAlpha = .4; g.drawImage(ink.canvas, 0, 0); g.globalAlpha = 1; return; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.drawImage(ink.canvas, dx, dy);
    if (!white) g.drawImage(f.canvas, 0, 0);
  }
  const shadow = (x, wide = 22) => { g.globalAlpha = .35; for (let i = -3; i <= 3; i++) box('#000', x - wide * Math.sqrt(1 - i * i / 12), FLOOR + 3 + i, wide * 2 * Math.sqrt(1 - i * i / 12), 1); g.globalAlpha = 1; };

  // --- Backdrops, painted once ---
  function backdrop(name, paint) { if (!backdrops[name]) { const c = sheet(), keep = g; g = c; paint(); g = keep; backdrops[name] = c.canvas; } return backdrops[name]; }
  const dojo = () => backdrop('dojo', () => {
    box('#1b0f1e', 0, 0, W, H);
    for (let i = 0; i < 9; i++) { box('#2a1419', i * 40 - 4, 14, 38, 74); box('#c9763f', i * 40, 18, 30, 66); box('#e9a765', i * 40, 18, 30, 34); for (let k = 0; k < 4; k++) box('#2a1419', i * 40, 30 + k * 15, 30, 2); box('#2a1419', i * 40 + 14, 18, 2, 66); }
    box('#8c2a24', 0, 8, W, 7); box('#c3382c', 0, 8, W, 3); box('#5e1c1c', 46, 0, 12, 118); box('#a32c25', 46, 0, 5, 118); box('#5e1c1c', 262, 0, 12, 118); box('#a32c25', 262, 0, 5, 118);
    for (let y = 0; y < 62; y++) box(['#4a2a2c', '#5b3532', '#6b4038', '#7a4a3e'][Math.min(3, y >> 4)], 0, 118 + y, W, 1);
    for (let i = -16; i < 17; i++) for (let y = 0; y < 62; y++) box('#3a1f24', 160 + i * (16 + y * .55), 118 + y, 1, 1);
    box('#ffb45e', 0, 117, W, 1);
  });
  const ruins = () => backdrop('ruins', () => {
    ['#3b2350', '#6b2f5a', '#a8425a', '#dd6a4c', '#f7a04e', '#ffd07a'].forEach((c, i) => box(c, 0, i * 22, W, 24)); disc('#fff0b8', 230, 84, 20); disc('#ffffff', 230, 84, 15);
    for (let i = 0; i < 12; i++) { const h = 24 + grain(i, 2, 2) * 46, x = i * 29 - 8; box('#4a2747', x, 122 - h, 25, h); for (let k = 0; k < 4; k++) box('#4a2747', x + k * 7, 118 - h - grain(i, k, 3) * 9, 5, 12); for (let y = 0; y < h - 10; y += 10) for (let k = 0; k < 3; k++) if (grain(i, y, k) > .45) box('#ff9d5a', x + 3 + k * 7, 128 - h + y, 3, 4); }
    box('#6b4a38', 0, 122, W, 58); box('#8f6a48', 0, 122, W, 4);
  });
  const throne = () => backdrop('throne', () => {
    box('#160b24', 0, 0, W, H);
    for (let i = 0; i < 6; i++) { box('#2c1a42', i * 62 - 6, 0, 22, 122); box('#43295f', i * 62 - 6, 0, 8, 122); box('#c93a4f', i * 62 + 24, 10, 18, 62); box('#8c1f3c', i * 62 + 36, 10, 6, 62); box('#ffce5a', i * 62 + 29, 30, 8, 8); }
    box('#3a2350', 0, 120, W, 60); for (let i = 0; i < 20; i++) for (let k = 0; k < 4; k++) if ((i + k) % 2) box('#53356e', i * 18 - 10, 120 + k * 15, 18, 15);
    box('#a5283c', 0, 140, W, 20); box('#ffce5a', 0, 139, W, 1); box('#ffce5a', 0, 160, W, 1);
    box('#8a5a1c', 238, 62, 54, 78); box('#ffce5a', 242, 58, 46, 6); box('#c42f45', 246, 68, 38, 62);
  });
  // Two halves of the crowd that jump for different sides.
  function crowd(t, cheer) {
    for (let i = 0; i < 27; i++) {
      const mine = grain(i, 9, 4) < .5, up = cheer === (mine ? 'w' : 'b') ? Math.abs(Math.sin(t * 13 + i)) * 9 : Math.abs(Math.sin(t * 3 + i)) * 2, x = i * 12 - 2, y = 104 - up + i % 3 * 3, shirt = mine ? '#d9822f' : '#6db4dc';
      box('#1b1120', x - 1, y - 11, 11, 24); box(shirt, x, y, 9, 14); box(['#e8b48a', '#b67c58', '#8a5640'][i % 3], x + 1, y - 9, 7, 8); box(['#2a1a26', '#6b3a24', '#c9a15a'][i % 3], x + 1, y - 11, 7, 3); box('#1d1526', x + 2, y - 6, 1, 2); box('#1d1526', x + 6, y - 6, 1, 2);
      if (cheer === (mine ? 'w' : 'b')) { box(shirt, x - 2, y - 9, 2, 10); box(shirt, x + 9, y - 9, 2, 10); if (i % 4 === 0) { box('#8a6a4a', x + 10, y - 24, 1, 16); box(shirt, x + 11, y - 24, 9, 6); } }
    }
  }
  function bars(left, right, a, b, time) {
    for (const [name, k, x, flip] of [[left, a, 8, 1], [right, b, 172, 0]]) { box('#fff', x, 10, 140, 10); box('#140d1a', x + 1, 11, 138, 8); box('#c42f45', x + 2, 12, 136, 6); const w = 136 * k; box('#ffe45e', flip ? x + 138 - w : x + 2, 12, w, 6); box('#ffb52e', flip ? x + 138 - w : x + 2, 15, w, 3); text(name, flip ? x : x + 140, 27, 1, flip ? {} : ice, flip ? 0 : 1); }
    text(String(time), 160, 15, 2);
  }

  // --- The three concepts ---
  let clock = 0;
  const scenes = [
    { name: 'Fight Cam', length: 8.2, note: 'Any capture cuts from the board to a two-second brawl. Each piece fights the way it moves, so the knight’s super is an L-shaped kick.',
      play(real) {
        const t = freeze(real, [[1.35, .09], [1.6, .09], [1.9, .16], [5, .45]]), ko = 5, broken = t > ko;
        const superOn = t > 3.35 && t < 4.35;
        g.drawImage(dojo(), 0, 0); crowd(real, t > 1.3 && t < 2.3 || broken ? 'w' : t > 2.4 && t < 3 ? 'b' : '');
        if (superOn) { g.globalAlpha = .8; box('#0a0512', 0, 0, W, H); g.globalAlpha = 1; speedLines(real, '#c42f45'); }
        const knight = act(t, [[0, 'idle', 70], [1.05, 'idle', 70], [1.1, 'dash', 80], [1.3, 'punch', 172], [1.5, 'punch', 174], [1.56, 'kick', 178], [1.75, 'kick', 178], [1.86, 'upper', 184, 4], [2.1, 'upper', 182, 26], [2.4, 'idle', 130], [2.65, 'idle', 118], [2.8, 'flip', 112, 34], [3.05, 'flip', 100, 6], [3.2, 'idle', 98], [3.4, 'brace', 98], [4.35, 'brace', 98], [4.42, 'upper', 98, 70], [4.68, 'dive', 98, 84], [4.72, 'dive', 110, 70], [5, 'dive', 206, 24], [5.35, 'idle', 236], [5.7, 'win', 236], [9, 'win', 236]]);
        const rook = act(t, [[0, 'idle', 226], [1.32, 'idle', 226], [1.36, 'hurt', 230], [1.55, 'idle', 230], [1.6, 'hurt', 236], [1.85, 'hurt', 238], [1.92, 'fall', 242, 10], [2.1, 'fall', 248, 34], [2.3, 'hurt', 252], [2.45, 'brace', 252], [2.75, 'brace', 252], [3.2, 'idle', 250], [4.4, 'shock', 250], [5, 'shock', 236], [9, 'shock', 236]]);
        shadow(knight.x); if (!broken) shadow(rook.x, 28);
        const hurt = t > 1.34 && t < 2.35;
        if (!broken) fighter('r', rook, { face: -1, mood: hurt ? 'hurt' : t > 4.4 ? 'shock' : 'mad', white: !calm && [1.35, 1.6, 1.9].some(at => t >= at && t < at + .05) });
        else {
          // The tower falls apart. The head bounces away on its own.
          const fall = t - ko;
          if (fall < 1.3) fighter('r', { pose: poses.shock, x: 236 }, { face: -1, headless: true, scale: 1 - part(fall, .1, .4), bare: true });
          const hop = Math.abs(Math.cos(fall * 5)) * 60 * Math.exp(-fall * 1.3), hx = 236 + Math.min(fall, 1.4) * 32;
          g.save(); g.translate(Math.round(hx), Math.round(FLOOR - 8 - hop)); g.rotate(fall < 1.4 ? fall * 7 : 9.42); g.imageSmoothingEnabled = false; g.drawImage(icon('r'), 0, 8, 17, 9, -17, -9, 34, 18); g.restore();
          if (fall > 1.4) { box('#fff', hx - 7, FLOOR - 6, 4, 4); box('#fff', hx + 2, FLOOR - 6, 4, 4); box('#8a6a4a', hx + 14, FLOOR - 40, 2, 42); box('#fff', hx + 16, FLOOR - 40 + Math.sin(real * 6), 18, 12); }
        }
        if (t > 4.42 && t < 5) for (let i = 3; i > 0; i--) fighter('N', act(t - i * .05, [[4.35, 'brace', 98], [4.42, 'upper', 98, 70], [4.68, 'dive', 98, 84], [4.72, 'dive', 110, 70], [5, 'dive', 206, 24]]), { ghost: ['#ffe45e', '#ff8a3c', '#c42f45'][i - 1] });
        fighter('N', knight, { mood: t > 5.4 ? 'happy' : 'mad', spin: knight.name === 'flip' ? -part(t, 2.75, 3.1) * 6.283 : 0 });
        spark(t, 1.35, 198, 96); spark(t, 1.6, 206, 84); spark(t, 1.9, 212, 78, 1.5);
        // The rook answers with the cannon on its head.
        if (t > 2.68 && t < 2.8) { disc('#ffe45e', 226, 74, 9); disc('#fff', 226, 74, 5); }
        if (t > 2.7 && t < 3.15) { const bx = mix(226, -20, part(t, 2.7, 3.15)), by = mix(74, 126, part(t, 2.7, 3.15)); for (let i = 1; i < 6; i++) disc('#8a7a88', bx + i * 9, by - i * 2, 6 - i); disc('#140d1a', bx, by, 8); disc('#5b5468', bx - 2, by - 2, 4); }
        slash(part(t, 1.84, 2.05), 200, 94, 90, -1.25, '#ffffff', 9);
        boom(t, ko, 236, 108, 1.7); debris(t, ko, 236, 110, 60, ['#93b4e6', '#5a72b8', '#33437e', '#d6f9ff'], { speed: 190, life: 1.7, size: 6, lift: 1.6 });
        bars('KNIGHT', 'ROOK', .86, t < 1.35 ? 1 : t < 1.6 ? .84 : t < 1.9 ? .68 : t < ko ? .45 : 0, 60 - Math.floor(t));
        if (t < .95) text(t < .55 ? 'KNIGHT TAKES ROOK' : 'FIGHT!', 160, 74, t < .55 ? 2 : 5);
        const hits = t > 1.9 ? 3 : t > 1.6 ? 2 : t > 1.35 ? 1 : 0;
        if (hits > 1 && t < 2.7) text(hits + ' HITS!', 48, 62, 2);
        if (superOn) { const k = out(part(t, 3.35, 3.55)) * (1 - part(t, 4.2, 4.35)); g.save(); g.imageSmoothingEnabled = false; box('#c42f45', 0, 58, W * k, 66); box('#ffe45e', 0, 56, W * k, 3); box('#ffe45e', 0, 123, W * k, 3); g.beginPath(); g.rect(0, 59, W, 64); g.clip(); g.translate(mix(-150, 128, k), 40); g.scale(-1, 1); g.drawImage(icon('N'), 0, 5, 17, 12, 0, 0, 136, 96); box('#fff', 38, 32, 18, 14); box('#1d1526', 38, 35, 9, 11); box('#1d1526', 34, 27, 24, 5); g.restore(); if (k > .9) { text('L-SHAPED', 222, 78, 3); text('KICK!', 222, 104, 4, red); } }
        if (t > 5.15) text('K.O.!', 104, 76, 6, red);
        return t >= ko && t < 5.35 ? 7 : hurt && t < 2 ? 2 : 0;
      } },
    { name: 'Pawn Storm', length: 7.6, note: 'Pawns are tiny soldiers with big hearts. Pushing one up the board becomes a run-and-gun scene, and reaching the end promotes it on the spot.',
      play(real) {
        const t = freeze(real, [[3.5, .12]]), blown = t > 3.5, scroll = Math.min(t, 1.6) * 90;
        const back = ruins(), slide = scroll * .3 % W; g.drawImage(back, -slide, 0); g.drawImage(back, W - slide, 0);
        for (let i = 0; i < 26; i++) { const x = ((i * 37 - scroll) % 400 + 400) % 400 - 30; box(i % 2 ? '#553a2e' : '#a37f58', x, 128 + i * 17 % 46, 6 + i % 5 * 3, 2); }
        const tank = 262 + Math.max(0, 1.6 - t) * 130, recoil = t > 2.2 && t < 2.35 ? 5 : 0;
        shadow(tank, 40);
        if (!blown) {
          // The rook tank: a castle on treads.
          const x = tank + recoil, shake = t % .14 < .07 ? 1 : 0, rows = [['#140d1a', 0], ['#5a72b8', 1]];
          for (const [c, p] of rows) { box(c, x - 40 + p, FLOOR - 17 + p, 80 - p * 2, 18 - p * 2); box(c, x - 32 + p, FLOOR - 38 - shake + p, 62 - p * 2, 24 - p * 2); box(c, x - 20 + p, FLOOR - 66 - shake + p, 40 - p * 2, 32 - p * 2); for (const k of [0, 1, 2]) box(c, x - 23 + k * 17 + p, FLOOR - 76 - shake + p, 12 - p * 2, 14 - p * 2); box(c, x - 62 + p, FLOOR - 57 - shake + p, 44 - p, 10 - p * 2); }
          box('#93b4e6', x - 31, FLOOR - 37 - shake, 60, 4); box('#93b4e6', x - 19, FLOOR - 65 - shake, 38, 4); box('#33437e', x + 8, FLOOR - 60 - shake, 11, 24); box('#93b4e6', x - 60, FLOOR - 56 - shake, 40, 3);
          for (let i = 0; i < 5; i++) { disc('#140d1a', x - 30 + i * 15, FLOOR - 8, 7); disc('#8a93b8', x - 30 + i * 15, FLOOR - 8, 4); box('#140d1a', x - 31 + i * 15 + Math.sin(real * 9) * 3, FLOOR - 9 + Math.cos(real * 9) * 3, 2, 2); }
          box('#fff', x - 12, FLOOR - 54 - shake, 7, 7); box('#fff', x + 1, FLOOR - 54 - shake, 7, 7); box('#140d1a', x - 12, FLOOR - 51 - shake, 3, 4); box('#140d1a', x + 1, FLOOR - 51 - shake, 3, 4); box('#140d1a', x - 13, FLOOR - 57 - shake, 9, 2); box('#140d1a', x, FLOOR - 57 - shake, 9, 2);
          if (recoil) { disc('#ffe45e', x - 66, FLOOR - 52, 11); disc('#fff', x - 66, FLOOR - 52, 6); }
        }
        if (t > 2.2 && t < 2.62) { const k = part(t, 2.2, 2.62), x = mix(190, 96, k), y = mix(98, 140, k); disc('#140d1a', x, y, 6); disc('#ff9d2e', x + 7, y - 3, 5); disc('#ffe45e', x + 10, y - 4, 3); }
        const step = Math.floor(real * 9) % 2 ? 'run1' : 'run2', walking = t < 1.6;
        const pawn = walking ? { pose: poses[step], x: 84 } : act(t, [[1.6, 'aim', 84], [2.35, 'aim', 84], [2.45, 'dive', 88, 30], [2.62, 'dive', 96, 50], [2.95, 'aim', 112], [3.05, 'upper', 114, 8], [3.2, 'aim', 116], [4.2, 'shock', 118], [4.6, 'shock', 118, 14], [5.3, 'win', 118], [9, 'win', 118]]), big = t > 4.9;
        const other = i => ({ pose: poses[Math.floor(real * 9 + i) % 2 ? 'run1' : 'run2'], x: 84 - i * 34 + (t > 1.6 ? (t - 1.6) * (t > 3.7 ? 150 : 0) * (t > 3.7 ? part(t, 3.7, 5) : 0) : 0) });
        for (const i of [2, 1]) { const mate = walking || blown ? other(i) : { pose: poses.brace, x: 84 - i * 34 }; if (mate.x < W + 30) { shadow(mate.x, 11); fighter('P', mate, { gun: true, mood: blown ? 'happy' : 'mad' }); } }
        shadow(pawn.x, big ? 18 : 12);
        // Promotion: the helmet pops off and a queen steps out of the light.
        if (t > 4.2 && t < 5) { const k = part(t, 4.2, 4.9); for (let i = 0; i < 5; i++) box(['#ffb52e', '#ffe45e', '#fff', '#ffe45e', '#ffb52e'][i], 118 - 20 * k + i * 8 * k, 0, 8 * k + 1, FLOOR + 4); }
        if (big) fighter('Q', { pose: pawn.pose, x: 118 }, { mood: 'happy' }); else fighter('P', pawn, { gun: true, mood: t > 4.2 ? 'shock' : 'mad', white: t > 4.6 });
        if (t > .5 && t < 2.2 || t > 2.95 && t < 3.05) for (let i = 0; i < 4; i++) { const k = (real * 3 + i / 4) % 1; box('#fff', pawn.x + 24 + k * 170, 131, 7, 2); box('#ffe45e', pawn.x + 20 + k * 170, 131, 4, 2); if (k < .15) disc('#ffe45e', pawn.x + 25, 131, 5); }
        if (t > 1.6 && t < 2.2) spark(t % .18, .02, tank - 24, 116, .5);
        // The grenade that settles it.
        if (t > 3.1 && t < 3.5) { const k = part(t, 3.1, 3.5), x = mix(128, 258, k), y = 118 - Math.sin(k * Math.PI) * 70 - k * 18; disc('#140d1a', x, y, 5); disc('#7d8a42', x - 1, y - 1, 3); box('#ffe45e', x + 2, y - 6, 2, 3); }
        boom(t, 2.6, 92, 140, .9); boom(t, 3.5, 258, 108, 2); boom(t, 3.72, 236, 128, 1.2); boom(t, 3.9, 282, 122, 1.3);
        debris(t, 3.5, 258, 110, 70, ['#5a72b8', '#93b4e6', '#33437e', '#140d1a'], { speed: 220, life: 1.9, size: 7, lift: 1.7 });
        if (blown && t < 7.6) {
          // The driver bails out, on fire and in a hurry.
          const k = t - 3.5, x = 258 + (k < .9 ? -k * 40 : -36 + (k - .9) * 100), y = k < .9 ? Math.sin(k / .9 * Math.PI) * 96 : 0;
          if (x < W + 30) { fighter('b', { pose: k < .9 ? poses.shock : poses[Math.floor(real * 14) % 2 ? 'run1' : 'run2'], x, up: y }, { mood: 'shock', spin: k < .9 ? k * 7 : 0 }); if (k > .9) for (let i = 0; i < 4; i++) disc(['#ff9d2e', '#ffe45e', '#d8432b'][i % 3], x - 7 - i * 5, FLOOR - 40 - Math.abs(Math.sin(real * 20 + i)) * 7, 5 - i); if (k > 1 && k < 1.7) text('HOT HOT HOT!', Math.min(x, 262), 72, 1, red); }
        }
        if (walking && t < 1.3) text('PAWN STORM', 160, 40, 4);
        if (t > 3.6 && t < 4.3) text('TANK DOWN!', 150, 46, 3, red);
        if (t > 4.95) text('PROMOTED!', 160, 46, 5);
        return t >= 3.5 && t < 4.1 ? 7 : t > 2.6 && t < 2.8 ? 3 : 0;
      } },
    { name: 'Royal Finish', length: 7.4, note: 'Checkmate gets a full super move: the world goes black and red, the blade lands, and the king loses his dignity before he loses the game.',
      play(real) {
        const t = freeze(real, [[3.1, .5]]), cut = t > 1.75 && t < 3.1, done = t >= 3.1, launch = 4.35;
        g.drawImage(throne(), 0, 0);
        const king = { pose: t < 1.4 ? poses.idle : t < launch ? poses.shock : poses.fall, x: 222 }, up = t > launch ? (t - launch) * 330 : 0;
        const queen = act(t, [[0, 'idle', 60], [.95, 'idle', 60], [1.2, 'brace', 60], [1.7, 'brace', 60], [1.8, 'dash', 80], [3.05, 'dash', 262], [3.15, 'punch', 276], [4, 'idle', 278], [4.8, 'win', 278], [9, 'win', 278]]);
        if (cut) {
          // Two flat colors and nothing else: the signature super-move look.
          box('#c4122f', 0, 0, W, H); speedLines(real, '#7a0a1c', 40); box('#0a0410', 0, FLOOR, W, H - FLOOR);
          fighter('k', king, { face: -1, ghost: '#0a0410' }); fighter('k', king, { face: -1, ghost: '#0a0410' });
          for (let i = 0; i < 9; i++) slash(part(t, 1.95 + i * .1, 2.25 + i * .1), 218 + (grain(i, 1, 1) - .5) * 50, 105 + (grain(i, 2, 1) - .5) * 40, 190, grain(i, 3, 1) * 3.1, '#ffffff', 7);
          for (let i = 0; i < 9; i++) { const at = 1.95 + i * .1; if (t > at && t < at + .1) fighter('Q', { pose: poses[i % 2 ? 'punch' : 'kick'], x: 222 + (i % 2 ? 40 : -40), up: grain(i, 5, 5) * 40 }, { face: i % 2 ? -1 : 1, white: 1 }); }
        } else {
          shadow(222, Math.max(4, 28 - up * .1)); shadow(queen.x);
          if (up < 230) fighter('k', { ...king, up }, { face: -1, mood: t < 1.4 ? 'happy' : 'shock', bare: done && t > 3.5, spin: up ? -(t - launch) * 9 : 0 });
          // The robe falls a moment after the blade.
          if (t > 3.5 && t < 4.6) { const k = part(t, 3.5, 3.9); g.globalAlpha = 1 - part(t, 4.3, 4.6); box('#4d1230', 200, 100 + k * 40, 44, 12 + (1 - k) * 22); box('#8c1f3c', 202, 101 + k * 40, 38, 8 + (1 - k) * 18); box('#ffce5a', 200, 110 + k * 40, 44, 2); g.globalAlpha = 1; }
          fighter('Q', queen, { face: t > 3.9 ? -1 : 1, mood: t > 4.6 ? 'happy' : 'mad' });
          if (t > 1.15 && t < 1.75) for (let i = 0; i < 16; i++) { const k = (real * 2 + i / 16) % 1; box(i % 2 ? '#ffe45e' : '#f07cc0', 60 + Math.cos(i * 2.4) * (1 - k) * 60, 108 + Math.sin(i * 2.4) * (1 - k) * 50, 3, 3); }
          boom(t, launch, 222, 136, 1.4); debris(t, launch, 222, 140, 40, ['#53356e', '#a5283c', '#ffce5a'], { speed: 180, size: 5, lift: 1.4 });
          if (up > 230) { const k = part(t, launch + .75, launch + 1.25), s = Math.sin(k * Math.PI) * 13; box('#fff', 222 - s, 26, s * 2, 2); box('#fff', 221, 27 - s, 2, s * 2); disc('#ffe45e', 222, 27, s * .3); }
        }
        if (done && real < 3.62) { box('#0a0410', 0, 0, W, H); slash(.5, 160, 90, 420, -.42, '#ffffff', 11); slash(.5, 160, 90, 420, .5, '#c4122f', 6); }
        if (t > .1 && t < 1) text('CHECK...', 160, 50, 4, ice);
        if (t > 1.2 && t < 1.75) text('AND', 160, 50, 5, red);
        if (t > 3.62 && t < 4.3) text('NICE BOXERS', 128, 66, 2);
        if (t > 4.7) { text('CHECKMATE', 134, 62, 4, red); }
        return t > launch && t < launch + .5 ? 7 : cut ? 2 : 0;
      } }
  ];

  let current = 0, started = 0, held = null, running = false, soundAt = -1;
  const cues = [[[1.35, 'smash', .3], [1.69, 'smash', .3], [2.08, 'smash', .7], [3.04, 'smash', .5], [3.69, 'power'], [5.34, 'smash', 1.8], [5.9, 'cheer', 2]], [[2.2, 'smash', .5], [2.6, 'smash', .7], [3.5, 'smash', 1.8], [3.85, 'smash', 1], [4.4, 'rise'], [5.1, 'win']], [[1.2, 'tension'], [2, 'combo', 1], [2.4, 'combo', 3], [2.8, 'combo', 5], [3.1, 'smash', 1.5], [4.85, 'smash', 1.8], [5.7, 'unlock']]];
  function draw(real) {
    const scene = scenes[current];
    clock = real; g = ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    const power = calm ? 0 : lastShake; g.fillStyle = '#0a0512'; g.fillRect(0, 0, W, H);
    g.translate(Math.round((Math.random() - .5) * power), Math.round((Math.random() - .5) * power));
    lastShake = scene.play(real) || 0;
  }
  let lastShake = 0;
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (held !== null) return;
    const time = (now - started) / 1000 % scenes[current].length;
    if (time < soundAt) soundAt = -1;
    for (const [at, name, detail] of cues[current]) if (at > soundAt && at <= time) Sound.play(name, detail);
    soundAt = time;
    draw(time);
  }
  return {
    scenes,
    open(canvas, index = 0, quiet = false) { canvas.width = W; canvas.height = H; ctx = canvas.getContext('2d'); calm = quiet; current = index; started = performance.now(); held = null; soundAt = -1; if (!running) { running = true; requestAnimationFrame(frame); } },
    close() { running = false; },
    hold() { if (held === null) held = performance.now(); else { started += performance.now() - held; held = null; } return held !== null; },
    // Draw one exact moment, for checks and stills.
    still(index, time) { current = index; held = held ?? performance.now(); draw(time); }
  };
})();
