// The fighting-game side of the arcade, drawn by code at 320 by 180 pixels: jointed fighters with a
// chess piece for a head, one super move per piece, silly exits, and the two cutscenes.
// Every frame is drawn from the time alone. fight.js decides who wins. Nothing here knows the rules of chess.
const Fighters = (() => {
  const W = 320, H = 180, FLOOR = 150;
  const sheet = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d'); };
  const layer = sheet(), ink = sheet(), backdrops = {}, words = {}, icons = {}, outfits = {};
  let g, calm = false, clock = 0;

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
  function icon(letter) { const key = letter + progress.skin; if (!icons[key]) { icons[key] = document.createElement('canvas'); paintIcon(icons[key], letter); } return icons[key]; }
  // Hit stop: the clock freezes for a moment on every heavy blow.
  function freeze(t, stops) { for (const [at, length] of stops) { if (t < at) break; if (t < at + length) return at; t -= length; } return t; }

  // --- Effects ---
  function boom(t, at, x, y, size = 1) {
    const age = t - at;
    if (age < 0 || age > 1.1) return;
    if (age < .07 && !calm) disc('#ffffff', x, y, 34 * size);
    // Big ones climb: a column of fire that turns to smoke and lifts off.
    if (size >= 1.2) for (let i = 9; i >= 0; i--) {
      const k = (age - i * .016) / .92; if (k < 0 || k > 1) continue;
      const r = (12 - i * .5) * size * .8 * (k < .12 ? k / .12 : 1 - Math.max(0, k - .4) * 1.5), px = x + Math.sin(i * 2.4) * 7 * size, py = y - i * 5 * size * Math.min(1, k * 6) - Math.max(0, k - .45) * 46 * size; if (r < 1) continue;
      const tones = k < .16 ? ['#ff9d2e', '#ffe45e', '#ffffff'] : k < .42 ? ['#b8331f', '#f07a24', '#ffce5a'] : ['#2b1e29', '#4a343c', '#6f4f48'];
      disc(tones[0], px, py, r); disc(tones[1], px - r * .2, py - r * .22, r * .66); disc(tones[2], px - r * .3, py - r * .4, r * .3);
    }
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
    punch2: [.55, 1.75, 1.4, -.9, .5, .9, .05, -.85, -1], kick2: [-.3, -.6, .6, -1.1, .3, 1.45, .9, -.15, -.2], upper2: [-.3, 3.3, 3.5, -.6, .5, .6, -.4, -.4, -.9],
    sweep: [.45, .9, 1.9, -.6, .8, 1.35, 1.4, -.5, -1.9], sweep2: [.6, 1.2, 1.6, -1.1, .3, 1.5, 1.55, -.6, -2], hammer: [-.2, 2.7, 2.5, 2.5, 2.3, .7, 0, -.6, -.9], hammer2: [.75, 1, .7, .8, .5, .9, .1, -.8, -1], crouch: [.35, 1.2, 2.4, 1, 2.3, 1.3, -.9, -.3, -1.7],
    reel: [-.85, -.7, .2, -1.2, -.4, .95, .3, -.45, -.95], fold: [.75, .9, 1.5, .5, 1.2, .25, -.5, -.55, -.95],
    // The archer who is half horse.
    hold: [.05, .9, 1.3, .6, 1.6, .2, -.05, -.2, -.4], trot1: [.1, .9, 1.4, .6, 1.6, .55, .1, -.3, -.7], trot2: [.1, 1, 1.4, .5, 1.5, -.3, -.7, .55, .1], gallop1: [.4, 1.2, 1.5, .9, 1.3, 1.25, 1, 1, .7], gallop2: [.5, 1, 1.4, .8, 1.2, -.4, -1.3, -.7, -1.6],
    bow: [-.05, 1.57, 1.57, -1.3, 1.5, .15, -.05, -.2, -.45], bowUp: [-.25, 2.6, 2.6, -1, 2.7, .15, -.05, -.2, -.45], rear: [.1, 2.4, 2.6, .9, 1.9, 1.9, .3, 1.5, .1], buck: [.55, .9, 1.2, .7, 1.4, .1, -.1, -.15, -.35],
    tuck: [1.2, 1.3, 2.3, 1.1, 2.1, 2.1, -.5, 1.9, -.7], brace: [.25, 1.3, 2.4, 1.1, 2.3, .7, -.2, -.6, -.9], aim: [.12, 1.5, 1.57, 1.2, 1.8, .5, -.05, -.5, -.7], shock: [-.2, 2.4, 2.8, 2.2, 2.7, .25, 0, -.25, 0]
  };
  // Keys are [time, pose, x, height]. Movement is smooth, but poses only change 15 times a second, like hand-drawn frames.
  function act(t, keys) {
    let i = 0;
    while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
    const from = keys[i], to = keys[i + 1] || from, k = to === from ? 0 : part(t, from[0], to[0]), snap = out(Math.floor(k * (to[0] - from[0]) * 15 + 1e-6) / Math.max(1, (to[0] - from[0]) * 15));
    return { pose: poses[from[1]].map((v, n) => mix(v, poses[to[1]][n], snap)), x: mix(from[2], to[2], k), up: mix(from[3] || 0, to[3] || 0, k), name: from[1] };
  }
  const shapes = {
    p: { head: 6, arm: 9, leg: 9, torso: 13, limb: 6, chest: 12 }, n: { head: 12, arm: 13, leg: 15, torso: 19, limb: 7, chest: 14 }, b: { head: 11, arm: 11, leg: 12, torso: 16, limb: 6, chest: 12 },
    r: { head: 9, arm: 17, leg: 12, torso: 26, limb: 11, chest: 27 }, q: { head: 9, arm: 13, leg: 17, torso: 18, limb: 5, chest: 12 }, k: { head: 11, arm: 11, leg: 9, torso: 22, limb: 8, chest: 28 }
  };
  const wardrobe = { w: { p: '#7d8a42', n: '#c42f45', b: '#d9822f', r: '#b8542f', q: '#b83a86', k: '#8c1f3c' }, b: { p: '#3f7f86', n: '#4a5fd0', b: '#3f93b8', r: '#5a72b8', q: '#7a55d8', k: '#5a2f8c' } };
  const blend = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0')).join('');
  const tones = color => [blend(color, '#120a1c', .42), color, blend(color, '#ffffff', .36)];
  const sideOf = letter => letter === letter.toUpperCase() ? 'w' : 'b';
  const dress = (kind, side) => side === 'w' ? kind.toUpperCase() : kind;
  // Fighters wear the piece set chosen in Settings.
  // A color from the shop, worn by the quest's hero only.
  let coat = '';
  function outfit(letter) {
    const key = letter + progress.skin + (sideOf(letter) === 'w' ? coat : ''), kind = letter.toLowerCase(), side = sideOf(letter);
    if (outfits[key]) return outfits[key];
    const classic = progress.skin === 'classic', set = skins[progress.skin][side];
    return outfits[key] = { ...shapes[kind], cloth: tones(coat && side === 'w' ? coat : classic ? wardrobe[side][kind] : set[1]), skin: classic ? side === 'w' ? ['#99624b', '#d99956', '#ffd681'] : ['#3c4c8c', '#647dc2', '#93d5ef'] : tones(set[0]),
      pants: kind === 'k' ? ['#d8d8e8', '#f4f4ff', '#ffffff'] : side === 'w' ? ['#2b2340', '#463a66', '#6a5a94'] : ['#1d2450', '#33407a', '#5265a6'], belt: side === 'w' ? '#ffe45e' : '#d6f9ff' };
  }
  function limb([x, y], angle, length, width, tones, to) {
    const end = [x + Math.sin(angle) * length, y + Math.cos(angle) * length];
    for (const [tone, w, dx, dy] of [[tones[0], width, 0, 0], [tones[1], width - 2, -.5, -.5], [tones[2], Math.max(1, width - 5), -1.5, -1.5]]) for (let i = 0; i <= length; i += width > 12 ? 2 : 1) { const k = i / (length || 1); disc(tone, mix(x, end[0], k) + dx, mix(y, end[1], k) + dy, w / 2, to); }
    return end;
  }
  function fighter(letter, { pose, x, up = 0 }, { face = 1, mood = 'mad', white = 0, spin = 0, headless = false, bare = false, scale = 1, ghost = 0, gun = false, solid = '', blade = null, horse = '', bow = null } = {}) {
    const kind = letter.toLowerCase(), b = horse ? { ...outfit(letter), cloth: tones('#7a35b8'), belt: '#ffe45e' } : outfit(letter), f = layer;
    f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, W, H); f.imageSmoothingEnabled = false;
    f.translate(Math.round(x), Math.round(FLOOR - up)); f.scale(face * scale, scale); if (horse) f.translate(16, 0);
    if (spin) { f.translate(0, -34); f.rotate(spin); f.translate(0, 34); }
    const [lean, a1, a2, c1, c2, l1, l2, m1, m2] = pose, hind = horse ? { kick: [[-1.75, -1.6], [-1.5, -1.45]], rear: [[.1, -.25], [-.25, -.5]], stand: [[.12, -.2], [-.12, -.4]], run: [[.15 - l1 * .7, -.35 - l1 * .7], [.1 - m1 * .7, -.4 - m1 * .7]] }[horse] : [], drop = Math.max(...[[l1, l2], [m1, m2], ...hind].map(([one, two]) => Math.cos(one) + Math.cos(two))) * b.leg, hip = [0, -drop - 2], neck = [Math.sin(lean) * b.torso, hip[1] - Math.cos(lean) * b.torso];
    const cloth = bare ? b.skin : b.cloth, sleeve = kind === 'n' || bare ? b.skin : b.cloth, shoulder = [neck[0], neck[1] + 4], dim = tones => [tones[0], tones[0], tones[1]];
    const arm = (at, one, two, tones, fist) => { const elbow = limb(at, one, b.arm, b.limb, tones, f), hand = limb(elbow, two, b.arm * .8, b.limb - 1, tones, f); disc(fist[0], ...hand, b.limb * .72, f); disc(fist[1], hand[0] - 1, hand[1] - 1, b.limb * .5, f); return hand; };
    const leg = (one, two, tones, from = hip) => { const knee = limb(from, one, b.leg, b.limb + 1, tones, f), foot = limb(knee, two, b.leg, b.limb, bare ? b.skin : tones, f); box('#1d1526', foot[0] - 3, foot[1] - 2, b.limb + 5, 5, f); box('#4b3a58', foot[0] - 2, foot[1] - 2, b.limb + 1, 2, f); };
    // A scarf or cape trails behind.
    if (!bare && (kind === 'n' || kind === 'q' || kind === 'k')) for (let i = 0; i < (kind === 'n' ? 20 : 26); i++) { const w = kind === 'n' ? 5 : 8 + i * .3; box(i % 7 > 4 ? b.cloth[0] : b.cloth[1], neck[0] - 5 - i * (kind === 'n' ? 1.1 : .5) - lean * i * .8, neck[1] + 1 + i * (kind === 'n' ? .35 : 1) + Math.sin(clock * 11 - i * .4) * i * .13, w, 4, f); }
    arm([shoulder[0] - 3, shoulder[1]], c1, c2, dim(sleeve), b.skin);
    // The horse half: a tail of stars, two hind legs and a long back with a constellation on it.
    if (horse) {
      const rump = [hip[0] - 34, hip[1] + 2];
      for (let i = 0; i < 26; i++) box(i % 6 === 3 ? '#ffe45e' : i % 2 ? '#7a35b8' : '#c58bff', rump[0] - 5 - i * .75, rump[1] - 5 + i * .8 + Math.sin(clock * 9 - i * .35) * i * .16, 5 - i * .1, 4, f);
      leg(...hind[1], dim(b.skin), rump); leg(m1, m2, dim(b.skin));
      limb(rump, Math.PI / 2 + .06, 34, 18, b.skin, f); leg(...hind[0], b.skin, rump);
      const spots = [[-32, -3], [-25, 2], [-18, -4], [-10, 1]]; spots.forEach(([dx, dy], i) => { const [px, py] = [hip[0] + dx, hip[1] + dy]; if (i) { const [qx, qy] = [hip[0] + spots[i - 1][0], hip[1] + spots[i - 1][1]]; for (let k = 0; k < 1; k += .15) box('#b79cff', mix(qx, px, k), mix(qy, py, k), 1, 1, f); } box('#fff6c0', px - 1, py - 1, 3, 3, f); });
    } else leg(m1, m2, dim(b.pants));
    limb([hip[0], hip[1] - 1], Math.PI + lean, 0, b.chest, cloth, f);
    limb(hip, Math.PI - lean, b.torso - 3, b.chest, cloth, f);
    if (kind === 'r') for (let i = 0; i < 6; i++) box(b.cloth[0], hip[0] + mix(0, neck[0], i / 6) - 11 + i % 2 * 5, hip[1] - i * 4, 9, 1, f);
    if (bare) { box(b.pants[1], hip[0] - b.chest / 2, hip[1] - 5, b.chest, 12, f); for (const [hx, hy] of [[-9, -2], [-1, 2], [6, -2]]) { box('#ff4b5f', hx, hip[1] + hy, 2, 2, f); box('#ff4b5f', hx + 3, hip[1] + hy, 2, 2, f); box('#ff4b5f', hx, hip[1] + hy + 1, 5, 2, f); box('#ff4b5f', hx + 1, hip[1] + hy + 3, 3, 1, f); } }
    else { box(b.belt, hip[0] - b.chest / 2, hip[1] - 3, b.chest, 3, f); if (kind === 'n') box(b.belt, hip[0] - 7, hip[1], 3, 9, f); }
    leg(l1, l2, horse ? b.skin : b.pants);
    let eyes = [0, 0];
    if (!headless) {
      const art = icon(letter), top = 21 - pieceArt[kind].length, tall = b.head + 1, size = 2, hx = neck[0] - 17 + (kind === 'n' ? 3 : 0), hy = neck[1] - tall * size + 3;
      f.save();
      if (kind === 'n') { f.translate(hx + 34, 0); f.scale(-1, 1); f.drawImage(art, 0, top, 17, tall, 0, hy, 34, tall * size); f.restore(); }
      else { f.drawImage(art, 0, top, 17, tall, hx, hy, 34, tall * size); f.restore(); }
      const eyeY = hy + { p: 5, r: 11, b: 14, q: 14, k: 17, n: 9 }[kind], spots = kind === 'n' ? [neck[0] + 5] : [neck[0] - 2, neck[0] + 5];
      eyes = [Math.round(x) + face * spots[0], Math.round(FLOOR - up) + eyeY];
      for (const ex of spots) {
    if (mood === 'hurt') { for (let i = 0; i < 4; i++) { box('#1d1526', ex + i, eyeY + i, 1, 1, f); box('#1d1526', ex + 3 - i, eyeY + i, 1, 1, f); } continue; }
    const big = mood === 'shock' ? 2 : 0;
    box('#fff', ex - big / 2, eyeY - big / 2, 4 + big, 4 + big, f); box('#1d1526', ex + 2, eyeY + 1, 2, 2 + big / 2, f);
    if (mood === 'mad') box('#1d1526', ex - 1, eyeY - 2, 6, 2, f);
      }
      if (kind !== 'n') { if (mood === 'shock' || mood === 'hurt') box('#5c1020', neck[0], eyeY + 6, 6, 5, f); else box(mood === 'happy' ? '#fff' : '#1d1526', neck[0], eyeY + 6, 7, mood === 'happy' ? 3 : 1, f); }
      if (kind === 'p') { box(b.cloth[0], neck[0] - 10, hy + 1, 20, 4, f); box(b.cloth[1], neck[0] - 9, hy - 1, 17, 4, f); }
    }
    const hand = arm(shoulder, a1, a2, sleeve, [b.skin[1], b.skin[2]]);
    if (blade) { const guard = limb(hand, a2, 4, 8, [blade[0], blade[0], blade[1]], f); limb(guard, a2, 23, 5, blade, f); }
    if (bow !== null) {
      const [dx, dy] = [Math.sin(a2), Math.cos(a2)], pull = [hand[0] - dx * (3 + bow * 13), hand[1] - dy * (3 + bow * 13)], tip = side => [hand[0] - dy * side * 19 - dx * 3, hand[1] + dx * side * 19 - dy * 3];
      for (const side of [1, -1]) { const [tx, ty] = tip(side); for (let k = 0; k <= 1; k += .05) box('#f4f0ff', mix(tx, pull[0], k), mix(ty, pull[1], k), 1, 1, f); }
      for (let i = -1; i <= 1; i += .05) { const out4 = (1 - i * i) * 7 - 3, px = hand[0] - dy * i * 19 + dx * out4, py = hand[1] + dx * i * 19 + dy * out4; box(Math.abs(i) > .8 ? '#fff6c0' : '#ffb52e', px - 1, py - 1, 3, 3, f); }
      if (bow > 0) { for (let k = 0; k <= 1; k += .04) box('#fff6c0', mix(pull[0], hand[0] + dx * 13, k) - .5, mix(pull[1], hand[1] + dy * 13, k) - .5, 2, 2, f); disc('#ffffff', hand[0] + dx * 14, hand[1] + dy * 14, 2.5, f); }
    }
    if (gun) { box('#241c2c', hand[0] - 5, hand[1] - 4, 20, 5, f); box('#6d6a80', hand[0] - 4, hand[1] - 4, 18, 2, f); box('#5b3a22', hand[0] - 3, hand[1], 4, 5, f); }
    f.setTransform(1, 0, 0, 1, 0, 0);
    // A dark outline around the whole body, then the body itself.
    ink.clearRect(0, 0, W, H); ink.globalCompositeOperation = 'source-over'; ink.drawImage(f.canvas, 0, 0); ink.globalCompositeOperation = 'source-in';
    ink.fillStyle = ghost || solid || (white ? '#fff' : '#140d1a'); ink.fillRect(0, 0, W, H);
    if (ghost) { g.globalAlpha = .4; g.drawImage(ink.canvas, 0, 0); g.globalAlpha = 1; return eyes; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.drawImage(ink.canvas, dx, dy);
    if (!white && !solid) g.drawImage(f.canvas, 0, 0);
    return eyes;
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
  const neon = () => backdrop('neon', () => {
    box('#0b0d2a', 0, 0, W, H); disc('#ff5fb8', 160, 74, 40); disc('#ff8ac8', 160, 74, 33); for (let i = 0; i < 6; i++) box('#0b0d2a', 116, 78 + i * 7, 90, 1 + i * .7);
    for (let i = 0; i < 15; i++) { const h = 40 + grain(i, 1, 4) * 62, x = i * 23 - 8, tint = ['#4ffbe0', '#ed6cc7', '#7a6bff', '#ffd95a'][i % 4]; box('#151947', x, 118 - h, 20, h); box(tint, x, 117 - h, 20, 2); for (let y = 6; y < h - 6; y += 7) for (let k = 0; k < 3; k++) if (grain(i, y, k) > .5) box(tint, x + 3 + k * 6, 118 - h + y, 3, 2); }
    box('#101338', 0, 118, W, 62); for (let i = 0; i < 7; i++) box('#5a3bd8', 0, 118 + i * i * 1.5, W, 1); for (let i = -14; i < 15; i++) for (let y = 0; y < 62; y++) box('#3a2ba0', 160 + i * (14 + y * .7), 118 + y, 1, 1); box('#4ffbe0', 0, 117, W, 2);
  });
  const works = () => backdrop('clock', () => {
    box('#241c12', 0, 0, W, H); for (let i = 0; i < 9; i++) { box('#3b2e1a', i * 40, 0, 30, 118); box('#4c3c22', i * 40, 0, 4, 118); }
    for (const [x, y, r, teeth] of [[62, 54, 34, 12], [262, 44, 40, 14], [118, 90, 20, 9]]) { for (let i = 0; i < teeth; i++) disc('#8a6430', x + Math.cos(i / teeth * 6.283) * r, y + Math.sin(i / teeth * 6.283) * r, 5); disc('#8a6430', x, y, r); disc('#b98235', x, y, r - 5); disc('#241c12', x, y, r * .45); for (let i = 0; i < 40; i++) disc('#8a6430', x + (i / 40 - .5) * r * 1.5, y, 2); }
    disc('#5b4522', 168, 46, 31); disc('#ffe3ae', 168, 46, 27); for (let i = 0; i < 12; i++) box('#5b4522', 167 + Math.sin(i * .5236) * 23, 45 + Math.cos(i * .5236) * 23, 3, 3); box('#241c12', 167, 28, 2, 19); box('#241c12', 168, 45, 14, 2);
    box('#4a3a1c', 0, 118, W, 62); for (let i = 0; i < 22; i++) for (let k = 0; k < 4; k++) if ((i + k) % 2) box('#5c4824', i * 16 - 8, 118 + k * 16, 16, 16); box('#ffce75', 0, 117, W, 2);
  });
  const places = { dojo, neon, clock: works, void: throne };
  const place = name => g.drawImage((places[name] || dojo)(), 0, 0);

  // Two halves of the crowd that jump for different sides.
  const shirt = side => skins[progress.skin][side][1];
  // The special guests. Heads are the exact portraits from family.js, one picture pixel to one stage pixel.
  // Bodies are drawn here in the same 40-wide space, so (22, 33) is just under the first guest's chin.
  let visit = null;
  const rim = '#140d1a';
  function legs(put, hip, foot, left, right, wide, pants, shoe, stride, bare = 0) {
    for (const [x, step] of [[left, stride], [right, -stride]]) { const lift = Math.max(0, step) * .5; put(rim, x + step - 1, hip, wide + 2, foot - hip + 1 - lift); put(pants, x + step, hip, wide, foot - hip - 3 - lift - bare); if (bare) put('#f0a060', x + step + 1, foot - 3 - lift - bare, wide - 2, bare); put(rim, x + step - 1, foot - 4 - lift, wide + 4, 5); put(shoe, x + step, foot - 3 - lift, wide + 2, 3); put('#ffffff', x + step, foot - 1 - lift, wide + 2, 1); }
  }
  const invader = ['.x...x.', '..xxx..', '.x.x.x.', 'xxxxxxx', 'x.x.x.x'];
  const bodies = [
    (put, foot, stride, t) => {
      legs(put, 50, foot, 15, 23, 6, '#c08a4c', '#8f8172', stride);
      put(rim, 10, 33, 25, 18); put('#f0a060', 11, 34, 23, 14); put('#f7efe4', 15, 32, 15, 18); put('#dccfc0', 27, 34, 3, 16); put('#f0a060', 19, 31, 7, 4);
      ['#e8362f', '#ff9a2e', '#48b06a', '#2a83c8', '#7a4bc0'].forEach((color, i) => put(color, 19 + i * 2, 39 + i % 2, 2, 3));
      // The rabbit under one arm.
      put(rim, 3, 37, 11, 17); put('#33313d', 4, 38, 9, 7); put('#3f3c4a', 5, 45, 7, 8); put(rim, 3, 29, 4, 9); put('#33313d', 4, 30, 2, 9); put(rim, 9, 31, 4, 7); put('#33313d', 10, 32, 2, 7); put('#ff3b3b', 5, 40, 2, 2); put('#ff3b3b', 10, 40, 2, 2); put('#e6b04a', 8, 42, 1, 2); put('#cfa878', 7, 38, 3, 1); put('#cfa878', 8, 47, 1, 1); put('#cfa878', 8, 50, 1, 1); put('#f0a060', 8, 45, 7, 3);
    },
    (put, foot, stride, t) => {
      put('#2a1512', 1, 34, 9, 13); put('#4a241c', 3, 34, 3, 14); put('#2a1512', 28, 27, 8, 21); put('#4a241c', 31, 27, 2, 20);
      legs(put, 45, foot, 14, 24, 9, '#8fb0c8', '#f4f4f4', stride * .7);
      put(rim, 15, 32, 18, 14); put('#5a2f22', 17, 33, 14, 12); put('#f0a060', 20, 31, 8, 3); put('#9cbdd4', 16, 45, 16, 3); put('#5f7f98', 16, 45, 16, 1);
      for (const [x, out] of [[14, -3], [31, 3]]) { put(rim, x - 1, 33, 5, 7); put('#f0a060', x, 34, 3, 6); put('#f0a060', x + out, 38, 3, 5); put('#f0a060', x + (out < 0 ? 0 : -1), 42, 4, 3); } put('#ffd34d', 12, 41, 3, 2);
    },
    (put, foot, stride, t) => {
      put(rim, 7, 34, 26, 15); put('#2f6b3f', 8, 35, 24, 12);
      legs(put, 47, foot, 13, 22, 7, '#2f6b3f', '#2f7a46', stride, 3);
      put(rim, 11, 33, 19, 15); put('#f6ead4', 12, 34, 17, 13); put('#f0a060', 18, 32, 6, 3); put('#3d8250', 12, 34, 3, 12); put('#3d8250', 26, 34, 3, 12);
      put(rim, 0, 36, 13, 6); put('#f0a060', 0, 36, 12, 5); invader.forEach((row, y) => [...row].forEach((dot, x) => { if (dot === 'x') put('#2f7a46', 17 + x, 38 + y, 1, 1); }));
      put('#f0a060', 28, 38, 4, 7); put(rim, 29, 37, 12, 12); put('#34343c', 30, 38, 10, 10); invader.forEach((row, y) => [...row].forEach((dot, x) => { if (dot === 'x') put(t % 1 < .5 ? '#5fe08a' : '#48c070', 32 + x, 40 + y, 1, 1); }));
    },
    (put, foot, stride, t, walking) => {
      const kick = walking ? 0 : Math.max(0, Math.sin(t * 3.4));
      put(rim, 7, 38, 18, 9); put('#26262e', 8, 39, 16, 7); put('#ffffff', 9, 39, 1, 7); put('#ffffff', 22, 39, 1, 7);
      if (walking) legs(put, 45, foot, 9, 17, 5, '#26262e', '#f4f4f4', stride, 6);
      else { put(rim, 8, 45, 7, foot - 45); put('#f0a060', 9, 45, 5, foot - 48); put(rim, 7, foot - 4, 10, 5); put('#f4f4f4', 8, foot - 3, 8, 3); const y = foot - 5 - kick * 4; put(rim, 16, 45, 7, y - 44); put('#f0a060', 17, 45, 5, y - 45); put(rim, 17 + kick * 4, y - 1, 10, 5); put('#f4f4f4', 18 + kick * 4, y, 8, 3); }
      const bx = 33 + (walking ? 0 : kick * 3), by = foot - 4 - (walking ? 0 : Math.max(0, Math.sin(t * 3.4 - .7)) * 14); put('ball', bx, by, 5); put('spots', bx, by, t);
    }
  ];
  function guest(i, x, feet, walking, happy, t) {
    const figure = family[i].figure(); if (!figure) return;
    const tall = [66, 64, 60, 57][i], hop = happy ? Math.abs(Math.sin(t * 9)) * 7 : walking ? Math.abs(Math.sin(t * 9)) * 2 : 0, left = Math.round(x - 20), top = Math.round(feet - tall - hop), bob = !walking && !happy && Math.sin(t * 2.4) > .4 ? 1 : 0;
    shadow(x, 15);
    const put = (color, px, py, w, h) => {
      if (color === 'ball') { disc(rim, left + px, top + py, w + 1); disc('#ffffff', left + px, top + py, w); }
      else if (color === 'spots') { for (let k = 0; k < 3; k++) { const a = w * 5 + k * 2.1; box('#26262e', left + px + Math.cos(a) * 3 - 1, top + py + Math.sin(a) * 3 - 1, 2, 2); } box('#26262e', left + px - 1, top + py - 1, 2, 2); }
      else box(color, left + px, top + py, w, h);
    };
    bodies[i](put, tall, walking ? Math.sin(t * 9) * 3 : 0, t, walking);
    g.imageSmoothingEnabled = false; g.drawImage(figure, left, top + bob);
  }
  // Two stand on each side of the fight. A tall phone shows the inner two.
  function guests(t, cheer, order = visit) {
    const k = part(t, .8, 2.6);
    for (const slot of [2, 3, 0, 1]) { const [spot, start] = [[62, -30], [258, 350], [24, -72], [296, 392]][slot]; guest(order[slot], mix(start, spot, k), slot < 2 ? 139 : 135, k > 0 && k < 1, Boolean(cheer) && k === 1 && Math.sin(t * 1.3 + slot * 1.7) > -.3, t + order[slot] * .7); }
  }
  // A fresh order each time, so a phone shows a different pair.
  const shuffled = () => family.map((_, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(pair => pair[1]);
  let names = null, ring = null;
  function crowd(t, cheer) {
    for (let i = 0; i < 27; i++) {
      const side = grain(i, 9, 4) < .5 ? 'w' : 'b', happy = cheer === side, up = happy ? Math.abs(Math.sin(t * 13 + i)) * 9 : Math.abs(Math.sin(t * 3 + i)) * 2, x = i * 12 - 2, y = 104 - up + i % 3 * 3, color = shirt(side);
      box('#1b1120', x - 1, y - 11, 11, 24); box(color, x, y, 9, 14); box(['#e8b48a', '#b67c58', '#8a5640'][i % 3], x + 1, y - 9, 7, 8); box(['#2a1a26', '#6b3a24', '#c9a15a'][i % 3], x + 1, y - 11, 7, 3); box('#1d1526', x + 2, y - 6, 1, 2); box('#1d1526', x + 6, y - 6, 1, 2);
      if (happy) { box(color, x - 2, y - 9, 2, 10); box(color, x + 9, y - 9, 2, 10); if (i % 4 === 0) { box('#8a6a4a', x + 10, y - 24, 1, 16); box(color, x + 11, y - 24, 9, 6); } }
      // Between hits people snack, sip and check their phones.
      else if (i % 5 === 1) { const sip = Math.sin(t * 1.4 + i) > .2 ? 5 : 0; box('#fff0c4', x + 6, y + 1 - sip, 4, 5); box('#ff4b5f', x + 8, y - 2 - sip, 1, 3); }
      else if (i % 5 === 3) { box('#e03a3a', x + 2, y + 2, 6, 6); box('#ffe08a', x + 2, y, 6, 2); if (Math.sin(t * 5 + i) > 0) box('#ffe08a', x + 5, y - 4, 2, 2); }
      else if (i % 5 === 4) { box('#140d1a', x + 5, y - 2, 4, 6); box('#7de8ff', x + 6, y - 1, 2, 4); }
    }
    // The names of the two sides, on signs above the crowd.
    if (names) for (const [x, side] of [[66, 'w'], [160, 'b'], [254, 'w']]) { const word = names[side], wide = word.length * 6 + 7, y = 84 - (cheer === side ? Math.abs(Math.sin(t * 9 + x)) * 5 : 0); box('#8a6a4a', x - 1, y + 6, 2, 14); box('#1b1120', x - wide / 2 - 1, y - 7, wide + 2, 14); box(shirt(side), x - wide / 2, y - 6, wide, 12); box('#fff3dd', x - wide / 2 + 2, y - 4, wide - 4, 8); text(word, x, y, 1, { top: '#1a0f1c', bottom: '#1a0f1c', edge: '#fff3dd', dark: '#fff3dd' }); }
    if (visit) guests(t, cheer);
    // Otherwise the two players stand at the ringside, each on their own side.
    else if (ring) for (const [side, x] of [['w', 62], ['b', 258]]) { const who = ring[side], happy = cheer === side; if (!who) continue; if (who[0] === 'f') guest(Number(who[1]), x, 139, false, happy, t); else { shadow(x, 13); People.draw(g, who, x, 139, t, happy); } }
  }
  // Dark heads in front of the camera, and embers in the air, give the flat stage some depth.
  function foreground(t, cheer) {
    for (let i = 0; i < 26; i++) { const k = (t * (.12 + grain(i, 2, 1) * .2) + grain(i, 1, 1)) % 1; box(i % 3 ? '#ffb45e' : '#fff0c4', grain(i, 3, 3) * W + Math.sin(t * 2 + i) * 6, H - k * H, 1 + i % 2, 1 + i % 2); }
    for (let i = 0; i < 14; i++) { const up = Math.abs(Math.sin(t * (cheer ? 11 : 2.4) + i * 1.7)) * (cheer ? 8 : 2), x = i * 25 - 4 + i % 2 * 5, y = 177 - up; disc('#0a0510', x, y, 7); box('#0a0510', x - 10, y + 6, 21, 20); if (cheer && i % 2) { box('#0a0510', x - 12, y - 11, 4, 20); box('#0a0510', x + 9, y - 11, 4, 20); } }
  }
  const pieceTitle = letter => pieceNames[letter.toLowerCase()].toUpperCase();
  // Health bars hug the edges of whatever part of the stage is on screen.
  function bars(left, right, a, b, time, edge) {
    for (const [letter, k, first] of [[left, a, true], [right, b, false]]) {
      const wide = 160 - edge - 21, x = first ? edge + 5 : 176, w = (wide - 4) * clamp(k);
      box('#fff', x, 8, wide, 11); box('#140d1a', x + 1, 9, wide - 2, 9); box('#a3202f', x + 2, 10, wide - 4, 7);
      const at = first ? x + wide - 2 - w : x + 2; box('#ffe45e', at, 10, w, 7); box('#ffb52e', at, 14, w, 3); box('#fff6c0', at, 11, w, 1);
      text(pieceTitle(letter), first ? x : x + wide, 27, 1, sideOf(letter) === 'w' ? {} : ice, first ? 0 : 1);
    }
    if (time) text(String(Math.max(0, Math.ceil(time))), 160, 14, 2);
  }

  // --- The race: both fighters trade blows while the players enter their combo ---
  const blows = ['punch', 'kick', 'upper', 'punch', 'kick', 'flip'];
  function trade(side, first, { events, age }) {
    let mine = null, theirs = null;
    for (const event of events) { if (event.at > age) break; if (event.side === side) mine = event; else if (event.hit) theirs = event; }
    const home = first ? 118 : 202, way = first ? 1 : -1, sway = Math.sin(clock * 7 + (first ? 0 : 2));
    if (mine?.hit && age - mine.at < .26) { const k = Math.min(1, (age - mine.at) / .06) * (1 - part(age, mine.at + .16, mine.at + .26)); return { pose: poses[blows[mine.n % 6]], x: home + way * 36 * k, up: mine.n % 6 === 2 ? 9 * k : 0, mood: 'mad' }; }
    if (theirs && age - theirs.at > .05 && age - theirs.at < .3) return { pose: poses.hurt, x: home - way * 9 * (1 - part(age, theirs.at + .05, theirs.at + .3)), mood: 'hurt', white: age - theirs.at < .1 && !calm };
    if (mine && !mine.hit && age - mine.at < .4) return { pose: poses.shock, x: home, mood: 'shock', oops: true };
    return { pose: poses.idle.map((v, i) => mix(v, poses.brace[i], sway * .25 + .25)), x: home + sway * 1.5, up: sway > .8 ? 1 : 0, mood: 'mad' };
  }
  // A capture begins with two chess pieces standing as stone. They crack, and the fighters inside burst out.
  const CRACK = .3, BURST = .68;
  function statue(letter, x, face, age) {
    const key = 'stone' + letter + progress.skin, art = icon(letter);
    if (!icons[key]) { const c = icons[key] = document.createElement('canvas'); c.width = art.width; c.height = art.height; const s = c.getContext('2d'); s.drawImage(art, 0, 0); s.globalCompositeOperation = 'color'; s.fillStyle = sideOf(letter) === 'w' ? '#a59c94' : '#6d7488'; s.fillRect(0, 0, c.width, c.height); s.globalCompositeOperation = 'destination-in'; s.drawImage(art, 0, 0); }
    const jitter = age > CRACK && !calm ? Math.round(Math.sin(age * 90 + x)) * (age > .5 ? 2 : 1) : 0, wide = 68, tall = 88, flip = letter.toLowerCase() === 'n' ? -face : face;
    box('#140d1a', x - 34, FLOOR - 1, 68, 9); box(sideOf(letter) === 'w' ? '#e8d3a8' : '#4d4a6b', x - 33, FLOOR, 66, 7); box('#ffffff', x - 33, FLOOR, 66, 1);
    g.save(); g.translate(Math.round(x) + jitter, FLOOR - tall + 2); g.scale(flip, 1); g.drawImage(icons[key], -wide / 2, 0, wide, tall);
    // Light leaks through the cracks. source-atop would touch the backdrop, so the cracks stay near the middle.
    const open = part(age, CRACK, BURST);
    for (let i = 0; i < 3; i++) { let cx = (i - 1) * 9, cy = tall - 8 - i * 7; for (let k = 0; k < 11 * open; k++) { box(k % 3 ? '#ffe45e' : '#ffffff', cx, cy, 2 + open * 1.5, 3); cx += (grain(k, i, 3) - .5) * 8; cx = clamp(cx, -13, 13); cy -= 3.4; } }
    g.restore();
  }
  function race(bout) {
    const { left, letters, run, size, age, phase, arena, edge } = bout, right = left === 'w' ? 'b' : 'w', ahead = run.w.i === run.b.i ? '' : run.w.i > run.b.i ? 'w' : 'b';
    place(arena); crowd(clock, phase === 'race' ? ahead : '');
    const both = [left, right].map((side, i) => ({ side, first: !i, ...(phase === 'race' ? trade(side, !i, bout) : { pose: act(clock % 1.2, [[0, 'idle', 0], [.6, 'brace', 0], [1.2, 'idle', 0]]).pose, x: i ? 202 : 118, mood: 'mad' }) }));
    const alive = phase !== 'intro' || age > BURST;
    if (phase === 'intro' && alive) for (const one of both) { const born = act(age - BURST, [[0, 'win', 0], [.28, 'win', 0], [.42, 'brace', 0]]); one.pose = born.pose; one.up = Math.sin(part(age, BURST, BURST + .3) * Math.PI) * 26; one.white = age < BURST + .06 && !calm; }
    for (const one of both) shadow(one.x, letters[one.side].toLowerCase() === 'r' ? 28 : 20);
    // Whoever is being hit is drawn first, so the punch lands in front.
    for (const one of both.sort((a, b) => (b.mood === 'hurt') - (a.mood === 'hurt'))) {
      if (!alive) { statue(letters[one.side], one.x, one.first ? 1 : -1, age); continue; }
      fighter(letters[one.side], one, { face: one.first ? 1 : -1, mood: one.mood, white: one.white });
      if (phase === 'intro') { const stone = side => sideOf(letters[side]) === 'w' ? ['#fff3c9', '#a59c94', '#6e6660'] : ['#93d5ef', '#6d7488', '#444a60']; boom(age, BURST, one.x, 112, .7); debris(age, BURST, one.x, 108, 34, stone(one.side), { speed: 190, life: .9, size: 8, lift: 1.4 }); }
      if (one.oops) text('?!', one.x, 62, 2, red);
    }
    const broke = phase === 'race' && [left, right].find(side => run[side].out);
    for (const event of bout.events) if (event.hit && phase === 'race') { const first = event.side === left, x = first ? 186 : 134, y = 92 + (event.n * 17) % 26; spark(age, event.at + .04, x, y, event.n > 3 ? 1.4 : 1, first ? '#ffe45e' : '#8fe8ff'); debris(age, event.at + .04, x, y, 7, ['#fff', '#ffe45e', '#ff9d2e'], { speed: 90, life: .35, size: 2 }); }
    foreground(clock, false);
    bars(letters[left], letters[right], 1 - run[right].i / size * .6, 1 - run[left].i / size * .6, phase === 'race' ? bout.limit - age : bout.limit, edge);
    const last = bout.events.filter(event => event.hit).at(-1);
    if (last && last.n > 1 && age - last.at < .6) text(last.n + ' HITS!', last.side === left ? edge + 8 : W - edge - 8, 44, 2, sideOf(letters[last.side]) === 'w' ? {} : ice, last.side === left ? 0 : 1);
    if (broke) { text('COMBO', 160, 74, 3, red); text('BROKEN!', 160, 100, 3, red); }
    if (phase === 'intro' && age > BURST + .3) { if (age < bout.wait - .45) { text(pieceTitle(letters[left]), 160, 56, 3, left === 'w' ? {} : ice); text('VS', 160, 76, 2, red); text(pieceTitle(letters[right]), 160, 97, 3, right === 'w' ? {} : ice); } else text('FIGHT!', 160, 76, 5); }
    return last && age - last.at < .09 && phase === 'race' ? 3 : phase === 'intro' && age > BURST && age < BURST + .22 ? 8 : 0;
  }

  // --- One super move per piece ---
  const titles = { p: ['TINY BUT', 'ANGRY!'], n: ['L-SHAPED', 'KICK!'], b: ['DIAGONAL', 'DOOM!'], r: ['CASTLE', 'CRUSH!'], q: ['ROYAL', 'RAGE!'], k: ['JUST ONE', 'POKE...'] };
  const strikes = { p: 1.05, n: .62, b: .95, r: .95, q: 1.15, k: 1.15 };
  const dances = {
    p: [[0, 'aim', 98], [.7, 'aim', 98], [.78, 'upper', 98, 6], [.9, 'aim', 98], [1.5, 'aim', 98], [1.8, 'win', 98]],
    n: [[0, 'brace', 98], [.07, 'upper', 98, 70], [.33, 'dive', 98, 84], [.37, 'dive', 110, 70], [.62, 'dive', 200, 24], [.95, 'idle', 176], [1.4, 'win', 176]],
    b: [[0, 'brace', 98], [.1, 'dash', 98], [.28, 'dash', 276, 66], [.34, 'dive', 276, 66], [.52, 'dive', 170, 4], [.58, 'dash', 170, 0], [.74, 'dash', 280, 60], [.8, 'dive', 280, 60], [.95, 'dive', 200, 6], [1.25, 'idle', 150], [1.6, 'win', 150]],
    r: [[0, 'brace', 98], [.1, 'upper', 98], [.34, 'upper', 150, 230], [1.4, 'upper', 160, 60], [1.55, 'idle', 160], [1.8, 'win', 160]],
    q: [[0, 'brace', 98], [.12, 'dash', 98], [.2, 'dash', 226], [1.14, 'dash', 262], [1.25, 'punch', 276], [1.6, 'idle', 276], [1.9, 'win', 276]],
    k: [[0, 'idle', 98], [.8, 'idle', 178], [.95, 'aim', 186], [1.5, 'aim', 186], [1.8, 'win', 186]]
  };
  // How long a super runs. A losing attacker gets back up, so that version needs a longer ending.
  const superTime = ({ hero, clean, quick }) => (quick ? .45 : .85) + strikes[hero.toLowerCase()] + .22 + (clean ? 1.5 : 2.75);
  function flat(x, paint, wobble = 0) { g.save(); g.translate(Math.round(x), FLOOR + 4); g.scale(1.6 + wobble, .2 - wobble * .2); g.translate(-Math.round(x), -FLOOR); paint(); g.restore(); }
  // The loser leaves in one of five undignified ways.
  function leave(kind, letter, age, x, real) {
    const pale = outfit(letter);
    if (kind === 'crumble') {
      if (age < 1.3) fighter(letter, { pose: poses.shock, x }, { face: -1, headless: true, scale: 1 - part(age, .1, .4) * .98, bare: true });
      const hop = Math.abs(Math.cos(age * 5)) * 60 * Math.exp(-age * 1.3), hx = x + Math.min(age, 1.4) * 28, top = 21 - pieceArt[letter.toLowerCase()].length;
      g.save(); g.translate(Math.round(hx), Math.round(FLOOR - 8 - hop)); g.rotate(age < 1.4 ? age * 7 : 9.42); g.imageSmoothingEnabled = false; g.drawImage(icon(letter), 0, top, 17, pale.head, -17, -pale.head, 34, pale.head * 2); g.restore();
      if (age > 1) { box('#8a6a4a', x + 6, FLOOR - 40, 2, 42); box('#fff', x + 8, FLOOR - 40 + Math.sin(real * 6), 18, 12); }
    } else if (kind === 'pancake') {
      const pop = Math.exp(-age * 4) * Math.sin(age * 26) * .5;
      flat(x, () => fighter(letter, { pose: poses.shock, x }, { face: -1, mood: 'hurt' }), pop);
      if (age > .5) for (let i = 0; i < 3; i++) { const a = real * 5 + i * 2.1; box('#ffe45e', x + Math.cos(a) * 22, FLOOR - 16 + Math.sin(a) * 5, 3, 3); }
    } else if (kind === 'ash') {
      // Burnt to a crisp. Two blinks, then dust.
      if (age < 1) { const eyes = fighter(letter, { pose: poses.shock, x }, { face: -1, solid: '#2a2028' }); if (real % .42 > .12) for (const dx of [-5, 1]) { box('#fff', eyes[0] + dx, eyes[1], 4, 4); box('#1d1526', eyes[0] + dx + 1, eyes[1] + 1, 2, 2); } }
      debris(age, 1, x, 116, 60, ['#2a2028', '#4a3b42', '#6a5a5c'], { speed: 30, life: 1.2, size: 5, lift: .2 }); if (age > 1.25) { box('#2a2028', x - 14, FLOOR, 28, 5); box('#4a3b42', x - 8, FLOOR - 4, 16, 5); }
    } else {
      // Straight up, with or without trousers.
      const wait = kind === 'boxers' ? .4 : 0, fly = Math.max(0, age - wait), up = fly * 330;
      if (up < 230) fighter(letter, { pose: fly ? poses.fall : poses.shock, x, up }, { face: -1, mood: 'shock', bare: kind === 'boxers', spin: -fly * 9 });
      const k = part(fly, .72, 1.1), s = Math.sin(k * Math.PI) * 13; if (k > 0 && k < 1) { box('#fff', x - s, 34, s * 2, 2); box('#fff', x - 1, 35 - s, 2, s * 2); disc('#ffe45e', x, 35, s * .3); }
    }
  }
  function superMove({ hero, foe, mirror, clean, quick, arena, seed, edge }, real) {
    const kind = hero.toLowerCase(), lead = quick ? .45 : .85, hit = lead + strikes[kind], t = freeze(real, [[hit, .22]]), m = t - lead, age = t - hit, FX = 226, side = sideOf(hero);
    const done = age >= 0, rage = kind === 'q' && m > .15 && !done, banner = t < lead, how = !clean ? '' : kind === 'r' ? 'pancake' : foe.toLowerCase() === 'r' ? 'crumble' : ['sky', 'ash', 'boxers', 'crumble'][seed % 4];
    place(arena); crowd(real, done ? side : '');
    const turn = x => mirror ? W - x : x, pale = outfit(foe).cloth, me = act(m, dances[kind]);
    g.save(); if (mirror) { g.translate(W, 0); g.scale(-1, 1); }
    if (banner || rage) { g.globalAlpha = rage ? 1 : .8; box(rage ? '#c4122f' : '#0a0512', 0, 0, W, H); g.globalAlpha = 1; speedLines(real, rage ? '#7a0a1c' : '#c42f45', 34); if (rage) box('#0a0410', 0, FLOOR, W, H - FLOOR); }
    if (rage) {
      // Two flat colors and nothing else.
      fighter(foe, { pose: poses.shock, x: FX }, { face: -1, solid: '#0a0410' });
      for (let i = 0; i < 9; i++) { const at = .2 + i * .1; slash(part(m, at, at + .28), FX - 4 + (grain(i, 1, 1) - .5) * 50, 105 + (grain(i, 2, 1) - .5) * 40, 190, grain(i, 3, 1) * 3.1, '#ffffff', 7); if (m > at && m < at + .1) fighter(hero, { pose: poses[i % 2 ? 'punch' : 'kick'], x: FX + (i % 2 ? 40 : -40), up: grain(i, 5, 5) * 40 }, { face: i % 2 ? -1 : 1, white: 1 }); }
    } else {
      const falls = kind === 'r' && m > .34 && age < .4, squashed = !clean && age > 1.4, poke = kind === 'k' && age < 0 && m > .9;
      if (!falls) shadow(me.x, kind === 'r' ? 28 : 20);
      if (!done) {
    const peppered = kind === 'p' && m > .1 && m < .72, sliced = kind === 'b' && m > .15, looming = kind === 'r' && m > .3;
    shadow(FX, looming ? mix(20, 70, part(m, .3, .95)) : 24);
    fighter(foe, { pose: poses[banner ? 'idle' : peppered || sliced ? 'hurt' : kind === 'k' && !poke ? 'idle' : 'shock'], x: FX + (peppered ? Math.round(Math.sin(real * 70)) * 2 : 0) }, { face: -1, mood: banner || kind === 'k' && !poke ? 'mad' : peppered || sliced ? 'hurt' : 'shock' });
      } else if (clean) leave(how, foe, age, FX, real);
      else { const eyes = fighter(foe, { pose: age < 1.4 ? poses.hurt : poses.win, x: FX - Math.min(8, age * 8) }, { face: -1, solid: age < 1.5 ? '#2a2028' : '', mood: 'happy' }); if (age < 1.5 && real % .42 > .12) for (const dx of [-5, 1]) { box('#fff', eyes[0] + dx, eyes[1], 4, 4); box('#1d1526', eyes[0] + dx + 1, eyes[1] + 1, 2, 2); } }
      if (!banner && (kind === 'n' || kind === 'b') && !done) for (let i = 3; i > 0; i--) fighter(hero, act(m - i * .045, dances[kind]), { ghost: ['#ffe45e', '#ff8a3c', '#c42f45'][i - 1] });
      const mine = () => fighter(hero, me, { mood: done && age > .3 ? 'happy' : 'mad', gun: kind === 'p', face: done && me.x > FX ? -1 : 1 });
      if (squashed) flat(me.x, mine); else if (!falls) mine();
      if (kind === 'p' && m > .08 && m < .74) for (let i = 0; i < 5; i++) { const k = (real * 5 + i / 5) % 1; box('#fff', 122 + k * 92, 132, 8, 2); box('#ffe45e', 118 + k * 92, 132, 4, 2); if (k < .2) disc('#ffe45e', 124, 132, 6); if (k > .9) spark(.05, 0, FX - 8, 100 + i * 9, .5); }
      if (kind === 'p' && m > .78 && !done) { const k = part(m, .78, 1.05), x = mix(112, FX, k), y = 116 - Math.sin(k * Math.PI) * 74 - k * 6; disc('#140d1a', x, y, 5); disc('#7d8a42', x - 1, y - 1, 3); box('#ffe45e', x + 2, y - 6, 2, 3); }
      if (kind === 'b') for (const [at, angle] of [[.16, -.6], [.4, .7], [.63, -.6], [.82, .7]]) { slash(part(m, at, at + .2), FX - 6, 104, 210, angle, '#ffffff', 8); slash(part(m, at + .04, at + .28), FX - 6, 110, 190, angle, skins[progress.skin][side][2], 5); }
      if (kind === 'r' && m > .6 && age < .4) {
    // The rook returns, several sizes up.
    const y = mix(-190, FLOOR + 6, part(m, .6, .95) ** 2) - (done ? Math.abs(Math.sin(age * 20)) * 5 * (1 - age * 2) : 0); g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = 1 - part(age, .3, .4); g.drawImage(icon(hero), 0, 8, 17, 14, FX - 76, y - 126, 153, 126); for (const dx of [-26, 12]) { box('#fff', FX + dx, y - 76, 15, 15); box('#1d1526', FX + dx + 5, y - 68, 7, 7); box('#1d1526', FX + dx - 2, y - 82, 19, 5); } g.restore();
      }
      if (kind === 'q' && done && age < .02 && !calm) { slash(.5, 160, 90, 420, -.42, '#ffffff', 11); slash(.5, 160, 90, 420, .5, '#c4122f', 6); }
      const size = kind === 'k' ? 2.6 : kind === 'p' ? 1.5 : 1.8;
      boom(age, 0, FX, 110, size); boom(age, .16, FX - 30, 128, size * .5); boom(age, .27, FX + 28, 96, size * .6); boom(age, how === 'boxers' ? .4 : 9, FX, 138, 1);
      debris(age, 0, FX, 112, 64, [pale[2], pale[1], pale[0], '#ffe45e'], { speed: 200, life: 1.6, size: 6, lift: 1.6 });
      if (squashed) { boom(age, 1.4, me.x, 146, .9); debris(age, 1.4, me.x, 146, 26, ['#8a7a88', '#5b4a58'], { speed: 150, life: .8, size: 4 }); }
    }
    g.restore();
    foreground(real, done);
    if (!clean && age > 1.12) {
      // The chess never changes: a captured piece may win the fight, but it still leaves the board.
      const x = turn(me.x), y = mix(-60, FLOOR - 2, part(age, 1.12, 1.4) ** 2); box('#140d1a', x - 32, y - 40, 64, 42); box('#5b5468', x - 30, y - 38, 60, 38); box('#7d7590', x - 30, y - 38, 60, 5); box('#140d1a', x - 9, y - 50, 18, 11); box('#5b5468', x - 6, y - 47, 12, 8); text('CAPTURED', x, y - 17, 1);
    }
    bars(...(mirror ? [foe, hero] : [hero, foe]), ...(mirror ? [done ? 0 : .4, .7] : [.7, done ? 0 : .4]), 0, edge);
    if (banner) {
      const k = out(part(t, 0, lead * .25)) * (1 - part(t, lead * .82, lead)), flip = mirror ? -1 : 1;
      g.save(); g.imageSmoothingEnabled = false; if (mirror) { g.translate(W, 0); g.scale(-1, 1); }
      box(blend(shirt(side), '#3a0a20', .35), 0, 56, W * k, 68); box('#ffe45e', 0, 54, W * k, 3); box('#ffe45e', 0, 123, W * k, 3); g.beginPath(); g.rect(0, 57, W, 66); g.clip();
      const head = outfit(hero).head + 1, top = 21 - pieceArt[kind].length; g.translate(mix(-150, edge + 4, k), 46); if (kind === 'n') { g.translate(119, 0); g.scale(-1, 1); } g.drawImage(icon(hero), 0, top, 17, head, 0, 74 - head * 7, 119, head * 7); g.restore();
      if (k > .9) { const x = 160 + flip * (edge ? 32 : 44); text(titles[kind][0], x, edge ? 76 : 71, edge ? 2 : 3); text(titles[kind][1], x, edge ? 103 : 104, edge ? 3 : 4, red); }
    }
    if (done && age < .05 && !calm) { g.globalCompositeOperation = 'difference'; box('#fff', 0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
    if (clean && age > .2) text('K.O.!', turn(edge ? 118 : 104), 62, edge ? 5 : 6, red);
    if (!clean && age > .2 && age < 1.12) text('LAST STAND!', 160, 48, 3, ice);
    if (!clean && age > 1.5) text('STILL CAPTURED', 160, 48, edge ? 2 : 3, red);
    return done && age < .35 ? 7 : age > 1.4 && age < 1.6 && !clean ? 5 : rage ? 2 : 0;
  }

  // --- Cutscenes ---
  // A pawn reaches the end of the board.
  function storm(real, side, kind) {
    const ours = piece => dress(piece, side), theirs = piece => dress(piece, side === 'w' ? 'b' : 'w'), tone = outfit(theirs('r')).cloth;
    const t = freeze(real, [[3.5, .12]]), blown = t > 3.5, scroll = Math.min(t, 1.6) * 90;
    const back = ruins(), slide = scroll * .3 % W; g.drawImage(back, -slide, 0); g.drawImage(back, W - slide, 0);
    for (let i = 0; i < 26; i++) { const x = ((i * 37 - scroll) % 400 + 400) % 400 - 30; box(i % 2 ? '#553a2e' : '#a37f58', x, 128 + i * 17 % 46, 6 + i % 5 * 3, 2); }
    const tank = 262 + Math.max(0, 1.6 - t) * 130, recoil = t > 2.2 && t < 2.35 ? 5 : 0;
    shadow(tank, 40);
    if (!blown) {
      // The rook tank: a castle on treads.
      const x = tank + recoil, shake = t % .14 < .07 ? 1 : 0, rows = [['#140d1a', 0], [tone[1], 1]];
      for (const [c, p] of rows) { box(c, x - 40 + p, FLOOR - 17 + p, 80 - p * 2, 18 - p * 2); box(c, x - 32 + p, FLOOR - 38 - shake + p, 62 - p * 2, 24 - p * 2); box(c, x - 20 + p, FLOOR - 66 - shake + p, 40 - p * 2, 32 - p * 2); for (const k of [0, 1, 2]) box(c, x - 23 + k * 17 + p, FLOOR - 76 - shake + p, 12 - p * 2, 14 - p * 2); box(c, x - 62 + p, FLOOR - 57 - shake + p, 44 - p, 10 - p * 2); }
      box(tone[2], x - 31, FLOOR - 37 - shake, 60, 4); box(tone[2], x - 19, FLOOR - 65 - shake, 38, 4); box(tone[0], x + 8, FLOOR - 60 - shake, 11, 24); box(tone[2], x - 60, FLOOR - 56 - shake, 40, 3);
      for (let i = 0; i < 5; i++) { disc('#140d1a', x - 30 + i * 15, FLOOR - 8, 7); disc('#8a93b8', x - 30 + i * 15, FLOOR - 8, 4); box('#140d1a', x - 31 + i * 15 + Math.sin(real * 9) * 3, FLOOR - 9 + Math.cos(real * 9) * 3, 2, 2); }
      box('#fff', x - 12, FLOOR - 54 - shake, 7, 7); box('#fff', x + 1, FLOOR - 54 - shake, 7, 7); box('#140d1a', x - 12, FLOOR - 51 - shake, 3, 4); box('#140d1a', x + 1, FLOOR - 51 - shake, 3, 4); box('#140d1a', x - 13, FLOOR - 57 - shake, 9, 2); box('#140d1a', x, FLOOR - 57 - shake, 9, 2);
      if (recoil) { disc('#ffe45e', x - 66, FLOOR - 52, 11); disc('#fff', x - 66, FLOOR - 52, 6); }
    }
    if (t > 2.2 && t < 2.62) { const k = part(t, 2.2, 2.62), x = mix(190, 96, k), y = mix(98, 140, k); disc('#140d1a', x, y, 6); disc('#ff9d2e', x + 7, y - 3, 5); disc('#ffe45e', x + 10, y - 4, 3); }
    const step = Math.floor(real * 9) % 2 ? 'run1' : 'run2', walking = t < 1.6;
    const pawn = walking ? { pose: poses[step], x: 84 } : act(t, [[1.6, 'aim', 84], [2.35, 'aim', 84], [2.45, 'dive', 88, 30], [2.62, 'dive', 96, 50], [2.95, 'aim', 112], [3.05, 'upper', 114, 8], [3.2, 'aim', 116], [4.2, 'shock', 118], [4.6, 'shock', 118, 14], [5.3, 'win', 118], [9, 'win', 118]]), big = t > 4.9;
    const other = i => ({ pose: poses[Math.floor(real * 9 + i) % 2 ? 'run1' : 'run2'], x: 84 - i * 34 + (t > 1.6 ? (t - 1.6) * (t > 3.7 ? 150 : 0) * (t > 3.7 ? part(t, 3.7, 5) : 0) : 0) });
    for (const i of [2, 1]) { const mate = walking || blown ? other(i) : { pose: poses.brace, x: 84 - i * 34 }; if (mate.x < W + 30) { shadow(mate.x, 11); fighter(ours('p'), mate, { gun: true, mood: blown ? 'happy' : 'mad' }); } }
    shadow(pawn.x, big ? 18 : 12);
    // Promotion: the helmet pops off and a queen steps out of the light.
    if (t > 4.2 && t < 5) { const k = part(t, 4.2, 4.9); for (let i = 0; i < 5; i++) box(['#ffb52e', '#ffe45e', '#fff', '#ffe45e', '#ffb52e'][i], 118 - 20 * k + i * 8 * k, 0, 8 * k + 1, FLOOR + 4); }
    if (big) fighter(ours(kind), { pose: pawn.pose, x: 118 }, { mood: 'happy' }); else fighter(ours('p'), pawn, { gun: true, mood: t > 4.2 ? 'shock' : 'mad', white: t > 4.6 });
    if (t > .5 && t < 2.2 || t > 2.95 && t < 3.05) for (let i = 0; i < 4; i++) { const k = (real * 3 + i / 4) % 1; box('#fff', pawn.x + 24 + k * 170, 131, 7, 2); box('#ffe45e', pawn.x + 20 + k * 170, 131, 4, 2); if (k < .15) disc('#ffe45e', pawn.x + 25, 131, 5); }
    if (t > 1.6 && t < 2.2) spark(t % .18, .02, tank - 24, 116, .5);
    // The grenade that settles it.
    if (t > 3.1 && t < 3.5) { const k = part(t, 3.1, 3.5), x = mix(128, 258, k), y = 118 - Math.sin(k * Math.PI) * 70 - k * 18; disc('#140d1a', x, y, 5); disc('#7d8a42', x - 1, y - 1, 3); box('#ffe45e', x + 2, y - 6, 2, 3); }
    boom(t, 2.6, 92, 140, .9); boom(t, 3.5, 258, 108, 2); boom(t, 3.72, 236, 128, 1.2); boom(t, 3.9, 282, 122, 1.3);
    debris(t, 3.5, 258, 110, 70, [tone[1], tone[2], tone[0], '#140d1a'], { speed: 220, life: 1.9, size: 7, lift: 1.7 });
    if (blown && t < 7.6) {
      // The driver bails out, on fire and in a hurry.
      const k = t - 3.5, x = 258 + (k < .9 ? -k * 40 : -36 + (k - .9) * 100), y = k < .9 ? Math.sin(k / .9 * Math.PI) * 96 : 0;
      if (x < W + 30) { fighter(theirs('b'), { pose: k < .9 ? poses.shock : poses[Math.floor(real * 14) % 2 ? 'run1' : 'run2'], x, up: y }, { mood: 'shock', spin: k < .9 ? k * 7 : 0 }); if (k > .9) for (let i = 0; i < 4; i++) disc(['#ff9d2e', '#ffe45e', '#d8432b'][i % 3], x - 7 - i * 5, FLOOR - 40 - Math.abs(Math.sin(real * 20 + i)) * 7, 5 - i); if (k > 1 && k < 1.7) text('HOT HOT HOT!', Math.min(x, 262), 72, 1, red); }
    }
    if (walking && t < 1.3) text('PAWN STORM', 160, 40, 4);
    if (t > 3.6 && t < 4.3) text('TANK DOWN!', 150, 46, 3, red);
    if (t > 4.95) text('PROMOTED!', 160, 46, 5);
    return t >= 3.5 && t < 4.1 ? 7 : t > 2.6 && t < 2.8 ? 3 : 0;
  }
  // Checkmate.
  function finish(real, side, kind) {
    const ours = piece => dress(piece, side), theirs = piece => dress(piece, side === 'w' ? 'b' : 'w');
    const t = freeze(real, [[3.1, .5]]), cut = t > 1.75 && t < 3.1, done = t >= 3.1, launch = 4.35;
    g.drawImage(throne(), 0, 0);
    const king = { pose: t < 1.4 ? poses.idle : t < launch ? poses.shock : poses.fall, x: 222 }, up = t > launch ? (t - launch) * 330 : 0;
    const queen = act(t, [[0, 'idle', 60], [.95, 'idle', 60], [1.2, 'brace', 60], [1.7, 'brace', 60], [1.8, 'dash', 80], [3.05, 'dash', 262], [3.15, 'punch', 276], [4, 'idle', 278], [4.8, 'win', 278], [9, 'win', 278]]);
    if (cut) {
      // Two flat colors and nothing else: the signature super-move look.
      box('#c4122f', 0, 0, W, H); speedLines(real, '#7a0a1c', 40); box('#0a0410', 0, FLOOR, W, H - FLOOR);
      fighter(theirs('k'), king, { face: -1, ghost: '#0a0410' }); fighter(theirs('k'), king, { face: -1, ghost: '#0a0410' });
      for (let i = 0; i < 9; i++) slash(part(t, 1.95 + i * .1, 2.25 + i * .1), 218 + (grain(i, 1, 1) - .5) * 50, 105 + (grain(i, 2, 1) - .5) * 40, 190, grain(i, 3, 1) * 3.1, '#ffffff', 7);
      for (let i = 0; i < 9; i++) { const at = 1.95 + i * .1; if (t > at && t < at + .1) fighter(ours(kind), { pose: poses[i % 2 ? 'punch' : 'kick'], x: 222 + (i % 2 ? 40 : -40), up: grain(i, 5, 5) * 40 }, { face: i % 2 ? -1 : 1, white: 1 }); }
    } else {
      shadow(222, Math.max(4, 28 - up * .1)); shadow(queen.x);
      if (up < 230) fighter(theirs('k'), { ...king, up }, { face: -1, mood: t < 1.4 ? 'happy' : 'shock', bare: done && t > 3.5, spin: up ? -(t - launch) * 9 : 0 });
      // The robe falls a moment after the blade.
      if (t > 3.5 && t < 4.6) { const k = part(t, 3.5, 3.9); g.globalAlpha = 1 - part(t, 4.3, 4.6); box('#4d1230', 200, 100 + k * 40, 44, 12 + (1 - k) * 22); box('#8c1f3c', 202, 101 + k * 40, 38, 8 + (1 - k) * 18); box('#ffce5a', 200, 110 + k * 40, 44, 2); g.globalAlpha = 1; }
      fighter(ours(kind), queen, { face: t > 3.9 ? -1 : 1, mood: t > 4.6 ? 'happy' : 'mad' });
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
  }

  // The canvas shows the whole stage, or its middle on a tall phone.
  let shake = 0;
  function paint(canvas, edge, time, quiet, scene) {
    if (canvas.width !== W - edge * 2) { canvas.width = W - edge * 2; canvas.height = H; }
    g = canvas.getContext('2d'); calm = quiet; clock = time;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false; g.fillStyle = '#0a0512'; g.fillRect(0, 0, W, H);
    const jolt = () => calm ? 0 : Math.round((Math.random() - .5) * shake);
    g.translate(jolt() - edge, jolt());
    shake = scene() || 0;
  }
  // Crown Quest draws many fighters at once, so it keeps finished frames and reuses them.
  const stamps = new Map();
  function stamp(letter, name, pose, x, up, { face = 1, ...look } = {}) {
    const phase = 'nqk'.includes(letter.toLowerCase()) && !look.ghost && !/^(brace|punch|upper).*run1run2/.test(name) ? Math.floor(clock * 7) % 4 : 0, key = [letter, progress.skin, coat, name, phase, JSON.stringify(look)].join();
    let frame = stamps.get(key);
    if (frame) { stamps.delete(key); stamps.set(key, frame); }
    else {
      // Full: forget the picture that was used longest ago.
      if (stamps.size >= 400) stamps.delete(stamps.keys().next().value);
      const real = g, now = clock;
      frame = document.createElement('canvas'); frame.width = 200; frame.height = H;
      g = frame.getContext('2d'); g.imageSmoothingEnabled = false; clock = phase * .143;
      fighter(letter, { pose, x: 100 }, look);
      g = real; clock = now; stamps.set(key, frame);
    }
    g.save(); g.translate(Math.round(x), -Math.round(up)); if (face < 0) g.scale(-1, 1); g.drawImage(frame, -100, 0); g.restore();
  }
  // One fighter standing still on a 60 by 84 picture.
  function preview(canvas, letter, color = '') {
    const real = g, now = clock, was = coat; g = canvas.getContext('2d'); g.imageSmoothingEnabled = false; clock = 0; coat = color;
    g.clearRect(0, 0, 60, 84); g.save(); g.translate(-72, -70); fighter(letter, { pose: poses.idle, x: 100 }, { mood: 'happy' }); g.restore(); g = real; clock = now; coat = was;
  }
  const kit = { crowd, speedLines, flat, bars, W, H, FLOOR, canvas: () => g, box, disc, text, boom, debris, spark, slash, shadow, stamp, poses, mix, clamp, part, foreground, dojo, icon, red, ice, guests };
  return { kit, preview, setCoat(value) { coat = value || ''; }, setNames(value) { names = value; }, setRing(value) { ring = value; }, setVisit(value) { visit = Array.isArray(value) ? value : value ? shuffled() : null; }, paint, race, superMove, superTime, strikes, storm, finish };
})();
