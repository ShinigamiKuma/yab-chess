// Match flow, menus, scoring and saves. Chess rules come from rules.js and are never bent here:
// hype, crowd points and powers sit beside the chess, not inside it.
const $ = id => document.getElementById(id);
const board = $('board'), world = $('world');
const pieceNames = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const pieceMoves = { p: 'one step forward', n: 'jumps in an L', b: 'diagonal, any distance', r: 'straight, any distance', q: 'any way, any distance', k: 'any way, but only ONE step' };
const capital = text => text[0].toUpperCase() + text.slice(1);
const pieceValue = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const powerCost = { insight: 30, rewind: 45 };
arenas.void = { name: 'The Back Room', sky: '#0d0616', wall: '#23122f', trim: '#5b1a63', accent: '#ff4d8d', light: '#a487b8', dark: '#43254f', edge: '#160a20' };
arenas.dojo.accent = '#ffb45e';

// --- Saved progress ---
const store = 'yab-movement-room'; // Its own save, so the real game's progress is never touched.
const blank = () => ({ coins: 1000, beaten: 0, best: {}, stars: {}, prizes: {}, legends: {}, brain: {}, skin: 'classic', settings: { music: true, effects: true, dots: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, scan: false, flat: false, fine: false, fights: 'all', taunts: true }, match: null });
const progress = blank();
try {
  const saved = JSON.parse(localStorage.getItem(store) || localStorage.getItem('yab-chess-ultimate') || '{}');
  Object.assign(progress, saved, { settings: { ...progress.settings, ...saved.settings } });
} catch { /* The game still works when a browser blocks storage. */ }
// Everyone starts with a random character and nickname.
if (!People.valid(progress.look)) progress.look = People.roll();
if (Names.clean(progress.name).length < 2) progress.name = Names.random();
progress.shop = Shop.load(progress.shop);
// One 3,000-coin gift with this version, once per player. The flag is saved with the player, so it never repeats.
function gift2027() { progress.once ||= {}; if (progress.once.coins3000) return; progress.once.coins3000 = 1; progress.coins = (progress.coins || 0) + 3000; save(); }
// Yogi: once per player, 10,000 coins and the 3D hero at level 25. Saved with the player, so it never repeats.
function yogiGift() {
  if (!progress || !["YOGI", "YOGI BEAR"].includes(String(progress.name || "").trim().toUpperCase())) return;
  progress.once ||= {}; if (progress.once.yogi25) return; progress.once.yogi25 = 1;
  progress.coins = (progress.coins || 0) + 10000;
  const old = progress.world && typeof progress.world === "object" ? progress.world : {};
  const hero = old.hero && typeof old.hero === "object" ? old.hero : { level: 1, xp: 0, own: {}, worn: { weapon: "", second: "", armor: "", boots: "", amulet: "", card1: "", card2: "" }, stars: {}, dry: 0, bosses: 0, at: 0 };
  if ((hero.level || 1) < 25) { hero.level = 25; hero.xp = 0; }
  progress.world = { ...old, hero }; save();
}
gift2027(); yogiGift();
let nameKey = null;
// The four real portraits belong to the people with reserved names.
const myFace = () => nameKey && family[progress.me] ? 'f' + progress.me : progress.look;
// A guest is saved as plain text here. A signed-in player is saved by vault.js, locked with their password.
function save() { if (!Vault.player) try { localStorage.setItem(store, JSON.stringify(progress)); } catch { /* Nothing to do. */ } Vault.save(); }
// Another player's progress replaces everything, so nothing of the last player is left behind.
function adopt(data) {
  const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value), fresh = blank();
  for (const key of Object.keys(progress)) delete progress[key];
  Object.assign(progress, fresh, data, { settings: { ...fresh.settings, ...(isObject(data.settings) ? data.settings : {}) } });
  progress.coins = Coins.clean(progress.coins); progress.shop = Shop.load(progress.shop); gift2027(); yogiGift();
  for (const key of ['best', 'stars', 'prizes', 'legends', 'brain']) if (!isObject(progress[key])) progress[key] = {};
  progress.beaten = Number.isInteger(progress.beaten) ? Math.min(cast.length, Math.max(0, progress.beaten)) : 0;
  if (!isObject(progress.match) || !Array.isArray(progress.match.moves)) progress.match = null;
  if (!Object.hasOwn(skins, progress.skin)) progress.skin = 'classic';
  if (!People.valid(progress.look)) progress.look = People.roll();
  if (typeof progress.name !== 'string' || Names.clean(progress.name).length < 2) progress.name = Names.random();
  nameKey = null; checkName();
  wearSkin(progress.skin); applySettings(); Quest.reload(); paintTitle();
}

// --- Match state ---
let arena = 'dojo';
let state = Chess.position(), moves = Chess.legal(state), result = '', selected = -1, lastMove = null, hint = null;
let match = null, matchId = 0, past = [], played = [], counts = new Map();
let remaining = { w: 0, b: 0 }, anchor = null, tickedAt = 0;
let animation = Promise.resolve(), pending = null, focusSquare = 60, viewSide = 'w', demoId = 0, forkMarks = [];
const cells = [];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const sideName = side => side === 'w' ? 'White' : 'Black';
const code = move => Chess.name(move.from) + Chess.name(move.to) + (move.promotion || '');
const human = side => match && (match.human === 'both' || match.human === side);
const repeats = () => counts.get(Chess.key(state, moves)) || 0;
const canClaim = () => match && match.mode !== 'trial' && !result && (state.half >= 100 || repeats() >= 3);
const inMatch = () => Boolean(match) && document.body.dataset.screen === 'hud';

// --- The board as 64 buttons: the flat board, and the keyboard and screen reader path for the 3D one ---
for (let index = 0; index < 64; index++) {
  const cell = document.createElement('button'), sprite = document.createElement('canvas');
  cell.className = 'square' + ((index % 8 + (index >> 3)) % 2 ? ' dark' : '');
  cell.append(sprite);
  cell.tabIndex = index === focusSquare ? 0 : -1;
  cell.addEventListener('click', () => choose(index));
  cell.addEventListener('focus', () => { cells[focusSquare].tabIndex = -1; focusSquare = index; cell.tabIndex = 0; if (cell.matches(':focus-visible')) paint(); });
  cell.addEventListener('blur', () => Scene.setMarks(marksNow(-1)));
  cells.push(cell);
  board.append(cell);
}
board.addEventListener('keydown', event => {
  let delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[event.key];
  if (!delta) return;
  event.preventDefault();
  if (viewSide === 'b') delta = -delta;
  const next = focusSquare + delta;
  if (Math.abs(delta) === 1 && next >> 3 !== focusSquare >> 3) return;
  cells[next]?.focus();
});

function marksNow(cursor = document.activeElement?.closest?.('#board') && document.activeElement.matches(':focus-visible') ? focusSquare : -1) {
  const check = Chess.checked(state);
  return {
    last: lastMove, selected, cursor, hint, forked: forkMarks,
    targets: progress.settings.dots && selected >= 0 ? moves.filter(move => move.from === selected) : [],
    check: check ? state.board.indexOf(state.side === 'w' ? 'K' : 'k') : -1
  };
}

function paint() {
  const marks = marksNow(), targets = new Map(marks.targets.map(move => [move.to, move]));
  cells.forEach((cell, index) => {
    const piece = state.board[index], occupied = piece !== '.';
    if (cell.dataset.piece !== piece + progress.skin) { paintIcon(cell.firstChild, piece); cell.dataset.piece = piece + progress.skin; }
    cell.classList.toggle('occupied', targets.get(index)?.capture !== undefined);
    cell.classList.toggle('target', targets.has(index));
    cell.classList.toggle('last', Boolean(lastMove) && (lastMove.from === index || lastMove.to === index));
    cell.classList.toggle('in-check', marks.check === index);
    cell.classList.toggle('hinted', Boolean(hint) && (hint.from === index || hint.to === index));
    cell.classList.toggle('forked', forkMarks.includes(index));
    cell.setAttribute('aria-pressed', selected === index);
    cell.setAttribute('aria-label', Chess.name(index) + ', ' + (occupied ? sideName(Chess.color(piece)) + ' ' + pieceNames[piece.toLowerCase()] : 'empty') + (targets.has(index) ? ', legal destination' : ''));
  });
  board.classList.toggle('turned', viewSide === 'b');
  Scene.setMarks(marks);
  if (match) paintHud(marks.check >= 0);
}

function paintHud(check) {
  const { mode } = match, turn = state.side;
  $('status').textContent = result || (mode === 'trial' ? '' : (human(turn) && mode !== 'local' ? 'Your move' : mode === 'local' ? sideName(turn) + ' to move' : mode === 'online' ? 'Friend’s move' : 'Thinking…')) + (check && !result ? ' · Check!' : '');
  // Picking up a piece names it and says how it moves.
  if (!result && selected >= 0) { const kind = state.board[selected].toLowerCase(); $('status').textContent = capital(pieceNames[kind]) + ': ' + pieceMoves[kind]; }
  $('claim').hidden = !canClaim() || !human(turn);
  const mine = match.human === 'both' ? viewSide : match.human;
  for (const [id, side] of [['my-taken', mine], ['foe-taken', Chess.other(mine)]]) {
    const lost = 'qrbnp'.split('').flatMap(kind => { const letter = side === 'w' ? kind : kind.toUpperCase(), start = kind === 'p' ? 8 : kind === 'q' ? 1 : 2; return Array(Math.max(0, start - state.board.filter(piece => piece === letter).length)).fill(letter); });
    const key = lost.join('') + progress.skin, box = $(id);
    if (box.dataset.key === key || mode === 'trial') continue;
    box.dataset.key = key;
    box.replaceChildren(...lost.map(letter => { const canvas = document.createElement('canvas'); paintIcon(canvas, letter); return canvas; }));
  }
  if (mode === 'local') { $('my-name').textContent = sideName(viewSide).toUpperCase(); $('foe-name').textContent = sideName(Chess.other(viewSide)).toUpperCase(); $('foe-title').textContent = share(Chess.other(viewSide)) + ' of the crowd'; if (match.faced !== viewSide) { match.faced = viewSide; drawFace($('my-face'), viewSide, '#3b2350'); drawFace($('foe-face'), Chess.other(viewSide), '#3b2350'); } }
  $('foe-panel').classList.toggle('active', !result && turn !== mine); $('my-panel').classList.toggle('active', !result && turn === mine);
  $('score').textContent = match.score.toLocaleString('en-US');
  $('combo').textContent = match.combo > 1 ? '×' + match.combo + ' combo' : '';
  $('hype').firstElementChild.style.width = match.hype + '%'; $('hype').setAttribute('aria-valuenow', Math.round(match.hype));
  $('hype-box').classList.toggle('full', match.hype >= 100);
  const free = mode !== 'run', ready = !result && human(turn);
  $('insight').disabled = !ready || !free && match.hype < powerCost.insight;
  $('rewind').disabled = mode === 'local' ? !played.length || Boolean(result) : !ready || played.length < 2 || !free && match.hype < powerCost.rewind;
  paintClocks();
}

function paintClocks() {
  if (!match) return;
  const mine = match.human === 'both' ? viewSide : match.human;
  for (const [id, side] of [['my-clock', mine], ['foe-clock', Chess.other(mine)]]) {
    const active = side === state.side && !result, spent = active && anchor !== null ? performance.now() - anchor : 0, seconds = Math.ceil(Math.max(0, remaining[side] - spent) / 1000);
    const text = match.clock ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : '';
    if ($(id).textContent !== text) $(id).textContent = text;
    $(id).hidden = !match.clock;
    $(id).classList.toggle('low', Boolean(match.clock) && seconds <= 20);
    if (active && human(side) && match.clock && seconds <= 10 && seconds !== tickedAt && seconds > 0) { tickedAt = seconds; Sound.play('tick'); }
  }
}

