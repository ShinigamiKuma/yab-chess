// Everyone who moves. A body is a set of small voxel parts hung on joints. A pose is a list of joint angles, and a
// move is a list of poses with times. Facing is +z, right hand is -x, and a negative pitch swings a limb forward.
const Folk = (() => {
  const rgb = hexColor, parts = {};
  const unit = .056;
  const cells = (name, map, center, u = unit) => { const made = new MeshMaker().cells(map, u, center).done(); for (let i = 11; i < made.points.length; i += 12) made.points[i] = 6; return parts[name] = Gfx.mesh('part-' + name, made); };
  // A block of voxels with soft corners. paint(x, y, z) gives [color, glow] or nothing.
  function block(name, w, h, d, paint, { round = 1, hang = false, u = unit } = {}) {
    const map = new Map();
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) {
      const ex = x === 0 || x === w - 1, ey = y === 0 || y === h - 1, ez = z === 0 || z === d - 1; if (round && ex + ey + ez > (round > 1 ? 1 : 2)) continue;
      const c = paint(x, y, z); if (!c) continue; const [color, glow = 0] = Array.isArray(c) ? c : [c]; map.set(x + ',' + y + ',' + z, { color: rgb(color).map(v => v * (.88 + grain(x, y, z) * .24)), glow });
    }
    return cells(name, map, [w / 2, hang ? h : 0, d / 2], u);
  }
  // A round shape: one radius for each row from the foot up.
  function turned(name, rows, paint, { u = unit, squash = 1 } = {}) {
    const r0 = Math.ceil(Math.max(...rows)) + 1, map = new Map();
    rows.forEach((r, y) => { for (let x = -r0; x <= r0; x++) for (let z = -r0; z <= r0; z++) { const f = Math.hypot(x, z / squash); if (f > r + .2) continue; const c = paint(x, y, z, f, r); if (!c) continue; const [color, glow = 0] = Array.isArray(c) ? c : [c]; map.set(x + ',' + y + ',' + z, { color: rgb(color).map(v => v * (.88 + grain(x, y, z) * .24)), glow }); } });
    return cells(name, map, [.5, 0, .5], u);
  }
  // The knight's head: the flat chess drawing, blown up round.
  function horse(name, skin, u = unit) {
    const art = pieceArt.n, rows = 13, on = (r, c) => r >= 0 && r < rows && art[r]?.[c] && art[r][c] !== '.', map = new Map();
    for (let r = 0; r < rows; r++) for (let c = 0; c < 15; c++) { if (!on(r, c)) continue; let far = 9; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (!on(r + a, c + b)) far = Math.min(far, Math.hypot(a, b)); const mark = art[r][c], mane = mark === 'm', deep = Math.max(1, Math.min(4, Math.round(far * 1.15 + (c > 5 ? .6 : 0)))), wide = mane ? Math.min(2, deep) : deep;
      for (let x = -wide; x <= wide; x++) { const edge = Math.abs(x) === wide; let color = mane ? skin[1] : skin[0], glow = 0; if (mark === 'g') { color = edge ? skin[2] : skin[0]; glow = edge ? .75 : 0; } if (mark === 'd') color = skin[3]; if (r < 2 && c < 9) color = Math.abs(x) >= 1 ? skin[0] : null; if (!color) continue; map.set(x + ',' + (rows - r) + ',' + (6 - c), { color: rgb(color).map(v => v * (.86 + grain(x, r, c) * .24)), glow }); } }
    return cells(name, map, [.5, 1, .5], u);
  }

  const looks = {
    hero: { coat: '#2b3350', trim: '#e8ad3e', cloth: '#c22a2a', legs: '#4a2f35', boot: '#2a1d25', glove: '#7a4a2c' },
    pawn: { coat: '#3a3f86', trim: '#7fd2ff', cloth: '#262a5c', legs: '#23244a', boot: '#15142c', glove: '#7488e0' },
    bishop: { coat: '#4b2f7d', trim: '#d9a83e', cloth: '#6a3fa8', legs: '#33205a', boot: '#1d1238', glove: '#8a62d0' },
    rook: { coat: '#5b6a86', trim: '#ff8a3c', cloth: '#3a4560', legs: '#434f69', boot: '#262d40', glove: '#7a8aa8' },
    star: { coat: '#4a3aa8', trim: '#ffc44a', cloth: '#7a4fe0', legs: '#5a86e8', boot: '#e8b04a', glove: '#8fd0ff' },
    bull: { coat: '#7a2b22', trim: '#e8b04a', cloth: '#46120f', legs: '#55606f', boot: '#262d40', glove: '#a5553a' },
    // The other star signs on the road. Each one has its own colours and builds on the same shapes.
    aries: { coat: '#c8553a', trim: '#ffe08a', cloth: '#7a2a1c', legs: '#5b3a2a', boot: '#2a1a14', glove: '#e8a070' },
    gemini: { coat: '#3a9e8f', trim: '#ffe9a8', cloth: '#1f5f66', legs: '#24404a', boot: '#142a30', glove: '#8fe0cf' },
    cancer: { coat: '#5f7fb8', trim: '#cfe4ff', cloth: '#34507e', legs: '#2c3e63', boot: '#182238', glove: '#a9c9f0' },
    leo: { coat: '#d9922a', trim: '#fff0a0', cloth: '#8a4a12', legs: '#6b3a14', boot: '#3a1e0a', glove: '#ffc766' },
    virgo: { coat: '#6ab04c', trim: '#f4f7c0', cloth: '#3a6b2a', legs: '#2f4f24', boot: '#1a2e14', glove: '#a8dc88' },
    libra: { coat: '#d65e9a', trim: '#ffd6ec', cloth: '#7a2c56', legs: '#4a2440', boot: '#260f22', glove: '#f59ac8' },
    scorpio: { coat: '#8a1f2e', trim: '#ff7a5a', cloth: '#4a0f18', legs: '#3a1418', boot: '#1d0709', glove: '#c0404c' },
    capricorn: { coat: '#4d5a3a', trim: '#c9b27a', cloth: '#2e3a24', legs: '#3d4a33', boot: '#1e2616', glove: '#9aa57a' },
    aquarius: { coat: '#2f8fc9', trim: '#b8f0ff', cloth: '#1a5a86', legs: '#1f4a6b', boot: '#0f2738', glove: '#8fe0ff' },
    pisces: { coat: '#7b6fd6', trim: '#d8ccff', cloth: '#4a3f9a', legs: '#3a3370', boot: '#1e1a44', glove: '#b6a8ff' }
  };
  function outfit(name, l, { w = 9, bulk = 0 } = {}) {
    block(name + '-chest', w + bulk, 9 + (bulk >> 1), 6 + (bulk >> 1), (x, y, z) => { const mid = Math.abs(x - (w + bulk - 1) / 2), front = z >= 5 + (bulk >> 1) - 1; if (y === 0 || y === 1) return y ? l.trim : l.cloth; if (y > 6 && mid > (w + bulk) / 2 - 2) return l.trim; if (front && mid < 1) return y > 3 ? l.trim : l.cloth; if (front && y === 4) return l.cloth; return l.coat; });
    block(name + '-hips', w - 1 + bulk, 5, 6 + (bulk >> 1), (x, y, z) => y > 3 ? l.trim : (x + z) % 5 === 0 ? l.cloth : l.legs);
    block(name + '-upper', 4 + (bulk >> 1), 7, 4 + (bulk >> 1), (x, y) => y > 4 ? l.trim : l.coat, { hang: true }); block(name + '-fore', 4 + (bulk >> 1), 7, 4 + (bulk >> 1), (x, y) => y < 3 ? l.glove : y === 3 ? l.trim : l.coat, { hang: true });
    block(name + '-thigh', 4 + (bulk >> 1), 7, 5 + (bulk >> 1), () => l.legs, { hang: true }); block(name + '-shin', 4 + (bulk >> 1), 7, 5 + (bulk >> 1), (x, y, z) => y < 2 ? l.boot : y === 6 ? l.trim : z > 3 ? l.trim : l.boot, { hang: true }); block(name + '-foot', 4 + (bulk >> 1), 2, 7 + (bulk >> 1), () => l.boot, { hang: true });
  }
  function build() {
    for (const [name, look] of Object.entries(looks)) outfit(name, look, { bulk: name === 'rook' || name === 'bull' ? 5 : 0 });
    // Taurus: a bull's head with a castle for a crown.
    block('bull-head', 23, 15, 14, (x, y, z) => { const ax = Math.abs(x - 11); if (ax <= 3 && y >= 1 && y <= 4 && z >= 9) return z === 13 && y === 3 && ax === 2 ? '#2a0f0c' : z === 13 && y === 1 && ax < 2 ? ['#ffd45a', .5] : '#d29a78'; if (z === 9 && y === 6 && (ax === 2 || ax === 3)) return ['#ff7a1e', 1]; if (ax <= 5 && y >= 2 && y <= 8 && z >= 1 && z <= 9) return y > 6 && z > 7 ? '#5a1c14' : '#96392a'; if (z >= 4 && z <= 6 && (ax >= 6 && ax <= 8 && y >= 7 && y <= 8 || ax >= 8 && ax <= 9 && y >= 8 && y <= 10 || ax === 10 && y >= 10 && y <= 12 || ax === 11 && y >= 12)) return y > 11 ? ['#fff6dc', .25] : '#ecd9b0'; if (ax <= 4 && z >= 2 && z <= 8 && y >= 9 && y <= 12) { const rim = ax === 4 || z === 2 || z === 8; if (y < 11) return y === 10 && rim ? '#e8b04a' : '#8a93a8'; return rim && (x + z) % 3 ? '#8a93a8' : null; } return null; }, { round: 0 });
    horse('hero-head', ['#d9b27a', '#c9481c', '#ffd24a', '#3a2320']);
    const ball = (cap, skin, eye) => (x, y, z, f, r) => { if (y < 2) return cap; if (y === 7 && f > r - 1) return cap; const face = z > 2.4 && f > r - 1.1; if (face && y > 3 && y < 7) { const ax = Math.abs(x); if (ax > 0 && ax < 3 && !(y === 6 && ax === 1)) return [eye, .95]; if (y === 6 || ax === 3) return '#10102a'; } return skin; };
    turned('pawn-head', [4.6, 4.2, 3.4, 4.6, 5.2, 5.4, 5.4, 5.3, 4.8, 3.9, 2.4], ball('#7fd2ff', '#4d6fd8', '#ff4a5e')); turned('red-head', [4.6, 4.2, 3.4, 4.6, 5.2, 5.4, 5.4, 5.3, 4.8, 3.9, 2.4], ball('#ffb03a', '#b8322f', '#fff07a'));
    turned('friend-head', [4.6, 4.2, 3.4, 4.6, 5.2, 5.4, 5.4, 5.3, 4.8, 3.9, 2.4], (x, y, z, f, r) => { if (y < 2) return '#d9822f'; if (z > 3 && f > r - 1.1 && (y === 5 || y === 6) && (Math.abs(x) === 2)) return '#241414'; if (z > 3 && y === 3 && Math.abs(x) < 2 && f > r - 1.1) return '#b4552f'; return '#f4dcae'; });
    turned('bishop-head', [4.4, 3.4, 3.2, 4.4, 5, 5.2, 5, 4.7, 4.2, 3.6, 3, 2.3, 1.5, .8, 1.3, .6], (x, y, z, f, r) => { if (y > 12) return ['#ffd86a', .5]; if (y < 2) return '#d9a83e'; if (y === 9 - Math.round(x * .7) && z > 0) return '#1c0f33'; if (z > 2.4 && f > r - 1.1 && (y === 4 || y === 5) && Math.abs(x) > 0 && Math.abs(x) < 3) return ['#d05cff', .95]; return '#6d49b8'; });
    turned('rook-head', [5.4, 5, 5, 5, 5.2, 6.4, 6.4, 6.4, 6.4], (x, y, z, f, r) => { if (y > 6 && f < 4.6) return null; if (y > 6 && Math.sin(Math.atan2(z, x) * 5) < -.1) return null; if (y === 5) return '#ff8a3c'; if (z > 3 && f > r - 1.1 && (y === 2 || y === 3) && Math.abs(x) > 0 && Math.abs(x) < 4) return ['#ff7a1e', 1]; return (x + y * 2 + z) % 5 ? '#8292ae' : '#65738e'; });
    const blade = (name, l, w, core, glow, hilt) => block(name, w, l + 7, 3, (x, y, z) => { const t = l + 6 - y, mid = Math.abs(x - (w - 1) / 2); if (t < 5) return mid < 1 && t !== 0 ? hilt[0] : t === 0 && mid < 1 ? hilt[1] : null; if (t < 7) return z === 1 || mid < 2 ? hilt[1] : null; if (t > l + 3 && mid > (l + 7 - t) * .5) return null; if (z !== 1 && mid > (w - 1) / 2 - 1) return null; return mid < .8 ? [core, glow] : '#aebccf'; }, { round: 0, hang: true });
    blade('sword', 22, 5, '#ffd76a', .75, ['#5a2f22', '#e8ad3e']); blade('moon-sword', 20, 5, '#7de8ff', .95, ['#1d1440', '#a24fe8']); blade('pawn-sword', 13, 3, '#9fd8ff', .3, ['#26203a', '#7fd2ff']);
    block('staff', 2, 34, 2, (x, y) => y > 1 && y < 33 ? '#6b4426' : '#d9a83e', { round: 0, hang: true }); turned('orb', [1.2, 2.2, 2.8, 2.8, 2.2, 1.2], () => ['#d870ff', .9]);
    block('hammer', 3, 30, 3, (x, y) => y % 7 ? '#5a3a28' : '#c98a4a', { round: 0, hang: true }); block('hammer-head', 11, 10, 16, (x, y, z) => z < 2 || z > 13 ? '#ff8a3c' : z === 7 || z === 8 ? ['#ff6a1e', .7] : '#59657e');
    turned('shield', [5.6, 5.6], (x, y, z, f) => f > 4.4 ? '#7fd2ff' : f < 1.6 ? ['#ffd86a', .3] : '#33408f');
    block('cape', 9, 4, 1, (x, y) => x === 0 || x === 8 ? '#8a1a22' : '#d2322e', { round: 0, hang: true }); block('cape-end', 9, 4, 1, (x, y) => (y === 0 && x % 3 === 1) ? null : y === 1 ? '#e8ad3e' : '#c22a2a', { round: 0, hang: true });
    block('robe', 9, 12, 8, (x, y) => y < 2 ? '#d9a83e' : (x % 4 === 1 ? '#5a3596' : '#4b2f7d'), { hang: true });
    // Sagittarius: a knight above, a horse below, painted like the night sky.
    const u = .075, night = (x, y, z) => { const q = grain(x * 3, y * 5, z * 7); return q > .988 ? ['#fff3b0', .8] : q > .975 ? ['#9fe8ff', .6] : y > 8 ? '#5b6fe0' : y > 4 ? '#4450b8' : '#34308c'; };
    horse('star-head', ['#7fa0f4', '#c23fd0', '#fff07a', '#1a1250'], u * 1.22); block('star-body', 15, 12, 30, night, { round: 2, u }); block('star-chest', 14, 12, 9, (x, y, z) => { const mid = Math.abs(x - 6.5); if (y < 2 || y > 9 && mid > 4) return '#ffc44a'; if (z > 7 && mid + Math.abs(y - 6) < 3) return ['#ffe98a', .8]; return night(x, y, z); }, { u });
    block('star-upper', 5, 9, 5, (x, y, z) => y > 6 ? '#ffc44a' : night(x, y, z), { hang: true, u }); block('star-fore', 5, 9, 5, (x, y) => y < 3 ? '#8fd0ff' : y < 5 ? '#ffc44a' : '#5a6fe0', { hang: true, u }); block('star-leg', 5, 10, 6, night, { hang: true, u }); block('star-hoof', 5, 10, 5, (x, y) => y < 3 ? ['#ffd45a', .25] : y < 5 ? '#ffc44a' : '#5f7fe8', { hang: true, u });
    block('star-tail', 5, 7, 4, (x, y) => (x + y) % 3 ? ['#a24fe8', .25] : ['#ff9adf', .6], { hang: true, u });
    { const map = new Map(); for (let i = -15; i <= 15; i++) { const bend = Math.round(6 - (i / 15) ** 2 * 9 + (Math.abs(i) > 12 ? 2 : 0)); for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) map.set(a + ',' + i + ',' + (bend + b), { color: rgb(Math.abs(i) < 3 ? '#7a4a1e' : Math.abs(i) % 5 ? '#ffc44a' : '#fff0a8'), glow: Math.abs(i) < 3 ? 0 : .35 }); } cells('bow', map, [1, .5, 0], u); }
    block('crate', 14, 13, 14, (x, y, z) => { const e = (x < 2 || x > 11) + (y < 2 || y > 10) + (z < 2 || z > 11); return e > 1 ? '#8a5530' : x === z || y % 4 === 0 ? '#7a4826' : '#c08a4e'; }, { round: 0 });
    // The King that falls from the sky.
    { const c = new Clay(), gold = rgb('#ffbe3c'), P = Land.profiles.k; c.lathe(0, 0, 0, P, gold, { sides: 12, mat: 9, glow: .12 }); c.box(0, 4.3, 0, .26, 1.2, .26, gold, { mat: 9, glow: .3 }); c.box(0, 4.8, 0, .9, .26, .26, gold, { mat: 9, glow: .3 }); parts.king = Gfx.mesh('part-king', c.done()); for (const p of ['p', 'b', 'r', 'q', 'k']) { const g = new Clay(); g.lathe(0, 0, 0, Land.profiles[p], rgb('#e09a24'), { sides: 10, mat: 9, glow: .03 }); if (p === 'r') for (let i = 0; i < 6; i++) { const a = i * 1.047; g.box(Math.cos(a) * .82, 3.1, Math.sin(a) * .82, .42, .4, .3, rgb('#e09a24'), { yaw: -a + 1.57, mat: 9, glow: .03 }); } if (p === 'k') { g.box(0, 4.3, 0, .26, 1.2, .26, gold, { mat: 9, glow: .3 }); g.box(0, 4.8, 0, .9, .26, .26, gold, { mat: 9, glow: .3 }); } parts['piece-' + p] = Gfx.mesh('piece-' + p, g.done()); } { const g = new Clay(); g.lathe(0, -.12, 0, [[.36, 0], [.4, .16], [.34, .16], [.3, .04]], gold, { sides: 8, mat: 9, glow: .5 }); for (let i = 0; i < 5; i++) { const a = i * 1.257; g.box(Math.cos(a) * .37, .02, Math.sin(a) * .37, .12, .24, .08, gold, { yaw: -a + 1.57, mat: 9, glow: .6 }); } parts['piece-crown'] = Gfx.mesh('piece-crown', g.done()); } }
    { const c = new Clay(); c.lathe(0, 0, 0, [[.7, 0], [.55, .6], [.3, 1.3], [0, 2]], [1, 1, 1], { sides: 6, mat: 3 }); parts.spike = Gfx.mesh('part-spike', c.done()); } [['#7a5138', 0], ['#3f7fb8', 1], ['#5a45b8', 2]].forEach(([col, i]) => { const c = new Clay(); c.lathe(0, 0, 0, [[.5, 0], [.46, .7], [.27, 1.6], [0, 2.7]], rgb(col), { sides: 5, mat: 3 }); parts['spike' + i] = Gfx.mesh('part-spike' + i, c.done()); });
  }

  // --- Poses ---
  const names = ['hy', 'hp', 'hw', 'hr', 'cp', 'cw', 'cr', 'np', 'nw', 'rp', 'rw', 'rr', 're', 'lp', 'lw', 'lr', 'le', 'wp', 'ww', 'wr', 'tp', 'tr', 'tk', 'sp', 'sr', 'sk'];
  // hips, chest, neck; right arm and elbow, left arm and elbow, weapon; right thigh and knee, left thigh and knee
  const rest = { rp: .15, rr: -.22, re: -.35, lp: .1, lr: .22, le: -.35, wp: -1.15, tr: -.08, sr: .08 };
  const pose = o => Float32Array.from(names, n => o[n] ?? rest[n] ?? 0);
  const P = {
    stand: pose({ hy: -.04, cp: .1, rp: .3, re: -.7, lp: -.2, le: -.9, tp: .16, tk: .22, sp: -.3, sk: .3, cw: -.12 }),
    wind1: pose({ hy: -.1, cw: -1, hw: -.35, cp: .1, rp: -1.2, rw: -1.1, re: -.6, wp: -.5, lp: -.6, le: -1, tp: .4, tk: .4, sp: -.4, sk: .5 }),
    cut1: pose({ hy: -.14, cw: .95, hw: .4, cp: .28, rp: -1.45, rw: 1, re: -.1, wp: -.1, lp: .7, le: -.5, tp: -.7, tk: .7, sp: .55, sk: .2 }),
    wind2: pose({ hy: -.12, cw: 1.1, hw: .45, cp: .2, rp: -1.4, rw: 1.25, re: -.7, wp: -.4, lp: .5, le: -.8, tp: -.5, tk: .7, sp: .5, sk: .3 }),
    cut2: pose({ hy: -.12, cw: -.95, hw: -.4, cp: .22, rp: -1.4, rw: -1.2, re: -.05, wp: -.1, lp: -.9, le: -.3, tp: .5, tk: .2, sp: -.7, sk: .7 }),
    wind3: pose({ hy: -.2, cw: -.7, cp: .45, rp: .7, rr: -.6, re: -.5, wp: -.4, lp: -.9, le: -.6, tp: .5, tk: .6, sp: -.7, sk: .9 }),
    cut3: pose({ hy: .08, cw: .5, cp: -.3, np: -.2, rp: -2.8, re: -.1, wp: 0, lp: .8, lr: .7, le: -.3, tp: -.3, tk: .1, sp: .4, sk: .2 }),
    high: pose({ hy: .1, cp: -.35, np: .1, rp: -2.9, re: -.8, wp: .5, lp: -2.7, le: -.8, tp: .5, tk: 1.3, sp: -.2, sk: 1.5 }),
    slam: pose({ hy: -.42, cp: .75, np: -.4, rp: -1.1, re: -.05, wp: -.15, lp: -1, le: -.1, tp: -1.2, tk: 1.5, sp: .6, sk: .9 }),
    air: pose({ hy: .04, cp: .15, rp: .5, rr: -.8, re: -.5, lp: -.4, lr: .9, le: -.5, tp: -.7, tk: 1.2, sp: .2, sk: .8 }),
    fall: pose({ hy: 0, cp: .2, rp: -.6, rr: -1.2, re: -.3, lp: -.5, lr: 1.2, le: -.3, tp: -.3, tk: .5, sp: .15, sk: .5 }),
    guard: pose({ hy: -.14, cw: .3, cp: .1, rp: -1.35, rw: .65, re: -.9, wp: -1.4, wr: 1.2, lp: -1.3, lw: -.3, le: -.9, tp: .4, tk: .4, sp: -.5, sk: .6 }),
    parry: pose({ hy: -.05, cw: -.6, cp: -.1, rp: -2, rw: -.8, re: -.1, wp: -.3, lp: .5, lr: .7, le: -.3, tp: .6, tk: .3, sp: -.6, sk: .5 }),
    hurt: pose({ hy: -.1, hp: -.2, cp: -.5, np: -.4, rp: -.7, rr: -.8, re: -.5, lp: -.8, lr: .8, le: -.4, tp: -.4, tk: .5, sp: .2, sk: .4 }),
    down: pose({ hy: 0, cp: -.2, np: -.2, rp: -2.4, rr: -.7, re: -.2, lp: -2.4, lr: .7, le: -.2, tp: -.2, tk: .3, sp: -.1, sk: .2 }),
    ball: pose({ hy: -.3, cp: 1, np: .7, rp: -1.2, re: -1.9, lp: -1.2, le: -1.9, tp: -2, tk: 2.1, sp: -1.9, sk: 2.1 }),
    cast: pose({ hy: .02, cp: -.2, np: -.2, rp: .4, rr: -.4, re: -.3, lp: -2.6, le: -.1, tp: .3, tk: .1, sp: -.3, sk: .2 }),
    stab: pose({ hy: -.35, cp: .6, rp: -.75, re: -.05, wp: .55, lp: -.75, lw: -.3, le: -.1, tp: -1.1, tk: 1.6, sp: .7, sk: 1.2 }),
    roar: pose({ hy: 0, cp: -.45, np: -.4, rp: .5, rr: -1.2, re: -.6, lp: .5, lr: 1.2, le: -.6, tp: .2, tk: .1, sp: -.2, sk: .1 }),
    win: pose({ hy: 0, cp: -.15, np: -.15, rp: -2.9, rr: -.25, re: -.05, wp: 0, lp: .2, lr: .5, le: -1.2, tp: .05, sp: -.05 }),
    lunge0: pose({ hy: -.2, cw: -.9, cp: .2, rp: .6, rw: -.3, re: -1.7, wp: -1.2, lp: -1.4, le: -.1, tp: .7, tk: .4, sp: -.8, sk: 1 }),
    lunge1: pose({ hy: -.25, cw: .7, cp: .4, rp: -1.5, re: 0, wp: 0, lp: .8, le: -.4, tp: -1.1, tk: .9, sp: .9, sk: .1 }),
    big0: pose({ hy: -.05, cp: -.5, np: .2, rp: -2.9, rw: .2, re: -.6, wp: .4, lp: -2.8, le: -.6, tp: .4, tk: .3, sp: -.5, sk: .6 }),
    big1: pose({ hy: -.35, cp: .8, np: -.5, rp: -.9, re: 0, wp: -.2, lp: -.9, le: 0, tp: -.8, tk: 1.2, sp: .7, sk: .7 })
  };
  const blend = (out, a, b, t) => { for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; };
  // Running, walking and breathing.
  function walk(out, phase, pace, t) {
    blend(out, P.stand, P.stand, 0); const s = Math.sin(phase), c = Math.cos(phase), k = Math.min(1, pace), g = (n, v) => { out[names.indexOf(n)] = v; }, run = Math.max(0, pace - .5);
    if (k < .05) { out[0] = -.05 + Math.sin(t * 2.4) * .012; out[4] = .1 + Math.sin(t * 2.4) * .03; out[9] = .3 + Math.sin(t * 2.4 - .5) * .05; return out; }
    g('hy', -.03 + Math.abs(c) * .075 * k); g('hw', s * .22 * k); g('hr', c * .05 * k); g('cp', .12 + run * .42); g('cw', -s * .34 * k); g('np', -run * .3);
    g('tp', -s * .95 * k); g('tk', Math.max(0, c) * 1.5 * k + .12); g('sp', s * .95 * k); g('sk', Math.max(0, -c) * 1.5 * k + .12); g('rp', s * .8 * k + .25); g('re', -.8 - run * .7); g('rr', -.3); g('lp', -s * .9 * k); g('le', -.8 - run * .8); g('wp', -.7 - run * .5); return out;
  }
  // Fills `out` with the pose a move has at time t. list is [time, pose, ease].
  function play(out, list, t) { for (let i = list.length - 1; i > 0; i--) if (t >= list[i - 1][0]) { const [a, from] = list[i - 1], [b, to, snap] = list[i], k = Math.min(1, (t - a) / Math.max(.001, b - a)), e = snap ? 1 - (1 - k) ** 4 : k * k * (3 - 2 * k); return blend(out, from, to, e); } return blend(out, list[0][1], list[0][1], 0); }

  const mul = Mat.mul, at = Mat.at, ix = Object.fromEntries(names.map((n, i) => [n, i]));
  // Draw a person. Returns the places of the hand and the tip of the weapon.
  function person(b, now) {
    const p = b.pose, k = b.size || 1, l = b.look, g = n => p[ix[n]], tint = b.white > 0 ? [1, .95, .85, Math.min(1, b.white)] : b.tint, put = (n, m) => parts[n] && Gfx.put(parts[n], m, tint, b.ghost);
    const root = at(b.x, b.y, b.z, b.yaw, b.tip || 0, b.lean || 0, k), mid = b.spinAt ?? 0, turnr = b.spin ? mul(mul(root, at(0, mid, 0, 0, b.spin)), at(0, -mid, 0)) : root, hips = mul(turnr, at(0, .8 + g('hy'), 0, g('hw'), g('hp'), g('hr')));
    put(l + '-hips', mul(hips, at(0, -.14, 0))); const chest = mul(hips, at(0, .12, 0, g('cw'), g('cp'), g('cr'))); put(l + '-chest', chest);
    const wide = b.kind === 'rook' ? .5 : .32, neck = mul(chest, at(0, b.kind === 'rook' ? .6 : .5, 0, g('nw'), g('np'))); put(b.head, neck);
    const arm = (s, a, w, r, e) => { const up = mul(chest, at(s * wide, b.kind === 'rook' ? .56 : .44, 0, g(w), g(a), g(r))), fore = mul(up, at(0, -.36, 0, 0, g(e))); put(l + '-upper', up); put(l + '-fore', fore); return mul(fore, at(0, -.33, 0)); };
    const right = arm(-1, 'rp', 'rw', 'rr', 're'), left = arm(1, 'lp', 'lw', 'lr', 'le'), hold = mul(right, at(0, 0, 0, g('ww'), g('wp'), g('wr')));
    if (!b.robe) for (const [s, a, r, e] of [[-1, 'tp', 'tr', 'tk'], [1, 'sp', 'sr', 'sk']]) { const up = mul(hips, at(s * (b.kind === 'rook' ? .26 : .14), -.08, 0, 0, g(a), g(r))), shin = mul(up, at(0, -.37, 0, 0, g(e))); put(l + '-thigh', up); put(l + '-shin', shin); put(l + '-foot', mul(shin, at(0, -.33, .07))); } else put('robe', mul(hips, at(0, .02, 0, 0, Math.sin(now * 5 + b.x) * .05)));
    let tip = null; if (b.weapon === 'sword' || b.weapon === 'pawn-sword') { put(b.weapon, mul(hold, at(0, .2, 0))); tip = Mat.point(hold, 0, b.weapon === 'sword' ? -1.35 : -.85, 0); } else if (b.weapon === 'staff') { const up = mul(right, at(0, .9, 0, 0, -g('re') - g('rp') * .6)); put('staff', up); put('orb', mul(up, at(0, -.02, 0))); tip = Mat.point(up, 0, .15, 0); } else if (b.weapon === 'hammer') { put('hammer', mul(hold, at(0, .35, 0))); put('hammer-head', mul(hold, at(0, -1.5, 0))); tip = Mat.point(hold, 0, -1.3, 0); }
    if (b.second) put('moon-sword', mul(mul(left, at(0, 0, 0, -g('ww'), g('wp') - .25, -g('wr'))), at(0, .2, 0)));
    if (b.shield) put('shield', mul(left, at(0, .1, .12, 0, 1.57)));
    // The cape lags behind: every piece bends with the speed of the body.
    if (b.cape) { let m = mul(chest, at(0, .47, -.2, 0, .18)); const flow = Math.min(1.25, (b.wind || 0) * .16), wave = now * (6 + flow * 5); for (let i = 0; i < 5; i++) { m = mul(m, at(0, i ? -.215 : 0, 0, Math.sin(wave - i) * .07, (i ? .06 : .1) + flow * (i ? .2 : .55) + Math.sin(wave - i * .9) * (.05 + flow * .12) - (i ? g('cp') * .08 : 0))); put(i === 4 ? 'cape-end' : 'cape', m); } }
    return { hand: [right[12], right[13], right[14]], left: [left[12], left[13], left[14]], tip, chest: [chest[12], chest[13], chest[14]] };
  }
  // Draw Sagittarius. b holds: rear (0 to 1), draw (0 to 1 bow), up (bow aims at the sky), gait, pace.
  function centaur(b, now) {
    const tint = b.white > 0 ? [1, .95, .85, Math.min(1, b.white)] : b.tint, put = (n, m) => Gfx.put(parts[n], m, tint, b.ghost), k = b.size || 1.25, bob = Math.abs(Math.sin(b.gait)) * .16 * Math.min(1, b.pace), rear = b.rear || 0;
    const root = at(b.x, b.y, b.z, b.yaw, 0, b.lean || 0, k), body = mul(mul(root, at(0, 1.5 + bob, -.75, 0, -rear * .95 + (b.bow || 0) * .25 + Math.sin(b.gait * 2) * .06 * b.pace)), at(0, 0, .75)); put('star-body', mul(body, at(0, -.4, -.1)));
    const leg = (x, z, ph, front) => { const s = Math.sin(b.gait + ph), c = Math.cos(b.gait + ph), a = front && rear > .05 ? -1.1 * rear - .3 + Math.sin(now * 11 + x) * .35 * rear : -s * .8 * b.pace + (!front ? rear * .85 : 0), e = front && rear > .05 ? 1.5 * rear : Math.max(0, c) * 1.3 * b.pace * (front ? 1 : -1) * (front ? 1 : -.8), up = mul(body, at(x, -.25, z, 0, a)), low = mul(up, at(0, -.68, 0, 0, front ? e : -Math.abs(e) * .3 + Math.max(0, c) * 1.1 * b.pace)); put('star-leg', up); put('star-hoof', low); return [low[12], low[13] - .7, low[14]]; };
    const hooves = [leg(-.36, .82, 0, 1), leg(.36, .82, .9, 1), leg(-.36, -.92, 2.6, 0), leg(.36, -.92, 3.5, 0)];
    let tail = mul(body, at(0, .3, -1.25, 0, .55 + b.pace * .5)); for (let i = 0; i < 5; i++) { put('star-tail', tail); tail = mul(tail, at(0, -.42, 0, Math.sin(now * 3 - i) * .2, Math.sin(now * 4 - i * .8) * .16 + .1 - b.pace * .05)); }
    const chest = mul(body, at(0, .42, .82, (b.twist || 0), rear * .75 - (b.up || 0) * .3 + (b.sad || 0) * .6)), neck = mul(chest, at(0, .9, 0, -(b.twist || 0) * .8, (b.sad || 0) * .5 - (b.up || 0) * .35)); put('star-chest', chest); put('star-head', neck);
    const d = b.draw || 0, up = b.up || 0, la = mul(chest, at(.62, .75, 0, 0, d ? -1.45 * d - up * 1.2 : -.35 + Math.sin(now * 2) * .05, .2 - d * .2)), lf = mul(la, at(0, -.62, 0, 0, -.45 * (1 - d))); put('star-upper', la); put('star-fore', lf); const bow = mul(mul(lf, at(0, -.6, 0)), at(0, 0, 0, 0, d ? 1.5 : .4)); put('bow', bow);
    const ra = mul(chest, at(-.62, .75, 0, d * .35, d ? -1.35 * d - up * 1.2 : .15 - rear * 1.8, -.25)), rf = mul(ra, at(0, -.62, 0, 0, d ? -1.9 * d : -.5)); put('star-upper', ra); put('star-fore', rf);
    return { bow: [bow[12], bow[13], bow[14]], hand: Mat.point(rf, 0, -.6, 0), hooves, chest: [chest[12], chest[13] + .6 * k, chest[14]], tail: [tail[12], tail[13], tail[14]], crown: Mat.point(neck, 0, 1.2, 0) };
  }
  return { build, P, blend, walk, play, person, centaur, parts, looks, fresh: () => new Float32Array(names.length) };
})();
