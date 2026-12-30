// The star sign bosses. A chess piece decides who a boss is, and a star sign decides what it can do.
// quest.js runs the fight and hands over its tools in `q`. A new boss needs: a line in `foes` and `stages` in loot.js,
// a `move` and a `look` here, and a backdrop in places.js.
const Zodiac = (() => {
  const { box, disc, poses, mix, clamp, W, FLOOR } = Fighters.kit;
  // All 16 pieces of one army: eight main bosses, and four signs shared by two pawns each as mini bosses.
  const roster = [
    ['aries', 'Aries', 'p', 2], ['taurus', 'Taurus', 'r', 1], ['gemini', 'Gemini', 'p', 2], ['cancer', 'Cancer', 'r', 1],
    ['leo', 'Leo', 'k', 1], ['virgo', 'Virgo', 'q', 1], ['libra', 'Libra', 'p', 2], ['scorpio', 'Scorpio', 'b', 1],
    ['sagittarius', 'Sagittarius', 'n', 1], ['capricorn', 'Capricorn', 'n', 1], ['aquarius', 'Aquarius', 'b', 1], ['pisces', 'Pisces', 'p', 2]
  ].map(([id, name, piece, count]) => ({ id, name, piece, count, mini: piece === 'p' }));
  const built = ['sagittarius'];

  const any = list => list[Math.floor(Math.random() * list.length)];
  function between(from, to, k, steps = 4) { const n = Math.round(clamp(k) * steps); return [from + to + n, poses[from].map((v, i) => mix(v, poses[to][i], n / steps))]; }

  // --- Sagittarius: the knight who is half horse, with a bow ---
  // Bow: arrows. Over the head: arrows from the sky. Hooves: a gallop. Tail: a kick. A crown of stars: starfall.
  const plans = ['volley', 'rain', 'gallop', 'kick', 'sky'];
  function move(foe, dt, low, high, q) {
    const { game } = q, { me, clock } = game, angry = foe.hp < foe.max / 2, set = (mode, more = {}) => Object.assign(foe, { mode, t: 0, landed: false, ...more });
    const wall = [low + 34, high - 34], gap = me.x - foe.x, far = Math.abs(gap), toward = () => { foe.face = Math.sign(me.x - foe.x) || foe.face; };
    const tell = (plan, wait) => { set('tell', { plan, wait }); q.sound('tell', plans.indexOf(plan) % 4); };
    if (angry && !foe.angry && !['gallop', 'away'].includes(foe.mode)) { foe.angry = true; q.heat(1); q.say('STARS, HEAR ME!', 160, 44, q.red, 2); game.shake = 8; q.sound('versus'); set('roar'); return; }
    if (foe.mode === 'roar') { if (foe.t > .9) { foe.skyAt = clock; tell('sky', .9); } return; }
    if (foe.mode === 'dizzy') { foe.returned = 0; if (foe.t > (angry ? 1.1 : 1.5)) set('rest', { cool: .35 }); return; }
    if (foe.mode === 'rest') {
      toward();
      // He likes to stay a bow shot away, and trots to get there.
      const way = far < 92 ? -1 : far > 165 ? 1 : 0, to = clamp(foe.x + foe.face * way * foe.speed * dt, ...wall); foe.moving = to !== foe.x; foe.x = to; foe.step += dt * 7;
      if (foe.cool > 0 || game.phase !== 'play') return;
      const pool = far < 74 ? ['kick', 'kick', 'kick', 'gallop', 'volley'] : ['volley', 'volley', 'rain', 'rain', 'gallop'];
      if (angry && clock - (foe.skyAt ?? -99) > 13) { foe.skyAt = clock; return tell('sky', .9); }
      return tell(any(pool.filter(plan => plan !== foe.plan)), (angry ? .5 : .7) + Math.random() * .25);
    }
    if (foe.mode === 'tell') {
      if (foe.t < foe.wait - .16) { toward(); if (foe.plan === 'kick') foe.face *= -1; }
      if (foe.t < foe.wait) return;
      foe.fired = 0; foe.laps = 0; set(foe.plan); if (foe.plan === 'gallop') q.sound('castle'); return;
    }
    if (foe.mode === 'volley') {
      const count = angry ? 4 : 3, pause = angry ? .34 : .42;
      if (foe.fired < count && foe.t > .06 + foe.fired * pause) {
        // Most fly at the chest. A high one catches whoever keeps jumping.
        const tall = foe.fired > 0 && Math.random() < .3; foe.fired++; foe.shotAt = foe.t;
        game.shots.push({ arrow: true, x: foe.x + foe.face * 40, y: FLOOR - (tall ? 86 : 40), vx: foe.face * (angry ? 235 : 205), damage: foe.attack * .75 }); q.sound('land', 'p');
      }
      if (foe.t > .06 + count * pause + .15) set('rest', { cool: angry ? .5 : .8 }); return;
    }
    if (foe.mode === 'rain') {
      if (!foe.landed && foe.t > .15) {
        foe.landed = true; const spots = [me.x], count = angry ? 6 : 4; q.sound('windup');
        for (let i = 0; spots.length < count && i < 60; i++) { const x = mix(low + 8, high - 8, Math.random()); if (spots.every(spot => Math.abs(spot - x) > 32)) spots.push(x); }
        spots.forEach((x, i) => mark(game, x, i * .14, angry ? .8 : .95, foe.attack * .85));
      }
      if (foe.t > 1.1) set('rest', { cool: angry ? .35 : .7 }); return;
    }
    if (foe.mode === 'sky') {
      if (!foe.landed) {
        // One arrow for every stretch of floor, from one side to the other, and one gap that can always be reached.
        foe.landed = true; const safe = clamp(me.x + any([-1, 1]) * (40 + Math.random() * 45), low + 26, high - 26), side = any([true, false]); q.sound('thunder');
        const spots = []; for (let x = low + 8; x < high; x += 25) if (Math.abs(x - safe) > 27) spots.push(x);
        (side ? spots : spots.reverse()).forEach((x, i) => mark(game, x, i * .06, 1.35, foe.attack)); game.safe = { x: safe, at: clock };
      }
      if (foe.t > 2.1) set('rest', { cool: .9 }); return;
    }
    if (foe.mode === 'gallop') {
      foe.x += foe.face * (angry ? 320 : 265) * dt; foe.step += dt * 16; game.shake = Math.max(game.shake, 1.5);
      if (Math.floor(foe.t * 12) !== foe.dusty) { foe.dusty = Math.floor(foe.t * 12); q.effect('dust', foe.x - foe.face * 40, FLOOR); }
      if (!foe.landed && Math.abs(me.x - foe.x) < 38 && me.up < 34) { foe.landed = true; q.ouch(foe.attack * 1.2, foe.x, foe); if (foe.mode !== 'gallop') { foe.x = clamp(foe.x, ...wall); return; } }
      // Out on one side, back in from the other.
      if (!foe.laps && (foe.x > high + 75 || foe.x < low - 75)) { set('away'); return; }
      if (foe.laps && (foe.face > 0 ? foe.x >= low + 74 : foe.x <= high - 74)) { set('rest', { cool: angry ? .7 : 1.1 }); q.effect('puff', foe.x + foe.face * 20, FLOOR, { way: foe.face }); }
      return;
    }
    if (foe.mode === 'away') { if (foe.t > .6) { foe.x = foe.face > 0 ? low - 75 : high + 75; foe.laps = 1; set('gallop'); q.sound('castle'); } return; }
    if (foe.mode === 'kick') {
      if (foe.t > .09 && !foe.landed) {
        foe.landed = true; const behind = (foe.x - me.x) * foe.face; q.effect('puff', foe.x - foe.face * 44, FLOOR, { way: -foe.face }); q.sound('smash', .7);
        if (behind > -14 && behind < 84 && me.up < 52) { q.ouch(foe.attack * 1.25, foe.x, foe); if (me.act === 'hurt') me.push *= 2.2; }
      }
      if (foe.mode === 'kick' && foe.t > .55) set('rest', { cool: angry ? .3 : .6 });
    }
  }
  // Two arrows sent back knock him off balance.
  function returned(foe, q) {
    if (foe.gone || ['away', 'gallop', 'roar'].includes(foe.mode) || (foe.returned = (foe.returned || 0) + 1) < 2) return;
    Object.assign(foe, { mode: 'dizzy', t: 0, returned: 0 }); q.say('NOW!', foe.x, 44, q.green, 2); q.sound('check');
  }

  // --- Arrows from the sky: a star lights up, a ring closes on the floor, and the arrow lands in it ---
  function mark(game, x, late, fall, damage) { (game.marks ||= []).push({ x, at: game.clock + late, fall, damage, done: false }); }
  function stepMarks(q) {
    const { game } = q, { me, clock } = game; if (!game.marks?.length) return;
    for (const one of game.marks) if (!one.done && clock >= one.at + one.fall) {
      one.done = true; q.effect('spark', one.x, FLOOR - 8, { size: 1.1 }); q.sound('land', 'p');
      if (Math.abs(me.x - one.x) < 14 && me.up < 80) q.ouch(one.damage, one.x + (me.x >= one.x ? -1 : 1), null);
    }
    game.marks = game.marks.filter(one => clock < one.at + one.fall + .4);
  }
  const star = (x, y, r, color = '#ffe45e') => { box(color, x - r, y - 1, r * 2 + 1, 2); box(color, x - 1, y - r, 2, r * 2 + 1); disc('#ffffff', x, y, r * .4); };
  function drawMarks(game, calm) {
    const { marks = [], cam, clock } = game, y = one => 22 + (Math.abs(Math.round(one.x)) * 7) % 18, seen = marks.filter(one => clock >= one.at && !one.done);
    // The stars join into a sign.
    for (let i = 1; i < seen.length; i++) { const [a, b] = [seen[i - 1], seen[i]], far = Math.hypot(b.x - a.x, y(b) - y(a)); for (let d = 0; d < far; d += 4) box('#b79cff', mix(a.x, b.x, d / far) - cam, mix(y(a), y(b), d / far), 1, 1); }
    for (const one of marks) {
      const x = one.x - cam, k = (clock - one.at) / one.fall; if (k < 0) continue;
      if (one.done) { for (let i = 0; i < 3; i++) box(['#fff6c0', '#ffce5a', '#8a5a1c'][i], x - 1, FLOOR - 24 + i * 8, 2, 8); box('#ffffff', x - 4, FLOOR - 25, 8, 2); continue; }
      star(x, y(one), 2 + Math.round(clamp(k * 3) * 3));
      const r = 15 - k * 9, bright = calm || Math.floor(clock * 10) % 2 ? '#ffe45e' : '#ff7a4a'; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; box(bright, x + Math.cos(a) * r - 1, FLOOR + 3 + Math.sin(a) * r * .3, 2, 2); } box(bright, x - 1, FLOOR + 2, 3, 2);
      if (k > .84) { const top = mix(y(one), FLOOR - 26, (k - .84) / .16); box('#8c6bff', x - 1, y(one), 3, top - y(one)); box('#ffffff', x, top - 14, 1, 14); box('#ffce5a', x - 1, top, 3, 16); box('#fff6c0', x - 2, top + 14, 5, 5); }
    }
    // Where the starfall leaves room.
    if (game.safe && clock - game.safe.at < 1.5 && seen.length) { const x = game.safe.x - cam; for (const dx of [-24, 22]) box('#6ee79a', x + dx, FLOOR + 1, 3, 6); box('#6ee79a', x - 24, FLOOR + 6, 49, 1); }
  }
  function drawArrow(shot, x) {
    const way = Math.sign(shot.vx), [tip, body] = shot.mine ? ['#ffffff', '#7de8ff'] : ['#fff6c0', '#ffce5a'];
    box('#140d1a', x - 13, shot.y - 3, 26, 6); box(body, x - 12, shot.y - 1, 24, 2); box('#140d1a', x + way * 11 - 4, shot.y - 5, 8, 10); box(tip, x + way * 11 - 3, shot.y - 4, 5, 8); box(tip, x + way * 16 - 2, shot.y - 2, 4, 4);
    box('#c58bff', x - way * 12 - 2, shot.y - 4, 4, 2); box('#c58bff', x - way * 12 - 2, shot.y + 2, 4, 2); for (let i = 1; i < 5; i++) box(i % 2 ? '#ffffff' : '#b79cff', x - way * (14 + i * 7), shot.y - 2 + i * 5 % 4, 3 - (i > 2), 2);
  }

  // --- How he looks now: the pose, the horse half, the bow, and where the light is ---
  function look(foe, clock) {
    const trot = Math.abs(foe.step % 2 - 1), rest = ['hold', poses.hold], { mode, t, plan, wait } = foe, near = mode === 'tell' && t > wait - .16;
    const view = (frame, more = {}) => ({ frame, look: { horse: 'stand', bow: 0, ...more } }), breath = between('hold', 'trot1', (Math.sin(clock * 4) * .5 + .5) * .3, 6);
    let seen = view(breath);
    if (mode === 'rest') seen = view(foe.moving ? between('trot1', 'trot2', trot, 5) : breath, { horse: foe.moving ? 'run' : 'stand' });
    else if (mode === 'gallop' || mode === 'away') seen = view(between('gallop1', 'gallop2', trot, 5), { horse: 'run' });
    else if (mode === 'volley') { const since = t - (foe.shotAt ?? 0); seen = view(['bow', poses.bow], { bow: foe.fired && since < .12 ? 0 : 1 }); }
    else if (mode === 'rain' || mode === 'sky') seen = view(['bowUp', poses.bowUp], { bow: t < .15 ? 1 : 0 });
    else if (mode === 'kick') seen = t < .32 ? view(['buck', poses.buck], { horse: 'kick', spin: .3 }) : view(rest);
    else if (mode === 'roar') seen = view(['rear', poses.rear], { horse: 'rear', spin: -.35 });
    else if (mode === 'dizzy') seen = view(['hurt', poses.hurt], { mood: 'hurt' });
    else if (mode === 'tell') seen = plan === 'volley' ? view(['bow', poses.bow], { bow: near ? 1 : .5 }) : plan === 'rain' || plan === 'sky' ? view(['bowUp', poses.bowUp], { bow: near ? 1 : .5 }) : plan === 'gallop' ? view(...near ? [['gallop2', poses.gallop2], { horse: 'run' }] : [['rear', poses.rear], { horse: 'rear', spin: -.3 }]) : view(rest, near ? { spin: .1 } : {});
    // Eyes would be too easy: each plan lights another part of him.
    const f = foe.face; seen.spots = { volley: [[f * 58, 78]], rain: [[f * 40, 122]], gallop: [[f * 32, 6], [f * 14, 6], [-f * 38, 6]], kick: [[-f * 48, 14], [-f * 40, 26]], sky: [[-26, 126], [0, 134], [26, 126]] }[plan];
    return seen;
  }
  // The star that the amulet shoots after a combo.
  const shootStar = (game, sound) => { const { me } = game; game.shots.push({ mine: true, look: 'star', x: me.x + 16 * me.face, y: FLOOR - me.up - 38, vx: 430 * me.face, power: .9, done: new Set() }); sound('coin', 5); };
  function drawStar(shot, x) { const way = Math.sign(shot.vx); star(x, shot.y, 7); for (let i = 1; i < 6; i++) box(i % 2 ? '#ffffff' : '#ffce5a', x - way * i * 7 - 1, shot.y - 1 + i % 3, 4 - i / 2, 2); }
  return { roster, built, move, returned, stepMarks, drawMarks, drawArrow, look, shootStar, drawStar, star };
})();
