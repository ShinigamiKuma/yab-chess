// Drawing for Chaos Mode duels. Each half of the phone is its own 2.5D scene, drawn from that
// player's end: a horizon near the middle of the screen and a floor that widens toward them.
// Black's half is the same scene turned 180 degrees, so neither player has the better view.
const clashColors = { w: '#ffd681', b: '#93d5ef' };
const clashDark = '#14111a';
const clashSkin = ['#dfaa80', '#af795a', '#845343'];

function clashBrush(ctx) {
  const block = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const oval = (color, x, y, rx, ry) => {
    for (let row = -Math.round(ry); row <= ry; row++) {
      const half = rx * Math.sqrt(Math.max(0, 1 - (row / (ry + .5)) ** 2));
      block(color, x - half, y + row, half * 2, 1);
    }
  };
  return { block, oval };
}

// Measurements in a player's own view. `line` is where 0 sits; `lane(1)` is the far line.
function clashView(height) {
  const mid = height / 2;
  const horizon = Math.round(mid + height * .11);
  return {
    height, mid, horizon, scale: height < 230 ? 1 : height < 370 ? 2 : 3,
    lane: distance => height * (.8 - .6 * distance),
    edge: y => 26 + 54 * Math.max(0, y - horizon) / (height - horizon)
  };
}

// Paint the parts that never move once per duel.
function buildClashStage(height) {
  const a = arenas[arena];
  const view = clashView(height);
  const { mid, horizon, edge } = view;
  const layer = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = Math.ceil(height - mid);
    const ctx = canvas.getContext('2d');
    ctx.translate(10, -mid);
    return { canvas, ctx, ...clashBrush(ctx) };
  };

  const far = layer();
  const depth = horizon - mid;
  far.block(a.sky, -10, mid, 200, depth);
  for (let i = 0; i < 9; i++) {
    const x = -8 + i * 22;
    if (arena === 'dojo') {
      far.block(a.wall, x, mid + 5, 20, depth);
      far.block(a.trim, x - 2, mid + 4, 24, 2);
      far.block('#ffb95f55', x + 5, mid + 7, 11, 15);
      far.block(a.accent, x + 7, mid + 9, 7, 11);
      far.block('#fff0a2', x + 9, mid + 11, 2, 7);
    } else if (arena === 'neon') {
      const tall = 10 + i * 7 % 13;
      far.block(a.wall, x, horizon - 14 - tall, 18, tall + 14);
      far.block(a.trim, x + 13, horizon - 14 - tall, 5, tall + 14);
      far.block(i % 2 ? '#ed6cc7' : a.accent, x + 3, horizon - 10 - tall, 8, 2);
      far.block(i % 2 ? a.accent : '#ed6cc7', x + 3, horizon - 5 - tall, 5, 2);
    } else {
      far.block(a.wall, x, mid + 4, 20, depth);
      const y = mid + 13 + i % 2 * 5;
      far.block(a.trim, x + 1, y - 4, 18, 8);
      far.block(a.trim, x + 6, y - 9, 8, 18);
      far.oval(a.trim, x + 10, y, 7, 7);
      far.oval(a.accent, x + 10, y, 4, 4);
      far.oval(a.sky, x + 10, y, 2, 2);
    }
  }
  far.block(a.trim, -10, mid, 200, 2);

  const floor = layer();
  floor.block(a.sky, -10, horizon, 200, height - horizon);
  for (let y = Math.floor(mid); y < height; y++) {
    const half = edge(y);
    // Row bands get taller toward the player, like boards seen from standing height.
    const near = Math.max(0, y - horizon) / (height - horizon);
    const row = Math.floor(9 * Math.log2(1 + near * 3));
    floor.block(a.trim, 90 - half - 4, y, half * 2 + 8, 1);
    for (let column = 0; column < 6; column++) {
      floor.block(a.edge, 90 - half + column * half / 3, y, half / 3 + 1, 1);
      if ((column + row) % 2) floor.block(a.dark + '66', 90 - half + column * half / 3, y, half / 3 + 1, 1);
    }
    floor.block('#0b091455', 90 - half * .27, y, half * .54, 1);
  }
  return { ...view, far: far.canvas, floor: floor.canvas };
}

