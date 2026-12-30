// Chaos Mode: every capture starts a quick duel. The capture has already been committed when a
// duel opens, so a duel only ever awards crowd points. Drawing lives in clash-art.js.
const clashDialog = document.getElementById('clash');
const clashCanvas = document.getElementById('clash-canvas');
const chaosToggle = document.getElementById('chaos');
const duelChoices = [...document.querySelectorAll('#duels input')];
const duelNames = { parry: 'PARRY', sprint: 'TAP SPRINT', memory: 'MEMORY RELAY' };
const clashPoints = { p: 1, n: 3, b: 3, r: 5, q: 9 };
// How far from the line, as a share of the lane, each piece can parry.
const clashGuard = { p: .2, n: .23, b: .23, r: .25, q: .28, k: .25 };
const clashLate = .08;
const clashOver = 1300;
const sprintTime = 3000;
let clash = null;
let clashFrame = 0;
let clashTaught = new Set();
let chaosOn = false;
let crowd = { w: 0, b: 0 };

function paintChaos() {
  chaosToggle.setAttribute('aria-pressed', chaosOn);
  chaosToggle.textContent = chaosOn ? 'Chaos · W ' + crowd.w + '–' + crowd.b + ' B' : 'Chaos Mode: off';
}

function resetChaos() {
  if (typeof Brain !== 'undefined') Brain.stop();
  clash = null;
  cancelAnimationFrame(clashFrame);
  if (clashDialog.open) clashDialog.close();
  clashTaught = new Set();
  crowd = { w: 0, b: 0 };
  paintChaos();
}

function pickDuel() {
  const games = duelChoices.filter(choice => choice.checked).map(choice => choice.value);
  // The piece fights are the star of Chaos Mode, so they come up at least half the time.
  if (games.includes('combo') && Math.random() < .5) return 'combo';
  return games[Math.floor(Math.random() * games.length)] || 'parry';
}

// `level` is 0 when a person plays Black. `done` receives the winning side, or '' if skipped.
function startClash({ attacker, piece, taken, level, done, game = pickDuel() }) {
  const defender = Chess.other(attacker);
  clash = {
    game, attacker, level, done, piece: { [attacker]: piece, [defender]: taken }, points: clashPoints[taken.toLowerCase()],
    phase: clashTaught.has(game) ? 'count' : 'ready', timer: 1500, clock: 0, stop: 0,
    ready: { w: false, b: level > 0 }, stun: { w: 0, b: 0 }, swing: { w: 0, b: 0 }, hand: { w: 1, b: 1 },
    at: game === 'sprint' ? .5 : attacker === 'w' ? 0 : 1, heading: defender, travel: 900, hits: 0, cpuAt: null,
    time: sprintTime, taps: { w: 0, b: 0 }, tapped: { w: -100, b: -100 }, cpuTap: 200, overtime: false,
    winner: '', impact: null, art: {}, calm: matchMedia('(prefers-reduced-motion: reduce)').matches
  };
  clash.relay = game === 'memory' ? startRelay() : null;
  clashTaught.add(game);
  aimCpu();
  for (const side of ['w', 'b']) {
    const sprite = document.createElement('canvas');
    sprite.width = 24;
    sprite.height = 20;
    paintPiece(sprite, clash.piece[side]);
    clash.art[side] = sprite;
  }
  clashDialog.showModal();
  clashDialog.focus();
  clashCanvas.width = 180;
  clashCanvas.height = Math.round(180 * clashDialog.clientHeight / clashDialog.clientWidth);
  clash.stage = buildClashStage(clashCanvas.height);
  paintClash();
  let before = performance.now();
  const frame = now => {
    if (!clash) return;
    // A locked phone or slow frame pauses the orb instead of deciding the clash.
    stepClash(Math.min(50, Math.max(0, now - before)));
    before = now;
    if (!clash) return;
    paintClash();
    clashFrame = requestAnimationFrame(frame);
  };
  cancelAnimationFrame(clashFrame);
  clashFrame = requestAnimationFrame(frame);
}

function clashDistance(side) { return side === 'w' ? clash.at : 1 - clash.at; }
function clashReach(side) { return clashGuard[clash.piece[side].toLowerCase()]; }
// True exactly when a tap from this side would return the orb.
function clashLive(side) {
  return clash.game === 'parry' && clash.phase === 'rally' && clash.heading === side &&
    !clash.stop && !clash.stun[side] && clashDistance(side) <= clashReach(side);
}