function expired(now = performance.now()) {
  if (result || anchor === null || now - anchor < remaining[state.side]) return false;
  remaining[state.side] = 0; anchor = null;
  const winner = Chess.other(state.side), force = state.board.filter(piece => piece !== '.' && Chess.color(piece) === winner);
  endMatch(force.length === 1 || Chess.outcome(state, moves, 0) === 'insufficient material' ? 'Draw · timeout with no mating material' : sideName(winner) + ' wins on time', force.length === 1 ? '' : winner);
  return true;
}

// --- Announcer, barks and floating score ---
function callout(text, style = 'gold', small = false) {
  const canvas = document.createElement('canvas'), looks = { gold: {}, ice: { top: '#f2fdff', bottom: '#48c8ff', edge: '#1c2f7a' }, red: { top: '#ffe3d6', bottom: '#ff4b4b', edge: '#5c1020' }, green: { top: '#f4ffe0', bottom: '#5fe08a', edge: '#12502f' } };
  drawWords(canvas, text, { size: 6, ...looks[style] });
  canvas.className = 'callout' + (small ? ' small' : '');
  const box = $('callouts');
  while (box.children.length > 1) box.firstChild.remove();
  box.append(canvas);
  canvas.addEventListener('animationend', () => canvas.remove());
  setTimeout(() => canvas.remove(), 1900);
}
function floatText(square, text) {
  const spot = Scene.ready && !progress.settings.flat ? Scene.project(square) : (box => [box.x + box.width / 2, box.y])(cells[square].getBoundingClientRect());
  if (!spot) return;
  const node = document.createElement('span');
  node.className = 'float'; node.textContent = text; node.style.left = spot[0] + 'px'; node.style.top = spot[1] + 'px';
  $('callouts').parentNode.append(node);
  setTimeout(() => node.remove(), 1100);
}
let bubbleTimer = 0;
function bark(kind, chance = 1) {
  const lines = match?.foe?.[kind];
  if (!lines || Math.random() > chance) return;
  talk(Array.isArray(lines) ? lines[Math.floor(Math.random() * lines.length)] : lines);
}
function talk(text, stay = 3400) {
  clearTimeout(bubbleTimer);
  $('bubble').textContent = text;
  $('bubble').classList.add('open');
  const pitch = .7 + (match?.foe?.name.length || 5) % 7 * .13;
  for (let i = 0; i < Math.min(7, text.length / 5); i++) setTimeout(() => Sound.play('blip', pitch * (1 + i % 3 * .08)), i * 62);
  if (stay) bubbleTimer = setTimeout(() => $('bubble').classList.remove('open'), stay);
}

// The crowd is split between the two sides, and lets them know it.
const share = side => Math.round(Scene.backing(side) * 100) + '%';
const chatter = {
  up: ['YES!', 'GET IN!', 'BOOM!', 'AGAIN! AGAIN!', 'I LOVE THIS GAME!', 'TOLD YOU!', 'THAT’S MY HORSE!', 'WOOOO!'],
  down: ['BOO!', 'NOOO!', 'REF?!', 'MY POPCORN!', 'I CAN’T LOOK!', 'THAT WAS LUCK!', 'WHO TRAINED YOU?', 'I WANT A REFUND!']
};
function overBubble([x, y], half) { const box = $('bubble').getBoundingClientRect(); return $('bubble').classList.contains('open') && x + half > box.left && x - half < box.right && y > box.top - 4 && y - 46 < box.bottom; }
function heckle(side, mood) {
  if (!Scene.ready || progress.settings.flat) return;
  const lines = chatter[mood], node = document.createElement('span');
  node.className = 'heckle ' + side; node.textContent = lines[Math.floor(Math.random() * lines.length)];
  node.style.background = skins[progress.skin][side][1];
  const half = node.textContent.length * 4.2 + 10;
  for (let i = 0; i < 30; i++) {
    const spot = Scene.fanSpot(side);
    if (!spot || spot[0] < half || spot[0] > innerWidth - half || spot[1] < 26 || overBubble(spot, half) || [-half, 0, half].some(dx => [0, -44].some(dy => document.elementFromPoint(spot[0] + dx, spot[1] + dy) !== world))) continue;
    node.style.left = spot[0] + 'px'; node.style.top = spot[1] + 'px';
    document.body.append(node);
    setTimeout(() => node.remove(), 1700);
    return;
  }
}
function stirCrowd(event) {
  const strong = event.taken && event.taken !== 'p' || event.check || event.fork.length || event.promotion;
  if (!event.taken && !strong) return;
  setTimeout(() => {
    if (!event.taken) Scene.rally(event.mover, .7);
    Sound.play('cheer', strong ? 1 : .4);
    if (!strong) return;
    if (match && event.mover !== match.human && match.human !== 'both') Sound.play('boo');
    heckle(event.mover, 'up'); setTimeout(() => heckle(Chess.other(event.mover), 'down'), 260);
  }, event.taken ? 430 : 230);
}

// What an arcade announcer would shout about this move.
function describe(before, move, after, replies) {
  const mover = before.side, enemy = Chess.other(mover), piece = after.board[move.to], kind = piece.toLowerCase();
  const own = { ...after, side: mover, ep: -1 }, seen = Chess.legal(own).filter(next => next.from === move.to && next.capture !== undefined).map(next => next.capture);
  const check = Chess.checked(after), king = after.board.indexOf(enemy === 'w' ? 'K' : 'k');
  const direct = check && !Chess.checked({ ...after, board: after.board.map((letter, i) => i === move.to ? '.' : letter) });
  const safe = !replies.some(reply => reply.capture === move.to);
  const prizes = seen.filter(square => pieceValue[after.board[square].toLowerCase()] > (kind === 'p' ? 1 : kind === 'q' ? 9 : pieceValue[kind]) || pieceValue[after.board[square].toLowerCase()] >= 5 && kind !== 'q');
  if (check && direct && !prizes.includes(king)) prizes.push(king);
  return { mover, kind, check, mate: check && !replies.length, discovered: check && !direct, fork: safe && prizes.length > 1 ? prizes : [], taken: move.capture === undefined ? '' : before.board[move.capture].toLowerCase(),
    passant: move.capture !== undefined && move.capture !== move.to, castle: Boolean(move.rook), promotion: move.promotion };
}

function reward(event, move) {
  if (match.mode === 'trial' || match.mode === 'local' || event.mover !== match.human) return;
  const action = event.taken || event.check || event.fork.length || event.promotion;
  match.combo = action ? Math.min(5, match.combo + 1) : Math.max(0, match.combo - 1);
  let points = (event.taken ? pieceValue[event.taken] * 100 : 0) + (event.check ? 150 : 0) + (event.fork.length ? 250 : 0) + (event.promotion ? 800 : 0) + (event.castle ? 100 : 0);
  points *= Math.max(1, match.combo);
  match.score += points;
  match.hype = Math.min(100, match.hype + 3 + (event.taken ? 6 + pieceValue[event.taken] * 4 : 0) + (event.check ? 8 : 0) + (event.fork.length ? 15 : 0) + (event.promotion ? 30 : 0) + (event.castle ? 6 : 0));
  if (points) setTimeout(() => floatText(move.to, '+' + points.toLocaleString('en-US')), event.taken ? 420 : 220);
  if (match.combo > 2 && action) setTimeout(() => Sound.play('combo', match.combo), 420);
}

function announce(event) {
  const big = event.mate ? null : event.promotion ? ['PROMOTED!', 'gold'] : event.fork.length ? ['FORK!', 'gold'] : event.discovered ? ['DISCOVERED!', 'red'] : event.taken === 'q' ? ['QUEEN DOWN!', 'red'] : event.check ? ['CHECK!', 'red'] : event.passant ? ['EN PASSANT!', 'ice'] : event.castle ? ['CASTLED', 'ice'] : event.taken === 'r' ? ['ROOK BROKEN!', 'gold'] : null;
  if (big) callout(big[0], big[1], !event.fork.length && !event.promotion && event.taken !== 'q');
  if (event.check && !event.mate) Sound.play('check');
}

// --- Playing a move ---
function play(move) {
  const now = performance.now();
  if (result || expired(now)) return;
  if (anchor !== null) remaining[state.side] -= now - anchor;
  const id = matchId, before = state, mover = state.side;
  match.busy = Boolean(match.chaos && move.capture !== undefined);
  past.push(before);
  played.push(move);
  state = Chess.apply(before, move);
  moves = Chess.legal(state);
  const key = Chess.key(state, moves);
  counts.set(key, (counts.get(key) || 0) + 1);
  const outcome = Chess.outcome(state, moves, counts.get(key)), event = describe(before, move, state, moves);
  selected = -1; hint = null; lastMove = move; pending = null;
  forkMarks = event.fork;
  anchor = outcome || !match.clock ? null : now;
  record(before, move, event);
  if (match.mode === 'online') { if (mover === match.human) Online.send({ t: 'move', n: played.length - 1, move: code(move) }); keepOnline(); }
  const verdict = match.mode === 'trial' && mover === 'w' ? judge(move, event, outcome) : null;
  const claimed = outcome || verdict?.over;
  if (claimed) result = verdict?.over ? verdict.text : outcome === 'checkmate' ? sideName(mover) + ' wins · checkmate' : 'Draw · ' + outcome;
  const duel = plannedFight(before, move, event);
  // The rules are settled before anything moves on screen. Reactions wait until a fight is over.
  const react = () => {
    reward(event, move); paint(); announce(event); stirCrowd(event);
    Taunts.react(event);
    if (event.taken) navigator.vibrate?.(event.taken === 'q' ? [30, 30, 60] : 25);
    if (match.mode !== 'trial' && match.mode !== 'local') {
      if (mover === match.human) { if (event.taken && event.taken !== 'p') bark('hurt', .6); else if (event.check && !event.mate) bark('checked', .7); }
      else if (event.check && !event.mate) bark('check', .8); else if (event.taken && event.taken !== 'p') bark('hit', .7);
      Scene.setMood(event.mover === match.human && (event.taken || event.check) ? 'angry' : event.taken ? 'happy' : 'calm');
      if (match.mode !== 'online') readMomentum(id);
    }
    Sound.setHeat((match.combo || 0) / 6 + (event.check ? .4 : 0) + (32 - state.board.filter(piece => piece !== '.').length) / 60);
    if (!claimed) saveMatch();
  };
  const flat = progress.settings.flat || !Scene.ready;
  if (duel) {
    // Clocks, the computer and the next move all wait for the fight.
    match.busy = move; anchor = null;
    if (!claimed) saveMatch();
    paint();
    const run = async () => { await duel(); if (id !== matchId || match.busy !== move) return; if (match.clock && !result) anchor = performance.now(); react(); };
    animation = flat ? run().then(() => id === matchId && match.busy === move && flatMove(move)) : Scene.playMove(before.board, move, { mate: event.mate, duel: run });
  } else { animation = flat ? flatMove(move) : Scene.playMove(before.board, move, { mate: event.mate }); react(); }
  afterMove(id, move, event, before, claimed, verdict);
}