function paintSpectator({ block }, x, y, size, index, jump) {
  const shirts = [arenas[arena].accent, '#775475', '#456075', arenas[arena].trim];
  const shirt = shirts[index % 4];
  const top = y - jump;
  block(clashDark, x - size * .6, top - size * .15, size * 1.2, size * 2);
  block(clashSkin[index % 3], x - size / 2, top, size, size * .9);
  block(['#2a1d2b', '#5b3a2e', '#1d2436'][index % 3], x - size / 2, top, size, size * .3);
  block(shirt, x - size * .7, top + size * .9, size * 1.4, size);
  if (jump > 1) {
    block(shirt, x - size, top - size * .1, size * .35, size * 1.3);
    block(shirt, x + size * .65, top - size * .1, size * .35, size * 1.3);
  }
}

function paintClashScene(ctx, brush, side) {
  const { stage, calm, clock, impact } = clash;
  const { mid, horizon, height, edge } = stage;
  const sway = calm ? 0 : Math.sin(clock / 1100);
  const excited = !calm && (impact || clash.phase === 'over' || clash.game === 'sprint' && clash.phase === 'rally');
  const jump = (index, size) => excited ? Math.max(0, Math.sin(clock / 70 + index * 1.9)) * size * .5
    : calm ? 0 : Math.max(0, Math.sin(clock / 420 + index * 1.3)) * size * .12;
  ctx.drawImage(stage.far, Math.round(sway * 4) - 10, mid);
  for (const [size, gap, lift, drift] of [[5, 9, 20, 2.5], [7, 13, 12, 1]]) {
    for (let i = 0; i < 180 / gap + 1; i++) {
      const x = i * gap + sway * drift;
      if (Math.abs(x - 90) > 34) paintSpectator(brush, x, horizon - lift, size, i + size, jump(i, size));
    }
    if (size === 5) brush.block('#14111a66', 0, mid, 180, horizon - mid);
  }
  ctx.drawImage(stage.floor, -10, mid);
  brush.block(arenas[arena].trim, 0, horizon - 2, 60, 3);
  brush.block(arenas[arena].trim, 120, horizon - 2, 60, 3);
  for (let i = 0; i < 5; i++) {
    const near = ((i + .6) / 5) ** 1.25;
    const y = horizon + (height - horizon) * near;
    const size = 6 + near * 9;
    for (const direction of [-1, 1]) {
      paintSpectator(brush, 90 + direction * (edge(y) + 5 + size * .8), y - size, size, i * 2 + (direction > 0 ? 1 : 0) + (side === 'b' ? 3 : 0),
        jump(i + direction, size));
    }
  }
}

function paintClashGuard(ctx, { block }, side) {
  const { lane, edge } = clash.stage;
  const line = lane(0);
  const parry = clash.game === 'parry';
  const live = clashLive(side);
  const stunned = clash.stun[side] > 0;
  const color = stunned ? '#e0566a' : clashColors[side];
  if (parry) {
    const top = Math.round(lane(clashReach(side)));
    ctx.globalAlpha = stunned ? .18 : live ? .7 : .3;
    for (let y = top; y < lane(-clashLate); y++) block(color, 90 - edge(y) * .84, y, edge(y) * 1.68, 1);
    ctx.globalAlpha = 1;
    block(color, 90 - edge(top) * .84, top, edge(top) * 1.68, 2);
  }
  block(clashDark, 90 - edge(line) * .84, line - 2, edge(line) * 1.68, 5);
  block(live ? '#fffbe0' : color, 90 - edge(line) * .84, line - 1, edge(line) * 1.68, 3);
  if (parry && clash.phase === 'rally' && clash.heading === side) {
    // Brackets close as the orb approaches and lock at the moment a tap will count.
    const reach = clashReach(side);
    const wait = Math.max(0, clashDistance(side) - reach) / (1 - reach);
    const offset = 15 + wait * 42;
    for (const direction of [-1, 1]) {
      const x = 90 + direction * offset;
      const inner = direction < 0 ? x : x - 7;
      block(clashDark, x - 3, line - 15, 6, 30);
      for (const y of [line - 14, line + 10]) {
        block(clashDark, inner - 1, y - 1, 9, 6);
        block(live ? '#fffbe0' : color, inner, y, 7, 4);
      }
      block(live ? '#fffbe0' : color, x - 2, line - 14, 4, 28);
    }
  }
  const answering = clash.relay?.mode === 'input' && clash.relay.side === side;
  if ((clash.game === 'sprint' || answering) && clash.phase === 'rally') {
    const left = answering ? clash.relay.timer / relayLimit : clash.time / sprintTime;
    const y = clash.stage.horizon + 7;
    block(clashDark, 62, y - 1, 56, 6);
    block(clash.overtime ? '#e0566a' : color, 64, y + 1, 52 * Math.max(0, left), 2);
  }
}

