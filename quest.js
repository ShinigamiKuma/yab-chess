// Crown Quest: a map of stages, a real-time side-scrolling brawler, and gear that lasts.
// loot.js holds the numbers, fighters.js draws the people, and game.js runs the chess board for the chest.
const Quest = (() => {
  const node = id => document.getElementById(id), pad = node('stick'), dialog = node('brawl'), view = node('brawl-view'), map = node('quest-map');
  const { box, disc, text, boom, debris, spark, slash, shadow, stamp, poses, mix, clamp, part, foreground, dojo, red, ice, W, H, FLOOR } = Fighters.kit;
  const { items, tiers, stages, skills } = Loot;
  const green = { top: '#eaffdf', bottom: '#5fd86a', edge: '#0f4a2a' }, small = { edge: '#140d1a', dark: '#140d1a' };
  let hero = Loot.load(progress.quest), game = null, frameId = 0, last = 0, mapFrame = 0, walk = { x: 0, y: 0 };
  const keep = () => { progress.quest = hero; save(); };
  const make = (tag, props = {}, ...children) => { const made = Object.assign(document.createElement(tag), props); made.append(...children); return made; };

  // --- Input: one state fed by touch, keys and controllers. Presses are remembered for a moment. ---
  const input = { dir: 0, hit: false, jump: false, want: {} };
  const ask = what => { input.want[what] = !game || !fluid() ? .16 : what === 'hit' ? .26 : .16; };
  // The eight signs from controls.js, and what each one does. In the room, down and the four buttons spell combos.
  const keysDown = new Set(), signActs = { L: 'left', R: 'right', U: 'jump', D: 'roll', S: 'hit', T: 'skill0', O: 'skill1', X: 'skill2' }, actSigns = { left: 'L', right: 'R', jump: 'U', down: 'D', hit: 'S', skill0: 'T', skill1: 'O', skill2: 'X' };
  const spare = { ' ': 'jump', shift: 'roll', 1: 'skill0', 2: 'skill1', 3: 'skill2' }, spareFluid = { ' ': 'jump', shift: 'roll', q: 'quick', e: 'block', 1: 'quick', 2: 'block' };
  const actFor = key => { const sign = Controls.sign(key); if (sign) return sign === 'D' && fluid() ? 'down' : signActs[sign]; const extra = Controls.extraAct(key.toLowerCase()); if (extra && (fluid() || !['block', 'quick'].includes(extra))) return extra; return (fluid() ? spareFluid : spare)[key.toLowerCase()]; };
  const keyName = act => act === 'ult' || act === 'block' ? Controls.sign('e') ? '2' : 'E' : act === 'quick' ? Controls.sign('q') ? '1' : 'Q' : act === 'roll' && game && fluid() ? 'Shift' : Controls.name(Controls.keys()[Object.keys(signActs).find(sign => signActs[sign] === act)]);
  let stick = 0, lean4 = '', touchHit = false, touchJump = false, touchBlock = false, padWas = {};
  // Every press goes through here, from keys, touch and controllers.
  function pressAct(act) {
    if (!game || game.paused || !act) return;
    const sign = actSigns[act];
    if (game.reel) { nextShow(); return; }
    if (game.final) { if (sign) finalPress(sign); else if (act === 'ult' || act === 'block') skipFinal(); return; }
    if (!fluid()) { if (act !== 'block' && act !== 'left' && act !== 'right' && act !== 'down' && act !== 'quick') ask(act); return; }
    if (sign) return note(sign);
    if (act === 'ult') { if (game.chance) startFinal(); else { Sound.play('nope'); if (learned('final')) game.title = { line: 'LINK TWO COMBOS', at: game.clock }; } } else if (act === 'quick') quickCombo(); else ask(act);
  }
  // Writes a press into the log, and looks for a combo when it was a button.
  function note(sign) {
    const { log, clock } = game, k = sign === 'L' || sign === 'R' ? 'F' : sign, was = log[log.length - 1];
    if (k === 'D' && was?.k === 'D' && clock - was.at < .28) { log.length = 0; ask('roll'); return; }
    // Holding a side while tapping down counts as down, then side.
    if (Combos.isButton(k) && was?.k === 'D' && input.dir && clock - was.at < Combos.GAP) log.push({ k: 'F', at: clock, way: input.dir });
    const way = sign === 'L' ? -1 : sign === 'R' ? 1 : 0;
    if (way) Object.assign(game.me, { aim: way, aimAt: clock });
    // The same side twice, quickly, is a run for as long as that side is held.
    if (way && was?.k === 'F' && was.way === way && clock - was.at < .32) { if (clock < (game.me.tired ?? -9)) Sound.play('nope'); else Object.assign(game.me, { dash: way, dashGap: 0 }); }
    log.push({ k, at: clock, way }); if (log.length > 12) log.shift();
    if (k === 'U') ask('jump');
    if (!Combos.isButton(k)) return;
    const found = Combos.find(log, Combos.known(game.me.piece, level()));
    // The side that was tapped counts, even when it is already let go.
    if (found) { const way = found.keys.includes('F') ? log.findLast(press => press.k === 'F').way : 0; log.length = 0; input.want.hit = 0; input.combo = { id: found.id, left: .5, quick: false, way }; } else { ask('hit'); input.button = k; }
  }
  // The quick card does one combo for you. It is weaker, needs a rest, and never opens the finish.
  function quickCombo() {
    const { me, clock } = game, id = progress.room.picks[me.piece];
    if (!progress.room.card || clock < me.quickAt || level() < Combos.byId[id].level) { Sound.play('nope'); return; }
    me.quickAt = clock + QUICK; input.combo = { id, left: .5, quick: true };
  }
  const QUICK = 2.5;
  function readInput() {
    let dir = (keysDown.has('right') ? 1 : 0) - (keysDown.has('left') ? 1 : 0) || stick, hold = keysDown.has('hit') || touchHit, rise = keysDown.has('jump') || touchJump, low = keysDown.has('down') || lean4 === 'down', block = keysDown.has('block') || touchBlock;
    const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
    if (pad) {
      const down = i => pad.buttons[i]?.pressed, side = Math.abs(pad.axes[0]) > .35 ? Math.sign(pad.axes[0]) : (down(15) ? 1 : 0) - (down(14) ? 1 : 0), tall = Math.abs(pad.axes[1]) > .5 ? Math.sign(pad.axes[1]) : (down(13) ? 1 : 0) - (down(12) ? 1 : 0);
      dir ||= side; hold ||= Boolean(down(2));
      if (fluid()) {
        rise ||= tall < 0; low ||= tall > 0; block ||= Boolean(down(5));
        for (const [name, on] of [['right', side > 0], ['left', side < 0], ['jump', tall < 0], ['down', tall > 0], ['hit', down(2)], ['skill0', down(3)], ['skill1', down(1)], ['skill2', down(0)], ['block', down(5)], ['quick', down(6)], ['roll', down(4) || down(7)]]) { if (on && !padWas[name]) { Controls.use('pad'); pressAct(name); } padWas[name] = on; }
      } else { rise ||= Boolean(down(0)); for (const [i, what] of [[0, 'jump'], [2, 'hit'], [3, 'skill0'], [1, 'skill1'], [5, 'skill2'], [4, 'roll'], [7, 'roll']]) { if (down(i) && !padWas[i]) ask(what); padWas[i] = down(i); } }
    }
    if (!game.auto) { input.dir = dir; input.hit = hold; input.jump = rise; input.low = low; input.block = block; }
  }
  function letGo() { keysDown.clear(); stick = 0; lean4 = ''; touchHit = touchJump = touchBlock = false; input.dir = 0; input.hit = input.jump = input.low = input.block = false; input.want = {}; input.combo = null; input.button = 'S'; if (game) game.log.length = 0; pad.style.setProperty('--lean', 0); pad.style.setProperty('--dip', 0); }

  const label = () => dialog.querySelectorAll('[data-act]').forEach(button => { button.querySelector('kbd').textContent = keyName(button.dataset.act); });
  node('keys').addEventListener('close', () => { label(); if (game) { dress(); dialog.dispatchEvent(new Event('repaint')); } });

  // --- A stage ---
  const fluid = () => Boolean(game) && !progress.room.old;
  // The room tries any level. In the story your own level counts, with a head start, so the finish is ready for the first boss.
  const AHEAD = 3, level = () => !game || game.stage.room ? progress.room.level : Math.min(Combos.top, hero.level + AHEAD);
  // What the hero has learned. The room lets you try any level.
  const learned = id => fluid() && level() >= Combos.levels[id];
  const waitOf = skill => skills[skill].wait;
  // The symbol for a touch screen and the key for a keyboard. A side is an arrow, or both side keys.
  function sign4(k) { const keys = Controls.keys(); return k === 'F' ? `<svg class="sign sym R" viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12 8 5V9.5H16V5L23 12 16 19V14.5H8V19z"/></svg><span class="cap side"><b>${[keys.L, keys.R].map(key => Controls.name(key).replace(/[<&]/g, '')).join('/')}</b></span>` : `<svg class="sign sym ${k}" viewBox="0 0 24 24" aria-hidden="true"><path d="${Fight.signs[k][1]}"/></svg>${Controls.cap(keys[k], k)}${Combos.isButton(k) ? `<em class="${k}">${{ S: 'Punch', T: 'Hard', O: 'Kick', X: 'Low' }[k]}</em>` : ''}`; }
  const spoken = keys => [...keys].map(k => ({ F: 'side', U: 'jump', D: 'down', S: 'punch', T: 'hard punch', O: 'kick', X: 'low kick' })[k]).join(', ');
  function dress() {
    if (!game) return;
    if (game.reel && game.reel.home !== progress.room.piece) return stopReel();
    const { me } = game, moves = fluid(), piece = game.reel?.piece || progress.room.piece;
    if (game.stage.room || moves) {
      if (me.piece !== piece) { me.piece = piece; if (game.phase === 'play') { effect('boom', me.x, FLOOR - me.up - 30, { size: .7 }); Sound.play('voice', [me.piece, 1]); } if (!game.reel) settleMoves(); }
      if (game.stage.room) game.skills = ['leap', 'charge', 'fork']; me.double = level() >= Combos.levels.double || Loot.powers(hero).includes('jump');
      me.letter = moves ? me.piece.toUpperCase() : 'N';
    }
    dialog.classList.toggle('spells', moves);
    game.skills.forEach((skill, i) => {
      const button = dialog.querySelector(`[data-act=skill${i}]`);
      button.disabled = !moves && !skill; button.setAttribute('aria-label', moves ? ['Hard punch', 'Kick', 'Low kick'][i] : skill ? skills[skill].name : 'Empty skill slot');
      button.querySelector('b').textContent = moves ? ['HARD', 'KICK', 'LOW'][i] : skill ? { leap: 'LEAP', fork: 'FORK', charge: 'CHARGE', wall: 'WALL' }[skill] : '—';
      if (moves) { button.seen = 0; button.style.setProperty('--wait', '0%'); button.classList.remove('waiting'); }
    });
    dialog.querySelector('[data-act=hit] b').textContent = moves ? 'PUNCH' : 'HIT';
    const last = dialog.querySelector('[data-act=ult]'), quick = dialog.querySelector('[data-act=quick]');
    last.querySelector('b').textContent = moves && !learned('final') ? 'LV ' + Combos.levels.final : 'FINISH'; last.disabled = !learned('final'); last.setAttribute('aria-label', learned('final') ? 'Finish' : 'Finish, learned at level ' + Combos.levels.final);
    quick.disabled = !moves || !progress.room.card; quick.setAttribute('aria-label', 'Quick card' + (moves ? ': ' + Combos.byId[progress.room.picks[me.piece]].name : ''));
    node('combo-tips').replaceChildren(...(moves ? Combos.known(me.piece, game.reel ? Combos.top : level()) : []).map(move => { const row = make('li', { innerHTML: [...move.keys].map(k => '<i>' + sign4(k) + '</i>').join('') }); row.prepend(make('b', { textContent: move.name })); row.keys = move.keys; row.setAttribute('aria-label', move.name + ': ' + spoken(move.keys)); return row; }));
    // On a touch screen each button carries the sign that the combos use.
    for (const [act, k] of [['hit', 'S'], ['skill0', 'T'], ['skill1', 'O'], ['skill2', 'X']]) { const button = dialog.querySelector(`[data-act=${act}]`); button.querySelector('.sym')?.remove(); if (moves) button.insertAdjacentHTML('afterbegin', `<svg class="sign sym ${k}" viewBox="0 0 24 24" aria-hidden="true"><path d="${Fight.signs[k][1]}"/></svg>`); }
    label();
    if ((game.stage.room || moves) && !game.reel) { const help = node('brawl-help'), line = helpLine(); if (help.textContent !== line) help.textContent = line; }
  }
  function helpLine() {
    const keys = document.body.dataset.input === 'keys', final = learned('final');
    if (!fluid()) return keys ? keyName('left') + ' and ' + keyName('right') + ' move, ' + keyName('jump') + ' jumps, ' + keyName('hit') + ' hits.' : 'Slide left or right to move. HIT to fight, JUMP to dodge.';
    if (keys) return 'Press the keys in order to do a combo, like the list shows.' + ' A/D means either side.'.replace('A/D', keyName('left') + '/' + keyName('right')) + (final ? ' Two different ones in a row open the finish!' : '') + ' Tap a side twice to run. Shift rolls. Hold ' + keyName('block') + ' to block.';
    return 'Press the buttons in order to do a combo, to either side.' + (final ? ' Link two for a FINISH!' : '') + (getComputedStyle(node('combo-tips')).display === 'none' ? game.stage.room ? ' Tap Fighter to see your combos.' : ' Pause to see your combos.' : '');
  }
  function start(index, stage = stages[index]) {
    const stats = Loot.stats(hero), powers = Loot.powers(hero), { worn } = hero;
    Object.assign(input, { want: {} });
    game = {
      stage, index, stats, phase: 'intro', time: 0, clock: 0, stop: 0, shake: 0, cam: 0, wave: 0, log: [], chance: null, final: null, locked: false, paused: false, foes: [], shots: [], drops: [], fx: [], words: [], hits: 0, hitAt: -9, xp: 0, kills: 0, go: -9, auto: false,
      crates: stage.crates.map(([x, up]) => ({ x, up })), skills: ['leap', items[worn.card1]?.skill, items[worn.card2]?.skill], blade: items[worn.weapon]?.blade,
      me: { x: 50, up: 0, vx: 0, vy: 0, jumps: 0, face: 1, act: '', t: 0, chain: 0, rest: 0, inv: 0, shield: 0, wait: [0, 0, 0], hp: stats.health, max: stats.health, air: 0, double: powers.includes('jump'), revive: powers.includes('revive'), step: 0, letter: 'N', piece: stage.room || !progress.room.old ? progress.room.piece : 'n', quickAt: 0 }
    };
    Object.assign(game, { coins: [], bags: [], found: [], bounties: [], purse: 0, best: 0, struck: false }); Fighters.setCoat(Shop.coats[progress.shop.coat]?.cloth);
    game.elements = Loot.elements(hero); game.armor = Loot.armor(hero); game.star = powers.includes('star'); dialog.classList.toggle('story', !stage.room);
    const help = node('brawl-help');
    help.hidden = Boolean(hero.stars.alley);
    help.textContent = matchMedia('(hover: hover) and (pointer: fine)').matches ? keyName('left') + ' and ' + keyName('right') + ' move, ' + keyName('jump') + ' jumps. ' + keyName('hit') + ' hits, ' + keyName('skill0') + ' is your L-Leap.' : 'Slide left or right to move. HIT to fight, JUMP to dodge.';
    if (stage.room) help.hidden = false; // helpLine() writes it.
    closeFinal();
    dress(); unpack();
    letGo();
    cover(false);
    if (!dialog.open) dialog.showModal();
    dialog.focus();
    Sound.setTune(stage.tune || 'march'); Sound.setHeat(.4); Sound.play('versus');
    last = performance.now(); cancelAnimationFrame(frameId); frameId = requestAnimationFrame(frame);
    if (!stage.room) dialog.dispatchEvent(new Event('repaint'));
    askTurn();
  }
  const edge = () => innerHeight > innerWidth ? 40 : 0;
  const limits = () => game.stage.room ? [12, game.stage.length - 12] : [game.cam + edge() + 10, game.cam + W - edge() - 10];
  const say = (line, x, y, look = {}, size = 1) => { game.words.push({ line, x, y, look, size, at: game.clock }); if (game.words.length > 24) game.words.shift(); };
  const effect = (kind, x, y, more = {}) => { game.fx.push({ kind, x, y, at: game.clock, ...more }); if (game.fx.length > 40) game.fx.shift(); };

  const tough = { p: 1.7, g: 1.5, b: 1.7, n: 1.7, d: 1, R: 2.1, S: 2.1 };
  // What a star sign boss may use from here.
  const tools = { get game() { return game; }, say, effect, ouch: (...all) => ouch(...all), sound: (...all) => Sound.play(...all), heat: value => Sound.setHeat(value), red, green };
  // How hard a story stage pushes with the new moves: health, damage and how quickly rivals attack.
  const press = () => fluid() && game.stage.press || [1, 1, 1];
  function spawn(kind, x, late = 0) {
    const body = Loot.foe(kind, game.stage.level);
    // The new moves hit faster and harder, so story rivals are tougher too.
    if (fluid() && !game.stage.room) { const [health, attack] = press(); body.health = Math.round(body.health * tough[kind] * health); body.attack *= attack; }
    game.foes.push({ ...body, kind, hp: body.health, max: body.health, x, up: 0, face: -1, mode: 'walk', t: -late, cool: .3 + Math.random() * .9, stun: 0, push: 0, white: -9, step: Math.random() * 4, spot: 22 + Math.random() * 14 });
  }
  function nextWave() {
    const wave = game.stage.waves[game.wave];
    if (!wave || game.locked || game.me.x < wave[0]) return;
    game.locked = true; Sound.setHeat(.4 + game.wave * .16);
    const [low, high] = [game.cam + edge(), game.cam + W - edge()];
    if (wave[1].length === 1 && Loot.foe(wave[1], 1).boss) { spawn(wave[1], high - 40); Object.assign(game.foes[0], { mode: 'rest', cool: 1 }); return; }
    // Most come from ahead. Every third one sneaks in from behind.
    [...wave[1]].forEach((kind, i) => spawn(kind, i % 3 === 2 ? low - 24 : high + 24 + i * 16, i * .25));
  }

  // --- Big hits: light bursts out of the blow, the background darkens, and dust kicks up. ---
  // Each piece has its own color, so you can always tell whose blow it was: [bright, dark].
  const auras = { p: ['#9be85f', '#2f8f3a'], n: ['#ff9a4d', '#c93a1e'], b: ['#c79bff', '#6a35c9'], r: ['#ffc48a', '#b35a24'], q: ['#ff8ad0', '#c22a80'], k: ['#ffe26a', '#d08a14'] };
  const aura = () => Shop.coats[progress.shop.coat]?.light || auras[game.me.piece] || auras.n, scatter = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
  function impact(x, y, way, size, colors = aura()) {
    if (game.clock - (game.impact?.at ?? -9) < .06) return;
    // The dark flash rests between hits, so fast combos never flicker.
    game.impact = { at: game.clock, dark: game.clock - (game.impact?.dark ?? -9) > .5 ? game.clock : game.impact.dark };
    effect('shard', x, y, { way, size, colors, seed: Math.floor(Math.random() * 999) });
  }
  // Wedges of light that widen outward, then thin into jagged cracks. They change 24 times a second, like drawn frames.
  function shards(age, x, y, { way, size, colors: [bright, dark], seed }) {
    const t = Math.floor(age * 24) / 24; if (age < 0 || t > .3) return;
    const lines = progress.settings.calm ? 2 : 4;
    for (let i = 0; i < lines; i++) {
      const a = [-.62, 2.75, -2.35, .3][i] + (scatter(seed, i) - .5) * .5, long = (70 + scatter(seed, i + 9) * 60) * size * Math.min(1, .55 + t * 9), dx = Math.cos(a) * way, dy = Math.sin(a), wide = 11 * size * (1 - t / .2);
      if (wide > 4) for (const [color, part] of [[dark, 1], [bright, .66], ['#ffffff', .3]]) for (let d = 8; d < long; d += 2) { const w = Math.max(1, wide * part * (.2 + .8 * d / long)); box(color, x + dx * d - w / 2, y + dy * d - w / 2, w, w); }
      else for (let d = 10, was = 0; d < long; d += 6) { const off = (scatter(seed + i, d + t * 99) - .5) * 9; for (let n = 0; n < 6; n += 1.5) { const side = mix(was, off, n / 6); box(n > 3 ? '#ffffff' : bright, x + dx * (d + n) - dy * side, y + dy * (d + n) + dx * side, 2, 2); } was = off; }
    }
  }
  // Drawn dust: round puffs that slide away along the floor.
  function puffs(age, x, y, way) {
    const k = Math.floor(age * 18) / 18 / .5; if (k < 0 || k >= 1) return;
    for (let i = 0; i < 6; i++) { const r = (3 + scatter(i, 4) * 5) * (k < .2 ? .6 + k * 2 : 1.25 * (1 - k)), px = x + way * (4 + i * 5 + k * (18 + i * 7)), py = y - 2 - scatter(i, 8) * 12 * k; if (r > 1) { disc('#6f5f70', px, py, r); disc('#cbbccb', px - 1, py - 1, r * .7); } }
  }
  // --- Elements: fire burns, ice slows and freezes, thunder jumps, wind throws. They also react with each other. ---
  const elements = { fire: { name: 'FIRE FISTS!', color: '#ff8a3c', dark: '#b8331f' }, ice: { name: 'FROST FISTS!', color: '#9be8ff', dark: '#2a66d8' }, thunder: { name: 'THUNDER FISTS!', color: '#ffe45e', dark: '#8a5cff' }, wind: { name: 'WIND FISTS!', color: '#b8ffd9', dark: '#2f9c7a' } };
  const THIRD = 3;
  // What this blow carries: a crate's element on every hit, or the gear's on every third.
  function carried() {
    const { me } = game; if (me.power) return [me.power, 1];
    if (!game.elements?.length) return null;
    me.beat = (me.beat || 0) + 1; return me.beat % THIRD ? null : [game.elements[me.beat / THIRD % game.elements.length], .6];
  }
  // Damage that comes from an element and not from the blow itself.
  function sting(foe, power, look = small, line = '') {
    if (foe.gone) return; const lost = Math.max(1, Math.round(Loot.hit(game.stats.attack, foe.defense, power * might())));
    foe.hp -= lost; foe.white = game.clock; say(line || String(lost), foe.x + 10, FLOOR - foe.up - (line ? 92 : 80), look, line ? 2 : 1);
    if (foe.hp > 0) return; if (game.chance?.foe === foe) foe.hp = 1; else fell(foe, Math.sign(foe.x - game.me.x) || 1);
  }
  const paint4 = name => ({ top: '#ffffff', bottom: elements[name].color, edge: '#140d1a' });
  function infuse(foe, name, strong) {
    if (foe.gone) return; const { clock } = game, big = foe.boss, y = FLOOR - foe.up - 36; Sound.play(name);
    if (name === 'fire') {
      effect('flame', foe.x, y);
      if (foe.chill > clock) { foe.chill = 0; foe.cold = 0; effect('boom', foe.x, y, { size: .7 }); deed('mix'); return sting(foe, 1.5 * strong, paint4('fire'), 'MELT!'); }
      foe.burn = { left: strong === 1 ? 5 : 3, next: clock + .45, power: .22 * strong };
    } else if (name === 'ice') {
      effect('frost', foe.x, y); foe.burn = null; foe.chill = clock + 2.6; foe.cold = (foe.cold || 0) + 1;
      if (foe.cold >= 2 && !big && foe.kind !== 'n') { foe.cold = 0; foe.iced = clock + 1.2; foe.hold = 1.2; deed('freeze'); say('FROZEN!', foe.x, FLOOR - foe.up - 92, paint4('ice'), 2); }
    } else if (name === 'thunder') {
      const near = game.foes.filter(other => other !== foe && !other.gone && other.t >= 0 && Math.abs(other.x - foe.x) < 150).slice(0, foe.chill > clock ? 4 : 2);
      for (const other of near) { effect('bolt', foe.x, y, { x2: other.x, y2: FLOOR - other.up - 36 }); sting(other, .7 * strong, paint4('thunder')); }
      if (!near.length) { effect('bolt', foe.x, y - 90, { x2: foe.x, y2: y }); sting(foe, .5 * strong, paint4('thunder')); }
    } else {
      effect('gust', foe.x, FLOOR - foe.up, { way: Math.sign(foe.x - game.me.x) || 1 });
      if (foe.burn) { deed('mix'); say('WILDFIRE!', foe.x, FLOOR - foe.up - 92, paint4('fire'), 2); for (const other of game.foes) if (!other.gone && other.t >= 0 && Math.abs(other.x - foe.x) < 110) { other.burn = { left: 5, next: clock + .3, power: .24 }; effect('flame', other.x, FLOOR - other.up - 36); } }
    }
  }
  // Burning and cold, once per step. Returns how fast time goes for this rival.
  function suffer(foe) {
    const { clock } = game;
    if (foe.burn && !foe.gone && foe.mode !== 'dizzy' && clock >= foe.burn.next) { const { power } = foe.burn; foe.burn.next = clock + .45; if (!--foe.burn.left) foe.burn = null; sting(foe, power, paint4('fire')); }
    return foe.chill > clock ? foe.boss ? .82 : .55 : 1;
  }
  const windy = () => game.me.power === 'wind' || game.elements?.includes('wind');
  // The armor answers whoever touches you.
  function answer(foe) { if (!fluid() || !foe || foe.gone || !game.armor) return; infuse(foe, game.armor, .6); if (game.armor === 'wind' && !foe.boss) Object.assign(foe, { mode: 'hurt', t: 0, stun: .5, push: Math.sign(foe.x - game.me.x || 1) * 190, vy: 120 }); }
  // One jagged flash between two points.
  function bolt(age, x, y, x2, y2, color) {
    if (age < 0 || age > .22) return; const frame = Math.floor(age * 24), far = Math.hypot(x2 - x, y2 - y) || 1, steps = Math.ceil(far / 9); let [px, py] = [x, y];
    for (let i = 1; i <= steps; i++) { const off = i === steps ? 0 : (scatter(i, frame + 3) - .5) * 18, qx = mix(x, x2, i / steps) - (y2 - y) / far * off, qy = mix(y, y2, i / steps) + (x2 - x) / far * off; for (let n = 0; n < 1; n += .2) { box(color, mix(px, qx, n) - 3, mix(py, qy, n) - 3, 6, 6); box('#ffffff', mix(px, qx, n) - 1, mix(py, qy, n) - 1, 3, 3); } [px, py] = [qx, qy]; }
  }
  function flames(t, x, y, size, count) { for (let i = 0; i < count; i++) { const k = (t * 1.7 + i / count) % 1, r = (1 - k) * 5 * size; box(k < .3 ? '#fff0a8' : k < .6 ? '#ff9d2e' : '#b8331f', x + Math.sin(i * 2.4 + Math.floor(t * 12)) * 9 * size - r / 2, y - k * 34 * size - r / 2, r, r); } }
  // A spiral of air, wide at the top.
  function gust(age, x, y, size, strength = 1) { const t = Math.floor(age * 24) / 24; for (let i = 0; i < 30 * strength; i++) { const k = i / 30, a = i * .55 - t * 16, r = (5 + k * 18) * size; box(i % 4 ? '#b8ffd9' : '#ffffff', x + Math.cos(a) * r, y - 2 - k * 62 * size + Math.sin(a) * r * .22, 3, 2); } }
  // Light, frost, sparks or air around the fighter, for whatever is worn or picked up.
  function drawAura() {
    const { me, clock } = game, x = me.x - game.cam, y = FLOOR - me.up; if (!fluid() || game.final || me.act === 'down') return;
    const worn = me.power ? [me.power] : game.elements || [], many = me.power ? 14 : 5, slow = progress.settings.calm ? .3 : 1;
    worn.forEach((name, n) => { for (let i = 0; i < many; i++) { const k = (clock * (.8 + n * .1) * slow + i / many) % 1, a = i * 2.4 + n + clock * slow * (name === 'wind' ? 7 : 1), r = name === 'wind' ? 14 + k * 10 : 15, size = me.power ? 3 : 2; box(i % 3 ? elements[name].color : '#ffffff', x + Math.cos(a) * r - 1, y - (name === 'ice' ? 1 - k : k) * 62, name === 'wind' ? size + 3 : size, name === 'thunder' ? size + 3 : size); } });
  }
  // --- Coins and gear that fall in World 1, and the bounties ---
  function deed(what) {
    if (game.reel || game.final?.demo) return;
    for (const done of Shop.count(Shop.refresh(progress.shop, hero), what)) { Coins.pay(done.coins); game.bounties.push(done); game.title = { line: 'BOUNTY! +' + done.coins, at: game.clock }; Sound.play('unlock'); }
  }
  // A rival bursts into coins. Luck sometimes adds one.
  function spill(x, up, value) {
    if (game.stage.room || !value) return; if (Math.random() * 100 < game.stats.luck) value++;
    const many = Math.min(10, value); for (let i = 0; i < many; i++) game.coins.push({ x, up: up + 24, vx: (Math.random() - .5) * 150, vy: 120 + Math.random() * 110, t: 0, value: Math.floor(value / many) + (i < value % many ? 1 : 0) });
  }
  function dropGear(x, up = 0) { game.bags.push({ x, up: up + 12, vy: 130, vx: 0, t: 0, id: Loot.find() }); }
  function gather(dt) {
    const { me } = game, all = game.phase === 'won', reach = windy() ? 95 : 52;
    for (const thing of [...game.coins, ...game.bags]) {
      thing.t += dt; const near = all || game.phase === 'play' && Math.abs(thing.x - me.x) < (thing.id ? 24 : reach) && Math.abs(thing.up - me.up) < 80;
      if (thing.t > .4 && near) {
        const k = Math.min(1, dt * (all ? 7 : 11)); thing.x = mix(thing.x, me.x, k); thing.up = mix(thing.up, me.up + 30, k);
        if (Math.abs(thing.x - me.x) < 13) { thing.spent = true; if (thing.id) { game.found.push(thing.id); say(items[thing.id].name.toUpperCase() + '!', me.x, FLOOR - me.up - 92, { top: '#ffffff', bottom: tiers[items[thing.id].tier].color, edge: '#140d1a' }, 1); Sound.play('rise'); } else { game.purse += thing.value; Sound.play('coin', game.purse); } }
      } else { thing.vy -= 620 * dt; thing.up += thing.vy * dt; thing.x = clamp(thing.x + thing.vx * dt, 8, game.stage.length - 8); if (thing.up < 0) { thing.up = 0; thing.vy = thing.vy < -60 ? -thing.vy * .45 : 0; thing.vx *= .5; } }
    }
    game.coins = game.coins.filter(coin => !coin.spent); game.bags = game.bags.filter(bag => !bag.spent);
  }
  function drawLoot() {
    const { cam, clock } = game;
    for (const { x, up, t } of game.coins) { const px = x - cam, y = FLOOR - up - 5, wide = Math.max(1, Math.round(Math.abs(Math.cos(clock * 7 + x)) * 4)); box('#140d1a', px - wide - 1, y - 5, wide * 2 + 2, 10); box('#ffce5a', px - wide, y - 4, wide * 2, 8); box('#fff3c4', px - wide, y - 4, 1, 8); if (Math.floor(clock * 5 + x) % 9 === 0 && t > .4) box('#ffffff', px + 2, y - 7, 2, 2); }
    for (const { x, up, id } of game.bags) { const px = Math.round(x - cam), y = FLOOR - up - 20 - Math.round(Math.abs(Math.sin(clock * 3)) * 4), { color } = tiers[items[id].tier]; for (let i = 0; i < 5; i++) { g().globalAlpha = .1; box(color, px - 11 + i * 2, y - 52, 22 - i * 4, FLOOR - up - y + 52); } g().globalAlpha = 1; g().drawImage(bagIcon(id), px - 9, y, 18, 18); }
  }
  const icons = {}, bagIcon = id => icons[id] ||= art(items[id].art);
  // What was packed in the shop. The jar and the wrap are used up now, the tea only when it is drunk.
  function unpack() {
    const { me, stage } = game, { bag, pack } = progress.shop; if (stage.room) return;
    if (pack.jar && bag.jar && fluid()) { bag.jar--; Object.assign(me, { load: supplies[3 + Math.floor(Math.random() * 4)], ammo: 12 }); say(me.load.name, 160, 104, {}, 1); }
    if (pack.wrap && bag.wrap) { bag.wrap--; me.wrap = 3; }
    game.tea = Boolean(pack.tea && bag.tea);
  }
  // What a cleared stage pays, line by line.
  function wages(first, fresh) {
    const { index, best, struck } = game, rows = [['Mission', first ? Coins.prices.stage(index) : Coins.prices.again(index)], ['Picked up', game.purse], ['New stars', fresh * Shop.pay.star], ['No hits taken', struck ? 0 : Shop.pay.clean(index)], [best + '-hit combo', Shop.pay.combo(best)]];
    return rows.filter(row => row[1]);
  }
  // --- Hits ---
  function wound(foe, power, { push = 60, lift = 0, heavy = false, thrown = false, skill = false, combo = '', quick = false } = {}) {
    const counter = fluid() && !foe.boss && foe.kind !== 'd' && ['warn', 'swing', 'leap'].includes(foe.mode), crit = Math.random() * 100 < game.stats.crit, open = foe.mode === 'dizzy' ? 1.5 : counter ? 1.3 : 1, damage = Math.round(Loot.hit(game.stats.attack, foe.defense, power * open * might() * (crit ? 1.6 : 1)) * (.93 + Math.random() * .14)), way = Math.sign(foe.x - game.me.x) || game.me.face, iced = foe.iced > game.clock, power4 = fluid() ? carried() : null;
    if (iced) { foe.iced = 0; foe.chill = 0; foe.hp -= damage * .5; deed('mix'); say('SHATTER!', foe.x, FLOOR - foe.up - 92, paint4('ice'), 2); effect('frost', foe.x, FLOOR - foe.up - 36, { size: 1.6 }); }
    if (power4?.[0] === 'wind') { push *= 1.6; lift += 60; }
    foe.hp -= damage; foe.white = game.clock;
    // A little secret: the twenty-fifth hit on the same dummy.
    if (foe.kind === 'd' && !game.reel && (foe.taken = (foe.taken || 0) + 1) % 25 === 0) { say('QUACK.', foe.x, FLOOR - 96, {}); Sound.play('quack'); }
    game.hits = game.clock - game.hitAt < 1.6 ? game.hits + 1 : 1; game.hitAt = game.clock; game.best = Math.max(game.best, game.hits);
    if (combo && game.me.last && game.tally !== game.me.last.at) { game.tally = game.me.last.at; deed('combo'); if (game.star) Zodiac.shootStar(game, tools.sound); }
    if (fluid()) {
      // Only the two fighters pause. The sparks, the numbers and everyone else keep moving.
      const { me } = game, pause = counter ? .12 : heavy ? .09 : crit ? .05 : .035;
      if (!foe.boss && (foe.kind !== 'n' || heavy)) foe.hold = pause;
      if (!thrown && game.clock - (me.heldAt ?? -9) > .12) { me.hold = pause; me.heldAt = game.clock; }
      game.kick = { at: game.clock, way, size: heavy || counter ? 3 : 1 };
      if (heavy || counter) { impact(foe.x - way * 4, FLOOR - foe.up - 36, way, counter ? 1.25 : .9); if (foe.up < 6) effect('puff', foe.x, FLOOR, { way }); }
      if (counter) { game.counterAt = game.clock; Sound.play('smash', .5); }
      foe.combo = game.clock - (foe.jolt ?? -9) < .9 ? foe.combo + 1 : 1; foe.jolt = game.clock; foe.away = way; Sound.play('voice', [me.piece, 0]);
      if (combo && !quick) linked(combo, foe);
    } else { game.stop = Math.max(game.stop, heavy || crit ? .1 : .045); game.shake = Math.max(game.shake, heavy ? 6 : 2); }
    effect('spark', foe.x - way * 6, FLOOR - foe.up - 34, { size: heavy || crit ? 1.6 : 1 });
    const spread = fluid() ? game.hits % 3 : 0; say(String(damage) + (crit ? '!' : ''), foe.x + spread * 15, FLOOR - foe.up - 70 - spread * 7, crit ? red : small, crit ? 2 : 1);
    Sound.play('jab', Math.min(6, game.hits));
    if (power4 && foe.hp > 0) infuse(foe, ...power4);
    if (foe.gone) return;
    if (foe.hp <= 0) return (combo && !quick || game.chance?.foe === foe) && stagger(foe) ? undefined : fell(foe, way);
    if (foe.mode === 'dizzy' && game.chance?.foe === foe) return;
    // Bosses shrug off hits, and the elite knight only flinches at heavy ones.
    if (foe.boss || foe.kind === 'n' && !heavy) return;
    // Nobody can be juggled for ever. After four hits in a row a rival shakes it off and can hit back.
    if (fluid() && foe.kind !== 'd' && !skill) { if (foe.combo >= 4) { foe.combo = 0; foe.guard = game.clock + 1.2; } if ((foe.guard ?? -9) > game.clock) return; }
    Object.assign(foe, { mode: 'hurt', t: 0, stun: .3 + lift * .003, push: way * push, vy: lift });
  }
  const might = () => fluid() ? Combos.pieces[game.me.piece].might : 1;
  // --- The finish: link two different combos, or knock someone out with one, and it opens for a moment. ---
  function linked(id, foe) {
    const { me, clock } = game, was = me.link;
    me.link = { id, at: clock };
    if (was && was.id !== id && clock - was.at < Combos.LINK && learned('final') && !game.chance) openChance(foe, 'LINKED!');
  }
  function openChance(foe, line) {
    game.chance = { foe, at: game.clock, until: game.clock + Combos.CHANCE }; game.me.link = null; game.title = { line, at: game.clock }; Sound.play('check');
    // Everyone else holds back for a second, so there is time to answer.
    for (const other of game.foes) other.cool = Math.max(other.cool, 1.2);
  }
  // Knocked out by a combo: they stay on their feet, seeing stars, until the finish or until time runs out.
  function stagger(foe) {
    if (!learned('final') || foe.boss || game.chance && game.chance.foe !== foe) return false;
    foe.hp = 1; if (foe.mode === 'dizzy') return true;
    Object.assign(foe, { mode: 'dizzy', t: 0, hold: 0, push: 0, vy: 0 }); openChance(foe, 'K.O.!'); return true;
  }
  function startFinal() {
    const { me, chance } = game, near = onScreen(), foe = game.foes.includes(chance.foe) && !chance.foe.gone ? chance.foe : near[0];
    if (!foe || !['play', 'intro'].includes(game.phase) || me.act === 'down') return;
    openFinal(foe);
  }
  // Shows the final move without the row, from the menu. It hurts nobody and pays nothing.
  function demo(second) {
    if (!game || !fluid() || game.final || game.chance || game.reel) return;
    pauseStage(false); openFinal({ letter: 'P', kind: 'd', x: game.me.x + 40, up: 0 }); Object.assign(game.final, { demo: true, second: Boolean(second) }); endEntry(true);
  }
  // --- The demo reel: every combo and both final moves, played by the game. It pays nothing and saves nothing. ---
  function reel(all) {
    if (!game || !fluid() || game.final || game.chance) return;
    if (game.reel) { stopReel(); pauseStage(false); return; }
    const home = progress.room.piece, list = (all ? Object.keys(Combos.pieces) : [home]).flatMap(piece => [...Combos.book[piece].map(move => ({ piece, move })), { piece, second: false }, { piece, second: true }]);
    settleMoves(); game.reel = { home, piece: home, list, i: 0, stage: 0, t: 0 }; pauseStage(false);
  }
  // Any button goes on to the next move.
  function nextShow() { const { reel } = game; if (reel.stage < 1 || reel.t < .25 && reel.stage < 2) return; if (game.final) { closeFinal(); Sound.hush(); game.final = null; } game.me.act = ''; input.combo = null; game.shots = []; reel.i++; reel.stage = 0; }
  function stopReel() {
    game.reel = null; if (game.final) { Sound.hush(); }
    game.foes = []; game.shots = []; for (const spot of game.stage.spots || []) { spot.foe = null; spot.wait = 0; }
    game.me.up = 0; settleMoves(); dress(); node('brawl-help').hidden = true;
  }
  function stepReel(dt) {
    const { reel, me } = game, item = reel.list[reel.i]; Object.assign(input, { dir: 0, hit: false, jump: false, low: false, block: false, want: {} });
    if (!item) { stopReel(); game.title = { line: 'YOUR TURN!', at: game.clock }; return; }
    reel.t += dt;
    if (reel.stage === 0) {
      reel.piece = item.piece; if (me.piece !== item.piece) dress();
      Object.assign(me, { x: 460, up: 0, vx: 0, vy: 0, face: 1, act: '', inv: 0, hold: 0, last: null, link: null, shield: 0, hp: me.max }); game.foes = []; game.drops = [];
      for (const gap of [52, 98]) { spawn('d', me.x + gap); Object.assign(game.foes.at(-1), { hp: 1e6, max: 1e6, home: me.x + gap }); }
      node('brawl-help').hidden = false; node('brawl-help').textContent = Combos.pieces[item.piece].name + ' ' + (reel.i + 1) + ' of ' + reel.list.length + '. ' + (item.move ? item.move.name + ': ' + spoken(item.move.keys) : 'Final move: ' + (item.second ? Finishers.list[item.piece].name : Combos.pieces[item.piece].final)) + '. Any button: next.';
      Object.assign(reel, { stage: 1, t: 0 });
    } else if (reel.stage === 1 && reel.t > (item.move ? 1.3 : .8)) {
      if (item.move) input.combo = { id: item.move.id, left: .5, quick: true, way: 1 };
      else { openFinal({ letter: 'p', kind: 'd', x: me.x + 40, up: 0 }); Object.assign(game.final, { demo: true, second: item.second, size: Combos.lengths[0] }); endEntry(true); }
      Object.assign(reel, { stage: 2, t: 0 });
    } else if (reel.stage === 2 && !me.act && reel.t > (item.move ? item.move.time + .9 : .3)) Object.assign(reel, { i: reel.i + 1, stage: 0 });
  }
  function openFinal(foe) {
    const { me } = game;
    const size = progress.room.length, seed = Math.floor(Math.random() * 4294967296);
    // A thumb that is already leaning on the stick is not a new press.
    const held = lean4; letGo(); lean4 = held; game.chance = null; game.shots = []; game.title = null; me.act = ''; me.hold = 0; me.vx = 0; me.face = Math.sign(foe.x - me.x) || me.face;
    game.final = { phase: 'enter', foe, size, seed, second: Math.random() < .5, row: Fight.sequence(seed, size), i: 0, slips: 0, age: -.6, stun: 0, limit: Combos.limit(size) };
    dialog.classList.add('finishing'); node('final').hidden = false; node('final-row').style.setProperty('--n', Math.min(10, size));
    node('final-row').replaceChildren(...game.final.row.map(sign => make('li', { innerHTML: `<svg class="sign sym ${sign}" viewBox="0 0 24 24" aria-hidden="true"><path d="${Fight.signs[sign][1]}"/></svg>` + Controls.cap(Controls.keys()[sign], sign) })));
    node('final-row').setAttribute('aria-label', game.final.row.map(sign => Fight.signs[sign][0]).join(', ')); node('final-note').textContent = Combos.ranks[size].name + '! Press them in order!';
    paintFinal(); Sound.play('versus');
  }
  function paintFinal() {
    const { final } = game; [...node('final-row').children].forEach((item, i) => { item.className = i < final.i ? 'done' : i === final.i ? 'now' : ''; });
    node('final-tries').textContent = '♥'.repeat(3 - final.slips) + '♡'.repeat(final.slips); node('final-tries').setAttribute('aria-label', 3 - final.slips + ' mistakes left');
  }
  function closeFinal() { dialog.classList.remove('finishing', 'supering'); node('final').hidden = true; }
  function finalPress(sign) {
    const { final } = game;
    if (final.phase !== 'enter' || final.age < 0 || final.stun > final.age) return;
    if (sign === final.row[final.i]) { final.i++; Sound.play('jab', Math.min(8, final.i)); Sound.play('voice', [game.me.piece, 0]); }
    else { final.slips++; final.stun = final.age + .25; Sound.play('nope'); navigator.vibrate?.(40); if (final.slips >= 3) { paintFinal(); return endEntry(false); } }
    paintFinal(); if (final.i === final.size) endEntry(true);
  }
  function endEntry(good) {
    const { final, me } = game; closeFinal();
    if (!good) { Object.assign(final, { phase: 'fail', age: 0 }); Sound.play('lose'); return; }
    const { rush } = Combos.ranks[final.size], hit = .85 + Fighters.strikes[me.piece], cues = [[0, 'power'], [.1, 'voice', [me.piece, 2]], [.85, 'windup'], [hit, 'smash', 1.8], [hit + .2, 'cheer', 2]];
    if (me.piece === 'q') for (let i = 0; i < 4; i++) cues.push([1.05 + i * .2, 'jab', i + 2]);
    // Half of the time it is the second, sillier one from finishers.js.
    if (final.second) cues.splice(0, 99, ...Finishers.cues(me.piece));
    // The flurry comes first: one blow for every press.
    for (const cue of cues) cue[0] += rush;
    for (let i = 0; i < final.size; i++) cues.push([i / final.size * rush, 'jab', Math.min(8, 1 + i % 9)]);
    dialog.classList.add('supering');
    Object.assign(final, { phase: 'super', age: 0, cues: cues.sort((a, b) => a[0] - b[0]), show: { hero: me.letter, foe: final.foe.letter, mirror: me.face < 0, clean: true, quick: false, arena: 'dojo', seed: final.seed, edge: 0 } });
    final.rush = rush; final.scene = rush + (final.second ? Finishers.time(me.piece) : Fighters.superTime(final.show)); final.length = final.scene + 2;
  }
  const skipFinal = () => { const { final } = game; if (final.phase !== 'super' || final.age <= .8) return; final.age = final.age < final.scene ? final.scene : final.length; final.cues = []; Sound.hush(); };
  // While a finish is on, the rest of the world stands still.
  function stepFinal(dt) {
    const { final, me } = game; final.age += dt; game.clock += dt;
    if (final.phase === 'enter') { const left = Math.ceil((1 - Math.max(0, final.age) / final.limit) * 100); if (final.shown !== left) { final.shown = left; node('final-time').style.setProperty('--left', Math.max(0, left) + '%'); } if (final.age > final.limit) endEntry(false); return; }
    if (final.phase === 'fail') { if (final.age > .9) { game.final = null; me.inv = .8; } return; }
    while (final.cues[0]?.[0] <= final.age) Sound.play(...final.cues.shift().slice(1));
    if (final.age >= final.scene && final.coins === undefined) { final.coins = final.demo ? 0 : Coins.pay(Coins.final(final.size, final.slips)); deed('final'); Sound.play(final.demo ? 'select' : 'unlock'); }
    if (final.age < final.length) return;
    // Longer finishes hit harder. The one it was for always goes down, and everyone else on screen feels it.
    closeFinal(); game.final = null; me.inv = 1; game.finals = (game.finals || 0) + 1; game.shake = 8; game.title = { line: final.size + ' HIT FINISH!', at: game.clock };
    if (final.demo) { game.title = null; return; }
    for (let i = 0; i < final.size / 5; i++) effect('boom', me.x + me.face * 30 + (Math.random() - .5) * final.size * 7, FLOOR - 20 - Math.random() * 60, { size: .7 + final.size / 40, late: i * .07 });
    for (const foe of new Set([final.foe, ...onScreen()])) if (foe === final.foe && !foe.boss) { foe.hp = 0; fell(foe, me.face); } else wound(foe, 2.5 + final.size * .25, { heavy: true, push: 150, lift: 200, thrown: true, skill: true });
  }
  function fell(foe, way) {
    Object.assign(foe, { gone: true, mode: 'gone', t: 0, push: way * (foe.boss ? 0 : 130), vy: 190 });
    game.kills++; game.xp += foe.xp; spill(foe.x, foe.up, Shop.pay.foe[foe.kind]); if (foe.kind === 'n' && !game.stage.room && Math.random() < .25) dropGear(foe.x); const job = { p: 'pawn', g: 'pawn', b: 'bishop', n: 'knight', R: 'boss', S: 'archer' }[foe.kind]; if (job) deed(job); game.shake = fluid() && !foe.boss ? 3 : 7;
    if (game.stage.room && foe.kind !== 'd') { Coins.pay(Coins.prices.knockout); say('+1 COIN', foe.x, FLOOR - 88, {}); }
    if (foe.xp && !game.stage.room) say('+' + foe.xp + ' XP', foe.x, FLOOR - 88, green);
    if (foe.boss) {
      // The gate falls, and everyone it called gives up with it.
      game.stop = .35; game.marks = []; Sound.play('smash', 2); Sound.play('cheer', 2);
      for (let i = 0; i < 7; i++) effect('boom', foe.x + (Math.random() - .5) * 60, FLOOR - 20 - Math.random() * 70, { size: 1 + Math.random(), late: i * .13 });
      for (const other of game.foes) if (!other.gone) { other.hp = 0; fell(other, Math.sign(other.x - foe.x) || 1); }
    } else { effect('boom', foe.x + (fluid() ? way * 35 : 0), FLOOR - (fluid() ? 62 : 34) - foe.up, { size: .8, late: .32 }); Sound.play('smash', .5); if (Math.random() < .16) game.drops.push({ x: foe.x, at: game.clock + .4 }); }
  }
  // Everything near the hero: in front, or on both sides.
  function strike(reach, power, options = {}) {
    const { me } = game, near = (x, wide = 0) => { const far = (x - me.x) * me.face; return options.around ? Math.abs(far) < reach + wide : far > -16 && far < reach + wide; };
    let landed = 0;
    for (const foe of game.foes) if (!foe.gone && foe.t >= 0 && !options.done?.has(foe) && near(foe.x, foe.wide) && Math.abs(foe.up - me.up) < 52) { options.done?.add(foe); wound(foe, power, options); landed++; }
    for (const crate of game.crates) if (!crate.open && near(crate.x, 10) && Math.abs(crate.up - me.up) < 40) openCrate(crate);
    for (const shot of game.shots) if (shot.vx * me.face < 0 && near(shot.x, 8) && Math.abs(shot.y - (FLOOR - me.up - 32)) < 34) bounce(shot);
    return landed;
  }
  function bounce(shot) { shot.vx *= -1.8; shot.mine = true; effect('spark', shot.x, shot.y, { size: .8 }); say('RETURN!', shot.x, shot.y - 18, ice); Sound.play('combo', 2); }
  // --- Block and parry ---
  // Holding BLOCK takes most of the pain out of a hit, and costs breath. Pressing it just before the hit is a parry: no pain, and they are stunned.
  const PARRY = .2, MASH = .4;
  function guard(grounded) {
    const { me, clock } = game, press = input.want.block > 0;
    if (me.act === 'block') { if (input.dir) me.face = input.dir; if (!grounded || input.combo || ['hit', 'jump', 'roll'].some(what => input.want[what] > 0) || me.t > .16 && !input.block) me.act = ''; return; }
    if (!press && !(input.block && !me.act) || !grounded || input.combo || input.want.hit > 0 || me.act && me.act !== 'jab') return;
    input.want.block = 0;
    if (clock < (me.tired ?? -9)) { if (press) Sound.play('nope'); return; }
    // Hammering the button is only a block, never a parry.
    begin('block', { fresh: press && clock - (me.guardAt ?? -9) > MASH }); if (press) me.guardAt = clock; me.dash = 0;
  }
  const parrying = () => game.me.act === 'block' && game.me.fresh && game.me.t < PARRY;
  function parry(foe) {
    deed('parry'); const { me, clock } = game; me.parries = clock - (me.parryAt ?? -9) < 7 ? (me.parries || 0) + 1 : 1;
    Object.assign(me, { parryAt: clock, inv: .35, breath: Math.min(1, (me.breath ?? 1) + .3) }); if (foe) me.face = Math.sign(foe.x - me.x) || me.face;
    game.stop = .09; Sound.play('parry', me.parries); effect('ring', me.x + me.face * 16, FLOOR - me.up - 36, { color: '#ffffff' }); effect('spark', me.x + me.face * 18, FLOOR - me.up - 38, { size: 1.7 }); say('PARRY!', me.x, FLOOR - me.up - 74, ice, 2); impact(me.x + me.face * 18, FLOOR - me.up - 38, me.face, .8, ['#9be8ff', '#2a66d8']);
    if (foe?.boss) Object.assign(foe, { mode: 'dizzy', t: 0 }); else if (foe) Object.assign(foe, { mode: 'hurt', t: 0, stun: 1, push: me.face * 40, vy: 0 });
    if (me.parries < 3) return;
    // Three in a row: a blast on both sides. The owner may pick another move for this.
    me.parries = 0; game.title = { line: 'PERFECT DEFENSE!', at: clock }; game.shake = 9; effect('boom', me.x, FLOOR - me.up - 24, { size: 1.6 }); effect('ring', me.x, FLOOR - me.up - 30, { color: '#ffe45e' }); Sound.play('smash', 1.4); strike(110, 3.4, { around: true, heavy: true, push: 170, lift: 190 });
  }
  function blocked(damage, from) {
    const { me, clock } = game, way = Math.sign(me.x - from) || -me.face, lost = Math.max(1, Math.round(Loot.hit(damage, game.stats.defense) * .15));
    me.hp = Math.max(1, me.hp - lost); me.face = -way; me.vx = way * 120; me.inv = .3; me.breath = Math.max(0, (me.breath ?? 1) - .24); me.fresh = false;
    effect('spark', me.x - way * 18, FLOOR - me.up - 34); say('-' + lost, me.x, FLOOR - me.up - 74, small); Sound.play('guard');
    if (me.breath > 0) return;
    // Out of breath: the guard breaks, and they get a free moment.
    Object.assign(me, { act: 'hurt', t: -.35, hold: 0, push: way * 90, tired: clock + 1.6, inv: .2 }); say('GUARD BREAK!', me.x, FLOOR - me.up - 88, red, 1); Sound.play('nope');
  }
  function ouch(damage, from, foe) {
    const { me } = game;
    if (me.act === 'roll' && me.inv > 0) { if (!me.dodged) { me.dodged = true; say('DODGE!', me.x, FLOOR - me.up - 60, ice, 2); Sound.play('combo', 3); } return; }
    if (me.inv > 0 || me.act === 'leap' || me.act === 'charge' || game.phase !== 'play') return;
    if (me.shield > 0) { effect('spark', me.x + Math.sign(from - me.x) * 18, FLOOR - me.up - 34); Sound.play('land', 'r'); me.inv = .25; return; }
    if (parrying()) return parry(foe);
    if (me.act === 'block') { answer(foe); return blocked(damage, from); }
    answer(foe);
    if (me.wrap > 0) { me.wrap--; me.inv = .7; say('POP!', me.x, FLOOR - me.up - 74, ice, 2); effect('ring', me.x, FLOOR - me.up - 34, { color: '#9be8ff' }); Sound.play('quack'); return; }
    me.parries = 0; game.struck = true;
    const lost = Math.round(Loot.hit(damage, game.stats.defense) * (.92 + Math.random() * .16));
    me.hp = Math.max(0, me.hp - lost); me.inv = .95; me.hurtAt = game.clock; Object.assign(me, { act: 'hurt', t: 0, hold: 0, push: Math.sign(me.x - from || 1) * 90 });
    game.stop = .07; game.shake = 6; game.hits = 0;
    say('-' + lost, me.x, FLOOR - me.up - 74, red, 2); effect('spark', me.x, FLOOR - me.up - 34); Sound.play('smash', .3); navigator.vibrate?.(35);
    if (me.hp > 0 && game.tea && me.hp < me.max * .3) { game.tea = false; progress.shop.bag.tea--; const gain = Math.round(me.max * .4); me.hp += gain; say('TEA TIME! +' + gain, me.x, FLOOR - me.up - 92, green, 2); effect('ring', me.x, FLOOR - me.up - 34, { color: '#6ee79a' }); Sound.play('rise'); }
    if (me.hp > 0) return;
    if (game.stage.room) { me.hp = me.max; me.inv = 2; say('KEEP GOING!', me.x, FLOOR - 92, green, 2); return; }
    if (me.revive) { me.revive = false; me.hp = Math.round(me.max / 2); me.inv = 2.5; say('COMEBACK!', me.x, FLOOR - 90, {}, 2); effect('boom', me.x, FLOOR - 30, { size: 1.4 }); Sound.play('rise'); for (const foe of game.foes) if (!foe.gone && !foe.boss) Object.assign(foe, { mode: 'hurt', t: 0, stun: .7, push: Math.sign(foe.x - me.x || 1) * 140, vy: 120 }); return; }
    Object.assign(me, { act: 'down', t: 0, vy: 130 }); game.phase = 'lost'; game.time = 0; Sound.play('lose');
  }

  // --- The hero ---
  const jabs = [{ long: .22, at: .07, reach: 42, power: 1, pose: 'punch', push: 40 }, { long: .24, at: .08, reach: 46, power: 1.1, pose: 'kick', push: 50 }, { long: .36, at: .11, reach: 46, power: 1.8, pose: 'upper', push: 130, lift: 170, heavy: true }];
  // The new blows: when one lands, how long it can still land, when the next may start, and when it is over.
  const quick = [
    { at: .045, live: .06, next: .09, long: .2, reach: 44, power: 1, pose: 'punch', push: 40, arc: [-1.2, .5] },
    { at: .045, live: .06, next: .09, long: .21, reach: 46, power: 1, pose: 'kick', push: 45, arc: [1.1, -.5] },
    { at: .07, live: .06, next: .15, long: .31, reach: 48, power: 1.6, pose: 'upper', push: 75, lift: 130, heavy: true, arc: [1.3, -1.5] }
  ], airBlow = { at: .035, live: .12, next: .11, long: .25, reach: 46, power: .9, pose: 'kick', push: 50, arc: [-1.1, .9] };
  // The other three buttons.
  const others = {
    T: { at: .1, live: .06, next: .16, long: .36, reach: 50, power: 2, pose: 'hammer', push: 100, lift: 60, heavy: true, arc: [-1.7, .6] },
    O: { at: .055, live: .06, next: .11, long: .25, reach: 54, power: 1.2, pose: 'kick', push: 70, arc: [1.1, -.5] },
    X: { at: .05, live: .06, next: .1, long: .22, reach: 50, power: .95, pose: 'sweep', push: 12, arc: [1.5, .5], low: true }
  };
  const blowOf = me => me.act === 'jab' ? others[me.button] || quick[me.chain] : me.act === 'air' ? airBlow : null;
  function begin(act, more = {}) { Object.assign(game.me, { act, t: 0, landed: false, done: new Set(), ...more }); }
  function useSkill(i) {
    const { me } = game, skill = game.skills[i];
    if (!skill || me.wait[i] > 0) return false;
    me.wait[i] = waitOf(skill); me.first = { i, at: game.clock }; me.inv = Math.max(me.inv, .3);
    if (skill === 'wall') { me.shield = 3; effect('ring', me.x, FLOOR - 30, { color: '#c58bff' }); Sound.play('castle'); return false; }
    begin(skill, { from: me.x, base: me.up, vy: 0 });
    Sound.play('windup'); return true;
  }
  const onScreen = () => game.foes.filter(foe => !foe.gone && foe.t >= 0 && foe.x > game.cam + edge() - 8 && foe.x < game.cam + W - edge() + 8);
  // --- Combos: combos.js holds the timelines, and this plays them. ---
  // The side the player chose a moment ago, or 0. It beats anything the fighter does by itself.
  const chosen = () => input.dir || (game.clock - (game.me.aimAt ?? -9) < 1.2 ? game.me.aim : 0);
  // Every combo goes the way the player last chose, then the way the fighter looks. Someone behind only counts when nobody is ahead.
  function comboWay(tapped) {
    const { me } = game, way = input.dir || tapped || chosen(); if (way) return way;
    const gaps = game.foes.filter(foe => !foe.gone && foe.t >= 0).map(foe => (foe.x - me.x) * me.face);
    return !gaps.some(gap => gap > -8 && gap < 150) && gaps.some(gap => gap <= -8 && gap > -80) ? -me.face : me.face;
  }
  function tryCombo(dt) {
    const { me } = game, next = input.combo;
    if (!next) return;
    const busy = me.act === 'combo' && me.t < me.move.link, blow = blowOf(me);
    if (!busy) next.left -= dt;
    if (next.left <= 0 || me.act === 'down' || !['play', 'intro'].includes(game.phase)) { input.combo = null; return; }
    if (busy || me.act === 'hurt' || me.act === 'roll' && me.t < Move.ROLL / 2 || blow && !me.struck && me.t < blow.at + .02) return;
    const move = Combos.byId[next.id], stale = me.last?.id === move.id && game.clock - me.last.at < 2.5;
    input.combo = null; input.want.hit = 0; me.face = comboWay(next.way); me.aimAt = -9; /* A tap counts for one combo, so the next one can turn back to a rival it ran past. */
    // The same combo twice in a row is weaker, so mixing them up pays.
    begin('combo', { move, quick: next.quick, stale, share: (next.quick ? .7 : 1) * (stale ? .7 : 1), base: me.up, ground: me.up, floorNow: null, sets: [], fired: 0, puffed: 0, turned: 0, healed: false, way: me.face, vx: 0, vy: 0, skid: 0, hurtAt: -9, inv: Math.max(me.inv, !stale && move.safe || .22) });
    spendElement(); me.last = { id: move.id, at: game.clock }; game.title = { line: move.name.toUpperCase().replace('!', '') + (stale ? '' : '!'), at: game.clock }; Sound.play('voice', [me.piece, 1]); Sound.play('swing', true);
  }
  // Where a timeline of [time, a, b] is at one moment.
  function along(keys, t, n) { let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++; const from = keys[i], to = keys[i + 1] || from; return to === from ? from[n] : mix(from[n], to[n], part(t, from[0], to[0])); }
  function playCombo(dt, low, high, floor) {
    const { me } = game, { move } = me, { t } = me, was = t - dt;
    if (me.floorNow === null) { me.floorNow = floor; me.rel = me.base - floor; }
    me.floorNow += clamp(floor - me.floorNow, -500 * dt, 500 * dt);
    // The start height melts into the path, so a combo can begin in the air.
    const first = move.path[1][0]; me.up = Math.max(floor, me.floorNow + along(move.path, t, 2) + me.rel * (1 - part(t, 0, first)));
    let ahead = along(move.path, t, 1) - along(move.path, was, 1);
    if (move.stay && ahead > 0) for (const foe of game.foes) { const gap = (foe.x - me.x) * me.way; if (!foe.gone && foe.t >= 0 && gap > 0 && Math.abs(foe.up - me.up) < 52) ahead = Math.min(ahead, Math.max(0, gap - foe.wide - 20)); }
    me.x = clamp(me.x + me.way * ahead + (move.steer ? input.dir * move.steer * dt : 0), low, high);
    while (move.turn && me.turned < move.turn.length && t >= move.turn[me.turned]) { me.turned++; me.face *= -1; Sound.play('swing', true); }
    const more = { combo: move.id, quick: me.quick, skill: !me.stale };
    move.hits?.forEach(([from, to, reach, power, options], i) => {
      if (t < from || was >= Math.max(to, from + dt)) return;
      if (!me.sets[i]) { me.sets[i] = new Set(); if (!options?.heavy) Sound.play('swing'); }
      const landed = strike(reach, power * me.share, { ...options, ...more, thrown: !options?.heavy, done: me.sets[i] });
      if (landed && move.heal && !me.healed && !me.quick) { me.healed = true; const gain = Math.min(move.heal, me.max - me.hp); if (gain > 0) { me.hp += gain; say('+' + gain, me.x, FLOOR - me.up - 90, green, 2); } }
    });
    while (move.shots && me.fired < move.shots.length && t >= move.shots[me.fired][0]) { const [, look, { x = 14, y = 34, vx, vy = 0, power, pierce, heavy }] = move.shots[me.fired++]; game.shots.push({ mine: true, look, x: me.x + x * me.face, y: FLOOR - me.up - y, vx: vx * me.face, vy, power: power * me.share, pierce, heavy, done: new Set(), ...more }); Sound.play(look === 'beam' ? 'power' : 'land', 'p'); }
    while (move.fx && me.puffed < move.fx.length && t >= move.fx[me.puffed][0]) { const [, kind, x, y, extra = {}] = move.fx[me.puffed++]; effect(kind, me.x + x * me.face, FLOOR - me.up - y, { ...extra }); if (extra.shake) { game.shake = Math.max(game.shake, extra.shake); Sound.play('smash', extra.size || 1); } }
    if (t < move.time) return;
    Object.assign(me, { act: '', vx: input.dir * 60, vy: 0, inv: Math.max(me.inv, .08), air: me.up > floor ? Math.max(me.air, .2) : 0, jumps: me.up > floor ? Math.max(1, me.jumps) : 0 });
  }
  // Running costs breath. It comes back when you walk or stand, and an empty chest has to rest first.
  function breathe(dt) {
    const { me, clock } = game; me.breath ??= 1; if (me.act === 'block') me.ranAt = clock;
    // A little secret: hold down and do nothing.
    me.nap = input.low && !me.act && !input.dir && !input.block ? (me.nap || 0) + dt : 0; if (me.nap > 4) { me.nap = 0; say('ZZZ...', me.x, FLOOR - 60, ice); Sound.play('snore'); }
    if (me.dash) { if (input.dir === me.dash) me.dashGap = 0; else if ((me.dashGap += dt) > .1 || input.dir) me.dash = 0; }
    me.running = Boolean(me.dash && input.dir === me.dash && ['', 'jab', 'air'].includes(me.act));
    if (!me.running) { if (clock > (me.ranAt ?? -9) + .35) me.breath = Math.min(1, me.breath + dt / 2.6); return; }
    me.ranAt = clock; me.breath -= dt / 2.4;
    if (me.up <= 0 && clock - (me.puffAt ?? -9) > .16) { me.puffAt = clock; effect('dust', me.x - me.face * 10, FLOOR - me.up); }
    if (me.breath <= 0) { Object.assign(me, { breath: 0, dash: 0, running: false, tired: clock + 1 }); say('PHEW!', me.x, FLOOR - me.up - 74, ice); Sound.play('nope'); }
  }
  function moveHero(dt) {
    const { me, stats } = game, wanted = what => input.want[what] > 0, [low, high] = limits(), run = 92 * stats.speed / 100;
    for (const what in input.want) input.want[what] -= dt;
    me.t += dt; me.inv -= dt; me.rest -= dt; drain(me, me.hurtAt ?? -9, dt);
    me.wait = me.wait.map(left => Math.max(0, left - dt));
    if (me.shield > 0 && (me.shield -= dt) <= 0) { effect('ring', me.x, FLOOR - 30 - me.up, { color: '#c58bff' }); effect('boom', me.x, FLOOR - 30 - me.up, { size: 1.3 }); strike(62, 2.2, { around: true, heavy: true, push: 150, lift: 150 }); Sound.play('smash', 1); }
    const floor = Math.max(0, ...game.stage.decks.filter(([x, wide, up]) => Math.abs(me.x - x - wide / 2) < wide / 2 + 5 && me.up >= up - 2).map(([, , up]) => up)), grounded = me.up <= floor && me.vy <= 0;
    if (fluid()) {
      breathe(dt); tryCombo(dt);
      if (me.act === 'combo') return playCombo(dt, low, high, floor);
      if (game.phase === 'play' || game.phase === 'intro') guard(grounded);
    }
    if (me.act === 'leap') {
      // Two up, one over, and down.
      const k = me.t;
      me.up = me.base + (k < .18 ? 74 * (k / .18) : 74); me.x = clamp(me.from + me.face * 62 * part(k, .18, .32), low, high);
      if (k > .32) { me.up = Math.max(0, me.base + 74 - 900 * (k - .32)); if (me.up <= floor) { me.up = floor; if (!me.landed) { me.landed = true; me.t = .5; me.base = floor; effect('boom', me.x, FLOOR - me.up - 8, { size: 1.5 }); strike(54, 2.6, { around: true, heavy: true, push: 120, lift: 180 }); game.shake = 9; Sound.play('smash', 1.2); } } }
      if (me.landed && me.t > .66) me.act = '';
      return;
    }
    if (me.act === 'charge') { me.x = clamp(me.x + me.face * 420 * dt, low, high); strike(26, 2, { done: me.done, heavy: true, push: 110, lift: 120 }); if (me.t > .36) me.act = ''; return; }
    if (me.act === 'fork') { if (me.t > .1 && !me.landed) { me.landed = true; strike(66, 1.9, { around: true, heavy: true, push: 100, lift: 110 }); Sound.play('smash', .7); } if (me.t > .38) me.act = ''; }
    if (fluid()) return moveFluid(dt, wanted, low, high);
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
  // HIT held down on purpose, not just a slow tap. Counted in step(), so a pause in the fight does not stop it.
  function drain(one, since, dt) { one.trail = !(one.trail > one.hp) ? one.hp : game.clock - since > .4 ? Math.max(one.hp, one.trail - one.max * .6 * dt) : one.trail; }
  const holding = () => input.hit && game.clock - game.pressed > .22;
  // The closest rival a blow could reach: the way you chose, then the way you face, then someone right behind you.
  function findTarget() {
    const { me } = game, way = chosen() || me.face, cost = ({ gap }) => Math.abs(gap), all = game.foes.filter(foe => !foe.gone && foe.t >= 0 && Math.abs(foe.up - me.up) < 40).map(foe => ({ foe, gap: foe.x - me.x })).sort((a, b) => cost(a) - cost(b));
    const ahead = all.find(({ gap }) => Math.abs(gap) < 95 && gap * way > -8), behind = !input.dir && all.find(({ gap }) => Math.abs(gap) < 44);
    return (ahead || behind)?.foe || null;
  }
  // One blow or one combo uses up one charge of the crate's element.
  function spendElement() { const { me } = game, on = me.ammo > 0 && me.load.element; me.power = on || ''; if (on) me.ammo--; }
  function throwBlow(grounded, chain) {
    const { me } = game, foe = findTarget();
    input.want.hit = 0; me.face = foe && Math.abs(foe.x - me.x) > 2 ? Math.sign(foe.x - me.x) : input.dir || me.face;
    // Only punches move the one, two, three along.
    const button = grounded ? input.button || 'S' : 'S'; input.button = 'S';
    begin(grounded ? 'jab' : 'air', { ...grounded && { button, chain: button === 'S' ? chain : me.chain }, foe, struck: false, began: game.clock }); Sound.play('swing', grounded && blowOf(me).heavy);
    spendElement();
    if (me.ammo > 0 && !me.load.element) { me.ammo--; const { look } = me.load; game.shots.push({ mine: true, look, x: me.x + 18 * me.face, y: FLOOR - me.up - 34, vx: 340 * me.face, vy: 0, power: 1, pierce: look === 'beam', done: new Set() }); Sound.play('land', 'p'); }
  }
  // The new way to move. move.js does the moving, and this adds hits, sounds and dust.
  function moveFluid(dt, wanted, low, high) {
    const { me, stats } = game, { decks } = game.stage, helpless = me.act === 'hurt' || me.act === 'down', free = !helpless && me.act !== 'fork' && (game.phase === 'play' || game.phase === 'intro');
    if (me.act === 'hurt') { me.vx = me.push * Math.max(0, 1 - me.t / .28); if (me.t > .28) { me.act = ''; me.vx = 0; } }
    // How far ahead the target is, or null. Feet stop just in front of it.
    const ahead = () => me.foe && !me.foe.gone && game.foes.includes(me.foe) && (me.foe.x - me.x) * me.face > 0 ? Math.abs(me.foe.x - me.x) - me.foe.wide - 24 : null;
    let blow = blowOf(me), pace = 1, { dir } = input;
    if (me.act === 'jab') {
      pace = dir && dir !== me.face ? .35 : blow.heavy ? .5 : .8;
      const room = ahead();
      if (room !== null && room <= (me.struck ? -8 : 0)) { if (dir === me.face) dir = 0; if (me.vx * me.face > 0) me.vx = 0; }
    }
    const was = me.act, late = blow && me.t > blow.at, want = { dir: free && me.act !== 'block' ? dir : 0, hold: input.jump, jump: free && wanted('jump'), roll: free && wanted('roll') };
    const { seen, grounded } = Move.step(me, want, dt, { tune: progress.room.tune, decks, low, high, speed: stats.speed / 100 * Combos.pieces[me.piece].speed * (me.running ? 1.65 : 1) * (windy() ? 1.12 : 1), pace, double: me.double, spin: learned('airroll'), loose: helpless });
    if (grounded) me.floats = 0;
    for (const what of seen) {
      if (what === 'jump' || what === 'double') { input.want.jump = 0; me.pop = game.clock; me.flipAt = what === 'double' ? game.clock : -9; Sound.play('hop'); effect(what === 'jump' ? 'dust' : 'ring', me.x, FLOOR - me.up, { color: '#ffffff' }); }
      // A press from before the roll must not cut the roll short.
      else if (what === 'roll') { input.want.roll = input.want.hit = 0; Sound.play('roll'); effect('dust', me.x, FLOOR - me.up); }
      else if (what === 'spin') effect('ring', me.x, FLOOR - me.up - 24, { color: '#7de8ff' });
      else if (what === 'land') { me.squash = game.clock; Sound.play('land', 'n'); effect('dust', me.x, FLOOR - me.up); }
      else if (what === 'skid') effect('dust', me.x + Math.sign(me.vx) * 8, FLOOR - me.up);
    }
    me.step += Math.abs(me.vx) * dt / 9;
    // Jumping or rolling out of a combo keeps your place in it, and a blow that never landed is not skipped.
    if (was === 'jab' && me.act !== 'jab') { me.rest = .3; if (!late && !others[me.button]) me.chain = (me.chain + 2) % 3; }
    if (me.act === 'roll' || !grounded) me.rest += dt;
    if (!free) return;
    if (me.act === 'roll') {
      if (me.t < Move.ROLL / 2 || !wanted('hit')) return;
      // A dash punch out of the roll.
      Object.assign(me, { act: '', rollRest: .12, inv: Math.min(me.inv, .06), vx: me.face * progress.room.tune.run * 1.35 });
      return throwBlow(grounded, 1);
    }
    blow = blowOf(me);
    if (blow && blowOf(me) === blow) {
      const live = me.t <= blow.at + blow.live;
      if (live && !me.struck) {
        // The lunge: slide in until the blow connects, but never off a deck, and never back toward someone you are leaving.
        const room = ahead(), far = room === null || input.dir * me.face < 0 ? 0 : Math.min(Math.max(0, room), (grounded ? 420 : 200) * dt), x = clamp(me.x + me.face * far, low, high);
        if (!grounded || Move.solid(x, me.up, decks)) me.x = x;
      }
      if (live && me.t > blow.at || me.act === 'air' && grounded && !me.struck) {
        if (strike(blow.reach + (game.blade ? 10 : 0), blow.power, { ...blow, done: me.done })) {
          me.struck = true;
          if (!grounded && (me.floats = (me.floats || 0) + 1) < 3) me.vy = Math.max(me.vy, 40);
        }
      }
      const again = me.t > blow.at + blow.next;
      if (me.act === 'air' && grounded) me.act = '';
      else if (again && (holding() || wanted('hit'))) { throwBlow(grounded, me.act === 'jab' ? (me.chain + 1) % 3 : 0); return; }
      // Running off ends the swing early, so you are never stuck in it.
      else if (me.t > blow.long || me.act === 'jab' && input.dir && me.t > blow.at + (input.dir === me.face ? Math.min(blow.next, .1) : me.struck ? .03 : blow.live)) {
        // The next blow still has to wait its turn, or running would be a faster way to punch.
        me.nextAt = game.clock + Math.max(0, blow.at + blow.next - me.t);
        if (me.act === 'jab') me.rest = .3; me.act = '';
      }
    }
    if (!me.act && (holding() || wanted('hit')) && game.clock >= (me.nextAt ?? 0)) throwBlow(grounded, me.rest > 0 ? (me.chain + 1) % 3 : 0);
    if (!me.act && input.dir) me.face = input.dir;
  }
  // The room keeps its dummies and rivals coming back.
  // Supply crates float down in the room now and then. Break one, and your next blows also throw something.
  const supplies = [{ look: 'cork', name: 'CORK CANNON!', color: '#6ab4ff' }, { look: 'crown', name: 'CROWN TOSS!', color: '#ff7ac8' }, { look: 'beam', name: 'LIGHT BEAM!', color: '#ffce5a' }, ...Object.entries(elements).map(([element, { name, color }]) => ({ element, name, color }))];
  function openCrate(crate) {
    crate.open = true; effect('wood', crate.x, FLOOR - crate.up - 10); Sound.play('castle');
    if (!crate.supply) { spill(crate.x, crate.up, 3); if (!game.stage.room && Math.random() < .08) dropGear(crate.x, crate.up); else game.drops.push({ x: crate.x, up: crate.up, at: game.clock }); return; }
    Object.assign(game.me, { load: crate.supply, ammo: 12 }); say(crate.supply.name, crate.x, FLOOR - crate.up - 40, {}, 2); effect('ring', crate.x, FLOOR - crate.up - 12, { color: crate.supply.color }); Sound.play('unlock');
  }
  function supply(dt) {
    const { me, stage } = game;
    for (const crate of game.crates) if (crate.chute) { crate.up -= 50 * dt; if (crate.up <= 0) { crate.up = 0; crate.chute = false; effect('dust', crate.x, FLOOR); Sound.play('land', 'r'); } }
    if (!stage.room && (!game.locked || game.phase !== 'play')) return;
    if (game.auto && !game.crated || me.ammo > 0 || game.crates.some(crate => crate.supply && !crate.open) || (game.supplyIn = (game.supplyIn ?? 12) - dt) > 0) return;
    game.supplyIn = 18; game.crates = game.crates.filter(crate => !crate.supply); const way = me.x + me.face * 80 > stage.length - 30 || me.x + me.face * 80 < 30 ? -me.face : me.face;
    // The story starts with the elements.
    game.crates.push({ x: clamp(me.x + way * 80, ...limits()), up: 160, chute: true, supply: supplies[game.supplies = ((game.supplies ?? (stage.room ? -1 : 2 + Math.floor(Math.random() * 4))) + 1) % supplies.length] }); Sound.play('tick');
  }
  function stockRoom(dt) {
    if (game.reel) return;
    if (fluid()) supply(dt);
    for (const spot of game.stage.spots) {
      if (spot.kind !== 'd' && !progress.room.rivals) { game.foes = game.foes.filter(foe => foe !== spot.foe); spot.foe = null; spot.wait = 0; continue; }
      if (game.foes.includes(spot.foe)) { spot.wait = .9; continue; }
      if ((spot.wait = (spot.wait || 0) - dt) > 0) continue;
      spawn(spot.kind, spot.x); spot.foe = game.foes[game.foes.length - 1]; spot.foe.home = spot.x; if (fluid() && spot.kind !== 'd') spot.foe.hp = spot.foe.max *= 1.8; effect('dust', spot.x, FLOOR);
    }
  }
  // With no direction held, a blow turns toward the closest enemy.
  function aimHero() { const { me } = game; if (input.dir) { me.face = input.dir; return; } const near = game.foes.filter(foe => !foe.gone && Math.abs(foe.x - me.x) < 80).sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0]; if (near) me.face = Math.sign(near.x - me.x) || me.face; }

  // --- Enemies ---
  const busy = () => game.foes.filter(foe => !foe.gone && ['warn', 'swing', 'leap'].includes(foe.mode)).length;
  function moveFoe(foe, dt) {
    const { me } = game, [low, high] = limits();
    if (fluid()) { dt *= suffer(foe); }
    foe.t += dt; foe.cool -= dt * press()[2]; drain(foe, foe.white ?? -9, dt);
    if (foe.t < 0) return;
    if (foe.hold > 0) { foe.hold -= dt; foe.t -= dt; return; }
    if (foe.gone) { foe.vy -= 620 * dt; foe.up = Math.max(0, foe.up + foe.vy * dt); foe.x += foe.push * dt; return; }
    if (foe.boss) return moveBoss(foe, dt, low, high);
    const gap = me.x - foe.x, far = Math.abs(gap), set = (mode, more = {}) => Object.assign(foe, { mode, t: 0, landed: false, ...more });
    if (foe.mode === 'hurt') { foe.vy = (foe.vy || 0) - 620 * dt; foe.up = Math.max(0, foe.up + foe.vy * dt); foe.x = clamp(foe.x + foe.push * dt * (fluid() ? 1.5 * Math.max(0, 1 - foe.t / foe.stun) ** 2 : Math.max(0, 1 - foe.t / foe.stun)), low, high); if (foe.t > foe.stun && !foe.up) set('walk', { cool: Math.max(foe.cool, .25), vy: 0 }); return; }
    if (foe.mode === 'rest') { if (foe.t > foe.pause) set('walk'); return; }
    if (foe.mode === 'dizzy') { foe.up = Math.max(0, foe.up - 260 * dt); if (game.chance?.foe !== foe) { foe.hp = 0; fell(foe, Math.sign(foe.x - me.x) || 1); } return; }
    if (game.stage.room && foe.mode === 'walk' && (foe.kind === 'd' || far > 190)) {
      const back = foe.kind === 'd' ? foe.home - foe.x : 0;
      foe.moving = Math.abs(back) > 2; foe.face = Math.sign(foe.moving ? back : gap) || foe.face;
      if (foe.moving) { foe.x += Math.sign(back) * foe.speed * dt; foe.step += dt * 9; } else if (game.clock - foe.white > 2) foe.hp = foe.max;
      return;
    }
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
      if (foe.t < (foe.kind === 'p' ? .42 : .55) / Math.min(1.25, press()[2])) return;
      if (foe.kind === 'g') { game.shots.push({ x: foe.x + foe.face * 22, y: FLOOR - 33, vx: foe.face * 118, damage: foe.attack }); Sound.play('land', 'p'); set('rest', { pause: .5, cool: 1.7 }); }
      else if (foe.kind === 'p') set('swing');
      else set('leap', { from: foe.x, to: clamp(me.x + (Math.random() - .5) * 14, low, high) });
      return;
    }
    if (foe.mode === 'swing') { if (foe.t < .1) foe.x += foe.face * 90 * dt; if (foe.t > .09 && !foe.landed) { foe.landed = true; if ((me.x - foe.x) * foe.face > -8 && far < 42 && me.up < 34) ouch(foe.attack, foe.x, foe); } if (foe.t > .26) set('rest', { pause: .45, cool: 1 + Math.random() * .8 }); return; }
    if (foe.mode === 'leap') {
      const k = Math.min(1, foe.t / .56);
      foe.x = mix(foe.from, foe.to, k); foe.up = Math.sin(k * Math.PI) * 78;
      if (k > .8 && !foe.landed && Math.abs(me.x - foe.x) < 28 && Math.abs(me.up - foe.up) < 36) { foe.landed = true; ouch(foe.attack, foe.from, foe); }
      if (k === 1 && foe.mode === 'leap') { foe.up = 0; effect('dust', foe.x, FLOOR); Sound.play('land', foe.letter); set('rest', { pause: foe.kind === 'n' ? .6 : .85, cool: .9 + Math.random() }); }
    }
  }
  // Eyes: a charge. Crown: a jump. Fist: bricks. Feet: a shockwave. When it is angry it sometimes changes its mind.
  const plans = ['charge', 'slam', 'throw', 'stomp'];
  function plotting(foe, set, angry) {
    const { me } = game, tell = (plan, wait, fake = '') => { set('tell', { plan, wait, fake }); Sound.play('tell', plans.indexOf(plan)); };
    if (foe.mode === 'rest') {
      foe.face = Math.sign(me.x - foe.x) || foe.face; if (foe.cool > 0 || game.phase !== 'play') return true;
      const near = Math.abs(me.x - foe.x) < 80, pool = (near ? ['stomp', 'stomp', 'slam', 'charge', 'throw'] : ['charge', 'charge', 'throw', 'throw', 'slam']).filter(plan => plan !== foe.plan), any = list => list[Math.floor(Math.random() * list.length)], plan = any(pool);
      tell(plan, (angry ? .5 : .72) + Math.random() * .25, angry && Math.random() < .3 ? any(plans.filter(other => other !== plan)) : ''); return true;
    }
    if (foe.mode === 'tell') {
      if (foe.t < foe.wait - .16) foe.face = Math.sign(me.x - foe.x) || foe.face;
      if (foe.fake && foe.t > foe.wait * .6) { tell(foe.fake, .5); return true; }
      if (foe.t < foe.wait) return true;
      foe.thrown = 0; if (foe.plan === 'slam') { set('crouch'); foe.t = .4; } else if (foe.plan === 'throw') { set('throw'); foe.t = .32; } else set(foe.plan);
      Sound.play(foe.plan === 'charge' ? 'castle' : 'windup'); return true;
    }
    if (foe.mode === 'stomp') {
      if (foe.t > .14 && !foe.landed) {
        foe.landed = true; if (Math.abs(me.x - foe.x) < 46 && me.up < 30) ouch(foe.attack, foe.x, foe); if (foe.mode !== 'stomp') return true;
        for (const way of [1, -1]) { game.shots.push({ wave: true, x: foe.x + way * 30, y: FLOOR - 6, vx: way * 165, damage: foe.attack * .8 }); effect('puff', foe.x + way * 14, FLOOR, { way }); }
        effect('boom', foe.x, FLOOR - 4, { size: .9 }); game.shake = 8; Sound.play('smash', 1.1);
      }
      if (foe.t > .6) { if (angry && !foe.twice) { foe.twice = true; set('stomp'); } else { foe.twice = false; set('rest', { cool: .4 + Math.random() * .6 }); } }
      return true;
    }
    return false;
  }
  // The Gatekeeper moves like a rook: straight across, or straight down.
  function moveBoss(foe, dt, low, high) {
    if (foe.kind === 'S') return Zodiac.move(foe, dt, low, high, tools);
    const { me } = game, angry = foe.hp < foe.max / 2, set = (mode, more = {}) => Object.assign(foe, { mode, t: 0, landed: false, ...more }), wall = [low + 18, high - 18];
    if (angry && !foe.angry) { foe.angry = true; Sound.setHeat(1); say('ENOUGH!', foe.x, 44, red, 2); game.shake = 8; Sound.play('versus'); spawn('p', low - 24); spawn('g', high + 24, .3); set('roar'); return; }
    if (foe.mode === 'roar') { if (foe.t > .9) set('rest', { cool: .4 }); return; }
    if (foe.mode === 'dizzy') { if (foe.t > (angry ? 1 : 1.35)) set('rest', { cool: .35 }); return; }
    if (fluid() && plotting(foe, set, angry)) return;
    if (foe.mode === 'rest') {
      foe.face = Math.sign(me.x - foe.x) || foe.face;
      if (foe.cool > 0 || game.phase !== 'play') return;
      foe.plan = ((foe.plan ?? -1) + 1) % 3;
      set(['brace', 'crouch', 'throw'][foe.plan]); Sound.play(foe.plan < 2 ? 'windup' : 'tick');
    } else if (foe.mode === 'brace') { if (foe.t > (angry ? .5 : .7)) { set('charge'); Sound.play('castle'); } }
    else if (foe.mode === 'charge') {
      foe.x += foe.face * (angry ? 300 : 245) * dt; game.shake = Math.max(game.shake, 2);
      if (Math.abs(me.x - foe.x) < 32 && me.up < 36) ouch(foe.attack * 1.25, foe.x, foe);
      if (fluid() && angry && !foe.again && Math.random() < .45 && (foe.x <= wall[0] || foe.x >= wall[1])) { foe.x = clamp(foe.x, ...wall); foe.again = true; foe.face *= -1; set('tell', { plan: 'charge', wait: .42, fake: '' }); Sound.play('tell', 0); game.shake = 6; } else if (foe.x <= wall[0] || foe.x >= wall[1]) { foe.again = false; foe.x = clamp(foe.x, ...wall); set('dizzy'); effect('boom', foe.x + foe.face * 18, FLOOR - 40, { size: .9 }); game.shake = 9; Sound.play('smash', 1); say('NOW!', foe.x, 40, green, 2); }
    } else if (foe.mode === 'crouch') { if (foe.t > .4) foe.up += 620 * dt; if (foe.t > .8) set('above', { up: 260 }); }
    else if (foe.mode === 'above') { const lock = angry ? .75 : .95; if (foe.t < lock) foe.x += clamp(me.x - foe.x, -1, 1) * 190 * dt; if (foe.t > lock + .3) { foe.up = Math.max(0, foe.up - 1100 * dt); if (!foe.up) {
      if (Math.abs(me.x - foe.x) < 36) ouch(foe.attack * 1.4, foe.x, foe);
      for (const way of [1, -1]) game.shots.push({ wave: true, x: foe.x + way * 24, y: FLOOR - 6, vx: way * 150, damage: foe.attack * .8 });
      effect('boom', foe.x, FLOOR - 8, { size: 1.5 }); game.shake = 11; Sound.play('smash', 1.6); set('dizzy');
    } } }
    else if (foe.mode === 'throw') { const count = angry ? 3 : 2; if (foe.t > .45 + (foe.thrown || 0) * .42) { foe.thrown = (foe.thrown || 0) + 1; game.shots.push({ brick: true, x: foe.x + foe.face * 26, y: FLOOR - 34, vx: foe.face * 125, damage: foe.attack * .8 }); Sound.play('land', 'r'); } if ((foe.thrown || 0) >= count) { foe.thrown = 0; set('rest', { cool: angry ? .5 : .9 }); } }
  }

  // --- One step of the world ---
  const movers = () => [game.me, ...game.foes, ...game.shots];
  function step(dt) {
    // Remember where everything was, so a picture can fall between two steps.
    game.camWas = game.cam; game.riseWas = game.rise; for (const one of movers()) { one.xWas = one.x; one.upWas = one.up; }
    game.shake = Math.max(0, game.shake - dt * 26);
    if (game.final) return stepFinal(dt);
    if (game.reel) stepReel(dt);
    if (game.stop > 0) { game.stop -= dt; return; }
    game.time += dt; game.clock += dt;
    if (!input.hit) game.pressed = game.clock;
    // Everything slows down, and then the row opens by itself.
    if (game.chance && game.clock > game.chance.until) game.chance = null;
    else if (game.chance) { const wait = game.clock - game.chance.at, busy = ['hurt', 'down', 'roll'].includes(game.me.act) || game.me.act === 'combo' && wait < .6; if (wait > .32 && !busy) { startFinal(); if (game.final) return; game.chance = null; } }
    const { me, stage } = game;
    if (game.phase === 'intro' && game.time > 1.3) { game.phase = 'play'; game.time = 0; }
    if (stage.room) stockRoom(dt); else if (fluid()) supply(dt);
    if (fluid() && me.hold > 0 && !(input.want.jump > 0 || input.want.roll > 0)) me.hold -= dt; else { me.hold = 0; moveHero(dt); }
    for (const foe of [...game.foes]) moveFoe(foe, dt);
    game.foes = game.foes.filter(foe => !foe.gone || foe.t < (foe.boss ? 1.4 : .75));
    for (const shot of game.shots) {
      shot.x += shot.vx * dt;
      if (shot.look) {
        // The hero's own throws. Some stop at the first one they meet, and some go through everyone.
        if (shot.vy !== undefined && shot.look === 'brick') { shot.vy -= 420 * dt; shot.y -= shot.vy * dt; if (shot.y > FLOOR - 4) { shot.spent = true; effect('wood', shot.x, FLOOR - 6); } }
        const high = FLOOR - shot.y;
        for (const foe of game.foes) if (!shot.spent && !foe.gone && foe.t >= 0 && !shot.done.has(foe) && Math.abs(foe.x - shot.x) < foe.wide + 8 && high > foe.up - 14 && high < foe.up + 78) { shot.done.add(foe); if (!shot.pierce) shot.spent = true; wound(foe, shot.power, { push: 80, lift: shot.heavy ? 110 : 20, heavy: shot.heavy, thrown: true, combo: shot.combo, quick: shot.quick, skill: shot.skill }); }
        for (const crate of game.crates) if (!crate.open && Math.abs(crate.x - shot.x) < 14 && high < crate.up + 40) openCrate(crate);
        if (shot.x < game.cam - 140 || shot.x > game.cam + W + 140) shot.spent = true;
        continue;
      }
      if (shot.mine) { const foe = game.foes.find(other => !other.gone && other.t >= 0 && Math.abs(other.x - shot.x) < other.wide + 6 && other.up < 40); if (foe) { shot.spent = true; wound(foe, 1.6, { push: 90, heavy: true, thrown: true }); if (shot.arrow && foe.boss) Zodiac.returned(foe, tools); } }
      else if (Math.abs(shot.x - me.x) < 11 && (shot.wave ? me.up < 12 : Math.abs(FLOOR - me.up - 32 - shot.y) < 26)) { if (me.shield > 0 && !shot.wave) bounce(shot); else if (parrying() && me.inv <= 0 && !shot.wave) { me.face = -Math.sign(shot.vx) || me.face; parry(null); bounce(shot); } else if (me.act === 'roll' && me.inv > 0) ouch(shot.damage, shot.x); else if (me.inv <= 0 && !['leap', 'charge'].includes(me.act)) { shot.spent = true; ouch(shot.damage, shot.x - shot.vx); } }
      if (shot.x < game.cam - 30 || shot.x > game.cam + W + 30) shot.spent = true;
    }
    game.shots = game.shots.filter(shot => !shot.spent); Zodiac.stepMarks(tools);
    for (const drop of game.drops) if (game.clock > drop.at + .25 && Math.abs(drop.x - me.x) < 18 && Math.abs((drop.up || 0) - me.up) < 40 && game.phase === 'play') { drop.spent = true; const gain = Math.min(me.max - me.hp, Math.round(me.max * .22)); me.hp += gain; if (gain || stage.room) say('+' + gain, me.x, FLOOR - me.up - 74, green, 2); else spill(drop.x, drop.up || 0, 2); Sound.play('unlock'); }
    if (!stage.room) gather(dt);
    game.drops = game.drops.filter(drop => !drop.spent);
    // The camera leads the hero, and stops while a wave is on.
    if (fluid()) game.rise = mix(game.rise || 0, clamp(me.up - 64, 0, 170), Math.min(1, dt * 12)); else game.rise = 0;
    if (stage.room) { const goal = clamp(me.x - 160 + me.face * 26, -edge(), stage.length - W + edge()); game.cam = mix(game.cam, goal, Math.min(1, dt * 5)); }
    else if (!game.locked) { const goal = clamp(me.x - 130, -edge(), stage.length - W + edge()); game.cam = stage.length <= W ? 0 : Math.max(game.cam, mix(game.cam, goal, Math.min(1, dt * 5))); }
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
    const back = dojo(), place = Places[stage.id];
    if (place) place.draw(g(), cam); else {
    g().drawImage(back, 0, 0, W, 118, Math.round(-slide), 0, W, 118); g().drawImage(back, 0, 0, W, 118, Math.round(W - slide), 0, W, 118); }
    for (let i = 0; i < 62; i += 2) box((place?.floor || ['#4a2a2c', '#5b3532', '#6b4038', '#7a4a3e'])[Math.min(3, i >> 4)], 0, 118 + i, W, 2);
    // Floorboards slide faster near the camera, which gives the flat stage depth.
    for (let k = Math.floor(cam / 44) - 5; k < (cam + W) / 44 + 5; k++) for (let y = 0; y < 62; y += 2) box(place?.board || '#3a1f24', 160 + (k * 44 - cam - 160) * (.6 + y * .0125), 118 + y, 1, 2);
    box(place?.trim || '#ffb45e', 0, 117, W, 1);
    if (place?.stars) for (let i = 0; i < 7; i++) { const t = (game.clock * (progress.settings.calm ? .05 : .16) + i * .143) % 1, x = (i * 97 + 30) % 320; if (i < 5) Zodiac.star((i * 71 + 20) % 320, 12 + i * 37 % 70, 1 + Math.round(Math.abs(Math.sin(game.clock * 1.5 + i)) * 2), '#ffe9a8'); else for (let k = 0; k < 9; k++) box(k ? '#b79cff' : '#ffffff', x - t * 260 + k * 5, 4 + t * 110 - k * 2, 3, 1); }
    if (place?.petals) for (let i = 0; i < 16; i++) { const t = game.clock * (progress.settings.calm ? .2 : 1); box(i % 3 ? '#ffc4de' : '#ffffff', ((i * 53 - cam * .7 + t * (14 + i % 5 * 5)) % W + W) % W, (i * 37 + t * (11 + i % 4 * 4)) % 150, 2, 1 + i % 2); }
    if (!place || place.lanterns) for (let k = Math.floor(cam * .8 / 120); k < cam * .8 / 120 + 4; k++) { const x = k * 120 + 40 - cam * .8, swing = Math.sin(game.clock * 1.6 + k) * 2; box('#2a1419', x + 7, 0, 1, 26); disc('#c3382c', x + 7 + swing, 34, 9); disc('#ff7a4a', x + 6 + swing, 33, 6); box('#ffe45e', x + 4 + swing, 25, 7, 2); box('#ffe45e', x + 4 + swing, 42, 7, 2); }
    if (stage.id === 'gate') { box('#1b0f1e', 104, 20, 112, 98); box('#5e1c1c', 110, 26, 100, 92); box('#8c2a24', 114, 30, 44, 88); box('#8c2a24', 162, 30, 44, 88); for (const x of [118, 166]) for (let y = 38; y < 112; y += 16) for (let i = 0; i < 4; i++) box('#ffce5a', x + i * 10, y, 3, 3); box('#ffce5a', 150, 70, 5, 12); box('#ffce5a', 165, 70, 5, 12); box('#c3382c', 94, 12, 132, 9); box('#5e1c1c', 94, 20, 132, 3); }
    for (const [x, wide, up] of stage.decks) { const left = x - cam; for (const leg of [6, wide - 10]) box('#3a2118', left + leg, FLOOR - up + 4, 4, up); box('#140d1a', left - 1, FLOOR - up - 1, wide + 2, 8); box('#9c6b3f', left, FLOOR - up, wide, 6); box('#d9a86a', left, FLOOR - up, wide, 2); }
    for (const crate of game.crates) if (crate.supply && !crate.open) {
      const { color, look, element } = crate.supply, x = Math.round(crate.x - cam), y = Math.round(FLOOR - crate.up - 20);
      if (crate.chute) { for (let i = -20; i <= 20; i++) { const tall = Math.sqrt(1 - (i / 21) ** 2) * 15; box((i + 20) % 14 < 7 ? color : '#fff3c4', x + i, y - 18 - tall, 1, tall); } for (let i = 0; i < 18; i++) for (const way of [1, -1]) box('#e8dccb', x + way * (19 - i * .6), y - 18 + i, 1, 1); }
      box('#140d1a', x - 14, y - 1, 28, 22); box('#3e4a63', x - 13, y, 26, 20); box('#62728f', x - 13, y, 26, 3); box(color, x - 13, y + 4, 26, 2); box(color, x - 13, y + 17, 26, 2); box('#140d1a', x - 7, y + 6, 14, 11);
      if (element) { const at = { fire: [[0, 7, 2], [-2, 9, 5], [-3, 12, 7], [-2, 15, 5]], ice: [[-4, 11, 9], [0, 7, 1], [0, 15, 1], [-2, 9, 1], [2, 9, 1], [-2, 13, 1], [2, 13, 1]], thunder: [[1, 7, 3], [-1, 9, 3], [-3, 11, 7], [0, 13, 3], [-2, 15, 3]], wind: [[-5, 8, 8], [-3, 11, 9], [-5, 14, 6]] }[element]; for (const [dx, dy, wide] of at) box(color, x + dx, y + dy, wide, 2); }
      else if (look === 'crown') { box(color, x - 5, y + 12, 10, 3); for (const dx of [-5, -1, 3]) box(color, x + dx, y + 8, 2, 4); } else if (look === 'beam') for (let i = 0; i < 3; i++) box(color, x - 5 + i * 2, y + 8 + i * 2, 7, 2); else { box('#e6b77a', x - 4, y + 9, 7, 5); box('#ffffff', x + 4, y + 11, 2, 1); }
    } else if (!crate.open) { const x = crate.x - cam - 10, y = FLOOR - crate.up - 18; box('#140d1a', x - 1, y - 1, 22, 21); box('#7a4e2c', x, y, 20, 19); box('#b07a45', x, y, 20, 3); box('#b07a45', x, y + 15, 20, 3); box('#5b3a22', x + 8, y + 3, 4, 12); box('#ff5f6d', x + 7, y + 6, 6, 6); }
    drawLoot();
    for (const drop of game.drops) if (game.clock > drop.at) { const x = drop.x - cam, y = FLOOR - (drop.up || 0) - 12 - Math.abs(Math.sin(game.clock * 4)) * 4; for (const [color, grow] of [['#140d1a', 1], ['#ff5f6d', 0]]) { disc(color, x - 3, y, 4 + grow); disc(color, x + 3, y, 4 + grow); for (let i = 0; i < 8; i++) box(color, x - 7 + i - grow, y + 1 + i, 15 - i * 2 + grow * 2, 1 + grow); } box('#fff', x - 5, y - 2, 2, 2); }
  }
  const g = () => Fighters.kit.canvas();
  function drawFoe(foe) {
    if (foe.t < 0) return;
    const quickly = fluid(), jolt = game.clock - (foe.jolt ?? -9), shaken = quickly && jolt < .14 && !progress.settings.calm ? foe.away * 2 * (1 - jolt / .14) + (Math.floor(jolt * 45) % 2 ? 1 : -1) : 0;
    const x = foe.x - game.cam + shaken, white = game.clock - foe.white < (quickly ? .05 : .06) && !progress.settings.calm ? 1 : 0, scale = foe.boss ? 1.35 : foe.kind === 'n' ? 1.12 : 1, sign = foe.kind === 'S' ? Zodiac.look(foe, game.clock) : null, look = { face: foe.face, scale, white, mood: 'mad', ...sign?.look };
    let frame;
    if (foe.gone) { if (foe.boss) { if (foe.t < 1.1) stamp(foe.letter, 'shock', poses.shock, x + Math.sin(foe.t * 60) * 2, 0, { ...look, mood: 'hurt', white: Math.floor(foe.t * 12) % 2 && !progress.settings.calm ? 1 : 0 }); return; } if (foe.t < .34) stamp(foe.letter, 'fall', poses.fall, x, foe.up, { ...look, face: -Math.sign(foe.push || 1), mood: 'shock', spin: -Math.round(foe.t * 12) * .7 }); return; }
    if (foe.up < 200) shadow(x, foe.boss ? 32 : 18);
    if (foe.mode === 'above') { const ready = foe.t / 1.25; shadow(x, 20 + 26 * Math.min(1, ready)); if (!quickly && foe.t % .2 < .1) text('!', x, 44, 3, red); }
    if (sign) frame = sign.frame;
    else if (foe.mode === 'walk') frame = foe.boss || !foe.moving ? between('idle', 'brace', Math.sin(game.clock * 5) * .5 + .5) : running(foe.step);
    else if (foe.mode === 'hurt' && quickly) {
      // Snap back or fold over, turn about, then recover.
      const hit = foe.combo % 2 ? 'reel' : 'fold', left = foe.up > 2;
      frame = foe.t < .05 ? [hit, poses[hit]] : between(hit, left ? 'fall' : 'brace', (foe.t - .05) / (left ? .3 : .24), 6); look.mood = 'hurt';
    }
    else if (foe.mode === 'hurt' || foe.mode === 'dizzy') { frame = ['hurt', poses.hurt]; look.mood = 'hurt'; }
    else if (foe.mode === 'warn' || foe.mode === 'brace') frame = foe.kind === 'g' ? ['aim', poses.aim] : between('idle', 'brace', foe.t * 6);
    else if (foe.mode === 'swing') frame = foe.t < .2 ? between('brace', 'punch', foe.t / .08) : between('punch', 'idle', (foe.t - .2) * 12);
    else if (foe.mode === 'leap') frame = foe.t < .28 ? between('upper', 'flip', foe.t * 5) : ['dive', poses.dive];
    else if (foe.mode === 'charge') frame = ['dash', poses.dash];
    else if (foe.mode === 'tell') frame = foe.t > foe.wait - .14 ? { charge: ['brace', poses.brace], slam: ['crouch', poses.crouch], throw: ['upper', poses.upper], stomp: ['kick', poses.kick] }[foe.plan] : between('idle', 'brace', .9 + Math.sin(game.clock * 5) * .1);
    else if (foe.mode === 'stomp') frame = foe.t < .14 ? ['kick', poses.kick] : between('crouch', 'idle', (foe.t - .2) * 3);
    else if (foe.mode === 'crouch' || foe.mode === 'above' || foe.mode === 'roar') frame = ['upper', poses.upper];
    else if (foe.mode === 'throw') frame = between('upper', 'punch', (foe.t % .42) * 6);
    else frame = between('idle', 'brace', Math.sin(game.clock * 5 + foe.spot) * .5 + .5);
    if (foe.up < 190) stamp(foe.letter, ...frame, x, foe.up, { ...look, gun: foe.kind === 'g' });
    const over = FLOOR - foe.up - (foe.boss ? 128 : 78);
    if (quickly && foe.up < 190) {
      if (foe.iced > game.clock) { box('rgba(125, 200, 255, .5)', x - 19, over + 6, 38, 74); box('#e8fbff', x - 19, over + 6, 38, 2); box('#e8fbff', x - 19, over + 6, 2, 74); box('#ffffff', x - 12, over + 16, 3, 14); box('#ffffff', x + 7, over + 40, 2, 10); }
      else if (foe.chill > game.clock) for (let i = 0; i < 6; i++) box(i % 2 ? '#ffffff' : '#9be8ff', x - 16 + i * 6, FLOOR - foe.up - 10 - (game.clock * 20 + i * 17) % 56, 2, 2);
      if (foe.burn) flames(game.clock, x, FLOOR - foe.up - 14, foe.boss ? 1.7 : 1, 9);
      if (foe.mode === 'tell') {
        // The light starts small and grows. Where it is tells you what is coming.
        const k = clamp(foe.t / foe.wait), r = 1.5 + k * 3.5, spots = { charge: [[foe.face * 4, 73], [foe.face * 12, 73]], slam: [[foe.face * 5 - 13, 92], [foe.face * 5, 94], [foe.face * 5 + 13, 92]], throw: [[foe.face * 42, 65]], stomp: [[-13, 5], [13, 5]] }[foe.plan] || sign?.spots || [];
        for (const [dx, up] of spots) { const px = x + dx, py = FLOOR - foe.up - up; disc('#ff9d2e', px, py, r); disc('#fff6c0', px, py, r * .6); if (k > .35) { box('#ffffff', px - r * 2, py, r * 4, 1); box('#ffffff', px, py - r * 2, 1, r * 4); } }
      }
    }
    if (foe.mode === 'away' && game.clock % .2 < .13) text('!', foe.face > 0 ? edge() + 12 : W - edge() - 12, 110, 4, red);
    if (['warn', 'brace'].includes(foe.mode)) text('!', x, over - 2, 2, red);
    if (foe.mode === 'dizzy') for (let i = 0; i < 3; i++) { const a = game.clock * 6 + i * 2.1; box('#ffe45e', x + Math.cos(a) * 20, over + 12 + Math.sin(a) * 5, 4, 4); }
    if (!foe.boss && foe.hp < foe.max) { box('#140d1a', x - 13, over + 8, 26, 4); if (foe.trail > foe.hp) box('#ffe9a8', x - 12, over + 9, 24 * clamp(foe.trail / foe.max), 2); box('#ff5f6d', x - 12, over + 9, 24 * clamp(foe.hp / foe.max), 2); }
  }
  // Squash, stretch and tumble around a point on the body.
  function bend(x, up, middle, wide, tall, spin, paint) {
    const c = g(), y = FLOOR - up - middle;
    c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(spin); c.scale(wide, tall); c.translate(-Math.round(x), -Math.round(y)); paint(); c.restore();
  }
  // A curved trail behind a blow, in whole pixels.
  function trail(age, x, y, r, [from, to], face, color) {
    const head = clamp(age / .07), tail = clamp((age - .035) / .1);
    if (age < 0 || tail >= 1) return;
    const first = mix(from, to, tail), last = mix(from, to, head), count = Math.ceil(Math.abs(last - first) * r / 1.5);
    for (let i = 0; i <= count; i++) { const k = i / (count || 1), a = mix(first, last, k), w = Math.sin(Math.min(1, k * 1.15) * 2.7) * 6 + 1; box(k > .6 ? '#ffffff' : color, x + Math.cos(a) * r * face - w / 2, y + Math.sin(a) * r - w / 2, w, w); }
  }
  function drawBlow(x, look) {
    const { me } = game, blow = blowOf(me), { at, pose, long } = blow, t = me.t, big = blow.heavy, more = pose + '2';
    let frame = t < at ? between(blow.low ? 'crouch' : 'brace', pose, .5 + t / at * .5) : t < at + .06 ? between(pose, more, (t - at) / .05) : between(more, blow.low ? 'crouch' : 'brace', (t - at - .06) / (long - at - .06));
    // Feet keep running under a punch.
    if (me.act === 'jab' && pose !== 'kick' && !blow.low && Math.abs(me.vx) > 45) { const legs = between('run1', 'run2', me.step % 2 < 1 ? me.step % 2 : 2 - me.step % 2, 2); frame = [frame[0] + legs[0], frame[1].map((v, i) => i < 5 ? v : legs[1][i])]; }
    const reach = t < at ? 1.1 : 1;
    bend(x, me.up, 0, reach, 2 - reach, 0, () => stamp(me.letter, ...frame, x, me.up, look));
    trail(game.clock - me.began - at + .025, x + me.face * 10, FLOOR - me.up - (blow.low ? 16 : 34), big ? 44 : 35, blow.arc, me.face, game.blade ? game.blade[1] : aura()[0]);
  }
  function drawShield(x, y) { const { me, clock } = game; if (me.shield > 0) { const r = 34 + Math.sin(clock * 9) * 2; for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283 + clock; box(i % 3 ? '#c58bff' : '#fff', x + Math.cos(a) * r - 1, y + Math.sin(a) * r * 1.1 - 1, 3, 3); } } }
  function drawCombo(x, look) {
    const { me } = game, { move, t } = me, calm = progress.settings.calm, { frames } = move;
    let i = 0; while (i < frames.length - 1 && t >= frames[i + 1][0]) i++;
    const from = frames[i], to = frames[i + 1] || from, frame = to === from ? [from[1], poses[from[1]]] : between(from[1], to[1], part(t, from[0], to[0]) ** .6);
    const other = move.as && t > move.as[1] && t < move.as[2], letter = other ? move.as[0] : me.letter, body = { ...look, ...move.gun && { gun: true }, ...other && { blade: null } };
    if (move.ghost && !calm && t > move.ghost[0] && t < move.ghost[1]) for (let n = 3; n > 0; n--) { const past = Math.max(0, t - n * .028), dx = (along(move.path, t, 1) - along(move.path, past, 1)) * me.way, dy = along(move.path, t, 2) - along(move.path, past, 2); if (Math.abs(dx) + Math.abs(dy) > 2) stamp(letter, ...frame, x - dx, Math.max(0, me.up - dy), { ...body, ghost: ['#ffe45e', '#ff8a3c', '#c42f45'][n - 1] }); }
    // A ring that turns around the body, half behind it and half in front.
    const ring = back => {
      if (!move.whirl || t < move.whirl[0] || t > move.whirl[1]) return;
      const [, , near, light, dark] = move.whirl, y = FLOOR - me.up - 32;
      for (let k = 0; k < 40; k++) for (const half of [0, 3.142]) { const a = t * (calm ? 7 : 28) - k * .06 + half, s = 6 * (1 - k / 40) + 1; if (Math.sin(a) < 0 === back) box(calm ? light : k < 12 ? '#ffffff' : k < 26 ? light : dark, x + Math.cos(a) * near - s / 2, y + Math.sin(a) * near * .3 - s / 2, s, s); }
    };
    ring(true); stamp(letter, ...frame, x, me.up, { ...body, face: move.whirl && !calm && Math.floor(t * 18) % 2 ? -me.face : me.face }); ring(false);
    for (const [a, b, dx, up, long, angle, color, wide] of move.slashes || []) if (t > a && t < b) slash(part(t, a, b), x + dx * me.face, FLOOR - me.up - up, long, angle * me.face, calm ? '#ffe45e' : color, wide);
  }
  // Standing ready for the finish, with light gathering.
  function drawReady(x, look) {
    const { me, final } = game, k0 = final.age;
    if (final.phase === 'fail') { stamp(me.letter, 'shock', poses.shock, x, me.up, { ...look, mood: 'shock' }); return; }
    for (let i = 0; i < 18; i++) { const k = ((k0 + 1) * 1.6 + i / 18) % 1, a = i * 2.4, r = (1 - k) * 60; box(i % 3 ? '#ffe45e' : '#ffffff', x + Math.cos(a) * r, FLOOR - me.up - 34 + Math.sin(a) * r, 3, 3); }
    const blow = ['punch', 'kick', 'upper'][final.i % 3]; stamp(me.letter, ...final.i ? [blow, poses[blow]] : ['brace', poses.brace], x, me.up, look);
  }
  function drawShot(shot, x) {
    const way = Math.sign(shot.vx), { y } = shot, t = game.clock;
    if (shot.look === 'cork') { box('#140d1a', x - 7, y - 5, 14, 10); box('#c08a4c', x - 6, y - 4, 12, 8); box('#e6b77a', x - 6, y - 4, 12, 3); for (let i = 1; i < 4; i++) box('#ffffff', x - way * (8 + i * 7), y - 1, 4, 2); }
    else if (shot.look === 'beam') { for (let i = 0; i < 9; i++) box(i < 3 ? '#ffffff' : i < 6 ? '#fff0b8' : '#ffce5a', x - way * i * 9 - 5, y - 6 + i * .5, 11, 12 - i); }
    else if (shot.look === 'crown') { const s = Math.floor(t * 14) % 2; for (const [c, g1] of [['#140d1a', 1], ['#ffce5a', 0]]) { box(c, x - 7 - g1, y - 1 - g1, 14 + g1 * 2, 5 + g1 * 2); for (const dx of [-7, -2, 3]) box(c, x + dx - g1, y - 6 + s - g1, 4 + g1 * 2, 6 + g1 * 2); } box('#ff5fb8', x - 1, y, 3, 3); }
    else if (shot.look === 'star') Zodiac.drawStar(shot, x);
    else if (shot.look === 'guard') stamp(sidePawn(), ...running(t * 9), x, FLOOR - y, { face: way, mood: 'mad' });
    else { g().save(); g().translate(Math.round(x), Math.round(y)); g().rotate(Math.floor(t * 12) * .8 * way); box('#140d1a', -9, -7, 18, 14); box('#b8542f', -8, -6, 16, 12); box('#e08a5a', -8, -6, 16, 3); g().restore(); }
  }
  const sidePawn = () => 'P';
  function drawFluid(x, look) {
    const { me, clock } = game, deck = Math.max(0, ...game.stage.decks.filter(([left, wide, up]) => Math.abs(me.x - left - wide / 2) < wide / 2 && me.up >= up - 2).map(item => item[2]));
    if (me.act === 'roll') {
      // Eight steps to a turn, like hand-drawn frames.
      const turn = k => Math.floor(clamp(k) * 8) / 8 * 6.283 * me.face, k = me.t / Move.ROLL;
      if (!progress.settings.calm) for (let i = 2; i > 0; i--) if (k > i * .1) bend(x - me.face * i * 13, me.up, 23, .92, .92, turn(k - i * .1), () => stamp(me.letter, 'tuck', poses.tuck, x - me.face * (i * 13 + 9), me.up, { ...look, blade: null, ghost: ['#7de8ff', '#4a78ff'][i - 1] }));
      bend(x, me.up, 23, .92, .92, turn(k), () => stamp(me.letter, 'tuck', poses.tuck, x - me.face * 9, me.up, { ...look, blade: null }));
      return true;
    }
    if (blowOf(me)) { drawBlow(x, look); return true; }
    // A somersault on the second jump.
    const flip = (clock - (me.flipAt ?? -9)) / .32;
    if (!me.act && me.up > deck + 1 && flip < 1) { bend(x, me.up, 26, 1, 1, Math.floor(clamp(flip) * 8) / 8 * 6.283 * me.face, () => stamp(me.letter, 'tuck', poses.tuck, x - me.face * 6, me.up, { ...look, blade: null })); return true; }
    let frame = null;
    if (me.up > deck + 1 || me.vy > 0) { const top = Move.lift(progress.room.tune); frame = me.vy > 0 ? between('upper', 'flip', 1 - me.vy / top) : between('flip', 'dive', -me.vy / 300); }
    else if (me.skid) frame = ['hurt', poses.hurt];
    else if (Math.abs(me.vx) > 22) { frame = running(me.step); if (me.running && !progress.settings.calm) for (let n = 2; n > 0; n--) stamp(me.letter, ...running(me.step - n * .4), x - me.face * n * 10, me.up, { ...look, blade: null, ghost: ['#7de8ff', '#4a78ff'][n - 1] }); }
    if (!frame && input.low && !me.act) frame = ['crouch', poses.crouch];
    if (me.act || game.phase === 'won') frame = null;
    const landed = 1 - (clock - (me.squash ?? -9)) / .13, popped = 1 - (clock - (me.pop ?? -9)) / .14;
    const flat = landed > 0 ? 1 + landed * .2 : popped > 0 ? 1 - popped * .16 : 1;
    if (!frame && flat === 1) return false;
    if (me.act) return false;
    frame ||= between('idle', 'brace', .5);
    bend(x, me.up, 0, flat, 2 - flat, 0, () => stamp(me.letter, ...frame, x, me.up, look));
    return true;
  }
  function drawHero() {
    const { me, clock } = game, x = me.x - game.cam, look = { face: me.face, mood: me.act === 'hurt' || me.act === 'down' ? 'hurt' : game.phase === 'won' ? 'happy' : 'mad', blade: game.blade };
    let frame;
    if (me.act !== 'down') shadow(x, 18 - me.up * .08);
    if (game.final) return drawReady(x, look);
    if (me.act === 'combo') return drawCombo(x, look);
    if (me.act === 'block') {
      // A curved guard in front: white while it can still parry.
      const sharp = parrying(), y = FLOOR - me.up - 36; stamp(me.letter, 'brace', poses.brace, x, me.up, look);
      for (let i = -7; i <= 7; i++) { const a = i / 7 * 1.15, r = 27; box('#140d1a', x + Math.cos(a) * r * me.face - 2, y + Math.sin(a) * r * 1.25 - 2, 5, 6); box(sharp ? '#ffffff' : i % 2 ? '#7de8ff' : '#4a9dff', x + Math.cos(a) * r * me.face - 1, y + Math.sin(a) * r * 1.25 - 1, 3, 4); }
      return drawShield(x, y);
    }
    if (fluid()) {
      const hidden = !progress.settings.calm && clock - (me.hurtAt ?? -9) < 2 && me.inv > 0 && me.act !== 'roll' && me.act !== 'hurt' && Math.floor(clock * 14) % 2;
      if (hidden ? blowOf(me) : drawFluid(x, look)) { drawShield(x, FLOOR - me.up - 36); return; }
    }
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
    if (me.act === 'leap' || me.act === 'charge') for (let i = 3; i > 0; i--) stamp(me.letter, ...frame, x - me.face * i * (me.act === 'charge' ? 15 : 3), me.up + (me.act === 'leap' ? -i * 9 * (me.t < .2 ? 1 : -1) : 0), { ...look, ghost: ['#ffe45e', '#ff8a3c', '#c42f45'][i - 1] });
    if (!(fluid() && (progress.settings.calm || clock - (me.hurtAt ?? -9) >= 2)) && me.inv > 0 && me.inv < 5 && me.act !== 'hurt' && Math.floor(clock * 14) % 2 && !['leap', 'charge'].includes(me.act)) { /* Blinks while safe. */ } else stamp(me.letter, ...frame, x, me.up, look);
    const y = FLOOR - me.up - 36;
    if (me.act === 'jab' && me.t > jabs[me.chain].at - .03 && me.t < jabs[me.chain].at + .13) slash(part(me.t, jabs[me.chain].at - .03, jabs[me.chain].at + .13), x + me.face * 28, y, me.chain === 2 ? 74 : 52, [.35, -.5, -1.2][me.chain] * me.face, game.blade ? game.blade[2] : '#fff', me.chain === 2 ? 7 : 4);
    if (me.act === 'fork') for (const way of [1, -1]) for (const dy of [-9, 0, 9]) slash(part(me.t, .06, .3), x + way * 40, y + dy, 66, way * dy * .02, dy ? '#ffe45e' : '#fff', 5);
    drawShield(x, y);
  }
  function drawEffects() {
    const { cam, clock } = game; Zodiac.drawMarks(game, progress.settings.calm);
    for (const shot of game.shots) {
      const x = shot.x - cam, way = Math.sign(shot.vx);
      if (shot.look) { drawShot(shot, x); continue; }
      if (shot.arrow) { Zodiac.drawArrow(shot, x); continue; }
      if (shot.wave) { for (let i = 0; i < 4; i++) box(['#fff', '#ffe45e', '#ff9d2e', '#8a5a4c'][i], x - way * i * 5 - 2, FLOOR + 3 - (14 - i * 3), 5, 14 - i * 3); }
      else if (shot.brick) { box('#140d1a', x - 9, shot.y - 7, 18, 14); box(shot.mine ? '#ffe45e' : '#b8542f', x - 8, shot.y - 6, 16, 12); box('#e08a5a', x - 8, shot.y - 6, 16, 3); }
      else { disc('#140d1a', x, shot.y, 5); disc(shot.mine ? '#7de8ff' : '#ffce5a', x, shot.y, 4); box('#fff', x - 1, shot.y - 2, 2, 2); box(shot.mine ? '#7de8ff' : '#ff9d2e', x - way * 11, shot.y - 1, 7, 2); }
    }
    for (const fx of game.fx) {
      const x = fx.x - cam, at = fx.at + (fx.late || 0), age = clock - at;
      if (fx.kind === 'spark') { spark(clock, at, x, fx.y, fx.size || 1); if (fluid() && age > .05) debris(clock, at + .05, x, fx.y, 7, age < .16 ? ['#ffffff', '#ffe45e'] : age < .28 ? ['#ff9d2e', '#ffe45e'] : ['#b8331f', '#6b2230'], { speed: 110, life: .4, size: 2.4, lift: .8 }); }
      else if (fx.kind === 'puff') puffs(age, x, fx.y, fx.way);
      else if (fx.kind === 'bolt') bolt(age, x, fx.y, fx.x2 - cam, fx.y2, '#a78bff');
      else if (fx.kind === 'flame' && age < .4) flames(age * 1.5, x, fx.y + 20, 1.3 - age * 2, 12);
      else if (fx.kind === 'gust' && age < .5) gust(age, x + fx.way * age * 90, fx.y, 1 + age * .5, 1 - age);
      else if (fx.kind === 'frost' && age < .45) for (let i = 0; i < 10; i++) { const a = i * .628, r = (8 + (1 - (1 - age / .45) ** 2) * 30) * (fx.size || 1), s = 6 * (1 - age / .45) + 1; box(i % 2 ? '#ffffff' : '#7de8ff', x + Math.cos(a) * r - s / 2, fx.y + Math.sin(a) * r - s / 2, s, s); }
      else if (fx.kind === 'boom') { boom(clock, at, x, fx.y, fx.size); debris(clock, at, x, fx.y, 16, ['#ffe45e', '#ff9d2e', '#8a5a4c'], { speed: 130, life: .8, size: 4 }); }
      else if (fx.kind === 'wood') debris(clock, at, x, fx.y, 20, ['#7a4e2c', '#b07a45', '#5b3a22'], { speed: 120, life: .8, size: 5 });
      else if (fx.kind === 'dust') debris(clock, at, x, fx.y, 9, ['#8a7a88', '#c9b9cc'], { speed: 60, life: .4, size: 3 });
      else if (fx.kind === 'ring' && age >= 0 && age < .35) for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, r = 8 + age * 170; box(fx.color, x + Math.cos(a) * r, fx.y + Math.sin(a) * r * .6, 3, 3); }
    }
    if (!game.chance) for (const word of game.words) { const age = clock - word.at; if (age < .8) text(word.line, clamp(word.x - cam, edge() + 16, W - edge() - 16), word.y - 20 * (1 - (1 - Math.min(1, age * 2.4)) ** 2), word.size, word.look); }
    game.fx = game.fx.filter(fx => clock - fx.at - (fx.late || 0) < 1.3);
    game.words = game.words.filter(word => clock - word.at < .8);
  }
  function drawHud() {
    const { me, stage, phase, time, clock } = game, left = edge() + 6, boss = game.foes.find(foe => foe.boss);
    box('#fff', left, 7, 92, 11); box('#140d1a', left + 1, 8, 90, 9); const full = 88 * me.hp / me.max; if (me.trail > me.hp) box('#ffb52e', left + 2, 9, 88 * clamp(me.trail / me.max), 7); box(me.hp < me.max * .3 && clock % .4 < .2 ? '#ffffff' : me.hp < me.max * .3 ? '#ff5f6d' : '#6ee79a', left + 2, 9, full, 7); box('#eaffdf', left + 2, 10, full, 1);
    text('LV ' + (stage.room ? progress.room.level : hero.level), left, 26, 1, {}, 0);
    if ((stage.room || fluid()) && !game.final) { disc('#140d1a', left + 47, 26, 5); disc('#ffce5a', left + 47, 26, 4); box('#fff3c4', left + 45, 24, 1, 4); text(String(Coins.have() + game.purse), left + 55, 26, 1, {}, 0); }
    // The tea and the bubble wrap that are left.
    if (game.tea) { box('#140d1a', left + 97, 8, 11, 9); box('#ffffff', left + 98, 9, 7, 7); box('#ff5f6d', left + 98, 9, 7, 2); box('#ffffff', left + 106, 11, 1, 3); }
    for (let i = 0; i < (me.wrap || 0); i++) { const a = clock * 2 + i * 2.1, x = me.x - game.cam + Math.cos(a) * 21, y = FLOOR - me.up - 34 + Math.sin(a) * 26; disc('#2a66d8', x, y, 5); disc('#bff0ff', x, y, 4); box('#ffffff', x - 2, y - 2, 2, 2); }
    if ((me.breath ?? 1) < 1) { box('#140d1a', left, 19, 62, 4); box(clock < (me.tired ?? -9) ? '#ff5f6d' : '#7de8ff', left + 1, 20, 60 * me.breath, 2); }
    if (me.parries && clock - me.parryAt < 7) for (let i = 0; i < 3; i++) { box('#140d1a', left + 67 + i * 9, 18, 7, 7); box(i < me.parries ? '#ffffff' : '#4a3a5a', left + 68 + i * 9, 19, 5, 5); }
    if (boss) { const w = W - edge() * 2 - 140, x = left + 100; box('#fff', x, 7, w, 11); box('#140d1a', x + 1, 8, w - 2, 9); box('#a3202f', x + 2, 9, w - 4, 7); if (boss.trail > boss.hp) box('#fff6c0', x + 2, 9, (w - 4) * clamp(boss.trail / boss.max), 7); box('#ffb52e', x + 2, 9, (w - 4) * clamp(boss.hp / boss.max), 7); text(boss.boss, x + w, 26, 1, red, 1); }
    if (clock - (game.counterAt ?? -9) < .8 && !game.final && !game.chance) text('COUNTER!', 160, 36, 2, { top: '#fff3c4', bottom: '#ff9d2e', edge: '#140d1a' });
    if (me.ammo > 0 && !game.final) text(String(me.ammo), clamp(me.x - game.cam, edge() + 8, W - edge() - 8), FLOOR - me.up + (game.rise || 0) - 88, 1, ice);
    if (game.hits > 1 && clock - game.hitAt < 1.1 && !(edge() && clock - (game.counterAt ?? -9) < .8) && !game.chance && !game.final && !game.reel) text(game.hits + ' HITS!', left, 42, 2, {}, 0);
    if (phase === 'intro') { if (time < .95) { text(stage.name.toUpperCase(), 160, 66, stage.name.length > 12 ? 2 : 3, stage.kind === 'boss' ? red : {}); if (!stage.room) text(stage.sky ? 'STAR SIGN BOSS' : 'WORLD 1', 160, 48, 1, ice); } else if (!stage.room) text('FIGHT!', 160, 72, 4); }
    if (phase === 'play' && !game.locked && game.wave < stage.waves.length && clock - game.go > .3 && clock % .7 < .45) { const x = W - edge() - 26; text('GO', x - 12, 60, 2, green); for (let i = 0; i < 9; i++) box('#5fd86a', x + 6 + i, 60 - 9 + i, 2, 18 - i * 2); }
    if (phase === 'won') text(stage.sky ? 'STAR SIGN WON!' : stage.kind === 'boss' ? 'WORLD CLEAR!' : 'STAGE CLEAR!', 160, 66, edge() || stage.sky ? 2 : 3, green);
    if (phase === 'lost' && time > .4) text('K.O.', 160, 66, 5, red);
  }
  // On a wide screen the combo list covers the left side, so words move over.
  const stageList = fluid;
  // The name of a mix, under the hit counter and behind the fighters.
  function drawTitle() {
    const { title, clock, chance, final } = game;
    if (final) { if (final.phase === 'fail') text('SO CLOSE!', 160, 60, 3, red); else { const { name } = Combos.ranks[final.size]; text(name + '!', 160, 34, name.length > 7 && edge() ? 2 : 3, red); } }
    else if (chance) { const left = 1 - (clock - (chance.at ?? clock)) / .32; text('GET READY!', 160, 62, 2, ice); box('#140d1a', 119, 77, 82, 6); box('#ffe45e', 120, 78, 80 * clamp(left), 4); if (title && clock - title.at < .8) text(title.line, 160, 40, 1, ice); }
    else {
      const { link } = game.me, left = link && fluid() && learned('final') ? 1 - (clock - link.at) / Combos.LINK : 0;
      if (left > 0) { text(edge() ? 'NOW ANOTHER!' : 'NOW A DIFFERENT COMBO!', edge() ? 160 : 200, 40, 1, green); const x = edge() ? 119 : 159; box('#140d1a', x, 47, 82, 5); box('#5fd86a', x + 1, 48, 80 * clamp(left), 3); }
      if (title && clock - title.at < .9) text(title.line, edge() || !stageList() ? 160 : 200, 66, title.line.length > (edge() ? 14 : 17) ? 1 : 2, ice);
    }
  }
  // The flurry before the final move. Every press that was entered is one blow here, so 30 looks and lasts nothing like 6.
  function drawRush() {
    const { me, final } = game, { size, rush, age } = final, { name, color } = Combos.ranks[size], calm = progress.settings.calm, at = age / rush * size, n = Math.min(size - 1, Math.floor(at)), beat = at - n, side = !calm && n % 2 ? 1 : -1, high = size >= 20 && !calm ? [0, 16, 34, 16][n % 4] : 0;
    box('#0a0512', 0, 0, W, H);
    for (let i = 0; i < 12 + size; i++) box(i % 4 ? color : '#ffffff', W + 60 - (i * 53 + age * (calm ? 120 : 700) * (1 + i % 3 * .5)) % 460, 4 + i * 173 % (H - 34), 26 + i % 4 * 16, 1 + i % 2);
    box('#1d1020', 0, FLOOR, W, H - FLOOR); shadow(160, 24);
    const blow = ['punch', 'kick', 'upper', 'hammer'][n % 4], x = 160 + side * 34;
    stamp(final.foe.letter, 'hurt', poses.hurt, 160 + (calm ? 0 : Math.round(Math.sin(age * 80)) * 2), size >= 20 ? 10 + n % 4 * 5 : 0, { face: -1, mood: 'hurt', white: !calm && beat < .25 ? 1 : 0 });
    if (!calm) stamp(me.letter, blow, poses[blow], 160 - side * 34, high, { face: side, ghost: color });
    stamp(me.letter, blow, poses[blow], x, high, { face: -side, mood: 'mad' });
    for (let i = 0; i < (size >= 20 ? 2 : 1); i++) slash(clamp(beat * 1.2), 160, 104 - high * .4, 90 + size * 4, (n * 1.9 + i * 1.4) % 3.1, i ? color : '#ffffff', 3 + size / 7);
    spark(beat * .12, 0, 160 - side * 4, 108 - high * .5, .8 + size / 40);
    text(name + '!', 160, 28, edge() && name.length > 7 ? 2 : 3, { top: '#ffffff', bottom: color, edge: '#140d1a' }); text(n + 1 + (n ? ' HITS!' : ' HIT!'), 160, 56, 2);
    return calm ? 0 : 2 + size / 10;
  }
  // The score card at the end: which finish, how many blows, and what it paid.
  function drawCard() {
    const { final } = game, { size, slips, coins = 0, demo: shown } = final, { name, color } = Combos.ranks[size], k = part(final.age - final.scene, 0, .2), h = Math.round(74 * k), y = 122 - h / 2;
    box('#140d1af0', 46, y, 228, h); box(color, 46, y, 228, 2); box(color, 46, y + h - 2, 228, 2); if (k < 1) return;
    text(name + '!', 160, 99, 2, { top: '#ffffff', bottom: color, edge: '#140d1a' }); text(size + ' HITS' + (shown ? '' : slips ? '' : '  PERFECT!'), 160, 119, 1, slips || shown ? {} : green);
    if (shown) return text('NOW DO IT YOURSELF!', 160, 142, 1, ice);
    disc('#ffce5a', 104, 142, 7); box('#fff3c4', 101, 138, 2, 7); text('+' + Math.round(coins * part(final.age - final.scene, .2, .8)) + ' COINS', 168, 142, 2);
  }
  // A short knock in the direction of the blow, instead of random shaking.
  function knock() {
    const { kick } = game, age = kick ? game.clock - kick.at : 9;
    return age > .25 || progress.settings.calm ? [0, 0] : [1, .4].map((share, i) => Math.round(-(i ? 1 : kick.way) * kick.size * share * Math.exp(-age * 16) * Math.cos(age * 60)));
  }
  // Draws the moment between the last two steps, then puts everything back.
  function drawBetween(k) {
    const real = [], { cam, rise } = game, near = (now, was) => was !== undefined && Math.abs(now - was) < 20;
    for (const one of movers()) if (near(one.x, one.xWas) && near(one.up || 0, one.upWas || 0)) { real.push([one, one.x, one.up]); one.x = mix(one.xWas, one.x, k); if (one.up !== undefined) one.up = mix(one.upWas, one.up, k); }
    if (near(cam, game.camWas)) game.cam = mix(game.camWas, cam, k);
    if (rise) game.rise = mix(game.riseWas || 0, rise, k);
    try { draw(); } finally { game.cam = cam; game.rise = rise; for (const [one, x, up] of real) { one.x = x; if (up !== undefined) one.up = up; } }
  }
  function draw() {
    Fighters.paint(view, edge(), game.clock, progress.settings.calm, () => {
      if (game.final?.phase === 'super') { const { final } = game; if (final.age < final.rush) return drawRush(); const at = Math.min(final.age, final.scene - .01) - final.rush, shake = final.second ? Finishers.draw(game.me.piece, { ...final.show, edge: edge() }, at) : Fighters.superMove({ ...final.show, edge: edge() }, at); if (final.age >= final.scene) { drawCard(); return 0; } return shake; }
      const [kx, jolt] = knock(), ky = jolt + Math.round(game.rise || 0);
      g().translate(kx, ky);
      // Roof beams, seen on high jumps.
      const open4 = Places[game.stage.id]?.top; if (game.rise > .5 && open4) { box(open4, -20, -180, W + 40, 181); for (let i = 0; i < 30; i++) box('#dff6ff', scatter(i, 2) * W, -scatter(i, 5) * 175, 1, 1); }
      else if (game.rise > .5) { box('#1b0f1e', -20, -180, W + 40, 180); for (let y = -8; y > -180; y -= 26) { box('#5e1c1c', -20, y, W + 40, 8); box('#8c2a24', -20, y, W + 40, 2); } for (let k = Math.floor(game.cam * .8 / 120); k < game.cam * .8 / 120 + 4; k++) box('#3a1722', k * 120 - game.cam * .8, -180, 9, 180); }
      drawScenery();
      if (game.chance) box('rgba(20, 60, 150, .34)', -20, -190, W + 40, H + 210);
      if (game.final) box(`rgba(12, 4, 20, ${(.66 * part(game.final.age, -.6, -.4)).toFixed(2)})`, -20, -190, W + 40, H + 210);
      const dark = clamp(1 - (game.clock - (game.impact?.dark ?? -9)) / .2); if (dark && !progress.settings.calm && !game.final) box(`rgba(10, 4, 26, ${(Math.ceil(dark * 4) * .11).toFixed(2)})`, -20, -190, W + 40, H + 210);
      // A big see-through count behind the fighters.
      if (fluid() && !game.final && !game.chance && !game.reel && game.hits > 2 && game.clock - game.hitAt < 1.1) { const c = g(), age = game.clock - game.hitAt; c.save(); c.globalAlpha = .34 * Math.min(1, (1.1 - age) * 3); text(String(game.hits), 262, 74 + Math.round(game.rise || 0) * -1, age < .06 && !progress.settings.calm ? 10 : 8, { top: '#ffffff', bottom: aura()[0], edge: 'rgba(0, 0, 0, 0)', dark: 'rgba(0, 0, 0, 0)' }); c.restore(); }
      for (const fx of game.fx) if (fx.kind === 'shard') shards(game.clock - fx.at, fx.x - game.cam, fx.y, fx);
      g().translate(-kx, -ky); drawTitle(); g().translate(kx, ky);
      game.foes.filter(foe => foe.gone).forEach(drawFoe); game.foes.filter(foe => !foe.gone).forEach(drawFoe);
      // The family comes to celebrate when the boss falls.
      if (game.phase === 'won' && game.stage.kind === 'boss') Fighters.kit.guests(1.5 + game.time * 1.4, true, [0, 1, 2, 3]);
      drawAura(); drawHero(); drawEffects(); foreground(game.clock, game.phase === 'won'); g().translate(-kx, -ky); drawHud();
      return game.shake;
    });
    if (!fluid()) game.skills.forEach((skill, i) => { const button = dialog.querySelector(`[data-act=skill${i}]`), left = skill ? game.me.wait[i] / waitOf(skill) : 0, seen = Math.ceil(left * 40) / 40; if (button.seen !== seen) { button.seen = seen; button.style.setProperty('--wait', seen * 100 + '%'); button.classList.toggle('waiting', seen > 0); } });
    if (game.stage.room || fluid()) showTips();
    node('brawl-help').hidden ||= game.wave > 0 || fluid() && game.stage.kind === 'boss' || (Boolean(game.stage.room) || fluid()) && !game.reel && (game.clock > 9 || Boolean(game.me.link || game.chance) || game.clock - (game.counterAt ?? -9) < .8);
  }
  // Lights up how far along each combo is, the finish button, and the rest of the quick card.
  function showTips() {
    if (!fluid()) return;
    const { me, log, clock, chance } = game, quick = dialog.querySelector('[data-act=quick]'), rest = Math.ceil(clamp((me.quickAt - clock) / QUICK) * 20) * 5;
    dialog.querySelector('[data-act=ult]').classList.toggle('ready', Boolean(chance));
    if (quick.seen !== rest) { quick.seen = rest; quick.style.setProperty('--wait', rest + '%'); }
    for (const row of node('combo-tips').children) { const n = me.last && clock - me.last.at < .5 && Combos.byId[me.last.id].keys === row.keys ? 9 : Combos.steps(log, clock, row.keys); if (row.seen !== n) { row.seen = n; row.classList.toggle('lit', n === 9); [...row.querySelectorAll('i')].forEach((item, i) => item.classList.toggle('on', i < n)); } }
  }
  const STEP = 1 / 180, SLOW = .35;
  let owed = 0;
  function frame(now) {
    if (!game) return;
    frameId = requestAnimationFrame(frame);
    const seconds = Math.min(.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (game.paused) return;
    readInput();
    // Fixed steps, so the fight plays the same on every screen.
    owed += seconds * (game.chance ? SLOW : 1);
    while (owed >= STEP && game) { owed -= STEP; step(STEP); }
    if (game) drawBetween(owed / STEP);
  }
  // While the pause screen is up, nothing behind it can be reached.
  function cover(on) { node('brawl-pause').hidden = !on; for (const part of [dialog.querySelector('.controls'), node('room-bar'), node('brawl-stop')]) if (part) part.inert = on; }
  // A phone held upright is asked to turn. A web page cannot turn it, and some phones are locked, so playing upright stays possible.
  const tall = matchMedia('(orientation: portrait) and (pointer: coarse) and (max-width: 600px)');
  let upright = false, turning = false; try { upright = sessionStorage.getItem('yab-upright') === '1'; } catch { /* It asks again next time. */ }
  function askTurn() {
    const ask = Boolean(game) && tall.matches && !upright, page = node('brawl-turn'); if (page.hidden === !ask) return;
    if (ask) { turning = !game.paused; pauseStage(true); page.hidden = false; node('brawl-pause').inert = true; page.querySelector('button').focus(); return; }
    page.hidden = true; node('brawl-pause').inert = false; if (game && turning) pauseStage(false);
  }
  tall.addEventListener('change', askTurn);
  node('brawl-turn').querySelector('button').addEventListener('click', () => { upright = true; try { sessionStorage.setItem('yab-upright', '1'); } catch { /* Fine for now. */ } askTurn(); });
  function pauseStage(on = !game?.paused) {
    if (!on && !node('brawl-turn').hidden) return;
    if (!game || game.phase === 'won' || game.phase === 'lost') return;
    game.paused = on; letGo(); cover(on); if (on) dialog.dispatchEvent(new Event('repaint'));
    if (on) { node('brawl-resume').focus(); node('brawl-pause').scrollTop = 0; } else { last = performance.now(); dialog.focus(); }
  }
  function quit() { Sound.hush(); game = null; Fighters.setCoat(''); askTurn(); cancelAnimationFrame(frameId); letGo(); if (dialog.open) dialog.close(); }

  // --- After a stage ---
  function finish(won) {
    const { stage, index, me, xp, clock } = game, first = won && !hero.stars[stage.id], total = xp + (won ? stage.xp : 0);
    let item = '', pays = game.purse ? [['Picked up', game.purse]] : [];
    if (won) {
      const stars = 1 + (me.hp >= me.max / 2 ? 1 : 0) + (clock <= stage.par ? 1 : 0);
      item = first && stage.first ? stage.first : stage.prize && Math.random() < .25 ? stage.prize : Loot.roll(hero, stage.kind === 'boss');
      for (const coin of game.coins) game.purse += coin.value; for (const bag of game.bags) game.found.push(bag.id); game.coins = []; game.bags = [];
      pays = wages(first, Math.max(0, stars - (hero.stars[stage.id] || 0))); deed('clear'); if (!game.struck) deed('clean');
      hero.stars[stage.id] = Math.max(stars, hero.stars[stage.id] || 0); game.earned = stars;
      if (first && index + 1 < stages.length) hero.at = index + 1;
    }
    const stars = game.earned || 0, { found, bounties } = game;
    quit(); settle({ stage, index, won, first, stars, total, gear: [...found, item].filter(Boolean), pays, bounties });
  }
  function settle({ stage, index, won, first, stars = 0, total, gear = [], pays = [['Mission', Coins.prices.stage(index)]], bounties = [] }) {
    const before = hero.level, ups = Loot.learn(hero, total), got = gear.map(id => Loot.take(hero, id)), spares = got.filter(one => one.spare), found = got.at(-1);
    for (const { id } of spares) pays.push(['Sold a spare', Shop.spare(id)]);
    const coins = pays.reduce((sum, row) => sum + row[1], 0); if (coins) Coins.pay(coins);
    keep(); open();
    const box = node('reward');
    node('reward-title').textContent = won ? stage.kind === 'chest' ? 'The chest is open!' : stage.sky ? stage.name + ' is beaten!' : stage.kind === 'boss' ? 'World 1 complete!' : stage.name + ' cleared!' : 'Knocked out';
    node('reward-stars').textContent = won && stars ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
    node('reward-stars').hidden = !stars;
    node('reward-xp').textContent = '+' + total + ' XP' + (ups ? '. Level up! You are now level ' + hero.level + '.' : '. ' + (Loot.need(hero.level) - hero.xp) + ' more for level ' + (hero.level + 1) + '.');
    node('reward-pay').replaceChildren(...[...pays, ...bounties.map(({ text, coins }) => ['Bounty: ' + text, coins])].map(([name, value]) => make('li', { textContent: name + ' ' }, make('b', { textContent: '+' + value }))), ...(coins ? [make('li', { className: 'sum', textContent: 'Now you have ' }, make('b', { textContent: Coins.have().toLocaleString('en-US') + ' coins' }))] : []));
    node('reward-item').replaceChildren(...[...new Set(gear)].map(id => card(id)));
    node('reward-note').textContent = got.length > 1 ? got.length + ' pieces of gear! New ones go into empty slots.' : found ? found.spare ? 'Already at its best, so the shop bought it.' : found.fresh ? found.worn ? 'New! Equipped for you.' : 'New! Put it on in Gear.' : 'Another copy. It is now level ' + found.level + ', 10% stronger.' : won ? 'No item this time. Repeats drop one about half the time.' : 'You keep the XP. ' + (stage.hint ? stage.hint : stage.kind === 'boss' ? progress.room.old ? 'Watch for the red ! and jump. Hit hard when it is dizzy.' : 'Watch where it glows. Eyes: a charge. Crown: a jump. Fist: bricks. Feet: a shockwave. Parry it, or let it hit the wall, and it gets dizzy.' : progress.room.old ? 'Jump when you see a red ! over an enemy.' : 'Block, roll or hit first when you see a red ! over an enemy.');
    if (ups && !progress.room.old) { const fresh = Combos.book[progress.room.piece].filter(move => move.level > before + AHEAD && move.level <= hero.level + AHEAD).map(move => move.name); for (const [id, name] of [['double', 'Double Jump'], ['airroll', 'Barrel Roll'], ['final', 'Final Moves']]) if (Combos.levels[id] > before + AHEAD && Combos.levels[id] <= hero.level + AHEAD) fresh.push(name); if (fresh.length) node('reward-note').textContent += ' You learned: ' + fresh.join(', ') + '!'; }
    node('reward-again').hidden = stage.kind === 'chest'; node('reward-again').firstChild.textContent = won ? 'Play again' : 'Try again';
    node('reward-again').onclick = () => { box.close(); start(index); };
    if (!box.open) box.showModal();
    Sound.play(found ? 'unlock' : won ? 'rise' : 'boo');
    (won ? node('reward-map') : node('reward-again')).focus({ preventScroll: true }); box.scrollTop = 0;
  }
  // game.js calls this when the chest puzzle is solved.
  function chestOpened() {
    const index = stages.findIndex(stage => stage.kind === 'chest'), stage = stages[index], first = !hero.stars[stage.id];
    hero.stars[stage.id] = 3;
    if (first) { hero.at = index + 1; settle({ stage, index, won: true, first, total: stage.xp, gear: [stage.first] }); } else { keep(); open(); }
  }

  // --- Item cards ---
  const hues = { o: '#140d1a', w: '#ffffff', s: '#aeb8cc', g: '#ffce5a', b: '#7a4e2c', k: '#d9a86a', r: '#ff4b5f', c: '#7de8ff', u: '#4a78ff', v: '#5fd86a', p: '#a45cff' };
  const itemIcon = (id, hidden) => art(items[id].art, hidden);
  function art(rows, hidden) {
    const canvas = make('canvas', { width: 12, height: 12 }), c = canvas.getContext('2d');
    rows.split('|').forEach((row, y) => [...row].forEach((dot, x) => { if (dot === '.') return; c.fillStyle = hidden ? '#2b1f38' : hues[dot]; c.fillRect(x, y, 1, 1); }));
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
    node('gear-count').textContent = 'Level ' + hero.level + ' hero. ' + found + ' of ' + Object.keys(items).length + ' items found.';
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
    node('quest-level').textContent = 'Level ' + hero.level + ' · ' + Object.values(hero.stars).reduce((sum, n) => sum + n, 0) + ' of ' + stages.length * 3 + ' stars · ' + Object.keys(hero.own).length + ' of ' + Object.keys(items).length + ' items · ' + Coins.have().toLocaleString('en-US') + ' coins';
    node('stops').replaceChildren(...stages.map((stage, i) => {
      const button = make('button', { type: 'button', className: stage.kind + (Loot.open(hero, i) ? hero.stars[stage.id] ? ' done' : ' new' : ' shut'), textContent: Loot.open(hero, i) ? stage.sky ? '♐\uFE0E' : stage.kind === 'boss' ? '♜' : stage.kind === 'chest' ? '?' : String(stages.slice(0, i + 1).filter(other => other.kind === 'fight').length) : '✕' });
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
    const road = stages.filter(stage => !stage.sky).map(stage => stage.at);
    // A trail of stars leads up to the star signs, which float on a cloud.
    for (const { at: [x, y] } of stages.filter(stage => stage.sky)) { const [fx, fy] = road.at(-1); for (let k = .28; k < .8; k += .09) { const px = mix(fx, x, k), py = mix(fy, y, k) - Math.sin(k * Math.PI) * 16; fill('#ffe9a8', px - 2, py, 5, 1); fill('#ffe9a8', px, py - 2, 1, 5); } for (const [dx, dy, r] of [[-22, 14, 8], [-10, 17, 11], [6, 18, 12], [20, 14, 8]]) { ball('#8a74c4', x + dx, y + dy + 2, r); ball('#efe6ff', x + dx, y + dy, r - 1); } }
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
    const hop = far > 1 ? Math.abs(Math.sin(now / 70)) * 5 : Math.abs(Math.sin(t * 3)) * 2, mark = Fighters.kit.icon(progress.room.old ? 'N' : progress.room.piece.toUpperCase());
    c.globalAlpha = .4; disc('#000', walk.x, walk.y - 16, 7, c); c.globalAlpha = 1; c.drawImage(mark, Math.round(walk.x) - 13, Math.round(walk.y - 46 - hop), 26, 33);
  }

  // --- Wiring ---
  const lean = event => {
    const area = pad.getBoundingClientRect(), dx = event.clientX - area.x - area.width / 2, dy = event.clientY - area.y - area.height / 2;
    if (!game || !fluid()) { stick = Math.abs(dx) < 7 ? 0 : Math.sign(dx); pad.style.setProperty('--lean', stick); return; }
    // Four ways. Moving from one into the next counts as a new press, so down then side works in one slide.
    const was = lean4, tall = Math.abs(dy) / area.height > Math.abs(dx) / area.width;
    lean4 = Math.hypot(dx / area.width, dy / area.height) < .13 ? '' : tall ? dy < 0 ? 'jump' : 'down' : dx < 0 ? 'left' : 'right';
    stick = lean4 && Math.abs(dx) > area.width * .13 ? Math.sign(dx) : 0;
    pad.style.setProperty('--lean', lean4 === 'left' ? -1 : lean4 === 'right' ? 1 : 0); pad.style.setProperty('--dip', lean4 === 'jump' ? -1 : lean4 === 'down' ? 1 : 0);
    if (lean4 && lean4 !== was) pressAct(lean4);
    touchJump = lean4 === 'jump';
  };
  pad.addEventListener('pointerdown', event => { event.preventDefault(); lean4 = ''; pad.setPointerCapture(event.pointerId); lean(event); });
  pad.addEventListener('pointermove', event => { if (event.buttons) lean(event); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(type, () => { stick = 0; if (lean4 === 'jump') touchJump = false; lean4 = ''; pad.style.setProperty('--lean', 0); pad.style.setProperty('--dip', 0); });
  dialog.querySelectorAll('[data-act]').forEach(button => {
    const act = button.dataset.act;
    button.addEventListener('pointerdown', event => { event.preventDefault(); pressAct(act); if (act === 'hit') touchHit = true; if (act === 'jump') touchJump = true; if (act === 'block') { touchBlock = true; try { button.setPointerCapture(event.pointerId); } catch { /* Not a real finger. */ } } });
    if (act === 'block') for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => { touchBlock = false; });
    if (act === 'hit' || act === 'jump') for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, () => { if (act === 'hit') touchHit = false; else touchJump = false; });
    // Screen readers and switch controls send a click without a pointer. The menu click sound stays out of fights.
    button.addEventListener('click', event => { event.stopPropagation(); if (!event.detail) pressAct(act); });
  });
  dialog.addEventListener('contextmenu', event => event.preventDefault());
  dialog.addEventListener('keydown', event => {
    // The browser would close the window by itself on a second Escape.
    if (event.key === 'Escape') { event.preventDefault(); if (!event.repeat) pauseStage(); return; }
    if (event.key.toLowerCase() === 'p') { event.preventDefault(); if (!event.repeat) pauseStage(); return; }
    const act = actFor(event.key);
    if (!act || !game || game.paused) return;
    event.preventDefault();
    if (event.repeat) return;
    keysDown.add(act); pressAct(act);
  });
  dialog.addEventListener('keyup', event => keysDown.delete(actFor(event.key)));
  dialog.addEventListener('cancel', event => { event.preventDefault(); pauseStage(); });
  // A phone's Back button can still close it. The fight comes back, paused.
  dialog.addEventListener('close', () => { if (game && !dialog.open) { dialog.showModal(); pauseStage(true); } });
  node('brawl-stop').addEventListener('click', () => pauseStage(true));
  node('brawl-resume').addEventListener('click', () => pauseStage(false));
  // Leaving keeps the coins and the gear that were picked up.
  node('brawl-leave').addEventListener('click', () => { const { purse, found } = game; quit(); const coins = found.map(id => Loot.take(hero, id)).reduce((sum, one) => sum + (one.spare ? Shop.spare(one.id) : 0), purse); if (found.length) keep(); if (coins) Coins.pay(coins); else save(); open(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && game) pauseStage(true); });
  addEventListener('blur', () => { if (game) letGo(); });
  node('reward-map').addEventListener('click', () => node('reward').close());
  node('reward-gear').addEventListener('click', () => { node('reward').close(); openGear(); });
  node('go-gear').addEventListener('click', openGear);
  node('gear-back').addEventListener('click', open);
  // step lets the benchmark play whole stages faster than real time.
  // Switching between old and new moves starts from a standstill.
  function settleMoves() { if (!game) return; if (game.reel) return stopReel(); closeFinal(); Object.assign(game, { title: null, chance: null, final: null, supplyIn: 12, crates: game.crates.filter(crate => !crate.supply) }); input.combo = null; game.log.length = 0; Object.assign(game.me, { act: '', inv: 0, vx: 0, jumps: 0, skid: 0, hold: 0, first: null, link: null, last: null, dash: 0, running: false, breath: 1, tired: -9, aimAt: -9, parries: 0, guardAt: -9, nap: 0, ammo: 0, power: '', beat: 0, wait: [0, 0, 0] }); }
  return { art, effects, keep, wages, level, AHEAD, demo, reel, open, chestOpened, start, step, input, settle: settleMoves, dress, press: pressAct, sign4, spoken, edge, pause: () => pauseStage(true), show: () => drawBetween(1), get hero() { return hero; }, get game() { return game; }, reload() { hero = Loot.load(progress.quest); } };
})();