// Decide as the orb leaves White whether the CPU will return it, and where.
function aimCpu() {
  if (!clash.level || clash.heading !== 'b') return;
  const miss = [0, .1, .06, .03][clash.level] + clash.hits * [0, .05, .04, .03][clash.level];
  clash.cpuAt = Math.random() < miss ? null : 1 - clashReach('b') * Math.random() * .9;
}

function swingClash(side) {
  clash.swing[side] = 220;
  clash.hand[side] *= -1;
}

function buzz(side, length) { if (!clash.level || side === 'w') navigator.vibrate?.(length); }

function parryClash(side) {
  clash.hits++;
  clash.impact = { side, at: clashDistance(side), power: Math.min(1.5, 1 + clash.hits * .06), age: 0, life: 340 };
  // Freeze both fighters for a beat on contact.
  clash.stop = Math.min(110, 60 + clash.hits * 6);
  clash.heading = Chess.other(side);
  clash.travel = Math.max(220, clash.travel * .86);
  swingClash(side);
  aimCpu();
  buzz(side, 12);
}

function sprintTap(side) {
  // One tap per 40 ms at most, so drumming a whole hand does not beat two thumbs.
  if (clash.clock - clash.tapped[side] < 40) return;
  clash.tapped[side] = clash.clock;
  clash.taps[side]++;
  swingClash(side);
  buzz(side, 6);
}

function tapClash(side) {
  if (!clash) return;
  if (clash.phase === 'ready') {
    clash.ready[side] = true;
    if (clash.ready.w && clash.ready.b) clash.phase = 'count';
  } else if (clash.phase !== 'rally' || clash.stop) return;
  else if (clash.game === 'sprint') sprintTap(side);
  else if (clash.game === 'memory') return;
  else if (clashLive(side)) parryClash(side);
  else if (clash.heading === side && !clash.stun[side]) clash.stun[side] = 450;
}

function winClash(side) {
  const loser = Chess.other(side);
  clash.winner = side;
  clash.phase = 'over';
  clash.timer = clashOver;
  clash.stop = 240;
  clash.stun = { w: 0, b: 0 };
  clash.impact = { side: loser, at: -.1, power: 2, age: 0, life: 700 };
  buzz(loser, 45);
  crowd[side] += clash.points;
  paintChaos();
  document.getElementById('move-announcement').textContent = (side === 'w' ? 'White' : 'Black') +
    ' wins the duel, plus ' + clash.points + ' crowd';
}

function stepSprint(elapsed) {
  const { taps } = clash;
  if (clash.level) {
    clash.cpuTap -= elapsed;
    if (clash.cpuTap <= 0) {
      sprintTap('b');
      clash.cpuTap += [0, 210, 165, 135][clash.level] * (.7 + Math.random() * .6);
    }
  }
  const pull = Math.max(-.32, Math.min(.32, (taps.w - taps.b) * .04));
  clash.at += (.5 + pull - clash.at) * Math.min(1, elapsed / 80);
  clash.time -= elapsed;
  if (clash.time > 0 && !clash.overtime) return;
  if (taps.w !== taps.b) winClash(taps.w > taps.b ? 'w' : 'b');
  else if (!clash.overtime) {
    clash.overtime = true;
    clash.time = sprintTime;
  } else if (clash.time <= 0) settleClash();
}

function stepClash(elapsed) {
  clash.clock += elapsed;
  const held = Math.min(clash.stop, elapsed);
  clash.stop -= held;
  elapsed -= held;
  if (!elapsed) return;
  if (clash.impact && (clash.impact.age += elapsed) >= clash.impact.life) clash.impact = null;
  for (const side of ['w', 'b']) {
    clash.stun[side] = Math.max(0, clash.stun[side] - elapsed);
    clash.swing[side] = Math.max(0, clash.swing[side] - elapsed);
  }
  if (clash.phase === 'ready') return;
  if (clash.phase !== 'rally') {
    clash.timer -= elapsed;
    if (clash.timer > 0) return;
    if (clash.phase === 'over') { settleClash(); return; }
    clash.phase = 'rally';
    if (clash.game === 'parry') swingClash(clash.attacker);
    return;
  }
  if (clash.game === 'sprint') { stepSprint(elapsed); return; }
  if (clash.game === 'memory') { stepRelay(elapsed); return; }
  clash.at += (clash.heading === 'b' ? 1 : -1) * elapsed / clash.travel;
  if (clash.level && clash.heading === 'b' && clash.cpuAt !== null && clash.at >= clash.cpuAt) parryClash('b');
  else if (clashDistance(clash.heading) < -clashLate) winClash(Chess.other(clash.heading));
}