function paintFighter(ctx, { block, oval }, side) {
  const { stage, calm, clock } = clash;
  const { scale } = stage;
  const swing = calm ? 0 : clash.swing[side] / 220;
  const over = clash.phase === 'over';
  const lost = over && clash.winner !== side;
  const stunned = clash.stun[side] > 0;
  const fall = lost && !calm ? 1 - Math.max(0, clash.timer) / clashOver : 0;
  let x = 90 + fall * 62;
  const feet = stage.lane(0) + (clash.relay && !over ? 2 : 20 * scale);
  let lift = fall ? Math.sin(Math.min(1, fall * 1.25) * Math.PI) * 34 * scale : swing * 7 * scale;
  if (over && !lost && !calm) lift = Math.abs(Math.sin(clock / 140)) * 6 * scale;
  const breath = calm || over ? 0 : Math.sin(clock / 170 + (side === 'b' ? 2 : 0)) * .03;
  const lean = calm ? 0 : stunned ? Math.sin(clock / 45) * .16 : fall * 7;
  const reach = Math.max(5, 11 - lift / 9) * scale;
  ctx.globalAlpha = .55 * (1 - fall * .6);
  oval('#08060d', x, feet, reach, reach * .3);
  ctx.globalAlpha = lost ? calm ? .35 : Math.min(1, 2.6 - fall * 2.6) : 1;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(feet - lift));
  if (fall) ctx.translate(0, -9 * scale);
  ctx.rotate(lean);
  if (fall) ctx.translate(0, 9 * scale);
  ctx.scale(1 + swing * .14 - breath, 1 - swing * .1 + breath);
  ctx.drawImage(clash.art[side], -12 * scale, -18 * scale, 24 * scale, 20 * scale);
  for (const hand of [-1, 1]) {
    const punch = swing * (clash.hand[side] === hand ? 1 : .15);
    const hx = hand * (9 - punch * 6) * scale;
    const hy = (-9 - punch * 13 - (over && !lost ? 6 : 0)) * scale + breath * 50 * hand;
    const size = (4 + punch * 2) * scale;
    block(clashDark, hx - size / 2 - 1, hy - size / 2 - 1, size + 2, size + 2);
    block(stunned ? '#e0566a' : clashColors[side], hx - size / 2, hy - size / 2, size, size);
    block('#fffbe0', hx - size / 2 + 1, hy - size / 2 + 1, size / 3, size / 3);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  if (stunned) {
    for (let i = 0; i < 3; i++) {
      const turn = (calm ? 0 : clock / 110) + i * 2.1;
      block('#fff3aa', x + Math.cos(turn) * 9 * scale - 2, feet - 20 * scale + Math.sin(turn) * 2 * scale, 4, 4);
    }
  }
}

function paintOrb(ctx, { block, oval }) {
  const accent = arenas[arena].accent;
  const side = clash.at < .5 ? 'w' : 'b';
  const { lane } = clash.stage;
  const own = clashDistance(side);
  const y = lane(own);
  const near = Math.min(1.15, Math.abs(1 - 2 * clash.at));
  const radius = 5 + near * 4;
  ctx.globalAlpha = .5;
  oval('#08060d', 90, y + near * 11, radius, radius * .4);
  if (clash.phase === 'rally' && clash.game === 'parry') {
    const back = (clash.heading === side ? -1 : 1);
    for (let i = 4; i; i--) {
      ctx.globalAlpha = .55 - i * .1;
      oval(accent, 90, y + back * i * 6, radius * (1 - i * .15), radius * (1 - i * .15));
    }
  }
  ctx.globalAlpha = 1;
  oval(clashDark, 90, y, radius + 2, radius + 2);
  oval(accent, 90, y, radius, radius);
  oval('#fffbe0', 90, y, radius * .6, radius * .6);
  block('#ffffff', 90 - radius * .5, y - radius * .6, 2, 2);
}

