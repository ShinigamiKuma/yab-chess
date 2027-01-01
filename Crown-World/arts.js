// What every combo does on screen. `kit` is handed over by play.js. Each art has a length, the moment when the next move
// may start, poses, and `run`, which is called every moment. `at(t)` is true once, when that time is reached.
const Arts = kit => {
  const F = Folk.P, TAU = 6.2832, rnd = Math.random, { gold, fire, ice, volt, wind, pink, white, red } = kit.colors;
  const front = (m, d, side = 0) => ({ x: m.x + Math.sin(m.yaw) * d + Math.cos(m.yaw) * side, z: m.z + Math.cos(m.yaw) * d - Math.sin(m.yaw) * side });
  const ghost = (m, c, life = .3) => kit.add({ kind: 'ghost', b: kit.snap(), life, c: [...c.map(v => v * .55), .8] });
  const line = (a, b, w, c, life = .3) => kit.add({ kind: 'beam', a: [a.x, a.y ?? kit.ground(a.x, a.z) + 1, a.z], b: [b.x, b.y ?? kit.ground(b.x, b.z) + 1, b.z], w, c, life });
  const near = (p, r) => kit.foes.filter(f => !f.dead && !f.hide && f.act !== 'rise' && Math.hypot(f.x - p.x, f.z - p.z) < r + f.r);
  // Everyone within `wide` of the line from a to b.
  const along = (a, b, wide) => kit.foes.filter(f => { if (f.dead || f.hide || f.act === 'rise') return false; const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((f.x - a.x) * dx + (f.z - a.z) * dz) / l)); return Math.hypot(f.x - a.x - dx * k, f.z - a.z - dz * k) < wide + f.r; });
  const cutAll = (list, dmg, o) => { for (const f of list) kit.harm(f, dmg, { art: true, ...o }); return list.length; };
  const slash = (o) => kit.add({ kind: 'slash', y: 1, roll: 0, from: -1.8, to: 1.9, r: 3, c: gold, life: .3, ...o });
  // The target comes apart into two halves that slide away, in red. Made of copies of the body, not a cut model.
  const split = (f, m) => { if (!f.pose) return; const rx = Math.cos(m.yaw), rz = -Math.sin(m.yaw); for (let i = 1; i <= 6; i++) for (const side of [-1, 1]) kit.add({ kind: 'ghost', b: { ...f, pose: f.pose.slice(), white: 0, cape: false, x: f.x + side * rx * i * .2, z: f.z + side * rz * i * .2 }, life: .9, wait: i * .03, c: [1.4, .25, .25, .8] }); line({ x: f.x - rx * 2.5, y: f.y + 1, z: f.z - rz * 2.5 }, { x: f.x + rx * 2.5, y: f.y + 1, z: f.z + rz * 2.5 }, .25, red, .35); };
  const dive = (m, a, b, k) => { m.x = a.x + (b.x - a.x) * k; m.z = a.z + (b.z - a.z) * k; kit.solid(m); };

  const book = {
    twin: { time: 2.5, next: 2.25, poses: [[0, F.lunge0], [.18, F.cut1, 1], [2.05, F.cut2], [2.15, F.win], [2.3, F.slam, 1], [2.5, F.slam]], run(s, m, at, t) {
      const moon = [.35, 1.1, 2.3]; if (at(0)) { m.safe = 2.6; kit.sound('versus'); kit.slow(.35, .35); kit.flare(m.x, m.y + 1.4, m.z, 3, moon, .35); } if (t < 2.2) kit.wash([.05, .1, .3], .55); const f = kit.aim(8); if (f && t < 2) { m.yaw = Math.atan2(f.x - m.x, f.z - m.z); const d = Math.hypot(f.x - m.x, f.z - m.z) - f.r; if (d > 1.5) { const k = Math.min(.3, d - 1.5); m.x += Math.sin(m.yaw) * k; m.z += Math.cos(m.yaw) * k; kit.solid(m); } }
      const swings = [F.cut1, F.cut2, F.cut3, F.lunge1]; for (let i = 0; i < 16; i++) { const when = .2 + i * .112 - i * i * .0005; if (at(when)) { const c = i % 2 ? moon : gold; m.waltz = swings[i % 4]; ghost(m, c, .28); slash({ on: m, yaw: m.yaw, roll: (i % 2 ? 1 : -1) * (.3 + rnd() * .9), from: -2, to: 2, r: 2.7 + i * .06, c, life: .24 }); if (i % 4 === 3) slash({ on: m, yaw: m.yaw + 1, roll: .1, from: -1, to: 5.2, r: 3.4, c, life: .3 }); kit.sound(i % 2 ? 'swing' : 'jab', 1); kit.jolt(.22); if (cutAll(near(front(m, 1.3), 2.7), 15, { c, silent: i % 2 === 1 })) kit.stop(.015); } } if (m.waltz && t < 2) Folk.blend(m.pose, m.pose, m.waltz, .75);
      if (at(2.22)) { m.waltz = null; const p = front(m, 1.6), y = m.y + 1.2; for (const [k, c] of [[1, gold], [-1, moon]]) for (const w of [.7, .2]) line({ x: p.x - Math.cos(m.yaw) * 6 * k, y: y + 4.4, z: p.z + Math.sin(m.yaw) * 6 * k }, { x: p.x + Math.cos(m.yaw) * 6 * k, y: y - 1, z: p.z - Math.sin(m.yaw) * 6 * k }, w, w < .5 ? white : c, .6); kit.burst(p.x, y, p.z, 3.6, moon); kit.impact(2); kit.jolt(2, .2); kit.zoom(1.2); kit.quake(p.x, p.z, 4.5, moon, 8); cutAll(near(p, 5), 190, { heavy: true, c: moon, lift: 11, from: m }); kit.smash(p.x, p.z, 5); }
    } },
    fangs: { time: .7, next: .5, poses: [[0, F.wind1], [.08, F.wind1], [.16, F.cut1, 1], [.26, F.wind2], [.34, F.cut2, 1], [.7, F.cut2]], run(s, m, at) {
      const moon = [.35, 1.1, 2.3]; if (at(0)) { m.safe = .35; kit.flare(m.x, m.y + 1.3, m.z, 2.4, moon, .25); }
      for (const [n, when] of [.12, .3].entries()) if (at(when)) { const c = n ? gold : moon; kit.sound('swing', 1); kit.zoom(.35); slash({ on: m, yaw: m.yaw, roll: n ? -.2 : .2, r: 3.2, c }); for (const o of [-.22, .22]) kit.waves.push({ x: m.x, y: m.y + 1, z: m.z, yaw: m.yaw + o, roll: n ? -.4 : .4, v: 17, t: 0, life: .7, r: 2.2, c, hit: new Set(), dmg: 34 }); }
    } },
    rush: { time: .62, next: .46, poses: [[0, F.stand], [.08, F.lunge0], [.14, F.lunge1, 1], [.62, F.cut1]], run(s, m, at, t) {
      if (at(0)) { s.a = { x: m.x, z: m.z }; s.b = front(m, 7.5); m.safe = .45; kit.sound('swing', 1); kit.flare(m.x, m.y + 1, m.z, 2.5, ice, .2); kit.ring(m.x, m.y + .08, m.z, 2.2, white, .3); }
      if (t > .08 && t < .24) { dive(m, s.a, s.b, (t - .08) / .16); ghost(m, ice, .35); kit.press(m.x, m.z, 3, .9, .4); }
      if (at(.24)) { const end = { x: m.x, z: m.z }; for (const o of [-.35, 0, .4]) line({ ...s.a, y: m.y + 1 + o }, { ...end, y: m.y + 1 + o * .6 }, o ? .16 : .6, o ? ice : white, .34); s.list = along(s.a, end, 1.5); kit.smash(m.x, m.z, 2.2); kit.stop(.09); }
      if (at(.34)) { for (const f of s.list) for (let i = 0; i < 3; i++) slash({ x: f.x, y: f.y + 1, z: f.z, yaw: rnd() * TAU, roll: rnd() * 3, r: 1.9 + i * .4, c: i ? ice : white, wait: i * .03 }); if (cutAll(s.list, 52, { heavy: true, c: ice, lift: 5 })) kit.burst(s.list[0].x, s.list[0].y + .9, s.list[0].z, 1.3, ice); }
    } },
    leap: { time: .82, next: .68, poses: [[0, F.ball], [.12, F.air], [.42, F.high], [.5, F.slam, 1], [.82, F.slam]], run(s, m, at, t) {
      if (at(0)) { const f = kit.aim(8.5); s.a = { x: m.x, z: m.z }; s.b = f ? { x: f.x - Math.sin(m.yaw) * f.r, z: f.z - Math.cos(m.yaw) * f.r } : front(m, 4.5); m.safe = .6; kit.smoke(m.x, m.y, m.z, .6, 6); kit.ring(m.x, m.y + .08, m.z, 1.8, wind, .3); kit.sound('hop'); }
      if (t < .5) { const k = t / .5; dive(m, s.a, s.b, k); m.lift = Math.sin(k * Math.PI) ** .7 * 5; if (t > .12) ghost(m, [1.1, .6, .12], .2); m.spin = t < .4 ? t / .4 * TAU : 0; m.spinAt = .7; }
      if (at(.5)) { m.lift = 0; m.spin = 0; kit.quake(m.x, m.z, 3.4, gold, 7); kit.burst(m.x, m.y + .4, m.z, 1.8, gold); cutAll(near(m, 3.3), 62, { heavy: true, c: gold, lift: 8 }); kit.smash(m.x, m.z, 3.2); kit.stop(.09); }
    } },
    cross: { time: .6, next: .42, poses: [[0, F.wind1], [.08, F.wind1], [.14, F.cut1, 1], [.22, F.wind2], [.3, F.cut2, 1], [.6, F.cut2]], run(s, m, at) {
      if (at(0)) m.safe = .25; for (const [n, when, roll] of [[0, .1, .75], [1, .26, -.75]]) if (at(when)) { const yaw = m.yaw; kit.sound('swing', 1); slash({ on: m, yaw, roll, r: 3, c: fire }); kit.waves.push({ x: m.x, y: m.y + 1, z: m.z, yaw, roll, v: 15, t: 0, life: .75, r: 2.3, c: n ? gold : fire, hit: new Set(), dmg: 36 }); kit.zoom(.35); }
    } },
    fan: { time: .55, next: .4, poses: [[0, F.wind1], [.12, F.wind1], [.2, F.cut1, 1], [.55, F.cut1]], run(s, m, at) {
      if (at(.14)) { m.safe = .2; kit.sound('swing', 1); kit.sound('coin', 9); kit.flare(m.x, m.y + 1.2, m.z, 2.4, gold, .25); for (let i = -2; i <= 2; i++) kit.crowns.push({ x: m.x, y: m.y + 1.1, z: m.z, a: m.yaw + i * .32, t: 0, hit: new Map(), dmg: 17 }); }
    } },
    charge: { time: .7, next: .5, poses: [[0, F.stand], [.15, F.win], [.7, F.win]], run(s, m, at) {
      if (at(.1)) { m.safe = .4; kit.sound('voice', ['n', 1]); kit.ring(m.x, m.y + .1, m.z, 3, gold, .4); for (let i = -1; i <= 1; i++) { const p = front(m, -3 - Math.abs(i), i * 2.6); kit.riders.push({ ...p, yaw: m.yaw, t: -Math.abs(i) * .1, life: 1.05, v: 19, hit: new Set() }); } }
    } },
    whirl: { time: 1.05, next: .92, poses: [[0, F.wind1], [.08, F.cut1, 1], [1.05, F.cut1]], run(s, m, at, t, dt) {
      if (at(0)) { m.safe = .3; kit.sound('storm'); } m.spinYaw = t * 26; const w = kit.stick(); if (w.p > .2) { m.x += Math.sin(w.yaw) * 7 * dt; m.z += Math.cos(w.yaw) * 7 * dt; kit.solid(m); }
      for (const f of near(m, 4.5)) if (!f.boss && !f.heavy) { const d = Math.hypot(m.x - f.x, m.z - f.z) || 1; if (d > 1.7) { f.x += (m.x - f.x) / d * 9 * dt; f.z += (m.z - f.z) / d * 9 * dt; } } kit.press(m.x, m.z, 4, -.8, .06);
      for (let i = 0; i < 6; i++) if (at(.08 + i * .14)) { const last = i === 5; slash({ on: m, yaw: i * 1.3, roll: (i % 2 ? .16 : -.16), from: -1, to: 5.2, r: last ? 4.4 : 3.2 + i * .1, c: i % 2 ? pink : gold, life: .3 }); kit.sound('swing', last); cutAll(near(m, last ? 4 : 3), last ? 34 : 13, { c: i % 2 ? pink : gold, heavy: last, lift: last ? 8 : 0 }); kit.smash(m.x, m.z, 2.6); if (last) { kit.burst(m.x, m.y + .6, m.z, 1.6, pink); m.spinYaw = 0; } }
      if (t > .85) m.spinYaw = 0;
    } },
    beam: { time: 1, next: .85, poses: [[0, F.wind1], [.32, F.wind1], [.38, F.stab, 1], [1, F.stab]], run(s, m, at, t) {
      if (at(0)) { m.safe = .5; kit.sound('power'); } const o = front(m, 1); if (t < .34) { kit.flare(o.x, m.y + 1.1, o.z, .8 + t * 5, volt, .12); if (rnd() < .7) { const a = rnd() * TAU; line({ x: o.x + Math.cos(a) * 2.4, y: m.y + 1 + rnd() * 2, z: o.z + Math.sin(a) * 2.4 }, { ...o, y: m.y + 1.1 }, .07, volt, .14); } }
      if (at(.36)) { const e = front(m, 17); s.a = o; s.b = e; kit.sound('thunder'); kit.jolt(1.1, .08); kit.zoom(.8); for (const [w, c, l] of [[2.2, volt, .55], [1.1, white, .5], [.5, white, .6]]) line({ ...o, y: m.y + 1.1 }, { ...e, y: m.y + 1.1 }, w, c, l); for (let i = 1; i < 9; i++) { const p = front(m, i * 1.9); kit.add({ kind: 'ring', x: p.x, y: m.y + .12, z: p.z, r: 1.6, c: volt, life: .35, wait: i * .02 }); kit.lamp(p.x, m.y + 1, p.z, 7, volt.map(v => v * 1.4), .5); if (kit.walk(p.x, p.z)) kit.smash(p.x, p.z, 1.4); } m.x -= Math.sin(m.yaw) * .7; m.z -= Math.cos(m.yaw) * .7; }
      for (const w of [.37, .48, .6]) if (at(w)) for (const f of along(s.a, s.b, 1.3)) { cutAll([f], 34, { c: volt, heavy: w > .5, from: m, lift: w > .5 ? 6 : 0 }); if (w > .5) kit.burst(f.x, f.y + 1, f.z, 1.3, volt); }
    } },
    drop: { time: 1.25, next: 1.05, poses: [[0, F.high], [.35, F.win], [.7, F.slam, 1], [1.25, F.slam]], run(s, m, at) {
      if (at(0)) { const f = kit.aim(10), p = f || front(m, 4); s.x = p.x; s.z = p.z; s.y = kit.ground(p.x, p.z); m.safe = .9; kit.sound('rise'); kit.zones.push({ x: s.x, z: s.z, r: 4.6, t: 0, long: .7, c: gold, mine: true }); kit.falls.push({ part: 'piece-r', x: s.x, z: s.z, t: 0, long: .7, stay: .9, k: 1.7, high: 24, tint: null }); }
      if (at(.7)) { kit.quake(s.x, s.z, 5.4, fire, 14); kit.burst(s.x, s.y + 1, s.z, 3.4, fire); kit.jolt(1.8, .14); kit.zoom(1); kit.impact(.9); cutAll(near(s, 4.8), 118, { heavy: true, c: fire, lift: 10, burn: true, from: s }); kit.smash(s.x, s.z, 5); }
    } },
    zigzag: { time: 1.35, next: 1.2, poses: [[0, F.lunge0], [.06, F.lunge1, 1], [1.35, F.cut2]], run(s, m, at, t) {
      if (at(0)) { m.safe = 1.35; s.home = { x: m.x, z: m.z }; kit.wash([.1, .16, .5], .5); kit.sound('power'); }
      for (let i = 0; i < 8; i++) if (at(.12 + i * .11)) { const list = near(s.home, 9); if (!list.length) break; const f = list[i % list.length], a = i * 2.4 + rnd(), from = { x: m.x, z: m.z, y: m.y + 1 }; ghost(m, volt, .4); m.x = f.x + Math.cos(a) * (f.r + 1.2); m.z = f.z + Math.sin(a) * (f.r + 1.2); kit.solid(m); m.yaw = Math.atan2(f.x - m.x, f.z - m.z); line(from, { x: m.x, z: m.z, y: m.y + 1 }, .5, volt, .45); line(from, { x: m.x, z: m.z, y: m.y + 1 }, .16, white, .5); slash({ on: m, yaw: m.yaw, roll: rnd() * 3, r: 2.6, c: i % 2 ? volt : ice }); cutAll([f], 21, { c: volt }); kit.wash([.1, .16, .5], .5); }
      if (at(1.05)) { for (const f of near(s.home, 9)) { kit.bolt(f.x, f.z); cutAll([f], 40, { heavy: true, c: volt, lift: 7 }); kit.burst(f.x, f.y + 1, f.z, 1.4, volt); } }
    } },
    steak: { time: 2.5, next: 2.3, poses: [[0, F.lunge0], [.08, F.cut1, 1], [.2, F.lunge1, 1], [.5, F.slam, 1], [.9, F.wind1], [1.1, F.cut2, 1], [1.9, F.cut2], [2.5, F.stand]], run(s, m, at, t) {
      if (at(0)) { m.safe = 1.2; s.t = near(front(m, 5), 6)[0] || near(m, 8)[0] || null; kit.sound('power'); }
      const hit = n => { if (n && !s.hit) { s.hit = 1; kit.spend('steak'); kit.seeRed(8); kit.discover(); kit.say('SEEING RED', m.x, m.y + 2.7, m.z, '#ff5a5a', 1.4); } };
      if (at(.08)) { slash({ on: m, yaw: m.yaw + .7, roll: 0, r: 2.6, c: red }); slash({ on: m, yaw: m.yaw - .7, roll: 0, r: 2.6, c: red }); hit(cutAll(near(front(m, 2), 3.2), 34, { c: red })); }
      if (at(.2) && s.t) { dive(m, { x: m.x, z: m.z }, s.t, .7); hit(cutAll(near(m, 2.5), 30, { c: red })); }
      if (at(.5)) { hit(cutAll(near(m, 4), 60, { heavy: true, c: gold, lift: 9, from: m })); m.air = true; m.vy = 9; kit.jolt(.8, .1); }
      if (at(.9)) { m.air = true; m.flip = .6; m.vy = Math.max(m.vy, 8); }
      if (at(1.1) && s.t) { s.pin = { x: s.t.x, z: s.t.z }; s.t.stun = 1.6; kit.add({ kind: 'beam', a: [m.x, m.y + 1.5, m.z], b: [s.t.x, s.t.y + 1, s.t.z], w: .5, c: red, life: .3 }); kit.add({ kind: 'beam', a: [m.x + .6, m.y + 1.5, m.z], b: [s.t.x - .6, s.t.y + 1, s.t.z], w: .5, c: white, life: .3 }); kit.sound('roll'); }
      if (at(1.4)) { kit.slow(.06, 1.1); kit.wash([0, 0, 0], .85); kit.zoom(1.25); kit.sound('guard'); }
      if (at(1.6)) { slash({ on: m, yaw: m.yaw, roll: 0, r: 4, c: red, life: .6 }); kit.ring(m.x, m.y + 1, m.z, 4, red, .5); }
      if (at(1.9)) { const list = s.t && !s.t.dead ? [s.t] : []; hit(cutAll(list, 240, { heavy: true, c: red, lift: 4, from: m })); if (s.t && (s.t.dead || s.t.gone || s.t.hp <= 0)) split(s.t, m); kit.impact(1); kit.jolt(2, .2); kit.zoom(1.2); if (list[0]) kit.burst(list[0].x, list[0].y + 1, list[0].z, 2.4, red); }
      if (at(2) && s.hit && s.pin) { kit.strand(s.pin.x, s.pin.z); for (const dx of [-.5, .5]) kit.add({ kind: 'beam', a: [s.pin.x + dx, kit.ground(s.pin.x, s.pin.z), s.pin.z], b: [s.pin.x + dx, kit.ground(s.pin.x, s.pin.z) + 2.4, s.pin.z], w: .3, c: red, life: 10 }); }
      if (at(2.05) && !s.hit) kit.rest('steak', 10);
    } },
    decree: { time: 1.35, next: 1.15, poses: [[0, F.stand], [.2, F.win], [.6, F.win], [.7, F.roar, 1], [1.35, F.roar]], run(s, m, at, t) {
      if (at(0)) { m.safe = 1.2; kit.sound('versus'); kit.wash([.45, .25, .05], .45); } if (t < .62 && rnd() < .8) { const a = rnd() * TAU, r = 5; line({ x: m.x + Math.cos(a) * r, y: m.y + rnd() * 3, z: m.z + Math.sin(a) * r }, { x: m.x, y: m.y + 1.2, z: m.z }, .1, gold, .2); kit.press(m.x, m.z, 6, -.7, .1); }
      if (at(.66)) { kit.burst(m.x, m.y + 1, m.z, 5, gold); for (let i = 0; i < 4; i++) kit.add({ kind: 'ring', x: m.x, y: m.y + .1 + i * .8, z: m.z, r: 7 + i * 2, c: i % 2 ? fire : gold, life: .6, wait: i * .05 }); kit.jolt(2, .16); kit.impact(1); kit.zoom(1.1); cutAll(near(m, 7.5), 130, { heavy: true, c: gold, lift: 11, from: m }); kit.smash(m.x, m.z, 7); kit.press(m.x, m.z, 10, 1, 1); if (near(m, 9).length || kit.foes.length) { const h = Math.round(m.max * .18); m.hp = Math.min(m.max, m.hp + h); kit.say('+' + h, m.x, m.y + 2.4, m.z, '#8dff8a', 1.6); } }
    } },
    storm: { time: 2.3, next: 2.1, poses: [[0, F.lunge0], [.2, F.lunge0], [.24, F.lunge1, 1], [1.5, F.guard], [1.75, F.guard], [1.85, F.stand], [2.3, F.stand]], run(s, m, at, t) {
      if (at(0)) { const f = kit.aim(11), p = f || front(m, 5); s.x = p.x; s.z = p.z; s.y = kit.ground(p.x, p.z); s.f = f; m.safe = 2.4; kit.sound('versus'); kit.slow(.4, .4); }
      if (t < 1.75) kit.wash([.05, .02, .16], .82); m.ghosted = t > .24 && t < 1.45; if (s.f && !s.f.dead) { s.x = s.f.x; s.z = s.f.z; }
      for (let i = 0; i < 18; i++) if (at(.28 + i * .062)) { const a = rnd() * TAU, r = 6.2, h = 1.6 + rnd(), p = { x: s.x + Math.cos(a) * r, y: s.y + h, z: s.z + Math.sin(a) * r }, q = { x: s.x - Math.cos(a + .3) * r, y: s.y + 2.4 - h * .6, z: s.z - Math.sin(a + .3) * r }; line(p, q, .42, i % 3 ? pink : ice, 1.45 - i * .06); line(p, q, .13, white, 1.5 - i * .06); kit.sound(i % 2 ? 'swing' : 'jab', 1); kit.jolt(.28); if (i % 3 === 0) cutAll(near(s, 6), 9, { c: pink, silent: true }); }
      if (at(1.45)) { m.ghosted = false; const p = { x: s.x - Math.sin(m.yaw) * 2, z: s.z - Math.cos(m.yaw) * 2 }; if (kit.walk(p.x, p.z)) { m.x = p.x; m.z = p.z; } m.yaw += Math.PI; kit.sound('guard'); }
      if (at(1.78)) { kit.impact(2); kit.jolt(2.4, .24); kit.zoom(1.4); kit.burst(s.x, s.y + 1, s.z, 5, pink); for (let i = 0; i < 12; i++) slash({ x: s.x, y: s.y + 1, z: s.z, yaw: rnd() * TAU, roll: rnd() * 3, r: 3 + rnd() * 4, c: i % 2 ? pink : white, life: .5, wait: i * .02 }); cutAll(near(s, 6.8), 165, { heavy: true, c: pink, lift: 11, from: s }); kit.smash(s.x, s.z, 6.5); kit.quake(s.x, s.z, 6, pink, 0); }
    } },
    mate: { time: 2.4, next: 2.1, poses: [[0, F.stand], [.2, F.win], [1.9, F.win], [2.4, F.stand]], run(s, m, at, t) {
      if (at(0)) { m.safe = 2.4; s.x = m.x; s.z = m.z; kit.sound('versus'); kit.slow(.4, .4); } if (t < 1.8) kit.wash([.3, .16, .04], .5); const parts = ['p', 'b', 'r', 'q', 'p', 'b', 'r', 'q', 'p', 'k'];
      parts.forEach((part, i) => { const last = i === 9, when = .2 + i * .13; if (at(when)) { const list = near(s, 11), f = list[i % Math.max(1, list.length)], a = i * 2.4, p = last ? kit.boss && !kit.boss.dead ? kit.boss : list[0] || front(m, 4) : f && i % 2 ? f : { x: s.x + Math.cos(a) * (2.5 + i * .7), z: s.z + Math.sin(a) * (2.5 + i * .7) }; if (!kit.walk(p.x, p.z)) return; const spot = { x: p.x, z: p.z }, r = last ? 6.5 : 3; kit.zones.push({ ...spot, r, t: 0, long: .5, c: gold, mine: true, go() { const y = kit.ground(spot.x, spot.z); kit.quake(spot.x, spot.z, r, last ? gold : fire, last ? 16 : 3); kit.burst(spot.x, y + .8, spot.z, last ? 4.5 : 1.9, last ? gold : fire); cutAll(near(spot, r), last ? 170 : 38, { heavy: true, c: gold, lift: 8, from: spot }); kit.smash(spot.x, spot.z, r); if (last) { kit.impact(1); kit.jolt(2.4, .2); kit.zoom(1.2); } } }); kit.falls.push({ part: 'piece-' + part, ...spot, t: 0, long: .5, stay: last ? 1.3 : .7, k: last ? 2.4 : 1.2, high: 22 }); } });
    } }
  };

  // Things that keep going after the move: flying slashes, crowns, riders and falling pieces.
  function step(dt) {
    const m = kit.me;
    for (const w of kit.waves) { w.t += dt; w.x += Math.sin(w.yaw) * w.v * dt; w.z += Math.cos(w.yaw) * w.v * dt; kit.press(w.x, w.z, 2.4, .8, .2); for (const f of near(w, 1.7)) if (!w.hit.has(f)) { w.hit.add(f); cutAll([f], w.dmg, { c: w.c, heavy: true, from: { x: w.x - Math.sin(w.yaw), z: w.z - Math.cos(w.yaw) } }); kit.burst(f.x, f.y + 1, f.z, 1, w.c); } kit.smash(w.x, w.z, 1.5); if (w.t > w.life || !kit.walk(w.x, w.z)) w.gone = true; } kit.waves = kit.waves.filter(w => !w.gone);
    for (const c of kit.crowns) { c.t += dt; const out = c.t < .5, v = out ? 17 * (1 - c.t * 1.2) : 20; if (!out) c.a = Math.atan2(m.x - c.x, m.z - c.z); c.x += Math.sin(c.a) * v * dt; c.z += Math.cos(c.a) * v * dt; if (rnd() < .6) kit.flare(c.x, c.y, c.z, .5, gold, .22); for (const f of near(c, .7)) if (!(c.t - c.hit.get(f) < .3)) { c.hit.set(f, c.t); cutAll([f], c.dmg, { c: gold, from: c }); } if (!out && Math.hypot(m.x - c.x, m.z - c.z) < .8 || c.t > 2) c.gone = true; } kit.crowns = kit.crowns.filter(c => !c.gone);
    for (const r of kit.riders) { r.t += dt; if (r.t < 0) continue; r.x += Math.sin(r.yaw) * r.v * dt; r.z += Math.cos(r.yaw) * r.v * dt; r.y = kit.walk(r.x, r.z) ? kit.ground(r.x, r.z) : r.y || 0; kit.press(r.x, r.z, 3, .9, .3); if (rnd() < .8) kit.smoke(r.x, r.y, r.z, .7, 1); if (rnd() < .25) kit.flames(r.x, r.y + .2, r.z, .7, 1, fire); for (const f of near(r, 1.4)) if (!r.hit.has(f)) { r.hit.add(f); cutAll([f], 44, { heavy: true, c: gold, lift: 8, from: { x: r.x - Math.sin(r.yaw) * 2, z: r.z - Math.cos(r.yaw) * 2 } }); kit.burst(f.x, f.y + .8, f.z, 1.2, gold); } if (kit.walk(r.x, r.z)) kit.smash(r.x, r.z, 1.6); if (r.t > r.life) { r.gone = true; kit.flare(r.x, r.y + 1, r.z, 1.8, fire, .3); } } kit.riders = kit.riders.filter(r => !r.gone);
    for (const f of kit.falls) f.t += dt; kit.falls = kit.falls.filter(f => f.t < f.long + f.stay);
  }
  function draw(V, now) {
    for (const w of kit.waves) { const k = w.t / w.life; kit.crescent({ x: w.x, y: w.y, z: w.z, yaw: w.yaw, roll: w.roll, from: -1.25, to: 1.25, r: w.r, c: w.c, t: .12 + k * .5, life: 1 }); V.light(w.x, w.y, w.z, 6, ...w.c); }
    for (const c of kit.crowns) { V.put(Folk.parts['piece-crown'], Mat.at(c.x, c.y, c.z, now * 16, .3, 0, 1)); V.light(c.x, c.y, c.z, 3.5, 1.6, .9, .2); }
    for (const r of kit.riders) if (r.t >= 0) Folk.centaur({ ...r, gait: r.t * 26, pace: 1.7, size: .95, tint: [.4, .18, .01, .93], bow: 0, draw: 0, up: 0, rear: 0, twist: 0, sad: 0 }, now);
    for (const f of kit.falls) { const y = kit.ground(f.x, f.z), k = Math.min(1, f.t / f.long), h = (1 - k ** 3) * f.high, end = Math.max(0, (f.t - f.long) / f.stay - .7) / .3; V.put(Folk.parts[f.part], Mat.at(f.x, y + h - .2, f.z, k < 1 ? f.t * 9 : 1, 0, 0, f.k), end > 0 ? [1, .55, .1, end] : null); if (k < 1) V.stripe([f.x, y + h + 3, f.z], [f.x, y + h + 17, f.z], f.k * .8, [1.7, .95, .25, 0]); V.light(f.x, y + h + 3, f.z, 8, .9, .5, .15); }
  }
  return { book, step, draw };
};
