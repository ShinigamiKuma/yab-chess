// Memory Relay, a Chaos Mode duel. Both players watch the same tiles flash, then take turns
// repeating them. Each clean repeat adds a step for the opponent. After a miss, the opponent gets
// one try at the same sequence without seeing it again: a success wins, a second miss starts over.
const relayStart = 4;
const relayLead = 600;
const relayFlash = 420;
const relayGap = 180;
const relayLimit = 5000;
const relayTiles = {};

for (const side of ['w', 'b']) {
  const pad = document.getElementById('relay-' + side);
  relayTiles[side] = [1, 2, 3, 4].map((number, tile) => {
    const button = document.createElement('button');
    button.className = 'relay-tile relay-' + number;
    button.textContent = number;
    button.setAttribute('aria-label', (side === 'w' ? 'White' : 'Black') + ' tile ' + number);
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      pressRelay(side, tile);
    });
    // Keyboard and assistive presses arrive as clicks with no pointer behind them.
    button.addEventListener('click', event => { if (!event.detail) pressRelay(side, tile); });
    pad.append(button);
    return button;
  });
}

function startRelay() {
  return { sequence: relayDeal(), opener: clash.attacker, side: clash.attacker, steal: false, step: 0,
    mode: 'show', timer: 0, touched: false, lit: null, note: '', next: null, cpuTap: 0 };
}

function relayDeal() { return Array.from({ length: relayStart }, relayPick); }
function relayPick() { return Math.floor(Math.random() * 4); }

function relayShow(side) {
  Object.assign(clash.relay, { side, steal: false, step: 0, mode: 'show', timer: 0, lit: null });
}

function relayListen() {
  Object.assign(clash.relay, { step: 0, mode: 'input', timer: relayLimit, lit: null, cpuTap: 700 });
}

// Hold a result on screen, then carry on.
function relayPause(note, length, next) { Object.assign(clash.relay, { mode: 'pause', note, timer: length, next }); }

// A press from a person. The first duel also uses it as that player's ready tap.
function pressRelay(side, tile) {
  if (!clash?.relay || clash.level && side === 'b') return;
  if (clash.phase === 'ready') tapClash(side);
  else tapRelay(side, tile);
}

function tapRelay(side, tile) {
  const { relay } = clash;
  if (clash.phase !== 'rally' || relay.mode !== 'input' || relay.side !== side) return;
  relay.touched = true;
  const right = tile === relay.sequence[relay.step];
  relay.lit = { side, tile, left: right ? 200 : 700, wrong: !right };
  if (!right) { missRelay(); return; }
  swingClash(side);
  buzz(side, 10);
  relay.step++;
  relay.timer = relayLimit;
  if (relay.step < relay.sequence.length) return;
  if (relay.steal) { winClash(side); return; }
  relayPause('good', 800, () => {
    relay.sequence.push(relayPick());
    relayShow(Chess.other(side));
  });
}

function missRelay() {
  const { relay } = clash;
  const { side } = relay;
  clash.stun[side] = 700;
  buzz(side, 40);
  if (!relay.steal) {
    relayPause('miss', 900, () => {
      relay.steal = true;
      relay.side = Chess.other(side);
      relayListen();
    });
    return;
  }
  relayPause('both', 1200, () => {
    // Nobody touched a tile, so the phone has been put down.
    if (!relay.touched) { settleClash(); return; }
    relay.touched = false;
    relay.sequence = relayDeal();
    relay.opener = Chess.other(relay.opener);
    relayShow(relay.opener);
  });
}

function stepRelay(elapsed) {
  const { relay } = clash;
  if (relay.lit?.side && (relay.lit.left -= elapsed) <= 0) relay.lit = null;
  if (relay.mode === 'show') {
    relay.timer += elapsed;
    const spent = relay.timer - relayLead;
    const step = Math.floor(spent / (relayFlash + relayGap));
    if (step >= relay.sequence.length) relayListen();
    else relay.lit = spent >= 0 && spent % (relayFlash + relayGap) < relayFlash ? { tile: relay.sequence[step] } : null;
    return;
  }
  relay.timer -= elapsed;
  if (relay.mode === 'pause') {
    if (relay.timer <= 0) relay.next();
    return;
  }
  if (relay.timer <= 0) { missRelay(); return; }
  if (clash.level && relay.side === 'b' && (relay.cpuTap -= elapsed) <= 0) {
    relay.cpuTap = 380;
    const slip = [0, .08, .05, .03][clash.level] + (relay.sequence.length - relayStart) * .01;
    const answer = relay.sequence[relay.step];
    tapRelay('b', Math.random() < slip ? (answer + 1) % 4 : answer);
  }
}

function relayText(side) {
  const { relay } = clash;
  const mine = relay.side === side;
  const human = side === 'w' || !clash.level;
  const length = relay.sequence.length;
  if (relay.mode === 'show') return ['WATCH', length + ' steps. ' + (mine ? human ? 'You go first' : 'CPU goes first' : 'Be ready to steal')];
  if (relay.mode === 'pause') {
    if (relay.note === 'good') return [mine ? 'PERFECT!' : 'YOU’RE NEXT', 'One more step'];
    if (relay.note === 'miss') return [mine ? 'MISSED' : 'YOUR STEAL', mine ? 'Opponent gets a try' : 'Same sequence, no replay'];
    return ['BOTH MISSED', 'Back to ' + relayStart + ' steps'];
  }
  const count = 'Step ' + (relay.step + 1) + ' of ' + length;
  if (!mine) return ['WAIT', count];
  return [relay.steal ? 'STEAL IT!' : 'YOUR TURN', count + (relay.steal ? ' to win' : '')];
}

function paintRelay() {
  const { relay } = clash;
  const playing = clash.phase === 'rally';
  for (const side of ['w', 'b']) {
    const pad = document.getElementById('relay-' + side);
    pad.hidden = !relay || clash.phase === 'over';
    if (pad.hidden) continue;
    pad.classList.toggle('active', playing && relay.mode === 'input' && relay.side === side);
    pad.classList.toggle('resting', playing && relay.mode !== 'show' && relay.side !== side);
    relayTiles[side].forEach((button, tile) => {
      const lit = playing && relay.lit?.tile === tile && (!relay.lit.side || relay.lit.side === side);
      button.classList.toggle('lit', Boolean(lit && !relay.lit.wrong));
      button.classList.toggle('wrong', Boolean(lit && relay.lit.wrong));
    });
  }
}