function paintImpact(ctx, { block }) {
  const { at, power, age, life } = clash.impact;
  const y = clash.stage.lane(at);
  const spent = age / life;
  const size = clash.calm ? 16 * power : (12 + 26 * Math.sqrt(spent)) * power;
  ctx.globalAlpha = 1 - spent;
  for (let i = 0; i < 8; i++) {
    const turn = i * Math.PI / 4 + .2;
    const long = i % 2 ? .65 : 1;
    for (let step = clash.calm ? .5 : .35 + spent * .5; step < long; step += .12) {
      const thick = (1 - step) * 7 + 2;
      block(step > .6 ? arenas[arena].accent : '#fffbe0', 90 + Math.cos(turn) * size * step - thick / 2, y + Math.sin(turn) * size * step - thick / 2, thick, thick);
    }
  }
  if (!clash.calm) {
    // A shockwave hugging the floor, then debris that arcs back down to it.
    for (let i = 0; i < 26; i++) {
      const turn = i * Math.PI / 13;
      block('#fff3aa', 90 + Math.cos(turn) * size * 1.5 - 1, y + 6 + Math.sin(turn) * size * .5 - 1, 3, 2);
    }
    for (let i = 0; i < 6 + power * 4; i++) {
      const turn = i * 2.4;
      const speed = (18 + i * 7 % 23) * power;
      const x = 90 + Math.cos(turn) * speed * spent * 1.6;
      const rise = Math.abs(Math.sin(turn)) * speed * 1.5 * spent - 46 * power * spent * spent;
      block(i % 3 ? clashColors[clash.impact.side] : '#fffbe0', x - 2, y - rise, 4 - 2 * spent, 4 - 2 * spent);
    }
  }
  ctx.globalAlpha = 1;
}

function paintClash() {
  const ctx = clashCanvas.getContext('2d');
  const brush = clashBrush(ctx);
  const { width, height } = clashCanvas;
  const inView = (side, draw) => {
    ctx.save();
    if (side === 'b') {
      ctx.translate(width, height);
      ctx.rotate(Math.PI);
    }
    draw(side);
    ctx.restore();
  };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  brush.block(clashDark, 0, 0, width, height);
  if (clash.impact && !clash.calm) {
    const { power, age } = clash.impact;
    const kick = Math.max(0, 1 - age / 200) * power * 2;
    ctx.translate(Math.round((Math.random() * 2 - 1) * kick), Math.round((Math.random() * 2 - 1) * kick));
    if (clash.stop) {
      const zoom = 1 + .02 * power;
      ctx.translate(width / 2, height / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-width / 2, -height / 2);
    }
  }
  for (const side of ['w', 'b']) inView(side, () => paintClashScene(ctx, brush, side));
  for (const side of ['w', 'b']) inView(side, () => paintClashGuard(ctx, brush, side));
  for (const side of ['w', 'b']) inView(side, () => paintFighter(ctx, brush, side));
  if (clash.impact) inView(clash.impact.side, () => paintImpact(ctx, brush));
  if (clash.phase !== 'over' && !clash.relay) inView(clash.at < .5 ? 'w' : 'b', () => paintOrb(ctx, brush));
  clashDialog.classList.toggle('playing', clash.phase === 'rally' && !clash.relay);
  paintRelay();
  for (const side of ['w', 'b']) {
    const text = clashText(side);
    const box = document.getElementById('clash-' + side);
    box.classList.toggle('now', clashLive(side));
    [...box.children].forEach((node, i) => {
      if (node.textContent !== text[i]) node.textContent = text[i];
    });
  }
}
