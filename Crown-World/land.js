// The land: an autumn forest, a river, a crystal hollow and a temple floating among the stars.
// Everyone walks where `edge` is below zero, so the shape of the world lives in one function.
class Clay {
  constructor() { this.p = new Float32Array(120000); this.n = 0; this.i = []; }
  add(x, y, z, a, b, c, col, shade, glow, mat) { if ((this.n + 1) * 12 > this.p.length) { const q = new Float32Array(this.p.length * 2); q.set(this.p); this.p = q; } const p = this.p; let k = this.n * 12; p[k++] = x; p[k++] = y; p[k++] = z; p[k++] = a; p[k++] = b; p[k++] = c; p[k++] = col[0]; p[k++] = col[1]; p[k++] = col[2]; p[k++] = shade; p[k++] = glow; p[k] = mat; return this.n++; }
  face(points, col, { shade = 1, glow = 0, mat = 0, normal } = {}) {
    let nx, ny, nz; const many = points.length, each = Array.isArray(shade);
    if (normal) { nx = normal[0]; ny = normal[1]; nz = normal[2]; }
    else { const a = points[0], b = points[1], c = points[2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx; }
    const l = Math.hypot(nx, ny, nz) || 1, first = this.n; for (let i = 0; i < many; i++) { const p = points[i]; this.add(p[0], p[1], p[2], nx / l, ny / l, nz / l, col, each ? shade[i] : shade, glow, mat); }
    for (let i = 2; i < many; i++) this.i.push(first, first + i - 1, first + i);
  }
  // A block turned by yaw. w, h, d are its sizes and y is its foot.
  box(x, y, z, w, h, d, col, { yaw = 0, mat = 0, glow = 0, taper = 1, lean = 0 } = {}) {
    const c = Math.cos(yaw), s = Math.sin(yaw), q = (a, b, e) => { const k = b ? taper : 1, px = a * w / 2 * k + (b ? lean : 0), pz = e * d / 2 * k; return [x + px * c + pz * s, y + b * h, z - px * s + pz * c]; };
    const o = { mat, glow }; this.face([q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1)], col, o); const low = { ...o, shade: [.7, .7, 1, 1] };
    this.face([q(-1, 0, 1), q(1, 0, 1), q(1, 1, 1), q(-1, 1, 1)], col, low); this.face([q(1, 0, 1), q(1, 0, -1), q(1, 1, -1), q(1, 1, 1)], col, low); this.face([q(1, 0, -1), q(-1, 0, -1), q(-1, 1, -1), q(1, 1, -1)], col, low); this.face([q(-1, 0, -1), q(-1, 0, 1), q(-1, 1, 1), q(-1, 1, -1)], col, low); return this;
  }
  // A shape turned on a lathe. profile is [radius, height] from the foot up.
  lathe(x, y, z, profile, col, { sides = 10, mat = 3, glow = 0, scale = 1, lean = [0, 0], cap, turn = 0 } = {}) {
    const q = (i, a) => { const [r, h] = profile[i], t = a / sides * 6.2832 + turn; return [x + (Math.cos(t) * r + lean[0] * h) * scale, y + h * scale, z + (Math.sin(t) * r + lean[1] * h) * scale]; };
    for (let i = 1; i < profile.length; i++) for (let a = 0; a < sides; a++) this.face([q(i - 1, a + 1), q(i - 1, a), q(i, a), q(i, a + 1)], cap && cap(i) || col, { mat, glow }); return this;
  }
  done() { return { points: this.p.slice(0, this.n * 12), index: new Uint32Array(this.i) }; }
}