function settleClash() {
  if (!clash) return;
  const { done, winner } = clash;
  clash = null;
  cancelAnimationFrame(clashFrame);
  if (clashDialog.open) clashDialog.close();
  done(winner);
}

function clashText(side) {
  const names = { p: 'PAWN', n: 'KNIGHT', b: 'BISHOP', r: 'ROOK', q: 'QUEEN', k: 'KING' };
  const human = side === 'w' || !clash.level;
  const sprint = clash.game === 'sprint';
  const memory = clash.game === 'memory';
  const label = (side === 'w' ? 'WHITE ' : 'BLACK ') + names[clash.piece[side].toLowerCase()];
  if (clash.phase === 'ready') {
    const key = matchMedia('(hover: hover) and (pointer: fine)').matches ? ' (or press ' + side.toUpperCase() + ')' : '';
    const rule = memory ? 'Memory Relay: watch the tiles, then repeat them on your turn.' : sprint ? 'Tap your end' + key + ' as fast as you can for 3 seconds.'
      : 'Tap your end' + key + ' when the brackets lock on the orb. Too early and you stumble.';
    return [label, !human ? 'CPU' : clash.ready[side] ? 'READY!' : 'TAP TO START', human ? rule + ' Win +' + clash.points + ' crowd.' : ''];
  }
  if (clash.phase === 'count') {
    return [label, duelNames[clash.game], (side === clash.attacker ? 'Attack' : 'Defend') + ' for +' + clash.points + ' crowd'];
  }
  if (clash.phase === 'over') {
    const score = sprint ? clash.taps[side] + ' taps. ' : '';
    return clash.winner === side
      ? [label, '+' + clash.points + ' CROWD', score + (side === clash.attacker ? 'Clean hit!' : 'Last stand! You steal the points.')]
      : [label, 'KNOCKED OUT', score + (side === clash.attacker ? 'Your capture still counts.' : '')];
  }
  if (memory) return [label, ...relayText(side)];
  if (sprint) return [label, String(clash.taps[side]), clash.overtime ? 'Tied! Next tap wins' : human ? 'TAP FAST!' : ''];
  const rally = clash.hits ? 'Rally ' + clash.hits : '';
  if (clash.stun[side]) return [label, 'TOO EARLY', rally];
  return [label, !human || clash.heading !== side ? '' : clashLive(side) ? 'TAP!' : 'WAIT', rally];
}

clashDialog.addEventListener('pointerdown', event => {
  if (!clash || event.target.closest('button')) return;
  event.preventDefault();
  const box = clashDialog.getBoundingClientRect();
  tapClash(clash.level || event.clientY > box.top + box.height / 2 ? 'w' : 'b');
});
clashDialog.addEventListener('keydown', event => {
  if (!clash || event.repeat) return;
  if (clash.relay && '1234'.includes(event.key)) {
    pressRelay(clash.relay.side, Number(event.key) - 1);
    return;
  }
  const side = { w: 'w', b: 'b' }[event.key.toLowerCase()] || (clash.level && event.key === ' ' && !event.target.closest('button') ? 'w' : '');
  if (!side || clash.level && side === 'b') return;
  event.preventDefault();
  tapClash(side);
});
// Covers Escape and the Android back gesture. No winner means no points.
clashDialog.addEventListener('close', () => { if (!clashDialog.open) settleClash(); });
document.getElementById('clash-skip').addEventListener('click', settleClash);
document.getElementById('duels').addEventListener('change', event => {
  const kept = duelChoices.some(choice => choice.checked);
  if (!kept) event.target.checked = true;
  const count = duelChoices.filter(choice => choice.checked).length;
  document.getElementById('duels-note').textContent = !kept ? 'At least one game stays on.'
    : count > 1 ? 'Each capture picks one at random.' : 'Every capture uses this game.';
});
chaosToggle.addEventListener('click', () => {
  chaosOn = !chaosOn;
  paintChaos();
});