// Which moves cut to the Fight Cam. Returns the function that plays it, or null.
function plannedFight(before, move, event) {
  if (match.mode === 'trial' || match.chaos && event.taken && !event.mate && (match.duel = pickDuel()) !== 'combo') return null;
  const often = match.mode === 'online' ? online?.fights || 'off' : match.chaos && event.taken ? 'all' : progress.settings.fights, side = event.mover;
  if (often === 'off') return null;
  if (event.mate) return () => Fight.watch('finish', side, move.promotion || event.kind);
  if (!event.taken) return move.promotion ? () => Fight.watch('storm', side, move.promotion) : null;
  if (often === 'big' && event.taken === 'p') return null;
  return () => brawl(before, move, event);
}
// The same moves always give the same combo, so both online players see one row.
const seedFrom = text => [...text].reduce((sum, letter) => Math.imul(sum ^ letter.charCodeAt(0), 16777619) >>> 0, 2166136261);
// The ten rivals keep their old scale (0 to 1 at House). Taurus, past the top, counts as 1.
function rivalSkill() { const index = cast.indexOf(match.foe); return index < 0 ? [0, .15, .5, .9][match.foe?.level] ?? .3 : Math.min(1, index / 9); }
// Combos start short and grow. Tougher opponents and bosses ask for more, and so does a long match between two people.
function comboSize(piece) {
  const base = { p: 3, n: 4, b: 4, r: 4, q: 5 }[piece] || 4;
  if (['local', 'online'].includes(match.mode)) return base + Math.min(3, Math.floor(played.filter(move => move.capture !== undefined).length / 4));
  return base + Math.floor(rivalSkill() * 4.5) + (match.foe?.boss ? 1 : 0);
}
async function brawl(before, move, event) {
  Fighters.setVisit(Math.random() < .25);
  // The help shows for the first few fights.
  const id = matchId, first = (progress.fights || 0) < 3, taken = before.board[move.capture];
  const { winner } = await Fight.start({ attacker: event.mover, piece: before.board[move.from], taken, size: comboSize(taken.toLowerCase()), you: match.human, arena: match.arena, seed: seedFrom(played.map(code).join()), skill: match.mode === 'local' ? 0 : rivalSkill(), first, n: played.length, send: match.mode === 'online' ? message => Online.send({ t: 'fight', ...message }) : null });
  if (first) { progress.fights = (progress.fights || 0) + 1; save(); }
  if (id !== matchId || !winner) return;
  match.wins ||= { w: 0, b: 0 }; match.wins[winner]++;
  if (winner !== match.human) return;
  const points = pieceValue[event.taken] * 100;
  match.score += points; match.hype = Math.min(100, match.hype + 8);
  setTimeout(() => { if (id === matchId) floatText(move.to, 'FIGHT +' + points); }, 1300);
}

async function afterMove(id, move, event, before, over, verdict) {
  await animation;
  if (id !== matchId) return;
  if (match.busy === move) {
    match.busy = false;
    // A friend may already have answered while this side was still watching.
    if (match.held) { const held = match.held; match.held = null; hearFriend('move', held); }
  }
  if (over) {
    if (match.mode === 'trial') finishTrial(verdict, event); else endMatch(result, event.mate ? event.mover : '', event.mate);
    return;
  }
  // The next move may already have been played while this one was still landing.
  if (played.at(-1) !== move) return;
  if (match.chaos && event.taken && match.duel !== 'combo') {
    // Clocks and the computer wait for the duel.
    const pausedAt = performance.now();
    await new Promise(done => (Brain.games[match.duel] ? Brain.duel : startClash)({ game: match.duel, attacker: event.mover, piece: before.board[move.from], taken: before.board[move.capture], level: match.mode === 'local' ? 0 : match.foe.level || Math.min(3, 1 + Math.floor(cast.indexOf(match.foe) / 3)),
      done: winner => { if (winner && match && winner === match.human) { const points = clashPoints[event.taken] * 100; match.score += points; match.hype = Math.min(100, match.hype + clashPoints[event.taken] * 5); floatText(move.to, '+' + points); } done(); } }));
    if (id !== matchId) return;
    match.busy = false;
    if (anchor !== null) anchor += performance.now() - pausedAt;
    paint();
  }
  if (match.mode === 'local' && match.spin && viewSide !== state.side) { await wait(180); if (id === matchId && !result) look(state.side); }
  if (match.mode === 'trial') { if (state.side === 'b') trialReply(id, verdict); }
  else if (match.mode !== 'online' && !human(state.side)) computerTurn(id);
}

// The flat board moves the piece sprite with a short slide instead of the 3D show.
function flatMove(move) {
  const from = cells[move.from].getBoundingClientRect(), to = cells[move.to].getBoundingClientRect(), turned = viewSide === 'b' ? -1 : 1, sprite = cells[move.to].firstChild;
  Sound.play(move.capture === undefined ? 'land' : 'smash', move.capture === undefined ? 'p' : .7);
  if (progress.settings.calm || !sprite.animate || !from.width) return wait(60);
  sprite.animate([{ transform: 'translate(' + (from.x - to.x) * turned + 'px,' + (from.y - to.y) * turned + 'px)' }, { transform: 'none' }], { duration: 190, easing: 'ease-out' });
  if (move.capture !== undefined) { cells[move.to].classList.add('hit'); setTimeout(() => cells[move.to].classList.remove('hit'), 380); }
  return wait(200);
}

function record(before, move, event) {
  const list = $('record');
  let text = move.rook ? move.to > move.from ? 'O-O' : 'O-O-O' : '';
  if (!text) {
    const kind = before.board[move.from].toLowerCase();
    const rivals = Chess.legal(before).filter(other => other.to === move.to && other.from !== move.from && before.board[other.from] === before.board[move.from]);
    const name = Chess.name(move.from), file = rivals.length && rivals.every(other => other.from % 8 !== move.from % 8);
    const which = !rivals.length ? '' : file ? name[0] : rivals.every(other => other.from >> 3 !== move.from >> 3) ? name[1] : name;
    text = (kind === 'p' ? event.taken ? name[0] : '' : kind.toUpperCase() + which) + (event.taken ? '×' : '') + Chess.name(move.to) + (move.promotion ? '=' + move.promotion.toUpperCase() : '');
  }
  text += event.mate ? '#' : event.check ? '+' : '';
  if (before.side === 'w' || !list.children.length) list.append(document.createElement('li'));
  const node = document.createElement('span');
  node.textContent = text;
  if (before.side === 'b' && !list.lastChild.children.length) list.lastChild.append(Object.assign(document.createElement('span'), { textContent: '…' }));
  list.lastChild.append(node);
  list.scrollTop = list.scrollHeight;
  $('move-announcement').textContent = sideName(before.side) + ' played ' + text;
}

async function computerTurn(id) {
  const start = performance.now(), brain = match.foe.brain;
  // Only positions since the last capture or pawn move can repeat.
  const back = past.slice(Math.max(0, past.length - Math.min(state.half, 80)));
  const reply = await Engine.ask('choose', state, { ...brain, past: back });
  await wait(Math.max(0, 520 - (performance.now() - start)));
  if (id !== matchId || result || expired()) return;
  if (canClaim() && Chess.material(state) <= 0) { claimDraw(); return; }
  const move = moves.find(option => reply && option.from === reply.from && option.to === reply.to && option.promotion === reply.promotion);
  if (move) play(move);
}

async function readMomentum(id) {
  if (!Engine.threaded()) return;
  const seen = state, reading = await Engine.ask('best', seen, { depth: 9, time: 110 });
  if (id !== matchId || !reading) return;
  const white = seen.side === 'w' ? reading.score : -reading.score, mine = match.human === 'w' ? white : -white;
  $('momentum').firstElementChild.style.width = 50 + 48 * Math.tanh(mine / 420) + '%';
  $('momentum').setAttribute('aria-label', 'Crowd favor: ' + (mine > 90 ? 'you' : mine < -90 ? 'opponent' : 'even'));
}

// --- Choosing moves ---
function choose(index) {
  if (!inMatch() || result || !human(state.side) || match.replaying || match.busy || expired()) return;
  const options = moves.filter(move => move.from === selected && move.to === index);
  if (options.length > 1) { pending = options; openPromotion(); return; }
  if (options.length) { play(options[0]); return; }
  const piece = state.board[index], own = piece !== '.' && Chess.color(piece) === state.side;
  if (own && selected !== index) { Sound.play('select'); selected = index; }
  else { if (selected >= 0 && !own) Sound.play('nope'); selected = -1; }
  paint();
}
function openPromotion() {
  $('promotion-choices').replaceChildren(...['q', 'r', 'b', 'n'].map(kind => {
    const button = document.createElement('button'), canvas = document.createElement('canvas');
    button.value = kind;
    paintIcon(canvas, state.side === 'w' ? kind.toUpperCase() : kind);
    button.append(canvas, pieceNames[kind][0].toUpperCase() + pieceNames[kind].slice(1));
    return button;
  }));
  $('promotion').returnValue = '';
  $('promotion').showModal();
}
$('promotion').addEventListener('close', () => {
  const move = pending?.find(option => option.promotion === $('promotion').returnValue);
  pending = null;
  if (move) play(move); else if (match) { Scene.drop(selected); paint(); }
});

// Taps and drags on the 3D board. A tall piece can hide the square behind it, so a tap high on a
// piece counts as the square behind when that square is a legal target.
let press = null;
function aimAt(event) {
  const hit = Scene.pick(event.clientX, event.clientY), legal = square => selected >= 0 && moves.some(move => move.from === selected && move.to === square);
  if (hit.piece < 0 || hit.piece === hit.square) return hit.piece >= 0 ? hit.piece : hit.square;
  if (legal(hit.piece)) return hit.piece;
  if (legal(hit.square) && hit.high > .45) return hit.square;
  const own = state.board[hit.piece] !== '.' && Chess.color(state.board[hit.piece]) === state.side;
  return own ? hit.piece : hit.square >= 0 ? hit.square : hit.piece;
}
world.addEventListener('pointerdown', event => {
  if (!inMatch() || event.button) return;
  event.preventDefault();
  document.activeElement?.blur?.();
  const square = aimAt(event);
  if (square < 0) { if (selected >= 0) { selected = -1; paint(); } return; }
  const own = human(state.side) && !result && state.board[square] !== '.' && Chess.color(state.board[square]) === state.side;
  press = { square, x: event.clientX, y: event.clientY, drag: false, fresh: own && selected !== square, own };
  if (!own || selected !== square) choose(square);
  try { world.setPointerCapture(event.pointerId); } catch { /* A synthetic pointer cannot be captured. */ }
});
world.addEventListener('pointermove', event => {
  if (event.pointerType === 'mouse') Scene.leanTo(event.clientX / innerWidth * 2 - 1);
  if (!inMatch()) return;
  if (!press) { Scene.setHover(event.pointerType === 'mouse' ? aimAt(event) : -1); return; }
  if (press.own && selected === press.square && !press.drag && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 9) press.drag = true;
  if (press.drag) Scene.setHover(Scene.drag(press.square, event.clientX, event.clientY));
});
function release(event) {
  if (!press) return;
  const { square, drag, fresh, own } = press;
  press = null;
  Scene.setHover(-1);
  if (drag) {
    const to = Scene.pick(event.clientX, event.clientY).square;
    if (event.type === 'pointerup' && moves.some(move => move.from === square && move.to === to)) choose(to);
    else Scene.drop(square);
  } else if (own && !fresh && selected === square) choose(square);
}
world.addEventListener('pointerup', release);
world.addEventListener('pointercancel', release);

// --- Powers ---
async function insight() {
  if (!match || match.mode === 'online' || result || !human(state.side)) return;
  const id = matchId, at = state;
  if (match.mode === 'trial') { trialHint(); return; }
  if (match.mode === 'run') match.hype -= powerCost.insight;
  match.used++;
  Sound.play('power'); callout('INSIGHT', 'ice', true); paint();
  const found = await Engine.ask('best', at, { depth: 14, time: 700, past: past.slice(-Math.min(state.half, 80) || past.length) });
  if (id !== matchId || at !== state || !found) return;
  hint = found; selected = -1; paint();
}
function rewind() {
  if (!match || match.mode === 'trial' || match.mode === 'online' || match.busy || result) return;
  const steps = match.mode === 'local' ? 1 : 2;
  if (played.length < steps || match.mode !== 'local' && !human(state.side)) return;
  if (match.mode === 'run') match.hype -= powerCost.rewind;
  match.used++; match.combo = 0;
  matchId++;
  const keep = played.slice(0, -steps);
  rebuild(keep);
  anchor = match.clock && played.length ? performance.now() : null;
  Sound.play('rewind'); callout('REWIND', 'ice', true);
  if (match.mode === 'local' && match.spin) look(state.side);
  Scene.sync(state.board); paint(); saveMatch();
  if (match.mode !== 'local') readMomentum(matchId);
}
// Replay a list of moves through the rules to rebuild the position, history and record.
function rebuild(list) {
  state = Chess.position(); moves = Chess.legal(state); past = []; played = []; result = ''; selected = -1; hint = null; lastMove = null; forkMarks = [];
  counts = new Map([[Chess.key(state, moves), 1]]);
  $('record').replaceChildren();
  for (const move of list) {
    const real = moves.find(option => code(option) === (typeof move === 'string' ? move : code(move)));
    if (!real) break;
    const before = state;
    past.push(before); played.push(real);
    state = Chess.apply(before, real); moves = Chess.legal(state);
    const key = Chess.key(state, moves);
    counts.set(key, (counts.get(key) || 0) + 1);
    record(before, real, describe(before, real, state, moves));
    lastMove = real;
  }
}
function claimDraw(heard) {
  if (expired() || !canClaim()) return;
  if (match.mode === 'online' && heard !== true) Online.send({ t: 'claim' });
  endMatch(state.half >= 100 ? 'Draw · 50-move claim' : 'Draw · threefold repetition', '');
}

