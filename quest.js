// Crown Quest: a map of stages, a real-time side-scrolling brawler, and gear that lasts.
// loot.js holds the numbers, fighters.js draws the people, and game.js runs the chess board for the chest.
const Quest = (() => {
  const node = id => document.getElementById(id), dialog = node('brawl'), view = node('brawl-view'), map = node('quest-map');
  const { box, disc, text, boom, debris, spark, slash, shadow, stamp, poses, mix, clamp, part, foreground, dojo, red, ice, W, H, FLOOR } = Fighters.kit;
  const { items, tiers, stages, skills } = Loot;
  const green = { top: '#eaffdf', bottom: '#5fd86a', edge: '#0f4a2a' }, small = { edge: '#140d1a', dark: '#140d1a' };
  let hero = Loot.load(progress.quest), game = null, frameId = 0, last = 0, mapFrame = 0, walk = { x: 0, y: 0 };
  const keep = () => { progress.quest = hero; save(); };
  const make = (tag, props = {}, ...children) => { const made = Object.assign(document.createElement(tag), props); made.append(...children); return made; };

  // --- Input: one state fed by touch, keys and controllers. Presses are remembered for a moment. ---
  const input = { dir: 0, hit: false, want: {} };
  const ask = what => { input.want[what] = .16; };
  const keysDown = new Set(), signActs = { L: 'left', R: 'right', U: 'jump', S: 'hit', T: 'skill0', O: 'skill1', X: 'skill2' }, spare = { ' ': 'jump', 1: 'skill0', 2: 'skill1', 3: 'skill2' };
  const actFor = key => { const sign = Controls.sign(key); return sign ? signActs[sign] : spare[key.toLowerCase()]; }, keyName = act => Controls.name(Controls.keys()[Object.keys(signActs).find(sign => signActs[sign] === act)]);
  let stick = 0, touchHit = false, padWas = {};
  function readInput() {
    let dir = (keysDown.has('right') ? 1 : 0) - (keysDown.has('left') ? 1 : 0) || stick, hold = keysDown.has('hit') || touchHit;
    const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
    if (pad) {
      const down = i => pad.buttons[i]?.pressed;
      dir ||= Math.abs(pad.axes[0]) > .35 ? Math.sign(pad.axes[0]) : (down(15) ? 1 : 0) - (down(14) ? 1 : 0); hold ||= Boolean(down(2));
      for (const [i, what] of [[0, 'jump'], [2, 'hit'], [3, 'skill0'], [1, 'skill1'], [5, 'skill2']]) { if (down(i) && !padWas[i]) ask(what); padWas[i] = down(i); }
    }
    if (!game.auto) { input.dir = dir; input.hit = hold; }
  }
  function letGo() { keysDown.clear(); stick = 0; touchHit = false; input.dir = 0; input.hit = false; input.want = {}; node('stick').style.setProperty('--lean', 0); }

  const label = () => dialog.querySelectorAll('[data-act]').forEach(button => { button.querySelector('kbd').textContent = keyName(button.dataset.act); });
  node('keys').addEventListener('close', label);

  // --- A stage ---
  function start(index) {
    const stage = stages[index], stats = Loot.stats(hero), powers = Loot.powers(hero), { worn } = hero;
    Object.assign(input, { want: {} });
    game = {
      stage, index, stats, phase: 'intro', time: 0, clock: 0, stop: 0, shake: 0, cam: 0, wave: 0, locked: false, paused: false, foes: [], shots: [], drops: [], fx: [], words: [], hits: 0, hitAt: -9, xp: 0, kills: 0, go: -9, auto: false,
      crates: stage.crates.map(([x, up]) => ({ x, up })), skills: ['leap', items[worn.card1]?.skill, items[worn.card2]?.skill], blade: items[worn.weapon]?.blade,
      me: { x: 50, up: 0, vy: 0, face: 1, act: '', t: 0, chain: 0, rest: 0, inv: 0, shield: 0, wait: [0, 0, 0], hp: stats.health, max: stats.health, air: 0, double: powers.includes('jump'), revive: powers.includes('revive'), step: 0 }
    };
    const help = node('brawl-help');
    help.hidden = Boolean(hero.stars.alley);
    help.textContent = matchMedia('(hover: hover) and (pointer: fine)').matches ? keyName('left') + ' and ' + keyName('right') + ' move, ' + keyName('jump') + ' jumps. ' + keyName('hit') + ' hits, ' + keyName('skill0') + ' is your L-Leap.' : 'Slide left or right to move. HIT to fight, JUMP to dodge.';
    label();
    game.skills.forEach((skill, i) => {
      const button = node('brawl').querySelector(`[data-act=skill${i}]`);
      button.disabled = !skill; button.setAttribute('aria-label', skill ? skills[skill].name : 'Empty skill slot');
      button.querySelector('b').textContent = skill ? { leap: 'LEAP', fork: 'FORK', charge: 'CHARGE', wall: 'WALL' }[skill] : '—';
    });
    letGo();
    node('brawl-pause').hidden = true;
    if (!dialog.open) dialog.showModal();
    dialog.focus();
    Sound.setTune(stage.kind === 'boss' ? 'void' : 'dojo'); Sound.setHeat(.4); Sound.play('versus');
    last = performance.now(); cancelAnimationFrame(frameId); frameId = requestAnimationFrame(frame);
  }
  const edge = () => innerHeight > innerWidth ? 40 : 0;
  const limits = () => [game.cam + edge() + 10, game.cam + W - edge() - 10];
  const say = (line, x, y, look = {}, size = 1) => { game.words.push({ line, x, y, look, size, at: game.clock }); if (game.words.length > 24) game.words.shift(); };
  const effect = (kind, x, y, more = {}) => { game.fx.push({ kind, x, y, at: game.clock, ...more }); if (game.fx.length > 40) game.fx.shift(); };

  function spawn(kind, x, late = 0) {
    const body = Loot.foe(kind, game.stage.level);
    game.foes.push({ ...body, kind, hp: body.health, max: body.health, x, up: 0, face: -1, mode: 'walk', t: -late, cool: .3 + Math.random() * .9, stun: 0, push: 0, white: -9, step: Math.random() * 4, spot: 22 + Math.random() * 14 });
  }
  function nextWave() {
    const wave = game.stage.waves[game.wave];
    if (!wave || game.locked || game.me.x < wave[0]) return;
    game.locked = true;
    const [low, high] = [game.cam + edge(), game.cam + W - edge()];
    if (wave[1] === 'R') { spawn('R', high - 40); Object.assign(game.foes[0], { mode: 'rest', cool: 1 }); return; }
    // Most come from ahead. Every third one sneaks in from behind.
    [...wave[1]].forEach((kind, i) => spawn(kind, i % 3 === 2 ? low - 24 : high + 24 + i * 16, i * .25));
  }

  // --- Hits ---
  function wound(foe, power, { push = 60, lift = 0, heavy = false } = {}) {
    const crit = Math.random() * 100 < game.stats.crit, open = foe.mode === 'dizzy' ? 1.5 : 1, damage = Math.round(Loot.hit(game.stats.attack, foe.defense, power * open * (crit ? 1.6 : 1)) * (.93 + Math.random() * .14)), way = Math.sign(foe.x - game.me.x) || game.me.face;
    foe.hp -= damage; foe.white = game.clock;
    game.hits = game.clock - game.hitAt < 1.6 ? game.hits + 1 : 1; game.hitAt = game.clock;
    game.stop = Math.max(game.stop, heavy || crit ? .1 : .045); game.shake = Math.max(game.shake, heavy ? 6 : 2);
    effect('spark', foe.x - way * 6, FLOOR - foe.up - 34, { size: heavy || crit ? 1.6 : 1 });
    say(String(damage) + (crit ? '!' : ''), foe.x, FLOOR - foe.up - 70, crit ? red : small, crit ? 2 : 1);
    Sound.play('jab', Math.min(6, game.hits));
    if (foe.hp <= 0) return fell(foe, way);
    // Bosses shrug off hits, and the elite knight only flinches at heavy ones.
    if (foe.kind === 'R' || foe.kind === 'n' && !heavy) return;
    Object.assign(foe, { mode: 'hurt', t: 0, stun: .3 + lift * .003, push: way * push, vy: lift });
  }
  function fell(foe, way) {
    Object.assign(foe, { gone: true, mode: 'gone', t: 0, push: way * (foe.kind === 'R' ? 0 : 130), vy: 190 });
    game.kills++; game.xp += foe.xp; game.shake = 7;
    say('+' + foe.xp + ' XP', foe.x, FLOOR - 88, green);
    if (foe.kind === 'R') {
      // The gate falls, and everyone it called gives up with it.
      game.stop = .35; Sound.play('smash', 2); Sound.play('cheer', 2);
      for (let i = 0; i < 7; i++) effect('boom', foe.x + (Math.random() - .5) * 60, FLOOR - 20 - Math.random() * 70, { size: 1 + Math.random(), late: i * .13 });
      for (const other of game.foes) if (!other.gone) { other.hp = 0; fell(other, Math.sign(other.x - foe.x) || 1); }
    } else { effect('boom', foe.x, FLOOR - 34 - foe.up, { size: .8, late: .32 }); Sound.play('smash', .5); if (Math.random() < .16) game.drops.push({ x: foe.x, at: game.clock + .4 }); }
  }
  // Everything near the hero: in front, or on both sides.
  function strike(reach, power, options = {}) {
    const { me } = game, near = (x, wide = 0) => { const far = (x - me.x) * me.face; return options.around ? Math.abs(far) < reach + wide : far > -16 && far < reach + wide; };
    let landed = 0;
    for (const foe of game.foes) if (!foe.gone && foe.t >= 0 && !options.done?.has(foe) && near(foe.x, foe.wide) && Math.abs(foe.up - me.up) < 52) { options.done?.add(foe); wound(foe, power, options); landed++; }
    for (const crate of game.crates) if (!crate.open && near(crate.x, 10) && Math.abs(crate.up - me.up) < 40) { crate.open = true; effect('wood', crate.x, FLOOR - crate.up - 10); Sound.play('castle'); game.drops.push({ x: crate.x, up: crate.up, at: game.clock }); }
    for (const shot of game.shots) if (shot.vx * me.face < 0 && near(shot.x, 8) && Math.abs(shot.y - (FLOOR - me.up - 32)) < 34) bounce(shot);
    return landed;
  }
  function bounce(shot) { shot.vx *= -1.8; shot.mine = true; effect('spark', shot.x, shot.y, { size: .8 }); say('RETURN!', shot.x, shot.y - 18, ice); Sound.play('combo', 2); }
  function ouch(damage, from) {
    const { me } = game;
    if (me.inv > 0 || me.act === 'leap' || me.act === 'charge' || game.phase !== 'play') return;
    if (me.shield > 0) { effect('spark', me.x + Math.sign(from - me.x) * 18, FLOOR - me.up - 34); Sound.play('land', 'r'); me.inv = .25; return; }
    const lost = Math.round(Loot.hit(damage, game.stats.defense) * (.92 + Math.random() * .16));
    me.hp = Math.max(0, me.hp - lost); me.inv = .95; Object.assign(me, { act: 'hurt', t: 0, push: Math.sign(me.x - from || 1) * 90 });
    game.stop = .07; game.shake = 6; game.hits = 0;
    say('-' + lost, me.x, FLOOR - me.up - 74, red, 2); effect('spark', me.x, FLOOR - me.up - 34); Sound.play('smash', .3); navigator.vibrate?.(35);
    if (me.hp > 0) return;
    if (me.revive) { me.revive = false; me.hp = Math.round(me.max / 2); me.inv = 2.5; say('COMEBACK!', me.x, FLOOR - 90, {}, 2); effect('boom', me.x, FLOOR - 30, { size: 1.4 }); Sound.play('rise'); for (const foe of game.foes) if (!foe.gone && foe.kind !== 'R') Object.assign(foe, { mode: 'hurt', t: 0, stun: .7, push: Math.sign(foe.x - me.x || 1) * 140, vy: 120 }); return; }
    Object.assign(me, { act: 'down', t: 0, vy: 130 }); game.phase = 'lost'; game.time = 0; Sound.play('lose');
  }

  // --- The hero ---
  const jabs = [{ long: .22, at: .07, reach: 42, power: 1, pose: 'punch', push: 40 }, { long: .24, at: .08, reach: 46, power: 1.1, pose: 'kick', push: 50 }, { long: .36, at: .11, reach: 46, power: 1.8, pose: 'upper', push: 130, lift: 170, heavy: true }];
  function begin(act, more = {}) { Object.assign(game.me, { act, t: 0, landed: false, done: new Set(), ...more }); }
  function useSkill(i) {
    const { me } = game, skill = game.skills[i];
    if (!skill || me.wait[i] > 0) return false;
    me.wait[i] = skills[skill].wait; me.inv = Math.max(me.inv, .3);
    if (skill === 'wall') { me.shield = 3; effect('ring', me.x, FLOOR - 30, { color: '#c58bff' }); Sound.play('castle'); return false; }
    begin(skill, { from: me.x, base: me.up, vy: 0 });
    Sound.play('windup'); return true;
  }
  function moveHero(dt) {
    const { me, stats } = game, wanted = what => input.want[what] > 0, [low, high] = limits(), run = 92 * stats.speed / 100;
    for (const what in input.want) input.want[what] -= dt;
    me.t += dt; me.inv -= dt; me.rest -= dt;
    me.wait = me.wait.map(left => Math.max(0, left - dt));
    if (me.shield > 0 && (me.shield -= dt) <= 0) { effect('ring', me.x, FLOOR - 30 - me.up, { color: '#c58bff' }); effect('boom', me.x, FLOOR - 30 - me.up, { size: 1.3 }); strike(62, 2.2, { around: true, heavy: true, push: 150, lift: 150 }); Sound.play('smash', 1); }
    const floor = Math.max(0, ...game.stage.decks.filter(([x, wide, up]) => Math.abs(me.x - x - wide / 2) < wide / 2 + 5 && me.up >= up - 2).map(([, , up]) => up)), grounded = me.up <= floor && me.vy <= 0;
    if (me.act === 'leap') {
      // Two up, one over, and down.
      const k = me.t;
      me.up = me.base + (k < .18 ? 74 * (k / .18) : 74); me.x = clamp(me.from + me.face * 62 * part(k, .18, .32), low, high);
      if (k > .32) { me.up = Math.max(0, me.base + 74 - 900 * (k - .32)); if (me.up <= floor) { me.up = floor; if (!me.landed) { me.landed = true; me.t = .5; effect('boom', me.x, FLOOR - me.up - 8, { size: 1.5 }); strike(54, 2.6, { around: true, heavy: true, push: 120, lift: 180 }); game.shake = 9; Sound.play('smash', 1.2); } } }
      if (me.landed && me.t > .66) me.act = '';
      return;
    }
    if (me.act === 'charge') { me.x = clamp(me.x + me.face * 420 * dt, low, high); strike(26, 2, { done: me.done, heavy: true, push: 110, lift: 120 }); if (me.t > .36) me.act = ''; return; }
    if (me.act === 'fork') { if (me.t > .1 && !me.landed) { me.landed = true; strike(66, 1.9, { around: true, heavy: true, push: 100, lift: 110 }); Sound.play('smash', .7); } if (me.t > .38) me.act = ''; }
    // Falling and landing.
    me.vy -= 620 * dt; me.up += me.vy * dt;
    if (me.vy <= 0 && me.up <= floor) { if (me.air > .15) Sound.play('land', 'n'); me.up = floor; me.vy = 0; me.air = 0; me.jumps = 0; } else me.air += dt;
    if (me.act === 'down') { me.x = clamp(me.x + (me.up > 0 ? (me.push || 0) * dt : 0), low, high); return; }
    if (me.act === 'hurt') { me.x = clamp(me.x + me.push * dt * (1 - me.t / .28), low, high); if (me.t > .28) me.act = ''; return; }
    if (game.phase !== 'play' && game.phase !== 'intro') return;
    const jab = me.act === 'jab' ? jabs[me.chain] : null;
    if (wanted('jump') && (grounded || me.air < .09 && !me.jumps || me.double && me.jumps < 2) && me.act !== 'fork') { me.vy = me.jumps ? 225 : 262; me.jumps = (me.jumps || (grounded ? 0 : 1)) + 1; me.act = ''; input.want.jump = 0; Sound.play('select'); if (me.jumps > 1) effect('ring', me.x, FLOOR - me.up, { color: '#ffffff' }); }
    if (!me.act || jab && me.t > jab.at + .04) for (let i = 0; i < 3; i++) if (wanted('skill' + i)) { input.want['skill' + i] = 0; aimHero(); if (useSkill(i)) return; }
    if (jab) {
      if (me.t > jab.at && !me.landed) { me.landed = true; strike(jab.reach + (game.blade ? 10 : 0), jab.power, jab); }
      if (me.t > jab.long) { me.act = ''; me.rest = .3; }
    } else if (me.act === 'air') { if (me.t > .06 && me.t < .24) strike(44, 1.3, { done: me.done, push: 70 }); if (me.t > .3 || grounded) me.act = ''; }
    if (!me.act && (input.hit || wanted('hit'))) {
      input.want.hit = 0; aimHero();
      if (!grounded) begin('air'); else { const chain = me.rest > 0 ? (me.chain + 1) % 3 : 0; begin('jab', { chain }); }
    }
    const pace = me.act === 'jab' ? .3 : me.act === 'fork' ? 0 : 1;
    if (input.dir) { if (!me.act) me.face = input.dir; me.x += input.dir * run * pace * dt; me.step += dt * 11 * stats.speed / 100; }
    me.x = clamp(me.x, low, Math.min(high, game.stage.length - 10));
  }
  // With no direction held, a blow turns toward the closest enemy.
  function aimHero() { const { me } = game; if (input.dir) { me.face = input.dir; return; } const near = game.foes.filter(foe => !foe.gone && Math.abs(foe.x - me.x) < 80).sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0]; if (near) me.face = Math.sign(near.x - me.x) || me.face; }

  // --- Enemies ---
  const busy = () => game.foes.filter(foe => !foe.gone && ['warn', 'swing', 'leap'].includes(foe.mode)).length;
  function moveFoe(foe, dt) {
    const { me } = game, [low, high] = limits();
    foe.t += dt; foe.cool -= dt;
    if (foe.t < 0) return;
    if (foe.gone) { foe.vy -= 620 * dt; foe.up = Math.max(0, foe.up + foe.vy * dt); foe.x += foe.push * dt; return; }
    if (foe.kind === 'R') return moveBoss(foe, dt, low, high);
    const gap = me.x - foe.x, far = Math.abs(gap), set = (mode, more = {}) => Object.assign(foe, { mode, t: 0, landed: false, ...more });
    if (foe.mode === 'hurt') { foe.vy = (foe.vy || 0) - 620 * dt; foe.up = Math.max(0, foe.up + foe.vy * dt); foe.x = clamp(foe.x + foe.push * dt * Math.max(0, 1 - foe.t / foe.stun), low, high); if (foe.t > foe.stun && !foe.up) set('walk', { cool: Math.max(foe.cool, .25), vy: 0 }); return; }
    if (foe.mode === 'rest') { if (foe.t > foe.pause) set('walk'); return; }
    if (foe.mode === 'walk') {
      foe.face = Math.sign(gap) || foe.face;
      const want = foe.kind === 'g' ? 112 : foe.kind === 'b' || foe.kind === 'n' ? 74 : foe.spot, way = far > want + 6 ? 1 : far < want - 14 ? -.7 : 0;
      if (way) { foe.x += foe.face * way * foe.speed * dt; foe.step += dt * 9; } else foe.step = 0;
      // Friends keep some room between them.
      for (const other of game.foes) if (other !== foe && !other.gone && Math.abs(other.x - foe.x) < 15) foe.x += (Math.sign(foe.x - other.x) || 1) * 26 * dt;
      if (way >= 0 || foe.x > low && foe.x < high) foe.moving = Boolean(way);
      const inside = foe.x > low + 2 && foe.x < high - 2, range = foe.kind === 'g' ? 190 : foe.kind === 'p' ? 40 : 120;
      if (!inside && way < 0) foe.x = clamp(foe.x, low, high);
      if (foe.cool <= 0 && far < range && inside && busy() < (game.stage.level > 1 ? 3 : 2) && game.phase === 'play') { set('warn'); Sound.play('tick'); }
      return;
    }
    if (foe.mode === 'warn') {
      if (foe.t < (foe.kind === 'p' ? .42 : .55)) return;
      if (foe.kind === 'g') { game.shots.push({ x: foe.x + foe.face * 22, y: FLOOR - 33, vx: foe.face * 118, damage: foe.attack }); Sound.play('land', 'p'); set('rest', { pause: .5, cool: 1.7 }); }
      else if (foe.kind === 'p') set('swing');
      else set('leap', { from: foe.x, to: clamp(me.x + (Math.random() - .5) * 14, low, high) });
      return;
    }
    if (foe.mode === 'swing') { if (foe.t < .1) foe.x += foe.face * 90 * dt; if (foe.t > .09 && !foe.landed) { foe.landed = true; if ((me.x - foe.x) * foe.face > -8 && far < 42 && me.up < 34) ouch(foe.attack, foe.x); } if (foe.t > .26) set('rest', { pause: .45, cool: 1 + Math.random() * .8 }); return; }
    if (foe.mode === 'leap') {
      const k = Math.min(1, foe.t / .56);
      foe.x = mix(foe.from, foe.to, k); foe.up = Math.sin(k * Math.PI) * 78;
      if (k > .8 && !foe.landed && Math.abs(me.x - foe.x) < 28 && Math.abs(me.up - foe.up) < 36) { foe.landed = true; ouch(foe.attack, foe.from); }
      if (k === 1) { foe.up = 0; effect('dust', foe.x, FLOOR); Sound.play('land', foe.letter); set('rest', { pause: foe.kind === 'n' ? .6 : .85, cool: .9 + Math.random() }); }
    }
  }
  // The Gatekeeper moves like a rook: straight across, or straight down.
  function moveBoss(foe, dt, low, high) {
    const { me } = game, angry = foe.hp < foe.max / 2, set = (mode, more = {}) => Object.assign(foe, { mode, t: 0, landed: false, ...more }), wall = [low + 18, high - 18];
    if (angry && !foe.angry) { foe.angry = true; say('ENOUGH!', foe.x, 44, red, 2); game.shake = 8; Sound.play('versus'); spawn('p', low - 24); spawn('g', high + 24, .3); set('roar'); return; }
    if (foe.mode === 'roar') { if (foe.t > .9) set('rest', { cool: .4 }); return; }
    if (foe.mode === 'dizzy') { if (foe.t > (angry ? 1 : 1.35)) set('rest', { cool: .35 }); return; }
    if (foe.mode === 'rest') {
      foe.face = Math.sign(me.x - foe.x) || foe.face;
      if (foe.cool > 0 || game.phase !== 'play') return;
      foe.plan = ((foe.plan ?? -1) + 1) % 3;
      set(['brace', 'crouch', 'throw'][foe.plan]); Sound.play(foe.plan < 2 ? 'windup' : 'tick');
    } else if (foe.mode === 'brace') { if (foe.t > (angry ? .5 : .7)) { set('charge'); Sound.play('castle'); } }
    else if (foe.mode === 'charge') {
      foe.x += foe.face * (angry ? 300 : 245) * dt; game.shake = Math.max(game.shake, 2);
      if (Math.abs(me.x - foe.x) < 32 && me.up < 36) ouch(foe.attack * 1.25, foe.x);
      if (foe.x <= wall[0] || foe.x >= wall[1]) { foe.x = clamp(foe.x, ...wall); set('dizzy'); effect('boom', foe.x + foe.face * 18, FLOOR - 40, { size: .9 }); game.shake = 9; Sound.play('smash', 1); say('NOW!', foe.x, 40, green, 2); }
    } else if (foe.mode === 'crouch') { if (foe.t > .4) foe.up += 620 * dt; if (foe.t > .8) set('above', { up: 260 }); }
    else if (foe.mode === 'above') { const lock = angry ? .75 : .95; if (foe.t < lock) foe.x += clamp(me.x - foe.x, -1, 1) * 190 * dt; if (foe.t > lock + .3) { foe.up = Math.max(0, foe.up - 1100 * dt); if (!foe.up) {
      if (Math.abs(me.x - foe.x) < 36) ouch(foe.attack * 1.4, foe.x);
      for (const way of [1, -1]) game.shots.push({ wave: true, x: foe.x + way * 24, y: FLOOR - 6, vx: way * 150, damage: foe.attack * .8 });
      effect('boom', foe.x, FLOOR - 8, { size: 1.5 }); game.shake = 11; Sound.play('smash', 1.6); set('dizzy');
    } } }
    else if (foe.mode === 'throw') { const count = angry ? 3 : 2; if (foe.t > .45 + (foe.thrown || 0) * .42) { foe.thrown = (foe.thrown || 0) + 1; game.shots.push({ brick: true, x: foe.x + foe.face * 26, y: FLOOR - 34, vx: foe.face * 125, damage: foe.attack * .8 }); Sound.play('land', 'r'); } if ((foe.thrown || 0) >= count) { foe.thrown = 0; set('rest', { cool: angry ? .5 : .9 }); } }
  }

  // --- One step of the world ---
  function step(dt) {
    game.shake = Math.max(0, game.shake - dt * 26);
    if (game.stop > 0) { game.stop -= dt; return; }
    game.time += dt; game.clock += dt;
    const { me, stage } = game;
    if (game.phase === 'intro' && game.time > 1.3) { game.phase = 'play'; game.time = 0; }
    moveHero(dt);
    for (const foe of [...game.foes]) moveFoe(foe, dt);
    game.foes = game.foes.filter(foe => !foe.gone || foe.t < (foe.kind === 'R' ? 1.4 : .75));
    for (const shot of game.shots) {
      shot.x += shot.vx * dt;
      if (shot.mine) { const foe = game.foes.find(other => !other.gone && other.t >= 0 && Math.abs(other.x - shot.x) < other.wide + 6 && other.up < 40); if (foe) { shot.spent = true; wound(foe, 1.6, { push: 90, heavy: true }); } }
      else if (Math.abs(shot.x - me.x) < 11 && (shot.wave ? me.up < 12 : Math.abs(FLOOR - me.up - 32 - shot.y) < 26)) { if (me.shield > 0 && !shot.wave) bounce(shot); else if (me.inv <= 0 && !['leap', 'charge'].includes(me.act)) { shot.spent = true; ouch(shot.damage, shot.x - shot.vx); } }
      if (shot.x < game.cam - 30 || shot.x > game.cam + W + 30) shot.spent = true;
    }
    game.shots = game.shots.filter(shot => !shot.spent);
    for (const drop of game.drops) if (game.clock > drop.at + .25 && Math.abs(drop.x - me.x) < 18 && Math.abs((drop.up || 0) - me.up) < 40 && game.phase === 'play') { drop.spent = true; const gain = Math.min(me.max - me.hp, Math.round(me.max * .22)); me.hp += gain; say('+' + gain, me.x, FLOOR - me.up - 74, green, 2); Sound.play('unlock'); }
    game.drops = game.drops.filter(drop => !drop.spent);
    // The camera leads the hero, and stops while a wave is on.
    if (!game.locked) { const goal = clamp(me.x - 130, -edge(), stage.length - W + edge()); game.cam = stage.length <= W ? 0 : Math.max(game.cam, mix(game.cam, goal, Math.min(1, dt * 5))); }
    if (game.phase === 'play') {
      nextWave();
      if (game.locked && game.foes.every(foe => foe.gone)) {
        game.locked = false; game.wave++; game.go = game.clock;
        if (game.wave >= stage.waves.length) { game.phase = 'won'; game.time = 0; Object.assign(me, { act: '', inv: 9 }); game.shots = []; Sound.play('win'); }
      }
    }
    if (game.phase === 'won' && game.time > (game.stage.kind === 'boss' ? 4.4 : 2.3) || game.phase === 'lost' && game.time > 1.7) finish(game.phase === 'won');
  }

  // --- Drawing ---
  // Poses move in steps, like hand-drawn frames, so every finished frame can be reused.
  function between(from, to, k, steps = 4) { const n = Math.round(clamp(k) * steps); return [from + to + n, poses[from].map((v, i) => mix(v, poses[to][i], n / steps))]; }
  const running = pace => { const k = pace % 2, n = k < 1 ? k : 2 - k; return between('run1', 'run2', n); };
  function drawScenery() {
    const { cam, stage } = game, slide = ((cam * .5) % W + W) % W;
    const back = dojo();
    g().drawImage(back, 0, 0, W, 118, Math.round(-slide), 0, W, 118); g().drawImage(back, 0, 0, W, 118, Math.round(W - slide), 0, W, 118);
    for (let i = 0; i < 62; i += 2) box(['#4a2a2c', '#5b3532', '#6b4038', '#7a4a3e'][Math.min(3, i >> 4)], 0, 118 + i, W, 2);
    // Floorboards slide faster near the camera, which gives the flat stage depth.
    for (let k = Math.floor(cam / 44) - 5; k < (cam + W) / 44 + 5; k++) for (let y = 0; y < 62; y += 2) box('#3a1f24', 160 + (k * 44 - cam - 160) * (.6 + y * .0125), 118 + y, 1, 2);
    box('#ffb45e', 0, 117, W, 1);
    for (let k = Math.floor(cam * .8 / 120); k < cam * .8 / 120 + 4; k++) { const x = k * 120 + 40 - cam * .8, swing = Math.sin(game.clock * 1.6 + k) * 2; box('#2a1419', x + 7, 0, 1, 26); disc('#c3382c', x + 7 + swing, 34, 9); disc('#ff7a4a', x + 6 + swing, 33, 6); box('#ffe45e', x + 4 + swing, 25, 7, 2); box('#ffe45e', x + 4 + swing, 42, 7, 2); }
    if (stage.kind === 'boss') { box('#1b0f1e', 104, 20, 112, 98); box('#5e1c1c', 110, 26, 100, 92); box('#8c2a24', 114, 30, 44, 88); box('#8c2a24', 162, 30, 44, 88); for (const x of [118, 166]) for (let y = 38; y < 112; y += 16) for (let i = 0; i < 4; i++) box('#ffce5a', x + i * 10, y, 3, 3); box('#ffce5a', 150, 70, 5, 12); box('#ffce5a', 165, 70, 5, 12); box('#c3382c', 94, 12, 132, 9); box('#5e1c1c', 94, 20, 132, 3); }
    for (const [x, wide, up] of stage.decks) { const left = x - cam; for (const leg of [6, wide - 10]) box('#3a2118', left + leg, FLOOR - up + 4, 4, up); box('#140d1a', left - 1, FLOOR - up - 1, wide + 2, 8); box('#9c6b3f', left, FLOOR - up, wide, 6); box('#d9a86a', left, FLOOR - up, wide, 2); }
    for (const crate of game.crates) if (!crate.open) { const x = crate.x - cam - 10, y = FLOOR - crate.up - 18; box('#140d1a', x - 1, y - 1, 22, 21); box('#7a4e2c', x, y, 20, 19); box('#b07a45', x, y, 20, 3); box('#b07a45', x, y + 15, 20, 3); box('#5b3a22', x + 8, y + 3, 4, 12); box('#ff5f6d', x + 7, y + 6, 6, 6); }
    for (const drop of game.drops) if (game.clock > drop.at) { const x = drop.x - cam, y = FLOOR - (drop.up || 0) - 12 - Math.abs(Math.sin(game.clock * 4)) * 4; for (const [color, grow] of [['#140d1a', 1], ['#ff5f6d', 0]]) { disc(color, x - 3, y, 4 + grow); disc(color, x + 3, y, 4 + grow); for (let i = 0; i < 8; i++) box(color, x - 7 + i - grow, y + 1 + i, 15 - i * 2 + grow * 2, 1 + grow); } box('#fff', x - 5, y - 2, 2, 2); }
  }
  const g = () => Fighters.kit.canvas();
  function drawFoe(foe) {
    if (foe.t < 0) return;
    const x = foe.x - game.cam, white = game.clock - foe.white < .06 && !progress.settings.calm ? 1 : 0, scale = foe.kind === 'R' ? 1.35 : foe.kind === 'n' ? 1.12 : 1, look = { face: foe.face, scale, white, mood: 'mad' };
    let frame;
    if (foe.gone) { if (foe.kind === 'R') { if (foe.t < 1.1) stamp(foe.letter, 'shock', poses.shock, x + Math.sin(foe.t * 60) * 2, 0, { ...look, mood: 'hurt', white: Math.floor(foe.t * 12) % 2 && !progress.settings.calm ? 1 : 0 }); return; } if (foe.t < .34) stamp(foe.letter, 'fall', poses.fall, x, foe.up, { ...look, face: -Math.sign(foe.push || 1), mood: 'shock', spin: -Math.round(foe.t * 12) * .7 }); return; }
    if (foe.up < 200) shadow(x, foe.kind === 'R' ? 32 : 18);
    if (foe.mode === 'above') { const ready = foe.t / 1.25; shadow(x, 20 + 26 * Math.min(1, ready)); if (foe.t % .2 < .1) text('!', x, 44, 3, red); }
    if (foe.mode === 'walk') frame = foe.kind === 'R' || !foe.moving ? between('idle', 'brace', Math.sin(game.clock * 5) * .5 + .5) : running(foe.step);
    else if (foe.mode === 'hurt' || foe.mode === 'dizzy') { frame = ['hurt', poses.hurt]; look.mood = 'hurt'; }
    else if (foe.mode === 'warn' || foe.mode === 'brace') frame = foe.kind === 'g' ? ['aim', poses.aim] : between('idle', 'brace', foe.t * 6);
    else if (foe.mode === 'swing') frame = foe.t < .2 ? between('brace', 'punch', foe.t / .08) : between('punch', 'idle', (foe.t - .2) * 12);
    else if (foe.mode === 'leap') frame = foe.t < .28 ? between('upper', 'flip', foe.t * 5) : ['dive', poses.dive];
    else if (foe.mode === 'charge') frame = ['dash', poses.dash];
    else if (foe.mode === 'crouch' || foe.mode === 'above' || foe.mode === 'roar') frame = ['upper', poses.upper];
    else if (foe.mode === 'throw') frame = between('upper', 'punch', (foe.t % .42) * 6);
    else frame = between('idle', 'brace', Math.sin(game.clock * 5 + foe.spot) * .5 + .5);
    if (foe.up < 190) stamp(foe.letter, ...frame, x, foe.up, { ...look, gun: foe.kind === 'g' });
    const over = FLOOR - foe.up - (foe.kind === 'R' ? 128 : 78);
    if (['warn', 'brace'].includes(foe.mode)) text('!', x, over - 2, 2, red);
    if (foe.mode === 'dizzy') for (let i = 0; i < 3; i++) { const a = game.clock * 6 + i * 2.1; box('#ffe45e', x + Math.cos(a) * 20, over + 12 + Math.sin(a) * 5, 4, 4); }
    if (foe.kind !== 'R' && foe.hp < foe.max) { box('#140d1a', x - 13, over + 8, 26, 4); box('#ff5f6d', x - 12, over + 9, 24 * clamp(foe.hp / foe.max), 2); }
  }
  function drawHero() {
    const { me, clock } = game, x = me.x - game.cam, look = { face: me.face, mood: me.act === 'hurt' || me.act === 'down' ? 'hurt' : game.phase === 'won' ? 'happy' : 'mad', blade: game.blade };
    let frame;
    if (me.act !== 'down') shadow(x, 18 - me.up * .08);
    if (me.act === 'down') { frame = ['fall', poses.fall]; }
    else if (game.phase === 'won' && !me.up) frame = between('idle', 'win', game.time * 5);
    else if (me.act === 'jab') { const jab = jabs[me.chain]; frame = me.t < jab.at + .09 ? between('brace', jab.pose, me.t / jab.at) : between(jab.pose, 'idle', (me.t - jab.at - .09) / .1); }
    else if (me.act === 'air') frame = ['kick', poses.kick];
    else if (me.act === 'leap') frame = me.landed ? between('dive', 'idle', (me.t - .5) * 7) : me.t < .3 ? ['upper', poses.upper] : ['dive', poses.dive];
    else if (me.act === 'charge') frame = ['dash', poses.dash];
    else if (me.act === 'fork') frame = me.t < .26 ? between('brace', 'punch', me.t * 11) : between('punch', 'idle', (me.t - .26) * 9);
    else if (me.act === 'hurt') frame = ['hurt', poses.hurt];
    else if (me.up > 1 || me.vy > 0) frame = me.vy > 0 ? between('upper', 'flip', 1 - me.vy / 262) : between('flip', 'idle', -me.vy / 240);
    else if (input.dir) frame = running(me.step);
    else frame = between('idle', 'brace', Math.sin(clock * 4) * .5 + .5);
    if (me.act === 'leap' || me.act === 'charge') for (let i = 3; i > 0; i--) stamp('N', ...frame, x - me.face * i * (me.act === 'charge' ? 15 : 3), me.up + (me.act === 'leap' ? -i * 9 * (me.t < .2 ? 1 : -1) : 0), { ...look, ghost: ['#ffe45e', '#ff8a3c', '#c42f45'][i - 1] });
    if (me.inv > 0 && me.inv < 5 && me.act !== 'hurt' && Math.floor(clock * 14) % 2 && !['leap', 'charge'].includes(me.act)) { /* Blinks while safe. */ } else stamp('N', ...frame, x, me.up, look);
    const y = FLOOR - me.up - 36;
    if (me.act === 'jab' && me.t > jabs[me.chain].at - .03 && me.t < jabs[me.chain].at + .13) slash(part(me.t, jabs[me.chain].at - .03, jabs[me.chain].at + .13), x + me.face * 28, y, me.chain === 2 ? 74 : 52, [.35, -.5, -1.2][me.chain] * me.face, game.blade ? game.blade[2] : '#fff', me.chain === 2 ? 7 : 4);
    if (me.act === 'fork') for (const way of [1, -1]) for (const dy of [-9, 0, 9]) slash(part(me.t, .06, .3), x + way * 40, y + dy, 66, way * dy * .02, dy ? '#ffe45e' : '#fff', 5);
    if (me.shield > 0) { const r = 34 + Math.sin(clock * 9) * 2; for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283 + clock; box(i % 3 ? '#c58bff' : '#fff', x + Math.cos(a) * r - 1, y + Math.sin(a) * r * 1.1 - 1, 3, 3); } }
  }
  function drawEffects() {
    const { cam, clock } = game;
    for (const shot of game.shots) {
      const x = shot.x - cam, way = Math.sign(shot.vx);
      if (shot.wave) { for (let i = 0; i < 4; i++) box(['#fff', '#ffe45e', '#ff9d2e', '#8a5a4c'][i], x - way * i * 5 - 2, FLOOR + 3 - (14 - i * 3), 5, 14 - i * 3); }
      else if (shot.brick) { box('#140d1a', x - 9, shot.y - 7, 18, 14); box(shot.mine ? '#ffe45e' : '#b8542f', x - 8, shot.y - 6, 16, 12); box('#e08a5a', x - 8, shot.y - 6, 16, 3); }
      else { disc('#140d1a', x, shot.y, 5); disc(shot.mine ? '#7de8ff' : '#ffce5a', x, shot.y, 4); box('#fff', x - 1, shot.y - 2, 2, 2); box(shot.mine ? '#7de8ff' : '#ff9d2e', x - way * 11, shot.y - 1, 7, 2); }
    }
    for (const fx of game.fx) {
      const x = fx.x - cam, at = fx.at + (fx.late || 0), age = clock - at;
      if (fx.kind === 'spark') spark(clock, at, x, fx.y, fx.size || 1);
      else if (fx.kind === 'boom') { boom(clock, at, x, fx.y, fx.size); debris(clock, at, x, fx.y, 16, ['#ffe45e', '#ff9d2e', '#8a5a4c'], { speed: 130, life: .8, size: 4 }); }
      else if (fx.kind === 'wood') debris(clock, at, x, fx.y, 20, ['#7a4e2c', '#b07a45', '#5b3a22'], { speed: 120, life: .8, size: 5 });
      else if (fx.kind === 'dust') debris(clock, at, x, fx.y, 9, ['#8a7a88', '#c9b9cc'], { speed: 60, life: .4, size: 3 });
      else if (fx.kind === 'ring' && age >= 0 && age < .35) for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, r = 8 + age * 170; box(fx.color, x + Math.cos(a) * r, fx.y + Math.sin(a) * r * .6, 3, 3); }
    }
    for (const word of game.words) { const age = clock - word.at; if (age < .8) text(word.line, clamp(word.x - cam, edge() + 16, W - edge() - 16), word.y - 20 * (1 - (1 - Math.min(1, age * 2.4)) ** 2), word.size, word.look); }
    game.fx = game.fx.filter(fx => clock - fx.at - (fx.late || 0) < 1.3);
    game.words = game.words.filter(word => clock - word.at < .8);
  }
  function drawHud() {
    const { me, stage, phase, time, clock } = game, left = edge() + 6, boss = game.foes.find(foe => foe.kind === 'R');
    box('#fff', left, 7, 92, 11); box('#140d1a', left + 1, 8, 90, 9); const full = 88 * me.hp / me.max; box(me.hp < me.max * .3 && clock % .4 < .2 ? '#ffffff' : me.hp < me.max * .3 ? '#ff5f6d' : '#6ee79a', left + 2, 9, full, 7); box('#eaffdf', left + 2, 10, full, 1);
    text('LV ' + hero.level, left, 26, 1, {}, 0);
    if (boss) { const w = W - edge() * 2 - 140, x = left + 100; box('#fff', x, 7, w, 11); box('#140d1a', x + 1, 8, w - 2, 9); box('#a3202f', x + 2, 9, w - 4, 7); box('#ffb52e', x + 2, 9, (w - 4) * clamp(boss.hp / boss.max), 7); text('GATEKEEPER', x + w, 26, 1, red, 1); }
    if (game.hits > 1 && clock - game.hitAt < 1.1) text(game.hits + ' HITS!', left, 42, 2, {}, 0);
    if (phase === 'intro') { if (time < .95) { text(stage.name.toUpperCase(), 160, 66, stage.name.length > 12 ? 2 : 3, stage.kind === 'boss' ? red : {}); text('WORLD 1', 160, 48, 1, ice); } else text('FIGHT!', 160, 72, 4); }
    if (phase === 'play' && !game.locked && game.wave < stage.waves.length && clock - game.go > .3 && clock % .7 < .45) { const x = W - edge() - 26; text('GO', x - 12, 60, 2, green); for (let i = 0; i < 9; i++) box('#5fd86a', x + 6 + i, 60 - 9 + i, 2, 18 - i * 2); }
    if (phase === 'won') text(stage.kind === 'boss' ? 'WORLD CLEAR!' : 'STAGE CLEAR!', 160, 66, edge() ? 2 : 3, green);
    if (phase === 'lost' && time > .4) text('K.O.', 160, 66, 5, red);
  }
  function draw() {
    Fighters.paint(view, edge(), game.clock, progress.settings.calm, () => {
      drawScenery();
      game.foes.filter(foe => foe.gone).forEach(drawFoe); game.foes.filter(foe => !foe.gone).forEach(drawFoe);
      // The family comes to celebrate when the boss falls.
      if (game.phase === 'won' && game.stage.kind === 'boss') Fighters.kit.guests(1.5 + game.time * 1.4, true, [0, 1, 2, 3]);
      drawHero(); drawEffects(); foreground(game.clock, game.phase === 'won'); drawHud();
      return game.shake;
    });
    game.skills.forEach((skill, i) => { const button = dialog.querySelector(`[data-act=skill${i}]`), left = skill ? game.me.wait[i] / skills[skill].wait : 0, seen = Math.ceil(left * 40) / 40; if (button.seen !== seen) { button.seen = seen; button.style.setProperty('--wait', seen * 100 + '%'); button.classList.toggle('waiting', seen > 0); } });
    node('brawl-help').hidden ||= game.wave > 0;
  }
  let owed = 0;
  function frame(now) {
    if (!game) return;
    frameId = requestAnimationFrame(frame);
    const seconds = Math.min(.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (game.paused) return;
    readInput();
    // Fixed steps, so the fight plays the same on every screen.
    owed += seconds;
    while (owed >= 1 / 90 && game) { owed -= 1 / 90; step(1 / 90); }
    if (game) draw();
  }
  function pauseStage(on = !game?.paused) {
    if (!game || game.phase === 'won' || game.phase === 'lost') return;
    game.paused = on; letGo(); node('brawl-pause').hidden = !on;
    if (on) node('brawl-resume').focus(); else { last = performance.now(); dialog.focus(); }
  }
  function quit() { game = null; cancelAnimationFrame(frameId); letGo(); if (dialog.open) dialog.close(); }

  // --- After a stage ---
  function finish(won) {
    const { stage, index, me, xp, clock } = game, first = won && !hero.stars[stage.id], total = xp + (won ? stage.xp : 0);
    let item = '';
    if (won) {
      const stars = 1 + (me.hp >= me.max / 2 ? 1 : 0) + (clock <= stage.par ? 1 : 0);
      item = first && stage.first ? stage.first : Loot.roll(hero, stage.kind === 'boss');
      hero.stars[stage.id] = Math.max(stars, hero.stars[stage.id] || 0); game.earned = stars;
      if (first && index + 1 < stages.length) hero.at = index + 1;
    }
    const stars = game.earned || 0;
    quit(); settle({ stage, index, won, first, stars, total, item });
  }
  function settle({ stage, index, won, first, stars = 0, total, item }) {
    const ups = Loot.learn(hero, total), found = item ? Loot.take(hero, item) : null;
    keep(); open();
    const box = node('reward');
    node('reward-title').textContent = won ? stage.kind === 'chest' ? 'The chest is open!' : stage.kind === 'boss' ? 'World 1 complete!' : stage.name + ' cleared!' : 'Knocked out';
    node('reward-stars').textContent = won && stars ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
    node('reward-stars').hidden = !stars;
    node('reward-xp').textContent = '+' + total + ' XP' + (ups ? '. Level up! You are now level ' + hero.level + '.' : '. ' + (Loot.need(hero.level) - hero.xp) + ' more for level ' + (hero.level + 1) + '.');
    node('reward-item').replaceChildren(...(found ? [card(item)] : []));
    node('reward-note').textContent = found ? found.spare !== undefined ? 'Already at its best, so you got 40 more XP.' : found.fresh ? found.worn ? 'New! Equipped for you.' : 'New! Put it on in Gear.' : 'Another copy. It is now level ' + found.level + ', 10% stronger.' : won ? 'No item this time. Repeats drop one about half the time.' : 'You keep the XP. ' + (stage.kind === 'boss' ? 'Watch for the red ! and jump. Hit hard when it is dizzy.' : 'Jump when you see a red ! over an enemy.');
    node('reward-again').hidden = stage.kind === 'chest'; node('reward-again').firstChild.textContent = won ? 'Play again' : 'Try again';
    node('reward-again').onclick = () => { box.close(); start(index); };
    if (!box.open) box.showModal();
    Sound.play(found ? 'unlock' : won ? 'rise' : 'boo');
    (won ? node('reward-map') : node('reward-again')).focus();
  }
  // game.js calls this when the chest puzzle is solved.
  function chestOpened() {
    const index = stages.findIndex(stage => stage.kind === 'chest'), stage = stages[index], first = !hero.stars[stage.id];
    hero.stars[stage.id] = 3;
    if (first) { hero.at = index + 1; settle({ stage, index, won: true, first, total: stage.xp, item: stage.first }); } else { keep(); open(); }
  }

  // --- Item cards ---
  const hues = { o: '#140d1a', w: '#ffffff', s: '#aeb8cc', g: '#ffce5a', b: '#7a4e2c', k: '#d9a86a', r: '#ff4b5f', c: '#7de8ff', u: '#4a78ff', v: '#5fd86a', p: '#a45cff' };
  function itemIcon(id, hidden) {
    const canvas = make('canvas', { width: 12, height: 12 }), c = canvas.getContext('2d');
    items[id].art.split('|').forEach((row, y) => [...row].forEach((dot, x) => { if (dot === '.') return; c.fillStyle = hidden ? '#2b1f38' : hues[dot]; c.fillRect(x, y, 1, 1); }));
    return canvas;
  }
  const statNames = { attack: 'Attack', defense: 'Defense', health: 'Health', speed: 'Speed', crit: 'Critical', luck: 'Luck' };
  const percent = { speed: '%', crit: '%', luck: '%' };
  const effects = (id, level = 1) => Object.entries(Loot.boosted(id, level)).map(([stat, value]) => '+' + value + (percent[stat] || '') + ' ' + statNames[stat]).join(', ');
  function card(id, tag = 'div') {
    const item = items[id], level = hero.own[id] || 0, made = make(tag, { className: 'loot' + (level ? '' : ' unknown') });
    made.style.setProperty('--tier', tiers[item.tier].color);
    made.append(itemIcon(id, !level), make('b', { textContent: level ? item.name + (level > 1 ? ' +' + (level - 1) : '') : '???' }), make('em', { textContent: tiers[item.tier].name }), make('small', { textContent: level ? [effects(id, level), item.about].filter(Boolean).join('. ') : 'Not found yet' }));
    return made;
  }

  // --- Gear ---
  function openGear() {
    const stats = Loot.stats(hero), worn = Object.values(hero.worn), found = Object.keys(hero.own).length;
    node('gear-count').textContent = 'Level ' + hero.level + ' knight. ' + found + ' of ' + Object.keys(items).length + ' items found.';
    node('gear-stats').replaceChildren(...Object.entries(statNames).map(([stat, name]) => make('div', {}, make('dt', { textContent: name }), make('dd', { textContent: stats[stat] + (percent[stat] || '') }))));
    node('gear-xp').style.width = hero.xp / Loot.need(hero.level) * 100 + '%';
    node('gear-items').replaceChildren(...Object.entries(Loot.slots).flatMap(([slot, name]) => [make('h3', { textContent: name + (slot === 'card' ? ' (carry two)' : '') }), make('div', { className: 'loots' }, ...Object.keys(items).filter(id => items[id].slot === slot).map(id => {
      const button = card(id, 'button'), on = worn.includes(id);
      button.disabled = !hero.own[id]; button.dataset.item = id; button.setAttribute('aria-pressed', on);
      button.append(make('i', { textContent: on ? 'ON' : hero.own[id] ? 'Equip' : '' }));
      button.addEventListener('click', () => { Loot.wear(hero, id); keep(); const at = node('gear').scrollTop; openGear(); node('gear').scrollTop = at; node('gear').querySelector(`[data-item=${id}]`).focus({ preventScroll: true }); });
      return button;
    }))]));
    if (document.body.dataset.screen !== 'gear') { show('gear'); node('gear').scrollTop = 0; }
  }

  // --- The map ---
  function select(index) {
    const stage = stages[index], open = Loot.open(hero, index), stars = hero.stars[stage.id];
    if (open) { hero.at = index; progress.quest = hero; }
    node('stops').querySelectorAll('button').forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    node('stop-name').textContent = open ? stage.name : 'Locked';
    node('stop-about').textContent = open ? stage.about : 'Clear ' + stages[index - 1].name + ' first.';
    node('stop-note').textContent = !open ? '' : stage.kind === 'chest' ? stars ? 'Opened' : 'Prize: a skill card' : 'Enemies are level ' + stage.level + ', you are level ' + hero.level + (stars ? '. Best: ' + '★'.repeat(stars) + '☆'.repeat(3 - stars) : '');
    const go = node('stop-go'); go.disabled = !open; go.firstChild.textContent = !open ? 'Locked' : stage.kind === 'chest' ? stars ? 'Solve it again' : 'Solve the lock' : stage.kind === 'boss' ? 'Fight the boss' : 'Fight!';
    go.onclick = () => { if (stage.kind === 'chest') startTrial('chest'); else start(index); };
  }
  function open() {
    node('quest-level').textContent = 'Level ' + hero.level + ' · ' + Object.values(hero.stars).reduce((sum, n) => sum + n, 0) + ' of ' + stages.length * 3 + ' stars · ' + Object.keys(hero.own).length + ' of ' + Object.keys(items).length + ' items';
    node('stops').replaceChildren(...stages.map((stage, i) => {
      const button = make('button', { type: 'button', className: stage.kind + (Loot.open(hero, i) ? hero.stars[stage.id] ? ' done' : ' new' : ' shut'), textContent: Loot.open(hero, i) ? stage.kind === 'boss' ? '♜' : stage.kind === 'chest' ? '?' : String(stages.slice(0, i + 1).filter(other => other.kind === 'fight').length) : '✕' });
      button.style.left = stage.at[0] / 320 * 100 + '%'; button.style.top = stage.at[1] / 200 * 100 + '%';
      button.setAttribute('aria-label', Loot.open(hero, i) ? stage.name : 'Locked stage');
      button.addEventListener('click', () => select(i));
      return button;
    }));
    setArena('dojo'); Sound.setTune('title'); Sound.setHeat(0); show('quest'); select(hero.at);
    if (!walk.x) walk = { x: stages[hero.at].at[0], y: stages[hero.at].at[1] };
    cancelAnimationFrame(mapFrame); mapFrame = requestAnimationFrame(drawMap);
  }
  let land = null;
  function paintLand(c) {
    const fill = (color, x, y, w, h) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }, ball = (color, x, y, r) => disc(color, x, y, r, c);
    ['#1b1440', '#2c1d57', '#4a2a6b', '#7a3b74', '#b5566f', '#e88a63'].forEach((color, i) => fill(color, 0, i * 13, 320, 14));
    for (let i = 0; i < 46; i++) fill('#fff6d8', grain(i, 1, 2) * 320, grain(i, 2, 2) * 46, 1, 1);
    ball('#ffe9b0', 56, 26, 14); ball('#fff8dd', 53, 23, 10);
    for (let x = 0; x < 320; x++) { const far = 60 - Math.abs((x + 40) % 130 - 65) * .55 + grain(x >> 2, 1, 1) * 3; fill('#4c2f63', x, far, 1, 90); if (far < 40) fill('#f4e3ee', x, far, 1, Math.max(0, 40 - far) * .6); }
    for (let x = 0; x < 320; x++) { fill('#2f5a4a', x, 82 + Math.sin(x * .03) * 6, 1, 120); fill('#3f7a55', x, 98 + Math.sin(x * .022 + 2) * 7, 1, 120); fill('#4f9560', x, 130 + Math.sin(x * .03 + 1) * 8, 1, 90); }
    // A river runs under the lantern bridge.
    for (let y = 92; y < 200; y++) { const x = 126 + Math.sin(y * .06) * 9; fill('#2f63a8', x, y, 15, 1); fill('#6db7ff', x + 3 + y % 5, y, 5, 1); }
    // The road, then its paving.
    const road = stages.map(stage => stage.at);
    for (const [color, wide] of [['#3a2a22', 7], ['#c79a62', 5], ['#e6c48a', 2]]) for (let i = 0; i < road.length - 1; i++) for (let k = 0; k <= 1; k += .02) ball(color, mix(road[i][0], road[i + 1][0], k), mix(road[i][1], road[i + 1][1], k) + Math.sin(k * Math.PI) * 5 + 3, wide);
    for (const [x, y] of [[126, 143]]) { for (let i = 0; i < 26; i++) { const up = Math.sin(i / 25 * Math.PI) * 5; fill('#8c2a24', x - 5 + i, y - up, 1, 7); fill('#ff7a4a', x - 5 + i, y - up - 5, 1, 1); if (i % 6 === 0) fill('#8c2a24', x - 5 + i, y - up - 5, 2, 6); } }
    const tree = (x, y, size, colors) => { fill('#4a2a22', x - 1, y, 3, size); [[0, 0, 1], [-.7, .35, .75], [.7, .35, .75]].forEach(([dx, dy, r]) => { ball(colors[0], x + dx * size, y - size * .4 + dy * size, size * r); ball(colors[1], x + dx * size - 1, y - size * .55 + dy * size, size * r * .65); }); };
    for (let i = 0; i < 26; i++) { const x = grain(i, 5, 1) * 320, y = 108 + grain(i, 6, 1) * 86; if (road.every(([rx, ry]) => Math.hypot(rx - x, ry - y) > 27) && road.slice(1).every(([rx, ry], n) => Math.hypot((rx + road[n][0]) / 2 - x, (ry + road[n][1]) / 2 - y) > 21) && Math.abs(x - 130) > 20 && x < 306) tree(x, y, 6 + grain(i, 7, 1) * 3, i % 3 ? ['#24513a', '#3f8a55'] : ['#b5477a', '#ff9cc4']); }
    // Small houses in the alley, and the dojo gate at the end.
    for (const [x, y] of [[12, 128], [62, 176], [14, 186]]) { fill('#241a33', x - 1, y - 1, 24, 15); fill('#8a5a44', x, y, 22, 13); fill('#ffd76a', x + 4, y + 4, 4, 4); fill('#ffd76a', x + 13, y + 4, 4, 4); for (let i = 0; i < 7; i++) fill(i ? '#a3382f' : '#5e1c1c', x - 3 + i, y - 1 - i, 28 - i * 2, 1); }
    for (let floor = 0; floor < 3; floor++) { const w = 58 - floor * 14, x = 277 - w / 2, y = 52 - floor * 19; fill('#241018', x + 5, y, w - 10, 14); fill('#7a2a24', x + 6, y, w - 12, 14); for (let i = 0; i < 3 - (floor > 1); i++) fill('#ffd76a', x + 11 + i * 13, y + 4, 5, 6); for (let i = 0; i < 6; i++) fill(i < 2 ? '#160b24' : '#3b2350', x - 4 + i * 2, y - i, w + 8 - i * 4, 1); fill('#ffb45e', x - 4, y + 1, w + 8, 1); }
  }
  function drawMap(now) {
    if (document.body.dataset.screen !== 'quest') return;
    mapFrame = requestAnimationFrame(drawMap);
    if (document.querySelector('dialog[open]')) return;
    if (!land) { land = make('canvas', { width: 320, height: 200 }); paintLand(land.getContext('2d')); }
    const c = map.getContext('2d'), t = progress.settings.calm ? 0 : now / 1000, [x, y] = stages[hero.at].at, far = Math.hypot(x - walk.x, y - walk.y);
    c.imageSmoothingEnabled = false; c.drawImage(land, 0, 0);
    for (let i = 0; i < 4; i++) { const cx = (i * 97 + t * (4 + i)) % 380 - 40; c.globalAlpha = .28; for (const [dx, r] of [[0, 7], [9, 10], [20, 7]]) disc('#fff', cx + dx, 20 + i * 13, r, c); c.globalAlpha = 1; }
    for (let i = 0; i < 14; i++) { c.fillStyle = i % 3 ? '#ff9cc4' : '#ffe45e'; c.fillRect(Math.round((grain(i, 1, 9) * 340 + t * (7 + i % 5)) % 330), Math.round((grain(i, 2, 9) * 200 + t * (9 + i % 4)) % 200), 2, 1 + i % 2); }
    // The hero hops along the road.
    if (far > 1) { const pace = Math.min(1, 2.4 / far); walk.x += (x - walk.x) * pace; walk.y += (y - walk.y) * pace; } else walk = { x, y };
    const hop = far > 1 ? Math.abs(Math.sin(now / 70)) * 5 : Math.abs(Math.sin(t * 3)) * 2, mark = Fighters.kit.icon('N');
    c.globalAlpha = .4; disc('#000', walk.x, walk.y - 16, 7, c); c.globalAlpha = 1; c.drawImage(mark, Math.round(walk.x) - 13, Math.round(walk.y - 46 - hop), 26, 33);
  }

  // --- Wiring ---
  const pad = node('stick');
  const lean = event => { const area = pad.getBoundingClientRect(), way = event.clientX - area.x - area.width / 2; stick = Math.abs(way) < 7 ? 0 : Math.sign(way); pad.style.setProperty('--lean', stick); };
  pad.addEventListener('pointerdown', event => { event.preventDefault(); pad.setPointerCapture(event.pointerId); lean(event); });
  pad.addEventListener('pointermove', event => { if (event.buttons) lean(event); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, () => { stick = 0; pad.style.setProperty('--lean', 0); });
  dialog.querySelectorAll('[data-act]').forEach(button => {
    const act = button.dataset.act;
    button.addEventListener('pointerdown', event => { event.preventDefault(); ask(act); if (act === 'hit') touchHit = true; });
    if (act === 'hit') for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, () => { touchHit = false; });
    // Screen readers and switch controls send a click without a pointer. The menu click sound stays out of fights.
    button.addEventListener('click', event => { event.stopPropagation(); if (!event.detail) ask(act); });
  });
  dialog.addEventListener('contextmenu', event => event.preventDefault());
  dialog.addEventListener('keydown', event => {
    if (event.key.toLowerCase() === 'p') { event.preventDefault(); if (!event.repeat) pauseStage(); return; }
    const act = actFor(event.key);
    if (!act || !game || game.paused) return;
    event.preventDefault();
    if (event.repeat) return;
    keysDown.add(act); if (act !== 'left' && act !== 'right') ask(act);
  });
  dialog.addEventListener('keyup', event => keysDown.delete(actFor(event.key)));
  dialog.addEventListener('cancel', event => { event.preventDefault(); pauseStage(); });
  node('brawl-stop').addEventListener('click', () => pauseStage(true));
  node('brawl-resume').addEventListener('click', () => pauseStage(false));
  node('brawl-leave').addEventListener('click', () => { quit(); open(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && game) pauseStage(true); });
  addEventListener('blur', () => { if (game) letGo(); });
  node('reward-map').addEventListener('click', () => node('reward').close());
  node('reward-gear').addEventListener('click', () => { node('reward').close(); openGear(); });
  node('go-gear').addEventListener('click', openGear);
  node('gear-back').addEventListener('click', open);
  // step lets the benchmark play whole stages faster than real time.
  return { open, chestOpened, start, step, input, get hero() { return hero; }, get game() { return game; }, reload() { hero = Loot.load(progress.quest); } };
})();