const Land = (() => {
  const rgb = hexColor, rnd = grain;
  const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), g = (p, q) => rnd(p, 3.7, q); return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
  const river = -54, blueAt = -68, starAt = -101, temple = { x: 0, z: -128, r: 19 };
  const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const road = z => (6 * Math.sin(z * .055) + 2.5 * Math.sin(z * .13)) * step(-100, -88, z) * step(6, -6, z);
  const opens = [{ x: 0, z: 0, r: 9.5 }, { x: road(-29), z: -29, r: 12 }, { x: road(-81), z: -81, r: 13.5 }, temple];
  const extras = [{ x: opens[1].x + 15, z: -34, r: 4.2 }, { x: opens[2].x - 16, z: -76, r: 4.4 }];
  const lane = (ax, az, bx, bz, w, x, z) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t) - w; };
  // Less than zero inside the places people can walk.
  function edge(x, z) {
    let d = 99; for (const o of opens) d = Math.min(d, Math.hypot(x - o.x, z - o.z) - o.r); for (const o of extras) d = Math.min(d, Math.hypot(x - o.x, z - o.z) - o.r);
    d = Math.min(d, lane(opens[1].x + 8, -31, extras[0].x, extras[0].z, 1.7, x, z), lane(opens[2].x - 9, -79, extras[1].x, extras[1].z, 1.7, x, z));
    if (z < 4 && z > -126) { const k = Math.abs(z - river), wide = k < 5.2 ? 1.35 : z < starAt + 3 ? 2 : 3 + Math.sin(z * .4) * .5; d = Math.min(d, Math.abs(x - road(z)) - wide); }
    return d;
  }
  const inRiver = (x, z) => 1 - step(3.1, 4.6, Math.abs(z - river + Math.sin(x * .25) * .8));
  const base = z => 3 * step(-97, -109, z);
  const onBridge = (x, z) => Math.abs(z - river) < 5.4 && Math.abs(x - road(z)) < 1.9;
  function ground(x, z) {
    const d = edge(x, z) + (noise(x * .5, z * .5) - .5) * 1.1, wet = inRiver(x, z); let h = base(z) + (noise(x * .35, z * .35) - .5) * .22;
    if (z > starAt - 1) { const cliff = z < blueAt ? 1.5 : 1; h += step(.1, 1.3, d) * 1.5 * cliff + step(4.2, 5.6, d) * 1.7 * cliff + step(9, 11, d) * 1.6; } return h * (1 - wet) + -1.5 * wet;
  }
  const height = (x, z) => onBridge(x, z) ? .16 + .5 * Math.max(0, 1 - ((z - river) / 5.4) ** 2) : ground(x, z);

  const solids = [], lamps = [], crates = [], chunkSize = 12, chunks = []; let grassRows;
  const autumn = [['#e0531b', '#f58a22', '#ffc04a'], ['#c9341d', '#ee5a22', '#ff9a3c'], ['#d98a16', '#f3b32b', '#ffe07a'], ['#5f7a1e', '#8ea52a', '#cfcf4c'], ['#3f6b27', '#6c9430', '#b3c24a']].map(set => set.map(rgb));
  function build() {
    const land = [], part = z => { const k = Math.max(0, Math.floor((14 - z) / chunkSize)); return land[k] ||= new Clay(); };
    // The ground itself, half a step at a time.
    const x0 = -30, x1 = 34, s = .5, wide = (x1 - x0) / s;
    for (let j = 0; j < 328; j++) {
      const z = 14 - j * s, m = part(z - .01), row = [];
      for (let i = 0; i <= wide; i++) { const x = x0 + i * s, y = ground(x, z), y2 = ground(x, z - s); row.push([x, y, y2]); }
      for (let i = 0; i < wide; i++) {
        const [xa, a, d] = row[i], [xb, b, c] = row[i + 1], mx = xa + s / 2, mz = z - s / 2, e = edge(mx, mz); if (mz < starAt && e > .35) continue; if (e > 16) continue;
        const n = [a - b, s, d - a]; const lawn = Math.max(0, Math.min(1, .5 + (Math.max(e, -3.4) + 1.6) * .2 + (noise(mx * .3 + 9, mz * .3) - .5) * 1.25)), g = mz > starAt ? inRiver(mx, mz) > .3 ? .1 : lawn : 0;
        m.face([[xa, a, z], [xb, b, z], [xb, c, z - s], [xa, d, z - s]], [1, 1, 1], { mat: 1, glow: g, normal: n, shade: 1 });
      }
    }
    // Water, with foam where it meets the banks.
    for (let i = -30; i < 34; i++) for (let j = -6; j < 6; j++) { const x = i, z = river + j, m = part(z), deep = 1 - Math.min(1, Math.max(0, (-ground(x + .5, z + .5) - .4) / .9)); m.face([[x, -.42, z + 1], [x + 1, -.42, z + 1], [x + 1, -.42, z], [x, -.42, z]], [deep, deep, deep], { mat: 5 }); }
    const rock = (x, y, z, rx, ry, rz, seed, dark, light, top, o = {}) => {
      const m = part(z), A = 8, B = 5, p = (a, b) => { const t = a / A * 6.2832 + seed, f = b / B * 1.9208 - .35, k = .86 + rnd(a % A, b, seed) * .26, pw = v => Math.sign(v) * Math.abs(v) ** .72; return [x + pw(Math.cos(t)) * pw(Math.cos(f)) * rx * k, y + pw(Math.sin(f)) * ry * (b === B ? 1 : k), z + pw(Math.sin(t)) * pw(Math.cos(f)) * rz * k]; };
      for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) m.face([p(a + 1, b), p(a, b), p(a, b + 1), p(a + 1, b + 1)], b >= 3 && top ? top : b < 1 ? dark : light, { mat: top && b >= 3 ? 2 : 3, ...o });
    };
    const dark = rgb('#5a3d33'), mid = rgb('#94664a'), moss = rgb('#8d9a2e'), gold = rgb('#c99430'), bd = rgb('#223a66'), bm = rgb('#44709c'), bt = rgb('#4fa9b4');
    // Boulders hold up every ledge. In the hollow they are tall blue columns.
    for (let z = 12; z > starAt + 1; z -= .8) for (let x = -26; x < 30; x += .8) {
      const px = x + (rnd(x, 1, z) - .5) * .7, pz = z + (rnd(x, 2, z) - .5) * .7, d = edge(px, pz) + (noise(px * .5, pz * .5) - .5) * 1.1, q = rnd(x, 3, z); if (inRiver(px, pz) > .5) { if (q > .955 && d > 1) rock(px, -.6, pz, .5 + q * .3, .45, .5, q * 9, dark, mid, moss); continue; }
      const first = d > .15 && d < 1.05, second = d > 4.4 && d < 5.3; if (!first && !second) continue; const blue = pz + (q - .5) * 8 < blueAt, y = ground(px, pz) - (first ? .2 : .2), k = .5 + q * .38;
      if (blue) rock(px, y - .4, pz, k, 1 + rnd(x, 5, z) * (second ? 2.6 : 1.4), k, q * 9, bd, bm, rnd(x, 6, z) > .45 ? bt : null); else if (rnd(x, 7, z) < .86) rock(px, y, pz, k * 1.12, .55 + rnd(x, 5, z) * .5, k, q * 9, dark, mid, rnd(x, 6, z) > .3 ? rnd(x, 8, z) > .6 ? gold : moss : null);
    }
    const leaf = (m, x, y, z, r, n, colors, seed, size = .2) => {
      // A dark heart under many small leaves.
      n = Math.round(n * 2.1); size *= .66; m.lathe(x, y - r * .62, z, [[r * .3, 0], [r * .74, r * .25], [r * .82, r * .62], [r * .6, r * 1.05], [0, r * 1.3]], colors[0].map(v => v * .55), { sides: 7, mat: 2 });
      for (let i = 0; i < n; i++) { const a = rnd(i, seed, 1) * 6.2832, h = rnd(i, seed, 2) * 1.75 - .75, k = Math.sqrt(Math.max(0, 1 - h * h)), out = .72 + rnd(i, seed, 3) * .34, nx = Math.cos(a) * k, nz = Math.sin(a) * k, c = [x + nx * r * out, y + h * r * out * .82, z + nz * r * out], t = rnd(i, seed, 4) * 6.28, w = size * (.75 + rnd(i, seed, 5) * .6), tone = h > .3 ? 2 : h > -.25 ? 1 : 0, col = colors[rnd(i, seed, 6) > .82 ? Math.max(0, tone - 1) : tone];
        const u = [Math.cos(t) * w, Math.sin(t) * w * .5, Math.sin(t) * w * .6], v = [-Math.sin(t) * w * .5, Math.cos(t) * w * .55 + w * .15, -w * .55]; m.face([[c[0] - u[0], c[1] - u[1], c[2] - u[2]], [c[0] - v[0], c[1] - v[1], c[2] - v[2]], [c[0] + u[0], c[1] + u[1], c[2] + u[2]], [c[0] + v[0], c[1] + v[1], c[2] + v[2]]], col, { mat: 2, normal: [nx, h * 1.1 + .25, nz] }); }
    };
    const limb = (m, a, b, r0, r1, col) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), f = d.map(v => v / l), s1 = Math.abs(f[1]) > .9 ? [1, 0, 0] : [0, 1, 0], u = [f[1] * s1[2] - f[2] * s1[1], f[2] * s1[0] - f[0] * s1[2], f[0] * s1[1] - f[1] * s1[0]], ul = Math.hypot(...u), U = u.map(v => v / ul), V = [f[1] * U[2] - f[2] * U[1], f[2] * U[0] - f[0] * U[2], f[0] * U[1] - f[1] * U[0]], q = (p, r, i) => { const t = i / 6 * 6.2832; return [0, 1, 2].map(k => p[k] + (U[k] * Math.cos(t) + V[k] * Math.sin(t)) * r); }; for (let i = 0; i < 6; i++) m.face([q(a, r0, i), q(a, r0, i + 1), q(b, r1, i + 1), q(b, r1, i)], col, { mat: 4 }); };
    const tree = (x, z, k, colors, seed) => {
      const m = part(z), y = ground(x, z) - .15, bark = rgb(seed % 1 > .5 ? '#5b3524' : '#6b4129'), bx = (rnd(seed, 1, 1) - .5) * 1.1 * k, bz = (rnd(seed, 2, 1) - .5) * .8 * k, t1 = [x + bx * .4, y + 1.1 * k, z + bz * .4], top = [x + bx, y + 2.3 * k, z + bz];
      limb(m, [x, y, z], t1, .34 * k, .22 * k, bark); limb(m, t1, top, .22 * k, .13 * k, bark); for (let i = 0; i < 4; i++) { const a = i * 1.57 + seed; limb(m, [x, y + .35 * k, z], [x + Math.cos(a) * .7 * k, y - .1, z + Math.sin(a) * .7 * k], .17 * k, .05, bark); }
      const puffs = 5 + Math.floor(rnd(seed, 3, 1) * 3); for (let i = 0; i < puffs; i++) { const a = i * 2.4 + seed, r = i ? .95 * k : 0, c = [top[0] + Math.cos(a) * r, top[1] + (i ? (rnd(seed, i, 7) - .4) * .9 : .75) * k, top[2] + Math.sin(a) * r]; if (i) limb(m, top, c, .1 * k, .04, bark); leaf(m, ...c, (i ? .85 : 1.05) * k, i ? 62 : 90, colors, seed * 7 + i, .21); }
    };
    const crystal = (x, y, z, h, r, tilt, turn, col, glow) => { const m = part(z), lx = Math.cos(turn) * tilt, lz = Math.sin(turn) * tilt; m.lathe(x, y, z, [[r * .8, 0], [r, h * .25], [r * .85, h * .72], [0, h]], col, { sides: 6, mat: 7, glow, lean: [lx, lz], turn }); };
    const cluster = (x, z, k, hue = 0) => { const y = ground(x, z) - .2, col = [rgb('#35b8f2'), rgb('#6a7bff'), rgb('#5ef0e0')][hue % 3]; for (let i = 0; i < 6; i++) { const a = i * 2.4 + x, r = i ? .55 * k : 0; crystal(x + Math.cos(a) * r, y, z + Math.sin(a) * r, (i ? .8 + rnd(x, i, z) : 2.3) * k, (i ? .2 : .36) * k, i ? .45 : .08, a, col, .2); } lamps.push({ x, y: y + 1.2 * k, z, r: 6.5 * k ** .5, c: [[.25, 1.15, 1.9], [.65, .6, 1.95], [.3, 1.5, 1.3]][hue % 3], pulse: 1 }); };
    // Trees and bushes on every ledge of the forest.
    for (let gz = 12; gz > blueAt - 1; gz -= 2.5) for (let gx = -25; gx < 30; gx += 2.5) {
      const x = gx + (rnd(gx, 11, gz) - .5) * 2, z = gz + (rnd(gx, 12, gz) - .5) * 2, d = edge(x, z), q = rnd(gx, 13, gz); if (d > 13.5 || inRiver(x, z) > .05 || Math.abs(z - river) < 5) continue;
      const mood = noise(x * .12 + 5, z * .12), colors = autumn[Math.min(4, Math.floor(mood * 1.5 * 5 * .75 + rnd(gx, 14, gz) * 1.6 - .4 < 0 ? 0 : mood * 1.5 * 5 * .75 + rnd(gx, 14, gz) * 1.6 - .4))];
      if (d > 1.7 && q < .68) tree(x, z, .85 + rnd(gx, 15, gz) * .5, colors, gx * 3.1 + gz * 1.7); else if (d > 1.2 && q < .93) leaf(part(z), x, ground(x, z) + .3, z, .75, 85, colors, gx + gz * 3, .2);
    }
    for (const [x, z, c] of [[-7.4, -3, 4], [7.7, 3.5, 2], [opens[1].x - 10, -24, 1], [opens[1].x + 9.4, -23, 0], [opens[1].x + 4, -39.3, 3]]) { tree(x, z, 1.35, autumn[c], x * 3 + z); solids.push({ x, z, r: .55 }); }
    // The crystal hollow.
    for (let gz = blueAt - 1; gz > starAt + 2; gz -= 2.2) for (let gx = -25; gx < 30; gx += 2.2) { const x = gx + (rnd(gx, 21, gz) - .5) * 1.8, z = gz + (rnd(gx, 22, gz) - .5) * 1.8, d = edge(x, z), q = rnd(gx, 23, gz); if (d > 1.4 && d < 9 && q < .2) cluster(x, z, .8 + rnd(gx, 24, gz) * .9, Math.floor(rnd(gx, 25, gz) * 3)); else if (d > 1.4 && d < 10 && q > .8) leaf(part(z), x, ground(x, z) + .2, z, .7, 60, [rgb('#1c4f7a'), rgb('#2c86a0'), rgb('#63d6d0')], gx * 5 + gz, .2); }
    for (const [dx, dz, k, h] of [[-8.6, 2.5, 1.35, 0], [8.4, 5, 1.2, 1], [6.4, -9, 1.1, 2]]) { const x = opens[2].x + dx, z = -81 + dz; cluster(x, z, k, h); solids.push({ x, z, r: .9 * k }); }
    // Giant broken chess pieces from an old war.
    const P = { p: [[1, 0], [1, .3], [.72, .45], [.5, .8], [.4, 1.5], [.68, 1.65], [.4, 1.8], [.62, 2.1], [.68, 2.45], [.5, 2.85], [0, 3.05]], r: [[1.15, 0], [1.15, .35], [.85, .5], [.7, 1], [.66, 2.2], [.95, 2.45], [.95, 3.1], [.7, 3.1], [.7, 2.8], [0, 2.8]], b: [[1.05, 0], [1.05, .3], [.75, .5], [.45, 1], [.36, 2.1], [.68, 2.25], [.4, 2.4], [.6, 2.8], [.55, 3.3], [.22, 3.8], [.16, 3.9], [.2, 4.05], [0, 4.2]], q: [[1.2, 0], [1.2, .35], [.85, .55], [.5, 1.1], [.4, 2.5], [.75, 2.7], [.45, 2.85], [.55, 3.3], [.85, 3.9], [.5, 3.85], [.3, 4.05], [.2, 4.3], [0, 4.4]], k: [[1.25, 0], [1.25, .35], [.9, .55], [.55, 1.1], [.45, 2.7], [.8, 2.9], [.5, 3.05], [.55, 3.4], [.8, 4], [.35, 4.2], [.2, 4.35], [0, 4.4]] };
    const statue = (kind, x, y, z, k, col, lean = [0, 0], o = {}) => { const m = part(z); m.lathe(x, y, z, P[kind], col, { sides: 12, scale: k, lean, ...o }); if (kind === 'r') for (let i = 0; i < 6; i++) { const a = i * 1.047; m.box(x + (Math.cos(a) * .82 + lean[0] * 3.1) * k, y + 3.1 * k, z + (Math.sin(a) * .82 + lean[1] * 3.1) * k, .42 * k, .4 * k, .3 * k, col, { yaw: -a + 1.57, mat: o.mat || 3 }); } if (kind === 'k') { const tx = x + lean[0] * 4.4 * k, tz = z + lean[1] * 4.4 * k; m.box(tx, y + 4.3 * k, tz, .24 * k, 1.1 * k, .24 * k, col, { mat: o.mat || 3 }); m.box(tx, y + 4.75 * k, tz, .8 * k, .24 * k, .24 * k, col, { mat: o.mat || 3 }); } };
    const old = rgb('#a89a86'), cold = rgb('#7fa3c4'); Land.profiles = P;
    statue('r', opens[1].x - 10.2, 0, -33, 1.2, old, [.12, 0]); solids.push({ x: opens[1].x - 10.2, z: -33, r: 1.5 }); statue('p', -8.2, 1, -13, 1.1, old, [-.1, .05]); statue('b', road(-46) + 6, 1.2, -45, 1.2, old, [-.12, 0]);
    statue('k', opens[2].x + 11.8, 1, -87, 2.1, cold, [-.14, .03]); statue('q', opens[2].x - 12.4, 1, -88, 1.9, cold, [.08, .06]); statue('p', opens[2].x - 7, 0, -90, 1.1, cold, [.4, 0]); solids.push({ x: opens[2].x - 7, z: -90, r: 1.4 }); statue('b', opens[2].x + 13, 1.3, -74, 1.5, cold, [-.05, .1]);
    // A small camp to start from.
    const wood = rgb('#8a5530'), pale = rgb('#b98048'), red = rgb('#b8402c'), cloth = rgb('#e7d3a6');
    const crate = (x, z, r = 0) => crates.push({ x, z, yaw: r, hp: 1, r: .5 }); for (const [x, z, r] of [[-5.6, 4.2, .3], [-4.5, 5, 1], [6, -4.6, .2], [opens[1].x + 8.4, -36.5, .5], [opens[1].x + 7.3, -37.4, 1.1], [opens[1].x - 8, -21, .1], [extras[0].x + 2, -35.5, .4], [extras[1].x - 1.8, -77.6, .8], [opens[2].x + 9.6, -76, .2], [opens[2].x + 8.8, -77, .9]]) crate(x, z, r);
    { const m = part(0); // house, tent, fire, lamp posts
      const hx = 5.6, hz = -7.8, hy = ground(hx, hz) - .3; m.box(hx, hy, hz, 4.4, 2.5, 3.4, rgb('#c39a6b'), { mat: 4, yaw: -.25 }); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const k = i / 5, c = Math.cos(-.25), sn = Math.sin(-.25), oz = s * (2.15 - k * 2.1), ox = 0; m.box(hx + ox * c + oz * sn, hy + 2.3 + k * 1.75, hz + oz * c, 5.1, .2, .62, i % 2 ? red : rgb('#93301f'), { yaw: -.25, mat: 4 }); }
      m.box(hx - .5, hy + .1, hz + 1.76, .95, 1.65, .12, rgb('#5b3420'), { yaw: -.25, mat: 4 }); m.box(hx + .95, hy + 1, hz + 2.12, .8, .75, .1, rgb('#ffc65a'), { yaw: -.25, glow: .8 }); lamps.push({ x: hx + .9, y: hy + 1.4, z: hz + 3, r: 5, c: [1.5, .85, .3] }); for (const [ox, oz] of [[-1.2, -.6], [0, -.6], [1.2, -.6]]) solids.push({ x: hx + ox, z: hz + oz + .5, r: 1.6 });
      const tx = -5.8, tz = -1.8; for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = i / 7, b = (i + 1) / 7; m.face([[tx - 1.5 + a * 3, .05, tz + s * 1.35], [tx - 1.5 + b * 3, .05, tz + s * 1.35], [tx - 1.3 + b * 2.6, 1.9, tz], [tx - 1.3 + a * 2.6, 1.9, tz]], i % 2 ? rgb('#c9a878') : rgb('#a63a2c'), { mat: 4 }); } m.box(tx, 1.85, tz, 3, .1, .1, wood, { mat: 4 }); solids.push({ x: tx, z: tz, r: 1.5 });
      for (let i = 0; i < 7; i++) { const a = i * .9; m.box(-1.6 + Math.cos(a) * .62, -.05, 2.2 + Math.sin(a) * .62, .34, .3, .28, rgb('#7d6a60'), { yaw: a, mat: 3 }); } for (let i = 0; i < 4; i++) limb(m, [-1.6 + Math.cos(i * 1.57) * .5, .08, 2.2 + Math.sin(i * 1.57) * .5], [-1.6, .5, 2.2], .09, .07, wood); lamps.push({ x: -1.6, y: .8, z: 2.2, r: 7.5, c: [2.3, 1.05, .3], fire: 1, flick: 1 }); solids.push({ x: -1.6, z: 2.2, r: .8 });
      for (let i = 0; i < 9; i++) { const a = 2.2 + i * .19, x = Math.cos(a) * 9.1, z = Math.sin(a) * 9.1; m.box(x, 0, z, .16, .95, .16, wood, { mat: 4, yaw: a }); if (i < 8) { const b = a + .095; m.box(Math.cos(b) * 9.1, .55, Math.sin(b) * 9.1, .08, .14, 1.7, pale, { mat: 4, yaw: -b }); } } }
    const lamp = (x, z, c = [1.7, .95, .35], tone = '#ffcf6a') => { const m = part(z), y = height(x, z); m.box(x, y, z, .13, 1.9, .13, wood, { mat: 4 }); m.box(x + .25, y + 1.8, z, .6, .1, .1, wood, { mat: 4 }); m.box(x + .5, y + 1.36, z, .26, .34, .26, rgb(tone), { glow: .95 }); m.box(x + .5, y + 1.7, z, .34, .08, .34, wood, { mat: 4 }); lamps.push({ x: x + .5, y: y + 1.5, z, r: 5.5, c, flick: 1 }); solids.push({ x, z, r: .2 }); };
    lamp(road(-12) + 2.6, -12); lamp(road(-20) - 2.8, -19); lamp(road(-46) - 2.8, -47); lamp(road(-62) + 2.6, -62, [.4, 1.2, 1.9], '#8fe6ff');
    // The bridge and the waterfall.
    { const m = part(river); for (let i = -11; i <= 11; i++) { const z = river + i * .48, x = road(z), y = height(x, z); m.box(x + (rnd(i, 1, 5) - .5) * .12, y - .14, z, 3.3, .14, .42, i % 3 ? pale : wood, { mat: 4, yaw: (rnd(i, 2, 5) - .5) * .06 }); } for (const s of [-1, 1]) { for (let i = -2; i <= 2; i++) { const z = river + i * 2.5, x = road(z) + s * 1.65, y = height(road(z), z); m.box(x, y - 1.8, z, .22, 2.8, .22, wood, { mat: 4 }); if (i < 2) { const z2 = river + (i + 1) * 2.5, x2 = road(z2) + s * 1.65, y2 = height(road(z2), z2); limb(m, [x, y + .85, z], [(x + x2) / 2, (y + y2) / 2 + .6, (z + z2) / 2], .05, .05, cloth); limb(m, [(x + x2) / 2, (y + y2) / 2 + .6, (z + z2) / 2], [x2, y2 + .85, z2], .05, .05, cloth); } } }
      const fx = road(river) - 9.5; for (let i = 0; i < 10; i++) { const z = river - 3.4 + i * .68; m.face([[fx, -.5, z], [fx, -.5, z + .68], [fx - .35, 4.4, z + .68], [fx - .35, 4.4, z]], [.6, .6, .6], { mat: 5, normal: [1, .1, 0] }); } m.face([[fx - .35, 4.4, river - 3.4], [fx - .35, 4.4, river + 3.4], [fx - 14, 4.4, river + 3.4], [fx - 14, 4.4, river - 3.4]], [.3, .3, .3], { mat: 5 }); for (let i = 0; i < 14; i++) { const t = i / 13, z = river + (i % 2 ? 1 : -1) * (3.6 + rnd(i, 3, 3) * .8); rock(fx - .6 + rnd(i, 4, 3) * 1.4, t * 3.8, z, 1.1, 1, .9, i, dark, mid, t > .7 ? moss : null); } Land.fall = { x: fx + .5, z: river }; }
    // The star temple. Broken stone hangs under its floor.
    { const T = temple, stone = rgb('#6b5fb0'), deep = rgb('#2b2160'), goldc = rgb('#e7ac45'), m = part(T.z), top = base(T.z);
      for (let i = 0; i < 64; i++) { const a = i / 64 * 6.2832, r = T.r + .2; rock(T.x + Math.cos(a) * r, top - 1.15, T.z + Math.sin(a) * r, 1.15, .95 + rnd(i, 1, 9) * .3, 1.15, i, deep, stone, null); if (i % 2) rock(T.x + Math.cos(a) * (r - 1.2), top - 3 - rnd(i, 2, 9) * 2, T.z + Math.sin(a) * (r - 1.2), 1.7, 2, 1.7, i * 3, deep, deep, null); }
      for (let z = starAt; z > -110; z -= 1.15) for (const s of [-1, 1]) rock(road(z) + s * 2.3, height(0, z) - .75, z, .75, .8, .75, z, deep, stone, null);
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832 + .262, x = T.x + Math.cos(a) * 17.3, z = T.z + Math.sin(a) * 17.3, broken = i % 4 === 1, h = broken ? 2.2 : 5.4, q = part(z); q.box(x, top, z, 1.5, .4, 1.5, rgb('#cfc7f0'), { mat: 9, yaw: -a }); q.lathe(x, top + .4, z, [[.55, 0], [.48, h * .5], [.5, h]], rgb('#e6e0ff'), { sides: 8, mat: 9 }); q.lathe(x, top + .4, z, [[.62, 0], [.62, .22], [.5, .3]], goldc, { sides: 8, mat: 9 }); if (!broken) { q.box(x, top + h + .3, z, 1.35, .35, 1.35, goldc, { mat: 9, yaw: -a }); q.box(x, top + h + .65, z, .7, .3, .7, rgb('#cfc7f0'), { mat: 9, yaw: -a }); } solids.push({ x, z, r: .85 }); if (i % 2 === 0) lamps.push({ x: T.x + Math.cos(a + .26) * 16.6, y: top + 1.6, z: T.z + Math.sin(a + .26) * 16.6, r: 8, c: [.75, .55, 2.3], fire: 2, flick: 1, bowl: 1 }); }
      for (const l of lamps) if (l.bowl) { const q = part(l.z); q.lathe(l.x, top, l.z, [[.4, 0], [.18, .2], [.16, .8], [.5, 1.1], [.55, 1.3], [.3, 1.25]], goldc, { sides: 8, mat: 9 }); solids.push({ x: l.x, z: l.z, r: .6 }); }
      // Islands with giant pieces watching the fight.
      [['k', 0, -27.5, 2.1], ['q', -14, -24, 1.7], ['b', 14, -24, 1.7], ['r', -24.5, -11, 1.6], ['r', 24.5, -11, 1.6], ['p', -26, 4, 1.5], ['p', 26, 4, 1.5]].forEach(([kind, dx, dz, k], i) => { const x = T.x + dx, z = T.z + dz, y = top - 1 + (i % 3) * .5; if (z < -150) { rock(x, y - 1.2, z, 3, 1.4, 3, i, deep, stone, null); } else rock(x, y - 1.2, z, 2.8, 1.4, 2.8, i, deep, stone, null); rock(x, y - 3.4, z, 1.7, 2, 1.7, i + 4, deep, deep, null); statue(kind, x, y, z, k, i ? rgb('#8d83c9') : goldc, [0, 0], { mat: 9 }); }); }
    chunks.length = 0; land.forEach((clay, k) => { if (clay) chunks.push({ ...Gfx.mesh('land' + k, Gfx.tiled(clay.done())), z1: 14 - k * chunkSize + 4, z0: 14 - (k + 1) * chunkSize - 4 }); });
    // Grass, ferns and flowers, a row of the world at a time.
    const tufts = [], rows = [], lawn = ['#7d9428', '#9aa632', '#b9a636', '#d29a38'].map(rgb), teal = ['#1f6f86', '#2f9aa2', '#5fd0c4'].map(rgb), petals = ['#ff6a4a', '#fff0c0', '#ffd23f', '#c86bff'].map(rgb);
    for (let r = 0; r < 60; r++) { const from = tufts.length / 8, zt = 14 - r * 2; for (let i = 0; i < 1100; i++) { const x = -20 + rnd(i, r, 1) * 46, z = zt - rnd(i, r, 2) * 2, e = edge(x, z); if (e > 8 || z < starAt + 1 || inRiver(x, z) > .15 || onBridge(x, z)) continue; const blue = z + (rnd(i, r, 9) - .5) * 7 < blueAt, w = .5 + (Math.max(e, -3.4) + 1.6) * .2 + (noise(x * .3 + 9, z * .3) - .5) * 1.25, clear = Math.hypot(x + 1.6, z - 2.2) < 1.6; if (w + (rnd(i, r, 3) - .5) * .3 < (blue ? .62 : .5) || clear) continue; const tall = .34 + rnd(i, r, 4) * .4 + (w > .9 ? .16 : 0), pet = rnd(i, r, 5) > .955, f = noise(x * .3, z * .3), col = pet ? petals[Math.floor(rnd(i, r, 6) * (blue ? 4 : 3))] : blue ? teal[Math.floor(rnd(i, r, 7) * 3)] : lawn[Math.min(3, Math.floor(f * 4.4 * .85 + rnd(i, r, 7) * .9))]; tufts.push(x, ground(x, z) - .03, z, pet ? tall * .8 : tall, ...col, rnd(i, r, 8)); } rows.push({ z1: zt, z0: zt - 2, from, to: tufts.length / 8 }); }
    Gfx.setGrass(new Float32Array(tufts), rows);
  }
  return { build, edge, height, road, step, noise, solids, lamps, crates, chunks, opens, extras, temple, river, blueAt, starAt, base };
})();