// --- Screens ---
function show(screen) {
  document.body.dataset.screen = screen;
  $('callouts').replaceChildren();
  for (const node of document.querySelectorAll('.screen')) node.inert = node.id !== screen;
  $('hud').inert = screen !== 'hud'; board.inert = screen !== 'hud';
  if (screen !== 'hud' && screen !== 'versus') { Scene.setCamera('title'); Sound.setTune('title'); Sound.setHeat(0); }
  layout();
}
function look(side, snap) { viewSide = side; Scene.setCamera(side === 'w' ? 'white' : 'black', 0, snap); paint(); }
function layout() {
  const inside = document.body.dataset.screen === 'hud';
  if (inside) {
    const wide = innerWidth > innerHeight, box = id => $(id).getBoundingClientRect(), log = box('log-panel');
    const insets = wide ? { left: box('my-panel').right + 6, right: log.width ? innerWidth - log.left + 6 : 8, top: 10, bottom: 10 } : { left: 4, right: 4, top: box('foe-panel').bottom + 10, bottom: innerHeight - box('my-panel').top + 8 };
    Scene.setInsets(insets);
    const size = Math.min(innerWidth - insets.left - insets.right, innerHeight - insets.top - insets.bottom);
    Object.assign(board.style, { width: size + 'px', left: insets.left + (innerWidth - insets.left - insets.right - size) / 2 + 'px', top: insets.top + (innerHeight - insets.top - insets.bottom - size) / 2 + 'px' });
  }
  Scene.resize();
}
addEventListener('resize', layout);
function setArena(name) {
  arena = name;
  for (const property of ['accent', 'light', 'dark', 'edge']) document.documentElement.style.setProperty('--' + property, arenas[name][property]);
  Scene.setArena(name);
}
function wearSkin(name) {
  progress.skin = skins[name] ? name : 'classic';
  const mix = (hex, to, amount) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - amount) + parseInt(to.slice(i, i + 2), 16) * amount).toString(16).padStart(2, '0')).join('');
  if (progress.skin === 'classic') Object.assign(palette, { w: { o: '#29213a', h: '#fff3c9', l: '#ffd681', m: '#d99956', s: '#99624b' }, b: { o: '#211a32', h: '#d6f9ff', l: '#93d5ef', m: '#647dc2', s: '#483c79' } });
  else for (const side of ['w', 'b']) { const [body, trim, , dark] = skins[name][side]; palette[side] = { o: '#1a1226', h: mix(body, '#ffffff', .55), l: mix(body, '#ffffff', .15), m: trim, s: mix(dark, trim, .25) }; }
  Scene.setSkin(progress.skin);
}
function openSkins() { return ['classic', ...(progress.beaten > 2 ? ['jade'] : []), ...(progress.beaten > 5 ? ['volt'] : []), ...(progress.beaten > 8 ? ['brass'] : []), ...(progress.beaten > 9 ? ['crown'] : [])]; }

function ask(text) {
  return new Promise(resolve => {
    $('ask-text').textContent = text; $('ask').returnValue = 'no'; $('ask').showModal();
    $('ask').addEventListener('close', () => resolve($('ask').returnValue === 'yes'), { once: true });
  });
}

// A game plays itself behind the menus.
async function attract() {
  const id = ++demoId;
  matchId++; match = null; forkMarks = [];
  Scene.setOptions({ silent: true });
  while (id === demoId) {
    let demo = Chess.position();
    lastMove = null; selected = -1; hint = null;
    Scene.sync(demo.board); Scene.setMarks({});
    for (let ply = 0; ply < 140; ply++) {
      await wait(900);
      if (id !== demoId) return;
      if (document.hidden || !Scene.ready || progress.settings.flat || Scene.covered()) { ply--; continue; }
      const options = Chess.legal(demo);
      if (Chess.outcome(demo, options, 0)) break;
      const reply = await Engine.ask('choose', demo, { depth: 3, time: 250, noise: ply < 8 ? 120 : 25, taste: { capture: 45, check: 25 } });
      if (id !== demoId) return;
      const move = options.find(option => option.from === reply.from && option.to === reply.to && option.promotion === reply.promotion), before = demo;
      demo = Chess.apply(demo, move);
      Scene.setMarks({ last: move });
      await Scene.playMove(before.board, move);
    }
    await wait(1500);
  }
}

// The words on the title buttons. Painted again whenever the progress may have changed.
function paintTitle() {
  const saved = progress.match, stars = Object.values(progress.stars).reduce((sum, count) => sum + count, 0);
  $('go-continue').hidden = !saved; $('player-coins').textContent = Coins.have().toLocaleString('en-US') + ' coins';
  if (saved) $('continue-note').textContent = (saved.mode === 'local' ? 'Two players' : 'vs ' + findFoe(saved).name) + ', move ' + (Math.floor(saved.moves.length / 2) + 1);
  $('run-note').textContent = progress.beaten >= cast.length ? 'Complete. The crown is yours' : gateOpen(cast[progress.beaten]) ? 'Next: ' + cast[progress.beaten].name : 'Locked: ' + cast[progress.beaten].name + ' waits at the gate';
  $('story-note').textContent = progress.world?.hero?.level ? 'Hero level ' + progress.world.hero.level : 'Beat the star signs';
  $('go-save').textContent = Vault.player ? 'My save' : 'Save my game';
  $('keep-note').textContent = Vault.player ? 'Signed in as ' + Vault.player + '. Everything saves by itself on this device.' : 'You are a guest. Make a username and password to keep your name, coins and progress.'; $('player-save').firstChild.textContent = Vault.player ? 'Save file, password, sign out' : 'Save my game';
  $('trials-note').textContent = stars + ' of ' + trials.length * 3 + ' stars';
}
function title() {
  leaveOnline();
  clearTimeout(bubbleTimer); $('bubble').classList.remove('open');
  $('stop-replay').hidden = true;
  paintTitle(); showPlayer();
  setArena(cast[Math.min(progress.beaten, cast.length - 1)].arena);
  show('title');
  attract(); if (typeof Backup !== 'undefined') Backup.soon();
}
function findFoe(saved) { return cast.find(foe => foe.id === saved.foe) || sparring.find(foe => foe.id === saved.foe) || cast[0]; }

// Taurus waits at the gate until the other eleven star signs are cleared. Each clear is kept in progress.legends.
function legendsCleared() { const ids = ['aries', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']; return ids.filter(id => progress.legends?.[id]).length; }
function gateOpen(foe) { return !foe?.gate || legendsCleared() >= 11; }
function gateHint() { return 'Gate closed. Clear the other eleven star signs: ' + legendsCleared() + ' of 11'; }

const prizes = { pip: 'bean', granny: 'sandals', kuro: 'fork', dj: 'forkcard', vexa: 'charge', exe: 'plate', tick: 'ember', brass: 'cloak', father: 'gallop', house: 'crown' };
function winPrize(foe) {
  const id = prizes[foe.id]; if (!id || progress.prizes[foe.id]) return null;
  progress.prizes[foe.id] = 1; return giveItem(id);
}
// One item for Crown Quest and the 3D hero. A copy too many becomes coins.
function giveItem(id) {
  const got = Loot.take(Quest.hero, id), spare = got.spare ? Shop.spare(id) : 0; Quest.keep();
  const world = progress.world ||= {}; world.hero ||= { level: 1, xp: 0, own: {} }; world.hero.own ||= {}; world.hero.own[id] = Math.min(Loot.top(id), (world.hero.own[id] || 0) + 1);
  if (spare) Coins.pay(spare); else save(); return { id, spare };
}
function showPrize(coins, prize) {
  const box = $('result-prize'), item = prize && Loot.items[prize.id]; box.hidden = !coins && !prize; if (box.hidden) return;
  const add = (tag, textContent) => box.append(Object.assign(document.createElement(tag), { textContent })); box.replaceChildren(); box.style.setProperty('--tier', item ? Loot.tiers[item.tier].color : '#ffd34d');
  if (item) box.append(Quest.art(item.art)); add('b', item ? 'You won: ' + item.name : 'You won'); add('em', '+' + coins + ' coins'); add('small', item ? prize.spare ? 'You had the best one, so it was sold for ' + prize.spare + ' coins.' : 'Gear for Crown Quest and the 3D story. Chess stays fair.' : 'Spend them in the Pawn Shop or the 3D story.');
}
function openRun() {
  $('tower').replaceChildren(...cast.map((foe, i) => {
    const row = document.createElement('li'), button = document.createElement('button'), face = document.createElement('canvas'), text = document.createElement('span'), grade = document.createElement('em');
    const locked = i > progress.beaten || !gateOpen(foe), best = progress.best[foe.id];
    face.className = 'face'; drawFace(face, foe.id, arenas[foe.arena].wall);
    button.className = 'rung' + (locked ? ' locked' : i === progress.beaten ? ' next' : '') + (foe.boss ? ' boss' : '');
    button.disabled = locked;
    text.append(Object.assign(document.createElement('b'), { textContent: locked ? '???' : foe.name }), Object.assign(document.createElement('small'), { textContent: locked ? foe.gate && i <= progress.beaten ? gateHint() : foe.boss ? 'Boss. Locked' : 'Locked' : foe.title }));
    grade.textContent = best ? best.grade : locked ? '' : 'FIGHT'; grade.className = best ? 'grade ' + best.grade : '';
    if (best) text.lastChild.textContent += ' · Best ' + best.score.toLocaleString('en-US');
    if (!locked && prizes[foe.id] && !progress.prizes[foe.id]) text.lastChild.textContent += '. First win: ' + Loot.items[prizes[foe.id]].name;
    button.append(face, text, grade);
    button.addEventListener('click', () => begin({ mode: 'run', foe, arena: foe.arena }));
    row.append(button);
    return row;
  }).reverse());
  show('run');
  $('tower').querySelector('.next')?.scrollIntoView({ block: 'center' });
}

function openGuide() {
  $('guide-pieces').replaceChildren(...[...'pnbrqk'].map(kind => {
    const item = document.createElement('li'), pair = [kind.toUpperCase(), kind].map(letter => { const canvas = document.createElement('canvas'); paintIcon(canvas, letter); return canvas; });
    item.append(...pair, Object.assign(document.createElement('b'), { textContent: capital(pieceNames[kind]) }), Object.assign(document.createElement('small'), { textContent: capital(pieceMoves[kind]) + (kind === 'p' ? ', captures diagonally' : kind === 'k' ? '. Lose it and you lose' : '') }));
    return item;
  }));
  show('guide'); $('guide').scrollTop = 0;
}

// Practice fights outside a match.
function openTraining() {
  if (!$('pick-fighter').children.length) $('pick-fighter').append(...[...'NRBQPK'].map((letter, i) => {
    const node = radio('fighter', letter, capital(pieceNames[letter.toLowerCase()]), !i), icon = document.createElement('canvas');
    paintIcon(icon, letter); node.lastChild.prepend(icon);
    return node;
  }));
  const bests = Object.entries(progress.quickest || (progress.fastest ? { 5: progress.fastest } : {})).map(([size, time]) => size + ' keys in ' + (time / 1000).toFixed(2) + ' s');
  $('training-note').textContent = bests.length ? 'Your best: ' + bests.join(', ') + '.' : '';
  nameSpecials(); show('training'); $('training').scrollTop = 0;
}
async function practice() {
  Fighters.setNames(null); Fighters.setVisit(true);
  const form = new FormData($('training-form')), size = Number(form.get('length')), foes = 'pnbrq', places = ['dojo', 'neon', 'clock'], seed = Math.floor(Math.random() * 4294967296);
  const { winner, time } = await Fight.start({ attacker: 'w', piece: form.get('fighter'), taken: foes[seed % 5], you: 'w', size, arena: places[seed % 3], seed, skill: Number(form.get('skill')), practice: true });
  progress.quickest ||= progress.fastest ? { 5: progress.fastest } : {};
  const best = time !== null && (!progress.quickest[size] || time < progress.quickest[size]);
  if (best) { progress.quickest[size] = time; save(); }
  $('training-note').textContent = winner === 'w' ? 'You won in ' + (time / 1000).toFixed(2) + ' seconds.' + (best ? ' New best!' : '') : winner ? 'Your rival got there first. Try again!' : '';
}
const specials = [...document.querySelectorAll('[data-special]')], chosen = () => (new FormData($('training-form')).get('fighter') || 'N').toLowerCase();
function nameSpecials() { specials[0].textContent = 'Watch: ' + Combos.pieces[chosen()].final; specials[1].textContent = 'Watch: ' + Finishers.list[chosen()].name; }
specials.forEach((button, i) => button.addEventListener('click', () => { Fighters.setNames(null); Fight.special(chosen(), i === 1); }));
$('training-form').addEventListener('change', nameSpecials);
$('training-form').addEventListener('submit', event => { event.preventDefault(); practice(); });

// --- Playing a friend online ---
// The host owns the game: it deals the sides and settles any difference after a dropped connection.
let online = null;
const cleanUrl = () => location.href.split('#')[0];
function setHash(hash) { try { history.replaceState(null, '', cleanUrl() + hash); } catch { /* The game works without it. */ } }
function note(text) { $('friend-status').textContent = text; }
function openFriend(invited = '') {
  $('invite').hidden = true; $('make-online').hidden = false; $('join-form').hidden = false; note('');
  $('join-code').value = invited;
  $('invited').hidden = !invited; $('friend-choices').hidden = Boolean(invited);
  show('friend'); $('friend').scrollTop = 0;
}
function keepOnline() {
  if (!online) return;
  try { sessionStorage.setItem('yab-online', JSON.stringify({ role: online.role, code: Online.code, guest: Online.guest, side: online.side, arena: online.arena, moves: result ? [] : played.map(code) })); } catch { /* A reload will then end the game. */ }
}
function recallOnline() { try { return JSON.parse(sessionStorage.getItem('yab-online') || 'null'); } catch { return null; } }
function leaveOnline() {
  if (!online) return;
  online = null; Online.leave(); setHash('');
  try { sessionStorage.removeItem('yab-online'); } catch { /* Nothing stored. */ }
}
function hostOnline(saved = null) {
  const wanted = new FormData($('online-form')).get('friend-side'), open = ['dojo', 'neon', 'clock'];
  online = { role: 'host', side: saved?.side || (wanted === 'any' ? Math.random() < .5 ? 'w' : 'b' : wanted), arena: saved?.arena || open[Math.floor(Math.random() * 3)], fights: progress.settings.fights, saved: saved?.moves || [], mine: false, theirs: false };
  const name = Online.host(hearFriend, saved?.code, saved?.guest);
  setHash('#host-' + name);
  const site = location.protocol.startsWith('http');
  $('invite').hidden = false; $('make-online').hidden = true; $('join-form').hidden = true; $('invited').hidden = true; $('friend-choices').hidden = false;
  $('invite-code').textContent = name.slice(0, 4) + '-' + name.slice(4);
  $('invite-link').value = cleanUrl() + '#join-' + name;
  $('invite-web').hidden = !site; $('invite-file').hidden = site; $('share-link').hidden = !navigator.share;
  note('Setting up your game…');
}
function joinOnline(text) {
  const name = Online.clean(text);
  if (name.length !== 8) { note('That code should be 8 letters and numbers.'); return; }
  online = { role: 'guest', side: '', arena: 'dojo', fights: 'off', mine: false, theirs: false };
  setHash('#join-' + name);
  Online.join(name, hearFriend);
  note('Looking for your friend’s game…');
}
function deal(list = []) {
  Object.assign(online, { mine: false, theirs: false, saved: [] });
  Online.send({ t: 'start', side: Chess.other(online.side), arena: online.arena, fights: online.fights, moves: list });
  beginOnline(list);
}
function beginOnline(list) {
  const extra = match?.mode === 'online' && !result && list.length ? { score: match.score, combo: match.combo } : {};
  for (const id of ['result', 'promotion', 'paused']) if ($(id).open) $(id).close('');
  $('stop-replay').hidden = true;
  begin({ mode: 'online', foe: { id: online.face || Chess.other(online.side), name: online.name || 'FRIEND', title: 'Playing online', intro: 'Your friend is across the board.', lose: 'Good game!', win: 'Good game!' }, human: online.side, arena: online.arena, again: true }, list.length ? { moves: list, extra } : null);
  keepOnline();
}
function wantRematch() {
  if (!online) return;
  online.mine = true; $('result-next').disabled = true; $('result-next').firstElementChild.textContent = 'Waiting for your friend…';
  Online.send({ t: 'rematch' }); tryRematch();
}
function tryRematch() { if (online?.role === 'host' && online.mine && online.theirs) { online.side = Chess.other(online.side); deal(); } }
const moveList = list => Array.isArray(list) && list.length <= 1200 && list.every(item => typeof item === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(item)) ? list : [];
// Everything below comes from the other device, so nothing is trusted until the rules agree.
const faceOf = value => Number.isInteger(value) && family[value] ? 'f' + value : '';
// Each side asks the other who they are with a fresh random question. A reserved name must sign the answer.
const oath = (role, question, name) => ['yab-chess', Online.code, role, question, name].join('|');
async function tellWho(question) {
  if (typeof question !== 'string' || !/^[0-9a-f]{32}$/.test(question)) return;
  await nameReady;
  const mine = online; if (!mine) return;
  const card = { t: 'card', name: progress.name, look: progress.look, face: nameKey ? progress.me : null, proof: nameKey ? await Names.prove(nameKey, oath(mine.role, question, progress.name)) : '' };
  if (online === mine) Online.send(card);
}
async function meetFriend(data) {
  const mine = online, question = mine.question; let name = Names.clean(data.name), sure = false;
  const entry = Names.owner(name);
  if (entry) { sure = Boolean(question) && Names.exact(entry, name) && await Names.check(entry, oath(mine.role === 'host' ? 'guest' : 'host', question, name), data.proof); if (!sure) name = ''; }
  if (online !== mine || mine.question !== question) return;
  mine.name = name.length > 1 ? name : 'FRIEND'; mine.face = sure && faceOf(data.face) || (People.valid(data.look) ? data.look : '');
  if (match?.mode !== 'online') return;
  Object.assign(match.foe, { name: mine.name, id: mine.face || Chess.other(mine.side) });
  for (const id of ['foe', 'versus']) { $(id + '-name').textContent = mine.name; drawFace($(id === 'foe' ? 'foe-face' : 'versus-foe'), match.foe.id, arenas[match.arena].wall); }
  nameSides();
}
function hearFriend(type, data = {}) {
  if (!online) return;
  const host = online.role === 'host', playing = match?.mode === 'online';
  if (type === 'waiting') note('Waiting for your friend to open the link…');
  else if (type === 'busy') note('Getting your game back. This can take a minute…');
  else if (type === 'absent') { if (playing) talk('Waiting for your friend to come back…', 0); else note('No game with that code yet. Still looking…'); }
  else if (type === 'failed') { if (playing) talk(data.why, 0); else { leaveOnline(); openFriend(); note(data.why); } }
  else if (type === 'full') { leaveOnline(); openFriend(); note('That game already has two players. Ask your friend for a new link.'); }
  else if (type === 'lost') { if (playing) talk('Connection lost. Getting your friend back…', 0); }
  else if (type === 'linked') { online.question = [...crypto.getRandomValues(new Uint8Array(16))].map(n => n.toString(16).padStart(2, '0')).join(''); Online.send({ t: 'who', q: online.question }); if (!host) Online.send({ t: 'hello', moves: playing ? played.map(code) : [] }); }
  else if (type === 'who') tellWho(data.q);
  else if (type === 'card') meetFriend(data);
  else if (type === 'hello' && host) {
    if (!playing) { deal(online.saved); return; }
    $('bubble').classList.remove('open');
    // After a dropped connection the board matters more than a fight in progress.
    Fight.stop(); match.busy = false; match.held = null;
    const mine = played.map(code), theirs = moveList(data.moves);
    if (result) { if (theirs.length !== mine.length) deal(); return; }
    // A move the friend made while the line was down still counts.
    if (theirs.length === mine.length + 1 && state.side !== match.human && mine.every((item, i) => item === theirs[i])) { const move = moves.find(option => code(option) === theirs.at(-1)); if (move) { play(move); if (result) return; } }
    Online.send({ t: 'start', side: Chess.other(online.side), arena: online.arena, fights: online.fights, moves: played.map(code) });
  } else if (type === 'start' && !host) {
    if (!['w', 'b'].includes(data.side) || !['dojo', 'neon', 'clock'].includes(data.arena)) return;
    Object.assign(online, { side: data.side, arena: data.arena, fights: ['all', 'big'].includes(data.fights) ? data.fights : 'off', mine: false, theirs: false });
    $('bubble').classList.remove('open');
    const list = moveList(data.moves);
    if (playing && !result && match.human === data.side && list.length && list.join() === played.map(code).join()) return;
    beginOnline(list);
  } else if (!playing) return;
  else if (type === 'fight') Fight.hear(data);
  else if (type === 'taunt') { if (!result) Taunts.hear(data.i); }
  else if (type === 'move') {
    if (result) return;
    if (match.busy) { match.held = data; return; }
    const move = data.n === played.length && state.side !== match.human && moves.find(option => code(option) === data.move);
    if (move) play(move);
    else if (data.n >= played.length) { if (host) Online.send({ t: 'start', side: Chess.other(online.side), arena: online.arena, fights: online.fights, moves: played.map(code) }); else Online.send({ t: 'hello', moves: [] }); }
  } else if (type === 'resign') { if (!result) { Fight.stop(); match.busy = false; endMatch(sideName(Chess.other(match.human)) + ' resigns', match.human); } }
  else if (type === 'claim') { if (!result && canClaim()) claimDraw(true); }
  else if (type === 'rematch') { online.theirs = true; if (result) $('result-unlock').textContent = 'Your friend wants a rematch.'; tryRematch(); }
  else if (type === 'bye') {
    leaveOnline();
    if (result) { $('result-unlock').textContent = 'Your friend left.'; $('result-next').disabled = true; } else { talk('Your friend left the game.', 0); }
  }
}
$('online-form').addEventListener('submit', event => { event.preventDefault(); hostOnline(); });
$('join-form').addEventListener('submit', event => { event.preventDefault(); joinOnline($('join-code').value); });

let setupMode = 'quick';
function radio(name, value, label, checked, detail = '', face = '') {
  const node = document.createElement('label'), input = Object.assign(document.createElement('input'), { type: 'radio', name, value, checked }), text = document.createElement('span');
  if (face) { const canvas = document.createElement('canvas'); canvas.className = 'face'; drawFace(canvas, face); text.append(canvas); }
  text.append(Object.assign(document.createElement('b'), { textContent: label }));
  if (detail) text.append(Object.assign(document.createElement('small'), { textContent: detail }));
  node.append(input, text);
  return node;
}
function openSetup(mode) {
  setupMode = mode;
  $('setup-title').textContent = mode === 'local' ? 'Two Players' : 'Quick Match';
  $('setup').classList.toggle('local', mode === 'local');
  $('pick-foe').replaceChildren(...sparring.map((foe, i) => radio('foe', foe.id, foe.name, i === 1, foe.title, foe.id)), ...cast.slice(0, progress.beaten).map(foe => radio('foe', foe.id, foe.name, false, foe.title, foe.id)));
  $('pick-arena').replaceChildren(...Object.entries(arenas).filter(([name]) => name !== 'void' || progress.beaten > 9).map(([name, look]) => radio('arena', name, look.name, name === 'dojo')));
  show('setup');
}
$('setup-form').addEventListener('submit', event => {
  event.preventDefault();
  const form = new FormData(event.target), local = setupMode === 'local';
  begin({ mode: setupMode, foe: local ? null : [...sparring, ...cast].find(foe => foe.id === form.get('foe')), human: local ? 'both' : form.get('side'), arena: form.get('arena'), clock: Number(form.get('clock')), chaos: chaosOn, spin: $('spin').checked });
});

// --- Starting, saving and ending matches ---
// Fans hold up signs with the names of the two sides, and people stand at the ringside.
function nameSides() {
  const { foe, human: me, mode } = match, rival = foe && (signWords[foe.id] || foe.name.split(' ')[0].slice(0, 7)), names = mode === 'trial' ? null : !foe ? { w: 'WHITE', b: 'BLACK' } : { [me]: 'YOU', [Chess.other(me)]: rival };
  Scene.setNames(names); Fighters.setNames(names);
  Fighters.setRing(mode === 'trial' || !foe ? null : { [me]: myFace(), [Chess.other(me)]: People.valid(foe.id) || /^f\d$/.test(foe.id) ? foe.id : '' });
}
const signWords = { kuro: 'KURO', dj: 'DJ Z', exe: 'EXE', tick: 'TICK', brass: 'BRASS', father: 'CLOCK', house: 'HOUSE', taurus: 'TAURUS' };
async function begin(plan, resume = null) {
  if (plan.mode === 'run' && !gateOpen(plan.foe)) return;
  if (!resume && plan.mode !== 'trial' && progress.match && !plan.again && !await ask('You have a saved match. Start a new one and lose it?')) return;
  demoId++; matchId++;
  Fight.stop(); Taunts.close();
  const id = matchId;
  if (plan.mode !== 'online') leaveOnline();
  Scene.setOptions({ silent: false });
  match = { human: 'w', clock: 0, chaos: false, spin: false, ...plan, score: 0, combo: 0, hype: plan.mode === 'run' ? 30 : 0, used: 0, ...(resume?.extra || {}) };
  if (match.mode === 'quick') match.hype = Math.max(30, match.hype);
  setArena(match.arena || 'dojo');
  nameSides();
  Sound.setTune(match.arena || 'dojo');
  Scene.setMood('calm');
  resetChaos();
  rebuild(resume ? resume.moves : []);
  remaining = resume?.remaining || { w: match.clock * 1000, b: match.clock * 1000 };
  anchor = null; tickedAt = 0;
  Scene.sync(state.board);
  dress();
  if (match.foe && !resume) {
    show('versus');
    look(match.human);
    $('versus-me').textContent = progress.name; drawFace($('versus-you'), 'you', '#3b2350'); drawFace($('versus-foe'), match.foe.id, arenas[match.arena].wall);
    drawWords($('versus-mark'), 'VS', { size: 9 });
    $('versus-name').textContent = match.foe.name; $('versus-title').textContent = match.foe.title;
    $('versus-rank').textContent = (match.mode === 'run' ? 'Fight ' + (cast.indexOf(match.foe) + 1) + ' of ' + cast.length : match.mode === 'online' ? 'You play ' + sideName(match.human) : 'Quick match') + (Scene.ready ? ' · ' + share(match.human) + ' of the crowd is with you' : '');
    $('versus-line').textContent = match.foe.intro || 'Ready when you are.';
    Sound.play('versus');
    await Promise.race([wait(3600), new Promise(done => $('versus').addEventListener('click', done, { once: true })), new Promise(done => addEventListener('keydown', done, { once: true }))]);
    if (id !== matchId) return;
  }
  show('hud');
  look(match.human === 'both' ? match.spin ? state.side : 'w' : match.human);
  if (match.mode !== 'trial') { callout('FIGHT!', 'gold'); saveMatch(); }
  if (anchor === null && match.clock && played.length) anchor = performance.now();
  if (!human(state.side) && !result && match.mode !== 'trial' && match.mode !== 'online') computerTurn(id);
}

// Fill in the panels that stay the same through a match.
function dress() {
  const { mode, foe } = match, trial = mode === 'trial', local = mode === 'local';
  document.body.dataset.mode = mode;
  drawFace($('my-face'), local ? 'w' : 'you', '#3b2350');
  if (!trial) drawFace($('foe-face'), local ? 'b' : foe.id, arenas[match.arena].wall);
  $('my-name').textContent = progress.name;
  if (!trial && !local) { $('foe-name').textContent = foe.name; $('foe-title').textContent = foe.title; }
  if (local) $('foe-title').textContent = '';
  for (const id of ['retry', 'next', 'leave']) $(id).hidden = !trial || id === 'next';
  $('taunt').hidden = trial; $('taunt-foe').hidden = !local; $('taunt').lastElementChild.textContent = local ? 'White' : 'Annoy them';
  $('rewind').hidden = trial || mode === 'online'; $('insight').hidden = local || mode === 'online'; $('restart').hidden = mode === 'online';
  $('quit-note').textContent = mode === 'online' ? 'This leaves the online game' : 'Your match is saved';
  $('insight').lastElementChild.textContent = trial ? 'Costs a star' : mode === 'run' ? powerCost.insight + ' hype' : 'Show a strong move';
  $('rewind').lastElementChild.textContent = mode === 'run' ? powerCost.rewind + ' hype' : local ? 'Take back a move' : 'Take back a turn';
  $('insight').firstElementChild.textContent = trial ? 'Hint' : 'Insight';
  $('resign').hidden = trial; $('quit-note').hidden = trial;
  $('momentum').hidden = trial || local || mode === 'online'; $('momentum').firstElementChild.style.width = '50%';
  for (const id of ['foe-taken', 'my-taken']) { $(id).replaceChildren(); $(id).dataset.key = ''; }
  $('bubble').classList.remove('open');
}

function saveMatch() {
  if (!match || match.mode === 'trial' || match.mode === 'online' || result) return;
  const { mode, foe, human: side, arena: place, clock, chaos, spin, score, combo, hype, used } = match;
  const spent = anchor === null ? 0 : performance.now() - anchor;
  progress.match = { mode, foe: foe?.id, plan: { human: side, arena: place, clock, chaos, spin }, extra: { score, combo, hype, used }, remaining: { ...remaining, [state.side]: remaining[state.side] - spent }, moves: played.map(code) };
  save();
}
function resumeMatch() {
  const saved = progress.match;
  if (saved) begin({ mode: saved.mode, foe: saved.mode === 'local' ? null : findFoe(saved), ...saved.plan }, saved);
}

async function endMatch(text, winner, mate = false) {
  const id = matchId;
  result = text; anchor = null; hint = null; selected = -1;
  if (match.mode === 'online') keepOnline(); else { progress.match = null; save(); }
  if ($('promotion').open) $('promotion').close();
  if ($('paused').open) $('paused').close();
  paint();
  const won = winner && winner === match.human, local = match.mode === 'local';
  if (mate) {
    callout('CHECKMATE!', won || local ? 'gold' : 'red');
    if (!progress.settings.flat) await Scene.finisher(state.board.indexOf(winner === 'w' ? 'k' : 'K'), winner);
  } else { callout(winner ? won || local ? 'VICTORY!' : 'DEFEAT' : 'DRAW', winner ? won || local ? 'gold' : 'red' : 'ice'); if (winner) Scene.cheer(2); await wait(1300); }
  if (id !== matchId) return;
  Sound.play(!winner ? 'castle' : won || local ? 'win' : 'lose');
  look(viewSide);
  showResult(winner, won, local);
}

function showResult(winner, won, local) {
  const turns = Math.ceil(played.length / 2), side = local ? 'w' : match.human;
  const force = who => state.board.reduce((sum, piece) => piece !== '.' && Chess.color(piece) === who ? sum + pieceValue[piece.toLowerCase()] : sum, 0);
  const index = cast.indexOf(match.foe), rows = [];
  let grade = '';
  $('result-title').textContent = result;
  drawWords($('result-mark'), !winner ? 'DRAW' : local ? sideName(winner) + ' WINS' : won ? 'VICTORY!' : 'DEFEAT', { size: 6, ...(won || local ? {} : { top: '#ffe3d6', bottom: '#ff4b4b', edge: '#5c1020' }) });
  $('result-face').hidden = $('result-line').hidden = local;
  $('result-unlock').textContent = '';
  if (!local) {
    drawFace($('result-face'), match.foe.id, arenas[match.arena].wall);
    $('result-line').textContent = winner ? (won ? match.foe.lose : match.foe.win) || (won ? 'Good game.' : 'Again?') : 'Nobody blinked.';
    rows.push(['Action', match.score]);
    if (won) {
      const bonuses = [['Win', 3000 + Math.max(0, index) * 800], ['Speed', Math.max(0, 60 - turns) * 150], ['Pieces kept', force(side) * 50]];
      if (match.used) bonuses.push(['Powers used', -match.used * 250]);
      for (const row of bonuses) { rows.push(row); match.score += row[1]; }
      const rating = 100 - match.used * 11 - Math.max(0, turns - 32) * .8 - (39 - force(side)) * .7;
      grade = rating >= 78 ? 'S' : rating >= 60 ? 'A' : rating >= 40 ? 'B' : 'C';
      if (match.mode === 'run') {
        const best = progress.best[match.foe.id], had = openSkins().length;
        if (!best || match.score > best.score) progress.best[match.foe.id] = { score: match.score, grade: best && 'SABC'.indexOf(best.grade) < 'SABC'.indexOf(grade) ? best.grade : grade };
        if (index === progress.beaten) {
          progress.beaten++;
          const gained = openSkins(), next = cast[progress.beaten];
          $('result-unlock').textContent = gained.length > had ? 'New piece set: ' + skins[gained.at(-1)].name + '. Find it in Settings.' : next && gateOpen(next) ? next.name + ' steps out of the crowd.' : next ? 'Taurus waits behind the gate. Clear the other eleven star signs to face him.' : '';
          if (!next) $('result-unlock').textContent = 'The crown is yours. The House piece set and The Back Room arena are open.';
          Sound.play('unlock');
        }
        if (match.foe.gate) (progress.legends ||= {})[match.foe.id] = 1;
        save();
      }
    }
    if (match.wins) rows.push(['Fights won', match.wins[side] + ' of ' + (match.wins.w + match.wins.b)]);
    rows.push(['Total', match.score]);
  } else if (match.wins) rows.push(['White fights won', match.wins.w], ['Black fights won', match.wins.b]);
  // Paid once for each match, however often the result is shown.
  if (match.coins === undefined) { match.coins = Coins.chess({ mode: match.mode, index, won, drawn: !winner, turns }); if (match.coins) Coins.pay(match.coins); if (won && match.coins) for (const { text, coins } of Shop.count(Shop.refresh(progress.shop, Quest.hero), 'chess')) { Coins.pay(coins); rows.push(['Bounty: ' + text, coins]); } }
  if (match.prize === undefined) match.prize = won && match.mode === 'run' ? winPrize(match.foe) : null;
  if (match.coins) rows.push(['Coins earned', match.coins]); showPrize(won ? match.coins || 0 : 0, match.prize);
  $('result-score').replaceChildren(...rows.flatMap(([label, value]) => [Object.assign(document.createElement('dt'), { textContent: label }), Object.assign(document.createElement('dd'), { textContent: value.toLocaleString('en-US') })]));
  if (grade) { const mark = Object.assign(document.createElement('div'), { className: 'grade stamp ' + grade, textContent: grade }); mark.setAttribute('aria-label', 'Grade ' + grade); $('result-score').append(mark); }
  const after = cast[index + 1], next = match.mode === 'run' && won && after && gateOpen(after) ? after : null;
  $('result-next').firstElementChild.textContent = next ? 'Next: ' + next.name : 'Rematch';
  $('result-next').disabled = match.mode === 'online' && !online;
  if (match.mode === 'online') $('result-unlock').textContent = !online ? 'Your friend left.' : online.theirs ? 'Your friend wants a rematch.' : 'A rematch swaps sides.';
  $('result-next').onclick = match.mode === 'online' ? wantRematch : () => { $('result').close(); const { mode, foe, human: who, arena: place, clock, chaos, spin } = match; begin(next ? { mode: 'run', foe: next, arena: next.arena, again: true } : { mode, foe, human: who, arena: place, clock, chaos, spin, again: true }); };
  $('result').showModal();
}

async function replay() {
  const id = ++matchId, list = [...past], script = [...played];
  $('result').close();
  match.replaying = true;
  $('stop-replay').hidden = false;
  callout('REPLAY', 'ice');
  Scene.sync(Chess.position().board);
  for (let i = 0; i < script.length; i++) {
    await wait(script[i].capture === undefined ? 130 : 260);
    if (id !== matchId) return;
    state = Chess.apply(list[i], script[i]); lastMove = script[i]; forkMarks = [];
    const action = progress.settings.flat || !Scene.ready ? flatMove(script[i]) : Scene.playMove(list[i].board, script[i], { quick: i < script.length - 1 });
    paint();
    await action;
    if (id !== matchId) return;
  }
  await wait(900);
  if (id === matchId) stopReplay();
}
function stopReplay() {
  matchId++;
  match.replaying = false;
  $('stop-replay').hidden = true;
  state = past.length ? Chess.apply(past.at(-1), played.at(-1)) : Chess.position();
  Scene.sync(state.board); paint();
  $('result').showModal();
}

// --- Dojo Trials ---
function openTrials() {
  $('belts').replaceChildren(...Object.entries(beltNames).map(([belt, [name, goal]]) => {
    const group = document.createElement('section'), head = document.createElement('h3'), row = document.createElement('div');
    head.append(name + ' ', Object.assign(document.createElement('small'), { textContent: goal }));
    head.className = 'belt ' + belt; row.className = 'trial-row';
    trials.forEach((trial, i) => {
      if (trial.belt !== belt) return;
      const button = document.createElement('button'), stars = progress.stars[i] || 0;
      button.append(Object.assign(document.createElement('b'), { textContent: i + 1 }), Object.assign(document.createElement('small'), { textContent: '★'.repeat(stars) + '☆'.repeat(3 - stars) }));
      button.setAttribute('aria-label', 'Trial ' + (i + 1) + ', ' + goal + ', ' + stars + ' of 3 stars');
      button.className = stars ? 'solved' : '';
      button.addEventListener('click', () => startTrial(i));
      row.append(button);
    });
    group.append(head, row);
    return group;
  }));
  show('trials');
}
function startTrial(index, falls = 0, hints = 0) {
  // The chest in Crown Quest is one more trial, kept out of the trial list and its stars.
  const trial = index === 'chest' ? Loot.chest : trials[index];
  begin({ mode: 'trial', trial, index, arena: 'dojo', step: 0, falls, hints, again: true });
  state = Chess.position(trial.fen); moves = Chess.legal(state);
  counts = new Map([[Chess.key(state, moves), 1]]);
  Scene.sync(state.board);
  $('foe-name').textContent = index === 'chest' ? 'PUZZLE CHEST' : 'TRIAL ' + (index + 1);
  $('leave').firstElementChild.textContent = index === 'chest' ? 'Back to the map' : 'All trials';
  $('foe-title').textContent = trial.goal;
  drawFace($('foe-face'), 'kuro', arenas.dojo.wall);
  layout(); paint();
}
// Moves that still solve the position, checked by search for mates and against the proven line otherwise.
function solutions(at, trial, step) {
  if (trial.belt === 'green') return Chess.legal(at).filter(move => code(move) === trial.line[step * 2] || step && move.capture !== undefined && at.board[move.capture] === trial.take);
  const left = trial.count - step;
  return Chess.legal(at).filter(move => {
    const after = Chess.apply(at, move), replies = Chess.legal(after);
    if (!replies.length) return Chess.checked(after);
    return left > 1 && replies.every(reply => Engine.mateIn(Chess.apply(after, reply), left - 1));
  });
}
function judge(move, event, outcome) {
  const { trial, step } = match, before = past.at(-1), good = solutions(before, trial, step).some(option => code(option) === code(move));
  const last = trial.belt === 'green' ? step * 2 + 1 >= trial.line.length : event.mate;
  if (good && last) return { over: true, solved: true, text: 'Solved' };
  if (good && !outcome) { match.step++; return { over: false, praise: event.fork.length ? 'Fork! Now finish it.' : event.check ? 'Good. Keep the king running.' : 'Quiet and deadly. Keep going.' }; }
  let why = trial.belt === 'green' ? step ? 'The ' + pieceNames[trial.take] + ' was there for the taking.' : 'That gives Black time to save everything. Look for a move with two threats.' : 'That lets the king breathe.';
  if (trial.belt !== 'green' && !outcome) {
    const escape = Chess.legal(state).find(reply => !Engine.mateIn(Chess.apply(state, reply), Math.max(1, trial.count - step - 1)) || trial.count - step === 1);
    if (escape) why = 'Black slips out with ' + pieceNames[state.board[escape.from].toLowerCase()] + ' to ' + Chess.name(escape.to) + '.';
  } else if (outcome === 'stalemate') why = 'Stalemate! Black has no legal move, so it is a draw.';
  return { over: true, solved: false, text: 'Not this time', why };
}
async function trialReply(id, verdict) {
  const { trial, step } = match;
  talk(verdict.praise, 0);
  let reply;
  if (trial.belt === 'green') reply = moves.find(move => code(move) === trial.line[step * 2 - 1]);
  // Black holds out as long as it can.
  else reply = moves.map(move => [Engine.mateIn(Chess.apply(state, move), trial.count - step), move]).sort((a, b) => b[0] - a[0])[0][1];
  await wait(480);
  if (id === matchId && reply) play(reply);
}
async function finishTrial(verdict) {
  if (!verdict) return;
  const { index, falls, hints } = match, id = matchId;
  if (verdict.solved) {
    const stars = Math.max(1, 3 - falls - hints);
    if (index !== 'chest') { const more = Math.max(0, stars - (progress.stars[index] || 0)); progress.stars[index] = Math.max(stars, progress.stars[index] || 0); if (more) Coins.pay(more * Coins.prices.star); else save(); }
    if (match.trial.belt !== 'green' && !progress.settings.flat) await Scene.finisher(state.board.indexOf('k'), 'w');
    if (id !== matchId) return;
    look('w');
    callout('SOLVED!', 'green'); Sound.play('win'); Scene.cheer(2); if (Scene.ready) Scene.confetti('w');
    talk('You did it! ' + '★'.repeat(stars) + '☆'.repeat(3 - stars), 0);
    if (index === 'chest') { await wait(1500); if (id === matchId) { openTrialsFromGame(true); } return; }
    const next = index + 1 < trials.length;
    $('next').hidden = !next; if (next) $('next').focus({ preventScroll: true });
  } else { Sound.play('lose'); callout('MISSED', 'red', true); talk(verdict.why + ' Try again.', 0); match.falls++; $('retry').focus({ preventScroll: true }); }
  $('insight').disabled = true;
}
function trialHint() {
  const found = solutions(state, match.trial, match.step)[0];
  if (!found) return;
  match.hints++;
  Sound.play('power');
  // The first hint shows which piece. The second shows where it goes.
  hint = match.hints % 2 ? { from: found.from, to: found.from } : found;
  talk(match.hints % 2 ? 'Look at the ' + pieceNames[state.board[found.from].toLowerCase()] + ' on ' + Chess.name(found.from) + '.' : pieceNames[state.board[found.from].toLowerCase()][0].toUpperCase() + pieceNames[state.board[found.from].toLowerCase()].slice(1) + ' to ' + Chess.name(found.to) + '.', 0);
  paint();
}

// --- Buttons and settings ---
function applySettings() {
  const { settings } = progress;
  Sound.set('music', settings.music); Sound.set('effects', settings.effects);
  Scene.setOptions({ calm: settings.calm, scan: settings.scan, fine: settings.fine && !settings.flat });
  document.body.classList.toggle('flat', settings.flat || !Scene.ready);
  document.body.classList.toggle('calm', settings.calm);
}
function openSettings() {
  const open = openSkins();
  document.querySelectorAll('[data-setting]').forEach(input => { input.checked = progress.settings[input.dataset.setting]; });
  const songBox = document.querySelector('[data-music-pick]'); if (songBox) songBox.value = Sound.song;
  for (const input of document.querySelectorAll('[name=view]')) { input.checked = input.value === (progress.settings.flat || !Scene.ready ? 'flat' : progress.settings.fine ? 'fine' : 'voxel'); input.disabled = !Scene.ready && input.value !== 'flat'; }
  for (const input of document.querySelectorAll('[name=fights]')) input.checked = input.value === progress.settings.fights;
  $('pick-skin').replaceChildren(...Object.entries(skins).map(([id, skin], i) => {
    const node = radio('skin', id, open.includes(id) ? skin.name : 'Locked', id === progress.skin, open.includes(id) ? '' : 'Beat ' + (cast[[0, 2, 5, 8, 9][i]].name));
    node.firstChild.disabled = !open.includes(id);
    const swatch = document.createElement('i'); swatch.className = 'swatch'; swatch.style.background = 'linear-gradient(90deg,' + [skin.w[0], skin.w[1], skin.b[1], skin.b[0]].map((color, k) => color + ' ' + k * 25 + '% ' + (k + 1) * 25 + '%').join() + ')';
    node.lastChild.prepend(swatch);
    return node;
  }));
  $('settings').showModal();
}
document.querySelector('[data-music-pick]')?.addEventListener('change', event => Sound.setSong(event.target.value));
document.querySelectorAll('[data-setting]').forEach(input => input.addEventListener('change', () => { progress.settings[input.dataset.setting] = input.checked; applySettings(); save(); if (match) { Scene.sync(state.board); paint(); } }));
$('pick-view').addEventListener('change', event => { progress.settings.flat = event.target.value === 'flat'; progress.settings.fine = event.target.value === 'fine'; applySettings(); save(); if (match) { Scene.sync(state.board); paint(); } });
$('pick-fights').addEventListener('change', event => { progress.settings.fights = event.target.value; save(); });

// --- Your player ---
let lastLook = '', rolling = 0;
function showPlayer() { $('player-tag').textContent = progress.name; drawFace($('player-face'), 'you', '#3b2350'); }
function listPortraits() {
  $('family-only').hidden = !nameKey; if (!nameKey) return;
  $('pick-me').replaceChildren(radio('me', '', 'My character', !family[progress.me], '', progress.look), ...family.map((one, i) => radio('me', String(i), one.look, progress.me === i, '', 'f' + i)));
}
// Checks a nickname for the save window. Gives the words for what is wrong, or a function that puts the name on.
const portraitOf = { 'YOGI BEAR': 0, 'MOCHI MOM': 1, 'CRI BO': 2, 'BEAR HUNTER': 3 };
async function tryNickname(text, code) {
  const name = Names.clean(text), entry = Names.owner(name); if (name.length < 2) return 'Use 2 to 14 letters or numbers.';
  let key = null; if (entry) { if (!Names.exact(entry, name)) return 'That is too close to a family nickname. Try another.'; code = code || (progress.name === name ? progress.code : ''); if (!code) return 'That is a family nickname. Type its family code too. You need it only this once.'; key = await Names.open(entry, code); if (!key) return 'That family code does not fit this nickname.'; }
  return () => { nameKey = key; progress.name = name; if (key) { progress.code = code; if (!family[progress.me]) progress.me = portraitOf[name] ?? null; } else { delete progress.code; progress.me = null; } save(); showPlayer(); listPortraits(); };
}
function openPlayer() {
  $('player-name').value = progress.name; $('player-code').value = ''; $('player-lock').hidden = true; $('player-note').textContent = '';
  listPortraits(); show('player'); $('player').scrollTop = 0; drawBody();
}
// The character breathes, and spins through a few others when randomized.
function drawBody() {
  if (document.body.dataset.screen !== 'player') return;
  const now = performance.now(), c = $('player-body').getContext('2d'), spin = now < rolling; c.clearRect(0, 0, 64, 66);
  c.fillStyle = '#0005'; c.fillRect(20, 60, 24, 3); People.draw(c, spin ? People.roll() : progress.look, 32, 62, now / 1000, !spin && now < rolling + 900 && rolling > 0);
  setTimeout(drawBody, 70);
}
function wear(look) { lastLook = progress.look; progress.look = look; progress.me = null; $('player-back').disabled = false; save(); showPlayer(); listPortraits(); }
$('player-roll').addEventListener('click', () => { wear(People.roll()); rolling = progress.settings.calm ? 0 : performance.now() + 650; });
$('player-back').addEventListener('click', () => { if (lastLook) { wear(lastLook); rolling = 0; } });
$('player-lucky').addEventListener('click', () => { $('player-name').value = Names.random(); $('player-lock').hidden = true; $('player-note').textContent = 'Press Save to keep it.'; });
$('player-name').addEventListener('input', () => { const entry = Names.owner($('player-name').value); $('player-lock').hidden = !entry || !Names.exact(entry, $('player-name').value) || nameKey && progress.name === entry.name; $('player-note').textContent = ''; });
$('player-form').addEventListener('submit', async event => {
  event.preventDefault();
  const name = Names.clean($('player-name').value), entry = Names.owner(name), code = $('player-code').value, note = text => { $('player-note').textContent = text; };
  if (name.length < 2) { note('Use 2 to 14 letters or numbers.'); return; }
  let key = null;
  if (entry && nameKey && progress.name === name) key = nameKey;
  else if (entry) {
    if (!Names.exact(entry, name)) { note('That is too close to a taken name. Try another.'); return; }
    if (!Names.safe) { note('This browser cannot check the code here. Open the game from its web link.'); return; }
    $('player-lock').hidden = false;
    if (!code.trim()) { note('That name is taken. Only its owner can use it.'); $('player-code').focus(); return; }
    note('Checking…'); key = await Names.open(entry, code);
    if (!key) { note('That code does not fit this name.'); return; }
    progress.code = code; if (!family[progress.me]) progress.me = portraitOf[name] ?? null;
  }
  if (!entry) { delete progress.code; progress.me = null; }
  nameKey = key; progress.name = name; $('player-name').value = name; $('player-code').value = ''; $('player-lock').hidden = true;
  save(); showPlayer(); listPortraits(); note(key ? 'Welcome, ' + name + '! The family portraits are yours to use.' : 'Saved. You are ' + name + '.');
});
$('pick-me').addEventListener('change', event => { progress.me = event.target.value === '' ? null : Number(event.target.value); save(); showPlayer(); });
// A reserved name is unlocked again each time the game opens, with the code kept on this device.
// It runs again when another player signs in, and an answer that comes too late is dropped.
let nameTurn = 0;
async function checkName() {
  const turn = ++nameTurn, entry = Names.owner(progress.name);
  if (entry) {
    if (Names.exact(entry, progress.name) && progress.code && Names.safe) { const key = await Names.open(entry, progress.code); if (turn !== nameTurn) return; nameKey = key; }
    if (!nameKey) { progress.name = Names.random(); if (Names.safe) { delete progress.code; progress.me = null; save(); } }
  }
  showPlayer(); if (match && match.mode !== 'local') { $('my-name').textContent = progress.name; drawFace($('my-face'), 'you', '#3b2350'); nameSides(); }
}
const nameReady = checkName();
$('pick-skin').addEventListener('change', event => { wearSkin(event.target.value); save(); paint(); });
$('paused').addEventListener('close', async () => {
  const choice = $('paused').returnValue;
  if (match?.clock && match.pausedAt && anchor !== null) anchor += performance.now() - match.pausedAt;
  if (match) match.pausedAt = 0;
  if (choice === 'settings') { fromPause = true; openSettings(); }
  else if (choice === 'help') openHelp();
  else if (choice === 'restart' && match) { if (match.mode === 'trial') startTrial(match.index, match.falls, match.hints); else { const { mode, foe, human: who, arena: place, clock, chaos, spin } = match; if (await ask('Restart this match from the first move?')) begin({ mode, foe, human: who, arena: place, clock, chaos, spin, again: true }); } }
  else if (choice === 'resign' && match && !result) { if (await ask('Resign this match?') && match && !result) { if (match.mode === 'online') Online.send({ t: 'resign' }); endMatch(sideName(match.human === 'both' ? state.side : match.human) + ' resigns', Chess.other(match.human === 'both' ? state.side : match.human)); } }
  else if (choice === 'quit') { if (match?.mode === 'trial') openTrialsFromGame(); else { saveMatch(); title(); } }
});
function pause() { if (!inMatch() || match.replaying || $('result').open) return; match.pausedAt = performance.now(); $('paused').returnValue = 'resume'; $('paused').showModal(); }
function openTrialsFromGame(solved) { const chest = match?.index === 'chest'; matchId++; match = null; if (!chest) openTrials(); else if (solved === true) Quest.chestOpened(); else Quest.open(); attract(); }
document.addEventListener('keydown', event => { if (event.key === 'Escape' && inMatch() && !document.querySelector('dialog[open]')) { event.preventDefault(); if (selected >= 0) { selected = -1; paint(); } else pause(); } });
// Escape on a menu page does what its back arrow does. Open windows close by themselves, and a match opens the pause menu.
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented || inMatch() || document.querySelector('dialog[open]')) return;
  const back = document.querySelector('#' + document.body.dataset.screen + ' .back'); if (back) { event.preventDefault(); back.click(); }
});
// Settings that were opened from the pause menu lead back to it.
let fromPause = false;
$('settings').addEventListener('close', () => { if (!fromPause) return; fromPause = false; if (match && !result) pause(); });
// --- Help: what each piece does and what everything on the screen is for ---
function moveMap(kind) {
  const box = document.createElement('span'); box.className = 'move-map'; box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 49; i++) { const x = i % 7 - 3, y = Math.floor(i / 7) - 3, ax = Math.abs(x), ay = Math.abs(y), line = !x || !y, slant = ax === ay, cell = document.createElement('i');
    const on = { p: !x && y === -1, n: ax * ay === 2, b: slant, r: line, q: line || slant, k: ax < 2 && ay < 2 }[kind], hit = kind === 'p' && ax === 1 && y === -1;
    if (!x && !y) cell.className = 'me'; else if (hit) cell.className = 'hit'; else if (on) cell.className = 'on'; box.append(cell); }
  return box;
}
function openHelp() {
  const extra = { p: 'First move may be two. Captures only on the red squares.', n: 'The only piece that jumps over others.', b: 'Stays on its color.', r: 'Also used for castling.', q: 'The strongest piece. Look for the crown with points.', k: 'Look for the cross on top. Lose it and you lose.' };
  $('help-pieces').replaceChildren(...[...'qkrbnp'].map(kind => { const row = document.createElement('li'), icon = document.createElement('canvas'), text = document.createElement('div'); paintIcon(icon, kind.toUpperCase()); text.append(Object.assign(document.createElement('b'), { textContent: capital(pieceNames[kind]) }), Object.assign(document.createElement('span'), { textContent: capital(pieceMoves[kind]) + '. ' + extra[kind] })); row.append(icon, text, moveMap(kind)); return row; }));
  if (match && inMatch() && match.clock) match.pausedAt ||= performance.now();
  $('help').showModal(); $('help').scrollTop = 0;
}
$('help').addEventListener('close', () => { if (match?.clock && match.pausedAt && anchor !== null) anchor += performance.now() - match.pausedAt; if (match) match.pausedAt = 0; });
document.addEventListener('keydown', event => { if ((event.key === '?' || event.key === 'F1') && !/^(INPUT|TEXTAREA)$/.test(event.target.tagName) && !document.querySelector('dialog[open]')) { event.preventDefault(); openHelp(); } });
for (const [id, run] of Object.entries({
  'help-open': openHelp, 'go-help': openHelp, 'go-run': openRun, 'go-quest': () => Quest.open(), 'guide-quest': () => Quest.open(), 'go-trials': openTrials, 'go-quick': () => openSetup('quick'), 'go-friend': () => openFriend(), 'go-local': () => openSetup('local'), 'join-invite': () => joinOnline($('join-code').value),
  'copy-link': async () => { const box = $('invite-link'); try { await navigator.clipboard.writeText(box.value); } catch { box.select(); document.execCommand('copy'); } $('copy-link').textContent = 'Copied'; setTimeout(() => { $('copy-link').textContent = 'Copy link'; }, 1600); },
  'share-link': () => navigator.share({ title: 'YAB Chess', text: 'Play me at chess!', url: $('invite-link').value }).catch(() => {}), 'go-settings': openSettings, 'go-guide': openGuide, 'go-training': openTraining, 'guide-training': openTraining, 'see-storm': () => Fight.watch('storm', 'w', 'q'), 'see-finish': () => Fight.watch('finish', 'w', 'q'), 'guide-run': openRun, 'guide-trials': openTrials, 'guide-quick': () => openSetup('quick'), 'guide-friend': () => openFriend(), 'go-continue': resumeMatch,
  pause, insight, rewind, claim: claimDraw, retry: () => startTrial(match.index, match.falls, match.hints), next: () => startTrial(match.index + 1), leave: openTrialsFromGame,
  'result-replay': replay, 'result-menu': () => { $('result').close(); title(); }, 'stop-replay': stopReplay
})) $(id).addEventListener('click', run);
document.querySelectorAll('[data-back]').forEach(button => button.addEventListener('click', () => { leaveOnline(); paintTitle(); show('title'); }));
$('result').addEventListener('cancel', event => { event.preventDefault(); $('result').close(); title(); });
addEventListener('pointerdown', () => Sound.unlock(), { capture: true });
addEventListener('keydown', () => Sound.unlock(), { capture: true });
document.addEventListener('click', event => { if (event.target.closest('button') && !event.target.closest('#board')) Sound.play('click'); });
addEventListener('pagehide', saveMatch);
$('go-player').addEventListener('click', openPlayer); for (const id of ['go-save', 'player-save']) $(id).addEventListener('click', () => Vault.open()); $('guide-player').addEventListener('click', openPlayer);
setInterval(() => { if (match && anchor !== null && !match.pausedAt && !expired()) paintClocks(); }, 200);

drawWords($('logo-top'), 'YAB CHESS', { size: 10 });
drawWords($('logo-bottom'), 'CROWN RUN', { size: 5, top: '#f2fdff', bottom: '#48e6ff', edge: '#1c2f7a' });
Scene.init(world);
wearSkin(progress.skin);
applySettings();
{
  // An invite link opens straight to the invitation, and a reload returns to the same online game.
  const [, kind, name] = location.hash.match(/^#(join|host)-([A-Z0-9]{8})$/i) || [], kept = recallOnline(), back = kept && name && kept.code === name.toUpperCase();
  title();
  if (back && kind === 'host' && kept.role === 'host') { openFriend(); hostOnline(kept); }
  else if (back && kind === 'join') { openFriend(); joinOnline(name); }
  else if (kind === 'join') openFriend(name.toUpperCase());
  else if (kind) setHash('');
}
addEventListener('hashchange', () => { if (/^#join-[A-Z0-9]{8}$/i.test(location.hash) && !online) location.reload(); });
